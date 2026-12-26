import type { VfxEngine } from './core/VfxEngine';
import { StampKind, StampOrient } from './core/VfxStampPool';
import { RibbonOrient } from './core/VfxRibbonPool';
import { ParticleKind } from './core/VfxParticlePool';
import { DECK_Y_BURST, DECK_Y_ZONE, hash1, keyHash01 } from './core/VfxMotion';
import { emitCastPulse } from '../lighting/CastPulse';
import { VFX_PALETTE } from './core/VfxPalette';
import type { EscalationProfile } from './BoonEscalation';

let cryoSeed = 23;

export function isCryoProtocolId(id?: string): boolean {
  return !!id && (
    id.startsWith('cryo-') ||
    id === 'whiteout' ||
    id === 'frostbite' ||
    id === 'permafrost' ||
    id === 'cryo-nova' ||
    id === 'cryogenic' ||
    id === 'brittle-impact' ||
    id === 'shattershot' ||
    id === 'zero-kelvin' ||
    id === 'black-hole' ||
    id === 'weapon-rime' ||
    id === 'weapon-sleet' ||
    id === 'weapon-hail' ||
    id === 'weapon-prism'
  );
}

export function drawCryoBurst(
  vfx: VfxEngine,
  x: number,
  z: number,
  radius = 1.6,
  angle = 0,
  esc?: EscalationProfile,
  coverRow = 0,
): void {
  const sc = esc?.scale ?? 1;
  const hdr = Math.min(1.15, esc?.hdr ?? 1.10);
  const r = radius * sc;
  vfx.stamps.spawn({
    kind: StampKind.FrostHex, coverRow,
    palette: 'cryo',
    x, y: DECK_Y_BURST, z,
    scale0: r * 0.42, scale1: r * 1.20,
    rotation: angle, life: 0.34 * (esc?.linger ?? 1), orient: StampOrient.Deck, overshoot: 1.06,
    erodeStart: 0.44, inkWidth: 0.062, hdr,
  });
  vfx.particles.spawn({
    kind: ParticleKind.StarGlint,
    palette: 'cryo',
    x, y: 0.56, z, vx: 0, vy: 0.35, vz: 0,
    size: 0.24 + r * 0.06, life: 0.26, hdr: Math.min(1.15, hdr * 1.02),
  });
  const baseCount = 5;
  const count = vfx.isLow ? 3 : Math.min(10, Math.max(3, Math.round(baseCount * (esc?.density ?? 1))));
  for (let i = 0; i < count; i++) {
    const a = angle + (i / count) * Math.PI * 2;
    vfx.particles.spawn({
      kind: i % 2 === 0 ? ParticleKind.Shard : ParticleKind.StarGlint,
      palette: 'cryo',
      x, y: 0.38, z,
      vx: Math.cos(a) * 2.6, vy: 1.7 + hash1(cryoSeed++) * 1.2, vz: Math.sin(a) * 2.6,
      size: i % 2 === 0 ? 0.10 : 0.11, life: 0.32, gravity: i % 2 === 0 ? 8.2 : 1.5, drag: 1.5, hdr: Math.min(1.14, hdr),
    });
  }
  if (esc && esc.step >= 2 && !vfx.isLow) {
    vfx.meshes.spawn({
      kind: 'ice_shard', palette: 'cryo',
      x, y: 0.42, z,
      vx: Math.cos(angle) * 2.2, vy: 3.0, vz: Math.sin(angle) * 2.2,
      gravity: 11.5, scale0: 0.68, scale1: 0.54, spinX: 7, spinZ: 5, life: 0.40, dissolveStart: 0.55, hdr: 1.08,
    });
  }
}

