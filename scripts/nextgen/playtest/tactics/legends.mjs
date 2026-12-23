// Tactics for all 10 Legends. Every block strictly checks hasBoon(s, id).
import { distance, angleTo, hasBoon, hasAmmo, gunReady, visibleEnemies, safeHazards, safeDashEnd, pointAt, bestLegalMove } from './index.mjs';

const findVisuals = (s, kind) => (s.evolutionVisuals ?? []).filter(v => v.kind === kind);

export function move(s, movement) {
  const enemies = visibleEnemies(s);
  if (!enemies.length) return undefined;
  const p = s.player;

  // Time Debt: rush the weakest enemy while invulnerable.
  if (hasBoon(s, 'time-debt') && s.timeDebtMs > 0) {
    const weakest = [...enemies].filter(e => e.clear).sort((a, b) => (a.health + (a.armor ?? 0)) - (b.health + (b.armor ?? 0)))[0];
    if (weakest) {
      return bestLegalMove(s, c => 200 - distance(c, weakest));
    }
  }

  // Wrecking Ball: while weights orbit (86u ± 22u), orbit tangentially at ~86u around the pack.
  if (hasBoon(s, 'wrecking-ball') && findVisuals(s, 'orbit').length) {
    const nearest = [...enemies].sort((a, b) => distance(a, p) - distance(b, p))[0];
    if (nearest && distance(nearest, p) < 280) {
      const a = angleTo(nearest, p);
      const tx = -Math.sin(a), ty = Math.cos(a);
      return bestLegalMove(s, c => {
        if (!safeHazards(s, c, 20)) return -1;
        const d = distance(c, nearest);
        const ringScore = Math.max(0, 140 - Math.abs(d - 86) * 2.2);
        const tang = Math.abs((c.dx) * tx + (c.dy) * ty) * 60;
        return ringScore + tang + (c.dx || c.dy ? 25 : 0);
      });
    }
  }

  // Thunderhead: continuously strafe tangentially to trigger 260u travel lightning primes (dashes count 2x).
  if (hasBoon(s, 'thunderhead') && enemies.some(e => distance(e, p) < 540)) {
    const nearest = [...enemies].sort((a, b) => distance(a, p) - distance(b, p))[0];
    const base = angleTo(p, nearest);
    const tx = -Math.sin(base), ty = Math.cos(base);
    return bestLegalMove(s, c => {
      if (!(c.dx || c.dy) || !safeHazards(s, c, 22)) return -1;
      const dot = (c.dx * tx + c.dy * ty) / (Math.hypot(c.dx, c.dy) || 1);
      const distPenalty = Math.abs(distance(c, nearest) - 230) * 0.15;
      return 100 + Math.abs(dot) * 65 - distPenalty + (c.clear ? 20 : 0);
    });
  }

  // Phoenix: when the bird is returning, strafe laterally so its return path sweeps more enemies.
  if (hasBoon(s, 'phoenix')) {
    const bird = findVisuals(s, 'phoenix')[0];
    if (bird && bird.remainingMs < 1100) {
      const ba = angleTo(bird, p);
      const tx = -Math.sin(ba), ty = Math.cos(ba);
      return bestLegalMove(s, c => {
        if (!(c.dx || c.dy) || !safeHazards(s, c, 22)) return -1;
        const side = Math.abs(c.dx * tx + c.dy * ty) / (Math.hypot(c.dx, c.dy) || 1);
        return side * 80 + 20;
      });
    }
  }

  return undefined;
}

