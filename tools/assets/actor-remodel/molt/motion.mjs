/** Secondary performance baked in bind-space anatomical axes. Keep authored
 * root travel, contact chains, native phase lengths and impact markers. */
import { Matrix4, Quaternion, Vector3, MathUtils } from 'three';
import { PropertyType } from '@gltf-transform/core';
import { prune } from '@gltf-transform/functions';

const tau = 2 * Math.PI;
const ease = (t, a, b) => MathUtils.smoothstep(t, a, b);
const beat = (t, a, b, c) => ease(t, a, b) * (1 - ease(t, b, c));
const pose = (pitch = 0, yaw = 0, roll = 0) => [pitch, yaw, roll];
function accents(family, action, bone, t, impact) {
  const idle = /idle|waiting/.test(action),
    run = /run|walk|pace-|ram-charge/.test(action);
  const charge = action === 'ram-charge',
    warden = action.startsWith('warden') || action.startsWith('ram');
  const prepare = /windup|ram-load|feint/.test(action),
    recover = /recovery|brake|spit-release|wall-stun/.test(action);
  const birth = /brood|^attack$/.test(action),
    bite = action === 'bite';
  if (!(idle || run || prepare || recover || birth || bite)) return;
  // At both ends of a one-shot the added pose is neutral. Hold anticipation
  // through most of the windup, then let the authored contact take over.
  const wave = (count, lag = 0) => Math.sin(tau * (count * t - lag));
  const breath = wave(2) - 0.22 * wave(4),
    glance = beat(t, 0.12, 0.19, 0.39) - 0.71 * beat(t, 0.61, 0.66, 0.82);
  const brace = prepare ? beat(t, 0.015, 0.68, 1) : bite ? beat(t, 0, 0.62 * impact, impact) : 0;
  const follow = recover
    ? beat(t, action === 'spit-release' ? impact : 0, 0.31, 0.89) - 0.29 * beat(t, 0.51, 0.77, 1)
    : bite
      ? beat(t, impact, 0.72, 1)
      : 0;
  const surge = birth ? beat(t, 0, 0.66, 0.97) : 0;
  const side = /left|\.L$|_1$/.test(bone) ? 1 : -1;
  switch (family) {
    case 'crawler':
      if (bone === 'tail')
        return pose(
          idle ? 4 * breath : run ? 5 * wave(2, 0.19) : 9 * brace - 6 * follow,
          idle ? -5 * glance : run ? 8 * wave(1, 0.11) : 0,
          run ? 3 * wave(1) : 0
        );
      if (/^antenna_(left|right)0$/.test(bone)) {
        const twitch = beat(t, 0.19, 0.215, 0.263) + 0.68 * beat(t, 0.272, 0.302, 0.35) + beat(t, 0.71, 0.744, 0.78);
        return pose(
          idle ? 1.8 * breath : run ? 3.7 * wave(2, 0.04) : 0,
          side * (idle ? 11 * twitch + 2 * breath : run ? 4 * wave(2, 0.14) : 10 * brace + 6 * follow)
        );
      }
      break;
    case 'stalker':
      if (bone === 'head')
        return pose(
          idle ? 2 * breath - 4 * glance : run ? 2.3 * wave(2, 0.08) : -9 * brace + 5 * follow,
          idle ? 12 * glance : run ? 2.5 * wave(1) : 0,
          idle ? 6 * glance : 0
        );
      if (bone === 'arm_up.R' || bone === 'arm_up.L')
        return pose(
          idle ? 2.2 * breath : 0,
          side * (idle ? 3.7 * breath : run ? 4.7 * wave(1, 0.13 * side) : 12 * brace - 5 * follow)
        );
      if (bone === 'claw.R' || bone === 'claw.L')
        return pose(
          idle ? 4 * glance : 0,
          side * (idle ? -5 * breath : run ? 4 * wave(1, 0.27 * side) : -12 * brace + 8 * follow)
        );
      if (bone === 'mid_butt')
        return pose(
          idle ? 3 * breath : run ? -5 * wave(2, 0.24) : 7 * brace,
          idle ? -8 * glance : run ? 9 * wave(1, 0.24) : 0
        );
      break;
    case 'spitter':
      if (bone === 'neck')
        return pose(
          idle ? 4 * breath : run ? -3 * wave(2, 0.1) : 10 * brace + 7 * follow,
          idle ? 7 * glance : run ? 3 * wave(1, 0.08) : 0
        );
      if (bone === 'jaw') return pose(idle ? -3.8 * (1 + wave(2, 0.13)) : -11 * brace - 9 * follow);
      if (bone === 'tongue') return pose(-13 * brace + 17 * follow, idle ? 9 * wave(4) : 0);
      break;
    case 'carrier':
      if (bone === 'tail')
        return pose(
          idle ? 2.4 * breath : run ? 3.2 * wave(2, 0.19) : 3 * brace - 5 * surge,
          idle ? 2.1 * glance : run ? 3.6 * wave(1, 0.2) : 0,
          run ? 3.1 * wave(1, 0.32) : 3 * surge
        );
      if (bone === 'tail.001')
        return pose(idle ? 3 * wave(2, 0.15) : run ? 3.1 * wave(2, 0.33) : -5 * surge + 4 * follow);
      if (bone === 'head')
        return pose(idle ? -2 * breath : run ? 2 * wave(2, 0.08) : -6 * brace + 5 * follow, idle ? 6 * glance : 0);
      if (/^mandible_up\.[LR]$/.test(bone))
        return pose(0, side * (idle ? 6 * wave(3) : 12 * brace + 10 * surge + 7 * follow));
      break;
    case 'brute':
      // Leave both weight-bearing arms and the pelvis untouched.
      if (bone === 'neck')
        return pose(
          idle ? 2.9 * breath : run ? (charge ? 2 : 3.1) * wave(2, 0.19) : (warden ? -8 : -5) * brace + 7 * follow,
          idle ? (warden ? 4 : 8) * glance : 0,
          run ? (charge ? 3 : 4) * wave(1, 0.07) : idle ? -4 * glance : action === 'wall-stun' ? 9 * follow : 0
        );
      if (bone === 'jaw')
        return pose(idle ? -4 * (1 + wave(2, 0.11)) : run ? -3 * (1 + wave(2, 0.27)) : -12 * brace - 10 * follow);
      break;
    case 'matron':
      if (bone === 'brood_sac')
        return pose(
          idle ? 2.7 * breath : run ? 4 * wave(2, 0.2) : -6 * surge + 4 * brace,
          idle ? -3.7 * glance : run ? 4 * wave(1, 0.12) : 0,
          run ? 4.8 * wave(1, 0.29) : 0
        );
      if (bone === 'skull')
        return pose(
          idle ? -2 * breath : run ? -3 * wave(2, 0.05) : 9 * surge - 6 * brace + 4 * follow,
          idle ? 7 * glance : 0,
          idle ? -4 * glance : 0
        );
      if (bone.startsWith('mandible_'))
        return pose(
          idle ? 3 * wave(3, 0.03 * side) : 0,
          side * (idle ? 5 * breath : run ? 3 * wave(2) : 12 * brace + 8 * follow + 10 * surge)
        );
  }
}