/** Elemental impact accents for brittle-impact / shattershot / zero-kelvin. */
export function drawCryoImpact(
  vfx: VfxEngine,
  x: number,
  z: number,
  radius: number,
  angle: number,
  kind?: string,
  esc?: EscalationProfile,
): void {
  if (kind === 'zero-kelvin') {
    drawCryoNovaSpireRing(vfx, x, z, Math.max(2.0, radius * 0.9), angle);
    return;
  }
  drawCryoBurst(vfx, x, z, radius, angle, esc);
  if (kind === 'shattershot' || kind === 'brittle-impact') {
    vfx.stamps.spawn({
      kind: StampKind.ImpactStar,
      palette: 'cryo',
      x, y: 0.72, z,
      scale0: 0.52, scale1: Math.max(1.05, radius * 0.80), overshoot: 1.06,
      rotation: 0, life: 0.18, erodeStart: 0.30, inkWidth: 0.062, seed: 0.22, hdr: 1.12,
    });
    const shards = vfx.isLow ? 2 : 3;
    for (let i = 0; i < shards; i++) {
      const a = angle + (i - (shards - 1) * 0.5) * 0.65;
      vfx.meshes.spawn({
        kind: 'ice_shard', palette: 'cryo',
        x, y: 0.62, z,
        vx: Math.cos(a) * 3.8, vy: 2.6 + i * 0.35, vz: Math.sin(a) * 3.8,
        gravity: 11.5, scale0: 0.62, scale1: 0.48, spinX: 8, spinY: 6, life: 0.42, dissolveStart: 0.55, hdr: 1.08,
      });
    }
  }
}

/** Whiteout opens in a spiral of blown ice. Its sustained weather has its own
 * draw, so neither the damage ticks nor the follow-up shatters recast it. */
export function drawWhiteoutOpening(vfx: VfxEngine, x: number, z: number, radius: number): void {
  const count = vfx.isLow ? 26 : 58;
  for (let i = 0; i < count; i++) {
    const seed = hash1(cryoSeed++);
    const a = i * 2.4 + seed * .39;
    const dx = Math.cos(a), dz = Math.sin(a);
    const dist = radius * (.09 + .38 * seed);
    const speed = radius * (.92 + .62 * hash1(cryoSeed++));
    vfx.particles.spawn({
      kind: i % 4 === 1 ? ParticleKind.StarGlint : ParticleKind.SpeedLine,
      palette: 'cryo', x: x + dx * dist, y: .18 + .75 * seed, z: z + dz * dist,
      vx: (dx * .72 - dz * .68) * speed, vy: 1.8 + seed * 2.1, vz: (dz * .72 + dx * .68) * speed,
      size: i % 4 === 1 ? .17 + .17 * seed : .065 + .048 * seed,
      delay: .12 * seed, life: .42 + .23 * seed, drag: 1.1, gravity: 5.3, hdr: 1.08,
    });
  }
  // Dense chips travel in the lee of three gusts. Keep them close to the
  // deck so their contact shadows stay short as they spin away.
  const chips = vfx.isLow ? 5 : 12;
  for (let i = 0; i < chips; i++) {
    const s = hash1(cryoSeed++), k = hash1(cryoSeed++);
    const a = (i%3)*2.12 + .38 + .49*s;
    const dx = Math.cos(a), dz = Math.sin(a);
    const dist = radius * (.15+.27*k);
    const speed = radius * (.61+.57*s);
    const size = .53+.66*k;
    vfx.meshes.spawn({
      kind: 'ice_shard', palette: 'cryo', x: x + dx*dist, y: .18, z: z + dz*dist,
      vx: (dx*.62 - dz*.83)*speed, vy: 1.28+2.3*s, vz: (dz*.62 + dx*.83)*speed,
      scale0: [.82*size,.42*size,.7*size], scale1: [1.32*size,(.46+.76*s)*size,1.16*size],
      rotY: -a+k, rotZ: -.39-1.6*s, spinX: 4.2-9*s, spinZ: 5.2-11*k,
      delay: .12*k, gravity: 13.4, drag: 1.1, life: .43+.27*s, dissolveStart: .44, hdr: 1.1,
    });
  }
}

/** A short rush under the ice, then three irregular banks of ice thrust
 * outwards. Open gaps between the banks keep the actors' feet readable. */
