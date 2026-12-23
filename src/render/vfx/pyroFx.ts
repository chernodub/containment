import * as T from 'three';
import type { BoonVisualMeta } from '../../game/roguelike/boonMeta';
import type { Form } from '../../game/roguelike/evolutions';
import { authoredVariation as noise } from '../abilities/GraphicLanguage';
import { BoonBatch, Cut } from './BoonBatch';
import { BOON_PALETTE } from './BoonPalette';
import { Cadence, type EscalationProfile } from './BoonEscalation';
import type { BoonMeshCurve, BoonMeshPool } from './BoonMeshPool';
import { ShellMode } from './VolumetricVfxShaders';
import type { HeroCelSink } from './heroCelFx';
import {
  spawnArcCelBolt,
  spawnPyroCelBurst,
  spawnPyroCelPillar,
  spawnPyroCelSweep,
  spawnPyroCelWhipArc,
} from './divisionCelFx';
import { UNIT } from '../abilities/types';
import { FRAGMENTATION_MIN_DOT, statValue } from '../../game/roguelike/boonStats';

const TAU = Math.PI * 2;
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const clamp01 = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t);
const fragmentHalfAngle = Math.acos(FRAGMENTATION_MIN_DOT);
const ventLength = statValue('flash-vent', 'tailLength', 1) / UNIT;

// Deep saturated solar gold-amber ramp (zero crimson, calibrated for AgX on warm decks).
export const SOLAR_CORE = new T.Color(0xffe082); // warm molten gold crest (never pastel white)
export const SOLAR_BODY = new T.Color(0xe67e00); // rich saturated solar gold-amber
export const SOLAR_AMBER = new T.Color(0xc95a00); // deep warm amber mid (G/R = 0.45)
export const SOLAR_OCHRE = new T.Color(0x7a3806); // deep inked ochre edge
export const SOLAR_CHAR = new T.Color(0x1e140d);
const ARC_VIOLET = new T.Color(0x8e4dff);
const ARC_CYAN = new T.Color(0x28c8f5);
const ARC_CORE = new T.Color(0xdceeff);
const ORD_TUNGSTEN = new T.Color(0xe09b28);
const ORD_STEEL = new T.Color(0x708aa6);
const ORD_CORE = new T.Color(0xffe4ad);
const LOG_EMERALD = new T.Color(0x24d6a8);
const LOG_MINT = new T.Color(0xc0ffec);

const SOLAR_CHAR_HEX = 0x1a120b;
const SOLAR_BODY_HEX = 0xe67e00;
const SOLAR_AMBER_HEX = 0xc95a00;
const SOLAR_CORE_HEX = 0xffcf5c;
const SOLAR_OCHRE_HEX = 0x7a3806;
const ARC_VIOLET_HEX = 0x8e4dff;
const ARC_CYAN_HEX = 0x28c8f5;
const ORD_TUNGSTEN_HEX = 0xe09b28;
const ORD_STEEL_HEX = 0x708aa6;
const LOG_EMERALD_HEX = 0x24d6a8;

const PYRO_BURST_IDS = new Set([
  'incendiary',
  'scavenger',
  'combustion',
  'volatile-remains',
  'fragmentation',
  'firestorm',
  'plasma-arc',
  'live-fuse',
  'meteor-slam',
  'comet-trail',
  'backdraft',
  'flash-vent',
]);

const PYRO_PROTOCOL_IDS = new Set([
  'firestorm',
  'plasma-arc',
  'live-fuse',
  'meteor-slam',
  'comet-trail',
  'backdraft',
  'flash-vent',
]);

const PYRO_SIG_IDS = new Set([
  'second-sun',
  'red-giant',
  'phoenix',
  'fire-whirl',
  'weapon-flare',
  'weapon-fuse',
  'weapon-daybreak',
  'arc-pyro',
  'breacher-pyro',
]);

export function isPyroBurstId(id?: string): boolean {
  return !!id && PYRO_BURST_IDS.has(id);
}
export function isPyroProtocolId(id?: string): boolean {
  return !!id && PYRO_PROTOCOL_IDS.has(id);
}
export function isPyroSigId(id?: string): boolean {
  return !!id && PYRO_SIG_IDS.has(id);
}
export function isPyroEvolutionForm(form: Form): boolean {
  return form === 'Flare' || form === 'Fuse' || form === 'Daybreak';
}

export interface PyroFeedbackSink {
  flash(x: number, y: number, z: number, color: number, intensity: number, radius: number, duration: number, priority: number): void;
  shock(x: number, z: number, radius: number, strength: number, duration: number, heat?: boolean): void;
}

export interface PyroDrawContext {
  batch: BoonBatch;
  meshPool?: BoonMeshPool;
  cel?: HeroCelSink;
  feedback: PyroFeedbackSink;
  time: number;
  low: boolean;
  calm: boolean;
  spawn3D: boolean;
}

export interface PyroBurstInput {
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
  meta?: BoonVisualMeta;
  protocol?: string;
}

export interface PyroStrokeInput {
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

// Track phoenix turnaround edge and periodic live light/heat pulses (zero allocations).
let phoenixWasReturning = false;
let lastSunPulse = -1;
let lastWhirlPulse = -1;
let lastPhoenixPulse = -1;

// Helper: spawn tumbling sculpted dark basalt/gunmetal slag chunks with glowing amber seams.
function spawnSlagShards(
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
  } = {},
): void {
  if (!pool || count <= 0) return;
  const spread = opts.spread ?? 4.2;
  const vyMin = opts.vyMin ?? 2.5;
  const vyMax = opts.vyMax ?? 5.4;
  const scale = opts.scale ?? 0.24;
  const life = opts.life ?? 0.56;
  const gravity = opts.gravity ?? -14.5;
  const color = opts.color ?? 0x2a2623;
  const rimColor = opts.rimColor ?? SOLAR_BODY_HEX;
  const hdr = opts.hdr ?? 2.25;
  for (let i = 0; i < count; i++) {
    const k = noise(seed + 1.9, i);
    const j = noise(seed + 7.3, i);
    const a =
      opts.angleCenter !== undefined && opts.halfArc !== undefined
        ? opts.angleCenter + ((i + 0.5) / count - 0.5) * 2 * opts.halfArc + (k - 0.5) * 0.22
        : i * 2.39996 + seed + k * 0.45;
    const spd = spread * (0.45 + 0.72 * k);
    const s = scale * (0.72 + 0.62 * j);
    const useAlt = opts.altColor !== undefined && i % 2 === 1;
    pool.spawn({
      kind: 'vfx_slag_chunk',
      x: x + Math.cos(a) * 0.18,
      y,
      z: z + Math.sin(a) * 0.18,
      vx: Math.cos(a) * spd,
      vy: vyMin + (vyMax - vyMin) * j,
      vz: Math.sin(a) * spd,
      gravity,
      scale: [s * 0.95, s * 1.05, s * 0.85],
      endScale: 0.32,
      rotX: a,
      rotY: i * 1.37 + seed,
      spinX: 6.2 * (i % 2 ? 1 : -1),
      spinY: 4.5,
      spinZ: 3.3,
      life: life * (0.82 + 0.34 * j),
      color: useAlt ? opts.altColor! : color,
      rimColor: useAlt ? (opts.altRim ?? rimColor) : rimColor,
      roughness: 0.44,
      metallic: 0.78,
      subsurface: 0.0,
      emissiveCore: 1.45,
      fresnel: 2.4,
      rimStrength: 0.9,
      scrollSpeed: 0.18,
      hdr,
      curve: 'burst',
    });
  }
}

// Helper: spawn low, razor-sharp Pyro heat shock torus (replaces cloudy polygonal vfx_blast_dome bubbles!).
function spawnPyroBlastDome(
  pool: BoonMeshPool | undefined,
  x: number,
  y: number,
  z: number,
  radius: number,
  _height: number,
  life: number,
  hdr: number,
  seed: number,
  opts: { color?: number; rimColor?: number; mode?: ShellMode; cover?: number; curve?: BoonMeshCurve; endScale?: number } = {},
): void {
  if (!pool) return;
  pool.spawn({
    kind: 'vfx_shock_torus',
    x,
    y: Math.max(0.14, y + 0.1),
    z,
    scale: Math.max(0.55, radius * 0.56),
    endScale: (opts.endScale ?? 1.26) * 1.48,
    rotY: seed * 2.1,
    spinY: 4.5,
    life,
    color: opts.color ?? 0xff9e1b,
    rimColor: opts.rimColor ?? 0xffd452,
    mode: opts.mode ?? ShellMode.Pyro,
    scrollU: 0.45,
    scrollV: 2.6,
    noiseScale: 2.1,
    dispAmp: 0.06,
    fresnel: 2.0,
    cover: opts.cover ?? 0.62,
    hdr: Math.min(2.4, hdr),
    curve: opts.curve ?? 'burst',
    seed: seed % 1,
  });
}

// Helper: spawn sculpted twisted volumetric flame funnel.
function spawnPyroFlameFunnel(
  pool: BoonMeshPool | undefined,
  x: number,
  y: number,
  z: number,
  radius: number,
  height: number,
  life: number,
  hdr: number,
  seed: number,
  opts: { color?: number; rimColor?: number; spinY?: number; curve?: BoonMeshCurve; endScale?: number } = {},
): void {
  if (!pool) return;
  pool.spawn({
    kind: 'vfx_flame_funnel',
    x,
    y,
    z,
    scale: [radius, height, radius],
    endScale: opts.endScale ?? 1.18,
    rotY: seed * 1.7,
    spinY: opts.spinY ?? 5.5,
    life,
    color: opts.color ?? SOLAR_BODY_HEX,
    rimColor: opts.rimColor ?? SOLAR_CORE_HEX,
    mode: ShellMode.Pyro,
    scrollU: 0.45,
    scrollV: 2.6,
    noiseScale: 2.1,
    dispAmp: 0.095,
    fresnel: 1.45,
    cover: 0.72,
    hdr: Math.min(2.45, hdr),
    curve: opts.curve ?? 'burst',
    seed: seed % 1,
  });
}

// Helper: spawn cracked obsidian volcanic molten core (solid 3D mass inside explosions).
function spawnPyroMoltenCore(
  pool: BoonMeshPool | undefined,
  x: number,
  y: number,
  z: number,
  scale: number,
  life: number,
  hdr: number,
  opts: { endScale?: number; color?: number; rimColor?: number; curve?: BoonMeshCurve; vy?: number; gravity?: number } = {},
): void {
  if (!pool) return;
  pool.spawn({
    kind: 'vfx_molten_core',
    x,
    y,
    z,
    vy: opts.vy ?? 0,
    gravity: opts.gravity ?? 0,
    scale,
    endScale: opts.endScale ?? 0.35,
    spinX: 3.5,
    spinY: 4.8,
    life,
    color: opts.color ?? 0x221610,
    rimColor: opts.rimColor ?? 0xffa81f,
    roughness: 0.46,
    metallic: 0.2,
    subsurface: 0.18,
    emissiveCore: 1.9,
    fresnel: 2.2,
    rimStrength: 0.85,
    scrollSpeed: 0.55,
    hdr: Math.min(2.55, hdr),
    curve: opts.curve ?? 'snap',
  });
}

// Helper: spawn radially pitched 3D curved flame licks (replaces flat 2D Cut.Crescent / Cut.Tongue bursts).
function spawnPyroFlameBurst(
  pool: BoonMeshPool | undefined,
  x: number,
  y: number,
  z: number,
  radius: number,
  count: number,
  seed: number,
  life: number,
  hdr: number,
  low: boolean,
  calm: boolean,
  opts: { color?: number; rimColor?: number; mode?: ShellMode; angleCenter?: number; halfArc?: number } = {},
): void {
  if (!pool) return;
  if (low) {
    spawnPyroFlameFunnel(pool, x, y, z, Math.max(0.45, radius * 0.46), Math.max(0.9, radius * 0.65), life * 0.85, hdr, seed, {
      color: opts.color,
      rimColor: opts.rimColor,
      spinY: calm ? 0 : 4.2,
    });
    return;
  }
  const n = Math.min(8, Math.max(2, count));
  for (let i = 0; i < n; i++) {
    const k = noise(seed + 3.1, i);
    const a =
      opts.angleCenter !== undefined && opts.halfArc !== undefined
        ? opts.angleCenter + ((i + 0.5) / n - 0.5) * 2 * opts.halfArc + (k - 0.5) * 0.2
        : seed + (i * TAU) / n + (k - 0.5) * 0.34;
    const r = radius * (0.28 + 0.38 * k);
    const s = Math.max(0.42, Math.min(1.35, radius * (0.34 + 0.16 * k)));
    pool.spawn({
      kind: 'vfx_flame_lick',
      x: x + Math.cos(a) * r,
      y: y + 0.04,
      z: z + Math.sin(a) * r,
      vx: calm ? 0 : Math.cos(a) * (1.8 + k * 2.2),
      vy: calm ? 0 : 0.45 + k * 0.75,
      vz: calm ? 0 : Math.sin(a) * (1.8 + k * 2.2),
      scale: [s * 0.92, s * 1.18, s * 0.92],
      endScale: 1.32,
      rotX: 0.42 + k * 0.42,
      rotY: Math.PI * 0.5 - a,
      rotZ: (i % 2 ? 1 : -1) * 0.22,
      spinX: calm ? 0 : 0.8,
      life: life * (0.82 + 0.32 * k),
      color: opts.color ?? (i % 3 === 0 ? SOLAR_BODY_HEX : 0xd96000),
      rimColor: opts.rimColor ?? SOLAR_CORE_HEX,
      mode: opts.mode ?? ShellMode.Pyro,
      scrollU: 0.28,
      scrollV: 2.75,
      noiseScale: 2.0,
      dispAmp: 0.085,
      fresnel: 1.35,
      cover: 0.74,
      hdr: Math.min(2.45, hdr),
      curve: 'burst',
      seed: (seed * 0.17 + i * 0.31) % 1,
    });
  }
}

