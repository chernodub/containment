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
  /** Camera-yawed upright card tilted backward 22° so top-down reads full height. */
  Upright = 2,
  /** Oriented with quad +Z along an explicit surface/shot normal vector. */
  NormalAligned = 3,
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
  /** Optional explicit normal for StampOrient.NormalAligned (defaults to +Z). */
  normalX?: number;
  normalY?: number;
  normalZ?: number;
  /** Optional custom linear colors overriding palette mid/core. */
  midRgb?: readonly [number, number, number];
  coreRgb?: readonly [number, number, number];
  inkRgb?: readonly [number, number, number];
}

export interface PersistentStampSpec {
  kind: StampKind;
  palette: VfxPaletteId;
  x: number;
  y: number;
  z: number;
  scale: number;
  orient?: StampOrient;
  rotation?: number;
  aspect?: number;
  inkWidth?: number;
  hdr?: number;
  seed?: number;
  normalX?: number;
  normalY?: number;
  normalZ?: number;
  midRgb?: readonly [number, number, number];
  coreRgb?: readonly [number, number, number];
  inkRgb?: readonly [number, number, number];
  fadeInSec?: number;
  fadeOutSec?: number;
}

const HIGH_CAP = 768;
const LOW_CAP = 200;

function keyHash01(key: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return hash1((h % 100000) * 0.0137 + 1.0);
}

