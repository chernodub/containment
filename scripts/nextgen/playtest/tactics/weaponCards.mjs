// Tactics for all 13 Weapon Evolution Cards. Every rule strictly checks hasBoon(s, id).
import { distance, angleTo, hasBoon, hasAmmo, gunReady, visibleEnemies, safeHazards, bestLegalMove, lane, noteCircuitHit } from './index.mjs';

export function move(s) {
  const enemies = visibleEnemies(s);
  if (!enemies.length) return undefined;
  const p = s.player;

  // Halo (plasma): pull spacing inside 85-115u so the 95u shock pulse connects.
  if (hasBoon(s, 'weapon-halo') && s.combat.weapon === 'plasma') {
    const nearest = [...enemies].sort((a, b) => distance(a, p) - distance(b, p))[0];
    if (nearest && distance(nearest, p) < 260 && s.combat.health > 45) {
      return bestLegalMove(s, c => {
        if (!safeHazards(s, c, 20)) return -1;
        return Math.max(0, 150 - Math.abs(distance(c, nearest) - 92) * 1.8) + (c.clear ? 25 : 0);
      });
    }
  }

  // Gravity / Fork / Hail (shotgun): pull desired spacing closer (125-160u).
  if ((hasBoon(s, 'weapon-gravity') || hasBoon(s, 'weapon-fork') || hasBoon(s, 'weapon-hail')) && s.combat.weapon === 'shotgun') {
    const nearest = [...enemies].sort((a, b) => distance(a, p) - distance(b, p))[0];
    if (nearest && distance(nearest, p) > 165 && distance(nearest, p) < 340) {
      return bestLegalMove(s, c => {
        if (!safeHazards(s, c, 20)) return -1;
        return Math.max(0, 120 - Math.abs(distance(c, nearest) - 140) * 1.5) + (c.clear ? 20 : 0);
      });
    }
  }

  return undefined;
}

export function aim(s, target) {
  const enemies = visibleEnemies(s).filter(e => e.clear);
  if (!enemies.length) return undefined;
  const p = s.player;
  const cur = s.combat.weapon;

  // Rime (pistol): pause 0.65s between shots so pistolPrecisionReady triggers freeze + scatter!
  if (hasBoon(s, 'weapon-rime') && cur === 'pistol' && !s.pistolPrecisionReady) {
    const meleeEmergency = enemies.some(e => e.meleePhase === 'windup' && distance(e, p) < 110);
    if (!meleeEmergency && target) {
      return { ...target, holdFire: true };
    }
  }

  // Flare (pistol): prefer burning enemies in clusters to detonate 92u blast.
  if (hasBoon(s, 'weapon-flare') && cur === 'pistol') {
    const burningCluster = enemies.filter(e => e.burning)
      .sort((a, b) => {
        const na = enemies.filter(o => o.id !== a.id && distance(o, a) <= 92).length;
        const nb = enemies.filter(o => o.id !== b.id && distance(o, b) <= 92).length;
        return nb - na || distance(a, p) - distance(b, p);
      })[0];
    if (burningCluster) return burningCluster;
  }

  // Circuit (rifle): alternate between two enemies within 340u so the beam arcs across intervening foes!
  if (hasBoon(s, 'weapon-circuit') && cur === 'rifle' && enemies.length >= 2) {
    const mem = s.tacticsMemory;
    const now = (s.elapsed ?? 0) * 1000;
    const prevId = mem?.lastCircuitTargetId;
    const prev = prevId !== undefined && now - (mem?.lastCircuitAt ?? -Infinity) < 1400
      ? enemies.find(e => e.id === prevId) : undefined;
    if (prev) {
      const alt = enemies.filter(e => e.id !== prev.id && distance(e, prev) <= 340)
        .sort((a, b) => {
          const sa = enemies.filter(o => lane(prev, o, angleTo(prev, a), distance(prev, a), 12 + (o.radius ?? 14))).length;
          const sb = enemies.filter(o => lane(prev, o, angleTo(prev, b), distance(prev, b), 12 + (o.radius ?? 14))).length;
          return sb - sa || distance(a, p) - distance(b, p);
        })[0];
      if (alt) { noteCircuitHit(s, alt.id); return alt; }
    }
    const chosen = target ?? enemies[0];
    if (chosen) noteCircuitHit(s, chosen.id);
    return undefined;
  }

  // Sleet (rifle): stick to front enemy with neighbors behind so 3 hits freeze + fan icicles.
  if (hasBoon(s, 'weapon-sleet') && cur === 'rifle') {
    const best = [...enemies].sort((a, b) => {
      const behind = e => enemies.filter(o => o.id !== e.id && lane(e, o, angleTo(p, e), 135, 65)).length;
      return behind(b) - behind(a) || distance(a, p) - distance(b, p);
    })[0];
    if (best) return best;
  }

  // Driver / Quake: prefer front enemy lined up down the thickest file.
  if ((hasBoon(s, 'weapon-driver') && cur === 'rifle') || (hasBoon(s, 'weapon-quake') && cur === 'rocket')) {
    const len = cur === 'rocket' ? 240 : 172;
    const best = [...enemies].filter(e => cur !== 'rocket' || distance(e, p) > 225).sort((a, b) => {
      const line = e => enemies.filter(o => o.id !== e.id && lane(e, o, angleTo(p, e), len, 45)).length;
      return line(b) - line(a) || distance(a, p) - distance(b, p);
    })[0];
    if (best) return best;
  }

  // Prism (plasma): prefer enemy with diagonal neighbors (±30°, 210u).
  if (hasBoon(s, 'weapon-prism') && cur === 'plasma') {
    const best = [...enemies].sort((a, b) => {
      const diag = e => {
        const ba = angleTo(p, e);
        return enemies.filter(o => o.id !== e.id && (lane(e, o, ba + 0.52, 210, 28) || lane(e, o, ba - 0.52, 210, 28))).length;
      };
      return diag(b) - diag(a) || distance(a, p) - distance(b, p);
    })[0];
    if (best) return best;
  }

  // Hail (shotgun): prioritize chilled enemies to 2-tap freeze.
  if (hasBoon(s, 'weapon-hail') && cur === 'shotgun') {
    const chilled = enemies.filter(e => e.chilled && distance(e, p) < 250)
      .sort((a, b) => distance(a, p) - distance(b, p))[0];
    if (chilled) return chilled;
  }

  return undefined;
}

