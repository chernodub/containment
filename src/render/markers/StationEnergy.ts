import { hash1 } from '../vfx/core/VfxMotion';
import { COAL, STORM, type LiveBrush } from './LiveBrush';

/** A continuous discharge with two much thinner forks. Bend and lift are in
 * metres. Keep both terminals pinned as the intermediate kinks breathe. */
export function crackle(pen: LiveBrush, x: number, y: number, z: number,
  endX: number, endY: number, endZ: number, bend: number, lift: number, width: number,
  time: number, seed: number, alpha: number) {
  const dx = endX - x, dy = endY - y, dz = endZ - z, len = Math.max(.001, Math.hypot(dx, dz));
  const nx = -dz / len, nz = dx / len;
  // Keep the knots attached as the animals close in. Unequal distances and
  // independent phase offsets avoid a regular sawtooth along the current.
  const steps = 16, sway = Math.min(.205, len * .078);
  const a = 5, b = 11;
  const bow = bend * (1 + .15 * Math.sin(seed + time * 4.3));
  let ax = 0, ay = 0, az = 0, bx = 0, by = 0, bz = 0;
  for (let i = 0; i <= steps; i++) {
    const knot = hash1(seed * 19 + i);
    const t = (i + (i && i < steps ? .74 * (knot - .5) : 0)) / steps;
    const arch = Math.sin(t * Math.PI);
    const phase = seed + 6.28 * hash1(seed + i * 13.3) + time * (6 + 5.2 * knot);
    const kink = Math.sin(phase) * (.44 + .91 * knot) + .55 * Math.cos(seed + t * 14 - time * 7.2);
    const drift = arch * (bow + sway * kink);
    const px = x + dx * t + nx * drift, pz = z + dz * t + nz * drift;
    const py = y + dy * t + arch * (lift + .52 * sway * Math.cos(phase));
    const hot = Math.max(0, Math.cos(6.28 * t - time * 8 + seed));
    pen.knot(px, py, pz, width * (.6 + .86 * hot + .24 * Math.sin(phase)), .58 + .42 * hot);
    if (i === a) { ax = px; ay = py; az = pz; }
    if (i === b) { bx = px; by = py; bz = pz; }
  }
  pen.paint(STORM, alpha);
  for (let fork = 0; fork < 2; fork++) {
    const sign = fork ? -1 : 1, l = (.66 + .3 * Math.sin(seed + time * 7 + fork)) * sign;
    const px = fork ? bx : ax, py = fork ? by : ay, pz = fork ? bz : az;
    for (let i = 0; i < 6; i++) {
      const t = i / 5, jag = Math.sin(t * Math.PI) * Math.sin(seed + 11 * time + i * 3.82);
      const drift = sway * (l * t * 1.6 + jag * .3);
      pen.knot(px + nx * drift + dx * t * .19, py + sway * (t + .42 * jag), pz + nz * drift + dz * t * .19,
        width * .58 * (1 - t), 1 - t);
    }
    pen.paint(STORM, alpha * .84);
  }
}

/** Fold a flame back upwind at the tip. The body opens with heat and
 * the attenuated tip whips slightly faster, without reseeding the shape. */
export function flame(pen: LiveBrush, x: number, y: number, z: number,
  driftX: number, driftZ: number, height: number, width: number, phase: number, alpha: number) {
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const wave = Math.sin(phase - t * 6.8), curl = Math.cos(phase * .86 - t * 7.25);
    const billow = t * (1 - t) * (1 - t);
    pen.knot(x + driftX * t + t * wave * height * .21,
      y + height * t * (.88 + .13 * curl), z + driftZ * t + t * curl * height * .16,
      width * billow * (5.7 + 1.21 * wave), (1 - t * .55) * (.92 + .08 * curl));
  }
  pen.paint(COAL, alpha);
}