export function drawCryoNovaSpireRing(vfx: VfxEngine, x: number, z: number, radius = 3.2, seedOffset = 0): void {
  const s = hash1(cryoSeed++ + seedOffset);
  const coverRow = vfx.casterVisibility.burst(x, z, radius, vfx.elapsedTime);
  vfx.stamps.spawn({
    kind: StampKind.ImpactStar, palette: 'cryo', x, y: .62, z,
    scale0: .90, scale1: radius * .9, rotation: s * Math.PI,
    life: .22, erodeStart: .22, inkWidth: .012, seed: .22, hdr: 1.14,
  });
  vfx.stamps.spawn({
    kind: StampKind.GlacialRift, palette: 'cryo', coverRow, x, y: DECK_Y_BURST, z,
    scale0: radius * 2.21, scale1: radius * 2.21,
    rotation: -s * Math.PI * 2, life: .84, orient: StampOrient.Deck, erodeStart: .41, hdr: 1.06,
  });
  vfx.stamps.spawn({
    kind: StampKind.ShockRing, palette: 'cryo', coverRow, x, y: DECK_Y_BURST + .005, z,
    scale0: radius * .28, scale1: radius * 2.53,
    life: .39, orient: StampOrient.Deck, erodeStart: .46, inkWidth: 0, hdr: .94,
  });

  const clusters = vfx.isLow ? 6 : 9;
  const scale = Math.min(1.48, radius * .30);
  for (let i = 0; i < clusters; i++) {
    const seed = hash1(cryoSeed++);
    const bank = i % 3, rank = Math.floor(i / 3);
    const a = s * 6.28 + bank * 2.0944 + (rank === 0 ? 0 : rank === 1 ? .42 : -.39) + seed * .25;
    const dist = radius * (.46 + seed * .27 + rank * .04);
    const dx = Math.cos(a), dz = Math.sin(a);
    const px = x + dist * dx, pz = z + dist * dz;
    if (!vfx.casterVisibility.contains(coverRow, px + .37*dx, pz + .37*dz)) continue;
    const size = scale * (.76 + .42 * hash1(cryoSeed++));
    const height = size * (rank === 0 ? 2.43 : rank === 1 ? 1.64 : .92);
    const delay = .012 + .082 * seed + rank * .018;
    vfx.meshes.spawn({
      kind: 'crystal_spire', palette: 'cryo', x: px, y: -.13, z: pz,
      scale0: [size,.11,size * .84], scale1: [size * 1.02,height,size * 1.12],
      rotY: -a + .48 * seed, rotZ: -.36 - seed * .45 - rank * .13, overshoot: 1.08,
      delay, life: .55 + seed * .21, dissolveStart: .45, hdr: 1.07,
    });
    // Broad, flatter wedges at the root drive out of the same crevice.
    // Change the fan angle and delay, so the two silhouettes don't track.
    const count = vfx.isLow ? 1 : rank === 0 ? 3 : 2;
    for (let j = 0; j < count; j++) {
      const side = j === 1 ? -1 : 1;
      const roll = hash1(cryoSeed++);
      const spread = size * (j === 2 ? .72 : .34) * side;
      const back = size * (.06 + .36 * roll);
      vfx.meshes.spawn({
        kind: 'crystal_spire', palette: 'cryo',
        x: px - dz * spread - dx * back, y: -.14, z: pz + dx * spread - dz * back,
        scale0: [.29,.08,.28], scale1: [size * (.59 + .46*roll),height * (.54+.28*roll),size * .72],
        rotY: -a - side * (.55 + .67*roll), rotZ: -.66 - .5*roll,
        delay: delay + .041*j, life: .42 + .17*roll, dissolveStart: .46, hdr: .94,
      });
    }
    if (rank === 0 || !vfx.isLow) vfx.stamps.spawn({
      kind: StampKind.SmokePuff, palette: 'cryo', coverRow,
      x: px - dx * .43, y: .32, z: pz - dz * .43,
      vx: dx * 1.94, vy: .59 + .68 * seed, vz: dz * 1.94,
      scale0: .6 * size, scale1: 1.86 * size, aspect: 1.37,
      rotation: -.23*dx, delay, life: .52, erodeStart: .35, hdr: 1.06,
      inkRgb: [.026,.18,.51], midRgb: [.35,.78,.99],
    });
    vfx.particles.spawn({
      kind: ParticleKind.StarGlint, palette: 'cryo', x: px, y: .36, z: pz,
      vx: dx * 1.3, vy: 1.62, vz: dz * 1.3, delay: delay + .08,
      size: .24 + seed * .33, life: .42, hdr: 1.12,
    });
  }

  const spray = vfx.isLow ? 15 : 39;
  for (let i = 0; i < spray; i++) {
    const a = (i + hash1(cryoSeed++)) * Math.PI * 2 / spray;
    const speed = radius * (1.63 + hash1(cryoSeed++) * 1.48);
    const splinter = i % 3 === 0;
    vfx.particles.spawn({
      kind: splinter ? ParticleKind.Shard : ParticleKind.SpeedLine, palette: 'cryo',
      x: x + Math.cos(a) * .54, y: .30, z: z + Math.sin(a) * .54,
      vx: Math.cos(a) * speed, vy: 1.4 + hash1(cryoSeed++) * 2.4, vz: Math.sin(a) * speed,
      size: splinter ? .16 : .085, stretch: splinter ? 1.8 : 2.7, spin: 6 * Math.sin(a),
      life: .42 + hash1(cryoSeed++) * .21, delay: hash1(cryoSeed++) * .07,
      gravity: 10, drag: 2.7, bounce: .34, hdr: 1.12,
    });
  }
}

