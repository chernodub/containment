import type { VfxEngine } from './core/VfxEngine';
import { StampKind, StampOrient } from './core/VfxStampPool';
import { RibbonOrient } from './core/VfxRibbonPool';
import { ParticleKind } from './core/VfxParticlePool';
import { DECK_Y_BURST, DECK_Y_ZONE, hash1 } from './core/VfxMotion';
import { emitCastPulse } from '../lighting/CastPulse';
import { VFX_PALETTE } from './core/VfxPalette';

let cryoSeed = 23;

export function isCryoProtocolId(id?: string): boolean {
  return !!id && (id.startsWith('cryo-') || id === 'whiteout' || id === 'frostbite' || id === 'permafrost' || id === 'cryo-nova');
}

export function drawCryoBurst(vfx: VfxEngine, x: number, z: number, radius = 1.6, angle = 0): void {
  vfx.stamps.spawn({
    kind: StampKind.FrostHex,
    palette: 'cryo',
    x, y: DECK_Y_BURST, z,
    scale0: radius * 0.42, scale1: radius * 1.22,
    rotation: angle, life: 0.30, orient: StampOrient.Deck, overshoot: 1.2,
    erodeStart: 0.42, inkWidth: 0.068,
  });
  vfx.particles.spawn({
    kind: ParticleKind.StarGlint,
    palette: 'cryo',
    x, y: 0.56, z, vx: 0, vy: 0.4, vz: 0,
    size: 0.28 + radius * 0.08, life: 0.22, hdr: 1.32,
  });
  const count = vfx.isLow ? 3 : 6;
  for (let i = 0; i < count; i++) {
    const a = angle + (i / count) * Math.PI * 2;
    vfx.particles.spawn({
      kind: i % 2 === 0 ? ParticleKind.Shard : ParticleKind.StarGlint,
      palette: 'cryo',
      x, y: 0.38, z,
      vx: Math.cos(a) * 2.9, vy: 1.9 + hash1(cryoSeed++) * 1.4, vz: Math.sin(a) * 2.9,
      size: i % 2 === 0 ? 0.11 : 0.12, life: 0.30, gravity: i % 2 === 0 ? 8.2 : 1.5, drag: 1.5, hdr: 1.18,
    });
  }
}

/** Cryo Nova: diamond ImpactStar + FrostHex + ring of 3D crystal_spires with overshoot thrust + frost-blade arcSlash. */
export function drawCryoNovaSpireRing(vfx: VfxEngine, x: number, z: number, radius = 3.2, seedOffset = 0): void {
  const s = hash1(cryoSeed++ + seedOffset);
  // Blazing diamond hit-flash star
  vfx.stamps.spawn({
    kind: StampKind.ImpactStar,
    palette: 'cryo',
    x, y: 0.62, z,
    scale0: 0.85, scale1: radius * 0.82, overshoot: 1.36,
    rotation: 0, life: 0.16, erodeStart: 0.25, inkWidth: 0.072, seed: 0.22, hdr: 1.32,
  });
  // Expanding FrostHex crystallization
  vfx.stamps.spawn({
    kind: StampKind.FrostHex,
    palette: 'cryo',
    x, y: DECK_Y_BURST, z,
    scale0: radius * 0.45, scale1: radius * 2.05, overshoot: 1.18,
    rotation: s * Math.PI, life: 0.42, orient: StampOrient.Deck,
    erodeStart: 0.46, inkWidth: 0.068, hdr: 1.18,
  });
  vfx.stamps.spawn({
    kind: StampKind.ShockRing,
    palette: 'cryo',
    x, y: DECK_Y_BURST + 0.005, z,
    scale0: radius * 0.28, scale1: radius * 2.2,
    life: 0.28, orient: StampOrient.Deck, erodeStart: 0.35, inkWidth: 0.068, hdr: 1.2,
  });

  // Ring of faceted 3D crystal_spire meshes thrusting upward (0 -> 1.14 -> 1.0) with cutout shatter dissolve
  const spires = vfx.isLow ? 4 : 8;
  for (let i = 0; i < spires; i++) {
    const a = (i / spires) * Math.PI * 2 + s * 0.6;
    const dist = radius * (0.58 + (i % 2) * 0.18);
    const h = 1.35 + (i % 2) * 0.48;
    vfx.meshes.spawn({
      kind: 'crystal_spire',
      palette: 'cryo',
      x: x + Math.cos(a) * dist,
      y: 0,
      z: z + Math.sin(a) * dist,
      scale0: [1.05, 0.25, 1.05],
      scale1: [1.12, h, 1.12],
      rotY: -a,
      rotX: 0.22,
      overshoot: 1.14,
      delay: i * 0.015,
      life: 0.48,
      dissolveStart: 0.45,
      hdr: 1.18,
    });
  }

  // Sweeping frost-blade arcSlash ribbons
  vfx.ribbons.arcSlash(x, 0.56, z, radius * 0.85, s * Math.PI * 2, Math.PI * 1.4, 'cryo', 0.36, 0.28, 12, 1.25, RibbonOrient.DeckAligned);
  if (!vfx.isLow) {
    vfx.ribbons.arcSlash(x, 0.72, z, radius * 0.62, s * Math.PI * 2 + Math.PI, -Math.PI * 1.3, 'cryo', 0.28, 0.26, 10, 1.22, RibbonOrient.DeckAligned, 0.03);
  }

  // Flying 2-tone Shard chips + 4-point StarGlint sparkles
  const shards = vfx.isLow ? 6 : 16;
  for (let i = 0; i < shards; i++) {
    const a = (i / shards) * Math.PI * 2 + hash1(cryoSeed++) * 0.35;
    const spd = 3.2 + hash1(cryoSeed++) * 4.8;
    const isGlint = i % 3 === 0;
    vfx.particles.spawn({
      kind: isGlint ? ParticleKind.StarGlint : ParticleKind.Shard,
      palette: 'cryo',
      x: x + Math.cos(a) * 0.35, y: 0.45, z: z + Math.sin(a) * 0.35,
      vx: Math.cos(a) * spd, vy: (isGlint ? 1.4 : 2.6) + hash1(cryoSeed++) * 2.2, vz: Math.sin(a) * spd,
      size: isGlint ? 0.20 : 0.115, life: 0.36 + hash1(cryoSeed++) * 0.16,
      gravity: isGlint ? 1.2 : 9.8, drag: 1.4, bounce: 0.4, hdr: isGlint ? 1.35 : 1.18,
    });
  }

  emitCastPulse(x, z, radius * 2.1, VFX_PALETTE.cryo.lightHex, 0.8 * vfx.currentFlashScale, 0.28, vfx.isLow);
}

