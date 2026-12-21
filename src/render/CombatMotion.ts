import type { Bullet, DepthGame } from '../DepthGame';

type Position = { x: number; y: number };
type Enemy = DepthGame['enemies']['snapshot']['enemies'][number];

/** Interpolate positions between two completed simulation ticks on fast displays.
 * Aim, hit receipts, spawns and removals always use the current tick. The game
 * never sees these render coordinates, including when a frame is interrupted. */
export class CombatMotion {
  private room = -1;
  private readonly origin = { x: 0, y: 0 };
  private readonly marine = { x: 0, y: 0, angle: 0, vx: 0, vy: 0, radius: 0, moving: false };
  private readonly enemies = new Map<number, Enemy>();
  private readonly shots = new WeakMap<Bullet, Position>();
  private readonly point = { x: 0, y: 0 };
  private previousWeight = 0;

  reset(): void {
    if (this.room === -1) return;
    this.room = -1;
    this.previousWeight = 0;
    this.enemies.clear();
  }

  /** Called immediately before each native fixed step, including catch-up steps. */
  remember(game: DepthGame): void {
    this.room = game.roomRevision;
    this.origin.x = game.player.x;
    this.origin.y = game.player.y;
    this.enemies.clear();
    for (const enemy of game.enemies.snapshot.enemies) this.enemies.set(enemy.id, enemy);
    for (const shot of game.bullets) {
      let start = this.shots.get(shot);
      if (!start) this.shots.set(shot, start = { x: 0, y: 0 });
      start.x = shot.x;
      start.y = shot.y;
    }
  }

  present(game: DepthGame, fraction: number): void {
    // Never rewind from a displayed impact pose when hit-stop expires.
    if (this.room !== game.roomRevision || fraction >= 1) return this.reset();
    this.previousWeight = 1 - Math.max(0, fraction);
  }

  /** Fraction of the latest native step displayed by the moving actors. */
  get progress(): number { return 1 - this.previousWeight; }

  player(current: DepthGame['player']): DepthGame['player'] {
    if (!this.previousWeight) return current;
    const player = Object.assign(this.marine, current);
    const position = this.interpolate(current, this.origin);
    player.x = position.x;
    player.y = position.y;
    return player;
  }

  enemy(current: Enemy): Position {
    if (!this.previousWeight) return current;
    const previous = this.enemies.get(current.id);
    return previous && previous.pod === current.pod ? this.interpolate(current, previous) : current;
  }

  projectile(current: Bullet): Position {
    const start = this.previousWeight && this.shots.get(current);
    return start ? this.interpolate(current, start) : current;
  }

  // Return scratch storage for immediate use only. Snap discontinuous moves.
  private interpolate(current: Position, start: Position): Position {
    const dx = start.x - current.x, dy = start.y - current.y;
    if (dx * dx + dy * dy > 64 * 64) return current;
    this.point.x = current.x + dx * this.previousWeight;
    this.point.y = current.y + dy * this.previousWeight;
    return this.point;
  }
}
