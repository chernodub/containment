import type { GameEffect } from '../../DepthGame';
import { UNIT } from '../abilities/types';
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

const TAU = Math.PI * 2;

// Exposed gold inside a cooler crust. Keep solid fragments out of the
// hostile red range, even as the last embers drop out of the light.
const SLAG = {
  midRgb: VFX_PALETTE.ballistic.shadow, coreRgb: VFX_PALETTE.pyro.mid, emissive: 0.19,
} as const;

function fireSpray(
  vfx: VfxEngine, x: number, z: number, radius: number, angle: number, arc: number,
  count: number, speed: number, delay = 0,
): void {
  for (let i = 0; i < count; i++) {
    const s = hash1(pyroSeed++), h = hash1(pyroSeed++);
    const a = angle + ((i + s) / count - 0.5) * arc;
    const dx = Math.cos(a), dz = Math.sin(a);
    const v = speed * (0.44 + 0.56 * h);
    const fast = i % 4 === 0;
    vfx.particles.spawn({
      kind: fast ? ParticleKind.Spark : ParticleKind.Ember, palette: 'pyro',
      x: x + dx * radius, y: 0.27 + s * 0.42, z: z + dz * radius,
      vx: dx * v, vz: dz * v, vy: 0.71 + s * 2.45,
      size: 0.061 + h * 0.042, stretch: fast ? 3.8 : 1.21 + s * 0.66,
      life: 0.31 + h * 0.31, delay: delay + s * 0.09, gravity: 3.7, drag: 3.7, hdr: 1.09,
    });
  }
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
  const hdr = Math.min(1.16, esc?.hdr ?? 1.12);
  const r = radius * sc;
  vfx.stamps.spawn({
    kind: StampKind.ImpactStar,
    palette: 'pyro',
    x, y: heavy ? 0.56 : 0.42, z,
    scale0: r * (heavy ? 0.46 : 0.30), scale1: r * (heavy ? 1.05 : 0.62),
    rotation: s * Math.PI, life: heavy ? 0.18 : 0.11, overshoot: 1.06,
    erodeStart: 0.28, inkWidth: 0.015, hdr,
  });
  if (heavy) {
    vfx.stamps.spawn({
      kind: StampKind.BurningFuel, palette: 'pyro', orient: StampOrient.Deck,
      x, y: DECK_Y_DECAL, z, scale0: r * 0.64, scale1: r * 1.35, rotation: s * TAU,
      life: 0.54 * (esc?.linger ?? 1), erodeStart: 0.33, hdr: 0.87,
    });
  }
  // A staggered skirt of sparks peels away from the rising fuel.
  const baseLicks = heavy ? 3 : 2 + (s > 0.45 ? 1 : 0);
  const licks = vfx.isLow ? 1 : Math.min(5, Math.max(1, Math.round(baseLicks * (esc?.density ?? 1))));
  for (let i = 0; i < licks; i++) {
    const j0 = hash1(pyroSeed++), j1 = hash1(pyroSeed++), j2 = hash1(pyroSeed++);
    const a = angle + (i / licks) * Math.PI * 2 + (j0 - 0.5) * 1.1 + s * 0.9;
    const off = r * (0.14 + j1 * 0.24);
    const wispScale = (0.41 + j2 * 0.34) * Math.min(r, 3.45);
    vfx.stamps.spawn({
      kind: StampKind.FlameLick,
      palette: 'pyro',
      x: x + Math.cos(a) * off, y: 0.28 + j1 * 0.12, z: z + Math.sin(a) * off,
      vx: Math.cos(a) * (0.35 + j0 * 0.45), vy: 0.55 + j2 * 0.55, vz: Math.sin(a) * (0.35 + j0 * 0.45),
      scale0: wispScale * 0.51, scale1: wispScale, aspect: 0.85,
      rotation: (j0 - 0.5) * 1.05,
      life: (0.29 + j1 * 0.14) * (esc?.linger ?? 1), overshoot: 1.06, erodeStart: 0.32,
      delay: i * 0.025 + j0 * 0.018,
      seed: j2,
      hdr: Math.min(1.14, hdr),
    });
  }
  const count = vfx.isLow ? 3 : Math.max(3, Math.round((heavy ? 12 : 6) * (esc?.density ?? 1)));
  fireSpray(vfx, x, z, r * 0.14, angle, TAU, count, 3.2 + r * 1.48);
  if (heavy && r > 2.0 && !vfx.isLow) {
    // Shed a few hot spits instead of painting a full aura beneath each
    // individual enemy when several burns detonate simultaneously.
    for (let i = 0; i < 3; i++) {
      const a = angle + (i + s) * TAU / 3;
      const dx = Math.cos(a), dz = Math.sin(a);
      vfx.stamps.spawn({
        kind: StampKind.FlameLick, palette: 'pyro',
        x: x + dx * r * 0.37, y: 0.55, z: z + dz * r * 0.37,
        vx: dx * 3.74, vy: 1.4 + s * 1.54, vz: dz * 3.74,
        scale0: 0.48, scale1: 0.95, aspect: 0.64, rotation: -dx,
        delay: 0.042 * i, life: 0.34 + 0.093 * s, erodeStart: 0.3, hdr: 1.05,
      });
    }
  }
}

