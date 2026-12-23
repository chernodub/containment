import type { VfxEngine } from './core/VfxEngine';
import { StampKind, StampOrient } from './core/VfxStampPool';
import { RibbonOrient } from './core/VfxRibbonPool';
import { ParticleKind } from './core/VfxParticlePool';
import { DECK_Y_BURST, DECK_Y_DECAL, DECK_Y_ZONE, hash1 } from './core/VfxMotion';
import { emitCastPulse } from '../lighting/CastPulse';
import { VFX_PALETTE } from './core/VfxPalette';

let pyroSeed = 11;

export function isPyroProtocolId(id?: string): boolean {
  return !!id && (id.startsWith('pyro-') || id === 'flashfire' || id === 'burnout' || id === 'wildfire' || id === 'thermal-lance');
}

export function drawPyroBurst(vfx: VfxEngine, x: number, z: number, radius = 1.6, angle = 0, heavy = false): void {
  const s = hash1(pyroSeed++);
  vfx.stamps.spawn({
    kind: StampKind.ImpactStar,
    palette: 'pyro',
    x, y: 0.56, z,
    scale0: radius * 0.52, scale1: radius * (heavy ? 1.18 : 0.92),
    rotation: s * Math.PI, life: heavy ? 0.14 : 0.10, overshoot: 1.32,
    erodeStart: 0.25, inkWidth: 0.08, hdr: 1.24,
  });
  const licks = vfx.isLow ? 1 : heavy ? 3 : 2;
  for (let i = 0; i < licks; i++) {
    const a = angle + (i / licks) * Math.PI * 2 + s * 0.8;
    const off = heavy ? radius * 0.26 : 0;
    vfx.stamps.spawn({
      kind: StampKind.FlameLick,
      palette: 'pyro',
      x: x + Math.cos(a) * off, y: 0.48, z: z + Math.sin(a) * off,
      vx: Math.cos(a) * 0.8, vy: 0.9 + hash1(pyroSeed++) * 0.7, vz: Math.sin(a) * 0.8,
      scale0: radius * 0.58, scale1: radius * 1.05,
      rotation: (i - (licks - 1) * 0.5) * 0.35,
      life: 0.24, overshoot: 1.25, erodeStart: 0.32, inkWidth: 0.072,
      delay: i * 0.02, hdr: 1.18,
    });
  }
  vfx.stamps.spawn({
    kind: StampKind.ShockRing,
    palette: 'pyro',
    x, y: DECK_Y_BURST, z,
    scale0: radius * 0.32, scale1: radius * 1.32,
    life: 0.22, orient: StampOrient.Deck, erodeStart: 0.36, inkWidth: 0.068,
  });
  if (heavy) {
    vfx.stamps.spawn({
      kind: StampKind.ScorchCrack,
      palette: 'pyro',
      x, y: DECK_Y_DECAL, z,
      scale0: radius * 0.75, scale1: radius * 1.18,
      life: 0.62, orient: StampOrient.Deck, erodeStart: 0.52, inkWidth: 0.065,
    });
  }
  const count = vfx.isLow ? 3 : heavy ? 9 : 5;
  for (let i = 0; i < count; i++) {
    const a = angle + (i / count) * Math.PI * 2 + (hash1(pyroSeed++) - 0.5) * 0.4;
    const spd = 2.4 + hash1(pyroSeed++) * 2.6;
    vfx.particles.spawn({
      kind: ParticleKind.Ember,
      palette: 'pyro',
      x, y: 0.38, z,
      vx: Math.cos(a) * spd, vy: 2.0 + hash1(pyroSeed++) * 1.6, vz: Math.sin(a) * spd,
      size: 0.088 + hash1(pyroSeed++) * 0.035, life: 0.34, gravity: 2.4, drag: 1.6, hdr: 1.22,
    });
  }
}

