import * as T from 'three';
import { bindPriorityMask } from '../../abilities/PriorityMask';
import { FIELD_VISIBILITY, type CasterVisibility } from '../../abilities/CasterVisibility';
import { submitInstances, uploadPrefix } from '../../InstanceUploads';
import { coreGain, midGain, VFX_PALETTE, type VfxPaletteId } from './VfxPalette';
import { hash1 } from './VfxMotion';
import { IMPACT_STAMPS, RESIDUE_STAMPS, FIELD_STAMPS } from './impactShaders';
import { PYRO_STAMPS } from '../pyroShaders';
import { CRYO_STAMPS } from '../cryoShaders';
import { KINETIC_STAMPS } from '../kineticStamps';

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
  BurningFuel = 14,
  SolarFlare = 15,
  FrostLane = 16,
  TimeDebt = 17,
  RailShear = 18,
  DeckFault = 19,
  Flashfire = 20,
  Phoenix = 21,
  SolarOrb = 22,
  FireWhirl = 23,
  IceWave = 24,
  GlacialRift = 25,
  Fireball = 26,
  IonSplash = 27,
  Fuse = 28,
  PistolFlash = 29,
  ScatterFlash = 30,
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
  /** Fixed radial cover snapshot for a transient explosion or fracture. */
  coverRow?: number;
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
  /** Fraction of a timed effect elapsed, read from the simulation. */
  progress?: number;
  /** The marine's moving overdrive must stop at opaque room cover. */
  clipToCaster?: boolean;
  /** A stationary zone reuses the radial map from its landing. */
  coverRow?: number;
  /** Track an attached origin exactly, including the frame of a dash. */
  follow?: boolean;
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
varying vec2 vWorldXZ;

