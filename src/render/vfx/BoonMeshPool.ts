import * as T from 'three';
import { bindPriorityMask } from '../abilities/PriorityMask';
import {
  createBeaconGeometry,
  createConeGeometry,
  createCrystalGeometry,
  createOrbGeometry,
  createRingGeometry,
  createShardGeometry,
} from './BoonMeshGeometries';

export type BoonMeshKind = 'crystal' | 'shard' | 'cone' | 'ring' | 'orb' | 'beacon';
export type BoonMeshCurve = 'snap' | 'burst' | 'hold' | 'implode';

export interface BoonMeshSpawn {
  kind: BoonMeshKind;
  x: number;
  y: number;
  z: number;
  vx?: number;
  vy?: number;
  vz?: number;
  /** Gravity (m/s^2, e.g. -14 for tumbling shards, 0 for floating beacons/rings). */
  gravity?: number;
  /** Initial scale (uniform or xyz tuple). */
  scale: number | readonly [number, number, number];
  /** End scale multiplier over lifetime (e.g. 1.8 for expanding ring, 0.2 for shrinking shard). */
  endScale?: number;
  /** Initial Euler rotation (radians). */
  rotX?: number;
  rotY?: number;
  rotZ?: number;
  /** Angular velocity (rad/s). */
  spinX?: number;
  spinY?: number;
  spinZ?: number;
  /** Lifetime in seconds. */
  life: number;
  /** Primary & rim colors (hex). */
  color: number;
  rimColor?: number;
  /** HDR bloom gain (1.0-4.0 on High; auto-clamped to <=1.25 on Low). */
  hdr?: number;
  /** 0 = pure additive energy, 0.85 = crisp solid-looking crystal/metal. */
  cover?: number;
  /** Fresnel edge sharpness (default 2.2). */
  fresnel?: number;
  /** Easing curve ID for scale/alpha ('snap' | 'burst' | 'hold' | 'implode'). */
  curve?: BoonMeshCurve;
}

const BUCKET_CAPS: Readonly<Record<BoonMeshKind, { high: number; low: number; builder: () => T.BufferGeometry }>> = {
  crystal: { high: 64, low: 16, builder: createCrystalGeometry },
  shard: { high: 96, low: 0, builder: createShardGeometry },
  cone: { high: 32, low: 8, builder: createConeGeometry },
  ring: { high: 32, low: 8, builder: createRingGeometry },
  orb: { high: 24, low: 8, builder: createOrbGeometry },
  beacon: { high: 16, low: 8, builder: createBeaconGeometry },
};

const MESH_KINDS: readonly BoonMeshKind[] = ['crystal', 'shard', 'cone', 'ring', 'orb', 'beacon'];

const vertexShader = /* glsl */ `
attribute vec4 aColorHdr;
attribute vec4 aRimDissolve;
attribute vec4 aStyle;
varying vec3 vWorldNormal;
varying vec3 vWorldPos;
varying vec2 vUv;
varying vec4 vColorHdr;
varying vec4 vRimDissolve;
varying vec4 vStyle;
void main(){
  vUv = uv;
  vColorHdr = aColorHdr;
  vRimDissolve = aRimDissolve;
  vStyle = aStyle;
  vec4 localPos = vec4(position, 1.0);
  vec4 worldPos = modelMatrix * instanceMatrix * localPos;
  vWorldPos = worldPos.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}`;