/** Flashfire sweeping 70° calligraphic Bezier flame-whip fan aligned to actual aim angle. */
export function drawPyroCone(vfx: VfxEngine, x: number, z: number, angle: number, range = 5.2, arcRadians = 1.22): void {
  const whips = vfx.isLow ? 3 : 5;
  const half = arcRadians * 0.5;
  const fx = Math.cos(angle), fz = Math.sin(angle);

  // Breech ignition star
  vfx.stamps.spawn({
    kind: StampKind.ImpactStar,
    palette: 'pyro',
    x: x + fx * 0.45, y: 0.72, z: z + fz * 0.45,
    scale0: 0.9, scale1: 1.75, overshoot: 1.32,
    rotation: hash1(pyroSeed++) * Math.PI, life: 0.14, erodeStart: 0.28, inkWidth: 0.075, hdr: 1.3,
  });

  // Directional ShockCrescent riding the cone wave front
  vfx.stamps.spawn({
    kind: StampKind.ShockCrescent,
    palette: 'pyro',
    x: x + fx * (range * 0.48), y: DECK_Y_BURST, z: z + fz * (range * 0.48),
    vx: fx * 5.2, vz: fz * 5.2,
    scale0: 1.6, scale1: range * 1.15, overshoot: 1.22,
    rotation: -angle, life: 0.24, orient: StampOrient.Deck,
    erodeStart: 0.32, inkWidth: 0.068, hdr: 1.2,
  });

  // Sweeping animated Bezier flame-whip ribbons across the true cone arc
  for (let i = 0; i < whips; i++) {
    const f = (i / (whips - 1)) * 2 - 1;
    const a0 = angle + f * half * 0.32;
    const a1 = angle + f * half * 0.96;
    const len = range * (0.9 + (1 - Math.abs(f)) * 0.18);
    const sx = x + Math.cos(a0) * 0.45, sz = z + Math.sin(a0) * 0.45;
    const ex = x + Math.cos(a1) * len, ez = z + Math.sin(a1) * len;
    const bend = (i % 2 === 0 ? 1 : -1) * 0.55;
    const cx = (sx + ex) * 0.5 - Math.sin(a1) * bend;
    const cz = (sz + ez) * 0.5 + Math.cos(a1) * bend;
    vfx.ribbons.bezierWhip(
      sx, 0.72, sz,
      cx, 0.92 + (1 - Math.abs(f)) * 0.24, cz,
      ex, 0.52, ez,
      'pyro',
      0.24, 0.62,
      0.28 + Math.abs(f) * 0.04,
      9,
      1.28,
      RibbonOrient.CameraFacing,
      Math.abs(f) * 0.028,
      0.22,
      0.20,
    );
  }

  // Directional FlameLick bursts scattered along the outer fan
  const licks = vfx.isLow ? 2 : 5;
  for (let i = 0; i < licks; i++) {
    const f = (i / (licks - 1)) * 2 - 1;
    const a = angle + f * half * 0.88;
    const dist = range * (0.48 + hash1(pyroSeed++) * 0.38);
    vfx.stamps.spawn({
      kind: StampKind.FlameLick,
      palette: 'pyro',
      x: x + Math.cos(a) * dist, y: 0.48, z: z + Math.sin(a) * dist,
      vx: Math.cos(a) * 2.4, vy: 1.2 + hash1(pyroSeed++) * 0.8, vz: Math.sin(a) * 2.4,
      scale0: 0.95, scale1: 1.75, overshoot: 1.24,
      rotation: f * -0.42, life: 0.26, erodeStart: 0.34, inkWidth: 0.068,
      delay: 0.03 + i * 0.018, hdr: 1.2,
    });
  }

  // Solar Ember torrent
  const embers = vfx.isLow ? 5 : 14;
  for (let i = 0; i < embers; i++) {
    const s = hash1(pyroSeed++);
    const a = angle + (s - 0.5) * arcRadians * 1.05;
    const spd = 5.5 + hash1(pyroSeed++) * 6.5;
    vfx.particles.spawn({
      kind: i % 3 === 0 ? ParticleKind.SpeedLine : ParticleKind.Ember,
      palette: 'pyro',
      x: x + fx * 0.5, y: 0.62, z: z + fz * 0.5,
      vx: Math.cos(a) * spd, vy: 0.8 + hash1(pyroSeed++) * 2.4, vz: Math.sin(a) * spd,
      size: i % 3 === 0 ? 0.11 : 0.095, life: 0.26 + s * 0.14,
      drag: 2.8, stretch: i % 3 === 0 ? 3.2 : 1.5, hdr: 1.25,
    });
  }

  emitCastPulse(x + fx * (range * 0.5), z + fz * (range * 0.5), range * 0.95, VFX_PALETTE.pyro.lightHex, 0.82 * vfx.currentFlashScale, 0.26, vfx.isLow);
}

