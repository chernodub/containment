import { ARC_STEP_SECONDS } from '../roguelike/elementalImpact';
import type { GameEffect } from '../../DepthGame';
import type { CombatSnapshot } from '../combat/CombatSystem';
import type { QueenBossPhase } from '../enemies/QueenBossSystem';
import type { AbilityEvent, RigId } from '../abilities/contract';
import { ABILITY_CATALOG } from '../abilities/catalog';
import type { AbilityId } from '../abilities/contract';
import { elementalCueSamples, type ElementalCue } from './elementalCues';
import { DEFAULT_MASTER_VOLUME } from './preferences';
import type { AudioCombatState, AudioEnvironment, AudioListener, GameAudioDirector, UiCue } from './contract';
import { MixEngine, type MixVoice, type VoiceOptions } from './MixEngine';
import { SYNTH_SAMPLE_RATE, cueSeed, synthesize, type AudioBus, type CueRecipe } from './synthesis';
import { ABILITY_RECIPES, abilityLoopRecipe, abilityRecipe } from './abilityCues';
import { SIGNATURE_CUES, COMBAT_RECIPES, HIT_ACCENTS, enemyRecipe, impactRecipe, weaponRecipe, type ImpactCueId, type WeaponCueId } from './combatCues';
import { ENVIRONMENT_PROFILES, ENVIRONMENT_RECIPES, HEARTBEAT_RECIPE } from './environmentCues';
import { ALERTS, type AlertCue } from './alertCues';
import { UI_RECIPES, uiRecipe } from './uiCues';
import { polishAudioBuffer } from './dspPolish';
import { BLAST_SUFFIXES } from './catalogs/combatSfx';
import {
  ALL_SFX_CLIPS,
  ALERT_SFX_MAP,
  COMBAT_CORE_CLIP_IDS,
  ELEMENTAL_SFX_MAP,
  ENVIRONMENT_SFX_MAP,
  IMPACT_SFX_MAP,
  resolveAbilityLoopSfx,
  resolveAbilitySfx,
  resolveEnemySfx,
  rigAbilityIds, rigClipIds,
  SFX_BY_ID,
  STARTUP_UI_CLIP_IDS,
  UI_SFX_MAP,
} from './sfxCatalog';

export type AudioVolumes = Readonly<{ master: number; music: number; effects: number }>;
/** Context injection supports real OfflineAudioContext rendering without a fake playback path. */
export type AudioSystemOptions = { context?: BaseAudioContext; loadSamples?: boolean; prewarm?: boolean };
type AudioWindow = Window & typeof globalThis & { webkitAudioContext?: typeof AudioContext };
const clamp01 = (n: number) => Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0;
// Both parts share a 32-bar transport at 96 BPM. Each MP3 includes a quarter
// second of the opposite end at both edges to keep codec transients off the splice.
const MUSIC_FILES = ['last-signal.mp3', 'last-signal-drive.mp3'] as const;
const SCORE_LENGTH = 80;
const SCORE_PAD = .25;
const MENU_CUES = new Set<UiCue>(['hover', 'select', 'confirm', 'back', 'tab', 'toggle', 'slider']);
const MENU_CLIPS = [...MENU_CUES].map(cue => UI_SFX_MAP[cue].clipId);
type MusicSample = typeof MUSIC_FILES[number];
const WEAPON_CLIPS: Readonly<Record<WeaponCueId, string>> = {
  pistol: 'weapon-pistol-blast',
  rifle: 'weapon-rifle-blast',
  shotgun: 'weapon-shotgun-blast',
  plasma: 'weapon-plasma-discharge',
  rocket: 'weapon-rocket-launch',
};
const encodedMusic = new Map<MusicSample, Promise<ArrayBuffer | null>>();
const loadEncodedMusic = (name: MusicSample): Promise<ArrayBuffer | null> => {
  let request = encodedMusic.get(name);
  if (!request) {
    request = fetch(`${import.meta.env.BASE_URL}assets/audio/${name}`)
      .then(response => response.ok ? response.arrayBuffer() : null).catch(() => null);
    encodedMusic.set(name, request);
  }
  return request;
};
const encodedSfx = new Map<string, Promise<ArrayBuffer | null>>();
const loadEncodedSfx = (id: string): Promise<ArrayBuffer | null> => {
  let request = encodedSfx.get(id);
  if (!request) {
    request = fetch(`${import.meta.env.BASE_URL}assets/audio/sfx/${id}.mp3`)
      .then(response => response.ok ? response.arrayBuffer() : null).catch(() => null);
    encodedSfx.set(id, request);
  }
  return request;
};
export const AUDIO_RECIPES: readonly CueRecipe[] = [
  ...COMBAT_RECIPES, ...Object.values(SIGNATURE_CUES), ...ABILITY_RECIPES, ...ENVIRONMENT_RECIPES, ...UI_RECIPES, ...Object.values(ALERTS), HEARTBEAT_RECIPE,
];
type Loop = { voice: MixVoice; ability: string };

/** Presentation-only director. Legacy methods and event routing share the same bounded graph. */
export class AudioSystem implements GameAudioDirector {
  private context: BaseAudioContext | null = null;
  private mixer: MixEngine | null = null;
  private volumes: AudioVolumes;
  private readonly buffers = new Map<MusicSample, AudioBuffer>();
  private readonly sfxBuffers = new Map<string, AudioBuffer>();
  private readonly sfxDecoding = new Map<string, Promise<AudioBuffer | undefined>>();
  private readonly cueBuffers = new Map<string, AudioBuffer>();
  private readonly elementalBuffers = new Map<ElementalCue, AudioBuffer>();
  private loading: Promise<void> | null = null;
  private frozenIds = new Set<number>();
  private frozenRoom = -1;
  private readonly variants = new Map<string, number>();
  private readonly swarmVoices: MixVoice[] = [];
  private readonly lastPlayed = new Map<string, number>();
  private readonly loops = new Map<string, Loop>();
  private readonly pendingLoops = new Set<string>();
  private loopEpoch = 0;
  private readonly stems = new Map<MusicSample, MixVoice>();
  private scoreScene: AudioCombatState['scoreScene'] = 'combat';
  private scoreLoading: Promise<void> | null = null;
  private reloadVoices: MixVoice[] = [];
  private ambience: MixVoice | null = null;
  private heartbeat: MixVoice | null = null;
  private environment: AudioEnvironment | null = null;
  private walkX = 0;
  private walkY = 0;
  private walkDistance = -1;
  private stepIndex = 0;
  private musicStartedAt = 0;
  private musicPosition = 0;
  private intensity = 0;
  private musicPaused = false;
  private effectsPaused = false;
  private destroyed = false;
  private hostileTimeScale = 1;
  private danger = 0;
  private overdrive = false;
  private boss = false;
  private bossPhase: 1 | 2 | 3 = 1;
  private previousCombat: CombatSnapshot | null = null;
  private warmTimer: ReturnType<typeof setTimeout> | null = null;
  private warmIndex = 0;
  private warmInFlight = false;
  private combatKit?: readonly AbilityId[];
  private readonly combatWarm = new Map<string, Promise<void>>();
  private warmGeneration=0;
  private synthWorker: Worker | null = null;
  private workerFailed = false;
  private readonly pendingBuffers = new Map<string, Array<() => void>>();
  private readonly busVolumes = new Map<AudioBus, number>();
  private readonly stateChanged = () => {
    if (this.isOffline()) return;
    if (!this.context || this.context.state !== 'running') {
      this.stopLoops(); this.stopAmbience(); this.stopHeartbeat(); this.stopStems(); this.cancelReload();
    } else if (!this.effectsPaused) { this.startMusic(); this.startAmbience(); this.updateHeartbeat(); }
  };

