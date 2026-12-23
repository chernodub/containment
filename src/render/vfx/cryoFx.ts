import * as T from 'three';
import type { BoonVisualMeta } from '../../game/roguelike/boonMeta';
import type { Form } from '../../game/roguelike/evolutions';
import { authoredVariation as noise } from '../abilities/GraphicLanguage';
import { BoonBatch, Cut } from './BoonBatch';
import { BOON_PALETTE, VITALITY_ROSE } from './BoonPalette';
import { Cadence, type EscalationProfile } from './BoonEscalation';
import type { BoonMeshPool, BoonMeshCurve } from './BoonMeshPool';

const TAU = Math.PI * 2;
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const clamp01 = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t);

// Canonical division sRGB colors (zero per-frame allocations).
// Saturated midtones prevent AgX highlight washout on warm ship decks; white is reserved strictly for leading ridges.
export const CRYO_COL = new T.Color(0x38b6ff);
export const CRYO_CORE = new T.Color(BOON_PALETTE.cryo.core);
export const CRYO_RIM = new T.Color(0x1754ac);
export const CRYO_DEEP = new T.Color(0x102841);
const CRYO_BODY_HEX = 0x2f9eff;
const CRYO_GLACIER_HEX = 0x58caff;
const PYRO_COL = new T.Color(0xff9c1a);
const PYRO_CORE = new T.Color(BOON_PALETTE.pyro.core);
const ARC_COL = new T.Color(0x9a5eff);
const ARC_CORE = new T.Color(BOON_PALETTE.arc.core);
const ARC_RIM = new T.Color(0x38d8ff);
const BREACHER_COL = new T.Color(0xf0a630);
const BREACHER_CORE = new T.Color(BOON_PALETTE.breacher.core);
const MINT_COL = new T.Color(0x2ce6b8);
const MINT_CORE = new T.Color(BOON_PALETTE.logistics.core);
const ROSE_COL = new T.Color(VITALITY_ROSE);

const CRYO_BURST_IDS = new Set([
  'cryogenic',
  'shattershot',
  'ice-lance',
  'glacial-wake',
  'zero-kelvin',
  'thermal-shock',
  'flashover',
  'superconductor',
  'cold-circuit',
  'brittle-impact',
  'avalanche',
  'icebreaker',
  'frost-pocket',
  'time-debt',
]);

const CRYO_PROTOCOLS = new Set([
  'zero-kelvin',
  'thermal-shock',
  'flashover',
  'superconductor',
  'cold-circuit',
  'brittle-impact',
  'avalanche',
  'icebreaker',
  'frost-pocket',
]);

const CRYO_SIG_IDS = new Set([
  'frost-vault',
  'time-debt',
  'weapon-rime',
  'weapon-sleet',
  'weapon-hail',
  'weapon-prism',
  'ice-age',
  'arc-cryo',
  'breacher-cryo',
  'cryo-pyro',
]);

export function isCryoBurstId(id?: string): boolean {
  return !!id && CRYO_BURST_IDS.has(id);
}
export function isCryoProtocolId(id?: string): boolean {
  return !!id && CRYO_PROTOCOLS.has(id);
}
export function isCryoSigId(id?: string): boolean {
  return !!id && CRYO_SIG_IDS.has(id);
}
export function isCryoEvolutionForm(form: Form): boolean {
  return form === 'Rime' || form === 'Sleet' || form === 'Hail' || form === 'Prism';
}

export interface CryoBurstInput {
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
  meta?: BoonVisualMeta;
  victims?: readonly { readonly x: number; readonly z: number }[];
  protocol?: string;
}

export interface CryoStrokeInput {
  kind: string;
  x: number;
  z: number;
  u: number;
  v: number;
  r: number;
  t: number;
  age: number;
  life: number;
  meta?: BoonVisualMeta;
}

export interface CryoFeedbackSink {
  flash(x: number, y: number, z: number, color: number, intensity: number, radius: number, duration: number, priority: number): void;
  shock(x: number, z: number, radius: number, strength: number, duration: number, heat?: boolean): void;
}

// ============================================================================
// Reusable 3D & 2D Cryo Geometry Helpers (shared with Cryo abilities & Milestone 6)
// ============================================================================

export function spawnCrystalCrown(
  pool: BoonMeshPool | undefined,
  x: number,
  z: number,
  ringRadius: number,
  count: number,
  height: number,
  opts: {
    color?: number;
    rimColor?: number;
    life?: number;
    hdr?: number;
    cover?: number;
    width?: number;
    tilt?: number;
    curve?: BoonMeshCurve;
    seed?: number;
    fresnel?: number;
    centerSpire?: boolean;
    calm?: boolean;
    y?: number;
  } = {},
): void {
  if (!pool || count <= 0) return;
  const color = opts.color ?? BOON_PALETTE.cryo.primary;
  const rimColor = opts.rimColor ?? BOON_PALETTE.cryo.core;
  const life = opts.life ?? 0.65;
  const hdr = opts.hdr ?? 2.8;
  const cover = opts.cover ?? 0.9;
  const width = opts.width ?? 0.16;
  const tilt = opts.tilt ?? 0.44;
  const curve: BoonMeshCurve = opts.calm ? 'hold' : opts.curve ?? 'burst';
  const seed = opts.seed ?? 0;
  const fresnel = opts.fresnel ?? 2.6;
  const y = opts.y ?? 0.0;

  if (opts.centerSpire) {
    pool.spawn({
      kind: 'crystal',
      x,
      y,
      z,
      scale: [width * 1.45, height * 1.38, width * 1.45],
      endScale: 1.06,
      rotY: seed,
      life,
      color,
      rimColor,
      hdr: hdr * 1.12,
      cover: Math.min(0.96, cover + 0.04),
      fresnel,
      curve,
    });
  }
  for (let i = 0; i < count; i++) {
    const a = seed + (i * TAU) / count + (noise(seed + 1.3, i) - 0.5) * 0.28;
    const r = ringRadius * (0.78 + 0.36 * noise(seed + 4.1, i));
    const h = height * (0.68 + 0.48 * noise(seed + 7.7, i));
    const w = width * (0.85 + 0.35 * noise(seed + 2.9, i));
    const lean = tilt * (0.8 + 0.4 * noise(seed + 9.1, i));
    pool.spawn({
      kind: 'crystal',
      x: x + Math.cos(a) * r,
      y,
      z: z + Math.sin(a) * r,
      scale: [w, h, w],
      endScale: 1.04,
      rotX: Math.sin(a) * lean,
      rotZ: -Math.cos(a) * lean,
      rotY: a,
      life: life * (0.88 + 0.2 * noise(seed + 5.3, i)),
      color: i % 3 === 0 ? BOON_PALETTE.cryo.core : color,
      rimColor,
      hdr,
      cover,
      fresnel,
      curve,
    });
  }
}

/** Launch a horizontal faceted 3D ice spear aligned along (x,z) -> (u,v). */
export function spawnIceSpear(
  pool: BoonMeshPool | undefined,
  x: number,
  y: number,
  z: number,
  angle: number,
  opts: {
    width?: number;
    length?: number;
    speed?: number;
    life?: number;
    color?: number;
    rimColor?: number;
    hdr?: number;
    cover?: number;
    fresnel?: number;
    spinAxis?: number;
    endScale?: number;
    curve?: BoonMeshCurve;
  } = {},
): void {
  if (!pool) return;
  const w = opts.width ?? 0.14;
  const len = opts.length ?? 0.95;
  const speed = opts.speed ?? 14;
  const dx = Math.cos(angle);
  const dz = Math.sin(angle);
  // Crystal geometry axis is +Y; rotate so +Y points along (dx, 0, dz).
  // rotZ = -PI/2 maps +Y -> +X; then rotY = -angle maps +X -> (cos(angle), 0, sin(angle)).
  pool.spawn({
    kind: 'crystal',
    x,
    y,
    z,
    vx: dx * speed,
    vy: 0,
    vz: dz * speed,
    gravity: 0,
    scale: [w, len, w],
    endScale: opts.endScale ?? 0.92,
    rotX: 0,
    rotY: -angle,
    rotZ: -Math.PI / 2,
    spinX: opts.spinAxis ?? 0,
    life: opts.life ?? 0.3,
    color: opts.color ?? BOON_PALETTE.cryo.primary,
    rimColor: opts.rimColor ?? BOON_PALETTE.cryo.core,
    hdr: opts.hdr ?? 3.0,
    cover: opts.cover ?? 0.92,
    fresnel: opts.fresnel ?? 2.8,
    curve: opts.curve ?? 'hold',
  });
}

export function spawnShardSpray(
  pool: BoonMeshPool | undefined,
  x: number,
  y: number,
  z: number,
  count: number,
  angle: number,
  spread: number,
  minSpeed: number,
  maxSpeed: number,
  opts: {
    life?: number;
    scale?: number;
    vy?: number;
    gravity?: number;
    color?: number;
    rimColor?: number;
    hdr?: number;
    cover?: number;
    seed?: number;
    kind?: 'shard' | 'crystal' | 'orb';
    spin?: number;
    curve?: BoonMeshCurve;
  } = {},
): void {
  if (!pool || count <= 0) return;
  const seed = opts.seed ?? 0;
  const kind = opts.kind ?? 'shard';
  const spin = opts.spin ?? 8.5;
  for (let i = 0; i < count; i++) {
    const k = noise(seed + 3.1, i);
    const j = noise(seed + 11.7, i);
    const a = spread >= TAU ? i * 2.39996 + seed : angle + ((i + 0.5) / count - 0.5) * spread + (j - 0.5) * 0.14;
    const spd = minSpeed + k * (maxSpeed - minSpeed);
    const sc = (opts.scale ?? 0.14) * (0.72 + j * 0.65);
    pool.spawn({
      kind,
      x,
      y,
      z,
      vx: Math.cos(a) * spd,
      vy: (opts.vy ?? 2.4) * (0.65 + k * 0.7),
      vz: Math.sin(a) * spd,
      gravity: opts.gravity ?? -12.5,
      scale: kind === 'crystal' ? [sc * 0.45, sc * 2.1, sc * 0.45] : sc,
      endScale: kind === 'orb' ? 0.65 : 0.25,
      rotX: a + j,
      rotY: i * 1.13 + seed,
      rotZ: k * 2.1,
      spinX: spin * (j - 0.5) * 2,
      spinY: spin * (k - 0.5) * 2,
      spinZ: spin * 0.5,
      life: (opts.life ?? 0.48) * (0.8 + j * 0.35),
      color: i % 3 === 0 ? BOON_PALETTE.cryo.core : opts.color ?? BOON_PALETTE.cryo.primary,
      rimColor: opts.rimColor ?? BOON_PALETTE.cryo.rim,
      hdr: opts.hdr ?? 2.6,
      cover: opts.cover ?? 0.9,
      curve: opts.curve ?? 'burst',
    });
  }
}

