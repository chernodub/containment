import type { AbilityEvent } from '../../../game/abilities/contract';
import type { ElementKit } from '../ElementKit';
import type { AbilityFrame, AbilityPresentation } from '../types';
import { UNIT } from '../types';
import { drawOrdnanceBurst } from '../../vfx/ordnanceFx';

export const BREACHER_LIMITS = Object.freeze({ walls: 8, fragments: 24 });

class BreacherPresentation implements AbilityPresentation {
  private pulseClock = 0;
  constructor(private readonly kit: ElementKit) {}

  event(e: AbilityEvent, x: number, y: number): void {
    const vfx = this.kit.vfx;
    if (!vfx) return;
    const wx = x / UNIT, wz = y / UNIT;
    const r = Math.max(1.2, (e.radius ?? 96) / UNIT);
    if (e.phase === 'cast' || e.phase === 'impact' || e.phase === 'burst') {
      drawOrdnanceBurst(vfx, wx, wz, r, e.angle ?? 0);
    }
  }

  update(frame: AbilityFrame): void {
    if (!frame.visible || !frame.snapshot || !this.kit.vfx) return;
    this.pulseClock += frame.dt;
    if (this.pulseClock < 0.25) return;
    this.pulseClock = 0;
    for (const d of frame.snapshot.deployables) {
      if (d.remainingMs <= 0) continue;
      this.kit.zoneRing(d.x / UNIT, d.y / UNIT, Math.max(0.9, (d.length ?? 80) / UNIT * 0.5), 'breacher', 0.28);
    }
  }

  clear(): void { this.pulseClock = 0; }
  dispose(): void {}
}

export function createBreacherPresentation(kit: ElementKit): AbilityPresentation {
  return new BreacherPresentation(kit);
}
