import type {StandardEnemyId} from './types';

export type MeleePhase = 'approach' | 'windup' | 'strike' | 'recovery';

/** Filled sectors and a capsule, in simulation units. The renderer uses this same footprint. */
export type MeleeStrikeShape = Readonly<{
  kind: 'arc' | 'cone' | 'line';
  range: number;
  halfAngle: number;
  width: number;
}>;

export type MeleeAttackProfile = Readonly<{
  windupMs: number;
  strikeMs: number;
  recoveryMs: number;
  /** Includes one native50ms step of margin above the minimum visible lock. */
  lockLeadMs: number;
  heavy: boolean;
  engageRange: number;
  damage: number;
  /** Rest time begins after recovery, rather than at the warning. */
  cooldownMs: number;
  shape: MeleeStrikeShape;
}>;

function profile(windupMs: number, strikeMs: number, recoveryMs: number,
  engageRange: number, kind: MeleeStrikeShape['kind'], range: number,
  halfAngle: number, width = 0, heavy = false, cooldownMs = 900, damage = 12): MeleeAttackProfile {
  return Object.freeze({windupMs, strikeMs, recoveryMs, engageRange, damage, cooldownMs,
    lockLeadMs: heavy ? 250 : 170, heavy,
    shape: Object.freeze({kind, range, halfAngle, width})});
}

/** Short native strikes; player radius is added once by the intersection function. */
export const MELEE_ATTACKS: Readonly<Record<StandardEnemyId, MeleeAttackProfile>> = Object.freeze({
  skate: profile(360, 85, 370, 53, 'arc', 72, 1.22, 0, false, 500, 8),
  needle: profile(485, 80, 560, 88, 'line', 131, 0, 14, false, 820, 13),
  leech: profile(330, 95, 235, 44, 'cone', 64, .62, 0, false, 470, 8),
  blister: profile(625, 85, 400, 76, 'arc', 119, Math.PI, 0, false, 900, 16),
  reaper: profile(590, 130, 760, 77, 'arc', 119, 1.92, 0, true, 1090, 19),
  viper: profile(465, 80, 360, 79, 'line', 119, 0, 19, false, 1200, 13),
  harrier: profile(510, 100, 565, 96, 'cone', 119, .40, 0, false, 1030, 15),
  mortar: profile(530, 90, 490, 38, 'arc', 58, 1.12, 0, false, 1720, 9),
  quillback: profile(390, 70, 425, 42, 'line', 67, 0, 23, false, 1450, 10),
  siren: profile(510, 100, 640, 52, 'cone', 75, .88, 0, false, 1510, 11),
  bastion: profile(680, 140, 740, 62, 'arc', 101, 1.61, 0, true, 1250, 28),
  ram: profile(635, 115, 620, 75, 'line', 119, 0, 42, true, 1080, 25),
  mauler: profile(730, 130, 660, 68, 'cone', 102, 1.06, 0, true, 1130, 31),
  weaver: profile(565, 95, 515, 78, 'line', 105, 0, 28, false, 1150, 14),
  bell: profile(675, 105, 590, 52, 'arc', 81, 1.67, 0, true, 1390, 15),
  choir: profile(615, 115, 580, 48, 'cone', 78, .76, 0, false, 1310, 12),
  crawler: profile(320, 70, 280, 54, 'arc', 78, 50 * Math.PI / 180, 0, false, 350, 10),
  stalker: profile(460, 90, 650, 84, 'line', 130, 0, 24, false, 1000, 22),
  brute: profile(700, 120, 550, 62, 'arc', 92, 65 * Math.PI / 180, 0, true, 1100, 35),
  spitter: profile(400, 90, 420, 28, 'cone', 46, Math.PI / 4, 0, false, 1500, 10),
  carrier: profile(660, 120, 500, 46, 'cone', 70, 50 * Math.PI / 180, 0, true, 1100, 18),
});

export const MAULER_ENRAGED_WINDUP_MS = 540;
export const VIPER_RETRY_MS = 85;
export const VIPER_FOLLOWUP_MS = 345;
export const ELITE_MELEE_WINDUP_SCALE = .95;
export const ELITE_MELEE_RECOVERY_SCALE = .85;
export const MELEE_START_STAGGER_MS = 200;
export const ELITE_MELEE_DAMAGE_SCALE = 1.15;

/** Authored damage does not compound with depth scaling. Elites/champions gain 15%. */
export function calculateMeleeDamage(type: StandardEnemyId, elite = false): number {
  return MELEE_ATTACKS[type].damage * (elite ? ELITE_MELEE_DAMAGE_SCALE : 1);
}

function segmentDistanceSquared(x: number, y: number, bx: number, by: number): number {
  const lengthSquared = bx * bx + by * by;
  const t = lengthSquared ? Math.max(0, Math.min(1, (x * bx + y * by) / lengthSquared)) : 0;
  return (x - bx * t) ** 2 + (y - by * t) ** 2;
}

/** Exact circle versus sector/capsule overlap, shared by native strikes and bot counterplay. */
export function meleeStrikeContains(shape: MeleeStrikeShape, originX: number, originY: number,
  angle: number, x: number, y: number, radius = 0): boolean {
  if (!Number.isFinite(originX)||!Number.isFinite(originY)||!Number.isFinite(angle)||!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(radius)||radius < 0) return false;
  const dx = x - originX, dy = y - originY;
  const c = Math.cos(angle), s = Math.sin(angle);
  const forward = dx * c + dy * s, side = -dx * s + dy * c;
  if (shape.kind === 'line') {
    return segmentDistanceSquared(forward, side, shape.range, 0) <= (shape.width * .5 + radius) ** 2 + 1e-9;
  }
  const distance = Math.hypot(forward, side);
  const insideAngle = Math.abs(Math.atan2(side, forward)) <= shape.halfAngle;
  if (insideAngle && distance <= shape.range + radius) return true;
  const bx = Math.cos(shape.halfAngle) * shape.range;
  const by = Math.sin(shape.halfAngle) * shape.range;
  return Math.min(segmentDistanceSquared(forward, side, bx, by),
    segmentDistanceSquared(forward, side, bx, -by)) <= radius * radius;
}
