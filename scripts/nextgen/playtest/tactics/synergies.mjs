// Core weapon infusions, 12 Division×Division cross-links, 4 Singulars, Division Reactions, and missing Ability Augments.
import { distance, angleTo, hasBoon, visibleEnemies, safeHazards, safeDashEnd, wallProbe, segDist, pointAt, bestLegalMove } from './index.mjs';

const WALL_SLAM_BOONS = ['breacher', 'brittle-impact', 'meteor-slam', 'ground-fault', 'demolition-protocol', 'seismic-impact'];

export function move(s, movement) {
  const enemies = visibleEnemies(s);
  if (!enemies.length) return undefined;
  const p = s.player;

  // Meltdown Core: close to 120-210u of largest cluster before overdrive expires.
  if (hasBoon(s, 'meltdown-core') && s.abilities?.overdrive?.active && (s.abilities.overdrive.activeRemainingMs ?? Infinity) <= 1200) {
    const center = enemies.sort((a, b) =>
      enemies.filter(o => distance(o, b) <= 260).length - enemies.filter(o => distance(o, a) <= 260).length)[0];
    if (center) {
      return bestLegalMove(s, c => {
        if (!safeHazards(s, c, 20)) return -1;
        return Math.max(0, 200 - Math.abs(distance(c, center) - 150));
      });
    }
  }

  // Live Wire: strafe laterally to sweep the 28u overload tether through enemies.
  if (hasBoon(s, 'live-wire') && s.abilities?.links?.length) {
    const link = s.abilities.links[0];
    const a = Math.atan2((link.y ?? link.endY ?? p.y) - p.y, (link.x ?? link.endX ?? p.x) - p.x);
    const tx = -Math.sin(a), ty = Math.cos(a);
    return bestLegalMove(s, c => {
      if (!(c.dx || c.dy) || !safeHazards(s, c, 20)) return -1;
      return Math.abs(c.dx * tx + c.dy * ty) * 90 + 10;
    });
  }

  // Reinforced Bulwark: stand on player side behind friendly barrier so shots pass through (+35% dmg + launch).
  if (hasBoon(s, 'reinforced-bulwark')) {
    const barrier = (s.abilities?.deployables ?? []).find(d => d.kind === 'barrier');
    const target = enemies.filter(e => e.clear).sort((a, b) => distance(a, p) - distance(b, p))[0];
    if (barrier && target) {
      const behind = pointAt(barrier, angleTo(target, barrier), 52);
      if (distance(p, behind) > 25 && distance(p, behind) < 260) {
        return bestLegalMove(s, c => safeHazards(s, c, 20) ? Math.max(0, 140 - distance(c, behind)) : -1);
      }
    }
  }

  // Breacher Core / wall-slam payoffs: reposition opposite a wall behind target (and close to <= 135u for breacher core).
  if (WALL_SLAM_BOONS.some(id => hasBoon(s, id))) {
    const primary = enemies.filter(e => e.clear).sort((a, b) => distance(a, p) - distance(b, p))[0];
    if (primary && distance(primary, p) < 360) {
      const closeBias = hasBoon(s, 'breacher') && distance(primary, p) > 135;
      return bestLegalMove(s, c => {
        if (!safeHazards(s, c, 22)) return -1;
        const slamHit = wallProbe(s, primary, angleTo(c, primary), 160).hit ? 45 : 0;
        const rangeGain = closeBias ? Math.max(0, 90 - Math.abs(distance(c, primary) - 125)) * 0.45 : 0;
        return slamHit + rangeGain;
      });
    }
  }

  return undefined;
}

