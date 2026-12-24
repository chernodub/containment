import type { AbilityEvent } from '../../../game/abilities/contract';
import type { ElementKit } from '../ElementKit';
import type { AbilityFrame, AbilityPresentation } from '../types';
import { UNIT } from '../types';
import { StampKind, StampOrient } from '../../vfx/core/VfxStampPool';
import { RibbonOrient } from '../../vfx/core/VfxRibbonPool';
import { ParticleKind } from '../../vfx/core/VfxParticlePool';
import { DECK_Y_DECAL } from '../../vfx/core/VfxMotion';
import { drawPyroBurst, drawPyroCone, drawPyroCrown, drawPyroRelay, drawPyroZoneRim, upsertPyroZoneRim } from '../../vfx/pyroFx';

class PyroPresentation implements AbilityPresentation {
  private emberClock = 0;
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
      this.kit.services?.distortion?.shockwave?.(wx, wz, Math.max(3.2, r * 1.4), 0.008 * this.kit.flashIntensity, 0.34);
      return;
    }

    if (e.ability === 'afterburn') {
      if (e.phase === 'dash-start') {
        const tx = (e.targetX ?? x + Math.cos(angle) * 140) / UNIT;
        const tz = (e.targetY ?? y + Math.sin(angle) * 140) / UNIT;
        vfx.emitDash(wx, wz, tx, tz, 'pyro');
        vfx.stamps.spawn({
          kind: StampKind.FlameLick, palette: 'pyro',
          x: wx, y: 0.46, z: wz, scale0: 0.78, scale1: 1.25, life: 0.26, overshoot: 1.06, hdr: 1.10,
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
          scale0: 0.46, scale1: 0.82, life: 0.14, overshoot: 1.06, hdr: 1.10,
        });
      } else if (e.phase === 'impact' || e.phase === 'burst') {
        const range = Math.max(3.4, (e.length ?? e.radius ?? 165) / UNIT);
        const arc = e.arcRadians ?? (e.transformation === 'scorched-fan' ? 1.52 : 1.22);
        drawPyroCone(vfx, wx, wz, angle, range, arc);
        // Calm per-enemy hit accents (capped at 4, subtle scale & HDR — zero multi-mob strobe!).
        const targets = e.targets ?? [];
        const maxHits = Math.min(this.kit.low ? 2 : 4, targets.length);
        for (let i = 0; i < maxHits; i++) {
          const t = targets[i];
          vfx.stamps.spawn({
            kind: StampKind.ImpactStar, palette: 'pyro',
            x: t.x / UNIT, y: 0.68, z: t.y / UNIT,
            scale0: 0.42, scale1: 0.82, overshoot: 1.06, life: 0.18, hdr: 1.08,
          });
        }
        if (!this.kit.reducedMotion) {
          this.kit.services?.distortion?.heat?.(wx + Math.cos(angle) * 2.2, wz + Math.sin(angle) * 2.2, range * 0.85, 0.004 * this.kit.flashIntensity, 0.55);
        }
      }
      return;
    }

    if (e.ability === 'napalm-charge') {
      if (e.phase === 'cast') {
        const tx = (e.targetX ?? x + Math.cos(angle) * 160) / UNIT;
        const tz = (e.targetY ?? y + Math.sin(angle) * 160) / UNIT;
        const mx = (wx + tx) * 0.5, mz = (wz + tz) * 0.5;
        vfx.ribbons.bezierWhip(wx, 0.85, wz, mx, 2.25, mz, tx, 0.42, tz, 'pyro', 0.20, 0.08, 0.30, 8, 1.12, RibbonOrient.CameraFacing, 0, 0.28, 0.20);
        vfx.meshes.spawn({
          kind: 'ion_orb', palette: 'pyro',
          x: wx, y: 0.85, z: wz,
          vx: (tx - wx) * 3.1, vy: 4.4, vz: (tz - wz) * 3.1,
          gravity: 16.5, scale0: 0.45, scale1: 0.52,
          spinX: 6, spinZ: 5, life: 0.34, dissolveStart: 0.85, hdr: 1.10, emissive: 0.82,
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
          this.kit.services?.distortion?.shockwave?.(wx, wz, Math.max(3.6, r * 1.45), 0.008 * this.kit.flashIntensity, 0.36);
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
    this.phase += frame.dt * (this.kit.reducedMotion ? 0.35 : 1);
    this.emberClock += frame.dt;
    const emitEmbers = this.emberClock >= 0.28;
    if (emitEmbers) this.emberClock = 0;

    // Persistent Pyro burn zones & rims refreshed every frame via keyed persistent handles (zero blink!).
    for (const zone of frame.snapshot.zones) {
      if (zone.remainingMs <= 0) continue;
      if (zone.ability === 'meltdown') {
        upsertPyroZoneRim(vfx, `pyro-meltdown:${zone.id}`, zone.x / UNIT, zone.y / UNIT, Math.max(1.8, zone.radius / UNIT), true, this.phase);
      } else if (zone.ability === 'napalm-charge') {
        upsertPyroZoneRim(vfx, `pyro-napalm:${zone.id}`, zone.x / UNIT, zone.y / UNIT, Math.max(1.4, zone.radius / UNIT), false, this.phase);
      } else if (zone.ability === 'afterburn') {
        const x0 = zone.x / UNIT, z0 = zone.y / UNIT;
        const x1 = zone.shape === 'strip' ? zone.x2 / UNIT : x0;
        const z1 = zone.shape === 'strip' ? zone.y2 / UNIT : z0;
        const steps = zone.shape === 'strip' ? 3 : 1;
        const tileScale = Math.max(1.02, (zone.width || zone.radius) / UNIT * 1.42);
        for (let i = 0; i < steps; i++) {
          const t = steps === 1 ? 0.5 : i / (steps - 1);
          const px = x0 + (x1 - x0) * t, pz = z0 + (z1 - z0) * t;
          vfx.upsertPersistentStamp(`pyro-afterburn:${zone.id}:${i}`, {
            kind: StampKind.ScorchCrack, palette: 'pyro',
            x: px, y: DECK_Y_DECAL, z: pz,
            scale: tileScale, orient: StampOrient.Deck,
            inkWidth: 0.036, hdr: 0.62, fadeInSec: 0.14, fadeOutSec: 0.24,
          });
          if (emitEmbers) {
            vfx.particles.spawn({
              kind: ParticleKind.Ember, palette: 'pyro',
              x: px, y: 0.26, z: pz, vx: 0, vy: 1.4, vz: 0, size: 0.068, life: 0.32, drag: 1.4, hdr: 1.06,
            });
          }
        }
      } else if (zone.ability === 'flashfire') {
        vfx.upsertPersistentStamp(`pyro-flashfire-zone:${zone.id}`, {
          kind: StampKind.ScorchCrack, palette: 'pyro',
          x: zone.x / UNIT, y: DECK_Y_DECAL, z: zone.y / UNIT,
          scale: (zone.radius / UNIT) * 1.78, orient: StampOrient.Deck,
          inkWidth: 0.032, hdr: 0.58, fadeInSec: 0.14, fadeOutSec: 0.24,
        });
      }
    }
  }

  clear(): void { this.emberClock = 0; this.phase = 0; }
  dispose(): void {}
}

export function createPyroPresentation(kit: ElementKit): AbilityPresentation {
  return new PyroPresentation(kit);
}
