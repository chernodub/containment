import { CelInkPalette, CelStrip } from './CelVfxAssets';
import { CelParticleShape } from './CelParticlePool';
import type { HeroCelSink } from './heroCelFx';

const TAU = Math.PI * 2;

function hash(seed: number, i: number): number {
  const s = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

function bezierWhip(
  p0: readonly [number, number, number],
  p1: readonly [number, number, number],
  p2: readonly [number, number, number],
  p3: readonly [number, number, number],
  steps: number,
  maxWidth: number,
  tipWidth = 0.025,
): { pts: [number, number, number][]; widths: number[] } {
  const pts: [number, number, number][] = [];
  const widths: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const o = 1 - u;
    pts.push([
      o * o * o * p0[0] + 3 * o * o * u * p1[0] + 3 * o * u * u * p2[0] + u * u * u * p3[0],
      o * o * o * p0[1] + 3 * o * o * u * p1[1] + 3 * o * u * u * p2[1] + u * u * u * p3[1],
      o * o * o * p0[2] + 3 * o * o * u * p1[2] + 3 * o * u * u * p2[2] + u * u * u * p3[2],
    ]);
    const w = tipWidth + (maxWidth - tipWidth) * Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.88) ** 0.72 * (1 - 0.78 * u ** 1.45);
    widths.push(Math.max(tipWidth, w));
  }
  return { pts, widths };
}

// Canonical DAC Division Palettes (strictly preserving color discipline!)
export const CEL_PYRO = { ink: 0x28170e, amber: 0xf57c00, gold: 0xffb703, core: 0xfff6cc } as const;
export const CEL_CRYO = { ink: 0x061d40, deep: 0x004ca8, cyan: 0x0cd6ff, white: 0xf4ffff } as const;
export const CEL_ARC = { ink: 0x160534, violet: 0x6d28d9, deep: 0x9333ea, light: 0xc084fc, cyan: 0x22eeff, white: 0xffffff } as const;
export const CEL_ORD = { ink: 0x18191e, steel: 0x686e78, stone: 0x827c78, gold: 0xffc341, white: 0xfff7e9, dust: 0xa6947c, dustHi: 0xd4c3ab } as const;
// Logistics: tactical emerald-teal (clearly separated from chartreuse acid #a3e635!)
export const CEL_LOG = { ink: 0x052e22, deep: 0x059669, mint: 0x34d399, core: 0xecfdf5, brass: 0xf5be54 } as const;
// Vitality: reserved strictly for suit-heal / Phase Drain
export const CEL_ROSE = { ink: 0x3b0a1f, deep: 0xd6336c, mid: 0xff658a, core: 0xfff0f5 } as const;

const hdrOf = (low: boolean, v: number) => (low ? Math.min(1.25, v) : v);

/**
 * Escalation step scaling so Tier 0/1 stays crisp & uncluttered while Tier 3 pops unmistakably.
 */
function stepMul(step: 0 | 1 | 2 | 3): number {
  return step === 0 ? 0.78 : step === 1 ? 0.96 : step === 2 ? 1.14 : 1.34;
}

// ============================================================================
// PYRO — Remaining Catalog & Ability Cel Signatures
// ============================================================================

export function spawnPyroCelBurst(
  sink: HeroCelSink,
  x: number,
  z: number,
  radius: number,
  seed: number,
  step: 0 | 1 | 2 | 3 = 1,
  withScorch = true,
  scaleOverride = 1,
): void {
  const low = sink.low;
  const sm = stepMul(step) * scaleOverride;
  const r = Math.max(1.2, radius) * (0.85 + 0.15 * sm);
  const hdr = (v: number) => hdrOf(low, v);

  if (withScorch) {
    sink.spawnFlipbook({
      strip: CelStrip.CrackDecal,
      x, y: 0.040, z,
      scale: r * 1.18, endScale: r * 1.32,
      rot: seed * 0.7,
      life: 1.15 + step * 0.22,
      orient: 'deck',
      color: CEL_PYRO.amber, coreColor: 0xffd447, palette: CelInkPalette.Pyro,
      hdr: hdr(1.65 + step * 0.15), startProgress: 0.30,
    });
  }

  sink.spawnFlipbook({
    strip: CelStrip.FireBurst,
    x, y: 0.42 * Math.min(1.4, sm), z,
    scale: r * 0.92, endScale: r * 1.14,
    rot: (hash(seed, 1) - 0.5) * 0.6,
    life: 0.46 + step * 0.06,
    orient: 'upright', tilt: 0.68,
    color: step >= 3 ? CEL_PYRO.gold : CEL_PYRO.amber,
    coreColor: CEL_PYRO.core,
    palette: CelInkPalette.Pyro,
    hdr: hdr(2.25 + step * 0.18), startProgress: 0.18,
  });

  if (!low && step >= 2) {
    sink.spawnFlipbook({
      strip: CelStrip.FireBurst,
      x, y: 0.12, z,
      scale: r * 0.95, endScale: r * 1.16,
      rot: seed + 0.8,
      life: 0.48,
      orient: 'deck',
      color: CEL_PYRO.gold, coreColor: CEL_PYRO.core, palette: CelInkPalette.Pyro,
      hdr: hdr(2.2 + step * 0.12), startProgress: 0.22,
    });
  }

  // Calligraphic S-curve solar whips scaling count & reach with tier
  const whipCount = low ? 2 : step === 0 ? 2 : step === 1 ? 3 : step === 2 ? 4 : 6;
  const steps = low ? 5 : 9;
  for (let i = 0; i < whipCount; i++) {
    const a = seed * 0.4 + (i * TAU) / whipCount + (hash(seed, i * 3) - 0.5) * 0.35;
    const ca = Math.cos(a), sa = Math.sin(a);
    const px = -sa, pz = ca;
    const reach = r * (0.95 + (step >= 2 ? 0.28 : 0.1) + hash(seed + 7, i) * 0.22);
    const sway = (i % 2 === 0 ? 1 : -1) * reach * 0.46;
    const lift = (0.72 + step * 0.22 + hash(seed + 13, i) * 0.35) * scaleOverride;
    const { pts, widths } = bezierWhip(
      [x + ca * 0.12, 0.28, z + sa * 0.12],
      [x + ca * reach * 0.36 + px * sway, lift * 0.6, z + sa * reach * 0.36 + pz * sway],
      [x + ca * reach * 0.78 - px * sway * 0.65, lift * 0.95, z + sa * reach * 0.78 - pz * sway * 0.65],
      [x + ca * reach, lift * 0.78, z + sa * reach],
      steps,
      (0.36 + step * 0.11) * scaleOverride,
      0.025,
    );
    sink.ribbons.curveSmear(pts, widths, i % 2 === 0 ? CEL_PYRO.amber : CEL_PYRO.gold, CEL_PYRO.core, CEL_PYRO.ink, 0.42 + step * 0.05, hdr(2.4 + step * 0.1), 0.96);
  }

  // Sweeping golden heat ring arc for higher tiers
  if (!low && step >= 2) {
    const arcs = step >= 3 ? 3 : 2;
    for (let i = 0; i < arcs; i++) {
      const a0 = seed + (i * TAU) / arcs;
      sink.ribbons.arcSmear(x, 0.24 + i * 0.08, z, r * (0.78 + i * 0.14), a0, a0 + 1.05, 0.22 + step * 0.05, CEL_PYRO.gold, CEL_PYRO.core, CEL_PYRO.ink, 0.44, hdr(2.45), 9);
    }
  }

  // Velocity-stretched razor embers & action streaks
  const count = low ? 6 : 10 + step * 9;
  for (let i = 0; i < count; i++) {
    const a = hash(seed + 17, i) * TAU;
    const spd = (3.4 + hash(seed + 19, i) * 5.8) * (0.85 + step * 0.12);
    const isLine = i % 4 === 0;
    sink.spawnParticle({
      shape: isLine ? CelParticleShape.SpeedLine : i % 2 === 0 ? CelParticleShape.Spark : CelParticleShape.Ember,
      x: x + Math.cos(a) * (0.2 + hash(seed, i) * r * 0.25),
      y: 0.34 + hash(seed + 23, i) * 0.55,
      z: z + Math.sin(a) * (0.2 + hash(seed, i) * r * 0.25),
      vx: Math.cos(a) * spd,
      vy: 1.4 + hash(seed + 29, i) * (2.6 + step * 0.6),
      vz: Math.sin(a) * spd,
      life: (isLine ? 0.26 : 0.44) + hash(seed + 31, i) * 0.18,
      size: isLine ? 0.20 + step * 0.02 : 0.12 + step * 0.02,
      color: i % 3 === 0 ? CEL_PYRO.core : i % 2 === 0 ? CEL_PYRO.gold : CEL_PYRO.amber,
      inkColor: CEL_PYRO.ink,
      gravity: isLine ? -2 : -6.5,
      drag: 1.6,
      bounce: 0.38,
      stretch: isLine ? 0.40 : 0.28,
      hdr: hdr(2.6 + step * 0.1),
    });
  }

  sink.flash?.(x, 1.25, z, 0xffa61a, 24 + step * 11, Math.max(7, r * 3.0), 0.30, Math.max(2, step));
  sink.bounce?.(x, z, Math.max(4.0, r * 1.9), 0xffa61a, 0.55 + step * 0.14, 0.32);
  if (step >= 2) sink.shock?.(x, z, r * 1.15, 0.48 + step * 0.08, 0.30, true);
}

