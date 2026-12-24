import type { AbilityEvent } from '../../../game/abilities/contract';
import type { ElementKit } from '../ElementKit';
import type { AbilityFrame, AbilityPresentation } from '../types';
import { UNIT } from '../types';
import { StampKind, StampOrient } from '../../vfx/core/VfxStampPool';
import { DECK_Y_BURST } from '../../vfx/core/VfxMotion';
import { emitCastPulse } from '../../lighting/CastPulse';
import { VFX_PALETTE } from '../../vfx/core/VfxPalette';
import { drawArcBolt, drawArcBurst, drawArcChain, drawTeslaPylon } from '../../vfx/arcFx';
import { NativeMarineEchoes } from './NativeMarineEchoes';

class ArcPresentation implements AbilityPresentation {
  private readonly nativeEchoes: NativeMarineEchoes;
  private seed = 1;
  private pulseClock = 0;
  private echoClock = 0;
  private echoActive = false;
  private echoTimer = 0;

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
        emitCastPulse(wx, wz, 3.8, VFX_PALETTE.arc.lightHex, 0.72 * this.kit.flashIntensity, 0.22, this.kit.low);
      } else if (e.phase === 'cast') {
        vfx.stamps.spawn({
          kind: StampKind.ElectricBurst, palette: 'arc',
          x: wx, y: 0.72, z: wz, scale0: 0.55, scale1: 1.05, life: 0.12, overshoot: 1.2,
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
          scale0: 0.85, scale1: Math.max(5.5, r * 1.9),
          life: 0.36, orient: StampOrient.Deck, erodeStart: 0.35, inkWidth: 0.068, hdr: 1.32,
        });
        vfx.stamps.spawn({
          kind: StampKind.ElectricBurst, palette: 'arc',
          x: wx, y: 0.78, z: wz, scale0: 1.1, scale1: 2.35, overshoot: 1.32, life: 0.18, hdr: 1.36,
        });
        if (!this.kit.reducedMotion) {
          this.kit.services?.distortion?.implode?.(wx, wz, 5.5, 0.009 * this.kit.flashIntensity, 0.28);
        }
        this.kit.services?.presentation?.setAbilityPresentation(0.20 * this.kit.flashIntensity, 0, 0.45 * this.kit.flashIntensity);
        this.echoTimer = 0.4;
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
    this.pulseClock += frame.dt;
    this.echoClock += frame.dt;

    const overclocking = (frame.snapshot.hostileTimeScale ?? 1) < 0.99;
    if (this.echoTimer > 0) this.echoTimer = Math.max(0, this.echoTimer - frame.dt);
    this.echoActive = overclocking || this.echoTimer > 0;

    if (this.echoActive && frame.marine && frame.game) {
      const mx = frame.game.player.x / UNIT, mz = frame.game.player.y / UNIT;
      if (this.echoClock >= 0.085) {
        this.echoClock = 0;
        this.nativeEchoes.capture(1, frame.marine, mx, mz);
        this.nativeEchoes.capture(0, frame.marine, mx, mz);
      }
      const a = frame.game.player.angle;
      this.nativeEchoes.draw(0, mx - Math.cos(a) * 0.45, mz - Math.sin(a) * 0.45, 0.55, this.kit.time, this.kit.low, 0);
      this.nativeEchoes.draw(1, mx - Math.cos(a) * 0.92, mz - Math.sin(a) * 0.92, 0.34, this.kit.time, this.kit.low, 0);
    } else {
      this.nativeEchoes.begin();
    }

    if (this.pulseClock < 0.16) return;
    this.pulseClock = 0;

    for (const d of frame.snapshot.deployables) {
      if (d.remainingMs <= 0 || d.kind !== 'pylon') continue;
      drawTeslaPylon(vfx, d.x / UNIT, d.y / UNIT, Math.max(2.4, d.radius / UNIT), 0.18, true);
    }
    for (const link of frame.snapshot.links ?? []) {
      const lx0 = link.x / UNIT, lz0 = link.y / UNIT;
      const lx1 = link.targetX / UNIT, lz1 = link.targetY / UNIT;
      drawArcBolt(vfx, lx0, link.ability === 'tesla-pylon' ? 1.38 : 0.78, lz0, lx1, 0.78, lz1, this.seed++, 0, link.ability === 'overload' ? 0.16 : 0.20);
      if (link.ability === 'overload' && !this.kit.low) {
        // Twin-strand crackling live-wire tether
        drawArcBolt(vfx, lx0, 0.92, lz0, lx1, 0.92, lz1, this.seed++ + 17, 0.02, 0.11);
      }
    }
    for (const zone of frame.snapshot.zones) {
      if (zone.remainingMs <= 0) continue;
      if (zone.ability === 'overload') {
        this.kit.zoneRing(zone.x / UNIT, zone.y / UNIT, zone.radius / UNIT, 'arc', 0.18);
      }
    }
  }

  clear(): void {
    this.pulseClock = 0;
    this.echoClock = 0;
    this.echoTimer = 0;
    this.echoActive = false;
    this.nativeEchoes.clear();
  }

  dispose(): void {
    this.nativeEchoes.dispose();
  }
}

export function createArcPresentation(kit: ElementKit): AbilityPresentation {
  return new ArcPresentation(kit);
}
