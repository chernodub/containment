import type { VfxEngine } from './core/VfxEngine';
import { StampKind, StampOrient } from './core/VfxStampPool';
import { RibbonOrient } from './core/VfxRibbonPool';
import { ParticleKind } from './core/VfxParticlePool';
import { DECK_Y_BURST, DECK_Y_DECAL, DECK_Y_ZONE, hash1 } from './core/VfxMotion';
import { emitCastPulse } from '../lighting/CastPulse';
import { VFX_PALETTE } from './core/VfxPalette';
import type { EscalationProfile } from './BoonEscalation';

let ordSeed = 53;

export function isOrdnanceBurstId(id?: string): boolean {
  return !!id && (
    id === 'implosion-grenade' ||
    id === 'demolition-protocol' ||
    id === 'breacher' ||
    id === 'seismic-slam' ||
    id === 'aftershock' ||
    id === 'volatile-remains' ||
    id === 'bull-rush' ||
    id === 'ricochet' ||
    id === 'stampede' ||
    id === 'wrecking-ball'
  );
}

export function drawOrdnanceBurst(
  vfx: VfxEngine,
  x: number,
  z: number,
  radius = 1.8,
  angle = 0,
  esc?: EscalationProfile,
): void {
  const sc = esc?.scale ?? 1;
  vfx.emitExplosion(x, 0.55, z, Math.max(1.3, radius * sc), angle, 'breacher', {
    decal: true, chunks: true, distortion: true, flameLicks: esc && esc.step >= 2 ? 5 : 3,
  });
}

