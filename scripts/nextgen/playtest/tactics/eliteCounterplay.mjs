// Active for ALL builds: PR #184 elite power counterplay (lance, ring, link, recovery punish).
import { keyboardDirection } from './keyboard.mjs';
import { distance, segDist, safeHazards } from './index.mjs';

const WALK_SPEED = 220;
const INPUT_MS = 1000 / 60;

const walkingSpeed = s => Math.max(WALK_SPEED, s.abilities?.dashing ? 0 : Math.hypot(s.player.vx ?? 0, s.player.vy ?? 0));

const activePowers = s => s.enemies.filter(e =>
  e.visible && e.health > 0 && e.elitePower &&
  (e.elitePower.phase === 'warning' || e.elitePower.phase === 'active'));

export function escape(s) {
  if (s.timeDebtMs > 0) return null; // Invulnerable during Time Debt window.
  const powers = activePowers(s);
  if (!powers.length) return null;
  const p = s.player, speed = walkingSpeed(s);
  const threatening = [];
  for (const e of powers) {
    const pw = e.elitePower;
    if (pw.id === 'lance' && pw.endX !== undefined && pw.endY !== undefined) {
      const half = (pw.width ?? 44) * 0.5 + 8;
      if (segDist(p, pw.x, pw.y, pw.endX, pw.endY) <= half) threatening.push(pw);
    } else if (pw.id === 'ring' && pw.innerRadius !== undefined && pw.outerRadius !== undefined) {
      const r = distance(p, pw);
      if (r >= pw.innerRadius - 6 && r <= pw.outerRadius + 6) threatening.push(pw);
    }
  }
  if (!threatening.length) return null;
  const primary = threatening.sort((a, b) => (a.remainingMs ?? 9999) - (b.remainingMs ?? 9999))[0];
  const legal = (s.candidates ?? []).filter(c => c.legal && (c.dx || c.dy));
  if (!legal.length) return null;
  let best, bestScore = -Infinity;
  for (const c of legal) {
    const {x: ux, y: uy} = keyboardDirection(c.dx, c.dy);
    const exitDist = 72;
    const end = { x: p.x + ux * exitDist, y: p.y + uy * exitDist };
    let clearAll = true, clearance = 0;
    for (const pw of threatening) {
      if (pw.id === 'lance') {
        const d = segDist(end, pw.x, pw.y, pw.endX, pw.endY);
        const half = (pw.width ?? 44) * 0.5 + 10;
        if (d <= half) clearAll = false;
        clearance += Math.min(d, 100);
      } else if (pw.id === 'ring') {
        const r = distance(end, pw);
        if (r >= pw.innerRadius - 6 && r <= pw.outerRadius + 6) clearAll = false;
        const mid = (pw.innerRadius + pw.outerRadius) * 0.5;
        clearance += Math.min(Math.abs(r - mid), 100);
      }
    }
    const walkable = exitDist / speed * 1000 + INPUT_MS <= (primary.remainingMs ?? Infinity);
    const hazPenalty = safeHazards(s, end, 20) ? 0 : -120;
    const meleePenalty = s.enemies.some(e => e.visible && e.meleePhase === 'windup' && distance(end, e) < 85) ? -140 : 0;
    const score = (clearAll ? 500 : 0) + (walkable ? 120 : 0) + clearance + hazPenalty + meleePenalty;
    if (score > bestScore) { bestScore = score; best = { candidate: c, needsDash: !walkable || !clearAll }; }
  }
  return best ?? null;
}

export function aim(s, target) {
  const visible = s.enemies.filter(e => e.visible && e.health > 0 && e.clear && !e.arrivalProtected && e.vulnerable !== false);
  if (!visible.length) return undefined;
  // Carrier link caster is highest priority to break shield on targetId.
  const linker = visible.find(e =>
    e.elitePower?.id === 'link' && (e.elitePower.phase === 'warning' || e.elitePower.phase === 'active'));
  if (linker) return linker;
  // Boost exposed recovery punish window after any elite power.
  const recovering = visible.filter(e => e.elitePower?.phase === 'recovery')
    .sort((a, b) => distance(a, s.player) - distance(b, s.player))[0];
  if (recovering && (!target || target.id < 0 ? false : distance(recovering, s.player) <= (s.weaponRange || 480))) {
    return recovering;
  }
  return undefined;
}

export function keys(s, keys) {
  const powers = activePowers(s);
  if (!powers.length) return;
  const slots = s.abilities?.slots;
  // Break active Carrier link with ready control (q, f, or ram dash).
  const linker = powers.find(e => e.elitePower.id === 'link' && e.clear && distance(e, s.player) < 280);
  if (linker) {
    if (slots?.tactical?.ready && !keys.includes('q') && s.abilityAims?.tactical?.targets?.includes(linker.id)) {
      keys.push('q');
    } else if (slots?.power?.ready && !keys.includes('f') && s.abilityAims?.power?.targets?.includes(linker.id)) {
      keys.push('f');
    }
  }
  // Interpose Bulwark or Glacier against active lance warning.
  const lance = powers.find(e => e.elitePower.id === 'lance' && e.elitePower.phase === 'warning' &&
    e.elitePower.endX !== undefined && segDist(s.player, e.elitePower.x, e.elitePower.y, e.elitePower.endX, e.elitePower.endY) <= ((e.elitePower.width ?? 44) * 0.5 + 8));
  if (lance && ['bulwark', 'glacier'].includes(slots?.power?.id) && slots?.power?.ready &&
      s.abilityAims?.power && !keys.includes('f')) {
    keys.push('f');
  }
}
