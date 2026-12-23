// Behavioral fingerprint, per-boon proc telemetry, and composite playstyle divergence score.
// Read-only observer: never mutates simulation state.

export const BEHAVIOR_AXES = [
  'movementPerSec',
  'closingRatio',
  'kitingRatio',
  'orbitingRatio',
  'medianEngageRange',
  'closeRangeShare',
  'dashRatePerMin',
  'dashTowardEnemyShare',
  'dashThroughEnemyShare',
  'weaponSwapsPerRoom',
  'earlyReloadRate',
  'emptyMagReloadRate',
  'tacticalPowerCastsPerMin',
  'wallSlamDamageShare',
];

// Minimum sigma floors (5% of typical feature scale) so near-constant baseline axes never explode z-scores.
const AXIS_EPSILON = {
  movementPerSec: 12,
  closingRatio: 0.05,
  kitingRatio: 0.05,
  orbitingRatio: 0.05,
  medianEngageRange: 18,
  closeRangeShare: 0.05,
  dashRatePerMin: 1.0,
  dashTowardEnemyShare: 0.05,
  dashThroughEnemyShare: 0.05,
  weaponSwapsPerRoom: 0.3,
  earlyReloadRate: 0.05,
  emptyMagReloadRate: 0.05,
  tacticalPowerCastsPerMin: 0.8,
  wallSlamDamageShare: 0.02,
};

const AXIS_SCALE = {
  movementPerSec: 300,
  closingRatio: 1,
  kitingRatio: 1,
  orbitingRatio: 1,
  medianEngageRange: 500,
  closeRangeShare: 1,
  dashRatePerMin: 30,
  dashTowardEnemyShare: 1,
  dashThroughEnemyShare: 1,
  weaponSwapsPerRoom: 15,
  earlyReloadRate: 1,
  emptyMagReloadRate: 1,
  tacticalPowerCastsPerMin: 20,
  wallSlamDamageShare: 1,
};

const median = values => {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!sorted.length) return 0;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

const percentile = (values, q) => {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!sorted.length) return 0;
  return sorted[Math.max(0, Math.min(sorted.length - 1, Math.ceil(sorted.length * q) - 1))];
};

const segDist = (px, py, ax, ay, bx, by) => {
  const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2)) : 0;
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
};

const mean = arr => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
const stddev = (arr, m) => arr.length > 1 ? Math.sqrt(arr.reduce((a, b) => a + (b - m) ** 2, 0) / (arr.length - 1)) : 0;