/** Seismic Slam: massive tungsten ImpactStar + notched ShockRing + radial ScorchCrack + tumbling 3D rock_chunks + outer SmokePuff. */
export function drawSeismicSlam(vfx: VfxEngine, x: number, z: number, radius = 3.6, angle = 0): void {
  const s = hash1(ordSeed++);
  vfx.stamps.spawn({
    kind: StampKind.ImpactStar,
    palette: 'breacher',
    x, y: 0.58, z,
    scale0: radius * 0.40, scale1: radius * 0.88, overshoot: 1.06,
    rotation: s * Math.PI, life: 0.20, erodeStart: 0.28, inkWidth: 0.068, hdr: 1.14,
  });
  emitCastPulse(x, z, radius * 2.2, VFX_PALETTE.breacher.lightHex, 0.42 * vfx.currentFlashScale, 0.30, vfx.isLow);

  vfx.stamps.spawn({
    kind: StampKind.ShockRing,
    palette: 'breacher',
    x, y: DECK_Y_BURST, z,
    scale0: radius * 0.28, scale1: radius * 2.15,
    life: 0.34, orient: StampOrient.Deck, erodeStart: 0.38, inkWidth: 0.064, hdr: 1.10,
  });
  vfx.stamps.spawn({
    kind: StampKind.ScorchCrack,
    palette: 'smoke',
    x, y: DECK_Y_DECAL, z,
    scale0: radius * 0.85, scale1: radius * 1.85,
    rotation: angle, life: 0.72, orient: StampOrient.Deck,
    erodeStart: 0.52, inkWidth: 0.054, hdr: 0.95,
  });

  const chunks = vfx.isLow ? 4 : 9;
  for (let i = 0; i < chunks; i++) {
    const a = angle + (i / chunks) * Math.PI * 2 + (hash1(ordSeed++) - 0.5) * 0.45;
    const dist = 0.55 + hash1(ordSeed++) * 0.65;
    const spd = 2.8 + hash1(ordSeed++) * 4.2;
    const sz = 0.68 + hash1(ordSeed++) * 0.56;
    vfx.meshes.spawn({
      kind: 'rock_chunk',
      palette: 'breacher',
      x: x + Math.cos(a) * dist, y: 0.18, z: z + Math.sin(a) * dist,
      vx: Math.cos(a) * spd, vy: 4.2 + hash1(ordSeed++) * 3.2, vz: Math.sin(a) * spd,
      gravity: 13.0, drag: 1.1,
      scale0: sz, scale1: sz * 0.86,
      spinX: (hash1(ordSeed++) - 0.5) * 12,
      spinY: (hash1(ordSeed++) - 0.5) * 9,
      spinZ: (hash1(ordSeed++) - 0.5) * 12,
      life: 0.54 + hash1(ordSeed++) * 0.18,
      dissolveStart: 0.56, hdr: 0.92,
      midRgb: [0.16, 0.19, 0.24],
      coreRgb: [0.46, 0.52, 0.58],
    });
  }

  const lines = vfx.isLow ? 4 : 10;
  for (let i = 0; i < lines; i++) {
    const a = (i / lines) * Math.PI * 2 + s * 0.3;
    vfx.particles.spawn({
      kind: i % 2 === 0 ? ParticleKind.SpeedLine : ParticleKind.Shard,
      palette: 'breacher',
      x, y: 0.42, z,
      vx: Math.cos(a) * (8.5 + hash1(ordSeed++) * 5.0),
      vy: 1.4 + hash1(ordSeed++) * 2.5,
      vz: Math.sin(a) * (8.5 + hash1(ordSeed++) * 5.0),
      size: i % 2 === 0 ? 0.125 : 0.095,
      life: i % 2 === 0 ? 0.18 : 0.34,
      gravity: i % 2 === 0 ? 0 : 12.0,
      drag: i % 2 === 0 ? 5.2 : 1.3,
      stretch: i % 2 === 0 ? 3.8 : 1.4,
      hdr: 1.12,
    });
  }

  const puffs = vfx.isLow ? 2 : 5;
  for (let i = 0; i < puffs; i++) {
    const a = (i / puffs) * Math.PI * 2 + s;
    const dist = radius * 0.65;
    vfx.stamps.spawn({
      kind: StampKind.SmokePuff,
      palette: 'smoke',
      x: x + Math.cos(a) * dist, y: 0.36, z: z + Math.sin(a) * dist,
      vx: Math.cos(a) * 1.4, vy: 0.85, vz: Math.sin(a) * 1.4,
      scale0: 0.82, scale1: 1.38,
      life: 0.26, erodeStart: 0.28, inkWidth: 0.048,
      delay: 0.05 + i * 0.014, hdr: 0.94,
    });
  }
}

/** Persistent standing Bulwark barricade: keyed bulwark_post + bulwark_plate (dissolve=0 while live!). */
export function upsertBulwarkWall(vfx: VfxEngine, key: string, x: number, z: number, angle: number, length = 3.4, reinforced = false): void {
  const tx = -Math.sin(angle), tz = Math.cos(angle);
  const plates = vfx.isLow ? 1 : Math.max(2, Math.min(3, Math.round(length / 1.4)));
  const postOffset = length * 0.52;

  for (const side of [-1, 1]) {
    vfx.upsertPersistentMesh(`${key}:p${side}`, {
      kind: 'bulwark_post',
      palette: 'breacher',
      x: x + tx * side * postOffset, y: 0, z: z + tz * side * postOffset,
      scale: reinforced ? [1.22, 1.32, 1.22] : [1.05, 1.15, 1.05],
      rotY: -angle,
      hdr: 1.04,
      fadeInSec: 0.14,
      fadeOutSec: 0.26,
    });
  }

  const plateSpan = length / plates;
  for (let i = 0; i < plates; i++) {
    const f = (i + 0.5) / plates - 0.5;
    vfx.upsertPersistentMesh(`${key}:b${i}`, {
      kind: 'bulwark_plate',
      palette: 'breacher',
      x: x + tx * f * length, y: 0, z: z + tz * f * length,
      scale: [plateSpan * 0.88, reinforced ? 1.18 : 1.0, 1.08],
      rotY: Math.atan2(Math.cos(angle), Math.sin(angle)),
      hdr: 1.08,
      emissive: 0.35,
      fadeInSec: 0.14,
      fadeOutSec: 0.26,
    });
  }

  vfx.upsertPersistentStamp(`${key}:zone`, {
    kind: StampKind.TacticalZone,
    palette: 'breacher',
    x, y: DECK_Y_ZONE, z,
    scale: length * 0.74,
    rotation: -angle,
    orient: StampOrient.Deck,
    inkWidth: 0.060,
    hdr: 1.02,
    fadeInSec: 0.14,
    fadeOutSec: 0.26,
  });
}

