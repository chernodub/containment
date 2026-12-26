import type { AudioCombatState } from './contract';
import { hold, type MixEngine, type MixVoice } from './MixEngine';

export const SCORE_CUES = ['theme', 'berth', 'drive', 'breach', 'undertow', 'overload', 'orchard'] as const;
type Cue = typeof SCORE_CUES[number];
type Battle = 'drive' | 'breach' | 'undertow' | 'overload';
type Passage = { id: Cue; voice: MixVoice; position: number; length: number; level: number; cutoff: number };

// The six loops have copies of the opposite end around the offline edit.
// No codec edge or incomplete tail is allowed into the repeated passage.
const GUARD = .25;
const MAX_PCM_BYTES = 84 * 1024 * 1024;
const pcmBytes = (buffer: AudioBuffer) => buffer.length * buffer.numberOfChannels * Float32Array.BYTES_PER_ELEMENT;
const ZERO_ROOM = new Set(['diagnostic-gallery', 'safety-interlock-station']);
const LOWER_DECKS = new Set(['service-shaft-landing', 'infested-workshop', 'swarm-junction',
  'shielding-gate', 'containment-annulus', 'manual-control-chamber', 'overload-floor']);
const GUARDIANS = new Set(['armory', 'swarm-junction', 'reactor-vault']);
const MEMORIES = new Set(['passenger-vault', 'residential-gallery', 'communal-atrium']);
const BARE = new Set(['sealed', 'cracked', 'opening', 'vault-spare', 'vault-reserve', 'vault-pump',
  'vault-switch', 'vault-restart', 'table-empty', 'detonate']);

function battle(room: string): Battle {
  if (room === 'overload-floor') return 'overload';
  if (GUARDIANS.has(room)) return 'breach';
  return ZERO_ROOM.has(room) || LOWER_DECKS.has(room) || room === 'coolant-plant' ? 'undertow' : 'drive';
}
const waveCue = (wave: number): Battle => wave % 2 === 0 ? 'undertow' : 'drive';
const huntCue = (wave: number): Battle => wave % 4 === 0 ? 'overload' : 'breach';
const hunting = (phase?: string) => phase === 'Elite hunt' || phase === 'Regroup';
const fighting = (cue: Cue | null) => cue === 'drive' || cue === 'breach' || cue === 'undertow' || cue === 'overload';

/** One movement at a time, with a short overlap at a cut. Independent recordings
 * have independent clocks. Re-enter each at the phrase we left, even after mute. */
export class MeridianScore {
  private readonly cache = new Map<Cue, AudioBuffer>();
  private readonly pending = new Map<Cue, Promise<void>>();
  private readonly retry = new Map<Cue, number>();
  private readonly positions: Record<Cue, number> = {
    theme: 0, berth: 0, drive: 0, breach: 0, undertow: 0, overload: 0, orchard: 0,
  };
  private bytes = 0;
  private resampler?: OfflineAudioContext;
  private mixer?: MixEngine;
  private active?: Passage;
  private frame?: AudioCombatState;
  private headquarters = false;
  private finished = false;
  private destroyed = false;
  private peak = false;
  private since?: number;
  private requestAt = 0;
  private wanted: Cue | null = 'theme';
  private upcoming?: Cue;
  private level = 1;
  private cutoff = 18000;

  constructor(private readonly read: (path: string) => Promise<ArrayBuffer>) {}

  /** Read on demand by the audition desk. No timing is fed back to the game. */
  get diagnostics() {
    const now = this.mixer?.context.currentTime ?? 0, active = this.active;
    const position = active ? (active.position + Math.max(0, now - active.voice.start)) % active.length
      : this.wanted ? this.positions[this.wanted] : 0;
    return {
      active: active?.id ?? null, requested: this.wanted, position,
      loaded: [...this.cache.keys()], pending: [...this.pending.keys()], failed: [...this.retry.keys()],
      bytes: this.bytes, suspended: !this.mixer, finished: this.finished,
    };
  }