/** Panel 04 (VORTEX NOVA): 3 inward-spiraling crystalline crescents around a hollow dark eye. */
export function drawVortexRibbons(
  batch: BoonBatch,
  x: number,
  z: number,
  outerR: number,
  innerR: number,
  t: number,
  hdr: number,
  low: boolean,
  calm: boolean,
  seed: number,
): void {
  const impl = clamp01(t < 0.72 ? t / 0.72 : 1);
  const fade = t < 0.14 ? t / 0.14 : Math.max(0, 1 - (t - 0.14) / 0.86);
  const swirl = calm ? 0 : impl * 2.35;
  const rNow = outerR + (innerR - outerR) * (impl * impl);
  // 3 primary curved inward arms spaced 120° apart (rich jewel cyan -> inked edge)
  for (let i = 0; i < 3; i++) {
    const a = seed + (i * TAU) / 3 + swirl;
    batch.deckRotated(Cut.Crescent, x, z, rNow * (0.94 + i * 0.04), rNow * (0.94 + i * 0.04), a, CRYO_COL, 0.84 * fade, impl * 0.55, 1.18 * Math.min(1.3, hdr));
    if (!low) {
      batch.deckRotated(Cut.Crescent, x, z, rNow * 0.72, rNow * 0.72, a + 0.65, CRYO_RIM, 0.78 * fade, impl * 0.35, 1.32 * Math.min(1.3, hdr));
    }
  }
  // Swirling ice chips pulled inward along logarithmic spiral arms
  const chips = low ? 5 : 12;
  for (let i = 0; i < chips; i++) {
    const frac = (i / chips + (calm ? 0 : t * 0.85)) % 1;
    const arm = i % 3;
    const r = outerR * (1 - frac * 0.72);
    const a = seed + (arm * TAU) / 3 + frac * 2.2 + swirl * 0.6;
    const px = x + Math.cos(a) * r;
    const pz = z + Math.sin(a) * r;
    const h = 0.22 + (1 - frac) * 0.45;
    batch.card(Cut.Splinter, px, h, pz, 0.075, 0.21, i % 2 ? CRYO_COL : CRYO_CORE, fade * (1 - frac * 0.35), a + Math.PI * 0.45, 0, 1.35 * Math.min(1.25, hdr));
  }
}

/** Panel 03 (FROST FIELD): irregular Voronoi frost crust + razor glacier perimeter rim (non-circular!). */
export function drawHexFrostBed(
  batch: BoonBatch,
  x: number,
  z: number,
  radius: number,
  alpha: number,
  phase: number,
  hdr: number,
): void {
  // Irregular Voronoi ice crust letting the dark deck show through the interior (deep sapphire body + crisp cyan crack veins)
  batch.deck(Cut.Rime, x, z, radius * 1.02, CRYO_COL, 0.88 * alpha, Math.abs(phase), 1.05 * Math.min(1.3, hdr));
  // Fractured crystalline boundary ring for unmistakable 480x270 readability
  batch.deck(Cut.Glacier, x, z, radius * 0.96, CRYO_RIM, 0.58 * alpha, phase * 0.4, 1.25 * Math.min(1.35, hdr));
}

// ============================================================================
// Persistent Cryo Field Site (Panel 03: Glacial Wake Voronoi Crust + 3D Crystals)
// ============================================================================

export function drawCryoSite(
  batch: BoonBatch,
  pool: BoonMeshPool,
  x: number,
  z: number,
  r: number,
  ms: number,
  time: number,
  low: boolean,
  calm: boolean,
): void {
  const seed = x * 3.1 + z * 2.7;
  const fade = Math.min(1, ms / 260);
  const pulse = calm ? 0.62 : 0.52 + 0.48 * Math.sin(time * 2.8 + seed);

  // Panel 03: irregular Voronoi frost crust + razor boundary rim
  drawHexFrostBed(batch, x, z, r, fade, seed, 1.15);

  // Raised beveled 3D crystalline perimeter spurs (anchored irregularly at 0.78..0.94r)
  const spurs = low ? 3 : 6;
  for (let i = 0; i < spurs; i++) {
    const a = seed + i * 2.39996;
    const dist = r * (0.78 + 0.16 * noise(seed + 1.9, i));
    const sx = x + Math.cos(a) * dist;
    const sz = z + Math.sin(a) * dist;
    const h = (0.24 + 0.24 * noise(seed + 5.1, i)) * (0.8 + 0.2 * pulse) * fade;
    const w = 0.1 + 0.05 * noise(seed + 3.7, i);
    pool.pushImmediate({
      kind: 'crystal',
      x: sx,
      y: 0.02,
      z: sz,
      scale: [w, h, w],
      rotX: Math.sin(a) * 0.44,
      rotZ: -Math.cos(a) * 0.44,
      rotY: a,
      color: i % 3 === 0 ? BOON_PALETTE.cryo.core : BOON_PALETTE.cryo.primary,
      rimColor: BOON_PALETTE.cryo.core,
      hdr: 1.95,
      cover: 0.88,
      fresnel: 2.8,
    });
  }

  // Sparse bright glint chips along Voronoi crack junctions
  const glints = low ? 3 : 7;
  for (let i = 0; i < glints; i++) {
    const a = seed + i * 2.39996 + 0.5;
    const s = r * (0.25 + 0.62 * noise(seed + 8.3, i));
    const gp = calm ? 0.65 : 0.4 + 0.6 * Math.sin(time * 3.1 + i * 2.2 + seed);
    batch.card(Cut.Splinter, x + Math.cos(a) * s, 0.11, z + Math.sin(a) * s, 0.055, 0.14 + gp * 0.09, CRYO_CORE, fade * (0.35 + 0.48 * gp), Math.sin(a) * 0.9, 0, 1.55);
  }
}

// ============================================================================
// Focus Break Pre-Break Lock Reticle (Shattershot Form A)
// ============================================================================

export function drawFocusBreakMark(
  batch: BoonBatch,
  x: number,
  z: number,
  remainingMs: number,
  time: number,
  low: boolean,
): void {
  const phase = clamp01(1 - remainingMs / 1000);
  batch.deckRotated(Cut.Reticle, x, z, 0.92, 0.92, time * 1.4, CRYO_CORE, 0.92, phase, low ? 1.18 : 2.35);
  batch.card(Cut.Starburst, x, 1.38, z, 0.24, 0.24, CRYO_CORE, 0.85, time * 2.0, phase, low ? 1.15 : 2.5);
}

// ============================================================================
// Freeze Shatter-Cone (elementalImpact.ts — element === 'ice')
// ============================================================================

export function drawCryoFlight(
  batch: BoonBatch,
  x: number,
  y: number,
  z: number,
  angle: number,
  length: number,
  low: boolean,
  calm: boolean,
  time: number,
): void {
  const dx = Math.cos(angle);
  const dz = Math.sin(angle);
  // Leading icy bow-wake prow ahead of hurtling body
  batch.deckRotated(Cut.Chevron, x + dx * 0.35, z + dz * 0.35, 0.95, 0.72, -angle, CRYO_CORE, 0.92, 0.35, 2.5);
  batch.card(Cut.Glow, x, y, z, 0.95, 0.95, CRYO_COL, 0.68, 0, 0, 1.65);
  const n = low || calm ? 2 : 5;
  for (let i = 0; i < n; i++) {
    const k = (i + 0.5) / n;
    const w = (i % 2 ? 1 : -1) * (0.42 - k * 0.16);
    const u = x - dx * length * k - dz * w;
    const v = z - dz * length * k + dx * w;
    const h = y + (calm ? 0 : 0.2 * Math.sin(i * 3.8 + time * 8));
    batch.card(Cut.Splinter, u, h, v, 0.12, 0.34, i % 2 ? CRYO_COL : CRYO_CORE, 1 - k * 0.55, angle + i * 0.9, 0, 1.9);
  }
}

export function spawnCryoBreakup3D(
  pool: BoonMeshPool,
  x: number,
  z: number,
  angle: number,
  seed: number,
  low: boolean,
  calm: boolean,
  fb: CryoFeedbackSink,
): void {
  spawnShardSpray(pool, x, 0.78, z, low ? 2 : 6, angle, 1.3, 7, 11, {
    kind: 'crystal',
    scale: 0.19,
    vy: 1.9,
    gravity: -12,
    life: 0.48,
    hdr: 2.8,
    seed,
  });
  if (!low && !calm) {
    spawnShardSpray(pool, x, 0.78, z, 8, angle, 1.4, 7.5, 12, {
      kind: 'shard',
      scale: 0.12,
      vy: 2.5,
      gravity: -13,
      life: 0.45,
      hdr: 2.6,
      seed: seed + 5,
    });
  }
  fb.flash(x, 0.85, z, BOON_PALETTE.cryo.core, 14, 5.0, 0.2, 2);
  fb.shock(x, z, 2.2, -0.45, 0.26, false);
}

// ============================================================================
// Cryo Bursts & Links (Weapon Core, 3 Amps × A/B, Zero Kelvin, 8 Cross-links)
// ============================================================================

