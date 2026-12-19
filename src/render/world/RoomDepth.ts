import * as T from 'three';
import {installDrawBufferPolicy} from '../post/GeometryBuffer';
import {applyInteriorCutaway, interiorCutawayOptions} from './OriginalInteriorCutaways';

// Use the very same position arithmetic and plinth attributes as the lit
// surface. Both attachments are masked off. The first draw still participates
// in the normal MRT clear policy before Three disables color writes.
const vertexShader = /* glsl */ `
  invariant gl_Position;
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

// Both programs use project_vertex. Require matching rounding too, so the lit
// draw can use an exact depth test even on GPUs that optimize them differently.
const invariantFinishes = new WeakSet<T.MeshStandardMaterial>();
function matchProjection(finish: T.MeshStandardMaterial): void {
  if (invariantFinishes.has(finish)) return;
  invariantFinishes.add(finish);
  const previous = finish.onBeforeCompile;
  const key = finish.customProgramCacheKey();
  finish.onBeforeCompile = (shader, renderer) => {
    previous.call(finish, shader, renderer);
    shader.vertexShader = 'invariant gl_Position;\n' + shader.vertexShader;
  };
  finish.customProgramCacheKey = () => key + ':room-depth';
  finish.needsUpdate = true;
}

/** Prime the existing scene depth attachment before shading overlapping decks
 * and kit pieces. No additional framebuffer, scene render or geometry owner. */
export class RoomDepth {
  readonly root = new T.Group();
  private readonly draws: {
    source: T.Mesh; finish: T.MeshStandardMaterial; proxy: T.Mesh;
    instancesUnchanged?: () => boolean;
  }[] = [];
  private readonly materials = new Map<string,T.ShaderMaterial>();
  private readonly restores: Array<() => void> = [];
  private active?: T.MeshStandardMaterial;

  constructor() {
    this.root.name = 'room-early-depth';
    this.root.renderOrder = -10000;
    this.root.matrixAutoUpdate = false;
  }

  /** Keep depth proxies and their compiled materials for the life of this room. */
  detach(): void {
    this.endDraw();
    this.root.removeFromParent();
  }

  prepare(scene: T.Scene, world: T.Group): void {
    if (this.draws.length) {
      if (this.root.parent !== scene) scene.add(this.root);
      this.update(true);
      return;
    }
    world.traverse(object => {
      // These rigid finishes use unmodified positions. Never substitute a
      // depth draw for an unknown shader, a skinned model or an alpha mask.
      if (!(object instanceof T.Mesh) || object.morphTargetInfluences) return;
      const source = object.material;
      if (!(source instanceof T.MeshStandardMaterial)) return;
      // Repeated pod shells overlap each other and the deck. Prime the
      // opaque painted batches only. Other instance owners can move, fade
      // or deform individual copies independently of the object transform.
      const batch = object instanceof T.InstancedMesh && object.constructor === T.InstancedMesh &&
        !object.morphTexture && object.count === object.instanceMatrix.count &&
        source.userData.mapFinish && source.name === 'paint' ? object : undefined;
      if (!batch && object.constructor !== T.Mesh) return;
      if (!(source.userData.originalShipKitFinish || source.userData.floorDressing ||
            source.userData.arenaFixture || source.userData.mapFinish ||
            source.name === 'painted-steel-deck' || source.name === 'worn-deck-stencil' ||
            source.name.startsWith('g2-dressing-')) ||
          source.transparent || source.alphaTest || source.alphaHash || source.displacementMap ||
          !source.depthTest || !source.depthWrite || source.depthFunc !== T.LessEqualDepth ||
          source.clippingPlanes?.length || source.wireframe) return;
      // Keep rigid and instanced programs on their own materials.
      const cutaway = interiorCutawayOptions(source);
      const key = [!!batch, source.side, source.polygonOffset, source.polygonOffsetFactor, source.polygonOffsetUnits,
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
      let proxy: T.Mesh, instancesUnchanged: (() => boolean) | undefined;
      if (batch) {
        // The GLB loader fixes these transforms at construction. Own the
        // matrix buffer separately so disposing a proxy cannot release a
        // live batch's attributes. A changed batch falls back to one draw.
        const {instanceMatrix, count} = batch;
        const version = instanceMatrix.version;
        const copy = new T.InstancedMesh(batch.geometry, depth, count);
        copy.instanceMatrix.copyArray(instanceMatrix.array);
        instancesUnchanged = () => batch.count === count && batch.instanceMatrix === instanceMatrix &&
          instanceMatrix.version === version && !batch.morphTexture;
        this.restores.push(() => copy.dispose());
        proxy = copy;
      } else proxy = new T.Mesh(object.geometry, depth);
      proxy.matrixAutoUpdate = proxy.matrixWorldAutoUpdate = false;
      proxy.matrixWorld = object.matrixWorld;
      proxy.layers = object.layers;
      proxy.frustumCulled = object.frustumCulled;
      this.matchDepth(object, source, proxy);
      this.root.add(proxy);
      this.draws.push({source: object, finish: source, proxy, instancesUnchanged});
    });
    if (this.draws.length) scene.add(this.root);
    this.update(true);
  }

  // EqualDepth lets the GPU reject hidden fragments before running the lit
  // cutaway shader. Only use it when the proxy actually drew in this render.
  private matchDepth(mesh: T.Mesh, finish: T.MeshStandardMaterial, proxy: T.Mesh): void {
    const {onBeforeRender, onAfterRender} = mesh;
    if (onBeforeRender !== T.Object3D.prototype.onBeforeRender ||
        onAfterRender !== T.Object3D.prototype.onAfterRender) return;
    matchProjection(finish);
    let frame = -1;
    let primedBy: T.WebGLRenderer;
    proxy.onAfterRender = (renderer, _scene, _camera, _geometry, material) => {
      if (material !== proxy.material) return;
      primedBy = renderer;
      frame = renderer.info.render.frame;
    };
    const before: T.Mesh['onBeforeRender'] = (renderer, _scene, _camera, geometry, material) => {
      if (renderer !== primedBy || renderer.info.render.frame !== frame ||
          geometry !== proxy.geometry || material !== finish || finish.depthFunc !== T.LessEqualDepth) return;
      this.active = finish;
      finish.depthFunc = T.EqualDepth;
    };
    mesh.onBeforeRender = before;
    mesh.onAfterRender = this.endDraw;
    this.restores.push(() => {
      if (mesh.onBeforeRender === before) mesh.onBeforeRender = onBeforeRender;
      if (mesh.onAfterRender === this.endDraw) mesh.onAfterRender = onAfterRender;
    });
  }

  // Shared finishes must return to normal for the very next draw.
  private readonly endDraw = (): void => {
    if (!this.active) return;
    this.active.depthFunc = T.LessEqualDepth;
    this.active = undefined;
  };

  update(enabled: boolean): void {
    this.endDraw(); // Also recover from an interrupted render.
    this.root.visible = enabled;
    if (!enabled) return;
    for (const {source, finish, proxy, instancesUnchanged} of this.draws) {
      // Some room owners replace or hide their stand-ins asynchronously.
      let node: T.Object3D | null = source;
      while (node && node.visible && node !== this.root.parent) node = node.parent;
      proxy.visible = node !== null && node === this.root.parent && finish.visible &&
        source.geometry === proxy.geometry && source.material === finish &&
        (!instancesUnchanged || instancesUnchanged());
    }
  }

  clear(): void {
    this.detach();
    for (const restore of this.restores) restore();
    this.restores.length = 0;
    this.root.clear();
    this.draws.length = 0;
    for (const material of this.materials.values()) material.dispose();
    this.materials.clear();
  }
}
