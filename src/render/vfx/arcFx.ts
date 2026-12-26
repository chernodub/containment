import type { BoonVisualMeta } from '../../game/roguelike/boonMeta';
import type { VfxEngine } from './core/VfxEngine';
import { StampKind, StampOrient } from './core/VfxStampPool';
import { RibbonOrient } from './core/VfxRibbonPool';
import { ParticleKind } from './core/VfxParticlePool';
import { DECK_Y_BURST, DECK_Y_DECAL, hash1, hash2 } from './core/VfxMotion';
import { emitCastPulse } from '../lighting/CastPulse';
import { VFX_PALETTE } from './core/VfxPalette';
import type { EscalationProfile } from './BoonEscalation';
import { corona, drawArcBolt } from './ArcCurrent';

export { drawArcBolt, upsertArcWire } from './ArcCurrent';

const ARC = VFX_PALETTE.arc;
const COIL_MID = [.052, .028, .128] as const;
const COIL_EDGE = [.38, .25, .66] as const;
const TAU = Math.PI * 2;

export function isArcProtocolId(id?: string): boolean {
  return !!id && (
    id.startsWith('arc-') ||
    id === 'overload' ||
    id === 'overclock' ||
    id === 'chain-lightning' ||
    id === 'ball-lightning' ||
    id === 'lightning-rod' ||
    id === 'storm-network' ||
    id === 'hive-mind' ||
    id === 'mirror-self' ||
    id === 'ghost-gun' ||
    id === 'crossfire' ||
    id === 'pilgrim-pylon' ||
    id === 'twin-pylon' ||
    id === 'thunderhead' ||
    id === 'live-wire' ||
    id === 'weapon-circuit' ||
    id === 'weapon-fork' ||
    id === 'weapon-halo' ||
    id === 'weapon-gravity'
  );
}

/** Localized flash and a slower spray of violet sparks. Every hop can delay
 * its own contact so the light lands when the leader reaches the target. */
export function drawArcBurst(
  vfx: VfxEngine, x: number, z: number, radius = 1.4, esc?: EscalationProfile,
  delay = 0, height = .79,
): void {
  const size = Math.min(2.5, radius * (esc?.scale ?? 1));
  const hdr = Math.min(1.16, esc?.hdr ?? 1.12);
  const seed = hash2(x + vfx.motionTime, z) * 55;
  const angle = seed * TAU;
  vfx.stamps.spawn({
    kind: StampKind.ElectricBurst, palette: 'arc', x, y: height, z,
    scale0: size * .43, scale1: size * 1.06, rotation: angle, spin: .74,
    life: .225 * (esc?.linger ?? 1), delay, erodeStart: .34, inkWidth: .026, hdr,
  });
  vfx.stamps.spawn({
    kind: StampKind.ImpactStar, palette: 'arc', x, y: height + .075, z,
    scale0: size * .56, scale1: size * 1.28, rotation: angle + .74, spin: -.86,
    aspect: 1.65, life: .29, delay, midRgb: ARC.accent, inkWidth: .012, hdr,
  });
  const sparse = vfx.isLow || vfx.isReducedMotion;
  const count = sparse ? 3 : Math.min(11, Math.round((4 + size * 2) * (esc?.density ?? 1)));
  for (let i = 0; i < count; i++) {
    const a = angle + (i / count) * TAU + hash1(seed + i) * .68;
    const speed = (2.9 + hash1(seed + i * 1.7) * 4.5) * Math.min(1.45, size);
    const linger = hash1(seed + 11 + i);
    vfx.particles.spawn({
      kind: i % 4 === 3 ? ParticleKind.StarGlint : ParticleKind.Spark, palette: 'arc',
      x, y: height, z, vx: Math.cos(a) * speed, vy: .42 + linger * 2.8, vz: Math.sin(a) * speed,
      size: i % 4 === 3 ? .19 : .08 + .064 * linger,
      stretch: i % 4 === 3 ? 1 : 2.4 + linger * 1.8, life: .25 + .22 * linger, delay: delay + i * .006,
      gravity: 8.5, drag: 3.4, midRgb: i % 3 ? ARC.mid : ARC.accent, hdr,
    });
  }
}

