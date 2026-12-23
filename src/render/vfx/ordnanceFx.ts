import * as T from 'three';
import type { BoonVisualMeta } from '../../game/roguelike/boonMeta';
import type { Form } from '../../game/roguelike/evolutions';
import { authoredVariation as noise } from '../abilities/GraphicLanguage';
import { UNIT } from '../abilities/types';
import { BoonBatch, Cut } from './BoonBatch';
import { BOON_PALETTE } from './BoonPalette';
import type { EscalationProfile } from './BoonEscalation';
import type { BoonMeshPool } from './BoonMeshPool';
import { ShellMode } from './VolumetricVfxShaders';
import type { HeroCelSink } from './heroCelFx';
import {
  spawnOrdnanceCelBurst,
  spawnOrdnanceCelCone,
  spawnOrdnanceCelCrush,
  spawnOrdnanceCelRail,
} from './divisionCelFx';

const TAU = Math.PI * 2;
const clamp01 = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t);
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const easeIn = (t: number) => t * t;

// ============================================================================
// Canonical Ordnance Division HDR Ramp (Lookdev Panels 01-06)
// Molten-white tungsten core (#fff7db) -> concussive amber-gold (#ffb454)
// -> shock-distortion steel (#8da6bf) -> forged bronze (#a46b2d) -> dark iron (#302a25)
// ZERO hooked Pyro flames, ZERO Cryo cyan drift, ZERO hostile red-orange / Arc purple!
// ============================================================================
export const ORD_CORE = new T.Color(0xfff7db);
export const ORD_AMBER = new T.Color(0xffb454);
export const ORD_GOLD = new T.Color(0xf5be54);
export const ORD_STEEL = new T.Color(0x8da6bf);
export const ORD_BRONZE = new T.Color(0xa46b2d);
export const ORD_IRON = new T.Color(0x302a25);
export const ORD_SLATE = new T.Color(0x34424a);
export const ORD_HORIZON = new T.Color(0x050508);
const LOG_MINT = new T.Color(BOON_PALETTE.logistics.primary);
const LOG_CORE = new T.Color(BOON_PALETTE.logistics.core);

export const ORD_CORE_HEX = 0xfff7db;
export const ORD_AMBER_HEX = 0xffb454;
export const ORD_GOLD_HEX = 0xf5be54;
export const ORD_STEEL_HEX = 0x8da6bf;
const ORD_SHELL_STEEL_HEX = 0x46627f; // Grounded steel-blue shell midtone (zero milky AgX washout)
export const ORD_BRONZE_HEX = 0xa46b2d;
export const ORD_IRON_HEX = 0x262b31; // Rich dark gunmetal iron
export const ORD_HORIZON_HEX = 0x050508;
export const ORD_LIGHT_HEX = BOON_PALETTE.breacher.light;
const LOG_MINT_HEX = BOON_PALETTE.logistics.primary;
const LOG_LIGHT_HEX = BOON_PALETTE.logistics.light;

const ORD_BURST_IDS = new Set([
  'breacher',
  'chain-reaction',
  'seismic-impact',
  'bull-rush',
  'ricochet-rounds',
  'implosion-grenade',
  'demolition-protocol',
  'body-check',
  'deck-vise',
]);

export function isOrdnanceBurstId(id?: string): boolean {
  return !!id && ORD_BURST_IDS.has(id);
}

export interface OrdnanceFeedbackSink {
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
  shock(x: number, z: number, radius: number, strength: number, duration: number, heat?: boolean): void;
}

export interface OrdnanceDrawContext {
  batch: BoonBatch;
  meshPool?: BoonMeshPool;
  cel?: HeroCelSink;
  feedback: OrdnanceFeedbackSink;
  time: number;
  low: boolean;
  calm: boolean;
  spawn3D: boolean;
}

export interface OrdnanceBurstInput {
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
  kind?: string;
  meta?: BoonVisualMeta;
  protocol?: string;
}

