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
    scale0: radius * 0.42, scale1: radius * 0.92, overshoot: 1.38,
    rotation: s * Math.PI, life: 0.16, erodeStart: 0.25, inkWidth: 0.08, hdr: 1.28,
  });
  emitCastPulse(x, z, radius * 2.2, VFX_PALETTE.breacher.lightHex, 0.92 * vfx.currentFlashScale, 0.30, vfx.isLow);

  vfx.stamps.spawn({
    kind: StampKind.ShockRing,
    palette: 'breacher',
    x, y: DECK_Y_BURST, z,
    scale0: radius * 0.28, scale1: radius * 2.25,
    life: 0.32, orient: StampOrient.Deck, erodeStart: 0.38, inkWidth: 0.072, hdr: 1.18,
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
      hdr: 1.25,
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

/** Standing Bulwark barricade: sculpted 3D bulwark_post end pylons + beveled bulwark_plate barrier panels. */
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
    scale0: 1.15, scale1: 2.35, overshoot: 1.4,
    rotation: hash1(ordSeed++) * Math.PI, life: 0.16, erodeStart: 0.24, inkWidth: 0.075, hdr: 1.42,
  });

  vfx.ribbons.kineticLance(x + fx * 0.35, 0.85, z + fz * 0.35, ex, 0.85, ez, 'breacher', Math.max(0.75, width * 0.85), 0.26);

  const rings = vfx.isLow ? 2 : 5;
  for (let i = 0; i < rings; i++) {
    const dist = 1.6 + (i / Math.max(1, rings - 1)) * (length * 0.72);
    vfx.stamps.spawn({
      kind: StampKind.ShockRing,
      palette: 'breacher',
      x: x + fx * dist, y: DECK_Y_BURST, z: z + fz * dist,
      scale0: 0.65, scale1: 2.2 + (i % 2) * 0.5,
      life: 0.24, orient: StampOrient.Deck,
      erodeStart: 0.35, inkWidth: 0.068, delay: i * 0.018, hdr: 1.24,
    });
  }

  const lines = vfx.isLow ? 5 : 14;
  for (let i = 0; i < lines; i++) {
    const s = hash1(ordSeed++);
    const dist = 0.8 + s * length * 0.65;
    const spread = (hash1(ordSeed++) - 0.5) * 0.55;
    const spd = 12 + hash1(ordSeed++) * 8;
    const a = angle + spread;
    vfx.particles.spawn({
      kind: i % 2 === 0 ? ParticleKind.SpeedLine : ParticleKind.Spark,
      palette: 'breacher',
      x: x + fx * dist, y: 0.82, z: z + fz * dist,
      vx: Math.cos(a) * spd, vy: (hash1(ordSeed++) - 0.3) * 2.2, vz: Math.sin(a) * spd,
      size: i % 2 === 0 ? 0.13 : 0.088, life: 0.18 + s * 0.08,
      drag: 4.5, stretch: 4.2, hdr: 1.38,
    });
  }

  emitCastPulse(x + fx * 3.5, z + fz * 3.5, 6.2, VFX_PALETTE.breacher.lightHex, 0.95 * vfx.currentFlashScale, 0.28, vfx.isLow);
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
    erodeStart: 0.55, inkWidth: 0.072, hdr: 1.26,
  });
  const pulls = vfx.isLow ? 4 : 8;
  for (let i = 0; i < pulls; i++) {
    const a = phase + (i / pulls) * Math.PI * 2;
    const dist = radius * 0.95;
    vfx.particles.spawn({
      kind: ParticleKind.SpeedLine, palette: 'breacher',
      x: x + Math.cos(a) * dist, y: 0.55, z: z + Math.sin(a) * dist,
      vx: -Math.cos(a) * 8.5, vy: 0, vz: -Math.sin(a) * 8.5,
      size: 0.10, life: 0.18, stretch: 3.4, hdr: 1.28,
    });
  }
  implode?.(x, z, radius * 1.35, 0.011 * vfx.currentFlashScale, 0.28);
}

