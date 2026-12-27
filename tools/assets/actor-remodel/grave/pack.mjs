import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const unit = { dretch: .24, basilisk: .46, marauder: .98, dragoon: 2.37, matron: .4, 'brood-pod': .15 };
const rankOf = mesh => mesh.getName().split('__')[0].match(/-(elite|boss)$/)?.[1] ?? 'base';

// Author independent rank tiles while retaining one draw across rank and LOD swaps.
export async function sculpt(name, rank, program = new URL('./sculpt.py', import.meta.url), args = []) {
  const dir = await mkdtemp(join(tmpdir(), 'graveback-'));
  try {
    const script = fileURLToPath(program);
    execFileSync(process.env.BLENDER ?? 'blender', ['-b', '-t', '4', '--python-exit-code', '1', '-P', script, '--', ...args, name, rank, dir], {
      stdio: 'inherit',
    });
    const data = async file => readFile(join(dir, file));
    const high = JSON.parse(await data('high.json'));
    const low = name === 'brood-pod' ? null : JSON.parse(await data('low.json'));
    const tile = {};
    for (const channel of ['color', 'normal', 'orm', 'emission']) tile[channel] = await data(channel + '.rgb');
    const anatomy = args.length ? JSON.parse(await data('anatomy.json')) : undefined;
    return { high, low, tile, anatomy };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

async function paint(material, ranks, size) {
  for (const [channel, texture] of Object.entries({
    color: material.getBaseColorTexture(),
    normal: material.getNormalTexture(),
    orm: material.getMetallicRoughnessTexture(),
    emission: material.getEmissiveTexture(),
  })) {
    if (!texture) continue;
    // The legacy Queen template carried Basis textures. Publish the
    // freshly baked maps with their actual encoding in both asset paths.
    texture.setMimeType(['orm', 'emission'].includes(channel) ? 'image/png' : 'image/jpeg');
    const dim = ['orm','emission'].includes(channel) ? size / 2 : size;
    const pixels = Buffer.concat(ranks.map(r => r.tile[channel]));
    const map = sharp(pixels, { raw: { width: 1024, height: 1024*ranks.length, channels: 3 } })
      .resize(dim, dim*ranks.length);
    texture.setImage(await (texture.getMimeType() === 'image/png'
        ? map.png({compressionLevel:9})
        : map.jpeg({quality:89,chromaSubsampling:'4:4:4'})).toBuffer());
  }
}

export async function rebuild(root, joints, name) {
  const meshes = root.listMeshes();
  // Only the archived Queen uses this skeleton. Its alternate rank nodes
  // are retained for template compatibility and can share one surface.
  const keyOf = name === 'tyrant' ? () => 'base' : rankOf;
  const names = [...new Set(meshes.map(keyOf))];
  const ranks = [];
  for (const rank of names) ranks.push(await sculpt(name, rank));
  const size = {dretch:704, 'brood-pod':704, basilisk:896, marauder:896}[name] ?? 1024;
  await paint(root.listMaterials()[0], ranks, size);
  return meshes.map(mesh => {
    const index = names.indexOf(keyOf(mesh));
    return replace(mesh, joints, ranks[index], name, index, ranks.length);
  });
}

export function replace(mesh, joints, { high, low, anatomy }, name, index, count) {
  const order = name === 'matron' || name === 'brood-pod' ? ([x,y,z]) => [y,z,x] : a => a;
  const [verts, indices] = mesh.getName().endsWith('__lod_low') ? low : high;
  const primitive = mesh.listPrimitives()[0];
  if (name === 'tyrant') {
    const zone = primitive.getAttribute('_HEAVYZONE');
    primitive.setAttribute('_ACTORREGION', zone.clone().setType('SCALAR').setNormalized(false).setArray(new Uint8Array(verts.length)));
    primitive.setAttribute('_K11REGION', zone.clone().setType('VEC2').setNormalized(false).setArray(new Float32Array(2 * verts.length)));
    primitive.setAttribute('_HEAVYZONE', null);
  }
  const channels = {};
  for (const key of primitive.listSemantics()) {
    const src = primitive.getAttribute(key);
    const dst = src.clone().setArray(new (src.getArray().constructor)(verts.length * src.getElementSize()));
    primitive.setAttribute(key, dst);
    channels[key] = dst;
  }
  if (anatomy) {
    channels._BROODPART = channels._ACTORREGION.clone().setArray(new Uint8Array(verts.length));
    primitive.setAttribute('_BROODPART', channels._BROODPART);
  }
  for (const [i, [x, y, z, nx, ny, nz, u, v, region, skin]] of verts.entries()) {
    const ids = [0, 0, 0, 0], weights = [0, 0, 0, 0];
    const total = skin.reduce((sum, [, w]) => sum + w, 0);
    for (const [k, [joint, weight]] of skin.entries()) {
      ids[k] = joints.indexOf(joint);
      if (ids[k] < 0) throw new Error('Unknown creature joint ' + joint);
      weights[k] = weight / total;
    }
    channels.POSITION.setElement(i, order([x, y, z]).map(v => v*(unit[name] ?? 1)));
    channels.NORMAL.setElement(i, order([nx, ny, nz]));
    const uv = [u, (index + v) / count];
    channels.TEXCOORD_0.setElement(i, uv);
    channels.TEXCOORD_1?.setElement(i, uv);
    channels.JOINTS_0.setElement(i, ids);
    channels.WEIGHTS_0.setElement(i, weights);
    channels._ACTORREGION.setScalar(i, region % 10);
    channels._BROODPART?.setScalar(i, Math.floor(region / 100));
    const channel = Math.floor(region / 10) % 10;
    channels._K11REGION?.setElement(i, [Number(channel === 1), Number(channel === 2)]);
  }
  primitive.setIndices(primitive.getIndices().clone().setArray(new Uint16Array(indices)));
  return indices.length / 3;
}
