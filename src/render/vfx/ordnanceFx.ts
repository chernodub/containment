import { hasClearExpeditionShot, type ExpeditionGeometry } from '../../game/world/expeditionGeometry';
import { UNIT } from '../abilities/types';
import type { VfxEngine } from './core/VfxEngine';
import { StampKind, StampOrient } from './core/VfxStampPool';
import { RibbonOrient } from './core/VfxRibbonPool';
import { ParticleKind } from './core/VfxParticlePool';
import { DECK_Y_BURST, DECK_Y_ZONE, hash1 } from './core/VfxMotion';
import type { EscalationProfile } from './BoonEscalation';
import { BEVEL, BRASS, drawFracture, drawShear, kickDust, STEEL, throwSwarf, tossPlate } from './kineticMotion';

let ordSeed = 53;
const SIDES = [-1, 1] as const;
const BALL_SEAM = [1.32, .62, .08] as const;

export function drawOrdnanceBurst(
  vfx: VfxEngine, x: number, z: number, radius = 1.8, angle = 0, esc?: EscalationProfile,
): void {
  // The footprint comes from the hit. Escalation adds fragments, never range.
  vfx.emitExplosion(x, .55, z, Math.max(1.1, radius), angle, 'breacher', {
    decal: true, chunks: true, distortion: true, flameLicks: esc && esc.step >= 2 ? 4 : 2,
  });
}

/** Inward acceleration into the grenade. Lane Pull only catches targets on
 * the thrower's side of the blast. Anchor and Wide Pull draw from all sides. */
export function drawOrdnanceGravityGrenade(
  vfx: VfxEngine, x: number, z: number, radius = 3.2, phase = 0,
  implode?: (x: number, z: number, r: number, s: number, d: number) => void,
  lane = false, room?: ExpeditionGeometry,
): void {
  const size = lane ? Math.min(3, radius * .4) : radius * .86;
  vfx.stamps.spawn({
    kind: StampKind.GravityVortex, palette: 'breacher', orient: StampOrient.Deck,
    coverRow: vfx.casterVisibility.burst(x, z, radius, vfx.elapsedTime),
    x, y: DECK_Y_BURST, z, scale0: size * 2.02, scale1: size * .31,
    rotation: -phase, spin: -.86, life: .45, erodeStart: .52, inkWidth: .046, hdr: 1.04,
  });
  const sparse = vfx.isLow || vfx.isReducedMotion;
  const pulls = sparse ? 3 : 6;
  const from = { x: x * UNIT, y: z * UNIT }, to = { x: 0, y: 0 };
  for (let i = 0; i < pulls; i++) {
    const s = hash1(ordSeed++), t = (i + .5) / pulls;
    const a = lane ? phase + Math.PI : phase + (t + s * .06) * Math.PI * 2;
    const fx = Math.cos(a), fz = Math.sin(a);
    const delay = .071 * hash1(ordSeed++);
    let dist = radius * (lane ? .29 + s * .61 : .56 + s * .32);
    let spread = lane ? (t * 2 - 1) * Math.min(3, radius * .38) : 0;
    // Hit rules stop at cover. At emission only, shorten or omit each
    // debris path so the grenade doesn't draw metal through a bulkhead.
    if (room) {
      for (let attempt = 0; attempt < 3; attempt++) {
        to.x = (x + fx * dist - fz * spread) * UNIT;
        to.y = (z + fz * dist + fx * spread) * UNIT;
        if (hasClearExpeditionShot(room, from, to)) break;
        dist = attempt === 2 ? 0 : dist * .54;
        spread *= .54;
      }
      if (dist < .73) continue;
    }
    const ox = x + fx * dist - fz * spread, oz = z + fz * dist + fx * spread;
    const curl = lane ? spread * .9 : -dist * (.51 + .19 * s);
    // Each sliver spans only the part of its path swept this instant.
    // Peel into the disc tangentially and lose the tail before the eye.
    const tangent = lane ? spread * .084 : -Math.min(size * .18, dist * .36);
    const drop = lane ? Math.min(size * .29, dist * .46) : .08;
    vfx.ribbons.bezierWhip(
      ox, .18 + s * .52, oz, x + fx * dist * .54 - fz * curl, .94 + .42 * s,
      z + fz * dist * .54 + fx * curl, x + fx * drop - fz * tangent, .29, z + fz * drop + fx * tangent,
      'breacher', .027, .084 + s * .057, .32 + .084 * s, sparse ? 4 : 7, .91,
      RibbonOrient.CameraFacing, delay, .78, .032,
    );
    // A lower, heavier pull on the same axis. Set the crossing time from
    // distance so a long lane never overshoots a short radial implosion.
    const life = .29 + .065 * s;
    const vx = (x - ox) / life, vz = (z - oz) / life;
    const chunk = .43 + s * .37;
    vfx.meshes.spawn({
      kind: 'rock_chunk', palette: 'breacher', x: ox, y: .18, z: oz,
      vx, vy: 3.14 + s, vz, gravity: 19, delay, life, dissolveStart: .68,
      scale0: [chunk, .45, chunk * .63], scale1: [chunk * .7, .31, chunk * .5],
      rotX: s * 2, rotY: a, spinX: s * 7.7 - 3.1, spinZ: 5.2, midRgb: STEEL, coreRgb: BRASS,
    });
    if (!sparse) vfx.stamps.spawn({
      kind: StampKind.SmokePuff, palette: 'smoke', x: ox, y: .23, z: oz,
      vx: vx * .81, vy: .42, vz: vz * .81, life, delay, rotation: a, spin: -1.7,
      scale0: 1.25, scale1: .44, erodeStart: .28, hdr: .77,
    });
    vfx.particles.spawn({
      kind: ParticleKind.Spark, palette: 'breacher',
      x: ox + fz * .19, y: .33, z: oz - fx * .19, vx, vy: 1.34, vz,
      gravity: 9, size: .092 + .042 * s, life, stretch: 3.14, delay,
    });
  }
  vfx.stamps.spawn({
    kind: StampKind.ImpactStar, palette: 'breacher', x, y: .4, z, rotation: phase,
    scale0: .26, scale1: Math.min(2.9, size * .88), delay: .22, life: .21, hdr: 1.04,
  });
  if (!vfx.isReducedMotion) implode?.(x, z, size * 1.13, .008 * vfx.currentFlashScale, .31);
}

