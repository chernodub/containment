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
};

/** Extra joints are children of the authored rig. They inherit the parent's
 * entire animation, flinch and fall, but own their local rotation exclusively.
 * Never accumulate rotations on a pooled or partially evaluated skeleton. */
export function broodHinges(root: T.Object3D, species: string) {
  const joints: Array<{bone: T.Bone; axis: T.Vector3; flex: Flex}> = [];
  root.traverse(bone => {
    const flex: Flex | undefined = bone.userData.broodHinge;
    if (bone instanceof T.Bone && flex) joints.push({bone, flex, axis: new T.Vector3(...flex.axis)});
  });
  if (!joints.length) return;
  let clock = 0, stride = 0, blend = 0, wind = 0, release = 0;
  const banking = joints.some(j => j.flex.bank);
  let shield = 0, bank = 0;
  const channel = species === 'weaver' || species === 'choir' || species === 'bell';
  let cast: number | undefined, released = false;
  let phase: EnemyAttackPhase = 'approach', progress = 0;
  return {
    reset() {
      clock = stride = blend = wind = release = progress = shield = bank = 0;
      phase = 'approach';
      cast = undefined;
      released = false;
      for (const {bone} of joints) {
        bone.quaternion.identity();
        bone.updateMatrix();
      }
    },
    seed(seed: number) {
      clock = (seed * .61803398875) % 1;
    },
    get cast() { return cast; },
    attack(next: EnemyAttackPhase, fraction: number, power?: CastClock) {
      phase = next;
      progress = fraction;
      if (!power || power.phase === 'ready') {
        cast = undefined;
        released = false;
        return;
      }
      const elapsed = 1 - power.remainingMs / Math.max(1, power.durationMs);
      if (power.phase === 'warning' || (power.phase === 'active' && supportPower(power.id))) {
        phase = 'windup';
        progress = power.phase === 'warning' ? elapsed : .83;
      }
      if (channel) {
        // Each third of the Blender action follows a native phase. A hit
        // can cancel the warning directly into recovery. In that case
        // blend out of the half-open pose without playing the release.
        if (power.phase === 'warning') released = false;
        if (power.phase === 'active') released = true;
        cast = power.phase === 'warning' ? elapsed / 3
          : power.phase === 'active' ? (1 + elapsed) / 3
          : released ? (2 + elapsed) / 3 : undefined;
      }
    },
    fire() { release = 1; },
    deflect() { shield = 1; },
    advance(dt: number, moving: number, anticipation: number, reduced: boolean, turn = 0) {
      if (dt <= 0) return;
      clock += dt * .71;
      blend = T.MathUtils.damp(blend, moving > .3 ? 1 : 0, 10, dt);
      stride += dt * (1.45 + .85 * blend);
      const load = Math.max(phase === 'windup' ? progress : 0, anticipation);
      wind = T.MathUtils.damp(wind, load, load > 0 ? 14 : 32, dt);
      release = Math.max(0, release - dt * 4.5);
      if (banking) {
        const rate = T.MathUtils.clamp(turn / (dt * 8), -1, 1);
        bank = T.MathUtils.damp(bank, rate * blend * (1 - wind), 9, dt);
      }
      let tension = wind;
      let snap = Math.max(phase === 'strike' ? 1 - progress * .45 : 0, release * release);
      if (species === 'viper') {
        // Uncoil from the sternum. Hold the fangs out through the entire
        // contact, then fold back onto the anchored tail before the retry.
        snap = phase === 'windup' ? .27 * T.MathUtils.smoothstep(progress, .81, 1)
          : phase === 'strike' ? 1 - .09 * progress
          : phase === 'recovery' ? .91 * (1 - T.MathUtils.smoothstep(progress, 0, .54)) : 0;
        tension *= 1 - snap;
      }
      // The hit compresses the vanes and the rim springs back once.
      shield = Math.max(0, shield - dt * 3.8);
      const ring = shield > 0 ? Math.sin((1-shield)*Math.PI*2.7)*shield*shield*(reduced ? .32 : 1) : 0;
      // Two downstrokes carry the ascent. Hold the leading edge high
      // before the last fold. Derive timing from the native windup so the
      // wings stay in phase across ranks, hitstop and changing frame rates.
      const flying = species === 'harrier' && phase === 'windup' && !reduced;
      const stroke = flying ? T.MathUtils.smoothstep(progress, 0, .20) *
        (1 - T.MathUtils.smoothstep(progress, .81, 1)) : 0;
      for (const {bone, axis, flex} of joints) {
        const idle = flex.idle * Math.sin(2 * Math.PI * (clock * flex.rate - flex.lag));
        const walk = flex.walk * Math.sin(2 * Math.PI * (stride * flex.rate - flex.lag));
        const oscillation = T.MathUtils.lerp(idle, walk, blend) * (1 - .73 * wind);
        // Raise the outside spar through a turn. A bank shortens the
        // downstroke so the low wing still clears the deck.
        const lean = bank * (flex.bank ?? 0);
        const flap = oscillation * (1 - Math.abs(bank) * (flex.bank ? .42 : 0));
        let angle = (flap + lean) * (reduced ? .35 : 1) + flex.load * tension + flex.snap * (snap + ring * 1.8);
        if (stroke > 0 && flex.bank) {
          const beat = Math.cos(2 * Math.PI * ((progress - .202) * 3.05 - flex.lag * .46));
          angle = T.MathUtils.lerp(angle, 11 + 12 * progress + beat * flex.walk * 1.26, stroke);
        }
        bone.quaternion.setFromAxisAngle(axis, T.MathUtils.degToRad(angle));
        bone.updateMatrix();
      }
    },
  };
}
