import type { AbilityEvent, DeployableSnapshot } from '../../../game/abilities/contract';
import type { ElementKit } from '../ElementKit';
import { UNIT } from '../types';
import type { VfxEngine } from '../../vfx/core/VfxEngine';
import { DECK_Y_BURST } from '../../vfx/core/VfxMotion';
import { StampKind, StampOrient } from '../../vfx/core/VfxStampPool';
import { BRASS, drawFracture, kickDust, STEEL, throwSwarf } from '../../vfx/kineticMotion';

const SIDES = [-1, 1] as const;
const INLAY = [1.32, .62, .095] as const;

/** Only the deployable owns geometry. Placement, reinforcement and plow
 * contact are different receipts and must never manufacture extra walls. */
export function bulwark(kit: ElementKit, event: AbilityEvent, x: number, z: number): void {
  const vfx = kit.vfx!;
  const a = event.angle ?? 0, fx = Math.cos(a), fz = Math.sin(a);
  if (event.transformation === 'siege-plow') {
    const id = event.targetIds?.[0];
    const hit = id === undefined ? undefined : kit.services?.statusActor?.(id);
    throwSwarf(vfx, hit?.root.position.x ?? x, .58, hit?.root.position.z ?? z, a, 8, 8, 1.52);
    return;
  }
  if (event.transformation === 'reinforced-bulwark') {
    const r = (event.radius ?? 110) / UNIT;
    vfx.stamps.spawn({
      kind: StampKind.ShockRing, palette: 'breacher', orient: StampOrient.Deck,
      x, y: DECK_Y_BURST, z, scale0: r * .34, scale1: r * 2.4, life: .32, erodeStart: .4,
    });
    throwSwarf(vfx, x, .66, z, a, 14, 8, 3.14);
    return;
  }
  if (event.phase === 'end') {
    kickDust(vfx, x, z, a, 1);
    return;
  }
  // The cast and impact origins are the marine. This tick is emitted once
  // at the actual fitted wall, even in a shortened placement.
  if (event.phase !== 'tick' || event.entityId === undefined) return;
  const length = (event.length ?? 220) / UNIT;
  const count = vfx.isLow ? 3 : 5;
  for (let i = 0; i < count; i++) {
    const t = (i + .5) / count - .5;
    const px = x - fz * t * length, pz = z + fx * t * length;
    const delay = Math.abs(t) * .19;
    kickDust(vfx, px, pz, a + Math.sign(t) * .6, 1.08, delay);
    throwSwarf(vfx, px, .12, pz, a, 5, 6, 1.16, delay);
    if (!vfx.isLow) {
      const out = a + t * .98;
      // Only the two shoulder anchors and the centre ram crack the deck.
      if (i % 2 === 0) drawFracture(vfx, px, pz, out, 1.11 + Math.abs(t) * 2.15, .97, .54, delay);
      vfx.ribbons.bezierWhip(
        px, .11, pz, px + fx * .78, .68, pz + fz * .78,
        px + Math.cos(out) * .35, 1.32 - .46 * Math.abs(t), pz + Math.sin(out) * .35,
        'breacher', .13, .021, .24, 4, .94, undefined, delay, .49, .26,
      );
    }
  }
  kit.services?.emitCastBounce?.(x, z, length * .82, 0xffc054, .31 * kit.flashIntensity, .27);
}

/** Split the exact fitted width between hydraulic shoulder posts and a
 * concertina of steel plates. A travelling amber contact runs along the cap. */
