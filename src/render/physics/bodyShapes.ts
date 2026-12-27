import type Rapier from '@dimforge/rapier3d-simd-compat';
import type {ColliderDesc} from '@dimforge/rapier3d-simd-compat';
import * as T from 'three';
import {skinBoundsVertices, skinWeightLanes} from '../ActorSkeletonScheduling';
import {intactGeometry} from '../damage/BroodAnatomy';

const DIRECTIONS: T.Vector3[] = [];
for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++)
  if (x || y || z) DIRECTIONS.push(new T.Vector3(x, y, z).normalize());
const LANES = DIRECTIONS.length;
const RAYS = new Float32Array(DIRECTIONS.flatMap(d => [d.x, d.y, d.z]));
const FACES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]
  .map(([x, y, z]) => DIRECTIONS.findIndex(d => d.x === x && d.y === y && d.z === z));

/** Below this share a vertex belongs to its neighbour. Fitting every stray
 * influence inflates a hip until the body floats on it. */
const OWNED = .34;

/** Extreme skin points per skin bone, in that bone's bind space. Independent of
 * pose and scale, so one scan serves every actor that shares the geometry. */
type SkinCloud = ReadonlyMap<number, Float32Array>;
const clouds = new WeakMap<T.BufferGeometry, SkinCloud>();

function scan(mesh: T.SkinnedMesh, geometry: T.BufferGeometry): SkinCloud {
  const positions = geometry.getAttribute('position'), joints = geometry.getAttribute('skinIndex'),
    weights = geometry.getAttribute('skinWeight');
  const lanes = skinWeightLanes(geometry), vertices = skinBoundsVertices(geometry);
  const count = vertices?.length ?? positions.count;
  const best = new Map<number, Float32Array>(), cloud = new Map<number, Float32Array>();
  const toBone = mesh.skeleton.boneInverses.map(inverse => inverse.clone().multiply(mesh.bindMatrix));
  const source = new T.Vector3(), point = new T.Vector3();
  for (let v = 0; v < count; v++) {
    const i = vertices ? vertices[v] : v;
    source.fromBufferAttribute(positions, i);
    for (let lane = 0; lane < lanes; lane++) {
      if (weights.getComponent(i, lane) < OWNED) continue;
      const bone = joints.getComponent(i, lane);
      let distance = best.get(bone), points = cloud.get(bone);
      if (!distance || !points) {
        best.set(bone, distance = new Float32Array(LANES).fill(-Infinity));
        cloud.set(bone, points = new Float32Array(LANES * 3));
      }
      point.copy(source).applyMatrix4(toBone[bone]);
      for (let d = 0; d < LANES; d++) {
        const along = DIRECTIONS[d].dot(point);
        if (along <= distance[d]) continue;
        distance[d] = along;
        points[d * 3] = point.x; points[d * 3 + 1] = point.y; points[d * 3 + 2] = point.z;
      }
    }
  }
  return cloud;
}

/** Cut skins keep their own scan, so a severed arm leaves no collider behind. */
export function skinCloud(mesh: T.SkinnedMesh): SkinCloud | undefined {
  const geometry = mesh.geometry;
  let cloud = clouds.get(geometry);
  if (cloud) return cloud;
  if (!geometry.getAttribute('skinIndex') || !geometry.getAttribute('skinWeight') || geometry.hasAttribute('identityRole')) return;
  const whole = intactGeometry(geometry);
  if (whole !== geometry) {
    // A cut removes complete sculpted islands. Bones it did not touch still own
    // the points of the intact scan; only the emptied ones need dropping.
    const intact = clouds.get(whole) ?? scan(mesh, whole);
    clouds.set(whole, intact);
    const kept = new Map<number, number>(), retained = skinBoundsVertices(geometry)!;
    const joints = geometry.getAttribute('skinIndex'), weights = geometry.getAttribute('skinWeight');
    for (const i of retained) if (weights.getX(i) >= OWNED) {
      const bone = joints.getX(i);
      kept.set(bone, (kept.get(bone) ?? 0) + 1);
    }
    cloud = new Map([...intact].filter(([bone]) => kept.has(bone)));
  } else cloud = scan(mesh, geometry);
  clouds.set(geometry, cloud);
  return cloud;
}

