import type { AbilityEvent } from '../../game/abilities/contract';
import type { ElementKit } from './ElementKit';
import { UNIT } from './types';
import { StampKind, StampOrient } from '../vfx/core/VfxStampPool';
import type { VfxPaletteId } from '../vfx/core/VfxPalette';
import { DECK_Y_BURST } from '../vfx/core/VfxMotion';
import { drawPyroCrown } from '../vfx/pyroFx';
import { drawCryoNovaSpireRing } from '../vfx/cryoFx';
import { drawArcBurst } from '../vfx/arcFx';
import { drawRailbreakerLance } from '../vfx/ordnanceFx';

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
 * Zero legacy shaders; dispatches signature 4-beat division overdrive peaks.
 */
export class OverdrivePayoff {
  constructor(private readonly kit: ElementKit) {}

  event(e: AbilityEvent, x: number, y: number): void {
    const vfx = this.kit.vfx;
    if (!vfx) return;
    const wx = x / UNIT, wz = y / UNIT;
    const r = Math.max(2.4, (e.radius ?? 140) / UNIT);
    const angle = e.angle ?? 0;

    if (e.rig === 'pyro') {
      drawPyroCrown(vfx, wx, wz, r, 0);
      return;
    }
    if (e.rig === 'cryo') {
      drawCryoNovaSpireRing(vfx, wx, wz, r, 0);
      return;
    }
    if (e.rig === 'arc') {
      drawArcBurst(vfx, wx, wz, r * 1.05);
      vfx.stamps.spawn({
        kind: StampKind.ShockRing, palette: 'arc',
        x: wx, y: DECK_Y_BURST, z: wz,
        scale0: r * 0.4, scale1: r * 2.1,
        life: 0.36, orient: StampOrient.Deck, overshoot: 1.15,
      });
      return;
    }
    if (e.ability === 'railbreaker' && (e.phase === 'impact' || e.phase === 'burst')) {
      drawRailbreakerLance(vfx, wx, wz, angle, Math.max(10, (e.length ?? 460) / UNIT), Math.max(0.95, (e.width ?? 44) / UNIT));
      return;
    }
    const pal = rigPalette(e.rig);
    vfx.emitExplosion(wx, 0.72, wz, r, angle, pal, { decal: true, chunks: false, distortion: true });
  }

  update(_dt: number): void {}
  hasLiveEffects(): boolean { return false; }
  clear(): void {}
  dispose(): void {}
}
