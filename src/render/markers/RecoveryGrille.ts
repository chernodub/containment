import {clipExpeditionLane, type ExpeditionGeometry} from '../../game/world/expeditionGeometry';
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export interface GrillePose {
  x: number; y: number; angle: number; escorts?: number; state: string; changedAt: number;
  returnPosition?: {x: number; y: number}; laneOccupied?: boolean; cut?: boolean;
}

// One batch per moving piece. Small bevels catch a cool edge above a dark
// undercut, so the latch is also readable in the unlit rooms on Low.
class Metalwork {
  private parts: T.BufferGeometry[] = [];

  private part(mesh: T.BufferGeometry, tint: number) {
    const {position, normal} = mesh.attributes;
    const rgb = new T.BufferAttribute(new Float32Array(position.count * 3), 3);
    const color = new T.Color(tint);
    for (let i = 0; i < position.count; i++) {
      const up = Math.max(0, normal.getY(i));
      const light = .43 + .56 * up + .2 * normal.getX(i) - .12 * normal.getZ(i);
      const rim = up * (1 - up) * 1.53;
      const shade = Math.max(.09, light) * (.79 + Math.min(.33, position.getY(i) * 1.9));
      rgb.setXYZ(i, color.r * shade + rim * .43, color.g * shade + rim * .54, color.b * shade + rim * .61);
    }
    mesh.setAttribute('color', rgb);
    this.parts.push(mesh);
  }

  plate(x: number, y: number, z: number, width: number, height: number, depth: number, tint: number, bevel = 0) {
    const shape = bevel ? new RoundedBoxGeometry(width, height, depth, 1, bevel)
      : new T.BoxGeometry(width, height, depth).toNonIndexed();
    this.part(shape.translate(x, y, z), tint);
  }

  pin(x: number, y: number, z: number, radius: number, tint: number) {
    const head = new T.CylinderGeometry(radius * .82, radius, .022, 6);
    this.part(head.translate(x, y, z).toNonIndexed(), tint);
  }

  finish() {
    const merged = mergeGeometries(this.parts)!;
    for (const part of this.parts) part.dispose();
    this.parts.length = 0;
    return merged;
  }
}

function sill() {
  const metal = new Metalwork();
  metal.plate(0, .033, 0, .42, .066, 3.52, 0x18202d, .024);
  for (const side of [-1, 1]) {
    metal.plate(side * .147, .091, 0, .098, .068, 3.21, 0x596875, .019);
    metal.plate(side * .118, .129, 0, .022, .018, 3.06, 0xa2b4b8);
    // Opposed piston housings at the ends leave the entire aisle open.
    const z = side * 1.674;
    metal.plate(0, .149, z, .49, .298, .347, 0x374051, .059);
    metal.plate(0, .319, z, .379, .077, .282, 0x966340, .03);
    metal.plate(0, .356, z, .118, .031, .227, 0xfabd60);
    metal.plate(0, .163, side * 1.478, .264, .326, .108, 0x98a5ac, .016);
    for (const edge of [-1, 1]) {
      metal.pin(edge * .123, .365, z, .034, 0x2a2630);
      metal.plate(edge * .238, .164, z, .045, .087, .17, 0xd69550);
    }
  }
  return metal.finish();
}

function shutter() {
  const metal = new Metalwork();
  // These ribs retract through the narrow slot. The open gaps between them
  // keep small, living enemies visible behind a locked reserve.
  for (const side of [-1, 1]) {
    for (const at of [.09, .69, 1.29]) {
      metal.plate(0, .208, at * side, .112, .416, .121, 0x68788a);
      metal.plate(0, .136, at * side, .162, .272, .142, 0x354151);
      metal.plate(0, .284, at * side, .139, .04, .13, 0xc07b37);
    }
    metal.plate(0, .458, side * .739, .158, .133, 1.491, 0x798b97, .024);
    metal.plate(0, .531, side * .789, .079, .026, 1.045, 0x412d27);
    metal.plate(0, .546, side * .789, .043, .016, .97, 0xf0b859);
    metal.pin(0, .532, side * .186, .038, 0x242532);
  }
  metal.plate(0, .474, 0, .179, .164, .172, 0xc08147, .023);
  return metal.finish();
}

function landing() {
  const metal = new Metalwork();
  metal.plate(0, .025, 0, .95, .05, 1.32, 0x343d40, .019);
  for (const side of [-1, 1]) {
    metal.plate(0, .078, side * .52, .94, .064, .19, 0xb89657, .023);
    for (const x of [-.35, .35]) metal.pin(x, .118, side * .52, .041, 0x403143);
  }
  metal.plate(-.43, .066, 0, .08, .045, .86, 0x647477);
  return metal.finish();
}

