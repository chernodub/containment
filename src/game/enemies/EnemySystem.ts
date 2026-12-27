import { broodRig, isBroodSpecies } from './species';
import { approachPace, facingAngle, guarded, huntingGoal, LUNGES, MORTAR_WINDUP_MS, QUILL_WINDUP_MS, plated, ranged, RAM_STUN_MS, shoots, supportsAlly, swarms, type Shooter } from './speciesTactics';
import {FAMILY_POWER,SPECIES_POWER,activePowerMs,powerRecoveryMs,supportPower,readyPower,pulseContains,lanceEnd,ringBand,lanceWidth,hasEscape,type ElitePower,type ElitePowerSnapshot,type ElitePowerEvent} from './elitePowers';
import { BOON_WINDOW_MS } from '../difficulty';
import {BOSS_BODIES,guardianRadius,guardianMeleeShape} from './bossDefinitions';
import type {EnemyRole} from '../waves/authoredEncounters';
import {chargeReach, chargeSpeed, ENEMY_ATTACK_SHAPES} from './attackShapes';
import {MELEE_ATTACKS, MAULER_ENRAGED_WINDUP_MS, VIPER_RETRY_MS, VIPER_FOLLOWUP_MS, ELITE_MELEE_WINDUP_SCALE, ELITE_MELEE_RECOVERY_SCALE, MELEE_START_STAGGER_MS, calculateMeleeDamage, meleeStrikeContains, type MeleePhase, type MeleeStrikeShape} from './meleeAttacks';
import {
  MAX_ACTIVE_ENEMIES,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../constants';
import { ENEMIES, enemyBodyRadius, STANDARD_ENEMY_IDS } from './catalog';
import { enemyMassProfile } from './massProfiles';
import type { WeaponId } from '../combat/types';
import { solveContextSteering, hazardPenaltyAtPoint, type TacticalHazard, type SteerContext, type SteerOutput } from './TacticalSteering';
import { TacticalBlackboard, computeSpitterLeadAimInto, selectTacticalRangedPostInto, computeStalkerPincerGoalInto, computeBruteVanguardGoalInto, computeEliteBruteChargeAimInto, computeCarrierStagingGoalInto, type TacticalPoint, type TacticalRangedPost, type TacticalRangedPostOptions } from './SquadTactics';
import { SpatialHash } from './SpatialHash';
import {Engagement, nearestFirst, type AttackSlot, type EngagementState} from './Engagement';
import type { StandardEnemyId } from './types';
import {FODDER_HEALTH_SCALE,FODDER_MAX_HEALTH_SCALE,FODDER_DAMAGE_SCALE,FODDER_CREDIT_SCALE,FODDER_DROP_SCALE,SWARM_BERTH_CAPACITY,SWARM_MELEE_START_GAP_MS,SWARM_MELEE_FINISH_GAP_MS} from '../waves/swarmTuning';

const ELITE_MULTIPLIER = 2;
const BRUTE_ARMOR_RATIO = 0.5;
const LEECH_RESERVE = .4;
const KNOCKBACK_DECAY = 14;
const KNOCKBACK_STOP_SPEED = 1;
const POISE_STAGGER_DECAY_DELAY_MS = 1_200;
const POISE_STAGGER_DECAY_RATE = 0.45;
const WEAPON_HIT_SLOW_CALIBER: Readonly<Record<WeaponId, number>> = Object.freeze({
  rifle: 1.0,
  pistol: 1.15,
  plasma: 1.2,
  shotgun: 1.5,
  rocket: 1.6,
});
const CARRIER_CHILD_CAP = 3;
const DEFAULT_PLAYER_RADIUS = 16;
const NEAR_DECISION_INTERVAL_MS = 50;
const FAR_DECISION_INTERVAL_MS = 250;
const FAR_DECISION_DISTANCE = 800;
const MAX_MOVEMENT_DELTA_MS = 250;
const MAX_TIMER_DELTA_MS = 2_000;
const separationIterations=(alive:number)=>alive<30?6:alive<60?4:3;
const SEPARATION_SKIN = .5;
const SEPARATION_SLOP = .05;
const SPITTER_MAX_RANGE = 350;
// Keep enough separation for the centre of a four-quill fan to clear
// the marine, even if a shoulder nudges the shooter forward as it locks.
const attackRange = (type:StandardEnemyId) => type==='quillback'?141:116;
const holdingRange = (type:StandardEnemyId) => attackRange(type)+10;
const SPITTER_ATTACK_MAX_RANGE = 380;
const RANGED_WINDUP_MAX_DY = 144;
const STALKER_FLANK_DISTANCE = 180;
const STALKER_CAMOUFLAGED_MS = 2_000;
const STALKER_REVEALED_MS = 1_000;
const CAMOUFLAGED_ALPHA = 0.35;
const MAX_KNOCKBACK = 120;


export type EnemyRemovalReason = 'breach-departure' | 'brood-interrupted' | 'drill-reset' | 'fixture';

export type EnemyPlayerState = {
  readonly x: number;
  readonly y: number;
  readonly radius?: number;
  readonly angle?: number;
  readonly vx?:number;readonly vy?:number;
  readonly firing?: boolean;
  readonly reloading?: boolean;
};

export type EnemySpawnOptions=Readonly<{empowered?:boolean;closeIngress?:boolean;interceptOpening?:boolean;lessonDamageScale?:number;baitAim?:{x:number;y:number};recoveryFloorMs?:number;broodSupply?:boolean;broodDestination?:'relay'|'supply';openingVolley?:{x:number;y:number}|'lead-marine'|'lead-marine-wide';healthScale?:number;role?:EnemyRole;priority?:boolean;controlResistant?:boolean;beat?:number;lesson?:'crawler'|'brute'|'stalker';pod?:boolean;hatchMs?:number;podOrigin?:Readonly<{x:number;y:number}>;fodder?:boolean}>;

export type EnemySystemOptions = Readonly<{readySeed?:number;spitWindupMs?:number;slick?:(point:{x:number;y:number})=>boolean;openingWindup?:number;lateDifficulty?:boolean;difficulty?:()=>{rest:number;windups:number;lateRest?:number;lateWindups?:number;lateStagger?:number;lateMovement?:number};
  powerBlocked?:(casterId:number)=>boolean;
  roomDepth?: () => number;
  drillsActive?: () => boolean;
  isCoverAdjacent?: (point: { x: number; y: number }, radius?: number) => boolean;
  collectHazards?: (out: TacticalHazard[]) => number;
  streaming?: boolean;
  ordinaryIdleScale?:number;
  roomHealthMultiplier?:number;
  roomSpeedMultiplier?:number;
  balance?: {health:number;damage:number;speed:number;eliteHealth:number;eliteDamage:number;specials:boolean;chargeWindupMs?:number;chargeCooldownMs?:number;chargeInitialCooldownMs?:number;championHealth?:number;championDamage?:number};
  canSeePlayer?: (from:EnemyPlayerState,to:EnemyPlayerState)=>boolean;
  launched?: (id:number)=>boolean;
  immovables?: ()=>readonly {x:number;y:number;radius:number;health:number}[];
  wardenOpeningAim?: (enemy:EnemyPlayerState,player:EnemyPlayerState)=>{x:number;y:number}|undefined;
  crawlerBiteCap?:number;
  crawlerWallQueue?:boolean;
  canCommit?: (enemy: EnemyCommitment, player: EnemyPlayerState, others: Iterable<EnemyCommitment>, attack: 'melee'|'ranged'|'charge', attempting?:boolean)=>boolean;
  canAttack?: (from:EnemyPlayerState & {type:StandardEnemyId},to:EnemyPlayerState)=>boolean;
  chargeObstacleAim?: (enemyId:number,from:EnemyPlayerState,player:EnemyPlayerState)=>TacticalPoint|undefined;
  route?: (enemy: EnemyPlayerState & {radius:number}, player:EnemyPlayerState) => EnemyPlayerState|null;
  chargeObstacle?: (enemyId:number, from: {x:number;y:number}, to: {x:number;y:number}, radius:number) => boolean;
  /** Synchronous probe. Both points are borrowed for the duration of this call. */
  canMove?: (enemyId: number, from: Readonly<Vector>, to: Readonly<Vector>, radius: number) => boolean;
}>;

export type ContactAttackEvent = Readonly<{
  type: 'contact-attack';
  attack?:'charge';
  origin?: Vector;
  chargeFootprint?: {x:number;y:number;angle:number;shape:MeleeStrikeShape};
  enemyId: number;
  enemyType: StandardEnemyId;
  damage: number;
}>;

export type HazardAttackEvent = Readonly<{
  type: 'hazard-attack';
  elite: boolean;
  enemyId: number;
  enemyType: Shooter;
  damage: number;
  sourceX: number;
  sourceY: number;
  targetX: number;
  targetY: number;
  spread?:number;
}>;

export type EnemyDeathEvent = Readonly<{fodder?:true;guardian?:'warden'|'matron';pod?:boolean;priority?:boolean;beat?:number;
  type: 'death';
  impulse?: Readonly<{x:number;y:number}>;
  enemyId: number;
  enemyType: StandardEnemyId;
  elite: boolean;
  x: number;
  y: number;
  reward: number;
  dropChance: number;
}>;

export type EnemySpawnRequestEvent = Readonly<{pod?:boolean;hatchMs?:number;beat?:number;
  type: 'spawn-request';
  sourceEnemyId: number;
  enemyType: 'crawler';
  x: number;
  y: number;
  elite: false;
  requestIndex: number;
}>;

export type MeleeWarningEvent = Readonly<{type:'melee-warning';elite:boolean;enemyId:number;enemyType:StandardEnemyId;x:number;y:number;angle:number;shape:MeleeStrikeShape;durationMs:number}>;
export type MeleeStrikeEvent = Readonly<{type:'melee-strike';elite:boolean;arrivalSwing?:true;enemyId:number;enemyType:StandardEnemyId;x:number;y:number;angle:number;shape:MeleeStrikeShape}>;

export type EnemyEvent =
  | ElitePowerEvent
  | Readonly<{type:'brood-heal';enemyId:number;targetId:number;enemyType:'leech'|'choir';x:number;y:number;amount:number}>
  | Readonly<{type:"ready-shove";x:number;y:number}>
  | Readonly<{type:'melee-miss'|'recovery-stagger';enemyId:number;x:number;y:number}>
  | Readonly<{type:'arrival-wound'|'arrival-recovery';enemyId:number;enemyType:StandardEnemyId;x:number;y:number;damage:number}>
  | MeleeWarningEvent
  | MeleeStrikeEvent
  | ContactAttackEvent
  | HazardAttackEvent
  | EnemyDeathEvent
  | EnemySpawnRequestEvent
  | Readonly<{type:'attack-warning';elite:boolean;empowered?:boolean;enemyId:number;enemyType:StandardEnemyId;x:number;y:number;targetX:number;targetY:number;durationMs:number;spread?:number}>;

export type CamouflageState = 'camouflaged' | 'revealed' | 'none';

export type PodStage = 'sealed' | 'swelling' | 'opening';
type ReadyBehaviour = "skitter" | "pace" | "step" | "brace" | "relocate";

export type EnemySnapshot = Readonly<{strongBite?:boolean;elitePower?:ElitePowerSnapshot;fodder?:true;arrivalProtected?:true;arrivalBanked?:number;broodDestination?:'relay'|'supply';laneCutter?:boolean;readyBehaviour?:ReadyBehaviour;feintProgress?:number;wallStunAngle?:number;chargeWarningLength?:number;role?:EnemyRole;priority?:boolean;controlResistant?:boolean;beat?:number;pod?:boolean;podRemainingMs?:number;podStage?:PodStage;podProgress?:number;stunRemainingMs?:number;broodRemainingMs?:number;lesson?:'crawler'|'brute'|'stalker';
  guardAngle?: number;
  id: number;
  type: StandardEnemyId;
  elite: boolean;
  x: number;
  y: number;
  velocityX: number;
  velocityY: number;
  targetX: number;
  targetY: number;
  health: number;
  maxHealth: number;
  /** Fraction of the Leech's extra crop capacity currently occupied. */
  bloodFill?: number;
  armor: number;
  maxArmor: number;
  radius: number;
  speed: number;
  contactDamage: number;
  meleeDamage: number;
  creditReward: number;
  dropChance: number;
  contactCooldownRemainingMs: number;
  rangedCooldownRemainingMs: number;
  decisionIntervalMs: number;
  decisionCooldownRemainingMs: number;
  decisionVersion: number;
  camouflageState: CamouflageState;
  camouflageRemainingMs: number;
  alpha: number;
  reservedChildren: number;
  attackSlot?: AttackSlot;
  engagement?: EngagementState;
  firingGoal?: {x:number;y:number;playerX:number;playerY:number};
  firingSearch?: {decision:number;playerX:number;playerY:number};
  baseSpeed:number;champion?:'warden'|'matron';
  windupMs:number;windupDurationMs:number;pendingAttack:'spit'|'charge'|null;lockX:number;lockY:number;specialCooldownMs:number;chargeMs:number;
  meleePhase:MeleePhase;meleeProgress:number;meleeAngle:number;meleeFacingLocked:boolean;
  exposedMs:number;meleeOrder?:number;meleeShape:MeleeStrikeShape;meleeOriginX:number;meleeOriginY:number;meleeRemainingMs:number;meleeDurationMs:number;
}>;

export const WARDEN_WALL_STUN_MS=1500;

export type EnemyCommitment = Pick<EnemySnapshot,'elitePower'|'id'|'type'|'role'|'beat'|'meleePhase'|'meleeAngle'|'meleeOriginX'|'meleeOriginY'|'x'|'y'|'champion'|'stunRemainingMs'|'wallStunAngle'|'meleeShape'|'pendingAttack'|'chargeMs'>;

export type EnemySystemSnapshot = Readonly<{
  activeCount: number;
  reservedCount: number;
  enemies: readonly EnemySnapshot[];
}>;

export type SpawnResult =
  | Readonly<{ spawned: true; enemy: EnemySnapshot }>
  | Readonly<{
      spawned: false;
      reason: 'capacity' | 'invalid-position' | 'invalid-type';
    }>;

export type DamageResult = Readonly<{
  applied: boolean;
  shellGuard?: true;
  overkill: number;
  absorbedByArmor: number;
  healthDamage: number;
  died: boolean;
  appliedKnockback: Readonly<{ x: number; y: number }>;
  events: readonly EnemyEvent[];
}>;

type EnemyState = {elitePower?:ElitePower;withdrawing?:true;withdrawalCancelled?:true;lessonDamageScale?:number;recoveryFloorMs?:number;broodDestination?:'relay'|'supply';arrivalDamage?:number;arrivalSwing?:true;arrivalLockLeadMs?:number;firstWardenCharge?:true;openingVolley?:{x:number;y:number}|'lead-marine'|'lead-marine-wide';openingSpitSpread?:number;wallStunAngle?:number;rushing?:boolean;role?:EnemyRole;priority:boolean;controlResistant:boolean;beat?:number;lesson?:'crawler'|'brute'|'stalker';pod:boolean;podRemainingMs:number;podDurationMs:number;podWarned:boolean;stunRemainingMs:number;broodRemainingMs:number;broodDamage:number;slowMultiplier:number;chargeHit:boolean;repositionRemainingMs:number;repositionX:number;repositionY:number;
  guardAngle?: number;
  followUpUntil?: number;
  lungeStep?: number;
  prevSteerSlot?: number;
  wasMeleeRevealed?: boolean;
  readyBehaviour?: ReadyBehaviour;
  windupOriginX?: number;
  windupOriginY?: number;
  boonWindow?: { untilMs: number; peak: number };
  commitmentDeniedAt?: number;
  feintMs?: number;
  braceMs?: number;
  blockedMs?: number; yieldMs?: number; yieldX?: number; yieldY?: number;
  stepStartX?: number; stepStartY?: number;
  attackDistance: number;
  id: number;
  type: StandardEnemyId;
  elite: boolean;
  x: number;
  y: number;
  velocityX: number;
  velocityY: number;
  targetX: number;
  targetY: number;
  health: number;
  maxHealth: number;
  unfedHealth?: number;
  armor: number;
  maxArmor: number;
  radius: number;
  speed: number;
  contactDamage: number;
  fodder?: true;
  creditReward: number;
  dropChance: number;
  contactCooldownRemainingMs: number;
  rangedCooldownRemainingMs: number;
  decisionIntervalMs: number;
  decisionCooldownRemainingMs: number;
  decisionVersion: number;
  camouflageState: CamouflageState;
  camouflageRemainingMs: number;
  alpha: number;
  reservedChildren: number;
  attackSlot?: AttackSlot;
  engagement?: EngagementState;
  firingGoal?: {x:number;y:number;playerX:number;playerY:number};
  firingSearch?: {decision:number;playerX:number;playerY:number};
  baseSpeed:number;champion?:'warden'|'matron';
  windupMs:number;windupDurationMs:number;pendingAttack:'spit'|'charge'|null;lockX:number;lockY:number;specialCooldownMs:number;chargeMs:number;
  knockbackVx: number;
  knockbackVy: number;
  knockbackCancelAttack: boolean;
  moveVx: number;
  moveVy: number;
  hitSlowRemainingMs: number;
  hitSlowMultiplier: number;
  staggerAccum: number;
  staggerDecayCooldownMs: number;
  staggerCooldownMs: number;
  meleeConnected?:boolean; recoveryPunished?:boolean;
  meleePhase:MeleePhase;meleeProgress:number;meleeAngle:number;meleeFacingLocked:boolean;
  meleeShape:MeleeStrikeShape;meleeOriginX:number;meleeOriginY:number;meleeRemainingMs:number;meleeDurationMs:number;
};

type Vector = { x: number; y: number };

type SpatialEnemy = {
  readonly id: string;
  x: number;
  y: number;
  radius: number;
  enemy: EnemyState;
  launched: boolean; movable: boolean;
  correctionX: number; correctionY: number; contacts: number;
};

const freezeEvent = <T extends EnemyEvent>(event: T): T => Object.freeze(event);

const freezeEvents = (events: EnemyEvent[]): readonly EnemyEvent[] =>
  Object.freeze(events.map((event) => freezeEvent(event)));

const clamp = (value: number, minimum: number, maximum: number): number =>
  Math.min(maximum, Math.max(minimum, value));

const normalized = (x: number, y: number): Vector => {
  const magnitude = Math.hypot(x, y);
  if (!Number.isFinite(magnitude) || magnitude === 0) return { x: 0, y: 0 };
  return { x: x / magnitude, y: y / magnitude };
};

const knockbackResistance = (enemy: Pick<EnemyState, 'champion' | 'type' | 'elite' | 'fodder'>): number =>
  enemyMassProfile(enemy.type, {
    elite: enemy.elite,
    champion: enemy.champion,
    fodder: enemy.fodder,
  }).knockbackResist;

const isStandardEnemyId = (value: unknown): value is StandardEnemyId =>
  typeof value === 'string' && STANDARD_ENEMY_IDS.includes(value as StandardEnemyId);

export class EnemySystem {
  readonly #enemies = new Map<number, EnemyState>();
  readonly #roomDepth: EnemySystemOptions['roomDepth'];
  readonly #drillsActive: EnemySystemOptions['drillsActive'];
  readonly #isCoverAdjacent: EnemySystemOptions['isCoverAdjacent'];
  readonly #collectHazards: EnemySystemOptions['collectHazards'];
  readonly #combatants: EnemyState[] = [];
  readonly #blackboard = new TacticalBlackboard();
  readonly #hazards: TacticalHazard[] = [];
  #hazardCount = 0;
  readonly #steerNeighbors: SpatialEnemy[] = [];
  readonly #steerOut: SteerOutput = { dirX: 0, dirY: 0, slot: -1 };
  #steerSubject: EnemyState | null = null;
  readonly #canSteerStep = (x: number, y: number): boolean => this.#steerSubject !== null && this.#movementAllowed(this.#steerSubject, x, y);
  readonly #steerCtx: SteerContext = {
    goalDirX: 0, goalDirY: 0, goalDistance: 0, lateralBias: 0,
    playerX: 0, playerY: 0, playerAngle: 0, playerFiring: false, drillsActive: false,
    hazards: this.#hazards, hazardCount: 0, neighbors: this.#steerNeighbors, neighborCount: 0,
    canStep: this.#canSteerStep, out: this.#steerOut,
  };
  readonly #goalScratch: TacticalPoint = { x: 0, y: 0 };
  readonly #aimScratch: TacticalPoint = { x: 0, y: 0 };
  readonly #postScratch: TacticalRangedPost = { goalX: 0, goalY: 0, routeX: 0, routeY: 0, hasRoute: false };
  readonly #readyRadiiScratch = [0, 0, 0];
  readonly #readyRingScratch: TacticalPoint = {x: 0, y: 0};
  #rangedStartGapMs = 0;
  // Suffix holds unadvanced clocks; prefix holds already advanced clocks.
  readonly #windupSuffix: number[] = [];
  #windupPrefix = Infinity;
  #windupIndex = 0;
  #tacticalSubject: EnemyState | null = null;
  #tacticalPlayer: EnemyPlayerState = this.#goalScratch;
  readonly #positionLegal = (p: TacticalPoint): boolean => this.#tacticalSubject !== null && this.#firingPositionLegal(this.#tacticalSubject, p);
  readonly #coverAdjacent = (p: TacticalPoint): boolean => Boolean(this.#isCoverAdjacent?.(p, this.#tacticalSubject?.radius));
  readonly #tacticalCanAttack = (p: TacticalPoint): boolean => this.#tacticalSubject !== null && this.#canAttack?.(this.#tacticalSubject, p) !== false;
  readonly #tacticalCanMove = (from: TacticalPoint, to: TacticalPoint): boolean => this.#tacticalSubject !== null && this.#movementAllowed(this.#tacticalSubject, to.x, to.y, from.x, from.y);
  readonly #routeProbe: TacticalPoint & { radius: number; probeOnly: true } = { x: 0, y: 0, radius: 12, probeOnly: true };
  readonly #tacticalRoute = (_from: TacticalPoint, to: TacticalPoint): TacticalPoint | null | undefined => {
    const subject = this.#tacticalSubject;
    if (!subject) return null;
    this.#routeProbe.x = subject.x; this.#routeProbe.y = subject.y; this.#routeProbe.radius = subject.radius;
    return this.#route?.(this.#routeProbe, to);
  };
  readonly #attackProbe = { x: 0, y: 0, type: 'spitter' as StandardEnemyId };
  readonly #postVisible = (p: TacticalPoint): boolean => {
    const enemy = this.#tacticalSubject!;
    if (enemy.champion === 'matron' && !this.#postOptions.ignoreDy && this.#canSeePlayer) return this.#canSeePlayer(p, this.#tacticalPlayer);
    this.#attackProbe.x = p.x; this.#attackProbe.y = p.y; this.#attackProbe.type = enemy.type;
    return this.#canAttack?.(this.#attackProbe, this.#tacticalPlayer) !== false;
  };
  readonly #postOptions: { -readonly [K in keyof TacticalRangedPostOptions]: TacticalRangedPostOptions[K] } = {
    minRange: 0, maxRange: 0, maxDy: RANGED_WINDUP_MAX_DY,
    isPositionLegal: this.#positionLegal, hasLineOfAttack: this.#postVisible,
    canMoveDirectly: this.#tacticalCanMove, isCoverAdjacent: this.#coverAdjacent,
  };
  readonly #postResult: {goal: TacticalPoint; route: TacticalPoint | undefined} = {goal: {x: 0, y: 0}, route: undefined};
  readonly #postRoute: TacticalPoint = {x: 0, y: 0};
  readonly #stalkerCorners = new WeakMap<EnemyState,{
    player: EnemyPlayerState; origin: EnemyPlayerState; decision: number;
    returns: number; leg?: TacticalPoint; rounding?: true;
    flank?: {last: EnemyPlayerState; previous: EnemyPlayerState};
  }>();
  readonly #spatialHash = new SpatialHash<SpatialEnemy>(96);
  // Separation walks this list several times per tick. Keep the same spawn
  // order as #enemies and pay for a linear removal only when an actor leaves.
  readonly #spatialEnemies: SpatialEnemy[] = [];
  readonly #listeners = new Set<(event: EnemyEvent) => void>();
  readonly #chargeObstacle?: EnemySystemOptions['chargeObstacle'];
  readonly #chargeObstacleAim?: EnemySystemOptions['chargeObstacleAim'];
  // Streamed decks enforce their moving bounds through canMove. Keep legacy
  // world clamps for fixed rooms, including the standalone enemy simulation.
  readonly #streaming: boolean;
  readonly #ordinaryIdleScale:number;
  readonly #canMove?: EnemySystemOptions['canMove'];
  readonly #probeFrom = {x: 0, y: 0};
  readonly #probeTo = {x: 0, y: 0};
  readonly #wardenOpeningAim?: EnemySystemOptions['wardenOpeningAim'];
  readonly #crawlerBiteCap:number;
  readonly #crawlerWallQueue:boolean;
  readonly #canCommit?: EnemySystemOptions['canCommit'];
  readonly #route?: EnemySystemOptions['route'];
  readonly #roomHealthMultiplier:number;
  readonly #roomSpeedMultiplier:number;
  readonly #balance:NonNullable<EnemySystemOptions['balance']>;readonly #canAttack?:EnemySystemOptions['canAttack'];
  readonly #engagement = new Engagement();
  readonly #nearby: SpatialEnemy[] = [];
  readonly #canSeePlayer?: EnemySystemOptions['canSeePlayer'];
  readonly #launched?: EnemySystemOptions['launched'];
  readonly #immovables?: EnemySystemOptions['immovables'];
  #nextId = 1;
  #reservedCount = 0;
  // Keep the witness set independent of the live actors. Only confirmed deaths
  // and accepted removals release an ID, so a missing actor remains observable
  // without retaining the entire history of a long survival run.
  readonly #unretiredIds = new Set<number>();
  #retiredCount = 0;
  #blockedRemovals = 0;
  #recoveredPositions = 0;
  #readyTimeMs=0;
  readonly #marineTrail:{x:number;y:number;time:number}[]=[];
  readonly #laneStalkers=new Map<number|undefined,number>();
  #feintsStarted=0;
  get feintsStarted(){return this.#feintsStarted;}
  #packFeintMs=1800;
  readonly #readySeed:number;
  #meleeStartGapMs=0;
  #meleeStrikeGapMs=0;
  #lateDifficulty=false;
  get #movement(){return this.#lateDifficulty?(this.#difficulty().lateMovement??1):1;}
  get #rest(){const d=this.#difficulty();return d.rest*(this.#lateDifficulty?(d.lateRest??1):1);}
  get #windups(){const d=this.#difficulty();return this.#lateDifficulty?(d.lateWindups??d.windups):d.windups;}
  #openingWindup=1;
  readonly #spitWindupMs:number;
  readonly #slick:EnemySystemOptions['slick'];
  readonly #slide=new Map<number,{x:number;y:number}>();
  #difficulty:()=>{rest:number;windups:number;lateRest?:number;lateWindups?:number;lateStagger?:number;lateMovement?:number}=()=>({rest:1,windups:2});
  #smallMeleeActive=0;
  #heavyMeleeActive=0;
  #solids:readonly {x:number;y:number;radius:number;health:number}[]=[];

  constructor(options: EnemySystemOptions = {}) {
    this.#powerBlocked=options.powerBlocked;
    this.#roomDepth=options.roomDepth;this.#drillsActive=options.drillsActive;
    this.#isCoverAdjacent=options.isCoverAdjacent;this.#collectHazards=options.collectHazards;
    this.#spitWindupMs=options.spitWindupMs??500;this.#slick=options.slick;
    if(options.difficulty)this.#difficulty=options.difficulty;
    this.#openingWindup=options.openingWindup??1;
    this.#lateDifficulty=options.lateDifficulty??false;
    this.#canCommit=options.canCommit;
    this.#crawlerBiteCap=options.crawlerBiteCap??Infinity;
    this.#crawlerWallQueue=options.crawlerWallQueue??true;
    this.#ordinaryIdleScale=options.ordinaryIdleScale??1;
    this.#readySeed=options.readySeed??0;
    this.#wardenOpeningAim=options.wardenOpeningAim;
    this.#chargeObstacle=options.chargeObstacle;
    this.#chargeObstacleAim=options.chargeObstacleAim;
    this.#canMove = options.canMove;
    this.#streaming = !!options.streaming;
    this.#canSeePlayer=options.canSeePlayer;this.#launched=options.launched;this.#immovables=options.immovables;
    this.#roomHealthMultiplier=options.roomHealthMultiplier??1;
    this.#roomSpeedMultiplier=options.roomSpeedMultiplier??1;
    this.#route = options.route;this.#canAttack=options.canAttack;this.#balance=options.balance??{health:1,damage:1,speed:1,eliteHealth:2,eliteDamage:2,specials:false};
  }

  get activeCount(): number {
    return this.#enemies.size;
  }

  get reservedCount(): number {
    return this.#reservedCount;
  }

  get snapshot(): EnemySystemSnapshot {
    return this.getSystemSnapshot();
  }

  #cachedSnapshot:EnemySystemSnapshot|null=null;
  getSystemSnapshot(): EnemySystemSnapshot {
    if(this.#cachedSnapshot)return this.#cachedSnapshot;
    const enemies: EnemySnapshot[] = [];
    for (const enemy of this.#enemies.values()) enemies.push(this.#snapshotEnemy(enemy));
    return this.#cachedSnapshot=Object.freeze({
      activeCount: this.activeCount,
      reservedCount: this.reservedCount,
      enemies: Object.freeze(enemies),
    });
  }

  getSnapshot(id: number): EnemySnapshot | null {
    if (!Number.isSafeInteger(id)) return null;
    const enemy = this.#enemies.get(id);
    return enemy ? this.#snapshotEnemy(enemy) : null;
  }

  canMoveTo(id:number,x:number,y:number):boolean {
    const enemy=this.#enemies.get(id);
    return !!enemy&&!enemy.arrivalSwing&&this.#movementAllowed(enemy,x,y);
  }

  /** Swept movement for mutation impulses, using the same collision policy as AI. */
  moveBy(id:number,dx:number,dy:number,cancelAttack=true):{blocked:boolean} {
    const enemy=this.#enemies.get(id);
    if(!enemy||enemy.pod||enemy.arrivalSwing)return {blocked:false};
    if(!Number.isFinite(dx)||!Number.isFinite(dy))return {blocked:true};
    this.#cachedSnapshot=null;
    const resist = knockbackResistance(enemy);
    dx*=resist;dy*=resist;
    if(cancelAttack&&(dx!==0||dy!==0)){
      this.#cancelMelee(enemy);
      if(enemy.elitePower && supportPower(enemy.elitePower.id))this.#finishPower(enemy);
    }
    const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/8));
    if(steps>128)return {blocked:true};
    for(let i=0;i<steps;i++){
      const x=enemy.x+dx/steps,y=enemy.y+dy/steps;
      if(!this.#movementAllowed(enemy,x,y)){if(cancelAttack)this.#cancelDisplacedWindup(enemy);return {blocked:true};}
      enemy.x=x;enemy.y=y;
    }
    if(cancelAttack)this.#cancelDisplacedWindup(enemy);
    return {blocked:false};
  }

  setSlow(id:number,multiplier:number):void {
    this.#cachedSnapshot=null;
    const enemy=this.#enemies.get(id);
    if(enemy&&!enemy.arrivalSwing&&Number.isFinite(multiplier)){enemy.slowMultiplier=Math.max(0,Math.min(1,multiplier));enemy.speed=enemy.pod?0:enemy.baseSpeed*enemy.slowMultiplier;enemy.decisionCooldownRemainingMs=0;if(enemy.speed===0){this.#finishPower(enemy);enemy.velocityX=enemy.velocityY=0;this.#cancelMelee(enemy);if(enemy.broodRemainingMs>0){enemy.broodRemainingMs=0;enemy.specialCooldownMs=4000;}}}
  }

  spawn(type: StandardEnemyId, x: number, y: number, elite = false,options:EnemySpawnOptions={}): SpawnResult {
    this.#cachedSnapshot=null;
    if (!isStandardEnemyId(type)) {
      return Object.freeze({ spawned: false, reason: 'invalid-type' });
    }
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      return Object.freeze({ spawned: false, reason: 'invalid-position' });
    }
    if (this.activeCount + this.reservedCount >= MAX_ACTIVE_ENEMIES) {
      return Object.freeze({ spawned: false, reason: 'capacity' });
    }

    const definition = ENEMIES[type];
    const {shape} = MELEE_ATTACKS[type];
    const fodder = options.fodder === true && swarms(type);
    if (fodder) elite = false;
    const multiplier = elite === true ? this.#balance.eliteHealth : 1;
    const maxHealth = fodder
      ? Math.round(definition.maxHealth * this.#balance.health * this.#roomHealthMultiplier * FODDER_HEALTH_SCALE * Math.min(options.healthScale ?? 1, FODDER_MAX_HEALTH_SCALE / FODDER_HEALTH_SCALE))
      : definition.maxHealth * multiplier * (this.#balance.health*this.#roomHealthMultiplier) * (options.healthScale??1);
    const armorRatio = type === 'bastion' ? .58 : type === 'mauler' ? .31 : type === 'ram' ? .36 : BRUTE_ARMOR_RATIO;
    const maxArmor = plated(type) ? maxHealth * armorRatio : 0;
    const clampedX = this.#coordinate(x, WORLD_WIDTH);
    const clampedY = this.#coordinate(y, WORLD_HEIGHT);
    const availableReservations =
      MAX_ACTIVE_ENEMIES - (this.activeCount + this.reservedCount + 1);
    const reservedChildren =
      type === 'carrier' ? Math.min(CARRIER_CHILD_CAP, availableReservations) : 0;
    const rig = broodRig(type);
    const inherent = SPECIES_POWER[type];
    const power = inherent?.id ?? (elite && options.empowered && rig !== 'crawler' && !isBroodSpecies(type)
      ? FAMILY_POWER[rig] : undefined);
    const state: EnemyState = {
      elitePower: power && !options.pod && (!options.closeIngress || inherent) && !options.lesson
        ? readyPower(power, {x:clampedX, y:clampedY}, options.closeIngress && !supportsAlly(type) ? 1750 : undefined) : undefined,
      lessonDamageScale:options.lessonDamageScale,recoveryFloorMs:options.recoveryFloorMs,broodDestination:options.broodDestination,openingVolley:type==='spitter'?options.openingVolley:undefined,role:options.role,priority:options.priority??false,controlResistant:options.controlResistant??false,beat:options.beat,lesson:options.lesson,pod:options.pod??false,podRemainingMs:options.pod?options.hatchMs??2400:0,podDurationMs:options.pod?options.hatchMs??2400:0,podWarned:false,stunRemainingMs:0,broodRemainingMs:0,broodDamage:0,slowMultiplier:1,chargeHit:false,repositionRemainingMs:0,repositionX:clampedX,repositionY:clampedY,
      id: this.#nextId++,
      type,
      elite: elite === true,
      x: clampedX,
      y: clampedY,
      velocityX: 0,
      velocityY: 0,
      knockbackVx: 0,
      knockbackVy: 0,
      knockbackCancelAttack: false,
      moveVx: 0,
      moveVy: 0,
      hitSlowRemainingMs: 0,
      hitSlowMultiplier: 1,
      staggerAccum: 0,
      staggerDecayCooldownMs: 0,
      staggerCooldownMs: 0,
      targetX: clampedX,
      targetY: clampedY,
      health: maxHealth,
      maxHealth,
      armor: maxArmor,
      maxArmor,
      radius: enemyBodyRadius(type, elite),
      speed: definition.speed*this.#balance.speed*this.#roomSpeedMultiplier,baseSpeed:definition.speed*this.#balance.speed*this.#roomSpeedMultiplier,
      windupMs:0,windupDurationMs:0,pendingAttack:null,lockX:0,lockY:0,specialCooldownMs:type==='brute'&&elite===true?(this.#balance.chargeInitialCooldownMs??1500):1500,chargeMs:0,
      meleePhase:'approach',meleeProgress:0,meleeAngle:0,meleeFacingLocked:false,meleeShape:shape,meleeOriginX:clampedX,meleeOriginY:clampedY,meleeRemainingMs:0,meleeDurationMs:0,
      contactDamage: definition.contactDamage * (elite?this.#balance.eliteDamage:1)*this.#balance.damage*(fodder?FODDER_DAMAGE_SCALE:1),
      creditReward: fodder ? Math.max(1, Math.round(definition.creditReward * FODDER_CREDIT_SCALE)) : Math.round(definition.creditReward * multiplier),
      dropChance: definition.dropChance * (fodder ? FODDER_DROP_SCALE : 1),
      fodder: fodder ? true : undefined,
      contactCooldownRemainingMs: 0,
      rangedCooldownRemainingMs: 0,
      decisionIntervalMs: NEAR_DECISION_INTERVAL_MS,
      decisionCooldownRemainingMs: 0,
      decisionVersion: 0,
      camouflageState: type === 'stalker' ? 'camouflaged' : 'none',
      attackDistance: 0,
      camouflageRemainingMs: type === 'stalker' ? STALKER_CAMOUFLAGED_MS : 0,
      alpha: type === 'stalker' ? CAMOUFLAGED_ALPHA : 1,
      reservedChildren,
    };

    // Give Lance first refusal after ingress, even under late-room rest scaling.
    if(state.elitePower?.id==='lance')
      state.rangedCooldownRemainingMs=(state.elitePower.remainingMs+150)/(this.#rest*this.#ordinaryIdleScale);
    if(options.lesson==='crawler'){state.speed*=.55;state.baseSpeed=state.speed;}
    if(options.pod){state.health=state.maxHealth=30*this.#roomHealthMultiplier;state.speed=0;state.alpha=1;}
    this.#enemies.set(state.id, state);
    this.#unretiredIds.add(state.id);
    const spatialEnemy: SpatialEnemy = {
      id: String(state.id),
      x: state.x,
      y: state.y,
      radius: state.radius,
      enemy: state,launched:false,movable:false,correctionX:0,correctionY:0,contacts:0,
    };
    this.#spatialEnemies.push(spatialEnemy);
    this.#spatialHash.insert(spatialEnemy);
    this.#reservedCount += reservedChildren;
    return Object.freeze({ spawned: true, enemy: this.#snapshotEnemy(state) });
  }

  promote(id:number,kind:'warden'|'matron'){
    this.#cachedSnapshot=null;
   const e=this.#enemies.get(id);if(!e)return;
   this.#finishPower(e);e.elitePower=undefined;
   // Promotion keeps the authored Warden opening after an ordinary elite received a longer initial delay.
   if(kind==='warden'&&this.#wardenOpeningAim){e.firstWardenCharge=true;e.specialCooldownMs=0;}
   else if(kind==='warden'&&e.type==='brute'&&e.elite&&this.#balance.chargeInitialCooldownMs!==undefined)e.specialCooldownMs=1500;
   if(kind==='matron'){this.#reservedCount-=e.reservedChildren;e.reservedChildren=0;}
   // I13 boss body tier: native contact and ordinary strike geometry match the authored rank.
   e.radius=guardianRadius(kind,e.radius);e.meleeShape=guardianMeleeShape(kind,MELEE_ATTACKS[e.type].shape);e.controlResistant=true;e.priority=true;e.champion=kind;e.health=e.maxHealth=(kind==='warden'?760:1150)*(this.#balance.championHealth??1)*this.#roomHealthMultiplier;e.armor=e.maxArmor=kind==='warden'?120:0;e.speed=e.baseSpeed=kind==='warden'?88:76;e.contactDamage=(kind==='warden'?28:24)*(this.#balance.championDamage??1);e.creditReward=kind==='warden'?100:150;
  }

  update(deltaMs: number, player: EnemyPlayerState): readonly EnemyEvent[] {
    this.#cachedSnapshot=null;
    if (!this.#validDelta(deltaMs) || !this.#validPlayer(player)) {
      return Object.freeze([]);
    }

    const timerDelta = Math.min(deltaMs, MAX_TIMER_DELTA_MS);
    const movementDelta = Math.min(deltaMs, MAX_MOVEMENT_DELTA_MS);
    const events: EnemyEvent[] = [];
    if(this.#breaks.length)events.push(...this.#breaks.splice(0));
    this.#readyTimeMs+=timerDelta;
    const trail=this.#marineTrail;
    if(!trail.length||this.#readyTimeMs-trail[trail.length-1].time>=50)
      trail.push({x:player.x,y:player.y,time:this.#readyTimeMs});
    while(trail.length>1&&trail[1].time<=this.#readyTimeMs-1000)trail.shift();
    this.#packFeintMs=Math.max(0,this.#packFeintMs-timerDelta);
    this.#meleeStartGapMs=Math.max(0,this.#meleeStartGapMs-timerDelta);
    this.#rangedStartGapMs=Math.max(0,this.#rangedStartGapMs-timerDelta);
    this.#hazardCount=this.#collectHazards?this.#collectHazards(this.#hazards):0;
    this.#meleeStrikeGapMs=Math.max(0,this.#meleeStrikeGapMs-timerDelta);

    const combatants = this.#combatants;
    combatants.length = 0;
    for (const {enemy} of this.#spatialEnemies) if (!enemy.withdrawing) combatants.push(enemy);
    this.#solids=this.#immovables?.()??[];
    this.#engagement.update(combatants,player,(e,x,y)=>this.#movementAllowed(e,x,y,x,y),(x,y)=>{const first=combatants[0];return !first||this.#movementAllowed(first,x,y,player.x,player.y,player.radius??16);},Math.min(SWARM_BERTH_CAPACITY,Math.max(3,this.#windups+2)));

    this.#windupPrefix=Infinity;
    for (const enemy of this.#enemies.values()) if (enemy.withdrawing && enemy.meleePhase==='windup')
      this.#windupPrefix=Math.min(this.#windupPrefix,enemy.meleeRemainingMs);
    this.#windupSuffix[combatants.length]=Infinity;
    for(let i=combatants.length-1;i>=0;i--)this.#windupSuffix[i]=Math.min(this.#windupSuffix[i+1],combatants[i].meleePhase==='windup'?combatants[i].meleeRemainingMs:Infinity);
    for (let i=0;i<combatants.length;i++) {
      if(i>0){const previous=combatants[i-1];if(previous.meleePhase==='windup')this.#windupPrefix=Math.min(this.#windupPrefix,previous.meleeRemainingMs);}
      this.#windupIndex=i;
      const enemy=combatants[i];
      if(enemy.pod){
        if(!enemy.podWarned){enemy.podWarned=true;events.push(freezeEvent({type:'attack-warning',elite:enemy.elite,enemyId:enemy.id,enemyType:'crawler',x:enemy.x,y:enemy.y,targetX:enemy.x,targetY:enemy.y,durationMs:enemy.podRemainingMs}));}
        enemy.podRemainingMs=Math.max(0,enemy.podRemainingMs-timerDelta);
        if(enemy.podRemainingMs===0){enemy.pod=false;enemy.speed=enemy.baseSpeed*enemy.slowMultiplier;enemy.health=enemy.maxHealth=ENEMIES.crawler.maxHealth*(this.#balance.health*this.#roomHealthMultiplier);enemy.contactCooldownRemainingMs=450;}
        continue;
      }
      if (enemy.type === 'bastion' && enemy.stunRemainingMs <= 0 && enemy.speed > 0) {
        const aim = Math.atan2(player.y-enemy.y, player.x-enemy.x);
        enemy.guardAngle = facingAngle(enemy.guardAngle, enemy.meleePhase === 'approach' ? aim : enemy.meleeAngle, timerDelta);
      }
      enemy.repositionRemainingMs=Math.max(0,enemy.repositionRemainingMs-timerDelta);
      enemy.stunRemainingMs=Math.max(0,enemy.stunRemainingMs-timerDelta);
      if(!enemy.stunRemainingMs)enemy.wallStunAngle=undefined;
      if(enemy.hitSlowRemainingMs>0){
        enemy.hitSlowRemainingMs=Math.max(0,enemy.hitSlowRemainingMs-timerDelta);
        if(enemy.hitSlowRemainingMs===0)enemy.hitSlowMultiplier=1;
      }
      if(enemy.staggerCooldownMs>0)enemy.staggerCooldownMs=Math.max(0,enemy.staggerCooldownMs-timerDelta);
      if(enemy.staggerDecayCooldownMs>0){
        enemy.staggerDecayCooldownMs=Math.max(0,enemy.staggerDecayCooldownMs-timerDelta);
      }else if(enemy.staggerAccum>0){
        const threshold=enemyMassProfile(enemy.type,{elite:enemy.elite,champion:enemy.champion,fodder:enemy.fodder}).staggerThreshold;
        enemy.staggerAccum=Math.max(0,enemy.staggerAccum-threshold*POISE_STAGGER_DECAY_RATE*(timerDelta/1_000));
      }
      if(enemy.recoveryFloorMs&&enemy.meleePhase==='recovery'&&(enemy.speed===0||enemy.stunRemainingMs>0)){
        this.#advanceMelee(enemy,player,timerDelta,events);
        continue;
      }
      if(enemy.stunRemainingMs>0){enemy.velocityX=enemy.velocityY=enemy.moveVx=enemy.moveVy=0;continue;}
      if(enemy.champion==='matron'&&enemy.speed>0&&!this.#launched?.(enemy.id)){
        enemy.specialCooldownMs=Math.max(0,enemy.specialCooldownMs-timerDelta/this.#rest);
        if(enemy.broodRemainingMs>0){enemy.broodRemainingMs=Math.max(0,enemy.broodRemainingMs-timerDelta);if(enemy.broodRemainingMs===0){const hatchDistance=(BOSS_BODIES.matron.hatchRingMin+BOSS_BODIES.matron.hatchRingMax)/2;for(const side of [-1,1])events.push(freezeEvent({type:'spawn-request',sourceEnemyId:enemy.id,enemyType:'crawler',x:enemy.x+Math.cos(enemy.id*2.399+ (side<0?0:Math.PI))*hatchDistance,y:enemy.y+Math.sin(enemy.id*2.399+(side<0?0:Math.PI))*hatchDistance,elite:false,requestIndex:side<0?0:1,pod:true,hatchMs:2400,beat:enemy.beat}));enemy.specialCooldownMs=6000;}}
        else if(enemy.specialCooldownMs===0&&this.activeCount+this.reservedCount<MAX_ACTIVE_ENEMIES-2&&Math.hypot(player.x-enemy.x,player.y-enemy.y)<=340&&Math.abs(player.y-enemy.y)<=165){enemy.broodRemainingMs=1000;enemy.broodDamage=0;enemy.velocityX=enemy.velocityY=0;events.push(freezeEvent({type:'attack-warning',elite:enemy.elite,enemyId:enemy.id,enemyType:'carrier',x:enemy.x,y:enemy.y,targetX:enemy.x,targetY:enemy.y,durationMs:1000}));}
      }
      if(enemy.speed===0||this.#launched?.(enemy.id))this.#cancelMelee(enemy);
      if(enemy.meleePhase!=='approach'&&!enemy.attackSlot&&!enemy.arrivalSwing)this.#cancelMelee(enemy);

      // Control overlaps owed melee rest on the hostile clock; it does not add
      // another grace period after thaw. Legacy clocks remain suspended below.
      if(enemy.meleePhase==='approach')enemy.contactCooldownRemainingMs=Math.max(0,enemy.contactCooldownRemainingMs-timerDelta);
      if(enemy.speed===0||enemy.stunRemainingMs>0||enemy.pod||enemy.broodRemainingMs>0)continue;
      enemy.rangedCooldownRemainingMs = Math.max(
        0,
        enemy.rangedCooldownRemainingMs - timerDelta/this.#rest/(enemy.champion?1:this.#ordinaryIdleScale),
      );
      enemy.decisionCooldownRemainingMs = Math.max(
        0,
        enemy.decisionCooldownRemainingMs - timerDelta,
      );
      if(enemy.champion!=='matron')enemy.specialCooldownMs=Math.max(0,enemy.specialCooldownMs-timerDelta/this.#rest);if(enemy.champion!=='warden')enemy.chargeMs=Math.max(0,enemy.chargeMs-timerDelta);
      if(enemy.windupMs>0){enemy.windupMs=Math.max(0,enemy.windupMs-timerDelta);if(enemy.windupMs===0){
       if(enemy.pendingAttack==='spit' && shoots(enemy.type)){
         events.push(freezeEvent({type:'hazard-attack',elite:enemy.elite,enemyId:enemy.id,enemyType:enemy.type,
           damage:enemy.contactDamage,sourceX:enemy.x,sourceY:enemy.y,
           targetX:enemy.lockX,targetY:enemy.lockY,spread:enemy.openingSpitSpread}));
         enemy.openingSpitSpread=undefined;
         this.#beginReposition(enemy,player);
       }
       if(enemy.pendingAttack==='charge')enemy.chargeMs=ENEMY_ATTACK_SHAPES.chargeDurationMs;enemy.pendingAttack=null;enemy.decisionCooldownRemainingMs=0;
      }}
      this.#advanceCamouflage(enemy, timerDelta);
      this.#advanceMelee(enemy,player,timerDelta,events);
    }

    // A Blister spends itself on the warned pulse, even on a miss. Retire
    // after advancing the ordered windups, before building this tick's jobs.
    for(let i=combatants.length-1;i>=0;i--){
      const enemy=combatants[i];
      if(enemy.type==='blister' && enemy.health===0){
        this.#die(enemy,events);
        combatants.splice(i,1);
      }
    }
    for(const enemy of combatants)if(enemy.elitePower)this.#advancePower(enemy,player,timerDelta,events);
    this.#blackboard.update(combatants,player,this.#marineTrail,this.#readyTimeMs);
    this.#rebuildSpatialHash();
    this.#smallMeleeActive=this.#heavyMeleeActive=0;
    for(const enemy of combatants)if(enemy.meleePhase==='windup'||enemy.meleePhase==='strike'){
      if(MELEE_ATTACKS[enemy.type].heavy)this.#heavyMeleeActive++;else this.#smallMeleeActive++;
    }
    for (const enemy of combatants) {
      if(enemy.speed===0||enemy.stunRemainingMs>0||enemy.pod||enemy.broodRemainingMs>0)continue;
      if(enemy.elitePower&&enemy.elitePower.phase!=='ready'&&!enemy.chargeMs)continue;
      if (enemy.decisionCooldownRemainingMs === 0) {
        this.#decide(enemy, player);
      }
    }

    for(const enemy of combatants){
      enemy.feintMs=Math.max(0,(enemy.feintMs??0)-timerDelta);
      const ready=enemy.readyBehaviour;
      if(!ready||enemy.speed===0||enemy.stunRemainingMs>0||enemy.meleePhase!=='approach'||enemy.windupMs>0){
        enemy.feintMs=enemy.braceMs=0;
        continue;
      }
      const distance=Math.hypot(player.x-enemy.x,player.y-enemy.y);
      const reach=MELEE_ATTACKS[enemy.type].engageRange+(player.radius??DEFAULT_PLAYER_RADIUS);
      if(!this.#packFeintMs&&!ranged(enemy.type)&&distance<reach+22){
        enemy.feintMs=250;
        this.#feintsStarted++;
        this.#packFeintMs=3600;
      }
      if(!plated(enemy.type))continue;
      const inReach=distance<reach&&Math.hypot(player.vx??0,player.vy??0)<5&&distance>0;
      enemy.braceMs=inReach?(enemy.braceMs??0)+timerDelta:0;
      if(enemy.braceMs>=1100){
        enemy.braceMs=0;
        const shove=normalized(player.x-enemy.x,player.y-enemy.y);
        const distanceToMove=player.radius??DEFAULT_PLAYER_RADIUS;
        events.push(freezeEvent({type:'ready-shove',x:shove.x*distanceToMove,y:shove.y*distanceToMove}));
      }
    }

    const striker=combatants.find(enemy=>swarms(enemy.type)&&
      (enemy.meleePhase==='windup'||enemy.meleePhase==='strike'));
    if(striker){
      const strikeSide=striker.meleeAngle+Math.PI;
      for(const enemy of combatants){
        if(!swarms(enemy.type)||enemy.meleePhase!=='approach'||enemy.pod||
          enemy.stunRemainingMs>0||enemy.speed===0||this.#launched?.(enemy.id))continue;
        const dx=enemy.x-player.x,dy=enemy.y-player.y;
        const radius=Math.hypot(dx,dy);
        if(radius<1||radius>96)continue;
        const bearing=Math.atan2(dy,dx);
        const offset=Math.atan2(Math.sin(bearing-strikeSide),Math.cos(bearing-strikeSide));
        if(Math.abs(offset)*radius>=28.8)continue;
        const side=Math.abs(offset)<.05?(enemy.id%2?1:-1):Math.sign(offset);
        const speed=enemy.speed*this.#movement;
        const bootWidth=10;
        const probe=this.#crawlerWallQueue?bootWidth:speed*movementDelta/1000;
        const clearSide=[side,-side].find(turn=>
          this.#movementAllowed(enemy,enemy.x-dy/radius*probe*turn,enemy.y+dx/radius*probe*turn));
        if(clearSide!==undefined){
          enemy.velocityX=-dy/radius*speed*clearSide;
          enemy.velocityY=dx/radius*speed*clearSide;
        }else if(this.#crawlerWallQueue){
          // A queue jammed against solid geometry gives ground while the striker owns the lane.
          const step=Math.min(bootWidth,speed*movementDelta/1000);
          const retreat=this.#movementAllowed(enemy,enemy.x+dx/radius*step,enemy.y+dy/radius*step);
          enemy.velocityX=retreat?dx/radius*speed:0;
          enemy.velocityY=retreat?dy/radius*speed:0;
        }
      }
    }

    this.#rebuildSpatialHash();
    for (const enemy of combatants) {
      if (!enemy.pod && (enemy.knockbackVx !== 0 || enemy.knockbackVy !== 0) && !this.#launched?.(enemy.id)) {
        this.#advanceKnockback(enemy, movementDelta);
      }
      if(enemy.speed===0||enemy.stunRemainingMs>0||enemy.pod||enemy.broodRemainingMs>0)continue;
      if(enemy.elitePower&&enemy.elitePower.phase!=='ready'&&!enemy.chargeMs)continue;
      enemy.stepStartX=enemy.x;enemy.stepStartY=enemy.y;
      enemy.yieldMs=Math.max(0,(enemy.yieldMs??0)-movementDelta);
      if(!this.#launched?.(enemy.id)){this.#holdReadyContact(enemy,player);this.#integrate(enemy,movementDelta,player,events);}
      if(enemy.champion==='warden'&&enemy.chargeMs>0){
        enemy.chargeMs=Math.max(0,enemy.chargeMs-movementDelta);
        if(enemy.chargeMs<1e-8)enemy.chargeMs=enemy.moveVx=enemy.moveVy=0;
      }
    }
    if(movementDelta>0){
      // I13: discover oversized boss neighbors once; ordinary-only queries retain their28-unit bound.
      let largestRadius=28;for(const enemy of this.#enemies.values())if(enemy.radius>largestRadius)largestRadius=enemy.radius;
      this.#resolveCrowd(largestRadius);this.#clearCongestion(movementDelta,largestRadius);
    }
    this.#sanitizePositions();
    const caster=this.#powerOwner;
    if(caster?.elitePower&&supportPower(caster.elitePower.id)&&!this.#linkedAlly(caster,this.#enemies.get(caster.elitePower.targetId!)))
      this.#finishPower(caster,events);
    for (const enemy of combatants) enemy.attackDistance=Math.hypot(enemy.x-player.x,enemy.y-player.y);
    this.#blackboard.refreshAttackCounts(combatants);
    const candidates=combatants.sort(nearestFirst);
    for(const enemy of candidates){
      if(enemy.speed>0&&!enemy.pod&&enemy.stunRemainingMs===0&&enemy.broodRemainingMs===0)this.#collectAttacks(enemy, player, events);
    }

    const frozen = freezeEvents(events);
    this.#publish(frozen);
    return frozen;
  }

  applyDamage(
    id: number,
    amount: number,
    knockback?: Readonly<{ x: number; y: number }>,
    weaponHit=false,
    rigHit=false,
    boonOverlapDamage=1,
    weaponId?: WeaponId,
    shotFrom?: Readonly<Vector>,
  ): DamageResult {
    this.#cachedSnapshot=null;
    const enemy = Number.isSafeInteger(id) ? this.#enemies.get(id) : undefined;
    if (!enemy || (enemy.arrivalSwing&&!weaponHit&&!rigHit) || !Number.isFinite(amount) || amount <= 0) {
      return this.#damageResult(false, 0, 0, false, { x: 0, y: 0 }, []);
    }

    // Only the forward, intact shell stops a direct shot. Environmental
    // damage and abilities have no incoming weapon ray to intercept.
    const shellGuard = enemy.type==='bastion' && weaponHit && shotFrom && guarded(enemy,shotFrom) ? true : undefined;
    if (shellGuard) amount *= .42;
    const owner=this.#powerOwner;
    const link=owner?.elitePower;
    if(owner&&link?.id==='link'&&link.targetId===id){
      if(!this.#linkedAlly(owner,enemy))this.#finishPower(owner);
      else if(link.phase==='active')amount*=owner.type==='weaver'?.55:.75;
    }
    // Each enemy takes the peak plus a fraction of all other hits in the
    // window. Only discount the overlap so a small hit cannot waste a blast.
    if (boonOverlapDamage < 1) {
      const window = enemy.boonWindow ??= { untilMs: 0, peak: 0 };
      if (this.#readyTimeMs >= window.untilMs) {
        window.untilMs = this.#readyTimeMs + BOON_WINDOW_MS;
        window.peak = 0;
      }
      const overlap = Math.min(amount, window.peak);
      window.peak = Math.max(amount, window.peak);
      amount -= overlap * (1 - boonOverlapDamage);
    }
    const absorbedByArmor = Math.min(enemy.armor, amount);
    enemy.armor -= absorbedByArmor;
    const healthDamage = Math.min(enemy.health, amount - absorbedByArmor);
    if(enemy.arrivalSwing){
      const banked=Math.min(healthDamage,enemy.health-(enemy.arrivalDamage??0));
      enemy.arrivalDamage=(enemy.arrivalDamage??0)+banked;
      const events:EnemyEvent[]=banked>0?[freezeEvent({type:'arrival-wound',enemyId:id,enemyType:enemy.type,x:enemy.x,y:enemy.y,damage:banked})]:[];
      return this.#damageResult(true,absorbedByArmor,0,false,{x:0,y:0},events);
    }
    enemy.health -= healthDamage;
    if(enemy.broodRemainingMs>0){enemy.broodDamage+=healthDamage+absorbedByArmor;if(enemy.broodDamage>=20){enemy.broodRemainingMs=0;enemy.specialCooldownMs=4000;}}
    const died = enemy.health === 0;
    const punishableRecovery=weaponHit&&!enemy.champion&&enemy.meleePhase==='recovery'&&
      (!swarms(enemy.type)&&!ranged(enemy.type));
    // Weapon knockback can move the body without cancelling its punish window.
    // A planted shield takes the recoil until it breaks. Flanking fire,
    // a heavy enough stagger, freezing and launches can still stop the blow.
    const braced = shellGuard && enemy.armor>0;
    const appliedKnockback=died||braced ? Object.freeze({x:0,y:0})
      :this.#applyKnockback(enemy,knockback,!punishableRecovery);
    const events:EnemyEvent[]=[];
    // Debuff ticks alone cannot keep an entire support caste silenced.
    // A direct round, an ability hit, control or the ally's death interrupts.
    const disrupt = link && supportPower(link.id) &&
      (enemy.type==='carrier' || weaponHit || rigHit || amount>=18);
    if(owner && (owner===enemy && (died||disrupt) || died && link?.targetId===id))
      this.#finishPower(owner,events);
    if(!died&&punishableRecovery&&!enemy.recoveryPunished){
      enemy.recoveryPunished=true;
      enemy.meleeRemainingMs+=350;
      enemy.meleeDurationMs+=350;
      events.push(freezeEvent({type:'recovery-stagger',enemyId:enemy.id,x:enemy.x,y:enemy.y}));
    }
    if(!died&&weaponHit&&!enemy.pod){
      const profile=enemyMassProfile(enemy.type,{elite:enemy.elite,champion:enemy.champion,fodder:enemy.fodder});
      const caliber=weaponId?WEAPON_HIT_SLOW_CALIBER[weaponId]:1.0;
      const committed=Boolean(enemy.chargeMs>0||enemy.meleePhase==='strike'||(enemy.champion&&enemy.meleePhase==='windup'));
      const slowAmount=(1-profile.hitSlow)*caliber*(committed?0.35:1);
      const mult=clamp(1-slowAmount,0.2,1);
      const slowMs=profile.hitSlowMs*(committed?0.5:1);
      if(enemy.hitSlowRemainingMs<=0||mult<enemy.hitSlowMultiplier)enemy.hitSlowMultiplier=mult;
      enemy.hitSlowRemainingMs=Math.max(enemy.hitSlowRemainingMs,slowMs);
      if(knockback){
        const kMag=Math.hypot(knockback.x,knockback.y);
        if(kMag>0&&Number.isFinite(kMag)){
          const dirX=knockback.x/kMag,dirY=knockback.y/kMag;
          const opposing=-(enemy.moveVx*dirX+enemy.moveVy*dirY);
          if(opposing>0){
            const damp=clamp((1-profile.hitSlow)*caliber*(committed?0.3:0.85),0,0.85);
            enemy.moveVx+=dirX*opposing*damp;
            enemy.moveVy+=dirY*opposing*damp;
          }
        }
      }
      const staggerGain=(healthDamage+absorbedByArmor)*(weaponId==='shotgun'?1.15:weaponId==='rocket'?1.8:1.0)*(committed?0.5:1.0);
      enemy.staggerAccum+=staggerGain;
      enemy.staggerDecayCooldownMs=POISE_STAGGER_DECAY_DELAY_MS;
      if(!punishableRecovery&&enemy.staggerCooldownMs<=0&&enemy.stunRemainingMs<=0&&enemy.staggerAccum>=profile.staggerThreshold&&!(enemy.champion==='warden'&&enemy.chargeMs>0)){
        const staggerMs=enemy.champion?260:plated(enemy.type)?300:broodRig(enemy.type)==='carrier'?320:380;
        enemy.staggerAccum=0;
        enemy.staggerCooldownMs=enemy.champion?2600:enemy.elite?1800:1200;
        this.stagger(enemy.id,staggerMs);
        events.push(freezeEvent({type:'recovery-stagger',enemyId:enemy.id,x:enemy.x,y:enemy.y}));
      }
    }

    if (died) this.#die(enemy,events,knockback);

    const result = this.#damageResult(
      true,
      absorbedByArmor,
      healthDamage,
      died,
      appliedKnockback,
      events,
      shellGuard,
      died ? Math.max(0,amount-absorbedByArmor-healthDamage) : 0,
    );
    this.#publish(result.events);
    return result;
  }

  #die(enemy:EnemyState,events:EnemyEvent[],knockback?:Readonly<Vector>):void {
    if(this.#powerOwner?.elitePower?.targetId===enemy.id)this.#finishPower(this.#powerOwner,events);
    this.#finishPower(enemy,events);
    events.push(
      freezeEvent({
        type: 'death',...(enemy.fodder?{fodder:true as const}:{}),guardian:enemy.champion,pod:enemy.pod,priority:enemy.priority,beat:enemy.beat,
        enemyId: enemy.id,
        enemyType: enemy.type,
        elite: enemy.elite,
        x: enemy.x,
        y: enemy.y,
        reward: enemy.creditReward,
        dropChance: enemy.dropChance,
        impulse: { x: Number.isFinite(knockback?.x) ? knockback!.x * 12 : 0, y: Number.isFinite(knockback?.y) ? knockback!.y * 12 : 0 },
      }),
    );
    if (enemy.type === 'carrier') {
      for (let index = 0; index < enemy.reservedChildren; index += 1) {
        const angle = (index * Math.PI * 2) / Math.max(1, enemy.reservedChildren);
        events.push(
          freezeEvent({
            type: 'spawn-request',
            sourceEnemyId: enemy.id,
            enemyType: 'crawler',
            x: this.#coordinate(enemy.x + Math.cos(angle) * enemy.radius, WORLD_WIDTH),
            y: this.#coordinate(enemy.y + Math.sin(angle) * enemy.radius, WORLD_HEIGHT),
            elite: false,
            requestIndex: index,
            beat: enemy.beat,
          }),
        );
      }
    }
    this.#retire(enemy);
  }

  /** Replenish wounds first, then store excess in the crop. Scale the cap
   * from this individual's spawn health, including rank and room modifiers. */
  feedLeech(id:number,healthLost:number):number {
    const leech=this.#enemies.get(id);
    if(!leech||leech.type!=='leech'||!Number.isFinite(healthLost)||healthLost<=0)return 0;
    const base=leech.unfedHealth??=leech.maxHealth;
    const gain=Math.min(healthLost*2,base*(1+LEECH_RESERVE)-leech.health);
    if(gain>0){
      leech.health+=gain;
      leech.maxHealth=Math.max(leech.maxHealth,leech.health);
      this.#cachedSnapshot=null;
    }
    return gain;
  }

  #coordinate(value: number, limit: number, inset = 0) {
    return this.#streaming ? value : clamp(value, inset, limit - inset);
  }

  /** Move an off-deck pursuer to a clear approach. Keep its identity, health,
   * reservations, effects and cooldowns. An old telegraph cannot follow it. */
  rejoin(id: number, point: {x:number; y:number}) {
    const enemy = this.#enemies.get(id);
    if (!this.#streaming || !enemy || !this.#validPlayer(point)) return;
    if(this.#powerOwner?.elitePower?.targetId===id)this.#finishPower(this.#powerOwner);
    this.#finishPower(enemy);
    enemy.followUpUntil=enemy.guardAngle=undefined;
    enemy.prevSteerSlot=undefined;
    this.#cancelMelee(enemy);
    enemy.x = enemy.targetX = enemy.stepStartX = point.x;
    enemy.y = enemy.targetY = enemy.stepStartY = point.y;
    enemy.velocityX = enemy.velocityY = enemy.decisionCooldownRemainingMs = 0;
    enemy.knockbackVx = enemy.knockbackVy = 0;
    enemy.knockbackCancelAttack = false;
    enemy.moveVx = enemy.moveVy = 0;
    enemy.hitSlowRemainingMs = 0;
    enemy.hitSlowMultiplier = 1;
    enemy.staggerAccum = 0;
    enemy.staggerDecayCooldownMs = 0;
    enemy.staggerCooldownMs = 0;
    enemy.windupMs = enemy.chargeMs = enemy.broodRemainingMs = enemy.repositionRemainingMs = 0;
    enemy.pendingAttack = null;
    enemy.attackSlot = enemy.readyBehaviour = undefined;
    this.#stalkerCorners.delete(enemy);
    this.#cachedSnapshot = null;
  }

  beginRush(id:number,lockCombat=false):void {
    const enemy=this.#enemies.get(id);
    if(!enemy)return;
    if(lockCombat)enemy.withdrawalCancelled=true;
    if(!enemy.rushing){enemy.rushing=true;enemy.decisionCooldownRemainingMs=0;}
  }

  canWithdraw(id:number):boolean {
    const enemy=this.#enemies.get(id);
    return Boolean(enemy&&!enemy.arrivalSwing&&!enemy.withdrawalCancelled);
  }

  clearKnockback(id:number):void {
    const enemy=this.#enemies.get(id);
    if(!enemy)return;
    enemy.knockbackVx=0;
    enemy.knockbackVy=0;
    enemy.knockbackCancelAttack=false;
  }

  releaseStagger(id:number):void {
    const enemy=this.#enemies.get(id);
    if(!enemy)return;
    enemy.stunRemainingMs=0;
    enemy.decisionCooldownRemainingMs=0;
    this.#cachedSnapshot=null;
  }

  beginWithdrawal(id:number){
    const enemy=this.#enemies.get(id);
    if(!enemy||enemy.arrivalSwing||enemy.withdrawalCancelled)return false;
    enemy.prevSteerSlot=undefined;
    this.#finishPower(enemy);
    enemy.withdrawing=true;
    enemy.rushing=false;
    enemy.recoveryFloorMs=undefined;
    this.#cancelMelee(enemy);
    enemy.velocityX=enemy.velocityY=enemy.stunRemainingMs=0;
    enemy.knockbackVx=enemy.knockbackVy=0;
    enemy.knockbackCancelAttack=false;
    enemy.moveVx=enemy.moveVy=0;
    enemy.hitSlowRemainingMs=0;
    enemy.hitSlowMultiplier=1;
    enemy.staggerAccum=0;
    enemy.staggerDecayCooldownMs=0;
    enemy.staggerCooldownMs=0;
    enemy.windupMs=enemy.chargeMs=enemy.broodRemainingMs=0;
    enemy.pendingAttack=null;
    enemy.attackSlot=enemy.readyBehaviour=undefined;
    this.#cachedSnapshot=null;
    return true;
  }

  cancelWithdrawal(id:number):boolean {
    const enemy=this.#enemies.get(id);
    if(!enemy||!enemy.withdrawing)return false;
    enemy.withdrawing=undefined;
    enemy.withdrawalCancelled=true;
    enemy.decisionCooldownRemainingMs=0;
    this.#cachedSnapshot=null;
    return true;
  }

  stagger(id:number,durationMs:number):void {
    const enemy=this.#enemies.get(id);
    if(!enemy||enemy.arrivalSwing)return;
    this.#cachedSnapshot=null;
    this.#cancelMelee(enemy);
    enemy.prevSteerSlot=undefined;
    this.#finishPower(enemy);
    enemy.stunRemainingMs=Math.max(enemy.stunRemainingMs,durationMs);
    enemy.moveVx=enemy.moveVy=0;
    if(enemy.champion!=='warden')enemy.wallStunAngle=undefined;
    enemy.windupMs=enemy.chargeMs=enemy.broodRemainingMs=0;
    enemy.pendingAttack=null;
    enemy.openingSpitSpread=undefined;
  }

  stripArmor(id:number,amount:number):number {
    const enemy=this.#enemies.get(id);
    if(!enemy||!Number.isFinite(amount)||amount<=0||enemy.armor<=0)return 0;
    const stripped=Math.min(enemy.armor,amount);
    enemy.armor-=stripped;
    this.#cachedSnapshot=null;
    return stripped;
  }

  releaseChildReservation(id: number): void {
    const enemy = this.#enemies.get(id);
    if (!enemy?.reservedChildren) return;
    this.#reservedCount -= enemy.reservedChildren;
    enemy.reservedChildren = 0;
    this.#cachedSnapshot = null;
  }

  remove(id: number, reason: EnemyRemovalReason = 'fixture'): boolean {
    this.#cachedSnapshot=null;
    if (!Number.isSafeInteger(id)) return false;
    const enemy = this.#enemies.get(id);
    if (!enemy) return false;
    if (reason === 'breach-departure' && !enemy.withdrawing) {
      this.#blockedRemovals++;
      return false;
    }
    if (reason === 'brood-interrupted' && !enemy.pod) {
      this.#blockedRemovals++;
      return false;
    }
    this.#retire(enemy);
    return true;
  }

  #retire(enemy: EnemyState): void {
    const id = enemy.id;
    if(this.#powerOwner?.elitePower?.targetId===id)this.#finishPower(this.#powerOwner);
    this.#finishPower(enemy);
    this.#unretiredIds.delete(id);
    this.#retiredCount++;
    this.#reservedCount -= enemy.reservedChildren;
    this.#enemies.delete(id);
    this.#slide.delete(id);
    this.#removeSpatialEnemy(id);
  }

  get safeguardDiagnostics() {
    const unaccountedIds: number[] = [];
    for (const id of this.#unretiredIds) {
      if (!this.#enemies.has(id)) unaccountedIds.push(id);
    }
    return Object.freeze({
      spawned: this.#nextId - 1,
      active: this.#enemies.size,
      retired: this.#retiredCount,
      blockedRemovals: this.#blockedRemovals,
      recoveredPositions: this.#recoveredPositions,
      unaccountedIds: Object.freeze(unaccountedIds),
    });
  }

  #sanitizePositions(): void {
    for (const enemy of this.#enemies.values()) {
      if (!Number.isFinite(enemy.velocityX)) enemy.velocityX = 0;
      if (!Number.isFinite(enemy.velocityY)) enemy.velocityY = 0;
      if (!Number.isFinite(enemy.knockbackVx)) enemy.knockbackVx = 0;
      if (!Number.isFinite(enemy.knockbackVy)) enemy.knockbackVy = 0;
      if (!Number.isFinite(enemy.moveVx)) enemy.moveVx = 0;
      if (!Number.isFinite(enemy.moveVy)) enemy.moveVy = 0;
      if (Number.isFinite(enemy.x) && Number.isFinite(enemy.y)) continue;
      const fallbackX = Number.isFinite(enemy.stepStartX) ? enemy.stepStartX! : WORLD_WIDTH / 2;
      const fallbackY = Number.isFinite(enemy.stepStartY) ? enemy.stepStartY! : WORLD_HEIGHT / 2;
      enemy.x = this.#coordinate(fallbackX, WORLD_WIDTH, enemy.radius);
      enemy.y = this.#coordinate(fallbackY, WORLD_HEIGHT, enemy.radius);
      enemy.velocityX = enemy.velocityY = 0;
      this.#recoveredPositions++;
      this.#cachedSnapshot = null;
    }
  }

  reset(): void {
    this.#cachedSnapshot=null;
    this.#powerOwner=undefined;this.#nextPowerAt=0;this.#breaks.length=0;
    this.#enemies.clear();
    this.#spatialHash.clear();
    this.#spatialEnemies.length = 0;
    this.#slide.clear();
    this.#combatants.length=this.#hazards.length=this.#steerNeighbors.length=this.#windupSuffix.length=0;
    this.#hazardCount=this.#rangedStartGapMs=0;
    this.#steerSubject=this.#tacticalSubject=null;
    this.#windupPrefix=Infinity;this.#windupIndex=0;
    this.#goalScratch.x=this.#goalScratch.y=this.#aimScratch.x=this.#aimScratch.y=0;
    this.#readyRingScratch.x=this.#readyRingScratch.y=0;
    this.#tacticalPlayer=this.#goalScratch;
    this.#readyRadiiScratch.fill(0);
    this.#postScratch.goalX=this.#postScratch.goalY=this.#postScratch.routeX=this.#postScratch.routeY=0;
    this.#postScratch.hasRoute=false;this.#postResult.route=undefined;
    this.#postResult.goal.x=this.#postResult.goal.y=this.#postRoute.x=this.#postRoute.y=0;
    this.#steerCtx.goalDirX=this.#steerCtx.goalDirY=this.#steerCtx.goalDistance=this.#steerCtx.lateralBias=0;
    this.#steerCtx.playerX=this.#steerCtx.playerY=this.#steerCtx.playerAngle=0;
    this.#steerCtx.playerFiring=this.#steerCtx.drillsActive=false;
    this.#steerCtx.hazardCount=this.#steerCtx.neighborCount=0;
    this.#steerOut.dirX=this.#steerOut.dirY=0;this.#steerOut.slot=-1;
    this.#marineTrail.length=0;
    this.#blackboard.reset();
    this.#unretiredIds.clear();
    this.#retiredCount = 0;
    this.#blockedRemovals = 0;
    this.#recoveredPositions = 0;
    this.#reservedCount = 0;
    this.#nextId = 1;this.#readyTimeMs=0;this.#laneStalkers.clear();this.#feintsStarted=0;this.#packFeintMs=1800;this.#engagement.reset();this.#meleeStrikeGapMs=this.#meleeStartGapMs=this.#smallMeleeActive=this.#heavyMeleeActive=0;
  }

  subscribe(listener: (event: EnemyEvent) => void): () => void {
    this.#listeners.add(listener);
    let subscribed = true;
    return () => {
      if (!subscribed) return;
      subscribed = false;
      this.#listeners.delete(listener);
    };
  }

  #snapshotEnemy(enemy: EnemyState): EnemySnapshot {
    const meleeDamage=this.#meleeDamage(enemy);
    // Build the common shape in one allocation. Only the exceptional states
    // need extra fields, and snapshots stay immutable once published.
    const snapshot: {-readonly [K in keyof EnemySnapshot]: EnemySnapshot[K]} = {
      guardAngle:enemy.guardAngle,
      arrivalProtected:enemy.arrivalSwing,arrivalBanked:enemy.arrivalSwing?enemy.arrivalDamage:undefined,
      broodDestination:enemy.pod?enemy.broodDestination:undefined,role:enemy.role,priority:enemy.priority,
      controlResistant:enemy.controlResistant,beat:enemy.beat,pod:enemy.pod,podRemainingMs:enemy.podRemainingMs,
      stunRemainingMs:enemy.stunRemainingMs,broodRemainingMs:enemy.broodRemainingMs,lesson:enemy.lesson,
      wallStunAngle:enemy.stunRemainingMs>0?enemy.wallStunAngle:undefined,
      fodder: enemy.fodder,
      id: enemy.id,
      type: enemy.type,
      elite: enemy.elite,
      x: enemy.x,
      y: enemy.y,
      velocityX: enemy.velocityX,
      velocityY: enemy.velocityY,
      targetX: enemy.targetX,
      targetY: enemy.targetY,
      health: enemy.health,
      maxHealth: enemy.maxHealth,
      bloodFill: enemy.unfedHealth ? clamp((enemy.health-enemy.unfedHealth)/(enemy.unfedHealth*LEECH_RESERVE),0,1) : undefined,
      armor: enemy.armor,
      maxArmor: enemy.maxArmor,
      radius: enemy.radius,
      speed: enemy.speed*this.#movement,
      laneCutter:enemy.readyBehaviour==='pace'&&this.#laneStalkers.get(enemy.beat)===enemy.id,
      readyBehaviour:enemy.meleePhase==='approach'&&!enemy.windupMs&&enemy.speed>0&&enemy.stunRemainingMs===0?enemy.readyBehaviour:undefined,
      feintProgress:enemy.feintMs&&enemy.meleePhase==='approach'&&!enemy.windupMs?1-enemy.feintMs/250:undefined,
      exposedMs:enemy.elitePower?.phase==='recovery'?enemy.elitePower.remainingMs:
        enemy.meleePhase==='recovery'?enemy.meleeRemainingMs:0,
      meleeOrder:enemy.meleePhase==='windup'?this.#windupOrder(enemy):undefined,
      meleePhase:enemy.meleePhase,meleeProgress:enemy.meleeProgress,meleeAngle:enemy.meleeAngle,meleeFacingLocked:enemy.meleeFacingLocked,meleeShape:enemy.meleeShape,meleeOriginX:enemy.meleeOriginX,meleeOriginY:enemy.meleeOriginY,meleeRemainingMs:enemy.meleeRemainingMs,meleeDurationMs:enemy.meleeDurationMs,
      // Pods and brood windups expose podRemainingMs and broodRemainingMs directly without faking spit attacks.
      baseSpeed:enemy.baseSpeed,champion:enemy.champion,windupMs:enemy.windupMs,pendingAttack:enemy.pendingAttack,
      windupDurationMs:enemy.pendingAttack?enemy.windupDurationMs:0,
      lockX:enemy.lockX,lockY:enemy.lockY,specialCooldownMs:enemy.specialCooldownMs,chargeMs:enemy.chargeMs,
      contactDamage: enemy.contactDamage,
      meleeDamage,
      strongBite: !!enemy.fodder&&swarms(enemy.type)&&meleeDamage>=calculateMeleeDamage(enemy.type,false),
      creditReward: enemy.creditReward,
      dropChance: enemy.dropChance,
      contactCooldownRemainingMs: enemy.contactCooldownRemainingMs,
      rangedCooldownRemainingMs: enemy.rangedCooldownRemainingMs,
      decisionIntervalMs: enemy.decisionIntervalMs,
      decisionCooldownRemainingMs: enemy.decisionCooldownRemainingMs,
      decisionVersion: enemy.decisionVersion,
      camouflageState: enemy.camouflageState,
      camouflageRemainingMs: enemy.camouflageRemainingMs,
      alpha: enemy.alpha,
      reservedChildren: enemy.reservedChildren,
      attackSlot:enemy.attackSlot,engagement:enemy.engagement,
    };
    if (enemy.pod) {
      snapshot.podStage = enemy.podRemainingMs <= 500 ? 'opening' :
        enemy.podRemainingMs <= enemy.podDurationMs * .65 ? 'swelling' : 'sealed';
      snapshot.podProgress = enemy.podRemainingMs / enemy.podDurationMs;
    }
    if(enemy.elitePower)snapshot.elitePower=this.#powerSnapshot(enemy);
    if (enemy.pendingAttack === 'charge' && enemy.windupMs > 0) {
      snapshot.chargeWarningLength = chargeReach(enemy.type)*this.#movement;
    }
    return Object.freeze(snapshot);
  }

  #validDelta(deltaMs: number): boolean {
    return Number.isFinite(deltaMs) && deltaMs >= 0;
  }

  #validPlayer(player: EnemyPlayerState): boolean {
    return (
      player !== null &&
      typeof player === 'object' &&
      Number.isFinite(player.x) &&
      Number.isFinite(player.y) &&
      (player.radius === undefined ||
        (Number.isFinite(player.radius) && player.radius >= 0))
    );
  }

  #advanceCamouflage(enemy: EnemyState, deltaMs: number): void {
    if(enemy.lesson==='stalker'){enemy.camouflageState='revealed';enemy.alpha=1;return;}
    if (enemy.type !== 'stalker' || deltaMs === 0) return;
    if(enemy.meleePhase!=='approach'||enemy.elitePower&&enemy.elitePower.phase!=='ready'){
      enemy.wasMeleeRevealed=true;enemy.camouflageState='revealed';enemy.alpha=1;
      enemy.camouflageRemainingMs=Math.max(enemy.camouflageRemainingMs,240);return;
    }
    if(enemy.wasMeleeRevealed){
      enemy.wasMeleeRevealed=false;
      if(enemy.attackDistance>105){enemy.camouflageState='camouflaged';enemy.camouflageRemainingMs=STALKER_CAMOUFLAGED_MS;enemy.alpha=CAMOUFLAGED_ALPHA;return;}
    }
    let remainingDelta = deltaMs;
    while (remainingDelta >= enemy.camouflageRemainingMs) {
      remainingDelta -= enemy.camouflageRemainingMs;
      if (enemy.camouflageState === 'camouflaged') {
        enemy.camouflageState = 'revealed';
        enemy.camouflageRemainingMs = STALKER_REVEALED_MS;
        enemy.alpha = 1;
      } else {
        enemy.camouflageState = 'camouflaged';
        enemy.camouflageRemainingMs = STALKER_CAMOUFLAGED_MS;
        enemy.alpha = CAMOUFLAGED_ALPHA;
      }
    }
    enemy.camouflageRemainingMs -= remainingDelta;
  }

  #anyEarlierWindup(enemy:EnemyState){return Math.min(this.#windupPrefix,this.#windupSuffix[this.#windupIndex+1])<enemy.meleeRemainingMs;}
  #windupOrder(enemy:EnemyState){let n=1;for(const other of this.#enemies.values())if(other.meleePhase==='windup'&&(other.meleeRemainingMs<enemy.meleeRemainingMs||other.meleeRemainingMs===enemy.meleeRemainingMs&&other.id<enemy.id))n++;return n;}
  #permitsAttack(enemy:EnemyState,player:EnemyPlayerState,attack:'melee'|'ranged'|'charge',attempting=false){
    const power=this.#powerOwner?.elitePower;
    if(power&&!supportPower(power.id)&&(attack!=='melee'||power.phase==='active'||power.remainingMs<400))return false;
    if(attack==='ranged'){
      if(this.#blackboard.chargeWindupCount>0&&this.#blackboard.soleChargeWindupId!==enemy.id)return false;
      const limit=this.#canCommit?2:this.#enemies.size>=8?2:1;
      if(this.#blackboard.rangedWindupCount>=limit)return false;
    }
    if(attack==='charge'){
      if(this.#blackboard.chargeWindupCount>0&&this.#blackboard.soleChargeWindupId!==enemy.id)return false;
      if(this.#blackboard.rangedWindupCount>0&&this.#blackboard.soleRangedWindupId!==enemy.id)return false;
    }
    if(this.#canCommit?.(enemy,player,this.#enemies.values(),attack,attempting)!==false)return true;
    enemy.commitmentDeniedAt??=this.#readyTimeMs;
    return (attack==='melee'||attack==='ranged')&&this.#readyTimeMs-enemy.commitmentDeniedAt>=(attack==='ranged'?3500:3000);
  }

  #decide(enemy: EnemyState, player: EnemyPlayerState): void {
    if(enemy.speed===0||enemy.stunRemainingMs>0||enemy.pod||enemy.broodRemainingMs>0||enemy.windupMs>0||enemy.meleePhase!=='approach'){enemy.velocityX=enemy.velocityY=0;return;}
    if(enemy.chargeMs>0){
      const d=normalized(enemy.lockX,enemy.lockY), speed=chargeSpeed(enemy.type)*this.#movement;
      enemy.velocityX=d.x*speed;enemy.velocityY=d.y*speed;
      return;
    }
    const drillsActive=Boolean(this.#drillsActive?.());
    this.#tacticalSubject=enemy;this.#tacticalPlayer=player;
    enemy.readyBehaviour=undefined;
    const distanceToPlayer = Math.hypot(player.x - enemy.x, player.y - enemy.y);
    enemy.decisionIntervalMs =
      distanceToPlayer > FAR_DECISION_DISTANCE
        ? FAR_DECISION_INTERVAL_MS
        : NEAR_DECISION_INTERVAL_MS;
    enemy.decisionCooldownRemainingMs = enemy.decisionIntervalMs;
    enemy.decisionVersion += 1;

    let targetX = player.x;
    let targetY = player.y;

    if(enemy.rushing){
      this.#stalkerCorners.delete(enemy);
      const aim=this.#route?.(enemy,player)??player;
      this.#applySteering(enemy,player,aim.x,aim.y,enemy.speed*1.6,drillsActive);
      return;
    }

    // Neither endpoint moves until integration. Only proposed firing
    // positions need a separate line-of-sight query during this decision.
    const clear = this.#canAttack?.(enemy, player) !== false;
    // A companion in reach gives the two support species a real back line.
    // Peel off the attack lane while a patient is present. If the route is
    // blocked or the line collapses, fall back to normal pursuit and melee.
    if(!drillsActive && !enemy.lesson && distanceToPlayer>105 && distanceToPlayer<365 &&
       supportsAlly(enemy.type) && this.#flankCompanion(enemy,player))return;
    const standOff=holdingRange(enemy.type);
    if (ranged(enemy.type) && clear) {
      if (distanceToPlayer < standOff) {
        const direction = normalized(enemy.x - player.x, enemy.y - player.y);
        targetX = enemy.x + direction.x * standOff;
        targetY = enemy.y + direction.y * standOff;
      } else if (distanceToPlayer <= SPITTER_MAX_RANGE && Math.abs(player.y - enemy.y) <= RANGED_WINDUP_MAX_DY - 10) {
        targetX = enemy.x;
        targetY = enemy.y;
        if (enemy.rangedCooldownRemainingMs > 180 || enemy.type==='siren' && (enemy.elitePower?.remainingMs??0)>180) {
          const primary = ((Math.floor(this.#readyTimeMs / 1100) + enemy.id) % 2) ? 1 : -1;
          const holdRange = Math.max(standOff + 24, Math.min(SPITTER_MAX_RANGE - 24, distanceToPlayer));
          const baseBearing = Math.atan2(enemy.y - player.y, enemy.x - player.x);
          for (const angleOffset of [primary * .26, -primary * .26, primary * .52, -primary * .52]) {
            const holdBearing = baseBearing + angleOffset;
            const candidateX = player.x + Math.cos(holdBearing) * holdRange;
            const candidateY = player.y + Math.sin(holdBearing) * holdRange;
            if (Math.abs(player.y - candidateY) <= RANGED_WINDUP_MAX_DY - 14 && this.#firingPositionLegal(enemy, {x: candidateX, y: candidateY})) {
              targetX = candidateX;
              targetY = candidateY;
              break;
            }
          }
        }
      }
    } else if (enemy.type === 'stalker') {
      const toPlayer = normalized(player.x - enemy.x, player.y - enemy.y);
      const flankSide = enemy.id % 2 === 0 ? -1 : 1;
      targetX = player.x + Math.max(-100,Math.min(100,(player.vx??0)*.5)) - toPlayer.y * STALKER_FLANK_DISTANCE * flankSide;
      targetY = player.y + Math.max(-100,Math.min(100,(player.vy??0)*.5)) + toPlayer.x * STALKER_FLANK_DISTANCE * flankSide;
    }

    if(enemy.type==='stalker'&&!drillsActive&&!enemy.lesson&&distanceToPlayer>(player.reloading?115:140)&&
      computeStalkerPincerGoalInto(enemy,player,this.#blackboard,this.#positionLegal,this.#hazards,this.#hazardCount,this.#goalScratch,STALKER_FLANK_DISTANCE)){
      targetX=this.#goalScratch.x;targetY=this.#goalScratch.y;
    }
    let staging=false;
    if((enemy.type==='carrier'||supportsAlly(enemy.type))&&!enemy.champion&&!drillsActive&&!enemy.lesson&&
      computeCarrierStagingGoalInto(enemy,player,this.#blackboard,Boolean(player.reloading),this.#positionLegal,this.#coverAdjacent,this.#hazards,this.#hazardCount,this.#goalScratch)){
      targetX=this.#goalScratch.x;targetY=this.#goalScratch.y;staging=distanceToPlayer>135;
    }
    if((enemy.type==='brute'||enemy.type==='bastion')&&!enemy.champion&&!drillsActive&&!enemy.lesson&&enemy.role!=='anchor'&&
      computeBruteVanguardGoalInto(enemy,player,this.#blackboard,this.#goalScratch)){
      targetX=this.#goalScratch.x;targetY=this.#goalScratch.y;staging=distanceToPlayer>125;
    }
    if(ranged(enemy.type)&&!drillsActive&&!enemy.lesson&&enemy.repositionRemainingMs===0&&
      hazardPenaltyAtPoint(enemy.x,enemy.y,enemy.radius,this.#hazards,this.#hazardCount,'spitter',false)>.18)this.#beginReposition(enemy,player);
    if(ranged(enemy.type)&&enemy.repositionRemainingMs>0){targetX=enemy.repositionX;targetY=enemy.repositionY;}
    if(swarms(enemy.type)&&enemy.role==='screen'&&distanceToPlayer>190){
      const summary=this.#blackboard.beatSummary(enemy.beat);
      const covered=summary?.priorityLeader??summary?.rangedLeader;
      if(covered){const front=normalized(player.x-covered.x,player.y-covered.y),side=enemy.id%2?1:-1;targetX=covered.x+front.x*130-front.y*side*55;targetY=covered.y+front.y*130+front.x*side*55;}
    }
    if(enemy.champion==='matron'){
      const away=normalized(enemy.x-player.x,enemy.y-player.y);
      if(distanceToPlayer<220){targetX=player.x+away.x*260;targetY=player.y+away.y*260;}
      else if(distanceToPlayer<340&&Math.abs(player.y-enemy.y)<=165){
        const side=((Math.floor(this.#readyTimeMs/1600)+enemy.id)%2)?1:-1;
        const bearing=Math.atan2(enemy.y-player.y,enemy.x-player.x)+side*.28;
        targetX=player.x+Math.cos(bearing)*255;targetY=player.y+Math.sin(bearing)*255;
      }
    }
    if(enemy.role==='anchor'&&!enemy.priority){
      const leader=this.#blackboard.beatSummary(enemy.beat)?.priorityLeader;
      if(leader&&distanceToPlayer>170){const toward=normalized(player.x-leader.x,player.y-leader.y);targetX=leader.x+toward.x*100;targetY=leader.y+toward.y*100;}
    }
    const engagementGoal=staging||ranged(enemy.type)||enemy.type==='stalker'&&distanceToPlayer>STALKER_FLANK_DISTANCE+enemy.radius||enemy.champion==='matron'||enemy.role==='anchor'&&distanceToPlayer>170||enemy.role==='screen'&&distanceToPlayer>190?undefined:this.#engagement.goalInto(enemy,player,this.#goalScratch,player.reloading&&!drillsActive&&!enemy.lesson ? .84 : 1)?this.#goalScratch:undefined;
    if(engagementGoal){targetX=engagementGoal.x;targetY=engagementGoal.y;}

    const attackKind=ranged(enemy.type)?'ranged':'melee';
    const waiting=!enemy.champion&&!this.#permitsAttack(enemy,player,attackKind);
    const cornerEligible = enemy.type==='stalker'&&!waiting&&this.#enemies.size===1;
    const stationary=(player.vx??0)===0&&(player.vy??0)===0;
    let corner = this.#stalkerCorners.get(enemy);
    if(corner&&(!cornerEligible||corner.flank&&!stationary||
      Math.hypot(player.x-corner.player.x,player.y-corner.player.y)>enemy.radius/2)){
      this.#stalkerCorners.delete(enemy);
      corner=undefined;
    }
    if(corner?.rounding){
      const prior=corner.leg;
      const destination=corner.flank&&enemy.attackSlot&&engagementGoal?engagementGoal:player;
      const leg=prior&&Math.hypot(prior.x-enemy.x,prior.y-enemy.y)>4&&this.#movementAllowed(enemy,prior.x,prior.y)
        ? prior
        : this.#movementAllowed(enemy,destination.x,destination.y) ? destination : this.#route?.(enemy,destination);
      if(leg&&Math.hypot(leg.x-enemy.x,leg.y-enemy.y)>1&&this.#movementAllowed(enemy,leg.x,leg.y)){
        const savedLeg=corner.leg??{x:0,y:0};
        savedLeg.x=leg.x;savedLeg.y=leg.y;corner.leg=savedLeg;
        this.#applySteering(enemy,player,leg.x,leg.y,enemy.speed*this.#movement,drillsActive);
        return;
      }
      this.#stalkerCorners.delete(enemy);
      corner=undefined;
    }
    if(!enemy.champion&&!clear||waiting){
      const radius=ranged(enemy.type)?standOff+enemy.radius:enemy.champion==='matron'?240:
        MELEE_ATTACKS[enemy.type].engageRange+enemy.radius+(player.radius??DEFAULT_PLAYER_RADIUS);
      const bearing=Math.atan2(enemy.y-player.y,enemy.x-player.x);
      let angle=bearing, readyRadius=radius, speed=1;
      if(waiting&&clear&&distanceToPlayer<=radius+enemy.radius+30){
        const phase=this.#readyTimeMs+(Math.imul(this.#readySeed^enemy.id,0x9e3779b1)>>>0)%2400;
        const side=enemy.id%2?1:-1;
        if(swarms(enemy.type)){
          enemy.readyBehaviour='skitter';
          angle+=side*(.22+.14*Math.sin(phase/120));
          readyRadius+=24*Math.sin(phase/155);
        }else if(enemy.type==='stalker'){
          enemy.readyBehaviour='pace';
          const past=this.#marineTrail[0];
          const dx=player.x-past.x,dy=player.y-past.y;
          if(!this.#laneStalkers.has(enemy.beat)&&Math.hypot(dx,dy)>30)this.#laneStalkers.set(enemy.beat,enemy.id);
          if(this.#laneStalkers.get(enemy.beat)===enemy.id&&Math.hypot(dx,dy)>30){
            const retreat=Math.atan2(dy,dx);
            angle+=Math.max(-.85,Math.min(.85,Math.atan2(Math.sin(retreat-bearing),Math.cos(retreat-bearing))));
            readyRadius=MELEE_ATTACKS.stalker.engageRange+(player.radius??DEFAULT_PLAYER_RADIUS)-8;
          }else angle+=.42*Math.sin(phase/420);
        }else if(plated(enemy.type)){
          const braced=phase%1200>=480&&distanceToPlayer<=radius;
          enemy.readyBehaviour=braced?'brace':'step';
          angle+=side*(braced?.16:.28)*Math.sin(phase/280);
          speed=braced?.42:.76;
          readyRadius*=.85;
        }else if(ranged(enemy.type)){
          enemy.readyBehaviour='relocate';
          angle+=side*.30;
        }else if(broodRig(enemy.type)==='carrier'){
          enemy.readyBehaviour='step';
          angle+=side*.32*Math.sin(phase/320);
          readyRadius*=.92;
        }
      }
      if(player.reloading&&!drillsActive&&!enemy.lesson){readyRadius*=.88;speed*=1.12;}
      const ring=this.#readyRingScratch;
      ring.x=ranged(enemy.type)&&enemy.repositionRemainingMs>0?enemy.repositionX:player.x+Math.cos(angle)*readyRadius;
      ring.y=ranged(enemy.type)&&enemy.repositionRemainingMs>0?enemy.repositionY:player.y+Math.sin(angle)*readyRadius;
      const route=this.#readyRoute(enemy,player,ring,readyRadius,clear);
      if(route){
        if(cornerEligible){
          // Re-entering the obstructed branch near the same spot means the
          // ordinary flank is undoing the ready route at a point-sight edge.
          if(!corner||corner.flank||Math.hypot(enemy.x-corner.origin.x,enemy.y-corner.origin.y)>enemy.radius/2){
            corner={player:{x:player.x,y:player.y},origin:{x:enemy.x,y:enemy.y},decision:enemy.decisionVersion,returns:0};
            this.#stalkerCorners.set(enemy,corner);
          }else{
            if(enemy.decisionVersion===corner.decision+2)corner.returns++;
            else corner.returns=0;
            corner.decision=enemy.decisionVersion;
            if(corner.returns>=6&&this.#movementAllowed(enemy,route.x,route.y)){
              const savedLeg=corner.leg??{x:0,y:0};
              savedLeg.x=route.x;savedLeg.y=route.y;corner.leg=savedLeg;
              corner.rounding=true;
            }
          }
        }
        this.#applySteering(enemy,player,route.x,route.y,enemy.speed*this.#movement*speed,drillsActive);
        return;
      }
    }

    // Keep reserved berths and story formations authoritative on the last
    // step. Use a sweep before accepting a new leg around the player's side.
    if(clear&&!waiting&&!drillsActive&&!enemy.lesson&&
       !(enemy.role==='screen'&&distanceToPlayer>190)&&
       (enemy.attackSlot||distanceToPlayer>240||enemy.type==='needle'&&enemy.contactCooldownRemainingMs>0)&&
       huntingGoal(enemy,player,distanceToPlayer,this.#readyTimeMs,this.#aimScratch)&&
       this.#movementAllowed(enemy,this.#aimScratch.x,this.#aimScratch.y)){
      targetX=this.#aimScratch.x;
      targetY=this.#aimScratch.y;
    }

    const goalLegal=!ranged(enemy.type)||this.#firingPositionLegal(enemy,{x:targetX,y:targetY});
    const keepFiringGoal=ranged(enemy.type)&&enemy.firingGoal&&(distanceToPlayer<standOff||distanceToPlayer>SPITTER_MAX_RANGE||Math.abs(player.y-enemy.y)>RANGED_WINDUP_MAX_DY-10||!clear);
    // A clear direct sweep can reach a berth between grid centers.
    let route=engagementGoal&&this.#movementAllowed(enemy,targetX,targetY)?null:goalLegal&&!keepFiringGoal?this.#route?.(enemy,{x:targetX,y:targetY}):enemy;
    if(ranged(enemy.type)&&(keepFiringGoal||!goalLegal||(route?.x===enemy.x&&route.y===enemy.y&&(targetX!==enemy.x||targetY!==enemy.y)))){
      const alternative=this.#alternateFiringPosition(enemy,player);
      if(alternative){targetX=alternative.goal.x;targetY=alternative.goal.y;route=alternative.route;}
      else if(!clear||distanceToPlayer>SPITTER_MAX_RANGE||Math.abs(player.y-enemy.y)>RANGED_WINDUP_MAX_DY-10||enemy.repositionRemainingMs>0){
        targetX=player.x;targetY=player.y;route=this.#route?.(enemy,player);
      }else route=enemy;
    }
    // A Matron cannot occupy every marine-sized recess. Seek a reachable
    // visible holding point instead of pinning the route to that narrow goal.
    if(enemy.champion==='matron'&&(this.#canSeePlayer?this.#canSeePlayer(enemy,player):clear)===false){
      const alternative=this.#alternateFiringPosition(enemy,player);
      if(alternative){targetX=alternative.goal.x;targetY=alternative.goal.y;route=alternative.route;}
    }
    // Navigation returns the current position when a tactical goal has no route.
    // Retry the player goal, and fall back to direct obstacle sliding if needed.
    const intendedMove=Math.hypot(targetX-enemy.x,targetY-enemy.y)>4||!clear;
    if(intendedMove&&route&&Math.hypot(route.x-enemy.x,route.y-enemy.y)<1){
      targetX=player.x;targetY=player.y;
      route=this.#route?.(enemy,player);
      if(route&&Math.hypot(route.x-enemy.x,route.y-enemy.y)<1)route=null;
    }
    if(route){targetX=route.x;targetY=route.y;}

    if(cornerEligible&&clear&&(!corner||corner.flank||enemy.decisionVersion>corner.decision+2)&&
      stationary){
      const leg={x:targetX,y:targetY};
      const near=(a:EnemyPlayerState,b:EnemyPlayerState,distance:number)=>
        Math.hypot(a.x-b.x,a.y-b.y)<=distance;
      if(!corner?.flank||corner.decision!==enemy.decisionVersion-1||
        !near(enemy,corner.origin,enemy.radius/2)){
        this.#stalkerCorners.set(enemy,{
          player:{x:player.x,y:player.y},origin:{x:enemy.x,y:enemy.y},
          decision:enemy.decisionVersion,returns:0,flank:{last:leg,previous:leg},
        });
      }else{
        const {last,previous}=corner.flank;
        // A visible flank can toggle between two body-clear goals while its
        // origin barely moves. Commit one leg before asking navigation again.
        const reverses=(leg.x-enemy.x)*(last.x-enemy.x)+(leg.y-enemy.y)*(last.y-enemy.y)<0;
        corner.returns=reverses&&near(leg,previous,enemy.radius/4)?corner.returns+1:0;
        corner.flank={last:leg,previous:last};
        corner.decision=enemy.decisionVersion;
        if(corner.returns>=6&&this.#movementAllowed(enemy,leg.x,leg.y)){
          corner.leg=leg;
          corner.rounding=true;
        }
      }
    }else if(corner?.flank){
      this.#stalkerCorners.delete(enemy);
    }

    const distance=Math.hypot(targetX-enemy.x,targetY-enemy.y);
    const speed=engagementGoal&&enemy.attackSlot&&distance<.01?0:
      enemy.speed*this.#movement*approachPace(enemy,player,distanceToPlayer);
    this.#applySteering(enemy,player,targetX,targetY,speed,drillsActive);
  }

  #applySteering(enemy:EnemyState,player:EnemyPlayerState,legX:number,legY:number,moveSpeed:number,drillsActive:boolean):void {
    enemy.targetX=this.#coordinate(legX,WORLD_WIDTH);enemy.targetY=this.#coordinate(legY,WORLD_HEIGHT);
    const dx=enemy.targetX-enemy.x,dy=enemy.targetY-enemy.y,dist=Math.hypot(dx,dy);
    if(moveSpeed<=0||dist<.01){enemy.velocityX=enemy.velocityY=0;return;}
    const gx=dx/dist,gy=dy/dist;
    if(enemy.attackSlot&&dist<=22||enemy.arrivalSwing){enemy.velocityX=gx*moveSpeed;enemy.velocityY=gy*moveSpeed;return;}
    this.#spatialHash.queryRadiusInto(enemy.x,enemy.y,enemy.radius+72,this.#steerNeighbors);
    const ctx=this.#steerCtx;
    ctx.goalDirX=gx;ctx.goalDirY=gy;ctx.goalDistance=dist;
    ctx.lateralBias=!drillsActive&&!enemy.lesson?(enemy.type==='stalker'&&enemy.attackDistance>115&&!enemy.attackSlot ? .22*this.#blackboard.flankSideFor(enemy.id) : ranged(enemy.type) ? .14*(enemy.id%2?1:-1) : 0):0;
    ctx.playerX=player.x;ctx.playerY=player.y;ctx.playerAngle=player.angle??0;ctx.playerFiring=Boolean(player.firing);
    ctx.drillsActive=drillsActive;ctx.hazardCount=this.#hazardCount;ctx.neighborCount=this.#steerNeighbors.length;
    this.#steerSubject=enemy;
    try{solveContextSteering(enemy,ctx);}finally{this.#steerSubject=null;}
    enemy.prevSteerSlot=this.#steerOut.slot;
    enemy.velocityX=this.#steerOut.dirX*moveSpeed;enemy.velocityY=this.#steerOut.dirY*moveSpeed;
  }

  #readyRoute(enemy:EnemyState,player:EnemyPlayerState,ring:EnemyPlayerState,radius:number,clear:boolean):EnemyPlayerState|undefined {
    this.#attackProbe.x=ring.x;this.#attackProbe.y=ring.y;this.#attackProbe.type=enemy.type;
    if(this.#canAttack?.(this.#attackProbe,player)!==false&&this.#firingPositionLegal(enemy,ring)){
      if(this.#movementAllowed(enemy,ring.x,ring.y))return ring;
      const step=this.#route?.(enemy,ring);
      if(step&&Math.hypot(step.x-enemy.x,step.y-enemy.y)>.5)return step;
    }
    const outer=ranged(enemy.type)?Math.min(Math.max(radius+50,132),RANGED_WINDUP_MAX_DY-10):Math.max(radius+90,210);
    const radii=this.#readyRadiiScratch;radii[0]=radius;radii[1]=Math.max(radius+enemy.radius*2,120);radii[2]=outer;
    const alternative=this.#alternateFiringPosition(enemy,player,radii);
    if(alternative)return alternative.route??alternative.goal;
    const currentBearing=Math.atan2(enemy.y-player.y,enemy.x-player.x);
    for(let i=0;i<2;i++){
      const turn=(enemy.id%2?1:-1)*(i===0?1:-1)*.38;
      const stepGoal=this.#aimScratch;
      stepGoal.x=player.x+Math.cos(currentBearing+turn)*radius;stepGoal.y=player.y+Math.sin(currentBearing+turn)*radius;
      if(this.#firingPositionLegal(enemy,stepGoal)&&this.#movementAllowed(enemy,stepGoal.x,stepGoal.y))return stepGoal;
    }
    // The player's cell is a useful last route even before a firing position opens.
    if(!clear||Math.hypot(player.x-enemy.x,player.y-enemy.y)>radius+16){
      const advance=this.#route?.(enemy,player);
      if(advance&&Math.hypot(advance.x-enemy.x,advance.y-enemy.y)>.5)return advance;
    }
  }

  #beginReposition(enemy:EnemyState,player:EnemyPlayerState):void {
    const drillsActive=Boolean(this.#drillsActive?.());
    const dx=player.x-enemy.x,dy=player.y-enemy.y,distance=Math.hypot(dx,dy)||1;
    const towardX=dx/distance,towardY=dy/distance,side=enemy.id%2?1:-1;
    enemy.repositionRemainingMs=900;enemy.decisionCooldownRemainingMs=0;
    enemy.repositionX=this.#coordinate(enemy.x-towardY*side*100,WORLD_WIDTH,enemy.radius);
    enemy.repositionY=this.#coordinate(enemy.y+towardX*side*100,WORLD_HEIGHT,enemy.radius);
    if(drillsActive||enemy.lesson)return;
    enemy.firingGoal=undefined;enemy.firingSearch=undefined;
    const post=this.#alternateFiringPosition(enemy,player);
    if(post&&Math.hypot(post.goal.x-enemy.x,post.goal.y-enemy.y)>24){
      enemy.repositionX=post.goal.x;enemy.repositionY=post.goal.y;return;
    }
    let best=Infinity;
    for(let i=0;i<2;i++){
      const turn=i===0?side:-side;
      const p=this.#aimScratch;
      p.x=this.#coordinate(enemy.x-towardY*turn*100,WORLD_WIDTH,enemy.radius);
      p.y=this.#coordinate(enemy.y+towardX*turn*100,WORLD_HEIGHT,enemy.radius);
      if(!this.#firingPositionLegal(enemy,p))continue;
      const penalty=hazardPenaltyAtPoint(p.x,p.y,enemy.radius,this.#hazards,this.#hazardCount,'spitter',false);
      if(penalty<best){best=penalty;enemy.repositionX=p.x;enemy.repositionY=p.y;}
    }
  }

  #firingPositionLegal(enemy:EnemyState,goal:EnemyPlayerState):boolean {
    if(!this.#streaming&&(goal.x<enemy.radius||goal.y<enemy.radius||goal.x>WORLD_WIDTH-enemy.radius||goal.y>WORLD_HEIGHT-enemy.radius))return false;
    return this.#movementAllowed(enemy,goal.x,goal.y,goal.x,goal.y);
  }

  #alternateFiringPosition(enemy:EnemyState,player:EnemyPlayerState,readyRadii?:number[]){
    this.#tacticalSubject=enemy;this.#tacticalPlayer=player;
    const options=this.#postOptions,carrier=enemy.champion==='matron',drillsActive=Boolean(this.#drillsActive?.());
    const minimum=readyRadii?0:carrier?140:holdingRange(enemy.type),maximum=readyRadii?Infinity:carrier?260:SPITTER_MAX_RANGE;
    options.isMatron=carrier;options.ignoreDy=Boolean(readyRadii);options.radii=readyRadii;
    options.minRange=minimum;options.maxRange=maximum;
    options.route=this.#route?this.#tacticalRoute:undefined;
    options.hazards=drillsActive||enemy.lesson?undefined:this.#hazards;
    options.hazardCount=drillsActive||enemy.lesson?0:this.#hazardCount;
    const cached=enemy.firingGoal,result=this.#postResult;
    if(cached&&Math.hypot(cached.playerX-player.x,cached.playerY-player.y)<32){
      const range=Math.hypot(cached.x-player.x,cached.y-player.y);
      const safe=drillsActive||enemy.lesson||hazardPenaltyAtPoint(cached.x,cached.y,enemy.radius,this.#hazards,this.#hazardCount,enemy.type,false)<=.18;
      if(range>=minimum&&range<=maximum&&(!carrier&&!readyRadii?Math.abs(cached.y-player.y)<=RANGED_WINDUP_MAX_DY-10:true)&&
        safe&&this.#firingPositionLegal(enemy,cached)&&this.#postVisible(cached)){
        if(this.#movementAllowed(enemy,cached.x,cached.y)){
          result.goal.x=cached.x;result.goal.y=cached.y;result.route=undefined;return result;
        }
        const route=this.#route?this.#tacticalRoute(enemy,cached):undefined;
        if(!this.#route||(route&&(Math.hypot(route.x-enemy.x,route.y-enemy.y)>=.5||Math.hypot(cached.x-enemy.x,cached.y-enemy.y)<=1))){
          result.goal.x=cached.x;result.goal.y=cached.y;
          if(route){this.#postRoute.x=route.x;this.#postRoute.y=route.y;result.route=this.#postRoute;}else result.route=undefined;
          return result;
        }
      }
    }
    enemy.firingGoal=undefined;
    const failed=enemy.firingSearch;
    if(failed&&enemy.decisionVersion-failed.decision<5&&Math.hypot(failed.playerX-player.x,failed.playerY-player.y)<32)return null;
    if(!selectTacticalRangedPostInto(enemy,player,this.#blackboard,options,this.#postScratch)){
      const search=enemy.firingSearch??(enemy.firingSearch={decision:0,playerX:0,playerY:0});
      search.decision=enemy.decisionVersion;search.playerX=player.x;search.playerY=player.y;
      return null;
    }
    const post=this.#postScratch;
    result.goal.x=post.goalX;result.goal.y=post.goalY;
    this.#postRoute.x=post.routeX;this.#postRoute.y=post.routeY;
    result.route=post.hasRoute?this.#postRoute:undefined;
    const goal=enemy.firingGoal??(enemy.firingGoal={x:0,y:0,playerX:0,playerY:0});
    goal.x=post.goalX;goal.y=post.goalY;goal.playerX=player.x;goal.playerY=player.y;
    enemy.firingSearch=undefined;
    return result;
  }

  /** Jacobi projections: all pair corrections read the same positions, then
   * apply together. Frozen bodies are anchors; launches retain swept contacts.
   * A small skin and dead band prevent contact/steering chatter. */
  #resolveCrowd(largestRadius:number): void {
    const solids=this.#solids;
    // Projections only change positions. Launch and melee state are constant
    // across every pair and iteration of this solve.
    for(const entry of this.#spatialEnemies){
      const enemy=entry.enemy;
      entry.radius=enemy.radius;
      entry.launched=!!this.#launched?.(enemy.id);
      entry.movable=enemy.speed>0&&!this.#meleeAnchored(enemy);
    }
    for(let iteration=0,iterations=separationIterations(this.#enemies.size);iteration<iterations;iteration++){
      this.#rebuildSpatialHash();
      let corrections=0;
      for(const entry of this.#spatialEnemies){entry.correctionX=entry.correctionY=entry.contacts=0;}
      for(const a of this.#spatialEnemies){
        const enemy=a.enemy;
        if(a.launched)continue;
        // The hash already holds this iteration's positions. Apply corrections
        // to the live enemies only after every pair has been evaluated.
        const x=a.x,y=a.y,radius=a.radius;
        this.#spatialHash.queryRadiusInto(x,y,radius+largestRadius+1,this.#nearby);
        for(let i=0;i<this.#nearby.length;i++){
          const b=this.#nearby[i],other=b.enemy;
          if(enemy.id>=other.id||b.launched||(!a.movable&&!b.movable))continue;
          const dx=x-b.x,dy=y-b.y,reach=radius+b.radius+SEPARATION_SKIN;
          // Pairs settle just inside the skin. Skip those within the dead
          // band, retaining the exact distance test near the threshold.
          const limit=reach-SEPARATION_SLOP+1e-7;
          if(dx*dx+dy*dy>limit*limit)continue;
          const d=Math.hypot(dx,dy),overlap=reach-d;
          if(overlap<=SEPARATION_SLOP)continue;
          // ID-derived axis resolves exact coincident spawns without randomness.
          const angle=((enemy.id*73+other.id*37)%360)*Math.PI/180;
          const nx=d>1e-9?dx/d:Math.cos(angle),ny=d>1e-9?dy/d:Math.sin(angle);
          const correction=(overlap-SEPARATION_SLOP)*(a.movable && b.movable ? .5 : 1);
          if(a.movable){a.correctionX+=nx*correction;a.correctionY+=ny*correction;a.contacts++;}
          if(b.movable){b.correctionX-=nx*correction;b.correctionY-=ny*correction;b.contacts++;}
        }
        if(!a.movable)continue;
        for(const solid of solids){
          if(solid.health<=0)continue;
          const dx=x-solid.x,dy=y-solid.y,d=Math.hypot(dx,dy),overlap=radius+solid.radius+SEPARATION_SKIN-d;
          if(overlap<=SEPARATION_SLOP)continue;
          const angle=enemy.id*2.399963229728653;
          a.correctionX+=(d>1e-9?dx/d:Math.cos(angle))*(overlap-SEPARATION_SLOP);
          a.correctionY+=(d>1e-9?dy/d:Math.sin(angle))*(overlap-SEPARATION_SLOP);a.contacts++;
        }
      }
      for(const entry of this.#spatialEnemies){
        if(!entry.contacts)continue;
        const enemy=entry.enemy,length=Math.hypot(entry.correctionX,entry.correctionY);
        if(length<.01)continue;
        const scale=Math.min(.9,8/length),dx=entry.correctionX*scale,dy=entry.correctionY*scale;
        if(this.#project(enemy,dx,dy)||this.#project(enemy,dx,0)||this.#project(enemy,0,dy))corrections++;
      }
      if(corrections===0)break;
    }
  }

  /** Only a stalled follower yields at a shared choke point. Stable numeric
   * priority breaks symmetric two-body jams without constant crowd jitter. */
  #clearCongestion(deltaMs:number,largestRadius:number):void {
    for(const {enemy,launched} of this.#spatialEnemies){
      if(enemy.speed===0||enemy.elitePower&&enemy.elitePower.phase!=='ready'||enemy.meleePhase!=='approach'||launched||(enemy.yieldMs??0)>0)continue;
      const stopped=Math.hypot(enemy.x-enemy.stepStartX!,enemy.y-enemy.stepStartY!)<.5;
      const blocked=stopped&&Math.hypot(enemy.velocityX,enemy.velocityY)>3&&Math.hypot(enemy.targetX-enemy.x,enemy.targetY-enemy.y)>8;
      enemy.blockedMs=blocked?(enemy.blockedMs??0)+deltaMs:0;
      if(enemy.blockedMs<600)continue;
      this.#spatialHash.queryRadiusInto(enemy.x,enemy.y,enemy.radius+largestRadius+12,this.#nearby);
      for(const entry of this.#nearby){const other=entry.enemy;
        if(other.id>=enemy.id||other.speed===0||Math.hypot(other.velocityX,other.velocityY)<3||Math.hypot(enemy.targetX-other.targetX,enemy.targetY-other.targetY)>64)continue;
        const distance=Math.hypot(enemy.x-other.x,enemy.y-other.y);
        if(distance>enemy.radius+other.radius+12||distance<1e-8)continue;
        enemy.yieldMs=800;enemy.yieldX=(enemy.x-other.x)/distance;enemy.yieldY=(enemy.y-other.y)/distance;enemy.blockedMs=0;break;
      }
    }
  }

  #project(enemy:EnemyState,dx:number,dy:number):boolean {
    // Only movable bodies receive a correction in the crowd solve.
    if(dx===0&&dy===0)return false;
    const x=enemy.x+dx,y=enemy.y+dy;
    if(!this.#streaming&&(x<enemy.radius||y<enemy.radius||x>WORLD_WIDTH-enemy.radius||y>WORLD_HEIGHT-enemy.radius))return false;
    if(!this.#movementAllowed(enemy,x,y))return false;
    enemy.x=x;enemy.y=y;return true;
  }

  #removeSpatialEnemy(id: number): void {
    const index = this.#spatialEnemies.findIndex(entry => entry.enemy.id === id);
    if (index < 0) return;
    this.#spatialHash.remove(this.#spatialEnemies[index]);
    this.#spatialEnemies.splice(index, 1);
  }

  #rebuildSpatialHash(): void {
    for (const entry of this.#spatialEnemies) {
      const enemy = entry.enemy;
      if (entry.x === enemy.x && entry.y === enemy.y) continue;
      entry.x = enemy.x;
      entry.y = enemy.y;
      this.#spatialHash.insert(entry);
    }
  }

  #meleeDamage(enemy:EnemyState){
    return calculateMeleeDamage(enemy.type,enemy.elite||!!enemy.champion)
      *(this.#canCommit&&!enemy.champion?1.26:1)
      *(enemy.lessonDamageScale??(enemy.lesson==='stalker'?.65:1));
  }

  #integrate(enemy: EnemyState, deltaMs: number,player:EnemyPlayerState,events:EnemyEvent[]): void {
    if(deltaMs===0||enemy.windupMs>0||enemy.meleePhase!=='approach')return;
    const distance=Math.hypot(enemy.targetX-enemy.x,enemy.targetY-enemy.y);
    const yielding=(enemy.yieldMs??0)>0&&enemy.chargeMs===0;
    let desiredVx = yielding?enemy.yieldX!*enemy.speed*this.#movement:enemy.velocityX;
    let desiredVy = yielding?enemy.yieldY!*enemy.speed*this.#movement:enemy.velocityY;
    if(enemy.hitSlowRemainingMs>0){
      desiredVx*=enemy.hitSlowMultiplier;
      desiredVy*=enemy.hitSlowMultiplier;
    }
    if(Math.hypot(enemy.knockbackVx,enemy.knockbackVy)>enemy.speed*0.55){
      desiredVx*=0.5;
      desiredVy*=0.5;
    }
    const profile=enemyMassProfile(enemy.type,{elite:enemy.elite,champion:enemy.champion,fodder:enemy.fodder});
    // Both Ram and Warden release on the painted heading. Only the
     // Warden counts down its remaining charge after the movement sweep.
     const wardenCharge=enemy.champion==='warden'&&enemy.chargeMs>0;
     const lockedCharge=wardenCharge||enemy.type==='ram'&&enemy.chargeMs>0;
     const blend=lockedCharge?1:1-Math.exp(-profile.accel*(deltaMs/1_000));
     enemy.moveVx+=(desiredVx-enemy.moveVx)*blend;
    enemy.moveVy+=(desiredVy-enemy.moveVy)*blend;
    const moveSpeed=Math.hypot(enemy.moveVx,enemy.moveVy);
    const scale = Math.min((wardenCharge?Math.min(deltaMs,enemy.chargeMs):deltaMs) / 1_000,enemy.chargeMs>0?Infinity:distance/(moveSpeed||1));
    let movementX = enemy.moveVx * scale;
    let movementY = enemy.moveVy * scale;
    if(this.#slick?.(enemy)&&!enemy.chargeMs){
      const old=this.#slide.get(enemy.id);
      const keep=Math.exp(-deltaMs/155);
      movementX=old?old.x*keep*deltaMs+movementX*(1-keep):movementX;
      movementY=old?old.y*keep*deltaMs+movementY*(1-keep):movementY;
      if(old){old.x=movementX/deltaMs;old.y=movementY/deltaMs;}else this.#slide.set(enemy.id,{x:movementX/deltaMs,y:movementY/deltaMs});
    }else this.#slide.delete(enemy.id);
    if (movementX === 0 && movementY === 0) return;

    if((enemy.champion==='warden'||enemy.type==='ram')&&enemy.chargeMs>0&&(
      this.#chargeObstacle?.(enemy.id,enemy,{x:enemy.x+movementX,y:enemy.y+movementY},enemy.radius)||
      !this.#movementAllowed(enemy,enemy.x+movementX,enemy.y+movementY))){
      enemy.wallStunAngle=Math.atan2(movementY,movementX);
      enemy.chargeMs=0;
      enemy.stunRemainingMs=enemy.type==='ram'?RAM_STUN_MS:WARDEN_WALL_STUN_MS;
      enemy.specialCooldownMs=5000;
      enemy.velocityX=enemy.velocityY=enemy.moveVx=enemy.moveVy=0;
      this.#finishPower(enemy,events);
      this.#cancelMelee(enemy);
      return;
    }
    // Try forward, then the two slides and the two perpendicular detours.
    // Most enemies can advance without evaluating any fallback.
    const {x,y}=enemy;
    if(this.#tryStep(enemy,x+movementX,y+movementY,player,events))return;
    if(enemy.elitePower&&enemy.chargeMs){this.#finishPower(enemy,events);return;}
    if(this.#tryStep(enemy,x+movementX,y,player,events))return;
    if(this.#tryStep(enemy,x,y+movementY,player,events))return;
    if(this.#tryStep(enemy,x-movementY,y+movementX,player,events))return;
    this.#tryStep(enemy,x+movementY,y-movementX,player,events);
  }

  #tryStep(enemy: EnemyState, x: number, y: number, player: EnemyPlayerState, events: EnemyEvent[]): boolean {
    const toX=this.#coordinate(x,WORLD_WIDTH),toY=this.#coordinate(y,WORLD_HEIGHT);
    if (!this.#movementAllowed(enemy, toX, toY)) return false;
    if(enemy.chargeMs>0&&!enemy.chargeHit){
      const dx=toX-enemy.x,dy=toY-enemy.y,den=dx*dx+dy*dy,t=den?clamp(((player.x-enemy.x)*dx+(player.y-enemy.y)*dy)/den,0,1):0;
      if(Math.hypot(enemy.x+dx*t-player.x,enemy.y+dy*t-player.y)<=enemy.radius+(player.radius??DEFAULT_PLAYER_RADIUS)){enemy.chargeHit=true;events.push(freezeEvent({type:'contact-attack',enemyId:enemy.id,enemyType:enemy.type,damage:enemy.contactDamage,attack:'charge',
        chargeFootprint:{x:enemy.x,y:enemy.y,angle:Math.atan2(dy,dx),shape:{kind:'line',range:Math.hypot(dx,dy),width:2*enemy.radius,halfAngle:0}}}));}
    }
    enemy.x = toX;
    enemy.y = toY;
    return true;
  }

  #movementAllowed(enemy: EnemyState, toX: number, toY: number, fromX=enemy.x, fromY=enemy.y, probeRadius=enemy.radius): boolean {
    if(this.#solids.length&&!this.#launched?.(enemy.id))for(const solid of this.#solids){
      if(solid.health<=0)continue;
      const radius=probeRadius+solid.radius,before=Math.hypot(fromX-solid.x,fromY-solid.y),after=Math.hypot(toX-solid.x,toY-solid.y);
      if(before<radius){if(after<=before+1e-9)return false;continue;}
      const dx=toX-fromX,dy=toY-fromY,den=dx*dx+dy*dy;
      const t=den?clamp(((solid.x-fromX)*dx+(solid.y-fromY)*dy)/den,0,1):0;
      if(Math.hypot(fromX+dx*t-solid.x,fromY+dy*t-solid.y)<radius-1e-7)return false;
    }
    if (!this.#canMove) return true;
    const from = this.#probeFrom, to = this.#probeTo;
    from.x = fromX;
    from.y = fromY;
    to.x = toX;
    to.y = toY;
    try {
      return this.#canMove(enemy.id, from, to, probeRadius) === true;
    } catch {
      return false;
    }
  }

  /** Do not route an already-touching eligible attacker away before collection. */
  #holdReadyContact(enemy:EnemyState,player:EnemyPlayerState):void {
    if(enemy.meleePhase!=='approach'||enemy.windupMs>0||enemy.chargeMs>0||!enemy.attackSlot||enemy.contactCooldownRemainingMs>0||this.#meleeStartGapMs>0)return;
    const profile=MELEE_ATTACKS[enemy.type];
    if(!this.#permitsAttack(enemy,player,'melee'))return;
    if((profile.heavy?this.#heavyMeleeActive>=1:this.#smallMeleeActive>=this.#windups)||Math.hypot(enemy.x-player.x,enemy.y-player.y)>enemy.radius+(player.radius??DEFAULT_PLAYER_RADIUS)+.5||this.#canAttack?.(enemy,player)===false)return;
    enemy.targetX=enemy.x;enemy.targetY=enemy.y;enemy.velocityX=enemy.velocityY=0;
    enemy.yieldMs=0;enemy.decisionCooldownRemainingMs=0;
  }

  #meleeAnchored(enemy:EnemyState):boolean {return !!enemy.elitePower&&enemy.elitePower.phase!=='ready'||enemy.meleePhase==='windup'||enemy.meleePhase==='strike'||enemy.windupMs>0;}

  #yieldMeleeBerth(enemy:EnemyState):void {
    enemy.attackSlot=undefined;
    enemy.engagement=ranged(enemy.type)||enemy.champion==='matron'?'ranged':'waiting';
  }

  /** Control breaks an anticipated hit; thawing must earn a fresh warning. */
  extendWindup(id:number,ms:number){
    const enemy=this.#enemies.get(id);
    if(enemy?.meleePhase!=='windup')return;
    enemy.meleeRemainingMs+=ms;
    enemy.meleeDurationMs+=ms;
    this.#cachedSnapshot=null;
  }

  beginArrivalSwing(id:number,player:EnemyPlayerState,trackUntilLock=false):readonly EnemyEvent[]{
    const enemy=this.#enemies.get(id);
    if(!enemy||enemy.withdrawing||(enemy.type!=='brute'&&enemy.lesson!=='stalker'))return [];
    enemy.arrivalSwing=true;
    enemy.meleePhase='windup';
    enemy.meleeFacingLocked=!trackUntilLock;
    enemy.arrivalLockLeadMs=trackUntilLock?180:undefined;
    if(trackUntilLock)enemy.meleeShape={...enemy.meleeShape,range:110};
    enemy.meleeRemainingMs=enemy.meleeDurationMs=this.#meleeWindup(enemy);
    this.#aimMelee(enemy,player,true);
    enemy.attackSlot=Object.freeze({angle:enemy.meleeAngle+Math.PI,radius:enemy.radius+(player.radius??DEFAULT_PLAYER_RADIUS)});
    this.#cachedSnapshot=null;
    return [this.#meleeWarning(enemy)];
  }

  #meleeWindup(enemy:EnemyState){
    const base=enemy.type==='viper'&&(enemy.followUpUntil??0)>this.#readyTimeMs?VIPER_FOLLOWUP_MS:
      enemy.type==='mauler'&&!enemy.armor?MAULER_ENRAGED_WINDUP_MS:MELEE_ATTACKS[enemy.type].windupMs;
    return base*(enemy.elite?ELITE_MELEE_WINDUP_SCALE:1)*
      (enemy.lesson?1.65:enemy.id<=4?this.#openingWindup:1);
  }

  #meleeWarning(enemy:EnemyState):EnemyEvent{
    return freezeEvent({type:'melee-warning',elite:enemy.elite,enemyId:enemy.id,enemyType:enemy.type,
      x:enemy.meleeOriginX,y:enemy.meleeOriginY,angle:enemy.meleeAngle,
      shape:enemy.meleeShape,durationMs:enemy.meleeDurationMs});
  }

  #cancelMelee(enemy:EnemyState):void {
    enemy.prevSteerSlot=undefined;
    if(enemy.meleePhase==='approach'||enemy.arrivalSwing||enemy.recoveryFloorMs&&enemy.meleePhase==='recovery')return;
    // Control releases the berth immediately. A resolved hit still owes its
    // remaining strike/recovery and full rest, without replaying that strike.
    const profile=MELEE_ATTACKS[enemy.type];
    const recovery=profile.recoveryMs*(enemy.elite?ELITE_MELEE_RECOVERY_SCALE:1)*this.#rest*(this.#canCommit&&!enemy.champion?.8:1);
    const stabilization=enemy.meleePhase==='windup'?120:enemy.meleeRemainingMs+
      (enemy.meleePhase==='strike'?recovery:0)+profile.cooldownMs;
    enemy.meleePhase='approach';enemy.meleeProgress=0;enemy.meleeRemainingMs=enemy.meleeDurationMs=0;enemy.meleeFacingLocked=false;
    enemy.contactCooldownRemainingMs=Math.max(enemy.contactCooldownRemainingMs,stabilization);
    enemy.decisionCooldownRemainingMs=0;
    this.#yieldMeleeBerth(enemy);
  }

  #aimMelee(enemy:EnemyState,player:{x:number;y:number},starting=false) {
    // Advance the footprint by the body clearance added to the authored strike.
    const advance=enemy.champion||enemy.type==='blister'?0:enemy.radius-(enemy.type==='brute'?28:ENEMIES[enemy.type].radius);
    const x=starting?enemy.x:enemy.meleeOriginX-Math.cos(enemy.meleeAngle)*advance;
    const y=starting?enemy.y:enemy.meleeOriginY-Math.sin(enemy.meleeAngle)*advance;
    enemy.meleeAngle=enemy.guardAngle??Math.atan2(player.y-y,player.x-x);
    enemy.meleeOriginX=x+Math.cos(enemy.meleeAngle)*advance;
    enemy.meleeOriginY=y+Math.sin(enemy.meleeAngle)*advance;
  }

  /** Commit the body along the locked line. Keep the warning origin fixed
   * as the actor closes. Every sweep uses the normal collision policy, so
   * the marine can sidestep without the attack turning or travelling farther.
   * Waiting for another strike cannot replay a step already taken. */
  #lunge(enemy:EnemyState, player:EnemyPlayerState, elapsedMs:number):void {
    const lunge=LUNGES[enemy.type];
    if(!lunge||!enemy.meleeFacingLocked||enemy.meleeRemainingMs>=lunge.duration||
       enemy.lungeStep===1||enemy.lesson||enemy.arrivalSwing||enemy.champion)return;
    const t=1-enemy.meleeRemainingMs/lunge.duration;
    const before=Math.max(enemy.lungeStep??0,t-elapsedMs/lunge.duration);
    if(before>=t)return;
    enemy.lungeStep=t;
    // Cubic acceleration into the contact pose, with a gentler landing.
    const delta=lunge.reach*(t*t*(3-2*t)-before*before*(3-2*before));
    const dx=Math.cos(enemy.meleeAngle),dy=Math.sin(enemy.meleeAngle);
    let travel=delta;
    const avoid=(x:number,y:number,clearance:number)=>{
      const x0=x-enemy.x,y0=y-enemy.y;
      const front=dx*x0+dy*y0,side=dy*x0-dx*y0;
      if(front<=0||front>travel+clearance||Math.abs(side)>=clearance)return;
      travel=Math.min(travel,front-Math.sqrt(clearance*clearance-side*side));
    };
    avoid(player.x,player.y,enemy.radius+(player.radius??DEFAULT_PLAYER_RADIUS)+lunge.standOff);
    for(const other of this.#combatants){
      if(other===enemy||other.health<=0||this.#launched?.(other.id))continue;
      avoid(other.x,other.y,enemy.radius+other.radius);
    }
    const steps=Math.ceil(travel/8);
    for(let i=0;i<steps;i++){
      if(!this.#project(enemy,dx*travel/steps,dy*travel/steps))break;
    }
  }

  #advanceMelee(enemy:EnemyState,player:EnemyPlayerState,deltaMs:number,events:EnemyEvent[]):void {
    if(enemy.meleePhase==='approach')return;
    const profile=MELEE_ATTACKS[enemy.type];
    if(enemy.meleePhase==='windup'&&!enemy.meleeFacingLocked){
      this.#aimMelee(enemy,player);
      if(enemy.meleeRemainingMs-deltaMs<=(enemy.arrivalLockLeadMs??profile.lockLeadMs)&&(enemy.arrivalSwing||!this.#anyEarlierWindup(enemy)))enemy.meleeFacingLocked=true;
    }
    let remaining=deltaMs;
    while(enemy.meleePhase!=='approach'){
      const step=Math.min(remaining,enemy.meleeRemainingMs);
      enemy.meleeRemainingMs=Math.max(0,enemy.meleeRemainingMs-step);remaining-=step;
      enemy.meleeProgress=enemy.meleeDurationMs?Math.min(1,1-enemy.meleeRemainingMs/enemy.meleeDurationMs):1;
      if(enemy.meleePhase==='windup')this.#lunge(enemy,player,step);
      if(enemy.meleeRemainingMs>0)break;
      if(enemy.meleePhase==='windup'){
        if(this.#meleeStrikeGapMs>0&&!enemy.arrivalSwing){enemy.meleeRemainingMs=this.#meleeStrikeGapMs;break;}
        this.#meleeStrikeGapMs=SWARM_MELEE_FINISH_GAP_MS;
        enemy.meleePhase='strike';enemy.meleeProgress=0;enemy.meleeFacingLocked=true;
        enemy.meleeDurationMs=enemy.meleeRemainingMs=profile.strikeMs;
        events.push(freezeEvent({type:'melee-strike',elite:enemy.elite,arrivalSwing:enemy.arrivalSwing,enemyId:enemy.id,enemyType:enemy.type,x:enemy.meleeOriginX,y:enemy.meleeOriginY,angle:enemy.meleeAngle,shape:enemy.meleeShape}));
        enemy.meleeConnected=meleeStrikeContains(enemy.meleeShape,enemy.meleeOriginX,enemy.meleeOriginY,enemy.meleeAngle,player.x,player.y,player.radius??DEFAULT_PLAYER_RADIUS)&&this.#canAttack?.(enemy,player)!==false;
        if(enemy.meleeConnected){
          events.push(freezeEvent({type:'contact-attack',enemyId:enemy.id,enemyType:enemy.type,origin:{x:enemy.x,y:enemy.y},damage:this.#meleeDamage(enemy)}));
        }
        if(enemy.type==='blister'){
          enemy.health=0;
          break;
        }
      }else if(enemy.meleePhase==='strike'){
        if(enemy.arrivalSwing)events.push(freezeEvent({type:'arrival-recovery',enemyId:enemy.id,enemyType:enemy.type,x:enemy.x,y:enemy.y,damage:enemy.arrivalDamage??0}));
        enemy.arrivalSwing=undefined;enemy.arrivalDamage=undefined;
        enemy.meleePhase='recovery';enemy.meleeProgress=0;
        enemy.meleeDurationMs=enemy.meleeRemainingMs=profile.recoveryMs*(enemy.elite?ELITE_MELEE_RECOVERY_SCALE:1)*this.#rest*(this.#canCommit&&!enemy.champion?.8:1);
        if(enemy.recoveryFloorMs){
          enemy.meleeDurationMs=enemy.meleeRemainingMs=Math.max(enemy.meleeRemainingMs,enemy.recoveryFloorMs);
        }
        enemy.recoveryPunished=false;
        if(!enemy.champion&&!enemy.meleeConnected){
          events.push(freezeEvent({type:'melee-miss',enemyId:enemy.id,x:enemy.x,y:enemy.y}));
          const minimum=plated(enemy.type)||broodRig(enemy.type)==='carrier'?450:broodRig(enemy.type)==='stalker'?320:0;
          enemy.meleeDurationMs=enemy.meleeRemainingMs=Math.max(minimum,enemy.meleeRemainingMs);
        }
      }else{
        if(enemy.arrivalLockLeadMs!==undefined)enemy.meleeShape=profile.shape;
        enemy.arrivalLockLeadMs=undefined;
        enemy.recoveryFloorMs=undefined;
        enemy.meleePhase='approach';enemy.meleeProgress=0;enemy.meleeDurationMs=enemy.meleeRemainingMs=0;enemy.meleeFacingLocked=false;enemy.decisionCooldownRemainingMs=0;enemy.contactCooldownRemainingMs=profile.cooldownMs*this.#rest*(enemy.champion?1:this.#ordinaryIdleScale);
        // A second lunge has to win its own berth, warning and dodge window.
        if(enemy.type==='viper'){
          if(enemy.followUpUntil)enemy.followUpUntil=undefined;
          else {
            enemy.followUpUntil=this.#readyTimeMs+1400;
            enemy.contactCooldownRemainingMs=VIPER_RETRY_MS;
          }
        }
        if(enemy.type==='mauler'&&enemy.armor===0)enemy.contactCooldownRemainingMs*=.55;
        this.#yieldMeleeBerth(enemy);
      }
      if(remaining<=0)break;
    }
  }

  // One room-wide reservation survives beat transitions. A dead or interrupted
  // caster still leaves a gap. All timers use the hostile simulation clock.
  #powerOwner?: EnemyState;
  #nextPowerAt=0;
  #breaks:EnemyEvent[]=[];
  readonly #powerBlocked:EnemySystemOptions['powerBlocked'];

  #linkedAlly(caster:EnemyState,ally?:EnemyState):ally is EnemyState {
    // Brood specialists can reinforce a ranked soldier. Never shield
    // a priority target, a guardian or another healer with the same power.
    const specialist = supportsAlly(caster.type);
    if (!ally || ally===caster || ally.fodder || ally.champion || ally.pod || ally.lesson) return false;
    if (specialist ? ally.priority || ally.type===caster.type : ally.elite) return false;
    return !ally.arrivalSwing&&!ally.withdrawing&&ally.health>0&&
      Math.hypot(ally.x-caster.x,ally.y-caster.y)<=300&&this.#canAttack?.(caster,ally)!==false;
  }

  #flankCompanion(enemy:EnemyState,player:EnemyPlayerState) {
    let leader:EnemyState|undefined,best=-Infinity;
    for(const ally of this.#enemies.values()){
      if(supportsAlly(ally.type)||!this.#linkedAlly(enemy,ally))continue;
      const score=Math.min(ally.health+ally.armor,190)-ally.attackDistance*.33;
      if(score>best){best=score;leader=ally;}
    }
    if(!leader || leader.attackDistance>315)return false;
    const angle=Math.atan2(leader.y-player.y,leader.x-player.x);
    const reach=enemy.type==='weaver'?193:243;
    const side=enemy.id%2?1:-1;
    const goal=this.#goalScratch;
    // Leave the central lane clear, including the player's shot at the
    // ally. A side step can break the tether by drawing it across cover.
    for(let i=0;i<2;i++){
      const bearing=angle+(i?-side:side)*.49;
      goal.x=player.x+Math.cos(bearing)*reach;
      goal.y=player.y+Math.sin(bearing)*reach;
      if(Math.hypot(goal.x-leader.x,goal.y-leader.y)>260||
         !this.#movementAllowed(enemy,goal.x,goal.y)||
         this.#canAttack?.({...goal,type:enemy.type},leader)===false)continue;
      const d=Math.hypot(goal.x-enemy.x,goal.y-enemy.y);
      this.#applySteering(enemy,player,goal.x,goal.y,enemy.speed*this.#movement*Math.min(1,d/25),false);
      return true;
    }
    return false;
  }

  #powerSnapshot(enemy:EnemyState):ElitePowerSnapshot {
    const power=enemy.elitePower!;
    const target=power.targetId===undefined?undefined:this.#enemies.get(power.targetId);
    return Object.freeze(target?{...power,x:enemy.x,y:enemy.y,endX:target.x,endY:target.y}
      :power.phase==='ready'?{...power,x:enemy.x,y:enemy.y}:{...power});
  }

  #powerEvent(enemy:EnemyState,broken=false,damage?:number):ElitePowerEvent {
    return freezeEvent({type:'elite-power',enemyId:enemy.id,enemyType:enemy.type,elite:enemy.elite,
      power:this.#powerSnapshot(enemy),
      broken:broken?true:undefined,damage});
  }

  #finishPower(enemy:EnemyState,events:EnemyEvent[]=this.#breaks){
    if(this.#powerOwner!==enemy)return;
    const power=enemy.elitePower!;
    if(supportPower(power.id)){
      if(power.id==='link'||power.phase==='warning')events.push(this.#powerEvent(enemy,true));
      power.targetId=undefined;
    }
    if(power.id==='charge'){
      enemy.pendingAttack=null;
      enemy.windupMs=enemy.chargeMs=0;
    }
    this.#powerOwner=undefined;
    this.#nextPowerAt=this.#readyTimeMs+950;
    power.phase='recovery';
    power.durationMs=power.remainingMs=powerRecoveryMs(power.id);
    enemy.velocityX=enemy.velocityY=enemy.decisionCooldownRemainingMs=0;
  }

  #advancePower(enemy:EnemyState,player:EnemyPlayerState,ms:number,events:EnemyEvent[]){
    const power=enemy.elitePower!;
    power.remainingMs=Math.max(0,power.remainingMs-ms);
    if(power.phase==='ready')return;
    if(power.phase==='recovery'){
      if(!power.remainingMs){
        const delay=SPECIES_POWER[enemy.type]?.cooldownMs??5800;
        enemy.elitePower=readyPower(power.id,enemy,delay);
      }
      return;
    }
    if(this.#powerBlocked?.(enemy.id)||this.#combatants.some(other=>other.champion)||this.#launched?.(enemy.id)||
       enemy.speed===0||enemy.stunRemainingMs>0){
      this.#finishPower(enemy,events);
      return;
    }
    if(power.id==='charge'){
      // Use the native windup, swept contact, wall collision and charge clock.
      if(enemy.pendingAttack==='charge')power.remainingMs=enemy.windupMs;
      else if(enemy.chargeMs>0){
        power.phase='active';
        power.durationMs=ENEMY_ATTACK_SHAPES.chargeDurationMs;
        power.remainingMs=enemy.chargeMs;
      }else this.#finishPower(enemy,events);
      return;
    }
    const ally=power.targetId===undefined?undefined:this.#enemies.get(power.targetId);
    if(supportPower(power.id)&&!this.#linkedAlly(enemy,ally)){
      this.#finishPower(enemy,events);
      return;
    }
    if(power.remainingMs>0)return;
    if(power.phase==='active'){
      this.#finishPower(enemy,events);
      return;
    }
    power.phase='active';
    power.remainingMs=power.durationMs=activePowerMs(power.id);
    if(power.id==='mend'&&ally){
      // A single, interruptible pulse. Never mend broken armour or revive.
      const amount=Math.min(ally.maxHealth-ally.health,ally.maxHealth*.28,enemy.elite?72:46);
      if(amount>0){
        ally.health+=amount;
        events.push(freezeEvent({type:'brood-heal',enemyId:enemy.id,enemyType:'choir',
          targetId:ally.id,x:ally.x,y:ally.y,amount}));
      }
    }
    const hit=!supportPower(power.id)&&pulseContains(power,player)&&
      ((power.id!=='lance'&&enemy.type!=='bell')||this.#canAttack?.({...power,type:enemy.type},player)!==false);
    events.push(this.#powerEvent(enemy,false,hit?enemy.contactDamage:undefined));
  }

  #tryPower(enemy:EnemyState,player:EnemyPlayerState,events:EnemyEvent[]):boolean {
    const ready=enemy.elitePower!;
    const backline = supportsAlly(enemy.type);
    if(ready.remainingMs||this.#powerOwner||this.#readyTimeMs<this.#nextPowerAt||
      this.#powerBlocked?.(enemy.id)||this.#combatants.some(other=>other.champion)||this.#launched?.(enemy.id)||
      enemy.arrivalSwing||enemy.openingVolley||enemy.chargeMs||enemy.pendingAttack||
      this.#blackboard.chargeWindupCount||!backline&&this.#blackboard.rangedWindupCount)return false;
    const distance=enemy.attackDistance,id=ready.id;
    // The target of a support strand is the ally. The caster can stay
    // behind cover if the strand itself has an unobstructed path.
    if(distance>380 || !backline && (Math.abs(player.y-enemy.y)>RANGED_WINDUP_MAX_DY ||
      this.#canAttack?.(enemy,player)===false))return false;
    const durationMs=SPECIES_POWER[enemy.type]?.windupMs??(id==='charge'?1100:id==='link'?300:1000);
    const power:ElitePower={id,phase:'warning',remainingMs:durationMs,durationMs,x:enemy.x,y:enemy.y};
    if(supportPower(id)){
      let closest:EnemyState|undefined,best=Infinity;
      for(const ally of this.#enemies.values()){
        const d=Math.hypot(ally.x-enemy.x,ally.y-enemy.y);
        if(d>260 || !this.#linkedAlly(enemy,ally))continue;
        if(id==='mend' && ally.health>=ally.maxHealth)continue;
        // The Weaver guards its nearest neighbour. The Choir seeks a wound.
        const wound=Math.min(ally.maxHealth-ally.health, ally.maxHealth*.28, enemy.elite?72:46);
        const score=id==='mend'?-wound*Math.min(1,ally.health/36):d;
        if(score<best){closest=ally;best=score;}
      }
      if(!closest)return false;
      power.targetId=closest.id;
    }else{
      const radius=player.radius??DEFAULT_PLAYER_RADIUS;
      if(id==='ring'){
        const band=ringBand(enemy.type);
        power.innerRadius=band.innerRadius;power.outerRadius=band.outerRadius;
        if(!pulseContains(power,player))return false;
      }else if(id==='lance'){
        if(distance<100||this.#rangedStartGapMs)return false;
        const end=lanceEnd(enemy,player,(a,b)=>this.#canAttack?.({...a,type:'spitter'},b)!==false);
        power.endX=end.x;power.endY=end.y;power.width=lanceWidth(enemy.type);
      }else{
        const travel=chargeReach(enemy.type)*this.#movement;
        if(distance<110||distance>travel||!this.#movementAllowed(enemy,player.x,player.y))return false;
        power.width=2*(enemy.radius+radius);
      }
      if(!hasEscape(power,player,to=>this.#movementAllowed(enemy,to.x,to.y,player.x,player.y,radius)&&
        !this.#combatants.some(other=>(other.meleePhase==='windup'||other.meleePhase==='strike')&&
          meleeStrikeContains(other.meleeShape,other.meleeOriginX,other.meleeOriginY,other.meleeAngle,to.x,to.y,radius)))) {
        // Find another bearing if every sidestep is obstructed. Never hold
        // a silent beam on a player tucked into a recess indefinitely.
        if (enemy.type==='siren' && !enemy.repositionRemainingMs) {
          this.#beginReposition(enemy,player);
          ready.remainingMs=600;
        }
        return false;
      }
    }
    const attack=id==='charge'?'charge':id==='lance'?'ranged':'melee';
    // A strand only affects an ally. Testing the caster's unused melee
    // arc against the marine's exits can suppress the entire heal window.
    // The global power slot still permits just one channel at a time.
    if(!backline && this.#canCommit?.(enemy,player,this.#enemies.values(),attack)===false)return false;
    this.#powerOwner=enemy;
    enemy.elitePower=power;
    enemy.readyBehaviour=enemy.commitmentDeniedAt=undefined;
    enemy.velocityX=enemy.velocityY=0;
    enemy.decisionCooldownRemainingMs=0;
    if(!backline)this.#meleeStartGapMs=SWARM_MELEE_START_GAP_MS;
    if(id==='charge')this.#beginCharge(enemy,player,durationMs,6000,events);
    else{
      if(id==='ring'){enemy.alpha=1;enemy.camouflageState='revealed';}
      events.push(this.#powerEvent(enemy));
    }
    return true;
  }

  #beginCharge(enemy:EnemyState,aim:TacticalPoint,windup:number,cooldown:number,events:EnemyEvent[]){
    enemy.firstWardenCharge=undefined;enemy.commitmentDeniedAt=undefined;
    enemy.windupOriginX=enemy.x;enemy.windupOriginY=enemy.y;
    this.#meleeStartGapMs=SWARM_MELEE_START_GAP_MS;
    enemy.chargeHit=false;enemy.windupMs=enemy.windupDurationMs=windup;enemy.pendingAttack='charge';
    this.#blackboard.chargeWindupCount++;
    this.#blackboard.soleChargeWindupId=this.#blackboard.chargeWindupCount===1?enemy.id:-1;
    enemy.lockX=aim.x-enemy.x;enemy.lockY=aim.y-enemy.y;
    enemy.specialCooldownMs=cooldown;enemy.velocityX=enemy.velocityY=0;
    events.push(freezeEvent({type:'attack-warning',elite:enemy.elite,...(enemy.elitePower?{empowered:true}:{}),
      enemyId:enemy.id,enemyType:enemy.type,x:enemy.x,y:enemy.y,targetX:aim.x,targetY:aim.y,durationMs:windup}));
  }

  #collectAttacks(
    enemy: EnemyState,
    player: EnemyPlayerState,
    events: EnemyEvent[],
  ): void {
    const drillsActive=Boolean(this.#drillsActive?.()),roomDepth=this.#roomDepth?.()??3;
    this.#tacticalSubject=enemy;this.#tacticalPlayer=player;
    const distance = Math.hypot(player.x - enemy.x, player.y - enemy.y);
    const playerRadius = player.radius ?? DEFAULT_PLAYER_RADIUS;
    if(enemy.windupMs>0||enemy.meleePhase!=='approach'||this.#meleeStartGapMs>0)return;
    if(enemy.elitePower&&(enemy.elitePower.phase!=='ready'||this.#tryPower(enemy,player,events)))return;
    if(enemy.openingVolley&&distance<=340&&Math.abs(player.y-enemy.y)<=(enemy.openingVolley==='lead-marine-wide'?130:RANGED_WINDUP_MAX_DY-10)){
      if(this.#rangedStartGapMs>0||!this.#permitsAttack(enemy,player,'ranged'))return;
      const leading=typeof enemy.openingVolley==='string';
      let target=typeof enemy.openingVolley==='string'?player:enemy.openingVolley;
      enemy.openingSpitSpread=enemy.openingVolley==='lead-marine-wide'?.44:undefined;
      if(leading){
        const horizon=Math.min(enemy.openingSpitSpread?1.15:.8,
          this.#spitWindupMs/1000+distance/ENEMY_ATTACK_SHAPES.spitterProjectileSpeed);
        const vx=player.vx??0,vy=player.vy??0,pace=Math.min(1,220/(Math.hypot(vx,vy)||1));
        const lead={x:player.x+vx*horizon*pace,y:player.y+vy*horizon*pace};
        if(this.#canAttack?.(enemy,lead)!==false)target=lead;
      }
      enemy.openingVolley=undefined;
      this.#windUpSpit(enemy,target,events);
      return;
    }
    const obstacleAim=enemy.champion==='warden'&&enemy.specialCooldownMs===0
      ?this.#chargeObstacleAim?.(enemy.id,enemy,player):undefined;
    if(this.#balance.specials&&(enemy.champion==='warden'||enemy.role===undefined&&enemy.type==='brute'&&enemy.elite)&&
       enemy.specialCooldownMs===0&&(obstacleAim||distance>110&&distance<340&&Math.abs(player.y-enemy.y)<=144)&&
       this.#canAttack?.(enemy,obstacleAim??player)!==false){
     if(!this.#permitsAttack(enemy,player,'charge'))return;
     if(enemy.firstWardenCharge&&!obstacleAim&&distance>240)return;
     const openingAim=obstacleAim??(enemy.firstWardenCharge?this.#wardenOpeningAim?.(enemy,player):undefined);
     if(enemy.firstWardenCharge&&!openingAim&&distance>200)return;
     const windup=enemy.champion==='warden'?850:this.#balance.chargeWindupMs??850,cooldown=enemy.champion==='warden'?4600:this.#balance.chargeCooldownMs??4600;
     let aim=openingAim??player;
     if(!enemy.champion&&!drillsActive&&!enemy.lesson){
       computeEliteBruteChargeAimInto(enemy,player,this.#blackboard,this.#tacticalCanMove,this.#aimScratch);aim=this.#aimScratch;
     }
     this.#beginCharge(enemy,aim,windup,cooldown,events);
     return;
    }
    if(enemy.meleePhase!=='approach'||this.#launched?.(enemy.id))return;
    const melee=MELEE_ATTACKS[enemy.type];
    const pressureAvailable=melee.heavy?this.#heavyMeleeActive<1:this.#smallMeleeActive<this.#windups;
    const crawlerSlots=!swarms(enemy.type)||this.#smallMeleeActive<this.#crawlerBiteCap||
      this.#blackboard.crawlerBiterCount<this.#crawlerBiteCap;
    const corner=this.#stalkerCorners.get(enemy);
    const contact=enemy.radius+playerRadius;
    if(corner?.rounding&&corner.flank&&!enemy.attackSlot&&this.#enemies.size===1&&
      (player.vx??0)===0&&(player.vy??0)===0&&
      Math.hypot(player.x-corner.player.x,player.y-corner.player.y)<=enemy.radius/2&&
      distance>0&&distance<=contact+2&&this.#canAttack?.(enemy,player)!==false){
      // A marine-sized recess can leave no legal exit ray at all. In that case
      // the default exit wedge must not exclude the only body-clear contact.
      const angle=Math.atan2(enemy.y-player.y,enemy.x-player.x);
      const radius=contact+.25;
      const berthX=player.x+Math.cos(angle)*radius,berthY=player.y+Math.sin(angle)*radius;
      if(this.#movementAllowed(enemy,berthX,berthY)&&!Array.from({length:16},(_,i)=>i).some(i=>{
        const ray=(player.angle??0)+i*Math.PI/8;
        return this.#movementAllowed(enemy,player.x+Math.cos(ray)*110,player.y+Math.sin(ray)*110,
          player.x,player.y,playerRadius);
      })){
        enemy.attackSlot=Object.freeze({angle,radius});
      }
    }
    if(distance<=melee.engageRange*(enemy.champion?BOSS_BODIES[enemy.champion].rankScale:1)+(enemy.champion?0:enemy.radius-ENEMIES[enemy.type].radius)+playerRadius&&enemy.attackSlot&&enemy.chargeMs===0&&enemy.contactCooldownRemainingMs===0&&this.#meleeStartGapMs===0&&pressureAvailable&&crawlerSlots&&this.#canAttack?.(enemy,player)!==false&&this.#permitsAttack(enemy,player,'melee',true)){
      enemy.commitmentDeniedAt=undefined;
      this.#stalkerCorners.delete(enemy);
      enemy.meleePhase='windup';enemy.meleeProgress=0;enemy.meleeFacingLocked=false;enemy.lungeStep=0;
      this.#aimMelee(enemy,player,true);
      if((enemy.followUpUntil??Infinity)<=this.#readyTimeMs)enemy.followUpUntil=undefined;
      enemy.meleeDurationMs=enemy.meleeRemainingMs=this.#meleeWindup(enemy);
      if(this.#blackboard.latestMeleeWindupMs>0)enemy.meleeRemainingMs=Math.max(enemy.meleeRemainingMs,this.#blackboard.latestMeleeWindupMs+SWARM_MELEE_FINISH_GAP_MS);
      this.#blackboard.latestMeleeWindupMs=Math.max(this.#blackboard.latestMeleeWindupMs,enemy.meleeRemainingMs);
      if(swarms(enemy.type))this.#blackboard.crawlerBiterCount++;
      enemy.meleeDurationMs=enemy.meleeRemainingMs;
      if(enemy.meleeDurationMs<=melee.lockLeadMs)enemy.meleeFacingLocked=true;
      enemy.contactCooldownRemainingMs=0;enemy.velocityX=enemy.velocityY=0;enemy.yieldMs=0;enemy.blockedMs=0;
      this.#meleeStartGapMs=SWARM_MELEE_START_GAP_MS;
      if(melee.heavy)this.#heavyMeleeActive++;else this.#smallMeleeActive++;
      events.push(this.#meleeWarning(enemy));
      return;
    }

    if (
      shoots(enemy.type) &&
      distance >= attackRange(enemy.type) &&
      distance <= SPITTER_ATTACK_MAX_RANGE &&
      Math.abs(player.y - enemy.y) <= RANGED_WINDUP_MAX_DY &&
      enemy.rangedCooldownRemainingMs === 0 && this.#canAttack?.(enemy,player)!==false
    ) {
      if(this.#rangedStartGapMs>0||!this.#permitsAttack(enemy,player,'ranged'))return;
      if(this.#balance.specials||this.#canCommit||enemy.type!=='spitter'){
        // A salvo always centres on the actual bearing. Leading would sweep
        // a quill into the painted safe lane, or move an impact off the deck.
        if(enemy.type==='spitter'&&!drillsActive&&!enemy.lesson){
          computeSpitterLeadAimInto(enemy,player,this.#blackboard,this.#spitWindupMs,ENEMY_ATTACK_SHAPES.spitterProjectileSpeed,this.#readySeed,roomDepth,this.#tacticalCanAttack,this.#aimScratch);
          this.#windUpSpit(enemy,this.#aimScratch,events);
        }else this.#windUpSpit(enemy,player,events);
        return;
      }
      events.push(
        freezeEvent({
          type: 'hazard-attack',
          elite: enemy.elite,
          enemyId: enemy.id,
          enemyType: enemy.type,
          damage: enemy.contactDamage,
          sourceX: enemy.x,
          sourceY: enemy.y,
          targetX: player.x,
          targetY: player.y,
        }),
      );
      this.#beginReposition(enemy,player);enemy.rangedCooldownRemainingMs = ENEMIES[enemy.type].attackCooldownMs;
    }
  }

  startOpeningVolley(id:number,target:{x:number;y:number},player?:{x:number;y:number}):readonly EnemyEvent[] {
    const enemy=this.#enemies.get(id);
    if(!enemy||enemy.withdrawing||enemy.type!=='spitter'||enemy.pendingAttack)return [];
    if(this.#powerOwner||enemy.elitePower?.phase==='recovery'){enemy.openingVolley=target;return [];}
    let activeOther=false;for(const other of this.#enemies.values())if(other.id!==id&&other.health>0&&other.windupMs>0&&(other.pendingAttack==='spit'||other.pendingAttack==='charge')){activeOther=true;break;}
    if(activeOther||(player&&(Math.hypot(player.x-enemy.x,player.y-enemy.y)>340||Math.abs(player.y-enemy.y)>RANGED_WINDUP_MAX_DY-10))){
      enemy.openingVolley=target;
      return [];
    }
    const events:EnemyEvent[]=[];
    this.#windUpSpit(enemy,target,events);
    return events;
  }

  #windUpSpit(enemy:EnemyState,target:{x:number;y:number},events:EnemyEvent[]):void {
    enemy.commitmentDeniedAt=undefined;
    this.#meleeStartGapMs=SWARM_MELEE_START_GAP_MS;
    this.#rangedStartGapMs=220;
    this.#blackboard.rangedWindupCount++;
    this.#blackboard.soleRangedWindupId=this.#blackboard.rangedWindupCount===1?enemy.id:-1;
    const durationMs=enemy.type==='quillback'?QUILL_WINDUP_MS:enemy.type==='mortar'?MORTAR_WINDUP_MS:
      enemy.openingSpitSpread?850:this.#spitWindupMs;
    enemy.windupMs=enemy.windupDurationMs=durationMs;
    enemy.windupOriginX=enemy.x;enemy.windupOriginY=enemy.y;
    enemy.pendingAttack='spit';
    enemy.lockX=target.x;enemy.lockY=target.y;
    enemy.rangedCooldownRemainingMs=ENEMIES[enemy.type].attackCooldownMs+durationMs;
    enemy.velocityX=enemy.velocityY=0;
    events.push(freezeEvent({type:'attack-warning',elite:enemy.elite,enemyId:enemy.id,enemyType:enemy.type,
      x:enemy.x,y:enemy.y,targetX:target.x,targetY:target.y,durationMs,spread:enemy.openingSpitSpread}));
  }

  #cancelDisplacedWindup(enemy:EnemyState):void {
    const power=enemy.elitePower;
    if(power?.phase==='warning'&&Math.hypot(enemy.x-power.x,enemy.y-power.y)>=18)this.#finishPower(enemy);
    if(enemy.windupMs<=0||enemy.champion)return;
    const ox=enemy.windupOriginX??enemy.x,oy=enemy.windupOriginY??enemy.y;
    if(Math.hypot(enemy.x-ox,enemy.y-oy)<18)return;
    enemy.windupMs=0;
    enemy.pendingAttack=null;
    enemy.openingSpitSpread=undefined;
    enemy.rangedCooldownRemainingMs=Math.min(enemy.rangedCooldownRemainingMs,650);
    enemy.specialCooldownMs=Math.min(enemy.specialCooldownMs,1200);
    enemy.decisionCooldownRemainingMs=0;
  }

  #advanceKnockback(enemy: EnemyState, deltaMs: number): void {
    if (deltaMs <= 0) return;
    const dt = deltaMs / 1_000;
    const decay = Math.exp(-KNOCKBACK_DECAY * dt);
    const displacementScale = (1 - decay) / KNOCKBACK_DECAY;
    const totalX = enemy.knockbackVx * displacementScale;
    const totalY = enemy.knockbackVy * displacementScale;
    enemy.knockbackVx *= decay;
    enemy.knockbackVy *= decay;
    const totalDistance = Math.hypot(totalX, totalY);
    if (totalDistance > 0) {
      const steps = Math.max(1, Math.ceil(totalDistance / 8));
      const stepX = totalX / steps;
      const stepY = totalY / steps;
      for (let i = 0; i < steps; i++) {
        const targetX = this.#coordinate(enemy.x + stepX, WORLD_WIDTH);
        const targetY = this.#coordinate(enemy.y + stepY, WORLD_HEIGHT);
        if (targetX !== enemy.x && targetY !== enemy.y && this.#movementAllowed(enemy, targetX, targetY)) {
          enemy.x = targetX;
          enemy.y = targetY;
          continue;
        }
        const slideX = targetX !== enemy.x && this.#movementAllowed(enemy, targetX, enemy.y);
        const slideY = targetY !== enemy.y && this.#movementAllowed(enemy, enemy.x, targetY);
        if (slideX) {
          enemy.x = targetX;
          enemy.knockbackVy = 0;
        } else if (slideY) {
          enemy.y = targetY;
          enemy.knockbackVx = 0;
        } else {
          enemy.knockbackVx = 0;
          enemy.knockbackVy = 0;
          break;
        }
      }
      if (enemy.knockbackCancelAttack) this.#cancelDisplacedWindup(enemy);
    }
    if (Math.hypot(enemy.knockbackVx, enemy.knockbackVy) < KNOCKBACK_STOP_SPEED) {
      enemy.knockbackVx = 0;
      enemy.knockbackVy = 0;
      enemy.knockbackCancelAttack = false;
    }
  }

  #applyKnockback(
    enemy: EnemyState,
    knockback: Readonly<{ x: number; y: number }>|undefined,
    cancelAttack:boolean,
  ): Readonly<{ x: number; y: number }> {
    if (
      enemy.pod || !knockback ||
      !Number.isFinite(knockback.x) ||
      !Number.isFinite(knockback.y)
    ) {
      return Object.freeze({ x: 0, y: 0 });
    }
    const magnitude = Math.hypot(knockback.x, knockback.y);
    if (magnitude === 0) return Object.freeze({ x: 0, y: 0 });
    if (cancelAttack) {
      this.#cancelMelee(enemy);
      if (enemy.windupOriginX === undefined) enemy.windupOriginX = enemy.x;
      if (enemy.windupOriginY === undefined) enemy.windupOriginY = enemy.y;
    }
    if (enemy.broodRemainingMs > 0) { enemy.broodRemainingMs = 0; enemy.specialCooldownMs = 4000; }
    const clampedMagnitude = Math.min(magnitude, MAX_KNOCKBACK);
    const resistance = knockbackResistance(enemy);
    const appliedX = (knockback.x / magnitude) * clampedMagnitude * resistance;
    const appliedY = (knockback.y / magnitude) * clampedMagnitude * resistance;
    // Convert total desired displacement into exponentially damped velocity so ∫v dt = appliedKnockback.
    let nextVx = enemy.knockbackVx + appliedX * KNOCKBACK_DECAY;
    let nextVy = enemy.knockbackVy + appliedY * KNOCKBACK_DECAY;
    const maxSpeed = MAX_KNOCKBACK * KNOCKBACK_DECAY;
    const nextSpeed = Math.hypot(nextVx, nextVy);
    if (nextSpeed > maxSpeed) {
      const scale = maxSpeed / nextSpeed;
      nextVx *= scale;
      nextVy *= scale;
    }
    enemy.knockbackVx = nextVx;
    enemy.knockbackVy = nextVy;
    enemy.knockbackCancelAttack = enemy.knockbackCancelAttack || cancelAttack;
    return Object.freeze({ x: appliedX, y: appliedY });
  }

  #damageResult(
    applied: boolean,
    absorbedByArmor: number,
    healthDamage: number,
    died: boolean,
    appliedKnockback: Readonly<{ x: number; y: number }>,
    events: EnemyEvent[],
    shellGuard?: true,
    overkill = 0,
  ): DamageResult {
    this.#cachedSnapshot=null;
    return Object.freeze({
      applied,
      shellGuard,
      overkill,
      absorbedByArmor,
      healthDamage,
      died,
      appliedKnockback: Object.freeze({ ...appliedKnockback }),
      events: freezeEvents(events),
    });
  }

  #publish(events: readonly EnemyEvent[]): void {
    if (events.length === 0 || this.#listeners.size === 0) return;
    for (const event of events) {
      for (const listener of [...this.#listeners]) {
        try {
          listener(event);
        } catch {
          // Scene/HUD adapters cannot roll back deterministic simulation state.
        }
      }
    }
  }
}