// Helper: draw parabolic solar arc between (x,z) and (u,v) for Ember Relay / Torch Pass.
function drawParabolicArc(
  q: BoonBatch,
  pool: BoonMeshPool | undefined,
  x: number,
  y0: number,
  z: number,
  u: number,
  y1: number,
  v: number,
  apexH: number,
  t: number,
  fade: number,
  hdr: number,
  low: boolean,
  calm: boolean,
  segments: number,
  withBead: boolean,
): void {
  const headT = calm ? 1 : clamp01(easeOut(t * 1.65));
  const tailT = calm ? 0 : Math.max(0, headT - 0.68);
  const steps = Math.max(2, segments);
  let px = x + (u - x) * tailT;
  let pz = z + (v - z) * tailT;
  let py = y0 + (y1 - y0) * tailT + 4 * tailT * (1 - tailT) * apexH;
  const hScale = Math.min(1.25, hdr * 0.55);
  for (let i = 1; i <= steps; i++) {
    const f = tailT + ((headT - tailT) * i) / steps;
    const nx = x + (u - x) * f;
    const nz = z + (v - z) * f;
    const ny = y0 + (y1 - y0) * f + 4 * f * (1 - f) * apexH;
    const prog = i / steps;
    const w = 0.032 + 0.085 * prog * prog;
    const col = prog > 0.78 ? SOLAR_CORE : prog > 0.35 ? SOLAR_BODY : SOLAR_OCHRE;
    q.line(px, py, pz, nx, ny, nz, w, col, fade * (0.55 + 0.45 * prog), f * 2, Cut.Beam, (1.1 + 0.42 * prog) * hScale);
    px = nx;
    py = ny;
    pz = nz;
  }
  q.card(Cut.Glow, px, py, pz, 0.34, 0.34, SOLAR_CORE, fade * 0.85, 0, 0, 1.45 * hScale);
  if (withBead && !low && !calm && pool) {
    pool.pushImmediate({
      kind: 'vfx_molten_core',
      x: px,
      y: py,
      z: pz,
      scale: 0.16,
      rotY: t * 9,
      color: 0x221610,
      rimColor: SOLAR_CORE_HEX,
      roughness: 0.44,
      metallic: 0.2,
      emissiveCore: 2.0,
      hdr: 2.2,
    });
  }
}

// ============================================================================
// Category C, D, E, J: Pyro Bursts & Cross-Links
// ============================================================================

export function drawPyroBurst(ctx: PyroDrawContext, b: PyroBurstInput, esc: EscalationProfile): boolean {
  const id = b.meta?.id ?? b.protocol;
  if (!id || !isPyroBurstId(id)) return false;
  if (b.linked) return drawPyroLink(ctx, b, 64, esc);

  const q = ctx.batch;
  const pool = ctx.meshPool;
  const { x, z, t, seed, angle } = b;
  const fade = 1 - t * t;
  const form = b.meta?.form;
  const rawR = b.radius || 2.4;
  const r = rawR * esc.scale;
  const snap = Cadence.impactSnap(t);
  const low = ctx.low;
  const calm = ctx.calm;

  // ── Category E1: Singular Capstone FIRESTORM (True 3D volumetric vortex + flame funnel + molten core) ──
  if (id === 'firestorm') {
    // Lightweight cinder-pool tick owned by Firestorm (never spawn a full capstone eruption on ticks).
    if (b.radius <= 0.5) {
      q.card(Cut.Glow, x, 0.58, z, 0.34 * esc.scale, 0.34 * esc.scale, SOLAR_CORE, Math.max(0, 1 - t * 2.4) * 0.75, 0, 0, 1.35 * esc.hdr);
      if (ctx.spawn3D && pool) {
        spawnPyroFlameFunnel(pool, x, 0.04, z, 0.32 * esc.scale, 0.78 * esc.scale, 0.36, 2.1 * esc.hdr, seed);
      }
      return true;
    }
    const colR = Math.min(low ? 2.4 : 2.9, Math.max(2.0, r));
    // Ground contact solar corona halo + subtle glow
    q.deck(Cut.Corona, x, z, colR * (0.42 + 0.58 * easeOut(t)), SOLAR_BODY, fade * 0.72, t * 2.2, 1.25);
    q.card(Cut.Glow, x, 0.65, z, colR * 0.32, colR * 0.32, SOLAR_CORE, Math.max(0, 1 - t * 2.4) * 0.65, 0, 0, 1.45);
    // 3D sculpted swirling vortex + rising twisted flame funnel + hollow crackling dome + molten core + slag chunks
    if (ctx.spawn3D) {
      if (ctx.cel) spawnPyroCelPillar(ctx.cel, x, z, colR, 3.8 * esc.scale, seed, 3);
      ctx.feedback.flash(x, 1.4, z, SOLAR_CORE_HEX, 24 * esc.light, 9.5, 0.36, 4);
      ctx.feedback.shock(x, z, colR * 1.15, 0.78, 0.52, true);
      if (pool) {
        pool.spawn({
          kind: 'vfx_vortex_funnel',
          x,
          y: 0.04,
          z,
          scale: [colR * 0.62, 2.55, colR * 0.62],
          endScale: 1.22,
          rotY: seed,
          spinY: calm ? 0 : 8.5,
          life: 0.62 * esc.linger,
          color: SOLAR_BODY_HEX,
          rimColor: SOLAR_CORE_HEX,
          mode: ShellMode.Pyro,
          scrollU: 0.9,
          scrollV: 2.7,
          noiseScale: 2.2,
          dispAmp: 0.09,
          fresnel: 1.5,
          cover: 0.72,
          hdr: 2.3,
          curve: 'burst',
          seed: seed % 1,
        });
        spawnPyroFlameFunnel(pool, x, 0.04, z, colR * 0.42, 2.9, 0.58 * esc.linger, 2.4, seed + 0.37, { spinY: calm ? 0 : -6.2 });
        spawnPyroBlastDome(pool, x, 0.04, z, colR * 0.76, colR * 0.52, 0.48 * esc.linger, 2.25, seed + 0.71, { cover: 0.48 });
        spawnPyroMoltenCore(pool, x, 0.42, z, 0.42 * esc.scale, 0.52 * esc.linger, 2.45, { endScale: 0.45 });
        spawnPyroFlameBurst(pool, x, 0.08, z, colR * 0.9, low ? 2 : 6, seed, 0.48 * esc.linger, 2.35, low, calm);
        const ringCount = low ? 1 : 2;
        for (let i = 0; i < ringCount; i++) {
          pool.spawn({
            kind: 'vfx_shock_torus',
            x,
            y: 0.28 + i * 0.62,
            z,
            vy: calm ? 0 : 4.2 + i * 0.75,
            scale: 0.85 + i * 0.18,
            endScale: 1.75 + i * 0.22,
            spinY: (i % 2 ? -1 : 1) * (calm ? 0 : 10),
            life: (0.48 + i * 0.08) * esc.linger,
            color: SOLAR_BODY_HEX,
            rimColor: SOLAR_CORE_HEX,
            mode: ShellMode.Pyro,
            scrollU: 0.42,
            scrollV: 2.6,
            noiseScale: 2.0,
            dispAmp: 0.06,
            fresnel: 2.2,
            cover: 0.56,
            hdr: 2.3,
            curve: 'burst',
          });
        }
        if (!low) {
          spawnSlagShards(pool, x, 0.3, z, Math.round(9 * esc.density), seed, {
            spread: colR * 1.45,
            vyMin: 3.5,
            vyMax: 7.5,
            scale: 0.30,
            life: 0.72 * esc.linger,
            gravity: -15,
          });
        }
      }
    }
    return true;
  }

  // ── Category C1: INCENDIARY weapon core ──
  if (id === 'incendiary') {
    if (b.radius > 0.5) {
      // Cinder flare burst: compact volumetric flame funnel + crackling dome + radial flame licks
      q.deck(Cut.Corona, x, z, r * easeOut(t), SOLAR_BODY, fade * 0.65, seed + t * 1.5, 1.35 * esc.hdr);
      q.card(Cut.Glow, x, 0.55, z, 0.42 * esc.scale, 0.42 * esc.scale, SOLAR_CORE, Math.max(0, 1 - t * 2.4) * 0.7, 0, 0, 1.4 * esc.hdr);
      if (ctx.spawn3D && pool) {
        spawnPyroBlastDome(pool, x, 0.04, z, Math.min(1.65, r * 0.72), Math.min(1.05, r * 0.48), 0.34, 2.2 * esc.hdr, seed);
        if (esc.step >= 2) spawnPyroFlameBurst(pool, x, 0.08, z, r * 0.72, 4, seed, 0.36, 2.25 * esc.hdr, low, calm);
      }
      return true;
    }
    // Single crisp 3D flame lick + micro core glint + 2 rising spark beads
    if (ctx.spawn3D && pool) {
      if (low) {
        spawnPyroFlameFunnel(pool, x, 0.14, z, 0.24 * esc.scale, 0.62 * esc.scale, 0.26, 2.15 * esc.hdr, seed);
      } else {
        spawnPyroFlameBurst(pool, x, 0.38, z, 0.42 * esc.scale, 2, seed, 0.28, 2.25 * esc.hdr, false, calm);
      }
    }
    q.card(Cut.Glow, x, 0.78, z, 0.28 * esc.scale, 0.28 * esc.scale, SOLAR_CORE, Math.max(0, 1 - t * 2.6) * 0.8, 0, 0, 1.55 * esc.hdr);
    const sparkCount = low ? 1 : 2;
    for (let i = 0; i < sparkCount; i++) {
      const k = noise(seed + 4.4, i);
      const a = seed + i * 2.1;
      q.card(
        Cut.Pearl,
        x + Math.cos(a) * (0.14 + 0.35 * t * k),
        0.72 + (0.65 + 0.45 * k) * easeOut(t),
        z + Math.sin(a) * (0.14 + 0.35 * t * k),
        0.048,
        0.072,
        SOLAR_CORE,
        fade,
        0,
        0,
        1.85 * esc.hdr,
      );
    }
    return true;
  }

  // ── Category D1: SCAVENGER / Kindling Form A (Slow Burn carrier crown) ──
  if (id === 'scavenger') {
    q.card(Cut.Corona, x, 1.42, z, 0.58 * esc.scale, 0.58 * esc.scale, SOLAR_BODY, fade * 0.75, 0, t * 2, 1.45 * esc.hdr);
    q.card(Cut.Glow, x, 1.42, z, 0.28 * esc.scale, 0.28 * esc.scale, SOLAR_CORE, fade * 0.72, 0, 0, 1.5 * esc.hdr);
    if (ctx.spawn3D && !low && pool) {
      pool.spawn({
        kind: 'vfx_shock_torus',
        x,
        y: 1.45,
        z,
        scale: 0.45,
        endScale: 1.15,
        rotX: Math.PI / 2,
        spinY: calm ? 0 : 4,
        life: 0.52,
        color: SOLAR_BODY_HEX,
        rimColor: SOLAR_CORE_HEX,
        mode: ShellMode.Pyro,
        fresnel: 2.2,
        cover: 0.56,
        hdr: 2.2,
        curve: 'hold',
      });
    }
    return true;
  }

  // ── Category D2: COMBUSTION — Form A (Contact Burn) vs Form B (Distant Spark) ──
  if (id === 'combustion') {
    const isB = form === 'b';
    const blastR = Math.min(low ? 2.2 : 2.6, Math.max(1.85, r));
    if (isB && t < 0.28) {
      const hasOrigin = Math.hypot(b.u - x, b.v - z) > 0.25;
      const sx = hasOrigin ? b.u : x - Math.cos(angle) * 2.8;
      const sz = hasOrigin ? b.v : z - Math.sin(angle) * 2.8;
      const spearT = easeOut(clamp01(t / 0.22));
      const hx = sx + (x - sx) * spearT;
      const hz = sz + (z - sz) * spearT;
      q.line(sx, 0.92, sz, hx, 0.92, hz, 0.16, SOLAR_CORE, 1 - t * 2.4, t * 4, Cut.Beam, 2.2 * esc.hdr);
      q.card(Cut.Chevron, hx, 0.92, hz, 0.46, 0.42, SOLAR_BODY, 1 - t * 2.2, angle, t, 1.9 * esc.hdr);
    }
    q.deck(Cut.Corona, x, z, blastR * 0.86 * easeOut(clamp01(t * 1.65)), SOLAR_BODY, fade * 0.72, t * 2.1, 1.2);
    q.card(Cut.Glow, x, 0.58, z, blastR * 0.24 * (0.75 + 0.35 * snap), blastR * 0.24 * (0.75 + 0.35 * snap), SOLAR_CORE, Math.max(0, 1 - t * 2.3) * 0.72, 0, 0, 1.48);
    if (isB && !low) {
      for (let i = 0; i < 4; i++) {
        const a = seed + i * 1.05;
        q.card(Cut.Pearl, x + Math.cos(a) * (0.4 + 0.8 * t), 0.7 + (1.4 + 0.6 * (i % 2)) * easeOut(t), z + Math.sin(a) * (0.4 + 0.8 * t), 0.06, 0.09, SOLAR_CORE, fade, 0, 0, 1.5);
      }
    }
    if (ctx.spawn3D) {
      if (ctx.cel) spawnPyroCelBurst(ctx.cel, x, z, blastR, seed, esc.step, true, isB ? 1.05 : 0.92);
      ctx.feedback.flash(x, 0.9, z, isB ? SOLAR_CORE_HEX : 0xffb440, (isB ? 13 : 14) * esc.light, blastR * 2.0, 0.24, 2);
      ctx.feedback.shock(x, z, blastR * 1.15, isB ? 0.48 : 0.55, 0.4, true);
      if (pool) {
        spawnPyroBlastDome(pool, x, 0.04, z, blastR * 0.66, blastR * 0.48, 0.40 * esc.linger, 2.25 * esc.hdr, seed, { cover: 0.48 });
        spawnPyroFlameFunnel(pool, x, 0.04, z, blastR * 0.34, blastR * 0.68, 0.42 * esc.linger, 2.3 * esc.hdr, seed + 0.21);
        spawnPyroFlameBurst(pool, x, 0.1, z, blastR * 0.82, isB ? 4 : 6, seed, 0.40 * esc.linger, 2.3 * esc.hdr, low, calm);
        if (!low) {
          spawnPyroMoltenCore(pool, x, 0.46, z, isB ? 0.36 : 0.30, 0.34 * esc.linger, 2.35, { endScale: 0.45 });
          spawnSlagShards(pool, x, 0.32, z, Math.round((isB ? 5 : 7) * esc.density), seed, {
            spread: blastR * 1.35,
            vyMin: 2.5,
            vyMax: 5.2,
            scale: 0.26,
            life: 0.58 * esc.linger,
          });
        }
      }
    }
    return true;
  }

  // ── Category D3: VOLATILE REMAINS — Form A (Short Fuse 95u) vs Form B (Dash Fuse 165u) ──
  if (id === 'volatile-remains') {
    const isB = form === 'b';
    const blastR = isB ? Math.min(low ? 2.6 : 3.2, Math.max(2.6, r)) : Math.min(low ? 2.0 : 2.4, Math.max(1.9, r));
    q.deck(Cut.Corona, x, z, blastR * 0.88 * easeOut(clamp01(t * 1.5)), SOLAR_BODY, fade * 0.74, t * 2.2, 1.22);
    q.card(Cut.Glow, x, 0.62, z, blastR * 0.26, blastR * 0.26, SOLAR_CORE, Math.max(0, 1 - t * 2.2) * 0.72, 0, 0, 1.48);
    if (ctx.spawn3D) {
      if (ctx.cel) spawnPyroCelBurst(ctx.cel, x, z, blastR, seed, isB ? 3 : (esc.step === 0 ? 1 : esc.step), true, isB ? 1.08 : 0.88);
      ctx.feedback.flash(x, 0.95, z, isB ? SOLAR_CORE_HEX : SOLAR_BODY_HEX, (isB ? 18 : 12) * esc.light, blastR * 1.9, isB ? 0.28 : 0.2, isB ? 3 : 2);
      ctx.feedback.shock(x, z, blastR, isB ? 0.58 : 0.42, isB ? 0.42 : 0.32, true);
      if (pool) {
        spawnPyroMoltenCore(pool, x, 0.42, z, isB ? 0.44 : 0.34, isB ? 0.48 : 0.38, 2.45, { endScale: 0.35 });
        spawnPyroFlameFunnel(pool, x, 0.04, z, blastR * 0.36, blastR * (isB ? 0.82 : 0.62), isB ? 0.50 : 0.40, 2.35, seed);
        spawnPyroBlastDome(pool, x, 0.04, z, blastR * 0.72, blastR * 0.46, isB ? 0.44 : 0.36, 2.25, seed + 0.4, { cover: 0.48 });
        if (isB) {
          spawnPyroFlameBurst(pool, x, 0.1, z, blastR * 0.88, 6, seed, 0.44, 2.35, low, calm);
        }
        if (!low) {
          if (isB) {
            pool.spawn({
              kind: 'vfx_shock_torus',
              x,
              y: 0.34,
              z,
              scale: 0.65,
              endScale: blastR * 0.92 / 0.65,
              spinY: 2.4,
              life: 0.38,
              color: SOLAR_BODY_HEX,
              rimColor: SOLAR_CORE_HEX,
              mode: ShellMode.Pyro,
              fresnel: 2.2,
              cover: 0.56,
              hdr: 2.25,
              curve: 'burst',
            });
          }
          spawnSlagShards(pool, x, 0.35, z, isB ? 10 : 6, seed, {
            spread: blastR * 1.25,
            vyMin: 2.8,
            vyMax: isB ? 6.4 : 4.8,
            scale: isB ? 0.30 : 0.24,
            life: 0.58,
          });
        }
      }
    }
    return true;
  }

  // ── Category D4: FRAGMENTATION — Form A (Through Spray ±32°) vs Form B (Side Spray ±90°) vs Legacy (±69.5°) ──
  if (id === 'fragmentation') {
    const isB = form === 'b';
    const isA = form === 'a';
    const reach = Math.max(3.2, r * 0.78);
    q.card(Cut.Glow, x, 0.68, z, 0.45 * esc.scale, 0.45 * esc.scale, SOLAR_CORE, Math.max(0, 1 - t * 2.5) * 0.7, 0, 0, 1.48);
    const sweep = easeOut(clamp01(t * 2.2));
    if (isB) {
      for (let side = -1; side <= 1; side += 2) {
        const wa = angle + side * (Math.PI / 2);
        const halfW = Math.PI / 4;
        const streakCount = low ? 4 : 7;
        for (let i = 0; i < streakCount; i++) {
          const sa = wa + ((i + 0.5) / streakCount - 0.5) * 2 * halfW;
          const len = reach * (0.62 + 0.38 * noise(seed + side, i)) * sweep;
          q.line(x + Math.cos(sa) * 0.2, 0.58, z + Math.sin(sa) * 0.2, x + Math.cos(sa) * len, 0.45, z + Math.sin(sa) * len, 0.08 + (i % 2) * 0.05, i % 3 === 0 ? SOLAR_CORE : SOLAR_BODY, fade * 0.92, 1, Cut.Strand, 1.45);
        }
        if (ctx.spawn3D && pool) {
          spawnPyroFlameBurst(pool, x, 0.14, z, reach * 0.58, 3, seed + side * 5, 0.34, 2.3, low, calm, {
            angleCenter: wa,
            halfArc: halfW * 0.85,
          });
          if (!low) {
            spawnSlagShards(pool, x, 0.62, z, Math.round(4 * esc.density), seed + side * 7, {
              spread: reach * 2.1,
              vyMin: 1.4,
              vyMax: 3.1,
              scale: 0.24,
              life: 0.38,
              gravity: -8,
              angleCenter: wa,
              halfArc: halfW,
            });
          }
        }
      }
    } else {
      const halfArc = isA ? (32 * Math.PI) / 180 : fragmentHalfAngle;
      const dx = Math.cos(angle);
      const dz = Math.sin(angle);
      const streakCount = low ? 5 : 9;
      for (let i = 0; i < streakCount; i++) {
        const sa = angle + ((i + 0.5) / streakCount - 0.5) * 2 * halfArc;
        const len = reach * (0.68 + 0.32 * noise(seed, i)) * sweep;
        q.line(x + Math.cos(sa) * 0.2, 0.58, z + Math.sin(sa) * 0.2, x + Math.cos(sa) * len, 0.45, z + Math.sin(sa) * len, 0.08 + (i % 2) * 0.05, i % 3 === 0 ? SOLAR_CORE : SOLAR_BODY, fade * 0.94, 1, Cut.Strand, 1.48);
      }
      if (isA) {
        q.deckRotated(Cut.Cinder, x + dx * reach * 0.44, z + dz * reach * 0.44, reach * 0.42, reach * 0.24, -angle, SOLAR_BODY, fade * 0.54, Math.abs(seed), 1.15);
      }
      if (ctx.spawn3D && pool) {
        spawnPyroFlameBurst(pool, x, 0.14, z, reach * 0.64, isA ? 4 : 5, seed, 0.36, 2.3, low, calm, {
          angleCenter: angle,
          halfArc,
        });
        if (!low) {
          spawnSlagShards(pool, x, 0.62, z, Math.round((isA ? 7 : 6) * esc.density), seed, {
            spread: reach * 2.2,
            vyMin: 1.5,
            vyMax: 3.4,
            scale: 0.25,
            life: 0.42,
            gravity: -8,
            angleCenter: angle,
            halfArc,
          });
        }
      }
    }
    if (ctx.spawn3D) ctx.feedback.flash(x, 0.8, z, SOLAR_BODY_HEX, 11 * esc.light, 4.5, 0.18, 2);
    return true;
  }

  // ── Category J: Pyro Cross-Links ──
  return drawPyroProtocol(ctx, b, esc);
}