/** Keep both fitted ends fixed. Break the span at uneven seams, interlock
 * the feet and drive the blades out of the seams in a pair of fans. */
export function upsertCryoGlacierWall(vfx: VfxEngine, key: string, x: number, z: number, angle: number, length: number, health: number): void {
  const tx = -Math.sin(angle), tz = Math.cos(angle);
  const count = Math.max(2, Math.ceil(length / (vfx.isLow ? 1.28 : .95)));
  const spacing = length / count;
  const facing = -angle - Math.PI / 2;
  const vein = keyHash01(key) * 317;
  const peak = .32 + .36 * hash1(vein);
  let start = 0;
  for (let i = 0; i < count; i++) {
    const seed = hash1(vein + i + 1), cut = hash1(vein + 37 + i);
    const end = i === count - 1 ? length : spacing * (i + .82 + .36 * seed);
    const span = end - start, along = start + span * .5 - length * .5;
    start = end;
    const u = along / length + .5;
    const shoulder = Math.max(0, 1 - 3.8 * Math.abs(u - peak));
    const bank = cut - .5;
    const px = x + tx * along + tz * bank * .21, pz = z + tz * along - tx * bank * .21;
    const tall = (.98 + .72 * seed + .67 * shoulder) * (.8 + .2 * health);
    const shine = .9 + .12 * Math.sin(vfx.motionTime * 2.55 - u * 6.8 + bank);
    const rise = .085 + .18 * Math.abs(u - peak) + cut * .038;
    // Alternate the exposed crystal faces. The plinth is wider at its
    // foot than at the shoulder, so overlap the shoulders at each seam.
    vfx.upsertPersistentMesh(`${key}:plinth${i}`, {
      kind: 'ice_wall', palette: 'cryo', x: px, y: -.046, z: pz,
      scale: [span * 1.21, tall, .73 + cut * .35],
      rotY: facing + (i % 2) * Math.PI + bank * .78, rotZ: (seed - .5) * .22, hdr: shine,
      fadeInSec: rise, fadeOutSec: .16,
    });
    if (i % 2 === 0 || !vfx.isLow) {
      const lean = u < peak ? 1 : -1;
      const offset = lean * span * (.24 + .18 * cut);
      vfx.upsertPersistentMesh(`${key}:cleave${i}`, {
        kind: 'crystal_spire', palette: 'cryo',
        x: px - tz * bank * .52 + tx * offset, y: -.06, z: pz + tx * bank * .52 + tz * offset,
        scale: [.65 + .52 * cut, (.75 + cut * .59) * tall, .77 + .25 * seed],
        rotY: facing + bank * 1.18, rotZ: lean * (.14 + .35 * (1 - seed)),
        hdr: shine + .12, fadeInSec: rise + .054, fadeOutSec: .14,
      });
    }
  }
  const width = 1.64;
  vfx.upsertPersistentStamp(`${key}:base`, {
    kind: StampKind.FrostLane, palette: 'cryo', x, y: DECK_Y_ZONE, z,
    scale: width, aspect: (length + .62) / width, rotation: facing, orient: StampOrient.Deck,
    hdr: .82, fadeInSec: .085, fadeOutSec: .34,
  });
}

