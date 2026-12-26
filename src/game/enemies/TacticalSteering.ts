/**
 * Deterministic 16-ray context steering for standard enemies.
 *
 * Pure gameplay math: no Three.js, no DOM, no wall clock and no `Math.random()`.
 * Every call reuses the module-level scratch buffers below and writes its result
 * into the caller-supplied `out` object, so steering performs zero heap
 * allocations per call.
 */
import { swarms, plated } from './speciesTactics';
import type { StandardEnemyId } from './types';

/** A hazard the actor should avoid: a room hazard or a player-placed zone. */
export type TacticalHazard = {
  x: number;
  y: number;
  x2: number;
  y2: number;
  /** Effective hazard radius (half-width for strips). */
  radius: number;
  isStrip: boolean;
  /** 0..1 base severity. */
  severity: number;
  /** True for environmental room hazards (steam vents, live conduits); false for player ability zones/pylons. */
  roomHazard: boolean;
};

/** The steering view of a single enemy. */
export type SteerActor = {
  readonly id: number;
  readonly type: StandardEnemyId;
  readonly fodder?: true;
  readonly elite: boolean;
  readonly champion?: 'warden' | 'matron';
  readonly lesson?: 'crawler' | 'brute' | 'stalker';
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly speed: number;
  readonly armor: number;
  readonly velocityX: number;
  readonly velocityY: number;
  prevSteerSlot?: number;
};

/** One nearby enemy considered for separation and anchored-attacker avoidance. */
export type SteerNeighborEntry = {
  readonly enemy: {
    readonly id: number;
    readonly x: number;
    readonly y: number;
    readonly radius: number;
    readonly velocityX: number;
    readonly velocityY: number;
    readonly speed: number;
    readonly meleePhase: string;
    readonly windupMs: number;
    readonly chargeMs: number;
    readonly pod?: boolean;
  };
};

/** Steering result written into `SteerContext.out`. */
export type SteerOutput = {
  dirX: number;
  dirY: number;
  slot: number;
};

/** Per-call inputs for {@link solveContextSteering}. */
export type SteerContext = {
  goalDirX: number;
  goalDirY: number;
  goalDistance: number;
  /** Tangential curve bias (-0.45..+0.45): positive = counter-clockwise, negative = clockwise around goalDir. */
  lateralBias: number;
  playerX: number;
  playerY: number;
  playerAngle: number;
  playerFiring: boolean;
  drillsActive: boolean;
  hazards: readonly TacticalHazard[];
  hazardCount: number;
  neighbors: readonly SteerNeighborEntry[];
  neighborCount: number;
  /** Swept movement probe from actor's current (x, y) to (toX, toY). */
  canStep: (toX: number, toY: number) => boolean;
  out: SteerOutput;
};

const RAY_COUNT = 16;
const RAY_INDEX_MASK = RAY_COUNT - 1;
const RAY_STEP_RAD = Math.PI / 8;

/** Unit-vector ray directions, precomputed once at module load. */
const COS_16 = new Float64Array(RAY_COUNT);
const SIN_16 = new Float64Array(RAY_COUNT);

for (let i = 0; i < RAY_COUNT; i += 1) {
  COS_16[i] = Math.cos(i * RAY_STEP_RAD);
  SIN_16[i] = Math.sin(i * RAY_STEP_RAD);
}

/** Scratch: desirability of each ray toward the goal and its bias terms. */
const INTEREST = new Float64Array(RAY_COUNT);
/** Scratch: accumulated danger per ray (hazards, neighbours, muzzle line, obstacles). */
const DANGER = new Float64Array(RAY_COUNT);
/** Scratch: final per-ray score after danger and hysteresis. */
const MASK = new Float64Array(RAY_COUNT);
/** Scratch: 1 when a ray's probe end point is blocked. */
const BLOCKED = new Uint8Array(RAY_COUNT);

