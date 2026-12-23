import * as T from 'three';
import type { DepthGame, GameEffect } from '../../DepthGame';
import type { DivisionId } from '../../game/roguelike/divisions';
import type { WeaponSpecId } from '../../game/combat/CombatSystem';
import { EvolutionArt } from './EvolutionArt';
import type { VfxEngine } from './core/VfxEngine';
import type { VfxPaletteId } from './core/VfxPalette';
import { StampKind, StampOrient } from './core/VfxStampPool';
import { DECK_Y_ZONE } from './core/VfxMotion';
import { drawPyroBurst, drawPyroRelay } from './pyroFx';
import { drawCryoBurst } from './cryoFx';
import { drawArcBolt, drawArcBurst, drawArcOrb } from './arcFx';
import { drawOrdnanceBurst } from './ordnanceFx';
import { drawLogisticsBurst, isLogisticsOrStationId } from './logisticsFx';

const UNIT = 32;

export interface BoonFeedback {
  flash(x: number, y: number, z: number, color: number, intensity: number, radius: number, duration: number, priority: number): void;
  shockwave(x: number, z: number, radius: number, strength: number, duration: number): void;
  heat(x: number, z: number, radius: number, strength: number, duration: number): void;
  implode?(x: number, z: number, radius: number, strength: number, duration: number): void;
  bounce?(x: number, z: number, radius: number, colorHex: number, strength: number, duration: number): void;
}

function boonPalette(boon?: GameEffect['boon'], element?: string): VfxPaletteId {
  if (element === 'ice' || boon === 'frost' || boon === 'shatter' || boon === 'field') return 'cryo';
  if (element === 'fire' || boon === 'burn' || boon === 'combustion') return 'pyro';
  if (element === 'arc' || boon === 'arc' || boon === 'charge') return 'arc';
  if (boon === 'leech') return 'vitality';
  if (boon === 'shield' || boon === 'poison') return 'logistics';
  return 'breacher';
}

/**
 * Clean-slate boon VFX router backed 100% by `VfxEngine`.
 * All legacy BoonBatch / BoonMeshPool / Cel*Pool / volumetric shaders have been purged.
 */
export class BoonVisuals {
  readonly evolution = new EvolutionArt();
  private vfx: VfxEngine;
  private feedback: BoonFeedback;
  private boltSeed = 1;

  constructor(vfx: VfxEngine, feedback: BoonFeedback) {
    this.vfx = vfx;
    this.feedback = feedback;
    this.evolution.setVfxEngine(vfx);
  }

  prepare(): Promise<void> {
    return Promise.resolve();
  }

  setOptions(_low: boolean, _reducedMotion: boolean, _flashScale: number): void {
    // Options are owned by VfxEngine directly.
  }

  setBuildState(_tier: number, _primary?: DivisionId, _warningNear?: boolean): void {}

  spark(from: T.Vector3, to: T.Vector3): void {
    drawArcBolt(this.vfx, from.x, from.y, from.z, to.x, to.y, to.z, this.boltSeed++);
  }

  recordSpecBurst(
    spec: WeaponSpecId,
    x: number, y: number, z: number,
    angle: number,
    radius = 0,
    _heavy = false,
    _heatFraction = 0.75,
  ): void {
    if (spec === 'fast-fuse') {
      drawOrdnanceBurst(this.vfx, x, z, Math.max(1.2, radius), angle);
    } else if (spec === 'redline') {
      this.vfx.emitImpact(x, y, z, angle, 'plasma', false, false);
    } else if (spec === 'fifth-rail') {
      this.vfx.emitImpact(x, y, z, angle, 'arc', false, false);
    } else {
      this.vfx.emitImpact(x, y, z, angle, 'breacher', false, false);
    }
  }

  event(e: GameEffect): boolean {
    const x = e.x / UNIT, z = e.y / UNIT;
    const r = Math.max(0.85, (e.radius ?? 54) / UNIT);
    const angle = e.angle ?? 0;

    if (e.elementalImpact) {
      const el = e.elementalImpact.element;
      if (el === 'fire') drawPyroBurst(this.vfx, x, z, r, angle, r > 1.4);
      else if (el === 'ice') drawCryoBurst(this.vfx, x, z, r, angle);
      else drawArcBurst(this.vfx, x, z, r);
      return true;
    }

    if (e.type === 'card-paid' || e.type === 'protocol-trigger') {
      drawLogisticsBurst(this.vfx, x, z, r, false);
      return true;
    }

    if (e.type === 'boon') {
      if (isLogisticsOrStationId(e.meta?.id) || e.boon === 'shield' || e.boon === 'leech') {
        drawLogisticsBurst(this.vfx, x, z, r, e.boon === 'leech');
        return true;
      }
      const pal = boonPalette(e.boon);
      if (pal === 'pyro') {
        if (e.targetX !== undefined && e.targetY !== undefined) {
          drawPyroRelay(this.vfx, x, z, e.targetX / UNIT, e.targetY / UNIT);
        } else {
          drawPyroBurst(this.vfx, x, z, r, angle, e.boon === 'combustion');
        }
      } else if (pal === 'cryo') {
        drawCryoBurst(this.vfx, x, z, r, angle);
      } else if (pal === 'arc') {
        if (e.meta?.id?.includes('orb') || e.boon === 'charge') {
          drawArcOrb(this.vfx, x, z, Math.max(0.75, r * 0.72));
        } else {
          drawArcBurst(this.vfx, x, z, r);
        }
        if (e.targetX !== undefined && e.targetY !== undefined) {
          drawArcBolt(this.vfx, x, 0.76, z, e.targetX / UNIT, 0.76, e.targetY / UNIT, this.boltSeed++);
        }
      } else {
        if (e.meta?.id?.includes('mine')) {
          this.vfx.meshes.spawn({
            kind: 'tactical_beacon', palette: 'breacher',
            x, y: 0, z, scale0: 0.75, scale1: 0.75, life: 0.35, dissolveStart: 0.85,
          });
          this.vfx.stamps.spawn({
            kind: StampKind.ReticleMarker, palette: 'breacher',
            x, y: DECK_Y_ZONE, z, scale0: r * 1.15, scale1: r * 1.25, life: 0.32, orient: StampOrient.Deck,
          });
        } else {
          drawOrdnanceBurst(this.vfx, x, z, r, angle);
        }
      }
      void this.feedback;
      return true;
    }
    return false;
  }

  update(_dt: number, _game: DepthGame | undefined, _frustum: T.Frustum | undefined, _low: boolean, _reducedMotion: boolean, _flashScale: number): void {
    // VfxEngine.update is called by AttackEffects directly.
  }

  get hasMotion(): boolean {
    return false;
  }

  clear(): void {
    this.evolution.clear();
  }

  dispose(): void {
    this.evolution.dispose();
  }
}
