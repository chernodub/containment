import * as T from 'three';
import { worldMarkerMaterial } from './MarkerArt';

/** A pressure-sensitive stroke. The darker heel, saturated body and narrow
 * glint share edges. Widths are in metres, including in perspective. */
const ACROSS = [-1.28, -.41, -.23, -.095, .115, .36, 1.04];
const COVERAGE = [0, .46, .97, 1, .96, .52, 0];
const STRIDE = ACROSS.length;

function ink(shade: number, body: number, glint: number) {
  const edge = new T.Color(shade);
  const mid = new T.Color(body).multiplyScalar(1.39);
  const peak = new T.Color(glint).multiplyScalar(2.12);
  return [mid, edge, mid, peak, mid.clone().lerp(peak, .36), mid, mid];
}
export const JADE = ink(0x064d56, 0x31f5ba, 0xeefffa);
export const STORM = ink(0x402071, 0xb075ff, 0xf2eaff);
export const RIME = ink(0x16458b, 0x60dcff, 0xe9ffff);
export const COAL = ink(0x902012, 0xff7c10, 0xfff0ab);
export const BRASS = ink(0x7d3619, 0xffb131, 0xfff8d3);
export type Ink = ReturnType<typeof ink>;

/**
 * One dynamic mesh for all moving strokes in a pass. Stroke lengths and
 * directions can change every frame as enemies walk, turn and die. Only the
 * used prefix is uploaded. All scratch space is part of the owning pool.
 */
export class LiveBrush {
  private readonly position: T.BufferAttribute;
  private readonly color: T.BufferAttribute;
  private readonly index: T.BufferAttribute;
  readonly mesh = new T.Mesh(new T.BufferGeometry(), worldMarkerMaterial());
  private readonly knots = new Float32Array(193 * 5);
  private readonly facing = new T.Vector3();
  private readonly side = new T.Vector3();
  private readonly previous = new T.Vector3();
  private readonly tangent = new T.Vector3();
  private cursor = 0;
  private vertices = 0;
  private indices = 0;

  constructor(scene: T.Object3D, sections: number, order: number) {
    const capacity = sections * STRIDE;
    this.position = new T.BufferAttribute(new Float32Array(capacity * 3), 3).setUsage(T.DynamicDrawUsage);
    this.color = new T.BufferAttribute(new Float32Array(capacity * 4), 4).setUsage(T.DynamicDrawUsage);
    this.index = new T.BufferAttribute(new Uint16Array(sections * (STRIDE - 1) * 6), 1).setUsage(T.DynamicDrawUsage);
    this.mesh.geometry.setAttribute('position', this.position);
    this.mesh.geometry.setAttribute('color', this.color);
    this.mesh.geometry.setIndex(this.index);
    this.mesh.geometry.setDrawRange(0, 0);
    this.mesh.visible = this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
    scene.add(this.mesh);
  }

  /** Deck reflections face up. Airborne strokes follow the camera. */
  begin(camera?: T.Camera) {
    if (camera) this.facing.setFromMatrixColumn(camera.matrixWorld, 2);
    else this.facing.set(0, 1, 0);
    this.indices = this.vertices = this.cursor = 0;
  }

  knot(x: number, y: number, z: number, width: number, pressure = 1) {
    const k = this.cursor;
    this.knots[k] = x;
    this.knots[k + 1] = y;
    this.knots[k + 2] = z;
    this.knots[k + 3] = width;
    this.knots[k + 4] = pressure;
    this.cursor += 5;
    return this;
  }

  paint(ink: Ink, alpha: number) {
    const path = this.knots, end = this.cursor;
    this.cursor = 0;
    if (end < 10 || alpha < .003 || this.vertices + end / 5 * STRIDE > this.position.count) return;
    for (let k = 0; k < end; k += 5) {
      const a = Math.max(0, k - 5), b = Math.min(end - 5, k + 5);
      const dir = this.tangent.set(path[b] - path[a], path[b + 1] - path[a + 1], path[b + 2] - path[a + 2]);
      this.side.crossVectors(this.facing, dir);
      if (this.side.lengthSq() < 1e-8) this.side.set(1, 0, 0);
      if (k && this.previous.dot(this.side) < 0) this.side.negate();
      this.previous.copy(this.side.normalize());
      const opacity = path[k + 4] * alpha;
      for (let j = 0; j < STRIDE; j++) {
        const d = path[k + 3] * ACROSS[j], color = ink[j], v = this.vertices++;
        this.position.setXYZ(v, path[k] + this.side.x * d, path[k + 1] + this.side.y * d, path[k + 2] + this.side.z * d);
        this.color.setXYZW(v, color.r, color.g, color.b, opacity * COVERAGE[j]);
        if (j && k) {
          this.index.setXYZ(this.indices, v - STRIDE - 1, v - STRIDE, v);
          this.index.setXYZ(this.indices + 3, v - STRIDE - 1, v, v - 1);
          this.indices += 6;
        }
      }
    }
  }

  /** A flying spark. Wide leading tip with a longer, transparent tail. */
  spark(ink: Ink, alpha: number, x: number, y: number, z: number,
    dx: number, dy: number, dz: number, width: number) {
    this.knot(x - dx, y - dy, z - dz, 0, 0)
      .knot(x - .44 * dx, y - .44 * dy, z - .44 * dz, width * .51, .76)
      .knot(x - .17 * dx, y - .17 * dy, z - .17 * dz, width * .71)
      .knot(x, y, z, 0).paint(ink, alpha);
  }

  private send(attribute: T.BufferAttribute, length: number) {
    attribute.clearUpdateRanges();
    attribute.addUpdateRange(0, length);
    attribute.needsUpdate = true;
  }

  finish() {
    this.mesh.visible = this.indices > 0;
    if (!this.mesh.visible) return;
    this.mesh.geometry.setDrawRange(0, this.indices);
    this.send(this.position, this.vertices * 3);
    this.send(this.color, this.vertices * 4);
    this.send(this.index, this.indices);
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