function flashfireFront(
  vfx: VfxEngine, x: number, z: number, angle: number, range: number, arcRadians: number, life: number,
): number {
  const coverRow = vfx.casterVisibility.burst(x, z, range, vfx.elapsedTime);
  const scale = range * 1.09;
  vfx.stamps.spawn({
    kind: StampKind.Flashfire, palette: 'pyro', orient: StampOrient.Deck, coverRow,
    x: x + Math.cos(angle) * range * 0.52, y: 0.33, z: z + Math.sin(angle) * range * 0.52,
    scale0: scale, scale1: scale, aspect: 2.24 * Math.sin(arcRadians * 0.5) / 1.09,
    rotation: -angle - Math.PI / 2, life, erodeStart: 0.47, hdr: 1.06,
  });
  return coverRow;
}

/** A continuous bow of flame rolls over the deck. Smaller tongues take
 * flight above the hot edge as the pressure front breaks apart. */
export function drawPyroCone(vfx: VfxEngine, x: number, z: number, angle: number, range: number, arcRadians: number): void {
  const half = arcRadians * 0.5;
  const fx = Math.cos(angle), fz = Math.sin(angle);
  const reach = range * 0.5;
  const coverRow = flashfireFront(vfx, x, z, angle, range, arcRadians, 0.46);
  const jets = vfx.isLow ? 3 : 7;
  for (let i = 0; i < jets; i++) {
    const f = i / (jets - 1) * 2 - 1;
    const s = hash1(pyroSeed++);
    const a = angle + f * half * 0.86;
    const dx = Math.cos(a), dz = Math.sin(a);
    const size = range * (0.13 + 0.16 * s);
    const d = range * (0.56 + s * 0.11);
    const speed = range * 1.17;
    vfx.stamps.spawn({
      kind: StampKind.FlameLick, palette: 'pyro', orient: StampOrient.Upright, coverRow,
      x: x + dx * d, y: size * 0.35, z: z + dz * d, vx: dx * speed, vz: dz * speed, vy: 1.61,
      rotation: -dx * 0.82 + 0.31 * (s - 0.5), spin: 0.77 - 1.81 * s, aspect: 0.84,
      scale0: size * 0.43, scale1: size, life: 0.27 + s * 0.11, erodeStart: 0.33,
      delay: 0.062 + s * 0.071, hdr: 1.07,
    });
    if (i !== 0 && i !== jets - 1 && (vfx.isLow || i !== 3)) continue;
    const edge = angle + f * half;
    const len = range * (0.88 + s * 0.10);
    if (!vfx.casterVisibility.contains(coverRow, x + Math.cos(edge) * len, z + Math.sin(edge) * len)) continue;
    vfx.ribbons.bezierWhip(
      x + dx * range * 0.21, 0.65, z + dz * range * 0.21,
      x + dx * reach + dz * reach * 0.16, 1.21, z + dz * reach - dx * reach * 0.16,
      x + Math.cos(edge) * len, 0.38, z + Math.sin(edge) * len,
      'pyro', 0.097, 0.034, 0.28, vfx.isLow ? 6 : 12, 1.11, RibbonOrient.CameraFacing, s * 0.04, 0.52, 0.12,
    );
  }
  fireSpray(vfx, x, z, range * 0.21, angle, arcRadians, vfx.isLow ? 9 : 26, range * 3.4);
  emitCastPulse(x + fx * reach, z + fz * reach, range * 0.7, VFX_PALETTE.pyro.lightHex, 0.30 * vfx.currentFlashScale, 0.26, vfx.isLow);
}