export function upsertBulwarkWall(vfx: VfxEngine, d: DeployableSnapshot): void {
  const x = d.x / UNIT, z = d.y / UNIT, length = d.length / UNIT;
  const fx = Math.cos(d.angle), fz = Math.sin(d.angle);
  const tx = -fz, tz = fx, yaw = Math.PI * .5 - d.angle;
  const key = 'breacher-wall:' + d.id;
  const clock = vfx.motionTime;
  const reinforced = !!d.reinforced;
  const health = d.health / Math.max(1, d.maxHealth);
  const charge = Math.min(1, d.remainingMs / 620) * (.5 + .5 * health);
  const postSpan = Math.min(.51, .16 * length);
  const span = Math.max(.25, length - 2 * postSpan);
  const segments = Math.max(1, Math.min(vfx.isLow ? 3 : 5, Math.round(span / 1.13)));
  const pitch = span / segments;
  const baseHeight = reinforced ? 1.17 : 1;
  for (const side of SIDES) {
    const post = (length - postSpan) * .5 * side;
    const px = x + tx * post, pz = z + tz * post;
    const glow = .5 + .5 * Math.sin(clock * 3.6 + side);
    vfx.upsertPersistentMesh(key + ':post' + side, {
      kind: 'bulwark_post', palette: 'breacher', follow: true, x: px, y: 0, z: pz,
      scale: [postSpan * 1.61, baseHeight * 1.08, .92], rotY: -d.angle,
      midRgb: BRASS, hdr: .88 + glow * charge * .18, fadeInSec: .085, fadeOutSec: .26,
    });
    // A passing knife-edge reflection at the actual top of each piston.
    vfx.upsertPersistentStamp(key + ':lens' + side, {
      kind: StampKind.ImpactStar, palette: 'breacher', follow: true, orient: StampOrient.Billboard,
      x: px, y: 1.46 * baseHeight, z: pz, scale: .23 + .20 * glow * charge,
      aspect: 1.87, rotation: .13 + .08 * glow, inkWidth: .012, hdr: .82 + .28 * charge,
      fadeInSec: .27, fadeOutSec: .13,
    });
    if (d.plow) {
      // Trail the two runners, never the player or a pre-move position.
      const trail = (.76 + .42 * glow) * (d.plowUpgraded ? 1.38 : 1);
      vfx.upsertPersistentRibbon(key + ':jet' + side, {
        palette: 'breacher', follow: true, x0: px - fx * trail, y0: .12, z0: pz - fz * trail,
        x1: px, y1: .38, z1: pz, w0: .035, w1: .24, hdr: 1 + .11 * glow,
        midRgb: BRASS, inkWidth: .08, fadeInSec: .16, fadeOutSec: .18,
      });
    }
  }

  for (let i = 0; i < segments; i++) {
    const t = (i + .5) / segments - .5;
    const px = x + tx * span * t, pz = z + tz * span * t;
    const crest = 1 - Math.abs(t) * 2;
    const height = baseHeight * (.8 + .46 * crest * crest);
    const lock = .084 + .23 * Math.abs(t);
    const hot = .5 + .5 * Math.cos(4.7 * clock - t * 7.8);
    const id = key + ':blade' + i;
    vfx.upsertPersistentMesh(id, {
      kind: 'bulwark_plate', palette: 'breacher', follow: true, x: px, y: 0, z: pz,
      rotY: yaw, scale: [pitch * .978, height, 1.36], midRgb: STEEL, coreRgb: INLAY,
      emissive: .5 + .32 * hot * charge, fadeInSec: lock, fadeOutSec: .22,
    });
    // Brass ribs straddle adjacent seams and bind the individual cassettes.
    // The central plate stands proud between them as the main shield.
    if (i > 0) {
      const edgeT = i / segments - .5;
      const seam = span * edgeT;
      const rise = .77 + .34 * (1 - Math.abs(edgeT) * 2);
      vfx.upsertPersistentMesh(id + ':clamp', {
        kind: 'bulwark_plate', palette: 'breacher', follow: true,
        x: x + tx * seam, y: .043, z: z + tz * seam,
        rotY: yaw, scale: [pitch * (reinforced ? .31 : .20), baseHeight * rise, 1.81],
        midRgb: BRASS, hdr: .94 + charge * hot * .27, emissive: .54,
        fadeInSec: lock + .039, fadeOutSec: .19,
      });
    }
    const half = .34 * pitch;
    vfx.upsertPersistentRibbon(id + ':rail', {
      palette: 'breacher', follow: true,
      x0: px - tx * half, y0: 1.27 * height, z0: pz - tz * half,
      x1: px + tx * half, y1: 1.27 * height, z1: pz + tz * half,
      w0: .056 + .065 * charge * hot, w1: .056 + .065 * charge * hot, hdr: .51 + charge * (.19 + .51 * hot),
      inkWidth: .1, fadeInSec: lock + .12, fadeOutSec: .09,
    });
  }
}
