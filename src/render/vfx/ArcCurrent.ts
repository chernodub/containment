import type { VfxEngine } from './core/VfxEngine';
import { StampKind } from './core/VfxStampPool';
import { ParticleKind } from './core/VfxParticlePool';
import { RibbonProfile } from './core/VfxRibbonPool';
import { hash1 } from './core/VfxMotion';
import { VFX_PALETTE } from './core/VfxPalette';

const VIOLET = [0.22, 0.025, .86] as const;
const INDIGO = [.104, .015, .42] as const;
const PLUM = [.28, .10, .72] as const;
const LILAC = [0.66, 0.39, 1] as const;
const ICE = VFX_PALETTE.arc.accent;
const INK = VFX_PALETTE.arc.shadow;

/** A streamer leaves the channel at u, curls over an elbow and runs out
 * of charge. Sharing the parent's travel coordinates keeps both tips
 * attached as the leader advances and the tail burns back. Three spans
 * for a single stroke, six when the elbow sheds a second, finer branch. */
export function drawStreamer(
  vfx: VfxEngine, x: number, y: number, z: number, dx: number, dy: number, dz: number,
  seed: number, width: number, u: number, life: number, delay: number, split: boolean,
  headDurationFrac: number, tailStartFrac: number,
): void {
  const side = hash1(seed + 8.7) < .5 ? -1 : 1;
  const spread = side * (.12 + .14 * hash1(seed + 2.8));
  const travel = Math.min(1 - u, .19 + .18 * hash1(seed + 4.3));
  const n = split ? 4 : 3;
  let ax = x, ay = y, az = z, prev = u, w = width;
  for (let i = 1; i <= n; i++) {
    const t = i === n ? 1 : (i + (hash1(seed + i * 7.3) - .5) * .68) / n;
    const bend = i === n ? 0 : spread * (.24 + .86 * hash1(seed + i * 1.7)) * (i === 2 ? -.34 : 1);
    const bx = x + dx * t - dz * bend, bz = z + dz * t + dx * bend;
    const by = y + dy * t + .17 * bend;
    const next = width * (1 - .9 * t), end = u + t * travel;
    vfx.ribbons.segment({
      palette: 'arc', x0: ax, y0: ay, z0: az, x1: bx, y1: by, z1: bz,
      w0: w, w1: next, u0: prev, u1: end, capStart: false, capEnd: i === n,
      midRgb: side > 0 ? LILAC : VIOLET, inkWidth: .068, hdr: 1.03,
      life, delay, headDurationFrac, tailStartFrac,
    });
    if (split && i === 2) {
      const cx = bx + dx * .14 + dz * spread, cz = bz + dz * .14 - dx * spread;
      const cy = by + dy * .2 + .046;
      vfx.ribbons.segment({
        palette: 'arc', x0: bx, y0: by, z0: bz, x1: cx, y1: cy, z1: cz,
        w0: w * .51, w1: w * .31, u0: end, u1: end + .14 * travel,
        midRgb: ICE, coreRgb: LILAC, inkWidth: .035, hdr: .94, life, delay, headDurationFrac, tailStartFrac,
      });
      vfx.ribbons.segment({
        palette: 'arc', x0: cx, y0: cy, z0: cz,
        x1: cx + dx * .23 + dz * spread * .3, y1: cy + dy * .21, z1: cz + dz * .23 - dx * spread * .3,
        w0: w * .31, w1: .004, u0: end + .14 * travel, u1: end + .36 * travel, capEnd: true,
        midRgb: ICE, coreRgb: LILAC, inkWidth: .035, hdr: .94, life, delay, headDurationFrac, tailStartFrac,
      });
    }
    ax = bx; ay = by; az = bz; prev = end; w = next;
  }
}

/** One electrical leader, with finer branches growing from its actual bends.
 * Each span shares the leader's travel coordinates. The return stroke clings
 * to the same bends instead of instantly redrawing a new random bolt. */