/** Probe distance bounds for open-space and hazard sampling. */
const PROBE_MIN = 16;
const PROBE_MAX = 42;
/** Scripted lessons and drills walk straight at the goal for at most this distance. */
const SCRIPTED_STEP = 24;
/** Extra padding added to a hazard's radius when deciding whether it can affect a point. */
const HAZARD_REACH_PAD = 14;
/** Upper bound on the summed hazard penalty at one point. */
const HAZARD_TOTAL_CAP = 1.5;
/** Upper bound on the danger a single hazard contributes to one ray. */
const HAZARD_DANGER_CAP = 0.78;
/** Hazard penalty above which an actor already inside a hazard steers toward its edge. */
const HAZARD_ESCAPE_MIN = 0.15;
const HAZARD_ESCAPE_GAIN = 0.55;
/** Prediction horizon for neighbour positions, in seconds. */
const NEIGHBOR_PREDICT_S = 0.22;
/** Extra separation distance beyond the two bodies' radii. */
const NEIGHBOR_SEP_PAD = 34;
const NEIGHBOR_ALIGN_MIN = 0.25;
const NEIGHBOR_DANGER_CAP = 0.92;
const NEIGHBOR_WEIGHT_ANCHORED = 0.76;
const NEIGHBOR_WEIGHT_MOVING = 0.42;
/** Marine muzzle-line rules: range band, cone half-angle cosine, and ray alignment. */
const MUZZLE_MIN_RANGE = 110;
const MUZZLE_MAX_RANGE = 420;
const MUZZLE_CONE_COS = 0.91;
const MUZZLE_RAY_ALIGN = 0.85;
const MUZZLE_DANGER = 0.28;
const MUZZLE_DANGER_FODDER = 0.1;
/** Danger assigned to a blocked ray and added to its immediate neighbours. */
const BLOCKED_DANGER = 1;
const CORNER_DANGER = 0.18;
/** Goal-ray danger above this triggers a full obstacle probe. */
const GOAL_DANGER_PROBE = 0.15;
/** Hysteresis multipliers for keeping the previously chosen slot. */
const HYSTERESIS_SAME = 1.18;
const HYSTERESIS_ADJACENT = 1.07;
/** Blend weight of the two slots flanking the best slot. */
const BLEND_FLANK = 0.65;

/**
 * Relative weight of a hazard for a given enemy role.
 *
 * Room hazards are avoided strongly by specialists; player zones are
 * avoided by specialists and detoured around by crawlers and brutes, while
 * fodder push straight through so player area damage still lands.
 */
export function roleHazardWeight(type: StandardEnemyId, fodder: boolean, roomHazard: boolean): number {
  if (roomHazard) {
    return fodder ? 0.45 : 0.8;
  }
  if (fodder) {
    return 0.1;
  }
  if (!swarms(type) && !plated(type)) {
    return 0.82;
  }
  // Swarm bodies and plated fronts tolerate a short detour.
  return 0.3;
}

/**
 * Total hazard penalty at a world point, clamped to `HAZARD_TOTAL_CAP`.
 *
 * Each hazard contributes `weight * severity * (1 - dist / reach)` when the
 * point lies within `reach = radius + bodyRadius + pad`. Strips use distance
 * to their finite segment; other hazards use distance to their centre.
 */
export function hazardPenaltyAtPoint(
  x: number,
  y: number,
  bodyRadius: number,
  hazards: readonly TacticalHazard[],
  hazardCount: number,
  type: StandardEnemyId,
  fodder: boolean,
): number {
  let total = 0;

  for (let i = 0; i < hazardCount; i += 1) {
    const h = hazards[i];
    const reach = h.radius + bodyRadius + HAZARD_REACH_PAD;
    let dist: number;

    if (h.isStrip) {
      const abx = h.x2 - h.x;
      const aby = h.y2 - h.y;
      const lenSq = abx * abx + aby * aby;
      let t = lenSq > 1e-9 ? ((x - h.x) * abx + (y - h.y) * aby) / lenSq : 0;
      if (t < 0) {
        t = 0;
      } else if (t > 1) {
        t = 1;
      }
      const cx = h.x + abx * t - x;
      const cy = h.y + aby * t - y;
      dist = Math.sqrt(cx * cx + cy * cy);
    } else {
      const dx = x - h.x;
      const dy = y - h.y;
      dist = Math.sqrt(dx * dx + dy * dy);
    }

    if (dist < reach) {
      const weight = roleHazardWeight(type, fodder, h.roomHazard);
      total += weight * h.severity * (1 - dist / reach);
    }
  }

  return Math.min(HAZARD_TOTAL_CAP, total);
}