export function drawPyroProtocol(ctx: PyroDrawContext, b: PyroBurstInput, esc: EscalationProfile): boolean {
  const id = b.meta?.id ?? b.protocol;
  if (!id || !isPyroProtocolId(id)) return false;
  if (id === 'firestorm') {
    return drawPyroBurst(ctx, { ...b, meta: { ...b.meta, id: 'firestorm', tier: 4 } }, esc);
  }
  const q = ctx.batch;
  const pool = ctx.meshPool;
  const { x, z, t, seed, angle } = b;
  const fade = 1 - t * t;
  const r = Math.max(2.2, (b.radius || 2.6) * esc.scale);
  const dx = Math.cos(angle);
  const dz = Math.sin(angle);
  const low = ctx.low;
  const calm = ctx.calm;

  // J1: PLASMA ARC (Pyro × Arc)
  if (id === 'plasma-arc') {
    q.deck(Cut.Corona, x, z, r * 1.04 * easeOut(t), ARC_VIOLET, fade * 0.7, t * 2.4, 1.32);
    q.deck(Cut.Corona, x, z, r * 0.7 * easeOut(t), SOLAR_BODY, fade * 0.74, -t * 2.1, 1.32);
    q.card(Cut.Glow, x, 0.78, z, r * 0.28, r * 0.28, SOLAR_CORE, Math.max(0, 1 - t * 2.2) * 0.72, 0, 0, 1.48);
    if (ctx.spawn3D) {
      if (ctx.cel) {
        spawnPyroCelBurst(ctx.cel, x, z, r, seed, 2, true, 0.92);
        spawnArcCelBolt(ctx.cel, x - 1.2, 0.82, z - 0.6, x + 1.2, 0.82, z + 0.6, seed + 5, 0.30, 0.34, 1, true);
      }
      ctx.feedback.flash(x, 0.9, z, SOLAR_BODY_HEX, 16 * esc.light, 6.2, 0.24, 3);
      ctx.feedback.shock(x, z, r, 0.62, 0.4, true);
      if (pool) {
        spawnPyroBlastDome(pool, x, 0.04, z, r * 0.62, r * 0.46, 0.36, 2.25, seed, {
          color: ARC_VIOLET_HEX,
          rimColor: SOLAR_BODY_HEX,
          mode: ShellMode.Arc,
          cover: 0.48,
        });
        if (!low) {
          spawnPyroMoltenCore(pool, x, 0.56, z, 0.36, 0.34, 2.4, {
            color: 0x1d1b28,
            rimColor: SOLAR_BODY_HEX,
            endScale: 0.55,
          });
          pool.spawn({
            kind: 'vfx_shock_torus',
            x,
            y: 0.46,
            z,
            scale: 0.5,
            endScale: 2.2 / 0.5,
            rotX: 0.38,
            spinY: 4.5,
            life: 0.38,
            color: SOLAR_BODY_HEX,
            rimColor: ARC_CYAN_HEX,
            mode: ShellMode.Arc,
            fresnel: 2.2,
            cover: 0.56,
            hdr: 2.3,
            curve: 'burst',
          });
        }
      }
    }
    return true;
  }

  // J2: LIVE FUSE (Pyro × Arc)
  if (id === 'live-fuse') {
    const snap = clamp01(t / 0.22);
    if (t < 0.24) {
      q.deck(Cut.Reticle, x, z, r * (1.0 - 0.3 * snap), snap > 0.5 ? SOLAR_BODY : ARC_VIOLET, 0.92, snap, 1.85 * esc.hdr);
    }
    q.deck(Cut.Corona, x, z, r * easeOut(t), ARC_CYAN, fade * 0.65, t * 2.5, 1.45 * esc.hdr);
    q.deck(Cut.Corona, x, z, r * 0.74 * easeOut(t), SOLAR_BODY, fade * 0.74, -t * 1.9, 1.45 * esc.hdr);
    q.card(Cut.Glow, x, 0.78, z, r * 0.28, r * 0.28, SOLAR_CORE, Math.max(0, 1 - t * 2.0) * 0.72, 0, 0, 1.55 * esc.hdr);
    if (ctx.spawn3D) {
      if (ctx.cel) {
        spawnPyroCelBurst(ctx.cel, x, z, r, seed, 2, true, 0.88);
        spawnArcCelBolt(ctx.cel, x, 0.86, z - r * 0.6, x, 0.86, z + r * 0.6, seed + 9, 0.26, 0.30, 1, false);
      }
      ctx.feedback.flash(x, 0.9, z, SOLAR_BODY_HEX, 15 * esc.light, 5.5, 0.22, 3);
      ctx.feedback.shock(x, z, r, 0.5, 0.3, false);
      if (pool) {
        spawnPyroBlastDome(pool, x, 0.04, z, r * 0.6, r * 0.42, 0.32, 2.25, seed, {
          color: ARC_VIOLET_HEX,
          rimColor: SOLAR_CORE_HEX,
          mode: ShellMode.Arc,
          cover: 0.46,
        });
        if (!low) {
          pool.spawn({
            kind: 'vfx_shock_torus',
            x,
            y: 0.56,
            z,
            scale: 1.45,
            endScale: 0.28,
            life: 0.22,
            color: ARC_VIOLET_HEX,
            rimColor: SOLAR_CORE_HEX,
            mode: ShellMode.Arc,
            fresnel: 2.2,
            cover: 0.56,
            hdr: 2.35,
            curve: 'implode',
          });
        }
      }
    }
    return true;
  }

  // J3: METEOR SLAM (Pyro × Ordnance)
  if (id === 'meteor-slam') {
    q.deck(Cut.Fault, x, z, r * easeOut(clamp01(t * 1.8)), ORD_TUNGSTEN, fade * 0.88, seed, 1.45 * esc.hdr);
    q.deck(Cut.Corona, x, z, r * 0.88 * easeOut(t), SOLAR_BODY, fade * 0.72, t * 2, 1.4 * esc.hdr);
    q.deck(Cut.Cinder, x, z, r * 0.78, SOLAR_BODY, fade * 0.68, Math.abs(seed), 1.25 * esc.hdr);
    q.card(Cut.Glow, x, 0.75, z, r * 0.32, r * 0.32, ORD_CORE, Math.max(0, 1 - t * 2.2) * 0.7, 0, 0, 1.5 * esc.hdr);
    q.deckRotated(Cut.Chevron, x + dx * r * 0.35, z + dz * r * 0.35, r * 0.68, r * 0.62, -angle, ORD_TUNGSTEN, fade * 0.86, t, 1.45 * esc.hdr);
    if (ctx.spawn3D) {
      if (ctx.cel) spawnPyroCelPillar(ctx.cel, x, z, Math.max(1.8, r), 3.4, seed, 3);
      ctx.feedback.flash(x, 1.0, z, SOLAR_BODY_HEX, 20 * esc.light, 7.5, 0.28, 3);
      ctx.feedback.shock(x, z, r * 1.1, 0.78, 0.42, false);
      ctx.feedback.shock(x, z, r, 0.55, 0.45, true);
      if (pool) {
        spawnPyroMoltenCore(pool, x, 0.44, z, 0.44, 0.44, 2.45, { color: 0x24201e, rimColor: ORD_TUNGSTEN_HEX, endScale: 0.45 });
        spawnPyroBlastDome(pool, x, 0.04, z, r * 0.72, r * 0.48, 0.42, 2.25, seed, { cover: 0.48 });
        spawnPyroFlameBurst(pool, x, 0.1, z, r * 0.88, 6, seed, 0.42, 2.3, low, calm);
        if (!low) {
          pool.spawn({
            kind: 'vfx_shock_torus',
            x,
            y: 0.28,
            z,
            scale: 0.6,
            endScale: r / 0.6,
            spinY: 2.0,
            life: 0.42,
            color: ORD_TUNGSTEN_HEX,
            rimColor: SOLAR_BODY_HEX,
            mode: ShellMode.Ordnance,
            fresnel: 2.1,
            cover: 0.56,
            hdr: 2.3,
            curve: 'burst',
          });
          spawnSlagShards(pool, x, 0.4, z, Math.round(10 * esc.density), seed, {
            spread: r * 1.35,
            vyMin: 3.5,
            vyMax: 6.8,
            scale: 0.28,
            life: 0.62,
            gravity: -16,
            color: 0x2e343d,
            rimColor: ORD_TUNGSTEN_HEX,
            altColor: 0x221b16,
            altRim: SOLAR_BODY_HEX,
            hdr: 2.25,
          });
        }
      }
    }
    return true;
  }

  // J4: COMET TRAIL (Pyro × Ordnance)
  if (id === 'comet-trail') {
    const len = 4.6 * esc.scale;
    const sweep = calm ? 1 : easeOut(clamp01(t * 2.2));
    q.deckRotated(Cut.Chevron, x + dx * 0.6, z + dz * 0.6, 1.5, 1.25, -angle, SOLAR_CORE, fade * 0.9, t, 1.65 * esc.hdr);
    q.line(x, 0.42, z, x + dx * len * sweep, 0.42, z + dz * len * sweep, 0.34, ORD_TUNGSTEN, fade * 0.85, t * 4, Cut.Beam, 1.6 * esc.hdr);
    q.line(x, 0.48, z, x + dx * len * sweep, 0.48, z + dz * len * sweep, 0.16, SOLAR_CORE, fade * 0.9, t * 5, Cut.Beam, 1.85 * esc.hdr);
    if (ctx.spawn3D) {
      if (ctx.cel) {
        spawnPyroCelWhipArc(ctx.cel, x, z, x + dx * len, z + dz * len, seed, 0.44, 0.85, 0.42);
        spawnPyroCelBurst(ctx.cel, x + dx * len * 0.55, z + dz * len * 0.55, 1.8, seed + 3, 2, true, 0.86);
      }
      ctx.feedback.flash(x, 0.9, z, 0xf5c469, 14 * esc.light, 5.5, 0.22, 3);
      ctx.feedback.shock(x, z, 3.0, 0.5, 0.4, true);
      if (pool) {
        pool.spawn({
          kind: 'vfx_shock_wedge',
          x,
          y: 0.56,
          z,
          vx: dx * 8,
          vz: dz * 8,
          scale: [0.85, 0.95, 1.4],
          endScale: 1.22,
          rotY: Math.PI * 0.5 - angle,
          life: 0.36,
          color: SOLAR_BODY_HEX,
          rimColor: SOLAR_CORE_HEX,
          mode: ShellMode.Pyro,
          fresnel: 1.85,
          cover: 0.62,
          hdr: 2.35,
          curve: 'snap',
        });
        if (!low) {
          spawnPyroMoltenCore(pool, x + dx * 0.4, 0.62, z + dz * 0.4, 0.28, 0.34, 2.35, { endScale: 0.35 });
          spawnPyroFlameBurst(pool, x + dx * len * 0.45, 0.12, z + dz * len * 0.45, 1.4, 3, seed, 0.34, 2.25, false, calm, {
            angleCenter: angle + Math.PI,
            halfArc: 0.85,
          });
        }
      }
    }
    return true;
  }

  // J5: BACKDRAFT (Pyro × Logistics — split-wake suction -> eruption)
  if (id === 'backdraft') {
    q.deck(Cut.Corona, x, z, r * 1.02 * easeOut(t), LOG_EMERALD, fade * 0.66, t * 2, 1.35 * esc.hdr);
    q.deck(Cut.Corona, x, z, r * 0.72 * easeOut(t), SOLAR_BODY, fade * 0.74, -t * 2.2, 1.4 * esc.hdr);
    for (let side = -1; side <= 1; side += 2) {
      const px = -dz * side;
      const pz = dx * side;
      const s = 1 - Math.min(1, t / 0.24);
      if (t < 0.24) {
        q.deckRotated(Cut.Chevron, x + px * (0.7 + 0.9 * s), z + pz * (0.7 + 0.9 * s), 0.78, 0.62, -angle + Math.PI, LOG_EMERALD, 0.85, t, 1.45 * esc.hdr);
      }
    }
    if (ctx.spawn3D) {
      if (ctx.cel) spawnPyroCelBurst(ctx.cel, x, z, r, seed, 2, true, 0.96);
      ctx.feedback.flash(x, 0.9, z, SOLAR_BODY_HEX, 16 * esc.light, 6.2, 0.24, 3);
      ctx.feedback.shock(x, z, r, 0.65, 0.44, true);
      if (pool) {
        for (let side = -1; side <= 1; side += 2) {
          const px = -dz * side;
          const pz = dx * side;
          spawnPyroFlameFunnel(pool, x + px * 0.95, 0.06, z + pz * 0.95, 0.48, 1.25, 0.38, 2.25, seed + side, {
            color: side > 0 ? SOLAR_BODY_HEX : LOG_EMERALD_HEX,
            rimColor: side > 0 ? SOLAR_CORE_HEX : 0xc0ffec,
            spinY: side * 6.5,
          });
        }
        if (!low) {
          spawnSlagShards(pool, x, 0.4, z, 6, seed, {
            spread: r * 1.4,
            vyMin: 2.2,
            vyMax: 4.5,
            scale: 0.24,
            life: 0.5,
            color: 0x222a2a,
            rimColor: LOG_EMERALD_HEX,
            hdr: 2.25,
          });
        }
      }
    }
    return true;
  }

  // J6: FLASH VENT (Pyro × Logistics — dual-nozzle pressurized exhaust plume)
  if (id === 'flash-vent') {
    const len = b.radius > 1.8 ? b.radius : ventLength;
    const sweep = calm ? 1 : easeOut(clamp01(t * 3.0));
    q.deck(Cut.Glyph, x, z, 0.82, LOG_EMERALD, fade * 0.86, t * 1.5, 1.45 * esc.hdr);
    q.card(Cut.Glow, x, 0.58, z, 0.42, 0.42, SOLAR_CORE, Math.max(0, 1 - t * 2.2) * 0.7, 0, 0, 1.48 * esc.hdr);
    const n = low ? 3 : 5;
    for (let i = 0; i < n; i++) {
      const f = (i + 0.45) / n;
      if (f > sweep) continue;
      const px = x + dx * len * f;
      const pz = z + dz * len * f;
      const col = i % 2 === 0 ? LOG_MINT : SOLAR_BODY;
      q.deckRotated(Cut.Chevron, px, pz, 0.92 - 0.22 * f, 0.86 - 0.22 * f, -angle, col, fade * 0.88, t, 1.5 * esc.hdr);
    }
    for (let side = -1; side <= 1; side += 2) {
      const sx = -dz * side * 0.34;
      const sz = dx * side * 0.34;
      q.line(x + sx, 0.55, z + sz, x + sx + dx * len * sweep, 0.55, z + sz + dz * len * sweep, 0.16, side > 0 ? SOLAR_BODY : LOG_EMERALD, fade * 0.82, t * 6, Cut.Beam, 1.55 * esc.hdr);
    }
    if (ctx.spawn3D) {
      if (ctx.cel) spawnPyroCelSweep(ctx.cel, x, z, angle, Math.max(2.4, len), 0.55, seed);
      ctx.feedback.flash(x, 0.9, z, SOLAR_BODY_HEX, 15 * esc.light, 6.0, 0.22, 3);
      ctx.feedback.shock(x + dx * len * 0.45, z + dz * len * 0.45, len * 0.5, 0.68, 0.48, true);
      if (pool) {
        pool.spawn({
          kind: 'vfx_shock_wedge',
          x,
          y: 0.55,
          z,
          scale: [0.9, 0.85, Math.min(2.4, len * 0.55)],
          endScale: 1.24,
          rotY: Math.PI * 0.5 - angle,
          life: 0.30,
          color: SOLAR_BODY_HEX,
          rimColor: LOG_EMERALD_HEX,
          mode: ShellMode.Pyro,
          fresnel: 1.8,
          cover: 0.62,
          hdr: 2.35,
          curve: 'snap',
        });
        if (!low) {
          spawnPyroFlameBurst(pool, x + dx * len * 0.4, 0.12, z + dz * len * 0.4, 1.35, 4, seed, 0.32, 2.25, false, calm, {
            angleCenter: angle,
            halfArc: 0.65,
          });
        }
      }
    }
    return true;
  }

  return false;
}

