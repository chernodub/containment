import {Matrix4} from 'three';
import type {RoomTemplate} from '../../game/roguelike/types';
import type {OriginalKitInstance, OriginalKitPack} from './OriginalShipKitAssets';

const kits: Readonly<Record<string, readonly [OriginalKitPack, string, number]>> = {
  'manual-control-chamber': ['p11-room40-manual', 'authorization-bank', 5],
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
  return instances;
}