/** Instantiated once per simulation run. Collects tick-level and room-level movement/combat behavior. */
export function createBehaviorCollector() {
  let prevPos = null, prevWeapon = null, prevReloading = false, prevDashUses = 0;
  let roomActive = false;
  let combatRooms = 0;
  let totalCombatMs = 0;
  let totalDisplacement = 0;
  let totalTicks = 0, idleTicks = 0;
  let movingTicks = 0, closingTicks = 0, kitingTicks = 0, orbitingTicks = 0;
  const engageRanges = [];
  let closeTicks = 0, midTicks = 0, farTicks = 0;
  let dashCount = 0, dashToward = 0, dashThrough = 0;
  let weaponSwaps = 0;
  const weaponMs = { pistol: 0, rifle: 0, shotgun: 0, plasma: 0, rocket: 0 };
  let earlyReloads = 0, emptyReloads = 0;
  const boonRoomsOwned = new Map();
  const boonRoomsActive = new Map();
  let lastRoomBoons = [];
  let lastRoomStartDamage = {};
  let lastRoomStartSuit = {};
  let lastRoomStartProcs = {};
  let lastRoomStartEvolDmg = {};

  return {
    startRoom(ownedBoons, startStats = {}, startDiag = {}) {
      roomActive = true;
      prevPos = null;
      prevWeapon = null;
      prevReloading = false;
      prevDashUses = startStats.abilityUses?.dash ?? 0;
      lastRoomBoons = [...new Set(ownedBoons ?? [])];
      lastRoomStartDamage = { ...(startStats.damageByCard ?? {}) };
      lastRoomStartSuit = { ...(startStats.suitByCard ?? {}) };
      lastRoomStartProcs = { ...(startDiag.boonProcCounts ?? {}) };
      lastRoomStartEvolDmg = { ...(startDiag.evolutionDamage ?? {}) };
    },

    sampleTick({ player, target, firing, weapon, reloading, magazine, magazineCapacity, keys, enemies, stepMs, abilityUses }) {
      if (!roomActive || !player) return;
      const dtMs = Number.isFinite(stepMs) && stepMs > 0 ? stepMs : 100;
      totalCombatMs += dtMs;
      totalTicks++;

      if (weapon && Object.hasOwn(weaponMs, weapon)) {
        weaponMs[weapon] += dtMs;
        if (prevWeapon !== null && weapon !== prevWeapon) weaponSwaps++;
        prevWeapon = weapon;
      }

      if (keys?.includes('r') && !reloading && magazine > 0 && magazine < magazineCapacity) {
        earlyReloads++;
      }
      if (!prevReloading && reloading && magazine === 0) {
        emptyReloads++;
      }
      prevReloading = !!reloading;

      if (prevPos) {
        const dx = player.x - prevPos.x, dy = player.y - prevPos.y;
        const disp = Math.hypot(dx, dy);
        totalDisplacement += disp;
        if (disp < 2) {
          idleTicks++;
        } else {
          const ref = target && Number.isFinite(target.x) ? target
            : (enemies ?? []).filter(e => e.visible && e.health > 0)
              .sort((a, b) => Math.hypot(a.x - player.x, a.y - player.y) - Math.hypot(b.x - player.x, b.y - player.y))[0];
          if (ref) {
            const tx = ref.x - player.x, ty = ref.y - player.y;
            const td = Math.hypot(tx, ty);
            if (td > 1) {
              const dot = (dx * tx + dy * ty) / (disp * td);
              movingTicks++;
              if (dot > 0.45) closingTicks++;
              else if (dot < -0.45) kitingTicks++;
              else orbitingTicks++;
            }
          }
        }

        const curDashes = abilityUses?.dash ?? prevDashUses;
        if (curDashes > prevDashUses) {
          const newDashes = curDashes - prevDashUses;
          dashCount += newDashes;
          const visible = (enemies ?? []).filter(e => e.visible && e.health > 0);
          const nearest = visible.sort((a, b) => Math.hypot(a.x - prevPos.x, a.y - prevPos.y) - Math.hypot(b.x - prevPos.x, b.y - prevPos.y))[0];
          if (nearest && disp > 5) {
            const nd = Math.hypot(nearest.x - prevPos.x, nearest.y - prevPos.y) || 1;
            const dot = (dx * (nearest.x - prevPos.x) + dy * (nearest.y - prevPos.y)) / (disp * nd);
            if (dot > 0.35) dashToward += newDashes;
          }
          if (disp > 5 && visible.some(e => segDist(e.x, e.y, prevPos.x, prevPos.y, player.x, player.y) <= (e.radius ?? 14) + 22)) {
            dashThrough += newDashes;
          }
          prevDashUses = curDashes;
        }
      }
      prevPos = { x: player.x, y: player.y };

      if (firing && target && Number.isFinite(target.x)) {
        const d = Math.hypot(target.x - player.x, target.y - player.y);
        engageRanges.push(d);
        if (d < 160) closeTicks++;
        else if (d <= 320) midTicks++;
        else farTicks++;
      }
    },

    finishRoom(endStats = {}, endDiag = {}) {
      if (!roomActive) return;
      roomActive = false;
      combatRooms++;
      for (const id of lastRoomBoons) {
        boonRoomsOwned.set(id, (boonRoomsOwned.get(id) ?? 0) + 1);
        const dmgKey = `boon:${id}`;
        const dmgDelta = (endStats.damageByCard?.[dmgKey] ?? 0) - (lastRoomStartDamage[dmgKey] ?? 0);
        const suitDelta = (endStats.suitByCard?.[dmgKey] ?? 0) - (lastRoomStartSuit[dmgKey] ?? 0);
        const procDelta = (endDiag.boonProcCounts?.[dmgKey] ?? 0) - (lastRoomStartProcs[dmgKey] ?? 0)
          + (endDiag.boonProcCounts?.[id] ?? 0) - (lastRoomStartProcs[id] ?? 0);
        const evolDelta = (endDiag.evolutionDamage?.[id] ?? 0) - (lastRoomStartEvolDmg[id] ?? 0);
        if (dmgDelta > 0 || suitDelta > 0 || procDelta > 0 || evolDelta > 0) {
          boonRoomsActive.set(id, (boonRoomsActive.get(id) ?? 0) + 1);
        }
      }
    },

    finalize(finalStats = {}, diagTelemetry = {}, fusionKey = null, protocolTriggers = {}) {
      const combatSec = Math.max(0.001, totalCombatMs / 1000);
      const combatMin = combatSec / 60;
      const fireTotal = closeTicks + midTicks + farTicks;
      const reloadsTotal = earlyReloads + emptyReloads;
      const wpnMsTotal = Object.values(weaponMs).reduce((a, b) => a + b, 0) || 1;
      const uses = finalStats.abilityUses ?? {};
      const dealt = finalStats.damageDealt ?? {};
      const totalDmg = (dealt.weapon ?? 0) + (dealt.ability ?? 0) + (dealt.status ?? 0) + (dealt.boon ?? 0);
      const evolDmg = diagTelemetry.evolutionDamage ?? {};
      const procCounts = diagTelemetry.boonProcCounts ?? {};
      const controlMsMap = diagTelemetry.supportControlMs ?? {};
      const dmgCard = finalStats.damageByCard ?? {};
      const suitCard = finalStats.suitByCard ?? {};

      const sumByPrefix = prefix => Object.entries(evolDmg)
        .filter(([k]) => k.startsWith(prefix))
        .reduce((a, [, v]) => a + (Number.isFinite(v) ? v : 0), 0);

      const wallSlamDmg = (evolDmg['wall-slam'] ?? 0) + (dmgCard['boon:breacher'] ?? 0) + (dmgCard['boon:seismic-impact'] ?? 0);
      const fusionDmg = sumByPrefix('fusion:');
      const reactionDmg = sumByPrefix('reaction:');

      const metrics = {
        combatSeconds: combatSec,
        combatRooms,
        movementPerSec: totalDisplacement / combatSec,
        idleTimeShare: totalTicks ? idleTicks / totalTicks : 0,
        closingRatio: movingTicks ? closingTicks / movingTicks : 0,
        kitingRatio: movingTicks ? kitingTicks / movingTicks : 0,
        orbitingRatio: movingTicks ? orbitingTicks / movingTicks : 0,
        medianEngageRange: median(engageRanges),
        engageRangeP10: percentile(engageRanges, 0.1),
        engageRangeP90: percentile(engageRanges, 0.9),
        closeRangeShare: fireTotal ? closeTicks / fireTotal : 0,
        midRangeShare: fireTotal ? midTicks / fireTotal : 0,
        farRangeShare: fireTotal ? farTicks / fireTotal : 0,
        dashRatePerMin: (uses.dash ?? 0) / combatMin,
        dashTowardEnemyShare: dashCount ? dashToward / dashCount : 0,
        dashThroughEnemyShare: dashCount ? dashThrough / dashCount : 0,
        weaponSwapsPerRoom: combatRooms ? weaponSwaps / combatRooms : 0,
        earlyReloadRate: reloadsTotal ? earlyReloads / reloadsTotal : 0,
        emptyMagReloadRate: reloadsTotal ? emptyReloads / reloadsTotal : 0,
        abilityCastsPerMin: {
          dash: (uses.dash ?? 0) / combatMin,
          tactical: (uses.tactical ?? 0) / combatMin,
          power: (uses.power ?? 0) / combatMin,
          overdrive: (uses.overdrive ?? 0) / combatMin,
        },
        tacticalPowerCastsPerMin: ((uses.tactical ?? 0) + (uses.power ?? 0)) / combatMin,
        weaponTimeShares: Object.fromEntries(Object.entries(weaponMs).map(([k, v]) => [k, v / wpnMsTotal])),
        damageShares: {
          weapon: totalDmg ? (dealt.weapon ?? 0) / totalDmg : 0,
          ability: totalDmg ? (dealt.ability ?? 0) / totalDmg : 0,
          status: totalDmg ? (dealt.status ?? 0) / totalDmg : 0,
          boon: totalDmg ? (dealt.boon ?? 0) / totalDmg : 0,
          wallSlam: totalDmg ? wallSlamDmg / totalDmg : 0,
          fusion: totalDmg ? fusionDmg / totalDmg : 0,
          reaction: totalDmg ? reactionDmg / totalDmg : 0,
        },
        wallSlamDamageShare: totalDmg ? wallSlamDmg / totalDmg : 0,
      };

      const perBoonStats = {};
      const allKeys = new Set([
        ...boonRoomsOwned.keys(),
        ...Object.keys(procCounts).map(k => k.replace(/^boon:/, '')),
        ...Object.keys(evolDmg),
      ]);
      for (const id of allKeys) {
        if (id === 'weapon' || id === 'ability' || id === 'status' || id === 'boon') continue;
        const isGlobalDiag = id.startsWith('fusion:') || id.startsWith('reaction:') || id === 'wall-slam';
        const roomsOwned = boonRoomsOwned.get(id) ?? (isGlobalDiag ? combatRooms : 0);
        const roomsActive = boonRoomsActive.get(id) ?? 0;
        const cardDmg = dmgCard[`boon:${id}`] ?? 0;
        const eDmg = evolDmg[id] ?? 0;
        const totalDamage = cardDmg + eDmg;
        const totalSuitRestore = suitCard[`boon:${id}`] ?? 0;
        const procCount = Math.max((procCounts[`boon:${id}`] ?? 0) + (procCounts[id] ?? 0), protocolTriggers[id] ?? 0);
        const controlMs = Object.entries(controlMsMap)
          .filter(([k]) => k.endsWith(`:boon:${id}`))
          .reduce((a, [, v]) => a + v, 0);
        perBoonStats[id] = {
          roomsOwned,
          roomsActive,
          procCount,
          procPerMin: procCount / combatMin,
          totalDamage,
          damagePerRoom: roomsOwned ? totalDamage / roomsOwned : totalDamage,
          totalSuitRestore,
          controlMs,
        };
      }
      if (fusionKey && !perBoonStats[`fusion:${fusionKey}`]) {
        perBoonStats[`fusion:${fusionKey}`] = {
          roomsOwned: combatRooms,
          roomsActive: 0,
          procCount: 0,
          procPerMin: 0,
          totalDamage: 0,
          damagePerRoom: 0,
          totalSuitRestore: 0,
          controlMs: 0,
        };
      }

      const zeroProcCards = [...boonRoomsOwned.keys()].filter(id => {
        const s = perBoonStats[id];
        return s && s.roomsOwned >= 1 && s.procCount === 0 && s.totalDamage === 0 && s.totalSuitRestore === 0 && s.controlMs === 0;
      });

      const vector14 = Object.fromEntries(BEHAVIOR_AXES.map(axis => [axis, metrics[axis] ?? 0]));
      return { metrics, vector14, perBoonStats, zeroProcCards };
    },
  };
}

