import * as T from 'three';
import { bindPriorityMask } from '../abilities/PriorityMask';

export const enum CelParticleShape {
  Spark = 0,
  Ember = 1,
  Chip = 2,
  SpeedLine = 3,
  InkPuff = 4,
  StarGlint = 5,
}

export interface CelParticleSpawn {
  shape: CelParticleShape;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  size: number;
  color: number;
  inkColor?: number;
  /** Gravity in m/s^2 (e.g. -14 for sparks/chips, 2.5 for rising embers). */
  gravity?: number;
  /** Exponential velocity damping per second. */
  drag?: number;
  /** Deck restitution coefficient (0 = stick, 0.55 = lively bounce). */
  bounce?: number;
  /** View-space velocity elongation factor (for Spark / SpeedLine). */
  stretch?: number;
  /** Spin angular speed (rad/s) for tumbling chips / embers. */
  spin?: number;
  /** HDR multiplier (1.0..3.0 on High; auto-clamped <= 1.25 on Low). */
  hdr?: number;
}

const HIGH_CAP = 2000;
const LOW_CAP = 400;

const celParticleVertex = /* glsl */ `
attribute vec4 aPosSize;     // xyz = world pos, w = size
attribute vec4 aVelStretch;  // xyz = world vel, w = stretch
attribute vec4 aStyle;       // x = shape (0..4), y = progress (0..1), z = angle, w = hdr
attribute vec4 aColorMid;    // rgb = midtone, a = alpha
attribute vec3 aColorInk;    // rgb = dark ink outline

varying vec2 vP;
varying vec4 vStyle;
varying vec4 vColorMid;
varying vec3 vColorInk;

void main(){
  vP = uv * 2.0 - 1.0;
  vStyle = aStyle;
  vColorMid = aColorMid;
  vColorInk = aColorInk;

  float size = aPosSize.w;
  float shape = aStyle.x;
  vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);

  // Project velocity into view XY for crisp screen-aligned streaking sparks, embers & speed lines
  vec2 vView = (viewMatrix * vec4(aVelStretch.xyz, 0.0)).xy;
  float speed = length(vView);
  bool streaked = (shape < 1.5 || (shape > 2.5 && shape < 3.5)) && speed > 0.05;

  vec2 dir;
  float lenX = size;
  float lenY = size;
  if (streaked) {
    dir = vView / speed;
    float isSpeed = shape > 2.5 ? 1.0 : 0.0;
    float isEmber = (shape > 0.5 && shape < 1.5) ? 1.0 : 0.0;
    lenX = size * (1.2 + min(speed, 22.0) * aVelStretch.w * mix(1.0, 1.35, isSpeed));
    lenY = size * mix(mix(0.32, 0.42, isEmber), 0.28, isSpeed);
  } else if (shape > 4.5) {
    // 5: StarGlint — crisp upright 4-point diamond star sparkle!
    float a = aStyle.z * 0.15;
    dir = vec2(cos(a), sin(a));
    lenX = size * 1.45;
    lenY = size * 1.45;
  } else {
    float a = aStyle.z;
    dir = vec2(cos(a), sin(a));
  }
  vec2 perp = vec2(-dir.y, dir.x);
  vec2 quad = dir * (position.x * 2.0 * lenX) + perp * (position.y * 2.0 * lenY);
  vec3 worldPos = aPosSize.xyz + camRight * quad.x + camUp * quad.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
}`;

