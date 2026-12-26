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

  float turn = vMeta.w;
  float px = clamp(.57*length(fwidth(p)),.012,.42);
  float sd, core = 0., ink = .055, brightness = 1.;
  float halo = 0.;
  float h = p.y * .5 + .5;
  float s = .5+.5*sin(turn);

  if(kind < .5){
    // Fast metal spatter. +Y follows projected velocity. Keep heat in the
    // head and pull a fine filament out behind the cooling spark.
    float w = (.033+.43*h*h) * (1.-smoothstep(.76,1.,h));
    sd = max(abs(p.x)-w,abs(p.y)-.966);
    core = smoothstep(.18,.84,h)*(1.-smoothstep(.10,.30,abs(p.x)));
    brightness = .51+.62*h;
    ink = .02;
  }else if(kind < 1.5){
    // A hot coal curls in the updraft. Its orange rind outlasts its core.
    float shear = .22*h*sin(6.*h+turn-3.*t);
    vec2 q = vec2(p.x-shear,p.y);
    float taper = .81 - .59*h;
    sd = length(vec2(q.x/taper,q.y-.014))-.80;
    core = (1.-smoothstep(.06,.46,length(q+vec2(.045,.15))))*(1.-t);
    brightness = 1.21-.53*t;
    halo = .26*(1.-smoothstep(.36,1.,length(p)))*(1.-t);
  }else if(kind < 2.5){
    // Canted cleavage faces and a bevel crossing the tumbling shard.
    vec2 q = vec2(p.x-p.y*(.18*s-.08),p.y);
    float facet = q.x+q.y*.37;
    sd = max(abs(q.x)+abs(q.y-.16)*.51-.53,max(-.78-q.y,.26*q.x+q.y-.83));
    sd = max(sd, -.76*q.x-.47*q.y-.56);
    float blade = 1.-smoothstep(.015,.095+px,abs(facet+.11));
    core = max(blade,.53*smoothstep(-.012,.012,-facet))*(.45+.55*s);
    brightness = .63+.38*smoothstep(-.15,.09,q.y);
    ink = .072;
  }else if(kind < 3.5){
    float point = clamp(1.-abs(p.y),0.,1.);
    float w = (.18+.46*h)*sqrt(point);
    sd = max(abs(p.x)-w,abs(p.y)-.965);
    core = (1.-smoothstep(.01,.17+px,abs(p.x-.11*w)))*(.4+.60*h);
    brightness = .57+.5*h;
    ink = .012;
  }else if(kind < 4.5){
    // Diffraction glint with two unequal, curved pairs of points.
    vec2 q = abs(p);
    float len = .75+.13*s;
    float along = max(q.x/len,q.y);
    float tip = max(0.,1.-along);
    sd = max(min(q.x,q.y)-.20*tip*tip*tip,along-.97);
    float d = length(p);
    core = 1.-smoothstep(.055,.43,d);
    halo = .36*exp(-8.*d*d);
    ink = 0.;
  }else if(kind < 5.5){
    // A charred, torn flake seen edge-on as it turns.
    vec2 q = vec2(p.x/(.45+.49*abs(cos(turn))),p.y);
    sd = max(abs(q.x+.34*q.y)-.43,max(abs(q.y)-.69,q.x*.58-q.y-.54));
    brightness = .41+.28*s;
    ink = .08;
  }else if(kind < 6.5){
    // Crimp, extractor groove and travelling highlight on the brass.
    float rim = 1.-smoothstep(.028,.071,abs(p.y+.69));
    float groove = 1.-smoothstep(.021,.065,abs(p.y+.57));
    sd = max(abs(p.x)-.37-.049*rim+.027*groove,abs(p.y)-.81);
    sd = max(sd,abs(p.y)+abs(p.x)*.36-.93);
    float beam = abs(p.x-.172*sin(turn));
    core = max((1.-smoothstep(.0,.121+px,beam))*.65,.75*rim);
    brightness = (.93-.51*abs(p.x))*(1.-.75*groove);
    ink = .086;
  }else{
    // Round leading bead, short translucent tail and a wet membrane.
    float bulb = length(vec2(p.x*1.14,p.y-.32))-.54;
    float drop = max(abs(p.x)-.65*h,abs(p.y+.33)-.58);
    sd = min(bulb,drop);
    float wet = 1.-smoothstep(.026,.16+px,length(p-vec2(-.18,.5)));
    core = max(wet,.38*(1.-smoothstep(.01,.066,abs(sd+.073))));
    brightness = .46+.59*h;
    ink = .075;
  }

  bool casing = kind > 5.5 && kind < 6.5;
  float erode = smoothstep(casing ? .87 : .66,1.,t);
  sd += .34*erode;
  float aa = clamp(fwidth(sd)*.65,.018,.42);
  float outerAlpha = max(halo,1.-smoothstep(-aa,aa,sd-ink));
  if(outerAlpha < .02) discard;

  float fillMask = 1.-smoothstep(-aa,aa,sd);
  float fadeIn = smoothstep(.0,.12,t+.045);
  float fadeOut = 1.-smoothstep(casing ? .81 : .54,1.,t);
  float hdrEnv = fadeIn*(1.-smoothstep(.28,.80,t));
  vec3 rawFill = mix(vMid*brightness,vCore,core)*hdr;
  vec3 lit = mix(mix(vInk,vMid,min(1.,halo*4.)),rawFill,fillMask);
  vec3 col = min(lit,vec3(1.)) + max(lit-1.,vec3(0.))*hdrEnv*uFlashScale;
  col = min(col,vec3(uHdrCap));

  float alpha = outerAlpha * fadeIn * fadeOut;
  if(alpha < 0.025) discard;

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
        uHdrCap: { value: 2.1 },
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
    this.material.customProgramCacheKey = () => 'vfx-particle-facets-v5';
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
    this.material.uniforms.uHdrCap.value = low ? 1.15 : 2.1;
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
    this.life[i] = Math.max(0.065, spec.life);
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

  private copySlot(dst: number, src: number): void {
    if (dst === src) return;
    this.x[dst] = this.x[src]; this.y[dst] = this.y[src]; this.z[dst] = this.z[src];
    this.vx[dst] = this.vx[src]; this.vy[dst] = this.vy[src]; this.vz[dst] = this.vz[src];
    this.size[dst] = this.size[src]; this.age[dst] = this.age[src]; this.life[dst] = this.life[src];
    this.gravity[dst] = this.gravity[src]; this.drag[dst] = this.drag[src]; this.bounce[dst] = this.bounce[src];
    this.rot[dst] = this.rot[src]; this.spin[dst] = this.spin[src]; this.stretch[dst] = this.stretch[src];
    this.hdr[dst] = this.hdr[src]; this.kind[dst] = this.kind[src];
    this.settled[dst] = this.settled[src];
    const d3 = dst * 3, s3 = src * 3;
    this.inkRgb[d3] = this.inkRgb[s3]; this.inkRgb[d3 + 1] = this.inkRgb[s3 + 1]; this.inkRgb[d3 + 2] = this.inkRgb[s3 + 2];
    this.midRgb[d3] = this.midRgb[s3]; this.midRgb[d3 + 1] = this.midRgb[s3 + 1]; this.midRgb[d3 + 2] = this.midRgb[s3 + 2];
    this.coreRgb[d3] = this.coreRgb[s3]; this.coreRgb[d3 + 1] = this.coreRgb[s3 + 1]; this.coreRgb[d3 + 2] = this.coreRgb[s3 + 2];
  }

  update(dt: number, camera?: T.Camera): void {
    const camQuat = camera?.quaternion;
    if (camQuat) this.invCamQuat.copy(camQuat).invert();
    let out = 0;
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

      // Evaluate t BEFORE incrementing age so spawn frame enters smoothly at t = 0.
      const t = Math.max(0, Math.min(1, prevAge / this.life[i]));
      const k = this.kind[i];
      const isShell = k === ParticleKind.ShellCasing;
      const isSettled = isShell && this.settled[i] === 1;
      const alignVel = k === ParticleKind.Spark || k === ParticleKind.SpeedLine || k === ParticleKind.AcidDrop;
      const dummy = this.dummy;
      dummy.position.set(this.x[i], this.y[i], this.z[i]);
      const sx = this.size[i];
      let sy = sx;

      if (isSettled) {
        dummy.rotation.set(-Math.PI * 0.5, 0, this.rot[i]);
        sy = sx * this.stretch[i];
      } else if (camQuat) {
        dummy.quaternion.copy(camQuat);
        if (alignVel) {
          this.velView.set(this.vx[i], this.vy[i], this.vz[i]).applyQuaternion(this.invCamQuat);
          const v2 = Math.hypot(this.velView.x, this.velView.y);
          // B8: persist velocity angle smoothly instead of snapping 180 deg when crossing 0.12.
          const blend = Math.max(0, Math.min(1, (v2 - 0.12) / (0.65 - 0.12)));
          const smoothBlend = blend * blend * (3 - 2 * blend);
          if (v2 > 0.12) {
            this.rot[i] = Math.atan2(this.velView.y, this.velView.x) - Math.PI * 0.5;
          }
          dummy.rotateZ(this.rot[i]);
          const targetStretch = Math.max(1, Math.min(6.8, this.stretch[i] * (0.9 + v2 * 0.28)));
          sy = sx * (this.stretch[i] + (targetStretch - this.stretch[i]) * smoothBlend);
        } else {
          dummy.rotateZ(this.rot[i]);
          sy = sx * this.stretch[i];
        }
      } else {
        dummy.rotation.set(0, 0, this.rot[i]);
        sy = sx * this.stretch[i];
      }

      if (out < this.cap) {
        const shrink = isShell ? 1 : 1 - t * t * 0.42;
        dummy.scale.set(sx * shrink, sy * shrink, 1);
        dummy.updateMatrix();
        this.mesh.setMatrixAt(out, dummy.matrix);

        const metaHdr = isSettled ? this.hdr[i] * 0.72 : this.hdr[i];
        this.attrMeta.setXYZW(out, k, t, metaHdr, this.rot[i]);
        const i3 = i * 3;
        this.attrInk.setXYZ(out, this.inkRgb[i3], this.inkRgb[i3 + 1], this.inkRgb[i3 + 2]);
        this.attrMid.setXYZ(out, this.midRgb[i3], this.midRgb[i3 + 1], this.midRgb[i3 + 2]);
        this.attrCore.setXYZ(out, this.coreRgb[i3], this.coreRgb[i3 + 1], this.coreRgb[i3 + 2]);
        out++;
      }

      if (!isSettled) {
        const d = this.drag[i];
        const damp = d > 0 ? Math.exp(-d * dt) : 1;
        this.vy[i] -= this.gravity[i] * dt;
        this.vx[i] *= damp;
        this.vz[i] *= damp;
        this.x[i] += this.vx[i] * dt;
        this.y[i] += this.vy[i] * dt;
        this.z[i] += this.vz[i] * dt;
        if (!alignVel) this.rot[i] += this.spin[i] * dt;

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
          this.y[i] = 0.025;
          this.vx[i] = 0;
          this.vy[i] = 0;
          this.vz[i] = 0;
          this.spin[i] = 0;
        }
      }

      this.age[i] = prevAge + dt;
      this.copySlot(write++, i);
    }
    this.count = write;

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
