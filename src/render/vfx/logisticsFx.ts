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

export function emitSpecializationMuzzle(
  vfx: VfxEngine | undefined,
  x: number, y: number, z: number,
  angle: number,
  spec: GameEffect['spec'],
): void {
  if (!vfx || !spec) return;
  const fx = Math.cos(angle), fz = Math.sin(angle);
  const pal: VfxPaletteId = spec === 'redline' ? 'plasma' : spec === 'fifth-rail' ? 'arc' : spec === 'twin-feed' ? 'pyro' : 'breacher';
  vfx.stamps.spawn({
    kind: spec === 'fifth-rail' ? StampKind.ElectricBurst : StampKind.MuzzleFlare,
    palette: pal,
    x: x + fx * 0.30,
    y,
    z: z + fz * 0.30,
    scale0: spec === 'deadeye' ? 0.92 : 0.72,
    scale1: spec === 'deadeye' ? 1.38 : 1.08,
    aspect: spec === 'deadeye' ? 1.65 : 1.35,
    rotation: -angle,
    life: 0.085,
    orient: StampOrient.Deck,
    hdr: 1.28,
  });
  if (spec === 'deadeye' || spec === 'fifth-rail') {
    vfx.particles.spawn({
      kind: ParticleKind.StarGlint, palette: pal,
      x: x + fx * 0.22, y: y + 0.04, z: z + fz * 0.22,
      vx: fx * 1.4, vy: 0.1, vz: fz * 1.4, size: 0.22, life: 0.12, hdr: 1.35,
    });
  }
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
    const heatScale = 0.85 + Math.max(0, Math.min(1, heatFraction)) * 0.55;
    vfx.emitImpact(x, y, z, angle, 'plasma', heavy || heatFraction > 0.8, false);
    vfx.stamps.spawn({
      kind: StampKind.ElectricBurst, palette: 'plasma',
      x, y, z, scale0: 0.52 * heatScale, scale1: 1.12 * heatScale, life: 0.14, hdr: 1.35,
    });
    return;
  }
  if (spec === 'fifth-rail') {
    vfx.emitImpact(x, y, z, angle, 'arc', true, false);
    vfx.ribbons.kineticLance(
      x - Math.cos(angle) * 2.2, y, z - Math.sin(angle) * 2.2,
      x + Math.cos(angle) * 0.8, y, z + Math.sin(angle) * 0.8,
      'arc', 0.34, 0.16,
    );
    return;
  }
  if (spec === 'twin-feed') {
    vfx.emitImpact(x, y, z, angle, 'pyro', false, true);
    vfx.stamps.spawn({
      kind: StampKind.ShockCrescent, palette: 'pyro',
      x, y: DECK_Y_BURST, z, scale0: 0.55, scale1: 1.25, rotation: -angle, life: 0.16, orient: StampOrient.Deck,
    });
    return;
  }
  // deadeye
  vfx.emitCritAccent(x, y, z, angle, 'breacher');
  vfx.stamps.spawn({
    kind: StampKind.ReticleMarker, palette: 'breacher',
    x, y: DECK_Y_ZONE, z, scale0: 0.95, scale1: 0.55, life: 0.18, orient: StampOrient.Deck, hdr: 1.3,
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
    scale0: r * 0.52, scale1: r * 1.48,
    life: 0.34 * (esc?.linger ?? 1), orient: StampOrient.Deck, erodeStart: 0.45, inkWidth: 0.068, hdr: esc?.hdr ?? 1.22,
  });
  if (!heal) {
    vfx.meshes.spawn({
      kind: 'tactical_beacon', palette: 'logistics',
      x, y: 0, z, scale0: 0.65, scale1: 0.68, life: 0.32, dissolveStart: 0.72, hdr: 1.18,
    });
  }
  const sparks = vfx.isLow ? 2 : 5;
  for (let i = 0; i < sparks; i++) {
    const a = (i / sparks) * Math.PI * 2 + hash1(logSeed++) * 0.4;
    vfx.particles.spawn({
      kind: heal ? ParticleKind.StarGlint : ParticleKind.SpeedLine,
      palette: pal,
      x: x + Math.cos(a) * r * 0.45, y: 0.38, z: z + Math.sin(a) * r * 0.45,
      vx: Math.cos(a) * (heal ? 0.6 : 2.4), vy: heal ? 2.2 : 0.8, vz: Math.sin(a) * (heal ? 0.6 : 2.4),
      size: heal ? 0.16 : 0.095, life: 0.28, hdr: 1.28,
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
      kind: StampKind.ShockRing, palette: 'breacher',
      x, y: DECK_Y_BURST, z, scale0: 0.6, scale1: r * 1.45, life: 0.24, orient: StampOrient.Deck, hdr: 1.32,
    });
    vfx.stamps.spawn({
      kind: StampKind.ShockCrescent, palette: 'breacher',
      x, y: 0.55, z, scale0: 0.9, scale1: r * 1.2, rotation: -angle, life: 0.20, orient: StampOrient.Deck,
    });
    drawOrdnanceBurst(vfx, x, z, Math.max(1.3, r * 0.55), angle, esc);
    return;
  }
  if (id === 'blitz-reset') {
    vfx.stamps.spawn({
      kind: StampKind.ShockRing, palette: 'logistics',
      x, y: DECK_Y_BURST, z, scale0: 0.45, scale1: 2.15, life: 0.24, orient: StampOrient.Deck, hdr: 1.34,
    });
    const lines = vfx.isLow ? 4 : 8;
    for (let i = 0; i < lines; i++) {
      const a = (i / lines) * Math.PI * 2;
      vfx.particles.spawn({
        kind: ParticleKind.SpeedLine, palette: 'logistics',
        x, y: 0.65, z, vx: Math.cos(a) * 9.5, vy: 0.6, vz: Math.sin(a) * 9.5,
        size: 0.11, life: 0.18, stretch: 3.6, hdr: 1.35,
      });
    }
    return;
  }
  if (id === 'gravity-anchor') {
    if (hasTarget) {
      vfx.ribbons.tracer(x, 0.65, z, tx, 0.65, tz, 'breacher', 0.18, 0.22, 1.3);
    } else {
      drawOrdnanceGravityGrenade(vfx, x, z, Math.max(2.2, r * 0.65), logSeed++, implode);
    }
    return;
  }
  if (id === 'reserve-thruster') {
    vfx.stamps.spawn({
      kind: StampKind.ShockCrescent, palette: 'breacher',
      x, y: 0.45, z, scale0: 0.65, scale1: 1.45, rotation: -angle, life: 0.18, orient: StampOrient.Deck, hdr: 1.24,
    });
    return;
  }

  // Logistics Supports Form A / B
  if (id === 'breach-harvest' || id === 'phase-drain') {
    const heal = !!e.healthRestore || e.boon === 'leech';
    const linkPal: VfxPaletteId = heal ? 'vitality' : 'logistics';
    if (hasTarget) {
      vfx.ribbons.bezierWhip(x, 0.72, z, (x + tx) * 0.5, 1.45, (z + tz) * 0.5, tx, 0.72, tz, linkPal, 0.22, 0.10, 0.28, 8, 1.32, RibbonOrient.CameraFacing);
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
      x, y: DECK_Y_ZONE, z, scale0: r * 1.15, scale1: r * 1.35, life: 0.34, orient: StampOrient.Deck, hdr: 1.28,
    });
    vfx.meshes.spawn({
      kind: 'tactical_beacon', palette: 'logistics',
      x, y: 0, z, scale0: 0.72, scale1: 0.72, life: 0.32, dissolveStart: 0.75, hdr: 1.22,
    });
    return;
  }
  if (id === 'piercing-rounds') {
    if (hasTarget) {
      vfx.ribbons.kineticLance(x, 0.78, z, tx, 0.78, tz, 'breacher', 0.38, 0.20);
    } else {
      // Cross Bore X-flash
      vfx.stamps.spawn({
        kind: StampKind.ImpactStar, palette: 'breacher',
        x, y: 0.78, z, scale0: 0.75, scale1: 1.55, rotation: 0.785, life: 0.16, hdr: 1.38,
      });
    }
    return;
  }

  // Edition 18 Station Tools & Links
  if (id === 'spotter-sight' || id === 'return-pad' || id === 'survey-post') {
    const toolPal: VfxPaletteId = id === 'spotter-sight' ? 'breacher' : 'logistics';
    vfx.meshes.spawn({
      kind: 'tactical_beacon', palette: toolPal,
      x, y: 0, z, scale0: 0.85, scale1: 0.85, life: 0.38, dissolveStart: 0.8, hdr: 1.28,
    });
    vfx.stamps.spawn({
      kind: StampKind.ReticleMarker, palette: toolPal,
      x, y: DECK_Y_ZONE, z, scale0: Math.max(1.4, r), scale1: Math.max(1.5, r * 1.12), life: 0.36, orient: StampOrient.Deck, hdr: 1.26,
    });
    if (hasTarget) {
      vfx.ribbons.tracer(x, 0.55, z, tx, 0.55, tz, toolPal, 0.18, 0.30, 1.3);
      vfx.stamps.spawn({
        kind: StampKind.ReticleMarker, palette: toolPal,
        x: tx, y: DECK_Y_ZONE, z: tz, scale0: 1.05, scale1: 1.25, life: 0.32, orient: StampOrient.Deck, hdr: 1.3,
      });
    }
    emitCastPulse(x, z, 3.6, VFX_PALETTE[toolPal].lightHex, 0.6 * vfx.currentFlashScale, 0.24, vfx.isLow);
    return;
  }

  // Signal ribbons + element-specific bursts for all Gunnery / Flight Deck / Fieldworks links
  if (hasTarget) {
    if (pal === 'arc') drawArcBolt(vfx, x, 0.72, z, tx, 0.72, tz, logSeed++, 0, 0.20);
    else vfx.ribbons.tracer(x, 0.62, z, tx, 0.62, tz, pal, 0.22, 0.26, 1.32);
  }
  if (pal === 'cryo') drawCryoBurst(vfx, hasTarget ? tx : x, hasTarget ? tz : z, Math.max(1.2, r * 0.65), angle, esc);
  else if (pal === 'pyro') drawPyroBurst(vfx, hasTarget ? tx : x, hasTarget ? tz : z, Math.max(1.3, r * 0.65), angle, true, esc);
  else if (pal === 'arc') drawArcBurst(vfx, hasTarget ? tx : x, hasTarget ? tz : z, Math.max(1.2, r * 0.65), esc);
  else if (pal === 'breacher') {
    const bx = hasTarget ? tx : x, bz = hasTarget ? tz : z;
    vfx.stamps.spawn({
      kind: StampKind.ImpactStar, palette: 'breacher',
      x: bx, y: 0.72, z: bz, scale0: 0.55, scale1: 1.25, overshoot: 1.3, life: 0.16, hdr: 1.32,
    });
    vfx.stamps.spawn({
      kind: StampKind.ShockRing, palette: 'breacher',
      x: bx, y: DECK_Y_BURST, z: bz, scale0: 0.42, scale1: Math.max(1.2, r * 0.95), life: 0.22, orient: StampOrient.Deck,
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

/** Live Edition 18 Flight Deck return-pad marker. */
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

/** Live Edition 18 Survey Post marker. */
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

/** Live Gunnery link alignment cue ('line-up' vs 'fire-now'). */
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
