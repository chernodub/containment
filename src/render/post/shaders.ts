import { ShaderChunk } from 'three';
import { finiteHdrGLSL } from '../FiniteHdr';
import { inkDeclarations, inkComposite } from './Ink';
/** One full-screen triangle is shared by all pipeline stages. */
export const screenVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const reconstruct = /* glsl */ `
uniform sampler2D tDepth;
uniform mat4 projectionInverse;
vec3 viewPosition(vec2 uv, float depth) {
  // Both game projections are axis aligned. Keep the off-center translation
  // and depth terms while skipping zero products in every ink tap.
  vec2 xy = vec2(projectionInverse[0].x, projectionInverse[1].y) * (uv * 2.0 - 1.0) + projectionInverse[3].xy;
  vec2 zw = projectionInverse[2].zw * (depth * 2.0 - 1.0) + projectionInverse[3].zw;
  return vec3(xy, zw.x) / zw.y;
}
float viewZ(float depth) {
  vec2 zw = projectionInverse[2].zw * (depth * 2.0 - 1.0) + projectionInverse[3].zw;
  return zw.x / zw.y;
}`;

/** Invalid AO must leave scene lighting intact rather than contaminate HDR color. */
export const finiteOcclusionGLSL = /* glsl */ `
float finiteOcclusion(float value) {
  if (value >= 0.0 && value <= 1.0) return value;
  return 1.0;
}`;

/** Depth-derived contact AO: no normals prepass or additional scene traversal. */
export const occlusionFragment = /* glsl */ `
varying vec2 vUv;
uniform vec2 invSize;
uniform mat4 projection;
${reconstruct}
void main() {
  float depth = texture2D(tDepth, vUv).x;
  if (depth >= 0.999999) { gl_FragColor = vec4(1.0); return; }
  vec3 p = viewPosition(vUv, depth);
  // A cross-product of derivatives also works for the orthographic camera.
  vec3 normal = normalize(cross(dFdx(p), dFdy(p)));
  if (normal.z < 0.0) normal = -normal;
  float viewScale = abs(projection[1][1]);
  float perspectiveDivisor = abs(projection[3][3]) < 0.5 ? max(-p.z, 0.01) : 1.0;
  float radiusUV = clamp(0.8 * viewScale / perspectiveDivisor, 2.0 * invSize.y, 0.075);
  float angle = fract(sin(dot(floor(vUv / invSize), vec2(12.9898, 78.233))) * 43758.5453) * 6.283185;
  float ao = 0.0;
  for (int i = 0; i < 12; i++) {
    float fi = float(i) + 0.5;
    float a = angle + fi * 2.399963;
    vec2 offset = vec2(cos(a) * invSize.x / invSize.y, sin(a)) * radiusUV * sqrt(fi / 12.0);
    vec2 qUV = clamp(vUv + offset, invSize, 1.0 - invSize);
    vec3 delta = viewPosition(qUV, texture2D(tDepth, qUV).x) - p;
    float distanceSquared = dot(delta, delta);
    float horizon = max(dot(normal, delta) - 0.035, 0.0) / sqrt(distanceSquared + 0.001);
    ao += horizon * (1.0 - smoothstep(0.08, 2.3, distanceSquared));
  }
  gl_FragColor = vec4(vec3(clamp(1.0 - ao * 0.16, 0.55, 1.0)), 1.0);
}`;

