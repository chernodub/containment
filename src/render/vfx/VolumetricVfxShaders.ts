import * as T from 'three';
import { bindPriorityMask } from '../abilities/PriorityMask';
import type { VfxMeshName } from './VolumetricVfxAssets';

/** Volumetric shell rendering mode (uParams.w). */
export const enum ShellMode {
  Pyro = 0,
  Arc = 1,
  Ordnance = 2,
  Cryo = 3,
  Logistics = 4,
}

const COFACTOR_GLSL = /* glsl */ `
mat3 cofactor3(mat3 m){
  return mat3(cross(m[1], m[2]), cross(m[2], m[0]), cross(m[0], m[1]));
}`;

// ── Shader 1: VolumetricShellShader ──────────────────────────────────────────
// Dual-octave scrolling noise erosion (1 octave when uLow > 0.5, single compiled program),
// normal-direction organic vertex billow, Fresnel silhouette + grazing-edge dissolve,
// 4-stop blackbody/elemental AgX contrast ramp.
const volumetricShellVertex = /* glsl */ `
attribute vec4 aMask;
attribute vec4 aColBase;
attribute vec4 aColRim;
attribute vec4 aFlow;
attribute vec4 aParams;
uniform float uTime;
uniform float uLow;
varying vec3 vWorldNormal;
varying vec3 vWorldPos;
varying vec2 vUv;
varying vec4 vMask;
varying vec4 vColBase;
varying vec4 vColRim;
varying vec4 vFlow;
varying vec4 vParams;
${COFACTOR_GLSL}
void main(){
  vUv = uv;
  vMask = aMask;
  vColBase = aColBase;
  vColRim = aColRim;
  vFlow = aFlow;
  vParams = aParams;

  // Organic normal billow/ripple anchored where aMask.a == 0
  float dispAmp = aParams.z * aMask.a * (1.0 - 0.55 * uLow);
  float phase = uTime * (3.5 + abs(aFlow.y) * 4.5) + aFlow.w * 6.2831853;
  float wave = sin(uv.y * 12.56637 - phase + uv.x * 6.2831853) * 0.65
             + cos(uv.x * 18.84956 + uv.y * 6.2831853 - phase * 0.7) * 0.35;
  vec3 displaced = position + normal * (wave * dispAmp);

  vec4 worldPos = modelMatrix * instanceMatrix * vec4(displaced, 1.0);
  vWorldPos = worldPos.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * cofactor3(mat3(instanceMatrix)) * normal);
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}`;

