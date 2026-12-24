import type { GameEffect } from '../../DepthGame';
import type { WeaponSpecId } from '../../game/combat/CombatSystem';
import type { VfxEngine } from './core/VfxEngine';
import { StampKind, StampOrient } from './core/VfxStampPool';
import { RibbonOrient } from './core/VfxRibbonPool';
import { ParticleKind } from './core/VfxParticlePool';
import { DECK_Y_BURST, DECK_Y_ZONE, hash1 } from './core/VfxMotion';
import { emitCastPulse } from '../lighting/CastPulse';
import { VFX_PALETTE, type VfxPaletteId } from './core/VfxPalette';
import { drawPyroBurst, drawPyroZoneRim } from './pyroFx';
import { drawCryoBurst } from './cryoFx';
import { drawArcBolt, drawArcBurst } from './arcFx';
import { drawOrdnanceBurst, drawOrdnanceGravityGrenade } from './ordnanceFx';
import type { EscalationProfile } from './BoonEscalation';

const UNIT = 32;
let logSeed = 71;

const LOGISTICS_AND_STATION_IDS = new Set([
  'reserve-thruster',
  'impact-thruster',
  'blitz-reset',
  'gravity-anchor',
  'breach-harvest',
  'phase-drain',
  'adrenaline-surge',
  'shock-absorber',
  'piercing-rounds',
  'spotter-sight',
  'return-pad',
  'cold-crossing',
  'survey-post',
  'ice-stitch',
  'bank-warrant',
  'pilot-light',
  'switchyard',
  'return-round',
  'firebreak',
  'kiln-door',
  'rebound',
  'loop-current',
  'pile-driver',
  'cold-storage',
  'ground-wire',
  'supply-drop',
  'med-beacon',
  'ammo-bay',
]);

export function isLogisticsOrStationId(id?: string): boolean {
  if (!id) return false;
  return id.startsWith('station-') || id.startsWith('logistics-') || LOGISTICS_AND_STATION_IDS.has(id);
}

function stationPalette(id: string | undefined, boon?: GameEffect['boon']): VfxPaletteId {
  if (boon === 'leech' || id === 'breach-harvest') return 'vitality';
  if (id === 'ice-stitch' || id === 'cold-crossing' || id === 'cold-storage' || boon === 'frost') return 'cryo';
  if (id === 'pilot-light' || id === 'firebreak' || id === 'kiln-door' || boon === 'burn' || boon === 'combustion') return 'pyro';
  if (id === 'switchyard' || id === 'loop-current' || id === 'ground-wire' || id === 'adrenaline-surge' || boon === 'arc') return 'arc';
  if (id === 'impact-thruster' || id === 'gravity-anchor' || id === 'piercing-rounds' || id === 'rebound' || id === 'pile-driver' || id === 'bank-warrant' || id === 'return-round') return 'breacher';
  return 'logistics';
}

export function specMuzzlePalette(spec: GameEffect['spec']): VfxPaletteId | undefined {
  if (!spec) return undefined;
  return spec === 'redline' ? 'plasma' : spec === 'fifth-rail' ? 'arc' : spec === 'twin-feed' ? 'pyro' : 'breacher';
}

/** Subtle accent glint ONLY (single unified muzzle flash lives in AttackEffects.shot / VfxEngine.emitMuzzle). */
export function emitSpecializationMuzzle(
  vfx: VfxEngine | undefined,
  x: number, y: number, z: number,
  angle: number,
  spec: GameEffect['spec'],
): void {
  if (!vfx || (spec !== 'deadeye' && spec !== 'fifth-rail')) return;
  const fx = Math.cos(angle), fz = Math.sin(angle);
  const pal: VfxPaletteId = spec === 'fifth-rail' ? 'arc' : 'breacher';
  vfx.particles.spawn({
    kind: ParticleKind.StarGlint, palette: pal,
    x: x + fx * 0.20, y: y + 0.04, z: z + fz * 0.20,
    vx: fx * 1.2, vy: 0.1, vz: fz * 1.2, size: 0.18, life: 0.12, hdr: 1.12,
  });
}

