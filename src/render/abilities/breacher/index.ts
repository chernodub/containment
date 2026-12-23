import type { AbilityEvent } from '../../../game/abilities/contract';
import type { ElementKit } from '../ElementKit';
import type { AbilityFrame, AbilityPresentation } from '../types';
import { UNIT } from '../types';
import { StampKind, StampOrient } from '../../vfx/core/VfxStampPool';
import { ParticleKind } from '../../vfx/core/VfxParticlePool';
import { DECK_Y_BURST, DECK_Y_DECAL, DECK_Y_ZONE } from '../../vfx/core/VfxMotion';
import { drawBulwarkWall, drawOrdnanceBurst, drawRailbreakerLance, drawSeismicSlam } from '../../vfx/ordnanceFx';

export const BREACHER_LIMITS = Object.freeze({ walls: 8, fragments: 24 });

class BreacherPresentation implements AbilityPresentation {
  private pulseClock = 0;
  constructor(private readonly kit: ElementKit) {}

  event(e: AbilityEvent, x: number, y: number): void {
    const vfx = this.kit.vfx;
    if (!vfx) return;
    const wx = x / UNIT, wz = y / UNIT;
    const r = Math.max(1.2, (e.radius ?? 96) / UNIT);
    const angle = e.angle ?? 0;

    if (e.ability === 'ram') {
      if (e.phase === 'dash-start') {
        const tx = (e.targetX ?? x + Math.cos(angle) * 145) / UNIT;
        const tz = (e.targetY ?? y + Math.sin(angle) * 145) / UNIT;
        const fx = Math.cos(angle), fz = Math.sin(angle);
        vfx.emitDash(wx, wz, tx, tz, 'breacher');
        // Heavy forward-oriented 3D shock_cone prow riding the ram
        vfx.meshes.spawn({
          kind: 'shock_cone', palette: 'breacher',
          x: wx + fx * 0.65, y: 0.72, z: wz + fz * 0.65,
          vx: fx * 11, vz: fz * 11, drag: 3.5,
          scale0: [1.15, 1.1, 1.2], scale1: [1.35, 1.15, 1.45],
          rotY: Math.atan2(fx, fz),
          life: 0.24, dissolveStart: 0.58, hdr: 1.22,
        });
        const shards = this.kit.low ? 3 : 6;
        for (let i = 0; i < shards; i++) {
          const side = (i % 2 === 0 ? 1 : -1) * (0.45 + (i * 0.15));
          vfx.particles.spawn({
            kind: ParticleKind.Shard, palette: 'breacher',
            x: wx - fz * side, y: 0.35, z: wz + fx * side,
            vx: -fx * 2.5 - fz * side * 2.2, vy: 2.2, vz: -fz * 2.5 + fx * side * 2.2,
            size: 0.095, life: 0.34, gravity: 11.5, bounce: 0.45,
          });
        }
      } else if (e.phase === 'impact' || e.phase === 'burst') {
        drawOrdnanceBurst(vfx, wx, wz, r, angle);
      }
      return;
    }

    if (e.ability === 'seismic-slam') {
      if (e.phase === 'cast') {
        // 220ms anticipation: contracting ground compression ring + implode pinch!
        vfx.stamps.spawn({
          kind: StampKind.ShockRing, palette: 'breacher',
          x: wx, y: DECK_Y_BURST, z: wz,
          scale0: r * 1.65, scale1: r * 0.35,
          life: Math.max(0.10, (e.durationMs ?? 220) / 1000),
          orient: StampOrient.Deck, erodeStart: 0.72, inkWidth: 0.068, hdr: 1.15,
        });
        if (!this.kit.reducedMotion) {
          this.kit.services?.distortion?.implode?.(wx, wz, r * 1.3, 0.009 * this.kit.flashIntensity, 0.22);
        }
      } else if (e.phase === 'impact' || e.phase === 'burst') {
        drawSeismicSlam(vfx, wx, wz, Math.max(2.6, r), angle);
        if (!this.kit.reducedMotion) {
          this.kit.services?.distortion?.shockwave?.(wx, wz, r * 1.45, 0.013 * this.kit.flashIntensity, 0.36);
        }
      }
      return;
    }

    if (e.ability === 'bulwark') {
      const length = Math.max(2.6, (e.length ?? 110) / UNIT);
      if (e.phase === 'cast' || e.phase === 'impact') {
        drawBulwarkWall(vfx, wx, wz, angle, length, 0.34, e.transformation === 'reinforced-bulwark');
        vfx.stamps.spawn({
          kind: StampKind.ShockCrescent, palette: 'breacher',
          x: wx, y: DECK_Y_BURST, z: wz,
          scale0: length * 0.5, scale1: length * 1.05, overshoot: 1.24,
          rotation: -angle, life: 0.22, orient: StampOrient.Deck,
        });
      } else if (e.phase === 'tick') {
        vfx.stamps.spawn({
          kind: StampKind.ShockRing, palette: 'breacher',
          x: wx, y: 0.72, z: wz, scale0: 0.65, scale1: 1.65, life: 0.16,
        });
      } else if (e.phase === 'burst' || e.phase === 'end') {
        drawOrdnanceBurst(vfx, wx, wz, Math.max(1.8, length * 0.65), angle);
      }
      return;
    }

    if (e.ability === 'railbreaker') {
      const length = Math.max(10, (e.length ?? 460) / UNIT);
      const width = Math.max(0.95, (e.width ?? 44) / UNIT);
      if (e.phase === 'cast') {
        // 250ms anticipation: tight linear aim sight ribbon + contracting breech ImpactStar
        const fx = Math.cos(angle), fz = Math.sin(angle);
        vfx.ribbons.tracer(wx + fx * 0.35, 0.85, wz + fz * 0.35, wx + fx * length, 0.85, wz + fz * length, 'breacher', 0.12, Math.max(0.14, (e.durationMs ?? 250) / 1000), 1.15);
        vfx.stamps.spawn({
          kind: StampKind.ImpactStar, palette: 'breacher',
          x: wx + fx * 0.4, y: 0.85, z: wz + fz * 0.4,
          scale0: 1.25, scale1: 0.35, life: Math.max(0.12, (e.durationMs ?? 250) / 1000), hdr: 1.28,
        });
        if (!this.kit.reducedMotion) {
          this.kit.services?.distortion?.implode?.(wx, wz, 3.4, 0.009 * this.kit.flashIntensity, 0.24);
        }
      } else if (e.phase === 'impact' || e.phase === 'burst') {
        drawRailbreakerLance(vfx, wx, wz, angle, length, width);
        if (!this.kit.reducedMotion) {
          this.kit.services?.distortion?.shockwave?.(wx + Math.cos(angle) * 2.5, wz + Math.sin(angle) * 2.5, 5.5, 0.014 * this.kit.flashIntensity, 0.34);
        }
      }
      return;
    }

    if (e.phase === 'cast' || e.phase === 'impact' || e.phase === 'burst') {
      drawOrdnanceBurst(vfx, wx, wz, r, angle);
    }
  }