const volumetricShellFragment = /* glsl */ `
uniform sampler2D uBoonMasks;
uniform float uTime;
uniform float uFlashScale;
uniform float uLow;
varying vec3 vWorldNormal;
varying vec3 vWorldPos;
varying vec2 vUv;
varying vec4 vMask;
varying vec4 vColBase;
varying vec4 vColRim;
varying vec4 vFlow;
varying vec4 vParams;

void main(){
  float erosion = clamp(vColRim.w, 0.0, 1.0);
  float fresnelPow = max(0.75, vParams.x);
  float cover = clamp(vParams.y, 0.0, 1.0);
  float mode = vParams.w;

  // 1. Dual-octave domain-warped scrolling procedural noise (GravityWellShader principle)
  float isPyro = step(mode, 0.5);
  // Stretch Pyro UV vertically so rising turbulence carves sharp flickering flame tongues.
  vec2 scaleUv = vUv * vec2(vFlow.z * mix(1.0, 1.35, isPyro), vFlow.z * mix(0.92, 0.52, isPyro));
  vec2 drift = vec2(vFlow.w * 0.73 + uTime * vFlow.x, vFlow.w * 0.41 - uTime * vFlow.y);
  vec4 n1 = texture2D(uBoonMasks, scaleUv + drift);
  float field;
  float filament;
  float voronoi = n1.r;
  if (uLow < 0.5) {
    float warpAmp = mix(0.24, 0.42, isPyro);
    vec2 warp = vec2(n1.g - 0.5, n1.b - 0.5) * warpAmp;
    vec4 n2 = texture2D(uBoonMasks, scaleUv * mix(vec2(1.9, 2.2), vec2(2.25, 1.85), isPyro) + drift * mix(1.45, 1.75, isPyro) + warp);
    field = n1.a * 0.36 + n2.g * 0.42 + n2.a * 0.22;
    filament = max(n1.b * 0.65, n2.b * 1.0);
    voronoi = min(n1.r, n2.r * 1.15);
  } else {
    field = n1.a * 0.55 + n1.g * 0.45;
    filament = n1.b * 0.88;
  }

  // 2. View-dependent volumetric Fresnel + silky silhouette feather (KILLS hard low-poly polygon rims!)
  vec3 N = normalize(gl_FrontFacing ? vWorldNormal : -vWorldNormal);
  vec3 V = normalize(cameraPosition - vWorldPos);
  float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
  float fresnel = pow(1.0 - ndv, fresnelPow);
  float rimFeather = smoothstep(0.02, mix(0.28, 0.22, isPyro), ndv);
  float rawEdge = smoothstep(0.06, mix(0.38, 0.34, isPyro), vMask.b);
  // Aggressive FBM edge erosion so open rims dissolve into ragged tongues instead of polygonal rings.
  float boundary = rawEdge * smoothstep(0.18, mix(0.58, 0.66, isPyro), vMask.b + (field - 0.48) * mix(0.68, 0.88, isPyro));
  float rimGlow = fresnel * rawEdge * rimFeather;

  // Pyro funnels/licks (fresnelPow < 1.75): roaring ragged flame tongues carved with transparent FBM holes.
  // Pyro shock rings (1.75..2.05): sleek turbulent fiery ring wisps (never thick solid donuts!).
  // High-Fresnel domes (fresnelPow >= 2.05): completely transparent interior, thin rim-only flash (alpha <= 0.35)!
  float isEnergy = step(0.5, mode);
  float isDome = smoothstep(2.05, 2.55, fresnelPow);
  float isRing = isPyro * smoothstep(1.70, 1.92, fresnelPow) * (1.0 - isDome);
  float pyroBodyVol = mix(0.46 + 0.54 * pow(1.0 - ndv * 0.62, 1.2), 0.18 + 0.82 * pow(1.0 - ndv, 1.65), isRing);
  float pyroVol = mix(pyroBodyVol, pow(1.0 - ndv, 4.0) * 0.9, isDome);
  float energyVol = mix(0.06 + 0.94 * pow(fresnel, 1.25), pow(1.0 - ndv, 4.0) * 0.85, isDome);
  float volWeight = mix(pyroVol, energyVol, isEnergy) * mix(1.0, rimFeather, 0.85);

  // 3. Sharp turbulent erosion cutouts right through flame shells (zero soft dusty tan fog!)
  float density = field * mix(0.46 + 0.54 * vMask.g, 0.24 + 0.76 * vMask.g, isPyro)
                + vMask.r * mix(0.22, 0.28, isPyro)
                + rimGlow * mix(0.16, 0.24, isEnergy)
                + filament * isPyro * 0.28;
  float thresh = mix(mix(0.26, mix(0.50, 0.56, isRing), isPyro), 1.08, erosion);
  float soft = mix(0.075, 0.085, isEnergy);
  float maskAlpha = smoothstep(thresh, thresh + soft, density);
  float seamBand = smoothstep(thresh, thresh + soft * 0.55, density)
                 * (1.0 - smoothstep(thresh + soft * 0.55, thresh + soft * 1.9, density))
                 * smoothstep(0.03, 0.16, erosion)
                 * (1.0 - isPyro); // No milky white foam outline around Pyro fire!

  float alpha = maskAlpha * boundary * volWeight * (1.0 - smoothstep(0.84, 1.0, erosion));
  // Hard cap rim-only domes at <= 0.35 so they can never form a cloudy bowl!
  alpha = mix(alpha, min(alpha, 0.35), isDome);
  if (mode > 3.5) {
    // Mode 4 (Logistics Holo): crisp spatial scanlines + hex edge cadence (smooth sin, zero strobe)
    float scan = 0.78 + 0.22 * sin(vWorldPos.y * 44.0 - uTime * 6.5);
    float hexVein = 1.0 - smoothstep(0.04, 0.12, n1.r);
    alpha = clamp(alpha * scan + hexVein * rimGlow * 0.48 * rawEdge, 0.0, 1.0);
  }
  if (alpha < 0.004) discard;

  // 4. Vivid AgX-calibrated blackbody solar fire calibrated for DoubleSide front+back stacking
  // Matches FlagshipFx's actual 0.34 * fxHeat linear luminance so overlapping walls stay deep
  // saturated fiery orange-amber -> molten gold (ZERO pastel cream/butterscotch blowout!).
  float band = clamp((density - thresh) * mix(1.0, 1.65, isPyro) + vMask.r * mix(0.24, 0.30, isPyro) + rimGlow * 0.20 + filament * isPyro * 0.28, 0.0, 1.5);
  vec3 baseCol = vColBase.rgb;
  vec3 rimCol = vColRim.rgb;
  float hdrGain = min(uLow > 0.5 ? 1.25 : 2.35, max(0.6, vColBase.w)) * (0.72 + 0.28 * uFlashScale);

  vec3 cDark = mode < 0.5
    ? vec3(0.22, 0.065, 0.0) // deep warm ochre-amber edge (matches FlagshipFx fxHeat)
    : rimCol * 0.14 + vec3(0.008, 0.014, 0.028);
  vec3 cMid = mode < 0.5
    ? vec3(0.68, 0.27, 0.0) // vivid solar orange-gold (stays below AgX desaturation knee!)
    : mix(baseCol, rimCol, 0.18) * 0.96;
  vec3 cBright = mode < 0.5
    ? vec3(1.05, 0.52, 0.0) // exact flashfire linear luminance ratio
    : mix(baseCol, rimCol, 0.48) * 1.55;
  vec3 cHot = mode < 0.5
    ? vec3(1.38, 0.84, 0.015) * (0.78 + 0.22 * uFlashScale) // radiant solar gold crest (sat >= 0.65 after AgX!)
    : mix(mix(baseCol, rimCol, 0.55), vec3(0.95, 0.99, 1.0), 0.48) * hdrGain;

  vec3 col = mix(cDark, cMid, smoothstep(0.04, 0.36, band));
  col = mix(col, cBright, smoothstep(0.38, 0.84, band));
  float ridgeFil = smoothstep(mix(0.62, 0.66, isPyro), 0.96, filament);
  float hotMask = smoothstep(mix(0.92, 1.02, isPyro), mix(1.24, 1.34, isPyro), band) * mix(0.85, 0.72, isPyro)
                + ridgeFil * (mode > 0.5 && mode < 1.5 ? 0.92 : isPyro > 0.5 ? 0.38 : 0.48)
                + seamBand * 0.75;
  if (mode > 2.5 && mode < 3.5) {
    // Cryo Voronoi crystal fracture glint
    float frostVein = (1.0 - smoothstep(0.032, 0.105, voronoi)) * rawEdge * rimFeather;
    hotMask += frostVein * 0.72;
  }
  col = mix(col, cHot, clamp(hotMask, 0.0, 1.0));
  if (mode < 0.5) col *= mix(1.0, 0.82, uLow);

  float dynCover = mix(min(0.86, cover + 0.18), cover * 0.76, smoothstep(0.22, 0.88, band));
  float outAlpha = clamp(alpha * dynCover, 0.0, 1.0);
  // Crisp additive-leaning flame blend matching FlagshipFx; dim back faces for 3D depth & zero AgX blowout.
  float pyroFace = gl_FrontFacing ? 1.0 : 0.42;
  float pyroAlpha = max(clamp(alpha * mix(0.18, 0.12, isRing) * pyroFace, 0.0, 0.22), 0.005);
  float a0 = mode < 0.5 ? pyroAlpha : outAlpha;
  vec3 outRgb = mode < 0.5
    ? vec3(0.03, 0.014, 0.003) * pyroAlpha + col * clamp(alpha * mix(0.62, 0.48, isRing) * pyroFace, 0.0, 1.0)
    : col;

  gl_FragColor = vec4(outRgb, a0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  if (mode < 0.5) {
    gl_FragColor.rgb *= gl_FragColor.a / a0;
  } else {
    gl_FragColor.rgb *= outAlpha;
    gl_FragColor.a = outAlpha;
  }
}`;