const fragmentShader = /* glsl */ `
uniform sampler2D uBoonMasks;
uniform float uTime;
uniform float uFlashScale;
varying vec3 vWorldNormal;
varying vec3 vWorldPos;
varying vec2 vUv;
varying vec4 vColorHdr;
varying vec4 vRimDissolve;
varying vec4 vStyle;
void main(){
  float dissolve = clamp(vRimDissolve.w, 0.0, 1.0);
  float fresnelPow = max(0.8, vStyle.x);
  float cover = clamp(vStyle.y, 0.0, 1.0);
  float scrollSpeed = vStyle.z;
  float seed = vStyle.w;

  // Deterministic object-space mask lookup (zero time-seeded full-screen noise).
  vec2 maskUv = vUv * vec2(1.45, 1.25) + vec2(seed * 0.37, seed * 0.19 - uTime * scrollSpeed);
  vec4 mask = texture2D(uBoonMasks, maskUv);
  float voronoi = texture2D(uBoonMasks, vUv * 1.1 + vec2(seed * 0.23, -seed * 0.11)).r;

  // Hades II crisp inked-edge dissolution with a white-hot sublimation seam.
  float threshold = dissolve * 1.08 - 0.04;
  float edgeMask = mask.a * 0.8 + voronoi * 0.2;
  float cut = edgeMask - threshold;
  if (dissolve > 0.01 && cut < 0.0) discard;
  float meltBand = dissolve > 0.01 ? (1.0 - smoothstep(0.0, 0.14, cut)) * smoothstep(0.02, 0.22, dissolve) : 0.0;

  vec3 N = normalize(gl_FrontFacing ? vWorldNormal : -vWorldNormal);
  vec3 V = normalize(cameraPosition - vWorldPos);
  float ndv = abs(dot(N, V));
  float fresnel = pow(max(0.0, 1.0 - ndv), fresnelPow);

  // Deep jewel-toned 3-band Returnal/Hades II flat-facet directional lighting (sapphire / amber-ochre / ultraviolet glass).
  vec3 keyDir = normalize(vec3(-0.48, 0.72, 0.50));
  float ndl = dot(N, keyDir) * 0.5 + 0.5;
  float facet = ndl > 0.68 ? 0.96 : (ndl > 0.36 ? 0.52 : 0.12);

  vec3 baseCol = vColorHdr.rgb;
  vec3 rimCol = vRimDissolve.rgb;
  float hdr = max(0.5, vColorHdr.w);

  // Deepened saturated shadow color -> rich jewel midtone -> razor-white HDR Fresnel rim & Voronoi cracks.
  vec3 deepCol = baseCol * baseCol * 0.45 + rimCol * 0.14;
  float crack = 1.0 - smoothstep(0.055, 0.14, voronoi);
  vec3 col = mix(deepCol, baseCol * 0.96, facet);
  float sharpRim = pow(fresnel, 1.9);
  col = mix(col, mix(baseCol, vec3(1.0), 0.78), clamp(sharpRim * 1.35, 0.0, 1.0));
  col += mix(rimCol, vec3(1.0), 0.52) * crack * 0.62;
  col += mix(baseCol, vec3(1.0), 0.85) * meltBand * 1.75;

  // Hold solid interior facets deep & saturated under AgX; fire HDR bloom strictly on rims/cracks/melt!
  float interiorGain = cover > 0.5 ? 0.72 : 0.90;
  float rimMask = clamp(sharpRim * 1.45 + meltBand + crack * 0.68, 0.0, 1.0);
  float emissiveBoost = (0.68 + 0.32 * uFlashScale) * mix(interiorGain, hdr * 1.05, rimMask);
  col *= emissiveBoost;

  float alpha = clamp(0.68 + cover * 0.32 + sharpRim * 0.35 + meltBand * 0.5, 0.0, 1.0);
  alpha *= (1.0 - smoothstep(0.86, 1.0, dissolve));
  if (alpha < 0.004) discard;

  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb *= gl_FragColor.a;
  gl_FragColor.a *= cover;
}`;

interface PoolSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  sx: number;
  sy: number;
  sz: number;
  endScale: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  spinX: number;
  spinY: number;
  spinZ: number;
  age: number;
  life: number;
  r: number;
  g: number;
  b: number;
  rr: number;
  rg: number;
  rb: number;
  hdr: number;
  cover: number;
  fresnel: number;
  scroll: number;
  seed: number;
  curve: BoonMeshCurve;
}

function makeSlot(): PoolSlot {
  return {
    active: false,
    x: 0, y: 0, z: 0,
    vx: 0, vy: 0, vz: 0,
    gravity: 0,
    sx: 1, sy: 1, sz: 1,
    endScale: 1,
    rotX: 0, rotY: 0, rotZ: 0,
    spinX: 0, spinY: 0, spinZ: 0,
    age: 0, life: 1,
    r: 1, g: 1, b: 1,
    rr: 1, rg: 1, rb: 1,
    hdr: 1,
    cover: 0.6,
    fresnel: 2.2,
    scroll: 0.15,
    seed: 0,
    curve: 'burst',
  };
}