  /** Only the title goes on the startup path. Prime the next movement while
   * the player is still walking, drafting or speaking with PURSER. */
  preload(decoder: BaseAudioContext) {
    if (this.destroyed || this.cache.has('theme')) return Promise.resolve();
    return this.pending.get('theme') ?? this.decode('theme', decoder);
  }
  private decode(id: Cue, decoder: BaseAudioContext): Promise<void> {
    // A 96 or 192 kHz output device need not multiply the size of every
    // 44.1 kHz recording. Web Audio resamples the playing source at the DAC.
    const bank = decoder.sampleRate > 48000 && typeof OfflineAudioContext !== 'undefined'
      ? this.resampler ??= new OfflineAudioContext(1, 1, 44100) : decoder;
    const job = this.read('score/' + id + '.mp3').then(bytes => bank.decodeAudioData(bytes)).then(buffer => {
      if (this.destroyed) return;
      if (id !== this.wanted && id !== this.upcoming && this.cache.size >= 2) return;
      const size = pcmBytes(buffer);
      if (buffer.duration <= GUARD * 2 || size > MAX_PCM_BYTES) throw new Error('Invalid score passage');
      // Three resident movements at most. Preserve the playing passage and
      // the requested cut, then evict the least recently played idle track.
      for (const [key, cached] of this.cache) {
        if (this.cache.size < 3 && this.bytes + size <= MAX_PCM_BYTES) break;
        if (key === this.wanted || key === this.active?.id && id !== this.wanted) continue;
        this.cache.delete(key);
        this.bytes -= pcmBytes(cached);
      }
      if (this.bytes + size > MAX_PCM_BYTES) return;
      this.cache.set(id, buffer);
      this.bytes += size;
      this.retry.delete(id);
    }).catch(() => {
      // An interrupted download must neither stall the game nor retry at display rate.
      if (!this.destroyed) this.retry.set(id, (this.mixer?.context.currentTime ?? 0) + 12);
    }).finally(() => {
      this.pending.delete(id);
      // A late decode may serve the current scene only.
      if (this.wanted && (this.wanted !== id || this.cache.has(id))) this.play();
      if (this.upcoming && this.upcoming !== id) this.request(this.upcoming);
    });
    this.pending.set(id, job);
    return job;
  }
  private request(id: Cue) {
    const clock = this.mixer?.context;
    if (!clock || this.cache.has(id) || this.pending.has(id) || this.pending.size >= 2 ||
      clock.currentTime < (this.retry.get(id) ?? 0)) return;
    void this.decode(id, clock);
  }