export function drawPyroLink(ctx: PyroDrawContext, b: PyroBurstInput, budget: number, esc: EscalationProfile): boolean {
  const id = b.meta?.id;
  if (!id || !isPyroBurstId(id)) return false;
  const q = ctx.batch;
  const { x, z, u, v, t, seed } = b;
  const fade = 1 - t * t;
  const dist = Math.hypot(u - x, v - z);
  if (dist < 0.05) return true;
  const form = b.meta?.form;
  const low = ctx.low;
  const calm = ctx.calm;

  // C1: INCENDIARY ember-splash parabolic arc (lightweight solar spark hop)
  if (id === 'incendiary') {
    const apex = Math.max(0.45, Math.min(1.1, dist * 0.32));
    drawParabolicArc(q, ctx.meshPool, x, 0.74, z, u, 0.68, v, apex, t, fade, esc.hdr, low, calm, low ? 2 : 4, false);
    return true;
  }

  // D1: SCAVENGER / Kindling Form A (heat wave) vs Form B (Torch Pass parabolic arc!)
  if (id === 'scavenger') {
    if (form === 'b') {
      const apex = Math.max(1.0, Math.min(2.2, dist * 0.48));
      drawParabolicArc(q, ctx.meshPool, x, 0.55, z, u, 0.45, v, apex, t, fade, esc.hdr, low, calm, low ? 4 : 6, true);
      q.deck(Cut.Corona, u, v, 0.72 * esc.scale, SOLAR_BODY, fade * 0.9, t * 2, 2.2 * esc.hdr);
      if (ctx.spawn3D && esc.step >= 2) {
        ctx.feedback.flash(u, 0.75, v, SOLAR_BODY_HEX, 10 * esc.light, 3.8, 0.18, 2);
      }
    } else {
      // Form A: carrier molten crown + low deck heat wave chevron to neighbor
      q.card(Cut.Corona, x, 1.45, z, 0.62 * esc.scale, 0.62 * esc.scale, SOLAR_BODY, fade * 0.88, 0, t * 2, 2.4 * esc.hdr);
      if (ctx.spawn3D && !low && ctx.meshPool) {
        ctx.meshPool.spawn({
          kind: 'ring',
          x,
          y: 1.45,
          z,
          scale: 0.45,
          endScale: 1.15,
          rotX: Math.PI / 2,
          spinY: calm ? 0 : 4,
          life: 0.55,
          color: SOLAR_BODY_HEX,
          rimColor: SOLAR_CORE_HEX,
          hdr: 2.8,
          cover: 0.25,
          curve: 'hold',
        });
      }
      const a = Math.atan2(v - z, u - x);
      const waveT = calm ? 0.6 : easeOut(t);
      const wx = x + (u - x) * waveT;
      const wz = z + (v - z) * waveT;
      q.deckRotated(Cut.Chevron, wx, wz, 0.92, 0.76, -a, SOLAR_BODY, fade * 0.84, t, 1.45 * esc.hdr);
      if (ctx.spawn3D && ctx.meshPool) {
        spawnPyroFlameFunnel(ctx.meshPool, u, 0.04, v, 0.34, 0.72, 0.34, 2.15 * esc.hdr, seed);
      }
    }
    return true;
  }

  // D3: VOLATILE REMAINS Form B Dash Fuse snap tether
  if (id === 'volatile-remains' && form === 'b') {
    q.line(x, 0.78, z, u, 0.42, v, 0.2, SOLAR_CORE, fade, t * 6, Cut.Beam, 1.85 * esc.hdr);
    q.card(Cut.Glow, x, 0.78, z, 0.32, 0.32, SOLAR_CORE, fade * 0.85, 0, 0, 1.55 * esc.hdr);
    q.card(Cut.Glow, u, 0.42, v, 0.42, 0.42, SOLAR_BODY, fade * 0.85, 0, 0, 1.65 * esc.hdr);
    return true;
  }

  // D4: FRAGMENTATION per-victim glowing shrapnel streak
  if (id === 'fragmentation') {
    q.line(x, 0.68, z, u, 0.65, v, 0.14, SOLAR_BODY, fade, 1, Cut.Strand, 1.6 * esc.hdr);
    q.card(Cut.Glow, u, 0.68, v, 0.32, 0.32, SOLAR_CORE, fade * 0.8, 0, 0, 1.5 * esc.hdr);
    return true;
  }

  // J1 & J2: Braided PLASMA ARC / LIVE FUSE links
  if (id === 'plasma-arc' || id === 'live-fuse') {
    const isPlasma = id === 'plasma-arc';
    const segs = Math.min(low ? 3 : 6, Math.max(2, Math.floor(budget / 3)));
    const nx = -(v - z) / dist;
    const nz = (u - x) / dist;
    let ax = x, az = z, bx = x, bz = z;
    for (let i = 1; i <= segs; i++) {
      const f = i / segs;
      const kink = i === segs ? 0 : Math.sin(i * 11 + seed + (calm ? 0 : t * 14)) * 0.24;
      const wave = i === segs ? 0 : Math.sin(f * Math.PI * 3 + (calm ? 0 : t * 10)) * 0.26;
      const tx = x + (u - x) * f + nx * kink;
      const tz = z + (v - z) * f + nz * kink;
      const gx = x + (u - x) * f + nx * wave;
      const gz = z + (v - z) * f + nz * wave;
      q.line(ax, 0.78, az, tx, 0.78, tz, isPlasma ? 0.16 : 0.12, isPlasma ? ARC_VIOLET : ARC_CYAN, fade, -kink, Cut.Discharge, 1.75 * esc.hdr);
      q.line(bx, 0.76, bz, gx, 0.76, gz, isPlasma ? 0.14 : 0.08, SOLAR_BODY, fade * 0.94, f * 3, Cut.Beam, 1.75 * esc.hdr);
      ax = tx; az = tz; bx = gx; bz = gz;
    }
    q.card(Cut.Glow, u, 0.78, v, 0.36, 0.36, SOLAR_CORE, fade * 0.85, 0, 0, 1.6 * esc.hdr);
    return true;
  }

  return false;
}

