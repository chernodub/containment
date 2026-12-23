import * as T from 'three';

function finalizeFlat(raw: T.BufferGeometry): T.BufferGeometry {
  const g = raw.index ? raw.toNonIndexed() : raw;
  if (g !== raw) raw.dispose();
  g.computeVertexNormals();
  // Ensure deterministic planar/cylindrical UVs exist for object-space mask dissolve.
  if (!g.getAttribute('uv')) {
    const pos = g.getAttribute('position');
    const uvs = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      uvs[i * 2] = pos.getX(i) * 0.5 + 0.5;
      uvs[i * 2 + 1] = pos.getY(i) * 0.5 + 0.5;
    }
    g.setAttribute('uv', new T.BufferAttribute(uvs, 2));
  }
  g.computeBoundingSphere();
  return g;
}

function pushTri(
  pos: number[],
  uv: number[],
  ax: number, ay: number, az: number,
  bx: number, by: number, bz: number,
  cx: number, cy: number, cz: number,
  au: number, av: number,
  bu: number, bv: number,
  cu: number, cv: number,
) {
  pos.push(ax, ay, az, bx, by, bz, cx, cy, cz);
  uv.push(au, av, bu, bv, cu, cv);
}

/**
 * Asymmetric beveled hexagonal ice crystal spire (~24-30 tris).
 * Flat base sits at y = 0, waist at y = 0.54, asymmetric razor apex at y = 1.0.
 */
export function createCrystalGeometry(): T.BufferGeometry {
  const sides = 6;
  const pos: number[] = [];
  const uv: number[] = [];
  const baseR = 0.34;
  const waistR = 0.28;
  const waistY = 0.56;
  const tipX = 0.05;
  const tipY = 1.0;
  const tipZ = -0.04;

  const basePts: [number, number, number][] = [];
  const waistPts: [number, number, number][] = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    const asym = 0.82 + 0.32 * Math.sin(i * 2.1 + 0.4);
    const rb = baseR * asym;
    const rw = waistR * (0.88 + 0.22 * Math.cos(i * 1.9));
    const wy = waistY + 0.06 * Math.sin(i * 2.7);
    basePts.push([Math.cos(a) * rb, 0, Math.sin(a) * rb]);
    waistPts.push([Math.cos(a + 0.14) * rw, wy, Math.sin(a + 0.14) * rw]);
  }

  for (let i = 0; i < sides; i++) {
    const next = (i + 1) % sides;
    const u0 = i / sides;
    const u1 = (i + 1) / sides;
    const b0 = basePts[i];
    const b1 = basePts[next];
    const w0 = waistPts[i];
    const w1 = waistPts[next];
    // Lower skirt
    pushTri(pos, uv, b0[0], b0[1], b0[2], w0[0], w0[1], w0[2], b1[0], b1[1], b1[2], u0, 0, u0, 0.58, u1, 0);
    pushTri(pos, uv, b1[0], b1[1], b1[2], w0[0], w0[1], w0[2], w1[0], w1[1], w1[2], u1, 0, u0, 0.58, u1, 0.58);
    // Upper crown pyramid
    pushTri(pos, uv, w0[0], w0[1], w0[2], tipX, tipY, tipZ, w1[0], w1[1], w1[2], u0, 0.58, (u0 + u1) * 0.5, 1, u1, 0.58);
    // Closed base cap
    pushTri(pos, uv, 0, 0, 0, b1[0], b1[1], b1[2], b0[0], b0[1], b0[2], 0.5, 0.5, u1, 0, u0, 0);
  }

  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  return finalizeFlat(g);
}

/**
 * Razor-chiseled flat-faceted triangular splinter/armor shard (8 tris, 4-sided bipyramid).
 * Centered at origin so tumbling & spinning look crisp.
 */
export function createShardGeometry(): T.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const ring: [number, number, number][] = [
    [0.14, 0.06, 0.0],
    [0.02, -0.02, 0.11],
    [-0.12, 0.03, 0.01],
    [-0.01, -0.06, -0.09],
  ];
  const top: [number, number, number] = [0.03, 0.58, -0.02];
  const bot: [number, number, number] = [-0.04, -0.36, 0.02];

  for (let i = 0; i < 4; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % 4];
    const u0 = i * 0.25;
    const u1 = u0 + 0.25;
    pushTri(pos, uv, a[0], a[1], a[2], top[0], top[1], top[2], b[0], b[1], b[2], u0, 0.4, (u0 + u1) * 0.5, 1, u1, 0.4);
    pushTri(pos, uv, b[0], b[1], b[2], bot[0], bot[1], bot[2], a[0], a[1], a[2], u1, 0.4, (u0 + u1) * 0.5, 0, u0, 0.4);
  }

  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  return finalizeFlat(g);
}

/**
 * Fluted 8-sided directional kinetic/plasma shock cone (~32 tris).
 * Apex near origin, flares forward along +Z with a beveled outer lip.
 */