/**
 * Maps a direction to the nearest of the 16 ray slots (slot 0 = +x, counter-clockwise).
 */
function slotForDirection(dirX: number, dirY: number): number {
  const turns = Math.atan2(dirY, dirX) / (Math.PI * 2);
  return Math.round(((turns % 1) + 1) * RAY_COUNT) & RAY_INDEX_MASK;
}

/** Writes goal interest per ray and clears danger. */
function populateInterest(ctx: SteerContext): void {
  const gx = ctx.goalDirX;
  const gy = ctx.goalDirY;
  const perpX = -gy;
  const perpY = gx;
  const bias = ctx.lateralBias;
  const biasSign = Math.sign(bias);
  const biasMagnitude = Math.abs(bias) * 0.45;

  for (let i = 0; i < RAY_COUNT; i += 1) {
    const cx = COS_16[i];
    const sy = SIN_16[i];
    const dot = cx * gx + sy * gy;

    let interest = 0.03;
    if (dot > -0.45) {
      const t = (dot + 0.45) / 1.45;
      interest = 0.04 + 0.96 * t * t;
    }
    if (bias !== 0) {
      interest += Math.max(0, (cx * perpX + sy * perpY) * biasSign) * biasMagnitude;
    }

    INTEREST[i] = interest;
    DANGER[i] = 0;
  }
}

/** Adds hazard danger on rays that lead into worse ground, and steers out of hazards. */
function addHazardDanger(actor: SteerActor, ctx: SteerContext, probeDist: number): void {
  const fodder = !!actor.fodder;
  const herePenalty = hazardPenaltyAtPoint(
    actor.x,
    actor.y,
    actor.radius,
    ctx.hazards,
    ctx.hazardCount,
    actor.type,
    fodder,
  );

  for (let i = 0; i < RAY_COUNT; i += 1) {
    const px = actor.x + COS_16[i] * probeDist;
    const py = actor.y + SIN_16[i] * probeDist;
    const penalty = hazardPenaltyAtPoint(px, py, actor.radius, ctx.hazards, ctx.hazardCount, actor.type, fodder);

    if (penalty > herePenalty) {
      DANGER[i] = Math.max(DANGER[i], Math.min(HAZARD_DANGER_CAP, penalty));
    } else if (herePenalty > HAZARD_ESCAPE_MIN && penalty < herePenalty) {
      const dot = COS_16[i] * ctx.goalDirX + SIN_16[i] * ctx.goalDirY;
      if (dot > -0.25) {
        const forwardWeight = 0.45 + 0.55 * Math.max(0, dot);
        INTEREST[i] += (herePenalty - penalty) * HAZARD_ESCAPE_GAIN * forwardWeight;
      }
    }
  }
}

/** Adds predictive separation danger from nearby enemies, stronger for anchored attackers. */
function addNeighborDanger(actor: SteerActor, ctx: SteerContext): void {
  for (let n = 0; n < ctx.neighborCount; n += 1) {
    const other = ctx.neighbors[n].enemy;
    if (other.id === actor.id) {
      continue;
    }

    const ox = other.x + other.velocityX * NEIGHBOR_PREDICT_S;
    const oy = other.y + other.velocityY * NEIGHBOR_PREDICT_S;
    const dx = ox - actor.x;
    const dy = oy - actor.y;
    const dist = Math.hypot(dx, dy);
    const sepReach = actor.radius + other.radius + NEIGHBOR_SEP_PAD;
    if (dist < 1e-4 || dist >= sepReach) {
      continue;
    }

    const ux = dx / dist;
    const uy = dy / dist;
    const anchored =
      other.meleePhase !== 'approach' || other.windupMs > 0 || other.chargeMs > 0 || other.pod === true;
    const closeness = 1 - dist / sepReach;
    const weight = anchored ? NEIGHBOR_WEIGHT_ANCHORED : NEIGHBOR_WEIGHT_MOVING;

    for (let i = 0; i < RAY_COUNT; i += 1) {
      const align = COS_16[i] * ux + SIN_16[i] * uy;
      if (align > NEIGHBOR_ALIGN_MIN) {
        const add = weight * closeness * ((align - NEIGHBOR_ALIGN_MIN) / (1 - NEIGHBOR_ALIGN_MIN));
        DANGER[i] = Math.min(NEIGHBOR_DANGER_CAP, DANGER[i] + add);
      }
    }
  }
}

