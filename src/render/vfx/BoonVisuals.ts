import { ARC_STEP_SECONDS, type ElementalImpact, type FlightVisitor } from '../../game/roguelike/elementalImpact';
import { EvolutionArt } from './EvolutionArt';
import * as T from 'three';
import type { DepthGame, GameEffect } from '../../DepthGame';
import type { BoonEffect, BoonSiteVisitor } from '../../game/roguelike/ElementalRuntime';
import { FRAGMENTATION_MIN_DOT, statValue } from '../../game/roguelike/boonStats';
import { BOON_META, type DivisionId } from '../../game/roguelike/divisions';
import type { BoonVisualMeta } from '../../game/roguelike/boonMeta';
import { AUGMENT_BOONS } from '../../game/abilities/augmentCatalog';
import type { MutationId } from '../../game/roguelike/types';
import { authoredVariation as noise } from '../abilities/GraphicLanguage';
import { UNIT } from '../abilities/types';
import { BoonBatch, Cut } from './BoonBatch';
import { BOON_PALETTE, VITALITY_ROSE } from './BoonPalette';
import { BoonMeshPool, type BoonMeshSpawn } from './BoonMeshPool';
import { CelFlipbookPool, type CelFlipbookSpawn } from './CelFlipbookPool';
import { CelParticlePool, type CelParticleSpawn } from './CelParticlePool';
import { CelRibbonPool } from './CelRibbonPool';
import { loadCelVfxAtlas } from './CelVfxAssets';
import {
  spawnArcHeroBurst,
  spawnArcHeroLink,
  spawnCryoHeroBurst,
  spawnOrdnanceHeroBurst,
  spawnPyroHeroBurst,
  type HeroCelSink,
} from './heroCelFx';
import {
  spawnArcCelBurst,
  spawnCryoCelBurst,
  spawnLogisticsCelBurst,
  spawnOrdnanceCelCrush,
  spawnPyroCelBurst,
  spawnPyroCelPillar,
  CEL_LOG,
} from './divisionCelFx';
import { ShellMode } from './VolumetricVfxShaders';
import { Cadence, createEscalationProfile, resolveEscalation } from './BoonEscalation';
import {
  drawCryoBurst,
  drawCryoFlight,
  drawCryoSite,
  drawFocusBreakMark,
  isCryoProtocolId,
  spawnCryoBreakup3D,
} from './cryoFx';
import {
  drawPyroBurst,
  drawPyroFlight,
  drawPyroLink,
  drawPyroProtocol,
  drawPyroSite,
  isPyroProtocolId,
  type PyroDrawContext,
} from './pyroFx';
import {
  drawArcBurst,
  drawArcFlight,
  drawArcProtocol,
  drawArcSite,
  drawRodAnchor,
  drawThunderheadChargeCue,
  isArcProtocolId,
  type ArcDrawContext,
} from './arcFx';
import {
  drawBullRushCue,
  drawDemolitionSite,
  drawOrdnanceBurst,
  drawStampedeFlight,
  isOrdnanceBurstId,
  type OrdnanceDrawContext,
} from './ordnanceFx';
import {
  drawLogisticsBurst,
  emitSpecializationImpact,
  isLogisticsOrStationId,
  renderLiveSuitStates,
  renderLogisticsSites,
  type LogisticsDrawContext,
} from './logisticsFx';
import type { WeaponSpecId } from '../../game/combat/CombatSystem';
import { gunFlightLift } from '../motion/Tumble';

export interface BoonFeedback {
  flash(
    x: number,
    y: number,
    z: number,
    color: number,
    intensity: number,
    radius: number,
    duration: number,
    priority: number,
  ): void;
  shockwave(x: number, z: number, radius: number, strength: number, duration: number): void;
  heat(x: number, z: number, radius: number, strength: number, duration: number): void;
  implode?(x: number, z: number, radius: number, strength: number, duration: number): void;
  bounce?(x: number, z: number, radius: number, colorHex: number, strength: number, duration: number): void;
}

const ice = new T.Color(BOON_PALETTE.cryo.primary),
  frost = new T.Color(BOON_PALETTE.cryo.core),
  iceRim = new T.Color(BOON_PALETTE.cryo.rim);
const fire = new T.Color(BOON_PALETTE.pyro.primary),
  gold = new T.Color(BOON_PALETTE.pyro.core),
  emberRim = new T.Color(BOON_PALETTE.pyro.rim);
const arc = new T.Color(BOON_PALETTE.arc.primary),
  bolt = new T.Color(BOON_PALETTE.arc.core),
  arcRim = new T.Color(BOON_PALETTE.arc.rim);
const ordnance = new T.Color(BOON_PALETTE.breacher.primary),
  ordnanceCore = new T.Color(BOON_PALETTE.breacher.core);
const suit = new T.Color(BOON_PALETTE.logistics.primary),
  rose = new T.Color(VITALITY_ROSE);

const colors: Record<BoonEffect, T.Color> = {
  frost: ice,
  arc,
  burn: fire,
  impact: ordnance,
  leech: rose,
  shield: suit,
  overload: ordnance,
  poison: suit,
  charge: arc,
  blast: ordnance,
  combustion: fire,
  shatter: frost,
  field: ice,
};
const divisions: Record<DivisionId, T.Color> = {
  breacher: ordnance,
  cryo: ice,
  pyro: fire,
  arc,
  logistics: suit,
};
const divisionHex: Record<DivisionId, number> = {
  breacher: BOON_PALETTE.breacher.primary,
  cryo: BOON_PALETTE.cryo.primary,
  pyro: BOON_PALETTE.pyro.primary,
  arc: BOON_PALETTE.arc.primary,
  logistics: BOON_PALETTE.logistics.primary,
};
const divisionRimHex: Record<DivisionId, number> = {
  breacher: BOON_PALETTE.breacher.rim,
  cryo: BOON_PALETTE.cryo.rim,
  pyro: BOON_PALETTE.pyro.rim,
  arc: BOON_PALETTE.arc.rim,
  logistics: BOON_PALETTE.logistics.rim,
};
const lifetime: Record<BoonEffect, number> = {
  frost: 0.39,
  arc: 0.34,
  burn: 0.46,
  impact: 0.28,
  leech: 0.56,
  shield: 0.52,
  overload: 0.54,
  poison: 0.63,
  charge: 0.48,
  blast: 0.5,
  combustion: 0.62,
  shatter: 0.62,
  field: 0.36,
};
const tau = Math.PI * 2;
const fragmentHalfAngle = Math.acos(FRAGMENTATION_MIN_DOT);
const returnLength = statValue('return-stroke', 'length', 1) / UNIT;
const ventLength = statValue('flash-vent', 'tailLength', 1) / UNIT;
const ease = (t: number) => 1 - (1 - t) ** 3;
const fraction = (t: number) => t - Math.floor(t);

const enum Priority {
  Utility,
  Contact,
  Area,
  Protocol,
  Link,
}

class Burst {
  kind: BoonEffect = 'impact';
  x = 0;
  z = 0;
  u = 0;
  v = 0;
  radius = 0;
  seed = 0;
  age = 0;
  life = 0;
  rank = 0;
  linked = false;
  impact = false;
  lit = false;
  meshSpawned = false;
  healthRestore?: boolean;
  protocol?: GameEffect['protocol'];
  meta?: BoonVisualMeta;
  victims?: readonly { readonly x: number; readonly z: number }[];
  primary = ice;
  secondary = ice;
  primaryHex = BOON_PALETTE.cryo.primary;
  rimHex = BOON_PALETTE.cryo.rim;
  angle = 0;
  singular = false;
  jet = 0;
}

/** Optional deterministic showcase primitive entry (used solely by ?debug=1 capture fixtures). */
export interface ShowcaseCutEntry {
  cut: Cut;
  layer: 'deck' | 'air';
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  color: number;
  alpha: number;
  angle?: number;
  phase?: number;
  hdr?: number;
}

/** Fixed event slots, independent of bullet tracers. Reserve the paths of confirmed
 * links before spending any of the remaining vertices on airborne fragments. */
export class BoonVisuals {
  readonly batch: BoonBatch;
  readonly meshPool: BoonMeshPool;
  readonly celFlipbooks: CelFlipbookPool;
  readonly celParticles: CelParticlePool;
  readonly celRibbons: CelRibbonPool;
  readonly evolution: EvolutionArt;
  private readonly sparks = Array.from({ length: 6 }, () => ({ a: new T.Vector3(), b: new T.Vector3(), age: 1, seed: 0 }));
  private nextSpark = 0;
  private frameFlashes = 0;
  private frameDistortions = 0;
  private readonly slots = Array.from({ length: 48 }, () => new Burst());
  private count = 0;
  private time = 0;
  private serial = 0;
  private low = false;
  private calm = false;
  private frustum?: T.Frustum;
  private readonly bounds = new T.Sphere();
  private readonly escalation = createEscalationProfile();
  private readonly cryoFeedback = {
    flash: (x: number, y: number, z: number, color: number, intensity: number, radius: number, duration: number, priority: number) =>
      this.emitFlash(x, y, z, color, intensity, radius, duration, priority),
    shock: (x: number, z: number, radius: number, strength: number, duration: number, heat = false) =>
      this.emitShock(x, z, radius, strength, duration, heat),
  };
  private readonly pyroCtx: PyroDrawContext = {
    batch: undefined as unknown as BoonBatch,
    meshPool: undefined,
    cel: undefined,
    feedback: {
      flash: (x, y, z, color, intensity, radius, duration, priority) =>
        this.emitFlash(x, y, z, color, intensity, radius, duration, priority),
      shock: (x, z, radius, strength, duration, heat = false) =>
        this.emitShock(x, z, radius, strength, duration, heat),
    },
    time: 0,
    low: false,
    calm: false,
    spawn3D: false,
  };
  private readonly arcCtx: ArcDrawContext = {
    batch: undefined as unknown as BoonBatch,
    meshPool: undefined,
    cel: undefined,
    feedback: {
      flash: (x, y, z, color, intensity, radius, duration, priority) =>
        this.emitFlash(x, y, z, color, intensity, radius, duration, priority),
      shock: (x, z, radius, strength, duration, heat = false) =>
        this.emitShock(x, z, radius, strength, duration, heat),
    },
    time: 0,
    low: false,
    calm: false,
    spawn3D: false,
  };
  private readonly heroCel: HeroCelSink = {
    low: false,
    calm: false,
    spawnMesh: undefined,
    spawnFlipbook: () => false,
    spawnParticle: () => false,
    ribbons: undefined as unknown as CelRibbonPool,
    flash: (x, y, z, color, intensity, radius, duration, priority) =>
      this.emitFlash(x, y, z, color, intensity, radius, duration, priority),
    bounce: (x, z, radius, colorHex, strength, duration) =>
      this.feedback.bounce?.(x, z, radius, colorHex, strength, duration),
    shock: (x, z, radius, strength, duration, heat = false) =>
      this.emitShock(x, z, radius, strength, duration, heat),
  };
  private readonly ordCtx: OrdnanceDrawContext = {
    batch: undefined as unknown as BoonBatch,
    meshPool: undefined,
    cel: undefined,
    feedback: {
      flash: (x, y, z, color, intensity, radius, duration, priority) =>
        this.emitFlash(x, y, z, color, intensity, radius, duration, priority),
      shock: (x, z, radius, strength, duration, heat = false) =>
        this.emitShock(x, z, radius, strength, duration, heat),
    },
    time: 0,
    low: false,
    calm: false,
    spawn3D: false,
  };
  private readonly logCtx: LogisticsDrawContext = {
    batch: undefined as unknown as BoonBatch,
    meshPool: undefined,
    cel: undefined,
    feedback: {
      flash: (x, y, z, color, intensity, radius, duration, priority) =>
        this.emitFlash(x, y, z, color, intensity, radius, duration, priority),
      shock: (x, z, radius, strength, duration, heat = false) =>
        this.emitShock(x, z, radius, strength, duration, heat),
    },
    time: 0,
    low: false,
    calm: false,
    spawn3D: false,
  };
  private escalationTier: 0 | 1 | 2 | 3 = 0;
  private primaryDivision?: DivisionId;
  private warningNearMarine = false;
  private readonly scratchColor = new T.Color();
  private readonly specBursts = Array.from({ length: 16 }, () => ({
    active: false, spec: 'deadeye' as WeaponSpecId, x: 0, y: 0.85, z: 0, angle: 0, radius: 0, isExplosion: false, heat: 0.75, age: 0, life: 0.26, spawned: false,
  }));
  private specCursor = 0;
  private readonly showcaseCuts: ShowcaseCutEntry[] = [];
  private showcaseLife = 0;

