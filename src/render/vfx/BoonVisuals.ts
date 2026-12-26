import * as T from 'three';
import type { DepthGame, GameEffect } from '../../DepthGame';
import { ARC_STEP_SECONDS } from '../../game/roguelike/elementalImpact';
import type { DivisionId } from '../../game/roguelike/divisions';
import type { WeaponSpecId } from '../../game/combat/CombatSystem';
import type { Signature } from '../../game/roguelike/EvolutionRuntime';
import type { BoonVisualMeta } from '../../game/roguelike/boonMeta';
import type { BoonSiteMeta } from '../../game/roguelike/ElementalRuntime';
import { createEscalationProfile, resolveEscalation } from './BoonEscalation';
import { EvolutionArt } from './EvolutionArt';
import type { VfxEngine } from './core/VfxEngine';
import type { VfxPaletteId } from './core/VfxPalette';
import { StampKind, StampOrient } from './core/VfxStampPool';
import { RibbonOrient } from './core/VfxRibbonPool';
import { DECK_Y_ZONE } from './core/VfxMotion';
import { drawPyroBoon, drawPyroBurst, drawPyroRelay, isPyroProtocolId } from './pyroFx';
import { upsertPyroZoneRim } from './pyroFields';
import { drawCryoBurst, drawCryoIcicle, drawCryoImpact, drawCryoStripTiles, isCryoProtocolId, upsertCryoIceZone } from './cryoFx';
import { upsertArcFlight } from './ArcSignatures';
import { drawArcBolt, drawArcBurst, drawArcOrb, drawArcPulse, drawArcWire, drawBoonBolt, isArcProtocolId, upsertArcCharge, upsertArcOrb, upsertArcRodAnchor } from './arcFx';
import { drawOrdnanceBurst, upsertOrdnanceBullRush, upsertOrdnanceMine } from './ordnanceFx';
import { drawOrdnanceEvent, isOrdnanceEvent } from './ordnanceEvents';
import {
  drawLogisticsBurst,
  drawLogisticsEvent,
  ownsLogisticsReceipt,
  drawSpecBurst,
  isLogisticsOrStationId,
  upsertFlightDeckSite,
  upsertSurveyPostSite,
} from './logisticsFx';

const UNIT = 32;

// These protocols emit their own contact, flight or deployment. The HUD
// payment receipt can be at the caster, far away from the effect itself.
const HAS_NATIVE_EFFECT = new Set([
  'storm-network', 'arc-filament', 'twin-pylon', 'weapon-circuit', 'weapon-fork', 'weapon-halo',
  'superconductor', 'plasma-arc', 'ground-fault', 'ice-lance', 'avalanche', 'brittle-impact',
  'shattershot', 'zero-kelvin', 'firestorm', 'flash-vent', 'backdraft', 'scavenger',
  'combustion', 'volatile-remains', 'meteor-slam', 'comet-trail',
]);

export interface BoonFeedback {
  flash(x: number, y: number, z: number, color: number, intensity: number, radius: number, duration: number, priority: number): void;
  shockwave(x: number, z: number, radius: number, strength: number, duration: number): void;
  heat(x: number, z: number, radius: number, strength: number, duration: number): void;
  implode?(x: number, z: number, radius: number, strength: number, duration: number): void;
  bounce?(x: number, z: number, radius: number, colorHex: number, strength: number, duration: number): void;
}

function boonPalette(
  boon?: GameEffect['boon'],
  elements?: GameEffect['elements'],
  id?: string,
): VfxPaletteId {
  if (boon === 'leech') return 'vitality';
  if (boon === 'shield' || boon === 'poison') return 'logistics';
  if (boon === 'frost' || boon === 'shatter' || boon === 'field') return 'cryo';
  if (boon === 'burn' || boon === 'combustion') return 'pyro';
  if (boon === 'arc' || boon === 'charge') return 'arc';
  if (elements?.includes('ice')) return 'cryo';
  if (elements?.includes('fire')) return 'pyro';
  if (elements?.includes('poison')) return 'logistics';
  if (id) {
    if (isCryoProtocolId(id) || /cryo|ice|frost|cold|glacier|rime|sleet|hail|prism|shatter|zero-kelvin/.test(id)) return 'cryo';
    if (isArcProtocolId(id) || /arc|storm|hive|volt|shock|circuit|tesla|coil|bolt|lightning|spark|overclock|overload|echo|switchyard/.test(id)) return 'arc';
    if (isPyroProtocolId(id) || /pyro|fire|burn|cinder|flame|ember|solar|sun|meteor|phoenix|meltdown|napalm|thermal|kiln|ignit/.test(id)) return 'pyro';
  }
  return 'breacher';
}

