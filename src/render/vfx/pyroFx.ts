import type { VfxEngine } from './core/VfxEngine';
import { StampKind, StampOrient } from './core/VfxStampPool';
import { RibbonOrient } from './core/VfxRibbonPool';
import { ParticleKind } from './core/VfxParticlePool';
import { DECK_Y_BURST, DECK_Y_DECAL, DECK_Y_ZONE, hash1 } from './core/VfxMotion';
import { emitCastPulse } from '../lighting/CastPulse';
import { VFX_PALETTE } from './core/VfxPalette';
import type { EscalationProfile } from './BoonEscalation';

let pyroSeed = 11;

export function isPyroProtocolId(id?: string): boolean {
  return !!id && (
    id.startsWith('pyro-') ||
    id === 'flashfire' ||
    id === 'burnout' ||
    id === 'wildfire' ||
    id === 'thermal-lance' ||
    id === 'incendiary' ||
    id === 'ember-relay' ||
    id === 'flame-front' ||
    id === 'second-sun' ||
    id === 'fire-whirl' ||
    id === 'red-giant' ||
    id === 'phoenix' ||
    id === 'steam'
  );
}

export function drawPyroBurst(
  vfx: VfxEngine,
  x: number,
  z: number,
  radius = 1.6,
  angle = 0,
  heavy = false,
  esc?: EscalationProfile,
): void {
  const s = hash1(pyroSeed++);
  const sc = esc?.scale ?? 1;
  const hdr = esc?.hdr ?? 1.24;
  const r = radius * sc;
  vfx.stamps.spawn({
    kind: StampKind.ImpactStar,
    palette: 'pyro',
    x, y: heavy ? 0.56 : 0.42, z,
    scale0: r * (heavy ? 0.48 : 0.32), scale1: r * (heavy ? 1.15 : 0.64),
    rotation: s * Math.PI, life: heavy ? 0.13 : 0.085, overshoot: 1.28,
    erodeStart: 0.24, inkWidth: 0.015, hdr,
  });
  // Organic charred deck scorch so stacked weapon burns merge naturally instead of bullseyes.
  vfx.stamps.spawn({
    kind: StampKind.ScorchCrack,
    palette: heavy ? 'pyro' : 'smoke',
    x, y: DECK_Y_DECAL, z,
    scale0: r * (heavy ? 0.72 : 0.48), scale1: r * (heavy ? 1.22 : 0.92),
    rotation: s * Math.PI * 2,
    life: (heavy ? 0.62 : 0.44) * (esc?.linger ?? 1),
    orient: StampOrient.Deck, erodeStart: 0.50,
    inkWidth: heavy ? 0.048 : 0.036,
    hdr: heavy ? Math.min(1.15, hdr) : 0.72,
  });
  // Staggered, asymmetric low flame wisps (thin ink, short 0.18–0.22s life).
  const baseLicks = heavy ? 3 : 2 + (s > 0.45 ? 1 : 0);
  const licks = vfx.isLow ? 1 : Math.min(5, Math.max(1, Math.round(baseLicks * (esc?.density ?? 1))));
  for (let i = 0; i < licks; i++) {
    const j0 = hash1(pyroSeed++), j1 = hash1(pyroSeed++), j2 = hash1(pyroSeed++);
    const a = angle + (i / licks) * Math.PI * 2 + (j0 - 0.5) * 1.1 + s * 0.9;
    const off = r * (0.14 + j1 * 0.24);
    const wispScale = 0.38 + j2 * 0.34;
    vfx.stamps.spawn({
      kind: StampKind.FlameLick,
      palette: 'pyro',
      x: x + Math.cos(a) * off, y: 0.28 + j1 * 0.12, z: z + Math.sin(a) * off,
      vx: Math.cos(a) * (0.35 + j0 * 0.45), vy: 0.55 + j2 * 0.55, vz: Math.sin(a) * (0.35 + j0 * 0.45),
      scale0: r * wispScale * 0.78, scale1: r * wispScale,
      rotation: (j0 - 0.5) * 1.05,
      life: (0.18 + j1 * 0.04) * (esc?.linger ?? 1), overshoot: 1.18, erodeStart: 0.28,
      inkWidth: 0.030 + j2 * 0.006,
      delay: i * 0.025 + j0 * 0.018,
      seed: j2,
      hdr: Math.min(1.32, hdr),
    });
  }
  // Reserve expanding ShockRing strictly for heavy abilities and large explosions.
  if (heavy && r >= 2.0) {
    vfx.stamps.spawn({
      kind: StampKind.ShockRing,
      palette: 'pyro',
      x, y: DECK_Y_BURST, z,
      scale0: r * 0.34, scale1: r * 1.38,
      life: 0.22 * (esc?.linger ?? 1), orient: StampOrient.Deck, erodeStart: 0.36, inkWidth: 0.044,
    });
  }
  const baseCount = heavy ? 10 : 6 + Math.floor(hash1(pyroSeed++) * 5);
  const count = vfx.isLow ? 3 : Math.min(16, Math.max(3, Math.round(baseCount * (esc?.density ?? 1))));
  for (let i = 0; i < count; i++) {
    const j0 = hash1(pyroSeed++), j1 = hash1(pyroSeed++);
    const a = angle + (i / count) * Math.PI * 2 + (j0 - 0.5) * 0.75;
    const spd = 1.6 + j1 * 2.4;
    vfx.particles.spawn({
      kind: ParticleKind.Ember,
      palette: 'pyro',
      x: x + Math.cos(a) * r * 0.16 * j0, y: 0.20 + j1 * 0.16, z: z + Math.sin(a) * r * 0.16 * j0,
      vx: Math.cos(a) * spd, vy: 1.0 + j0 * 1.4, vz: Math.sin(a) * spd,
      size: 0.068 + j1 * 0.036, life: 0.28 + j0 * 0.16, gravity: 2.2, drag: 1.8, hdr: Math.min(1.36, hdr),
    });
  }
  if (esc && esc.step >= 2 && !vfx.isLow) {
    vfx.ribbons.arcSlash(x, 0.56, z, r * 0.78, s * Math.PI * 2, Math.PI * 0.9, 'pyro', 0.24, 0.22, 8, Math.min(1.4, hdr), RibbonOrient.DeckAligned);
  }
}

