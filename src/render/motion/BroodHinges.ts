import * as T from 'three';
import type {EnemyAttackPhase} from './EnemyMotion';
import {supportPower, type ElitePowerSnapshot} from '../../game/enemies/elitePowers';

export type CastClock = Pick<ElitePowerSnapshot, 'id' | 'phase' | 'remainingMs' | 'durationMs'>;

type Flex = {
  axis: [number, number, number];
  idle: number;
  walk: number;
  load: number;
  snap: number;
  lag: number;
  rate: number;
  bank?: number;
  trim?: number;
  slide?: {axis: [number, number, number]; radius: number; advance: number};
};

type Joint = {bone: T.Bone; axis: T.Vector3; flex: Flex};
type Slide = {bone: T.Bone; base: T.Vector3; axis: T.Vector3; advance: number};

/** Extra joints inherit the authored pose, flinch and fall. They own their
 * local rotations exclusively. Never accumulate rotations on a pooled or
 * partially evaluated skeleton. */
export function broodHinges(root: T.Object3D, species: string) {
  const joints: Joint[] = [];
  root.traverse(bone => {
    const flex: Flex | undefined = bone.userData.broodHinge;
    if (bone instanceof T.Bone && flex) joints.push({bone, flex, axis: new T.Vector3(...flex.axis)});
  });
  return joints.length ? new BroodHinges(joints, species) : undefined;
}

const TAU = Math.PI * 2;

class BroodHinges {
  private clock = 0;
  private stride = 0;
  private blend = 0;
  private wind = 0;
  private release = 0;
  private progress = 0;
  private shield = 0;
  private bank = 0;
  private phase: EnemyAttackPhase = 'approach';
  private released = false;
  private readonly banking: boolean;
  private readonly channel: boolean;
  private readonly slide?: Slide;
  cast: number | undefined;

  constructor(private readonly joints: Joint[], private readonly species: string) {
    this.banking = joints.some(j => j.flex.bank);
    this.channel = species === 'weaver' || species === 'choir' || species === 'bell';
    for (const {bone, flex} of joints) {
      if (!flex.slide) continue;
      const {axis, radius, advance} = flex.slide;
      this.slide = {bone, base: bone.position.clone(), axis: new T.Vector3(...axis).multiplyScalar(radius), advance};
    }
  }

  reset() {
    this.clock = this.stride = this.blend = this.wind = this.release = this.progress = this.shield = this.bank = 0;
    this.phase = 'approach';
    this.cast = undefined;
    this.released = false;
    if (this.slide) this.slide.bone.position.copy(this.slide.base);
    for (let i=0; i<this.joints.length; i++) {
      const bone = this.joints[i].bone;
      bone.quaternion.identity();
      bone.updateMatrix();
    }
  }

  seed(seed: number) {
    this.clock = (seed * .61803398875) % 1;
    if (this.slide) this.stride = this.clock;
  }

  attack(next: EnemyAttackPhase, fraction: number, power?: CastClock) {
    this.phase = next;
    this.progress = fraction;
    if (!power || power.phase === 'ready') {
      this.cast = undefined;
      this.released = false;
      return;
    }
    const elapsed = 1 - power.remainingMs / Math.max(1, power.durationMs);
    if (power.phase === 'warning' || (power.phase === 'active' && supportPower(power.id))) {
      this.phase = 'windup';
      this.progress = power.phase === 'warning' ? elapsed : .83;
    }
    if (!this.channel) return;
    // Each third of the Blender action follows a native phase. A hit can
    // cancel the warning directly into recovery. In that case blend out
    // of the half-open pose without playing the release.
    if (power.phase === 'warning') this.released = false;
    if (power.phase === 'active') this.released = true;
    this.cast = power.phase === 'warning' ? elapsed / 3
      : power.phase === 'active' ? (1 + elapsed) / 3
      : this.released ? (2 + elapsed) / 3 : undefined;
  }

  fire() { this.release = 1; }
  deflect() { this.shield = 1; }