/** Standing Bulwark barricade one-shot cast. */
export function drawBulwarkWall(vfx: VfxEngine, x: number, z: number, angle: number, length = 3.4, life = 0.24, reinforced = false): void {
  const tx = -Math.sin(angle), tz = Math.cos(angle);
  const plates = vfx.isLow ? 1 : Math.max(2, Math.min(3, Math.round(length / 1.4)));
  const postOffset = length * 0.52;

  for (const side of [-1, 1]) {
    vfx.meshes.spawn({
      kind: 'bulwark_post',
      palette: 'breacher',
      x: x + tx * side * postOffset, y: 0, z: z + tz * side * postOffset,
      scale0: reinforced ? [1.22, 1.32, 1.22] : [1.05, 1.15, 1.05],
      scale1: reinforced ? [1.22, 1.32, 1.22] : [1.05, 1.15, 1.05],
      rotY: -angle, life, dissolveStart: 0.92, hdr: 1.12,
    });
  }

  const plateSpan = length / plates;
  for (let i = 0; i < plates; i++) {
    const f = (i + 0.5) / plates - 0.5;
    vfx.meshes.spawn({
      kind: 'bulwark_plate',
      palette: 'breacher',
      x: x + tx * f * length, y: 0, z: z + tz * f * length,
      scale0: [plateSpan * 0.88, reinforced ? 1.18 : 1.0, 1.08],
      scale1: [plateSpan * 0.88, reinforced ? 1.18 : 1.0, 1.08],
      rotY: Math.atan2(Math.cos(angle), Math.sin(angle)),
      life, dissolveStart: 0.92, hdr: 1.18, emissive: 0.35,
    });
  }

  vfx.stamps.spawn({
    kind: StampKind.TacticalZone,
    palette: 'breacher',
    x, y: DECK_Y_ZONE, z,
    scale0: length * 0.72, scale1: length * 0.76,
    rotation: -angle, life, orient: StampOrient.Deck,
    erodeStart: 0.55, inkWidth: 0.068,
  });
}

