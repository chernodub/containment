import type { MutationTarget } from './MutationRuntime';
import type { Point } from './types';

const MAX_CARRIERS = 2;
const MAX_RECIPIENTS = 5;
export const ARC_STEP_SECONDS = .052;
export type ImpactElement = 'ice' | 'fire' | 'arc';
export type ElementalImpact = Readonly<{
  element: ImpactElement;
  angle: number;
  /** A Division already supplied the break at the origin. Draw only the outbound paths. */
  burstOwner?: 'brittle-impact' | 'shattershot' | 'zero-kelvin';
  /** In conduction order for lightning. Fire and ice radiate from the impact. */
  hits: readonly (Point & { id: number })[];
}>;
export type FlightVisitor = (element: ImpactElement, at: Point, angle: number, age: number, duration: number, speed: number) => void;

/** Cards settle first. A shard or bolt must not hit a recipient of the same
 * element again just because it is also inside the native impact shape. */
export type ImpactContact = {
  element: ImpactElement;
  corpse: boolean;
  paid: Set<number>;
  burstOwner?: ElementalImpact['burstOwner'];
};

type Host = {
  targets: () => readonly MutationTarget[];
  visible: (from: Point, target: MutationTarget) => boolean;
  burning: (id: number) => boolean;
  apply: (target: MutationTarget, damage: number) => boolean;
};

/** Shared by every pellet, blast victim and transferred launch of one discharge.
 * No relay back into a previous source or through a newly lit/shocked carrier. */
export class ImpactChain {
  private readonly participants = new Map<number, ImpactElement>();
  private carriers = 0;

  private get remaining() { return MAX_RECIPIENTS - (this.participants.size - this.carriers); }

  spent(id: number) { return this.participants.get(id); }

  ready(id: number) {
    return this.carriers < MAX_CARRIERS && this.remaining > 0 && !this.participants.has(id);
  }

  release(source: number, at: Point, direction: Point, wall: boolean, speed: number,
          { element, paid, burstOwner }: ImpactContact, host: Host): ElementalImpact {
    this.participants.set(source, element);
    this.carriers++;
    const hits: (Point & { id: number })[] = [];
    const angle = Math.atan2(direction.y, direction.x);
    const arc = element === 'arc', ice = element === 'ice';
    const power = Math.min(1, speed / 1050);
    const range = ice ? 135 + power * 55 : arc ? 136 : 74 + power * 34;
    // Drive shards down the firing lane. A wall reflects a wider fan into the room.
    const minDot = wall ? .23 : .69;
    let origin = at;
    const limit = Math.min(this.remaining, arc ? 3 : 4);
    for (let i = 0; i < limit; i++) {
      let nearest: MutationTarget | undefined, best = Infinity;
      for (const t of host.targets()) {
        if (t.health <= 0 || t.arrivalProtected || paid.has(t.id) || this.participants.has(t.id) ||
            (element === 'fire' && host.burning(t.id))) continue;
        const x = t.x - origin.x, y = t.y - origin.y, d = Math.hypot(x, y);
        if (d > range || d > best || (d === best && nearest && t.id > nearest.id)) continue;
        if (ice && x * direction.x + y * direction.y < d * minDot) continue;
        if (!host.visible(origin, t)) continue;
        nearest = t;
        best = d;
      }
      if (!nearest) break;
      // The launch solver has already attenuated speed for the carrier's mass.
      const damage = arc ? 20 - i * 5 : ice ? 14 + 10 * power - 6 * best / range : 4;
      if (!host.apply(nearest, damage)) break;
      this.participants.set(nearest.id, element);
      hits.push({ id: nearest.id, x: nearest.x, y: nearest.y });
      if (arc) origin = nearest;
    }
    return { element, angle, hits, burstOwner };
  }
}
