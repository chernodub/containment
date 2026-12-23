import * as T from 'three';
import type { BoonVisualMeta } from '../../game/roguelike/boonMeta';
import type { Form } from '../../game/roguelike/evolutions';
import { authoredVariation as noise } from '../abilities/GraphicLanguage';
import { BoonBatch, Cut } from './BoonBatch';
import { BOON_PALETTE } from './BoonPalette';
import { Cadence, type EscalationProfile } from './BoonEscalation';
import type { BoonMeshPool } from './BoonMeshPool';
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

// Helper: spawn tumbling dark charred slag shards with solar-gold rims (Panel 02 & 06 contrast).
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
  const scale = opts.scale ?? 0.2;
  const life = opts.life ?? 0.56;
  const gravity = opts.gravity ?? -14.5;
  const color = opts.color ?? SOLAR_CHAR_HEX;
  const rimColor = opts.rimColor ?? SOLAR_BODY_HEX;
  const hdr = opts.hdr ?? 2.6;
  const cover = opts.cover ?? 0.88;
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
      kind: 'shard',
      x: x + Math.cos(a) * 0.18,
      y,
      z: z + Math.sin(a) * 0.18,
      vx: Math.cos(a) * spd,
      vy: vyMin + (vyMax - vyMin) * j,
      vz: Math.sin(a) * spd,
      gravity,
      scale: [s * 0.9, s * 1.15, s * 0.75],
      endScale: 0.28,
      rotX: a,
      rotY: i * 1.37 + seed,
      spinX: 6.2 * (i % 2 ? 1 : -1),
      spinY: 4.5,
      spinZ: 3.3,
      life: life * (0.82 + 0.34 * j),
      color: useAlt ? opts.altColor! : color,
      rimColor: useAlt ? (opts.altRim ?? rimColor) : rimColor,
      hdr,
      cover,
      curve: 'burst',
    });
  }
}

