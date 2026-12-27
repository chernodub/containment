import { swarms } from '../enemies/speciesTactics';
import { BROOD_SPECIES, isBroodSpecies, SPECIES_RIG } from '../enemies/species';
import { enemyMassProfile } from '../enemies/massProfiles';
import { blendBroodVoice, BROOD_CASTS, BROOD_CUES, broodCall, broodCast, LEECH_FEED } from './broodCues';
import { ARC_STEP_SECONDS } from '../roguelike/elementalImpact';
import type { GameEffect } from '../../DepthGame';
import type { CombatSnapshot } from '../combat/CombatSystem';
import type { EnemySnapshot } from '../enemies/EnemySystem';
import type { QueenBossPhase } from '../enemies/QueenBossSystem';
import type { AbilityEvent, AbilityId, AbilitiesSnapshot } from '../abilities/contract';
import { ABILITY_CATALOG } from '../abilities/catalog';
import { elementalCueSamples, type ElementalCue } from './elementalCues';
import { DEFAULT_MASTER_VOLUME } from './preferences';
import type { AudioCombatState, AudioEnvironment, AudioListener, BodyImpactCue, CampaignCue, CampaignMix, GameAudioDirector, UiCue } from './contract';
import { CAMPAIGN_CUES, PURSER_CUE } from './campaignCues';
import { BodyFoley, type BodyLayer } from './bodyFoley';
import { hold, MixEngine, type MixVoice, type VoiceOptions } from './MixEngine';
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
  enemyRecipe,
  impactRecipe,
  weaponRecipe,
  type ImpactCueId,
  type WeaponCueId,
} from './combatCues';
import { ENVIRONMENT_PROFILES, ENVIRONMENT_RECIPES, HEARTBEAT_RECIPE } from './environmentCues';
import { ALERTS, type AlertCue } from './alertCues';
import { UI_RECIPES, uiRecipe } from './uiCues';
import { PresentationBank } from './PresentationBank';
import { DialoguePlayer } from './DialoguePlayer';
import { MeridianScore } from './MeridianScore';
import { ShipAcoustics } from './ShipAcoustics';
import { WeaponFoley } from './weaponFoley';
import { ABILITY_IMPACT_DETAILS } from './catalogs/abilitySfx';
import {
  ALERT_SFX_MAP,
  ELEMENTAL_SFX_MAP,
  IMPACT_SFX_MAP,
  resolveAbilityLoopSfx,
  resolveAbilitySfx,
  resolveEnemySfx,
  UI_SFX_MAP,
} from './sfxCatalog';

export type AudioVolumes = Readonly<{ master: number; music: number; effects: number; voice: number }>;
/** Context injection supports real OfflineAudioContext rendering without a fake playback path. */
export type AudioSystemOptions = { context?: BaseAudioContext; loadSamples?: boolean; prewarm?: boolean };
type AudioWindow = Window & typeof globalThis & { webkitAudioContext?: typeof AudioContext };
function offlineDecoder(channels: number, sampleRate: number): OfflineAudioContext | undefined {
  // Browsers can expose Web Audio but refuse an offline context.
  try {
    if (typeof OfflineAudioContext !== 'undefined') return new OfflineAudioContext(channels, 1, sampleRate);
  } catch { /* Use the playback context once a gesture opens it. */ }
}
const clamp01 = (n: number) => Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0;
const MENU_CUES = new Set<UiCue>([
  'hover', 'select', 'confirm', 'back', 'tab', 'toggle', 'slider', 'denied', 'purchase',
  'rig-equip', 'boon-acquired', 'slot-click', 'slot-capstone', 'signal-select', 'reroll',
]);
// Match the weight of the animal we hit, including specialists sharing
// a skeleton. A sixth-root curve fits the existing 35–420 kg range.
const MASS_PITCH: Readonly<Record<string, number>> = {
  ...Object.fromEntries(BROOD_SPECIES.map(id => [id, .98 * Math.pow(95 / enemyMassProfile(id).kg, 1/6)])),
  crawler: 1.16, stalker: 1.05, spitter: .98, carrier: .87, brute: .77,
  champion: .74, warden: .70, matron: .70, queen: .70,
};
const HARD_SHELL = new Set([
  'crawler', 'stalker', 'skate', 'needle', 'reaper', 'harrier', 'mortar', 'quillback', 'weaver',
]);
const KILL_STREAK_RATES: readonly number[] = [1.0, 1.059, 1.122, 1.189, 1.26, 1.335];
const STALKER_CALLS = [
  'enemy-stalker-warning', 'enemy-stalker-inhale', 'enemy-stalker-chuff',
  'enemy-stalker-inhale', 'enemy-stalker-warning', 'enemy-stalker-chuff',
];
const SUPPLIES = {
  health: 'alert-medical', armor: 'alert-plate', credits: 'alert-credit', ammo: 'alert-pickup',
  grenade: 'reload-shell-feed', xp: 'alert-shard',
} as const satisfies Record<NonNullable<GameEffect['pickupKind']>, string>;
const SHARD_PITCH = [1, 1.125, 1.25, 1.5, 1.667];
export const AUDIO_RECIPES: readonly CueRecipe[] = [
  ...COMBAT_RECIPES, ...BROOD_CUES, ...BROOD_CASTS, LEECH_FEED, ...Object.values(SIGNATURE_CUES), ...ABILITY_RECIPES, ...ENVIRONMENT_RECIPES, ...UI_RECIPES, ...Object.values(ALERTS), HEARTBEAT_RECIPE,
  ...Object.values(CAMPAIGN_CUES), PURSER_CUE,
];
type Loop = { voice: MixVoice; frame: number; pan: number };