/** Sweeping solar Bezier whip arc between two world points (Ember Relay, Torch Pass, Phoenix, Comet Trail). */
export function spawnPyroCelWhipArc(
  sink: HeroCelSink,
  ax: number,
  az: number,
  bx: number,
  bz: number,
  seed: number,
  width = 0.42,
  arch = 1.15,
  life = 0.40,
): void {
  const low = sink.low;
  const dx = bx - ax, dz = bz - az;
  const len = Math.hypot(dx, dz) || 1;
  const px = -dz / len, pz = dx / len;
  const sway = (hash(seed, 3) > 0.5 ? 1 : -1) * Math.min(1.4, len * 0.22);
  const { pts, widths } = bezierWhip(
    [ax, 0.55, az],
    [ax + dx * 0.32 + px * sway, 0.55 + arch * 0.85, az + dz * 0.32 + pz * sway],
    [ax + dx * 0.72 - px * sway * 0.5, 0.55 + arch * 0.95, az + dz * 0.72 - pz * sway * 0.5],
    [bx, 0.48, bz],
    low ? 5 : 10,
    width,
    0.03,
  );
  sink.ribbons.curveSmear(pts, widths, CEL_PYRO.amber, CEL_PYRO.core, CEL_PYRO.ink, life, hdrOf(low, 2.55), 0.97);
  if (!low) {
    const inner = bezierWhip(
      [ax, 0.58, az],
      [ax + dx * 0.34 + px * sway * 0.5, 0.65 + arch * 0.65, az + dz * 0.34 + pz * sway * 0.5],
      [ax + dx * 0.74 - px * sway * 0.3, 0.62 + arch * 0.72, az + dz * 0.74 - pz * sway * 0.3],
      [bx, 0.52, bz],
      8,
      width * 0.54,
      0.02,
    );
    sink.ribbons.curveSmear(inner.pts, inner.widths, CEL_PYRO.gold, CEL_PYRO.core, CEL_PYRO.ink, life * 0.88, hdrOf(low, 2.7), 0.95);
  }
}

/** Towering cyclonic solar pillar (Firestorm, Second Sun, Red Giant, Meltdown Core). */
export function spawnPyroCelPillar(
  sink: HeroCelSink,
  x: number,
  z: number,
  radius: number,
  height: number,
  seed: number,
  step: 0 | 1 | 2 | 3 = 3,
): void {
  const low = sink.low;
  const r = Math.max(1.4, radius);
  const h = Math.max(2.0, height);
  const hdr = (v: number) => hdrOf(low, v);
  spawnPyroCelBurst(sink, x, z, r, seed, step, true, 1.0);
  const coils = low ? 2 : 4;
  for (let i = 0; i < coils; i++) {
    const a0 = seed + (i * TAU) / coils;
    const pts: [number, number, number][] = [];
    const widths: number[] = [];
    const segs = low ? 6 : 12;
    for (let s = 0; s <= segs; s++) {
      const u = s / segs;
      const a = a0 + u * 2.6;
      const rr = r * (0.28 + 0.52 * u);
      pts.push([x + Math.cos(a) * rr, 0.25 + u * h, z + Math.sin(a) * rr]);
      widths.push(Math.max(0.04, 0.62 * (1 - u * 0.68) * Math.sin(Math.min(1, u * 1.4) * Math.PI * 0.85)));
    }
    sink.ribbons.curveSmear(pts, widths, i % 2 === 0 ? CEL_PYRO.amber : CEL_PYRO.gold, CEL_PYRO.core, CEL_PYRO.ink, 0.58, hdr(2.6), 0.96);
  }
  sink.flash?.(x, 1.8, z, 0xffb020, 62, Math.max(11, r * 3.6), 0.44, 3);
  sink.bounce?.(x, z, Math.max(7, r * 2.2), 0xffa61a, 0.95, 0.42);
}

/** Forward sweeping fire cone / Phoenix wing sweep. */
export function spawnPyroCelSweep(
  sink: HeroCelSink,
  x: number,
  z: number,
  angle: number,
  range: number,
  halfArc: number,
  seed: number,
): void {
  const low = sink.low;
  const r = Math.max(1.5, range);
  const hdr = (v: number) => hdrOf(low, v);
  const bands = low ? 2 : 3;
  for (let i = 0; i < bands; i++) {
    const rr = r * (0.52 + i * 0.22);
    sink.ribbons.arcSmear(
      x, 0.36 + i * 0.14, z,
      rr, angle - halfArc * (1.0 - i * 0.1), angle + halfArc * (1.0 - i * 0.1),
      0.56 - i * 0.12,
      i % 2 === 0 ? CEL_PYRO.amber : CEL_PYRO.gold,
      CEL_PYRO.core, CEL_PYRO.ink,
      0.42, hdr(2.55), 10,
    );
  }
  const cx = x + Math.cos(angle) * r * 0.38;
  const cz = z + Math.sin(angle) * r * 0.38;
  sink.spawnFlipbook({
    strip: CelStrip.FireBurst,
    x: cx, y: 0.42, z: cz,
    scale: r * 0.40, endScale: r * 0.54,
    rot: angle, life: 0.38, orient: 'upright', tilt: 0.68,
    color: CEL_PYRO.amber, coreColor: CEL_PYRO.core, palette: CelInkPalette.Pyro,
    hdr: hdr(2.35), startProgress: 0.18,
  });
  const count = low ? 6 : 16;
  for (let i = 0; i < count; i++) {
    const a = angle + (hash(seed + 5, i) * 2 - 1) * halfArc;
    const spd = 4.6 + hash(seed + 11, i) * 6.4;
    sink.spawnParticle({
      shape: i % 3 === 0 ? CelParticleShape.SpeedLine : CelParticleShape.Ember,
      x: x + Math.cos(a) * 0.4, y: 0.46, z: z + Math.sin(a) * 0.4,
      vx: Math.cos(a) * spd, vy: 1.1 + hash(seed + 17, i) * 2.4, vz: Math.sin(a) * spd,
      life: 0.36 + hash(seed + 23, i) * 0.16, size: 0.16,
      color: i % 2 === 0 ? CEL_PYRO.gold : CEL_PYRO.core, inkColor: CEL_PYRO.ink,
      gravity: -4.5, drag: 1.5, stretch: 0.34, hdr: hdr(2.6),
    });
  }
  sink.bounce?.(cx, cz, Math.max(4.5, r * 1.4), 0xffa61a, 0.7, 0.3);
}

