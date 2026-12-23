/** Coplanar-safe deck height tiers (strictly above <0.022m kit floors, >= MIN_COPLANAR_SEPARATION_M = 0.004). */
export const DECK_Y_DECAL = 0.026;
export const DECK_Y_ZONE = 0.036;
export const DECK_Y_BURST = 0.046;
export const DECK_Y_ARC = 0.056;

/** Deterministic scalar hash in [0, 1). Zero Math.random() inside VFX core. */
export function hash1(seed: number): number {
  const s = Math.sin(seed * 12.9898 + 4.1414) * 43758.5453;
  return s - Math.floor(s);
}

/** Deterministic 2D hash in [0, 1). */
export function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Snappy 4-beat attack envelope: jumps cleanly to 1 over attackFrac, holds peak, drops fast. */
export function popEnvelope(t: number, attackFrac = 0.14): number {
  if (t <= 0) return 0;
  if (t >= 1) return 0;
  if (t < attackFrac) return t / Math.max(1e-4, attackFrac);
  const k = (t - attackFrac) / Math.max(1e-4, 1 - attackFrac);
  return Math.max(0, 1 - k * k);
}

/** Cutout erosion progress in [0, 1]: stays crisp and intact through holdFrac, then erodes fast. */
export function erodeEnvelope(t: number, startFade = 0.42): number {
  if (t <= startFade) return 0;
  if (t >= 1) return 1;
  const k = (t - startFade) / Math.max(1e-4, 1 - startFade);
  return k * k * (3 - 2 * k);
}

/** Elastic pop overshoot scale factor: bursts past 1.0 early, then settles at 1.0. */
export function overshootScale(t: number, peakScale = 1.24): number {
  if (t <= 0) return 0.15;
  if (t < 0.18) {
    const k = t / 0.18;
    return 0.15 + (peakScale - 0.15) * (1 - (1 - k) * (1 - k));
  }
  if (t < 0.42) {
    const k = (t - 0.18) / 0.24;
    return peakScale + (1 - peakScale) * (k * k * (3 - 2 * k));
  }
  return 1;
}

/** Stepped graphic clock (e.g. 24Hz for lightning/comic burst redraws). */
export function steppedClock(time: number, hz = 24): number {
  return Math.floor(Math.max(0, time) * hz);
}
