import * as T from 'three';
import type { ActorModel } from '../models';

// Keep the contact pass above the highest flush deck finish (.022 m).
export const CONTACT_HEIGHT = .026;
export const PATCH_LIMIT = 20;
type Patch = {
  joint: number; part: number; area: number; bottom: number;
  center: T.Vector3;
  xx: number; xy: number; xz: number; yy: number; yz: number; zz: number;
};
const templates = new WeakMap<T.BufferGeometry, Patch[]>();
const bindings = new WeakMap<T.SkinnedMesh, Patch[]>();

/** Fit a small ellipsoid to each articulated part. Area weighting keeps the
 * chisel marks and the densely tessellated eyes from biasing the silhouette.
 * Do this once per full-resolution rank, independent of ice and LOD swaps. */
function fit(skeleton: T.Skeleton, bindMatrix: T.Matrix4, geometry: T.BufferGeometry, up: 1 | 2): Patch[] {
  const {position, skinIndex, _broodpart: parts} = geometry.attributes;
  if (!parts || !skinIndex) return [];
  const indices = geometry.index?.array;
  const groups = new Map<number, Patch>();
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
  const local = skeleton.boneInverses.map(m => m.clone().multiply(bindMatrix));
  let total = 0, bottom = Infinity, top = -Infinity;
  for (let k = 0, n = indices?.length ?? position.count; k < n; k += 3) {
    const i = indices ? indices[k] : k;
    a.fromBufferAttribute(position, i);
    b.fromBufferAttribute(position, indices ? indices[k+1] : k+1).sub(a);
    c.fromBufferAttribute(position, indices ? indices[k+2] : k+2).sub(a);
    const y0 = a.getComponent(up), y1 = b.getComponent(up), y2 = c.getComponent(up);
    const base = y0 + Math.min(0, y1, y2);
    bottom = Math.min(bottom, base);
    top = Math.max(top, y0 + Math.max(0, y1, y2));
    a.addScaledVector(b, 1/3).addScaledVector(c, 1/3);
    const area = b.cross(c).length();
    if (!area) continue;
    // The exported first lane carries the dominant influence.
    const joint = skinIndex.getX(i), part = parts.getX(i);
    const key = part * local.length + joint;
    let group = groups.get(key);
    if (!group) {
      group = {joint, part, bottom: base, center: new T.Vector3(), area: 0, xx: 0, xy: 0, xz: 0, yy: 0, yz: 0, zz: 0};
      groups.set(key, group);
    }
    const {x,y,z} = a.applyMatrix4(local[joint]);
    total += area;
    group.bottom = Math.min(group.bottom, base);
    group.area += area;
    group.center.addScaledVector(a, area);
    group.xx += x*x*area; group.xy += x*y*area; group.xz += x*z*area;
    group.yy += y*y*area; group.yz += y*z*area; group.zz += z*z*area;
  }
  // A needle foot can be a fraction of a percent of the surface.
  // Reserve space for toe tips before filling in the large plates.
  const score = (p: Patch) => p.area + total*.04 *
    (1 - T.MathUtils.smoothstep(p.bottom, bottom, bottom + (top-bottom)*.04));
  const patches = [...groups.values()].sort((a,b) => score(b)-score(a)).slice(0, PATCH_LIMIT);
  for (const p of patches) {
    const {x,y,z} = p.center.divideScalar(p.area);
    p.xx = p.xx/p.area-x*x; p.xy = p.xy/p.area-x*y; p.xz = p.xz/p.area-x*z;
    p.yy = p.yy/p.area-y*y; p.yz = p.yz/p.area-y*z; p.zz = p.zz/p.area-z*z;
  }
  return patches;
}

export function bindBroodContact(mesh: T.SkinnedMesh, full: T.BufferGeometry, up: 1 | 2 = 2) {
  let patches = templates.get(full);
  if (!patches) {
    patches = fit(mesh.skeleton, mesh.bindMatrix, full, up);
    templates.set(full, patches);
  }
  bindings.set(mesh, patches);
}

