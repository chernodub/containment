import type { VfxEngine } from './core/VfxEngine';
import { StampKind, StampOrient } from './core/VfxStampPool';
import { RibbonOrient } from './core/VfxRibbonPool';
import { ParticleKind } from './core/VfxParticlePool';
import { DECK_Y_BURST, DECK_Y_DECAL, DECK_Y_ZONE, hash1 } from './core/VfxMotion';
import { emitCastPulse } from '../lighting/CastPulse';
import { VFX_PALETTE } from './core/VfxPalette';
import type { EscalationProfile } from './BoonEscalation';

let arcSeed = 37;

export function isArcProtocolId(id?: string): boolean {
  return !!id && (
    id.startsWith('arc-') ||
    id === 'overload' ||
    id === 'overclock' ||
    id === 'chain-lightning' ||
    id === 'ball-lightning' ||
    id === 'lightning-rod' ||
    id === 'storm-network' ||
    id === 'hive-mind' ||
    id === 'thunderhead' ||
    id === 'live-wire' ||
    id === 'weapon-circuit' ||
    id === 'weapon-fork' ||
    id === 'weapon-halo' ||
    id === 'weapon-gravity'
  );
}

export function drawArcBurst(
  vfx: VfxEngine,
  x: number,
  z: number,
  radius = 1.4,
  esc?: EscalationProfile,
): void {
  const sc = esc?.scale ?? 1;
  const hdr = esc?.hdr ?? 1.28;
  const r = radius * sc;
  vfx.stamps.spawn({
    kind: StampKind.ElectricBurst,
    palette: 'arc',
    x, y: 0.58, z,
    scale0: r * 0.48, scale1: r * 1.18,
    life: 0.16 * (esc?.linger ?? 1), overshoot: 1.3, erodeStart: 0.30, inkWidth: 0.075, hdr: Math.min(1.42, hdr),
  });
  vfx.particles.spawn({
    kind: ParticleKind.StarGlint,
    palette: 'arc',
    x, y: 0.62, z, vx: 0, vy: 0.3, vz: 0,
    size: 0.24 + r * 0.06, life: 0.14, hdr: Math.min(1.42, hdr * 1.05),
  });
  const baseSparks = 5;
  const sparks = vfx.isLow ? 2 : Math.min(12, Math.max(2, Math.round(baseSparks * (esc?.density ?? 1))));
  for (let i = 0; i < sparks; i++) {
    const a = (i / sparks) * Math.PI * 2 + hash1(arcSeed++) * 0.6;
    const spd = 3.6 + hash1(arcSeed++) * 3.8;
    vfx.particles.spawn({
      kind: ParticleKind.Spark,
      palette: 'arc',
      x, y: 0.55, z,
      vx: Math.cos(a) * spd, vy: 1.4 + hash1(arcSeed++) * 1.8, vz: Math.sin(a) * spd,
      size: 0.075, life: 0.15, drag: 3.0, stretch: 2.8, hdr: Math.min(1.38, hdr),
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

/** Multi-node 24Hz lightning lattice for Storm Network / Hive Mind. */
export function drawArcStormNetwork(
  vfx: VfxEngine,
  nodes: readonly { readonly x: number; readonly z: number }[],
  seedBase = 1,
): void {
  const count = Math.min(nodes.length, vfx.isLow ? 4 : 7);
  for (let i = 0; i < count; i++) {
    const a = nodes[i];
    drawArcBurst(vfx, a.x, a.z, 0.95);
    for (let j = i + 1; j < count; j++) {
      const b = nodes[j];
      const d = Math.hypot(b.x - a.x, b.z - a.z);
      if (d > 8.5) continue;
      drawArcBolt(vfx, a.x, 0.78, a.z, b.x, 0.78, b.z, seedBase + i * 11 + j * 3, 0, 0.14);
    }
  }
}

/** Standing Tesla Pylon / turret signature: sculpted 3D tesla_coil + zap perimeter + crown ElectricBurst. */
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

/** Sculpted 3D ion_orb for Ball Lightning Form A/B orb boon sites. */
export function drawArcOrb(vfx: VfxEngine, x: number, z: number, radius = 1.0, liveSite = false, form?: 'a' | 'b', phase = 0): void {
  const isB = form === 'b';
  vfx.meshes.spawn({
    kind: 'ion_orb',
    palette: 'arc',
    x, y: 0.85 + Math.sin(phase * 4.5) * 0.08, z,
    scale0: Math.max(0.45, radius * 0.52), scale1: Math.max(0.50, radius * 0.56),
    spinY: isB ? 5.2 : 3.8, spinX: 1.4,
    life: liveSite ? 0.24 : 0.32, dissolveStart: liveSite ? 0.88 : 0.58, hdr: 1.28, emissive: 0.85,
  });
  vfx.stamps.spawn({
    kind: StampKind.ElectricBurst,
    palette: 'arc',
    x, y: 0.85, z,
    scale0: Math.max(0.75, radius * 0.95), scale1: Math.max(1.05, radius * (isB ? 1.45 : 1.25)),
    rotation: phase * 6.0, life: 0.16, erodeStart: 0.32, inkWidth: 0.072, hdr: 1.32,
  });
  if (liveSite) {
    vfx.stamps.spawn({
      kind: StampKind.TacticalZone,
      palette: 'arc',
      x, y: DECK_Y_ZONE, z,
      scale0: radius * 1.88, scale1: radius * 1.98,
      rotation: phase * (isB ? -1.4 : 0.8), life: 0.24, orient: StampOrient.Deck,
      erodeStart: 0.5, inkWidth: 0.064,
    });
    vfx.particles.spawn({
      kind: ParticleKind.Spark, palette: 'arc',
      x: x + Math.cos(phase * 7) * 0.45, y: 0.85, z: z + Math.sin(phase * 7) * 0.45,
      vx: -Math.sin(phase * 7) * 2.8, vy: 0.8, vz: Math.cos(phase * 7) * 2.8,
      size: 0.072, life: 0.18, stretch: 2.6, hdr: 1.3,
    });
  } else {
    drawArcBurst(vfx, x, z, radius * 1.1);
  }
}

/** Crackling twin-strand live-wire tether (wire signature). */
export function drawArcWire(vfx: VfxEngine, x0: number, z0: number, x1: number, z1: number, seed = 1): void {
  drawArcBolt(vfx, x0, 0.72, z0, x1, 0.72, z1, seed, 0, 0.18);
  if (!vfx.isLow) {
    drawArcBolt(vfx, x0, 0.86, z0, x1, 0.86, z1, seed + 17.3, 0.02, 0.11);
  }
}

/** Radial Arc pulse (pulse signature). */
export function drawArcPulse(vfx: VfxEngine, x: number, z: number, radius = 2.0, seed = 1): void {
  vfx.stamps.spawn({
    kind: StampKind.ShockRing, palette: 'arc',
    x, y: DECK_Y_BURST, z,
    scale0: radius * 0.28, scale1: radius * 1.95,
    life: 0.24, orient: StampOrient.Deck, erodeStart: 0.36, inkWidth: 0.072, hdr: 1.3,
  });
  drawArcBurst(vfx, x, z, Math.max(1.2, radius * 0.65));
  void seed;
}

/** Vertical sky-to-deck Thunderhead strike (thunder signature). */
export function drawArcThunder(vfx: VfxEngine, x: number, z: number, radius = 2.6, seed = 1): void {
  drawArcBolt(vfx, x + (hash1(seed) - 0.5) * 0.45, 6.4, z + (hash1(seed + 1) - 0.5) * 0.45, x, 0.12, z, seed, 0, 0.34);
  if (!vfx.isLow) {
    drawArcBolt(vfx, x - 0.35, 5.2, z + 0.25, x, 0.12, z, seed + 9.2, 0.02, 0.18);
  }
  vfx.stamps.spawn({
    kind: StampKind.ElectricBurst, palette: 'arc',
    x, y: 0.62, z,
    scale0: radius * 0.55, scale1: radius * 1.35, overshoot: 1.36,
    life: 0.22, erodeStart: 0.28, inkWidth: 0.078, hdr: 1.42,
  });
  vfx.stamps.spawn({
    kind: StampKind.ShockRing, palette: 'arc',
    x, y: DECK_Y_BURST, z,
    scale0: radius * 0.35, scale1: radius * 2.1,
    life: 0.28, orient: StampOrient.Deck, erodeStart: 0.36, inkWidth: 0.072, hdr: 1.28,
  });
  vfx.stamps.spawn({
    kind: StampKind.ScorchCrack, palette: 'smoke',
    x, y: DECK_Y_DECAL, z,
    scale0: radius * 0.72, scale1: radius * 1.28,
    life: 0.58, orient: StampOrient.Deck, erodeStart: 0.52, inkWidth: 0.056, hdr: 0.94,
  });
  emitCastPulse(x, z, radius * 2.4, VFX_PALETTE.arc.lightHex, 0.92 * vfx.currentFlashScale, 0.28, vfx.isLow);
}

/** High-energy violet-cyan rail beam (rail signature). */
export function drawArcRail(vfx: VfxEngine, x0: number, z0: number, x1: number, z1: number, width = 0.55): void {
  vfx.ribbons.kineticLance(x0, 0.82, z0, x1, 0.82, z1, 'arc', Math.max(0.38, width), 0.24);
  const steps = vfx.isLow ? 2 : 4;
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps;
    vfx.stamps.spawn({
      kind: StampKind.ElectricBurst, palette: 'arc',
      x: x0 + (x1 - x0) * t, y: 0.82, z: z0 + (z1 - z0) * t,
      scale0: 0.45, scale1: 1.05, life: 0.16, delay: i * 0.02, hdr: 1.34,
    });
  }
}

/** Circuit Anchor / Lightning Rod pylon anchor (circuit-anchor signature & rodId live state). */
export function drawArcCircuitAnchor(vfx: VfxEngine, x: number, z: number, radius = 2.2, phase = 0): void {
  vfx.meshes.spawn({
    kind: 'tesla_coil', palette: 'arc',
    x, y: 0, z,
    scale0: [0.95, 1.18, 0.95], scale1: [0.95, 1.18, 0.95],
    life: 0.22, dissolveStart: 0.9, hdr: 1.26,
  });
  vfx.stamps.spawn({
    kind: StampKind.TacticalZone, palette: 'arc',
    x, y: DECK_Y_ZONE, z,
    scale0: radius * 1.85, scale1: radius * 1.98,
    rotation: phase * 1.2, life: 0.22, orient: StampOrient.Deck, erodeStart: 0.5, inkWidth: 0.068,
  });
  vfx.stamps.spawn({
    kind: StampKind.ElectricBurst, palette: 'arc',
    x, y: 1.28, z,
    scale0: 0.48, scale1: 0.88, rotation: phase * 4, life: 0.16, hdr: 1.32,
  });
}

/** Lightning Rod live state attached to an enemy body. */
export function drawArcRodAnchor(vfx: VfxEngine, x: number, z: number, phase = 0): void {
  vfx.stamps.spawn({
    kind: StampKind.ElectricBurst, palette: 'arc',
    x, y: 1.12, z,
    scale0: 0.55, scale1: 0.95, rotation: phase * 5.2, life: 0.16, hdr: 1.36,
  });
  vfx.particles.spawn({
    kind: ParticleKind.Spark, palette: 'arc',
    x, y: 0.35, z, vx: 0, vy: 5.5, vz: 0,
    size: 0.072, life: 0.20, stretch: 3.4, hdr: 1.36,
  });
}

/** Arc Echo legend snap ribbon + diamond glint (echo signature). */
export function drawArcEcho(vfx: VfxEngine, x: number, z: number, endX: number, endZ: number, seed = 1): void {
  vfx.ribbons.tracer(x, 0.78, z, endX, 0.78, endZ, 'arc', 0.24, 0.18, 1.35);
  vfx.particles.spawn({
    kind: ParticleKind.StarGlint, palette: 'arc',
    x: endX, y: 0.82, z: endZ, vx: 0, vy: 0.2, vz: 0,
    size: 0.34, life: 0.20, hdr: 1.4,
  });
  void seed;
}

/** Orbiting crackling Arc halo (halo signature). */
export function drawArcHalo(vfx: VfxEngine, x: number, z: number, radius = 1.6, phase = 0): void {
  vfx.ribbons.arcSlash(x, 0.95, z, radius, phase * 3.8, Math.PI * 0.92, 'arc', 0.22, 0.20, 8, 1.32, RibbonOrient.DeckAligned);
  if (!vfx.isLow) {
    vfx.ribbons.arcSlash(x, 0.95, z, radius, phase * 3.8 + Math.PI, Math.PI * 0.92, 'arc', 0.18, 0.20, 8, 1.28, RibbonOrient.DeckAligned);
  }
}
