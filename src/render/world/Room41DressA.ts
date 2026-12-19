import type {Group} from 'three';
import type {Rect, RoomTemplate} from '../../game/roguelike/types';
import {Matrix4} from 'three';
import type {OriginalKitInstance} from './OriginalShipKitAssets';
import {armory} from './Room41Armory';
import {freightHold} from './Room41FreightHold';
import {breachedLoadingBay} from './Room41BreachedLoadingBay';

export type Room41Dressing = Readonly<{
  id: 'armory' | 'freight-hold' | 'breached-loading-bay';
  /** A moved kit piece stays centred on the same reservation used by navigation. */
  machinery: readonly (string | {asset: string; sourceCenter: [number, number]; target: Rect})[];
  incident?: Readonly<{trace: string; color: string; retire: readonly string[]}>;
  traffic: Readonly<{
    deck: string; edge: string; lanes: string; trim: string;
    label: string; labelAt: readonly [number, number]; panel?: number;
  }>;
}>;

const rooms = new Map<string, Room41Dressing>([
  armory, freightHold, breachedLoadingBay,
].map(room => [room.id, room]));

export function room41KitA(id: string): OriginalKitInstance[] {
  const room = rooms.get(id);
  if (!room) return [];
  return room.machinery.map(piece => {
    const asset = typeof piece === 'string' ? piece : piece.asset;
    const matrix = new Matrix4();
    if (typeof piece !== 'string') {
      const {x, y, width, height} = piece.target;
      const [cx, cy] = piece.sourceCenter;
      matrix.makeTranslation((x + width / 2 - cx) / 32, 0, (y + height / 2 - cy) / 32);
    }
    return {
      pack: `p11-room41-${room.id}`, asset, matrix,
      purpose: 'Room 41 / ' + asset, cutaway: true, castShadow: true,
    };
  });
}

export function room41KeepInstanceA(id: string, instance: OriginalKitInstance): boolean {
  return !rooms.get(id)?.incident?.retire.includes(instance.asset);
}

/** 2D canvas floor traffic overlays are retired so the PBR tiled deck reads cleanly. */
export function addRoom41DeckA(_root: Group, _template: RoomTemplate): void {
  // Intentionally clean no-op: keep export intact for callers while preserving E10 PBR decking.
}
