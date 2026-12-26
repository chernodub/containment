import { execFileSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cloneDocument, dedup, prune, resample } from '@gltf-transform/functions';
import { Vector3, Quaternion } from 'three';
import rigs from '../../../../src/game/enemies/speciesRigs.json' with { type: 'json' };

function combatStand(source, bank) {
  const root = source.getRoot(), buffer = root.listBuffers()[0];
  // The bind pose and gameplay stance can be almost a leg length apart.
  // Supply Blender with a disposable stand take, never edit inverse binds.
  const stand = source.createAnimation('stand');
  const times = source.createAccessor().setBuffer(buffer)
    .setType('SCALAR').setArray(new Float32Array([0, 1/60]));
  const byName = new Map(root.listSkins()[0].listJoints().map(j => [j.getName(), j]));
  // The runtime fits its standing footprint at the same half-second key.
  const idle = bank.listAnimations().find(clip => clip.getName() === 'm10-idle');
  for (const channel of idle.listChannels()) {
    const joint = byName.get(channel.getTargetNode().getName());
    if (!joint) continue;
    const sampler = channel.getSampler();
    const clock = sampler.getInput().getArray(), values = sampler.getOutput();
    let i = 0;
    while (i+1 < clock.length && clock[i+1] <= .5) i++;
    const j = Math.min(i+1, clock.length-1);
    const t = i === j ? 0 : (.5 - clock[i]) / (clock[j] - clock[i]);
    const a = values.getElement(i, []), b = values.getElement(j, []);
    const path = channel.getTargetPath();
    const pose = path === 'rotation'
      ? new Quaternion().fromArray(a).slerp(new Quaternion().fromArray(b), t).toArray()
      : new Vector3().fromArray(a).lerp(new Vector3().fromArray(b), t).toArray();
    const output = source.createAccessor().setType(values.getType()).setBuffer(buffer)
      .setArray(new Float32Array([...pose, ...pose]));
    const keys = source.createAnimationSampler().setInput(times).setOutput(output);
    stand.addSampler(keys).addChannel(source.createAnimationChannel()
      .setSampler(keys).setTargetNode(joint).setTargetPath(path));
  }
}

// Author only species-specific actions. Bake against both real contact
// surfaces, then map curves back by joint name, never by Blender bone order.
export async function strikes(io, doc, id) {
  if (!['mauler', 'bastion', 'ram', 'harrier', 'reaper', 'skate', 'leech', 'needle', 'blister',
    'spitter', 'mortar', 'quillback', 'siren', 'weaver', 'choir', 'bell'].includes(id)) return;
  const dir = await mkdtemp(join(tmpdir(), 'tide-motion-'));
  try {
    const source = cloneDocument(doc);
    // Only the sculpt and rig go into Blender. Leave the original
    // Spitter's legacy actions, including its stand take, in the shipping GLB.
    for (const clip of source.getRoot().listAnimations()) clip.dispose();
    for (const ext of source.getRoot().listExtensionsUsed()) ext.dispose();
    for (const mat of source.getRoot().listMaterials()) mat.dispose();
    for (const node of source.getRoot().listNodes()) {
      if (node.getMesh()?.getName().endsWith('__lod_low')) node.dispose();
    }
    await source.transform(prune({ keepLeaves: true, keepAttributes: true }));
    const rig = rigs[id] ?? id;
    // Heavy hands use the bespoke sockets measured directly on both ranks.
    if (rig !== 'brute') {
      const file = new URL('../../../../public/assets/models/motion/' + rig + '-motion.glb', import.meta.url);
      combatStand(source, (await io.read(fileURLToPath(file))).getRoot());
    }
    await io.write(join(dir, 'skin.glb'), source);
    const script = fileURLToPath(new URL('./motion.py', import.meta.url));
    execFileSync(process.env.BLENDER ?? 'blender', [
      '-b', '-t', '3', '--python-exit-code', '1', '-P', script, '--', id, dir,
    ], { stdio: 'inherit' });
    const actions = await io.read(join(dir, 'strikes.glb'));
    await actions.transform(resample({ tolerance: 1e-4 }), dedup());

    const root = doc.getRoot(), buffer = root.listBuffers()[0];
    const byName = new Map(root.listSkins()[0].listJoints().map(bone => [bone.getName(), bone]));
    const shared = new Map();
    function copy(accessor) {
      if (!shared.has(accessor)) {
        const a = doc.createAccessor().setType(accessor.getType()).setBuffer(buffer);
        const data = accessor.getArray();
        if (accessor.getType() === 'VEC4') {
          a.setArray(Int16Array.from(data, x => Math.round(32767 * Math.max(-1, Math.min(1, x))))).setNormalized(true);
        } else a.setArray(data);
        shared.set(accessor, a);
      }
      return shared.get(accessor);
    }
    for (const take of actions.getRoot().listAnimations()) {
      const clip = doc.createAnimation(take.getName()).setExtras(take.getExtras());
      for (const ch of take.listChannels()) {
        const joint = byName.get(ch.getTargetNode().getName());
        if (!joint) throw Error('Missing motion target ' + ch.getTargetNode().getName());
        // Secondary hinge movement always belongs to the live actor.
        if (joint.getExtras().broodHinge) continue;
        const motion = ch.getSampler();
        const sampler = doc.createAnimationSampler()
          .setInput(copy(motion.getInput())).setOutput(copy(motion.getOutput()));
        clip.addSampler(sampler).addChannel(doc.createAnimationChannel()
          .setTargetNode(joint).setTargetPath(ch.getTargetPath()).setSampler(sampler));
      }
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