export const bloomExtractFragment = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tInput;
${finiteHdrGLSL}
vec3 emissive(vec3 sampleColor) {
  vec3 color = finiteHdr(sampleColor);
  float peak = max(color.r, max(color.g, color.b));
  float floorC = min(color.r, min(color.g, color.b));
  // Bright warm-grey floor sits <= 0.88 linear; threshold 1.24 keeps white mill slabs & decks clean while lamps, sunset rings & cores glow softly.
  const float threshold = 1.24;
  const float knee = 0.36;
  float soft = clamp(peak - threshold + knee, 0.0, 2.0 * knee);
  soft = (soft * soft) / (4.0 * knee + 0.0001);
  float contrib = max(peak - threshold, soft) / max(peak, 0.0001);
  // Subtle chroma bias so vivid accents glow gently without harsh flashes.
  float chroma = (peak - floorC) / max(peak, 0.0001);
  float chromaGain = 1.0 + 0.22 * smoothstep(0.14, 0.52, chroma);
  // Clamp extreme sub-pixel fireflies at 3.8 linear to prevent blinking halos.
  float clampedPeak = min(peak, 3.8) / max(peak, 0.0001);
  return color * clampedPeak * contrib * chromaGain;
}
float karisWeight(vec3 c) {
  return 1.0 / (1.0 + dot(c, vec3(0.2126, 0.7152, 0.0722)));
}
void main() {
  // B6 fix: 13-tap Karis-weighted tent/box footprint covering the quarter-res 4x4 block cleanly
  // so narrow moving sparks and thin ribbons never shimmer or strobe across texel boundaries.
  vec3 a = emissive(textureLodOffset(tInput, vUv, 0., ivec2(-2, -2)).rgb);
  vec3 b = emissive(textureLodOffset(tInput, vUv, 0., ivec2( 0, -2)).rgb);
  vec3 c = emissive(textureLodOffset(tInput, vUv, 0., ivec2( 2, -2)).rgb);
  vec3 d = emissive(textureLodOffset(tInput, vUv, 0., ivec2(-2,  0)).rgb);
  vec3 e = emissive(textureLodOffset(tInput, vUv, 0., ivec2( 0,  0)).rgb);
  vec3 f = emissive(textureLodOffset(tInput, vUv, 0., ivec2( 2,  0)).rgb);
  vec3 g = emissive(textureLodOffset(tInput, vUv, 0., ivec2(-2,  2)).rgb);
  vec3 h = emissive(textureLodOffset(tInput, vUv, 0., ivec2( 0,  2)).rgb);
  vec3 i = emissive(textureLodOffset(tInput, vUv, 0., ivec2( 2,  2)).rgb);
  vec3 j = emissive(textureLodOffset(tInput, vUv, 0., ivec2(-1, -1)).rgb);
  vec3 k = emissive(textureLodOffset(tInput, vUv, 0., ivec2( 1, -1)).rgb);
  vec3 l = emissive(textureLodOffset(tInput, vUv, 0., ivec2(-1,  1)).rgb);
  vec3 m = emissive(textureLodOffset(tInput, vUv, 0., ivec2( 1,  1)).rgb);

  vec3 g0 = (j + k + l + m) * 0.25;
  vec3 g1 = (a + b + d + e) * 0.25;
  vec3 g2 = (b + c + e + f) * 0.25;
  vec3 g3 = (d + e + g + h) * 0.25;
  vec3 g4 = (e + f + h + i) * 0.25;

  float w0 = karisWeight(g0) * 0.50;
  float w1 = karisWeight(g1) * 0.125;
  float w2 = karisWeight(g2) * 0.125;
  float w3 = karisWeight(g3) * 0.125;
  float w4 = karisWeight(g4) * 0.125;
  vec3 light = (g0 * w0 + g1 * w1 + g2 * w2 + g3 * w3 + g4 * w4) / max(w0 + w1 + w2 + w3 + w4, 1e-4);
  gl_FragColor = vec4(light, 1.0);
}`;

/** 5-tap Dual-Kawase downsample for the 4-level HDR bloom pyramid. */
export const bloomDownsampleFragment = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tInput;
uniform vec2 texelSize;
${finiteHdrGLSL}
void main() {
  vec2 s = texelSize;
  vec3 e  = textureLod(tInput, clamp(vUv, 0.0, 1.0), 0.0).rgb;
  vec3 tl = textureLod(tInput, clamp(vUv + s * vec2(-1.0,  1.0), 0.0, 1.0), 0.0).rgb;
  vec3 tr = textureLod(tInput, clamp(vUv + s * vec2( 1.0,  1.0), 0.0, 1.0), 0.0).rgb;
  vec3 bl = textureLod(tInput, clamp(vUv + s * vec2(-1.0, -1.0), 0.0, 1.0), 0.0).rgb;
  vec3 br = textureLod(tInput, clamp(vUv + s * vec2( 1.0, -1.0), 0.0, 1.0), 0.0).rgb;
  vec3 outColor = e * 0.5 + (tl + tr + bl + br) * 0.125;
  gl_FragColor = vec4(finiteHdr(max(outColor, vec3(0.0))), 1.0);
}`;