/** Meltdown vents a spiral of overpressure. The Core detonation throws
 * incandescent slag through the expanding front as the fuse gives way. */
export function drawPyroCrown(vfx: VfxEngine, x: number, z: number, radius = 3.2, seedOffset = 0, core = false): void {
  const seed = hash1(pyroSeed++ + seedOffset);
  const coverRow = vfx.casterVisibility.burst(x, z, radius, vfx.elapsedTime);
  const angle = seed * TAU;
  vfx.stamps.spawn({
    kind: StampKind.SolarFlare, palette: 'pyro', orient: StampOrient.Deck, coverRow,
    x, y: DECK_Y_BURST, z, scale0: radius * 0.20, scale1: radius * 2.24, rotation: angle,
    spin: 2.7, life: core ? 0.66 : 0.48, erodeStart: 0.41, hdr: 1.14,
  });
  const jets = vfx.isLow ? 5 : core ? 13 : 9;
  for (let i = 0; i < jets; i++) {
    const s = hash1(pyroSeed++);
    const a = angle + (i + s * 0.42) / jets * TAU;
    const dx = Math.cos(a), dz = Math.sin(a);
    const d = radius * (0.31 + s * 0.26);
    const height = Math.min(3.2, radius * 0.58) * (0.64 + s * 0.55);
    const release = i * (core ? 0.008 : 0.013);
    vfx.stamps.spawn({
      kind: StampKind.FlameLick, palette: 'pyro', orient: StampOrient.Upright, coverRow,
      x: x + dx * d, y: height * 0.24, z: z + dz * d, scale0: height * 0.46, scale1: height,
      rotation: -dx * 0.74, spin: -0.5 * dz, vx: (dx * 0.64 + dz * 0.24) * radius,
      vy: 1.2 + s * 1.3, vz: (dz * 0.64 - dx * 0.24) * radius,
      delay: release, life: 0.43 + 0.14 * s, erodeStart: 0.27, hdr: 1.10,
    });
    if (core && i % 2 === 0 && vfx.casterVisibility.contains(coverRow, x + dx*d, z + dz*d)) {
      vfx.meshes.spawn({
        kind: 'rock_chunk', palette: 'pyro', x: x + dx * d, y: 0.35, z: z + dz * d,
        vx: dx * 6.8, vy: 4.2 + 2.4 * s, vz: dz * 6.8, gravity: 19, drag: 1.36,
        scale0: 0.54 + 0.33 * s, scale1: 0.48, spinX: 6.1, spinZ: s * 10 - 5,
        ...SLAG, life: 0.72, delay: release, dissolveStart: 0.61, hdr: 1.02,
      });
    }
  }
  fireSpray(vfx, x, z, radius * 0.24, angle, TAU, vfx.isLow ? 11 : core ? 44 : 26, radius * 3.25);
}

/** A hot speck travels the same parabola as the relay, shedding sparks on
 * arrival. The compact hit sits on the recipient even across a short link. */
export function drawPyroRelay(vfx: VfxEngine, x0: number, z0: number, x1: number, z1: number): void {
  const dx = x1 - x0, dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  const lift = Math.min(1.40, len * 0.3);
  const bend = 0.10 * Math.sin(pyroSeed++ * 7.7);
  const mx = x0 + dx * 0.5 - dz * bend, mz = z0 + dz * 0.5 + dx * bend;
  vfx.ribbons.bezierWhip(x0, 0.66, z0, mx, 0.67 + lift, mz, x1, 0.58, z1,
    'pyro', 0.16, 0.048, 0.30, vfx.isLow ? 6 : 12, 1.12, RibbonOrient.CameraFacing, 0, 0.37, 0.12);
  if (!vfx.isLow) {
    for (let i = 1; i < 6; i++) {
      const t = i / 6, k = 2 * t * (1 - t);
      vfx.particles.spawn({
        kind: ParticleKind.Ember, palette: 'pyro', x: x0 + dx * t - dz * bend * k,
        y: 0.66 + lift * k, z: z0 + dz * t + dx * bend * k,
        vx: dx * 0.26, vy: 0.73, vz: dz * 0.26, size: 0.08, stretch: 1.45,
        life: 0.27, delay: t * 0.11, hdr: 1.09,
      });
    }
  }
  vfx.stamps.spawn({
    kind: StampKind.FlameLick, palette: 'pyro', x: x1, y: 0.52, z: z1, vy: 0.9,
    scale0: 0.48, scale1: 1.18, rotation: -0.19, delay: 0.072, life: 0.32, hdr: 1.10,
  });
}

