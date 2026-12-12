import type { Color, IUniform, Vector3, WebGLRenderer } from 'three';

type Point = { position: Vector3; color: Color; distance: number };
type LightUniform<T> = IUniform<T> & { needsUpdate?: boolean };
type Ranges = { frame: number; cells: Uint32Array };
const ranges = new WeakMap<Point[], Ranges>();

// Each word holds 16 X bits and 16 Y bits. Cover the whole projection of
// the light sphere on each view axis, including its partially covered bins.
// The outer bins extend to infinity, so this also works beyond the grid.
function mark(cells: Uint32Array, center: number, radius: number, bit: number): void {
  const first = Math.max(0, Math.min(31, Math.floor(center - radius) + 16));
  const last = Math.max(0, Math.min(31, Math.floor(center + radius) + 16));
  for (let i = first; i <= last; i++) cells[i] |= bit;
}

/** Read Three's view-space light array at uniform upload, after light sorting
 * and camera transforms. Share one 128-byte table across the entire view. */
export function pointLightRanges(renderer: WebGLRenderer, lights: LightUniform<Point[]>): LightUniform<Uint32Array> {
  return {
    get needsUpdate() { return lights.needsUpdate; },
    get value() {
      const points = lights.value;
      let state = ranges.get(points);
      if (!state) {
        state = {frame: -1, cells: new Uint32Array(32)};
        ranges.set(points, state);
      }
      if (state.frame !== renderer.info.render.frame) {
        state.frame = renderer.info.render.frame;
        state.cells.fill(0);
        for (let i = 0; i < points.length; i++) {
          const {position, distance, color} = points[i];
          if (color.r === 0 && color.g === 0 && color.b === 0) continue;
          // Keep the original fragment cutoff's rounding margin. A zero
          // cutoff denotes an unbounded light in Three.
          const radius = distance > 0 ? distance * 1.001 + .002 : Infinity;
          mark(state.cells, position.x, radius, 1 << i);
          mark(state.cells, position.y, radius, 1 << (i + 16));
        }
      }
      return state.cells;
    },
  };
}

export const pointRangeShader = /* glsl */ `
  uniform highp uint pointRange[32];
  int firstPoint(highp uint slots) {
    // GLSL ES 3.00 lacks findLSB. The isolated bit is an exact power of
    // two, so its float exponent yields the original light index.
    highp uint bit = slots & (~slots + 1u);
    return (floatBitsToInt(float(bit)) >> 23) - 127;
  }
`;