/** Standing Glacier ice wall: row of faceted 3D ice_wall (crystal_cluster) + flanking crystal_spires + FrostHex base. */
export function drawCryoGlacierWall(vfx: VfxEngine, x: number, z: number, angle: number, length = 3.2, life = 0.24): void {
  const tx = -Math.sin(angle), tz = Math.cos(angle);
  const segments = vfx.isLow ? 2 : Math.max(3, Math.min(5, Math.round(length / 0.9)));
  for (let i = 0; i < segments; i++) {
    const f = segments === 1 ? 0 : (i / (segments - 1)) - 0.5;
    const sx = x + tx * f * length;
    const sz = z + tz * f * length;
    const isEnd = i === 0 || i === segments - 1;
    vfx.meshes.spawn({
      kind: isEnd ? 'crystal_spire' : 'ice_wall',
      palette: 'cryo',
      x: sx, y: 0, z: sz,
      scale0: isEnd ? [1.25, 1.55, 1.25] : [1.05, 1.35, 1.05],
      scale1: isEnd ? [1.25, 1.55, 1.25] : [1.05, 1.35, 1.05],
      rotY: -angle + (isEnd ? 0.3 : 0),
      life,
      dissolveStart: 0.92,
      hdr: 1.18,
    });
  }
  vfx.stamps.spawn({
    kind: StampKind.FrostHex,
    palette: 'cryo',
    x, y: DECK_Y_ZONE, z,
    scale0: length * 0.62, scale1: length * 0.66,
    rotation: angle, life, orient: StampOrient.Deck,
    erodeStart: 0.65, inkWidth: 0.068,
  });
}