  constructor(
    scene: T.Scene,
    empty: T.Texture,
    private readonly feedback: BoonFeedback,
    maskTexture?: T.Texture,
  ) {
    this.batch = new BoonBatch(scene, empty);
    const initialMask = maskTexture ?? (this.batch.material.uniforms.boonMasks.value as T.Texture);
    if (maskTexture) this.batch.setMaskTexture(maskTexture);
    this.meshPool = new BoonMeshPool(scene, empty, initialMask);
    this.celFlipbooks = new CelFlipbookPool(scene, empty);
    this.celParticles = new CelParticlePool(scene, empty);
    this.celRibbons = new CelRibbonPool(scene, empty);
    this.heroCel.spawnMesh = spec => this.meshPool.spawn(spec);
    this.heroCel.spawnFlipbook = spec => this.celFlipbooks.spawn(spec);
    this.heroCel.spawnParticle = spec => this.celParticles.spawn(spec);
    this.heroCel.ribbons = this.celRibbons;
    this.arcCtx.cel = this.heroCel;
    this.pyroCtx.cel = this.heroCel;
    this.ordCtx.cel = this.heroCel;
    this.logCtx.cel = this.heroCel;
    this.pyroCtx.batch = this.batch;
    this.pyroCtx.meshPool = this.meshPool;
    this.arcCtx.batch = this.batch;
    this.arcCtx.meshPool = this.meshPool;
    this.ordCtx.batch = this.batch;
    this.ordCtx.meshPool = this.meshPool;
    this.logCtx.batch = this.batch;
    this.logCtx.meshPool = this.meshPool;
    this.evolution = new EvolutionArt(this.batch, this.meshPool, this.feedback, this.heroCel);
  }

  prepare(): Promise<void> {
    return Promise.all([
      this.meshPool.prepare(),
      loadCelVfxAtlas().then(tex => {
        if (tex) this.celFlipbooks.setAtlasTexture(tex);
      }),
    ]).then(() => undefined);
  }

  setMaskTexture(texture: T.Texture): void {
    this.batch.setMaskTexture(texture);
    this.meshPool.setMaskTexture(texture);
  }

  setOptions(low: boolean, reducedMotion: boolean, flashScale: number): void {
    this.low = low;
    this.calm = reducedMotion;
    this.meshPool.setOptions(low, reducedMotion, flashScale);
    this.celFlipbooks.setOptions(low, reducedMotion, flashScale);
    this.celParticles.setOptions(low, reducedMotion, flashScale);
    this.celRibbons.setOptions(low, reducedMotion, flashScale);
  }

  /** Build-level escalation & hostile warning state for Tier-3 whisper deck seal. */
  setBuildState(tier: 0 | 1 | 2 | 3, primaryDiv: DivisionId | undefined, warningNear: boolean): void {
    this.escalationTier = tier;
    this.primaryDivision = primaryDiv;
    this.warningNearMarine = warningNear;
  }

  /** Opt-in debug fixture helper to stage deterministic cut galleries without touching simulation. */
  stageShowcaseCuts(entries: readonly ShowcaseCutEntry[], duration = 1.5): void {
    this.showcaseCuts.length = 0;
    for (const e of entries) this.showcaseCuts.push(e);
    this.showcaseLife = duration;
  }

  spawnMesh(spec: BoonMeshSpawn): boolean {
    return this.meshPool.spawn(spec);
  }

  spawnCelFlipbook(spec: CelFlipbookSpawn): boolean {
    return this.celFlipbooks.spawn(spec);
  }

  spawnCelParticle(spec: CelParticleSpawn): boolean {
    return this.celParticles.spawn(spec);
  }

  get hasMotion(): boolean {
    return (
      this.evolution.active ||
      this.meshPool.hasMotion ||
      this.celFlipbooks.activeCount > 0 ||
      this.celParticles.activeCount > 0 ||
      this.celRibbons.activeCount > 0 ||
      this.count > 0 ||
      this.showcaseLife > 0 ||
      !this.batch.empty ||
      this.sparks.some(spark => spark.age < 0.16) ||
      this.specBursts.some(s => s.active)
    );
  }

  /** Record a timed Berth 13 weapon specialization impact/explosion burst so it persists across frames. */
  recordSpecBurst(spec: WeaponSpecId, x: number, y: number, z: number, angle: number, radius = 0, isExplosion = false, heat = 0.75): void {
    const s = this.specBursts[this.specCursor++ % this.specBursts.length];
    s.active = true;
    s.spec = spec;
    s.x = x; s.y = y; s.z = z;
    s.angle = angle;
    s.radius = radius;
    s.isExplosion = isExplosion;
    s.heat = heat;
    s.age = 0;
    s.life = isExplosion ? 0.36 : 0.26;
    s.spawned = false;
  }

  /** Throttled dynamic point-light flash + analytical bounce wave from boons (max 3/frame on High, 0 on Low). */
  private emitFlash(
    x: number,
    y: number,
    z: number,
    color: number,
    intensity: number,
    radius: number,
    duration: number,
    priority: number,
  ) {
    if (this.low || this.calm || priority < 1 || this.frameFlashes >= 3) return;
    this.frameFlashes++;
    this.feedback.flash(x, y, z, color, intensity, radius, duration, priority);
    if (priority >= 2) {
      this.feedback.bounce?.(x, z, Math.max(2.5, radius * 1.15), color, Math.min(1.0, intensity / 64), duration);
    }
  }

  /** Throttled distortion impulse from boons (max 2/frame on High, 0 on Low). */
  private emitShock(x: number, z: number, radius: number, strength: number, duration: number, heat = false) {
    if (this.low || this.calm || this.frameDistortions >= 2) return;
    this.frameDistortions++;
    if (heat) this.feedback.heat(x, z, radius, strength, duration);
    else this.feedback.shockwave(x, z, radius, strength, duration);
  }

  private tierFromMeta(meta: BoonVisualMeta | undefined, fallback: 0 | 1 | 2 | 3 | 4): 0 | 1 | 2 | 3 | 4 {
    return meta?.tier ?? fallback;
  }

  /** Cosmetic muzzle and contact snaps cannot displace a paid arc. */
  spark(a: T.Vector3, b: T.Vector3) {
    const spark = this.sparks[this.nextSpark++ % this.sparks.length];
    spark.a.copy(a);
    spark.b.copy(b);
    spark.age = 0;
    spark.seed = this.nextSpark * 2.4;
  }

  private reserve(rank: number) {
    if (this.count < this.slots.length) return this.slots[this.count++];
    let index = -1,
      score = rank;
    for (let i = 0; i < this.count; i++) {
      const b = this.slots[i],
        value = b.rank - b.age / b.life;
      if (value < score) {
        index = i;
        score = value;
      }
    }
    return index < 0 ? undefined : this.slots[index];
  }

  private impactPaths(e: GameEffect, { element, hits, angle, burstOwner }: ElementalImpact) {
    const kind = element === 'ice' ? 'frost' : element === 'arc' ? 'arc' : 'burn';
    const pHex = element === 'ice' ? BOON_PALETTE.cryo.primary : element === 'arc' ? BOON_PALETTE.arc.primary : BOON_PALETTE.pyro.primary;
    const rHex = element === 'ice' ? BOON_PALETTE.cryo.rim : element === 'arc' ? BOON_PALETTE.arc.rim : BOON_PALETTE.pyro.rim;
    let x = e.x / UNIT,
      z = e.y / UNIT;
    for (let i = 0; i < hits.length; i++) {
      const b = this.reserve(Priority.Link);
      if (!b) break;
      b.lit = b.meshSpawned = false;
      b.impact = b.linked = true;
      b.rank = Priority.Link;
      b.kind = kind;
      b.meta = e.meta;
      b.jet = b.radius = 0;
      b.x = x;
      b.z = z;
      b.u = hits[i].x / UNIT;
      b.v = hits[i].y / UNIT;
      b.primary = colors[kind];
      b.primaryHex = pHex;
      b.rimHex = rHex;
      b.seed = noise(++this.serial, x + z) * tau;
      b.age = kind === 'arc' ? -i * ARC_STEP_SECONDS : 0;
      b.life = kind === 'arc' ? 0.35 : 0.46;
      if (kind === 'arc') {
        x = b.u;
        z = b.v;
      }
    }
    if (burstOwner) return;
    const b = this.reserve(Priority.Area);
    if (!b) return;
    b.impact = true;
    b.linked = b.meshSpawned = false;
    b.rank = Priority.Area;
    b.kind = kind;
    b.meta = e.meta;
    b.jet = b.radius = b.age = 0;
    b.x = e.x / UNIT;
    b.z = e.y / UNIT;
    b.primary = colors[kind];
    b.primaryHex = pHex;
    b.rimHex = rHex;
    b.seed = noise(++this.serial, x + z) * tau;
    b.angle = angle;
    b.life = 0.53;
  }

  event(e: GameEffect) {
    if (e.elementalImpact) {
      this.impactPaths(e, e.elementalImpact);
      return true;
    }
    if (e.signature) {
      this.evolution.event(e);
      return true;
    }
    const meta = e.type === 'protocol-trigger' && e.protocol ? BOON_META[e.protocol as MutationId] : undefined;
    const cardId = e.type === 'card-paid' && e.card?.startsWith('boon:') ? e.card.slice(5) : undefined;
    const paid = cardId ? BOON_META[cardId as MutationId] : undefined;
    const handledBespoke = isLogisticsOrStationId(cardId) || (!!cardId && Object.hasOwn(AUGMENT_BOONS, cardId));
    const utility = !handledBespoke && (paid?.class === 'support' || paid?.class === 'augment');
    if ((e.type !== 'boon' && !meta && !utility) || (e.boon === 'field' && e.meta?.id !== 'glacial-wake')) return false;
    // Suppress redundant generic protocol-trigger disc when paired hero Cryo burst owns the full silhouette.
    if (
      e.type === 'protocol-trigger' &&
      (e.protocol === 'zero-kelvin' ||
        e.protocol === 'thermal-shock' ||
        e.protocol === 'flashover' ||
        e.protocol === 'brittle-impact' ||
        e.protocol === 'avalanche' ||
        e.protocol === 'icebreaker' ||
        e.protocol === 'frost-pocket' ||
        e.protocol === 'cold-circuit' ||
        e.protocol === 'firestorm' ||
        e.protocol === 'demolition-protocol')
    ) {
      return false;
    }
    const kind = e.boon ?? 'impact',
      linked = e.targetX !== undefined && e.targetY !== undefined;
    const area = e.radius !== undefined || kind === 'shatter' || kind === 'combustion';
    const rank = linked
      ? Priority.Link
      : meta
        ? Priority.Protocol
        : area
          ? Priority.Area
          : utility
            ? Priority.Utility
            : Priority.Contact;
    const x = e.x / UNIT,
      z = e.y / UNIT;
    if (rank <= Priority.Contact || kind === 'shatter') {
      for (let i = 0; i < this.count; i++) {
        const old = this.slots[i];
        if (
          old.kind === kind &&
          old.rank === rank &&
          old.age < 0.075 &&
          Math.abs(old.x - x) + Math.abs(old.z - z) < 0.28 &&
          (e.meta?.rarity ?? 0) <= (old.meta?.rarity ?? 0) &&
          (e.meta?.level ?? 1) <= (old.meta?.level ?? 1)
        ) {
          if (kind === 'shatter') old.radius = Math.max(old.radius, (e.radius ?? 0) / UNIT);
          return false;
        }
      }
    }
    const b = this.reserve(rank);
    if (!b) return false;
    const esc = resolveEscalation(e.meta, this.low, this.escalation);
    b.kind = kind;
    b.rank = rank;
    b.x = x;
    b.z = z;
    b.age = 0;
    b.impact = false;
    b.lit = false;
    b.meshSpawned = false;
    b.healthRestore = e.healthRestore;
    b.linked = linked;
    b.radius = (e.radius ?? 0) / UNIT;
    b.u = (e.targetX ?? e.x) / UNIT;
    b.v = (e.targetY ?? e.y) / UNIT;
    b.seed = noise(++this.serial, x + z) * tau;
    b.angle = e.angle ?? b.seed;
    b.protocol = e.protocol;
    b.meta = e.meta;
    b.victims = e.victims?.length ? e.victims.map(v => ({ x: v.x / UNIT, z: v.y / UNIT })) : undefined;
    b.jet = 0;
    b.singular = meta?.class === 'singular' || (e.meta?.tier ?? 0) >= 4;
    b.primary = meta ? divisions[meta.division] : paid ? divisions[paid.division] : colors[kind];
    b.secondary = meta?.partner ? divisions[meta.partner] : b.primary;
    b.primaryHex = meta
      ? divisionHex[meta.division]
      : paid
        ? divisionHex[paid.division]
        : kind === 'frost' || kind === 'shatter'
          ? BOON_PALETTE.cryo.primary
          : kind === 'burn' || kind === 'combustion'
            ? BOON_PALETTE.pyro.primary
            : kind === 'arc' || kind === 'charge'
              ? BOON_PALETTE.arc.primary
              : kind === 'shield' || kind === 'poison'
                ? BOON_PALETTE.logistics.primary
                : kind === 'leech'
                  ? VITALITY_ROSE
                  : BOON_PALETTE.breacher.primary;
    b.rimHex = meta
      ? divisionRimHex[meta.division]
      : paid
        ? divisionRimHex[paid.division]
        : kind === 'frost' || kind === 'shatter'
          ? BOON_PALETTE.cryo.rim
          : kind === 'burn' || kind === 'combustion'
            ? BOON_PALETTE.pyro.rim
            : kind === 'arc' || kind === 'charge'
              ? BOON_PALETTE.arc.rim
              : kind === 'shield' || kind === 'poison'
                ? BOON_PALETTE.logistics.rim
                : BOON_PALETTE.breacher.rim;
    const baseLife = meta
      ? b.singular
        ? 0.72
        : 0.49
      : utility
        ? 0.38
        : linked
          ? kind === 'impact'
            ? 0.19
            : 0.32
          : lifetime[kind];
    b.life = baseLife * esc.linger;
    if (kind === 'shield' && e.durationMs) b.life = e.durationMs / 1000;
    return true;
  }

