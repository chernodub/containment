import {room41OverloadFloor, room41OverloadFloorTraffic, room41OverloadFloorMark} from './Room41OverloadFloor';
import type {RoomTemplate} from '../../game/roguelike/types';
import type {OriginalKitInstance} from './OriginalShipKitAssets';

const kits: Readonly<Partial<Record<string, () => OriginalKitInstance[]>>> = {
  'overload-floor': room41OverloadFloor,
};

// Re-skin only the furnishing boxes represented by a new native-footprint asset.
const replacedFurnishings: Readonly<Partial<Record<string, readonly (readonly [number, number])[]>>> = {
  'overload-floor': [[54.11, 424], [59.55, 520], [51.55, 648]],
};

export function room41ReplacesFurnishing(room: RoomTemplate, x: number, z: number): boolean {
  return replacedFurnishings[room.id]?.some(([px, pz]) =>
    Math.abs(x - px) < 1 && Math.abs(z - pz) < 1) ?? false;
}

export function addRoom41Kit(room: RoomTemplate, instances: OriginalKitInstance[]): void {
  const kit = kits[room.id];
  if (!kit) return;
  instances.push(...kit());
}

export const room41Traffic: Readonly<Partial<Record<string, readonly (readonly [number, number, number, number])[]>>> = {
  'overload-floor': room41OverloadFloorTraffic,
};

export const room41Marks: Readonly<Partial<Record<string, readonly [number, number, string, boolean]>>> = {
  'overload-floor': room41OverloadFloorMark,
};