/** Distinct crisp GKIP impact bursts for all 5 Berth 13 weapon specializations. */
export function drawSpecBurst(
  vfx: VfxEngine,
  spec: WeaponSpecId,
  x: number, y: number, z: number,
  angle: number,
  radius = 0,
  heavy = false,
  heatFraction = 0.75,
): void {
  if (spec === 'fast-fuse') {
    drawOrdnanceBurst(vfx, x, z, Math.max(1.4, radius), angle);
    return;
  }
  if (spec === 'redline') {
    const heatScale = 0.85 + Math.max(0, Math.min(1, heatFraction)) * 0.45;
    vfx.emitImpact(x, y, z, angle, 'plasma', heavy || heatFraction > 0.8, false);
    vfx.stamps.spawn({
      kind: StampKind.ElectricBurst, palette: 'plasma',
      x, y, z, scale0: 0.48 * heatScale, scale1: 0.98 * heatScale, life: 0.16, hdr: 1.14,
    });
    return;
  }
  if (spec === 'fifth-rail') {
    vfx.emitImpact(x, y, z, angle, 'arc', true, false);
    vfx.ribbons.kineticLance(
      x - Math.cos(angle) * 2.2, y, z - Math.sin(angle) * 2.2,
      x + Math.cos(angle) * 0.8, y, z + Math.sin(angle) * 0.8,
      'arc', 0.30, 0.18,
    );
    return;
  }
  if (spec === 'twin-feed') {
    vfx.emitImpact(x, y, z, angle, 'pyro', false, true);
    vfx.stamps.spawn({
      kind: StampKind.ShockCrescent, palette: 'pyro',
      x, y: DECK_Y_BURST, z, scale0: 0.55, scale1: 1.18, rotation: -angle, life: 0.18, orient: StampOrient.Deck, hdr: 1.10,
    });
    return;
  }
  // deadeye: single crisp reticle + focused star (AttackEffects skips duplicate emitImpact/emitCritAccent).
  vfx.stamps.spawn({
    kind: StampKind.ImpactStar, palette: 'breacher',
    x, y, z, scale0: 0.36, scale1: 0.68, overshoot: 1.06, life: 0.16, hdr: 1.14,
  });
  vfx.stamps.spawn({
    kind: StampKind.ReticleMarker, palette: 'breacher',
    x, y: DECK_Y_ZONE, z, scale0: 0.95, scale1: 0.58, life: 0.22, orient: StampOrient.Deck, hdr: 1.10,
  });
}

export function drawLogisticsBurst(vfx: VfxEngine, x: number, z: number, radius = 1.4, heal = false, esc?: EscalationProfile): void {
  const sc = esc?.scale ?? 1;
  const r = radius * sc;
  const pal: VfxPaletteId = heal ? 'vitality' : 'logistics';
  vfx.stamps.spawn({
    kind: heal ? StampKind.HealPulse : StampKind.TacticalZone,
    palette: pal,
    x, y: DECK_Y_ZONE, z,
    scale0: r * 0.52, scale1: r * 1.42,
    life: 0.34 * (esc?.linger ?? 1), orient: StampOrient.Deck, erodeStart: 0.45, inkWidth: 0.062, hdr: Math.min(1.12, esc?.hdr ?? 1.08),
  });
  if (!heal) {
    vfx.meshes.spawn({
      kind: 'tactical_beacon', palette: 'logistics',
      x, y: 0, z, scale0: 0.65, scale1: 0.68, life: 0.34, dissolveStart: 0.72, hdr: 1.06,
    });
  }
  const sparks = vfx.isLow ? 2 : 4;
  for (let i = 0; i < sparks; i++) {
    const a = (i / sparks) * Math.PI * 2 + hash1(logSeed++) * 0.4;
    vfx.particles.spawn({
      kind: heal ? ParticleKind.StarGlint : ParticleKind.SpeedLine,
      palette: pal,
      x: x + Math.cos(a) * r * 0.45, y: 0.38, z: z + Math.sin(a) * r * 0.45,
      vx: Math.cos(a) * (heal ? 0.6 : 2.2), vy: heal ? 2.0 : 0.8, vz: Math.sin(a) * (heal ? 0.6 : 2.2),
      size: heal ? 0.14 : 0.090, life: 0.30, hdr: 1.10,
    });
  }
}

