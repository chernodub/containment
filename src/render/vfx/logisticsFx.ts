import * as T from 'three';
import type { DepthGame } from '../../DepthGame';
import type { WeaponSpecId } from '../../game/combat/CombatSystem';
import type { BoonVisualMeta } from '../../game/roguelike/boonMeta';
import type { DivisionId } from '../../game/roguelike/divisions';
import { linkPartner, stationCard } from '../../game/roguelike/stations';
import { authoredVariation as noise } from '../abilities/GraphicLanguage';
import { UNIT } from '../abilities/types';
import { BoonBatch, Cut } from './BoonBatch';
import { BOON_PALETTE, VITALITY_ROSE } from './BoonPalette';
import { Cadence, type EscalationProfile } from './BoonEscalation';
import type { BoonMeshCurve, BoonMeshPool } from './BoonMeshPool';
import { ShellMode } from './VolumetricVfxShaders';
import type { HeroCelSink } from './heroCelFx';
import {
  CEL_ARC,
  CEL_CRYO,
  CEL_LOG,
  CEL_ORD,
  CEL_PYRO,
  spawnLogisticsCelBurst,
  spawnLogisticsCelLink,
  spawnPyroCelBurst,
  spawnStationCelPulse,
} from './divisionCelFx';

const TAU = Math.PI * 2;
const clamp01 = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t);
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const yawForHeading = (angle: number) => Math.PI * 0.5 - angle;

// ============================================================================
// Canonical Milestone 6 / Phase 2 Palette (Logistics / Stations / Specializations)
// NEVER uses hostile red-orange (#ff5a36) or hostile acid-green (#9dff5a)!
// ============================================================================
const LOG_CORE = new T.Color(0xe8fbff);
const LOG_MINT = new T.Color(BOON_PALETTE.logistics.primary); // #49ffce
const LOG_EDGE = new T.Color(BOON_PALETTE.logistics.rim);     // #22a88d
const LOG_DEEP = new T.Color(0x168e82);

const ROSE = new T.Color(VITALITY_ROSE);                      // #ff658a (heal / drain ONLY)
const ROSE_CORE = new T.Color(0xfff0f5);

const TUNG_CORE = new T.Color(0xfff7e6);
const TUNG_GOLD = new T.Color(BOON_PALETTE.breacher.primary); // #f5be54
const TUNG_STEEL = new T.Color(BOON_PALETTE.breacher.rim);    // #8da6bf

const CRYO_CORE = new T.Color(0xffffff);
const CRYO_CYAN = new T.Color(BOON_PALETTE.cryo.primary);     // #7ef2ff

const PYRO_CORE = new T.Color(0xfff9ce);
const PYRO_SOLAR = new T.Color(BOON_PALETTE.pyro.primary);    // #ffb833 (NEVER #ff7a2e / #ff5a36)
const PYRO_OCHRE = new T.Color(BOON_PALETTE.pyro.rim);        // #c85a10

const ARC_CORE = new T.Color(0xf2ecff);
const ARC_VIOLET = new T.Color(BOON_PALETTE.arc.primary);     // #b480ff
const ARC_CYAN = new T.Color(BOON_PALETTE.arc.rim);           // #4ee6ff

const SCRATCH = new T.Color();

// Saturated volumetric / PBR hex tokens (zero pastel Voronoi washout)
const LOG_MINT_HEX = 0x10b88c;
const LOG_RIM_HEX = 0x52ffcf;
const LOG_DEEP_HEX = 0x105c54;
const LOG_SLATE_HEX = 0x26404a;
const LOG_LIGHT_HEX = BOON_PALETTE.logistics.light;

const ROSE_HEX = VITALITY_ROSE;
const ROSE_DEEP_HEX = 0x8f1d44;
const ROSE_LIGHT_HEX = 0xff6e96;

const TUNG_GOLD_HEX = 0xffb454;
const TUNG_STEEL_HEX = 0x46627f;
const TUNG_IRON_HEX = 0x333c47;
const TUNG_CORE_HEX = 0xfff0d0;

const CRYO_DEEP_HEX = 0x165e9c;
const CRYO_CYAN_HEX = 0x7ef2ff;
const CRYO_SHARD_HEX = 0x2278bd;
const CRYO_SHARD_RIM_HEX = 0xb8f8ff;
const CRYO_LIGHT_HEX = BOON_PALETTE.cryo.light;

const PYRO_BODY_HEX = 0xe66800;
const PYRO_CORE_HEX = 0xffcf50;
const PYRO_LIGHT_HEX = BOON_PALETTE.pyro.light;

const ARC_BODY_HEX = 0x6c30ff;
const ARC_CYAN_HEX = 0x38e2ff;
const ARC_CERAMIC_HEX = 0x2b3e54;
const ARC_LIGHT_HEX = BOON_PALETTE.arc.light;

const LOGISTICS_AND_STATION_IDS = new Set<string>([
  // 5 Logistics Supports
  'breach-harvest', 'phase-drain', 'adrenaline-surge', 'shock-absorber', 'piercing-rounds',
  // 4 Logistics Slot Augments
  'reserve-thruster', 'impact-thruster', 'blitz-reset', 'gravity-anchor',
  // 3 Station Tools
  'spotter-sight', 'return-pad', 'survey-post',
  // 5 Live Gunnery Links
  'ice-stitch', 'bank-warrant', 'pilot-light', 'switchyard', 'return-round',
  // 4 Live Flight Deck Links (Edition 18 promoted rebound & loop-current!)
  'cold-crossing', 'firebreak', 'rebound', 'loop-current',
  // 4 Live Fieldworks Links (Edition 18 promoted pile-driver, cold-storage & ground-wire!)
  'kiln-door', 'pile-driver', 'cold-storage', 'ground-wire',
  // 5 Remaining Dormant Links (clean fallback routing)
  'rescue-line', 'backsight', 'lockjaw', 'crossbeam', 'towline',
]);

export function isLogisticsOrStationId(id?: string): boolean {
  return !!id && LOGISTICS_AND_STATION_IDS.has(id);
}

export interface LogisticsFeedbackSink {
  flash(
    x: number, y: number, z: number,
    color: number, intensity: number, radius: number, duration: number, priority: number,
  ): void;
  shock(x: number, z: number, radius: number, strength: number, duration: number, heat?: boolean): void;
}

export interface LogisticsDrawContext {
  batch: BoonBatch;
  meshPool?: BoonMeshPool;
  cel?: HeroCelSink;
  feedback: LogisticsFeedbackSink;
  time: number;
  low: boolean;
  calm: boolean;
  spawn3D: boolean;
}

export interface LogisticsBurstInput {
  x: number;
  z: number;
  u: number;
  v: number;
  radius: number;
  angle: number;
  seed: number;
  t: number;
  age: number;
  life: number;
  linked: boolean;
  healthRestore?: boolean;
  victims?: readonly { readonly x: number; readonly z: number }[];
  meta?: BoonVisualMeta;
}

// ============================================================================
// 3D Volumetric Helpers (strictly zero 2D Starburst / Plume / Crescent cards,
// zero cloudy blast domes, zero tall cylinder torus walls!)
// ============================================================================

function drawPlusGlyph(
  q: BoonBatch, x: number, y: number, z: number, size: number, color: T.Color, alpha: number, hdr: number,
): void {
  const half = size * 0.5;
  const thick = size * 0.16;
  q.line(x - half, y, z, x + half, y, z, thick, color, alpha, 0, Cut.Beam, hdr);
  q.line(x, y - half, z, x, y + half, z, thick, color, alpha, 0, Cut.Beam, hdr);
}

/**
 * Horizontal sleek shock collar (`vfx_shock_torus`) with guaranteed low vertical height
 * so `sy * max(1, endScale) <= 0.24` (never forms a tall cylinder wall!).
 */
function spawnLowTorus(
  _pool: BoonMeshPool | undefined,
  _x: number, _y: number, _z: number,
  _startR: number, _endR: number,
  _life: number,
  _color: number, _rimColor: number,
  _mode: ShellMode,
  _hdr: number,
  _opts: {
    peakSy?: number;
    cover?: number;
    fresnel?: number;
    curve?: BoonMeshCurve;
    rotX?: number;
    rotY?: number;
    rotZ?: number;
    spinY?: number;
    scrollU?: number;
    scrollV?: number;
  } = {},
): void {
  // Superseded by ink-bordered CelRibbonPool sweeping arcs & crisp hex Cut.Glyph seals (purges low-poly octagonal washers).
  return;
}

/** Curved 3D aerodynamic bow-wave prow (`vfx_shock_wedge`, zero flat triangle cone!). */
function spawnShockWedge(
  pool: BoonMeshPool | undefined,
  x: number, y: number, z: number,
  heading: number,
  sx: number, sy: number, sz: number,
  life: number,
  color: number, rimColor: number,
  mode: ShellMode,
  hdr: number,
  endScale = 1.38,
  cover = 0.72,
): void {
  if (!pool) return;
  pool.spawn({
    kind: 'vfx_shock_wedge',
    x, y, z,
    scale: [sx, Math.min(0.76, sy), sz],
    endScale,
    rotY: yawForHeading(heading),
    life,
    color,
    rimColor,
    mode,
    scrollU: 0.18,
    scrollV: 2.8,
    noiseScale: 1.8,
    dispAmp: 0.032,
    fresnel: mode === ShellMode.Pyro ? 1.45 : 1.55,
    cover,
    hdr: Math.min(2.6, hdr),
    curve: 'hold',
  });
}

/** Sculpted curved holographic energy baffle (`vfx_shield_baffle`, mode 4 scanline/hex). */
function spawnShieldBaffle(
  pool: BoonMeshPool | undefined,
  x: number, y: number, z: number,
  heading: number,
  sx: number, sy: number, sz: number,
  life: number,
  color: number, rimColor: number,
  hdr: number,
  mode: ShellMode = ShellMode.Logistics,
  endScale = 1.15,
  cover = 0.68,
): void {
  if (!pool) return;
  pool.spawn({
    kind: 'vfx_shield_baffle',
    x, y, z,
    scale: [sx, sy, sz],
    endScale,
    rotY: yawForHeading(heading),
    life,
    color,
    rimColor,
    mode,
    scrollU: 0.2,
    scrollV: 1.5,
    noiseScale: 1.55,
    dispAmp: 0.02,
    fresnel: 1.55,
    cover,
    hdr: Math.min(2.55, hdr),
    curve: 'hold',
  });
}

/** Sculpted 3D razor crescent shell (`vfx_slash_crescent`, replaces flat 2D Cut.Crescent moons!). */
function spawnSlashCrescent(
  pool: BoonMeshPool | undefined,
  x: number, y: number, z: number,
  scale: number,
  rotY: number,
  rotX: number,
  rotZ: number,
  life: number,
  color: number, rimColor: number,
  mode: ShellMode,
  hdr: number,
  endScale = 1.24,
  spinY = 3.2,
  seed?: number,
): void {
  if (!pool) return;
  pool.spawn({
    kind: 'vfx_slash_crescent',
    x, y, z,
    scale: [scale, scale * 0.92, scale],
    endScale,
    rotX,
    rotY,
    rotZ,
    spinY,
    life,
    color,
    rimColor,
    mode,
    scrollU: 0.62,
    scrollV: 1.7,
    noiseScale: 1.65,
    dispAmp: 0.025,
    fresnel: 1.48,
    cover: 0.72,
    hdr: Math.min(2.6, hdr),
    curve: 'hold',
    seed,
  });
}

/** Twisted rising volumetric flame funnel (`vfx_flame_funnel`, vivid solar amber via expandFlameGrade). */
function spawnFlameFunnel(
  pool: BoonMeshPool | undefined,
  x: number, y: number, z: number,
  radius: number, height: number,
  life: number,
  hdr: number,
  seed: number,
  endScale = 1.18,
): void {
  if (!pool) return;
  pool.spawn({
    kind: 'vfx_flame_funnel',
    x, y, z,
    scale: [radius, height, radius],
    endScale,
    rotY: seed * 1.9,
    spinY: 5.2,
    life,
    color: PYRO_BODY_HEX,
    rimColor: PYRO_CORE_HEX,
    mode: ShellMode.Pyro,
    scrollU: 0.42,
    scrollV: 2.55,
    noiseScale: 2.05,
    dispAmp: 0.095,
    fresnel: 1.38,
    cover: 0.82,
    hdr: Math.min(2.75, hdr),
    curve: 'hold',
    seed: ((seed % 1) + 1) % 1,
  });
}

/** Curved 3D flame tongue (`vfx_flame_lick`, replaces flat 2D Cut.Plume puff clouds!). */
function spawnFlameLick(
  pool: BoonMeshPool | undefined,
  x: number, y: number, z: number,
  heading: number,
  scale: number,
  life: number,
  hdr: number,
  seed: number,
  speed = 1.4,
  calm = false,
): void {
  if (!pool) return;
  pool.spawn({
    kind: 'vfx_flame_lick',
    x, y, z,
    vx: calm ? 0 : Math.cos(heading) * speed,
    vy: calm ? 0 : 0.65 + noise(seed, 2) * 0.55,
    vz: calm ? 0 : Math.sin(heading) * speed,
    scale: [scale * 0.96, scale * 1.28, scale * 0.96],
    endScale: 1.28,
    rotX: 0.36 + noise(seed, 1) * 0.35,
    rotY: yawForHeading(heading),
    rotZ: (noise(seed, 3) - 0.5) * 0.55,
    spinX: calm ? 0 : 0.6,
    life,
    color: PYRO_BODY_HEX,
    rimColor: PYRO_CORE_HEX,
    mode: ShellMode.Pyro,
    scrollU: 0.28,
    scrollV: 2.75,
    noiseScale: 2.0,
    dispAmp: 0.085,
    fresnel: 1.32,
    cover: 0.82,
    hdr: Math.min(2.7, hdr),
    curve: 'hold',
    seed: ((seed % 1) + 1) % 1,
  });
}