/** Scan the skins an actor will die in while its room is still loading. */
export function prepareBodyShapes(root: T.Object3D): void {
  root.traverse(node => {if (node instanceof T.SkinnedMesh) skinCloud(node);});
}

/** Height of the lowest skin in the live pose, from the same cached points. */
export function lowestSkin(root: T.Object3D): number {
  let low = Infinity;
  root.traverseVisible(node => {
    if (!(node instanceof T.SkinnedMesh)) return;
    for (const [index, points] of skinCloud(node) ?? []) {
      const e = node.skeleton.bones[index].matrixWorld.elements;
      for (let i = 0; i < points.length; i += 3)
        low = Math.min(low, e[1] * points[i] + e[5] * points[i + 1] + e[9] * points[i + 2] + e[13]);
    }
  });
  return low;
}

export type PartShape = {
  kind: 'hull' | 'capsule';
  /** Extreme points around the bone, world axes at the moment of death. */
  points: Float32Array;
  center: T.Vector3;
  axis: T.Vector3;
  half: number;
  radius: number;
  volume: number;
  /** Farthest reach from the joint: the foot, the claw, the end of the sac. */
  tip: T.Vector3;
};

/** Skins of one actor. Culling hides the root of an off-screen actor, which
 * still has to fall; only parts hidden inside it have left the body. */
function shownParts(root: T.Object3D, visit: (node: T.Object3D) => void): void {
  for (const child of root.children) child.traverseVisible(visit);
}

const paletteY = new Float64Array(256 * 4);
const skinTransform = new T.Matrix4();

function lowestPoseY(p: Float32Array, indices: Uint8Array, weights: Uint16Array,
    vertices: Uint32Array | undefined, lanes: number) {
  const count = vertices?.length ?? p.length/3;
  let min = Infinity;
  for (let i = 0; i < count; i++) {
    const v = vertices ? vertices[i] : i;
    const x = p[3*v], y = p[3*v+1], z = p[3*v+2];
    let h = 0;
    for (let a = v*4, end = a+lanes; a < end; a++) {
      const weight = weights[a];
      if (!weight) continue;
      const j = 4*indices[a];
      h += (paletteY[j]*x + paletteY[j+1]*y + paletteY[j+2]*z + paletteY[j+3])*weight;
    }
    if (h < min) min = h;
  }
  return min / 65535;
}

/** One vertical skinning pass on the final pose. A turned shell can rest on
 * a point between the physics hull samples. Keep the physics footprint in
 * XZ for support rays over shafts. Unsupported rigs retain the hull fit. */
export function restingSkinFloor(root: T.Object3D): number {
  let low = Infinity;
  shownParts(root, node => {
    if (!(node instanceof T.SkinnedMesh) || node.bindMode !== T.AttachedBindMode ||
        node.geometry.hasAttribute('identityRole') || node.morphTargetInfluences?.length) return;
    const g = node.geometry, pos = g.getAttribute('position'), joints = g.getAttribute('skinIndex'),
      weights = g.getAttribute('skinWeight');
    if (!(pos instanceof T.BufferAttribute && pos.array instanceof Float32Array && pos.itemSize === 3 &&
          joints instanceof T.BufferAttribute && joints.array instanceof Uint8Array && !joints.normalized &&
          weights instanceof T.BufferAttribute && weights.array instanceof Uint16Array && weights.normalized) ||
        joints.itemSize !== 4 || weights.itemSize !== 4) return;

    // In attached bind mode the final mesh world transform cancels the
    // inverse bind matrix. Only row Y of each joint's map is required.
    const {bones, boneInverses} = node.skeleton;
    for (let i = 0, end = Math.min(bones.length, 256); i < end; i++) {
      const m = skinTransform.multiplyMatrices(bones[i].matrixWorld, boneInverses[i]).multiply(node.bindMatrix).elements;
      const j = i * 4;
      paletteY[j] = m[1]; paletteY[j+1] = m[5]; paletteY[j+2] = m[9]; paletteY[j+3] = m[13];
    }
    const y = lowestPoseY(pos.array, joints.array, weights.array, skinBoundsVertices(g), skinWeightLanes(g));
    low = Math.min(low, y);
  });
  return low;
}

