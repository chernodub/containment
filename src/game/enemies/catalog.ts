import { BROOD_SPECIES, type BroodSpecies } from './species';
import type {
  EnemyDefinition,
  EnemyId,
  StandardEnemyId,
} from './types';

export const STANDARD_ENEMY_IDS = Object.freeze(
  [
    'crawler',
    'brute',
    'spitter',
    'stalker',
    'carrier',
    ...BROOD_SPECIES,
  ] as const satisfies readonly StandardEnemyId[],
);

export const ENEMY_FAMILY_SCALE: Readonly<Record<StandardEnemyId, number>> = Object.freeze({
  crawler: 1.25,
  stalker: 1.20,
  spitter: 1.25,
  carrier: 1.10,
  brute: 1.3,
  skate: 1.23, needle: 1.28, leech: 1.2, blister: 1.26,
  reaper: 1.21, viper: 1.26, harrier: 1.23,
  mortar: 1.18, quillback: 1.21, siren: 1.26,
  bastion: 1.16, ram: 1.2, mauler: 1.22,
  weaver: 1.12, bell: 1.16, choir: 1.13,
});

export const ELITE_BODY_SCALE = 1.30;

export function enemyBodyRadius(type: StandardEnemyId, elite = false): number {
  // Model scales are authored independently of the navigable floor clearance.
  const visualRadius = ENEMIES[type].radius * ENEMY_FAMILY_SCALE[type] * (elite ? ELITE_BODY_SCALE : 1);
  return Math.min(elite ? 32 : 28, visualRadius);
}

const enemy = (definition: EnemyDefinition): Readonly<EnemyDefinition> =>
  Object.freeze(definition);

function specialist(id: BroodSpecies, label: string, behavior: EnemyDefinition['behavior'],
  maxHealth: number, speed: number, radius: number, contactDamage: number,
  attackCooldownMs: number, creditReward: number, dropChance: number) {
  return enemy({id, label, behavior, maxHealth, speed, radius, contactDamage,
    attackCooldownMs, creditReward, dropChance});
}

export const ENEMIES: Readonly<
  Record<EnemyId, Readonly<EnemyDefinition>>
> = Object.freeze({
  crawler: enemy({
    id: 'crawler',
    label: 'Swarm crawler',
    maxHealth: 42,
    speed: 150,
    radius: 14,
    contactDamage: 12,
    attackCooldownMs: 600,
    creditReward: 5,
    dropChance: 0.08,
    behavior: 'pursuit',
  }),
  brute: enemy({
    id: 'brute',
    label: 'Brute',
    maxHealth: 320,
    speed: 60,
    radius: 33,
    contactDamage: 35,
    attackCooldownMs: 1_200,
    creditReward: 35,
    dropChance: 0.3,
    behavior: 'armored-charge',
  }),
  spitter: enemy({
    id: 'spitter',
    label: 'Spitter',
    maxHealth: 100,
    speed: 78,
    radius: 18,
    contactDamage: 10,
    attackCooldownMs: 1_500,
    creditReward: 18,
    dropChance: 0.18,
    behavior: 'ranged-hazard',
  }),
  stalker: enemy({
    id: 'stalker',
    label: 'Stalker',
    maxHealth: 120,
    speed: 125,
    radius: 17,
    contactDamage: 22,
    attackCooldownMs: 900,
    creditReward: 25,
    dropChance: 0.22,
    behavior: 'flank-camouflage',
  }),
  carrier: enemy({
    id: 'carrier',
    label: 'Brood carrier',
    maxHealth: 220,
    speed: 70,
    radius: 24,
    contactDamage: 18,
    attackCooldownMs: 1_100,
    creditReward: 30,
    dropChance: 0.28,
    behavior: 'spawn-on-death',
  }),
  skate: specialist('skate', 'Razor skate', 'crosswind', 38, 168, 16, 8, 820, 5, .08),
  needle: specialist('needle', 'Needle', 'spear-run', 45, 136, 15, 13, 1100, 6, .08),
  leech: specialist('leech', 'Blood leech', 'drain', 58, 135, 14, 8, 630, 6, .09),
  blister: specialist('blister', 'Blister', 'rupture', 49, 128, 15, 16, 1300, 5, .07),
  reaper: specialist('reaper', 'Reaper', 'orbit-sweep', 156, 114, 20, 19, 1100, 25, .22),
  viper: specialist('viper', 'Viper', 'double-strike', 105, 118, 17, 13, 1200, 23, .21),
  harrier: specialist('harrier', 'Harrier', 'intercept', 88, 132, 18, 15, 950, 20, .19),
  mortar: specialist('mortar', 'Mortar snail', 'bombard', 138, 64, 21, 14, 2650, 21, .19),
  quillback: specialist('quillback', 'Quillback', 'fork-volley', 110, 82, 19, 8, 1950, 18, .18),
  siren: specialist('siren', 'Siren', 'beam', 105, 91, 18, 16, 2300, 19, .19),
  bastion: specialist('bastion', 'Bastion', 'shield-wall', 275, 56, 25, 28, 1400, 35, .3),
  ram: specialist('ram', 'Gore ram', 'stampede', 250, 79, 24, 25, 1250, 33, .28),
  mauler: specialist('mauler', 'Mauler', 'frenzy', 294, 65, 24, 31, 1150, 34, .3),
  weaver: specialist('weaver', 'Weaver', 'ward', 179, 80, 22, 14, 1200, 27, .26),
  bell: specialist('bell', 'Toll bell', 'repulse', 200, 74, 22, 17, 1550, 29, .26),
  choir: specialist('choir', 'Choir', 'mend', 150, 73, 21, 12, 1500, 28, .27),
  queen: enemy({
    id: 'queen',
    label: 'Teleporter queen',
    maxHealth: 5_000,
    speed: 35,
    radius: 76,
    contactDamage: 50,
    attackCooldownMs: 1_300,
    creditReward: 1_000,
    dropChance: 0,
    behavior: 'boss-phases',
  }),
});