/** Grounded sapphire-cyan 3D crystal cluster (`vfx_crystal_cluster`). */
function spawnCrystalCluster(
  pool: BoonMeshPool | undefined,
  x: number, z: number,
  sx: number, sy: number, sz: number,
  rotY: number,
  life: number,
  hdr: number,
  rimColor = CRYO_CYAN_HEX,
  endScale = 1.16,
): void {
  if (!pool) return;
  pool.spawn({
    kind: 'vfx_crystal_cluster',
    x, y: 0, z,
    scale: [sx, sy, sz],
    endScale,
    rotY,
    life,
    color: CRYO_DEEP_HEX,
    rimColor,
    roughness: 0.14,
    metallic: 0.05,
    subsurface: 0.92,
    emissiveCore: 0.85,
    fresnel: 2.4,
    rimStrength: 0.96,
    scrollSpeed: 0.18,
    hdr: Math.min(2.35, hdr),
    curve: 'snap',
  });
}

/** Tumbling gunmetal/iron slag slabs with hot amber fracture seams (`vfx_slag_chunk`). */
function spawnSlagChunks(
  ctx: LogisticsDrawContext,
  x: number, y: number, z: number,
  count: number, speed: number,
  rimColor: number,
  gravity = -14, scale = 0.22, life = 0.36, axis?: number, spread = Math.PI,
): void {
  const pool = ctx.meshPool;
  if (!pool || !ctx.spawn3D || ctx.low || ctx.calm || count <= 0) return;
  for (let i = 0; i < count; i++) {
    const a = axis !== undefined
      ? axis + (count > 1 ? (i / (count - 1) - 0.5) * 2 * spread : 0)
      : (i * TAU) / count + 0.32;
    const spd = speed * (0.72 + 0.44 * noise(x + z, i));
    const sc = scale * (0.8 + 0.45 * noise(x * 1.3 + z, i + 7));
    pool.spawn({
      kind: 'vfx_slag_chunk',
      x, y, z,
      vx: Math.cos(a) * spd,
      vy: 1.9 + 2.3 * noise(x * 1.7 + z, i),
      vz: Math.sin(a) * spd,
      gravity,
      scale: [sc * 0.95, sc * 0.72, sc * 1.15],
      endScale: 0.68,
      rotX: noise(x, i + 2) * TAU,
      rotY: yawForHeading(a),
      rotZ: noise(z, i + 5) * TAU,
      spinX: 8, spinY: 5,
      life,
      color: TUNG_IRON_HEX,
      rimColor,
      roughness: 0.38,
      metallic: 0.78,
      subsurface: 0.0,
      emissiveCore: 1.35,
      fresnel: 2.5,
      rimStrength: 0.9,
      scrollSpeed: 0.15,
      hdr: 2.2,
      curve: 'burst',
    });
  }
}

/** Tumbling faceted crystal/kinetic shards (`vfx_ice_shard`). */
function spawnIceShards(
  ctx: LogisticsDrawContext,
  x: number, y: number, z: number,
  count: number, speed: number,
  baseColor: number, rimColor: number,
  gravity = -11, scale = 0.18, life = 0.3, axis?: number, spread = Math.PI,
): void {
  const pool = ctx.meshPool;
  if (!pool || !ctx.spawn3D || ctx.low || ctx.calm || count <= 0) return;
  for (let i = 0; i < count; i++) {
    const a = axis !== undefined
      ? axis + (count > 1 ? (i / (count - 1) - 0.5) * 2 * spread : 0)
      : (i * TAU) / count + 0.3;
    const spd = speed * (0.75 + 0.4 * noise(x + z, i));
    pool.spawn({
      kind: 'vfx_ice_shard',
      x, y, z,
      vx: Math.cos(a) * spd,
      vy: 1.8 + 2.2 * noise(x * 1.7 + z, i),
      vz: Math.sin(a) * spd,
      gravity,
      scale: [scale, scale * 0.75, scale * 1.4],
      endScale: 0.35,
      rotY: yawForHeading(a),
      spinX: 6, spinY: 4,
      life,
      color: baseColor,
      rimColor,
      roughness: 0.14,
      metallic: 0.08,
      subsurface: 0.88,
      emissiveCore: 0.75,
      fresnel: 2.2,
      rimStrength: 0.92,
      hdr: 2.15,
      curve: 'burst',
    });
  }
}

/** Sculpted holographic beacon hardware burst (`vfx_holo_beacon`). */
function spawnHoloBeacon(
  pool: BoonMeshPool | undefined,
  x: number, y: number, z: number,
  sx: number, sy: number, sz: number,
  life: number,
  rimColor: number,
  hdr: number,
  spinY = 2.6,
): void {
  if (!pool) return;
  pool.spawn({
    kind: 'vfx_holo_beacon',
    x, y, z,
    scale: [sx, sy, sz],
    endScale: 0.86,
    spinY,
    life,
    color: LOG_SLATE_HEX,
    rimColor,
    roughness: 0.32,
    metallic: 0.7,
    subsurface: 0.38,
    emissiveCore: 1.75,
    fresnel: 2.1,
    rimStrength: 0.98,
    scrollSpeed: 0.35,
    hdr: Math.min(2.3, hdr),
    curve: 'hold',
  });
}

/** Sculpted Arc ceramic-steel insulator pylon burst (`vfx_arc_insulator`). */
function spawnArcInsulator(
  pool: BoonMeshPool | undefined,
  x: number, y: number, z: number,
  sx: number, sy: number, sz: number,
  life: number,
  rimColor: number,
  hdr: number,
  spinY = 3.2,
): void {
  if (!pool) return;
  pool.spawn({
    kind: 'vfx_arc_insulator',
    x, y, z,
    scale: [sx, sy, sz],
    endScale: 0.85,
    spinY,
    life,
    color: ARC_CERAMIC_HEX,
    rimColor,
    roughness: 0.3,
    metallic: 0.66,
    subsurface: 0.15,
    emissiveCore: 1.95,
    fresnel: 2.1,
    rimStrength: 1.12,
    scrollSpeed: 0.6,
    hdr: Math.min(2.35, hdr),
    curve: 'hold',
  });
}

/** Helical 3D vortex funnel (`vfx_vortex_funnel`). */
function spawnVortexFunnel(
  pool: BoonMeshPool | undefined,
  x: number, y: number, z: number,
  radius: number, height: number,
  life: number,
  color: number, rimColor: number,
  mode: ShellMode,
  hdr: number,
  endScale = 0.25,
  curve: BoonMeshCurve = 'implode',
  spinY = -7.5,
): void {
  if (!pool) return;
  pool.spawn({
    kind: 'vfx_vortex_funnel',
    x, y, z,
    scale: [radius, height, radius],
    endScale,
    spinY,
    life,
    color,
    rimColor,
    mode,
    scrollU: 0.85,
    scrollV: 2.2,
    noiseScale: 1.9,
    dispAmp: 0.045,
    fresnel: 1.75,
    cover: 0.68,
    hdr: Math.min(2.35, hdr),
    curve,
  });
}

function drawBrokenMintArc(
  q: BoonBatch, x: number, z: number, r: number, alpha: number, time: number, calm: boolean, hdr: number, ticks = 8,
): void {
  const spin = calm ? 0 : time * 0.25;
  q.deck(Cut.Glyph, x, z, r, LOG_MINT, alpha * 0.48, spin, hdr * 0.8);
  const seg = Math.max(4, Math.min(ticks, 12));
  for (let i = 0; i < seg; i++) {
    const a = spin + (i * TAU) / seg;
    const len = r * (i % 2 === 0 ? 0.14 : 0.08);
    const c = Math.cos(a), s = Math.sin(a);
    q.line(x + c * (r - len), 0.058, z + s * (r - len), x + c * (r + 0.03), 0.058, z + s * (r + 0.03), 0.026, LOG_CORE, alpha * 0.72, 0, Cut.Strand, hdr);
  }
}

/** Tiny soft core glint (strictly <= 0.36m, never a cardboard starburst diamond!). */
function tinyGlint(q: BoonBatch, x: number, y: number, z: number, r: number, color: T.Color, alpha: number, hdr: number): void {
  q.card(Cut.Glow, x, y, z, Math.min(0.42, r), Math.min(0.42, r), color, alpha * 0.85, 0, 0, Math.min(2.2, hdr));
}

