import * as T from 'three';
import {bodyClass} from '../physics/bodyTypes';

/** Additive secondary motion for living bodies, applied after the authored pose.
 *
 * One formula serves every family. A contact carries momentum J at a point r.
 * Each part answers with r × J over its own moment of inertia, so the same
 * round that snaps a Crawler only shudders a Brute's plate. Free ends take no
 * momentum of their own: they lag behind the part that carries them and whip
 * through late. Leg roots keep their authored place, so feet stay planted.
 *
 * Offsets live in the actor's own space (+Z forward, +X the creature's left,
 * metres and radians). Nothing here is returned to gameplay.
 */

/** One contact, already expressed in the world. Emitters reuse the object. */
export interface Blow {
  /** Travel of the round in the world, unit length on the deck plane. */
  dx: number; dz: number;
  /** Point of contact in world metres. NaN when the source has no point. */
  x: number; z: number;
  /** Momentum in kg m/s. */
  momentum: number;
  /** Part of automatic fire: more held lean, less jolt. */
  automatic: boolean;
  /** A volley, break or precise hit. Buckles the struck side. */
  heavy: boolean;
}

type Role = 'core' | 'bend' | 'head' | 'limb' | 'sac';
type Character = Readonly<{
  /** Effective share of body mass that resists this part's rotation. */
  share: number;
  /** Frequency for a 70 kg body. Mass slows it by the cube root. */
  hz: number;
  damp: number;
  /** Angle in radians the part approaches but never passes. */
  limit: number;
  /** Share of the held lean under sustained fire. */
  lean: number;
  /** How much of its carrier's acceleration a free end fails to follow. */
  lag: number;
}>;
const ROLES: Readonly<Record<Role, Character>> = {
  core: {share: 1, hz: 4.2, damp: .40, limit: .34, lean: .30, lag: 0},
  bend: {share: .50, hz: 4.6, damp: .34, limit: .36, lean: .20, lag: .35},
  head: {share: .34, hz: 4.2, damp: .22, limit: .72, lean: -.16, lag: .85},
  limb: {share: .34, hz: 4.4, damp: .32, limit: .50, lean: .06, lag: .60},
  sac: {share: .40, hz: 2.5, damp: .14, limit: .50, lean: 0, lag: .95},
};
/** `end` marks the far end of the part; `on` is the carrier when it is not a
 * skeleton ancestor, such as a belly that owns the spine in the source rig. */
type PartSpec = Readonly<{bone: string; end: string; role: Role; on?: string; pins?: readonly string[];
  /** How far off this part still catches a round. Broad plates go below 1. */
  catch?: number;
  /** Reaches the deck at rest, so it gives upward and never down into it. */
  rests?: boolean} & Partial<Character>>;
type Rig = Readonly<{parts: readonly PartSpec[]; legs: readonly (readonly [bone: string, end: string])[]; shiftCap?: number}>;

