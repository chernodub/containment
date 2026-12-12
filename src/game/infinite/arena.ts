import type { Point, Rect, RoomTemplate, RunNode, TemplateId } from '../roguelike/types';
import { openingRoll } from '../waves/authoredEncounters';
import { canOccupyExpedition, createRoomTemplateGeometry, ingressCandidate, type ExpeditionGeometry } from '../world/expeditionGeometry';

const DECKS = [
  ['freight-crossing', 'Freight'],
  ['pump-ring', 'Coolant'],
  ['cold-aisle', 'Cryo'],
  ['security-lock', 'Security'],
  ['power-conduits', 'Power'],
  ['quarantine-cross', 'Quarantine'],
  ['hive-approach', 'Infested'],
] as const satisfies readonly (readonly [TemplateId, string])[];
const PLANS = ['Concourse', 'Switchback', 'Ring', 'Junction', 'Spine', 'Narrows'] as const;

export const INFINITE_TILE_WIDTH = 1024;
export const INFINITE_TILE_HEIGHT = 768;
export const INFINITE_TILE_COVER = 4;
export type InfiniteTile = Readonly<{
  col: number; row: number;
  /** Absolute origin of the sector. Its template stays local to the art kit. */
  x: number; y: number; template: RoomTemplate;
}>;

function outline(x: number, y: number, width: number, height: number) {
  return Object.freeze([
    Object.freeze({ x, y }), Object.freeze({ x: x + width, y }),
    Object.freeze({ x: x + width, y: y + height }), Object.freeze({ x, y: y + height }),
  ]);
}

/** A sector's rolls depend only on its signed address and run seed. Revisiting
 * evicted floor reconstructs the exact same cover without a growing room log. */
function makeTile(seed: number, col: number, row: number): InfiniteTile {
  const [id, deck] = DECKS[openingRoll(seed, 0, 0xdec4) % DECKS.length];
  const initial = col === 1 && row === 1;
  const arenaSeed = openingRoll(openingRoll(seed, col, 0xd33c), row, 0xfef1);
  let roll = 0;
  const pick = (count: number) => openingRoll(arenaSeed, roll++, 0xdec4) % count;
  const plan = PLANS[initial ? openingRoll(seed, 1, 0xdec4) % 4 : pick(PLANS.length)];
  const width = INFINITE_TILE_WIDTH, height = INFINITE_TILE_HEIGHT;
  const spawn = Object.freeze({ x: width / 2, y: height / 2 });
  const obstacles: Rect[] = [];
  const mirrorX = pick(2) ? -1 : 1, mirrorY = pick(2) ? -1 : 1;
  // Never rely on the neighboring sector to provide a bypass. Even the
  // narrowest shared aisle fits two large bodies and a clear navigation cell.
  const gap = (a: Rect, b: Rect) => Math.max(
    a.x - b.x - b.width, b.x - a.x - a.width,
    a.y - b.y - b.height, b.y - a.y - a.height,
  );
  const place = (dx: number, dy: number, w: number, h: number) => {
    const x = Math.max(96, Math.min(width - 96 - w, spawn.x + mirrorX * dx - w / 2));
    const y = Math.max(96, Math.min(height - 96 - h, spawn.y + mirrorY * dy - h / 2));
    const r = { x, y, width: w, height: h };
    if (gap(r, { ...spawn, width: 0, height: 0 }) < (initial ? 160 : 64)
      || obstacles.some(o => gap(r, o) < 144)) return;
    obstacles.push(Object.freeze(r));
  };
  const beam = () => 80 + 8 * pick(5);
  for (const side of [-1, 1]) {
    if (plan === 'Concourse') {
      // Long parallel banks for running fire, staggered at opposite ends.
      place(side * (96 + 8 * pick(9)), side * (216 + 8 * pick(4)), 352 + 16 * pick(9), beam());
    } else if (plan === 'Switchback') {
      place(side * (224 + 8 * pick(10)), side * (88 + 8 * pick(7)), beam(), 248 + 16 * pick(8));
      place(0, -side * 224, 120 + 8 * pick(4), beam());
    } else if (plan === 'Ring') {
      // Four tangents with diagonal exits around a central firing position.
      place(side * (80 + 8 * pick(5)), side * 224, 192 + 16 * pick(6), beam());
      place(side * (312 + 8 * pick(6)), -side * 128, beam(), 192 + 16 * pick(6));
    } else if (plan === 'Junction') {
      for (const end of [-1, 1]) {
        const size = 112 + 8 * pick(9);
        place(side * (248 + 8 * pick(10)), end * (160 + 8 * pick(8)), size, size);
      }
    } else if (plan === 'Spine') {
      place(side * (144 + 8 * pick(5)), 0, beam(), 360 + 16 * pick(11));
    } else {
      place(side * (64 + 8 * pick(6)), side * (136 + 8 * pick(5)), 384 + 16 * pick(9), beam());
    }
  }
  // Socket small islands into spare bays without closing a primary passage.
  const target = 2 + pick(INFINITE_TILE_COVER - 1);
  for (let attempt = 0; attempt < 16 && obstacles.length < target; attempt++) {
    const dx = 8 * pick(89) - 352, dy = 8 * pick(57) - 224;
    if (plan === 'Concourse' && Math.abs(dy) < 168) continue;
    if (plan === 'Spine' && Math.abs(dx) < 256) continue;
    place(dx, dy, 96 + 8 * pick(6), beam());
  }

  // Flat floor hatches in the shared aisles, never boundary doors.
  const breaches: Point[] = [];
  const start = pick(4);
  for (let i = 0; i < 3; i++) {
    const edge = (start + i) % 4;
    const along = (span: number) => 144 + 8 * pick((span - 288) / 8 + 1);
    breaches.push(Object.freeze(edge % 2
      ? { x: edge === 1 ? width - 48 : 48, y: along(height) }
      : { x: along(width), y: edge === 0 ? 48 : height - 48 }));
  }
  const template = Object.freeze({
    id, arenaSeed, name: deck + ' ' + plan, width, height, spawn, exit: spawn,
    obstacles: Object.freeze(obstacles), breaches: Object.freeze(breaches),
    boundary: outline(0, 0, width, height),
  });
  return Object.freeze({ col, row, x: col * width, y: row * height, template });
}