/** Crisp cel-inked scalding steam cloud + solar ember sparks (Thermal Shock, Steam Engine). */
export function spawnPyroCelSteamBurst(
  sink: HeroCelSink,
  x: number,
  z: number,
  radius: number,
  seed: number,
  scale = 1,
): void {
  const low = sink.low;
  const r = Math.max(1.4, radius) * scale;
  const hdr = (v: number) => hdrOf(low, v);
  const puffs = low ? 3 : 7;
  for (let i = 0; i < puffs; i++) {
    const a = seed + (i * TAU) / puffs + (hash(seed, i) - 0.5) * 0.35;
    const dr = i === 0 ? 0.15 : r * (0.42 + hash(seed + 3, i) * 0.38);
    sink.spawnFlipbook({
      strip: CelStrip.SmokeBillow,
      x: x + Math.cos(a) * dr, y: 0.42 + (i % 3) * 0.22, z: z + Math.sin(a) * dr,
      vx: Math.cos(a) * 1.25, vy: 0.85 + hash(seed + 7, i) * 0.7, vz: Math.sin(a) * 1.25,
      scale: (0.85 + hash(seed + 11, i) * 0.48) * scale,
      endScale: (1.35 + hash(seed + 13, i) * 0.55) * scale,
      rot: hash(seed + 17, i) * TAU,
      life: 0.68, orient: 'billboard',
      color: i % 2 === 0 ? 0xcadbe6 : 0xe4e2dc,
      coreColor: 0xf8fbff,
      palette: CelInkPalette.Neutral,
      alpha: 0.94, hdr: hdr(0.95), startProgress: 0.16 + (i % 3) * 0.08,
    });
  }
  // Dual solar-amber & cryo-cyan scalding steam rim arcs
  sink.ribbons.arcSmear(x, 0.28, z, r * 0.76, seed, seed + 1.55, 0.28 * scale, CEL_PYRO.gold, CEL_PYRO.core, CEL_PYRO.ink, 0.42, hdr(2.4), 9);
  sink.ribbons.arcSmear(x, 0.34, z, r * 0.82, seed + Math.PI, seed + Math.PI + 1.55, 0.28 * scale, CEL_CRYO.cyan, CEL_CRYO.white, CEL_CRYO.ink, 0.42, hdr(2.35), 9);
  const sparks = low ? 6 : 16;
  for (let i = 0; i < sparks; i++) {
    const a = hash(seed + 29, i) * TAU;
    const spd = 3.8 + hash(seed + 31, i) * 5.2;
    const warm = i % 2 === 0;
    sink.spawnParticle({
      shape: i % 3 === 0 ? CelParticleShape.StarGlint : CelParticleShape.Spark,
      x: x + Math.cos(a) * 0.3, y: 0.55 + hash(seed + 37, i) * 0.5, z: z + Math.sin(a) * 0.3,
      vx: Math.cos(a) * spd, vy: 1.5 + hash(seed + 41, i) * 2.5, vz: Math.sin(a) * spd,
      life: 0.42, size: 0.15,
      color: warm ? CEL_PYRO.gold : CEL_CRYO.cyan,
      inkColor: warm ? CEL_PYRO.ink : CEL_CRYO.ink,
      gravity: -6, drag: 1.7, stretch: 0.3, hdr: hdr(2.6),
    });
  }
  sink.bounce?.(x, z, Math.max(4.5, r * 1.8), 0x7ef2ff, 0.65, 0.34);
}

// ============================================================================
// CRYO — Remaining Catalog & Ability Cel Signatures
// ============================================================================

export function spawnCryoCelBurst(
  sink: HeroCelSink,
  x: number,
  z: number,
  radius: number,
  seed: number,
  step: 0 | 1 | 2 | 3 = 1,
  withCrack = true,
  scaleOverride = 1,
): void {
  const low = sink.low;
  const sm = stepMul(step) * scaleOverride;
  const r = Math.max(1.2, radius) * (0.86 + 0.14 * sm);
  const hdr = (v: number) => hdrOf(low, v);

  if (withCrack) {
    sink.spawnFlipbook({
      strip: CelStrip.CrackDecal,
      x, y: 0.042, z,
      scale: r * 1.24, endScale: r * 1.38,
      rot: seed * 0.9, life: 1.3 + step * 0.25, orient: 'deck',
      color: CEL_CRYO.cyan, coreColor: CEL_CRYO.white, palette: CelInkPalette.Cryo,
      hdr: hdr(1.85 + step * 0.1), startProgress: 0.24,
    });
  }

  sink.spawnFlipbook({
    strip: CelStrip.FrostShatter,
    x, y: 0.72 * Math.min(1.35, sm), z,
    scale: r * 0.78, endScale: r * 0.98,
    rot: (hash(seed, 3) - 0.5) * 0.5, life: 0.44 + step * 0.06,
    orient: 'upright', tilt: 0.55,
    color: CEL_CRYO.cyan, coreColor: CEL_CRYO.white, palette: CelInkPalette.Cryo,
    hdr: hdr(2.35 + step * 0.12), startProgress: 0.18,
  });

  if (sink.spawnMesh) {
    const spires = low ? Math.min(2, 1 + step) : 1 + step * 2;
    for (let i = 0; i < spires; i++) {
      const a = seed + (i * TAU) / Math.max(1, spires);
      const dist = i === 0 ? 0.18 : r * (0.42 + (i % 2) * 0.22);
      const h = (0.78 + step * 0.28 + (i === 0 ? 0.35 : 0)) * scaleOverride;
      sink.spawnMesh({
        kind: i % 2 === 0 ? 'vfx_crystal_cluster' : 'vfx_crystal_obelisk',
        x: x + Math.cos(a) * dist, y: 0.0, z: z + Math.sin(a) * dist,
        scale: [(0.42 + step * 0.08) * scaleOverride, h, (0.42 + step * 0.08) * scaleOverride],
        endScale: 1.12,
        rotX: Math.sin(a) * 0.32, rotY: -a, rotZ: -Math.cos(a) * 0.32,
        life: 0.68 + step * 0.12,
        color: i % 2 === 0 ? 0x0b4fd6 : CEL_CRYO.deep,
        rimColor: i % 2 === 0 ? CEL_CRYO.cyan : 0x7ef2ff,
        roughness: 0.10, metallic: 0.06, subsurface: 0.95, emissiveCore: 0.88,
        fresnel: 2.35, rimStrength: 0.98, hdr: hdr(2.35 + step * 0.1), curve: 'snap',
      });
    }
  }

  const arcs = low ? 2 : 2 + step;
  for (let i = 0; i < arcs; i++) {
    const a0 = seed * 0.5 + (i * TAU) / arcs;
    sink.ribbons.arcSmear(x, 0.26 + (i % 2) * 0.18, z, r * (0.82 + (i % 2) * 0.18), a0, a0 + 0.88, (0.18 + step * 0.04) * scaleOverride, CEL_CRYO.cyan, CEL_CRYO.white, CEL_CRYO.ink, 0.40, hdr(2.45), 9);
  }

  const chips = low ? 6 : 10 + step * 7;
  for (let i = 0; i < chips; i++) {
    const a = i * 2.39996 + seed;
    const isGlint = i < Math.min(4, 1 + step);
    const spd = isGlint ? 0.4 : 3.4 + hash(seed + 7, i) * (4.6 + step);
    sink.spawnParticle({
      shape: isGlint ? CelParticleShape.StarGlint : i % 5 === 0 ? CelParticleShape.SpeedLine : CelParticleShape.Chip,
      x: x + Math.cos(a) * (isGlint ? r * 0.55 : 0.28),
      y: isGlint ? 1.15 + hash(seed + 11, i) * 0.65 : 0.42 + hash(seed + 11, i) * 0.55,
      z: z + Math.sin(a) * (isGlint ? r * 0.55 : 0.28),
      vx: Math.cos(a) * spd, vy: isGlint ? 0.25 : 2.0 + hash(seed + 13, i) * 3.4, vz: Math.sin(a) * spd,
      life: isGlint ? 0.50 : 0.48 + hash(seed + 17, i) * 0.18,
      size: isGlint ? 0.18 + step * 0.02 : 0.13 + step * 0.015,
      color: isGlint ? CEL_CRYO.white : i % 2 === 0 ? CEL_CRYO.cyan : 0x0b6ed6,
      inkColor: CEL_CRYO.ink,
      gravity: isGlint ? 0 : -13, drag: isGlint ? 2.4 : 1.5, bounce: isGlint ? 0 : 0.52,
      stretch: 0.28, spin: isGlint ? 1.2 : 7.5, hdr: hdr(isGlint ? 2.75 : 2.25),
    });
  }

  sink.flash?.(x, 1.2, z, 0x0cd8ff, 22 + step * 9, Math.max(7, r * 2.8), 0.34, Math.max(2, step));
  sink.bounce?.(x, z, Math.max(4.0, r * 1.85), 0x0cd0ff, 0.50 + step * 0.12, 0.34);
  if (step >= 2) sink.shock?.(x, z, r * 1.12, -0.52 - step * 0.08, 0.30, false);
}

