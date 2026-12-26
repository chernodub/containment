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

/** Stable phase for a persistent visual, independent of world position. */
export function keyHash01(key: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return hash1((h % 100000) * 0.0137 + 1.0);
}

/** Deterministic 2D hash in [0, 1). */
export function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Smooth Hermite attack + gentle cubic ease-out envelope (zero cliff drop-offs). */
export function popEnvelope(t: number, attackFrac = 0.20): number {
  if (t <= 0 || t >= 1) return 0;
  const a = Math.max(0.05, Math.min(0.6, attackFrac));
  if (t < a) {
    const k = t / a;
    return k * k * (3 - 2 * k);
  }
  const k = (t - a) / Math.max(1e-4, 1 - a);
  return Math.max(0, Math.pow(1 - k, 2.2));
}

/** Cutout erosion progress in [0, 1]: stays crisp and intact through holdFrac, then erodes smoothly. */
export function erodeEnvelope(t: number, startFade = 0.42): number {
  if (t <= startFade) return 0;
  if (t >= 1) return 1;
  const k = (t - startFade) / Math.max(1e-4, 1 - startFade);
  return k * k * (3 - 2 * k);
}

/** Calm smooth overshoot scale factor: gently rises to peakScale (<= 1.06) then settles at 1.0. */
export function overshootScale(t: number, peakScale = 1.06): number {
  const capped = Math.min(1.06, Math.max(1, peakScale));
  if (t <= 0) return 0.22;
  if (t < 0.22) {
    const k = t / 0.22;
    const smooth = k * k * (3 - 2 * k);
    return 0.22 + (capped - 0.22) * smooth;
  }
  if (t < 0.48) {
    const k = (t - 0.22) / 0.26;
    return capped + (1 - capped) * (k * k * (3 - 2 * k));
  }
  return 1;
}

/** Smooth continuous low-frequency phase helper (clamped <= 2.5 Hz; replaces 24 Hz stepped strobing). */
export function smoothMotionPhase(time: number, hz = 2.0, reducedMotion = false): number {
  const safeHz = Math.min(2.5, Math.max(0.05, hz));
  return Math.max(0, time) * safeHz * (reducedMotion ? 0.25 : 1);
}

/** Backwards-compatible continuous low-frequency phase clock (never steps at > 2.5 Hz). */
export function steppedClock(time: number, hz = 2.0, reducedMotion = false): number {
  return smoothMotionPhase(time, hz, reducedMotion);
}
