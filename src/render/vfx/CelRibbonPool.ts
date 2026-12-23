import * as T from 'three';
import { bindPriorityMask } from '../abilities/PriorityMask';

export interface CelRibbonSegmentSpec {
  ax: number; ay: number; az: number;
  bx: number; by: number; bz: number;
  widthA: number;
  widthB: number;
  color: number;
  coreColor?: number;
  inkColor?: number;
  alpha?: number;
  hdr?: number;
  life: number;
}

export interface CelLightningSpec {
  ax: number; ay: number; az: number;
  bx: number; by: number; bz: number;
  segments?: number;
  jitter?: number;
  width?: number;
  color: number;
  coreColor?: number;
  inkColor?: number;
  hdr?: number;
  life: number;
  seed?: number;
}

const HIGH_CAP = 1024;
const LOW_CAP = 256;

const celRibbonVertex = /* glsl */ `
attribute vec4 aStart;      // xyz = world A, w = widthA
attribute vec4 aEnd;        // xyz = world B, w = widthB
attribute vec4 aColorMid;   // rgb = vivid midtone, a = opacity
attribute vec4 aColorCore;  // rgb = hot white core, a = hdrGain
attribute vec4 aColorInk;   // rgb = dark outer ink, a = progress (0..1)

varying vec2 vUv;
varying vec4 vColorMid;
varying vec4 vColorCore;
varying vec4 vColorInk;

void main(){
  vUv = uv;
  vColorMid = aColorMid;
  vColorCore = aColorCore;
  vColorInk = aColorInk;

  float t = uv.x;
  vec3 rawDir = aEnd.xyz - aStart.xyz;
  float segLen = max(0.001, length(rawDir));
  vec3 tangent = rawDir / segLen;
  // Tight overlap avoids corner gaps without letting dark side-ink cross-cut elbow joints.
  float pad = min(0.032, max(aStart.w, aEnd.w) * 0.14);
  vec3 center = mix(aStart.xyz - tangent * pad, aEnd.xyz + tangent * pad, t);
  float w = mix(aStart.w, aEnd.w, t);
  vec3 toCam = normalize(cameraPosition - center);
  vec3 side = normalize(cross(tangent, toCam) + vec3(0.0, 0.0001, 0.0));

  vec3 worldPos = center + side * ((uv.y - 0.5) * w);
  gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
}`;