export function drawCryoBurst(
  batch: BoonBatch,
  pool: BoonMeshPool,
  b: CryoBurstInput,
  esc: EscalationProfile,
  low: boolean,
  calm: boolean,
  spawn3D: boolean,
  fb: CryoFeedbackSink,
): boolean {
  const id = b.meta?.id;
  if (!id || !isCryoBurstId(id)) return false;
  const { x, z, u, v, radius, angle, seed, t, linked, meta } = b;
  const fade = 1 - t * t;
  const snap = Cadence.impactSnap(t);
  const reach = radius > 0 ? radius : 2.1;

  // --- 9. cryogenic (Weapon Core 1 -> 2 -> 3 Freeze Lock-In) ---
  if (id === 'cryogenic') {
    const stacks = meta?.stacks ?? 1;
    if (stacks <= 1) {
      for (let i = 0; i < 3; i++) {
        const a = seed + (i * TAU) / 3;
        const r = 0.55 * easeOut(t);
        batch.card(Cut.Splinter, x + Math.cos(a) * r, 0.78, z + Math.sin(a) * r, 0.06, 0.19, CRYO_COL, fade, a, 0, 1.65 * esc.hdr);
      }
      return true;
    }
    if (stacks === 2) {
      batch.card(Cut.Starburst, x, 0.84, z, 0.65 * esc.scale, 0.65 * esc.scale, CRYO_CORE, Math.max(0, 1 - t * 2.2), seed, t, 2.2 * esc.hdr);
      for (let i = 0; i < 5; i++) {
        const a = seed + (i * TAU) / 5;
        const r = 0.72 * easeOut(t);
        batch.card(Cut.Splinter, x + Math.cos(a) * r, 0.8, z + Math.sin(a) * r, 0.065, 0.22, i % 2 ? CRYO_COL : CRYO_CORE, fade, a, 0, 2.0 * esc.hdr);
      }
      if (spawn3D && !low) {
        spawnShardSpray(pool, x, 0.75, z, 2, seed, TAU, 2.2, 3.8, { scale: 0.09, life: 0.34, hdr: 2.2, seed });
      }
      return true;
    }
    // Stack 3: Freeze Lock-In Snap!
    batch.deck(Cut.Glyph, x, z, 1.15 * esc.scale, CRYO_COL, 0.9 * Cadence.aftermath(t), t * 0.6, 2.2 * esc.hdr);
    batch.card(Cut.Starburst, x, 0.92, z, 1.25 * esc.scale * (0.8 + 0.35 * snap), 1.25 * esc.scale * (0.8 + 0.35 * snap), CRYO_CORE, Math.max(0, 1 - t * 2.4), seed, t, 3.0 * esc.hdr);
    if (esc.step >= 3) {
      batch.deck(Cut.Rime, x, z, 1.45 * esc.scale, CRYO_COL, 0.6 * fade, seed, 1.5 * esc.hdr);
    }
    if (spawn3D) {
      const prongs = low ? 2 : esc.step >= 3 ? 6 : 4;
      for (let i = 0; i < prongs; i++) {
        const a = seed + (i * TAU) / prongs;
        const rStart = calm ? 0.45 : 0.74;
        pool.spawn({
          kind: 'crystal',
          x: x + Math.cos(a) * rStart,
          y: 0.04,
          z: z + Math.sin(a) * rStart,
          vx: calm ? 0 : -Math.cos(a) * 0.95,
          vy: 0,
          vz: calm ? 0 : -Math.sin(a) * 0.95,
          gravity: 0,
          scale: [0.12, (0.48 + esc.step * 0.08) * esc.scale, 0.12],
          endScale: 1.05,
          rotX: -Math.sin(a) * 0.48,
          rotZ: Math.cos(a) * 0.48,
          rotY: a,
          life: 0.48 * esc.linger,
          color: BOON_PALETTE.cryo.primary,
          rimColor: BOON_PALETTE.cryo.core,
          hdr: 2.6 * esc.hdr,
          cover: 0.9,
          curve: calm ? 'hold' : 'snap',
        });
      }
      if (!low && esc.step >= 1) {
        spawnShardSpray(pool, x, 0.72, z, 3, seed, TAU, 2.5, 4.5, { scale: 0.1, life: 0.42, hdr: 2.4, seed });
      }
      fb.flash(x, 0.85, z, BOON_PALETTE.cryo.light, 10 * esc.light, 3.8, 0.18, 2);
      fb.shock(x, z, 1.8, -0.35, 0.24, false);
    }
    return true;
  }

  // --- 15. time-debt freeze burst (single-target clock-glyph frost snap) ---
  if (id === 'time-debt') {
    batch.deck(Cut.Glyph, x, z, 0.92 * esc.scale, MINT_COL, 0.88 * fade, t * 0.8, 1.5 * esc.hdr);
    batch.card(Cut.Starburst, x, 0.88, z, 0.72 * esc.scale, 0.72 * esc.scale, CRYO_CORE, Math.max(0, 1 - t * 2.2), seed, t, 2.0 * esc.hdr);
    if (spawn3D && !low) {
      spawnShardSpray(pool, x, 0.78, z, 2, seed, TAU, 2.0, 3.4, {
        kind: 'crystal',
        scale: 0.12,
        color: BOON_PALETTE.cryo.primary,
        rimColor: BOON_PALETTE.logistics.primary,
        life: 0.36,
        hdr: 2.2,
        seed,
      });
    }
    return true;
  }

  // --- 10A & 10B. shattershot (Form A Focus Break vs Form B Body Break Panel 02) ---
  if (id === 'shattershot') {
    const focus = meta?.form === 'a';
    const hScale = Math.min(1.32, esc.hdr);
    if (focus) {
      // Form A: Tight directional diamond lance cluster along `angle`
      const r = reach > 0 ? reach : 2.12;
      batch.card(Cut.Starburst, x, 0.92, z, 1.35 * esc.scale, 1.35 * esc.scale, CRYO_COL, Math.max(0, 1 - t * 2.5), angle, t, 1.45 * hScale);
      for (let i = 0; i < 2; i++) {
        const d = (0.45 + 0.55 * easeOut(t)) * (1.2 + i * 0.72);
        batch.deckRotated(Cut.Chevron, x + Math.cos(angle) * d, z + Math.sin(angle) * d, 0.95 * esc.scale, 0.65 * esc.scale, -angle, i ? CRYO_RIM : CRYO_COL, fade * (0.92 - i * 0.18), t, 1.25 * hScale);
      }
      batch.deckRotated(Cut.Rime, x + Math.cos(angle) * r * 0.38, z + Math.sin(angle) * r * 0.38, r * 0.85, r * 0.52, -angle, CRYO_COL, 0.78 * Cadence.aftermath(t), seed, 1.05 * hScale);
      if (spawn3D) {
        const lances: number = low ? 2 : 5;
        for (let i = 0; i < lances; i++) {
          const a = angle + ((i / (lances - 1)) - 0.5) * 0.84;
          spawnIceSpear(pool, x, 0.85, z, a, { width: 0.16, length: 0.82 * esc.scale, speed: 9 + (i % 2) * 1.8, life: 0.42, color: CRYO_BODY_HEX, rimColor: BOON_PALETTE.cryo.core, hdr: 2.2 });
        }
        if (!low) {
          spawnShardSpray(pool, x, 0.85, z, 6, angle, 0.85, 7, 11, { scale: 0.12, vy: 1.8, gravity: -7, life: 0.42, color: CRYO_BODY_HEX, rimColor: BOON_PALETTE.cryo.core, hdr: 2.0, seed });
        }
        fb.flash(x, 0.9, z, BOON_PALETTE.cryo.core, 13 * esc.light, 4.5, 0.2, 2);
        fb.shock(x, z, 2.2, -0.45, 0.28, false);
      }
      return true;
    }
    // Form B (Panel 02: SHATTER BURST 360° full prism nova!)
    const r = reach > 0 ? reach : 3.0;
    const front = r * (0.28 + 0.72 * easeOut(Math.min(1, t * 2.0)));
    batch.card(Cut.Starburst, x, 0.94, z, 1.95 * esc.scale * (0.75 + 0.3 * snap), 1.95 * esc.scale * (0.75 + 0.3 * snap), CRYO_COL, Math.max(0, 1 - t * 2.2), seed, t, 1.55 * hScale);
    drawHexFrostBed(batch, x, z, front, 0.88 * Cadence.aftermath(t), seed, 1.15 * hScale);
    if (esc.step >= 2) batch.deck(Cut.Glyph, x, z, front * 0.92, CRYO_COL, 0.72 * fade, t * 0.8, 1.15 * hScale);
    const streaks = low ? 4 : 8;
    for (let i = 0; i < streaks; i++) {
      const a = seed + (i * TAU) / streaks;
      const d0 = front * 0.18;
      const d1 = front * (0.85 + 0.25 * noise(seed, i));
      batch.line(x + Math.cos(a) * d0, 0.82, z + Math.sin(a) * d0, x + Math.cos(a) * d1, 0.62, z + Math.sin(a) * d1, 0.085, i % 2 ? CRYO_RIM : CRYO_COL, fade, 1, Cut.Strand, 1.35 * hScale);
    }
    if (spawn3D) {
      const spikes = low ? 3 : 7 + (esc.step >= 3 ? 4 : 0);
      spawnShardSpray(pool, x, 0.68, z, spikes, seed, TAU, 5.5, 8.8, {
        kind: 'crystal',
        scale: 0.3 * esc.scale,
        vy: 2.2,
        gravity: -13,
        life: 0.56 * esc.linger,
        color: CRYO_BODY_HEX,
        rimColor: BOON_PALETTE.cryo.core,
        hdr: 2.2,
        cover: 0.92,
        seed,
      });
      if (!low) {
        spawnShardSpray(pool, x, 0.72, z, 12, seed + 1.1, TAU, 6.2, 10.5, {
          kind: 'shard',
          scale: 0.12 * esc.scale,
          vy: 3.1,
          gravity: -13.5,
          life: 0.54 * esc.linger,
          hdr: 2.6 * esc.hdr,
          seed: seed + 9,
        });
      }
      fb.flash(x, 0.9, z, BOON_PALETTE.cryo.core, 16 * esc.light, 6.2, 0.24, 3);
      fb.shock(x, z, r * 1.08, -0.58, 0.36, false);
    }
    return true;
  }

  // --- 11A & 11B. ice-lance (Form A Broad Fan vs Form B Long Needle Panel 01) ---
  if (id === 'ice-lance') {
    const fan = meta?.form === 'a';
    const dir = linked ? Math.atan2(v - z, u - x) : angle;
    const tx = linked ? u : x + Math.cos(dir) * (fan ? 3.9 : 8.5);
    const tz = linked ? v : z + Math.sin(dir) * (fan ? 3.9 : 8.5);
    const hScale = Math.min(1.28, esc.hdr);
    if (fan) {
      batch.deckRotated(Cut.Crescent, x, z, 2.95 * esc.scale, 2.95 * esc.scale, dir, CRYO_COL, 0.78 * fade, t * 0.6, 1.2 * hScale);
      batch.line(x, 0.85, z, tx, 0.85, tz, 0.16 * esc.scale, CRYO_COL, fade, t * 3, Cut.Beam, 1.35 * hScale);
      for (const side of [-0.52, 0.52]) {
        const a = dir + side;
        batch.line(x, 0.82, z, x + Math.cos(a) * 3.5, 0.82, z + Math.sin(a) * 3.5, 0.1, CRYO_RIM, fade * 0.82, 1, Cut.Strand, 1.25 * hScale);
      }
      batch.card(Cut.Starburst, tx, 0.86, tz, 0.72 * esc.scale, 0.72 * esc.scale, CRYO_COL, fade, dir, t, 1.45 * hScale);
      if (spawn3D) {
        const spread = low ? [-0.36, 0.36] : [-0.46, 0, 0.46];
        for (const off of spread) {
          spawnIceSpear(pool, x, 0.85, z, dir + off, { width: 0.17, length: 0.88 * esc.scale, speed: 11.5, life: 0.34, color: CRYO_BODY_HEX, rimColor: BOON_PALETTE.cryo.core, hdr: 2.2 });
        }
        fb.flash(x, 0.85, z, BOON_PALETTE.cryo.light, 10 * esc.light, 4.0, 0.16, 2);
      }
      return true;
    }
    // Form B (Panel 01: ICE LANCE — hyper-crisp elongated 3D diamond spear!)
    batch.line(x, 0.88, z, tx, 0.88, tz, 0.22 * esc.scale, CRYO_COL, fade, t * 3.5, Cut.Beam, 1.55 * hScale);
    if (esc.step >= 2) {
      batch.line(x, 0.92, z, tx, 0.92, tz, 0.32 * esc.scale, CRYO_RIM, fade * 0.72, -t * 4, Cut.Strand, 1.35 * hScale);
    }
    for (const frac of [0.3, 0.6, 0.9]) {
      const cx = x + (tx - x) * frac;
      const cz = z + (tz - z) * frac;
      batch.deckRotated(Cut.Chevron, cx, cz, 0.76 * esc.scale, 0.5 * esc.scale, -dir, CRYO_COL, fade * (1 - frac * 0.2), frac, 1.25 * hScale);
    }
    batch.card(Cut.Starburst, tx, 0.88, tz, 1.0 * esc.scale, 1.0 * esc.scale, CRYO_COL, fade, dir, t, 1.5 * hScale);
    if (spawn3D) {
      spawnIceSpear(pool, x, 0.88, z, dir, { width: 0.24, length: 1.85 * esc.scale, speed: 22, life: 0.32, endScale: 1.05, color: CRYO_BODY_HEX, rimColor: BOON_PALETTE.cryo.core, hdr: 2.35, fresnel: 3.0, cover: 0.94 });
      if (!low) {
        spawnShardSpray(pool, x + (tx - x) * 0.35, 0.86, z + (tz - z) * 0.35, 5 + (esc.step >= 2 ? 2 : 0), dir + Math.PI, 0.55, 2.5, 5.5, { scale: 0.1, vy: 0.6, gravity: -4, life: 0.3, hdr: 2.5, seed });
      }
      fb.flash(tx, 0.88, tz, BOON_PALETTE.cryo.core, 13 * esc.light, 4.6, 0.18, 2);
      fb.shock(tx, tz, 2.0, -0.4, 0.24, false);
    }
    return true;
  }

  // --- 12A & 12B. glacial-wake spawn sweep (Rear Guard vs Forward Camp) ---
  if (id === 'glacial-wake') {
    const forward = meta?.form === 'b';
    const sweepA = forward ? angle : angle + Math.PI;
    const r = reach > 0 ? reach : 3.06;
    const hScale = Math.min(1.26, esc.hdr);
    if (forward) {
      batch.deckRotated(Cut.Chevron, x + Math.cos(sweepA) * r * 0.35, z + Math.sin(sweepA) * r * 0.35, r * 0.85, r * 0.7, -sweepA, CRYO_COL, fade * 0.88, t, 1.25 * hScale);
      batch.deck(Cut.Glyph, x, z, r, CRYO_RIM, 0.78 * fade, t * 0.6, 1.15 * hScale);
    } else {
      batch.deckRotated(Cut.Chevron, x + Math.cos(sweepA) * r * 0.25, z + Math.sin(sweepA) * r * 0.25, r * 0.82, r * 0.86, -sweepA, CRYO_RIM, fade * 0.88, t, 1.2 * hScale);
      batch.deckRotated(Cut.Crescent, x, z, r * 0.86, r * 0.86, sweepA, CRYO_COL, fade * 0.72, t * 0.5, 1.18 * hScale);
    }
    if (spawn3D) {
      const teeth = low ? 2 : forward ? 5 : 4;
      for (let i = 0; i < teeth; i++) {
        const a = sweepA + ((i + 0.5) / teeth - 0.5) * 1.9;
        pool.spawn({
          kind: 'crystal',
          x: x + Math.cos(a) * r * 0.78,
          y: 0.02,
          z: z + Math.sin(a) * r * 0.78,
          scale: [0.14, (forward ? 0.52 : 0.44) * esc.scale, 0.14],
          rotX: Math.sin(a) * 0.42,
          rotZ: -Math.cos(a) * 0.42,
          rotY: a,
          life: 0.38,
          color: i % 2 ? BOON_PALETTE.cryo.core : BOON_PALETTE.cryo.primary,
          rimColor: BOON_PALETTE.cryo.core,
          hdr: 2.5 * esc.hdr,
          cover: 0.88,
          curve: 'burst',
        });
      }
      fb.flash(x, 0.3, z, BOON_PALETTE.cryo.light, 9 * esc.light, 4.2, 0.18, 2);
    }
    return true;
  }

  // --- 13. zero-kelvin (Panel 06: SEPARATE crystal spire crowns with open dark gaps!) ---
  if (id === 'zero-kelvin') {
    const r = reach > 0 ? reach : 4.69;
    // Fast thin perimeter wave showing exact reach without filling the dark-deck gaps
    batch.deck(Cut.Glacier, x, z, r * (0.28 + 0.72 * easeOut(Math.min(1, t * 1.8))), CRYO_RIM, 0.62 * fade, t * 0.4, 1.25);
    // Primary origin hexagonal bed + starburst
    batch.deck(Cut.Glyph, x, z, 1.95 * Math.min(1.12, esc.scale), CRYO_COL, 0.92 * Cadence.aftermath(t), t * 0.5, 1.35);
    batch.card(Cut.Starburst, x, 1.05, z, 2.0 * Math.min(1.15, esc.scale), 2.0 * Math.min(1.15, esc.scale), CRYO_COL, Math.max(0, 1 - t * 2.1), seed, t, 1.65);

    // Separate victim crown bases + razor snap tethers
    const vic = b.victims ?? [];
    const maxVic = low ? 3 : 6;
    for (let i = 0; i < Math.min(maxVic, vic.length); i++) {
      const vp = vic[i];
      batch.line(x, 0.72, z, vp.x, 0.72, vp.z, 0.12, CRYO_COL, Math.max(0, 1 - t * 2.4), t * 2, Cut.Beam, 1.45);
      batch.deck(Cut.Glyph, vp.x, vp.z, 1.25, CRYO_RIM, 0.92 * Cadence.aftermath(t), seed + i, 1.3);
      batch.card(Cut.Starburst, vp.x, 0.88, vp.z, 1.15, 1.15, CRYO_COL, Math.max(0, 1 - t * 2.4), seed + i, t, 1.55);
    }

    if (spawn3D) {
      spawnCrystalCrown(pool, x, z, 0.62, low ? 2 : 5, 1.48 * Math.min(1.12, esc.scale), {
        centerSpire: true,
        width: 0.28,
        tilt: 0.48,
        life: 0.72,
        color: CRYO_BODY_HEX,
        rimColor: BOON_PALETTE.cryo.core,
        hdr: 2.45,
        cover: 0.95,
        seed,
        calm,
      });
      for (let i = 0; i < Math.min(maxVic, vic.length); i++) {
        const vp = vic[i];
        spawnCrystalCrown(pool, vp.x, vp.z, 0.38, low ? 1 : 3, 1.15, {
          centerSpire: !low,
          width: 0.21,
          tilt: 0.46,
          life: 0.7,
          color: CRYO_GLACIER_HEX,
          rimColor: BOON_PALETTE.cryo.core,
          hdr: 2.35,
          cover: 0.94,
          seed: seed + i * 1.9,
          calm,
        });
        if (!low) {
          spawnShardSpray(pool, vp.x, 0.65, vp.z, 4, seed + i, TAU, 3.2, 5.8, { scale: 0.1, life: 0.55, hdr: 2.7, seed: seed + i });
        }
      }
      fb.flash(x, 1.1, z, BOON_PALETTE.cryo.core, 26, 9.0, 0.34, 4);
      fb.shock(x, z, r, -0.9, 0.48, false);
    }
    return true;
  }

  // --- 22. thermal-shock (Synergy Panel bottom-middle: amber / cyan split + white steam crests) ---
  if (id === 'thermal-shock') {
    const r = reach > 0 ? reach : 3.12;
    const grow = r * (0.45 + 0.55 * easeOut(Math.min(1, t * 1.8)));
    // Opposing duotone hemispheres (rich solar gold & glacial cyan — zero pastel washout!)
    batch.deckRotated(Cut.Crescent, x, z, grow, grow, seed, PYRO_COL, 0.94 * fade, t * 0.4, 1.48);
    batch.deckRotated(Cut.Crescent, x, z, grow, grow, seed + Math.PI, CRYO_COL, 0.94 * fade, t * 0.4, 1.42);
    batch.deck(Cut.Glacier, x, z, grow * 0.86, CRYO_RIM, 0.45 * fade, seed, 1.18);
    batch.card(Cut.Starburst, x, 0.92, z, 1.55 * esc.scale, 1.55 * esc.scale, CRYO_CORE, Math.max(0, 1 - t * 2.5), seed, t, 1.65);
    // Pure white steam crests wedged directly along the two opposing junctions!
    const plumes = low ? 2 : 4;
    for (let i = 0; i < plumes; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const ja = seed + side * (Math.PI * 0.5) + (i >= 2 ? (i === 2 ? 0.22 : -0.22) : 0);
      const px = x + Math.cos(ja) * grow * 0.78;
      const pz = z + Math.sin(ja) * grow * 0.78;
      batch.card(Cut.Plume, px, 0.58 + t * 0.52, pz, 0.62 + t * 0.42, 0.62 + t * 0.42, CRYO_CORE, fade * 0.9, ja, t * 1.8 + i, 1.25);
    }
    if (spawn3D) {
      spawnShardSpray(pool, x, 0.72, z, low ? 2 : 4, seed + Math.PI, 1.8, 4.5, 7.5, { kind: 'crystal', scale: 0.22, color: BOON_PALETTE.cryo.primary, rimColor: BOON_PALETTE.cryo.core, hdr: 2.9, seed });
      spawnShardSpray(pool, x, 0.72, z, low ? 2 : 4, seed, 1.8, 4.5, 7.5, { kind: 'shard', scale: 0.16, color: BOON_PALETTE.pyro.primary, rimColor: BOON_PALETTE.pyro.core, hdr: 3.1, seed: seed + 3 });
      fb.flash(x + Math.cos(seed + Math.PI) * 0.5, 0.9, z + Math.sin(seed + Math.PI) * 0.5, BOON_PALETTE.cryo.light, 15, 5.5, 0.24, 3);
      fb.flash(x + Math.cos(seed) * 0.5, 0.9, z + Math.sin(seed) * 0.5, BOON_PALETTE.pyro.light, 13, 5.0, 0.24, 3);
      fb.shock(x, z, r, 0.72, 0.42, true);
    }
    return true;
  }

  // --- 23. flashover (Cryo x Pyro Resonant: 2-beat sweeping thermal wave front) ---
  if (id === 'flashover') {
    const r = reach > 0 ? reach : 3.44;
    if (t < 0.65) {
      const k1 = easeOut(Math.min(1, t / 0.45));
      batch.deck(Cut.Glacier, x, z, r * k1, CRYO_COL, (1 - t / 0.65) * 0.9, seed, 1.38);
    }
    if (t > 0.12) {
      const k2 = easeOut((t - 0.12) / 0.88);
      batch.deck(Cut.Corona, x, z, r * k2, PYRO_COL, (1 - (t - 0.12) / 0.88) * 0.95, t * 2.2, 1.48);
      const plumes = low ? 3 : 6;
      for (let i = 0; i < plumes; i++) {
        const a = seed + (i * TAU) / plumes;
        const d = r * k2 * 0.78;
        batch.card(Cut.Plume, x + Math.cos(a) * d, 0.52 + t * 0.6, z + Math.sin(a) * d, 0.58, 0.58, PYRO_CORE, fade * 0.8, a, t * 2 + i, 1.2);
      }
    }
    if (spawn3D) {
      pool.spawn({ kind: 'ring', x, y: 0.45, z, scale: 0.45, endScale: r, life: 0.42, color: BOON_PALETTE.pyro.primary, rimColor: BOON_PALETTE.cryo.core, hdr: 3.0, cover: 0.22, curve: 'burst' });
      if (!low) spawnShardSpray(pool, x, 0.6, z, 6, seed, TAU, 3.5, 6.2, { scale: 0.12, color: BOON_PALETTE.pyro.core, rimColor: BOON_PALETTE.cryo.primary, hdr: 2.8, seed });
      fb.flash(x, 0.95, z, BOON_PALETTE.pyro.light, 16, 6.0, 0.26, 3);
      fb.shock(x, z, r, 0.62, 0.36, true);
    }
    return true;
  }

  // --- 24. superconductor (Cryo x Arc: conductor seal + braided cyan-violet hyper-bolt) ---
  if (id === 'superconductor') {
    if (linked) {
      batch.line(x, 0.86, z, u, 0.86, v, 0.16, CRYO_COL, fade, t * 4, Cut.Beam, 1.5);
      batch.line(x, 0.88, z, u, 0.88, v, 0.22, ARC_COL, fade * 0.92, Math.sin(seed + t * 12) * 0.4, Cut.Discharge, 1.6);
      batch.card(Cut.Starburst, u, 0.88, v, 0.9, 0.9, ARC_COL, fade, seed, t, 1.55);
      if (spawn3D && !low) {
        spawnShardSpray(pool, u, 0.82, v, 3, seed, TAU, 3.0, 5.2, { scale: 0.1, color: BOON_PALETTE.arc.primary, rimColor: BOON_PALETTE.cryo.core, hdr: 2.9, seed });
      }
      if (spawn3D) fb.flash((x + u) * 0.5, 0.9, (z + v) * 0.5, BOON_PALETTE.arc.light, 16, 5.2, 0.22, 3);
      return true;
    }
    batch.deck(Cut.Glyph, x, z, 1.45, CRYO_COL, 0.9 * fade, t * 0.8, 1.38);
    batch.deck(Cut.Corona, x, z, 1.68, ARC_COL, 0.85 * fade, t * 2.2, 1.48);
    if (spawn3D) {
      pool.spawn({ kind: 'ring', x, y: 0.85, z, scale: 1.15, endScale: 1.4, spinY: 3.5, life: 0.36, color: BOON_PALETTE.cryo.core, rimColor: BOON_PALETTE.arc.primary, hdr: 3.2, cover: 0.25, curve: 'snap' });
      fb.shock(x, z, 2.4, -0.35, 0.28, false);
    }
    return true;
  }

  // --- 25. cold-circuit (Cryo x Arc Resonant: inward-clamping hex circuit) ---
  if (id === 'cold-circuit') {
    const r = 1.75 - 0.8 * easeOut(t);
    batch.deck(Cut.Glyph, x, z, r, ARC_RIM, 0.92 * fade, t * 1.1, 1.38);
    batch.card(Cut.Starburst, x, 0.9, z, 1.1, 1.1, CRYO_COL, Math.max(0, 1 - t * 2.4), seed, t, 1.52);
    for (let i = 0; i < 6; i++) {
      const a = seed + (i * TAU) / 6;
      batch.line(x + Math.cos(a) * r * 1.05, 0.62, z + Math.sin(a) * r * 1.05, x + Math.cos(a) * 0.35, 0.62, z + Math.sin(a) * 0.35, 0.08, ARC_COL, fade, 0, Cut.Beam, 1.45);
    }
    if (spawn3D) {
      const n = low ? 2 : 4;
      for (let i = 0; i < n; i++) {
        const a = seed + (i * TAU) / n;
        pool.spawn({
          kind: 'crystal',
          x: x + Math.cos(a) * 1.1,
          y: 0.04,
          z: z + Math.sin(a) * 1.1,
          vx: -Math.cos(a) * 1.4,
          vy: 0,
          vz: -Math.sin(a) * 1.4,
          gravity: 0,
          scale: [0.14, 0.62, 0.14],
          endScale: 0.9,
          rotX: -Math.sin(a) * 0.38,
          rotZ: Math.cos(a) * 0.38,
          rotY: a,
          life: 0.46,
          color: BOON_PALETTE.cryo.primary,
          rimColor: BOON_PALETTE.arc.primary,
          fresnel: 3.0,
          hdr: 3.0,
          cover: 0.9,
          curve: 'hold',
        });
      }
      fb.flash(x, 0.9, z, BOON_PALETTE.cryo.light, 15, 4.8, 0.22, 3);
      fb.shock(x, z, 2.2, -0.45, 0.28, false);
    }
    return true;
  }

  // --- 26. brittle-impact (Cryo x Ordnance: tungsten hammer wedge meets exploding ice) ---
  if (id === 'brittle-impact') {
    const r = reach > 0 ? reach : 2.81;
    batch.deckRotated(Cut.Chevron, x, z, r * 0.92, r * 0.82, -angle, BREACHER_COL, 0.92 * fade, t, 1.42);
    batch.deck(Cut.Fault, x, z, r, BREACHER_COL, 0.82 * fade, seed, 1.32);
    batch.deck(Cut.Rime, x, z, r * 0.94, CRYO_COL, 0.84 * Cadence.aftermath(t), seed + 1, 1.18);
    batch.card(Cut.Starburst, x, 0.96, z, 2.0 * esc.scale, 2.0 * esc.scale, CRYO_COL, Math.max(0, 1 - t * 2.2), seed, t, 1.55);
    if (spawn3D) {
      pool.spawn({ kind: 'ring', x, y: 0.55, z, scale: 0.5, endScale: r, life: 0.34, color: BOON_PALETTE.breacher.primary, rimColor: BOON_PALETTE.cryo.core, hdr: 3.0, cover: 0.28, curve: 'burst' });
      spawnShardSpray(pool, x, 0.7, z, low ? 3 : 6, seed, TAU, 6, 10, { kind: 'crystal', scale: 0.24, gravity: -15, life: 0.56, hdr: 2.9, seed });
      if (!low) spawnShardSpray(pool, x, 0.7, z, 8, seed + 2, TAU, 6.5, 11, { kind: 'shard', scale: 0.14, gravity: -15, color: BOON_PALETTE.breacher.primary, rimColor: BOON_PALETTE.cryo.core, life: 0.56, hdr: 2.8, seed: seed + 4 });
      fb.flash(x, 0.9, z, BOON_PALETTE.breacher.light, 18, 6.2, 0.24, 3);
      fb.shock(x, z, r * 1.05, -0.65, 0.38, false);
    }
    return true;
  }

  // --- 27. avalanche (Cryo x Ordnance Resonant: cascading wave corridor + tumbling ice boulders) ---
  if (id === 'avalanche') {
    const dir = linked ? Math.atan2(v - z, u - x) : angle;
    const len = linked ? Math.hypot(u - x, v - z) : 8.12;
    const waves = low ? 2 : 4;
    for (let i = 0; i < waves; i++) {
      const delay = i * 0.12;
      const lt = clamp01((t - delay) / (1 - delay));
      if (lt <= 0) continue;
      const d = len * (0.14 + 0.86 * easeOut(lt));
      const wx = x + Math.cos(dir) * d;
      const wz = z + Math.sin(dir) * d;
      batch.deckRotated(Cut.Chevron, wx, wz, 1.55, 1.44, -dir, i % 2 ? BREACHER_COL : CRYO_CORE, (1 - lt * lt) * 0.92, lt, 2.8 * esc.hdr);
      if (i < 3) batch.deck(Cut.Rime, x + Math.cos(dir) * (len * (i + 0.5) / 3), z + Math.sin(dir) * (len * (i + 0.5) / 3), 1.45, CRYO_COL, fade * 0.55, seed + i, 1.45 * esc.hdr);
    }
    if (spawn3D) {
      const boulders = low ? 3 : 6;
      for (let i = 0; i < boulders; i++) {
        const lat = (noise(seed, i) - 0.5) * 2.2;
        const px = x - Math.sin(dir) * lat;
        const pz = z + Math.cos(dir) * lat;
        const spd = 10 + noise(seed + 4, i) * 5;
        pool.spawn({
          kind: i % 2 === 0 ? 'orb' : 'crystal',
          x: px,
          y: 0.48,
          z: pz,
          vx: Math.cos(dir) * spd,
          vy: 2.2,
          vz: Math.sin(dir) * spd,
          gravity: -14,
          scale: i % 2 === 0 ? 0.28 : [0.22, 0.44, 0.22],
          endScale: 0.72,
          spinX: 9,
          spinZ: 7,
          life: 0.5,
          color: BOON_PALETTE.cryo.primary,
          rimColor: BOON_PALETTE.breacher.primary,
          cover: 0.94,
          hdr: 2.4,
          curve: 'burst',
        });
      }
      fb.flash((x + (linked ? u : x + Math.cos(dir) * 4)) * 0.5, 0.7, (z + (linked ? v : z + Math.sin(dir) * 4)) * 0.5, BOON_PALETTE.cryo.light, 15, 5.5, 0.22, 3);
      fb.shock(x + Math.cos(dir) * 3.0, z + Math.sin(dir) * 3.0, 3.2, 0.55, 0.36, false);
    }
    return true;
  }

  // --- 28. icebreaker (Cryo x Logistics: twin cyan-mint cleave crescents, clean center path!) ---
  if (id === 'icebreaker') {
    const shattered = (meta?.stacks ?? 1) >= 2;
    const nx = -Math.sin(angle);
    const nz = Math.cos(angle);
    for (const side of [-1, 1]) {
      const lat = side * (0.95 + 1.15 * easeOut(t));
      batch.deckRotated(Cut.Crescent, x + nx * lat, z + nz * lat, 1.45, 1.15, angle + (side > 0 ? 0 : Math.PI), side > 0 ? CRYO_COL : MINT_COL, 0.88 * fade, t * 0.5, 1.35);
    }
    if (shattered) {
      batch.card(Cut.Starburst, x, 0.95, z, 1.65, 1.65, CRYO_COL, Math.max(0, 1 - t * 2.2), angle, t, 1.55);
      batch.deckRotated(Cut.Chevron, x - Math.cos(angle) * 0.65, z - Math.sin(angle) * 0.65, 1.35, 0.95, -angle, MINT_COL, fade * 0.88, t, 1.35);
    } else {
      batch.deck(Cut.Glyph, x, z, 1.25, CRYO_COL, 0.88 * fade, t * 0.8, 1.3);
    }
    if (spawn3D) {
      const perSide = low ? 1 : shattered ? 4 : 3;
      for (const side of [-1, 1]) {
        spawnShardSpray(pool, x + nx * side * 0.45, 0.72, z + nz * side * 0.45, perSide, angle + side * Math.PI * 0.5, 0.75, 5, 9, {
          kind: 'crystal',
          scale: 0.2,
          vy: 1.7,
          gravity: -12,
          color: BOON_PALETTE.cryo.primary,
          rimColor: BOON_PALETTE.logistics.primary,
          hdr: 2.9,
          seed: seed + side,
        });
      }
      fb.flash(x, 0.9, z, BOON_PALETTE.logistics.light, 15, 5.0, 0.2, 3);
      if (shattered) fb.shock(x, z, 2.8, -0.48, 0.3, false);
    }
    return true;
  }

  // --- 29. frost-pocket (Cryo x Logistics: hexagonal mint-cyan sanctuary ring) ---
  if (id === 'frost-pocket') {
    const r = reach > 0 ? reach : 3.28;
    batch.deck(Cut.Glyph, x, z, r, MINT_COL, 0.92 * fade, t * 0.5, 1.35);
    batch.deck(Cut.Glacier, x, z, r * 0.84, CRYO_RIM, 0.45 * fade, seed, 1.2);
    const vic = b.victims ?? [];
    for (let i = 0; i < Math.min(low ? 3 : 6, vic.length); i++) {
      const vp = vic[i];
      batch.line(x, 0.65, z, vp.x, 0.65, vp.z, 0.12, MINT_COL, fade, t * 2, Cut.Beam, 1.42);
      batch.card(Cut.Starburst, vp.x, 0.82, vp.z, 0.78, 0.78, CRYO_COL, fade, seed + i, t, 1.45);
    }
    if (spawn3D) {
      const posts = low ? 3 : 6;
      for (let i = 0; i < posts; i++) {
        const a = seed + (i * TAU) / posts;
        pool.spawn({
          kind: 'crystal',
          x: x + Math.cos(a) * Math.min(3.1, r * 0.94),
          y: 0.05,
          z: z + Math.sin(a) * Math.min(3.1, r * 0.94),
          vy: 0.6,
          gravity: 0,
          scale: [0.11, 0.44, 0.11],
          endScale: 0.95,
          rotY: a,
          life: 0.56,
          color: BOON_PALETTE.cryo.core,
          rimColor: BOON_PALETTE.logistics.primary,
          cover: 0.84,
          hdr: 2.6,
          curve: 'hold',
        });
      }
      fb.flash(x, 0.8, z, BOON_PALETTE.logistics.light, 14, 5.5, 0.24, 3);
      fb.shock(x, z, r, -0.4, 0.3, false);
    }
    return true;
  }

  return false;
}

