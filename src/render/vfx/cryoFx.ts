import type { VfxEngine } from './core/VfxEngine';
import { StampKind, StampOrient } from './core/VfxStampPool';
import { ParticleKind } from './core/VfxParticlePool';
import { DECK_Y_BURST } from './core/VfxMotion';

export function isCryoProtocolId(id?: string): boolean {
  return !!id && (id.startsWith('cryo-') || id === 'whiteout' || id === 'frostbite' || id === 'permafrost' || id === 'cryo-nova');
}

export function drawCryoBurst(vfx: VfxEngine, x: number, z: number, radius = 1.6, angle = 0): void {
  vfx.stamps.spawn({
    kind: StampKind.FrostHex,
    palette: 'cryo',
    x, y: DECK_Y_BURST, z,
    scale0: radius * 0.4, scale1: radius * 1.12,
    rotation: angle, life: 0.28, orient: StampOrient.Deck, overshoot: 1.2,
  });
  const count = vfx.isLow ? 2 : 5;
  for (let i = 0; i < count; i++) {
    const a = angle + (i / count) * Math.PI * 2;
    vfx.particles.spawn({
      kind: ParticleKind.Shard,
      palette: 'cryo',
      x, y: 0.38, z,
      vx: Math.cos(a) * 2.8, vy: 2.0, vz: Math.sin(a) * 2.8,
      size: 0.1, life: 0.30, gravity: 7.5, drag: 1.5,
    });
  }
}
