import type { AbilityEvent } from '../../../game/abilities/contract';
import type { ElementKit } from '../ElementKit';
import type { AbilityFrame, AbilityPresentation } from '../types';
import { UNIT } from '../types';
import { StampKind, StampOrient } from '../../vfx/core/VfxStampPool';
import { DECK_Y_BURST, DECK_Y_ZONE } from '../../vfx/core/VfxMotion';
import { emitCastPulse } from '../../lighting/CastPulse';
import { VFX_PALETTE } from '../../vfx/core/VfxPalette';
import { drawArcBolt, drawArcBurst, drawArcChain, drawTeslaPylon, upsertArcWire, upsertTeslaPylon } from '../../vfx/arcFx';
import { NativeMarineEchoes } from './NativeMarineEchoes';

class ArcPresentation implements AbilityPresentation {
  private readonly nativeEchoes: NativeMarineEchoes;
  private seed = 1;
  private echoClock = 0;
  private echoActive = false;
  private echoTimer = 0;
  private echoCaptureSlot = 0;
  private readonly echoPos: [{ x: number; z: number; valid: boolean }, { x: number; z: number; valid: boolean }] = [
    { x: 0, z: 0, valid: false },
    { x: 0, z: 0, valid: false },
  ];

  constructor(private readonly kit: ElementKit) {
    this.nativeEchoes = new NativeMarineEchoes(kit.root);
  }

  event(e: AbilityEvent, x: number, y: number): void {
    const vfx = this.kit.vfx;
    if (!vfx) return;
    const wx = x / UNIT, wz = y / UNIT;
    const r = Math.max(1.2, (e.radius ?? 90) / UNIT);

    if (e.ability === 'static-step') {
      if (e.phase === 'dash-start') {
        const tx = (e.targetX ?? x + Math.cos(e.angle ?? 0) * 140) / UNIT;
        const tz = (e.targetY ?? y + Math.sin(e.angle ?? 0) * 140) / UNIT;
        vfx.emitDash(wx, wz, tx, tz, 'arc');
        drawArcBolt(vfx, wx, 0.78, wz, tx, 0.78, tz, this.seed++, 0, 0.24);
        drawArcBurst(vfx, tx, tz, 1.35);
        this.echoTimer = 0.28;
        this.echoActive = true;
        if (e.targets?.length) {
          drawArcChain(vfx, tx, tz, e.targets.map(t => ({ x: t.x / UNIT, z: t.y / UNIT })), this.seed++);
        }
      } else if (e.phase === 'impact' || e.phase === 'burst') {
        drawArcBurst(vfx, wx, wz, r);
      }
      return;
    }

    if (e.ability === 'overload') {
      if (e.phase === 'impact' || e.phase === 'burst' || e.phase === 'link') {
        if (e.targets?.length) {
          drawArcChain(vfx, wx, wz, e.targets.map(t => ({ x: t.x / UNIT, z: t.y / UNIT })), this.seed++);
        } else if (e.targetX !== undefined && e.targetY !== undefined) {
          drawArcBolt(vfx, wx, 0.78, wz, e.targetX / UNIT, 0.78, e.targetY / UNIT, this.seed++, 0, 0.22);
          drawArcBurst(vfx, e.targetX / UNIT, e.targetY / UNIT, 1.25);
        } else {
          drawArcBurst(vfx, wx, wz, r);
        }
        emitCastPulse(wx, wz, 3.8, VFX_PALETTE.arc.lightHex, 0.34 * this.kit.flashIntensity, 0.24, this.kit.low);
      } else if (e.phase === 'cast') {
        vfx.stamps.spawn({
          kind: StampKind.ElectricBurst, palette: 'arc',
          x: wx, y: 0.72, z: wz, scale0: 0.52, scale1: 0.96, life: 0.16, overshoot: 1.06, hdr: 1.12,
        });
      }
      return;
    }

    if (e.ability === 'tesla-pylon') {
      if (e.phase === 'cast' || e.phase === 'impact') {
        drawTeslaPylon(vfx, wx, wz, Math.max(2.6, r), 0.28, true);
      } else if (e.phase === 'link' && e.targetX !== undefined && e.targetY !== undefined) {
        drawArcBolt(vfx, wx, 1.42, wz, e.targetX / UNIT, 0.76, e.targetY / UNIT, this.seed++, 0, 0.18);
        drawArcBurst(vfx, e.targetX / UNIT, e.targetY / UNIT, 1.0);
      } else if (e.phase === 'burst' || e.phase === 'end') {
        drawArcBurst(vfx, wx, wz, Math.max(2.0, r * 0.8));
      }
      return;
    }

    if (e.ability === 'overclock') {
      if (e.phase === 'cast' || e.phase === 'burst') {
        vfx.stamps.spawn({
          kind: StampKind.ShockRing, palette: 'arc',
          x: wx, y: DECK_Y_BURST, z: wz,
          scale0: 0.85, scale1: Math.max(5.2, r * 1.85),
          life: 0.38, orient: StampOrient.Deck, erodeStart: 0.36, inkWidth: 0.062, hdr: 1.12,
        });
        vfx.stamps.spawn({
          kind: StampKind.ElectricBurst, palette: 'arc',
          x: wx, y: 0.78, z: wz, scale0: 1.0, scale1: 2.05, overshoot: 1.06, life: 0.24, hdr: 1.14,
        });
        if (!this.kit.reducedMotion) {
          this.kit.services?.distortion?.implode?.(wx, wz, 5.5, 0.006 * this.kit.flashIntensity, 0.28);
        }
        this.kit.services?.presentation?.setAbilityPresentation(0.20 * this.kit.flashIntensity, 0, 0.45 * this.kit.flashIntensity);
        this.echoTimer = 0.45;
        this.echoActive = true;
      }
      return;
    }

    if (e.phase === 'cast' || e.phase === 'impact' || e.phase === 'burst') {
      drawArcBurst(vfx, wx, wz, r);
      if (e.targetX !== undefined && e.targetY !== undefined) {
        drawArcBolt(vfx, wx, 0.76, wz, e.targetX / UNIT, 0.76, e.targetY / UNIT, this.seed++);
      }
    }
  }