interface MeshBucket {
  kind: BoonMeshKind;
  highCap: number;
  lowCap: number;
  mesh: T.InstancedMesh;
  colorHdr: T.InstancedBufferAttribute;
  rimDissolve: T.InstancedBufferAttribute;
  style: T.InstancedBufferAttribute;
  slots: PoolSlot[];
  activeCount: number;
  immediateCount: number;
  cursor: number;
}

function curveEval(curve: BoonMeshCurve, t: number): { scaleT: number; dissolve: number } {
  const x = t < 0 ? 0 : t > 1 ? 1 : t;
  switch (curve) {
    case 'snap': {
      const s = x < 0.14 ? x / 0.14 : 1;
      return { scaleT: s, dissolve: Math.max(0, (x - 0.36) / 0.64) };
    }
    case 'hold': {
      const s = x < 0.1 ? x / 0.1 : 1;
      return { scaleT: s, dissolve: Math.max(0, (x - 0.68) / 0.32) };
    }
    case 'implode': {
      const k = 1 - x * x;
      return { scaleT: k, dissolve: x * 0.72 };
    }
    default: {
      const e = 1 - (1 - x) * (1 - x) * (1 - x);
      return { scaleT: e, dissolve: Math.max(0, (x - 0.25) / 0.75) };
    }
  }
}

/**
 * Zero-allocation pooled 3D faceted VFX mesh system sharing a single ShaderMaterial.
 * Supports transient physics-driven spawns and per-frame immediate sustained silhouettes.
 */
export class BoonMeshPool {
  readonly root = new T.Group();
  readonly material: THREE.ShaderMaterial;
  private readonly buckets: Record<BoonMeshKind, MeshBucket>;
  private readonly dummyPos = new T.Vector3();
  private readonly dummyQuat = new T.Quaternion();
  private readonly dummyEuler = new T.Euler();
  private readonly dummyScale = new T.Vector3();
  private readonly dummyMat = new T.Matrix4();
  private readonly scratchColor = new T.Color();
  private readonly scratchRim = new T.Color();
  private low = false;
  private calm = false;
  private flashScale = 1;
  private serial = 0;
  private disposed = false;

  constructor(scene: T.Scene, emptyPriorityTexture: T.Texture, maskTexture: T.Texture) {
    this.root.name = 'boon-meshes-3d';
    this.material = new T.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uBoonMasks: { value: maskTexture },
        uTime: { value: 0 },
        uFlashScale: { value: 1 },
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
    bindPriorityMask(this.material, emptyPriorityTexture, false, 1.0);

    const record = {} as Record<BoonMeshKind, MeshBucket>;
    for (const kind of MESH_KINDS) {
      const def = BUCKET_CAPS[kind];
      const geometry = def.builder();
      const colorHdrArr = new Float32Array(def.high * 4);
      const rimDissolveArr = new Float32Array(def.high * 4);
      const styleArr = new Float32Array(def.high * 4);
      const colorHdr = new T.InstancedBufferAttribute(colorHdrArr, 4).setUsage(T.DynamicDrawUsage);
      const rimDissolve = new T.InstancedBufferAttribute(rimDissolveArr, 4).setUsage(T.DynamicDrawUsage);
      const style = new T.InstancedBufferAttribute(styleArr, 4).setUsage(T.DynamicDrawUsage);
      geometry.setAttribute('aColorHdr', colorHdr);
      geometry.setAttribute('aRimDissolve', rimDissolve);
      geometry.setAttribute('aStyle', style);

      const mesh = new T.InstancedMesh(geometry, this.material, def.high);
      mesh.name = `boon-mesh-${kind}`;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.renderOrder = 13;
      mesh.count = 0;
      mesh.visible = false;
      this.root.add(mesh);

      const slots = Array.from({ length: def.high }, makeSlot);
      record[kind] = {
        kind,
        highCap: def.high,
        lowCap: def.low,
        mesh,
        colorHdr,
        rimDissolve,
        style,
        slots,
        activeCount: 0,
        immediateCount: 0,
        cursor: 0,
      };
    }
    this.buckets = record;
    scene.add(this.root);
  }