/** Draw Logistics supports (Form A & B), Evade Augments, and Edition 18 Station Tools/Links. */
export function drawLogisticsEvent(
  vfx: VfxEngine,
  e: GameEffect,
  esc?: EscalationProfile,
  implode?: (x: number, z: number, r: number, s: number, d: number) => void,
): void {
  const id = e.meta?.id;
  const x = e.x / UNIT, z = e.y / UNIT;
  const r = Math.max(1.0, (e.radius ?? 56) / UNIT) * (esc?.scale ?? 1);
  const angle = e.angle ?? 0;
  const hasTarget = e.targetX !== undefined && e.targetY !== undefined;
  const tx = hasTarget ? e.targetX! / UNIT : x;
  const tz = hasTarget ? e.targetY! / UNIT : z;
  const pal = stationPalette(id, e.boon);

  // Evade augments
  if (id === 'impact-thruster') {
    vfx.stamps.spawn({
      kind: StampKind.ShockCrescent, palette: 'breacher',
      x, y: 0.55, z, scale0: 0.9, scale1: r * 1.18, rotation: -angle, life: 0.22, orient: StampOrient.Deck, hdr: 1.10,
    });
    drawOrdnanceBurst(vfx, x, z, Math.max(1.3, r * 0.55), angle, esc);
    return;
  }
  if (id === 'blitz-reset') {
    vfx.stamps.spawn({
      kind: StampKind.ShockRing, palette: 'logistics',
      x, y: DECK_Y_BURST, z, scale0: 0.45, scale1: 2.05, life: 0.26, orient: StampOrient.Deck, hdr: 1.12,
    });
    const lines = vfx.isLow ? 3 : 6;
    for (let i = 0; i < lines; i++) {
      const a = (i / lines) * Math.PI * 2;
      vfx.particles.spawn({
        kind: ParticleKind.SpeedLine, palette: 'logistics',
        x, y: 0.65, z, vx: Math.cos(a) * 8.5, vy: 0.5, vz: Math.sin(a) * 8.5,
        size: 0.10, life: 0.20, stretch: 3.2, hdr: 1.12,
      });
    }
    return;
  }
  if (id === 'gravity-anchor') {
    if (hasTarget) {
      vfx.ribbons.tracer(x, 0.65, z, tx, 0.65, tz, 'breacher', 0.16, 0.22, 1.10);
    } else {
      drawOrdnanceGravityGrenade(vfx, x, z, Math.max(2.2, r * 0.65), logSeed++, implode);
    }
    return;
  }
  if (id === 'reserve-thruster') {
    vfx.stamps.spawn({
      kind: StampKind.ShockCrescent, palette: 'breacher',
      x, y: 0.45, z, scale0: 0.65, scale1: 1.38, rotation: -angle, life: 0.20, orient: StampOrient.Deck, hdr: 1.08,
    });
    return;
  }

  // Logistics Supports Form A / B
  if (id === 'breach-harvest' || id === 'phase-drain') {
    const heal = !!e.healthRestore || e.boon === 'leech';
    const linkPal: VfxPaletteId = heal ? 'vitality' : 'logistics';
    if (hasTarget) {
      vfx.ribbons.bezierWhip(x, 0.72, z, (x + tx) * 0.5, 1.45, (z + tz) * 0.5, tx, 0.72, tz, linkPal, 0.20, 0.10, 0.28, 8, 1.12, RibbonOrient.CameraFacing);
    }
    drawLogisticsBurst(vfx, hasTarget ? tx : x, hasTarget ? tz : z, r, heal, esc);
    if (e.victims?.length) {
      for (const v of e.victims) {
        drawLogisticsBurst(vfx, v.x / UNIT, v.y / UNIT, 0.95, heal, esc);
      }
    }
    return;
  }
  if (id === 'adrenaline-surge') {
    drawArcBurst(vfx, x, z, Math.max(1.2, r * 0.7), esc);
    if (hasTarget) drawArcBolt(vfx, x, 0.78, z, tx, 0.78, tz, logSeed++, 0, 0.18);
    return;
  }
  if (id === 'shock-absorber') {
    vfx.stamps.spawn({
      kind: StampKind.TacticalZone, palette: 'logistics',
      x, y: DECK_Y_ZONE, z, scale0: r * 1.15, scale1: r * 1.32, life: 0.34, orient: StampOrient.Deck, hdr: 1.08,
    });
    vfx.meshes.spawn({
      kind: 'tactical_beacon', palette: 'logistics',
      x, y: 0, z, scale0: 0.72, scale1: 0.72, life: 0.34, dissolveStart: 0.75, hdr: 1.06,
    });
    return;
  }
  if (id === 'piercing-rounds') {
    if (hasTarget) {
      vfx.ribbons.kineticLance(x, 0.78, z, tx, 0.78, tz, 'breacher', 0.34, 0.22);
    } else {
      vfx.stamps.spawn({
        kind: StampKind.ImpactStar, palette: 'breacher',
        x, y: 0.78, z, scale0: 0.72, scale1: 1.38, rotation: 0.785, life: 0.18, hdr: 1.14,
      });
    }
    return;
  }

  // Edition 18 Station Tools & Links
  if (id === 'spotter-sight' || id === 'return-pad' || id === 'survey-post') {
    const toolPal: VfxPaletteId = id === 'spotter-sight' ? 'breacher' : 'logistics';
    vfx.meshes.spawn({
      kind: 'tactical_beacon', palette: toolPal,
      x, y: 0, z, scale0: 0.85, scale1: 0.85, life: 0.38, dissolveStart: 0.8, hdr: 1.10,
    });
    vfx.stamps.spawn({
      kind: StampKind.ReticleMarker, palette: toolPal,
      x, y: DECK_Y_ZONE, z, scale0: Math.max(1.4, r), scale1: Math.max(1.5, r * 1.10), life: 0.36, orient: StampOrient.Deck, hdr: 1.08,
    });
    if (hasTarget) {
      vfx.ribbons.tracer(x, 0.55, z, tx, 0.55, tz, toolPal, 0.16, 0.30, 1.10);
      vfx.stamps.spawn({
        kind: StampKind.ReticleMarker, palette: toolPal,
        x: tx, y: DECK_Y_ZONE, z: tz, scale0: 1.05, scale1: 1.22, life: 0.32, orient: StampOrient.Deck, hdr: 1.10,
      });
    }
    emitCastPulse(x, z, 3.6, VFX_PALETTE[toolPal].lightHex, 0.34 * vfx.currentFlashScale, 0.24, vfx.isLow);
    return;
  }

  // Signal ribbons + element-specific bursts for all Gunnery / Flight Deck / Fieldworks links
  if (hasTarget) {
    if (pal === 'arc') drawArcBolt(vfx, x, 0.72, z, tx, 0.72, tz, logSeed++, 0, 0.18);
    else vfx.ribbons.tracer(x, 0.62, z, tx, 0.62, tz, pal, 0.18, 0.26, 1.10);
  }
  if (pal === 'cryo') drawCryoBurst(vfx, hasTarget ? tx : x, hasTarget ? tz : z, Math.max(1.2, r * 0.65), angle, esc);
  else if (pal === 'pyro') drawPyroBurst(vfx, hasTarget ? tx : x, hasTarget ? tz : z, Math.max(1.3, r * 0.65), angle, true, esc);
  else if (pal === 'arc') drawArcBurst(vfx, hasTarget ? tx : x, hasTarget ? tz : z, Math.max(1.2, r * 0.65), esc);
  else if (pal === 'breacher') {
    const bx = hasTarget ? tx : x, bz = hasTarget ? tz : z;
    vfx.stamps.spawn({
      kind: StampKind.ImpactStar, palette: 'breacher',
      x: bx, y: 0.72, z: bz, scale0: 0.52, scale1: 1.15, overshoot: 1.06, life: 0.18, hdr: 1.12,
    });
    vfx.stamps.spawn({
      kind: StampKind.ShockRing, palette: 'breacher',
      x: bx, y: DECK_Y_BURST, z: bz, scale0: 0.42, scale1: Math.max(1.2, r * 0.92), life: 0.24, orient: StampOrient.Deck, hdr: 1.08,
    });
  }
  else drawLogisticsBurst(vfx, hasTarget ? tx : x, hasTarget ? tz : z, r, e.boon === 'leech', esc);

  if (e.victims?.length) {
    for (const v of e.victims) {
      vfx.stamps.spawn({
        kind: pal === 'cryo' ? StampKind.FrostHex : StampKind.ImpactStar,
        palette: pal, x: v.x / UNIT, y: pal === 'cryo' ? DECK_Y_BURST : 0.62, z: v.y / UNIT,
        scale0: 0.65, scale1: 1.25, life: 0.24, orient: pal === 'cryo' ? StampOrient.Deck : StampOrient.Billboard,
      });
    }
  }
}