/** Railbreaker piercing lance: colossal multi-layer kineticLance + spaced sonic-boom ShockRings + torrent. */
export function drawRailbreakerLance(vfx: VfxEngine, x: number, z: number, angle: number, length = 14, width = 1.15): void {
  const fx = Math.cos(angle), fz = Math.sin(angle);
  const ex = x + fx * length, ez = z + fz * length;

  vfx.stamps.spawn({
    kind: StampKind.ImpactStar,
    palette: 'breacher',
    x: x + fx * 0.45, y: 0.85, z: z + fz * 0.45,
    scale0: 1.05, scale1: 2.05, overshoot: 1.06,
    rotation: hash1(ordSeed++) * Math.PI, life: 0.20, erodeStart: 0.28, inkWidth: 0.064, hdr: 1.16,
  });

  vfx.ribbons.kineticLance(x + fx * 0.35, 0.85, z + fz * 0.35, ex, 0.85, ez, 'breacher', Math.max(0.75, width * 0.85), 0.28);

  const rings = vfx.isLow ? 2 : 5;
  for (let i = 0; i < rings; i++) {
    const dist = 1.6 + (i / Math.max(1, rings - 1)) * (length * 0.72);
    vfx.stamps.spawn({
      kind: StampKind.ShockRing,
      palette: 'breacher',
      x: x + fx * dist, y: DECK_Y_BURST, z: z + fz * dist,
      scale0: 0.65, scale1: 2.1 + (i % 2) * 0.4,
      life: 0.26, orient: StampOrient.Deck,
      erodeStart: 0.35, inkWidth: 0.062, delay: i * 0.02, hdr: 1.10,
    });
  }

  const lines = vfx.isLow ? 4 : 10;
  for (let i = 0; i < lines; i++) {
    const s = hash1(ordSeed++);
    const dist = 0.8 + s * length * 0.65;
    const spread = (hash1(ordSeed++) - 0.5) * 0.55;
    const spd = 11 + hash1(ordSeed++) * 7;
    const a = angle + spread;
    vfx.particles.spawn({
      kind: i % 2 === 0 ? ParticleKind.SpeedLine : ParticleKind.Spark,
      palette: 'breacher',
      x: x + fx * dist, y: 0.82, z: z + fz * dist,
      vx: Math.cos(a) * spd, vy: (hash1(ordSeed++) - 0.3) * 2.0, vz: Math.sin(a) * spd,
      size: i % 2 === 0 ? 0.12 : 0.082, life: 0.20 + s * 0.08,
      drag: 4.5, stretch: 4.0, hdr: 1.14,
    });
  }

  emitCastPulse(x + fx * 3.5, z + fz * 3.5, 6.2, VFX_PALETTE.breacher.lightHex, 0.42 * vfx.currentFlashScale, 0.28, vfx.isLow);
}

/** Gravity Grenade / Gravity Anchor implosion vortex + inward pull streaks. */
export function drawOrdnanceGravityGrenade(
  vfx: VfxEngine,
  x: number,
  z: number,
  radius = 3.2,
  phase = 0,
  implode?: (x: number, z: number, r: number, s: number, d: number) => void,
): void {
  vfx.stamps.spawn({
    kind: StampKind.GravityVortex,
    palette: 'breacher',
    x, y: DECK_Y_BURST, z,
    scale0: radius * 1.75, scale1: radius * 0.55,
    rotation: phase * 3.5, life: 0.34, orient: StampOrient.Deck,
    erodeStart: 0.55, inkWidth: 0.064, hdr: 1.10,
  });
  const pulls = vfx.isLow ? 4 : 8;
  for (let i = 0; i < pulls; i++) {
    const a = phase + (i / pulls) * Math.PI * 2;
    const dist = radius * 0.95;
    vfx.particles.spawn({
      kind: ParticleKind.SpeedLine, palette: 'breacher',
      x: x + Math.cos(a) * dist, y: 0.55, z: z + Math.sin(a) * dist,
      vx: -Math.cos(a) * 8.5, vy: 0, vz: -Math.sin(a) * 8.5,
      size: 0.10, life: 0.22, stretch: 3.4, hdr: 1.10,
    });
  }
  implode?.(x, z, radius * 1.35, 0.011 * vfx.currentFlashScale, 0.28);
}

