import { Group } from 'three';
import type { DepthGame } from '../../DepthGame';
import { BRASS, JADE, RIME } from './LiveBrush';
import { DeckCurrent } from './DeckCurrent';

/** All three signals share a draw. The track is fixed to the relay, the
 * charge follows the native clock and the near edge faces the marine. */
export class SiegeBoundary {
  readonly root = new Group();
  private readonly current = new DeckCurrent(this.root, 512, -2);
  get warmupMeshes() { return [this.root, this.current.mesh]; }

  constructor(private readonly unit: number) {
    this.root.visible = false;
  }

  update(siege: DepthGame['siege'], player: DepthGame['player'],
    enemies: DepthGame['enemies']['snapshot']['enemies'], time: number) {
    this.root.visible = !!siege && !siege.choosing;
    if (!siege || siege.choosing) return;

    const x = siege.x / this.unit, z = siege.y / this.unit, r = siege.radius / this.unit;
    const dx = player.x - siege.x, dz = player.y - siege.y;
    const inside = Math.hypot(dx, dz) <= siege.radius;
    const charged = Math.max(0, Math.min(1, 1 - siege.remainingMs / siege.durationMs));
    this.current.begin();
    this.current.avoidWindups(enemies, this.unit);
    this.current.trace(JADE, x, z, r, .066, inside ? .53 : .36, time);
    this.current.trace(JADE, x, z, r * .976, .058, inside ? .62 : .44,
      time, 0, Math.PI * 2 * charged, 'hold');
    this.current.glints(inside ? RIME : BRASS, x, z, r, Math.atan2(dz, dx), .68, time, .97);
    this.current.finish();
  }

  dispose() {
    this.current.dispose();
    this.root.removeFromParent();
  }
}
