/**
 * Compress a map's model in place: node tools/assets/maps/kit/pack.mjs <map>
 *
 * Positions keep 14 bits per mesh, which is 3 mm across a 45 m map. Objects the
 * game moves sit under an empty parent (see build.py), so their pivot survives.
 */
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {dedup, meshopt, prune, weld} from '@gltf-transform/functions';
import {MeshoptDecoder, MeshoptEncoder} from 'meshoptimizer';
import {stat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

const id = process.argv[2];
if (!id) throw Error('Usage: node tools/assets/maps/kit/pack.mjs <map>');
const file = fileURLToPath(new URL(`../../../../public/assets/maps/${id}.glb`, import.meta.url));
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder});
const before = (await stat(file)).size, document = await io.read(file);
await document.transform(
  dedup(), weld(), prune({keepLeaves: true}),
  meshopt({encoder: MeshoptEncoder, level: 'high', quantizePosition: 14, quantizeNormal: 10, quantizeColor: 8}),
);
await io.write(file, document);
console.log(`${id}: ${(before / 1e6).toFixed(2)} MB -> ${((await stat(file)).size / 1e6).toFixed(2)} MB`);
