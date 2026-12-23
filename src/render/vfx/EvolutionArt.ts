import type { GameEffect } from '../../DepthGame';
import type { VfxEngine } from './core/VfxEngine';
import { StampKind } from './core/VfxStampPool';
import type { VfxPaletteId } from './core/VfxPalette';
import { DECK_Y_BURST } from './core/VfxMotion';

const UNIT = 32;

function formPalette(form?: GameEffect['form']): VfxPaletteId {
  switch (form) {
    case 'Flare':
    case 'Fuse':
    case 'Daybreak':
      return 'pyro';
    case 'Rime':
    case 'Sleet':
    case 'Hail':
    case 'Prism':
      return 'cryo';
    case 'Circuit':
    case 'Fork':
    case 'Halo':
    case 'Gravity':
      return 'arc';
    case 'Driver':
    case 'Quake':
      return 'breacher';
    default:
      return 'ballistic';
  }
}

/**
 * Clean-slate weapon evolution VFX router backed 100% by `VfxEngine`.
 * Full hero evolution choreography lands in PR 2 / PR 3.
 */
export class EvolutionArt {
  private vfx?: VfxEngine;
  setVfxEngine(vfx: VfxEngine): void { this.vfx = vfx; }

  muzzle(x: number, y: number, z: number, angle: number, form?: GameEffect['form']): void {
    const vfx = this.vfx;
    if (!vfx || !form) return;
    vfx.emitMuzzle(x, y, z, angle, formPalette(form), 1.15, false, 10);
  }

  burst(e: GameEffect): void {
    const vfx = this.vfx;
    if (!vfx) return;
    const x = e.x / UNIT, z = e.y / UNIT;
    vfx.stamps.spawn({
      kind: StampKind.ImpactStar,
      palette: formPalette(e.form),
      x, y: DECK_Y_BURST + 0.4, z,
      scale0: 0.7, scale1: 1.5, life: 0.16, overshoot: 1.25,
    });
  }

  clear(): void {}
  dispose(): void {}
}