  get hasMotion(): boolean {
    for (let i = 0; i < MESH_KINDS.length; i++) {
      const b = this.buckets[MESH_KINDS[i]];
      if (b.activeCount > 0 || b.immediateCount > 0) return true;
    }
    return false;
  }

  /** Provide the live bucket meshes for renderer.warmInstanceBuffers(). */
  get warmupMeshes(): readonly T.InstancedMesh[] {
    return MESH_KINDS.map(k => this.buckets[k].mesh);
  }

  setOptions(low: boolean, reducedMotion: boolean, flashScale: number): void {
    this.low = low;
    this.calm = reducedMotion;
    this.flashScale = flashScale * (reducedMotion ? 0.55 : 1);
    this.material.uniforms.uFlashScale.value = this.flashScale;
    if (low) {
      for (const kind of MESH_KINDS) {
        const b = this.buckets[kind];
        if (b.lowCap === 0) {
          for (let i = 0; i < b.activeCount; i++) b.slots[i].active = false;
          b.activeCount = 0;
          b.immediateCount = 0;
          b.mesh.count = 0;
          b.mesh.visible = false;
        }
      }
    }
  }

  setMaskTexture(maskTexture: T.Texture): void {
    this.material.uniforms.uBoonMasks.value = maskTexture;
  }

  /** Prepare zero-scale dummy instance across buckets so WebGL compiles once before combat. */
  warm(): () => void {
    const prev: { count: number; visible: boolean }[] = [];
    this.dummyMat.makeScale(0, 0, 0);
    for (let i = 0; i < MESH_KINDS.length; i++) {
      const b = this.buckets[MESH_KINDS[i]];
      prev.push({ count: b.mesh.count, visible: b.mesh.visible });
      if (b.mesh.count === 0) {
        b.mesh.setMatrixAt(0, this.dummyMat);
        b.colorHdr.setXYZW(0, 1, 1, 1, 1);
        b.rimDissolve.setXYZW(0, 1, 1, 1, 0);
        b.style.setXYZW(0, 2.2, 0.6, 0.1, 0);
        b.mesh.count = 1;
        b.mesh.instanceMatrix.needsUpdate = true;
        b.colorHdr.needsUpdate = true;
        b.rimDissolve.needsUpdate = true;
        b.style.needsUpdate = true;
      }
      b.mesh.visible = true;
    }
    return () => {
      for (let i = 0; i < MESH_KINDS.length; i++) {
        const b = this.buckets[MESH_KINDS[i]];
        b.mesh.count = prev[i].count;
        b.mesh.visible = prev[i].visible;
      }
    };
  }

  spawn(spec: BoonMeshSpawn): boolean {
    if (this.disposed || spec.life <= 0) return false;
    const b = this.buckets[spec.kind];
    const cap = this.low ? b.lowCap : b.highCap;
    if (cap <= 0) return false;

    let slot: PoolSlot;
    if (b.activeCount < cap) {
      slot = b.slots[b.activeCount++];
    } else {
      // Recycle oldest active slot deterministically.
      let oldestIdx = 0;
      let bestRatio = -1;
      for (let i = 0; i < b.activeCount; i++) {
        const s = b.slots[i];
        const ratio = s.age / s.life;
        if (ratio > bestRatio) {
          bestRatio = ratio;
          oldestIdx = i;
        }
      }
      slot = b.slots[oldestIdx];
    }

    const sc = spec.scale;
    const sx = typeof sc === 'number' ? sc : sc[0];
    const sy = typeof sc === 'number' ? sc : sc[1];
    const sz = typeof sc === 'number' ? sc : sc[2];
    this.scratchColor.setHex(spec.color);
    this.scratchRim.setHex(spec.rimColor ?? spec.color);

    slot.active = true;
    slot.x = spec.x;
    slot.y = spec.y;
    slot.z = spec.z;
    slot.vx = (spec.vx ?? 0) * (this.calm ? 0.35 : 1);
    slot.vy = (spec.vy ?? 0) * (this.calm ? 0.35 : 1);
    slot.vz = (spec.vz ?? 0) * (this.calm ? 0.35 : 1);
    slot.gravity = (spec.gravity ?? 0) * (this.calm ? 0.35 : 1);
    slot.sx = sx;
    slot.sy = sy;
    slot.sz = sz;
    slot.endScale = spec.endScale ?? 1;
    slot.rotX = spec.rotX ?? 0;
    slot.rotY = spec.rotY ?? 0;
    slot.rotZ = spec.rotZ ?? 0;
    slot.spinX = (spec.spinX ?? 0) * (this.calm ? 0.15 : 1);
    slot.spinY = (spec.spinY ?? 0) * (this.calm ? 0.15 : 1);
    slot.spinZ = (spec.spinZ ?? 0) * (this.calm ? 0.15 : 1);
    slot.age = 0;
    slot.life = spec.life;
    slot.r = this.scratchColor.r;
    slot.g = this.scratchColor.g;
    slot.b = this.scratchColor.b;
    slot.rr = this.scratchRim.r;
    slot.rg = this.scratchRim.g;
    slot.rb = this.scratchRim.b;
    slot.hdr = this.low ? Math.min(1.25, spec.hdr ?? 1.2) : Math.min(4.0, Math.max(0.5, spec.hdr ?? 2.2));
    slot.cover = spec.cover ?? (spec.kind === 'ring' || spec.kind === 'cone' ? 0.38 : 0.78);
    slot.fresnel = spec.fresnel ?? 2.2;
    slot.scroll = spec.kind === 'ring' || spec.kind === 'orb' ? 0.28 : 0.08;
    slot.seed = (++this.serial * 0.6180339) % 1;
    slot.curve = spec.curve ?? 'burst';
    return true;
  }