void main(){
  vUv = uv;
  vMeta = aMeta;
  vShape = aShape;
  vInk = aInk;
  vMid = aMid;
  vCore = aCore;
  vec4 world = modelMatrix * instanceMatrix * vec4(position,1.);
  vWorldXZ = world.xz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const FRAGMENT_SHADER = /* glsl */ `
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
varying vec2 vWorldXZ;
${FIELD_VISIBILITY}

float sHash(vec2 p){
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

${IMPACT_STAMPS}
${RESIDUE_STAMPS}
${FIELD_STAMPS}
${PYRO_STAMPS}
${KINETIC_STAMPS}
${CRYO_STAMPS}

vec4 paintMark(int kind, vec2 p, float t, float seed, float erode){
  if(kind == ${StampKind.ImpactStar} || kind == ${StampKind.ElectricBurst})
    return discharge(p,t,seed,erode,vMeta.z*uInkScale,kind == ${StampKind.ElectricBurst});
  if(kind == ${StampKind.ShockCrescent} || kind == ${StampKind.ShockRing})
    return pressure(p,t,seed,erode,kind == ${StampKind.ShockCrescent});
  if(kind == ${StampKind.FlameLick} || kind == ${StampKind.BurningFuel} || kind == ${StampKind.SolarFlare})
    return pyroStamp(float(kind),p,seed,erode);
  if(kind == ${StampKind.SmokePuff}) return vapour(p,t,seed,erode);
  if(kind == ${StampKind.Fireball}) return fireball(p,t,seed,erode);
  if(kind == ${StampKind.IonSplash}) return ionSplash(p,t,seed,erode);
  if(kind == ${StampKind.Fuse}) return fuse(p,t);
  if(kind == ${StampKind.FrostHex} || kind == ${StampKind.FrostLane})
    return frostMark(p,seed,erode,kind == ${StampKind.FrostLane});
  if(kind == ${StampKind.TimeDebt}) return debtMark(p,t);
  if(kind == ${StampKind.IceWave}) return iceWave(p,t,seed,vShape.z > .5);
  if(kind == ${StampKind.GlacialRift}) return glacialRift(p,t,seed,erode);
  if(kind == ${StampKind.ScorchCrack}) return scorch(p,t,seed,erode);
  if(kind == ${StampKind.MuzzleFlare}) return boreJet(p,t,seed,erode);
  if(kind == ${StampKind.PistolFlash} || kind == ${StampKind.ScatterFlash})
    return ventFlash(p,t,seed,erode,kind == ${StampKind.ScatterFlash});
  if(kind == ${StampKind.TacticalZone}) return supportField(p,seed,erode);
  if(kind == ${StampKind.GravityVortex}) return vortex(p,seed,erode);
  if(kind == ${StampKind.AcidSplash}) return causticSpray(p,t,seed,erode);
  if(kind == ${StampKind.ReticleMarker}) return locator(p,erode);
  if(kind == ${StampKind.HealPulse}) return restoration(p,t,erode);
  if(kind == ${StampKind.RailShear}) return kineticRail(p,t,seed,erode);
  if(kind == ${StampKind.DeckFault}) return kineticFault(p,t,seed,erode);
  if(kind == ${StampKind.Flashfire}) return flashfireMark(p,t,seed,erode);
  if(kind == ${StampKind.Phoenix}) return phoenixMark(p,seed,erode);
  if(kind == ${StampKind.SolarOrb}) return solarMark(p,seed,erode);
  if(kind == ${StampKind.FireWhirl}) return fireWhirlMark(p,seed,erode);
  return vec4(0.);
}

void main(){
  float t = clamp(vMeta.y,0.,1.);
  float erode = clamp((t-vShape.x)/max(.01,1.-vShape.x),0.,1.);
  vec4 mark = paintMark(int(vMeta.x+.5), vUv*2.-1., t, vMeta.w, erode*erode);
  float env = clamp(vShape.w,0.,1.);
  // Positive tags identify persistent marks. 1 = unmasked, 2 = caster,
  // 3 and above = fixed fields. Transient masks use negative row numbers.
  if(vShape.z > 1.5) env *= fieldCoverage(vWorldXZ,int(vShape.z-1.5));
  if(vShape.z < -.5) env *= fieldCoverage(vWorldXZ,int(.5-vShape.z));
  float alpha = clamp(mark.a,0.,1.)*env;
  if(alpha < .012) discard;

  // Every mark shares the same HDR ceiling, accessibility and danger mask.
  float hdrEnv = env * (vShape.z > .5 ? .65 : 1.-smoothstep(.32,.85,t));
  vec3 lit = max(vec3(0.),mark.rgb*vShape.y);
  vec3 col = min(lit,vec3(1.)) + max(lit-1.,vec3(0.))*hdrEnv*uFlashScale;
  gl_FragColor = vec4(min(col,vec3(uHdrCap)),alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

interface PersistentStampEntry {
  progress: number;
  coverRow: number;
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
  private readonly coverRows = new Uint8Array(HIGH_CAP);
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
  private seedCursor = 1;

  constructor(parent: T.Object3D, emptyPriorityTexture: T.Texture, cover: CasterVisibility) {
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
        casterCover: { value: cover.texture },
        fieldOrigins: { value: cover.origins },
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
    this.material.customProgramCacheKey = () => 'vfx-marks-v8';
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
      existing.progress = spec.progress ?? .5;
      existing.coverRow = spec.clipToCaster ? 0 : (spec.coverRow || -1);
      existing.orient = spec.orient ?? StampOrient.Deck;
      existing.tx = spec.x; existing.ty = spec.y; existing.tz = spec.z;
      if (spec.follow) {
        existing.x = spec.x; existing.y = spec.y; existing.z = spec.z;
        existing.rot = spec.rotation ?? existing.rot;
      }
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
      kind: spec.kind, coverRow: spec.clipToCaster ? 0 : (spec.coverRow || -1), progress: spec.progress ?? .5,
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
    this.coverRows[i] = spec.coverRow ?? 0;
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
    this.coverRows[dst] = this.coverRows[src];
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

  update(dt: number, motionTime: number, camera?: T.Camera): void {
    this.material.uniforms.uMotionTime.value = motionTime;
    const camQuat = camera?.quaternion;
    let out = 0;

    // Draw persistent entries first in stable Map insertion order (zero swap flicker).
    for (const e of this.persistent.values()) {
      if (out >= this.cap) break;
      if (e.alpha <= 0.002) continue;
      this.writeTransform(e.orient, e.x, e.y, e.z, e.rot, e.scale, e.aspect, e.nx, e.ny, e.nz, camQuat);
      this.mesh.setMatrixAt(out, this.dummy.matrix);
      this.attrMeta.setXYZW(out, e.kind, e.progress, e.inkWidth, e.seed);
      this.attrShape.setXYZW(out, 0.99, e.hdr, e.coverRow + 2, e.alpha);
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
        this.attrShape.setXYZW(out, this.erodeStart[i], this.hdr[i], -this.coverRows[i], envAlpha);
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
