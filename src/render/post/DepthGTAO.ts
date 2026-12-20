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
// Store the depth at each AO pixel in the two half-float channels that
// distortion will overwrite later. Half floats represent all integers up
// to 2048 exactly. Keeping the fraction separately avoids quantizing a
// distant deck to a single half-float depth.
const depthFragment = /* glsl */ `
  uniform highp sampler2D tDepth;
  varying vec2 vUv;
  void main() {
    float scaled = textureLod(tDepth, vUv, 0.).x * 2048.;
    gl_FragColor = vec4(floor(scaled), fract(scaled), 0., 1.);
  }
`;

const depthLookup = /* glsl */ `
  uniform highp sampler2D tAoDepth;
  ivec2 aoPixel(vec2 uv) {
    return clamp(ivec2(uv * resolution), ivec2(0), ivec2(resolution) - 1);
  }
  vec2 aoPixelCenter(vec2 uv) {
    return (floor(uv * resolution) + .5) / resolution;
  }
  float aoDepth(vec2 uv) {
    vec2 parts = texelFetch(tAoDepth, aoPixel(uv), 0).rg;
    return (parts.x + parts.y) / 2048.;
  }
`;

const horizonRings = 4;
const horizonFragment = reconstructView(GTAOShader.fragmentShader)
  .replace(normalFetch, geometryNormal)
  // Keep the center and closest pair of probes on each line at full
  // resolution for contact detail. Match each farther ray to the pixel
  // that supplied its depth, including on oblique surfaces.
  .replace('vec3 getSceneUvAndDepth(vec3 sampleViewPos) {', `${depthLookup}
    vec3 getSceneUvAndDepth(vec3 sampleViewPos, int ring) {`)
  .replace(/getSceneUvAndDepth\(viewPos ([+-]) sampleViewOffset\)/g,
    'getSceneUvAndDepth(viewPos $1 sampleViewOffset, j)')
  .replace('float sampleSceneDepth = getDepth(sampleUv);', `
    if (ring == 0) return vec3(sampleUv, getDepth(sampleUv));
    sampleUv = aoPixelCenter(sampleUv);
    float sampleSceneDepth = aoDepth(sampleUv);`)
  // Give the compiler a constant ring for each pair. It can fold the
  // radius power and choose the depth source without a per-tap branch.
  // Keep Three's original loop body, including the horizon update order.
  .replace(/for \(int j = 0; j < STEPS; \+\+j\) \{([\s\S]*?)\}\s*(?=vec2 sinHorizons)/,
    (_, pair: string) => Array.from({length: horizonRings}, (_, ring) =>
      `{ const int j = ${ring};${pair} }\n`).join(''))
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

// The filter still interpolates AO, but takes depth and normal from the
// same nearest pixel. The two can no longer straddle a silhouette.
const packedNormalLookup = /* glsl */ `
  return normalize(unpackRGBToNormal(texelFetch(tNormal, aoPixel(uv), 0).gba));`;
const packedDenoiseFragment = reconstructView(PoissonDenoiseShader.fragmentShader)
  .replace(normalFetch, packedNormalLookup)
  .replace('float getDepth(const vec2 uv) {', `${depthLookup}
    float getDepth(const vec2 uv) {`)
  .replace('float sampleDepth = getDepth(sampleUv);', `
    sampleUv = aoPixelCenter(sampleUv);
    float sampleDepth = aoDepth(sampleUv);`)
  .replace('float depth = getDepth(vUv.xy);', 'float depth = aoDepth(vUv);');

/** Three's horizon-integrated GTAO and bilateral Poisson denoise, using existing depth. */
export class DepthGTAO {
  readonly noise = generateMagicSquareNoise(5);
  readonly denoiseNoise = generateMagicSquareNoise(7);
  readonly depthMaterial: ShaderMaterial;
  readonly material: ShaderMaterial;
  readonly denoiseMaterial: ShaderMaterial;

  constructor(depth: DepthTexture, camera: Camera, packedAO: Texture, aoDepth: Texture, geometry?: Texture) {
    this.depthMaterial = new ShaderMaterial({
      name: 'Containment AO depth', vertexShader: screenVertex, fragmentShader: depthFragment,
      uniforms: { tDepth: { value: depth } },
      depthTest: false, depthWrite: false, toneMapped: false,
    });
    this.material = new ShaderMaterial({
      name: 'Containment depth GTAO', vertexShader: screenVertex,
      fragmentShader: horizonFragment,
      defines: {
        ...GTAOShader.defines, NORMAL_VECTOR_TYPE: geometry ? 1 : 0, SAMPLES: 3 * horizonRings,
        FRAGMENT_OUTPUT: 'vec4(ao, packNormalToRGB(viewNormal))',
      },
      uniforms: UniformsUtils.clone(GTAOShader.uniforms),
      depthTest: false, depthWrite: false, toneMapped: false,
    });
    const u = this.material.uniforms;
    u.tDepth.value = depth;
    u.tAoDepth = { value: aoDepth };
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
    denoise.tAoDepth = { value: aoDepth };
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
    this.depthMaterial.dispose();
    this.material.dispose();
    this.denoiseMaterial.dispose();
    this.noise.dispose();
    this.denoiseNoise.dispose();
  }
}
