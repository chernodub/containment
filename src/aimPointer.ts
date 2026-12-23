import type {DepthGame} from './DepthGame';
import type {DepthRenderer} from './render/DepthRenderer';
import {enemyShotRadius} from './game/combat/enemyContact';
import {hasClearExpeditionShot} from './game/world/expeditionGeometry';

type AimTarget = {
  id:number; x:number; y:number; radius:number;
  fodder?:boolean; pod?:boolean; champion?:'warden'|'matron';
};

/** Mouse input and placement preview share the same target order and shot radii.
 * Reuse the immutable enemy snapshot instead of requesting another copy per target.
 * The renderer only asks about clear sight for actual ray intersections. */
class AimPicker {
  private readonly pool: AimTarget[] = [];
  private readonly live: AimTarget[] = [];
  private readonly reachable = (target: {x:number; y:number}) =>
    hasClearExpeditionShot(this.game.geometry, this.game.player, target);

  constructor(private readonly game: DepthGame) {}

  pick(renderer: DepthRenderer, x: number, y: number) {
    const game = this.game;
    let count = 0;
    for (const enemy of game.enemies.snapshot.enemies) {
      if (game.isGuardianReserveEscort(enemy.id)) continue;
      const target = this.pool[count] ??= {id:0, x:0, y:0, radius:0};
      target.id = enemy.id;
      target.x = enemy.x;
      target.y = enemy.y;
      target.fodder = !!enemy.fodder;
      target.pod = !!enemy.pod;
      target.champion = enemy.champion;
      target.radius = enemyShotRadius(enemy.type, enemy.elite, enemy.radius, enemy.champion, {
        pod: enemy.pod,
        fodder: enemy.fodder,
      });
      this.live[count++] = target;
    }
    const boss = game.boss.snapshot;
    if (boss.active) {
      // Preserve the additional legacy Queen and nest targets.
      for (const target of game.targets()) if (target.id < 0) this.live[count++] = target;
    }
    this.live.length = count;
    return renderer.pointer(x, y, this.live, this.reachable);
  }
}

const pickers = new WeakMap<DepthGame, AimPicker>();
export function aimPointer(renderer: DepthRenderer, game: DepthGame, x: number, y: number) {
  let picker = pickers.get(game);
  if (!picker) pickers.set(game, picker = new AimPicker(game));
  return picker.pick(renderer, x, y);
}