/** Draw all 5 Logistics Supports (Form A & B), 4 Augments, 3 Station Tools, 13 live Edition 18 Links + 5 Dormant fallbacks. */
export function drawLogisticsBurst(
  ctx: LogisticsDrawContext,
  b: LogisticsBurstInput,
  esc: EscalationProfile,
): boolean {
  const id = b.meta?.id;
  if (!id || !LOGISTICS_AND_STATION_IDS.has(id)) return false;

  const { x, z, u, v, radius, angle, seed, t, linked, healthRestore, victims } = b;
  const form = b.meta?.form;
  const q = ctx.batch;
  const pool = ctx.meshPool;
  const calm = ctx.calm;
  const low = ctx.low;
  const fade = Math.max(0, 1 - t * t);
  const snap = Cadence.impactSnap(t);
  const grow = calm ? 0.75 : easeOut(clamp01(t * 2.2));
  const hdr = esc.hdr;
  const dx = u - x, dz = v - z;
  const span = Math.hypot(dx, dz);
  const dir = span > 0.05 ? Math.atan2(dz, dx) : angle;

  // --------------------------------------------------------------------------
  // 1. LOGISTICS SUPPORTS (5 cards × Form A/B = 10 distinct behaviors)
  // --------------------------------------------------------------------------
  if (id === 'breach-harvest') {
    const isHeal = !!healthRestore;
    const bodyCol = isHeal ? ROSE : LOG_MINT;
    const coreCol = isHeal ? ROSE_CORE : LOG_CORE;
    const shellCol = isHeal ? ROSE_DEEP_HEX : LOG_MINT_HEX;
    const rimCol = isHeal ? ROSE_HEX : LOG_RIM_HEX;
    const lightHex = isHeal ? ROSE_LIGHT_HEX : LOG_LIGHT_HEX;
    if (form === 'b') {
      // Field Salvage collection burst: sculpted holo beacon + curved baffle + tiny glint (no muddy pink torus!)
      const r = (1.5 - 1.2 * grow) * esc.scale;
      q.deck(Cut.Corona, x, z, Math.max(0.28, r), bodyCol, fade * 0.55, t * 1.8, 1.3 * hdr);
      tinyGlint(q, x, 0.86, z, 0.34 * esc.scale, coreCol, fade, 2.0 * hdr);
      if (isHeal) drawPlusGlyph(q, x, 1.12, z, 0.44 * (0.8 + 0.3 * snap), ROSE_CORE, fade, 2.3 * hdr);
      if (ctx.spawn3D && pool) {
        if (ctx.cel) spawnLogisticsCelBurst(ctx.cel, x, z, 1.4, seed, { step: esc.step, vitality: isHeal });
        spawnHoloBeacon(pool, x, 0.04, z, 0.32, 0.56, 0.32, 0.42, rimCol, 2.35 * hdr, 3.2);
        if (!low) {
          spawnShieldBaffle(pool, x, 0.14, z, dir, 0.72, 0.76, 0.72, 0.44, shellCol, rimCol, 2.35 * hdr, ShellMode.Logistics, 1.2, 0.58);
          spawnIceShards(ctx, x, 0.48, z, Math.round(3 * esc.density), 2.8, isHeal ? ROSE_DEEP_HEX : LOG_SLATE_HEX, rimCol, -9, 0.14, 0.28);
        }
        ctx.feedback.flash(x, 0.85, z, lightHex, 10 * esc.light, 3.6, 0.2, 2);
      }
    } else {
      // Form A: Breach Entry siphon ribbon from killed foe -> marine + protective curved holo baffles
      if (linked && span > 0.1) {
        q.line(x, 0.82, z, u, 0.92, v, 0.15 * esc.scale, bodyCol, fade * 0.95, ctx.time * 4, Cut.Beam, 2.3 * hdr);
        q.line(x, 0.82, z, u, 0.92, v, 0.055, coreCol, fade, 0, Cut.Strand, 2.5 * hdr);
      }
      const mx = linked ? u : x, mz = linked ? v : z;
      q.deck(Cut.Glyph, mx, mz, 0.95 * esc.scale, bodyCol, fade * 0.68, t * 0.6, 1.45 * hdr);
      tinyGlint(q, mx, 0.94, mz, 0.32 * esc.scale, coreCol, fade, 2.0 * hdr);
      if (isHeal) drawPlusGlyph(q, mx, 1.22, mz, 0.36, ROSE_CORE, fade, 2.2 * hdr);
      if (ctx.spawn3D && pool) {
        if (ctx.cel) {
          spawnLogisticsCelBurst(ctx.cel, mx, mz, 1.4, seed, { step: esc.step, vitality: isHeal });
          if (linked && span > 0.1) spawnLogisticsCelLink(ctx.cel, x, z, mx, mz, seed + 3, isHeal ? 0xff658a : CEL_LOG.mint, isHeal ? 0xfff0f5 : CEL_LOG.core, isHeal ? 0x3b0a1f : CEL_LOG.ink, 0.20, 0.30);
        }
        spawnLowTorus(pool, mx, 0.56, mz, 1.15, 0.5, 0.32, shellCol, rimCol, ShellMode.Logistics, 2.05 * hdr, { peakSy: 0.18, curve: 'snap' });
        for (const side of low ? [0] : [-1, 1]) {
          spawnShieldBaffle(pool, mx, 0.28, mz, dir + side * Math.PI * 0.5, 0.72, 0.82, 0.72, 0.38, shellCol, rimCol, 1.95 * hdr, ShellMode.Logistics, 1.06);
        }
        ctx.feedback.flash(mx, 0.9, mz, lightHex, 9 * esc.light, 3.2, 0.18, 2);
      }
    }
    return true;
  }

  if (id === 'phase-drain') {
    const gained = !!healthRestore;
    const primary = gained ? ROSE : LOG_MINT;
    const shellCol = gained ? ROSE_DEEP_HEX : LOG_MINT_HEX;
    const rimCol = gained ? ROSE_HEX : LOG_RIM_HEX;
    const light = gained ? ROSE_LIGHT_HEX : LOG_LIGHT_HEX;
    const mx = linked ? u : x, mz = linked ? v : z;
    const pts = victims?.length ? victims : [{ x, z }];
    if (form === 'b') {
      // Return Tap: razor-hot return beam from shot victim -> marine + low imploding collar + siphon shards
      q.line(x, 0.88, z, mx, 0.92, mz, 0.16 * esc.scale, primary, fade * 0.95, ctx.time * 5, Cut.Beam, 2.4 * hdr);
      q.line(x, 0.88, z, mx, 0.92, mz, 0.055, gained ? ROSE_CORE : LOG_CORE, fade, 0, Cut.Strand, 2.6 * hdr);
      q.deck(Cut.Glyph, x, z, 0.85 * esc.scale, LOG_MINT, fade * 0.65, t * 0.8, 1.45 * hdr);
      tinyGlint(q, x, 0.88, z, 0.34 * esc.scale, primary, fade, 2.1 * hdr);
      if (ctx.spawn3D && pool) {
        if (ctx.cel) {
          spawnLogisticsCelBurst(ctx.cel, x, z, 1.35, seed, { step: esc.step, vitality: gained });
          spawnLogisticsCelLink(ctx.cel, x, z, mx, mz, seed + 5, gained ? 0xff658a : CEL_LOG.mint, gained ? 0xfff0f5 : CEL_LOG.core, gained ? 0x3b0a1f : CEL_LOG.ink, 0.20, 0.30);
        }
        spawnLowTorus(pool, x, 0.22, z, 1.05, 0.42, 0.3, LOG_MINT_HEX, rimCol, ShellMode.Logistics, 2.1 * hdr, { peakSy: 0.18 });
        spawnSlashCrescent(pool, x, 0.72, z, 0.62, yawForHeading(dir), 0.28, -0.35, 0.26, shellCol, rimCol, ShellMode.Logistics, 2.0 * hdr, 1.18, 4.2, seed);
        spawnIceShards(ctx, x, 0.78, z, 2, 4.2, LOG_SLATE_HEX, rimCol, 0, 0.13, 0.22, dir, 0.22);
        ctx.feedback.flash(x, 0.9, z, light, 9 * esc.light, 3.0, 0.18, 2);
      }
    } else {
      // Double Draw: dual braided phase tethers + low target collars + sculpted receiver core
      for (let i = 0; i < Math.min(3, pts.length); i++) {
        const pt = pts[i];
        if (Math.hypot(mx - pt.x, mz - pt.z) > 0.08) {
          q.line(pt.x, 0.82, pt.z, mx, 0.92, mz, 0.15 * esc.scale, LOG_MINT, fade * 0.9, ctx.time * 4 + i, Cut.Beam, 2.25 * hdr);
          q.line(pt.x, 0.82, pt.z, mx, 0.92, mz, 0.06, gained ? ROSE_CORE : LOG_CORE, fade, 0, Cut.Strand, 2.55 * hdr);
        }
        q.deck(Cut.Glyph, pt.x, pt.z, 0.85 * esc.scale, LOG_EDGE, fade * 0.68, t * 0.7 + i * 0.5, 1.45 * hdr);
        if (ctx.spawn3D && pool) {
          spawnLowTorus(pool, pt.x, 0.2, pt.z, 1.08, 0.44, 0.34, LOG_MINT_HEX, rimCol, ShellMode.Logistics, 2.0 * hdr, { peakSy: 0.18 });
        }
      }
      tinyGlint(q, mx, 0.96, mz, 0.34 * esc.scale, LOG_CORE, fade, 2.1 * hdr);
      if (ctx.spawn3D && pool) {
        if (ctx.cel) spawnLogisticsCelBurst(ctx.cel, mx, mz, 1.45, seed, { step: esc.step, vitality: gained });
        spawnHoloBeacon(pool, mx, 0.5, mz, 0.24, 0.32, 0.24, 0.28, rimCol, 2.1 * hdr, 4.5);
        ctx.feedback.flash(mx, 0.9, mz, light, 11 * esc.light, 3.5, 0.2, 2);
      }
    }
    return true;
  }

  if (id === 'adrenaline-surge') {
    if (form === 'b') {
      // Quickstep: twin flanking swept 3D shock wedges + low torus wake
      q.deck(Cut.Corona, x, z, (0.55 + 0.85 * grow) * esc.scale, LOG_MINT, fade * 0.62, t * 2.2, 1.35 * hdr);
      for (const side of [-1, 1]) {
        const a = dir + side * Math.PI * 0.5;
        q.card(Cut.Chevron, x + Math.cos(a) * (0.5 + 0.4 * grow), 0.85, z + Math.sin(a) * (0.5 + 0.4 * grow), 0.58, 0.44, side < 0 ? LOG_MINT : LOG_CORE, fade, -a, t, 2.2 * hdr);
      }
      if (ctx.spawn3D && pool) {
        if (ctx.cel) spawnLogisticsCelBurst(ctx.cel, x, z, 1.6, seed, { step: esc.step, angle: dir });
        for (const side of [-1, 1]) {
          const a = dir + side * Math.PI * 0.5;
          spawnShockWedge(pool, x + Math.cos(a) * 0.35, 0.68, z + Math.sin(a) * 0.35, a, 0.44, 0.32, 0.72, 0.24, LOG_MINT_HEX, LOG_RIM_HEX, ShellMode.Logistics, 2.05 * hdr, 1.35, 0.62);
        }
        spawnLowTorus(pool, x, 0.2, z, 0.45, 1.65 * esc.scale, 0.24, LOG_MINT_HEX, LOG_RIM_HEX, ShellMode.Logistics, 1.95 * hdr, { peakSy: 0.16 });
        ctx.feedback.flash(x, 0.85, z, LOG_LIGHT_HEX, 9 * esc.light, 3.0, 0.16, 2);
      }
    } else {
      // Riposte: sculpted 3D slash crescent + forward shock wedge + low torus at marine
      const tx = linked ? u : x, tz = linked ? v : z;
      q.deck(Cut.Chevron, x, z, 0.95 * esc.scale, LOG_MINT, fade * 0.65, t, 1.6 * hdr);
      tinyGlint(q, tx, 0.95, tz, 0.36 * esc.scale, LOG_CORE, fade, 2.1 * hdr);
      if (ctx.spawn3D && pool) {
        if (ctx.cel) spawnLogisticsCelBurst(ctx.cel, tx, tz, 1.55, seed, { step: esc.step, angle: dir });
        spawnSlashCrescent(pool, tx, 0.88, tz, 0.92 * esc.scale, yawForHeading(dir), 0.32, 0.42, 0.26, LOG_MINT_HEX, LOG_RIM_HEX, ShellMode.Logistics, 2.15 * hdr, 1.28, 4.4, seed);
        spawnShockWedge(pool, tx, 0.78, tz, dir, 0.58, 0.36, 1.05, 0.22, LOG_MINT_HEX, LOG_RIM_HEX, ShellMode.Logistics, 2.1 * hdr, 1.3, 0.64);
        spawnLowTorus(pool, x, 0.45, z, 0.52, 1.95 * esc.scale, 0.26, LOG_MINT_HEX, LOG_RIM_HEX, ShellMode.Logistics, 2.0 * hdr, { peakSy: 0.18 });
        ctx.feedback.flash(tx, 0.9, tz, LOG_LIGHT_HEX, 11 * esc.light, 3.5, 0.18, 2);
        ctx.feedback.shock(tx, tz, 1.4, 0.35, 0.18);
      }
    }
    return true;
  }

  if (id === 'shock-absorber') {
    if (form === 'b') {
      // Shock Carrier impact detonation: radial hexagonal armor blast with curved baffles & grounded crystal clusters
      const r = Math.max(2.6, radius || 3.44) * esc.scale;
      q.deck(Cut.Glyph, x, z, r * (0.4 + 0.6 * grow), LOG_MINT, fade * 0.72, t * 1.1, 1.65 * hdr);
      q.deck(Cut.Corona, x, z, r * grow, CRYO_CYAN, fade * 0.55, t * 2.0, 1.35 * hdr);
      tinyGlint(q, x, 0.88, z, 0.38 * esc.scale, LOG_CORE, fade, 2.1 * hdr);
      if (ctx.spawn3D && pool) {
        if (ctx.cel) spawnLogisticsCelBurst(ctx.cel, x, z, r * 0.82, seed, { step: esc.step === 0 ? 1 : esc.step, accentHex: CEL_CRYO.cyan, accentInk: CEL_CRYO.ink });
        spawnLowTorus(pool, x, 0.24, z, 0.55, r * 0.98, 0.32, LOG_MINT_HEX, CRYO_CYAN_HEX, ShellMode.Logistics, 2.1 * hdr, { peakSy: 0.22 });
        const baffles = low ? 2 : 3;
        for (let i = 0; i < baffles; i++) {
          const a = seed + (i * TAU) / baffles;
          spawnShieldBaffle(pool, x + Math.cos(a) * 0.45, 0.12, z + Math.sin(a) * 0.45, a, 0.95, 0.88, 0.88, 0.34, LOG_MINT_HEX, CRYO_CYAN_HEX, 2.05 * hdr, ShellMode.Logistics, 1.35);
        }
        const clusters = low ? 2 : 4;
        for (let i = 0; i < clusters; i++) {
          const a = seed + (i * TAU) / clusters + 0.3;
          spawnCrystalCluster(pool, x + Math.cos(a) * r * 0.44, z + Math.sin(a) * r * 0.44, 0.34, 0.58, 0.34, -a, 0.42, 2.1 * hdr, LOG_RIM_HEX);
        }
        ctx.feedback.flash(x, 0.9, z, CRYO_LIGHT_HEX, 13 * esc.light, 4.5, 0.22, 2);
        ctx.feedback.shock(x, z, r, 0.5, 0.26);
      }
    } else {
      // Form A: Front Vent forward directional shield baffle + swept 3D shock wedge (zero flat white triangle!)
      const r = Math.max(3.4, radius || 5.47) * esc.scale;
      const fx = Math.cos(angle), fz = Math.sin(angle);
      const mid = r * (0.3 + 0.45 * grow);
      q.deckRotated(Cut.Chevron, x + fx * mid, z + fz * mid, r * 0.54, r * 0.62, -angle, LOG_MINT, fade * 0.72, t, 1.8 * hdr);
      if (ctx.spawn3D && pool) {
        if (ctx.cel) spawnLogisticsCelBurst(ctx.cel, x + fx * 1.4, z + fz * 1.4, 2.2, seed, { step: esc.step, angle, accentHex: CEL_CRYO.cyan, accentInk: CEL_CRYO.ink });
        spawnShieldBaffle(pool, x + fx * 0.65, 0.08, z + fz * 0.65, angle, 1.15, 1.05, 1.0, 0.36, LOG_MINT_HEX, CRYO_CYAN_HEX, 2.1 * hdr, ShellMode.Logistics, 1.32, 0.72);
        spawnShockWedge(pool, x + fx * 0.9, 0.58, z + fz * 0.9, angle, 1.05, 0.58, Math.min(2.4, r * 0.5), 0.28, LOG_MINT_HEX, CRYO_CYAN_HEX, ShellMode.Logistics, 2.05 * hdr, 1.48, 0.62);
        spawnSlashCrescent(pool, x + fx * (mid * 0.95), 0.52, z + fz * (mid * 0.95), r * 0.34, yawForHeading(angle), 0.16, 0.18, 0.28, CRYO_DEEP_HEX, CRYO_CYAN_HEX, ShellMode.Cryo, 2.0 * hdr, 1.24, 1.8, seed);
        spawnIceShards(ctx, x + fx * 0.9, 0.65, z + fz * 0.9, low ? 0 : 4, 5.2, CRYO_SHARD_HEX, CRYO_SHARD_RIM_HEX, -8, 0.16, 0.3, angle, 0.85);
        ctx.feedback.flash(x + fx * 1.5, 0.9, z + fz * 1.5, LOG_LIGHT_HEX, 10 * esc.light, 4.0, 0.2, 2);
        ctx.feedback.shock(x + fx * 1.5, z + fz * 1.5, 3.2, 0.42, 0.24);
      }
    }
    return true;
  }

  if (id === 'piercing-rounds') {
    if (form === 'b') {
      // Cross Bore: intersecting sculpted 3D slash crescents + crisp perpendicular holo laser X
      const a1 = angle + Math.PI * 0.25, a2 = angle - Math.PI * 0.25;
      const len = 0.98 * esc.scale;
      for (const a of [a1, a2]) {
        const c = Math.cos(a), s = Math.sin(a);
        q.line(x - c * len, 0.9, z - s * len, x + c * len, 0.9, z + s * len, 0.14, LOG_CORE, fade, 0, Cut.Beam, 2.5 * hdr);
      }
      tinyGlint(q, x, 0.92, z, 0.38 * esc.scale, LOG_CORE, fade, 2.2 * hdr);
      if (ctx.spawn3D && pool) {
        spawnSlashCrescent(pool, x, 0.85, z, 0.78 * esc.scale, yawForHeading(a1), 0.48, 0.38, 0.24, LOG_MINT_HEX, LOG_RIM_HEX, ShellMode.Logistics, 2.15 * hdr, 1.26, 3.4, seed);
        spawnSlashCrescent(pool, x, 0.85, z, 0.78 * esc.scale, yawForHeading(a2), -0.44, -0.34, 0.24, LOG_MINT_HEX, CRYO_CYAN_HEX, ShellMode.Logistics, 2.15 * hdr, 1.26, -3.4, seed + 0.37);
        spawnIceShards(ctx, x, 0.88, z, low ? 0 : 4, 4.8, LOG_SLATE_HEX, LOG_RIM_HEX, -6, 0.15, 0.24);
        ctx.feedback.flash(x, 0.9, z, LOG_LIGHT_HEX, 12 * esc.light, 3.4, 0.18, 2);
        ctx.feedback.shock(x, z, 1.8, 0.38, 0.18);
      }
    } else {
      // Carry Through: forward mint exit-wound beam + compact 3D wedge
      if (linked && span > 0.08) {
        q.line(x, 0.88, z, u, 0.88, v, 0.15 * esc.scale, LOG_MINT, fade, ctx.time * 4, Cut.Beam, 2.4 * hdr);
        q.line(x, 0.88, z, u, 0.88, v, 0.055, LOG_CORE, fade, 0, Cut.Strand, 2.6 * hdr);
      }
      q.card(Cut.Chevron, x, 0.86, z, 0.62 * esc.scale, 0.48 * esc.scale, LOG_MINT, fade, -dir, t, 2.1 * hdr);
      const rx = linked ? u : x, rz = linked ? v : z;
      tinyGlint(q, rx, 0.88, rz, 0.35 * esc.scale, LOG_CORE, fade, 2.1 * hdr);
      if (ctx.spawn3D && pool) {
        spawnShockWedge(pool, rx, 0.78, rz, dir, 0.42, 0.28, 0.78, 0.18, LOG_MINT_HEX, LOG_RIM_HEX, ShellMode.Logistics, 2.05 * hdr, 1.32, 0.62);
        spawnIceShards(ctx, rx, 0.85, rz, low ? 0 : 3, 5.2, LOG_SLATE_HEX, LOG_RIM_HEX, -5, 0.14, 0.22, dir, 0.35);
        ctx.feedback.flash(rx, 0.88, rz, LOG_LIGHT_HEX, 10 * esc.light, 2.8, 0.14, 2);
      }
    }
    return true;
  }

  // --------------------------------------------------------------------------
  // 2. LOGISTICS SLOT AUGMENTS (4 active items)
  // --------------------------------------------------------------------------
  if (id === 'reserve-thruster') {
    const back = angle + Math.PI;
    const bx = Math.cos(back), bz = Math.sin(back);
    for (let i = 0; i < 2; i++) {
      const off = 0.35 + i * 0.45 + grow * 0.4;
      q.card(Cut.Chevron, x + bx * off, 0.84, z + bz * off, 0.58 + i * 0.18, 0.42 + i * 0.14, i === 0 ? LOG_CORE : LOG_MINT, fade * (1 - i * 0.22), -angle, t, 2.2 * hdr);
    }
    for (const side of [-1, 1]) {
      const sx = -bz * side * 0.24, sz = bx * side * 0.24;
      q.line(x + sx, 0.88, z + sz, x + sx + bx * 1.15, 0.82, z + sz + bz * 1.15, 0.06, LOG_MINT, fade, 0, Cut.Beam, 2.2 * hdr);
    }
    if (ctx.spawn3D && pool && !low) {
      for (const side of [-1, 1]) {
        const sx = -bz * side * 0.24, sz = bx * side * 0.24;
        spawnShockWedge(pool, x + sx, 0.82, z + sz, back, 0.36, 0.26, 0.72, 0.22, LOG_MINT_HEX, LOG_RIM_HEX, ShellMode.Logistics, 2.05 * hdr, 1.42, 0.62);
      }
    }
    return true;
  }

  if (id === 'impact-thruster') {
    // Crash Landing: low sleek shock collar + short vortex downwash + heavy gunmetal slag debris
    const r = Math.max(3.0, radius || 4.22) * esc.scale;
    q.deck(Cut.Glyph, x, z, r, LOG_MINT, fade * 0.68, t * 0.6, 1.45 * hdr);
    q.deck(Cut.Corona, x, z, r * (0.22 + 0.78 * grow), LOG_MINT, fade * 0.55, t * 1.8, 1.32 * hdr);
    tinyGlint(q, x, 0.6, z, 0.38 * esc.scale, TUNG_CORE, fade, 2.0 * hdr);
    if (ctx.spawn3D && pool) {
      if (ctx.cel) spawnLogisticsCelBurst(ctx.cel, x, z, r * 0.8, seed, { step: 2, accentHex: CEL_ORD.gold, accentInk: CEL_ORD.ink });
      spawnLowTorus(pool, x, 0.16, z, 0.65, r * 0.96, 0.32, LOG_MINT_HEX, TUNG_GOLD_HEX, ShellMode.Logistics, 2.05 * hdr, { peakSy: 0.22 });
      spawnVortexFunnel(pool, x, 0.08, z, r * 0.36, 1.15, 0.3, LOG_MINT_HEX, TUNG_GOLD_HEX, ShellMode.Logistics, 1.9 * hdr, 1.38, 'snap', 6.5);
      spawnSlagChunks(ctx, x, 0.24, z, low ? 0 : 6, 4.6, TUNG_GOLD_HEX, -16, 0.22, 0.38);
      ctx.feedback.flash(x, 0.8, z, LOG_LIGHT_HEX, 11 * esc.light, 4.8, 0.22, 2);
      ctx.feedback.shock(x, z, r, 0.48, 0.28);
    }
    return true;
  }

  if (id === 'blitz-reset') {
    // Rewind: twin counter-spinning 3D slash crescents + low torus snap collar
    q.deck(Cut.Glyph, x, z, 1.1 * esc.scale, LOG_MINT, fade * 0.65, -t * 1.6, 1.55 * hdr);
    if (ctx.spawn3D && pool) {
      spawnSlashCrescent(pool, x, 0.92, z, 0.82 * esc.scale, seed, 0.24, 0.35, 0.28, LOG_MINT_HEX, LOG_RIM_HEX, ShellMode.Logistics, 2.1 * hdr, 1.14, 6.2, seed);
      spawnSlashCrescent(pool, x, 0.72, z, 0.76 * esc.scale, seed + Math.PI, -0.22, -0.35, 0.28, LOG_DEEP_HEX, LOG_RIM_HEX, ShellMode.Logistics, 2.0 * hdr, 1.14, -6.2, seed + 0.5);
      spawnLowTorus(pool, x, 0.58, z, 1.02, 0.62, 0.28, LOG_MINT_HEX, LOG_RIM_HEX, ShellMode.Logistics, 2.05 * hdr, { peakSy: 0.16, spinY: 8.5 });
      ctx.feedback.flash(x, 0.9, z, LOG_LIGHT_HEX, 9 * esc.light, 3.0, 0.16, 2);
    }
    return true;
  }

  if (id === 'gravity-anchor') {
    if (linked && span > 0.08) {
      // Enemy pull tether
      q.line(x, 0.72, z, u, 0.65, v, 0.12, LOG_MINT, fade * 0.92, ctx.time * 4, Cut.Beam, 2.25 * hdr);
      q.line(x, 0.72, z, u, 0.65, v, 0.045, ARC_VIOLET, fade * 0.85, 0, Cut.Strand, 2.4 * hdr);
      return true;
    }
    // Inward gravity implosion: swirling 3D vortex funnel + low imploding torus + insulator core
    const r = Math.max(3.5, radius || 5.94) * esc.scale;
    const pull = Cadence.implode(t);
    q.deck(Cut.Corona, x, z, r * pull, LOG_MINT, fade * 0.52, -t * 2.5, 1.32 * hdr);
    q.deck(Cut.Reticle, x, z, r * (0.28 + 0.72 * pull), ARC_VIOLET, fade * 0.78, t, 1.9 * hdr);
    q.deck(Cut.Glyph, x, z, 1.35 * esc.scale, LOG_CORE, fade * 0.65, -t * 1.4, 1.55 * hdr);
    if (ctx.spawn3D && pool) {
      if (ctx.cel) spawnLogisticsCelBurst(ctx.cel, x, z, r * 0.72, seed, { step: 2, accentHex: CEL_ARC.violet, accentInk: CEL_ARC.ink });
      spawnLowTorus(pool, x, 0.2, z, r * 0.85, 0.35, 0.38, LOG_MINT_HEX, ARC_CYAN_HEX, ShellMode.Arc, 2.15 * hdr, { peakSy: 0.22, curve: 'implode', spinY: -6.5 });
      spawnVortexFunnel(pool, x, 0.06, z, r * 0.42, 1.55, 0.4, ARC_BODY_HEX, LOG_RIM_HEX, ShellMode.Arc, 2.15 * hdr, 0.28, 'implode', -8.0);
      spawnArcInsulator(pool, x, 0.1, z, 0.28, 0.44, 0.28, 0.38, LOG_RIM_HEX, 2.1 * hdr, -5.0);
      ctx.feedback.flash(x, 0.85, z, 0x7c8cff, 12 * esc.light, 5.5, 0.24, 2);
      ctx.feedback.shock(x, z, r, -0.55, 0.3);
    }
    return true;
  }

  // --------------------------------------------------------------------------
  // 3. STATION TOOLS (3 active)
  // --------------------------------------------------------------------------
  if (id === 'spotter-sight') {
    if (form === 'b' && linked) {
      q.line(x, 0.92, z, u, 0.88, v, 0.075, LOG_CORE, fade, 0, Cut.Beam, 2.5 * hdr);
      tinyGlint(q, u, 0.9, v, 0.38 * esc.scale, LOG_MINT, fade, 2.3 * hdr);
      if (ctx.spawn3D && pool) {
        spawnHoloBeacon(pool, u, 0.04, v, 0.26, 0.52, 0.26, 0.38, LOG_RIM_HEX, 2.3 * hdr, 4.2);
        spawnSlashCrescent(pool, u, 0.68, v, 0.62, yawForHeading(dir), 0.22, 0.26, 0.32, LOG_MINT_HEX, LOG_RIM_HEX, ShellMode.Logistics, 2.35 * hdr, 1.18, 4.5);
        ctx.feedback.flash(u, 0.9, v, LOG_LIGHT_HEX, 10 * esc.light, 3.2, 0.15, 2);
      }
    } else {
      q.deck(Cut.Reticle, x, z, 1.55 - 0.82 * grow, LOG_CORE, fade * 0.85, t, 1.9 * hdr);
      if (ctx.spawn3D && pool) {
        spawnHoloBeacon(pool, x, 0.45, z, 0.2, 0.3, 0.2, 0.32, LOG_RIM_HEX, 2.0 * hdr, 3.5);
      }
    }
    return true;
  }

  if (id === 'return-pad') {
    const px = linked ? u : x, pz = linked ? v : z;
    if (linked && span > 0.08) {
      q.line(x, 0.55, z, u, 0.55, v, 0.16, LOG_MINT, fade * 0.95, ctx.time * 5, Cut.Beam, 2.4 * hdr);
      q.card(Cut.Chevron, x + dx * grow, 0.62, z + dz * grow, 0.64, 0.48, LOG_CORE, fade, -dir, t, 2.3 * hdr);
    }
    const r = 2.4 * esc.scale;
    q.deck(Cut.Glyph, px, pz, r, LOG_MINT, fade * 0.68, t * 0.9, 1.45 * hdr);
    q.deck(Cut.Corona, px, pz, r * (0.3 + 0.7 * grow), LOG_CORE, fade * 0.48, t * 1.6, 1.3 * hdr);
    if (ctx.spawn3D && pool) {
      if (ctx.cel) spawnLogisticsCelBurst(ctx.cel, px, pz, 1.9, seed, { step: 2 });
      // Sleek low shock collar (peak sy=0.20, NEVER a tall donut wall!) + real 3D holo beacon & curved shield baffles
      spawnLowTorus(pool, px, 0.14, pz, 0.65, r * 0.98, 0.32, LOG_MINT_HEX, LOG_RIM_HEX, ShellMode.Logistics, 2.05 * hdr, { peakSy: 0.2 });
      spawnHoloBeacon(pool, px, 0.02, pz, 0.42, 0.72, 0.42, 0.42, LOG_RIM_HEX, 2.2 * hdr, 2.4);
      if (!low) {
        for (let i = 0; i < 2; i++) {
          spawnShieldBaffle(pool, px, 0.06, pz, dir + i * Math.PI, 1.05, 0.78, 1.05, 0.38, LOG_MINT_HEX, LOG_RIM_HEX, 1.95 * hdr, ShellMode.Logistics, 1.18, 0.68);
        }
      }
      ctx.feedback.flash(px, 0.85, pz, LOG_LIGHT_HEX, 12 * esc.light, 4.0, 0.2, 2);
      ctx.feedback.shock(px, pz, 2.5, 0.45, 0.22);
    }
    return true;
  }

  if (id === 'survey-post') {
    const r = 1.95 * esc.scale;
    q.deck(Cut.Glyph, x, z, r * 0.95, LOG_MINT, fade * 0.62, t * 0.8, 1.4 * hdr);
    q.deck(Cut.Corona, x, z, r * (0.28 + 0.72 * grow), LOG_MINT, fade * 0.48, t * 1.6, 1.3 * hdr);
    q.card(Cut.Chevron, x + Math.cos(dir) * (0.6 + 0.9 * grow), 0.72, z + Math.sin(dir) * (0.6 + 0.9 * grow), 0.78, 0.58, LOG_CORE, fade, -dir, t, 2.2 * hdr);
    if (ctx.spawn3D && pool) {
      if (ctx.cel) spawnLogisticsCelBurst(ctx.cel, x, z, 1.75, seed, { step: 1, angle: dir });
      spawnLowTorus(pool, x, 0.14, z, 0.55, r * 1.05, 0.3, LOG_MINT_HEX, LOG_RIM_HEX, ShellMode.Logistics, 2.05 * hdr, { peakSy: 0.2 });
      spawnHoloBeacon(pool, x, 0.02, z, 0.46, 0.95, 0.46, 0.44, LOG_RIM_HEX, 2.25 * hdr, 1.8);
      if (!low) {
        spawnShieldBaffle(pool, x, 0.08, z, dir, 0.92, 0.82, 0.92, 0.38, LOG_MINT_HEX, LOG_RIM_HEX, 1.95 * hdr, ShellMode.Logistics, 1.24, 0.68);
      }
      ctx.feedback.flash(x, 0.85, z, LOG_LIGHT_HEX, 11 * esc.light, 3.6, 0.18, 2);
    }
    return true;
  }

  // --------------------------------------------------------------------------
  // 4. ALL 13 LIVE EDITION 18 STATION LINKS
  // --------------------------------------------------------------------------

  // --- GUNNERY (5) ---
  if (id === 'ice-stitch') {
    // OFFENDER #1 ANNIHILATED: Zero repeating 2D mint Cut.Crescent moons!
    // Replaced with staggered alternating-roll sculpted 3D vfx_slash_crescent waves + grounded sapphire vfx_crystal_cluster nodes!
    const mx = (x + u) * 0.5, mz = (z + v) * 0.5;
    q.line(x, 0.82, z, u, 0.82, v, 0.22 * esc.scale, CRYO_CYAN, fade, ctx.time * 4, Cut.Beam, 2.5 * hdr);
    q.line(x, 0.82, z, u, 0.82, v, 0.075, CRYO_CORE, fade, 0, Cut.Strand, 2.7 * hdr);
    const n = low ? 2 : 4;
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n;
      const px = x + dx * k, pz = z + dz * k;
      q.deck(Cut.Rime, px, pz, 0.95, CRYO_CYAN, fade * 0.58, -seed - i, 1.32 * hdr);
    }
    if (ctx.spawn3D && pool) {
      if (ctx.cel) {
        spawnLogisticsCelLink(ctx.cel, x, z, u, v, seed, CEL_CRYO.cyan, CEL_CRYO.white, CEL_CRYO.ink, 0.24, 0.34);
        spawnLogisticsCelBurst(ctx.cel, mx, mz, 1.5, seed + 3, { step: 1, accentHex: CEL_CRYO.cyan, accentInk: CEL_CRYO.ink });
      }
      const waves = low ? 2 : 4;
      for (let i = 0; i < waves; i++) {
        const k = (i + 0.5) / waves;
        const px = x + dx * k, pz = z + dz * k;
        const flip = i % 2 === 0 ? 1 : -1;
        const waveScale = (0.76 + 0.24 * Math.sin(k * Math.PI)) * esc.scale;
        spawnSlashCrescent(
          pool, px, 0.58 + 0.16 * (i % 2), pz,
          waveScale,
          yawForHeading(dir) + flip * (0.48 + i * 0.28),
          0.32 * flip,
          0.38 * flip,
          0.54,
          i % 2 ? CRYO_DEEP_HEX : LOG_MINT_HEX,
          i % 2 ? CRYO_CYAN_HEX : LOG_RIM_HEX,
          i % 2 ? ShellMode.Cryo : ShellMode.Logistics,
          2.55 * hdr,
          1.22,
          flip * 2.2,
          (seed * 0.19 + i * 0.29) % 1,
        );
      }
      const cCount = low ? 2 : 5;
      for (let i = 0; i < cCount; i++) {
        const k = (i + 0.5) / cCount;
        const side = i % 2 === 0 ? 0.18 : -0.18;
        const nx = -Math.sin(dir), nz = Math.cos(dir);
        spawnCrystalCluster(
          pool,
          x + dx * k + nx * side,
          z + dz * k + nz * side,
          0.32 + 0.08 * (i % 2),
          0.52 + 0.24 * Math.sin(k * Math.PI),
          0.32 + 0.08 * (i % 2),
          -dir + i * 0.7,
          0.48,
          2.2 * hdr,
          i % 2 ? CRYO_CYAN_HEX : LOG_RIM_HEX,
          1.15,
        );
      }
      ctx.feedback.flash(mx, 0.9, mz, CRYO_LIGHT_HEX, 14 * esc.light, 4.8, 0.22, 3);
      ctx.feedback.shock(mx, mz, 2.6, -0.35, 0.2);
    }
    return true;
  }

  if (id === 'bank-warrant') {
    // OFFENDER #2 ANNIHILATED: Zero flat white 2D triangle cone!
    // Replaced with swept curved 3D vfx_shock_wedge prow + curved tungsten-mint vfx_shield_baffle + dark gunmetal slag!
    q.deck(Cut.Glyph, x, z, 1.38 * esc.scale, LOG_MINT, fade * 0.68, t, 1.55 * hdr);
    tinyGlint(q, x, 0.9, z, 0.38 * esc.scale, TUNG_CORE, fade, 2.1 * hdr);
    for (let i = 0; i < 2; i++) {
      const k = Math.min(1, grow * (0.55 + i * 0.35));
      q.card(Cut.Chevron, x + dx * k, 0.82, z + dz * k, 0.86, 0.66, i ? LOG_MINT : TUNG_GOLD, fade, -dir, t, 2.2 * hdr);
    }
    if (ctx.spawn3D && pool) {
      if (ctx.cel) spawnLogisticsCelBurst(ctx.cel, x, z, 1.8, seed, { step: 2, accentHex: CEL_ORD.gold, accentInk: CEL_ORD.ink, angle: dir });
      spawnShockWedge(pool, x, 0.64, z, dir, 0.98, 0.68, 1.95, 0.48, TUNG_STEEL_HEX, TUNG_GOLD_HEX, ShellMode.Ordnance, 2.55 * hdr, 1.38, 0.72);
      spawnShieldBaffle(pool, x + Math.cos(dir) * 0.35, 0.12, z + Math.sin(dir) * 0.35, dir, 0.92, 0.96, 0.92, 0.52, LOG_MINT_HEX, TUNG_GOLD_HEX, 2.45 * hdr, ShellMode.Logistics, 1.24, 0.66);
      spawnSlagChunks(ctx, x, 0.7, z, low ? 0 : 5, 5.4, TUNG_GOLD_HEX, -10, 0.24, 0.44, dir, 0.45);
      ctx.feedback.flash(x, 0.9, z, 0xf5c469, 15 * esc.light, 4.5, 0.22, 3);
      ctx.feedback.shock(x, z, 2.8, 0.55, 0.24);
    }
    return true;
  }

  if (id === 'pilot-light') {
    // OFFENDER #3 ANNIHILATED: Zero flat circular Cut.Plume puff clouds!
    // Replaced with rising twisted 3D vfx_flame_funnel + radially pitched vfx_flame_lick tongues (vivid solar gold via expandFlameGrade!)
    q.line(x, 0.76, z, u, 0.76, v, 0.19 * esc.scale, PYRO_SOLAR, fade, ctx.time * 4, Cut.Beam, 2.4 * hdr);
    q.line(x, 0.76, z, u, 0.76, v, 0.07, LOG_MINT, fade * 0.85, 0, Cut.Strand, 2.2 * hdr);
    q.deck(Cut.Cinder, u, v, 1.7 * esc.scale, PYRO_OCHRE, fade * 0.68, -seed - 1.5, 1.25 * hdr);
    q.deck(Cut.Corona, u, v, 1.75 * esc.scale * grow, PYRO_SOLAR, fade * 0.52, t * 2, 1.32 * hdr);
    q.deck(Cut.Glyph, u, v, 1.48 * esc.scale, LOG_MINT, fade * 0.64, t, 1.55 * hdr);
    if (ctx.spawn3D && pool) {
      if (ctx.cel) {
        spawnLogisticsCelLink(ctx.cel, x, z, u, v, seed, CEL_PYRO.gold, CEL_PYRO.core, CEL_PYRO.ink, 0.24, 0.34);
        spawnLogisticsCelBurst(ctx.cel, u, v, 1.8, seed + 5, { step: 2, accentHex: CEL_PYRO.amber, accentInk: CEL_PYRO.ink });
      }
      const licks = low ? 2 : 4;
      for (let i = 0; i < licks; i++) {
        const k = (i + 0.35) / licks;
        spawnFlameLick(
          pool,
          x + dx * k, 0.14, z + dz * k,
          dir + (i % 2 === 0 ? 0.36 : -0.36),
          (0.82 + 0.32 * k) * esc.scale,
          0.58,
          2.65 * hdr,
          seed + i * 1.37,
          0.9,
          calm,
        );
      }
      spawnFlameFunnel(pool, u, 0.04, v, 0.96 * esc.scale, 2.05 * esc.scale, 0.64, 2.75 * hdr, seed, 1.18);
      spawnSlagChunks(ctx, u, 0.55, v, low ? 0 : 4, 3.8, PYRO_CORE_HEX, -9, 0.22, 0.44);
      ctx.feedback.flash(u, 0.9, v, PYRO_LIGHT_HEX, 15 * esc.light, 4.8, 0.24, 3);
      ctx.feedback.shock(u, v, 2.4, 0.45, 0.3, true);
    }
    return true;
  }

  if (id === 'switchyard') {
    q.deck(Cut.Glyph, x, z, 1.15 * esc.scale, LOG_MINT, fade * 0.68, t * 1.2, 1.6 * hdr);
    if (span > 0.08) {
      q.line(x, 0.86, z, u, 0.86, v, 0.22 * esc.scale, ARC_VIOLET, fade, seed + t * 3, Cut.Discharge, 2.8 * hdr);
      q.line(x, 0.86, z, u, 0.86, v, 0.075, ARC_CORE, fade, 0, Cut.Strand, 2.9 * hdr);
      tinyGlint(q, u, 0.88, v, 0.36 * esc.scale, ARC_CYAN, fade, 2.2 * hdr);
    }
    if (ctx.spawn3D && pool) {
      if (ctx.cel) {
        spawnLogisticsCelBurst(ctx.cel, x, z, 1.5, seed, { step: 2, accentHex: CEL_ARC.violet, accentInk: CEL_ARC.ink });
        if (span > 0.08) spawnLogisticsCelLink(ctx.cel, x, z, u, v, seed + 7, CEL_ARC.cyan, CEL_ARC.white, CEL_ARC.ink, 0.22, 0.32);
      }
      spawnHoloBeacon(pool, x, 0.02, z, 0.36, 0.72, 0.36, 0.36, ARC_CYAN_HEX, 2.25 * hdr, 3.2);
      spawnArcInsulator(pool, u, 0.02, v, 0.28, 0.52, 0.28, 0.34, LOG_RIM_HEX, 2.2 * hdr, -3.5);
      spawnLowTorus(pool, u, 0.42, v, 0.38, 1.55 * esc.scale, 0.26, ARC_BODY_HEX, LOG_RIM_HEX, ShellMode.Arc, 2.15 * hdr, { peakSy: 0.18 });
      ctx.feedback.flash(x, 0.9, z, ARC_LIGHT_HEX, 16 * esc.light, 5.2, 0.22, 3);
    }
    return true;
  }

  if (id === 'return-round') {
    const quiet = (b.meta?.tier ?? 2) <= 1;
    const gain = quiet ? 0.58 : 1.0;
    if (span > 0.08) {
      q.line(x, 0.85, z, u, 0.85, v, 0.2 * esc.scale * gain, LOG_MINT, fade * gain, ctx.time * 5, Cut.Beam, 2.4 * hdr * gain);
      q.line(x, 0.85, z, u, 0.85, v, 0.06 * gain, LOG_CORE, fade * gain, 0, Cut.Strand, 2.6 * hdr * gain);
      q.card(Cut.Chevron, x + dx * grow, 0.88, z + dz * grow, 0.68 * gain, 0.52 * gain, LOG_CORE, fade, -dir, t, 2.3 * hdr);
    }
    if (!quiet) {
      tinyGlint(q, x, 0.9, z, 0.34 * esc.scale, LOG_CORE, fade, 2.1 * hdr);
      if (ctx.spawn3D && pool) {
        if (ctx.cel) {
          spawnLogisticsCelLink(ctx.cel, x, z, u, v, seed, CEL_LOG.mint, CEL_LOG.core, CEL_LOG.ink, 0.22, 0.30);
          spawnLogisticsCelBurst(ctx.cel, u, v, 1.35, seed + 11, { step: 1, angle: dir + Math.PI });
        }
        spawnSlashCrescent(pool, u, 0.82, v, 0.72 * esc.scale, yawForHeading(dir + Math.PI), 0.24, -0.28, 0.26, LOG_MINT_HEX, LOG_RIM_HEX, ShellMode.Logistics, 2.1 * hdr, 1.2, 3.8, seed);
        spawnLowTorus(pool, u, 0.52, v, 0.36, 1.48 * esc.scale, 0.24, LOG_MINT_HEX, LOG_RIM_HEX, ShellMode.Logistics, 2.05 * hdr, { peakSy: 0.16 });
        spawnIceShards(ctx, x, 0.8, z, low ? 0 : 2, 4.4, LOG_SLATE_HEX, LOG_RIM_HEX, -4, 0.13, 0.24, dir, 0.2);
        ctx.feedback.flash(u, 0.9, v, LOG_LIGHT_HEX, 11 * esc.light, 3.4, 0.18, 2);
      }
    }
    return true;
  }

  // --- FLIGHT DECK (4) ---
  if (id === 'cold-crossing') {
    const mx = (x + u) * 0.5, mz = (z + v) * 0.5;
    const len = Math.max(2.0, span);
    const n = low ? 3 : 5;
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n;
      const px = x + dx * k, pz = z + dz * k;
      q.deck(Cut.Rime, px, pz, 1.25 * esc.scale, i % 2 ? CRYO_CYAN : LOG_MINT, fade * 0.7, -seed - i, 1.4 * hdr);
      if (i % 2 === 0) q.deck(Cut.Glyph, px, pz, 1.1 * esc.scale, LOG_MINT, fade * 0.62, t * 0.8, 1.45 * hdr);
    }
    for (const pt of victims ?? []) {
      tinyGlint(q, pt.x, 0.9, pt.z, 0.36, CRYO_CORE, fade, 2.1 * hdr);
    }
    if (ctx.spawn3D && pool) {
      spawnSlashCrescent(pool, mx, 0.72, mz, Math.min(1.65, len * 0.42), yawForHeading(dir), 0.24, 0.2, 0.36, CRYO_DEEP_HEX, CRYO_CYAN_HEX, ShellMode.Cryo, 2.2 * hdr, 1.24, 2.1, seed);
      const pairs = low ? 2 : 3;
      const nx = -Math.sin(dir), nz = Math.cos(dir);
      for (let i = 0; i < pairs; i++) {
        const k = (i + 0.5) / pairs;
        const px = x + dx * k, pz = z + dz * k;
        for (const side of low ? [1] : [-1, 1]) {
          spawnCrystalCluster(pool, px + nx * side * 0.92, pz + nz * side * 0.92, 0.38, 0.68, 0.38, -dir + side * 0.45, 0.58, 2.2 * hdr, i % 2 ? CRYO_CYAN_HEX : LOG_RIM_HEX);
        }
      }
      spawnIceShards(ctx, mx, 0.55, mz, low ? 0 : 4, 4.4, CRYO_SHARD_HEX, CRYO_SHARD_RIM_HEX, -9, 0.16, 0.36);
      ctx.feedback.flash(mx, 0.95, mz, CRYO_LIGHT_HEX, 17 * esc.light, 6.0, 0.26, 3);
      ctx.feedback.shock(mx, mz, 3.2, -0.55, 0.28);
    }
    return true;
  }

  if (id === 'firebreak') {
    // Twin crosswise solar gold-amber curtains: ZERO Cut.Plume, ZERO Cut.Crescent, ZERO flat cone!
    q.deck(Cut.Glyph, x, z, 1.38 * esc.scale, LOG_MINT, fade * 0.66, t * 1.1, 1.5 * hdr);
    for (const side of [1, -1]) {
      const ex = x + dx * side, ez = z + dz * side;
      const heading = dir + (side < 0 ? Math.PI : 0);
      const plates = low ? 2 : 4;
      for (let i = 0; i < plates; i++) {
        const k = (i + 0.5) / plates;
        const px = x + (ex - x) * k, pz = z + (ez - z) * k;
        q.deck(Cut.Cinder, px, pz, 1.18 * esc.scale, PYRO_OCHRE, fade * 0.68, -seed - i * 1.4, 1.25 * hdr);
        if (ctx.spawn3D && pool) {
          spawnFlameLick(pool, px, 0.12, pz, heading + (i % 2 ? 0.26 : -0.26), 0.96 * esc.scale, 0.58, 2.65 * hdr, seed + i + side * 2.1, 0.9, calm);
        }
      }
      if (ctx.spawn3D && pool) {
        spawnShockWedge(pool, x, 0.55, z, heading, 1.05, 0.62, 1.95, 0.5, PYRO_BODY_HEX, PYRO_CORE_HEX, ShellMode.Pyro, 2.55 * hdr, 1.36, 0.72);
      }
    }
    if (ctx.spawn3D && pool) {
      if (ctx.cel) spawnLogisticsCelBurst(ctx.cel, x, z, 1.85, seed, { step: 2, accentHex: CEL_PYRO.amber, accentInk: CEL_PYRO.ink, angle: dir });
      spawnFlameFunnel(pool, x, 0.04, z, 0.88 * esc.scale, 1.95 * esc.scale, 0.62, 2.75 * hdr, seed + 0.4, 1.16);
      spawnSlagChunks(ctx, x, 0.62, z, low ? 0 : 6, 4.2, PYRO_CORE_HEX, -9, 0.24, 0.46);
      ctx.feedback.flash(x, 0.95, z, PYRO_LIGHT_HEX, 15 * esc.light, 5.8, 0.28, 3);
      ctx.feedback.shock(x, z, 5.0, 0.55, 0.42, true);
    }
    return true;
  }

  if (id === 'rebound') {
    // Edition 18 LIVE: Flight Deck × Ordnance — kinetic deflection baffle + curved shock wedge + slag
    q.deck(Cut.Glyph, x, z, 1.32 * esc.scale, LOG_MINT, fade * 0.68, t * 1.4, 1.6 * hdr);
    q.line(x, 0.75, z, u, 0.75, v, 0.22 * esc.scale, TUNG_GOLD, fade, ctx.time * 4, Cut.Beam, 2.4 * hdr);
    q.line(x, 0.75, z, u, 0.75, v, 0.075, TUNG_CORE, fade, 0, Cut.Strand, 2.6 * hdr);
    for (let i = 0; i < (low ? 2 : 3); i++) {
      const k = Math.min(1, grow * (0.35 + i * 0.32));
      q.card(Cut.Chevron, x + dx * k, 0.82, z + dz * k, 1.05, 0.78, i === 0 ? TUNG_CORE : TUNG_GOLD, fade, -dir, t, 2.3 * hdr);
    }
    if (ctx.spawn3D && pool) {
      if (ctx.cel) spawnStationCelPulse(ctx.cel, x, z, 2.0, seed, 'rebound', u, v);
      spawnShockWedge(pool, x, 0.64, z, dir, 0.92, 0.58, 1.85, 0.3, TUNG_STEEL_HEX, TUNG_GOLD_HEX, ShellMode.Ordnance, 2.15 * hdr, 1.42, 0.66);
      spawnShieldBaffle(pool, x - Math.cos(dir) * 0.2, 0.08, z - Math.sin(dir) * 0.2, dir, 0.95, 0.92, 0.85, 0.34, TUNG_STEEL_HEX, LOG_RIM_HEX, 2.0 * hdr, ShellMode.Logistics, 1.18, 0.7);
      spawnLowTorus(pool, x, 0.24, z, 0.6, 2.25 * esc.scale, 0.28, LOG_MINT_HEX, TUNG_GOLD_HEX, ShellMode.Logistics, 2.0 * hdr, { peakSy: 0.2 });
      spawnSlagChunks(ctx, x, 0.6, z, low ? 0 : 6, 5.6, TUNG_GOLD_HEX, -11, 0.21, 0.36, dir, 0.5);
      ctx.feedback.flash(x, 0.9, z, 0xf5c469, 15 * esc.light, 5.0, 0.24, 3);
      ctx.feedback.shock(x, z, 3.4, 0.55, 0.24);
    }
    return true;
  }

  if (id === 'loop-current') {
    // Edition 18 LIVE: Flight Deck × Arc — holo beacon + insulator pylon + high-voltage discharge wire
    q.deck(Cut.Glyph, x, z, 1.42 * esc.scale, LOG_MINT, fade * 0.7, -t * 1.5, 1.65 * hdr);
    q.line(x, 0.86, z, u, 0.86, v, 0.26 * esc.scale, ARC_VIOLET, fade, ctx.time * 5, Cut.Discharge, 2.9 * hdr);
    q.line(x, 0.86, z, u, 0.86, v, 0.095, ARC_CYAN, fade, ctx.time * 6, Cut.Beam, 2.5 * hdr);
    q.line(x, 0.86, z, u, 0.86, v, 0.055, ARC_CORE, fade, 0, Cut.Strand, 2.9 * hdr);
    for (let i = 0; i < (low ? 2 : 3); i++) {
      const k = (i + 0.5) / (low ? 2 : 3);
      tinyGlint(q, x + dx * k, 0.86, z + dz * k, 0.32, i % 2 ? ARC_CYAN : LOG_MINT, fade, 2.1 * hdr);
    }
    if (ctx.spawn3D && pool) {
      if (ctx.cel) spawnStationCelPulse(ctx.cel, x, z, 2.0, seed, 'loop-current', u, v);
      spawnLowTorus(pool, x, 0.36, z, 0.56, 2.15 * esc.scale, 0.3, ARC_BODY_HEX, LOG_RIM_HEX, ShellMode.Arc, 2.15 * hdr, { peakSy: 0.2 });
      spawnHoloBeacon(pool, x, 0.02, z, 0.4, 0.78, 0.4, 0.38, ARC_CYAN_HEX, 2.25 * hdr, 3.0);
      spawnArcInsulator(pool, u, 0.02, v, 0.3, 0.56, 0.3, 0.36, LOG_RIM_HEX, 2.2 * hdr, -3.2);
      ctx.feedback.flash((x + u) * 0.5, 0.9, (z + v) * 0.5, ARC_LIGHT_HEX, 16 * esc.light, 5.5, 0.24, 3);
      ctx.feedback.shock((x + u) * 0.5, (z + v) * 0.5, 2.8, 0.45, 0.22);
    }
    return true;
  }

  // --- FIELDWORKS (4) ---
  if (id === 'kiln-door') {
    // Threshold Furnace Vent: unidirectional solar gold-amber furnace funnel + curved shock wedge + flame licks
    q.deck(Cut.Glyph, x, z, 1.5 * esc.scale, LOG_MINT, fade * 0.68, t * 0.9, 1.6 * hdr);
    q.card(Cut.Chevron, x + Math.cos(dir) * 0.9, 0.78, z + Math.sin(dir) * 0.9, 1.15, 0.86, PYRO_CORE, fade, -dir, t, 2.35 * hdr);
    const plates = low ? 3 : 5;
    for (let i = 0; i < plates; i++) {
      const k = (i + 0.5) / plates;
      const px = x + dx * k, pz = z + dz * k;
      q.deck(Cut.Cinder, px, pz, 1.28 * esc.scale, PYRO_OCHRE, fade * 0.72, -seed - i, 1.28 * hdr);
      if (ctx.spawn3D && pool) {
        spawnFlameLick(pool, px, 0.14, pz, dir + (i % 2 ? 0.28 : -0.28), 0.98 * esc.scale, 0.58, 2.65 * hdr, seed + i * 1.1, 1.2, calm);
      }
    }
    q.deck(Cut.Corona, u, v, 1.85 * esc.scale * grow, PYRO_SOLAR, fade * 0.48, t * 2, 1.32 * hdr);
    if (ctx.spawn3D && pool) {
      if (ctx.cel) spawnLogisticsCelBurst(ctx.cel, x, z, 1.9, seed, { step: 2, accentHex: CEL_PYRO.gold, accentInk: CEL_PYRO.ink, angle: dir });
      spawnShockWedge(pool, x, 0.66, z, dir, 1.3, 0.72, 2.35, 0.52, PYRO_BODY_HEX, PYRO_CORE_HEX, ShellMode.Pyro, 2.55 * hdr, 1.36, 0.72);
      spawnFlameFunnel(pool, u, 0.06, v, 0.98 * esc.scale, 2.1 * esc.scale, 0.64, 2.75 * hdr, seed + 0.3, 1.18);
      spawnSlagChunks(ctx, x, 0.68, z, low ? 0 : 6, 5.2, PYRO_CORE_HEX, -9, 0.25, 0.46, dir, 0.55);
      ctx.feedback.flash(x, 0.95, z, PYRO_LIGHT_HEX, 17 * esc.light, 6.0, 0.28, 3);
      ctx.feedback.shock(u, v, 4.5, 0.6, 0.4, true);
    }
    return true;
  }

  if (id === 'pile-driver') {
    // Edition 18 LIVE: Fieldworks × Ordnance — seismic anvil stop-blast with low collar + heavy gunmetal slag slabs
    const r = Math.min(3.1, Math.max(2.2, (radius || 5.47) * 0.56)) * esc.scale;
    q.deck(Cut.Glyph, x, z, r * 0.92, TUNG_GOLD, fade * 0.68, t * 0.5, 1.45 * hdr);
    q.deck(Cut.Corona, x, z, r * (0.24 + 0.76 * grow), TUNG_GOLD, fade * 0.52, t * 1.8, 1.32 * hdr);
    tinyGlint(q, x, 0.72, z, 0.4 * esc.scale, TUNG_CORE, fade, 2.05 * hdr);
    if (ctx.spawn3D && pool) {
      if (ctx.cel) spawnStationCelPulse(ctx.cel, x, z, r, seed, 'pile-driver');
      spawnVortexFunnel(pool, x, 0.1, z, r * 0.42, 1.5, 0.48, TUNG_STEEL_HEX, TUNG_GOLD_HEX, ShellMode.Ordnance, 2.45 * hdr, 1.28, 'hold', 5.0);
      spawnSlagChunks(ctx, x, 0.35, z, low ? 0 : 7, 4.8, TUNG_GOLD_HEX, -16, 0.34, 0.56);
      ctx.feedback.flash(x, 0.9, z, 0xf5c469, 14 * esc.light, 5.2, 0.24, 3);
      ctx.feedback.shock(x, z, r, 0.55, 0.26);
    }
    return true;
  }

  if (id === 'cold-storage') {
    // Edition 18 LIVE: Fieldworks × Cryo — sapphire crystal clusters + crisp low cryo collar
    if (!linked && radius < 2.0) {
      q.deck(Cut.Glyph, x, z, 0.92 * esc.scale, LOG_MINT, fade * 0.7, t * 0.8, 1.55 * hdr);
      tinyGlint(q, x, 0.86, z, 0.34 * esc.scale, CRYO_CORE, Math.max(0, 1 - t * 2.2), 1.95 * hdr);
      if (ctx.spawn3D && pool) {
        spawnCrystalCluster(pool, x, z, 0.34, 0.62, 0.34, seed, 0.42, 2.15 * hdr, LOG_RIM_HEX);
      }
      return true;
    }
    const r = Math.max(3.0, radius || 3.75) * esc.scale;
    q.deck(Cut.Rime, x, z, r * grow, CRYO_CYAN, fade * 0.76, -seed, 1.45 * hdr);
    q.deck(Cut.Glyph, x, z, r * 0.86, LOG_MINT, fade * 0.68, t * 0.9, 1.6 * hdr);
    q.deck(Cut.Corona, x, z, r * (0.3 + 0.7 * grow), CRYO_CORE, fade * 0.5, t * 2.0, 1.32 * hdr);
    if (ctx.spawn3D && pool) {
      if (ctx.cel) spawnStationCelPulse(ctx.cel, x, z, r * 0.85, seed, 'cold-storage');
      const clusters = low ? 3 : 6;
      for (let i = 0; i < clusters; i++) {
        const a = seed + (i * TAU) / clusters;
        spawnCrystalCluster(pool, x + Math.cos(a) * r * 0.54, z + Math.sin(a) * r * 0.54, 0.44, 0.85, 0.44, a, 0.58, 2.2 * hdr, i % 2 ? CRYO_CYAN_HEX : LOG_RIM_HEX, 1.2);
      }
      spawnLowTorus(pool, x, 0.2, z, 0.55, r * 0.98, 0.34, CRYO_DEEP_HEX, CRYO_CYAN_HEX, ShellMode.Cryo, 2.1 * hdr, { peakSy: 0.22 });
      spawnIceShards(ctx, x, 0.5, z, low ? 0 : 6, 4.6, CRYO_SHARD_HEX, CRYO_SHARD_RIM_HEX, -11, 0.18, 0.36);
      ctx.feedback.flash(x, 0.95, z, CRYO_LIGHT_HEX, 16 * esc.light, 5.5, 0.26, 3);
      ctx.feedback.shock(x, z, r, -0.58, 0.28);
    }
    return true;
  }

  if (id === 'ground-wire') {
    // Edition 18 LIVE: Fieldworks × Arc — dual sculpted Arc insulator pylons + taut snap-wire + low torus rings
    q.deck(Cut.Glyph, x, z, 1.12 * esc.scale, LOG_MINT, fade * 0.72, t * 1.2, 1.6 * hdr);
    q.deck(Cut.Glyph, u, v, 1.12 * esc.scale, LOG_MINT, fade * 0.72, -t * 1.2, 1.6 * hdr);
    q.line(x, 0.78, z, u, 0.78, v, 0.26 * esc.scale, ARC_VIOLET, fade, ctx.time * 5, Cut.Discharge, 2.9 * hdr);
    q.line(x, 0.78, z, u, 0.78, v, 0.095, ARC_CYAN, fade, ctx.time * 6, Cut.Beam, 2.6 * hdr);
    q.line(x, 0.78, z, u, 0.78, v, 0.055, ARC_CORE, fade, 0, Cut.Strand, 2.9 * hdr);
    tinyGlint(q, x, 0.84, z, 0.34 * esc.scale, ARC_CORE, fade, 2.15 * hdr);
    tinyGlint(q, u, 0.84, v, 0.34 * esc.scale, ARC_CORE, fade, 2.15 * hdr);
    if (ctx.spawn3D && pool) {
      if (ctx.cel) spawnStationCelPulse(ctx.cel, x, z, 1.9, seed, 'ground-wire', u, v);
      spawnArcInsulator(pool, x, 0.02, z, 0.34, 0.62, 0.34, 0.38, LOG_RIM_HEX, 2.25 * hdr, 3.0);
      spawnArcInsulator(pool, u, 0.02, v, 0.34, 0.62, 0.34, 0.38, ARC_CYAN_HEX, 2.25 * hdr, -3.0);
      spawnLowTorus(pool, x, 0.28, z, 0.44, 1.65 * esc.scale, 0.3, ARC_BODY_HEX, LOG_RIM_HEX, ShellMode.Arc, 2.1 * hdr, { peakSy: 0.18 });
      spawnLowTorus(pool, u, 0.28, v, 0.44, 1.65 * esc.scale, 0.3, ARC_BODY_HEX, LOG_RIM_HEX, ShellMode.Arc, 2.1 * hdr, { peakSy: 0.18 });
      ctx.feedback.flash((x + u) * 0.5, 0.9, (z + v) * 0.5, ARC_LIGHT_HEX, 16 * esc.light, 5.4, 0.24, 3);
      ctx.feedback.shock((x + u) * 0.5, (z + v) * 0.5, 2.6, 0.42, 0.22);
    }
    return true;
  }

  // --------------------------------------------------------------------------
  // 5. DORMANT STATION LINKS FALLBACK (5 remaining non-draftable links)
  // --------------------------------------------------------------------------
  const card = stationCard(id);
  const partner = card?.kind === 'station-link' ? linkPartner(card.definition) : undefined;
  const pHex = partner && partner in BOON_PALETTE ? BOON_PALETTE[partner].primary : LOG_RIM_HEX;
  SCRATCH.setHex(pHex);
  q.deck(Cut.Glyph, x, z, 1.2 * esc.scale, LOG_MINT, fade * 0.68, t, 1.55 * hdr);
  if (span > 0.08) q.line(x, 0.82, z, u, 0.82, v, 0.16 * esc.scale, SCRATCH, fade, 0, Cut.Beam, 2.1 * hdr);
  tinyGlint(q, linked ? u : x, 0.86, linked ? v : z, 0.34 * esc.scale, SCRATCH, fade, 2.0 * hdr);
  if (ctx.spawn3D && pool) {
    if (ctx.cel) {
      spawnLogisticsCelBurst(ctx.cel, linked ? u : x, linked ? v : z, 1.6, seed, { step: esc.step, accentHex: pHex });
      if (span > 0.08) spawnLogisticsCelLink(ctx.cel, x, z, u, v, seed + 1, pHex, CEL_LOG.core, CEL_LOG.ink, 0.18, 0.30);
    }
    spawnLowTorus(pool, linked ? u : x, 0.26, linked ? v : z, 0.48, 1.75 * esc.scale, 0.28, pHex, LOG_RIM_HEX, ShellMode.Logistics, 2.05 * hdr, { peakSy: 0.18 });
  }
  return true;
}