// ============================================================================
// Persistent Sites: Glossy Oil Cinder, Short Fuse Countdown, Dash Fuse Mine
// ============================================================================

export function drawPyroSite(
  ctx: PyroDrawContext,
  kind: string,
  x: number,
  z: number,
  r: number,
  ms: number,
  arming: number,
): boolean {
  const q = ctx.batch;
  const pool = ctx.meshPool;
  const low = ctx.low;
  const calm = ctx.calm;
  const t = ctx.time;
  const seed = x * 3.1 + z * 2.7;
  const phase = t * 3 + seed;
  const fade = Math.min(1, ms / 230);

  if (kind === 'cinder') {
    q.deck(Cut.Cinder, x, z, r, SOLAR_BODY, fade * 0.85, Math.abs(seed), 1.35);
    if (pool) {
      const count = low ? 1 : 3;
      for (let i = 0; i < count; i++) {
        const a = Math.abs(seed) + (i * TAU) / count + (noise(seed, i) - 0.5) * 0.45;
        const s = r * (0.48 + 0.3 * noise(seed, i + 9));
        const u = x + Math.cos(a) * s;
        const v = z + Math.sin(a) * s;
        const pulse = calm ? 0.5 : 0.5 + 0.5 * Math.sin(phase + i * 3.6);
        const h = (0.42 + 0.28 * noise(seed, i + 4) + 0.16 * pulse) * Math.min(1.25, r * 0.78);
        pool.pushImmediate({
          kind: low ? 'vfx_flame_funnel' : 'vfx_flame_lick',
          x: u,
          y: 0.02,
          z: v,
          scale: [h * 0.62, h, h * 0.62],
          rotX: low ? 0 : 0.32,
          rotY: Math.PI * 0.5 - a + Math.sin(phase + i) * 0.22,
          color: SOLAR_BODY_HEX,
          rimColor: SOLAR_CORE_HEX,
          mode: ShellMode.Pyro,
          scrollU: 0.3,
          scrollV: 2.6,
          noiseScale: 2.0,
          dispAmp: 0.08,
          fresnel: 1.4,
          cover: 0.72,
          hdr: 2.25,
          dissolve: Math.max(0, 1 - fade) * 0.6,
          seed: Math.abs((seed * 0.19 + i * 0.33) % 1),
        });
        if (!low && !calm) {
          const lift = (phase * 0.27 + i * 0.42) % 1;
          q.card(Cut.Pearl, u + 0.12 * Math.sin(phase + i), 0.28 + 0.9 * lift, v, 0.036, 0.056, SOLAR_CORE, (1 - lift) * fade, 0, 0, 1.9);
        }
      }
    }
    return true;
  }

  if (kind === 'fuse-short') {
    const total = arming > 0 ? arming : 650;
    const progress = clamp01(1 - ms / total);
    const rad = Math.max(0.85, r);
    const col = progress > 0.72 ? SOLAR_CORE : SOLAR_BODY;
    q.deck(Cut.Reticle, x, z, rad * (1.0 - 0.18 * progress), col, 0.94, progress, 2.2 + 1.2 * progress * progress);
    const pulse = calm ? 0 : Math.sin(t * 18) * 0.04;
    if (pool) {
      pool.pushImmediate({
        kind: 'orb',
        x,
        y: 0.34,
        z,
        scale: 0.22 + 0.18 * progress * progress + pulse,
        rotY: t * 3,
        color: SOLAR_BODY_HEX,
        rimColor: SOLAR_CORE_HEX,
        hdr: 2.6 + 1.4 * progress,
        cover: 0.75,
      });
    }
    if (low) {
      q.card(Cut.Pearl, x, 0.34, z, 0.24 + 0.12 * progress, 0.24 + 0.12 * progress, col, 0.95, 0, 0, 2.4);
    }
    return true;
  }

  if (kind === 'fuse-dash') {
    const rad = Math.max(0.85, r);
    q.deck(Cut.Glyph, x, z, rad, SOLAR_OCHRE, 0.65 * fade, t * 0.45, 1.85);
    const bob = calm ? 0 : Math.sin(t * 4.5 + seed) * 0.06;
    if (pool) {
      pool.pushImmediate({
        kind: 'orb',
        x,
        y: 0.38 + bob,
        z,
        scale: 0.24,
        rotX: 0.78,
        rotY: t * 2.2,
        color: SOLAR_BODY_HEX,
        rimColor: SOLAR_CORE_HEX,
        hdr: 2.9,
        cover: 0.68,
      });
      if (!low) {
        pool.pushImmediate({
          kind: 'ring',
          x,
          y: 0.38 + bob,
          z,
          scale: 0.48,
          rotX: Math.PI / 2,
          rotY: -t * 1.8,
          color: SOLAR_AMBER_HEX,
          rimColor: SOLAR_CORE_HEX,
          hdr: 2.5,
          cover: 0.28,
        });
      }
    } else {
      q.card(Cut.Glow, x, 0.38 + bob, z, 0.28, 0.28, SOLAR_BODY, 0.82, 0, 0, 1.6);
    }
    return true;
  }

  return false;
}

// ============================================================================
// Category I1: Burn Splash In-Flight Carrier
// ============================================================================

export function drawPyroFlight(
  q: BoonBatch,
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
  q.card(Cut.Glow, x + dx * 0.22, y, z + dz * 0.22, 0.42, 0.42, SOLAR_CORE, 0.86, 0, 0, 1.75);
  q.deckRotated(Cut.Chevron, x, z, 0.95, 0.82, -angle, SOLAR_BODY, 0.84, 0.3, 1.55);
  const count = low || calm ? 3 : 5;
  for (let i = 0; i < count; i++) {
    const k = i / count;
    const side = (i % 2 ? 1 : -1) * (0.28 - k * 0.12);
    const u = x - dx * length * k - dz * side;
    const v = z - dz * length * k + dx * side;
    const h = y + 0.14 * Math.sin(i * 3.2 + (calm ? 0 : time * 10));
    q.line(
      u - dx * 0.38,
      h,
      v - dz * 0.38,
      u,
      h + 0.04,
      v,
      0.08 * (1 - k * 0.45),
      i % 3 === 0 ? SOLAR_CORE : SOLAR_BODY,
      1 - k * 0.65,
      calm ? 0 : time * 8 + i,
      Cut.Beam,
      1.6,
    );
  }
}

// ============================================================================
// Category F, G, H, J7/J8: Legendaries, Weapon Evos, Fire Whirl, Dash Fusions
// ============================================================================