  hasLiveEffects(): boolean {
    return this.echoActive;
  }

  update(frame: AbilityFrame): void {
    if (!frame.visible || !frame.snapshot || !this.kit.vfx) {
      this.nativeEchoes.begin();
      return;
    }
    const vfx = this.kit.vfx;
    this.echoClock += frame.dt;

    const overclocking = (frame.snapshot.hostileTimeScale ?? 1) < 0.99;
    if (this.echoTimer > 0) this.echoTimer = Math.max(0, this.echoTimer - frame.dt);
    this.echoActive = overclocking || this.echoTimer > 0;

    if (this.echoActive && frame.marine && frame.game) {
      const mx = frame.game.player.x / UNIT, mz = frame.game.player.y / UNIT;
      const echoInterval = 0.12;
      if (!this.echoPos[0].valid && !this.echoPos[1].valid) {
        this.echoCaptureSlot = 0;
        this.nativeEchoes.capture(0, frame.marine, mx, mz);
        this.echoPos[0].x = mx; this.echoPos[0].z = mz; this.echoPos[0].valid = true;
        this.echoClock = 0;
      } else if (this.echoClock >= echoInterval) {
        this.echoClock = 0;
        this.echoCaptureSlot = 1 - this.echoCaptureSlot;
        this.nativeEchoes.capture(this.echoCaptureSlot, frame.marine, mx, mz);
        const s = this.echoPos[this.echoCaptureSlot];
        s.x = mx; s.z = mz; s.valid = true;
      }
      const t = Math.min(1, this.echoClock / echoInterval);
      const newer = this.echoCaptureSlot;
      const older = 1 - newer;
      // Smooth cross-fade: newer ghost fades in smoothly (0 -> 0.42 -> 0.28), older fades out (0.28 -> 0).
      const newerAlpha = t < 0.35 ? (t / 0.35) * 0.42 : 0.42 - ((t - 0.35) / 0.65) * 0.14;
      const olderAlpha = 0.28 * (1 - t);
      if (this.echoPos[newer].valid) {
        this.nativeEchoes.draw(newer, this.echoPos[newer].x, this.echoPos[newer].z, newerAlpha, this.kit.time, this.kit.low, 0);
      }
      if (this.echoPos[older].valid) {
        this.nativeEchoes.draw(older, this.echoPos[older].x, this.echoPos[older].z, olderAlpha, this.kit.time, this.kit.low, 0);
      }
    } else {
      this.echoPos[0].valid = false;
      this.echoPos[1].valid = false;
      this.nativeEchoes.begin();
    }

    // Persistent pylons, links & zones refreshed every frame via keyed persistent handles (zero blink!).
    for (const d of frame.snapshot.deployables) {
      if (d.remainingMs <= 0 || d.kind !== 'pylon') continue;
      upsertTeslaPylon(vfx, `arc-pylon:${d.id}`, d.x / UNIT, d.y / UNIT, Math.max(2.4, d.radius / UNIT));
    }
    for (const link of frame.snapshot.links ?? []) {
      const lx0 = link.x / UNIT, lz0 = link.y / UNIT;
      const lx1 = link.targetX / UNIT, lz1 = link.targetY / UNIT;
      const yBase = link.ability === 'tesla-pylon' ? 1.38 : 0.78;
      upsertArcWire(vfx, `arc-link:${link.id}:a`, lx0, lz0, lx1, lz1, yBase, 0.78, link.ability === 'overload' ? 0.15 : 0.18);
      if (link.ability === 'overload' && !this.kit.low) {
        upsertArcWire(vfx, `arc-link:${link.id}:b`, lx0, lz0, lx1, lz1, 0.92, 0.92, 0.10);
      }
    }
    for (const zone of frame.snapshot.zones) {
      if (zone.remainingMs <= 0) continue;
      if (zone.ability === 'overload') {
        vfx.upsertPersistentStamp(`arc-zone:${zone.id}`, {
          kind: StampKind.TacticalZone,
          palette: 'arc',
          x: zone.x / UNIT, y: DECK_Y_ZONE, z: zone.y / UNIT,
          scale: (zone.radius / UNIT) * 1.96,
          orient: StampOrient.Deck,
          inkWidth: 0.060,
          hdr: 1.04,
          fadeInSec: 0.14,
          fadeOutSec: 0.24,
        });
      }
    }
  }

  clear(): void {
    this.echoClock = 0;
    this.echoTimer = 0;
    this.echoActive = false;
    this.echoCaptureSlot = 0;
    this.echoPos[0].valid = false;
    this.echoPos[1].valid = false;
    this.nativeEchoes.clear();
  }

  dispose(): void {
    this.nativeEchoes.dispose();
  }
}

export function createArcPresentation(kit: ElementKit): AbilityPresentation {
  return new ArcPresentation(kit);
}