export class RecoveryGrille {
  private readonly material = new T.MeshBasicMaterial({vertexColors: true});
  readonly frame = new T.Mesh(sill(), this.material);
  private readonly bars = new T.Mesh(shutter(), this.material);
  private readonly notch = new T.Mesh(landing(), this.material);
  // A cut reserve reuses the fully latched silhouette, in one draw per hatch.
  private readonly locked = mergeGeometries([this.frame.geometry, this.bars.geometry])!;
  readonly seals = [new T.Mesh(this.locked, this.material), new T.Mesh(this.locked, this.material)];

  constructor() {
    this.frame.add(this.bars, this.notch);
    this.frame.visible = false;
    for (const seal of this.seals) seal.visible = false;
  }

  get warmupMeshes() { return [this.frame, this.bars, this.notch, ...this.seals]; }

  private fitted?: {deck: ExpeditionGeometry; x: number; y: number; angle: number; scale: number};

  private reserveScale(deck: ExpeditionGeometry, {x, y, angle}: GrillePose) {
    const cached = this.fitted;
    if (cached && cached.deck === deck && cached.x === x && cached.y === y && cached.angle === angle) return cached.scale;
    // Sweep the full piston half-width along local Z, including both end caps.
    const half = 1.848 * 32;
    let scale = 1;
    for (const side of [-1, 1]) {
      const end = {x: x - side * half * Math.sin(angle), y: y + side * half * Math.cos(angle)};
      const {point, blocked} = clipExpeditionLane(deck, {x, y}, end, 9);
      if (blocked) scale = Math.min(scale, Math.hypot(point.x - x, point.y - y) / half);
    }
    this.fitted = {deck, x, y, angle, scale};
    return scale;
  }

  update(pose: GrillePose | undefined, time: number, lowGuard = false, deck?: ExpeditionGeometry) {
    this.frame.visible = !!pose && pose.state !== 'entered';
    if (!pose || !this.frame.visible) return;
    const age = Math.max(0, time - pose.changedAt);
    const closed = pose.state === 'closed';
    // Travel and rebound use the same event clock as the escort, even on a
    // pause redraw. The Manual Chamber has a lower lip below the console.
    // At a guardian hatch the shutter opens twice, first for the arriving
    // reserve and again to let the held escort out. Keep the sill in place
    // through the release and the subsequent cut at the very same breach.
    const guardian = pose.escorts === undefined;
    const lock = closed ? Math.min(1, 100 * age * age)
      : guardian ? 1 - T.MathUtils.smoothstep(age, 0, .165) : 0;
    const settle = closed ? Math.sin(Math.PI * T.MathUtils.smoothstep(age, .1, .2)) : 0;
    // Held reserves have no fixed end time. Recovery lasts two seconds,
    // the final cut lasts three, and only those timed states retract.
    const duration = pose.cut ? 3 : guardian ? 0 : 2;
    const lift = closed && duration ? 1 - T.MathUtils.smoothstep(age, duration - .22, duration)
      : guardian ? 1 : T.MathUtils.smoothstep(age, 0, .13);
    this.frame.scale.set(1, lowGuard ? .55 : 1, guardian && deck ? this.reserveScale(deck, pose) : Math.max(1, (pose.escorts ?? 2) / 2));
    this.frame.position.set(pose.x / 32, -.57 * (1 - lift) * this.frame.scale.y, pose.y / 32);
    this.frame.rotation.y = -pose.angle;
    this.bars.position.y = -.378 * (1 - lock) - .052 * settle;
    const point = pose.returnPosition;
    this.notch.visible = point !== undefined && !closed;
    if (point && !closed) {
      const dx = (point.x - pose.x) / 32, dz = (point.y - pose.y) / 32;
      const c = Math.cos(pose.angle), s = Math.sin(pose.angle);
      this.notch.position.set(dx * c + dz * s, (pose.laneOccupied ? .025 : 0) - this.frame.position.y / this.frame.scale.y,
        (dz * c - dx * s) / this.frame.scale.z);
      this.notch.scale.set(1, 1 / this.frame.scale.y, 1 / this.frame.scale.z);
    }
  }

  dispose() {
    this.frame.removeFromParent();
    this.frame.geometry.dispose();
    this.bars.geometry.dispose();
    this.notch.geometry.dispose();
    this.locked.dispose();
    this.material.dispose();
  }
}