/** Flashfire sweeping 70° calligraphic Bezier flame-whip fan aligned to actual aim angle. */
export function drawPyroCone(vfx: VfxEngine, x: number, z: number, angle: number, range = 5.2, arcRadians = 1.22): void {
  const whips = vfx.isLow ? 3 : 5;
  const half = arcRadians * 0.5;
  const fx = Math.cos(angle), fz = Math.sin(angle);

  vfx.stamps.spawn({
    kind: StampKind.ImpactStar,
    palette: 'pyro',
    x: x + fx * 0.45, y: 0.72, z: z + fz * 0.45,
    scale0: 0.9, scale1: 1.75, overshoot: 1.32,
    rotation: hash1(pyroSeed++) * Math.PI, life: 0.14, erodeStart: 0.28, inkWidth: 0.075, hdr: 1.3,
  });

  vfx.stamps.spawn({
    kind: StampKind.ShockCrescent,
    palette: 'pyro',
    x: x + fx * (range * 0.48), y: DECK_Y_BURST, z: z + fz * (range * 0.48),
    vx: fx * 5.2, vz: fz * 5.2,
    scale0: 1.6, scale1: range * 1.15, overshoot: 1.22,
    rotation: -angle, life: 0.24, orient: StampOrient.Deck,
    erodeStart: 0.32, inkWidth: 0.068, hdr: 1.2,
  });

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
export function drawPyroZoneRim(vfx: VfxEngine, x: number, z: number, radius: number, life = 0.28, orbiting = false, phase = 0, form?: 'a' | 'b'): void {
  const isB = form === 'b';
  vfx.stamps.spawn({
    kind: StampKind.TacticalZone,
    palette: 'pyro',
    x, y: DECK_Y_ZONE, z,
    scale0: radius * 1.92, scale1: radius * (isB ? 2.08 : 2.02),
    rotation: phase * (isB ? -0.65 : 0.4),
    life, orient: StampOrient.Deck, erodeStart: 0.48, inkWidth: isB ? 0.075 : 0.068,
  });
  const rimCount = vfx.isLow ? 2 : isB ? 4 : 3;
  for (let i = 0; i < rimCount; i++) {
    const a = phase * (isB ? 1.4 : 1.0) + (i / rimCount) * Math.PI * 2;
    const rx = x + Math.cos(a) * radius * 0.88;
    const rz = z + Math.sin(a) * radius * 0.88;
    vfx.stamps.spawn({
      kind: StampKind.FlameLick,
      palette: 'pyro',
      x: rx, y: 0.36, z: rz,
      vy: isB ? 0.95 : 0.72,
      scale0: 0.52, scale1: isB ? 0.92 : 0.82,
      life: 0.26, erodeStart: 0.35, inkWidth: 0.068, hdr: isB ? 1.2 : 1.12,
    });
    vfx.particles.spawn({
      kind: ParticleKind.Ember,
      palette: 'pyro',
      x: rx, y: 0.28, z: rz,
      vx: Math.cos(a + 1.2) * 0.6, vy: 1.85, vz: Math.sin(a + 1.2) * 0.6,
      size: 0.078, life: 0.32, drag: 1.4, hdr: 1.15,
    });
  }
  if (orbiting || isB) {
    vfx.ribbons.arcSlash(x, 0.52, z, radius * 0.92, phase * 2.6, Math.PI * 0.75, 'pyro', 0.26, 0.24, 8, 1.24, RibbonOrient.DeckAligned);
    if (!vfx.isLow) {
      vfx.ribbons.arcSlash(x, 0.66, z, radius * 0.72, phase * 2.6 + Math.PI, Math.PI * 0.65, 'pyro', 0.20, 0.22, 8, 1.2, RibbonOrient.DeckAligned);
    }
  }
}

/** Firestorm Whirl (twister legend): swirling solar ribbon vortex + rising FlameLicks + orbiting Embers. */
export function drawPyroTwister(vfx: VfxEngine, x: number, z: number, radius = 2.0, phase = 0, hdr = 1.25): void {
  vfx.stamps.spawn({
    kind: StampKind.TacticalZone,
    palette: 'pyro',
    x, y: DECK_Y_ZONE, z,
    scale0: radius * 1.85, scale1: radius * 2.02,
    rotation: phase * 2.2,
    life: 0.24, orient: StampOrient.Deck, erodeStart: 0.45, inkWidth: 0.072, hdr,
  });
  const rings = vfx.isLow ? 2 : 3;
  for (let i = 0; i < rings; i++) {
    const h = 0.42 + i * 0.48;
    const rad = radius * (0.48 + i * 0.22);
    vfx.ribbons.arcSlash(x, h, z, rad, phase * (3.6 - i * 0.5) + i * 2.1, Math.PI * 1.05, 'pyro', 0.26 - i * 0.04, 0.22, 8, Math.min(1.4, hdr), RibbonOrient.DeckAligned);
  }
  const licks = vfx.isLow ? 1 : 3;
  for (let i = 0; i < licks; i++) {
    const a = phase * 3.1 + (i / licks) * Math.PI * 2;
    vfx.stamps.spawn({
      kind: StampKind.FlameLick,
      palette: 'pyro',
      x: x + Math.cos(a) * radius * 0.45, y: 0.58 + i * 0.16, z: z + Math.sin(a) * radius * 0.45,
      vx: -Math.sin(a) * 2.2, vy: 1.8, vz: Math.cos(a) * 2.2,
      scale0: 0.65, scale1: 1.12, life: 0.22, erodeStart: 0.34, hdr: 1.24,
    });
  }
  const embers = vfx.isLow ? 2 : 5;
  for (let i = 0; i < embers; i++) {
    const a = phase * 4.2 + (i / embers) * Math.PI * 2;
    vfx.particles.spawn({
      kind: ParticleKind.Ember,
      palette: 'pyro',
      x: x + Math.cos(a) * radius * 0.65, y: 0.32 + hash1(pyroSeed++) * 0.9, z: z + Math.sin(a) * radius * 0.65,
      vx: -Math.sin(a) * 3.2, vy: 2.6, vz: Math.cos(a) * 3.2,
      size: 0.088, life: 0.26, hdr: 1.26,
    });
  }
}

/** Second Sun (sun legend): suspended blazing solar ion_orb + concentric corona halos. */
export function drawPyroSun(vfx: VfxEngine, x: number, z: number, radius = 2.6, phase = 0, hdr = 1.38): void {
  vfx.meshes.spawn({
    kind: 'ion_orb',
    palette: 'pyro',
    x, y: 1.55 + Math.sin(phase * 3.2) * 0.12, z,
    scale0: Math.max(0.75, radius * 0.42), scale1: Math.max(0.82, radius * 0.46),
    spinY: 3.2, spinX: 1.1,
    life: 0.24, dissolveStart: 0.88, hdr: Math.min(1.42, hdr), emissive: 0.92,
  });
  vfx.stamps.spawn({
    kind: StampKind.ImpactStar,
    palette: 'pyro',
    x, y: 1.55, z,
    scale0: radius * 0.95, scale1: radius * 1.18,
    rotation: phase * 1.4, life: 0.20, erodeStart: 0.35, inkWidth: 0.068, hdr: Math.min(1.45, hdr),
  });
  vfx.stamps.spawn({
    kind: StampKind.TacticalZone,
    palette: 'pyro',
    x, y: DECK_Y_ZONE, z,
    scale0: radius * 1.85, scale1: radius * 1.98,
    rotation: phase * 0.7, life: 0.24, orient: StampOrient.Deck, erodeStart: 0.5, inkWidth: 0.068,
  });
  vfx.ribbons.arcSlash(x, 1.45, z, radius * 0.62, phase * 2.4, Math.PI * 1.1, 'pyro', 0.28, 0.24, 10, Math.min(1.38, hdr), RibbonOrient.DeckAligned);
  if (!vfx.isLow) {
    vfx.ribbons.arcSlash(x, 1.05, z, radius * 0.84, -phase * 1.9, Math.PI * 0.85, 'pyro', 0.22, 0.22, 8, 1.24, RibbonOrient.DeckAligned);
  }
  emitCastPulse(x, z, radius * 2.1, VFX_PALETTE.pyro.lightHex, 0.65 * vfx.currentFlashScale, 0.22, vfx.isLow);
}

/** Red Giant Meteor (meteor legend): anticipation reticle -> blazing impact star + 3D flame_spike crown + fissures. */
export function drawPyroMeteor(vfx: VfxEngine, x: number, z: number, radius = 2.8, durationMs = 0, hdr = 1.35): void {
  if (durationMs > 90) {
    const k = Math.max(0.25, Math.min(1, durationMs / 650));
    vfx.stamps.spawn({
      kind: StampKind.ReticleMarker,
      palette: 'pyro',
      x, y: DECK_Y_ZONE, z,
      scale0: radius * 1.85, scale1: radius * 1.75,
      rotation: (1 - k) * 0.8, life: 0.20, orient: StampOrient.Deck, erodeStart: 0.65, inkWidth: 0.072, hdr,
    });
    vfx.stamps.spawn({
      kind: StampKind.ShockRing,
      palette: 'pyro',
      x, y: DECK_Y_BURST, z,
      scale0: radius * (0.45 + k * 1.45), scale1: radius * Math.max(0.32, k * 1.2),
      life: 0.18, orient: StampOrient.Deck, erodeStart: 0.5, inkWidth: 0.068, hdr: 1.25,
    });
    // Descending solar core streak
    vfx.ribbons.tracer(x - 1.2, 4.8 * k + 0.6, z - 0.8, x, 2.2 * k + 0.2, z, 'pyro', 0.42, 0.14, 1.38);
    return;
  }
  drawPyroCrown(vfx, x, z, radius, 5.7);
  vfx.stamps.spawn({
    kind: StampKind.ScorchCrack,
    palette: 'smoke',
    x, y: DECK_Y_DECAL, z,
    scale0: radius * 0.9, scale1: radius * 1.72,
    life: 0.72, orient: StampOrient.Deck, erodeStart: 0.52, inkWidth: 0.056, hdr: 0.96,
  });
}

/** Phoenix Rebirth (phoenix legend): twin sweeping solar wings via bezierWhip + blazing ImpactStar + golden Embers. */
export function drawPyroPhoenix(vfx: VfxEngine, x: number, z: number, radius = 3.0, phase = 0, hdr = 1.38): void {
  const s = hash1(pyroSeed++ + phase);
  vfx.stamps.spawn({
    kind: StampKind.ImpactStar,
    palette: 'pyro',
    x, y: 0.88, z,
    scale0: radius * 0.58, scale1: radius * 1.35, overshoot: 1.38,
    rotation: s * Math.PI, life: 0.22, erodeStart: 0.26, inkWidth: 0.075, hdr: Math.min(1.45, hdr),
  });
  // Twin sweeping solar wings
  for (const side of [-1, 1]) {
    vfx.ribbons.bezierWhip(
      x, 0.85, z,
      x + side * radius * 0.68, 2.15, z - radius * 0.35,
      x + side * radius * 1.28, 1.05, z + radius * 0.42,
      'pyro',
      0.56, 0.12, 0.38, 10, Math.min(1.42, hdr), RibbonOrient.CameraFacing, 0, 0.26, 0.24,
    );
    vfx.ribbons.bezierWhip(
      x, 0.75, z,
      x + side * radius * 0.52, 1.45, z + radius * 0.48,
      x + side * radius * 1.05, 0.58, z + radius * 0.88,
      'pyro',
      0.38, 0.08, 0.34, 8, 1.28, RibbonOrient.CameraFacing, 0.03, 0.24, 0.22,
    );
  }
  const spikes = vfx.isLow ? 2 : 5;
  for (let i = 0; i < spikes; i++) {
    const a = (i / spikes) * Math.PI * 2 + s;
    vfx.stamps.spawn({
      kind: StampKind.FlameLick,
      palette: 'pyro',
      x: x + Math.cos(a) * radius * 0.55, y: 0.55, z: z + Math.sin(a) * radius * 0.55,
      vy: 1.8, scale0: 0.85, scale1: 1.45, life: 0.30, erodeStart: 0.32, hdr: 1.28,
    });
  }
  const embers = vfx.isLow ? 4 : 10;
  for (let i = 0; i < embers; i++) {
    const a = (i / embers) * Math.PI * 2;
    vfx.particles.spawn({
      kind: i % 2 === 0 ? ParticleKind.StarGlint : ParticleKind.Ember,
      palette: 'pyro',
      x, y: 0.72, z,
      vx: Math.cos(a) * 4.5, vy: 2.8 + hash1(pyroSeed++) * 2.2, vz: Math.sin(a) * 4.5,
      size: i % 2 === 0 ? 0.22 : 0.11, life: 0.38, drag: 1.4, hdr: 1.35,
    });
  }
  emitCastPulse(x, z, radius * 2.4, VFX_PALETTE.pyro.lightHex, 0.9 * vfx.currentFlashScale, 0.32, vfx.isLow);
}

/** Pyro + Cryo Steam Fusion: crisp comic SmokePuff + contrasting FlameLick + FrostHex edge! */
export function drawPyroSteam(vfx: VfxEngine, x: number, z: number, radius = 2.0, phase = 0): void {
  vfx.stamps.spawn({
    kind: StampKind.FrostHex,
    palette: 'cryo',
    x, y: DECK_Y_ZONE, z,
    scale0: radius * 1.15, scale1: radius * 1.38,
    rotation: phase * 0.4, life: 0.26, orient: StampOrient.Deck, erodeStart: 0.48, inkWidth: 0.068,
  });
  const puffs = vfx.isLow ? 2 : 4;
  for (let i = 0; i < puffs; i++) {
    const a = phase * 0.9 + (i / puffs) * Math.PI * 2;
    vfx.stamps.spawn({
      kind: StampKind.SmokePuff,
      palette: 'smoke',
      x: x + Math.cos(a) * radius * 0.42, y: 0.56 + (i % 2) * 0.22, z: z + Math.sin(a) * radius * 0.42,
      vx: Math.cos(a) * 0.65, vy: 1.15, vz: Math.sin(a) * 0.65,
      scale0: radius * 0.55, scale1: radius * 0.95,
      life: 0.28, erodeStart: 0.34, inkWidth: 0.056, hdr: 1.0,
    });
  }
  vfx.stamps.spawn({
    kind: StampKind.FlameLick,
    palette: 'pyro',
    x: x + Math.cos(phase * 2.2) * radius * 0.38, y: 0.52, z: z + Math.sin(phase * 2.2) * radius * 0.38,
    vy: 1.0, scale0: 0.58, scale1: 0.92, life: 0.22, erodeStart: 0.36, hdr: 1.2,
  });
}
