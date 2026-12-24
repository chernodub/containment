import { Color, type ColorRepresentation, MeshStandardMaterial, ShaderChunk, Vector2, Vector4 } from 'three';
import { finiteHdrGLSL } from '../FiniteHdr';
import { pointLightRanges, pointRangeShader } from './PointLightRanges';

export type GraphicSurfaceTuning = Readonly<{
  rampStrength: number;
  /** Retained art-review metadata; actor sampling itself always uses the native mip. */
  actorMipBias: number;
  actorDetail: number;
  specularGain: number;
  actorNormalGain: number;
  floorNormalGain: number;
}>;

export type GraphicStrength = 'subtle' | 'medium' | 'bold';

export const GRAPHIC_SURFACE_STRENGTHS: Readonly<Record<GraphicStrength, GraphicSurfaceTuning>> = Object.freeze({
  subtle: Object.freeze({ rampStrength: .62, actorMipBias: 0, actorDetail: .55, specularGain: 1.0, actorNormalGain: .46, floorNormalGain: .96 }),
  medium: Object.freeze({ rampStrength: .82, actorMipBias: 0, actorDetail: .78, specularGain: .97, actorNormalGain: .44, floorNormalGain: .94 }),
  bold: Object.freeze({ rampStrength: 1, actorMipBias: 0, actorDetail: 1, specularGain: .94, actorNormalGain: .42, floorNormalGain: .92 }),
});
export const DEFAULT_GRAPHIC_SURFACE_TUNING = GRAPHIC_SURFACE_STRENGTHS.bold;

const installed = new WeakSet<MeshStandardMaterial>();
const actorBases = new WeakMap<MeshStandardMaterial, { value: Color }>();
const shadowPlanes = new WeakMap<MeshStandardMaterial, { value: number }>();
const enabled = { value: 1 };
const strength = { value: 1 };
// Shared references also work on MaterialWarmup's retained hook copies.
const response = { value: new Vector4(1, .94, 0, 1) };
const normalGain = { value: new Vector2(.42, .92) };

/** Select an art direction using uniforms; subtle reproduces the first review. */
export function setGraphicStrength(value: GraphicStrength): void {
  strength.value = value === 'bold' ? 1 : value === 'medium' ? .5 : 0;
  setGraphicSurfaceTuning(GRAPHIC_SURFACE_STRENGTHS[value]);
}

/** Assign the actor family's broad plate color without changing its program. */
export function setGraphicActorBase(material: MeshStandardMaterial, color: ColorRepresentation): void {
  let base = actorBases.get(material);
  if (!base) { base = { value: new Color(0x647b8b) }; actorBases.set(material, base); }
  base.value.set(color);
}

/** SHADER25b: a creature's shadow plane as a fraction of its lit plane (uniform, no program change). */
export function setGraphicShadowPlane(material: MeshStandardMaterial, value: number): void {
  let plane = shadowPlanes.get(material);
  if (!plane) { plane = { value: .30 }; shadowPlanes.set(material, plane); }
  plane.value = Math.max(0, Math.min(1, value));
}

/** Toggle the complete surface treatment without recompilation or material churn. */
export function setGraphicShadingEnabled(value: boolean): void { enabled.value = value ? 1 : 0; }

/** Art-direction knobs are uniforms, never new shader defines or program variants. */
export function setGraphicSurfaceTuning(partial: Partial<GraphicSurfaceTuning>): void {
  const bounded = (value: number | undefined, previous: number, max = 1) =>
    typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.min(max, value)) : previous;
  response.value.set(
    bounded(partial.rampStrength, response.value.x),
    bounded(partial.specularGain, response.value.y),
    bounded(partial.actorMipBias, response.value.z, 3),
    bounded(partial.actorDetail, response.value.w),
  );
  normalGain.value.set(
    bounded(partial.actorNormalGain, normalGain.value.x),
    bounded(partial.floorNormalGain, normalGain.value.y),
  );
}

const declarations = /* glsl */ `
uniform float graphicEnabled;
uniform vec4 graphicResponse;
uniform vec2 graphicNormalGain;
uniform float graphicStrength;
uniform vec3 graphicActorBase;
uniform float graphicShadowPlane;

// Four broad lit values. Soft transition zones and an analytic terminator
// preserve movement continuity instead of hard quantization or screen noise.
float graphicDiffuseRamp(float value) {
  // The default ramp has no contribution from the four-band curve.
  vec3 b = smoothstep(vec3(.285, .665, 0.), vec3(.315, .695, .07), vec3(value));
  float bold = (.16 + .35 * b.x + .49 * b.y) * b.z;
  if (graphicStrength >= 1.) return bold;
  vec4 s = smoothstep(vec4(.12, .42, .73, 0.), vec4(.27, .57, .89, .09), vec4(value));
  float subtle = (.12 + .27 * s.x + .31 * s.y + .30 * s.z) * s.w;
  return mix(subtle, bold, graphicStrength);
}
vec3 graphicDiffuseTint(float value) {
  // Both blends approach white. Combine their weights before applying the tint.
  float weight = graphicStrength * (1.0 - smoothstep(.23, .45, value));
  return vec3(1.0) + vec3(-.36, -.19, .12) * weight;
}
float graphicActorTone(float value) {
  return .38 + .48 * smoothstep(.18, .195, value) + .40 * smoothstep(.42, .44, value);
}
float graphicSoftValue(float value) {
  float scaled = value * 7.0;
  return (floor(scaled) + smoothstep(.18, .82, fract(scaled))) / 7.0;
}
vec3 graphicSafeNormalize(vec3 v, vec3 fallback) {
  float len2 = dot(v, v);
  return len2 > 1e-8 ? v * inversesqrt(len2) : fallback;
}
${finiteHdrGLSL}
`;
const safeNormalBegin = ShaderChunk.normal_fragment_begin
  .replace('normalize( cross( fdx, fdy ) )', 'graphicSafeNormalize( cross( fdx, fdy ), vec3( 0.0, 0.0, 1.0 ) )')
  .replace('normalize( vNormal )', 'graphicSafeNormalize( vNormal, vec3( 0.0, 0.0, 1.0 ) )');

