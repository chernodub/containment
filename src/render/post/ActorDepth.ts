import { AlwaysStencilFunc, FrontSide, LessEqualDepth, MeshStandardMaterial, Object3D, ShaderMaterial, SkinnedMesh,
  type Camera, type IUniform, type Material, type RenderTarget, type Scene, type WebGLRenderer } from 'three';
import { actorPose, actorPoseShader, actorSkinPosition, supportsActorPose } from '../ActorSkinning';

// Only the authored finish has a known skinning path and a single coverage
// control. Its dissolve uniform follows the actor through death and pool reuse.
const dissolves = new WeakMap<Material, IUniform<number>>();
const passes = new WeakMap<RenderTarget, {depth: ShaderMaterial; frame: number}>();

export function registerActorDepth(material: MeshStandardMaterial, dissolve: IUniform<number>): void {
  dissolves.set(material, dissolve);
}

/** Prime only the existing High scene depth. The lit draw still owns the
 * stencil, both MRT colors and the usual less-or-equal tie breaking. */
export function prepareActorDepth(target: RenderTarget, renderer: WebGLRenderer): () => void {
  const usePose = supportsActorPose(renderer);
  const depth = new ShaderMaterial({
    name: 'Solid actor depth', colorWrite: false, toneMapped: false,
    uniforms: usePose ? {actorPose: {value: null}} : {},
    vertexShader: /* glsl */ `
      invariant gl_Position;
      #include <common>
      ${usePose ? actorPoseShader : '#include <skinning_pars_vertex>'}
      void main() {
        #include <begin_vertex>
        ${actorSkinPosition}
        #include <project_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      layout(location = 1) out highp vec4 containmentGeometry;
      void main() {
        gl_FragColor = vec4(0.);
        containmentGeometry = vec4(0.);
      }
    `,
  });
  passes.set(target, {depth, frame: -1});
  return () => {
    passes.delete(target);
    depth.dispose();
  };
}

export function primeActorDepth(renderer: WebGLRenderer, target: RenderTarget, scene: Scene, camera: Camera): void {
  const pass = passes.get(target);
  if (!pass || pass.frame === renderer.info.render.frame || scene.overrideMaterial) return;
  pass.frame = renderer.info.render.frame;
  // The High scene is a top-level render. Three has already culled its draw
  // list and updated skeletons. Submit the solid skins together so that the
  // lit shader and light uniforms need not be rebound for each creature.
  const items = renderer.renderLists.get(scene, 0).opaque;
  for (const {object, geometry, material: finish, group} of items) {
    if (!(object instanceof SkinnedMesh) || !geometry || group || object.morphTargetInfluences ||
        !object.layers.test(camera.layers) || object.onBeforeRender !== Object3D.prototype.onBeforeRender ||
        dissolves.get(finish)?.value !== 0 || !(finish instanceof MeshStandardMaterial) ||
        finish.side !== FrontSide || finish.transparent || finish.alphaTest || finish.alphaHash ||
        finish.clippingPlanes?.length || finish.displacementMap || finish.wireframe || finish.polygonOffset ||
        !finish.depthTest || !finish.depthWrite || finish.depthFunc !== LessEqualDepth ||
        (finish.stencilWrite && finish.stencilFunc !== AlwaysStencilFunc)) continue;
    // This pass shares one material across the whole crowd. Explicitly
    // refresh its palette every draw. Unmatched skins use lit depth alone.
    const pose = pass.depth.uniforms.actorPose;
    if (pose) {
      const matrices = actorPose(finish);
      if (!matrices || matrices !== object.skeleton.boneMatrices) continue;
      pose.value = matrices;
      pass.depth.uniformsNeedUpdate = true;
    }
    object.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse, object.matrixWorld);
    // Three passes null for a full draw despite the non-null group type.
    renderer.renderBufferDirect(camera, scene, geometry, pass.depth, object, null!);
  }
}