function windowAt(seed: number, col: number, row: number, previous: readonly InfiniteTile[]) {
  const tiles: InfiniteTile[] = [];
  for (let y = row - 1; y <= row + 1; y++) for (let x = col - 1; x <= col + 1; x++) {
    tiles.push(previous.find(t => t.col === x && t.row === y) ?? makeTile(seed, x, y));
  }
  return Object.freeze(tiles);
}

export function initialInfiniteTiles(seed: number): readonly InfiniteTile[] {
  return windowAt(seed, 1, 1, []);
}

export function startingInfiniteSector(seed: number): RoomTemplate {
  return makeTile(seed, 1, 1).template;
}

/** Only the outer edge of the loaded window has perimeter solids. All game
 * positions, including unexpired attacks and dropped items, stay absolute. */
function windowTemplate(seed: number, tiles: readonly InfiniteTile[]): RoomTemplate {
  const { x, y } = tiles[0];
  const { id, name } = tiles[4].template;
  const width = 3 * INFINITE_TILE_WIDTH, height = 3 * INFINITE_TILE_HEIGHT;
  const spawn = Object.freeze({ x: x + width / 2, y: y + height / 2 });
  const obstacles: Rect[] = [], breaches: Point[] = [];
  for (const tile of tiles) {
    for (const r of tile.template.obstacles) obstacles.push(Object.freeze({ ...r, x: tile.x + r.x, y: tile.y + r.y }));
    for (const p of tile.template.breaches) breaches.push(Object.freeze({ x: tile.x + p.x, y: tile.y + p.y }));
  }
  return Object.freeze({
    id, name, arenaSeed: seed >>> 0, width, height, spawn, exit: spawn,
    boundary: outline(x, y, width, height),
    obstacles: Object.freeze(obstacles), breaches: Object.freeze(breaches),
  });
}

function entryNode(seed: number, tiles: readonly InfiniteTile[]): RunNode & { arena: RoomTemplate } {
  const arena = windowTemplate(seed, tiles);
  return Object.freeze({
    id: 'infinite-' + (seed >>> 0), depth: 0, kind: 'combat', templateId: arena.id,
    next: Object.freeze([]), reward: 'upgrade', arena,
  });
}

export function createInfiniteArena(seed: number): RunNode & { arena: RoomTemplate } {
  return entryNode(seed, initialInfiniteTiles(seed));
}

