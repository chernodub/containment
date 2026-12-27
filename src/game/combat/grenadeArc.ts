/** Metres above deck during the native fuse, shared by collision and rendering. */
export function grenadeHeight(life: number, supportM = 0): number {
  const phase = 1 - life / 1.1;
  return Math.max(supportM + .09, 1 + phase * (5.14 - 6.05 * phase));
}