/** Ice Lance Form A wide cone / Shattershot fan. */
export function spawnCryoCelCone(
  sink: HeroCelSink,
  x: number,
  z: number,
  angle: number,
  range: number,
  halfArc: number,
  seed: number,
): void {
  const low = sink.low;
  const r = Math.max(1.4, range);
  const hdr = (v: number) => hdrOf(low, v);
  sink.ribbons.arcSmear(x, 0.42, z, r * 0.72, angle - halfArc, angle + halfArc, 0.34, CEL_CRYO.cyan, CEL_CRYO.white, CEL_CRYO.ink, 0.36, hdr(2.5), 10);
  if (!low) {
    sink.ribbons.arcSmear(x, 0.52, z, r * 0.96, angle - halfArc * 0.82, angle + halfArc * 0.82, 0.20, 0x0b6ed6, CEL_CRYO.white, CEL_CRYO.ink, 0.32, hdr(2.35), 9);
  }
  const blades = low ? 2 : 3;
  for (let i = 0; i < blades; i++) {
    const a = angle + (i - (blades - 1) * 0.5) * halfArc * 0.78;
    sink.ribbons.speedWedge(
      x + Math.cos(a) * 0.35, 0.52, z + Math.sin(a) * 0.35,
      x + Math.cos(a) * r, 0.48, z + Math.sin(a) * r,
      0.24, CEL_CRYO.cyan, CEL_CRYO.white, CEL_CRYO.ink, 0.34, hdr(2.55),
    );
  }
  sink.spawnFlipbook({
    strip: CelStrip.CrackDecal,
    x: x + Math.cos(angle) * r * 0.42, y: 0.042, z: z + Math.sin(angle) * r * 0.42,
    scale: r * 0.65, endScale: r * 0.76, rot: angle, life: 0.95, orient: 'deck',
    color: CEL_CRYO.cyan, coreColor: CEL_CRYO.white, palette: CelInkPalette.Cryo,
    hdr: hdr(1.8), startProgress: 0.28,
  });
  const count = low ? 5 : 14;
  for (let i = 0; i < count; i++) {
    const a = angle + (hash(seed, i) * 2 - 1) * halfArc;
    const spd = 4.2 + hash(seed + 5, i) * 5.8;
    sink.spawnParticle({
      shape: i < 2 ? CelParticleShape.StarGlint : CelParticleShape.Chip,
      x: x + Math.cos(a) * 0.5, y: 0.55, z: z + Math.sin(a) * 0.5,
      vx: Math.cos(a) * spd, vy: 1.5 + hash(seed + 9, i) * 2.5, vz: Math.sin(a) * spd,
      life: 0.42, size: i < 2 ? 0.18 : 0.14,
      color: i % 2 === 0 ? CEL_CRYO.white : CEL_CRYO.cyan, inkColor: CEL_CRYO.ink,
      gravity: -11, drag: 1.4, bounce: 0.5, spin: 7, hdr: hdr(2.5),
    });
  }
}

/** Ice Lance Form B piercing rail / Prism refraction beam. */
export function spawnCryoCelRail(
  sink: HeroCelSink,
  ax: number,
  az: number,
  bx: number,
  bz: number,
  seed: number,
  width = 0.34,
): void {
  const low = sink.low;
  const hdr = (v: number) => hdrOf(low, v);
  sink.ribbons.speedWedge(ax, 0.72, az, bx, 0.72, bz, width, CEL_CRYO.cyan, CEL_CRYO.white, CEL_CRYO.ink, 0.36, hdr(2.75));
  const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz) || 1;
  const glints = low ? 1 : 3;
  for (let i = 0; i < glints; i++) {
    const u = (i + 0.5) / glints;
    sink.spawnParticle({
      shape: CelParticleShape.StarGlint,
      x: ax + dx * u, y: 0.78, z: az + dz * u,
      vx: (dx / len) * 0.4, vy: 0.3, vz: (dz / len) * 0.4,
      life: 0.42, size: 0.22 - i * 0.02,
      color: CEL_CRYO.white, inkColor: CEL_CRYO.ink, gravity: 0, drag: 2.5, spin: 1.5, hdr: hdr(2.85),
    });
  }
  sink.bounce?.((ax + bx) * 0.5, (az + bz) * 0.5, Math.max(3.6, len * 0.75), 0x0cd0ff, 0.52, 0.28);
}

/** Cryo Nova / Spreading Nova (inward) / Whiteout grand crystalline pulse. */
export function spawnCryoCelNova(
  sink: HeroCelSink,
  x: number,
  z: number,
  radius: number,
  seed: number,
  inward = false,
  grand = false,
): void {
  const low = sink.low;
  const r = Math.max(1.8, radius);
  const hdr = (v: number) => hdrOf(low, v);
  spawnCryoCelBurst(sink, x, z, r * (grand ? 1.0 : 0.78), seed, grand ? 3 : 2, true, grand ? 1.15 : 0.95);
  const rings = low ? 3 : grand ? 6 : 4;
  for (let i = 0; i < rings; i++) {
    const a0 = seed + (i * TAU) / rings;
    sink.ribbons.arcSmear(
      x, 0.24 + (i % 2) * 0.22, z,
      r * (inward ? 0.95 : 0.88),
      a0, a0 + (inward ? 1.1 : 0.85),
      grand ? 0.34 : 0.24,
      i % 2 === 0 ? CEL_CRYO.cyan : 0x0b6ed6,
      CEL_CRYO.white, CEL_CRYO.ink,
      grand ? 0.52 : 0.42, hdr(2.6), 10,
    );
  }
  if (grand) {
    sink.flash?.(x, 1.8, z, 0x0cd8ff, 68, Math.max(14, r * 3.2), 0.48, 3);
    sink.bounce?.(x, z, Math.max(8, r * 2.0), 0x0cd0ff, 0.95, 0.46);
    sink.shock?.(x, z, r * 1.25, -0.85, 0.42, false);
  }
}

