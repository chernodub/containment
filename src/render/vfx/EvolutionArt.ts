import type { GameEffect } from '../../DepthGame';
import type { Signature } from '../../game/roguelike/EvolutionRuntime';
import type { BoonVisualMeta } from '../../game/roguelike/boonMeta';
import type { VfxEngine } from './core/VfxEngine';
import { upsertGhostGun, upsertHiveNode } from './ArcSignatures';
import { upsertPyroPhoenix, upsertWhirlDraft } from './pyroFields';
import { StampKind, StampOrient } from './core/VfxStampPool';
import type { VfxPaletteId } from './core/VfxPalette';
import { DECK_Y_BURST } from './core/VfxMotion';
import {
  drawPyroFuse,
  drawPyroSignature,
  drawPyroMeteor,
  drawPyroPhoenix,
  drawPyroSteam,
  drawPyroSun,
  drawPyroTwister,
  upsertPyroSteam,
  upsertPyroSun,
  upsertPyroTwister,
} from './pyroFx';
import {
  drawCryoDebt,
  drawCryoIcicle,
  drawCryoWave,
  drawCryoWell,
  upsertCryoDebt,
  upsertCryoWell,
} from './cryoFx';
import {
  drawArcCircuitAnchor,
  drawArcEcho,
  drawArcHalo,
  drawArcPulse,
  drawArcPulseHit,
  drawArcRail,
  drawArcThunder,
  drawArcWire,
  drawTeslaPylon,
  upsertArcCircuitAnchor,
  upsertArcHalo,
  upsertArcWire,
  upsertTeslaPylon,
} from './arcFx';
import {
  drawOrdnanceCrack,
  drawOrdnanceDrive,
  drawOrdnanceFracture,
  drawOrdnanceOrbit,
  drawOrdnanceVault,
  upsertOrdnanceMine,
  upsertOrdnanceOrbit,
  upsertOrdnanceVault,
} from './ordnanceFx';

const UNIT = 32;