export function drawPyroEvolutionLive(
  ctx: PyroDrawContext,
  kind: string,
  x: number,
  z: number,
  r: number,
  leftMs: number,
  u: number,
  v: number,
  hasEnd: boolean,
  meta?: BoonVisualMeta,
): boolean {
  const q = ctx.batch;
  const pool = ctx.meshPool;
  const low = ctx.low;
  const calm = ctx.calm;
  const t = ctx.time;
  const fade = Math.min(1, leftMs / 220);

  // ── F1: SECOND SUN (Sculpted volcanic molten core + hollow solar corona shell + counter-rotating toruses) ──
  if (kind === 'sun') {
    const bob = calm ? 0 : 0.08 * Math.sin(t * 4.5);
    const pulse = calm ? 1 : 0.94 + 0.06 * Math.sin(t * 11);
    const sy = 1.15 + bob;
    q.deck(Cut.Corona, x, z, Math.max(1.8, r * 0.92), SOLAR_BODY, 0.58 * fade, calm ? 0 : t * 1.4, 1.28);
    q.deck(Cut.Glow, x, z, Math.max(2.0, r * 1.05), SOLAR_AMBER, 0.22 * fade);
    if (pool) {
      pool.pushImmediate({
        kind: 'vfx_molten_core',
        x,
        y: sy,
        z,
        scale: 0.64 * pulse * fade,
        rotX: calm ? 0.2 : t * 1.1,
        rotY: calm ? 0.4 : t * 1.8,
        color: 0x221610,
        rimColor: 0xffa81f,
        roughness: 0.42,
        metallic: 0.22,
        subsurface: 0.22,
        emissiveCore: 2.0,
        fresnel: 2.1,
        rimStrength: 0.9,
        scrollSpeed: 0.55,
        hdr: 2.55,
      });
      pool.pushImmediate({
        kind: 'vfx_shock_torus',
        x,
        y: sy - 0.12,
        z,
        scale: 0.85 * pulse * fade,
        rotX: 0.32,
        rotY: calm ? 0 : -t * 2.8,
        color: 0xff9e1b,
        rimColor: 0xffd452,
        mode: ShellMode.Pyro,
        scrollU: 0.45,
        scrollV: 2.5,
        noiseScale: 2.2,
        dispAmp: 0.06,
        fresnel: 2.0,
        cover: 0.58,
        hdr: 2.3,
      });
      pool.pushImmediate({
        kind: 'vfx_shock_torus',
        x,
        y: sy,
        z,
        scale: 0.95 * fade,
        rotX: 0.95,
        rotY: calm ? 0.3 : t * 3.4,
        color: SOLAR_BODY_HEX,
        rimColor: SOLAR_CORE_HEX,
        mode: ShellMode.Pyro,
        fresnel: 2.2,
        cover: 0.56,
        hdr: 2.25,
      });
      if (!low) {
        pool.pushImmediate({
          kind: 'vfx_shock_torus',
          x,
          y: sy,
          z,
          scale: 1.28 * fade,
          rotX: -0.78,
          rotY: calm ? -0.3 : -t * 2.5,
          color: SOLAR_AMBER_HEX,
          rimColor: SOLAR_CORE_HEX,
          mode: ShellMode.Pyro,
          fresnel: 2.2,
          cover: 0.52,
          hdr: 2.2,
        });
      }
    }
    q.card(Cut.Glow, x, sy, z, 0.72 * pulse * fade, 0.72 * pulse * fade, SOLAR_CORE, 0.52 * fade, 0, 0, 1.42);
    if (!calm && Math.abs(t - lastSunPulse) > 0.18) {
      lastSunPulse = t;
      ctx.feedback.flash(x, sy, z, 0xffb440, 16 * fade, 6.5, 0.22, 3);
      ctx.feedback.shock(x, z, r, 0.42, 0.38, true);
    }
    return true;
  }

  // ── H1: FIRE WHIRL (True twin counter-rotating 3D volumetric vortex shells + orbital rings!) ──
  if (kind === 'twister') {
    const isT5 = (meta?.level ?? 3) >= 5;
    const spinSign = hasEnd ? 1 : -1;
    const spinRate = calm ? 0.2 : isT5 ? 8.5 : 7.5;
    q.card(Cut.Glow, x, 0.16, z, (isT5 ? 0.65 : 0.55) * fade, (isT5 ? 0.65 : 0.55) * fade, SOLAR_CORE, 0.72 * fade, 0, 0, 1.5);
    q.deck(Cut.Vortex, x, z, Math.max(1.8, r * 0.9) * fade, SOLAR_BODY, 0.72 * fade, spinSign * t * 3.8, 1.25);
    if (pool) {
      // Primary fluted 3D vortex shell
      pool.pushImmediate({
        kind: 'vfx_vortex_funnel',
        x,
        y: 0.04,
        z,
        scale: [1.18 * fade, 2.35 * fade, 1.18 * fade],
        rotY: spinSign * t * spinRate,
        color: SOLAR_BODY_HEX,
        rimColor: SOLAR_CORE_HEX,
        mode: ShellMode.Pyro,
        scrollU: 0.95,
        scrollV: 2.8,
        noiseScale: 2.25,
        dispAmp: 0.095,
        fresnel: 1.5,
        cover: 0.72,
        hdr: isT5 ? 2.4 : 2.25,
      });
      // Inner counter-rotating flame funnel core!
      if (!low) {
        pool.pushImmediate({
          kind: 'vfx_flame_funnel',
          x,
          y: 0.04,
          z,
          scale: [0.68 * fade, 2.65 * fade, 0.68 * fade],
          rotY: -spinSign * t * spinRate * 0.72,
          color: 0xeb7000,
          rimColor: SOLAR_CORE_HEX,
          mode: ShellMode.Pyro,
          scrollU: 0.65,
          scrollV: 2.6,
          noiseScale: 2.1,
          dispAmp: 0.09,
          fresnel: 1.4,
          cover: 0.7,
          hdr: 2.35,
        });
      }
      const ringCount = low ? 1 : 3;
      for (let i = 0; i < ringCount; i++) {
        const y = low ? 1.55 : 0.48 + i * 0.78;
        const sc = low ? 1.05 : 0.45 + i * 0.38;
        pool.pushImmediate({
          kind: 'vfx_shock_torus',
          x,
          y,
          z,
          scale: sc * fade,
          rotX: i % 2 ? 0.16 : -0.16,
          rotY: spinSign * t * (9 - i * 1.5),
          color: SOLAR_AMBER_HEX,
          rimColor: SOLAR_CORE_HEX,
          mode: ShellMode.Pyro,
          fresnel: 2.2,
          cover: 0.56,
          hdr: 2.25,
        });
      }
    }
    // Tier 5 Twin-Vortex Linking Golden Flame Arc!
    if (hasEnd) {
      const dist = Math.hypot(u - x, v - z);
      if (dist > 0.2 && dist < 11) {
        const nx = -(v - z) / dist;
        const nz = (u - x) / dist;
        const segs = low ? 2 : 5;
        let ax = x, ay = 1.25, az = z;
        for (let i = 1; i <= segs; i++) {
          const f = i / segs;
          const wave = Math.sin(f * TAU + (calm ? 0 : t * 7)) * (i === segs ? 0 : 0.42);
          const bx = x + (u - x) * f + nx * wave;
          const bz = z + (v - z) * f + nz * wave;
          const by = 1.25 + Math.sin(f * Math.PI) * 0.38;
          q.line(ax, ay, az, bx, by, bz, 0.24, i % 2 ? SOLAR_CORE : SOLAR_BODY, 0.94 * fade, t * 4, Cut.Beam, 1.85);
          ax = bx; ay = by; az = bz;
        }
      }
    }
    if (!calm && Math.abs(t - lastWhirlPulse) > 0.2) {
      lastWhirlPulse = t;
      ctx.feedback.flash(x, 0.85, z, 0xffb440, (isT5 ? 18 : 14) * fade, 6.0, 0.24, 3);
      ctx.feedback.shock(x, z, r, isT5 ? 0.68 : 0.5, 0.35, true);
    }
    return true;
  }

  // ── F3: PHOENIX (Soaring sculpted molten firebird + 3D swept flame-lick wings!) ──
  if (kind === 'phoenix') {
    const returning = (meta?.stacks ?? 0) >= 1;
    const a = Math.atan2(z - v, x - u);
    const flap = calm ? 0 : Math.sin(t * 15) * 0.22;
    const y = 0.95;
    if (returning && !phoenixWasReturning) {
      spawnPyroBlastDome(pool, x, 0.1, z, 1.5, 1.0, 0.34, 2.4, t);
      q.deck(Cut.Corona, x, z, 1.65, SOLAR_BODY, 0.78, t, 1.45);
      ctx.feedback.shock(x, z, 2.2, 0.55, 0.35, true);
    }
    phoenixWasReturning = returning;
    if (pool) {
      pool.pushImmediate({
        kind: 'vfx_molten_core',
        x,
        y,
        z,
        scale: [0.34, 0.26, 0.56],
        rotY: Math.PI / 2 - a,
        color: 0x2a1a0e,
        rimColor: SOLAR_CORE_HEX,
        roughness: 0.38,
        metallic: 0.25,
        emissiveCore: 2.0,
        hdr: 2.5,
      });
      if (!low) {
        for (let side = -1; side <= 1; side += 2) {
          const wa = a + side * (0.95 + flap);
          pool.pushImmediate({
            kind: 'vfx_flame_lick',
            x: x - Math.cos(wa) * 0.32,
            y: y + flap * 0.22,
            z: z - Math.sin(wa) * 0.32,
            scale: [0.75, 1.32, 0.65],
            rotX: 0.92 + flap * 0.25,
            rotY: Math.PI * 0.5 - wa,
            rotZ: side * 0.35,
            color: side > 0 ? SOLAR_BODY_HEX : 0xd96000,
            rimColor: SOLAR_CORE_HEX,
            mode: ShellMode.Pyro,
            fresnel: 1.35,
            cover: 0.76,
            hdr: 2.35,
          });
        }
        // Trailing volumetric tail flame funnel
        pool.pushImmediate({
          kind: 'vfx_flame_funnel',
          x: x - Math.cos(a) * 0.38,
          y: y - 0.04,
          z: z - Math.sin(a) * 0.38,
          scale: [0.32, 1.15, 0.32],
          rotZ: Math.PI * 0.5,
          rotY: Math.PI - a,
          color: SOLAR_BODY_HEX,
          rimColor: SOLAR_CORE_HEX,
          mode: ShellMode.Pyro,
          fresnel: 1.4,
          cover: 0.68,
          hdr: 2.25,
        });
      }
    }
    q.line(u, 0.55, v, x, y - 0.1, z, 0.16, SOLAR_BODY, fade * 0.82, t * 5, Cut.Beam, 1.55);
    q.deck(Cut.Corona, x, z, 1.05, SOLAR_BODY, 0.4 * fade, t * 2, 1.35);
    if (!low && !calm) {
      const lift = (t * 2.4) % 1;
      q.card(Cut.Pearl, u + Math.sin(t * 9) * 0.25, 0.5 + lift * 0.6, v + Math.cos(t * 7) * 0.25, 0.055, 0.09, SOLAR_CORE, (1 - lift) * fade, 0, 0, 1.9);
    }
    if (!calm && Math.abs(t - lastPhoenixPulse) > 0.12) {
      lastPhoenixPulse = t;
      ctx.feedback.flash(x, y, z, SOLAR_BODY_HEX, 14 * fade, 5.5, 0.18, 3);
    }
    return true;
  }

  return false;
}

