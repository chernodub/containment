import { impulseSamples, type AudioBus } from './synthesis';

export const AUDIO_BUSES: readonly AudioBus[] = ['music', 'voice', 'ambience', 'weapons', 'abilities', 'enemies', 'impacts', 'confirm', 'ui', 'danger'];
// The dialogue key is independent of the short combat duck. Never attenuate
// warnings, hit confirms or menu controls on behalf of the narrator.
const SPEECH_DUCK_DB: Partial<Record<AudioBus, number>> = {
  music: -5, ambience: -4, abilities: -2, impacts: -2, weapons: -1.5, enemies: -1.5,
};
const DANGER_DUCK_DB: Partial<Record<AudioBus, number>> = {
  music: -3, ambience: -5, abilities: -3, impacts: -1.5, confirm: 0, weapons: -3.2, enemies: -3,
};
// Some desktop engines expose cancelScheduledValues without the hold
// variant. Keep the current value when interrupting a ramp on those devices.
export function hold(param: AudioParam, time: number) {
  if (typeof param.cancelAndHoldAtTime === 'function') param.cancelAndHoldAtTime(time);
  else {
    const value = param.value;
    param.cancelScheduledValues(time);
    param.setValueAtTime(value, time);
  }
}

export const VOICE_LIMIT = 48;
export const ACTIVE_VOICE_LIMIT = 40;
export const LOOP_LIMIT = 10;
const clamp = (n: number, max = 1) => Number.isFinite(n) ? Math.max(0, Math.min(max, n)) : 0;
export type MixVoice = {
  panner?: StereoPannerNode; lowpass?: BiquadFilterNode;
  source: AudioBufferSourceNode; gain: GainNode; nodes: AudioNode[];
  group?: string; bus: AudioBus; priority: number; loop: boolean; retiring: boolean; end: number; level: number;
  rate: number; start: number; contentDuration: number; consumed: number; rateUpdatedAt: number;
};
export type VoiceOptions = {
  bus: AudioBus; level?: number; priority?: number; pan?: number; distance?: number;
  /** Optional movement across the stereo field over the length of a one-shot. */
  panTo?: number;
  /** Repeated calls from the same flank retain warning priority without renewing the duck. */
  duckOnDanger?: boolean;
  rate?: number; delay?: number; offset?: number; duration?: number; loop?: boolean;
  loopStart?: number; loopEnd?: number;
  fadeIn?: number; group?: string;
  /** Cutoff in Hz. Takes the crack off a soft or distant mass. */
  lowpass?: number;
  /** Trim attack ramp to 0.8 ms so impact/confirm transients snap cleanly (auto on confirm/impacts). */
  fastAttack?: boolean;
  /** Steal the oldest voice in the same group when the group cap is reached instead of dropping. */
  stealOldest?: boolean;
  /** Floor on distance attenuation so mid-range player hits stay crisp (defaults to 0.55 on confirm). */
  minDistanceGain?: number;
};

type Levels = { master: number; effects: number; music: number; voice?: number };