/** Glacier shatter: ImpactStar + ShockRing + explosive tumbling 3D ice_shard chunks + Shard/StarGlint spray. */
export function drawCryoGlacierShatter(vfx: VfxEngine, x: number, z: number, radius = 2.6, angle = 0): void {
  vfx.emitExplosion(x, 0.62, z, radius, angle, 'cryo', { decal: true, chunks: true, distortion: true, flameLicks: 3 });
  const shards = vfx.isLow ? 3 : 7;
  for (let i = 0; i < shards; i++) {
    const a = angle + (i / shards) * Math.PI * 2 + (hash1(cryoSeed++) - 0.5) * 0.4;
    const spd = 3.2 + hash1(cryoSeed++) * 4.4;
    vfx.meshes.spawn({
      kind: 'ice_shard',
      palette: 'cryo',
      x: x + Math.cos(a) * 0.35, y: 0.58, z: z + Math.sin(a) * 0.35,
      vx: Math.cos(a) * spd, vy: 3.8 + hash1(cryoSeed++) * 3.0, vz: Math.sin(a) * spd,
      gravity: 12.2, drag: 1.0,
      scale0: 1.15, scale1: 0.9,
      spinX: (hash1(cryoSeed++) - 0.5) * 14,
      spinY: (hash1(cryoSeed++) - 0.5) * 10,
      spinZ: (hash1(cryoSeed++) - 0.5) * 14,
      life: 0.54, dissolveStart: 0.55, hdr: 1.24,
    });
  }
}

/** Whiteout blizzard perimeter: swirling frost-wind arcSlash ribbons + diagonal Shard/StarGlint streaks. */
export function drawCryoBlizzardZone(vfx: VfxEngine, x: number, z: number, radius: number, phase: number): void {
  vfx.stamps.spawn({
    kind: StampKind.TacticalZone,
    palette: 'cryo',
    x, y: DECK_Y_ZONE, z,
    scale0: radius * 1.92, scale1: radius * 2.02,
    rotation: -phase * 0.45, life: 0.28, orient: StampOrient.Deck,
    erodeStart: 0.48, inkWidth: 0.068,
  });
  vfx.ribbons.arcSlash(x, 0.58, z, radius * 0.90, phase * 2.2, Math.PI * 0.85, 'cryo', 0.28, 0.25, 10, 1.2, RibbonOrient.DeckAligned);
  if (!vfx.isLow) {
    vfx.ribbons.arcSlash(x, 0.82, z, radius * 0.68, phase * 2.2 + Math.PI, Math.PI * 0.72, 'cryo', 0.22, 0.23, 8, 1.22, RibbonOrient.DeckAligned);
  }
  const gusts = vfx.isLow ? 3 : 6;
  for (let i = 0; i < gusts; i++) {
    const a = phase * 1.8 + (i / gusts) * Math.PI * 2;
    const dist = radius * (0.45 + hash1(cryoSeed++) * 0.45);
    vfx.particles.spawn({
      kind: i % 2 === 0 ? ParticleKind.StarGlint : ParticleKind.Shard,
      palette: 'cryo',
      x: x + Math.cos(a) * dist, y: 0.45 + hash1(cryoSeed++) * 0.85, z: z + Math.sin(a) * dist,
      vx: -Math.sin(a) * 3.8, vy: 0.2, vz: Math.cos(a) * 3.8,
      size: i % 2 === 0 ? 0.14 : 0.09, life: 0.26, stretch: i % 2 === 0 ? 1 : 2.0, hdr: 1.24,
    });
  }
}

/** Frost-trail / ice-road hexagonal deck tiles along strip zone. */
export function drawCryoStripTiles(vfx: VfxEngine, x0: number, z0: number, x1: number, z1: number, width: number, iceRoad = false): void {
  const dx = x1 - x0, dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  if (len < 0.2) return;
  const steps = Math.max(2, Math.min(vfx.isLow ? 3 : 5, Math.ceil(len / 1.4)));
  const ang = Math.atan2(dz, dx);
  for (let i = 0; i < steps; i++) {
    const t = steps === 1 ? 0.5 : i / (steps - 1);
    const px = x0 + dx * t, pz = z0 + dz * t;
    vfx.stamps.spawn({
      kind: StampKind.FrostHex,
      palette: 'cryo',
      x: px, y: DECK_Y_ZONE, z: pz,
      scale0: Math.max(0.85, width * 0.95), scale1: Math.max(0.92, width * 1.02),
      rotation: ang, life: 0.28, orient: StampOrient.Deck, erodeStart: 0.52, inkWidth: 0.068,
    });
    if (iceRoad && i % 2 === 0) {
      vfx.particles.spawn({
        kind: ParticleKind.StarGlint, palette: 'cryo',
        x: px, y: 0.22, z: pz, vx: Math.cos(ang) * 2.2, vy: 0.4, vz: Math.sin(ang) * 2.2,
        size: 0.14, life: 0.22, hdr: 1.32,
      });
    }
  }
  if (iceRoad) {
    vfx.ribbons.tracer(x0, DECK_Y_ZONE + 0.02, z0, x1, DECK_Y_ZONE + 0.02, z1, 'cryo', 0.18, 0.24, 1.25);
  }
}