export function formPalette(form?: GameEffect['form']): VfxPaletteId | undefined {
  if (!form) return undefined;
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

const MAX_TRIGGERED_SIGNATURES = 128;

/**
 * Clean-slate weapon evolution & 26-signature legend/synergy VFX router backed 100% by `VfxEngine`.
 * Separates smooth persistent signatures (keyed persistent handles refreshed every frame, zero CastPulse)
 * from one-shot event signatures (fired ONCE per entry/ID transition).
 */
export class EvolutionArt {
  private vfx?: VfxEngine;
  private seed = 101;
  private readonly triggeredOneShots = new Set<string>();
  private readonly seenOneShots = new Set<string>();
  setVfxEngine(vfx: VfxEngine): void { this.vfx = vfx; }

  /** Single unified muzzle flash lives in AttackEffects.shot (tinted via formPalette). */
  muzzle(_x: number, _y: number, _z: number, _angle: number, _form?: GameEffect['form']): void {}

  beginSignatureFrame(): void {
    this.seenOneShots.clear();
  }

  endSignatureFrame(): void {
    for (const key of this.triggeredOneShots) {
      if (!this.seenOneShots.has(key)) this.triggeredOneShots.delete(key);
    }
  }

  burst(e: GameEffect): void {
    const vfx = this.vfx;
    if (!vfx) return;
    const x = e.x / UNIT, z = e.y / UNIT;
    const pal = formPalette(e.form) ?? 'ballistic';
    const kind = e.form === 'Rime' || e.form === 'Hail' ? StampKind.FrostHex
      : e.form === 'Circuit' || e.form === 'Fork' || e.form === 'Halo' ? StampKind.ElectricBurst
      : e.form === 'Flare' || e.form === 'Daybreak' ? StampKind.FlameLick
      : StampKind.ImpactStar;
    vfx.stamps.spawn({
      kind,
      palette: pal,
      x, y: kind === StampKind.FrostHex ? DECK_Y_BURST : 0.62, z,
      scale0: 0.68, scale1: 1.48, life: 0.22, overshoot: 1.06,
      orient: kind === StampKind.FrostHex ? StampOrient.Deck : StampOrient.Billboard,
      hdr: 1.12,
    });
  }

  /**
   * Called EVERY frame from `BoonVisuals.update()` -> `forEachSignature()`.
   * Persistent signatures use keyed persistent handles (zero respawn blink, zero CastPulse).
   * One-shot event signatures fire ONCE on state entry/transition and are deduplicated while live.
   */
  upsertPersistentSignature(
    key: string,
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
    const endX = ex !== undefined ? ex / UNIT : x + Math.cos(phase * 0.6) * r;
    const endZ = ez !== undefined ? ez / UNIT : z + Math.sin(phase * 0.6) * r;

    switch (kind) {
      case 'sun':
        upsertPyroSun(vfx, key, x, z, Math.max(2.0, r), phase);
        return;
      case 'twister':
        upsertPyroTwister(vfx, key, x, z, Math.max(1.6, r), phase);
        if (ex !== undefined && ez !== undefined) upsertWhirlDraft(vfx, key, x, z, endX, endZ, phase);
        return;
      case 'phoenix':
        upsertPyroPhoenix(vfx, x, z, endX, endZ, r, phase, _meta?.stacks === 1);
        return;
      case 'well':
        upsertCryoWell(vfx, key, x, z, r);
        return;
      case 'orbit':
        upsertOrdnanceOrbit(vfx, key, x, z, endX, endZ);
        return;
      case 'turret':
        if (_meta?.id === 'ghost-gun') upsertGhostGun(vfx, key, x, z, endX, endZ);
        else upsertTeslaPylon(vfx, key, x, z, Math.max(1.8, r));
        return;
      case 'halo':
        upsertArcHalo(vfx, key, x, z, Math.max(1.4, r), phase);
        return;
      case 'vault':
        upsertOrdnanceVault(vfx, key, x, z, _meta?.stacks ?? radius);
        return;
      case 'steam':
        upsertPyroSteam(vfx, key, x, z, Math.max(1.8, r), phase);
        return;
      case 'circuit-anchor':
        upsertArcCircuitAnchor(vfx, key, x, z, Math.max(1.8, r), phase);
        return;
      case 'wire':
        if (_meta?.id === 'hive-mind') {
          upsertHiveNode(vfx, key, x, z, ex === undefined ? undefined : endX, ez === undefined ? undefined : endZ, _meta.stacks === 1);
        } else if (ex !== undefined && ez !== undefined) upsertArcWire(vfx, key, x, z, endX, endZ);
        return;
      case 'debt':
        upsertCryoDebt(vfx, key, x, z, Math.max(1.4, r), durationMs);
        return;
      case 'fuse':
        upsertOrdnanceMine(vfx, key, x, z, Math.max(1.2, r), 0, durationMs, 'fuse');
        return;
      default: {
        // One-shot signatures fire once per stable slot, regardless of movement.
        this.seenOneShots.add(key);
        if (this.triggeredOneShots.has(key)) return;
        if (this.triggeredOneShots.size >= MAX_TRIGGERED_SIGNATURES) {
          this.triggeredOneShots.clear();
        }
        this.triggeredOneShots.add(key);
        this.signature(kind, ax, az, radius, durationMs, ex, ez, _meta, phase, implode);
      }
    }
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
        drawCryoWell(vfx, x, z, r, durationMs, false, _meta?.id, implode);
        break;
      case 'collapse':
        drawCryoWell(vfx, x, z, r, durationMs, true, _meta?.id, implode);
        break;
      case 'orbit':
        drawOrdnanceOrbit(vfx, x, z, endX, endZ);
        break;
      case 'icicle':
        drawCryoIcicle(vfx, x, z, endX, endZ, r, durationMs);
        break;
      case 'wave':
        drawCryoWave(vfx, x, z, r, durationMs);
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
        drawArcEcho(vfx, x, z, ex === undefined ? x : endX, ez === undefined ? z : endZ, this.seed++);
        break;
      case 'fracture':
        drawOrdnanceFracture(vfx, x, z, endX, endZ, Math.max(1.4, r));
        break;
      case 'wire':
        drawArcWire(vfx, x, z, endX, endZ, this.seed++);
        break;
      case 'pulse':
        if (ex !== undefined && ez !== undefined) {
          drawArcPulseHit(vfx, x, z, endX, endZ, this.seed++, _meta);
        } else drawArcPulse(vfx, x, z, Math.max(1.4, r), this.seed++);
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
        drawPyroFuse(vfx, x, z, r, durationMs, _meta?.id);
        break;
      case 'fire':
        drawPyroSignature(vfx, x, z, r, phase, _meta?.id);
        break;
      case 'crack':
        drawOrdnanceCrack(vfx, x, z, Math.max(1.5, r), phase);
        break;
      case 'halo':
        drawArcHalo(vfx, x, z, Math.max(1.4, r), phase, _meta?.stacks === 2);
        break;
      case 'debt':
        drawCryoDebt(vfx, x, z, Math.max(1.4, r), false);
        break;
      case 'paid':
        drawCryoDebt(vfx, x, z, Math.max(1.6, r), true);
        break;
      case 'vault':
        drawOrdnanceVault(vfx, x, z, Math.max(1.8, r), phase);
        break;
      case 'steam':
        drawPyroSteam(vfx, x, z, Math.max(1.8, r), phase, durationMs, _meta?.id === 'cryo-pyro');
        break;
      case 'circuit-anchor':
        drawArcCircuitAnchor(vfx, x, z, Math.max(1.8, r), phase);
        break;
    }
  }

  clear(): void {
    this.triggeredOneShots.clear();
    this.seenOneShots.clear();
  }
  dispose(): void {
    this.clear();
  }
}