export function drawPyroEvolutionStroke(ctx: PyroDrawContext, s: PyroStrokeInput): boolean {
  const id = s.meta?.id;
  if (!id || !isPyroSigId(id)) return false;
  const q = ctx.batch;
  const pool = ctx.meshPool;
  const { x, z, u, v, r, t, kind } = s;
  const fade = 1 - t * t;
  const low = ctx.low;
  const calm = ctx.calm;
  const rad = Math.max(1.2, r);

  // ── G1: WEAPON FLARE (Pistol / Pyro) ──
  if (id === 'weapon-flare') {
    if (kind === 'fuse') {
      q.deck(Cut.Corona, x, z, Math.max(1.12, rad), SOLAR_BODY, 0.72 * fade, ctx.time * 2, 1.25);
      q.card(Cut.Glow, x, 0.65, z, 0.36, 0.36, SOLAR_CORE, 0.75 * fade, 0, 0, 1.45);
    } else {
      q.deck(Cut.Corona, x, z, rad * easeOut(t), SOLAR_BODY, fade * 0.72, t * 2.2, 1.25);
      q.card(Cut.Glow, x, 0.65, z, rad * 0.26, rad * 0.26, SOLAR_CORE, Math.max(0, 1 - t * 2.2) * 0.68, 0, 0, 1.45);
      if (ctx.spawn3D) {
        if (ctx.cel) spawnPyroCelBurst(ctx.cel, x, z, Math.max(1.5, rad), x + z, 1, true, 0.82);
        if (pool) {
          spawnPyroBlastDome(pool, x, 0.04, z, rad * 0.68, rad * 0.44, 0.34, 2.2, x * 1.3 + z);
          spawnPyroFlameBurst(pool, x, 0.08, z, rad * 0.85, 5, x * 2.3 + z, 0.36, 2.25, low, calm);
        }
        ctx.feedback.flash(x, 0.85, z, SOLAR_CORE_HEX, 12, 5.2, 0.18, 2);
      }
    }
    return true;
  }

  // ── G2: WEAPON FUSE (Rifle / Pyro — sputtering planted molten fuse + reticle → cascade pop) ──
  if (id === 'weapon-fuse') {
    if (kind === 'fuse') {
      q.deck(Cut.Reticle, x, z, rad * (1.0 - 0.15 * t), t > 0.7 ? SOLAR_CORE : SOLAR_BODY, 0.9, t, 1.55 + t * 0.4);
      if (pool && !low) {
        pool.pushImmediate({
          kind: 'vfx_molten_core',
          x,
          y: 0.56,
          z,
          scale: 0.22 + 0.1 * t,
          rotY: t * 5,
          color: 0x221610,
          rimColor: SOLAR_CORE_HEX,
          roughness: 0.44,
          metallic: 0.2,
          emissiveCore: 1.95,
          hdr: 2.35,
        });
      } else {
        q.card(Cut.Glow, x, 0.62, z, 0.28, 0.28, SOLAR_CORE, 0.85, 0, 0, 1.55);
      }
    } else {
      q.deck(Cut.Corona, x, z, rad * easeOut(t), SOLAR_BODY, fade * 0.74, t * 2, 1.3);
      q.card(Cut.Glow, x, 0.62, z, rad * 0.26, rad * 0.26, SOLAR_CORE, Math.max(0, 1 - t * 2.2) * 0.68, 0, 0, 1.48);
      if (ctx.spawn3D) {
        if (ctx.cel) spawnPyroCelBurst(ctx.cel, x, z, Math.max(1.6, rad), x + z, 2, true, 0.88);
        ctx.feedback.flash(x, 0.8, z, SOLAR_BODY_HEX, 12, 4.8, 0.2, 2);
        ctx.feedback.shock(x, z, rad, 0.42, 0.3, true);
        if (pool) {
          spawnPyroBlastDome(pool, x, 0.04, z, rad * 0.68, rad * 0.46, 0.36, 2.25, x + z * 1.7);
          spawnPyroFlameBurst(pool, x, 0.08, z, rad * 0.84, 5, x + z * 1.7, 0.38, 2.25, low, calm);
          if (!low) {
            spawnSlagShards(pool, x, 0.35, z, 5, x * 1.9 + z, { spread: rad * 1.25, scale: 0.24, life: 0.48 });
          }
        }
      }
    }
    return true;
  }

  // ── G3: WEAPON DAYBREAK (Rocket / Pyro — falling molten bomblets → volumetric dawn blast) ──
  if (id === 'weapon-daybreak') {
    if (kind === 'meteor') {
      const apex = 2.4;
      const h = (1 - t) * (1 - t) * apex + 4 * t * (1 - t) * 0.9 + 0.25;
      q.deck(Cut.Reticle, x, z, rad, t > 0.65 ? SOLAR_CORE : SOLAR_BODY, 0.88, t, 1.5);
      if (pool && !low) {
        pool.pushImmediate({
          kind: 'vfx_molten_core',
          x,
          y: h,
          z,
          scale: 0.34,
          rotX: t * 8,
          rotY: t * 6,
          color: 0x221610,
          rimColor: SOLAR_CORE_HEX,
          roughness: 0.44,
          metallic: 0.2,
          emissiveCore: 2.0,
          hdr: 2.4,
        });
      } else {
        q.card(Cut.Glow, x, h, z, 0.34, 0.34, SOLAR_BODY, 0.85, 0, 0, 1.55);
      }
    } else {
      q.deck(Cut.Corona, x, z, rad * easeOut(t), SOLAR_BODY, fade * 0.72, t * 1.8, 1.28);
      q.deck(Cut.Cinder, x, z, rad * 0.78, SOLAR_BODY, fade * 0.72, Math.abs(x + z), 1.22);
      q.card(Cut.Glow, x, 0.68, z, rad * 0.3, rad * 0.3, SOLAR_CORE, Math.max(0, 1 - t * 2.1) * 0.7, 0, 0, 1.48);
      if (ctx.spawn3D) {
        if (ctx.cel) spawnPyroCelPillar(ctx.cel, x, z, Math.max(2.0, rad), 3.4, x + z, 2);
        ctx.feedback.flash(x, 1.0, z, 0xffb440, 14, 6.2, 0.28, 3);
        ctx.feedback.shock(x, z, rad * 1.1, 0.58, 0.48, true);
        if (pool) {
          spawnPyroFlameFunnel(pool, x, 0.04, z, rad * 0.36, rad * 0.78, 0.44, 2.35, x * 2.1 + z);
          spawnPyroBlastDome(pool, x, 0.04, z, rad * 0.74, rad * 0.48, 0.38, 2.25, x + z * 1.3);
          spawnPyroMoltenCore(pool, x, 0.38, z, 0.34, 0.36, 2.35);
          if (!low) {
            pool.spawn({
              kind: 'vfx_shock_torus',
              x,
              y: 0.32,
              z,
              scale: 0.45,
              endScale: rad / 0.45,
              life: 0.36,
              color: SOLAR_AMBER_HEX,
              rimColor: SOLAR_CORE_HEX,
              mode: ShellMode.Pyro,
              fresnel: 2.2,
              cover: 0.56,
              hdr: 2.25,
              curve: 'burst',
            });
            spawnSlagShards(pool, x, 0.35, z, 4, x * 2.1 + z, { spread: rad * 1.2, scale: 0.24, life: 0.5 });
          }
        }
      }
    }
    return true;
  }

  // ── F2: RED GIANT (Orbital molten meteor barrage + flame funnel craters!) ──
  if (id === 'red-giant') {
    const apoc = (s.meta?.stacks ?? 4) >= 8;
    const boost = apoc ? 1.1 : 1.0;
    if (kind === 'meteor') {
      const y = 0.4 + (1 - t * t) * 7.5;
      const mx = x + (1 - t * t) * 1.4;
      q.deck(Cut.Reticle, x, z, rad, t > 0.7 ? SOLAR_CORE : SOLAR_BODY, 0.92, t, 1.45 * boost);
      q.line(mx + 0.55, y + 2.8, z, mx, y, z, 0.24, SOLAR_BODY, 0.9, t * 4, Cut.Beam, 1.5 * boost);
      if (pool) {
        pool.pushImmediate({
          kind: 'vfx_molten_core',
          x: mx,
          y,
          z,
          scale: 0.58,
          rotX: calm ? 0 : t * 14,
          rotY: calm ? 0 : t * 11,
          color: 0x221610,
          rimColor: 0xffa81f,
          roughness: 0.46,
          metallic: 0.2,
          emissiveCore: 1.95,
          hdr: 2.4 * boost,
        });
        if (!low) {
          pool.pushImmediate({
            kind: 'vfx_flame_funnel',
            x: mx + 0.14,
            y: y - 0.1,
            z,
            scale: [0.58, 1.25, 0.58],
            rotZ: -0.22,
            color: SOLAR_BODY_HEX,
            rimColor: SOLAR_CORE_HEX,
            mode: ShellMode.Pyro,
            fresnel: 1.45,
            cover: 0.68,
            hdr: 2.3 * boost,
          });
        }
      }
    } else {
      q.deck(Cut.Corona, x, z, rad * easeOut(t), SOLAR_BODY, fade * 0.72, t * 2, 1.3 * boost);
      q.deck(Cut.Cinder, x, z, rad * 0.86, SOLAR_BODY, fade * 0.78, Math.abs(x * 1.3 + z), 1.22);
      q.card(Cut.Glow, x, 0.72, z, rad * 0.3, rad * 0.3, SOLAR_CORE, Math.max(0, 1 - t * 2.2) * 0.7, 0, 0, 1.48 * boost);
      if (ctx.spawn3D) {
        if (ctx.cel) spawnPyroCelPillar(ctx.cel, x, z, Math.max(2.2, rad), 4.2, x + z, 3);
        ctx.feedback.flash(x, 1.2, z, SOLAR_CORE_HEX, 16 * boost, 7.2, 0.24, 3);
        ctx.feedback.shock(x, z, rad * 1.1, 0.72, 0.38, false);
        ctx.feedback.shock(x, z, rad, 0.65, 0.5, true);
        if (pool) {
          spawnPyroMoltenCore(pool, x, 0.42, z, 0.46, 0.46, 2.4 * boost, { endScale: 0.45 });
          spawnPyroFlameFunnel(pool, x, 0.04, z, rad * 0.42, 2.35, 0.50, 2.35 * boost, x + z);
          spawnPyroBlastDome(pool, x, 0.04, z, rad * 0.76, rad * 0.48, 0.42, 2.25 * boost, x * 1.7 + z);
          if (!low) {
            pool.spawn({
              kind: 'vfx_shock_torus',
              x,
              y: 0.32,
              z,
              scale: 0.5,
              endScale: rad / 0.5,
              life: 0.36,
              color: SOLAR_AMBER_HEX,
              rimColor: SOLAR_CORE_HEX,
              mode: ShellMode.Pyro,
              fresnel: 2.2,
              cover: 0.56,
              hdr: 2.25 * boost,
              curve: 'burst',
            });
            spawnSlagShards(pool, x, 0.35, z, 8, x + z * 2.3, {
              spread: rad * 1.35,
              vyMin: 3.0,
              vyMax: 6.2,
              scale: 0.30,
              life: 0.62,
              gravity: -16,
            });
          }
        }
      }
    }
    return true;
  }

  // ── J7: ARC × PYRO — SOLAR FLARE (Braided Gold Flame Alternating Around Violet Lightning Chain!) ──
  if (id === 'arc-pyro') {
    if (kind === 'pulse') {
      const len = Math.hypot(u - x, v - z) || 1;
      const nx = -(v - z) / len;
      const nz = (u - x) / len;
      const segs = low ? 5 : 9;
      let ax = x, az = z, bx = x, by = 0.72, bz = z;
      for (let i = 1; i <= segs; i++) {
        const f = i / segs;
        const kink = i === segs ? 0 : Math.sin(i * 13 + x + (calm ? 0 : t * 9)) * Math.min(0.28, len * 0.08);
        const phase = f * Math.PI * 3 + (calm ? 0 : t * 6);
        const weave = i === segs ? 0 : Math.sin(phase) * 0.34;
        const weaveY = 0.72 + Math.cos(phase) * 0.2;
        const lx = x + (u - x) * f + nx * kink;
        const lz = z + (v - z) * f + nz * kink;
        const gx = x + (u - x) * f + nx * weave;
        const gz = z + (v - z) * f + nz * weave;
        q.line(ax, 0.72, az, lx, 0.72, lz, 0.16, ARC_VIOLET, fade, -kink, Cut.Discharge, 1.6);
        q.line(bx, by, bz, gx, weaveY, gz, 0.21, i % 3 === 0 ? SOLAR_CORE : SOLAR_BODY, fade * 0.96, f * 3, Cut.Beam, 1.62);
        ax = lx; az = lz; bx = gx; by = weaveY; bz = gz;
      }
      q.card(Cut.Glow, x, 0.72, z, 0.36, 0.36, ARC_CORE, fade * 0.8, 0, 0, 1.55);
      q.card(Cut.Glow, u, 0.72, v, 0.42, 0.42, SOLAR_CORE, fade * 0.85, 0, 0, 1.6);
    } else if (kind === 'fuse') {
      q.deck(Cut.Corona, x, z, Math.max(1.0, rad), ARC_VIOLET, 0.75 * fade, t * 2, 1.45);
      q.card(Cut.Glow, x, 0.72, z, 0.36, 0.36, SOLAR_CORE, fade * 0.8, 0, 0, 1.55);
    } else {
      q.deck(Cut.Corona, x, z, rad * easeOut(t), SOLAR_BODY, fade * 0.74, t * 2.1, 1.38);
      q.deck(Cut.Corona, x, z, rad * 1.1 * easeOut(t), ARC_VIOLET, fade * 0.65, -t * 2.4, 1.35);
      if (ctx.spawn3D) {
        if (ctx.cel) {
          spawnPyroCelBurst(ctx.cel, x, z, Math.max(1.8, rad), x + z, 2, true, 0.92);
          spawnArcCelBolt(ctx.cel, x - rad * 0.6, 0.85, z, x + rad * 0.6, 0.85, z, x * 2 + z, 0.30, 0.32, 1, true);
        }
        ctx.feedback.flash(x, 0.9, z, SOLAR_BODY_HEX, 18, 6.5, 0.24, 3);
        ctx.feedback.shock(x, z, rad, 0.65, 0.36, true);
        if (pool) {
          spawnPyroBlastDome(pool, x, 0.04, z, rad * 0.68, rad * 0.48, 0.36, 2.25, x + z, {
            color: ARC_VIOLET_HEX,
            rimColor: SOLAR_BODY_HEX,
            mode: ShellMode.Arc,
          });
          if (!low) {
            pool.spawn({
              kind: 'vfx_shock_torus',
              x,
              y: 0.38,
              z,
              scale: 0.5,
              endScale: rad / 0.5,
              life: 0.36,
              color: SOLAR_BODY_HEX,
              rimColor: ARC_VIOLET_HEX,
              mode: ShellMode.Arc,
              fresnel: 2.2,
              cover: 0.56,
              hdr: 2.3,
              curve: 'burst',
            });
          }
        }
      }
    }
    return true;
  }

  // ── J8: BREACHER × PYRO — BLAST OFF (Rocket-thruster launch + vacuum firebomb!) ──
  if (id === 'breacher-pyro') {
    if (kind === 'well') {
      const a = Math.atan2(v - z, u - x);
      q.deck(Cut.Reticle, x, z, rad * (1.0 - 0.74 * t), t > 0.68 ? SOLAR_CORE : ORD_TUNGSTEN, 0.9, t, 1.38 + 0.35 * t);
      if (t < 0.45) {
        q.deckRotated(Cut.Chevron, x, z, 1.45, 1.18, -a, ORD_TUNGSTEN, (1 - t / 0.45) * 0.88, t, 1.45);
      }
      const n = low ? 4 : 10;
      for (let i = 0; i < n; i++) {
        const ang = (i * TAU) / n + (calm ? 0 : t * 2.4);
        const outer = rad * (1.0 - 0.72 * t);
        const inner = Math.max(0.25, outer - 0.95);
        q.line(x + Math.cos(ang) * outer, 0.45, z + Math.sin(ang) * outer, x + Math.cos(ang) * inner, 0.45, z + Math.sin(ang) * inner, 0.08, i % 2 ? SOLAR_BODY : ORD_TUNGSTEN, 0.86, 1, Cut.Strand, 1.5);
      }
      if (pool) {
        pool.pushImmediate({
          kind: 'vfx_molten_core',
          x,
          y: 0.56,
          z,
          scale: 0.32 + 0.32 * t * t,
          color: 0x262422,
          rimColor: SOLAR_BODY_HEX,
          roughness: 0.44,
          metallic: 0.55,
          emissiveCore: 1.9,
          hdr: 2.35,
        });
        if (ctx.spawn3D && !low) {
          pool.spawn({
            kind: 'vfx_shock_wedge',
            x,
            y: 0.56,
            z,
            scale: [0.9, 0.85, 1.65],
            endScale: 1.24,
            rotY: Math.PI * 0.5 - (a + Math.PI),
            life: 0.28,
            color: SOLAR_BODY_HEX,
            rimColor: 0xfff2d6,
            mode: ShellMode.Pyro,
            fresnel: 1.85,
            cover: 0.62,
            hdr: 2.35,
            curve: 'snap',
          });
          ctx.feedback.flash(x, 0.85, z, 0xf5c469, 14, 5.5, 0.18, 3);
        }
      }
    } else {
      q.deck(Cut.Corona, x, z, rad * easeOut(t), SOLAR_BODY, fade * 0.74, t * 2, 1.38);
      q.deck(Cut.Fault, x, z, rad * 1.02 * easeOut(t), ORD_TUNGSTEN, fade * 0.82, 1.4, 1.38);
      q.card(Cut.Glow, x, 0.72, z, rad * 0.32, rad * 0.32, ORD_CORE, Math.max(0, 1 - t * 2.1) * 0.72, 0, 0, 1.5);
      if (ctx.spawn3D) {
        if (ctx.cel) spawnPyroCelPillar(ctx.cel, x, z, Math.max(2.2, rad), 3.6, x + z, 3);
        ctx.feedback.flash(x, 1.0, z, SOLAR_CORE_HEX, 22, 8.5, 0.3, 3);
        ctx.feedback.shock(x, z, rad * 1.1, 0.82, 0.44, false);
        ctx.feedback.shock(x, z, rad, 0.65, 0.48, true);
        if (pool) {
          spawnPyroFlameFunnel(pool, x, 0.04, z, rad * 0.4, 2.2, 0.46, 2.35, x * 1.3 + z);
          spawnPyroBlastDome(pool, x, 0.04, z, rad * 0.76, rad * 0.5, 0.42, 2.3, x + z);
          spawnPyroMoltenCore(pool, x, 0.42, z, 0.42, 0.42, 2.4);
          if (!low) {
            pool.spawn({
              kind: 'vfx_shock_torus',
              x,
              y: 0.34,
              z,
              scale: 0.6,
              endScale: rad / 0.6,
              life: 0.38,
              color: ORD_TUNGSTEN_HEX,
              rimColor: SOLAR_CORE_HEX,
              mode: ShellMode.Ordnance,
              fresnel: 2.1,
              cover: 0.56,
              hdr: 2.3,
              curve: 'burst',
            });
            spawnSlagShards(pool, x, 0.38, z, 10, x * 1.7 + z, {
              spread: rad * 1.35,
              vyMin: 3.2,
              vyMax: 6.4,
              scale: 0.28,
              life: 0.6,
              gravity: -15,
              color: 0x2e343d,
              rimColor: ORD_TUNGSTEN_HEX,
              altColor: 0x221b16,
              altRim: SOLAR_BODY_HEX,
              hdr: 2.25,
            });
          }
        }
      }
    }
    return true;
  }

  // ── H1: FIRE WHIRL flare (Tier 3 spiraling solar vortex burst) ──
  if (id === 'fire-whirl') {
    q.deck(Cut.Vortex, x, z, rad * 0.88 * easeOut(clamp01(t * 1.6)), SOLAR_BODY, fade * 0.72, t * 4.2, 1.32);
    q.card(Cut.Glow, x, 0.55, z, rad * 0.24, rad * 0.24, SOLAR_CORE, Math.max(0, 1 - t * 2.2) * 0.68, 0, 0, 1.48);
    if (ctx.spawn3D) {
      if (ctx.cel) spawnPyroCelPillar(ctx.cel, x, z, Math.max(1.8, rad), 3.2, x + z, 2);
      ctx.feedback.flash(x, 0.9, z, SOLAR_BODY_HEX, 15, rad * 1.9, 0.22, 3);
      ctx.feedback.shock(x, z, rad, 0.56, 0.34, true);
      if (pool) {
        pool.spawn({
          kind: 'vfx_vortex_funnel',
          x,
          y: 0.04,
          z,
          scale: [rad * 0.56, 2.0, rad * 0.56],
          endScale: 1.24,
          spinY: calm ? 0 : 8.5,
          life: 0.44,
          color: SOLAR_BODY_HEX,
          rimColor: SOLAR_CORE_HEX,
          mode: ShellMode.Pyro,
          scrollU: 0.9,
          scrollV: 2.7,
          noiseScale: 2.2,
          dispAmp: 0.09,
          fresnel: 1.5,
          cover: 0.72,
          hdr: 2.3,
          curve: 'burst',
        });
        if (!low) {
          spawnPyroFlameBurst(pool, x, 0.08, z, rad * 0.85, 5, x * 1.7 + z, 0.4, 2.3, false, calm);
          pool.spawn({
            kind: 'vfx_shock_torus',
            x,
            y: 0.38,
            z,
            scale: 0.55,
            endScale: Math.min(2.4, rad / 0.55),
            vy: 2.8,
            spinY: calm ? 0 : 9,
            life: 0.4,
            color: SOLAR_AMBER_HEX,
            rimColor: SOLAR_CORE_HEX,
            mode: ShellMode.Pyro,
            fresnel: 2.2,
            cover: 0.56,
            hdr: 2.25,
            curve: 'burst',
          });
        }
      }
    }
    return true;
  }

  // ── F1: SECOND SUN solar flare (Tier 4 radiant coronal burst) ──
  if (id === 'second-sun') {
    q.deck(Cut.Corona, x, z, Math.min(3.2, rad) * easeOut(clamp01(t * 1.5)), SOLAR_BODY, fade * 0.74, t * 2.2, 1.32);
    q.card(Cut.Glow, x, 0.95, z, Math.min(0.95, rad * 0.3), Math.min(0.95, rad * 0.3), SOLAR_CORE, Math.max(0, 1 - t * 2.0) * 0.72, 0, 0, 1.5);
    if (ctx.spawn3D) {
      if (ctx.cel) spawnPyroCelPillar(ctx.cel, x, z, Math.min(3.4, rad), 4.0, x + z, 3);
      ctx.feedback.flash(x, 1.2, z, SOLAR_CORE_HEX, 22, 7.6, 0.28, 4);
      ctx.feedback.shock(x, z, Math.min(3.8, rad), 0.72, 0.42, true);
      if (pool) {
        spawnPyroMoltenCore(pool, x, 0.85, z, 0.52, 0.48, 2.45, { endScale: 0.48 });
        spawnPyroBlastDome(pool, x, 0.04, z, Math.min(2.6, rad * 0.78), 1.45, 0.44, 2.3, x * 2.1 + z);
        if (!low) {
          pool.spawn({
            kind: 'vfx_shock_torus',
            x,
            y: 0.78,
            z,
            scale: 0.65,
            endScale: Math.min(3.0, rad / 0.65),
            spinY: calm ? 0 : 4.2,
            life: 0.46,
            color: SOLAR_BODY_HEX,
            rimColor: SOLAR_CORE_HEX,
            mode: ShellMode.Pyro,
            fresnel: 2.2,
            cover: 0.56,
            hdr: 2.3,
            curve: 'burst',
          });
          spawnSlagShards(pool, x, 0.9, z, 6, x * 2.1 + z, { spread: rad * 1.25, vyMin: 2.2, vyMax: 4.8, scale: 0.26, life: 0.52 });
        }
      }
    }
    return true;
  }

  // ── F3: PHOENIX revival eruption (Tier 4 twin-wing solar rebirth flare) ──
  if (id === 'phoenix') {
    const spread = easeOut(clamp01(t * 1.8));
    q.deck(Cut.Corona, x, z, Math.min(2.8, rad) * spread, SOLAR_BODY, fade * 0.72, t * 2.4, 1.32);
    q.card(Cut.Glow, x, 0.88, z, rad * 0.28, rad * 0.28, SOLAR_CORE, Math.max(0, 1 - t * 2.0) * 0.72, 0, 0, 1.5);
    if (ctx.spawn3D) {
      if (ctx.cel) {
        spawnPyroCelSweep(ctx.cel, x, z, 0, Math.min(3.2, rad), 1.35, x + z);
        spawnPyroCelBurst(ctx.cel, x, z, Math.min(2.8, rad), x + z + 7, 3, true, 1.04);
      }
      ctx.feedback.flash(x, 1.1, z, SOLAR_CORE_HEX, 20, 6.8, 0.26, 4);
      ctx.feedback.shock(x, z, Math.min(3.2, rad), 0.68, 0.4, true);
      if (pool) {
        spawnPyroFlameFunnel(pool, x, 0.04, z, rad * 0.36, 2.3, 0.48, 2.4, x + z);
        spawnPyroBlastDome(pool, x, 0.04, z, rad * 0.72, rad * 0.48, 0.42, 2.3, x * 1.5 + z);
        if (!low) {
          for (let side = -1; side <= 1; side += 2) {
            pool.spawn({
              kind: 'vfx_flame_lick',
              x: x + side * 0.55,
              y: 0.62,
              z,
              vx: side * 2.6,
              vy: 1.8,
              scale: [0.95, 1.45, 0.85],
              endScale: 1.3,
              rotX: 0.72,
              rotY: side > 0 ? 0 : Math.PI,
              rotZ: side * 0.42,
              life: 0.48,
              color: SOLAR_BODY_HEX,
              rimColor: SOLAR_CORE_HEX,
              mode: ShellMode.Pyro,
              fresnel: 1.35,
              cover: 0.74,
              hdr: 2.35,
              curve: 'burst',
            });
          }
          pool.spawn({
            kind: 'vfx_shock_torus',
            x,
            y: 0.42,
            z,
            scale: 0.55,
            endScale: Math.min(2.8, rad / 0.55),
            life: 0.44,
            color: SOLAR_CORE_HEX,
            rimColor: SOLAR_BODY_HEX,
            mode: ShellMode.Pyro,
            fresnel: 2.2,
            cover: 0.56,
            hdr: 2.3,
            curve: 'burst',
          });
          spawnSlagShards(pool, x, 0.75, z, 6, x + z * 1.9, { spread: rad * 1.2, vyMin: 2.8, vyMax: 5.8, scale: 0.24, life: 0.5 });
        }
      }
    }
    return true;
  }

  return false;
}

