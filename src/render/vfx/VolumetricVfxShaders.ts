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

  // 2. View-dependent cel-graphic Fresnel + sharp silhouette (zero blurry low-poly fog!)
  vec3 N = normalize(gl_FrontFacing ? vWorldNormal : -vWorldNormal);
  vec3 V = normalize(cameraPosition - vWorldPos);
  float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
  float fresnel = pow(1.0 - ndv, fresnelPow);
  float rawEdge = smoothstep(0.06, mix(0.32, 0.28, isPyro), vMask.b);
  // Aggressive FBM edge erosion carves hooked Hades II graphic tongues instead of flat rings.
  float edgeField = vMask.b + (field - 0.48) * mix(0.72, 0.92, isPyro);
  float edgeAa = max(0.014, fwidth(edgeField) * 1.35);
  float boundary = rawEdge * smoothstep(mix(0.34, 0.38, isPyro) - edgeAa, mix(0.34, 0.38, isPyro) + edgeAa, edgeField);
  float rimGlow = fresnel * rawEdge;

  float isEnergy = step(0.5, mode);
  float isDome = smoothstep(2.05, 2.55, fresnelPow);
  float isRing = isPyro * smoothstep(1.70, 1.92, fresnelPow) * (1.0 - isDome);

  // 3. Hard screen-space AA negative-space cutouts right through 3D shells!
  float density = field * mix(0.48 + 0.52 * vMask.g, 0.28 + 0.72 * vMask.g, isPyro)
                + vMask.r * mix(0.24, 0.30, isPyro)
                + rimGlow * mix(0.18, 0.26, isEnergy)
                + filament * isPyro * 0.28;
  float thresh = mix(mix(0.36, mix(0.50, 0.56, isRing), isPyro), 1.08, erosion);
  float aa = max(0.014, fwidth(density) * 1.35);
  float maskAlpha = smoothstep(thresh - aa, thresh + aa, density);

  // Rim-only domes keep transparent interiors so actors stay crisp inside!
  float domeBand = isDome > 0.5 ? mix(1.0, smoothstep(0.34, 0.14, ndv), isDome) : 1.0;
  float alpha = maskAlpha * boundary * domeBand * (1.0 - smoothstep(0.84, 1.0, erosion));
  if (mode > 3.5) {
    // Mode 4 (Logistics Holo): crisp spatial scanlines + hex edge cadence (smooth sin, zero strobe)
    float scan = 0.80 + 0.20 * sin(vWorldPos.y * 44.0 - uTime * 6.5);
    float hexVein = 1.0 - smoothstep(0.04, 0.10, n1.r);
    alpha = clamp(alpha * scan + hexVein * rimGlow * 0.52 * rawEdge, 0.0, 1.0);
  }
  if (alpha < 0.004) discard;

  // 4. Hard quantized 3-band cel color ramp + division-matched dark ink silhouette & cutout borders!
  float band = clamp((density - thresh) * mix(1.35, 1.95, isPyro) + vMask.r * 0.28 + rimGlow * 0.22 + filament * isPyro * 0.30, 0.0, 1.5);
  vec3 baseCol = vColBase.rgb;
  vec3 rimCol = vColRim.rgb;
  float hdrGain = min(uLow > 0.5 ? 1.25 : 2.35, max(0.7, vColBase.w)) * (0.72 + 0.28 * uFlashScale);

  vec3 cInk = mode < 0.5 ? vec3(0.020, 0.008, 0.003)     // Pyro charred espresso #28170E
            : mode < 1.5 ? vec3(0.014, 0.005, 0.056)     // Arc deep indigo #1e0a3c
            : mode < 2.5 ? vec3(0.009, 0.010, 0.014)     // Ordnance gunmetal #18191E
            : mode < 3.5 ? vec3(0.002, 0.012, 0.048)     // Cryo deep navy #061D40
                         : vec3(0.002, 0.016, 0.012);    // Logistics deep pine

  vec3 cDeep = mode < 0.5 ? vec3(0.68, 0.16, 0.003)
             : mode < 1.5 ? vec3(0.09, 0.02, 0.36)
             : mode < 2.5 ? vec3(0.11, 0.12, 0.15)
             : mode < 3.5 ? vec3(0.004, 0.11, 0.52)
                          : vec3(0.01, 0.34, 0.24);

  vec3 cMid = mode < 0.5 ? vec3(1.38, 0.62, 0.008)
            : mode < 1.5 ? vec3(0.42, 0.12, 1.32)
            : mode < 2.5 ? vec3(1.12, 0.68, 0.10)
            : mode < 3.5 ? vec3(0.02, 0.72, 1.38)
                         : vec3(0.04, 0.92, 0.68);

  vec3 cHot = mode < 0.5 ? vec3(1.65, 1.18, 0.20) * (0.82 + 0.18 * uFlashScale)
            : mix(mix(baseCol, rimCol, 0.52), vec3(0.96, 0.99, 1.0), 0.62) * (0.95 + 0.28 * hdrGain);

  float ridgeFil = smoothstep(mix(0.62, 0.68, isPyro), 0.88, filament);
  float frostVein = (mode > 2.5 && mode < 3.5) ? (1.0 - smoothstep(0.030, 0.085, voronoi)) * rawEdge : 0.0;

  float bAa = max(0.018, fwidth(band) * 1.4);
  float stepMid = smoothstep(0.24 - bAa, 0.24 + bAa, band);
  float stepHot = smoothstep(0.78 - bAa, 0.78 + bAa, band);

  vec3 col = mix(cDeep, cMid, stepMid);
  col = mix(col, cHot, clamp(stepHot + ridgeFil * (mode > 0.5 && mode < 1.5 ? 0.95 : 0.52) + frostVein * 0.78, 0.0, 1.0));
  if (!gl_FrontFacing) col *= 0.68; // graphic 3D depth separation on back shells

  // Crisp outer Fresnel dark-ink silhouette + dark ink seam hugging every negative-space cutout!
  float inkRim = smoothstep(0.42, 0.22, ndv) * (1.0 - isDome * 0.40);
  float cutoutInk = maskAlpha * (1.0 - smoothstep(thresh + 0.055, thresh + 0.090, density));
  float inkMask = clamp(max(inkRim * 0.95, cutoutInk * 0.90), 0.0, 1.0);
  col = mix(col, cInk, inkMask * (1.0 - stepHot * 0.40));
  if (mode < 0.5) col *= mix(1.0, 0.86, uLow);

  float outAlpha = clamp(alpha * mix(0.88, 0.68, isDome) * (0.50 + 0.50 * cover), 0.0, 0.96);
  gl_FragColor = vec4(col, outAlpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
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

  // Quantized 2-step cel ramp matching Containment's GraphicSurface.ts grammar!
  float celLit = 0.28 + 0.44 * smoothstep(0.24, 0.29, ndl) + 0.28 * smoothstep(0.66, 0.71, ndl);
  float celSpec = smoothstep(0.45, 0.55, spec * 0.82 + bevelCatch * 0.65);

  vec3 skyCol = vec3(0.46, 0.58, 0.74);
  vec3 deckBounce = vec3(0.24, 0.20, 0.15);
  vec3 diffuse = albedo * (1.0 - metal * 0.52) * (celLit * 1.25 + mix(deckBounce, skyCol, hemi) * 0.42 + backRim * 0.20);

  // Crisp cel-faceted specular glint (sapphire-white on crystals, tungsten-tinted on ordnance slabs)
  vec3 F0 = mix(vec3(0.10), max(albedo * 1.45, vec3(0.22)), metal);
  vec3 specCol = mix(F0, mix(vec3(1.0), accent, 0.35), fresnel * 0.65) * (celSpec * 0.78 + bevelCatch * 0.46);

  // 3. Internal crystalline subsurface scattering (vMask.a thickness + view-through backlight)
  float wrapLight = clamp(dot(-Lkey, V) * 0.5 + 0.5, 0.0, 1.0);
  float internalDepth = sss * vMask.a * (0.35 + 0.65 * wrapLight + 0.55 * fresnel);
  vec3 sssCol = mix(albedo * 1.15, accent * 1.45, 0.62) * internalDepth * 0.82;

  // 4. Recessed emissive core veins / glowing tungsten fracture edges (vMask.r)
  float isVolcanic = step(sss, 0.30) * step(1.3, coreStrength) * (1.0 - step(0.5, metal));
  float veinMask = mix(smoothstep(0.38, 0.65, vMask.r), pow(clamp(vMask.r, 0.0, 1.0), 3.0), isVolcanic);
  float pulse = 1.0;
  if (uLow < 0.5 && vSeedStyle.z > 0.01) {
    float flow = texture2D(uBoonMasks, vUv * 1.6 + vec2(seed, -uTime * vSeedStyle.z)).g;
    pulse = 0.82 + 0.42 * flow;
  }
  // Sharp fracture-edge glow for Ordnance metal slabs (vMask.g bevel edges glow hot tungsten-gold!)
  float fractureRim = metal * smoothstep(0.60, 0.76, vMask.g) * coreStrength * 0.82;
  vec3 emissiveTint = mix(accent, vec3(1.95, 0.72, 0.03), isVolcanic * 0.78);
  vec3 emissive = emissiveTint * ((veinMask * coreStrength * pulse * 0.62 + fractureRim) * hdr);
  // Darken obsidian volcanic rock crust so molten solar cracks blaze with heavy contrast.
  diffuse *= mix(1.0, 0.16, isVolcanic);
  specCol *= mix(1.0, 0.36, isVolcanic);

  // 5. Controlled cel-rim + hot dissolve seam + crisp dark-ink outer Fresnel silhouette!
  float rimStep = smoothstep(0.42, 0.58, pow(fresnel, 1.40));
  vec3 rim = accent * (rimStep * vSeedStyle.y * (0.45 + 0.55 * backRim) * hdr * 0.78);
  vec3 melt = mix(accent, vec3(1.0, 0.96, 0.88), 0.7) * (meltBand * hdr * 1.35);

  vec3 col = (diffuse + specCol) * ao + sssCol * (0.48 + 0.52 * ao) + emissive + rim + melt;
  // Crisp outer Fresnel dark-ink outline unifying 3D VFX solids with Containment's inked actors!
  vec3 solidInkCol = mix(vec3(0.005, 0.006, 0.010), accent * 0.06, 0.32);
  float solidInk = smoothstep(0.36, 0.18, ndv);
  col = mix(col, solidInkCol, solidInk * 0.96 * (1.0 - smoothstep(0.95, 1.45, fractureRim)));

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
    blending: T.NormalBlending,
  });
  mat.customProgramCacheKey = () => 'vfx-cel-graphic-shell';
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
