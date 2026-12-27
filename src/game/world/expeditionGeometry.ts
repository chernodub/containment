import {shipInteriorFurnishings} from '../roguelike/shipInteriorFurnishings';
import type { Point, Rect, RoomTemplate, RunNode } from '../roguelike/types';
import { ROOM_TEMPLATES } from '../roguelike/roomTemplates';
import type { FacilityBreach, QueenArena } from './facilityLayout';
import { segmentIntersectsRect } from '../input/aimAssist';
import {clearPolygonTopology} from './polygonGeometry';
import {paritySafeVoids} from './voidParity';

export type ExpeditionGeometry = Readonly<{
  /** Seamless rectangular floor with a movable origin and wide cover lanes. */
  streaming?: boolean;
  bounds: Rect;
  boundary?: readonly Point[];
  voids?: readonly (readonly Point[])[];
  /** The same room for anything in flight. Only set when the deck has open pits. */
  airspace?: ExpeditionGeometry;
  blockers: readonly Rect[];
  boundaryWalls: readonly Rect[];
  breaches: readonly FacilityBreach[];
  playerSpawn: Point;
  exitPoint: Point;
  bossSpawn: Point;
  queenArena: QueenArena;
}>;

/** Local reinforcements search the hatch center followed by 24 spiral samples. */
export function ingressCandidate(x:number,y:number,index:number):Point {
  const distance=index?20+Math.sqrt(index)*18:0;
  return {x:x+Math.cos(index*2.399)*distance,y:y+Math.sin(index*2.399)*distance};
}

/** Collision for shots, which cross open pits that stop feet. */
export const airspace = (geometry: ExpeditionGeometry): ExpeditionGeometry => geometry.airspace ?? geometry;

/** Where an enemy first stands on the deck after coming through a hatch. */
export function hatchLanding({x, y, facing}: Pick<FacilityBreach, 'x' | 'y' | 'facing'>): Point {
  const distance = 56;
  switch (facing) {
    case 'north': return {x, y: y - distance};
    case 'south': return {x, y: y + distance};
    case 'east': return {x: x + distance, y};
    case 'west': return {x: x - distance, y};
  }
}

/** Perimeter solids sit outside authored bounds, preserving authored clearance. */
export function createExpeditionGeometry(node: RunNode): ExpeditionGeometry {
  return createRoomTemplateGeometry(expeditionTemplate(node),node.id);
}

/** Streamed plans already have world-space contents. Their bounds follow the
 * loaded window, while authored story plans keep their fixed (0, 0) origin. */
export function createRoomTemplateGeometry(template:RoomTemplate,nodeId:string,origin?:Point):ExpeditionGeometry {
  const { width, height } = template;
  const x = origin?.x ?? 0, y = origin?.y ?? 0;
  const bounds = Object.freeze({ x, y, width, height });
  const boundaryWalls = Object.freeze([
    { x: x - 32, y: y - 32, width: width + 64, height: 32 },
    { x: x - 32, y: y + height, width: width + 64, height: 32 },
    { x: x - 32, y, width: 32, height },
    { x: x + width, y, width: 32, height },
  ].map(rect => Object.freeze(rect)));
  const bossSpawn = Object.freeze({ x: x + width / 2, y: y + height / 2 });
  const breaches: readonly FacilityBreach[] = Object.freeze(template.breaches.map((point, index) => Object.freeze({
    ...point, id: `${nodeId}:breach-${index}`, unlockWave: 0,
    // Existing HordeRuntime adds a 56-unit inward offset. All corners face inward.
    facing: point.facing ?? (point.x < bossSpawn.x ? 'east' as const : 'west' as const),
  })));
  const streaming = template.arenaSeed !== undefined;
  const furnishings = streaming ? [] : shipInteriorFurnishings(template).flatMap(f => f.colliders);
  const layout = {
    streaming, bounds, boundaryWalls, blockers: Object.freeze([...boundaryWalls, ...template.obstacles,...(template.incidentObstacles??[]), ...furnishings]),
    boundary: template.boundary,
    breaches, playerSpawn: template.spawn, exitPoint: template.exit, bossSpawn,
    queenArena: Object.freeze({ ...bounds, roomId: nodeId, safeCenter: bossSpawn, safeRadius: 180 }),
  };
  const open: ExpeditionGeometry = Object.freeze({...layout, voids: paritySafeVoids(template.voids)});
  if (!streaming) prepareClearance(open);
  if (!template.pits?.length) return open;
  const geometry = Object.freeze({
    ...layout, airspace: open, voids: paritySafeVoids(Object.freeze([...template.voids ?? [], ...template.pits])),
  });
  if (!streaming) prepareClearance(geometry);
  return geometry;
}

