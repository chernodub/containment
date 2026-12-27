import rigs from './speciesRigs.json';

/** Shared joint layouts. Each species has its own skin, dimensions and attacks.
 * The five original names also identify the compatible motion banks. */
export const BROOD_RIGS = ['crawler', 'stalker', 'spitter', 'carrier', 'brute'] as const;
export type BroodRig = typeof BROOD_RIGS[number];

// JSON keeps the Blender exporter, studio and game on the same roster.
export type BroodSpecies = keyof typeof rigs;
export const SPECIES_RIG = Object.freeze(rigs as Record<BroodSpecies, BroodRig>);
export const BROOD_SPECIES = Object.freeze(Object.keys(SPECIES_RIG) as BroodSpecies[]);

export function isBroodSpecies(id: string): id is BroodSpecies {
  return Object.hasOwn(SPECIES_RIG, id);
}

export function broodRig(id: BroodRig | BroodSpecies): BroodRig {
  return isBroodSpecies(id) ? SPECIES_RIG[id] : id;
}