function basis(skin, matron) {
  const inverse = skin.getInverseBindMatrices(),
    axes = new Map();
  skin.listJoints().forEach((joint, i) => {
    const m = new Matrix4().fromArray(inverse.getElement(i, []));
    const axis = (x, y, z) => new Vector3(...(matron ? [y, z, x] : [x, y, z])).transformDirection(m);
    axes.set(joint.getName(), [axis(0, -1, 0), axis(0, 0, 1), axis(1, 0, 0)]);
  });
  return axes;
}

export async function animate(io, bytes, skin, family) {
  const doc = await io.readBinary(bytes),
    root = doc.getRoot(),
    buffer = root.listBuffers()[0];
  const axes = basis(skin, family === 'matron');
  let takes = 0;
  for (const clip of root.listAnimations()) {
    const action = clip.getName().replace(/^m10-/, '');
    const duration = Math.max(...clip.listSamplers().map((s) => s.getInput().getArray().at(-1)));
    const impact = (clip.getExtras().m10ImpactSeconds ?? 0) / duration;
    let clock;
    for (const channel of clip.listChannels()) {
      if (channel.getTargetPath() !== 'rotation') continue;
      const bone = channel.getTargetNode().getName();
      if (!axes.has(bone) || !accents(family, action, bone, 0, impact)) continue;
      const source = channel.getSampler(),
        keys = source.getInput().getArray(),
        values = source.getOutput();
      const frames = Math.round(duration * 60),
        times = Float32Array.from({ length: frames + 1 }, (_, i) => (duration * i) / frames);
      const samples = new Int16Array(4 * times.length),
        delta = new Quaternion(),
        a = new Quaternion(),
        b = new Quaternion();
      let k = 0,
        changed = false;
      for (const [i, t] of times.entries()) {
        while (k + 1 < keys.length && keys[k + 1] <= t) k++;
        a.fromArray(values.getElement(k, [])).normalize();
        if (k + 1 < keys.length)
          a.slerp(b.fromArray(values.getElement(k + 1, [])).normalize(), (t - keys[k]) / (keys[k + 1] - keys[k]));
        const angles = accents(family, action, bone, i / frames, impact);
        for (let d = 0; d < 3; d++) {
          const angle = angles[d];
          if (Math.abs(angle) < 1e-6) continue;
          changed = true;
          a.multiply(delta.setFromAxisAngle(axes.get(bone)[d], MathUtils.degToRad(angle)));
        }
        samples.set(
          a
            .normalize()
            .toArray()
            .map((v) => Math.round(v * 32767)),
          4 * i
        );
      }
      if (!changed) continue;
      if (!clock) {
        clock = doc.createAccessor().setBuffer(buffer).setType('SCALAR').setArray(times);
        takes++;
      }
      // Some left/right tracks originally share a held sampler.
      const output = doc.createAccessor().setBuffer(buffer).setType('VEC4').setArray(samples).setNormalized(true);
      const track = doc.createAnimationSampler().setInput(clock).setOutput(output);
      clip.addSampler(track);
      channel.setSampler(track);
    }
    const used = new Set(clip.listChannels().map((ch) => ch.getSampler()));
    for (const s of clip.listSamplers()) if (!used.has(s)) s.dispose();
  }
  await doc.transform(prune({ propertyTypes: [PropertyType.ACCESSOR] }));
  console.log(family, takes, 'revised takes of', root.listAnimations().length);
  return io.writeBinary(doc);
}
