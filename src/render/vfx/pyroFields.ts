import type { VfxEngine } from './core/VfxEngine';
import { StampKind, StampOrient } from './core/VfxStampPool';
import { ParticleKind } from './core/VfxParticlePool';
import { DECK_Y_DECAL, DECK_Y_ZONE, hash1 } from './core/VfxMotion';

const TAU = Math.PI * 2;

/** Keep the root of each upright tongue fixed at its own patch of fuel. */
function flame(
  vfx: VfxEngine, key: string, x: number, z: number, height: number,
  lean: number, seed: number, phase: number, attached = false, coverRow = 0,
): void {
  const pulse = Math.sin(phase * (3.4 + seed * 2.1) + seed * 31);
  const scale = height * (0.92 + 0.14 * pulse);
  vfx.upsertPersistentStamp(key, {
    kind: StampKind.FlameLick, palette: 'pyro', orient: StampOrient.Upright,
    x, y: scale * 0.37, z, scale, aspect: 0.67 + 0.25 * seed,
    rotation: lean + pulse * 0.12, seed, hdr: 1.02, follow: attached, clipToCaster: attached, coverRow,
    fadeInSec: 0.09 + 0.1 * seed, fadeOutSec: 0.18 + 0.12 * seed,
  });
}

/** Buoyant flecks separate from the tips and inherit the tangential airflow. */
function cinder(
  vfx: VfxEngine, x: number, z: number, seed: number, angle: number, speed: number, lift: number,
): void {
  const ash = seed < 0.19;
  const fast = seed > 0.78;
  vfx.particles.spawn({
    kind: ash ? ParticleKind.SootFleck : fast ? ParticleKind.Spark : ParticleKind.Ember, palette: ash ? 'smoke' : 'pyro',
    x, y: 0.22 + seed * 0.62, z, vx: Math.cos(angle) * speed, vz: Math.sin(angle) * speed,
    vy: (1.3 + seed * 1.7) * lift, size: 0.061 + seed * 0.082, stretch: fast ? 1.63 : 1.12 + seed * 1.19,
    gravity: 1.15, drag: 1.3, spin: seed * 5.2 - 2.6, life: 0.58 + seed * 0.39,
    hdr: ash ? 0.65 : 1.08,
  });
}

/** Meltdown carries a rolling front. The Core variant winds a second, inward
 * current into a small burning knot as the actual two-second fuse runs down. */