// ── Shader 2: LitVfxSolidShader ──────────────────────────────────────────────
// Directional key + hemisphere fill + sharp specular highlights on sculpted beveled normals,
// internal subsurface / Fresnel rim glow, vertex-color AO + emissive core veins.
// transparent: true preserves GeometryBuffer MRT geometry while depthWrite: true + FrontSide
// delivers true 3D self-occlusion with zero x-ray backface bleed.
const litVfxSolidVertex = /* glsl */ `
attribute vec4 aMask;
attribute vec4 aColBase;
attribute vec4 aColRim;
attribute vec4 aMatProps;
attribute vec4 aSeedStyle;
varying vec3 vWorldNormal;
varying vec3 vWorldPos;
varying vec2 vUv;
varying vec4 vMask;
varying vec4 vColBase;
varying vec4 vColRim;
varying vec4 vMatProps;
varying vec4 vSeedStyle;
${COFACTOR_GLSL}
void main(){
  vUv = uv;
  vMask = aMask;
  vColBase = aColBase;
  vColRim = aColRim;
  vMatProps = aMatProps;
  vSeedStyle = aSeedStyle;
  vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vWorldPos = worldPos.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * cofactor3(mat3(instanceMatrix)) * normal);
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}`;

const litVfxSolidFragment = /* glsl */ `
uniform sampler2D uBoonMasks;
uniform float uTime;
uniform float uFlashScale;
uniform float uLow;
varying vec3 vWorldNormal;
varying vec3 vWorldPos;
varying vec2 vUv;
varying vec4 vMask;
varying vec4 vColBase;
varying vec4 vColRim;
varying vec4 vMatProps;
varying vec4 vSeedStyle;

void main(){
  float dissolve = clamp(vColRim.w, 0.0, 1.0);
  float seed = vSeedStyle.w;

  // 1. Crisp cutout dissolve (keeps depthWrite: true artifact-free!)
  float meltBand = 0.0;
  if (dissolve > 0.005) {
    float erode = texture2D(uBoonMasks, vUv * 1.4 + vec2(seed * 0.37, seed * 0.19)).a;
    float cut = erode - (dissolve * 1.08 - 0.04);
    if (cut < 0.0) discard;
    meltBand = (1.0 - smoothstep(0.0, 0.11, cut)) * smoothstep(0.02, 0.18, dissolve);
  }

  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(cameraPosition - vWorldPos);
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float fresnel = pow(1.0 - ndv, max(1.0, vSeedStyle.x));

  // 2. Real 3-point isometric studio lighting (key + warm/cool hemisphere fill + GGX-like Blinn-Phong specular)
  vec3 Lkey = normalize(vec3(-0.46, 0.76, 0.46));
  vec3 Lrim = normalize(vec3(0.62, 0.35, -0.70));
  float ndl = max(0.0, dot(N, Lkey));
  float backRim = max(0.0, dot(N, Lrim));
  float hemi = N.y * 0.5 + 0.5;

  float rough = clamp(vMatProps.x, 0.08, 0.95);
  float metal = clamp(vMatProps.y, 0.0, 1.0);
  float sss = clamp(vMatProps.z, 0.0, 1.0);
  float coreStrength = max(0.0, vMatProps.w);

  // Sharp specular lobe catching Blender-sculpted beveled chamfers
  vec3 H = normalize(Lkey + V);
  float ndh = max(0.0, dot(N, H));
  float shininess = mix(140.0, 10.0, rough * rough);
  float specNorm = (shininess + 8.0) * 0.0397887;
  float spec = pow(ndh, shininess) * specNorm * mix(0.28, 1.0, 1.0 - rough * 0.65);
  // Subtle secondary bevel glint from vertex curvature channel (vMask.g)
  float bevelCatch = vMask.g * (0.35 + 0.65 * pow(ndh, 14.0)) * (1.0 - rough * 0.5);

  vec3 albedo = vColBase.rgb;
  vec3 accent = vColRim.rgb;
  float hdr = max(0.5, vColBase.w) * (0.66 + 0.34 * uFlashScale);
  float ao = clamp(vMask.b, 0.14, 1.0); // heavy grounded deck-contact AO

  // Diffuse + hemisphere ambient (metals keep strong specular readability on dark gunmetal/slate)
  vec3 skyCol = vec3(0.46, 0.58, 0.74);
  vec3 deckBounce = vec3(0.24, 0.20, 0.15);
  vec3 diffuse = albedo * (1.0 - metal * 0.56) * (ndl * 1.28 + mix(deckBounce, skyCol, hemi) * 0.68 + backRim * 0.28);

  // Specular tinted by albedo for metals, crisp cool-white for dielectrics/ice
  vec3 F0 = mix(vec3(0.08), max(albedo * 1.45, vec3(0.18)), metal);
  vec3 specCol = mix(F0, vec3(1.0), fresnel * 0.68) * (spec * 0.82 + bevelCatch * 0.58);

  // 3. Internal crystalline subsurface scattering (vMask.a thickness + view-through backlight)
  float wrapLight = clamp(dot(-Lkey, V) * 0.5 + 0.5, 0.0, 1.0);
  float internalDepth = sss * vMask.a * (0.35 + 0.65 * wrapLight + 0.55 * fresnel);
  vec3 sssCol = mix(albedo * 1.15, accent * 1.4, 0.58) * internalDepth * 0.75;

  // 4. Recessed emissive core veins / magma cracks / beacon slits (vMask.r)
  float isVolcanic = step(sss, 0.30) * step(1.3, coreStrength) * (1.0 - step(0.5, metal));
  float veinMask = mix(vMask.r, pow(clamp(vMask.r, 0.0, 1.0), 1.6), isVolcanic);
  float pulse = 1.0;
  if (uLow < 0.5 && vSeedStyle.z > 0.01) {
    float flow = texture2D(uBoonMasks, vUv * 1.6 + vec2(seed, -uTime * vSeedStyle.z)).g;
    pulse = 0.82 + 0.42 * flow;
  }
  vec3 emissiveTint = mix(accent, vec3(1.85, 0.65, 0.02), isVolcanic * 0.75);
  vec3 emissive = emissiveTint * (veinMask * coreStrength * pulse * hdr * 0.96);
  // Darken obsidian volcanic rock crust so molten solar cracks blaze with heavy contrast (never a tan soccer ball!).
  diffuse *= mix(1.0, 0.24, isVolcanic);
  specCol *= mix(1.0, 0.42, isVolcanic);

  // 5. Controlled Fresnel rim + hot dissolve seam (strictly localized so interiors stay deep & jewel-toned)
  vec3 rim = accent * (pow(fresnel, 1.65) * vSeedStyle.y * (0.45 + 0.55 * backRim) * hdr * 0.62);
  vec3 melt = mix(accent, vec3(1.0, 0.96, 0.88), 0.7) * (meltBand * hdr * 1.35);

  vec3 col = (diffuse + specCol) * ao + sssCol * (0.45 + 0.55 * ao) + emissive + rim + melt;

  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function createVolumetricShellMaterial(
  emptyPriorityTexture: T.Texture,
  maskTexture: T.Texture,
): T.ShaderMaterial {
  const mat = new T.ShaderMaterial({
    vertexShader: volumetricShellVertex,
    fragmentShader: volumetricShellFragment,
    uniforms: {
      uBoonMasks: { value: maskTexture },
      uTime: { value: 0 },
      uFlashScale: { value: 1 },
      uLow: { value: 0 },
    },
    transparent: true,
    depthTest: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
  });
  mat.customProgramCacheKey = () => 'vfx-volumetric-shell';
  bindPriorityMask(mat, emptyPriorityTexture, false, 1.0);
  return mat;
}

export function createLitVfxSolidMaterial(
  emptyPriorityTexture: T.Texture,
  maskTexture: T.Texture,
): T.ShaderMaterial {
  const mat = new T.ShaderMaterial({
    vertexShader: litVfxSolidVertex,
    fragmentShader: litVfxSolidFragment,
    uniforms: {
      uBoonMasks: { value: maskTexture },
      uTime: { value: 0 },
      uFlashScale: { value: 1 },
      uLow: { value: 0 },
    },
    transparent: true,
    depthTest: true,
    depthWrite: true,
    side: T.FrontSide,
    forceSinglePass: true,
    blending: T.NormalBlending,
  });
  mat.customProgramCacheKey = () => 'vfx-lit-solid';
  bindPriorityMask(mat, emptyPriorityTexture, false, 1.0);
  return mat;
}

export interface VfxMaterialPreset {
  readonly mesh: VfxMeshName;
  readonly color: number;
  readonly rimColor: number;
  readonly hdr: number;
  // Shell fields
  readonly mode?: ShellMode;
  readonly scrollU?: number;
  readonly scrollV?: number;
  readonly noiseScale?: number;
  readonly dispAmp?: number;
  readonly fresnel?: number;
  readonly cover?: number;
  // Solid fields
  readonly roughness?: number;
  readonly metallic?: number;
  readonly subsurface?: number;
  readonly emissiveCore?: number;
  readonly rimStrength?: number;
  readonly scrollSpeed?: number;
}

/** Exact blueprint material presets ready for PRs 2–4 and showcase staging. */
export const VFX_MATERIAL_PRESETS = {
  cryoCrystal: {
    mesh: 'vfx_crystal_obelisk',
    color: 0x165e9c,
    rimColor: 0x7ef2ff,
    roughness: 0.14,
    metallic: 0.05,
    subsurface: 0.92,
    emissiveCore: 0.75,
    fresnel: 2.4,
    rimStrength: 0.95,
    hdr: 2.2,
    scrollSpeed: 0.18,
  },
  cryoCluster: {
    mesh: 'vfx_crystal_cluster',
    color: 0x165e9c,
    rimColor: 0x7ef2ff,
    roughness: 0.14,
    metallic: 0.05,
    subsurface: 0.92,
    emissiveCore: 0.75,
    fresnel: 2.4,
    rimStrength: 0.95,
    hdr: 2.2,
    scrollSpeed: 0.18,
  },
  cryoShard: {
    mesh: 'vfx_ice_shard',
    color: 0x2278bd,
    rimColor: 0xb8f8ff,
    roughness: 0.12,
    metallic: 0.05,
    subsurface: 0.88,
    emissiveCore: 0.65,
    fresnel: 2.2,
    rimStrength: 0.9,
    hdr: 2.1,
    scrollSpeed: 0.1,
  },
  cryoDome: {
    mesh: 'vfx_blast_dome',
    color: 0x1b7ed6,
    rimColor: 0x7ef2ff,
    mode: ShellMode.Cryo,
    scrollU: 0.25,
    scrollV: 1.9,
    noiseScale: 1.9,
    dispAmp: 0.04,
    fresnel: 2.35,
    cover: 0.52,
    hdr: 2.15,
  },
  pyroFunnel: {
    mesh: 'vfx_flame_funnel',
    color: 0xe66800,
    rimColor: 0xffc940,
    mode: ShellMode.Pyro,
    scrollU: 0.42,
    scrollV: 2.4,
    noiseScale: 2.0,
    dispAmp: 0.095,
    fresnel: 1.45,
    cover: 0.74,
    hdr: 2.35,
  },
  pyroLick: {
    mesh: 'vfx_flame_lick',
    color: 0xeb7000,
    rimColor: 0xffcf50,
    mode: ShellMode.Pyro,
    scrollU: 0.24,
    scrollV: 2.6,
    noiseScale: 1.9,
    dispAmp: 0.08,
    fresnel: 1.35,
    cover: 0.74,
    hdr: 2.3,
  },
  pyroDome: {
    mesh: 'vfx_blast_dome',
    color: 0xd96000,
    rimColor: 0xffcb45,
    mode: ShellMode.Pyro,
    scrollU: 0.35,
    scrollV: 2.5,
    noiseScale: 2.2,
    dispAmp: 0.085,
    fresnel: 2.55,
    cover: 0.54,
    hdr: 2.3,
  },
  pyroVortex: {
    mesh: 'vfx_vortex_funnel',
    color: 0xe66800,
    rimColor: 0xffcf50,
    mode: ShellMode.Pyro,
    scrollU: 0.9,
    scrollV: 2.6,
    noiseScale: 2.2,
    dispAmp: 0.09,
    fresnel: 1.55,
    cover: 0.74,
    hdr: 2.3,
  },
  pyroMoltenCore: {
    mesh: 'vfx_molten_core',
    color: 0x261a14,
    rimColor: 0xff8c14,
    roughness: 0.42,
    metallic: 0.22,
    subsurface: 0.18,
    emissiveCore: 1.85,
    fresnel: 2.2,
    rimStrength: 0.78,
    scrollSpeed: 0.45,
    hdr: 2.5,
  },
  slagChunk: {
    mesh: 'vfx_slag_chunk',
    color: 0x3d4754,
    rimColor: 0xffa638,
    roughness: 0.36,
    metallic: 0.62,
    subsurface: 0.0,
    emissiveCore: 1.45,
    fresnel: 2.4,
    rimStrength: 0.95,
    scrollSpeed: 0.15,
    hdr: 2.2,
  },
  ordnanceWedge: {
    mesh: 'vfx_shock_wedge',
    color: 0x46627f,
    rimColor: 0xffb454,
    mode: ShellMode.Ordnance,
    scrollU: 0.15,
    scrollV: 2.8,
    noiseScale: 1.8,
    dispAmp: 0.035,
    fresnel: 1.85,
    cover: 0.62,
    hdr: 1.95,
  },
  ordnanceTorus: {
    mesh: 'vfx_shock_torus',
    color: 0x46627f,
    rimColor: 0xffa838,
    mode: ShellMode.Ordnance,
    scrollU: 0.25,
    scrollV: 2.6,
    noiseScale: 1.8,
    dispAmp: 0.035,
    fresnel: 1.9,
    cover: 0.58,
    hdr: 1.9,
  },
  ordnanceDome: {
    mesh: 'vfx_blast_dome',
    color: 0x46627f,
    rimColor: 0xffb454,
    mode: ShellMode.Ordnance,
    scrollU: 0.3,
    scrollV: 2.5,
    noiseScale: 2.0,
    dispAmp: 0.04,
    fresnel: 2.6,
    cover: 0.45,
    hdr: 2.0,
  },
  arcDome: {
    mesh: 'vfx_blast_dome',
    color: 0x6c30ff,
    rimColor: 0x38e2ff,
    mode: ShellMode.Arc,
    scrollU: 0.45,
    scrollV: 2.4,
    noiseScale: 2.0,
    dispAmp: 0.045,
    fresnel: 2.6,
    cover: 0.48,
    hdr: 2.15,
  },
  arcTorus: {
    mesh: 'vfx_shock_torus',
    color: 0x6c30ff,
    rimColor: 0x38e2ff,
    mode: ShellMode.Arc,
    scrollU: 0.55,
    scrollV: 2.4,
    noiseScale: 2.0,
    dispAmp: 0.04,
    fresnel: 1.9,
    cover: 0.58,
    hdr: 2.1,
  },
  arcInsulator: {
    mesh: 'vfx_arc_insulator',
    color: 0x38506b,
    rimColor: 0x56ecff,
    roughness: 0.30,
    metallic: 0.64,
    subsurface: 0.15,
    emissiveCore: 2.0,
    fresnel: 2.1,
    rimStrength: 1.15,
    scrollSpeed: 0.6,
    hdr: 2.4,
  },
  logisticsShield: {
    mesh: 'vfx_shield_baffle',
    color: 0x10b88c,
    rimColor: 0x52ffcf,
    mode: ShellMode.Logistics,
    scrollU: 0.18,
    scrollV: 1.4,
    noiseScale: 1.5,
    dispAmp: 0.02,
    fresnel: 1.8,
    cover: 0.72,
    hdr: 1.95,
  },
  logisticsSlash: {
    mesh: 'vfx_slash_crescent',
    color: 0x10b88c,
    rimColor: 0x52ffcf,
    mode: ShellMode.Logistics,
    scrollU: 0.6,
    scrollV: 1.6,
    noiseScale: 1.6,
    dispAmp: 0.025,
    fresnel: 1.75,
    cover: 0.76,
    hdr: 1.95,
  },
  logisticsBeacon: {
    mesh: 'vfx_holo_beacon',
    color: 0x2f4d59,
    rimColor: 0x42ffd0,
    roughness: 0.32,
    metallic: 0.68,
    subsurface: 0.38,
    emissiveCore: 1.75,
    fresnel: 2.1,
    rimStrength: 0.98,
    scrollSpeed: 0.3,
    hdr: 2.25,
  },
} as const satisfies Record<string, VfxMaterialPreset>;
