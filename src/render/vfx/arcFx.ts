import * as T from 'three';
import type { BoonVisualMeta } from '../../game/roguelike/boonMeta';
import type { Form } from '../../game/roguelike/evolutions';
import { statValue } from '../../game/roguelike/boonStats';
import { authoredVariation as noise } from '../abilities/GraphicLanguage';
import { UNIT } from '../abilities/types';
import { BoonBatch, Cut } from './BoonBatch';
import { BOON_PALETTE } from './BoonPalette';
import { Cadence, type EscalationProfile } from './BoonEscalation';
import type { BoonMeshPool, BoonMeshCurve } from './BoonMeshPool';
import { spawnArcHeroBurst, spawnArcHeroLink, type HeroCelSink } from './heroCelFx';
import {
  spawnArcCelBolt,
  spawnArcCelBurst,
  spawnArcCelStrike,
  spawnOrdnanceCelRail,
} from './divisionCelFx';
import { ShellMode } from './VolumetricVfxShaders';

const TAU = Math.PI * 2;
const clamp01 = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t);
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const returnLength = statValue('return-stroke', 'length', 1) / UNIT;

// ============================================================================
// Canonical Arc Division HDR Ramp (AgX-calibrated, zero per-frame allocations)
// Ion-white core (#f2ecff) -> plasma cyan sheath (#4ee6ff/#80eaff)
// -> electric violet corona (#8a5cff/#b480ff) -> deep ultraviolet shadow (#271947)
// ============================================================================
export const ARC_CORE = new T.Color(0xf2ecff);
export const ARC_CYAN = new T.Color(0x4ee6ff);
export const ARC_CYAN_BRIGHT = new T.Color(0x80eaff);
export const ARC_VIOLET = new T.Color(0x8a5cff);
export const ARC_VIOLET_BRIGHT = new T.Color(0xb480ff);
export const ARC_DEEP = new T.Color(0x271947);
const ORD_TUNGSTEN = new T.Color(0xf5be54);
const ORD_CORE = new T.Color(0xfff2d6);
const LOG_EMERALD = new T.Color(0x32f0ba);
const LOG_CORE = new T.Color(0xe6fff8);

const ARC_CORE_HEX = 0xf2ecff;
const ARC_CYAN_HEX = 0x4ee6ff;
const ARC_CYAN_BRIGHT_HEX = 0x80eaff;
const ARC_VIOLET_HEX = 0x8a5cff;
const ARC_VIOLET_BRIGHT_HEX = 0xb480ff;
const ARC_SHELL_VIOLET_HEX = 0x6c30ff; // Deep saturated electric violet for VolumetricShellShader
const ARC_SHELL_CYAN_HEX = 0x1cb8ff; // Deep saturated plasma cyan for VolumetricShellShader
const ARC_INSULATOR_BASE_HEX = 0x222c3c; // Machined ceramic-steel housing
const ARC_CORE_DARK_HEX = 0x2a2288; // Luminous deep sapphire-violet plasma orb crust (zero black soccer-ball contrast)
const ARC_LIGHT_HEX = BOON_PALETTE.arc.light;
const ORD_TUNGSTEN_HEX = 0xf5be54;
const ORD_CORE_HEX = 0xfff2d6;
const LOG_EMERALD_HEX = 0x32f0ba;
const LOG_MINT_LIGHT = 0x52ffd0;

const ARC_BURST_IDS = new Set([
  'arc-filament',
  'ball-lightning',
  'aftershock',
  'crossfire',
  'storm-network',
  'ground-fault',
  'short-circuit',
  'jumper-cable',
  'return-stroke',
  'shock-chain',
  'overclock',
]);

const ARC_PROTOCOL_IDS = new Set([
  'storm-network',
  'ground-fault',
  'short-circuit',
  'jumper-cable',
  'return-stroke',
]);

const ARC_SIG_IDS = new Set([
  'weapon-circuit',
  'weapon-fork',
  'weapon-halo',
  'hive-mind',
  'hive-mind-recruit',
  'mirror-self',
  'thunderhead',
  'ghost-gun',
  'arc-breacher',
]);

export function isArcBurstId(id?: string): boolean {
  return !!id && ARC_BURST_IDS.has(id);
}
export function isArcProtocolId(id?: string): boolean {
  return !!id && ARC_PROTOCOL_IDS.has(id);
}
export function isArcSigId(id?: string): boolean {
  return !!id && ARC_SIG_IDS.has(id);
}
export function isArcEvolutionForm(form: Form): boolean {
  return form === 'Circuit' || form === 'Fork' || form === 'Halo';
}

export interface ArcFeedbackSink {
  flash(x: number, y: number, z: number, color: number, intensity: number, radius: number, duration: number, priority: number): void;
  shock(x: number, z: number, radius: number, strength: number, duration: number, heat?: boolean): void;
}

export interface ArcDrawContext {
  batch: BoonBatch;
  meshPool?: BoonMeshPool;
  cel?: HeroCelSink;
  feedback: ArcFeedbackSink;
  time: number;
  low: boolean;
  calm: boolean;
  spawn3D: boolean;
}

export interface ArcBurstInput {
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
  impact?: boolean;
  kind?: string;
  meta?: BoonVisualMeta;
  protocol?: string;
}

