import type { BroodRig, BroodSpecies } from './species';

export type StandardEnemyId = BroodRig | BroodSpecies;

export type EnemyId = StandardEnemyId | 'queen';

export type EnemyBehavior =
  | 'pursuit'
  | 'armored-charge'
  | 'ranged-hazard'
  | 'flank-camouflage'
  | 'spawn-on-death'
  | 'crosswind' | 'spear-run' | 'drain' | 'rupture'
  | 'orbit-sweep' | 'double-strike' | 'intercept'
  | 'bombard' | 'fork-volley' | 'beam'
  | 'shield-wall' | 'stampede' | 'frenzy'
  | 'ward' | 'repulse' | 'mend'
  | 'boss-phases';

export type EnemyDefinition = {
  id: EnemyId;
  label: string;
  maxHealth: number;
  speed: number;
  radius: number;
  contactDamage: number;
  attackCooldownMs: number;
  creditReward: number;
  dropChance: number;
  behavior: EnemyBehavior;
};
