import type { AbilityEvent, AbilityZoneSnapshot } from '../../../game/abilities/contract';
import type { ElementKit } from '../ElementKit';
import { UNIT } from '../types';
import type { VfxEngine } from '../../vfx/core/VfxEngine';
import { DECK_Y_BURST, DECK_Y_ZONE, hash1 } from '../../vfx/core/VfxMotion';
import { StampKind, StampOrient } from '../../vfx/core/VfxStampPool';
import { BEVEL, drawFracture, kickDust, STEEL, throwSwarf, tossPlate } from '../../vfx/kineticMotion';

// A through-crack, a short break on the far lip and six tributaries. The
// starts overlap the parent cut so its ragged edge can wander under the fork.
// Endpoints are fractions of the native radius, in the aiming frame.
const FRACTURES = [
  // Start XZ     End XZ       width   onset   debris at   slab
  [   0,    0,    .93, -.28,    2.36,     0,      .29,    1.15],
  [   0,    0,   -.76,  .52,    1.94,  .014,      .58,     .93],
  [   0,    0,   -.21, -.57,    1.48,  .033,      .47,     .56],
  [ .39, -.08,    .53, -.75,    1.24,  .066,      .23,     .81],
  [-.23,   .2,   -.93, -.07,    1.03,  .053,      .49,     .44],
  [  .2,  -.1,    .49,  .55,    1.31,  .041,      .64,     .61],
  [-.49,  .27,   -.27,  .89,     .87,  .104,      .26,     .37],
  [-.06, -.24,   -.66, -.53,     .89,  .086,      .44,       0],
  [  .4, -.39,    .74, -.47,     .61,  .115,      .58,       0],
] as const;

export function seismicSlam(kit: ElementKit, event: AbilityEvent, x: number, z: number): void {
  const vfx = kit.vfx!;
  const angle = event.angle ?? 0, r = (event.radius ?? 190) / UNIT;
  const echo = event.transformation === 'afterquake';
  const light = vfx.isLow || vfx.isReducedMotion;
  if (event.transformation === 'fault-line') {
    // A pulse is three adjacent vents down one fault, never three extra slams.
    if (event.phase !== 'burst') return;
    throwSwarf(vfx, x, .14, z, angle, 6, 3.1, Math.PI * 2);
    if (!light) kickDust(vfx, x, z, angle, .72);
    return;
  }
  if (event.phase !== 'cast' && event.phase !== 'impact' && event.phase !== 'burst') return;
  const coverRow = vfx.casterVisibility.burst(x, z, r, vfx.elapsedTime);
  const mirror = hash1(x * 13 + z * 7) < .5 ? -1 : 1;
  const origin = angle + (echo ? .68 : -.06);
  const c = Math.cos(origin), s = Math.sin(origin);
  if (event.phase === 'cast') {
    const duration = Math.max(.1, (event.durationMs ?? 220) / 1000);
    // Air draws in along the three seams that will open under the rig.
    for (let i = 0; i < 3; i++) {
      const [, , dx, dz, width, lag] = FRACTURES[i];
      const a = origin + Math.atan2(dz * mirror, dx);
      const fx = Math.cos(a), fz = Math.sin(a);
      const reach = Math.min(vfx.casterVisibility.distance(coverRow, a) - .16,
        r * Math.hypot(dx, dz) * (echo ? .88 : .64));
      if (reach < .68) continue;
      if (echo) {
        drawFracture(vfx, x + fx * reach, z + fz * reach, a + Math.PI, reach, width * .54, duration - lag, lag, coverRow);
        continue;
      }
      const bow = Math.min(.66, reach * .19) * (i === 1 ? -mirror : mirror);
      const mx = x + fx * reach * .45 - fz * bow, mz = z + fz * reach * .45 + fx * bow;
      if (!vfx.casterVisibility.contains(coverRow, mx, mz)) continue;
      vfx.ribbons.bezierWhip(
        x + fx * reach, .09, z + fz * reach,
        mx, .16 + .14 * i, mz,
        x + fx * .42, .42, z + fz * .42, 'breacher', .035, .078 * width,
        duration - lag, light ? 3 : 5, .99, undefined, lag, .68, .28,
      );
    }
    if (!light && !echo) kit.services?.distortion?.implode?.(x, z, r * .92, .004 * kit.flashIntensity, duration);
    return;
  }

  const count = (light ? 5 : FRACTURES.length) - (echo ? 2 : 0);
  for (let i = 0; i < count; i++) {
    const [sx, sz, ex, ez, width, lag, at, slab] = FRACTURES[i];
    const ax = x + r * (c * sx - s * sz * mirror), az = z + r * (s * sx + c * sz * mirror);
    const a = origin + Math.atan2((ez - sz) * mirror, ex - sx);
    const fx = Math.cos(a), fz = Math.sin(a);
    let reach = r * Math.hypot(ex - sx, ez - sz);
    // A fork can run across a cover shadow even when both ends are clear.
    // Trim it at the first shadow. The shared field clips its rough edges.
    if (i < 3) {
      reach = Math.min(reach, vfx.casterVisibility.distance(coverRow, a) - .2);
    } else if (coverRow) {
      const steps = Math.ceil(reach / .25);
      for (let j = 0; j <= steps; j++) {
        const d = reach * j / steps;
        if (vfx.casterVisibility.contains(coverRow, ax + fx * d, az + fz * d)) continue;
        reach = d - .25;
        break;
      }
    }
    if (reach < .56) continue;
    const life = (echo ? .36 : .52) + width * (echo ? .08 : .13);
    const delay = lag * (echo ? .7 : 1);
    drawFracture(vfx, ax, az, a, reach, width * (echo ? .78 : 1), life, delay, coverRow);

    // Time each heave to the advancing hot edge, then split the broken
    // plate sideways. Fine ends shed sparks without lifting another slab.
    const lift = delay + life * (at - .08) / 4.8;
    const px = ax + fx * reach * at, pz = az + fz * reach * at;
    const side = i % 2 ? -mirror : mirror;
    const scatter = a + side * (.42 + .79 * hash1(i + 31));
    throwSwarf(vfx, px, .2, pz, scatter, 4, 6.5 + width * 1.9, .95, lift);
    if (!slab) continue;
    const mass = slab * (echo ? .7 : 1);
    tossPlate(vfx, px, pz, scatter, mass, 1.8 + 1.9 * slab, lift);
    if (!light && !echo && i < 4) {
      const chips = i === 3 ? 1 : 2;
      for (let j = 0; j < chips; j++) {
        const offset = (j ? -.33 : .41) * mass;
        const cx = px + fx * offset, cz = pz + fz * offset;
        if (!vfx.casterVisibility.contains(coverRow, cx, cz)) continue;
        tossPlate(vfx, cx, cz, a + side * (j ? -.82 : .18), mass * (j ? .28 : .46), j ? 4.6 : 2.8, lift + .024 + j * .018);
      }
    }
    if (i < count - 1) kickDust(vfx, px, pz, scatter, .82 + mass * 1.08, lift + .02);
    if (!light && i < 4) {
      // A torn amber spray follows the ejecta up and away from the split.
      const tx = Math.cos(scatter) * (1.1 + mass), tz = Math.sin(scatter) * (1.1 + mass);
      if (!vfx.casterVisibility.contains(coverRow, px + tx, pz + tz)) continue;
      vfx.ribbons.bezierWhip(
        px, .13, pz, px + tx * .3, .46 + .83 * mass, pz + tz * .3,
        px + tx, .32 + .44 * mass, pz + tz,
        'breacher', .15 * mass, .018, .2 + mass * .07, 6, .9, undefined, lift, .38, .32,
      );
    }
  }
  vfx.stamps.spawn({
    kind: StampKind.ImpactStar, palette: 'breacher', coverRow, x, y: .44, z,
    scale0: r * .46, scale1: r * .86, rotation: origin,
    life: .19, erodeStart: .16, hdr: 1.08,
  });
  // Two uneven plumes of pulverised deck blow off the long split. The
  // pressure shader puts the crest at .79 of each stamp's half extent.
  for (let i = 0; i < 2; i++) {
    vfx.stamps.spawn({
      kind: StampKind.ShockCrescent, palette: 'breacher', coverRow, x, y: DECK_Y_BURST, z, orient: StampOrient.Deck,
      scale0: r * .34, scale1: r * 2 / .79, rotation: -origin - mirror * (i ? 2.62 : -.27),
      life: i ? .29 : .35, delay: i ? .027 : 0, erodeStart: .04, inkWidth: 0, hdr: i ? .53 : .74,
      midRgb: [.56, .26, .084], coreRgb: [1, .76, .43],
    });
  }
  if (!vfx.isReducedMotion) kit.services?.distortion?.shockwave?.(x, z, r * 1.22, .005 * kit.flashIntensity, .34);
}