const RIGS: Record<string, Rig> = {
  crawler: {
    parts: [
      {bone: 'chest', end: 'socket_mouth', role: 'core', limit: .46, damp: .30, lean: .34},
      {bone: 'tail', end: 'socket_tail', role: 'sac', hz: 4.0, damp: .20, limit: .60, share: .30},
    ],
    legs: [['leg0_upper', 'leg0_lower'], ['leg1_upper', 'leg1_lower'], ['leg2_upper', 'leg2_lower'],
      ['leg3_upper', 'leg3_lower'], ['leg4_upper', 'leg4_lower'], ['leg5_upper', 'leg5_lower']],
  },
  stalker: {
    parts: [
      {bone: 'torso', end: 'neck_lo', role: 'core', limit: .34, lean: .20},
      {bone: 'chest', end: 'neck_hi', role: 'bend', limit: .50, damp: .30, lean: .34, share: .42},
      {bone: 'neck_lo', end: 'head', role: 'head', damp: .26, limit: .50, lean: -.10},
      {bone: 'head', end: 'mandibleR', role: 'head', damp: .18, hz: 4.8},
      {bone: 'arm_upL', end: 'clawL', role: 'limb'},
      {bone: 'arm_upR', end: 'clawR', role: 'limb'},
      {bone: 'big_butt', end: 'sting', role: 'sac', hz: 3.2, damp: .20, limit: .40},
      {bone: 'mid_butt', end: 'sting', role: 'sac', hz: 5.2, damp: .18, share: .20, lag: .5},
    ],
    legs: [['leg_front_upL', 'leg_front_midL'], ['leg_front_upR', 'leg_front_midR'],
      ['leg_back_upL', 'leg_back_midL'], ['leg_back_upR', 'leg_back_midR']],
  },
  spitter: {
    parts: [
      {bone: 'spine', end: 'neck', role: 'core', limit: .26, damp: .44},
      {bone: 'spine2', end: 'head', role: 'bend', limit: .34},
      {bone: 'neck', end: 'socket_mouth', role: 'head', limit: .46},
      {bone: 'handL', end: 'clawL', role: 'limb'},
      {bone: 'handR', end: 'clawR', role: 'limb'},
      // The source rig hangs the spine from the belly. Pin everything it carries
      // and let the belly itself slosh behind the body.
      {bone: 'bum', end: 'spine', role: 'sac', on: 'spine', hz: 2.1, damp: .13, limit: .40, share: .55, pins: ['spine', 'leg_bL', 'leg_bR']},
    ],
    legs: [['leg_mL', 'leg_m3L'], ['leg_mR', 'leg_m3R'], ['leg_bL', 'leg_b3L'], ['leg_bR', 'leg_b3R']],
  },
  carrier: {
    parts: [
      {bone: 'body', end: 'body002', role: 'core', hz: 3.0, limit: .20, damp: .44},
      {bone: 'head', end: 'mandible_upL', role: 'head', limit: .40, damp: .30},
      {bone: 'tail', end: 'tip', role: 'sac', hz: 2.5, damp: .24, limit: .34, share: .50, lag: .8},
      {bone: 'tail001', end: 'tip', role: 'sac', hz: 3.4, damp: .20, limit: .38, share: .34, lag: .45},
      {bone: 'tip', end: 'socket_brood', role: 'sac', hz: 4.2, damp: .16, limit: .46, share: .24, lag: .45},
      {bone: 'upper_armL', end: 'clawL', role: 'limb', limit: .26, lag: .35, rests: true},
      {bone: 'upper_armR', end: 'clawR', role: 'limb', limit: .26, lag: .35, rests: true},
    ],
    legs: [['leg_frontL', 'leg_front002L'], ['leg_frontR', 'leg_front002R'], ['leg_middleL', 'leg_middle002L'],
      ['leg_middleR', 'leg_middle002R'], ['leg_backL', 'leg_back002L'], ['leg_backR', 'leg_back002R']],
  },
  brute: {
    parts: [
      {bone: 'chest', end: 'socket_ram', role: 'core', hz: 3.0, limit: .26, damp: .44, lean: .34},
      {bone: 'neck', end: 'socket_ram', role: 'head', limit: .34, damp: .40, share: .16},
      {bone: 'shoulderl', end: 'clawl', role: 'limb', limit: .40, damp: .48, share: .18, hz: 4.2, lag: .5, catch: .25, rests: true},
      {bone: 'shoulderr', end: 'clawr', role: 'limb', limit: .40, damp: .48, share: .18, hz: 4.2, lag: .5, catch: .25, rests: true},
    ],
    // The pelvis carries all four legs.
    legs: [['tail', 'legbackl']],
  },
  matron: {
    parts: [
      {bone: 'mantle', end: 'skull', role: 'core', limit: .14, damp: .60},
      {bone: 'skull', end: 'socket_attack', role: 'head', limit: .26, damp: .40},
      {bone: 'brood_sac', end: 'socket_brood', role: 'sac', hz: 2.6, damp: .20, limit: .30},
    ],
    legs: [],
  },
  marine: {
    parts: [
      {bone: 'hips', end: 'ribs', role: 'core', hz: 3.1, limit: .28, damp: .46, lean: .18},
      {bone: 'spine', end: 'neck', role: 'bend', hz: 3.6, limit: .38, damp: .42, lean: .20},
      {bone: 'shoulderL', end: 'upper_armL', role: 'limb', hz: 4.8, limit: .42, damp: .30, share: .52},
      {bone: 'shoulderR', end: 'upper_armR', role: 'limb', hz: 4.8, limit: .42, damp: .30, share: .52},
      {bone: 'neck', end: 'head', role: 'head', hz: 4.4, limit: .42, damp: .30, share: .85},
    ],
    // MarineMotion solves real two-bone knee-bend IK onto planted boots in absorb().
    legs: [],
    shiftCap: 10,
  },
};
RIGS.warden = RIGS.brute;

const GAIN = 1.70;
/** Guardian plate passes on this share of a blow unless it breaks or staggers. */
const GUARDIAN_KG = 700, GUARDIAN_GIVE = .58;
const ROD = .35;
const ASLEEP_ANGLE = 3e-3, ASLEEP_SPEED = 4e-2;

/** Damped spring over one frame, solved exactly. Stable at any frame time. */
class Step {
  xx = 1; xv = 0; vx = 0; vv = 1;
  private frequency = -1; private damp = -1; private dt = -1;
  /** Frames repeat their length, so most calls keep the last solution. */
  set(frequency: number, damp: number, dt: number): this {
    if (frequency === this.frequency && damp === this.damp && Math.abs(dt - this.dt) < 1e-4) return this;
    this.frequency = frequency; this.damp = damp; this.dt = dt;
    const w = 2 * Math.PI * frequency;
    if (damp >= .999) {
      const e = Math.exp(-w * dt);
      this.xx = e * (1 + w * dt); this.xv = e * dt;
      this.vx = -e * w * w * dt; this.vv = e * (1 - w * dt);
      return this;
    }
    const wd = w * Math.sqrt(1 - damp * damp), e = Math.exp(-damp * w * dt);
    const c = Math.cos(wd * dt), s = Math.sin(wd * dt) / wd;
    this.xx = e * (c + damp * w * s); this.xv = e * s;
    this.vx = -e * w * w * s; this.vv = e * (c - damp * w * s);
    return this;
  }
}

/** A three-axis spring. Parts use it for rotation, the core also for travel. */
class Spring {
  x = 0; y = 0; z = 0;
  vx = 0; vy = 0; vz = 0;
  // Momentum still travelling along the chain towards this part.
  px = 0; py = 0; pz = 0; wait = 0;