export function upsertMeltdown(
  vfx: VfxEngine, key: string, x: number, z: number, r: number, phase: number,
  spark: boolean, cooling: number, fuse?: number,
): void {
  const pressure = fuse === undefined ? 0 : fuse * fuse;
  const strength = fuse === undefined ? cooling : 1;
  const orbit = phase * 0.54 + pressure * 1.7;
  vfx.upsertPersistentStamp(key, {
    kind: StampKind.SolarFlare, palette: 'pyro', orient: StampOrient.Deck, follow: true, clipToCaster: true,
    x, y: DECK_Y_ZONE, z, scale: r * 2.22, rotation: pressure * 1.7,
    hdr: 0.75 + 0.3 * strength + 0.12 * pressure, fadeInSec: 0.22, fadeOutSec: 0.28,
  });
  const jets = vfx.isLow ? 6 : 13;
  for (let i = 0; i < jets; i++) {
    const s = hash1(i + 13.4);
    const a = i / jets * TAU + s * 0.31 - orbit;
    const dist = r * (0.69 + 0.17 * s + 0.06 * Math.sin(phase * 2 + i));
    const px = x + Math.cos(a) * dist, pz = z + Math.sin(a) * dist;
    const scale = (1.05 + 0.73 * s + (i % 3 === 0 ? 0.70 : 0)) * (0.46 + 0.54 * strength);
    flame(vfx, `${key}:jet:${i}`, px, pz, scale, -Math.sin(a) * 0.63, s, phase, true);
  }
  if (fuse !== undefined) {
    vfx.upsertPersistentStamp(`${key}:fuse`, {
      kind: StampKind.SolarFlare, palette: 'pyro', orient: StampOrient.Deck, follow: true, clipToCaster: true,
      x, y: DECK_Y_ZONE + 0.012, z, scale: r * (1.52 - pressure * 0.88),
      rotation: -orbit * 1.82, hdr: 0.86 + pressure * 0.36, fadeInSec: 0.3, fadeOutSec: 0.14,
    });
    vfx.upsertPersistentStamp(`${key}:core`, {
      kind: StampKind.SolarOrb, palette: 'pyro', orient: StampOrient.Billboard, follow: true,
      x, y: 1.99 + 0.54 * pressure, z, scale: 0.89 + 0.73 * pressure,
      hdr: 1.06, fadeInSec: 0.24, fadeOutSec: 0.14,
    });
  }
  if (spark) {
    for (let i = 0; i < (vfx.isLow ? 2 : 5); i++) {
      const s = hash1(i * 19.3 + phase * 7.3);
      const a = TAU * s, d = r * (0.52 + hash1(s * 5.8) * 0.38);
      const dx = Math.cos(a), dz = Math.sin(a);
      cinder(vfx, x + dx * d, z + dz * d, hash1(s * 3.8),
        a - Math.PI / 2 - pressure, 3.6 + pressure * 2.3, 1.2);
      if (i === 0 && !vfx.isLow) {
        vfx.stamps.spawn({
          kind: StampKind.FlameLick, palette: 'pyro',
          x: x + dx * d, y: 0.51, z: z + dz * d, vx: dz * 3.1, vy: 1.7 + s * 1.8, vz: -dx * 3.1,
          scale0: 0.32, scale1: 0.65, aspect: 0.57, rotation: -dz, spin: 1.61 - 2.86 * s,
          life: 0.38 + s * 0.26, erodeStart: 0.32, hdr: 1.09,
        });
      }
    }
  }
}

export function upsertPyroZoneRim(
  vfx: VfxEngine, key: string, x: number, z: number, r: number,
  site: 'napalm' | 'fan' | 'cinder', phase: number, spark = false, cooling = 1,
): void {
  const seed = hash1(x * 13.17 + z * 4.77);
  const small = site === 'cinder';
  const coverRow = small ? 0 : vfx.casterVisibility.burst(x, z, r, vfx.elapsedTime);
  const jets = small ? (vfx.isLow ? 1 : 3) : (vfx.isLow ? 4 : 9);
  vfx.upsertPersistentStamp(key, {
    kind: StampKind.BurningFuel, palette: 'pyro', orient: StampOrient.Deck, seed, coverRow,
    x, y: DECK_Y_DECAL, z, scale: r * 2.25, rotation: seed * TAU,
    hdr: (small ? 0.84 : 1.02) * (0.58 + cooling * 0.42), fadeInSec: 0.14, fadeOutSec: 0.36,
  });
  for (let i = 0; i < jets; i++) {
    const s = hash1(seed * 46 + i);
    const a = seed * TAU + i * 2.4;
    const dist = r * (0.17 + 0.65 * Math.sqrt(i / jets));
    const px = x + Math.cos(a) * dist, pz = z + Math.sin(a) * dist;
    const height = Math.min(small ? 0.96 : 2.1, r * 0.51) * (0.52 + 0.62 * s) * (0.47 + cooling * 0.53);
    const lean = site === 'fan' ? 0.47 : (s - 0.56) * 0.72;
    if (vfx.casterVisibility.contains(coverRow, px, pz)) {
      flame(vfx, `${key}:wick:${i}`, px, pz, height, lean, s, phase, false, coverRow);
    }
  }
  if (spark) {
    for (let i = 0; i < (vfx.isLow ? 1 : 2); i++) {
      const s = hash1(phase * 8.3 + seed + i);
      const a = TAU * s, dist = r * (0.23 + hash1(s * 11.7) * 0.62);
      const px = x + Math.cos(a) * dist, pz = z + Math.sin(a) * dist;
      if (vfx.casterVisibility.contains(coverRow, px, pz)) cinder(vfx, px, pz, s, a, 0.69, 0.95);
    }
  }
}