export function drawArcBolt(
  vfx: VfxEngine,
  x0: number, y0: number, z0: number,
  x1: number, y1: number, z1: number,
  seed = 1, delay = 0, width = .18, tint: readonly [number, number, number] = VIOLET,
  pulse?: 'relay' | 'recruit' | 'cast',
): void {
  const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
  const length = Math.hypot(dx, dy, dz);
  if (length < .045) return;
  const ground = Math.hypot(dx, dz);
  // A falling strike already has a strong vertical silhouette. Break it
  // crosswise. Deflecting it along the deck normal instead can project
  // several bends onto a single long, square step.
  const falling = dy < -.86 * length && length > 2.5;
  const px = falling || ground < .15 ? 1 : -dz / ground;
  const pz = falling || ground < .15 ? 0 : dx / ground;
  const sparse = vfx.isLow || vfx.isReducedMotion;
  const fine = sparse && length > 2.5 && width >= .115 && vfx.ribbons.hasDetailBudget;
  const maxSteps = !sparse ? 17 : !fine ? 8 : falling ? 14 : 11;
  const density = !sparse ? 2.45 : fine ? 2.12 : 1.4;
  const steps = Math.max(4, Math.min(maxSteps, Math.ceil(length * density)));
  const sway = Math.min(.60, length * .115) * (vfx.isReducedMotion ? .42 : 1);
  const life = .235 + Math.min(.11, length * .012);
  const cast = pulse === 'cast';
  const start = Math.min(width, .085 + .043 * length) * (falling ? .65 : cast ? .78 : sparse ? .82 : .91);
  const fork = Math.floor((.26 + .18 * hash1(seed)) * steps);
  const relay = pulse === 'relay', recruit = pulse === 'recruit';
  const discharge = (relay || recruit) && !sparse;
  const returning = !sparse && length > 2.6 && width >= .18;
  // Spend up to nine of the old parallel return spans on forked hairs.
  // Only the last few bends at the contact carry the luminous backstroke.
  const branched = cast && returning;
  const split = branched || (falling && !sparse);
  const returnStart = branched ? (steps < 12 ? steps : 9) : 0;
  const early = branched && steps >= 9 ? Math.floor(.17 * steps) : -1;
  // Several Hive Mind pairs can conduct on the same tick. Leave space
  // between the outbound charge and the fainter one peeling off the
  // recipient, so six simultaneous arcs never form a solid wireframe.
  const travel = relay || recruit ? hash1(seed + 5.3) : 0;
  const head = relay ? .44 + .24 * travel : recruit ? .23 : .13;
  const tail = relay ? .142 : recruit ? .22 : .50;
  const bow = relay || recruit ? (hash1(seed - 1.17) - .5) * 2.45 : 0;
  let ax = x0, ay = y0, az = z0, last = start, u = 0, previous = 0;
  for (let i = 1; i <= steps; i++) {
    // Unequal spatial divisions keep long thrusts between the short elbows.
    const noise = hash1(seed + 13.42 * i);
    const t = i === steps ? 1 : (i + (hash1(seed + i * 31) - .5) * (pulse ? .91 : .67)) / steps;
    const env = Math.sin(t * Math.PI) * sway;
    const deflect = (bow + Math.sin(t * 11 + seed) * .52 + (noise - .5) * 1.22) * env;
    const bx = x0 + dx * t + px * deflect;
    const by = y0 + dy * t + (falling ? 0 : env * (.38 + .29 * Math.sin(seed + i * 2.46)));
    const bz = z0 + dz * t + pz * deflect;
    const weight = pulse || falling ? .27 + 1.15 * hash1(seed * 2.71 + i * 1.41) : .31 + 1.13 * noise;
    const next = start * weight * (1 - .4 * t);
    vfx.ribbons.segment({
      palette: 'arc', profile: RibbonProfile.Current, x0: ax, y0: ay, z0: az, x1: bx, y1: by, z1: bz,
      w0: last, w1: next, u0: u, u1: t, capStart: i === 1, capEnd: i === steps,
      midRgb: tint, inkRgb: pulse ? INDIGO : INK, inkWidth: cast ? .16 : pulse ? .26 : .12, coreRgb: relay ? LILAC : undefined,
      life, delay, hdr: relay ? .95 : 1.16, headDurationFrac: head, tailStartFrac: tail,
    });
    if (discharge) {
      // Relay discharges leave the hit in reverse. The brighter recruit
      // accent rides forward on the newly opened channel.
      vfx.ribbons.segment({
        palette: 'arc', x0: relay ? bx : ax, y0: relay ? by : ay, z0: relay ? bz : az,
        x1: relay ? ax : bx, y1: relay ? ay : by, z1: relay ? az : bz,
        w0: relay ? next * .58 : .51 * last + .44 * start, w1: relay ? last * .58 : .51 * next + .44 * start,
        u0: relay ? 1 - t : u, u1: relay ? 1 - u : t,
        capStart: relay ? i === steps : i === 1, capEnd: relay ? i === 1 : i === steps,
        midRgb: ICE, inkWidth: .04, life: life * .84, delay: delay + .019, hdr: 1.14,
        headDurationFrac: .64 + .29 * travel, tailStartFrac: .12,
      });
    }
    const elbow = i === fork || i === steps - 3 && i > fork + 2;
    // Keep one thin fork even without the bright return stroke. A falling
    // strike can fork again on approach to the deck, on the same clock.
    const thinFork = fine && (falling ? elbow : i === fork);
    if (thinFork || (!sparse && length > 1.25 && (elbow || i === early))) {
      const side = deflect < 0 ? -1 : 1;
      const extent = Math.min(1.48, length * .31) * (.63 + .57 * hash1(seed + 1.92 * i));
      const reach = falling
        ? Math.min((1 - t) * .94, extent * (.77 + .58 * noise) / length)
        : extent * (.38 + .47 * noise) / length;
      const spread = side * extent * (.45 + .48 * hash1(seed + i * 2.14));
      const lift = falling ? 0 : extent * .18;
      const breadth = start * (fine || relay ? .58 : elbow ? .42 : .29);
      drawStreamer(vfx, bx, by, bz, dx * reach + px * spread, dy * reach + lift, dz * reach + pz * spread,
        seed + i * 2.7, breadth, t, life, delay, split && elbow, head, tail);
      if (!sparse && !cast && !relay && !falling) vfx.particles.spawn({
        kind: ParticleKind.Spark, palette: 'arc', x: bx, y: by, z: bz,
        vx: px * side * 2.3, vy: .68, vz: pz * side * 2.3,
        size: .095, stretch: 2.8, midRgb: ICE, life: .26, delay: delay + t * .05,
      });
    }
    if (returning && i > returnStart) {
      // Rejoin the channel at different bends instead of tracing a
      // parallel copy of every kink along the outbound stroke.
      const spread = env * (.14 + .42 * Math.sin(seed + t * 9.7) + .36 * hash1(seed - i * 1.2));
      const s = steps - returnStart;
      vfx.ribbons.segment({
        palette: 'arc', profile: RibbonProfile.Current,
        x0: bx - px * spread, y0: by + spread * .32, z0: bz - pz * spread,
        x1: ax - px * previous, y1: ay + previous * .32, z1: az - pz * previous,
        w0: next * .34, w1: last * .34, u0: cast ? (steps - i) / s : 1 - t, u1: cast ? (steps - i + 1) / s : 1 - u,
        capStart: i === steps, capEnd: i === returnStart + 1, midRgb: tint === ICE ? VIOLET : ICE,
        coreRgb: pulse ? LILAC : undefined, inkWidth: .03,
        life: life * .86, delay: delay + .045, headDurationFrac: .38, tailStartFrac: .36,
      });
      previous = spread;
    }
    ax = bx; ay = by; az = bz; last = next; u = t;
  }
}