  clear() {
    this.x = this.y = this.z = this.vx = this.vy = this.vz = 0;
    this.px = this.py = this.pz = this.wait = 0;
  }
  kick(x: number, y: number, z: number, delay = 0) {
    if (delay <= 0) { this.vx += x; this.vy += y; this.vz += z; return; }
    this.wait = this.wait > 0 ? Math.min(this.wait, delay) : delay;
    this.px += x; this.py += y; this.pz += z;
  }
  arrive(dt: number) {
    if (this.wait <= 0) return;
    this.wait -= dt;
    if (this.wait > 1e-4) return;
    this.vx += this.px; this.vy += this.py; this.vz += this.pz;
    this.px = this.py = this.pz = this.wait = 0;
  }
  cap(speed: number) {
    const square = this.vx * this.vx + this.vy * this.vy + this.vz * this.vz;
    if (square <= speed * speed) return;
    const k = speed / Math.sqrt(square);
    this.vx *= k; this.vy *= k; this.vz *= k;
  }
  advance(step: Step, tx: number, ty: number, tz: number) {
    const x = this.x - tx, y = this.y - ty, z = this.z - tz;
    this.x = tx + x * step.xx + this.vx * step.xv;
    this.y = ty + y * step.xx + this.vy * step.xv;
    this.z = tz + z * step.xx + this.vz * step.xv;
    this.vx = x * step.vx + this.vx * step.vv;
    this.vy = y * step.vx + this.vy * step.vv;
    this.vz = z * step.vx + this.vz * step.vv;
  }
  get moving() {
    return this.wait > 0 || Math.abs(this.x) + Math.abs(this.y) + Math.abs(this.z) > ASLEEP_ANGLE
      || Math.abs(this.vx) + Math.abs(this.vy) + Math.abs(this.vz) > ASLEEP_SPEED;
  }
}

/** A bone whose authored transform returns before the next clip sample. */
type Kept = {bone: T.Object3D; q: T.Quaternion; p: T.Vector3};
type Part = Character & {
  bone: T.Object3D; role: Role;
  spring: Spring; step: Step;
  /** Centre of the part, from its joint, at rest. */
  arm: T.Vector3; joint: T.Vector3; length: number; side: number;
  /** Skeleton nodes between the previous evaluated part and this bone. */
  path: T.Object3D[]; parent: number; carrier: number; hops: number;
  /** World-free orientation of the bone after this layer. */
  turn: T.Quaternion;
  lastX: number; lastY: number; lastZ: number;
  dx: number; dy: number; dz: number;
  catch: number; rests: boolean;
  pins: Pin[];
};
/** Keeps a carried bone, and the foot below it, where the clip placed it. */
type Pin = {bone: T.Object3D; path: T.Object3D[]; leg?: Leg;
  /** Legs on one carrier share one correction, solved by the first of them. */
  same: boolean};
type Leg = {spring: Spring; arm: T.Vector3; length: number};

const parentTurn = new T.Quaternion(), offset = new T.Quaternion(), inverse = new T.Quaternion();
const before = new T.Quaternion(), beforeAt = new T.Vector3(), point = new T.Vector3(), chain = new T.Quaternion();
const axis = new T.Vector3(), undoTurn = new T.Quaternion(), undoAt = new T.Vector3();

/** Turn a bone about an actor-space axis. `parentTurn` holds its parent. */
function turnBone(bone: T.Object3D, x: number, y: number, z: number, limit: number) {
  const angle = Math.sqrt(x * x + y * y + z * z);
  if (angle < 1.5e-3) return;
  // Approach the anatomical limit smoothly instead of stopping on it.
  const held = angle / Math.sqrt(1 + (angle / limit) ** 2);
  axis.set(x / angle, y / angle, z / angle).applyQuaternion(inverse.copy(parentTurn).conjugate());
  bone.quaternion.premultiply(offset.setFromAxisAngle(axis, held));
}

export class HitSprings {
  private readonly parts: Part[] = [];
  private readonly legs: Leg[] = [];
  private readonly kept: Kept[] = [];
  /** Claws, feet and tail tips. */
  private readonly tips: T.Object3D[] = [];
  private readonly shift = new Spring();
  private readonly shiftStep = new Step();
  private readonly legStep = new Step();
  private lastShiftX = 0; private lastShiftY = 0; private lastShiftZ = 0;
  private applied = false;
  /** Restored bones whose matrices wait for this frame's pose. */
  private stale = false;
  private awake = false;
  private visible = true;
  private kg: number;
  private pace = 1;
  private readonly restScale: number;
  private readonly height: number;
  private readonly maxShiftSpeed: number;
  // Held lean, as accumulated speed in m/s, with the time since the last contact.
  private leanX = 0; private leanZ = 0; private leanAge = 1;
  private rounds = 0;
  private droopSide = 0; private droop = 0; private droopHold = 0;
  private landingHold = 0;
  private gain = 1;
  private calm = false;
  private hush = 0;
  // Airborne velocity in the body's own frame. Legs leave the deck with it.
  private air = 0; private flying = false; private loose = 1;
  private flightX = 0; private flightY = 0; private flightZ = 0;

