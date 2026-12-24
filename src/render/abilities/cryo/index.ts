import type { AbilityEvent } from '../../../game/abilities/contract';
import type { ElementKit } from '../ElementKit';
import type { AbilityFrame, AbilityPresentation } from '../types';
import { UNIT } from '../types';
import { StampKind, StampOrient } from '../../vfx/core/VfxStampPool';
import { RibbonOrient } from '../../vfx/core/VfxRibbonPool';
import { ParticleKind } from '../../vfx/core/VfxParticlePool';
import { DECK_Y_BURST, DECK_Y_ZONE } from '../../vfx/core/VfxMotion';
import {
  drawCryoBurst,
  drawCryoGlacierShatter,
  drawCryoGlacierWall,
  drawCryoNovaSpireRing,
  drawCryoStripTiles,
  upsertCryoBlizzardZone,
  upsertCryoGlacierWall,
  upsertCryoStripTiles,
} from '../../vfx/cryoFx';

class CryoPresentation implements AbilityPresentation {
  private phase = 0;
  constructor(private readonly kit: ElementKit) {}

  event(e: AbilityEvent, x: number, y: number): void {
    const vfx = this.kit.vfx;
    if (!vfx) return;
    const wx = x / UNIT, wz = y / UNIT;
    const r = Math.max(1.2, (e.radius ?? 96) / UNIT);
    const angle = e.angle ?? 0;

    if (e.transformation === 'shard-harvest' && e.targetX !== undefined && e.targetY !== undefined) {
      vfx.ribbons.bezierWhip(wx, 0.65, wz, (wx + e.targetX / UNIT) * 0.5, 1.35, (wz + e.targetY / UNIT) * 0.5, e.targetX / UNIT, 0.65, e.targetY / UNIT, 'cryo', 0.16, 0.04, 0.26, 7, 1.12, RibbonOrient.CameraFacing);
      return;
    }

    if (e.ability === 'frost-trail') {
      if (e.phase === 'dash-start') {
        const tx = (e.targetX ?? x + Math.cos(angle) * 140) / UNIT;
        const tz = (e.targetY ?? y + Math.sin(angle) * 140) / UNIT;
        vfx.emitDash(wx, wz, tx, tz, 'cryo');
        drawCryoStripTiles(vfx, wx, wz, tx, tz, 1.05, e.augment === 'ice-road');
      } else if (e.phase === 'impact' || e.phase === 'burst') {
        drawCryoBurst(vfx, wx, wz, r * 0.9, angle);
      }
      return;
    }

    if (e.ability === 'cryo-nova') {
      if (e.phase === 'cast') {
        // 100ms anticipation: contracting sapphire ShockRing + implode pinch!
        vfx.stamps.spawn({
          kind: StampKind.ShockRing, palette: 'cryo',
          x: wx, y: DECK_Y_BURST, z: wz,
          scale0: r * 1.45, scale1: r * 0.35,
          life: Math.max(0.08, (e.durationMs ?? 100) / 1000),
          orient: StampOrient.Deck, erodeStart: 0.72, inkWidth: 0.062, hdr: 1.08,
        });
        if (!this.kit.reducedMotion) {
          this.kit.services?.distortion?.implode?.(wx, wz, r * 1.25, 0.006 * this.kit.flashIntensity, 0.18);
        }
      } else if (e.phase === 'impact' || e.phase === 'burst') {
        drawCryoNovaSpireRing(vfx, wx, wz, Math.max(2.6, r), this.phase);
        for (const t of e.targets ?? []) {
          vfx.particles.spawn({
            kind: ParticleKind.StarGlint, palette: 'cryo',
            x: t.x / UNIT, y: 0.78, z: t.y / UNIT, vx: 0, vy: 0.45, vz: 0,
            size: 0.28, life: 0.24, hdr: 1.12,
          });
        }
      }
      return;
    }

    if (e.ability === 'glacier') {
      const length = Math.max(2.4, (e.length ?? 108) / UNIT);
      if (e.phase === 'cast' || e.phase === 'impact') {
        drawCryoGlacierWall(vfx, wx, wz, angle, length, 0.34);
        vfx.stamps.spawn({
          kind: StampKind.FrostHex, palette: 'cryo',
          x: wx, y: DECK_Y_BURST, z: wz,
          scale0: length * 0.55, scale1: length * 1.02,
          rotation: angle, life: 0.30, orient: StampOrient.Deck, overshoot: 1.06, hdr: 1.06,
        });
      } else if (e.phase === 'burst' || e.phase === 'end') {
        drawCryoGlacierShatter(vfx, wx, wz, Math.max(2.0, length * 0.75), angle);
      }
      return;
    }

    if (e.ability === 'whiteout') {
      if (e.phase === 'cast') {
        vfx.stamps.spawn({
          kind: StampKind.ShockRing, palette: 'cryo',
          x: wx, y: DECK_Y_BURST, z: wz,
          scale0: r * 0.3, scale1: r * 1.9, life: 0.32, orient: StampOrient.Deck, erodeStart: 0.38, inkWidth: 0.062, hdr: 1.10,
        });
      } else if (e.phase === 'burst' || e.phase === 'impact') {
        drawCryoNovaSpireRing(vfx, wx, wz, Math.max(2.2, r * 0.85), this.phase);
      }
      // Persistent Blizzard zone is owned by update() — do NOT stack a redundant zone on damage 'tick'!
      return;
    }

    if (e.phase === 'cast' || e.phase === 'impact' || e.phase === 'burst') {
      drawCryoBurst(vfx, wx, wz, r, angle);
    }
  }