  private visible(x: number, z: number, r: number) {
    if (!this.frustum) return true;
    this.bounds.center.set(x, 0.7, z);
    this.bounds.radius = r + 1.3;
    return this.frustum.intersectsSphere(this.bounds);
  }

  update(
    dt: number,
    game: DepthGame | undefined,
    frustum: T.Frustum | undefined,
    low: boolean,
    calm: boolean,
    flash: number,
  ) {
    this.low = low;
    this.calm = calm;
    this.heroCel.low = low;
    this.heroCel.calm = calm;
    this.frustum = frustum;
    const effectiveFlash = flash * (calm ? 0.55 : 1);
    this.meshPool.setOptions(low, calm, flash);
    this.time += dt * (calm ? 0.22 : 1);
    this.pyroCtx.time = this.time;
    this.pyroCtx.low = low;
    this.pyroCtx.calm = calm;
    this.pyroCtx.spawn3D = false;
    this.arcCtx.time = this.time;
    this.arcCtx.low = low;
    this.arcCtx.calm = calm;
    this.arcCtx.spawn3D = false;
    this.ordCtx.time = this.time;
    this.ordCtx.low = low;
    this.ordCtx.calm = calm;
    this.ordCtx.spawn3D = false;
    this.logCtx.time = this.time;
    this.logCtx.low = low;
    this.logCtx.calm = calm;
    this.logCtx.spawn3D = false;
    this.batch.begin(low, effectiveFlash);
    let links = 0;
    this.frameFlashes = 0;
    this.frameDistortions = 0;

    for (let i = this.count - 1; i >= 0; i--) {
      const b = this.slots[i];
      b.age += dt;
      if (b.age >= b.life) {
        this.slots[i] = this.slots[--this.count];
        this.slots[this.count] = b;
      } else if (b.linked) links++;
    }

    // Reserve room for persistent sites before bursts spend the shared batch.
    game?.forEachBoonSite(this.site);
    if (game) {
      this.logCtx.spawn3D = false;
      renderLogisticsSites(this.logCtx, game);
      renderLiveSuitStates(this.logCtx, game, this.escalationTier, this.primaryDivision, this.warningNearMarine);
    }
    const focusMark = game?.focusBreakMark;
    if (focusMark && game) {
      const target = game.enemies.snapshot.enemies.find(en => en.id === focusMark.target && en.health > 0);
      if (target) drawFocusBreakMark(this.batch, target.x / UNIT, target.y / UNIT, focusMark.remainingMs, this.time, this.low);
    }
    const rodId = game?.handlingCharges.rodId;
    if (rodId !== undefined && game) {
      const rodTarget = game.enemies.snapshot.enemies.find(en => en.id === rodId && en.health > 0);
      if (rodTarget) drawRodAnchor(this.arcCtx, rodTarget.x / UNIT, rodTarget.y / UNIT, Math.max(0.8, (rodTarget.radius ?? 22) / UNIT * 1.45));
    }
    const thunderCharge = game?.thunderheadCharge ?? 0;
    if (thunderCharge >= 0.65 && game) {
      drawThunderheadChargeCue(this.arcCtx, game.player.x / UNIT, game.player.y / UNIT, thunderCharge);
    }
    const rush = game?.bullRushState;
    if (rush && game) {
      drawBullRushCue(this.ordCtx, game.player.x / UNIT, game.player.y / UNIT, rush.remainingMs, rush.durationMs, rush.angle, rush.form, rush.inBurst);
    }
    this.evolution.update(game, dt, this.time, low, calm);
    for (let i = 0; i < this.count; i++) {
      const b = this.slots[i];
      if (!b.linked) continue;
      links--;
      if (b.age < 0) continue;
      this.link(b, this.batch.remaining - links);
    }
    game?.forEachElementalFlight(this.flight);
    game?.forEachKineticFlight(this.kineticFlight);
    for (let rank = Priority.Protocol; rank >= Priority.Utility && !this.batch.full; rank--) {
      for (let i = this.count - 1; i >= 0 && !this.batch.full; i--) {
        const b = this.slots[i];
        if (b.rank !== rank) continue;
        if (b.jet) {
          this.jet(b);
          continue;
        }
        if (!this.visible(b.x, b.z, b.radius)) continue;
        if (b.impact) this.breakup(b);
        else if (rank === Priority.Protocol) this.protocol(b);
        else if (rank === Priority.Utility) this.restore(b, true);
        else this.burst(b);
      }
    }
    for (const spark of this.sparks) {
      if (spark.age >= 0.16) continue;
      spark.age += dt;
      const { a, b, seed } = spark,
        t = spark.age / 0.16;
      if (t < 1) this.lightning(a.x, a.z, b.x, b.z, seed, t, 1 - t, false, a.y, b.y, true);
    }
    for (const s of this.specBursts) {
      if (!s.active) continue;
      s.age += dt;
      if (s.age >= s.life) { s.active = false; continue; }
      emitSpecializationImpact(
        this.batch, this.meshPool, s.x, s.y, s.z, s.angle, s.spec, s.radius, s.isExplosion,
        low, calm, this.logCtx.feedback, s.age / s.life, !s.spawned, s.heat, this.heroCel,
      );
      s.spawned = true;
    }

    // Optional debug showcase overlay (empty in normal play).
    if (this.showcaseLife > 0) {
      this.showcaseLife = Math.max(0, this.showcaseLife - dt);
      const fade = Math.min(1, this.showcaseLife / 0.25);
      for (let i = 0; i < this.showcaseCuts.length && !this.batch.full; i++) {
        const s = this.showcaseCuts[i];
        this.scratchColor.setHex(s.color);
        if (s.layer === 'deck') {
          if (s.angle) {
            this.batch.deckRotated(s.cut, s.x, s.z, s.w, s.h, s.angle, this.scratchColor, s.alpha * fade, s.phase ?? 0, s.hdr ?? 1);
          } else {
            this.batch.deck(s.cut, s.x, s.z, s.w, this.scratchColor, s.alpha * fade, s.phase ?? 0, s.hdr ?? 1);
          }
        } else {
          this.batch.card(s.cut, s.x, s.y, s.z, s.w, s.h, this.scratchColor, s.alpha * fade, s.angle ?? 0, s.phase ?? 0, s.hdr ?? 1);
        }
      }
    }

    this.batch.end();
    this.meshPool.update(dt, this.time);
    this.celFlipbooks.update(dt);
    this.celParticles.update(dt);
    this.celRibbons.update(dt);
  }

  private readonly flight: FlightVisitor = (element, at, angle, age, duration, speed) => {
    const x = at.x / UNIT,
      z = at.y / UNIT;
    if (this.batch.full || !this.visible(x, z, 2)) return;
    const q = this.batch,
      dx = Math.cos(angle),
      dz = Math.sin(angle),
      t = age / duration;
    const y = 0.68 + gunFlightLift(t, speed, this.calm);
    const length = Math.min(this.calm ? 0.55 : 2.4, (speed * Math.min(age, 82)) / 32000);
    const hue = arc;
    if (element === 'ice') {
      drawCryoFlight(q, x, y, z, angle, length, this.low, this.calm, this.time);
      return;
    }
    if (element === 'fire') {
      drawPyroFlight(q, x, y, z, angle, length, this.low, this.calm, this.time);
      return;
    }
    if (element === 'arc') {
      drawArcFlight(this.arcCtx, x, y, z, angle, length);
      return;
    }
    q.card(Cut.Glow, x, y, z, 1.14, 1.14, hue, 0.86, 0, 0, 1.5);
    const count = this.low || this.calm ? 4 : 8;
    for (let i = 0; i < count; i++) {
      const k = i / count,
        w = (i % 2 ? 1 : -1) * (0.44 - k * 0.19);
      const u = x - dx * length * k - dz * w,
        v = z - dz * length * k + dx * w;
      const h = y + 0.24 * Math.sin(i * 3.8 + this.time * 8);
      q.line(u, h, v, u + dx * 0.48 + dz * w, y, v + dz * 0.48 - dx * w, 0.127, arc, 1 - k * 0.62, 0, Cut.Strand, 1.8);
    }
  };