/** Persistent Edition 18 Flight Deck return-pad marker. */
export function upsertFlightDeckSite(
  vfx: VfxEngine,
  key: string,
  x: number, z: number,
  landingX: number, landingZ: number,
  trapReady: boolean,
  flareMs: number,
  phase: number,
): void {
  const pal: VfxPaletteId = trapReady ? 'pyro' : 'logistics';
  vfx.upsertPersistentMesh(`${key}:beacon`, {
    kind: 'tactical_beacon', palette: pal,
    x, y: 0, z, scale: 0.68, hdr: flareMs > 0 ? 1.14 : 1.04,
    fadeInSec: 0.16, fadeOutSec: 0.26,
  });
  vfx.upsertPersistentStamp(`${key}:zone`, {
    kind: StampKind.TacticalZone, palette: pal,
    x, y: DECK_Y_ZONE, z, scale: 1.80, rotation: phase * 0.30,
    orient: StampOrient.Deck, inkWidth: 0.060, hdr: 1.02,
    fadeInSec: 0.16, fadeOutSec: 0.26,
  });
  vfx.upsertPersistentRibbon(`${key}:line`, {
    palette: pal,
    x0: x, y0: 0.36, z0: z, x1: landingX, y1: 0.36, z1: landingZ,
    w0: 0.12, w1: 0.12, orient: RibbonOrient.DeckAligned, hdr: 1.06,
    fadeInSec: 0.14, fadeOutSec: 0.24,
  });
  if (trapReady) {
    vfx.upsertPersistentStamp(`${key}:trap`, {
      kind: StampKind.TacticalZone, palette: 'pyro',
      x, y: DECK_Y_ZONE + 0.005, z, scale: 2.6, rotation: -phase * 0.35,
      orient: StampOrient.Deck, inkWidth: 0.056, hdr: 1.06,
      fadeInSec: 0.16, fadeOutSec: 0.26,
    });
  }
}