const celParticleFragment = /* glsl */ `
uniform float uFlashScale;
uniform float uLow;

varying vec2 vP;
varying vec4 vStyle;
varying vec4 vColorMid;
varying vec3 vColorInk;

void main(){
  float shape = vStyle.x;
  float t = vStyle.y;
  float hdr = min(uLow > 0.5 ? 1.25 : 3.0, vStyle.w) * (0.72 + 0.28 * uFlashScale);
  vec2 p = vP;

  float sd = 1.0;
  float isCore = 0.0;
  float isShadow = 0.0;
  float inkBand = 0.22;

  if (shape < 0.5) {
    // 0: Spark — razor-sharp velocity-stretched needle streak (ZERO round dots!)
    float nx = abs(p.x);
    float taper = max(0.06, 1.0 - nx * 0.92);
    sd = max(nx - 0.96, abs(p.y) / taper - 0.88);
    isCore = 1.0 - smoothstep(0.35, 0.56, abs(p.y) / taper + nx * 0.25);
    inkBand = 0.26;
  } else if (shape < 1.5) {
    // 1: Ember — sharp tapered flame fleck / teardrop spark needle
    float tx = (p.x + 0.12) * 0.96;
    float w = max(0.08, 0.92 * (1.0 - clamp((p.x + 0.55) * 0.65, 0.0, 1.0)));
    sd = max(abs(tx) - 0.92, abs(p.y) / w - 0.78);
    isCore = 1.0 - smoothstep(0.24, 0.44, length(vec2((p.x + 0.35) * 0.85, p.y * 1.45)));
    inkBand = 0.28;
  } else if (shape < 2.5) {
    // 2: Chip — sharp angular faceted rock/ice shard with hard 2-plane cel split
    float qx = p.x * 0.92 + p.y * 0.18;
    float qy = p.y * 1.18 - p.x * 0.12;
    sd = max(abs(qx) + abs(qy) - 0.88, max(qx - 0.62, -qx - 0.72));
    isCore = step(0.0, p.y - p.x * 0.28);
    isShadow = step(p.y - p.x * 0.28, 0.0);
    inkBand = 0.26;
  } else if (shape < 3.5) {
    // 3: SpeedLine — ultra-sharp tapered comic radial action wedge
    float wedgeW = max(0.04, 1.0 - (p.x * 0.5 + 0.5) * 0.92);
    sd = max(abs(p.x) - 0.97, abs(p.y) / wedgeW - 0.82);
    isCore = 1.0 - smoothstep(0.28, 0.48, abs(p.y) / wedgeW);
    inkBand = 0.22;
  } else if (shape < 4.5) {
    // 4: InkPuff — scalloped 3-lobe cel smoke puff (never a plain dot!)
    float a = atan(p.y, p.x);
    float scallop = 0.78 + 0.16 * cos(a * 3.0) + 0.06 * sin(a * 5.0);
    float r = length(p);
    float outer = r - scallop;
    float hole = r - mix(0.0, 0.52, smoothstep(0.55, 0.98, t));
    sd = max(outer, -hole);
    isShadow = step(0.14, p.x * 0.55 - p.y * 0.72);
    isCore = (1.0 - isShadow) * step(length(p - vec2(-0.22, 0.24)), 0.36);
    inkBand = 0.22;
  } else {
    // 5: StarGlint — razor-sharp 4-point diamond anime sparkle (target-cryo.png!)
    float ax = pow(max(0.0001, abs(p.x)), 0.58);
    float ay = pow(max(0.0001, abs(p.y)), 0.58);
    sd = ax + ay - 0.92;
    isCore = 1.0 - smoothstep(0.32, 0.52, ax + ay);
    inkBand = 0.20;
  }

  float aa = max(0.04, fwidth(sd) * 1.25);
  float alpha = (1.0 - smoothstep(-aa, aa, sd)) * vColorMid.a;
  if (alpha < 0.004) discard;

  float isInk = smoothstep(-inkBand - aa, -inkBand + aa, sd);
  vec3 deep = vColorMid.rgb * 0.42;
  vec3 col = mix(vColorMid.rgb * (0.9 + 0.35 * hdr), deep, isShadow * 0.85);
  vec3 coreCol = shape > 3.5 && shape < 4.5
    ? mix(vColorMid.rgb, vec3(0.95, 0.93, 0.88), 0.48)
    : mix(vColorMid.rgb, vec3(1.0, 0.99, 0.95), 0.84) * hdr;
  col = mix(col, coreCol, isCore * (shape > 1.5 && shape < 2.5 ? 0.68 : 0.95));
  col = mix(col, vColorInk, isInk * (shape > 2.5 && shape < 3.5 ? 0.72 : 0.96));

  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/**
 * 1-draw-call high-density instanced ballistic cel particle pool (2,000 High / 400 Low).
 * Zero GC allocations, real gravity, drag, and deck bounce physics.
 */
export class CelParticlePool {
  readonly mesh: T.InstancedMesh;
  readonly material: T.ShaderMaterial;
  private readonly geometry: T.PlaneGeometry;
  private readonly aPosSize: T.InstancedBufferAttribute;
  private readonly aVelStretch: T.InstancedBufferAttribute;
  private readonly aStyle: T.InstancedBufferAttribute;
  private readonly aColorMid: T.InstancedBufferAttribute;
  private readonly aColorInk: T.InstancedBufferAttribute;

  private readonly px = new Float32Array(HIGH_CAP);
  private readonly py = new Float32Array(HIGH_CAP);
  private readonly pz = new Float32Array(HIGH_CAP);
  private readonly vx = new Float32Array(HIGH_CAP);
  private readonly vy = new Float32Array(HIGH_CAP);
  private readonly vz = new Float32Array(HIGH_CAP);
  private readonly age = new Float32Array(HIGH_CAP);
  private readonly life = new Float32Array(HIGH_CAP);
  private readonly size = new Float32Array(HIGH_CAP);
  private readonly grav = new Float32Array(HIGH_CAP);
  private readonly drag = new Float32Array(HIGH_CAP);
  private readonly bounce = new Float32Array(HIGH_CAP);
  private readonly stretch = new Float32Array(HIGH_CAP);
  private readonly spin = new Float32Array(HIGH_CAP);
  private readonly angle = new Float32Array(HIGH_CAP);
  private readonly shape = new Uint8Array(HIGH_CAP);
  private readonly hdr = new Float32Array(HIGH_CAP);
  private readonly mr = new Float32Array(HIGH_CAP);
  private readonly mg = new Float32Array(HIGH_CAP);
  private readonly mb = new Float32Array(HIGH_CAP);
  private readonly ir = new Float32Array(HIGH_CAP);
  private readonly ig = new Float32Array(HIGH_CAP);
  private readonly ib = new Float32Array(HIGH_CAP);

  private count = 0;
  private low = false;
  private calm = false;
  private disposed = false;
  private cursor = 0;
  private readonly tmpColor = new T.Color();
  private readonly tmpInk = new T.Color();

  constructor(scene: T.Object3D, emptyPriorityTexture: T.Texture) {
    this.geometry = new T.PlaneGeometry(1, 1);

    this.aPosSize = new T.InstancedBufferAttribute(new Float32Array(HIGH_CAP * 4), 4);
    this.aVelStretch = new T.InstancedBufferAttribute(new Float32Array(HIGH_CAP * 4), 4);
    this.aStyle = new T.InstancedBufferAttribute(new Float32Array(HIGH_CAP * 4), 4);
    this.aColorMid = new T.InstancedBufferAttribute(new Float32Array(HIGH_CAP * 4), 4);
    this.aColorInk = new T.InstancedBufferAttribute(new Float32Array(HIGH_CAP * 3), 3);

    for (const attr of [this.aPosSize, this.aVelStretch, this.aStyle, this.aColorMid, this.aColorInk]) {
      attr.setUsage(T.DynamicDrawUsage);
    }
    this.geometry.setAttribute('aPosSize', this.aPosSize);
    this.geometry.setAttribute('aVelStretch', this.aVelStretch);
    this.geometry.setAttribute('aStyle', this.aStyle);
    this.geometry.setAttribute('aColorMid', this.aColorMid);
    this.geometry.setAttribute('aColorInk', this.aColorInk);

    this.material = new T.ShaderMaterial({
      vertexShader: celParticleVertex,
      fragmentShader: celParticleFragment,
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
    this.material.customProgramCacheKey = () => 'vfx-cel-particle-pool';
    bindPriorityMask(this.material, emptyPriorityTexture, false, 1.0);

    this.mesh = new T.InstancedMesh(this.geometry, this.material, HIGH_CAP);
    this.mesh.name = 'cel-particle-pool';
    this.mesh.renderOrder = 16;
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

  spawn(spec: CelParticleSpawn): boolean {
    if (this.disposed || spec.life <= 0) return false;
    const cap = this.low ? LOW_CAP : HIGH_CAP;
    const idx = this.count < cap ? this.count++ : this.cursor++ % cap;

    this.tmpColor.setHex(spec.color);
    this.tmpInk.setHex(spec.inkColor ?? 0x0c0e12);
    const motion = this.calm ? 0.28 : 1;

    this.px[idx] = spec.x;
    this.py[idx] = spec.y;
    this.pz[idx] = spec.z;
    this.vx[idx] = spec.vx * motion;
    this.vy[idx] = spec.vy * motion;
    this.vz[idx] = spec.vz * motion;
    this.age[idx] = 0;
    this.life[idx] = spec.life;
    this.size[idx] = spec.size;
    this.grav[idx] = (spec.gravity ?? -12) * motion;
    this.drag[idx] = spec.drag ?? 1.8;
    this.bounce[idx] = spec.bounce ?? 0;
    this.stretch[idx] = spec.stretch ?? 0.22;
    this.spin[idx] = (spec.spin ?? 0) * motion;
    this.angle[idx] = (idx * 2.39996) % (Math.PI * 2);
    this.shape[idx] = spec.shape;
    this.hdr[idx] = spec.hdr ?? 1.8;
    this.mr[idx] = this.tmpColor.r;
    this.mg[idx] = this.tmpColor.g;
    this.mb[idx] = this.tmpColor.b;
    this.ir[idx] = this.tmpInk.r;
    this.ig[idx] = this.tmpInk.g;
    this.ib[idx] = this.tmpInk.b;
    return true;
  }

  update(dt: number): void {
    if (this.disposed) return;
    const step = Number.isFinite(dt) ? Math.max(0, Math.min(dt, 0.05)) : 0;
    let write = 0;
    for (let i = 0; i < this.count; i++) {
      const nextAge = this.age[i] + step;
      if (nextAge >= this.life[i]) continue;
      if (write !== i) this.copySlot(i, write);

      const damp = Math.max(0, 1 - this.drag[write] * step);
      let vx = this.vx[write] * damp;
      let vy = (this.vy[write] + this.grav[write] * step) * damp;
      let vz = this.vz[write] * damp;
      let x = this.px[write] + vx * step;
      let y = this.py[write] + vy * step;
      let z = this.pz[write] + vz * step;

      // Deck collision + bounce skitter
      if (y <= 0.04 && vy < 0) {
        y = 0.04;
        const b = this.bounce[write];
        if (b > 0) {
          vy = -vy * b;
          vx *= 0.68;
          vz *= 0.68;
        } else {
          vy = 0;
          vx *= 0.4;
          vz *= 0.4;
        }
      }

      this.px[write] = x; this.py[write] = y; this.pz[write] = z;
      this.vx[write] = vx; this.vy[write] = vy; this.vz[write] = vz;
      this.age[write] = nextAge;
      this.angle[write] += this.spin[write] * step;

      const t = nextAge / this.life[write];
      const sh = this.shape[write];
      const sz = sh === CelParticleShape.InkPuff
        ? this.size[write] * (0.65 + 1.15 * (1 - (1 - t) * (1 - t)))
        : this.size[write] * (1 - t * 0.52);
      const fade = t < 0.72 ? 1 : Math.max(0, 1 - (t - 0.72) / 0.28);

      this.aPosSize.setXYZW(write, x, y, z, sz);
      this.aVelStretch.setXYZW(write, vx, vy, vz, this.stretch[write]);
      this.aStyle.setXYZW(write, sh, t, this.angle[write], this.hdr[write]);
      this.aColorMid.setXYZW(write, this.mr[write], this.mg[write], this.mb[write], fade);
      this.aColorInk.setXYZ(write, this.ir[write], this.ig[write], this.ib[write]);
      write++;
    }
    this.count = write;
    this.mesh.count = write;
    this.mesh.visible = write > 0;
    if (write > 0) {
      for (const attr of [this.aPosSize, this.aVelStretch, this.aStyle, this.aColorMid, this.aColorInk]) {
        const stride = attr.itemSize;
        attr.clearUpdateRanges();
        attr.addUpdateRange(0, write * stride);
        attr.needsUpdate = true;
      }
    }
  }

  warm(): () => void {
    const prevCount = this.mesh.count;
    const prevVisible = this.mesh.visible;
    this.aPosSize.setXYZW(0, 0, -500, 0, 0);
    this.aVelStretch.setXYZW(0, 1, 0, 0, 0);
    this.aStyle.setXYZW(0, 0, 0, 0, 1);
    this.aColorMid.setXYZW(0, 1, 1, 1, 0);
    this.aColorInk.setXYZ(0, 0, 0, 0);
    for (const attr of [this.aPosSize, this.aVelStretch, this.aStyle, this.aColorMid, this.aColorInk]) {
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
    this.px[to] = this.px[from]; this.py[to] = this.py[from]; this.pz[to] = this.pz[from];
    this.vx[to] = this.vx[from]; this.vy[to] = this.vy[from]; this.vz[to] = this.vz[from];
    this.age[to] = this.age[from]; this.life[to] = this.life[from];
    this.size[to] = this.size[from]; this.grav[to] = this.grav[from];
    this.drag[to] = this.drag[from]; this.bounce[to] = this.bounce[from];
    this.stretch[to] = this.stretch[from]; this.spin[to] = this.spin[from];
    this.angle[to] = this.angle[from]; this.shape[to] = this.shape[from];
    this.hdr[to] = this.hdr[from];
    this.mr[to] = this.mr[from]; this.mg[to] = this.mg[from]; this.mb[to] = this.mb[from];
    this.ir[to] = this.ir[from]; this.ig[to] = this.ig[from]; this.ib[to] = this.ib[from];
  }
}