  private breakup(b: Burst) {
    const { x, z, age, life, primary, seed, angle, kind } = b;
    const esc = resolveEscalation(b.meta, this.low, this.escalation);
    const q = this.batch,
      t = age / life,
      fade = 1 - t * t,
      cold = kind === 'frost';
    q.card(Cut.Glow, x, 0.78, z, 0.52 * esc.scale, 0.52 * esc.scale, primary, Math.max(0, 1 - t * 2.6) * 0.72, 0, 0, 1.45 * esc.hdr);
    if (cold) {
      q.deck(Cut.Rime, x, z, 1.8 * ease(t) * esc.scale, ice, 0.72 * fade, -1 - seed, 1.15 * Math.min(1.25, esc.hdr));
      if (!b.meshSpawned) {
        b.meshSpawned = true;
        spawnCryoBreakup3D(this.meshPool, x, z, angle, seed, this.low, this.calm, this.cryoFeedback);
        this.meshPool.spawn({
          kind: 'vfx_crystal_cluster', x, y: 0.02, z,
          scale: [0.68 * esc.scale, 1.05 * esc.scale, 0.68 * esc.scale], endScale: 1.08,
          rotY: seed, life: 0.56 * esc.linger,
          color: 0x165e9c, rimColor: 0x7ef2ff, roughness: 0.14, metallic: 0.05, subsurface: 0.92, emissiveCore: 0.88,
          fresnel: 2.4, rimStrength: 0.95, hdr: 2.3, curve: 'hold',
        });
        this.meshPool.spawn({
          kind: 'vfx_shock_torus', x, y: 0.12, z,
          scale: 0.72 * esc.scale, endScale: 1.85,
          life: 0.42 * esc.linger, color: 0x1b7ed6, rimColor: 0x7ef2ff,
          mode: ShellMode.Cryo, fresnel: 2.1, cover: 0.54, hdr: 2.2, curve: 'burst',
        });
      }
    } else if (kind === 'burn') {
      q.deck(Cut.Cinder, x, z, 1.85 * esc.scale, fire, 0.68 * fade, Math.abs(seed), 1.32 * esc.hdr);
      q.deck(Cut.Corona, x, z, 2.0 * ease(t) * esc.scale, fire, 0.74 * fade, t * 2, 1.35 * esc.hdr);
      if (!b.meshSpawned) {
        b.meshSpawned = true;
        spawnPyroCelBurst(this.heroCel, x, z, Math.max(1.4, b.radius || 1.8), seed, esc.step, true, 0.82);
        this.emitFlash(x, 0.9, z, BOON_PALETTE.pyro.primary, 14 * esc.light, 5.2, 0.22, 2);
        this.emitShock(x, z, 2.4, 0.52 * esc.light, 0.38, true);
        this.meshPool.spawn({
          kind: 'vfx_flame_funnel', x, y: 0.04, z,
          scale: [0.68 * esc.scale, 1.55 * esc.scale, 0.68 * esc.scale], endScale: 1.18, spinY: 5.5,
          life: 0.44, color: 0xff9e1b, rimColor: 0xffd452,
          mode: ShellMode.Pyro, fresnel: 1.4, cover: 0.76, noiseScale: 2.1, dispAmp: 0.1, hdr: 2.35, curve: 'burst',
        });
        this.meshPool.spawn({
          kind: 'vfx_shock_torus', x, y: 0.16, z,
          scale: 0.65 * esc.scale, endScale: 1.95,
          life: 0.4, color: 0xff9e1b, rimColor: 0xffd452,
          mode: ShellMode.Pyro, fresnel: 2.0, cover: 0.58, hdr: 2.3, curve: 'burst',
        });
        if (!this.low) {
          for (let i = 0; i < 5; i++) {
            const a = i * 2.39996 + seed;
            this.meshPool.spawn({
              kind: 'vfx_slag_chunk',
              x, y: 0.45, z,
              vx: Math.cos(a) * (2.6 + noise(seed, i) * 2.4),
              vy: 2.6 + noise(seed + 3, i) * 2.6,
              vz: Math.sin(a) * (2.6 + noise(seed, i) * 2.4),
              gravity: -14,
              scale: 0.26,
              endScale: 0.34,
              spinX: 6, spinY: 4,
              life: 0.54,
              color: 0x26211e,
              rimColor: BOON_PALETTE.pyro.primary,
              roughness: 0.44, metallic: 0.8, emissiveCore: 1.45,
              hdr: 2.25,
              curve: 'burst',
            });
          }
        }
      }
    } else if (kind === 'arc') {
      this.arcCtx.spawn3D = !b.meshSpawned;
      if (drawArcBurst(
        this.arcCtx,
        {
          x, z, u: b.u, v: b.v, radius: b.radius, angle, seed, t, age, life,
          linked: false, impact: true, kind, meta: b.meta ?? { id: 'shock-chain', tier: 2 },
        },
        esc,
      )) {
        b.meshSpawned = true;
        return;
      }
    }
    const count = this.low ? 5 : Math.round(10 * esc.density);
    for (let i = 0; i < count && !q.full; i++) {
      const k = noise(seed, i),
        a = angle + (cold ? 2.7 * ((i + k) / count - 0.5) : i * 2.4);
      const dx = Math.cos(a),
        dz = Math.sin(a);
      const r = (0.52 + k * 1.55) * ease(t) * esc.scale * (this.calm ? 0.48 : 1);
      const u = x + dx * r,
        v = z + dz * r;
      const h = 0.68 + (this.calm ? 0.3 : 1) * t * (2.1 + k * 3 - 4.1 * t);
      if (cold) {
        q.line(u - dx * 0.24, Math.max(0.09, h - 0.06), v - dz * 0.24, u, Math.max(0.09, h), v, 0.055, ice, fade, 1, Cut.Strand, 1.35 * esc.hdr);
      } else if (kind === 'burn') {
        q.line(u, 0.55 + t * 0.5, v, u + dx * 0.28, 0.95 + t * 1.2, v + dz * 0.28, 0.072, i % 2 ? fire : gold, fade, 1, Cut.Strand, 1.45 * esc.hdr);
      } else q.line(u - dx * 0.38, 0.77, v - dz * 0.38, u, Math.max(0.18, h), v, 0.084, arc, fade, 1, Cut.Strand, 1.8 * esc.hdr);
    }
  }

  private readonly kineticFlight = (at: { x: number; y: number }, angle: number, age: number, duration: number, speed: number, tier: 3 | 5) => {
    const x = at.x / UNIT,
      z = at.y / UNIT;
    if (!this.visible(x, z, 1.8)) return;
    drawStampedeFlight(this.ordCtx, x, z, angle, age, duration, speed, tier);
  };
  private readonly site: BoonSiteVisitor = (kind, px, py, radius, ms, arming, meta) => {
    const x = px / UNIT,
      z = py / UNIT,
      r = radius / UNIT;
    if (!this.visible(x, z, r)) return;
    const q = this.batch,
      seed = x * 3.1 + z * 2.7,
      phase = this.time * 3 + seed;
    const fade = Math.min(1, ms / 230);
    if (kind === 'ice') {
      drawCryoSite(q, this.meshPool, x, z, r, ms, this.time, this.low, this.calm);
      return;
    }
    if (kind === 'cinder' || kind === 'fuse-short' || kind === 'fuse-dash') {
      drawPyroSite(this.pyroCtx, kind, x, z, r, ms, arming);
      return;
    }
    if (kind === 'mine' || kind === 'orb' || kind === 'primer') {
      drawArcSite(this.arcCtx, kind, x, z, r, ms, arming, meta);
      return;
    }
    if (kind === 'charge-demo') {
      drawDemolitionSite(this.ordCtx, x, z, r, ms, arming, meta?.angle ?? 0);
      return;
    }
    q.deck(Cut.Reticle, x, z, 0.58, ordnance, 0.92, Math.max(0, 1 - ms / 900), 1.6);
    q.card(Cut.Glow, x, 0.34, z, 0.24, 0.24, gold, 0.85, 0, 0, 1.8);
  };

  private link(b: Burst, budget: number) {
    const { x, z, u, v, kind, seed } = b,
      dx = u - x,
      dz = v - z,
      len = Math.hypot(dx, dz);
    if (len < 0.01 || !this.visible((x + u) * 0.5, (z + v) * 0.5, len * 0.5)) return;
    const esc = resolveEscalation(b.meta, this.low, this.escalation);
    const t = b.age / b.life,
      fade = 1 - t * t,
      q = this.batch;
    const needed =
      kind === 'arc'
        ? (this.low ? 11 : 34) + (b.impact ? 2 : 0)
        : b.impact
          ? this.low
            ? 7
            : kind === 'burn'
              ? 21
              : 16
          : kind === 'frost'
            ? this.low
              ? 7
              : 15
            : 3;
    if (budget < needed) {
      if (kind === 'arc') q.line(x, 0.82, z, u, 0.82, v, 0.16, arc, fade, 0.44 * Math.sin(seed), Cut.Discharge, 1.5 * esc.hdr);
      else q.line(x, 0.82, z, u, 0.82, v, 0.09, b.primary, fade, 0, Cut.Beam, 1.5 * esc.hdr);
      return;
    }
    if (b.meta?.id && !b.impact) {
      const spawn3D = !b.meshSpawned;
      if (isLogisticsOrStationId(b.meta.id)) {
        this.logCtx.spawn3D = spawn3D;
        if (drawLogisticsBurst(
          this.logCtx,
          { x, z, u, v, radius: b.radius, angle: b.angle, seed, t, age: b.age, life: b.life, linked: true, healthRestore: b.healthRestore, victims: b.victims, meta: b.meta },
          esc,
        )) {
          b.meshSpawned = true;
          return;
        }
      }
      const handled = drawCryoBurst(
        this.batch,
        this.meshPool,
        {
          x, z, u, v, radius: b.radius, angle: b.angle, seed, t, age: b.age, life: b.life,
          linked: true, meta: b.meta, victims: b.victims, protocol: b.protocol,
        },
        esc,
        this.low,
        this.calm,
        spawn3D,
        this.cryoFeedback,
        this.heroCel,
      );
      if (handled) {
        b.meshSpawned = true;
        return;
      }
      this.pyroCtx.spawn3D = spawn3D;
      if (drawPyroLink(
        this.pyroCtx,
        { x, z, u, v, radius: b.radius, angle: b.angle, seed, t, age: b.age, life: b.life, linked: true, meta: b.meta, protocol: b.protocol },
        budget,
        esc,
      )) {
        b.meshSpawned = true;
        return;
      }
      this.arcCtx.spawn3D = spawn3D;
      if (drawArcBurst(
        this.arcCtx,
        {
          x, z, u, v, radius: b.radius, angle: b.angle, seed, t, age: b.age, life: b.life,
          linked: true, impact: false, kind, meta: b.meta, protocol: b.protocol,
        },
        esc,
      )) {
        b.meshSpawned = true;
        return;
      }
      this.ordCtx.spawn3D = spawn3D;
      if (drawOrdnanceBurst(
        this.ordCtx,
        {
          x, z, u, v, radius: b.radius, angle: b.angle, seed, t, age: b.age, life: b.life,
          linked: true, kind, meta: b.meta, protocol: b.protocol,
        },
        esc,
      )) {
        b.meshSpawned = true;
        return;
      }
    }
    if (b.meta?.id && b.impact && kind === 'arc') {
      this.arcCtx.spawn3D = !b.meshSpawned;
      if (drawArcBurst(
        this.arcCtx,
        {
          x, z, u, v, radius: b.radius, angle: b.angle, seed, t, age: b.age, life: b.life,
          linked: true, impact: true, kind, meta: b.meta,
        },
        esc,
      )) {
        b.meshSpawned = true;
        return;
      }
    }
    if (kind === 'arc') {
      if (!b.lit) {
        b.lit = true;
        this.emitFlash((x + u) * 0.5, 1.35, (z + v) * 0.5, BOON_PALETTE.arc.light, 42 * esc.light, 7.5, 0.28, this.tierFromMeta(b.meta, 2));
        spawnArcHeroLink(this.heroCel, x, z, u, v, seed, b.impact ? 0.36 : 0.28, 0.36);
      }
      this.lightning(x, z, u, v, seed, t, fade, false, 0.86, 0.86, false, b.impact, esc.hdr);
      if (esc.step >= 2 && !this.low) {
        // High-rank braided tether overlay along the primary arc path.
        q.line(x, 0.86, z, u, 0.86, v, 0.24 * esc.scale, arcRim, fade * 0.72, this.time * 4 + seed, Cut.Beam, 1.7 * esc.hdr);
      }
      if (b.impact) {
        q.card(Cut.Glow, u, 0.98, v, 0.42 * esc.scale, 0.42 * esc.scale, arc, fade * 0.88, 0, 0, Math.min(2.0, 1.7 * esc.hdr));
      }
    } else if (b.impact) {
      const cold = kind === 'frost',
        n = Math.min(this.low ? 5 : 10, Math.ceil(len * 2.4) + 1);
      const front = this.calm ? 1 : ease(Math.min(1, t * 2.6));
      const endX = x + dx * front,
        endZ = z + dz * front;
      q.line(x, 0.92, z, endX, 0.88, endZ, (cold ? 0.18 : 0.23) * esc.scale, b.primary, fade * 0.88, this.time * 3, Cut.Beam, 1.45 * esc.hdr);
      q.card(Cut.Glow, endX, 0.85, endZ, 0.36 * esc.scale, 0.36 * esc.scale, b.primary, fade * 0.72, 0, 0, 1.42 * esc.hdr);
      for (let i = 0; i < n; i++) {
        const f = (i + 0.5) / n,
          k = noise(seed, i);
        const side = ((k - 0.5) * (0.12 + (this.calm ? 0.24 : t * 0.96))) / len;
        const px = x + dx * f * front - dz * side,
          pz = z + dz * f * front + dx * side;
        const h = 0.84 + (cold ? t * (k * 2 - t * 2) : t * 0.64 + 0.14 * Math.sin(i * 2.1));
        if (cold) {
          q.line(px - dx * 0.18, h, pz - dz * 0.18, px, h + 0.04, pz, 0.052, i % 2 ? ice : frost, fade * 0.85, 1, Cut.Strand, 1.35 * esc.hdr);
        } else {
          const tilt = Math.max(-1, Math.min(1, -dx / len + (k - 0.5) * 1.4));
          q.line(px, h, pz, px - tilt * 0.24, h + 0.34 + k * 0.24, pz, 0.068, i % 2 ? gold : fire, fade * 0.85, 1, Cut.Strand, 1.48 * esc.hdr);
        }
        if (!this.low && i % 3 === 0) q.card(Cut.Pearl, px, h + 0.32, pz, 0.045, 0.08, cold ? frost : gold, fade, 0, 0, 1.5);
      }
    } else {
      const cold = kind === 'frost',
        c = cold ? ice : gold;
      q.line(x, 0.82, z, u, 0.82, v, cold ? 0.115 : 0.064, c, fade, this.time * 2, Cut.Beam, 1.45 * esc.hdr);
      const front = ease(t),
        tail = front * 0.78;
      q.line(
        x + dx * tail,
        0.82,
        z + dz * tail,
        x + dx * front,
        0.82,
        z + dz * front,
        cold ? 0.22 : 0.12,
        cold ? frost : gold,
        fade,
        1,
        Cut.Strand,
        1.7 * esc.hdr,
      );
      if (cold) {
        const n = Math.min(this.low ? 3 : 6, Math.ceil(len));
        for (let i = 0; i < n; i++) {
          const k = (i + 0.5) / n,
            w = ((i % 2 ? 1 : -1) * (0.055 + t * 0.36)) / len;
          q.line(x + dx * k - dz * w, 0.82, z + dz * k + dx * w, x + dx * Math.min(1, k + 0.08) - dz * w, 0.84, z + dz * Math.min(1, k + 0.08) + dx * w, 0.048, ice, fade * 0.82, 1, Cut.Strand, 1.35 * esc.hdr);
        }
      }
    }
    q.card(Cut.Glow, u, 0.86, v, 0.7, 0.7, b.primary, fade, 0, 0, 1.35 * esc.hdr);
  }