// ============================================================================
// ARC — Remaining Catalog & Ability Cel Signatures
// ============================================================================

export function spawnArcCelBurst(
  sink: HeroCelSink,
  x: number,
  z: number,
  radius: number,
  seed: number,
  step: 0 | 1 | 2 | 3 = 1,
  scaleOverride = 1,
): void {
  const low = sink.low;
  const sm = stepMul(step) * scaleOverride;
  const r = Math.max(1.2, radius) * (0.85 + 0.15 * sm);
  const hdr = (v: number) => hdrOf(low, v);

  sink.spawnFlipbook({
    strip: CelStrip.ElectricVortex,
    x, y: 0.14, z,
    scale: r * 0.84, endScale: r * 1.04,
    rot: seed, life: 0.42 + step * 0.06, orient: 'deck',
    color: CEL_ARC.violet, coreColor: CEL_ARC.light, palette: CelInkPalette.Arc,
    hdr: hdr(2.05 + step * 0.12), startProgress: 0.22,
  });
  sink.spawnFlipbook({
    strip: CelStrip.ImpactFlash,
    x, y: 0.84, z,
    scale: r * 0.54, endScale: r * 0.68,
    rot: seed * 0.8, life: 0.30, orient: 'billboard',
    color: CEL_ARC.cyan, coreColor: CEL_ARC.white, palette: CelInkPalette.Arc,
    hdr: hdr(3.0), startProgress: 0.03,
  });
  sink.spawnFlipbook({
    strip: CelStrip.ElectricCrack,
    x, y: 0.86, z,
    scale: r * 0.56, endScale: r * 0.72,
    rot: seed * 1.7, life: 0.36 + step * 0.05, orient: 'billboard',
    color: CEL_ARC.cyan, coreColor: CEL_ARC.white, palette: CelInkPalette.Arc,
    hdr: hdr(2.95), startProgress: 0.08,
  });

  const orbits = low ? 2 : 2 + step;
  for (let i = 0; i < orbits; i++) {
    const a0 = seed * 0.6 + (i * TAU) / orbits;
    sink.ribbons.arcSmear(
      x, 0.22 + (i % 3) * 0.16, z,
      r * (0.48 + (i % 3) * 0.22), a0, a0 + 0.92,
      (0.28 + step * 0.06) * scaleOverride,
      i % 2 === 0 ? CEL_ARC.violet : CEL_ARC.deep,
      CEL_ARC.light, CEL_ARC.ink, 0.40, hdr(1.98), 9,
    );
  }

  const bolts = low ? 2 : 3 + step;
  for (let i = 0; i < bolts; i++) {
    const a = seed * 0.35 + (i * TAU) / bolts + (hash(seed + 7, i) - 0.5) * 0.45;
    const reach = r * (0.95 + hash(seed + 17, i) * 0.42);
    sink.ribbons.lightningBolt({
      ax: x + Math.cos(a) * 0.10, ay: 0.86, az: z + Math.sin(a) * 0.10,
      bx: x + Math.cos(a) * reach, by: 0.32 + hash(seed + 23, i) * 0.55, bz: z + Math.sin(a) * reach,
      segments: low ? 4 : 6, jitter: Math.min(0.55, reach * 0.16),
      width: (0.24 + step * 0.04) * scaleOverride,
      forks: !low && step >= 2 && i % 2 === 0 ? 1 : 0,
      color: i % 3 === 2 ? CEL_ARC.violet : CEL_ARC.cyan,
      coreColor: CEL_ARC.white, inkColor: CEL_ARC.ink,
      hdr: hdr(3.05), life: 0.36, seed: seed * 11 + i * 7,
    });
  }

  const sparks = low ? 6 : 10 + step * 6;
  for (let i = 0; i < sparks; i++) {
    const a = hash(seed + 41, i) * TAU;
    const spd = 4.8 + hash(seed + 43, i) * 6.8;
    const isLine = i % 3 === 0;
    sink.spawnParticle({
      shape: isLine ? CelParticleShape.SpeedLine : CelParticleShape.Spark,
      x: x + Math.cos(a) * 0.25, y: 0.55 + hash(seed + 53, i) * 0.65, z: z + Math.sin(a) * 0.25,
      vx: Math.cos(a) * spd, vy: 0.6 + hash(seed + 61, i) * 2.2, vz: Math.sin(a) * spd,
      life: isLine ? 0.26 : 0.36, size: isLine ? 0.22 : 0.13,
      color: i % 2 === 0 ? CEL_ARC.white : CEL_ARC.cyan, inkColor: CEL_ARC.ink,
      gravity: isLine ? 0 : -8.5, drag: 1.6, bounce: 0.6, stretch: isLine ? 0.42 : 0.34, hdr: hdr(2.95),
    });
  }

  sink.flash?.(x, 1.38, z, 0x8b5cf6, 28 + step * 11, Math.max(8, r * 3.0), 0.30, Math.max(2, step));
  sink.bounce?.(x, z, Math.max(4.6, r * 1.95), 0x8b5cf6, 0.58 + step * 0.14, 0.32);
}

/** Razor-tapered comic lightning bolt between two 3D points. */
export function spawnArcCelBolt(
  sink: HeroCelSink,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  seed: number,
  width = 0.28,
  life = 0.32,
  forks = 1,
  violet = false,
): void {
  const low = sink.low;
  sink.ribbons.lightningBolt({
    ax, ay, az, bx, by, bz,
    segments: low ? 4 : 6,
    jitter: Math.min(0.55, Math.hypot(bx - ax, bz - az) * 0.14),
    width,
    forks: low ? 0 : forks,
    color: violet ? CEL_ARC.deep : CEL_ARC.cyan,
    coreColor: CEL_ARC.white,
    inkColor: CEL_ARC.ink,
    hdr: hdrOf(low, 3.05),
    life,
    seed,
  });
}

/** Twin Pylon static fence / dual-bus link with glowing anchor starbursts. */
export function spawnArcCelFence(
  sink: HeroCelSink,
  ax: number,
  az: number,
  bx: number,
  bz: number,
  seed: number,
  width = 0.24,
): void {
  const low = sink.low;
  spawnArcCelBolt(sink, ax, 0.92, az, bx, 0.92, bz, seed, width, 0.28, 1, false);
  if (!low) {
    spawnArcCelBolt(sink, ax, 0.48, az, bx, 0.48, bz, seed + 17, width * 0.72, 0.28, 0, true);
  }
  for (const [px, pz] of [[ax, az], [bx, bz]] as const) {
    sink.spawnFlipbook({
      strip: CelStrip.ImpactFlash,
      x: px, y: 0.85, z: pz, scale: 0.65, endScale: 0.82, rot: seed,
      life: 0.24, orient: 'billboard',
      color: CEL_ARC.cyan, coreColor: CEL_ARC.white, palette: CelInkPalette.Arc,
      hdr: hdrOf(low, 2.9), startProgress: 0.04,
    });
  }
}

/** Thunderhead / Overload vertical sky-to-deck lightning strike. */
export function spawnArcCelStrike(
  sink: HeroCelSink,
  x: number,
  z: number,
  radius: number,
  seed: number,
  scale = 1,
): void {
  const low = sink.low;
  const hdr = (v: number) => hdrOf(low, v);
  spawnArcCelBolt(sink, x + 0.55, 6.2, z - 0.35, x, 0.18, z, seed, 0.48 * scale, 0.38, 2, false);
  if (!low) {
    spawnArcCelBolt(sink, x - 0.42, 5.4, z + 0.25, x, 0.22, z, seed + 31, 0.28 * scale, 0.34, 1, true);
  }
  spawnArcCelBurst(sink, x, z, Math.max(1.8, radius), seed + 5, 2, scale);
  sink.flash?.(x, 1.8, z, 0x38e8ff, 58, Math.max(10, radius * 3.2), 0.32, 3);
  sink.bounce?.(x, z, Math.max(6.2, radius * 2.2), 0x8b5cf6, 0.92, 0.34);
  sink.shock?.(x, z, radius * 1.2, 0.68, 0.28, false);
}

