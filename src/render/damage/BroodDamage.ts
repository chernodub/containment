import * as T from 'three';
import type { GameEffect } from '../../DepthGame';
import type { EnemySnapshot } from '../../game/enemies/EnemySystem';
import { ARMOR, AXIAL, BACK, LEFT, LIMB_L, LIMB_R, RIGHT, prepareAnatomy, setMissingParts } from './BroodAnatomy';

export type ReleasePart = (skin: T.SkinnedMesh, origin: T.Vector3, part: number, angle: number, force: number, socket?: T.Vector4) => boolean;

// Bind-space shoulder/hip, wound radius and the first joint in the
// weight-bearing chain. The Matron is the one Y-up sculpt.
const sites: Record<string, [number, number, number, number, RegExp]> = {
  crawler: [.20, .17, .58, .26, /^leg[05]_upper$/],
  stalker: [.22, .21, 1.77, .39, /^leg_back_up[LR]$/],
  spitter: [.48, .82, 3.38, 1.24, /^leg_m[LR]$/],
  carrier: [2.4, 2.25, 9.16, 3.1, /^leg_back[LR]$/],
  brute: [.62, 1.64, 4.27, 1.45, /^legback[lr]$/],
  matron: [.55, .91, .55, .49, /^coxa_-?1_3$/],
};

const axialCuts: Record<string, [number, number, number, number]> = {
  crawler: [-.04, 0, .48, .28],
  stalker: [.52, 0, 1.94, .36],
  spitter: [2.41, 0, 3.19, 1.12],
  carrier: [3.54, 0, 8.38, 2.45],
};

const BREACH_WOUND = .48;

type Leg = {joint: T.Bone; axis: T.Vector3; rest: T.Quaternion; side: number};

/** One life of a pooled skin. Damage and exposure are read from combat,
 * never inferred from an intersection with the drawn creature. */
export class BroodDamage {
  private missing = 0;
  /** Follows the actual cut geometry, including the final hit on a corpse. */
  get missingParts(): number { return this.missing; }
  get backRemoved(): boolean { return (this.missing & BACK) !== 0; }
  private side = 0;
  private angle = 0;
  private contact?: GameEffect;
  private readonly legs: Leg[] = [];
  private dragging?: Leg;
  private readonly site: T.Vector4;
  private readonly wounds: T.Vector4;
  private strength = 0;
  private stumble = 1;
  private exposed = 0;
  private severity = 0;

  constructor(private root: T.Group, readonly skin: T.SkinnedMesh, private family: string,
    surface: {woundSite: T.Vector4; broodWounds: T.Vector4}) {
    this.site = surface.woundSite;
    this.wounds = surface.broodWounds;
    prepareAnatomy(skin, family);
    const [x,y,z,radius,leg] = sites[family];
    this.site.set(x,y,z,radius);
    skin.skeleton.bones.forEach((joint, i) => {
      if (!leg.test(joint.name)) return;
      const axis = family === 'matron' ? new T.Vector3(1,0,0) : new T.Vector3(0,1,0);
      axis.transformDirection(skin.bindMatrix).transformDirection(skin.skeleton.boneInverses[i]);
      const side = /l$|^leg5|^coxa_1_/i.test(joint.name) ? 1 : -1;
      this.legs.push({joint, axis, rest: new T.Quaternion(), side});
    });
  }

  impact(effect: GameEffect, direction: number, x = this.root.position.x, z = this.root.position.z) {
    if (!effect.weapon || !effect.damage || this.contact?.lethal) return;
    this.angle = direction;
    // A follow-up hit can finish the actor in the same frame as the break.
    this.contact = this.contact?.plateBroken ? {...effect, plateBroken: true} : effect;
    // Project the native contact along the animal's left-right axis.
    // Centred hits and radial damage use the incoming direction instead.
    const facing = Math.PI / 2 - this.root.rotation.y;
    const offset = (x - this.root.position.x) * Math.sin(facing) - (z - this.root.position.z) * Math.cos(facing);
    const lateral = Math.abs(offset) > .09 ? offset : Math.sin(direction - facing);
    if ((!this.severity && !this.missing) || effect.lethal) this.side = Math.abs(lateral) < .09
      ? ((effect.targetId ?? 0) % 2 ? 1 : -1) : Math.sign(lateral);
    if (effect.exposedHit) this.exposed = .24;
    if (effect.plateBroken || effect.exposedHit || effect.damage >= 32) this.stumble = 0;
  }

  update(e: Pick<EnemySnapshot, 'id'|'health'|'maxHealth'|'armor'|'maxArmor'|'exposedMs'>, release?: ReleasePart) {
    if (!this.contact && !this.severity && !this.missing && e.health === e.maxHealth && e.armor === e.maxArmor) return;
    const next = T.MathUtils.smoothstep(1 - e.health / e.maxHealth, .12, .85);
    if (next > 0 && !this.severity) this.stumble = 0;
    this.severity = next;
    if (!this.side && (next || e.armor < e.maxArmor)) this.side = e.id % 2 ? 1 : -1;
    this.expose(e.maxArmor ? 1 - e.armor / e.maxArmor : 0, release);
    this.paint(Math.max(next, this.missing ? BREACH_WOUND : this.exposed ? .32 : 0), e.exposedMs > 0);
    this.contact = undefined;
  }

  /** The archive can replace plates while a pose is held. Cut the same
   * shell as a live hit without giving the viewer a combatant or debris. */
  inspectPlates(broken: number, first: 'left' | 'right') {
    this.reset();
    if (!broken) return;
    this.side = first === 'left' ? 1 : -1;
    this.expose(broken / 3);
    this.paint(BREACH_WOUND, false);
  }

