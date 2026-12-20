import * as T from 'three';
import type Rapier from '@dimforge/rapier3d-simd-compat';
import type { RigidBody, World } from '@dimforge/rapier3d-simd-compat';

type Piece = {mesh: T.Mesh; body?: RigidBody; age: number};

const directions: T.Vector3[] = [];
for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
  if (x || y || z) directions.push(new T.Vector3(x, y, z));
}

/** A small convex proxy keeps the tooth, toe and shoulder tips. Sampling
 * extrema avoids sending thousands of UV seam duplicates to the hull solver. */
function hull(geometry: T.BufferGeometry) {
  const pos = geometry.getAttribute('position'), point = new T.Vector3();
  const extremes = new Float32Array(directions.length * 3);
  const distances = new Float32Array(directions.length).fill(-Infinity);
  for (let i = 0; i < pos.count; i++) {
    point.fromBufferAttribute(pos, i);
    // Opposite directions share a dot product. Preserve both Float32
    // comparisons and the original point order supplied to Rapier.
    for (let index = 0; index < directions.length / 2; index++) {
      const d = point.dot(directions[index]);
      if (d > distances[index]) {
        distances[index] = d;
        point.toArray(extremes, index * 3);
      }
      const opposite = directions.length - 1 - index;
      if (-d > distances[opposite]) {
        distances[opposite] = -d;
        point.toArray(extremes, opposite * 3);
      }
    }
  }
  return extremes;
}

/** Room-scoped bodies share the ragdoll clock and static deck, but never
 * collide with actors or each other. Sleeping pieces retain no physics. */
export class LooseParts {
  private pieces: Piece[] = [];
  active = 0;
  get count() {return this.pieces.length;}

  constructor(private world: World, private api: typeof Rapier, private groups: number) {}

  add(mesh: T.Mesh, velocity: T.Vector3, spin: T.Vector3, low: boolean) {
    const shape = this.api.ColliderDesc.convexHull(hull(mesh.geometry));
    if (!shape) return false;
    const {x,y,z} = mesh.position;
    const body = this.world.createRigidBody(this.api.RigidBodyDesc.dynamic()
      .setTranslation(x,y,z)// Thrown harder to clear the body under BODY_GRAVITY.
      .setLinvel(velocity.x,velocity.y*1.5,velocity.z).setAngvel(spin)
      .setLinearDamping(.72).setAngularDamping(1.38).setCcdEnabled(true));
    this.world.createCollider(shape.setCollisionGroups(this.groups).setFriction(.87).setRestitution(.26), body);
    this.pieces.push({mesh,body,age:0});
    this.active++;
    this.trim(low);
    return true;
  }

  private settle(piece: Piece) {
    if (!piece.body) return;
    this.world.removeRigidBody(piece.body);
    piece.body = undefined;
    this.active--;
  }

  update(dt: number) {
    for (let i = this.pieces.length - 1; i >= 0; i--) {
      const piece = this.pieces[i], {mesh, body} = piece;
      piece.age += dt;
      if (body) {
        mesh.position.copy(body.translation());
        mesh.quaternion.copy(body.rotation());
        if (body.isSleeping()) this.settle(piece);
      }
      if (piece.age > 17.5) mesh.scale.setScalar(1 - T.MathUtils.smoothstep(piece.age, 17.5, 18));
      if (piece.age >= 18 || mesh.position.y < -12) this.remove(i);
    }
  }

  private remove(i: number) {
    const [piece] = this.pieces.splice(i, 1);
    this.settle(piece);
    piece.mesh.removeFromParent();
    // The renderer retains prepared buffers for the next wave. Overflow
    // pieces still own their one-off buffers until this exact retirement.
    if (!piece.mesh.geometry.userData.sharedAsset) piece.mesh.geometry.dispose();
  }

  trim(low: boolean) {
    while (this.count > (low ? 9 : 18)) this.remove(0);
  }

  clear() {while (this.count) this.remove(this.count - 1);}
}
