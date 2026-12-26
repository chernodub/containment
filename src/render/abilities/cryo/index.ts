import type { AbilityEvent, AbilityZoneSnapshot, DeployableSnapshot } from '../../../game/abilities/contract';
import type { ElementKit } from '../ElementKit';
import type { AbilityFrame, AbilityPresentation } from '../types';
import { UNIT } from '../types';
import { StampKind, StampOrient } from '../../vfx/core/VfxStampPool';
import { ParticleKind } from '../../vfx/core/VfxParticlePool';
import { DECK_Y_BURST } from '../../vfx/core/VfxMotion';
import {
  drawCryoBurst, drawCryoGlacierShatter, drawCryoGlacierWall, drawCryoIcicle,
  drawCryoNovaSpireRing, drawCryoStripTiles, drawWhiteoutOpening,
  upsertCryoGlacierWall, upsertCryoStripTiles,
} from '../../vfx/cryoFx';
import { Whiteout } from './Whiteout';

class CryoPresentation implements AbilityPresentation {
  private readonly storm: Whiteout;
  private walls?: readonly DeployableSnapshot[];
  private novaRadius = 0;

  constructor(private readonly kit: ElementKit) {
    this.storm = new Whiteout(kit.root);
  }

  event(e: AbilityEvent, x: number, y: number): void {
    const vfx = this.kit.vfx;
    if (!vfx || e.augment === 'impact-thruster' || e.augment === 'gravity-anchor') return;
    const wx = x / UNIT, wz = y / UNIT;
    const r = Math.max(1.2, (e.radius ?? 96) / UNIT);
    const angle = e.angle ?? 0;

    if (e.transformation === 'shard-harvest') {
      // The hit receipt includes the last positions even when a shard killed its target.
      if (e.targets?.length) {
        for (const t of e.targets) drawCryoIcicle(vfx, wx, wz, t.x / UNIT, t.y / UNIT);
      } else if (e.targetX !== undefined && e.targetY !== undefined) {
        drawCryoIcicle(vfx, wx, wz, e.targetX / UNIT, e.targetY / UNIT);
      }
      return;
    }

    if (e.ability === 'frost-trail') {
      if (e.phase === 'dash-start') {
        const tx = (e.targetX ?? x + Math.cos(angle) * 140) / UNIT;
        const tz = (e.targetY ?? y + Math.sin(angle) * 140) / UNIT;
        vfx.emitDash(wx, wz, tx, tz, 'cryo');
      } else if (e.phase === 'tick' && e.durationMs && e.targetX !== undefined && e.targetY !== undefined) {
        // Only the creation tick knows the clipped lane. Hitting a wall may have
        // shortened the dash, or an Ice Road may have replaced Glacier.
        const width = (e.width ?? 54) / UNIT;
        drawCryoStripTiles(vfx, wx, wz, e.targetX / UNIT, e.targetY / UNIT, width, width > 2);
      } else if (e.phase === 'burst') {
        drawCryoBurst(vfx, wx, wz, r * .9, angle);
      }
      return;
    }

    if (e.ability === 'cryo-nova') {
      if (e.phase === 'cast') {
        this.novaRadius = r;
        vfx.stamps.spawn({
          kind: StampKind.ShockRing, palette: 'cryo', x: wx, y: DECK_Y_BURST, z: wz,
          coverRow: vfx.casterVisibility.burst(wx, wz, r, vfx.elapsedTime),
          scale0: r * 1.45, scale1: r * .28,
          life: Math.max(.08, (e.durationMs ?? 100) / 1000),
          orient: StampOrient.Deck, erodeStart: .72, inkWidth: 0, hdr: .84,
        });
        if (!this.kit.reducedMotion) {
          this.kit.services?.distortion.implode(wx, wz, r * 1.25, .006 * this.kit.flashIntensity, .18);
        }
      } else if (e.phase === 'impact') {
        // The cast carries Spreading Nova's enlarged radius. The generic impact
        // receipt only supplies the base catalog radius.
        drawCryoNovaSpireRing(vfx, wx, wz, this.novaRadius || r, vfx.motionTime);
        this.novaRadius = 0;
        this.contact(e);
      } else if (e.phase === 'burst') {
        drawCryoBurst(vfx, wx, wz, r * 1.45, angle);
        this.contact(e);
      }
      return;
    }

    if (e.ability === 'glacier') {
      // Cast/impact originate at the marine. Tick is the single deployment
      // receipt at the fitted wall, burst is followed by a bookkeeping end.
      if (e.phase === 'tick' && e.durationMs) {
        drawCryoGlacierWall(vfx, wx, wz, angle, (e.length ?? 200) / UNIT);
      } else if (e.phase === 'burst') {
        const wall = this.walls?.find(d => d.id === e.entityId);
        drawCryoGlacierShatter(vfx, wx, wz, r, wall?.angle ?? angle, (wall?.length ?? 0) / UNIT, e.deliberate);
        this.contact(e);
      }
      return;
    }

    if (e.ability === 'whiteout') {
      if (e.phase === 'impact') drawWhiteoutOpening(vfx, wx, wz, r);
      if (e.phase === 'burst') drawCryoGlacierShatter(vfx, wx, wz, r, angle, 0, false);
      if (e.phase === 'tick' && e.targetIds?.length) this.contact(e);
    }
  }

