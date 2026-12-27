import { ranged as occupiesFiringLine } from './speciesTactics';
import {MELEE_ATTACKS} from './meleeAttacks';
import type {StandardEnemyId} from './types';
import {SWARM_BERTH_CAPACITY} from '../waves/swarmTuning';

/** Stable flanking berths with an open forward sector. */
export type EngagementState = 'engaged' | 'waiting' | 'ranged';
export type AttackSlot = Readonly<{
    angle: number;
    radius: number;
}>;
export type EngagementBody = {
    id: number;
    type: string;
    champion?: string;
    x: number;
    y: number;
    attackDistance: number;
    radius: number;
    speed?: number;
    contactCooldownRemainingMs?: number;
    attackSlot?: AttackSlot;
    engagement?: EngagementState;
    meleePhase?: 'approach'|'windup'|'strike'|'recovery';
};
const angleDistance = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const heavy = (body: EngagementBody) => MELEE_ATTACKS[body.type as StandardEnemyId]?.heavy === true;
const SAMPLE_COUNT = 48;

// Keep the comparison result an integer even when the distances are
// fractional. Attack selection uses the same tie-break after movement.
export function nearestFirst(a: EngagementBody, b: EngagementBody): number {
    return a.attackDistance < b.attackDistance ? -1 : a.attackDistance > b.attackDistance ? 1 : a.id - b.id;
}

