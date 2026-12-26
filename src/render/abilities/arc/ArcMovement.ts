import type { VfxEngine } from '../../vfx/core/VfxEngine';
import { drawArcBolt, drawArcBurst } from '../../vfx/arcFx';
import { drawStreamer } from '../../vfx/ArcCurrent';
import { ParticleKind } from '../../vfx/core/VfxParticlePool';
import { RibbonProfile } from '../../vfx/core/VfxRibbonPool';
import { hash1 } from '../../vfx/core/VfxMotion';
import { VFX_PALETTE } from '../../vfx/core/VfxPalette';

const ARC = VFX_PALETTE.arc;

/** The real end point can be shortened by a wall. Only paint a wake across
 * the distance the marine actually covered, never across its predicted path. */
export function drawStepWake(vfx: VfxEngine, x: number, z: number, tx: number, tz: number, seed: number): void {
  const dx = tx - x, dz = tz - z, len = Math.hypot(dx, dz);
  drawArcBurst(vfx, tx, tz, 1.48, undefined, 0, .39);
  if (len < .2) return;
  const px = -dz / len, pz = dx / len;
  drawArcBolt(vfx, x, .24, z, tx, .74, tz, seed, 0, .19, undefined, 'cast');
  const sparse = vfx.isLow || vfx.isReducedMotion;
  // The leading shoulder carries most of the charge. The opposite strand
  // leaves late and grounds sooner. Split the old third stroke between the
  // exposed elbows, so a moving tail never leaves detached sparks behind.
  const steps = sparse ? 6 : 12;
  for (let i = 0; i < (sparse ? 1 : 2); i++) {
    const side = i === 1 ? -1 : 1;
    const strength = i === 0 ? .207 : .116;
    const reach = side * Math.min(i === 0 ? .83 : .67, len * .21);
    const start = i === 0 ? 0 : .17;
    const life = .625 - i * .045, delay = .016 * i;
    const elbow = (i ? 8 : 6) + Math.floor(2 * hash1(seed + i));
    let ax = x + dx * start, ay = .23 + i * .26, az = z + dz * start, width = .018, prev = 0;
    for (let j = 1; j <= steps; j++) {
      const noise = hash1(seed + 12.3 * j + i * 7.1);
      const t = j === steps ? 1 : (j + .69 * (noise - .5)) / steps;
      const u = start + (1 - start) * t;
      const bend = Math.sin(t * Math.PI);
      const kink = (hash1(seed + 6.27 * j - i) - .5) * (sparse ? .26 : .57);
      const off = reach * bend * (.56 + .68 * t + .18 * Math.sin(6.7 * t + i) + kink);
      const bx = x + dx * u + px * off, bz = z + dz * u + pz * off;
      const by = .23 + i * .26 + bend * (.17 * Math.sin(t * 5.6 + i) + .17 * kink);
      const next = strength * bend * (.18 + .67 * t + .82 * noise);
      vfx.ribbons.segment({
        palette: 'arc', x0: ax, y0: ay, z0: az, x1: bx, y1: by, z1: bz,
        profile: RibbonProfile.Current, w0: width, w1: next, u0: prev, u1: t, capStart: j === 1, capEnd: j === steps,
        midRgb: i ? ARC.mid : ARC.shadow, coreRgb: i ? ARC.accent : ARC.core,
        life, delay, headDurationFrac: .135, tailStartFrac: .31, hdr: 1.05, inkWidth: .105,
      });
      if (!sparse && j === elbow) {
        const recoil = Math.min(i ? .73 : 1.21, len * .26) / len;
        const spread = reach * (.51 + .49 * noise);
        drawStreamer(vfx, bx, by, bz, px * spread - dx * recoil, .10 + noise * .13, pz * spread - dz * recoil,
          seed + j, i ? .048 : .069, t, life, delay, true, .135, .31);
      }
      ax = bx; ay = by; az = bz; width = next; prev = t;
    }
  }
  const count = sparse ? 4 : 7;
  for (let i = 0; i < count; i++) {
    const t = hash1(seed + i), offset = (hash1(seed + i + 13.8) - .5) * .83;
    vfx.particles.spawn({
      kind: i % 4 ? ParticleKind.SpeedLine : ParticleKind.StarGlint, palette: 'arc',
      x: x + dx * t + px * offset, y: .18 + .55 * hash1(seed - i), z: z + dz * t + pz * offset,
      vx: dx * .36 + px * offset, vy: .68, vz: dz * .36 + pz * offset,
      midRgb: i % 3 ? ARC.mid : ARC.accent, size: i % 4 ? .091 : .185,
      stretch: i % 4 ? 2.3 + 3.8 * t : 1, life: .43 + .26 * t, delay: .064 * t,
    });
  }
}

/** During the opening of Time Dilation, escaping current freezes halfway
 * through its flight. At release the remaining needles return to the suit. */
export function drawTimeBreak(vfx: VfxEngine, x: number, z: number, ending: boolean, seed: number): void {
  const sparse = vfx.isLow || vfx.isReducedMotion;
  const count = ending ? (sparse ? 4 : 7) : (sparse ? 6 : 15);
  for (let i = 0; i < count; i++) {
    const a = i * 2.4 + seed + .32 * hash1(i + seed);
    const ca = Math.cos(a), sa = Math.sin(a);
    const speed = 5 + hash1(seed - i) * 9;
    const orbit = ending ? .95 + hash1(i + 8.33) * .73 : .72;
    const radial = ending ? -orbit * 4 : speed;
    const glint = i % 5 === 0;
    vfx.particles.spawn({
      kind: glint ? ParticleKind.StarGlint : ParticleKind.Spark, palette: 'arc',
      x: x + ca * orbit, y: .45 + hash1(seed + 5.2 * i) * .8, z: z + sa * orbit,
      vx: ca * radial - sa * 2.24, vy: glint ? .78 : .085, vz: sa * radial + ca * 2.24,
      size: glint ? .245 : .091, stretch: glint ? 1 : 1.8 + speed * .15, spin: glint ? 1.8 : 0,
      midRgb: i % 3 === 0 ? ARC.accent : ARC.mid,
      life: ending ? .33 : .56 + .4 * hash1(seed + i), delay: i * .004,
      drag: ending ? 2 : 5.84, hdr: 1.08,
    });
    if (i >= (sparse ? 2 : 4)) continue;
    const reach = 2.15 + hash1(seed + i) * 1.08;
    if (ending) {
      drawArcBolt(vfx, x + ca * reach * .56, .28, z + sa * reach * .56, x, .95, z, seed + i, .025 * i, .098, undefined, 'cast');
    } else {
      drawArcBolt(vfx, x, .86, z, x + ca * reach, .32, z + sa * reach, seed + i, .017 * i, i ? .126 : .185, undefined, 'cast');
    }
  }
}