const celRibbonFragment = /* glsl */ `
uniform float uFlashScale;
uniform float uLow;

varying vec2 vUv;
varying vec4 vColorMid;
varying vec4 vColorCore;
varying vec4 vColorInk;

void main(){
  float across = abs(vUv.y * 2.0 - 1.0);
  float aa = max(0.03, fwidth(across) * 1.2);
  float alpha = (1.0 - smoothstep(1.0 - aa, 1.0, across)) * vColorMid.a;
  if (alpha < 0.004) discard;

  float hdr = min(uLow > 0.5 ? 1.25 : 3.2, vColorCore.a) * (0.72 + 0.28 * uFlashScale);
  // 3-band graphic cel ribbon:
  //   [0.72 .. 1.00] crisp dark ink outer contour (thinned at interior segment ends to prevent cross-seams!)
  //   [0.24 .. 0.72] vivid saturated division sheath
  //   [0.00 .. 0.24] blazing HDR white-hot spine
  float jointFade = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
  float isInk  = smoothstep(0.72 - aa, 0.72 + aa, across) * mix(0.32, 1.0, jointFade);
  float isCore = 1.0 - smoothstep(0.24 - aa, 0.24 + aa, across);

  // Linear-space saturation boost (preserves true marigold amber & royal electric violet hues!)
  vec3 mid = vColorMid.rgb * (0.86 + 0.16 * min(1.5, hdr));
  float luma = dot(mid, vec3(0.2126, 0.7152, 0.0722));
  vec3 col = max(vec3(0.0), mix(vec3(luma), mid, 1.35));
  col = mix(col, vColorCore.rgb * (1.08 + 0.26 * hdr), isCore);
  col = mix(col, vColorInk.rgb, isInk);

  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** Deterministic fast hash for stepped 20Hz comic lightning jitter. */
function hash1(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * 1-draw-call instanced ink-bordered graphic smear ribbons & jagged comic lightning bolts.
 * NormalBlending + 3-band cel border so lightning & slash arcs stay razor-vivid on bright decks.
 */
export class CelRibbonPool {
  readonly mesh: T.InstancedMesh;
  readonly material: T.ShaderMaterial;
  private readonly geometry: T.PlaneGeometry;
  private readonly aStart: T.InstancedBufferAttribute;
  private readonly aEnd: T.InstancedBufferAttribute;
  private readonly aColorMid: T.InstancedBufferAttribute;
  private readonly aColorCore: T.InstancedBufferAttribute;
  private readonly aColorInk: T.InstancedBufferAttribute;

  private readonly ax = new Float32Array(HIGH_CAP);
  private readonly ay = new Float32Array(HIGH_CAP);
  private readonly az = new Float32Array(HIGH_CAP);
  private readonly bx = new Float32Array(HIGH_CAP);
  private readonly by = new Float32Array(HIGH_CAP);
  private readonly bz = new Float32Array(HIGH_CAP);
  private readonly wa = new Float32Array(HIGH_CAP);
  private readonly wb = new Float32Array(HIGH_CAP);
  private readonly age = new Float32Array(HIGH_CAP);
  private readonly life = new Float32Array(HIGH_CAP);
  private readonly alpha = new Float32Array(HIGH_CAP);
  private readonly hdr = new Float32Array(HIGH_CAP);
  private readonly mr = new Float32Array(HIGH_CAP);
  private readonly mg = new Float32Array(HIGH_CAP);
  private readonly mb = new Float32Array(HIGH_CAP);
  private readonly cr = new Float32Array(HIGH_CAP);
  private readonly cg = new Float32Array(HIGH_CAP);
  private readonly cb = new Float32Array(HIGH_CAP);
  private readonly ir = new Float32Array(HIGH_CAP);
  private readonly ig = new Float32Array(HIGH_CAP);
  private readonly ib = new Float32Array(HIGH_CAP);

  private count = 0;
  private low = false;
  private calm = false;
  private time = 0;
  private disposed = false;
  private cursor = 0;
  private readonly tmpMid = new T.Color();
  private readonly tmpCore = new T.Color();
  private readonly tmpInk = new T.Color();

  constructor(scene: T.Object3D, emptyPriorityTexture: T.Texture) {
    this.geometry = new T.PlaneGeometry(1, 1);

    this.aStart = new T.InstancedBufferAttribute(new Float32Array(HIGH_CAP * 4), 4);
    this.aEnd = new T.InstancedBufferAttribute(new Float32Array(HIGH_CAP * 4), 4);
    this.aColorMid = new T.InstancedBufferAttribute(new Float32Array(HIGH_CAP * 4), 4);
    this.aColorCore = new T.InstancedBufferAttribute(new Float32Array(HIGH_CAP * 4), 4);
    this.aColorInk = new T.InstancedBufferAttribute(new Float32Array(HIGH_CAP * 4), 4);

    for (const attr of [this.aStart, this.aEnd, this.aColorMid, this.aColorCore, this.aColorInk]) {
      attr.setUsage(T.DynamicDrawUsage);
    }
    this.geometry.setAttribute('aStart', this.aStart);
    this.geometry.setAttribute('aEnd', this.aEnd);
    this.geometry.setAttribute('aColorMid', this.aColorMid);
    this.geometry.setAttribute('aColorCore', this.aColorCore);
    this.geometry.setAttribute('aColorInk', this.aColorInk);

    this.material = new T.ShaderMaterial({
      vertexShader: celRibbonVertex,
      fragmentShader: celRibbonFragment,
      uniforms: {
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
    this.material.customProgramCacheKey = () => 'vfx-cel-ribbon-pool';
    bindPriorityMask(this.material, emptyPriorityTexture, false, 1.0);

    this.mesh = new T.InstancedMesh(this.geometry, this.material, HIGH_CAP);
    this.mesh.name = 'cel-ribbon-pool';
    this.mesh.renderOrder = 15;
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  setOptions(low: boolean, reducedMotion: boolean, flashScale: number): void {
    this.low = low;
    this.calm = reducedMotion;
    this.material.uniforms.uLow.value = low ? 1 : 0;
    this.material.uniforms.uFlashScale.value = flashScale * (reducedMotion ? 0.55 : 1);
    if (low && this.count > LOW_CAP) this.count = LOW_CAP;
  }

  get activeCount(): number {
    return this.count;
  }

  segment(spec: CelRibbonSegmentSpec): boolean {
    if (this.disposed || spec.life <= 0) return false;
    const cap = this.low ? LOW_CAP : HIGH_CAP;
    const idx = this.count < cap ? this.count++ : this.cursor++ % cap;

    this.tmpMid.setHex(spec.color);
    this.tmpCore.setHex(spec.coreColor ?? 0xf4fcff);
    this.tmpInk.setHex(spec.inkColor ?? 0x100828);

    this.ax[idx] = spec.ax; this.ay[idx] = spec.ay; this.az[idx] = spec.az;
    this.bx[idx] = spec.bx; this.by[idx] = spec.by; this.bz[idx] = spec.bz;
    this.wa[idx] = spec.widthA;
    this.wb[idx] = spec.widthB;
    this.age[idx] = 0;
    this.life[idx] = spec.life;
    this.alpha[idx] = spec.alpha ?? 1;
    this.hdr[idx] = spec.hdr ?? 2.2;
    this.mr[idx] = this.tmpMid.r; this.mg[idx] = this.tmpMid.g; this.mb[idx] = this.tmpMid.b;
    this.cr[idx] = this.tmpCore.r; this.cg[idx] = this.tmpCore.g; this.cb[idx] = this.tmpCore.b;
    this.ir[idx] = this.tmpInk.r; this.ig[idx] = this.tmpInk.g; this.ib[idx] = this.tmpInk.b;
    return true;
  }

  /** Emit a jagged ink-bordered comic lightning bolt stepped at 20Hz, with optional side forks. */
  lightningBolt(spec: CelLightningSpec & { forks?: number }): void {
    const segs = Math.max(2, Math.min(14, this.low ? 5 : (spec.segments ?? 7)));
    const dx = spec.bx - spec.ax;
    const dy = spec.by - spec.ay;
    const dz = spec.bz - spec.az;
    const len = Math.hypot(dx, dy, dz) || 1;
    // Perpendicular basis on deck plane + vertical jitter
    const px = -dz / len;
    const pz = dx / len;
    const jitter = (spec.jitter ?? Math.min(0.45, len * 0.14)) * (this.calm ? 0.35 : 1);
    const stepSeed = (spec.seed ?? 1) + Math.floor(this.time * 20.0) * 13.37;
    const baseW = spec.width ?? 0.24;
    const forks = this.low ? 0 : (spec.forks ?? 0);

    let lx = spec.ax, ly = spec.ay, lz = spec.az;
    let lw = baseW * 0.85;
    for (let i = 1; i <= segs; i++) {
      const t = i / segs;
      let nx = spec.ax + dx * t;
      let ny = spec.ay + dy * t;
      let nz = spec.az + dz * t;
      if (i < segs) {
        const j1 = (hash1(stepSeed + i * 7.1) * 2 - 1) * jitter;
        const j2 = (hash1(stepSeed + i * 19.3) * 2 - 1) * jitter * 0.45;
        nx += px * j1;
        ny += j2;
        nz += pz * j1;
      }
      // Razor-sharp power taper down to needle tips (eliminates blunt rectangle ends!)
      const nw = Math.max(0.015, baseW * Math.pow(1 - t, 1.35));
      this.segment({
        ax: lx, ay: ly, az: lz,
        bx: nx, by: ny, bz: nz,
        widthA: lw, widthB: nw,
        color: spec.color,
        coreColor: spec.coreColor ?? 0xffffff,
        inkColor: spec.inkColor ?? 0x1e0a3c,
        hdr: spec.hdr ?? 2.8,
        life: spec.life,
      });
      if (forks > 0 && i === Math.floor(segs * 0.45)) {
        const baseA = Math.atan2(dz, dx);
        for (let f = 0; f < forks; f++) {
          const fa = baseA + (f % 2 === 0 ? 1 : -1) * (0.55 + hash1(stepSeed + f * 31.1) * 0.45);
          const fl = len * (0.34 + hash1(stepSeed + f * 17.7) * 0.22);
          this.lightningBolt({
            ax: nx, ay: ny, az: nz,
            bx: nx + Math.cos(fa) * fl, by: ny * 0.85, bz: nz + Math.sin(fa) * fl,
            segments: 3, jitter: jitter * 0.55, width: nw * 0.78,
            color: spec.color, coreColor: spec.coreColor, inkColor: spec.inkColor,
            hdr: (spec.hdr ?? 2.6) * 0.92, life: spec.life * 0.92, seed: (spec.seed ?? 1) + 41 + f * 19,
          });
        }
      }
      lx = nx; ly = ny; lz = nz; lw = nw;
    }
  }

  /** Emit a sweeping calligraphic Bezier/polyline ribbon with arbitrary taper (flame whips, crescent orbits!). */
  curveSmear(
    points: readonly (readonly [number, number, number])[],
    widths: readonly number[],
    color: number,
    coreColor: number,
    inkColor: number,
    life: number,
    hdr = 2.3,
    alpha = 1,
  ): void {
    const n = points.length;
    if (n < 2) return;
    for (let i = 1; i < n; i++) {
      const a = points[i - 1];
      const b = points[i];
      this.segment({
        ax: a[0], ay: a[1], az: a[2],
        bx: b[0], by: b[1], bz: b[2],
        widthA: widths[i - 1] ?? 0.1,
        widthB: widths[i] ?? 0.02,
        color, coreColor, inkColor, hdr, alpha, life,
      });
    }
  }

  /** Emit a tapered directional wedge / speed-spike piercing radially outward (target-ordnance.png!). */
  speedWedge(
    ax: number, ay: number, az: number,
    bx: number, by: number, bz: number,
    baseWidth: number,
    color: number,
    coreColor: number,
    inkColor: number,
    life: number,
    hdr = 2.4,
  ): void {
    const mx = ax + (bx - ax) * 0.28;
    const my = ay + (by - ay) * 0.28;
    const mz = az + (bz - az) * 0.28;
    this.segment({ ax, ay, az, bx: mx, by: my, bz: mz, widthA: 0.04, widthB: baseWidth, color, coreColor, inkColor, hdr, life });
    this.segment({ ax: mx, ay: my, az: mz, bx, by, bz, widthA: baseWidth, widthB: 0.015, color, coreColor, inkColor, hdr, life });
  }

  /** Emit a sweeping curved tapered ink-bordered graphic arc smear. */
  arcSmear(
    cx: number, cy: number, cz: number,
    radius: number,
    angleStart: number,
    angleEnd: number,
    width: number,
    color: number,
    coreColor: number,
    inkColor: number,
    life: number,
    hdr = 2.1,
    segments = 10,
  ): void {
    const segs = Math.max(3, Math.min(18, this.low ? 6 : segments));
    let lx = cx + Math.cos(angleStart) * radius;
    let lz = cz + Math.sin(angleStart) * radius;
    let lw = 0.02;
    for (let i = 1; i <= segs; i++) {
      const u = i / segs;
      const a = angleStart + (angleEnd - angleStart) * u;
      const nx = cx + Math.cos(a) * radius;
      const nz = cz + Math.sin(a) * radius;
      const nw = Math.max(0.02, width * Math.sin(u * Math.PI) ** 0.72);
      this.segment({
        ax: lx, ay: cy, az: lz,
        bx: nx, by: cy, bz: nz,
        widthA: lw, widthB: nw,
        color, coreColor, inkColor, hdr, life,
      });
      lx = nx; lz = nz; lw = nw;
    }
  }

  update(dt: number): void {
    if (this.disposed) return;
    const step = Number.isFinite(dt) ? Math.max(0, Math.min(dt, 0.1)) : 0;
    this.time += step;
    let write = 0;
    for (let i = 0; i < this.count; i++) {
      const nextAge = this.age[i] + step;
      if (nextAge >= this.life[i]) continue;
      if (write !== i) this.copySlot(i, write);
      this.age[write] = nextAge;
      const t = nextAge / this.life[write];
      const shrink = 1 - t * 0.45;
      const fade = t < 0.65 ? 1 : Math.max(0, 1 - (t - 0.65) / 0.35);

      this.aStart.setXYZW(write, this.ax[write], this.ay[write], this.az[write], this.wa[write] * shrink);
      this.aEnd.setXYZW(write, this.bx[write], this.by[write], this.bz[write], this.wb[write] * shrink);
      this.aColorMid.setXYZW(write, this.mr[write], this.mg[write], this.mb[write], this.alpha[write] * fade);
      this.aColorCore.setXYZW(write, this.cr[write], this.cg[write], this.cb[write], this.hdr[write]);
      this.aColorInk.setXYZW(write, this.ir[write], this.ig[write], this.ib[write], t);
      write++;
    }
    this.count = write;
    this.mesh.count = write;
    this.mesh.visible = write > 0;
    if (write > 0) {
      for (const attr of [this.aStart, this.aEnd, this.aColorMid, this.aColorCore, this.aColorInk]) {
        attr.clearUpdateRanges();
        attr.addUpdateRange(0, write * 4);
        attr.needsUpdate = true;
      }
    }
  }

  warm(): () => void {
    const prevCount = this.mesh.count;
    const prevVisible = this.mesh.visible;
    this.aStart.setXYZW(0, 0, -500, 0, 0);
    this.aEnd.setXYZW(0, 0, -500, 0.01, 0);
    this.aColorMid.setXYZW(0, 1, 1, 1, 0);
    this.aColorCore.setXYZW(0, 1, 1, 1, 1);
    this.aColorInk.setXYZW(0, 0, 0, 0, 0);
    for (const attr of [this.aStart, this.aEnd, this.aColorMid, this.aColorCore, this.aColorInk]) {
      attr.needsUpdate = true;
    }
    this.mesh.count = Math.max(1, prevCount);
    this.mesh.visible = true;
    return () => {
      this.mesh.count = prevCount;
      this.mesh.visible = prevVisible;
    };
  }

  clear(): void {
    this.count = 0;
    this.cursor = 0;
    this.mesh.count = 0;
    this.mesh.visible = false;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clear();
    this.geometry.dispose();
    this.material.dispose();
    this.mesh.removeFromParent();
  }

  private copySlot(from: number, to: number): void {
    this.ax[to] = this.ax[from]; this.ay[to] = this.ay[from]; this.az[to] = this.az[from];
    this.bx[to] = this.bx[from]; this.by[to] = this.by[from]; this.bz[to] = this.bz[from];
    this.wa[to] = this.wa[from]; this.wb[to] = this.wb[from];
    this.age[to] = this.age[from]; this.life[to] = this.life[from];
    this.alpha[to] = this.alpha[from]; this.hdr[to] = this.hdr[from];
    this.mr[to] = this.mr[from]; this.mg[to] = this.mg[from]; this.mb[to] = this.mb[from];
    this.cr[to] = this.cr[from]; this.cg[to] = this.cg[from]; this.cb[to] = this.cb[from];
    this.ir[to] = this.ir[from]; this.ig[to] = this.ig[from]; this.ib[to] = this.ib[from];
  }
}