export function aim(s, target) {
  const enemies = visibleEnemies(s).filter(e => e.clear);
  if (!enemies.length) return undefined;
  const p = s.player;

  // Time Debt: strictly finish lowest HP+armor clear enemy to pay the debt inside 4s.
  if (hasBoon(s, 'time-debt') && s.timeDebtMs > 0) {
    return [...enemies].sort((a, b) => (a.health + (a.armor ?? 0)) - (b.health + (b.armor ?? 0)) || distance(a, p) - distance(b, p))[0];
  }

  // Black Hole: when 1 kill away from spawning well, finish a low-HP enemy inside a cluster.
  if (hasBoon(s, 'black-hole') && (s.tacticsMemory?.killsMod4 ?? 0) === 3) {
    const candidates = enemies.filter(e => e.health <= 95);
    if (candidates.length) {
      const best = [...candidates].sort((a, b) => {
        const na = enemies.filter(o => o.id !== a.id && distance(o, a) <= 172).length;
        const nb = enemies.filter(o => o.id !== b.id && distance(o, b) <= 172).length;
        return nb - na || a.health - b.health;
      })[0];
      if (best && enemies.filter(o => o.id !== best.id && distance(o, best) <= 172).length >= 1) return best;
    }
  }

  // Second Sun: prioritize finishing burning low-HP enemies, or shoot through an active Sun when enemies cluster near it!
  if (hasBoon(s, 'second-sun')) {
    const sun = findVisuals(s, 'sun')[0];
    if (sun) {
      const nearSun = enemies.filter(e => distance(e, sun) <= 150);
      if (nearSun.length >= 2) return nearSun.sort((a, b) => distance(a, sun) - distance(b, sun))[0];
    }
    const burningLow = enemies.filter(e => e.burning && e.health <= 110)
      .sort((a, b) => a.health - b.health || distance(a, p) - distance(b, p))[0];
    if (burningLow) return burningLow;
  }

  // Phoenix: on last 1-3 rounds, aim down the thickest enemy file so the firebird pierces more targets.
  if (hasBoon(s, 'phoenix') && s.combat.magazine > 0 && s.combat.magazine <= 3 && !s.combat.reloading) {
    let best, bestCount = 0;
    for (const e of enemies) {
      const a = angleTo(p, e);
      const dx = Math.cos(a), dy = Math.sin(a);
      const count = enemies.filter(o => {
        const x = o.x - p.x, y = o.y - p.y;
        return x * dx + y * dy >= 0 && Math.abs(x * dy - y * dx) <= 36 + (o.radius ?? 14);
      }).length;
      if (count > bestCount) { bestCount = count; best = e; }
    }
    if (best && bestCount >= 2) return best;
  }

  return undefined;
}

export function weapon(s, desired, target) {
  const enemies = visibleEnemies(s);
  if (!enemies.length) return undefined;
  const p = s.player;
  const cur = s.combat.weapon;

  // Time Debt: highest-DPS gun for guaranteed fast kill.
  if (hasBoon(s, 'time-debt') && s.timeDebtMs > 0) {
    if (target && distance(target, p) < 180 && gunReady(s, 'shotgun')) return 'shotgun';
    if (gunReady(s, 'rifle')) return 'rifle';
    if (gunReady(s, 'plasma')) return 'plasma';
    if (gunReady(s, 'shotgun')) return 'shotgun';
    return 'pistol';
  }

  // Ghost Gun: swap weapons when turret is down or almost expired to maintain uptime.
  if (hasBoon(s, 'ghost-gun') && enemies.some(e => distance(e, p) < 360)) {
    const turret = findVisuals(s, 'turret')[0];
    const now = (s.elapsed ?? 0) * 1000;
    const lastSwap = s.tacticsMemory?.lastSwapAt ?? -Infinity;
    if ((!turret || turret.remainingMs <= 250) && now - lastSwap >= 2600) {
      const order = cur === 'rifle' ? ['pistol', 'shotgun', 'plasma']
        : cur === 'pistol' ? ['rifle', 'shotgun', 'plasma']
        : ['rifle', 'pistol', 'plasma'];
      const next = order.find(w => w !== cur && gunReady(s, w) && hasAmmo(s, w));
      if (next) return next;
    }
  }

  return undefined;
}