/** Authoritative tether endpoints stay pinned. Only the intervening plasma
 * moves. Keep a fixed number of joints as the link stretches so keys survive
 * motion and the pulse can travel continuously from source to recipient. */
export function upsertArcWire(
  vfx: VfxEngine, key: string, x0: number, z0: number, x1: number, z1: number,
  y0 = .72, y1 = .72, width = .14, seed = .43,
): void {
  const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
  const length = Math.hypot(dx, dz);
  if (length < .04) return;
  const px = -dz / length, pz = dx / length;
  const light = width <= .1;
  const range = Math.min(light ? .18 : .40, length * .079) * (vfx.isReducedMotion ? .45 : 1);
  // All eight possible Hive Mind connections share the pool with live weapons.
  const steps = vfx.isLow ? (light ? 4 : 7) : (light ? 8 : 13);
  const elaborate = !light && !vfx.isLow && !vfx.isReducedMotion;
  const phase = vfx.motionTime;
  const pulse = phase * 1.63 + hash1(seed);
  const head = pulse - Math.floor(pulse);
  const fork = 3 + Math.floor(hash1(seed * 3.71) * 3);
  const spur = 7 + Math.floor(hash1(seed * 2.51) * 3);
  let ax = x0, ay = y0, az = z0, last = width * .72, u = 0;
  let previousCharge = 0, split = 0;
  for (let i = 1; i <= steps; i++) {
    // Uneven intervals give the channel long runs and sharp, short notches.
    // The positions of the bends are seeded once per link, never per frame.
    const spacing = hash1(seed * 3.2 + i * 5.76);
    const t = i === steps ? 1 : (i + .87 * (spacing - .5)) / steps;
    const envelope = Math.sin(Math.PI * t) * range;
    const elbow = Math.sin(i * 2.21 + phase * 7.9 + seed) * .70 + Math.cos(i * 1.23 - phase * 4.7) * .39;
    const offset = envelope * (elbow + .77 * (hash1(seed + 13.42 * i) - .5));
    const bx = x0 + dx * t + px * offset;
    const by = y0 + dy * t + envelope * (.33 + .40 * Math.sin(t * 10.1 + seed - phase * 4.6));
    const bz = z0 + dz * t + pz * offset;
    // The leading edge is steep. A longer fading wake leaves just one
    // short section incandescent at a time as the charge passes each joint.
    const delta = head - t - Math.round(head - t);
    const d = Math.min(1, Math.abs(delta) / (delta > 0 ? .19 : .091));
    const charge = 1 - d * d * (3 - 2 * d);
    const heat = .5 * (charge + previousCharge);
    const weight = .33 + .68 * hash1(i * 4.35 + seed) + .21 * elbow;
    const next = width * (weight + (light ? .42 : .94) * charge);
    if (elaborate) {
      // Let the violet fringe peel away from the luminous channel at
      // bends. A full-width underlay would darken the joins of the core.
      const offset = envelope * (.57 + .41 * Math.sin(phase * 5.2 - t * 9.4 + seed) + elbow * .49);
      vfx.upsertPersistentRibbon(`${key}:fringe:${i}`, {
        palette: 'arc', follow: true,
        x0: ax - px * split, y0: ay + split * .48, z0: az - pz * split,
        x1: bx - px * offset, y1: by + offset * .48, z1: bz - pz * offset,
        w0: last * .39, w1: next * .39, u0: u, u1: t, capStart: i === 1, capEnd: i === steps,
        midRgb: INDIGO, inkRgb: INK, coreRgb: LILAC, inkWidth: .12, hdr: .69 + heat * .35,
        fadeInSec: .12, fadeOutSec: .10,
      });
      split = offset;
    }
    vfx.upsertPersistentRibbon(`${key}:lead:${i}`, {
      palette: 'arc', profile: RibbonProfile.Current, follow: true, x0: ax, y0: ay, z0: az, x1: bx, y1: by, z1: bz,
      w0: last, w1: next, u0: u, u1: t, capStart: i === 1, capEnd: i === steps,
      midRgb: light ? PLUM : VIOLET, inkRgb: INDIGO, inkWidth: .19, coreRgb: light ? LILAC : undefined,
      hdr: light ? .51 + .25 * heat : .69 + .72 * heat, fadeInSec: .085, fadeOutSec: .13,
    });
    if (elaborate && head >= u && head < t) {
      const along = (head - u) / (t - u);
      vfx.upsertPersistentStamp(`${key}:spark`, {
        palette: 'arc', follow: true, kind: StampKind.ImpactStar,
        x: ax + along * (bx - ax), y: ay + along * (by - ay), z: az + along * (bz - az),
        rotation: phase * 1.53 + seed, scale: .71 * Math.sin(head * Math.PI) ** 3 * Math.min(1, length * .42),
        midRgb: ICE, hdr: 1.13, inkWidth: .008, fadeInSec: .08, fadeOutSec: .09,
      });
    }
    if (elaborate && (i === fork || i === spur)) {
      const side = i === fork ? -1 : 1;
      const reach = side * envelope * (i === fork ? 1.15 : .86)
        * (1.45 + .62 * Math.sin(phase * 5.1 - seed + i) + .73 * charge);
      const cx = bx + px * reach, cz = bz + pz * reach;
      const cy = by + envelope * (.61 + elbow * .37);
      const tip = Math.min(.13, 1.16 / length) * (i === fork ? 1 : .52);
      const root = width * (.43 + .46 * charge);
      vfx.upsertPersistentRibbon(`${key}:barb:${i}`, {
        palette: 'arc', follow: true, x0: bx, y0: by, z0: bz, x1: cx, y1: cy, z1: cz,
        w0: root, w1: root * .57, u0: .15, u1: .58, capStart: false, capEnd: false,
        midRgb: VIOLET, inkWidth: .04, hdr: .81 + .29 * charge, fadeInSec: .14, fadeOutSec: .11,
      });
      vfx.upsertPersistentRibbon(`${key}:barb-tip:${i}`, {
        palette: 'arc', follow: true, x0: cx, y0: cy, z0: cz,
        x1: cx + dx * tip + px * reach * .28, y1: cy + .1 * elbow, z1: cz + dz * tip + pz * reach * .28,
        w0: root * .57, w1: .006, u0: .58, u1: 1, capStart: false, midRgb: ICE, inkWidth: .03,
        hdr: .87 + .21 * charge, fadeInSec: .14, fadeOutSec: .11,
      });
    }
    ax = bx; ay = by; az = bz; last = next; u = t; previousCharge = charge;
  }
}

