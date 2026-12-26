import type { FacilityBreach } from '../../game/world/facilityLayout';
import { hash1 } from '../vfx/core/VfxMotion';
import { BRASS, COAL, JADE, LiveBrush } from './LiveBrush';

const BANKED = COAL.map(color => color.clone().setRGB(color.r, color.g * .24, color.b * .46));
export const FACING = {east: 0, south: Math.PI / 2, west: Math.PI, north: -Math.PI / 2};
type State = 'waiting' | 'open' | 'sealed' | 'escort';

/** A torn reflection across the physical sill and the hot scale it sheds.
 * Only the bright part of the seam recedes with the remaining time. */
export class HatchLight extends LiveBrush {
  private time = 0;

  frame(time: number) {
    this.begin();
    this.time = time;
  }

  breach(point: FacilityBreach, unit: number, state: State, remaining = 1, opacity = 1) {
    const phase = hash1(point.x + point.y * 13);
    this.spill(point.x / unit, point.y / unit, FACING[point.facing], .83, state, remaining, opacity, phase);
  }

  /** Tiny jets from the two piston heads at the instant the lock bites. */
  latch(x: number, z: number, angle: number, span: number, age: number) {
    if (age < .095 || age > .47) return;
    const u = Math.cos(angle), v = Math.sin(angle);
    for (let i = 0; i < 16; i++) {
      const seed = hash1(i + 11);
      const q = (age - .095 - .042 * seed) / (.16 + .17 * hash1(i + 19));
      if (q < 0 || q > 1) continue;
      const direction = i % 2 ? 1 : -1;
      const d = direction * (span - .32 * q * hash1(i + 23));
      const depth = (.31 + .52 * seed) * (hash1(i + 29) > .5 ? 1 : -1);
      const rise = .18 + .37 * seed;
      this.spark(BRASS, Math.sin(Math.PI * q), x + depth * q * u - d * v,
        .32 * (1 - q) + rise * 4 * q * (1 - q), z + depth * q * v + d * u,
        depth * .23 * u, (.64 - 1.64 * q) * rise * .49, depth * .23 * v, .037);
    }
  }

  spill(x: number, z: number, angle: number, radius: number, state: State, remaining = 1, opacity = 1, phase = 0) {
    if (opacity < .003 || (state === 'waiting' && remaining <= 0)) return;
    const time = this.time + phase;
    const sealed = state === 'sealed', open = state === 'open';
    const ink = sealed ? BANKED : state === 'escort' ? JADE : BRASS;
    const u = Math.cos(angle), v = Math.sin(angle);
    const charge = Math.max(0, Math.min(1, remaining));
    const hot = state === 'waiting' ? .14 + .86 * charge : 1;
    const flicker = time * 2.4 + angle;
    // Wide, dim spill caught on the floor, then an uneven incandescent
    // edge with a second short reflection on the lip nearest the room.
    for (let layer = 0; layer < 3; layer++) {
      const n = layer === 2 ? 9 : 16;
      const span = layer === 0 ? 1 : layer === 1 ? hot : hot * .48;
      const width = layer === 0 ? .34 : layer === 1 ? .104 : .046;
      for (let j = 0; j <= n; j++) {
        const t = j / n;
        const across = (2 * t - 1) * span + (layer === 2 ? .29 * hot : 0);
        const fold = Math.sin(8 * across + flicker + .79 * Math.cos(13 * across - time));
        const grain = .48 + .32 * fold + .2 * Math.sin(22 * across - flicker * .71 + layer);
        const shape = Math.sin(Math.PI * t) * (.31 + grain);
        const depth = radius * ((layer === 0 ? .17 : layer === 1 ? .028 : .23) +
          .12 * across * across + .036 * fold + .052 * grain);
        this.knot(x + u * depth - v * across * radius, .045 + layer * .014, z + v * depth + u * across * radius,
          width * radius * shape, .36 + .64 * grain);
      }
      this.paint(ink, opacity * (layer === 0 ? .26 : layer === 1 ? .98 : .71));
    }

    // Amber filings spit into the room. When the shutter falls the broken
    // edges cool red and draw the last few flecks back under the shutter.
    const count = sealed ? 5 : open ? 14 : 9;
    for (let i = 0; i < count; i++) {
      const seed = hash1(i + 67);
      const q = (seed + time * (.57 + hash1(i + 20) * .72)) % 1;
      const drift = sealed ? 1 - q : q;
      const across = (hash1(i + 4) * 2 - 1) * hot * (.72 + drift * .2);
      const run = (.39 + .55 * seed) * (open ? 1.24 : sealed ? .56 : 1);
      const forward = radius * (.09 + run * drift);
      const rise = radius * (.22 + .36 * hash1(i + 48)) * (sealed ? .26 : 1);
      const streak = radius * (.085 + .19 * seed) * (sealed ? -1 : 1);
      this.spark(ink, opacity * Math.sin(Math.PI * q) * .89,
        x + forward * u - across * radius * v, .09 + rise * 4 * q * (1 - q), z + forward * v + across * radius * u,
        (u - .24 * across * v) * streak, (1 - 2 * q) * rise * .49, (v + .24 * across * u) * streak,
        .043 + .021 * seed);
    }
  }
}
