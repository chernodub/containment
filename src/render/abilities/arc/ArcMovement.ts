import type { VfxEngine } from '../../vfx/core/VfxEngine';
import { drawArcBolt, drawArcBurst } from '../../vfx/arcFx';
import { ParticleKind } from '../../vfx/core/VfxParticlePool';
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
  drawArcBolt(vfx, x, .24, z, tx, .74, tz, seed, 0, .19);
  const sparse = vfx.isLow || vfx.isReducedMotion;
  // Two ink strokes put a visible shoulder in the wake. Each starts
  // narrow, fans around the planted foot, then catches up with the dash.
  const steps = sparse ? 6 : 12;
  for (let i = 0; i < (sparse ? 1 : 3); i++) {
    const side = i === 1 ? -1 : 1;
    const strength = i === 0 ? .285 : i === 1 ? .168 : .066;
    const reach = side * Math.min(i === 2 ? 1.16 : .81, len * .21);
    const start = i === 0 ? 0 : i === 1 ? .1 : .28;
    let ax = x + dx * start, ay = .23 + i * .26, az = z + dz * start, width = .018;
    for (let j = 1; j <= steps; j++) {
      const t = j / steps, u = start + (1 - start) * t;
      const bend = Math.sin(t * Math.PI);
      const off = reach * bend * (.6 + .68 * t + .18 * Math.sin(6.7 * t + i));
      const bx = x + dx * u + px * off, bz = z + dz * u + pz * off;
      const by = .23 + i * .26 + bend * Math.sin(t * 5.6 + i) * .17;
      const next = strength * bend * (.44 + t + .12 * Math.sin(17 * t));
      vfx.ribbons.segment({
        palette: 'arc', x0: ax, y0: ay, z0: az, x1: bx, y1: by, z1: bz,
        w0: width, w1: next, u0: (j - 1) / steps, u1: t, capStart: j === 1, capEnd: j === steps,
        midRgb: i === 2 ? ARC.accent : ARC.shadow, coreRgb: i === 0 ? ARC.mid : ARC.accent,
        life: .625 - i * .045, delay: .016 * i, headDurationFrac: .135, tailStartFrac: .31,
        hdr: 1.05, inkWidth: .055,
      });
      ax = bx; ay = by; az = bz; width = next;
    }
  }
  const count = sparse ? 4 : 11;
  for (let i = 0; i < count; i++) {
    const t = hash1(seed + i), offset = (hash1(seed + i + 13.8) - .5) * .83;
    vfx.particles.spawn({
      kind: i % 4 ? ParticleKind.SpeedLine : ParticleKind.StarGlint, palette: 'arc',
      x: x + dx * t + px * offset, y: .18 + .55 * hash1(seed - i), z: z + dz * t + pz * offset,
      vx: dx * .36 + px * offset, vy: .68, vz: dz * .36 + pz * offset,
      midRgb: i % 3 ? ARC.mid : ARC.accent, size: i % 4 ? .127 : .22,
      stretch: i % 4 ? 4.8 : 1, life: .43 + .26 * t, delay: .064 * t,
    });
  }
}

/** During the opening of Time Dilation, escaping current freezes halfway
 * through its flight. At release the remaining needles return to the suit. */
export function drawTimeBreak(vfx: VfxEngine, x: number, z: number, ending: boolean, seed: number): void {
  const sparse = vfx.isLow || vfx.isReducedMotion;
  const count = ending ? (sparse ? 4 : 9) : (sparse ? 8 : 24);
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
      size: glint ? .285 : .12, stretch: glint ? 1 : 3.65, spin: glint ? 1.8 : 0,
      midRgb: i % 3 === 0 ? ARC.accent : ARC.mid,
      life: ending ? .33 : .56 + .4 * hash1(seed + i), delay: i * .004,
      drag: ending ? 2 : 5.84, hdr: 1.08,
    });
    if (i >= (sparse ? 2 : 4)) continue;
    const reach = 2.15 + hash1(seed + i) * 1.08;
    if (ending) {
      drawArcBolt(vfx, x + ca * reach * .56, .28, z + sa * reach * .56, x, .95, z, seed + i, .025 * i, .098);
    } else {
      drawArcBolt(vfx, x, .86, z, x + ca * reach, .32, z + sa * reach, seed + i, .017 * i, i ? .126 : .185);
    }
  }
}
