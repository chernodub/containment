import type { AbilityEvent } from '../../../game/abilities/contract';
import type { ElementKit } from '../ElementKit';
import type { AbilityFrame, AbilityPresentation } from '../types';
import { UNIT } from '../types';
import { StampKind, StampOrient } from '../../vfx/core/VfxStampPool';
import { RibbonOrient } from '../../vfx/core/VfxRibbonPool';
import { DECK_Y_BURST } from '../../vfx/core/VfxMotion';
import {
  drawPyroBurst, drawPyroCone, drawPyroCrown, drawPyroRelay, drawPyroZoneRim,
} from '../../vfx/pyroFx';
import { upsertAfterburn, upsertMeltdown, upsertPyroZoneRim } from '../../vfx/pyroFields';

class PyroPresentation implements AbilityPresentation {
  private phase = 0;
  constructor(private readonly kit: ElementKit) {}

  event(e: AbilityEvent, x: number, y: number): void {
    const vfx = this.kit.vfx;
    if (!vfx) return;
    const wx = x / UNIT, wz = y / UNIT;
    const r = Math.max(0.55, (e.radius ?? 96) / UNIT);
    const angle = e.angle ?? 0;

    if (e.transformation === 'ember-relay' && e.targetX !== undefined && e.targetY !== undefined) {
      drawPyroRelay(vfx, wx, wz, e.targetX / UNIT, e.targetY / UNIT);
      return;
    }

    if (e.ability === 'afterburn') {
      if (e.phase === 'dash-start') {
        const tx = (e.targetX ?? x + Math.cos(angle) * 195) / UNIT;
        const tz = (e.targetY ?? y + Math.sin(angle) * 195) / UNIT;
        vfx.emitDash(wx, wz, tx, tz, 'pyro');
        for (const side of [-1, 1]) {
          vfx.stamps.spawn({
            kind: StampKind.FlameLick, palette: 'pyro', orient: StampOrient.Deck,
            x: wx - Math.sin(angle) * side * 0.31, y: DECK_Y_BURST, z: wz + Math.cos(angle) * side * 0.31,
            scale0: 0.84, scale1: 2.45, aspect: 0.47, rotation: Math.PI / 2 - angle + side * 0.16,
            vx: -Math.cos(angle) * 2.1, vz: -Math.sin(angle) * 2.1, life: 0.32, hdr: 1.08,
          });
        }
      } else if (e.phase === 'dash-end' && e.targetX !== undefined && e.targetY !== undefined) {
        // The dash may end early at a wall. Only ignite the actual landing.
        drawPyroBurst(vfx, e.targetX / UNIT, e.targetY / UNIT, 1.28, angle);
      }
      return;
    }

    if (e.ability === 'flashfire') {
      // A burst is a consumed burn at one victim. The auxiliary fan receipt
      // points to the new pool. Only the primary impact owns the cone.
      if (e.phase === 'burst') {
        drawPyroBurst(vfx, wx, wz, r, angle, true);
      } else if (e.phase === 'impact' && e.transformation === 'scorched-fan') {
        drawPyroZoneRim(vfx, (e.targetX ?? x) / UNIT, (e.targetY ?? y) / UNIT, r, 0.34, false, this.phase);
      } else if (e.phase === 'impact') {
        const range = Math.max(1.0, (e.length ?? 300) / UNIT);
        drawPyroCone(vfx, wx, wz, angle, range, e.arcRadians ?? 1.22);
        const targets = e.targets ?? [];
        for (let i = 0; i < Math.min(this.kit.low ? 2 : 4, targets.length); i++) {
          const t = targets[i];
          vfx.stamps.spawn({
            kind: StampKind.ImpactStar, palette: 'pyro',
            x: t.x / UNIT, y: 0.68, z: t.y / UNIT,
            scale0: 0.42, scale1: 0.92, overshoot: 1.06, life: 0.18, hdr: 1.08,
          });
        }
        if (!this.kit.reducedMotion) {
          this.kit.services?.distortion?.heat?.(wx + Math.cos(angle) * range * 0.55, wz + Math.sin(angle) * range * 0.55, range * 0.65, 0.004 * this.kit.flashIntensity, 0.46);
        }
      }
      return;
    }

    if (e.ability === 'napalm-charge') {
      if (e.phase === 'cast') {
        const tx = (e.targetX ?? x + Math.cos(angle) * 160) / UNIT;
        const tz = (e.targetY ?? y + Math.sin(angle) * 160) / UNIT;
        const flight = Math.max(0.09, (e.durationMs ?? 150) / 1000);
        const peak = this.kit.reducedMotion ? 1.05 : 2.36;
        vfx.ribbons.bezierWhip(wx, 0.85, wz, (wx + tx) * 0.5, peak, (wz + tz) * 0.5, tx, 0.27, tz,
          'pyro', 0.08, 0.24, flight * 1.52, this.kit.low ? 6 : 12, 1.08, RibbonOrient.CameraFacing, 0, 0.66, 0.21);
        if (!this.kit.reducedMotion) {
          // A quadratic arc with the same control point and arrival time as the trail.
          vfx.meshes.spawn({
            kind: 'ion_orb', palette: 'pyro', x: wx, y: 0.85, z: wz,
            vx: (tx - wx) / flight, vy: 2 * (peak - 0.85) / flight, vz: (tz - wz) / flight,
            gravity: 2 * (2 * peak - 0.85 - 0.27) / (flight * flight),
            scale0: 0.36, scale1: 0.45, spinX: 6, spinZ: 5, life: flight, dissolveStart: 0.90,
            hdr: 1.10, emissive: 0.82,
          });
        }
      } else if (e.phase === 'burst') {
        // The simulation emits one burst per landing, then an impact at the
        // caster. Replaying the impact would light the marine's feet as well.
        const triplet = e.transformation === 'napalm-triplet';
        vfx.emitExplosion(wx, 0.46, wz, r * 0.88, angle, 'pyro', {
          decal: false, chunks: false, distortion: !triplet && !this.kit.reducedMotion, flameLicks: triplet ? 2 : 4,
        });
        drawPyroZoneRim(vfx, wx, wz, r, 0.36, false, this.phase);
      }
      return;
    }

    if (e.ability === 'meltdown') {
      // Cast and impact resolve together. Kills ignite a smaller secondary
      // burst, while only Meltdown Core detonates at the full fuse radius.
      const core = e.transformation === 'meltdown-core';
      if (e.phase === 'impact' || (core && e.phase === 'burst')) {
        drawPyroCrown(vfx, wx, wz, r, this.phase, core);
        if (!this.kit.reducedMotion) {
          this.kit.services?.distortion?.shockwave?.(wx, wz, r * 1.2, 0.007 * this.kit.flashIntensity, 0.36);
        }
      } else if (e.phase === 'burst') {
        drawPyroBurst(vfx, wx, wz, r, angle, true);
      }
    }
  }