/** Persistent Mine / Demo Charge / Fuse live countdown site (zero respawn blink!). */
export function upsertOrdnanceMine(
  vfx: VfxEngine,
  key: string,
  x: number,
  z: number,
  triggerRadius = 1.6,
  armingMs = 0,
  remainingMs = 1000,
  dash = false,
  form?: 'a' | 'b',
): void {
  const armed = armingMs <= 0;
  const pal = dash ? 'pyro' : 'breacher';
  // Calm <= 1.2 Hz breathing pulse instead of 4 Hz strobe!
  const breath = armed ? 0.88 + 0.12 * Math.sin(remainingMs * 0.0065) : Math.max(0.35, 1 - armingMs / 800);
  vfx.upsertPersistentMesh(`${key}:beacon`, {
    kind: 'tactical_beacon', palette: pal,
    x, y: 0, z,
    scale: 0.62,
    hdr: armed ? 1.08 : 0.94,
    fadeInSec: 0.12,
    fadeOutSec: 0.20,
  });
  vfx.upsertPersistentStamp(`${key}:ret`, {
    kind: StampKind.ReticleMarker, palette: pal,
    x, y: DECK_Y_ZONE, z,
    scale: triggerRadius * (form === 'b' ? 1.94 : 1.86),
    rotation: remainingMs * 0.0008,
    orient: StampOrient.Deck,
    inkWidth: 0.060,
    hdr: armed ? 1.06 : 0.96,
    fadeInSec: 0.12,
    fadeOutSec: 0.20,
  });
  vfx.upsertPersistentStamp(`${key}:ring`, {
    kind: StampKind.TacticalZone, palette: pal,
    x, y: DECK_Y_BURST, z,
    scale: triggerRadius * (0.72 + breath * 0.42),
    orient: StampOrient.Deck,
    inkWidth: 0.056,
    hdr: armed ? 1.04 : 0.92,
    fadeInSec: 0.12,
    fadeOutSec: 0.20,
  });
}

/** Mine / Demo Charge / Fuse one-shot. */
export function drawOrdnanceMine(
  vfx: VfxEngine,
  x: number,
  z: number,
  triggerRadius = 1.6,
  armingMs = 0,
  remainingMs = 1000,
  dash = false,
  form?: 'a' | 'b',
): void {
  const armed = armingMs <= 0;
  const pal = dash ? 'pyro' : 'breacher';
  const pulse = armed ? 0.88 + 0.12 * Math.sin(remainingMs * 0.0065) : Math.max(0.35, 1 - armingMs / 800);
  vfx.meshes.spawn({
    kind: 'tactical_beacon', palette: pal,
    x, y: 0, z,
    scale0: 0.62, scale1: 0.62,
    life: 0.26, dissolveStart: 0.85, hdr: armed ? 1.10 : 0.96,
  });
  vfx.stamps.spawn({
    kind: StampKind.ReticleMarker, palette: pal,
    x, y: DECK_Y_ZONE, z,
    scale0: triggerRadius * 1.82, scale1: triggerRadius * (form === 'b' ? 1.94 : 1.88),
    rotation: remainingMs * 0.0008, life: 0.26, orient: StampOrient.Deck,
    erodeStart: 0.55, inkWidth: 0.062, hdr: armed ? 1.08 : 0.96,
  });
  vfx.stamps.spawn({
    kind: StampKind.ShockRing, palette: pal,
    x, y: DECK_Y_BURST, z,
    scale0: triggerRadius * (0.45 + pulse * 0.95), scale1: triggerRadius * 0.38,
    life: 0.22, orient: StampOrient.Deck, erodeStart: 0.5, inkWidth: 0.060, hdr: armed ? 1.10 : 0.96,
  });
}

/** Persistent Bull Rush Form A/B live prow (zero respawn blink!). */
export function upsertOrdnanceBullRush(
  vfx: VfxEngine,
  key: string,
  x: number,
  z: number,
  angle: number,
  form?: 'a' | 'b',
  inBurst = false,
): void {
  const fx = Math.cos(angle), fz = Math.sin(angle);
  vfx.upsertPersistentStamp(`${key}:prow`, {
    kind: StampKind.ShockCrescent,
    palette: 'breacher',
    x: x + fx * 0.72, y: 0.52, z: z + fz * 0.72,
    scale: inBurst ? 1.65 : form === 'b' ? 1.32 : 1.18,
    rotation: -angle,
    orient: StampOrient.Deck,
    inkWidth: 0.066,
    hdr: inBurst ? 1.14 : 1.06,
    fadeInSec: 0.08,
    fadeOutSec: 0.16,
  });
}

