import * as T from 'three';
import { bindPriorityMask } from '../abilities/PriorityMask';
import {
  CEL_STRIP_FRAMES,
  CelInkPalette,
  CelStrip,
  createFallbackCelTexture,
  getLoadedCelVfxAtlas,
} from './CelVfxAssets';

export type CelFlipbookOrient = 'billboard' | 'deck' | 'upright';

export interface CelFlipbookSpawn {
  strip: CelStrip;
  x: number;
  y: number;
  z: number;
  scale: number;
  endScale?: number;
  /** Z-rotation for billboard/upright, Y-rotation for deck-flat. */
  rot?: number;
  /** Optional growth velocity in metres/s (e.g. rising smoke). */
  vy?: number;
  vx?: number;
  vz?: number;
  life: number;
  orient?: CelFlipbookOrient;
  /** Vivid elemental midtone color (hex). */
  color: number;
  /** Blazing hot inner core color (hex). */
  coreColor?: number;
  /** Division ink/deep shadow pair (defaults to Neutral). */
  palette?: CelInkPalette;
  /** Opacity multiplier (0..1). */
  alpha?: number;
  /** HDR bloom gain (1.0..3.2 on High; auto-clamped <= 1.25 on Low). */
  hdr?: number;
  /** Optional frame count override (default 16). */
  frames?: number;
  /** Optional explicit start progress (0..1) for staged stills or mid-burst spawns. */
  startProgress?: number;
  /** If true, hold on `startProgress` without advancing frame (debug galleries). */
  freeze?: boolean;
  /** Optional custom tilt for upright cards (radians from vertical toward camera). */
  tilt?: number;
}

const HIGH_CAP = 512;
const LOW_CAP = 160;

const celFlipbookVertex = /* glsl */ `
attribute vec4 aPosScale;   // x,y,z = world center, w = scale
attribute vec4 aBasis;      // x = rot, y = tilt/unused, z = orient (0=billboard,1=deck,2=upright), w = unused
attribute vec4 aFrame;      // x = row (0..7), y = frameCount, z = progress (0..1), w = hdrGain
attribute vec4 aColorMid;   // rgb = midtone, a = opacity
attribute vec4 aColorCore;  // rgb = hot core, a = inkPaletteId (0..5)

varying vec2 vUv;
varying vec4 vFrame;
varying vec4 vColorMid;
varying vec4 vColorCore;

void main(){
  vUv = uv;
  vFrame = aFrame;
  vColorMid = aColorMid;
  vColorCore = aColorCore;

  float scale = aPosScale.w;
  float rot = aBasis.x;
  float orient = aBasis.z;
  float cs = cos(rot);
  float sn = sin(rot);
  vec2 local = vec2(position.x * cs - position.y * sn, position.x * sn + position.y * cs) * scale;

  vec3 worldPos;
  if (orient > 0.5 && orient < 1.5) {
    // 1: Deck-flat decal / crack / shock ring (XZ plane)
    worldPos = aPosScale.xyz + vec3(local.x, 0.0, local.y);
  } else if (orient >= 1.5) {
    // 2: Upright camera-yawed card tilted toward overhead camera (flames, smoke billows)
    vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 worldUp = normalize(mix(vec3(0.0, 1.0, 0.0), vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), clamp(aBasis.y, 0.0, 1.0)));
    worldPos = aPosScale.xyz + camRight * local.x + worldUp * local.y;
  } else {
    // 0: Full camera billboard
    vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    worldPos = aPosScale.xyz + camRight * local.x + camUp * local.y;
  }

  gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
}`;

