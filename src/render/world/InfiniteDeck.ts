import * as T from 'three';
import type { RoomTemplate } from '../../game/roguelike/types';
import type { OriginalKitInstance, OriginalKitPack } from './OriginalShipKitAssets';

// Bottom-centred model bounds in metres from the shipping kit manifests.
// The asymmetric housings need their pivot offset before the quarter-turn.
type Module = readonly [pack: OriginalKitPack, asset: string, width: number, height: number, depth: number, dx?: number, dz?: number];
type Deck = { deck: number; ink: string; long: Module; square: Module; bank: Module };
const turbine: Module = ['p11-maintenance', 'frost-manifold-turbines', 4.6, 2.28, 2.21, 0, .055];
const cradle: Module = ['p11-maintenance', 'containment-ring-cradle', 4.8, 1.71, 4.878, 0, .039];
const decks: Partial<Record<RoomTemplate['id'], Deck>> = {
  'freight-crossing': {
    deck: 0x9d987d, ink: '#ecaf55',
    long: ['p11-cargo', 'loading-wedged-pod', 6.7, 1.88, 2.364, 0, -.01],
    square: ['industrial', 'cargo-restraintbank-tall', 3.2, 1.707, 1.371, 0, .0355],
    bank: ['industrial', 'cargo-restraintbank', 3.2, .907, 1.371, 0, .0355],
  },
  'pump-ring': {
    deck: 0x91a699, ink: '#6ccfc4', long: turbine,
    square: ['p11-maintenance', 'lift-winch-machinery', 4.5, 2.15, 2.242, 0, .036],
    bank: ['industrial', 'pump-skid', 3.5, .907, 1.3],
  },
  'cold-aisle': {
    deck: 0x9ab3bb, ink: '#67d6ed',
    long: ['p11-clinical-security', 'awakening-berth-array', 10.6, 1.892, 2.282, 0, -.042],
    square: ['p11-clinical-security', 'passenger-sleeper-carrier', 2.95, 3.251, 1.867, 0, .184],
    bank: ['clinical', 'cryo-service-console', 2.5, .898, 1.148, 0, .024],
  },
  'security-lock': {
    deck: 0x919b98, ink: '#f0a470',
    long: ['security', 'security-baggage-conveyor', 3.2, .819, 1.196, 0, .048],
    square: ['security', 'security-guard-booth', 2.8, 1.938, 1.486, 0, .043],
    bank: ['security', 'security-console', 2.8, .901, 1.249, 0, .009],
  },
  'power-conduits': {
    deck: 0x988b72, ink: '#e4b760',
    long: ['p11-reactor', 'manual-authorisation-dais', 4.4, 2.045, 1.81, 0, .08],
    square: ['p11-reactor', 'reactor-crown', 4.828, 2.7, 4.666],
    bank: ['industrial', 'reactor-servicebay', 3.5, .907, 1.308, 0, .054],
  },
  'quarantine-cross': {
    deck: 0x9295af, ink: '#bda2f2', long: turbine, square: cradle,
    bank: ['industrial', 'shielding-servicebay', 3.5, .907, 1.306, 0, .053],
  },
  'hive-approach': {
    deck: 0x8e8079, ink: '#bbd27f',
    long: ['p11-infested', 'engulfed-milling-machine', 4.159, 2.939, 1.788, -.101, .046],
    square: ['p11-infested', 'ruptured-brood-plenum', 3.05, 2.31, 1.89, 0, -.055],
    bank: ['p11-infested', 'engulfed-repair-bench', 2.616, .979, 1.1, .008],
  },
};

export const infiniteDeckIds = Object.keys(decks) as RoomTemplate['id'][];

export function infiniteDeck(t: RoomTemplate): Deck {
  const scheme = decks[t.id];
  if (!scheme) throw new Error('Missing arena kit for ' + t.id);
  return scheme;
}

/** One bounded set of borrowed packs per layout. Keep the centre of each
 * machine tied to its collider. Tile short units instead of stretching them. */
export const UNITS_PER_BAY = 4;
export function infiniteEquipment(t: RoomTemplate): OriginalKitInstance[] {
  const scheme = infiniteDeck(t);
  const items: OriginalKitInstance[] = [];
  for (const [i, r] of t.obstacles.entries()) {
    const length = Math.max(r.width, r.height) / 32, depth = Math.min(r.width, r.height) / 32;
    // Two landmark bays flank each route. The others use lower, cheaper
    // service banks to keep the marine readable in a pack.
    const landmark = i < 4 && (i === 0 || i === 3) === Boolean(t.arenaSeed! & 1);
    const module = !landmark ? scheme.bank : length / depth < 1.5 ? scheme.square : scheme.long;
    const [pack, asset, w, h, d, dx = 0, dz = 0] = module;
    const columns = Math.max(1, Math.min(UNITS_PER_BAY, Math.round(length / (1.35 * w))));
    const rows = Math.max(1, Math.min(Math.floor(UNITS_PER_BAY / columns), Math.round(depth / (d * Math.min(1.35, length / columns / w)))));
    const cellW = length / columns, cellD = depth / rows;
    const angle = (r.width < r.height ? Math.PI / 2 : 0) + (i % 2 ? Math.PI : 0);
    const origin = new T.Matrix4().makeTranslation((r.x + r.width / 2) / 32, 0, (r.y + r.height / 2) / 32)
      .multiply(new T.Matrix4().makeRotationY(angle));
    for (let col = 0; col < columns; col++) for (let row = 0; row < rows; row++) {
      const matrix = origin.clone()
        .multiply(new T.Matrix4().makeTranslation((col + .5) * cellW - length / 2, 0, (row + .5) * cellD - depth / 2))
        .scale(new T.Vector3((cellW - .025) / w, Math.min(1.55 / h, Math.sqrt(cellW * cellD / (w * d))), (cellD - .025) / d))
        .multiply(new T.Matrix4().makeTranslation(-dx, 0, -dz));
      items.push({ pack, asset, matrix, cutaway: true, purpose: t.name + ' / bay ' + (i + 1) });
    }
  }
  return items;
}