const COALESCE_SLOTS = 16;
const COALESCE_DIST_SQ = 1.2 * 1.2;
const COALESCE_WINDOW_SEC = 0.12;

interface CoalesceEntry {
  x: number;
  z: number;
  t: number;
  tag: string;
}

/**
 * Clean-slate boon, live-site, signature, flight & station VFX router backed 100% by `VfxEngine`.
 * All live sites, buffs, indicators, flights & persistent signatures use keyed persistent handles
 * refreshed smoothly every frame (ZERO 4-6 Hz respawn blinking!).
 */
export class BoonVisuals {
  readonly evolution = new EvolutionArt();
  private vfx: VfxEngine;
  private feedback: BoonFeedback;
  private boltSeed = 1;
  private phase = 0;
  private readonly esc = createEscalationProfile();
  private readonly tmpBounds = new T.Sphere();
  private activeLow = false;
  private reducedMotion = false;
  private flashScale = 1;
  private activeLive = false;
  private room?: DepthGame['geometry'];
  private marineX?: number;
  private marineZ?: number;
  private activeFrustum: T.Frustum | undefined;
  private orbSiteIdx = 0;
  private sigIdx = 0;
  private elemFlightIdx = 0;
  private kinFlightIdx = 0;
  private readonly coalesceRing: CoalesceEntry[] = Array.from({ length: COALESCE_SLOTS }, () => ({
    x: 0, z: 0, t: -99, tag: '',
  }));
  private coalesceCursor = 0;

  private shouldCoalesce(x: number, z: number, tag: string): boolean {
    const now = this.vfx.elapsedTime;
    for (let i = 0; i < COALESCE_SLOTS; i++) {
      const e = this.coalesceRing[i];
      if (now - e.t > COALESCE_WINDOW_SEC || e.tag !== tag) continue;
      const dx = e.x - x, dz = e.z - z;
      if (dx * dx + dz * dz <= COALESCE_DIST_SQ) return true;
    }
    const slot = this.coalesceRing[this.coalesceCursor];
    this.coalesceCursor = (this.coalesceCursor + 1) % COALESCE_SLOTS;
    slot.x = x; slot.z = z; slot.t = now; slot.tag = tag;
    return false;
  }

  // Bound visitor closures (allocated ONCE — zero per-frame garbage!)
  private readonly visitBoonSite = (
    kind: 'ice' | 'cinder' | 'mine' | 'orb' | 'fuse' | 'fuse-short' | 'fuse-dash' | 'charge-demo' | 'primer',
    x: number,
    y: number,
    radius: number,
    remainingMs: number,
    armingMs: number,
    meta?: BoonSiteMeta,
  ): void => {
    const wx = x / UNIT, wz = y / UNIT;
    const r = Math.max(0.75, radius / UNIT);
    if (!this.inView(wx, wz, r + 1)) return;
    this.activeLive = true;
    // Coarsen cinder/ice pool keys (~1.25m cells) so stacked pellet pools share ONE clean persistent ring
    // instead of piling up 10 overlapping bullseyes.
    const qKey = kind === 'primer' ? 'site:primer' : kind === 'orb'
      ? `site:orb:${this.orbSiteIdx++}`
      : (kind === 'cinder' || kind === 'ice')
        ? `site:${kind}:${Math.round(wx * 0.8)}:${Math.round(wz * 0.8)}`
        : `site:${kind}:${Math.round(wx * 2)}:${Math.round(wz * 2)}`;
    switch (kind) {
      case 'ice':
        upsertCryoIceZone(this.vfx, qKey, wx, wz, r, meta?.form);
        break;
      case 'cinder':
        upsertPyroZoneRim(this.vfx, qKey, wx, wz, r, 'cinder', this.phase, false, Math.min(1, remainingMs / 390));
        break;
      case 'orb':
        upsertArcOrb(this.vfx, qKey, wx, wz, r, meta?.form, this.phase);
        break;
      case 'mine':
      case 'charge-demo':
      case 'primer':
      case 'fuse':
      case 'fuse-short':
      case 'fuse-dash':
        upsertOrdnanceMine(this.vfx, qKey, wx, wz, r, armingMs, remainingMs, kind, meta?.form, meta?.angle);
        break;
    }
  };