/** Persistent world-space hardware beacons, holo baffles, steady mint arcs & target deck locks (0 allocations, PriorityMask-compliant). */
export function renderLogisticsSites(ctx: LogisticsDrawContext, game: DepthGame): void {
  const q = ctx.batch;
  const pool = ctx.meshPool;
  const calm = ctx.calm;
  const time = ctx.time;
  const hdr = ctx.low ? 1.15 : 1.95;

  // Field Salvage pod (breach-harvest Form B)
  const salvage = game.supportSalvage;
  if (salvage && salvage.remainingMs > 0) {
    const sx = salvage.at.x / UNIT, sz = salvage.at.y / UNIT;
    const alpha = Math.min(1, salvage.remainingMs / 450);
    drawBrokenMintArc(q, sx, sz, 2.56, alpha * 0.32, time, calm, hdr, 8);
    q.deck(Cut.Glyph, sx, sz, 0.56, LOG_MINT, alpha * 0.78, calm ? 0 : time * 0.5, hdr);
    q.line(sx, 0.08, sz, sx, 0.95, sz, 0.12, LOG_MINT, alpha * 0.48, time * 2, Cut.Beam, hdr);
    if (pool) {
      pool.pushImmediate({
        kind: 'vfx_holo_beacon',
        x: sx,
        y: 0.04 + (calm ? 0 : Math.sin(time * 2.8) * 0.04),
        z: sz,
        scale: [0.42, 0.62, 0.42],
        rotY: calm ? 0 : time * 1.2,
        color: LOG_SLATE_HEX,
        rimColor: LOG_RIM_HEX,
        roughness: 0.32,
        metallic: 0.7,
        subsurface: 0.38,
        emissiveCore: 1.65,
        fresnel: 2.1,
        rimStrength: 0.95,
        scrollSpeed: 0.3,
        hdr: ctx.low ? 1.2 : 2.1,
      });
    }
  }

  // Return Pad (Flight Deck) — sculpted holo beacon + low hardware collar + curved tactical baffles
  const pad = game.flightDeckSite;
  if (pad && pad.remainingMs > 0) {
    const px = pad.at.x / UNIT, pz = pad.at.y / UNIT;
    const alpha = (pad.spent ? 0.38 : 0.92) * Math.min(1, pad.remainingMs / 400);
    drawBrokenMintArc(q, px, pz, 1.44, alpha, time, calm, hdr, 8);
    if (!pad.spent) drawBrokenMintArc(q, px, pz, 2.5, alpha * 0.32, time, calm, hdr, 8);
    if (pool) {
      const accent = pad.cue?.bright ? CRYO_CYAN_HEX : LOG_RIM_HEX;
      pool.pushImmediate({
        kind: 'vfx_shock_torus',
        x: px, y: 0.06, z: pz,
        scale: [0.62, 0.14, 0.62],
        color: LOG_DEEP_HEX,
        rimColor: accent,
        mode: ShellMode.Logistics,
        fresnel: 1.9,
        cover: 0.78,
        hdr: ctx.low ? 1.15 : 1.95,
      });
      pool.pushImmediate({
        kind: 'vfx_holo_beacon',
        x: px,
        y: 0.04 + (calm ? 0 : Math.sin(time * 3.2) * 0.04),
        z: pz,
        scale: pad.spent ? [0.34, 0.44, 0.34] : [0.48, 0.68, 0.48],
        rotY: calm ? 0 : time * 1.1,
        color: LOG_SLATE_HEX,
        rimColor: accent,
        roughness: 0.32,
        metallic: 0.72,
        subsurface: 0.38,
        emissiveCore: 1.75,
        fresnel: 2.1,
        rimStrength: 0.98,
        scrollSpeed: 0.32,
        hdr: ctx.low ? 1.2 : 2.2,
      });
      if (!pad.spent && !ctx.low) {
        const spin = calm ? 0 : time * 0.9;
        for (let i = 0; i < 2; i++) {
          pool.pushImmediate({
            kind: 'vfx_shield_baffle',
            x: px, y: 0.06, z: pz,
            scale: [0.85, 0.56, 0.85],
            rotY: spin + i * Math.PI,
            color: LOG_MINT_HEX,
            rimColor: accent,
            mode: ShellMode.Logistics,
            scrollU: 0.18,
            scrollV: 1.2,
            noiseScale: 1.5,
            dispAmp: 0.015,
            fresnel: 1.8,
            cover: 0.58,
            hdr: 1.9,
          });
        }
      }
    }
  }

  // Survey Post (Fieldworks) — sculpted holo pylon + low collar + rotating emerald ring + optional kiln baffle
  const post = game.surveyPostSite;
  if (post && post.remainingMs > 0) {
    const fx = post.at.x / UNIT, fz = post.at.y / UNIT;
    const alpha = (post.staggered ? 0.45 : 0.92) * Math.min(1, post.remainingMs / 400);
    drawBrokenMintArc(q, fx, fz, 1.72, alpha, time, calm, hdr, 8);
    if (post.kiln && post.jets < 4) {
      q.deck(Cut.Glyph, fx, fz, 2.65, PYRO_SOLAR, alpha * 0.28, calm ? 0 : -time * 0.2, hdr * 0.85);
    }
    if (pool) {
      const accent = post.flareMs > 0 ? LOG_CORE.getHex() : LOG_RIM_HEX;
      pool.pushImmediate({
        kind: 'vfx_shock_torus',
        x: fx, y: 0.06, z: fz,
        scale: [0.56, 0.14, 0.56],
        color: LOG_DEEP_HEX,
        rimColor: accent,
        mode: ShellMode.Logistics,
        fresnel: 1.9,
        cover: 0.78,
        hdr: ctx.low ? 1.15 : 1.9,
      });
      pool.pushImmediate({
        kind: 'vfx_holo_beacon',
        x: fx, y: 0.02, z: fz,
        scale: [0.46, 0.88, 0.46],
        rotY: calm ? 0 : time * 0.8,
        color: LOG_SLATE_HEX,
        rimColor: accent,
        roughness: 0.3,
        metallic: 0.72,
        subsurface: 0.38,
        emissiveCore: 1.8,
        fresnel: 2.1,
        rimStrength: 0.98,
        scrollSpeed: 0.32,
        hdr: ctx.low ? 1.2 : 2.25,
      });
      pool.pushImmediate({
        kind: 'vfx_shock_torus',
        x: fx, y: 0.68, z: fz,
        scale: [0.52, 0.12, 0.52],
        rotY: calm ? 0 : time * 1.4,
        color: LOG_MINT_HEX,
        rimColor: accent,
        mode: ShellMode.Logistics,
        fresnel: 1.85,
        cover: 0.58,
        hdr: ctx.low ? 1.2 : 2.0,
      });
      if (!post.staggered && !ctx.low) {
        pool.pushImmediate({
          kind: 'vfx_shield_baffle',
          x: fx, y: 0.08, z: fz,
          scale: [0.76, 0.62, 0.76],
          rotY: calm ? 0 : -time * 0.7,
          color: post.kiln && post.jets < 4 ? PYRO_BODY_HEX : LOG_MINT_HEX,
          rimColor: post.kiln && post.jets < 4 ? PYRO_CORE_HEX : LOG_RIM_HEX,
          mode: post.kiln && post.jets < 4 ? ShellMode.Pyro : ShellMode.Logistics,
          scrollU: 0.16,
          scrollV: 1.3,
          noiseScale: 1.5,
          dispAmp: 0.015,
          fresnel: 1.8,
          cover: 0.55,
          hdr: 1.9,
        });
      }
    }
  }

  // Spotter Sight grounded deck ring anchor
  const gunnery = game.gunneryView;
  if (gunnery && gunnery.remainingMs > 0) {
    const enemy = game.enemies.snapshot.enemies.find(e => e.id === gunnery.id && e.health > 0);
    if (enemy) {
      const r = Math.max(0.65, (enemy.radius / UNIT) * 1.35);
      q.deck(Cut.Glyph, enemy.x / UNIT, enemy.y / UNIT, r, gunnery.spent ? LOG_DEEP : LOG_MINT, gunnery.spent ? 0.32 : 0.72, calm ? 0 : time * 0.5, hdr);
    }
  }

  // Phase Drain Form B (Return Tap) grounded reticle lock
  const rMark = game.supportReturnMark;
  if (rMark && rMark.remainingMs > 0) {
    const enemy = game.enemies.snapshot.enemies.find(e => e.id === rMark.id && e.health > 0);
    if (enemy) {
      q.deck(Cut.Reticle, enemy.x / UNIT, enemy.y / UNIT, 0.62, ROSE, 0.75, 0.5, hdr);
    }
  }

  // Piercing Rounds Form B (Cross Bore) grounded mint crosshair lock
  const primer = game.supportCrossBorePrimer;
  if (primer && primer.remainingMs > 0) {
    const enemy = game.enemies.snapshot.enemies.find(e => e.id === primer.id && e.health > 0);
    if (enemy) {
      q.deck(Cut.Reticle, enemy.x / UNIT, enemy.y / UNIT, 0.62, LOG_MINT, 0.78, calm ? 0.5 : (1 - Math.min(1, primer.remainingMs / 2600)), hdr);
    }
  }
}