export function drawPyroBoon(
  vfx: VfxEngine, e: GameEffect, x: number, z: number, r: number, esc: EscalationProfile,
): void {
  const id = e.meta?.id ?? e.protocol;
  const angle = e.angle ?? 0;
  if (e.targetX !== undefined && e.targetY !== undefined) {
    const tx = e.targetX / UNIT, tz = e.targetY / UNIT;
    if (id === 'combustion' && e.meta?.form === 'b') {
      // Distant Spark stores the firing marine in the target fields.
      vfx.ribbons.tracer(tx, 0.76, tz, x, 0.65, z, 'pyro', 0.11, 0.23, 1.10);
      drawPyroBurst(vfx, x, z, r, angle, true, esc);
    } else {
      drawPyroRelay(vfx, x, z, tx, tz);
      if (id === 'scavenger' && e.meta?.form === 'b') {
        fireSpray(vfx, tx, tz, 0.18, Math.atan2(tz - z, tx - x), 1.56, vfx.isLow ? 2 : 5, 3.73, 0.073);
      }
    }
    return;
  }
  if (id === 'scavenger') {
    // Slow Burn can flare internally with no other targets in range.
    drawPyroBurst(vfx, x, z, Math.min(1.63, r), angle, false, esc);
    return;
  }
  if (e.boon === 'burn' && (id === 'incendiary' || id === 'firestorm')) {
    // Pool ticks can hit multiple times a second. Let their standing flames
    // persist, with only a puff of travelling embers on each tick.
    fireSpray(vfx, x, z, 0.21, vfx.motionTime, TAU, vfx.isLow ? 1 : e.radius ? 5 : 2, 1.51);
    return;
  }
  if (e.boon === 'combustion') {
    if (id === 'flash-vent' && e.radius) {
      flashfireFront(vfx, x, z, angle, r, 0.50, 0.38);
      fireSpray(vfx, x, z, 0.17, angle, 0.50, vfx.isLow ? 5 : 13, r * 4.1);
      return;
    }
    if (id === 'firestorm') {
      // A pillar punctures the deck once. Its cinder site outlives the
      // ejected slag, while Fire Whirls stay aloft and pursue their prey.
      drawPyroZoneRim(vfx, x, z, r, 0.48, false, vfx.motionTime);
      const vents = vfx.isLow ? 2 : 5;
      for (let i = 0; i < vents; i++) {
        const s = hash1(pyroSeed++);
        const a = i * 2.4 + s;
        const dx = Math.cos(a), dz = Math.sin(a);
        const d = i === 0 ? 0 : r * (0.18 + s * 0.23);
        const height = r * (i === 0 ? 1.63 : 0.56 + s * 0.58);
        vfx.stamps.spawn({
          kind: StampKind.FlameLick, palette: 'pyro', orient: StampOrient.Upright,
          x: x + dx * d, y: 0.35 + height * 0.21, z: z + dz * d, vy: 2.7 + 1.78 * s,
          vx: -dx * d, vz: -dz * d, rotation: 0.18 * dx, spin: -0.61 * dx,
          scale0: height * 0.29, scale1: height, aspect: i === 0 ? 0.68 : 0.47,
          delay: 0.026 * i, life: 0.56 + s * 0.15, erodeStart: 0.29, hdr: 1.06,
        });
        if (vfx.isLow && i > 0) continue;
        vfx.meshes.spawn({
          kind: 'rock_chunk', palette: 'pyro', x: x + dx * d, y: 0.26, z: z + dz * d,
          vx: dx * 3.35, vy: 4.18 + s * 2.6, vz: dz * 3.35, gravity: 17, drag: 1.06,
          spinX: s * 13.6 - 6, spinZ: 5.85, scale0: 0.42 + 0.18 * s, delay: s * 0.09,
          ...SLAG, life: 0.63 + 0.17 * s, dissolveStart: 0.54, hdr: 1.05,
        });
      }
      emitCastPulse(x, z, r * 1.7, VFX_PALETTE.pyro.lightHex, 0.29 * vfx.currentFlashScale, 0.37, vfx.isLow);
      fireSpray(vfx, x, z, 0.26 * r, angle, TAU, vfx.isLow ? 7 : 20, 7.8);
      return;
    }
    if (id === 'volatile-remains' && e.meta?.form === 'b') {
      drawPyroZoneRim(vfx, x, z, r, 0.39, false, vfx.motionTime);
      fireSpray(vfx, x, z, 0.15 * r, angle, TAU, vfx.isLow ? 7 : 18, r * 2.67);
      return;
    }
    if (id === 'backdraft') fireSpray(vfx, x, z, 0.17 * r, angle, 1.64, vfx.isLow ? 6 : 12, 9.31);
  }
  drawPyroBurst(vfx, x, z, r, angle, e.boon === 'combustion' && id !== 'flash-vent', esc);
}