  private readonly visitSignature = (
    kind: Signature,
    at: { x: number; y: number },
    radius: number,
    durationMs: number,
    end?: { x: number; y: number },
    meta?: BoonVisualMeta,
  ): void => {
    const wx = at.x / UNIT, wz = at.y / UNIT;
    const r = Math.max(0.85, radius / UNIT);
    if (!this.inView(wx, wz, r + 2)) return;
    this.activeLive = true;
    const key = `sig:${kind}:${this.sigIdx++}`;
    this.evolution.upsertPersistentSignature(
      key, kind, at.x, at.y, radius, durationMs,
      end?.x, end?.y, meta, this.phase,
      this.feedback.implode,
    );
  };

  private readonly visitElementalFlight = (
    element: 'fire' | 'ice' | 'arc',
    at: { x: number; y: number },
    angle: number,
    _age: number,
    _duration: number,
    speed: number,
  ): void => {
    const wx = at.x / UNIT, wz = at.y / UNIT;
    if (!this.inView(wx, wz, 1.5)) return;
    this.activeLive = true;
    const pal: VfxPaletteId = element === 'fire' ? 'pyro' : element === 'ice' ? 'cryo' : 'arc';
    const tail = Math.min(1.8, Math.max(0.45, (speed / UNIT) * 0.08));
    const key = `elem-flight:${this.elemFlightIdx++}`;
    if (element === 'arc') {
      upsertArcFlight(this.vfx, key, wx, wz, angle, tail);
      return;
    }
    if (element === 'fire') {
      this.vfx.upsertPersistentStamp(`${key}:tail`, {
        kind: StampKind.FlameLick, palette: 'pyro', orient: StampOrient.Deck, follow: true,
        x: wx - Math.cos(angle) * tail * 0.39, y: 0.72, z: wz - Math.sin(angle) * tail * 0.39,
        scale: tail * 1.24, aspect: 0.41, rotation: Math.PI / 2 - angle,
        fadeInSec: 0.05, fadeOutSec: 0.11, hdr: 1.08,
      });
    }
    this.vfx.upsertPersistentRibbon(key, {
      palette: pal, follow: true,
      x0: wx - Math.cos(angle) * tail, y0: 0.72, z0: wz - Math.sin(angle) * tail,
      x1: wx, y1: 0.72, z1: wz,
      w0: 0.06, w1: 0.14,
      orient: RibbonOrient.CameraFacing,
      inkWidth: 0.10,
      hdr: 1.08,
      fadeInSec: 0.05,
      fadeOutSec: 0.10,
    });
  };

  private readonly visitKineticFlight = (
    at: { x: number; y: number },
    angle: number,
    _age: number,
    _duration: number,
    speed: number,
    tier: 3 | 5,
  ): void => {
    const wx = at.x / UNIT, wz = at.y / UNIT;
    if (!this.inView(wx, wz, 1.5)) return;
    this.activeLive = true;
    const tail = Math.min(2.0, Math.max(0.55, (speed / UNIT) * 0.09));
    this.vfx.upsertPersistentRibbon(`kin-flight:${this.kinFlightIdx++}`, {
      palette: 'breacher', follow: true,
      x0: wx - Math.cos(angle) * tail, y0: 0.74, z0: wz - Math.sin(angle) * tail,
      x1: wx, y1: 0.74, z1: wz,
      w0: 0.07, w1: tier === 5 ? 0.20 : 0.14,
      orient: RibbonOrient.CameraFacing,
      inkWidth: 0.10,
      hdr: 1.10,
      fadeInSec: 0.05,
      fadeOutSec: 0.10,
    });
  };

  constructor(vfx: VfxEngine, feedback: BoonFeedback) {
    this.vfx = vfx;
    this.feedback = feedback;
    this.evolution.setVfxEngine(vfx);
  }

  private inView(x: number, z: number, radius: number): boolean {
    if (!this.activeFrustum) return true;
    this.tmpBounds.center.set(x, 0.6, z);
    this.tmpBounds.radius = radius;
    return this.activeFrustum.intersectsSphere(this.tmpBounds);
  }