  constructor(private readonly root: T.Object3D, private readonly asset: T.Object3D, family: string,
    private readonly radius: number, height: number) {
    this.height = height;
    this.restScale = asset.scale.y;
    this.kg = bodyClass(family).kg;
    this.pace = Math.cbrt(70 / this.kg);
    const rig = RIGS[family];
    this.maxShiftSpeed = rig?.shiftCap ?? 6;
    if (!rig) return;
    root.updateMatrixWorld(true);
    const toRoot = root.matrixWorld.clone().invert();
    const at = (name: string) => {
      const node = asset.getObjectByName(name);
      return node && node.getWorldPosition(new T.Vector3()).applyMatrix4(toRoot);
    };
    const find = (name: string) => asset.getObjectByName(name);
    const keep = (bone: T.Object3D) => {
      if (!this.kept.some(k => k.bone === bone)) this.kept.push({bone, q: new T.Quaternion(), p: new T.Vector3()});
    };
    /** Nodes strictly between `bone` and the nearest listed ancestor. */
    const climb = (bone: T.Object3D, owners: readonly T.Object3D[]): [T.Object3D[], number] => {
      const path: T.Object3D[] = [];
      for (let node = bone.parent; node && node !== asset.parent; node = node.parent) {
        const owner = owners.indexOf(node);
        if (owner >= 0) return [path.reverse(), owner];
        path.push(node);
      }
      return [path.reverse(), -1];
    };
    const evaluated: T.Object3D[] = [];
    for (const spec of rig.parts) {
      const bone = find(spec.bone), joint = at(spec.bone), end = at(spec.end);
      if (!bone || !joint || !end) continue;
      const arm = end.clone().sub(joint).multiplyScalar(.5);
      const [path, parent] = climb(bone, evaluated);
      const carrier = spec.on ? evaluated.indexOf(find(spec.on)!) : parent;
      const part: Part = {...ROLES[spec.role], ...spec, bone, spring: new Spring(), step: new Step(), arm, joint,
        length: Math.max(arm.length() * 2, height * .16), side: Math.abs(joint.x) < .02 ? 0 : Math.sign(joint.x),
        path, parent, carrier, hops: carrier < 0 ? 0 : this.parts[carrier].hops + 1,
        turn: new T.Quaternion(), lastX: 0, lastY: 0, lastZ: 0, dx: 0, dy: 0, dz: 0, catch: spec.catch ?? 1, rests: !!spec.rests, pins: []};
      for (const name of spec.pins ?? []) {
        const pinned = find(name);
        if (pinned) part.pins.push({bone: pinned, path: climb(pinned, [bone])[0], same: false});
      }
      evaluated.push(bone);
      this.parts.push(part);
      keep(bone);
    }
    for (const [name, end] of rig.legs) {
      const bone = find(name), joint = at(name), far = at(end);
      if (!bone || !joint || !far) continue;
      const leg: Leg = {spring: new Spring(), arm: far.sub(joint), length: 0};
      leg.length = Math.max(leg.arm.length(), height * .12);
      this.legs.push(leg);
      // The core is always evaluated first. A pelvis also carries its own legs.
      const core = this.parts[0], held = this.parts.flatMap(p => p.pins).find(pin => pin.bone === bone);
      if (held) held.leg = leg;
      else if (core) {
        const [between, owner] = climb(bone, [core.bone]);
        if (owner === 0) core.pins.push({bone, path: between, leg, same: false});
      }
      keep(bone);
    }
    for (const part of this.parts) part.pins.forEach((pin, i) => {
      const last = part.pins[i - 1];
      pin.same = !!last && last.path.length === pin.path.length && last.path.every((node, n) => node === pin.path[n]);
      keep(pin.bone);
    });
    // Collect every leaf foot/leg tip under leg roots (so multi-leg subtrees like
    // the brute pelvis track all four feet) plus distal head, limb and sac tips.
    for (const [name] of rig.legs) {
      const rootBone = find(name);
      if (!rootBone) continue;
      let added = false;
      rootBone.traverse(node => {
        if (node === rootBone || node.name.startsWith('socket') || !(node instanceof T.Bone)) return;
        const hasChildBone = node.children.some(c => c instanceof T.Bone && !c.name.startsWith('socket'));
        if (!hasChildBone && !this.tips.includes(node)) { this.tips.push(node); added = true; }
      });
      if (!added && !this.tips.includes(rootBone)) this.tips.push(rootBone);
    }
    for (const name of rig.parts.filter(p => p.role === 'limb' || p.role === 'sac' || p.role === 'head').map(p => p.bone)) {
      // The far end of the limb or head, whatever the source rig calls it.
      let tip: T.Object3D | undefined, reach = -1;
      const joint = at(name);
      if (joint) find(name)!.traverse(node => {
        const length = node.name.startsWith('socket') ? -1 : node.getWorldPosition(point).applyMatrix4(toRoot).distanceTo(joint);
        if (length > reach) { reach = length; tip = node; }
      });
      if (tip && !this.tips.includes(tip)) this.tips.push(tip);
    }
  }

  /** A ranked body keeps its skeleton but not its mass. */
  setClass(family: string, elite = false) {
    this.setMass(bodyClass(family,elite).kg);
  }

