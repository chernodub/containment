import * as T from 'three';
import {installDrawBufferPolicy} from '../post/GeometryBuffer';
import {applyInteriorCutaway, interiorCutawayOptions} from './OriginalInteriorCutaways';

// Use the very same position arithmetic and plinth attributes as the lit
// surface. Both attachments are masked off. The first draw still participates
// in the normal MRT clear policy before Three disables color writes.
const vertexShader = /* glsl */ `
  #include <common>
  #include <color_pars_vertex>
  void main() {
    #include <color_vertex>
    #include <begin_vertex>
    #include <project_vertex>
  }
`;
const fragmentShader = /* glsl */ `
  layout(location = 1) out highp vec4 containmentGeometry;
  void main() {
    #include <clipping_planes_fragment>
    gl_FragColor = vec4(0.);
    containmentGeometry = vec4(0.);
  }
`;

/** Prime the existing scene depth attachment before shading overlapping decks
 * and kit pieces. No additional framebuffer, scene render or geometry owner. */
export class RoomDepth {
  private readonly root = new T.Group();
  private readonly draws: {source: T.Mesh; finish: T.MeshStandardMaterial; proxy: T.Mesh}[] = [];
  private readonly materials = new Map<string,T.ShaderMaterial>();

  constructor() {
    this.root.name = 'room-early-depth';
    this.root.renderOrder = -10000;
    this.root.matrixAutoUpdate = false;
  }

  prepare(scene: T.Scene, world: T.Group): void {
    this.clear();
    world.traverse(object => {
      // These rigid finishes use unmodified positions. Never substitute a
      // depth draw for an unknown shader, a skinned model or an alpha mask.
      if (!(object instanceof T.Mesh) || object.constructor !== T.Mesh || object.morphTargetInfluences) return;
      const source = object.material;
      if (!(source instanceof T.MeshStandardMaterial) ||
          !(source.userData.originalShipKitFinish || source.userData.floorDressing ||
            source.name === 'painted-steel-deck' || source.name === 'worn-deck-stencil' ||
            source.name.startsWith('g2-dressing-')) ||
          source.transparent || source.alphaTest || source.alphaHash || source.displacementMap ||
          !source.depthTest || !source.depthWrite || source.depthFunc !== T.LessEqualDepth ||
          source.clippingPlanes?.length || source.wireframe) return;
      // Share depth state across different paint finishes. The only shader
      // variants here are the plinth mode and the vertex color layout.
      const cutaway = interiorCutawayOptions(source);
      const key = [source.side, source.polygonOffset, source.polygonOffsetFactor, source.polygonOffsetUnits,
        source.vertexColors ? object.geometry.attributes.color?.itemSize : 0,
        cutaway?.vertexPlinthAlpha, cutaway?.defaultPlinth].join('/');
      let depth = this.materials.get(key);
      if (!depth) {
        depth = new T.ShaderMaterial({
          name: 'Room visibility', vertexShader, fragmentShader, colorWrite: false,
          side: source.side, vertexColors: source.vertexColors, toneMapped: false,
          polygonOffset: source.polygonOffset, polygonOffsetFactor: source.polygonOffsetFactor,
          polygonOffsetUnits: source.polygonOffsetUnits,
        });
        if (cutaway) applyInteriorCutaway(depth, cutaway);
        installDrawBufferPolicy(depth);
        this.materials.set(key, depth);
      }
      const proxy = new T.Mesh(object.geometry, depth);
      proxy.matrixAutoUpdate = proxy.matrixWorldAutoUpdate = false;
      proxy.matrixWorld = object.matrixWorld;
      proxy.layers = object.layers;
      proxy.frustumCulled = object.frustumCulled;
      this.root.add(proxy);
      this.draws.push({source: object, finish: source, proxy});
    });
    if (this.draws.length) scene.add(this.root);
    this.update(true);
  }

  update(enabled: boolean): void {
    this.root.visible = enabled;
    if (!enabled) return;
    for (const {source, finish, proxy} of this.draws) {
      // Some room owners replace or hide their stand-ins asynchronously.
      let node: T.Object3D | null = source;
      while (node && node.visible && node !== this.root.parent) node = node.parent;
      proxy.visible = node !== null && node === this.root.parent && finish.visible &&
        source.geometry === proxy.geometry && source.material === finish;
    }
  }

  clear(): void {
    this.root.removeFromParent();
    this.root.clear();
    this.draws.length = 0;
    for (const material of this.materials.values()) material.dispose();
    this.materials.clear();
  }
}
