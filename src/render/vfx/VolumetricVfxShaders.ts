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
  vec2 scaleUv = vUv * vec2(vFlow.z, vFlow.z * 0.92);
  vec2 drift = vec2(vFlow.w * 0.73 + uTime * vFlow.x, vFlow.w * 0.41 - uTime * vFlow.y);
  vec4 n1 = texture2D(uBoonMasks, scaleUv + drift);
  float field;
  float filament;
  if (uLow < 0.5) {
    vec2 warp = vec2(n1.g - 0.5, n1.b - 0.5) * 0.24;
    vec4 n2 = texture2D(uBoonMasks, scaleUv * vec2(1.9, 2.2) + drift * 1.45 + warp);
    field = n1.a * 0.42 + n2.g * 0.36 + n2.a * 0.22;
    filament = max(n1.b * 0.62, n2.b * 0.98);
  } else {
    field = n1.a * 0.58 + n1.g * 0.42;
    filament = n1.b * 0.85;
  }

  // 2. View-dependent volumetric Fresnel + organic boundary softening (zero hard polygon rims)
  vec3 N = normalize(gl_FrontFacing ? vWorldNormal : -vWorldNormal);
  vec3 V = normalize(cameraPosition - vWorldPos);
  float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
  float fresnel = pow(1.0 - ndv, fresnelPow);
  float rawEdge = smoothstep(0.02, 0.32, vMask.b);
  float boundary = rawEdge * smoothstep(0.06, 0.46, vMask.b + (field - 0.42) * 0.48);
  float rimGlow = fresnel * rawEdge;

  // Fire/plumes (mode 0) stay dense in body & wispy at edges like real volumetric gas;
  // Energy domes/shockwaves/shields (modes 1..4) stay hollow-center with luminous Fresnel walls.
  float isEnergy = step(0.5, mode);
  float volWeight = mix(0.28 + 0.72 * pow(ndv, 0.62), 0.14 + 0.86 * pow(fresnel, 0.85), isEnergy);

  // 3. Continuous noise erosion active even at erosion=0 so shells always read turbulent & volumetric
  float density = field * (0.48 + 0.52 * vMask.g) + vMask.r * 0.24 + rimGlow * (0.08 + 0.26 * isEnergy);
  float thresh = mix(0.24, 1.06, erosion);
  float soft = mix(0.18, 0.10, isEnergy);
  float maskAlpha = smoothstep(thresh, thresh + soft, density);
  float seamBand = smoothstep(thresh, thresh + soft * 0.55, density)
                 * (1.0 - smoothstep(thresh + soft * 0.55, thresh + soft * 1.9, density))
                 * smoothstep(0.04, 0.20, erosion);

  float alpha = maskAlpha * boundary * volWeight * (1.0 - smoothstep(0.84, 1.0, erosion));
  if (mode > 3.5) {
    // Mode 4 (Logistics Holo): crisp spatial scanlines + hex edge cadence (smooth sin, zero strobe)
    float scan = 0.78 + 0.22 * sin(vWorldPos.y * 44.0 - uTime * 6.5);
    float hexVein = 1.0 - smoothstep(0.04, 0.12, n1.r);
    alpha = clamp(alpha * scan + hexVein * rimGlow * 0.48 * rawEdge, 0.0, 1.0);
  }
  if (alpha < 0.004) discard;

  // 4. High-contrast 4-stop AgX-calibrated color ramp (GravityWellShader principle: rich chroma + narrow HDR core)
  float band = clamp((density - thresh) * 0.88 + vMask.r * 0.26 + rimGlow * (0.18 + 0.34 * isEnergy), 0.0, 1.4);
  vec3 baseCol = vColBase.rgb;
  vec3 rimCol = vColRim.rgb;
  float hdrGain = min(uLow > 0.5 ? 1.25 : 2.25, max(0.6, vColBase.w)) * (0.68 + 0.32 * uFlashScale);

  // Deep grounded shadow stop kills milky pastel washout against warm decks
  vec3 cDark = mode < 0.5
    ? vec3(0.035, 0.012, 0.003) // deep charred ochre-amber smoke (never hostile crimson)
    : rimCol * 0.12 + vec3(0.008, 0.012, 0.022);
  // Saturated midtone holds strong division hue right across the body
  vec3 cMid = mode < 0.5
    ? baseCol * 0.88
    : mix(baseCol, rimCol, 0.18) * 0.92;
  // Luminous chromatic band (pyro warms to molten solar gold, never beige-white)
  vec3 cBright = mode < 0.5
    ? mix(baseCol * 1.35, vec3(1.0, 0.72, 0.12), 0.52) * 1.48
    : mix(baseCol, rimCol, 0.48) * 1.52;
  // Narrow white-kissed HDR crest strictly on top ~12% filaments/leading lip/sublimation seam
  vec3 cHot = mode < 0.5
    ? mix(vec3(1.0, 0.78, 0.22), vec3(1.0, 0.96, 0.82), 0.42) * hdrGain
    : mix(mix(baseCol, rimCol, 0.55), vec3(0.95, 0.99, 1.0), 0.44) * hdrGain;

  vec3 col = mix(cDark, cMid, smoothstep(0.06, 0.38, band));
  col = mix(col, cBright, smoothstep(0.42, 0.82, band));
  float ridgeFil = smoothstep(0.62, 0.95, filament);
  float hotMask = smoothstep(0.92, 1.24, band) * 0.72
                + ridgeFil * (mode > 0.5 && mode < 1.5 ? 0.92 : 0.48)
                + seamBand * 0.75;
  if (mode > 2.5 && mode < 3.5) {
    // Cryo Voronoi crystal fracture glint
    float frostVein = (1.0 - smoothstep(0.035, 0.11, n1.r)) * rawEdge;
    hotMask += frostVein * 0.62;
  }
  col = mix(col, cHot, clamp(hotMask, 0.0, 1.0));

  // Cool outer fringes get higher extinction cover (rich depth); luminous filaments stay translucent
  float dynCover = mix(min(0.90, cover + 0.22), cover * 0.85, smoothstep(0.22, 0.88, band));
  float outAlpha = clamp(alpha * dynCover, 0.0, 1.0);

  gl_FragColor = vec4(col, outAlpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  // True premultiplied-alpha compositing prevents additive whiteout on warm beige decks.
  gl_FragColor.rgb *= outAlpha;
  gl_FragColor.a = outAlpha;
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
  float pulse = 1.0;
  if (uLow < 0.5 && vSeedStyle.z > 0.01) {
    float flow = texture2D(uBoonMasks, vUv * 1.6 + vec2(seed, -uTime * vSeedStyle.z)).g;
    pulse = 0.82 + 0.42 * flow;
  }
  vec3 emissive = accent * (vMask.r * coreStrength * pulse * hdr * 0.88);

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
    noiseScale: 1.8,
    dispAmp: 0.04,
    fresnel: 1.95,
    cover: 0.68,
    hdr: 2.05,
  },
  pyroFunnel: {
    mesh: 'vfx_flame_funnel',
    color: 0xe66800,
    rimColor: 0xffb833,
    mode: ShellMode.Pyro,
    scrollU: 0.35,
    scrollV: 2.1,
    noiseScale: 1.6,
    dispAmp: 0.08,
    fresnel: 1.5,
    cover: 0.82,
    hdr: 2.1,
  },
  pyroLick: {
    mesh: 'vfx_flame_lick',
    color: 0xe66800,
    rimColor: 0xffb833,
    mode: ShellMode.Pyro,
    scrollU: 0.2,
    scrollV: 2.4,
    noiseScale: 1.7,
    dispAmp: 0.06,
    fresnel: 1.5,
    cover: 0.84,
    hdr: 2.1,
  },
  pyroDome: {
    mesh: 'vfx_blast_dome',
    color: 0xd95800,
    rimColor: 0xffb833,
    mode: ShellMode.Pyro,
    scrollU: 0.3,
    scrollV: 2.2,
    noiseScale: 1.7,
    dispAmp: 0.06,
    fresnel: 1.6,
    cover: 0.78,
    hdr: 2.05,
  },
  pyroVortex: {
    mesh: 'vfx_vortex_funnel',
    color: 0xe66800,
    rimColor: 0xffb833,
    mode: ShellMode.Pyro,
    scrollU: 0.8,
    scrollV: 2.5,
    noiseScale: 1.9,
    dispAmp: 0.07,
    fresnel: 1.6,
    cover: 0.80,
    hdr: 2.1,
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
    color: 0x6c8eb2,
    rimColor: 0xffb454,
    mode: ShellMode.Ordnance,
    scrollU: 0.15,
    scrollV: 2.8,
    noiseScale: 1.8,
    dispAmp: 0.04,
    fresnel: 1.85,
    cover: 0.76,
    hdr: 2.05,
  },
  ordnanceTorus: {
    mesh: 'vfx_shock_torus',
    color: 0x6c8eb2,
    rimColor: 0xffa838,
    mode: ShellMode.Ordnance,
    scrollU: 0.25,
    scrollV: 2.6,
    noiseScale: 1.8,
    dispAmp: 0.04,
    fresnel: 1.9,
    cover: 0.74,
    hdr: 2.0,
  },
  arcDome: {
    mesh: 'vfx_blast_dome',
    color: 0x7038ff,
    rimColor: 0x38e2ff,
    mode: ShellMode.Arc,
    scrollU: 0.45,
    scrollV: 2.4,
    noiseScale: 2.0,
    dispAmp: 0.05,
    fresnel: 1.85,
    cover: 0.72,
    hdr: 2.1,
  },
  arcTorus: {
    mesh: 'vfx_shock_torus',
    color: 0x7038ff,
    rimColor: 0x38e2ff,
    mode: ShellMode.Arc,
    scrollU: 0.55,
    scrollV: 2.4,
    noiseScale: 2.0,
    dispAmp: 0.05,
    fresnel: 1.9,
    cover: 0.72,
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
