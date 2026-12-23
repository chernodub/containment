import type { RigId } from '../abilities/contract';
import type { WeaponId } from '../combat/types';
import type { BuildState } from './types';
import { ARSENAL, FORMS, isWeaponCard, WEAPON_BOONS, type Evolution } from './weaponCards';
import { divisionCount } from './divisions';
export { ARSENAL, FORMS, type Form, type Evolution } from './weaponCards';

export const REACTIONS = {
  cryo: ['Ice Age', 'Shatters and chilled kills send out a freezing wave', 'A second wave breaks the ice for 42 damage'],
  pyro: ['Fire Whirl', 'Two burning enemies form a hunting vortex; dash or detonate through it to flare', 'The vortex splits into twins'],
  arc: ['Hive Mind', 'Shock wires enemies together. Shoot one to zap the rest for 18 damage', 'Pulses recruit fresh enemies'],
  breacher: ['Stampede', 'Bodies from direct kills deal up to 52 collision damage', 'Collisions hurl victims farther and stagger resistant foes'],
} as const;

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
  /** Strongest first, before canonical ordering of the fusion key. */
  leaders: readonly RigId[];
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
  if (!build.autoEvolutions) {
    for (const id of build.mutations) {
      if (!isWeaponCard(id)) continue;
      const card = WEAPON_BOONS[id];
      weapons[card.weapon] = { division: card.rig, name: card.name, rule: card.description };
    }
  } else {
    // Earlier runs keep the strongest compatible Division, with catalogue order breaking ties.
    for (const id of ARSENAL) {
      let best = 1;
      for (const [key, [name, rule]] of Object.entries(FORMS[id])) {
        const division = key as RigId;
        if (counts[division] <= best) continue;
        best = counts[division];
        weapons[id] = { division, name, rule };
      }
    }
  }
  // The stable alphabetical order also settles ties between dash partners.
  const leaders = (Object.keys(counts) as RigId[])
    .filter(key => counts[key])
    .sort((a, b) => counts[b] - counts[a])
    .slice(0, 2);
  const fusion = leaders.length === 2 ? [...leaders].sort().join('-') as Fusion : undefined;
  const result = { counts, weapons, leaders, fusion };
  if (Object.isFrozen(build) && Object.isFrozen(build.mutations) && Object.isFrozen(build.kit))
    cache.set(build, result);
  return result;
}