/** Low spreading liquid splash at the point where a charge breaks. */
export function drawPyroZoneRim(vfx: VfxEngine, x: number, z: number, r: number, life = 0.28, orbiting = false, phase = 0): void {
  const seed = hash1(pyroSeed++ + phase);
  const coverRow = vfx.casterVisibility.burst(x, z, r, vfx.elapsedTime);
  vfx.stamps.spawn({
    kind: orbiting ? StampKind.SolarFlare : StampKind.BurningFuel, coverRow,
    palette: 'pyro', x, y: DECK_Y_ZONE, z, orient: StampOrient.Deck,
    scale0: r * 0.45, scale1: r * 2.18, rotation: seed * TAU, life, erodeStart: 0.38, hdr: 1.02,
  });
  const count = vfx.isLow ? 3 : 7;
  for (let i = 0; i < count; i++) {
    const s = hash1(pyroSeed++);
    const a = seed * TAU + (i + s * 0.64) / count * TAU;
    const dx = Math.cos(a), dz = Math.sin(a), d = r * (0.36 + s * 0.28);
    vfx.stamps.spawn({
      kind: StampKind.FlameLick, palette: 'pyro', orient: StampOrient.Upright, coverRow,
      x: x + dx * d, y: 0.34, z: z + dz * d, vx: dx * r, vy: 1.45, vz: dz * r,
      scale0: 0.54, scale1: Math.min(1.87, r * (0.37 + 0.22 * s)), rotation: -dx * 0.67, aspect: 0.78,
      delay: 0.04 + s * 0.095, life: life + 0.08, erodeStart: 0.4, hdr: 1.07,
    });
  }
}

/** The funnel shares its live anchor with the rolling deck contact.
 * Each hunter gets a persistent, independent phase through its stamp key. */
export function upsertPyroTwister(vfx: VfxEngine, key: string, x: number, z: number, r: number, phase: number): void {
  vfx.upsertPersistentStamp(`${key}:foot`, {
    kind: StampKind.SolarFlare, palette: 'pyro', orient: StampOrient.Deck, follow: true,
    x, y: DECK_Y_ZONE, z, scale: r * 1.93, rotation: phase * 0.63,
    hdr: 0.77, fadeInSec: 0.13, fadeOutSec: 0.22,
  });
  const scale = r * (1.37 + 0.065 * Math.sin(phase * 3.14));
  vfx.upsertPersistentStamp(key, {
    kind: StampKind.FireWhirl, palette: 'pyro', orient: StampOrient.Billboard, follow: true,
    x, y: scale * 0.36, z, scale, aspect: 1.02, hdr: 1.02, fadeInSec: 0.18, fadeOutSec: 0.24,
  });
}

export function drawPyroTwister(vfx: VfxEngine, x: number, z: number, radius: number, phase: number): void {
  drawPyroZoneRim(vfx, x, z, radius, 0.46, true, phase);
  vfx.stamps.spawn({
    kind: StampKind.FireWhirl, palette: 'pyro', x, y: 0.74, z, orient: StampOrient.Billboard,
    scale0: radius * 0.58, scale1: radius * 1.61, vy: 4.02, life: 0.59, erodeStart: 0.41, hdr: 1.06,
  });
}

/** The open-air sun has its own moving photosphere. Its deck reflection
 * stays beneath its shadow as the hunter changes prey. */
