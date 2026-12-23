import type { GameEffect } from '../../DepthGame';
import type { VfxEngine } from './core/VfxEngine';
import { StampKind, StampOrient } from './core/VfxStampPool';
import { DECK_Y_ZONE } from './core/VfxMotion';

export function isLogisticsOrStationId(id?: string): boolean {
  if (!id) return false;
  return (
    id.startsWith('station-') ||
    id.startsWith('logistics-') ||
    id === 'survey-post' ||
    id === 'supply-drop' ||
    id === 'med-beacon' ||
    id === 'ammo-bay'
  );
}

export function emitSpecializationMuzzle(
  vfx: VfxEngine | undefined,
  x: number, y: number, z: number,
  angle: number,
  spec: GameEffect['spec'],
): void {
  if (!vfx || !spec) return;
  const pal = spec === 'redline' ? 'plasma' : spec === 'fifth-rail' ? 'arc' : 'breacher';
  vfx.stamps.spawn({
    kind: StampKind.MuzzleFlare,
    palette: pal,
    x: x + Math.cos(angle) * 0.28,
    y,
    z: z + Math.sin(angle) * 0.28,
    scale0: 0.72, scale1: 1.05, aspect: 1.35,
    rotation: -angle, life: 0.08, orient: StampOrient.Deck,
  });
}

export function drawLogisticsBurst(vfx: VfxEngine, x: number, z: number, radius = 1.4, heal = false): void {
  vfx.stamps.spawn({
    kind: heal ? StampKind.HealPulse : StampKind.TacticalZone,
    palette: heal ? 'vitality' : 'logistics',
    x, y: DECK_Y_ZONE, z,
    scale0: radius * 0.45, scale1: radius * 1.1,
    life: 0.34, orient: StampOrient.Deck,
  });
}
