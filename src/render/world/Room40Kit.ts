import {Matrix4} from 'three';
import type {RoomTemplate} from '../../game/roguelike/types';
import type {OriginalKitInstance, OriginalKitPack} from './OriginalShipKitAssets';

const kits: Readonly<Record<string, readonly [OriginalKitPack, string, number]>> = {
  'manual-control-chamber': ['p11-room40-manual', 'authorization-bank', 5],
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
  if (id === 'shielding-gate') {
    // The exported slide is anchored to the original port corner (401,314).
    const slide = room.incidentObstacles?.[0];
    const matrix = new Matrix4();
    if (slide) matrix.makeTranslation((slide.x - 401) / 32, 0, (slide.y - 314) / 32);
    instances.push({pack, asset: 'jammed-shield-leaf', matrix,
      purpose: 'Room 40 / jammed shield leaf', cutaway: true, castShadow: true});
  }
  return instances;
}