/** Live suit auras & Tier-3 BuildSignature whisper deck seal (auto-ducks near hostile warnings!). */
export function renderLiveSuitStates(
  ctx: LogisticsDrawContext,
  game: DepthGame,
  escalationTier: 0 | 1 | 2 | 3,
  primaryDiv: DivisionId | undefined,
  warningNear: boolean,
): void {
  const q = ctx.batch;
  const pool = ctx.meshPool;
  const px = game.player.x / UNIT;
  const pz = game.player.y / UNIT;
  const time = ctx.time;
  const calm = ctx.calm;
  const hdr = ctx.low ? 1.15 : 1.85;

  // Adrenaline Surge Form A (Riposte): 2 opposing waist chevrons while riposte window is live
  if (game.supportRiposteMarks.length > 0) {
    const spin = calm ? 0 : time * 1.4;
    for (let i = 0; i < 2; i++) {
      const a = spin + i * Math.PI;
      q.card(Cut.Chevron, px + Math.cos(a) * 0.68, 0.88, pz + Math.sin(a) * 0.68, 0.34, 0.28, i ? LOG_CORE : LOG_MINT, 0.6, -a, 0, hdr);
    }
  }

  // Quickstep / Blitz Reset slipstream boot ticks (dropped in Reduced Motion)
  const speedActive = game.supportSurgeMs > 0 || game.blitzRemainingMs > 0;
  if (speedActive && !calm && game.player.moving) {
    const cycle = (time * 7) % 1;
    const back = game.player.angle + Math.PI;
    q.deckRotated(Cut.Chevron, px + Math.cos(back) * (0.28 + cycle * 0.55), pz + Math.sin(back) * (0.28 + cycle * 0.55), 0.42, 0.38, -game.player.angle, LOG_MINT, 0.44 * (1 - cycle), 0, hdr);
  }

  // Shock Absorber Form B (Shock Carrier): stored sculpted 3D holographic shield baffles (ZERO Arc purple!)
  if (game.supportShockCarrierMs > 0) {
    const spin = calm ? 0 : time * 1.25;
    q.deck(Cut.Glyph, px, pz, 0.82, LOG_MINT, 0.62, spin, hdr * 0.9);
    if (pool) {
      pool.pushImmediate({
        kind: 'vfx_shock_torus',
        x: px, y: 0.2, z: pz,
        scale: [0.72, 0.14, 0.72],
        rotY: spin,
        color: LOG_MINT_HEX,
        rimColor: LOG_RIM_HEX,
        mode: ShellMode.Logistics,
        fresnel: 1.85,
        cover: 0.58,
        hdr: ctx.low ? 1.2 : 1.95,
      });
      if (!ctx.low) {
        for (let i = 0; i < 2; i++) {
          pool.pushImmediate({
            kind: 'vfx_shield_baffle',
            x: px, y: 0.18, z: pz,
            scale: [0.72, 0.72, 0.72],
            rotY: spin + i * Math.PI,
            color: LOG_MINT_HEX,
            rimColor: LOG_RIM_HEX,
            mode: ShellMode.Logistics,
            scrollU: 0.2,
            scrollV: 1.4,
            noiseScale: 1.5,
            dispAmp: 0.015,
            fresnel: 1.75,
            cover: 0.65,
            hdr: 1.95,
          });
        }
      }
    }
  }

  // Tier-3 BuildSignature whisper deck seal — strictly ducks to 0 whenever a hostile warning is near!
  if (escalationTier >= 3 && !warningNear && primaryDiv) {
    SCRATCH.setHex(BOON_PALETTE[primaryDiv].primary);
    const alpha = ctx.low ? 0.1 : 0.18;
    q.deck(Cut.Glyph, px, pz, 0.64, SCRATCH, alpha, calm ? 0 : time * 0.35, ctx.low ? 1.1 : 1.5);
  }
}