// ============================================================================
// ORDNANCE — Remaining Catalog & Ability Cel Signatures
// ============================================================================

export function spawnOrdnanceCelBurst(
  sink: HeroCelSink,
  x: number,
  z: number,
  radius: number,
  seed: number,
  step: 0 | 1 | 2 | 3 = 1,
  scaleOverride = 1,
): void {
  const low = sink.low;
  const sm = stepMul(step) * scaleOverride;
  const r = Math.max(1.6, radius) * (0.86 + 0.14 * sm);
  const hdr = (v: number) => hdrOf(low, v);

  sink.spawnFlipbook({
    strip: CelStrip.ImpactFlash,
    x, y: 0.046, z, scale: r * 0.50, endScale: r * 0.66,
    rot: seed * 0.5, life: 0.34, orient: 'deck',
    color: 0xffe4a0, coreColor: 0xfffef8, palette: CelInkPalette.Ordnance,
    hdr: hdr(2.4), startProgress: 0.05,
  });
  sink.spawnFlipbook({
    strip: CelStrip.CrackDecal,
    x, y: 0.058, z, scale: r * 0.94, endScale: r * 1.06,
    rot: seed, life: 1.4 + step * 0.25, orient: 'deck',
    color: CEL_ORD.gold, coreColor: CEL_ORD.white, palette: CelInkPalette.Ordnance,
    hdr: hdr(2.15 + step * 0.12), startProgress: 0.34,
  });

  // Broken white-with-black-ink pressure shockwave rings
  const rings = low ? 2 : 3 + step;
  for (let i = 0; i < rings; i++) {
    const a0 = seed * 0.4 + (i * TAU) / rings;
    sink.ribbons.arcSmear(
      x, 0.18 + (i % 2) * 0.12, z,
      r * (i % 2 === 0 ? 0.88 : 1.04), a0, a0 + 0.92,
      (0.28 + step * 0.06) * scaleOverride,
      0xe6e0d8, 0xfffdf8, CEL_ORD.ink, 0.42, hdr(2.25), 9,
    );
  }

  // Asymmetric slim tungsten-gold wedges
  const wedges = low ? 2 : 2 + Math.min(2, step);
  for (let i = 0; i < wedges; i++) {
    const a = seed * 0.2 + -0.82 + i * (TAU / wedges);
    sink.ribbons.speedWedge(
      x + Math.cos(a) * r * 0.44, 0.28, z + Math.sin(a) * r * 0.44,
      x + Math.cos(a) * r * 1.15, 0.34, z + Math.sin(a) * r * 1.15,
      (0.20 + step * 0.04) * scaleOverride,
      CEL_ORD.gold, CEL_ORD.white, CEL_ORD.ink, 0.38, hdr(2.55),
    );
  }

  // Chunky warm sand-tan SmokeBillow dust banks
  const dust = low ? 2 : 3 + step * 2;
  for (let i = 0; i < dust; i++) {
    const a = seed * 0.4 + (i * TAU) / dust;
    const dr = r * (0.78 + hash(seed + 13, i) * 0.24);
    sink.spawnFlipbook({
      strip: CelStrip.SmokeBillow,
      x: x + Math.cos(a) * dr, y: 0.40 + (i % 2) * 0.16, z: z + Math.sin(a) * dr,
      vx: Math.cos(a) * 0.85, vy: 0.35, vz: Math.sin(a) * 0.85,
      scale: (0.85 + step * 0.18) * scaleOverride,
      endScale: (1.28 + step * 0.24) * scaleOverride,
      rot: hash(seed + 59, i) * TAU,
      life: 0.68, orient: 'billboard',
      color: CEL_ORD.dust, coreColor: CEL_ORD.dustHi, palette: CelInkPalette.Neutral,
      alpha: 0.94, hdr: hdr(0.84), startProgress: 0.18 + (i % 3) * 0.08,
    });
  }

  // Beveled gunmetal slab chunks
  if (sink.spawnMesh && !low && step >= 1) {
    const slabs = Math.min(6, 1 + step * 2);
    for (let i = 0; i < slabs; i++) {
      const a = seed + (i * TAU) / slabs;
      sink.spawnMesh({
        kind: 'vfx_slag_chunk',
        x: x + Math.cos(a) * r * 0.48, y: 0.14, z: z + Math.sin(a) * r * 0.48,
        vx: Math.cos(a) * 3.2, vy: 2.8 + hash(seed + 7, i) * 2.4, vz: Math.sin(a) * 3.2,
        gravity: -15,
        scale: [0.34, 0.22, 0.42], endScale: 0.88,
        rotX: a, rotY: i * 0.9, spinX: 6, spinY: 4,
        life: 0.58, color: CEL_ORD.steel, rimColor: CEL_ORD.gold,
        roughness: 0.36, metallic: 0.72, emissiveCore: 1.25, hdr: hdr(2.2), curve: 'burst',
      });
    }
  }

  const chips = low ? 6 : 10 + step * 7;
  for (let i = 0; i < chips; i++) {
    const a = i * 2.39996 + seed;
    const spd = 4.0 + hash(seed + 71, i) * 6.0;
    const isLine = i % 5 === 0;
    sink.spawnParticle({
      shape: isLine ? CelParticleShape.SpeedLine : CelParticleShape.Chip,
      x: x + Math.cos(a) * r * 0.35, y: 0.32 + hash(seed + 79, i) * 0.4, z: z + Math.sin(a) * r * 0.35,
      vx: Math.cos(a) * spd, vy: isLine ? 0.7 : 2.2 + hash(seed + 89, i) * 3.8, vz: Math.sin(a) * spd,
      life: isLine ? 0.26 : 0.56, size: isLine ? 0.22 : 0.14 + hash(seed + 101, i) * 0.08,
      color: isLine ? CEL_ORD.white : i % 3 === 0 ? CEL_ORD.gold : CEL_ORD.stone,
      inkColor: CEL_ORD.ink,
      gravity: isLine ? 0 : -16, drag: 1.4, bounce: 0.5, stretch: 0.34, spin: 8,
      hdr: hdr(isLine ? 2.5 : 1.15),
    });
  }

  sink.flash?.(x, 1.35, z, 0xffd072, 18 + step * 6, Math.max(8, r * 2.4), 0.26, Math.max(2, step));
  sink.bounce?.(x, z, Math.max(5.0, r * 1.75), 0xffd27a, 0.46 + step * 0.10, 0.28);
  if (step >= 2) sink.shock?.(x, z, r * 1.15, 0.65 + step * 0.1, 0.34, false);
}