/** Live Edition 18 Flight Deck return-pad marker one-shot. */
export function drawFlightDeckSite(
  vfx: VfxEngine,
  x: number, z: number,
  landingX: number, landingZ: number,
  trapReady: boolean,
  flareMs: number,
  phase: number,
): void {
  const pal: VfxPaletteId = trapReady ? 'pyro' : 'logistics';
  vfx.meshes.spawn({
    kind: 'tactical_beacon', palette: pal,
    x, y: 0, z, scale0: 0.68, scale1: 0.68, life: 0.24, dissolveStart: 0.9, hdr: flareMs > 0 ? 1.4 : 1.18,
  });
  vfx.stamps.spawn({
    kind: StampKind.TacticalZone, palette: pal,
    x, y: DECK_Y_ZONE, z, scale0: 1.75, scale1: 1.85, rotation: phase * 0.5, life: 0.24, orient: StampOrient.Deck,
  });
  vfx.ribbons.tracer(x, 0.36, z, landingX, 0.36, landingZ, pal, 0.14, 0.22, 1.22);
  if (trapReady) drawPyroZoneRim(vfx, x, z, 1.35, 0.24, false, phase);
}

/** Persistent Edition 18 Survey Post marker. */
export function upsertSurveyPostSite(
  vfx: VfxEngine,
  key: string,
  x: number, z: number,
  kiln: boolean,
  flareMs: number,
  phase: number,
): void {
  const pal: VfxPaletteId = kiln ? 'pyro' : 'logistics';
  vfx.upsertPersistentMesh(`${key}:beacon`, {
    kind: 'tactical_beacon', palette: pal,
    x, y: 0, z, scale: 0.72, hdr: flareMs > 0 ? 1.14 : 1.04,
    fadeInSec: 0.16, fadeOutSec: 0.26,
  });
  vfx.upsertPersistentStamp(`${key}:ret`, {
    kind: StampKind.ReticleMarker, palette: pal,
    x, y: DECK_Y_ZONE, z, scale: 1.88, rotation: -phase * 0.35,
    orient: StampOrient.Deck, inkWidth: 0.060, hdr: 1.04,
    fadeInSec: 0.16, fadeOutSec: 0.26,
  });
}

