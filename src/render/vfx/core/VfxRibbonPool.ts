import * as T from 'three';
import { bindPriorityMask } from '../../abilities/PriorityMask';
import { submitInstances, uploadPrefix } from '../../InstanceUploads';
import { coreGain, midGain, VFX_PALETTE, type VfxPaletteId } from './VfxPalette';
import { hash1 } from './VfxMotion';

export const enum RibbonOrient {
  CameraFacing = 0,
  DeckAligned = 1,
}

export const enum RibbonProfile {
  HostileStrike = -1,
  Stroke = 0,
  Exhaust,
  Plasma,
  Current,
}

export interface RibbonSegmentSpec {
  palette: VfxPaletteId;
  x0: number; y0: number; z0: number;
  x1: number; y1: number; z1: number;
  w0: number; w1: number;
  /** Normalized polyline span [u0, u1] in [0, 1]. */
  u0?: number; u1?: number;
  life: number;
  orient?: RibbonOrient;
  profile?: RibbonProfile;
  /** Speed at which head advances across [0, 1] (default 0.35 -> zips fast in first 35% of life). */
  headDurationFrac?: number;
  /** Normalized age at which tail begins retracting (default 0.25). */
  tailStartFrac?: number;
  /** Apply endpoint ink caps (true only at real start/end of a polyline — zero joint seams!). */
  capStart?: boolean;
  capEnd?: boolean;
  inkWidth?: number;
  hdr?: number;
  /** Seconds until onset. Negative values start an already moving stroke mid-sweep. */
  delay?: number;
  midRgb?: readonly [number, number, number];
  coreRgb?: readonly [number, number, number];
  inkRgb?: readonly [number, number, number];
}

export interface PersistentRibbonSpec {
  /** Keep attached endpoints on their live anchors during rapid movement. */
  follow?: boolean;
  profile?: RibbonProfile;
  palette: VfxPaletteId;
  x0: number; y0: number; z0: number;
  x1: number; y1: number; z1: number;
  w0: number; w1?: number;
  /** Shared longitudinal coordinates for flowing highlights across joints. */
  u0?: number; u1?: number;
  orient?: RibbonOrient;
  inkWidth?: number;
  hdr?: number;
  capStart?: boolean;
  capEnd?: boolean;
  midRgb?: readonly [number, number, number];
  coreRgb?: readonly [number, number, number];
  inkRgb?: readonly [number, number, number];
  fadeInSec?: number;
  fadeOutSec?: number;
}

const HIGH_CAP = 1280;
const LOW_CAP = 320;

const VERTEX_SHADER = /* glsl */ `
attribute vec2 aWidths;
attribute vec4 aSpan;
attribute vec4 aStyle;
attribute vec3 aEnv;
attribute vec3 aInk;
attribute vec3 aMid;
attribute vec3 aCore;

varying vec2 vUv;
varying vec4 vSpan;
varying vec4 vStyle;
varying vec3 vEnv;
varying vec3 vInk;
varying vec3 vMid;
varying vec3 vCore;

void main(){
  vUv = uv;
  vSpan = aSpan;
  vStyle = aStyle;
  vEnv = aEnv;
  vInk = aInk;
  vMid = aMid;
  vCore = aCore;
  // True per-vertex geometric width taper along segment [w0 -> w1].
  float w = mix(aWidths.x, aWidths.y, uv.y);
  vec3 pos = vec3(position.x * w, position.y, position.z);
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(pos, 1.0);
}
`;

