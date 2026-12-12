import type { RigId } from '../abilities/contract';
import type { StandardEnemyId } from '../enemies/types';
import type { RarityTier } from '../roguelike/types';

export type InfiniteAssists = Readonly<{autoFire: boolean; autoCast: boolean}>;
export const MANUAL_CONTROLS: InfiniteAssists = Object.freeze({autoFire:false, autoCast:false});

export type InfiniteOffer = Readonly<{
  key: string;
  name: string;
  category: string;
  description: string;
  rank: number;
  tier: RarityTier;
  art: string;
  instant?: true;
}>;

export type InfiniteSnapshot = Readonly<{
  seed: number;
  rig: RigId;
  assists: InfiniteAssists;
  arena: string;
  level: number;
  xp: number;
  nextXp: number;
  elites: number;
  wave: number;
  recharge: number;
  pressure: string;
  leakWarning: boolean;
  nextEliteMs: number;
  eliteType: StandardEnemyId;
  eliteAlive: boolean;
  eliteHealth: number;
  rerolls: number;
  canReroll: boolean;
  cache?: Readonly<{x: number; y: number; remainingMs: number}>;
  sweptXp?: number;
  offers: readonly InfiniteOffer[];
  owned: readonly InfiniteOffer[];
  draft?: 'level' | 'elite';
  newBest: boolean;
  bestSaved: boolean;
}>;
