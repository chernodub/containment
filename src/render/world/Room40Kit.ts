import {Matrix4} from 'three';
import type {RoomTemplate} from '../../game/roguelike/types';
import type {OriginalKitInstance, OriginalKitPack} from './OriginalShipKitAssets';

const kits: Readonly<Record<string, readonly [OriginalKitPack, string, number]>> = {
  'manual-control-chamber': ['p11-room40-manual', 'authorization-bank', 5],
  'coolant-plant': ['p11-room40-coolant', 'coolant-pump', 6],
  'swarm-junction': ['p11-room40-swarm', 'brood-plenum', 2],
  'shielding-gate': ['p11-room40-shielding', 'shield-machinery', 3],
};

export function room40Kit(room: RoomTemplate): OriginalKitInstance[] {
  const id = room.id;
  const kit = kits[id];
  if (!kit) return [];
  const [pack, asset, count] = kit;
  const instances: OriginalKitInstance[] = Array.from({length: count}, (_, index) => ({
    pack, asset: `${asset}-${index}`, matrix: new Matrix4(), purpose: 'Room 40 / ' + asset,
    cutaway: true, castShadow: true,
  }));
  if (id === 'coolant-plant') instances.push({
    pack, asset: 'ruptured-header-and-pump', matrix: new Matrix4(),
    purpose: 'Room 40 / connected pressure failure', cutaway: true, castShadow: true,
  });
  if (id === 'shielding-gate') {
    // The exported slide is anchored to the original port corner (401,314).
    const slide = room.incidentObstacles?.[0];
    const matrix = new Matrix4();
    if (slide) matrix.makeTranslation((slide.x - 401) / 32, 0, (slide.y - 314) / 32);
    instances.push({pack, asset: 'jammed-shield-leaf', matrix,
      purpose: 'Room 40 / jammed shield leaf', cutaway: true, castShadow: true});
  }
  if (id === 'swarm-junction') {
    for (const index of [0,1]) instances.push({
      pack, asset: `devoured-vent-${index}`, purpose: 'Room 40 / breached plenum crown',
      matrix: new Matrix4(), castShadow: true, cutaway: true,
    });
    for (const [index, breach] of room.breaches.entries()) {
      const angle = [0, -.88, -.48, Math.PI * .84][index];
      instances.push({
        pack, asset: 'torn-breach-hatch', purpose: 'Room 40 / flush brood breach',
        matrix: new Matrix4().makeRotationY(angle).setPosition(breach.x / 32, 0, breach.y / 32),
        castShadow: false,
      });
    }
    for (const index of [0,1]) instances.push({
      pack, asset: `airway-jamb-${index}`, purpose: 'Room 40 / north throat jamb',
      matrix: new Matrix4(), castShadow: true, cutaway: true,
    });
  }
  return instances;
}
