import * as T from 'three';
import { bindPriorityMask } from '../../abilities/PriorityMask';
import { submitInstances, uploadPrefix } from '../../InstanceUploads';
import { coreGain, midGain, VFX_PALETTE, type VfxPaletteId } from './VfxPalette';
import { hash1 } from './VfxMotion';

export const enum StampKind {
  ImpactStar = 0,
  ShockCrescent = 1,
  ShockRing = 2,
  FlameLick = 3,
  SmokePuff = 4,
  FrostHex = 5,
  ScorchCrack = 6,
  ElectricBurst = 7,
  MuzzleFlare = 8,
  TacticalZone = 9,
  GravityVortex = 10,
  AcidSplash = 11,
  ReticleMarker = 12,
  HealPulse = 13,
}

export const enum StampOrient {
  Billboard = 0,
  Deck = 1,
  /** Camera-yawed upright card slightly pitched back so 28° top-down reads full height. */
  Upright = 2,
}

export interface StampSpawn {
  kind: StampKind;
  palette: VfxPaletteId;
  x: number;
  y: number;
  z: number;
  scale0: number;
  scale1: number;
  life: number;
  orient?: StampOrient;
  rotation?: number;
  spin?: number;
  vx?: number;
  vy?: number;
  vz?: number;
  /** Initial aspect ratio (width / height). Default 1. */
  aspect?: number;
  /** Pop overshoot multiplier (> 1 adds crisp snap). Default 0 (linear scale0->scale1). */
  overshoot?: number;
  /** Erosion start normalized age (0..0.95). Default 0.32. */
  erodeStart?: number;
  /** Ink contour thickness in SDF space. Default 0.09. */
  inkWidth?: number;
  /** Optional deterministic shape seed. */
  seed?: number;
  /** Optional HDR intensity multiplier. Default 1. */
  hdr?: number;
  /** Optional start delay in seconds. Default 0. */
  delay?: number;
  /** Optional custom linear colors overriding palette mid/core. */
  midRgb?: readonly [number, number, number];
  coreRgb?: readonly [number, number, number];
  inkRgb?: readonly [number, number, number];
}

const HIGH_CAP = 768;
const LOW_CAP = 200;

const VERTEX_SHADER = /* glsl */ `
attribute vec4 aMeta;
attribute vec4 aShape;
attribute vec3 aInk;
attribute vec3 aMid;
attribute vec3 aCore;

varying vec2 vUv;
varying vec4 vMeta;
varying vec4 vShape;
varying vec3 vInk;
varying vec3 vMid;
varying vec3 vCore;

void main(){
  vUv = uv;
  vMeta = aMeta;
  vShape = aShape;
  vInk = aInk;
  vMid = aMid;
  vCore = aCore;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}
`;

