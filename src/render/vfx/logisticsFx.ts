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
import type { BoonMeshPool } from './BoonMeshPool';

const TAU = Math.PI * 2;
const clamp01 = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t);
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const yawForHeading = (angle: number) => Math.PI * 0.5 - angle;

// ============================================================================
// Canonical Milestone 6 Palette (Lookdev · Logistics / Stations / Specializations)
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
const LOG_MINT_HEX = BOON_PALETTE.logistics.primary;
const LOG_CORE_HEX = 0xe8fbff;
const LOG_EDGE_HEX = 0x168e82;
const LOG_LIGHT_HEX = BOON_PALETTE.logistics.light;
const ROSE_HEX = VITALITY_ROSE;
const ROSE_LIGHT_HEX = 0xff6e96;
const TUNG_GOLD_HEX = BOON_PALETTE.breacher.primary;
const TUNG_CORE_HEX = 0xfff7db;
const CRYO_CYAN_HEX = BOON_PALETTE.cryo.primary;
const CRYO_LIGHT_HEX = BOON_PALETTE.cryo.light;
const PYRO_SOLAR_HEX = BOON_PALETTE.pyro.primary;
const PYRO_CORE_HEX = 0xfff9ce;
const PYRO_LIGHT_HEX = BOON_PALETTE.pyro.light;
const ARC_VIOLET_HEX = BOON_PALETTE.arc.primary;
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

function drawPlusGlyph(
  q: BoonBatch, x: number, y: number, z: number, size: number, color: T.Color, alpha: number, hdr: number,
): void {
  const half = size * 0.5;
  const thick = size * 0.16;
  q.line(x - half, y, z, x + half, y, z, thick, color, alpha, 0, Cut.Beam, hdr);
  q.line(x, y - half, z, x, y + half, z, thick, color, alpha, 0, Cut.Beam, hdr);
}

function spawnShards(
  ctx: LogisticsDrawContext,
  x: number, y: number, z: number,
  count: number, speed: number, color: number, rimColor: number,
  gravity = -12, scale = 0.16, life = 0.3, axis?: number, spread = Math.PI,
): void {
  const pool = ctx.meshPool;
  if (!pool || !ctx.spawn3D || ctx.low || ctx.calm || count <= 0) return;
  for (let i = 0; i < count; i++) {
    const a = axis !== undefined
      ? axis + (count > 1 ? (i / (count - 1) - 0.5) * 2 * spread : 0)
      : (i * TAU) / count + 0.3;
    const spd = speed * (0.75 + 0.4 * noise(x + z, i));
    pool.spawn({
      kind: 'shard',
      x, y, z,
      vx: Math.cos(a) * spd,
      vy: 1.8 + 2.2 * noise(x * 1.7 + z, i),
      vz: Math.sin(a) * spd,
      gravity,
      scale: [scale, scale * 0.45, scale * 1.6],
      endScale: 0.3,
      rotY: yawForHeading(a),
      spinX: 6, spinY: 4,
      life,
      color,
      rimColor,
      cover: 0.8,
      hdr: 2.5,
      curve: 'burst',
    });
  }
}