export function drawBoonBolt(
  vfx: VfxEngine, x: number, z: number, tx: number, tz: number,
  seed: number, id: string | undefined, esc: EscalationProfile, stacks = 0,
): void {
  const jump = id === 'storm-network' ? Math.min(.18, Math.max(0, stacks) * .032) : 0;
  const boosted = id === 'overclock';
  const width = boosted ? .20 : .128 + .027 * esc.step;
  drawArcBolt(vfx, x, .89, z, tx, .94, tz, seed, jump, width, boosted ? ARC.accent : undefined);
  drawArcBurst(vfx, tx, tz, boosted ? 1.16 : .89, esc, jump + .025, 1.01);
  if (id === 'crossfire') drawArcBurst(vfx, x, z, .82, esc, 0, 1.01);
  if (id !== 'arc-filament' || esc.step < 2 || vfx.isLow || vfx.isReducedMotion) return;
  // A resonant Lightning Rod throws an extra filament past the charged
  // side of the beam. The point of contact stays fixed at the actual hit.
  const dx = tx - x, dz = tz - z, len = Math.hypot(dx, dz) || 1;
  const bend = Math.min(1.47, len * .40) * (seed % 2 ? 1 : -1);
  vfx.ribbons.bezierWhip(x, .89, z,
    x + dx * .51 - dz / len * bend, 1.62, z + dz * .51 + dx / len * bend,
    tx, .94, tz, 'arc', .028, .129, .34, 8, 1.03, RibbonOrient.CameraFacing, .017);
}

export function drawArcChain(
  vfx: VfxEngine, startX: number, startZ: number,
  targets: readonly { readonly x: number; readonly z: number }[], seedBase = 1,
): void {
  let px = startX, pz = startZ;
  for (let i = 0; i < targets.length; i++) {
    const tx = targets[i].x, tz = targets[i].z;
    const delay = Math.min(.18, i * .028);
    drawArcBolt(vfx, px, .86, pz, tx, .86, tz, seedBase + i * 7.3, delay, i === 0 ? .235 : .16, undefined, 'cast');
    drawArcBurst(vfx, tx, tz, i === 0 ? 1.35 : .94, undefined, delay + .024);
    px = tx; pz = tz;
  }
}

/** Draw the pylon once at its fitted position. The dark collars catch the
 * moving windings, while the corona remains readable over the enemy pack. */
export function upsertTeslaPylon(
  vfx: VfxEngine, key: string, x: number, z: number, radius = 3.2,
  height = 1.42, seed = .7, ageMs?: number,
): void {
  const phase = vfx.motionTime + seed;
  // The lens widens toward each half-second discharge. Keep its changing
  // silhouette separate from emission and avoid pulsing the whole scene.
  const wave = vfx.isReducedMotion || ageMs === undefined ? Math.sin(phase * 5.3) : Math.cos(ageMs * TAU / 500);
  const charge = .5 + .5 * wave;
  const footprint = height * .76;
  vfx.upsertPersistentMesh(`${key}:coil`, {
    kind: 'tesla_coil', palette: 'arc', follow: true, x, y: 0, z,
    scale: [footprint, height, footprint], emissive: .25, midRgb: COIL_MID, coreRgb: COIL_EDGE,
    fadeInSec: .16, fadeOutSec: .23,
  });
  vfx.upsertPersistentStamp(`${key}:contact`, {
    kind: StampKind.ScorchCrack, palette: 'arc', follow: true,
    x, y: DECK_Y_DECAL, z, scale: Math.min(2.35, radius * .77),
    orient: StampOrient.Deck, midRgb: ARC.shadow, coreRgb: ARC.mid,
    hdr: .80 + charge * .10, inkWidth: .014, fadeInSec: .22, fadeOutSec: .26,
  });
  vfx.upsertPersistentStamp(`${key}:spark`, {
    kind: StampKind.ImpactStar, palette: 'arc', follow: true,
    x, y: height + .05, z, scale: .50 + charge * .37, rotation: phase * .72,
    orient: StampOrient.Billboard, midRgb: ARC.accent, inkWidth: .01, hdr: 1.10,
    fadeInSec: .125, fadeOutSec: .13,
  });
  corona(vfx, `${key}:coil-arc`, x, .19, z, footprint * .435, height * .79, phase * 1.85, 5.28, .105, false, 12);
  if (!vfx.isLow) {
    corona(vfx, `${key}:corona`, x, height * .80, z, .32 + charge * .09, .28, -phase * 2.2, -3.60, .064, true);
  }
}