/** Reconnect only bodies on discarded floor. A moving player splits the pack
 * between a forward interception, a flank and its original pursuit lane. */
export function createReentry(geometry: ExpeditionGeometry, player: Point & { vx?: number; vy?: number },
  live: readonly (Point & { radius?: number })[]) {
  const taken = [...live];
  const b = geometry.bounds;
  const vx = player.vx ?? 0, vy = player.vy ?? 0;
  const heading = Math.atan2(vy, vx);
  const moving = Math.hypot(vx, vy) > 40;
  let returning = 0;
  const distance = (a: Point, p: Point) => (a.x - p.x) ** 2 + (a.y - p.y) ** 2;
  return (from: Point, radius: number): Point | undefined => {
    if (from.x - radius >= b.x && from.x + radius <= b.x + b.width
      && from.y - radius >= b.y && from.y + radius <= b.y + b.height) return;
    const free = (p: Point) => distance(p, player) >= 720 ** 2 && canOccupyExpedition(geometry, p, radius)
      && !taken.some(q => distance(p, q) < (radius + (q.radius ?? 32) + 8) ** 2);
    const order = returning++;
    // Stagger the interception in depth so an entire unloaded wave never
    // appears across the same line. Search both sides of any intervening cover.
    if (moving && order % 3 !== 2) {
      const group = Math.floor(order / 3);
      const lead = heading + (order % 3 === 0 ? 0 : group % 2 ? -.52 : .52);
      for (let i = 0; i < 16; i++) {
        const angle = lead + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * .09;
        const range = 840 + ((group + i) % 4) * 96;
        const p = { x: player.x + Math.cos(angle) * range, y: player.y + Math.sin(angle) * range };
        if (!free(p)) continue;
        taken.push({ ...p, radius });
        return p;
      }
    }
    let best = Infinity, point: Point | undefined;
    for (const hatch of geometry.breaches) {
      const range = distance(hatch, player);
      if (range < 610 ** 2) continue;
      const score = distance(hatch, from) + Math.max(0, range - 1024 ** 2);
      if (score >= best) continue;
      for (let i = 0; i <= 24; i++) {
        const p = ingressCandidate(hatch.x, hatch.y, i);
        if (!free(p)) continue;
        best = score;
        point = p;
        break;
      }
    }
    // At saturation the outermost aisles are guaranteed free of solid cover.
    if (!point) {
      const consider = (p: Point) => {
        const score = distance(p, from);
        if (score < best && free(p)) { point = p; best = score; }
      };
      for (let x = b.x + 48; x <= b.x + b.width - 48; x += 72) {
        consider({ x, y: b.y + 48 });
        consider({ x, y: b.y + b.height - 48 });
      }
      for (let y = b.y + 192; y <= b.y + b.height - 192; y += 72) {
        consider({ x: b.x + 48, y });
        consider({ x: b.x + b.width - 48, y });
      }
    }
    if (point) taken.push({ ...point, radius });
    return point;
  };
}

export class InfiniteWorld {
  readonly node: RunNode & { arena: RoomTemplate };
  tiles: readonly InfiniteTile[];
  geometry: ExpeditionGeometry;
  get current() { return this.tiles[4]; }

  constructor(private readonly seed: number) {
    this.tiles = initialInfiniteTiles(seed);
    this.node = entryNode(seed, this.tiles);
    this.geometry = createRoomTemplateGeometry(this.node.arena, this.node.id);
  }

  update(player: Point): boolean {
    // A turn or dodge along the seam must not repeatedly rebuild navigation
    // and repaint three floors. The neighboring aisle is always loaded.
    const inset = 96;
    const { x, y } = this.current;
    const col = player.x < x - inset || player.x >= x + INFINITE_TILE_WIDTH + inset
      ? Math.floor(player.x / INFINITE_TILE_WIDTH) : this.current.col;
    const row = player.y < y - inset || player.y >= y + INFINITE_TILE_HEIGHT + inset
      ? Math.floor(player.y / INFINITE_TILE_HEIGHT) : this.current.row;
    if (this.current.col === col && this.current.row === row) return false;
    this.tiles = windowAt(this.seed, col, row, this.tiles);
    this.geometry = createRoomTemplateGeometry(windowTemplate(this.seed, this.tiles), this.node.id, this.tiles[0]);
    return true;
  }
}