export function dash(s) {
  if (!hasBoon(s, 'wrecking-ball')) return undefined;
  const slot = s.abilities?.slots?.dash;
  if (!slot?.ready || s.combat.health <= 38) return undefined;
  const orbits = findVisuals(s, 'orbit');
  if (orbits.length) return undefined; // Already orbiting.
  const enemies = visibleEnemies(s).filter(e => distance(e, s.player) < 260);
  if (enemies.length < 2) return undefined;
  const reach = slot.id === 'afterburn' ? 240 : slot.id === 'evade' ? 130 : 150;
  let best, bestScore = 0;
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    const end = pointAt(s.player, a, reach);
    if (!safeDashEnd(s, end)) continue;
    const nearOrbit = enemies.filter(e => {
      const d = distance(e, end);
      return d >= 55 && d <= 140;
    }).length;
    if (nearOrbit > bestScore) { bestScore = nearOrbit; best = end; }
  }
  return bestScore >= 2 ? best : undefined;
}

export function keys(s, keys) {
  const enemies = visibleEnemies(s);
  const slots = s.abilities?.slots;

  // Time Debt: dump ready abilities immediately to guarantee a kill.
  if (hasBoon(s, 'time-debt') && s.timeDebtMs > 0) {
    if (slots?.overdrive?.ready && !keys.includes('v')) keys.unshift('v');
    if (slots?.tactical?.ready && s.abilityAims?.tactical && !keys.includes('q')) keys.unshift('q');
    if (slots?.power?.ready && s.abilityAims?.power && !keys.includes('f')) keys.unshift('f');
    return;
  }

  // Phoenix: suppress early reload so magazines empty naturally and fire the returning bird!
  if (hasBoon(s, 'phoenix')) {
    const idx = keys.indexOf('r');
    if (idx >= 0 && s.combat.magazine > 0) keys.splice(idx, 1);
  }

  // Red Giant: stay below 65 HP or 0 armor longer (heal only <= 32 HP unless emergency) & cast OD eagerly when vulnerable,
  // or fire Tactical (Q) when OD is spent and charge is full for the 5-meteor barrage.
  if (hasBoon(s, 'red-giant')) {
    const vulnerable = s.combat.health <= 65 || (s.combat.armor ?? 0) === 0;
    if (s.combat.health > 32 && s.combat.health <= 65) {
      const eIdx = keys.indexOf('e');
      if (eIdx >= 0) keys.splice(eIdx, 1);
    }
    if (vulnerable && slots?.overdrive?.ready && !keys.includes('v') &&
        enemies.filter(e => distance(e, s.player) < 500).length >= 3) {
      keys.push('v');
    } else if (!slots?.overdrive?.ready && (slots?.overdrive?.charge ?? 0) >= 1 && slots?.tactical?.ready && !keys.includes('q')) {
      keys.push('q');
    }
  }

  // Frost Vault: early reload when banked kills >= 4 (or >= 2 near elites/packs) to unleash seeking shards.
  if (hasBoon(s, 'frost-vault') && !s.combat.reloading && s.combat.magazine < s.combat.magazineCapacity) {
    const banked = s.tacticsMemory?.killsSinceReload ?? 0;
    const nearThreat = enemies.some(e => distance(e, s.player) < 450 && (e.elite || e.type === 'brute' || enemies.length >= 3));
    const safeMelee = !enemies.some(e => e.meleePhase === 'windup' && distance(e, s.player) < 160);
    if (safeMelee && (banked >= 4 || (banked >= 2 && nearThreat)) && !keys.includes('r')) {
      keys.push('r');
    }
  }

  // Black Hole: toss grenade into an active gravity well if available.
  if (hasBoon(s, 'black-hole') && s.combat.grenades > 0 && s.combat.grenadeCooldownRemainingMs <= 0) {
    const well = findVisuals(s, 'well')[0];
    if (well && distance(well, s.player) >= 180 && !keys.includes('g')) {
      keys.push('g');
    }
  }

  // Mirror Self: cast tactical/power slightly more eagerly for 0.5s double echoes.
  if (hasBoon(s, 'mirror-self')) {
    const near = Math.min(Infinity, ...enemies.map(e => distance(e, s.player)));
    if (slots?.tactical?.ready && s.abilityAims?.tactical && near < 280 && !keys.includes('q')) keys.push('q');
    if (slots?.power?.ready && s.abilityAims?.power && enemies.length >= 2 && !keys.includes('f')) keys.push('f');
  }
}