  private lightning(
    x: number,
    z: number,
    u: number,
    v: number,
    seed: number,
    t: number,
    fade: number,
    radial: boolean,
    source = 0.86,
    end = 0.86,
    small = false,
    charged = false,
    hdr = 1,
  ) {
    const dx = u - x,
      dz = v - z,
      len = Math.hypot(dx, dz),
      q = this.batch;
    if (len < 0.001) return;
    const n = small ? 5 : radial ? (this.low ? 4 : 7) : Math.min(this.low ? 7 : 13, Math.ceil(len * 2) + 3);
    const amp = Math.min(0.46, len * 0.14) * (this.calm ? 0.6 : 1);
    const pulse = this.calm ? 0.86 : 0.88 + 0.12 * Math.cos(16 * t + seed);
    const width = small ? 0.076 : radial ? 0.164 : charged ? 0.24 : 0.189;
    const brightness = fade * pulse;
    let a = x,
      h = source,
      c = z;
    for (let i = 1; i <= n; i++) {
      const jitter = noise(seed, i) * 2 - 1;
      const k = i === n ? 1 : (i + 0.23 * jitter) / n;
      const arch = 4 * k * (1 - k);
      const shift = amp * arch * (jitter + 0.31 * Math.sin(seed + i * 9 + t * (this.calm ? 0 : 13)));
      const b = x + dx * k - (dz * shift) / len,
        d = z + dz * k + (dx * shift) / len;
      const y = source + (end - source) * k + arch * amp * 0.52 + shift * 0.38 - (radial ? 0.68 * k : 0);
      const leader = this.calm ? 0 : Math.max(0, 1 - Math.abs(k - t * 3.8) * 3.2);
      const radius = width * (1 - (radial ? 0.66 : 0.24) * k) * (1 + leader * 0.19);
      q.line(a, h, c, b, y, d, radius, arc, brightness * (0.9 + leader * 0.32), -0.34 * jitter, Cut.Discharge, 1.45 * hdr);
      if (!small && !this.low && i < n && i % 2 === 1) {
        q.card(Cut.Glow, b, y, d, radius * 2.2, radius * 2.2, arc, brightness * (0.52 + leader * 0.32), 0, 0, 1.5 * hdr);
      }
      if (!small && !radial && i < n && (this.low ? i === Math.floor(n * 0.5) : i % 3 === 2)) {
        if (this.low) q.card(Cut.Glow, b, y, d, 1.15, 1.15, arc, brightness * 0.7);
        const f = (((jitter > 0 ? 1 : -1) * (0.66 + 0.52 * Math.abs(jitter))) * amp) / len;
        const ex = b - dz * f + dx * 0.047,
          ez = d + dx * f + dz * 0.047;
        q.line(b, y, d, ex, y + 0.12, ez, 0.079, arc, brightness * 0.72, jitter * 0.58, Cut.Discharge, 1.4 * hdr);
        q.line(
          ex,
          y + 0.12,
          ez,
          ex - dz * f * 0.42 + dx * 0.093,
          y + 0.04,
          ez + dx * f * 0.42 + dz * 0.093,
          0.046,
          bolt,
          brightness * 0.46,
          -jitter * 0.52,
          Cut.Discharge,
          1.7 * hdr,
        );
      }
      a = b;
      h = y;
      c = d;
    }
  }

  private restore(b: Burst, small = false) {
    const { x, z, primary: c, kind } = b,
      q = this.batch,
      t = b.age / b.life;
    const esc = resolveEscalation(b.meta, this.low, this.escalation);
    const fade = 1 - t * t;
    if (kind === 'shield') {
      const rise = this.calm ? 0.8 : ease(t);
      if (!small) q.deck(Cut.Glyph, x, z, 1.55 * esc.scale, c, fade * 0.55, t * 0.5, 1.35 * esc.hdr);
      for (let side = -1; side <= 1; side += 2) {
        const u = x + side * (1.66 - 0.28 * rise);
        const h = 0.65 + 0.63 * rise;
        q.card(Cut.Glow, u, h, z, 0.53, 0.95, c, fade * 0.55, 0, 0, 1.3 * esc.hdr);
        for (let i = -1; i <= 1; i++) {
          const wing = Math.abs(i);
          q.card(
            Cut.Plate,
            u - side * wing * 0.14,
            h + i * 0.41,
            z,
            wing ? 0.14 : 0.21,
            wing ? 0.19 : 0.27,
            c,
            fade * (1 - 0.24 * wing),
            side * i * 0.49,
            0,
            1.4 * esc.hdr,
          );
        }
        const edge = u + side * 0.2;
        q.line(edge, h - 0.32, z, edge, h + 0.26, z, 0.064, bolt, fade, 1, Cut.Strand, 1.6);
      }
      return;
    }
    const inward = kind === 'leech',
      radius = small ? 1.16 : inward ? 1.12 - 0.85 * ease(t) : 1.13 + 0.31 * t;
    const n = small ? 3 : this.low ? 5 : 8;
    for (let i = 0; i < n; i++) {
      const angle = (i * tau) / n + b.seed + t * (this.calm ? 0 : 0.62);
      const u = x + Math.cos(angle) * radius,
        v = z + Math.sin(angle) * radius;
      const y = 0.19 + ease(t) * (small ? 0.7 : 1.04) + 0.14 * Math.sin(angle * 3);
      q.card(
        small || inward ? Cut.Pearl : Cut.Plate,
        u,
        y,
        v,
        small ? 0.057 : 0.124,
        small ? 0.09 : 0.21,
        c,
        fade * 0.89,
        Math.sin(angle) * 0.26,
        0,
        1.4 * esc.hdr,
      );
      if (!this.low) q.line(u, y - 0.38, v, u, y, v, 0.048, c, fade * 0.66, 1, Cut.Strand, 1.5);
    }
  }

  private jet(b: Burst) {
    const { x, z, u, v, seed, jet: width } = b,
      dx = u - x,
      dz = v - z,
      len = Math.hypot(dx, dz);
    if (len < 0.01 || !this.visible((x + u) * 0.5, (z + v) * 0.5, len * 0.5 + width)) return;
    const esc = resolveEscalation(b.meta, this.low, this.escalation);
    const q = this.batch,
      calm = this.calm,
      ux = dx / len,
      uz = dz / len,
      fade = Math.min(1, (b.life - b.age) / 0.45);
    const front = calm ? 1.2 : 1.2 * ease(Math.min(1, b.age / 0.2));
    const lit = (k: number) => Math.min(1, Math.max(0, (front - k) * 7));
    const plates = Math.max(3, Math.round((len / width) * (this.low ? 1.6 : 2.6)));
    for (let i = 0; i < plates; i++) {
      const k = (i + 0.5) / plates,
        r = width * (0.3 + 0.24 * Math.min(1, k * 2.4));
      q.deck(Cut.Cinder, x + dx * k, z + dz * k, r, fire, 0.82 * fade * lit(k), -1 - seed - i * 1.7, 1.3 * esc.hdr);
      if (!this.low) q.deck(Cut.Glow, x + dx * k, z + dz * k, r * 1.25, fire, 0.34 * fade * lit(k));
    }
    const spine = Math.max(0, 1 - b.age / 0.32);
    if (spine > 0 && !calm) {
      const tip = Math.min(1, front),
        tail = tip * 0.25;
      q.line(x + dx * tail, 0.3, z + dz * tail, x + dx * tip, 0.42, z + dz * tip, 0.34, gold, spine, 1, Cut.Beam, 1.9 * esc.hdr);
    }
    const n = this.low ? 9 : 24;
    for (let i = 0; i < n; i++) {
      const j = noise(seed, i),
        k = (i + 0.4 + 0.5 * j) / n,
        on = lit(k);
      if (on <= 0) continue;
      const side = (fraction(i * 0.618 + seed) - 0.5) * width * 0.8 * Math.min(1, 0.35 + k * 1.8);
      const px = x + dx * k - uz * side,
        pz = z + dz * k + ux * side;
      const beat = calm ? 1 : 0.88 + 0.16 * Math.sin(b.age * 21 + i * 2.1);
      const flare = calm ? 1 : 1 + 0.5 * Math.max(0, 1 - Math.abs(front - k) * 5);
      const h = (0.52 + 0.46 * noise(seed + 7, i)) * beat * flare * on * (0.4 + 0.6 * fade);
      if (!b.meshSpawned && i % 4 === 0 && this.meshPool) {
        this.meshPool.spawn({
          kind: this.low ? 'vfx_flame_funnel' : 'vfx_flame_lick',
          x: px, y: 0.04, z: pz,
          scale: [h * 0.55, h * 0.95, h * 0.55], endScale: 1.2,
          rotX: this.low ? 0 : 0.35, rotY: Math.PI * 0.5 - b.angle,
          life: 0.42, color: 0xe66800, rimColor: 0xffcf50,
          mode: ShellMode.Pyro, fresnel: 1.4, cover: 0.72, hdr: 2.3, curve: 'burst',
        });
      }
      if (!this.low && i % 2 === 0) {
        const rise = fraction(j + b.age * (calm ? 0.2 : 1.5));
        q.card(Cut.Pearl, px + 0.12 * Math.sin(i + b.age * 5), 0.4 + 1.5 * rise, pz, 0.045, 0.075, gold, (1 - rise) * fade * on, 0, 0, 1.8);
      }
    }
  }

  private protocol(b: Burst) {
    const q = this.batch,
      { x, z, primary, secondary, singular } = b,
      t = b.age / b.life;
    const esc = resolveEscalation(b.meta, this.low, this.escalation);
    const tier = this.tierFromMeta(b.meta, singular ? 4 : 3);
    if (isLogisticsOrStationId(b.meta?.id)) {
      this.logCtx.spawn3D = !b.meshSpawned;
      if (drawLogisticsBurst(
        this.logCtx,
        { x, z, u: b.u, v: b.v, radius: b.radius, angle: b.angle, seed: b.seed, t, age: b.age, life: b.life, linked: b.linked, healthRestore: b.healthRestore, victims: b.victims, meta: b.meta },
        esc,
      )) {
        b.meshSpawned = true;
        return;
      }
    }
    if (isArcProtocolId(b.protocol) || isArcProtocolId(b.meta?.id)) {
      this.arcCtx.spawn3D = !b.meshSpawned;
      if (drawArcProtocol(
        this.arcCtx,
        {
          x, z, u: b.u, v: b.v, radius: b.radius, angle: b.angle, seed: b.seed, t, age: b.age, life: b.life,
          linked: b.linked, meta: b.meta ?? { id: b.protocol, tier: singular ? 4 : 3 }, protocol: b.protocol,
        },
        esc,
      )) {
        b.meshSpawned = true;
        return;
      }
    }
    if (isOrdnanceBurstId(b.protocol) || isOrdnanceBurstId(b.meta?.id)) {
      this.ordCtx.spawn3D = !b.meshSpawned;
      if (drawOrdnanceBurst(
        this.ordCtx,
        {
          x, z, u: b.u, v: b.v, radius: b.radius, angle: b.angle, seed: b.seed, t, age: b.age, life: b.life,
          linked: b.linked, kind: b.kind, meta: b.meta ?? { id: b.protocol, tier: singular ? 4 : 3 }, protocol: b.protocol,
        },
        esc,
      )) {
        b.meshSpawned = true;
        return;
      }
    }
    if (isPyroProtocolId(b.protocol) || isPyroProtocolId(b.meta?.id)) {
      this.pyroCtx.spawn3D = !b.meshSpawned;
      if (drawPyroProtocol(
        this.pyroCtx,
        {
          x, z, u: b.u, v: b.v, radius: b.radius, angle: b.angle, seed: b.seed, t, age: b.age, life: b.life,
          linked: b.linked, meta: b.meta ?? { id: b.protocol, tier: singular ? 4 : 3 }, protocol: b.protocol,
        },
        esc,
      )) {
        b.meshSpawned = true;
        return;
      }
    }
    if (isCryoProtocolId(b.protocol) || isCryoProtocolId(b.meta?.id)) {
      const spawn3D = !b.meshSpawned;
      const handled = drawCryoBurst(
        q,
        this.meshPool,
        {
          x, z, u: b.u, v: b.v, radius: b.radius, angle: b.angle, seed: b.seed, t, age: b.age, life: b.life,
          linked: b.linked, meta: b.meta ?? { id: b.protocol, tier: singular ? 4 : 3 }, victims: b.victims, protocol: b.protocol,
        },
        esc,
        this.low,
        this.calm,
        spawn3D,
        this.cryoFeedback,
        this.heroCel,
      );
      if (handled) {
        b.meshSpawned = true;
        return;
      }
    }
    const dx = Math.cos(b.angle),
      dz = Math.sin(b.angle),
      fade = 1 - t * t;