export interface ArcStrokeInput {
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

// Per-item cooldown/edge guards (zero allocations)
let lastThunderSpark = -1;

// ============================================================================
// Core Analytical Arc Geometry Helpers (Panels 01–06 Grammar)
// ============================================================================

/** Draw a crisp jagged angular lightning bolt with optional sheath & whisker forks. */
export function drawJaggedBolt(
  ctx: ArcDrawContext,
  x: number,
  y0: number,
  z: number,
  u: number,
  y1: number,
  v: number,
  opts: {
    width?: number;
    segments?: number;
    amp?: number;
    forks?: number;
    seed?: number;
    fade?: number;
    hdr?: number;
    color?: T.Color;
    sheath?: T.Color;
    whisker?: T.Color;
    withCoreBeam?: boolean;
    verticalBias?: number;
  } = {},
): void {
  const q = ctx.batch;
  const dx = u - x;
  const dy = y1 - y0;
  const dz = v - z;
  const horiz = Math.hypot(dx, dz);
  const len = Math.hypot(horiz, dy);
  if (len < 0.02 || q.full) return;

  const invH = horiz > 0.001 ? 1 / horiz : 0;
  const nx = horiz > 0.001 ? -dz * invH : 1;
  const nz = horiz > 0.001 ? dx * invH : 0;
  const segs = opts.segments ?? (ctx.low ? 5 : Math.min(13, Math.max(5, Math.ceil(len * 2.2) + 2)));
  const amp = (opts.amp ?? Math.min(0.44, len * 0.14)) * (ctx.calm ? 0.45 : 1);
  const width = opts.width ?? 0.2;
  const fade = opts.fade ?? 1;
  const hdr = opts.hdr ?? 1.8;
  const seed = opts.seed ?? (x * 3.1 + z * 5.7);
  const color = opts.color ?? ARC_VIOLET;
  const sheath = opts.sheath ?? ARC_CYAN;
  const whiskerCol = opts.whisker ?? ARC_VIOLET_BRIGHT;
  const forks = ctx.low ? Math.min(1, opts.forks ?? 0) : (opts.forks ?? 2);
  const vBias = opts.verticalBias ?? 0.24;

  // Deterministic jitter phase: frozen under calm/reduced-motion for zero flicker.
  const flicker = ctx.calm ? 0 : Math.floor(ctx.time * 18) * 0.37;

  let ax = x, ay = y0, az = z;
  for (let i = 1; i <= segs; i++) {
    const k = i === segs ? 1 : i / segs;
    const envelope = Math.sin(Math.PI * k);
    const r0 = noise(seed + flicker, i) * 2 - 1;
    const r1 = noise(seed + 13.7 + flicker, i) * 2 - 1;
    // Abrupt sharp directional bends characteristic of Lookdev Arc
    const sharp = Math.sign(r0) * Math.pow(Math.abs(r0), 0.72);
    const shift = i === segs ? 0 : sharp * amp * (0.45 + 0.55 * envelope);
    const lift = i === segs ? 0 : r1 * amp * vBias * envelope + envelope * amp * 0.22;

    const bx = x + dx * k + nx * shift;
    const by = y0 + dy * k + lift;
    const bz = z + dz * k + nz * shift;

    const segWidth = width * (0.76 + 0.28 * envelope);
    // Main layered Discharge (GPU shader renders ion-white core + blue/cyan sheath + violet corona)
    q.line(ax, ay, az, bx, by, bz, segWidth, color, fade, -0.28 * sharp, Cut.Discharge, hdr);
    if (opts.withCoreBeam && !ctx.low) {
      q.line(ax, ay, az, bx, by, bz, segWidth * 0.34, ARC_CORE, fade * 0.92, 0, Cut.Beam, hdr * 1.18);
      q.line(ax, ay, az, bx, by, bz, segWidth * 0.68, sheath, fade * 0.48, 0, Cut.Strand, hdr * 0.95);
    }

    // Crisp asymmetric electric-violet whisker branch forks
    if (forks > 0 && i < segs && i % Math.max(2, Math.floor(segs / Math.max(1, forks))) === 1 && !q.full) {
      const side = (i % 2 === 0 ? 1 : -1) * (r0 >= 0 ? 1 : -1);
      const reach = Math.max(0.32, amp * (1.25 + Math.abs(r1) * 0.85));
      const fx = bx + nx * side * reach + (dx / len) * reach * 0.42;
      const fy = by + (r1 * 0.35 + 0.08) * reach;
      const fz = bz + nz * side * reach + (dz / len) * reach * 0.42;
      q.line(bx, by, bz, fx, fy, fz, width * 0.38, whiskerCol, fade * 0.78, side * 0.45, Cut.Discharge, hdr * 0.85);
      if (!ctx.low) {
        const tx = fx + nx * side * reach * 0.45 + (dx / len) * reach * 0.38;
        const tz = fz + nz * side * reach * 0.45 + (dz / len) * reach * 0.38;
        q.line(fx, fy, fz, tx, fy - 0.08, tz, width * 0.22, sheath, fade * 0.52, -side * 0.35, Cut.Discharge, hdr * 0.92);
      }
    }
    ax = bx; ay = by; az = bz;
  }
}

/** Spawn flying electric plasma shards from BoonMeshPool (disabled automatically on Low). */
export function spawnArcShards(
  pool: BoonMeshPool | undefined,
  x: number,
  y: number,
  z: number,
  count: number,
  seed: number,
  opts: {
    spread?: number;
    vyMin?: number;
    vyMax?: number;
    scale?: number;
    life?: number;
    gravity?: number;
    color?: number;
    rimColor?: number;
    hdr?: number;
    cover?: number;
    angleCenter?: number;
    halfArc?: number;
    altColor?: number;
    altRim?: number;
    curve?: BoonMeshCurve;
  } = {},
): void {
  if (!pool || count <= 0) return;
  const spread = opts.spread ?? 4.0;
  const vyMin = opts.vyMin ?? 1.8;
  const vyMax = opts.vyMax ?? 4.6;
  const scale = opts.scale ?? 0.16;
  const life = opts.life ?? 0.36;
  const gravity = opts.gravity ?? -11;
  const color = opts.color ?? ARC_CYAN_HEX;
  const rimColor = opts.rimColor ?? ARC_CORE_HEX;
  const hdr = opts.hdr ?? 3.1;
  const cover = opts.cover ?? 0.82;
  const curve = opts.curve ?? 'burst';

  for (let i = 0; i < count; i++) {
    const k = noise(seed, i);
    const a = opts.angleCenter !== undefined
      ? opts.angleCenter + ((i / Math.max(1, count - 1)) * 2 - 1) * (opts.halfArc ?? 1.2) + (k - 0.5) * 0.25
      : seed + i * 2.39996 + (k - 0.5) * 0.3;
    const spd = spread * (0.48 + 0.72 * k);
    const useAlt = opts.altColor !== undefined && i % 2 === 1;
    pool.spawn({
      kind: 'vfx_ice_shard',
      x: x + Math.cos(a) * 0.18,
      y: y + k * 0.18,
      z: z + Math.sin(a) * 0.18,
      vx: Math.cos(a) * spd,
      vy: vyMin + (vyMax - vyMin) * noise(seed + 4.3, i),
      vz: Math.sin(a) * spd,
      gravity,
      scale: [scale * 0.78, scale * (1.35 + k * 0.7), scale * 0.78],
      endScale: 0.22,
      spinX: 6.5 + k * 4.5,
      spinY: 4.5 + k * 3.5,
      rotX: 0,
      rotY: -a,
      rotZ: -Math.PI * 0.5,
      life: life * (0.78 + 0.36 * k),
      color: useAlt ? 0x4b24b8 : 0x1b4fb0,
      rimColor: useAlt ? (opts.altRim ?? rimColor) : rimColor,
      roughness: 0.16,
      metallic: 0.35,
      subsurface: 0.82,
      emissiveCore: 1.45,
      fresnel: 2.2,
      rimStrength: 1.05,
      hdr: Math.min(2.45, hdr),
      curve,
    });
  }
}

// ============================================================================
// Persistent Sites & Anchors (Groups C, D, G, H)
// ============================================================================

/** Persistent crackling Lightning Rod Anchor Crown on live rodId enemy (Fixes B9). */
export function drawRodAnchor(
  ctx: ArcDrawContext,
  x: number,
  z: number,
  height: number,
): void {
  const q = ctx.batch;
  const phase = ctx.time * 4.2;
  const pulse = ctx.calm ? 0.85 : 0.78 + 0.22 * Math.sin(phase * 2.1);

  // Deck grounded hex conductor seal + deep ultraviolet contrast pool
  q.deck(Cut.Glow, x, z, 0.86, ARC_DEEP, 0.55, 0, 0.85);
  q.deck(Cut.Glyph, x, z, 0.62, ARC_VIOLET, 0.78 * pulse, ctx.calm ? 0 : phase * 0.18, 1.45);

  // Overhead voltage crown node (sculpted ceramic-steel insulator + steady orbiting torus, zero frame-rate blink)
  const topY = Math.max(1.35, height + 0.34);
  q.card(Cut.Glow, x, topY, z, 0.26 * pulse, 0.26 * pulse, ARC_CORE, 0.88, 0, 0, 1.95);
  q.card(Cut.Glow, x, topY, z, 0.62, 0.62, ARC_CYAN, 0.48 * pulse, 0, 0, 1.4);

  // 2 crackling vertical grounding needles hugging shoulders
  const n = ctx.low ? 1 : 2;
  for (let i = 0; i < n; i++) {
    const a = phase * 0.9 + i * Math.PI;
    const sx = x + Math.cos(a) * 0.34;
    const sz = z + Math.sin(a) * 0.34;
    q.line(sx, 0.22, sz, x + Math.cos(a) * 0.14, topY, z + Math.sin(a) * 0.14, 0.058, ARC_CYAN, 0.78 * pulse, 0.3 * (i ? 1 : -1), Cut.Discharge, 1.65);
  }
  if (!ctx.low && ctx.meshPool) {
    ctx.meshPool.pushImmediate({
      kind: 'vfx_arc_insulator',
      x,
      y: topY - 0.28,
      z,
      scale: [0.28, 0.62, 0.28],
      rotY: ctx.calm ? 0 : phase * 0.6,
      color: ARC_INSULATOR_BASE_HEX,
      rimColor: ARC_CYAN_BRIGHT_HEX,
      roughness: 0.28,
      metallic: 0.72,
      subsurface: 0.22,
      emissiveCore: 2.3,
      fresnel: 2.1,
      rimStrength: 1.2,
      scrollSpeed: 0.6,
      hdr: 2.35,
    });
    ctx.meshPool.pushImmediate({
      kind: 'vfx_shock_torus',
      x,
      y: topY - 0.1,
      z,
      scale: [0.46, 0.32, 0.46],
      rotX: 0.3,
      rotY: ctx.calm ? 0 : phase,
      color: ARC_SHELL_CYAN_HEX,
      rimColor: ARC_VIOLET_BRIGHT_HEX,
      mode: ShellMode.Arc,
      fresnel: 1.9,
      cover: 0.56,
      hdr: 2.1,
    });
  }
}

/** Persistent Arc site dispatcher (Ball Lightning Panel 02, Aftershock A/B, Crossfire Primer). */
export function drawArcSite(
  ctx: ArcDrawContext,
  kind: 'mine' | 'orb' | 'primer',
  x: number,
  z: number,
  r: number,
  ms: number,
  arming: number,
  meta?: { form?: 'a' | 'b'; angle?: number },
): void {
  const q = ctx.batch;
  const seed = x * 3.1 + z * 2.7;
  const phase = ctx.time * 3.4 + seed;
  const fade = Math.min(1, ms / 230);
  const form = meta?.form;

  if (kind === 'orb') {
    // Panel 02: 3D Hollow Plasma Sphere + Tilted Dielectric Orbital Ring + 2 Opposite Beads
    const dashRelay = form === 'b';
    const h = 0.88 + (ctx.calm ? 0 : 0.06 * Math.sin(phase));
    const sphereScale = dashRelay ? 0.56 : 0.44;
    const ringScale = dashRelay ? 0.88 : 0.72;
    const rotX = 0.54 + (ctx.calm ? 0 : Math.sin(phase * 0.4) * 0.08);
    const rotZ = -0.34;
    const rotY = ctx.calm ? 0.6 : ctx.time * 3.2 + seed;

    // Deep ultraviolet grounded contact shadow + deck glow (Panel 02 contrast!)
    q.deck(Cut.Glow, x, z, 1.38 * (dashRelay ? 1.2 : 1), ARC_DEEP, 0.72 * fade, 0, 0.7);
    q.deck(Cut.Corona, x, z, ringScale * 1.15, dashRelay ? ARC_VIOLET : ARC_CYAN, 0.38 * fade, ctx.calm ? 0 : phase * 0.25, 1.35);

    // Form A (Shot Relay) vs Form B (Dash Relay) distinct trigger telegraphs on deck
    const relayR = r > 0.2 ? r : (dashRelay ? 2.66 : 1.59);
    if (form === 'a') {
      // Crisp tight cyan sniper reticle inviting player to shoot through the orb!
      q.deck(Cut.Reticle, x, z, relayR, ARC_CYAN_BRIGHT, 0.72 * fade, ctx.calm ? 0 : phase * 0.08, 1.45);
    } else if (form === 'b') {
      // Wide pulsing violet dash-gate corona + twin directional chevrons
      q.deck(Cut.Glyph, x, z, relayR, ARC_VIOLET_BRIGHT, 0.62 * fade, ctx.calm ? 0 : phase * 0.14, 1.45);
      if (!ctx.low) {
        const ca = ctx.calm ? 0 : ctx.time * 0.9;
        for (let s = 0; s < 2; s++) {
          const a = ca + s * Math.PI;
          q.deckRotated(Cut.Chevron, x + Math.cos(a) * relayR * 0.78, z + Math.sin(a) * relayR * 0.78, 0.42, 0.42, -a, ARC_VIOLET_BRIGHT, 0.65 * fade, 0, 1.6);
        }
      }
    }

    // Sculpted sapphire-violet plasma core + whisper-thin Fresnel containment rim + tilted shock torus
    if (ctx.meshPool) {
      ctx.meshPool.pushImmediate({
        kind: 'vfx_molten_core',
        x,
        y: h,
        z,
        scale: sphereScale * 0.92,
        rotX: ctx.calm ? 0.2 : phase * 0.4,
        rotY: ctx.calm ? 0.4 : phase * 0.72,
        color: dashRelay ? ARC_CORE_DARK_HEX : 0x165aa8,
        rimColor: dashRelay ? ARC_CYAN_BRIGHT_HEX : ARC_CORE_HEX,
        roughness: 0.14,
        metallic: 0.12,
        subsurface: 0.92,
        emissiveCore: 1.45,
        fresnel: 2.2,
        rimStrength: 1.15,
        scrollSpeed: 0.65,
        hdr: 2.35,
      });
      ctx.meshPool.pushImmediate({
        kind: 'vfx_blast_dome',
        x,
        y: h - sphereScale * 0.52,
        z,
        scale: [sphereScale * 1.42, sphereScale * 1.42, sphereScale * 1.42],
        rotY: ctx.calm ? 0 : -phase * 0.45,
        color: dashRelay ? ARC_SHELL_VIOLET_HEX : ARC_SHELL_CYAN_HEX,
        rimColor: dashRelay ? ARC_CYAN_BRIGHT_HEX : ARC_VIOLET_BRIGHT_HEX,
        mode: ShellMode.Arc,
        scrollU: 0.45,
        scrollV: 2.4,
        noiseScale: 2.0,
        dispAmp: 0.03,
        hdr: 2.1,
        cover: 0.26,
        fresnel: 3.1,
      });
      ctx.meshPool.pushImmediate({
        kind: 'vfx_shock_torus',
        x,
        y: h,
        z,
        scale: [ringScale, 0.85, ringScale],
        rotX,
        rotY,
        rotZ,
        color: dashRelay ? ARC_SHELL_VIOLET_HEX : ARC_SHELL_CYAN_HEX,
        rimColor: dashRelay ? ARC_CYAN_BRIGHT_HEX : ARC_VIOLET_BRIGHT_HEX,
        mode: ShellMode.Arc,
        scrollU: 0.55,
        scrollV: 2.4,
        noiseScale: 2.0,
        dispAmp: 0.03,
        hdr: 2.15,
        cover: 0.58,
        fresnel: 1.9,
      });
    }

    // 2 bright ion-white orbital bead nodes riding the tilted ring perimeter
    const cosY = Math.cos(rotY), sinY = Math.sin(rotY);
    const cosX = Math.cos(rotX), sinX = Math.sin(rotX);
    const cosZ = Math.cos(rotZ), sinZ = Math.sin(rotZ);
    for (let b = 0; b < 2; b++) {
      const a = b * Math.PI + (ctx.calm ? 0.4 : ctx.time * 2.8);
      const lx = Math.cos(a) * ringScale;
      const lz = Math.sin(a) * ringScale;
      // Rotate Y -> X -> Z roughly matching Euler ring tilt
      const x1 = lx * cosY + lz * sinY;
      const z1 = -lx * sinY + lz * cosY;
      const y2 = -z1 * sinX;
      const z2 = z1 * cosX;
      const bx = x + x1 * cosZ - y2 * sinZ;
      const by = h + x1 * sinZ + y2 * cosZ;
      const bz = z + z2;
      q.card(Cut.Glow, bx, by, bz, 0.2, 0.2, ARC_CORE, 0.94 * fade, 0, 0, 2.1);
    }

    // Internal crackling plasma filaments inside the hollow sphere
    const internalArcs = ctx.low ? 2 : 3;
    for (let i = 0; i < internalArcs; i++) {
      const a = i * 2.094 + (ctx.calm ? 0 : ctx.time * 3.8);
      const rIn = sphereScale * 0.85;
      q.line(
        x + Math.cos(a) * rIn, h + Math.sin(a * 1.7) * 0.16, z + Math.sin(a) * rIn,
        x - Math.cos(a + 0.6) * rIn, h - Math.sin(a * 1.3) * 0.18, z - Math.sin(a + 0.6) * rIn,
        0.068, ARC_CYAN_BRIGHT, 0.92 * fade, 0.35 * Math.sin(a + phase), Cut.Discharge, 2.1,
      );
    }
    q.card(Cut.Glow, x, h, z, 0.24, 0.24, ARC_CORE, 0.88 * fade, 0, 0, 2.0);
    return;
  }

  if (kind === 'mine') {
    const active = arming <= 0;
    const isGate = form === 'b';
    const armTotal = isGate ? 550 : 250;
    const armProg = active ? 1 : clamp01(1 - arming / armTotal);
    const angle = meta?.angle ?? 0;

    if (isGate) {
      // Form B: Gate Mine — Twin 3D Pylon Posts + Taut Violet-White Arc Tripwire perpendicular to dash!
      const perpX = -Math.sin(angle);
      const perpZ = Math.cos(angle);
      const halfSpan = 1.15;
      const p1x = x + perpX * halfSpan, p1z = z + perpZ * halfSpan;
      const p2x = x - perpX * halfSpan, p2z = z - perpZ * halfSpan;
      const postH = 0.25 + 0.42 * armProg;

      // Deck trigger boundary + ultraviolet contrast
      q.deck(Cut.Glow, x, z, r * 0.9, ARC_DEEP, 0.5 * fade, 0, 0.7);
      q.deck(active ? Cut.Glyph : Cut.Reticle, x, z, r, active ? ARC_VIOLET : ARC_CYAN, (active ? 0.68 : 0.48) * fade, active ? (ctx.calm ? 0 : phase * 0.12) : armProg, active ? 1.45 : 1.25);

      if (ctx.meshPool) {
        for (const [px, pz] of [[p1x, p1z], [p2x, p2z]] as const) {
          ctx.meshPool.pushImmediate({
            kind: 'vfx_arc_insulator',
            x: px,
            y: 0.04,
            z: pz,
            scale: [0.36, postH * 1.18, 0.36],
            rotY: angle,
            color: ARC_INSULATOR_BASE_HEX,
            rimColor: active ? ARC_VIOLET_BRIGHT_HEX : ARC_CYAN_BRIGHT_HEX,
            roughness: 0.32,
            metallic: 0.74,
            subsurface: 0.12,
            emissiveCore: active ? 2.0 : 1.3,
            fresnel: 2.1,
            rimStrength: 1.1,
            scrollSpeed: 0.55,
            hdr: active ? 2.3 : 1.9,
          });
        }
      }
      // Taut humming arc tripwire connecting twin posts!
      const wireY = 0.18 + postH * 0.55;
      if (active) {
        q.line(p1x, wireY, p1z, p2x, wireY, p2z, 0.068, ARC_CORE, 0.95 * fade, 0, Cut.Beam, 2.3);
        q.line(p1x, wireY, p1z, p2x, wireY, p2z, 0.135, ARC_VIOLET_BRIGHT, 0.82 * fade, ctx.calm ? 0.1 : Math.sin(phase * 5) * 0.24, Cut.Discharge, 1.9);
        q.card(Cut.Glow, p1x, wireY, p1z, 0.2, 0.2, ARC_CYAN_BRIGHT, 0.88 * fade, 0, 0, 1.9);
        q.card(Cut.Glow, p2x, wireY, p2z, 0.2, 0.2, ARC_CYAN_BRIGHT, 0.88 * fade, 0, 0, 1.9);
      } else {
        q.line(p1x, wireY, p1z, p2x, wireY, p2z, 0.042, ARC_CYAN, (0.3 + 0.5 * armProg) * fade, 0, Cut.Strand, 1.4);
      }
      return;
    }

    // Form A (Bait Mine) & Legacy: Sculpted stepped-prism Arc Insulator + orbiting shock torus
    const hoverY = 0.08 + 0.44 * armProg + (active && !ctx.calm ? 0.05 * Math.sin(phase * 1.4) : 0);
    q.deck(Cut.Glow, x, z, r * 0.72, ARC_DEEP, 0.46 * fade, 0, 0.7);
    q.deck(active ? Cut.Coil : Cut.Reticle, x, z, r, active ? ARC_VIOLET : ARC_CYAN, (active ? 0.78 : 0.58) * fade, active ? (ctx.calm ? 0 : phase * 0.16) : armProg, active ? 1.55 : 1.3);
    q.deck(Cut.Glyph, x, z, 0.52, active ? ARC_CYAN_BRIGHT : ARC_VIOLET, 0.88 * fade, ctx.calm ? 0 : phase * 0.28, 1.6);
    if (ctx.meshPool) {
      ctx.meshPool.pushImmediate({
        kind: 'vfx_arc_insulator',
        x,
        y: Math.max(0.02, hoverY - 0.16),
        z,
        scale: [0.5, active ? 0.64 : 0.42, 0.5],
        rotY: ctx.calm ? 0 : phase * 0.85,
        color: ARC_INSULATOR_BASE_HEX,
        rimColor: active ? ARC_CYAN_BRIGHT_HEX : ARC_VIOLET_BRIGHT_HEX,
        roughness: 0.32,
        metallic: 0.74,
        subsurface: 0.12,
        emissiveCore: active ? 2.05 : 1.35,
        fresnel: 2.1,
        rimStrength: 1.12,
        scrollSpeed: 0.6,
        hdr: active ? 2.35 : 1.9,
      });
      if (active) {
        ctx.meshPool.pushImmediate({
          kind: 'vfx_shock_torus',
          x,
          y: hoverY + 0.12,
          z,
          scale: [0.64 + (ctx.calm ? 0 : 0.06 * Math.sin(phase * 2.2)), 0.85, 0.64 + (ctx.calm ? 0 : 0.06 * Math.sin(phase * 2.2))],
          rotX: 0.22,
          rotY: ctx.calm ? 0 : -phase * 1.4,
          color: ARC_SHELL_CYAN_HEX,
          rimColor: ARC_VIOLET_BRIGHT_HEX,
          mode: ShellMode.Arc,
          fresnel: 1.9,
          cover: 0.56,
          hdr: 2.1,
        });
      }
    }
    if (active) q.card(Cut.Glow, x, hoverY + 0.28, z, 0.22, 0.22, ARC_CORE, 0.88 * fade, 0, 0, 1.95);
    return;
  }

  // kind === 'primer' (Crossfire active weapon-swap window marker)
  const isSplit = form === 'b';
  const col = isSplit ? ARC_VIOLET_BRIGHT : ARC_CYAN_BRIGHT;
  q.deck(Cut.Reticle, x, z, 0.66, col, 0.82 * fade, ctx.calm ? 0 : phase * 0.4, 1.65);
  q.card(Cut.Glow, x, 1.42, z, 0.22, 0.22, isSplit ? ARC_VIOLET_BRIGHT : ARC_CYAN_BRIGHT, 0.9 * fade, 0, 0, 1.95);
}

// ============================================================================
// Arc Bursts & Links (Groups C, D, E, I, J)
// ============================================================================

export function drawArcBurst(
  ctx: ArcDrawContext,
  input: ArcBurstInput,
  esc: EscalationProfile,
): boolean {
  const id = input.meta?.id;
  if (!id || !isArcBurstId(id)) return false;

  const q = ctx.batch;
  const { x, z, u, v, radius, angle, seed, t, age, life, linked, kind, meta } = input;
  const form = meta?.form;
  const stacks = meta?.stacks ?? 0;
  const peak = Cadence.impactSnap(t);
  const fade = clamp01(1 - t * t);
  const hdrBase = (ctx.low ? 1.2 : 1.75) * esc.hdr;

  // --- Group C: arc-filament (Lightning Rod — Panel 01 + T1/T2/T3) ---
  if (id === 'arc-filament') {
    if (kind === 'charge') {
      // Rod anchor plant pulse
      q.deck(Cut.Glyph, x, z, 0.72, ARC_VIOLET, 0.8 * fade, t * 1.4, 1.5);
      q.card(Cut.Glow, x, 1.15, z, 0.28, 0.28, ARC_CYAN_BRIGHT, fade * 0.88, 0, 0, Math.min(1.9, 1.65 * esc.hdr));
      return true;
    }
    if (!linked) {
      // Pierced line-target contact receipt
      const sz = (0.28 + 0.08 * Math.min(3, stacks)) * esc.scale;
      q.card(Cut.Glow, x, 0.92, z, sz, sz, ARC_CYAN_BRIGHT, fade * 0.88, 0, 0, Math.min(2.0, 1.75 * esc.hdr));
      q.deck(Cut.Glyph, x, z, 0.56, ARC_VIOLET, 0.65 * fade, t, 1.4);
      return true;
    }
    // Primary Rod Bolt (B -> A) with T1 / T2 / T3 silhouette escalation!
    const step = esc.step;
    const width = step >= 3 ? 0.27 : step >= 1 ? 0.22 : 0.18;
    const forks = step >= 3 ? 4 : step >= 1 ? 3 : 0;
    const hdr = step >= 3 ? hdrBase * 1.28 : step >= 1 ? hdrBase * 1.1 : hdrBase;

    drawJaggedBolt(ctx, x, 0.9, z, u, 0.9, v, {
      width,
      forks,
      seed,
      fade,
      hdr,
      withCoreBeam: step >= 1,
      amp: Math.min(0.46, Math.hypot(u - x, v - z) * 0.16),
    });
    // Crisp contact glow nodes on both endpoints
    q.card(Cut.Glow, x, 0.9, z, (0.26 + step * 0.06) * esc.scale, (0.26 + step * 0.06) * esc.scale, ARC_CORE, fade * 0.88, 0, 0, Math.min(2.0, hdr));
    q.card(Cut.Glow, u, 0.92, v, (0.32 + step * 0.08) * esc.scale, (0.32 + step * 0.08) * esc.scale, ARC_CYAN_BRIGHT, fade * 0.9, 0, 0, Math.min(2.05, hdr * 1.05));
    q.deck(Cut.Glow, (x + u) * 0.5, (z + v) * 0.5, Math.max(0.85, Math.hypot(u - x, v - z) * 0.42), ARC_DEEP, 0.35 * fade, 0, 0.8);

    if (step >= 1 && ctx.spawn3D && ctx.meshPool) {
      // T2+ pitched 3D violet-cyan orbital slash wrapping anchor A
      const boltAng = Math.atan2(v - z, u - x);
      ctx.meshPool.spawn({
        kind: 'vfx_slash_crescent',
        x: u,
        y: 0.72,
        z: v,
        scale: [0.92 * esc.scale, 0.85, 0.92 * esc.scale],
        endScale: 1.25,
        rotY: Math.PI * 0.5 - (boltAng + Math.PI),
        life: 0.28,
        color: ARC_SHELL_VIOLET_HEX,
        rimColor: ARC_CYAN_BRIGHT_HEX,
        mode: ShellMode.Arc,
        fresnel: 1.85,
        cover: 0.56,
        hdr: 2.1,
        curve: 'snap',
      });
    }
    if (step >= 3) {
      // T3 grounded surge glyph at anchor A
      q.deck(Cut.Glyph, u, v, 1.18 * esc.scale, ARC_CYAN, 0.8 * fade, t * 1.2, hdr);
    }
    if (ctx.spawn3D) {
      if (step >= 1) ctx.feedback.flash(u, 0.95, v, ARC_LIGHT_HEX, (step >= 3 ? 16 : 12) * esc.light, 4.4, 0.18, 2);
      if (step >= 3) {
        ctx.feedback.shock(u, v, 1.85, 0.38 * esc.light, 0.18);
        spawnArcShards(ctx.meshPool, u, 0.72, v, ctx.low ? 0 : 4, seed, { scale: 0.14, life: 0.28, hdr: 3.2 });
      }
    }
    return true;
  }

  // --- Group D: ball-lightning (Orb spawn, Periodic Zap, Form A vs B Detonation) ---
  if (id === 'ball-lightning') {
    if (kind === 'charge') {
      q.deck(Cut.Corona, x, z, 0.95, form === 'b' ? ARC_VIOLET_BRIGHT : ARC_CYAN, 0.62 * fade, t * 2, 1.4);
      q.card(Cut.Glow, x, 0.88, z, 0.3, 0.3, ARC_CORE, fade * 0.88, 0, 0, 1.9);
      return true;
    }
    if (linked) {
      // Either periodic orb zap (tier 1) OR Form A chain bolt (tier 2, stacks: 1)
      const isChain = (meta?.tier ?? 1) >= 2 && stacks > 0;
      if (ctx.spawn3D && ctx.cel) {
        spawnArcHeroLink(ctx.cel, x, z, u, v, seed, isChain ? 0.34 : 0.24, 0.32);
      }
      drawJaggedBolt(ctx, x, 0.88, z, u, 0.85, v, {
        width: isChain ? 0.22 : 0.14,
        forks: isChain ? 2 : 1,
        seed,
        fade,
        hdr: hdrBase * (isChain ? 1.15 : 0.96),
        withCoreBeam: isChain,
      });
      q.card(Cut.Glow, x, 0.88, z, 0.24, 0.24, ARC_CORE, fade * 0.88, 0, 0, Math.min(2.0, hdrBase));
      q.card(Cut.Glow, u, 0.85, v, isChain ? 0.36 : 0.22, isChain ? 0.36 : 0.22, ARC_CYAN_BRIGHT, fade * 0.88, 0, 0, Math.min(2.0, hdrBase));
      return true;
    }
    // Detonation burst: Form A (Shot Relay precision pop) vs Form B (Dash Relay vortex eruption!)
    const isDash = form === 'b';
    const r = radius > 0.4 ? radius : (isDash ? 5.15 : 3.75);
    q.deck(Cut.Glow, x, z, r * 0.92, ARC_DEEP, 0.58 * fade, 0, 0.72);
    q.deck(Cut.Corona, x, z, r * (0.28 + 0.72 * easeOut(t)), isDash ? ARC_VIOLET_BRIGHT : ARC_CYAN, 0.24 * fade, t * 1.6, Math.min(1.35, hdrBase));
    q.card(Cut.Glow, x, 0.92, z, (isDash ? 0.82 : 0.6) * (0.5 + 0.5 * peak), (isDash ? 0.82 : 0.6) * (0.5 + 0.5 * peak), ARC_CORE, fade * 0.88, 0, 0, Math.min(2.15, hdrBase * 1.2));

    const bolts = ctx.low ? (isDash ? 5 : 4) : (isDash ? 10 : 6);
    for (let i = 0; i < bolts; i++) {
      const a = seed + (i * TAU) / bolts;
      const reach = r * (0.62 + 0.34 * noise(seed, i)) * easeOut(Math.min(1, t * 2.2));
      drawJaggedBolt(ctx, x, 0.88, z, x + Math.cos(a) * reach, 0.38, z + Math.sin(a) * reach, {
        width: isDash ? 0.19 : 0.15,
        segments: ctx.low ? 3 : 5,
        forks: 0,
        seed: seed + i * 3.1,
        fade,
        hdr: hdrBase,
      });
    }
    if (ctx.spawn3D) {
      if (ctx.cel) {
        spawnArcHeroBurst(ctx.cel, x, z, Math.max(2.6, r * 0.72), seed, isDash ? 1.18 : 0.94, true);
      }
      ctx.feedback.flash(x, 1.45, z, isDash ? 0x7c3aed : 0x00d8ff, (isDash ? 54 : 44) * esc.light, r * 2.1, isDash ? 0.34 : 0.28, isDash ? 3 : 2);
      ctx.feedback.shock(x, z, r, (isDash ? 0.82 : 0.58) * esc.light, isDash ? 0.32 : 0.26);
      if (ctx.meshPool) {
        ctx.meshPool.spawn({
          kind: 'vfx_shock_torus', x, y: 0.24, z, scale: [0.55, 0.2, 0.55], endScale: r * 0.9,
          spinY: isDash ? 4.2 : 2.6, rotX: isDash ? 0.12 : 0, life: isDash ? 0.38 : 0.3,
          color: isDash ? ARC_SHELL_VIOLET_HEX : ARC_SHELL_CYAN_HEX, rimColor: isDash ? ARC_CYAN_BRIGHT_HEX : ARC_VIOLET_BRIGHT_HEX,
          mode: ShellMode.Arc, fresnel: 1.9, hdr: 2.2, cover: 0.58, curve: 'snap',
        });
        if (isDash) {
          ctx.meshPool.spawn({
            kind: 'vfx_shock_torus', x, y: 0.42, z, scale: [0.45, 0.18, 0.45], endScale: r * 0.82,
            spinY: -3.6, rotZ: 0.16, life: 0.42,
            color: ARC_SHELL_CYAN_HEX, rimColor: ARC_VIOLET_BRIGHT_HEX,
            mode: ShellMode.Arc, fresnel: 1.9, hdr: 2.15, cover: 0.54, curve: 'burst',
          });
          ctx.meshPool.spawn({
            kind: 'vfx_vortex_funnel', x, y: 0.08, z, scale: [0.62, 0.95, 0.62], endScale: 2.1,
            spinY: 5.5, life: 0.38,
            color: ARC_SHELL_VIOLET_HEX, rimColor: ARC_CYAN_BRIGHT_HEX,
            mode: ShellMode.Arc, fresnel: 1.75, hdr: 2.15, cover: 0.54, curve: 'burst',
          });
          if (!ctx.low) spawnArcShards(ctx.meshPool, x, 0.72, z, 8, seed, { spread: 5.5, scale: 0.18, life: 0.42, altColor: ARC_VIOLET_BRIGHT_HEX });
        }
      }
    }
    return true;
  }

  // --- Group D: aftershock (Slipstream Mine — Placement & Form A/B Detonation, Fixes B4 & B6) ---
  if (id === 'aftershock') {
    const isGate = form === 'b';
    if (kind === 'charge') {
      // Grounded snap-arming flash instead of midair coil!
      q.deck(Cut.Reticle, x, z, Math.max(0.7, radius * 0.65), isGate ? ARC_VIOLET_BRIGHT : ARC_CYAN, 0.8 * fade, t, 1.5);
      q.deck(Cut.Glyph, x, z, 0.58, ARC_CORE, 0.6 * fade, angle, 1.4);
      return true;
    }
    const r = radius > 0.4 ? radius : (isGate ? 3.38 : 3.22);
    q.deck(Cut.Glow, x, z, r * 0.9, ARC_DEEP, 0.62 * fade, 0, 0.75);
    q.deck(Cut.Corona, x, z, r * easeOut(t), isGate ? ARC_CYAN_BRIGHT : ARC_VIOLET_BRIGHT, 0.58 * fade, t * 1.4, Math.min(1.4, hdrBase));
    q.card(Cut.Glow, x, 0.78, z, 0.62 * (0.5 + 0.5 * peak), 0.62 * (0.5 + 0.5 * peak), ARC_CORE, fade * 0.88, 0, 0, Math.min(2.05, hdrBase * 1.15));

    if (isGate) {
      // Directional arc-curtain shear burst perpendicular to gate posts (crisp lightning, zero solid pastel disc!)
      const perpX = -Math.sin(angle), perpZ = Math.cos(angle);
      q.deck(Cut.Glyph, x, z, r * 0.85, ARC_VIOLET_BRIGHT, 0.55 * fade, angle, hdrBase);
      for (const side of [-1, 1] as const) {
        const sx = x + Math.cos(angle) * side * 0.65, sz = z + Math.sin(angle) * side * 0.65;
        drawJaggedBolt(ctx, sx - perpX * r * 0.62, 0.58, sz - perpZ * r * 0.62, sx + perpX * r * 0.62, 0.58, sz + perpZ * r * 0.62, {
          width: 0.16, segments: 6, amp: 0.34, forks: 1, seed: seed + side * 3.1, fade, hdr: hdrBase * 1.15, color: ARC_CYAN,
        });
      }
      drawJaggedBolt(ctx, x - perpX * 1.35, 0.55, z - perpZ * 1.35, x + perpX * 1.35, 0.55, z + perpZ * 1.35, {
        width: 0.24, segments: 7, forks: 2, seed, fade, hdr: hdrBase * 1.2, withCoreBeam: true,
      });
    } else {
      const bolts = ctx.low ? 4 : 8;
      for (let i = 0; i < bolts; i++) {
        const a = seed + (i * TAU) / bolts;
        const reach = r * (0.55 + 0.4 * noise(seed, i)) * easeOut(Math.min(1, t * 2.2));
        drawJaggedBolt(ctx, x, 0.55, z, x + Math.cos(a) * reach, 0.28, z + Math.sin(a) * reach, {
          width: 0.16, segments: ctx.low ? 3 : 5, forks: 0, seed: seed + i * 2.7, fade, hdr: hdrBase,
        });
      }
    }
    if (ctx.spawn3D) {
      if (ctx.cel) {
        spawnArcHeroBurst(ctx.cel, x, z, Math.max(2.2, r * 0.76), seed, 0.92, true);
      }
      ctx.feedback.flash(x, 1.25, z, isGate ? ARC_CYAN_BRIGHT_HEX : 0x9333ea, (isGate ? 72 : 64) * esc.light, r * 1.9, 0.28, 2);
      ctx.feedback.shock(x, z, r, (isGate ? 0.58 : 0.5) * esc.light, 0.24);
      if (ctx.meshPool) {
        if (isGate) {
          ctx.meshPool.spawn({
            kind: 'vfx_shock_torus', x, y: 0.28, z, scale: [0.5, 0.22, 0.5], endScale: r,
            spinY: 3.2, life: 0.32, color: ARC_SHELL_CYAN_HEX, rimColor: ARC_VIOLET_BRIGHT_HEX,
            mode: ShellMode.Arc, fresnel: 1.9, hdr: 2.15, cover: 0.58, curve: 'snap',
          });
          if (!ctx.low) {
            for (const s of [-1, 1] as const) {
              const wa = angle + (s < 0 ? Math.PI : 0);
              ctx.meshPool.spawn({
                kind: 'vfx_shock_wedge', x: x - Math.sin(angle) * s * 1.15, y: 0.52, z: z + Math.cos(angle) * s * 1.15,
                scale: [0.75, 0.88, 0.65], endScale: 0.35, rotY: Math.PI * 0.5 - wa,
                life: 0.28, color: ARC_SHELL_CYAN_HEX, rimColor: ARC_VIOLET_BRIGHT_HEX,
                mode: ShellMode.Arc, fresnel: 1.85, hdr: 2.1, cover: 0.58, curve: 'snap',
              });
            }
          }
        } else {
          ctx.meshPool.spawn({
            kind: 'vfx_shock_torus', x, y: 0.24, z, scale: [0.42, 0.22, 0.42], endScale: r * 0.82,
            spinY: 3.4, life: 0.28, color: ARC_SHELL_VIOLET_HEX, rimColor: ARC_CYAN_BRIGHT_HEX,
            mode: ShellMode.Arc, hdr: 2.15, cover: 0.56, fresnel: 1.9, curve: 'snap',
          });
        }
      }
    }
    return true;
  }

  // --- Group D: crossfire (Form A Double Tap ion-pillar vs Form B Split Pair Y-fork, Fixes B1 & B2) ---
  if (id === 'crossfire') {
    if (form === 'b' && linked) {
      // Split Pair: Glowing Y-fork midpoint junction + symmetrical twin cyan/violet bolts!
      const dx = u - x, dz = v - z;
      const dist = Math.max(0.01, Math.hypot(dx, dz));
      const perpX = -dz / dist, perpZ = dx / dist;
      const mx = (x + u) * 0.5 + perpX * Math.min(0.85, dist * 0.22);
      const mz = (z + v) * 0.5 + perpZ * Math.min(0.85, dist * 0.22);
      const my = 1.28;

      q.line(mx, my, mz, x, 0.9, z, 0.14, ARC_CYAN_BRIGHT, fade, 0, Cut.Beam, hdrBase * 1.2);
      drawJaggedBolt(ctx, mx, my, mz, x, 0.9, z, { width: 0.19, segments: 5, forks: 1, seed, fade, hdr: hdrBase * 1.15, color: ARC_CYAN });
      q.line(mx, my, mz, u, 0.9, v, 0.14, ARC_VIOLET_BRIGHT, fade, 0, Cut.Beam, hdrBase * 1.2);
      drawJaggedBolt(ctx, mx, my, mz, u, 0.9, v, { width: 0.19, segments: 5, forks: 1, seed: seed + 5.1, fade, hdr: hdrBase * 1.15, color: ARC_VIOLET_BRIGHT });

      q.card(Cut.Glow, mx, my, mz, 0.38, 0.38, ARC_CORE, fade * 0.9, 0, 0, Math.min(2.1, hdrBase * 1.15));
      q.deck(Cut.Glyph, x, z, 0.74, ARC_CYAN_BRIGHT, 0.85 * fade, t, 1.55);
      q.deck(Cut.Glyph, u, v, 0.74, ARC_VIOLET_BRIGHT, 0.85 * fade, -t, 1.55);
      q.card(Cut.Glow, x, 0.9, z, 0.32, 0.32, ARC_CYAN_BRIGHT, fade * 0.88, 0, 0, Math.min(2.0, hdrBase));
      q.card(Cut.Glow, u, 0.9, v, 0.32, 0.32, ARC_VIOLET_BRIGHT, fade * 0.88, 0, 0, Math.min(2.0, hdrBase));

      if (ctx.spawn3D) {
        if (ctx.cel) spawnArcCelBurst(ctx.cel, mx, mz, 1.8 * esc.scale, seed, 1, 0.85);
        ctx.feedback.flash(mx, my, mz, ARC_LIGHT_HEX, 15 * esc.light, 4.6, 0.22, 2);
        ctx.feedback.shock(mx, mz, 2.2, 0.42 * esc.light, 0.2);
        if (ctx.meshPool) {
          ctx.meshPool.spawn({
            kind: 'vfx_arc_insulator', x: mx, y: my - 0.24, z: mz, scale: [0.4, 0.48, 0.4], endScale: 0.35,
            spinY: 4.5, life: 0.28, color: ARC_INSULATOR_BASE_HEX, rimColor: ARC_CYAN_BRIGHT_HEX,
            roughness: 0.32, metallic: 0.74, subsurface: 0.12, emissiveCore: 2.0, fresnel: 2.1, rimStrength: 1.1, hdr: 2.3, curve: 'snap',
          });
        }
      }
      return true;
    }

    // Form A (Double Tap) or Legacy: Blinding vertical twin ion-pillar echo!
    q.line(x, 3.8, z, x, 0.12, z, 0.24, ARC_CORE, fade, 0, Cut.Beam, hdrBase * 1.35);
    q.line(x, 3.8, z, x, 0.12, z, 0.32, ARC_VIOLET_BRIGHT, fade * 0.85, 0.18, Cut.Discharge, hdrBase * 1.15);
    if (age > 0.045) {
      const echoFade = clamp01(1 - (age - 0.045) / Math.max(0.08, life - 0.045));
      q.line(x + 0.18, 3.4, z - 0.12, x + 0.18, 0.12, z - 0.12, 0.16, ARC_CYAN_BRIGHT, echoFade, 0, Cut.Beam, hdrBase * 1.15);
    }
    q.card(Cut.Glow, x, 1.05, z, 0.52 * (0.6 + 0.4 * peak), 0.52 * (0.6 + 0.4 * peak), ARC_CORE, fade * 0.88, 0, 0, Math.min(2.05, hdrBase * 1.15));
    q.deck(Cut.Glyph, x, z, 0.96, ARC_VIOLET_BRIGHT, 0.86 * fade, t * 1.2, 1.6);
    if (ctx.spawn3D) {
      if (ctx.cel) {
        spawnArcCelStrike(ctx.cel, x, z, 2.0 * esc.scale, seed, 0.9);
      }
      ctx.feedback.flash(x, 1.1, z, ARC_CYAN_BRIGHT_HEX, 13 * esc.light, 4.2, 0.2, 2);
      if (ctx.meshPool) {
        for (const h of [0.55, 1.15]) {
          ctx.meshPool.spawn({
            kind: 'vfx_shock_torus', x, y: h, z, scale: [0.3, 0.85, 0.3], endScale: 1.38, spinY: h > 1 ? -4 : 4,
            life: 0.28, color: h > 1 ? ARC_SHELL_CYAN_HEX : ARC_SHELL_VIOLET_HEX, rimColor: ARC_CORE_HEX,
            mode: ShellMode.Arc, fresnel: 1.9, hdr: 2.15, cover: 0.58, curve: 'snap',
          });
        }
      }
    }
    return true;
  }

  // --- Group E: storm-network (Singular Capstone — Panel 06 Open Zigzag Chain!) ---
  if (id === 'storm-network') {
    const hopDelay = stacks * 0.024;
    if (age < hopDelay) return true;
    const hAge = age - hopDelay;
    const hLife = Math.max(0.18, life - hopDelay);
    const ht = clamp01(hAge / hLife);
    const hFade = 1 - ht * ht;
    const hdr = (ctx.low ? 1.25 : 2.1) * esc.hdr;

    if (linked) {
      drawJaggedBolt(ctx, x, 1.12, z, u, 1.12, v, {
        width: 0.28,
        segments: ctx.low ? 6 : 10,
        amp: Math.min(0.54, Math.hypot(u - x, v - z) * 0.18),
        forks: ctx.low ? 1 : 3,
        seed: seed + stacks * 4.7,
        fade: hFade,
        hdr,
        withCoreBeam: true,
      });
      q.deck(Cut.Glow, (x + u) * 0.5, (z + v) * 0.5, Math.max(1.1, Math.hypot(u - x, v - z) * 0.48), ARC_DEEP, 0.48 * hFade, 0, 0.7);
      q.card(Cut.Glow, x, 1.12, z, 0.46, 0.46, ARC_CORE, hFade * 0.88, 0, 0, Math.min(2.1, hdr));
      q.card(Cut.Glow, u, 1.12, v, 0.58, 0.58, ARC_CYAN_BRIGHT, hFade * 0.9, 0, 0, Math.min(2.15, hdr * 1.05));
      q.deck(Cut.Corona, u, v, 1.3 * (0.4 + 0.6 * easeOut(ht)), ARC_VIOLET_BRIGHT, 0.38 * hFade, ht * 1.5, Math.min(1.4, hdr * 0.75));
      if (ctx.spawn3D) {
        if (ctx.cel) {
          spawnArcCelBolt(ctx.cel, x, 1.12, z, u, 1.12, v, seed + stacks * 4.7, 0.34, 0.36, 2, false);
          spawnArcCelBurst(ctx.cel, u, v, 1.65 * esc.scale, seed + stacks * 3.1, 2, 0.85);
        }
        const lightHex = stacks % 2 === 0 ? ARC_CYAN_BRIGHT_HEX : ARC_LIGHT_HEX;
        ctx.feedback.flash(u, 1.25, v, lightHex, 22 * esc.light, 6.2, 0.24, 4);
        if (ctx.meshPool) {
          ctx.meshPool.spawn({
            kind: 'vfx_molten_core', x: u, y: 1.32, z: v, scale: 0.34, endScale: 0.14, life: 0.44,
            color: ARC_CORE_DARK_HEX, rimColor: ARC_CYAN_BRIGHT_HEX,
            roughness: 0.14, metallic: 0.12, subsurface: 0.92, emissiveCore: 1.5, fresnel: 2.2, rimStrength: 1.15, hdr: 2.35, curve: 'burst',
          });
          ctx.meshPool.spawn({
            kind: 'vfx_shock_torus', x: u, y: 0.4, z: v, scale: [0.28, 0.32, 0.28], endScale: 1.48, spinY: 4.0, life: 0.42,
            color: ARC_SHELL_VIOLET_HEX, rimColor: ARC_CYAN_BRIGHT_HEX,
            mode: ShellMode.Arc, fresnel: 1.9, hdr: 2.2, cover: 0.58, curve: 'snap',
          });
        }
      }
    } else {
      // Solo discharge crown
      q.deck(Cut.Corona, x, z, 1.85 * easeOut(ht), ARC_CYAN_BRIGHT, 0.56 * hFade, ht * 2, Math.min(1.4, hdr));
      q.card(Cut.Glow, x, 1.15, z, 0.62, 0.62, ARC_CORE, hFade * 0.9, 0, 0, Math.min(2.1, hdr));
      if (ctx.spawn3D && ctx.meshPool) {
        if (ctx.cel) spawnArcCelBurst(ctx.cel, x, z, 2.4 * esc.scale, seed, 3, esc.scale);
        ctx.feedback.flash(x, 1.2, z, ARC_CYAN_BRIGHT_HEX, 20 * esc.light, 5.5, 0.24, 4);
        ctx.meshPool.spawn({
          kind: 'vfx_shock_torus', x, y: 0.38, z, scale: [0.35, 0.3, 0.35], endScale: 1.85, spinY: 3.5, life: 0.44,
          color: ARC_SHELL_CYAN_HEX, rimColor: ARC_VIOLET_BRIGHT_HEX,
          mode: ShellMode.Arc, fresnel: 1.9, hdr: 2.2, cover: 0.58, curve: 'snap',
        });
      }
    }
    return true;
  }

  // --- Group J: Cross-Link Bolts ---
  if (id === 'ground-fault' && linked) {
    // Low deck-crawling tungsten-gold + electric-violet grounding arc!
    drawJaggedBolt(ctx, x, 0.22, z, u, 0.85, v, {
      width: 0.22, forks: 2, seed, fade, hdr: hdrBase * 1.1, color: ARC_VIOLET_BRIGHT, sheath: ORD_TUNGSTEN, withCoreBeam: true, verticalBias: 0.12,
    });
    q.deckRotated(Cut.Chevron, (x + u) * 0.5, (z + v) * 0.5, 0.65, 0.65, Math.atan2(v - z, u - x), ORD_TUNGSTEN, 0.82 * fade, t, hdrBase);
    q.card(Cut.Glow, u, 0.86, v, 0.38, 0.38, ORD_CORE, fade * 0.88, 0, 0, Math.min(2.0, hdrBase));
    if (ctx.spawn3D && !ctx.low) spawnArcShards(ctx.meshPool, u, 0.55, v, 4, seed, { color: ORD_TUNGSTEN_HEX, rimColor: ORD_CORE_HEX, altColor: ARC_VIOLET_BRIGHT_HEX, scale: 0.15 });
    return true;
  }

  if (id === 'short-circuit' && linked) {
    // Violent violet-gold feedback arc
    drawJaggedBolt(ctx, x, 0.82, z, u, 0.82, v, {
      width: 0.22, forks: 2, seed, fade, hdr: hdrBase * 1.15, color: ARC_VIOLET_BRIGHT, sheath: ORD_TUNGSTEN,
    });
    q.card(Cut.Glow, u, 0.82, v, 0.36, 0.36, ARC_CORE, fade * 0.88, 0, 0, Math.min(2.0, hdrBase * 1.05));
    return true;
  }

  if (id === 'jumper-cable') {
    if (kind === 'charge' && linked) {
      // Mid-dash emerald-violet siphon whip (Fixes B21!)
      q.line(x, 0.9, z, u, 0.95, v, 0.12, LOG_EMERALD, fade, 0, Cut.Beam, hdrBase * 1.1);
      drawJaggedBolt(ctx, x, 0.9, z, u, 0.95, v, {
        width: 0.14, segments: 5, forks: 0, seed, fade, hdr: hdrBase, color: ARC_VIOLET_BRIGHT, sheath: LOG_EMERALD,
      });
      q.deck(Cut.Glyph, u, v, 0.82, LOG_EMERALD, 0.85 * fade, t * 2, 1.6);
      return true;
    }
    if (linked) {
      // Braided twin-strand jump cable (emerald-teal + violet-white!)
      q.line(x, 0.95, z, u, 0.85, v, 0.12, LOG_EMERALD, fade * 0.92, ctx.time * 5 + seed, Cut.Beam, hdrBase * 1.05);
      drawJaggedBolt(ctx, x, 0.95, z, u, 0.85, v, {
        width: 0.17, forks: 1, seed, fade, hdr: hdrBase * 1.1, color: ARC_VIOLET_BRIGHT, sheath: LOG_EMERALD,
      });
      q.card(Cut.Glow, u, 0.85, v, 0.36, 0.36, LOG_CORE, fade * 0.88, 0, 0, Math.min(2.0, hdrBase));
      return true;
    }
  }

  if (id === 'return-stroke' && !linked) {
    // Struck enemy contact node
    q.card(Cut.Glow, x, 0.92, z, 0.44, 0.44, LOG_CORE, fade * 0.9, 0, 0, Math.min(2.05, hdrBase * 1.1));
    q.deck(Cut.Glyph, x, z, 0.78, LOG_EMERALD, 0.82 * fade, t, 1.5);
    if (ctx.spawn3D && !ctx.low) spawnArcShards(ctx.meshPool, x, 0.7, z, 3, seed, { color: LOG_EMERALD_HEX, rimColor: ARC_CORE_HEX, altColor: ARC_CYAN_HEX });
    return true;
  }

  // --- Group I: Shock Chain (elementalImpact hits) ---
  if (id === 'shock-chain') {
    if (linked) {
      drawJaggedBolt(ctx, x, 0.86, z, u, 0.86, v, {
        width: 0.24, forks: ctx.low ? 1 : 2, seed, fade, hdr: hdrBase * 1.15, withCoreBeam: true,
      });
      q.card(Cut.Glow, u, 0.94, v, 0.46, 0.46, ARC_CYAN_BRIGHT, fade * 0.9, 0, 0, Math.min(2.05, hdrBase * 1.1));
      q.deck(Cut.Glyph, u, v, 0.76, ARC_VIOLET_BRIGHT, 0.72 * fade, t, 1.45);
      if (ctx.spawn3D) {
        ctx.feedback.flash(u, 0.95, v, ARC_LIGHT_HEX, 14 * esc.light, 4.2, 0.2, 2);
        if (!ctx.low) spawnArcShards(ctx.meshPool, u, 0.65, v, 3, seed, { scale: 0.14 });
      }
    } else {
      q.card(Cut.Glow, x, 0.88, z, 0.66 * (0.5 + 0.5 * peak), 0.66 * (0.5 + 0.5 * peak), ARC_CORE, fade * 0.88, 0, 0, Math.min(2.1, hdrBase * 1.15));
      q.deck(Cut.Corona, x, z, 1.65 * easeOut(t), ARC_VIOLET_BRIGHT, 0.56 * fade, t * 1.8, Math.min(1.4, hdrBase));
      const n = ctx.low ? 3 : 6;
      for (let i = 0; i < n; i++) {
        const a = seed + (i * TAU) / n;
        drawJaggedBolt(ctx, x, 0.7, z, x + Math.cos(a) * 1.4 * easeOut(t), 0.35, z + Math.sin(a) * 1.4 * easeOut(t), {
          width: 0.13, segments: 3, forks: 0, seed: seed + i, fade, hdr: hdrBase,
        });
      }
      if (ctx.spawn3D) ctx.feedback.shock(x, z, 2.2, 0.45 * esc.light, 0.22);
    }
    return true;
  }

  if (id === 'overclock') {
    if (linked) {
      drawJaggedBolt(ctx, x, 0.9, z, u, 0.9, v, {
        width: 0.16, segments: ctx.low ? 3 : 5, forks: ctx.low ? 0 : 1, seed, fade, hdr: hdrBase * 1.1, withCoreBeam: true,
      });
      q.card(Cut.Glow, u, 0.92, v, 0.36, 0.36, ARC_CYAN_BRIGHT, fade * 0.88, 0, 0, Math.min(2.0, hdrBase * 1.05));
      if (ctx.spawn3D) ctx.feedback.flash(u, 0.92, v, ARC_LIGHT_HEX, 11 * esc.light, 3.6, 0.16, 2);
    } else {
      q.card(Cut.Glow, x, 0.92, z, 0.38, 0.38, ARC_CORE, fade * 0.88, 0, 0, Math.min(2.0, hdrBase * 1.05));
    }
    return true;
  }

  return false;
}

// ============================================================================
// Arc Protocol Hub Payoffs (Storm Network + 4 Cross-Links)
// ============================================================================

export function drawArcProtocol(
  ctx: ArcDrawContext,
  input: ArcBurstInput,
  esc: EscalationProfile,
): boolean {
  const id = input.protocol ?? input.meta?.id;
  if (!id || !isArcProtocolId(id)) return false;

  const q = ctx.batch;
  const { x, z, angle, seed, t } = input;
  const dx = Math.cos(angle), dz = Math.sin(angle);
  const fade = clamp01(1 - t * t);
  const hdr = (ctx.low ? 1.25 : 2.0) * esc.hdr;

  if (id === 'storm-network') {
    // Panel 06 hub crown + ultraviolet scorch + 3D floating beacon node
    q.deck(Cut.Glow, x, z, 2.35, ARC_DEEP, 0.65 * fade, 0, 0.7);
    q.deck(Cut.Corona, x, z, 2.15 * (0.45 + 0.55 * easeOut(t)), ARC_CYAN_BRIGHT, 0.88 * fade, t * 1.6, hdr);
    q.deck(Cut.Glyph, x, z, 1.55 * esc.scale, ARC_VIOLET_BRIGHT, 0.78 * fade, -t * 0.8, hdr * 0.9);
    if (ctx.spawn3D) {
      ctx.feedback.flash(x, 1.2, z, ARC_LIGHT_HEX, 24 * esc.light, 6.5, 0.24, 4);
      ctx.feedback.shock(x, z, 4.5, 0.85 * esc.light, 0.34);
      if (ctx.meshPool) {
        ctx.meshPool.spawn({
          kind: 'vfx_arc_insulator', x, y: 1.05, z, scale: [0.46, 0.62, 0.46], endScale: 0.32, spinY: 4.0, life: 0.55,
          color: ARC_INSULATOR_BASE_HEX, rimColor: ARC_CYAN_BRIGHT_HEX,
          roughness: 0.32, metallic: 0.74, subsurface: 0.12, emissiveCore: 2.05, fresnel: 2.1, rimStrength: 1.15, hdr: 2.35, curve: 'snap',
        });
        ctx.meshPool.spawn({
          kind: 'vfx_shock_torus', x, y: 0.88, z, scale: [0.5, 0.9, 0.5], endScale: 2.35, spinY: -3.2, life: 0.48,
          color: ARC_SHELL_VIOLET_HEX, rimColor: ARC_CYAN_BRIGHT_HEX,
          mode: ShellMode.Arc, fresnel: 1.9, hdr: 2.2, cover: 0.58, curve: 'snap',
        });
      }
    }
    return true;
  }

  if (id === 'ground-fault') {
    // Tungsten-gold deck fracture flooding with electric violet current!
    q.deck(Cut.Fault, x, z, 1.95 * esc.scale, ORD_TUNGSTEN, 0.9 * fade, angle, hdr * 0.95);
    q.deck(Cut.Corona, x, z, 2.05 * easeOut(t), ARC_VIOLET_BRIGHT, 0.82 * fade, t * 1.8, hdr);
    if (ctx.spawn3D) {
      ctx.feedback.flash(x, 0.8, z, 0xc89bff, 18 * esc.light, 5.5, 0.24, 3);
      ctx.feedback.shock(x, z, 3.5, 0.62 * esc.light, 0.26);
      if (ctx.meshPool) {
        ctx.meshPool.spawn({
          kind: 'vfx_shock_wedge', x, y: 0.55, z, scale: [0.95, 0.78, 0.88], endScale: 1.45,
          rotY: Math.PI * 0.5 - angle, life: 0.36,
          color: ORD_TUNGSTEN_HEX, rimColor: ARC_VIOLET_BRIGHT_HEX,
          mode: ShellMode.Arc, fresnel: 1.85, hdr: 2.1, cover: 0.58, curve: 'snap',
        });
      }
    }
    return true;
  }

  if (id === 'short-circuit') {
    // Imploding arc cage + tungsten-gold armor spark shower!
    const cageR = 2.6 * (1 - 0.72 * easeOut(t));
    q.deck(Cut.Glyph, x, z, Math.max(0.6, cageR), ARC_VIOLET_BRIGHT, 0.88 * fade, t * 2.2, hdr);
    q.card(Cut.Glow, x, 0.9, z, 0.82 * (1 - t * 0.5), 0.82 * (1 - t * 0.5), ARC_CORE, fade * 0.88, 0, 0, Math.min(2.1, hdr * 1.15));
    const bars = ctx.low ? 3 : 6;
    for (let i = 0; i < bars; i++) {
      const a1 = seed + (i * TAU) / bars;
      const a2 = a1 + (TAU / bars) * 2;
      drawJaggedBolt(ctx, x + Math.cos(a1) * cageR, 0.5 + (i % 2) * 0.55, z + Math.sin(a1) * cageR,
        x + Math.cos(a2) * cageR, 1.15 - (i % 2) * 0.4, z + Math.sin(a2) * cageR,
        { width: 0.14, segments: 3, forks: 0, seed: seed + i, fade, hdr });
    }
    if (ctx.spawn3D) {
      ctx.feedback.flash(x, 0.95, z, ARC_VIOLET_BRIGHT_HEX, 19 * esc.light, 5.2, 0.22, 3);
      ctx.feedback.shock(x, z, 2.9, -0.65 * esc.light, 0.22);
      if (ctx.meshPool) {
        ctx.meshPool.spawn({
          kind: 'vfx_shock_torus', x, y: 0.88, z, scale: [2.75, 0.9, 2.75], endScale: 0.52, spinY: 5.0, life: 0.24,
          color: ARC_SHELL_VIOLET_HEX, rimColor: ARC_CYAN_BRIGHT_HEX,
          mode: ShellMode.Arc, fresnel: 1.9, hdr: 2.2, cover: 0.6, curve: 'implode',
        });
        if (!ctx.low) spawnArcShards(ctx.meshPool, x, 0.8, z, 8, seed, { spread: 5.8, gravity: -14, color: ORD_TUNGSTEN_HEX, rimColor: ORD_CORE_HEX, scale: 0.16, life: 0.42 });
      }
    }
    return true;
  }

  if (id === 'jumper-cable') {
    // Hexagonal emerald-mint suit-surge seal + recharge ring halo
    q.deck(Cut.Glyph, x, z, 1.42 * esc.scale, LOG_EMERALD, 0.92 * fade, t * 0.9, hdr);
    q.card(Cut.Glow, x, 0.95, z, 0.44, 0.44, LOG_CORE, fade * 0.88, 0, 0, Math.min(2.0, hdr));
    if (ctx.spawn3D) {
      ctx.feedback.flash(x, 1.0, z, LOG_MINT_LIGHT, 16 * esc.light, 5.0, 0.22, 3);
      if (ctx.meshPool) {
        ctx.meshPool.spawn({
          kind: 'vfx_shock_torus', x, y: 0.92, z, scale: [0.5, 0.85, 0.5], endScale: 1.48, spinY: 3.4, life: 0.3,
          color: LOG_EMERALD_HEX, rimColor: ARC_VIOLET_BRIGHT_HEX,
          mode: ShellMode.Arc, fresnel: 1.9, hdr: 2.1, cover: 0.56, curve: 'snap',
        });
      }
    }
    return true;
  }

  if (id === 'return-stroke') {
    // Emerald-teal corridor frame + double-width blinding HDR return bolt!
    const perpX = -dz, perpZ = dx;
    const endX = x + dx * returnLength, endZ = z + dz * returnLength;
    for (const side of [-1, 1] as const) {
      q.line(x + perpX * side * 0.85, 0.18, z + perpZ * side * 0.85, endX + perpX * side * 0.85, 0.18, endZ + perpZ * side * 0.85, 0.068, LOG_EMERALD, 0.72 * fade, 0, Cut.Beam, 1.45);
    }
    for (let i = 1; i <= 3; i++) {
      const dist = returnLength * (i * 0.24);
      q.deckRotated(Cut.Chevron, x + dx * dist, z + dz * dist, 1.15, 0.85, -angle, LOG_EMERALD, 0.78 * fade, t, 1.6);
    }
    drawJaggedBolt(ctx, x, 0.88, z, endX, 0.88, endZ, {
      width: 0.3, segments: ctx.low ? 7 : 13, forks: ctx.low ? 1 : 3, seed, fade, hdr: hdr * 1.2, withCoreBeam: true,
    });
    if (ctx.spawn3D) {
      ctx.feedback.flash(x, 1.0, z, ARC_CYAN_BRIGHT_HEX, 20 * esc.light, 6.0, 0.24, 3);
      ctx.feedback.shock(x, z, 3.0, 0.55 * esc.light, 0.24);
      if (ctx.meshPool) {
        ctx.meshPool.spawn({
          kind: 'vfx_shock_torus', x: x + dx * 0.65, y: 0.88, z: z + dz * 0.65, scale: [0.45, 1.0, 0.45], endScale: 1.45,
          rotX: 0, rotY: -angle, rotZ: -Math.PI * 0.5, life: 0.32,
          color: LOG_EMERALD_HEX, rimColor: ARC_CYAN_BRIGHT_HEX,
          mode: ShellMode.Arc, fresnel: 1.9, hdr: 2.15, cover: 0.58, curve: 'snap',
        });
      }
    }
    return true;
  }

  return false;
}

/** Shock Chain launched-corpse flight visual (Group I). */
export function drawArcFlight(
  ctx: ArcDrawContext,
  x: number,
  y: number,
  z: number,
  angle: number,
  length: number,
): void {
  const q = ctx.batch;
  const dx = Math.cos(angle), dz = Math.sin(angle);
  q.card(Cut.Glow, x, y, z, 0.38, 0.38, ARC_CORE, 0.9, 0, 0, 2.0);
  q.card(Cut.Glow, x, y, z, 1.12, 1.12, ARC_VIOLET_BRIGHT, 0.62, 0, 0, 1.5);
  const count = ctx.low || ctx.calm ? 3 : 5;
  for (let i = 0; i < count; i++) {
    const k = i / count;
    const w = (i % 2 ? 1 : -1) * (0.4 - k * 0.18);
    const u = x - dx * length * k - dz * w;
    const v = z - dz * length * k + dx * w;
    const h = y + 0.2 * Math.sin(i * 3.4 + ctx.time * 9);
    q.line(u, h, v, u + dx * 0.52 + dz * w, y, v + dz * 0.52 - dx * w, 0.13, i % 2 ? ARC_CYAN_BRIGHT : ARC_VIOLET_BRIGHT, 1 - k * 0.58, 0.3 * (i % 2 ? 1 : -1), Cut.Discharge, 1.9);
  }
}

// ============================================================================
// Arc Evolutions, Legendaries, Hive Mind & Railgun Fusion (Groups F, G, H, J)
// ============================================================================

/** Custom Hades-style muzzle flashes for Circuit, Fork, and Halo weapon evolutions. */
export function drawArcMuzzle(
  q: BoonBatch,
  x: number,
  y: number,
  z: number,
  angle: number,
  form: Form,
  t: number,
): boolean {
  if (!isArcEvolutionForm(form)) return false;
  const fade = clamp01(1 - t);
  if (form === 'Circuit') {
    q.card(Cut.Glyph, x, y, z, 0.34 + t * 0.36, 0.34 + t * 0.36, ARC_CYAN_BRIGHT, fade, angle, 0.2, 1.9);
    for (let i = -1; i <= 1; i++) {
      const a = angle + i * 0.22;
      const len = (0.72 + t * 0.65) * (i === 0 ? 1.25 : 0.78);
      q.line(x, y, z, x + Math.cos(a) * len, y, z + Math.sin(a) * len, i === 0 ? 0.08 : 0.048, i === 0 ? ARC_CORE : ARC_CYAN_BRIGHT, fade, 0, Cut.Beam, 2.2);
    }
    return true;
  }
  if (form === 'Fork') {
    q.card(Cut.Glow, x + Math.cos(angle) * 0.25, y, z + Math.sin(angle) * 0.25, 0.36 + t * 0.2, 0.36 + t * 0.2, ARC_VIOLET_BRIGHT, fade * 0.85, 0, 0, 1.9);
    for (let i = -1; i <= 1; i++) {
      const a = angle + i * 0.46;
      q.line(x, y, z, x + Math.cos(a) * (0.9 + t * 0.5), y, z + Math.sin(a) * (0.9 + t * 0.5), 0.11, i === 0 ? ARC_CORE : ARC_VIOLET_BRIGHT, fade, 0.35 * i, Cut.Discharge, 2.1);
    }
    return true;
  }
  // Halo
  q.card(Cut.Corona, x, y, z, 0.52 + t * 0.62, 0.52 + t * 0.62, ARC_CYAN_BRIGHT, fade * 0.7, t * 2, 0.2, 1.45);
  q.card(Cut.Glow, x, y, z, 0.26, 0.26, ARC_CORE, fade * 0.9, 0, 0, 2.05);
  return true;
}

/** Persistent live Arc signatures (Hive Mind Panel 03, Ghost Gun 3D prism, Circuit anchor). */
export function drawArcLiveSignature(
  ctx: ArcDrawContext,
  kind: string,
  x: number,
  z: number,
  r: number,
  left: number,
  u: number,
  v: number,
  hasEnd: boolean,
  meta?: BoonVisualMeta,
): boolean {
  const q = ctx.batch;
  const fade = Math.min(1, left / 220);
  const phase = ctx.time * 4.5;

  if (kind === 'wire') {
    // Panel 03: Taut geometric neural web + blazing star-node halos!
    const isTier5 = (meta?.level ?? 3) >= 5;
    if (hasEnd) {
      q.line(x, 0.92, z, u, 0.92, v, 0.058, isTier5 ? ARC_CYAN_BRIGHT : ARC_VIOLET_BRIGHT, 0.88 * fade, 0, Cut.Beam, isTier5 ? 2.1 : 1.75);
      q.line(x, 0.92, z, u, 0.92, v, 0.088, isTier5 ? ARC_VIOLET_BRIGHT : ARC_CYAN, 0.72 * fade, ctx.calm ? 0.08 : Math.sin(phase * 3 + x) * 0.14, Cut.Discharge, isTier5 ? 1.9 : 1.55);
    }
    // Avoid duplicating head node halos on cross-diagonal edges (marked stacks: 1)
    if ((meta?.stacks ?? 0) === 0) {
      q.deck(Cut.Glyph, x, z, 0.58, ARC_VIOLET, 0.68 * fade, ctx.calm ? 0 : phase * 0.16, 1.45);
      q.card(Cut.Glow, x, 1.24, z, isTier5 ? 0.32 : 0.24, isTier5 ? 0.32 : 0.24, ARC_CORE, fade * 0.88, 0, 0, isTier5 ? 2.15 : 1.9);
      if (isTier5 && ctx.meshPool && !ctx.low) {
        ctx.meshPool.pushImmediate({
          kind: 'vfx_molten_core', x, y: 1.34, z, scale: 0.18,
          color: ARC_CORE_DARK_HEX, rimColor: ARC_CYAN_BRIGHT_HEX,
          roughness: 0.14, metallic: 0.12, subsurface: 0.92, emissiveCore: 1.55, fresnel: 2.2, rimStrength: 1.15, hdr: 2.35,
        });
      }
    }
    return true;
  }

  if (kind === 'circuit-anchor') {
    // Primed Rifle Circuit terminal marker (Fixes B16)
    q.deck(Cut.Glyph, x, z, 0.64, ARC_CYAN_BRIGHT, 0.84 * fade, ctx.calm ? 0 : phase * 0.35, 1.6);
    q.card(Cut.Pearl, x, 1.28, z, 0.16, 0.16, ARC_CORE, fade, 0, 0, 2.1);
    return true;
  }

  if (kind === 'turret') {
    // Ghost Gun: 3D hovering holographic prism-turret + rotating gyro ring!
    const aim = hasEnd ? Math.atan2(v - z, u - x) : phase * 0.3;
    const firing = (meta?.stacks ?? 0) > 0;
    const hoverY = 0.88 + (ctx.calm ? 0 : 0.05 * Math.sin(phase));
    q.deck(Cut.Glyph, x, z, 0.92, ARC_VIOLET, 0.78 * fade, ctx.calm ? 0 : phase * 0.2, 1.5);
    q.deck(Cut.Glow, x, z, 0.88, ARC_DEEP, 0.52 * fade, 0, 0.7);
    if (ctx.meshPool) {
      ctx.meshPool.pushImmediate({
        kind: 'vfx_arc_insulator', x, y: hoverY - 0.22, z,
        scale: [0.46, 0.62, 0.46], rotY: -aim,
        color: ARC_INSULATOR_BASE_HEX, rimColor: firing ? ARC_CORE_HEX : ARC_CYAN_BRIGHT_HEX,
        roughness: 0.3, metallic: 0.74, subsurface: 0.12, emissiveCore: firing ? 2.25 : 1.9,
        fresnel: 2.1, rimStrength: 1.12, scrollSpeed: 0.6, hdr: firing ? 2.4 : 2.2,
      });
      ctx.meshPool.pushImmediate({
        kind: 'vfx_shock_torus', x, y: hoverY + 0.04, z, scale: [0.6, 0.85, 0.6],
        rotX: 0.45, rotY: ctx.calm ? 0 : ctx.time * 4.2,
        color: ARC_SHELL_VIOLET_HEX, rimColor: ARC_CYAN_BRIGHT_HEX,
        mode: ShellMode.Arc, fresnel: 1.9, hdr: 2.15, cover: 0.58,
      });
    }
    if (firing) {
      const mx = x + Math.cos(aim) * 0.46, mz = z + Math.sin(aim) * 0.46;
      q.card(Cut.Glow, mx, hoverY, mz, 0.26, 0.26, ARC_CORE, fade * 0.9, 0, 0, 2.1);
    }
    return true;
  }

  return false;
}

/** Draw one-shot Arc evolution / legendary / Hive Mind / Railgun signature strokes. */
export function drawArcEvolutionStroke(
  ctx: ArcDrawContext,
  input: ArcStrokeInput,
): boolean {
  const { kind, x, z, u, v, r, t, age, life, meta } = input;
  const id = meta?.id;
  if (!isArcSigId(id) && kind !== 'halo' && kind !== 'rail' && kind !== 'thunder' && kind !== 'echo') {
    return false;
  }
  const q = ctx.batch;
  const fade = clamp01(1 - t * t);
  const hdr = ctx.low ? 1.25 : 2.1;

  // --- Thunderhead (Overhead dark storm cloud vortex + blinding vertical lightning column!) ---
  if (kind === 'thunder' || id === 'thunderhead') {
    if (kind === 'pulse') {
      // Chained thunderhead jump
      drawJaggedBolt(ctx, x, 0.92, z, u, 0.92, v, { width: 0.22, forks: 2, seed: x + v, fade, hdr, withCoreBeam: true });
      q.card(Cut.Glow, u, 0.95, v, 0.38, 0.38, ARC_CYAN_BRIGHT, fade * 0.9, 0, 0, Math.min(2.05, hdr));
      return true;
    }
    const cloudR = Math.max(1.85, r * 1.2);
    // Volumetric overhead storm vortex + dark ultraviolet glow (zero flat 2D Cut.Plume!)
    q.card(Cut.Glow, x, 3.5, z, cloudR * 1.35, cloudR * 0.85, ARC_DEEP, 0.72 * fade, 0, 0, 0.85);
    q.card(Cut.Corona, x, 3.35, z, cloudR * 0.88, cloudR * 0.7, ARC_VIOLET_BRIGHT, 0.46 * fade, ctx.calm ? 0 : ctx.time * 2.5, 0.3, Math.min(1.4, hdr));
    if (ctx.meshPool) {
      ctx.meshPool.pushImmediate({
        kind: 'vfx_vortex_funnel',
        x, y: 4.15, z,
        scale: [cloudR * 0.62, 1.35, cloudR * 0.62],
        rotX: Math.PI, rotY: ctx.calm ? 0 : ctx.time * 2.8,
        color: 0x3b188f, rimColor: ARC_CYAN_BRIGHT_HEX,
        mode: ShellMode.Arc, fresnel: 1.75, cover: 0.52, hdr: 2.0,
      });
    }
    if (!ctx.low) q.line(x - cloudR * 0.65, 3.45, z, x + cloudR * 0.65, 3.55, z, 0.14, ARC_CYAN_BRIGHT, 0.88 * fade, 0.35, Cut.Discharge, hdr * 1.1);

    // Instant snap ground reticle (first 65ms, zero hit delay)
    if (age < 0.085) {
      q.deck(Cut.Reticle, x, z, r * (1.2 - 0.35 * (age / 0.085)), ARC_CORE, 0.95, age / 0.085, hdr * 1.2);
    }
    // Blinding vertical ion-white lightning column (y = 5.2 -> 0.12)
    q.line(x, 5.2, z, x, 0.12, z, 0.32, ARC_CORE, fade, 0, Cut.Beam, hdr * 1.45);
    drawJaggedBolt(ctx, x + 0.32, 5.0, z + 0.12, x, 0.12, z, {
      width: 0.3, segments: ctx.low ? 5 : 8, amp: 0.55, forks: ctx.low ? 1 : 2, seed: x * 2.1 + z, fade, hdr: hdr * 1.2, withCoreBeam: false,
    });
    q.deck(Cut.Glow, x, z, r * 1.1, ARC_DEEP, 0.68 * fade, 0, 0.72);
    q.card(Cut.Glow, x, 0.65, z, 0.88 * (0.55 + 0.45 * fade), 0.88 * (0.55 + 0.45 * fade), ARC_CORE, fade * 0.9, 0, 0, Math.min(2.15, hdr * 1.2));

    if (ctx.spawn3D) {
      if (ctx.cel) spawnArcCelStrike(ctx.cel, x, z, Math.max(2.0, r), x + z, 1.0);
      ctx.feedback.flash(x, 1.8, z, ARC_CORE_HEX, 24, 7.0, 0.18, 3);
      ctx.feedback.shock(x, z, 3.2, 0.78, 0.28);
      if (ctx.meshPool) {
        ctx.meshPool.spawn({
          kind: 'vfx_shock_torus', x, y: 0.32, z, scale: [0.35, 0.9, 0.35], endScale: Math.max(2.1, r * 1.25),
          spinY: 4.0, life: 0.34, color: ARC_SHELL_CYAN_HEX, rimColor: ARC_VIOLET_BRIGHT_HEX,
          mode: ShellMode.Arc, fresnel: 1.9, hdr: 2.2, cover: 0.58, curve: 'snap',
        });
        if (!ctx.low) spawnArcShards(ctx.meshPool, x, 0.3, z, 6, x + z, { vyMin: 3.2, vyMax: 6.2, scale: 0.16 });
      }
    }
    return true;
  }

  // --- Mirror Self (anchor pedestal, anticipation ring & replay beam) ---
  if (kind === 'echo' || id === 'mirror-self') {
    if (kind === 'echo') {
      const ant = clamp01(age / 0.5);
      q.deck(Cut.Glyph, x, z, 0.88, ARC_CYAN_BRIGHT, 0.82 * fade, ctx.calm ? 0 : ctx.time * 1.5, 1.6);
      if (age < 0.5) q.deck(Cut.Reticle, x, z, 0.92 - 0.52 * ant, ARC_CYAN_BRIGHT, 0.86, ant, 1.7);
      if (ctx.spawn3D && ctx.meshPool) {
        ctx.meshPool.spawn({
          kind: 'vfx_shock_torus', x, y: 0.12, z, scale: [0.68, 0.8, 0.68], endScale: 0.78, spinY: 2.2, life: life,
          color: ARC_SHELL_CYAN_HEX, rimColor: ARC_VIOLET_BRIGHT_HEX,
          mode: ShellMode.Arc, fresnel: 1.9, hdr: 2.05, cover: 0.56, curve: 'hold',
        });
      }
      return true;
    }
    // 500ms replay seeking bolt (brighter when triangulated stacks === 1!)
    const tri = (meta?.stacks ?? 0) > 0;
    q.line(x, 1.0, z, u, 0.9, v, tri ? 0.18 : 0.12, ARC_CYAN_BRIGHT, fade, 0, Cut.Beam, hdr * (tri ? 1.25 : 1.05));
    drawJaggedBolt(ctx, x, 1.0, z, u, 0.9, v, { width: tri ? 0.22 : 0.17, forks: tri ? 2 : 1, seed: x + u, fade, hdr });
    q.card(Cut.Glow, u, 0.92, v, tri ? 0.48 : 0.36, tri ? 0.48 : 0.36, ARC_CORE, fade * 0.9, 0, 0, Math.min(2.05, hdr));
    if (ctx.spawn3D) {
      if (ctx.cel) spawnArcCelBolt(ctx.cel, x, 1.0, z, u, 0.9, v, x + u, tri ? 0.32 : 0.24, 0.32, tri ? 2 : 1, false);
      ctx.feedback.flash(u, 0.95, v, ARC_CYAN_BRIGHT_HEX, tri ? 17 : 14, 4.8, 0.2, 3);
    }
    return true;
  }

  // --- Ghost Gun firing tracer ---
  if (id === 'ghost-gun' && kind === 'pulse') {
    q.line(x, 0.92, z, u, 0.86, v, 0.12, ARC_CYAN_BRIGHT, fade, 0, Cut.Beam, hdr * 1.15);
    q.line(x, 0.92, z, u, 0.86, v, 0.08, ARC_VIOLET_BRIGHT, fade * 0.85, Math.sin(ctx.time * 12) * 0.22, Cut.Discharge, hdr);
    q.card(Cut.Glow, u, 0.86, v, 0.3, 0.3, ARC_CORE, fade * 0.88, 0, 0, Math.min(2.0, hdr));
    if (ctx.spawn3D) ctx.feedback.flash(x, 0.95, z, ARC_CYAN_BRIGHT_HEX, 10, 3.2, 0.12, 2);
    return true;
  }

  // --- Weapon Evolution: Circuit (Laser-straight bus + tight edge rails) ---
  if (id === 'weapon-circuit' && kind === 'pulse') {
    q.line(x, 0.82, z, u, 0.82, v, 0.16, ARC_CORE, fade, 0, Cut.Beam, hdr * 1.2);
    q.line(x, 0.82, z, u, 0.82, v, 0.22, ARC_CYAN_BRIGHT, fade * 0.82, 0, Cut.Beam, hdr);
    drawJaggedBolt(ctx, x, 0.82, z, u, 0.82, v, { width: 0.12, amp: 0.1, segments: 6, forks: 0, seed: x + v, fade, hdr: hdr * 0.95, color: ARC_VIOLET_BRIGHT });
    q.deck(Cut.Glyph, x, z, 0.68, ARC_CYAN_BRIGHT, 0.82 * fade, t, 1.5);
    q.deck(Cut.Glyph, u, v, 0.68, ARC_CYAN_BRIGHT, 0.82 * fade, -t, 1.5);
    q.card(Cut.Glow, u, 0.86, v, 0.34, 0.34, ARC_CORE, fade * 0.88, 0, 0, Math.min(2.0, hdr));
    if (ctx.spawn3D) ctx.feedback.flash(u, 0.9, v, ARC_CYAN_BRIGHT_HEX, 12, 4.0, 0.16, 2);
    return true;
  }

  // --- Weapon Evolution: Fork (Chaotic wide branching spread arc) ---
  if (id === 'weapon-fork' && kind === 'pulse') {
    drawJaggedBolt(ctx, x, 0.82, z, u, 0.82, v, { width: 0.22, amp: 0.52, forks: ctx.low ? 1 : 4, seed: x * 2 + u, fade, hdr: hdr * 1.1, color: ARC_VIOLET_BRIGHT, withCoreBeam: false });
    q.card(Cut.Glow, u, 0.85, v, 0.38, 0.38, ARC_VIOLET_BRIGHT, fade * 0.88, 0, 0, Math.min(2.0, hdr));
    if (ctx.spawn3D) {
      if (ctx.cel) spawnArcCelBolt(ctx.cel, x, 0.82, z, u, 0.82, v, x + v, 0.32, 0.32, 2, true);
      ctx.feedback.flash(u, 0.9, v, ARC_LIGHT_HEX, 13, 4.0, 0.18, 2);
      if (!ctx.low) spawnArcShards(ctx.meshPool, u, 0.7, v, 4, x + v, { scale: 0.14 });
    }
    return true;
  }

  // --- Weapon Evolution: Halo (3D rotating expanding plasma torus + jagged crackling chords!) ---
  if (kind === 'halo' || id === 'weapon-halo') {
    const beat = meta?.stacks ?? 1;
    const expandR = Math.max(2.6, r) * (0.28 + 0.72 * easeOut(t));
    q.deck(Cut.Corona, x, z, expandR, beat % 2 ? ARC_CYAN_BRIGHT : ARC_VIOLET_BRIGHT, 0.54 * fade, t * 2.2, hdr);
    const chords = ctx.low ? 4 : 6;
    for (let i = 0; i < chords; i++) {
      const a0 = (i * TAU) / chords + (ctx.calm ? 0 : t * 1.6);
      const a1 = a0 + TAU / chords * 0.86;
      drawJaggedBolt(
        ctx,
        x + Math.cos(a0) * expandR, 0.74, z + Math.sin(a0) * expandR,
        x + Math.cos(a1) * expandR, 0.74, z + Math.sin(a1) * expandR,
        {
          width: 0.15, segments: 3, amp: 0.3, forks: 0, seed: i * 3.7 + beat,
          fade, hdr: hdr * 1.1, color: i % 2 ? ARC_VIOLET_BRIGHT : ARC_CYAN_BRIGHT,
        },
      );
    }
    if (ctx.spawn3D) {
      if (ctx.cel) spawnArcCelBurst(ctx.cel, x, z, Math.max(2.2, r * 0.72), x + z + beat, beat >= 2 ? 2 : 1, 0.92);
      if (ctx.meshPool) {
        ctx.meshPool.spawn({
          kind: 'vfx_shock_torus', x, y: 0.28, z, scale: [0.45, 0.22, 0.45], endScale: Math.max(2.6, r),
          spinY: 4.5 * (beat % 2 ? 1 : -1), rotX: 0.14 * (beat - 1.5), life: 0.36,
          color: beat % 2 ? ARC_SHELL_CYAN_HEX : ARC_SHELL_VIOLET_HEX, rimColor: beat % 2 ? ARC_VIOLET_BRIGHT_HEX : ARC_CYAN_BRIGHT_HEX,
          mode: ShellMode.Arc, fresnel: 1.9, hdr: 2.15 + beat * 0.08, cover: 0.58, curve: 'burst',
        });
      }
      if (beat >= 2) {
        ctx.feedback.flash(x, 0.9, z, ARC_CYAN_BRIGHT_HEX, 15, 4.8, 0.18, 2);
        ctx.feedback.shock(x, z, Math.max(2.8, r), 0.45, 0.22);
      }
    }
    return true;
  }

  // --- Hive Mind Conduct Pulse & Tier 5 Recruitment Spear! ---
  if (id === 'hive-mind' && kind === 'pulse') {
    const isTier5 = (meta?.level ?? 3) >= 5;
    q.line(x, 1.0, z, u, 1.0, v, isTier5 ? 0.16 : 0.11, isTier5 ? ARC_CYAN_BRIGHT : ARC_VIOLET_BRIGHT, fade, 0, Cut.Beam, hdr * (isTier5 ? 1.3 : 1.05));
    drawJaggedBolt(ctx, x, 1.0, z, u, 1.0, v, { width: isTier5 ? 0.2 : 0.14, forks: 1, seed: x + v, fade, hdr });
    q.card(Cut.Glow, u, 1.15, v, isTier5 ? 0.44 : 0.34, isTier5 ? 0.44 : 0.34, ARC_CORE, fade * 0.9, 0, 0, Math.min(2.1, hdr));
    if (ctx.spawn3D) {
      if (ctx.cel) spawnArcCelBolt(ctx.cel, x, 1.0, z, u, 1.0, v, x + v, isTier5 ? 0.30 : 0.22, 0.30, 1, !isTier5);
      ctx.feedback.flash(u, 1.0, v, ARC_LIGHT_HEX, isTier5 ? 16 : 13, 4.2, 0.18, 2);
      if (isTier5 && ctx.meshPool) {
        ctx.meshPool.spawn({
          kind: 'vfx_shock_torus', x: u, y: 1.2, z: v, scale: [0.24, 0.85, 0.24], endScale: 0.98, spinY: 4.0, life: 0.3,
          color: ARC_SHELL_CYAN_HEX, rimColor: ARC_VIOLET_BRIGHT_HEX,
          mode: ShellMode.Arc, fresnel: 1.9, hdr: 2.15, cover: 0.58, curve: 'snap',
        });
      }
    }
    return true;
  }

  if (id === 'hive-mind-recruit' && kind === 'pulse') {
    // Unmistakable Tier 5 plasma-cyan assimilation lance + 3D cone spearhead!
    const a = Math.atan2(v - z, u - x);
    q.line(x, 1.08, z, u, 1.08, v, 0.22, ARC_CORE, fade, 0, Cut.Beam, hdr * 1.35);
    q.line(x, 1.08, z, u, 1.08, v, 0.28, ARC_CYAN_BRIGHT, fade * 0.85, 0.22, Cut.Discharge, hdr * 1.2);
    q.deck(Cut.Glyph, u, v, 1.15, ARC_CYAN_BRIGHT, 0.92 * fade, t * 2, hdr);
    q.card(Cut.Glow, u, 1.15, v, 0.52, 0.52, ARC_CORE, fade * 0.9, 0, 0, Math.min(2.1, hdr * 1.1));
    if (ctx.spawn3D) {
      if (ctx.cel) {
        spawnArcCelBolt(ctx.cel, x, 1.08, z, u, 1.08, v, x + u, 0.36, 0.36, 2, false);
        spawnArcCelBurst(ctx.cel, u, v, 1.6, u + v, 2, 0.85);
      }
      ctx.feedback.flash(u, 1.1, v, ARC_CYAN_BRIGHT_HEX, 18, 5.0, 0.22, 3);
      ctx.feedback.shock(u, v, 2.2, 0.5, 0.22);
      if (ctx.meshPool) {
        ctx.meshPool.spawn({
          kind: 'vfx_ice_shard', x: x + (u - x) * 0.6, y: 1.08, z: z + (v - z) * 0.6,
          vx: Math.cos(a) * 6.5, vz: Math.sin(a) * 6.5,
          scale: [0.24, 0.68, 0.24], endScale: 0.35, rotX: 0, rotY: -a, rotZ: -Math.PI * 0.5,
          life: 0.26, color: 0x1b4fb0, rimColor: ARC_CYAN_BRIGHT_HEX,
          roughness: 0.14, metallic: 0.35, subsurface: 0.85, emissiveCore: 1.65, hdr: 2.35, curve: 'snap',
        });
      }
    }
    return true;
  }

  // --- Railgun Fusion (arc-breacher: 5 sequential 3D tungsten-violet accelerator rings!) ---
  if (kind === 'rail' || id === 'arc-breacher') {
    const dx = u - x, dz = v - z;
    const len = Math.max(0.01, Math.hypot(dx, dz));
    const a = Math.atan2(dz, dx);

    // Central HDR ion-white core beam punched straight through all accelerator rings!
    q.line(x, 0.74, z, u, 0.74, v, 0.24, ARC_CORE, fade, 0, Cut.Beam, hdr * 1.4);
    drawJaggedBolt(ctx, x, 0.74, z, u, 0.74, v, {
      width: 0.28, segments: ctx.low ? 6 : 11, amp: 0.22, forks: ctx.low ? 1 : 2, seed: x + z, fade, hdr: hdr * 1.15, color: ARC_VIOLET_BRIGHT,
    });
    // Twin tungsten-gold Mach shockfronts racing down the tunnel
    const mach = clamp01(t * 2.4);
    const mx = x + dx * mach, mz = z + dz * mach;
    q.deckRotated(Cut.Chevron, mx, mz, 1.35, 1.1, -a, ORD_TUNGSTEN, 0.9 * fade, t, hdr * 1.15);
    q.deck(Cut.Fault, u, v, 1.15, ORD_TUNGSTEN, 0.85 * fade, a, hdr);

    if (ctx.spawn3D) {
      if (ctx.cel) {
        spawnArcCelBolt(ctx.cel, x, 0.74, z, u, 0.74, v, x + z, 0.38, 0.36, 2, true);
        spawnOrdnanceCelRail(ctx.cel, x, z, u, v, x + z + 7, 0.40);
      }
      ctx.feedback.flash(x + dx * 0.35, 0.95, z + dz * 0.35, ARC_LIGHT_HEX, 21, 6.2, 0.24, 3);
      ctx.feedback.shock(x + dx * 0.2, z + dz * 0.2, 3.8, 0.68, 0.26);
      if (ctx.meshPool) {
        const ringCount = ctx.low ? 3 : 5;
        for (let i = 0; i < ringCount; i++) {
          const frac = (i + 0.5) / ringCount;
          const even = i % 2 === 0;
          ctx.meshPool.spawn({
            kind: 'vfx_shock_torus',
            x: x + dx * frac, y: 0.72, z: z + dz * frac,
            scale: [0.42, 1.0, 0.42], endScale: 0.96,
            rotX: 0, rotY: -a, rotZ: -Math.PI * 0.5,
            life: 0.32 + i * 0.03,
            color: even ? ORD_TUNGSTEN_HEX : ARC_SHELL_VIOLET_HEX,
            rimColor: even ? ARC_CORE_HEX : ARC_CYAN_BRIGHT_HEX,
            mode: ShellMode.Arc, fresnel: 1.9, hdr: 2.2, cover: 0.6, curve: 'snap',
          });
        }
        if (!ctx.low) spawnArcShards(ctx.meshPool, x + dx * 0.15, 0.68, z + dz * 0.15, 6, a, { angleCenter: a, halfArc: 0.55, spread: 7.5, color: ORD_TUNGSTEN_HEX, altColor: ARC_VIOLET_BRIGHT_HEX, gravity: -12 });
      }
    }
    return true;
  }

  return false;
}

/** Sparse shoulder static buildup cue for Thunderhead when travel charge > 65%. */
export function drawThunderheadChargeCue(
  ctx: ArcDrawContext,
  x: number,
  z: number,
  charge: number,
): void {
  if (charge < 0.65 || ctx.calm) return;
  if (ctx.time - lastThunderSpark < 0.12 && ctx.time >= lastThunderSpark) return;
  lastThunderSpark = ctx.time;
  const side = Math.sin(ctx.time * 17) >= 0 ? 1 : -1;
  ctx.batch.card(
    Cut.Glow,
    x + side * 0.34,
    1.58 + Math.sin(ctx.time * 11) * 0.08,
    z,
    0.16 + (charge - 0.65) * 0.2,
    0.16 + (charge - 0.65) * 0.2,
    charge >= 1 ? ARC_CORE : ARC_CYAN_BRIGHT,
    0.85,
    0,
    0,
    1.9,
  );
}