/** A tendril from the hand touches the fitted site during the 100 ms cast. */
export function drawPylonSeed(vfx: VfxEngine, x: number, z: number, tx: number, tz: number, seed: number): void {
  drawArcBolt(vfx, x, 1, z, tx, .08, tz, seed, 0, .13);
  vfx.stamps.spawn({
    kind: StampKind.ImpactStar, palette: 'arc', x: tx, y: DECK_Y_BURST, z: tz,
    scale0: 1.95, scale1: .38, rotation: seed, life: .18, orient: StampOrient.Deck,
    erodeStart: .64, inkWidth: .014, hdr: 1.04,
  });
}

export function drawPylonDischarge(vfx: VfxEngine, x: number, z: number, ending: boolean, seed: number): void {
  const height = 1.42;
  drawArcBolt(vfx, x, ending ? height : .08, z, x, ending ? .08 : height, z, seed, 0, .20);
  drawArcBurst(vfx, x, z, ending ? 1.15 : 1.4, undefined, .045, ending ? .18 : height);
  if (!ending) emitCastPulse(x, z, 3.2, ARC.lightHex, .31 * vfx.currentFlashScale, .32, vfx.isLow);
}

/** Short-lived turret signature. Ability pylons are owned by the snapshot. */
export function drawTeslaPylon(vfx: VfxEngine, x: number, z: number, radius = 3.2, life = .24, spark = true): void {
  vfx.meshes.spawn({
    kind: 'tesla_coil', palette: 'arc', x, y: 0, z,
    scale0: [.82, .42, .82], scale1: [1.08, 1.42, 1.08],
    midRgb: COIL_MID, coreRgb: COIL_EDGE, emissive: .25,
    life, dissolveStart: .82, overshoot: 1.04,
  });
  if (spark) drawArcBurst(vfx, x, z, Math.min(1.25, radius * .54), undefined, .04, 1.40);
}

/** Ball Lightning has a floating indigo core and offset currents. The two
 * forms use opposite rotation and a different polarity on the outer strand. */
export function upsertArcOrb(vfx: VfxEngine, key: string, x: number, z: number, radius = 1.0, form?: 'a' | 'b', phase = 0): void {
  const inverted = form === 'b';
  const size = Math.min(1.12, Math.max(.58, radius * .45));
  const height = .88 + Math.sin(phase * 2.35) * .105;
  const angle = phase * (inverted ? -1.86 : 1.54);
  vfx.upsertPersistentMesh(`${key}:orb`, {
    kind: 'ion_orb', palette: 'arc', follow: true, x, y: height, z,
    scale: size, rotY: angle, rotX: Math.sin(phase * 1.1) * .36,
    midRgb: ARC.shadow, coreRgb: inverted ? ARC.accent : ARC.mid, hdr: 1.12, emissive: .64,
    fadeInSec: .14, fadeOutSec: .22,
  });
  corona(vfx, `${key}:outer`, x, height - size * .32, z, size * .86, size * .5, angle, 4.15, .12, inverted, 9);
  if (!vfx.isLow) {
    corona(vfx, `${key}:inner`, x, height + size * .34, z, size * .69, -size * .72, -angle, -2.96, .08, !inverted);
  }
}

export function drawArcOrb(vfx: VfxEngine, x: number, z: number, radius = 1.0, liveSite = false, form?: 'a' | 'b', phase = 0): void {
  const size = Math.min(1.12, Math.max(.58, radius * .45));
  if (!liveSite) vfx.meshes.spawn({
    kind: 'ion_orb', palette: 'arc', x, y: .85 + Math.sin(phase * 2.2) * .06, z,
    scale0: size * .63, scale1: size, spinY: form === 'b' ? -2.4 : 1.8, spinX: .8,
    life: .34, dissolveStart: .58, hdr: 1.12, emissive: .68,
    midRgb: ARC.shadow, coreRgb: form === 'b' ? ARC.accent : ARC.mid,
  });
  if (!liveSite) drawArcBurst(vfx, x, z, radius * 1.05, undefined, .065);
  vfx.ribbons.arcSlash(x, .85, z, size * .84, phase, 4.05, 'arc', .095, .32, 9, 1.08);
}