/** Extract the 14D vector from a report (or aggregate median across reports). */
export function extractBehaviorVector(report) {
  const b = report?.behavior;
  if (b?.vector14) return b.vector14;
  if (b?.metrics) return Object.fromEntries(BEHAVIOR_AXES.map(a => [a, b.metrics[a] ?? 0]));
  return null;
}

export function aggregateBehaviorVectors(reports) {
  const vectors = reports.map(extractBehaviorVector).filter(Boolean);
  if (!vectors.length) return null;
  return Object.fromEntries(BEHAVIOR_AXES.map(axis => [axis, median(vectors.map(v => v[axis] ?? 0))]));
}

export function computeBehaviorBaseline(reports) {
  const vectors = reports.map(extractBehaviorVector).filter(Boolean);
  if (!vectors.length) return null;
  const mu = {}, sigma = {};
  for (const axis of BEHAVIOR_AXES) {
    const vals = vectors.map(v => v[axis] ?? 0);
    const m = mean(vals);
    mu[axis] = m;
    sigma[axis] = Math.max(stddev(vals, m), AXIS_EPSILON[axis]);
  }
  return { mu, sigma, sampleCount: vectors.length };
}

export function computeDivergence(vectorOrReports, baseline) {
  const vector = Array.isArray(vectorOrReports) ? aggregateBehaviorVectors(vectorOrReports) : vectorOrReports;
  if (!vector || !baseline) return { divergenceScore: 0, cosineDistance: 0, dominantPlaystyleAxis: 'none', zScores: {} };
  const zScores = {};
  let sumSq = 0;
  let dominantAxis = 'none', dominantAbs = -1, dominantSign = '+';
  let dot = 0, normA = 0, normB = 0;

  for (const axis of BEHAVIOR_AXES) {
    const x = vector[axis] ?? 0;
    const mu = baseline.mu[axis] ?? 0;
    const sig = Math.max(baseline.sigma[axis] ?? AXIS_EPSILON[axis], AXIS_EPSILON[axis]);
    const z = (x - mu) / sig;
    zScores[axis] = z;
    sumSq += z * z;
    if (Math.abs(z) > dominantAbs) {
      dominantAbs = Math.abs(z);
      dominantAxis = axis;
      dominantSign = z >= 0 ? '+' : '-';
    }
    const scale = AXIS_SCALE[axis] || 1;
    const nx = Math.max(0, Math.min(1, x / scale));
    const nm = Math.max(0, Math.min(1, mu / scale));
    dot += nx * nm;
    normA += nx * nx;
    normB += nm * nm;
  }

  const divergenceScore = Math.sqrt(sumSq / BEHAVIOR_AXES.length);
  const cos = (normA > 0 && normB > 0) ? dot / Math.sqrt(normA * normB) : 1;
  return {
    divergenceScore,
    cosineDistance: Math.max(0, 1 - cos),
    dominantPlaystyleAxis: `${dominantSign}${dominantAxis}`,
    dominantZ: dominantSign === '+' ? dominantAbs : -dominantAbs,
    zScores,
  };
}