/** Bull Rush Form A/B live prow one-shot. */
export function drawOrdnanceBullRush(
  vfx: VfxEngine,
  x: number,
  z: number,
  angle: number,
  form?: 'a' | 'b',
  inBurst = false,
): void {
  const fx = Math.cos(angle), fz = Math.sin(angle);
  vfx.stamps.spawn({
    kind: StampKind.ShockCrescent,
    palette: 'breacher',
    x: x + fx * 0.72, y: 0.52, z: z + fz * 0.72,
    scale0: inBurst ? 1.30 : 0.95, scale1: inBurst ? 1.75 : 1.28,
    rotation: -angle, life: 0.20, orient: StampOrient.Deck,
    erodeStart: 0.35, inkWidth: 0.066, hdr: inBurst ? 1.14 : 1.06,
  });
  if (inBurst || form === 'b') {
    vfx.particles.spawn({
      kind: ParticleKind.Shard, palette: 'breacher',
      x: x + fx * 0.4, y: 0.45, z: z + fz * 0.4,
      vx: -fx * 3.5 + (hash1(ordSeed++) - 0.5) * 3.0, vy: 2.0, vz: -fz * 3.5 + (hash1(ordSeed++) - 0.5) * 3.0,
      size: 0.084, life: 0.26, gravity: 11.5, hdr: 1.08,
    });
  }
}

/** Crack / Fracture branching deck fissures + leaping rock_chunks. */
export function drawOrdnanceCrack(vfx: VfxEngine, x: number, z: number, radius = 2.2, angle = 0): void {
  vfx.stamps.spawn({
    kind: StampKind.ScorchCrack, palette: 'breacher',
    x, y: DECK_Y_DECAL, z,
    scale0: radius * 0.85, scale1: radius * 1.55,
    rotation: angle, life: 0.62, orient: StampOrient.Deck,
    erodeStart: 0.52, inkWidth: 0.062, hdr: 1.08,
  });
  vfx.stamps.spawn({
    kind: StampKind.ShockRing, palette: 'breacher',
    x, y: DECK_Y_BURST, z,
    scale0: radius * 0.35, scale1: radius * 1.45,
    life: 0.24, orient: StampOrient.Deck, erodeStart: 0.38, inkWidth: 0.068,
  });
}

export function drawOrdnanceFracture(vfx: VfxEngine, x0: number, z0: number, x1: number, z1: number, radius = 1.6): void {
  const steps = vfx.isLow ? 2 : 4;
  const ang = Math.atan2(z1 - z0, x1 - x0);
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    drawOrdnanceCrack(vfx, x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, radius * 0.72, ang);
  }
}

/** Pile-driver kinetic beam (drive signature). */
export function drawOrdnanceDrive(vfx: VfxEngine, x0: number, z0: number, x1: number, z1: number, width = 0.75): void {
  const ang = Math.atan2(z1 - z0, x1 - x0);
  vfx.ribbons.kineticLance(x0, 0.72, z0, x1, 0.72, z1, 'breacher', Math.max(0.45, width), 0.24);
  vfx.stamps.spawn({
    kind: StampKind.ShockCrescent, palette: 'breacher',
    x: x1, y: DECK_Y_BURST, z: z1,
    scale0: 0.95, scale1: 1.85, rotation: -ang, life: 0.26, orient: StampOrient.Deck, hdr: 1.12,
  });
}

/** Persistent vaulted tungsten perimeter (vault signature). */
export function upsertOrdnanceVault(vfx: VfxEngine, key: string, x: number, z: number, radius = 2.6, phase = 0): void {
  vfx.upsertPersistentStamp(`${key}:zone`, {
    kind: StampKind.TacticalZone, palette: 'breacher',
    x, y: DECK_Y_ZONE, z,
    scale: radius * 1.92,
    rotation: phase * 0.30,
    orient: StampOrient.Deck,
    inkWidth: 0.062,
    hdr: 1.04,
    fadeInSec: 0.16,
    fadeOutSec: 0.26,
  });
  vfx.upsertPersistentStamp(`${key}:ret`, {
    kind: StampKind.ReticleMarker, palette: 'breacher',
    x, y: DECK_Y_ZONE + 0.005, z,
    scale: radius * 1.74,
    rotation: -phase * 0.30,
    orient: StampOrient.Deck,
    inkWidth: 0.058,
    hdr: 1.02,
    fadeInSec: 0.16,
    fadeOutSec: 0.26,
  });
}

