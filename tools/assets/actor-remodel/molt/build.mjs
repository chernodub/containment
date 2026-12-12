/** Rebuild the current brood from the last published V5 skinned sources.
 * No GLB round trips through an armature importer. Retain the source bind
 * matrices, named sockets, semantic channels and triangle-constant regions. */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { NodeIO, PropertyType } from '@gltf-transform/core';
import { EXTMeshoptCompression, ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { rebuild } from '../grave/pack.mjs';
import { animate } from './motion.mjs';

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const option = (name) => process.argv.find((s) => s.startsWith('--' + name + '='))?.slice(name.length + 3);
const only = option('only'),
  source = option('source'),
  out = option('out') ?? 'public/assets';
const revision = 'cf3b135115d632d9c5ef8af66a07370feda5bbe4';
const families = {
  dretch: 'crawler',
  basilisk: 'stalker',
  marauder: 'spitter',
  dragoon: 'carrier',
  brute: 'brute',
  tyrant: null,
  matron: 'matron',
  'brood-pod': null,
};
if (only && !Object.hasOwn(families, only)) throw new Error('Unknown Molt source ' + only);
const original = (dir, file) =>
  source
    ? readFile(join(source, file))
    : execFileSync('git', ['show', revision + ':public/assets/' + dir + '/' + file], { maxBuffer: 16 << 20 });
async function save(path, data) {
  const dest = join(out, path);
  await mkdir(dirname(dest), { recursive: true });
  await writeFile(dest, data);
}

async function pack(doc) {
  await doc.transform(prune({ propertyTypes: [PropertyType.ACCESSOR], keepAttributes: true }));
  doc
    .createExtension(EXTMeshoptCompression)
    .setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  return io.writeBinary(doc);
}

for (const [name, family] of Object.entries(families)) {
  if (only && only !== name) continue;
  const pod = name === 'brood-pod',
    dir = pod ? 'brood-growth' : 'models',
    file = name + '.glb';
  const doc = await io.readBinary(await original(dir, file)),
    root = doc.getRoot();
  if (family) {
    const bank = family + '-motion.glb';
    const animation = await animate(io, await original('models/motion', bank), root.listSkins()[0], family);
    await save('models/motion/' + bank, animation);
  }
  const joints = root
    .listSkins()[0]
    .listJoints()
    .map((j) => j.getName());
  if (name === 'tyrant') {
    root.listExtensionsUsed().find(ext => ext.extensionName === 'KHR_texture_basisu')?.dispose();
    const mat = root.listMaterials()[0];
    const orm = doc.createTexture('queen-orm').setMimeType('image/png');
    mat.setExtras({ ...mat.getExtras(), authoredActorFinish: true, v5Pbr: true })
      .setMetallicRoughnessTexture(orm).setOcclusionTexture(orm).setOcclusionStrength(.85)
      .setMetallicFactor(1).setRoughnessFactor(1);
  }
  const tris = await rebuild(root, joints, name);
  root.listMaterials()[0].setName('Graveback / ' + name);
  const bytes = await pack(doc);
  await save(join(dir, file), bytes);
  if (name !== 'matron') await save(pod ? 'brood-growth/brood-pod-ktx.glb' : 'models/plain/' + file, bytes);
  if (pod) {
    const manifest = JSON.parse(await readFile('public/assets/brood-growth/manifest-pod.json'));
    const shipping = JSON.parse(await readFile('public/assets/brood-growth/shipping-pod.json'));
    const pos = root.listMeshes()[0].listPrimitives()[0].getAttribute('POSITION');
    manifest.name = 'Graveback brood pod';
    manifest.source = 'tools/assets/actor-remodel/molt/build.mjs';
    manifest.rebuild = shipping.rebuild = 'node ' + manifest.source + ' --only=brood-pod';
    manifest.models[0].triangles = tris[0];
    manifest.models[0].sealedBounds = { min: pos.getMin([]), max: pos.getMax([]) };
    shipping.bytesPerFile = bytes.length;
    shipping.sha256 = createHash('sha256').update(bytes).digest('hex');
    await save('brood-growth/manifest-pod.json', JSON.stringify(manifest, null, 2) + '\n');
    await save('brood-growth/shipping-pod.json', JSON.stringify(shipping, null, 2) + '\n');
  }
  console.log(name, bytes.length, tris);
}
