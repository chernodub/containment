import type { GameEffect } from '../../DepthGame';
import type { Signature } from '../../game/roguelike/EvolutionRuntime';
import type { BoonVisualMeta } from '../../game/roguelike/boonMeta';
import type { VfxEngine } from './core/VfxEngine';
import { StampKind, StampOrient } from './core/VfxStampPool';
import type { VfxPaletteId } from './core/VfxPalette';
import { DECK_Y_BURST } from './core/VfxMotion';
import { drawPyroBurst, drawPyroMeteor, drawPyroPhoenix, drawPyroSteam, drawPyroSun, drawPyroTwister } from './pyroFx';
import { drawCryoDebt, drawCryoIcicle, drawCryoWave, drawCryoWell } from './cryoFx';
import { drawArcCircuitAnchor, drawArcEcho, drawArcHalo, drawArcPulse, drawArcRail, drawArcThunder, drawArcWire, drawTeslaPylon } from './arcFx';
import { drawOrdnanceCrack, drawOrdnanceDrive, drawOrdnanceFracture, drawOrdnanceMine, drawOrdnanceOrbit, drawOrdnanceVault } from './ordnanceFx';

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
 * Clean-slate weapon evolution & 26-signature legend/synergy VFX router backed 100% by `VfxEngine`.
 */
export class EvolutionArt {
  private vfx?: VfxEngine;
  private seed = 101;
  setVfxEngine(vfx: VfxEngine): void { this.vfx = vfx; }

  muzzle(x: number, y: number, z: number, angle: number, form?: GameEffect['form']): void {
    const vfx = this.vfx;
    if (!vfx || !form) return;
    const pal = formPalette(form);
    vfx.emitMuzzle(x, y, z, angle, pal, form === 'Daybreak' || form === 'Quake' ? 1.32 : 1.15, false, 10);
  }

  burst(e: GameEffect): void {
    const vfx = this.vfx;
    if (!vfx) return;
    const x = e.x / UNIT, z = e.y / UNIT;
    const pal = formPalette(e.form);
    const kind = e.form === 'Rime' || e.form === 'Hail' ? StampKind.FrostHex
      : e.form === 'Circuit' || e.form === 'Fork' || e.form === 'Halo' ? StampKind.ElectricBurst
      : e.form === 'Flare' || e.form === 'Daybreak' ? StampKind.FlameLick
      : StampKind.ImpactStar;
    vfx.stamps.spawn({
      kind,
      palette: pal,
      x, y: kind === StampKind.FrostHex ? DECK_Y_BURST : 0.62, z,
      scale0: 0.72, scale1: 1.65, life: 0.20, overshoot: 1.28,
      orient: kind === StampKind.FrostHex ? StampOrient.Deck : StampOrient.Billboard,
      hdr: 1.32,
    });
  }

  /** Dispatch ALL 26 Evolution / Legend / Synergy Signature kinds onto the GKIP VfxEngine. */
  signature(
    kind: Signature,
    ax: number, az: number,
    radius: number,
    durationMs: number,
    ex?: number, ez?: number,
    _meta?: BoonVisualMeta,
    phase = 0,
    implode?: (x: number, z: number, r: number, s: number, d: number) => void,
  ): void {
    const vfx = this.vfx;
    if (!vfx) return;
    const x = ax / UNIT, z = az / UNIT;
    const r = Math.max(0.85, radius / UNIT);
    const endX = ex !== undefined ? ex / UNIT : x + Math.cos(phase) * r;
    const endZ = ez !== undefined ? ez / UNIT : z + Math.sin(phase) * r;

    switch (kind) {
      case 'well':
        drawCryoWell(vfx, x, z, r, false, phase, implode);
        break;
      case 'collapse':
        drawCryoWell(vfx, x, z, r, true, phase, implode);
        break;
      case 'orbit':
        drawOrdnanceOrbit(vfx, x, z, Math.max(1.8, r), phase);
        break;
      case 'icicle':
        drawCryoIcicle(vfx, x, z, endX, endZ, r);
        break;
      case 'wave':
        drawCryoWave(vfx, x, z, endX, endZ, Math.max(1.6, r));
        break;
      case 'sun':
        drawPyroSun(vfx, x, z, Math.max(2.0, r), phase);
        break;
      case 'twister':
        drawPyroTwister(vfx, x, z, Math.max(1.6, r), phase);
        break;
      case 'meteor':
        drawPyroMeteor(vfx, x, z, Math.max(2.2, r), durationMs);
        break;
      case 'phoenix':
        drawPyroPhoenix(vfx, x, z, Math.max(2.4, r), phase);
        break;
      case 'echo':
        drawArcEcho(vfx, x, z, endX, endZ, this.seed++);
        break;
      case 'fracture':
        drawOrdnanceFracture(vfx, x, z, endX, endZ, Math.max(1.4, r));
        break;
      case 'wire':
        drawArcWire(vfx, x, z, endX, endZ, this.seed++);
        break;
      case 'pulse':
        drawArcPulse(vfx, x, z, Math.max(1.4, r), this.seed++);
        break;
      case 'turret':
        drawTeslaPylon(vfx, x, z, Math.max(1.8, r), 0.22, true);
        break;
      case 'thunder':
        drawArcThunder(vfx, x, z, Math.max(2.0, r), this.seed++);
        break;
      case 'rail':
        drawArcRail(vfx, x, z, endX, endZ, Math.max(0.45, r * 0.45));
        break;
      case 'drive':
        drawOrdnanceDrive(vfx, x, z, endX, endZ, Math.max(0.55, r * 0.5));
        break;
      case 'fuse':
        drawOrdnanceMine(vfx, x, z, Math.max(1.2, r), 0, durationMs, true);
        break;
      case 'fire':
        drawPyroBurst(vfx, x, z, Math.max(1.4, r), phase, true);
        break;
      case 'crack':
        drawOrdnanceCrack(vfx, x, z, Math.max(1.5, r), phase);
        break;
      case 'halo':
        drawArcHalo(vfx, x, z, Math.max(1.4, r), phase);
        break;
      case 'debt':
        drawCryoDebt(vfx, x, z, Math.max(1.4, r), durationMs, false);
        break;
      case 'paid':
        drawCryoDebt(vfx, x, z, Math.max(1.6, r), 0, true);
        break;
      case 'vault':
        drawOrdnanceVault(vfx, x, z, Math.max(1.8, r), phase);
        break;
      case 'steam':
        drawPyroSteam(vfx, x, z, Math.max(1.8, r), phase);
        break;
      case 'circuit-anchor':
        drawArcCircuitAnchor(vfx, x, z, Math.max(1.8, r), phase);
        break;
    }
  }

  clear(): void {}
  dispose(): void {}
}
