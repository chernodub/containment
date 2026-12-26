/** Tide sculpts. Retain the published skeleton and animation contracts, never
 * the old vertices, UVs, weights or textures. See README.md for the recipe. */
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PropertyType } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization, KHRTextureBasisu } from '@gltf-transform/extensions';
import { prune, reorder } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { Matrix4, Vector3 } from 'three';
import sharp from 'sharp';
import SPECIES_RIG from '../../../../src/game/enemies/speciesRigs.json' with { type: 'json' };
import { deckGuides } from './ground.mjs';
import { positionSockets } from './sockets.mjs';
import { strikes } from './motion.mjs';
import { CreatureIO } from './streams.mjs';
import { replace, sculpt } from '../grave/pack.mjs';

const revision = 'b1355b381467138dc492e09a3f995a7b9c701830';
const sources = { crawler: 'dretch', stalker: 'basilisk', spitter: 'marauder', carrier: 'dragoon', brute: 'brute', matron: 'matron' };
const flag = key => process.argv.find(arg => arg.startsWith('--' + key + '='))?.slice(key.length + 3);
const dir = flag('out') ?? 'public/assets/models';
const only = flag('only')?.split(',') ?? [...Object.keys(sources), ...Object.keys(SPECIES_RIG)];
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new CreatureIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

// Articulated membranes, valves and feelers extend a retained joint chain.
// Keep existing bone indices, inverse binds and named socket parents intact.
function hingeBones(doc, ranks, id) {
  const skins = doc.getRoot().listSkins();
  const skin = skins[0];
  const bind = skin.getInverseBindMatrices();
  const matrices = skin.listJoints().map((_, i) => new Matrix4().fromArray(bind.getElement(i, [])));
  const joints = skin.listJoints();
  const names = new Map(joints.map((bone, i) => [bone.getName(), i]));
  const hinges = new Map();
  for (const { anatomy } of ranks) for (const hinge of anatomy.hinges) {
    const { name, parent, point, axis, ...action } = hinge;
    if (hinges.has(name)) {
      if (hinges.get(name) !== JSON.stringify(hinge)) throw Error('Conflicting rank pivot ' + name);
      continue;
    }
    const p = names.get(parent);
    if (p === undefined || names.has(name)) throw Error('Invalid hinge ' + parent + ' / ' + name);
    const local = new Vector3(...point).applyMatrix4(matrices[p]);
    if (action.slide) {
      const { axis, ...curve } = action.slide;
      action.slide = { ...curve, axis: new Vector3(...axis).transformDirection(matrices[p]).toArray() };
    }
    const bone = doc.createNode(name).setTranslation(local.toArray()).setExtras({
      broodHinge: { ...action, axis: new Vector3(...axis).transformDirection(matrices[p]).toArray() },
    });
    joints[p].addChild(bone);
    names.set(name, joints.length);
    joints.push(bone);
    matrices.push(new Matrix4().makeTranslation(-local.x, -local.y, -local.z).multiply(matrices[p]));
    hinges.set(name, JSON.stringify(hinge));
    for (const target of skins) target.addJoint(bone);
  }
  if (hinges.size) {
    bind.setArray(new Float32Array(matrices.flatMap(m => m.toArray())));
    for (const target of skins) target.setInverseBindMatrices(bind);
  }
  deckGuides(id, joints, names, matrices);
  positionSockets(doc.getRoot(), id, joints, names, matrices);
  return joints.map(node => node.getName());
}