/** Fault Line seismic chasm: chained black cracks + upheaved gunmetal slabs + diagonal tungsten needles. */
export function spawnOrdnanceCelFissure(
  sink: HeroCelSink,
  x: number,
  z: number,
  angle: number,
  length: number,
  seed: number,
): void {
  const low = sink.low;
  const cx = Math.cos(angle), cz = Math.sin(angle);
  const px = -cz, pz = cx;
  const nodes = low ? 3 : 5;
  const hdr = (v: number) => hdrOf(low, v);
  for (let i = 0; i < nodes; i++) {
    const d = (i + 0.5) * (length / nodes);
    const nx = x + cx * d;
    const nz = z + cz * d;
    sink.spawnFlipbook({
      strip: CelStrip.CrackDecal,
      x: nx, y: 0.056, z: nz, scale: 1.55, endScale: 1.72,
      rot: angle + (i % 2 === 0 ? 0.22 : -0.22), life: 1.35, orient: 'deck',
      color: CEL_ORD.gold, coreColor: CEL_ORD.white, palette: CelInkPalette.Ordnance,
      hdr: hdr(2.2), startProgress: 0.32,
    });
    if (!low && i % 2 === 0 && sink.spawnMesh) {
      for (const side of [-1, 1] as const) {
        sink.spawnMesh({
          kind: 'vfx_slag_chunk',
          x: nx + px * side * 0.42, y: 0.06, z: nz + pz * side * 0.42,
          scale: [0.46, 0.55, 0.68], endScale: 1.05,
          rotX: -0.35, rotY: Math.PI * 0.5 - angle, rotZ: side * 0.48,
          life: 0.72, color: CEL_ORD.steel, rimColor: CEL_ORD.gold,
          roughness: 0.38, metallic: 0.75, emissiveCore: 1.3, hdr: hdr(2.2), curve: 'snap',
        });
      }
    }
    sink.ribbons.speedWedge(
      nx, 0.24, nz,
      nx + px * (i % 2 === 0 ? 1.5 : -1.5) + cx * 0.7, 0.52, nz + pz * (i % 2 === 0 ? 1.5 : -1.5) + cz * 0.7,
      0.24, CEL_ORD.gold, CEL_ORD.white, CEL_ORD.ink, 0.36, hdr(2.55),
    );
  }
  sink.bounce?.(x + cx * length * 0.5, z + cz * length * 0.5, Math.max(5.5, length * 0.9), 0xffd27a, 0.58, 0.32);
}

/** Seismic Impact / Ram / Body Check directional shock wedge & broken sweep arc. */
export function spawnOrdnanceCelCone(
  sink: HeroCelSink,
  x: number,
  z: number,
  angle: number,
  radius: number,
  halfArc: number,
  seed: number,
): void {
  const low = sink.low;
  const r = Math.max(1.4, radius);
  const hdr = (v: number) => hdrOf(low, v);
  sink.ribbons.arcSmear(x, 0.28, z, r * 0.85, angle - halfArc, angle + halfArc, 0.38, 0xe6e0d8, 0xfffdf8, CEL_ORD.ink, 0.40, hdr(2.35), 10);
  sink.ribbons.speedWedge(
    x + Math.cos(angle) * 0.3, 0.45, z + Math.sin(angle) * 0.3,
    x + Math.cos(angle) * r * 1.08, 0.45, z + Math.sin(angle) * r * 1.08,
    0.34, CEL_ORD.gold, CEL_ORD.white, CEL_ORD.ink, 0.36, hdr(2.6),
  );
  if (!low) {
    for (const s of [-1, 1] as const) {
      const a = angle + s * halfArc * 0.72;
      sink.spawnFlipbook({
        strip: CelStrip.SmokeBillow,
        x: x + Math.cos(a) * r * 0.82, y: 0.38, z: z + Math.sin(a) * r * 0.82,
        vx: Math.cos(a) * 1.2, vy: 0.4, vz: Math.sin(a) * 1.2,
        scale: 0.95, endScale: 1.4, rot: hash(seed, s + 2) * TAU,
        life: 0.56, orient: 'billboard',
        color: CEL_ORD.dust, coreColor: CEL_ORD.dustHi, palette: CelInkPalette.Neutral,
        alpha: 0.92, hdr: hdr(0.84), startProgress: 0.22,
      });
    }
  }
}

/** Deck Vise / Implosion inward crush wedges pinching onto center. */
export function spawnOrdnanceCelCrush(
  sink: HeroCelSink,
  x: number,
  z: number,
  angle: number,
  span: number,
  seed: number,
): void {
  const low = sink.low;
  const cx = Math.cos(angle), cz = Math.sin(angle);
  const s = Math.max(1.4, span);
  const hdr = (v: number) => hdrOf(low, v);
  for (const side of [-1, 1] as const) {
    sink.ribbons.speedWedge(
      x + cx * side * s, 0.48, z + cz * side * s,
      x + cx * side * 0.25, 0.48, z + cz * side * 0.25,
      0.38, side > 0 ? CEL_LOG.mint : CEL_ORD.gold, CEL_ORD.white, CEL_ORD.ink, 0.38, hdr(2.6),
    );
    sink.ribbons.arcSmear(
      x, 0.32, z, s * 0.68,
      angle + (side > 0 ? -0.75 : Math.PI - 0.75),
      angle + (side > 0 ? 0.75 : Math.PI + 0.75),
      0.28, 0xe6e0d8, 0xfffdf8, CEL_ORD.ink, 0.38, hdr(2.3), 9,
    );
  }
  sink.spawnFlipbook({
    strip: CelStrip.CrackDecal,
    x, y: 0.056, z, scale: s * 0.78, endScale: s * 0.88, rot: angle,
    life: 1.0, orient: 'deck',
    color: CEL_ORD.gold, coreColor: CEL_ORD.white, palette: CelInkPalette.Ordnance,
    hdr: hdr(2.15), startProgress: 0.34,
  });
  sink.spawnFlipbook({
    strip: CelStrip.ImpactFlash,
    x, y: 0.52, z, scale: s * 0.38, endScale: s * 0.52, rot: seed,
    life: 0.26, orient: 'billboard',
    color: CEL_ORD.gold, coreColor: CEL_ORD.white, palette: CelInkPalette.Ordnance,
    hdr: hdr(2.5), startProgress: 0.06,
  });
}

/** Railbreaker / Weapon Driver supersonic Mach beam + tungsten chevron rings. */
export function spawnOrdnanceCelRail(
  sink: HeroCelSink,
  ax: number,
  az: number,
  bx: number,
  bz: number,
  seed: number,
  width = 0.42,
): void {
  const low = sink.low;
  const hdr = (v: number) => hdrOf(low, v);
  sink.ribbons.speedWedge(ax, 0.85, az, bx, 0.85, bz, width, CEL_ORD.gold, CEL_ORD.white, CEL_ORD.ink, 0.38, hdr(2.75));
  const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz) || 1;
  const angle = Math.atan2(dz, dx);
  const notches = low ? 2 : 4;
  for (let i = 1; i <= notches; i++) {
    const u = i / (notches + 1);
    const nx = ax + dx * u, nz = az + dz * u;
    sink.ribbons.arcSmear(nx, 0.82, nz, 0.72 + u * 0.22, angle + Math.PI - 0.9, angle + Math.PI + 0.9, 0.22, 0xe6e0d8, CEL_ORD.white, CEL_ORD.ink, 0.32, hdr(2.3), 7);
  }
  sink.bounce?.((ax + bx) * 0.5, (az + bz) * 0.5, Math.max(4.5, len * 0.65), 0xffd27a, 0.56, 0.28);
}

// ============================================================================
// LOGISTICS, EDITION 18 STATIONS & SPECIALIZATIONS — Emerald-Teal Cel Language
// ============================================================================