/** Dust and fractured chips erupt once at deployment. The wall is owned by the live snapshot. */
export function drawCryoGlacierWall(vfx: VfxEngine, x: number, z: number, angle: number, length: number): void {
  const tx = -Math.sin(angle), tz = Math.cos(angle);
  const count = vfx.isLow ? 14 : 32;
  for (let i = 0; i < count; i++) {
    const along = (hash1(cryoSeed++) - .5) * length;
    const seed = hash1(cryoSeed++);
    const normal = (i % 2 ? 1 : -1) * (.62 + seed * 2.6);
    vfx.particles.spawn({
      kind: i % 3 ? ParticleKind.Shard : ParticleKind.StarGlint, palette: 'cryo',
      x: x + along * tx, y: .19, z: z + along * tz,
      vx: tz * normal, vy: 3.2 + 3.8 * seed, vz: -tx * normal,
      gravity: 14.5, drag: 1.1, life: .46 + .25 * seed, spin: normal * 3.6,
      size: .09 + .16 * seed, delay: .18 * Math.abs(along) / length, stretch: 1.42, hdr: 1.1,
    });
  }
  emitCastPulse(x, z, length * .98, VFX_PALETTE.cryo.lightHex, .33 * vfx.currentFlashScale, .32, vfx.isLow);
}

/** Shatter along the entire old wall. A frozen kill instead fractures locally. */
export function drawCryoGlacierShatter(
  vfx: VfxEngine, x: number, z: number, radius: number, angle: number,
  length = 0, deliberate = false,
): void {
  const wall = length > 0;
  const count = wall ? vfx.isLow ? 7 : 15 : vfx.isLow ? 2 : 5;
  const coverRow = vfx.casterVisibility.burst(x, z, radius, vfx.elapsedTime);
  drawCryoBurst(vfx, x, z, radius * (wall ? 1.48 : 1.18), angle, undefined, coverRow);
  vfx.stamps.spawn({
    kind: StampKind.ShockRing, palette: 'cryo', coverRow, x, y: DECK_Y_BURST + .007, z,
    scale0: radius * .54, scale1: radius * 2.42, life: wall ? .37 : .26, orient: StampOrient.Deck,
    erodeStart: .45, hdr: deliberate ? 1.16 : .91,
  });
  for (let i = 0; i < count; i++) {
    const seed = hash1(cryoSeed++);
    const along = length * (seed - .5);
    const a = wall ? angle + (i % 2 ? Math.PI : 0) + (hash1(cryoSeed++) - .5) * 1.52 : i * 2.4;
    const speed = (deliberate ? 7.4 : 4.2) + hash1(cryoSeed++) * 4.4;
    const scale = (wall ? 1.12 : .73) * (.63 + hash1(cryoSeed++) * .78);
    vfx.meshes.spawn({
      kind: 'ice_shard', palette: 'cryo',
      x: x - Math.sin(angle) * along, y: .46 + .72 * seed, z: z + Math.cos(angle) * along,
      vx: Math.cos(a) * speed, vy: 1.6 + hash1(cryoSeed++) * 3.7, vz: Math.sin(a) * speed,
      gravity: 14, drag: 1.7, scale0: scale, scale1: scale * .72,
      spinX: (seed - .5) * 16, spinZ: (hash1(cryoSeed++) - .5) * 13, rotY: -a,
      life: .56 + seed * .19, dissolveStart: .48, hdr: 1.14,
    });
  }
  if (wall) emitCastPulse(x, z, radius * 1.4, VFX_PALETTE.cryo.lightHex, (deliberate ? .38 : .21) * vfx.currentFlashScale, .34, vfx.isLow);
}

