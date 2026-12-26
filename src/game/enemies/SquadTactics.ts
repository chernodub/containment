import { ranged, swarms, plated } from './speciesTactics';
import { openingRoll, type EnemyRole } from '../waves/authoredEncounters';
import type { StandardEnemyId } from './types';

/** Simulation-only point accepted by tactical callbacks. */
export interface TacticalPoint {
    x: number;
    y: number;
}

/** Structural view of an enemy; the blackboard never mutates combatants. */
export interface TacticalCombatant {
    readonly id: number;
    readonly type: StandardEnemyId;
    readonly elite: boolean;
    readonly fodder?: boolean;
    readonly champion?: 'warden' | 'matron';
    readonly role?: EnemyRole;
    readonly priority: boolean;
    readonly beat?: number;
    readonly lesson?: 'crawler' | 'brute' | 'stalker';
    readonly x: number;
    readonly y: number;
    readonly radius: number;
    readonly health: number;
    readonly armor: number;
    readonly speed: number;
    readonly velocityX: number;
    readonly velocityY: number;
    readonly meleePhase: 'approach' | 'windup' | 'strike' | 'recovery';
    readonly meleeRemainingMs: number;
    readonly windupMs: number;
    readonly pendingAttack: 'spit' | 'charge' | null;
    readonly chargeMs: number;
    readonly pod: boolean;
    readonly stunRemainingMs: number;
    readonly broodRemainingMs: number;
    readonly firingGoal?: Readonly<TacticalPoint>;
}

/** A live beat's leaders, reused on subsequent updates. */
export interface BeatSquadSummary {
    generation: number;
    priorityLeader: TacticalCombatant | null;
    anchorLeader: TacticalCombatant | null;
    rangedLeader: TacticalCombatant | null;
}

/** Structural hazard view shared with steering without importing its runtime. */
export interface SquadHazard {
    readonly x: number;
    readonly y: number;
    readonly x2: number;
    readonly y2: number;
    readonly radius: number;
    readonly isStrip: boolean;
    readonly severity: number;
    readonly roomHazard: boolean;
}

const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value));
const active = (enemy: TacticalCombatant): boolean => enemy.health > 0 && !enemy.pod && enemy.broodRemainingMs <= 0;
const leads = (candidate: TacticalCombatant, incumbent: TacticalCombatant | null): boolean =>
    incumbent === null || candidate.id < incumbent.id;

