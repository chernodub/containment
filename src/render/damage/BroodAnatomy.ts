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

type Layout = {parts: Uint8Array; cuts: Map<number, T.BufferGeometry>};
const layouts = new WeakMap<T.BufferGeometry, Layout>();
const sources = new WeakMap<T.BufferGeometry, T.BufferGeometry>();
const masks = new WeakMap<T.Mesh, number>();
const retained = new WeakMap<T.BufferGeometry, Uint32Array>();

/** One assignment per source triangle, shared between instances and the
 * non-indexed rigid frost copy (which preserves triangle order). */
export function prepareAnatomy(mesh: T.SkinnedMesh, family: string, source = mesh.geometry) {
  if (layouts.has(source)) return;
  const joints = source.getAttribute('skinIndex'), regions = source.getAttribute('actorRegion');
  if (!joints || !regions) return;
  const owners = mesh.skeleton.bones.map(b => b.name);
  const position = source.getAttribute('position');
  const parts = new Uint8Array((source.index?.count ?? joints.count) / 3);
  for (let i = 0; i < parts.length; i++) {
    const v = source.index ? source.index.getX(3 * i) : 3 * i;
    parts[i] = anatomy(family, owners[joints.getX(v)], regions.getX(v), position.getZ(v));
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

/** Bake only the loose island, in its actual pose at contact. Neither a
 * pooled actor nor its bone texture is retained by the rigid piece. */
export function liftPart(mesh: T.SkinnedMesh, part: number, socket?: T.Vector4) {
  const source = intactGeometry(mesh.geometry), layout = layouts.get(source);
  if (!layout) return;
  const indices: number[] = [], positions: number[] = [], coords: number[] = [];
  const torn: number[] = [];
  const remap = new Map<number, number>();
  const uv = source.getAttribute('uv'), p = new T.Vector3();
  const bind = source.getAttribute('position');
  const shoulder = socket && mesh.name.startsWith('k11-brute-');
  for (let i = 0; i < layout.parts.length; i++) {
    if (layout.parts[i] !== part) continue;
    for (let j = 3*i; j < 3*i+3; j++) {
      const v = source.index ? source.index.getX(j) : j;
      let index = remap.get(v);
      if (index === undefined) {
        index = remap.size;
        remap.set(v, index);
        if (socket) {
          p.fromBufferAttribute(bind, v);
          const x = (p.x-socket.x)/socket.w, y = (p.y-socket.y)/socket.w, z = (p.z-socket.z)/socket.w;
          torn.push(x, y, z);
          if (shoulder) {
            // Fold the embedded shoulder cap back toward the elbow. Break
            // up its round end in bind space, keeping UV seam twins joined.
            const tissue = 1 - T.MathUtils.smoothstep(Math.hypot(x,y,z), .7, 1.22);
            const ridge = .09*Math.sin(x*13+z*9) + .05*Math.sin(z*17-x*6);
            p.y += Math.sign(socket.y)*tissue*(.82*Math.max(0, 2.12-Math.abs(p.y)) + ridge);
            p.z -= tissue*(.32 + ridge);
          }
          mesh.applyBoneTransform(v, p);
        } else {
          torn.push(2, 2, 2);
          mesh.getVertexPosition(v, p);
        }
        p.applyMatrix4(mesh.matrixWorld);
        positions.push(p.x, p.y, p.z);
        coords.push(uv.getX(v), uv.getY(v));
      }
      indices.push(index);
    }
  }
  if (!indices.length) return;
  const geometry = new T.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(coords, 2));
  geometry.setAttribute('torn', new T.Float32BufferAttribute(torn, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  const center = geometry.boundingBox!.getCenter(new T.Vector3());
  geometry.translate(-center.x, -center.y, -center.z);
  return {geometry, center};
}