// Helper: draw Panel 02 hooked sickle flame blades radiating outward from (x, y, z).
function drawHookedFlameBurst(
  q: BoonBatch,
  x: number,
  y: number,
  z: number,
  radius: number,
  count: number,
  seed: number,
  t: number,
  fade: number,
  hdr: number,
  low: boolean,
  calm: boolean,
): void {
  const reach = radius * easeOut(clamp01(t * 1.45));
  const hScale = Math.min(1.25, hdr * 0.56);
  for (let i = 0; i < count && !q.full; i++) {
    const k = noise(seed + 3.1, i);
    const a = seed + (i * TAU) / count + (k - 0.5) * 0.34;
    const alt = i % 2 ? 1 : -1;
    const r = reach * (0.44 + 0.42 * k);
    const px = x + Math.cos(a) * r;
    const pz = z + Math.sin(a) * r;
    const sz = (0.28 + 0.16 * k) * Math.max(0.7, Math.min(1.15, radius * 0.34));
    const curl = calm ? 0.28 : 0.18 + 0.58 * t;
    // Tight hooked Crescent sickle blades + sparse upright tongues form Panel 02's fiery flower (no pale washout or overdraw).
    q.deckRotated(
      Cut.Crescent,
      px,
      pz,
      sz,
      sz * 0.8,
      -a + alt * 0.58,
      i % 3 === 0 ? SOLAR_CORE : SOLAR_BODY,
      fade * (0.9 + 0.1 * (1 - t)),
      curl,
      (i % 3 === 0 ? 1.32 : 1.15) * hScale,
    );
    if (!low && i % 3 === 0) {
      q.card(
        Cut.Tongue,
        px,
        y + 0.18 + 0.3 * easeOut(t) * (0.6 + 0.4 * k),
        pz,
        sz * 0.38,
        sz * 0.64,
        SOLAR_BODY,
        fade * 0.86,
        Math.cos(a) * 0.42 * alt,
        curl * 6 + i,
        1.18 * hScale,
      );
    }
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
  q.card(Cut.Starburst, px, py, pz, 0.34 + 0.14 * (1 - t), 0.34 + 0.14 * (1 - t), SOLAR_CORE, fade, t * 3.1, 0.15, 1.55 * hScale);
  if (withBead && !low && !calm && pool) {
    pool.pushImmediate({
      kind: 'orb',
      x: px,
      y: py,
      z: pz,
      scale: 0.13,
      rotY: t * 9,
      color: SOLAR_BODY_HEX,
      rimColor: SOLAR_CORE_HEX,
      hdr: 1.6,
      cover: 0.52,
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

  // ── Category E1: Singular Capstone FIRESTORM (Panel 06 lookdev) ──
  if (id === 'firestorm') {
    // Lightweight cinder-pool tick owned by Firestorm (never spawn a full capstone eruption on ticks).
    if (b.radius <= 0.5) {
      q.card(Cut.Starburst, x, 0.72, z, 0.38 * esc.scale, 0.38 * esc.scale, SOLAR_CORE, Math.max(0, 1 - t * 2.5), seed, t, 2.2 * esc.hdr);
      q.card(Cut.Tongue, x + Math.sin(seed) * 0.1, 0.52 + t * 0.26, z + Math.cos(seed) * 0.1, 0.26, 0.44, SOLAR_BODY, fade * 0.85, 0, seed + t * 5, 1.8 * esc.hdr);
      return true;
    }
    const colR = Math.min(low ? 2.6 : 3.2, Math.max(2.2, r));
    const rise = easeOut(clamp01(t * 3.6));
    const colH = (calm ? 2.3 : low ? 2.6 : 3.6) * (0.45 + 0.55 * rise);
    // 1. Towering vertical cyclonic solar column (1 crisp plume on Low, plume + 2 sleek side tongues on High)
    if (low) {
      q.card(
        Cut.Plume,
        x,
        colH * 0.46,
        z,
        0.78 * (0.72 + 0.3 * rise),
        colH * 0.56,
        SOLAR_CORE,
        fade * 0.94,
        0,
        seed + (calm ? 0 : t * 8),
        1.42,
      );
    } else {
      for (let i = -1; i <= 1; i++) {
        const ox = i * 0.28 * colR * 0.32;
        const oz = (i === 0 ? 0 : i * -0.14);
        const h = colH * (i === 0 ? 1.0 : 0.74);
        q.card(
          i === 0 ? Cut.Plume : Cut.Tongue,
          x + ox,
          h * 0.46,
          z + oz,
          (i === 0 ? 0.78 : 0.52) * (0.72 + 0.3 * rise),
          h * 0.58,
          i === 0 ? SOLAR_CORE : SOLAR_BODY,
          fade * (i === 0 ? 0.94 : 0.86),
          i * -0.16,
          seed + i * 2.1 + (calm ? 0 : t * 8),
          i === 0 ? 1.48 : 1.28,
        );
      }
    }
    q.card(Cut.Starburst, x, 0.75, z, colR * 0.54 * (0.7 + 0.38 * snap), colR * 0.54 * (0.7 + 0.38 * snap), SOLAR_CORE, Math.max(0, 1 - t * 2.1), seed, t, 1.75);
    // 2. Solar corona ring + hooked base flame petals (no redundant Cut.Cinder oil-bed shader overdraw on bursts!)
    q.deck(Cut.Corona, x, z, colR * (0.38 + 0.62 * easeOut(t)), SOLAR_BODY, fade * 0.9, t * 2.2, 1.32);
    drawHookedFlameBurst(q, x, 0.16, z, colR * 0.98, low ? 3 : 6, seed, t, fade, 1.15, low, calm);
    // 3. 3D Twisted Vortex Cone + stacked ascending heat rings + dark charred slag chunks
    if (ctx.spawn3D) {
      ctx.feedback.flash(x, 1.4, z, SOLAR_CORE_HEX, 24 * esc.light, 9.5, 0.36, 4);
      ctx.feedback.shock(x, z, colR * 1.15, 0.78, 0.52, true);
      if (pool) {
        pool.spawn({
          kind: 'cone',
          x,
          y: 0.25,
          z,
          scale: [1.22, 2.55, 1.22],
          endScale: 1.28,
          rotX: Math.PI,
          spinY: calm ? 0 : 9,
          life: 0.56 * esc.linger,
          color: SOLAR_AMBER_HEX,
          rimColor: SOLAR_BODY_HEX,
          hdr: 1.48,
          cover: 0.16,
          curve: 'burst',
        });
        const ringCount = low ? 1 : 2;
        for (let i = 0; i < ringCount; i++) {
          pool.spawn({
            kind: 'ring',
            x,
            y: 0.38 + i * 0.68,
            z,
            vy: calm ? 0 : 4.5 + i * 0.75,
            scale: 0.9 + i * 0.16,
            endScale: 1.85 + i * 0.22,
            spinY: (i % 2 ? -1 : 1) * (calm ? 0 : 11),
            life: (0.48 + i * 0.08) * esc.linger,
            color: SOLAR_AMBER_HEX,
            rimColor: SOLAR_CORE_HEX,
            hdr: 1.45,
            cover: 0.16,
            curve: 'burst',
          });
        }
        if (!low) {
          spawnSlagShards(pool, x, 0.3, z, Math.round(10 * esc.density), seed, {
            spread: colR * 1.45,
            vyMin: 3.5,
            vyMax: 7.5,
            scale: 0.28,
            life: 0.72 * esc.linger,
            gravity: -15,
            color: SOLAR_CHAR_HEX,
            rimColor: SOLAR_BODY_HEX,
            hdr: 1.35,
            cover: 0.96,
          });
        }
      }
    }
    return true;
  }

  // ── Category C1: INCENDIARY weapon core ──
  if (id === 'incendiary') {
    if (b.radius > 0.5) {
      // Cinder flare burst
      q.card(Cut.Starburst, x, 0.65, z, 0.95 * esc.scale, 0.95 * esc.scale, SOLAR_CORE, Math.max(0, 1 - t * 2.4), seed, t, 2.3 * esc.hdr);
      q.deck(Cut.Corona, x, z, r * easeOut(t), SOLAR_BODY, fade * 0.72, seed + t * 1.5, 1.65 * esc.hdr);
      if (esc.step >= 2) drawHookedFlameBurst(q, x, 0.2, z, r * 0.75, 4, seed, t, fade, esc.hdr, low, calm);
      return true;
    }
    // Restrained single crisp upward-hooking ignition lick + tiny glint + 2-3 rising sparks
    q.card(
      Cut.Crescent,
      x + Math.sin(seed) * 0.08,
      0.78 + t * 0.28,
      z + Math.cos(seed) * 0.08,
      0.46 * esc.scale,
      0.62 * esc.scale,
      SOLAR_BODY,
      fade,
      -Math.PI / 2 + (noise(seed, 1) - 0.5) * 0.55,
      t * 0.5,
      2.2 * esc.hdr,
    );
    q.card(Cut.Starburst, x, 0.85, z, 0.3 * esc.scale, 0.3 * esc.scale, SOLAR_CORE, Math.max(0, 1 - t * 2.6), seed, t, 2.8 * esc.hdr);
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
        2.1 * esc.hdr,
      );
    }
    return true;
  }

  // ── Category D1: SCAVENGER / Kindling Form A (Slow Burn carrier crown) ──
  if (id === 'scavenger') {
    q.card(Cut.Corona, x, 1.42, z, 0.62 * esc.scale, 0.62 * esc.scale, SOLAR_BODY, fade * 0.9, 0, t * 2, 2.4 * esc.hdr);
    q.card(Cut.Starburst, x, 1.42, z, 0.34 * esc.scale, 0.34 * esc.scale, SOLAR_CORE, fade * 0.8, seed, t, 2.6 * esc.hdr);
    if (ctx.spawn3D && !low && pool) {
      pool.spawn({
        kind: 'ring',
        x,
        y: 1.45,
        z,
        scale: 0.45,
        endScale: 1.18,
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
    return true;
  }

  // ── Category D2: COMBUSTION — Form A (Contact Burn Panel 02) vs Form B (Distant Spark) ──
  if (id === 'combustion') {
    const isB = form === 'b';
    const blastR = Math.min(low ? 2.4 : 2.9, Math.max(2.0, r));
    if (isB && t < 0.28) {
      // Distant Spark lead-in spear from incoming shot vector (u,v -> x,z) or along angle
      const hasOrigin = Math.hypot(b.u - x, b.v - z) > 0.25;
      const sx = hasOrigin ? b.u : x - Math.cos(angle) * 2.8;
      const sz = hasOrigin ? b.v : z - Math.sin(angle) * 2.8;
      const spearT = easeOut(clamp01(t / 0.22));
      const hx = sx + (x - sx) * spearT;
      const hz = sz + (z - sz) * spearT;
      q.line(sx, 0.92, sz, hx, 0.92, hz, 0.16, SOLAR_CORE, 1 - t * 2.4, t * 4, Cut.Beam, 3.1 * esc.hdr);
      q.card(Cut.Chevron, hx, 0.92, hz, 0.46, 0.42, SOLAR_BODY, 1 - t * 2.2, angle, t, 2.8 * esc.hdr);
    }
    const coreScale = blastR * (isB ? 0.42 : 0.48) * (0.72 + 0.38 * snap);
    q.card(Cut.Starburst, x, 0.62, z, coreScale, coreScale, SOLAR_CORE, Math.max(0, 1 - t * 1.9), seed + (calm ? 0 : t * 0.5), t, 1.72);
    q.deck(Cut.Corona, x, z, blastR * 0.9 * easeOut(clamp01(t * 1.65)), SOLAR_BODY, fade * 0.9, t * 2.1, 1.24);
    drawHookedFlameBurst(q, x, 0.35, z, blastR * 0.94, low ? 3 : isB ? 4 : 6, seed, t, fade, 1.15, low, calm);
    if (isB && !low) {
      // Elevated spark fountain for Distant Spark
      for (let i = 0; i < 4; i++) {
        const a = seed + i * 1.05;
        q.card(Cut.Pearl, x + Math.cos(a) * (0.4 + 0.8 * t), 0.7 + (1.4 + 0.6 * (i % 2)) * easeOut(t), z + Math.sin(a) * (0.4 + 0.8 * t), 0.06, 0.09, SOLAR_CORE, fade, 0, 0, 1.55);
      }
    }
    if (ctx.spawn3D) {
      ctx.feedback.flash(x, 0.9, z, isB ? SOLAR_CORE_HEX : 0xffb440, (isB ? 13 : 14) * esc.light, blastR * 2.0, 0.24, 2);
      ctx.feedback.shock(x, z, blastR * 1.15, isB ? 0.48 : 0.55, 0.4, true);
      if (!low && pool) {
        if (isB) {
          pool.spawn({
            kind: 'orb',
            x,
            y: 0.9,
            z,
            scale: 0.24,
            endScale: 0.54,
            life: 0.16,
            color: SOLAR_BODY_HEX,
            rimColor: SOLAR_CORE_HEX,
            hdr: 1.55,
            cover: 0.42,
            curve: 'snap',
          });
        }
        spawnSlagShards(pool, x, 0.32, z, Math.round((isB ? 5 : 7) * esc.density), seed, {
          spread: blastR * 1.35,
          vyMin: 2.5,
          vyMax: 5.2,
          scale: 0.25,
          life: 0.58 * esc.linger,
          color: SOLAR_CHAR_HEX,
          rimColor: SOLAR_BODY_HEX,
          hdr: 1.35,
          cover: 0.95,
        });
      }
    }
    return true;
  }

  // ── Category D3: VOLATILE REMAINS — Form A (Short Fuse 95u) vs Form B (Dash Fuse 165u) ──
  if (id === 'volatile-remains') {
    const isB = form === 'b';
    const blastR = isB ? Math.min(low ? 2.9 : 3.5, Math.max(2.9, r)) : Math.min(low ? 2.1 : 2.5, Math.max(2.0, r));
    q.card(Cut.Starburst, x, 0.72, z, blastR * (isB ? 0.46 : 0.4), blastR * (isB ? 0.46 : 0.4), SOLAR_CORE, Math.max(0, 1 - t * 2.0), seed, t, isB ? 1.72 : 1.55);
    if (!low) {
      q.card(Cut.Plume, x, 0.48 + easeOut(t) * (isB ? 1.05 : 0.65), z, blastR * 0.36, blastR * (isB ? 0.54 : 0.42), isB ? SOLAR_BODY : SOLAR_AMBER, fade * 0.86, 0, seed + t * 4, 1.22);
    }
    q.deck(Cut.Corona, x, z, blastR * 0.92 * easeOut(clamp01(t * 1.5)), SOLAR_BODY, fade * 0.88, t * 2.2, 1.24);
    if (isB) {
      drawHookedFlameBurst(q, x, 0.35, z, blastR * 0.94, low ? 3 : 5, seed, t, fade, 1.15, low, calm);
    }
    if (ctx.spawn3D) {
      ctx.feedback.flash(x, 0.95, z, isB ? SOLAR_CORE_HEX : SOLAR_BODY_HEX, (isB ? 18 : 12) * esc.light, blastR * 1.9, isB ? 0.28 : 0.2, isB ? 3 : 2);
      ctx.feedback.shock(x, z, blastR, isB ? 0.58 : 0.42, isB ? 0.42 : 0.32, true);
      if (!low && pool) {
        if (isB) {
          pool.spawn({
            kind: 'ring',
            x,
            y: 0.4,
            z,
            scale: 0.7,
            endScale: blastR * 0.92 / 0.7,
            spinY: 2.4,
            life: 0.38,
            color: SOLAR_BODY_HEX,
            rimColor: SOLAR_CORE_HEX,
            hdr: 1.48,
            cover: 0.16,
            curve: 'burst',
          });
        }
        spawnSlagShards(pool, x, 0.35, z, isB ? 10 : 5, seed, {
          spread: blastR * 1.25,
          vyMin: 2.8,
          vyMax: isB ? 6.4 : 4.8,
          scale: isB ? 0.26 : 0.2,
          life: 0.58,
          color: SOLAR_CHAR_HEX,
          rimColor: SOLAR_BODY_HEX,
          hdr: 1.35,
          cover: 0.94,
        });
      }
    }
    return true;
  }

  // ── Category D4: FRAGMENTATION — Form A (Through Spray ±32°) vs Form B (Side Spray ±90°) vs Legacy (±69.5°) ──
  if (id === 'fragmentation') {
    const isB = form === 'b';
    const isA = form === 'a';
    const reach = Math.max(3.2, r * 0.78);
    q.card(Cut.Starburst, x, 0.78, z, 0.72 * esc.scale, 0.72 * esc.scale, SOLAR_CORE, Math.max(0, 1 - t * 2.5), angle, t, 1.75);
    const sweep = easeOut(clamp01(t * 2.2));
    if (isB) {
      // Twin perpendicular lateral fiery flame spray wings at angle +PI/2 and angle -PI/2 (sleek, NOT blocky!)
      for (let side = -1; side <= 1; side += 2) {
        const wa = angle + side * (Math.PI / 2);
        const halfW = Math.PI / 4;
        const streakCount = low ? 4 : 7;
        for (let i = 0; i < streakCount; i++) {
          const sa = wa + ((i + 0.5) / streakCount - 0.5) * 2 * halfW;
          const len = reach * (0.62 + 0.38 * noise(seed + side, i)) * sweep;
          q.line(x + Math.cos(sa) * 0.2, 0.58, z + Math.sin(sa) * 0.2, x + Math.cos(sa) * len, 0.45, z + Math.sin(sa) * len, 0.08 + (i % 2) * 0.05, i % 3 === 0 ? SOLAR_CORE : SOLAR_BODY, fade * 0.92, 1, Cut.Strand, 1.45);
          if (!low && i % 2 === 0) {
            q.card(Cut.Tongue, x + Math.cos(sa) * len * 0.75, 0.38, z + Math.sin(sa) * len * 0.75, 0.32, 0.62, SOLAR_AMBER, fade * 0.85, Math.cos(sa) * 0.45, seed + i + t * 7, 1.32);
          }
        }
        q.deckRotated(Cut.Crescent, x + Math.cos(wa) * reach * 0.42 * sweep, z + Math.sin(wa) * reach * 0.42 * sweep, reach * 0.38, reach * 0.42, -wa, SOLAR_BODY, fade * 0.78, 0.35 + t * 0.3, 1.28);
        if (ctx.spawn3D && !low && pool) {
          spawnSlagShards(pool, x, 0.62, z, Math.round(4 * esc.density), seed + side * 7, {
            spread: reach * 2.1,
            vyMin: 1.4,
            vyMax: 3.1,
            scale: 0.24,
            life: 0.38,
            gravity: -8,
            color: SOLAR_AMBER_HEX,
            rimColor: SOLAR_CORE_HEX,
            hdr: 1.5,
            cover: 0.88,
            angleCenter: wa,
            halfArc: halfW,
          });
        }
      }
    } else {
      // Form A tight forward molten shrapnel cone (±32°) or Legacy (±69.5°)
      const halfArc = isA ? (32 * Math.PI) / 180 : fragmentHalfAngle;
      const dx = Math.cos(angle);
      const dz = Math.sin(angle);
      const streakCount = low ? 5 : 9;
      for (let i = 0; i < streakCount; i++) {
        const sa = angle + ((i + 0.5) / streakCount - 0.5) * 2 * halfArc;
        const len = reach * (0.68 + 0.32 * noise(seed, i)) * sweep;
        q.line(x + Math.cos(sa) * 0.2, 0.58, z + Math.sin(sa) * 0.2, x + Math.cos(sa) * len, 0.45, z + Math.sin(sa) * len, 0.08 + (i % 2) * 0.05, i % 3 === 0 ? SOLAR_CORE : SOLAR_BODY, fade * 0.94, 1, Cut.Strand, 1.48);
        if (!low && i % 2 === 0) {
          q.card(Cut.Tongue, x + Math.cos(sa) * len * 0.72, 0.38, z + Math.sin(sa) * len * 0.72, 0.3, 0.58, SOLAR_AMBER, fade * 0.86, Math.cos(sa) * 0.42, seed + i + t * 7, 1.32);
        }
      }
      if (isA) {
        q.deckRotated(Cut.Cinder, x + dx * reach * 0.44, z + dz * reach * 0.44, reach * 0.42, reach * 0.24, -angle, SOLAR_BODY, fade * 0.58, Math.abs(seed), 1.15);
      }
      if (ctx.spawn3D && !low && pool) {
        spawnSlagShards(pool, x, 0.62, z, Math.round((isA ? 7 : 6) * esc.density), seed, {
          spread: reach * 2.2,
          vyMin: 1.5,
          vyMax: 3.4,
          scale: 0.24,
          life: 0.42,
          gravity: -8,
          color: SOLAR_BODY_HEX,
          rimColor: SOLAR_CORE_HEX,
          hdr: 1.5,
          cover: 0.86,
          angleCenter: angle,
          halfArc,
        });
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
    q.deck(Cut.Corona, x, z, r * 1.08 * easeOut(t), ARC_VIOLET, fade * 0.86, t * 2.4, 1.42);
    q.deck(Cut.Corona, x, z, r * 0.72 * easeOut(t), SOLAR_BODY, fade * 0.9, -t * 2.1, 1.45);
    q.card(Cut.Starburst, x, 0.86, z, r * 0.46, r * 0.46, SOLAR_CORE, Math.max(0, 1 - t * 2.0), seed, t, 1.75);
    if (ctx.spawn3D) {
      ctx.feedback.flash(x, 0.9, z, SOLAR_BODY_HEX, 16 * esc.light, 6.2, 0.24, 3);
      ctx.feedback.shock(x, z, r, 0.62, 0.4, true);
      if (!low && pool) {
        pool.spawn({
          kind: 'orb',
          x,
          y: 0.78,
          z,
          scale: 0.45,
          endScale: 1.9,
          life: 0.28,
          color: ARC_VIOLET_HEX,
          rimColor: SOLAR_BODY_HEX,
          hdr: 1.65,
          cover: 0.3,
          curve: 'snap',
        });
        pool.spawn({
          kind: 'ring',
          x,
          y: 0.5,
          z,
          scale: 0.5,
          endScale: 2.4 / 0.5,
          rotX: 0.38,
          spinY: 4.5,
          life: 0.38,
          color: SOLAR_BODY_HEX,
          rimColor: ARC_CYAN_HEX,
          hdr: 1.55,
          cover: 0.18,
          curve: 'burst',
        });
      }
    }
    return true;
  }

  // J2: LIVE FUSE (Pyro × Arc)
  if (id === 'live-fuse') {
    const snap = clamp01(t / 0.22);
    if (t < 0.24) {
      q.deck(Cut.Reticle, x, z, r * (1.0 - 0.3 * snap), snap > 0.5 ? SOLAR_BODY : ARC_VIOLET, 0.95, snap, 2.8 * esc.hdr);
    }
    q.deck(Cut.Corona, x, z, r * easeOut(t), ARC_CYAN, fade * 0.72, t * 2.5, 2.3 * esc.hdr);
    q.deck(Cut.Corona, x, z, r * 0.78 * easeOut(t), SOLAR_BODY, fade * 0.88, -t * 1.9, 2.5 * esc.hdr);
    q.card(Cut.Starburst, x, 0.85, z, r * 0.54, r * 0.54, SOLAR_CORE, fade, seed + t * 2, t, 3.1 * esc.hdr);
    if (ctx.spawn3D) {
      ctx.feedback.flash(x, 0.9, z, SOLAR_BODY_HEX, 15 * esc.light, 5.5, 0.22, 3);
      ctx.feedback.shock(x, z, r, 0.5, 0.3, false);
      if (!low && pool) {
        pool.spawn({
          kind: 'ring',
          x,
          y: 0.62,
          z,
          scale: 1.5,
          endScale: 0.28,
          life: 0.16,
          color: ARC_VIOLET_HEX,
          rimColor: SOLAR_CORE_HEX,
          hdr: 3.2,
          cover: 0.3,
          curve: 'implode',
        });
      }
    }
    return true;
  }

  // J3: METEOR SLAM (Pyro × Ordnance)
  if (id === 'meteor-slam') {
    q.deck(Cut.Fault, x, z, r * easeOut(clamp01(t * 1.8)), ORD_TUNGSTEN, fade * 0.94, seed, 2.2 * esc.hdr);
    q.deck(Cut.Corona, x, z, r * 0.9 * easeOut(t), SOLAR_BODY, fade * 0.9, t * 2, 2.4 * esc.hdr);
    q.deck(Cut.Cinder, x, z, r * 0.82, SOLAR_BODY, fade * 0.74, Math.abs(seed), 1.45 * esc.hdr);
    q.card(Cut.Starburst, x, 0.85, z, r * 0.64, r * 0.64, ORD_CORE, Math.max(0, 1 - t * 2.1), angle, t, 3.2 * esc.hdr);
    q.deckRotated(Cut.Chevron, x + dx * r * 0.35, z + dz * r * 0.35, r * 0.68, r * 0.62, -angle, ORD_TUNGSTEN, fade * 0.9, t, 2.6 * esc.hdr);
    drawHookedFlameBurst(q, x, 0.3, z, r * 0.95, low ? 3 : 6, seed, t, fade, esc.hdr, low, calm);
    if (ctx.spawn3D) {
      ctx.feedback.flash(x, 1.0, z, SOLAR_BODY_HEX, 20 * esc.light, 7.5, 0.28, 3);
      ctx.feedback.shock(x, z, r * 1.1, 0.78, 0.42, false);
      ctx.feedback.shock(x, z, r, 0.55, 0.45, true);
      if (!low && pool) {
        pool.spawn({
          kind: 'ring',
          x,
          y: 0.32,
          z,
          scale: 0.6,
          endScale: r / 0.6,
          spinY: 2.0,
          life: 0.42,
          color: ORD_TUNGSTEN_HEX,
          rimColor: SOLAR_BODY_HEX,
          hdr: 3.0,
          cover: 0.3,
          curve: 'burst',
        });
        spawnSlagShards(pool, x, 0.4, z, Math.round(10 * esc.density), seed, {
          spread: r * 1.35,
          vyMin: 3.5,
          vyMax: 6.8,
          scale: 0.22,
          life: 0.62,
          gravity: -16,
          color: ORD_STEEL_HEX,
          rimColor: ORD_TUNGSTEN_HEX,
          altColor: SOLAR_CHAR_HEX,
          altRim: SOLAR_BODY_HEX,
          hdr: 2.6,
          cover: 0.9,
        });
      }
    }
    return true;
  }

  // J4: COMET TRAIL (Pyro × Ordnance)
  if (id === 'comet-trail') {
    const len = 4.6 * esc.scale;
    const sweep = calm ? 1 : easeOut(clamp01(t * 2.2));
    q.deckRotated(Cut.Chevron, x + dx * 0.6, z + dz * 0.6, 1.5, 1.25, -angle, SOLAR_CORE, fade * 0.95, t, 3.0 * esc.hdr);
    q.line(x, 0.42, z, x + dx * len * sweep, 0.42, z + dz * len * sweep, 0.34, ORD_TUNGSTEN, fade * 0.85, t * 4, Cut.Beam, 2.3 * esc.hdr);
    q.line(x, 0.48, z, x + dx * len * sweep, 0.48, z + dz * len * sweep, 0.16, SOLAR_CORE, fade * 0.9, t * 5, Cut.Beam, 2.8 * esc.hdr);
    const n = low ? 2 : 4;
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n;
      if (f > sweep) continue;
      q.deckRotated(Cut.Crescent, x + dx * len * f, z + dz * len * f, 0.85, 0.72, -angle + (i % 2 ? 0.5 : -0.5), SOLAR_BODY, fade * 0.82, t * 0.6, 2.3 * esc.hdr);
    }
    if (ctx.spawn3D) {
      ctx.feedback.flash(x, 0.9, z, 0xf5c469, 14 * esc.light, 5.5, 0.22, 3);
      ctx.feedback.shock(x, z, 3.0, 0.5, 0.4, true);
      if (!low && pool) {
        pool.spawn({
          kind: 'cone',
          x,
          y: 0.68,
          z,
          vx: dx * 8,
          vz: dz * 8,
          scale: [0.55, 1.4, 0.55],
          endScale: 1.25,
          rotZ: -Math.PI / 2,
          rotY: -angle,
          life: 0.34,
          color: SOLAR_BODY_HEX,
          rimColor: SOLAR_CORE_HEX,
          hdr: 3.1,
          cover: 0.24,
          curve: 'snap',
        });
      }
    }
    return true;
  }

  // J5: BACKDRAFT (Pyro × Logistics — split-wake suction -> eruption)
  if (id === 'backdraft') {
    const suck = !calm && t < 0.22;
    q.deck(Cut.Corona, x, z, r * 1.05 * easeOut(t), LOG_EMERALD, fade * 0.78, t * 2, 2.1 * esc.hdr);
    q.deck(Cut.Corona, x, z, r * 0.76 * easeOut(t), SOLAR_BODY, fade * 0.92, -t * 2.2, 2.4 * esc.hdr);
    for (let side = -1; side <= 1; side += 2) {
      const px = -dz * side;
      const pz = dx * side;
      if (suck) {
        const s = 1 - t / 0.22;
        q.card(Cut.Plume, x + px * (0.6 + 1.1 * s) - dx * 0.5, 0.65, z + pz * (0.6 + 1.1 * s) - dz * 0.5, 0.62, 0.92, LOG_MINT, 0.78, side * 0.35, t * 6, 2.1 * esc.hdr);
        q.deckRotated(Cut.Chevron, x + px * (0.7 + 0.9 * s), z + pz * (0.7 + 0.9 * s), 0.78, 0.62, -angle + Math.PI, LOG_EMERALD, 0.85, t, 2.2 * esc.hdr);
      } else {
        const blast = easeOut(clamp01((t - 0.16) / 0.84));
        const ox = x + px * (0.85 + r * 0.55 * blast);
        const oz = z + pz * (0.85 + r * 0.55 * blast);
        q.deckRotated(Cut.Crescent, ox, oz, r * 0.62, r * 0.52, -angle + side * 0.95, side > 0 ? SOLAR_BODY : LOG_MINT, fade * 0.92, t * 0.5, 2.5 * esc.hdr);
        q.card(Cut.Plume, ox, 0.62, oz, 0.62, 0.95, SOLAR_BODY, fade * 0.86, -side * 0.3, seed + t * 5, 2.2 * esc.hdr);
      }
    }
    if (ctx.spawn3D) {
      ctx.feedback.flash(x, 0.9, z, SOLAR_BODY_HEX, 16 * esc.light, 6.2, 0.24, 3);
      ctx.feedback.shock(x, z, r, 0.65, 0.44, true);
      if (!low && pool) {
        spawnSlagShards(pool, x, 0.4, z, 6, seed, {
          spread: r * 1.4,
          vyMin: 2.2,
          vyMax: 4.5,
          scale: 0.2,
          life: 0.5,
          color: SOLAR_BODY_HEX,
          rimColor: LOG_EMERALD_HEX,
          hdr: 2.6,
          cover: 0.78,
        });
      }
    }
    return true;
  }

  // J6: FLASH VENT (Pyro × Logistics — dual-nozzle pressurized exhaust plume)
  if (id === 'flash-vent') {
    const len = b.radius > 1.8 ? b.radius : ventLength;
    const sweep = calm ? 1 : easeOut(clamp01(t * 3.0));
    q.deck(Cut.Glyph, x, z, 0.82, LOG_EMERALD, fade * 0.9, t * 1.5, 2.2 * esc.hdr);
    q.card(Cut.Starburst, x, 0.62, z, 0.78, 0.78, SOLAR_CORE, Math.max(0, 1 - t * 2.2), angle, t, 3.0 * esc.hdr);
    const n = low ? 3 : 5;
    for (let i = 0; i < n; i++) {
      const f = (i + 0.45) / n;
      if (f > sweep) continue;
      const px = x + dx * len * f;
      const pz = z + dz * len * f;
      const col = i % 2 === 0 ? LOG_MINT : SOLAR_BODY;
      q.deckRotated(Cut.Chevron, px, pz, 0.92 - 0.22 * f, 0.86 - 0.22 * f, -angle, col, fade * 0.92, t, 2.7 * esc.hdr);
      q.card(Cut.Plume, px, 0.52, pz, 0.52, 0.78 - 0.22 * f, i % 2 === 0 ? SOLAR_BODY : SOLAR_AMBER, fade * 0.76, -dx * 0.6, seed + i + t * 7, 2.1 * esc.hdr);
    }
    for (let side = -1; side <= 1; side += 2) {
      const sx = -dz * side * 0.34;
      const sz = dx * side * 0.34;
      q.line(x + sx, 0.55, z + sz, x + sx + dx * len * sweep, 0.55, z + sz + dz * len * sweep, 0.16, side > 0 ? SOLAR_BODY : LOG_EMERALD, fade * 0.82, t * 6, Cut.Beam, 2.5 * esc.hdr);
    }
    if (ctx.spawn3D) {
      ctx.feedback.flash(x, 0.9, z, SOLAR_BODY_HEX, 15 * esc.light, 6.0, 0.22, 3);
      ctx.feedback.shock(x + dx * len * 0.45, z + dz * len * 0.45, len * 0.5, 0.68, 0.48, true);
      if (!low && pool) {
        pool.spawn({
          kind: 'cone',
          x,
          y: 0.6,
          z,
          scale: [0.65, 2.2, 0.65],
          endScale: 1.25,
          rotZ: -Math.PI / 2,
          rotY: -angle,
          life: 0.28,
          color: SOLAR_BODY_HEX,
          rimColor: LOG_EMERALD_HEX,
          hdr: 3.1,
          cover: 0.22,
          curve: 'snap',
        });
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
      q.deckRotated(Cut.Chevron, wx, wz, 0.92, 0.76, -a, SOLAR_BODY, fade * 0.84, t, 2.2 * esc.hdr);
      q.card(Cut.Plume, u, 0.35, v, 0.42, 0.55, SOLAR_AMBER, fade * 0.7, 0, seed + t * 5, 1.8 * esc.hdr);
    }
    return true;
  }

  // D3: VOLATILE REMAINS Form B Dash Fuse snap tether
  if (id === 'volatile-remains' && form === 'b') {
    q.line(x, 0.78, z, u, 0.42, v, 0.2, SOLAR_CORE, fade, t * 6, Cut.Beam, 3.4 * esc.hdr);
    q.card(Cut.Starburst, x, 0.78, z, 0.42, 0.42, SOLAR_CORE, fade, seed, t, 3.0 * esc.hdr);
    q.card(Cut.Starburst, u, 0.42, v, 0.56, 0.56, SOLAR_BODY, fade, seed + 1, t, 3.2 * esc.hdr);
    return true;
  }

  // D4: FRAGMENTATION per-victim glowing shrapnel streak
  if (id === 'fragmentation') {
    q.line(x, 0.68, z, u, 0.65, v, 0.14, SOLAR_BODY, fade, 1, Cut.Strand, 2.6 * esc.hdr);
    q.card(Cut.Starburst, u, 0.68, v, 0.42, 0.42, SOLAR_CORE, fade, seed, t, 2.6 * esc.hdr);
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
      q.line(ax, 0.78, az, tx, 0.78, tz, isPlasma ? 0.16 : 0.12, isPlasma ? ARC_VIOLET : ARC_CYAN, fade, -kink, Cut.Discharge, 2.9 * esc.hdr);
      q.line(bx, 0.76, bz, gx, 0.76, gz, isPlasma ? 0.14 : 0.08, SOLAR_BODY, fade * 0.94, f * 3, Cut.Beam, 2.8 * esc.hdr);
      ax = tx; az = tz; bx = gx; bz = gz;
    }
    q.card(Cut.Starburst, u, 0.78, v, 0.52, 0.52, SOLAR_CORE, fade, seed, t, 3.0 * esc.hdr);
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
    q.deck(Cut.Cinder, x, z, r, SOLAR_BODY, fade * 0.88, Math.abs(seed), 1.45);
    const count = low ? 2 : 4;
    for (let i = 0; i < count; i++) {
      const a = Math.abs(seed) + (i * TAU) / count + (noise(seed, i) - 0.5) * 0.45;
      // Push perimeter flames outward so the dark glossy oil bed stays clearly legible.
      const s = r * (0.58 + 0.34 * noise(seed, i + 9));
      const u = x + Math.cos(a) * s;
      const v = z + Math.sin(a) * s;
      const pulse = calm ? 0.5 : 0.5 + 0.5 * Math.sin(phase + i * 3.6);
      const h = (0.18 + 0.24 * noise(seed, i + 4) + 0.14 * pulse) * Math.min(1.2, r * 0.85);
      q.card(Cut.Tongue, u, h * 0.85, v, h * 0.54, h, SOLAR_BODY, 0.88 * fade, 0.18 * Math.cos(a), phase * 1.4 + i, 1.85);
      if (!low && !calm) {
        const lift = (phase * 0.27 + i * 0.42) % 1;
        q.card(Cut.Pearl, u + 0.12 * Math.sin(phase + i), 0.28 + 0.9 * lift, v, 0.036, 0.056, SOLAR_CORE, (1 - lift) * fade, 0, 0, 2.2);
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
      q.card(Cut.Starburst, x, 0.38 + bob, z, 0.36, 0.36, SOLAR_BODY, 0.9, t, 0.2, 2.4);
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
  q.card(Cut.Starburst, x + dx * 0.25, y, z + dz * 0.25, 0.68, 0.68, SOLAR_CORE, 0.92, angle, 0.2, 2.9);
  q.deckRotated(Cut.Chevron, x, z, 1.05, 0.92, -angle, SOLAR_BODY, 0.88, 0.3, 2.3);
  const count = low || calm ? 4 : 6;
  for (let i = 0; i < count; i++) {
    const k = i / count;
    const side = (i % 2 ? 1 : -1) * (0.36 - k * 0.14);
    const u = x - dx * length * k - dz * side;
    const v = z - dz * length * k + dx * side;
    const h = y + 0.18 * Math.sin(i * 3.2 + (calm ? 0 : time * 10));
    q.card(
      i % 2 === 0 ? Cut.Crescent : Cut.Tongue,
      u,
      h,
      v,
      0.34,
      0.56,
      i % 3 === 0 ? SOLAR_CORE : SOLAR_BODY,
      1 - k * 0.62,
      angle + (i % 2 ? 0.45 : -0.45),
      calm ? 0 : time * 12 + i,
      2.2,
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

  // ── F1: SECOND SUN (3D geodesic star + counter-rotating coronal plasma rings) ──
  if (kind === 'sun') {
    const bob = calm ? 0 : 0.08 * Math.sin(t * 4.5);
    const pulse = calm ? 1 : 0.94 + 0.06 * Math.sin(t * 11);
    const sy = 1.15 + bob;
    q.deck(Cut.Corona, x, z, Math.max(1.8, r * 0.96), SOLAR_BODY, 0.68 * fade, calm ? 0 : t * 1.4, 1.32);
    q.deck(Cut.Glow, x, z, Math.max(2.1, r * 1.1), SOLAR_AMBER, 0.28 * fade);
    if (pool) {
      pool.pushImmediate({
        kind: 'orb',
        x,
        y: sy,
        z,
        scale: 0.5 * pulse * fade,
        rotX: calm ? 0.2 : t * 1.1,
        rotY: calm ? 0.4 : t * 1.8,
        color: SOLAR_CORE_HEX,
        rimColor: SOLAR_BODY_HEX,
        hdr: 1.75,
        cover: 0.85,
        fresnel: 1.5,
      });
      pool.pushImmediate({
        kind: 'ring',
        x,
        y: sy,
        z,
        scale: 0.92 * fade,
        rotX: 0.95,
        rotY: calm ? 0.3 : t * 3.4,
        color: SOLAR_BODY_HEX,
        rimColor: SOLAR_CORE_HEX,
        hdr: 1.52,
        cover: 0.2,
      });
      if (!low) {
        pool.pushImmediate({
          kind: 'ring',
          x,
          y: sy,
          z,
          scale: 1.24 * fade,
          rotX: -0.78,
          rotY: calm ? -0.3 : -t * 2.5,
          color: SOLAR_AMBER_HEX,
          rimColor: SOLAR_OCHRE_HEX,
          hdr: 1.38,
          cover: 0.18,
        });
      }
    }
    q.card(Cut.Starburst, x, sy, z, 0.82 * pulse * fade, 0.82 * pulse * fade, SOLAR_CORE, 0.86 * fade, t * 0.8, 0.2, 1.58);
    if (!low) {
      for (let i = 0; i < 4; i++) {
        const a = (i * TAU) / 4 + (calm ? 0 : t * 2.2);
        q.card(Cut.Crescent, x + Math.cos(a) * 0.65, sy + Math.sin(a * 2) * 0.14, z + Math.sin(a) * 0.65, 0.42, 0.38, SOLAR_AMBER, 0.72 * fade, a, 0.35, 1.28);
      }
    }
    if (!calm && Math.abs(t - lastSunPulse) > 0.18) {
      lastSunPulse = t;
      ctx.feedback.flash(x, sy, z, 0xffb440, 16 * fade, 6.5, 0.22, 3);
      ctx.feedback.shock(x, z, r, 0.42, 0.38, true);
    }
    return true;
  }

  // ── H1: FIRE WHIRL (Panel 03 — Tier 3 single 3D funnel → Tier 5 twin vortices linked by flame arc!) ──
  if (kind === 'twister') {
    const isT5 = (meta?.level ?? 3) >= 5;
    const spinSign = hasEnd ? 1 : -1;
    const spinRate = calm ? 0.2 : isT5 ? 8.5 : 7.5;
    const hdr = isT5 ? 1.52 : 1.38;
    // Blinding deck contact star anchoring the funnel foot (exact Panel 03 lookdev!)
    q.card(Cut.Starburst, x, 0.12, z, (isT5 ? 0.88 : 0.78) * fade, (isT5 ? 0.88 : 0.78) * fade, SOLAR_CORE, 0.96 * fade, t * spinSign, 0.18, 1.85);
    q.deck(Cut.Vortex, x, z, Math.max(1.9, r * 0.94) * fade, SOLAR_BODY, 0.82 * fade, spinSign * t * 3.8, 1.32);
    if (pool) {
      // Narrow-base, wide-top inverted fluted 3D funnel core (saturated amber-gold, never white lampshade!)
      pool.pushImmediate({
        kind: 'cone',
        x,
        y: 1.45,
        z,
        scale: [1.05 * fade, 2.45 * fade, 1.05 * fade],
        rotX: Math.PI,
        rotY: spinSign * t * spinRate,
        color: SOLAR_AMBER_HEX,
        rimColor: SOLAR_BODY_HEX,
        hdr,
        cover: 0.14,
      });
      const ringCount = low ? 1 : 3;
      for (let i = 0; i < ringCount; i++) {
        const y = low ? 1.85 : 0.55 + i * 0.85;
        const sc = low ? 1.18 : 0.42 + i * 0.44;
        pool.pushImmediate({
          kind: 'ring',
          x,
          y,
          z,
          scale: sc * fade,
          rotX: (i % 2 ? 0.16 : -0.16),
          rotY: spinSign * t * (9 - i * 1.5),
          color: SOLAR_AMBER_HEX,
          rimColor: SOLAR_CORE_HEX,
          hdr: hdr - 0.08,
          cover: 0.16,
        });
      }
    }
    const n = low ? 3 : 6;
    for (let i = 0; i < n; i++) {
      const h = (i + 0.35) / n;
      const a = (i * TAU) / n + spinSign * (calm ? 0 : t * 4.5);
      const rad = (0.22 + h * 1.35) * fade;
      const px = x + Math.cos(a) * rad;
      const pz = z + Math.sin(a) * rad;
      q.card(
        i % 2 === 0 ? Cut.Crescent : Cut.Tongue,
        px,
        0.28 + h * 2.25,
        pz,
        0.34 + h * 0.28,
        0.48 + h * 0.38,
        i % 3 === 0 ? SOLAR_CORE : SOLAR_BODY,
        0.92 * fade,
        a + Math.PI * 0.5,
        calm ? 0 : t * 6 + i,
        1.32,
      );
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
          q.line(ax, ay, az, bx, by, bz, 0.24, i % 2 ? SOLAR_CORE : SOLAR_BODY, 0.94 * fade, t * 4, Cut.Beam, 3.2);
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

  // ── F3: PHOENIX (Soaring 3D golden-white boomerang firebird + turnaround pivot flare) ──
  if (kind === 'phoenix') {
    const returning = (meta?.stacks ?? 0) >= 1;
    const a = Math.atan2(z - v, x - u);
    const flap = calm ? 0 : Math.sin(t * 15) * 0.22;
    const y = 0.95;
    if (returning && !phoenixWasReturning) {
      q.card(Cut.Starburst, x, y, z, 1.45, 1.45, SOLAR_CORE, 0.98, a, 0.12, 3.6);
      q.deck(Cut.Corona, x, z, 1.75, SOLAR_BODY, 0.92, t, 2.8);
      ctx.feedback.shock(x, z, 2.2, 0.55, 0.35, true);
    }
    phoenixWasReturning = returning;
    if (pool) {
      pool.pushImmediate({
        kind: 'orb',
        x,
        y,
        z,
        scale: [0.24, 0.2, 0.48],
        rotY: Math.PI / 2 - a,
        color: SOLAR_CORE_HEX,
        rimColor: SOLAR_BODY_HEX,
        hdr: 1.72,
        cover: 0.85,
      });
      if (!low) {
        for (let side = -1; side <= 1; side += 2) {
          const wa = a + side * (0.78 + flap);
          pool.pushImmediate({
            kind: 'shard',
            x: x - Math.cos(wa) * 0.58,
            y: y + flap * 0.25,
            z: z - Math.sin(wa) * 0.58,
            scale: [0.16, 0.08, 1.35],
            rotY: Math.PI / 2 - wa,
            rotZ: side * (0.18 + flap * 0.3),
            color: SOLAR_BODY_HEX,
            rimColor: SOLAR_CORE_HEX,
            hdr: 1.65,
            cover: 0.65,
            fresnel: 1.5,
          });
        }
      }
    }
    for (let side = -1; side <= 1; side += 2) {
      const wa = a + side * (0.88 + flap);
      q.card(Cut.Crescent, x - Math.cos(wa) * 0.72, y + 0.05, z - Math.sin(wa) * 0.72, 0.96, 0.64, side > 0 ? SOLAR_CORE : SOLAR_BODY, fade * 0.88, wa, 0.35, 1.52);
    }
    q.line(u, 0.55, v, x, y - 0.1, z, 0.16, SOLAR_BODY, fade * 0.82, t * 5, Cut.Beam, 2.4);
    q.card(Cut.Tongue, x - Math.cos(a) * 0.65, y - 0.06, z - Math.sin(a) * 0.65, 0.44, 0.88, SOLAR_AMBER, fade * 0.88, -Math.cos(a) * 0.5, t * 9, 2.3);
    q.deck(Cut.Corona, x, z, 1.15, SOLAR_BODY, 0.44 * fade, t * 2, 1.9);
    if (!low && !calm) {
      const lift = (t * 2.4) % 1;
      q.card(Cut.Pearl, u + Math.sin(t * 9) * 0.25, 0.5 + lift * 0.6, v + Math.cos(t * 7) * 0.25, 0.055, 0.09, SOLAR_CORE, (1 - lift) * fade, 0, 0, 2.4);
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
      q.deck(Cut.Corona, x, z, Math.max(1.18, rad), SOLAR_BODY, 0.88 * fade, ctx.time * 2, 1.35);
      q.card(Cut.Starburst, x, 0.72, z, 0.54, 0.54, SOLAR_CORE, 0.92 * fade, t * 2, 0.2, 1.65);
    } else {
      q.card(Cut.Starburst, x, 0.78, z, rad * 0.62, rad * 0.62, SOLAR_CORE, Math.max(0, 1 - t * 2.0), t, 0.15, 1.72);
      q.deck(Cut.Corona, x, z, rad * easeOut(t), SOLAR_BODY, fade * 0.88, t * 2.2, 1.32);
      drawHookedFlameBurst(q, x, 0.3, z, rad, low ? 3 : 5, x * 2.3 + z, t, fade, 1.08, low, calm);
      if (ctx.spawn3D) ctx.feedback.flash(x, 0.85, z, SOLAR_CORE_HEX, 12, 5.2, 0.18, 2);
    }
    return true;
  }

  // ── G2: WEAPON FUSE (Rifle / Pyro — sputtering planted fuse + reticle → cascade pop) ──
  if (id === 'weapon-fuse') {
    if (kind === 'fuse') {
      q.deck(Cut.Reticle, x, z, rad * (1.0 - 0.15 * t), t > 0.7 ? SOLAR_CORE : SOLAR_BODY, 0.95, t, 2.6 + t);
      const sput = calm ? 0.24 : 0.22 + 0.14 * Math.sin(t * 28);
      q.card(Cut.Starburst, x, 0.72, z, sput * 1.9, sput * 1.9, SOLAR_CORE, 0.96, t * 9, 0.2, 3.2);
      if (pool && !low) {
        pool.pushImmediate({
          kind: 'orb',
          x,
          y: 0.72,
          z,
          scale: 0.16 + 0.08 * t,
          color: SOLAR_BODY_HEX,
          rimColor: SOLAR_CORE_HEX,
          hdr: 3.2,
          cover: 0.72,
        });
      }
    } else {
      q.card(Cut.Starburst, x, 0.72, z, rad * 0.72, rad * 0.72, SOLAR_CORE, fade, t, 0.18, 3.1);
      q.deck(Cut.Corona, x, z, rad * easeOut(t), SOLAR_BODY, fade * 0.9, t * 2, 2.4);
      drawHookedFlameBurst(q, x, 0.3, z, rad, low ? 3 : 5, x + z * 1.7, t, fade, 1.1, low, calm);
      if (ctx.spawn3D) {
        ctx.feedback.flash(x, 0.8, z, SOLAR_BODY_HEX, 12, 4.8, 0.2, 2);
        ctx.feedback.shock(x, z, rad, 0.42, 0.3, true);
        if (!low && pool) {
          spawnSlagShards(pool, x, 0.35, z, 5, x * 1.9 + z, { spread: rad * 1.25, scale: 0.18, life: 0.48 });
        }
      }
    }
    return true;
  }

  // ── G3: WEAPON DAYBREAK (Rocket / Pyro — low-arc bomblets → dawn starburst + shock rings) ──
  if (id === 'weapon-daybreak') {
    if (kind === 'meteor') {
      const apex = 2.4;
      const h = (1 - t) * (1 - t) * apex + 4 * t * (1 - t) * 0.9 + 0.25;
      q.deck(Cut.Reticle, x, z, rad, t > 0.65 ? SOLAR_CORE : SOLAR_BODY, 0.92, t, 2.4);
      if (pool && !low) {
        pool.pushImmediate({
          kind: 'orb',
          x,
          y: h,
          z,
          scale: 0.24,
          color: SOLAR_BODY_HEX,
          rimColor: SOLAR_CORE_HEX,
          hdr: 3.2,
          cover: 0.82,
        });
      } else {
        q.card(Cut.Starburst, x, h, z, 0.45, 0.45, SOLAR_BODY, 0.95, t * 4, 0.2, 2.8);
      }
    } else {
      q.card(Cut.Starburst, x, 0.88, z, rad * 0.86, rad * 0.58, SOLAR_CORE, Math.max(0, 1 - t * 1.85), 0, 0.15, 1.72);
      q.card(Cut.Plume, x, 0.7 + easeOut(t) * 0.65, z, rad * 0.5, rad * 0.62, SOLAR_BODY, fade * 0.88, 0, t * 4, 1.38);
      q.deck(Cut.Corona, x, z, rad * easeOut(t), SOLAR_BODY, fade * 0.88, t * 1.8, 1.32);
      q.deck(Cut.Cinder, x, z, rad * 0.8, SOLAR_BODY, fade * 0.78, Math.abs(x + z), 1.25);
      if (ctx.spawn3D) {
        ctx.feedback.flash(x, 1.0, z, 0xffb440, 14, 6.2, 0.28, 3);
        ctx.feedback.shock(x, z, rad * 1.1, 0.58, 0.48, true);
        if (!low && pool) {
          pool.spawn({
            kind: 'ring',
            x,
            y: 0.35,
            z,
            scale: 0.4,
            endScale: rad / 0.4,
            life: 0.36,
            color: SOLAR_AMBER_HEX,
            rimColor: SOLAR_CORE_HEX,
            hdr: 1.48,
            cover: 0.18,
            curve: 'burst',
          });
          spawnSlagShards(pool, x, 0.35, z, 4, x * 2.1 + z, { spread: rad * 1.2, scale: 0.2, life: 0.5, hdr: 1.35, cover: 0.92 });
        }
      }
    }
    return true;
  }

  // ── F2: RED GIANT (Orbital meteor barrage — Neon polish: crisp molten gold/ochre rim, zero white clipping!) ──
  if (id === 'red-giant') {
    const apoc = (s.meta?.stacks ?? 4) >= 8;
    const boost = apoc ? 1.12 : 1.0;
    if (kind === 'meteor') {
      const y = 0.4 + (1 - t * t) * 7.5;
      const mx = x + (1 - t * t) * 1.4;
      q.deck(Cut.Reticle, x, z, rad, t > 0.7 ? SOLAR_CORE : SOLAR_BODY, 0.95, t, 1.45 * boost);
      q.line(mx + 0.55, y + 2.8, z, mx, y, z, 0.24, SOLAR_BODY, 0.92, t * 4, Cut.Beam, 1.55 * boost);
      if (pool) {
        pool.pushImmediate({
          kind: 'orb',
          x: mx,
          y,
          z,
          scale: 0.46,
          rotX: calm ? 0 : t * 14,
          rotY: calm ? 0 : t * 11,
          color: SOLAR_CHAR_HEX,
          rimColor: SOLAR_BODY_HEX,
          hdr: 1.65 * boost,
          cover: 0.94,
          fresnel: 1.45,
        });
        if (!low) {
          pool.pushImmediate({
            kind: 'cone',
            x: mx,
            y: y - 0.18,
            z,
            scale: [0.64, 0.9, 0.64],
            rotZ: -0.18,
            color: SOLAR_AMBER_HEX,
            rimColor: SOLAR_BODY_HEX,
            hdr: 1.42 * boost,
            cover: 0.22,
          });
        }
      }
    } else {
      // Lower central plume HDR sharply so molten-gold/ochre rim stays crisp instead of clipping white!
      q.card(Cut.Plume, x, 1.38, z, rad * 0.52, 3.35 * easeOut(clamp01(t * 2.5)), SOLAR_BODY, fade * 0.9, 0, t * 5, 1.38 * boost);
      q.card(Cut.Starburst, x, 0.88, z, rad * 0.68, rad * 0.68, SOLAR_CORE, Math.max(0, 1 - t * 2.0), t, 0.18, 1.68 * boost);
      q.deck(Cut.Corona, x, z, rad * easeOut(t), SOLAR_BODY, fade * 0.9, t * 2, 1.35 * boost);
      q.deck(Cut.Cinder, x, z, rad * 0.88, SOLAR_BODY, fade * 0.84, Math.abs(x * 1.3 + z), 1.25);
      if (ctx.spawn3D) {
        ctx.feedback.flash(x, 1.2, z, SOLAR_CORE_HEX, 16 * boost, 7.2, 0.24, 3);
        ctx.feedback.shock(x, z, rad * 1.1, 0.72, 0.38, false);
        ctx.feedback.shock(x, z, rad, 0.65, 0.5, true);
        if (!low && pool) {
          pool.spawn({
            kind: 'ring',
            x,
            y: 0.36,
            z,
            scale: 0.5,
            endScale: rad / 0.5,
            life: 0.34,
            color: SOLAR_AMBER_HEX,
            rimColor: SOLAR_BODY_HEX,
            hdr: 1.48 * boost,
            cover: 0.18,
            curve: 'burst',
          });
          spawnSlagShards(pool, x, 0.35, z, 8, x + z * 2.3, {
            spread: rad * 1.35,
            vyMin: 3.0,
            vyMax: 6.2,
            scale: 0.25,
            life: 0.62,
            gravity: -16,
            color: SOLAR_CHAR_HEX,
            rimColor: SOLAR_BODY_HEX,
            hdr: 1.35,
            cover: 0.94,
          });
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
        // Electric-violet jagged lightning spine
        q.line(ax, 0.72, az, lx, 0.72, lz, 0.16, ARC_VIOLET, fade, -kink, Cut.Discharge, 1.65);
        // Smooth braided solar-gold flame alternating in FRONT of & BEHIND the lightning!
        q.line(bx, by, bz, gx, weaveY, gz, 0.21, i % 3 === 0 ? SOLAR_CORE : SOLAR_BODY, fade * 0.96, f * 3, Cut.Beam, 1.68);
        if (!low && i % 3 === 0 && i < segs) {
          q.card(Cut.Crescent, gx, weaveY, gz, 0.36, 0.32, SOLAR_AMBER, fade * 0.74, Math.atan2(v - z, u - x) + (Math.sin(phase) > 0 ? 0.6 : -0.6), 0.35, 1.35);
        }
        ax = lx; az = lz; bx = gx; by = weaveY; bz = gz;
      }
      // Crisp nodal starbursts at origin, midpoint crossing, and contact!
      q.card(Cut.Starburst, x, 0.72, z, 0.58, 0.58, ARC_CORE, fade, t * 2, 0.18, 1.9);
      q.card(Cut.Starburst, (x + u) * 0.5, 0.72, (z + v) * 0.5, 0.5, 0.5, SOLAR_CORE, fade, -t * 2, 0.18, 1.8);
      q.card(Cut.Starburst, u, 0.72, v, 0.64, 0.64, SOLAR_CORE, fade, t * 3, 0.18, 1.9);
    } else if (kind === 'fuse') {
      q.deck(Cut.Corona, x, z, Math.max(1.0, rad), ARC_VIOLET, 0.85 * fade, t * 2, 2.5);
      q.card(Cut.Starburst, x, 0.72, z, 0.58, 0.58, SOLAR_CORE, fade, t, 0.2, 3.1);
    } else {
      // Seed eruption: counter-sweeping gold + violet crescents + dual-hue corona + 3D ring
      q.deck(Cut.Corona, x, z, rad * easeOut(t), SOLAR_BODY, fade * 0.92, t * 2.1, 2.5);
      q.deck(Cut.Corona, x, z, rad * 1.12 * easeOut(t), ARC_VIOLET, fade * 0.76, -t * 2.4, 2.3);
      q.deckRotated(Cut.Crescent, x, z, rad * 0.84, rad * 0.74, t * 2.5, SOLAR_BODY, fade * 0.84, 0.3, 1.48);
      q.deckRotated(Cut.Crescent, x, z, rad * 0.9, rad * 0.8, -t * 2.5 + Math.PI, ARC_VIOLET, fade * 0.84, 0.3, 1.52);
      if (ctx.spawn3D) {
        ctx.feedback.flash(x, 0.9, z, SOLAR_BODY_HEX, 18, 6.5, 0.24, 3);
        ctx.feedback.shock(x, z, rad, 0.65, 0.36, true);
        if (!low && pool) {
          pool.spawn({
            kind: 'ring',
            x,
            y: 0.42,
            z,
            scale: 0.5,
            endScale: rad / 0.5,
            life: 0.36,
            color: SOLAR_BODY_HEX,
            rimColor: ARC_VIOLET_HEX,
            hdr: 3.4,
            cover: 0.22,
            curve: 'burst',
          });
        }
      }
    }
    return true;
  }

  // ── J8: BREACHER × PYRO — BLAST OFF (Rocket-thruster launch + vacuum firebomb!) ──
  if (id === 'breacher-pyro') {
    if (kind === 'well') {
      const a = Math.atan2(v - z, u - x);
      q.deck(Cut.Reticle, x, z, rad * (1.0 - 0.74 * t), t > 0.68 ? SOLAR_CORE : ORD_TUNGSTEN, 0.92, t, 1.38 + 0.35 * t);
      if (t < 0.45) {
        q.deckRotated(Cut.Chevron, x, z, 1.45, 1.18, -a, ORD_TUNGSTEN, (1 - t / 0.45) * 0.9, t, 1.48);
      }
      const n = low ? 4 : 10;
      for (let i = 0; i < n; i++) {
        const ang = (i * TAU) / n + (calm ? 0 : t * 2.4);
        const outer = rad * (1.0 - 0.72 * t);
        const inner = Math.max(0.25, outer - 0.95);
        q.line(x + Math.cos(ang) * outer, 0.45, z + Math.sin(ang) * outer, x + Math.cos(ang) * inner, 0.45, z + Math.sin(ang) * inner, 0.08, i % 2 ? SOLAR_BODY : ORD_TUNGSTEN, 0.86, 1, Cut.Strand, 2.3);
      }
      if (pool) {
        pool.pushImmediate({
          kind: 'orb',
          x,
          y: 0.56,
          z,
          scale: 0.24 + 0.32 * t * t,
          color: ORD_TUNGSTEN_HEX,
          rimColor: SOLAR_BODY_HEX,
          hdr: 3.2,
          cover: 0.85,
        });
        if (ctx.spawn3D && !low) {
          pool.spawn({
            kind: 'cone',
            x,
            y: 0.62,
            z,
            scale: [0.85, 2.2, 0.85],
            endScale: 1.25,
            rotZ: -Math.PI / 2,
            rotY: -a + Math.PI,
            life: 0.24,
            color: SOLAR_BODY_HEX,
            rimColor: 0xfff2d6,
            hdr: 3.4,
            cover: 0.26,
            curve: 'snap',
          });
          ctx.feedback.flash(x, 0.85, z, 0xf5c469, 14, 5.5, 0.18, 3);
        }
      }
    } else {
      q.card(Cut.Starburst, x, 0.9, z, rad * 0.72, rad * 0.72, ORD_CORE, Math.max(0, 1 - t * 2.0), t, 0.18, 1.72);
      q.card(Cut.Plume, x, 0.72 + easeOut(t) * 0.9, z, rad * 0.48, rad * 0.66, SOLAR_BODY, fade * 0.88, 0, t * 5, 1.38);
      q.deck(Cut.Corona, x, z, rad * easeOut(t), SOLAR_BODY, fade * 0.92, t * 2, 2.4);
      q.deck(Cut.Fault, x, z, rad * 1.04 * easeOut(t), ORD_TUNGSTEN, fade * 0.88, 1.4, 2.2);
      if (ctx.spawn3D) {
        ctx.feedback.flash(x, 1.0, z, SOLAR_CORE_HEX, 22, 8.5, 0.3, 3);
        ctx.feedback.shock(x, z, rad * 1.1, 0.82, 0.44, false);
        ctx.feedback.shock(x, z, rad, 0.65, 0.48, true);
        if (!low && pool) {
          pool.spawn({
            kind: 'ring',
            x,
            y: 0.38,
            z,
            scale: 0.6,
            endScale: rad / 0.6,
            life: 0.38,
            color: ORD_TUNGSTEN_HEX,
            rimColor: SOLAR_CORE_HEX,
            hdr: 3.4,
            cover: 0.25,
            curve: 'burst',
          });
          spawnSlagShards(pool, x, 0.38, z, 10, x * 1.7 + z, {
            spread: rad * 1.35,
            vyMin: 3.2,
            vyMax: 6.4,
            scale: 0.22,
            life: 0.6,
            gravity: -15,
            color: ORD_STEEL_HEX,
            rimColor: ORD_TUNGSTEN_HEX,
            altColor: SOLAR_CHAR_HEX,
            altRim: SOLAR_BODY_HEX,
            hdr: 2.7,
            cover: 0.9,
          });
        }
      }
    }
    return true;
  }

  // ── H1: FIRE WHIRL flare (Tier 3 spiraling solar vortex burst) ──
  if (id === 'fire-whirl') {
    q.deck(Cut.Vortex, x, z, rad * 0.92 * easeOut(clamp01(t * 1.6)), SOLAR_BODY, fade * 0.86, t * 4.2, 1.38);
    q.card(Cut.Starburst, x, 0.62, z, rad * 0.46, rad * 0.46, SOLAR_CORE, Math.max(0, 1 - t * 2.0), t * 2.4, 0.16, 1.78);
    drawHookedFlameBurst(q, x, 0.25, z, rad * 0.9, low ? 3 : 5, x * 1.7 + z, t, fade, 1.2, low, calm);
    if (ctx.spawn3D) {
      ctx.feedback.flash(x, 0.9, z, SOLAR_BODY_HEX, 15, rad * 1.9, 0.22, 3);
      ctx.feedback.shock(x, z, rad, 0.56, 0.34, true);
      if (!low && pool) {
        pool.spawn({
          kind: 'ring',
          x,
          y: 0.42,
          z,
          scale: 0.55,
          endScale: Math.min(2.4, rad / 0.55),
          vy: 2.8,
          spinY: calm ? 0 : 9,
          life: 0.4,
          color: SOLAR_AMBER_HEX,
          rimColor: SOLAR_CORE_HEX,
          hdr: 1.5,
          cover: 0.18,
          curve: 'burst',
        });
      }
    }
    return true;
  }

  // ── F1: SECOND SUN solar flare (Tier 4 radiant coronal burst) ──
  if (id === 'second-sun') {
    q.deck(Cut.Corona, x, z, Math.min(3.4, rad) * easeOut(clamp01(t * 1.5)), SOLAR_BODY, fade * 0.92, t * 2.2, 1.38);
    q.deckRotated(Cut.Crescent, x, z, Math.min(2.6, rad * 0.78), Math.min(2.4, rad * 0.72), t * 2.6, SOLAR_CORE, fade * 0.86, 0.3, 1.48);
    if (!low) {
      q.deckRotated(Cut.Crescent, x, z, Math.min(2.6, rad * 0.78), Math.min(2.4, rad * 0.72), -t * 2.6 + Math.PI, SOLAR_AMBER, fade * 0.82, 0.3, 1.32);
    }
    q.card(Cut.Starburst, x, 1.05, z, Math.min(2.2, rad * 0.58), Math.min(2.2, rad * 0.58), SOLAR_CORE, Math.max(0, 1 - t * 1.9), t * 1.5, 0.18, 1.82);
    if (ctx.spawn3D) {
      ctx.feedback.flash(x, 1.2, z, SOLAR_CORE_HEX, 22, 7.6, 0.28, 4);
      ctx.feedback.shock(x, z, Math.min(3.8, rad), 0.72, 0.42, true);
      if (!low && pool) {
        pool.spawn({
          kind: 'ring',
          x,
          y: 0.85,
          z,
          scale: 0.65,
          endScale: Math.min(3.2, rad / 0.65),
          spinY: calm ? 0 : 4.2,
          life: 0.46,
          color: SOLAR_BODY_HEX,
          rimColor: SOLAR_CORE_HEX,
          hdr: 1.55,
          cover: 0.2,
          curve: 'burst',
        });
        spawnSlagShards(pool, x, 0.9, z, 6, x * 2.1 + z, { spread: rad * 1.25, vyMin: 2.2, vyMax: 4.8, scale: 0.22, life: 0.52, hdr: 1.4, cover: 0.92 });
      }
    }
    return true;
  }

  // ── F3: PHOENIX revival eruption (Tier 4 twin-wing solar rebirth flare) ──
  if (id === 'phoenix') {
    const spread = easeOut(clamp01(t * 1.8));
    q.deck(Cut.Corona, x, z, Math.min(2.9, rad) * spread, SOLAR_BODY, fade * 0.9, t * 2.4, 1.38);
    q.card(Cut.Starburst, x, 0.98, z, rad * 0.56, rad * 0.56, SOLAR_CORE, Math.max(0, 1 - t * 1.9), 0, 0.16, 1.85);
    q.card(Cut.Plume, x, 0.65 + spread * 1.05, z, rad * 0.34, rad * 0.68, SOLAR_CORE, fade * 0.88, 0, t * 5, 1.45);
    for (let side = -1; side <= 1; side += 2) {
      q.card(Cut.Crescent, x + side * (0.45 + 0.72 * spread), 0.95 + 0.28 * spread, z, 1.05, 0.72, side > 0 ? SOLAR_CORE : SOLAR_BODY, fade * 0.92, side * 0.72, 0.32, 1.52);
    }
    if (ctx.spawn3D) {
      ctx.feedback.flash(x, 1.1, z, SOLAR_CORE_HEX, 20, 6.8, 0.26, 4);
      ctx.feedback.shock(x, z, Math.min(3.2, rad), 0.68, 0.4, true);
      if (!low && pool) {
        pool.spawn({
          kind: 'ring',
          x,
          y: 0.45,
          z,
          scale: 0.55,
          endScale: Math.min(2.8, rad / 0.55),
          life: 0.44,
          color: SOLAR_CORE_HEX,
          rimColor: SOLAR_BODY_HEX,
          hdr: 1.58,
          cover: 0.22,
          curve: 'burst',
        });
        spawnSlagShards(pool, x, 0.75, z, 6, x + z * 1.9, { spread: rad * 1.2, vyMin: 2.8, vyMax: 5.8, scale: 0.18, life: 0.5, color: SOLAR_BODY_HEX, rimColor: SOLAR_CORE_HEX, hdr: 1.5, cover: 0.85 });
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
    q.card(Cut.Starburst, x + dx * 0.22, y, z + dz * 0.22, 0.56 * (1 - t * 0.3), 0.56 * (1 - t * 0.3), SOLAR_CORE, fade, angle, 0.15, 3.4);
    q.deckRotated(Cut.Chevron, x + dx * 0.45, z + dz * 0.45, 0.62, 0.42, -angle, SOLAR_BODY, fade * 0.85, t, 2.5);
    return true;
  }
  if (form === 'Fuse') {
    q.deckRotated(Cut.Chevron, x + dx * 0.4, z + dz * 0.4, 0.68, 0.36, -angle, SOLAR_BODY, fade * 0.92, t, 2.6);
    for (let s = -1; s <= 1; s += 2) {
      q.card(Cut.Pearl, x + dx * 0.35 - dz * s * 0.18, y + 0.08, z + dz * 0.35 + dx * s * 0.18, 0.06, 0.08, SOLAR_CORE, fade, 0, 0, 2.6);
    }
    return true;
  }
  // Daybreak
  q.deckRotated(Cut.Crescent, x + dx * 0.55, z + dz * 0.55, 0.95, 0.72, -angle, SOLAR_BODY, fade * 0.94, 0.3, 2.8);
  q.card(Cut.Starburst, x + dx * 0.3, y, z + dz * 0.3, 0.72, 0.72, SOLAR_CORE, fade, angle, 0.18, 3.4);
  return true;
}
