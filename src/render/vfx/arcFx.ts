import type { VfxEngine } from './core/VfxEngine';
import { StampKind, StampOrient } from './core/VfxStampPool';
import { ParticleKind } from './core/VfxParticlePool';
import { DECK_Y_ZONE, hash1 } from './core/VfxMotion';
import { emitCastPulse } from '../lighting/CastPulse';
import { VFX_PALETTE } from './core/VfxPalette';

let arcSeed = 37;

export function isArcProtocolId(id?: string): boolean {
  return !!id && (id.startsWith('arc-') || id === 'overload' || id === 'overclock' || id === 'chain-lightning');
}

export function drawArcBurst(vfx: VfxEngine, x: number, z: number, radius = 1.4): void {
  vfx.stamps.spawn({
    kind: StampKind.ElectricBurst,
    palette: 'arc',
    x, y: 0.58, z,
    scale0: radius * 0.48, scale1: radius * 1.15,
    life: 0.16, overshoot: 1.3, erodeStart: 0.30, inkWidth: 0.075, hdr: 1.28,
  });
  vfx.particles.spawn({
    kind: ParticleKind.StarGlint,
    palette: 'arc',
    x, y: 0.62, z, vx: 0, vy: 0.3, vz: 0,
    size: 0.24 + radius * 0.06, life: 0.14, hdr: 1.35,
  });
  const sparks = vfx.isLow ? 2 : 5;
  for (let i = 0; i < sparks; i++) {
    const a = (i / sparks) * Math.PI * 2 + hash1(arcSeed++) * 0.6;
    const spd = 3.6 + hash1(arcSeed++) * 3.8;
    vfx.particles.spawn({
      kind: ParticleKind.Spark,
      palette: 'arc',
      x, y: 0.55, z,
      vx: Math.cos(a) * spd, vy: 1.4 + hash1(arcSeed++) * 1.8, vz: Math.sin(a) * spd,
      size: 0.075, life: 0.15, drag: 3.0, stretch: 2.8, hdr: 1.26,
    });
  }
}

export function drawArcBolt(
  vfx: VfxEngine,
  x0: number, y0: number, z0: number,
  x1: number, y1: number, z1: number,
  seed = 1,
  delay = 0,
  width = 0.18,
): void {
  vfx.ribbons.lightningBolt(x0, y0, z0, x1, y1, z1, 'arc', width, 0.17, seed, 1, delay, 1.34);
}

/** Sequential stepped 24Hz Overload chain hopping across all targets with crisp per-target impact pops. */
export function drawArcChain(
  vfx: VfxEngine,
  startX: number, startZ: number,
  targets: readonly { readonly x: number; readonly z: number }[],
  seedBase = 1,
): void {
  if (!targets.length) return;
  let px = startX, pz = startZ;
  for (let i = 0; i < targets.length; i++) {
    const tx = targets[i].x, tz = targets[i].z;
    const delay = i * 0.026;
    drawArcBolt(vfx, px, 0.78, pz, tx, 0.78, tz, seedBase + i * 7.3, delay, i === 0 ? 0.22 : 0.18);
    // Crisp violet-cyan burst & star flash on every hopped target
    vfx.stamps.spawn({
      kind: StampKind.ElectricBurst,
      palette: 'arc',
      x: tx, y: 0.65, z: tz,
      scale0: 0.65, scale1: 1.42, overshoot: 1.32,
      life: 0.18, delay, erodeStart: 0.30, inkWidth: 0.075, hdr: 1.3,
    });
    vfx.stamps.spawn({
      kind: StampKind.ImpactStar,
      palette: 'arc',
      x: tx, y: 0.72, z: tz,
      scale0: 0.48, scale1: 0.96, overshoot: 1.25,
      life: 0.12, delay, erodeStart: 0.25, inkWidth: 0.07, hdr: 1.35,
    });
    emitCastPulse(tx, tz, 2.8, VFX_PALETTE.arc.lightHex, 0.65 * vfx.currentFlashScale, 0.18, vfx.isLow);
    px = tx; pz = tz;
  }
}

/** Standing Tesla Pylon: sculpted 3D tesla_coil + zap perimeter + crown ElectricBurst. */
export function drawTeslaPylon(vfx: VfxEngine, x: number, z: number, radius = 3.2, life = 0.20, spark = true): void {
  vfx.meshes.spawn({
    kind: 'tesla_coil',
    palette: 'arc',
    x, y: 0, z,
    scale0: [1.15, 1.42, 1.15],
    scale1: [1.15, 1.42, 1.15],
    life,
    dissolveStart: 0.92,
    hdr: 1.24,
  });
  vfx.stamps.spawn({
    kind: StampKind.TacticalZone,
    palette: 'arc',
    x, y: DECK_Y_ZONE, z,
    scale0: radius * 1.88, scale1: radius * 1.98,
    life: life * 1.15, orient: StampOrient.Deck,
    erodeStart: 0.5, inkWidth: 0.068,
  });
  if (spark) {
    vfx.stamps.spawn({
      kind: StampKind.ElectricBurst,
      palette: 'arc',
      x, y: 1.48, z,
      scale0: 0.52, scale1: 0.95, overshoot: 1.22,
      life: 0.16, erodeStart: 0.30, inkWidth: 0.072, hdr: 1.32,
    });
    vfx.particles.spawn({
      kind: ParticleKind.StarGlint,
      palette: 'arc',
      x, y: 1.52, z, vx: 0, vy: 0.15, vz: 0,
      size: 0.24, life: 0.16, hdr: 1.35,
    });
  }
}

/** Sculpted 3D ion_orb for Arc orb boon sites. */
export function drawArcOrb(vfx: VfxEngine, x: number, z: number, radius = 1.0): void {
  vfx.meshes.spawn({
    kind: 'ion_orb',
    palette: 'arc',
    x, y: 0.85, z,
    scale0: radius * 0.85, scale1: radius * 0.92,
    spinY: 3.8, spinX: 1.4,
    life: 0.32, dissolveStart: 0.58, hdr: 1.28,
  });
  drawArcBurst(vfx, x, z, radius * 1.1);
}
