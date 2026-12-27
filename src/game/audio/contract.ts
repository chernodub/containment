/**
 * Audio direction contract — shared by the audio stream (implements it on AudioSystem) and the UI/application
 * layer (calls it). Types only. Design source: docs/nextgen/streams/S2-audio.md.
 *
 * The application forwards every simulation effect to `handleEffect` and pushes coarse state through
 * `setCombatState` / `setEnvironment`; the audio layer decides what, if anything, to play. UI code plays
 * interface sounds through `playUi`. Nothing here may influence gameplay.
 */
import type { GameEffect } from '../../DepthGame';
import type { AbilitiesSnapshot } from '../abilities/contract';

/** Interface and presentation-beat sounds. */
export type UiCue =
  | 'hover' | 'select' | 'confirm' | 'back' | 'denied' | 'tab' | 'toggle' | 'slider'
  | 'rarity-enhanced' | 'rarity-prototype' | 'rarity-experimental' | 'capstone-reveal' | 'signal-select' | 'overclock-acquired' | 'slot-empty'
  | 'draft-reveal' | 'boon-acquired' | 'rig-equip' | 'reroll' | 'purchase'
  | 'card-deal' | 'rarity-flourish' | 'card-pick' | 'slot-click' | 'slot-capstone' | 'combo-snap'
  | 'room-enter' | 'room-clear' | 'boss-intro' | 'overdrive-ready' | 'ability-ready'
  | 'low-health' | 'death' | 'victory' | 'checkpoint';

/** One of the ten ship environments (see 00-VISION §3); drives ambience and reverb character. */
export type AudioEnvironment =
  | 'cryogenics' | 'habitation' | 'security' | 'cargo' | 'communications'
  | 'engineering' | 'maintenance' | 'infested' | 'containment' | 'reactor';

/** Physical events in the optional campaign have their own transport beside speech. */
export type CampaignCue =
  | 'wake' | 'crack' | 'release' | 'weapon' | 'pump' | 'pulse' | 'door' | 'key'
  | 'scan' | 'relay' | 'send' | 'ack' | 'simulation' | 'print' | 'disconnect'
  | 'breach' | 'crank' | 'mill' | 'authorize' | 'core' | 'detonate';
export type CampaignMix = 'normal' | 'pod' | 'quiet' | 'isolated' | 'finale' | 'silence';

export type AudioCombatState = Readonly<{
  scoreScene?: 'menu' | 'intermission' | 'combat' | 'dead';
  /** Room loads keep the previous musical phrase until the new scene is visible. */
  preparing?: boolean;
  roomId?: string;
  /** The camera can be at a console or a sleeper, well away from the marine. */
  roomListener?: AudioListener;
  sectorOrigin?: AudioListener;
  /** No value in a plain expedition. In Meridian, 'combat' between quiet scenes. */
  campaignBeat?: string;
  infiniteWave?: number;
  infinitePressure?: string;
  /** Authoritative positions and remaining time for audible fields after pause or recovery. */
  activeAbilities?: AbilitiesSnapshot;
  /** Ground travel only. Omitted during dashes, transitions and pauses. */
  walker?: AudioListener;
  /** 0 calm … 1 peak combat. */
  intensity: number;
  boss: boolean;
  /** An Overdrive is currently active. */
  overdrive: boolean;
  /** 0 healthy … 1 about to die. */
  danger: number;
  /** 1 normally; < 1 while Overclock slows hostile time (drives a time-dilation mix treatment). */
  hostileTimeScale: number;
  paused: boolean;
}>;

export type AudioListener = Readonly<{ x: number; y: number }>;

/** A body meeting the deck, a wall or another body. Reused by the sender: read it, don't keep it. */
export type BodyImpactCue = Readonly<{
  family: string;
  kind: 'deck' | 'wall' | 'body';
  /** Torso rather than a limb. */
  core: boolean;
  /** First time this body comes down. */
  landing: boolean;
  x: number; y: number;
  /** 0 crawler, .68 carrier, 1 brute. */
  heft: number;
  /** Closing speed over 6 m/s, bounded. */
  force: number;
  /** Tangential speed in m/s. */
  slide: number;
}>;

export interface GameAudioDirector {
  /** Route any simulation effect (shots, hits, explosions, statuses, boons, abilities, pickups, deaths) to sound. */
  handleEffect(effect: GameEffect, listener: AudioListener): void;
  playUi(cue: UiCue): void;
  setEnvironment(environment: AudioEnvironment | null): void;
  setCombatState(state: AudioCombatState): void;
  syncCampaign?(cue: CampaignCue | null, revision: number, mix: CampaignMix, pan?: number, purser?: boolean): void;
  /** Follow the displayed line, including through room preparation, pause and recovery. */
  syncDialogue?(id: string | null, ageSeconds: number, paused: boolean, upcoming: readonly string[]): void;
}
