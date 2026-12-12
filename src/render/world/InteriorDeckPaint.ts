import {Color} from 'three';
import {partition, type ShipPlan} from '../../game/roguelike/shipArchitecturePlan';
import type {Point, RoomTemplate} from '../../game/roguelike/types';
import {INTERIOR_PROFILES} from './RoomInteriorProfiles';
import {buildAct1InteriorInlay} from './RoomInteriorAct1';
import {buildAct2InteriorInlay} from './RoomInteriorAct2';

/** Flush artwork shares the room's mipmapped wear map. Strokes composite in
 * author order, including at crossings. They never enter the depth buffer. */
export class InteriorDeckPaint {
  constructor(private readonly context: CanvasRenderingContext2D, private readonly base: Color) {}

  private pigment(color: Color): string {
    // The wear shader treats sRGB #999 as neutral. Encode the change from the
    // room's steel, keeping the original plate lighting and normal underneath.
    const channel = (value: number, base: number) =>
      Math.round(153 + 78 * Math.tanh((value - base) / (base + .05)));
    return `rgb(${channel(color.r, this.base.r)},${channel(color.g, this.base.g)},${channel(color.b, this.base.b)})`;
  }

  polygon(points: readonly Point[], color: Color) {
    const c = this.context;
    c.beginPath();
    for (const p of points) c.lineTo(p.x, p.y);
    c.closePath();
    c.fillStyle = this.pigment(color);
    c.fill();
  }

  strip(a: Point, b: Point, width: number, color: Color) {
    const c = this.context;
    c.beginPath();
    c.moveTo(a.x, a.y);
    c.lineTo(b.x, b.y);
    c.lineWidth = width;
    c.strokeStyle = this.pigment(color);
    c.stroke();
  }
}

/** Only jamb-supported openings get the broad double row of hatch marks.
 * A wide mouth with two travel lanes still has just one threshold. */
function paintThresholds(c: CanvasRenderingContext2D, t: RoomTemplate, plan: ShipPlan) {
  const edges = [t.boundary ?? partition(0, 0, t.width, t.height), ...t.voids ?? [],
    ...t.obstacles.map(r => partition(r.x, r.y, r.width, r.height))];
  const touchesConstruction = (p: Point) => edges.some(polygon => polygon.some((a, i) => {
    const b = polygon[(i + 1) % polygon.length], dx = b.x - a.x, dy = b.y - a.y;
    const lengthSq = dx * dx + dy * dy;
    const f = lengthSq ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSq)) : 0;
    return Math.hypot(p.x - a.x - dx * f, p.y - a.y - dy * f) < 4;
  }));
  const mouths = plan.apertures ?? plan.openings.filter(o => touchesConstruction(o.from) || touchesConstruction(o.to));
  for (const {from, to} of mouths) {
    const dx = to.x - from.x, dy = to.y - from.y, length = Math.hypot(dx, dy);
    if (!length) continue;
    c.save();
    c.translate(from.x, from.y);
    c.rotate(Math.atan2(dy, dx));
    c.fillStyle = '#838788';
    c.fillRect(0, -12.8, length, 25.6);
    c.fillStyle = '#929494';
    c.fillRect(0, -11.8, length, 23.6);
    c.fillStyle = '#b7ab82';
    const pitch = length / 11;
    for (const y of [-11.4, 7.7]) for (let i = 0; i < 11; i++) {
      const x = (i + .18) * pitch;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + pitch * .35, y);
      c.lineTo(x + pitch * .60, y + 3.7);
      c.lineTo(x + pitch * .25, y + 3.7);
      c.fill();
    }
    c.restore();
  }
  c.strokeStyle = '#797f80';
  c.lineWidth = 4.5;
  for (const {from, to} of plan.openings) {
    c.beginPath();
    c.moveTo(from.x, from.y);
    c.lineTo(to.x, to.y);
    c.stroke();
  }
}

/** The sole receivers are the hull-clipped, mutually exclusive zone meshes.
 * No decal can bridge a void, solid or machinery reservation. */
export function paintInteriorDeck(c: CanvasRenderingContext2D, t: RoomTemplate, plan: ShipPlan) {
  const id = t.id, profile = INTERIOR_PROFILES[id];
  if (!profile) return;
  const base = new Color(profile.deck), trim = new Color(profile.trim);
  const chart = new InteriorDeckPaint(c, base);
  c.save();
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';
  const border = base.clone().lerp(trim, .26);
  for (const {outline} of plan.spaces) {
    for (let i = 0; i < outline.length; i++) {
      chart.strip(outline[i], outline[(i + 1) % outline.length], 2.8, border);
    }
  }
  paintRoomInlay(id, plan, chart, base, trim);
  paintThresholds(c, t, plan);
  c.restore();
}

function paintRoomInlay(id: string, plan: ShipPlan, chart: InteriorDeckPaint, base: Color, trim: Color) {
  if (buildAct1InteriorInlay(id, plan, chart, base, trim) || buildAct2InteriorInlay(id, plan, chart, base, trim)) return;
  const a = plan.arena, ink = base.clone().lerp(trim, .12), dark = base.clone().multiplyScalar(.67);
  if (id === 'diagnostic-gallery') {
    for (const side of [-1, 1]) {
      chart.strip({ x: a.x - 240, y: a.y + side * 106 }, { x: a.x + 240, y: a.y + side * 106 }, 12, dark);
      for (let n = -3; n <= 3; n++)
        chart.strip({ x: a.x + n * 62, y: a.y + side * 99 }, { x: a.x + n * 62, y: a.y + side * 111 }, 2, ink);
    }
    const trace = [[-182, 4], [-124, 4], [-110, -12], [-90, 19], [-67, -40], [-42, 34], [-20, 4], [66, 4], [83, -14], [102, 4], [182, 4]];
    for (let n = 1; n < trace.length; n++)
      chart.strip({ x: a.x + trace[n - 1][0], y: a.y + trace[n - 1][1] }, { x: a.x + trace[n][0], y: a.y + trace[n][1] }, 2.3, ink);
  } else if (id === 'crew-checkpoint') {
    const paint = new Color(0xa38e43), black = new Color(0x28353b);
    for (const dy of [-132, 132])
      for (let n = -4; n <= 4; n++) {
        const x = a.x + n * 47;
        chart.polygon([{ x: x - 19, y: a.y + dy - 7 }, { x: x + 10, y: a.y + dy - 7 }, { x: x + 21, y: a.y + dy + 7 }, { x: x - 8, y: a.y + dy + 7 }], n % 2 ? paint : black);
      }
    for (const x of [a.x - 136, a.x + 136]) {
      chart.strip({ x, y: a.y - 62 }, { x, y: a.y + 62 }, 4, dark);
      chart.polygon([{ x: x - 10, y: a.y - 25 }, { x: x + 8, y: a.y }, { x: x - 10, y: a.y + 25 }], new Color(0x708780));
    }
  } else {
    for (const dy of [-106, 106])
      chart.strip({ x: a.x - 230, y: a.y + dy }, { x: a.x + 230, y: a.y + dy }, 16, dark);
    for (let n = 0; n < 8; n++) {
      const angle = n * Math.PI / 4;
      const p = { x: a.x + 130 * Math.cos(angle), y: a.y + 130 * Math.sin(angle) }, q = { x: a.x + 130 * Math.cos(angle + .49), y: a.y + 130 * Math.sin(angle + .49) };
      chart.strip(p, q, 3, ink);
      chart.polygon(partition(p.x - 4, p.y - 4, 8, 8), dark);
    }
  }
}
