import type { AbilityEvent } from '../../../game/abilities/contract';
import type { ElementKit } from '../ElementKit';
import type { AbilityFrame, AbilityPresentation } from '../types';
import { UNIT } from '../types';
import { drawArcBolt, drawArcBurst } from '../../vfx/arcFx';
import { NativeMarineEchoes } from './NativeMarineEchoes';

class ArcPresentation implements AbilityPresentation {
  private readonly nativeEchoes: NativeMarineEchoes;
  private seed = 1;
  private pulseClock = 0;

  constructor(private readonly kit: ElementKit) {
    this.nativeEchoes = new NativeMarineEchoes(kit.root);
  }

  event(e: AbilityEvent, x: number, y: number): void {
    const vfx = this.kit.vfx;
    if (!vfx) return;
    const wx = x / UNIT, wz = y / UNIT;
    const r = Math.max(1.2, (e.radius ?? 90) / UNIT);
    if (e.phase === 'cast' || e.phase === 'impact' || e.phase === 'burst') {
      drawArcBurst(vfx, wx, wz, r);
      if (e.targetX !== undefined && e.targetY !== undefined) {
        drawArcBolt(vfx, wx, 0.72, wz, e.targetX / UNIT, 0.72, e.targetY / UNIT, this.seed++);
      }
    }
  }

  update(frame: AbilityFrame): void {
    if (!frame.visible || !frame.snapshot || !this.kit.vfx) return;
    this.pulseClock += frame.dt;
    if (this.pulseClock < 0.14) return;
    this.pulseClock = 0;
    for (const link of frame.snapshot.links ?? []) {
      drawArcBolt(this.kit.vfx, link.x / UNIT, 0.72, link.y / UNIT, link.targetX / UNIT, 0.72, link.targetY / UNIT, this.seed++);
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
    this.nativeEchoes.clear();
  }

  dispose(): void {
    this.nativeEchoes.dispose();
  }
}

export function createArcPresentation(kit: ElementKit): AbilityPresentation {
  return new ArcPresentation(kit);
}