/** Meltdown / meltdown-core sculpted 3D flame_spike cel-crown + sweeping solar whips. */
export function drawPyroCrown(vfx: VfxEngine, x: number, z: number, radius = 3.2, seedOffset = 0): void {
  const s = hash1(pyroSeed++ + seedOffset);
  vfx.emitExplosion(x, 0.56, z, Math.max(1.8, radius * 0.72), s * Math.PI * 2, 'pyro', {
    decal: true, chunks: false, distortion: true, flameLicks: 5,
  });

  // Ring of sculpted 3D flame_spike meshes thrusting upward with elastic overshoot
  const spikes = vfx.isLow ? 4 : 8;
  for (let i = 0; i < spikes; i++) {
    const a = (i / spikes) * Math.PI * 2 + s * 0.5;
    const dist = radius * (0.48 + (i % 2) * 0.16);
    const h = 1.45 + (i % 2) * 0.55;
    vfx.meshes.spawn({
      kind: 'flame_spike',
      palette: 'pyro',
      x: x + Math.cos(a) * dist,
      y: 0,
      z: z + Math.sin(a) * dist,
      scale0: [0.85, 0.35, 0.85],
      scale1: [1.18, h, 1.18],
      rotY: -a,
      rotX: 0.16,
      spinY: (i % 2 === 0 ? 1 : -1) * 1.4,
      overshoot: 1.2,
      delay: i * 0.016,
      life: 0.42,
      dissolveStart: 0.48,
      hdr: 1.22,
      emissive: 0.82,
    });
  }

  // Twin sweeping solar arcSlash whips
  vfx.ribbons.arcSlash(x, 0.62, z, radius * 0.72, s * Math.PI * 2, Math.PI * 1.35, 'pyro', 0.42, 0.30, 12, 1.28, RibbonOrient.DeckAligned);
  if (!vfx.isLow) {
    vfx.ribbons.arcSlash(x, 0.88, z, radius * 0.52, s * Math.PI * 2 + Math.PI, -Math.PI * 1.25, 'pyro', 0.32, 0.28, 10, 1.25, RibbonOrient.DeckAligned, 0.04);
  }
}

/** Zipping solar ember relay ribbon for ember-relay & combustion chains. */
export function drawPyroRelay(vfx: VfxEngine, x0: number, z0: number, x1: number, z1: number): void {
  const mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5;
  vfx.ribbons.bezierWhip(
    x0, 0.66, z0,
    mx, 1.35, mz,
    x1, 0.58, z1,
    'pyro', 0.24, 0.08, 0.24, 8, 1.3, RibbonOrient.CameraFacing, 0, 0.24, 0.16,
  );
  vfx.stamps.spawn({
    kind: StampKind.FlameLick, palette: 'pyro',
    x: x1, y: 0.52, z: z1, scale0: 0.65, scale1: 1.2, life: 0.22, overshoot: 1.24,
  });
}

/** Warm solar perimeter + hollow interior + staggered rising rim FlameLicks for burning pools/auras. */
export function drawPyroZoneRim(vfx: VfxEngine, x: number, z: number, radius: number, life = 0.28, orbiting = false, phase = 0): void {
  vfx.stamps.spawn({
    kind: StampKind.TacticalZone,
    palette: 'pyro',
    x, y: DECK_Y_ZONE, z,
    scale0: radius * 1.92, scale1: radius * 2.02,
    rotation: phase * 0.4,
    life, orient: StampOrient.Deck, erodeStart: 0.48, inkWidth: 0.068,
  });
  const rimCount = vfx.isLow ? 2 : 3;
  for (let i = 0; i < rimCount; i++) {
    const a = phase + (i / rimCount) * Math.PI * 2;
    const rx = x + Math.cos(a) * radius * 0.88;
    const rz = z + Math.sin(a) * radius * 0.88;
    vfx.stamps.spawn({
      kind: StampKind.FlameLick,
      palette: 'pyro',
      x: rx, y: 0.36, z: rz,
      vy: 0.72,
      scale0: 0.52, scale1: 0.82,
      life: 0.26, erodeStart: 0.35, inkWidth: 0.068, hdr: 1.12,
    });
    vfx.particles.spawn({
      kind: ParticleKind.Ember,
      palette: 'pyro',
      x: rx, y: 0.28, z: rz,
      vx: Math.cos(a + 1.2) * 0.6, vy: 1.85, vz: Math.sin(a + 1.2) * 0.6,
      size: 0.078, life: 0.32, drag: 1.4, hdr: 1.15,
    });
  }
  if (orbiting) {
    vfx.ribbons.arcSlash(x, 0.52, z, radius * 0.92, phase * 2.6, Math.PI * 0.75, 'pyro', 0.26, 0.24, 8, 1.24, RibbonOrient.DeckAligned);
    if (!vfx.isLow) {
      vfx.ribbons.arcSlash(x, 0.66, z, radius * 0.72, phase * 2.6 + Math.PI, Math.PI * 0.65, 'pyro', 0.20, 0.22, 8, 1.2, RibbonOrient.DeckAligned);
    }
  }
}
