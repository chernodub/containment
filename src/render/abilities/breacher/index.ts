import type { AbilityEvent } from '../../../game/abilities/contract';
import type { ElementKit } from '../ElementKit';
import type { AbilityFrame, AbilityPresentation } from '../types';
import { UNIT } from '../types';
import { BRASS, drawFracture, drawShear, kickDust, throwSwarf } from '../../vfx/kineticMotion';
import { DECK_Y_BURST } from '../../vfx/core/VfxMotion';
import { StampKind, StampOrient } from '../../vfx/core/VfxStampPool';
import { bulwark, upsertBulwarkWall } from './Bulwark';
import { RailbreakerEffect } from './Railbreaker';
import { seismicSlam, upsertFaultLine } from './SeismicSlam';

export const BREACHER_LIMITS = Object.freeze({ walls: 8, fragments: 24 });

class BreacherPresentation implements AbilityPresentation {
  private ramX = 0;
  private ramZ = 0;
  private ramAngle = 0;
  private ramming = false;
  private readonly rail: RailbreakerEffect;
  constructor(private readonly kit: ElementKit) {
    this.rail = new RailbreakerEffect(kit);
  }

  hasLiveEffects(): boolean { return this.rail.live; }

  event(e: AbilityEvent, x: number, y: number): void {
    const vfx = this.kit.vfx;
    // These augments emit their own boon event at the authoritative point.
    if (!vfx || e.augment === 'impact-thruster' || e.augment === 'gravity-anchor') return;
    const wx = x / UNIT, wz = y / UNIT;
    switch (e.ability) {
      case 'bulwark': return bulwark(this.kit, e, wx, wz);
      case 'railbreaker': return this.rail.event(e, wx, wz);
      case 'seismic-slam': return seismicSlam(this.kit, e, wx, wz);
      case 'ram': break;
      default: return;
    }

    if (e.phase === 'dash-start') {
      this.ramming = true;
      this.ramX = wx;
      this.ramZ = wz;
      this.ramAngle = e.angle ?? 0;
      throwSwarf(vfx, wx, .19, wz, this.ramAngle + Math.PI, 11, 6, 1.38);
      kickDust(vfx, wx, wz, this.ramAngle + Math.PI, 1.58);
    } else if (e.phase === 'burst') {
      // A pinned body sheds hot metal, distinct from a normal shoulder check.
      vfx.emitImpact(wx, .66, wz, this.ramAngle, 'breacher', 'heavy', false);
      throwSwarf(vfx, wx, .46, wz, this.ramAngle + Math.PI, 8, 8.5, 2.8);
    } else if (e.phase === 'dash-end') {
      this.ramming = false;
      const ex = (e.targetX ?? x) / UNIT, ez = (e.targetY ?? y) / UNIT;
      const length = Math.hypot(ex - wx, ez - wz);
      if (length < .12) return;
      const a = Math.atan2(ez - wz, ex - wx), fx = Math.cos(a), fz = Math.sin(a);
      for (const side of [-1, 1]) {
        const ox = -fz * side * .52, oz = fx * side * .52;
        kickDust(vfx, ex + ox, ez + oz, a + side * 1.76, .93);
        throwSwarf(vfx, ex + ox, .18, ez + oz, a + side * 1.14, 5, 5.2, 1.02);
        drawFracture(vfx, wx + ox, wz + oz, a, length, .82, .64);
        drawShear(vfx, wx + ox, .26, wz + oz, a, length, 1.13, .29);
      }
      vfx.stamps.spawn({
        kind: StampKind.ShockCrescent, palette: 'breacher', orient: StampOrient.Deck,
        x: ex, y: DECK_Y_BURST, z: ez, rotation: -a, aspect: .68,
        scale0: 1.08, scale1: 2.82, life: .23, erodeStart: .25, hdr: .88,
      });
    }
  }

  update(frame: AbilityFrame): void {
    if (!frame.visible || !this.kit.vfx) return;
    if (this.rail.live) this.rail.update(frame);
    if (!frame.snapshot) return;
    const vfx = this.kit.vfx;

    // The prow follows actual dash motion. A blocked dash cannot send
    // a plate and its wake through a wall to the intended destination.
    if (this.ramming && frame.snapshot.dashing && frame.game) {
      const fx = Math.cos(this.ramAngle), fz = Math.sin(this.ramAngle);
      const x = frame.game.player.x / UNIT, z = frame.game.player.y / UNIT;
      vfx.upsertPersistentMesh('breacher-ram', {
        kind: 'shock_cone', palette: 'breacher', follow: true,
        x: x + fx * .91, y: .79, z: z + fz * .91, rotY: Math.atan2(fx, fz),
        scale: [1.32, 1.28, 1.54], midRgb: BRASS, hdr: 1.07,
        fadeInSec: .05, fadeOutSec: .09,
      });
      const trail = Math.hypot(x - this.ramX, z - this.ramZ);
      for (const side of [-1, 1]) {
        const ox = -fz * side, oz = fx * side;
        if (trail > .44 && !vfx.isLow) vfx.upsertPersistentStamp('breacher-slip:' + side, {
          kind: StampKind.RailShear, palette: 'breacher', orient: StampOrient.Deck, follow: true,
          x: .5 * (x + this.ramX) + ox * .63, y: .37, z: .5 * (z + this.ramZ) + oz * .63,
          rotation: -this.ramAngle, scale: 1.37, aspect: trail / 1.37,
          fadeInSec: .065, fadeOutSec: .12, hdr: .89, midRgb: BRASS,
        });
        vfx.upsertPersistentRibbon('breacher-wake:' + side, {
          palette: 'breacher', follow: true, x0: this.ramX + ox * .43, y0: .22, z0: this.ramZ + oz * .43,
          x1: x + ox * .9 + fx * .73, y1: .74, z1: z + oz * .9 + fz * .73,
          w0: .028, w1: .26, inkWidth: .09, hdr: 1.12, fadeInSec: .04, fadeOutSec: .23,
        });
      }
    }

    for (const d of frame.snapshot.deployables) {
      if (d.remainingMs > 0 && d.kind === 'barrier') upsertBulwarkWall(vfx, d);
    }
    for (const zone of frame.snapshot.zones) {
      if (zone.remainingMs > 0 && zone.purpose === 'fissure') upsertFaultLine(vfx, zone);
    }
  }

  clear(): void { this.ramming = false; this.rail.clear(); }
  dispose(): void { this.clear(); }
}

export function createBreacherPresentation(kit: ElementKit): AbilityPresentation {
  return new BreacherPresentation(kit);
}
