import type { GameEffect } from '../../DepthGame';
import type { ExpeditionGeometry } from '../../game/world/expeditionGeometry';
import type { WeaponSpecId } from '../../game/combat/CombatSystem';
import type { VfxEngine } from './core/VfxEngine';
import { StampKind, StampOrient } from './core/VfxStampPool';
import { RibbonOrient } from './core/VfxRibbonPool';
import { ParticleKind } from './core/VfxParticlePool';
import { DECK_Y_BURST, hash1 } from './core/VfxMotion';
import { emitCastPulse } from '../lighting/CastPulse';
import { VFX_PALETTE, type VfxPaletteId } from './core/VfxPalette';
import { drawPyroBurst } from './pyroFx';
import { drawCryoBurst } from './cryoFx';
import { drawArcBolt, drawArcBurst } from './arcFx';
import { drawOrdnanceBurst, drawOrdnanceGravityGrenade } from './ordnanceFx';
import { drawFracture, drawShear, kickDust, STEEL, throwSwarf } from './kineticMotion';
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

/** The mark/transfer already has an attributed boon event. Payment and
 * protocol messages are UI receipts and carry no additional world impact. */
export function ownsLogisticsReceipt(e: GameEffect): boolean {
  if (e.type !== 'card-paid' && e.type !== 'protocol-trigger') return false;
  if (e.stationReceipt || e.postPayment || e.flightDeckPayment) return true;
  const id = e.meta?.id ?? e.protocol;
  if (e.type === 'protocol-trigger') return isLogisticsOrStationId(id);
  switch (id) {
    case 'phase-drain':
    case 'breach-harvest':
    case 'shock-absorber':
    case 'piercing-rounds':
    case 'reserve-thruster':
    case 'impact-thruster':
    case 'gravity-anchor':
    case 'blitz-reset':
    case 'adrenaline-surge':
    case 'spotter-sight':
      return true;
    default:
      return false;
  }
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

/** Specializations replace a standard impact. Keep the high-cadence
 * pellet and plasma effects small so a burst still has a single silhouette. */
export function drawSpecBurst(
  vfx: VfxEngine, spec: WeaponSpecId,
  x: number, y: number, z: number, angle: number, radius = 0, heavy = false, heatFraction = .75,
): void {
  const fx = Math.cos(angle), fz = Math.sin(angle);
  if (spec === 'fast-fuse') {
    const r = Math.max(1.4, radius);
    drawOrdnanceBurst(vfx, x, z, r, angle);
    for (const side of [-1, 1]) {
      drawFracture(vfx, x, z, angle + side * .65, r, r * .38, .62);
      throwSwarf(vfx, x, y, z, angle + side * .78, 5, 9.5, 1.15);
    }
    return;
  }
  if (spec === 'redline') {
    const heat = Math.max(0, Math.min(1, heatFraction));
    vfx.emitImpact(x, y, z, angle, 'plasma', heavy || heat > .8, false);
    // A pinched plasma eddy forms a second, hotter loop near max heat.
    const rolls = heat > .68 && !vfx.isLow ? 2 : 1;
    for (let i = 0; i < rolls; i++) {
      const side = i ? -1 : 1;
      const sweep = (.42 + .47 * heat) * side;
      vfx.ribbons.bezierWhip(
        x - fx * 1.39, y, z - fz * 1.39,
        x - fz * sweep, y + .6, z + fx * sweep,
        x + fx * .22, y + .15, z + fz * .22, 'plasma',
        .035, .14 + heat * .085, .20, 6, 1, RibbonOrient.CameraFacing, .026 * i, .48, .23,
      );
    }
    vfx.stamps.spawn({
      kind: StampKind.ElectricBurst, palette: 'plasma', x, y, z,
      scale0: .38, scale1: .96 + heat * .52, spin: .74, life: .19, hdr: .94,
    });
    return;
  }
  if (spec === 'fifth-rail') {
    vfx.emitImpact(x, y, z, angle, 'arc', true, false);
    drawShear(vfx, x - fx * 3.14, y, z - fz * 3.14, angle, 3.72, 1.64, .236, 'arc');
    for (const side of [-1, 1]) {
      const ox = -fz * side, oz = fx * side;
      vfx.ribbons.bezierWhip(
        x - fx * 1.05, y, z - fz * 1.05, x + ox * .67, y + .26, z + oz * .67,
        x + ox * .32 + fx * .88, y - .12, z + oz * .32 + fz * .88,
        'arc', .11, .018, .22, vfx.isLow ? 3 : 5, 1.02,
      );
    }
    return;
  }
  if (spec === 'twin-feed') {
    vfx.emitImpact(x, y, z, angle, 'pyro', false, true);
    for (const side of [-1, 1]) {
      vfx.stamps.spawn({
        kind: StampKind.ShockCrescent, palette: 'pyro', orient: StampOrient.Deck,
        x: x - fz * side * .19, y, z: z + fx * side * .19,
        vx: -fz * side * 1.35, vz: fx * side * 1.35,
        scale0: .52, scale1: 1.24, rotation: -angle - side * .48,
        life: .19, delay: side < 0 ? 0 : .028, hdr: 1.01, erodeStart: .19,
      });
    }
    return;
  }
  vfx.stamps.spawn({
    kind: StampKind.ImpactStar, palette: 'breacher', x, y, z,
    scale0: .44, scale1: 1.03, rotation: -.37, aspect: 1.28, life: .16, hdr: 1.12,
  });
  throwSwarf(vfx, x, y, z, angle + Math.PI, 5, 7.9, .88);
  vfx.ribbons.tracer(x - fx * 1.89, y, z - fz * 1.89, x, y, z, 'breacher', .13, .154, 1.08);
  vfx.stamps.spawn({
    kind: StampKind.ReticleMarker, palette: 'ballistic', x, y: y + .1, z,
    scale0: 1.53, scale1: .56, spin: 1.23, rotation: Math.PI / 4, life: .20, delay: .04,
  });
}

/** Short rising fins gather around the recipient. The pink current folds
 * toward the body while a mint armour replenishment opens outward. */
export function drawLogisticsBurst(vfx: VfxEngine, x: number, z: number, radius = 1.4, heal = false, esc?: EscalationProfile): void {
  const r = Math.min(2.42, radius * (esc?.scale ?? 1));
  const pal: VfxPaletteId = heal ? 'vitality' : 'logistics';
  const sparse = vfx.isLow || vfx.isReducedMotion;
  const count = sparse ? 2 : 3;
  const phase = hash1(logSeed++) * 3.2;
  for (let i = 0; i < count; i++) {
    const a = i * Math.PI * 2 / count + phase;
    const dx = Math.cos(a), dz = Math.sin(a);
    const start = r * (heal ? .68 : .24), end = r * (heal ? .16 : .55);
    const lift = .94 + .60 * hash1(logSeed++), delay = .05 * i;
    const endX = x + dx * end, endZ = z + dz * end;
    vfx.ribbons.bezierWhip(
      x + dx * start, .09, z + dz * start,
      x + r * (.74 * dx - .43 * dz), lift * .63, z + r * (.74 * dz + .43 * dx),
      endX, lift, endZ, pal, .037, .145, .41 * (esc?.linger ?? 1), sparse ? 4 : 7, .97,
      RibbonOrient.CameraFacing, delay, .65, .19,
    );
    vfx.particles.spawn({
      kind: heal ? ParticleKind.StarGlint : ParticleKind.Shard, palette: pal,
      x: endX, y: lift * .57, z: endZ, vx: dx * .28, vy: 1.78, vz: dz * .28,
      size: heal ? .19 : .13, life: .34, spin: .71, hdr: 1.04, delay: delay + .12,
    });
  }
  vfx.stamps.spawn({
    kind: heal ? StampKind.HealPulse : StampKind.ShockRing, palette: pal,
    x, y: DECK_Y_BURST, z, scale0: r * (heal ? 1.35 : .43), scale1: r * (heal ? .65 : 1.47),
    life: .35, orient: StampOrient.Deck, erodeStart: .34, inkWidth: .015, hdr: .78,
  });
}

/** A transfer starts on the drained actor. Use the actual target instead of
 * creating a second healing burst on every enemy supplying the charge. */
function transfer(vfx: VfxEngine, x: number, z: number, tx: number, tz: number, pal: VfxPaletteId, delay: number): void {
  const dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz);
  if (d < .16) return;
  const bend = Math.min(1.08, d * .31) / d;
  vfx.ribbons.bezierWhip(
    x, .84, z, x + dx * .5 - dz * bend, 1.5, z + dz * .5 + dx * bend,
    tx, .74, tz, pal, .06, .17, .36, vfx.isLow ? 4 : 8, 1.04,
    RibbonOrient.CameraFacing, delay, .64, .14,
  );
  vfx.stamps.spawn({
    kind: StampKind.ReticleMarker, palette: pal, x, y: .87, z, scale0: 1.43, scale1: .59,
    rotation: .72, life: .19, delay, hdr: 1.02,
  });
}