function lerpAngle(current: number, target: number, alpha: number): number {
  const diff = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  return current + diff * alpha;
}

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
uniform float uMotionTime;
uniform float uFlashScale;
uniform float uHdrCap;
uniform float uInkScale;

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
    // 0: ImpactStar — razor-sharp kinetic entry star/flare (hairline/zero ink, hot HDR core)
    float spikes = seed > 0.55 ? 6.0 : 4.0;
    float wedge = 6.2831853 / spikes;
    float ra = a + seed * 6.2831853;
    float fa = mod(ra + wedge * 0.5, wedge) - wedge * 0.5;
    vec2 q = vec2(cos(fa), abs(sin(fa))) * r;
    float lenMain = mix(0.98, 0.42, erode);
    float mt = clamp(q.x / max(0.01, lenMain), 0.0, 1.0);
    float mainW = max(0.002, 0.115 * pow(1.0 - mt, 2.05) * (1.0 - erode * 0.55));
    float mainSpike = max(q.y - mainW, max(-0.03 - q.x, q.x - lenMain));

    float fa2 = mod(ra, wedge) - wedge * 0.5;
    vec2 q2 = vec2(cos(fa2), abs(sin(fa2))) * r;
    float lenSub = lenMain * 0.48;
    float st = clamp(q2.x / max(0.01, lenSub), 0.0, 1.0);
    float subW = max(0.002, 0.062 * pow(1.0 - st, 2.1) * (1.0 - erode * 0.6));
    float subSpike = max(q2.y - subW, max(-0.02 - q2.x, q2.x - lenSub));

    float hub = (abs(p.x) + abs(p.y)) - 0.135 * (1.0 - erode * 0.65);
    sd = min(hub, min(mainSpike, subSpike));
    float coreMain = max(q.y - mainW * 0.58, max(-0.02 - q.x, q.x - lenMain * 0.80));
    float coreHub = (abs(p.x) + abs(p.y)) - 0.11 * (1.0 - erode * 0.65);
    coreMask = 1.0 - smoothstep(-0.012, 0.018, min(coreHub, coreMain));
    midMask = 1.0;
  } else if(kind < 1.5){
    // 1: ShockCrescent — sleek razor directional sweeping arc (+X forward)
    float shift = 0.28 + erode * 0.28;
    float outer = length(vec2(p.x + 0.04, p.y * 0.96)) - 0.88;
    float inner = length(vec2(p.x + shift, p.y * 1.24)) - 0.78;
    float frontCut = -(p.x + 0.28);
    float tail = abs(a) - mix(1.42, 0.52, erode);
    sd = max(max(outer, -inner), max(frontCut, tail * 0.28));
    float spine = max(outer + 0.065, -inner + 0.055);
    coreMask = (1.0 - smoothstep(-0.015, 0.020, spine)) * (1.0 - smoothstep(0.84, 0.90, p.x)) * smoothstep(-0.16, -0.08, p.x);
    midMask = 1.0;
  } else if(kind < 2.5){
    // 2: ShockRing — handled directly in dedicated translucent pressure-wave path inside main()
    sd = 1.0;
    coreMask = 0.0;
    midMask = 0.0;
  } else if(kind < 3.5){
    // 3: FlameLick — asymmetric fierce sweeping S-curved calligraphic flame tongue (bottom=-0.55, sickle tip=+0.92)
    vec2 fp = vec2(seed > 0.5 ? -p.x : p.x, p.y);
    float dy = fp.y + 0.55;
    float h = clamp(dy / 1.47, 0.0, 1.0);
    float cx = 0.22 * sin(max(0.0, dy) * 2.2) - 0.14 * pow(max(0.0, dy), 1.6);
    float belly = 0.13 * exp(-pow((h - 0.20) / 0.19, 2.0));
    float mainW = (0.31 * sin(h * 1.15 + 0.30) * pow(max(0.0, 1.0 - h), 0.72) + belly);
    mainW = max(0.006, mainW);
    float mainBody = abs(fp.x - cx) - mainW;
    float baseBall = length(vec2(fp.x, fp.y + 0.42)) - 0.34;
    float mainFlame = max(min(mainBody, baseBall), max(fp.y - 0.92, -0.76 - fp.y));
    // Crisp curved inner silhouette bite for dynamic calligraphic sweep
    float bite = length(vec2((fp.x - (cx + 0.23)) * 1.38, (fp.y - 0.16) * 0.92)) - 0.16;
    mainFlame = max(mainFlame, -bite * step(0.10, h));

    // Secondary smaller licking flame curl branching off one shoulder
    float shDy = fp.y + 0.26;
    float shH = clamp(shDy / 0.84, 0.0, 1.0);
    float shCx = -0.25 - 0.22 * sin(shH * 1.85) + 0.11 * shH * shH;
    float shW = max(0.005, 0.135 * pow(max(0.0, 1.0 - shH), 0.78) * (0.62 + 0.55 * sin(shH * 3.14159)));
    float shFlame = max(abs(fp.x - shCx) - shW, max(fp.y - 0.58, -0.34 - fp.y));
    float shRoot = sdSegment(fp, vec2(-0.16, -0.36), vec2(-0.29, -0.14)) - 0.085;

    sd = min(mainFlame, min(shFlame, shRoot));
    sd += erode * (0.28 * h + 0.18 * max(0.0, abs(fp.x - cx) - 0.05));

    float coreW = mainW * 0.52;
    float coreMain = max(abs(fp.x - (cx + 0.012)) - coreW, max(fp.y - (0.44 - erode * 0.48), -0.58 - fp.y));
    float coreBall = length(vec2(fp.x, fp.y + 0.42)) - 0.19 * (1.0 - erode * 0.45);
    float coreSh = max(abs(fp.x - shCx) - shW * 0.42, max(fp.y - (0.18 - erode * 0.28), -0.24 - fp.y));
    coreMask = 1.0 - smoothstep(-0.014, 0.020, min(min(coreMain, coreBall), coreSh));
    midMask = mix(0.84, 1.0, smoothstep(0.20, 0.32, fp.y + 0.12 * fp.x));
  } else if(kind < 4.5){
    // 4: SmokePuff — soft organic multi-lobe dissipation (zero center eye-hole cutout!)
    float shrink = 1.0 - erode * 0.34;
    float ang = seed * 6.2831853;
    float cs = cos(ang), sn = sin(ang);
    vec2 sp = vec2(cs * p.x - sn * p.y, sn * p.x + cs * p.y);
    float wisp = 0.075 * sin(a * 5.0 + seed * 11.3) + 0.045 * cos(a * 8.0 - seed * 7.1);
    float c0 = length(sp - vec2(0.0, 0.10 * shrink)) - (0.40 + wisp * 0.6) * shrink;
    float c1 = length(sp - vec2(-0.28 * shrink, -0.10 * shrink)) - (0.31 + wisp * 0.4) * shrink;
    float c2 = length(sp - vec2(0.28 * shrink, -0.06 * shrink)) - (0.29 - wisp * 0.4) * shrink;
    float c3 = length(sp - vec2(0.06 * shrink, -0.22 * shrink)) - 0.26 * shrink;
    float c4 = length(sp - vec2(-0.14 * shrink, 0.28 * shrink)) - 0.24 * shrink;
    float lobes = min(min(min(c0, c1), min(c2, c3)), c4);
    // Outer scalloped breakup eroding lobes softly from the outside inward — NO center hole!
    float breakup = erode * (0.46 + 0.22 * sin(a * 6.0 + seed * 9.0) + 0.14 * cos(a * 11.0 - seed * 5.0));
    sd = lobes + breakup + smoothstep(0.75, 1.0, erode) * 0.5;
    coreMask = smoothstep(0.18, -0.14, length(sp - vec2(-0.12 * shrink, 0.18 * shrink))) * (1.0 - erode * 0.85);
    midMask = smoothstep(-0.32, 0.34, sp.y + 0.10 * sp.x);
  } else if(kind < 5.5){
    // 5: FrostHex — asymmetric jagged ice-crystal fracture shards with sharp angular facets
    float seedQ = floor(seed * 19.0) + 1.0;
    float bestSd = 1.0;
    float bestCore = 0.0;
    float bestFacet = 0.85;

    for(int i = 0; i < 7; i++){
      float fi = float(i);
      float j0 = sHash(vec2(fi + 1.7, seedQ));
      float j1 = sHash(vec2(fi + 9.3, seedQ * 1.9));
      float j2 = sHash(vec2(fi + 17.1, seedQ * 2.7));
      float j3 = sHash(vec2(fi + 29.5, seedQ * 3.1));

      float baseA = fi * 0.8975979 + (j0 - 0.5) * 0.54 + seed * 6.2831853;
      float cs = cos(baseA), sn = sin(baseA);
      vec2 q = vec2(cs * p.x + sn * p.y, -sn * p.x + cs * p.y);

      float isMain = step(0.42, j1);
      float rStart = 0.10 + j3 * 0.14;
      float rTip = mix(0.44 + j2 * 0.22, 0.72 + j0 * 0.25, isMain);
      float span = max(0.08, rTip - rStart);
      float st = clamp((q.x - rStart) / span, 0.0, 1.0);

      // Asymmetric cleaved shoulders and razor taper toward uneven spike tips.
      float asym = mix(0.68, 1.32, j2);
      float wBase = mix(0.048, 0.095, isMain) * (0.78 + 0.35 * j3);
      float shoulder = st < 0.24
        ? mix(0.32, 1.0, st / 0.24)
        : pow(max(0.0, 1.0 - (st - 0.24) / 0.76), 1.18);
      float side = q.y >= 0.0 ? asym : (2.0 - asym);
      float halfW = max(0.002, wBase * shoulder * side);
      float shardD = max(abs(q.y) - halfW, max(rStart - q.x, q.x - rTip));

      if(shardD < bestSd){
        bestSd = shardD;
        float ridgeY = q.y + (j3 - 0.5) * halfW * 0.30;
        float ridge = max(abs(ridgeY) - halfW * 0.28, max(rStart + 0.02 - q.x, q.x - (rTip - 0.02)));
        float tipFlash = step(0.70, st) * step(shardD, -0.003);
        bestCore = max(step(ridge, 0.0) * step(0.0, ridgeY), tipFlash);
        bestFacet = q.y >= (j3 - 0.5) * 0.015 ? 1.0 : 0.62;
      }

      if(i < 3){
        float spA = baseA + (j2 > 0.5 ? 0.36 : -0.34);
        float spR = rTip + 0.08 + j3 * 0.09;
        vec2 sc2 = vec2(cos(spA), sin(spA)) * spR;
        float cs2 = cos(spA + 0.5), sn2 = sin(spA + 0.5);
        vec2 sq = vec2(cs2 * (p.x - sc2.x) + sn2 * (p.y - sc2.y), -sn2 * (p.x - sc2.x) + cs2 * (p.y - sc2.y));
        float splinter = max(abs(sq.x) * 0.65 + abs(sq.y) * 1.45 - 0.055, abs(sq.y) - 0.04);
        if(splinter < bestSd){
          bestSd = splinter;
          bestCore = step(sq.x, 0.0) * step(splinter, -0.004);
          bestFacet = sq.y >= 0.0 ? 1.0 : 0.68;
        }
      }
    }

    // Broken irregular inner fracture collar (no symmetric hex snowflake ring).
    float jaggedR = 0.22 + 0.055 * sin(a * 5.0 + seed * 11.7) + 0.042 * cos(a * 7.0 - seed * 8.3);
    float ringGap = smoothstep(0.18, 0.32, abs(sin(a * 2.5 + seed * 5.1)));
    float innerCrack = (abs(r - jaggedR) - 0.016) + (1.0 - ringGap) * 0.28;
    if(innerCrack < bestSd){
      bestSd = innerCrack;
      bestCore = (1.0 - smoothstep(0.004, 0.014, abs(r - jaggedR))) * ringGap;
      bestFacet = 0.92;
    }

    sd = bestSd;

    float shardBand = abs(fract(a * 3.183 + r * 1.85 + seed * 4.3) - 0.5) * 2.0;
    float erodeMask = smoothstep(0.04, 0.16, erode) * smoothstep(1.06 - erode * 1.08, 1.24 - erode * 1.08, r * 0.78 + shardBand * 0.36);
    sd += erodeMask * 0.45;

    coreMask = bestCore;
    midMask = bestFacet;
  } else if(kind < 6.5){
    // 6: ScorchCrack — handled directly in evalScorchCrack() inside main()
    sd = 1.0;
    coreMask = 0.0;
    midMask = 0.0;
  } else if(kind < 7.5){
    // 7: ElectricBurst — smooth continuous wave starburst (zero 24Hz strobe!)
    float phase = uMotionTime * 3.8 + seed * 13.3;
    float wave = 0.5 + 0.5 * (sin(a * 7.0 + phase) * cos(a * 4.0 - phase * 0.7));
    float rad = mix(0.42, 0.92, wave) * (1.0 - erode * 0.45);
    sd = r - rad;
    float innerHole = r - erode * 0.30;
    sd = mix(sd, max(sd, -innerHole), smoothstep(0.28, 0.52, erode));
    coreMask = 1.0 - smoothstep(rad * 0.42, rad * 0.64, r);
    midMask = 1.0;
  } else if(kind < 8.5){
    // 8: MuzzleFlare — razor-sharp directional weapon gas jet (+X forward from q.x=0, never behind barrel)
    vec2 q = p - vec2(-0.78, 0.0);
    // Main forward supersonic spear
    float mt = clamp(q.x / 1.72, 0.0, 1.0);
    float forwardW = max(0.002, pow(1.0 - mt, 1.65) * 0.24);
    float mainRay = max(abs(q.y) - forwardW, max(-q.x - 0.04, q.x - 1.72));
    // Two sharp swept side fins angled forward-out
    vec2 f1 = vec2(q.x * 0.72 - q.y * 0.69, q.x * 0.69 + q.y * 0.72);
    vec2 f2 = vec2(q.x * 0.72 + q.y * 0.69, -q.x * 0.69 + q.y * 0.72);
    float wSide = max(0.002, pow(1.0 - clamp(f1.x / 0.82, 0.0, 1.0), 1.8) * 0.13);
    float side1 = max(abs(f1.y) - wSide, max(-f1.x, f1.x - 0.82));
    float wSide2 = max(0.002, pow(1.0 - clamp(f2.x / 0.82, 0.0, 1.0), 1.8) * 0.13);
    float side2 = max(abs(f2.y) - wSide2, max(-f2.x, f2.x - 0.82));
    // Tight hot chamber core at muzzle exit
    float kick = length(vec2((q.x - 0.10) * 1.5, q.y * 1.15)) - 0.20 * (1.0 - erode * 0.55);
    sd = min(min(mainRay, kick), min(side1, side2)) + erode * 0.20;
    float coreRay = max(abs(q.y) - forwardW * 0.56, max(-q.x + 0.02, q.x - 1.18));
    coreMask = 1.0 - smoothstep(-0.015, 0.022, min(coreRay, length(vec2((q.x - 0.08) * 1.4, q.y)) - 0.15));
    midMask = 1.0;
  } else if(kind < 9.5){
    // 9: TacticalZone — handled directly in dedicated hairline perimeter-whisper path inside main()
    sd = 1.0;
    coreMask = 0.0;
    midMask = 0.0;
  } else if(kind < 10.5){
    // 10: GravityVortex — smooth inward-spiraling graphic accretion arcs
    float spiral = sin(a * 3.0 + log(max(0.06, r)) * 6.5 + uMotionTime * 2.6 + seed * 6.28);
    float arm = abs(spiral) - 0.38;
    float band = max(arm * 0.26, max(r - 0.92, 0.16 - r));
    float ring = abs(r - 0.22) - 0.05;
    sd = min(band, ring) + erode * 0.22;
    coreMask = (1.0 - smoothstep(0.22, 0.30, r)) * smoothstep(0.10, 0.16, r);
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
    // 12: ReticleMarker — handled directly in dedicated pinpoint diamond-spark path inside main()
    sd = 1.0;
    coreMask = 0.0;
    midMask = 0.0;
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

void evalScorchCrack(vec2 p, float t, float seed, float erode, out float crackSd, out float halfWAtP, out float haloAlpha){
  float r = length(p);
  float a = atan(p.y, p.x);
  crackSd = 1.0;
  halfWAtP = mix(0.022, 0.004, clamp(r / 0.94, 0.0, 1.0)) * (1.0 - erode * 0.45);
  float seedQ = floor(seed * 23.0) + 1.0;

  // 7 razor-thin angular branching tectonic fissure veins radiating cleanly from center (ZERO opaque center blob)
  for(int i = 0; i < 7; i++){
    float fi = float(i);
    float j0 = sHash(vec2(fi, seedQ));
    float j1 = sHash(vec2(fi + 11.3, seedQ * 1.7));
    float j2 = sHash(vec2(fi + 23.7, seedQ * 2.3));
    float j3 = sHash(vec2(fi + 37.1, seedQ * 3.1));

    float baseA = fi * 0.8975979 + (j0 - 0.5) * 0.46 + seed * 6.2831853;
    vec2 dir = vec2(cos(baseA), sin(baseA));
    vec2 perp = vec2(-dir.y, dir.x);
    float reach = 0.50 + j1 * 0.45;

    // 4-point sharp kinked polyline (starts at r~0.02..0.06 hairline junction, zero center blob)
    vec2 p0 = dir * (0.015 + j3 * 0.035);
    vec2 p1 = dir * (reach * 0.34) + perp * ((j1 - 0.5) * 0.16);
    vec2 p2 = dir * (reach * 0.68) + perp * ((j2 - 0.5) * 0.22);
    vec2 p3 = dir * reach + perp * ((j3 - 0.5) * 0.16);

    float dMain = min(min(sdSegment(p, p0, p1), sdSegment(p, p1, p2)), sdSegment(p, p2, p3));
    crackSd = min(crackSd, dMain - halfWAtP);

    // Sharp angular branching side-vein off p1 or p2
    float bSide = j2 > 0.5 ? 1.0 : -1.0;
    float bAng = baseA + bSide * (0.58 + j0 * 0.32);
    vec2 bDir = vec2(cos(bAng), sin(bAng));
    vec2 bStart = j1 > 0.45 ? p1 : p2;
    float bLen = reach * (0.26 + j3 * 0.18);
    vec2 bMid = bStart + bDir * (bLen * 0.52) + vec2(-bDir.y, bDir.x) * (bSide * -0.05);
    vec2 bEnd = bStart + bDir * bLen;
    float dBranch = min(sdSegment(p, bStart, bMid), sdSegment(p, bMid, bEnd));
    crackSd = min(crackSd, dBranch - halfWAtP * 0.62);

    // Crisp hairline cross-fracture near impact core on alternating veins
    if(i < 4){
      float cAng = baseA + 0.92;
      vec2 cEnd = p1 + vec2(cos(cAng), sin(cAng)) * (0.14 + j2 * 0.08);
      crackSd = min(crackSd, sdSegment(p, p1, cEnd) - 0.0055);
    }
  }

  // Erode outer crack tips inward smoothly late in life
  crackSd += erode * max(0.0, r - 0.22) * 0.032;

  // Very subtle charred deck halo (alpha <= 0.28) so metallic floor stays clearly visible
  float haloEdge = 0.56 + 0.12 * sin(a * 5.0 + seed * 6.2831) + 0.07 * cos(a * 8.0 - seed * 3.7);
  haloAlpha = (1.0 - smoothstep(0.06, haloEdge, r)) * 0.26 * (1.0 - erode * 0.85);
}

void main(){
  float kind = vMeta.x;
  float t = clamp(vMeta.y, 0.0, 1.0);
  float inkW = vMeta.z * uInkScale;
  float seed = vMeta.w;
  float erodeStart = vShape.x;
  float erode = clamp((t - erodeStart) / max(0.01, 1.0 - erodeStart), 0.0, 1.0);
  erode = erode * erode;
  float hdr = vShape.y;
  float isPersistent = vShape.z;
  float persistAlpha = vShape.w;

  // Smooth attack + release envelope (capped attack passed in vShape.w for transient stamps).
  float envAlpha = clamp(persistAlpha, 0.0, 1.0);
  float hdrEnv = isPersistent > 0.5
    ? envAlpha * 0.65
    : envAlpha * (1.0 - smoothstep(0.32, 0.85, t));

  vec2 p = vUv * 2.0 - 1.0;

  // Dedicated razor-thin organic kinetic pressure wave for ShockRing (zero pie-chart hazard slices / black borders)
  if(kind > 1.5 && kind < 2.5){
    float r = length(p);
    float a = atan(p.y, p.x);
    float ringR = mix(0.66, 0.88, t);
    // Subtle organic air-ripple undulation and gentle azimuthal thickness variation (continuous, never segmented!)
    float ripple = 0.011 * sin(a * 5.0 + seed * 6.2831) + 0.007 * cos(a * 9.0 - seed * 4.3 + uMotionTime * 0.75);
    float wMod = 0.72 + 0.28 * (0.5 + 0.5 * sin(a * 3.0 + seed * 9.7)) * (0.68 + 0.32 * cos(a * 7.0 - seed * 3.1));
    float dEdge = r - (ringR + ripple);
    float halfW = mix(0.036, 0.020, erode) * wMod;
    float aaW = max(0.006, fwidth(r) * 1.15);
    float outerLead = 1.0 - smoothstep(-aaW * 0.4, max(0.014, halfW * 0.58) + aaW, dEdge);
    // Soft feathered trailing wake behind leading crest
    float wakeLen = mix(0.22, 0.09, erode) * (0.78 + 0.22 * wMod);
    float wake = smoothstep(-wakeLen, -halfW * 0.25, dEdge) * outerLead;
    // Sleek razor crest highlight along leading rim
    float crest = exp(-pow(dEdge / max(0.008, halfW * 0.52), 2.0));
    float edgeFade = 1.0 - smoothstep(0.90, 0.99, r);
    float shapeAlpha = clamp(max(crest * 0.88, wake * 0.38), 0.0, 1.0) * wMod * edgeFade;
    float alpha = shapeAlpha * (1.0 - erode * 0.82) * envAlpha * 0.64;
    if(alpha < 0.014) discard;

    vec3 waveCol = mix(vMid * 0.90, vCore, crest * 0.85) * hdr;
    vec3 baseWave = min(waveCol, vec3(1.0));
    vec3 overWave = max(waveCol - vec3(1.0), vec3(0.0)) * hdrEnv * uFlashScale;
    vec3 col = min(baseWave + overWave, vec3(uHdrCap));
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  // Dedicated delicate hairline organic perimeter whisper for TacticalZone (zero square brackets / dashed CAD rings)
  if(kind > 8.5 && kind < 9.5){
    float r = length(p);
    float a = atan(p.y, p.x);
    float waveA = a + uMotionTime * 0.24 + seed * 6.2831;
    float ringR = 0.86 + 0.006 * sin(waveA * 3.0) + 0.004 * cos(waveA * 5.0 - seed * 3.7);
    float distRing = abs(r - ringR);
    float halfW = mix(0.019, 0.013, erode);
    float aaR = max(0.006, fwidth(r) * 1.2);
    float ringMask = 1.0 - smoothstep(halfW * 0.30, halfW + aaR, distRing);
    float undulate = 0.58 + 0.42 * (0.5 + 0.5 * sin(waveA * 2.0 + 0.55 * cos(waveA * 3.0)));
    ringMask *= undulate;
    // Ultra-subtle inner field shimmer (<= 0.13 alpha) decaying smoothly away from perimeter
    float innerGlow = smoothstep(0.42, ringR, r) * (1.0 - smoothstep(ringR, ringR + 0.025, r)) * 0.13 * (0.85 + 0.15 * undulate);
    float alpha = max(ringMask * 0.42, innerGlow) * (1.0 - erode * 0.85) * envAlpha;
    if(alpha < 0.012) discard;

    float corePin = 1.0 - smoothstep(0.0, halfW * 0.72, distRing);
    vec3 zoneCol = mix(vMid * 0.92, vCore, corePin * 0.55) * hdr;
    vec3 baseZone = min(zoneCol, vec3(1.0));
    vec3 overZone = max(zoneCol - vec3(1.0), vec3(0.0)) * hdrEnv * uFlashScale;
    vec3 col = min(baseZone + overZone, vec3(uHdrCap));
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  // Dedicated tiny refined 4-point pinpoint spark / diamond pip for ReticleMarker (zero chunky [ + ] crosshair)
  if(kind > 11.5 && kind < 12.5){
    vec2 ap = abs(p);
    float r = length(p);
    float needleLen = mix(0.32, 0.16, erode);
    float tx = clamp(ap.x / max(0.01, needleLen), 0.0, 1.0);
    float ty = clamp(ap.y / max(0.01, needleLen), 0.0, 1.0);
    float wx = max(0.002, 0.032 * pow(1.0 - tx, 1.85));
    float wy = max(0.002, 0.032 * pow(1.0 - ty, 1.85));
    float hNeedle = max(ap.y - wx, ap.x - needleLen);
    float vNeedle = max(ap.x - wy, ap.y - needleLen);
    float diamond = (ap.x + ap.y) - 0.095 * (1.0 - erode * 0.42);
    float pipSd = min(diamond, min(hNeedle, vNeedle));
    float aaP = max(0.005, fwidth(pipSd) * 1.1);
    float pipMask = 1.0 - smoothstep(-aaP, aaP, pipSd);
    float halo = exp(-r * r * 20.0) * 0.22 * (1.0 - erode * 0.75);
    float alpha = max(pipMask * 0.80, halo) * (1.0 - erode * 0.72) * envAlpha;
    if(alpha < 0.014) discard;

    float corePin = 1.0 - smoothstep(-aaP, aaP, (ap.x + ap.y) - 0.062 * (1.0 - erode * 0.4));
    vec3 pipCol = mix(vMid, vCore, max(corePin, halo * 1.2)) * hdr;
    vec3 basePip = min(pipCol, vec3(1.0));
    vec3 overPip = max(pipCol - vec3(1.0), vec3(0.0)) * hdrEnv * uFlashScale;
    vec3 col = min(basePip + overPip, vec3(uHdrCap));
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  // Dedicated razor-sharp deck fissure path for ScorchCrack (zero thick outer ink sticker border!)
  if(kind > 5.5 && kind < 6.5){
    float crackSd, halfWAtP, haloAlpha;
    evalScorchCrack(p, t, seed, erode, crackSd, halfWAtP, haloAlpha);
    float aaC = max(0.004, fwidth(crackSd) * 1.05);
    float crackMask = 1.0 - smoothstep(-aaC, aaC, crackSd);
    float alpha = max(haloAlpha, crackMask * 0.96) * envAlpha;
    if(alpha < 0.02) discard;

    // Deep charred near-black charcoal ink inside fissures — never opaque grey!
    vec3 charCol = vec3(0.012, 0.011, 0.014);
    float r = length(p);
    // Crisp narrow glowing molten seam during early life cooling into dark charred ink
    float cool = 1.0 - smoothstep(0.08, 0.48, t);
    float innerReach = 1.0 - smoothstep(0.16, 0.62, r);
    float seamMask = (1.0 - smoothstep(-aaC * 0.65, aaC * 0.65, crackSd + halfWAtP * 0.50)) * cool * innerReach;
    // Use palette ember/mid when warm (pyro/breacher), else warm molten amber for neutral smoke craters
    float sat = max(vMid.r, max(vMid.g, vMid.b)) - min(vMid.r, min(vMid.g, vMid.b));
    vec3 hotBase = (sat > 0.18 ? mix(vMid, vCore, innerReach) : mix(vec3(1.15, 0.42, 0.06), vec3(1.85, 1.10, 0.35), innerReach)) * hdr;
    vec3 baseHot = min(hotBase, vec3(1.0));
    vec3 overHot = max(hotBase - vec3(1.0), vec3(0.0)) * hdrEnv * uFlashScale;
    vec3 hotCol = min(baseHot + overHot, vec3(uHdrCap));

    vec3 crackCol = mix(charCol, hotCol, seamMask);
    vec3 col = mix(charCol, crackCol, crackMask);
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  float sd, coreMask, midMask;
  evalStamp(kind, p, t, seed, erode, sd, coreMask, midMask);

  // Razor un-inked/hairline contours for kinetic flashes, subtle thin ink for smoke.
  float localInk = inkW;
  float minAa = 0.010;
  float alphaMul = 1.0;
  if(kind < 0.5 || (kind > 7.5 && kind < 8.5)){
    // ImpactStar & MuzzleFlare: zero/hairline ink (<= 0.015) so flashes feel hot & sharp, never comic stickers!
    localInk = min(inkW, 0.015 * uInkScale);
    minAa = 0.005;
  } else if(kind > 0.5 && kind < 1.5){
    // ShockCrescent: slim crisp arc
    localInk = min(inkW, 0.032 * uInkScale);
    minAa = 0.005;
  } else if(kind > 3.5 && kind < 4.5){
    // SmokePuff: subtle thin ink (<= 0.028) & soft translucent dissipation
    localInk = min(inkW, 0.028 * uInkScale);
    minAa = 0.022;
    alphaMul = 0.58 * (1.0 - erode * 0.72);
  } else if(kind > 4.5 && kind < 5.5){
    float rN = clamp(length(p), 0.0, 1.0);
    localInk = min(inkW * 0.55, 0.015 * uInkScale) * mix(1.0, 0.52, rN);
    minAa = 0.004;
  } else if(kind > 6.5 && kind < 7.5){
    // ElectricBurst: luminous plasma/arc contact
    localInk = min(inkW, 0.020 * uInkScale);
    minAa = 0.005;
  } else if(kind > 2.5 && kind < 3.5){
    localInk = min(inkW, 0.046 * uInkScale);
    minAa = 0.006;
  } else if(kind > 10.5 && kind < 11.5){
    // AcidSplash: compact translucent venom core, thin edge so hero silhouette stays crisp
    localInk = min(inkW, 0.022 * uInkScale);
    minAa = 0.006;
    alphaMul = 0.52 * (1.0 - erode * 0.68);
  }

  float aa = max(minAa, fwidth(sd) * 1.12);
  // Crisp outer silhouette (Band 0 ink + Band 1 fill)
  float outerAlpha = 1.0 - smoothstep(-aa, aa, sd - localInk);
  if(outerAlpha < 0.02) discard;

  float fillMask = 1.0 - smoothstep(-aa, aa, sd);
  vec3 fillCol = mix(vMid * 0.72, vMid, midMask);
  fillCol = mix(fillCol, vCore, coreMask) * hdr;
  // B3 Zero-Flash Accessibility: base chroma stays <= 1.0 even at uFlashScale == 0.
  // Only HDR excess above 1.0 scales with hdrEnv * uFlashScale.
  vec3 baseCol = min(fillCol, vec3(1.0));
  vec3 overCol = max(fillCol - vec3(1.0), vec3(0.0)) * hdrEnv * uFlashScale;
  fillCol = min(baseCol + overCol, vec3(uHdrCap));

  vec3 col = mix(vInk, fillCol, fillMask);
  float alpha = outerAlpha * envAlpha * alphaMul;
  if(alpha < 0.025) discard;

  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

interface PersistentStampEntry {
  kind: StampKind;
  orient: StampOrient;
  x: number; y: number; z: number;
  tx: number; ty: number; tz: number;
  scale: number; tScale: number;
  aspect: number;
  rot: number; tRot: number;
  inkWidth: number;
  seed: number;
  hdr: number;
  nx: number; ny: number; nz: number;
  inkRgb: [number, number, number];
  midRgb: [number, number, number];
  coreRgb: [number, number, number];
  alpha: number;
  fadeInSec: number;
  fadeOutSec: number;
  touched: boolean;
}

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
  private readonly nx = new Float32Array(HIGH_CAP);
  private readonly ny = new Float32Array(HIGH_CAP);
  private readonly nz = new Float32Array(HIGH_CAP);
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
  private readonly normalVec = new T.Vector3();
  private readonly camFwd = new T.Vector3();
  private readonly basisX = new T.Vector3();
  private readonly basisY = new T.Vector3();
  private readonly basisMat = new T.Matrix4();
  private readonly upRef = new T.Vector3(0, 1, 0);
  private readonly sideRef = new T.Vector3(1, 0, 0);
  private readonly persistent = new Map<string, PersistentStampEntry>();
  private time = 0;
  private motionTime = 0;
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
        uMotionTime: { value: 0 },
        uFlashScale: { value: 1 },
        uHdrCap: { value: 2.2 },
        uInkScale: { value: 1 },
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
    this.material.customProgramCacheKey = () => 'vfx-gkip-stamp-v7';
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
    return this.count + this.persistent.size;
  }

  setOptions(low: boolean, reducedMotion: boolean, flashScale: number): void {
    this.low = low;
    this.reducedMotion = reducedMotion;
    this.flashScale = flashScale;
    this.cap = low ? LOW_CAP : HIGH_CAP;
    this.material.uniforms.uFlashScale.value = flashScale;
    this.material.uniforms.uHdrCap.value = low ? 1.15 : 2.2;
    this.material.uniforms.uInkScale.value = low ? 0.72 : 1.0;
    if (this.count > this.cap) this.count = this.cap;
  }

  /**
   * Keyed persistent stamp handle: keeps a fixed deterministic seed, smoothly lerps
   * position/scale/rotation, fades in cleanly (~0.14s), holds at erode=0 while refreshed,
   * and fades out smoothly (~0.22s) once no longer refreshed in a frame.
   */
  upsertPersistent(key: string, spec: PersistentStampSpec): void {
    const pal = VFX_PALETTE[spec.palette];
    const mGain = midGain(pal, this.low);
    const cGain = coreGain(pal, this.low);
    const ink = spec.inkRgb ?? pal.ink;
    const mid = spec.midRgb ?? pal.mid;
    const core = spec.coreRgb ?? pal.core;
    const snx = spec.normalX ?? 0, sny = spec.normalY ?? 0, snz = spec.normalZ ?? 1;
    const nLen = Math.hypot(snx, sny, snz);
    const nx = nLen > 1e-5 ? snx / nLen : 0;
    const ny = nLen > 1e-5 ? sny / nLen : 0;
    const nz = nLen > 1e-5 ? snz / nLen : 1;

    const existing = this.persistent.get(key);
    if (existing) {
      existing.kind = spec.kind;
      existing.orient = spec.orient ?? StampOrient.Deck;
      existing.tx = spec.x; existing.ty = spec.y; existing.tz = spec.z;
      existing.tScale = spec.scale;
      existing.aspect = spec.aspect ?? 1;
      existing.tRot = spec.rotation ?? existing.tRot;
      existing.inkWidth = spec.inkWidth ?? existing.inkWidth;
      existing.hdr = spec.hdr ?? 1;
      existing.nx = nx; existing.ny = ny; existing.nz = nz;
      existing.inkRgb[0] = ink[0]; existing.inkRgb[1] = ink[1]; existing.inkRgb[2] = ink[2];
      existing.midRgb[0] = mid[0] * mGain; existing.midRgb[1] = mid[1] * mGain; existing.midRgb[2] = mid[2] * mGain;
      existing.coreRgb[0] = core[0] * cGain; existing.coreRgb[1] = core[1] * cGain; existing.coreRgb[2] = core[2] * cGain;
      if (spec.fadeInSec !== undefined) existing.fadeInSec = Math.max(0.05, spec.fadeInSec);
      if (spec.fadeOutSec !== undefined) existing.fadeOutSec = Math.max(0.08, spec.fadeOutSec);
      existing.touched = true;
      return;
    }

    if (this.persistent.size >= Math.floor(this.cap * 0.5)) return;
    this.persistent.set(key, {
      kind: spec.kind,
      orient: spec.orient ?? StampOrient.Deck,
      x: spec.x, y: spec.y, z: spec.z,
      tx: spec.x, ty: spec.y, tz: spec.z,
      scale: spec.scale * 0.85, tScale: spec.scale,
      aspect: spec.aspect ?? 1,
      rot: spec.rotation ?? 0, tRot: spec.rotation ?? 0,
      inkWidth: spec.inkWidth ?? 0.065,
      seed: spec.seed ?? keyHash01(key),
      hdr: spec.hdr ?? 1,
      nx, ny, nz,
      inkRgb: [ink[0], ink[1], ink[2]],
      midRgb: [mid[0] * mGain, mid[1] * mGain, mid[2] * mGain],
      coreRgb: [core[0] * cGain, core[1] * cGain, core[2] * cGain],
      alpha: 0,
      fadeInSec: Math.max(0.05, spec.fadeInSec ?? 0.14),
      fadeOutSec: Math.max(0.08, spec.fadeOutSec ?? 0.22),
      touched: true,
    });
  }

  /** Advance persistent stamp fade-in/out and smooth transform lerping; call once per frame. */
  endPersistentFrame(dt: number): void {
    const step = Number.isFinite(dt) ? Math.max(0, Math.min(0.1, dt)) : 0;
    if (step <= 0) return;
    const lerpK = 1 - Math.exp(-step * 14);
    for (const [key, e] of this.persistent) {
      e.x += (e.tx - e.x) * lerpK;
      e.y += (e.ty - e.y) * lerpK;
      e.z += (e.tz - e.z) * lerpK;
      e.scale += (e.tScale - e.scale) * lerpK;
      e.rot = lerpAngle(e.rot, e.tRot, lerpK);
      if (e.touched) {
        e.alpha = Math.min(1, e.alpha + step / e.fadeInSec);
        e.touched = false;
      } else {
        e.alpha = Math.max(0, e.alpha - step / e.fadeOutSec);
        if (e.alpha <= 0.002) {
          this.persistent.delete(key);
        }
      }
    }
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
    this.life[i] = Math.max(0.085, spec.life);
    this.kind[i] = spec.kind;
    this.orient[i] = spec.orient ?? StampOrient.Billboard;
    this.overshoot[i] = Math.min(1.08, spec.overshoot ?? 0);
    this.erodeStart[i] = spec.erodeStart ?? 0.32;
    this.inkWidth[i] = spec.inkWidth ?? 0.085;
    this.seed[i] = spec.seed ?? hash1(this.seedCursor++);
    this.hdr[i] = spec.hdr ?? 1;
    const snx = spec.normalX ?? 0, sny = spec.normalY ?? 0, snz = spec.normalZ ?? 1;
    const nLen = Math.hypot(snx, sny, snz);
    if (nLen > 1e-5) {
      this.nx[i] = snx / nLen; this.ny[i] = sny / nLen; this.nz[i] = snz / nLen;
    } else {
      this.nx[i] = 0; this.ny[i] = 0; this.nz[i] = 1;
    }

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

  private copySlot(dst: number, src: number): void {
    if (dst === src) return;
    this.x[dst] = this.x[src]; this.y[dst] = this.y[src]; this.z[dst] = this.z[src];
    this.vx[dst] = this.vx[src]; this.vy[dst] = this.vy[src]; this.vz[dst] = this.vz[src];
    this.scale0[dst] = this.scale0[src]; this.scale1[dst] = this.scale1[src];
    this.aspect[dst] = this.aspect[src]; this.rot[dst] = this.rot[src]; this.spin[dst] = this.spin[src];
    this.age[dst] = this.age[src]; this.life[dst] = this.life[src];
    this.kind[dst] = this.kind[src]; this.orient[dst] = this.orient[src];
    this.overshoot[dst] = this.overshoot[src]; this.erodeStart[dst] = this.erodeStart[src];
    this.inkWidth[dst] = this.inkWidth[src]; this.seed[dst] = this.seed[src]; this.hdr[dst] = this.hdr[src];
    this.nx[dst] = this.nx[src]; this.ny[dst] = this.ny[src]; this.nz[dst] = this.nz[src];
    const d3 = dst * 3, s3 = src * 3;
    this.inkRgb[d3] = this.inkRgb[s3]; this.inkRgb[d3 + 1] = this.inkRgb[s3 + 1]; this.inkRgb[d3 + 2] = this.inkRgb[s3 + 2];
    this.midRgb[d3] = this.midRgb[s3]; this.midRgb[d3 + 1] = this.midRgb[s3 + 1]; this.midRgb[d3 + 2] = this.midRgb[s3 + 2];
    this.coreRgb[d3] = this.coreRgb[s3]; this.coreRgb[d3 + 1] = this.coreRgb[s3 + 1]; this.coreRgb[d3 + 2] = this.coreRgb[s3 + 2];
  }

  private writeTransform(
    orient: number,
    px: number, py: number, pz: number,
    rot: number,
    scale: number, aspect: number,
    nx: number, ny: number, nz: number,
    camQuat: T.Quaternion | undefined,
  ): void {
    const d = this.dummy;
    d.position.set(px, py, pz);
    if (orient === StampOrient.Deck) {
      this.euler.set(-Math.PI * 0.5, 0, rot);
      d.quaternion.setFromEuler(this.euler);
    } else if (orient === StampOrient.Upright && camQuat) {
      this.camFwd.set(0, 0, 1).applyQuaternion(camQuat);
      const yaw = Math.atan2(this.camFwd.x, this.camFwd.z);
      this.euler.set(-0.38, yaw, rot, 'YXZ');
      d.quaternion.setFromEuler(this.euler);
    } else if (orient === StampOrient.NormalAligned) {
      this.normalVec.set(nx, ny, nz);
      const ref = Math.abs(this.normalVec.y) > 0.92 ? this.sideRef : this.upRef;
      this.basisX.crossVectors(ref, this.normalVec).normalize();
      this.basisY.crossVectors(this.normalVec, this.basisX).normalize();
      this.basisMat.makeBasis(this.basisX, this.basisY, this.normalVec);
      d.quaternion.setFromRotationMatrix(this.basisMat);
      if (rot !== 0) {
        this.quat.setFromAxisAngle(this.normalVec, rot);
        d.quaternion.premultiply(this.quat);
      }
    } else if (camQuat) {
      d.quaternion.copy(camQuat);
      d.rotateZ(rot);
    } else {
      d.rotation.set(0, 0, rot);
    }
    d.scale.set(scale * aspect, scale, 1);
    d.updateMatrix();
  }

  update(dt: number, camera?: T.Camera): void {
    this.time += dt;
    this.motionTime += dt * (this.reducedMotion ? 0.25 : 1);
    this.material.uniforms.uTime.value = this.time;
    this.material.uniforms.uMotionTime.value = this.motionTime;
    const camQuat = camera?.quaternion;
    let out = 0;

    // Draw persistent entries first in stable Map insertion order (zero swap flicker).
    for (const e of this.persistent.values()) {
      if (out >= this.cap) break;
      if (e.alpha <= 0.002) continue;
      this.writeTransform(e.orient, e.x, e.y, e.z, e.rot, e.scale, e.aspect, e.nx, e.ny, e.nz, camQuat);
      this.mesh.setMatrixAt(out, this.dummy.matrix);
      this.attrMeta.setXYZW(out, e.kind, 0.5, e.inkWidth, e.seed);
      this.attrShape.setXYZW(out, 0.99, e.hdr, 1, e.alpha);
      this.attrInk.setXYZ(out, e.inkRgb[0], e.inkRgb[1], e.inkRgb[2]);
      this.attrMid.setXYZ(out, e.midRgb[0], e.midRgb[1], e.midRgb[2]);
      this.attrCore.setXYZ(out, e.coreRgb[0], e.coreRgb[1], e.coreRgb[2]);
      out++;
    }

    // Order-preserving compaction eliminates B8 coplanar draw-order popping on removal.
    let write = 0;
    for (let i = 0; i < this.count; i++) {
      const prevAge = this.age[i];
      if (prevAge >= this.life[i]) continue;
      if (prevAge < 0) {
        this.age[i] = prevAge + dt;
        if (this.age[i] > 0) this.age[i] = 0; // enter smoothly at t = 0 on first visible frame
        this.copySlot(write++, i);
        continue;
      }

      // Evaluate t BEFORE incrementing age so spawn frame enters smoothly at t = 0.
      const life = this.life[i];
      const t = Math.max(0, Math.min(1, prevAge / life));
      const attackSec = Math.min(0.045, Math.max(0.022, life * 0.14));
      const fiRaw = Math.max(0, Math.min(1, (prevAge + attackSec * 0.35) / attackSec));
      const fadeIn = fiRaw * fiRaw * (3 - 2 * fiRaw);
      const foRaw = Math.max(0, Math.min(1, (t - 0.50) / 0.50));
      const fadeOut = Math.pow(1 - foRaw * foRaw * (3 - 2 * foRaw), 1.4);
      const envAlpha = fadeIn * fadeOut;
      if (out < this.cap) {
        let s = this.scale0[i] + (this.scale1[i] - this.scale0[i]) * (1 - (1 - t) * (1 - t));
        const ov = this.overshoot[i];
        if (ov > 1) {
          if (t < 0.22) {
            const k = t / 0.22;
            const sm = k * k * (3 - 2 * k);
            s *= 0.28 + (ov - 0.28) * sm;
          } else if (t < 0.46) {
            const k = (t - 0.22) / 0.24;
            const sm = k * k * (3 - 2 * k);
            s *= ov + (1 - ov) * sm;
          }
        }
        this.writeTransform(
          this.orient[i], this.x[i], this.y[i], this.z[i],
          this.rot[i], s, this.aspect[i],
          this.nx[i], this.ny[i], this.nz[i], camQuat,
        );
        this.mesh.setMatrixAt(out, this.dummy.matrix);
        this.attrMeta.setXYZW(out, this.kind[i], t, this.inkWidth[i], this.seed[i]);
        this.attrShape.setXYZW(out, this.erodeStart[i], this.hdr[i], 0, envAlpha);
        const i3 = i * 3;
        this.attrInk.setXYZ(out, this.inkRgb[i3], this.inkRgb[i3 + 1], this.inkRgb[i3 + 2]);
        this.attrMid.setXYZ(out, this.midRgb[i3], this.midRgb[i3 + 1], this.midRgb[i3 + 2]);
        this.attrCore.setXYZ(out, this.coreRgb[i3], this.coreRgb[i3 + 1], this.coreRgb[i3 + 2]);
        out++;
      }

      this.x[i] += this.vx[i] * dt;
      this.y[i] += this.vy[i] * dt;
      this.z[i] += this.vz[i] * dt;
      this.rot[i] += this.spin[i] * dt;
      this.age[i] = prevAge + dt;
      this.copySlot(write++, i);
    }
    this.count = write;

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
    this.persistent.clear();
    this.mesh.count = 0;
  }

  dispose(): void {
    this.persistent.clear();
    this.mesh.geometry.dispose();
    this.material.dispose();
    this.mesh.dispose();
    this.mesh.removeFromParent();
  }
}
