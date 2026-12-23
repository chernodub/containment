import type { AbilityEvent } from '../../../game/abilities/contract';
import type { ElementKit } from '../ElementKit';
import type { AbilityFrame, AbilityPresentation } from '../types';
import { UNIT } from '../types';
import { StampKind, StampOrient } from '../../vfx/core/VfxStampPool';
import { RibbonOrient } from '../../vfx/core/VfxRibbonPool';
import { ParticleKind } from '../../vfx/core/VfxParticlePool';
import { DECK_Y_ZONE } from '../../vfx/core/VfxMotion';
import { drawPyroBurst, drawPyroCone, drawPyroCrown, drawPyroRelay, drawPyroZoneRim } from '../../vfx/pyroFx';

class PyroPresentation implements AbilityPresentation {
  private pulseClock = 0;
  private phase = 0;
  constructor(private readonly kit: ElementKit) {}

  event(e: AbilityEvent, x: number, y: number): void {
    const vfx = this.kit.vfx;
    if (!vfx) return;
    const wx = x / UNIT, wz = y / UNIT;
    const r = Math.max(1.2, (e.radius ?? 96) / UNIT);
    const angle = e.angle ?? 0;

    if (e.transformation === 'ember-relay' && e.targetX !== undefined && e.targetY !== undefined) {
      drawPyroRelay(vfx, wx, wz, e.targetX / UNIT, e.targetY / UNIT);
      return;
    }
    if (e.transformation === 'meltdown-core' && (e.phase === 'impact' || e.phase === 'burst')) {
      drawPyroCrown(vfx, wx, wz, Math.max(2.6, r), 3.1);
      this.kit.services?.distortion?.shockwave?.(wx, wz, Math.max(3.2, r * 1.4), 0.011 * this.kit.flashIntensity, 0.34);
      return;
    }

    if (e.ability === 'afterburn') {
      if (e.phase === 'dash-start') {
        const tx = (e.targetX ?? x + Math.cos(angle) * 140) / UNIT;
        const tz = (e.targetY ?? y + Math.sin(angle) * 140) / UNIT;
        vfx.emitDash(wx, wz, tx, tz, 'pyro');
        vfx.stamps.spawn({
          kind: StampKind.FlameLick, palette: 'pyro',
          x: wx, y: 0.46, z: wz, scale0: 0.8, scale1: 1.35, life: 0.24, overshoot: 1.25,
        });
      } else if (e.phase === 'impact' || e.phase === 'burst') {
        drawPyroBurst(vfx, wx, wz, r * 0.9, angle, false);
      }
      return;
    }

    if (e.ability === 'flashfire') {
      if (e.phase === 'cast') {
        vfx.stamps.spawn({
          kind: StampKind.ImpactStar, palette: 'pyro',
          x: wx + Math.cos(angle) * 0.35, y: 0.72, z: wz + Math.sin(angle) * 0.35,
          scale0: 0.48, scale1: 0.88, life: 0.09, overshoot: 1.22,
        });
      } else if (e.phase === 'impact' || e.phase === 'burst') {
        const range = Math.max(3.4, (e.length ?? e.radius ?? 165) / UNIT);
        const arc = e.arcRadians ?? (e.transformation === 'scorched-fan' ? 1.52 : 1.22);
        drawPyroCone(vfx, wx, wz, angle, range, arc);
        for (const t of e.targets ?? []) {
          vfx.stamps.spawn({
            kind: StampKind.ImpactStar, palette: 'pyro',
            x: t.x / UNIT, y: 0.68, z: t.y / UNIT,
            scale0: 0.62, scale1: 1.24, overshoot: 1.3, life: 0.14, hdr: 1.32,
          });
        }
        if (!this.kit.reducedMotion) {
          this.kit.services?.distortion?.heat?.(wx + Math.cos(angle) * 2.2, wz + Math.sin(angle) * 2.2, range * 0.85, 0.006 * this.kit.flashIntensity, 0.55);
        }
      }
      return;
    }

    if (e.ability === 'napalm-charge') {
      if (e.phase === 'cast') {
        const tx = (e.targetX ?? x + Math.cos(angle) * 160) / UNIT;
        const tz = (e.targetY ?? y + Math.sin(angle) * 160) / UNIT;
        const mx = (wx + tx) * 0.5, mz = (wz + tz) * 0.5;
        vfx.ribbons.bezierWhip(wx, 0.85, wz, mx, 2.25, mz, tx, 0.42, tz, 'pyro', 0.22, 0.08, 0.30, 8, 1.25, RibbonOrient.CameraFacing, 0, 0.28, 0.20);
        vfx.meshes.spawn({
          kind: 'ion_orb', palette: 'pyro',
          x: wx, y: 0.85, z: wz,
          vx: (tx - wx) * 3.1, vy: 4.4, vz: (tz - wz) * 3.1,
          gravity: 16.5, scale0: 0.45, scale1: 0.52,
          spinX: 9, spinZ: 7, life: 0.32, dissolveStart: 0.85, hdr: 1.25, emissive: 0.85,
        });
      } else if (e.phase === 'impact' || e.phase === 'burst') {
        vfx.emitExplosion(wx, 0.52, wz, Math.max(1.8, r), angle, 'pyro', {
          decal: true, chunks: false, distortion: !this.kit.reducedMotion, flameLicks: 5,
        });
        drawPyroZoneRim(vfx, wx, wz, r, 0.34, false, this.phase);
      }
      return;
    }

    if (e.ability === 'meltdown') {
      if (e.phase === 'cast' || e.phase === 'burst') {
        drawPyroCrown(vfx, wx, wz, Math.max(2.6, r), this.phase);
        if (!this.kit.reducedMotion) {
          this.kit.services?.distortion?.shockwave?.(wx, wz, Math.max(3.6, r * 1.45), 0.012 * this.kit.flashIntensity, 0.36);
        }
      } else if (e.phase === 'impact') {
        drawPyroBurst(vfx, wx, wz, r, angle, true);
      }
      return;
    }

    if (e.phase === 'cast' || e.phase === 'impact' || e.phase === 'burst') {
      drawPyroBurst(vfx, wx, wz, r, angle, e.phase === 'burst');
    }
  }