/** One continuous strip, along the actual clipped endpoints, with a bright
 * sheen travelling down the broader Ice Road. */
export function upsertCryoStripTiles(vfx: VfxEngine, key: string, x0: number, z0: number, x1: number, z1: number, width: number, iceRoad = false): void {
  const length = Math.hypot(x1-x0,z1-z0);
  if (length < .1 || width <= 0) return;
  // The simulation measures distance to a segment, including a half-width
  // beyond each endpoint. FrostLane rounds the ends inside this footprint.
  vfx.upsertPersistentStamp(key, {
    kind: StampKind.FrostLane, palette: 'cryo', x: (x0+x1)*.5, y: DECK_Y_ZONE, z: (z0+z1)*.5,
    scale: width, aspect: (length + width) / width, orient: StampOrient.Deck,
    rotation: -Math.atan2(z1-z0,x1-x0), hdr: iceRoad ? 1.14 : .98, fadeInSec: .10, fadeOutSec: .32,
  });
}

/** Cold spray peels away from the newly frozen lane and settles behind the dash. */
export function drawCryoStripTiles(vfx: VfxEngine, x0: number, z0: number, x1: number, z1: number, width: number, iceRoad = false): void {
  const dx = x1 - x0, dz = z1 - z0;
  const len = Math.hypot(dx,dz);
  if (len < .12 || width <= 0) return;
  const count = vfx.isLow ? 10 : 24;
  const ux = dx / len, uz = dz / len;
  const wind = hash1(cryoSeed * .71) - .5;
  const motion = vfx.isReducedMotion ? .42 : 1;
  for (let i = 0; i < count; i++) {
    const t = hash1(cryoSeed++);
    const flake = hash1(cryoSeed++);
    const seed = hash1(cryoSeed++);
    // Loose splinters sail downwind. The thick chips roll briefly across
    // the deck and lose most of their momentum on first contact.
    const side = flake < .5 ? -1 : 1;
    const offset = width * ((flake - .5) * .81 + wind * .12);
    const across = (wind + side * (.31 + .74 * seed)) * motion;
    const speed = (.42 + 2.77 * (1 - seed)) * (1 - .73 * t) * motion;
    vfx.particles.spawn({
      kind: i % 5 === 0 ? ParticleKind.StarGlint : ParticleKind.Shard, palette: 'cryo',
      x: x0 + t * dx - uz * offset, y: .10, z: z0 + t * dz + ux * offset,
      vx: ux * speed - uz * across, vy: (.8 + 2.23 * (1 - seed)) * motion, vz: uz * speed + ux * across,
      size: .062 + .15 * seed, life: .42 + seed * .31, gravity: 9.7, drag: 1.6, bounce: .19 + .18 * seed,
      rotation: flake * 6.28, spin: side * (7.4 - 5.3 * seed) * motion,
      delay: .14 * t + .025 * seed, stretch: 1.88 - .76 * seed, hdr: 1.07,
    });
  }
  if (iceRoad) {
    vfx.stamps.spawn({
      kind: StampKind.FrostLane, palette: 'cryo',
      x: (x0 + x1) * .5, y: DECK_Y_BURST, z: (z0 + z1) * .5, orient: StampOrient.Deck,
      scale0: width * .76, scale1: width, aspect: (len + width) / width, life: .44,
      rotation: -Math.atan2(dz,dx), erodeStart: .38, hdr: 1.06,
    });
  }
}

/** The substrate stays still. Air and specular highlights move over the site. */
export function upsertCryoIceZone(vfx: VfxEngine, key: string, x: number, z: number, radius: number, form?: 'a' | 'b'): void {
  vfx.upsertPersistentStamp(key, {
    kind: StampKind.IceWave, palette: 'cryo', x, y: DECK_Y_ZONE, z,
    scale: radius * 2.26, orient: StampOrient.Deck, hdr: form === 'b' ? 1.08 : .90,
    fadeInSec: .16, fadeOutSec: .31,
  });
}

/** The authored spindle runs along local Y. Match the wake and point of
 * contact to the actual shard endpoints, even for short ricochets. */