const celFlipbookFragment = /* glsl */ `
uniform sampler2D uCelAtlas;
uniform float uFlashScale;
uniform float uLow;

varying vec2 vUv;
varying vec4 vFrame;
varying vec4 vColorMid;
varying vec4 vColorCore;

void paletteInkDeep(float id, vec3 mid, out vec3 inkCol, out vec3 deepCol) {
  if (id < 0.5)      { inkCol = vec3(0.020, 0.008, 0.003); deepCol = vec3(0.68, 0.16, 0.003); } // 0: Pyro #28170E espresso + rich amber #e67e00
  else if (id < 1.5) { inkCol = vec3(0.002, 0.012, 0.048); deepCol = vec3(0.004, 0.11, 0.52); } // 1: Cryo #061D40 navy + deep sapphire #0b4fd6
  else if (id < 2.5) { inkCol = vec3(0.014, 0.005, 0.056); deepCol = vec3(0.055, 0.016, 0.24); } // 2: Arc #1e0a3c indigo + deep violet #3b0764
  else if (id < 3.5) { inkCol = vec3(0.009, 0.010, 0.014); deepCol = vec3(0.11, 0.12, 0.14);  } // 3: Ordnance #18191E gunmetal + steel shadow
  else if (id < 4.5) { inkCol = vec3(0.003, 0.018, 0.013); deepCol = vec3(0.02, 0.34, 0.24);  } // 4: Logistics deep pine + jade
  else               { inkCol = vec3(0.010, 0.010, 0.012); deepCol = mid * 0.44;              } // 5: Neutral crisp 2-tone cel dust/soot
}

void main(){
  // SNAPPY STEPPED CEL PLAYBACK: floor() with ZERO temporal cross-fade!
  float count = max(1.0, vFrame.y);
  float frameIdx = min(count - 1.0, floor(clamp(vFrame.z, 0.0, 0.9999) * count));
  float rowIdx = floor(clamp(vFrame.x, 0.0, 7.0));
  vec2 cell = vec2(frameIdx, 7.0 - rowIdx);
  // 2px transparent bleed gutter inside each 128x128 tile (124px usable)
  vec2 tileUv = (cell + (vec2(2.5) + clamp(vUv, 0.0, 1.0) * 123.0) / 128.0) / vec2(16.0, 8.0);
  vec4 tex = texture2D(uCelAtlas, tileUv);

  float alpha = smoothstep(0.18, 0.44, tex.a) * vColorMid.a;
  if (alpha < 0.004) discard;

  vec3 inkCol, deepCol;
  paletteInkDeep(vColorCore.a, vColorMid.rgb, inkCol, deepCol);

  float hdr = min(uLow > 0.5 ? 1.25 : 3.2, vFrame.w) * (0.72 + 0.28 * uFlashScale);
  // Reconstruct 4 crisp cel bands from packed RGBA:
  float isInk  = smoothstep(0.50, 0.64, tex.b);
  float isMid  = smoothstep(0.35, 0.55, tex.g);
  float isCore = smoothstep(0.40, 0.62, tex.r);

  vec3 satMid = pow(max(vColorMid.rgb, vec3(0.0001)), vec3(1.42)) * (1.24 + 0.14 * min(1.5, hdr));
  vec3 col = mix(deepCol, satMid, isMid);
  col = mix(col, vColorCore.rgb * (1.06 + 0.22 * hdr), isCore);
  col = mix(col, inkCol, isInk * (1.0 - isCore * 0.88));

  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/**
 * 1-draw-call instanced stepped cel-graphic flipbook pool.
 * NormalBlending + bold ink contours so bright elemental bursts pop on Containment's warm-grey deck.
 */
export class CelFlipbookPool {
  readonly mesh: T.InstancedMesh;
  readonly material: T.ShaderMaterial;
  private readonly geometry: T.PlaneGeometry;
  private readonly fallbackTex: T.DataTexture;
  private readonly aPosScale: T.InstancedBufferAttribute;
  private readonly aBasis: T.InstancedBufferAttribute;
  private readonly aFrame: T.InstancedBufferAttribute;
  private readonly aColorMid: T.InstancedBufferAttribute;
  private readonly aColorCore: T.InstancedBufferAttribute;

  // Flat SoA active storage (zero per-frame allocations)
  private readonly x = new Float32Array(HIGH_CAP);
  private readonly y = new Float32Array(HIGH_CAP);
  private readonly z = new Float32Array(HIGH_CAP);
  private readonly vx = new Float32Array(HIGH_CAP);
  private readonly vy = new Float32Array(HIGH_CAP);
  private readonly vz = new Float32Array(HIGH_CAP);
  private readonly scale0 = new Float32Array(HIGH_CAP);
  private readonly scale1 = new Float32Array(HIGH_CAP);
  private readonly rot = new Float32Array(HIGH_CAP);
  private readonly tilt = new Float32Array(HIGH_CAP);
  private readonly orient = new Uint8Array(HIGH_CAP);
  private readonly strip = new Uint8Array(HIGH_CAP);
  private readonly frames = new Uint8Array(HIGH_CAP);
  private readonly age = new Float32Array(HIGH_CAP);
  private readonly life = new Float32Array(HIGH_CAP);
  private readonly startProg = new Float32Array(HIGH_CAP);
  private readonly freeze = new Uint8Array(HIGH_CAP);
  private readonly alpha = new Float32Array(HIGH_CAP);
  private readonly hdr = new Float32Array(HIGH_CAP);
  private readonly mr = new Float32Array(HIGH_CAP);
  private readonly mg = new Float32Array(HIGH_CAP);
  private readonly mb = new Float32Array(HIGH_CAP);
  private readonly cr = new Float32Array(HIGH_CAP);
  private readonly cg = new Float32Array(HIGH_CAP);
  private readonly cb = new Float32Array(HIGH_CAP);
  private readonly palette = new Uint8Array(HIGH_CAP);

  private count = 0;
  private low = false;
  private calm = false;
  private disposed = false;
  private readonly tmpColor = new T.Color();
  private readonly tmpCore = new T.Color();

  constructor(scene: T.Object3D, emptyPriorityTexture: T.Texture) {
    this.fallbackTex = createFallbackCelTexture();
    this.geometry = new T.PlaneGeometry(2, 2);

    this.aPosScale = new T.InstancedBufferAttribute(new Float32Array(HIGH_CAP * 4), 4);
    this.aBasis = new T.InstancedBufferAttribute(new Float32Array(HIGH_CAP * 4), 4);
    this.aFrame = new T.InstancedBufferAttribute(new Float32Array(HIGH_CAP * 4), 4);
    this.aColorMid = new T.InstancedBufferAttribute(new Float32Array(HIGH_CAP * 4), 4);
    this.aColorCore = new T.InstancedBufferAttribute(new Float32Array(HIGH_CAP * 4), 4);

    for (const attr of [this.aPosScale, this.aBasis, this.aFrame, this.aColorMid, this.aColorCore]) {
      attr.setUsage(T.DynamicDrawUsage);
    }
    this.geometry.setAttribute('aPosScale', this.aPosScale);
    this.geometry.setAttribute('aBasis', this.aBasis);
    this.geometry.setAttribute('aFrame', this.aFrame);
    this.geometry.setAttribute('aColorMid', this.aColorMid);
    this.geometry.setAttribute('aColorCore', this.aColorCore);

    this.material = new T.ShaderMaterial({
      vertexShader: celFlipbookVertex,
      fragmentShader: celFlipbookFragment,
      uniforms: {
        uCelAtlas: { value: getLoadedCelVfxAtlas() ?? this.fallbackTex },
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
    this.material.customProgramCacheKey = () => 'vfx-cel-flipbook-pool';
    bindPriorityMask(this.material, emptyPriorityTexture, false, 1.0);

    this.mesh = new T.InstancedMesh(this.geometry, this.material, HIGH_CAP);
    this.mesh.name = 'cel-flipbook-pool';
    this.mesh.renderOrder = 15;
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  setAtlasTexture(texture: T.Texture | null): void {
    this.material.uniforms.uCelAtlas.value = texture ?? this.fallbackTex;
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

  spawn(spec: CelFlipbookSpawn): boolean {
    if (this.disposed || spec.life <= 0) return false;
    const cap = this.low ? LOW_CAP : HIGH_CAP;
    let idx: number;
    if (this.count < cap) {
      idx = this.count++;
    } else {
      // Overwrite oldest by normalized age
      idx = 0;
      let oldest = -1;
      for (let i = 0; i < cap; i++) {
        const r = this.age[i] / this.life[i];
        if (r > oldest) { oldest = r; idx = i; }
      }
    }

    this.tmpColor.setHex(spec.color);
    this.tmpCore.setHex(spec.coreColor ?? 0xfff8e6);

    this.x[idx] = spec.x;
    this.y[idx] = spec.y;
    this.z[idx] = spec.z;
    this.vx[idx] = (spec.vx ?? 0) * (this.calm ? 0.25 : 1);
    this.vy[idx] = (spec.vy ?? 0) * (this.calm ? 0.25 : 1);
    this.vz[idx] = (spec.vz ?? 0) * (this.calm ? 0.25 : 1);
    this.scale0[idx] = spec.scale;
    this.scale1[idx] = spec.endScale ?? spec.scale;
    this.rot[idx] = spec.rot ?? 0;
    this.tilt[idx] = spec.tilt ?? 0.55;
    this.orient[idx] = spec.orient === 'deck' ? 1 : spec.orient === 'upright' ? 2 : 0;
    this.strip[idx] = spec.strip;
    this.frames[idx] = spec.frames ?? CEL_STRIP_FRAMES;
    this.age[idx] = 0;
    this.life[idx] = spec.life;
    this.startProg[idx] = spec.startProgress ?? 0;
    this.freeze[idx] = spec.freeze ? 1 : 0;
    this.alpha[idx] = spec.alpha ?? 1;
    this.hdr[idx] = spec.hdr ?? 1.6;
    this.mr[idx] = this.tmpColor.r;
    this.mg[idx] = this.tmpColor.g;
    this.mb[idx] = this.tmpColor.b;
    this.cr[idx] = this.tmpCore.r;
    this.cg[idx] = this.tmpCore.g;
    this.cb[idx] = this.tmpCore.b;
    this.palette[idx] = spec.palette ?? CelInkPalette.Neutral;
    return true;
  }

  update(dt: number): void {
    if (this.disposed) return;
    const step = Number.isFinite(dt) ? Math.max(0, Math.min(dt, 0.1)) : 0;
    let write = 0;
    for (let i = 0; i < this.count; i++) {
      const nextAge = this.age[i] + step;
      if (nextAge >= this.life[i]) continue;
      if (write !== i) this.copySlot(i, write);
      this.age[write] = nextAge;
      this.x[write] += this.vx[write] * step;
      this.y[write] += this.vy[write] * step;
      this.z[write] += this.vz[write] * step;

      const t = nextAge / this.life[write];
      const prog = this.freeze[write]
        ? this.startProg[write]
        : Math.min(0.9999, this.startProg[write] + t * (1 - this.startProg[write]));
      const sc = this.scale0[write] + (this.scale1[write] - this.scale0[write]) * (1 - (1 - t) * (1 - t));
      const fade = t < 0.78 ? 1 : Math.max(0, 1 - (t - 0.78) / 0.22);

      this.aPosScale.setXYZW(write, this.x[write], this.y[write], this.z[write], sc);
      this.aBasis.setXYZW(write, this.rot[write], this.tilt[write], this.orient[write], 0);
      this.aFrame.setXYZW(write, this.strip[write], this.frames[write], prog, this.hdr[write]);
      this.aColorMid.setXYZW(write, this.mr[write], this.mg[write], this.mb[write], this.alpha[write] * fade);
      this.aColorCore.setXYZW(write, this.cr[write], this.cg[write], this.cb[write], this.palette[write]);
      write++;
    }
    this.count = write;
    this.mesh.count = write;
    this.mesh.visible = write > 0;
    if (write > 0) {
      for (const attr of [this.aPosScale, this.aBasis, this.aFrame, this.aColorMid, this.aColorCore]) {
        attr.clearUpdateRanges();
        attr.addUpdateRange(0, write * 4);
        attr.needsUpdate = true;
      }
    }
  }

  /** Warm GPU shader program and instance buffers with one zero-scale dummy instance. */
  warm(): () => void {
    const prevCount = this.mesh.count;
    const prevVisible = this.mesh.visible;
    this.aPosScale.setXYZW(0, 0, -500, 0, 0);
    this.aBasis.setXYZW(0, 0, 0, 0, 0);
    this.aFrame.setXYZW(0, 0, 16, 0, 1);
    this.aColorMid.setXYZW(0, 1, 1, 1, 0);
    this.aColorCore.setXYZW(0, 1, 1, 1, 0);
    for (const attr of [this.aPosScale, this.aBasis, this.aFrame, this.aColorMid, this.aColorCore]) {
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
    this.mesh.count = 0;
    this.mesh.visible = false;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clear();
    this.geometry.dispose();
    this.material.dispose();
    this.fallbackTex.dispose();
    this.mesh.removeFromParent();
  }

  private copySlot(from: number, to: number): void {
    this.x[to] = this.x[from]; this.y[to] = this.y[from]; this.z[to] = this.z[from];
    this.vx[to] = this.vx[from]; this.vy[to] = this.vy[from]; this.vz[to] = this.vz[from];
    this.scale0[to] = this.scale0[from]; this.scale1[to] = this.scale1[from];
    this.rot[to] = this.rot[from]; this.tilt[to] = this.tilt[from];
    this.orient[to] = this.orient[from]; this.strip[to] = this.strip[from];
    this.frames[to] = this.frames[from]; this.age[to] = this.age[from];
    this.life[to] = this.life[from]; this.startProg[to] = this.startProg[from];
    this.freeze[to] = this.freeze[from]; this.alpha[to] = this.alpha[from];
    this.hdr[to] = this.hdr[from];
    this.mr[to] = this.mr[from]; this.mg[to] = this.mg[from]; this.mb[to] = this.mb[from];
    this.cr[to] = this.cr[from]; this.cg[to] = this.cg[from]; this.cb[to] = this.cb[from];
    this.palette[to] = this.palette[from];
  }
}