export function createConeGeometry(): T.BufferGeometry {
  const sides = 8;
  const pos: number[] = [];
  const uv: number[] = [];
  const lipIn = 0.72;
  const lipOut = 0.96;
  const outerR = 0.72;
  const innerR = 0.62;
  const lipZ = 0.92;
  const rearZ = 1.0;

  for (let i = 0; i < sides; i++) {
    const a0 = (i / sides) * Math.PI * 2;
    const a1 = ((i + 1) / sides) * Math.PI * 2;
    const flute0 = i % 2 === 0 ? 1.06 : 0.88;
    const flute1 = (i + 1) % 2 === 0 ? 1.06 : 0.88;
    const u0 = i / sides;
    const u1 = (i + 1) / sides;

    const r0 = outerR * flute0;
    const r1 = outerR * flute1;
    const x0 = Math.cos(a0) * r0;
    const y0 = Math.sin(a0) * r0;
    const x1 = Math.cos(a1) * r1;
    const y1 = Math.sin(a1) * r1;

    // Main outer shell
    pushTri(pos, uv, 0, 0, 0, x0, y0, lipZ, x1, y1, lipZ, (u0 + u1) * 0.5, 0, u0, lipIn, u1, lipIn);

    // Beveled lip cuff
    const bx0 = Math.cos(a0) * innerR * flute0;
    const by0 = Math.sin(a0) * innerR * flute0;
    const bx1 = Math.cos(a1) * innerR * flute1;
    const by1 = Math.sin(a1) * innerR * flute1;
    pushTri(pos, uv, x0, y0, lipZ, bx0, by0, rearZ, x1, y1, lipZ, u0, lipIn, u0, lipOut, u1, lipIn);
    pushTri(pos, uv, x1, y1, lipZ, bx0, by0, rearZ, bx1, by1, rearZ, u1, lipIn, u0, lipOut, u1, lipOut);
    // Thin interior return rim so open rear reads volumetric
    pushTri(pos, uv, bx0, by0, rearZ, Math.cos(a0) * 0.24, Math.sin(a0) * 0.24, 0.35, bx1, by1, rearZ, u0, lipOut, u0, 0.25, u1, lipOut);
  }

  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  return finalizeFlat(g);
}

/**
 * Crisp 16-sided faceted diamond-cross-section energy torus (128 tris).
 * Lies flat in XZ plane so it reads cleanly around Ball Lightning, halos & shock domes.
 */
export function createRingGeometry(): T.BufferGeometry {
  const raw = new T.TorusGeometry(0.85, 0.13, 4, 16);
  raw.rotateX(Math.PI / 2);
  return finalizeFlat(raw);
}

/**
 * Flat-faceted geodesic icosahedron (detail 1, 80 tris) with crisp crystalline normals.
 */
export function createOrbGeometry(): T.BufferGeometry {
  return finalizeFlat(new T.IcosahedronGeometry(0.55, 1));
}

/**
 * Sculpted holographic triangular prism pylon + floating chevron cap (~36 tris).
 * Base sits at y = 0, top chevron apex at y = 1.38.
 */
export function createBeaconGeometry(): T.BufferGeometry {
  const sides = 3;
  const pos: number[] = [];
  const uv: number[] = [];
  const bR = 0.28;
  const tR = 0.14;
  const colH = 0.92;
  const capBaseY = 1.04;
  const capTopY = 1.38;
  const capR = 0.22;

  for (let i = 0; i < sides; i++) {
    const a0 = (i / sides) * Math.PI * 2;
    const a1 = ((i + 1) / sides) * Math.PI * 2;
    const u0 = i / sides;
    const u1 = (i + 1) / sides;

    const b0x = Math.cos(a0) * bR;
    const b0z = Math.sin(a0) * bR;
    const b1x = Math.cos(a1) * bR;
    const b1z = Math.sin(a1) * bR;
    const t0x = Math.cos(a0) * tR;
    const t0z = Math.sin(a0) * tR;
    const t1x = Math.cos(a1) * tR;
    const t1z = Math.sin(a1) * tR;

    // Tapered prism shaft
    pushTri(pos, uv, b0x, 0, b0z, t0x, colH, t0z, b1x, 0, b1z, u0, 0, u0, 0.72, u1, 0);
    pushTri(pos, uv, b1x, 0, b1z, t0x, colH, t0z, t1x, colH, t1z, u1, 0, u0, 0.72, u1, 0.72);
    // Shaft top cap
    pushTri(pos, uv, t0x, colH, t0z, 0, colH + 0.04, 0, t1x, colH, t1z, u0, 0.72, 0.5, 0.78, u1, 0.72);
    // Shaft bottom cap
    pushTri(pos, uv, 0, 0, 0, b1x, 0, b1z, b0x, 0, b0z, 0.5, 0, u1, 0, u0, 0);

    // Floating chevron diamond cap
    const c0x = Math.cos(a0) * capR;
    const c0z = Math.sin(a0) * capR;
    const c1x = Math.cos(a1) * capR;
    const c1z = Math.sin(a1) * capR;
    pushTri(pos, uv, c0x, capBaseY, c0z, 0, capTopY, 0, c1x, capBaseY, c1z, u0, 0.82, (u0 + u1) * 0.5, 1, u1, 0.82);
    pushTri(pos, uv, c1x, capBaseY, c1z, 0, capBaseY - 0.1, 0, c0x, capBaseY, c0z, u1, 0.82, (u0 + u1) * 0.5, 0.74, u0, 0.82);
  }

  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  return finalizeFlat(g);
}