function drawBrokenMintArc(
  q: BoonBatch, x: number, z: number, r: number, alpha: number, time: number, calm: boolean, hdr: number, ticks = 8,
): void {
  const spin = calm ? 0 : time * 0.25;
  q.deck(Cut.Glyph, x, z, r, LOG_MINT, alpha * 0.52, spin, hdr * 0.85);
  // Sparse calibrated cardinal ticks matching lookdev-synergy-escalation.png
  const seg = Math.max(4, Math.min(ticks, 12));
  for (let i = 0; i < seg; i++) {
    const a = spin + (i * TAU) / seg;
    const len = r * (i % 2 === 0 ? 0.14 : 0.08);
    const c = Math.cos(a), s = Math.sin(a);
    q.line(x + c * (r - len), 0.058, z + s * (r - len), x + c * (r + 0.03), 0.058, z + s * (r + 0.03), 0.026, LOG_CORE, alpha * 0.72, 0, Cut.Strand, hdr);
  }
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
    const hexCol = isHeal ? ROSE_HEX : LOG_MINT_HEX;
    const lightHex = isHeal ? ROSE_LIGHT_HEX : LOG_LIGHT_HEX;
    if (form === 'b') {
      // Field Salvage collection burst (no floating shoulder pauldrons!)
      const r = (1.6 - 1.35 * grow) * esc.scale;
      q.deck(Cut.Corona, x, z, Math.max(0.22, r), bodyCol, fade * 0.9, t * 2, 2.3 * hdr);
      q.card(Cut.Starburst, x, 0.82, z, 0.88 * esc.scale, 0.88 * esc.scale, coreCol, fade, seed + t * 0.7, t, 2.6 * hdr);
      if (isHeal) drawPlusGlyph(q, x, 1.05, z, 0.42 * (0.8 + 0.3 * snap), ROSE_CORE, fade, 2.6 * hdr);
      if (ctx.spawn3D && pool) {
        pool.spawn({ kind: 'ring', x, y: 0.4, z, scale: 0.4, endScale: 3.2, life: 0.28, color: hexCol, rimColor: LOG_CORE_HEX, hdr: 2.3 * hdr, cover: 0.28, curve: 'snap' });
        spawnShards(ctx, x, 0.45, z, Math.round(3 * esc.density), 2.8, hexCol, LOG_CORE_HEX, -9, 0.14, 0.28);
        ctx.feedback.flash(x, 0.85, z, lightHex, 10 * esc.light, 3.6, 0.2, 2);
      }
    } else {
      // Form A: Breach Entry siphon ribbon from killed foe -> marine + repair seal
      if (linked && span > 0.1) {
        q.line(x, 0.82, z, u, 0.92, v, 0.16 * esc.scale, bodyCol, fade * 0.95, ctx.time * 4, Cut.Beam, 2.4 * hdr);
        q.line(x, 0.82, z, u, 0.92, v, 0.06, coreCol, fade, 0, Cut.Strand, 2.6 * hdr);
      }
      const mx = linked ? u : x, mz = linked ? v : z;
      q.deck(Cut.Glyph, mx, mz, 0.95 * esc.scale, bodyCol, fade * 0.78, t * 0.6, 1.8 * hdr);
      q.card(Cut.Starburst, mx, 0.92, mz, 0.58 * esc.scale, 0.58 * esc.scale, coreCol, fade, seed, t, 2.4 * hdr);
      if (isHeal) drawPlusGlyph(q, mx, 1.18, mz, 0.36, ROSE_CORE, fade, 2.5 * hdr);
      if (ctx.spawn3D && pool) {
        pool.spawn({ kind: 'ring', x: mx, y: 0.72, z: mz, scale: 1.15, endScale: 0.48, life: 0.3, color: hexCol, rimColor: isHeal ? 0xfff0f5 : LOG_CORE_HEX, hdr: 2.2 * hdr, cover: 0.25, curve: 'snap' });
        ctx.feedback.flash(mx, 0.9, mz, lightHex, 9 * esc.light, 3.2, 0.18, 2);
      }
    }
    return true;
  }

  if (id === 'phase-drain') {
    const gained = !!healthRestore;
    const primary = gained ? ROSE : LOG_MINT;
    const hex = gained ? ROSE_HEX : LOG_MINT_HEX;
    const light = gained ? ROSE_LIGHT_HEX : LOG_LIGHT_HEX;
    const mx = linked ? u : x, mz = linked ? v : z;
    const pts = victims?.length ? victims : [{ x, z }];
    if (form === 'b') {
      // Return Tap: razor-hot return beam from shot victim -> marine
      q.line(x, 0.88, z, mx, 0.92, mz, 0.17 * esc.scale, primary, fade * 0.95, ctx.time * 5, Cut.Beam, 2.5 * hdr);
      q.line(x, 0.88, z, mx, 0.92, mz, 0.055, gained ? ROSE_CORE : LOG_CORE, fade, 0, Cut.Strand, 2.7 * hdr);
      q.deck(Cut.Glyph, x, z, 0.85 * esc.scale, LOG_MINT, fade * 0.82, t * 0.8, 1.7 * hdr);
      q.card(Cut.Starburst, x, 0.86, z, 0.78 * esc.scale, 0.78 * esc.scale, primary, fade, seed, t, 2.6 * hdr);
      if (ctx.spawn3D && pool) {
        pool.spawn({ kind: 'ring', x, y: 0.25, z, scale: 1.0, endScale: 0.45, life: 0.28, color: LOG_MINT_HEX, rimColor: hex, hdr: 2.3 * hdr, cover: 0.3, curve: 'snap' });
        spawnShards(ctx, x, 0.78, z, 2, 4.2, hex, LOG_CORE_HEX, 0, 0.12, 0.22, dir, 0.22);
        ctx.feedback.flash(x, 0.9, z, light, 9 * esc.light, 3.0, 0.18, 2);
      }
    } else {
      // Double Draw: dual braided phase tethers snapping simultaneously back to marine
      for (let i = 0; i < Math.min(3, pts.length); i++) {
        const pt = pts[i];
        if (Math.hypot(mx - pt.x, mz - pt.z) > 0.08) {
          q.line(pt.x, 0.82, pt.z, mx, 0.92, mz, 0.16 * esc.scale, LOG_MINT, fade * 0.9, ctx.time * 4 + i, Cut.Beam, 2.3 * hdr);
          q.line(pt.x, 0.82, pt.z, mx, 0.92, mz, 0.065, gained ? ROSE_CORE : LOG_CORE, fade, 0, Cut.Strand, 2.7 * hdr);
        }
        q.deck(Cut.Glyph, pt.x, pt.z, 0.85 * esc.scale, LOG_EDGE, fade * 0.85, t * 0.7 + i * 0.5, 1.8 * hdr);
        if (ctx.spawn3D && pool) {
          pool.spawn({ kind: 'ring', x: pt.x, y: 0.22, z: pt.z, scale: 1.1, endScale: 0.45, life: 0.32, color: LOG_MINT_HEX, rimColor: hex, hdr: 2.1 * hdr, cover: 0.3, curve: 'snap' });
        }
      }
      q.card(Cut.Starburst, mx, 0.96, mz, 0.74 * esc.scale, 0.74 * esc.scale, LOG_CORE, fade, seed, t, 2.5 * hdr);
      if (ctx.spawn3D && pool) {
        pool.spawn({ kind: 'orb', x: mx, y: 0.95, z: mz, scale: 0.2, endScale: 0.1, life: 0.22, color: hex, rimColor: LOG_CORE_HEX, hdr: 2.4 * hdr, cover: 0.5, curve: 'snap' });
        ctx.feedback.flash(mx, 0.9, mz, light, 11 * esc.light, 3.5, 0.2, 2);
      }
    }
    return true;
  }

  if (id === 'adrenaline-surge') {
    if (form === 'b') {
      // Quickstep: twin flanking speed-wing chevrons
      q.deck(Cut.Corona, x, z, (0.55 + 0.9 * grow) * esc.scale, LOG_MINT, fade * 0.85, t * 2.2, 2.2 * hdr);
      for (const side of [-1, 1]) {
        const a = dir + side * Math.PI * 0.5;
        q.card(Cut.Chevron, x + Math.cos(a) * (0.5 + 0.4 * grow), 0.85, z + Math.sin(a) * (0.5 + 0.4 * grow), 0.62, 0.48, side < 0 ? LOG_MINT : LOG_CORE, fade, -a, t, 2.5 * hdr);
      }
      if (ctx.spawn3D && pool) {
        for (const side of [-1, 1]) {
          const a = dir + side * Math.PI * 0.5;
          pool.spawn({ kind: 'cone', x: x + Math.cos(a) * 0.4, y: 0.75, z: z + Math.sin(a) * 0.4, scale: [0.3, 0.2, 0.55], endScale: 1.4, rotY: yawForHeading(a), life: 0.22, color: LOG_MINT_HEX, rimColor: LOG_CORE_HEX, hdr: 2.2 * hdr, cover: 0.2, curve: 'snap' });
        }
        ctx.feedback.flash(x, 0.85, z, LOG_LIGHT_HEX, 9 * esc.light, 3.0, 0.16, 2);
      }
    } else {
      // Riposte: diagonal razor crescent slash glint at struck attacker + outward ring at marine
      const tx = linked ? u : x, tz = linked ? v : z;
      q.card(Cut.Crescent, tx, 0.95, tz, 1.25 * esc.scale, 1.25 * esc.scale, LOG_CORE, fade, dir + 0.65, t, 2.8 * hdr);
      q.card(Cut.Starburst, tx, 0.95, tz, 0.8 * esc.scale, 0.8 * esc.scale, LOG_MINT, fade, seed, t, 2.6 * hdr);
      q.deck(Cut.Chevron, x, z, 0.95 * esc.scale, LOG_MINT, fade * 0.75, t, 2.0 * hdr);
      if (ctx.spawn3D && pool) {
        pool.spawn({ kind: 'ring', x, y: 0.65, z, scale: 0.5, endScale: 2.7, life: 0.24, color: LOG_MINT_HEX, rimColor: LOG_CORE_HEX, hdr: 2.4 * hdr, cover: 0.24, curve: 'snap' });
        pool.spawn({ kind: 'cone', x: tx, y: 0.88, z: tz, scale: [0.45, 0.22, 0.9], endScale: 1.35, rotY: yawForHeading(dir), life: 0.2, color: LOG_CORE_HEX, rimColor: LOG_MINT_HEX, hdr: 2.6 * hdr, cover: 0.22, curve: 'snap' });
        ctx.feedback.flash(tx, 0.9, tz, LOG_LIGHT_HEX, 11 * esc.light, 3.5, 0.18, 2);
        ctx.feedback.shock(tx, tz, 1.4, 0.35, 0.18);
      }
    }
    return true;
  }

  if (id === 'shock-absorber') {
    if (form === 'b') {
      // Shock Carrier impact detonation: radial hexagonal armor blast
      const r = Math.max(2.6, radius || 3.44) * esc.scale;
      q.deck(Cut.Glyph, x, z, r * (0.4 + 0.6 * grow), LOG_MINT, fade * 0.9, t * 1.1, 2.1 * hdr);
      q.deck(Cut.Corona, x, z, r * grow, CRYO_CYAN, fade * 0.85, t * 2.2, 2.2 * hdr);
      q.card(Cut.Starburst, x, 0.85, z, 1.05 * esc.scale, 1.05 * esc.scale, LOG_CORE, fade, seed, t, 2.7 * hdr);
      if (ctx.spawn3D && pool) {
        pool.spawn({ kind: 'ring', x, y: 0.35, z, scale: 0.5, endScale: r * 1.9, life: 0.28, color: LOG_MINT_HEX, rimColor: CRYO_CYAN_HEX, hdr: 2.4 * hdr, cover: 0.28, curve: 'snap' });
        const shards = low ? 2 : 5;
        for (let i = 0; i < shards; i++) {
          const a = seed + (i * TAU) / shards;
          pool.spawn({ kind: 'crystal', x: x + Math.cos(a) * r * 0.42, y: 0, z: z + Math.sin(a) * r * 0.42, scale: [0.18, 0.55, 0.18], endScale: 1.15, rotY: -a, life: 0.36, color: CRYO_CYAN_HEX, rimColor: LOG_MINT_HEX, hdr: 2.4 * hdr, cover: 0.78, curve: 'snap' });
        }
        ctx.feedback.flash(x, 0.9, z, CRYO_LIGHT_HEX, 13 * esc.light, 4.5, 0.22, 2);
        ctx.feedback.shock(x, z, r, 0.5, 0.26);
      }
    } else {
      // Form A: Front Vent forward directional freeze+push cone (always visible even into open space!)
      const r = Math.max(3.4, radius || 5.47) * esc.scale;
      const fx = Math.cos(angle), fz = Math.sin(angle);
      const mid = r * (0.3 + 0.48 * grow);
      q.deckRotated(Cut.Chevron, x + fx * mid, z + fz * mid, r * 0.58, r * 0.65, -angle, LOG_MINT, fade * 0.9, t, 2.3 * hdr);
      q.deckRotated(Cut.Crescent, x + fx * (mid * 1.15), z + fz * (mid * 1.15), r * 0.72, r * 0.78, -angle, CRYO_CYAN, fade * 0.85, t * 0.8, 2.4 * hdr);
      q.card(Cut.Chevron, x + fx * 1.4, 0.82, z + fz * 1.4, 1.1, 0.7, LOG_CORE, fade, -angle, t, 2.7 * hdr);
      if (ctx.spawn3D && pool) {
        pool.spawn({ kind: 'cone', x: x + fx * 0.8, y: 0.68, z: z + fz * 0.8, scale: [0.9, 0.68, 1.7], endScale: 1.75, rotY: yawForHeading(angle), life: 0.26, color: LOG_MINT_HEX, rimColor: CRYO_CYAN_HEX, hdr: 1.95 * hdr, cover: 0.17, curve: 'snap' });
        spawnShards(ctx, x + fx * 0.9, 0.65, z + fz * 0.9, low ? 0 : 4, 5.2, CRYO_CYAN_HEX, LOG_MINT_HEX, -8, 0.16, 0.3, angle, 0.85);
        ctx.feedback.flash(x + fx * 1.5, 0.9, z + fz * 1.5, LOG_LIGHT_HEX, 10 * esc.light, 4.0, 0.2, 2);
        ctx.feedback.shock(x + fx * 1.5, z + fz * 1.5, 3.2, 0.42, 0.24);
      }
    }
    return true;
  }

  if (id === 'piercing-rounds') {
    if (form === 'b') {
      // Cross Bore: unmistakable perpendicular holographic X-bore flash
      const a1 = angle + Math.PI * 0.25, a2 = angle - Math.PI * 0.25;
      const len = 0.95 * esc.scale;
      for (const a of [a1, a2]) {
        const c = Math.cos(a), s = Math.sin(a);
        q.line(x - c * len, 0.9, z - s * len, x + c * len, 0.9, z + s * len, 0.15, LOG_CORE, fade, 0, Cut.Beam, 2.9 * hdr);
        q.card(Cut.Crescent, x, 0.9, z, 1.15 * esc.scale, 1.15 * esc.scale, LOG_MINT, fade * 0.88, -a, t, 2.4 * hdr);
      }
      q.card(Cut.Starburst, x, 0.92, z, 0.88 * esc.scale, 0.88 * esc.scale, LOG_CORE, fade, seed, t, 3.0 * hdr);
      if (ctx.spawn3D && pool) {
        for (let i = 0; i < (low ? 0 : 4); i++) {
          const a = angle + Math.PI * 0.25 + (i * Math.PI) * 0.5;
          pool.spawn({ kind: 'shard', x, y: 0.88, z, vx: Math.cos(a) * 4.8, vy: 1.4, vz: Math.sin(a) * 4.8, gravity: -6, scale: 0.16, endScale: 0.25, rotY: yawForHeading(a), life: 0.24, color: LOG_CORE_HEX, rimColor: LOG_MINT_HEX, hdr: 2.7 * hdr, cover: 0.75, curve: 'snap' });
        }
        ctx.feedback.flash(x, 0.9, z, LOG_LIGHT_HEX, 12 * esc.light, 3.4, 0.18, 2);
        ctx.feedback.shock(x, z, 1.8, 0.38, 0.18);
      }
    } else {
      // Carry Through: forward mint-white exit-wound streak from front corpse -> rear target
      if (linked && span > 0.08) {
        q.line(x, 0.88, z, u, 0.88, v, 0.16 * esc.scale, LOG_MINT, fade, ctx.time * 4, Cut.Beam, 2.7 * hdr);
        q.line(x, 0.88, z, u, 0.88, v, 0.06, LOG_CORE, fade, 0, Cut.Strand, 2.9 * hdr);
      }
      q.card(Cut.Chevron, x, 0.86, z, 0.65 * esc.scale, 0.5 * esc.scale, LOG_MINT, fade, -dir, t, 2.4 * hdr);
      const rx = linked ? u : x, rz = linked ? v : z;
      q.card(Cut.Starburst, rx, 0.88, rz, 0.8 * esc.scale, 0.8 * esc.scale, LOG_CORE, fade, seed, t, 2.7 * hdr);
      if (ctx.spawn3D && pool) {
        spawnShards(ctx, rx, 0.85, rz, low ? 0 : 3, 5.2, LOG_CORE_HEX, LOG_MINT_HEX, -5, 0.14, 0.22, dir, 0.35);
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
      q.card(Cut.Chevron, x + bx * off, 0.84, z + bz * off, 0.62 + i * 0.2, 0.45 + i * 0.15, i === 0 ? LOG_CORE : LOG_MINT, fade * (1 - i * 0.22), -angle, t, 2.4 * hdr);
    }
    for (const side of [-1, 1]) {
      const sx = -bz * side * 0.24, sz = bx * side * 0.24;
      q.line(x + sx, 0.88, z + sz, x + sx + bx * 1.15, 0.82, z + sz + bz * 1.15, 0.06, LOG_MINT, fade, 0, Cut.Beam, 2.3 * hdr);
    }
    if (ctx.spawn3D && pool && !low) {
      for (const side of [-1, 1]) {
        const sx = -bz * side * 0.24, sz = bx * side * 0.24;
        pool.spawn({ kind: 'cone', x: x + sx, y: 0.85, z: z + sz, scale: [0.22, 0.22, 0.55], endScale: 1.5, rotY: yawForHeading(back), life: 0.2, color: LOG_MINT_HEX, rimColor: LOG_CORE_HEX, hdr: 2.3 * hdr, cover: 0.18, curve: 'snap' });
      }
    }
    return true;
  }

  if (id === 'impact-thruster') {
    // Crash Landing: octagonal stamp + expanding shock crest (fixed for neutral evade!)
    const r = Math.max(3.0, radius || 4.22) * esc.scale;
    q.deck(Cut.Glyph, x, z, r, LOG_MINT, fade * 0.85, t * 0.6, 1.85 * hdr);
    q.deck(Cut.Corona, x, z, r * (0.18 + 0.82 * grow), LOG_MINT, fade * 0.88, t * 2.0, 1.95 * hdr);
    q.card(Cut.Starburst, x, 0.55, z, 1.1 * esc.scale, 1.1 * esc.scale, TUNG_CORE, fade, seed, t, 2.35 * hdr);
    if (ctx.spawn3D && pool) {
      pool.spawn({ kind: 'ring', x, y: 0.16, z, scale: [0.5, 0.14, 0.5], endScale: r * 1.5, life: 0.3, color: LOG_MINT_HEX, rimColor: TUNG_GOLD_HEX, hdr: 1.48 * hdr, cover: 0.22, curve: 'snap' });
      spawnShards(ctx, x, 0.22, z, low ? 0 : 7, 4.6, TUNG_GOLD_HEX, LOG_MINT_HEX, -16, 0.18, 0.36);
      ctx.feedback.flash(x, 0.8, z, LOG_LIGHT_HEX, 11 * esc.light, 4.8, 0.22, 2);
      ctx.feedback.shock(x, z, r, 0.48, 0.28);
    }
    return true;
  }

  if (id === 'blitz-reset') {
    // Rewind-chevron torso snap
    for (const side of [-1, 1]) {
      q.card(Cut.Crescent, x, 0.98, z, 0.96 * esc.scale, 0.96 * esc.scale, side > 0 ? LOG_CORE : LOG_MINT, fade, seed + side * (t * 4.5), t, 2.5 * hdr);
    }
    q.deck(Cut.Glyph, x, z, 1.1 * esc.scale, LOG_MINT, fade * 0.8, -t * 1.6, 1.9 * hdr);
    if (ctx.spawn3D && pool) {
      pool.spawn({ kind: 'ring', x, y: 0.85, z, scale: 1.05, endScale: 0.68, spinY: 9.0, life: 0.28, color: LOG_MINT_HEX, rimColor: LOG_CORE_HEX, hdr: 2.3 * hdr, cover: 0.22, curve: 'snap' });
      ctx.feedback.flash(x, 0.9, z, LOG_LIGHT_HEX, 9 * esc.light, 3.0, 0.16, 2);
    }
    return true;
  }

  if (id === 'gravity-anchor') {
    if (linked && span > 0.08) {
      // Enemy pull tether
      q.line(x, 0.72, z, u, 0.65, v, 0.12, LOG_MINT, fade * 0.92, ctx.time * 4, Cut.Beam, 2.3 * hdr);
      q.line(x, 0.72, z, u, 0.65, v, 0.045, ARC_VIOLET, fade * 0.85, 0, Cut.Strand, 2.5 * hdr);
      return true;
    }
    // Inward gravity implosion ring
    const r = Math.max(3.5, radius || 5.94) * esc.scale;
    const pull = Cadence.implode(t);
    q.deck(Cut.Corona, x, z, r * pull, LOG_MINT, fade * 0.88, -t * 2.5, 2.4 * hdr);
    q.deck(Cut.Reticle, x, z, r * (0.28 + 0.72 * pull), ARC_VIOLET, fade * 0.86, t, 2.2 * hdr);
    q.deck(Cut.Glyph, x, z, 1.4 * esc.scale, LOG_CORE, fade * 0.85, -t * 1.4, 2.0 * hdr);
    if (ctx.spawn3D && pool) {
      pool.spawn({ kind: 'ring', x, y: 0.28, z, scale: [r * 0.85, 0.15, r * 0.85], endScale: 0.12, life: 0.34, color: LOG_MINT_HEX, rimColor: ARC_VIOLET_HEX, hdr: 2.5 * hdr, cover: 0.28, curve: 'implode' });
      pool.spawn({ kind: 'orb', x, y: 0.55, z, scale: 0.38, endScale: 0.12, life: 0.36, color: ARC_VIOLET_HEX, rimColor: LOG_MINT_HEX, hdr: 2.4 * hdr, cover: 0.38, curve: 'implode' });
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
      // Bonus hit laser sightline glint
      q.line(x, 0.92, z, u, 0.88, v, 0.065, LOG_CORE, fade, 0, Cut.Beam, 2.8 * hdr);
      q.card(Cut.Starburst, u, 0.9, v, 0.9 * esc.scale, 0.9 * esc.scale, LOG_MINT, fade, seed, t, 2.7 * hdr);
      if (ctx.spawn3D && pool) ctx.feedback.flash(u, 0.9, v, LOG_LIGHT_HEX, 10 * esc.light, 3.2, 0.15, 2);
    } else {
      // Mark lock-on closing reticle
      q.deck(Cut.Reticle, x, z, 1.55 - 0.82 * grow, LOG_CORE, fade * 0.9, t, 2.3 * hdr);
      q.card(Cut.Starburst, x, 0.95, z, 0.52, 0.52, LOG_MINT, fade, seed, t, 2.2 * hdr);
    }
    return true;
  }

  if (id === 'return-pad') {
    const px = linked ? u : x, pz = linked ? v : z;
    if (linked && span > 0.08) {
      q.line(x, 0.55, z, u, 0.55, v, 0.16, LOG_MINT, fade * 0.95, ctx.time * 5, Cut.Beam, 2.6 * hdr);
      q.card(Cut.Chevron, x + dx * grow, 0.62, z + dz * grow, 0.68, 0.52, LOG_CORE, fade, -dir, t, 2.7 * hdr);
    }
    const r = 2.5 * esc.scale;
    q.deck(Cut.Glyph, px, pz, r, LOG_MINT, fade * 0.85, t * 0.9, 2.0 * hdr);
    q.deck(Cut.Corona, px, pz, r * (0.25 + 0.75 * grow), LOG_CORE, fade * 0.88, t * 1.8, 2.4 * hdr);
    if (ctx.spawn3D && pool) {
      pool.spawn({ kind: 'ring', x: px, y: 0.25, z: pz, scale: 0.5, endScale: 4.8, life: 0.28, color: LOG_MINT_HEX, rimColor: LOG_CORE_HEX, hdr: 2.3 * hdr, cover: 0.28, curve: 'snap' });
      ctx.feedback.flash(px, 0.85, pz, LOG_LIGHT_HEX, 12 * esc.light, 4.0, 0.2, 2);
      ctx.feedback.shock(px, pz, 2.5, 0.45, 0.22);
    }
    return true;
  }

  if (id === 'survey-post') {
    const r = 1.95 * esc.scale;
    q.deck(Cut.Corona, x, z, r * (0.22 + 0.78 * grow), LOG_MINT, fade * 0.88, t * 1.9, 2.3 * hdr);
    q.card(Cut.Chevron, x + Math.cos(dir) * (0.6 + 0.9 * grow), 0.72, z + Math.sin(dir) * (0.6 + 0.9 * grow), 0.85, 0.62, LOG_CORE, fade, -dir, t, 2.5 * hdr);
    if (ctx.spawn3D && pool) {
      pool.spawn({ kind: 'ring', x, y: 0.35, z, scale: 0.4, endScale: 4.6, life: 0.26, color: LOG_MINT_HEX, rimColor: LOG_CORE_HEX, hdr: 2.3 * hdr, cover: 0.26, curve: 'snap' });
      ctx.feedback.flash(x, 0.85, z, LOG_LIGHT_HEX, 11 * esc.light, 3.6, 0.18, 2);
    }
    return true;
  }

  // --------------------------------------------------------------------------
  // 4. ALL 13 LIVE EDITION 18 STATION LINKS
  // --------------------------------------------------------------------------

  // --- GUNNERY (5) ---
  if (id === 'ice-stitch') {
    const mx = (x + u) * 0.5, mz = (z + v) * 0.5;
    q.line(x, 0.85, z, u, 0.85, v, 0.24 * esc.scale, CRYO_CYAN, fade, ctx.time * 4, Cut.Beam, 2.9 * hdr);
    q.line(x, 0.85, z, u, 0.85, v, 0.08, CRYO_CORE, fade, 0, Cut.Strand, 3.1 * hdr);
    const n = low ? 2 : 4;
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n;
      const px = x + dx * k, pz = z + dz * k;
      q.card(Cut.Crescent, px, 0.78, pz, 0.75, 0.75, i % 2 ? CRYO_CYAN : LOG_MINT, fade * 0.88, -dir + 1.1, t, 2.3 * hdr);
      q.deck(Cut.Rime, px, pz, 0.9, CRYO_CYAN, fade * 0.65, -seed - i, 1.5 * hdr);
    }
    if (ctx.spawn3D && pool) {
      const cCount = low ? 2 : 5;
      for (let i = 0; i < cCount; i++) {
        const k = (i + 0.5) / cCount;
        pool.spawn({ kind: 'crystal', x: x + dx * k, y: 0, z: z + dz * k, scale: [0.14, 0.55, 0.14], endScale: 1.15, rotY: -dir, life: 0.42, color: CRYO_CYAN_HEX, rimColor: LOG_MINT_HEX, hdr: 2.5 * hdr, cover: 0.78, curve: 'snap' });
      }
      ctx.feedback.flash(mx, 0.9, mz, CRYO_LIGHT_HEX, 14 * esc.light, 4.8, 0.22, 3);
      ctx.feedback.shock(mx, mz, 2.6, -0.35, 0.2);
    }
    return true;
  }

  if (id === 'bank-warrant') {
    q.card(Cut.Starburst, x, 0.92, z, 1.35 * esc.scale, 1.35 * esc.scale, TUNG_CORE, fade, seed, t, 3.0 * hdr);
    q.deck(Cut.Glyph, x, z, 1.4 * esc.scale, LOG_MINT, fade * 0.82, t, 2.0 * hdr);
    for (let i = 0; i < 2; i++) {
      const k = Math.min(1, grow * (0.55 + i * 0.35));
      q.card(Cut.Chevron, x + dx * k, 0.82, z + dz * k, 0.92, 0.72, i ? LOG_MINT : TUNG_GOLD, fade, -dir, t, 2.5 * hdr);
    }
    if (ctx.spawn3D && pool) {
      pool.spawn({ kind: 'cone', x, y: 0.75, z, scale: [0.65, 0.5, 1.4], endScale: 1.5, rotY: yawForHeading(dir), life: 0.26, color: TUNG_GOLD_HEX, rimColor: LOG_MINT_HEX, hdr: 2.5 * hdr, cover: 0.28, curve: 'snap' });
      spawnShards(ctx, x, 0.7, z, low ? 0 : 5, 5.4, TUNG_GOLD_HEX, LOG_MINT_HEX, -10, 0.16, 0.32, dir, 0.45);
      ctx.feedback.flash(x, 0.9, z, 0xf5c469, 15 * esc.light, 4.5, 0.22, 3);
      ctx.feedback.shock(x, z, 2.8, 0.55, 0.24);
    }
    return true;
  }

  if (id === 'pilot-light') {
    // Solar gold-amber + mint ignition bridge (ZERO red-orange!)
    q.line(x, 0.82, z, u, 0.82, v, 0.2 * esc.scale, PYRO_SOLAR, fade, ctx.time * 4, Cut.Beam, 2.8 * hdr);
    q.line(x, 0.82, z, u, 0.82, v, 0.08, LOG_MINT, fade * 0.85, 0, Cut.Strand, 2.4 * hdr);
    const n = low ? 2 : 4;
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n;
      q.card(Cut.Plume, x + dx * k, 0.68 + 0.2 * k, z + dz * k, 0.48, 0.58, i % 2 ? PYRO_SOLAR : PYRO_CORE, fade * 0.88, 0, seed + i + t * 5, 2.1 * hdr);
    }
    q.deck(Cut.Corona, u, v, 1.8 * esc.scale * grow, PYRO_SOLAR, fade * 0.9, t * 2, 2.5 * hdr);
    q.deck(Cut.Glyph, u, v, 1.5 * esc.scale, LOG_MINT, fade * 0.78, t, 2.0 * hdr);
    if (ctx.spawn3D && pool) {
      pool.spawn({ kind: 'ring', x: u, y: 0.4, z: v, scale: 0.4, endScale: 3.6, life: 0.3, color: PYRO_SOLAR_HEX, rimColor: LOG_MINT_HEX, hdr: 2.5 * hdr, cover: 0.28, curve: 'snap' });
      spawnShards(ctx, u, 0.6, v, low ? 0 : 4, 3.6, PYRO_CORE_HEX, PYRO_SOLAR_HEX, -8, 0.16, 0.34);
      ctx.feedback.flash(u, 0.9, v, PYRO_LIGHT_HEX, 15 * esc.light, 4.8, 0.24, 3);
      ctx.feedback.shock(u, v, 2.4, 0.45, 0.3, true);
    }
    return true;
  }

  if (id === 'switchyard') {
    q.deck(Cut.Glyph, x, z, 1.15 * esc.scale, LOG_MINT, fade * 0.88, t * 1.2, 2.2 * hdr);
    if (span > 0.08) {
      q.line(x, 0.86, z, u, 0.86, v, 0.22 * esc.scale, ARC_VIOLET, fade, seed + t * 3, Cut.Discharge, 3.1 * hdr);
      q.line(x, 0.86, z, u, 0.86, v, 0.08, ARC_CORE, fade, 0, Cut.Strand, 3.2 * hdr);
      q.card(Cut.Starburst, u, 0.9, v, 0.85 * esc.scale, 0.85 * esc.scale, ARC_CYAN, fade, seed, t, 2.8 * hdr);
    }
    if (ctx.spawn3D && pool) {
      pool.spawn({ kind: 'beacon', x, y: 0.65, z, scale: 0.32, endScale: 0.25, life: 0.28, color: LOG_MINT_HEX, rimColor: ARC_VIOLET_HEX, hdr: 2.6 * hdr, cover: 0.32, curve: 'snap' });
      pool.spawn({ kind: 'ring', x: u, y: 0.55, z: v, scale: 0.35, endScale: 1.8, life: 0.24, color: ARC_VIOLET_HEX, rimColor: LOG_MINT_HEX, hdr: 2.5 * hdr, cover: 0.26, curve: 'snap' });
      ctx.feedback.flash(x, 0.9, z, ARC_LIGHT_HEX, 16 * esc.light, 5.2, 0.22, 3);
    }
    return true;
  }

  if (id === 'return-round') {
    const quiet = (b.meta?.tier ?? 2) <= 1;
    const gain = quiet ? 0.58 : 1.0;
    if (span > 0.08) {
      q.line(x, 0.85, z, u, 0.85, v, 0.2 * esc.scale * gain, LOG_MINT, fade * gain, ctx.time * 5, Cut.Beam, 2.8 * hdr * gain);
      q.line(x, 0.85, z, u, 0.85, v, 0.065 * gain, LOG_CORE, fade * gain, 0, Cut.Strand, 3.0 * hdr * gain);
      q.card(Cut.Chevron, x + dx * grow, 0.88, z + dz * grow, 0.72 * gain, 0.55 * gain, LOG_CORE, fade, -dir, t, 2.7 * hdr);
    }
    if (!quiet) {
      q.card(Cut.Crescent, u, 0.9, v, 0.95 * esc.scale, 0.95 * esc.scale, LOG_MINT, fade, dir + Math.PI, t, 2.5 * hdr);
      q.card(Cut.Starburst, x, 0.9, z, 0.82 * esc.scale, 0.82 * esc.scale, LOG_CORE, fade, seed, t, 2.7 * hdr);
      if (ctx.spawn3D && pool) {
        pool.spawn({ kind: 'ring', x: u, y: 0.65, z: v, scale: 0.35, endScale: 1.7, life: 0.22, color: LOG_MINT_HEX, rimColor: LOG_CORE_HEX, hdr: 2.4 * hdr, cover: 0.25, curve: 'snap' });
        spawnShards(ctx, x, 0.8, z, low ? 0 : 2, 4.4, LOG_CORE_HEX, LOG_MINT_HEX, -4, 0.13, 0.24, dir, 0.2);
        ctx.feedback.flash(u, 0.9, v, LOG_LIGHT_HEX, 11 * esc.light, 3.4, 0.18, 2);
      }
    }
    return true;
  }

  // --- FLIGHT DECK (4) ---
  if (id === 'cold-crossing') {
    const mx = (x + u) * 0.5, mz = (z + v) * 0.5;
    const len = Math.max(2.0, span);
    const n = low ? 3 : 6;
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n;
      const px = x + dx * k, pz = z + dz * k;
      q.deck(Cut.Rime, px, pz, 1.35 * esc.scale, i % 2 ? CRYO_CYAN : LOG_MINT, fade * 0.85, -seed - i, 1.8 * hdr);
      if (i % 2 === 0) q.deck(Cut.Glyph, px, pz, 1.15 * esc.scale, LOG_MINT, fade * 0.72, t * 0.8, 1.9 * hdr);
    }
    q.card(Cut.Crescent, mx, 0.88, mz, Math.min(3.0, len * 0.65), 1.4, CRYO_CORE, fade, -dir, t, 2.9 * hdr);
    for (const pt of victims ?? []) {
      q.card(Cut.Starburst, pt.x, 0.9, pt.z, 0.95, 0.95, CRYO_CORE, fade, seed, t, 2.8 * hdr);
    }
    if (ctx.spawn3D && pool) {
      const pairs = low ? 2 : 4;
      const nx = -Math.sin(dir), nz = Math.cos(dir);
      for (let i = 0; i < pairs; i++) {
        const k = (i + 0.5) / pairs;
        const px = x + dx * k, pz = z + dz * k;
        for (const side of low ? [1] : [-1, 1]) {
          pool.spawn({ kind: 'crystal', x: px + nx * side * 0.95, y: 0, z: pz + nz * side * 0.95, scale: [0.18, 0.68, 0.18], endScale: 1.2, rotY: -dir + side * 0.4, life: 0.62, color: CRYO_CYAN_HEX, rimColor: LOG_MINT_HEX, hdr: 1.55 * hdr, cover: 0.72, curve: 'snap' });
        }
      }
      ctx.feedback.flash(mx, 0.95, mz, CRYO_LIGHT_HEX, 17 * esc.light, 6.0, 0.26, 3);
      ctx.feedback.shock(mx, mz, 3.2, -0.55, 0.28);
    }
    return true;
  }

  if (id === 'firebreak') {
    // Twin crosswise solar gold-amber curtains (ZERO red-orange!)
    q.deck(Cut.Glyph, x, z, 1.4 * esc.scale, LOG_MINT, fade * 0.82, t * 1.1, 1.9 * hdr);
    for (const side of [1, -1]) {
      const ex = x + dx * side, ez = z + dz * side;
      const plates = low ? 3 : 6;
      for (let i = 0; i < plates; i++) {
        const k = (i + 0.5) / plates;
        const px = x + (ex - x) * k, pz = z + (ez - z) * k;
        q.deck(Cut.Cinder, px, pz, 1.15 * esc.scale, PYRO_OCHRE, fade * 0.78, -seed - i * 1.4, 1.35 * hdr);
        q.card(i % 2 ? Cut.Plume : Cut.Crescent, px, 0.72 + 0.2 * k, pz, 0.88, 0.78, i % 3 === 0 ? PYRO_CORE : PYRO_SOLAR, fade * 0.9, -dir + (side < 0 ? Math.PI : 0), seed + i + t * 4, 1.55 * hdr);
      }
      if (ctx.spawn3D && pool) {
        pool.spawn({ kind: 'cone', x, y: 0.65, z, scale: [0.82, 0.62, 1.95], endScale: 1.42, rotY: yawForHeading(dir + (side < 0 ? Math.PI : 0)), life: 0.34, color: PYRO_SOLAR_HEX, rimColor: PYRO_CORE_HEX, hdr: 1.45 * hdr, cover: 0.18, curve: 'snap' });
      }
    }
    if (ctx.spawn3D && pool) {
      spawnShards(ctx, x, 0.65, z, low ? 0 : 6, 4.2, PYRO_SOLAR_HEX, PYRO_CORE_HEX, -9, 0.15, 0.36);
      ctx.feedback.flash(x, 0.95, z, PYRO_LIGHT_HEX, 15 * esc.light, 5.8, 0.28, 3);
      ctx.feedback.shock(x, z, 5.0, 0.55, 0.42, true);
    }
    return true;
  }

  if (id === 'rebound') {
    // Edition 18 LIVE: Flight Deck × Ordnance — kinetic wall-return redirection corridor!
    q.deck(Cut.Glyph, x, z, 1.35 * esc.scale, LOG_MINT, fade * 0.88, t * 1.4, 2.1 * hdr);
    q.line(x, 0.75, z, u, 0.75, v, 0.24 * esc.scale, TUNG_GOLD, fade, ctx.time * 4, Cut.Beam, 2.7 * hdr);
    q.line(x, 0.75, z, u, 0.75, v, 0.08, TUNG_CORE, fade, 0, Cut.Strand, 2.9 * hdr);
    for (let i = 0; i < (low ? 2 : 3); i++) {
      const k = Math.min(1, grow * (0.35 + i * 0.32));
      q.card(Cut.Chevron, x + dx * k, 0.82, z + dz * k, 1.15, 0.85, i === 0 ? TUNG_CORE : TUNG_GOLD, fade, -dir, t, 2.6 * hdr);
    }
    if (ctx.spawn3D && pool) {
      pool.spawn({ kind: 'cone', x, y: 0.7, z, scale: [0.85, 0.62, 1.9], endScale: 1.5, rotY: yawForHeading(dir), life: 0.28, color: TUNG_GOLD_HEX, rimColor: LOG_MINT_HEX, hdr: 1.45 * hdr, cover: 0.22, curve: 'snap' });
      pool.spawn({ kind: 'ring', x, y: 0.32, z, scale: 0.6, endScale: 2.9, life: 0.28, color: LOG_MINT_HEX, rimColor: TUNG_GOLD_HEX, hdr: 1.4 * hdr, cover: 0.22, curve: 'snap' });
      spawnShards(ctx, x, 0.6, z, low ? 0 : 6, 5.6, TUNG_GOLD_HEX, TUNG_CORE_HEX, -11, 0.17, 0.34, dir, 0.5);
      ctx.feedback.flash(x, 0.9, z, 0xf5c469, 15 * esc.light, 5.0, 0.24, 3);
      ctx.feedback.shock(x, z, 3.4, 0.55, 0.24);
    }
    return true;
  }

  if (id === 'loop-current') {
    // Edition 18 LIVE: Flight Deck × Arc — replayed 320×72 high-voltage return corridor!
    q.deck(Cut.Glyph, x, z, 1.45 * esc.scale, LOG_MINT, fade * 0.88, -t * 1.5, 2.2 * hdr);
    q.line(x, 0.86, z, u, 0.86, v, 0.28 * esc.scale, ARC_VIOLET, fade, ctx.time * 5, Cut.Discharge, 3.2 * hdr);
    q.line(x, 0.86, z, u, 0.86, v, 0.1, ARC_CYAN, fade, ctx.time * 6, Cut.Beam, 2.8 * hdr);
    q.line(x, 0.86, z, u, 0.86, v, 0.055, ARC_CORE, fade, 0, Cut.Strand, 3.2 * hdr);
    for (let i = 0; i < (low ? 2 : 4); i++) {
      const k = (i + 0.5) / (low ? 2 : 4);
      q.card(Cut.Starburst, x + dx * k, 0.86, z + dz * k, 0.72, 0.72, i % 2 ? ARC_CYAN : LOG_MINT, fade * 0.88, seed + i, t, 2.6 * hdr);
    }
    if (ctx.spawn3D && pool) {
      pool.spawn({ kind: 'ring', x, y: 0.45, z, scale: 0.55, endScale: 2.8, life: 0.28, color: ARC_VIOLET_HEX, rimColor: LOG_MINT_HEX, hdr: 1.5 * hdr, cover: 0.22, curve: 'snap' });
      pool.spawn({ kind: 'beacon', x, y: 0.7, z, scale: 0.34, endScale: 0.2, life: 0.26, color: LOG_MINT_HEX, rimColor: ARC_VIOLET_HEX, hdr: 1.55 * hdr, cover: 0.26, curve: 'snap' });
      ctx.feedback.flash((x + u) * 0.5, 0.9, (z + v) * 0.5, ARC_LIGHT_HEX, 16 * esc.light, 5.5, 0.24, 3);
      ctx.feedback.shock((x + u) * 0.5, (z + v) * 0.5, 2.8, 0.45, 0.22);
    }
    return true;
  }

  // --- FIELDWORKS (4) ---
  if (id === 'kiln-door') {
    // Threshold Furnace Vent: unidirectional solar gold-amber furnace jet from post -> corpse
    q.deck(Cut.Glyph, x, z, 1.55 * esc.scale, LOG_MINT, fade * 0.86, t * 0.9, 2.1 * hdr);
    q.card(Cut.Chevron, x + Math.cos(dir) * 0.9, 0.78, z + Math.sin(dir) * 0.9, 1.25, 0.95, PYRO_CORE, fade, -dir, t, 2.7 * hdr);
    const plates = low ? 3 : 6;
    for (let i = 0; i < plates; i++) {
      const k = (i + 0.5) / plates;
      const px = x + dx * k, pz = z + dz * k;
      q.deck(Cut.Cinder, px, pz, 1.35 * esc.scale, PYRO_OCHRE, fade * 0.8, -seed - i, 1.5 * hdr);
      q.card(Cut.Plume, px, 0.82 + 0.16 * k, pz, 0.92, 0.98, i % 3 === 0 ? PYRO_CORE : PYRO_SOLAR, fade * 0.92, -dir, seed + i + t * 4, 2.4 * hdr);
    }
    q.deck(Cut.Corona, u, v, 1.9 * esc.scale * grow, PYRO_SOLAR, fade * 0.9, t * 2, 2.6 * hdr);
    if (ctx.spawn3D && pool) {
      pool.spawn({ kind: 'cone', x, y: 0.72, z, scale: [1.3, 0.9, 2.6], endScale: 1.45, rotY: yawForHeading(dir), life: 0.36, color: PYRO_SOLAR_HEX, rimColor: LOG_MINT_HEX, hdr: 1.45 * hdr, cover: 0.22, curve: 'snap' });
      spawnShards(ctx, x, 0.7, z, low ? 0 : 6, 5.2, PYRO_CORE_HEX, PYRO_SOLAR_HEX, -9, 0.17, 0.36, dir, 0.55);
      ctx.feedback.flash(x, 0.95, z, PYRO_LIGHT_HEX, 17 * esc.light, 6.0, 0.28, 3);
      ctx.feedback.shock(u, v, 4.5, 0.6, 0.4, true);
    }
    return true;
  }

  if (id === 'pile-driver') {
    // Edition 18 LIVE: Fieldworks × Ordnance — seismic anvil stop-blast at Survey Post core!
    const r = Math.min(3.1, Math.max(2.2, (radius || 5.47) * 0.56)) * esc.scale;
    q.deck(Cut.Glyph, x, z, r * 0.92, TUNG_GOLD, fade * 0.78, t * 0.5, 1.45 * hdr);
    q.deck(Cut.Corona, x, z, r * (0.2 + 0.8 * grow), TUNG_GOLD, fade * 0.78, t * 1.8, 1.5 * hdr);
    q.card(Cut.Starburst, x, 0.68, z, 1.35 * esc.scale, 1.35 * esc.scale, TUNG_CORE, fade, seed, t, 2.35 * hdr);
    q.card(Cut.Starburst, x, 1.0, z, 0.92 * esc.scale, 0.92 * esc.scale, LOG_MINT, fade * 0.82, seed + 0.78, t, 2.0 * hdr);
    if (ctx.spawn3D && pool) {
      pool.spawn({ kind: 'ring', x, y: 0.22, z, scale: [0.5, 0.14, 0.5], endScale: r * 1.45, life: 0.32, color: TUNG_GOLD_HEX, rimColor: LOG_MINT_HEX, hdr: 1.38 * hdr, cover: 0.2, curve: 'snap' });
      pool.spawn({ kind: 'cone', x, y: 1.45, z, scale: [0.7, 1.25, 0.7], endScale: 1.18, rotX: Math.PI, life: 0.24, color: TUNG_GOLD_HEX, rimColor: TUNG_CORE_HEX, hdr: 1.48 * hdr, cover: 0.2, curve: 'snap' });
      spawnShards(ctx, x, 0.35, z, low ? 0 : 7, 4.8, TUNG_GOLD_HEX, TUNG_CORE_HEX, -16, 0.18, 0.36);
      ctx.feedback.flash(x, 0.9, z, 0xf5c469, 14 * esc.light, 5.2, 0.24, 3);
      ctx.feedback.shock(x, z, r, 0.55, 0.26);
    }
    return true;
  }

  if (id === 'cold-storage') {
    // Edition 18 LIVE: Fieldworks × Cryo — compact single-target freeze seal vs full radial vault release
    if (!linked && radius < 2.0) {
      q.deck(Cut.Glyph, x, z, 0.92 * esc.scale, LOG_MINT, fade * 0.86, t * 0.8, 1.65 * hdr);
      q.card(Cut.Starburst, x, 0.86, z, 0.7 * esc.scale, 0.7 * esc.scale, CRYO_CORE, Math.max(0, 1 - t * 2.2), seed, t, 2.0 * hdr);
      return true;
    }
    const r = Math.max(3.0, radius || 3.75) * esc.scale;
    q.deck(Cut.Rime, x, z, r * grow, CRYO_CYAN, fade * 0.9, -seed, 2.1 * hdr);
    q.deck(Cut.Glyph, x, z, r * 0.88, LOG_MINT, fade * 0.88, t * 0.9, 2.2 * hdr);
    q.deck(Cut.Corona, x, z, r * (0.28 + 0.72 * grow), CRYO_CORE, fade * 0.92, t * 2.1, 2.5 * hdr);
    q.card(Cut.Starburst, x, 0.88, z, 1.35 * esc.scale, 1.35 * esc.scale, CRYO_CORE, fade, seed, t, 2.9 * hdr);
    if (ctx.spawn3D && pool) {
      const spires = low ? 3 : 6;
      for (let i = 0; i < spires; i++) {
        const a = seed + (i * TAU) / spires;
        pool.spawn({ kind: 'crystal', x: x + Math.cos(a) * r * 0.56, y: 0, z: z + Math.sin(a) * r * 0.56, scale: [0.24, 0.85, 0.24], endScale: 1.25, rotX: Math.sin(a) * 0.24, rotZ: -Math.cos(a) * 0.24, rotY: a, life: 0.58, color: CRYO_CYAN_HEX, rimColor: LOG_MINT_HEX, hdr: 1.55 * hdr, cover: 0.72, curve: 'snap' });
      }
      pool.spawn({ kind: 'ring', x, y: 0.35, z, scale: 0.5, endScale: r * 1.65, life: 0.32, color: CRYO_CYAN_HEX, rimColor: LOG_MINT_HEX, hdr: 1.4 * hdr, cover: 0.22, curve: 'snap' });
      ctx.feedback.flash(x, 0.95, z, CRYO_LIGHT_HEX, 16 * esc.light, 5.5, 0.26, 3);
      ctx.feedback.shock(x, z, r, -0.58, 0.28);
    }
    return true;
  }

  if (id === 'ground-wire') {
    // Edition 18 LIVE: Fieldworks × Arc — taut high-voltage snap-wire stretched between 2 shocked foes!
    q.deck(Cut.Glyph, x, z, 1.15 * esc.scale, LOG_MINT, fade * 0.9, t * 1.2, 2.2 * hdr);
    q.deck(Cut.Glyph, u, v, 1.15 * esc.scale, LOG_MINT, fade * 0.9, -t * 1.2, 2.2 * hdr);
    q.line(x, 0.78, z, u, 0.78, v, 0.28 * esc.scale, ARC_VIOLET, fade, ctx.time * 5, Cut.Discharge, 3.3 * hdr);
    q.line(x, 0.78, z, u, 0.78, v, 0.1, ARC_CYAN, fade, ctx.time * 6, Cut.Beam, 2.9 * hdr);
    q.line(x, 0.78, z, u, 0.78, v, 0.055, ARC_CORE, fade, 0, Cut.Strand, 3.3 * hdr);
    q.card(Cut.Starburst, x, 0.84, z, 0.95 * esc.scale, 0.95 * esc.scale, ARC_CORE, fade, seed, t, 2.9 * hdr);
    q.card(Cut.Starburst, u, 0.84, v, 0.95 * esc.scale, 0.95 * esc.scale, ARC_CORE, fade, seed + 0.7, t, 2.9 * hdr);
    if (ctx.spawn3D && pool) {
      pool.spawn({ kind: 'ring', x, y: 0.45, z, scale: 0.4, endScale: 1.9, life: 0.28, color: ARC_VIOLET_HEX, rimColor: LOG_MINT_HEX, hdr: 1.5 * hdr, cover: 0.22, curve: 'snap' });
      pool.spawn({ kind: 'ring', x: u, y: 0.45, z: v, scale: 0.4, endScale: 1.9, life: 0.28, color: ARC_VIOLET_HEX, rimColor: LOG_MINT_HEX, hdr: 1.5 * hdr, cover: 0.22, curve: 'snap' });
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
  const pHex = partner && partner in BOON_PALETTE ? BOON_PALETTE[partner].primary : LOG_MINT_HEX;
  SCRATCH.setHex(pHex);
  q.deck(Cut.Glyph, x, z, 1.2 * esc.scale, LOG_MINT, fade * 0.85, t, 2.0 * hdr);
  if (span > 0.08) q.line(x, 0.82, z, u, 0.82, v, 0.16 * esc.scale, SCRATCH, fade, 0, Cut.Beam, 2.2 * hdr);
  q.card(Cut.Starburst, linked ? u : x, 0.86, linked ? v : z, 0.9 * esc.scale, 0.9 * esc.scale, SCRATCH, fade, seed, t, 2.4 * hdr);
  if (ctx.spawn3D && pool) {
    pool.spawn({ kind: 'ring', x: linked ? u : x, y: 0.38, z: linked ? v : z, scale: 0.45, endScale: 2.2, life: 0.26, color: pHex, rimColor: LOG_MINT_HEX, hdr: 2.3 * hdr, cover: 0.28, curve: 'snap' });
  }
  return true;
}

/** Persistent world-space hardware beacons, steady mint arcs & target deck locks (0 allocations, PriorityMask-compliant). */
export function renderLogisticsSites(ctx: LogisticsDrawContext, game: DepthGame): void {
  const q = ctx.batch;
  const pool = ctx.meshPool;
  const calm = ctx.calm;
  const time = ctx.time;
  const hdr = ctx.low ? 1.15 : 2.1;

  // Field Salvage pod (breach-harvest Form B) — replaces broken 6.5s floating shoulder pauldrons!
  const salvage = game.supportSalvage;
  if (salvage && salvage.remainingMs > 0) {
    const sx = salvage.at.x / UNIT, sz = salvage.at.y / UNIT;
    const alpha = Math.min(1, salvage.remainingMs / 450);
    drawBrokenMintArc(q, sx, sz, 2.56, alpha * 0.34, time, calm, hdr, 8);
    q.deck(Cut.Glyph, sx, sz, 0.56, LOG_MINT, alpha * 0.9, calm ? 0 : time * 0.5, hdr * 1.1);
    q.line(sx, 0.08, sz, sx, 0.95, sz, 0.14, LOG_MINT, alpha * 0.52, time * 2, Cut.Beam, hdr);
    if (pool) {
      pool.pushImmediate({
        kind: 'beacon',
        x: sx,
        y: 0.28 + (calm ? 0 : Math.sin(time * 2.8) * 0.04),
        z: sz,
        scale: 0.26,
        rotY: calm ? 0 : time * 1.2,
        color: LOG_MINT_HEX,
        rimColor: LOG_CORE_HEX,
        hdr: ctx.low ? 1.2 : 2.1,
        cover: 0.45,
      });
    }
  }

  // Return Pad (Flight Deck) — 3D hardware collar + floating holographic chevron + steady mint broken arc
  const pad = game.flightDeckSite;
  if (pad && pad.remainingMs > 0) {
    const px = pad.at.x / UNIT, pz = pad.at.y / UNIT;
    const alpha = (pad.spent ? 0.38 : 0.95) * Math.min(1, pad.remainingMs / 400);
    drawBrokenMintArc(q, px, pz, 1.44, alpha, time, calm, hdr, 8);
    if (!pad.spent) drawBrokenMintArc(q, px, pz, 2.5, alpha * 0.34, time, calm, hdr, 8);
    if (pool) {
      pool.pushImmediate({
        kind: 'ring',
        x: px, y: 0.05, z: pz,
        scale: [0.42, 0.09, 0.42],
        color: LOG_EDGE_HEX,
        rimColor: LOG_MINT_HEX,
        hdr: ctx.low ? 1.15 : 1.9,
        cover: 0.85,
      });
      pool.pushImmediate({
        kind: 'beacon',
        x: px,
        y: 0.58 + (calm ? 0 : Math.sin(time * 3.2) * 0.07),
        z: pz,
        scale: pad.spent ? 0.24 : 0.34,
        rotY: calm ? 0 : time * 1.1,
        color: pad.cue?.bright ? CRYO_CYAN_HEX : LOG_MINT_HEX,
        rimColor: LOG_CORE_HEX,
        hdr: ctx.low ? 1.2 : 2.3,
        cover: 0.3,
      });
    }
  }

  // Survey Post (Fieldworks) — 3D machined collar + upright holographic pylon + rotating emerald ring
  const post = game.surveyPostSite;
  if (post && post.remainingMs > 0) {
    const fx = post.at.x / UNIT, fz = post.at.y / UNIT;
    const alpha = (post.staggered ? 0.45 : 0.95) * Math.min(1, post.remainingMs / 400);
    drawBrokenMintArc(q, fx, fz, 1.72, alpha, time, calm, hdr, 8);
    if (post.kiln && post.jets < 4) {
      q.deck(Cut.Glyph, fx, fz, 2.65, PYRO_SOLAR, alpha * 0.28, calm ? 0 : -time * 0.2, hdr * 0.9);
    }
    if (pool) {
      pool.pushImmediate({
        kind: 'ring',
        x: fx, y: 0.05, z: fz,
        scale: [0.36, 0.1, 0.36],
        color: LOG_EDGE_HEX,
        rimColor: LOG_MINT_HEX,
        hdr: ctx.low ? 1.15 : 1.9,
        cover: 0.85,
      });
      pool.pushImmediate({
        kind: 'beacon',
        x: fx, y: 0.52, z: fz,
        scale: [0.28, 0.62, 0.28],
        rotY: calm ? 0 : time * 0.8,
        color: post.flareMs > 0 ? LOG_CORE_HEX : LOG_MINT_HEX,
        rimColor: LOG_CORE_HEX,
        hdr: ctx.low ? 1.2 : 2.3,
        cover: 0.38,
      });
      pool.pushImmediate({
        kind: 'ring',
        x: fx, y: 0.78, z: fz,
        scale: [0.42, 0.05, 0.42],
        rotY: calm ? 0 : time * 1.4,
        color: LOG_MINT_HEX,
        rimColor: LOG_CORE_HEX,
        hdr: ctx.low ? 1.2 : 2.0,
        cover: 0.3,
      });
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
  const hdr = ctx.low ? 1.15 : 1.9;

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

  // Shock Absorber Form B (Shock Carrier): stored hexagonal mint armor halo (ZERO Arc purple!)
  if (game.supportShockCarrierMs > 0) {
    const spin = calm ? 0 : time * 1.25;
    q.deck(Cut.Glyph, px, pz, 0.78, LOG_MINT, 0.7, spin, hdr);
    if (pool) {
      pool.pushImmediate({
        kind: 'ring',
        x: px, y: 0.92, z: pz,
        scale: [0.68, 0.14, 0.68],
        rotY: spin,
        color: LOG_MINT_HEX,
        rimColor: LOG_CORE_HEX,
        hdr: ctx.low ? 1.2 : 2.0,
        cover: 0.25,
      });
    }
  }

  // Tier-3 BuildSignature whisper deck seal — strictly ducks to 0 whenever a hostile warning is near!
  if (escalationTier >= 3 && !warningNear && primaryDiv) {
    SCRATCH.setHex(BOON_PALETTE[primaryDiv].primary);
    const alpha = ctx.low ? 0.1 : 0.18;
    q.deck(Cut.Glyph, px, pz, 0.64, SCRATCH, alpha, calm ? 0 : time * 0.35, ctx.low ? 1.1 : 1.55);
  }
}

/** Berth 13 Weapon Specialization muzzle flares (5 weapons, crisp & compact). */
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
  const hdr = low ? 1.2 : 2.6;
  if (spec === 'deadeye') {
    q.card(Cut.Starburst, x, y, z, 0.38, 0.38, TUNG_CORE, 0.92, angle, 0.2, hdr);
    if (!low && !calm) feedback.flash(x, y, z, 0xfff0d4, 8, 2.4, 0.12, 2);
  } else if (spec === 'fifth-rail') {
    q.card(Cut.Chevron, x + fx * 0.25, y, z + fz * 0.25, 0.68, 0.55, TUNG_CORE, 0.95, -angle, 0.1, hdr * 1.1);
    q.card(Cut.Corona, x + fx * 0.15, y, z + fz * 0.15, 0.46, 0.46, TUNG_GOLD, 0.88, angle, 0.2, hdr);
    q.line(x, y, z, x + fx * 1.8, y, z + fz * 1.8, 0.08, TUNG_CORE, 0.85, 0, Cut.Beam, hdr * 1.15);
    if (!low && !calm) {
      feedback.flash(x, y, z, 0xffe9a8, 11, 3.4, 0.14, 2);
      pool?.spawn({ kind: 'cone', x: x + fx * 0.2, y, z: z + fz * 0.2, scale: [0.35, 0.35, 0.72], endScale: 1.4, rotY: yawForHeading(angle), life: 0.14, color: TUNG_GOLD_HEX, rimColor: TUNG_CORE_HEX, hdr: 2.7, cover: 0.26, curve: 'snap' });
    }
  } else if (spec === 'twin-feed') {
    for (const side of [-1, 1]) {
      const a = angle + side * 0.42;
      q.card(Cut.Crescent, x + Math.cos(a) * 0.28, y, z + Math.sin(a) * 0.28, 0.62, 0.48, side < 0 ? TUNG_CORE : TUNG_GOLD, 0.9, -a, 0.15, hdr);
    }
  } else if (spec === 'redline') {
    const hot = clamp01((heatFraction - 0.5) / 0.45);
    SCRATCH.copy(CRYO_CYAN).lerp(CRYO_CORE, hot);
    q.card(Cut.Corona, x + fx * 0.16, y, z + fz * 0.16, 0.42 + hot * 0.16, 0.42 + hot * 0.16, SCRATCH, 0.92, angle, hot, hdr * (0.95 + hot * 0.25));
    if (!low && !calm) feedback.flash(x, y, z, 0xdcf8ff, 10, 2.8, 0.14, 2);
  } else if (spec === 'fast-fuse') {
    q.card(Cut.Chevron, x - fx * 0.35, y, z - fz * 0.35, 0.65, 0.48, PYRO_CORE, 0.92, -angle + Math.PI, 0.15, hdr);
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
): void {
  const fade = Math.max(0, 1 - t * t);
  const grow = calm ? 0.75 : easeOut(clamp01(t * 1.8));
  const hdr = low ? 1.2 : 2.5;
  if (spec === 'deadeye') {
    q.card(Cut.Reticle, x, y, z, 0.85 - 0.3 * grow, 0.85 - 0.3 * grow, TUNG_CORE, fade * 0.95, 0, clamp01(0.35 + t * 0.6), hdr);
    q.card(Cut.Starburst, x, y, z, 0.78 * fade + 0.22, 0.78 * fade + 0.22, TUNG_GOLD, fade, angle, t, hdr);
    q.line(x - Math.cos(angle) * 0.45, y, z - Math.sin(angle) * 0.45, x + Math.cos(angle) * 1.1, y, z + Math.sin(angle) * 1.1, 0.06, TUNG_CORE, fade * 0.9, 0, Cut.Beam, hdr);
  } else if (spec === 'fifth-rail') {
    q.line(x - Math.cos(angle) * 2.2, y, z - Math.sin(angle) * 2.2, x + Math.cos(angle) * 0.4, y, z + Math.sin(angle) * 0.4, 0.14 * fade, TUNG_GOLD, fade, 0, Cut.Beam, hdr * 1.05);
    q.card(Cut.Starburst, x, y, z, 1.15, 1.15, TUNG_CORE, fade, angle, t, hdr * 1.1);
    q.card(Cut.Chevron, x + Math.cos(angle) * 0.25 * grow, y, z + Math.sin(angle) * 0.25 * grow, 0.95, 0.75, TUNG_GOLD, fade * 0.92, -angle, t, hdr);
    if (spawn3D && !low && !calm) {
      pool?.spawn({ kind: 'cone', x, y, z, scale: [0.32, 0.32, 0.85], endScale: 1.45, rotY: yawForHeading(angle), life: 0.16, color: TUNG_GOLD_HEX, rimColor: TUNG_CORE_HEX, hdr: 2.3, cover: 0.22, curve: 'snap' });
      feedback.flash(x, y, z, 0xffe9a8, 11, 3.4, 0.14, 2);
      feedback.shock(x, z, 1.5, 0.32, 0.14);
    }
  } else if (spec === 'twin-feed') {
    for (const side of [-1, 1]) {
      const a = angle + side * 0.36;
      q.card(Cut.Crescent, x + Math.cos(a) * (0.2 + 0.3 * grow), y, z + Math.sin(a) * (0.2 + 0.3 * grow), 0.78, 0.56, side < 0 ? TUNG_CORE : TUNG_GOLD, fade * 0.92, -a, t, hdr);
    }
    q.card(Cut.Chevron, x, y, z, 0.92, 0.55, TUNG_GOLD, fade * 0.88, -angle, t, hdr);
  } else if (spec === 'redline') {
    const hot = clamp01((heatFraction - 0.5) / 0.45);
    SCRATCH.copy(CRYO_CYAN).lerp(CRYO_CORE, hot * 0.85);
    q.card(Cut.Starburst, x, y, z, 1.05, 1.05, SCRATCH, fade, angle, t, hdr * 1.1);
    q.card(Cut.Corona, x, y, z, 0.55 + 0.55 * grow, 0.55 + 0.55 * grow, CRYO_CYAN, fade * 0.9, angle, t * 1.6, hdr);
    if (spawn3D && !low && !calm) {
      feedback.flash(x, y, z, 0xdcf8ff, 10, 3.0, 0.16, 2);
      feedback.shock(x, z, 1.6, 0.35, 0.18, true);
    }
  } else if (spec === 'fast-fuse' && isExplosion) {
    const r = Math.max(2.0, radius);
    q.deck(Cut.Corona, x, z, r * (0.35 + 0.65 * grow), PYRO_SOLAR, fade * 0.9, 0.35 + t, hdr * 1.05);
    q.card(Cut.Starburst, x, 0.8, z, 1.5, 1.5, PYRO_CORE, fade, angle, t, hdr * 1.1);
    if (spawn3D && !low && !calm) {
      pool?.spawn({ kind: 'ring', x, y: 0.32, z, scale: 0.5, endScale: r * 1.4, life: 0.22, color: PYRO_SOLAR_HEX, rimColor: PYRO_CORE_HEX, hdr: 2.4, cover: 0.26, curve: 'snap' });
      feedback.flash(x, 0.85, z, 0xffdf99, 15, 4.5, 0.2, 2);
      feedback.shock(x, z, r, 0.58, 0.2);
    }
  }
}