type ChargeSite = 'mine' | 'charge-demo' | 'primer' | 'fuse' | 'fuse-short' | 'fuse-dash';

/** A pressure mine, a wall charge and a lit fuse share the trigger footprint.
 * A primer is carried by a moving enemy and has no physical deck assembly. */
export function upsertOrdnanceMine(
  vfx: VfxEngine, key: string, x: number, z: number, radius: number,
  armingMs: number, remainingMs: number, kind: ChargeSite, form?: 'a' | 'b', angle = 0,
): void {
  const time = vfx.motionTime;
  const fuse = kind === 'fuse' || kind === 'fuse-short' || kind === 'fuse-dash';
  const timer = kind === 'charge-demo' || kind === 'fuse-short' || kind === 'fuse';
  const pal = fuse ? 'pyro' : kind === 'primer' ? 'arc' : 'breacher';
  const charge = timer ? 1 - Math.min(1, remainingMs / Math.max(1, armingMs || 640))
    : kind === 'mine' ? 1 - Math.min(1, armingMs / 450) : 1;
  const wave = .5 + .5 * Math.sin(time * 4.7 + angle);
  const energy = (.38 + .62 * charge) * (.8 + .2 * wave);
  if (kind === 'primer') {
    // Surface arcing on the near flank. Leave the top of the silhouette
    // and the space above it clear for the health bar and hit numbers.
    vfx.upsertPersistentStamp(key + ':cap', {
      kind: StampKind.ElectricBurst, palette: pal, orient: StampOrient.Billboard, follow: true,
      x: x + .24, y: 1.02, z: z + .46, scale: .58 + .17 * wave, aspect: 1.57,
      rotation: .79 + .12 * wave, inkWidth: .013, hdr: .91 + .21 * wave,
      fadeInSec: .085, fadeOutSec: .15,
    });
    if (form !== 'b') return;
  } else {
    const wide = kind === 'charge-demo' ? 1.42 : 1.1;
    const lift = fuse ? .31 : .32 + .13 * charge;
    vfx.upsertPersistentMesh(key + ':base', {
      kind: 'tactical_beacon', palette: pal, x, y: 0, z, rotY: -angle,
      scale: [wide, lift, wide], midRgb: STEEL, coreRgb: BRASS, emissive: .16,
      hdr: .89 + .12 * energy, fadeInSec: .09, fadeOutSec: .11,
    });
    // Current spits off the detonator as it rises out of the casing.
    // The short fuse keeps its own taller, swaying flame.
    vfx.upsertPersistentStamp(key + ':cap', {
      kind: fuse ? StampKind.FlameLick : StampKind.ElectricBurst,
      palette: pal, x, y: fuse ? lift * 1.32 + .055 * wave : lift * 1.35, z,
      orient: StampOrient.Billboard, follow: true, aspect: fuse ? 1 : 1.32,
      scale: fuse ? .63 + .43 * energy : .28 + .36 * energy,
      rotation: fuse ? (wave - .5) * .44 : .22 + .086 * wave, hdr: .76 + .42 * energy,
      fadeInSec: .17, fadeOutSec: .1,
    });
    if (!vfx.isLow && !fuse) {
      // Contact sweeps along the bevel as the charge comes up to pressure.
      const a = angle + (timer ? charge * Math.PI * 1.2 : time * 1.26);
      const r = wide * .28;
      vfx.upsertPersistentRibbon(key + ':contact', {
        palette: pal, follow: true,
        x0: x + Math.cos(a - .82) * r, y0: .16, z0: z + Math.sin(a - .82) * r,
        x1: x + Math.cos(a) * r, y1: .26, z1: z + Math.sin(a) * r,
        w0: .026, w1: .092 + .042 * charge, hdr: .88 + .25 * energy,
        fadeInSec: .17, fadeOutSec: .10,
      });
    }
  }
  // The loose deposits end at .86 of the quad's half extent.
  vfx.upsertPersistentStamp(key + ':footprint', {
    kind: StampKind.TacticalZone, palette: pal, x, y: DECK_Y_ZONE, z,
    scale: radius * 2 / .86, orient: StampOrient.Deck, follow: true, inkWidth: 0,
    hdr: .51 + .36 * energy, fadeInSec: .14, fadeOutSec: .16,
  });
}