export function upsertPyroSun(vfx: VfxEngine, key: string, x: number, z: number, r: number, phase: number): void {
  const y = 1.56 + Math.sin(phase * 2.12) * 0.14;
  vfx.upsertPersistentStamp(`${key}:reflex`, {
    kind: StampKind.BurningFuel, palette: 'pyro', orient: StampOrient.Deck, follow: true,
    x, y: DECK_Y_ZONE, z, scale: r * 1.55, hdr: 0.68, fadeInSec: 0.16, fadeOutSec: 0.23,
  });
  vfx.upsertPersistentStamp(key, {
    kind: StampKind.SolarOrb, palette: 'pyro', orient: StampOrient.Billboard, follow: true,
    x, y, z, scale: r * 1.22, hdr: 1.08, fadeInSec: 0.13, fadeOutSec: 0.19,
  });
}

export function drawPyroSun(vfx: VfxEngine, x: number, z: number, radius: number, phase: number): void {
  vfx.stamps.spawn({
    kind: StampKind.SolarOrb, palette: 'pyro', x, y: 1.51, z, vy: 0.36,
    scale0: radius * 0.33, scale1: radius * 0.97, life: 0.48, erodeStart: 0.43, hdr: 1.07,
  });
  vfx.stamps.spawn({
    kind: StampKind.SolarFlare, palette: 'pyro', x, y: 1.42, z, rotation: phase, spin: 1.53,
    scale0: radius * 0.53, scale1: radius * 1.84, life: 0.49, erodeStart: 0.45, hdr: 1.09,
  });
  fireSpray(vfx, x, z, radius * 0.25, phase, TAU, vfx.isLow ? 4 : 12, 4.8);
}

/** The falling body lands on the subsequent fire receipt. Daybreak sends
 * three at once with different flight times, so each owns a compact trail. */
export function drawPyroMeteor(vfx: VfxEngine, x: number, z: number, radius: number, durationMs: number): void {
  if (durationMs <= 0) {
    drawPyroSignature(vfx, x, z, radius, vfx.motionTime, 'red-giant');
    return;
  }
  const life = Math.max(0.10, durationMs * 0.001);
  const s = hash1(pyroSeed++);
  vfx.stamps.spawn({
    kind: StampKind.SolarFlare, palette: 'pyro', orient: StampOrient.Deck,
    x, y: DECK_Y_BURST, z, rotation: s * TAU, spin: 1.58,
    scale0: radius * 2.26, scale1: radius * 1.06, life, erodeStart: 0.74, hdr: 0.94,
  });
  if (vfx.isReducedMotion) return;
  const dx = (s - 0.67) * 2.6, dz = -1.0 - s * 0.46;
  const start = 2.55 + 4.25 * life;
  const vx = -dx / life, vy = (0.32 - start) / life, vz = -dz / life;
  vfx.meshes.spawn({
    kind: 'rock_chunk', palette: 'pyro', x: x + dx, y: start, z: z + dz,
    vx, vy, vz, scale0: 0.46, scale1: 0.81, spinX: 6.6, spinZ: s * 8.6,
    life, dissolveStart: 0.96, hdr: 1.07, emissive: 0.85,
  });
  vfx.stamps.spawn({
    kind: StampKind.FlameLick, palette: 'pyro', x: x + dx, y: start + 0.43, z: z + dz,
    vx, vy, vz, rotation: -Math.atan2(dx, start), aspect: 0.58,
    scale0: 1.15, scale1: 2.23, life, erodeStart: 0.87, hdr: 1.11,
  });
  if (vfx.isLow) return;
  for (let i = 0; i < 10; i++) {
    const t = (i + 0.5) * 0.10;
    const j = hash1(pyroSeed++);
    vfx.particles.spawn({
      kind: ParticleKind.Ember, palette: 'pyro',
      x: x + dx * (1 - t), y: start + vy * life * t, z: z + dz * (1 - t),
      vx: j * 2.8 - 1.4, vy: -2.1, vz: j, size: 0.06 + j * 0.07, stretch: 2.3,
      delay: life * t, life: 0.17 + s * 0.12, gravity: 3.2, drag: 1.81, hdr: 1.11,
    });
  }
}

