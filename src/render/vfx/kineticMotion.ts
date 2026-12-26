import type { VfxEngine } from './core/VfxEngine';
import { ParticleKind } from './core/VfxParticlePool';
import { StampKind, StampOrient } from './core/VfxStampPool';
import { DECK_Y_DECAL, hash1 } from './core/VfxMotion';
import type { VfxPaletteId } from './core/VfxPalette';

export const STEEL = [0.105, 0.145, 0.205] as const;
export const BEVEL = [0.50, 0.64, 0.78] as const;
export const BRASS = [0.89, 0.38, 0.045] as const;

let seed = 41;

/** Shot-aligned quads keep the breech and endpoint planted while the shader unzips the wake. */
export function drawShear(
  vfx: VfxEngine, x: number, y: number, z: number, angle: number, length: number,
  width: number, life: number, palette: VfxPaletteId = 'breacher', delay = 0,
): void {
  if (length < .08) return;
  vfx.stamps.spawn({
    kind: StampKind.RailShear, palette, orient: StampOrient.Deck,
    x: x + Math.cos(angle) * length * .5, y, z: z + Math.sin(angle) * length * .5,
    scale0: width, scale1: width, aspect: length / width, rotation: -angle, life, delay,
    erodeStart: .28, hdr: 1.12,
  });
}

export function drawFracture(
  vfx: VfxEngine, x: number, z: number, angle: number, length: number,
  width: number, life: number, delay = 0, coverRow = 0,
): void {
  if (length < .08) return;
  vfx.stamps.spawn({
    kind: StampKind.DeckFault, palette: 'breacher', orient: StampOrient.Deck, coverRow,
    x: x + Math.cos(angle) * length * .5, y: DECK_Y_DECAL, z: z + Math.sin(angle) * length * .5,
    scale0: width, scale1: width, aspect: length / width, rotation: -angle, life, delay,
    erodeStart: .55, hdr: 1.04,
  });
}

/** Hot thin metal streaks and slower, spinning blue-grey chips follow the force vector. */
export function throwSwarf(
  vfx: VfxEngine, x: number, y: number, z: number, angle: number,
  count: number, speed: number, spread: number, delay = 0,
): void {
  const n = Math.ceil(count * (vfx.isLow ? .45 : 1) * (vfx.isReducedMotion ? .6 : 1));
  for (let i = 0; i < n; i++) {
    const s = hash1(seed++), a = angle + (hash1(seed++) - .5) * spread;
    const chip = i % 4 === 3;
    const velocity = speed * (.5 + .7 * s) * (chip ? .58 : 1);
    vfx.particles.spawn({
      kind: chip ? ParticleKind.Shard : ParticleKind.Spark, palette: 'breacher',
      x, y, z, vx: Math.cos(a) * velocity, vy: .6 + hash1(seed++) * 3.2, vz: Math.sin(a) * velocity,
      gravity: 13.2, drag: 2.8, bounce: .32, size: chip ? .11 + .09 * s : .064 + .058 * s,
      life: (chip ? .44 : .22) + .17 * hash1(seed++), delay: delay + .026 * s,
      stretch: chip ? 1.35 : 2.8, spin: chip ? 13 * (s - .5) : 0,
      midRgb: chip ? STEEL : BRASS, coreRgb: chip ? BEVEL : undefined, hdr: 1.1,
    });
  }
}

/** Low rolling dust is cool against the amber flash, with a warm underside. */
export function kickDust(
  vfx: VfxEngine, x: number, z: number, angle: number, size: number, delay = 0,
): void {
  const s = hash1(seed++);
  vfx.stamps.spawn({
    kind: StampKind.SmokePuff, palette: 'smoke', x, y: .20, z,
    vx: Math.cos(angle) * size * 1.3, vy: .5 + s * .55, vz: Math.sin(angle) * size * 1.3,
    scale0: size * .5, scale1: size * 1.6, aspect: 1.16, rotation: s * 5, spin: (s - .5) * 2.2,
    life: .40 + s * .20, erodeStart: .32, delay, hdr: .88,
    midRgb: [.15, .16, .19], coreRgb: [.56, .42, .27],
  });
}

export function tossPlate(
  vfx: VfxEngine, x: number, z: number, angle: number, size: number, speed: number, delay = 0,
): void {
  const s = hash1(seed++), split = hash1(seed++);
  const length = size * (.84 + .56 * split), depth = size * (.35 + .47 * (1 - split));
  vfx.meshes.spawn({
    kind: 'rock_chunk', palette: 'breacher', x, y: .14, z,
    vx: Math.cos(angle) * speed, vy: 2.8 + s * 3, vz: Math.sin(angle) * speed, gravity: 19, drag: 1.8,
    scale0: [length, size * .72, depth], scale1: [length * .87, size * .59, depth * .88],
    rotX: s * 1.57, rotY: angle + .42, rotZ: split * 1.31,
    spinX: (s - .5) * 14, spinY: 2 + s * 5, spinZ: (split - .5) * 10,
    life: .64 + .14 * s, delay, dissolveStart: .70, hdr: .98, midRgb: STEEL, coreRgb: BEVEL,
  });
}