  private contact(e: AbilityEvent): void {
    const vfx = this.kit.vfx;
    if (!vfx || !e.targetIds) return;
    const count = Math.min(e.targetIds.length, vfx.isLow ? 5 : 12);
    for (let i = 0; i < count; i++) {
      const actor = this.kit.services?.statusActor?.(e.targetIds[i]);
      if (!actor) continue;
      const p = actor.root.position;
      const a = i * 2.4 + vfx.motionTime * 2;
      const large = e.phase !== 'tick';
      vfx.particles.spawn({
        kind: ParticleKind.StarGlint, palette: 'cryo',
        x: p.x + Math.cos(a) * .46, y: p.y + actor.height * .76, z: p.z + Math.sin(a) * .46,
        vx: .26 * Math.cos(a), vy: .82, vz: .26 * Math.sin(a),
        size: large ? .47 : .21, life: .32, delay: (i % 5) * .017, hdr: 1.06,
      });
    }
  }

  hasLiveEffects(): boolean { return this.storm.live; }

  update(frame: AbilityFrame): void {
    const vfx = this.kit.vfx;
    if (!frame.visible || !frame.snapshot || !vfx) { this.clear(); return; }
    this.walls = frame.snapshot.deployables;
    for (const d of this.walls) {
      if (d.remainingMs <= 0 || d.kind !== 'ice-wall') continue;
      upsertCryoGlacierWall(vfx, `cryo-wall:${d.id}`, d.x / UNIT, d.y / UNIT, d.angle, d.length / UNIT, d.health / d.maxHealth);
    }

    let storm: AbilityZoneSnapshot | undefined;
    for (const zone of frame.snapshot.zones) {
      if (zone.remainingMs <= 0) continue;
      if (zone.ability === 'whiteout') storm = zone;
      else if (zone.ability === 'frost-trail') {
        upsertCryoStripTiles(vfx, `cryo-strip:${zone.id}`, zone.x / UNIT, zone.y / UNIT, zone.x2 / UNIT, zone.y2 / UNIT, zone.width / UNIT, zone.purpose === 'ice-road');
      }
    }
    this.storm.update(storm, vfx, frame.dt);
  }

  clear(): void { this.storm.clear(); this.walls = undefined; this.novaRadius = 0; }
  dispose(): void { this.storm.dispose(); }
}

export function createCryoPresentation(kit: ElementKit): AbilityPresentation {
  return new CryoPresentation(kit);
}
