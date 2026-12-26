import { Vector3 } from 'three';
import type { AbilityEvent } from '../../../game/abilities/contract';
import type { ElementKit } from '../ElementKit';
import { UNIT, type AbilityFrame } from '../types';
import { emitCastPulse } from '../../lighting/CastPulse';
import { DECK_Y_BURST, hash1 } from '../../vfx/core/VfxMotion';
import { StampKind, StampOrient } from '../../vfx/core/VfxStampPool';
import { VFX_PALETTE } from '../../vfx/core/VfxPalette';
import { BEVEL, drawFracture, drawShear, kickDust, throwSwarf } from '../../vfx/kineticMotion';

const SIDES = [-1, 1] as const;

/** The world pose is solved after event dispatch. Hold one Overdrive phase
 * until that pose, so both the coils and the release stay on the gun. */
export class RailbreakerEffect {
  private readonly socket = new Vector3();
  private action?: AbilityEvent;
  private x = 0;
  private z = 0;
  private elapsed = 0;
  private reach = 0;
  private first = true;

  constructor(private readonly kit: ElementKit) {}
  get live(): boolean { return !!this.action; }
  clear(): void { this.action = undefined; }

  event(event: AbilityEvent, x: number, z: number): void {
    if (event.phase === 'link') {
      // The native link lists exactly which bodies were pierced, including
      // victims killed on this frame. Throw the contact splinters sideways.
      const vfx = this.kit.vfx!;
      const angle = event.angle ?? 0;
      const fx = Math.cos(angle), fz = Math.sin(angle), ids = event.targetIds ?? [];
      const count = Math.min(ids.length, vfx.isLow || vfx.isReducedMotion ? 3 : 7);
      for (let i = 0; i < count; i++) {
        const actor = this.kit.services?.statusActor?.(ids[i]);
        if (!actor) continue;
        const p = actor.root.position, side = (p.z - z) * fx - (p.x - x) * fz < 0 ? -1 : 1;
        throwSwarf(vfx, p.x, .68 * actor.height, p.z, angle + side * 1.35, 7, 11, 1.04);
      }
    } else if (event.phase === 'cast' || event.phase === 'impact' || event.phase === 'burst') {
      this.action = event;
      this.x = x;
      this.z = z;
      this.elapsed = 0;
      this.first = true;
    }
  }

  update(frame: AbilityFrame): void {
    const event = this.action;
    if (!event) return;
    const x = this.x, z = this.z, angle = event.angle ?? 0;
    const fx = Math.cos(angle), fz = Math.sin(angle);
    const range = (event.length ?? 900) / UNIT, width = (event.width ?? 72) / UNIT;
    const vfx = this.kit.vfx!;
    if (this.first) this.reach = vfx.casterVisibility.clearLength(x, z, fx, fz, range);
    const length = this.reach;
    const tx = x + fx * length, tz = z + fz * length;
    const muzzle = this.kit.services?.marineMuzzle?.(this.socket);
    // Off-axis or displaced poses (e.g. a movement cut) cannot relocate
    // the shot. Use the confirmed origin until the receiver is in the lane.
    const forward = muzzle ? (muzzle.x - x) * fx + (muzzle.z - z) * fz : 0;
    const usable = muzzle && muzzle.y > .25 && muzzle.y < 3 && forward > .14 && forward < Math.min(2.4, length) &&
      Math.abs((muzzle.z - z) * fx - (muzzle.x - x) * fz) < width * .39;
    const offset = Math.min(.94, length * .56);
    const mx = usable ? muzzle.x : x + fx * offset;
    const mz = usable ? muzzle.z : z + fz * offset;
    const my = usable ? muzzle.y : .94;

    if (event.phase === 'cast') {
      const life = Math.max(.12, (event.durationMs ?? 250) / 1000);
      const slot = frame.snapshot?.slots?.overdrive;
      this.elapsed += frame.dt;
      const remaining = slot?.id === 'railbreaker' ? slot.castRemainingMs / 1000 : life - this.elapsed;
      if (remaining <= 0) { this.clear(); return; }
      if (this.first && !this.kit.reducedMotion) {
        this.kit.services?.distortion?.implode?.(mx, mz, 2.4, .0035 * this.kit.flashIntensity, life);
      }
      this.first = false;
      this.charge(mx, my, mz, tx, tz, Math.max(0, 1 - remaining / life));
      return;
    }
    this.clear();
    // Only the luminous streak begins at the muzzle. The scar follows the
    // resolved corridor, and both strokes land on the same distant endpoint.
    drawFracture(vfx, x + fx * offset, z + fz * offset, angle, length - offset, width * .74, .88);
    release(this.kit, mx, my, mz, tx, tz, width);
    if (length < range) {
      // A compact recoil fan marks where the leading edge hits the hull.
      const delay = length * .0032;
      vfx.stamps.spawn({
        kind: StampKind.ImpactStar, palette: 'breacher', x: tx, y: my, z: tz,
        scale0: .68, scale1: 2.28, rotation: -angle, life: .19, delay,
        erodeStart: .18, hdr: 1.08,
      });
      for (const side of SIDES) {
        throwSwarf(vfx, tx, my, tz, angle + side * 2.39, 8, 11, 1.04, delay);
      }
    }
  }