export function aim(s, target) {
  const enemies = visibleEnemies(s).filter(e => e.clear);
  if (!enemies.length) return undefined;
  const p = s.player;

  // Arc Filament (Lightning Rod Core): works even WITHOUT ball-lightning! Shoot a second enemy so the rod bolt crosses the room.
  if (hasBoon(s, 'arc-filament') && s.handlingCharges?.rodId !== undefined && s.handlingCharges?.rodId !== null) {
    const rod = enemies.find(e => e.id === s.handlingCharges.rodId);
    if (rod) {
      const others = enemies.filter(e => e.id !== rod.id);
      if (others.length) {
        return [...others].sort((a, b) => {
          const sa = enemies.filter(o => o.id !== a.id && o.id !== rod.id && segDist(o, rod.x, rod.y, a.x, a.y) <= 22 + (o.radius ?? 14)).length;
          const sb = enemies.filter(o => o.id !== b.id && o.id !== rod.id && segDist(o, rod.x, rod.y, b.x, b.y) <= 22 + (o.radius ?? 14)).length;
          return sb - sa || distance(a, p) - distance(b, p);
        })[0];
      }
    }
  }

  // Hive Mind (3+ Arc reaction): shoot wired node to conduct to all other wired nodes.
  const wires = (s.evolutionVisuals ?? []).filter(v => v.kind === 'wire');
  if (wires.length >= 2) {
    const wired = enemies.find(e => wires.some(w => distance(w, e) < 24));
    if (wired) return wired;
  }

  // Frozen execution payoffs (thermal-shock, flashover, zero-kelvin, shard-harvest).
  if (['thermal-shock', 'flashover', 'zero-kelvin', 'shard-harvest'].some(id => hasBoon(s, id))) {
    const frozen = enemies.filter(e => e.frozen)
      .sort((a, b) => {
        const na = enemies.filter(o => o.id !== a.id && distance(o, a) <= 180).length;
        const nb = enemies.filter(o => o.id !== b.id && distance(o, b) <= 180).length;
        return nb - na || a.health - b.health;
      })[0];
    if (frozen) return frozen;
  }

  // Status-primer sequencing (cold-circuit, superconductor, live-fuse, plasma-arc, storm-network).
  if (['cold-circuit', 'superconductor', 'live-fuse', 'plasma-arc', 'storm-network'].some(id => hasBoon(s, id))) {
    const combo = enemies.find(e => e.shocked && !e.chilled && !e.burning)
      ?? enemies.find(e => (e.chilled || e.burning) && !e.shocked);
    if (combo) return combo;
  }

  // Launch-into-wall/status payoffs (brittle-impact, avalanche, meteor-slam, comet-trail, ground-fault, demolition-protocol).
  if (['brittle-impact', 'avalanche'].some(id => hasBoon(s, id))) {
    const chilled = enemies.find(e => e.chilled && wallProbe(s, e, angleTo(p, e), 160).hit) ?? enemies.find(e => e.chilled);
    if (chilled) return chilled;
  }
  if (['meteor-slam', 'comet-trail'].some(id => hasBoon(s, id))) {
    const burning = enemies.find(e => e.burning && wallProbe(s, e, angleTo(p, e), 160).hit) ?? enemies.find(e => e.burning);
    if (burning) return burning;
  }
  if (['ground-fault', 'demolition-protocol', 'short-circuit'].some(id => hasBoon(s, id))) {
    const walled = enemies.filter(e => wallProbe(s, e, angleTo(p, e), 160).hit)
      .sort((a, b) => distance(a, p) - distance(b, p))[0];
    if (walled) return walled;
  }

  // Firestorm: maintain burn on highest-HP surrounded target.
  if (hasBoon(s, 'firestorm')) {
    const surrounded = [...enemies].sort((a, b) => {
      const sa = enemies.filter(o => o.id !== a.id && distance(o, a) <= 95).length;
      const sb = enemies.filter(o => o.id !== b.id && distance(o, b) <= 95).length;
      return sb - sa || b.health - a.health;
    })[0];
    if (surrounded && enemies.filter(o => o.id !== surrounded.id && distance(o, surrounded) <= 95).length >= 1) {
      return surrounded;
    }
  }

  return undefined;
}

export function weapon() {
  return undefined;
}

export function dash(s) {
  const slot = s.abilities?.slots?.dash;
  if (!slot?.ready || s.combat.health <= 40) return undefined;
  const hasImpact = hasBoon(s, 'impact-thruster');
  const hasReserve = hasBoon(s, 'reserve-thruster') && (slot.charges ?? 0) >= 2;
  if (!hasImpact && !hasReserve) return undefined;
  const enemies = visibleEnemies(s).filter(e => distance(e, s.player) < 280);
  if (enemies.length < 2) return undefined;
  const reach = slot.id === 'afterburn' ? 240 : slot.id === 'evade' ? 130 : 150;
  let best, bestCount = 0;
  for (let i = 0; i < 12; i++) {
    const end = pointAt(s.player, i * Math.PI / 6, reach);
    if (!safeDashEnd(s, end)) continue;
    const count = enemies.filter(e => {
      const d = distance(e, end);
      return d >= 60 && d <= 135;
    }).length;
    if (count > bestCount) { bestCount = count; best = end; }
  }
  return bestCount >= 2 ? best : undefined;
}

export function keys(s, keys) {
  // Blitz Reset: spend a dash charge before Q so the refunded charge is never wasted.
  if (hasBoon(s, 'blitz-reset') && keys.includes('q') && !keys.includes('Shift')) {
    const dashSlot = s.abilities?.slots?.dash;
    if (dashSlot?.ready && dashSlot.maxCharges && dashSlot.charges === dashSlot.maxCharges) {
      keys.unshift('Shift');
    }
  }
}