  update(frame: AbilityFrame): void {
    const vfx = this.kit.vfx;
    if (!frame.visible || !frame.snapshot || !vfx) return;
    const previous = this.phase;
    this.phase += frame.dt * (this.kit.reducedMotion ? 0.35 : 1);
    // Stagger the embers by zone. Missed frames never queue a catch-up burst.
    const rate = this.kit.low ? 5 : 10;
    for (const zone of frame.snapshot.zones) {
      if (zone.element !== 'pyro' || zone.remainingMs <= 0) continue;
      const x = zone.x / UNIT, z = zone.y / UNIT, r = zone.radius / UNIT;
      const offset = zone.id * 0.618;
      const spark = Math.floor(previous * rate + offset) !== Math.floor(this.phase * rate + offset);
      const cooling = Math.min(1, zone.remainingMs / 390);
      if (zone.ability === 'meltdown') {
        const fuse = zone.purpose === 'core' ? 1 - zone.remainingMs / Math.max(1, zone.durationMs) : undefined;
        upsertMeltdown(vfx, `pyro-meltdown:${zone.id}`, x, z, r, this.phase, spark, cooling, fuse);
      } else if (zone.ability === 'napalm-charge' || zone.ability === 'flashfire') {
        const site = zone.ability === 'napalm-charge' ? 'napalm' : 'fan';
        upsertPyroZoneRim(vfx, `pyro-${site}:${zone.id}`, x, z, r, site, this.phase, spark, cooling);
      } else if (zone.ability === 'afterburn') {
        upsertAfterburn(vfx, `pyro-afterburn:${zone.id}`, x, z, zone.x2 / UNIT, zone.y2 / UNIT,
          Math.max(0.7, zone.width / UNIT), this.phase, spark, cooling);
      }
    }
  }

  clear(): void { this.phase = 0; }
  dispose(): void {}
}

export function createPyroPresentation(kit: ElementKit): AbilityPresentation {
  return new PyroPresentation(kit);
}