/** Local arc that winds around a charged body, changing elevation as it
 * travels. The two pointed ends are separate from sustained wire sockets. */
export function corona(
  vfx: VfxEngine, key: string, x: number, y: number, z: number,
  radius: number, lift: number, angle: number, sweep: number, width: number,
  cyan: boolean, segments = 8,
): void {
  const n = vfx.isLow ? Math.min(4, segments) : segments;
  let ax = x + Math.cos(angle) * radius, ay = y, az = z + Math.sin(angle) * radius;
  let last = width * .2;
  for (let i = 1; i <= n; i++) {
    const t = i / n, a = angle + sweep * t;
    const env = Math.sin(t * Math.PI);
    const elbow = Math.sin(i * 2.36 + vfx.motionTime * 6.85);
    const dist = radius * (1 + env * (.055 + elbow * .14));
    const bx = x + Math.cos(a) * dist, bz = z + Math.sin(a) * dist;
    const by = y + t * lift + radius * env * (.25 + elbow * .08);
    const next = width * (.16 + env * (.75 + elbow * .18));
    vfx.upsertPersistentRibbon(`${key}:${i}`, {
      palette: 'arc', follow: true, x0: ax, y0: ay, z0: az, x1: bx, y1: by, z1: bz,
      w0: last, w1: next, u0: (i - 1) / n, u1: t, capStart: i === 1, capEnd: i === n,
      midRgb: cyan ? ICE : VIOLET, inkRgb: INK, inkWidth: .07,
      hdr: 1.06, fadeInSec: .13, fadeOutSec: .18,
    });
    ax = bx; ay = by; az = bz; last = next;
  }
}
