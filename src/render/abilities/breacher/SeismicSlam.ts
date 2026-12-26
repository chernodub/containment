import type { AbilityEvent, AbilityZoneSnapshot } from '../../../game/abilities/contract';
import type { ElementKit } from '../ElementKit';
import { UNIT } from '../types';
import type { VfxEngine } from '../../vfx/core/VfxEngine';
import { DECK_Y_BURST, DECK_Y_ZONE, hash1 } from '../../vfx/core/VfxMotion';
import { StampKind, StampOrient } from '../../vfx/core/VfxStampPool';
import { BEVEL, drawFracture, kickDust, STEEL, throwSwarf, tossPlate } from '../../vfx/kineticMotion';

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
  if (event.phase === 'cast') {
    const duration = Math.max(.1, (event.durationMs ?? 220) / 1000);
    const count = light ? 3 : 6;
    for (let i = 0; i < count; i++) {
      const a = angle + (i + .18) * Math.PI * 2 / count;
      const fx = Math.cos(a), fz = Math.sin(a);
      const reach = Math.min(vfx.casterVisibility.distance(coverRow, a) - .16,
        r * (echo ? .88 : .56) * (.8 + .2 * hash1(i + 8)));
      if (reach < .68) continue;
      if (echo) {
        drawFracture(vfx, x + fx * reach, z + fz * reach, a + Math.PI, reach, 1.5, duration, 0, coverRow);
      } else {
        const bow = Math.min(1.8, reach * .8);
        vfx.ribbons.bezierWhip(
          x + fx * reach, .09, z + fz * reach,
          x + fx * bow - fz * .42, .24, z + fz * bow + fx * .42,
          x + fx * .42, .42, z + fz * .42, 'breacher', .048, .17,
          duration * 1.08, light ? 3 : 5, .99, undefined, 0, .68, .28,
        );
      }
    }
    if (!light && !echo) kit.services?.distortion?.implode?.(x, z, r * .92, .004 * kit.flashIntensity, duration);
    return;
  }

  // Break the deck from inside out. The first strike throws heavy slabs,
  // then the smaller, delayed afterquake shears across the original cut.
  const count = (light ? 5 : 9) - (echo ? 2 : 0);
  const origin = angle + (echo ? .41 : -.06);
  for (let i = 0; i < count; i++) {
    const s = hash1(i + 21), a = origin + (i + .42 * s) * Math.PI * 2 / count;
    const fx = Math.cos(a), fz = Math.sin(a);
    const reach = Math.min(r * (.66 + .33 * hash1(i + 53)), vfx.casterVisibility.distance(coverRow, a) - .3);
    if (reach < .69) continue;
    const dist = reach * (echo ? .56 : .24 + s * .23);
    const delay = .018 * s;
    drawFracture(vfx, x + fx * .3, z + fz * .3, a, reach, 1.2 + s * .58, echo ? .56 : .82, delay, coverRow);
    tossPlate(vfx, x + fx * dist, z + fz * dist, a, (.48 + s * .72) * (echo ? .7 : 1), 2 + s * 4, delay);
    if (!light && !echo && i % 2 === 0) {
      // A detached chip falls behind the main slab to break up the rim.
      tossPlate(vfx, x + fx * dist * .74, z + fz * dist * .74, a + .43, .29 + .13 * s, 2.4, delay + .026);
    }
    throwSwarf(vfx, x + fx * .76, .2, z + fz * .76, a, 4, 10.8, .68, delay);
    kickDust(vfx, x + fx * reach * .51, z + fz * reach * .51, a, 1.36 + s * .64, .037 + delay);
    if (!light && i % 2 === 0) {
      // A broken rising lip of displaced air follows the debris, then shreds.
      const bend = r * (.62 + s * .22), spread = .27 + .16 * s;
      if (bend + .73 > vfx.casterVisibility.distance(coverRow, a) ||
          bend > vfx.casterVisibility.distance(coverRow, a - spread) ||
          bend > vfx.casterVisibility.distance(coverRow, a + spread)) continue;
      vfx.ribbons.bezierWhip(
        x + Math.cos(a - spread) * bend, .18, z + Math.sin(a - spread) * bend,
        x + fx * (bend + .73), .68, z + fz * (bend + .73),
        x + Math.cos(a + spread) * bend, .1, z + Math.sin(a + spread) * bend,
        'breacher', .25, .024, .28 + s * .06, 7, .93, undefined, .042 + delay, .38, .32,
      );
    }
  }
  vfx.stamps.spawn({
    kind: StampKind.ImpactStar, palette: 'breacher', coverRow, x, y: .44, z,
    scale0: r * .46, scale1: r * .86, rotation: origin,
    life: .19, erodeStart: .16, hdr: 1.08,
  });
  vfx.stamps.spawn({
    kind: StampKind.ShockRing, palette: 'breacher', coverRow, x, y: DECK_Y_BURST, z, orient: StampOrient.Deck,
    scale0: r * .34, scale1: r * 2.48, life: .35, erodeStart: .46, inkWidth: 0, hdr: 1.03,
  });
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