/** Draw Logistics supports (Form A & B), Evade Augments, and Edition 18 Station Tools/Links. */
export function drawLogisticsEvent(
  vfx: VfxEngine,
  e: GameEffect,
  esc?: EscalationProfile,
  implode?: (x: number, z: number, r: number, s: number, d: number) => void,
  marineX?: number, marineZ?: number, room?: ExpeditionGeometry,
): void {
  const id = e.meta?.id ?? e.protocol;
  const x = e.x / UNIT, z = e.y / UNIT;
  const r = Math.max(1.0, (e.radius ?? 56) / UNIT);
  const angle = e.angle ?? 0;
  const hasTarget = e.targetX !== undefined && e.targetY !== undefined;
  const tx = hasTarget ? e.targetX! / UNIT : x;
  const tz = hasTarget ? e.targetY! / UNIT : z;
  const pal = stationPalette(id, e.boon);

  // Evade augments
  if (id === 'impact-thruster') {
    // Radial crash landing, pinned to the true end of the dash.
    vfx.stamps.spawn({
      kind: StampKind.ShockRing, palette: 'breacher', x, y: DECK_Y_BURST, z,
      scale0: r * .42, scale1: r * 2.4, life: .35, orient: StampOrient.Deck,
      erodeStart: .38, inkWidth: .02, hdr: 1.04,
    });
    const fans = vfx.isLow ? 3 : 6;
    for (let i = 0; i < fans; i++) {
      const a = angle + (i + hash1(logSeed++) * .41) * Math.PI * 2 / fans;
      drawFracture(vfx, x, z, a, r * .86, r * .29, .66);
      throwSwarf(vfx, x, .24, z, a, 4, 9, 1.08);
      kickDust(vfx, x + Math.cos(a) * r * .44, z + Math.sin(a) * r * .44, a, 1.03, .065);
    }
    return;
  }
  if (id === 'blitz-reset') {
    vfx.stamps.spawn({
      kind: StampKind.ShockRing, palette: 'logistics',
      x, y: DECK_Y_BURST, z, scale0: 0.45, scale1: 2.05, life: 0.26, orient: StampOrient.Deck, inkWidth: 0.0, hdr: 0.88,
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
      transfer(vfx, x, z, tx, tz, 'breacher', 0);
    } else {
      drawOrdnanceGravityGrenade(vfx, x, z, r, hash1(logSeed++) * 6.28, implode, false, room);
    }
    return;
  }
  if (id === 'reserve-thruster') {
    const dx = Math.cos(angle), dz = Math.sin(angle);
    for (const side of [-1, 1]) {
      const px = x - dz * side * .37, pz = z + dx * side * .37;
      drawShear(vfx, px, .58, pz, angle + Math.PI + .16 * side, 1.82, .76, .23);
      kickDust(vfx, px, pz, angle + Math.PI + .48 * side, .86);
    }
    return;
  }

  // Untagged shields belong to their world anchor (pod, relay, armor strip).
  // Only an actual donor receipt may tether a charge back to the marine.
  if (id === 'breach-harvest' || id === 'phase-drain') {
    const destX = hasTarget ? tx : marineX ?? x, destZ = hasTarget ? tz : marineZ ?? z;
    const heal = !!e.healthRestore || e.boon === 'leech';
    const linkPal: VfxPaletteId = heal ? 'vitality' : 'logistics';
    if (e.victims?.length) {
      for (let i = 0; i < e.victims.length; i++) {
        const v = e.victims[i];
        transfer(vfx, v.x / UNIT, v.y / UNIT, destX, destZ, linkPal, i * .027);
      }
    } else transfer(vfx, x, z, destX, destZ, linkPal, 0);
    drawLogisticsBurst(vfx, destX, destZ, r, heal, esc);
    return;
  }
  if (id === 'adrenaline-surge') {
    drawArcBurst(vfx, x, z, Math.max(1.2, r * 0.7), esc);
    if (hasTarget) drawArcBolt(vfx, x, 0.78, z, tx, 0.78, tz, logSeed++, 0, 0.18);
    return;
  }
  if (id === 'shock-absorber') {
    const cone = e.meta?.form === 'a', sparse = vfx.isLow || vfx.isReducedMotion;
    const spread = cone ? 1.92 : Math.PI * 2;
    const count = sparse ? 4 : 7;
    // The vent sheds a torn leading lip, followed by chilled ballast.
    // The stored carrier fires at the contact and radiates in all directions.
    vfx.stamps.spawn({
      kind: cone ? StampKind.ShockCrescent : StampKind.ShockRing,
      palette: 'logistics', orient: StampOrient.Deck, x, y: .32, z, rotation: -angle,
      scale0: r * .42, scale1: r * 2.45, life: .35, erodeStart: .39, hdr: 1.08,
    });
    for (let i = 0; i < count; i++) {
      const s = hash1(logSeed++), fraction = (i + .24 + s * .47) / count - .5;
      const a = angle + fraction * spread, dx = Math.cos(a), dz = Math.sin(a);
      const length = r * (.76 + s * .23), delay = .033 * s;
      const pal = i % 2 ? 'logistics' : 'cryo';
      vfx.particles.spawn({
        kind: ParticleKind.Shard, palette: pal, x, y: .51, z,
        vx: dx * length * 2.48, vy: .92 + s, vz: dz * length * 2.48,
        size: .22, gravity: 8, life: .41, stretch: 1.6, spin: 3.2, delay,
      });
      if (i % 2) continue;
      const bend = .97 * r * fraction;
      vfx.ribbons.bezierWhip(
        x + dx * .41, .47, z + dz * .41,
        x + dx * length * .56 - dz * bend, 1.24, z + dz * length * .56 + dx * bend,
        x + dx * length, .22, z + dz * length,
        'cryo', .036, .24, .33, sparse ? 4 : 7, .97, RibbonOrient.CameraFacing, delay, .54, .16,
      );
      vfx.meshes.spawn({
        kind: 'ice_shard', palette: 'cryo', x: x + dx * length * .72, y: .23, z: z + dz * length * .72,
        vx: dx * 1.88, vy: .86 + s, vz: dz * 1.88, gravity: 7.72,
        scale0: [.62, .62, .62], scale1: [.34, .29, .38], rotX: dz * 1.47, rotZ: -dx * 1.47,
        spinY: s * 3, overshoot: 1.08, delay: delay + .101, life: .38, hdr: 1.06,
      });
    }
    return;
  }
  if (id === 'piercing-rounds') {
    const a = hasTarget ? Math.atan2(tz - z, tx - x) : angle;
    if (hasTarget) drawShear(vfx, x, .78, z, a, Math.hypot(tx - x, tz - z), 1.08, .227);
    throwSwarf(vfx, tx, .74, tz, a, 7, 8.6, .95);
    return;
  }

  // Edition 18 Station Tools & Links
  if (id === 'spotter-sight' || id === 'return-pad' || id === 'survey-post') {
    const toolPal: VfxPaletteId = id === 'spotter-sight' ? 'breacher' : 'logistics';

    if (id === 'spotter-sight') {
      vfx.stamps.spawn({
        kind: StampKind.ReticleMarker, palette: toolPal, x: tx, y: 1.13, z: tz,
        scale0: 1.87, scale1: .68, spin: .64, rotation: Math.PI / 4, life: .24, hdr: 1.09,
      });
    } else {
      drawLogisticsBurst(vfx, x, z, Math.min(1.42, r), false, esc);
    }
    if (hasTarget) {
      if (id === 'spotter-sight') {
        // A straight sight line closes on the marked body.
        vfx.ribbons.tracer(x, .92, z, tx, .74, tz, toolPal, .107, .24, 1.02);
        const a = Math.atan2(tz - z, tx - x);
        for (const side of [-1, 1]) {
          const dx = Math.cos(a + side * .59), dz = Math.sin(a + side * .59);
          vfx.ribbons.bezierWhip(
            tx - dx * 1.12, .48, tz - dz * 1.12, tx - dx * .83, 1.14, tz - dz * .83,
            tx, .77, tz, toolPal, .025, .112, .23, 4, .94,
          );
        }
      } else {
        // Return Pad vaults high. A Survey Post sends a pair of low,
        // counter-curving scan strokes to the confirmed crossing point.
        const post = id === 'survey-post';
        const distance = Math.hypot(tx - x, tz - z);
        const bend = Math.min(post ? .31 : .18, 1.26 / Math.max(distance, .1));
        for (let i = 0; i < (post && !vfx.isLow ? 2 : 1); i++) {
          const offset = i === 0 ? bend : -bend;
          vfx.ribbons.bezierWhip(
            x, .36, z, (x + tx) * .5 - (tz - z) * offset, post ? .89 : 2.27,
            (z + tz) * .5 + (tx - x) * offset, tx, .52, tz, toolPal, .047, .192,
            .35, vfx.isLow ? 4 : 7, .97, RibbonOrient.CameraFacing, .033 * i, .57, .086,
          );
        }
      }
      vfx.particles.spawn({
        kind: ParticleKind.StarGlint, palette: toolPal,
        x: tx, y: 0.62, z: tz, vx: 0, vy: 0.28, vz: 0, size: 0.22, life: 0.24, hdr: 1.10,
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
      x: bx, y: DECK_Y_BURST, z: bz, scale0: 0.42, scale1: Math.max(1.2, r * 0.92), life: 0.24, orient: StampOrient.Deck, inkWidth: 0.0, hdr: 0.85,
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

/** The HUD markers own the exact radius and timer arcs. Add just the physical
 * projector and the rising light over its lens, including the native flare. */
function projector(
  vfx: VfxEngine, key: string, x: number, z: number, pal: VfxPaletteId,
  scale: number, flareMs: number, phase: number,
): void {
  const pulse = .5 + .5 * Math.sin(phase * 3.15);
  const flare = Math.min(1, Math.max(0, flareMs / 300));
  vfx.upsertPersistentMesh(key + ':beacon', {
    kind: 'tactical_beacon', palette: pal, x, y: 0, z, follow: true, scale,
    midRgb: STEEL, coreRgb: VFX_PALETTE[pal].mid, emissive: .63,
    hdr: .94 + .24 * flare, fadeInSec: .16, fadeOutSec: .24,
  });
  const y = 1.15 * scale;
  vfx.upsertPersistentStamp(key + ':lens', {
    kind: StampKind.ReticleMarker, palette: pal, orient: StampOrient.Billboard,
    x, y, z, follow: true, rotation: Math.PI * .25 + .22 * pulse,
    scale: .79 + .43 * pulse + .73 * flare, hdr: .9 + .24 * flare,
    fadeInSec: .21, fadeOutSec: .13,
  });
  if (vfx.isLow) return;
  for (const side of [-1, 1]) {
    const turn = phase * 1.18 + side * Math.PI * .5;
    const dx = Math.cos(turn), dz = Math.sin(turn);
    const reach = .41 + pulse * .064 + flare * .22;
    vfx.upsertPersistentRibbon(key + ':flank' + side, {
      palette: pal, follow: true,
      x0: x + dx * reach, y0: .12, z0: z + dz * reach,
      x1: x + dx * reach * .53 - dz * .23, y1: y * .92, z1: z + dz * reach * .53 + dx * .23,
      w0: .07 + flare * .06, w1: .021, hdr: .87 + pulse * .13, fadeInSec: .22, fadeOutSec: .18,
    });
  }
}

/** A travelling glint makes the flow direction visible even on short links.
 * The envelope closes to zero at both ends before the next glint starts. */
function liveSignal(
  vfx: VfxEngine, key: string, x0: number, z0: number, x1: number, z1: number, y: number,
  pal: VfxPaletteId, phase: number, ready: boolean,
): void {
  const dx = x1 - x0, dz = z1 - z0, length = Math.hypot(dx, dz);
  if (length < .15) return;
  const wave = .5 + .5 * Math.sin(phase * 3.24);
  vfx.upsertPersistentRibbon(key + ':line', {
    palette: pal, follow: true, x0, y0: y, z0, x1, y1: y, z1,
    w0: ready ? .078 : .044, w1: ready ? .13 : .067, hdr: .75 + (ready ? .29 : .13) * wave,
    orient: RibbonOrient.CameraFacing, fadeInSec: .11, fadeOutSec: .16,
  });
  const t = (phase * .88) % 1;
  const envelope = Math.sin(t * Math.PI) ** 2;
  const from = Math.max(0, t - Math.min(.25, .79 / length));
  vfx.upsertPersistentRibbon(key + ':signal', {
    palette: pal, follow: true, x0: x0 + dx * from, y0: y, z0: z0 + dz * from,
    x1: x0 + dx * t, y1: y, z1: z0 + dz * t, w0: .012, w1: Math.max(.012, .22 * envelope),
    hdr: .94 + envelope * .17, fadeInSec: .11, fadeOutSec: .12,
  });
}

export function upsertFlightDeckSite(
  vfx: VfxEngine, key: string, x: number, z: number, landingX: number, landingZ: number,
  trapReady: boolean, flareMs: number, phase: number,
): void {
  const pal = trapReady ? 'pyro' : 'logistics';
  projector(vfx, key, x, z, pal, .76, flareMs, phase);
  liveSignal(vfx, key, x, z, landingX, landingZ, .38, pal, phase, trapReady);
  if (trapReady) {
    vfx.upsertPersistentStamp(key + ':trap', {
      kind: StampKind.FlameLick, palette: 'pyro', x, y: .85, z,
      orient: StampOrient.Upright, rotation: Math.sin(phase * 1.75) * .19,
      scale: 1.19 + .18 * Math.sin(phase * 3.46), hdr: .89,
      fadeInSec: .16, fadeOutSec: .19,
    });
  }
}

export function upsertSurveyPostSite(
  vfx: VfxEngine, key: string, x: number, z: number, kiln: boolean, flareMs: number, phase: number,
): void {
  projector(vfx, key, x, z, kiln ? 'pyro' : 'logistics', .96, flareMs, phase);
}
