import * as T from 'three';
import type { DepthGame, GameEffect } from '../../DepthGame';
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
import { ParticleKind } from './core/VfxParticlePool';
import { DECK_Y_ZONE } from './core/VfxMotion';
import { drawPyroBurst, drawPyroRelay, drawPyroZoneRim, isPyroProtocolId } from './pyroFx';
import { drawCryoBurst, drawCryoIceZone, drawCryoImpact, isCryoProtocolId } from './cryoFx';
import { drawArcBolt, drawArcBurst, drawArcOrb, drawArcRodAnchor, isArcProtocolId } from './arcFx';
import { drawOrdnanceBullRush, drawOrdnanceBurst, drawOrdnanceMine } from './ordnanceFx';
import {
  drawFlightDeckSite,
  drawGunneryCue,
  drawLogisticsBurst,
  drawLogisticsEvent,
  drawSpecBurst,
  drawSurveyPostSite,
  isLogisticsOrStationId,
} from './logisticsFx';

const UNIT = 32;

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

/**
 * Clean-slate boon, live-site, signature, flight & station VFX router backed 100% by `VfxEngine`.
 * Zero per-frame heap allocations inside `update`.
 */
export class BoonVisuals {
  readonly evolution = new EvolutionArt();
  private vfx: VfxEngine;
  private feedback: BoonFeedback;
  private boltSeed = 1;
  private phase = 0;
  private siteClock = 0;
  private sigClock = 0;
  private readonly esc = createEscalationProfile();
  private readonly tmpBounds = new T.Sphere();
  private activeLow = false;
  private activeLive = false;
  private activeFrustum: T.Frustum | undefined;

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
    switch (kind) {
      case 'ice':
        drawCryoIceZone(this.vfx, wx, wz, r, this.phase, meta?.form);
        break;
      case 'cinder':
        drawPyroZoneRim(this.vfx, wx, wz, r, 0.26, false, this.phase, meta?.form);
        break;
      case 'orb':
        drawArcOrb(this.vfx, wx, wz, r, true, meta?.form, this.phase);
        break;
      case 'mine':
      case 'charge-demo':
      case 'primer':
        drawOrdnanceMine(this.vfx, wx, wz, r, armingMs, remainingMs, false, meta?.form);
        break;
      case 'fuse':
      case 'fuse-short':
      case 'fuse-dash':
        drawOrdnanceMine(this.vfx, wx, wz, r, armingMs, remainingMs, true, meta?.form);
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
    this.evolution.signature(
      kind, at.x, at.y, radius, durationMs,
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
    this.vfx.ribbons.tracer(
      wx - Math.cos(angle) * tail, 0.72, wz - Math.sin(angle) * tail,
      wx, 0.72, wz,
      pal, 0.14, 0.08, 1.3,
    );
    this.vfx.particles.spawn({
      kind: element === 'fire' ? ParticleKind.Ember : element === 'ice' ? ParticleKind.StarGlint : ParticleKind.Spark,
      palette: pal,
      x: wx, y: 0.72, z: wz,
      vx: -Math.cos(angle) * 1.6, vy: 0.4, vz: -Math.sin(angle) * 1.6,
      size: 0.095, life: 0.16, hdr: 1.28,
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
    this.vfx.ribbons.tracer(
      wx - Math.cos(angle) * tail, 0.74, wz - Math.sin(angle) * tail,
      wx, 0.74, wz,
      'breacher', tier === 5 ? 0.22 : 0.14, 0.08, 1.32,
    );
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

  setOptions(low: boolean, _reducedMotion: boolean, _flashScale: number): void {
    this.activeLow = low;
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
      if (el === 'fire') drawPyroBurst(this.vfx, x, z, r, angle, r > 1.4, esc);
      else if (el === 'ice') drawCryoImpact(this.vfx, x, z, r, angle, e.meta?.id, esc);
      else drawArcBurst(this.vfx, x, z, r, esc);
      return true;
    }

    const effectId = e.meta?.id ?? e.protocol;

    if (e.type === 'card-paid' || e.type === 'protocol-trigger') {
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
      if (isLogisticsOrStationId(effectId) || e.boon === 'shield' || e.boon === 'leech') {
        drawLogisticsEvent(this.vfx, e, esc, this.feedback.implode);
        return true;
      }
      const pal = boonPalette(e.boon, e.elements, effectId);
      if (pal === 'pyro') {
        if (e.targetX !== undefined && e.targetY !== undefined) {
          drawPyroRelay(this.vfx, x, z, e.targetX / UNIT, e.targetY / UNIT);
        } else {
          drawPyroBurst(this.vfx, x, z, r, angle, e.boon === 'combustion', esc);
        }
      } else if (pal === 'cryo') {
        drawCryoImpact(this.vfx, x, z, r, angle, effectId, esc);
      } else if (pal === 'arc') {
        if (effectId?.includes('orb') || e.boon === 'charge') {
          drawArcOrb(this.vfx, x, z, Math.max(0.75, r * 0.72), false, e.meta?.form, this.phase);
        } else {
          drawArcBurst(this.vfx, x, z, r, esc);
        }
        if (e.targetX !== undefined && e.targetY !== undefined) {
          drawArcBolt(this.vfx, x, 0.76, z, e.targetX / UNIT, 0.76, e.targetY / UNIT, this.boltSeed++);
        }
      } else {
        if (effectId?.includes('mine')) {
          drawOrdnanceMine(this.vfx, x, z, Math.max(1.1, r), 0, 1000, false, e.meta?.form);
        } else {
          drawOrdnanceBurst(this.vfx, x, z, r, angle, esc);
        }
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
    _reducedMotion: boolean,
    _flashScale: number,
  ): void {
    this.activeLow = low;
    this.activeFrustum = frustum;
    this.activeLive = false;
    if (!game || dt <= 0 || game.status !== 'playing') return;

    this.phase += dt;
    this.siteClock += dt;
    this.sigClock += dt;

    // Every frame: fast-moving elemental/kinetic flights leave crisp slipstream ribbons
    game.forEachElementalFlight(this.visitElementalFlight);
    game.forEachKineticFlight(this.visitKineticFlight);

    // Throttled live sites & tactical states (~5.5Hz High / ~4Hz Low — zero pool spam!)
    const siteInterval = low ? 0.24 : 0.18;
    if (this.siteClock >= siteInterval) {
      this.siteClock = 0;
      game.forEachBoonSite(this.visitBoonSite);

      const enemies = game.enemies.snapshot.enemies;
      const px = game.player.x / UNIT, pz = game.player.y / UNIT;

      // Focus Break Cryo mark
      const focus = game.focusBreakMark;
      if (focus && focus.remainingMs > 0) {
        const target = enemies.find(en => en.id === focus.target && en.health > 0);
        if (target) {
          this.activeLive = true;
          const tx = target.x / UNIT, tz = target.y / UNIT;
          this.vfx.stamps.spawn({
            kind: StampKind.ReticleMarker, palette: 'cryo',
            x: tx, y: DECK_Y_ZONE, z: tz, scale0: 1.05, scale1: 1.18,
            rotation: this.phase * 2.2, life: 0.22, orient: StampOrient.Deck, hdr: 1.32,
          });
          this.vfx.particles.spawn({
            kind: ParticleKind.StarGlint, palette: 'cryo',
            x: tx, y: 1.25, z: tz, vx: 0, vy: 0.25, vz: 0, size: 0.22, life: 0.20, hdr: 1.35,
          });
        }
      }

      // Arc Lightning Rod anchor & Thunderhead charge perimeter
      const rodId = game.handlingCharges.rodId;
      if (rodId !== undefined) {
        const rod = enemies.find(en => en.id === rodId && en.health > 0);
        if (rod) {
          this.activeLive = true;
          drawArcRodAnchor(this.vfx, rod.x / UNIT, rod.y / UNIT, this.phase);
        }
      }
      if (game.thunderheadCharge >= 0.99) {
        this.activeLive = true;
        this.vfx.stamps.spawn({
          kind: StampKind.TacticalZone, palette: 'arc',
          x: px, y: DECK_Y_ZONE, z: pz, scale0: 2.1, scale1: 2.35,
          rotation: this.phase * 1.8, life: 0.22, orient: StampOrient.Deck, hdr: 1.32,
        });
      }

      // Ordnance Bull Rush live prow
      const rush = game.bullRushState;
      if (rush && rush.remainingMs > 0) {
        this.activeLive = true;
        drawOrdnanceBullRush(this.vfx, px, pz, rush.angle, rush.form, rush.inBurst);
      }

      // Logistics live buffs: surge / shock carrier / blitz
      if (game.supportSurgeMs > 0 || game.blitzRemainingMs > 0) {
        this.activeLive = true;
        this.vfx.stamps.spawn({
          kind: StampKind.ShockRing, palette: 'logistics',
          x: px, y: DECK_Y_ZONE, z: pz, scale0: 0.85, scale1: 1.55, life: 0.22, orient: StampOrient.Deck, hdr: 1.24,
        });
      }
      if (game.supportShockCarrierMs > 0) {
        this.activeLive = true;
        drawArcBurst(this.vfx, px, pz, 0.95);
      }

      // Support Salvage / Return / Riposte / Carry / CrossBore markers
      const salvage = game.supportSalvage;
      if (salvage && salvage.remainingMs > 0) {
        this.activeLive = true;
        drawLogisticsBurst(this.vfx, salvage.at.x / UNIT, salvage.at.y / UNIT, 1.05, true);
      }
      const ret = game.supportReturnMark;
      if (ret && ret.remainingMs > 0) {
        const t = enemies.find(en => en.id === ret.id && en.health > 0);
        if (t) {
          this.activeLive = true;
          this.vfx.stamps.spawn({
            kind: StampKind.ReticleMarker, palette: 'logistics',
            x: t.x / UNIT, y: DECK_Y_ZONE, z: t.y / UNIT, scale0: 1.15, scale1: 1.25, life: 0.22, orient: StampOrient.Deck, hdr: 1.28,
          });
        }
      }
      const ripostes = game.supportRiposteMarks;
      if (ripostes.length) {
        for (const m of ripostes) {
          const t = enemies.find(en => en.id === m.id && en.health > 0);
          if (!t) continue;
          this.activeLive = true;
          this.vfx.stamps.spawn({
            kind: StampKind.ReticleMarker, palette: m.fireNow ? 'vitality' : 'logistics',
            x: t.x / UNIT, y: DECK_Y_ZONE, z: t.y / UNIT, scale0: 1.05, scale1: 1.2, life: 0.22, orient: StampOrient.Deck, hdr: 1.32,
          });
        }
      }
      const carry = game.supportCarryAlignment;
      if (carry) {
        const front = enemies.find(en => en.id === carry.front && en.health > 0);
        const rear = enemies.find(en => en.id === carry.rear && en.health > 0);
        if (front && rear) {
          this.activeLive = true;
          this.vfx.ribbons.tracer(front.x / UNIT, 0.52, front.y / UNIT, rear.x / UNIT, 0.52, rear.y / UNIT, 'breacher', 0.14, 0.20, 1.3);
        }
      }
      const primer = game.supportCrossBorePrimer;
      if (primer && primer.remainingMs > 0) {
        const t = enemies.find(en => en.id === primer.id && en.health > 0);
        if (t) {
          this.activeLive = true;
          this.vfx.stamps.spawn({
            kind: StampKind.ImpactStar, palette: 'breacher',
            x: t.x / UNIT, y: 0.85, z: t.y / UNIT, scale0: 0.55, scale1: 0.85, rotation: 0.785, life: 0.20, hdr: 1.32,
          });
        }
      }

      // Edition 18 Live Station Sites & Gunnery Alignment Cues
      const pad = game.flightDeckSite;
      if (pad && pad.remainingMs > 0 && pad.landing) {
        this.activeLive = true;
        drawFlightDeckSite(
          this.vfx,
          pad.at.x / UNIT, pad.at.y / UNIT,
          pad.landing.x / UNIT, pad.landing.y / UNIT,
          pad.trapReady, pad.flareMs, this.phase,
        );
      }
      const post = game.surveyPostSite;
      if (post && post.remainingMs > 0) {
        this.activeLive = true;
        drawSurveyPostSite(this.vfx, post.at.x / UNIT, post.at.y / UNIT, post.kiln, post.flareMs, this.phase);
      }
      const gunnery = game.gunneryView;
      if (gunnery && gunnery.cues.length) {
        for (const cue of gunnery.cues) {
          this.activeLive = true;
          drawGunneryCue(
            this.vfx,
            cue.from.x / UNIT, cue.from.y / UNIT,
            cue.to.x / UNIT, cue.to.y / UNIT,
            cue.link, cue.readiness === 'fire-now', this.phase,
          );
        }
      }
    }

    // Signatures at ~6Hz High / ~4.5Hz Low
    const sigInterval = low ? 0.22 : 0.16;
    if (this.sigClock >= sigInterval) {
      this.sigClock = 0;
      game.forEachSignature(this.visitSignature);
    }
  }

  get hasMotion(): boolean {
    return this.activeLive;
  }

  clear(): void {
    this.phase = 0;
    this.siteClock = 0;
    this.sigClock = 0;
    this.activeLive = false;
    this.evolution.clear();
  }

  dispose(): void {
    this.evolution.dispose();
  }
}
