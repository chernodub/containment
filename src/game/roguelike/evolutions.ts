import type { RigId } from '../abilities/contract';
import type { WeaponId } from '../combat/types';
import type { BuildState } from './types';
import { divisionCount } from './divisions';

export const REACTIONS = {
  cryo: ['Ice Age', 'Shatters and chilled kills send out a freezing wave', 'A second wave breaks the ice'],
  pyro: ['Fire Whirl', 'Two burning enemies form a hunting vortex', 'The vortex splits into twins'],
  arc: ['Hive Mind', 'Shock wires enemies together. Shoot one to zap the rest', 'Pulses recruit fresh enemies'],
  breacher: ['Stampede', 'Bodies from direct kills deal extra collision damage', 'Collisions hurl the next victim farther'],
} as const;

// At equal investment the first listed affinity wins for this weapon. This keeps
// a mixed kit useful and resolves the same way after Continue, even after swaps.
export const FORMS = {
  pistol: {
    cryo: ['Rime', 'Wait 0.65 s between shots to freeze on hit and split ice into nearby targets.'],
    pyro: ['Flare', 'Leave fire on impact. Hit a burning enemy to burst it and ignite its neighbours.'],
  },
  rifle: {
    cryo: ['Sleet', 'Land three hits on one enemy in a second to freeze it and send out an ice fan.'],
    arc: ['Circuit', 'Sweep across enemies to connect successive hits with a damaging shock beam.'],
    pyro: ['Fuse', 'Every third shot plants a bomb. After 0.55 s it ignites the group.'],
    breacher: ['Driver', 'Every fourth round pierces and throws a shockwave through the pack ahead.'],
  },
  shotgun: {
    breacher: ['Gravity', 'Your first impact gathers the crowd, then hurls it away after 0.38 s.'],
    cryo: ['Hail', 'A wide fan pierces and chills. Catch chilled targets in the next blast to freeze them.'],
    arc: ['Fork', 'Catch multiple targets in one spread to throw lightning between them.'],
  },
  plasma: {
    arc: ['Halo', 'Every third hit spins up a shock field around you. Wade into the pack.'],
    cryo: ['Prism', 'Punch through a target to scatter piercing ice down two diagonal lanes.'],
  },
  rocket: {
    pyro: ['Daybreak', 'Armed blasts scatter three delayed firebombs around the crater.'],
    breacher: ['Quake', 'Armed blasts send three aftershocks forward. Aim down a crowded lane.'],
  },
} as const;
type FormName<M> = M extends Record<string, readonly [infer N extends string, string]> ? N : never;
export type Form = FormName<(typeof FORMS)[WeaponId]>;
export type Evolution = { division: RigId; name: Form; rule: string };
export const ARSENAL = Object.keys(FORMS) as WeaponId[];
export const FUSIONS = {
  'arc-cryo': ['Static Ice', 'Dash to freeze a chain of enemies'],
  'arc-pyro': ['Solar Flare', 'Dash to ignite a chain of enemies with lightning'],
  'arc-breacher': ['Railgun', 'Dash to fire a shock beam through the pack ahead'],
  'breacher-cryo': ['Ice Hammer', 'Dash to freeze and sling nearby enemies forward'],
  'breacher-pyro': ['Blast Off', 'Dash to pull enemies into a delayed firebomb behind you'],
  'cryo-pyro': ['Steam Engine', 'Dash to chill nearby foes, then scald them on a delay'],
} as const;
export type Fusion = keyof typeof FUSIONS;
export type EvolutionKit = Readonly<{
  counts: Readonly<Record<RigId, number>>;
  weapons: Readonly<Partial<Record<WeaponId, Evolution>>>;
  fusion?: Fusion;
}>;
const cache = new WeakMap<BuildState, EvolutionKit>();
export function evolutions(build: BuildState): EvolutionKit {
  const prev = cache.get(build);
  if (prev) return prev;
  const counts = {
    arc: divisionCount(build, 'arc'),
    breacher: divisionCount(build, 'breacher'),
    cryo: divisionCount(build, 'cryo'),
    pyro: divisionCount(build, 'pyro'),
  };
  const weapons: Partial<Record<WeaponId, Evolution>> = {};
  for (const id of ARSENAL) {
    let best = 1;
    for (const [key, [name, rule]] of Object.entries(FORMS[id])) {
      const division = key as RigId;
      if (counts[division] <= best) continue;
      best = counts[division];
      weapons[id] = { division, name, rule };
    }
  }
  // The stable alphabetical order also settles ties between dash partners.
  const pair = (Object.keys(counts) as RigId[])
    .filter(key => counts[key])
    .sort((a, b) => counts[b] - counts[a])
    .slice(0, 2)
    .sort();
  const result = { counts, weapons, fusion: pair.length === 2 ? (pair.join('-') as Fusion) : undefined };
  if (Object.isFrozen(build) && Object.isFrozen(build.mutations) && Object.isFrozen(build.kit))
    cache.set(build, result);
  return result;
}