export function spawnLogisticsCelBurst(
  sink: HeroCelSink,
  x: number,
  z: number,
  radius: number,
  seed: number,
  opts: {
    step?: 0 | 1 | 2 | 3;
    vitality?: boolean;
    accentHex?: number;
    accentInk?: number;
    angle?: number;
  } = {},
): void {
  const low = sink.low;
  const step = opts.step ?? 1;
  const r = Math.max(1.0, radius);
  const hdr = (v: number) => hdrOf(low, v);
  const primary = opts.vitality ? CEL_ROSE.mid : CEL_LOG.mint;
  const secondary = opts.vitality ? CEL_ROSE.deep : opts.accentHex ?? CEL_LOG.deep;
  const core = opts.vitality ? CEL_ROSE.core : CEL_LOG.core;
  const ink = opts.vitality ? CEL_ROSE.ink : opts.accentInk ?? CEL_LOG.ink;
  const palette = CelInkPalette.Logistics;

  // Crisp tactical starburst core flash
  sink.spawnFlipbook({
    strip: CelStrip.ImpactFlash,
    x, y: 0.62, z,
    scale: r * 0.52, endScale: r * 0.68,
    rot: opts.angle ?? seed, life: 0.32, orient: 'billboard',
    color: primary, coreColor: core, palette,
    hdr: hdr(2.55), startProgress: 0.04,
  });

  // Ink-bordered sweeping tactical arc segments (emerald-teal + brass/accent)
  const arcs = low ? 2 : 3 + step;
  for (let i = 0; i < arcs; i++) {
    const a0 = (opts.angle ?? seed) + (i * TAU) / arcs;
    sink.ribbons.arcSmear(
      x, 0.22 + (i % 2) * 0.14, z,
      r * (0.72 + (i % 2) * 0.22), a0, a0 + 0.88,
      0.20 + step * 0.04,
      i % 2 === 0 ? primary : secondary,
      core, ink, 0.38, hdr(2.35), 8,
    );
  }

  // Geometric directional wedges (brass-gold / mint telemetry ticks)
  if (!low) {
    const wedges = 2 + Math.min(2, step);
    for (let i = 0; i < wedges; i++) {
      const a = (opts.angle ?? seed) + (i * TAU) / wedges + 0.4;
      sink.ribbons.speedWedge(
        x + Math.cos(a) * r * 0.35, 0.32, z + Math.sin(a) * r * 0.35,
        x + Math.cos(a) * r * 1.04, 0.36, z + Math.sin(a) * r * 1.04,
        0.16, opts.vitality ? CEL_ROSE.mid : CEL_LOG.brass, core, ink, 0.34, hdr(2.45),
      );
    }
  }

  // Needle telemetry spark streaks + 4-point diamond star glints
  const count = low ? 5 : 10 + step * 5;
  for (let i = 0; i < count; i++) {
    const a = hash(seed + 13, i) * TAU;
    const isGlint = i < 2;
    const spd = isGlint ? 0.35 : 3.6 + hash(seed + 19, i) * 5.2;
    sink.spawnParticle({
      shape: isGlint ? CelParticleShape.StarGlint : i % 3 === 0 ? CelParticleShape.SpeedLine : CelParticleShape.Spark,
      x: x + Math.cos(a) * (isGlint ? r * 0.55 : 0.22),
      y: isGlint ? 1.05 + i * 0.2 : 0.48 + hash(seed + 23, i) * 0.45,
      z: z + Math.sin(a) * (isGlint ? r * 0.55 : 0.22),
      vx: Math.cos(a) * spd, vy: isGlint ? 0.3 : 1.2 + hash(seed + 29, i) * 2.4, vz: Math.sin(a) * spd,
      life: isGlint ? 0.44 : 0.38, size: isGlint ? 0.18 : 0.13,
      color: isGlint ? core : i % 2 === 0 ? primary : secondary,
      inkColor: ink,
      gravity: isGlint ? 0 : -6.5, drag: 1.8, stretch: 0.34, hdr: hdr(2.55),
    });
  }

  sink.flash?.(x, 1.15, z, opts.vitality ? CEL_ROSE.mid : CEL_LOG.mint, 18 + step * 6, Math.max(6, r * 2.6), 0.28, 2);
  sink.bounce?.(x, z, Math.max(4.0, r * 1.85), opts.vitality ? CEL_ROSE.mid : CEL_LOG.deep, 0.52 + step * 0.1, 0.30);
}

/** Razor-tapered tactical telemetry / station link ribbon between two world points. */
export function spawnLogisticsCelLink(
  sink: HeroCelSink,
  ax: number,
  az: number,
  bx: number,
  bz: number,
  seed: number,
  colorHex: number = CEL_LOG.mint,
  coreHex: number = CEL_LOG.core,
  inkHex: number = CEL_LOG.ink,
  width = 0.24,
  life = 0.34,
): void {
  const low = sink.low;
  const dx = bx - ax, dz = bz - az;
  const len = Math.hypot(dx, dz) || 1;
  const px = -dz / len, pz = dx / len;
  const sway = Math.min(0.85, len * 0.14) * (hash(seed, 5) > 0.5 ? 1 : -1);
  const { pts, widths } = bezierWhip(
    [ax, 0.62, az],
    [ax + dx * 0.34 + px * sway, 0.78, az + dz * 0.34 + pz * sway],
    [ax + dx * 0.68 + px * sway * 0.4, 0.72, az + dz * 0.68 + pz * sway * 0.4],
    [bx, 0.62, bz],
    low ? 5 : 9,
    width,
    0.04,
  );
  sink.ribbons.curveSmear(pts, widths, colorHex, coreHex, inkHex, life, hdrOf(low, 2.45), 0.96);
  sink.spawnParticle({
    shape: CelParticleShape.StarGlint,
    x: bx, y: 0.72, z: bz, vx: 0, vy: 0.3, vz: 0,
    life: 0.36, size: 0.20, color: coreHex, inkColor: inkHex,
    gravity: 0, drag: 2, spin: 1.5, hdr: hdrOf(low, 2.6),
  });
}

/** Edition 18 Station Link cel signatures (distinct dual-palette emerald-teal pairing!). */
export function spawnStationCelPulse(
  sink: HeroCelSink,
  x: number,
  z: number,
  radius: number,
  seed: number,
  station: 'rebound' | 'loop-current' | 'pile-driver' | 'cold-storage' | 'ground-wire',
  targetX?: number,
  targetZ?: number,
): void {
  const accentMap = {
    rebound: { hex: CEL_ORD.gold, ink: CEL_ORD.ink },
    'loop-current': { hex: CEL_ARC.deep, ink: CEL_ARC.ink },
    'pile-driver': { hex: CEL_ORD.gold, ink: CEL_ORD.ink },
    'cold-storage': { hex: CEL_CRYO.cyan, ink: CEL_CRYO.ink },
    'ground-wire': { hex: CEL_ARC.cyan, ink: CEL_ARC.ink },
  } as const;
  const accent = accentMap[station];
  spawnLogisticsCelBurst(sink, x, z, radius, seed, { step: 2, accentHex: accent.hex, accentInk: accent.ink });

  if (station === 'pile-driver') {
    spawnOrdnanceCelBurst(sink, x, z, Math.max(2.0, radius * 0.9), seed + 3, 2, 0.9);
  } else if (station === 'cold-storage') {
    spawnCryoCelBurst(sink, x, z, Math.max(1.8, radius * 0.85), seed + 7, 2, true, 0.82);
  } else if ((station === 'loop-current' || station === 'ground-wire') && targetX !== undefined && targetZ !== undefined) {
    spawnArcCelBolt(sink, x, 0.78, z, targetX, 0.78, targetZ, seed + 11, 0.28, 0.34, 1, station === 'loop-current');
    spawnLogisticsCelLink(sink, x, z, targetX, targetZ, seed + 19, CEL_LOG.mint, CEL_LOG.core, CEL_LOG.ink, 0.16, 0.32);
  } else if (station === 'rebound' && targetX !== undefined && targetZ !== undefined) {
    spawnLogisticsCelLink(sink, x, z, targetX, targetZ, seed + 23, CEL_ORD.gold, CEL_ORD.white, CEL_ORD.ink, 0.24, 0.36);
    spawnLogisticsCelBurst(sink, targetX, targetZ, Math.max(1.1, radius * 0.6), seed + 29, { step: 1, accentHex: CEL_ORD.gold, accentInk: CEL_ORD.ink });
  }
}