/** Berth 13 Weapon Specialization muzzle flares (5 weapons, crisp & compact, zero 2D stickers). */
export function emitSpecializationMuzzle(
  q: BoonBatch,
  pool: BoonMeshPool | undefined,
  x: number, y: number, z: number,
  angle: number,
  spec: WeaponSpecId,
  heatFraction: number,
  low: boolean,
  calm: boolean,
  feedback: LogisticsFeedbackSink,
): void {
  const fx = Math.cos(angle), fz = Math.sin(angle);
  const hdr = low ? 1.2 : 2.3;
  if (spec === 'deadeye') {
    tinyGlint(q, x, y, z, 0.34, TUNG_CORE, 0.92, hdr);
    if (!low && !calm) feedback.flash(x, y, z, 0xfff0d4, 8, 2.4, 0.12, 2);
  } else if (spec === 'fifth-rail') {
    q.card(Cut.Chevron, x + fx * 0.25, y, z + fz * 0.25, 0.62, 0.48, TUNG_CORE, 0.92, -angle, 0.1, hdr * 1.05);
    q.card(Cut.Corona, x + fx * 0.15, y, z + fz * 0.15, 0.44, 0.44, TUNG_GOLD, 0.68, angle, 0.2, Math.min(1.4, hdr));
    q.line(x, y, z, x + fx * 1.8, y, z + fz * 1.8, 0.08, TUNG_CORE, 0.85, 0, Cut.Beam, hdr * 1.1);
    if (!low && !calm) {
      feedback.flash(x, y, z, 0xffe9a8, 11, 3.4, 0.14, 2);
      spawnShockWedge(pool, x + fx * 0.2, y, z + fz * 0.2, angle, 0.42, 0.32, 0.85, 0.16, TUNG_STEEL_HEX, TUNG_GOLD_HEX, ShellMode.Ordnance, 2.2, 1.38, 0.64);
    }
  } else if (spec === 'twin-feed') {
    for (const side of [-1, 1]) {
      const a = angle + side * 0.42;
      q.card(Cut.Chevron, x + Math.cos(a) * 0.28, y, z + Math.sin(a) * 0.28, 0.48, 0.38, side < 0 ? TUNG_CORE : TUNG_GOLD, 0.88, -a, 0.15, hdr);
      if (!low && !calm) {
        spawnSlashCrescent(pool, x + Math.cos(a) * 0.22, y, z + Math.sin(a) * 0.22, 0.36, yawForHeading(a), 0.18 * side, 0.25 * side, 0.14, TUNG_STEEL_HEX, TUNG_GOLD_HEX, ShellMode.Ordnance, 2.1, 1.25, side * 3.0);
      }
    }
  } else if (spec === 'redline') {
    const hot = clamp01((heatFraction - 0.5) / 0.45);
    SCRATCH.copy(CRYO_CYAN).lerp(CRYO_CORE, hot);
    q.card(Cut.Corona, x + fx * 0.16, y, z + fz * 0.16, 0.42 + hot * 0.14, 0.42 + hot * 0.14, SCRATCH, 0.72, angle, hot, Math.min(1.4, hdr));
    if (!low && !calm) feedback.flash(x, y, z, 0xdcf8ff, 10, 2.8, 0.14, 2);
  } else if (spec === 'fast-fuse') {
    q.card(Cut.Chevron, x - fx * 0.35, y, z - fz * 0.35, 0.6, 0.44, PYRO_CORE, 0.9, -angle + Math.PI, 0.15, hdr);
  }
}

