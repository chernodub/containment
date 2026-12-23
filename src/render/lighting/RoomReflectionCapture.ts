import * as T from 'three';

/** Owns one room-local PMREM, captured only after all asynchronous room preparation settles. */
export class RoomReflectionCapture {
  private readonly rooms = new Map<T.Group,T.WebGLRenderTarget>();
  private world?: T.Group;
  private target: T.WebGLRenderTarget | null = null;
  private generator: T.PMREMGenerator | null = null;
  private captured = false;
  private readonly programProxies = new T.Group();
  private readonly programMaterials = new Map<T.Material, T.Material>();

  releasePrograms() {
    for (const material of this.programMaterials.values()) material.dispose();
    this.programMaterials.clear();
    this.programProxies.clear();
  }

  constructor(private readonly renderer: T.WebGLRenderer, private readonly scene: T.Scene) {}
  /** A static room retains its filtered environment, never the temporary cube. */
  select(world:T.Group) {
    this.world = world;
    this.target = this.rooms.get(world) ?? null;
    this.scene.environment = this.target?.texture ?? null;
    this.captured = !!this.target;
  }

  /** Drop the old room texture; reset the retained filter on graphics context loss. */
  invalidate(resetGenerator = false) {
    if (this.target) {
      if (this.scene.environment === this.target.texture) this.scene.environment = null;
      if (this.world) this.rooms.delete(this.world);
      this.target.dispose(); this.target = null;
    }
    this.captured = false;
    if (resetGenerator) {
      for (const target of this.rooms.values()) target.dispose();
      this.rooms.clear();
      this.releasePrograms();
      this.generator?.dispose();
      this.generator = null;
    }
  }
  /** Returns false after the first successful capture. Exclude actors/VFX/atmosphere roots. */
  capture(x: number, y: number, z: number, excluded: readonly T.Object3D[] = [], warmup?: T.Group): boolean {
    if (this.captured) return false;
    const cube = new T.WebGLCubeRenderTarget(128, { type: T.HalfFloatType, generateMipmaps: false });
    const camera = new T.CubeCamera(.1, 100, cube);
    // Retain the filter's shader programs and scratch buffers across room loads.
    const pmrem = this.generator ??= new T.PMREMGenerator(this.renderer);
    const environment = this.scene.environment;
    // A room capture precedes the first shadow draw. Sampling an unallocated
    // comparison shadow texture is invalid on WebGL2; the blurred reflection
    // needs room radiance, and does not need six extra shadow renders.
    const shadowEnabled = this.renderer.shadowMap?.enabled;
    const visibility = excluded.map(object => object.visible);
    const boostedLights: Array<[T.PointLight, number]> = [];
    let dome: T.Mesh<T.SphereGeometry, T.ShaderMaterial> | null = null;
    try {
      this.scene.environment = null;
      if (this.renderer.shadowMap) this.renderer.shadowMap.enabled = false;
      for (const object of excluded) object.visible = false;
      if (warmup) this.retainPrograms(warmup, cube, camera.children[0] as T.Camera);
      // Temporarily add a lightweight HDR reflection radiance backdrop dome
      // and boost visible room practicals so metallic/wet decks receive crisp
      // directional contrast without leaving persistent scene state.
      const domeGeometry = new T.SphereGeometry(48, 16, 12);
      const domeMaterial = new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        fog: false,
        toneMapped: false,
        vertexShader: /* glsl */`
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */`
          varying vec3 vDir;
          void main() {
            vec3 d = normalize(vDir);
            float up = clamp(d.y, -1.0, 1.0);
            // Warm subtle deck bounce below horizon, cool industrial slate above.
            vec3 floorGrad = mix(vec3(0.065, 0.056, 0.048), vec3(0.015, 0.018, 0.022), smoothstep(0.0, -0.85, up));
            vec3 hullBase = mix(vec3(0.032, 0.046, 0.064), vec3(0.16, 0.24, 0.34), smoothstep(0.22, 1.0, up));
            // Dark structural upper hull ribs for specular breakup.
            float rib = smoothstep(0.72, 0.96, abs(sin(d.z * 7.5))) * 0.48
                      + smoothstep(0.84, 0.98, abs(sin(d.x * 4.5))) * 0.28;
            hullBase *= 1.0 - rib * smoothstep(0.05, 0.4, up) * (1.0 - smoothstep(0.78, 0.98, up));
            // HDR overhead industrial light strips for sharp metallic highlights.
            float overhead = smoothstep(0.38, 0.62, up);
            float sideStrip = 1.0 - smoothstep(0.035, 0.11, abs(abs(d.x) - 0.38));
            float stripGap = smoothstep(-0.15, 0.25, cos(d.z * 9.0));
            float crossStrip = (1.0 - smoothstep(0.03, 0.09, abs(d.z))) * smoothstep(0.55, 0.8, up);
            vec3 radiance = mix(floorGrad, hullBase, smoothstep(-0.08, 0.12, up));
            radiance += vec3(1.5, 1.85, 2.2) * overhead * sideStrip * (0.45 + 0.55 * stripGap);
            radiance += vec3(1.25, 0.92, 0.62) * crossStrip * 0.7;
            gl_FragColor = vec4(radiance, 1.0);
          }
        `,
      });
      dome = new T.Mesh(domeGeometry, domeMaterial);
      dome.position.set(x, y, z);
      dome.renderOrder = -100;
      dome.frustumCulled = false;
      this.scene.add(dome);
      this.scene.traverseVisible(object => {
        if (object instanceof T.PointLight && object.intensity > 0) {
          boostedLights.push([object, object.intensity]);
          object.intensity *= 1.35;
        }
      });
      camera.position.set(x, y, z); camera.update(this.renderer, this.scene);
      this.target = pmrem.fromCubemap(cube.texture);
      if (this.world) this.rooms.set(this.world, this.target);
      this.scene.environment = this.target.texture;
      this.captured = true;
      return true;
    } finally {
      for (const [light, intensity] of boostedLights) light.intensity = intensity;
      if (dome) {
        dome.removeFromParent();
        dome.geometry.dispose();
        dome.material.dispose();
      }
      if (!this.captured) this.scene.environment = environment;
      if (this.renderer.shadowMap) this.renderer.shadowMap.enabled = shadowEnabled!;
      for (let i = 0; i < excluded.length; i++) excluded[i].visible = visibility[i];
      cube.dispose();
    }
  }
  private retainPrograms(warmup: T.Group, cube: T.WebGLCubeRenderTarget, camera: T.Camera) {
    // Borrow the warmup library's input layouts and samplers. Only the
    // cloned materials own program references for the capture pass.
    const cloneMaterial = (source: T.Material) => {
      let material = this.programMaterials.get(source);
      if (!material) {
        material = source.clone();
        material.onBeforeCompile = source.onBeforeCompile;
        const cacheKey = source.customProgramCacheKey();
        material.customProgramCacheKey = () => cacheKey;
        const defines = (source as T.ShaderMaterial).defines;
        if (defines) (material as T.ShaderMaterial).defines = { ...defines };
        this.programMaterials.set(source, material);
      }
      return material;
    };
    for (let i = this.programProxies.children.length; i < warmup.children.length; i++) {
      const source = warmup.children[i] as T.Mesh;
      const proxy = source.clone(false);
      proxy.material = Array.isArray(source.material) ? source.material.map(cloneMaterial) : cloneMaterial(source.material);
      this.programProxies.add(proxy);
    }

    const target = this.renderer.getRenderTarget();
    const face = this.renderer.getActiveCubeFace();
    const mip = this.renderer.getActiveMipmapLevel();
    try {
      this.renderer.setRenderTarget(cube);
      this.renderer.compile(this.programProxies, camera, this.scene);
    } finally {
      this.renderer.setRenderTarget(target, face, mip);
    }
  }
  get texture() { return this.target?.texture ?? null; }
  dispose() { this.invalidate(true); }
}
