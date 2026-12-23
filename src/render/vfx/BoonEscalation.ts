import type { BoonVisualMeta } from '../../game/roguelike/boonMeta';

export interface EscalationProfile {
  /** Scalar for radius/length (1.00 .. 1.38). */
  readonly scale: number;
  /** Scalar for HDR emission peak (1.00 .. 1.65 on High; capped <=1.15 on Low). */
  readonly hdr: number;
  /** Scalar for 3D shard/particle burst count (1.00 .. 1.75 on High; 0.5 on Low). */
  readonly density: number;
  /** Scalar for pooled light intensity (0.85 .. 1.50). */
  readonly light: number;
  /** Scalar for aftermath linger duration (1.00 .. 1.35). */
  readonly linger: number;
  /** Discrete visual complexity step: 0 (base), 1 (uncommon/lv2), 2 (rare/overclock/lv3+), 3 (experimental/singular/t5). */
  readonly step: 0 | 1 | 2 | 3;
}

export interface EscalationProfileMutable {
  scale: number;
  hdr: number;
  density: number;
  light: number;
  linger: number;
  step: 0 | 1 | 2 | 3;
}

export function createEscalationProfile(): EscalationProfileMutable {
  return { scale: 1, hdr: 1, density: 1, light: 1, linger: 1, step: 0 };
}

/** Deterministic, allocation-free lookup computing visual escalation from rarity, level, potency, stacks & resonance. */
export function resolveEscalation(
  meta: BoonVisualMeta | undefined,
  low: boolean,
  out: EscalationProfileMutable,
): EscalationProfile {
  if (!meta) {
    out.scale = 1;
    out.hdr = low ? 1 : 1;
    out.density = low ? 0.5 : 1;
    out.light = 0.85;
    out.linger = 1;
    out.step = 0;
    return out;
  }

  const rarity = meta.rarity ?? 0;
  const level = meta.level ?? 1;
  const tier = meta.tier ?? 1;
  const stacks = meta.stacks ?? 0;
  const res = meta.resonant ? 1 : 0;

  let step: 0 | 1 | 2 | 3 = 0;
  if (rarity >= 3 || level >= 4 || tier >= 4) step = 3;
  else if (rarity >= 2 || level >= 3 || tier >= 3 || res) step = 2;
  else if (rarity >= 1 || level >= 2 || stacks >= 2 || tier === 2) step = 1;

  if (step === 0) {
    out.scale = 1.0;
    out.hdr = 1.0;
    out.density = 1.0;
    out.light = 0.85;
    out.linger = 1.0;
  } else if (step === 1) {
    out.scale = 1.12;
    out.hdr = 1.2;
    out.density = 1.25;
    out.light = 1.05;
    out.linger = 1.1;
  } else if (step === 2) {
    out.scale = 1.24;
    out.hdr = 1.42;
    out.density = 1.5;
    out.light = 1.28;
    out.linger = 1.22;
  } else {
    out.scale = 1.35;
    out.hdr = 1.65;
    out.density = 1.75;
    out.light = 1.5;
    out.linger = 1.35;
  }

  // Slight continuous boost from potency (e.g. 1.0..2.8) clamped tightly
  const potBoost = meta.potency ? Math.min(0.08, Math.max(0, (meta.potency - 1) * 0.05)) : 0;
  out.scale = Math.min(1.38, out.scale + potBoost * 0.4);
  if (low) {
    out.hdr = Math.min(1.15, out.hdr);
    out.density = 0.5;
  }
  out.step = step;
  return out;
}

const clamp01 = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t);

/** Cadence curve helpers (t in 0..1) for anticipation -> snap impact -> crisp aftermath. */
export const Cadence = {
  /** Fast 0->1 punch in first 12%, sharp hold, crisp exponential tail. */
  impactSnap(t: number): number {
    const x = clamp01(t);
    if (x < 0.12) {
      const k = x / 0.12;
      return k * k * (3 - 2 * k);
    }
    const tail = (x - 0.12) / 0.88;
    return Math.exp(-3.2 * tail) * (1 - tail * 0.15);
  },
  /** Slow wind-up 0->0.35 (anticipation), vertical snap at 0.35->0.45, smooth release. */
  windupBurst(t: number): number {
    const x = clamp01(t);
    if (x < 0.35) {
      const k = x / 0.35;
      return 0.22 * k * k;
    }
    if (x < 0.45) {
      const k = (x - 0.35) / 0.1;
      return 0.22 + 0.78 * (1 - (1 - k) * (1 - k) * (1 - k));
    }
    const tail = (x - 0.45) / 0.55;
    return 1 - tail * tail;
  },
  /** Inward suction collapse (1 -> 0.15) before final zero-frame flash. */
  implode(t: number): number {
    const x = clamp01(t);
    if (x > 0.9) return 0.15 + ((x - 0.9) / 0.1) * 0.85;
    const k = x / 0.9;
    return 1 - 0.85 * k * k;
  },
  /** Aftermath deck scar / frost linger: instant peak, 60% plateau, smooth dissolve. */
  aftermath(t: number): number {
    const x = clamp01(t);
    if (x < 0.08) return x / 0.08;
    if (x < 0.6) return 1 - ((x - 0.08) / 0.52) * 0.14;
    const tail = (x - 0.6) / 0.4;
    return 0.86 * (1 - tail * tail);
  },
} as const;