/** Berth 13 Weapon Specialization hit / explosion upgrades (supports persistent fade t in 0..1). */
export function emitSpecializationImpact(
  q: BoonBatch,
  pool: BoonMeshPool | undefined,
  x: number, y: number, z: number,
  angle: number,
  spec: WeaponSpecId,
  radius: number,
  isExplosion: boolean,
  low: boolean,
  calm: boolean,
  feedback: LogisticsFeedbackSink,
  t = 0,
  spawn3D = true,
  heatFraction = 0.75,
  cel?: HeroCelSink,
): void {
  const fade = Math.max(0, 1 - t * t);
  const grow = calm ? 0.75 : easeOut(clamp01(t * 1.8));
  const hdr = low ? 1.2 : 2.25;
  if (spec === 'fast-fuse' && isExplosion) {
    if (spawn3D && cel) {
      spawnPyroCelBurst(cel, x, z, Math.max(1.8, radius * 0.85), x + z, 2, true, 0.92);
    }
  } else if (spawn3D && cel && (spec === 'deadeye' || spec === 'fifth-rail' || spec === 'twin-feed' || spec === 'redline')) {
    spawnLogisticsCelBurst(cel, x, z, spec === 'fifth-rail' ? 1.45 : 1.15, x + z, {
      step: spec === 'fifth-rail' ? 2 : 1,
      angle,
      accentHex: spec === 'redline' ? CEL_CRYO.cyan : CEL_ORD.gold,
      accentInk: spec === 'redline' ? CEL_CRYO.ink : CEL_ORD.ink,
    });
  }
  if (spec === 'deadeye') {
    q.card(Cut.Reticle, x, y, z, 0.85 - 0.3 * grow, 0.85 - 0.3 * grow, TUNG_CORE, fade * 0.92, 0, clamp01(0.35 + t * 0.6), hdr);
    tinyGlint(q, x, y, z, 0.36 * fade + 0.12, TUNG_GOLD, fade, hdr);
    q.line(x - Math.cos(angle) * 0.45, y, z - Math.sin(angle) * 0.45, x + Math.cos(angle) * 1.1, y, z + Math.sin(angle) * 1.1, 0.06, TUNG_CORE, fade * 0.9, 0, Cut.Beam, hdr);
  } else if (spec === 'fifth-rail') {
    q.line(x - Math.cos(angle) * 2.2, y, z - Math.sin(angle) * 2.2, x + Math.cos(angle) * 0.4, y, z + Math.sin(angle) * 0.4, 0.14 * fade, TUNG_GOLD, fade, 0, Cut.Beam, hdr * 1.05);
    tinyGlint(q, x, y, z, 0.4, TUNG_CORE, fade, hdr);
    q.card(Cut.Chevron, x + Math.cos(angle) * 0.25 * grow, y, z + Math.sin(angle) * 0.25 * grow, 0.88, 0.68, TUNG_GOLD, fade * 0.9, -angle, t, hdr);
    if (spawn3D && !low && !calm) {
      spawnShockWedge(pool, x, y, z, angle, 0.46, 0.34, 1.05, 0.2, TUNG_STEEL_HEX, TUNG_GOLD_HEX, ShellMode.Ordnance, 2.2, 1.4, 0.66);
      feedback.flash(x, y, z, 0xffe9a8, 11, 3.4, 0.14, 2);
      feedback.shock(x, z, 1.5, 0.32, 0.14);
    }
  } else if (spec === 'twin-feed') {
    q.card(Cut.Chevron, x, y, z, 0.86, 0.52, TUNG_GOLD, fade * 0.86, -angle, t, hdr);
    if (spawn3D && !low && !calm) {
      for (const side of [-1, 1]) {
        const a = angle + side * 0.36;
        spawnSlashCrescent(pool, x + Math.cos(a) * 0.24, y, z + Math.sin(a) * 0.24, 0.48, yawForHeading(a), 0.26 * side, 0.28 * side, 0.18, TUNG_STEEL_HEX, TUNG_GOLD_HEX, ShellMode.Ordnance, 2.1, 1.28, side * 3.8);
      }
    }
  } else if (spec === 'redline') {
    const hot = clamp01((heatFraction - 0.5) / 0.45);
    SCRATCH.copy(CRYO_CYAN).lerp(CRYO_CORE, hot * 0.85);
    tinyGlint(q, x, y, z, 0.38, SCRATCH, fade, hdr);
    q.card(Cut.Corona, x, y, z, 0.55 + 0.5 * grow, 0.55 + 0.5 * grow, CRYO_CYAN, fade * 0.58, angle, t * 1.6, Math.min(1.4, hdr));
    if (spawn3D && !low && !calm) {
      spawnLowTorus(pool, x, y, z, 0.32, 1.05, 0.2, CRYO_DEEP_HEX, CRYO_CYAN_HEX, ShellMode.Cryo, 2.1, { peakSy: 0.14 });
      feedback.flash(x, y, z, 0xdcf8ff, 10, 3.0, 0.16, 2);
      feedback.shock(x, z, 1.6, 0.35, 0.18, true);
    }
  } else if (spec === 'fast-fuse' && isExplosion) {
    const r = Math.max(2.0, radius);
    q.deck(Cut.Corona, x, z, r * (0.35 + 0.65 * grow), PYRO_SOLAR, fade * 0.48, 0.35 + t, 1.32);
    q.deck(Cut.Cinder, x, z, r * 0.88, PYRO_OCHRE, fade * 0.68, -angle - 1.1, 1.25);
    tinyGlint(q, x, 0.78, z, 0.4, PYRO_CORE, fade, 2.1);
    if (spawn3D && !low && !calm) {
      if (!cel) {
        spawnFlameFunnel(pool, x, 0.06, z, r * 0.38, 1.75, 0.52, 2.65, angle, 1.2);
        spawnFlameLick(pool, x, 0.14, z, angle, 0.95, 0.48, 2.55, angle + 0.4, 1.2, calm);
      }
      feedback.flash(x, 0.85, z, 0xffdf99, 15, 4.5, 0.2, 2);
      feedback.shock(x, z, r, 0.58, 0.2);
    }
  }
}