// Fix the 2D PCF footprint in shadow space so moving the camera cannot
// rotate a receiver's samples. A center tap and three opposing pairs have
// zero offset on average. Match the disk's mean squared radius (R²/2)
// with six taps at R * sqrt(7/12). All seven use hardware bilinear PCF.
const stableShadowKernel = ShaderChunk.shadowmap_pars_fragment.replace(
  /float phi = interleavedGradientNoise\( gl_FragCoord\.xy \) \* PI2;\s*shadow = \(\s*texture\( shadowMap, vec3\( shadowCoord\.xy \+ vogelDiskSample[\s\S]*?\) \* 0\.2;/,
  /* glsl */ `
    float reach = radius * sqrt(7.0 / 12.0);
    vec2 a = vec2(reach, 0.);
    vec2 b = vec2(.5, .8660254) * reach;
    vec2 c = vec2(-b.x, b.y);
    shadow = (texture(shadowMap, shadowCoord.xyz)
      + texture(shadowMap, vec3(shadowCoord.xy + a, shadowCoord.z))
      + texture(shadowMap, vec3(shadowCoord.xy - a, shadowCoord.z))
      + texture(shadowMap, vec3(shadowCoord.xy + b, shadowCoord.z))
      + texture(shadowMap, vec3(shadowCoord.xy - b, shadowCoord.z))
      + texture(shadowMap, vec3(shadowCoord.xy + c, shadowCoord.z))
      + texture(shadowMap, vec3(shadowCoord.xy - c, shadowCoord.z))) / 7.;
  `,
);

// Both roughness samples in Three's PMREM atlas use the same cube face
// and local coordinates. Resolve them once, preserving the Y/Z/X tie order,
// the one-texel face border and Three's roughness interpolation below.
const roomReflections = ShaderChunk.cube_uv_reflection_fragment
  .replace(/float getFace\([\s\S]*?(?=#define cubeUV_r0)/, /* glsl */ `
  vec4 roomCubeAddress(vec3 v) {
    vec3 a = abs(v);
    bool y = a.y >= max(a.x, a.z);
    bool x = a.x > a.z;
    float major = y ? v.y : (x ? v.x : v.z);
    float side = major > 0.0 ? 1.0 : -1.0;
    vec2 st = y ? vec2(-v.x, -v.z * side) : vec2((x ? v.z : -v.x) * side, v.y);
    vec2 tile = vec2(y ? 1.0 : (x ? 0.0 : 2.0), major > 0.0 ? 0.0 : 1.0);
    return vec4(0.5 * (st / abs(major) + 1.0), tile);
  }
  vec3 roomCubeSample(sampler2D envMap, vec4 address, float level) {
    float size = exp2(max(level, cubeUV_minMipLevel));
    vec2 pixel = address.xy * (size - 2.0) + 1.0 + address.zw * size;
    pixel.x += max(cubeUV_minMipLevel - level, 0.0) * (3.0 * cubeUV_minTileSize);
    pixel.y += 4.0 * (exp2(CUBEUV_MAX_MIP) - size);
    return textureLod(envMap, pixel * vec2(CUBEUV_TEXEL_WIDTH, CUBEUV_TEXEL_HEIGHT), 0.0).rgb;
  }
  `)
  .replace('float mip = clamp( roughnessToMip( roughness ), cubeUV_m0, CUBEUV_MAX_MIP );', /* glsl */ `
    vec4 address = roomCubeAddress(sampleDir);
    // Inside this interval both levels fit adjacent 16px tiles. Select it
    // before evaluating the sharp logarithmic tail or clamping the mip.
    // Let the two reads run together. An integral level gives b zero weight.
    if (roughness > cubeUV_r6 && roughness < cubeUV_r0) {
      float mip = roughnessToMip(roughness);
      float mipF = fract(mip);
      float mipInt = floor(mip);
      vec2 pixel = address.xy * (cubeUV_minTileSize - 2.0) + 1.0 + address.zw * cubeUV_minTileSize;
      pixel.y += 4.0 * (exp2(CUBEUV_MAX_MIP) - cubeUV_minTileSize);
      const float stride = 3.0 * cubeUV_minTileSize;
      float offset = (cubeUV_minMipLevel - mipInt) * stride;
      const vec2 texel = vec2(CUBEUV_TEXEL_WIDTH, CUBEUV_TEXEL_HEIGHT);
      vec3 a = textureLod(envMap, (pixel + vec2(offset, 0.0)) * texel, 0.0).rgb;
      vec3 b = textureLod(envMap, (pixel + vec2(offset - stride, 0.0)) * texel, 0.0).rgb;
      return vec4(mix(a, b, mipF), 1.0);
    }
    $&`)
  .replace('bilinearCubeUV( envMap, sampleDir, mipInt )', 'roomCubeSample(envMap, address, mipInt)')
  .replace('bilinearCubeUV( envMap, sampleDir, mipInt + 1.0 )', 'roomCubeSample(envMap, address, mipInt + 1.0)');

// Projection divides by the dominant component, so the length of either
// direction cancels. Keep the normal and reflection unit length until the
// roughness blend. RoomReflectionCapture builds the PMREM in world axes
// and the scene never rotates it, so the view-to-world transform suffices.
const roomEnvironment = ShaderChunk.envmap_physical_pars_fragment
  // Diffuse irradiance always reads just the roughest level.
  .replace('textureCubeUV( envMap, envMapRotation * worldNormal, 1.0 )',
    'vec4(roomCubeSample(envMap, roomCubeAddress(worldNormal), cubeUV_m0), 1.0)')
  .replace('envMapRotation * reflectVec', 'reflectVec')
  .replace('transformNormalByInverseViewMatrix( normal, viewMatrix )', 'normal * mat3(viewMatrix)')
  .replace('normalize( mix( reflectVec, normal, pow4( roughness ) ) )', 'mix( reflectVec, normal, pow4( roughness ) )')
  .replace('transformDirectionByInverseViewMatrix( reflectVec, viewMatrix )', 'reflectVec * mat3(viewMatrix)');

// All gameplay point and spot lights use inverse-square attenuation.
// Reuse the point range check's squared distance for the quartic cutoff.
const localAttenuation = ShaderChunk.lights_pars_begin.replace(
  'pow( lightDistance, decayExponent )',
  '(lightDistance * lightDistance)',
).replace(
  'light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );',
  `float distanceSquared = dot(lVector, lVector);
   float falloff = 1.0 / max(distanceSquared, 0.01);
   if (pointLight.distance > 0.0) {
     float fraction = distanceSquared / (pointLight.distance * pointLight.distance);
     falloff *= pow2(saturate(1.0 - fraction * fraction));
   }
   light.color *= falloff;`,
);

// Sum incident light before applying the shared Lambert factor. Rectangular
// lights integrate albedo separately, so retain Three's per-light path there.
const directDiffuse = /* glsl */ `
  #if NUM_RECT_AREA_LIGHTS == 0
    #define SHARED_DIRECT_IRRADIANCE
    #define DIRECT_DIFFUSE(light) (light)
  #else
    #define DIRECT_DIFFUSE(light) ((light) * BRDF_Lambert(material.diffuseContribution))
  #endif
`;

// Every direct GGX lobe and both indirect multiscatter lobes use the
// same view angle and roughness. Leave clearcoat's separate sample alone.
const physicalResponse = directDiffuse + ShaderChunk.lights_physical_pars_fragment
.replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseContribution );',
  'reflectedLight.directDiffuse += DIRECT_DIFFUSE(irradiance);')
.replace('vec2 dfgV = texture2D( dfgLUT, vec2( material.roughness, dotNV ) ).rg;', 'vec2 dfgV = graphicViewDFG;')
.replace(/(void computeMultiscattering[\s\S]*?)vec2 fab = texture2D\( dfgLUT, vec2\( roughness, dotNV \) \).rg;/,
  '$1vec2 fab = graphicViewDFG;')
.replace(
  'vec3 irradiance = dotNL * directLight.color;',
  `#ifndef USE_CLEARCOAT
    if (dotNL <= 0.0) return;
   #endif
   vec3 irradiance = dotNL * directLight.color;`,
);
// The marine's metal panels use full GGX for every light. In Three's direct
// multiscattering term, Favg * Ems_V and FssEss_V depend only on the surface
// and view. Factor them out of the light loops, keeping the per-light DFG
// sample, denominator guard and single-scatter response.
const actorView = /* glsl */ `
  vec3 averageFresnel = material.specularColorBlended + (1.0 - material.specularColorBlended) * 0.047619;
  actorViewLoss = averageFresnel * (1.0 - (graphicViewDFG.x + graphicViewDFG.y));
  actorViewScatter = actorViewLoss * (material.specularColorBlended * graphicViewDFG.x + material.specularF90 * graphicViewDFG.y);
`;
const actorResponse = physicalResponse
  .replace(/vec2 dfgV = graphicViewDFG;[\s\S]*?return singleScatter \+ multiScatter;/, /* glsl */ `
    vec2 dfgL = texture2D(dfgLUT, vec2(material.roughness, dotNL)).rg;
    vec3 FssEss_L = material.specularColorBlended * dfgL.x + material.specularF90 * dfgL.y;
    float Ems_L = 1.0 - (dfgL.x + dfgL.y);
    return singleScatter + actorViewScatter * (FssEss_L * Ems_L) / (1.0 - actorViewLoss * Ems_L + EPSILON);`);

const directResponse = physicalResponse.replace(
  'reflectedLight.directSpecular += irradiance * BRDF_GGX_Multiscatter( directLight.direction, geometryViewDir, geometryNormal, material );',
  `// Fast specular path for full-screen floor decks and rough matte architecture;
   // keeps tight GGX multiscatter on actors, brushed metal, glass and chitin props.
   #if !defined(USE_CLEARCOAT) && !defined(USE_IRIDESCENCE) && !defined(USE_ANISOTROPY)
   if (graphicSurfaceKind.y > .5) {
     vec3 floorHalf = normalize(directLight.direction + geometryViewDir);
     float floorNH = max(dot(geometryNormal, floorHalf), 0.0);
     float floorAlpha = max(material.roughness * material.roughness, 0.06);
     float floorPower = min(96.0, 2.0 / (floorAlpha * floorAlpha) - 2.0);
     reflectedLight.directSpecular += irradiance * material.specularColor * (pow(floorNH, floorPower) * (floorPower + 2.0) / (8.0 * PI));
   } else if (graphicSurfaceKind.x < .5 && material.roughness > .78 &&
       max3(material.specularColor) < .07) {
     reflectedLight.directSpecular += irradiance * material.specularColor * (.20 / PI);
   } else
   #endif
   reflectedLight.directSpecular += irradiance * BRDF_GGX_Multiscatter( directLight.direction, geometryViewDir, geometryNormal, material );`,
).replace(
  'reflectedLight.directDiffuse += DIRECT_DIFFUSE(irradiance);',
  `vec3 graphicIrradiance = directLight.color * mix(vec3(dotNL), graphicDiffuseRamp(dotNL) * graphicDiffuseTint(dotNL),
    graphicEnabled * graphicResponse.x * mix(.36, 1.0, graphicSurfaceKind.x));
  reflectedLight.directDiffuse += DIRECT_DIFFUSE(graphicIrradiance);`,
);
// Painted map meshes have broad highlights and vertex colors. Interpolate
// the sun, fill and rim responses while keeping the key shadow at pixel
// resolution. All local lights still use the actual position of each pixel.
const directionalLoop = /#if \( NUM_DIR_LIGHTS > 0 \) && defined\( RE_Direct \)[\s\S]*?#pragma unroll_loop_end\s*#endif/;
const paintVaryings = /* glsl */ `
  varying vec3 paintKeyDiffuse, paintKeySpecular, paintFillDiffuse, paintFillSpecular;
  varying vec3 paintAmbient;
`;
// Three normally supplies the PMREM atlas dimensions to the fragment
// stage only. The paint vertex stage samples the same room reflection.
function paintEnvironment(height: number | null): string {
  if (!height) return '';
  return `
    #define ENVMAP_TYPE_CUBE_UV
    #define CUBEUV_TEXEL_WIDTH ${1 / (3 * Math.max(height / 4, 112))}
    #define CUBEUV_TEXEL_HEIGHT ${1 / height}
    #define CUBEUV_MAX_MIP ${(Math.log2(height) - 2).toFixed(1)}
    #include <envmap_common_pars_fragment>
    ${roomReflections}
    ${roomEnvironment}
  `;
}
const paintVertex = /* glsl */ `
  uniform vec3 diffuse;
  uniform float metalness, roughness, roomDiffuseEnvironmentGain;
  vec2 graphicViewDFG;
  #include <lights_pars_begin>
  ${directResponse}
  void paintLighting(vec3 n, vec3 viewDir, vec3 base) {
    PhysicalMaterial material;
    material.diffuseColor = base;
    material.metalness = metalness;
    material.diffuseContribution = base * (1.0 - metalness);
    material.roughness = roughness;
    material.specularColor = vec3(.04);
    material.specularColorBlended = mix(material.specularColor, base, metalness);
    material.specularF90 = 1.0;
    graphicViewDFG = texture2D(dfgLUT, vec2(roughness, saturate(dot(n, viewDir)))).rg;
    ReflectedLight total = ReflectedLight(vec3(0.), vec3(0.), vec3(0.), vec3(0.));
    paintKeyDiffuse = paintKeySpecular = vec3(0.);
    #if NUM_DIR_LIGHTS > 0
      IncidentLight light;
      #pragma unroll_loop_start
      for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
        getDirectionalLightInfo(directionalLights[ i ], light);
        RE_Direct(light, vec3(0.), n, viewDir, vec3(0.), material, total);
        #if UNROLLED_LOOP_INDEX == 0
          paintKeyDiffuse = total.directDiffuse;
          paintKeySpecular = total.directSpecular;
          total.directDiffuse = total.directSpecular = vec3(0.);
        #endif
      }
      #pragma unroll_loop_end
    #endif
    vec3 ambient = getAmbientLightIrradiance(ambientLightColor);
    #if NUM_HEMI_LIGHTS > 0
      #pragma unroll_loop_start
      for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
        ambient += getHemisphereLightIrradiance(hemisphereLights[ i ], n);
      }
      #pragma unroll_loop_end
    #endif
    RE_IndirectDiffuse(ambient, vec3(0.), n, viewDir, vec3(0.), material, total);
    #ifdef ENVMAP_TYPE_CUBE_UV
      vec3 reflected = getIBLRadiance(viewDir, n, roughness);
      float gain = mix(1., mix(1., mix(.35, .82, metalness), smoothstep(.22,.85,roughness)), 1. - roomDiffuseEnvironmentGain);
      RE_IndirectSpecular(reflected * gain, roomDiffuseEnvironmentGain * getIBLIrradiance(n),
        vec3(0.), vec3(0.), n, viewDir, vec3(0.), material, total);
    #endif
    paintFillDiffuse = total.directDiffuse;
    paintFillSpecular = total.directSpecular + total.indirectSpecular;
    paintAmbient = total.indirectDiffuse;
  }
`;
const directCall = 'if ( directLight.visible ) { RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight ); }';
// Only point shadow samplers require constant indexing. The first four
// slots are fixtures. Combat sources use a smooth, cheaper response.
const pointLoop = /#pragma unroll_loop_start\s*for \( int i = 0; i < NUM_POINT_LIGHTS; i \+\+ \) \{[\s\S]*?#pragma unroll_loop_end/;
const minorPointResponse = (index: string) => /* glsl */ `
 if ( directLight.visible ) {
  if (${index} >= 4 && graphicEnabled > .5) {
   vec3 graphicCombatDelta = pointLight.position - geometryPosition;
   float graphicCombatDist2 = dot(graphicCombatDelta, graphicCombatDelta);
   // Widen near-field softener on combat pool lights so flashes cast calm broad pools without hotspots.
   vec3 graphicCombatColor = directLight.color * (max(graphicCombatDist2, 0.01) / (graphicCombatDist2 + 1.85));
   float graphicMinorDot = saturate(dot(geometryNormal, directLight.direction));
   // Moving sources need continuous falloff. The key-light ramp cuts
   // hard concentric rings into a flash as it crosses the deck.
   vec3 incident = graphicMinorDot * graphicCombatColor;
   reflectedLight.directDiffuse += DIRECT_DIFFUSE(incident);
   if (graphicSurfaceKind.x > .5) {
     graphicCombatBounce += graphicCombatColor * (0.25 + 0.75 * graphicMinorDot);
   }
   if (graphicSurfaceKind.y > .5) {
     vec3 halfway = normalize(directLight.direction + geometryViewDir);
     float lobe = pow4(saturate(dot(geometryNormal, halfway)));
     reflectedLight.directSpecular += incident * material.specularColor * (.68 * pow4(lobe));
   }
  } else {
   RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
  }
 }
`;
function compactPointLoop(loop: string, graphic: boolean): string {
  if (!loop.includes(directCall)) return loop;
  // Pop slots in increasing order so the fixture and combat contributions
  // still accumulate in the same order, with just one copy of the light math.
  const compact = loop.replace('#pragma unroll_loop_start', '').replace('#pragma unroll_loop_end', '')
    .replace('for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {', `
      for (highp uint slots = pointMask(geometryPosition.xy); slots != 0u; slots &= slots - 1u) {
        int i = firstPoint(slots);`)
    // The mask already excludes black lights. Reject back-facing lights
    // before calculating attenuation, shadow fill and floor apertures.
    .replace('pointLight.color == vec3( 0.0 ) ||', `
      #ifndef USE_CLEARCOAT
        dot(pointLight.position - geometryPosition, geometryNormal) < -0.0001 ||
      #endif
    `)
    .replace('#if UNROLLED_LOOP_INDEX < 4', '#if 1\n        if (i < 4)')
    .replace('roomFloorPracticalShapes[UNROLLED_LOOP_INDEX]', 'roomFloorPracticalShapes[i]')
    .replaceAll('UNROLLED_LOOP_INDEX', '0')
    .replace(directCall, graphic ? minorPointResponse('i') : directCall);
  const fallback = graphic ? loop.replace(directCall, minorPointResponse('UNROLLED_LOOP_INDEX')) : loop;
  return `
    #if NUM_POINT_LIGHTS > 4 && NUM_POINT_LIGHTS <= 16 && NUM_POINT_LIGHT_SHADOWS == 0
    ${compact}
    #else
    ${fallback}
    #endif
  `;
}
// Brood shells and map paint have little metal. Keep the GGX highlight
// but omit the small multiple-bounce correction for each direct light.
// The environment response and paint's vertex lighting stay unchanged.
function singleScatter(source: string): string {
  return source.replace('BRDF_GGX_Multiscatter( directLight.direction,', 'BRDF_GGX( directLight.direction,');
}
const lightResponses = {
  actor: actorResponse,
  shell: singleScatter(physicalResponse),
  graphic: directResponse,
  paint: singleScatter(directResponse),
};

function litSurface(source: string, finish: keyof typeof lightResponses): string {
  const graphic = finish === 'graphic' || finish === 'paint';
  const view = finish === 'actor' ? 'vec3 actorViewLoss, actorViewScatter;\n' : '';
  return pointRangeShader + 'vec2 graphicViewDFG;\nvec3 graphicCombatBounce;\n' + view + source
      .replace('#include <cube_uv_reflection_fragment>', roomReflections)
      .replace('#include <envmap_physical_pars_fragment>', roomEnvironment)
      .replace('#include <shadowmap_pars_fragment>', stableShadowKernel)
      .replace('#include <lights_pars_begin>', localAttenuation)
      .replace('#include <lights_physical_pars_fragment>', lightResponses[finish])
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        graphicCombatBounce = vec3(0.0);
        vec3 graphicView = isOrthographic ? vec3(0.,0.,1.) : normalize(vViewPosition);
        graphicViewDFG = texture2D(dfgLUT, vec2(material.roughness, saturate(dot(normal, graphicView)))).rg;
        ${finish === 'actor' ? actorView : ''}`)
      .replace(pointLoop, loop => compactPointLoop(loop, graphic));
}
const mapResponse = ShaderChunk.map_fragment
  .replace('diffuseColor *= sampledDiffuseColor;', `
  float graphicMapLuma = dot(sampledDiffuseColor.rgb, vec3(.2126, .7152, .0722));
  float graphicMapValue = graphicSoftValue(graphicMapLuma);
  // Preserve the unposterised sample for the creature's material zones.
  vec4 graphicMapColor = sampledDiffuseColor;
  graphicMapColor.rgb *= mix(1.0, graphicMapValue / max(graphicMapLuma, .0001),
    graphicEnabled * graphicSurfaceKind.x * graphicResponse.w);
  // Preserve only genuinely green sacs. The former yellow/green test also
  // exempted beige chitin, erasing family colors across most large enemies.
  float graphicSac = smoothstep(.055, .16, graphicMapColor.g - max(graphicMapColor.r, graphicMapColor.b))
    * smoothstep(.12, .30, graphicMapColor.g);
  vec3 graphicFamilyTone = graphicActorBase * graphicActorTone(graphicMapLuma);
  diffuseColor *= graphicMapColor;
  if(graphicMarine>.5){
    // HERO19: two calm values, as on the title: ceramic plates and a warm dark-grey undersuit
    // (not black), split above the gunmetal/grime range so worn plates never break into patches.
    // Chromatic atlas zones (cyan visor, glow strips) keep their colour; rig paint is applied by
    // the actor material using the authored mask.
    float marineValue=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
    float marineAtlasChroma=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b))-min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b));
    vec3 marineFlat=mix(vec3(.060,.055,.050),vec3(.76,.78,.80),smoothstep(.30,.42,marineValue));
    diffuseColor.rgb=mix(marineFlat,diffuseColor.rgb,smoothstep(.12,.22,marineAtlasChroma));
  }
  // Family values replace the inherited photographic/material tint together;
  // a pale source multiply must not bleach graphite armor or a russet crawler.
  diffuseColor.rgb = mix(diffuseColor.rgb, graphicFamilyTone,
    graphicEnabled * graphicStrength * graphicSurfaceKind.x * graphicResponse.w * (1.0 - graphicSac));`);
const normals = ShaderChunk.normal_fragment_maps.replace(
  'mapN.xy *= normalScale;',
  `float graphicNormal = mix(1.0, graphicNormalGain.y, graphicSurfaceKind.y);
  graphicNormal = mix(graphicNormal, graphicNormalGain.x, graphicSurfaceKind.x);
  mapN.xy *= normalScale * mix(1.0, graphicNormal, graphicEnabled);`,
).replace(
  'normal = normalize( tbn * mapN );',
  `#ifdef E10_TILED_DECK
    // tileDeckGeometry maps U/V to world X/Z or Z/X at equal scale.
    // The deck stays horizontal, including translated Infinite tiles.
    // Its geometric normal is uniform for Three's roughness derivatives.
    nonPerturbedNormal = viewMatrix[1].xyz;
    vec3 deckNormal = e10SwapUV > .5 ? mapN.yzx : mapN.xzy;
    normal = normalize(mat3(viewMatrix) * deckNormal);
  #else
    normal = normalize( tbn * mapN );
  #endif`,
);

// glTF metal/roughness and the deck's occlusion/roughness share a texture.
// Only an identical texture object guarantees the same UV set, transform,
// mip level and filtering. Separate occlusion atlases keep their own lookup.
const packedMetal = ShaderChunk.metalnessmap_fragment.replace(
  'texture2D( metalnessMap, vMetalnessMapUv )', 'texelRoughness');
const packedOcclusion = ShaderChunk.aomap_fragment.replace(
  'texture2D( aoMap, vAoMapUv )', 'texelRoughness');
function reusePackedChannels(source: string, metal: boolean, occlusion: boolean): string {
  if (!source.includes('#include <roughnessmap_fragment>')) return source;
  if (metal) source = source.replace('#include <metalnessmap_fragment>', packedMetal);
  if (occlusion) source = source.replace('#include <aomap_fragment>', packedOcclusion);
  return source;
}

// Authored actor atlases have fixed UV transforms. Share interpolation only
// for matching layers. In particular some occlusion maps use a second UV set.
function actorAtlasUVs(material: MeshStandardMaterial): string[] {
  const base = material.map;
  if (!base) return [];
  if (base.matrixAutoUpdate) base.updateMatrix();
  const aliases: string[] = [];
  for (const key of ['normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap'] as const) {
    const map = material[key];
    if (!map || map.channel !== base.channel) continue;
    if (map.matrixAutoUpdate) map.updateMatrix();
    if (map.matrix.equals(base.matrix)) aliases.push(`v${key[0].toUpperCase()}${key.slice(1)}Uv`);
  }
  return aliases;
}

/**
 * One central standard-material patch for actors and architecture. Existing
 * geometry, actor dissolve/hit, floor, local-light and authored hooks are chained.
 * No textures, render targets or disposal obligations are introduced.
 */
export function patchGraphicSurface(material: MeshStandardMaterial): void {
  if (installed.has(material) || material.transparent) return;
  const key = material.customProgramCacheKey();
  const metal = !!material.roughnessMap && material.roughnessMap === material.metalnessMap;
  // Deck hooks are installed before the textures finish loading. Both tiers
  // bind AO and roughness to the same ORM in setDeckQuality, or neither
  // during preparation/disposal. Other materials must already share a map.
  const occlusion = material.roughnessMap === material.aoMap &&
    (!!material.roughnessMap || material.userData.light13Deck === true);
  const channels = (metal ? ':rm' : '') + (occlusion ? ':ra' : '');
  if (material.userData.authoredActorFinish) {
    if (key.includes(':physical-light-loop')) return;
    installed.add(material);
    const shell = material.userData.containmentMarineSurface === false && !!material.userData.anatomicalRegions;
    const aliases = actorAtlasUVs(material);
    const previous = material.onBeforeCompile;
    material.onBeforeCompile = (shader, renderer) => {
      previous.call(material, shader, renderer);
      shader.uniforms.pointRange = pointLightRanges(renderer, shader.uniforms.pointLights);
      shader.fragmentShader = reusePackedChannels(litSurface(shader.fragmentShader, shell ? 'shell' : 'actor'), metal, occlusion);
      // Alias after the declarations so the linker can drop unused varyings.
      if (aliases.length) shader.fragmentShader = shader.fragmentShader.replace('#include <uv_pars_fragment>',
        ['#include <uv_pars_fragment>', ...aliases.map(name => `#define ${name} vMapUv`)].join('\n'));
    };
    const signature = key + ':physical-light-loop' + (shell ? ':shell' : '') + channels + ':' + aliases.join(':');
    material.customProgramCacheKey = () => signature;
    material.needsUpdate = true;
    return;
  }
  // Retained preparation proxies copy an already-patched hook and cache key.
  if (key.includes(':graphic-surface-v5') || key.includes(':graphic-surface-hero19')) return;
  installed.add(material);
  const previous = material.onBeforeCompile;
  // K10's original flat zones replace inherited photographic skins. Keep the
  // common lighting bands, but let their authored atlas define material values.
  const authoredMapResponse = material.userData.k10Original ? mapResponse.replace(
    'graphicEnabled * graphicStrength * graphicSurfaceKind.x * graphicResponse.w * (1.0 - graphicSac)', '0.0',
  ) : mapResponse;
  let actorBase = actorBases.get(material);
  if (!actorBase) { actorBase = { value: new Color(0x647b8b) }; actorBases.set(material, actorBase); }
  // actorMaterial is an ownership marker also used by room props; use the
  // explicit actor shader family instead of flattening every owned material.
  let shadowPlane = shadowPlanes.get(material);
  if (!shadowPlane) { shadowPlane = { value: .30 }; shadowPlanes.set(material, shadowPlane); }
  // These choices are fixed for the lifetime of this material. In particular,
  // keep the actor lighting bands out of room pixels and GGX out of deck pixels.
  const actor = key.includes(':actor-surface-') ? 1 : 0;
  const deck = /floor|deck/.test(material.name) || material.userData.floorDressing === true ? 1 : 0;
  const marine = material.userData.containmentMarineSurface ? 1 : 0;
  const paint = material.userData.mapFinish && material.name === 'paint' && material.vertexColors &&
    !material.flatShading && !material.map && !material.normalMap && !material.roughnessMap &&
    !material.metalnessMap && material.roughness >= .6;
  const kind = `const vec2 graphicSurfaceKind = vec2(${actor}.0, ${deck}.0);
const float graphicMarine = ${marine}.0;
`;
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    Object.assign(shader.uniforms, {
      pointRange: pointLightRanges(renderer, shader.uniforms.pointLights),
      graphicEnabled: enabled, graphicResponse: response,
      graphicNormalGain: normalGain,
      graphicStrength: strength, graphicActorBase: actorBase, graphicShadowPlane: shadowPlane,
    });
    const vertexLight = paint && directionalLoop.test(shader.fragmentShader);
    if (vertexLight) {
      shader.vertexShader = kind + declarations + paintVaryings + shader.vertexShader
        .replace('void main() {', paintEnvironment(shader.envMapCubeUVHeight) + paintVertex + '\nvoid main() {')
        .replace('#include <fog_vertex>', `#include <fog_vertex>
          paintLighting(normalize(transformedNormal), isOrthographic ? vec3(0.,0.,1.) : normalize(vViewPosition), diffuse * vColor.rgb);`);
      shader.fragmentShader = paintVaryings + shader.fragmentShader.replace(directionalLoop,
        `reflectedLight.directDiffuse += paintKeyDiffuse * roomKeyOcclusion + paintFillDiffuse;
         reflectedLight.directSpecular += paintKeySpecular * roomKeyOcclusion + paintFillSpecular;`);
    }
    shader.fragmentShader = kind + declarations + reusePackedChannels(litSurface(shader.fragmentShader, vertexLight ? 'paint' : 'graphic'), metal, occlusion)
      .replace('#include <map_fragment>', authoredMapResponse)
      .replace('#include <normal_fragment_begin>', safeNormalBegin)
      .replace('#include <normal_fragment_maps>', normals)
      .replace('float deckGrain=', 'float deckGrain=0.0;if(graphicEnabled*graphicStrength<.99)deckGrain=')
      .replace('float deckScratchPatch=', 'float deckScratchPatch=0.0;if(graphicEnabled*graphicStrength<.99)deckScratchPatch=')
      .replace('float deckScratch=', 'float deckScratch=0.0;if(graphicEnabled*graphicStrength<.99)deckScratch=')
      .replace('deckGrain*roomFloorPattern.w', 'deckGrain*roomFloorPattern.w*mix(1.0,.55,graphicEnabled*graphicStrength)')
      .replace('vec3(.002,.0023,.0023)*deckScratch', 'vec3(.002,.0023,.0023)*deckScratch*mix(1.0,.55,graphicEnabled*graphicStrength)')
      .replace('deckGrain*.008', 'deckGrain*.008*mix(1.0,.55,graphicEnabled*graphicStrength)')
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float graphicRoughnessFloor = mix(.14, .16, graphicSurfaceKind.y);
        graphicRoughnessFloor = mix(graphicRoughnessFloor, .56, graphicSurfaceKind.x);
        roughnessFactor = mix(roughnessFactor, max(roughnessFactor, graphicRoughnessFloor), graphicEnabled);`)
      .replace('#include <lights_fragment_end>', `${vertexLight ? 'reflectedLight.indirectDiffuse += paintAmbient;' : '#include <lights_fragment_end>'}
        // SHADE15: restrained specular on characters so armor plates and weapons catch crisp glints without clipping.
        float graphicSpecularGain = mix(1.0, graphicResponse.y, graphicEnabled) * (1.0 - .76 * graphicSurfaceKind.x);
        float graphicIblWeight = mix(0.72, 1.0, max(material.metalness, 1.0 - smoothstep(0.18, 0.88, material.roughness)));
        float graphicIblGain = mix(1.0, graphicIblWeight, graphicEnabled * (1.0 - graphicSurfaceKind.x));
        reflectedLight.directSpecular *= graphicSpecularGain;
        reflectedLight.indirectSpecular *= graphicSpecularGain * graphicIblGain;
        float graphicShadowBand = 1.0 - smoothstep(.018, .11,
          dot(reflectedLight.directDiffuse + reflectedLight.indirectDiffuse, vec3(.2126, .7152, .0722)));
        reflectedLight.indirectDiffuse *= mix(vec3(1.0), vec3(.64, .81, 1.12),
          graphicEnabled * graphicStrength * graphicShadowBand);
        // Three broad actor lighting values retain the room's light hue while
        // bounding the suit-fill response. Hit, status and dissolve emission is
        // intentionally outside this diffuse-only treatment.
        vec3 graphicActorDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
        float graphicActorAlbedo = max(.008, dot(diffuseColor.rgb, vec3(.2126,.7152,.0722)));
        float graphicActorIncident = dot(graphicActorDiffuse, vec3(.2126,.7152,.0722)) / graphicActorAlbedo;
        // SHADE15: characters get two soft bands (shadow ~62% of lit, short smooth terminator), no
        // third highlight step; architecture keeps its own hard response elsewhere.
        float graphicActorLight = .62 + .38 * smoothstep(.30,.62,graphicActorIncident);
        vec3 graphicActorHue = clamp(graphicActorDiffuse / max(.008,dot(graphicActorDiffuse,vec3(.2126,.7152,.0722))),vec3(.55),vec3(1.4));
        // Marine value steps are diffuse reflectance, not emission. Mostly neutral
        // incident hue preserves ivory/graphite and the saturated authored rig panels.
        if(graphicMarine>.5){graphicActorLight=.66+.34*smoothstep(.30,.62,graphicActorIncident);graphicActorHue=vec3(1.);}
        // SHADER25: creatures share the marine's two-plane grammar with a harder step: a lit
        // plane and a shadow plane at 30 % of it (linear, ≈25 % display value), one pixel-wide antialiased terminator.
        // The plane is chosen by a fixed screen key from the upper left (the rake the old
        // gradient used), so every room splits a dorsal dome into one lit and one shadow plane.
        else if(graphicSurfaceKind.x>.5){
          vec3 graphicActorNormal=graphicSafeNormalize(vNormal,vec3(0.0,0.0,1.0));
          float graphicKeyFacing=dot(graphicActorNormal,vec3(-.52,.42,.74));
          float graphicTerminator=max(fwidth(graphicKeyFacing),.02);
#ifdef BRUTE_PLANES
          if(bruteFace){
            graphicActorLight=1.0;
            graphicActorHue=vec3(1.);
          }else if(bruteBody){
            float key=dot(graphicActorNormal,normalize(vec3(-.78,.40,.48)));
            graphicActorLight=actorBroodForm.x>=-1. ? 1. : .19+.81*step(.225,key)+.45*step(.94,key);
            graphicActorHue=vec3(1.);
          }else
#endif
          {
            // CREATURE26: one narrow half-tone step (facing .55-.64) between the planes reads as turning form, not a cut.
            graphicActorLight=mix(graphicShadowPlane,1.0,.45*smoothstep(.55-graphicTerminator,.55+graphicTerminator,graphicKeyFacing)+.55*smoothstep(.64-graphicTerminator,.64+graphicTerminator,graphicKeyFacing));
            // CREATURE26: room light hue varies across the body with practical pools and shadow-map edges; on a creature
            // that painted camouflage patches. Keep a third of the room cast so rooms still tint the body.
            graphicActorHue=mix(vec3(1.),graphicActorHue,.3);
          }
#ifdef BROOD_PLANES
          if(broodFinish && broodBody){
            graphicActorLight=1.;
            graphicActorHue=vec3(1.);
          }
#endif

        }
        vec3 graphicActorBands = diffuseColor.rgb * graphicActorLight * graphicActorHue;
        reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, graphicActorBands,
          graphicEnabled * graphicStrength * graphicSurfaceKind.x);
        reflectedLight.indirectDiffuse *= 1.0 - graphicEnabled * graphicStrength * graphicSurfaceKind.x;
        // Inject calm bounded colored bounce light & Fresnel rim from nearby combat detonations onto actors.
        if (graphicSurfaceKind.x > 0.5) {
          float actorBounceRim = pow(1.0 - saturate(dot(normal, graphicView)), 2.2);
          vec3 bounceHit = min(graphicCombatBounce, vec3(0.38));
          reflectedLight.directDiffuse += diffuseColor.rgb * bounceHit * 0.16;
          totalEmissiveRadiance += bounceHit * (0.01 + 0.16 * actorBounceRim) * graphicEnabled;
        }
        // A narrow highlight on upper-facing bevels, without normal-map noise.
        #ifdef FLAT_SHADED
          vec3 graphicBevelNormal = graphicSafeNormalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)), vec3(0.0, 0.0, 1.0));
        #else
          vec3 graphicBevelNormal = graphicSafeNormalize(vNormal, vec3(0.0, 0.0, 1.0));
        #endif
        // The near plane keeps visible positions away from the origin. Use
        // the same normalization as the lighting path and an integer power.
        float bevelFacing = 1.0 - saturate(dot(graphicBevelNormal, normalize(vViewPosition)));
        if (graphicSurfaceKind.x > .5) {
          float graphicActorRim = pow(max(bevelFacing, 1e-5), 3.5)
            * smoothstep(.05, .55, dot(graphicBevelNormal, viewMatrix[1].xyz))
            * mix(.45, .85, graphicMarine);
          totalEmissiveRadiance += graphicActorHue * vec3(.24, .28, .32) * graphicActorRim * graphicEnabled * graphicStrength;
        } else {
          float graphicBevel = pow4(bevelFacing) * bevelFacing
            * smoothstep(.08, .50, dot(graphicBevelNormal, viewMatrix[1].xyz));
          totalEmissiveRadiance += vec3(.20, .26, .30) * graphicBevel * graphicEnabled * graphicStrength;
        }
        reflectedLight.directDiffuse = finiteHdr(reflectedLight.directDiffuse);
        reflectedLight.indirectDiffuse = finiteHdr(reflectedLight.indirectDiffuse);
        reflectedLight.directSpecular = finiteHdr(reflectedLight.directSpecular);
        reflectedLight.indirectSpecular = finiteHdr(reflectedLight.indirectSpecular);
        totalEmissiveRadiance = finiteHdr(totalEmissiveRadiance);`);
  };
  material.customProgramCacheKey = () => `${key}:${marine ? "graphic-surface-hero19" : "graphic-surface-v5"}:${actor}:${deck}${channels}${paint ? ':map-paint-v2' : ''}`;
  material.needsUpdate = true;
}