  prepare(): Promise<void> {
    return Promise.resolve();
  }

  setOptions(low: boolean, reducedMotion: boolean, flashScale: number): void {
    this.activeLow = low;
    this.reducedMotion = reducedMotion;
    this.flashScale = Math.max(0, Math.min(1, flashScale));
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
    heavy = false,
    heatFraction = 0.75,
  ): void {
    drawSpecBurst(this.vfx, spec, x, y, z, angle, radius, heavy, heatFraction);
  }

  event(e: GameEffect): boolean {
    // A Core payment is a UI receipt. Its ability already owns the actual
    // impact and area. Never explode again on the first enemy that paid it.
    if (e.type === 'card-paid' && (e.card?.startsWith('ability:') || e.card === 'boon:time-debt')) return true;
    if (ownsLogisticsReceipt(e)) return true;
    const x = e.x / UNIT, z = e.y / UNIT;
    const r = Math.max(0.85, (e.radius ?? 54) / UNIT);
    const angle = e.angle ?? 0;
    const esc = resolveEscalation(e.meta, this.activeLow, this.esc);

    if (e.signature) {
      this.evolution.signature(
        e.signature,
        e.x, e.y,
        e.radius ?? 68,
        e.durationMs ?? 320,
        e.targetX, e.targetY,
        e.meta,
        this.phase,
        this.feedback.implode,
      );
      return true;
    }

    if (e.elementalImpact) {
      const el = e.elementalImpact.element;
      const merged = !!e.elementalImpact.burstOwner || this.shouldCoalesce(x, z, `elem:${el}`);
      if (el === 'arc') {
        // Carriers may land together. Share the local flare only, keeping
        // every outbound hop in the same conduction order as the audio.
        if (!merged) drawArcBurst(this.vfx, x, z, r, esc);
        let px = x, pz = z, delay = 0;
        for (const hit of e.elementalImpact.hits) {
          const tx = hit.x / UNIT, tz = hit.y / UNIT;
          drawArcWire(this.vfx, px, pz, tx, tz, this.boltSeed++, delay);
          px = tx; pz = tz; delay += ARC_STEP_SECONDS;
        }
        return true;
      }
      if (el === 'fire') {
        // Simultaneous carriers can share a flash but land on distinct recipients.
        if (!merged) drawPyroBurst(this.vfx, x, z, r, e.elementalImpact.angle, false, esc);
        for (const hit of e.elementalImpact.hits) drawPyroRelay(this.vfx, x, z, hit.x / UNIT, hit.y / UNIT);
      } else if (el === 'ice') {
        if (!merged) drawCryoImpact(this.vfx, x, z, r, e.elementalImpact.angle, e.meta?.id, esc);
        for (const hit of e.elementalImpact.hits) {
          drawCryoIcicle(this.vfx, x, z, hit.x / UNIT, hit.y / UNIT, .57, 123);
        }
      }
      return true;
    }

    const effectId = e.meta?.id ?? e.protocol;

    if (isOrdnanceEvent(e)) {
      // Separate a device's arm/burst receipts. Targeted pellets can share an
      // origin, so coalesce only if their destinations coincide.
      const ax = e.targetX !== undefined ? e.targetX / UNIT : x;
      const az = e.targetY !== undefined ? e.targetY / UNIT : z;
      if (!this.shouldCoalesce(ax, az, 'kin:' + effectId + ':' + (e.boon ?? e.type))) {
        drawOrdnanceEvent(this.vfx, e, esc, this.feedback.implode, this.room);
      }
      return true;
    }

    if (e.type === 'card-paid' || e.type === 'protocol-trigger') {
      if (effectId && HAS_NATIVE_EFFECT.has(effectId)) return true;
      if (this.shouldCoalesce(x, z, `proc:${effectId ?? e.type}`)) return true;
      if (effectId && !isLogisticsOrStationId(effectId)) {
        const pal = boonPalette(e.boon, e.elements, effectId);
        if (pal === 'pyro') drawPyroBurst(this.vfx, x, z, r, angle, true, esc);
        else if (pal === 'cryo') drawCryoBurst(this.vfx, x, z, r, angle, esc);
        else if (pal === 'arc') drawArcBurst(this.vfx, x, z, r, esc);
        else drawOrdnanceBurst(this.vfx, x, z, r, angle, esc);
      } else {
        drawLogisticsBurst(this.vfx, x, z, r, false, esc);
      }
      return true;
    }

    if (e.type === 'boon') {
      if (e.encounterCue === 'pincer-broken' && !e.boon) {
        drawLogisticsBurst(this.vfx, x, z, r, false, esc);
        return true;
      }
      if (isLogisticsOrStationId(effectId) || e.boon === 'shield' || e.boon === 'leech') {
        drawLogisticsEvent(this.vfx, e, esc, this.feedback.implode, this.marineX, this.marineZ, this.room);
        return true;
      }
      const pal = boonPalette(e.boon, e.elements, effectId);
      if (e.boon === 'frost' && e.targetX !== undefined && e.targetY !== undefined) {
        // Fan and Needle share a single source but carry separate endpoints.
        // Avalanche fractures a strip the full width of its native lane.
        const tx = e.targetX / UNIT, tz = e.targetY / UNIT;
        if (effectId === 'avalanche') {
          drawCryoStripTiles(this.vfx, x, z, tx, tz, 2 * r, true);
        }
        drawCryoIcicle(this.vfx, x, z, tx, tz, effectId === 'avalanche' ? 1.8 : .93, 164);
        return true;
      }
      if (pal === 'arc' && e.targetX !== undefined && e.targetY !== undefined) {
        // Several forks can leave the same weapon simultaneously. Coalesce
        // repeated feedback at one victim without erasing sibling branches.
        const tx = e.targetX / UNIT, tz = e.targetY / UNIT;
        if (this.shouldCoalesce(tx, tz, `arc-hit:${effectId ?? ''}`)) return true;
        drawBoonBolt(this.vfx, x, z, tx, tz, this.boltSeed++, effectId, esc, e.meta?.stacks);
        return true;
      }
      if (pal === 'pyro') {
        // Meteor Slam already emitted a native blast at this contact.
        if (effectId === 'meteor-slam' && e.boon === 'combustion') return true;
        // Torch Pass may light three different recipients from the same kill.
        const tx = e.boon === 'burn' && e.targetX !== undefined ? e.targetX / UNIT : x;
        const tz = e.boon === 'burn' && e.targetY !== undefined ? e.targetY / UNIT : z;
        if (!this.shouldCoalesce(tx, tz, `pyro:${effectId ?? ''}:${e.boon}`)) drawPyroBoon(this.vfx, e, x, z, r, esc);
        return true;
      }
      const tag = effectId === 'ball-lightning' ? `orb:${e.boon}` : `boon:${pal}:${effectId ?? ''}`;
      if (this.shouldCoalesce(x, z, tag)) return true;
      if (pal === 'cryo') {
        drawCryoImpact(this.vfx, x, z, r, angle, effectId, esc);
      } else if (pal === 'arc') {
        // The live site owns the hardware of a charge. Its receipt must not
        // summon an extra floating ball over a mine, fuse or Ball Lightning.
        if (effectId === 'ball-lightning') {
          if (e.boon === 'charge') drawArcOrb(this.vfx, x, z, r, true, e.meta?.form, this.phase);
          else drawArcPulse(this.vfx, x, z, r, this.boltSeed++, e.meta?.form);
        } else if (effectId?.includes('orb')) {
          drawArcOrb(this.vfx, x, z, r, false, e.meta?.form, this.phase);
        } else {
          drawArcBurst(this.vfx, x, z, r, esc);
        }
      } else {
        drawOrdnanceBurst(this.vfx, x, z, r, angle, esc);
      }
      return true;
    }
    return false;
  }

