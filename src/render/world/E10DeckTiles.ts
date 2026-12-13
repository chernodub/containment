import * as T from 'three';

type Vertex = { x: number; z: number };
function clip(input: Vertex[], axis: 'x' | 'z', edge: number, keepGreater: boolean): Vertex[] {
  const output: Vertex[] = [];
  for (let i = 0; i < input.length; i++) {
    const p = input[i], q = input[(i + 1) % input.length];
    const a = (p[axis] - edge) * (keepGreater ? 1 : -1), b = (q[axis] - edge) * (keepGreater ? 1 : -1);
    if (a >= -1e-8) output.push(p);
    if ((a >= -1e-8) !== (b >= -1e-8)) {
      const f = a / (a - b); output.push({ x: p.x + (q.x - p.x) * f, z: p.z + (q.z - p.z) * f });
    }
  }
  return output;
}

/** Split the existing clipped deck at module boundaries, then assign ordinary
 * continuous atlas UVs. Native mip/anisotropic filtering cannot see hash/fract
 * discontinuities. The geometry stays on the authored walking skin. */
export function tileDeckGeometry(source: T.BufferGeometry, tileSize = 2.8, wrapRows = 0): T.BufferGeometry {
  const p = source.getAttribute('position'), c = source.getAttribute('color');
  const positions: number[] = [], colors: number[] = [], uvs: number[] = [];
  const swaps: number[] = [];
  for (let i = 0; i < p.count; i += 3) {
    const triangle = [0, 1, 2].map(k => ({ x: p.getX(i + k), z: p.getZ(i + k) }));
    const minX = Math.floor(Math.min(...triangle.map(v => v.x)) / tileSize), maxX = Math.floor((Math.max(...triangle.map(v => v.x)) - 1e-7) / tileSize);
    const minZ = Math.floor(Math.min(...triangle.map(v => v.z)) / tileSize), maxZ = Math.floor((Math.max(...triangle.map(v => v.z)) - 1e-7) / tileSize);
    for (let tx = minX; tx <= maxX; tx++) for (let tz = minZ - (wrapRows ? 1 : 0); tz <= maxZ; tz++) {
      // The unbounded deck alternates plate joints instead of drawing a
      // straight seam through the viewport. The two clipped halves of a
      // plate at a streaming edge must get the same UVs and metal finish.
      const offset = wrapRows && (tx & 1) ? .5 : 0;
      const row = wrapRows ? (tz + wrapRows) % wrapRows : tz;
      let poly = clip(triangle, 'x', tx * tileSize, true);
      poly = clip(poly, 'x', (tx + 1) * tileSize, false);
      poly = clip(poly, 'z', (tz + offset) * tileSize, true);
      poly = clip(poly, 'z', (tz + offset + 1) * tileSize, false);
      if (poly.length < 3) continue;
      const hash = (Math.imul(tx + 1729, 1597334677) ^ Math.imul(row + 73, 3812015801)) >>> 0;
      const gain = wrapRows ? .74 + ((hash >>> 12) & 255) * .0014 : 1;
      const choice = hash / 4294967296, variant = choice < .52 ? 0 : choice < .8 ? 1 : choice < .9 ? 2 : 3;
      const rotate = !!(hash & 0x10000), offsetX = variant % 2, offsetZ = Math.floor(variant / 2);
      for (let n = 1; n < poly.length - 1; n++) {
        const corners = [poly[0], poly[n], poly[n + 1]];
        const area = (corners[1].x - corners[0].x) * (corners[2].z - corners[0].z) - (corners[1].z - corners[0].z) * (corners[2].x - corners[0].x);
        if (Math.abs(area) < 1e-9) continue;
        for (const v of corners) {
          positions.push(v.x, p.getY(i), v.z); colors.push(c.getX(i)*gain, c.getY(i)*gain, c.getZ(i)*gain);
          let u = (v.x / tileSize - tx) * .998 + .001, w = (v.z / tileSize - tz - offset) * .998 + .001;
          if (rotate) [u, w] = [w, u];
          uvs.push((u + offsetX) * .5, (w + offsetZ) * .5);
          swaps.push(rotate ? 1 : 0);
        }
      }
    }
  }
  const geometry = new T.BufferGeometry(), normals = new Float32Array(positions.length);
  for (let i = 1; i < normals.length; i += 3) normals[i] = 1;
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('normal', new T.BufferAttribute(normals, 3));
  geometry.setAttribute('deckSwapUV', new T.Uint8BufferAttribute(swaps, 1));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geometry.computeBoundingBox(); geometry.computeBoundingSphere();
  return geometry;
}
