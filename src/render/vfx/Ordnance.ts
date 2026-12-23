import type { WeaponId } from '../../game/combat/types';

/** Lengths in metres. Exposure controls a distance behind the round, independent of display refresh. */
export const DISCHARGE: Record<WeaponId, {
  length: number; breadth: number; life: number; light: number; tint: number; travel: number; exposure: number; width: number;
}> = {
  pistol:  { length: .73, breadth: .62, life: .070, light: 13, tint: 0xffb21e, travel: 5, exposure: .032, width: .072 },
  rifle:   { length: .99, breadth: .51, life: .062, light: 16, tint: 0xffcf78, travel: 6, exposure: .038, width: .068 },
  shotgun: { length: 1.14, breadth: .8, life: .095, light: 23, tint: 0xffb21e, travel: 9, exposure: .025, width: .047 },
  plasma:  { length: .72, breadth: .58, life: .100, light: 14, tint: 0x5ceeff, travel: 8, exposure: .065, width: .088 },
  rocket:  { length: .84, breadth: .61, life: .115, light: 19, tint: 0xffb21e, travel: 9, exposure: .055, width: .073 },
};

/** Renderer-only parabola from release height to the deck over the native fuse. */
export function grenadeHeight(life: number): number {
  const phase = 1 - life / 1.1;
  return 1 + phase * (5.14 - 6.05 * phase);
}