  /** Immediate-mode per-frame slot for sustained 3D objects (e.g. Second Sun, Ball Lightning cage, beacons). */
  pushImmediate(
    spec: Omit<BoonMeshSpawn, 'life' | 'vx' | 'vy' | 'vz' | 'gravity'> & { dissolve?: number },
  ): boolean {
    if (this.disposed) return false;
    const b = this.buckets[spec.kind];
    const cap = this.low ? b.lowCap : b.highCap;
    const idx = b.activeCount + b.immediateCount;
    if (cap <= 0 || idx >= cap || idx >= b.highCap) return false;

    const sc = spec.scale;
    const sx = typeof sc === 'number' ? sc : sc[0];
    const sy = typeof sc === 'number' ? sc : sc[1];
    const sz = typeof sc === 'number' ? sc : sc[2];
    this.scratchColor.setHex(spec.color);
    this.scratchRim.setHex(spec.rimColor ?? spec.color);
    const hdr = this.low ? Math.min(1.25, spec.hdr ?? 1.2) : Math.min(4.0, Math.max(0.5, spec.hdr ?? 2.4));
    const cover = spec.cover ?? (spec.kind === 'ring' || spec.kind === 'cone' ? 0.36 : 0.78);
    const fresnel = spec.fresnel ?? 2.2;
    const dissolve = Math.max(0, Math.min(1, spec.dissolve ?? 0));

    this.dummyPos.set(spec.x, spec.y, spec.z);
    this.dummyEuler.set(spec.rotX ?? 0, spec.rotY ?? 0, spec.rotZ ?? 0);
    this.dummyQuat.setFromEuler(this.dummyEuler);
    this.dummyScale.set(sx, sy, sz);
    this.dummyMat.compose(this.dummyPos, this.dummyQuat, this.dummyScale);

    b.mesh.setMatrixAt(idx, this.dummyMat);
    b.colorHdr.setXYZW(idx, this.scratchColor.r, this.scratchColor.g, this.scratchColor.b, hdr);
    b.rimDissolve.setXYZW(idx, this.scratchRim.r, this.scratchRim.g, this.scratchRim.b, dissolve);
    b.style.setXYZW(idx, fresnel, cover, 0.22, (idx * 0.317) % 1);
    b.immediateCount++;
    return true;
  }