/** 5-tap tent filter upsample combining lower and higher pyramid levels without additive blending. */
export const bloomUpsampleFragment = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tLow;
uniform sampler2D tHigh;
uniform vec2 texelSize;
uniform float weight;
${finiteHdrGLSL}
void main() {
  vec2 s = texelSize * 1.45;
  vec3 center = textureLod(tLow, clamp(vUv, 0.0, 1.0), 0.0).rgb;
  vec3 tl = textureLod(tLow, clamp(vUv + s * vec2(-1.0,  1.0), 0.0, 1.0), 0.0).rgb;
  vec3 tr = textureLod(tLow, clamp(vUv + s * vec2( 1.0,  1.0), 0.0, 1.0), 0.0).rgb;
  vec3 bl = textureLod(tLow, clamp(vUv + s * vec2(-1.0, -1.0), 0.0, 1.0), 0.0).rgb;
  vec3 br = textureLod(tLow, clamp(vUv + s * vec2( 1.0, -1.0), 0.0, 1.0), 0.0).rgb;
  vec3 low = (center * 2.0 + tl + tr + bl + br) / 6.0;
  vec3 high = textureLod(tHigh, clamp(vUv, 0.0, 1.0), 0.0).rgb;
  gl_FragColor = vec4(finiteHdr(max((high + low * weight) / (1.0 + weight), vec3(0.0))), 1.0);
}`;

// Fold the two fixed input transforms at shader compile time. Evaluate
// the same AgX curve with Horner's rule instead of materializing x² and x⁴.
const gradeMapping = ShaderChunk.tonemapping_pars_fragment
  .replace(/color = LINEAR_SRGB_TO_LINEAR_REC2020 \* color;\s*color = AgXInsetMatrix \* color;/,
    'color = (AgXInsetMatrix * LINEAR_SRGB_TO_LINEAR_REC2020) * color;')
  .replace(/vec3 agxDefaultContrastApprox\( vec3 x \) \{[^}]+\}/, `
    vec3 agxDefaultContrastApprox(vec3 x) {
      return (((((15.5 * x - 40.14) * x + 31.96) * x - 6.868) * x + 0.4298) * x + 0.1191) * x - 0.00232;
    }`);

// The volume and the live grade share these functions. Flame and ability
// effects operate between them and need the original scene inputs.
const grade = /* glsl */ `
${gradeMapping}
uniform float saturation;
uniform float contrast;
uniform vec3 shadowTint;
uniform vec3 highlightTint;
vec3 preserveVfxChroma(vec3 hdr, vec3 mapped, bool environment) {
  if (!environment) return mapped;
  float peak = max(hdr.r, max(hdr.g, hdr.b));
  float floorC = min(hdr.r, min(hdr.g, hdr.b));
  // Grounded deck/walls stay <= 0.85 linear; HDR emitters (>= 0.82) preserve vivid jewel chroma.
  float hdrGate = smoothstep(0.76, 1.85, peak);
  // Let extreme white-hot plasma/lightning cores (> 5.5) still roll cleanly toward white.
  float coreRoll = 1.0 - 0.65 * smoothstep(4.5, 12.0, peak);
  float hdrChroma = (peak - floorC) / max(peak, 0.0001);
  // Neutral whites / greys (hdrChroma < 0.14) stay strictly neutral white.
  float chromaGate = smoothstep(0.14, 0.44, hdrChroma);
  float weight = hdrGate * coreRoll * chromaGate;
  if (weight <= 0.0001) return mapped;

  // Recover pre-AgX hue purity without shifting hue (all 5 Divisions + preserves hostile hues).
  float mappedLuma = dot(mapped, vec3(0.2126, 0.7152, 0.0722));
  vec3 pureHue = pow(max(hdr / max(peak, 0.0001), vec3(0.0)), vec3(1.12));
  vec3 target = pureHue * mix(mappedLuma, max(mapped.r, max(mapped.g, mapped.b)), 0.78);
  vec3 vivid = mix(mapped, max(target, vec3(0.0)), weight * 0.55);
  return min(vivid, vec3(1.0));
}
vec3 saturateGrade(vec3 color, out float luminance) {
  luminance = dot(color, vec3(0.2126, 0.7152, 0.0722));
  return mix(vec3(luminance), color, saturation);
}
vec3 finishGrade(vec3 color, float luminance, bool environment) {
  color = pow(max(color, vec3(0.0)), vec3(contrast));
  // Anchor environment crevices gently without crushing ACES Filmic shadows or flattening actors.
  if (environment) {
    float envLuma = dot(color, vec3(0.2126, 0.7152, 0.0722));
    color *= mix(0.91, 1.0, smoothstep(0.010, 0.14, envLuma));
  }
  color += (shadowTint - 0.5) * (1.0 - smoothstep(0.0, 0.35, luminance)) * 0.026;
  color += (highlightTint - 0.5) * smoothstep(0.45, 1.0, luminance) * 0.018;
  return color;
}`;

// Two cubes share a texture, one with the environment toe and one without.
// Store square roots for smoother interpolation near black. The bias keeps
// negative shadow tints intact until the final display clamp.
export const GRADE_SIZE = 64;
const volumeSpace = /* glsl */ `
const float gradeSize = ${GRADE_SIZE}.0;
const float gradeStops = 16.;
const float gradeFloor = 1. / 128.;
const float gradeBias = .01;`;

export const gradeSliceFragment = /* glsl */ `
${grade}
${volumeSpace}
uniform float layer;
void main() {
  vec3 grid = vec3(floor(gl_FragCoord.xy), mod(layer, gradeSize)) / (gradeSize - 1.);
  vec3 hdrColor = gradeFloor * (exp2(grid * gradeStops) - 1.);
  float luminance;
  vec3 mapped = preserveVfxChroma(hdrColor, ACESFilmicToneMapping(hdrColor), layer < gradeSize);
  vec3 color = saturateGrade(mapped, luminance);
  color = finishGrade(color, luminance, layer < gradeSize);
  gl_FragColor = vec4(sqrt(max(color + gradeBias, 0.)), 1.);
}`;

export const compositeFragment = /* glsl */ `
${grade}
#ifdef COMBAT_GRADE
${volumeSpace}
uniform highp sampler3D tGrade;
vec3 lookupGrade(vec3 color, float actorClass) {
  // Log spacing covers zero through 512 HDR. Sample at texel centers
  // so even the endpoints never blend across the two blue ranges.
  vec3 grid = min(log2(1. + color / gradeFloor) / gradeStops, 1.);
  vec3 xyz = grid * (gradeSize - 1.) + .5;
  xyz.z += step(2.5, actorClass) * gradeSize;
  vec3 value = textureLod(tGrade, xyz / vec3(gradeSize, gradeSize, 2. * gradeSize), 0.).rgb;
  return value * value - gradeBias;
}
#endif
varying vec2 vUv;
uniform sampler2D tScene;
uniform sampler2D tAO;
uniform sampler2D tBloom;
uniform sampler2D tDistortion;
uniform mat4 cameraWorld;
uniform mat4 projection;
uniform vec3 keyLightViewDir;
uniform vec2 invSize;
uniform float time;
uniform float aoEnabled;
uniform float bloomEnabled;
uniform float distortionEnabled;
uniform float lensEnabled;
uniform float focusDistance;
uniform float menuPresentation;
uniform float atmosphereEnabled;
uniform float useAgX;
uniform vec3 abilityPresentation;
uniform vec3 flameGrade;
uniform vec4 uImpactPulse;
uniform vec2 uImpactKickDir;
uniform vec3 lift;
uniform vec3 gain;
uniform vec3 fogColor;
uniform vec3 pitFogColor;
uniform float fogDensity;
uniform float fogHeight;
${reconstruct}
${finiteOcclusionGLSL}
${finiteHdrGLSL}
${inkDeclarations}
vec3 applyGrade(vec3 color, float actorClass, vec3 sharpColor, vec2 uv, float centerDepth) {
  #ifdef COMBAT_GRADE
  return lookupGrade(color, actorClass);
  #else
  vec3 hdrColor = color;
  color = useAgX > 0.5 ? AgXToneMapping(hdrColor) : ACESFilmicToneMapping(hdrColor);
  color = preserveVfxChroma(hdrColor, color, actorClass < 2.5);
  float luminance;
  color = saturateGrade(color, luminance);
  // Preserve hot hostile red/orange hues while cooling the time-dilated world.
  vec3 abilityGain = vec3(1.0+abilityPresentation.y*.065,1.0,1.0-abilityPresentation.y*.045);
  if (abilityPresentation.z != 0.0) {
    float hostileHue = smoothstep(.08,.23,color.r-max(color.g,color.b));
    float coolState = abilityPresentation.z * (1.0-hostileHue);
    color = mix(color,vec3(luminance)*vec3(.88,.97,1.08),coolState*.32);
    color *= abilityGain;
    float abilityEdge = smoothstep(.28,.74,length((vUv-.5)*vec2(1.,.85)));
    color += vec3(.035,.008,.07)*coolState*abilityEdge;
  } else {
    color *= abilityGain;
  }
  return finishGrade(color, luminance, actorClass < 2.5);
  #endif
}
float noise(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}
// Jimenez et al. (2016) colored multi-bounce GTAO approximation.
vec3 gtaoMultiBounce(float visibility, vec3 albedo) {
  vec3 a =  2.0404 * albedo - 0.3324;
  vec3 b = -4.7951 * albedo + 0.6417;
  vec3 c =  2.7552 * albedo + 0.6903;
  float x = clamp(visibility, 0.0, 1.0);
  return max(vec3(x), ((x * a + b) * x + c) * x);
}
void main() {
  vec2 uv = vUv;
  // B2 fix: quantize UV kick to integer pixels so Ink.ts never flips line width frame-to-frame.
  if (uImpactPulse.x > 0.00001) {
    vec2 kickPx = floor(uImpactKickDir * uImpactPulse.x / invSize + 0.5);
    uv += kickPx * invSize;
  }
  if (distortionEnabled > 0.5) uv += texture2D(tDistortion, vUv).rg;
  uv = clamp(uv, invSize, 1.0 - invSize);
  // Start the independent ink lookup alongside the HDR and depth reads.
  vec4 actorGeometry = texture2D(tGeometry, uv);
  actorGeometry.zw *= 255.0;
  uint packedClass=uint(actorGeometry.w+.5);
  float actorClass=float(packedClass&7u);
  vec3 color = finiteHdr(texture2D(tScene, uv).rgb);
  vec3 sharpColor=color;
  float centerDepth=texture2D(tDepth,uv).x;
  if (lensEnabled > 0.5) {
    // Keep gameplay razor-sharp edge-to-edge: depth-of-field blur and chromatic
    // fringe apply only to the title menu camera presentation, never live combat.
    if (menuPresentation > 0.5) {
      float focalDepth=-viewPosition(uv,centerDepth).z;
      float coc=smoothstep(2.5,7.0,abs(focalDepth-focusDistance));
      if(coc>.001){
        vec2 radius=invSize*coc*3.5;
        vec3 soft=color*2.0;float weight=2.0;
        for(int i=0;i<6;i++){
          float angle=float(i)*1.04719755;vec2 q=clamp(uv+vec2(cos(angle),sin(angle))*radius,invSize,1.0-invSize);
          float sampleDepth=-viewPosition(q,texture2D(tDepth,q).x).z;
          float w=1.0-smoothstep(.2,1.2,abs(sampleDepth-focalDepth));
          soft+=finiteHdr(texture2D(tScene,q).rgb)*w;weight+=w;
        }
        color=mix(color,soft/weight,coc*.65);
      }
      vec2 fringe = (uv - 0.5) * pow(length(uv - 0.5), 3.0) * 0.0015;
      color.r += finiteHdrChannel(texture2D(tScene, uv + fringe).r)-sharpColor.r;
      color.b += finiteHdrChannel(texture2D(tScene, uv - fringe).b)-sharpColor.b;
    }
    // The HDR target has a single level. Offset the filtered lookup by
    // exactly one texel while preserving the distorted UV's fractional part.
    vec3 average = (finiteHdr(textureLodOffset(tScene, uv, 0., ivec2( 1, 0)).rgb)
      + finiteHdr(textureLodOffset(tScene, uv, 0., ivec2(-1, 0)).rgb)
      + finiteHdr(textureLodOffset(tScene, uv, 0., ivec2( 0, 1)).rgb)
      + finiteHdr(textureLodOffset(tScene, uv, 0., ivec2( 0,-1)).rgb)) * 0.25;
    color = max(color + clamp(color - average, -0.12, 0.12) * 0.09, 0.0);
  }
  vec3 viewPos = vec3(0.0);
  vec3 worldPos = vec3(0.0);
  if (centerDepth < 0.999999 && (aoEnabled > 0.5 || atmosphereEnabled > 0.5)) {
    viewPos = viewPosition(uv, centerDepth);
    worldPos = (cameraWorld * vec4(viewPos, 1.0)).xyz;
  }
  if (aoEnabled > 0.5) {
    float ao = finiteOcclusion(texture2D(tAO, uv).r);
    float cPeak = max(color.r, max(color.g, color.b));
    vec3 approxAlbedo = clamp(color / max(cPeak, 0.18), 0.06, 0.92);
    vec3 mbAo = gtaoMultiBounce(ao, approxAlbedo);
    color *= mix(vec3(1.0), mbAo, 0.94);
    if (centerDepth < 0.999999 && max(color.r, max(color.g, color.b)) <= 1.25) {
      vec3 endView = viewPos + keyLightViewDir * 0.95;
      vec4 endClip = projection * vec4(endView, 1.0);
      if (abs(endClip.w) > 1e-5) {
        vec2 endUv = endClip.xy / endClip.w * 0.5 + 0.5;
        float contactShadow = 0.0;
        vec2 sampleUv;
        float rayZ, sceneDepth, dz, hit, edgeFade;

        sampleUv = mix(uv, endUv, 0.24);
        if (sampleUv.x > 0.002 && sampleUv.x < 0.998 && sampleUv.y > 0.002 && sampleUv.y < 0.998) {
          sceneDepth = textureLod(tDepth, sampleUv, 0.0).x;
          if (sceneDepth < 0.999999) {
            rayZ = mix(viewPos.z, endView.z, 0.24);
            // Camera looks down -Z, so closer occluders have larger (less negative) Z.
            dz = viewZ(sceneDepth) - rayZ;
            hit = smoothstep(0.025, 0.08, dz) * (1.0 - smoothstep(0.45, 1.15, dz));
            edgeFade = smoothstep(0.002, 0.04, min(min(sampleUv.x, 1.0 - sampleUv.x), min(sampleUv.y, 1.0 - sampleUv.y)));
            contactShadow = max(contactShadow, hit * edgeFade);
          }
        }

        sampleUv = mix(uv, endUv, 0.56);
        if (sampleUv.x > 0.002 && sampleUv.x < 0.998 && sampleUv.y > 0.002 && sampleUv.y < 0.998) {
          sceneDepth = textureLod(tDepth, sampleUv, 0.0).x;
          if (sceneDepth < 0.999999) {
            rayZ = mix(viewPos.z, endView.z, 0.56);
            dz = viewZ(sceneDepth) - rayZ;
            hit = smoothstep(0.025, 0.08, dz) * (1.0 - smoothstep(0.45, 1.15, dz));
            edgeFade = smoothstep(0.002, 0.04, min(min(sampleUv.x, 1.0 - sampleUv.x), min(sampleUv.y, 1.0 - sampleUv.y)));
            contactShadow = max(contactShadow, hit * edgeFade);
          }
        }

        sampleUv = mix(uv, endUv, 0.88);
        if (sampleUv.x > 0.002 && sampleUv.x < 0.998 && sampleUv.y > 0.002 && sampleUv.y < 0.998) {
          sceneDepth = textureLod(tDepth, sampleUv, 0.0).x;
          if (sceneDepth < 0.999999) {
            rayZ = mix(viewPos.z, endView.z, 0.88);
            dz = viewZ(sceneDepth) - rayZ;
            hit = smoothstep(0.025, 0.08, dz) * (1.0 - smoothstep(0.45, 1.15, dz));
            edgeFade = smoothstep(0.002, 0.04, min(min(sampleUv.x, 1.0 - sampleUv.x), min(sampleUv.y, 1.0 - sampleUv.y)));
            contactShadow = max(contactShadow, hit * edgeFade);
          }
        }

        color *= mix(1.0, 0.58, contactShadow * 0.90);
      }
    }
  }
  vec3 bloomSample = vec3(0.0);
  if (bloomEnabled > 0.5) {
    bloomSample = finiteHdr(texture2D(tBloom, uv).rgb);
    color += bloomSample * (0.24 + uImpactPulse.w * 0.06);
  }
  float pitDepth = 0.0;
  if (atmosphereEnabled > 0.5) {
    if (centerDepth < 0.999999) {
      // Orthographic cameras sit far away: use camera-relative depth variation,
      // not absolute distance from the eye, which would blanket the whole room.
      float altitude = exp(-max(worldPos.y, 0.0) / max(fogHeight, 0.1));
      float path = min(length(viewPos.xy) + max(fogHeight - worldPos.y, 0.0) * 2.0, 24.0);
      float haze = min(0.062, 1.0 - exp(-fogDensity * path * altitude * 0.62));
      pitDepth = smoothstep(0.08, 3.2, -worldPos.y);
      float pitHaze = pitDepth * 0.46;
      float baseHaze = max(haze, pitHaze);
      float perimeter = smoothstep(10.5, 25.5, length(viewPos.xy)) * 0.14;
      haze = clamp(baseHaze + perimeter * (1.0 - baseHaze), 0.0, 0.54);
      color = mix(color, mix(fogColor * 0.36, pitFogColor, pitDepth), haze);
      if (bloomEnabled > 0.5) {
        // Subtle analytical practical-light volumetric air scatter around bright fixtures/cores.
        float airScatter = (0.032 + 0.028 * pitDepth) * (1.0 - smoothstep(1.1, 2.8, max(color.r, max(color.g, color.b))));
        color += bloomSample * airScatter;
      }
    }
  }
${inkComposite}
  color = max((color + lift) * gain, 0.0);
  // B4 fix: calm bounded exposure pulse (zero whiteout).
  color *= 1.0 + abilityPresentation.x * 0.25;
  // B1 fix: bounded pre-tonemap chromatic shift (never mix HDR tScene into post-tonemap LDR!).
  if (uImpactPulse.z > 0.00001) {
    vec2 caDir = uv - 0.5;
    float caRadial = length(caDir);
    vec2 caOffset = caDir * (uImpactPulse.z * smoothstep(0.10, 0.75, caRadial) / max(caRadial, 0.0001));
    color.r += clamp((finiteHdrChannel(texture2D(tScene, clamp(uv + caOffset, invSize, 1.0 - invSize)).r) - sharpColor.r) * 0.25, -0.03, 0.03);
    color.b += clamp((finiteHdrChannel(texture2D(tScene, clamp(uv - caOffset, invSize, 1.0 - invSize)).b) - sharpColor.b) * 0.25, -0.03, 0.03);
  }
  // Title exposure is localized to the cast; the left 45% remains calm.
  if (menuPresentation > 0.0) {
    color*=1.0-menuPresentation*(1.0-smoothstep(.30,.59,vUv.x))*.78;
    color*=1.0+menuPresentation*smoothstep(.45,.60,vUv.x)*.65;
  }
  color = applyGrade(color, actorClass, sharpColor, uv, centerDepth);
  if (lensEnabled > 0.5) {
    float vignette = smoothstep(0.26, 0.80, length((vUv - 0.5) * vec2(1.0, 0.85)));
    color *= 1.0 - vignette * mix(0.07, 0.11, menuPresentation);
  }
  if (uImpactPulse.y > 0.00001) {
    float impactVignette = smoothstep(0.22, 0.82, length((vUv - 0.5) * vec2(1.0, 0.88)));
    color *= 1.0 - impactVignette * uImpactPulse.y * 0.10;
  }
  // Roll graded creature highlights into a shoulder without crushing shadows.
  if(actorClass>=4.0 && actorClass<=6.0){
    float region=float(packedClass>>3u);
    float value=dot(color,vec3(.2126,.7152,.0722));
    float enemyPeak=max(sharpColor.r,max(sharpColor.g,sharpColor.b));
    // Exempt active emissive/hit-flash pixels (>0.26..0.42 linear) from the resting
    // chroma strip and 0.202 ceiling so hit-flashes punch cleanly into AgX + bloom.
    float flashExempt=smoothstep(.26,.42,enemyPeak);
    // Grade the final shadow as well as the paint. Room lift can push a
    // channel below zero on a nearly black shell, yielding saturated blue ink.
    bool broodZone=region==31.;
    if(broodZone && enemyPeak<.55 && flashExempt<0.9999){
      vec3 broodGraded=mix(vec3(max(.010,value)),max(vec3(.006),color),.20);
      color=mix(broodGraded,color,flashExempt);
    }
    // HEAVY47: Brute, elite and Warden bodies keep their skeletal regions (0–8). On their
    // near-black planes the room lift and shadow tint become saturated blue or red, and the
    // rust and slate paints gain chroma through the filmic curve. Resting heavy paint keeps
    // its hue under the marine visor's chroma; statuses and lit telegraphs paint brighter
    // than any resting band and keep their colour.
    if(region<8.5 && flashExempt<0.9999){
      float resting=1.-flashExempt;
      // Measured on the encoded sRGB value: near black its curve is linear, not a power.
      vec3 linearPart=max(color,vec3(0.));
      vec3 shown=mix(1.055*pow(linearPart,vec3(1./2.4))-.055,linearPart*12.92,step(linearPart,vec3(.0031308)));
      float top=max(shown.r,max(shown.g,shown.b)),chroma=(top-min(shown.r,min(shown.g,shown.b)))/max(top,.0001);
      // Near black one 8-bit step is a large share of the value, so the allowed chroma falls
      // with value; a floor of 14/255 keeps quantisation and dither off the ink.
      // The Warden (boss class) keeps a little more rust than the slate Brutes. The visor's
      // lowest measured peak is .32; 8-bit steps and review reduction add up to ~.05.
      float allowed=mix(.06,actorClass>5.5?.25:.22,smoothstep(.06,.24,top));
      shown=max(mix(vec3(top),shown,min(1.,allowed/max(chroma,.0001))),vec3(.055));
      color=mix(color,mix(pow((shown+.055)/1.055,vec3(2.4)),shown/12.92,step(shown,vec3(.04045))),resting);
    }
    bool ornament=(region>=17.0 && region<=24.0) || region==28.0 || region==9.0 || region==10.0 || region==12.0 || region==15.0 || region==30.0;
    bool danger=color.r>color.g*2.6 && color.r>color.b*2.0;
    if(!ornament && !danger && value>.145 && flashExempt<0.9999){
      // Region 29 is the Brute bone mark. Preserve warm ivory through the final grade.
      float bounded=region==29.0?min(value,.29):.145+.057*(1.-exp(-(value-.145)/.057));
      color*=mix(bounded/value,1.0,flashExempt);
    }
  }
  // Committed attack ownership stays legible over the graded body and elemental FX.
  color=mix(color,vec3(.52,.59,.65),combatSilhouette*.88);
  gl_FragColor = vec4(max(color, 0.0), 1.0);
  #include <colorspace_fragment>
  if (lensEnabled > 0.5) {
    // Pre-FXAA grain is screen-spatial only. Never seed it with time or frame index.
    float grain = noise(gl_FragCoord.xy);
    gl_FragColor.rgb += (grain - 0.5) * 0.003;
  }
}`;