// ============================================================================
// Cryo Legendaries & Evolution Live Signatures (frost-vault halo + time-debt)
// ============================================================================

export function drawCryoLiveSignature(
  batch: BoonBatch,
  pool: BoonMeshPool | undefined,
  kind: string,
  x: number,
  z: number,
  r: number,
  left: number,
  time: number,
  low: boolean,
  calm: boolean,
): boolean {
  // --- 14. frost-vault orbiting crystal halo around marine ---
  if (kind === 'vault') {
    const shards = Math.max(1, Math.min(6, Math.round(r)));
    for (let i = 0; i < shards; i++) {
      const a = (calm ? 0 : time * 1.15) + (i * TAU) / shards;
      const sx = x + Math.cos(a) * 0.98;
      const sz = z + Math.sin(a) * 0.98;
      const sy = 1.18 + (calm ? 0 : 0.08 * Math.sin(time * 3 + i));
      pool?.pushImmediate({
        kind: 'crystal',
        x: sx,
        y: sy,
        z: sz,
        scale: [0.095, 0.36, 0.095],
        rotX: Math.sin(a) * 0.26,
        rotZ: -Math.cos(a) * 0.26,
        rotY: a,
        color: BOON_PALETTE.cryo.primary,
        rimColor: BOON_PALETTE.cryo.core,
        fresnel: 2.8,
        cover: 0.88,
        hdr: 2.4 + shards * 0.14,
      });
      if (shards >= 4 && !low) {
        batch.card(Cut.Pearl, sx, sy + 0.26, sz, 0.055, 0.055, CRYO_CORE, 0.9, 0, 0, 2.2);
      }
    }
    if (shards >= 6 && !low) {
      pool?.pushImmediate({
        kind: 'ring',
        x,
        y: 1.18,
        z,
        scale: 0.98,
        rotY: calm ? 0 : -time * 1.4,
        color: BOON_PALETTE.cryo.primary,
        rimColor: BOON_PALETTE.cryo.core,
        cover: 0.18,
        hdr: 2.2,
      });
    }
    return true;
  }

  // --- 15. time-debt Phase 2: holographic clock-glyph ring + 4 shrinking crystal pips ---
  if (kind === 'debt') {
    const prog = clamp01(1 - left / 4000);
    const urgency = left < 1200 && !calm ? 0.72 + 0.28 * Math.sin(time * 12) : 1;
    batch.deckRotated(Cut.Glyph, x, z, 1.72, 1.72, calm ? 0 : time * 1.1, CRYO_COL, 0.86 * urgency, prog, 2.3);
    batch.deck(Cut.Reticle, x, z, 1.88, CRYO_CORE, 0.9 * urgency, prog, 2.4);
    if (!low) {
      pool?.pushImmediate({
        kind: 'ring',
        x,
        y: 0.14,
        z,
        scale: 1.45,
        rotY: calm ? 0 : time * 0.9,
        color: BOON_PALETTE.cryo.primary,
        rimColor: BOON_PALETTE.cryo.core,
        cover: 0.15,
        hdr: 2.0 * urgency,
      });
    }
    for (let i = 0; i < 4; i++) {
      const frac = clamp01(left / 1000 - i);
      if (frac <= 0.02) continue;
      const a = (calm ? 0 : time * 1.6) + (i * TAU) / 4;
      pool?.pushImmediate({
        kind: 'crystal',
        x: x + Math.cos(a) * 0.65,
        y: 2.15,
        z: z + Math.sin(a) * 0.65,
        scale: [0.08 * (0.5 + 0.5 * frac), 0.26 * (0.35 + 0.65 * frac), 0.08 * (0.5 + 0.5 * frac)],
        rotY: a,
        dissolve: 1 - frac,
        color: BOON_PALETTE.cryo.core,
        rimColor: BOON_PALETTE.cryo.primary,
        cover: 0.88,
        hdr: 2.5,
      });
    }
    return true;
  }

  return false;
}