export function drawArcWire(vfx: VfxEngine, x0: number, z0: number, x1: number, z1: number, seed = 1, delay = 0): void {
  drawArcBolt(vfx, x0, .72, z0, x1, .72, z1, seed, delay, .19);
  drawArcBurst(vfx, x1, z1, .82, undefined, delay + .035);
}

export function drawArcPulseHit(
  vfx: VfxEngine, x: number, z: number, tx: number, tz: number, seed: number, meta?: BoonVisualMeta,
): void {
  switch (meta?.id) {
    case 'mirror-self':
      drawArcEcho(vfx, x, z, tx, tz, seed, meta.stacks === 1);
      return;
    case 'ghost-gun': {
      const dx = tx - x, dz = tz - z, len = Math.hypot(dx, dz) || 1;
      const muzzle = Math.min(.77, len * .52) / len;
      const sx = x + dx * muzzle, sz = z + dz * muzzle;
      drawArcBolt(vfx, sx, .77, sz, tx, .94, tz, seed, 0, .14, ARC.accent);
      drawArcBurst(vfx, sx, sz, .75);
      drawArcBurst(vfx, tx, tz, .84, undefined, .026, .94);
      return;
    }
    case 'hive-mind':
    case 'hive-mind-recruit': {
      // The recruited contact carries the stronger cyan leader. Existing
      // neighbours only need a quick current across the standing network.
      const recruit = meta.id === 'hive-mind-recruit';
      drawArcBolt(vfx, x, .87, z, tx, .87, tz, seed, 0, recruit ? .197 : .112,
        recruit ? ARC.accent : undefined, recruit ? 'recruit' : 'relay');
      drawArcBurst(vfx, tx, tz, recruit ? 1.22 : .72, undefined, .025, .86);
      return;
    }
    case 'weapon-fork':
      drawArcBolt(vfx, x, .84, z, tx, .86, tz, seed, 0, .21, ARC.accent);
      drawArcBurst(vfx, tx, tz, .93, undefined, .03);
      return;
    default:
      drawArcWire(vfx, x, z, tx, tz, seed, meta?.id === 'thunderhead' ? Math.min(.18, (meta.stacks ?? 0) * .032) : 0);
  }
}

// A blade opens from its root and spreads radially along a curling path.
// Its width and altitude swell in the middle, unlike a uniform floor ring.
function arcBlade(
  vfx: VfxEngine, x: number, z: number, y: number, radius: number, angle: number,
  sweep: number, width: number, delay: number, cyan: boolean,
): void {
  const flourish = vfx.ribbons.hasDetailBudget;
  const n = vfx.isLow || vfx.isReducedMotion ? (flourish ? 10 : 6) : 14;
  const split = Math.ceil(n * .4);
  let ax = x + Math.cos(angle) * radius * .22, az = z + Math.sin(angle) * radius * .22;
  let ay = y, last = .018;
  for (let i = 1; i <= n; i++) {
    const t = i / n, a = angle + sweep * t;
    const env = Math.sin(t * Math.PI);
    const dist = radius * (.22 + .78 * t + env * .115);
    const bx = x + Math.cos(a) * dist, bz = z + Math.sin(a) * dist;
    const by = y + env * .4 + (t - t * t) * Math.sin(a * 2.6);
    const pressure = .74 + .19 * Math.cos(t * 14.4 + angle) + .11 * Math.sin(t * 29.8);
    const next = width * env * (.38 + t) * pressure;
    vfx.ribbons.segment({
      palette: 'arc', x0: ax, y0: ay, z0: az, x1: bx, y1: by, z1: bz,
      w0: last, w1: next, u0: (i - 1) / n, u1: t, capStart: i === 1, capEnd: i === n,
      midRgb: ARC.shadow, coreRgb: cyan ? ARC.accent : ARC.core,
      life: .42, delay, headDurationFrac: .28, tailStartFrac: .32, hdr: 1.10, inkWidth: .045,
    });
    // A cold splinter separates from the drawing edge, runs alongside
    // the blade and folds back into the tip. No second cast or hit.
    if (flourish && i > split) {
      const prev = (i - 1) / n;
      const d0 = Math.sin(Math.PI * (i - 1 - split) / (n - split)) * width * .83;
      const d1 = Math.sin(Math.PI * (i - split) / (n - split)) * width * .83;
      const b = angle + sweep * prev;
      vfx.ribbons.segment({
        palette: 'arc', x0: ax + Math.cos(b) * d0, y0: ay + d0, z0: az + Math.sin(b) * d0,
        x1: bx + Math.cos(a) * d1, y1: by + d1, z1: bz + Math.sin(a) * d1,
        w0: d0 * .27, w1: d1 * .27, u0: prev, u1: t,
        midRgb: ARC.mid, coreRgb: ARC.accent, inkWidth: .044, hdr: .78,
        life: .42, delay, headDurationFrac: .28, tailStartFrac: .32,
      });
    }
    ax = bx; ay = by; az = bz; last = next;
  }
}