const world = new T.Vector3(), local = new T.Vector3();
const extremes = new Float32Array(LANES), collected: number[] = [];

/** Gather this part's points in the live pose. Claws, jaws and feet that are not
 * simulated ride along exactly as they were posed. */
export class PartPoints {
  private readonly owned = new Map<T.Object3D, number[]>();
  lowest = Infinity;
  any = false;

  constructor(root: T.Object3D, bones: ReadonlySet<T.Object3D>) {
    for (const bone of bones) this.owned.set(bone, []);
    shownParts(root, node => {
      if (!(node instanceof T.SkinnedMesh)) return;
      const cloud = skinCloud(node);
      if (!cloud) return;
      for (const [index, points] of cloud) {
        const bone = node.skeleton.bones[index];
        let owner: T.Object3D | null = bone;
        while (owner && !bones.has(owner)) owner = owner.parent;
        const list = owner && this.owned.get(owner);
        if (!list) continue;
        this.any = true;
        for (let i = 0; i < points.length; i += 3) {
          world.set(points[i], points[i + 1], points[i + 2]).applyMatrix4(bone.matrixWorld);
          list.push(world.x, world.y, world.z);
          this.lowest = Math.min(this.lowest, world.y);
        }
      }
    });
  }

  of(bone: T.Object3D): readonly number[] {return this.owned.get(bone) ?? [];}
}

/** Fit one part around its joint, in world axes. */
export function fitPart(points: readonly number[], origin: T.Vector3, hull: boolean): PartShape | undefined {
  if (!points.length) return;
  extremes.fill(-Infinity);
  const out = new Float32Array(LANES * 3), tip = new T.Vector3();
  let reach = -1;
  for (let i = 0; i < points.length; i += 3) {
    const x = points[i] - origin.x, y = points[i + 1] - origin.y, z = points[i + 2] - origin.z, length = x * x + y * y + z * z;
    if (length > reach) {reach = length; tip.set(x, y, z);}
    // The direction grid is symmetric in reverse order. Fit both ends
    // with one projection, preserving traversal and Float32 tie breaking.
    for (let d = 0, r = 0; d < LANES / 2; d++, r += 3) {
      const along = RAYS[r] * x + RAYS[r + 1] * y + RAYS[r + 2] * z;
      if (along > extremes[d]) {extremes[d] = along; out[r] = x; out[r + 1] = y; out[r + 2] = z;}
      const opposite = LANES - 1 - d;
      if (-along > extremes[opposite]) {
        const k = opposite * 3;
        extremes[opposite] = -along; out[k] = x; out[k + 1] = y; out[k + 2] = z;
      }
    }
  }
  const axis = tip.clone().normalize();
  let low = Infinity, high = -Infinity;
  collected.length = 0;
  const middle = new T.Vector3();
  for (let i = 0; i < out.length; i += 3) middle.add(local.fromArray(out, i));
  middle.divideScalar(LANES);
  // Run the capsule through the middle of the limb rather than along the
  // joint-to-claw diagonal, which leaves half of a bent shin outside it.
  for (let i = 0; i < out.length; i += 3) {
    const along = local.fromArray(out, i).sub(middle).dot(axis);
    low = Math.min(low, along); high = Math.max(high, along);
    collected.push(Math.sqrt(Math.max(0, local.lengthSq() - along * along)));
  }
  let radius = 0;
  for (const value of collected) radius += value;
  radius = Math.max(.018, radius / collected.length * 1.06);
  const half = Math.max(.004, (high - low) / 2 - radius * .72);
  const center = middle.addScaledVector(axis, (high + low) / 2);
  const [x1, x2, y1, y2, z1, z2] = FACES;
  const volume = hull
    ? .52 * (extremes[x1] + extremes[x2]) * (extremes[y1] + extremes[y2]) * (extremes[z1] + extremes[z2])
    : Math.PI * radius * radius * (2 * half + radius * 4 / 3);
  return {kind: hull ? 'hull' : 'capsule', points: out, center, axis, half, radius, volume, tip};
}

