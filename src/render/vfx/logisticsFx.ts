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
  drawShear(vfx, x - fx * 1.89, y, z - fz * 1.89, angle, 1.89, .65, .154);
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
    const a = i * Math.PI * 2 / count + phase + .65 * (hash1(logSeed++) - .5);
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
    kind: StampKind.SmokePuff, palette: pal, x, y: .45, z, vy: 1.19,
    scale0: r * (heal ? 1.35 : .43), scale1: r * (heal ? .65 : 1.47),
    rotation: phase, spin: heal ? -.79 : .45, life: .35, erodeStart: .34, hdr: .84,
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
  vfx.particles.spawn({
    kind: ParticleKind.StarGlint, palette: pal, x, y: .87, z,
    vx: dx * .5 - dz * bend, vy: .66, vz: dz * .5 + dx * bend,
    rotation: .72, spin: .85, size: .26, life: .19, delay, hdr: 1.02,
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
      const a = (i + hash1(logSeed++) * .7) / lines * Math.PI * 2;
      const speed = 5.6 + hash1(logSeed++) * 4.9;
      vfx.particles.spawn({
        kind: ParticleKind.SpeedLine, palette: 'logistics',
        x, y: 0.65, z, vx: Math.cos(a) * speed, vy: 0.5, vz: Math.sin(a) * speed,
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

  // Spotter Sight is already visible on the marked body. Show only the
  // flash of contact, then the directed spall of the actual bonus hit.
  if (id === 'spotter-sight') {
    const a = hasTarget ? Math.atan2(tz - z, tx - x) : angle;
    vfx.stamps.spawn({
      kind: StampKind.ImpactStar, palette: 'breacher', x: tx, y: 1.13, z: tz,
      scale0: hasTarget ? .84 : .48, scale1: .16, rotation: .34 - a,
      aspect: hasTarget ? 1.39 : 1.14, spin: .43, life: .24, hdr: 1.09,
    });
    if (hasTarget) throwSwarf(vfx, tx, .74, tz, a, 5, 6.7, 1.24);
    emitCastPulse(x, z, 3.6, VFX_PALETTE.breacher.lightHex, .34 * vfx.currentFlashScale, .24, vfx.isLow);
    return;
  }
  if (id === 'return-pad' || id === 'survey-post') {
    const post = id === 'survey-post';
    if (!post || !hasTarget) drawLogisticsBurst(vfx, x, z, Math.min(1.42, r), false, esc);
    if (hasTarget) {
      // The return vaults over the deck. A shove breaks into spray at
      // contact, still carrying the momentum away from the post.
      const dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz);
      const sparse = vfx.isLow || vfx.isReducedMotion;
      if (post) {
        const a = Math.atan2(dz, dx);
        for (let i = 0; i < (sparse ? 2 : 6); i++) {
          const s = hash1(logSeed++), dir = a + 1.35 * (s - .5);
          const speed = 3.8 + 4.1 * hash1(logSeed++);
          vfx.particles.spawn({
            kind: i % 3 ? ParticleKind.Spark : ParticleKind.Ember, palette: 'logistics',
            x: tx, y: .57, z: tz, vx: speed * Math.cos(dir), vy: .42 + s * 2.4, vz: speed * Math.sin(dir),
            drag: 3.6, gravity: 8, size: .069 + .068 * s, stretch: 1.72,
            life: .24 + .11 * s, delay: .041 * s, hdr: 1.01,
          });
        }
      } else if (d > .15) {
        const bend = Math.min(.18, 1.26 / d);
        vfx.ribbons.bezierWhip(
          x, .36, z, x + dx * .5 - dz * bend, 2.27, z + dz * .5 + dx * bend,
          tx, .52, tz, 'logistics', .027, .14, .35, sparse ? 4 : 7, .97,
          RibbonOrient.CameraFacing, 0, .66, .086,
        );
      }
      vfx.particles.spawn({
        kind: ParticleKind.StarGlint, palette: 'logistics',
        x: tx, y: .62, z: tz, vx: 0, vy: .28, vz: 0, size: .22, life: .24, hdr: 1.10,
      });
    }
    emitCastPulse(x, z, 3.6, VFX_PALETTE.logistics.lightHex, .34 * vfx.currentFlashScale, .24, vfx.isLow);
    return;
  }

  // Cold Crossing already has frost on the deck. Other links carry a
  // short-lived glint along their shot, with the original contact timing.
  if (hasTarget && id !== 'cold-crossing') {
    const dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz);
    if (pal === 'arc') drawArcBolt(vfx, x, 0.72, z, tx, 0.72, tz, logSeed++, 0, 0.18);
    else if (pal === 'breacher') drawShear(vfx, x, .62, z, Math.atan2(dz, dx), d, .93, .26);
    else if (d > .08) {
      const bend = Math.min(.09, .47 / d) * Math.sin(logSeed++ * 1.84);
      const lift = Math.min(pal === 'pyro' ? 1.18 : .61, d * .24);
      vfx.ribbons.bezierWhip(
        x, .62, z, x + .47 * dx - bend * dz, .62 + lift, z + .47 * dz + bend * dx,
        tx, .62, tz, pal, .038, .17, .26, vfx.isLow || vfx.isReducedMotion ? 3 : 6,
        1.10, RibbonOrient.CameraFacing, 0, .66, .08,
      );
    }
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

// The authored beacon has a .78–.88 m shoulder and a faceted lens whose
// peak is 1.35 m above the foot. Let the moving light catch those surfaces.
const PAD_SCALE = .76;
const LENS = 1.35;
const MINT_GLASS = [.23, 1, .77] as const;
const HONEY_GLASS = [1, .47, .085] as const;

function projector(
  vfx: VfxEngine, key: string, x: number, z: number, pal: VfxPaletteId,
  scale: number, flareMs: number, phase: number,
): void {
  const pulse = .5 + .5 * Math.sin(phase * 3.15 + .43 * Math.sin(phase * 1.71));
  const t = Math.min(1, Math.max(0, flareMs / 300));
  const flare = t * t * (3 - 2 * t) * vfx.currentFlashScale;
  const glass = pal === 'pyro' ? HONEY_GLASS : MINT_GLASS;
  vfx.upsertPersistentMesh(key + ':beacon', {
    kind: 'tactical_beacon', palette: pal, x, y: 0, z, follow: true, scale,
    midRgb: STEEL, coreRgb: glass, emissive: .63 + .23 * pulse + .14 * flare,
    hdr: .94 + .08 * pulse + .17 * flare, fadeInSec: .16, fadeOutSec: .24,
  });
  const drift = Math.sin(phase * 2.19);
  const gleam = pulse * pulse;
  // A tiny oblique reflection moves across the glass. Its centre sits just
  // above the modeller's apex so it stays visible over the opaque surface.
  vfx.upsertPersistentStamp(key + ':lens', {
    kind: StampKind.ImpactStar, palette: pal, orient: StampOrient.Billboard,
    x: x + .039 * drift * scale, y: (LENS + .016) * scale, z, follow: true,
    rotation: .38 + .13 * drift, aspect: 1.34 + .43 * gleam,
    scale: scale * (.32 + .24 * gleam + .57 * flare), inkWidth: .004,
    midRgb: glass, hdr: .91 + .14 * gleam + .16 * flare, fadeInSec: .16, fadeOutSec: .13,
  });
  if (vfx.isLow) return;
  // A much quieter return on the near lip, below the suspended glass.
  vfx.upsertPersistentStamp(key + ':lip', {
    kind: StampKind.ImpactStar, palette: pal, orient: StampOrient.Billboard, follow: true,
    x: x - (.075 - .043 * drift) * scale, y: .89 * scale, z: z + .161 * scale,
    rotation: -.23, aspect: 1.52, inkWidth: .005, coreRgb: glass,
    scale: scale * (.24 - .12 * gleam + .19 * flare), hdr: .81 + .16 * flare,
    fadeInSec: .22, fadeOutSec: .18,
  });
}

/** Wind off the pad carries a few flecks through the air toward the actual
 * landing. Each has a different lift and drift. Only its short wake is lit. */
function windborneCharge(
  vfx: VfxEngine, key: string, x: number, z: number, tx: number, tz: number,
  pal: VfxPaletteId, phase: number,
): void {
  const dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz);
  if (d < .15) return;
  const sparse = vfx.isReducedMotion || vfx.isLow;
  const count = sparse ? 1 : 3;
  const spread = Math.min(d * .14, .61) * (vfx.isReducedMotion ? .42 : 1);
  for (let i = 0; i < count; i++) {
    const t = (phase * (.78 - .069 * i) + .21 + i * .29) % 1;
    const envelope = Math.sin(Math.PI * t) ** 2;
    const width = envelope * (i === 0 ? .076 : .046);
    const reach = Math.min(.13, (.29 + .14 * Math.sin(phase * 2.1 + i)) / d);
    const lift = (.49 + .21 * i) * (vfx.isReducedMotion ? .4 : 1);
    let ax = x, ay = LENS * PAD_SCALE, az = z;
    for (let j = 0; j <= 2; j++) {
      const u = Math.max(0, t - (1 - .5 * j) * reach);
      const wind = Math.sin(Math.PI * u);
      const sway = wind * spread * (.66 * Math.sin(u * 6.7 + i * 2.2 + phase) + .53 * (i - 1));
      const bx = x + dx * u - dz / d * sway;
      const by = LENS * PAD_SCALE * (1 - u) + .19 * u + lift * wind;
      const bz = z + dz * u + dx / d * sway;
      if (j) vfx.upsertPersistentRibbon(key + ':gust:' + i + ':' + j, {
        palette: pal, follow: true, x0: ax, y0: ay, z0: az, x1: bx, y1: by, z1: bz,
        w0: width * (j === 1 ? .04 : 1), w1: width * (j === 1 ? 1 : .26),
        u0: (j - 1) * .5, u1: j * .5, capStart: j === 1, capEnd: j === 2,
        hdr: .88 + envelope * .17, inkWidth: .013, fadeInSec: .11, fadeOutSec: .12,
      });
      ax = bx; ay = by; az = bz;
    }
  }
}

export function upsertFlightDeckSite(
  vfx: VfxEngine, key: string, x: number, z: number, landingX: number, landingZ: number,
  trapReady: boolean, flareMs: number, phase: number,
): void {
  const pal = trapReady ? 'pyro' : 'logistics';
  projector(vfx, key, x, z, pal, PAD_SCALE, flareMs, phase);
  windborneCharge(vfx, key, x, z, landingX, landingZ, pal, phase);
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