  update(frame: AbilityFrame): void {
    if (!frame.visible || !frame.snapshot || !this.kit.vfx) return;
    const vfx = this.kit.vfx;
    this.pulseClock += frame.dt;
    this.phase += frame.dt;
    if (this.pulseClock < 0.20) return;
    this.pulseClock = 0;

    for (const zone of frame.snapshot.zones) {
      if (zone.remainingMs <= 0) continue;
      if (zone.ability === 'meltdown') {
        drawPyroZoneRim(vfx, zone.x / UNIT, zone.y / UNIT, Math.max(1.8, zone.radius / UNIT), 0.26, true, this.phase);
      } else if (zone.ability === 'napalm-charge') {
        drawPyroZoneRim(vfx, zone.x / UNIT, zone.y / UNIT, Math.max(1.4, zone.radius / UNIT), 0.26, false, this.phase);
      } else if (zone.ability === 'afterburn') {
        const x0 = zone.x / UNIT, z0 = zone.y / UNIT;
        const x1 = zone.shape === 'strip' ? zone.x2 / UNIT : x0;
        const z1 = zone.shape === 'strip' ? zone.y2 / UNIT : z0;
        const steps = zone.shape === 'strip' ? 3 : 1;
        for (let i = 0; i < steps; i++) {
          const t = steps === 1 ? 0.5 : i / (steps - 1);
          const px = x0 + (x1 - x0) * t, pz = z0 + (z1 - z0) * t;
          vfx.stamps.spawn({
            kind: StampKind.TacticalZone, palette: 'pyro',
            x: px, y: DECK_Y_ZONE, z: pz,
            scale0: Math.max(1.0, (zone.width || zone.radius) / UNIT * 1.4),
            scale1: Math.max(1.05, (zone.width || zone.radius) / UNIT * 1.48),
            life: 0.24, orient: StampOrient.Deck, erodeStart: 0.5, inkWidth: 0.068,
          });
          vfx.stamps.spawn({
            kind: StampKind.FlameLick, palette: 'pyro',
            x: px, y: 0.34, z: pz, vy: 0.65,
            scale0: 0.48, scale1: 0.78, life: 0.24, erodeStart: 0.35, inkWidth: 0.068,
          });
          vfx.particles.spawn({
            kind: ParticleKind.Ember, palette: 'pyro',
            x: px, y: 0.26, z: pz, vx: 0, vy: 1.7, vz: 0, size: 0.075, life: 0.28, drag: 1.4,
          });
        }
      } else if (zone.ability === 'flashfire') {
        this.kit.zoneRing(zone.x / UNIT, zone.y / UNIT, zone.radius / UNIT, 'pyro', 0.24);
      }
    }
  }

  clear(): void { this.pulseClock = 0; this.phase = 0; }
  dispose(): void {}
}

export function createPyroPresentation(kit: ElementKit): AbilityPresentation {
  return new PyroPresentation(kit);
}
