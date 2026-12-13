import { Camera, DepthTexture, Matrix4, ShaderMaterial, Texture, UniformsUtils } from 'three';
import { generateMagicSquareNoise, GTAOShader } from 'three/addons/shaders/GTAOShader.js';
import {
  generatePdSamplePointInitializer, PoissonDenoiseShader,
} from 'three/addons/shaders/PoissonDenoiseShader.js';
import { screenVertex } from './shaders';

type ProjectionCamera = Camera & { near?: number; far?: number; isPerspectiveCamera?: boolean };

// Both game cameras use axis-aligned projections. The lateral offset of an
// off-center frustum lives in the last column of its inverse. Avoid a full
// matrix multiply for every horizon tap and every denoiser depth probe.
function reconstructView(source: string): string {
  return source.replace('vec4 viewSpacePosition = cameraProjectionMatrixInverse * clipSpacePosition;', `
    mat4 inv = cameraProjectionMatrixInverse;
    vec2 xy = vec2(inv[0].x, inv[1].y) * clipSpacePosition.xy + inv[3].xy;
    vec4 viewSpacePosition = vec4(xy, inv[2].zw * clipSpacePosition.z + inv[3].zw);`);
}

// The geometry attachment uses nearest-filtered RGBA8, so IDs are always
// whole bytes. The low three bits in alpha identify the geometry class.
const geometryNormal = /* glsl */ `
  vec4 geometry = textureLod(tNormal, uv, 0.);
  uvec2 ids = uvec2(geometry.ba * 255.0 + 0.5);
  if (ids.x == 0u || (ids.x == 1u && (ids.y & 7u) == 7u)) return computeNormalFromDepth(uv);
  vec2 e = geometry.rg * 2.0 - 1.0;
  vec3 n = vec3(e, 1.0 - abs(e.x) - abs(e.y));
  if (n.z < 0.0) n.xy = (1.0 - abs(n.yx)) * sign(n.xy);
  return normalize(n);`;
const normalFetch = 'return unpackRGBToNormal(textureLod(tNormal, uv, 0.).rgb);';
const horizonFragment = reconstructView(GTAOShader.fragmentShader)
  .replace(normalFetch, geometryNormal)
  // With 12 samples Three traces three bidirectional lines 60 degrees apart.
  // Start with the one nearest horizontal so adjacent pixels read nearby
  // depth texels despite the noise rotation. Sum in the original order.
  .replace('for (int i = 0; i < DIRECTIONS; ++i) {', `
    float slices[DIRECTIONS];
    int first = abs(tangent.y) <= abs(tangent.x) * 0.577350269
      ? 0 : (tangent.x * tangent.y > 0.0 ? 2 : 1);
    for (int stepIndex = 0; stepIndex < DIRECTIONS; ++stepIndex) {
      int i = (first + stepIndex) % DIRECTIONS;`)
  .replace('ao += occlusion;', 'slices[i] = occlusion;')
  .replace('ao = clamp(ao /', `
    for (int i = 0; i < DIRECTIONS; ++i) ao += slices[i];
    ao = clamp(ao /`)
  .replace('vec4 sampleClipPos = cameraProjectionMatrix * vec4(sampleViewPos, 1.);', `
    mat4 proj = cameraProjectionMatrix;
    vec2 xy = vec2(proj[0].x, proj[1].y) * sampleViewPos.xy + proj[2].xy * sampleViewPos.z + proj[3].xy;
    vec4 sampleClipPos = vec4(xy, 0., proj[2].w * sampleViewPos.z + proj[3].w);`)
  // Both are constant throughout gameplay and preparation.
  .replace('float(STEPS), distanceExponent)', 'float(STEPS), 1.3)')
  .replace('ao = pow(ao, scale);', '');

// Sample one stored normal, never a bilinear blend across a silhouette. If the
// selected quarter-resolution pixel belongs to a different depth surface, retain
// the original full-resolution reconstruction for that edge sample.
const packedNormalLookup = /* glsl */ `
  ivec2 size = textureSize(tNormal, 0);
  ivec2 pixel = clamp(ivec2(uv * vec2(size)), ivec2(0), size - ivec2(1));
  vec3 normal = normalize(unpackRGBToNormal(texelFetch(tNormal, pixel, 0).gba));
  vec2 packedUv = (vec2(pixel) + 0.5) / vec2(size);
  vec3 packedPosition = getViewPosition(packedUv, getDepth(packedUv));
  float planeError = abs(dot(packedPosition - samplePosition, normal));
  if (planeError > 0.015) return computeNormalFromDepth(uv);
  return normal;`;