/** Live Edition 18 Survey Post marker one-shot. */
export function drawSurveyPostSite(
  vfx: VfxEngine,
  x: number, z: number,
  kiln: boolean,
  flareMs: number,
  phase: number,
): void {
  const pal: VfxPaletteId = kiln ? 'pyro' : 'logistics';
  vfx.meshes.spawn({
    kind: 'tactical_beacon', palette: pal,
    x, y: 0, z, scale0: 0.72, scale1: 0.72, life: 0.24, dissolveStart: 0.9, hdr: flareMs > 0 ? 1.42 : 1.2,
  });
  vfx.stamps.spawn({
    kind: StampKind.ReticleMarker, palette: pal,
    x, y: DECK_Y_ZONE, z, scale0: 1.85, scale1: 1.95, rotation: -phase * 0.6, life: 0.24, orient: StampOrient.Deck,
  });
}

/** Persistent Gunnery link alignment cue ('line-up' vs 'fire-now'). */
export function upsertGunneryCue(
  vfx: VfxEngine,
  key: string,
  x0: number, z0: number,
  x1: number, z1: number,
  link: string,
  fireNow: boolean,
  phase: number,
): void {
  const pal: VfxPaletteId = fireNow ? stationPalette(link) : 'logistics';
  vfx.upsertPersistentRibbon(`${key}:line`, {
    palette: pal,
    x0, y0: 0.45, z0, x1, y1: 0.45, z1,
    w0: fireNow ? 0.16 : 0.09, w1: fireNow ? 0.16 : 0.09,
    orient: RibbonOrient.CameraFacing,
    hdr: fireNow ? 1.10 : 0.98,
    fadeInSec: 0.10, fadeOutSec: 0.18,
  });
  vfx.upsertPersistentStamp(`${key}:ret`, {
    kind: StampKind.ReticleMarker, palette: pal,
    x: x1, y: DECK_Y_ZONE, z: z1,
    scale: fireNow ? 1.22 : 0.98,
    rotation: phase * (fireNow ? 0.95 : 0.45),
    orient: StampOrient.Deck,
    inkWidth: 0.058,
    hdr: fireNow ? 1.10 : 0.98,
    fadeInSec: 0.10, fadeOutSec: 0.18,
  });
}

/** Live Gunnery link alignment cue one-shot. */
export function drawGunneryCue(
  vfx: VfxEngine,
  x0: number, z0: number,
  x1: number, z1: number,
  link: string,
  fireNow: boolean,
  phase: number,
): void {
  const pal: VfxPaletteId = fireNow ? stationPalette(link) : 'logistics';
  vfx.ribbons.tracer(x0, 0.45, z0, x1, 0.45, z1, pal, fireNow ? 0.20 : 0.10, 0.18, fireNow ? 1.38 : 1.12);
  vfx.stamps.spawn({
    kind: StampKind.ReticleMarker, palette: pal,
    x: x1, y: DECK_Y_ZONE, z: z1,
    scale0: fireNow ? 1.15 : 0.95, scale1: fireNow ? 1.32 : 1.02,
    rotation: phase * (fireNow ? 2.5 : 0.8), life: 0.18, orient: StampOrient.Deck, hdr: fireNow ? 1.38 : 1.1,
  });
}