export function drawCryoIcicle(
  vfx: VfxEngine, x: number, z: number, endX: number, endZ: number,
  radius = .8, durationMs = 205,
): void {
  const dx = endX - x, dz = endZ - z;
  const length = Math.hypot(dx,dz);
  if (length < .08) { drawCryoBurst(vfx, x, z, .92); return; }
  const angle = Math.atan2(dz,dx);
  const life = Math.max(.085,Math.min(.24,durationMs * .00078));
  const size = Math.min(1.3, .50 + .39 * radius);
  const reach = Math.min(2.2, length * .53);
  if (!vfx.isReducedMotion) vfx.meshes.spawn({
    kind: 'ice_shard', palette: 'cryo', x, y: .81, z,
    vx: dx/life, vz: dz/life, scale0: [.68*size,reach,.62*size], scale1: [size,reach*.81,size],
    rotY: -angle, rotZ: -Math.PI/2, life, dissolveStart: .87, hdr: 1.15,
  });
  const sides = vfx.isLow || vfx.isReducedMotion || length < 1.4 ? 1 : 3;
  for (let i = 0; i < sides; i++) {
    const bend = i === 0 ? 0 : (i === 1 ? 1 : -1) * Math.min(.38,length*.06);
    vfx.ribbons.bezierWhip(
      x,.81,z,(x+endX)*.5-dz/length*bend,.81+bend,(z+endZ)*.5+dx/length*bend,
      endX,.81,endZ,'cryo',.013,i === 0 ? .24*size : .064,life*1.35,
      i ? 5 : 2, i ? .91 : 1.14, RibbonOrient.CameraFacing,i*.009,.76,.10,
    );
  }
  vfx.stamps.spawn({
    kind: StampKind.ImpactStar, palette: 'cryo', x: endX,y: .82,z: endZ, rotation: -angle,
    scale0: .44, scale1: size * 1.6, delay: life*.86, life: .20, hdr: 1.16,
  });
  const count = vfx.isLow ? 2 : 5;
  for (let i = 0; i < count; i++) {
    const t = hash1(cryoSeed++);
    vfx.particles.spawn({
      kind: i % 2 ? ParticleKind.StarGlint : ParticleKind.Shard, palette: 'cryo',
      x: x + t*dx, y: .81, z: z + t*dz, vx: -dz/length, vz: dx/length, vy: .73 + t,
      size: .09 + .13*t, spin: i*1.7, life: .22+.18*t, delay: t*life, gravity: 3.8, hdr: 1.08,
    });
  }
}

/** Ice Age advances in six equal steps. Radial fusions use their shorter
 * native duration and meet the follow-up steam or launch at the rim. */
export function drawCryoWave(vfx: VfxEngine, x: number, z: number, radius: number, durationMs: number): void {
  const life = Math.max(.13, Math.min(.65, durationMs / 1000));
  const seed = hash1(cryoSeed++);
  vfx.stamps.spawn({
    kind: StampKind.IceWave, palette: 'cryo', x, y: DECK_Y_BURST, z,
    scale0: radius * 2.26, scale1: radius * 2.26, life: life*1.52, seed,
    orient: StampOrient.Deck, hdr: 1.08,
  });
  const count = vfx.isLow ? 9 : 26;
  for (let i = 0; i < count; i++) {
    const k = hash1(cryoSeed++), t = (1 + (i % 6))/6;
    const a = i * 2.4 + seed*6.28, dx = Math.cos(a), dz = Math.sin(a);
    const dist = radius * t * (.88+.10*k);
    vfx.particles.spawn({
      kind: i % 3 ? ParticleKind.Shard : ParticleKind.StarGlint, palette: 'cryo',
      x: x + dx * dist, y: .14, z: z + dz * dist, vx: dx * 1.8, vz: dz * 1.8, vy: .68+2.3*k,
      size: .13+.17*k, spin: -6+i%13, gravity: 7.6, delay: life*t, life: .25+.25*k, hdr: 1.09,
    });
  }
}