/** Bone-only fixtures still need finite inertia. */
export function stubShape(): PartShape {
  return {kind: 'capsule', points: new Float32Array(3), center: new T.Vector3(), axis: new T.Vector3(0, 1, 0),
    half: .03, radius: .03, volume: 2e-4, tip: new T.Vector3(0, -.06, 0)};
}

const UP = new T.Vector3(0, 1, 0), turn = new T.Quaternion(), place = new T.Vector3(), extra = new T.Quaternion();

/** Build the collider in a body frame. The optional transform welds the part
 * onto another body when a crowded room simplifies an old corpse. */
export function partCollider(api: typeof Rapier, shape: PartShape, position?: T.Vector3, rotation?: T.Quaternion): ColliderDesc {
  if (shape.kind === 'hull') {
    let points = shape.points;
    if (position && rotation) {
      points = new Float32Array(points.length);
      for (let i = 0; i < points.length; i += 3)
        place.fromArray(shape.points, i).applyQuaternion(rotation).add(position).toArray(points, i);
    }
    const desc = api.ColliderDesc.convexHull(points);
    if (desc) return desc;
  }
  place.copy(shape.center);
  turn.setFromUnitVectors(UP, shape.axis);
  if (position && rotation) {
    place.applyQuaternion(rotation).add(position);
    turn.premultiply(extra.copy(rotation));
  }
  return api.ColliderDesc.capsule(shape.half, shape.radius).setTranslation(place.x, place.y, place.z).setRotation(turn);
}

const hinges = new Map<string, T.Vector3 | undefined>();
const bindUpper = new T.Matrix4(), bindLower = new T.Matrix4(), bindBone = new T.Matrix4(), bindTurn = new T.Quaternion(), bindScale = new T.Vector3();

/** The axis a limb was modelled to bend about, in its upper bone's own frame. */
export function bindHinge(key: string, root: T.Object3D, upper: T.Bone, lower: T.Bone): T.Vector3 | undefined {
  if (hinges.has(key)) return hinges.get(key);
  let axis: T.Vector3 | undefined;
  shownParts(root, node => {
    if (axis || !(node instanceof T.SkinnedMesh)) return;
    const {bones, boneInverses} = node.skeleton, cloud = skinCloud(node);
    const a = bones.indexOf(upper), b = bones.indexOf(lower);
    if (!cloud || a < 0 || b < 0) return;
    bindUpper.copy(boneInverses[a]).invert(); bindLower.copy(boneInverses[b]).invert();
    const hip = new T.Vector3().setFromMatrixPosition(bindUpper), knee = new T.Vector3().setFromMatrixPosition(bindLower);
    const foot = new T.Vector3(), probe = new T.Vector3();
    let reach = 0;
    for (const [index, points] of cloud) {
      let owner: T.Object3D | null = bones[index];
      while (owner && owner !== lower) owner = owner.parent;
      if (!owner) continue;
      bindBone.copy(boneInverses[index]).invert();
      for (let i = 0; i < points.length; i += 3) {
        const length = probe.fromArray(points, i).applyMatrix4(bindBone).distanceToSquared(knee);
        if (length > reach) {reach = length; foot.copy(probe);}
      }
    }
    if (!reach) return;
    const bend = knee.clone().sub(hip).normalize().cross(foot.sub(knee).normalize());
    if (bend.length() < .08) return;
    bindUpper.decompose(probe, bindTurn, bindScale);
    axis = bend.normalize().applyQuaternion(bindTurn.invert());
  });
  hinges.set(key, axis);
  return axis;
}