export interface OrdnanceStrokeInput {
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

/** Euler Y angle mapping local +Z cone apex->flare axis to world heading (cos(a), 0, sin(a)). */
const yawForHeading = (angle: number) => Math.PI * 0.5 - angle;

/** Straight ballistic metallic shards fanning around `axis` (Lookdev Panel 02 grammar). */
function spawnMetalShards(
  ctx: OrdnanceDrawContext,
  x: number,
  y: number,
  z: number,
  axis: number,
  spread: number,
  count: number,
  minSpd: number,
  maxSpd: number,
  seed: number,
  life = 0.46,
  rimHex = ORD_AMBER_HEX,
  vyMin = 1.6,
  vyMax = 4.4,
  scaleBase = 0.24,
): void {
  const pool = ctx.meshPool;
  if (!pool || !ctx.spawn3D || ctx.low || count <= 0) return;
  for (let i = 0; i < count; i++) {
    const f = count > 1 ? i / (count - 1) - 0.5 : 0;
    const j = noise(seed + 7.1, i);
    const a = axis + f * spread * 2 + (j - 0.5) * 0.28;
    const spd = minSpd + (maxSpd - minSpd) * noise(seed + 13.3, i);
    const sc = scaleBase * (0.85 + noise(seed + 19.7, i) * 0.95);
    pool.spawn({
      kind: 'vfx_slag_chunk',
      x: x + Math.cos(a) * 0.14,
      y,
      z: z + Math.sin(a) * 0.14,
      vx: Math.cos(a) * spd,
      vy: vyMin + (vyMax - vyMin) * noise(seed + 23.9, i),
      vz: Math.sin(a) * spd,
      gravity: -15,
      scale: [sc * 0.95, sc * 0.68, sc * 1.18],
      endScale: 0.78,
      rotX: noise(seed + 3, i) * TAU,
      rotY: yawForHeading(a),
      rotZ: noise(seed + 5, i) * TAU,
      spinX: (noise(seed + 29, i) - 0.5) * 14,
      spinY: (noise(seed + 31, i) - 0.5) * 10,
      spinZ: (noise(seed + 37, i) - 0.5) * 14,
      life: life * (0.78 + j * 0.4),
      color: i % 4 === 0 ? 0x3a434e : ORD_IRON_HEX,
      rimColor: rimHex,
      roughness: 0.42,
      metallic: 0.82,
      subsurface: 0,
      emissiveCore: 1.15,
      fresnel: 2.5,
      rimStrength: 0.84,
      scrollSpeed: 0.18,
      hdr: 2.15,
      curve: 'burst',
    });
  }
}

/** Straight metallic spark rays (zero curling flames). */
function drawSparkFan(
  q: BoonBatch,
  x: number,
  y: number,
  z: number,
  axis: number,
  halfSpread: number,
  count: number,
  minLen: number,
  maxLen: number,
  front: number,
  fade: number,
  hdr: number,
  seed: number,
  primary: T.Color = ORD_AMBER,
  tip: T.Color = ORD_CORE,
): void {
  for (let i = 0; i < count; i++) {
    const k = count > 1 ? i / (count - 1) - 0.5 : 0;
    const j = noise(seed + 1.9, i);
    const a = axis + k * halfSpread * 2 + (j - 0.5) * 0.14;
    const len = minLen + (maxLen - minLen) * j;
    const lead = Math.min(1, front * (0.85 + 0.3 * j));
    const tail = Math.max(0, lead - 0.48 - 0.14 * j);
    const c = Math.cos(a),
      s = Math.sin(a);
    const lift = 0.06 + (i % 3) * 0.12 * lead;
    q.line(
      x + c * len * tail,
      y + lift * 0.4,
      z + s * len * tail,
      x + c * len * lead,
      y + lift,
      z + s * len * lead,
      i % 2 === 0 ? 0.062 : 0.04,
      i % 3 === 0 ? tip : primary,
      fade * (0.72 + 0.28 * (i % 2)),
      0,
      Cut.Strand,
      hdr * (i % 3 === 0 ? 1.15 : 0.92),
    );
  }
}

// ============================================================================
// 1. Live In-World Indicators (Bull Rush, Demolition Fuse, Stampede Flight)
// ============================================================================

/** Crisp low-clutter directional priming bracket while Bull Rush is armed. */
export function drawBullRushCue(
  ctx: OrdnanceDrawContext,
  x: number,
  z: number,
  remainingMs: number,
  durationMs: number,
  angle: number,
  form: 'a' | 'b' | undefined,
  inBurst: boolean,
): void {
  const q = ctx.batch;
  if (q.full || remainingMs <= 0) return;
  const k = clamp01(remainingMs / Math.max(1, durationMs));
  const pulse = ctx.calm ? 0.9 : 0.8 + 0.2 * Math.sin(ctx.time * 16);
  const alpha = Math.min(1, remainingMs / 180) * (0.48 + 0.42 * k) * pulse;
  const hdr = inBurst ? 2.4 : 1.75;
  const dx = Math.cos(angle),
    dz = Math.sin(angle);
  const r = form === 'b' ? 1.38 : 1.24;

  // Lead Shot (A): forward tungsten chevron. Parting Shot (B): twin rear-escape chevron.
  q.deckRotated(
    Cut.Chevron,
    x + dx * r * 0.45,
    z + dz * r * 0.45,
    r * 0.62,
    r * 0.82,
    angle,
    inBurst ? ORD_CORE : ORD_AMBER,
    alpha * 0.92,
    1 - k,
    hdr,
  );
  if (form === 'b') {
    q.deckRotated(
      Cut.Chevron,
      x + dx * r * 0.82,
      z + dz * r * 0.82,
      r * 0.56,
      r * 0.72,
      angle,
      ORD_STEEL,
      alpha * 0.78,
      1 - k,
      hdr * 0.9,
    );
  }
  q.deck(Cut.Reticle, x, z, 0.95, form === 'b' ? ORD_STEEL : ORD_AMBER, alpha * 0.34, 1 - k, 1.2);
  // Subtle muzzle glint near the marine's weapon barrel
  q.card(
    Cut.Glow,
    x + dx * 0.78,
    0.92,
    z + dz * 0.78,
    inBurst ? 0.32 : 0.22,
    inBurst ? 0.32 : 0.22,
    ORD_CORE,
    alpha * 0.78,
    0,
    0,
    Math.min(1.85, hdr * 0.95),
  );
}

/** Lookdev Panel 06 Phase 1: 500ms wall-anchored Demolition Protocol fuse reticle & 3D charge. */
export function drawDemolitionSite(
  ctx: OrdnanceDrawContext,
  x: number,
  z: number,
  r: number,
  remainingMs: number,
  armingMs: number,
  inwardAngle = 0,
): void {
  const q = ctx.batch;
  if (q.full) return;
  const arm = Math.max(1, armingMs);
  const progress = clamp01(1 - remainingMs / arm);
  const eIn = easeIn(progress);
  const pulse = ctx.calm ? 1 : 0.84 + 0.16 * Math.sin(ctx.time * 24);
  const nx = Math.cos(inwardAngle),
    nz = Math.sin(inwardAngle);
  const hdr = 1.9 + 1.5 * eIn;

  // Wall-anchored semicircular footprint compressing inward toward the charge
  const cx = x + nx * (r * 0.25);
  const cz = z + nz * (r * 0.25);
  q.deckRotated(
    Cut.Reticle,
    cx,
    cz,
    r * 0.85,
    r * 0.95,
    inwardAngle,
    ORD_AMBER,
    0.58 + 0.34 * eIn,
    progress,
    hdr * 0.82,
  );
  q.deckRotated(
    Cut.Chevron,
    x + nx * (r * (0.62 - 0.38 * eIn)),
    z + nz * (r * (0.62 - 0.38 * eIn)),
    r * 0.46,
    r * 0.68,
    inwardAngle,
    ORD_CORE,
    (0.42 + 0.55 * eIn) * pulse,
    progress,
    hdr,
  );
  // Octagonal breach-charge seal pinned right on wall contact
  q.deckRotated(
    Cut.Glyph,
    x + nx * 0.12,
    z + nz * 0.12,
    0.72 * (1.28 - 0.55 * eIn),
    0.72 * (1.28 - 0.55 * eIn),
    inwardAngle,
    ORD_AMBER,
    0.92,
    progress * 0.8,
    hdr,
  );
  // Blazing tungsten fuse core
  const coreSize = (0.34 + 0.58 * eIn) * pulse;
  q.card(Cut.Glow, x + nx * 0.18, 0.72, z + nz * 0.18, coreSize * 1.25, coreSize * 1.25, ORD_AMBER, 0.65, 0, 0, Math.min(1.8, hdr * 0.82));
  q.card(Cut.Glow, x + nx * 0.2, 0.74, z + nz * 0.2, coreSize * 0.52, coreSize * 0.52, ORD_CORE, 0.9, 0, 0, Math.min(2.1, hdr));

  // 3D immediate-mode sculpted gunmetal breach charge core + contracting upright shock torus
  if (ctx.meshPool) {
    ctx.meshPool.pushImmediate({
      kind: 'vfx_molten_core',
      x: x + nx * 0.18,
      y: 0.72,
      z: z + nz * 0.18,
      scale: 0.38 * (1 - 0.22 * eIn),
      rotY: yawForHeading(inwardAngle),
      color: ORD_IRON_HEX,
      rimColor: ORD_AMBER_HEX,
      roughness: 0.36,
      metallic: 0.78,
      subsurface: 0,
      emissiveCore: 1.55 + 0.5 * eIn,
      fresnel: 2.5,
      rimStrength: 0.9,
      scrollSpeed: 0.45,
      hdr: 2.1 + 0.5 * eIn,
    });
    ctx.meshPool.pushImmediate({
      kind: 'vfx_shock_torus',
      x: x + nx * 0.22,
      y: 0.72,
      z: z + nz * 0.22,
      scale: [Math.max(0.28, 1.18 * (1 - 0.72 * eIn)), 0.95, Math.max(0.28, 1.18 * (1 - 0.72 * eIn))],
      rotX: 0,
      rotY: -inwardAngle,
      rotZ: -Math.PI * 0.5,
      color: ORD_BRONZE_HEX,
      rimColor: ORD_AMBER_HEX,
      mode: ShellMode.Ordnance,
      cover: 0.58,
      fresnel: 1.9,
      hdr: 1.9 + 0.35 * eIn,
    });
  }
}

/** Live bow-wave chevron / 3D ram-cone riding Stampede hurtling bodies (Tier 3 / Tier 5). */
export function drawStampedeFlight(
  ctx: OrdnanceDrawContext,
  x: number,
  z: number,
  angle: number,
  _age: number,
  _duration: number,
  _speed: number,
  tier: 3 | 5,
): void {
  const q = ctx.batch;
  if (q.full) return;
  const dx = Math.cos(angle),
    dz = Math.sin(angle);
  const sx = -dz,
    sz = dx;
  const t5 = tier >= 5;
  const hdr = t5 ? 3.0 : 2.3;

  q.deckRotated(
    Cut.Chevron,
    x + dx * 0.48,
    z + dz * 0.48,
    t5 ? 1.48 : 1.06,
    t5 ? 1.28 : 0.94,
    angle,
    t5 ? ORD_CORE : ORD_AMBER,
    t5 ? 0.95 : 0.82,
    0.2,
    hdr,
  );
  const slipCount = ctx.low ? 2 : t5 ? 4 : 2;
  for (let i = 0; i < slipCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const band = i >> 1;
    const off = side * (t5 ? 0.56 + band * 0.24 : 0.48);
    const tail = t5 ? 1.65 : 1.18;
    q.line(
      x - dx * tail + sx * off,
      0.56 + band * 0.14,
      z - dz * tail + sz * off,
      x + dx * 0.35 + sx * off * 0.38,
      0.62 + band * 0.1,
      z + dz * 0.35 + sz * off * 0.38,
      t5 && band === 0 ? 0.085 : 0.052,
      band === 0 ? ORD_STEEL : ORD_CORE,
      t5 ? 0.88 : 0.72,
      0,
      Cut.Strand,
      hdr * 0.88,
    );
  }
  if (ctx.meshPool) {
    ctx.meshPool.pushImmediate({
      kind: 'vfx_shock_wedge',
      x: x + dx * 0.28,
      y: 0.62,
      z: z + dz * 0.28,
      scale: t5 ? [0.82, 0.66, 1.15] : [0.58, 0.48, 0.82],
      rotY: yawForHeading(angle),
      color: ORD_SHELL_STEEL_HEX,
      rimColor: ORD_AMBER_HEX,
      mode: ShellMode.Ordnance,
      scrollU: 0.18,
      scrollV: 3.0,
      noiseScale: 1.8,
      dispAmp: 0.03,
      cover: t5 ? 0.64 : 0.52,
      fresnel: 1.85,
      hdr: t5 ? 2.1 : 1.9,
    });
  }
}

// ============================================================================
// 2. Ordnance Core, Amplifiers (Form A/B), Singular & Cross-Links
// ============================================================================

export function drawOrdnanceBurst(
  ctx: OrdnanceDrawContext,
  b: OrdnanceBurstInput,
  esc: EscalationProfile,
): boolean {
  const id = b.meta?.id;
  if (!id || !ORD_BURST_IDS.has(id)) return false;
  const q = ctx.batch;
  const { x, z, u, v, radius, angle, seed, t, age, life } = b;
  const fade = 1 - t * t;
  const spread = ctx.calm ? 0.55 + 0.45 * t : easeOut(t);
  const dx = Math.cos(angle),
    dz = Math.sin(angle);
  const tx = -dz,
    tz = dx;
  const pool = ctx.meshPool;
  const hdr = 1.6 * esc.hdr;
  const form = b.meta?.form;

  switch (id) {
    case 'breacher': {
      // Trigger B: lightweight close-range kinetic shove
      if ((b.meta?.tier ?? 1) < 2) {
        q.deckRotated(Cut.Chevron, x + dx * 0.24, z + dz * 0.24, 0.72, 0.78, angle, ORD_AMBER, fade * 0.9, t, hdr * 1.1);
        drawSparkFan(q, x, 0.75, z, angle, 0.52, ctx.low ? 2 : 3, 0.55, 1.25, spread, fade, hdr * 1.2, seed);
        return true;
      }
      // Trigger A: Wall Slam directional tungsten shock-chevron against wall normal
      q.deckRotated(
        Cut.Chevron,
        x + dx * (0.25 + 0.55 * spread),
        z + dz * (0.25 + 0.55 * spread),
        1.38 * esc.scale,
        1.48 * esc.scale,
        angle,
        ORD_AMBER,
        fade * 0.94,
        t,
        hdr * 1.35,
      );
      if (esc.step >= 2) {
        q.deckRotated(
          Cut.Chevron,
          x + dx * (0.12 + 0.32 * spread),
          z + dz * (0.12 + 0.32 * spread),
          1.05 * esc.scale,
          1.15 * esc.scale,
          angle,
          ORD_STEEL,
          fade * 0.85,
          t,
          hdr * 1.2,
        );
      }
      if (esc.step >= 3) {
        q.deckRotated(Cut.Glyph, x + dx * 0.14, z + dz * 0.14, 0.9, 0.9, angle, ORD_BRONZE, fade * 0.78, 0.2, hdr);
      }
      q.card(Cut.Glow, x + dx * 0.1, 0.85, z + dz * 0.1, 0.52 * esc.scale * (1 - t * 0.45), 0.52 * esc.scale * (1 - t * 0.45), ORD_CORE, fade * 0.88, 0, 0, Math.min(2.0, hdr * 1.15));
      drawSparkFan(q, x + dx * 0.12, 0.82, z + dz * 0.12, angle, 1.12, ctx.low ? 3 : 6, 0.9, 2.2, spread, fade, hdr * 1.3, seed);
      if (ctx.spawn3D) {
        if (ctx.cel) spawnOrdnanceCelCone(ctx.cel, x, z, angle, 2.2 * esc.scale, 0.72, seed);
        ctx.feedback.flash(x, 0.85, z, ORD_LIGHT_HEX, 14 * esc.light, 4.2, 0.16, 2);
        ctx.feedback.shock(x + dx * 0.35, z + dz * 0.35, 2.2 * esc.scale, 0.5, 0.26);
        if (pool) {
          pool.spawn({
            kind: 'vfx_shock_wedge',
            x: x + dx * 0.12,
            y: 0.72,
            z: z + dz * 0.12,
            vx: dx * 2.4,
            vz: dz * 2.4,
            scale: [1.0, 0.62, 0.78],
            endScale: 1.85,
            rotY: yawForHeading(angle),
            life: 0.22,
            color: ORD_SHELL_STEEL_HEX,
            rimColor: ORD_AMBER_HEX,
            mode: ShellMode.Ordnance,
            scrollU: 0.18,
            scrollV: 2.8,
            noiseScale: 1.8,
            dispAmp: 0.035,
            cover: 0.62,
            fresnel: 1.85,
            hdr: 1.95,
            curve: 'snap',
          });
        }
        spawnMetalShards(ctx, x + dx * 0.18, 0.72, z + dz * 0.18, angle, 1.15, 6 + Math.min(4, esc.step * 2), 3.4, 7.6, seed, 0.52);
      }
      return true;
    }

    case 'chain-reaction': {
      const stacks = Math.max(1, b.meta?.stacks ?? 1);
      if (form === 'a') {
        // Form A: Straight Through — inline kinetic tunnel rings & collinear rails
        q.deckRotated(
          Cut.Chevron,
          x + dx * (0.28 + 0.65 * spread),
          z + dz * (0.28 + 0.65 * spread),
          1.12 * esc.scale,
          0.95 * esc.scale,
          angle,
          ORD_AMBER,
          fade * 0.94,
          t,
          hdr * 1.35,
        );
        const railOffsets = ctx.low ? [0] : [-0.28, 0, 0.28];
        for (let i = 0; i < railOffsets.length; i++) {
          const ro = railOffsets[i];
          q.line(
            x - dx * 0.35 + tx * ro,
            0.72,
            z - dz * 0.35 + tz * ro,
            x + dx * (1.85 * spread) + tx * ro,
            0.72,
            z + dz * (1.85 * spread) + tz * ro,
            i === 1 || ctx.low ? 0.092 : 0.052,
            ro === 0 ? ORD_CORE : ORD_STEEL,
            fade * (ro === 0 ? 0.98 : 0.8),
            0,
            Cut.Strand,
            hdr * (ro === 0 ? 1.55 : 1.1),
          );
        }
        q.card(Cut.Glow, x, 0.78, z, 0.44 * (1 - t * 0.35), 0.44 * (1 - t * 0.35), ORD_CORE, fade * 0.86, 0, 0, Math.min(2.0, hdr * 1.1));
        if (ctx.spawn3D) {
          ctx.feedback.flash(x, 0.85, z, ORD_LIGHT_HEX, 11 * esc.light, 3.6, 0.16, 2);
          if (stacks >= 2) ctx.feedback.shock(x, z, 1.85, 0.38, 0.22);
          if (pool) {
            const rings = ctx.low ? 1 : esc.step >= 2 ? 3 : 2;
            for (let i = 0; i < rings; i++) {
              const dist = 0.45 + i * 0.62;
              pool.spawn({
                kind: 'vfx_shock_torus',
                x: x + dx * dist,
                y: 0.72,
                z: z + dz * dist,
                vx: dx * 2.4,
                vz: dz * 2.4,
                scale: [0.4 + i * 0.04, 1.0, 0.4 + i * 0.04],
                endScale: 1.38 + i * 0.12,
                rotX: 0,
                rotY: -angle,
                rotZ: -Math.PI * 0.5,
                life: 0.24 + i * 0.04,
                color: i === 0 ? ORD_BRONZE_HEX : ORD_SHELL_STEEL_HEX,
                rimColor: ORD_AMBER_HEX,
                mode: ShellMode.Ordnance,
                cover: 0.58,
                fresnel: 1.9,
                hdr: 1.95,
                curve: 'burst',
              });
            }
            if (!ctx.low) {
              pool.spawn({
                kind: 'vfx_shock_wedge',
                x: x + dx * 0.2,
                y: 0.72,
                z: z + dz * 0.2,
                vx: dx * 5.2,
                vz: dz * 5.2,
                scale: [0.56, 0.46, 1.1],
                endScale: 1.3,
                rotY: yawForHeading(angle),
                life: 0.2,
                color: ORD_SHELL_STEEL_HEX,
                rimColor: ORD_AMBER_HEX,
                mode: ShellMode.Ordnance,
                cover: 0.6,
                fresnel: 1.85,
                hdr: 1.95,
                curve: 'snap',
              });
            }
          }
        }
        return true;
      }

      if (form === 'b') {
        // Form B: Side Kick — wide asymmetric 3D lateral tungsten shear-crescent & slag shrapnel
        q.deckRotated(
          Cut.Chevron,
          x + dx * (0.35 + 0.72 * spread),
          z + dz * (0.35 + 0.72 * spread),
          1.1 * esc.scale,
          1.25 * esc.scale,
          angle,
          ORD_CORE,
          fade * 0.92,
          t,
          hdr * 1.4,
        );
        drawSparkFan(q, x, 0.68, z, angle, 0.72, ctx.low ? 3 : 5, 0.55, 1.65, spread, fade, hdr * 1.25, seed);
        if (ctx.spawn3D) {
          ctx.feedback.flash(x, 0.85, z, ORD_LIGHT_HEX, 11 * esc.light, 3.8, 0.16, 2);
          ctx.feedback.shock(x + dx * 0.4, z + dz * 0.4, 2.0, 0.42, 0.24);
          if (pool && !ctx.low) {
            pool.spawn({
              kind: 'vfx_slash_crescent',
              x: x + dx * 0.22,
              y: 0.58,
              z: z + dz * 0.22,
              vx: dx * 3.4,
              vz: dz * 3.4,
              scale: [1.05 * esc.scale, 0.85, 1.05 * esc.scale],
              endScale: 1.45,
              rotY: yawForHeading(angle) - Math.PI * 0.5,
              life: 0.24,
              color: ORD_SHELL_STEEL_HEX,
              rimColor: ORD_AMBER_HEX,
              mode: ShellMode.Ordnance,
              cover: 0.6,
              fresnel: 1.8,
              hdr: 1.95,
              curve: 'snap',
            });
            pool.spawn({
              kind: 'vfx_shock_wedge',
              x: x + dx * 0.2,
              y: 0.65,
              z: z + dz * 0.2,
              vx: dx * 3.8,
              vz: dz * 3.8,
              scale: [0.95, 0.45, 0.76],
              endScale: 1.5,
              rotY: yawForHeading(angle),
              life: 0.22,
              color: ORD_BRONZE_HEX,
              rimColor: ORD_AMBER_HEX,
              mode: ShellMode.Ordnance,
              cover: 0.6,
              fresnel: 1.85,
              hdr: 1.95,
              curve: 'snap',
            });
          }
          spawnMetalShards(ctx, x, 0.68, z, angle, 0.78, 6, 3.2, 6.8, seed, 0.42);
        }
        return true;
      }

      // Legacy chain-reaction
      q.deckRotated(Cut.Chevron, x + dx * 0.35, z + dz * 0.35, 1.0, 0.9, angle, ORD_AMBER, fade * 0.88, t, hdr * 1.2);
      drawSparkFan(q, x, 0.72, z, angle, 0.55, ctx.low ? 2 : 4, 0.7, 1.5, spread, fade, hdr * 1.2, seed);
      if (ctx.spawn3D && pool) {
        pool.spawn({
          kind: 'vfx_shock_torus',
          x: x + dx * 0.35,
          y: 0.7,
          z: z + dz * 0.35,
          scale: [0.38, 1.0, 0.38],
          endScale: 1.28,
          rotX: 0,
          rotY: -angle,
          rotZ: -Math.PI * 0.5,
          life: 0.22,
          color: ORD_SHELL_STEEL_HEX,
          rimColor: ORD_AMBER_HEX,
          mode: ShellMode.Ordnance,
          cover: 0.58,
          fresnel: 1.9,
          hdr: 1.95,
          curve: 'burst',
        });
      }
      return true;
    }

    case 'seismic-impact': {
      const reach = Math.max(2.6, radius || 4.84);
      if (form === 'a') {
        // Form A: Wall Sweep — twin opposing shear chevrons racing ±tangent along wall
        const travel = reach * spread;
        for (let side = -1; side <= 1; side += 2) {
          const tangAngle = angle + side * Math.PI * 0.5;
          const ox = x + tx * side * travel * 0.88 + dx * 0.32;
          const oz = z + tz * side * travel * 0.88 + dz * 0.32;
          q.deckRotated(Cut.Chevron, ox, oz, 1.32, 1.31, tangAngle, ORD_STEEL, fade * 0.88, t, hdr * 1.2);
          q.deckRotated(
            Cut.Chevron,
            ox + tx * side * 0.22,
            oz + tz * side * 0.22,
            0.96,
            1.18,
            tangAngle,
            ORD_CORE,
            fade * 0.94,
            t,
            hdr * 1.45,
          );
          drawSparkFan(
            q,
            x + tx * side * 0.35 + dx * 0.2,
            0.55,
            z + tz * side * 0.35 + dz * 0.2,
            tangAngle,
            0.34,
            ctx.low ? 3 : 6,
            1.2,
            reach * 0.85,
            spread,
            fade,
            hdr * 1.25,
            seed + side,
          );
        }
        q.deckRotated(Cut.Fault, x + dx * 0.14, z + dz * 0.14, reach * 0.32, reach * 0.92, angle, ORD_BRONZE, fade * 0.65, 0.3, hdr);
        q.card(Cut.Glow, x + dx * 0.12, 0.82, z + dz * 0.12, 0.54 * (1 - t * 0.3), 0.54 * (1 - t * 0.3), ORD_CORE, fade * 0.86, 0, 0, Math.min(2.0, hdr * 1.15));
        if (ctx.spawn3D) {
          if (ctx.cel) {
            spawnOrdnanceCelCone(ctx.cel, x, z, angle + Math.PI * 0.5, reach * 0.72, 0.42, seed);
            spawnOrdnanceCelCone(ctx.cel, x, z, angle - Math.PI * 0.5, reach * 0.72, 0.42, seed + 3);
          }
          ctx.feedback.flash(x, 0.75, z, ORD_LIGHT_HEX, 14 * esc.light, 4.8, 0.22, 2);
          ctx.feedback.shock(x + dx * 0.4, z + dz * 0.4, 3.4 * esc.scale, 0.55, 0.3);
          if (pool) {
            for (let side = -1; side <= 1; side += 2) {
              const tangAngle = angle + side * Math.PI * 0.5;
              pool.spawn({
                kind: 'vfx_shock_wedge',
                x: x + tx * side * 0.5 + dx * 0.35,
                y: 0.52,
                z: z + tz * side * 0.5 + dz * 0.35,
                vx: tx * side * 12,
                vz: tz * side * 12,
                scale: [0.78, 0.52, 0.95],
                endScale: 1.48,
                rotY: yawForHeading(tangAngle),
                life: 0.3,
                color: ORD_BRONZE_HEX,
                rimColor: ORD_AMBER_HEX,
                mode: ShellMode.Ordnance,
                cover: 0.6,
                fresnel: 1.85,
                hdr: 1.95,
                curve: 'snap',
              });
            }
          }
          spawnMetalShards(ctx, x + dx * 0.25, 0.45, z + dz * 0.25, angle + Math.PI * 0.5, 0.32, 4, 4.0, 8.2, seed, 0.48, ORD_BRONZE_HEX);
          spawnMetalShards(ctx, x + dx * 0.25, 0.45, z + dz * 0.25, angle - Math.PI * 0.5, 0.32, 4, 4.0, 8.2, seed + 5, 0.48, ORD_BRONZE_HEX);
        }
        return true;
      }

      if (form === 'b') {
        // Form B: Return Wave — parabolic ±46° rebound 3D shock-wedge along wall normal back into room
        const dist = 0.4 + (reach - 0.4) * spread;
        q.deckRotated(Cut.Chevron, x + dx * dist * 0.86, z + dz * dist * 0.86, reach * 0.42 * spread, reach * 0.66 * spread, angle, ORD_CORE, fade * 0.92, t, hdr * 1.4);
        q.deckRotated(Cut.Chevron, x + dx * dist * 0.56, z + dz * dist * 0.56, reach * 0.36 * spread, reach * 0.54 * spread, angle, ORD_AMBER, fade * 0.82, t, hdr * 1.25);
        q.card(Cut.Glow, x + dx * 0.14, 0.82, z + dz * 0.14, 0.62 * (1 - t * 0.35), 0.62 * (1 - t * 0.35), ORD_CORE, fade * 0.86, 0, 0, Math.min(2.05, hdr * 1.2));
        drawSparkFan(q, x + dx * 0.15, 0.65, z + dz * 0.15, angle, 0.8, ctx.low ? 4 : 8, 1.2, reach * 0.92, spread, fade, hdr * 1.35, seed);
        if (ctx.spawn3D) {
          if (ctx.cel) spawnOrdnanceCelCone(ctx.cel, x, z, angle, reach * 0.9, 0.82, seed);
          ctx.feedback.flash(x, 0.85, z, ORD_CORE_HEX, 16 * esc.light, 5.2, 0.22, 2);
          ctx.feedback.shock(x + dx * 1.4, z + dz * 1.4, 4.2 * esc.scale, 0.62, 0.34);
          if (pool) {
            pool.spawn({
              kind: 'vfx_shock_wedge',
              x: x + dx * 0.38,
              y: 0.54,
              z: z + dz * 0.38,
              vx: dx * 3.8,
              vz: dz * 3.8,
              scale: [1.35, 0.78, 1.15],
              endScale: 2.35,
              rotY: yawForHeading(angle),
              life: 0.34,
              color: ORD_SHELL_STEEL_HEX,
              rimColor: ORD_AMBER_HEX,
              mode: ShellMode.Ordnance,
              cover: 0.6,
              fresnel: 1.85,
              hdr: 2.0,
              curve: 'burst',
            });
            if (!ctx.low) {
              pool.spawn({
                kind: 'vfx_shock_torus',
                x: x + dx * 0.22,
                y: 0.52,
                z: z + dz * 0.22,
                vx: dx * 2.5,
                vz: dz * 2.5,
                scale: [0.44, 1.0, 0.44],
                endScale: 2.8,
                rotX: 0,
                rotY: -angle,
                rotZ: -Math.PI * 0.5,
                life: 0.38,
                color: ORD_BRONZE_HEX,
                rimColor: ORD_AMBER_HEX,
                mode: ShellMode.Ordnance,
                cover: 0.56,
                fresnel: 1.9,
                hdr: 1.95,
                curve: 'burst',
              });
            }
          }
          spawnMetalShards(ctx, x + dx * 0.2, 0.58, z + dz * 0.2, angle, 0.72, 8, 4.2, 9.2, seed, 0.5);
        }
        return true;
      }

      // Legacy radial wave
      q.deck(Cut.Shock, x, z, reach * spread, ORD_STEEL, fade * 0.85, t, hdr * 1.25);
      q.deck(Cut.Shock, x, z, reach * 0.74 * spread, ORD_AMBER, fade * 0.9, t, hdr * 1.3);
      if (ctx.spawn3D) {
        ctx.feedback.flash(x, 0.8, z, ORD_LIGHT_HEX, 13 * esc.light, 4.6, 0.2, 2);
        ctx.feedback.shock(x, z, reach, 0.52, 0.28);
        if (pool) {
          pool.spawn({
            kind: 'vfx_shock_torus',
            x,
            y: 0.22,
            z,
            scale: [0.45, 0.9, 0.45],
            endScale: reach,
            life: 0.32,
            color: ORD_SHELL_STEEL_HEX,
            rimColor: ORD_AMBER_HEX,
            mode: ShellMode.Ordnance,
            cover: 0.58,
            fresnel: 1.9,
            hdr: 1.95,
            curve: 'burst',
          });
        }
        spawnMetalShards(ctx, x, 0.45, z, 0, Math.PI, 6, 3.0, 6.2, seed, 0.46);
      }
      return true;
    }

    case 'bull-rush': {
      const parting = form === 'b';
      if (parting) {
        q.deck(Cut.Shock, x, z, 1.48 * esc.scale * spread, ORD_STEEL, fade * 0.88, t, hdr * 1.25);
      } else {
        q.deckRotated(Cut.Chevron, x + dx * 0.28, z + dz * 0.28, 1.36 * esc.scale, 1.36 * esc.scale, angle, ORD_AMBER, fade * 0.94, t, hdr * 1.4);
      }
      q.card(Cut.Glow, x, 0.82, z, 0.5 * (1 - t * 0.32), 0.5 * (1 - t * 0.32), ORD_CORE, fade * 0.85, 0, 0, Math.min(2.0, hdr * 1.1));
      drawSparkFan(q, x, 0.78, z, angle, parting ? 0.95 : 0.62, ctx.low ? 3 : 5, 0.9, 1.9, spread, fade, hdr * 1.3, seed);
      if (ctx.spawn3D) {
        if (ctx.cel) spawnOrdnanceCelCone(ctx.cel, x, z, angle, parting ? 2.4 : 2.6, parting ? 0.9 : 0.65, seed);
        ctx.feedback.flash(x, 0.85, z, ORD_LIGHT_HEX, (parting ? 13 : 12) * esc.light, parting ? 4.0 : 3.8, 0.17, 2);
        ctx.feedback.shock(x, z, parting ? 2.2 : 2.0, parting ? 0.45 : 0.4, 0.23);
        if (pool && !ctx.low) {
          pool.spawn({
            kind: 'vfx_shock_wedge',
            x: x + dx * 0.2,
            y: 0.72,
            z: z + dz * 0.2,
            scale: [0.78, 0.52, 0.82],
            endScale: 1.55,
            rotY: yawForHeading(parting ? angle + Math.PI : angle),
            life: 0.22,
            color: ORD_SHELL_STEEL_HEX,
            rimColor: ORD_AMBER_HEX,
            mode: ShellMode.Ordnance,
            cover: 0.58,
            fresnel: 1.85,
            hdr: 1.95,
            curve: 'snap',
          });
        }
        spawnMetalShards(ctx, x, 0.7, z, angle, parting ? 0.95 : 0.65, parting ? 6 : 4, 3.2, 6.4, seed, 0.4);
      }
      return true;
    }

    case 'ricochet-rounds': {
      const wallBank = form === 'a' || (!form && b.linked);
      const len = Math.hypot(u - x, v - z);
      const segAngle = len > 0.01 ? Math.atan2(v - z, u - x) : angle;
      const travel = Math.min(1, spread * 1.85);

      if (wallBank) {
        // Form A: Wall Bank — blazing tungsten diamond bank-node + thick empowered lance
        q.card(Cut.Glow, x, 0.84, z, 0.44 * esc.scale * (1 - t * 0.35), 0.44 * esc.scale * (1 - t * 0.35), ORD_CORE, fade * 0.9, 0, 0, Math.min(2.0, hdr * 1.2));
        q.deckRotated(Cut.Chevron, x + dx * 0.24, z + dz * 0.24, 0.82, 0.92, angle, ORD_AMBER, fade * 0.92, t, hdr * 1.35);
        q.deckRotated(Cut.Glyph, x, z, 0.56, 0.56, angle + Math.PI * 0.25, ORD_STEEL, fade * 0.88, 0.1, hdr * 1.25);
        if (b.linked && len > 0.05) {
          q.line(x, 0.84, z, u, 0.84, v, 0.145, ORD_AMBER, fade * 0.9, 0, Cut.Beam, hdr * 1.35);
          q.line(x, 0.84, z, u, 0.84, v, 0.058, ORD_CORE, fade, 0, Cut.Strand, hdr * 1.7);
          const bx = x + (u - x) * travel,
            bz = z + (v - z) * travel;
          q.card(Cut.Glow, bx, 0.84, bz, 0.32, 0.32, ORD_CORE, fade * 0.9, 0, 0, Math.min(2.0, hdr * 1.15));
          q.card(Cut.Glow, u, 0.84, v, 0.38 * (1 - t * 0.3), 0.38 * (1 - t * 0.3), ORD_CORE, fade * 0.88, 0, 0, Math.min(1.95, hdr * 1.1));
          drawSparkFan(q, u, 0.82, v, segAngle, 0.75, ctx.low ? 2 : 4, 0.5, 1.2, spread, fade, hdr * 1.25, seed);
        }
        if (ctx.spawn3D) {
          if (ctx.cel && b.linked) spawnOrdnanceCelRail(ctx.cel, x, z, u, v, seed, 0.24);
          ctx.feedback.flash(x, 0.85, z, ORD_CORE_HEX, 12 * esc.light, 3.6, 0.14, 2);
          if (b.linked && !ctx.low) ctx.feedback.flash(u, 0.85, v, ORD_LIGHT_HEX, 10 * esc.light, 3.2, 0.14, 2);
          if (pool) {
            pool.spawn({
              kind: 'vfx_shock_torus',
              x: x + dx * 0.1,
              y: 0.82,
              z: z + dz * 0.1,
              scale: [0.28, 1.0, 0.28],
              endScale: 1.15,
              rotX: 0,
              rotY: -angle,
              rotZ: -Math.PI * 0.5,
              life: 0.18,
              color: ORD_SHELL_STEEL_HEX,
              rimColor: ORD_AMBER_HEX,
              mode: ShellMode.Ordnance,
              cover: 0.58,
              fresnel: 1.9,
              hdr: 2.05,
              curve: 'snap',
            });
          }
          spawnMetalShards(ctx, x + dx * 0.12, 0.82, z + dz * 0.12, angle, 0.9, 5, 3.5, 6.8, seed, 0.34, ORD_CORE_HEX);
        }
        return true;
      }

      // Form B: Edge Bounce — snappy target-to-target kinetic snap glint
      if (b.linked && len > 0.05) {
        q.line(x, 0.82, z, u, 0.82, v, 0.11, ORD_AMBER, fade * 0.88, 0, Cut.Strand, hdr * 1.35);
        q.line(x, 0.82, z, u, 0.82, v, 0.048, ORD_CORE, fade, 0, Cut.Strand, hdr * 1.65);
        const bx = x + (u - x) * Math.min(1, spread * 2.1);
        const bz = z + (v - z) * Math.min(1, spread * 2.1);
        q.deckRotated(Cut.Chevron, bx, bz, 0.56, 0.52, segAngle, ORD_CORE, fade, t, hdr * 1.5);
        q.card(Cut.Glow, u, 0.82, v, 0.36 * (1 - t * 0.3), 0.36 * (1 - t * 0.3), ORD_CORE, fade * 0.88, 0, 0, Math.min(1.95, hdr * 1.1));
      }
      if (ctx.spawn3D) {
        ctx.feedback.flash(b.linked ? u : x, 0.85, b.linked ? v : z, ORD_LIGHT_HEX, 10 * esc.light, 3.2, 0.14, 2);
        spawnMetalShards(ctx, x, 0.76, z, segAngle, 0.7, 3, 2.8, 5.4, seed, 0.28, ORD_STEEL_HEX);
      }
      return true;
    }

    case 'implosion-grenade': {
      // Dark-gravity pull filament linking grenade center (x,z) to pulled victim (u,v)
      if (b.linked) {
        q.line(u, 0.74, v, x, 0.72, z, 0.085, ORD_STEEL, fade * 0.9, 0, Cut.Strand, hdr * 1.25);
        q.line(u, 0.74, v, x, 0.72, z, 0.036, ORD_AMBER, fade * 0.85, t * 4, Cut.Beam, hdr * 1.35);
        q.card(Cut.Glow, u, 0.74, v, 0.24, 0.24, ORD_STEEL, fade * 0.78, 0, 0, Math.min(1.6, hdr));
        return true;
      }
      // Refund confirmation cue ('charge' kind)
      if (b.kind === 'charge') {
        q.deck(Cut.Reticle, x, z, 1.15 + 0.35 * spread, ORD_AMBER, fade * 0.9, t, hdr * 1.25);
        q.card(Cut.Chevron, x, 0.9 + 0.85 * spread, z, 0.42, 0.48, ORD_CORE, fade, Math.PI * 0.5, 0, hdr * 1.45);
        return true;
      }

      // Lookdev Panel 03: 0..220ms violent inward pull -> 220..520ms white-gold implosion snap!
      const split = Math.min(0.42, 0.22 / Math.max(0.25, life));
      const pulling = age < life * split;
      const pullR = Math.max(3.8, radius || (form === 'a' ? 8.125 : form === 'b' ? 10.16 : 5.625));
      const blastR = 4.69;

      if (pulling) {
        const pt = clamp01(age / Math.max(0.05, life * split));
        const pIn = easeIn(pt);
        const turn = ctx.calm ? 0.15 : pt * 1.85;
        if (form === 'b') {
          // Form B: Lane Pull — corridor vacuum chute along (-cos(angle), -sin(angle))
          const lx = -dx,
            lz = -dz;
          const sx = -lz,
            sz = lx;
          q.card(Cut.Lens, x, 0.95, z, 3.1, 1.55, ORD_AMBER, 0.88 + 0.12 * pt, 0.2, turn, hdr * 1.45);
          for (let lane = -1; lane <= 1; lane++) {
            const w = lane * 1.7;
            const far = pullR * (0.98 - 0.72 * pIn);
            const px = x + lx * far + sx * w * (1 - 0.65 * pIn);
            const pz = z + lz * far + sz * w * (1 - 0.65 * pIn);
            q.line(px, 0.42, pz, x + lx * 0.4, 0.52, z + lz * 0.4, lane === 0 ? 0.12 : 0.082, lane === 0 ? ORD_CORE : ORD_STEEL, 0.78 + 0.2 * pt, 0, Cut.Strand, hdr * 1.3);
            q.deckRotated(Cut.Chevron, px, pz, 1.25, 1.38, angle, lane === 0 ? ORD_AMBER : ORD_STEEL, 0.86, pt, hdr * 1.2);
          }
        } else {
          // Form A / Legacy: Radial 360° Panel 03 singularity & spiraling steel grit
          q.deck(Cut.Infall, x, z, pullR * (1 - 0.28 * pIn), ORD_STEEL, 0.94, turn, hdr * 1.2);
          const lensSize = (form === 'a' ? 3.8 : 3.2) * (0.68 + 0.34 * pt);
          q.card(Cut.Lens, x, 1.05, z, lensSize, lensSize * 0.5, ORD_AMBER, 0.98, 0.22, turn, hdr * 1.6);
          const streaks = ctx.low ? 6 : 14;
          for (let i = 0; i < streaks; i++) {
            const k = (i / streaks + pt * 0.65) % 1;
            const d = pullR * (0.92 - 0.8 * k ** 1.35);
            const a = i * (TAU / streaks) - (ctx.calm ? 0 : k * 2.2);
            const ta = a + 0.28;
            q.line(
              x + Math.cos(ta) * d * 1.22,
              0.24 + (1 - k) * 0.5,
              z + Math.sin(ta) * d * 1.22,
              x + Math.cos(a) * d,
              0.28 + k * 0.36,
              z + Math.sin(a) * d,
              i % 3 === 0 ? 0.072 : 0.044,
              i % 3 === 0 ? ORD_AMBER : ORD_STEEL,
              Math.sin(k * Math.PI) * 0.92,
              0,
              Cut.Strand,
              hdr * 1.25,
            );
          }
        }
        if (ctx.spawn3D) {
          if (form === 'b') {
            ctx.feedback.shock(x - dx * 3.0, z - dz * 3.0, 4.8, -0.76, 0.24);
          } else {
            ctx.feedback.shock(x, z, 6.2, -0.84, 0.24);
          }
          if (pool) {
            pool.spawn({
              kind: 'vfx_molten_core',
              x,
              y: 0.72,
              z,
              scale: 0.62,
              endScale: 0.26,
              life: 0.22,
              color: ORD_HORIZON_HEX,
              rimColor: ORD_AMBER_HEX,
              roughness: 0.32,
              metallic: 0.82,
              subsurface: 0,
              emissiveCore: 1.35,
              fresnel: 2.8,
              rimStrength: 0.95,
              hdr: 2.15,
              curve: 'implode',
            });
            if (form === 'b') {
              const funnels = ctx.low ? 1 : 3;
              for (let i = 0; i < funnels; i++) {
                const dist = 2.4 + i * 2.6;
                pool.spawn({
                  kind: 'vfx_shock_wedge',
                  x: x - dx * dist,
                  y: 0.68,
                  z: z - dz * dist,
                  vx: dx * (dist * 3.6),
                  vz: dz * (dist * 3.6),
                  scale: [1.1 + i * 0.25, 0.85, 1.05],
                  endScale: 0.45,
                  rotY: yawForHeading(angle),
                  life: 0.22,
                  color: ORD_SHELL_STEEL_HEX,
                  rimColor: ORD_AMBER_HEX,
                  mode: ShellMode.Ordnance,
                  cover: 0.56,
                  fresnel: 1.85,
                  hdr: 1.9,
                  curve: 'implode',
                });
              }
            } else {
              pool.spawn({
                kind: 'vfx_shock_torus',
                x,
                y: 0.38,
                z,
                scale: [3.6, 0.55, 3.6],
                endScale: 0.35,
                spinY: 4.2,
                life: 0.22,
                color: ORD_BRONZE_HEX,
                rimColor: ORD_AMBER_HEX,
                mode: ShellMode.Ordnance,
                cover: 0.26,
                fresnel: 1.95,
                hdr: 1.85,
                curve: 'implode',
              });
            }
            if (!ctx.low) {
              const n = form === 'b' ? 6 : 8;
              for (let i = 0; i < n; i++) {
                const a = form === 'b' ? angle + Math.PI + (i / (n - 1) - 0.5) * 0.6 : i * (TAU / n) + seed;
                const d = form === 'b' ? 3.2 + (i % 3) * 2.2 : 4.2 + (i % 3) * 1.1;
                pool.spawn({
                  kind: 'vfx_slag_chunk',
                  x: x + Math.cos(a) * d,
                  y: 0.38 + (i % 3) * 0.28,
                  z: z + Math.sin(a) * d,
                  vx: -Math.cos(a) * d * 4.1,
                  vz: -Math.sin(a) * d * 4.1,
                  vy: 0.4,
                  gravity: 0,
                  scale: [0.28, 0.22, 0.36],
                  endScale: 0.35,
                  spinX: 9,
                  spinY: 7,
                  life: 0.22,
                  color: ORD_IRON_HEX,
                  rimColor: ORD_AMBER_HEX,
                  roughness: 0.42,
                  metallic: 0.82,
                  subsurface: 0,
                  emissiveCore: 1.15,
                  hdr: 2.1,
                  curve: 'implode',
                });
              }
            }
          }
        }
        return true;
      }

      // Phase 2: White-gold implosion flash & steel compression shockwave release
      const rt = clamp01((age - life * split) / Math.max(0.08, life * (1 - split)));
      const rFade = 1 - rt * rt;
      const rEase = ctx.calm ? 0.85 : easeOut(rt);
      q.deck(Cut.Shock, x, z, blastR * rEase, ORD_STEEL, rFade * 0.82, rt, hdr * 1.15);
      q.deck(Cut.Shock, x, z, blastR * 0.86 * rEase, ORD_AMBER, rFade * 0.88, rt, hdr * 1.25);
      q.card(Cut.Glow, x, 0.86, z, 0.88 * (1 - rt * 0.65), 0.88 * (1 - rt * 0.65), ORD_CORE, rFade * 0.86, 0, 0, Math.min(2.15, hdr * 1.2));
      if (rt < 0.22 && ctx.spawn3D) {
        ctx.feedback.flash(x, 0.85, z, ORD_CORE_HEX, 22 * esc.light, 6.5, 0.24, 3);
        ctx.feedback.shock(x, z, blastR, 0.68, 0.3);
        if (pool) {
          pool.spawn({
            kind: 'vfx_shock_torus',
            x,
            y: 0.32,
            z,
            scale: [0.45, 0.95, 0.45],
            endScale: blastR,
            life: 0.28,
            color: ORD_SHELL_STEEL_HEX,
            rimColor: ORD_AMBER_HEX,
            mode: ShellMode.Ordnance,
            cover: 0.6,
            fresnel: 1.9,
            hdr: 2.05,
            curve: 'burst',
          });
          pool.spawn({
            kind: 'vfx_blast_dome',
            x,
            y: 0.08,
            z,
            scale: [0.65, 0.48, 0.65],
            endScale: blastR * 0.82,
            life: 0.24,
            color: ORD_SHELL_STEEL_HEX,
            rimColor: ORD_AMBER_HEX,
            mode: ShellMode.Ordnance,
            cover: 0.42,
            fresnel: 2.65,
            hdr: 1.95,
            curve: 'snap',
          });
        }
      }
      return true;
    }

    case 'demolition-protocol': {
      // Lookdev Panel 06: Monumental wall-anchored semicircular shockwave + 3D dome + 16 armor plates
      const reach = Math.max(3.59, radius || 3.59);
      const peak = clamp01(age / 0.09);
      const pEase = ctx.calm ? 0.82 : easeOut(t);

      // Wall-anchored structural crater imprint
      q.deckRotated(Cut.Fault, x + dx * 0.38, z + dz * 0.38, 1.35, 1.65, angle, ORD_IRON, fade * 0.86, 0.2, hdr * 0.8);

      // 3 stepped semicircular steel-white concentric compression arcs expanding inward along wall normal
      const steps = [0.55, 0.82, 1.0];
      for (let i = 0; i < steps.length; i++) {
        const sr = reach * steps[i] * pEase;
        q.deckRotated(
          Cut.Shock,
          x + dx * (sr * 0.35),
          z + dz * (sr * 0.35),
          sr,
          sr,
          angle,
          i === 2 ? ORD_CORE : i === 1 ? ORD_STEEL : ORD_AMBER,
          fade * (i === 2 ? 0.94 : 0.72),
          t,
          hdr * (i === 2 ? 1.45 : 1.15),
        );
        if (i === 2) {
          q.deckRotated(
            Cut.Chevron,
            x + dx * (sr * 0.52),
            z + dz * (sr * 0.52),
            sr * 0.62,
            sr * 0.92,
            angle,
            ORD_AMBER,
            fade * 0.86,
            t,
            hdr * 1.25,
          );
        }
      }

      // Wall-plane tungsten detonation glint + ballistic spark needles (zero giant white 2D starburst)
      const flashSize = 1.05 * (1 - t * 0.55) * (0.65 + 0.35 * peak);
      q.card(Cut.Glow, x + dx * 0.22, 0.95, z + dz * 0.22, flashSize, flashSize, ORD_CORE, fade * 0.88, 0, 0, Math.min(2.15, hdr * 1.25));
      q.card(Cut.Glow, x + dx * 0.35, 0.9, z + dz * 0.35, flashSize * 2.1, flashSize * 1.8, ORD_AMBER, fade * 0.48, 0, 0, Math.min(1.65, hdr * 0.9));
      drawSparkFan(
        q,
        x + dx * 0.16,
        0.72,
        z + dz * 0.16,
        angle,
        1.42,
        ctx.low ? 6 : 16,
        1.8,
        reach * 1.18,
        pEase,
        fade,
        hdr * 1.55,
        seed,
      );

      if (ctx.spawn3D) {
        if (ctx.cel) {
          spawnOrdnanceCelBurst(ctx.cel, x + dx * 0.85, z + dz * 0.85, 3.2, seed, 3, 1.08);
          spawnOrdnanceCelCone(ctx.cel, x, z, angle, 3.6, 1.05, seed + 5);
        }
        ctx.feedback.flash(x, 1.0, z, ORD_CORE_HEX, 28, 7.5, 0.09, 4);
        ctx.feedback.flash(x + dx * 1.2, 0.9, z + dz * 1.2, ORD_LIGHT_HEX, 22, 6.8, 0.32, 4);
        ctx.feedback.shock(x + dx * 0.85, z + dz * 0.85, 4.6, 0.95, 0.42);
        if (pool) {
          pool.spawn({
            kind: 'vfx_shock_torus',
            x: x + dx * 0.4,
            y: 0.18,
            z: z + dz * 0.4,
            vx: dx * 2.4,
            vz: dz * 2.4,
            scale: [0.5, 0.22, 0.5],
            endScale: 3.85,
            life: 0.42,
            color: ORD_SHELL_STEEL_HEX,
            rimColor: ORD_AMBER_HEX,
            mode: ShellMode.Ordnance,
            cover: 0.6,
            fresnel: 1.9,
            hdr: 2.0,
            curve: 'burst',
          });
          if (!ctx.low) {
            pool.spawn({
              kind: 'vfx_shock_torus',
              x: x + dx * 0.32,
              y: 0.95,
              z: z + dz * 0.32,
              vx: dx * 3.1,
              vz: dz * 3.1,
              scale: [0.42, 1.05, 0.42],
              endScale: 3.1,
              rotX: 0,
              rotY: -angle,
              rotZ: -Math.PI * 0.5,
              life: 0.38,
              color: ORD_BRONZE_HEX,
              rimColor: ORD_AMBER_HEX,
              mode: ShellMode.Ordnance,
              cover: 0.56,
              fresnel: 1.9,
              hdr: 1.95,
              curve: 'burst',
            });
          }
          pool.spawn({
            kind: 'vfx_shock_wedge',
            x: x + dx * 0.18,
            y: 0.78,
            z: z + dz * 0.18,
            vx: dx * 3.2,
            vz: dz * 3.2,
            scale: [1.45, 0.98, 1.2],
            endScale: 2.05,
            rotY: yawForHeading(angle),
            life: 0.32,
            color: ORD_BRONZE_HEX,
            rimColor: ORD_AMBER_HEX,
            mode: ShellMode.Ordnance,
            cover: 0.62,
            fresnel: 1.85,
            hdr: 1.95,
            curve: 'burst',
          });
        }
        // 16 heavy 3D armor plates hurled aggressively back into room (exact Panel 06!)
        spawnMetalShards(ctx, x + dx * 0.25, 0.78, z + dz * 0.25, angle, 1.26, 16, 6.2, 13.5, seed, 0.68, ORD_AMBER_HEX, 2.2, 6.0, 0.36);
      }
      return true;
    }

    case 'body-check': {
      // Ordnance × Logistics: tungsten-gold + tactical emerald-teal shoulder wave
      const shift = ctx.calm ? 0.6 : spread;
      q.deckRotated(
        Cut.Chevron,
        x + dx * (0.3 + 0.8 * shift),
        z + dz * (0.3 + 0.8 * shift),
        1.58 * esc.scale,
        1.48 * esc.scale,
        angle,
        ORD_AMBER,
        fade * 0.94,
        t,
        hdr * 1.4,
      );
      q.deckRotated(
        Cut.Chevron,
        x + dx * (0.14 + 0.62 * shift),
        z + dz * (0.14 + 0.62 * shift),
        1.78 * esc.scale,
        1.68 * esc.scale,
        angle,
        LOG_MINT,
        fade * 0.85,
        t,
        hdr * 1.25,
      );
      // Split kinetic spears keeping marine's center priority mask 100% readable
      const n = ctx.low ? 2 : 3;
      for (let side = -1; side <= 1; side += 2) {
        for (let i = 0; i < n; i++) {
          const k = n > 1 ? i / (n - 1) : 0;
          const lateral = side * (1.12 + 0.42 * k + shift * 0.28);
          const forward = 0.48 - 1.05 * k + shift * 1.65;
          const px = x + dx * forward + tx * lateral;
          const pz = z + dz * forward + tz * lateral;
          const ax = px - dx * 1.15;
          const az = pz - dz * 1.15;
          const h = 0.82 + 0.36 * Math.sin(t * Math.PI) - k * 0.24;
          q.line(ax, 0.48, az, px, h, pz, 0.14, i === 1 ? LOG_MINT : ORD_AMBER, fade, 0, Cut.Beam, hdr * 1.25);
          q.card(Cut.Plate, px, h, pz, 0.22, 0.28, i === 1 ? LOG_CORE : ORD_CORE, fade, angle, 0, hdr * 1.3);
        }
      }
      q.card(Cut.Glow, x + dx * 0.65, 0.85, z + dz * 0.65, 0.48 * (1 - t * 0.35), 0.48 * (1 - t * 0.35), LOG_CORE, fade * 0.86, 0, 0, Math.min(1.95, hdr * 1.1));
      if (ctx.spawn3D) {
        if (ctx.cel) spawnOrdnanceCelCone(ctx.cel, x, z, angle, 2.8, 0.72, seed);
        ctx.feedback.flash(x, 0.85, z, ORD_LIGHT_HEX, 16 * esc.light, 4.6, 0.2, 3);
        ctx.feedback.shock(x + dx * 0.4, z + dz * 0.4, 2.6 * esc.scale, 0.62, 0.26);
        if (pool) {
          pool.spawn({
            kind: 'vfx_shock_wedge',
            x: x + dx * 0.32,
            y: 0.72,
            z: z + dz * 0.32,
            vx: dx * 4.5,
            vz: dz * 4.5,
            scale: [0.95, 0.72, 1.0],
            endScale: 1.7,
            rotY: yawForHeading(angle),
            life: 0.24,
            color: ORD_SHELL_STEEL_HEX,
            rimColor: LOG_MINT_HEX,
            mode: ShellMode.Ordnance,
            cover: 0.62,
            fresnel: 1.85,
            hdr: 2.0,
            curve: 'snap',
          });
        }
        spawnMetalShards(ctx, x, 0.72, z, angle, 0.82, 6, 3.0, 6.4, seed, 0.38, LOG_MINT_HEX);
      }
      return true;
    }

    case 'deck-vise': {
      // Ordnance × Logistics: twin opposing tungsten-teal mechanical clamp jaws snapping shut!
      const snap = clamp01(age / 0.13);
      const sEase = ctx.calm ? 0.9 : easeOut(snap);
      const jawDist = 0.44 + (1 - sEase) * 2.15;

      // Central hexagonal vise-lock tactical seal
      q.deckRotated(Cut.Glyph, x, z, 1.65 * esc.scale, 1.65 * esc.scale, angle, LOG_MINT, fade * 0.88, t * 0.3, hdr * 1.25);
      q.deckRotated(Cut.Glyph, x, z, 1.05 * esc.scale, 1.05 * esc.scale, angle + Math.PI / 6, ORD_AMBER, fade * 0.92, -t * 0.4, hdr * 1.35);

      for (let side = -1; side <= 1; side += 2) {
        const inward = side > 0 ? angle + Math.PI : angle;
        const jx = x + dx * side * jawDist;
        const jz = z + dz * side * jawDist;
        q.deckRotated(Cut.Chevron, jx, jz, 1.18, 1.48, inward, ORD_AMBER, fade * 0.95, snap, hdr * 1.45);
        q.line(
          jx + tx * 0.85,
          0.52,
          jz + tz * 0.85,
          jx - tx * 0.85,
          0.52,
          jz - tz * 0.85,
          0.11,
          LOG_CORE,
          fade,
          0,
          Cut.Strand,
          hdr * 1.5,
        );
      }
      // At clamp-lock: crisp center crunch glint + lateral pressure vent streaks
      if (snap >= 0.72) {
        const lt = clamp01((t - 0.22) / 0.78);
        const lFade = (1 - lt * lt);
        q.card(Cut.Glow, x, 0.78, z, 0.64 * (1 - lt * 0.45), 0.64 * (1 - lt * 0.45), ORD_CORE, lFade * 0.88, 0, 0, Math.min(2.05, hdr * 1.15));
        drawSparkFan(q, x, 0.65, z, angle + Math.PI * 0.5, 0.28, ctx.low ? 2 : 3, 1.0, 2.2, easeOut(lt), lFade, hdr * 1.3, seed, LOG_MINT, ORD_CORE);
        drawSparkFan(q, x, 0.65, z, angle - Math.PI * 0.5, 0.28, ctx.low ? 2 : 3, 1.0, 2.2, easeOut(lt), lFade, hdr * 1.3, seed + 3, LOG_MINT, ORD_CORE);
      }

      if (ctx.spawn3D) {
        if (ctx.cel) spawnOrdnanceCelCrush(ctx.cel, x, z, angle, 2.8 * esc.scale, seed);
        ctx.feedback.flash(x, 0.8, z, LOG_LIGHT_HEX, 16 * esc.light, 4.8, 0.22, 3);
        ctx.feedback.shock(x, z, 3.0 * esc.scale, -0.58, 0.28);
        if (pool) {
          for (let side = -1; side <= 1; side += 2) {
            const inward = side > 0 ? angle + Math.PI : angle;
            const travelDist = 2.05;
            pool.spawn({
              kind: 'vfx_shield_baffle',
              x: x + dx * side * 2.4,
              y: 0.14,
              z: z + dz * side * 2.4,
              vx: -dx * side * (travelDist / 0.14),
              vz: -dz * side * (travelDist / 0.14),
              scale: [1.1, 0.96, 0.78],
              endScale: 0.92,
              rotY: yawForHeading(inward),
              life: 0.42,
              color: ORD_IRON_HEX,
              rimColor: LOG_MINT_HEX,
              mode: ShellMode.Ordnance,
              cover: 0.72,
              fresnel: 1.85,
              hdr: 2.0,
              curve: 'hold',
            });
          }
          pool.spawn({
            kind: 'vfx_shock_torus',
            x,
            y: 0.32,
            z,
            scale: [0.42, 0.9, 0.42],
            endScale: 2.25,
            life: 0.26,
            color: ORD_SHELL_STEEL_HEX,
            rimColor: LOG_MINT_HEX,
            mode: ShellMode.Ordnance,
            cover: 0.58,
            fresnel: 1.9,
            hdr: 1.95,
            curve: 'snap',
          });
        }
        spawnMetalShards(ctx, x, 0.6, z, angle + Math.PI * 0.5, 0.4, 2, 3.2, 5.8, seed, 0.36, LOG_MINT_HEX);
        spawnMetalShards(ctx, x, 0.6, z, angle - Math.PI * 0.5, 0.4, 2, 3.2, 5.8, seed + 2, 0.36, LOG_MINT_HEX);
      }
      return true;
    }
  }
  return false;
}

// ============================================================================
// 3. Ordnance Weapon Evolutions (Driver / Gravity / Quake)
// ============================================================================

export function drawOrdnanceMuzzle(
  q: BoonBatch,
  meshPool: BoonMeshPool | undefined,
  x: number,
  y: number,
  z: number,
  a: number,
  form: Form,
  t: number,
  low: boolean,
): boolean {
  if (form !== 'Driver' && form !== 'Gravity' && form !== 'Quake') return false;
  const fade = 1 - t * t;
  const dx = Math.cos(a),
    dz = Math.sin(a);
  if (form === 'Driver') {
    q.deckRotated(Cut.Chevron, x + dx * 0.42, z + dz * 0.42, 0.72, 0.58, a, ORD_AMBER, fade * 0.9, t, 2.0);
    q.card(Cut.Glow, x + dx * 0.16, y, z + dz * 0.16, 0.3 * (1 - t * 0.3), 0.3 * (1 - t * 0.3), ORD_CORE, fade * 0.9, 0, 0, 1.95);
    if (meshPool && t < 0.18 && !low) {
      meshPool.spawn({
        kind: 'vfx_shock_torus',
        x: x + dx * 0.32,
        y,
        z: z + dz * 0.32,
        scale: [0.24, 1.0, 0.24],
        endScale: 0.68,
        rotX: 0,
        rotY: -a,
        rotZ: -Math.PI * 0.5,
        life: 0.11,
        color: ORD_SHELL_STEEL_HEX,
        rimColor: ORD_AMBER_HEX,
        mode: ShellMode.Ordnance,
        cover: 0.58,
        fresnel: 1.9,
        hdr: 2.0,
        curve: 'snap',
      });
    }
    return true;
  }
  if (form === 'Gravity') {
    for (let i = 0; i < 5; i++) {
      const b = a + (i - 2) * 0.22;
      const len = 0.92 * (1 - t * 0.4);
      q.line(x + Math.cos(b) * len, y, z + Math.sin(b) * len, x, y, z, 0.068, i === 2 ? ORD_CORE : ORD_STEEL, fade, 0, Cut.Strand, 2.0);
    }
    if (meshPool && t < 0.18 && !low) {
      meshPool.spawn({
        kind: 'vfx_shock_wedge',
        x: x + dx * 0.28,
        y,
        z: z + dz * 0.28,
        scale: 0.72,
        endScale: 0.28,
        rotY: yawForHeading(a),
        life: 0.13,
        color: ORD_SHELL_STEEL_HEX,
        rimColor: ORD_AMBER_HEX,
        mode: ShellMode.Ordnance,
        cover: 0.58,
        fresnel: 1.85,
        hdr: 1.95,
        curve: 'implode',
      });
    }
    return true;
  }
  // Quake rocket muzzle
  q.deckRotated(Cut.Chevron, x + dx * 0.35, z + dz * 0.35, 0.85, 0.82, a, ORD_AMBER, fade * 0.92, t, 1.9);
  q.card(Cut.Glow, x + dx * 0.14, y, z + dz * 0.14, 0.28, 0.28, ORD_CORE, fade * 0.88, 0, 0, 1.9);
  if (meshPool && t < 0.18 && !low) {
    meshPool.spawn({
      kind: 'vfx_shock_torus',
      x: x + dx * 0.25,
      y,
      z: z + dz * 0.25,
      scale: [0.26, 1.0, 0.26],
      endScale: 0.82,
      rotX: 0,
      rotY: -a,
      rotZ: -Math.PI * 0.5,
      life: 0.13,
      color: ORD_BRONZE_HEX,
      rimColor: ORD_AMBER_HEX,
      mode: ShellMode.Ordnance,
      cover: 0.58,
      fresnel: 1.9,
      hdr: 1.95,
      curve: 'snap',
    });
  }
  return true;
}

// ============================================================================
// 4. Ordnance Legendaries, Evolutions & Stampede Signatures
// ============================================================================

export function drawOrdnanceLiveSignature(
  ctx: OrdnanceDrawContext,
  kind: string,
  x: number,
  z: number,
  u: number,
  v: number,
  leftMs: number,
): boolean {
  if (kind !== 'orbit') return false;
  // Wrecking Ball: true 3D sculpted faceted tungsten geodesic orb + glowing collar + taut chain!
  const q = ctx.batch;
  const fade = Math.min(1, leftMs / 210);
  const orbitAngle = Math.atan2(v - z, u - x);
  const tangent = orbitAngle + Math.PI * 0.5;
  const t = ctx.time;

  // Taut kinetic energy chain + 3 bright chain-link studs
  q.line(x, 0.58, z, u, 0.68, v, 0.075, ORD_AMBER, fade * 0.92, 0, Cut.Beam, 2.2);
  for (let i = 1; i <= 3; i++) {
    const f = i / 4;
    q.card(Cut.Plate, x + (u - x) * f, 0.58 + 0.1 * f, z + (v - z) * f, 0.14, 0.14, i === 2 ? ORD_CORE : ORD_STEEL, fade, orbitAngle, 0, 1.8);
  }
  // Trailing soft wake & grounded shadow/glow disc (no flat 2D Crescent moon!)
  q.deck(Cut.Glow, u - Math.cos(tangent) * 0.24, v - Math.sin(tangent) * 0.24, 0.62, ORD_STEEL, fade * 0.38, 0, 1.15);
  q.deck(Cut.Glow, u, v, 0.72, ORD_AMBER, fade * 0.34, 0, 1.3);

  if (ctx.meshPool) {
    ctx.meshPool.pushImmediate({
      kind: 'vfx_molten_core',
      x: u,
      y: 0.68,
      z: v,
      scale: 0.52,
      rotX: ctx.calm ? 0.3 : t * 5.2,
      rotY: orbitAngle,
      color: ORD_IRON_HEX,
      rimColor: ORD_AMBER_HEX,
      roughness: 0.34,
      metallic: 0.84,
      subsurface: 0,
      emissiveCore: 1.35,
      fresnel: 2.5,
      rimStrength: 0.9,
      scrollSpeed: 0.25,
      hdr: 2.2,
    });
    ctx.meshPool.pushImmediate({
      kind: 'vfx_shock_torus',
      x: u,
      y: 0.68,
      z: v,
      scale: [0.68, 0.55, 0.68],
      rotX: 0.42,
      rotZ: ctx.calm ? 0.2 : -t * 4.4,
      color: ORD_SHELL_STEEL_HEX,
      rimColor: ORD_AMBER_HEX,
      mode: ShellMode.Ordnance,
      cover: 0.56,
      fresnel: 1.9,
      hdr: 2.0,
    });
  } else {
    q.card(Cut.Plate, u, 0.68, v, 0.48, 0.48, ORD_AMBER, fade, t * 4);
    q.card(Cut.Pearl, u, 0.68, v, 0.3, 0.3, ORD_CORE, fade);
  }
  return true;
}

export function drawOrdnanceStroke(ctx: OrdnanceDrawContext, s: OrdnanceStrokeInput): boolean {
  const { kind, x, z, u, v, r, t, age, life, meta } = s;
  const id = meta?.id;
  if (kind !== 'well' && kind !== 'collapse' && kind !== 'drive' && kind !== 'crack') return false;
  if (
    id &&
    id !== 'black-hole' &&
    id !== 'weapon-gravity' &&
    id !== 'wrecking-ball' &&
    id !== 'weapon-driver' &&
    id !== 'weapon-quake' &&
    id !== 'stampede'
  ) {
    return false;
  }

  const q = ctx.batch;
  const pool = ctx.meshPool;
  const fade = 1 - t * t;
  const spread = ctx.calm ? 0.5 + 0.5 * t : easeOut(t);
  const turn = ctx.calm ? 0.16 : 1;
  const len = Math.hypot(u - x, v - z);
  const angle = len > 0.01 ? Math.atan2(v - z, u - x) : 0;
  const dx = Math.cos(angle),
    dz = Math.sin(angle);
  const sx = -dz,
    sz = dx;
  const hdr = ctx.low ? 1.25 : 2.3;

  // --- Black Hole & Weapon Gravity (Pull & Collapse) ---
  if (kind === 'well' || kind === 'collapse') {
    const black = id === 'black-hole' || (!id && r > 4.6);
    const release = kind === 'collapse';
    const reach = Math.max(2.6, r || (black ? 5.375 : 4.22));
    const open = clamp01(age / 0.075);
    const close = clamp01((life - age) / 0.11);
    const spin = turn * (age * 1.65 + t ** 3 * 0.42);
    const secondPull = black && !release && age >= 0.39 && age <= 0.46;

    if (!release) {
      q.deck(Cut.Infall, x, z, reach, ORD_STEEL, (0.58 + 0.42 * open) * close, spin, hdr * 0.9);
      if (black) q.deck(Cut.Glyph, x, z, reach * 0.96, ORD_BRONZE, 0.34 * close, -spin * 0.4, hdr * 0.8);
      const lensSize = reach * (black ? 0.84 : 0.62) * (ctx.calm ? 0.94 : (0.45 + 0.55 * open) * (0.18 + 0.82 * close));
      q.card(Cut.Lens, x, reach * 0.22, z, lensSize, lensSize * 0.5, ORD_AMBER, 0.98 * close, 0.22, spin, hdr * 1.15);

      const n = ctx.low || ctx.calm ? (black ? 6 : 4) : black ? 18 : 10;
      for (let i = 0; i < n; i++) {
        const k = (i * 0.394 + i * i * 0.031) % 1;
        const travel = (age * (black ? 1.85 : 2.55) * turn + k) % 1;
        const a = i * (TAU / n) - (black ? travel * 2.2 : 0);
        const d = reach * (1 - 0.78 * travel ** 1.4);
        const ta = a + (black ? 0.18 : 0.04) * turn;
        const h = 0.12 + travel * (black ? 0.52 : 0.35);
        q.line(
          x + Math.cos(ta) * d * 1.15,
          h,
          z + Math.sin(ta) * d * 1.15,
          x + Math.cos(a) * d,
          h,
          z + Math.sin(a) * d,
          i % 3 === 0 ? 0.068 : 0.04,
          i % 3 === 0 ? ORD_AMBER : ORD_STEEL,
          Math.sin(travel * Math.PI) * close,
          0,
          Cut.Strand,
          hdr * 1.05,
        );
      }
      if (pool) {
        // Wide razor-sleek concave lensing collar framing GravityWellShader cleanly (zero thick ring occlusion!)
        pool.pushImmediate({
          kind: 'vfx_shock_torus',
          x,
          y: reach * 0.14,
          z,
          scale: black ? [2.15, 0.28, 2.15] : [1.35, 0.24, 1.35],
          rotX: 0.28,
          rotZ: 0.18 + spin * 0.35,
          color: black ? ORD_SHELL_STEEL_HEX : ORD_BRONZE_HEX,
          rimColor: ORD_AMBER_HEX,
          mode: ShellMode.Ordnance,
          cover: 0.36,
          fresnel: 1.95,
          hdr: black ? 1.9 : 1.85,
        });
        if (!black) {
          pool.pushImmediate({
            kind: 'vfx_molten_core',
            x,
            y: reach * 0.18,
            z,
            scale: 0.36,
            color: ORD_HORIZON_HEX,
            rimColor: ORD_STEEL_HEX,
            roughness: 0.28,
            metallic: 0.86,
            subsurface: 0,
            emissiveCore: 0.85,
            fresnel: 2.8,
            rimStrength: 0.8,
            hdr: 1.95,
          });
        }
      }
      if (ctx.spawn3D || secondPull) {
        ctx.feedback.shock(x, z, reach, black ? -0.85 : -0.62, black ? 0.42 : 0.36);
        if (ctx.spawn3D) {
          ctx.feedback.shock(x, z, reach * 0.8, -0.55, black ? 0.8 : 0.38, true);
          ctx.feedback.flash(x, 0.9, z, ORD_LIGHT_HEX, black ? 12 : 8, reach, black ? 0.4 : 0.28, black ? 3 : 2);
          if (black && pool && !ctx.low) {
            for (let i = 0; i < 10; i++) {
              const a = i * (TAU / 10);
              const d = reach * 0.88;
              pool.spawn({
                kind: 'vfx_slag_chunk',
                x: x + Math.cos(a) * d,
                y: 0.42 + (i % 3) * 0.24,
                z: z + Math.sin(a) * d,
                vx: -Math.cos(a) * d * 1.15 - Math.sin(a) * 1.8,
                vz: -Math.sin(a) * d * 1.15 + Math.cos(a) * 1.8,
                vy: 0.1,
                gravity: 0,
                scale: [0.26, 0.2, 0.34],
                endScale: 0.3,
                spinX: 6,
                spinY: 6,
                life: 0.72,
                color: ORD_IRON_HEX,
                rimColor: ORD_BRONZE_HEX,
                roughness: 0.44,
                metallic: 0.82,
                subsurface: 0,
                emissiveCore: 0.9,
                hdr: 1.95,
                curve: 'implode',
              });
            }
          }
        }
      }
      return true;
    }

    // Collapse detonation!
    const flash = (ctx.calm ? 0.4 : 1) * Math.max(0, 1 - age / 0.18) ** 2;
    q.deck(Cut.Shock, x, z, reach * (0.18 + 0.9 * spread), ORD_STEEL, fade * 0.85, t * 2 * turn, hdr * 1.1);
    q.deck(Cut.Shock, x, z, reach * (0.14 + 0.8 * spread), ORD_AMBER, fade * 0.88, t * 2.5 * turn, hdr * 1.2);
    q.card(Cut.Glow, x, reach * 0.18, z, reach * (black ? 0.28 : 0.24), reach * (black ? 0.28 : 0.24), ORD_CORE, flash * 0.9, 0, 0, Math.min(2.15, hdr * 1.25));
    q.card(Cut.Glow, x, reach * 0.18, z, reach * 0.95, reach * 0.09, ORD_CORE, flash, 0.24, 0, hdr * 1.35);
    drawSparkFan(q, x, 0.58, z, 0, Math.PI, ctx.low ? 6 : black ? 16 : 10, 0.8, reach * 1.05, spread, fade, hdr * 1.15, x + z);
    if (ctx.spawn3D) {
      ctx.feedback.flash(x, 1.0, z, black ? ORD_CORE_HEX : ORD_LIGHT_HEX, black ? 26 : 16, black ? 7.2 : 5.2, black ? 0.28 : 0.2, black ? 3 : 2);
      ctx.feedback.shock(x, z, black ? 5.6 : reach, black ? 0.92 : 0.58, black ? 0.38 : 0.28);
      if (pool) {
        pool.spawn({
          kind: 'vfx_shock_torus',
          x,
          y: 0.18,
          z,
          scale: [0.5, 0.2, 0.5],
          endScale: reach,
          life: black ? 0.38 : 0.26,
          color: black ? ORD_SHELL_STEEL_HEX : ORD_BRONZE_HEX,
          rimColor: ORD_AMBER_HEX,
          mode: ShellMode.Ordnance,
          cover: 0.56,
          fresnel: 1.9,
          hdr: black ? 2.15 : 2.0,
          curve: 'burst',
        });
        if (black && !ctx.low) {
          pool.spawn({
            kind: 'vfx_shock_torus',
            x,
            y: 0.36,
            z,
            scale: [0.38, 0.2, 0.38],
            endScale: reach * 0.88,
            life: 0.42,
            color: ORD_BRONZE_HEX,
            rimColor: ORD_AMBER_HEX,
            mode: ShellMode.Ordnance,
            cover: 0.52,
            fresnel: 1.9,
            hdr: 2.05,
            curve: 'burst',
          });
          pool.spawn({
            kind: 'vfx_blast_dome',
            x,
            y: 0.12,
            z,
            scale: [0.75, 0.6, 0.75],
            endScale: reach * 0.75,
            life: 0.28,
            color: ORD_SHELL_STEEL_HEX,
            rimColor: ORD_AMBER_HEX,
            mode: ShellMode.Ordnance,
            cover: 0.42,
            fresnel: 2.65,
            hdr: 2.05,
            curve: 'snap',
          });
        }
      }
      spawnMetalShards(ctx, x, 0.58, z, 0, Math.PI, black ? 12 : 6, 4.2, 9.2, x * 2 + z, 0.52);
    }
    return true;
  }

  // --- Weapon Quake: 3-step cascading tectonic fissures + upheaved 3D deck plates ---
  if (kind === 'crack') {
    const step = Math.max(1, Math.min(3, meta?.stacks ?? 1));
    const gain = 0.88 + step * 0.12;
    const reach = (r || 2.375) * gain;
    q.deck(Cut.Fault, x, z, reach, ORD_AMBER, fade * 0.92, t * 0.3, hdr * 1.15);
    q.deck(Cut.Glyph, x, z, reach * 0.76, ORD_BRONZE, fade * 0.72, step * 0.6, hdr);
    q.deck(Cut.Shock, x, z, reach * spread, ORD_STEEL, fade * 0.88, t, hdr * 1.1);
    q.deck(Cut.Shock, x, z, reach * 0.8 * Math.min(1, spread * 1.18), ORD_CORE, fade * 0.92, t, hdr * 1.3);
    q.card(Cut.Glow, x, 0.62, z, 0.56 * gain * (1 - t * 0.35), 0.56 * gain * (1 - t * 0.35), ORD_CORE, fade * 0.86, 0, 0, Math.min(2.0, hdr * 1.1));
    drawSparkFan(q, x, 0.32, z, step, Math.PI, ctx.low ? 4 : 8, 0.6, reach * 0.9, spread, fade, hdr * 1.15, x + z + step);
    if (ctx.spawn3D) {
      ctx.feedback.flash(x, 0.75, z, ORD_LIGHT_HEX, 14 * gain, 4.6, 0.18, 2);
      ctx.feedback.shock(x, z, 2.5 * gain, 0.54 * gain, 0.28);
      if (pool) {
        pool.spawn({
          kind: 'vfx_shock_torus',
          x,
          y: 0.2,
          z,
          scale: [0.45, 0.9, 0.45],
          endScale: reach,
          life: 0.3,
          color: ORD_SHELL_STEEL_HEX,
          rimColor: ORD_AMBER_HEX,
          mode: ShellMode.Ordnance,
          cover: 0.58,
          fresnel: 1.9,
          hdr: 1.95,
          curve: 'burst',
        });
      }
      spawnMetalShards(ctx, x, 0.18, z, step * 0.8, Math.PI, 4 + step, 2.8, 5.6, x + z + step * 7, 0.46, ORD_AMBER_HEX, 2.8, 5.6, 0.32);
    }
    return true;
  }

  // --- Drive: Wrecking Ball smash / Weapon Driver Mach lance / Stampede T3 & T5 ---
  if (id === 'wrecking-ball') {
    q.card(Cut.Glow, u, 0.78, v, 0.54 * (1 - t * 0.35), 0.54 * (1 - t * 0.35), ORD_CORE, fade * 0.88, 0, 0, Math.min(2.05, hdr * 1.15));
    q.deckRotated(Cut.Chevron, u + dx * 0.35, v + dz * 0.35, 1.45, 1.38, angle, ORD_AMBER, fade * 0.94, t, hdr * 1.25);
    drawSparkFan(q, u, 0.72, v, angle, 0.88, ctx.low ? 3 : 6, 0.7, 1.9, spread, fade, hdr * 1.2, u + v);
    if (ctx.spawn3D) {
      if (ctx.cel) spawnOrdnanceCelBurst(ctx.cel, u, v, 2.2, u + v, 2, 0.92);
      ctx.feedback.flash(u, 0.85, v, ORD_CORE_HEX, 16, 4.4, 0.16, 3);
      ctx.feedback.shock(u, v, 2.4, 0.58, 0.24);
      if (pool && !ctx.low) {
        pool.spawn({
          kind: 'vfx_shock_wedge',
          x: u,
          y: 0.68,
          z: v,
          vx: dx * 3.8,
          vz: dz * 3.8,
          scale: [0.9, 0.72, 1.05],
          endScale: 1.85,
          rotY: yawForHeading(angle),
          life: 0.22,
          color: ORD_SHELL_STEEL_HEX,
          rimColor: ORD_AMBER_HEX,
          mode: ShellMode.Ordnance,
          cover: 0.62,
          fresnel: 1.85,
          hdr: 2.05,
          curve: 'snap',
        });
      }
      spawnMetalShards(ctx, u, 0.68, v, angle, 0.95, 6, 3.2, 6.8, u * 3 + v, 0.38);
    }
    return true;
  }

  if (id === 'stampede') {
    const t5 = (meta?.level ?? 3) >= 5;
    q.deck(Cut.Shock, u, v, (t5 ? 2.65 : 1.85) * spread, ORD_STEEL, fade * 0.82, t, hdr * 1.1);
    if (t5) {
      q.deck(Cut.Shock, u, v, 2.15 * Math.min(1, spread * 1.22), ORD_AMBER, fade * 0.88, t, hdr * 1.25);
    }
    q.deckRotated(Cut.Chevron, u + dx * 0.32, v + dz * 0.32, t5 ? 1.85 : 1.35, t5 ? 1.65 : 1.22, angle, ORD_CORE, fade * 0.9, t, hdr * 1.25);
    q.card(Cut.Glow, u, 0.84, v, (t5 ? 0.68 : 0.48) * (1 - t * 0.35), (t5 ? 0.68 : 0.48) * (1 - t * 0.35), ORD_CORE, fade * 0.88, 0, 0, Math.min(2.1, hdr * 1.15));
    if (ctx.spawn3D) {
      if (ctx.cel) spawnOrdnanceCelBurst(ctx.cel, u, v, t5 ? 2.8 : 2.1, u * 2 + v, t5 ? 3 : 2, t5 ? 1.05 : 0.88);
      ctx.feedback.flash(u, 0.88, v, t5 ? ORD_CORE_HEX : ORD_LIGHT_HEX, t5 ? 24 : 14, t5 ? 6.0 : 4.2, t5 ? 0.24 : 0.18, t5 ? 4 : 3);
      ctx.feedback.shock(u, v, t5 ? 3.4 : 2.2, t5 ? 0.82 : 0.52, t5 ? 0.32 : 0.24);
      if (pool) {
        pool.spawn({
          kind: 'vfx_shock_torus',
          x: u,
          y: 0.4,
          z: v,
          scale: t5 ? [0.44, 0.95, 0.44] : [0.36, 0.85, 0.36],
          endScale: t5 ? 2.65 : 1.75,
          life: t5 ? 0.3 : 0.24,
          color: ORD_SHELL_STEEL_HEX,
          rimColor: ORD_AMBER_HEX,
          mode: ShellMode.Ordnance,
          cover: 0.6,
          fresnel: 1.9,
          hdr: t5 ? 2.1 : 1.95,
          curve: 'burst',
        });
        if (t5 && !ctx.low) {
          pool.spawn({
            kind: 'vfx_shock_torus',
            x: u,
            y: 0.65,
            z: v,
            scale: [0.36, 0.9, 0.36],
            endScale: 2.1,
            life: 0.34,
            color: ORD_BRONZE_HEX,
            rimColor: ORD_AMBER_HEX,
            mode: ShellMode.Ordnance,
            cover: 0.56,
            fresnel: 1.9,
            hdr: 2.0,
            curve: 'burst',
          });
          pool.spawn({
            kind: 'vfx_shock_wedge',
            x: u,
            y: 0.72,
            z: v,
            vx: dx * 4.2,
            vz: dz * 4.2,
            scale: [1.0, 0.72, 1.15],
            endScale: 1.9,
            rotY: yawForHeading(angle),
            life: 0.24,
            color: ORD_SHELL_STEEL_HEX,
            rimColor: ORD_AMBER_HEX,
            mode: ShellMode.Ordnance,
            cover: 0.62,
            fresnel: 1.85,
            hdr: 2.05,
            curve: 'snap',
          });
        }
      }
      spawnMetalShards(ctx, u, 0.68, v, angle, 1.1, t5 ? 10 : 4, 3.6, 8.2, u + v * 3, 0.44);
    }
    return true;
  }

  // Weapon Driver piercing supersonic lance + 3 upright Mach-collar shock tori
  q.line(x, 0.72, z, u, 0.72, v, 0.14, ORD_CORE, fade, 0, Cut.Beam, hdr * 1.45);
  for (const side of [-1, 1] as const) {
    const off = side * 0.28;
    q.line(x + sx * off, 0.7, z + sz * off, u + sx * off * 0.7, 0.7, v + sz * off * 0.7, 0.056, ORD_STEEL, fade * 0.85, 0, Cut.Strand, hdr * 1.05);
  }
  q.card(Cut.Glow, x, 0.74, z, 0.48 * (1 - t * 0.35), 0.48 * (1 - t * 0.35), ORD_CORE, fade * 0.88, 0, 0, Math.min(2.0, hdr * 1.15));
  q.deckRotated(Cut.Chevron, x + dx * 0.3, z + dz * 0.3, 1.25, 1.15, angle, ORD_AMBER, fade * 0.92, t, hdr * 1.2);
  q.card(Cut.Glow, u, 0.74, v, 0.42 * (1 - t * 0.3), 0.42 * (1 - t * 0.3), ORD_CORE, fade * 0.86, 0, 0, Math.min(1.95, hdr * 1.1));
  if (ctx.spawn3D) {
    ctx.feedback.flash(x, 0.85, z, ORD_LIGHT_HEX, 12, 3.8, 0.15, 2);
    ctx.feedback.shock(x, z, 2.0, 0.42, 0.22);
    if (pool) {
      const rings = ctx.low ? 2 : 3;
      const fracs = ctx.low ? [0.32, 0.72] : [0.25, 0.55, 0.85];
      for (let i = 0; i < rings; i++) {
        const f = fracs[i];
        pool.spawn({
          kind: 'vfx_shock_torus',
          x: x + (u - x) * f,
          y: 0.72,
          z: z + (v - z) * f,
          scale: [0.28, 1.0, 0.28],
          endScale: 1.35,
          rotX: 0,
          rotY: -angle,
          rotZ: -Math.PI * 0.5,
          life: 0.24 + i * 0.03,
          color: ORD_SHELL_STEEL_HEX,
          rimColor: ORD_AMBER_HEX,
          mode: ShellMode.Ordnance,
          cover: 0.58,
          fresnel: 1.9,
          hdr: 2.05,
          curve: 'burst',
        });
      }
      if (!ctx.low) {
        pool.spawn({
          kind: 'vfx_shock_wedge',
          x: x + dx * 0.2,
          y: 0.72,
          z: z + dz * 0.2,
          scale: [0.62, 0.48, 0.95],
          endScale: 1.3,
          rotY: yawForHeading(angle),
          life: 0.18,
          color: ORD_SHELL_STEEL_HEX,
          rimColor: ORD_AMBER_HEX,
          mode: ShellMode.Ordnance,
          cover: 0.6,
          fresnel: 1.85,
          hdr: 2.0,
          curve: 'snap',
        });
      }
    }
  }
  return true;
}

/** Silence unused import check for UNIT (available for callers needing sim->m conversion). */
export const ORD_UNIT = UNIT;