  update(frame: AbilityFrame): void {
    if (!frame.visible || !frame.snapshot || !this.kit.vfx) return;
    const vfx = this.kit.vfx;
    this.pulseClock += frame.dt;
    if (this.pulseClock < 0.20) return;
    this.pulseClock = 0;

    for (const d of frame.snapshot.deployables) {
      if (d.remainingMs <= 0 || d.kind !== 'barrier') continue;
      drawBulwarkWall(vfx, d.x / UNIT, d.y / UNIT, d.angle, Math.max(2.4, d.length / UNIT), 0.24, !!d.reinforced);
    }

    for (const zone of frame.snapshot.zones) {
      if (zone.remainingMs <= 0 || zone.purpose !== 'fissure') continue;
      const x0 = zone.x / UNIT, z0 = zone.y / UNIT;
      const x1 = zone.x2 / UNIT, z1 = zone.y2 / UNIT;
      for (let i = 0; i < 3; i++) {
        const t = i / 2;
        const px = x0 + (x1 - x0) * t, pz = z0 + (z1 - z0) * t;
        vfx.stamps.spawn({
          kind: StampKind.ScorchCrack, palette: 'breacher',
          x: px, y: DECK_Y_DECAL, z: pz,
          scale0: 1.0, scale1: 1.25, life: 0.34, orient: StampOrient.Deck, erodeStart: 0.55, inkWidth: 0.068,
        });
        vfx.stamps.spawn({
          kind: StampKind.TacticalZone, palette: 'breacher',
          x: px, y: DECK_Y_ZONE, z: pz,
          scale0: 1.1, scale1: 1.22, life: 0.24, orient: StampOrient.Deck, erodeStart: 0.5, inkWidth: 0.065,
        });
      }
      if (!this.kit.low) {
        vfx.meshes.spawn({
          kind: 'rock_chunk', palette: 'breacher',
          x: (x0 + x1) * 0.5, y: 0.16, z: (z0 + z1) * 0.5,
          vx: 0, vy: 2.8, vz: 0, gravity: 11.5, scale0: 0.52, scale1: 0.45,
          spinX: 7, spinZ: 5, life: 0.42, dissolveStart: 0.55, hdr: 1.0,
        });
      }
    }
  }

  clear(): void { this.pulseClock = 0; }
  dispose(): void {}
}

export function createBreacherPresentation(kit: ElementKit): AbilityPresentation {
  return new BreacherPresentation(kit);
}