  setMass(kg: number) {
    if (kg === this.kg) return;
    this.kg = kg;
    this.pace = Math.cbrt(70 / kg);
  }

  get active() { return this.awake; }

  setOptions(strength: number, reduced: boolean) {
    this.gain = T.MathUtils.clamp(strength, 0, 1) * (reduced ? .3 : 1);
    this.calm = reduced;
    if (this.gain <= 0) this.settle();
  }

  /** Hidden bodies do no work and return at rest, not mid-swing. */
  setVisible(visible: boolean) {
    if (!visible && this.visible) this.settle();
    this.visible = visible;
  }

  private get listening() { return this.visible && this.gain > 0 && this.parts.length > 0; }
  /** Attached sizes follow elite and boss fitting without another measurement. */
  private get size() { return this.asset.scale.y / this.restScale; }

  hit(blow: Readonly<Blow>) {
    if (!this.listening || blow.momentum <= 0) return;
    this.awake = true;
    const yaw = this.root.rotation.y, c = Math.cos(yaw), s = Math.sin(yaw);
    const dx = blow.dx * c - blow.dz * s, dz = blow.dx * s + blow.dz * c;
    const size = this.size, height = this.height * size;
    // Reset wander counter on fresh bursts so new shots don't drift randomly.
    if (this.leanAge > .35) this.rounds = 0;
    // Automatic rounds walk over the body instead of drumming on one point.
    const spread = Math.sin(++this.rounds * 2.4);
    let x = 0, z = 0;
    if (blow.x === blow.x && blow.z === blow.z) {
      const wx = blow.x - this.root.position.x, wz = blow.z - this.root.position.z;
      x = wx * c - wz * s; z = wx * s + wz * c;
      const reach = Math.hypot(x, z);
      if (reach > this.radius) { x *= this.radius / reach; z *= this.radius / reach; }
      // A burst wanders across the silhouette from one shoulder to the other.
      if (blow.automatic) { const wander = Math.sin(this.rounds * 1.7) * this.radius * .45; x -= dz * wander; z += dx * wander; }
    } else { x = -dx * this.radius * .7; z = -dz * this.radius * .7; }
    const y = height * (.56 + .11 * spread);

    const quiet = 1 - .35 * this.hush;
    const follow = blow.automatic && this.leanAge < .2;
    const jolt = blow.momentum * GAIN * quiet * (follow ? .72 : 1);
    const jx = dx * jolt, jz = dz * jolt;

    const give = this.kg > GUARDIAN_KG ? GUARDIAN_GIVE : 1;
    const struck = this.nearest(x, y, z, size);
    const core = this.parts[0];
    // Core rocks immediately over planted feet so limbs whip with the shot instead of yanking backward.
    const inertia = ROD * this.kg * this.span(size);
    core.spring.kick(y * jz / inertia, ((z + core.length * size * .30) * jx - x * jz) * 1.5 / inertia, -y * jx / inertia);
    const speed = jolt / this.kg;
    this.shift.kick(dx * speed, -speed * .34, dz * speed);
    if (struck) {
      const rx = x - struck.joint.x * size, ry = y - struck.joint.y * size, rz = z - struck.joint.z * size;
      const length = Math.min(struck.length, this.height * .42) * size, mass = ROD * struck.share * this.kg * (length * length + .04);
      const share = .5 * give / mass;
      struck.spring.kick((ry * jz) * share, (rz * jx - rx * jz) * share, (-ry * jx) * share);
    }

    // Repeated contacts stack into one lean, held a little longer than a beat
    // of automatic fire. Each family answers in proportion to its mass.
    const carried = Math.exp(-this.leanAge / .5), added = blow.momentum * quiet / this.kg;
    this.leanX = this.leanX * carried + dx * added;
    this.leanZ = this.leanZ * carried + dz * added;
    this.leanAge = 0;
    if (blow.heavy) {
      const lateral = Math.abs(x) > .05 ? x : -dx || spread;
      this.droopSide = Math.sign(lateral) || 1;
      this.droop = Math.max(this.droop, quiet * give * added / (added + 1.1));
      this.droopHold = .08 + .10 * Math.cbrt(this.kg / 70);
    }
    this.cap();
  }

  /** Speed the mass keeps when its feet stop, start or turn under it: a
   * landing, a wall, a launch, a strike reaching its end. World m/s. */
  brace(vx: number, vy: number, vz: number) {
    const yaw = this.root.rotation.y, c = Math.cos(yaw), s = Math.sin(yaw);
    this.surge(vx * c - vz * s, vy, vx * s + vz * c);
  }

  /** The same in the actor's own frame. Free ends carry on past the core. */
  surge(x: number, y: number, z: number, core = 1) {
    if (!this.listening) return;
    this.awake = true;
    this.shift.kick(x * core, y * core, z * core);
    // The limbs arrive with the body, so the core does not drag them here.
    this.lastShiftX += x * core; this.lastShiftY += y * core; this.lastShiftZ += z * core;
    const reach = Math.max(this.parts[0].length, this.height * .34) * this.size;
    this.parts[0].spring.kick(z * core * .5 / reach, 0, -x * core * .5 / reach);
    for (const part of this.parts) {
      if (!part.lag) continue;
      const {x: ax, y: ay, z: az} = part.arm, k = part.lag * .6 / Math.max(.03, (ax * ax + ay * ay + az * az) * 2 * this.size);
      part.spring.kick((ay * z - az * y) * k, (az * x - ax * z) * k, (ax * y - ay * x) * k);
    }
    this.cap();
  }