  update(
    dt: number,
    game: DepthGame | undefined,
    frustum: T.Frustum | undefined,
    low: boolean,
    reducedMotion: boolean,
    flashScale: number,
  ): void {
    this.activeLow = low;
    this.reducedMotion = reducedMotion;
    this.flashScale = Math.max(0, Math.min(1, flashScale));
    this.activeFrustum = frustum;
    this.activeLive = false;
    if (!game || dt <= 0 || game.status !== 'playing' || game.inScene) return;

    this.phase += dt * (this.reducedMotion ? 0.35 : 1);
    const auraHdr = 0.94 + 0.12 * this.flashScale;

    // Every frame: keyed persistent flight ribbons (zero 60 Hz 5-stack ribbon pileup!)
    this.elemFlightIdx = 0;
    this.kinFlightIdx = 0;
    game.forEachElementalFlight(this.visitElementalFlight);
    game.forEachKineticFlight(this.visitKineticFlight);

    // Every frame: keyed persistent live sites & tactical states (zero 0.18s/0.24s respawn blink!)
    this.orbSiteIdx = 0;
    game.forEachBoonSite(this.visitBoonSite);

    const enemies = game.enemies.snapshot.enemies;
    const px = game.player.x / UNIT, pz = game.player.y / UNIT;
    this.room = game.geometry;
    this.marineX = px;
    this.marineZ = pz;

    // Focus Break Cryo mark
    const focus = game.focusBreakMark;
    if (focus && focus.remainingMs > 0) {
      const target = enemies.find(en => en.id === focus.target && en.health > 0);
      if (target) {
        this.activeLive = true;
        this.vfx.upsertPersistentStamp(`boon-focus:${focus.target}`, {
          kind: StampKind.FrostHex, palette: 'cryo',
          x: target.x / UNIT, y: DECK_Y_ZONE, z: target.y / UNIT,
          scale: 0.92, rotation: this.phase * 0.28,
          orient: StampOrient.Deck, inkWidth: 0.015, hdr: auraHdr * 0.78,
          fadeInSec: 0.12, fadeOutSec: 0.20,
        });
      }
    }

    // Arc Lightning Rod anchor and Thunderhead charge
    const rodId = game.handlingCharges.rodId;
    if (rodId !== undefined) {
      const rod = enemies.find(en => en.id === rodId && en.health > 0);
      if (rod) {
        this.activeLive = true;
        upsertArcRodAnchor(this.vfx, `boon-rod:${rodId}`, rod.x / UNIT, rod.y / UNIT, this.phase);
      }
    }
    if (game.thunderheadCharge >= 0.99) {
      this.activeLive = true;
      upsertArcCharge(this.vfx, px, pz, true);
    }

    // Ordnance Bull Rush live prow
    const rush = game.bullRushState;
    if (rush && rush.remainingMs > 0) {
      this.activeLive = true;
      upsertOrdnanceBullRush(this.vfx, 'boon-bullrush', px, pz, rush.angle, rush.form, rush.inBurst);
    }

    // Logistics live buffs: calm subtle persistent aura rings (zero 5.5 Hz ShockRing / drawArcBurst spam!)
    if (game.supportSurgeMs > 0 || game.blitzRemainingMs > 0) {
      this.activeLive = true;
      this.vfx.upsertPersistentStamp('boon-surge', {
        kind: StampKind.TacticalZone, follow: true, palette: 'logistics',
        x: px, y: DECK_Y_ZONE, z: pz,
        scale: 1.55 + Math.sin(this.phase * 2.4) * 0.06,
        rotation: this.phase * 0.30,
        orient: StampOrient.Deck, inkWidth: 0.0, hdr: auraHdr * 0.74,
        fadeInSec: 0.14, fadeOutSec: 0.24,
      });
    }
    if (game.supportShockCarrierMs > 0) {
      this.activeLive = true;
      upsertArcCharge(this.vfx, px, pz, false);
    }

    // Support Salvage / Return / Riposte / Carry / CrossBore markers
    const salvage = game.supportSalvage;
    if (salvage && salvage.remainingMs > 0) {
      this.activeLive = true;
      this.vfx.upsertPersistentStamp('boon-salvage', {
        kind: StampKind.TacticalZone, follow: true, palette: 'vitality',
        x: salvage.at.x / UNIT, y: DECK_Y_ZONE, z: salvage.at.y / UNIT,
        scale: 1.38 + Math.sin(this.phase * 2.0) * 0.06,
        rotation: this.phase * 0.28,
        orient: StampOrient.Deck, inkWidth: 0.0, hdr: auraHdr * 0.78,
        fadeInSec: 0.14, fadeOutSec: 0.24,
      });
    }
    const ret = game.supportReturnMark;
    if (ret && ret.remainingMs > 0) {
      const t = enemies.find(en => en.id === ret.id && en.health > 0);
      if (t) {
        this.activeLive = true;
        this.vfx.upsertPersistentStamp(`boon-return:${ret.id}`, {
          kind: StampKind.TacticalZone, follow: true, palette: 'logistics',
          x: t.x / UNIT, y: DECK_Y_ZONE, z: t.y / UNIT,
          scale: 0.96, rotation: this.phase * 0.25,
          orient: StampOrient.Deck, inkWidth: 0.0, hdr: auraHdr * 0.74,
          fadeInSec: 0.12, fadeOutSec: 0.20,
        });
      }
    }
    const ripostes = game.supportRiposteMarks;
    if (ripostes.length) {
      for (const m of ripostes) {
        const t = enemies.find(en => en.id === m.id && en.health > 0);
        if (!t) continue;
        this.activeLive = true;
        this.vfx.upsertPersistentStamp(`boon-riposte:${m.id}`, {
          kind: StampKind.TacticalZone, follow: true, palette: m.fireNow ? 'vitality' : 'logistics',
          x: t.x / UNIT, y: DECK_Y_ZONE, z: t.y / UNIT,
          scale: m.fireNow ? 1.04 : 0.94, rotation: this.phase * 0.30,
          orient: StampOrient.Deck, inkWidth: 0.0, hdr: auraHdr * 0.76,
          fadeInSec: 0.12, fadeOutSec: 0.20,
        });
      }
    }
    const carry = game.supportCarryAlignment;
    if (carry) {
      const front = enemies.find(en => en.id === carry.front && en.health > 0);
      const rear = enemies.find(en => en.id === carry.rear && en.health > 0);
      if (front && rear) {
        this.activeLive = true;
        this.vfx.upsertPersistentRibbon('boon-carry', {
          palette: 'breacher', follow: true,
          x0: front.x / UNIT, y0: 0.52, z0: front.y / UNIT,
          x1: rear.x / UNIT, y1: 0.52, z1: rear.y / UNIT,
          w0: 0.12, w1: 0.12, orient: RibbonOrient.CameraFacing, hdr: auraHdr,
          fadeInSec: 0.10, fadeOutSec: 0.18,
        });
      }
    }
    const primer = game.supportCrossBorePrimer;
    if (primer && primer.remainingMs > 0) {
      const t = enemies.find(en => en.id === primer.id && en.health > 0);
      if (t) {
        this.activeLive = true;
        this.vfx.upsertPersistentStamp(`boon-crossbore:${primer.id}`, {
          kind: StampKind.ReticleMarker, palette: 'breacher', follow: true,
          x: t.x / UNIT, y: 0.85, z: t.y / UNIT,
          scale: 0.56, rotation: 0.785,
          orient: StampOrient.Billboard, inkWidth: 0.0, hdr: auraHdr,
          fadeInSec: 0.12, fadeOutSec: 0.20,
        });
      }
    }

    // Edition 18 Live Station Sites & Gunnery Alignment Cues
    const pad = game.flightDeckSite;
    if (pad && pad.remainingMs > 0 && pad.landing) {
      this.activeLive = true;
      upsertFlightDeckSite(
        this.vfx,
        'station-pad',
        pad.at.x / UNIT, pad.at.y / UNIT,
        pad.landing.x / UNIT, pad.landing.y / UNIT,
        pad.trapReady, pad.flareMs, this.phase,
      );
    }
    const post = game.surveyPostSite;
    if (post && post.remainingMs > 0) {
      this.activeLive = true;
      upsertSurveyPostSite(this.vfx, 'station-post', post.at.x / UNIT, post.at.y / UNIT, post.kiln, post.flareMs, this.phase);
    }
    // Signatures refreshed every frame via keyed persistent handles; one-shots fire ONCE per entry.
    this.sigIdx = 0;
    this.evolution.beginSignatureFrame();
    game.forEachSignature(this.visitSignature);
    this.evolution.endSignatureFrame();
  }

  get hasMotion(): boolean {
    return this.activeLive;
  }

  clear(): void {
    this.phase = 0;
    this.activeLive = false;
    this.coalesceCursor = 0;
    this.room = undefined;
    this.marineX = this.marineZ = undefined;
    for (let i = 0; i < COALESCE_SLOTS; i++) {
      this.coalesceRing[i].t = -99;
      this.coalesceRing[i].tag = '';
    }
    this.evolution.clear();
  }

  dispose(): void {
    this.evolution.dispose();
  }
}
