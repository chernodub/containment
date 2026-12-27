import type { EnemySnapshot } from '../../game/enemies/EnemySystem';
import { hash1 } from '../vfx/core/VfxMotion';
import { BRASS, LiveBrush, type Ink } from './LiveBrush';

const TURN = Math.PI * 2;

/** Projected reflections on the deck. The simulation owns the contact
 * radius and the two charge clocks. Only the light moves within a band. */
export class DeckCurrent extends LiveBrush {
  private readonly threats: EnemySnapshot[] = [];
  private unit = 1;
  /** Optional angular mask shared by the edge, charge and loose glints. */
  support?: (angle: number) => number;

  avoidWindups(enemies: readonly EnemySnapshot[], unit: number) {
    this.threats.length = 0;
    this.unit = unit;
    for (const enemy of enemies) {
      if (enemy.health > 0 && (enemy.windupMs > 0 || enemy.meleePhase === 'windup')) this.threats.push(enemy);
    }
  }

  private clearance(x: number, z: number, angle: number) {
    let light = this.support?.(angle) ?? 1;
    if (!light) return 0;
    for (const enemy of this.threats) {
      const gap = Math.hypot(x * this.unit - enemy.x, z * this.unit - enemy.y) - enemy.radius;
      light = Math.min(light, Math.max(0, gap / (.35 * this.unit)));
    }
    return light;
  }

  /** A fine perimeter, an accumulating charge or a reflection nearest to
   * the marine. A hold fills counterclockwise from the right, as before. */
  trace(ink: Ink, x: number, z: number, radius: number, width: number, alpha: number, time: number,
    start = 0, sweep = TURN, mode: 'edge' | 'hold' | 'light' = 'edge') {
    if (sweep < .001) return;
    const n = Math.min(192, Math.max(12, Math.ceil(sweep * (radius > 3 ? 28 : 13))));
    for (let i = 0; i <= n; i++) {
      const t = i / n, a = start - t * sweep;
      const u = Math.cos(a), v = Math.sin(a);
      const rolling = Math.sin(a * 5 + time * 2.4 + Math.sin(a * 3 - time));
      const fleck = Math.sin(a * 16 - time * 1.53 + 1.7 * rolling);
      const grain = .53 + .29 * rolling + .18 * fleck;
      const light = mode === 'light';
      const falloff = light ? Math.sin(Math.PI * t) : 1;
      const r = radius - (light ? .034 * fleck * falloff :
        mode === 'edge' ? width * (.12 + (1 - grain) * (.59 - .52 * fleck)) : 0);
      const px = x + u * r, pz = z + v * r;
      const body = mode === 'edge' ? .09 + 1.48 * grain * grain : .72 + .57 * grain;
      const glow = mode === 'edge' ? .1 + .9 * grain : .83 + .17 * grain;
      this.knot(px, mode === 'edge' ? .038 : .053, pz, width * falloff * body, glow * this.clearance(px, pz, a));
    }
    this.paint(ink, alpha);
  }

  /** A broad asymmetric slip of light and a few bright scales gather
   * at the near edge. The deck stays clear through the middle of the pad. */
  glints(ink: Ink, x: number, z: number, r: number, a: number, span: number, time: number, alpha: number) {
    const size = Math.min(.13, .058 + .021 * r);
    this.trace(ink, x, z, r, size, alpha, time, a + span * .58, span, 'light');
    this.trace(ink, x, z, r - size * 1.52, size * .43, alpha * .73, time, a + span * .18, span * .65, 'light');
    for (let i = 0; i < 10; i++) {
      const t = (time * (.43 + hash1(i + 8) * .56) + hash1(i + 31)) % 1;
      const b = a + span * (hash1(i * 19) * .78 - .19 - .36 * t);
      const d = r - size * (.19 + t * (1.22 + 1.86 * hash1(i)));
      const u = Math.cos(b), v = Math.sin(b);
      const px = x + d * u, pz = z + d * v;
      this.spark(ink, alpha * Math.sin(Math.PI * t) * this.clearance(px, pz, b), px, .068, pz,
        size * (1.82 * v - .71 * u), 0, size * (-1.82 * u - .71 * v), size * .49);
    }
  }

  /** A gate draws golden filings from its pad toward the physical hatch.
   * The leading tips and widening wakes also carry direction in calm mode. */
  gate(x: number, z: number, r: number, angle: number, time: number) {
    const u = Math.cos(angle), v = Math.sin(angle);
    for (let i = 0; i < 12; i++) {
      const phase = hash1(i + 94);
      const q = (phase + time * (.72 + .32 * hash1(i + 7))) % 1;
      const flank = (hash1(i * 19 + 27) - .5) * 1.5;
      const run = .32 + .48 * hash1(i + 83);
      for (let j = 0; j <= 8; j++) {
        const t = j / 8;
        const along = r * (-.55 + 1.47 * q - (1 - t) * run);
        const drift = r * (flank * (1 - q * .74) + .054 * Math.sin(i + t * 3.65 - time * 3.9));
        const tip = t * t * (1 - t);
        this.knot(x + along * u - drift * v, .082, z + along * v + drift * u,
          (.29 + .31 * run) * tip, t);
      }
      this.paint(BRASS, .91 * Math.sin(Math.PI * q));
    }
  }
}
