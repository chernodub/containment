import * as T from 'three';
import { ACTOR_REGIONS } from '../ActorRegions';

// Each bit owns complete sculpted islands. Never slice a triangle through a
// moving joint. Skinning, depth, shadows and the lit pass see the same cut.
export const LEFT = 1, RIGHT = 2, BACK = 4, ARMOR = LEFT | RIGHT | BACK;
export const LIMB_L = 8, LIMB_R = 16, AXIAL = 32;

function anatomy(family: string, joint: string, region: number, height: number): number {
  const limb = /l$|left|_1_0$/i.test(joint) ? LIMB_L : LIMB_R;
  switch (family) {
    case 'brute':
      // The Warden's ram bank puts the knuckles on the front feet.
      if (region === ACTOR_REGIONS.left) return LIMB_L;
      if (region === ACTOR_REGIONS.right) return LIMB_R;
      if (region !== ACTOR_REGIONS.plate) break;
      if (/^(shoulder|legfront)/.test(joint)) return limb === LIMB_L ? LEFT : RIGHT;
      if (/^(claw|forearm|footfront)/.test(joint)) return limb;
      // The dorsal fan and the ventral ribs share the same bone and
      // region. All ranks have a clear bind-space gap from 3.67 to 3.87.
      if (joint === 'chest' && height > 3.77) return BACK;
      break;
    case 'crawler':
      if (joint === 'tail') return AXIAL;
      if (joint.startsWith('antenna_')) return limb;
      break;
    case 'stalker':
      if (/^(arm_mid|claw)/.test(joint)) return limb;
      if (/^(head|jaw|mandible)/.test(joint)) return AXIAL;
      break;
    case 'spitter':
      if (joint.startsWith('leg_m')) return limb;
      if (/^(head|jaw)/.test(joint)) return AXIAL;
      break;
    case 'carrier':
      if (joint.startsWith('leg_front')) return limb;
      if (/^(head|jaw|mandible)/.test(joint)) return AXIAL;
      break;
    case 'matron':
      if (/^(coxa|tibia)_-?1_0$/.test(joint)) return limb;
      break;
  }
  return 0;
}

type Island = {vertices: Uint32Array; indices: Uint16Array | Uint32Array; uv: Float32Array};
type Layout = {parts: Uint8Array; cuts: Map<number, T.BufferGeometry>; islands?: Map<number, Island>};
const layouts = new WeakMap<T.BufferGeometry, Layout>();
const sources = new WeakMap<T.BufferGeometry, T.BufferGeometry>();
const masks = new WeakMap<T.Mesh, number>();
const retained = new WeakMap<T.BufferGeometry, Uint32Array>();

/** One assignment per source triangle, shared between instances and the
 * rigid frost copy (which preserves triangle order). */
export function prepareAnatomy(mesh: T.SkinnedMesh, family: string, source = mesh.geometry) {
  if (layouts.has(source)) return;
  const joints = source.getAttribute('skinIndex'), regions = source.getAttribute('actorRegion');
  if (!joints || !regions) return;
  // Multi-joint membranes have one authored owner across every vertex.
  // Keep the joint-based layout for older skins without that channel.
  const part = source.getAttribute('_broodpart');
  const owners = mesh.skeleton.bones.map(b => b.name);
  const position = source.getAttribute('position');
  const parts = new Uint8Array((source.index?.count ?? joints.count) / 3);
  for (let i = 0; i < parts.length; i++) {
    const v = source.index ? source.index.getX(3 * i) : 3 * i;
    parts[i] = part ? part.getX(v) : anatomy(family, owners[joints.getX(v)], regions.getX(v), position.getZ(v));
  }
  layouts.set(source, {parts, cuts: new Map()});
}

export function linkFrostAnatomy(source: T.BufferGeometry, frost: T.BufferGeometry) {
  const layout = layouts.get(source);
  if (layout) layouts.set(frost, {parts: layout.parts, cuts: new Map()});
}

export function intactGeometry(geometry: T.BufferGeometry) {
  return sources.get(geometry) ?? geometry;
}

export function retainedVertices(geometry: T.BufferGeometry) {
  return retained.get(geometry);
}

export function cutGeometry(mesh: T.Mesh, source: T.BufferGeometry) {
  const mask = masks.get(mesh);
  if (!mask) return source;
  const layout = layouts.get(source);
  if (!layout) return source;
  return cut(source, layout, mask);
}

