import * as T from 'three';
import { bindPriorityMask } from '../../abilities/PriorityMask';
import { submitInstances, uploadPrefix } from '../../InstanceUploads';
import { coreGain, midGain, VFX_PALETTE, type VfxPaletteId } from './VfxPalette';
import { hash1 } from './VfxMotion';

export const enum ParticleKind {
  Spark = 0,
  Ember = 1,
  Shard = 2,
  SpeedLine = 3,
  StarGlint = 4,
  SootFleck = 5,
  ShellCasing = 6,
  AcidDrop = 7,
}

export interface ParticleSpawn {
  kind: ParticleKind;
  palette: VfxPaletteId;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  size: number;
  life: number;
  gravity?: number;
  drag?: number;
  bounce?: number;
  rotation?: number;
  spin?: number;
  stretch?: number;
  hdr?: number;
  delay?: number;
  midRgb?: readonly [number, number, number];
  coreRgb?: readonly [number, number, number];
}

const HIGH_CAP = 2400;
const LOW_CAP = 480;
const DECK_BOUNCE_Y = 0.03;

const VERTEX_SHADER = /* glsl */ `
attribute vec4 aMeta;
attribute vec3 aInk;
attribute vec3 aMid;
attribute vec3 aCore;

varying vec2 vUv;
varying vec4 vMeta;
varying vec3 vInk;
varying vec3 vMid;
varying vec3 vCore;

void main(){
  vUv = uv;
  vMeta = aMeta;
  vInk = aInk;
  vMid = aMid;
  vCore = aCore;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}
`;

