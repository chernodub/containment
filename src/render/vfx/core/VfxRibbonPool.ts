import * as T from 'three';
import { bindPriorityMask } from '../../abilities/PriorityMask';
import { submitInstances, uploadPrefix } from '../../InstanceUploads';
import { coreGain, midGain, VFX_PALETTE, type VfxPaletteId } from './VfxPalette';
import { hash1, steppedClock } from './VfxMotion';

export const enum RibbonOrient {
  CameraFacing = 0,
  DeckAligned = 1,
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
  /** Speed at which head advances across [0, 1] (default 0.35 -> zips fast in first 35% of life). */
  headDurationFrac?: number;
  /** Normalized age at which tail begins retracting (default 0.25). */
  tailStartFrac?: number;
  /** Apply endpoint ink caps (true only at real start/end of a polyline — zero joint seams!). */
  capStart?: boolean;
  capEnd?: boolean;
  inkWidth?: number;
  hdr?: number;
  delay?: number;
  midRgb?: readonly [number, number, number];
  coreRgb?: readonly [number, number, number];
  inkRgb?: readonly [number, number, number];
}

const HIGH_CAP = 1280;
const LOW_CAP = 320;

const VERTEX_SHADER = /* glsl */ `
attribute vec2 aWidths;
attribute vec4 aSpan;
attribute vec4 aStyle;
attribute vec3 aInk;
attribute vec3 aMid;
attribute vec3 aCore;

varying vec2 vUv;
varying vec4 vSpan;
varying vec4 vStyle;
varying vec3 vInk;
varying vec3 vMid;
varying vec3 vCore;

void main(){
  vUv = uv;
  vSpan = aSpan;
  vStyle = aStyle;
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

varying vec2 vUv;
varying vec4 vSpan;
varying vec4 vStyle;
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
  float across = abs(vUv.x * 2.0 - 1.0);
  // Silky razor taper to ZERO width at true endpoints and retracting live tips (zero floating stub!)
  float tailIsTip = max(capStart, step(0.008, tailT));
  float headIsTip = max(capEnd, step(headT, 0.992));
  float tailRamp = mix(1.0, smoothstep(0.0, max(0.025, 0.24 * segLen), distTail), tailIsTip);
  float headRamp = mix(1.0, smoothstep(0.0, max(0.02, 0.14 * segLen), distHead), headIsTip);
  float tipTaper = min(tailRamp, headRamp);
  float widthLimit = sqrt(tipTaper);

  float aa = max(0.022, fwidth(across) * 1.1);
  float outerD = across - widthLimit;
  // Proportional ink rim so needle tips pinch cleanly without leaving dark blobs
  float isTip = max(step(distTail, 0.045) * tailIsTip, step(distHead, 0.045) * headIsTip);
  float inkScale = widthLimit * (1.0 + isTip * 0.22);
  float innerLimit = max(0.0, widthLimit - inkW * inkScale);

  if(widthLimit < 0.02 || outerD > aa) discard;
  float outerAlpha = 1.0 - smoothstep(-aa, aa, outerD);
  if(outerAlpha < 0.02) discard;

  float fillMask = 1.0 - smoothstep(-aa, aa, across - innerLimit);
  float coreLimit = innerLimit * 0.46;
  float coreMask = (1.0 - smoothstep(-aa, aa, across - coreLimit)) * (0.45 + 0.55 * along);

  // Clean razor cutout end fade right at vanishing width
  float tipMask = smoothstep(0.02, 0.14, widthLimit);

  float effHdr = min(hdr, 1.0) * mix(0.84, 1.0, uFlashScale) + max(0.0, hdr - 1.0) * (0.18 + 0.82 * uFlashScale);
  vec3 fillCol = mix(vMid, vCore, coreMask);
  fillCol = min(fillCol * effHdr, vec3(uHdrCap));
  vec3 col = mix(vInk, fillCol, fillMask);

  float alpha = outerAlpha * tipMask;
  if(alpha < 0.03) discard;

  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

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
  private readonly attrInk: T.InstancedBufferAttribute;
  private readonly attrMid: T.InstancedBufferAttribute;
  private readonly attrCore: T.InstancedBufferAttribute;

  private readonly startVec = new T.Vector3();
  private readonly endVec = new T.Vector3();
  private readonly midVec = new T.Vector3();
  private readonly dirVec = new T.Vector3();
  private readonly acrossVec = new T.Vector3();
  private readonly normalVec = new T.Vector3();
  private readonly facingVec = new T.Vector3(0, 1, 0);
  private readonly mat = new T.Matrix4();
  private readonly upAxis = new T.Vector3(0, 1, 0);
  private time = 0;

  constructor(parent: T.Object3D, emptyPriorityTexture: T.Texture) {
    this.cap = HIGH_CAP;
    const geometry = new T.PlaneGeometry(1, 1);
    this.attrWidths = new T.InstancedBufferAttribute(new Float32Array(HIGH_CAP * 2), 2).setUsage(T.DynamicDrawUsage);
    this.attrSpan = new T.InstancedBufferAttribute(new Float32Array(HIGH_CAP * 4), 4).setUsage(T.DynamicDrawUsage);
    this.attrStyle = new T.InstancedBufferAttribute(new Float32Array(HIGH_CAP * 4), 4).setUsage(T.DynamicDrawUsage);
    this.attrInk = new T.InstancedBufferAttribute(new Float32Array(HIGH_CAP * 3), 3).setUsage(T.DynamicDrawUsage);
    this.attrMid = new T.InstancedBufferAttribute(new Float32Array(HIGH_CAP * 3), 3).setUsage(T.DynamicDrawUsage);
    this.attrCore = new T.InstancedBufferAttribute(new Float32Array(HIGH_CAP * 3), 3).setUsage(T.DynamicDrawUsage);
    geometry.setAttribute('aWidths', this.attrWidths);
    geometry.setAttribute('aSpan', this.attrSpan);
    geometry.setAttribute('aStyle', this.attrStyle);
    geometry.setAttribute('aInk', this.attrInk);
    geometry.setAttribute('aMid', this.attrMid);
    geometry.setAttribute('aCore', this.attrCore);

    this.material = new T.ShaderMaterial({
      uniforms: {
        uFlashScale: { value: 1 },
        uHdrCap: { value: 5.5 },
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
    this.material.customProgramCacheKey = () => 'vfx-gkip-ribbon-v4';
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
    return this.count;
  }

  setOptions(low: boolean, reducedMotion: boolean, flashScale: number): void {
    this.low = low;
    this.reducedMotion = reducedMotion;
    this.cap = low ? LOW_CAP : HIGH_CAP;
    this.material.uniforms.uFlashScale.value = flashScale;
    this.material.uniforms.uHdrCap.value = low ? 1.25 : 5.5;
    this.material.uniforms.uInkScale.value = low ? 0.72 : 1.0;
    if (this.count > this.cap) this.count = this.cap;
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
    this.life[i] = Math.max(0.03, spec.life);
    this.orient[i] = spec.orient ?? RibbonOrient.CameraFacing;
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

  /** Razor-tapered zipping projectile tracer needle (hairline ink, hot core). */
  tracer(
    x0: number, y0: number, z0: number,
    x1: number, y1: number, z1: number,
    palette: VfxPaletteId,
    width = 0.054,
    life = 0.044,
    hdr = 1.95,
  ): boolean {
    return this.segment({
      palette,
      x0, y0, z0, x1, y1, z1,
      w0: width * 0.28, w1: width,
      u0: 0, u1: 1,
      life,
      headDurationFrac: 0.10,
      tailStartFrac: 0.04,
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

  /** 24Hz stepped comic lightning bolt with optional crisp fork and delay. */
  lightningBolt(
    x0: number, y0: number, z0: number,
    x1: number, y1: number, z1: number,
    palette: VfxPaletteId,
    width = 0.16,
    life = 0.14,
    seed = 1,
    forks = 1,
    delay = 0,
    hdr = 1.32,
  ): number {
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
    const len = Math.hypot(dx, dy, dz);
    if (len < 0.05) return 0;
    const steps = Math.max(4, Math.min(10, Math.round(len * 1.45)));
    const tick = steppedClock(this.time, 24) * 1.37 + seed;
    // Perpendicular basis
    let px = -dz, pz = dx;
    const pl = Math.hypot(px, pz) || 1;
    px /= pl; pz /= pl;

    const pts: number[] = [];
    const jitterScale = Math.min(0.48, len * 0.14) * (this.reducedMotion ? 0.35 : 1);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const env = Math.sin(t * Math.PI);
      const j = (hash1(tick + i * 7.13) * 2 - 1) * jitterScale * env;
      const jy = (hash1(tick + i * 13.7 + 9) * 2 - 1) * jitterScale * 0.35 * env;
      pts.push(x0 + dx * t + px * j, y0 + dy * t + jy, z0 + dz * t + pz * j);
    }
    let added = this.polyline(pts, palette, width, width * 0.68, life, {
      headDurationFrac: 0.10,
      tailStartFrac: 0.38,
      inkWidth: 0.24,
      hdr,
      delay,
    });
    if (forks > 0 && !this.low && steps >= 4) {
      const fi = Math.floor(steps * 0.42) * 3;
      const fx0 = pts[fi], fy0 = pts[fi + 1], fz0 = pts[fi + 2];
      const side = hash1(tick + 31) > 0.5 ? 1 : -1;
      const flen = Math.min(1.85, len * 0.38);
      const fx1 = fx0 + (dx / len) * flen * 0.65 + px * side * flen * 0.72;
      const fy1 = fy0 + dy * 0.1;
      const fz1 = fz0 + (dz / len) * flen * 0.65 + pz * side * flen * 0.72;
      const pal = VFX_PALETTE[palette];
      added += this.polyline(
        [fx0, fy0, fz0, (fx0 + fx1) * 0.5 + px * side * 0.18, (fy0 + fy1) * 0.5, (fz0 + fz1) * 0.5 + pz * side * 0.18, fx1, fy1, fz1],
        palette,
        width * 0.55,
        width * 0.18,
        life * 0.85,
        { headDurationFrac: 0.10, tailStartFrac: 0.32, inkWidth: 0.26, hdr: hdr * 0.9, delay: delay + 0.01, midRgb: pal.accent },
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

  private swapRemove(i: number): void {
    const last = --this.count;
    if (i === last) return;
    this.x0[i] = this.x0[last]; this.y0[i] = this.y0[last]; this.z0[i] = this.z0[last];
    this.x1[i] = this.x1[last]; this.y1[i] = this.y1[last]; this.z1[i] = this.z1[last];
    this.w0[i] = this.w0[last]; this.w1[i] = this.w1[last];
    this.u0[i] = this.u0[last]; this.u1[i] = this.u1[last];
    this.age[i] = this.age[last]; this.life[i] = this.life[last];
    this.orient[i] = this.orient[last];
    this.headFrac[i] = this.headFrac[last]; this.tailFrac[i] = this.tailFrac[last];
    this.capStart[i] = this.capStart[last]; this.capEnd[i] = this.capEnd[last];
    this.inkWidth[i] = this.inkWidth[last]; this.hdr[i] = this.hdr[last];
    const i3 = i * 3, l3 = last * 3;
    this.inkRgb[i3] = this.inkRgb[l3]; this.inkRgb[i3 + 1] = this.inkRgb[l3 + 1]; this.inkRgb[i3 + 2] = this.inkRgb[l3 + 2];
    this.midRgb[i3] = this.midRgb[l3]; this.midRgb[i3 + 1] = this.midRgb[l3 + 1]; this.midRgb[i3 + 2] = this.midRgb[l3 + 2];
    this.coreRgb[i3] = this.coreRgb[l3]; this.coreRgb[i3 + 1] = this.coreRgb[l3 + 1]; this.coreRgb[i3 + 2] = this.coreRgb[l3 + 2];
  }

  update(dt: number, camera?: T.Camera): void {
    this.time += dt;
    if (camera) {
      this.facingVec.setFromMatrixColumn(camera.matrixWorld, 2);
    }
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
      const headT = Math.min(1, t / this.headFrac[i]);
      const tailT = t <= this.tailFrac[i] ? 0 : Math.min(1, (t - this.tailFrac[i]) / Math.max(0.01, 1 - this.tailFrac[i]));

      this.startVec.set(this.x0[i], this.y0[i], this.z0[i]);
      this.endVec.set(this.x1[i], this.y1[i], this.z1[i]);
      this.dirVec.subVectors(this.endVec, this.startVec);
      const len = this.dirVec.length();
      if (len < 1e-4) {
        this.swapRemove(i);
        continue;
      }
      this.dirVec.multiplyScalar(1 / len);

      if (this.orient[i] === RibbonOrient.DeckAligned) {
        this.normalVec.copy(this.upAxis);
        this.acrossVec.crossVectors(this.dirVec, this.normalVec);
      } else {
        this.acrossVec.crossVectors(this.dirVec, this.facingVec);
        if (this.acrossVec.lengthSq() < 1e-5) this.acrossVec.crossVectors(this.dirVec, this.upAxis);
      }
      if (this.acrossVec.lengthSq() < 1e-5) {
        i++;
        continue;
      }
      this.acrossVec.normalize();
      this.normalVec.crossVectors(this.acrossVec, this.dirVec).normalize();

      this.dirVec.multiplyScalar(len);
      this.midVec.addVectors(this.startVec, this.endVec).multiplyScalar(0.5);
      this.mat.makeBasis(this.acrossVec, this.dirVec, this.normalVec).setPosition(this.midVec);
      this.mesh.setMatrixAt(out, this.mat);

      this.attrWidths.setXY(out, this.w0[i], this.w1[i]);
      this.attrSpan.setXYZW(out, this.u0[i], this.u1[i], tailT, headT);
      this.attrStyle.setXYZW(out, this.capStart[i], this.capEnd[i], this.inkWidth[i], this.hdr[i]);
      const i3 = i * 3;
      this.attrInk.setXYZ(out, this.inkRgb[i3], this.inkRgb[i3 + 1], this.inkRgb[i3 + 2]);
      this.attrMid.setXYZ(out, this.midRgb[i3], this.midRgb[i3 + 1], this.midRgb[i3 + 2]);
      this.attrCore.setXYZ(out, this.coreRgb[i3], this.coreRgb[i3 + 1], this.coreRgb[i3 + 2]);
      out++;
      i++;
    }

    submitInstances(this.mesh, out);
    if (out > 0) {
      uploadPrefix(this.attrWidths, out);
      uploadPrefix(this.attrSpan, out);
      uploadPrefix(this.attrStyle, out);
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
      this.attrInk.setXYZ(0, 0, 0, 0);
      this.attrMid.setXYZ(0, 1, 1, 1);
      this.attrCore.setXYZ(0, 1, 1, 1);
      this.mesh.count = 1;
      this.mesh.instanceMatrix.needsUpdate = true;
      this.attrWidths.needsUpdate = true;
      this.attrSpan.needsUpdate = true;
      this.attrStyle.needsUpdate = true;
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