  static async preload(): Promise<void> {
    await Promise.all([...MENU_CLIPS.map(loadEncodedSfx), loadEncodedMusic(MUSIC_FILES[0])]);
  }
  constructor(volumes: Partial<AudioVolumes> = {}, private readonly options: AudioSystemOptions = {}) {
    this.volumes = {
      master: clamp01(volumes.master ?? DEFAULT_MASTER_VOLUME),
      music: clamp01(volumes.music ?? .65), effects: clamp01(volumes.effects ?? .8),
    };
  }
  /** Create/resume synchronously in the gesture before awaiting asset decoding. */
  async unlock(): Promise<boolean> {
    if (this.destroyed) return false;
    try {
      if (!this.context) {
        let context = this.options.context;
        if (!context) {
          if (typeof window === 'undefined') return false;
          const Audio = window.AudioContext ?? (window as AudioWindow).webkitAudioContext;
          if (!Audio) return false;
          context = new Audio();
        }
        this.context = context; this.mixer = new MixEngine(context, this.volumes);
        for (const [bus, value] of this.busVolumes) this.mixer.setBusVolume(bus, value);
        context.addEventListener('statechange', this.stateChanged);
      }
      const context = this.context;
      if ((context.state === 'suspended' || String(context.state) === 'interrupted') && 'resume' in context && !this.options.context) await (context as AudioContext).resume();
      if (this.destroyed || context !== this.context) return false;
      if (this.options.loadSamples === false) {
        this.loading ??= Promise.resolve();
        if (this.options.prewarm !== false) this.scheduleWarm();
      } else {
        this.loading ??= (async () => {
          // Warm reward cues for the Starting Cache without holding up navigation.
          const offline = this.isOffline();
          const clips = (offline ? ALL_SFX_CLIPS.map(clip => clip.id) : MENU_CLIPS).map(id => this.loadSfxClip(id));
          const score = this.loadScore();
          if (!offline) for (const id of STARTUP_UI_CLIP_IDS) void this.loadSfxClip(id);
          await Promise.all(clips);
          if (offline) await score;
        })();
      }
      await this.loading;
      if (this.destroyed || context !== this.context) return false;
      this.startMusic(); this.startAmbience(); this.updateHeartbeat();
      this.mixer?.setTreatment(this.danger, this.hostileTimeScale < 1, this.overdrive);
      return this.usable();
    } catch { return false; }
  }
  setVolumes(volumes: Partial<AudioVolumes>): void {
    this.volumes = {
      master: clamp01(volumes.master ?? this.volumes.master), music: clamp01(volumes.music ?? this.volumes.music),
      effects: clamp01(volumes.effects ?? this.volumes.effects),
    };
    this.mixer?.setVolumes(this.volumes);
    if(this.volumes.master===0||this.volumes.effects===0)this.cancelWarm();
    else if(this.combatKit)void this.prepareCombat(this.combatKit);
    else if(this.options.loadSamples===false)this.scheduleWarm();
    if (this.volumes.master === 0) { this.stopLoops(); this.stopAmbience(); this.stopHeartbeat(); this.stopStems(); }
    else { this.startMusic(); this.startAmbience(); this.updateHeartbeat(); }
    if (this.volumes.effects === 0) { this.stopLoops(); this.stopAmbience(); this.stopHeartbeat(); }
    if (this.volumes.music === 0) this.stopStems();
  }
  setMasterVolume(value: number): void { this.setVolumes({ master: value }); }
  setMusicVolume(value: number): void { this.setVolumes({ music: value }); }
  setEffectsVolume(value: number): void { this.setVolumes({ effects: value }); }
  /** Additive settings API; effects controls all six non-music buses including ambience/UI. */
  setBusVolume(bus: AudioBus, value: number): void { this.busVolumes.set(bus, clamp01(value)); this.mixer?.setBusVolume(bus, value); }
  setMusicIntensity(value: number): void {
    const next = clamp01(value);
    if (Math.abs(next - this.intensity) < .01) return;
    this.intensity = next; this.mixMusic();
  }
  /** Optional richer boss snapshot hook; the frozen coarse state has no phase field. */
  setBossPhase(phase: 1 | 2 | 3 | QueenBossPhase): void {
    const next = typeof phase === 'number' ? phase : phase === 'nest-spawn' ? 2 : phase === 'vulnerable' ? 3 : 1;
    if (next === this.bossPhase) return;
    this.bossPhase = next;
    if (this.boss && phase !== 'idle' && phase !== 'defeated') this.enemy(next === 1 ? 'queen' : `queen-phase-${next}`, 'warning', true);
  }
  pauseMusic(): void { this.musicPaused = true; this.stopStems(); }
  pauseAll(): void {
    this.effectsPaused = true; this.pauseMusic(); this.stopLoops(); this.stopAmbience(); this.stopHeartbeat();
    this.mixer?.stopAll(); this.reloadVoices.length = 0; this.swarmVoices.length = 0;
  }
  resumeMusic(): void { if (!this.destroyed) { this.musicPaused = false; this.startMusic(); } }
  resumeAll(): void {
    if (this.destroyed) return;
    this.effectsPaused = false; this.resumeMusic(); this.startAmbience(); this.updateHeartbeat();
    this.mixer?.setTreatment(this.danger, this.hostileTimeScale < 1, this.overdrive);
    // Ability loops require fresh authoritative events; stale paused zones are never resurrected.
    if (this.previousCombat?.reloading) this.playReload(this.previousCombat.reloadRemainingMs, true);
  }
  setEnvironment(environment: AudioEnvironment | null): void {
    if (environment !== null && environment === this.environment) return;
    this.stopLoops(); this.stopAmbience(.8); this.stopHeartbeat(); this.cancelReload(); this.frozenIds.clear();
    this.environment = environment;
    this.walkDistance = -1;
    if (environment) { this.startAmbience(); this.updateHeartbeat(); }
  }
  setCombatState(state: AudioCombatState): void {
    if (state.scoreScene && state.scoreScene !== this.scoreScene) {
      this.scoreScene = state.scoreScene;
      this.mixMusic();
    }
    if (state.paused !== this.effectsPaused) { if (state.paused) this.pauseAll(); else this.resumeAll(); }
    this.walk(state.walker);
    this.setMusicIntensity(Math.max(state.intensity, state.boss ? .7 : 0));
    const scale = Number.isFinite(state.hostileTimeScale) ? Math.max(.1, Math.min(1, state.hostileTimeScale)) : 1;
    const danger = clamp01(state.danger);
    if (!state.paused && danger >= .7 && this.danger < .7) this.playAlert('critical');
    const scaleChanged = scale !== this.hostileTimeScale;
    if (scaleChanged) {
      const ratio = Math.sqrt(scale / this.hostileTimeScale);
      this.hostileTimeScale = scale;
      if (this.mixer) for (const voice of this.mixer.voices) if ((voice.bus === 'enemies' || voice.bus === 'danger') && !voice.loop) this.mixer.setRate(voice, voice.rate * ratio);
    }
    if (state.overdrive !== this.overdrive || danger !== this.danger || state.boss !== this.boss || scaleChanged) {
      if (state.boss && !this.boss) this.playUi('boss-intro');
      if (!state.paused) this.danger = danger;
      this.overdrive = state.overdrive; this.boss = state.boss;
      if (!this.effectsPaused) this.mixer?.setTreatment(danger, scale < 1, state.overdrive);
      this.updateHeartbeat();
    }
  }
  private walk(position?: AudioListener): void {
    if (!position || !this.environment || !this.audible() || this.options.loadSamples === false) {
      this.walkDistance = -1;
      return;
    }
    // The marine's 3.667 m run cycle has two contacts at 32 world units per metre.
    // Accumulate displacement so repeated snapshots and running into a wall stay quiet.
    const stride = 3.667 * 32 / 2;
    const delta = Math.hypot(position.x - this.walkX, position.y - this.walkY);
    this.walkX = position.x; this.walkY = position.y;
    if (this.walkDistance < 0 || delta > stride) {
      this.walkDistance = stride / 2;
      return;
    }
    this.walkDistance += delta;
    if (this.walkDistance < stride) return;
    this.walkDistance -= stride;
    const grate = this.environment === 'engineering' || this.environment === 'maintenance' || this.environment === 'cargo';
    const step = this.stepIndex++ % 6;
    const side = step % 2 ? 'r' : 'l';
    this.playSfx(`step-${grate ? 'grate' : 'plate'}-${side}`, {
      bus: 'impacts', level: .32 - .14 * this.intensity, priority: 15,
      pan: side === 'r' ? .13 : -.13, rate: [1, .95, .98, 1.03, .94, 1.01][step],
    }, 'footstep', .15);
  }
  private lastMeleeMissAt = -Infinity;
  handleEffect(effect: GameEffect, listener: AudioListener): void {
    const dx = effect.x - listener.x, dy = effect.y - listener.y;
    const pan = Math.max(-.85, Math.min(.85, dx / 500)), distance = Math.hypot(dx, dy);
    if(effect.elementalImpact){
      const {element,hits}=effect.elementalImpact;
      if(element==='arc'){
        for(let i=0;i<hits.length;i++){
          const x=hits[i].x-listener.x, y=hits[i].y-listener.y;
          this.cue(HIT_ACCENTS.arc,{pan:Math.max(-.85,Math.min(.85,x/500)),distance:Math.hypot(x,y),
            rate:.86+i*.23,level:.9-i*.12,delay:i*ARC_STEP_SECONDS},'contact:arc:'+i);
        }
      }else if(!effect.elementalImpact.burstOwner)this.cue(HIT_ACCENTS[element],{pan,distance,level:.94});
      return;
    }
    if(effect.bodyImpact){this.cue(HIT_ACCENTS.carom,{pan,distance,level:.88});return;}
    if(effect.type==='landing'){this.playImpact('body',{pan,distance,rate:.86,level:.8},'land',.08);return;}
    if (effect.type === 'melee-miss') {
      const now = performance.now();
      if (now - this.lastMeleeMissAt >= 1500) {
        this.lastMeleeMissAt = now;
        this.alert('exposed', { pan, distance, level: .45 });
      }
      return;
    }
    if (effect.type === 'recovery-stagger') this.alert('resolved', { pan, distance, level: .55 });
    if (effect.encounterCue === 'flank' || effect.encounterCue === 'crossfire') {
      this.playAlert(effect.encounterCue, pan, distance);
      return;
    }
    if (effect.encounterCue) this.playAlert('resolved', pan, distance);
    if (effect.type === 'ability' && effect.ability) { this.handleAbility(effect.ability, pan, distance); return; }
    if (effect.type === 'shot') {
      this.weapon(effect.weapon ?? 'pistol', pan, distance);
      if(effect.form)this.cue(SIGNATURE_CUES[effect.form],{pan,distance,level:.67},'evolved-shot',.082);
    }
    else if (effect.type === 'hit' && (effect.contact || effect.weapon)) this.contact(effect, pan, distance);
    else if (effect.type === 'corpse') {
      // Separate the fall from the simultaneous lethal contact and vocal.
      const heavy = effect.family === 'brute' || effect.elite;
      this.playImpact('body', { pan, distance, level: heavy ? .68 : .43, delay: heavy ? .14 : .085 });
      this.enemy(effect.family ?? 'crawler', 'death', effect.elite, pan, distance, undefined, cueSeed(`fall:${effect.id}:${effect.x}`));
    }
    else if (effect.type === 'wall-slam') this.playImpact('wall', { pan, distance });
    else if (effect.type === 'explosion') this.explosion((effect.radius ?? 120) > 180 ? 'large-explosion' : (effect.radius ?? 120) < 80 ? 'small-explosion' : 'explosion', pan, distance);
    else if (effect.type === 'enemy-warning' || effect.type === 'enemy-attack') {
      const family = effect.family ?? (effect.id === -1 ? this.bossPhase === 1 ? 'queen' : `queen-phase-${this.bossPhase}` : 'crawler');
      if (effect.type === 'enemy-warning' && effect.id === undefined) return;
      this.enemy(family, effect.type === 'enemy-warning' ? 'warning' : 'attack', effect.elite, pan, distance, effect.durationMs, cueSeed(`${family}:${effect.id ?? 0}:${effect.x}:${effect.y}`));
    }
    else if (effect.type === 'hurt') this.playImpact('hurt');
    else if (effect.type === 'ambush') this.playAlert('ambush', pan, distance);
    else if (effect.type === 'pickup' && effect.shardXp) {
      // One quiet interval per burst. Larger shard clusters climb the same pentatonic scale.
      const step = Math.min(4, Math.floor(Math.log2(effect.shardXp)));
      const rate = [1, 1.125, 1.25, 1.5, 1.667][step];
      this.cue(ALERTS.pickup, {level:.42, rate, pan, priority:28}, 'xp-shards', .095);
    }
    else if (effect.type === 'pickup') this.playPickup();
    else if (effect.type === 'acid') this.playImpact('flesh', { pan, distance, level: .42, rate: .82 }, 'acid-splash', .18);
    else if (effect.type === 'boon') {
      if(effect.signature==='collapse'||effect.signature==='crack')this.cue(SIGNATURE_CUES.Quake,{pan,distance,level:.79,rate:.76},'implosion',.23);
      else if(effect.signature==='wave')this.playElemental('freeze');
      else if(effect.signature==='thunder'||effect.signature==='pulse')this.cue(SIGNATURE_CUES.Fork,{pan,distance,level:.51},'network',.19);
      else if(effect.signature==='fire')this.cue(SIGNATURE_CUES.Daybreak,{pan,distance,level:.64},'flare',.21);
      else if (effect.signature==='fracture'||effect.boon === 'shatter') this.playElemental('shatter');
      else if (effect.boon === 'overload') this.playElemental('reactor');
    }
  }
  playUi(cue: UiCue): void {
    if (cue === 'death' || cue === 'victory' || cue === 'room-clear') { this.stopLoops(); this.stopHeartbeat(); }
    if (cue === 'death' || cue === 'victory') this.stopAmbience();
    const route = UI_SFX_MAP[cue];
    this.playSfx(route.clipId, { bus: 'ui', level: route.level, priority: route.priority },
      `ui:${cue}`, route.interval, MENU_CUES.has(cue), uiRecipe(cue));
  }
  playPistol(): void { this.weapon('pistol'); }
  playRifle(): void { this.weapon('rifle'); }
  playShotgun(): void { this.weapon('shotgun'); }
  playPlasma(): void { this.weapon('plasma'); }
  playRocket(): void { this.weapon('rocket'); }
  playGrenade(): void { this.playImpact('grenade'); }
  playExplosion(pan = 0, distance = 0): void { this.explosion('explosion', pan, distance); }
  playAlien(pan = 0, distance = 0): void { this.enemy('crawler', 'attack', false, pan, distance); }
  playConfirmedHit(blocked = false): void { this.playImpact(blocked ? 'armor' : 'flesh', {}, 'confirmed-hit', .055); }
  playBodyImpact(pan = 0, distance = 0): void { this.playImpact('body', { pan, distance }); }
  playElemental(kind: ElementalCue): void {
    if (!this.rateLimit(`elemental-${kind}`, kind === 'reactor' ? .22 : kind === 'freeze' ? .14 : .10)) return;
    if (this.options.loadSamples !== false) {
      const clipId = ELEMENTAL_SFX_MAP[kind];
      const sfx = this.sfxBuffers.get(clipId);
      if (sfx) { this.mixer!.play(sfx, { bus: 'impacts', level: .72, priority: 55, group: clipId }); return; }
      void this.loadSfxClip(clipId);
    }
    let buffer = this.elementalBuffers.get(kind);
    if (!buffer) { buffer = this.pcmBuffer(elementalCueSamples(kind, SYNTH_SAMPLE_RATE), SYNTH_SAMPLE_RATE); this.elementalBuffers.set(kind, buffer); }
    this.mixer!.play(buffer, { bus: 'impacts', level: .65, priority: 55 });
  }
  syncFrozen(ids: readonly number[], roomRevision: number): void {
    if (this.effectsPaused || this.destroyed) return;
    if (roomRevision !== this.frozenRoom) { this.frozenRoom = roomRevision; this.frozenIds.clear(); this.stopLoops(); }
    let onset = false;
    for (let i = 0; i < ids.length; i++) if (!this.frozenIds.has(ids[i])) { onset = true; break; }
    if (onset) this.playElemental('freeze');
    this.frozenIds.clear(); for (let i = 0; i < ids.length; i++) this.frozenIds.add(ids[i]);
  }
  playAlert(cue: AlertCue, pan = 0, distance = 0): void {
    this.alert(cue, { pan, distance });
  }
  playPickup(): void { this.playAlert('pickup'); }
  playAlarm(): void { this.playUi('boss-intro'); }
  /** Legacy gesture helper; paused menu clicks remain available as before. */
  playUI(): void {
    const play = () => {
      const route = UI_SFX_MAP.select;
      this.playSfx(route.clipId, { bus: 'ui', level: route.level, priority: route.priority, group: 'ui:select' }, 'ui:select', route.interval, true, uiRecipe('select'));
    };
    if (this.usable()) play();
    else void this.unlock().then(ok => { if (ok) play(); });
  }
  syncCombat(snapshot: CombatSnapshot): void {
    const previous = this.previousCombat; this.previousCombat = snapshot;
    if (snapshot.dead) { this.stopLoops(); this.stopAmbience(); this.stopHeartbeat(); }
    else if (previous?.dead) { this.startAmbience(); this.updateHeartbeat(); }
    if (previous && previous.armor > 0 && snapshot.armor <= 0 && !snapshot.dead) this.playAlert('armor');
    if (snapshot.dead || !snapshot.reloading || previous?.weaponId !== snapshot.weaponId) this.cancelReload();
    if (previous && previous.weaponId !== snapshot.weaponId && !snapshot.dead) this.playImpact('switch');
    if(previous?.weaponId===snapshot.weaponId&&previous.magazine>0&&snapshot.magazine===0&&snapshot.reserve===0)this.playImpact('dry');
    if (snapshot.reloading && (!previous?.reloading || previous.weaponId !== snapshot.weaponId)) this.playReload(snapshot.reloadRemainingMs);
  }
  /** Stable diagnostics for tests/audition, never used to influence gameplay. */
  get diagnostics(): Readonly<{ voices: number; loops: number; buffers: number; admitted: number; rejected: number; highWater: number; warmed: number }> {
    return { voices: this.mixer?.voices.size ?? 0, loops: this.loops.size, buffers: this.sfxBuffers.size + this.cueBuffers.size,
      admitted: this.mixer?.admitted ?? 0, rejected: this.mixer?.rejected ?? 0, highWater: this.mixer?.highWater ?? 0, warmed: this.warmIndex };
  }
  destroy(): void {
    if (this.destroyed) return;
    this.pauseAll(); this.destroyed = true;
    this.endCombatPreparation();
    this.buffers.clear(); this.sfxBuffers.clear(); this.sfxDecoding.clear(); this.cueBuffers.clear(); this.elementalBuffers.clear(); this.frozenIds.clear(); this.lastPlayed.clear(); this.variants.clear(); this.previousCombat = null;
    this.mixer?.destroy(); this.mixer = null;
    const context = this.context; this.context = null;
    context?.removeEventListener('statechange', this.stateChanged);
    if (context && 'close' in context && context.state !== 'closed') void (context as AudioContext).close().catch(() => undefined);
  }

