import type { VfxEngine } from './core/VfxEngine';
import { StampKind, StampOrient } from './core/VfxStampPool';
import { DECK_Y_BURST } from './core/VfxMotion';

export function isOrdnanceBurstId(id?: string): boolean {
  return id === 'implosion-grenade' || id === 'demolition-protocol' || id === 'breacher' || id === 'seismic-slam';
}

export function drawOrdnanceBurst(vfx: VfxEngine, x: number, z: number, radius = 1.8, angle = 0): void {
  vfx.emitImpact(x, 0.55, z, angle, 'breacher', true, true);
  vfx.stamps.spawn({
    kind: StampKind.ScorchCrack,
    palette: 'breacher',
    x, y: DECK_Y_BURST, z,
    scale0: radius * 0.45, scale1: radius * 1.05,
    life: 0.45, orient: StampOrient.Deck,
  });
}