  update(state: AudioCombatState) {
    // The title can go idle on the same frame the last room is released.
    if (state.paused || this.destroyed || state.preparing && state.scoreScene !== 'menu') return;
    const previous = this.frame, lastCue = this.wanted;
    this.frame = state;
    this.direct(state);
    if (previous?.roomId !== state.roomId || previous?.scoreScene !== state.scoreScene || lastCue !== this.wanted ||
      previous?.infiniteWave !== state.infiniteWave || previous?.infinitePressure !== state.infinitePressure)
      this.prefetch();
  }
  setIntensity(intensity: number) {
    // Legacy callers can still drive the transport without a game snapshot.
    if (!this.frame) this.choose('drive', .4 + intensity * .4, 4200 + intensity * 11600);
  }
  setHeadquarters(open: boolean) {
    if (open === this.headquarters) return;
    this.headquarters = open;
    if (open && this.wanted === 'orchard') this.finished = true;
    if (this.frame) this.direct(this.frame);
    else this.choose(open ? 'berth' : 'theme', open ? .72 : 1, open ? 3200 : 18000);
    this.prefetch();
  }
  private direct(state: AudioCombatState) {
    const { scoreScene, campaignBeat: beat, roomId = '', intensity, infiniteWave, infinitePressure } = state;
    const coda = beat === 'names' || beat === 'orchard' || beat === 'aftermath';
    if (!coda) { this.finished = false; this.positions.orchard = 0; }
    if (scoreScene !== 'combat' || beat && beat !== 'combat') { this.since = undefined; this.peak = false; }

    if (this.headquarters) return this.choose('berth', .72, 3200);
    if (scoreScene === 'menu') return this.choose('theme', 1, 18000);
    if (scoreScene === 'dead') return this.choose(null);
    // Leave the last radio call, detonation and black frames completely bare.
    // The piano comes back only when the receiving desk reads the manifest.
    if (coda) return this.choose(this.finished ? null : 'orchard',
      beat === 'names' ? .42 : beat === 'orchard' ? .64 : .93, 18000);
    if (beat && beat !== 'combat') {
      if (beat === 'shaft-eye') return this.choose('theme', .32, 830);
      if (BARE.has(beat) || ZERO_ROOM.has(roomId) || LOWER_DECKS.has(roomId)) return this.choose(null);
      if (MEMORIES.has(roomId) || beat === 'cargo-seeds' || beat === 'cargo-lin' || beat === 'brake-cold')
        return this.choose('berth', .59, 5200);
      return this.choose('theme', .31, 1700);
    }
    if (scoreScene === 'intermission') {
      if (infiniteWave && fighting(this.wanted)) return this.choose(this.wanted, .36, 940);
      if (beat && (ZERO_ROOM.has(roomId) || LOWER_DECKS.has(roomId))) return this.choose(null);
      return this.choose(MEMORIES.has(roomId) ? 'berth' : 'theme', .63, 2200);
    }

    // A dense pack has to persist to take the score over. A single kill does
    // not undo the transition. Infinite follows its hunt and regroup cadence.
    const now = this.mixer?.context.currentTime ?? 0;
    if (this.peak ? intensity < .34 : intensity >= .8) {
      this.since ??= now;
      if (now - this.since > (this.peak ? 7 : 2.5)) { this.peak = !this.peak; this.since = undefined; }
    } else this.since = undefined;
    const base = battle(roomId);
    const cue = infiniteWave ? hunting(infinitePressure) ? huntCue(infiniteWave) : waveCue(infiniteWave)
      : base !== 'overload' && (state.boss || this.peak) ? 'breach' : base;
    const pressure = infinitePressure === 'Regroup' ? 0 : Math.max(intensity,
      state.boss || infinitePressure === 'Elite hunt' ? .82 : base === 'overload' ? .6 : 0);
    const swell = pressure * pressure * (3 - 2 * pressure);
    // Let the pulse carry through running footsteps and give the wood a
    // little extra room under sustained fire. Danger still ducks this bus.
    this.choose(cue, .79 + .57 * swell, 1450 + 13050 * swell);
  }