/** Ground discharge that branches out from a charged object. */
export function drawArcPulse(vfx: VfxEngine, x: number, z: number, radius = 2.0, seed = 1, form?: 'a' | 'b'): void {
  const sparse = vfx.isLow || vfx.isReducedMotion;
  drawArcBurst(vfx, x, z, Math.max(1.2, radius * .49));
  if (form === 'b') {
    // Dash Relay kicks bodies away, with the largest sweep on the deck.
    arcBlade(vfx, x, z, .10, radius * .92, seed, -1.60, .25, .038, false);
    if (!sparse) arcBlade(vfx, x, z, .12, radius * .84, seed + Math.PI, -2.05, .14, .061, true);
  } else if (form === 'a') {
    // Shot Relay first pinches in toward the orb, then jumps to its victim.
    vfx.ribbons.arcSlash(x, .92, z, .88, seed, 4.2, 'arc', .11, .26, sparse ? 5 : 9);
  }
  const count = sparse ? 3 : form === 'b' ? 4 : 5;
  for (let i = 0; i < count; i++) {
    const a = seed + TAU * (i + hash1(seed + i) * .6) / count;
    const reach = radius * (.57 + hash1(seed - i) * .36);
    drawArcBolt(vfx, x, .65, z, x + Math.cos(a) * reach, .09, z + Math.sin(a) * reach, seed + i, i * .012, .12);
  }
}

/** Thunderhead's crooked descending leader grounds into an expanding
 * fracture. The current recoils along the same path before the char fades. */
export function drawArcThunder(vfx: VfxEngine, x: number, z: number, radius = 2.6, seed = 1): void {
  const drift = (hash1(seed) - .5) * 1.55;
  drawArcBolt(vfx, x + drift, 6.4, z - .24, x, .12, z, seed, 0, .32);
  drawArcBurst(vfx, x, z, radius * .78, undefined, .045, .43);
  if (!vfx.isLow) arcBlade(vfx, x, z, .08, radius * .94, seed, 2.47, .24, .061, true);
  vfx.stamps.spawn({
    kind: StampKind.ScorchCrack, palette: 'arc', x, y: DECK_Y_DECAL, z,
    scale0: radius * .51, scale1: radius * 1.82, life: .74, delay: .028,
    orient: StampOrient.Deck, erodeStart: .48, inkWidth: .028, hdr: .96,
  });
  emitCastPulse(x, z, radius * 2.4, ARC.lightHex, .42 * vfx.currentFlashScale, .28, vfx.isLow);
}

/** A straight violet cutting edge with ionized hairs peeling off the rail. */
export function drawArcRail(vfx: VfxEngine, x0: number, z0: number, x1: number, z1: number, width = .55): void {
  const size = Math.max(.38, width);
  const dx = x1 - x0, dz = z1 - z0, length = Math.hypot(dx, dz) || 1;
  vfx.ribbons.kineticLance(x0, .82, z0, x1, .82, z1, 'arc', size, .26);
  if (!vfx.isLow) {
    for (let i = 0; i < 3; i++) {
      const t = .16 + .28 * i, side = i === 1 ? -1 : 1;
      const offset = side * size * (.56 + .25 * i);
      const tx = x0 + dx * t, tz = z0 + dz * t;
      vfx.ribbons.bezierWhip(tx, .82, tz,
        tx + dx * .12 - dz / length * offset, .98, tz + dz * .12 + dx / length * offset,
        tx + dx * .22, .82, tz + dz * .22, 'arc', .092, .021, .24, 6, 1.12, RibbonOrient.CameraFacing, t * .068);
    }
  }
  drawArcBurst(vfx, x1, z1, size * 1.5, undefined, .045);
}