/** Weapon priming is a lit fuse above a target, distinct from a deck mine. */
export function drawPyroFuse(
  vfx: VfxEngine, x: number, z: number, r: number, durationMs: number, id?: string,
): void {
  const life = Math.max(0.14, durationMs * 0.001);
  const s = hash1(pyroSeed++);
  const radius = Math.max(0.53, Math.min(1.13, r * 0.57));
  vfx.stamps.spawn({
    kind: StampKind.SolarOrb, palette: 'pyro', x, y: 0.78, z,
    scale0: 0.42, scale1: radius * 0.62 + 0.36, life, erodeStart: 0.79, hdr: 1.04,
  });
  const forks = vfx.isLow ? 1 : id === 'weapon-flare' ? 2 : 3;
  for (let i = 0; i < forks; i++) {
    const a = i / forks * TAU + s;
    const dx = Math.cos(a) * radius, dz = Math.sin(a) * radius;
    const pal = id === 'arc-pyro' && i === 0 ? 'arc' : 'pyro';
    vfx.ribbons.bezierWhip(
      x + dx, 1.1 + s * 0.31, z + dz,
      x + (dx + dz) * 0.64, 0.98, z + (dz - dx) * 0.64,
      x, 0.68, z, pal, 0.036, 0.108, life, vfx.isLow ? 5 : 8, 1.10,
      RibbonOrient.CameraFacing, 0, 0.71, 0.17,
    );
  }
  vfx.stamps.spawn({
    kind: StampKind.FlameLick, palette: 'pyro', x, y: 0.84, z,
    scale0: 0.35, scale1: 1.02, aspect: 0.74, rotation: s - 0.5,
    life, erodeStart: 0.74, hdr: 1.06,
  });
  fireSpray(vfx, x, z, 0.1, s * TAU, 2.41, vfx.isLow ? 2 : 5, 1.12, life * 0.4);
}

export function drawPyroSignature(
  vfx: VfxEngine, x: number, z: number, r: number, phase: number, id?: string,
): void {
  switch (id) {
    case 'phoenix':
      drawPyroPhoenix(vfx, x, z, r, phase);
      return;
    case 'second-sun':
      drawPyroSun(vfx, x, z, r, phase);
      return;
    case 'fire-whirl':
      drawPyroTwister(vfx, x, z, r, phase);
      return;
    case 'weapon-daybreak':
    case 'red-giant': {
      // A sharp landing followed by cooling fragments. Staggered showers
      // occupy separate craters even when the next strike is already falling.
      const slag = vfx.isLow ? 1 : id === 'red-giant' ? 5 : 3;
      for (let i = 0; i < slag; i++) {
        const s = hash1(pyroSeed++);
        const a = (i + s * 0.67) / slag * TAU + phase;
        vfx.meshes.spawn({
          kind: 'rock_chunk', palette: 'pyro', x, y: 0.23, z,
          vx: Math.cos(a) * 6.5, vy: 2.7 + s * 2.82, vz: Math.sin(a) * 6.5,
          spinX: s * 17 - 8, spinZ: 5.5, gravity: 17, drag: 1.31, scale0: 0.34 + 0.28 * s,
          life: 0.51 + 0.21 * s, dissolveStart: 0.54, ...SLAG, hdr: 1.07,
        });
      }
      break;
    }
    case 'weapon-flare':
      fireSpray(vfx, x, z, 0.18, phase, TAU, vfx.isLow ? 3 : 7, r * 2.8);
      break;
    case 'arc-pyro':
      vfx.stamps.spawn({
        kind: StampKind.ElectricBurst, palette: 'arc', x, y: 0.65, z,
        scale0: r * 0.4, scale1: r * 0.94, rotation: phase, life: 0.23, hdr: 1.05,
      });
      break;
  }
  drawPyroBurst(vfx, x, z, r, phase, true);
}

/** On return, the wings open beneath the marine. A pair of bright quills
 * fan out from the shoulders before the whole silhouette burns away. */
export function drawPyroPhoenix(vfx: VfxEngine, x: number, z: number, radius: number, phase: number): void {
  vfx.stamps.spawn({
    kind: StampKind.Phoenix, palette: 'pyro', orient: StampOrient.Deck,
    x, y: 0.20, z, vy: 0.54, scale0: radius * 0.58, scale1: radius * 2.27,
    seed: 0.13, life: 0.51, erodeStart: 0.39, hdr: 1.10,
  });
  for (const side of [-1, 1]) {
    const spread = side * radius;
    vfx.ribbons.bezierWhip(
      x + spread * 0.17, 0.42, z - radius * 0.09,
      x + spread * 0.53, 1.26, z - radius * 0.33,
      x + spread * 1.07, 0.72, z - radius * 0.18,
      'pyro', 0.17, 0.039, 0.34, vfx.isLow ? 5 : 10, 1.09, RibbonOrient.CameraFacing, 0.06, 0.39, 0.20,
    );
    fireSpray(vfx, x + spread * 0.26, z, 0.26, (side > 0 ? 0 : Math.PI) + 0.11 * Math.sin(phase),
      1.54, vfx.isLow ? 3 : 8, radius * 2.91, 0.08);
  }
  emitCastPulse(x, z, radius * 1.8, VFX_PALETTE.pyro.lightHex, 0.34 * vfx.currentFlashScale, 0.32, vfx.isLow);
}

