import type { WeaponId } from '../../game/combat/types';

/** Lengths in metres. Exposure controls a distance behind the round, independent of display refresh. */
export const DISCHARGE: Record<WeaponId, {
  length: number; breadth: number; life: number; light: number; tint: number; travel: number; exposure: number; width: number;
}> = {
  pistol:  { length: .44, breadth: .36, life: .068, light: 12, tint: 0xffd88a, travel: 5, exposure: .026, width: .054 },
  rifle:   { length: .60, breadth: .32, life: .075, light: 15, tint: 0xffd88a, travel: 6, exposure: .028, width: .066 },
  shotgun: { length: .72, breadth: .48, life: .088, light: 21, tint: 0xff941a, travel: 8, exposure: .036, width: .058 },
  plasma:  { length: .52, breadth: .38, life: .075, light: 14, tint: 0x18ffdd, travel: 7, exposure: .042, width: .090 },
  rocket:  { length: .66, breadth: .44, life: .095, light: 19, tint: 0xff941a, travel: 9, exposure: .040, width: .118 },
};

/** Renderer-only parabola from release height to the deck over the native fuse. */
export function grenadeHeight(life: number): number {
  const phase = 1 - life / 1.1;
  return 1 + phase * (5.14 - 6.05 * phase);
}