// Nearby short steps can share one exact occupancy check. A disc is convex,
// so containing both endpoint discs also contains the entire swept capsule.
// The grid only chooses a centre to try. A miss always uses the exact sweep.
const SPACING = 32, CLEARANCE = 56;
const clearance = new WeakMap<ExpeditionGeometry, {cols: number; cells: Int8Array}>();
const frozenPolygon = (polygon: readonly Point[]) => Object.isFrozen(polygon) && polygon.every(Object.isFrozen);

function prepareClearance(geometry: ExpeditionGeometry): void {
  const {bounds, boundary, voids, blockers} = geometry;
  if ((boundary && !frozenPolygon(boundary)) || (voids && (!Object.isFrozen(voids) || !voids.every(frozenPolygon)))
    || !blockers.every(Object.isFrozen)) return;
  const cols = Math.ceil(bounds.width / SPACING) + 1, rows = Math.ceil(bounds.height / SPACING) + 1;
  if (cols > 0 && rows > 0 && cols * rows <= 65536) {
    clearance.set(geometry, {cols, cells: new Int8Array(cols * rows)});
  }
}

function insideClearDisc(geometry: ExpeditionGeometry, fx: number, fy: number, tx: number, ty: number, radius: number): boolean {
  const grid = clearance.get(geometry);
  if (!grid) return false;
  const {x, y} = geometry.bounds;
  const col = Math.round((fx - x) / SPACING), row = Math.round((fy - y) / SPACING);
  const index = row * grid.cols + col;
  if (grid.cells[index] < 0) return false;
  const cx = x + col * SPACING, cy = y + row * SPACING;
  // Keep a full unit of slack for edge tolerances and floating-point roundoff.
  const limit = (CLEARANCE - 1 - radius) ** 2;
  if ((tx - cx) ** 2 + (ty - cy) ** 2 > limit || (fx - cx) ** 2 + (fy - cy) ** 2 > limit) return false;
  if (!grid.cells[index]) grid.cells[index] = canOccupyExpedition(geometry, {x: cx, y: cy}, CLEARANCE) ? 1 : -1;
  return grid.cells[index] > 0;
}

export function canOccupyExpedition(geometry: ExpeditionGeometry, point: Point, radius: number): boolean {
  if (!Number.isFinite(point.x)||!Number.isFinite(point.y)||!Number.isFinite(radius)||radius < 0) return false;
  if (!fitsBounds(geometry.bounds, point.x, point.y, radius)) return false;
  // The streaming boundary is exactly its convex AABB.
  if (!geometry.streaming && !clearPolygonTopology(geometry,point,point,radius)) return false;
  const radiusSquared = radius * radius;
  const blockers = geometry.blockers;
  for (let i = 0; i < blockers.length; i++) {
    if (overlapsBlocker(point, blockers[i], radius, radiusSquared)) return false;
  }
  return true;
}

function fitsBounds(bounds: Rect, x: number, y: number, radius: number): boolean {
  return x - radius >= bounds.x && y - radius >= bounds.y
    && x + radius <= bounds.x + bounds.width && y + radius <= bounds.y + bounds.height;
}

export function overlapsBlocker(point: Point, rect: Rect, radius: number, radiusSquared: number): boolean {
  const dx = point.x - Math.max(rect.x, Math.min(rect.x + rect.width, point.x));
  const dy = point.y - Math.max(rect.y, Math.min(rect.y + rect.height, point.y));
  return radius === 0 ? dx === 0 && dy === 0 : dx * dx + dy * dy < radiusSquared;
}