/** One graph for recorded and original PCM. All sources count toward the cap. */
export class MixEngine {
  readonly master: GainNode;
  readonly effects: GainNode;
  private readonly voice: GainNode;
  private readonly speechFocus = new Map<GainNode, number>();
  private speaking = false;
  readonly music: GainNode;
  readonly buses = {} as Record<AudioBus, GainNode>;
  readonly voices = new Set<MixVoice>();
  readonly musicFilter: BiquadFilterNode;
  readonly bed = new Map<AudioBus, GainNode>();
  private dangerUntil = 0;
  private readonly duckMusic: GainNode;
  private readonly duckAmbience: GainNode;
  private readonly musicFocus: GainNode;
  private readonly nodes: AudioNode[] = [];
  private readonly reverbInput: GainNode;
  private reverbs: { convolver: ConvolverNode; gain: GainNode; seconds?: number; damping?: number }[] = [];
  private reverbIndex = 0;
  private duckUntil = 0;
  private duckDepth = 1;
  private destroyed = false;
  admitted = 0;
  rejected = 0;
  highWater = 0;
  constructor(readonly context: BaseAudioContext, volumes: Levels) {
    this.master = context.createGain(); this.effects = context.createGain(); this.music = context.createGain();
    this.voice = context.createGain();
    this.voice.gain.value = volumes.voice ?? 1;
    this.voice.connect(this.master);
    this.nodes.push(this.voice);
    this.master.gain.value = volumes.master * .85;
    this.effects.gain.value = volumes.effects; this.music.gain.value = volumes.music;
    this.duckMusic = context.createGain(); this.duckAmbience = context.createGain();
    this.musicFocus = context.createGain();
    this.musicFilter = context.createBiquadFilter(); this.musicFilter.type = 'lowpass'; this.musicFilter.frequency.value = 20000;
    const compressor = context.createDynamicsCompressor();
    compressor.threshold.value = -10; compressor.knee.value = 8; compressor.ratio.value = 3.0;
    compressor.attack.value = .006; compressor.release.value = .12;
    const limiter = context.createWaveShaper(), curve = new Float32Array(4097);
    for (let i = 0; i < curve.length; i++) curve[i] = .96 * Math.tanh((i / (curve.length - 1) * 2 - 1) / .96);
    limiter.curve = curve; limiter.oversample = '2x';
    this.effects.connect(this.master); this.music.connect(this.musicFilter).connect(this.musicFocus).connect(this.duckMusic).connect(this.master);
    this.master.connect(compressor).connect(limiter).connect(context.destination);
    this.reverbInput = context.createGain(); this.reverbInput.gain.value = .24;
    for (let i = 0; i < 2; i++) {
      const convolver = context.createConvolver(), gain = context.createGain(); gain.gain.value = 0;
      this.reverbInput.connect(convolver).connect(gain).connect(this.effects);
      this.reverbs.push({ convolver, gain }); this.nodes.push(convolver, gain);
    }
    for (const bus of AUDIO_BUSES) {
      const node = context.createGain(); this.buses[bus] = node;
      let output = node;
      if (DANGER_DUCK_DB[bus] !== undefined) {
        output = context.createGain();
        node.connect(output);
        this.bed.set(bus, output);
        this.nodes.push(output);
      }
      const underSpeech = SPEECH_DUCK_DB[bus];
      if (underSpeech !== undefined) {
        const focus = context.createGain();
        output.connect(focus);
        this.nodes.push(focus);
        this.speechFocus.set(focus, 10 ** (underSpeech / 20));
        output = focus;
      }
      if (bus === 'voice') output.connect(this.voice);
      else if (bus === 'music') output.connect(this.music);
      else if (bus === 'ambience') output.connect(this.duckAmbience).connect(this.effects);
      else output.connect(this.effects);
      if (bus !== 'voice' && bus !== 'music' && bus !== 'ui' && bus !== 'ambience' && bus !== 'danger' && bus !== 'confirm') output.connect(this.reverbInput);
      this.nodes.push(node);
    }
    this.nodes.push(this.master, this.effects, this.music, this.duckMusic, this.duckAmbience, this.musicFocus, this.musicFilter, compressor, limiter, this.reverbInput);
  }

  private readonly readySources: AudioBufferSourceNode[]=[];
  private reserveSources=false;
  private refillTimer: ReturnType<typeof setTimeout> | undefined;
  setSourceReserve(enabled:boolean): void {
    this.reserveSources=enabled;
    if(enabled){this.refillSources();return;}
    if(this.refillTimer!==undefined)clearTimeout(this.refillTimer);
    this.refillTimer=undefined;
    this.readySources.length=0;
  }
  private refillSources(): void {
    // Buffer source nodes are one-shot. Reserve unstarted, unconnected nodes.
    if(this.destroyed||!this.reserveSources)return;
    while(this.readySources.length<VOICE_LIMIT)this.readySources.push(this.context.createBufferSource());
  }
  private takeSource(): AudioBufferSourceNode {
    if(this.reserveSources&&this.refillTimer===undefined)
      this.refillTimer=setTimeout(()=>{this.refillTimer=undefined;this.refillSources();},0);
    return this.readySources.pop()??this.context.createBufferSource();
  }

