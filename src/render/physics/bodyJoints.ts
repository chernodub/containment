import type {ImpulseJoint, RevoluteImpulseJoint} from '@dimforge/rapier3d-simd-compat';
import * as T from 'three';

const ANG_X = 3, ANG_Y = 4, ANG_Z = 5;
const BALL = [ANG_X, ANG_Y, ANG_Z] as const;

/** The solver limits and drives any angular axis of a ball joint, but the JS
 * wrapper hands ball joints back untyped and exposes neither. Reach the same
 * calls through its joint set. */
type JointSet = {
  jointSetLimits(handle: number, axis: number, min: number, max: number): void;
  jointConfigureMotorPosition(handle: number, axis: number, target: number, stiffness: number, damping: number): void;
};
const jointSet = (joint: ImpulseJoint) => (joint as unknown as {rawSet: JointSet}).rawSet;

export function limitBall(joint: ImpulseJoint, twist: number, swing: number): void {
  const set = jointSet(joint);
  set.jointSetLimits(joint.handle, ANG_X, -twist, twist);
  set.jointSetLimits(joint.handle, ANG_Y, -swing, swing);
  set.jointSetLimits(joint.handle, ANG_Z, -swing, swing);
}

/** Muscle: pull toward the pose at death. With no stiffness it is flesh, which
 * only resists being moved quickly. */
export function holdBall(joint: ImpulseJoint, stiffness: number, damping: number): void {
  const set = jointSet(joint);
  for (const axis of BALL) set.jointConfigureMotorPosition(joint.handle, axis, 0, stiffness, damping);
}

export function holdHinge(joint: RevoluteImpulseJoint, target: number, stiffness: number, damping: number): void {
  joint.configureMotorPosition(target, stiffness, damping);
}

export type Hinge = {axis: T.Vector3; min: number; max: number};
const cross = new T.Vector3();

/** Knee axis and the travel left from this pose. `upper` and `lower` run along
 * the two segments; `bind` is the axis the limb was modelled to bend about. */
export function hinge(upper: T.Vector3, lower: T.Vector3, bind: T.Vector3 | undefined, flex: readonly [number, number]): Hinge {
  const u = upper.clone().normalize(), l = lower.clone().normalize();
  cross.crossVectors(u, l);
  const bend = cross.length();
  const axis = new T.Vector3();
  // A bent live limb shows its own plane. A straight one falls back on the rig.
  if (bend > .2 && (!bind || cross.dot(bind) > -.1 * bend)) axis.copy(cross).divideScalar(bend);
  else if (bind) axis.copy(bind);
  else if (bend > 1e-3) axis.copy(cross).divideScalar(bend);
  else axis.set(0, 1, 0).cross(u).normalize();
  if (axis.lengthSq() < .5) axis.set(1, 0, 0);
  u.addScaledVector(axis, -u.dot(axis)).normalize();
  l.addScaledVector(axis, -l.dot(axis)).normalize();
  const turn = Math.atan2(cross.crossVectors(u, l).dot(axis), u.dot(l));
  return {axis, min: Math.min(-.04, flex[0] - turn), max: Math.max(.04, flex[1] - turn)};
}
