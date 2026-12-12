import type { Point, Rect, RoomTemplate, RunNode, TemplateId } from '../roguelike/types';
import { openingRoll } from '../waves/authoredEncounters';

const DECKS = [
  ['freight-crossing', 'Freight'],
  ['pump-ring', 'Coolant'],
  ['cold-aisle', 'Cryo'],
  ['security-lock', 'Security'],
  ['power-conduits', 'Power'],
  ['quarantine-cross', 'Quarantine'],
  ['hive-approach', 'Infested'],
] as const satisfies readonly (readonly [TemplateId, string])[];
const PLANS = ['Concourse', 'Switchback', 'Ring', 'Junction'] as const;

const RIM = 208;
const LANE = 144;
const snap = (n: number) => Math.round(n / 8) * 8;

/** A private stream keeps map generation independent of combat and draft rolls. */
export function createInfiniteArena(seed: number): RunNode & { arena: RoomTemplate } {
  const arenaSeed = seed >>> 0;
  let roll = 0;
  const pick = (count: number) => openingRoll(arenaSeed, roll++, 0xdec4) % count;
  const [id, deck] = DECKS[pick(DECKS.length)];
  const plan = PLANS[pick(PLANS.length)];
  // Stay within the native 80 × 45 navigation grid, including its half-cell margins.
  const width = 1792 + 64 * pick(7), height = 1216 + 64 * pick(4);
  const spawn = { x: width / 2, y: height / 2 };
  const bevel = () => 64 + 16 * pick(7);
  const nw = bevel(), ne = bevel(), se = bevel(), sw = bevel();
  const boundary: Point[] = [
    { x: nw, y: 0 }, { x: width - ne, y: 0 },
    { x: width, y: ne }, { x: width, y: height - se },
    { x: width - se, y: height }, { x: sw, y: height },
    { x: 0, y: height - sw }, { x: 0, y: nw },
  ];
  // Clockwise hatches. Leave a full ±56 ingress step plus a large body clear.
  const breaches: Point[] = [];
  const long = 3 + pick(2), short = 2 + pick(2);
  const station = (span: number, i: number, n: number) =>
    snap(span * (i + .84 + pick(9) / 25) / (n + 1));
  for (let i = 0; i < long; i++) breaches.push({ x: station(width, i, long), y: 80 });
  for (let i = 0; i < short; i++) breaches.push({ x: width - 80, y: station(height, i, short) });
  for (let i = 0; i < long; i++) breaches.push({ x: width - station(width, i, long), y: height - 80 });
  for (let i = 0; i < short; i++) breaches.push({ x: 80, y: height - station(height, i, short) });

  // Every island has its own continuous bypass. The expanded rectangles cannot
  // touch each other or the hull, so no combination can enclose a pocket.
  const obstacles: Rect[] = [];
  const gap = (a: Rect, b: Rect) => Math.max(
    a.x - b.x - b.width, b.x - a.x - a.width,
    a.y - b.y - b.height, b.y - a.y - a.height,
  );
  const place = (dx: number, dy: number, w: number, h: number) => {
    const x = snap(Math.max(RIM, Math.min(width - RIM - w, spawn.x + dx - w / 2)));
    const y = snap(Math.max(RIM, Math.min(height - RIM - h, spawn.y + dy - h / 2)));
    const r = { x, y, width: w, height: h };
    if (gap(r, { ...spawn, width: 0, height: 0 }) < 184 || obstacles.some(o => gap(r, o) < LANE)) return;
    obstacles.push(Object.freeze(r));
  };
  const clearance = () => 184 + 8 * pick(5);
  const rail = () => 216 + 16 * pick(7), beam = () => 80 + 8 * pick(5);
  const flip = pick(2) ? 1 : -1;
  if (plan === 'Concourse') {
    // Broad through-fire along the spine, with two lengths of cover per flank.
    for (const x of [-1, 1]) for (const y of [-1, 1]) {
      const w = rail(), h = beam();
      place(x * (88 + 8 * pick(9) + w / 2), y * (clearance() + h / 2), w, h);
    }
  } else if (plan === 'Switchback') {
    // Alternating long banks reward crossing behind the pursuing pack.
    for (const side of [-1, 1]) {
      const w = beam();
      place(side * (width * .34 + 8 * pick(5)), side * flip * (128 + 8 * pick(9)), beam(), rail() + 72);
      place(side * (clearance() + w / 2), -side * flip * (96 + 8 * pick(9)), w, rail() + 72);
    }
  } else if (plan === 'Ring') {
    // Four offset tangents leave diagonal exits around the central carousel.
    for (const side of [-1, 1]) {
      const w = beam(), h = beam();
      place(side * flip * (80 + 8 * pick(6)), side * (clearance() + h / 2), rail(), h);
      place(side * (240 + 8 * pick(7) + w / 2), -side * flip * (128 + 8 * pick(6)), w, rail());
    }
  } else {
    // Long sightlines on both axes with a close shelter in each quadrant.
    for (const side of [-1, 1]) for (const end of [-1, 1]) {
      const size = 120 + 8 * pick(6);
      place(side * (clearance() + size / 2), end * (88 + 8 * pick(9) + size / 2), size, size);
    }
  }
  // Fill the leftover bays independently, preserving the plan's main route.
  const target = 8 + pick(4);
  for (let attempt = 0; attempt < 96 && obstacles.length < target; attempt++) {
    const x = pick(width) - spawn.x, y = pick(height) - spawn.y;
    if (plan === 'Concourse' && Math.abs(y) < 280) continue;
    if (plan === 'Junction' && (Math.abs(x) < 280 || Math.abs(y) < 180)) continue;
    const length = 120 + 16 * pick(6), depth = beam();
    if (pick(2)) place(x, y, length, depth);
    else place(x, y, depth, length);
  }
  const arena: RoomTemplate = Object.freeze({
    id, arenaSeed, name: deck + ' ' + plan, width, height,
    // Infinite has no exit. The shared geometry still needs a legal reference point.
    spawn: Object.freeze(spawn), exit: spawn, obstacles: Object.freeze(obstacles),
    boundary: Object.freeze(boundary.map(p => Object.freeze(p))),
    breaches: Object.freeze(breaches.map(p => Object.freeze(p))),
  });
  return Object.freeze({
    id: 'infinite-' + arenaSeed, depth: 0, kind: 'combat', templateId: id,
    next: Object.freeze([]), reward: 'upgrade', arena,
  });
}