export function upsertArcCircuitAnchor(vfx: VfxEngine, key: string, x: number, z: number, radius = 2.2, phase = 0): void {
  // This is a mark on a living enemy, never a deployable on its head.
  const extent = Math.min(.84, radius * .44);
  corona(vfx, `${key}:field`, x, .52, z, extent, .48, phase * 2.35, 3.8, .108, true);
  if (!vfx.isLow) corona(vfx, `${key}:counter`, x, 1.08, z, extent * .86, -.34, -phase * 1.7, -2.63, .065, false);
}

export function drawArcCircuitAnchor(vfx: VfxEngine, x: number, z: number, radius = 2.2, phase = 0): void {
  vfx.ribbons.arcSlash(x, .92, z, Math.min(.86, radius * .5), phase, 3.87, 'arc', .11, .33, vfx.isLow ? 4 : 9);
  drawArcBurst(vfx, x, z, .76);
}

export function upsertArcRodAnchor(vfx: VfxEngine, key: string, x: number, z: number, phase = 0): void {
  corona(vfx, key, x, .90, z, .58, .42, phase * 1.8, 3.78, .096, false, 6);
}

/** A primed Thunderhead climbs off the pauldrons. The lower, cool strand
 * travels by the boots and belongs to Shock Carrier. */
export function upsertArcCharge(vfx: VfxEngine, x: number, z: number, thunder: boolean): void {
  const phase = vfx.motionTime;
  if (thunder) {
    corona(vfx, 'boon-thunderhead', x, .84, z, .68, .68, phase * 2.4, 3.78, .115, false, 8);
  } else {
    corona(vfx, 'boon-shock-carrier', x, .16, z, .83, .21, -phase * 2.1, -3.27, .104, true, 7);
  }
}

export function drawArcEcho(vfx: VfxEngine, x: number, z: number, endX: number, endZ: number, seed = 1, boosted = false): void {
  if (x === endX && z === endZ) {
    // The summon has no victim. Draw its opening splice at the actual site.
    drawArcBolt(vfx, x, .08, z, x, 1.68, z, seed, 0, .115);
    vfx.ribbons.arcSlash(x, .31, z, .67, seed, 4.6, 'arc', .13, .36, vfx.isLow ? 5 : 10);
    return;
  }
  // An ability may echo into a whole pack at once. Stagger the fork
  // tips slightly and keep the pale ghost's discharge cooler than the suit.
  const delay = (seed % 4) * .009;
  drawArcBolt(vfx, x, 1.03, z, endX, .87, endZ, seed, delay, boosted ? .197 : .137, ARC.accent);
  vfx.particles.spawn({
    kind: ParticleKind.StarGlint, palette: 'arc', x: endX, y: .82, z: endZ, vx: 0, vy: .2, vz: 0,
    size: boosted ? .57 : .43, life: .28, delay: delay + .024, midRgb: ARC.accent, hdr: 1.14,
  });
}

export function upsertArcHalo(vfx: VfxEngine, key: string, x: number, z: number, radius = 1.6, phase = 0): void {
  corona(vfx, `${key}:a`, x, .71, z, radius, .36, phase * 1.9, Math.PI * .92, .16, false, 10);
  if (!vfx.isLow) corona(vfx, `${key}:b`, x, 1.1, z, radius, -.38, phase * 1.9 + Math.PI, Math.PI * .69, .1, true);
}

export function drawArcHalo(vfx: VfxEngine, x: number, z: number, radius = 1.6, phase = 0, second = false): void {
  // Halo emits two back-to-back pulses. The second cuts against the first.
  const angle = phase * 1.9 + (second ? Math.PI : 0), direction = second ? -1 : 1;
  arcBlade(vfx, x, z, .29, radius, angle, 2.88 * direction, .255, 0, second);
  if (!vfx.isLow && !vfx.isReducedMotion) {
    arcBlade(vfx, x, z, .73, radius * .89, angle + Math.PI, 2.16 * direction, .16, .032, !second);
  }
  vfx.ribbons.arcSlash(x, .36, z, radius, angle + 1.47 * direction, direction * 1.68, 'arc',
    .105, .29, vfx.isLow ? 5 : 9, 1.08, RibbonOrient.DeckAligned, .06);
}