export class Engagement {
    #escape = 0;
    #anchorX = Infinity;
    #anchorY = Infinity;
    #anchorAngle = NaN;
    #rotationHoldTicks = 0;
    readonly #legalSamples = new Map<number, Int8Array>();
    readonly #samples = Array.from({length: SAMPLE_COUNT}, () => ({angle: 0, x: 0, y: 0, open: false}));
    #sampleEscape = NaN;
    readonly #occupied: EngagementBody[] = [];
    #heavyOccupied = 0;
    readonly #occupiedX = new Float64Array(SWARM_BERTH_CAPACITY);
    readonly #occupiedY = new Float64Array(SWARM_BERTH_CAPACITY);
    readonly #candidates: EngagementBody[] = [];
    reset(): void {
        this.#escape = 0;
        this.#anchorX = Infinity;
        this.#anchorY = Infinity;
        this.#anchorAngle = NaN;
        this.#rotationHoldTicks = 0;
        this.#occupied.length = this.#candidates.length = 0;
        this.#heavyOccupied = 0;
        this.#legalSamples.clear();
    }
    update<T extends EngagementBody>(actors: readonly T[], player: {
        x: number;
        y: number;
        radius?: number;
        angle?: number;
    }, legal: (body: T, x: number, y: number) => boolean, escapeLegal: (x: number, y: number) => boolean, berthLimit = 3): void {
        this.#rotationHoldTicks = Math.max(0, this.#rotationHoldTicks - 1);
        const capacity = Math.max(1, Math.min(SWARM_BERTH_CAPACITY, Math.floor(berthLimit)));
        const pr = player.radius ?? 16;
        // The player and bodies don't move during berth selection. Share
        // one distance across the escape check, range checks and sorting.
        let hasClose = false;
        for (const body of actors) {
            body.attackDistance = Math.hypot(body.x - player.x, body.y - player.y);
            if (body.attackDistance <= 240) hasClose = true;
        }
        // Reconsider after moving a body width or a deliberate turn, with a short hold
        // to keep small aim corrections from shuffling the entire melee formation.
        if (hasClose && (Math.hypot(player.x - this.#anchorX, player.y - this.#anchorY) > 48 ||
            (player.angle !== undefined && (Number.isNaN(this.#anchorAngle) ||
                (angleDistance(player.angle, this.#anchorAngle) > 0.68 && this.#rotationHoldTicks === 0))))) {
            this.#anchorX = player.x;
            this.#anchorY = player.y;
            this.#anchorAngle = player.angle ?? 0;
            this.#rotationHoldTicks = 18;
            const first = actors[0] as T | undefined;
            if (first)
                for (let i = 0; i < 16; i++) {
                    const a = (player.angle ?? 0) + i * Math.PI / 8;
                    if (escapeLegal(player.x + Math.cos(a) * 110, player.y + Math.sin(a) * 110)) {
                        this.#escape = a;
                        break;
                    }
                }
        }
        this.#occupied.length = 0;
        this.#heavyOccupied = 0;
        this.#candidates.length = 0;
        for (const samples of this.#legalSamples.values())
            samples.fill(0);
        const occupy = (body: EngagementBody, active = false) => {
            const i = this.#occupied.length, slot = body.attackSlot!;
            this.#occupiedX[i] = active ? body.x - player.x : Math.cos(slot.angle) * slot.radius;
            this.#occupiedY[i] = active ? body.y - player.y : Math.sin(slot.angle) * slot.radius;
            this.#occupied.push(body);
            if (heavy(body)) this.#heavyOccupied++;
        };
        const unoccupied = (body: EngagementBody, rx: number, ry: number, start: number) => {
            for (let i = start; i < this.#occupied.length; i++) {
                const other = this.#occupied[i];
                if (Math.hypot(rx - this.#occupiedX[i], ry - this.#occupiedY[i]) < body.radius + other.radius + 2)
                    return false;
            }
            return true;
        };
        const fits = (body: T, angle: number, radius: number) => {
            // Keep the 120-degree escape wedge and at most one heavy attacker.
            if (this.#occupied.length >= capacity || (heavy(body) && this.#heavyOccupied >= 1) ||
                angleDistance(angle, this.#escape) < Math.PI / 3) return false;
            const rx = Math.cos(angle) * radius, ry = Math.sin(angle) * radius;
            return unoccupied(body, rx, ry, 0) && legal(body, player.x + rx, player.y + ry);
        };
        // An announced attack owns its berth through recovery. Player movement
        // must not recycle that ownership or steer its fixed strike origin.
        for (const body of actors) {
            if (!body.meleePhase || body.meleePhase === 'approach' || !body.attackSlot) continue;
            if (this.#occupied.length >= capacity) {
                body.attackSlot = undefined;
                body.engagement = 'waiting';
                continue;
            }
            body.engagement = 'engaged';
            occupy(body, true);
        }
        for (const body of actors) {
            if (body.meleePhase && body.meleePhase !== 'approach' && body.attackSlot) continue;
            // Rest/control is not an attack reservation. Ready actors may take
            // these berths while the former owner holds the outer ring.
            if ((body.contactCooldownRemainingMs ?? 0) > 0 || body.speed === 0) {
                body.attackSlot = undefined;
                body.engagement = occupiesFiringLine(body.type) || body.champion === 'matron' ? 'ranged' : 'waiting';
                continue;
            }
            const ranged = (occupiesFiringLine(body.type) || body.champion === 'matron')&&
                body.attackDistance>pr+body.radius+20&&
                (!body.meleePhase||body.meleePhase==='approach');
            if (ranged) {
                body.attackSlot = undefined;
                body.engagement = 'ranged';
                continue;
            }
            if (body.attackDistance > 240) {
                body.attackSlot = undefined;
                body.engagement = 'waiting';
                continue;
            }
            const slot = body.attackSlot, radius = pr + body.radius + .25;
            if (slot && fits(body as T, slot.angle, radius)) {
                if (Math.abs(slot.radius - radius) > 1e-6)
                    body.attackSlot = Object.freeze({ angle: slot.angle, radius });
                body.engagement = 'engaged';
                occupy(body);
            }
            else {
                body.attackSlot = undefined;
                body.engagement = 'waiting';
                this.#candidates.push(body);
            }
        }
        // Nearest first, numeric ID breaks exact ties; existing owners are retained.
        if (this.#occupied.length >= capacity || !this.#candidates.length) return;
        if (this.#escape !== this.#sampleEscape) {
            this.#sampleEscape = this.#escape;
            for (let i = 0; i < SAMPLE_COUNT; i++) {
                const sample = this.#samples[i];
                const angle = this.#escape + Math.PI / 3 + i * (Math.PI * 4 / 3) / (SAMPLE_COUNT - 1);
                sample.angle = angle;
                sample.x = Math.cos(angle);
                sample.y = Math.sin(angle);
                sample.open = angleDistance(angle, this.#escape) >= Math.PI / 3;
            }
        }
        this.#candidates.sort(nearestFirst);
        for (const body of this.#candidates) {
            if (this.#occupied.length >= capacity)
                break;
            if (heavy(body) && this.#heavyOccupied >= 1)
                continue;
            const radius = pr + body.radius + .25;
            let samples = this.#legalSamples.get(body.radius);
            if (!samples) {
                samples = new Int8Array(SAMPLE_COUNT);
                this.#legalSamples.set(body.radius, samples);
            }
            let best = Infinity, angle: number | undefined;
            for (let i = 0; i < SAMPLE_COUNT; i++) {
                // Occupants only accumulate within this tick. For the same body
                // radius, a blocked sample stays blocked. Positive values are
                // one plus the number of occupants already checked, zero is new.
                const checked = samples[i], sample = this.#samples[i];
                if (checked < 0 || !sample.open) continue;
                const rx = sample.x * radius, ry = sample.y * radius;
                const x = player.x + rx, y = player.y + ry;
                if (!unoccupied(body, rx, ry, checked ? checked - 1 : 0) ||
                    (!checked && !legal(body as T, x, y))) {
                    samples[i] = -1;
                    continue;
                }
                samples[i] = this.#occupied.length + 1;
                const a = sample.angle;
                const distance = Math.hypot(x - body.x, y - body.y);
                const rear = body.type === 'stalker' ? angleDistance(a, (player.angle ?? 0) + Math.PI) * 12 : 0;
                if (distance + rear < best) {
                    best = distance + rear;
                    angle = a;
                }
            }
            if (angle !== undefined) {
                body.attackSlot = Object.freeze({ angle, radius });
                body.engagement = 'engaged';
                occupy(body);
            }
        }
    }
    /** Writes a berth or waiting-ring goal without allocating a point. */
    goalInto(body: EngagementBody, player: { x: number; y: number },
        out: { x: number; y: number }, waitingRingScale = 1): boolean {
        const slot = body.attackSlot;
        if (slot) {
            out.x = player.x + Math.cos(slot.angle) * slot.radius;
            out.y = player.y + Math.sin(slot.angle) * slot.radius;
            return true;
        }
        if (occupiesFiringLine(body.type) || body.champion === 'matron' || Math.hypot(body.x - player.x, body.y - player.y) > 240)
            return false;
        const radius = (100 + body.radius + (body.id % 3) * 48) * waitingRingScale;
        const current = Math.atan2(body.y - player.y, body.x - player.x);
        const distance = Math.hypot(body.x - player.x, body.y - player.y);
        // Waiting enemies hold a second ring instead of seeking the marine's center.
        const offset = Math.atan2(Math.sin(current - this.#escape), Math.cos(current - this.#escape));
        const orbit = Math.abs(distance - radius) < 14
            ? (offset < 0 ? -1 : 1) * (Math.abs(offset) < Math.PI / 3 + .25 ? .22 : (body.id % 2 ? 1 : -1) * .22)
            : 0;
        const angle = this.#escape + (offset < 0 ? -1 : 1) * Math.max(Math.PI / 3 + .15, Math.abs(offset)) + orbit;
        out.x = player.x + Math.cos(angle) * radius;
        out.y = player.y + Math.sin(angle) * radius;
        return true;
    }

    /** Compatibility wrapper for callers that own an allocated goal. */
    goal(body: EngagementBody, player: { x: number; y: number }): { x: number; y: number } | undefined {
        const out = { x: 0, y: 0 };
        return this.goalInto(body, player, out) ? out : undefined;
    }
}