/** Presentation-only director. Legacy methods and event routing share the same bounded graph. */
export class AudioSystem implements GameAudioDirector {
  private context: BaseAudioContext | null = null;
  private mixer: MixEngine | null = null;
  private volumes: AudioVolumes;
  private readonly bank = new PresentationBank(() => this.context);
  private readonly dialogue = new DialoguePlayer(this.bank);
  private readonly score = new MeridianScore(this.bank);
  private readonly sfxBuffers = new Map<string, AudioBuffer>();
  private readonly cueBuffers = new Map<string, AudioBuffer>();
  private readonly elementalBuffers = new Map<ElementalCue, AudioBuffer>();
  private loading: Promise<void> | null = null;
  private decodeOnDevice = false;
  private decoder?: BaseAudioContext;
  private missingEffects?: BaseAudioContext;
  private retryEffectsAfter = 0;
  private retryTimer?: ReturnType<typeof setTimeout>;
  private readonly variants = new Map<string, number>();
  private readonly warnings = new Map<number, MixVoice>();
  private stalkerCall = 0;
  private readonly lastPlayed = new Map<string, number>();
  private readonly contactCooldown = new Map<string, { at: number; rank: number }>();
  private hitStreak = 0;
  private lastHitAt = -Infinity;
  private killStreak = 0;
  private lastKillAt = -Infinity;
  private burstAt = -Infinity;
  private burstConfirmCount = 0;
  private burstBodyRank = -1;
  private readonly loops = new Map<string, Loop>();
  private fieldFrame = 0;
  private fieldsFromSnapshot = false;
  private readonly ship = new ShipAcoustics(this.sfxBuffers);
  private readonly weapons = new WeaponFoley(this.sfxBuffers, (recipe, variant) => this.buffer(recipe, variant));
  private liveCombat = true;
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
  private intensity = 0;
  private musicPaused = false;
  private headquartersOpen = false;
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
      this.dialogue.connect();
      // Device loss alone does not freeze the story clock. Only a genuine
      // pause may carry a physical sound into a later audio context.
      this.stopCampaign(this.effectsPaused);
      this.stopLoops(); this.stopAmbience(); this.stopHeartbeat(); this.stopMusic(); this.weapons.stopHandling(this.mixer);
      this.mixer?.stopAll(true);
      if (this.context?.state === 'closed') this.releaseDevice();
    } else {
      this.connectDialogue();
      if (!this.effectsPaused) { this.startMusic(); this.startAmbience(); this.updateHeartbeat(); }
    }
  };

  private releaseDevice() {
    this.context?.removeEventListener('statechange', this.stateChanged);
    this.mixer?.destroy();
    this.mixer = this.context = null;
    // Throttles are keyed to the old device's clock.
    this.lastPlayed.clear();
    this.contactCooldown.clear();
    this.resetHitState();
    this.foley.reset();
    this.weapons.reset(null);
  }

  /** AudioBuffers can be shared across contexts. Decode without opening a
   * playback device or waiting for the browser's first user gesture. */
  preload(progress: (fraction:number) => void = () => {}, continueQuietly?: Promise<void>): Promise<void> {
    if (this.loading) return this.loading;
    if (this.destroyed) return Promise.resolve();
    const decoder = offlineDecoder(1, 32000) ?? this.context ?? this.options.context;
    if (!decoder) {
      // Let the menu open silently. Leave loading unset so unlock() can
      // prepare the bank with the first working device.
      this.decodeOnDevice = true;
      progress(1);
      return Promise.resolve();
    }
    return this.loading = this.prepareBank(decoder, progress, continueQuietly);
  }

  private async prepareBank(decoder: BaseAudioContext, progress: (fraction:number) => void, continueQuietly?: Promise<void>) {
    this.decoder = decoder;
    const jobs = this.options.prewarm === false ? [] : AUDIO_RECIPES.map(recipe => ({recipe, variant: 0}));
    if (jobs.length) {
      for (const weapon of ['pistol','rifle','shotgun','plasma','rocket'] as const)
        for (let variant=1; variant<=2; variant++) jobs.push({recipe:weaponRecipe(weapon), variant});
      for (const recipe of HIT_PREWARM_RECIPES)
        for (let variant=1; variant<=2; variant++) jobs.push({recipe, variant});
      for (const kind of ['freeze','shatter','reactor'] as const)
        this.elementalBuffers.set(kind, this.pcmBuffer(elementalCueSamples(kind, SYNTH_SAMPLE_RATE), SYNTH_SAMPLE_RATE));
    }
    let finished = 0, effects = 0;
    let reporting = true;
    const publish = () => reporting && progress((finished + effects) / (jobs.length + 2));
    const complete = () => { finished++; publish(); };
    const silent = this.options.loadSamples === false;
    const samples = silent ? Promise.resolve() : this.prepareEffects(decoder, fraction => {
      effects = fraction;
      publish();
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
      const musicDecoder = offlineDecoder(2, 44100) ?? decoder;
      const voices = silent ? Promise.resolve() : this.dialogue.preload(decoder);
      const score = silent ? Promise.resolve() : this.score.preload(musicDecoder);
      const recordings = Promise.all([samples.then(() => {effects = 1; publish();}),
        Promise.all([voices, score]).then(complete)]);
      // A muted launch can finish before the recorded bodies arrive. Blend
       // the prepared calls once both sources are available, even after Skip.
       const synthesis = Promise.all(synthesized);
       const mixed = Promise.all([synthesis, recordings]).then(() => {
         if (!this.destroyed && jobs.length && !silent) {
           for (const call of BROOD_CUES) blendBroodVoice(call, this.buffer(call), this.sfxBuffers);
         }
       });
       await Promise.all([synthesis, continueQuietly ? Promise.race([mixed, continueQuietly]) : mixed]);
       reporting = false;
       progress(1);
     } finally {
      this.decoder = undefined;
      this.synthWorker?.terminate();
      this.synthWorker = null;
    }
  }

  private async prepareEffects(decoder: BaseAudioContext, progress?: (fraction: number) => void) {
    const complete = await this.bank.prepareEffects(decoder, this.sfxBuffers, progress ?? (() => {})).catch(() => false);
    if (this.destroyed) return;
    if (!complete) {
      this.missingEffects = decoder;
      this.retryEffectsAfter = performance.now() + (progress ? 3100 : 12000);
      // One background recovery. Further attempts need another gesture.
      if (progress) this.retryTimer = setTimeout(() => this.recoverEffects(), 3200);
    }
    if ((!progress || this.decodeOnDevice) && this.bank.ready) {
      this.score.recover();
      this.dialogue.recover();
      this.stopAmbience(.38);
      this.startAmbience();
    }
  }

  private recoverEffects() {
    if (!this.missingEffects || this.destroyed || performance.now() < this.retryEffectsAfter) return;
    const decoder = this.missingEffects.state === 'closed' ? this.context : this.missingEffects;
    if (!decoder) return;
    this.missingEffects = undefined;
    void this.prepareEffects(decoder);
  }

  constructor(volumes: Partial<AudioVolumes> = {}, private readonly options: AudioSystemOptions = {}) {
    this.volumes = {
      master: clamp01(volumes.master ?? DEFAULT_MASTER_VOLUME),
      music: clamp01(volumes.music ?? .38), effects: clamp01(volumes.effects ?? .8), voice: clamp01(volumes.voice ?? 1),
    };
  }
  /** Create/resume synchronously in the gesture before awaiting asset decoding. */
  async unlock(): Promise<boolean> {
    if (this.destroyed) return false;
    try {
      if (this.context?.state === 'closed' && !this.options.context) this.stateChanged();
      if (!this.context) {
        let context = this.options.context;
        if (!context) {
          if (typeof window === 'undefined') return false;
          const Audio = window.AudioContext ?? (window as AudioWindow).webkitAudioContext;
          if (!Audio) return false;
          // A high-rate interface needn't inflate the entire decoded bank.
          if (this.decodeOnDevice) {
            try { context = new Audio({sampleRate: 44100}); } catch { /* Try the device default. */ }
          }
          context ??= new Audio();
        }
        this.context = context; this.mixer = new MixEngine(context, this.volumes);
        for (const [bus, value] of this.busVolumes) this.mixer.setBusVolume(bus, value);
        context.addEventListener('statechange', this.stateChanged);
      }
      const context = this.context;
      if ((context.state === 'suspended' || String(context.state) === 'interrupted') && 'resume' in context && !this.options.context) await (context as AudioContext).resume();
      if (this.destroyed || context !== this.context) return false;
      if (this.decodeOnDevice) {
        // Never replay the first menu click when a slow transfer finishes.
        // Procedural UI and combat cues can use the live graph immediately.
        if (!this.loading) void this.preload().catch(() => { this.loading = null; });
      } else await this.preload();
      if (this.destroyed || context !== this.context) return false;
      this.recoverEffects();
      this.connectDialogue();
      this.mixer?.setSourceReserve(this.volumes.master > 0 && this.volumes.effects > 0);
      this.startMusic(); this.startAmbience(); this.updateHeartbeat();
      this.mixer?.setTreatment(this.danger, this.hostileTimeScale < 1, this.overdrive);
      return this.usable();
    } catch { return false; }
  }
  setVolumes(volumes: Partial<AudioVolumes>): void {
    this.volumes = {
      master: clamp01(volumes.master ?? this.volumes.master), music: clamp01(volumes.music ?? this.volumes.music),
      effects: clamp01(volumes.effects ?? this.volumes.effects), voice: clamp01(volumes.voice ?? this.volumes.voice),
    };
    this.mixer?.setVolumes(this.volumes);
    this.mixer?.setSourceReserve(this.volumes.master > 0 && this.volumes.effects > 0);
    this.connectDialogue();
    if (!this.volumes.master || !this.volumes.effects) {
      this.stopCampaign(); this.weapons.stopHandling(this.mixer);
      if (this.mixer) for (const voice of this.mixer.voices)
        if (voice.bus !== 'music' && voice.bus !== 'voice') this.mixer.stop(voice, .008);
    }
    if (this.volumes.master === 0) { this.stopLoops(); this.stopAmbience(); this.stopHeartbeat(); this.stopMusic(); }
    else { this.startMusic(); this.startAmbience(); this.updateHeartbeat(); }
    if (this.volumes.effects === 0) { this.stopLoops(); this.stopAmbience(); this.stopHeartbeat(); }
    if (this.volumes.music === 0) this.stopMusic();
  }
  setMasterVolume(value: number): void { this.setVolumes({ master: value }); }
  setMusicVolume(value: number): void { this.setVolumes({ music: value }); }
  setEffectsVolume(value: number): void { this.setVolumes({ effects: value }); }
  get needsGesture() { return !this.usable() || !!this.missingEffects && performance.now() >= this.retryEffectsAfter; }
  get voiceMuted() { return !this.volumes.master || !this.volumes.voice || this.busVolumes.get('voice') === 0; }
  private connectDialogue() {
    this.dialogue.connect(this.usable() && !this.voiceMuted ? this.mixer! : undefined);
  }
  syncDialogue(id: string | null, age: number, paused: boolean, upcoming: readonly string[]) {
    this.dialogue.sync(id, age, paused || this.effectsPaused, upcoming);
  }
  reviewDialogue(ids: readonly string[], ended: (played?: boolean) => void) { this.dialogue.listen(ids, ended); }
  stopReview() { this.dialogue.stopReview(); }
  get voicesAvailable() { return this.dialogue.available; }
  get dialogueCursor() { return this.dialogue.cursor; }
  dialogueEnvelope(id: string) { return this.bank.envelope(id); }
  setHeadquarters(open: boolean) {
    this.headquartersOpen = open;
    this.score.setHeadquarters(open);
    if (open && !this.effectsPaused) this.resumeMusic();
  }
  get scoreDiagnostics() { return this.score.diagnostics; }

  setBusVolume(bus: AudioBus, value: number): void { this.busVolumes.set(bus, clamp01(value)); this.mixer?.setBusVolume(bus, value); if (bus === 'voice') this.connectDialogue(); }
  setMusicIntensity(value: number): void {
    const next = clamp01(value);
    if (Math.abs(next - this.intensity) < .01) return;
    this.intensity = next; this.score.setIntensity(next);
  }
  /** Optional richer boss snapshot hook; the frozen coarse state has no phase field. */
  setBossPhase(phase: 1 | 2 | 3 | QueenBossPhase): void {
    const next = typeof phase === 'number' ? phase : phase === 'nest-spawn' ? 2 : phase === 'vulnerable' ? 3 : 1;
    if (next === this.bossPhase) return;
    this.bossPhase = next;
    if (this.boss && phase !== 'idle' && phase !== 'defeated') this.enemy(next === 1 ? 'queen' : `queen-phase-${next}`, 'warning', true);
  }
  pauseMusic(): void {
    if (this.headquartersOpen && !this.effectsPaused) return;
    this.musicPaused = true;
    this.stopMusic();
  }
  pauseAll(): void {
    this.dialogue.pause();
    this.stopCampaign(true);
    this.effectsPaused = true; this.pauseMusic(); this.stopLoops(); this.stopAmbience(); this.stopHeartbeat();
    this.mixer?.stopAll(); this.foley.reset(); this.weapons.stopHandling(this.mixer);
  }
  private setCampaignMix(mix: CampaignMix): void {
    this.campaignMix = mix;
    this.ship.setMix(mix);
    if (mix === 'normal' || mix === 'silence') this.stopCampaign();
    if (mix !== 'normal') { this.stopLoops(); this.weapons.stopHandling(this.mixer); }
    this.updateHeartbeat();
    if (mix === 'silence') {
      // The receiving desk and the final piano enter after the cut to black.
      this.stopAmbience();
      if (this.mixer) for (const voice of this.mixer.voices)
        if (voice.bus !== 'music' && voice.bus !== 'voice') this.mixer.stop(voice);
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
      if (!cue && mix === 'silence') this.stopCampaign();
      if (cue) {
        this.stopCampaign();
        this.campaignPan = Number.isFinite(pan) ? Math.min(.85, Math.max(-.85, pan)) : 0;
      }
      if (purser && cue === 'wake') this.cue(PURSER_CUE);
    }
    if (!cue && !this.campaignVoice && this.campaignOffset) cue = this.campaignGesture;
    if (!cue || !this.audible(true) || (mix === 'silence' && cue !== 'detonate')) return;
    this.campaignGesture = cue;
    const recipe = CAMPAIGN_CUES[cue];
    const sweep = cue === 'pump' ? -.56 : cue === 'release' ? -.42 : cue === 'simulation' ? .48 : 0;
    const origin = this.campaignPan - sweep * .45;
    const offset = this.campaignOffset;
    const sample = this.sfxBuffers.get('scene-' + cue) ?? this.buffer(recipe);
    const voice = this.campaignVoice = this.mixer!.play(sample, {
      bus: recipe.bus, group: recipe.id, priority: recipe.priority, offset, level: cue === 'pulse' ? 1.32 : 1,
      pan: origin + sweep * offset / sample.duration, panTo: sweep ? origin + sweep : undefined,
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
  }
  prepareOpening(environment: AudioEnvironment): void {
    if (!this.mixer || this.destroyed || !this.volumes.master || !this.volumes.effects) return;
    const profile = ENVIRONMENT_PROFILES[environment];
    this.mixer.prepareReverb(profile.reverbSeconds, profile.damping);
  }
  setEnvironment(environment: AudioEnvironment | null): void {
    if (environment !== null && environment === this.environment) return;
    this.stopLoops(); this.stopAmbience(.8); this.stopHeartbeat(); this.weapons.stopHandling(this.mixer);
    this.environment = environment;
    this.walkDistance = -1;
    if (environment) { this.startAmbience(); this.updateHeartbeat(); }
  }
  setCombatState(state: AudioCombatState): void {
    this.score.update(state);
    this.ship.update(state);
    if (state.paused !== this.effectsPaused) { if (state.paused) this.pauseAll(); else this.resumeAll(); }
    this.liveCombat = !state.preparing && (!state.scoreScene || state.scoreScene === 'combat')
      && (!state.campaignBeat || state.campaignBeat === 'combat');
    this.fieldsFromSnapshot = !!state.activeAbilities && !!state.roomListener;
    if (this.liveCombat && state.activeAbilities && state.roomListener && this.audible() && !this.previousCombat?.dead) {
      this.syncFields(state.activeAbilities, state.roomListener);
    } else if (!this.liveCombat && (this.loops.size || this.warnings.size)) this.stopLoops();
    this.walk(state.walker);
    this.setMusicIntensity(Math.max(state.intensity, state.boss ? .7 : 0));
    const scale = Number.isFinite(state.hostileTimeScale) ? Math.max(.1, Math.min(1, state.hostileTimeScale)) : 1;
    const danger = clamp01(state.danger);
    if (!state.paused && danger >= .7 && this.danger < .7) this.playAlert('critical');
    const scaleChanged = scale !== this.hostileTimeScale;
    if (scaleChanged) {
      // Only committed attack windups run on the hostile clock. An alarm
      // for a pressure leak or a critical suit remains in real time.
      const ratio = scale / this.hostileTimeScale;
      this.hostileTimeScale = scale;
      for (const voice of this.warnings.values()) this.mixer?.setRate(voice, voice.rate * ratio);
    }
    if (state.overdrive !== this.overdrive || danger !== this.danger || state.boss !== this.boss || scaleChanged) {
      if (state.boss && !this.boss) this.playUi('boss-intro');
      if (!state.paused) this.danger = danger;
      this.overdrive = state.overdrive; this.boss = state.boss;
      if (!this.effectsPaused) this.mixer?.setTreatment(danger, scale < 1, state.overdrive);
      this.updateHeartbeat();
    }
  }
  private get grating(): boolean {
    return this.environment === 'engineering' || this.environment === 'maintenance' || this.environment === 'cargo';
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
    const step = this.stepIndex++ % 6;
    const side = step % 2 ? 'r' : 'l';
    this.playSfx(`step-${this.grating ? 'grate' : 'plate'}-${side}`, {
      bus: 'impacts', level: .32 - .14 * this.intensity, priority: 15,
      pan: side === 'r' ? .13 : -.13, rate: [1, .95, .98, 1.03, .94, 1.01][step],
    }, 'footstep', .15);
  }
  private lastMeleeMissAt = -Infinity;
  handleEffect(effect: GameEffect, listener: AudioListener): void {
    const dx = effect.x - listener.x, dy = effect.y - listener.y;
    const pan = Math.max(-.85, Math.min(.85, dx / 500)), distance = Math.hypot(dx, dy);
    if (effect.id !== undefined && (effect.type === 'corpse' || effect.type === 'enemy-attack' ||
      effect.type === 'recovery-stagger' || effect.type === 'melee-miss')) this.endWarning(effect.id);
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
    if (effect.encounterCue) this.playAlert(effect.type === 'enemy-warning' ? 'elite' : 'resolved', pan, distance);
    if (effect.type === 'ability' && effect.ability) {
      const event = effect.ability;
      const tx = (event.targetX ?? effect.x) - listener.x, ty = (event.targetY ?? effect.y) - listener.y;
      const targetPan = Math.max(-.85, Math.min(.85, tx / 370));
      const placed = event.phase === 'dash-end' || event.phase === 'impact' &&
        (event.slot === 'power' || event.transformation === 'ember-relay' || event.transformation === 'scorched-fan');
      const sweep = event.phase === 'link' || event.phase === 'dash-start' || event.ability === 'railbreaker' && event.phase === 'impact';
      this.handleAbility(event, placed ? targetPan : pan, placed ? Math.hypot(tx, ty) : distance, sweep ? targetPan : undefined);
      return;
    }
    if (effect.type === 'shot') {
      this.weapon(effect.weapon ?? 'pistol', pan, distance, effect);
      if(effect.form)this.cue(SIGNATURE_CUES[effect.form],{pan,distance,level:.67},'evolved-shot',.082);
    }
    else if (effect.type === 'hit') this.contact(effect, pan, distance);
    else if (effect.type === 'corpse') {
      // The body sounds through bodyImpact when it meets the deck.
      this.enemy(effect.guardian ?? effect.family ?? 'crawler', 'death', effect.elite, pan, distance, undefined, cueSeed(`fall:${effect.id}:${effect.x}`));
    }
    else if (effect.type === 'wall-slam') this.playImpact('wall', { pan, distance });
    else if (effect.type === 'explosion') {
      const radius = effect.radius ?? 120;
      this.explosion(radius > 180 ? 'large-explosion' : effect.grenade || radius < 80 ? 'small-explosion' : 'explosion', pan, distance);
    }
    else if (effect.type === 'enemy-warning' || effect.type === 'enemy-attack') {
      const family = effect.guardian ?? effect.family ?? (effect.id === -1 ? this.bossPhase === 1 ? 'queen' : `queen-phase-${this.bossPhase}` : 'crawler');
      const warning = effect.type === 'enemy-warning';
      if (warning && effect.id === undefined) return;
      // Separate a close flank from the rifle even when both are near the
      // listener. The denominator also keeps point-blank crossings smooth.
      const side = Math.max(-.84, Math.min(.84, dx / (distance + 68)));
      let voice: MixVoice | null;
      // Charge keeps the brute warning below and the native chargeMs edge in syncAudioDirector.
      const {elitePower, elitePhase} = effect;
      if (elitePower && elitePower !== 'charge' && elitePhase) {
        const cast = warning && isBroodSpecies(family) ? broodCast(family, elitePower) : undefined;
        const recipe = elitePhase === 'break'
          ? (elitePower === 'link' || elitePower === 'mend') && ELITE_CUES[elitePower].break
          : cast ?? ELITE_CUES[elitePower][elitePhase];
        voice = recipe ? this.cue(recipe, {pan: side, distance, minDistanceGain: .58,
          rate: warning ? this.hostileTimeScale : Math.sqrt(this.hostileTimeScale)}) : null;
      } else {
        voice = this.enemy(family, warning ? 'warning' : 'attack', effect.elite, side, distance, effect.durationMs, cueSeed(`${family}:${effect.id ?? 0}:${effect.x}:${effect.y}`), !!effect.meleeShape, effect.strongBite);
      }
      if (voice && warning && effect.id !== undefined) {
        const id = effect.id;
        this.endWarning(id);
        this.warnings.set(id, voice);
        voice.source.addEventListener('ended', () => {
          if (this.warnings.get(id) === voice) this.warnings.delete(id);
        }, { once: true });
      }
    }
    else if (effect.type === 'brood-heal' && effect.family === 'leech') {
      this.cue(LEECH_FEED, {pan, distance, level:.8, rate:Math.sqrt(this.hostileTimeScale)}, 'leech:feed', .15);
    }
    else if (effect.type === 'hurt') this.playImpact('hurt');
    else if (effect.type === 'ambush') this.playAlert('ambush', pan, distance);
    else if (effect.type === 'pickup') {
      const kind = effect.pickupKind ?? (effect.shardXp ? 'xp' : 'ammo');
      const shard = kind === 'xp', quiet = shard || kind === 'credits';
      const step = Math.min(4, Math.floor(Math.log2(Math.max(1, effect.shardXp ?? 1))));
      // Gate each material separately. A credit sweep cannot swallow a medkit.
      this.playSfx(SUPPLIES[kind], {
        bus: 'ui', priority: quiet ? 28 : 55, level: shard ? .41 : quiet ? .51 : .68,
        rate: shard ? SHARD_PITCH[step] : kind === 'grenade' ? .85 : 1, pan: pan * .48,
      }, 'pickup:' + kind, quiet ? .105 : .18, false, ALERTS.pickup);
    }
    else if (effect.type === 'acid') this.playSfx('impact-acid', {
      bus: 'impacts', level: .64, priority: 49, pan, distance,
    }, 'acid-splash', .18, false, impactRecipe('flesh'));
    else if (effect.type === 'reserve-cut' || effect.type === 'recovery-grille-closed') this.playAlert('sealed', pan, distance);
    else if (effect.type === 'guardian-reserve-committing') this.playAlert('hatch', pan, distance);
    else if (effect.type === 'boon') {
      if (effect.secondPulse) this.playSfx('alert-medical', {
        bus: 'confirm', priority: 89, level: .91, rate: .8,
      }, 'second-pulse', .3, false, ALERTS.pickup);
      else if(effect.signature==='collapse'||effect.signature==='crack')this.cue(SIGNATURE_CUES.Quake,{pan,distance,level:.79,rate:.76},'implosion',.23);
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
    this.foley.play(impact, Math.max(-.85, Math.min(.85, dx / 500)), distance, this.mixer!, this.bodyBuffer, this.grating);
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
  syncWarnings(enemies: ReadonlyMap<number, EnemySnapshot>): void {
    // A freeze or displacement can cancel an attack without a strike event.
    for (const id of this.warnings.keys()) {
      if (id === -1) continue; // The legacy Queen has a separate boss snapshot.
      const enemy = enemies.get(id);
      if (!enemy || enemy.health <= 0 || !(enemy.meleePhase === 'windup' || enemy.pendingAttack ||
        enemy.pod || enemy.broodRemainingMs || enemy.elitePower?.phase === 'warning')) this.endWarning(id);
    }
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
    const previous = this.previousCombat;
    this.previousCombat = snapshot;
    if (snapshot.dead) {
      this.stopLoops(); this.stopAmbience(); this.stopHeartbeat(); this.weapons.stopHandling(this.mixer);
      return;
    }
    if (previous?.dead) { this.startAmbience(); this.updateHeartbeat(); }
    if (!previous || previous.dead || !this.liveCombat || this.campaignMix !== 'normal' || !this.audible()) return;
    if (previous.armor > 0 && snapshot.armor <= 0) this.alert('armor', {}, 'suit-armor');
    if (snapshot.grenadeCooldownRemainingMs > previous.grenadeCooldownRemainingMs) this.playGrenade();
    if (snapshot.medkits < previous.medkits) this.playSfx('alert-medical', {
      bus: 'confirm', priority: 77, level: .82, rate: .92, pan: -.09,
    }, 'medkit', .24, false, ALERTS.pickup);
    if (previous.weaponId === snapshot.weaponId && previous.magazine > 0 && !snapshot.magazine && !snapshot.reserve) {
      this.playImpact('dry', { delay: .105 });
    }
    this.weapons.sync(this.mixer!, previous, snapshot);
  }
  /** Inspect only on demand. None of these observations drive gameplay. */
  inspectAudio() {
    const samples = [...this.sfxBuffers.values(), ...this.cueBuffers.values(), ...this.elementalBuffers.values()];
    return {...this.diagnostics, state: this.context?.state ?? 'locked', effects: this.sfxBuffers.size,
      effectsBytes: samples.reduce((sum, b) => sum + 4*b.length*b.numberOfChannels, 0),
      score: this.scoreDiagnostics, dialogue: this.dialogueCursor, voiceMuted: this.voiceMuted,
      sources: [...this.mixer?.voices ?? []].filter(v => !v.retiring).map(v => v.group ?? v.bus)};
  }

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
    clearTimeout(this.retryTimer);
    this.missingEffects = undefined;
    this.dialogue.destroy(); this.score.destroy(); this.bank.destroy();
    this.sfxBuffers.clear(); this.cueBuffers.clear(); this.elementalBuffers.clear(); this.lastPlayed.clear(); this.contactCooldown.clear(); this.variants.clear(); this.previousCombat = null;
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
    this.burstBodyRank = -1;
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
  private contact(e: GameEffect, pan: number, distance: number): void {
    if (!this.audible()) return;
    if (e.rocketUnarmed) return this.weapons.unarmedRocket(this.mixer!, pan, distance);
    if (!e.contact || e.contact === 'wall') {
      if (this.admitContact('impact:bullet-wall', BULLET_WALL_CUE.interval ?? .04, -1)) {
        const pitch = .94 + this.nextVariant('wall-pitch', 4) * .045;
        this.playCrisp(BULLET_WALL_CUE, { pan, distance, rate: pitch, level: .48, priority: 26 }, 'bullet-wall');
      }
      return;
    }

    const blocked = e.contact === 'blocked', armor = e.contact === 'armor';
    const critical = !!e.precision || !!e.critKind || (e.critMultiplier ?? 1) > 1;
    const rank = e.lethal ? 4 : e.plateBroken ? 3 : critical || e.exposedHit ? 2 : blocked ? 0 : 1;
    const weapon = blocked || (e.damage ?? 0) > 0 ? e.weapon : undefined;
    const heavy = (e.pellets ?? 0) >= 3 || weapon === 'rocket' || e.plateBroken;
    const now = this.context!.currentTime;
    const rapidKill = e.lethal && !blocked && !e.elite && !e.guardian && now - this.lastKillAt < 1.6;
    if (now - this.burstAt > .018) {
      this.burstAt = now;
      this.burstConfirmCount = 0;
      this.burstBodyRank = -1;
    }
    const index = this.burstConfirmCount++;
    if (weapon && !blocked) {
      this.hitStreak = now - this.lastHitAt <= .42 ? Math.min(10, this.hitStreak + 1) : 0;
      this.lastHitAt = now;
    }

    // One close, dry response per contact. A plate or killing shot has its own
    // transient. Stacking the ordinary tick on top blurs both at rifle speed.
    const confirm = e.lethal ? HIT_CONFIRM_CUES.killConfirm : e.plateBroken ? HIT_CONFIRM_CUES.armorBreak
      : e.exposedHit ? HIT_CONFIRM_CUES.exposed : critical ? HIT_CONFIRM_CUES.precision : HIT_CONFIRM_CUES.tick;
    const ordinary = confirm === HIT_CONFIRM_CUES.tick;
    const respond = rank >= 3 || (index < 2 && (!!weapon || (e.damage ?? 0) > 0));
    if (respond && ((ordinary && weapon) || this.admitContact(confirm.id, ordinary ? .065 : confirm.interval, rank))) {
      if (e.lethal) {
        this.killStreak = now - this.lastKillAt <= 2 ? Math.min(KILL_STREAK_RATES.length, this.killStreak + 1) : 1;
        this.lastKillAt = now;
      }
      const rate = e.lethal ? KILL_STREAK_RATES[this.killStreak - 1] : blocked ? .82
        : ordinary && weapon ? 1 + .012 * this.hitStreak : 1;
      const level = e.lethal ? .94 : e.plateBroken ? .91 : !ordinary ? .79 : !weapon ? .41 : blocked ? .46 : .76;
      this.playCrisp(confirm, {
        pan: pan * .33, distance: distance * .18, rate, level: level * (index && rank < 3 ? .8 : 1),
        delay: index ? .019 : 0,
      });
    }

    // Coalesce a fan or area pulse. A break and then a kill can take precedence
    // over the first target, but a pile of simultaneous kills has a single body.
    if (rank <= this.burstBodyRank) return;
    this.burstBodyRank = rank;
    const family = e.family;
    const mass = e.guardian ? .70 : e.pod ? 1.08 : (family ? MASS_PITCH[family] : undefined) ?? 1;
    const pitch = mass * (e.elite ? .91 : 1) * (heavy ? .93 : critical ? 1.06 : 1)
      * [1, .97, 1.03, .99][this.nextVariant('contact', 4)];
    const cue: ImpactCueId = blocked ? 'blocked' : e.lethal ? 'kill' : armor ? 'armor' : weapon === 'plasma' ? 'plasma-hit' : 'flesh';
    const scale = e.damageRatio === undefined ? 1 : .82 + Math.min(1.2, Math.max(0, e.damageRatio)) * .32;
    // Keep the first tear and the dry climbing confirmation. Across a pack
    // leave only the short body of each subsequent tear between reports.
    const gain = rapidKill ? .34 : e.lethal ? .73 : blocked ? .52 : armor ? .71 : .68;
    this.playImpactPriority(cue, rank, {
      pan, distance, rate: pitch, level: gain * (weapon ? scale : .84),
      duration: rapidKill ? .19 : undefined, lowpass: rapidKill ? 4600 : undefined,
    }, 'contact:' + cue, weapon ? .038 : .075);
    if (!weapon) return;

    // A second click follows a blocked shot as the shield springs back.
    // Leave the break cue clear when the final plate goes.
    if (e.shellGuard && !e.plateBroken && this.admitContact('impact:shield', .11, 1)) {
      this.playCrisp(BULLET_WALL_CUE, {pan, distance, level:.72, rate:.73, delay:.035}, 'shield');
    }
    // Reinforce the material only when it adds information to the recording.
    const chitin = family && HARD_SHELL.has(family);
    if (armor || blocked || chitin || heavy) {
      const material = armor && weapon === 'plasma' ? MATERIAL_IMPACT_CUES.plasmaArmor
        : armor || blocked ? MATERIAL_IMPACT_CUES.armor : chitin ? MATERIAL_IMPACT_CUES.chitin : MATERIAL_IMPACT_CUES.flesh;
      if (this.admitContact('impact:material', material.interval, rank)) {
        this.playCrisp(material, {
          pan: pan * .75, distance: distance * .55, rate: pitch, level: (blocked ? .38 : .55) * scale, minDistanceGain: .5,
        });
      }
    }
    if (!blocked && (heavy || e.precision) && this.admitContact('impact:sub', .055, rank)) {
      const pellets = Math.min(1.22, 1 + Math.max(0, (e.pellets ?? 1) - 1) * .043);
      this.playCrisp(SUB_PUNCH_CUES[weapon], {
        pan: pan * .25, distance: distance * .25, rate: heavy ? .93 : 1,
        level: (.66 * pellets * scale) * (armor ? .55 : 1), minDistanceGain: .55,
      });
    }
    const accent: CueRecipe | null = e.plateBroken ? HIT_ACCENTS.fracture : e.pierced ? HIT_ACCENTS.through
      : heavy && e.lethal ? HIT_ACCENTS.rupture : critical && !e.lethal ? HIT_ACCENTS.strike : null;
    if (accent && this.admitContact(accent.id, accent.interval ?? .045, rank)) {
      this.playCrisp(accent, { pan: pan * .52, distance: distance * .35, rate: pitch, minDistanceGain: .55, level: .67 });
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
  private alert(cue: AlertCue, options: Partial<VoiceOptions> = {}, limiterKey?: string): MixVoice | null {
    const route = ALERT_SFX_MAP[cue];
    const recipe = ALERTS[cue];
    return this.playSfx(
      route.clipId,
      { bus: route.bus, level: route.level, rate: route.rate, priority: route.priority, ...options },
      limiterKey ?? recipe.id,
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
  private weapon(id: WeaponCueId, pan = 0, distance = 0, shot?: GameEffect): void {
    const recipe = weaponRecipe(id);
    if (!this.rateLimit(recipe.id, recipe.interval ?? .045)) return;
    this.weapons.fire(this.mixer!, id, pan, distance, shot, this.previousCombat);
  }
  private explosion(kind: 'small-explosion' | 'explosion' | 'large-explosion', pan: number, distance: number): void {
    if (!this.playImpact(kind, { pan, distance, level: kind === 'large-explosion' ? .92 : .88 }, 'explosion', .07)) return;
    this.duck(kind === 'large-explosion' ? .46 : .68, .25);
  }
  private endWarning(id: number): void {
    const voice = this.warnings.get(id);
    if (!voice) return;
    this.mixer?.stop(voice, .022);
    this.warnings.delete(id);
  }
  private enemy(family: string, phase: 'warning' | 'attack' | 'death', elite = false, pan = 0, distance = 0, durationMs?: number, seed = 0, melee = false, strongBite = false): MixVoice | null {
    const swarm = swarms(family) && phase !== 'death';
    const warning = phase === 'warning';
    const variation = seed ? .93 + (seed % 111) / 1000 : 1;
    const route = resolveEnemySfx(family, phase, elite);
    const now = this.context?.currentTime ?? 0;
    // Alternate only the breath after the two warning clicks. The ordinary
    // and elite calls still have independent admission, pitch and priority.
    const stalker = warning && family === 'stalker';
    const call = stalker && now - (this.lastPlayed.get('stalker:breath') ?? -Infinity) < 1.75 ? this.stalkerCall : 0;
    const clipId = call && this.sfxBuffers.has(STALKER_CALLS[call]) ? STALKER_CALLS[call] : route.clipId;
    const sfx = this.options.loadSamples !== false ? this.sfxBuffers.get(clipId) : undefined;
    // A volley and a bite from the same head get different warnings.
    // The species recording is already pitched into its prewarmed buffer.
    const signature = isBroodSpecies(family) && phase !== 'death' ? broodCall(family, phase, melee) : undefined;
    const recipe = signature ?? enemyRecipe(isBroodSpecies(family) ? SPECIES_RIG[family] : family, phase, elite);
    const windup = warning && durationMs && durationMs > 0 ? durationMs / 1000 : 0;
    const length = signature?.duration ?? sfx?.duration ?? recipe.duration;
    const stretch = windup ? Math.max(signature ? .82 : .88, Math.min(signature ? 1.25 : 1.09, length / windup)) : 1;
    const baseRate = signature ? (elite ? .94 : 1) : route.baseRate;
    const pitch = baseRate * variation * stretch * (strongBite ? .74 : 1);
    // Let the first jaw lock on either side cut through. When a pack keeps
    // advancing, the following calls on that flank should not push the
    // rifle and score back continuously. Preserve the actual strike clock.
    const key = family + ':' + phase + (elite ? ':elite' : '');
    const pack = !elite && phase !== 'death' && (swarm || family === 'stalker');
    const flank = pack ? key + (pan < 0 ? ':left' : ':right') : '';
    const repeat = pack && now - (this.lastPlayed.get(flank) ?? -Infinity)
      < (swarm ? .58 : 1.18);
    const level = repeat ? route.level * (warning ? (swarm ? .55 : .66) : .74) : route.level;
    // The source is measured in buffer seconds. Hostile time then stretches
    // both this envelope and the enemy's warning, including mid-windup changes.
    const options: VoiceOptions = {
      bus: route.bus, level, priority: route.priority, pan, distance, duckOnDanger: !repeat,
      group: swarm && !elite ? 'swarm' : key, stealOldest: warning,
      rate: pitch * (warning ? this.hostileTimeScale : Math.sqrt(this.hostileTimeScale)),
      duration: windup ? windup * pitch : undefined,
      minDistanceGain: warning ? .58 : undefined,
    };
    const voice = signature ? this.cue(signature, options, key, route.interval)
      : this.playSfx(clipId, options, key, route.interval, false, recipe);
    if (voice && stalker) {
      this.lastPlayed.set('stalker:breath', voice.start);
      this.stalkerCall = (call + 1) % STALKER_CALLS.length;
    }
    if (voice && pack) this.lastPlayed.set(flank, voice.start);
    return voice;
  }
  private handleAbility(event: AbilityEvent, pan: number, distance: number, panTo?: number): void {
    const { phase, ability, entityId, slot } = event;
    if (phase === 'denied' || phase === 'ready' || phase === 'overdrive-ready') {
      this.playUi(phase === 'denied' ? 'denied' : phase === 'ready' ? 'ability-ready' : 'overdrive-ready'); return;
    }
    // Dashes emit generic cast and impact at launch. Only dash-end
    // has the landing position. Keep the sweep and any augment bursts.
    if (slot === 'dash' && (phase === 'cast' || phase === 'impact')) return;
    if (ability === 'napalm-charge' && phase === 'burst') return;
    if (ability === 'evade' && phase !== 'dash-start') return;
    if (phase === 'end' || (phase === 'burst' && ability === 'glacier')) this.stopLoop(ability + ':' + (entityId ?? 'self'));
    if ((ability === 'glacier' && phase === 'end') || (ability === 'railbreaker' && phase === 'link')) return;

    // Event-only audition has no world snapshot. Use its explicit expiry.
    if (!this.fieldsFromSnapshot && this.audible() && !this.previousCombat?.dead &&
        (entityId !== undefined ? phase === 'tick' || phase === 'impact' : ability === 'overclock' && phase === 'impact')) {
      this.field(ability, entityId, pan, distance, event.durationMs || ABILITY_CATALOG[ability].durationMs || 3000, 0);
    }
    const pulse = phase === 'tick' || phase === 'link';
    if (pulse && this.fieldsFromSnapshot && !event.targetIds?.length) return;
    const route = resolveAbilitySfx(ability, phase, this.sfxBuffers);
    const rate = pulse ? route.rate * [1, .93, 1.04, .98, 1.09][this.nextVariant('pulse:' + ability, 5)] : route.rate;
    const instant = phase === 'cast' && !event.durationMs;
    const main = this.playSfx(route.clipId, {
      bus: 'abilities', level: route.level * (instant ? .54 : 1), rate, priority: route.priority,
      pan, panTo, distance, group: ability + ':' + phase,
    }, ability + ':' + phase, route.interval, false, abilityRecipe(event));
    const detail = main && (phase === 'impact' || phase === 'dash-end') && ABILITY_IMPACT_DETAILS[ability];
    if (detail) {
      const [clip, level, speed, delay] = detail;
      this.playSfx(clip, { bus: 'abilities', level, rate: speed, delay, pan, distance, priority: 56, fastAttack: true },
        'detail:' + ability, .105);
    }
    if (slot === 'overdrive' && (phase === 'impact' || phase === 'cast' && !instant)) this.duck(.53, .42);
  }
  /** Rejoin only real, still-live fields after a pause or device change. */
  private syncFields(snapshot: AbilitiesSnapshot, listener: AudioListener): void {
    this.fieldFrame++;
    const drive = snapshot.slots?.overdrive;
    if (!this.loops.size && !snapshot.deployables.length && !snapshot.zones.length && !drive?.activeRemainingMs) return;
    if (drive?.id === 'overclock' && drive.activeRemainingMs > 0) {
      this.field(drive.id, undefined, 0, 0, drive.activeRemainingMs, drive.activeMs - drive.activeRemainingMs);
    }
    for (const fields of [snapshot.deployables, snapshot.zones]) for (const f of fields) {
      const strip = 'shape' in f && f.shape === 'strip';
      const dx = (strip ? (f.x + f.x2) / 2 : f.x) - listener.x;
      const dy = (strip ? (f.y + f.y2) / 2 : f.y) - listener.y;
      this.field(f.ability, f.id, Math.max(-.8, Math.min(.8, dx / 380)), Math.hypot(dx, dy),
        f.remainingMs, f.durationMs - f.remainingMs);
    }
    for (const [key, loop] of this.loops) if (loop.frame !== this.fieldFrame) this.stopLoop(key);
  }
  private field(ability: AbilityId, id: number | undefined, pan: number, distance: number, remainingMs: number, elapsedMs: number): void {
    const key = ability + ':' + (id ?? 'self');
    const current = this.loops.get(key);
    const now = this.context!.currentTime;
    const level = .65 / (1 + distance / 420);
    if (current) {
      current.frame = this.fieldFrame;
      const { voice } = current;
      if (voice.panner && Math.abs(current.pan - pan) > .035) {
        voice.panner.pan.cancelScheduledValues(now);
        voice.panner.pan.setTargetAtTime(pan, now, .05);
        current.pan = pan;
      }
      if (now - voice.start > .16 && voice.end - now > .15 && Math.abs(voice.level - level) > .03) {
        const gain = voice.gain.gain;
        hold(gain, now);
        gain.linearRampToValueAtTime(level, now + .09);
        gain.setValueAtTime(level, voice.end - .025);
        gain.linearRampToValueAtTime(0, voice.end);
        voice.level = level;
      }
      return;
    }
    if (remainingMs <= 100 || this.loops.size >= 5) return;
    const clip = resolveAbilityLoopSfx(ability);
    const sample = this.sfxBuffers.get(clip);
    const fallback = sample ? null : abilityLoopRecipe(ability);
    const buffer = sample ?? (fallback && this.buffer(fallback));
    if (!buffer) return;
    // Offset duplicate emitters to avoid comb filtering across paired pylons.
    const offset = (Math.max(0, elapsedMs) / 1000 + (id ?? 0) * .377) % buffer.duration;
    const voice = this.mixer!.play(buffer, {
      bus: 'abilities', group: 'field:' + ability, priority: 60, pan, panTo: pan, loop: true, offset, level, fadeIn: .16,
    });
    if (!voice) return;
    this.loops.set(key, { voice, frame: this.fieldFrame, pan });
    this.mixer!.expire(voice, remainingMs / 1000 + .12);
    voice.source.addEventListener('ended', () => { if (this.loops.get(key)?.voice === voice) this.loops.delete(key); }, { once: true });
  }
  private stopLoop(key: string): void {
    const loop = this.loops.get(key);
    if (!loop) return;
    this.mixer?.stop(loop.voice, .09);
    this.loops.delete(key);
  }
  private stopLoops(): void {
    for (const loop of this.loops.values()) this.mixer?.stop(loop.voice);
    this.loops.clear();
    for (const voice of this.warnings.values()) this.mixer?.stop(voice);
    this.warnings.clear();
  }
  private startAmbience(): void {
    if (!this.environment || !this.audible() || this.previousCombat?.dead) return;
    const env = this.environment;
    this.ship.start(this.mixer!, env, () => this.buffer(ENVIRONMENT_PROFILES[env].recipe));
  }
  private stopAmbience(fade = .018): void { this.ship.stop(fade); }
  private updateHeartbeat(): void {
    if (this.danger < .7 || !this.audible() || this.previousCombat?.dead || this.campaignMix !== 'normal') { this.stopHeartbeat(); return; }
    if (this.heartbeat) return;
    const sample = this.sfxBuffers.get('system-heartbeat');
    this.heartbeat = this.mixer!.play(sample ?? this.buffer(HEARTBEAT_RECIPE),
      { bus: HEARTBEAT_RECIPE.bus, priority: 90, loop: true, level: sample ? .52 : .38, fadeIn: sample ? .12 : undefined });
  }
  private stopHeartbeat(): void { if (this.heartbeat) this.mixer?.stop(this.heartbeat); this.heartbeat = null; }
  private duck(depth: number, hold: number): void { if (this.audible()) this.mixer?.duck(depth, hold); }
  private stopMusic(): void { this.score.stop(); }
  private startMusic(): void {
    if (!this.usable() || this.musicPaused || !this.volumes.master || !this.volumes.music || this.options.loadSamples === false) return;
    this.score.start(this.mixer!);
  }
  /** Reset per-run playback history while retaining the complete decoded bank. */
  endCombatPreparation(): void {
    this.weapons.reset(this.mixer);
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