function cut(source: T.BufferGeometry, layout: Layout, mask: number) {
  const cached = layout.cuts.get(mask);
  if (cached) return cached;
  let count = 0;
  for (const part of layout.parts) if (!(part & mask)) count += 3;
  const Index = source.getAttribute('position').count >= 65535 ? Uint32Array : Uint16Array;
  const indices = new Index(count);
  let cursor = 0;
  const visible = new Uint8Array(source.getAttribute('position').count);
  for (let i = 0; i < layout.parts.length; i++) {
    if (mask & layout.parts[i]) continue;
    for (let j = 3*i; j < 3*i+3; j++) {
      const v = source.index ? source.index.getX(j) : j;
      indices[cursor++] = v;
      visible[v] = 1;
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.attributes = {...source.attributes};
  geometry.setIndex(new T.BufferAttribute(indices,1));
  geometry.userData = {...source.userData, sharedAsset: true};
  geometry.boundingBox = source.boundingBox;
  geometry.boundingSphere = source.boundingSphere;
  const vertices = new Uint32Array(visible.reduce((sum,n) => sum + n, 0));
  cursor = 0;
  for (let i = 0; i < visible.length; i++) if (visible[i]) vertices[cursor++] = i;
  retained.set(geometry, vertices);
  sources.set(geometry, source);
  layout.cuts.set(mask, geometry);
  // Release the extra index/VAO with the owning asset on context loss.
  source.addEventListener('dispose', () => geometry.dispose());
  return geometry;
}

export function setMissingParts(mesh: T.SkinnedMesh, mask: number) {
  if (mask) masks.set(mesh, mask);
  else masks.delete(mesh);
  mesh.geometry = cutGeometry(mesh, intactGeometry(mesh.geometry));
}

/** The detached island has the same triangle order and UV seams for
 * every pose of this skin. Frost and each LOD own separate layouts. */
function islandOf(source: T.BufferGeometry, layout: Layout, part: number) {
  const islands = layout.islands ??= new Map<number, Island>();
  const cached = islands.get(part);
  if (cached) return cached;
  const indices: number[] = [], vertices: number[] = [], coords: number[] = [];
  const remap = new Map<number, number>();
  const uv = source.getAttribute('uv');
  for (let i = 0; i < layout.parts.length; i++) {
    if (layout.parts[i] !== part) continue;
    for (let j = 3*i; j < 3*i+3; j++) {
      const v = source.index ? source.index.getX(j) : j;
      let index = remap.get(v);
      if (index === undefined) {
        index = remap.size;
        remap.set(v, index);
        vertices.push(v);
        coords.push(uv.getX(v), uv.getY(v));
      }
      indices.push(index);
    }
  }
  const Index = vertices.length > 65535 ? Uint32Array : Uint16Array;
  const island = {vertices: new Uint32Array(vertices), indices: new Index(indices), uv: new Float32Array(coords)};
  islands.set(part, island);
  return island;
}

function looseGeometry({vertices, indices, uv}: Island) {
  const geometry = new T.BufferGeometry();
  // Only immutable CPU arrays can be shared. Each airborne piece has its
  // own GPU attributes, including its own upload of the index and UVs.
  geometry.setIndex(new T.BufferAttribute(indices, 1));
  geometry.setAttribute('uv', new T.BufferAttribute(uv, 2));
  for (const name of ['position', 'normal', 'torn']) {
    geometry.setAttribute(name, new T.BufferAttribute(new Float32Array(3 * vertices.length), 3));
  }
  return geometry;
}

/** Prime just the first cut of each kind. Later combinations of missing
 * plates still use the ordinary on-demand cache. */
export function prepareCuts(source: T.BufferGeometry, copies: number) {
  const layout = layouts.get(source);
  if (!layout) return [];
  const cuts = [];
  for (const part of [LEFT, RIGHT, BACK, LIMB_L, LIMB_R, AXIAL]) {
    const island = islandOf(source, layout, part);
    if (!island.indices.length) continue;
    const pieces = Array.from({length: copies}, () => {
      const geometry = looseGeometry(island);
      geometry.userData.sharedAsset = true;
      for (const name of ['position', 'normal', 'torn']) {
        (geometry.getAttribute(name) as T.BufferAttribute).setUsage(T.DynamicDrawUsage);
      }
      return geometry;
    });
    cuts.push({part, body: cut(source, layout, part), pieces});
  }
  return cuts;
}

// Match Three's indexed, area-weighted normals on the posed Float32
// positions, before centering. A reused piece must start with zero sums.
function accumulateNormals(positions: Float32Array, indices: Island['indices'], normals: Float32Array) {
  normals.fill(0);
  for (let i = 0; i < indices.length; i += 3) {
    const a = 3 * indices[i], b = 3 * indices[i+1], c = 3 * indices[i+2];
    const ax = positions[a] - positions[b], ay = positions[a+1] - positions[b+1], az = positions[a+2] - positions[b+2];
    const cx = positions[c] - positions[b], cy = positions[c+1] - positions[b+1], cz = positions[c+2] - positions[b+2];
    const x = cy*az - cz*ay, y = cz*ax - cx*az, z = cx*ay - cy*ax;
    normals[a] += x; normals[a+1] += y; normals[a+2] += z;
    normals[b] += x; normals[b+1] += y; normals[b+2] += z;
    normals[c] += x; normals[c+1] += y; normals[c+2] += z;
  }
}

/** Bake only the loose island, in its actual pose at contact. Neither a
 * pooled actor nor its bone texture is retained by the rigid piece. */
export function liftPart(mesh: T.SkinnedMesh, part: number, socket?: T.Vector4, spare?: T.BufferGeometry) {
  const source = intactGeometry(mesh.geometry), layout = layouts.get(source);
  if (!layout) return;
  const island = islandOf(source, layout, part);
  const {vertices, indices} = island;
  if (!indices.length) return;
  const geometry = spare ?? looseGeometry(island);
  const positions = geometry.attributes.position.array as Float32Array;
  const torn = geometry.attributes.torn.array as Float32Array;
  const normals = geometry.attributes.normal.array as Float32Array;
  const bind = source.getAttribute('position'), p = new T.Vector3();
  const shoulder = socket && mesh.name.startsWith('k11-brute-');
  // A piece spans just a few joints. Resolve their matrices once from
  // the live pose, even for a kill between two skin texture uploads.
  const joints = source.getAttribute('skinIndex'), weights = source.getAttribute('skinWeight');
  const packedWeights = mesh.applyBoneTransform === T.SkinnedMesh.prototype.applyBoneTransform &&
    mesh.getVertexPosition === T.SkinnedMesh.prototype.getVertexPosition && !mesh.morphTargetInfluences?.length &&
    joints?.itemSize === 4 && weights?.itemSize === 4 && weights instanceof T.BufferAttribute &&
    weights.normalized && weights.array instanceof Uint16Array ? weights.array : undefined;
  const palette: T.Matrix4[] = [], point = new T.Vector4(), posed = new T.Vector4();
  const {bones, boneInverses} = mesh.skeleton;
  const bounds = (geometry.boundingBox ?? new T.Box3()).makeEmpty();
  if (!socket) torn.fill(2);
  for (let i = 0; i < vertices.length; i++) {
    const v = vertices[i];
    if (socket || packedWeights) p.fromBufferAttribute(bind, v);
    if (socket) {
      const x = (p.x-socket.x)/socket.w, y = (p.y-socket.y)/socket.w, z = (p.z-socket.z)/socket.w;
      torn[3*i] = x; torn[3*i+1] = y; torn[3*i+2] = z;
      if (shoulder) {
        // Fold the embedded shoulder cap back toward the elbow. Break
        // up its round end in bind space, keeping UV seam twins joined.
        const tissue = 1 - T.MathUtils.smoothstep(Math.hypot(x,y,z), .7, 1.22);
        const ridge = .09*Math.sin(x*13+z*9) + .05*Math.sin(z*17-x*6);
        p.y += Math.sign(socket.y)*tissue*(.82*Math.max(0, 2.12-Math.abs(p.y)) + ridge);
        p.z -= tissue*(.32 + ridge);
      }
    }
    if (packedWeights) {
      point.set(p.x,p.y,p.z,1).applyMatrix4(mesh.bindMatrix);
      p.set(0,0,0);
      for (let lane = 0; lane < 4; lane++) {
        const weight = packedWeights[4*v+lane];
        if (!weight) continue;
        const joint = joints.getComponent(v, lane);
        const offset = palette[joint] ??= new T.Matrix4().multiplyMatrices(bones[joint].matrixWorld, boneInverses[joint]);
        posed.copy(point).applyMatrix4(offset);
        p.addScaledVector(posed, weight / 65535);
      }
      p.applyMatrix4(mesh.bindMatrixInverse);
    } else if (socket) {
      mesh.applyBoneTransform(v, p);
    } else mesh.getVertexPosition(v, p);
    p.applyMatrix4(mesh.matrixWorld).toArray(positions, 3*i);
    // Measure the actual Float32 positions, including any seam duplicates.
    bounds.expandByPoint(p.fromArray(positions, 3*i));
  }
  accumulateNormals(positions, indices, normals);
  const center = bounds.getCenter(new T.Vector3());
  // A translation leaves the normals unchanged. Normalize just once.
  for (let i = 0; i < positions.length; i += 3) {
    positions[i] -= center.x;
    positions[i+1] -= center.y;
    positions[i+2] -= center.z;
    p.fromArray(normals, i).normalize().toArray(normals, i);
  }
  // Subtraction and Float32 rounding are monotone. The same vertices
  // still supply the extrema, so translate just the two corners.
  for (const end of [bounds.min, bounds.max]) {
    end.set(Math.fround(end.x-center.x), Math.fround(end.y-center.y), Math.fround(end.z-center.z));
  }
  geometry.boundingBox = bounds;
  if (spare) {
    geometry.boundingSphere = null;
    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.normal.needsUpdate = true;
    geometry.attributes.torn.needsUpdate = true;
  }
  return {geometry, center};
}