/** The native last-chance window starts at 3200 ms and follows the marine. */
export function upsertCryoDebt(vfx: VfxEngine, key: string, x: number, z: number, radius: number, remainingMs: number): void {
  const progress = 1 - Math.min(1,remainingMs / 3200);
  vfx.upsertPersistentStamp(key, {
    kind: StampKind.TimeDebt, palette: 'cryo', follow: true, x, y: DECK_Y_ZONE, z,
    scale: radius * (1.90 - .42*progress), progress,
    orient: StampOrient.Deck, hdr: 1.06, fadeInSec: .12, fadeOutSec: .15,
  });
}

export function drawCryoDebt(vfx: VfxEngine, x: number, z: number, radius: number, paid: boolean): void {
  if (paid) {
    drawCryoGlacierShatter(vfx, x, z, radius, 0);
    vfx.stamps.spawn({
      kind: StampKind.HealPulse, palette: 'vitality', x, y: 1.79, z, vy: 1.4,
      scale0: .54, scale1: 1.36, life: .53, delay: .13, hdr: 1.12,
    });
  } else drawCryoWave(vfx,x,z,radius,340);
}

export function upsertCryoWell(vfx: VfxEngine, key: string, x: number, z: number, radius: number): void {
  vfx.upsertPersistentStamp(key, {
    kind: StampKind.GravityVortex, palette: 'cryo', x, y: DECK_Y_ZONE, z,
    scale: radius * 2.12, orient: StampOrient.Deck, hdr: 1.11, fadeInSec: .12, fadeOutSec: .18,
  });
}

/** Black Hole, Gravity and the furnace fusion each have a different delay
 * before collapse. Keep the inward stream visible until the blast arrives. */
export function drawCryoWell(
  vfx: VfxEngine, x: number, z: number, radius: number, durationMs: number,
  collapsing: boolean, source?: string,
  implode?: (x: number, z: number, r: number, s: number, d: number) => void,
): void {
  const furnace = source === 'breacher-pyro';
  const pl = furnace ? 'pyro' : 'cryo';
  if (collapsing) {
    if (!vfx.isReducedMotion) implode?.(x, z, radius * 1.22, .008 * vfx.currentFlashScale, .28);
    drawCryoGlacierShatter(vfx, x, z, radius, .45);
    vfx.stamps.spawn({
      kind: StampKind.ImpactStar, palette: 'arc', x, y: .70, z,
      scale0: radius * .42, scale1: radius * 1.67, life: .25, hdr: 1.13, aspect: 1.37,
    });
    return;
  }
  const life = Math.max(.26, Math.min(1.2,durationMs/1000));
  const seed = hash1(cryoSeed++);
  vfx.stamps.spawn({
    kind: StampKind.GravityVortex, palette: pl, x, y: DECK_Y_BURST, z,
    scale0: radius * 2.15, scale1: radius * 2.04, rotation: seed * 6.28,
    spin: -.43, life: life * 1.22, orient: StampOrient.Deck, erodeStart: .74, hdr: 1.12,
  });
  const count = vfx.isLow || vfx.isReducedMotion ? 4 : 9;
  for (let i = 0; i < count; i++) {
    const k = hash1(cryoSeed++), a = i*2.4 + seed*6.28;
    const dx = Math.cos(a), dz = Math.sin(a);
    const d = radius * (.66+.29*k);
    const span = life * (.48+.42*k);
    const delay = life * (i/count) * .44;
    vfx.ribbons.bezierWhip(
      x+dx*d,.12,z+dz*d, x+(dx*.33-dz*.49)*d, .72+1.14*k, z+(dz*.33+dx*.49)*d,
      x,.32,z, i%3 || furnace ? pl : 'arc', .015,.14,span,vfx.isLow ? 5 : 9,1.04,
      RibbonOrient.CameraFacing,delay,.87,.22,
    );
    vfx.particles.spawn({
      kind: furnace ? ParticleKind.Ember : ParticleKind.Shard, palette: pl, x: x+dx*d,y: .56,z: z+dz*d,
      vx: -dx*d/span, vy: 1.02, vz: -dz*d/span, size: .12+k*.17, stretch: 1.5,
      spin: 3.8, life: span, delay, hdr: 1.04,
    });
  }
}