  private charge(mx: number, my: number, mz: number, tx: number, tz: number, t: number): void {
    const vfx = this.kit.vfx!;
    const reach = Math.hypot(tx - mx, tz - mz);
    if (reach < .08) return;
    const fx = (tx - mx) / reach, fz = (tz - mz) / reach;
    const extent = Math.min(1, .27 + 2.2 * t);
    vfx.upsertPersistentRibbon('rail:pilot', {
      palette: 'breacher', follow: true, x0: mx, y0: my, z0: mz,
      x1: mx + fx * reach * extent, y1: my, z1: mz + fz * reach * extent,
      w0: .059 + t * .052, w1: .028, inkWidth: .08, hdr: .89, fadeInSec: .05, fadeOutSec: .08,
    });
    vfx.upsertPersistentStamp('rail:prime', {
      kind: StampKind.ImpactStar, palette: 'breacher', follow: true, x: mx, y: my, z: mz,
      scale: 1.82 - .76 * t, rotation: .48 * t, hdr: 1 + .21 * t, fadeInSec: .06, fadeOutSec: .07,
    });

    // Each coil travels from a wide forward arc into a narrow throat.
    const n = vfx.isLow || vfx.isReducedMotion ? 4 : 7;
    const depth = Math.min(reach, (vfx.isReducedMotion ? 1.45 : 3.12) * (1 - .67 * t * t));
    for (const side of SIDES) {
      let x0 = mx, y0 = my, z0 = mz;
      const key = 'rail:coil:' + side + ':';
      for (let i = 1; i <= n; i++) {
        const u = i / n, bow = Math.sin(u * Math.PI);
        const offset = side * (.36 * u + .74 * bow) * (1 - t * .51);
        const x1 = mx + fx * depth * u - fz * offset;
        const y1 = my + .34 * bow - .32 * u;
        const z1 = mz + fz * depth * u + fx * offset;
        vfx.upsertPersistentRibbon(key + i, {
          palette: 'breacher', follow: true, x0: x1, y0: y1, z0: z1, x1: x0, y1: y0, z1: z0,
          u0: 1 - u, u1: 1 - (i - 1) / n, w0: .19 - .156 * u, w1: .19 - .156 * (i - 1) / n,
          capStart: i === n, capEnd: i === 1, inkWidth: .11, hdr: .92 + t * .18,
          fadeInSec: .074, fadeOutSec: .07,
        });
        x0 = x1; y0 = y1; z0 = z1;
      }
    }
  }
}

function release(kit: ElementKit, mx: number, my: number, mz: number, tx: number, tz: number, width: number): void {
  const vfx = kit.vfx!;
  const length = Math.hypot(tx - mx, tz - mz), angle = Math.atan2(tz - mz, tx - mx);
  const fx = Math.cos(angle), fz = Math.sin(angle);
  const quiet = vfx.isReducedMotion, light = vfx.isLow || quiet;
  if (length < .08) return;
  drawShear(vfx, mx, my, mz, angle, length, width * 1.58, quiet ? .34 : .46);
  const flash = Math.min(.9, length * .45);
  vfx.stamps.spawn({
    kind: StampKind.MuzzleFlare, palette: 'breacher', x: mx + fx * flash, y: my, z: mz + fz * flash,
    orient: StampOrient.Deck, rotation: -angle, scale0: 1.8, scale1: 2.8, aspect: 1.42,
    life: .19, erodeStart: .24, hdr: 1.08,
  });

  // Longitudinal spacing is deliberately uneven, densest at the breech
  // where the first few metres fill the visible play area.
  const fronts = Math.min(light ? 3 : 6, Math.floor(length / 1.9));
  for (let i = 0; i < fronts; i++) {
    const t = i / fronts;
    const dist = 1.8 + (length - 1.8) * Math.pow(t, 1.58);
    const px = mx + fx * dist, pz = mz + fz * dist;
    const delay = dist * .0032;
    for (const side of SIDES) {
      const rx = -fz * side, rz = fx * side;
      const size = (.76 + hash1(39 + i * 7 + side) * .46) * width * (quiet ? .52 : .86);
      const wake = size * (.64 + .13 * side);
      vfx.ribbons.bezierWhip(
        px, my, pz,
        px + rx * size - fx * .24, my + .61, pz + rz * size - fz * .24,
        px + rx * size - fx * wake, .24, pz + rz * size - fz * wake,
        'breacher', .19, .028, .32 + .035 * side, light ? 4 : 7, 1.05, undefined,
        delay, .39, .2,
      );
      if (!light) {
        const run = Math.min(3.2, length - dist);
        vfx.ribbons.segment({
          palette: 'breacher', x0: px + rx * .8, y0: DECK_Y_BURST, z0: pz + rz * .8,
          x1: px + rx * (size + .2) + fx * run, y1: .57, z1: pz + rz * (size + .2) + fz * run,
          w0: .105, w1: .02, life: .29, delay: delay + .012, capStart: true, capEnd: true,
          headDurationFrac: .42, tailStartFrac: .28, inkWidth: .09, midRgb: BEVEL,
        });
        kickDust(vfx, px + rx * .54, pz + rz * .54, angle + side * 1.28, .76 + .31 * t, delay + .06);
      }
      throwSwarf(vfx, px, .62, pz, angle + side * .49, 4, 13, .78, delay);
    }
  }
  for (const side of SIDES) {
    const px = mx - fz * side * .55, pz = mz + fx * side * .55;
    kickDust(vfx, px, pz, angle + side * 2.4, 1.42, .036);
    throwSwarf(vfx, px, .89, pz, angle + side * 2.42, 7, 7, 1.25);
  }
  const bounce = Math.min(length, 4);
  emitCastPulse(mx + fx * bounce, mz + fz * bounce, 5.3, VFX_PALETTE.breacher.lightHex, .36 * kit.flashIntensity, .32, vfx.isLow);
  if (!quiet) kit.services?.distortion?.shockwave?.(mx, mz, 3.8, .0036 * kit.flashIntensity, .29);
}
