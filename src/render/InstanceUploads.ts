import type { InstancedBufferAttribute, InstancedMesh } from 'three';

const ranges = new WeakMap<InstancedBufferAttribute, { start: number; count: number }>();

/** For dense pools rewritten from slot zero. Three consumes ranges on upload.
 * Replace any pending prefix too (a hidden pool may have skipped a draw). */
export function uploadPrefix(attribute: InstancedBufferAttribute, instances: number): void {
  if (!instances) return;
  let range = ranges.get(attribute);
  if (!range) {
    range = { start: 0, count: 0 };
    ranges.set(attribute, range);
  }
  range.count = instances * attribute.itemSize;
  attribute.updateRanges[0] = range;
  attribute.updateRanges.length = 1;
  attribute.needsUpdate = true;
}

/** An empty InstancedMesh still incurs list, material and attribute work in Three. */
export function submitInstances(mesh: InstancedMesh, count: number): void {
  mesh.count = count;
  mesh.visible = count > 0;
  if (!count) return;
  uploadPrefix(mesh.instanceMatrix, count);
  if (mesh.instanceColor) uploadPrefix(mesh.instanceColor, count);
}
