import type { RigId } from '../abilities/contract';
import type { StandardEnemyId } from '../enemies/types';

export type InfiniteAssists = Readonly<{autoFire: boolean; autoCast: boolean}>;
export const MANUAL_CONTROLS: InfiniteAssists = Object.freeze({autoFire:false, autoCast:false});

export type InfiniteSnapshot = Readonly<{
  seed: number;
  rig: RigId;
  assists: InfiniteAssists;
  usedAssists: InfiniteAssists;
  seedBest: number;
  arena: string;
  level: number;
  xp: number;
  nextXp: number;
  elites: number;
  wave: number;
  col: number;
  row: number;
  sectors: number;
  pressure: string;
  leakWarning: boolean;
  nextEliteMs: number;
  eliteType: StandardEnemyId;
  eliteAlive: boolean;
  eliteHealth: number;
  cache?: Readonly<{x: number; y: number; remainingMs: number}>;
  sweptXp?: number;
  newBest: boolean;
  bestSaved: boolean;
}>;