/** Shoulder armour moves with the player's actual heading, incl. reverse fire. */
export function upsertOrdnanceBullRush(
  vfx: VfxEngine, key: string, x: number, z: number, angle: number, form?: 'a' | 'b', inBurst = false,
): void {
  const fx = Math.cos(angle), fz = Math.sin(angle), wave = .5 + .5 * Math.sin(vfx.motionTime * 5);
  const scale = (inBurst ? 1.14 : form === 'b' ? .98 : .9) + wave * .07;
  vfx.upsertPersistentMesh(key + ':prow', {
    kind: 'shock_cone', palette: 'breacher', follow: true,
    x: x + fx * .92, y: .60, z: z + fz * .92, rotY: Math.atan2(fx, fz),
    scale: [scale, .66, .72], midRgb: BRASS, hdr: .97 + .11 * wave, emissive: .35,
    fadeInSec: .13, fadeOutSec: .13,
  });
  for (const side of SIDES) {
    const ox = -fz * side * scale, oz = fx * side * scale;
    const trail = .26 + wave * .29 + (inBurst ? .48 : 0);
    vfx.upsertPersistentRibbon(key + ':runner' + side, {
      palette: 'breacher', follow: true,
      x0: x + ox - fx * trail, y0: .23, z0: z + oz - fz * trail,
      x1: x + ox * .75 + fx * .96, y1: .53, z1: z + oz * .75 + fz * .96,
      w0: .024, w1: .13, midRgb: BRASS, hdr: 1 + .05 * wave, fadeInSec: .14, fadeOutSec: .13,
    });
  }
}

