import type { AbilityEvent } from '../../game/abilities/contract';
import type { ElementKit } from './ElementKit';
import { UNIT } from './types';
import { StampKind, StampOrient } from '../vfx/core/VfxStampPool';
import type { VfxPaletteId } from '../vfx/core/VfxPalette';
import { DECK_Y_BURST } from '../vfx/core/VfxMotion';

function rigPalette(rig: AbilityEvent['rig']): VfxPaletteId {
  switch (rig) {
    case 'cryo': return 'cryo';
    case 'pyro': return 'pyro';
    case 'arc': return 'arc';
    default: return 'breacher';
  }
}

/**
 * Clean-slate overdrive payoff router backed 100% by `VfxEngine`.
 * Full multi-beat overdrive choreography arrives in PR 2 / PR 3.
 */
export class OverdrivePayoff {
  constructor(private readonly kit: ElementKit) {}

  event(e: AbilityEvent, x: number, y: number): void {
    const vfx = this.kit.vfx;
    if (!vfx) return;
    const wx = x / UNIT, wz = y / UNIT;
    const r = Math.max(1.8, (e.radius ?? 140) / UNIT);
    const pal = rigPalette(e.rig);
    vfx.emitImpact(wx, 0.72, wz, e.angle ?? 0, pal, true, true);
    vfx.stamps.spawn({
      kind: StampKind.ShockRing,
      palette: pal,
      x: wx, y: DECK_Y_BURST, z: wz,
      scale0: r * 0.4, scale1: r * 1.9,
      life: 0.36, orient: StampOrient.Deck, overshoot: 1.15,
    });
  }

  update(_dt: number): void {}
  hasLiveEffects(): boolean { return false; }
  clear(): void {}
  dispose(): void {}
}