/** Orient fuel along the resolved segment. Short, obstructed dashes leave a
 * single hot spot rather than stretching an empty strip through a wall. */
export function upsertAfterburn(
  vfx: VfxEngine, key: string, x: number, z: number, endX: number, endZ: number,
  width: number, phase: number, spark: boolean, cooling: number,
): void {
  const dx = endX - x, dz = endZ - z, len = Math.hypot(dx, dz);
  const angle = Math.atan2(dz, dx);
  const chunks = Math.max(1, Math.min(4, Math.ceil(len / 3.2)));
  for (let i = 0; i < chunks; i++) {
    const t = (i + 0.5) / chunks;
    vfx.upsertPersistentStamp(`${key}:fuel:${i}`, {
      kind: StampKind.BurningFuel, palette: 'pyro', orient: StampOrient.Deck,
      x: x + dx * t, y: DECK_Y_DECAL, z: z + dz * t, rotation: -angle,
      scale: width * 1.27, aspect: 1 + len / (width * chunks),
      hdr: 0.68 + 0.31 * cooling, fadeInSec: 0.08, fadeOutSec: 0.29,
    });
  }
  const jets = Math.min(vfx.isLow ? 5 : 10, Math.max(1, Math.ceil(len * 1.54)));
  for (let i = 0; i < jets; i++) {
    const s = hash1(i + 2.17);
    const t = (i + 0.22 + 0.55 * s) / jets;
    const side = (s - 0.5) * width * 0.63;
    const px = x + dx * t - Math.sin(angle) * side;
    const pz = z + dz * t + Math.cos(angle) * side;
    const height = (0.68 + s * 0.76) * (0.46 + 0.54 * cooling);
    flame(vfx, `${key}:jet:${i}`, px, pz, height, Math.cos(angle) * 0.46 + side * 0.35, s, phase);
  }
  if (spark) {
    const t = hash1(phase * 5.1 + x);
    cinder(vfx, x + dx * t, z + dz * t, t, angle + Math.PI, 1.21, 0.84);
  }
}

/** The simulation provides a trailing point on both legs of the flight.
 * One continuous silhouette keeps the primaries attached during the turn. */
export function upsertPyroPhoenix(
  vfx: VfxEngine, x: number, z: number, tailX: number, tailZ: number,
  r: number, phase: number, returning: boolean,
): void {
  const bearing = Math.atan2(z - tailZ, x - tailX);
  const y = 1.17 + 0.13 * Math.sin(phase * 8.4);
  vfx.upsertPersistentStamp('phoenix:body', {
    kind: StampKind.Phoenix, palette: 'pyro', orient: StampOrient.Deck, follow: true,
    x, y, z, rotation: -Math.PI / 2 - bearing, scale: r * 2.49, seed: 0.13,
    hdr: returning ? 1.14 : 1.04, fadeInSec: 0.055, fadeOutSec: 0.13,
  });
}

/** Small airborne coals follow the thermal path between paired whirlwinds.
 * Keep the gaps open, since this link itself cannot hit enemies. */
export function upsertWhirlDraft(
  vfx: VfxEngine, key: string, x: number, z: number, tx: number, tz: number, phase: number,
): void {
  const dx = tx - x, dz = tz - z;
  const count = vfx.isLow ? 2 : 5;
  const size = Math.min(1, Math.hypot(dx, dz) * 0.15);
  for (let i = 0; i < count; i++) {
    const t = 0.5 - 0.5 * Math.cos((i / count + phase * 0.28) * TAU);
    const arc = Math.sin(t * Math.PI);
    vfx.upsertPersistentStamp(`${key}:draft:${i}`, {
      kind: StampKind.FlameLick, palette: 'pyro', orient: StampOrient.Deck, follow: true,
      x: x + dx * t + dz * arc * 0.08, y: 0.57 + arc * 0.36, z: z + dz * t - dx * arc * 0.08,
      rotation: Math.PI / 2 - Math.atan2(dz, dx), aspect: 0.39,
      scale: size * (0.25 + 0.56 * arc), hdr: 1.04, fadeInSec: 0.09, fadeOutSec: 0.12,
    });
  }
}