export function drawOrdnanceCrack(vfx: VfxEngine, x: number, z: number, radius = 2.2, angle = 0): void {
  const n = vfx.isLow ? 3 : 5;
  for (let i = 0; i < n; i++) {
    const s = hash1(ordSeed++), a = angle + (i + s * .48) * Math.PI * 2 / n;
    drawFracture(vfx, x, z, a, radius * (.65 + s * .34), radius * .47, .69, .03 * s);
    if (i % 2 === 0) tossPlate(vfx, x + Math.cos(a) * .42, z + Math.sin(a) * .42, a, .65, 3.6, .038);
  }
  throwSwarf(vfx, x, .27, z, angle, 10, 7.6, Math.PI * 2);
  kickDust(vfx, x, z, angle, 1.17);
}

export function drawOrdnanceFracture(
  vfx: VfxEngine, x0: number, z0: number, x1: number, z1: number, radius = 1.6,
): void {
  const dx = x1 - x0, dz = z1 - z0, length = Math.hypot(dx, dz), a = Math.atan2(dz, dx);
  if (length < .62) return drawOrdnanceCrack(vfx, x0, z0, radius, a);
  drawFracture(vfx, x0, z0, a, length, Math.max(1.2, radius), .76);
  const n = vfx.isLow ? 2 : 4;
  for (let i = 0; i < n; i++) {
    const t = (i + .72) / n, px = x0 + dx * t, pz = z0 + dz * t;
    const side = i % 2 ? -1 : 1;
    const out = a + side * (.64 + hash1(ordSeed++) * .58);
    throwSwarf(vfx, px, .19, pz, out, 4, 4.3, .92, .15 * t);
    tossPlate(vfx, px, pz, out, .58, 2.7, .14 * t);
  }
  kickDust(vfx, x1, z1, a, 1.27, .16);
}

export function drawOrdnanceDrive(
  vfx: VfxEngine, x0: number, z0: number, x1: number, z1: number, width = .75,
): void {
  const a = Math.atan2(z1 - z0, x1 - x0), length = Math.hypot(z1 - z0, x1 - x0);
  drawShear(vfx, x0, .7, z0, a, length, Math.min(2.4, width * 2.45), .27);
  throwSwarf(vfx, x1, .61, z1, a, 7, 8.6, 1.48, .036);
  vfx.stamps.spawn({
    kind: StampKind.ShockCrescent, palette: 'breacher', x: x1, y: .58, z: z1,
    scale0: .67, scale1: 1.91, aspect: .72, rotation: -a, life: .26,
    orient: StampOrient.Deck, hdr: 1.04, erodeStart: .29,
  });
}

/** Frost Vault stores a count, not a radius. The fan fills one socket at a
 * time over the marine's shoulders and empties on the actual reload salvo. */
export function upsertOrdnanceVault(vfx: VfxEngine, key: string, x: number, z: number, count: number): void {
  const t = vfx.motionTime;
  for (let i = 0; i < Math.min(8, count); i++) {
    const side = i % 2 ? -1 : 1, index = Math.floor(i / 2);
    const a = -Math.PI * .5 + side * (.24 + index * .36) + .09 * Math.sin(t * 1.9);
    const dx = Math.cos(a), dz = Math.sin(a);
    const wave = .5 + .5 * Math.sin(3.2 * t - index * .94 + .3 * side);
    const lift = 1.71 + wave * .14 - index * .17;
    const id = key + ':ice' + i;
    vfx.upsertPersistentMesh(id, {
      kind: 'ice_shard', palette: 'cryo', follow: true,
      x: x + dx * 1.10, y: lift, z: z + dz * 1.10,
      rotX: dz * .92, rotZ: -dx * .88, rotY: .6 * Math.sin(t * 1.7 + i),
      scale: [.93, .64 + .14 * wave, .94], hdr: .89 + .21 * wave, emissive: .48,
      fadeInSec: .16, fadeOutSec: .106,
    });
  }
}

export function drawOrdnanceVault(vfx: VfxEngine, x: number, z: number, radius = 2.6, phase = 0): void {
  for (const side of SIDES) {
    vfx.ribbons.bezierWhip(
      x + Math.cos(phase) * .46, .22, z, x + side * Math.min(1.64, radius), .67, z + .2,
      x + side * .76, 1.82, z - .48, 'cryo', .026, .147, .36, 5, 1.04,
    );
  }
}

