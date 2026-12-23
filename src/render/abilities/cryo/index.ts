import type { AbilityEvent } from '../../../game/abilities/contract';
import type { ElementKit } from '../ElementKit';
import type { AbilityFrame, AbilityPresentation } from '../types';
import { UNIT } from '../types';
import { drawCryoBurst } from '../../vfx/cryoFx';

class CryoPresentation implements AbilityPresentation {
  private pulseClock = 0;
  constructor(private readonly kit: ElementKit) {}

  event(e: AbilityEvent, x: number, y: number): void {
    const vfx = this.kit.vfx;
    if (!vfx) return;
    const wx = x / UNIT, wz = y / UNIT;
    const r = Math.max(1.2, (e.radius ?? 96) / UNIT);
    if (e.phase === 'cast' || e.phase === 'impact' || e.phase === 'burst') {
      drawCryoBurst(vfx, wx, wz, r, e.angle ?? 0);
    }
  }

  update(frame: AbilityFrame): void {
    if (!frame.visible || !frame.snapshot || !this.kit.vfx) return;
    this.pulseClock += frame.dt;
    if (this.pulseClock < 0.24) return;
    this.pulseClock = 0;
    for (const zone of frame.snapshot.zones) {
      if (zone.remainingMs <= 0) continue;
      if (zone.ability === 'whiteout' || zone.ability === 'cryo-nova' || zone.ability === 'glacier') {
        this.kit.zoneRing(zone.x / UNIT, zone.y / UNIT, zone.radius / UNIT, 'cryo', 0.26);
      }
    }
  }

  clear(): void { this.pulseClock = 0; }
  dispose(): void {}
}

export function createCryoPresentation(kit: ElementKit): AbilityPresentation {
  return new CryoPresentation(kit);
}
