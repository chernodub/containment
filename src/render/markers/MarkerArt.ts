import * as T from 'three';

type Knot = readonly [x: number, y: number, width?: number, color?: number, alpha?: number];

/**
 * Draw the ink, bevel and glints of a marker together. These meshes live in
 * the HUD scene after tone mapping. Layers are painted in index order, never
 * written into world depth. All tessellation is done at pool construction.
 */
export class MarkerArt {
  private readonly positions: number[] = [];
  private readonly colors: number[] = [];
  private readonly indices: number[] = [];
  private readonly sample = new T.Color();

  private vertex(x: number, y: number, color: number, alpha: number) {
    const c = this.sample.setHex(color);
    this.positions.push(x, y, 0);
    this.colors.push(c.r, c.g, c.b, alpha);
  }

  /** A continuous ribbon with a limited mitre. Width and tint can vary at
   * each bend. Shared edge vertices prevent double-alpha knots at corners. */
  stroke(points: readonly Knot[], width: number, color: number, opacity = 1): this {
    const n = points.length;
    if (n < 2) return this;
    const base = this.positions.length / 3;
    const incoming = new T.Vector2(), outgoing = new T.Vector2(), tangent = new T.Vector2();
    for (let i = 0; i < n; i++) {
      const [x, y, w = width, tint = color, a = opacity] = points[i];
      const before = points[(i + n - 1) % n], after = points[(i + 1) % n];
      incoming.set(x - before[0], y - before[1]).normalize();
      outgoing.set(after[0] - x, after[1] - y).normalize();
      if (i === 0 || incoming.lengthSq() === 0) incoming.copy(outgoing);
      if (i === n - 1 || outgoing.lengthSq() === 0) outgoing.copy(incoming);
      tangent.addVectors(incoming, outgoing).normalize();
      if (tangent.lengthSq() === 0) tangent.copy(outgoing);
      const m = .5 * w / Math.max(.54, tangent.dot(outgoing));
      const dx = -tangent.y * m, dy = tangent.x * m;
      this.vertex(x + dx, y + dy, tint, a);
      this.vertex(x - dx, y - dy, tint, a);
      if (i + 1 < n) {
        const k = base + 2 * i, next = k + 2;
        this.indices.push(k, k + 1, next, next, k + 1, next + 1);
      }
    }
    return this;
  }

  finish(): T.BufferGeometry {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new T.Float32BufferAttribute(this.colors, 4));
    geometry.setIndex(this.indices);
    return geometry;
  }
}

/** All camera-facing support glints share one prewarmed vertex colour variant. */
export function markerMaterial(tint = 0xffffff, opacity = 1) {
  return new T.MeshBasicMaterial({
    color: tint, opacity, transparent: true, vertexColors: true, side: T.DoubleSide,
    forceSinglePass: true, depthTest: false, depthWrite: false, toneMapped: false,
  });
}

/** In-world effects share the paint format but respect cover and scene exposure. */
export function worldMarkerMaterial(tint = 0xffffff, opacity = 1) {
  const material = markerMaterial(tint, opacity);
  material.depthTest = true;
  material.toneMapped = true;
  return material;
}