  update(frame: AbilityFrame): void {
    if (!frame.visible || !frame.snapshot || !this.kit.vfx) return;
    const vfx = this.kit.vfx;
    this.phase += frame.dt * (this.kit.reducedMotion ? 0.35 : 1);

    // Persistent Glacier walls, Blizzard zones, cryo strips & nova rings refreshed every frame (zero blink!).
    for (const d of frame.snapshot.deployables) {
      if (d.remainingMs <= 0 || d.kind !== 'ice-wall') continue;
      upsertCryoGlacierWall(vfx, `cryo-wall:${d.id}`, d.x / UNIT, d.y / UNIT, d.angle, Math.max(2.4, d.length / UNIT));
    }

    for (const zone of frame.snapshot.zones) {
      if (zone.remainingMs <= 0) continue;
      if (zone.ability === 'whiteout') {
        upsertCryoBlizzardZone(vfx, `cryo-whiteout:${zone.id}`, zone.x / UNIT, zone.y / UNIT, Math.max(2.0, zone.radius / UNIT), this.phase);
      } else if (zone.ability === 'frost-trail') {
        const x0 = zone.x / UNIT, z0 = zone.y / UNIT;
        const x1 = zone.shape === 'strip' ? zone.x2 / UNIT : x0;
        const z1 = zone.shape === 'strip' ? zone.y2 / UNIT : z0;
        upsertCryoStripTiles(vfx, `cryo-strip:${zone.id}`, x0, z0, x1, z1, Math.max(0.9, (zone.width || zone.radius) / UNIT), zone.purpose === 'ice-road');
      } else if (zone.ability === 'cryo-nova') {
        vfx.upsertPersistentStamp(`cryo-nova-zone:${zone.id}`, {
          kind: StampKind.TacticalZone, palette: 'cryo',
          x: zone.x / UNIT, y: DECK_Y_ZONE, z: zone.y / UNIT,
          scale: (zone.radius / UNIT) * 1.96, orient: StampOrient.Deck,
          inkWidth: 0.058, hdr: 1.02, fadeInSec: 0.14, fadeOutSec: 0.24,
        });
      }
    }
  }

  clear(): void { this.phase = 0; }
  dispose(): void {}
}

export function createCryoPresentation(kit: ElementKit): AbilityPresentation {
  return new CryoPresentation(kit);
}
