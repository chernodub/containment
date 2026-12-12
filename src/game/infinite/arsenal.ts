import type { EnemySnapshot } from '../enemies/EnemySystem';
import type { MutationId, Point } from '../roguelike/types';
import type { BoonEffect } from '../roguelike/ElementalRuntime';
import type { InfiniteOffer } from './types';

/** Two mounts per run. A matching weapon infusion opens an elite-only fourth rank. */
export const MOUNTS = ['coil', 'halo', 'flare', 'vent'] as const;
export type Mount = typeof MOUNTS[number];
export const FUSIONS: Record<Mount, MutationId> = {
  coil: 'arc-filament', halo: 'breacher', flare: 'incendiary', vent: 'cryogenic',
};
const systems = {
  coil: { name: 'Arc Lance', evolved: 'Thunderhead', art: 'forked-overload', ms: 1750, damage: 22 },
  halo: { name: 'Flak Halo', evolved: 'Hullbreaker', art: 'demolition', ms: 2100, damage: 38 },
  flare: { name: 'Sunspot', evolved: 'Solar Flare', art: 'wildfire', ms: 2700, damage: 44 },
  vent: { name: 'Cold Front', evolved: 'Deep Freeze', art: 'spreading-nova', ms: 2400, damage: 20 },
};
function tuning(key: Mount, rank: number) {
  const { ms, damage } = systems[key];
  const evolved = rank === 4;
  return { evolved, ms: ms - 200 * (rank - 1), damage: damage + 10 * (rank - 1),
    radius: key === 'flare' ? 100 + rank * 12 : 140 + rank * 20,
    count: evolved ? 10 : 2 + rank };
}

export function mountOffer(key: Mount, rank: number, partner: string): InfiniteOffer {
  const { evolved, ms, damage, radius, count } = tuning(key, rank);
  const { art, name, evolved: finalName } = systems[key];
  const effect = {
    coil: `Zap up to ${count} visible enemies for ${damage} damage each${evolved ? ' and stun them' : ''}.`,
    halo: `Blast nearby enemies for ${damage} damage within ${radius} units${evolved ? ' and launch them' : ''}.`,
    flare: `Blast ${evolved ? 'two distant targets' : 'a distant target'} for ${damage} damage in a ${radius}-unit radius.`,
    vent: `Deal ${damage} damage and ${evolved ? 'freeze' : 'chill'} up to ${count} enemies within 380 units.`,
  }[key];
  return { key, name: evolved ? finalName : name, rank, art, tier: evolved ? 3 : rank === 3 ? 2 : 1,
    category: evolved ? 'Evolution' : 'Linked weapon',
    description: `Every ${ms / 1000}s, ${effect[0].toLowerCase() + effect.slice(1)} ${evolved ? 'Evolves ' + name + '.' : 'Rank 3 + ' + partner + ' unlocks evolution.'}` };
}

type BatteryHost = {
  player: Point;
  enemies: readonly EnemySnapshot[];
  visible: (from: Point, to: Point) => boolean;
  strike: (enemy: EnemySnapshot, amount: number, status?: 'chill' | 'freeze' | 'shock' | 'launch') => void;
  effect: (kind: BoonEffect, origin: Point, end?: Point, radius?: number) => void;
};

export class Battery {
  private remaining: Record<Mount, number> = { coil: 0, halo: 0, flare: 0, vent: 0 };
  readonly ranks: Record<Mount, number> = { coil: 0, halo: 0, flare: 0, vent: 0 };

  advance(ms: number, firing: boolean, host: BatteryHost) {
    const { player, enemies, visible, strike, effect } = host;
    const distance = (e: Point) => Math.hypot(player.x - e.x, player.y - e.y);
    for (const key of MOUNTS) {
      const rank = this.ranks[key];
      // Releasing the trigger holds a ready mount. Recharging continues between bursts.
      if (!rank || (this.remaining[key] -= ms) > 0 || !firing) continue;
      const stats = tuning(key, rank);
      const range = key === 'halo' ? stats.radius : key === 'vent' ? 380 : 600;
      const targets = enemies.filter(e => !e.arrivalProtected && distance(e) <= range && visible(player, e))
        .sort((a, b) => distance(a) - distance(b) || a.id - b.id);
      // Idle mounts check again shortly, without spending a shot against empty space.
      this.remaining[key] = targets.length ? stats.ms : 100;
      if (!targets.length) continue;
      if (key === 'flare') {
        const far = targets[targets.length - 1];
        const other = stats.evolved && targets.find(e => Math.hypot(far.x - e.x, far.y - e.y) > stats.radius);
        for (const center of other ? [far, other] : [far]) {
          effect('combustion', center, undefined, stats.radius);
          for (const e of enemies) {
            if (!e.arrivalProtected && Math.hypot(e.x - center.x, e.y - center.y) <= stats.radius && visible(center, e))
              strike(e, stats.damage);
          }
        }
      } else if (key === 'halo') {
        effect('blast', player, undefined, stats.radius);
        for (const e of targets) strike(e, stats.damage, stats.evolved ? 'launch' : undefined);
      } else {
        for (const e of targets.slice(0, stats.count)) {
          if (key === 'coil') {
            effect('arc', player, e);
            strike(e, stats.damage, stats.evolved ? 'shock' : undefined);
          } else {
            effect('frost', e, undefined, 44);
            strike(e, stats.damage, stats.evolved ? 'freeze' : 'chill');
          }
        }
      }
    }
  }
}