/** Phase 1 of Time Debt: fatal hit cold-snap entry ring + shards! */
export function spawnTimeDebtEntry(
  batch: BoonBatch,
  pool: BoonMeshPool | undefined,
  fb: CryoFeedbackSink | undefined,
  x: number,
  z: number,
  low: boolean,
): void {
  batch.card(Cut.Starburst, x, 1.0, z, 2.6, 2.6, CRYO_CORE, 1.0, 0, 0.05, 3.8);
  batch.deck(Cut.Glyph, x, z, 2.0, CRYO_COL, 0.95, 0.1, 2.9);
  pool?.spawn({
    kind: 'ring',
    x,
    y: 0.72,
    z,
    scale: 0.5,
    endScale: 2.4,
    life: 0.34,
    color: BOON_PALETTE.cryo.core,
    rimColor: BOON_PALETTE.cryo.rim,
    hdr: 3.4,
    cover: 0.22,
    curve: 'burst',
  });
  spawnShardSpray(pool, x, 0.9, z, low ? 3 : 8, 0, TAU, 4.5, 8.2, { scale: 0.12, life: 0.42, hdr: 3.0 });
  if (!low) {
    fb?.flash(x, 1.0, z, BOON_PALETTE.cryo.core, 26, 9.0, 0.28, 4);
    fb?.shock(x, z, 4.5, -0.95, 0.42, false);
  }
}