export function hasClearExpeditionShot(room: ExpeditionGeometry, from: Point, to: Point, support?: Rect): boolean {
  const geometry = airspace(room);
  if (!fitsBounds(geometry.bounds, from.x, from.y, 0) || !fitsBounds(geometry.bounds, to.x, to.y, 0)
    || (!geometry.streaming && !clearPolygonTopology(geometry, from, to))) return false;
  const minX = Math.min(from.x, to.x), maxX = Math.max(from.x, to.x);
  const minY = Math.min(from.y, to.y), maxY = Math.max(from.y, to.y);
  const blockers = geometry.blockers;
  for (let i = 0; i < blockers.length; i++) {
    const rect = blockers[i];
    if (rect.x + rect.width < minX || rect.x > maxX || rect.y + rect.height < minY || rect.y > maxY) continue;
    if (rect !== support && segmentIntersectsRect(from, to, rect)) return false;
  }
  return true;
}

export function canTraverseExpedition(geometry: ExpeditionGeometry, from: Point, to: Point, radius: number, clearanceM = 0): boolean {
  const fx = from.x, fy = from.y, tx = to.x, ty = to.y;
  if (!fitsBounds(geometry.bounds, fx, fy, radius) || !fitsBounds(geometry.bounds, tx, ty, radius)) return false;
  if (!geometry.streaming && radius >= 0 && radius < CLEARANCE - 1 && insideClearDisc(geometry, fx, fy, tx, ty, radius)) return true;
  // The continuous polygon query already checks both endpoints and includes
  // their distances to each nearby edge.
  if (!geometry.streaming && !clearPolygonTopology(geometry, from, to, radius)) return false;
  const minX = Math.min(fx, tx) - radius, maxX = Math.max(fx, tx) + radius;
  const minY = Math.min(fy, ty) - radius, maxY = Math.max(fy, ty) + radius;
  const dx = tx - fx, dy = ty - fy, lengthSquared = dx * dx + dy * dy;
  const radiusSquared = radius * radius;
  const blockers = geometry.blockers;
  for (let i = 0; i < blockers.length; i++) {
    const rect = blockers[i];
    if (rect.x + rect.width < minX || rect.x > maxX || rect.y + rect.height < minY || rect.y > maxY) continue;
    if (rect.coverHeightM !== undefined && clearanceM > rect.coverHeightM) continue;
    if (overlapsBlocker(from, rect, radius, radiusSquared) || overlapsBlocker(to, rect, radius, radiusSquared)
      || segmentIntersectsRect(from, to, rect)) return false;
    // With clear endpoints, the remaining closest pair is a rectangle corner
    // projected onto the sweep. This preserves rounded corners and tangency.
    for (let corner = 0; corner < 4; corner++) {
      const x = rect.x + (corner % 2) * rect.width;
      const y = rect.y + Math.floor(corner / 2) * rect.height;
      const t = lengthSquared ? Math.max(0, Math.min(1, ((x - fx) * dx + (y - fy) * dy) / lengthSquared)) : 0;
      if ((x - fx - t * dx) ** 2 + (y - fy - t * dy) ** 2 < radiusSquared) return false;
    }
  }
  return true;
}

export function expeditionTemplate(node: RunNode): RoomTemplate {
  const template = node.arena ?? ROOM_TEMPLATES[node.templateId];
  if (!template) throw new Error('Unknown expedition room template.');
  return template;
}

/** End of the legal portion of a projectile lane through static geometry. */
export function clipExpeditionLane(geometry: ExpeditionGeometry, from: Point, to: Point, radius: number, blocks?: (from: Point, to: Point, radius: number) => boolean) {
  const traverses = (target: Point) => canTraverseExpedition(geometry, from, target, radius) && !blocks?.(from, target, radius);
  if (traverses(to)) return {point: to, blocked: false};
  let clear = 0, blocked = 1;
  const point = {...from};
  for (let step = 0; step < 12; step++) {
    const t = (clear + blocked) / 2;
    point.x = from.x + (to.x - from.x) * t;
    point.y = from.y + (to.y - from.y) * t;
    if (traverses(point)) clear = t;
    else blocked = t;
  }
  return {point: {x: from.x + (to.x - from.x) * clear, y: from.y + (to.y - from.y) * clear}, blocked: true};
}
