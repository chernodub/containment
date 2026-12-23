import type { VfxEngine } from './core/VfxEngine';
import { StampKind, StampOrient } from './core/VfxStampPool';
import { ParticleKind } from './core/VfxParticlePool';
import { DECK_Y_BURST } from './core/VfxMotion';

export function isPyroProtocolId(id?: string): boolean {
  return !!id && (id.startsWith('pyro-') || id === 'flashfire' || id === 'burnout' || id === 'wildfire' || id === 'thermal-lance');
}

export function drawPyroBurst(vfx: VfxEngine, x: number, z: number, radius = 1.6, angle = 0): void {
  vfx.stamps.spawn({
    kind: StampKind.FlameLick,
    palette: 'pyro',
    x, y: 0.48, z,
    scale0: radius * 0.65, scale1: radius * 1.15,
    life: 0.24, overshoot: 1.25,
  });
  vfx.stamps.spawn({
    kind: StampKind.ShockRing,
    palette: 'pyro',
    x, y: DECK_Y_BURST, z,
    scale0: radius * 0.35, scale1: radius * 1.1,
    life: 0.22, orient: StampOrient.Deck,
  });
  const count = vfx.isLow ? 2 : 5;
  for (let i = 0; i < count; i++) {
    const a = angle + (i / count) * Math.PI * 2;
    vfx.particles.spawn({
      kind: ParticleKind.Ember,
      palette: 'pyro',
      x, y: 0.35, z,
      vx: Math.cos(a) * 2.4, vy: 2.2 + (i % 2) * 0.9, vz: Math.sin(a) * 2.4,
      size: 0.09, life: 0.32, gravity: 3.5, drag: 1.8,
    });
  }
}