// Both texture paths start with the same lossless bake. Keep the tangent
// normal at full chroma in both. ETC1S would soften the ridges around eyes,
// while UASTC for just that channel more than doubles the transfer.
async function basis(image, channel) {
  const temp = await mkdtemp(join(tmpdir(), 'tide-'));
  const png = join(temp, channel + '.png'), ktx = join(temp, channel + '.ktx2');
  try {
    await image.png().toFile(png);
    execFileSync(process.env.TOKTX || 'toktx', [
      '--t2', '--genmipmap', '--threads', '2', '--encode', 'etc1s',
      '--assign_oetf', channel === 'orm' ? 'linear' : 'srgb',
      '--qlevel', '252', '--clevel', '3', ktx, png,
    ], { stdio: 'inherit' });
    return await readFile(ktx);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}

async function paint(doc, ranks, size) {
  const compressed = new Map();
  const material = doc.getRoot().listMaterials()[0];
  material.setNormalScale(.94);
  doc.createExtension(EXTTextureWebP).setRequired(true);
  for (const [channel, texture] of Object.entries({
    color: material.getBaseColorTexture(), normal: material.getNormalTexture(),
    orm: material.getMetallicRoughnessTexture(), emission: material.getEmissiveTexture(),
  })) {
    const dim = channel === 'emission' || channel === 'orm' ? size / 2 : size;
    const pixels = Buffer.concat(ranks.map(r => r.tile[channel]));
    const image = sharp(pixels, { raw: { width: 1024, height: 1024 * ranks.length, channels: 3 } })
      .resize(dim, dim * ranks.length);
    if (channel === 'normal') {
      texture.setMimeType('image/jpeg')
        .setImage(await image.jpeg({ quality: 84, chromaSubsampling: '4:4:4' }).toBuffer());
    } else {
      compressed.set(texture, await basis(image.clone(), channel));
      texture.setMimeType('image/webp')
        .setImage(await image.webp({ quality: channel === 'color' ? 88 : 91, effort: 5, smartSubsample: true }).toBuffer());
    }
  }
  return compressed;
}

const rankOf = mesh => mesh.getName().split('__')[0].match(/-(elite|boss)$/)?.[1] ?? 'base';
for (const id of only) {
  const rig = SPECIES_RIG[id] ?? id;
  const source = sources[rig];
  if (!source) throw Error('Unknown family ' + id);
  const file = (SPECIES_RIG[id] ? id : source) + '.glb';
  const data = flag('source') ? await readFile(join(flag('source'), source + '.glb'))
    : execFileSync('git', ['show', revision + ':public/assets/models/' + source + '.glb'], { maxBuffer: 16 << 20 });
  const doc = await io.readBinary(data);
  const root = doc.getRoot();
  if (SPECIES_RIG[id]) {
    // The animation bank is already resident on the original asset. Dispose
    // graph children before their parent so orphaned samplers retain no data.
    for (const clip of root.listAnimations()) {
      for (const channel of clip.listChannels()) channel.dispose();
      for (const sampler of clip.listSamplers()) sampler.dispose();
      clip.dispose();
    }
    for (const node of root.listNodes()) if (node.getMesh() && rankOf(node.getMesh()) === 'boss') node.dispose();
    for (const mesh of root.listMeshes()) if (rankOf(mesh) === 'boss') {
      for (const primitive of mesh.listPrimitives()) primitive.dispose();
      mesh.dispose();
    }
  }
  const meshes = root.listMeshes(), names = [...new Set(meshes.map(rankOf))];
  const ranks = [];
  for (const rank of names) ranks.push(await sculpt(source, rank, new URL('./sculpt.py', import.meta.url), [id]));
  const joints = hingeBones(doc, ranks, id);
  const tris = meshes.map(mesh => {
    const i = names.indexOf(rankOf(mesh));
    return replace(mesh, joints, ranks[i], source, i, ranks.length);
  });
  const size = SPECIES_RIG[id] ? (rig === 'crawler' ? 640 : 704) : (rig === 'crawler' ? 768 : 896);
  const compressed = await paint(doc, ranks, size);
  // All maps are baked against one set of UV islands.
  root.listMaterials()[0].getOcclusionTextureInfo()?.setTexCoord(0);
  for (const mesh of meshes) for (const primitive of mesh.listPrimitives()) {
    primitive.setAttribute('TEXCOORD_1', null);
    const indices = primitive.getAttribute('JOINTS_0');
    if (joints.length <= 256) indices.setArray(Uint8Array.from(indices.getArray()));
  }
  root.listMaterials()[0].setName('Tide / ' + id);
  await doc.transform(
    reorder({ encoder: MeshoptEncoder, target: 'performance', cleanup: false }),
    prune({ propertyTypes: [PropertyType.ACCESSOR, PropertyType.ANIMATION_SAMPLER], keepAttributes: true }),
  );
  await strikes(io, doc, id);
  doc.createExtension(KHRMeshQuantization).setRequired(true);
  doc.createExtension(EXTMeshoptCompression).setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  const plain = await io.writeBinary(doc);
  root.listExtensionsUsed().find(ext => ext.extensionName === EXTTextureWebP.EXTENSION_NAME).dispose();
  doc.createExtension(KHRTextureBasisu).setRequired(true);
  for (const [texture, data] of compressed) texture.setMimeType('image/ktx2').setImage(data);
  const bytes = await io.writeBinary(doc);
  await mkdir(join(dir, 'plain'), { recursive: true });
  await writeFile(join(dir, 'plain', file), plain);
  await writeFile(join(dir, file), bytes);
  console.log(id, bytes.length, 'KTX', plain.length, 'plain', tris, 'triangles');
}