    // One-shot 3D anchor + dynamic light + distortion for high-tier protocol triggers.
    if (!b.meshSpawned) {
      b.meshSpawned = true;
      const intensity = tier >= 4 ? 22 : tier === 3 ? 16 : 10;
      this.emitFlash(x, 0.9, z, b.primaryHex, intensity * esc.light, 4.8 * esc.scale, 0.28 * esc.linger, tier);
      if (tier >= 3) {
        const isPyro = b.primaryHex === BOON_PALETTE.pyro.primary;
        const isCryo = b.primaryHex === BOON_PALETTE.cryo.primary;
        this.emitShock(x, z, 2.6 * esc.scale, (isCryo ? -0.65 : 0.72) * esc.light, 0.34, isPyro);
        this.meshPool.spawn({
          kind: 'ring',
          x,
          y: 0.42,
          z,
          scale: 0.55 * esc.scale,
          endScale: singular ? 2.4 : 1.85,
          spinY: 1.8,
          life: 0.42 * esc.linger,
          color: b.primaryHex,
          rimColor: b.rimHex,
          hdr: (singular ? 3.2 : 2.6) * esc.hdr,
          cover: 0.36,
          curve: 'burst',
        });
      }
      if (singular) {
        const isCryo = b.primaryHex === BOON_PALETTE.cryo.primary;
        const n = this.low ? 3 : 5;
        for (let i = 0; i < n; i++) {
          const a = b.angle + (i * tau) / n;
          this.meshPool.spawn({
            kind: isCryo ? 'crystal' : 'shard',
            x: x + Math.cos(a) * 0.75,
            y: isCryo ? 0.0 : 0.45,
            z: z + Math.sin(a) * 0.75,
            vx: isCryo ? Math.cos(a) * 0.4 : Math.cos(a) * 4.2,
            vy: isCryo ? 0 : 3.2,
            vz: isCryo ? Math.sin(a) * 0.4 : Math.sin(a) * 4.2,
            gravity: isCryo ? 0 : -11,
            scale: isCryo ? [0.65, 1.45 * esc.scale, 0.65] : 0.55 * esc.scale,
            endScale: isCryo ? 1.15 : 0.35,
            rotY: -a,
            rotZ: isCryo ? (i % 2 ? 0.25 : -0.25) : a,
            spinX: isCryo ? 0 : 4.5,
            spinY: isCryo ? 0 : 3.2,
            life: 0.68 * esc.linger,
            color: b.primaryHex,
            rimColor: b.rimHex,
            hdr: 3.0 * esc.hdr,
            cover: 0.8,
            curve: isCryo ? 'snap' : 'burst',
          });
        }
      }
    }

    if (
      b.protocol === 'icebreaker' ||
      b.protocol === 'backdraft' ||
      b.protocol === 'body-check' ||
      b.protocol === 'jumper-cable'
    ) {
      const progress = this.calm ? 0.44 : ease(t);
      const punch = b.protocol === 'body-check';
      const count = this.low ? 2 : 3;
      if (punch) {
        q.deckRotated(Cut.Chevron, x, z, 1.55 * esc.scale, 1.35 * esc.scale, -b.angle, ordnance, fade * 0.9, t, 1.8 * esc.hdr);
      }
      for (let side = -1; side <= 1; side += 2) {
        for (let i = 0; i < count; i++) {
          const k = i / (count - 1);
          const lateral = side * (1.16 + 0.44 * k + progress * (punch ? 0.25 : 0.95));
          const forward = 0.54 - 1.21 * k + progress * (punch ? 1.75 : -0.5);
          const u = x + dx * forward - dz * lateral,
            v = z + dz * forward + dx * lateral;
          const h = 0.83 + 0.43 * Math.sin(t * Math.PI) - k * 0.28;
          const length = (punch ? 1.36 : 0.81) * (1 - 0.54 * k);
          const ax = u - dx * length + dz * side * 0.35,
            az = v - dz * length - dx * side * 0.35;
          if (primary === arc) {
            this.lightning(ax, az, u, v, b.seed + i, t, fade, false, 0.44, h, true, false, esc.hdr);
            q.card(Cut.Pearl, u, h, v, 0.095, 0.095, bolt, fade, 0, 0, 1.7);
          } else {
            q.line(ax, 0.44, az, u, h, v, punch ? 0.15 : 0.088, i === 1 ? secondary : primary, fade, 1, Cut.Beam, 1.55 * esc.hdr);
            if (punch) {
              q.card(Cut.Chevron, u, h, v, 0.38, 0.32, primary, fade, -dx * 0.98 + side * dz * 0.73, 0, 1.5 * esc.hdr);
            }
          }
        }
      }
      return;
    }
    if (b.protocol === 'return-stroke') {
      this.lightning(x, z, x + dx * returnLength, z + dz * returnLength, b.seed, t, fade, false, 0.86, 0.86, false, true, esc.hdr);
      const p = returnLength * ease(t);
      q.line(x + dx * p * 0.65, 0.86, z + dz * p * 0.65, x + dx * p, 0.86, z + dz * p, 0.22, bolt, fade, 1, Cut.Beam, 2.2 * esc.hdr);
      return;
    }
    if (b.protocol === 'deck-vise') {
      if (!b.meshSpawned && this.heroCel) {
        spawnOrdnanceCelCrush(this.heroCel, x, z, b.angle, Math.max(2.0, b.radius || 2.8), b.seed);
        b.meshSpawned = true;
      }
      for (let i = 0; i < 6; i++) {
        const side = i % 2 ? 1 : -1,
          offset = (Math.floor(i / 2) - 1) * 0.34;
        const r = side * (0.46 + (this.calm ? 0.72 : 1.75) * (1 - ease(t)));
        const u = x + dx * r - dz * offset,
          v = z + dz * r + dx * offset;
        q.line(u + dx * side * 0.84, 0.51, v + dz * side * 0.84, u, 0.51, v, 0.14, ordnance, fade, 1, Cut.Strand, 1.5 * esc.hdr);
        q.card(Cut.Chevron, u, 0.51, v, 0.24, 0.28, i < 2 ? suit : ordnance, fade, side > 0 ? Math.PI : 0, 0, 1.6 * esc.hdr);
      }
      return;
    }
    if (b.protocol === 'flash-vent') {
      if (!b.meshSpawned && this.meshPool) {
        this.meshPool.spawn({
          kind: 'vfx_shock_wedge', x, y: 0.52, z,
          scale: [0.9, 0.8, Math.min(2.4, ventLength * 0.55)], endScale: 1.24,
          rotY: Math.PI * 0.5 - b.angle, life: 0.32,
          color: 0xe66800, rimColor: 0xffcf50, mode: ShellMode.Pyro, fresnel: 1.8, cover: 0.62, hdr: 2.3, curve: 'snap',
        });
      }
      return;
    }
    if (b.protocol === 'firestorm') {
      if (!b.meshSpawned && this.heroCel) {
        spawnPyroCelPillar(this.heroCel, x, z, 2.6 * esc.scale, 3.8 * esc.scale, b.seed, 3);
        b.meshSpawned = true;
      }
      q.deck(Cut.Corona, x, z, 2.0 * esc.scale, fire, fade * 0.74, t * 2.5, 1.32 * esc.hdr);
      q.deck(Cut.Glyph, x, z, 1.75 * esc.scale, gold, fade * 0.52, t, 1.25 * esc.hdr);
      if (!b.meshSpawned && this.meshPool) {
        this.meshPool.spawn({
          kind: 'vfx_vortex_funnel', x, y: 0.04, z,
          scale: [1.35 * esc.scale, 2.45 * esc.scale, 1.35 * esc.scale], endScale: 1.2, spinY: 8,
          life: 0.55, color: 0xe66800, rimColor: 0xffcf50,
          mode: ShellMode.Pyro, fresnel: 1.5, cover: 0.72, hdr: 2.3, curve: 'burst',
        });
      }
      return;
    }
    if (b.protocol === 'storm-network') {
      if (!b.meshSpawned && this.heroCel) {
        spawnArcCelBurst(this.heroCel, x, z, 2.6 * esc.scale, b.seed, 3, esc.scale);
        b.meshSpawned = true;
      }
      const n = this.low ? 10 : 18,
        r = 1.48 * esc.scale * (0.7 + 0.3 * ease(t));
      q.deck(Cut.Glyph, x, z, r * 1.1, arc, fade * 0.65, t, 1.6 * esc.hdr);
      for (let i = 0; i < n; i++) {
        const a = b.angle + (i * tau) / n,
          tangent = a + tau / n,
          h = 0.76 + 0.54 * Math.sin(a * 3 + t * (this.calm ? 0 : 5));
        const y = 0.76 + 0.54 * Math.sin(tangent * 3 + t * (this.calm ? 0 : 5));
        q.line(
          x + r * Math.cos(a),
          h,
          z + r * Math.sin(a),
          x + r * Math.cos(tangent),
          y,
          z + r * Math.sin(tangent),
          0.088,
          arc,
          fade,
          this.time * 4,
          Cut.Beam,
          1.9 * esc.hdr,
        );
        if (i % 3 === 0) q.card(Cut.Glow, x + r * Math.cos(a), h, z + r * Math.sin(a), 0.18, 0.18, bolt, fade * 0.82, 0, 0, Math.min(1.9, 1.6 * esc.hdr));
      }
      return;
    }

    // Cross-links and Singular seals get the new tactical Glyph deck layer.
    const reach = (singular ? 2.05 : 1.38) * esc.scale * (this.calm ? 0.72 : 1);
    q.deck(singular ? Cut.Corona : Cut.Glyph, x, z, reach * 0.92, primary, fade * 0.78, t * 1.2, 1.65 * esc.hdr);
    const n = singular ? (this.low ? 6 : 10) : this.low ? 4 : 6;
    for (let i = 0; i < n; i++) {
      const k = i % 2 ? -1 : 1,
        c = k < 0 ? primary : secondary;
      const a = b.angle + (tau * i) / n + k * ease(t) * (this.calm ? 0.09 : 0.52);
      const closing = b.protocol === 'demolition-protocol' || b.protocol === 'cold-circuit';
      const cdx = Math.cos(a),
        cdz = Math.sin(a),
        s = reach * (0.32 + 0.68 * (closing ? 1 - ease(t) : ease(t)));
      const u = x + cdx * s,
        v = z + cdz * s,
        h = 0.16 + Math.sin(Math.PI * t) * (singular ? 1.2 : 0.68);
      q.line(u - 0.32 * cdx + 0.21 * k * cdz, h * 0.52, v - 0.32 * cdz - 0.21 * k * cdx, u, h, v, 0.11, c, 1 - t, 0, Cut.Strand, 1.55 * esc.hdr);
    }
  }