/** A small hot vent and pale steam with their own staggered convection.
 * Keep cool smoke translucent so nearby movement remains readable. */
export function upsertPyroSteam(vfx: VfxEngine, key: string, x: number, z: number, radius: number, phase: number): void {
  vfx.upsertPersistentStamp(`${key}:vent`, {
    kind: StampKind.BurningFuel, palette: 'pyro', orient: StampOrient.Deck,
    x, y: DECK_Y_DECAL, z, scale: radius * 1.31, hdr: 0.78, fadeInSec: 0.15, fadeOutSec: 0.35,
  });
  const curls = vfx.isLow ? 2 : 5;
  for (let i = 0; i < curls; i++) {
    const t = i / curls;
    const a = t * TAU + 0.52 * phase;
    const lift = 0.5 + 0.5 * Math.sin(2.4 * phase + i * 4.81);
    const dist = radius * (0.22 + 0.23 * lift);
    vfx.upsertPersistentStamp(`${key}:vapor:${i}`, {
      kind: StampKind.SmokePuff, palette: 'smoke', orient: StampOrient.Billboard,
      x: x + Math.cos(a) * dist, y: 0.46 + 0.78 * lift, z: z + Math.sin(a) * dist,
      scale: radius * (0.58 + 0.35 * lift), rotation: a + lift, inkWidth: 0.01,
      midRgb: VFX_PALETTE.cryo.shadow, coreRgb: VFX_PALETTE.cryo.core,
      hdr: 0.86, fadeInSec: 0.22, fadeOutSec: 0.42,
    });
  }
}

export function drawPyroSteam(
  vfx: VfxEngine, x: number, z: number, radius: number, phase: number, durationMs: number, fusion: boolean,
): void {
  // Thermal Shock first opens a long-lived vent and subsequently issues
  // short steam ticks. Only the dash fusion gets a radial burst of heat.
  const vent = durationMs > 700;
  if (vent || fusion) {
    vfx.stamps.spawn({
      kind: fusion ? StampKind.SolarFlare : StampKind.BurningFuel, palette: 'pyro', orient: StampOrient.Deck,
      x, y: DECK_Y_ZONE, z, rotation: phase, scale0: radius * (fusion ? 0.5 : 0.91),
      scale1: radius * (fusion ? 1.88 : 1.27), life: Math.max(0.25, durationMs * 0.001),
      erodeStart: fusion ? 0.32 : 0.64, hdr: fusion ? 0.94 : 0.69,
    });
  }
  const puffs = fusion || vent ? (vfx.isLow ? 3 : 6) : (vfx.isLow ? 1 : 3);
  for (let i = 0; i < puffs; i++) {
    const s = hash1(pyroSeed++);
    const a = phase * 0.9 + (i + s * 0.48) / puffs * TAU;
    const dx = Math.cos(a), dz = Math.sin(a), d = radius * (0.16 + s * 0.31);
    vfx.stamps.spawn({
      kind: StampKind.SmokePuff, palette: 'smoke',
      x: x + dx * d, y: 0.27 + s * 0.31, z: z + dz * d, vx: dx * 1.32, vy: 1.1 + s * 1.64, vz: dz * 1.32,
      scale0: radius * 0.27, scale1: radius * (0.65 + s * 0.47), spin: 2.4 * s - 1.2,
      midRgb: VFX_PALETTE.cryo.shadow, coreRgb: VFX_PALETTE.cryo.core,
      delay: 0.038 + i * 0.021, life: 0.47 + 0.26 * s, erodeStart: 0.39, inkWidth: 0.01, hdr: 0.96,
    });
  }
  fireSpray(vfx, x, z, radius * 0.19, phase, TAU, puffs + (fusion ? 3 : 0), fusion ? 4.7 : 2.3);
}