export function upsertFaultLine(vfx: VfxEngine, zone: AbilityZoneSnapshot): void {
  const x = zone.x / UNIT, z = zone.y / UNIT;
  const dx = (zone.x2 - zone.x) / UNIT, dz = (zone.y2 - zone.y) / UNIT;
  const length = Math.hypot(dx, dz);
  if (length < .08) return;
  const key = 'breacher-fault:' + zone.id, angle = Math.atan2(dz, dx);
  const width = Math.max(.5, zone.width / UNIT);
  vfx.upsertPersistentStamp(key, {
    kind: StampKind.DeckFault, palette: 'breacher', orient: StampOrient.Deck,
    x: x + dx * .5, y: DECK_Y_ZONE, z: z + dz * .5, scale: width * 1.26,
    aspect: length / (width * 1.26), rotation: -angle, hdr: 1.06, fadeInSec: .085, fadeOutSec: .36,
  });
  const n = Math.min(vfx.isLow ? 2 : 6, Math.floor(length / 1.1));
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1;
    const t = (i + .32 + hash1(i + 28) * .36) / n;
    const offset = side * width * (.13 + hash1(i + 12) * .11);
    const lift = .5 + .5 * Math.cos(vfx.motionTime * 4.1 - t * 9.8);
    vfx.upsertPersistentMesh(key + ':lip' + i, {
      kind: 'rock_chunk', palette: 'breacher',
      x: x + dx * t - dz / length * offset, y: .044 + lift * .052, z: z + dz * t + dx / length * offset,
      rotY: -angle, rotX: side * (.52 + .23 * lift), rotZ: .23 * side,
      scale: [1.32, .85, .78], midRgb: STEEL, coreRgb: BEVEL, hdr: .94 + .14 * lift,
      fadeInSec: .09 + .24 * t, fadeOutSec: .24,
    });
  }
}
