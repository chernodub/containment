// Tactics for all 6 Dash Fusions. Strictly gated on fusionOf(s) and 1250ms internal cooldown.
import { distance, pointAt, lane, fusionOf, visibleEnemies, safeDashEnd, wallProbe, noteFusionDash } from './index.mjs';

export function dash(s) {
  const pair = fusionOf(s);
  if (!pair) return undefined;
  const slot = s.abilities?.slots?.dash;
  if (!slot?.ready || s.combat.health <= 40) return undefined;
  const now = (s.elapsed ?? 0) * 1000;
  if (now - (s.tacticsMemory?.lastFusionDashAt ?? -Infinity) < 1250) return undefined;
  const enemies = visibleEnemies(s);
  if (enemies.length < 2) return undefined;
  const p = s.player;
  const reach = slot.id === 'afterburn' ? 240 : slot.id === 'evade' ? 130 : 150;

  if (pair === 'breacher-pyro') {
    // Blast Off pulls 150u around the START point; dash away from a close pack!
    const nearStart = enemies.filter(e => distance(e, p) <= 150).length;
    if (nearStart < 2) return undefined;
    let best, bestDist = -1;
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      const end = pointAt(p, a, reach);
      if (!safeDashEnd(s, end)) continue;
      const minD = Math.min(...enemies.map(e => distance(e, end)));
      if (minD > bestDist) { bestDist = minD; best = end; }
    }
    if (best) noteFusionDash(s);
    return best;
  }

  let best, bestScore = 0;
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8;
    const end = pointAt(p, a, reach);
    if (!safeDashEnd(s, end)) continue;
    let score = 0;
    if (pair === 'arc-cryo' || pair === 'arc-pyro') {
      const seeds = enemies.filter(e => distance(e, end) <= 175 && (!s.clearSight || s.clearSight(end, e)));
      if (seeds.length) {
        const bestCluster = Math.max(...seeds.map(seed =>
          1 + enemies.filter(o => o.id !== seed.id && distance(o, seed) <= 160).length));
        if (bestCluster >= 2) score = bestCluster;
      }
    } else if (pair === 'arc-breacher') {
      const hits = enemies.filter(e => lane(end, e, a, 325, 24 + (e.radius ?? 14))).length;
      if (hits >= 2) score = hits;
    } else if (pair === 'breacher-cryo') {
      const hits = enemies.filter(e => distance(e, end) <= 130);
      if (hits.length >= 2) {
        const wallBonus = hits.filter(e => wallProbe(s, e, a, 160).hit).length;
        score = hits.length + wallBonus * 0.7;
      }
    } else if (pair === 'cryo-pyro') {
      const hits = enemies.filter(e => distance(e, end) <= 148).length;
      if (hits >= 2) score = hits;
    }
    if (score > bestScore) { bestScore = score; best = end; }
  }
  if (best) noteFusionDash(s);
  return best;
}
