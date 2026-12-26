import { StampKind, StampOrient } from './core/VfxStampPool';
import type { VfxEngine } from './core/VfxEngine';
import { VFX_PALETTE } from './core/VfxPalette';
import { keyHash01 } from './core/VfxMotion';
import { corona, upsertArcWire } from './ArcCurrent';

const ARC = VFX_PALETTE.arc;

/** The live simulation supplies the double's site and bearing. The local
 * current remains when Low omits the borrowed full skinned silhouette. */
export function upsertMirrorCharge(vfx: VfxEngine, x: number, z: number, angle: number): void {
  const phase = vfx.motionTime;
  corona(vfx, 'mirror:fold', x, .13, z, .51, .93, phase * 3.1, 4.12, .114, true, 10);
  if (!vfx.isLow) return;
  // On Low the same cast point is a small suspended prism, built from
  // four tapered bands in the existing batch instead of a skinned model.
  for (let i = 0; i < 2; i++) {
    const sign = i === 0 ? 1 : -1, w = sign * (.28 + Math.sin(phase * 3.8) * .054);
    const sx = x + w * Math.cos(angle + phase * .62), sz = z + w * Math.sin(angle + phase * .62);
    vfx.upsertPersistentRibbon(`mirror:lower:${i}`, {
      palette: 'arc', follow: true, x0: x, y0: .15, z0: z, x1: sx, y1: 1.02, z1: sz,
      w0: .04, w1: .19, u0: 0, u1: .62, capEnd: false, midRgb: ARC.shadow, coreRgb: ARC.mid,
      fadeInSec: .12, fadeOutSec: .17,
    });
    vfx.upsertPersistentRibbon(`mirror:upper:${i}`, {
      palette: 'arc', follow: true, x0: sx, y0: 1.02, z0: sz, x1: x, y1: 1.55, z1: z,
      w0: .19, w1: .01, u0: .62, u1: 1, capStart: false, midRgb: ARC.mid, coreRgb: ARC.accent,
      fadeInSec: .12, fadeOutSec: .17,
    });
  }
  vfx.upsertPersistentStamp('mirror:eye', {
    kind: StampKind.ImpactStar, palette: 'arc', follow: true, x, y: 1.05, z,
    scale: .58, rotation: phase, midRgb: ARC.accent, hdr: 1, fadeInSec: .12, fadeOutSec: .19,
  });
  vfx.upsertPersistentRibbon('mirror:aim', {
    palette: 'arc', follow: true, x0: x, y0: .91, z0: z,
    x1: x + .64 * Math.cos(angle), y1: 1.01, z1: z + .64 * Math.sin(angle),
    w0: .19, w1: .025, midRgb: ARC.mid, hdr: 1, fadeInSec: .12, fadeOutSec: .21,
  });
}

/** Ghost Gun is an aimed sentry. A grounded bearing and a horizontal
 * insulator form its barrel. The lens follows the barrel's actual target. */
export function upsertGhostGun(vfx: VfxEngine, key: string, x: number, z: number, tx: number, tz: number): void {
  const aim = Math.atan2(tz - z, tx - x);
  const a = Math.cos(aim), b = Math.sin(aim);
  const phase = vfx.motionTime;
  const height = .76 + .045 * Math.sin(phase * 3.9);
  vfx.upsertPersistentMesh(`${key}:plinth`, {
    kind: 'tactical_beacon', palette: 'arc', follow: true, x, y: 0, z,
    scale: [1.01, .62, 1.01], rotY: -aim, midRgb: ARC.shadow, coreRgb: ARC.mid, emissive: .16,
    fadeInSec: .19, fadeOutSec: .23,
  });
  vfx.upsertPersistentMesh(`${key}:barrel`, {
    kind: 'tesla_coil', palette: 'arc', follow: true, x: x - a * .22, y: height, z: z - b * .22,
    scale: [.54, 1.02, .54], rotY: -aim, rotZ: -Math.PI * .5, midRgb: ARC.shadow, coreRgb: ARC.accent, emissive: .27,
    fadeInSec: .15, fadeOutSec: .21,
  });
  vfx.upsertPersistentStamp(`${key}:lens`, {
    kind: StampKind.ImpactStar, palette: 'arc', follow: true,
    x: x + a * .77, y: height, z: z + b * .77, orient: StampOrient.Billboard,
    rotation: phase * 1.68, scale: .38 + .068 * Math.sin(phase * 5), midRgb: ARC.accent,
    hdr: 1.05, fadeInSec: .11, fadeOutSec: .12,
  });
  if (!vfx.isLow) corona(vfx, `${key}:charge`, x, .22, z, .45, .26, phase * 2.2, 3.42, .073, false);
}

/** A charged host leaks toward its visible neighbours. Only an actual
 * conduct event sends current all the way to another body. */
export function upsertHiveNode(
  vfx: VfxEngine, key: string, x: number, z: number, tx?: number, tz?: number, diagonal = false,
): void {
  const seed = keyHash01(key) * Math.PI * 2;
  const phase = vfx.motionTime * 2.6 + seed;
  if (!diagonal) corona(vfx, `${key}:synapse`, x, .61, z, .55, .4, phase, 2.98, .10, true, 6);
  if (tx === undefined || tz === undefined) return;
  const dx = tx - x, dz = tz - z, distance = Math.hypot(dx, dz);
  if (distance < .44) return;
  const swell = .5 + .5 * Math.sin(phase * 2.17 + .51 * Math.sin(phase));
  const reach = Math.min(distance * .38, (diagonal ? .68 : 1.02) + .62 * swell) / distance;
  const drift = .16 * Math.sin(3.21 * phase);
  upsertArcWire(vfx, key, x, z, x + (dx - dz * drift) * reach, z + (dz + dx * drift) * reach,
    .87, .62 + .64 * swell, diagonal ? .069 : .098, seed);
}

/** Shock carried by a launched body splits the slipstream into an angled
 * discharge. Each bend follows the same body, including on the last frame. */
export function upsertArcFlight(vfx: VfxEngine, key: string, x: number, z: number, angle: number, tail: number): void {
  const count = vfx.isLow ? 2 : 4;
  const a = Math.cos(angle), b = Math.sin(angle), phase = vfx.motionTime * 6.4;
  let ax = x - a * tail, az = z - b * tail, ay = .57;
  for (let i = 1; i <= count; i++) {
    const t = i / count, u = (i - 1) / count;
    const deflect = Math.sin(t * Math.PI) * Math.sin(phase + 2.4 * i) * tail * .13;
    const bx = x - a * tail * (1 - t) - b * deflect, bz = z - b * tail * (1 - t) + a * deflect;
    const by = .57 + .17 * t + deflect * .37;
    vfx.upsertPersistentRibbon(`${key}:arc:${i}`, {
      palette: 'arc', follow: true, x0: ax, y0: ay, z0: az, x1: bx, y1: by, z1: bz,
      w0: .05 + .15 * u, w1: .05 + .15 * t, u0: u, u1: t, capStart: i === 1, capEnd: i === count,
      midRgb: ARC.mid, coreRgb: ARC.accent, inkWidth: .065, hdr: 1.08, fadeInSec: .05, fadeOutSec: .1,
    });
    ax = bx; ay = by; az = bz;
  }
}