/** Penalises rays running along the marine's barrel while the marine is firing at this actor. */
function addMuzzleDanger(actor: SteerActor, ctx: SteerContext): void {
  const pdx = actor.x - ctx.playerX;
  const pdy = actor.y - ctx.playerY;
  const pDist = Math.hypot(pdx, pdy);
  if (!(pDist > MUZZLE_MIN_RANGE && pDist < MUZZLE_MAX_RANGE)) {
    return;
  }

  const aimCos = Math.cos(ctx.playerAngle);
  const aimSin = Math.sin(ctx.playerAngle);
  const inCone = (pdx * aimCos + pdy * aimSin) / pDist;
  if (inCone <= MUZZLE_CONE_COS) {
    return;
  }

  const penalty = actor.fodder ? MUZZLE_DANGER_FODDER : MUZZLE_DANGER;
  for (let i = 0; i < RAY_COUNT; i += 1) {
    if (Math.abs(COS_16[i] * aimCos + SIN_16[i] * aimSin) > MUZZLE_RAY_ALIGN) {
      DANGER[i] = Math.min(1, DANGER[i] + penalty);
    }
  }
}

/**
 * Marks blocked rays and their corner neighbours as dangerous.
 *
 * A cheap check probes the five rays nearest the goal first. The full 16-ray
 * probe only runs when one of those is blocked or the goal ray is already dangerous.
 */
function probeObstacles(actor: SteerActor, ctx: SteerContext, probeDist: number, goalSlot: number): void {
  BLOCKED.fill(0);

  let nearBlocked = false;
  for (let k = -2; k <= 2; k += 1) {
    const i = (goalSlot + k) & RAY_INDEX_MASK;
    if (!ctx.canStep(actor.x + COS_16[i] * probeDist, actor.y + SIN_16[i] * probeDist)) {
      BLOCKED[i] = 1;
      nearBlocked = true;
    }
  }

  const leftGoal = (goalSlot + RAY_COUNT - 1) & RAY_INDEX_MASK;
  const rightGoal = (goalSlot + 1) & RAY_INDEX_MASK;
  if (
    !nearBlocked &&
    ctx.lateralBias === 0 &&
    ctx.hazardCount === 0 &&
    DANGER[goalSlot] <= GOAL_DANGER_PROBE &&
    DANGER[leftGoal] <= GOAL_DANGER_PROBE &&
    DANGER[rightGoal] <= GOAL_DANGER_PROBE
  ) {
    return;
  }

  // Offsets 0..2 and 14..15 from the goal slot were probed above.
  for (let i = 0; i < RAY_COUNT; i += 1) {
    const offset = (i - goalSlot) & RAY_INDEX_MASK;
    if (offset >= 3 && offset <= 13) {
      BLOCKED[i] = ctx.canStep(actor.x + COS_16[i] * probeDist, actor.y + SIN_16[i] * probeDist) ? 0 : 1;
    }
  }

  for (let i = 0; i < RAY_COUNT; i += 1) {
    if (BLOCKED[i] === 0) {
      continue;
    }
    DANGER[i] = BLOCKED_DANGER;
    const left = (i + RAY_COUNT - 1) & RAY_INDEX_MASK;
    const right = (i + 1) & RAY_INDEX_MASK;
    if (BLOCKED[left] === 0) {
      DANGER[left] = Math.min(1, DANGER[left] + Math.min(CORNER_DANGER, INTEREST[left] * 0.45));
    }
    if (BLOCKED[right] === 0) {
      DANGER[right] = Math.min(1, DANGER[right] + Math.min(CORNER_DANGER, INTEREST[right] * 0.45));
    }
  }
}

/**
 * Scores rays with hysteresis, then blends the best slot with its two flanks.
 *
 * Falls back to the raw goal direction when every ray is unusable, which
 * lets the caller's axis-slide integration take over.
 */