  /** Admission keeps eight spare physical voices for click-free stealing tails. */
  play(buffer: AudioBuffer, options: VoiceOptions): MixVoice | null {
    if (this.destroyed) return null;
    const now = this.context.currentTime;
    // Offline scheduling has no ended callbacks until rendering: reap completed scheduled voices.
    for (const voice of this.voices) if (voice.end <= now) this.release(voice);
    let groupCount = 0, dangerCount = 0, active = 0, loops = 0, victim: MixVoice | null = null, oldestInGroup: MixVoice | null = null;
    const priority = options.priority ?? 40;
    const groupCap = options.bus === 'confirm' || (options.group !== undefined && (options.group.includes('confirm') || options.group.includes('kill'))) ? 5 : 3;
    for (const voice of this.voices) {
      if (voice.loop && !voice.retiring) loops++;
      if (voice.retiring) continue;
      active++;
      if (options.group && voice.group === options.group) {
        groupCount++;
        if (!voice.loop && (!oldestInGroup || voice.start < oldestInGroup.start)) oldestInGroup = voice;
      }
      if (voice.bus === 'danger') dangerCount++;
      if (!voice.loop && voice.bus !== 'voice' && voice.priority < priority && (!victim || voice.priority < victim.priority)) victim = voice;
    }
    // Leave room for a line and a short outgoing release, even at a boss cut.
    const dialogueSlots = options.bus === 'voice' ? 0 : 2;
    const groupFull = groupCount >= groupCap;
    if ((groupFull && !(options.stealOldest && oldestInGroup)) || (options.bus === 'danger' && dangerCount >= 8) || (options.loop && loops >= LOOP_LIMIT) || this.voices.size >= VOICE_LIMIT - dialogueSlots || (active >= ACTIVE_VOICE_LIMIT - dialogueSlots && !victim && !(groupFull && options.stealOldest && oldestInGroup))) { this.rejected++; return null; }
    if (groupFull && options.stealOldest && oldestInGroup) this.stop(oldestInGroup, .006);
    else if (active >= ACTIVE_VOICE_LIMIT - dialogueSlots && victim) this.stop(victim);
    const source = this.takeSource(), gain = this.context.createGain();
    const start = now + Math.max(0, options.delay ?? 0), rate = Math.max(.05, Math.min(3, options.rate ?? 1));
    const offset = Math.max(0, Math.min(buffer.duration - .001, options.offset ?? 0));
    const duration = Math.max(.001, Math.min(options.duration ?? buffer.duration - offset, buffer.duration - offset));
    const distance = Math.max(0, options.distance ?? 0);
    const distanceFloor = options.minDistanceGain ?? (options.bus === 'confirm' ? .55 : 0);
    const attenuation = Math.max(distanceFloor, 1 / (1 + distance / 420));
    const level = clamp(options.level ?? 1, 2) * attenuation;
    source.buffer = buffer; source.loop = options.loop ?? false; source.playbackRate.value = rate;
    if (options.loopStart !== undefined) source.loopStart = options.loopStart;
    if (options.loopEnd !== undefined) source.loopEnd = options.loopEnd;
    const attackCap = options.fastAttack || options.bus === 'confirm' || options.bus === 'impacts' ? .0008 : .004;
    const attackSec = source.loop ? Math.max(.004, options.fadeIn ?? .004)
      : Math.min(options.fadeIn ?? attackCap, duration / rate / 3);
    gain.gain.setValueAtTime(0, start); gain.gain.linearRampToValueAtTime(level, start + attackSec);
    if (!source.loop) {
      const played = duration / rate;
      const releaseSec = options.fastAttack || options.bus === 'confirm' ? Math.min(.006, played * .18) : .018;
      gain.gain.setValueAtTime(level, start + Math.max(attackSec, played - releaseSec));
      gain.gain.linearRampToValueAtTime(0, start + played);
    }
    source.connect(gain);
    const nodes: AudioNode[] = [gain];
    let output: AudioNode = gain;
    let panner: StereoPannerNode | undefined, lowpass: BiquadFilterNode | undefined;
    if (options.lowpass) {
      const soft = lowpass = this.context.createBiquadFilter();
      soft.type = 'lowpass'; soft.frequency.value = options.lowpass; soft.Q.value = .6;
      output.connect(soft); nodes.push(soft); output = soft;
    }
    // Keep close and mid-range transients intact. Never darken danger cues or dry hit-confirms.
    if (distance > 320 && options.bus !== 'danger' && options.bus !== 'confirm') {
      const air = this.context.createBiquadFilter();
      air.type = 'highshelf'; air.frequency.value = 1850;
      air.gain.value = -Math.min(8, (distance - 320) / 110);
      output.connect(air); nodes.push(air); output = air;
    }
    if (options.pan || options.panTo !== undefined || buffer.numberOfChannels === 1) {
      const pan = panner = this.context.createStereoPanner(); pan.pan.value = Math.max(-.85, Math.min(.85, options.pan ?? 0));
      if (options.panTo !== undefined) {
        pan.pan.setValueAtTime(pan.pan.value, start);
        pan.pan.linearRampToValueAtTime(Math.max(-.85, Math.min(.85, options.panTo)), start + duration / rate);
      }
      output.connect(pan); nodes.push(pan); output = pan;
    }
    output.connect(this.buses[options.bus]);
    const voice: MixVoice = { panner, lowpass, source, gain, nodes, priority, group: options.group, bus: options.bus, loop: source.loop, retiring: false, end: source.loop ? Infinity : start + duration / rate, level, rate, start, contentDuration: duration, consumed: 0, rateUpdatedAt: start };
    this.voices.add(voice); this.admitted++; this.highWater = Math.max(this.highWater, this.voices.size);
    source.addEventListener('ended', () => this.release(voice), { once: true });
    if (source.loop) source.start(start, offset); else source.start(start, offset, duration);
    if (voice.bus === 'danger' && options.duckOnDanger !== false) this.duckForDanger(voice.start);
    return voice;
  }
  private duckForDanger(start: number): void {
    if (start + .25 <= this.dangerUntil) return;
    this.dangerUntil = start + .25;
    for (const [bus, gain] of this.bed) {
      const db = DANGER_DUCK_DB[bus] ?? 0;
      if (db === 0) continue;
      const param = gain.gain;
      const level = 10 ** (db / 20);
      hold(param, start);
      param.linearRampToValueAtTime(level, start + .015);
      param.setValueAtTime(level, this.dangerUntil);
      param.linearRampToValueAtTime(1, this.dangerUntil + .18);
    }
  }
  /** Make room under a stronger cue without cutting the voice off. */
  soften(voice: MixVoice, amount: number): void {
    const now = this.context.currentTime;
    if (voice.loop || voice.retiring || !this.voices.has(voice) || voice.end - now < .06) return;
    voice.level *= amount;
    hold(voice.gain.gain, now);
    voice.gain.gain.linearRampToValueAtTime(voice.level, Math.max(now, voice.start) + .012);
    voice.gain.gain.setValueAtTime(voice.level, voice.end - .018);
    voice.gain.gain.linearRampToValueAtTime(0, voice.end);
  }
  stop(voice: MixVoice, fade = .018): void {
    if (!this.voices.has(voice) || (voice.retiring && voice.end <= this.context.currentTime + fade)) return;
    voice.retiring = true;
    const now = this.context.currentTime;
    hold(voice.gain.gain, now);
    voice.gain.gain.linearRampToValueAtTime(0, now + fade);
    voice.end = now + fade;
    try { voice.source.stop(now + fade); } catch { this.release(voice); }
  }
  stopAll(immediate = false): void {
    // On an interrupted device the clock is frozen. A normal release would
    // let the old line or warning sound again on the first frame back.
    for (const voice of this.voices) {
      if (!immediate) { this.stop(voice); continue; }
      try { voice.source.stop(); } catch { /* ended */ }
      this.release(voice);
    }
    this.dangerUntil = 0;
    const now = this.context.currentTime;
    for (const gain of this.bed.values()) {
      hold(gain.gain, now);
      gain.gain.setTargetAtTime(1, now, .025);
    }
  }
  /** Preserve the remaining buffer duration and release when hostile time changes. */
  setRate(voice: MixVoice, rate: number): void {
    if (voice.loop || voice.retiring || !this.voices.has(voice)) return;
    const now = this.context.currentTime;
    voice.consumed += Math.max(0, now - voice.rateUpdatedAt) * voice.rate;
    voice.rate = Math.max(.05, Math.min(3, rate)); voice.rateUpdatedAt = Math.max(now, voice.start);
    voice.end = Math.max(now, voice.start) + Math.max(0, voice.contentDuration - voice.consumed) / voice.rate;
    voice.source.playbackRate.setValueAtTime(voice.rate, now);
    hold(voice.gain.gain, now);
    const attackCap = voice.bus === 'confirm' || voice.bus === 'impacts' ? .0008 : .004;
    const attackEnd = Math.max(now, voice.start) + Math.min(attackCap, Math.max(.001, voice.end - Math.max(now, voice.start)) / 3);
    if (now < voice.start) voice.gain.gain.setValueAtTime(0, voice.start);
    voice.gain.gain.linearRampToValueAtTime(voice.level, attackEnd);
    voice.gain.gain.setValueAtTime(voice.level, Math.max(attackEnd, voice.end - .018));
    voice.gain.gain.linearRampToValueAtTime(0, Math.max(now + .002, voice.end));
    voice.source.stop(voice.end);
  }
  /** Safety expiry for missed end events, with the same release ramp as explicit stops. */
  expire(voice: MixVoice, seconds: number): void {
    const end = this.context.currentTime + Math.max(.05, seconds);
    voice.gain.gain.setValueAtTime(voice.level, end - .025);
    voice.gain.gain.linearRampToValueAtTime(0, end);
    voice.end = end;
    voice.source.stop(end);
  }
  private release(voice: MixVoice): void {
    if (!this.voices.delete(voice)) return;
    voice.source.disconnect(); for (const node of voice.nodes) node.disconnect();
  }
  setVolumes(volumes: Levels): void {
    const now = this.context.currentTime;
    this.master.gain.setTargetAtTime(volumes.master * .85, now, .025);
    this.effects.gain.setTargetAtTime(volumes.effects, now, .025);
    this.voice.gain.setTargetAtTime(volumes.voice ?? 1, now, .01);
    this.music.gain.setTargetAtTime(volumes.music, now, .15);
  }
  focusSpeech(speaking: boolean): void {
    if (this.destroyed || this.speaking === speaking) return;
    this.speaking = speaking;
    const now = this.context.currentTime;
    for (const [node, amount] of this.speechFocus) {
      hold(node.gain, now);
      node.gain.setTargetAtTime(speaking ? amount : 1, now, speaking ? .026 : .24);
    }
  }
  setBusVolume(bus: AudioBus, value: number): void { this.buses[bus].gain.setTargetAtTime(clamp(value), this.context.currentTime, .025); }
  duck(depth = .42, holdSeconds = .16): void {
    const now = this.context.currentTime;
    this.duckDepth = now < this.duckUntil ? Math.min(this.duckDepth, depth) : depth;
    this.duckUntil = Math.max(this.duckUntil, now + holdSeconds);
    for (const [param, amount] of [[this.duckMusic.gain, this.duckDepth], [this.duckAmbience.gain, Math.max(.22, this.duckDepth * .8)]] as const) {
      hold(param, now); param.setTargetAtTime(amount, now, .012);
      param.setTargetAtTime(1, this.duckUntil, .24);
    }
  }
  setTreatment(danger: number, slowed: boolean, overdrive: boolean): void {
    this.musicFilter.frequency.setTargetAtTime(slowed ? 1100 : danger > .7 ? 3600 : 20000, this.context.currentTime, .12);
    this.musicFocus.gain.setTargetAtTime(overdrive ? .66 : 1, this.context.currentTime, .12);
  }
  /** Assigning the impulse builds the browser's convolution kernel synchronously.
   * During the opening draft the second bank is silent and has no tail to cut. */
  prepareReverb(seconds: number, damping: number): void {
    if (!this.reverbs[this.reverbIndex].convolver.buffer) this.loadImpulse(1 - this.reverbIndex, seconds, damping);
  }
  private loadImpulse(index: number, seconds: number, damping: number): void {
    const bank = this.reverbs[index];
    if (bank.seconds === seconds && bank.damping === damping) return;
    const rate = this.context.sampleRate;
    const pcm = impulseSamples(rate, seconds, damping), buffer = this.context.createBuffer(2, pcm[0].length, rate);
    buffer.getChannelData(0).set(pcm[0]); buffer.getChannelData(1).set(pcm[1]);
    bank.convolver.buffer = buffer;
    bank.seconds = seconds;
    bank.damping = damping;
  }
  /** Dual reverbs let a room's old reflections decay through the crossfade. */
  setReverb(seconds: number, damping: number): void {
    const current = this.reverbs[this.reverbIndex];
    if (current.seconds === seconds && current.damping === damping) return;
    const next = 1 - this.reverbIndex, bank = this.reverbs[next];
    this.loadImpulse(next, seconds, damping);
    const now = this.context.currentTime;
    bank.gain.gain.setTargetAtTime(.58, now, .24);
    current.gain.gain.setTargetAtTime(0, now, .24);
    this.reverbIndex = next;
  }
  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;this.setSourceReserve(false);
    for (const voice of this.voices) { try { voice.source.stop(); } catch { /* ended */ } this.release(voice); }
    for (const node of this.nodes) node.disconnect();
    for (const bank of this.reverbs) bank.convolver.buffer = null;
    this.speechFocus.clear(); this.reverbs = []; this.nodes.length = 0;
  }
}