/** Mine / Demo Charge / Fuse live countdown site: ReticleMarker + tactical_beacon + tightening ShockRing. */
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
  const pulse = armed ? 0.85 + 0.15 * Math.sin(remainingMs * 0.025) : Math.max(0.35, 1 - armingMs / 800);
  vfx.meshes.spawn({
    kind: 'tactical_beacon', palette: pal,
    x, y: 0, z,
    scale0: 0.62, scale1: 0.62,
    life: 0.22, dissolveStart: 0.9, hdr: armed ? 1.28 : 1.0,
  });
  vfx.stamps.spawn({
    kind: StampKind.ReticleMarker, palette: pal,
    x, y: DECK_Y_ZONE, z,
    scale0: triggerRadius * 1.82, scale1: triggerRadius * (form === 'b' ? 1.98 : 1.90),
    rotation: remainingMs * 0.002, life: 0.22, orient: StampOrient.Deck,
    erodeStart: 0.55, inkWidth: 0.068, hdr: armed ? 1.24 : 1.05,
  });
  vfx.stamps.spawn({
    kind: StampKind.ShockRing, palette: pal,
    x, y: DECK_Y_BURST, z,
    scale0: triggerRadius * (0.45 + pulse * 1.25), scale1: triggerRadius * 0.38,
    life: 0.18, orient: StampOrient.Deck, erodeStart: 0.5, inkWidth: 0.068, hdr: armed ? 1.32 : 1.05,
  });
}

/** Bull Rush Form A/B live prow: forward ShockCrescent + steel sparks. */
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
    scale0: inBurst ? 1.35 : 0.95, scale1: inBurst ? 1.95 : 1.35,
    rotation: -angle, life: 0.16, orient: StampOrient.Deck,
    erodeStart: 0.35, inkWidth: 0.075, hdr: inBurst ? 1.34 : 1.18,
  });
  if (inBurst || form === 'b') {
    vfx.particles.spawn({
      kind: ParticleKind.Shard, palette: 'breacher',
      x: x + fx * 0.4, y: 0.45, z: z + fz * 0.4,
      vx: -fx * 3.5 + (hash1(ordSeed++) - 0.5) * 3.0, vy: 2.0, vz: -fz * 3.5 + (hash1(ordSeed++) - 0.5) * 3.0,
      size: 0.088, life: 0.24, gravity: 11.5, hdr: 1.22,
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
    scale0: 0.95, scale1: 1.95, rotation: -ang, life: 0.24, orient: StampOrient.Deck, hdr: 1.3,
  });
}

/** Vaulted tungsten perimeter (vault signature). */
export function drawOrdnanceVault(vfx: VfxEngine, x: number, z: number, radius = 2.6, phase = 0): void {
  vfx.stamps.spawn({
    kind: StampKind.TacticalZone, palette: 'breacher',
    x, y: DECK_Y_ZONE, z,
    scale0: radius * 1.88, scale1: radius * 1.98,
    rotation: phase * 0.5, life: 0.24, orient: StampOrient.Deck, erodeStart: 0.5, inkWidth: 0.072,
  });
  vfx.stamps.spawn({
    kind: StampKind.ReticleMarker, palette: 'breacher',
    x, y: DECK_Y_ZONE + 0.005, z,
    scale0: radius * 1.72, scale1: radius * 1.78,
    rotation: -phase * 0.5, life: 0.24, orient: StampOrient.Deck, erodeStart: 0.55, inkWidth: 0.068,
  });
}

/** Wrecking-ball orbiting solid (orbit signature). */
export function drawOrdnanceOrbit(vfx: VfxEngine, x: number, z: number, radius = 2.4, phase = 0): void {
  const ox = x + Math.cos(phase * 3.4) * radius;
  const oz = z + Math.sin(phase * 3.4) * radius;
  vfx.meshes.spawn({
    kind: 'ion_orb', palette: 'breacher',
    x: ox, y: 0.78, z: oz,
    scale0: 0.65, scale1: 0.65,
    spinX: 6, spinY: 5, life: 0.20, dissolveStart: 0.9, hdr: 1.18, emissive: 0.35,
  });
  vfx.ribbons.arcSlash(x, 0.76, z, radius, phase * 3.4 - 0.85, 0.9, 'breacher', 0.26, 0.20, 8, 1.24, RibbonOrient.DeckAligned);
}