/** Wrecking Ball: anchor each weight to its own simulation endpoint. The
 * angular trail is reconstructed behind that position; it never leads a hit. */
export function upsertOrdnanceOrbit(
  vfx: VfxEngine, key: string, x: number, z: number, ox: number, oz: number,
): void {
  const ang = Math.atan2(oz - z, ox - x), radius = Math.hypot(ox - x, oz - z);
  const phase = vfx.motionTime;
  vfx.upsertPersistentMesh(key + ':ball', {
    kind: 'ion_orb', palette: 'breacher', follow: true, x: ox, y: .74, z: oz,
    scale: 1.05, rotX: phase * 2.2, rotY: phase * 1.8, midRgb: STEEL,
    coreRgb: BALL_SEAM, hdr: .96, emissive: .25, fadeInSec: .08, fadeOutSec: .18,
  });
  // Armoured jaws sit on the rotating body. The jaws hold a slightly
  // bowed steel tether whose ferrules pick up the warm light of the weight.
  vfx.upsertPersistentMesh(key + ':jaw', {
    kind: 'bulwark_plate', palette: 'breacher', follow: true, x: ox, y: .21, z: oz,
    scale: [.31, .855, 4.2], rotY: phase * 1.8, midRgb: STEEL, coreRgb: BEVEL,
    hdr: 1.16, emissive: .18, fadeInSec: .088, fadeOutSec: .16,
  });
  const links = vfx.isLow ? 3 : 5;
  for (let i = 0; i < links; i++) {
    const t0 = i / links, t1 = (i + 1) / links, joint = i % 2 === 0;
    const y0 = .93 - .19 * t0 - .17 * Math.sin(Math.PI * t0);
    const y1 = .93 - .19 * t1 - .17 * Math.sin(Math.PI * t1);
    vfx.upsertPersistentRibbon(key + ':chain' + i, {
      palette: 'breacher', follow: true, u0: t0, u1: t1,
      capStart: !i, capEnd: i === links - 1,
      x0: x + (ox - x) * t0, y0, z0: z + (oz - z) * t0,
      x1: x + (ox - x) * t1, y1, z1: z + (oz - z) * t1,
      w0: joint ? .082 : .135, w1: joint ? .082 : .135,
      midRgb: STEEL, coreRgb: joint ? BEVEL : BRASS, inkWidth: .24, hdr: joint ? .77 : .93,
      fadeInSec: .079, fadeOutSec: .13,
    });
  }
  const segs = vfx.isLow ? 3 : 5, span = vfx.isReducedMotion ? .39 : .94;
  for (let i = 0; i < segs; i++) {
    const u = i / segs, v = (i + 1) / segs;
    const a0 = ang - span * (1 - u), a1 = ang - span * (1 - v);
    vfx.upsertPersistentRibbon(key + ':wake' + i, {
      palette: 'breacher', follow: true,
      x0: x + Math.cos(a0) * radius, y0: .32 + .38 * u, z0: z + Math.sin(a0) * radius,
      x1: x + Math.cos(a1) * radius, y1: .32 + .38 * v, z1: z + Math.sin(a1) * radius,
      w0: .018 + .38 * u * u, w1: .018 + .38 * v * v,
      orient: RibbonOrient.DeckAligned, u0: u, u1: v, capStart: !i, capEnd: i === segs - 1,
      inkWidth: .13, hdr: .72 + .33 * u, fadeInSec: .14, fadeOutSec: .16,
    });
  }
}

export function drawOrdnanceOrbit(vfx: VfxEngine, x: number, z: number, ox: number, oz: number): void {
  const a = Math.atan2(oz - z, ox - x);
  throwSwarf(vfx, ox, .64, oz, a + Math.PI * .5, 7, 6, .9);
  vfx.ribbons.arcSlash(x, .62, z, Math.hypot(ox - x, oz - z), a - .84, .84, 'breacher', .20, .22, 7, 1.04, RibbonOrient.DeckAligned);
}
