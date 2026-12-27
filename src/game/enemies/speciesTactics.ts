import type {StandardEnemyId} from './types';

export type Shooter = 'spitter' | 'mortar' | 'quillback';
export function shoots(type: string): type is Shooter {
  return type === 'spitter' || type === 'mortar' || type === 'quillback';
}
/** A Siren occupies a firing berth while its focused beam is charging. */
export function ranged(type: string) {
  return shoots(type) || type === 'siren';
}
export function swarms(type: string) {
  return type === 'crawler' || type === 'skate' || type === 'needle' || type === 'leech' || type === 'blister';
}
/** Bodies light enough for screen pressure, vent suction and pod rescue. */
export function lightHunter(type: string) {
  return swarms(type) || type === 'stalker' || type === 'viper' || type === 'harrier' || type === 'reaper';
}
/** Innate single-ally casters. An empowered Carrier uses its original, separate budget. */
export function supportsAlly(type: string) {
  return type === 'weaver' || type === 'choir';
}
export function plated(type: string) {
  return type === 'brute' || type === 'ram' || type === 'mauler' || type === 'bastion';
}

type Hunter = {
  id: number; type: StandardEnemyId; x: number; y: number;
  contactCooldownRemainingMs: number; armor: number; maxArmor: number;
};
type Target = { x: number; y: number; vx?: number; vy?: number; reloading?: boolean };
type Goal = {x:number; y:number};

/** Change the approach outside the last committed step. Return a candidate
 * only. The caller still routes around walls and owns all collision checks. */
export function huntingGoal(enemy: Hunter, player: Target, distance: number, clock: number, out: Goal): boolean {
  if (distance < 1 || distance > 420) return false;
  const dx = (player.x - enemy.x) / distance, dy = (player.y - enemy.y) / distance;
  const side = enemy.id % 2 ? 1 : -1;
  let flank: number, range: number;
  switch (enemy.type) {
    case 'skate':
      if (distance <= 76) return false;
      // Bank across the line of fire, then commit to the last body length.
      flank = Math.sin(clock * .006 + enemy.id * 2.4) * Math.min(115, distance * .66);
      range = Math.min(112, distance);
      break;
    case 'harrier': {
      // Cut off a running target. A reload is a cue to dive directly.
      if (distance <= 115 || player.reloading) return false;
      const vx = player.vx ?? 0, vy = player.vy ?? 0;
      const lead = Math.min(.56, distance / 320, 95 / (Math.hypot(vx,vy) || 1));
      out.x = player.x + vx * lead;
      out.y = player.y + vy * lead;
      return true;
    }
    case 'reaper':
      if (distance <= 96) return false;
      // The large claw advances on the inside of a clockwise spiral.
      flank = Math.min(133, distance * .82);
      range = Math.min(118, distance * .65);
      break;
    case 'needle':
      if (enemy.contactCooldownRemainingMs <= 310 || distance >= 152) return false;
      // Make room for a second run after the exposed recovery.
      range = -75;
      flank = side * 35;
      break;
    case 'viper':
      if (distance <= 106) return false;
      range = Math.min(88, distance);
      flank = 33 * Math.sin(clock * .011 + enemy.id);
      break;
    default: return false;
  }
  out.x = enemy.x + dx * range - dy * flank;
  out.y = enemy.y + dy * range + dx * flank;
  return true;
}

export function approachPace(enemy: Hunter, player: Target, distance: number) {
  switch (enemy.type) {
    case 'needle': return distance < 238 && !enemy.contactCooldownRemainingMs ? 1.53 : .86;
    case 'harrier': return player.reloading ? 1.74 : 1;
    case 'mauler': return enemy.maxArmor > 0 && !enemy.armor ? 1.72 : 1;
    case 'blister': return distance < 134 ? 1.22 : 1;
    default: return 1;
  }
}

type Lunge = {duration: number; reach: number; standOff: number};

/** The final planted foot or wing beat starts after the bearing locks.
 * Reach is centre travel. Stand-off leaves room for the authored weapon
 * beyond the body. Neither number expands the telegraphed strike. */
export const LUNGES: Partial<Record<StandardEnemyId, Lunge>> = {
  crawler: {duration: 116, reach: 33, standOff: 3},
  skate:   {duration: 148, reach: 37, standOff: 1},
  leech:   {duration: 120, reach: 24, standOff: 4},
  needle:  {duration: 150, reach: 75, standOff: 1},
  stalker: {duration: 155, reach: 40, standOff: 25},
  harrier: {duration: 165, reach: 71, standOff: 7},
  viper:   {duration: 136, reach: 65, standOff: 0},
  carrier: {duration: 155, reach: 21, standOff: 2},
  weaver:  {duration: 154, reach: 56, standOff: 4},
  bell:    {duration: 181, reach: 29, standOff: 1},
  choir:   {duration: 152, reach: 30, standOff: 1},
  spitter: {duration: 108, reach: 10, standOff: 0},
  mortar:  {duration: 137, reach: 15, standOff: 0},
  quillback:{duration: 124, reach: 20, standOff: 0},
  siren:   {duration: 141, reach: 30, standOff: 0},
  mauler:  {duration: 182, reach: 23, standOff: 7},
  ram:     {duration: 201, reach: 34, standOff: 7},
  bastion: {duration: 207, reach: 28, standOff: 4},
};

export function facingAngle(current: number | undefined, target: number, elapsedMs: number) {
  if (current === undefined) return target;
  const delta = Math.atan2(Math.sin(target-current), Math.cos(target-current));
  // Slow enough that a lateral dash can cross the shield without it snapping around.
  const limit = 1.65 * elapsedMs / 1000;
  return current + Math.min(limit, Math.max(-limit, delta));
}

export function guarded(enemy: {x:number; y:number; guardAngle?:number; armor:number; maxArmor:number; stunRemainingMs:number},
  from: Goal) {
  if (enemy.guardAngle === undefined || enemy.armor <= 0 || enemy.stunRemainingMs > 0) return false;
  const dx = from.x - enemy.x, dy = from.y - enemy.y;
  // Outer vanes break off at one and two thirds. The smaller central
  // crest protects a narrowing frontal cone until the final break.
  const remaining = enemy.armor/enemy.maxArmor;
  const edge = remaining > 2/3 ? .46 : remaining > 1/3 ? .66 : .86;
  return Math.cos(enemy.guardAngle)*dx + Math.sin(enemy.guardAngle)*dy > edge*Math.hypot(dx,dy);
}

export const RAM_STUN_MS = 1150;
export const QUILL_WINDUP_MS = 780;
export const QUILL_RADIUS = 5;
export const QUILL_SPEED = 302;
/** Symmetric gaps are intentional. The Quillback's centre lane stays safe. */
export const QUILL_ANGLES = [-.42, -.19, .19, .42] as const;
export const MORTAR_RADIUS = 62;
export const MORTAR_WINDUP_MS = 680;
export const MORTAR_DELAY_MS = 850;
export const MORTAR_POOL_SECONDS = 1.88;