const FRAGMENT_SHADER = /* glsl */ `
uniform float uTime;
uniform float uFlashScale;
uniform float uHdrCap;

varying vec2 vUv;
varying vec4 vMeta;
varying vec4 vShape;
varying vec3 vInk;
varying vec3 vMid;
varying vec3 vCore;

float sHash(vec2 p){
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float sRot(vec2 p, float a){
  return atan(p.y, p.x) + a;
}

float sdSegment(vec2 p, vec2 a, vec2 b){
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(1e-5, dot(ba, ba)), 0.0, 1.0);
  return length(pa - ba * h);
}

float sdHex(vec2 p, float r){
  const vec3 k = vec3(-0.866025404, 0.5, 0.577350269);
  p = abs(p);
  p -= 2.0 * min(dot(k.xy, p), 0.0) * k.xy;
  p -= vec2(clamp(p.x, -k.z * r, k.z * r), r);
  return length(p) * sign(p.y);
}

// Returns vec2(bodyMask, coreMask) in crisp graphic SDF space, where:
//   d < 0 is inside the shape, d > 0 is outside.
//   coreVal > 0 selects the blazing kinetic inner core.
void evalStamp(float kind, vec2 p, float t, float seed, float erode, out float sd, out float coreMask, out float midMask){
  float r = length(p);
  float a = atan(p.y, p.x);
  sd = 1.0;
  coreMask = 0.0;
  midMask = 0.0;

  if(kind < 0.5){
    // 0: ImpactStar — razor 4/6-point graphic hit-flash star (sharp needle spikes, never floral!)
    float spikes = seed > 0.5 ? 6.0 : 4.0;
    float ca = abs(cos(a * spikes * 0.5 + seed * 6.2831));
    float pinch = pow(ca, seed > 0.5 ? 6.5 : 5.2);
    float rad = mix(0.08, 0.96, pinch) * (1.0 - erode * 0.62);
    float secondary = pow(abs(sin(a * spikes * 0.5 + seed * 6.2831)), 9.0) * 0.52 * (1.0 - erode);
    sd = r - max(rad, secondary);
    coreMask = 1.0 - smoothstep(0.0, 0.03, r - mix(0.05, 0.48, pinch) * (1.0 - erode * 0.72));
    midMask = 1.0;
  } else if(kind < 1.5){
    // 1: ShockCrescent — bold directional sweeping crescent arc (+X forward)
    float shift = 0.24 + erode * 0.26;
    float outer = length(vec2(p.x + 0.06, p.y * 0.94)) - 0.88;
    float inner = length(vec2(p.x + shift, p.y * 1.18)) - 0.72;
    float frontCut = -(p.x + 0.36);
    float tail = abs(a) - mix(1.55, 0.62, erode);
    sd = max(max(outer, -inner), max(frontCut, tail * 0.28));
    float spine = max(outer + 0.11, -inner + 0.08);
    coreMask = step(spine, 0.0) * step(p.x, 0.88) * step(-0.15, p.x);
    midMask = 1.0;
  } else if(kind < 2.5){
    // 2: ShockRing — crisp slim segmented expanding ring with clean hollow interior
    float ringR = 0.74 + t * 0.14;
    float thick = mix(0.095, 0.028, erode);
    float seg = abs(sin(a * 4.0 + seed * 6.2831));
    float gap = step(0.16 + erode * 0.54, seg);
    sd = abs(r - ringR) - thick * mix(0.62, 1.1, seg);
    if(gap < 0.5) sd = 0.4;
    coreMask = 1.0 - smoothstep(0.0, 0.018, abs(r - ringR) - thick * 0.36);
    midMask = 1.0;
  } else if(kind < 3.5){
    // 3: FlameLick — sculpted hooked calligraphic flame tongue (bottom=-Y, tip=+Y)
    float h = clamp((p.y + 0.85) / 1.72, 0.0, 1.0);
    float hook = sin(h * 4.2 + seed * 6.2831 - t * 3.0) * 0.22 * h;
    float bodyW = mix(0.46, 0.03, pow(h, 0.82)) * (0.85 + 0.25 * sin(h * 7.5 + seed * 4.0));
    float bite = length(vec2(p.x - hook - bodyW * 0.82, (h - 0.52) * 2.1));
    float mainD = abs(p.x - hook) - bodyW;
    float baseCap = max(0.0, -p.y - 0.72) + max(0.0, p.y - 0.88);
    sd = max(mainD, max(baseCap - 0.02, 0.22 - bite));
    sd += erode * (0.34 * h + 0.16 * sHash(floor(p * 7.0 + seed)));
    coreMask = step(abs(p.x - hook * 0.7), bodyW * 0.46) * step(h, 0.68 * (1.0 - erode * 0.65)) * step(0.06, h);
    midMask = 1.0;
  } else if(kind < 4.5){
    // 4: SmokePuff — snappy light comic puff shrinking cleanly via scalloped cutout (zero dark ring!)
    float shrink = 1.0 - erode * 0.42;
    float c0 = length(p - vec2(0.0, 0.15 * shrink)) - 0.48 * shrink;
    float c1 = length(p - vec2(-0.34 * shrink, -0.10 * shrink)) - 0.38 * shrink;
    float c2 = length(p - vec2(0.34 * shrink, -0.09 * shrink)) - 0.36 * shrink;
    float c3 = length(p - vec2(0.05 * shrink, -0.18 * shrink)) - 0.34 * shrink;
    float lobes = min(min(c0, c1), min(c2, c3));
    float nibble = length(p - vec2(0.14 * sin(seed * 6.28), 0.04)) - erode * 0.56;
    sd = max(lobes + erode * 0.28, -nibble * step(erode, 0.85));
    if(erode > 0.88) sd = 0.5;
    // Two-tone comic puff highlight on upper-left lobe
    coreMask = step(length(p - vec2(-0.16 * shrink, 0.24 * shrink)), 0.28 * shrink);
    midMask = step(p.y + 0.08 * p.x, 0.26);
  } else if(kind < 5.5){
    // 5: FrostHex — faceted 6-point crystal hex fracture
    float hex = sdHex(p, 0.68 - erode * 0.18);
    float spokes = 1.0;
    for(int i = 0; i < 3; i++){
      float ang = float(i) * 1.0471975 + seed * 0.5;
      vec2 dir = vec2(cos(ang), sin(ang));
      spokes = min(spokes, sdSegment(p, -dir * 0.92, dir * 0.92) - mix(0.095, 0.025, erode));
    }
    float notch = step(erode * 0.7, abs(fract(a * 0.9549) - 0.5) * 2.0);
    sd = min(hex, spokes);
    if(erode > 0.2 && notch < 0.5) sd = max(sd, 0.08 - r * 0.02);
    float innerHex = sdHex(p, 0.34);
    coreMask = step(min(innerHex, spokes + 0.045), 0.0);
    midMask = 1.0;
  } else if(kind < 6.5){
    // 6: ScorchCrack — sharp piecewise-linear angular blast crater fissures (zero wavy tentacles!)
    float sectors = 7.0;
    float sectorW = 6.2831853 / sectors;
    float angQ = floor((a + 3.14159265) / sectorW);
    float j = sHash(vec2(angQ, floor(seed * 19.0)));
    float localA = mod(a + 3.14159265, sectorW) - sectorW * 0.5;
    // Sharp triangular zig-zag fissure path
    float zig = (abs(fract(r * 3.2 + j * 4.7) - 0.5) - 0.25) * 0.34;
    float widthTap = max(0.006, (0.048 - r * 0.042)) * (1.0 - erode * 0.72);
    float ray = abs(localA - zig) * r - widthTap;
    // Secondary short hairline branch
    float bRay = abs(localA + zig * 1.15 - 0.24) * r - widthTap * 0.65;
    float reach = 0.44 + j * 0.48;
    float crackMain = max(ray, r - reach);
    float crackBranch = max(bRay, max(0.22 - r, r - reach * 0.68));
    // Faceted dark blast pit center
    float pit = sdHex(p * (1.0 + 0.18 * sin(a * 3.0 + seed * 6.28)), 0.22 * (1.0 - erode * 0.35));
    sd = min(pit, min(crackMain, crackBranch));
    coreMask = step(pit, -0.09) * (1.0 - erode);
    midMask = 0.42;
  } else if(kind < 7.5){
    // 7: ElectricBurst — stepped 24Hz zig-zag starburst
    float stepT = floor(uTime * 24.0) * 0.71 + seed * 13.3;
    float sector = floor((a + 3.14159265) / 0.628318);
    float amp = mix(0.45, 0.96, sHash(vec2(sector, stepT)));
    float tooth = abs(fract((a + 3.14159265) / 0.628318) - 0.5) * 2.0;
    float rad = mix(0.26, amp, tooth) * (1.0 - erode * 0.55);
    sd = r - rad;
    float innerHole = r - erode * 0.34;
    if(erode > 0.35) sd = max(sd, -innerHole);
    coreMask = step(r, rad * 0.58);
    midMask = 1.0;
  } else if(kind < 8.5){
    // 8: MuzzleFlare — crisp 3-pronged directional weapon flash (+X forward)
    vec2 q = p - vec2(-0.56, 0.0);
    // Main forward spear
    float forwardW = max(0.0, (1.0 - clamp(q.x / 1.48, 0.0, 1.0))) * 0.30 + 0.01;
    float mainRay = max(abs(q.y) - forwardW, max(-q.x - 0.05, q.x - 1.46));
    // Two swept side fins
    vec2 f1 = vec2(q.x * 0.78 - q.y * 0.62, q.x * 0.62 + q.y * 0.78);
    vec2 f2 = vec2(q.x * 0.78 + q.y * 0.62, -q.x * 0.62 + q.y * 0.78);
    float wSide = max(0.0, (1.0 - clamp(f1.x / 0.88, 0.0, 1.0))) * 0.16;
    float side1 = max(abs(f1.y) - wSide, max(-f1.x, f1.x - 0.84));
    float wSide2 = max(0.0, (1.0 - clamp(f2.x / 0.88, 0.0, 1.0))) * 0.16;
    float side2 = max(abs(f2.y) - wSide2, max(-f2.x, f2.x - 0.84));
    // Rear star kick
    float kick = length(vec2(q.x * 1.4, q.y * 0.9)) - 0.30;
    sd = min(min(mainRay, kick), min(side1, side2)) + erode * 0.24;
    coreMask = step(max(abs(q.y) - forwardW * 0.50, max(-q.x + 0.02, q.x - 0.92)), 0.0) + step(length(q - vec2(0.12, 0.0)), 0.18);
    coreMask = min(1.0, coreMask);
    midMask = 1.0;
  } else if(kind < 9.5){
    // 9: TacticalZone — crisp slim segmented deck perimeter with corner chevrons and hollow interior
    float ringD = abs(r - 0.84) - 0.036;
    float rotA = a + uTime * 0.35 + seed * 6.2831;
    float dash = step(0.28, abs(sin(rotA * 3.0)));
    float seg = dash > 0.5 ? ringD : 0.4;
    // 4 crisp corner chevrons
    vec2 ap = abs(p);
    float chev = sdSegment(ap, vec2(0.60, 0.80), vec2(0.80, 0.80));
    chev = min(chev, sdSegment(ap, vec2(0.80, 0.60), vec2(0.80, 0.80)));
    chev -= 0.030;
    sd = min(seg, chev) + erode * 0.06;
    coreMask = step(chev, -0.006);
    midMask = 1.0;
  } else if(kind < 10.5){
    // 10: GravityVortex — inward-spiraling graphic accretion arcs
    float spiral = sin(a * 3.0 + log(max(0.06, r)) * 6.5 + uTime * 7.5 + seed * 6.28);
    float arm = abs(spiral) - 0.38;
    float band = max(arm * 0.26, max(r - 0.92, 0.16 - r));
    float ring = abs(r - 0.22) - 0.05;
    sd = min(band, ring) + erode * 0.22;
    coreMask = step(r, 0.26) * step(0.12, r);
    midMask = 1.0;
  } else if(kind < 11.5){
    // 11: AcidSplash — hostile chartreuse organic splatter
    float wobble = 0.22 * sin(a * 5.0 + seed * 6.28) + 0.13 * cos(a * 9.0 - seed * 3.1);
    float body = r - (0.64 + wobble);
    float drop1 = length(p - vec2(cos(seed * 6.28) * 0.78, sin(seed * 6.28) * 0.78)) - 0.15;
    float drop2 = length(p - vec2(cos(seed * 6.28 + 2.4) * 0.80, sin(seed * 6.28 + 2.4) * 0.80)) - 0.12;
    sd = min(body, min(drop1, drop2)) + erode * 0.28;
    coreMask = step(body, -0.26);
    midMask = 1.0;
  } else if(kind < 12.5){
    // 12: ReticleMarker — crisp tactical lock-on corner brackets
    vec2 ap = abs(p);
    float b1 = sdSegment(ap, vec2(0.40, 0.72), vec2(0.72, 0.72));
    float b2 = sdSegment(ap, vec2(0.72, 0.40), vec2(0.72, 0.72));
    float tick = min(sdSegment(ap, vec2(0.18, 0.0), vec2(0.32, 0.0)), sdSegment(ap, vec2(0.0, 0.18), vec2(0.0, 0.32)));
    sd = min(min(b1, b2), tick) - 0.055 + erode * 0.08;
    coreMask = step(min(b1, b2), 0.018);
    midMask = 1.0;
  } else {
    // 13: HealPulse — geometric restoration chevron wave & crisp cross
    vec2 ap = abs(p);
    float crossD = min(max(ap.x - 0.12, ap.y - 0.36), max(ap.y - 0.12, ap.x - 0.36));
    float waveR = 0.46 + t * 0.44;
    float ring = abs(r - waveR) - mix(0.085, 0.025, erode);
    sd = min(crossD + erode * 0.18, ring);
    coreMask = step(crossD, -0.02) + step(abs(r - waveR), 0.025);
    coreMask = min(1.0, coreMask);
    midMask = 1.0;
  }
}

void main(){
  float kind = vMeta.x;
  float t = clamp(vMeta.y, 0.0, 1.0);
  float inkW = vMeta.z;
  float seed = vMeta.w;
  float erodeStart = vShape.x;
  float erode = clamp((t - erodeStart) / max(0.01, 1.0 - erodeStart), 0.0, 1.0);
  erode = erode * erode;
  float hdr = vShape.y;

  vec2 p = vUv * 2.0 - 1.0;
  float sd, coreMask, midMask;
  evalStamp(kind, p, t, seed, erode, sd, coreMask, midMask);

  float aa = max(0.012, fwidth(sd) * 1.15);
  // Crisp outer silhouette (Band 0 ink + Band 1 fill)
  float outerAlpha = 1.0 - smoothstep(-aa, aa, sd - inkW);
  if(outerAlpha < 0.02) discard;

  float fillMask = 1.0 - smoothstep(-aa, aa, sd);
  vec3 fillCol = mix(vMid * 0.72, vMid, midMask);
  fillCol = mix(fillCol, vCore, coreMask);
  // Apply HDR scale strictly to bright bands (Band 1/2), never to deep ink contour
  fillCol = min(fillCol * hdr * uFlashScale, vec3(uHdrCap));

  vec3 col = mix(vInk, fillCol, fillMask);
  // Clean graphic cutout ending: no blurry low-alpha fade ghosting
  float tailCut = 1.0 - smoothstep(0.86, 1.0, t);
  float alpha = outerAlpha * tailCut;
  if(alpha < 0.03) discard;

  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export class VfxStampPool {
  readonly mesh: T.InstancedMesh;
  readonly material: T.ShaderMaterial;
  private cap: number;
  private low = false;
  private reducedMotion = false;
  private flashScale = 1;
  private count = 0;

  // SoA flat storage
  private readonly x = new Float32Array(HIGH_CAP);
  private readonly y = new Float32Array(HIGH_CAP);
  private readonly z = new Float32Array(HIGH_CAP);
  private readonly vx = new Float32Array(HIGH_CAP);
  private readonly vy = new Float32Array(HIGH_CAP);
  private readonly vz = new Float32Array(HIGH_CAP);
  private readonly scale0 = new Float32Array(HIGH_CAP);
  private readonly scale1 = new Float32Array(HIGH_CAP);
  private readonly aspect = new Float32Array(HIGH_CAP);
  private readonly rot = new Float32Array(HIGH_CAP);
  private readonly spin = new Float32Array(HIGH_CAP);
  private readonly age = new Float32Array(HIGH_CAP);
  private readonly life = new Float32Array(HIGH_CAP);
  private readonly kind = new Uint8Array(HIGH_CAP);
  private readonly orient = new Uint8Array(HIGH_CAP);
  private readonly overshoot = new Float32Array(HIGH_CAP);
  private readonly erodeStart = new Float32Array(HIGH_CAP);
  private readonly inkWidth = new Float32Array(HIGH_CAP);
  private readonly seed = new Float32Array(HIGH_CAP);
  private readonly hdr = new Float32Array(HIGH_CAP);
  private readonly inkRgb = new Float32Array(HIGH_CAP * 3);
  private readonly midRgb = new Float32Array(HIGH_CAP * 3);
  private readonly coreRgb = new Float32Array(HIGH_CAP * 3);

  private readonly attrMeta: T.InstancedBufferAttribute;
  private readonly attrShape: T.InstancedBufferAttribute;
  private readonly attrInk: T.InstancedBufferAttribute;
  private readonly attrMid: T.InstancedBufferAttribute;
  private readonly attrCore: T.InstancedBufferAttribute;

  private readonly dummy = new T.Object3D();
  private readonly quat = new T.Quaternion();
  private readonly euler = new T.Euler();
  private time = 0;
  private seedCursor = 1;

  constructor(parent: T.Object3D, emptyPriorityTexture: T.Texture) {
    this.cap = HIGH_CAP;
    const geometry = new T.PlaneGeometry(1, 1);
    this.attrMeta = new T.InstancedBufferAttribute(new Float32Array(HIGH_CAP * 4), 4).setUsage(T.DynamicDrawUsage);
    this.attrShape = new T.InstancedBufferAttribute(new Float32Array(HIGH_CAP * 4), 4).setUsage(T.DynamicDrawUsage);
    this.attrInk = new T.InstancedBufferAttribute(new Float32Array(HIGH_CAP * 3), 3).setUsage(T.DynamicDrawUsage);
    this.attrMid = new T.InstancedBufferAttribute(new Float32Array(HIGH_CAP * 3), 3).setUsage(T.DynamicDrawUsage);
    this.attrCore = new T.InstancedBufferAttribute(new Float32Array(HIGH_CAP * 3), 3).setUsage(T.DynamicDrawUsage);
    geometry.setAttribute('aMeta', this.attrMeta);
    geometry.setAttribute('aShape', this.attrShape);
    geometry.setAttribute('aInk', this.attrInk);
    geometry.setAttribute('aMid', this.attrMid);
    geometry.setAttribute('aCore', this.attrCore);

    this.material = new T.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uFlashScale: { value: 1 },
        uHdrCap: { value: 5.5 },
      },
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      depthTest: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      blending: T.NormalBlending,
    });
    this.material.customProgramCacheKey = () => 'vfx-gkip-stamp-v1';
    bindPriorityMask(this.material, emptyPriorityTexture, true, 0.85);

    this.mesh = new T.InstancedMesh(geometry, this.material, HIGH_CAP);
    this.mesh.name = 'vfx-gkip-stamps';
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 32;
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    parent.add(this.mesh);
  }

  get activeCount(): number {
    return this.count;
  }

  setOptions(low: boolean, reducedMotion: boolean, flashScale: number): void {
    this.low = low;
    this.reducedMotion = reducedMotion;
    this.flashScale = flashScale;
    this.cap = low ? LOW_CAP : HIGH_CAP;
    this.material.uniforms.uFlashScale.value = flashScale;
    this.material.uniforms.uHdrCap.value = low ? 1.25 : 5.5;
    if (this.count > this.cap) this.count = this.cap;
  }

  spawn(spec: StampSpawn): boolean {
    if (this.count >= this.cap) return false;
    const i = this.count++;
    const pal = VFX_PALETTE[spec.palette];
    const i3 = i * 3;
    this.x[i] = spec.x;
    this.y[i] = spec.y;
    this.z[i] = spec.z;
    const motion = this.reducedMotion ? 0.35 : 1;
    this.vx[i] = (spec.vx ?? 0) * motion;
    this.vy[i] = (spec.vy ?? 0) * motion;
    this.vz[i] = (spec.vz ?? 0) * motion;
    this.scale0[i] = spec.scale0;
    this.scale1[i] = spec.scale1;
    this.aspect[i] = spec.aspect ?? 1;
    this.rot[i] = spec.rotation ?? 0;
    this.spin[i] = (spec.spin ?? 0) * motion;
    this.age[i] = -(spec.delay ?? 0);
    this.life[i] = Math.max(0.03, spec.life);
    this.kind[i] = spec.kind;
    this.orient[i] = spec.orient ?? StampOrient.Billboard;
    this.overshoot[i] = spec.overshoot ?? 0;
    this.erodeStart[i] = spec.erodeStart ?? 0.32;
    this.inkWidth[i] = spec.inkWidth ?? 0.085;
    this.seed[i] = spec.seed ?? hash1(this.seedCursor++);
    this.hdr[i] = spec.hdr ?? 1;

    const mGain = midGain(pal, this.low);
    const cGain = coreGain(pal, this.low);
    const ink = spec.inkRgb ?? pal.ink;
    const mid = spec.midRgb ?? pal.mid;
    const core = spec.coreRgb ?? pal.core;
    this.inkRgb[i3] = ink[0]; this.inkRgb[i3 + 1] = ink[1]; this.inkRgb[i3 + 2] = ink[2];
    this.midRgb[i3] = mid[0] * mGain; this.midRgb[i3 + 1] = mid[1] * mGain; this.midRgb[i3 + 2] = mid[2] * mGain;
    this.coreRgb[i3] = core[0] * cGain; this.coreRgb[i3 + 1] = core[1] * cGain; this.coreRgb[i3 + 2] = core[2] * cGain;
    return true;
  }

  private swapRemove(i: number): void {
    const last = --this.count;
    if (i === last) return;
    this.x[i] = this.x[last]; this.y[i] = this.y[last]; this.z[i] = this.z[last];
    this.vx[i] = this.vx[last]; this.vy[i] = this.vy[last]; this.vz[i] = this.vz[last];
    this.scale0[i] = this.scale0[last]; this.scale1[i] = this.scale1[last];
    this.aspect[i] = this.aspect[last]; this.rot[i] = this.rot[last]; this.spin[i] = this.spin[last];
    this.age[i] = this.age[last]; this.life[i] = this.life[last];
    this.kind[i] = this.kind[last]; this.orient[i] = this.orient[last];
    this.overshoot[i] = this.overshoot[last]; this.erodeStart[i] = this.erodeStart[last];
    this.inkWidth[i] = this.inkWidth[last]; this.seed[i] = this.seed[last]; this.hdr[i] = this.hdr[last];
    const i3 = i * 3, l3 = last * 3;
    this.inkRgb[i3] = this.inkRgb[l3]; this.inkRgb[i3 + 1] = this.inkRgb[l3 + 1]; this.inkRgb[i3 + 2] = this.inkRgb[l3 + 2];
    this.midRgb[i3] = this.midRgb[l3]; this.midRgb[i3 + 1] = this.midRgb[l3 + 1]; this.midRgb[i3 + 2] = this.midRgb[l3 + 2];
    this.coreRgb[i3] = this.coreRgb[l3]; this.coreRgb[i3 + 1] = this.coreRgb[l3 + 1]; this.coreRgb[i3 + 2] = this.coreRgb[l3 + 2];
  }

  update(dt: number, camera?: T.Camera): void {
    this.time += dt;
    this.material.uniforms.uTime.value = this.time;
    const camQuat = camera?.quaternion;
    let out = 0;

    for (let i = 0; i < this.count; ) {
      this.age[i] += dt;
      const age = this.age[i];
      if (age >= this.life[i]) {
        this.swapRemove(i);
        continue;
      }
      if (age < 0) {
        i++;
        continue;
      }
      const t = age / this.life[i];
      this.x[i] += this.vx[i] * dt;
      this.y[i] += this.vy[i] * dt;
      this.z[i] += this.vz[i] * dt;
      this.rot[i] += this.spin[i] * dt;

      let s = this.scale0[i] + (this.scale1[i] - this.scale0[i]) * (1 - (1 - t) * (1 - t));
      const ov = this.overshoot[i];
      if (ov > 1) {
        if (t < 0.16) {
          const k = t / 0.16;
          s *= 0.25 + (ov - 0.25) * k;
        } else if (t < 0.36) {
          const k = (t - 0.16) / 0.20;
          s *= ov + (1 - ov) * k;
        }
      }

      const d = this.dummy;
      d.position.set(this.x[i], this.y[i], this.z[i]);
      const orient = this.orient[i];
      if (orient === StampOrient.Deck) {
        this.euler.set(-Math.PI * 0.5, 0, this.rot[i]);
        d.quaternion.setFromEuler(this.euler);
      } else if (orient === StampOrient.Upright && camQuat) {
        // Yaw-only upright card tilted backward 22° for crisp top-down read
        d.quaternion.copy(camQuat);
        this.quat.setFromAxisAngle(T.Object3D.DEFAULT_UP, 0);
        d.rotateZ(this.rot[i]);
      } else if (camQuat) {
        d.quaternion.copy(camQuat);
        d.rotateZ(this.rot[i]);
      } else {
        d.rotation.set(0, 0, this.rot[i]);
      }
      const asp = this.aspect[i];
      d.scale.set(s * asp, s, 1);
      d.updateMatrix();
      this.mesh.setMatrixAt(out, d.matrix);

      this.attrMeta.setXYZW(out, this.kind[i], t, this.inkWidth[i], this.seed[i]);
      this.attrShape.setXYZW(out, this.erodeStart[i], this.hdr[i], 0, 0);
      const i3 = i * 3;
      this.attrInk.setXYZ(out, this.inkRgb[i3], this.inkRgb[i3 + 1], this.inkRgb[i3 + 2]);
      this.attrMid.setXYZ(out, this.midRgb[i3], this.midRgb[i3 + 1], this.midRgb[i3 + 2]);
      this.attrCore.setXYZ(out, this.coreRgb[i3], this.coreRgb[i3 + 1], this.coreRgb[i3 + 2]);
      out++;
      i++;
    }

    submitInstances(this.mesh, out);
    if (out > 0) {
      uploadPrefix(this.attrMeta, out);
      uploadPrefix(this.attrShape, out);
      uploadPrefix(this.attrInk, out);
      uploadPrefix(this.attrMid, out);
      uploadPrefix(this.attrCore, out);
    }
  }

  /** Ensure all instanced buffers are bound & uploaded during prepareScene so combat compiles === 0. */
  warm(): () => void {
    const prevCount = this.mesh.count;
    if (prevCount === 0) {
      this.dummy.position.set(0, -40, 0);
      this.dummy.scale.set(0.001, 0.001, 0.001);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(0, this.dummy.matrix);
      this.attrMeta.setXYZW(0, 0, 0.5, 0.25, 0);
      this.attrShape.setXYZW(0, 0.5, 1, 0, 0);
      this.attrInk.setXYZ(0, 0, 0, 0);
      this.attrMid.setXYZ(0, 1, 1, 1);
      this.attrCore.setXYZ(0, 1, 1, 1);
      this.mesh.count = 1;
      this.mesh.instanceMatrix.needsUpdate = true;
      this.attrMeta.needsUpdate = true;
      this.attrShape.needsUpdate = true;
      this.attrInk.needsUpdate = true;
      this.attrMid.needsUpdate = true;
      this.attrCore.needsUpdate = true;
    }
    return () => {
      this.mesh.count = prevCount;
    };
  }

  clear(): void {
    this.count = 0;
    this.mesh.count = 0;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
    this.mesh.dispose();
    this.mesh.removeFromParent();
  }
}