  private isOffline(): boolean { return !!this.options.context && 'startRendering' in this.options.context; }
  private usable(): boolean { return !this.destroyed && this.context !== null && (this.context.state === 'running' || (this.isOffline() && this.context.state === 'suspended')) && this.mixer !== null; }
  private audible(allowPaused = false): boolean { return this.usable() && this.volumes.master > 0 && this.volumes.effects > 0 && (!this.effectsPaused || allowPaused); }
  private rateLimit(key: string, interval: number, allowPaused = false): boolean {
    if (!this.audible(allowPaused)) return false;
    const now = this.context!.currentTime;
    if (now - (this.lastPlayed.get(key) ?? -Infinity) < interval) return false;
    this.lastPlayed.set(key, now); return true;
  }
  private pcmBuffer(pcm: Float32Array, rate: number): AudioBuffer {
    const buffer = this.context!.createBuffer(1, pcm.length, rate); buffer.getChannelData(0).set(pcm); return buffer;
  }
  private buffer(recipe: CueRecipe, variant = 0): AudioBuffer {
    const key = `${recipe.id}:${variant}`;
    let buffer = this.cueBuffers.get(key);
    if (!buffer) { buffer = this.pcmBuffer(synthesize(recipe, SYNTH_SAMPLE_RATE, variant), SYNTH_SAMPLE_RATE); this.cueBuffers.set(key, buffer); }
    return buffer;
  }
  private readyBuffer(recipe:CueRecipe,variant=0):AudioBuffer|undefined {
    const key=`${recipe.id}:${variant}`,buffer=this.cueBuffers.get(key);
    if(buffer)return buffer;
    // Interface cues are short and sound on screens that never fight: build them on demand so a first play is never silent.
    if(!this.combatKit||this.options.prewarm===false||(recipe.bus==='ui'&&recipe.duration<=1.2))return this.buffer(recipe,variant);
    if(!this.pendingBuffers.has(key)){
      const generation=this.warmGeneration;
      const done=()=>{
        if(generation===this.warmGeneration&&!this.cueBuffers.has(key))
          setTimeout(()=>{if(generation===this.warmGeneration&&!this.cueBuffers.has(key))this.buffer(recipe,variant);},0);
      };
      if(!this.requestWorkerBuffer(recipe,done,variant)){
        this.pendingBuffers.set(key,[done]);
        setTimeout(()=>{
          if(generation!==this.warmGeneration)return;
          this.pendingBuffers.delete(key);done();
        },0);
      }
    }
    return undefined;
  }
  private loadSfxClip(id: string): Promise<AudioBuffer | undefined> {
    const cached = this.sfxBuffers.get(id);
    if (cached) return Promise.resolve(cached);
    const existing = this.sfxDecoding.get(id);
    if (existing) return existing;
    const context = this.context;
    const spec = SFX_BY_ID.get(id);
    if (!context || !spec || this.destroyed || this.options.loadSamples === false) return Promise.resolve(undefined);
    const task = (async () => {
      try {
        const data = await loadEncodedSfx(id);
        if (!data || this.destroyed || context !== this.context) return undefined;
        const raw = await context.decodeAudioData(data.slice(0));
        if (this.destroyed || context !== this.context) return undefined;
        const polished = polishAudioBuffer(context, raw, spec);
        this.sfxBuffers.set(id, polished);
        return polished;
      } catch {
        return undefined;
      } finally {
        this.sfxDecoding.delete(id);
      }
    })();
    this.sfxDecoding.set(id, task);
    return task;
  }
  private playSfx(
    clipId: string,
    options: VoiceOptions,
    key = clipId,
    interval = .06,
    allowPaused = false,
    fallback?: CueRecipe,
  ): MixVoice | null {
    if (!this.rateLimit(key, interval, allowPaused)) return null;
    if (this.options.loadSamples !== false) {
      const sfx = this.sfxBuffers.get(clipId);
      if (sfx) return this.mixer!.play(sfx, { group: key, ...options });
      void this.loadSfxClip(clipId);
    }
    if (fallback) {
      const buffer = this.readyBuffer(fallback);
      if (buffer) {
        const { rate: _rate, level, bus, priority, ...rest } = options;
        return this.mixer!.play(buffer, { bus: fallback.bus ?? bus, priority: fallback.priority ?? priority ?? 45, group: fallback.id, level, ...rest });
      }
    }
    return null;
  }
  private contact(e: GameEffect, pan: number, distance: number): void {
    const material = e.contact === 'armor' ? 'armor' : e.weapon === 'plasma' ? 'plasma-hit' : 'flesh';
    const cue = !e.contact ? 'wall' : e.contact === 'blocked' ? 'blocked' : e.lethal ? 'kill' : material;
    if (!e.weapon || !e.damage || e.damage <= 0) {
      this.playImpact(cue, {pan, distance, level: e.contact ? .53 : .32});
      return;
    }
    const heavy = (e.pellets ?? 0) >= 3 || e.weapon === 'rocket' || e.plateBroken;
    const step = this.variants.get('contact') ?? 0;
    const pitch = (heavy ? .86 : e.precision ? 1.08 : 1) * [1,.965,1.04,.99][step];
    // Keep distinct rate limits for front and rear even when both land in one tick.
    const key = e.pierced ? 'impact:rear' : e.plateBroken ? 'impact:break' : 'impact:weapon:' + cue;
    const level = e.lethal ? .78 : heavy ? .75 : .58;
    if (!this.playImpact(cue, {pan, distance, rate: pitch, level}, key)) return;
    this.variants.set('contact',(step+1)%4);
    const rupture=e.contact==='damage'&&(e.lethal||heavy||e.precision);
    const accent = e.plateBroken ? HIT_ACCENTS.fracture : e.pierced ? HIT_ACCENTS.through : rupture ? HIT_ACCENTS.rupture : HIT_ACCENTS.strike;
    this.cue(accent, {pan:pan*.52,distance:distance*.35,rate:pitch,
      level:accent!==HIT_ACCENTS.strike?.88:heavy||e.lethal||e.exposedHit||e.precision?.75:.54});
  }
  private playImpact(id: ImpactCueId, options: Partial<VoiceOptions> = {}, key?: string, interval?: number): MixVoice | null {
    const route = IMPACT_SFX_MAP[id];
    const recipe = impactRecipe(id);
    return this.playSfx(
      route.clipId,
      { bus: recipe.bus, priority: route.priority ?? recipe.priority ?? 45, level: route.level, rate: route.rate, ...options },
      key ?? recipe.id,
      interval ?? route.interval ?? recipe.interval ?? .06,
      false,
      recipe,
    );
  }
  private alert(cue: AlertCue, options: Partial<VoiceOptions> = {}): MixVoice | null {
    const route = ALERT_SFX_MAP[cue];
    const recipe = ALERTS[cue];
    return this.playSfx(
      route.clipId,
      { bus: route.bus, level: route.level, rate: route.rate, priority: route.priority, ...options },
      recipe.id,
      route.interval,
      false,
      recipe,
    );
  }
  private cue(recipe: CueRecipe, options: Partial<VoiceOptions> = {}, key = recipe.id, interval = recipe.interval ?? .06, allowPaused = false): MixVoice | null {
    if (!this.rateLimit(key, interval, allowPaused)) return null;
    const buffer=this.readyBuffer(recipe);
    return buffer?this.mixer!.play(buffer, { bus: recipe.bus, priority: recipe.priority ?? 45, group: recipe.id, ...options }):null;
  }
  private weapon(id: WeaponCueId, pan = 0, distance = 0): void {
    const recipe = weaponRecipe(id);
    if (!this.rateLimit(recipe.id, recipe.interval ?? .045)) return;
    const variant = (this.variants.get(id) ?? 0) % BLAST_SUFFIXES.length; this.variants.set(id, variant + 1);
    const rate = [.985, 1, 1.018][variant], level = [.97, 1, .95][variant];
    const baseId = WEAPON_CLIPS[id];
    const primaryId = baseId.endsWith('-blast') ? baseId + BLAST_SUFFIXES[variant] : baseId;
    const primary = this.sfxBuffers.get(primaryId) ?? this.sfxBuffers.get(baseId);
    if (primary) {
      this.mixer!.play(primary, { bus: 'weapons', level: id === 'shotgun' ? level * .95 : level * .88, pan, distance, rate, priority: 65, group: primaryId });
      if (id === 'shotgun') {
        const pump = this.sfxBuffers.get('weapon-shotgun-pump');
        if (pump) this.mixer!.play(pump, { bus: 'weapons', level: .68, pan, distance, rate: [.99, 1, 1.015][variant], delay: .34, priority: 58, group: 'weapon:shotgun:pump' });
        else void this.loadSfxClip('weapon-shotgun-pump');
        const shell = this.sfxBuffers.get('weapon-shotgun-shell');
        if (shell && this.rateLimit('shotgun-shell', .18)) {
          this.mixer!.play(shell, { bus: 'impacts', level: .35, pan: pan + .26, distance, rate: [.97, 1.01, 1.04][variant], delay: .54, priority: 24, group: 'weapon:shotgun:shell' });
        } else if (!shell) void this.loadSfxClip('weapon-shotgun-shell');
      } else if (id === 'pistol' || id === 'rifle') {
        const casing = this.sfxBuffers.get('weapon-brass-casing');
        if (casing && this.rateLimit('brass-casing', .15)) {
          this.mixer!.play(casing, { bus: 'impacts', level: .19, pan: pan + .16 + .08 * variant, distance, rate: [.94, .98, 1.02][variant], delay: .15, priority: 18, group: 'weapon:casing' });
        } else if (!casing) void this.loadSfxClip('weapon-brass-casing');
      }
      return;
    }
    if (this.options.loadSamples !== false) {
      void this.loadSfxClip(primaryId);
      if (id === 'shotgun') { void this.loadSfxClip('weapon-shotgun-pump'); void this.loadSfxClip('weapon-shotgun-shell'); }
      else if (id === 'pistol' || id === 'rifle') void this.loadSfxClip('weapon-brass-casing');
    }
    const buffer = this.readyBuffer(recipe, variant);
    if (buffer) this.mixer!.play(buffer, { bus: 'weapons', level, pan, distance, rate, priority: 65, group: recipe.id });
    if (id === 'pistol' || id === 'shotgun' || id === 'rifle') this.cue(impactRecipe('shell'), { pan, distance, delay: id === 'shotgun' ? .32 : .15, level: .3 });
  }
  private explosion(kind: 'small-explosion' | 'explosion' | 'large-explosion', pan: number, distance: number): void {
    if (!this.playImpact(kind, { pan, distance, level: kind === 'large-explosion' ? .92 : .88 }, 'explosion', .07)) return;
    this.duck(kind === 'large-explosion' ? .46 : .68, .25);
  }
  private enemy(family: string, phase: 'warning' | 'attack' | 'death', elite = false, pan = 0, distance = 0, durationMs?: number, seed = 0): void {
    const swarm=family==='crawler'&&phase!=='death';
    for(let i=this.swarmVoices.length-1;i>=0;i--)if(!this.mixer?.voices.has(this.swarmVoices[i])||this.swarmVoices[i].end<=(this.context?.currentTime??0))this.swarmVoices.splice(i,1);
    if(swarm&&this.swarmVoices.length>=3)return;
    const variation = seed ? .93 + (seed % 111) / 1000 : 1;
    const route = resolveEnemySfx(family, phase, elite);
    const sfx = this.options.loadSamples !== false ? this.sfxBuffers.get(route.clipId) : undefined;
    if (sfx) {
      const stretch = phase === 'warning' && durationMs && durationMs > 0 ? Math.max(.88, Math.min(1.04, sfx.duration * 1000 / durationMs)) : 1;
      const rate = route.baseRate * variation * Math.sqrt(this.hostileTimeScale) * stretch;
      const voice = this.playSfx(
        route.clipId,
        { bus: route.bus, level: route.level, priority: route.priority, pan, distance, group: `${family}:${phase}`, rate },
        swarm ? `swarm:${phase}` : `${family}:${phase}`,
        route.interval,
      );
      if (swarm && voice) this.swarmVoices.push(voice);
      return;
    }
    if (this.options.loadSamples !== false) void this.loadSfxClip(route.clipId);
    const recipe = enemyRecipe(family, phase, elite);
    const voice = this.cue(recipe, { pan, distance, group: `${family}:${phase}`, rate: variation * Math.sqrt(this.hostileTimeScale)*(phase==='warning'&&durationMs&&durationMs>0?recipe.duration*1000/durationMs:1) },swarm?`swarm:${phase}`:recipe.id);
    if(swarm&&voice)this.swarmVoices.push(voice);
  }
  private handleAbility(event: AbilityEvent, pan: number, distance: number): void {
    if (event.phase === 'denied' || event.phase === 'ready' || event.phase === 'overdrive-ready') {
      this.playUi(event.phase === 'denied' ? 'denied' : event.phase === 'ready' ? 'ability-ready' : 'overdrive-ready'); return;
    }
    if (event.ability === 'evade' && event.phase !== 'dash-start') return;
    const key = `${event.ability}:${event.entityId ?? 'self'}`;
    if (event.phase === 'end' || event.phase === 'burst') this.stopLoop(key);
    const route = resolveAbilitySfx(event.ability, event.phase);
    this.playSfx(
      route.clipId,
      { bus: 'abilities', level: route.level, rate: route.rate, priority: route.priority, pan, distance, group: `${event.ability}:${event.phase}` },
      `${event.ability}:${event.phase}`,
      route.interval,
      false,
      abilityRecipe(event),
    );
    const loopClipId = this.options.loadSamples !== false ? resolveAbilityLoopSfx(event.ability) : null;
    const recipe = loopClipId ? null : abilityLoopRecipe(event.ability);
    // The first entity tick precedes activation impact, which has no ID. A fresh
    // periodic tick may also restore a loop after pause; explicit end still owns expiry.
    const loopStart = event.entityId !== undefined
      ? event.phase === 'tick' || event.phase === 'impact'
      : event.ability === 'overclock' && event.phase === 'impact';
    if ((loopClipId || recipe) && loopStart && !this.loops.has(key) && !this.pendingLoops.has(key) && this.audible() && !this.previousCombat?.dead && this.loops.size + this.pendingLoops.size < 8) {
      const expiresAt = this.context!.currentTime + (event.durationMs || ABILITY_CATALOG[event.ability].durationMs || 3000) / 1000 + .1;
      const epoch = this.loopEpoch;
      if (loopClipId) {
        const loopBuffer = this.sfxBuffers.get(loopClipId);
        if (loopBuffer) this.startLoopBuffer(loopBuffer, key, event.ability, pan, distance, expiresAt, .72);
        else {
          this.pendingLoops.add(key);
          void this.loadSfxClip(loopClipId).then(loaded => {
            if (epoch !== this.loopEpoch || !this.pendingLoops.delete(key) || !loaded) return;
            this.startLoopBuffer(loaded, key, event.ability, pan, distance, expiresAt, .72);
          });
        }
      } else if (recipe) {
        if (!this.cueBuffers.has(`${recipe.id}:0`)) {
          this.pendingLoops.add(key);
          const requested = this.requestWorkerBuffer(recipe, () => {
            if (epoch !== this.loopEpoch || !this.pendingLoops.delete(key)) return;
            this.startAbilityLoop(recipe, key, event.ability, pan, distance, expiresAt);
          });
          if (!requested) { this.pendingLoops.delete(key); this.startAbilityLoop(recipe, key, event.ability, pan, distance, expiresAt); }
        } else this.startAbilityLoop(recipe, key, event.ability, pan, distance, expiresAt);
      }
    }
    if (event.slot === 'overdrive' && (event.phase === 'impact' || event.phase === 'cast')) this.duck(.53, .42);
  }
  private startAbilityLoop(recipe: CueRecipe, key: string, ability: string, pan: number, distance: number, expiresAt: number): void {
    const buffer = this.readyBuffer(recipe);
    if (buffer) this.startLoopBuffer(buffer, key, ability, pan, distance, expiresAt, .8);
  }
  private startLoopBuffer(buffer: AudioBuffer, key: string, ability: string, pan: number, distance: number, expiresAt: number, level: number): void {
    if (!this.audible() || this.previousCombat?.dead || expiresAt <= this.context!.currentTime + .02) return;
    const voice = this.mixer!.play(buffer, { bus: 'abilities', priority: 60, pan, distance, loop: true, level, fadeIn: .2 });
    if (!voice) return;
    this.loops.set(key, { voice, ability }); this.mixer!.expire(voice, expiresAt - this.context!.currentTime);
    voice.source.addEventListener('ended', () => { if (this.loops.get(key)?.voice === voice) this.loops.delete(key); }, { once: true });
  }
  private stopLoop(key: string): void { this.pendingLoops.delete(key); const loop = this.loops.get(key); if (loop) { this.mixer?.stop(loop.voice); this.loops.delete(key); } }
  private stopLoops(): void { this.loopEpoch++; this.pendingLoops.clear(); for (const loop of this.loops.values()) this.mixer?.stop(loop.voice); this.loops.clear(); }
  private startAmbience(): void {
    if (!this.environment || !this.audible() || this.ambience || this.previousCombat?.dead) return;
    const env = this.environment;
    const profile = ENVIRONMENT_PROFILES[env];
    if (this.options.loadSamples !== false) {
      const clipId = ENVIRONMENT_SFX_MAP[env];
      const buffer = this.sfxBuffers.get(clipId);
      if (!buffer) {
        void this.loadSfxClip(clipId).then(loaded => { if (loaded && this.environment === env && !this.ambience) this.startAmbience(); });
        return;
      }
      this.mixer!.setReverb(profile.reverbSeconds, profile.damping);
      this.ambience = this.mixer!.play(buffer, { bus: 'ambience', priority: 95, loop: true, level: .85, fadeIn: .8 });
      return;
    }
    if (!this.cueBuffers.has(`${profile.recipe.id}:0`) && this.requestWorkerBuffer(profile.recipe, () => this.startAmbience())) return;
    this.mixer!.setReverb(profile.reverbSeconds, profile.damping);
    const buffer=this.readyBuffer(profile.recipe);if(!buffer)return;
    this.ambience = this.mixer!.play(buffer, { bus: 'ambience', priority: 95, loop: true, fadeIn: .8 });
  }
  private stopAmbience(fade = .018): void { if (this.ambience) this.mixer?.stop(this.ambience, fade); this.ambience = null; }
  private updateHeartbeat(): void {
    if (this.danger < .7 || !this.audible() || this.previousCombat?.dead) { this.stopHeartbeat(); return; }
    if (this.heartbeat) return;
    if (this.options.loadSamples !== false) {
      const buffer = this.sfxBuffers.get('system-heartbeat');
      if (!buffer) {
        void this.loadSfxClip('system-heartbeat').then(loaded => { if (loaded && !this.heartbeat) this.updateHeartbeat(); });
        return;
      }
      this.heartbeat = this.mixer!.play(buffer, { bus: HEARTBEAT_RECIPE.bus, priority: 90, loop: true, level: .52, fadeIn: .12 });
      return;
    }
    const buffer=this.readyBuffer(HEARTBEAT_RECIPE);
    if (buffer) this.heartbeat = this.mixer!.play(buffer, { bus: HEARTBEAT_RECIPE.bus, priority: 90, loop: true, level: .38 });
  }
  private stopHeartbeat(): void { if (this.heartbeat) this.mixer?.stop(this.heartbeat); this.heartbeat = null; }
  private duck(depth: number, hold: number): void { if (this.audible()) this.mixer?.duck(depth, hold); }
  private playReload(durationMs: number, resume = false): void {
    this.cancelReload(); if (!this.audible()) return;
    if(this.previousCombat?.weaponId==='plasma'){
      const buffer = (this.options.loadSamples !== false ? this.sfxBuffers.get('weapon-vent') : undefined) ?? this.readyBuffer(impactRecipe('vent'));
      if (this.options.loadSamples !== false && !this.sfxBuffers.has('weapon-vent')) void this.loadSfxClip('weapon-vent');
      if(!buffer)return;
      const voice=this.mixer!.play(buffer,{bus:'weapons',level:.68,priority:60});
      if(voice)this.reloadVoices.push(voice);
      return;
    }
    const duration = Math.max(.15, durationMs / 1000);
    if (this.options.loadSamples !== false) {
      const steps: ReadonlyArray<readonly [string, number, number]> = resume
        ? [['reload-bolt-rack', Math.max(0, duration - .36), .72]]
        : [['reload-mag-out', 0, .65], ['reload-mag-in', Math.max(.08, duration * .48 - .1), .70], ['reload-bolt-rack', Math.max(.12, duration - .36), .74]];
      let missing = false;
      for (const [clipId, delay, level] of steps) {
        const sfx = this.sfxBuffers.get(clipId);
        if (!sfx) { missing = true; void this.loadSfxClip(clipId); continue; }
        const voice = this.mixer!.play(sfx, { bus: 'weapons', level, priority: 60, delay });
        if (voice) this.reloadVoices.push(voice);
      }
      if (!missing || this.reloadVoices.length > 0) return;
    }
    const cues = resume ? [[Math.max(0, duration - .36)]] : [[0], [Math.max(.08, duration * .48 - .1)], [Math.max(.12, duration - .36)]];
    for (const [delay] of cues) {
      const buffer=this.readyBuffer(impactRecipe('reload'));if(!buffer)return;
      const voice = this.mixer!.play(buffer, { bus: 'weapons', level: .65, priority: 60, delay });
      if (voice) this.reloadVoices.push(voice);
    }
  }
  private cancelReload(): void { for (const voice of this.reloadVoices) this.mixer?.stop(voice); this.reloadVoices.length = 0; }
  private loadScore(): Promise<void> | undefined {
    const context = this.context;
    if (!context || this.options.loadSamples === false || !this.volumes.music || !this.volumes.master) return;
    return this.scoreLoading ??= Promise.all(MUSIC_FILES.map(async name => {
      try {
        const data = await loadEncodedMusic(name);
        if (!data || this.destroyed || context !== this.context) return;
        const buffer = await context.decodeAudioData(data.slice(0));
        if (this.destroyed || context !== this.context || buffer.duration < SCORE_LENGTH + SCORE_PAD) return;
        this.buffers.set(name, buffer);
        this.startMusic();
      } catch { /* Each stem can play independently if its partner fails to decode. */ }
    })).then(() => undefined);
  }
  private stopStems(): void {
    if (this.context && this.stems.size) {
      this.musicPosition = (this.musicPosition + this.context.currentTime - this.musicStartedAt) % SCORE_LENGTH;
    }
    for (const voice of this.stems.values()) this.mixer?.stop(voice);
    this.stems.clear();
  }
  private startMusic(): void {
    if (!this.usable() || this.musicPaused || !this.volumes.master || !this.volumes.music || this.stems.size === MUSIC_FILES.length) return;
    if (!this.scoreLoading) void this.loadScore();
    if (!this.buffers.size) return;
    const now = this.context!.currentTime;
    if (!this.stems.size) this.musicStartedAt = now;
    // A late decode joins at the current beat, including after a mute or pause.
    const offset = SCORE_PAD + (this.musicPosition + now - this.musicStartedAt) % SCORE_LENGTH;
    let changed = false;
    for (const [name, buffer] of this.buffers) {
      if (this.stems.has(name)) continue;
      const voice = this.mixer!.play(buffer, {
        bus: 'music', level: 0, priority: 100, loop: true, offset,
        loopStart: SCORE_PAD, loopEnd: SCORE_PAD + SCORE_LENGTH,
      });
      if (voice) { this.stems.set(name, voice); changed = true; }
    }
    if (changed) this.mixMusic();
  }
  private mixMusic(): void {
    if (!this.context) return;
    const now = this.context.currentTime;
    const pressure = clamp01((this.intensity - .08) / .77);
    const drive = pressure * pressure * (3 - 2 * pressure);
    const levels = this.scoreScene === 'menu' ? [1.32, .09]
      : this.scoreScene === 'intermission' ? [.83, 0]
      : [.88 - .34 * drive, .12 + .80 * drive];
    for (const [index, name] of MUSIC_FILES.entries()) {
      const gain = this.stems.get(name)?.gain.gain;
      if (!gain) continue;
      gain.cancelAndHoldAtTime(now);
      gain.setTargetAtTime(levels[index], now, index === 1 && drive > .4 ? .33 : .56);
    }
  }
  /** Prepare before the first playable frame. All authored enemy families are
   * included because conditions, reinforcements and summons can change the mix. */
  prepareCombat(kit: RigId | readonly AbilityId[]): Promise<void> {
    const ids = [...new Set(typeof kit === 'string' ? rigAbilityIds(kit) : kit)].sort();
    const key = ids.join(',');
    this.combatKit = ids;
    const cached = this.combatWarm.get(key);
    if (cached) return cached;
    if(!this.usable()||!this.volumes.master||!this.volumes.effects||this.options.prewarm===false)return Promise.resolve();
    this.mixer?.setSourceReserve(true);
    const sampled = this.options.loadSamples !== false;
    const samples = sampled ? [...new Set([
        ...COMBAT_CORE_CLIP_IDS,
        ...STARTUP_UI_CLIP_IDS,
        ...rigClipIds(ids),
        ...(this.environment ? [ENVIRONMENT_SFX_MAP[this.environment]] : []),
      ])].map(id => this.loadSfxClip(id)) : [];
    if (sampled) for (const id of Object.values(ENVIRONMENT_SFX_MAP)) void this.loadSfxClip(id);
    const generation=this.warmGeneration;
    const abilities=ABILITY_RECIPES.filter(recipe=>{
      const [, ability, phase] = recipe.id.split(':');
      if (sampled) return ability === 'evade' && phase === 'dash-start' && ids.includes(ability);
      return ability === 'feedback' || (ids.includes(ability as AbilityId) && (ability !== 'evade' || phase === 'dash-start'));
    });
    const jobs=[...abilities,...Object.values(SIGNATURE_CUES),...UI_RECIPES,...(sampled ? [...Object.values(HIT_ACCENTS),ALERTS.pickup] : [...COMBAT_RECIPES,...Object.values(ALERTS),HEARTBEAT_RECIPE])]
      .map(recipe=>({recipe,variant:0}));
    if (!sampled) for(const weapon of ['pistol','rifle','shotgun','plasma','rocket'] as const)
      for(let variant=1;variant<=2;variant++)jobs.push({recipe:weaponRecipe(weapon),variant});
    const warm=Promise.all([...samples,...jobs.map(({recipe,variant})=>new Promise<void>(resolve=>{
      if(this.cueBuffers.has(`${recipe.id}:${variant}`)){resolve();return;}
      const done=()=>{
        if(generation===this.warmGeneration&&!this.cueBuffers.has(`${recipe.id}:${variant}`))this.buffer(recipe,variant);
        resolve();
      };
      if(!this.requestWorkerBuffer(recipe,done,variant))setTimeout(done,0);
    }))]).then(()=>undefined);
    this.combatWarm.set(key,warm);
    return warm;
  }
  endCombatPreparation():void {
    this.combatKit=undefined;
    this.cancelWarm();
    this.cueBuffers.clear();this.elementalBuffers.clear();
    this.variants.clear();this.lastPlayed.clear();this.warmIndex=0;
  }
  private cancelWarm():void {
    this.warmGeneration++;this.combatWarm.clear();
    if(this.warmTimer!==null)clearTimeout(this.warmTimer);
    this.warmTimer=null;this.warmInFlight=false;
    this.mixer?.setSourceReserve(false);
    this.synthWorker?.terminate();this.synthWorker=null;
    const pending=[...this.pendingBuffers.values()];this.pendingBuffers.clear();
    for(const callbacks of pending)for(const callback of callbacks)callback();
  }

