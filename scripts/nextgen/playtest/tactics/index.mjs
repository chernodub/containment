// Playstyle-aware bot tactics dispatcher (legends, dash fusions, weapon cards, synergies, elite counterplay).
// Every perk hook strictly gates on s.build ownership and reads only observable snapshot state.
import * as eliteCounterplay from './eliteCounterplay.mjs';
import * as legends from './legends.mjs';
import * as fusions from './fusions.mjs';
import * as weaponCards from './weaponCards.mjs';
import * as synergies from './synergies.mjs';

export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const angleTo = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
export const pointAt = (p, angle, dist) => ({ x: p.x + Math.cos(angle) * dist, y: p.y + Math.sin(angle) * dist });
export const axis = (p, t, a) => {
  const x = t.x - p.x, y = t.y - p.y, c = Math.cos(a), q = Math.sin(a);
  return [x * c + y * q, Math.abs(x * q - y * c)];
};
export const lane = (p, t, a, length, halfWidth) => {
  const [along, across] = axis(p, t, a);
  return along >= 0 && along <= length && across <= halfWidth;
};
export const cone = (p, t, a, reach, halfDeg) =>
  distance(p, t) <= reach && axis(p, t, a)[0] >= distance(p, t) * Math.cos(halfDeg * Math.PI / 180);

export const visibleEnemies = s =>
  s.enemies.filter(e => e.visible && e.health > 0 && !e.arrivalProtected && e.vulnerable !== false);

export const hasBoon = (s, id) => !!s.build?.mutations?.includes(id);

export const hasAmmo = (s, id) => {
  const slot = s.resources?.ammo?.[id];
  return !!slot && (slot.magazine > 0 || slot.reserve > 0);
};
export const gunReady = (s, id) => {
  const slot = s.resources?.ammo?.[id];
  return !!slot && slot.magazine > 0 && !s.reloadingWeapons?.includes(id);
};

export const safeHazards = (s, p, pad = 24) =>
  !s.hazards?.some(h => h.visible !== false && h.kind !== 'melee-warning' && distance(p, h) < h.radius + pad);

export const safeDashEnd = (s, p) =>
  !!s.clearDashLanding?.(p) && safeHazards(s, p, 24) &&
  !s.enemies.some(e => e.visible && e.meleePhase === 'windup' && distance(p, e) < 120);

export function wallProbe(s, origin, angle, maxDist = 160) {
  if (typeof s.wallProbe === 'function') return s.wallProbe(origin, angle, maxDist);
  if (typeof s.clearSight !== 'function') return { dist: maxDist, hit: false, point: pointAt(origin, angle, maxDist) };
  if (s.clearSight(origin, pointAt(origin, angle, maxDist))) {
    return { dist: maxDist, hit: false, point: pointAt(origin, angle, maxDist) };
  }
  let lo = 0, hi = maxDist;
  for (let i = 0; i < 8; i++) {
    const mid = (lo + hi) * 0.5;
    if (s.clearSight(origin, pointAt(origin, angle, mid))) lo = mid;
    else hi = mid;
  }
  const dist = Math.max(0, lo - 4);
  return { dist, hit: true, point: pointAt(origin, angle, dist) };
}

export function fusionOf(s) {
  const kit = s.build?.kit;
  const mutations = s.build?.mutations ?? [];
  if (!kit && !mutations.length) return undefined;
  if (s.evolutionFusion) return s.evolutionFusion;
  // Fallback: compute from observable kit divisions + owned boon prefixes if not provided.
  const counts = s.evolutionCounts;
  if (!counts) return undefined;
  const leaders = Object.keys(counts).filter(k => counts[k] > 0).sort((a, b) => counts[b] - counts[a]).slice(0, 2);
  return leaders.length === 2 ? [...leaders].sort().join('-') : undefined;
}

export function updateTacticsMemory(s) {
  const mem = s.tacticsMemory;
  if (!mem) return;
  const kills = s.stats?.kills?.total ?? mem.lastKills ?? 0;
  if (mem.lastKills === undefined) mem.lastKills = kills;
  const delta = Math.max(0, kills - mem.lastKills);
  if (delta > 0) {
    mem.killsSinceReload = Math.min(6, (mem.killsSinceReload ?? 0) + delta);
    mem.killsMod4 = ((mem.killsMod4 ?? 0) + delta) % 4;
    mem.lastKills = kills;
  }
  const reloading = !!s.combat?.reloading;
  if (mem.wasReloading && !reloading) {
    mem.killsSinceReload = 0;
  }
  mem.wasReloading = reloading;
  const weapon = s.combat?.weapon;
  if (weapon && weapon !== mem.lastWeapon) {
    mem.lastWeapon = weapon;
    mem.lastSwapAt = (s.elapsed ?? 0) * 1000;
  }
}

export function noteCircuitHit(s, targetId) {
  const mem = s.tacticsMemory;
  if (!mem || !Number.isFinite(targetId)) return;
  mem.lastCircuitTargetId = targetId;
  mem.lastCircuitAt = (s.elapsed ?? 0) * 1000;
}

export function noteFusionDash(s) {
  const mem = s.tacticsMemory;
  if (mem) mem.lastFusionDashAt = (s.elapsed ?? 0) * 1000;
}

export const segDist = (p, ax, ay, bx, by) => {
  const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.y - ay) * dy) / len2)) : 0;
  return Math.hypot(p.x - (ax + dx * t), p.y - (ay + dy * t));
};

export const bestLegalMove = (s, score) => {
  let best, highest = 0;
  for (const c of s.candidates ?? []) {
    if (!c.legal) continue;
    const value = score(c);
    if (value > highest) { highest = value; best = c; }
  }
  return best;
};

export const tacticsEscape = s => eliteCounterplay.escape(s);

export function tacticsMove(s, movement) {
  updateTacticsMemory(s);
  return legends.move(s, movement)
    ?? weaponCards.move(s, movement)
    ?? synergies.move(s, movement);
}

export function tacticsAim(s, target) {
  updateTacticsMemory(s);
  return eliteCounterplay.aim(s, target)
    ?? legends.aim(s, target)
    ?? weaponCards.aim(s, target)
    ?? synergies.aim(s, target);
}

export function tacticsWeapon(s, desired, target) {
  updateTacticsMemory(s);
  return legends.weapon(s, desired, target)
    ?? weaponCards.weapon(s, desired, target)
    ?? synergies.weapon(s, desired, target);
}

export function tacticsDash(s) {
  updateTacticsMemory(s);
  return fusions.dash(s)
    ?? legends.dash(s)
    ?? synergies.dash(s);
}

export function tacticsKeys(s, keys, target) {
  updateTacticsMemory(s);
  eliteCounterplay.keys(s, keys, target);
  legends.keys(s, keys, target);
  synergies.keys(s, keys, target);
}
