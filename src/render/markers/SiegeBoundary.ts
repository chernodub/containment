import { Group, MathUtils } from 'three';
import type { DepthGame } from '../../DepthGame';
import { canOccupyExpedition, type ExpeditionGeometry } from '../../game/world/expeditionGeometry';
import { BRASS, JADE, RIME } from './LiveBrush';
import { DeckCurrent } from './DeckCurrent';

const STEPS = 192;
const STEP = Math.PI * 2 / STEPS;

/** All three signals share a draw. The track is fixed to the relay, the
 * charge follows the native clock and the near edge faces the marine. */
export class SiegeBoundary {
  readonly root = new Group();
  private readonly current = new DeckCurrent(this.root, 512, -2);
  get warmupMeshes() { return [this.root, this.current.mesh]; }

  private readonly floor = new Uint8Array(STEPS + 1);
  private readonly visible = new Uint8Array(STEPS);
  private count = 0;
  private room?: ExpeditionGeometry;
  private x = 0;
  private y = 0;
  private radius = 0;

  constructor(private readonly unit: number) {
    this.root.visible = false;
    this.current.support = angle => {
      // The brush runs counterclockwise, while deck Z increases south.
      const sample = -angle / STEP;
      const i = Math.floor(sample);
      const a = (i % STEPS + STEPS) % STEPS;
      return MathUtils.lerp(this.floor[a], this.floor[a + 1], sample - i);
    };
  }

  /** Cache support at the start of the hold. A disc covers the two strokes,
   * the inward spray of glints and the distance between adjacent samples. */
  private fit(room: ExpeditionGeometry, x: number, y: number, radius: number) {
    if (room === this.room && x === this.x && y === this.y && radius === this.radius) return;
    this.room = room;
    this.x = x;
    this.y = y;
    this.radius = radius;
    const point = {x, y};
    for (let i = 0; i < STEPS; i++) {
      point.x = x + (radius - 6) * Math.cos(i * STEP);
      point.y = y - (radius - 6) * Math.sin(i * STEP);
      this.floor[i] = +canOccupyExpedition(room, point, 18);
    }
    this.floor[STEPS] = this.floor[0];
    this.count = 0;
    for (let i = 0; i < STEPS; i++) {
      if (this.floor[i] || this.floor[i + 1]) this.visible[this.count++] = i;
    }
  }

  update(siege: DepthGame['siege'], player: DepthGame['player'],
    enemies: DepthGame['enemies']['snapshot']['enemies'], time: number, room: ExpeditionGeometry) {
    this.root.visible = !!siege && !siege.choosing;
    if (!siege || siege.choosing) return;

    this.fit(room, siege.x, siege.y, siege.radius);
    const x = siege.x / this.unit, z = siege.y / this.unit, r = siege.radius / this.unit;
    const dx = player.x - siege.x, dz = player.y - siege.y;
    const distance = Math.hypot(dx, dz), inside = distance <= siege.radius;
    // Fill the visible arc at a steady rate, skipping walls and open shafts.
    const filled = this.count * MathUtils.clamp(1 - siege.remainingMs / siege.durationMs, 0, 1);
    const whole = Math.floor(filled);
    const sweep = whole < this.count ? (this.visible[whole] + filled - whole) * STEP : Math.PI * 2;
    this.current.begin();
    this.current.avoidWindups(enemies, this.unit);
    this.current.trace(JADE, x, z, r, .066, inside ? .53 : .36, time);
    this.current.trace(JADE, x, z, r * .976, .058, inside ? .62 : .44, time, 0, sweep, 'hold');
    // Fade before the nearest point switches sides at the centre.
    const near = MathUtils.smoothstep(distance / siege.radius, .22, .76);
    if (near) this.current.glints(inside ? RIME : BRASS, x, z, r, Math.atan2(dz, dx), .68, time, near * .97);
    this.current.finish();
  }

  dispose() {
    this.current.dispose();
    this.root.removeFromParent();
  }
}