// ============================================================================
// Cryo Weapon Evolution Muzzles (Rime / Sleet / Hail / Prism)
// ============================================================================

export function drawCryoMuzzle(
  batch: BoonBatch,
  pool: BoonMeshPool | undefined,
  x: number,
  y: number,
  z: number,
  angle: number,
  form: Form,
  t: number,
  low: boolean,
): boolean {
  if (!isCryoEvolutionForm(form)) return false;
  const fade = 1 - t;
  const dx = Math.cos(angle);
  const dz = Math.sin(angle);

  if (form === 'Rime') {
    batch.card(Cut.Starburst, x, y, z, 0.42, 0.42, CRYO_CORE, fade, angle, t, 3.0);
    for (let i = -1; i <= 1; i++) {
      const a = angle + i * 0.14;
      batch.line(x, y, z, x + Math.cos(a) * (0.72 + t * 0.55), y, z + Math.sin(a) * (0.72 + t * 0.55), 0.055, i === 0 ? CRYO_CORE : CRYO_COL, fade, 1, Cut.Beam, 2.7);
    }
    return true;
  }
  if (form === 'Sleet') {
    batch.deckRotated(Cut.Chevron, x + dx * 0.42, z + dz * 0.42, 0.95, 0.42, -angle, CRYO_CORE, fade * 0.9, t, 2.4);
    batch.line(x, y, z, x + dx * (0.95 + t * 0.5), y, z + dz * (0.95 + t * 0.5), 0.07, CRYO_COL, fade * 0.85, 0, Cut.Strand, 2.3);
    return true;
  }
  if (form === 'Hail') {
    batch.deckRotated(Cut.Crescent, x + dx * 0.35, z + dz * 0.35, 1.15, 1.05, -angle, CRYO_COL, fade * 0.92, t * 0.5, 2.6);
    for (let i = 0; i < 5; i++) {
      const a = angle + (i - 2) * 0.24;
      batch.line(x, y, z, x + Math.cos(a) * (0.8 + t * 0.6), y, z + Math.sin(a) * (0.8 + t * 0.6), 0.065, i % 2 ? CRYO_CORE : CRYO_COL, fade, 1, Cut.Strand, 2.4);
    }
    if (t < 0.12 && !low && pool) {
      spawnShardSpray(pool, x, y, z, 4, angle, 0.95, 5.5, 8.8, { scale: 0.09, vy: 0.8, gravity: -11, life: 0.28, hdr: 2.5 });
    }
    return true;
  }
  // Prism
  batch.card(Cut.Starburst, x, y, z, 0.52, 0.52, CRYO_CORE, fade, angle, t, 3.0);
  batch.card(Cut.Glyph, x, y, z, 0.38, 0.38, CRYO_COL, fade * 0.85, angle, t, 2.6);
  return true;
}