export function drawPyroEvolvedMuzzle(
  q: BoonBatch,
  x: number,
  y: number,
  z: number,
  angle: number,
  form: Form,
  t: number,
): boolean {
  if (!isPyroEvolutionForm(form)) return false;
  const fade = 1 - t * t;
  const dx = Math.cos(angle);
  const dz = Math.sin(angle);
  if (form === 'Flare') {
    q.card(Cut.Glow, x + dx * 0.22, y, z + dz * 0.22, 0.42 * (1 - t * 0.3), 0.42 * (1 - t * 0.3), SOLAR_CORE, fade * 0.85, 0, 0, 1.95);
    q.deckRotated(Cut.Chevron, x + dx * 0.45, z + dz * 0.45, 0.62, 0.42, -angle, SOLAR_BODY, fade * 0.82, t, 1.65);
    return true;
  }
  if (form === 'Fuse') {
    q.deckRotated(Cut.Chevron, x + dx * 0.4, z + dz * 0.4, 0.68, 0.36, -angle, SOLAR_BODY, fade * 0.88, t, 1.75);
    for (let s = -1; s <= 1; s += 2) {
      q.card(Cut.Pearl, x + dx * 0.35 - dz * s * 0.18, y + 0.08, z + dz * 0.35 + dx * s * 0.18, 0.06, 0.08, SOLAR_CORE, fade, 0, 0, 1.9);
    }
    return true;
  }
  // Daybreak
  q.deckRotated(Cut.Chevron, x + dx * 0.52, z + dz * 0.52, 0.92, 0.68, -angle, SOLAR_BODY, fade * 0.9, 0.3, 1.85);
  q.card(Cut.Glow, x + dx * 0.3, y, z + dz * 0.3, 0.54, 0.54, SOLAR_CORE, fade * 0.85, 0, 0, 2.0);
  return true;
}
