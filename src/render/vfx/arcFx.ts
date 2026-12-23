import type { VfxEngine } from './core/VfxEngine';
import { StampKind } from './core/VfxStampPool';

export function isArcProtocolId(id?: string): boolean {
  return !!id && (id.startsWith('arc-') || id === 'overload' || id === 'overclock' || id === 'chain-lightning');
}

export function drawArcBurst(vfx: VfxEngine, x: number, z: number, radius = 1.4): void {
  vfx.stamps.spawn({
    kind: StampKind.ElectricBurst,
    palette: 'arc',
    x, y: 0.55, z,
    scale0: radius * 0.45, scale1: radius * 1.05,
    life: 0.16, overshoot: 1.25,
  });
}

export function drawArcBolt(vfx: VfxEngine, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, seed = 1): void {
  vfx.ribbons.lightningBolt(x0, y0, z0, x1, y1, z1, 'arc', 0.16, 0.14, seed, 1);
}