// Spread along a row of the bone transform, in square metres.
function variance(p: Patch, x: number, y: number, z: number) {
  return x*x*p.xx + y*y*p.yy + z*z*p.zz + 2*(x*y*p.xy + x*z*p.xz + y*z*p.yz);
}

export class BroodContact {
  private readonly actors: ActorModel[] = [];
  private readonly gains: number[] = [];

  begin() { this.actors.length = 0; }

  add(actor: ActorModel | undefined, gain = 1) {
    if (!actor?.damage || !bindings.get(actor.damage.skin)?.length) return false;
    this.gains[this.actors.length] = gain;
    this.actors.push(actor);
    return true;
  }

  /** Three has just updated every world matrix. Project the posed ellipsoids
   * into the deck along the room key, without resampling any skinned vertex. */
  project(mesh: T.InstancedMesh, ink: T.InstancedBufferAttribute, index: number, light: T.Vector3, gain: number) {
    const dx = light.x*.65, dz = light.z*.65;
    const matrices = mesh.instanceMatrix.array, opacity = ink.array;
    for (let i=0; i<this.actors.length; i++) {
      const actor = this.actors[i];
      if (!actor.root.visible) continue;
      const {skin, missingParts} = actor.damage!;
      const patches = bindings.get(skin)!;
      const strength = gain*this.gains[i];
      for (let j=0; j<patches.length; j++) {
        const p = patches[j];
        if (p.part & missingParts) continue;
        const m = skin.skeleton.bones[p.joint].matrixWorld.elements;
        const {x,y,z} = p.center;
        const level = m[1]*x + m[5]*y + m[9]*z + m[13];
        // Rows of the projected bone basis, then the three unique entries
        // of the resulting planar covariance.
        const a = m[0]-dx*m[1], b = m[4]-dx*m[5], c = m[8]-dx*m[9];
        const d = m[2]-dz*m[1], e = m[6]-dz*m[5], f = m[10]-dz*m[9];
        const u = a*p.xx+b*p.xy+c*p.xz, v = a*p.xy+b*p.yy+c*p.yz, w = a*p.xz+b*p.yz+c*p.zz;
        const xx = (a*u+b*v+c*w)*10, xz = (d*u+e*v+f*w)*10;
        const zz = variance(p,d,e,f)*10;
        const ry = Math.sqrt(Math.max(0, 3*variance(p,m[1],m[5],m[9])));
        const height = Math.max(0, level), clearance = Math.max(0, height-ry);
        const blur = (.052 + height*.16 + clearance*.46)**2;
        const area = Math.sqrt(Math.max(0, xx*zz-xz*xz));
        // Pointed toes have little projected area. Keep their contact
        // tight until they lift, and fade on the way into a pit.
        const touch = .8*(1-T.MathUtils.smoothstep(clearance, .01, .09));
        const shade = Math.max(touch, area/(area+blur*(.62+height*1.3)));
        const alpha = strength*shade*T.MathUtils.smoothstep(level+ry,-.04,.04);
        if (alpha < .008) continue;
        // A triangular square root maps the unit disk to this ellipse,
        // including shear, without unstable angle flips on round parts.
        const sx = Math.sqrt(xx+blur), skew = xz/sx, sz = Math.sqrt(Math.max(blur, zz+blur-skew*skew));
        // All ground instances start as identity and only change the
        // XZ plane and translation. Clear the previous instance's yaw.
        const k = index*16;
        matrices[k] = sx;
        matrices[k+2] = skew;
        matrices[k+8] = 0;
        matrices[k+10] = sz;
        matrices[k+12] = m[0]*x + m[4]*y + m[8]*z + m[12] - dx*height;
        matrices[k+13] = CONTACT_HEIGHT;
        matrices[k+14] = m[2]*x + m[6]*y + m[10]*z + m[14] - dz*height;
        opacity[index++] = 5+alpha;
        if (index >= ink.count) return index;
      }
    }
    return index;
  }
}
