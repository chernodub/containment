import * as T from 'three';
import type { Point } from '../../game/roguelike/types';
import { airspace, clipExpeditionLane, type ExpeditionGeometry } from '../../game/world/expeditionGeometry';
import { UNIT } from './types';

const BINS = 512;
const ROWS = 17;
const SCALE = BINS / (2 * Math.PI);
const X = Float32Array.from({ length: BINS }, (_, i) => Math.cos(i / SCALE));
const Y = Float32Array.from({ length: BINS }, (_, i) => Math.sin(i / SCALE));

/**
 * Project airspace edges onto a radial depth texture. Row zero follows the
 * marine's overdrive. Each stationary field or burst holds a fixed origin
 * even if the marine moves. No extra scene pass.
 */
export class CasterVisibility {
  private readonly depth = new Uint8Array(BINS * ROWS).fill(255);
  readonly texture = new T.DataTexture(this.depth, BINS, ROWS, T.RedFormat);
  readonly origins = new Float32Array(ROWS * 3);
  readonly casterOrigin = this.origins.subarray(0, 3);
  private readonly retire = new Float64Array(ROWS);
  private offset = 0;
  private geometry?: ExpeditionGeometry;
  private casterX = 0;
  private casterY = 0;
  private casterRadius = 0;
  private x = 0;
  private y = 0;
  private range = 0;

  constructor() {
    this.texture.name = 'ability-cover';
    this.texture.wrapS = T.RepeatWrapping;
    this.texture.minFilter = this.texture.magFilter = T.LinearFilter;
    this.texture.needsUpdate = true;
  }

  setRoom(room?: ExpeditionGeometry): void {
    const geometry = room && airspace(room);
    if (geometry === this.geometry) return;
    this.clear();
    this.geometry = geometry;
  }

  update(x: number, y: number, radius: number): void {
    if (!this.geometry || radius <= 0) return;
    if (x === this.casterX && y === this.casterY && radius === this.casterRadius) return;
    this.casterX = x;
    this.casterY = y;
    this.casterRadius = radius;
    this.project(this.geometry, 0, x, y, radius);
  }

  /** Resolve the visible length of a straight stroke in render metres.
   * Pierced targets are still taken from the native link event. */
  clearLength(x: number, z: number, fx: number, fz: number, length: number): number {
    if (!this.geometry) return length;
    const from = { x: x * UNIT, y: z * UNIT };
    const to = { x: from.x + fx * length * UNIT, y: from.y + fz * length * UNIT };
    const { point, blocked } = clipExpeditionLane(this.geometry, from, to, 0);
    return blocked ? Math.hypot(point.x - from.x, point.y - from.y) / UNIT : length;
  }

  /** One snapshot per impact, shared by the shell, dust and scorch. Renew
   * it for a live pool of fuel without recomputing or uploading the map. */
  burst(x: number, z: number, radius: number, time: number): number {
    if (!this.geometry || radius < 1) return 0;
    const ox = Math.fround(x), oz = Math.fround(z), scale = Math.fround(1 / (radius * 1.3));
    let free = 0;
    for (let i = 1; i < ROWS; i++) {
      if (this.origins[i*3] === ox && this.origins[i*3+1] === oz && this.origins[i*3+2] === scale) {
        this.retire[i] = time + 1.05;
        return i;
      }
      if (!free && time >= this.retire[i]) free = i;
    }
    if (!free) return 0;
    this.retire[free] = time + 1.05;
    this.project(this.geometry, free, x * UNIT, z * UNIT, radius * UNIT);
    return free;
  }

  /** Seat large solids on the same side of cover as their floor effect. */
  contains(row: number, x: number, z: number): boolean {
    if (!row) return true;
    const dx = x - this.origins[3*row], dz = z - this.origins[3*row+1];
    return Math.hypot(dx,dz) < this.distance(row, Math.atan2(dz,dx));
  }

  distance(row: number, angle: number): number {
    if (!row) return Infinity;
    const bin = Math.round(angle*SCALE) & (BINS-1);
    return this.depth[row*BINS+bin] / (255*this.origins[3*row+2]);
  }

