import { STANDARD_ENEMY_IDS } from './catalog';
import { BROOD_SPECIES, SPECIES_RIG, type BroodSpecies } from './species';
import type { StandardEnemyId } from './types';

export type EnemyMassFamily = StandardEnemyId | 'fodder' | 'warden' | 'matron';

export type EnemyMassProfile = Readonly<{
  family: EnemyMassFamily;
  /** Effective grounded mass in kilograms. */
  kg: number;
  /** Exponential locomotion acceleration rate (1/s) for grounded inertia. */
  accel: number;
  /** Multiplier on direct EnemySystem knockback impulses. */
  knockbackResist: number;
  /** Minimum locomotion speed multiplier applied briefly on bullet hit. */
  hitSlow: number;
  /** Duration of bullet hit-slow in milliseconds. */
  hitSlowMs: number;
  /** Exponential launch drag (1/s) in MutationRuntime. */
  launchDrag: number;
  /** Minimum launch speed (world units/s) required to lift the body airborne. */
  airborneMinSpeed: number;
  /** Cumulative hit damage needed before triggering a poise stagger. */
  staggerThreshold: number;
}>;

export type EnemyMassOptions = Readonly<{
  elite?: boolean;
  champion?: 'warden' | 'matron';
  fodder?: boolean;
}>;

const freeze = (profile: EnemyMassProfile): EnemyMassProfile => Object.freeze(profile);

const RIG_PROFILES: Readonly<Record<Exclude<EnemyMassFamily, BroodSpecies>, EnemyMassProfile>> = Object.freeze({
  fodder: freeze({
    family: 'fodder',
    kg: 22,
    accel: 13,
    knockbackResist: 1.15,
    hitSlow: 0.35,
    hitSlowMs: 120,
    launchDrag: 8.5,
    airborneMinSpeed: 540,
    staggerThreshold: 35,
  }),
  crawler: freeze({
    family: 'crawler',
    kg: 35,
    accel: 12,
    knockbackResist: 1.0,
    hitSlow: 0.45,
    hitSlowMs: 115,
    launchDrag: 9.0,
    airborneMinSpeed: 640,
    staggerThreshold: 55,
  }),
  stalker: freeze({
    family: 'stalker',
    kg: 70,
    accel: 9.5,
    knockbackResist: 0.72,
    hitSlow: 0.58,
    hitSlowMs: 100,
    launchDrag: 10.5,
    airborneMinSpeed: 760,
    staggerThreshold: 85,
  }),
  spitter: freeze({
    family: 'spitter',
    kg: 95,
    accel: 8.2,
    knockbackResist: 0.58,
    hitSlow: 0.58,
    hitSlowMs: 100,
    launchDrag: 11.0,
    airborneMinSpeed: 820,
    staggerThreshold: 80,
  }),
  carrier: freeze({
    family: 'carrier',
    kg: 190,
    accel: 5.5,
    knockbackResist: 0.34,
    hitSlow: 0.76,
    hitSlowMs: 85,
    launchDrag: 13.0,
    airborneMinSpeed: 1080,
    staggerThreshold: 140,
  }),
  brute: freeze({
    family: 'brute',
    kg: 420,
    accel: 4.0,
    knockbackResist: 0.16,
    hitSlow: 0.88,
    hitSlowMs: 70,
    launchDrag: 15.5,
    airborneMinSpeed: 1450,
    staggerThreshold: 210,
  }),
  warden: freeze({
    family: 'warden',
    kg: 900,
    accel: 3.2,
    knockbackResist: 0.08,
    hitSlow: 0.94,
    hitSlowMs: 50,
    launchDrag: 18.0,
    airborneMinSpeed: 9999,
    staggerThreshold: 360,
  }),
  matron: freeze({
    family: 'matron',
    kg: 800,
    accel: 3.2,
    knockbackResist: 0.08,
    hitSlow: 0.94,
    hitSlowMs: 50,
    launchDrag: 18.0,
    airborneMinSpeed: 9999,
    staggerThreshold: 340,
  }),
});

const massKg: Record<BroodSpecies, number> = {
  skate: 27, needle: 33, leech: 37, blister: 29, reaper: 102, viper: 60, harrier: 49,
  mortar: 139, quillback: 104, siren: 77, bastion: 540, ram: 365, mauler: 390,
  weaver: 128, bell: 162, choir: 143,
};

function scaleProfile(family: BroodSpecies, anatomy: EnemyMassProfile, kg: number) {
  const ratio = Math.sqrt(kg / anatomy.kg);
  return freeze({...anatomy, family, kg, accel: anatomy.accel / ratio,
    knockbackResist: anatomy.knockbackResist / ratio, staggerThreshold: anatomy.staggerThreshold * ratio,
    airborneMinSpeed: anatomy.airborneMinSpeed * ratio});
}

const BASE_PROFILES = Object.freeze(BROOD_SPECIES.reduce((profiles, family) => {
  profiles[family] = scaleProfile(family, RIG_PROFILES[SPECIES_RIG[family]], massKg[family]);
  return profiles;
}, {...RIG_PROFILES} as Record<EnemyMassFamily, EnemyMassProfile>));

// Keep the Crawler's existing small-to-full ratio for every light body.
// A small Leech still carries more weight than a small Skate.
const FODDER_PROFILES = Object.freeze(BROOD_SPECIES.reduce((profiles, family) => {
  if (SPECIES_RIG[family] === 'crawler') {
    const kg = massKg[family] * RIG_PROFILES.fodder.kg / RIG_PROFILES.crawler.kg;
    profiles[family] = scaleProfile(family, RIG_PROFILES.fodder, kg);
  }
  return profiles;
}, {crawler:RIG_PROFILES.fodder} as Partial<Record<StandardEnemyId, EnemyMassProfile>>));

const ELITE_PROFILES: Readonly<Record<StandardEnemyId, EnemyMassProfile>> = Object.freeze(
  STANDARD_ENEMY_IDS.reduce(
    (acc, family) => {
      const base = BASE_PROFILES[family];
      acc[family] = freeze({
        ...base,
        kg: base.kg * 1.45,
        knockbackResist: base.knockbackResist * 0.65,
        staggerThreshold: base.staggerThreshold * 1.45,
      });
      return acc;
    },
    {} as Record<StandardEnemyId, EnemyMassProfile>,
  ),
);

/**
 * Single source of truth for per-family grounded mass, inertia, drag,
 * stopping power, airborne threshold, and poise stagger threshold.
 */
export function enemyMassProfile(
  family: StandardEnemyId,
  options?: EnemyMassOptions,
): EnemyMassProfile {
  if (options?.champion) return BASE_PROFILES[options.champion];
  if (options?.fodder) return FODDER_PROFILES[family] ?? BASE_PROFILES[family];
  if (options?.elite) return ELITE_PROFILES[family];
  return BASE_PROFILES[family];
}

/**
 * Continuous launch-velocity scaling from grounded mass.
 * A 35 kg crawler is 1.0×; a 420 kg brute is ~0.13×; fodder clamps at 1.40×.
 */
export function enemyMassFactor(kg: number): number {
  const safeKg = Number.isFinite(kg) && kg > 0 ? kg : 35;
  const raw = Math.pow(35 / safeKg, 0.82);
  return Math.min(1.4, Math.max(0.09, raw));
}