  private expose(loss: number, release?: ReleasePart) {
    if (this.family !== 'brute' || loss < 1/3 || (this.missing & ARMOR) === ARMOR) return;
    const first = this.side > 0 ? LEFT : RIGHT;
    const previous = this.missing;
    const count = loss >= 1 ? 3 : loss >= 2/3 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const part = i === 0 ? first : i === 1 ? (LEFT | RIGHT) ^ first : BACK;
      if (this.missing & part) continue;
      if (this.contact && release) {
        if (this.missing === previous) this.root.updateMatrixWorld(true);
        release(this.skin, this.root.position, part, this.angle, this.contact.plateBroken ? 1 : .68);
      }
      this.missing |= part;
    }
    if (previous !== this.missing) setMissingParts(this.skin, this.missing);
  }

  /** Death and the final pellet can arrive in either order. Consume once,
   * after the tick, before the launch hands the pose to ragdoll fitting. */
  finish(release: ReleasePart, frozen: boolean, flightSpeed: number) {
    const hit = this.contact;
    if (!hit) return;
    if (hit.plateBroken) this.expose(1, frozen ? undefined : release);
    this.contact = undefined;
    const strong = hit.weapon === 'rocket' || (hit.weapon === 'shotgun' && (hit.pellets ?? 1) >= 2) ||
      hit.precision || hit.exposedHit || hit.plateBroken || (hit.damage ?? 0) >= 34 ||
      hit.pierced === 'carry' || flightSpeed >= 1800;
    if (hit.lethal && strong && !frozen) {
      const brutalExecute = this.family === 'brute' &&
        (hit.weapon === 'rocket' || (hit.weapon === 'shotgun' && (hit.pellets ?? 1) >= 4));
      const maxSevers = brutalExecute ? 2 : 1;
      const alreadySevered = ((this.missing & LIMB_L) ? 1 : 0) + ((this.missing & LIMB_R) ? 1 : 0) + ((this.missing & AXIAL) ? 1 : 0);
      let toSever = Math.max(0, maxSevers - alreadySevered);
      if (toSever > 0) {
        this.root.updateMatrixWorld(true);
        const firstLimb = this.side > 0 ? LIMB_L : LIMB_R;
        const axial = this.family !== 'brute' && this.family !== 'matron' &&
          (hit.precision || hit.weapon === 'rocket' || (hit.targetId ?? 0) % 3 === 0);
        const candidates = axial ? [AXIAL] : [firstLimb, (LIMB_L | LIMB_R) ^ firstLimb];
        for (const part of candidates) {
          if (toSever <= 0) break;
          if (this.missing & part) continue;
          this.locate(part);
          const force = Math.min(1.5, .82 + flightSpeed / 3200) * (part !== candidates[0] ? .92 : 1);
          if (release(this.skin, this.root.position, part, this.angle + (part !== candidates[0] ? .35 : 0), force, this.site)) {
            this.missing |= part;
            toSever--;
          }
        }
        setMissingParts(this.skin, this.missing);
      }
    }
    this.paint(1, false);
  }

  private locate(part: number) {
    const [x,y,z,radius] = sites[this.family];
    const side = this.side || 1;
    if (part & AXIAL) this.site.set(...axialCuts[this.family]);
    else if (part & (LIMB_L | LIMB_R) && this.family === 'stalker') this.site.set(.58, side*.24,1.11,.29);
    else if (part & (LIMB_L | LIMB_R) && this.family === 'crawler') this.site.set(.38, side*.2,.45,.17);
    else if (this.family === 'matron') this.site.set(side*x, y, z, radius);
    else this.site.set(x, side*y, z, radius);
  }

  private paint(severity: number, exposed: boolean) {
    this.locate(this.missing);
    this.wounds.set(severity, this.missing & ARMOR, exposed ? 1 : 0, this.missing & ~ARMOR ? 1 : 0);
  }

  releasePose() {
    if (!this.dragging) return;
    const {joint,rest} = this.dragging;
    joint.quaternion.copy(rest);
    joint.updateMatrix();
    this.dragging = undefined;
  }

  /** Bend on the loaded step, then hitch the injured leg through a short
   * swing. The same stride still covers exactly the authored distance. */
  pose(body: T.Group, dt: number, phase: number | undefined, gain: number) {
    this.stumble += dt;
    this.exposed = Math.max(0, this.exposed - dt);
    this.wounds.z = Math.max(this.wounds.z, this.exposed / .24);
    const target = phase === undefined ? 0 : this.severity * gain;
    this.strength += (target - this.strength) * (1 - Math.exp(-dt * 16));
    if (phase === undefined || this.strength < .001) return;
    const cycle = .5 + .5 * Math.cos(Math.PI * 2 * phase) * this.side;
    const catchStep = Math.sin(Math.PI * Math.min(1, this.stumble / .34)) ** 2;
    const load = this.strength * (.24 + .76 * cycle ** 2 + .64 * catchStep);
    const sy = 1 - .08 * load;
    const sXZ = 1 / Math.sqrt(Math.max(.5, sy));
    body.scale.x *= sXZ;
    body.scale.y *= sy;
    body.scale.z *= sXZ;
    body.rotation.z += this.side * .105 * load;
    body.rotation.x += .095 * load;
    const leg = this.legs.find(l => l.side === this.side);
    if (!leg) return;
    this.dragging = leg;
    leg.rest.copy(leg.joint.quaternion);
    leg.joint.rotateOnAxis(leg.axis, this.strength * (.18 + .32 * (1 - cycle)));
    leg.joint.updateMatrix();
  }

  reset() {
    this.releasePose();
    this.strength = this.severity = this.exposed = this.missing = this.side = this.angle = 0;
    this.stumble = 1;
    this.contact = undefined;
    this.wounds.set(0,0,0,0);
    setMissingParts(this.skin, 0);
  }
}