  advance(dt: number, moving: number, anticipation: number, reduced: boolean, turn = 0, speed?: number, stridePhase?: number) {
    if (dt <= 0) return;
    const phase = this.phase, progress = this.progress, slide = this.slide;
    this.clock += dt * .71;
    const travelling = moving > .3 && (!slide || phase === 'approach');
    this.blend = T.MathUtils.damp(this.blend, travelling ? 1 : 0, 10, dt);
    if (slide) {
      // The leading point of the Viper traces a path across the deck.
      // Its spine follows that path a segment at a time. Drive the wave
      // by fitted distance, with a free-running gait for a studio take.
      if (travelling) this.stride += dt * (speed === undefined ? 1.8 : speed / slide.advance);
      const shift = -Math.cos(TAU * this.stride) * this.blend * (reduced ? .35 : 1);
      slide.bone.position.copy(slide.base).addScaledVector(slide.axis, shift);
    } else if (stridePhase !== undefined && this.species === 'harrier') {
      this.stride = 2 * (stridePhase - .186);
    } else if (stridePhase !== undefined && this.channel) {
      this.stride = stridePhase;
    } else {
      this.stride += dt * (1.45 + .85 * this.blend);
    }
    const load = Math.max(phase === 'windup' ? progress : 0, anticipation);
    this.wind = T.MathUtils.damp(this.wind, load, load > 0 ? 14 : 32, dt);
    this.release = Math.max(0, this.release - dt * 4.5);
    if (this.banking) {
      const rate = T.MathUtils.clamp(turn / (dt * 8), -1, 1);
      this.bank = T.MathUtils.damp(this.bank, rate * this.blend * (1 - this.wind), 9, dt);
    }
    let tension = this.wind;
    let snap = Math.max(phase === 'strike' ? 1 - progress * .45 : 0, this.release * this.release);
    if (this.species === 'viper') {
      // Uncoil from the sternum. Hold the fangs out through the entire
      // contact, then fold back onto the anchored tail before the retry.
      snap = phase === 'windup' ? .27 * T.MathUtils.smoothstep(progress, .81, 1)
        : phase === 'strike' ? 1 - .09 * progress
        : phase === 'recovery' ? .91 * (1 - T.MathUtils.smoothstep(progress, 0, .54)) : 0;
      tension *= 1 - snap;
    }
    this.shield = Math.max(0, this.shield - dt * 3.8);
    const ring = this.shield > 0
      ? Math.sin((1-this.shield)*Math.PI*2.7)*this.shield*this.shield*(reduced ? .32 : 1) : 0;
    // Two downstrokes carry the ascent. Hold the leading edge high before
    // the last fold. Both ranks and all frame rates follow native windup.
    const harrier = this.species === 'harrier';
    const flying = harrier && phase === 'windup' && !reduced;
    const stroke = flying ? T.MathUtils.smoothstep(progress, 0, .20) *
      (1 - T.MathUtils.smoothstep(progress, .81, 1)) : 0;
    for (let i=0; i<this.joints.length; i++) {
      const {bone, axis, flex} = this.joints[i];
      const idle = flex.idle * Math.sin(TAU * (this.clock * flex.rate - flex.lag));
      // The hindfeet push off during the first downstroke. Drive the
      // second from the same advancing run clip, including a reload chase.
      const walk = harrier && flex.bank
        ? 8 + flex.walk * Math.cos(TAU * (this.stride - flex.lag * .68))
        : flex.walk * Math.sin(TAU * (this.stride * flex.rate - flex.lag)) + (flex.trim ?? 0);
      const oscillation = T.MathUtils.lerp(idle, walk, this.blend) * (1 - .73 * this.wind);
      // Raise the outside spar through a turn. A bank shortens the
      // downstroke so the low wing still clears the deck.
      const lean = this.bank * (flex.bank ?? 0);
      const flap = oscillation * (1 - Math.abs(this.bank) * (flex.bank ? .42 : 0));
      let angle = (flap + lean) * (reduced ? .35 : 1) + flex.load * tension + flex.snap * (snap + ring * 1.8);
      if (stroke > 0 && flex.bank) {
        const beat = Math.cos(TAU * ((progress - .202) * 3.05 - flex.lag * .46));
        angle = T.MathUtils.lerp(angle, 11 + 12 * progress + beat * flex.walk * 1.26, stroke);
      }
      bone.quaternion.setFromAxisAngle(axis, T.MathUtils.degToRad(angle));
      bone.updateMatrix();
    }
  }
}