  /** Absorb a surviving touchdown into a weighted crouch without pogo rebound. */
  land(x: number, y: number, z: number) {
    if (!this.listening) return;
    this.awake = true;
    this.landingHold = .38;
    const scale = Math.min(1, this.height * this.size / 1.4);
    const down = Math.max(-2.4 * scale, Math.min(0, y * scale));
    this.shift.kick(x, down, z);
    this.lastShiftX += x; this.lastShiftY += down; this.lastShiftZ += z;
    const reach = Math.max(this.parts[0].length, this.height * .34) * this.size;
    this.parts[0].spring.kick(z * .35 / reach, 0, -x * .35 / reach);
    for (const part of this.parts) {
      if (!part.lag) continue;
      const {x: ax, y: ay, z: az} = part.arm;
      // Keep arms and head from stabbing downward through the deck on touchdown.
      const k = part.lag * (part.role === 'limb' ? .22 : .32) / Math.max(.04, (ax * ax + ay * ay + az * az) * 2 * this.size);
      part.spring.kick((ay * z - az * down * .45) * k, (az * x - ax * z) * k, (ax * down * .45 - ay * x) * k);
    }
    this.cap();
  }

  /** Scatter the feet for the scrabble after a light body lands. */
  scrabble(speed: number) {
    if (!this.listening) return;
    this.awake = true;
    for (let i = 0; i < this.legs.length; i++) {
      const side = i % 2 ? 1 : -1;
      this.legs[i].spring.kick(side * speed, 0, (i % 3 - 1) * speed * .5);
    }
  }

  /** Velocity of a thrown body in its own tumbling frame, metres per second.
   * `loose` frees the legs as they clear the deck. */
  fly(x: number, y: number, z: number, loose = 1) {
    if (!this.listening) return;
    this.awake = this.flying = true;
    this.loose = loose;
    // Nothing to sink into or buckle over while the deck is out of reach.
    this.droop = this.droopHold = 0;
    if (this.shift.y < 0 || this.shift.vy < 0) { this.lastShiftY -= this.shift.vy; this.shift.y = this.shift.vy = 0; }
    this.flightX = x; this.flightY = y; this.flightZ = z;
  }
  touchdown() { this.flying = false; }

  /** How far the displayed limbs reach below the deck. Walks the skeleton, so
   * only a thrown body asks. */
  sunk() {
    let low = Infinity;
    for (const tip of this.tips) {
      // The claw itself carries on past its last joint.
      const joint = tip.parent!.getWorldPosition(axis).y, y = tip.getWorldPosition(point).y;
      low = Math.min(low, y + Math.min(0, y - joint) * .72);
    }
    return low === Infinity ? 0 : Math.max(0, this.root.position.y - low);
  }

  /** Keep a committed attack readable while the body is still reacting. */
  commit(phase: 'approach' | 'windup' | 'strike' | 'recovery') {
    this.hush = phase === 'windup' ? 1 : phase === 'strike' ? .8 : 0;
  }

  /** Squared radius of gyration scale: how far the mass sits from the pivot. */
  private span(size: number) {
    const reach = Math.max(this.parts[0].length, this.height * .34) * size;
    return reach * reach + .9 * this.radius * this.radius;
  }

  /** The plate, limb or head that takes the round before the trunk does. A
   * trailing sac answers only when the trunk is not in front of it. */
  private nearest(x: number, y: number, z: number, size: number) {
    let best: Part | undefined, distance = Infinity, trunk = Infinity;
    for (const part of this.parts) {
      const dx = x - (part.joint.x + part.arm.x) * size, dy = (y - (part.joint.y + part.arm.y) * size) * .6;
      const dz = z - (part.joint.z + part.arm.z) * size, d = dx * dx + dy * dy + dz * dz;
      if (part === this.parts[0]) trunk = d;
      else if (d * part.catch < distance && (part.role !== 'sac' || d < trunk)) { distance = d * part.catch; best = part; }
    }
    return best;
  }

  private cap() {
    // Past this speed a part would cross its whole range inside one frame.
    for (const part of this.parts) part.spring.cap(Math.min(22, part.limit * 2 * Math.PI * part.hz * this.pace * 1.8));
    this.shift.cap(Math.min(this.maxShiftSpeed, this.radius * .35 * 2 * Math.PI * this.parts[0].hz * this.pace * (this.maxShiftSpeed > 6 ? 3.2 : 1.8)));
  }

  /** Put the authored transforms back before another clip sample is written.
   * Follow with `update`, or with `rest` when no pose comes after it. */
  release() {
    if (!this.applied) return;
    for (const {bone, q, p} of this.kept) { bone.quaternion.copy(q); bone.position.copy(p); }
    this.applied = false;
    this.stale = true;
  }
  rest() {
    this.release();
    if (!this.stale) return;
    for (const {bone} of this.kept) bone.updateMatrix();
    this.stale = false;
  }

