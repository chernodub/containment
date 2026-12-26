import { BufferUtils, Format, NodeIO } from '@gltf-transform/core';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

// The common meshopt FILTER preset also reduces animation keys and uses
// eight-bit normals. Apply only the two geometry filters, at higher precision.
// The glTF loader still produces the original attribute types and strides.
function filter(view, bytes, semantic, accessor) {
  const { count, byteStride, mode } = view;
  if (accessor.count !== count || accessor.byteOffset || mode !== 'ATTRIBUTES' ||
      (view.filter && view.filter !== 'NONE'))
    throw Error('Expected an independent vertex stream for ' + semantic);

  const vertex = new Uint8Array(count * byteStride);
  MeshoptDecoder.decodeGltfBuffer(vertex, count, byteStride, bytes, mode);
  if (semantic === 'NORMAL') {
    // The fourth short is alignment padding for signed VEC3 normals.
    if (accessor.componentType !== 5122 || !accessor.normalized || byteStride !== 8)
      throw Error('Expected signed normalized shorts');
    const floats = Float32Array.from(new Int16Array(vertex.buffer), v => Math.max(-1, v / 32767));
    const oct = MeshoptEncoder.encodeFilterOct(floats, count, byteStride, 12);
    view.filter = 'OCTAHEDRAL';
    return MeshoptEncoder.encodeGltfBuffer(oct, count, byteStride, mode);
  }
  if (accessor.componentType !== 5126 || byteStride !== 12)
    throw Error('Expected float positions');
  // One exponent per axis across the full mesh keeps coincident UV seams
  // together without changing inverse bind matrices or adding a decode node.
  const xyz = new Float32Array(vertex.buffer);
  const exp = MeshoptEncoder.encodeFilterExp(xyz, count, byteStride, 18, 'SharedComponent');
  const encoded = MeshoptEncoder.encodeGltfBuffer(exp, count, byteStride, mode);
  view.filter = 'EXPONENTIAL';
  MeshoptDecoder.decodeGltfBuffer(vertex, count, byteStride, encoded, mode, view.filter);
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < xyz.length; i++) {
    const axis = i % 3;
    lo[axis] = Math.min(lo[axis], xyz[i]);
    hi[axis] = Math.max(hi[axis], xyz[i]);
  }
  accessor.min = lo;
  accessor.max = hi;
  return encoded;
}

function compressVertices(json, bin) {
  const channels = new Map();
  for (const mesh of json.meshes) for (const { attributes } of mesh.primitives) {
    for (const key of ['POSITION', 'NORMAL']) {
      const accessor = json.accessors[attributes[key]];
      channels.set(accessor.bufferView, [key, accessor]);
    }
  }
  // Repack only the physical buffer. Leave the extension's virtual
  // uncompressed offsets, strides, indices, and all non-vertex data alone.
  const chunks = [];
  let size = 0;
  for (const [i, view] of json.bufferViews.entries()) {
    const stream = view.extensions?.EXT_meshopt_compression ?? view;
    if (stream.buffer !== 0) throw Error('Expected a single embedded binary buffer');
    const start = stream.byteOffset ?? 0;
    let bytes = bin.subarray(start, start + stream.byteLength);
    if (channels.has(i)) bytes = filter(stream, bytes, ...channels.get(i));
    stream.byteOffset = size;
    stream.byteLength = bytes.byteLength;
    const padded = BufferUtils.pad(bytes);
    chunks.push(padded);
    size += padded.byteLength;
  }
  json.buffers[0].byteLength = size;
  return BufferUtils.concat(chunks);
}

export class CreatureIO extends NodeIO {
  async writeJSON(doc, options) {
    const result = await super.writeJSON(doc, options);
    if (options?.format === Format.GLB && result.json.extensionsRequired?.includes('EXT_meshopt_compression')) {
      const [id] = Object.keys(result.resources);
      result.resources[id] = compressVertices(result.json, result.resources[id]);
    }
    return result;
  }
}