function selectAndBlend(actor: SteerActor, ctx: SteerContext, out: SteerOutput): void {
  const prev = actor.prevSteerSlot ?? -1;
  let bestSlot = -1;
  let bestScore = 0;

  for (let i = 0; i < RAY_COUNT; i += 1) {
    let m = Math.max(0, INTEREST[i] - DANGER[i]);
    if (m > 0 && prev >= 0) {
      const raw = Math.abs(i - prev);
      const diff = Math.min(raw, RAY_COUNT - raw);
      if (diff === 0) {
        m *= HYSTERESIS_SAME;
      } else if (diff === 1) {
        m *= HYSTERESIS_ADJACENT;
      }
    }
    MASK[i] = m;
    if (m > bestScore + 1e-9) {
      bestScore = m;
      bestSlot = i;
    }
  }

  if (bestSlot < 0 || bestScore <= 1e-4) {
    out.dirX = ctx.goalDirX;
    out.dirY = ctx.goalDirY;
    out.slot = prev;
    return;
  }

  const left = (bestSlot + RAY_COUNT - 1) & RAY_INDEX_MASK;
  const right = (bestSlot + 1) & RAY_INDEX_MASK;
  const wx =
    COS_16[bestSlot] * MASK[bestSlot] +
    COS_16[left] * MASK[left] * BLEND_FLANK +
    COS_16[right] * MASK[right] * BLEND_FLANK;
  const wy =
    SIN_16[bestSlot] * MASK[bestSlot] +
    SIN_16[left] * MASK[left] * BLEND_FLANK +
    SIN_16[right] * MASK[right] * BLEND_FLANK;
  const len = Math.sqrt(wx * wx + wy * wy);

  if (len < 1e-9) {
    out.dirX = ctx.goalDirX;
    out.dirY = ctx.goalDirY;
    out.slot = prev;
    return;
  }

  out.dirX = wx / len;
  out.dirY = wy / len;
  out.slot = bestSlot;
}

/**
 * Chooses a steering direction for one enemy by 16-ray context steering.
 *
 * Writes `ctx.out` (direction and chosen slot). A zero direction means there
 * is no goal. Scripted lessons and drills stay predictable: they skip hazard
 * and muzzle-line evasion and walk straight at the goal when it is clear.
 */
export function solveContextSteering(actor: SteerActor, ctx: SteerContext): void {
  const out = ctx.out;
  const gx = ctx.goalDirX;
  const gy = ctx.goalDirY;
  const goalDistance = ctx.goalDistance;

  if (goalDistance < 1e-4 || (gx === 0 && gy === 0)) {
    out.dirX = 0;
    out.dirY = 0;
    out.slot = actor.prevSteerSlot ?? -1;
    return;
  }

  const goalSlot = slotForDirection(gx, gy);
  const scripted = actor.lesson !== undefined || ctx.drillsActive;

  if (scripted && ctx.neighborCount <= 1) {
    const step = Math.min(SCRIPTED_STEP, goalDistance);
    if (ctx.canStep(actor.x + gx * step, actor.y + gy * step)) {
      out.dirX = gx;
      out.dirY = gy;
      out.slot = goalSlot;
      return;
    }
  }

  const probeDist = Math.max(PROBE_MIN, Math.min(PROBE_MAX, actor.speed * 0.2, goalDistance));

  if (
    ctx.lateralBias === 0 &&
    ctx.hazardCount === 0 &&
    !ctx.playerFiring &&
    ctx.neighborCount <= 1 &&
    ctx.canStep(actor.x + gx * probeDist, actor.y + gy * probeDist)
  ) {
    out.dirX = gx;
    out.dirY = gy;
    out.slot = goalSlot;
    return;
  }

  populateInterest(ctx);

  if (!scripted && ctx.hazardCount > 0) {
    addHazardDanger(actor, ctx, probeDist);
  }
  if (ctx.neighborCount > 0) {
    addNeighborDanger(actor, ctx);
  }
  if (!scripted && ctx.playerFiring && actor.armor <= 0 && !actor.champion &&
      !swarms(actor.type) && actor.type !== 'stalker' && !plated(actor.type)) {
    addMuzzleDanger(actor, ctx);
  }

  probeObstacles(actor, ctx, probeDist, goalSlot);
  selectAndBlend(actor, ctx, out);
}