  /** Once per frame, after the authored pose. Free while the body is at rest. */
  update(dt: number) {
    if (!this.awake && !this.stale) return;
    this.advance(dt);
    this.apply();
  }

  private advance(dt: number) {
    if (!this.awake || dt <= 0) return;
    this.leanAge += dt;
    const held = this.leanAge < .155 ? this.leanAge / .5 : Infinity;
    let leanX = 0, leanZ = 0;
    if (held !== Infinity) {
      const decay = Math.exp(-held), x = this.leanX * decay, z = this.leanZ * decay;
      const total = Math.hypot(x, z), scale = total > 1e-6 ? 1 / (total + 2.2) : 0;
      leanX = x * scale; leanZ = z * scale;
    }
    this.droopHold = Math.max(0, this.droopHold - dt);
    if (!this.droopHold) this.droop = 0;
    this.landingHold = Math.max(0, this.landingHold - dt);
    const damped = this.hush ? Math.exp(-dt * 9 * this.hush) : 1;
    const rate = this.flying ? 1 - Math.exp(-dt * 30) : 1 - Math.exp(-dt * 16);
    this.air += ((this.flying ? this.loose : 0) - this.air) * rate;
    if (this.air < .002) this.air = 0;

    const core = this.parts[0];
    let moving = this.flying || this.air > 0 || held !== Infinity || this.droopHold > 0 || this.landingHold > 0;
    // Travel first: every free end feels the acceleration of the core.
    this.shift.arrive(dt);
    const shiftDamp = this.calm || this.landingHold > 0 ? .98 : Math.min(1, core.damp + .18);
    this.shiftStep.set(core.hz * this.pace * .85, shiftDamp, dt);
    this.shift.advance(this.shiftStep, leanX * this.radius * .22, -this.droop * this.height * this.size * .035, leanZ * this.radius * .22);
    if (this.landingHold > 0 && this.shift.y > 0) { this.shift.y = 0; this.shift.vy = Math.min(0, this.shift.vy); }
    const ax = this.shift.vx - this.lastShiftX, ay = this.shift.vy - this.lastShiftY, az = this.shift.vz - this.lastShiftZ;
    this.lastShiftX = this.shift.vx; this.lastShiftY = this.shift.vy; this.lastShiftZ = this.shift.vz;
    moving ||= this.shift.moving;

    const speed = Math.sqrt(this.flightX ** 2 + this.flightY ** 2 + this.flightZ ** 2);
    const trail = this.flying && speed > .2 ? speed / (speed + 9) / speed : 0;
    const lagGain = this.leanAge < .05 ? .45 : 1;
    for (const part of this.parts) {
      const spring = part.spring;
      if (part.lag) {
        const lag = part.lag * lagGain;
        const carrier = part.carrier < 0 ? undefined : this.parts[part.carrier];
        if (carrier) {
          spring.vx -= lag * carrier.dx; spring.vy -= lag * carrier.dy; spring.vz -= lag * carrier.dz;
        }
        const {x, y, z} = part.arm, k = lag * .55 / Math.max(.02, (x * x + y * y + z * z) * 2 * this.size);
        spring.vx -= (y * az - z * ay) * k; spring.vy -= (z * ax - x * az) * k; spring.vz -= (x * ay - y * ax) * k;
      }
      spring.arrive(dt);
      let tx = leanZ * part.lean, ty = 0, tz = -leanX * part.lean;
      if (this.droop) {
        if (part === core) tz -= this.droopSide * this.droop * part.limit * .7;
        else if (part.role === 'limb' && part.side === this.droopSide) { tx -= this.droop * part.limit * .9; tz -= this.droopSide * this.droop * part.limit * .5; }
      }
      if (trail && part !== core) {
        // Swing the part towards the wake of the body.
        const {x, y, z} = part.arm, k = -trail * part.limit * 1.5 / Math.max(.05, Math.sqrt(x * x + y * y + z * z));
        tx += (y * this.flightZ - z * this.flightY) * k;
        ty += (z * this.flightX - x * this.flightZ) * k;
        tz += (x * this.flightY - y * this.flightX) * k;
      }
      spring.advance(part.step.set(part.hz * this.pace, this.calm ? 1 : part.damp, dt), tx, ty, tz);
      if (part.rests && spring.x > 0) { spring.x = 0; spring.vx = Math.min(0, spring.vx); }
      if (damped !== 1) { spring.vx *= damped; spring.vy *= damped; spring.vz *= damped; }
      part.dx = spring.vx - part.lastX; part.dy = spring.vy - part.lastY; part.dz = spring.vz - part.lastZ;
      part.lastX = spring.vx; part.lastY = spring.vy; part.lastZ = spring.vz;
      moving ||= spring.moving;
    }
    if (this.air || this.flying) {
      this.legStep.set(5 * this.pace, this.calm ? 1 : .30, dt);
      for (let i = 0; i < this.legs.length; i++) {
        const {arm: {x, y, z}, spring, length} = this.legs[i], k = -trail * 1.15 / length;
        spring.advance(this.legStep, (y * this.flightZ - z * this.flightY) * k, (z * this.flightX - x * this.flightZ) * k,
          (x * this.flightY - y * this.flightX) * k);
        spring.cap(26);
      }
    }
    if (!moving) this.settle();
  }

