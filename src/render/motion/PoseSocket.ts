import type { Object3D, Vector3 } from 'three';

/**
 * Read a point from the current animation sample, before renderer traversal.
 * A joint can have clean local transforms while an ancestor has just moved.
 * Follow the live chain so an inserted recoil pivot is included as well.
 */
export function poseSocket(root: Object3D, anchor: Object3D, local?: Vector3) {
  function compose(node: Object3D): void {
    const parent = node.parent;
    if (node === root || !parent) {
      node.updateWorldMatrix(true, false);
      return;
    }
    compose(parent);
    if (node.matrixAutoUpdate) node.updateMatrix();
    node.matrixWorld.multiplyMatrices(parent.matrixWorld, node.matrix);
  }
  return (out: Vector3) => {
    compose(anchor);
    return local ? out.copy(local).applyMatrix4(anchor.matrixWorld) : out.setFromMatrixPosition(anchor.matrixWorld);
  };
}