  private choose(id: Cue | null, level = 0, cutoff = 18000) {
    if (id !== this.wanted) {
      this.requestAt = 0;
      if (!id && this.mixer) for (const voice of this.mixer.voices)
        if (voice.bus === 'music' && voice.retiring) this.mixer.stop(voice, .26);
      if (this.active && (this.active.id === 'orchard' || fighting(this.active.id) && !fighting(id))) this.leave(.36);
    }
    this.wanted = id;
    this.level = level;
    this.cutoff = cutoff;
    this.play();
  }
  recover() {
    this.retry.clear();
    this.play();
    this.prefetch();
  }
  start(mixer: MixEngine) {
    if (this.destroyed || this.mixer === mixer) return;
    this.stop();
    this.retry.clear();
    this.mixer = mixer;
    this.play();
    this.prefetch();
  }
  private prefetch() {
    if (!this.frame || !this.mixer) return;
    this.upcoming = this.predict(this.frame);
    if (this.upcoming) this.request(this.upcoming);
  }
  private predict(frame: AudioCombatState): Cue | undefined {
    const { roomId = '', infiniteWave, infinitePressure, scoreScene } = frame;
    if (this.headquarters) return 'theme';
    if (scoreScene === 'menu') return 'berth';
    if (scoreScene === 'dead') return;
    if (infiniteWave) {
      if (hunting(infinitePressure)) return waveCue(infiniteWave + 1);
      return this.wanted === waveCue(infiniteWave) ? huntCue(infiniteWave) : waveCue(infiniteWave);
    }
    if (roomId === 'overload-floor') return 'orchard';
    if (roomId === 'manual-control-chamber') return 'overload';
    if (roomId === 'transmission-chamber') return 'undertow';
    if (this.wanted !== 'berth' && (MEMORIES.has(roomId) || roomId === 'freight-hold' || roomId === 'coolant-plant'))
      return 'berth';
    return this.wanted === battle(roomId) ? 'breach' : battle(roomId);
  }
  private play() {
    const mixer = this.mixer, id = this.wanted;
    if (!mixer) return;
    const now = mixer.context.currentTime;
    if (!id) return this.leave(.26);
    if (this.active?.id === id) return this.ride(this.active, this.level, this.cutoff, now);
    if (now < this.requestAt) return;
    const buffer = this.cache.get(id);
    if (!buffer) {
      if (this.active) this.ride(this.active, Math.min(this.level, .23), 1800, now);
      this.request(id);
      return;
    }
    const loop = id !== 'orchard';
    const decoded = buffer.duration - (loop ? GUARD * 2 : 0);
    // The six edits in tools/audio/meridian/score.py have whole-second
    // periods. Some MP3 decoders retain a frame or two of priming/padding.
    // The circular guards absorb the start offset, but that extra time must
    // never become part of a repeated phrase.
    const whole = Math.round(decoded);
    const length = loop && whole > 0 && Math.abs(decoded - whole) < .08 ? whole : decoded;
    const position = this.positions[id] % length;
    const fade = this.active ? 1.15 : position === 0 && id === 'theme' ? .08 : .32;
    const voice = mixer.play(buffer, {
      bus: 'music', priority: 100, loop, level: this.level, lowpass: this.cutoff, fadeIn: fade,
      offset: position + (loop ? GUARD : 0), loopStart: loop ? GUARD : undefined, loopEnd: loop ? GUARD + length : undefined,
    });
    if (!voice) { this.requestAt = now + .15; return; }
    this.cache.delete(id);
    this.cache.set(id, buffer);
    this.leave(fade);
    this.active = { id, voice, position, length, level: this.level, cutoff: this.cutoff };
    if (!loop) voice.source.addEventListener('ended', () => {
      if (this.active?.voice !== voice) return;
      this.active = undefined;
      if (this.wanted === 'orchard') {
        this.finished = true;
        this.wanted = null;
      } else this.play();
    }, { once: true });
  }
  private ride(passage: Passage, level: number, cutoff: number, now: number) {
    const { voice } = passage;
    if (Math.abs(cutoff - passage.cutoff) > 60) {
      voice.lowpass?.frequency.setTargetAtTime(cutoff, now, .33);
      passage.cutoff = cutoff;
    }
    if (Math.abs(level - passage.level) < .008 || voice.end - now < .4) return;
    const gain = voice.gain.gain;
    hold(gain, now);
    gain.linearRampToValueAtTime(level, Math.min(voice.end - .18, now + (level > passage.level ? .8 : .4)));
    if (!voice.loop) {
      gain.setValueAtTime(level, voice.end - .16);
      gain.linearRampToValueAtTime(0, voice.end);
    }
    passage.level = level;
  }
  private leave(fade: number) {
    const passage = this.active;
    if (!passage || !this.mixer) return;
    this.active = undefined;
    const elapsed = Math.max(0, this.mixer.context.currentTime - passage.voice.start);
    if (passage.id === 'orchard' && this.wanted === 'orchard' && passage.position + elapsed >= passage.length - .1) {
      this.finished = true;
      this.wanted = null;
    } else this.positions[passage.id] = (passage.position + elapsed) % passage.length;
    this.mixer.stop(passage.voice, fade);
  }
  stop() {
    this.leave(.023);
    // Also shorten any previous movement still fading under this one.
    if (this.mixer) for (const voice of this.mixer.voices) if (voice.bus === 'music') this.mixer.stop(voice);
    this.mixer = undefined;
    this.upcoming = undefined;
    this.since = undefined;
    this.requestAt = 0;
  }
  destroy() {
    this.destroyed = true;
    this.stop();
    this.cache.clear();
    this.resampler = undefined;
    this.bytes = 0;
    this.retry.clear();
    this.frame = undefined;
  }
}