/** Vaulted tungsten perimeter (one-shot). */
export function drawOrdnanceVault(vfx: VfxEngine, x: number, z: number, radius = 2.6, phase = 0): void {
  vfx.stamps.spawn({
    kind: StampKind.TacticalZone, palette: 'breacher',
    x, y: DECK_Y_ZONE, z,
    scale0: radius * 1.88, scale1: radius * 1.96,
    rotation: phase * 0.30, life: 0.28, orient: StampOrient.Deck, erodeStart: 0.5, inkWidth: 0.062, hdr: 1.04,
  });
  vfx.stamps.spawn({
    kind: StampKind.ReticleMarker, palette: 'breacher',
    x, y: DECK_Y_ZONE + 0.005, z,
    scale0: radius * 1.72, scale1: radius * 1.78,
    rotation: -phase * 0.30, life: 0.28, orient: StampOrient.Deck, erodeStart: 0.55, inkWidth: 0.058, hdr: 1.02,
  });
}

/** Persistent wrecking-ball orbiting solid (orbit signature). */
export function upsertOrdnanceOrbit(vfx: VfxEngine, key: string, x: number, z: number, radius = 2.4, phase = 0): void {
  const ang = phase * 1.6;
  const ox = x + Math.cos(ang) * radius;
  const oz = z + Math.sin(ang) * radius;
  vfx.upsertPersistentMesh(`${key}:ball`, {
    kind: 'ion_orb', palette: 'breacher',
    x: ox, y: 0.78, z: oz,
    scale: 0.65,
    rotX: phase * 2.2, rotY: phase * 1.8,
    hdr: 1.06,
    emissive: 0.35,
    fadeInSec: 0.14,
    fadeOutSec: 0.22,
  });
  const segs = vfx.isLow ? 3 : 4;
  for (let i = 0; i < segs; i++) {
    const a0 = ang - 0.9 * (1 - i / segs);
    const a1 = ang - 0.9 * (1 - (i + 1) / segs);
    vfx.upsertPersistentRibbon(`${key}:t${i}`, {
      palette: 'breacher',
      x0: x + Math.cos(a0) * radius, y0: 0.76, z0: z + Math.sin(a0) * radius,
      x1: x + Math.cos(a1) * radius, y1: 0.76, z1: z + Math.sin(a1) * radius,
      w0: 0.12 + 0.12 * (i / segs),
      w1: 0.12 + 0.12 * ((i + 1) / segs),
      orient: RibbonOrient.DeckAligned,
      capStart: i === 0,
      capEnd: i === segs - 1,
      inkWidth: 0.14,
      hdr: 1.06,
      fadeInSec: 0.12,
      fadeOutSec: 0.20,
    });
  }
}

/** Wrecking-ball orbiting solid one-shot. */
export function drawOrdnanceOrbit(vfx: VfxEngine, x: number, z: number, radius = 2.4, phase = 0): void {
  const ox = x + Math.cos(phase * 1.6) * radius;
  const oz = z + Math.sin(phase * 1.6) * radius;
  vfx.meshes.spawn({
    kind: 'ion_orb', palette: 'breacher',
    x: ox, y: 0.78, z: oz,
    scale0: 0.65, scale1: 0.65,
    spinX: 3.5, spinY: 2.8, life: 0.24, dissolveStart: 0.85, hdr: 1.08, emissive: 0.35,
  });
  vfx.ribbons.arcSlash(x, 0.76, z, radius, phase * 1.6 - 0.85, 0.9, 'breacher', 0.22, 0.24, 8, 1.08, RibbonOrient.DeckAligned);
}