  update(dt: number, time: number): void {
    if (this.disposed) return;
    this.material.uniforms.uTime.value = time;

    for (let k = 0; k < MESH_KINDS.length; k++) {
      const b = this.buckets[MESH_KINDS[k]];
      const cap = this.low ? b.lowCap : b.highCap;
      let write = 0;
      for (let i = 0; i < b.activeCount; i++) {
        const s = b.slots[i];
        s.age += dt;
        if (s.age >= s.life || write >= cap) {
          s.active = false;
          continue;
        }
        // Compact live slots without allocation.
        if (write !== i) {
          const dead = b.slots[write];
          b.slots[write] = s;
          b.slots[i] = dead;
        }
        s.vx *= 1 - Math.min(0.6, dt * 1.4);
        s.vz *= 1 - Math.min(0.6, dt * 1.4);
        s.vy += s.gravity * dt;
        s.x += s.vx * dt;
        s.y = Math.max(0.03, s.y + s.vy * dt);
        s.z += s.vz * dt;
        s.rotX += s.spinX * dt;
        s.rotY += s.spinY * dt;
        s.rotZ += s.spinZ * dt;

        const t = s.age / s.life;
        const { scaleT, dissolve } = curveEval(s.curve, t);
        const mul = 1 + (s.endScale - 1) * scaleT;

        this.dummyPos.set(s.x, s.y, s.z);
        this.dummyEuler.set(s.rotX, s.rotY, s.rotZ);
        this.dummyQuat.setFromEuler(this.dummyEuler);
        this.dummyScale.set(s.sx * mul, s.sy * mul, s.sz * mul);
        this.dummyMat.compose(this.dummyPos, this.dummyQuat, this.dummyScale);

        b.mesh.setMatrixAt(write, this.dummyMat);
        b.colorHdr.setXYZW(write, s.r, s.g, s.b, s.hdr);
        b.rimDissolve.setXYZW(write, s.rr, s.rg, s.rb, dissolve);
        b.style.setXYZW(write, s.fresnel, s.cover, s.scroll, s.seed);
        write++;
      }

      // Shift any immediate instances written prior to update() into compacted tail?
      // Callers push immediates before update() only when slots didn't shrink,
      // so keep immediateCount appended cleanly at [write .. write + immediateCount).
      const imm = b.immediateCount;
      if (imm > 0 && write !== b.activeCount) {
        const srcStart = b.activeCount;
        const matArr = b.mesh.instanceMatrix.array as Float32Array;
        const cArr = b.colorHdr.array as Float32Array;
        const rArr = b.rimDissolve.array as Float32Array;
        const sArr = b.style.array as Float32Array;
        for (let m = 0; m < imm; m++) {
          const from = srcStart + m;
          const to = write + m;
          if (to >= cap) break;
          matArr.copyWithin(to * 16, from * 16, from * 16 + 16);
          cArr.copyWithin(to * 4, from * 4, from * 4 + 4);
          rArr.copyWithin(to * 4, from * 4, from * 4 + 4);
          sArr.copyWithin(to * 4, from * 4, from * 4 + 4);
        }
      }
      b.activeCount = write;
      const total = Math.min(cap, write + imm);
      b.immediateCount = 0;
      b.mesh.count = total;
      b.mesh.visible = total > 0;
      if (total > 0) {
        b.mesh.instanceMatrix.clearUpdateRanges();
        b.mesh.instanceMatrix.addUpdateRange(0, total * 16);
        b.mesh.instanceMatrix.needsUpdate = true;

        b.colorHdr.clearUpdateRanges();
        b.colorHdr.addUpdateRange(0, total * 4);
        b.colorHdr.needsUpdate = true;

        b.rimDissolve.clearUpdateRanges();
        b.rimDissolve.addUpdateRange(0, total * 4);
        b.rimDissolve.needsUpdate = true;

        b.style.clearUpdateRanges();
        b.style.addUpdateRange(0, total * 4);
        b.style.needsUpdate = true;
      }
    }
  }

  clear(): void {
    for (let k = 0; k < MESH_KINDS.length; k++) {
      const b = this.buckets[MESH_KINDS[k]];
      for (let i = 0; i < b.activeCount; i++) b.slots[i].active = false;
      b.activeCount = 0;
      b.immediateCount = 0;
      b.mesh.count = 0;
      b.mesh.visible = false;
    }
    this.serial = 0;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clear();
    for (const kind of MESH_KINDS) {
      const b = this.buckets[kind];
      b.mesh.geometry.dispose();
      b.mesh.removeFromParent();
    }
    this.material.dispose();
    this.root.removeFromParent();
  }
}

// Re-export type alias for convenience
import type * as THREE from 'three';
