import { ARC_STEP_SECONDS } from '../roguelike/elementalImpact';
import type { GameEffect } from '../../DepthGame';
import type { CombatSnapshot } from '../combat/CombatSystem';
import type { QueenBossPhase } from '../enemies/QueenBossSystem';
import type { AbilityEvent } from '../abilities/contract';
import { ABILITY_CATALOG } from '../abilities/catalog';
import { elementalCueSamples, type ElementalCue } from './elementalCues';
import { DEFAULT_MASTER_VOLUME } from './preferences';
import type { AudioCombatState, AudioEnvironment, AudioListener, BodyImpactCue, CampaignCue, CampaignMix, GameAudioDirector, UiCue } from './contract';
import { CAMPAIGN_CUES, CAMPAIGN_MIX, PURSER_CUE } from './campaignCues';
import { BodyFoley, type BodyLayer } from './bodyFoley';
import { MixEngine, type MixVoice, type VoiceOptions } from './MixEngine';
import { SYNTH_SAMPLE_RATE, cueSeed, synthesize, type AudioBus, type CueRecipe } from './synthesis';
import { ABILITY_RECIPES, abilityLoopRecipe, abilityRecipe } from './abilityCues';
import {
  BODY_CUES,
  BULLET_WALL_CUE,
  COMBAT_RECIPES,
  ELITE_CUES,
  HIT_ACCENTS,
  HIT_CONFIRM_CUES,
  HIT_PREWARM_RECIPES,
  MATERIAL_IMPACT_CUES,
  SIGNATURE_CUES,
  SUB_PUNCH_CUES,
  TACTICAL_CUES,
  WEAPON_BODY_CUES,
  enemyRecipe,
  impactRecipe,
  weaponRecipe,
  type ImpactCueId,
  type WeaponCueId,
} from './combatCues';
import { ENVIRONMENT_PROFILES, ENVIRONMENT_RECIPES, HEARTBEAT_RECIPE } from './environmentCues';
import { ALERTS, type AlertCue } from './alertCues';
import { UI_RECIPES, uiRecipe } from './uiCues';
import { polishAudioBuffer } from './dspPolish';
import { BLAST_SUFFIXES } from './catalogs/combatSfx';
import {
  ALL_SFX_CLIPS,
  ALERT_SFX_MAP,
  ELEMENTAL_SFX_MAP,
  ENVIRONMENT_SFX_MAP,
  IMPACT_SFX_MAP,
  resolveAbilityLoopSfx,
  resolveAbilitySfx,
  resolveEnemySfx,
  SFX_BY_ID,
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
type MusicSample = typeof MUSIC_FILES[number];
const WEAPON_CLIPS: Readonly<Record<WeaponCueId, string>> = {
  pistol: 'weapon-pistol-blast',
  rifle: 'weapon-rifle-blast',
  shotgun: 'weapon-shotgun-blast',
  plasma: 'weapon-plasma-discharge',
  rocket: 'weapon-rocket-launch',
};
const MASS_PITCH: Readonly<Record<string, number>> = {
  crawler: 1.16, stalker: 1.05, spitter: .98, carrier: .87, brute: .77,
  champion: .74, warden: .70, matron: .70, queen: .70,
};
const WEAPON_BODY_LEVELS: Readonly<Record<WeaponCueId, number>> = {
  pistol: .44, rifle: .48, shotgun: .56, plasma: .46, rocket: .54,
};
const RELOAD_PITCH: Readonly<Record<WeaponCueId, number>> = {
  pistol: 1.24, rifle: 1.0, shotgun: .86, plasma: 1.0, rocket: .72,
};
const KILL_STREAK_RATES: readonly number[] = [1.0, 1.059, 1.122, 1.189, 1.26, 1.335];
/** Forward-compatible contact/shot metadata for parallel GameEffect contract extensions. */
type ShotEffect = GameEffect & {
  readonly magazine?: number;
  readonly magazineCapacity?: number;
};
type ContactEffect = Omit<GameEffect, 'contact'> & {
  readonly contact?: 'damage' | 'armor' | 'blocked' | 'wall';
  readonly damageRatio?: number;
  readonly absorbedByArmor?: number;
  readonly healthDamage?: number;
  readonly overkill?: number;
  readonly critKind?: string;
  readonly critMultiplier?: number;
};
async function audioBytes(path: string) {
  const response = await fetch(import.meta.env.BASE_URL + 'assets/audio/' + path);
  if (!response.ok) throw new Error('Audio unavailable: ' + path);
  return response.arrayBuffer();
}
export const AUDIO_RECIPES: readonly CueRecipe[] = [
  ...COMBAT_RECIPES, ...Object.values(SIGNATURE_CUES), ...ABILITY_RECIPES, ...ENVIRONMENT_RECIPES, ...UI_RECIPES, ...Object.values(ALERTS), HEARTBEAT_RECIPE,
  ...Object.values(CAMPAIGN_CUES), PURSER_CUE,
];
type Loop = { voice: MixVoice; ability: string };

/** Presentation-only director. Legacy methods and event routing share the same bounded graph. */
export class AudioSystem implements GameAudioDirector {
  private context: BaseAudioContext | null = null;
  private mixer: MixEngine | null = null;
  private volumes: AudioVolumes;
  private readonly buffers = new Map<MusicSample, AudioBuffer>();
  private readonly sfxBuffers = new Map<string, AudioBuffer>();
  private readonly cueBuffers = new Map<string, AudioBuffer>();
  private readonly elementalBuffers = new Map<ElementalCue, AudioBuffer>();
  private loading: Promise<void> | null = null;
  private decoder?: BaseAudioContext;
  private frozenIds = new Set<number>();
  private frozenRoom = -1;
  private readonly variants = new Map<string, number>();
  private readonly swarmVoices: MixVoice[] = [];
  private readonly lastPlayed = new Map<string, number>();
  private readonly contactCooldown = new Map<string, { at: number; rank: number }>();
  private hitStreak = 0;
  private lastHitAt = -Infinity;
  private killStreak = 0;
  private lastKillAt = -Infinity;
  private burstAt = -Infinity;
  private burstConfirmCount = 0;
  private burstBodyEmitted = false;
  private readonly loops = new Map<string, Loop>();
  private readonly stems = new Map<MusicSample, MixVoice>();
  private scoreScene: AudioCombatState['scoreScene'] = 'combat';
  private reloadVoices: MixVoice[] = [];
  private pumpVoices: MixVoice[] = [];
  private ambience: MixVoice | null = null;
  private ambienceLevel = 1;
  private campaignMix: CampaignMix = 'normal';
  private campaignRevision = -1;
  private campaignCue: CampaignCue | null = null;
  // A cut without a new cue can carry the previous sound (core-lock → core-last).
  private campaignGesture: CampaignCue | null = null;
  private campaignVoice: MixVoice | null = null;
  private campaignOffset = 0;
  private campaignPan = 0;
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
  private warmIndex = 0;
  private synthWorker: Worker | null = null;
  private workerFailed = false;
  private readonly pendingBuffers = new Map<string, Array<() => void>>();
  private readonly busVolumes = new Map<AudioBus, number>();
  private readonly stateChanged = () => {
    if (this.isOffline()) return;
    if (!this.context || this.context.state !== 'running') {
      this.stopCampaign(true);
      this.stopLoops(); this.stopAmbience(); this.stopHeartbeat(); this.stopStems(); this.cancelReload();
    } else if (!this.effectsPaused) { this.startMusic(); this.startAmbience(); this.updateHeartbeat(); }
  };

  /** AudioBuffers can be shared across contexts. Decode without opening a
   * playback device or waiting for the browser's first user gesture. */
  preload(progress: (fraction:number) => void = () => {}): Promise<void> {
    return this.loading ??= this.prepareBank(progress);
  }

  private async prepareBank(progress: (fraction:number) => void) {
    if (this.destroyed) return;
    if (!this.context && !this.options.context && typeof OfflineAudioContext === 'undefined') {
      // Playback stays optional on desktops without Web Audio.
      progress(1);
      return;
    }
    const decoder = this.decoder = this.context ?? this.options.context ?? new OfflineAudioContext(1, 1, 44100);
    const clips = this.options.loadSamples === false ? [] : ALL_SFX_CLIPS;
    const jobs = this.options.prewarm === false ? [] : AUDIO_RECIPES.map(recipe => ({recipe, variant: 0}));
    if (jobs.length) {
      for (const weapon of ['pistol','rifle','shotgun','plasma','rocket'] as const)
        for (let variant=1; variant<=2; variant++) jobs.push({recipe:weaponRecipe(weapon), variant});
      for (const recipe of HIT_PREWARM_RECIPES)
        for (let variant=1; variant<=2; variant++) jobs.push({recipe, variant});
      for (const kind of ['freeze','shatter','reactor'] as const)
        this.elementalBuffers.set(kind, this.pcmBuffer(elementalCueSamples(kind, SYNTH_SAMPLE_RATE), SYNTH_SAMPLE_RATE));
    }
    let next = 0, finished = 0;
    const complete = () => progress(++finished / (clips.length + jobs.length + 1));
    const samples = Array.from({length: 6}, async () => {
      while (!this.destroyed && next < clips.length) {
        const clip = clips[next++];
        try {
          const raw = await decoder.decodeAudioData(await audioBytes('sfx/' + clip.id + '.mp3'));
          if (!this.destroyed) this.sfxBuffers.set(clip.id, polishAudioBuffer(decoder, raw, clip));
        } catch { /* The synthesized cue remains available. */ }
        complete();
      }
    });
    const synthesized = jobs.map(({recipe,variant}) => new Promise<void>(resolve => {
      const done = () => {
        if (!this.destroyed) {
          this.buffer(recipe, variant);
          this.warmIndex++;
          complete();
        }
        resolve();
      };
      if (!this.requestWorkerBuffer(recipe, done, variant)) setTimeout(done, 0);
    }));
    try {
      const score = this.options.loadSamples === false ? [] : MUSIC_FILES.map(async name => {
        try {
          const buffer = await decoder.decodeAudioData(await audioBytes(name));
          if (!this.destroyed && buffer.duration >= SCORE_LENGTH + SCORE_PAD) this.buffers.set(name, buffer);
        } catch { /* Either stem can play on its own. */ }
      });
      await Promise.all([...samples, ...synthesized, Promise.all(score).then(complete)]);
    } finally {
      this.decoder = undefined;
      this.synthWorker?.terminate();
      this.synthWorker = null;
    }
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
      await this.preload();
      if (this.destroyed || context !== this.context) return false;
      this.mixer?.setSourceReserve(this.volumes.master > 0 && this.volumes.effects > 0);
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
    this.mixer?.setSourceReserve(this.volumes.master > 0 && this.volumes.effects > 0);
    if (!this.volumes.master || !this.volumes.effects) this.stopCampaign();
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
    this.stopCampaign(true);
    this.effectsPaused = true; this.pauseMusic(); this.stopLoops(); this.stopAmbience(); this.stopHeartbeat();
    this.mixer?.stopAll(); this.foley.reset(); this.reloadVoices.length = 0; this.pumpVoices.length = 0; this.swarmVoices.length = 0;
  }
  private setCampaignMix(mix: CampaignMix): void {
    this.campaignMix = mix;
    this.mixMusic();
    if (mix === 'normal' || mix === 'silence') this.stopCampaign();
    if (mix !== 'normal') { this.stopLoops(); this.cancelReload(); }
    this.updateHeartbeat();
    if (mix === 'silence') {
      // The score transport keeps its place at zero gain. The blast is dry
      // and nothing from the fight should trail across the cut to black.
      this.stopAmbience();
      if (this.mixer) for (const voice of this.mixer.voices) if (voice.bus !== 'music') this.mixer.stop(voice);
    } else if (this.ambience && this.context) {
      const now = this.context.currentTime, gain = this.ambience.gain.gain;
      gain.cancelAndHoldAtTime(now);
      gain.setTargetAtTime(this.ambienceLevel * CAMPAIGN_MIX[mix].room, now, .16);
    } else this.startAmbience();
  }
  /** The optional campaign owns one physical gesture at a time. A paused
   * gesture resumes from its PCM offset. A new gesture takes its place. */
  syncCampaign(cue: CampaignCue | null, revision: number, mix: CampaignMix, pan = 0, purser = false): void {
    if (this.destroyed || this.effectsPaused) return;
    if (this.campaignMix !== mix) this.setCampaignMix(mix);
    const changed = revision !== this.campaignRevision || this.campaignCue !== cue;
    if (!changed && (!this.campaignOffset || this.campaignVoice)) return;
    if (changed) {
      this.campaignRevision = revision;
      this.campaignCue = cue;
      if (cue) {
        this.stopCampaign();
        this.campaignPan = Number.isFinite(pan) ? Math.min(.85, Math.max(-.85, pan)) : 0;
      }
      if (purser && cue !== 'disconnect' && (mix === 'quiet' || mix === 'pod')) this.cue(PURSER_CUE);
    }
    if (!cue && !this.campaignVoice && this.campaignOffset) cue = this.campaignGesture;
    if (!cue || !this.audible(true) || (mix === 'silence' && cue !== 'detonate')) return;
    this.campaignGesture = cue;
    const recipe = CAMPAIGN_CUES[cue];
    const sweep = cue === 'pump' ? -.56 : cue === 'release' ? -.42 : cue === 'simulation' ? .48 : 0;
    const origin = this.campaignPan - sweep * .45;
    const offset = this.campaignOffset;
    const voice = this.campaignVoice = this.mixer!.play(this.buffer(recipe), {
      bus: recipe.bus, group: recipe.id, priority: recipe.priority, offset,
      pan: origin + sweep * offset / recipe.duration, panTo: sweep ? origin + sweep : undefined,
    });
    if (voice) voice.source.addEventListener('ended', () => {
      if (this.campaignVoice === voice) { this.campaignVoice = null; this.campaignOffset = 0; }
    }, {once: true});
    else this.campaignOffset = 0;
  }
  private stopCampaign(pausing = false): void {
    const voice = this.campaignVoice;
    if (pausing && !voice) return;
    if (pausing && voice && !voice.retiring && this.context && voice.end - this.context.currentTime > .1) {
      this.campaignOffset += Math.max(.001, this.context.currentTime - voice.start);
    } else this.campaignOffset = 0;
    if (voice) this.mixer?.stop(voice, .028);
    this.campaignVoice = null;
  }
  resumeMusic(): void { if (!this.destroyed) { this.musicPaused = false; this.startMusic(); } }
  resumeAll(): void {
    if (this.destroyed) return;
    this.effectsPaused = false; this.resumeMusic(); this.startAmbience(); this.updateHeartbeat();
    this.mixer?.setTreatment(this.danger, this.hostileTimeScale < 1, this.overdrive);
    // Ability loops require fresh authoritative events; stale paused zones are never resurrected.
    if (this.previousCombat?.reloading && this.campaignMix === 'normal') this.playReload(this.previousCombat.reloadRemainingMs, true);
  }
  prepareOpening(environment: AudioEnvironment): void {
    if (!this.mixer || this.destroyed || !this.volumes.master || !this.volumes.effects) return;
    const profile = ENVIRONMENT_PROFILES[environment];
    this.mixer.prepareReverb(profile.reverbSeconds, profile.damping);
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
    if (effect.type === 'melee-miss') {
      const now = this.context?.currentTime ?? -Infinity;
      if (Number.isFinite(now) && now - this.lastMeleeMissAt >= 1.5) {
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
      const shot = effect as ShotEffect;
      this.weapon(effect.weapon ?? 'pistol', pan, distance, shot.magazine, shot.magazineCapacity);
      if(effect.form)this.cue(SIGNATURE_CUES[effect.form],{pan,distance,level:.67},'evolved-shot',.082);
    }
    else if (effect.type === 'hit') this.contact(effect as ContactEffect, pan, distance);
    else if (effect.type === 'corpse') {
      // The body sounds through bodyImpact when it meets the deck.
      this.enemy(effect.family ?? 'crawler', 'death', effect.elite, pan, distance, undefined, cueSeed(`fall:${effect.id}:${effect.x}`));
    }
    else if (effect.type === 'wall-slam') this.playImpact('wall', { pan, distance });
    else if (effect.type === 'explosion') this.explosion((effect.radius ?? 120) > 180 ? 'large-explosion' : (effect.radius ?? 120) < 80 ? 'small-explosion' : 'explosion', pan, distance);
    else if (effect.type === 'enemy-warning' || effect.type === 'enemy-attack') {
      const family = effect.family ?? (effect.id === -1 ? this.bossPhase === 1 ? 'queen' : `queen-phase-${this.bossPhase}` : 'crawler');
      if (effect.type === 'enemy-warning' && effect.id === undefined) return;
      // Charge keeps the brute warning below and the native chargeMs edge in syncAudioDirector.
      const {elitePower, elitePhase} = effect;
      if (elitePower && elitePower !== 'charge' && elitePhase) {
        const recipe = elitePhase === 'break'
          ? elitePower === 'link' && ELITE_CUES.link.break
          : ELITE_CUES[elitePower][elitePhase];
        if (recipe) this.cue(recipe, {pan, distance, rate: Math.sqrt(this.hostileTimeScale)});
        return;
      }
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
  private readonly foley = new BodyFoley();
  /** A real or fallback body contact. Landings no longer arrive as effects. */
  bodyImpact(impact: BodyImpactCue, listener: AudioListener): void {
    if (!this.audible()) return;
    const dx = impact.x - listener.x, distance = Math.hypot(dx, impact.y - listener.y);
    this.foley.play(impact, Math.max(-.85, Math.min(.85, dx / 500)), distance, this.mixer!, this.bodyBuffer);
  }
  private readonly bodyBuffer = (layer: BodyLayer): AudioBuffer => {
    const clip = this.options.loadSamples === false ? undefined : this.sfxBuffers.get(layer);
    if (clip) return clip;
    switch (layer) {
      case 'impact-body': return this.buffer(impactRecipe('body'));
      case 'impact-flesh': return this.buffer(impactRecipe('flesh'));
      case 'impact-wall': return this.buffer(impactRecipe('wall'));
      case 'impact-armor': return this.buffer(impactRecipe('armor'));
      default: return this.buffer(BODY_CUES[layer]);
    }
  };
  playUi(cue: UiCue): void {
    if (this.campaignMix !== 'normal' && (cue === 'room-enter' || cue === 'ability-ready' || cue === 'low-health')) return;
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
    if (this.campaignMix !== 'normal') return;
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
    this.synthWorker?.terminate();
    const pending = [...this.pendingBuffers.values()];
    this.pendingBuffers.clear();
    for (const callbacks of pending) for (const callback of callbacks) callback();
    this.buffers.clear(); this.sfxBuffers.clear(); this.cueBuffers.clear(); this.elementalBuffers.clear(); this.frozenIds.clear(); this.lastPlayed.clear(); this.contactCooldown.clear(); this.variants.clear(); this.previousCombat = null;
    this.resetHitState();
    this.mixer?.destroy(); this.mixer = null;
    const context = this.context; this.context = null;
    context?.removeEventListener('statechange', this.stateChanged);
    if (context && 'close' in context && context.state !== 'closed') void (context as AudioContext).close().catch(() => undefined);
  }

  private isOffline(): boolean { return !!this.options.context && 'startRendering' in this.options.context; }
  private usable(): boolean { return !this.destroyed && this.context !== null && (this.context.state === 'running' || (this.isOffline() && this.context.state === 'suspended')) && this.mixer !== null; }
  private audible(allowPaused = false): boolean { return this.usable() && this.volumes.master > 0 && this.volumes.effects > 0 && (allowPaused || !this.effectsPaused && this.campaignMix !== 'silence'); }
  private rateLimit(key: string, interval: number, allowPaused = false): boolean {
    if (!this.audible(allowPaused)) return false;
    const now = this.context!.currentTime;
    if (now - (this.lastPlayed.get(key) ?? -Infinity) < interval) return false;
    this.lastPlayed.set(key, now); return true;
  }
  private pcmBuffer(pcm: Float32Array, rate: number): AudioBuffer {
    const buffer = (this.decoder ?? this.context)!.createBuffer(1, pcm.length, rate); buffer.getChannelData(0).set(pcm); return buffer;
  }
  private buffer(recipe: CueRecipe, variant = 0): AudioBuffer {
    const key = `${recipe.id}:${variant}`;
    let buffer = this.cueBuffers.get(key);
    if (!buffer) {
      const rate = recipe.sampleRate ?? SYNTH_SAMPLE_RATE;
      buffer = this.pcmBuffer(synthesize(recipe, rate, variant), rate);
      this.cueBuffers.set(key, buffer);
    }
    return buffer;
  }
  private nextVariant(key: string, count = 3): number {
    const v = (this.variants.get(key) ?? 0) % count;
    this.variants.set(key, v + 1);
    return v;
  }
  private admitContact(key: string, interval: number, rank: number): boolean {
    if (!this.audible()) return false;
    const now = this.context!.currentTime;
    const prev = this.contactCooldown.get(key);
    if (prev && now - prev.at < interval && rank <= prev.rank) return false;
    this.contactCooldown.set(key, { at: now, rank });
    return true;
  }
  private resetHitState(): void {
    this.contactCooldown.clear();
    this.hitStreak = 0;
    this.lastHitAt = -Infinity;
    this.killStreak = 0;
    this.lastKillAt = -Infinity;
    this.burstAt = -Infinity;
    this.burstConfirmCount = 0;
    this.burstBodyEmitted = false;
    this.lastMeleeMissAt = -Infinity;
  }
  private playCrisp(recipe: CueRecipe, options: Partial<VoiceOptions> = {}, variantKey = recipe.id): MixVoice | null {
    if (!this.audible()) return null;
    const buffer = this.buffer(recipe, this.nextVariant(variantKey, 3));
    return buffer ? this.mixer!.play(buffer, {
      bus: recipe.bus,
      priority: recipe.priority ?? 55,
      group: recipe.id,
      fastAttack: true,
      stealOldest: recipe.bus === 'confirm',
      minDistanceGain: recipe.bus === 'confirm' ? .55 : undefined,
      ...options,
    }) : null;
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
    }
    if (fallback) {
      const buffer = this.buffer(fallback);
      if (buffer) {
        const { level, bus, priority, ...rest } = options;
        return this.mixer!.play(buffer, { bus: bus ?? fallback.bus, priority: priority ?? fallback.priority ?? 45, group: fallback.id, level, ...rest });
      }
    }
    return null;
  }
  private playImpactPriority(id: ImpactCueId, rank: number, options: Partial<VoiceOptions> = {}, key?: string, interval?: number): MixVoice | null {
    const route = IMPACT_SFX_MAP[id];
    const recipe = impactRecipe(id);
    const gateKey = key ?? recipe.id;
    const gap = interval ?? route.interval ?? recipe.interval ?? .055;
    if (!this.admitContact(gateKey, gap, rank)) return null;
    if (this.options.loadSamples !== false) {
      const sfx = this.sfxBuffers.get(route.clipId);
      if (sfx) return this.mixer!.play(sfx, {
        bus: recipe.bus, priority: route.priority ?? recipe.priority ?? 45, level: route.level, rate: route.rate,
        group: gateKey, fastAttack: true, minDistanceGain: .55, ...options,
      });
    }
    const buffer = this.buffer(recipe);
    return buffer ? this.mixer!.play(buffer, {
      bus: recipe.bus, priority: route.priority ?? recipe.priority ?? 45, level: route.level, rate: route.rate,
      group: recipe.id, fastAttack: true, minDistanceGain: .55, ...options,
    }) : null;
  }
  private contact(e: ContactEffect, pan: number, distance: number): void {
    // Wall bullet ricochet: crisp 64 ms metallic tink, never the bulkhead body-slam.
    if (!e.contact || e.contact === 'wall') {
      if (this.admitContact('impact:bullet-wall', BULLET_WALL_CUE.interval ?? .04, -1)) {
        const pitch = .94 + this.nextVariant('wall-pitch', 4) * .045;
        this.playCrisp(BULLET_WALL_CUE, { pan, distance, rate: pitch, level: .56, priority: 26, fastAttack: true }, 'bullet-wall');
      }
      return;
    }

    const isCrit = !!(e.precision || e.critKind || (e.critMultiplier ?? 1) > 1);
    const isExposed = !!e.exposedHit;
    const isBreak = !!e.plateBroken;
    const isKill = !!e.lethal;
    const rank = isKill ? 4 : isBreak ? 3 : (isCrit || isExposed) ? 2 : e.contact === 'blocked' ? 0 : 1;

    const now = this.context?.currentTime ?? 0;
    const inBurst = now - this.burstAt <= .018;
    if (!inBurst) {
      this.burstAt = now;
      this.burstConfirmCount = 0;
      this.burstBodyEmitted = false;
    }
    const confirmIndex = this.burstConfirmCount++;
    const confirmDelay = Math.min(2, confirmIndex) * .022;

    // Target mass pitch scaling (chitin higher, heavy/boss lower).
    const baseMass = e.guardian ? .70 : e.pod ? 1.08 : (e.family ? MASS_PITCH[e.family] : undefined) ?? 1;
    const massPitch = e.elite ? baseMass * .91 : baseMass;

    // Ability / boon / status hits (!e.weapon): clean scaled confirm ticks + spatial body.
    if (!e.weapon || (e.contact !== 'blocked' && (!e.damage || e.damage <= 0))) {
      const sampleCue: ImpactCueId = e.contact === 'blocked' ? 'blocked' : isKill ? 'kill' : e.contact === 'armor' ? 'armor' : 'flesh';
      const sampleLevel = isKill ? .86 : e.contact === 'armor' ? .64 : e.contact === 'blocked' ? .52 : .60;
      this.playImpactPriority(sampleCue, rank, { pan, distance, level: sampleLevel, rate: massPitch }, `impact:ability:${sampleCue}`);
      if (e.damage && e.damage > 0 && confirmIndex < 3) {
        this.playCrisp(HIT_CONFIRM_CUES.tick, { pan: pan * .35, distance: distance * .2, delay: confirmDelay, rate: .94 * (isKill ? 1.08 : 1), level: isKill ? .72 : .42 });
      }
      if (isBreak) this.playCrisp(HIT_CONFIRM_CUES.armorBreak, { pan: pan * .4, distance: distance * .25, delay: confirmDelay, level: .88 });
      else if (isCrit) this.playCrisp(HIT_CONFIRM_CUES.precision, { pan: pan * .35, distance: distance * .2, delay: confirmDelay, level: .62 });
      else if (isExposed) this.playCrisp(HIT_CONFIRM_CUES.exposed, { pan: pan * .35, distance: distance * .2, delay: confirmDelay, level: .58 });
      if (isKill) this.playCrisp(HIT_CONFIRM_CUES.killConfirm, { pan: pan * .3, distance: distance * .15, delay: confirmDelay, level: .86, rate: Math.max(.82, massPitch * .98) });
      return;
    }

    // Cadence pitch climb (+1.6% per consecutive hit within 420 ms, capped at +16%).
    if (now - this.lastHitAt <= .42) this.hitStreak = Math.min(10, this.hitStreak + 1);
    else this.hitStreak = 0;
    this.lastHitAt = now;
    const cadencePitch = 1 + this.hitStreak * .016;

    // Multi-kill escalation within 2.0 s with musical semitone progression.
    let killRate = 1, killBoost = 1;
    if (isKill) {
      this.killStreak = now - this.lastKillAt <= 2.0 ? Math.min(KILL_STREAK_RATES.length, this.killStreak + 1) : 1;
      this.lastKillAt = now;
      killRate = KILL_STREAK_RATES[this.killStreak - 1];
      killBoost = 1 + Math.min(4, this.killStreak - 1) * .05;
    }

    const material: ImpactCueId = e.contact === 'armor' ? 'armor' : e.weapon === 'plasma' ? 'plasma-hit' : 'flesh';
    const cue: ImpactCueId = e.contact === 'blocked' ? 'blocked' : isKill ? 'kill' : material;
    const heavy = (e.pellets ?? 0) >= 3 || e.weapon === 'rocket' || isBreak;
    const damageScale = Math.max(.78, Math.min(1.22, e.damageRatio !== undefined ? .82 + Math.min(1.2, e.damageRatio) * .32 : 1));
    const pelletScale = (e.pellets ?? 0) >= 2 ? Math.min(1.3, .85 + (e.pellets! - 1) * .08) : 1;
    const step = this.nextVariant('contact', 4);
    const samplePitch = massPitch * (heavy ? .92 : isCrit ? 1.06 : 1) * [1, .97, 1.03, .99][step];

    // Layer 1: Dry Tactile Hit-Confirm Tick (confirm bus, staggered in multi-hit bursts, never dropped by sample cap).
    if (confirmIndex < 3 || rank >= 3) {
      const tickLevel = isKill ? .96 : heavy ? .94 : e.contact === 'blocked' ? .52 : .90;
      const tickRate = cadencePitch * (e.contact === 'blocked' ? .82 : isCrit ? 1.08 : 1);
      this.playCrisp(HIT_CONFIRM_CUES.tick, {
        pan: pan * .35, distance: distance * .2, delay: confirmDelay, rate: tickRate, level: tickLevel,
      });
    }

    // Layer 4: Precision / Crit / Exposed Harmonic (confirm bus).
    if (isCrit && (confirmIndex < 3 || isKill)) {
      this.playCrisp(HIT_CONFIRM_CUES.precision, {
        pan: pan * .35, distance: distance * .2, delay: confirmDelay, rate: 1 + Math.min(.08, this.hitStreak * .008), level: .74,
      });
    } else if (isExposed && confirmIndex < 3) {
      this.playCrisp(HIT_CONFIRM_CUES.exposed, {
        pan: pan * .35, distance: distance * .2, delay: confirmDelay, rate: 1, level: .68,
      });
    }

    // Layer 5: Armor Break Crack (confirm bus + sub release).
    if (isBreak && this.admitContact('confirm:armor-break', HIT_CONFIRM_CUES.armorBreak.interval ?? .065, 3)) {
      this.playCrisp(HIT_CONFIRM_CUES.armorBreak, {
        pan: pan * .4, distance: distance * .2, delay: confirmDelay, rate: Math.max(.85, Math.min(1.12, massPitch)), level: .96,
      });
    }

    // Layer 6: Lethal Kill-Confirm Punch & Micro-Snap (confirm bus).
    if (isKill && (confirmIndex < 3 || this.admitContact('confirm:kill', .022, 4))) {
      this.playCrisp(HIT_CONFIRM_CUES.killConfirm, {
        pan: pan * .28, distance: distance * .15, delay: confirmDelay, rate: killRate, level: Math.min(1.15, .96 * killBoost),
      });
    }

    // Coalesce heavy spatial body/sub-punch to 1 per burst (or let higher-rank kill/break punch through).
    const emitBody = !this.burstBodyEmitted || rank >= 3;
    if (emitBody) {
      this.burstBodyEmitted = true;
      const sampleKey = e.pierced ? 'impact:rear' : isBreak ? 'impact:break' : 'impact:weapon:' + cue;
      const rebalancedLevel = cue === 'kill' ? .92 : cue === 'plasma-hit' ? .78 : cue === 'armor' ? .76 : cue === 'blocked' ? .58 : .74;
      this.playImpactPriority(cue, rank, {
        pan, distance, rate: samplePitch, level: Math.min(1.08, rebalancedLevel * damageScale * (heavy ? 1.06 : 1)),
      }, sampleKey, isKill ? .04 : .038);

      // Layer 2: Material & Mass Body Impact (impacts bus).
      const matRecipe = e.contact === 'armor'
        ? (e.weapon === 'plasma' ? MATERIAL_IMPACT_CUES.plasmaArmor : MATERIAL_IMPACT_CUES.armor)
        : e.contact === 'blocked'
          ? MATERIAL_IMPACT_CUES.armor
          : (e.family === 'crawler' || e.family === 'stalker')
            ? MATERIAL_IMPACT_CUES.chitin
            : MATERIAL_IMPACT_CUES.flesh;
      if (this.admitContact('impact:material', matRecipe.interval ?? .028, rank)) {
        this.playCrisp(matRecipe, {
          pan: pan * .65, distance: distance * .4, rate: massPitch,
          level: (e.contact === 'blocked' ? .48 : isKill ? .84 : .72) * damageScale,
          minDistanceGain: .55,
        });
      }

      // Layer 3: Caliber Weight Sub-Punch (impacts bus; attenuated 0.55x on armor so stripping rewards flesh thump).
      const subRecipe = SUB_PUNCH_CUES[e.weapon];
      if (subRecipe && e.contact !== 'blocked' && this.admitContact('impact:sub', subRecipe.interval ?? .028, rank)) {
        const armorAtten = e.contact === 'armor' ? .55 : 1;
        this.playCrisp(subRecipe, {
          pan: pan * .25, distance: distance * .25,
          rate: Math.max(.76, Math.min(1.12, (isKill ? .92 : 1) * (heavy ? .94 : 1))),
          level: Math.min(1.08, (isKill ? .92 : .72) * pelletScale * damageScale * armorAtten),
          minDistanceGain: .55,
        });
      }
    }

    // Elemental / piercing / fracture accents (never skipped if sample pool was full).
    const rupture = e.contact === 'damage' && (isKill || heavy || isCrit);
    const accent: CueRecipe = isBreak ? HIT_ACCENTS.fracture : e.pierced ? HIT_ACCENTS.through : rupture ? HIT_ACCENTS.rupture : HIT_ACCENTS.strike;
    if (this.admitContact(accent.id, accent.interval ?? .045, rank)) {
      const buffer = this.buffer(accent, this.nextVariant(accent.id, 3));
      if (buffer) this.mixer!.play(buffer, {
        bus: accent.bus, priority: accent.priority ?? 56, group: accent.id,
        pan: pan * .52, distance: distance * .35, rate: samplePitch, fastAttack: true, minDistanceGain: .55,
        level: accent !== HIT_ACCENTS.strike ? .86 : heavy || isKill || isExposed || isCrit ? .72 : .48,
      });
    }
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
    const buffer=this.buffer(recipe);
    return buffer?this.mixer!.play(buffer, { bus: recipe.bus, priority: recipe.priority ?? 45, group: recipe.id, ...options }):null;
  }
  private weapon(id: WeaponCueId, pan = 0, distance = 0, shotMagazine?: number, shotCapacity?: number): void {
    const recipe = weaponRecipe(id);
    if (!this.rateLimit(recipe.id, recipe.interval ?? .045)) return;
    const variant = (this.variants.get(id) ?? 0) % BLAST_SUFFIXES.length; this.variants.set(id, variant + 1);
    const rate = [.985, 1, 1.018][variant], level = [.97, 1, .95][variant];
    const baseLevel = id === 'shotgun' ? .95 : .88;
    const baseId = WEAPON_CLIPS[id];
    const primaryId = baseId.endsWith('-blast') ? baseId + BLAST_SUFFIXES[variant] : baseId;
    const primary = this.sfxBuffers.get(primaryId) ?? this.sfxBuffers.get(baseId);
    const bodyRecipe = WEAPON_BODY_CUES[id];
    this.playCrisp(bodyRecipe, {
      pan, distance, rate, level: WEAPON_BODY_LEVELS[id] * level, priority: 66,
      group: bodyRecipe.id, stealOldest: true, fastAttack: true,
    });
    // Low-mag follower tick climb (last 30%) + empty-mag steel ping when magazine === 0 after the shot.
    const mag = shotMagazine ?? (this.previousCombat?.weaponId === id ? this.previousCombat.magazine : undefined);
    const cap = shotCapacity ?? (this.previousCombat?.weaponId === id ? this.previousCombat.magazineCapacity : undefined);
    if (mag !== undefined && cap !== undefined && cap > 0) {
      const ratio = Math.max(0, Math.min(1, mag / cap));
      if (mag === 0) {
        this.playCrisp(TACTICAL_CUES.emptyMagPing, {
          pan: pan * .5, distance: distance * .3, delay: .028, level: .62, priority: 74,
          group: TACTICAL_CUES.emptyMagPing.id, stealOldest: true, fastAttack: true,
        });
      } else if (ratio <= .30) {
        const climb = 1 - ratio / .30;
        const tickRate = .90 + climb * .58;
        this.playCrisp(TACTICAL_CUES.lowMagTick, {
          pan: pan * .5, distance: distance * .3, delay: .012, rate: tickRate, level: .42 + climb * .20, priority: 67,
          group: TACTICAL_CUES.lowMagTick.id, stealOldest: true, fastAttack: true,
        });
      }
    }
    if (primary) {
      this.mixer!.play(primary, { bus: 'weapons', level: level * baseLevel, pan, distance, rate, priority: 65, group: primaryId, fastAttack: true });
      if (id === 'shotgun') {
        this.cancelPump();
        const pump = this.sfxBuffers.get('weapon-shotgun-pump');
        if (pump) {
          const pumpVoice = this.mixer!.play(pump, { bus: 'weapons', level: .68, pan, distance, rate: [.99, 1, 1.015][variant], delay: .285, priority: 58, group: 'weapon:shotgun:pump' });
          if (pumpVoice) this.pumpVoices.push(pumpVoice);
        }
        const shell = this.sfxBuffers.get('weapon-shotgun-shell');
        if (shell && this.rateLimit('shotgun-shell', .18)) {
          this.mixer!.play(shell, { bus: 'impacts', level: .35, pan: pan + .26, distance, rate: [.97, 1.01, 1.04][variant], delay: .485, priority: 24, group: 'weapon:shotgun:shell' });
        }
      } else if (id === 'pistol' || id === 'rifle') {
        const casing = this.sfxBuffers.get('weapon-brass-casing');
        if (casing && this.rateLimit('brass-casing', .15)) {
          this.mixer!.play(casing, { bus: 'impacts', level: .36, pan: pan + .16 + .08 * variant, distance, rate: [.94, .98, 1.02][variant], delay: .15, priority: 18, group: 'weapon:casing' });
        }
      }
      return;
    }
    const buffer = this.buffer(recipe, variant);
    if (buffer) this.mixer!.play(buffer, { bus: 'weapons', level: level * baseLevel, pan, distance, rate, priority: 65, group: recipe.id, fastAttack: true });
    if (id === 'pistol' || id === 'shotgun' || id === 'rifle') this.cue(impactRecipe('shell'), { pan, distance, delay: id === 'shotgun' ? .285 : .15, level: .36 });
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
    const loop = loopClipId ? this.sfxBuffers.get(loopClipId) : undefined;
    const recipe = loop ? null : abilityLoopRecipe(event.ability);
    // The first entity tick precedes activation impact, which has no ID. A fresh
    // periodic tick may also restore a loop after pause; explicit end still owns expiry.
    const loopStart = event.entityId !== undefined
      ? event.phase === 'tick' || event.phase === 'impact'
      : event.ability === 'overclock' && event.phase === 'impact';
    if ((loop || recipe) && loopStart && !this.loops.has(key) && this.audible() && !this.previousCombat?.dead && this.loops.size < 8) {
      const expiresAt = this.context!.currentTime + (event.durationMs || ABILITY_CATALOG[event.ability].durationMs || 3000) / 1000 + .1;
      if (loop) this.startLoopBuffer(loop, key, event.ability, pan, distance, expiresAt, .72);
      else if (recipe) this.startLoopBuffer(this.buffer(recipe), key, event.ability, pan, distance, expiresAt, .8);
    }
    if (event.slot === 'overdrive' && (event.phase === 'impact' || event.phase === 'cast')) this.duck(.53, .42);
  }
  private startLoopBuffer(buffer: AudioBuffer, key: string, ability: string, pan: number, distance: number, expiresAt: number, level: number): void {
    if (!this.audible() || this.previousCombat?.dead || expiresAt <= this.context!.currentTime + .02) return;
    const voice = this.mixer!.play(buffer, { bus: 'abilities', priority: 60, pan, distance, loop: true, level, fadeIn: .2 });
    if (!voice) return;
    this.loops.set(key, { voice, ability }); this.mixer!.expire(voice, expiresAt - this.context!.currentTime);
    voice.source.addEventListener('ended', () => { if (this.loops.get(key)?.voice === voice) this.loops.delete(key); }, { once: true });
  }
  private stopLoop(key: string): void { const loop = this.loops.get(key); if (loop) { this.mixer?.stop(loop.voice); this.loops.delete(key); } }
  private stopLoops(): void { for (const loop of this.loops.values()) this.mixer?.stop(loop.voice); this.loops.clear(); }
  private startAmbience(): void {
    if (!this.environment || !this.audible() || this.ambience || this.previousCombat?.dead) return;
    const env = this.environment;
    const profile = ENVIRONMENT_PROFILES[env];
    const sample = this.sfxBuffers.get(ENVIRONMENT_SFX_MAP[env]);
    this.mixer!.setReverb(profile.reverbSeconds, profile.damping);
    this.ambienceLevel = sample ? .85 : 1;
    this.ambience = this.mixer!.play(sample ?? this.buffer(profile.recipe),
      { bus: 'ambience', priority: 95, loop: true, level: this.ambienceLevel * CAMPAIGN_MIX[this.campaignMix].room, fadeIn: .8 });
  }
  private stopAmbience(fade = .018): void { if (this.ambience) this.mixer?.stop(this.ambience, fade); this.ambience = null; }
  private updateHeartbeat(): void {
    if (this.danger < .7 || !this.audible() || this.previousCombat?.dead || this.campaignMix !== 'normal') { this.stopHeartbeat(); return; }
    if (this.heartbeat) return;
    const sample = this.sfxBuffers.get('system-heartbeat');
    this.heartbeat = this.mixer!.play(sample ?? this.buffer(HEARTBEAT_RECIPE),
      { bus: HEARTBEAT_RECIPE.bus, priority: 90, loop: true, level: sample ? .52 : .38, fadeIn: sample ? .12 : undefined });
  }
  private stopHeartbeat(): void { if (this.heartbeat) this.mixer?.stop(this.heartbeat); this.heartbeat = null; }
  private duck(depth: number, hold: number): void { if (this.audible()) this.mixer?.duck(depth, hold); }
  private playReload(durationMs: number, resume = false): void {
    this.cancelReload(); if (!this.audible()) return;
    if(this.previousCombat?.weaponId==='plasma'){
      const buffer = (this.options.loadSamples !== false ? this.sfxBuffers.get('weapon-vent') : undefined) ?? this.buffer(impactRecipe('vent'));
      if(!buffer)return;
      const voice=this.mixer!.play(buffer,{bus:'weapons',level:.68,priority:60});
      if(voice)this.reloadVoices.push(voice);
      return;
    }
    const duration = Math.max(.15, durationMs / 1000);
    const weaponId = (this.previousCombat?.weaponId ?? 'rifle') as WeaponCueId;
    const reloadRate = RELOAD_PITCH[weaponId] ?? 1.0;
    if (this.options.loadSamples !== false) {
      const steps: ReadonlyArray<readonly [string, number, number]> = resume
        ? [['reload-bolt-rack', Math.max(0, duration - .36), .72]]
        : [['reload-mag-out', 0, .65], ['reload-mag-in', Math.max(.08, duration * .48 - .1), .70], ['reload-bolt-rack', Math.max(.12, duration - .36), .74]];
      let missing = false;
      for (const [clipId, delay, level] of steps) {
        const sfx = this.sfxBuffers.get(clipId);
        if (!sfx) { missing = true; continue; }
        const voice = this.mixer!.play(sfx, { bus: 'weapons', level, rate: reloadRate, priority: 60, delay });
        if (voice) this.reloadVoices.push(voice);
      }
      if (!missing || this.reloadVoices.length > 0) return;
    }
    const cues = resume ? [[Math.max(0, duration - .36)]] : [[0], [Math.max(.08, duration * .48 - .1)], [Math.max(.12, duration - .36)]];
    for (const [delay] of cues) {
      const buffer=this.buffer(impactRecipe('reload'));if(!buffer)return;
      const voice = this.mixer!.play(buffer, { bus: 'weapons', level: .65, rate: reloadRate, priority: 60, delay });
      if (voice) this.reloadVoices.push(voice);
    }
  }
  private cancelPump(): void { for (const voice of this.pumpVoices) this.mixer?.stop(voice, .012); this.pumpVoices.length = 0; }
  private cancelReload(): void {
    for (const voice of this.reloadVoices) this.mixer?.stop(voice);
    this.reloadVoices.length = 0;
    this.cancelPump();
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
    if (!this.buffers.size) return;
    const now = this.context!.currentTime;
    if (!this.stems.size) this.musicStartedAt = now;
    // Resume both stems at the same beat after a mute or pause.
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
      const score = CAMPAIGN_MIX[this.campaignMix].score;
      if (!score) gain.linearRampToValueAtTime(0, now + .23);
      else gain.setTargetAtTime(levels[index] * score, now, index === 1 && drive > .4 ? .33 : .56);
    }
  }
  /** Reset per-run playback history while retaining the complete decoded bank. */
  endCombatPreparation(): void {
    this.variants.clear();
    this.lastPlayed.clear();
    this.resetHitState();
  }

  /** Workers are optional; unsupported/failed workers fall back to one task per recipe. */
  private requestWorkerBuffer(recipe: CueRecipe, done: () => void, variant=0): boolean {
    if (this.options.prewarm === false || this.workerFailed || typeof Worker === 'undefined' || this.destroyed) return false;
    if (!this.synthWorker) {
      try {
        this.synthWorker = new Worker(new URL('./synthesisWorker.ts', import.meta.url), { type: 'module' });
        this.synthWorker.onmessage = (event: MessageEvent<{ key: string; samples?: ArrayBuffer; sampleRate?: number; error?: boolean }>) => {
          if (this.destroyed || !this.decoder) return;
          const { key, samples, sampleRate, error } = event.data;
          const callbacks = this.pendingBuffers.get(key); this.pendingBuffers.delete(key);
          if (error || !samples) { this.workerFailed = true; this.synthWorker?.terminate(); this.synthWorker = null; const rest=[...this.pendingBuffers.values()];this.pendingBuffers.clear();for(const group of rest)for(const callback of group)callback(); }
          else if (!this.cueBuffers.has(key)) {
            const rate = typeof sampleRate === 'number' && Number.isFinite(sampleRate) && sampleRate > 0 ? sampleRate : SYNTH_SAMPLE_RATE;
            this.cueBuffers.set(key, this.pcmBuffer(new Float32Array(samples), rate));
          }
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