export function weapon(s, desired, target) {
  const enemies = visibleEnemies(s);
  if (!enemies.length || !s.resources?.ammo) return undefined;
  const p = s.player;
  const near = Math.min(Infinity, ...enemies.map(e => distance(e, p)));

  // Pistol cards: Rime, Flare
  if ((hasBoon(s, 'weapon-rime') || hasBoon(s, 'weapon-flare')) && gunReady(s, 'pistol')) {
    if (hasBoon(s, 'weapon-rime') && enemies.some(e => e.clear && enemies.some(o => o.id !== e.id && distance(o, e) <= 145))) {
      return 'pistol';
    }
    if (hasBoon(s, 'weapon-flare') && (enemies.some(e => e.burning) || near >= 140)) {
      return 'pistol';
    }
  }

  // Shotgun cards: Gravity, Hail, Fork — expand engage range to 250u.
  if ((hasBoon(s, 'weapon-gravity') || hasBoon(s, 'weapon-hail') || hasBoon(s, 'weapon-fork')) &&
      hasAmmo(s, 'shotgun') && near < 250) {
    return 'shotgun';
  }

  // Plasma cards: Halo (close pack) & Prism (diagonal cluster).
  if (hasBoon(s, 'weapon-halo') && hasAmmo(s, 'plasma') &&
      (enemies.filter(e => distance(e, p) < 140).length >= 2 || desired === 'plasma')) {
    return 'plasma';
  }
  if (hasBoon(s, 'weapon-prism') && hasAmmo(s, 'plasma') && enemies.length >= 2 && near >= 150) {
    return 'plasma';
  }

  // Rifle cards: Circuit, Sleet, Fuse, Driver
  if ((hasBoon(s, 'weapon-circuit') || hasBoon(s, 'weapon-sleet') || hasBoon(s, 'weapon-fuse') || hasBoon(s, 'weapon-driver')) &&
      hasAmmo(s, 'rifle') && desired !== 'rocket' && desired !== 'plasma' && near >= 110) {
    return 'rifle';
  }

  // Rocket cards: Daybreak, Quake — keep strict self-blast guard (handled in policy.mjs).
  if ((hasBoon(s, 'weapon-daybreak') || hasBoon(s, 'weapon-quake')) && desired === 'rocket') {
    return 'rocket';
  }

  return undefined;
}