// ============================================================================
// Cryo Legendaries, Weapon Evolutions, Ice Age & Dash Fusions (EvolutionArt strokes)
// ============================================================================

export function drawCryoStroke(
  batch: BoonBatch,
  pool: BoonMeshPool | undefined,
  fb: CryoFeedbackSink | undefined,
  s: CryoStrokeInput,
  low: boolean,
  calm: boolean,
  spawn3D: boolean,
): boolean {
  const id = s.meta?.id;
  if (!id || !isCryoSigId(id)) return false;
  const { kind, x, z, u, v, r, t, meta } = s;
  const fade = 1 - t * t;
  const dir = Math.atan2(v - z, u - x);

  // --- 14. frost-vault reload salvo ('icicle') ---
  if (id === 'frost-vault' && kind === 'icicle') {
    batch.line(x, 0.72, z, u, 0.72, v, 0.18, CRYO_CORE, fade, t * 4, Cut.Beam, 3.2);
    batch.card(Cut.Starburst, u, 0.78, v, 1.25, 1.25, CRYO_CORE, Math.max(0, 1 - t * 2.1), dir, t, 3.4);
    batch.deck(Cut.Rime, u, v, 1.0, CRYO_COL, 0.75 * fade, x + z, 1.6);
    if (spawn3D) {
      spawnIceSpear(pool, x, 0.74, z, dir, { width: 0.14, length: 0.82, speed: 16, life: 0.22, hdr: 3.2 });
      if (!low) spawnShardSpray(pool, u, 0.72, v, 4, dir, TAU, 3.5, 6.2, { scale: 0.11, life: 0.36, hdr: 2.9 });
      if (!low) {
        fb?.flash(u, 0.85, v, BOON_PALETTE.cryo.core, 14, 4.8, 0.18, 3);
        fb?.shock(u, v, 2.2, -0.42, 0.24, false);
      }
    }
    return true;
  }

  // --- 15. time-debt Phase 3: shattering-glass repayment flash ('paid') ---
  if (id === 'time-debt' && kind === 'paid') {
    batch.card(Cut.Starburst, x, 1.0, z, 2.25, 2.25, CRYO_COL, Math.max(0, 1 - t * 2.2), 0, t, 1.62);
    batch.deck(Cut.Glyph, x, z, 2.2, MINT_COL, 0.94 * fade, t * 0.7, 1.38);
    const motes = low ? 3 : 6;
    for (let i = 0; i < motes; i++) {
      const a = (i * TAU) / motes + t * 0.8;
      batch.card(Cut.Pearl, x + Math.cos(a) * (0.9 + t * 0.7), 0.55 + t * 1.35, z + Math.sin(a) * (0.9 + t * 0.7), 0.09, 0.09, i % 2 ? ROSE_COL : MINT_CORE, fade, 0, 0, 1.48);
    }
    if (spawn3D) {
      pool?.spawn({ kind: 'ring', x, y: 0.75, z, scale: 0.8, endScale: 2.6, life: 0.42, color: BOON_PALETTE.cryo.core, rimColor: BOON_PALETTE.logistics.primary, hdr: 3.3, cover: 0.22, curve: 'burst' });
      spawnShardSpray(pool, x, 0.9, z, low ? 2 : 6, 0, TAU, 5.5, 9.5, { kind: 'crystal', scale: 0.22, gravity: -12, color: BOON_PALETTE.cryo.core, rimColor: BOON_PALETTE.logistics.primary, life: 0.5, hdr: 3.2 });
      if (!low) spawnShardSpray(pool, x, 0.9, z, 12, 0.5, TAU, 6, 10, { kind: 'shard', scale: 0.12, gravity: -12, color: BOON_PALETTE.cryo.core, rimColor: BOON_PALETTE.logistics.primary, life: 0.48, hdr: 3.0 });
      if (!low) {
        fb?.flash(x, 1.0, z, BOON_PALETTE.logistics.light, 24, 8.5, 0.32, 4);
        fb?.shock(x, z, 4.2, 0.75, 0.38, false);
      }
    }
    return true;
  }

  // --- 16. weapon-rime ---
  if (id === 'weapon-rime') {
    if (kind === 'wave') {
      batch.deck(Cut.Glyph, x, z, 1.6, CRYO_COL, 0.9 * fade, t * 0.6, 2.5);
      batch.card(Cut.Starburst, x, 0.88, z, 1.25, 1.25, CRYO_CORE, Math.max(0, 1 - t * 2.2), 0, t, 3.2);
      if (spawn3D) {
        spawnCrystalCrown(pool, x, z, 0.48, low ? 2 : 4, 0.62, { width: 0.12, life: 0.38, hdr: 2.8, calm });
        if (!low) {
          fb?.flash(x, 0.85, z, BOON_PALETTE.cryo.core, 12, 4.2, 0.18, 2);
          fb?.shock(x, z, 1.8, -0.35, 0.22, false);
        }
      }
      return true;
    }
    batch.line(x, 0.72, z, u, 0.72, v, 0.13, CRYO_CORE, fade, t * 3, Cut.Beam, 2.9);
    batch.card(Cut.Starburst, u, 0.76, v, 0.65, 0.65, CRYO_CORE, fade, dir, t, 2.8);
    if (spawn3D) spawnIceSpear(pool, x, 0.74, z, dir, { width: 0.09, length: 0.52, speed: 17, life: 0.22, hdr: 2.8 });
    return true;
  }

  // --- 17. weapon-sleet ---
  if (id === 'weapon-sleet') {
    batch.line(x, 0.72, z, u, 0.72, v, 0.14, CRYO_CORE, fade, t * 3, Cut.Beam, 2.9);
    batch.card(Cut.Splinter, u, 0.74, v, 0.11, 0.28, CRYO_COL, fade, dir, 0, 2.3);
    if (spawn3D && !low) spawnIceSpear(pool, x, 0.72, z, dir, { width: 0.09, length: 0.68, speed: 18, life: 0.26, hdr: 2.8 });
    return true;
  }

  // --- 18. weapon-hail ---
  if (id === 'weapon-hail') {
    batch.deckRotated(Cut.Chevron, u, v, 0.72, 0.48, -dir, CRYO_CORE, fade * 0.9, t, 2.5);
    batch.deck(Cut.Rime, u, v, 0.75, CRYO_COL, fade * 0.6, x + z, 1.45);
    if (spawn3D) {
      spawnShardSpray(pool, u, 0.72, v, low ? 1 : 2, dir, 1.4, 4, 6, { kind: 'shard', scale: 0.12, gravity: -14, life: 0.34, hdr: 2.5 });
      if (!low) fb?.flash(u, 0.8, v, BOON_PALETTE.cryo.primary, 8, 3.2, 0.12, 2);
    }
    return true;
  }

  // --- 19. weapon-prism (Panel 05: floating 3D bipyramid ice prism refracting twin cyan laser beams!) ---
  if (id === 'weapon-prism') {
    const firstRay = (meta?.stacks ?? 1) === 1;
    // Dual refracted laser beam + secondary prism-blue chromatic edge beam
    batch.line(x, 0.92, z, u, 0.92, v, 0.2, CRYO_COL, fade, t * 4, Cut.Beam, 1.55);
    if (!low) batch.line(x, 0.98, z, u, 0.98, v, 0.09, CRYO_RIM, fade * 0.82, -t * 3, Cut.Strand, 1.35);
    batch.card(Cut.Starburst, u, 0.92, v, 0.82, 0.82, CRYO_COL, fade, dir, t, 1.5);
    if (firstRay) {
      batch.card(Cut.Starburst, x, 0.95, z, 1.15, 1.15, CRYO_COL, Math.max(0, 1 - t * 2.1), t * 2, t, 1.6);
      batch.deck(Cut.Glyph, x, z, 0.88, CRYO_RIM, 0.88 * fade, t * 0.9, 1.32);
    }
    if (spawn3D) {
      if (firstRay) {
        // Hero floating bipyramid ice prism (twin upright + inverted faceted crystals!)
        pool?.spawn({ kind: 'crystal', x, y: 0.95, z, scale: [0.22, 0.36, 0.22], rotY: 0, spinY: calm ? 0 : 4.5, life: 0.38, color: BOON_PALETTE.cryo.primary, rimColor: BOON_PALETTE.cryo.core, fresnel: 3.2, cover: 0.84, hdr: 3.4, curve: 'hold' });
        if (!low) {
          pool?.spawn({ kind: 'crystal', x, y: 0.95, z, scale: [0.22, 0.36, 0.22], rotX: Math.PI, spinY: calm ? 0 : 4.5, life: 0.38, color: BOON_PALETTE.cryo.primary, rimColor: BOON_PALETTE.cryo.core, fresnel: 3.2, cover: 0.84, hdr: 3.4, curve: 'hold' });
          fb?.flash(x, 0.95, z, BOON_PALETTE.cryo.core, 14, 5.2, 0.2, 2);
          fb?.shock(x, z, 2.2, -0.38, 0.26, false);
        }
      }
      if (!low) spawnIceSpear(pool, x, 0.92, z, dir, { width: 0.08, length: 0.44, speed: 18, life: 0.26, hdr: 3.0 });
    }
    return true;
  }

  // --- 20. Ice Age (Tier 3 wave & Tier 5 shattering second wave!) ---
  if (id === 'ice-age') {
    const shatter = kind === 'fracture';
    const d = r * (shatter ? 0.48 + 0.52 * easeOut(t) : easeOut(Math.min(1, t * 1.4)));
    batch.deck(Cut.Glacier, x, z, d, shatter ? CRYO_COL : CRYO_RIM, (shatter ? 0.92 : 0.84) * fade, t * 0.5, shatter ? 1.42 : 1.25);
    batch.deck(Cut.Shock, x, z, d * 1.04, CRYO_COL, 0.82 * fade, t, shatter ? 1.55 : 1.35);
    if (shatter) {
      batch.deck(Cut.Rime, x, z, r, CRYO_RIM, 0.84 * fade, x + z, 1.22);
      batch.card(Cut.Starburst, x, 1.05, z, 2.3, 2.3, CRYO_COL, Math.max(0, 1 - t * 2.2), 0, t, 1.7);
      for (let i = 0; i < (low ? 6 : 12); i++) {
        const a = (i * TAU) / (low ? 6 : 12);
        batch.line(x + Math.cos(a) * d * 0.2, 0.35, z + Math.sin(a) * d * 0.2, x + Math.cos(a) * r, 0.25, z + Math.sin(a) * r, 0.11, CRYO_COL, fade, 0, Cut.Beam, 1.45);
      }
      if (spawn3D) {
        pool?.spawn({ kind: 'ring', x, y: 0.55, z, scale: 0.8, endScale: Math.min(6.0, r), life: 0.42, color: BOON_PALETTE.cryo.core, rimColor: BOON_PALETTE.cryo.primary, hdr: 3.2, cover: 0.2, curve: 'burst' });
        spawnShardSpray(pool, x, 0.72, z, low ? 5 : 14, 0, TAU, 6, 10, { kind: 'crystal', scale: 0.32, gravity: -13, color: BOON_PALETTE.cryo.core, rimColor: BOON_PALETTE.cryo.primary, life: 0.56, hdr: 3.5, cover: 0.94 });
        if (!low) spawnShardSpray(pool, x, 0.85, z, 16, 0.4, TAU, 6.5, 11.5, { kind: 'shard', scale: 0.13, gravity: -13, life: 0.56, hdr: 3.2 });
        if (!low) {
          fb?.flash(x, 1.1, z, BOON_PALETTE.cryo.core, 26, 9.5, 0.36, 4);
          fb?.shock(x, z, r, -0.92, 0.48, false);
        }
      }
      return true;
    }
    // Tier 3 frost front teeth
    const teeth = low ? 4 : 8;
    for (let i = 0; i < teeth; i++) {
      const a = (i * TAU) / teeth;
      batch.deckRotated(Cut.Chevron, x + Math.cos(a) * d, z + Math.sin(a) * d, 0.92, 0.72, -a, CRYO_CORE, fade * 0.9, t, 2.7);
    }
    if (spawn3D) {
      spawnCrystalCrown(pool, x, z, r * 0.78, low ? 4 : 8, 0.68, { width: 0.15, life: 0.54, hdr: 2.6, calm });
      if (!low) {
        fb?.flash(x, 0.9, z, BOON_PALETTE.cryo.light, 15, r + 1.5, 0.26, 3);
        fb?.shock(x, z, r, -0.55, 0.4, false);
      }
    }
    return true;
  }

  // --- 30. arc-cryo — Static Ice (Synergy Panel Top-Right!) ---
  if (id === 'arc-cryo') {
    const segs = low ? 4 : 6;
    const len = Math.hypot(u - x, v - z) || 1;
    const nx = -(v - z) / len;
    const nz = (u - x) / len;
    let px = x;
    let pz = z;
    for (let i = 1; i <= segs; i++) {
      const k = i / segs;
      const off = i === segs ? 0 : Math.sin(i * 11.7 + x + (calm ? 0 : t * 8)) * Math.min(0.32, len * 0.09);
      const qx = x + (u - x) * k + nx * off;
      const qz = z + (v - z) * k + nz * off;
      batch.line(px, 0.8, pz, qx, 0.8, qz, 0.19, ARC_COL, fade, -off, Cut.Discharge, 1.65);
      px = qx;
      pz = qz;
    }
    batch.line(x, 0.78, z, u, 0.78, v, 0.08, CRYO_COL, fade * 0.92, t * 3, Cut.Beam, 1.45);
    batch.deck(Cut.Rime, u, v, 1.55, CRYO_COL, 0.92 * fade, u + v, 1.28);
    batch.card(Cut.Starburst, u, 0.88, v, 1.25, 1.25, ARC_COL, Math.max(0, 1 - t * 2.0), dir, t, 1.65);
    if (spawn3D) {
      spawnCrystalCrown(pool, u, v, 0.38, low ? 1 : 3, 1.02, {
        color: CRYO_BODY_HEX,
        rimColor: BOON_PALETTE.arc.primary,
        fresnel: 2.8,
        life: 0.44,
        width: 0.2,
        hdr: 2.4,
        cover: 0.92,
        seed: u + v,
        calm,
      });
      if (!low) {
        fb?.flash((x + u) * 0.5, 0.9, (z + v) * 0.5, BOON_PALETTE.arc.light, 17, 5.5, 0.2, 3);
        fb?.shock(u, v, 2.4, -0.45, 0.28, false);
      }
    }
    return true;
  }

  // --- 31. breacher-cryo — Ice Hammer ---
  if (id === 'breacher-cryo') {
    if (kind === 'drive') {
      batch.deckRotated(Cut.Chevron, u, v, 1.1, 0.82, -dir, BREACHER_COL, fade * 0.92, t, 2.9);
      batch.line(x, 0.76, z, u, 0.76, v, 0.16, CRYO_CORE, fade, t * 3, Cut.Beam, 2.8);
      return true;
    }
    const rNow = r > 0 ? r : 4.06;
    batch.deckRotated(Cut.Chevron, x, z, rNow * 0.92, rNow * 0.82, 0, BREACHER_COL, 0.92 * fade, t, 3.2);
    batch.deck(Cut.Glacier, x, z, rNow, CRYO_COL, 0.85 * fade, x + z, 2.4);
    batch.deck(Cut.Fault, x, z, rNow * 0.94, BREACHER_COL, 0.76 * fade, x, 2.1);
    batch.card(Cut.Starburst, x, 0.95, z, 2.0, 2.0, CRYO_CORE, Math.max(0, 1 - t * 2.2), 0, t, 3.6);
    if (spawn3D) {
      pool?.spawn({ kind: 'cone', x, y: 0.75, z, scale: [1.4, 1.8, 1.4], endScale: 1.5, life: 0.28, color: BOON_PALETTE.breacher.primary, rimColor: BOON_PALETTE.cryo.core, cover: 0.25, hdr: 3.0, curve: 'snap' });
      spawnShardSpray(pool, x, 0.72, z, low ? 3 : 8, 0, TAU, 6, 10, { kind: 'crystal', scale: 0.24, gravity: -14, life: 0.5, hdr: 2.9 });
      if (!low) {
        spawnShardSpray(pool, x, 0.72, z, 8, 0.4, TAU, 6.5, 11, { kind: 'shard', scale: 0.14, color: BOON_PALETTE.breacher.primary, rimColor: BOON_PALETTE.cryo.core, gravity: -14, life: 0.5, hdr: 2.8 });
        fb?.flash(x, 0.95, z, BOON_PALETTE.breacher.light, 20, 6.8, 0.26, 3);
        fb?.shock(x, z, rNow, -0.72, 0.4, false);
      }
    }
    return true;
  }

  // --- 32. cryo-pyro — Steam Engine (chill first -> delayed scald steam!) ---
  if (id === 'cryo-pyro') {
    const rNow = r > 0 ? r : 4.62;
    if (kind === 'wave' || (meta?.level ?? 1) === 1) {
      // Phase 1: Chilling compression wave + shrinking golden-white boil telegraph ring!
      batch.deck(Cut.Glacier, x, z, rNow, CRYO_COL, 0.86 * fade, x + z, 2.5);
      const shrink = rNow * (0.97 - 0.65 * t);
      batch.deck(Cut.Reticle, x, z, shrink, PYRO_CORE, 0.9 * fade, t, 2.8);
      batch.card(Cut.Plume, x, 0.42, z, 0.95, 0.65, CRYO_CORE, fade * 0.55, 0, t, 1.8);
      if (spawn3D) {
        spawnCrystalCrown(pool, x, z, rNow * 0.75, low ? 2 : 4, 0.48, { width: 0.12, life: 0.36, hdr: 2.5, calm });
        if (!low) fb?.flash(x, 0.8, z, BOON_PALETTE.cryo.light, 12, 5.5, 0.2, 3);
      }
      return true;
    }
    // Phase 2: Pressurized superheated steam scald! (3-band Hades II steam + solar gold)
    batch.card(Cut.Starburst, x, 1.0, z, 1.75, 1.75, PYRO_COL, Math.max(0, 1 - t * 2.2), 0, t, 1.48);
    const jets = low ? 3 : 6;
    for (let i = 0; i < jets; i++) {
      const a = (i * TAU) / jets;
      const d = rNow * (0.35 + 0.55 * easeOut(t));
      batch.deckRotated(Cut.Chevron, x + Math.cos(a) * d, z + Math.sin(a) * d, 1.28, 0.88, -a, i % 2 ? PYRO_COL : CRYO_COL, fade * 0.92, t, 1.38);
    }
    const clouds = low ? 4 : 8;
    for (let i = 0; i < clouds; i++) {
      const a = (i * TAU) / clouds + 0.25;
      const d = rNow * (0.38 + 0.5 * easeOut(t));
      const sz = 0.62 + t * 0.82;
      batch.card(Cut.Plume, x + Math.cos(a) * d, 0.55 + t * 0.62, z + Math.sin(a) * d, sz, sz, i % 2 ? CRYO_CORE : PYRO_COL, fade * 0.9, a, t * 2 + i, 1.2);
    }
    if (spawn3D) {
      pool?.spawn({ kind: 'ring', x, y: 0.65, z, scale: 0.6, endScale: rNow, life: 0.36, color: BOON_PALETTE.cryo.core, rimColor: BOON_PALETTE.pyro.primary, hdr: 2.8, cover: 0.22, curve: 'burst' });
      if (!low) {
        spawnShardSpray(pool, x, 0.78, z, 6, 0, TAU, 5, 9, { scale: 0.11, color: BOON_PALETTE.pyro.core, rimColor: BOON_PALETTE.pyro.primary, life: 0.44, hdr: 2.9 });
        fb?.flash(x, 1.0, z, BOON_PALETTE.pyro.light, 20, 7.0, 0.28, 3);
        fb?.shock(x, z, rNow, 0.78, 0.44, true);
      }
    }
    return true;
  }

  return false;
}