/** Standardized L2 distance between two behavioral groups (e.g. Handling Form A vs Form B). */
export function pairL2Distance(reportsA, reportsB, baseline) {
  const va = aggregateBehaviorVectors(reportsA);
  const vb = aggregateBehaviorVectors(reportsB);
  if (!va || !vb || !baseline) return { l2: 0, topAxis: 'none', topDeltaZ: 0 };
  let sumSq = 0, topAxis = 'none', topAbs = -1, topSigned = 0;
  for (const axis of BEHAVIOR_AXES) {
    const sig = Math.max(baseline.sigma[axis] ?? AXIS_EPSILON[axis], AXIS_EPSILON[axis]);
    const dz = ((va[axis] ?? 0) - (vb[axis] ?? 0)) / sig;
    sumSq += dz * dz;
    if (Math.abs(dz) > topAbs) { topAbs = Math.abs(dz); topAxis = axis; topSigned = dz; }
  }
  return { l2: Math.sqrt(sumSq / BEHAVIOR_AXES.length), topAxis: `${topSigned >= 0 ? '+' : '-'}${topAxis}`, topDeltaZ: topSigned };
}

/** Summarize behavioral fingerprints and zero-proc cards for balance-summary.mjs. */
export function behaviorSummary(reports, baselineReports = null) {
  const withBehavior = reports.filter(r => r.behavior?.metrics);
  if (!withBehavior.length) return null;
  const basePool = (baselineReports ?? reports).filter(r => r.behavior?.metrics);
  const baseline = computeBehaviorBaseline(basePool);
  const vector = aggregateBehaviorVectors(withBehavior);
  const divergence = computeDivergence(vector, baseline);

  const boonAgg = {};
  for (const r of withBehavior) {
    for (const [id, st] of Object.entries(r.behavior.perBoonStats ?? {})) {
      const a = boonAgg[id] ??= { roomsOwned: 0, roomsActive: 0, procCount: 0, totalDamage: 0, totalSuitRestore: 0, controlMs: 0 };
      a.roomsOwned += st.roomsOwned ?? 0;
      a.roomsActive += st.roomsActive ?? 0;
      a.procCount += st.procCount ?? 0;
      a.totalDamage += st.totalDamage ?? 0;
      a.totalSuitRestore += st.totalSuitRestore ?? 0;
      a.controlMs += st.controlMs ?? 0;
    }
  }
  const zeroProcCards = Object.entries(boonAgg)
    .filter(([, a]) => a.roomsOwned >= 1 && a.procCount === 0 && a.totalDamage === 0 && a.totalSuitRestore === 0 && a.controlMs === 0)
    .map(([id]) => id)
    .sort();

  return {
    runs: withBehavior.length,
    vector14: vector,
    divergenceScore: divergence.divergenceScore,
    cosineDistance: divergence.cosineDistance,
    dominantPlaystyleAxis: divergence.dominantPlaystyleAxis,
    zeroProcCards,
  };
}