const FRAGMENT_SHADER = /* glsl */ `
uniform float uFlashScale;
uniform float uHdrCap;
uniform float uInkScale;
uniform float uMotionTime;

varying vec2 vUv;
varying vec4 vSpan;
varying vec4 vStyle;
varying vec3 vEnv;
varying vec3 vInk;
varying vec3 vMid;
varying vec3 vCore;

void main(){
  // vUv.x runs across width [0..1], vUv.y runs along segment [0..1].
  float u = mix(vSpan.x, vSpan.y, vUv.y);
  float tailT = vSpan.z;
  float headT = vSpan.w;

  // True animated UV travel: clip cleanly to [tailT, headT] with razor tips!
  float segLen = max(0.0001, headT - tailT);
  if(u < tailT || u > headT) discard;

  float along = clamp((u - tailT) / segLen, 0.0, 1.0);
  // Subtle taper at live head and retracting tail (smoothly zeroed at true endpoints)
  float capStart = vStyle.x;
  float capEnd = vStyle.y;
  float inkW = vStyle.z * uInkScale;
  float hdr = vStyle.w;

  float distTail = u - tailT;
  float distHead = headT - u;
  float side = vUv.x * 2.0 - 1.0;
  float across = abs(side);
  // Use the entire span for taper. Capping the first segment alone would
  // leave a visible step where a fine chain enters its second segment.
  float chain = step(.0001, vSpan.x + 1. - vSpan.y);
  float tailIsTip = max(chain,max(capStart, step(0.008, tailT)));
  float headIsTip = max(chain,max(capEnd, step(headT, 0.992)));
  float tailRamp = mix(1.0, smoothstep(0.0, max(0.015, 0.17 * segLen), distTail), tailIsTip);
  float headRamp = mix(1.0, smoothstep(0.0, max(0.015, 0.11 * segLen), distHead), headIsTip);
  float tipTaper = min(tailRamp, headRamp);
  float widthLimit = sqrt(tipTaper);

  float aa = clamp(fwidth(side) * .70,.013,.78);
  float strake = 0., hot = 0., corona = 0.;
  if(vEnv.z > 2.5){
    // Let the charged core wander inside a softer violet fringe. The
    // coordinates belong to the whole bolt, including its sharpest bends.
    // A subpixel thread collapses to a single antialiased filament.
    float fine = 1.-smoothstep(.17,.55,aa);
    float phase = u*27.4 - uMotionTime*12.7;
    float curl = sin(phase + .84*sin(2.07*phase));
    float roll = sin(phase*.47 + 1.53*curl);
    side -= (.13*curl+.07*roll)*fine*widthLimit;
    across = abs(side);
    float plume = .5 + .5*roll;
    float thread = abs(side - (.44+.24*curl)*widthLimit);
    strake = (1.-smoothstep(.008,.028+aa,thread))*fine*plume*.84;
    corona = (1.-smoothstep(.17,.97,across))*fine*(.32+.17*plume);
    hot = .76+.21*curl;
    widthLimit *= mix(.74,.32+.24*plume+.095*curl,fine);
  }else if(vEnv.z > .5){
    // At full flight speed the head is attached to the round. Combustion
    // runs backwards along the wake, with two independently fraying tips.
    float wave = 17.*u + 21.*uMotionTime;
    if(vEnv.z < 1.5){
      float rag = sin(wave + 1.2*sin(7.*u + 12.*uMotionTime));
      float broad = sin(8.*u + 11.*uMotionTime);
      float jet = smoothstep(.02,.84,u)*(.68+.09*rag+.13*broad);
      side -= (1.-u)*(.23*rag+.21*broad);
      float crease = abs(side - sign(side)*(.35+.37*u+.13*rag));
      strake = (1.-smoothstep(.035,.07+aa,crease))*smoothstep(.10,.51,u)*.74;
      widthLimit *= min(1.,.04+jet+.15*sin(u*3.14));
      hot = smoothstep(.18,.85,u);
    }else{
      // Elliptical compression fronts float along a hot ionised filament.
      float ripple = sin(wave);
      float bead = length(vec2((u-.83)*5.3,side*1.14));
      float bow = abs(length(vec2((u-.72)*7.5,side))-.84);
      float halo = (1.-smoothstep(.038,.089+aa,bow))*(.73+.21*ripple);
      float split = abs(side-(.37+.20*u)*ripple);
      float strand = (1.-smoothstep(.034,.079+aa,split))*smoothstep(.02,.32,u);
      strake = max(halo,.7*strand) * smoothstep(.12,.46,across);
      widthLimit *= .13+.18*u+.043*ripple+.59*(1.-smoothstep(.08,1.04,bead));
      hot = 1.-smoothstep(.11,.65,bead);
    }
    across = abs(side);
  }
  float outerD = across - widthLimit;
  // Proportional ink rim so needle tips pinch cleanly without leaving dark blobs
  float isTip = max(step(distTail, 0.045) * tailIsTip, step(distHead, 0.045) * headIsTip);
  float inkScale = widthLimit * (1.0 + isTip * 0.22);
  float innerLimit = max(0.0, widthLimit - inkW * inkScale);

  if(widthLimit < 0.02 || (outerD > aa && max(strake,corona) < .02)) discard;
  float outerAlpha = max(max(strake,corona), 1.0 - smoothstep(-aa, aa, outerD));
  if(outerAlpha < 0.02) discard;

  float fillMask = max(min(1.,2.*strake),1.0 - smoothstep(-aa, aa, across - innerLimit));
  // A travelling highlight, secondary filament and dark return edge give a
  // wide trail a layered profile. Merge them for subpixel filaments.
  float wave = 6.2831853 * u - 5.2 * uMotionTime;
  float crest = smoothstep(.30,.96,cos(wave));
  float detail = 1.-smoothstep(.17,.61,aa);
  float strand = side - .125*detail*innerLimit*sin(wave*2. + sin(wave));
  float coreLimit = innerLimit * (.35 + .21 * crest);
  float coreMask = 1.0 - smoothstep(-aa,aa,abs(strand)-coreLimit);
  coreMask *= .51 + .29 * along + .20 * crest;
  float thread = (1.-smoothstep(.035,.07+aa,abs(strand-.68*innerLimit))) * detail;
  coreMask = max(coreMask,thread*(.22+.43*crest));
  coreMask = max(coreMask,hot*(1.-smoothstep(innerLimit*.56,innerLimit+aa,across)));

  // Clean razor cutout end fade right at vanishing width
  float tipMask = smoothstep(0.02, 0.14, widthLimit);

  float alphaEnv = clamp(vEnv.x, 0.0, 1.0);
  float hdrEnv = clamp(vEnv.y, 0.0, 1.0);
  float underside = smoothstep(.18,.84,-side) * detail;
  vec3 rawFill = mix(vMid * (1.-.49*underside), vCore, coreMask) * hdr;
  // B3 Zero-Flash Accessibility: base chroma stays <= 1.0 even at uFlashScale == 0.
  vec3 baseCol = min(rawFill, vec3(1.0));
  vec3 overCol = max(rawFill - vec3(1.0), vec3(0.0)) * hdrEnv * uFlashScale;
  vec3 fillCol = min(baseCol + overCol, vec3(uHdrCap));
  vec3 col = mix(vInk, fillCol, fillMask);
  if(corona > 0.) col = mix(min(vMid,vec3(1.)), col, smoothstep(-aa,aa,-outerD));

  float alpha = outerAlpha * tipMask * alphaEnv;
  if(alpha < 0.025) discard;

  // A strike crosses its own warning. Keep some of its colour inside
  // the mask, while still yielding to the warning and marine stencil.
  #ifdef HAS_ABILITY_PRIORITY_MASK
    if(vEnv.z < -.5) prioritySample *= .48;
  #endif
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

interface PersistentRibbonEntry {
  x0: number; y0: number; z0: number;
  x1: number; y1: number; z1: number;
  tx0: number; ty0: number; tz0: number;
  tx1: number; ty1: number; tz1: number;
  w0: number; w1: number;
  u0: number; u1: number;
  orient: RibbonOrient;
  profile: RibbonProfile;
  capStart: number;
  capEnd: number;
  inkWidth: number;
  hdr: number;
  inkRgb: [number, number, number];
  midRgb: [number, number, number];
  coreRgb: [number, number, number];
  alpha: number;
  fadeInSec: number;
  fadeOutSec: number;
  touched: boolean;
}

export class VfxRibbonPool {
  readonly mesh: T.InstancedMesh;
  readonly material: T.ShaderMaterial;
  private cap: number;
  private low = false;
  private reducedMotion = false;
  private count = 0;

  private readonly x0 = new Float32Array(HIGH_CAP);
  private readonly y0 = new Float32Array(HIGH_CAP);
  private readonly z0 = new Float32Array(HIGH_CAP);
  private readonly x1 = new Float32Array(HIGH_CAP);
  private readonly y1 = new Float32Array(HIGH_CAP);
  private readonly z1 = new Float32Array(HIGH_CAP);
  private readonly w0 = new Float32Array(HIGH_CAP);
  private readonly w1 = new Float32Array(HIGH_CAP);
  private readonly u0 = new Float32Array(HIGH_CAP);
  private readonly u1 = new Float32Array(HIGH_CAP);
  private readonly age = new Float32Array(HIGH_CAP);
  private readonly life = new Float32Array(HIGH_CAP);
  private readonly orient = new Uint8Array(HIGH_CAP);
  private readonly profile = new Int8Array(HIGH_CAP);
  private readonly headFrac = new Float32Array(HIGH_CAP);
  private readonly tailFrac = new Float32Array(HIGH_CAP);
  private readonly capStart = new Float32Array(HIGH_CAP);
  private readonly capEnd = new Float32Array(HIGH_CAP);
  private readonly inkWidth = new Float32Array(HIGH_CAP);
  private readonly hdr = new Float32Array(HIGH_CAP);
  private readonly inkRgb = new Float32Array(HIGH_CAP * 3);
  private readonly midRgb = new Float32Array(HIGH_CAP * 3);
  private readonly coreRgb = new Float32Array(HIGH_CAP * 3);

  private readonly attrWidths: T.InstancedBufferAttribute;
  private readonly attrSpan: T.InstancedBufferAttribute;
  private readonly attrStyle: T.InstancedBufferAttribute;
  private readonly attrEnv: T.InstancedBufferAttribute;
  private readonly attrInk: T.InstancedBufferAttribute;
  private readonly attrMid: T.InstancedBufferAttribute;
  private readonly attrCore: T.InstancedBufferAttribute;
  private readonly persistent = new Map<string, PersistentRibbonEntry>();

  private readonly startVec = new T.Vector3();
  private readonly endVec = new T.Vector3();
  private readonly midVec = new T.Vector3();
  private readonly dirVec = new T.Vector3();
  private readonly acrossVec = new T.Vector3();
  private readonly normalVec = new T.Vector3();
  private readonly facingVec = new T.Vector3(0, 1, 0);
  private readonly mat = new T.Matrix4();
  private readonly upAxis = new T.Vector3(0, 1, 0);

  constructor(parent: T.Object3D, emptyPriorityTexture: T.Texture) {
    this.cap = HIGH_CAP;
    const geometry = new T.PlaneGeometry(1, 1);
    this.attrWidths = new T.InstancedBufferAttribute(new Float32Array(HIGH_CAP * 2), 2).setUsage(T.DynamicDrawUsage);
    this.attrSpan = new T.InstancedBufferAttribute(new Float32Array(HIGH_CAP * 4), 4).setUsage(T.DynamicDrawUsage);
    this.attrStyle = new T.InstancedBufferAttribute(new Float32Array(HIGH_CAP * 4), 4).setUsage(T.DynamicDrawUsage);
    this.attrEnv = new T.InstancedBufferAttribute(new Float32Array(HIGH_CAP * 3), 3).setUsage(T.DynamicDrawUsage);
    this.attrInk = new T.InstancedBufferAttribute(new Float32Array(HIGH_CAP * 3), 3).setUsage(T.DynamicDrawUsage);
    this.attrMid = new T.InstancedBufferAttribute(new Float32Array(HIGH_CAP * 3), 3).setUsage(T.DynamicDrawUsage);
    this.attrCore = new T.InstancedBufferAttribute(new Float32Array(HIGH_CAP * 3), 3).setUsage(T.DynamicDrawUsage);
    geometry.setAttribute('aWidths', this.attrWidths);
    geometry.setAttribute('aSpan', this.attrSpan);
    geometry.setAttribute('aStyle', this.attrStyle);
    geometry.setAttribute('aEnv', this.attrEnv);
    geometry.setAttribute('aInk', this.attrInk);
    geometry.setAttribute('aMid', this.attrMid);
    geometry.setAttribute('aCore', this.attrCore);

    this.material = new T.ShaderMaterial({
      uniforms: {
        uFlashScale: { value: 1 },
        uHdrCap: { value: 2.2 },
        uInkScale: { value: 1 },
        uMotionTime: { value: 0 },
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
    this.material.customProgramCacheKey = () => 'vfx-ribbon-filaments-v6';
    bindPriorityMask(this.material, emptyPriorityTexture, true, 0.9);

    this.mesh = new T.InstancedMesh(geometry, this.material, HIGH_CAP);
    this.mesh.name = 'vfx-gkip-ribbons';
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 34;
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    parent.add(this.mesh);
  }

  get activeCount(): number {
    return this.count + this.persistent.size;
  }

  /** Reserve the last 40% for primary attacks and attached effects.
   * Choose once per new stroke so a moving strand never sheds a segment. */
  get hasDetailBudget(): boolean {
    return this.activeCount < this.cap * .6;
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
   * Keyed persistent ribbon handle for continuous tracers, beams, tethers, and aura links
   * without disposable per-frame respawn flicker.
   */
  upsertPersistentRibbon(key: string, spec: PersistentRibbonSpec): void {
    const pal = VFX_PALETTE[spec.palette];
    const mGain = midGain(pal, this.low);
    const cGain = coreGain(pal, this.low);
    const ink = spec.inkRgb ?? pal.ink;
    const mid = spec.midRgb ?? pal.mid;
    const core = spec.coreRgb ?? pal.core;
    const w1 = spec.w1 ?? spec.w0;

    const existing = this.persistent.get(key);
    if (existing) {
      existing.tx0 = spec.x0; existing.ty0 = spec.y0; existing.tz0 = spec.z0;
      existing.tx1 = spec.x1; existing.ty1 = spec.y1; existing.tz1 = spec.z1;
      if (spec.follow) {
        existing.x0 = spec.x0; existing.y0 = spec.y0; existing.z0 = spec.z0;
        existing.x1 = spec.x1; existing.y1 = spec.y1; existing.z1 = spec.z1;
      }
      existing.w0 = spec.w0; existing.w1 = w1;
      existing.u0 = spec.u0 ?? 0; existing.u1 = spec.u1 ?? 1;
      existing.orient = spec.orient ?? RibbonOrient.CameraFacing;
      existing.profile = spec.profile ?? RibbonProfile.Stroke;
      existing.capStart = spec.capStart === false ? 0 : 1;
      existing.capEnd = spec.capEnd === false ? 0 : 1;
      existing.inkWidth = spec.inkWidth ?? existing.inkWidth;
      existing.hdr = spec.hdr ?? 1;
      existing.inkRgb[0] = ink[0]; existing.inkRgb[1] = ink[1]; existing.inkRgb[2] = ink[2];
      existing.midRgb[0] = mid[0] * mGain; existing.midRgb[1] = mid[1] * mGain; existing.midRgb[2] = mid[2] * mGain;
      existing.coreRgb[0] = core[0] * cGain; existing.coreRgb[1] = core[1] * cGain; existing.coreRgb[2] = core[2] * cGain;
      if (spec.fadeInSec !== undefined) existing.fadeInSec = Math.max(0.01, spec.fadeInSec);
      if (spec.fadeOutSec !== undefined) existing.fadeOutSec = Math.max(0.06, spec.fadeOutSec);
      existing.touched = true;
      return;
    }

    if (this.persistent.size >= Math.floor(this.cap * 0.5)) return;
    this.persistent.set(key, {
      x0: spec.x0, y0: spec.y0, z0: spec.z0,
      x1: spec.x1, y1: spec.y1, z1: spec.z1,
      tx0: spec.x0, ty0: spec.y0, tz0: spec.z0,
      tx1: spec.x1, ty1: spec.y1, tz1: spec.z1,
      w0: spec.w0, w1,
      u0: spec.u0 ?? 0, u1: spec.u1 ?? 1,
      orient: spec.orient ?? RibbonOrient.CameraFacing,
      profile: spec.profile ?? RibbonProfile.Stroke,
      capStart: spec.capStart === false ? 0 : 1,
      capEnd: spec.capEnd === false ? 0 : 1,
      inkWidth: spec.inkWidth ?? 0.14,
      hdr: spec.hdr ?? 1,
      inkRgb: [ink[0], ink[1], ink[2]],
      midRgb: [mid[0] * mGain, mid[1] * mGain, mid[2] * mGain],
      coreRgb: [core[0] * cGain, core[1] * cGain, core[2] * cGain],
      alpha: 0,
      fadeInSec: Math.max(0.01, spec.fadeInSec ?? 0.10),
      fadeOutSec: Math.max(0.06, spec.fadeOutSec ?? 0.16),
      touched: true,
    });
  }

  endPersistentFrame(dt: number): void {
    const step = Number.isFinite(dt) ? Math.max(0, Math.min(0.1, dt)) : 0;
    if (step <= 0) return;
    const lerpK = 1 - Math.exp(-step * 20);
    for (const [key, e] of this.persistent) {
      e.x0 += (e.tx0 - e.x0) * lerpK;
      e.y0 += (e.ty0 - e.y0) * lerpK;
      e.z0 += (e.tz0 - e.z0) * lerpK;
      e.x1 += (e.tx1 - e.x1) * lerpK;
      e.y1 += (e.ty1 - e.y1) * lerpK;
      e.z1 += (e.tz1 - e.z1) * lerpK;
      if (e.touched) {
        e.alpha = Math.min(1, e.alpha + step / e.fadeInSec);
        e.touched = false;
      } else {
        // On impact the round is gone. Shed the hot head immediately
        // and let only a tapered strand of its wake evaporate.
        if (e.profile !== RibbonProfile.Stroke) {
          e.profile = RibbonProfile.Stroke;
          e.w0 *= .09;
          e.w1 *= .28;
        }
        e.alpha = Math.max(0, e.alpha - step / e.fadeOutSec);
        if (e.alpha <= 0.002) {
          this.persistent.delete(key);
        }
      }
    }
  }

  segment(spec: RibbonSegmentSpec): boolean {
    if (this.count >= this.cap) return false;
    const dx = spec.x1 - spec.x0, dy = spec.y1 - spec.y0, dz = spec.z1 - spec.z0;
    if (dx * dx + dy * dy + dz * dz < 1e-6) return false;
    const i = this.count++;
    const pal = VFX_PALETTE[spec.palette];
    const i3 = i * 3;
    this.x0[i] = spec.x0; this.y0[i] = spec.y0; this.z0[i] = spec.z0;
    this.x1[i] = spec.x1; this.y1[i] = spec.y1; this.z1[i] = spec.z1;
    this.w0[i] = spec.w0; this.w1[i] = spec.w1;
    this.u0[i] = spec.u0 ?? 0; this.u1[i] = spec.u1 ?? 1;
    this.age[i] = -(spec.delay ?? 0);
    this.life[i] = Math.max(0.065, spec.life);
    this.orient[i] = spec.orient ?? RibbonOrient.CameraFacing;
    this.profile[i] = spec.profile ?? RibbonProfile.Stroke;
    this.headFrac[i] = Math.max(0.01, Math.min(0.95, spec.headDurationFrac ?? 0.30));
    this.tailFrac[i] = Math.max(0.0, Math.min(0.9, spec.tailStartFrac ?? 0.22));
    this.capStart[i] = spec.capStart ? 1 : 0;
    this.capEnd[i] = spec.capEnd ? 1 : 0;
    this.inkWidth[i] = spec.inkWidth ?? 0.19;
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

  /** Emit a connected polyline with shared UV span [0, 1] and zero joint ink seams. */
  polyline(
    points: readonly number[],
    palette: VfxPaletteId,
    widthStart: number,
    widthEnd: number,
    life: number,
    opts?: {
      orient?: RibbonOrient;
      profile?: RibbonProfile;
      headDurationFrac?: number;
      tailStartFrac?: number;
      inkWidth?: number;
      hdr?: number;
      delay?: number;
      midRgb?: readonly [number, number, number];
      coreRgb?: readonly [number, number, number];
    },
  ): number {
    const segs = Math.floor(points.length / 3) - 1;
    if (segs <= 0) return 0;
    let added = 0;
    for (let s = 0; s < segs; s++) {
      const a = s * 3, b = a + 3;
      const u0 = s / segs, u1 = (s + 1) / segs;
      const w0 = widthStart + (widthEnd - widthStart) * u0;
      const w1 = widthStart + (widthEnd - widthStart) * u1;
      if (this.segment({
        palette,
        x0: points[a], y0: points[a + 1], z0: points[a + 2],
        x1: points[b], y1: points[b + 1], z1: points[b + 2],
        w0, w1, u0, u1, life,
        orient: opts?.orient,
        profile: opts?.profile,
        headDurationFrac: opts?.headDurationFrac,
        tailStartFrac: opts?.tailStartFrac,
        capStart: s === 0,
        capEnd: s === segs - 1,
        inkWidth: opts?.inkWidth,
        hdr: opts?.hdr,
        delay: opts?.delay,
        midRgb: opts?.midRgb,
        coreRgb: opts?.coreRgb,
      })) added++;
    }
    return added;
  }

  /** Sweeping quadratic Bezier whip with animated UV travel. */
  bezierWhip(
    x0: number, y0: number, z0: number,
    cx: number, cy: number, cz: number,
    x1: number, y1: number, z1: number,
    palette: VfxPaletteId,
    widthStart: number,
    widthEnd: number,
    life: number,
    steps = 8,
    hdr = 1,
    orient = RibbonOrient.CameraFacing,
    delay = 0,
    headDurationFrac = 0.24,
    tailStartFrac = 0.16,
  ): number {
    const pts: number[] = [];
    const n = this.reducedMotion ? Math.max(4, Math.floor(steps * 0.6)) : steps;
    for (let i = 0; i <= n; i++) {
      const t = i / n, omt = 1 - t;
      pts.push(
        omt * omt * x0 + 2 * omt * t * cx + t * t * x1,
        omt * omt * y0 + 2 * omt * t * cy + t * t * y1,
        omt * omt * z0 + 2 * omt * t * cz + t * t * z1,
      );
    }
    return this.polyline(pts, palette, widthStart, widthEnd, life, {
      orient,
      headDurationFrac,
      tailStartFrac,
      hdr,
      delay,
    });
  }

  /** Sweeping circular arc slash (weapon/dash/claw smears). */
  arcSlash(
    cx: number, y: number, cz: number,
    radius: number,
    startAngle: number,
    sweep: number,
    palette: VfxPaletteId,
    width: number,
    life: number,
    steps = 10,
    hdr = 1.15,
    orient = RibbonOrient.DeckAligned,
    delay = 0,
  ): number {
    const pts: number[] = [];
    for (let i = 0; i <= steps; i++) {
      const a = startAngle + (sweep * i) / steps;
      pts.push(cx + Math.cos(a) * radius, y, cz + Math.sin(a) * radius);
    }
    return this.polyline(pts, palette, width * 0.45, width, life, {
      orient,
      headDurationFrac: 0.22,
      tailStartFrac: 0.18,
      inkWidth: 0.18,
      hdr,
      delay,
    });
  }

  /** Razor-tapered zipping projectile tracer needle (hairline ink, soft core). */
  tracer(
    x0: number, y0: number, z0: number,
    x1: number, y1: number, z1: number,
    palette: VfxPaletteId,
    width = 0.046,
    life = 0.065,
    hdr = 1.15,
  ): boolean {
    return this.segment({
      palette,
      x0, y0, z0, x1, y1, z1,
      w0: width * 0.28, w1: width,
      u0: 0, u1: 1,
      life: Math.max(0.065, life),
      headDurationFrac: 0.18,
      tailStartFrac: 0.10,
      capStart: true,
      capEnd: true,
      inkWidth: 0.06,
      hdr,
    });
  }

  /** Incandescent tapered ricochet spark needle bouncing off armor or walls. */
  ricochet(
    x0: number, y0: number, z0: number,
    x1: number, y1: number, z1: number,
    palette: VfxPaletteId = 'ballistic',
    width = 0.052,
    life = 0.105,
    hdr = 1.72,
  ): boolean {
    return this.segment({
      palette,
      x0, y0, z0, x1, y1, z1,
      w0: width, w1: width * 0.06,
      u0: 0, u1: 1,
      life,
      headDurationFrac: 0.18,
      tailStartFrac: 0.08,
      capStart: true,
      capEnd: true,
      inkWidth: 0.03,
      hdr,
    });
  }

  /** Smooth continuous-wave lightning bolt with optional soft fork (zero 24Hz strobe!). */
  lightningBolt(
    x0: number, y0: number, z0: number,
    x1: number, y1: number, z1: number,
    palette: VfxPaletteId,
    width = 0.16,
    life = 0.18,
    seed = 1,
    forks = 1,
    delay = 0,
    hdr = 1.18,
  ): number {
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
    const len = Math.hypot(dx, dy, dz);
    if (len < 0.05) return 0;
    const safeLife = Math.max(0.14, life);
    const steps = Math.max(4, Math.min(10, Math.round(len * 1.45)));
    const phase = this.material.uniforms.uMotionTime.value * 4.2 + seed;
    // Perpendicular basis
    let px = -dz, pz = dx;
    const pl = Math.hypot(px, pz) || 1;
    px /= pl; pz /= pl;

    const pts: number[] = [];
    const jitterScale = Math.min(0.42, len * 0.12) * (this.reducedMotion ? 0.35 : 1);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const env = Math.sin(t * Math.PI);
      const j = (Math.sin(t * 9.4 + phase) * 0.62 + Math.cos(t * 15.7 - phase * 0.7) * 0.38) * jitterScale * env;
      const jy = Math.sin(t * 11.3 + phase * 0.8 + seed) * jitterScale * 0.30 * env;
      pts.push(x0 + dx * t + px * j, y0 + dy * t + jy, z0 + dz * t + pz * j);
    }
    let added = this.polyline(pts, palette, width, width * 0.68, safeLife, {
      headDurationFrac: 0.22,
      tailStartFrac: 0.42,
      inkWidth: 0.22,
      hdr,
      delay,
    });
    if (forks > 0 && !this.low && steps >= 4) {
      const fi = Math.floor(steps * 0.42) * 3;
      const fx0 = pts[fi], fy0 = pts[fi + 1], fz0 = pts[fi + 2];
      const side = hash1(seed + 31) > 0.5 ? 1 : -1;
      const flen = Math.min(1.65, len * 0.34);
      const fx1 = fx0 + (dx / len) * flen * 0.65 + px * side * flen * 0.68;
      const fy1 = fy0 + dy * 0.1;
      const fz1 = fz0 + (dz / len) * flen * 0.65 + pz * side * flen * 0.68;
      const pal = VFX_PALETTE[palette];
      added += this.polyline(
        [fx0, fy0, fz0, (fx0 + fx1) * 0.5 + px * side * 0.16, (fy0 + fy1) * 0.5, (fz0 + fz1) * 0.5 + pz * side * 0.16, fx1, fy1, fz1],
        palette,
        width * 0.52,
        width * 0.16,
        safeLife * 0.88,
        { headDurationFrac: 0.22, tailStartFrac: 0.36, inkWidth: 0.24, hdr: hdr * 0.9, delay: delay + 0.01, midRgb: pal.accent },
      );
    }
    return added;
  }

  /** Multi-layer piercing kinetic lance (inked outer sheath + blazing HDR core + twin wake chevrons). */
  kineticLance(
    x0: number, y0: number, z0: number,
    x1: number, y1: number, z1: number,
    palette: VfxPaletteId,
    width = 0.72,
    life = 0.24,
  ): number {
    const dx = x1 - x0, dz = z1 - z0;
    const len = Math.hypot(dx, dz) || 1;
    const rx = -dz / len, rz = dx / len;
    let added = 0;
    // Outer forged-ink sheath
    if (this.segment({
      palette,
      x0, y0, z0, x1, y1, z1,
      w0: width * 0.95, w1: width * 0.55,
      u0: 0, u1: 1, life,
      orient: RibbonOrient.CameraFacing,
      headDurationFrac: 0.08,
      tailStartFrac: 0.22,
      capStart: true, capEnd: true,
      inkWidth: 0.22, hdr: 1.08,
    })) added++;
    // Blazing white-hot kinetic inner core (peaks at 5.5 HDR cap on High)
    if (this.segment({
      palette,
      x0, y0: y0 + 0.02, z0, x1, y1: y1 + 0.02, z1,
      w0: width * 0.44, w1: width * 0.22,
      u0: 0, u1: 1, life: life * 0.82,
      orient: RibbonOrient.CameraFacing,
      headDurationFrac: 0.06,
      tailStartFrac: 0.16,
      capStart: true, capEnd: true,
      inkWidth: 0.08, hdr: 1.45,
      midRgb: VFX_PALETTE[palette].core,
      coreRgb: VFX_PALETTE[palette].core,
    })) added++;
    // Twin rail-wake streaks flanking the lance on High
    if (!this.low) {
      for (const side of [-1, 1]) {
        const off = side * width * 0.58;
        if (this.segment({
          palette,
          x0: x0 + rx * off, y0: y0 - 0.05, z0: z0 + rz * off,
          x1: x1 + rx * off * 0.3, y1: y1 - 0.05, z1: z1 + rz * off * 0.3,
          w0: width * 0.18, w1: width * 0.06,
          u0: 0, u1: 1, life: life * 0.72,
          orient: RibbonOrient.DeckAligned,
          headDurationFrac: 0.08, tailStartFrac: 0.12,
          capStart: true, capEnd: true,
          inkWidth: 0.18, hdr: 1.15,
          midRgb: VFX_PALETTE[palette].accent,
        })) added++;
      }
    }
    return added;
  }

  private copySlot(dst: number, src: number): void {
    if (dst === src) return;
    this.x0[dst] = this.x0[src]; this.y0[dst] = this.y0[src]; this.z0[dst] = this.z0[src];
    this.x1[dst] = this.x1[src]; this.y1[dst] = this.y1[src]; this.z1[dst] = this.z1[src];
    this.w0[dst] = this.w0[src]; this.w1[dst] = this.w1[src];
    this.u0[dst] = this.u0[src]; this.u1[dst] = this.u1[src];
    this.age[dst] = this.age[src]; this.life[dst] = this.life[src];
    this.orient[dst] = this.orient[src];
    this.profile[dst] = this.profile[src];
    this.headFrac[dst] = this.headFrac[src]; this.tailFrac[dst] = this.tailFrac[src];
    this.capStart[dst] = this.capStart[src]; this.capEnd[dst] = this.capEnd[src];
    this.inkWidth[dst] = this.inkWidth[src]; this.hdr[dst] = this.hdr[src];
    const d3 = dst * 3, s3 = src * 3;
    this.inkRgb[d3] = this.inkRgb[s3]; this.inkRgb[d3 + 1] = this.inkRgb[s3 + 1]; this.inkRgb[d3 + 2] = this.inkRgb[s3 + 2];
    this.midRgb[d3] = this.midRgb[s3]; this.midRgb[d3 + 1] = this.midRgb[s3 + 1]; this.midRgb[d3 + 2] = this.midRgb[s3 + 2];
    this.coreRgb[d3] = this.coreRgb[s3]; this.coreRgb[d3 + 1] = this.coreRgb[s3 + 1]; this.coreRgb[d3 + 2] = this.coreRgb[s3 + 2];
  }

  private writeSegment(
    out: number,
    x0: number, y0: number, z0: number,
    x1: number, y1: number, z1: number,
    w0: number, w1: number,
    u0: number, u1: number, tailT: number, headT: number,
    orient: number,
    capStart: number, capEnd: number, inkWidth: number, hdr: number,
    alphaEnv: number, hdrEnv: number,
    ir: number, ig: number, ib: number,
    mr: number, mg: number, mb: number,
    cr: number, cg: number, cb: number,
    profile = RibbonProfile.Stroke,
  ): boolean {
    this.startVec.set(x0, y0, z0);
    this.endVec.set(x1, y1, z1);
    this.dirVec.subVectors(this.endVec, this.startVec);
    const len = this.dirVec.length();
    if (len < 1e-4) return false;
    this.dirVec.multiplyScalar(1 / len);

    if (orient === RibbonOrient.DeckAligned) {
      this.normalVec.copy(this.upAxis);
      this.acrossVec.crossVectors(this.dirVec, this.normalVec);
    } else {
      this.acrossVec.crossVectors(this.dirVec, this.facingVec);
      if (this.acrossVec.lengthSq() < 1e-5) this.acrossVec.crossVectors(this.dirVec, this.upAxis);
    }
    if (this.acrossVec.lengthSq() < 1e-5) return false;
    this.acrossVec.normalize();
    this.normalVec.crossVectors(this.acrossVec, this.dirVec).normalize();

    // Butt-joined quads expose tiny wedges at sharp turns. Overlap only
    // inner ends, extending UVs in step so the moving tip remains pinned.
    const startOverlap = capStart ? 0 : Math.min(len * .24, w0 * .32);
    const endOverlap = capEnd ? 0 : Math.min(len * .24, w1 * .32);
    const rate = (u1 - u0) / len;
    this.startVec.addScaledVector(this.dirVec, -startOverlap);
    this.endVec.addScaledVector(this.dirVec, endOverlap);
    this.dirVec.multiplyScalar(len + startOverlap + endOverlap);
    this.midVec.addVectors(this.startVec, this.endVec).multiplyScalar(0.5);
    this.mat.makeBasis(this.acrossVec, this.dirVec, this.normalVec).setPosition(this.midVec);
    this.mesh.setMatrixAt(out, this.mat);
    const breadth = profile === RibbonProfile.Current ? 1.54 : 1;
    this.attrWidths.setXY(out, w0 * breadth, w1 * breadth);
    this.attrSpan.setXYZW(out, Math.max(0, u0 - startOverlap * rate), Math.min(1, u1 + endOverlap * rate), tailT, headT);
    this.attrStyle.setXYZW(out, capStart, capEnd, inkWidth, hdr);
    this.attrEnv.setXYZ(out, alphaEnv, hdrEnv, profile);
    this.attrInk.setXYZ(out, ir, ig, ib);
    this.attrMid.setXYZ(out, mr, mg, mb);
    this.attrCore.setXYZ(out, cr, cg, cb);
    return true;
  }

  private static smoothstep(e0: number, e1: number, x: number): number {
    const k = Math.max(0, Math.min(1, (x - e0) / Math.max(1e-5, e1 - e0)));
    return k * k * (3 - 2 * k);
  }

  update(dt: number, motionTime: number, camera?: T.Camera): void {
    this.material.uniforms.uMotionTime.value = motionTime;
    if (camera) {
      this.facingVec.setFromMatrixColumn(camera.matrixWorld, 2);
    }
    let out = 0;

    // Render persistent ribbons in stable insertion order.
    for (const e of this.persistent.values()) {
      if (out >= this.cap) break;
      if (e.alpha <= 0.002) continue;
      if (this.writeSegment(
        out,
        e.x0, e.y0, e.z0, e.x1, e.y1, e.z1,
        e.w0, e.w1, e.u0, e.u1, 0, 1,
        e.orient, e.capStart, e.capEnd, e.inkWidth, e.hdr,
        e.alpha, e.alpha * 0.65,
        e.inkRgb[0], e.inkRgb[1], e.inkRgb[2],
        e.midRgb[0], e.midRgb[1], e.midRgb[2],
        e.coreRgb[0], e.coreRgb[1], e.coreRgb[2],
        e.profile,
      )) out++;
    }

    let write = 0;
    for (let i = 0; i < this.count; i++) {
      const prevAge = this.age[i];
      if (prevAge >= this.life[i]) continue;
      if (prevAge < 0) {
        this.age[i] = prevAge + dt;
        if (this.age[i] > 0) this.age[i] = 0;
        this.copySlot(write++, i);
        continue;
      }

      // Evaluate t BEFORE incrementing age; time-capped smooth attack prevents long ribbons fading in too slowly.
      const life = this.life[i];
      const t = Math.max(0, Math.min(1, prevAge / life));
      const headT = Math.min(1, t / this.headFrac[i]);
      const tailT = t <= this.tailFrac[i] ? 0 : Math.min(1, (t - this.tailFrac[i]) / Math.max(0.01, 1 - this.tailFrac[i]));
      const attackSec = Math.min(0.036, Math.max(0.018, life * 0.16));
      const fadeIn = VfxRibbonPool.smoothstep(0, attackSec, prevAge + attackSec * 0.35);
      const alphaEnv = fadeIn * (1 - VfxRibbonPool.smoothstep(0.55, 1.0, t));
      const hdrEnv = fadeIn * (1 - VfxRibbonPool.smoothstep(0.32, 0.85, t));

      if (out < this.cap) {
        const i3 = i * 3;
        if (this.writeSegment(
          out,
          this.x0[i], this.y0[i], this.z0[i], this.x1[i], this.y1[i], this.z1[i],
          this.w0[i], this.w1[i], this.u0[i], this.u1[i], tailT, headT,
          this.orient[i], this.capStart[i], this.capEnd[i], this.inkWidth[i], this.hdr[i],
          alphaEnv, hdrEnv,
          this.inkRgb[i3], this.inkRgb[i3 + 1], this.inkRgb[i3 + 2],
          this.midRgb[i3], this.midRgb[i3 + 1], this.midRgb[i3 + 2],
          this.coreRgb[i3], this.coreRgb[i3 + 1], this.coreRgb[i3 + 2],
          this.profile[i],
        )) out++;
      }

      this.age[i] = prevAge + dt;
      this.copySlot(write++, i);
    }
    this.count = write;

    submitInstances(this.mesh, out);
    if (out > 0) {
      uploadPrefix(this.attrWidths, out);
      uploadPrefix(this.attrSpan, out);
      uploadPrefix(this.attrStyle, out);
      uploadPrefix(this.attrEnv, out);
      uploadPrefix(this.attrInk, out);
      uploadPrefix(this.attrMid, out);
      uploadPrefix(this.attrCore, out);
    }
  }

  warm(): () => void {
    const prevCount = this.mesh.count;
    if (prevCount === 0) {
      this.mat.makeScale(0.001, 0.001, 0.001).setPosition(0, -40, 0);
      this.mesh.setMatrixAt(0, this.mat);
      this.attrWidths.setXY(0, 0.05, 0.05);
      this.attrSpan.setXYZW(0, 0, 1, 0, 1);
      this.attrStyle.setXYZW(0, 1, 1, 0.2, 1);
      this.attrEnv.setXYZ(0, 1, 1, RibbonProfile.Stroke);
      this.attrInk.setXYZ(0, 0, 0, 0);
      this.attrMid.setXYZ(0, 1, 1, 1);
      this.attrCore.setXYZ(0, 1, 1, 1);
      this.mesh.count = 1;
      this.mesh.instanceMatrix.needsUpdate = true;
      this.attrWidths.needsUpdate = true;
      this.attrSpan.needsUpdate = true;
      this.attrStyle.needsUpdate = true;
      this.attrEnv.needsUpdate = true;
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