/** Once-per-tick shared observations; entries allocate only when first encountered. */
export class TacticalBlackboard {
    generation = 0;
    avgVx = 0;
    avgVy = 0;
    velocitySteadiness = 0;
    rangedWindupCount = 0;
    soleRangedWindupId = -1;
    chargeWindupCount = 0;
    soleChargeWindupId = -1;
    latestMeleeWindupMs = 0;
    crawlerBiterCount = 0;
    frontlineCount = 0;
    frontlineDirX = 1;
    frontlineDirY = 0;
    spitterCount = 0;
    readonly spitterIds = new Int32Array(32);
    readonly spitterBearings = new Float64Array(32);
    readonly spitterX = new Float64Array(32);
    readonly spitterY = new Float64Array(32);
    readonly beatSummaries = new Map<number, BeatSquadSummary>();
    readonly stalkerFlankSides = new Map<number, -1 | 1>();
    readonly #stalkerSeen = new Map<number, number>();
    // Created once, rather than a closure or iterator on every cleanup tick.
    readonly #pruneStalker = (_side: -1 | 1, id: number): void => {
        if (this.#stalkerSeen.get(id) !== this.generation) {
            this.stalkerFlankSides.delete(id);
            this.#stalkerSeen.delete(id);
        }
    };
    readonly #pruneBeat = (summary: BeatSquadSummary, beat: number): void => {
        if (summary.generation !== this.generation) {
            this.beatSummaries.delete(beat);
        }
    };

    /** Read this tick's summary; stale beats are invisible without clearing the map. */
    beatSummary(beat: number | undefined): BeatSquadSummary | undefined {
        if (beat === undefined) return undefined;
        const summary = this.beatSummaries.get(beat);
        return summary?.generation === this.generation ? summary : undefined;
    }

    /** Stable pincer arm; unknown IDs default to port until their first update. */
    flankSideFor(enemyId: number): -1 | 1 {
        return this.stalkerFlankSides.get(enemyId) ?? 1;
    }

    /** Reset all persistent blackboard state across room and run resets. */
    reset(): void {
        this.generation = 0;
        this.avgVx = this.avgVy = this.velocitySteadiness = 0;
        this.rangedWindupCount = this.chargeWindupCount = this.crawlerBiterCount = 0;
        this.soleRangedWindupId = this.soleChargeWindupId = -1;
        this.latestMeleeWindupMs = 0;
        this.frontlineCount = this.spitterCount = 0;
        this.frontlineDirX = 1;
        this.frontlineDirY = 0;
        this.beatSummaries.clear();
        this.stalkerFlankSides.clear();
        this.#stalkerSeen.clear();
    }

    /** Refresh active windup and bite counters after movement/knockback without re-running squad assignments. */
    refreshAttackCounts(combatants: readonly TacticalCombatant[]): void {
        this.rangedWindupCount = this.chargeWindupCount = this.crawlerBiterCount = 0;
        this.soleRangedWindupId = this.soleChargeWindupId = -1;
        this.latestMeleeWindupMs = 0;
        for (let i = 0; i < combatants.length; i++) {
            const enemy = combatants[i];
            if (enemy.health <= 0) continue;
            if (enemy.windupMs > 0) {
                if (enemy.pendingAttack === 'spit') {
                    this.rangedWindupCount++;
                    this.soleRangedWindupId = enemy.id;
                } else if (enemy.pendingAttack === 'charge') {
                    this.chargeWindupCount++;
                    this.soleChargeWindupId = enemy.id;
                }
            }
            if (enemy.meleePhase === 'windup') {
                this.latestMeleeWindupMs = Math.max(this.latestMeleeWindupMs, enemy.meleeRemainingMs);
            }
            if (swarms(enemy.type) && (enemy.meleePhase === 'windup' || enemy.meleePhase === 'strike'))
                this.crawlerBiterCount++;
        }
        if (this.rangedWindupCount !== 1) this.soleRangedWindupId = -1;
        if (this.chargeWindupCount !== 1) this.soleChargeWindupId = -1;
    }

    /** Refresh shared counters and geometry in linear time, with no transient objects. */
    update(combatants: readonly TacticalCombatant[], player: TacticalPoint & {
        angle?: number; vx?: number; vy?: number;
    }, marineTrail: readonly (TacticalPoint & { time: number })[], readyTimeMs: number): void {
        this.generation++;
        const vx = player.vx ?? 0, vy = player.vy ?? 0;
        this.avgVx = vx;
        this.avgVy = vy;
        // Both endpoints precede the present: a last-instant juke cannot enter the lead.
        let older = -1, newer = -1;
        for (let i = marineTrail.length - 1; i >= 0; i--) {
            const age = readyTimeMs - marineTrail[i].time;
            if (age < 160) continue;
            if (age > 360) break;
            if (newer < 0) newer = i;
            older = i;
        }
        if (older >= 0 && newer > older) {
            const a = marineTrail[older], b = marineTrail[newer];
            const seconds = (b.time - a.time) / 1000;
            if (seconds > 0) {
                this.avgVx = (b.x - a.x) / seconds;
                this.avgVy = (b.y - a.y) / seconds;
            }
        }
        const speed = Math.hypot(vx, vy), averageSpeed = Math.hypot(this.avgVx, this.avgVy);
        this.velocitySteadiness = speed > 25 && averageSpeed > 25
            ? clamp(((vx * this.avgVx + vy * this.avgVy) / (speed * averageSpeed) + 0.2) / 1.2, 0.2, 1)
            : 0;
        this.rangedWindupCount = this.chargeWindupCount = this.crawlerBiterCount = 0;
        this.soleRangedWindupId = this.soleChargeWindupId = -1;
        this.latestMeleeWindupMs = 0;
        this.frontlineCount = this.spitterCount = 0;
        let frontlineX = 0, frontlineY = 0, port = 0, starboard = 0;
        const refAngle = player.angle ?? Math.atan2(this.avgVy || 0, this.avgVx || 1);
        for (let i = 0; i < combatants.length; i++) {
            const enemy = combatants[i];
            if (enemy.health <= 0) continue;
            if (enemy.windupMs > 0) {
                if (enemy.pendingAttack === 'spit') {
                    this.rangedWindupCount++;
                    this.soleRangedWindupId = enemy.id;
                } else if (enemy.pendingAttack === 'charge') {
                    this.chargeWindupCount++;
                    this.soleChargeWindupId = enemy.id;
                }
            }
            if (enemy.meleePhase === 'windup') {
                this.latestMeleeWindupMs = Math.max(this.latestMeleeWindupMs, enemy.meleeRemainingMs);
            }
            if (swarms(enemy.type) && (enemy.meleePhase === 'windup' || enemy.meleePhase === 'strike'))
                this.crawlerBiterCount++;
            if (!active(enemy)) continue;
            const dx = enemy.x - player.x, dy = enemy.y - player.y;
            const distance = Math.hypot(dx, dy);
            if ((plated(enemy.type) || swarms(enemy.type) || enemy.type === 'stalker' || enemy.type === 'viper' || enemy.type === 'reaper' || enemy.type === 'harrier') && distance <= 280) {
                this.frontlineCount++;
                if (distance > 0) {
                    frontlineX += dx / distance;
                    frontlineY += dy / distance;
                }
            }
            if (ranged(enemy.type) && this.spitterCount < 32) {
                const index = this.spitterCount++;
                this.spitterIds[index] = enemy.id;
                this.spitterBearings[index] = Math.atan2(dy, dx);
                this.spitterX[index] = enemy.x;
                this.spitterY[index] = enemy.y;
            }
            if (enemy.beat !== undefined) {
                let summary = this.beatSummaries.get(enemy.beat);
                if (!summary) {
                    summary = { generation: this.generation, priorityLeader: null, anchorLeader: null, rangedLeader: null };
                    this.beatSummaries.set(enemy.beat, summary);
                }
                if (summary.generation !== this.generation) {
                    summary.generation = this.generation;
                    summary.priorityLeader = summary.anchorLeader = summary.rangedLeader = null;
                }
                if (enemy.priority && leads(enemy, summary.priorityLeader)) summary.priorityLeader = enemy;
                if (enemy.role === 'anchor' && leads(enemy, summary.anchorLeader)) summary.anchorLeader = enemy;
                if (ranged(enemy.type) && leads(enemy, summary.rangedLeader)) summary.rangedLeader = enemy;
            }
            if (enemy.type === 'stalker') {
                this.#stalkerSeen.set(enemy.id, this.generation);
                const side = this.stalkerFlankSides.get(enemy.id);
                if (side === 1) port++;
                else if (side === -1) starboard++;
            }
        }
        if (this.rangedWindupCount !== 1) this.soleRangedWindupId = -1;
        if (this.chargeWindupCount !== 1) this.soleChargeWindupId = -1;
        const length = Math.hypot(frontlineX, frontlineY);
        this.frontlineDirX = length > 1e-6 ? frontlineX / length : Math.cos(player.angle ?? 0);
        this.frontlineDirY = length > 1e-6 ? frontlineY / length : Math.sin(player.angle ?? 0);
        // Retain existing arms, fill the less occupied arm, and repair imbalance after deaths.
        for (let i = 0; i < combatants.length; i++) {
            const enemy = combatants[i];
            if (enemy.type !== 'stalker' || !active(enemy)) continue;
            let side = this.stalkerFlankSides.get(enemy.id);
            if (side === undefined) {
                const physicalSide = Math.sin(Math.atan2(enemy.y - player.y, enemy.x - player.x) - refAngle) >= 0 ? 1 : -1;
                side = port < starboard ? 1 : starboard < port ? -1 : physicalSide;
                this.stalkerFlankSides.set(enemy.id, side);
                if (side === 1) port++; else starboard++;
            } else if (side === 1 && port > starboard + 1) {
                this.stalkerFlankSides.set(enemy.id, -1);
                port--; starboard++;
            } else if (side === -1 && starboard > port + 1) {
                this.stalkerFlankSides.set(enemy.id, 1);
                starboard--; port++;
            }
        }
        if (this.stalkerFlankSides.size > 32) this.stalkerFlankSides.forEach(this.#pruneStalker);
        if (this.beatSummaries.size > 16) this.beatSummaries.forEach(this.#pruneBeat);
    }
}

// Synchronous callback probes and a bounded shortlist are shared scratch, never retained by callers.
const probe: TacticalPoint = { x: 0, y: 0 };
const bestScores = new Float64Array(3);
const bestX = new Float64Array(3);
const bestY = new Float64Array(3);

function hazardPenalty(x: number, y: number, hazards: readonly SquadHazard[] | undefined, count: number): number {
    if (!hazards) return 0;
    let penalty = 0;
    for (let i = 0, end = Math.min(count, hazards.length); i < end; i++) {
        const hazard = hazards[i];
        let hx = hazard.x, hy = hazard.y;
        if (hazard.isStrip) {
            const dx = hazard.x2 - hx, dy = hazard.y2 - hy;
            const length2 = dx * dx + dy * dy;
            const t = length2 > 0 ? clamp(((x - hx) * dx + (y - hy) * dy) / length2, 0, 1) : 0;
            hx += dx * t;
            hy += dy * t;
        }
        const distance = Math.hypot(x - hx, y - hy);
        if (distance < hazard.radius) penalty += Math.max(0, hazard.severity) * (1 - distance / hazard.radius);
    }
    return penalty;
}

/** Lead sustained motion with a delayed observation, bounded displacement and legal fallback. */
export function computeSpitterLeadAimInto(
    enemy: { id: number; x: number; y: number; elite: boolean }, player: TacticalPoint,
    blackboard: TacticalBlackboard, spitWindupMs: number, projectileSpeed: number,
    seed: number, roomDepth: number, canAttack: ((to: TacticalPoint) => boolean) | undefined,
    out: TacticalPoint,
): void {
    const scale = ((roomDepth <= 0 ? 0.28 : roomDepth === 1 ? 0.38 : roomDepth === 2 ? 0.50 : 0.62)
        + (enemy.elite ? 0.10 : 0)) * blackboard.velocitySteadiness;
    const tof = Math.min(0.78, spitWindupMs / 1000 * 0.55
        + Math.hypot(player.x - enemy.x, player.y - enemy.y) / Math.max(1, projectileSpeed) * 0.70);
    let dx = blackboard.avgVx * tof * scale, dy = blackboard.avgVy * tof * scale;
    const length = Math.hypot(dx, dy);
    if (length > 105) { dx *= 105 / length; dy *= 105 / length; }
    let x = player.x + dx, y = player.y + dy;
    if (Math.hypot(blackboard.avgVx, blackboard.avgVy) > 35) {
        const angle = ((openingRoll(seed, enemy.id,
            Math.floor(player.x * 0.125) ^ (Math.floor(player.y * 0.125) << 8)) % 1000) / 500 - 1)
            * (enemy.elite ? 0.035 : 0.072);
        const rx = x - enemy.x, ry = y - enemy.y;
        x = enemy.x + rx * Math.cos(angle) - ry * Math.sin(angle);
        y = enemy.y + rx * Math.sin(angle) + ry * Math.cos(angle);
    }
    probe.x = x; probe.y = y;
    if (canAttack && !canAttack(probe)) {
        x = player.x + dx * 0.5; y = player.y + dy * 0.5;
        probe.x = x; probe.y = y;
        if (!canAttack(probe)) { x = player.x; y = player.y; }
    }
    out.x = x; out.y = y;
}

/** Callbacks must consume probe points synchronously without retaining them. */
export interface TacticalRangedPostOptions {
    readonly isMatron?: boolean;
    readonly ignoreDy?: boolean;
    readonly radii?: readonly number[];
    readonly minRange: number;
    readonly maxRange: number;
    readonly maxDy: number;
    readonly isPositionLegal: (position: TacticalPoint) => boolean;
    readonly hasLineOfAttack: (position: TacticalPoint) => boolean;
    readonly canMoveDirectly?: (from: TacticalPoint, to: TacticalPoint) => boolean;
    readonly isCoverAdjacent?: (position: TacticalPoint) => boolean;
    readonly route?: (from: TacticalPoint, to: TacticalPoint) => TacticalPoint | null | undefined;
    readonly hazards?: readonly SquadHazard[];
    readonly hazardCount?: number;
}

/** Caller-owned result, including the first routing waypoint when available. */
export interface TacticalRangedPost {
    goalX: number;
    goalY: number;
    routeX: number;
    routeY: number;
    hasRoute: boolean;
}

const DEFAULT_MATRON_RADII: readonly number[] = [170, 220];
const DEFAULT_SPITTER_RADII: readonly number[] = [130, 230, 320];

/** Score candidate posts before running collision/LOS raycasts, then route only the top three. */
export function selectTacticalRangedPostInto(
    enemy: TacticalPoint & { id: number; firingGoal?: Readonly<TacticalPoint> },
    player: TacticalPoint & { angle?: number }, blackboard: TacticalBlackboard,
    options: TacticalRangedPostOptions, out: TacticalRangedPost,
): boolean {
    bestScores.fill(-Infinity);
    out.hasRoute = false;
    const radii = options.radii ?? (options.isMatron ? DEFAULT_MATRON_RADII : DEFAULT_SPITTER_RADII);
    const hazardCount = options.hazardCount ?? options.hazards?.length ?? 0;
    for (let ring = 0; ring < radii.length; ring++) {
        const radius = radii[ring];
        if (radius < options.minRange || radius > options.maxRange) continue;
        for (let i = 0; i < 16; i++) {
            const bearing = i * Math.PI / 8;
            const x = player.x + Math.cos(bearing) * radius, y = player.y + Math.sin(bearing) * radius;
            if (!options.isMatron && !options.ignoreDy && Math.abs(y - player.y) > options.maxDy - 10) continue;
            probe.x = x; probe.y = y;
            let score = -Math.hypot(x - enemy.x, y - enemy.y) * 0.38;
            if (!options.isMatron) {
                for (let j = 0; j < blackboard.spitterCount; j++) {
                    if (blackboard.spitterIds[j] === enemy.id) continue;
                    const cosine = Math.cos(bearing - blackboard.spitterBearings[j]);
                    if (cosine > 0.78) score -= 75 * ((cosine - 0.78) / 0.22);
                }
            }
            if (options.isCoverAdjacent?.(probe)) score += 34;
            if (player.angle !== undefined && Math.cos(bearing - player.angle) > 0.90) score -= 28;
            if (hazardCount > 0) score -= 220 * hazardPenalty(x, y, options.hazards, hazardCount);
            if (enemy.firingGoal && Math.hypot(x - enemy.firingGoal.x, y - enemy.firingGoal.y) < 44) score += 22;
            if (score <= bestScores[2]) continue;
            if (!options.isPositionLegal(probe) || !options.hasLineOfAttack(probe)) continue;
            for (let rank = 0; rank < 3; rank++) {
                if (score <= bestScores[rank]) continue;
                for (let shift = 2; shift > rank; shift--) {
                    bestScores[shift] = bestScores[shift - 1];
                    bestX[shift] = bestX[shift - 1];
                    bestY[shift] = bestY[shift - 1];
                }
                bestScores[rank] = score; bestX[rank] = x; bestY[rank] = y;
                break;
            }
        }
    }
    for (let rank = 0; rank < 3 && bestScores[rank] > -Infinity; rank++) {
        probe.x = bestX[rank]; probe.y = bestY[rank];
        if (options.canMoveDirectly?.(enemy, probe)) {
            out.goalX = probe.x; out.goalY = probe.y;
            out.routeX = probe.x; out.routeY = probe.y;
            out.hasRoute = false;
            return true;
        }
        const route = options.route?.(enemy, probe);
        if (options.route) {
            if (!route) {
                if (options.canMoveDirectly) continue;
            } else if (Math.hypot(route.x - enemy.x, route.y - enemy.y) < 0.5 &&
                Math.hypot(probe.x - enemy.x, probe.y - enemy.y) > 1) {
                continue;
            }
        }
        out.goalX = bestX[rank]; out.goalY = bestY[rank];
        out.routeX = route?.x ?? out.goalX; out.routeY = route?.y ?? out.goalY;
        out.hasRoute = route !== undefined && route !== null;
        return true;
    }
    return false;
}

/** Find an open assigned flank, then try the opposite corridor and shallower flanks. */
export function computeStalkerPincerGoalInto(
    enemy: TacticalPoint & { id: number }, player: TacticalPoint & { angle?: number },
    blackboard: TacticalBlackboard, isPositionLegal: (point: TacticalPoint) => boolean,
    hazards: readonly SquadHazard[] | undefined, hazardCount: number, out: TacticalPoint,
    flankDistance = 165,
): boolean {
    const side = blackboard.flankSideFor(enemy.id);
    const aimAngle = player.angle ?? Math.atan2(enemy.y - player.y, enemy.x - player.x) + Math.PI;
    let dx = blackboard.avgVx * 0.35, dy = blackboard.avgVy * 0.35;
    const length = Math.hypot(dx, dy);
    if (length > 75) { dx *= 75 / length; dy *= 75 / length; }
    for (let attempt = 0; attempt < 4; attempt++) {
        const arm = attempt % 2 === 0 ? side : -side;
        const offset = attempt < 2 ? 0.68 * Math.PI : 0.52 * Math.PI;
        const angle = aimAngle + arm * offset;
        const x = player.x + dx + Math.cos(angle) * flankDistance;
        const y = player.y + dy + Math.sin(angle) * flankDistance;
        probe.x = x; probe.y = y;
        if (!isPositionLegal(probe) || hazardPenalty(x, y, hazards, hazardCount) > 0.25) continue;
        out.x = x; out.y = y;
        return true;
    }
    return false;
}

/** Advance armored bodies along the marine-to-support sightline to screen their allies. */
export function computeBruteVanguardGoalInto(
    enemy: TacticalCombatant, player: TacticalPoint, blackboard: TacticalBlackboard, out: TacticalPoint,
): boolean {
    const distance = Math.hypot(enemy.x - player.x, enemy.y - player.y);
    if ((enemy.type !== 'brute' && enemy.type !== 'bastion') || enemy.armor <= 0 || enemy.champion || distance <= 118) return false;
    const summary = blackboard.beatSummary(enemy.beat);
    let ally = summary?.rangedLeader;
    if (!ally || ally.id === enemy.id || Math.hypot(ally.x - enemy.x, ally.y - enemy.y) > 360) {
        const priority = summary?.priorityLeader;
        ally = priority && (priority.type === 'carrier' || priority.champion === 'matron')
            && Math.hypot(priority.x - enemy.x, priority.y - enemy.y) <= 360 ? priority : null;
    }
    let x = ally?.x ?? 0, y = ally?.y ?? 0;
    if (!ally) {
        let nearest = 360;
        let found = false;
        for (let i = 0; i < blackboard.spitterCount; i++) {
            const d = Math.hypot(blackboard.spitterX[i] - enemy.x, blackboard.spitterY[i] - enemy.y);
            if (d > nearest) continue;
            nearest = d; found = true;
            x = blackboard.spitterX[i]; y = blackboard.spitterY[i];
        }
        if (!found) return false;
    }
    const dx = x - player.x, dy = y - player.y, length = Math.hypot(dx, dy);
    if (length < 1e-6) return false;
    const radius = Math.min(105, distance * 0.75);
    out.x = player.x + dx / length * radius;
    out.y = player.y + dy / length * radius;
    return true;
}

/** Add a short bounded charge lead only when the proposed run-up is clear. */
export function computeEliteBruteChargeAimInto(
    enemy: TacticalPoint & { elite: boolean }, player: TacticalPoint, blackboard: TacticalBlackboard,
    canMove: ((from: TacticalPoint, to: TacticalPoint) => boolean) | undefined, out: TacticalPoint,
): void {
    out.x = player.x; out.y = player.y;
    if (!enemy.elite || !canMove) return;
    let dx = blackboard.avgVx * 0.20, dy = blackboard.avgVy * 0.20;
    const lead = Math.hypot(dx, dy);
    if (lead > 42) { dx *= 42 / lead; dy *= 42 / lead; }
    const x = player.x + dx, y = player.y + dy;
    const runX = x - enemy.x, runY = y - enemy.y, distance = Math.hypot(runX, runY);
    if (distance < 95) return;
    probe.x = enemy.x + runX / distance * 95;
    probe.y = enemy.y + runY / distance * 95;
    if (canMove(enemy, probe)) { out.x = x; out.y = y; }
}

/** Stage behind the frontline, preferring safe cover while keeping pressure during reloads. */
export function computeCarrierStagingGoalInto(
    enemy: TacticalCombatant, player: TacticalPoint, blackboard: TacticalBlackboard,
    playerReloading: boolean, isPositionLegal: (point: TacticalPoint) => boolean,
    isCoverAdjacent: ((point: TacticalPoint) => boolean) | undefined,
    hazards: readonly SquadHazard[] | undefined, hazardCount: number, out: TacticalPoint,
): boolean {
    if ((enemy.type !== 'carrier' && enemy.type !== 'weaver' && enemy.type !== 'choir') || enemy.champion || playerReloading || blackboard.frontlineCount < 2
        || Math.hypot(enemy.x - player.x, enemy.y - player.y) <= 135) return false;
    const bearing = Math.atan2(blackboard.frontlineDirY, blackboard.frontlineDirX);
    let best = -Infinity, goalX = 0, goalY = 0;
    for (let i = 0; i < 5; i++) {
        const offset = i === 0 ? 0 : (i % 2 === 1 ? 1 : -1) * (i < 3 ? 0.35 : 0.7);
        const angle = bearing + offset;
        const x = player.x + Math.cos(angle) * 165, y = player.y + Math.sin(angle) * 165;
        probe.x = x; probe.y = y;
        if (!isPositionLegal(probe) || hazardPenalty(x, y, hazards, hazardCount) > 0) continue;
        const score = (isCoverAdjacent?.(probe) ? 34 : 0) - Math.abs(offset) * 20
            - Math.hypot(x - enemy.x, y - enemy.y) * 0.08;
        if (score > best) { best = score; goalX = x; goalY = y; }
    }
    if (best === -Infinity) return false;
    out.x = goalX; out.y = goalY;
    return true;
}