  private project(geometry: ExpeditionGeometry, row: number, x: number, y: number, radius: number): void {
    const range = radius * 1.3;
    this.x = x;
    this.y = y;
    this.range = range;
    this.offset = row * BINS;
    this.origins[row*3] = x / UNIT;
    this.origins[row*3+1] = y / UNIT;
    this.origins[row*3+2] = UNIT / range;
    this.depth.fill(255, this.offset, this.offset+BINS);
    const { bounds } = geometry;
    const l = bounds.x-x, t = bounds.y-y, r = l+bounds.width, b = t+bounds.height;
    this.edge(l,t,r,t); this.edge(r,t,r,b); this.edge(r,b,l,b); this.edge(l,b,l,t);
    if (!geometry.streaming) {
      if (geometry.boundary) this.polygon(geometry.boundary);
      if (geometry.voids) for (const hole of geometry.voids) this.polygon(hole);
    }
    for (const b of geometry.blockers) {
      const left = b.x - x, right = left + b.width;
      const top = b.y - y, bottom = top + b.height;
      if (left > range || right < -range || top > range || bottom < -range) continue;
      // Only faces on the near side of a rectangle can stop a ray.
      if (left > 0) this.edge(left, top, left, bottom);
      if (right < 0) this.edge(right, bottom, right, top);
      if (top > 0) this.edge(right, top, left, top);
      if (bottom < 0) this.edge(left, bottom, right, bottom);
    }
    this.texture.needsUpdate = true;
  }

  private polygon(points: readonly Point[]): void {
    let prev = points[points.length - 1];
    for (const p of points) {
      this.edge(prev.x - this.x, prev.y - this.y, p.x - this.x, p.y - this.y);
      prev = p;
    }
  }

  private edge(ax: number, ay: number, bx: number, by: number): void {
    const r = this.range;
    if (Math.min(ax,bx) > r || Math.max(ax,bx) < -r || Math.min(ay,by) > r || Math.max(ay,by) < -r) return;
    const cross = ax*by - ay*bx;
    if (Math.abs(cross) < 1e-6) return;
    const a = Math.atan2(ay, ax) * SCALE, b = Math.atan2(by, bx) * SCALE;
    const begin = cross > 0 ? a : b;
    let end = cross > 0 ? b : a;
    if (end < begin) end += BINS;
    const dx = bx - ax, dy = by - ay;
    const scaled = cross * 255 / r;
    for (let i = Math.ceil(begin); i <= end; i++) {
      const bin = i & (BINS - 1);
      const index = this.offset + bin;
      const d = scaled / (X[bin]*dy - Y[bin]*dx);
      if (d >= 0 && d < this.depth[index]) this.depth[index] = Math.round(d);
    }
  }

  clear(): void {
    this.geometry = undefined;
    this.casterRadius = 0;
    this.origins.fill(0);
    this.retire.fill(0);
  }
  dispose(): void { this.clear(); this.texture.dispose(); }
}

export const FIELD_VISIBILITY = /* glsl */ `
uniform sampler2D casterCover;
uniform vec3 fieldOrigins[${ROWS}];
float fieldCoverage(vec2 worldXZ, int row){
  vec3 origin = fieldOrigins[row];
  vec2 rel = (worldXZ-origin.xy)*origin.z;
  float r = length(rel);
  if(r < .001) return 1.;
  float u = atan(rel.y,rel.x)/6.2831853 + ${.5 / BINS};
  float v = (float(row)+.5)/${ROWS}.;
  vec3 stop = vec3(texture2D(casterCover,vec2(u,v)).r,
                   texture2D(casterCover,vec2(u-${3.5 / BINS},v)).r,
                   texture2D(casterCover,vec2(u+${3.5 / BINS},v)).r);
  // Feather the visible side of a shadow. Neighbouring open rays cannot
  // make the damaging deck reappear on the other side of a wall.
  vec3 visible = 1.-smoothstep(stop-.075,stop+.007,vec3(r));
  float corner = smoothstep(.018,.19,stop.x-min(stop.y,stop.z));
  return visible.x*(1.-.44*corner*(1.-min(visible.y,visible.z)));
}
`;