// The bilateral filter already reconstructs each sample's view position.
// Reuse it for the plane check instead of fetching full-size depth again.
const packedDenoiseFragment = reconstructView(PoissonDenoiseShader.fragmentShader)
  .replace(normalFetch, packedNormalLookup)
  .replace('getViewNormal(const vec2 uv)', 'getViewNormal(const vec2 uv, const vec3 samplePosition)')
  .replace('vec3 sampleNormal = getViewNormal(sampleUv);', '')
  .replace('float normalDiff =', 'vec3 sampleNormal = getViewNormal(sampleUv, viewPosSample);\nfloat normalDiff =')
  .replace('vec3 viewPos = getViewPosition(vUv, depth);', '')
  .replace('vec3 viewNormal = getViewNormal(vUv);', `
    vec3 viewPos = getViewPosition(vUv, depth);
    vec3 viewNormal = getViewNormal(vUv, viewPos);`);

/** Three's horizon-integrated GTAO and bilateral Poisson denoise, using existing depth. */
export class DepthGTAO {
  readonly noise = generateMagicSquareNoise(5);
  readonly denoiseNoise = generateMagicSquareNoise(7);
  readonly material: ShaderMaterial;
  readonly denoiseMaterial: ShaderMaterial;

  constructor(depth: DepthTexture, camera: Camera, packedAO: Texture, geometry?: Texture) {
    this.material = new ShaderMaterial({
      name: 'Containment depth GTAO', vertexShader: screenVertex,
      fragmentShader: horizonFragment,
      defines: {
        ...GTAOShader.defines, NORMAL_VECTOR_TYPE: geometry ? 1 : 0, SAMPLES: 12,
        FRAGMENT_OUTPUT: 'vec4(ao, packNormalToRGB(viewNormal))',
      },
      uniforms: UniformsUtils.clone(GTAOShader.uniforms),
      depthTest: false, depthWrite: false, toneMapped: false,
    });
    const u = this.material.uniforms;
    u.tDepth.value = depth;
    u.tNormal.value = geometry ?? null;
    u.tNoise.value = this.noise;
    // @types/three predates this runtime uniform in Three 0.185.
    u.cameraWorldMatrix ??= { value: new Matrix4() };
    u.radius.value = 0.7;
    u.thickness.value = 0.8;
    u.distanceFallOff.value = 1;
    this.denoiseMaterial = new ShaderMaterial({
      name: 'Containment GTAO Poisson denoise', vertexShader: screenVertex,
      fragmentShader: packedDenoiseFragment,
      defines: {
        ...PoissonDenoiseShader.defines, NORMAL_VECTOR_TYPE: 1,
        SAMPLES: 8, SAMPLE_VECTORS: generatePdSamplePointInitializer(8, 2, 1),
        SAMPLE_LUMINANCE: 'a.r', FRAGMENT_OUTPUT: 'vec4(vec3(denoised.r), 1.0)',
      },
      uniforms: UniformsUtils.clone(PoissonDenoiseShader.uniforms),
      depthTest: false, depthWrite: false, toneMapped: false,
    });
    const denoise = this.denoiseMaterial.uniforms;
    denoise.tDepth.value = depth;
    denoise.tDiffuse.value = packedAO;
    denoise.tNormal.value = packedAO;
    denoise.tNoise.value = this.denoiseNoise;
    denoise.radius.value = 4;
    denoise.lumaPhi.value = 0.4;
    denoise.depthPhi.value = 0.3;
    denoise.normalPhi.value = 8;
    this.setCamera(camera);
  }

  /** A projection change invalidates only the relevant shader define. */
  setCamera(camera: ProjectionCamera): void {
    const perspective = camera.isPerspectiveCamera ? 1 : 0;
    if (this.material.defines.PERSPECTIVE_CAMERA !== perspective) {
      this.material.defines.PERSPECTIVE_CAMERA = perspective;
      this.material.needsUpdate = true;
    }
    this.update(camera);
  }

  /** Refreshes projection and view uniforms after camera movement, without allocating. */
  update(camera: ProjectionCamera): void {
    const u = this.material.uniforms;
    u.cameraNear.value = camera.near ?? 0.1;
    u.cameraFar.value = camera.far ?? 1000;
    u.cameraProjectionMatrix.value.copy(camera.projectionMatrix);
    u.cameraProjectionMatrixInverse.value.copy(camera.projectionMatrixInverse);
    u.cameraWorldMatrix.value.copy(camera.matrixWorld);
    this.denoiseMaterial.uniforms.cameraProjectionMatrixInverse.value.copy(camera.projectionMatrixInverse);
  }

  setSize(width: number, height: number): void {
    this.material.uniforms.resolution.value.set(width, height);
    this.denoiseMaterial.uniforms.resolution.value.set(width, height);
  }

  dispose(): void {
    this.material.dispose();
    this.denoiseMaterial.dispose();
    this.noise.dispose();
    this.denoiseNoise.dispose();
  }
}