  private scheduleWarm(): void {
    if (!this.volumes.master || !this.volumes.effects || this.options.prewarm===false || this.warmTimer !== null || this.warmInFlight || this.warmIndex >= AUDIO_RECIPES.length || this.destroyed) return;
    this.warmTimer = setTimeout(() => {
      this.warmTimer = null;
      if (this.destroyed || !this.context) return;
      const recipe = AUDIO_RECIPES[this.warmIndex];
      if (!this.cueBuffers.has(`${recipe.id}:0`)) {
        this.warmInFlight = true;
        const generation=this.warmGeneration;
        if (this.requestWorkerBuffer(recipe, () => { if(generation!==this.warmGeneration)return;this.warmInFlight = false; this.warmIndex++; this.scheduleWarm(); })) return;
        this.warmInFlight = false; this.buffer(recipe);
      }
      this.warmIndex++;
      this.scheduleWarm();
    }, 24);
  }
  /** Workers are optional; unsupported/failed workers fall back to one task per recipe. */
  private requestWorkerBuffer(recipe: CueRecipe, done: () => void, variant=0): boolean {
    if (this.options.prewarm === false || this.workerFailed || typeof Worker === 'undefined' || this.destroyed) return false;
    if (!this.synthWorker) {
      try {
        this.synthWorker = new Worker(new URL('./synthesisWorker.ts', import.meta.url), { type: 'module' });
        this.synthWorker.onmessage = (event: MessageEvent<{ key: string; samples?: ArrayBuffer; error?: boolean }>) => {
          if (this.destroyed || !this.context) return;
          const { key, samples, error } = event.data;
          const callbacks = this.pendingBuffers.get(key); this.pendingBuffers.delete(key);
          if (error || !samples) { this.workerFailed = true; this.synthWorker?.terminate(); this.synthWorker = null; const rest=[...this.pendingBuffers.values()];this.pendingBuffers.clear();for(const group of rest)for(const callback of group)callback(); }
          else if (!this.cueBuffers.has(key)) this.cueBuffers.set(key, this.pcmBuffer(new Float32Array(samples), SYNTH_SAMPLE_RATE));
          if (callbacks) for (const callback of callbacks) callback();
        };
        this.synthWorker.onerror = () => {
          this.workerFailed = true; this.synthWorker?.terminate(); this.synthWorker = null;
          const pending = [...this.pendingBuffers.values()]; this.pendingBuffers.clear();
          for (const callbacks of pending) for (const callback of callbacks) callback();
        };
      } catch { this.workerFailed = true; return false; }
    }
    const key = `${recipe.id}:${variant}`, pending = this.pendingBuffers.get(key);
    if (pending) { pending.push(done); return true; }
    this.pendingBuffers.set(key, [done]); this.synthWorker.postMessage({ key, recipe, variant }); return true;
  }
}