  /** Add the offsets to the pose just sampled. */
  private apply() {
    if (this.applied) return;
    if (!this.awake || !this.parts.length) { this.rest(); return; }
    this.applied = true;
    this.stale = false;
    for (const {bone, q, p} of this.kept) { q.copy(bone.quaternion); p.copy(bone.position); }
    const gain = this.gain;
    for (let i = 0; i < this.parts.length; i++) {
      const part = this.parts[i], {bone, spring} = part;
      if (part.parent < 0) parentTurn.identity(); else parentTurn.copy(this.parts[part.parent].turn);
      for (const node of part.path) parentTurn.multiply(node.quaternion);
      before.copy(bone.quaternion); beforeAt.copy(bone.position);
      turnBone(bone, spring.x * gain, spring.y * gain, spring.z * gain, part.limit);
      if (i === 0) this.travel(bone, gain);
      bone.updateMatrix();
      part.turn.copy(parentTurn).multiply(bone.quaternion);
      for (const pin of part.pins) this.hold(pin, part);
    }
  }

  private travel(bone: T.Object3D, gain: number) {
    // Cap pelvis displacement tightly to prevent hip-socket tearing while letting meaty shudders read.
    const limit = Math.min(this.radius * .22, .22), x = this.shift.x * gain, y = this.shift.y * gain, z = this.shift.z * gain;
    const flat = Math.hypot(x, z), scale = flat > 1e-6 ? limit * Math.tanh(flat / limit) / flat : 0;
    const sink = this.height * this.size * .06;
    point.set(x * scale, sink * Math.tanh(y / sink), z * scale);
    // The asset fits height and footprint separately. Undo that in its own axes.
    const {quaternion, scale: fit} = this.asset;
    point.applyQuaternion(chain.copy(quaternion).invert());
    point.set(
      Math.abs(fit.x) > 1e-6 ? point.x / fit.x : point.x,
      Math.abs(fit.y) > 1e-6 ? point.y / fit.y : point.y,
      Math.abs(fit.z) > 1e-6 ? point.z / fit.z : point.z,
    );
    for (const node of this.parts[0].path) {
      if (node === this.asset) continue;
      point.applyQuaternion(chain.copy(node.quaternion).invert());
      point.set(
        Math.abs(node.scale.x) > 1e-6 ? point.x / node.scale.x : point.x,
        Math.abs(node.scale.y) > 1e-6 ? point.y / node.scale.y : point.y,
        Math.abs(node.scale.z) > 1e-6 ? point.z / node.scale.z : point.z,
      );
    }
    bone.position.add(point);
  }

  /** Put a carried bone back on the transform it had before its owner moved. */
  private hold(pin: Pin, part: Part) {
    const {bone, path, leg} = pin, loose = leg ? this.air : 0;
    if (!pin.same) this.undo(path, part.bone);
    if (loose < 1) {
      point.copy(bone.position).applyQuaternion(undoTurn).add(undoAt);
      chain.copy(bone.quaternion).premultiply(undoTurn);
      if (loose > 0) { bone.position.lerp(point, 1 - loose); bone.quaternion.slerp(chain, 1 - loose); }
      else { bone.position.copy(point); bone.quaternion.copy(chain); }
    }
    if (leg && loose > 0) {
      const {x, y, z} = leg.spring, gain = this.gain * loose;
      parentTurn.copy(part.turn);
      for (const node of path) parentTurn.multiply(node.quaternion);
      turnBone(bone, x * gain, y * gain, z * gain, 1.15);
    }
    bone.updateMatrix();
  }

  /** owner' * path * undo = owner * path, for everything that hangs on `path`. */
  private undo(path: T.Object3D[], owner: T.Object3D) {
    const at = undoAt.set(0, 0, 0), turn = undoTurn.identity();
    for (let i = path.length - 1; i >= 0; i--) {
      const node = path[i];
      at.multiply(node.scale).applyQuaternion(node.quaternion).add(node.position);
      turn.premultiply(node.quaternion);
    }
    at.multiply(owner.scale).applyQuaternion(before).add(beforeAt);
    turn.premultiply(before);
    inverse.copy(owner.quaternion).conjugate();
    at.sub(owner.position).applyQuaternion(inverse).divide(owner.scale);
    turn.premultiply(inverse);
    for (const node of path) {
      inverse.copy(node.quaternion).conjugate();
      at.sub(node.position).applyQuaternion(inverse).divide(node.scale);
      turn.premultiply(inverse);
    }
  }

  /** Come to rest now. The next release still restores the authored pose. */
  settle() {
    for (const part of this.parts) {
      part.spring.clear();
      part.lastX = part.lastY = part.lastZ = part.dx = part.dy = part.dz = 0;
    }
    for (const leg of this.legs) leg.spring.clear();
    this.shift.clear();
    this.lastShiftX = this.lastShiftY = this.lastShiftZ = 0;
    this.leanX = this.leanZ = this.droop = this.droopHold = this.landingHold = this.air = 0;
    this.leanAge = 1;
    this.awake = this.flying = false;
  }

  reset() {
    this.rest();
    this.settle();
    this.hush = this.rounds = 0;
    this.visible = true;
  }
}