  private burst(b: Burst) {
    const q = this.batch,
      { x, z, kind, seed, primary: c, radius: r } = b,
      t = b.age / b.life;
    const esc = resolveEscalation(b.meta, this.low, this.escalation);
    const tier = this.tierFromMeta(b.meta, kind === 'shatter' || kind === 'combustion' || kind === 'blast' ? 2 : 1);
    const fade = 1 - t * t,
      travel = this.calm ? 0.58 : 1;

    if (kind === 'shield' || kind === 'leech' || (kind === 'overload' && !r)) {
      if (isLogisticsOrStationId(b.meta?.id)) {
        this.logCtx.spawn3D = !b.meshSpawned;
        if (drawLogisticsBurst(
          this.logCtx,
          { x, z, u: b.u, v: b.v, radius: r, angle: b.angle, seed, t, age: b.age, life: b.life, linked: b.linked, healthRestore: b.healthRestore, victims: b.victims, meta: b.meta },
          esc,
        )) {
          b.meshSpawned = true;
          return;
        }
      }
      if (kind === 'shield' && r) q.deck(Cut.Glyph, x, z, r * esc.scale, c, fade, t * 0.8, 1.45 * esc.hdr);
      if (!b.meshSpawned && this.heroCel) {
        spawnLogisticsCelBurst(this.heroCel, x, z, Math.max(1.2, r || 1.6), seed, {
          step: esc.step,
          vitality: kind === 'leech',
          accentHex: kind === 'overload' ? CEL_LOG.brass : undefined,
        });
        b.meshSpawned = true;
      }
      this.restore(b);
      return;
    }
    if (kind === 'charge') {
      if (b.meta?.id) {
        if (isLogisticsOrStationId(b.meta.id)) {
          this.logCtx.spawn3D = !b.meshSpawned;
          if (drawLogisticsBurst(
            this.logCtx,
            { x, z, u: b.u, v: b.v, radius: r, angle: b.angle, seed, t, age: b.age, life: b.life, linked: b.linked, healthRestore: b.healthRestore, victims: b.victims, meta: b.meta },
            esc,
          )) {
            b.meshSpawned = true;
            return;
          }
        }
        this.arcCtx.spawn3D = !b.meshSpawned;
        if (drawArcBurst(
          this.arcCtx,
          { x, z, u: b.u, v: b.v, radius: r, angle: b.angle, seed, t, age: b.age, life: b.life, linked: b.linked, kind, meta: b.meta },
          esc,
        )) {
          b.meshSpawned = true;
          return;
        }
        this.ordCtx.spawn3D = !b.meshSpawned;
        if (drawOrdnanceBurst(
          this.ordCtx,
          { x, z, u: b.u, v: b.v, radius: r, angle: b.angle, seed, t, age: b.age, life: b.life, linked: b.linked, kind, meta: b.meta },
          esc,
        )) {
          b.meshSpawned = true;
          return;
        }
      }
      const h = 0.7 + 0.38 * ease(t);
      q.deck(Cut.Reticle, x, z, Math.max(0.85, r * 0.92), c, fade, t, 1.6 * esc.hdr);
      q.card(Cut.Coil, x, h, z, 0.48, 0.48, c, fade, 0, t * (this.calm ? 0 : 3), 1.6 * esc.hdr);
      q.card(Cut.Glow, x, h, z, 0.72, 0.72, c, fade);
      return;
    }

    const cold = kind === 'frost' || kind === 'shatter',
      hot = kind === 'burn' || kind === 'combustion';
    const big = kind === 'shatter' || kind === 'combustion' || kind === 'blast' || kind === 'overload' || (r > 0 && kind !== 'burn');
    const reach = (r || (big ? 1.95 : 1.04)) * esc.scale;
    const h = big ? 0.51 : 0.83;
    const snap = Cadence.impactSnap(t);
    if (b.meta?.id) {
      const spawn3D = !b.meshSpawned;
      if (isLogisticsOrStationId(b.meta.id)) {
        this.logCtx.spawn3D = spawn3D;
        if (drawLogisticsBurst(
          this.logCtx,
          { x, z, u: b.u, v: b.v, radius: r, angle: b.angle, seed, t, age: b.age, life: b.life, linked: b.linked, healthRestore: b.healthRestore, victims: b.victims, meta: b.meta },
          esc,
        )) {
          b.meshSpawned = true;
          return;
        }
      }
      const handled = drawCryoBurst(
        q,
        this.meshPool,
        {
          x, z, u: b.u, v: b.v, radius: r, angle: b.angle, seed, t, age: b.age, life: b.life,
          linked: false, meta: b.meta, victims: b.victims, protocol: b.protocol,
        },
        esc,
        this.low,
        this.calm,
        spawn3D,
        this.cryoFeedback,
        this.heroCel,
      );
      if (handled) {
        b.meshSpawned = true;
        return;
      }
      this.pyroCtx.spawn3D = spawn3D;
      if (drawPyroBurst(
        this.pyroCtx,
        {
          x, z, u: b.u, v: b.v, radius: r, angle: b.angle, seed, t, age: b.age, life: b.life,
          linked: false, meta: b.meta, protocol: b.protocol,
        },
        esc,
      )) {
        b.meshSpawned = true;
        return;
      }
      this.arcCtx.spawn3D = spawn3D;
      if (drawArcBurst(
        this.arcCtx,
        {
          x, z, u: b.u, v: b.v, radius: r, angle: b.angle, seed, t, age: b.age, life: b.life,
          linked: false, kind, meta: b.meta, protocol: b.protocol,
        },
        esc,
      )) {
        b.meshSpawned = true;
        return;
      }
      this.ordCtx.spawn3D = spawn3D;
      if (drawOrdnanceBurst(
        this.ordCtx,
        {
          x, z, u: b.u, v: b.v, radius: r, angle: b.angle, seed, t, age: b.age, life: b.life,
          linked: false, kind, meta: b.meta, protocol: b.protocol,
        },
        esc,
      )) {
        b.meshSpawned = true;
        return;
      }
    }

    // One-shot 3D faceted silhouettes + pooled dynamic lighting + distortion on high-craft foundation procs.
    if (!b.meshSpawned) {
      b.meshSpawned = true;
      if (big && tier >= 2) {
        const lInt = (tier >= 4 ? 24 : tier === 3 ? 17 : 11) * esc.light;
        this.emitFlash(x, 0.95, z, b.primaryHex, lInt, 4.2 * esc.scale, 0.24 * esc.linger, tier);
        if (kind === 'shatter') {
          this.emitShock(x, z, reach * 1.15, -0.58 * esc.light, 0.3, false);
        } else if (kind === 'combustion') {
          this.emitShock(x, z, reach * 1.25, 0.7 * esc.light, 0.34, true);
        } else if (kind === 'impact' || kind === 'blast') {
          this.emitShock(x, z, reach * 1.1, 0.52 * esc.light, 0.26, false);
        }
      }

      if (kind === 'shatter') {
        spawnCryoHeroBurst(this.heroCel, x, z, Math.max(2.2, reach), seed, esc.scale, true);
        if (esc.step >= 2) {
          spawnCryoCelBurst(this.heroCel, x, z, Math.max(2.2, reach * 1.08), seed + 19, esc.step, false, 0.78 + esc.step * 0.14);
        }
        this.meshPool.spawn({
          kind: 'vfx_shock_torus',
          x, y: 0.14, z,
          scale: Math.max(0.55, reach * 0.48),
          endScale: 1.82,
          life: 0.42 * esc.linger,
          color: 0x1b7ed6,
          rimColor: BOON_PALETTE.cryo.primary,
          mode: ShellMode.Cryo,
          scrollU: 0.3, scrollV: 2.2, noiseScale: 1.9, dispAmp: 0.04,
          fresnel: 2.1, cover: 0.56,
          hdr: (esc.step >= 3 ? 2.25 : 2.1) * esc.hdr,
          curve: 'burst',
        });
        const spireCount = this.low ? (esc.step >= 2 ? 2 : 1) : esc.step === 0 ? 1 : esc.step === 1 ? 3 : esc.step === 2 ? 5 : 7;
        for (let i = 0; i < spireCount; i++) {
          const a = b.angle + (i * tau) / spireCount + (noise(seed, i) - 0.5) * 0.35;
          const dist = (esc.step >= 3 ? 0.38 : 0.24) + noise(seed + 3, i) * reach * (esc.step >= 3 ? 0.38 : 0.26);
          const spireH = (esc.step >= 3 ? 1.42 : esc.step === 2 ? 1.08 : 0.82) + noise(seed + 7, i) * 0.55;
          this.meshPool.spawn({
            kind: i % 2 === 0 ? 'vfx_crystal_cluster' : 'vfx_crystal_obelisk',
            x: x + Math.cos(a) * dist,
            y: 0.0,
            z: z + Math.sin(a) * dist,
            scale: [0.42 + esc.step * 0.12, spireH * esc.scale, 0.42 + esc.step * 0.12],
            endScale: esc.step >= 3 ? 1.24 : 1.12,
            rotX: Math.sin(a) * 0.28,
            rotZ: -Math.cos(a) * 0.28,
            rotY: a,
            life: 0.58 * esc.linger,
            color: 0x165e9c,
            rimColor: BOON_PALETTE.cryo.primary,
            roughness: 0.14, metallic: 0.05, subsurface: 0.92, emissiveCore: 0.85,
            fresnel: 2.4, rimStrength: 0.95,
            hdr: (esc.step >= 3 ? 2.5 : 2.2) * esc.hdr,
            curve: 'snap',
          });
        }
        const shardCount = this.low ? 0 : esc.step === 0 ? 4 : esc.step === 1 ? 6 : esc.step === 2 ? 8 : 12;
        for (let i = 0; i < shardCount; i++) {
          const a = i * 2.39996 + seed;
          const spd = 3.2 + noise(seed + 11, i) * (esc.step >= 3 ? 5.6 : 4.0);
          this.meshPool.spawn({
            kind: 'vfx_ice_shard',
            x,
            y: 0.55,
            z,
            vx: Math.cos(a) * spd * esc.scale,
            vy: 2.3 + noise(seed + 13, i) * (esc.step >= 3 ? 4.4 : 2.8),
            vz: Math.sin(a) * spd * esc.scale,
            gravity: -13.5,
            scale: (esc.step === 0 ? 0.34 : 0.4 + esc.step * 0.06 + noise(seed + 17, i) * 0.18) * esc.scale,
            endScale: 0.34,
            rotX: a,
            rotY: i * 1.1,
            spinX: 6.5,
            spinY: 4.2,
            spinZ: 3.1,
            life: 0.54 * esc.linger,
            color: 0x2278bd,
            rimColor: BOON_PALETTE.cryo.primary,
            roughness: 0.12, metallic: 0.05, subsurface: 0.92, emissiveCore: 0.72,
            hdr: 2.3 * esc.hdr,
            curve: 'burst',
          });
        }
      } else if (kind === 'combustion') {
        spawnPyroHeroBurst(this.heroCel, x, z, Math.max(2.4, reach), seed, esc.scale, true);
        if (esc.step >= 2) {
          spawnPyroCelBurst(this.heroCel, x, z, Math.max(2.4, reach * 1.08), seed + 17, esc.step, false, 0.82 + esc.step * 0.14);
        }
        this.meshPool.spawn({
          kind: 'vfx_shock_torus',
          x, y: 0.16, z,
          scale: Math.max(0.55, reach * 0.46),
          endScale: 1.88,
          life: 0.42 * esc.linger,
          color: 0xff9e1b,
          rimColor: 0xffd452,
          mode: ShellMode.Pyro,
          scrollU: 0.4, scrollV: 2.5, noiseScale: 2.0, dispAmp: 0.06,
          fresnel: 2.0, cover: 0.6,
          hdr: (esc.step >= 3 ? 2.3 : 2.15) * esc.hdr,
          curve: 'burst',
        });
        this.meshPool.spawn({
          kind: 'vfx_flame_funnel',
          x, y: 0.02, z,
          scale: [0.72 * esc.scale, (1.25 + esc.step * 0.28) * esc.scale, 0.72 * esc.scale],
          endScale: 1.18,
          spinY: 5.2,
          life: 0.52 * esc.linger,
          color: 0xff9e1b,
          rimColor: 0xffd452,
          mode: ShellMode.Pyro,
          scrollU: 0.45, scrollV: 2.6, noiseScale: 2.1, dispAmp: 0.1,
          fresnel: 1.4, cover: 0.78,
          hdr: 2.3 * esc.hdr,
          curve: 'burst',
        });
        if (!this.low) {
          for (let k = 0; k < 4; k++) {
            const ka = seed + k * (tau / 4);
            this.meshPool.spawn({
              kind: 'vfx_flame_lick',
              x: x + Math.cos(ka) * 0.34, y: 0.06, z: z + Math.sin(ka) * 0.34,
              vx: Math.cos(ka) * 1.8, vy: 0.5, vz: Math.sin(ka) * 1.8,
              scale: [0.66 * esc.scale, 0.96 * esc.scale, 0.66 * esc.scale],
              endScale: 1.24, rotX: 0.52, rotY: Math.PI * 0.5 - ka,
              life: 0.44 * esc.linger,
              color: 0xff9e1b, rimColor: 0xffd452,
              mode: ShellMode.Pyro, scrollU: 0.3, scrollV: 2.8, noiseScale: 2.0, dispAmp: 0.09,
              fresnel: 1.35, cover: 0.78, hdr: 2.3 * esc.hdr, curve: 'burst',
            });
          }
        }
        if (esc.step >= 2) {
          this.meshPool.spawn({
            kind: 'ring',
            x,
            y: 0.38,
            z,
            scale: Math.max(0.42, reach * 0.34),
            endScale: esc.step >= 3 ? 2.45 : 1.95,
            spinY: 2.2,
            life: 0.44 * esc.linger,
            color: BOON_PALETTE.pyro.primary,
            rimColor: BOON_PALETTE.pyro.rim,
            hdr: (esc.step >= 3 ? 3.2 : 2.6) * esc.hdr,
            cover: 0.46,
            curve: 'burst',
          });
        }
        if (esc.step >= 3 && !this.low) {
          this.meshPool.spawn({
            kind: 'ring',
            x,
            y: 0.62,
            z,
            scale: Math.max(0.32, reach * 0.26),
            endScale: 2.05,
            rotX: 0.35,
            spinY: -2.8,
            life: 0.5 * esc.linger,
            color: BOON_PALETTE.pyro.core,
            rimColor: BOON_PALETTE.pyro.rim,
            hdr: 3.4 * esc.hdr,
            cover: 0.4,
            curve: 'burst',
          });
        }
        if (!this.low) {
          const emberCount = esc.step === 0 ? 2 : esc.step === 1 ? 3 : esc.step === 2 ? 5 : 9;
          for (let i = 0; i < emberCount; i++) {
            const a = i * 2.39996 + seed;
            const spd = 2.4 + noise(seed + 5, i) * (esc.step >= 3 ? 4.6 : 3.2);
            this.meshPool.spawn({
              kind: 'shard',
              x,
              y: 0.45,
              z,
              vx: Math.cos(a) * spd * esc.scale,
              vy: 2.6 + noise(seed + 9, i) * 3.6,
              vz: Math.sin(a) * spd * esc.scale,
              gravity: -11.0,
              scale: (0.2 + esc.step * 0.05) * esc.scale,
              endScale: 0.25,
              spinX: 7.0,
              spinY: 4.0,
              life: 0.48 * esc.linger,
              color: i % 2 ? BOON_PALETTE.pyro.core : BOON_PALETTE.pyro.primary,
              rimColor: BOON_PALETTE.pyro.rim,
              hdr: 2.6 * esc.hdr,
              cover: 0.82,
              curve: 'burst',
            });
          }
        }
      } else if (kind === 'blast' && big) {
        spawnOrdnanceHeroBurst(this.heroCel, x, z, Math.max(2.6, reach), seed, esc.scale, true);
      } else if (kind === 'arc' && r) {
        spawnArcHeroBurst(this.heroCel, x, z, Math.max(2.2, reach), seed, esc.scale, true);
      } else if (kind === 'impact' && big) {
        spawnOrdnanceHeroBurst(this.heroCel, x, z, Math.max(2.6, reach * 0.85), seed, esc.scale, true);
        this.meshPool.spawn({
          kind: 'vfx_shock_wedge',
          x,
          y: 0.62,
          z,
          scale: [0.85 * esc.scale, 0.68 * esc.scale, 0.95 * esc.scale],
          endScale: 1.55,
          rotY: Math.PI / 2 - b.angle,
          life: 0.26 * esc.linger,
          color: 0x46627f,
          rimColor: BOON_PALETTE.breacher.rim,
          mode: ShellMode.Ordnance,
          fresnel: 1.85,
          cover: 0.6,
          hdr: 2.0 * esc.hdr,
          curve: 'snap',
        });
      }
    }

    // Tight core lens glint replaces oversized flat white starburst stickers.
    if (big) {
      q.card(
        Cut.Glow,
        x,
        h + 0.16,
        z,
        0.38 * esc.scale * (0.75 + 0.35 * snap),
        0.38 * esc.scale * (0.75 + 0.35 * snap),
        cold ? frost : hot ? gold : c,
        Math.max(0, 0.48 - t * 2.2),
        seed + t * 0.8,
        t,
        (cold ? 1.18 : hot ? 1.25 : 1.15) * esc.hdr,
      );
    } else {
      q.card(Cut.Glow, x, h, z, 0.56 * esc.scale, 0.56 * esc.scale, c, 0.58 * Math.max(0, 1 - t * 3), 0, 0, 1.25 * esc.hdr);
    }

    if (kind === 'arc' && r) {
      const n = this.low ? 5 : Math.round(8 * Math.min(1.5, esc.density));
      q.deck(Cut.Corona, x, z, reach * 0.78, arc, fade * 0.58, t * 2.4, 1.65 * esc.hdr);
      for (let i = 0; i < n; i++) {
        const variation = noise(seed, i);
        const a = seed + (i * tau + variation * 1.55) / n,
          s = reach * (0.58 + 0.42 * variation);
        this.lightning(x, z, x + Math.cos(a) * s, z + Math.sin(a) * s, seed + i, t, fade, true, 0.86, 0.86, false, false, esc.hdr);
      }
      q.card(Cut.Glow, x, 0.86, z, 0.36 * esc.scale * fade, 0.36 * esc.scale * fade, bolt, fade * 0.88, 0, 0, Math.min(2.05, 1.8 * esc.hdr));
      return;
    }

    if (big && kind !== 'poison') {
      const front = reach * (0.32 + 0.68 * ease(Math.min(1, t * 1.72)));
      if (cold) {
        q.deck(Cut.Rime, x, z, front * (esc.step === 0 ? 0.78 : esc.step === 2 ? 0.96 : 1.05), ice, (esc.step === 0 ? 0.28 : 0.36) * Cadence.aftermath(t), -1 - seed, (esc.step >= 3 ? 1.35 : 1.08) * esc.hdr);
        if (esc.step >= 3) q.deck(Cut.Glyph, x, z, front * 1.02, frost, 0.72 * fade, t * 0.9, 1.3 * esc.hdr);
      } else if (hot) {
        q.deck(Cut.Corona, x, z, front * (esc.step === 0 ? 0.78 : 1.04), fire, (esc.step === 0 ? 0.76 : 0.94) * fade, t * 2.2, (esc.step >= 3 ? 1.55 : 1.18) * esc.hdr);
        if (esc.step >= 3) q.deck(Cut.Glyph, x, z, front * 0.98, gold, 0.8 * fade, t * 1.1, 1.4 * esc.hdr);
      } else if (kind === 'impact') {
        q.deckRotated(Cut.Chevron, x, z, front * 0.92, front * 0.85, -b.angle, ordnance, fade * 0.85, t, 1.7 * esc.hdr);
      } else {
        q.deck(Cut.Shock, x, z, front, c, Math.max(0, 1 - t * 1.6), seed, 1.4 * esc.hdr);
      }
      if (!this.low && kind !== 'impact' && !cold && !hot) q.deck(Cut.Glow, x, z, reach * 0.85, c, 0.16 * fade);
    }

    if (cold) {
      if (!b.meshSpawned && this.meshPool) {
        spawnCryoHeroBurst(this.heroCel, x, z, Math.max(1.8, reach), seed, esc.scale, false);
        this.meshPool.spawn({
          kind: 'vfx_crystal_cluster', x, y: 0.02, z,
          scale: [0.65 * esc.scale, 0.9 * esc.scale, 0.65 * esc.scale], endScale: 1.06,
          life: 0.45, color: 0x165e9c, rimColor: 0x7ef2ff, roughness: 0.14, subsurface: 0.92, hdr: 2.2, curve: 'hold',
        });
        b.meshSpawned = true;
      }
    } else if (hot) {
      if (!b.meshSpawned && this.meshPool) {
        spawnPyroHeroBurst(this.heroCel, x, z, Math.max(1.8, reach), seed, esc.scale, false);
        this.meshPool.spawn({
          kind: 'vfx_shock_torus', x, y: 0.14, z,
          scale: Math.max(0.52, reach * 0.44), endScale: 1.85,
          life: 0.38, color: 0xff9e1b, rimColor: 0xffd452,
          mode: ShellMode.Pyro, fresnel: 2.0, cover: 0.6, hdr: 2.3, curve: 'burst',
        });
        this.meshPool.spawn({
          kind: 'vfx_flame_funnel', x, y: 0.04, z,
          scale: [reach * 0.36, reach * 0.68, reach * 0.36], endScale: 1.18, spinY: 5,
          life: 0.42, color: 0xff9e1b, rimColor: 0xffd452,
          mode: ShellMode.Pyro, fresnel: 1.4, cover: 0.78, noiseScale: 2.1, dispAmp: 0.1, hdr: 2.3, curve: 'burst',
        });
        b.meshSpawned = true;
      }
    }
    const count = big ? (this.low ? 6 : Math.min(18, Math.round(12 * esc.density))) : this.low ? 3 : 6;
    for (let i = 0; i < count && !q.full; i++) {
      const k = noise(seed, i),
        j = noise(seed + 19, i),
        a =
          kind === 'impact' && r > 0
            ? b.angle + ((2 * (i + j)) / count - 1) * fragmentHalfAngle
            : i * 2.39996 + seed + 0.55 * k;
      const dx = Math.cos(a),
        dz = Math.sin(a);
      const life = Math.min(1, t * (1 + 0.58 * j)),
        alpha = 1 - life * life;
      if (alpha <= 0) continue;
      const s = (0.42 + 0.58 * k) * reach * ease(life) * travel;
      const u = x + dx * s,
        v = z + dz * s;
      const y = Math.max(0.08, h + travel * (life * (1.9 + 3 * j) - life * life * 4.8));
      if (cold) {
        q.line(u - dx * 0.36, Math.max(0.08, y - 0.05), v - dz * 0.36, u, y, v, 0.055, i % 3 ? ice : frost, alpha * 0.85, 1, Cut.Strand, 1.45 * esc.hdr);
      } else if (hot && i % 2 === 0) {
        q.line(u - dx * 0.32, y, v - dz * 0.32, u, y + 0.24, v, 0.072, i % 4 === 0 ? gold : fire, alpha * 0.85, 1, Cut.Strand, 1.45 * esc.hdr);
      } else if (kind === 'poison') {
        const size = 0.06 + j * 0.15;
        q.card(Cut.Pearl, u, y, v, size, size, c, alpha);
        q.card(Cut.Glow, u, y, v, size * 3, size * 3, c, alpha * 0.54);
      } else {
        const length = Math.min(s, (0.31 + k * 0.83) * (1 - life) * travel);
        const hue = kind === 'arc' ? bolt : ordnanceCore;
        q.line(u - dx * length, y - (0.46 - life) * length, v - dz * length, u, y, v, 0.05 + j * 0.051, hue, alpha, 1, Cut.Strand, 1.6 * esc.hdr);
        if (i % 3 === 0) q.card(Cut.Glow, u, y, v, 0.14, 0.14, hue, alpha, 0, 0, 1.5);
      }
    }
  }

  clear() {
    for (const spark of this.sparks) spark.age = 1;
    for (const s of this.specBursts) s.active = false;
    this.nextSpark = 0;
    this.count = 0;
    this.serial = 0;
    this.time = 0;
    this.showcaseCuts.length = 0;
    this.showcaseLife = 0;
    this.evolution.clear();
    this.batch.clear();
    this.meshPool.clear();
    this.celFlipbooks.clear();
    this.celParticles.clear();
    this.celRibbons.clear();
  }

  dispose() {
    this.batch.dispose();
    this.meshPool.dispose();
    this.celFlipbooks.dispose();
    this.celParticles.dispose();
    this.celRibbons.dispose();
  }
}