const FRAGMENT_SHADER = /* glsl */ `
uniform float uFlashScale;
uniform float uHdrCap;

varying vec2 vUv;
varying vec4 vMeta;
varying vec3 vInk;
varying vec3 vMid;
varying vec3 vCore;

void main(){
  float kind = vMeta.x;
  float t = clamp(vMeta.y, 0.0, 1.0);
  float hdr = vMeta.z;
  vec2 p = vUv * 2.0 - 1.0;

  float sd = 1.0;
  float coreMask = 0.0;
  float inkW = 0.14;

  if(kind < 0.5){
    // 0: Spark — razor velocity-aligned incandescent diamond needle (hairline ink)
    sd = abs(p.x) * 1.65 + abs(p.y) * 0.68 - 0.78;
    coreMask = step(sd, -0.20);
    inkW = 0.045;
  } else if(kind < 1.5){
    // 1: Ember — buoyant hot slanted lozenge
    float l = length(vec2(p.x * 1.35, p.y));
    sd = l - 0.68;
    coreMask = step(l, 0.34);
    inkW = 0.08;
  } else if(kind < 2.5){
    // 2: Shard — angular faceted crystal / steel splinter
    vec2 q = vec2(p.x * 1.15, p.y * 0.85);
    sd = max(abs(q.x) + abs(q.y) * 0.62 - 0.78, abs(q.y) - 0.82);
    coreMask = step(q.x + q.y * 0.5, -0.05) * step(sd, -0.08);
    inkW = 0.14;
  } else if(kind < 3.5){
    // 3: SpeedLine — crisp un-inked kinetic lance
    float taper = max(0.0, 1.0 - abs(p.y) * 1.02);
    sd = abs(p.x) - 0.50 * taper;
    sd = max(sd, abs(p.y) - 0.96);
    coreMask = step(abs(p.x), 0.24 * taper);
    inkW = 0.05;
  } else if(kind < 4.5){
    // 4: StarGlint — razor 4-point kinetic glint flash (hairline ink)
    float ax = abs(p.x), ay = abs(p.y);
    float crossD = min(ax * 3.1 + ay * 0.68, ay * 3.1 + ax * 0.68) - 0.78;
    sd = crossD;
    coreMask = step(length(p), 0.28);
    inkW = 0.035;
  } else if(kind < 5.5){
    // 5: SootFleck — jagged ink chip eroding cleanly
    vec2 q = abs(p);
    sd = max(q.x, q.y) - (0.62 - t * 0.34);
    coreMask = 0.0;
    inkW = 0.18;
  } else if(kind < 6.5){
    // 6: ShellCasing — crisp brass cartridge rectangle with specular band
    sd = max(abs(p.x) - 0.44, abs(p.y) - 0.82);
    coreMask = step(p.x, 0.05) * step(-0.26, p.x);
    inkW = 0.16;
  } else {
    // 7: AcidDrop — hostile chartreuse teardrop
    float pinch = mix(0.68, 0.24, clamp((p.y + 0.8) / 1.6, 0.0, 1.0));
    sd = length(vec2(p.x / max(0.18, pinch), p.y + 0.1)) - 0.86;
    coreMask = step(length(p - vec2(-0.14, -0.22)), 0.26);
    inkW = 0.16;
  }

  float erode = kind > 5.5 && kind < 6.5
    ? smoothstep(0.84, 1.0, t) * 0.55
    : smoothstep(0.62, 1.0, t) * 0.55;
  sd += erode;

  float aa = max(0.025, fwidth(sd) * 1.15);
  float outerAlpha = 1.0 - smoothstep(-aa, aa, sd - inkW);
  if(outerAlpha < 0.03) discard;

  float fillMask = 1.0 - smoothstep(-aa, aa, sd);
  float effHdr = min(hdr, 1.0) * mix(0.84, 1.0, uFlashScale) + max(0.0, hdr - 1.0) * (0.18 + 0.82 * uFlashScale);
  vec3 fillCol = mix(vMid, vCore, coreMask);
  fillCol = min(fillCol * effHdr, vec3(uHdrCap));
  vec3 col = mix(vInk, fillCol, fillMask);

  float tailCut = 1.0 - smoothstep(0.88, 1.0, t);
  float alpha = outerAlpha * tailCut;
  if(alpha < 0.03) discard;

  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export class VfxParticlePool {
  readonly mesh: T.InstancedMesh;
  readonly material: T.ShaderMaterial;
  private cap: number;
  private low = false;
  private reducedMotion = false;
  private count = 0;

  private readonly x = new Float32Array(HIGH_CAP);
  private readonly y = new Float32Array(HIGH_CAP);
  private readonly z = new Float32Array(HIGH_CAP);
  private readonly vx = new Float32Array(HIGH_CAP);
  private readonly vy = new Float32Array(HIGH_CAP);
  private readonly vz = new Float32Array(HIGH_CAP);
  private readonly size = new Float32Array(HIGH_CAP);
  private readonly age = new Float32Array(HIGH_CAP);
  private readonly life = new Float32Array(HIGH_CAP);
  private readonly gravity = new Float32Array(HIGH_CAP);
  private readonly drag = new Float32Array(HIGH_CAP);
  private readonly bounce = new Float32Array(HIGH_CAP);
  private readonly rot = new Float32Array(HIGH_CAP);
  private readonly spin = new Float32Array(HIGH_CAP);
  private readonly stretch = new Float32Array(HIGH_CAP);
  private readonly hdr = new Float32Array(HIGH_CAP);
  private readonly kind = new Uint8Array(HIGH_CAP);
  private readonly settled = new Uint8Array(HIGH_CAP);
  private readonly inkRgb = new Float32Array(HIGH_CAP * 3);
  private readonly midRgb = new Float32Array(HIGH_CAP * 3);
  private readonly coreRgb = new Float32Array(HIGH_CAP * 3);

  private readonly attrMeta: T.InstancedBufferAttribute;
  private readonly attrInk: T.InstancedBufferAttribute;
  private readonly attrMid: T.InstancedBufferAttribute;
  private readonly attrCore: T.InstancedBufferAttribute;

  private readonly dummy = new T.Object3D();
  private readonly velView = new T.Vector3();
  private readonly invCamQuat = new T.Quaternion();
  private seedCursor = 1;

  constructor(parent: T.Object3D, emptyPriorityTexture: T.Texture) {
    this.cap = HIGH_CAP;
    const geometry = new T.PlaneGeometry(1, 1);
    this.attrMeta = new T.InstancedBufferAttribute(new Float32Array(HIGH_CAP * 4), 4).setUsage(T.DynamicDrawUsage);
    this.attrInk = new T.InstancedBufferAttribute(new Float32Array(HIGH_CAP * 3), 3).setUsage(T.DynamicDrawUsage);
    this.attrMid = new T.InstancedBufferAttribute(new Float32Array(HIGH_CAP * 3), 3).setUsage(T.DynamicDrawUsage);
    this.attrCore = new T.InstancedBufferAttribute(new Float32Array(HIGH_CAP * 3), 3).setUsage(T.DynamicDrawUsage);
    geometry.setAttribute('aMeta', this.attrMeta);
    geometry.setAttribute('aInk', this.attrInk);
    geometry.setAttribute('aMid', this.attrMid);
    geometry.setAttribute('aCore', this.attrCore);

    this.material = new T.ShaderMaterial({
      uniforms: {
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
    this.material.customProgramCacheKey = () => 'vfx-gkip-particle-v3';
    bindPriorityMask(this.material, emptyPriorityTexture, true, 0.9);

    this.mesh = new T.InstancedMesh(geometry, this.material, HIGH_CAP);
    this.mesh.name = 'vfx-gkip-particles';
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 35;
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
    if (this.count > this.cap) this.count = this.cap;
  }

  spawn(spec: ParticleSpawn): boolean {
    if (this.count >= this.cap) return false;
    const i = this.count++;
    const pal = VFX_PALETTE[spec.palette];
    const i3 = i * 3;
    const motion = this.reducedMotion ? 0.42 : 1;
    this.x[i] = spec.x; this.y[i] = spec.y; this.z[i] = spec.z;
    this.vx[i] = spec.vx * motion; this.vy[i] = spec.vy * motion; this.vz[i] = spec.vz * motion;
    this.size[i] = spec.size;
    this.age[i] = -(spec.delay ?? 0);
    this.life[i] = Math.max(0.04, spec.life);
    this.gravity[i] = spec.gravity ?? 0;
    this.drag[i] = spec.drag ?? 2.0;
    this.bounce[i] = spec.bounce ?? 0.36;
    this.rot[i] = spec.rotation ?? hash1(this.seedCursor++) * Math.PI * 2;
    this.spin[i] = (spec.spin ?? 0) * motion;
    this.stretch[i] = spec.stretch ?? 1;
    this.hdr[i] = spec.hdr ?? 1;
    this.kind[i] = spec.kind;
    this.settled[i] = 0;

    const mGain = midGain(pal, this.low);
    const cGain = coreGain(pal, this.low);
    const mid = spec.midRgb ?? pal.mid;
    const core = spec.coreRgb ?? pal.core;
    this.inkRgb[i3] = pal.ink[0]; this.inkRgb[i3 + 1] = pal.ink[1]; this.inkRgb[i3 + 2] = pal.ink[2];
    this.midRgb[i3] = mid[0] * mGain; this.midRgb[i3 + 1] = mid[1] * mGain; this.midRgb[i3 + 2] = mid[2] * mGain;
    this.coreRgb[i3] = core[0] * cGain; this.coreRgb[i3 + 1] = core[1] * cGain; this.coreRgb[i3 + 2] = core[2] * cGain;
    return true;
  }

  private swapRemove(i: number): void {
    const last = --this.count;
    if (i === last) return;
    this.x[i] = this.x[last]; this.y[i] = this.y[last]; this.z[i] = this.z[last];
    this.vx[i] = this.vx[last]; this.vy[i] = this.vy[last]; this.vz[i] = this.vz[last];
    this.size[i] = this.size[last]; this.age[i] = this.age[last]; this.life[i] = this.life[last];
    this.gravity[i] = this.gravity[last]; this.drag[i] = this.drag[last]; this.bounce[i] = this.bounce[last];
    this.rot[i] = this.rot[last]; this.spin[i] = this.spin[last]; this.stretch[i] = this.stretch[last];
    this.hdr[i] = this.hdr[last]; this.kind[i] = this.kind[last];
    this.settled[i] = this.settled[last];
    const i3 = i * 3, l3 = last * 3;
    this.inkRgb[i3] = this.inkRgb[l3]; this.inkRgb[i3 + 1] = this.inkRgb[l3 + 1]; this.inkRgb[i3 + 2] = this.inkRgb[l3 + 2];
    this.midRgb[i3] = this.midRgb[l3]; this.midRgb[i3 + 1] = this.midRgb[l3 + 1]; this.midRgb[i3 + 2] = this.midRgb[l3 + 2];
    this.coreRgb[i3] = this.coreRgb[l3]; this.coreRgb[i3 + 1] = this.coreRgb[l3 + 1]; this.coreRgb[i3 + 2] = this.coreRgb[l3 + 2];
  }

  update(dt: number, camera?: T.Camera): void {
    const camQuat = camera?.quaternion;
    if (camQuat) this.invCamQuat.copy(camQuat).invert();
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

      const k = this.kind[i];
      const isShell = k === ParticleKind.ShellCasing;
      let isSettled = isShell && this.settled[i] === 1;

      if (!isSettled) {
        const d = this.drag[i];
        const damp = d > 0 ? Math.exp(-d * dt) : 1;
        this.vy[i] -= this.gravity[i] * dt;
        this.vx[i] *= damp;
        this.vz[i] *= damp;
        this.x[i] += this.vx[i] * dt;
        this.y[i] += this.vy[i] * dt;
        this.z[i] += this.vz[i] * dt;
        this.rot[i] += this.spin[i] * dt;

        // Deck bounce at y = 0.03
        if (this.y[i] < DECK_BOUNCE_Y && this.gravity[i] > 0) {
          this.y[i] = DECK_BOUNCE_Y;
          const b = this.bounce[i];
          this.vy[i] = Math.abs(this.vy[i]) * b;
          this.vx[i] *= 0.64;
          this.vz[i] *= 0.64;
          this.spin[i] *= 0.55;
          if (this.vy[i] < 0.25) this.vy[i] = 0;
        }

        if (isShell && this.y[i] <= 0.035 && Math.abs(this.vy[i]) < 0.06) {
          this.settled[i] = 1;
          isSettled = true;
          this.y[i] = 0.025;
          this.vx[i] = 0;
          this.vy[i] = 0;
          this.vz[i] = 0;
          this.spin[i] = 0;
        }
      }

      const t = age / this.life[i];
      const alignVel = k === ParticleKind.Spark || k === ParticleKind.SpeedLine || k === ParticleKind.AcidDrop;
      const dummy = this.dummy;
      dummy.position.set(this.x[i], this.y[i], this.z[i]);
      let sx = this.size[i];
      let sy = sx;

      if (isSettled) {
        dummy.rotation.set(-Math.PI * 0.5, 0, this.rot[i]);
        sy = sx * this.stretch[i];
      } else if (camQuat) {
        dummy.quaternion.copy(camQuat);
        if (alignVel) {
          this.velView.set(this.vx[i], this.vy[i], this.vz[i]).applyQuaternion(this.invCamQuat);
          const v2 = Math.hypot(this.velView.x, this.velView.y);
          if (v2 > 0.12) {
            dummy.rotateZ(Math.atan2(this.velView.y, this.velView.x) - Math.PI * 0.5);
            sy = sx * Math.max(1, Math.min(6.8, this.stretch[i] * (0.9 + v2 * 0.28)));
          } else {
            dummy.rotateZ(this.rot[i]);
            sy = sx * this.stretch[i];
          }
        } else {
          dummy.rotateZ(this.rot[i]);
          sy = sx * this.stretch[i];
        }
      } else {
        dummy.rotation.set(0, 0, this.rot[i]);
        sy = sx * this.stretch[i];
      }

      const shrink = isShell ? 1 : 1 - t * t * 0.42;
      dummy.scale.set(sx * shrink, sy * shrink, 1);
      dummy.updateMatrix();
      this.mesh.setMatrixAt(out, dummy.matrix);

      const metaHdr = isSettled ? this.hdr[i] * 0.72 : this.hdr[i];
      this.attrMeta.setXYZW(out, k, t, metaHdr, 0);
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
      uploadPrefix(this.attrInk, out);
      uploadPrefix(this.attrMid, out);
      uploadPrefix(this.attrCore, out);
    }
  }

  warm(): () => void {
    const prevCount = this.mesh.count;
    if (prevCount === 0) {
      this.dummy.position.set(0, -40, 0);
      this.dummy.scale.set(0.001, 0.001, 0.001);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(0, this.dummy.matrix);
      this.attrMeta.setXYZW(0, 0, 0.5, 1, 0);
      this.attrInk.setXYZ(0, 0, 0, 0);
      this.attrMid.setXYZ(0, 1, 1, 1);
      this.attrCore.setXYZ(0, 1, 1, 1);
      this.mesh.count = 1;
      this.mesh.instanceMatrix.needsUpdate = true;
      this.attrMeta.needsUpdate = true;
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
