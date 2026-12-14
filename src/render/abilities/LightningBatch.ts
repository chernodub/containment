import { submitInstances, uploadPrefix } from '../InstanceUploads';
import * as T from 'three';

export type EnergyRibbon = {
  start: T.Vector3;
  end: T.Vector3;
  color?: T.ColorRepresentation;
  width?: number;
  opacity?: number;
  lightning?: boolean;
  seed?: number;
  clipToHud?: boolean;
};
const UP = new T.Vector3(0, 1, 0);

/** Fixed ability-only pool for cores, halos and branching strikes. */
export class AbilityLightningBatch {
  low = false;
  readonly hudViewport = new T.Vector4(-1,-1,1,1);
  private readonly branch = new T.Vector3();
  readonly mesh: T.InstancedMesh;
  private readonly midpoint = new T.Vector3();
  private readonly orientation = new T.Quaternion();
  private readonly scale = new T.Vector3(1, 1, 1);
  private readonly matrix = new T.Matrix4();
  private readonly start = new T.Vector3();
  private readonly endpoint = new T.Vector3();
  private readonly direction = new T.Vector3();
  private readonly side = new T.Vector3();
  private readonly color = new T.Color();
  private readonly palette = new Map<number, T.Color>();
  private readonly alpha: T.InstancedBufferAttribute;

  constructor(scene: T.Object3D, readonly capacity = 256) {
    const geometry = new T.CylinderGeometry(1, 1, 1, 5, 1, true);
    this.alpha = new T.InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(T.DynamicDrawUsage);
    geometry.setAttribute('ribbonAlpha', this.alpha);
    const material = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      uniforms: {hudViewport: {value: this.hudViewport}},
      vertexShader: `attribute float ribbonAlpha;varying float alpha;varying vec3 color;varying vec2 local;varying vec4 hudClip;
void main(){alpha=ribbonAlpha;color=instanceColor;local=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.0);hudClip=gl_Position;}`,
      fragmentShader: `uniform vec4 hudViewport;varying float alpha;varying vec3 color;varying vec2 local;varying vec4 hudClip;
void main(){
 if(alpha<0.){
   vec2 ndc=hudClip.xy/hudClip.w;
   if(any(lessThan(ndc,hudViewport.xy))||any(greaterThan(ndc,hudViewport.zw)))discard;
 }
 float cap=.74+.26*sin(local.y*3.14159);gl_FragColor=vec4(color,abs(alpha)*cap);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
    this.mesh = new T.InstancedMesh(geometry, material, capacity);
    this.mesh.name = 'energy-ribbons';
    this.mesh.setColorAt(0, new T.Color());
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  /** Call begin, append all ribbons, then end. No transient segment arrays or vectors. */
  begin(): void { this.mesh.count = 0; }
  append(ribbon: EnergyRibbon, time = 0, reducedMotion = false): void {
    if (this.mesh.count >= this.capacity) return;
    this.direction.subVectors(ribbon.end, ribbon.start);
    const distance = this.direction.length();
    if (distance < .001) return;
    // Centimetre suit crackles need two bends, not a room-length bolt's ten.
    const segments = ribbon.lightning ? Math.max(2, Math.min(this.low ? 6 : 10, Math.ceil(distance * 2.2))) : 1;
    this.side.set(-this.direction.z, 0, this.direction.x).normalize();
    const seed = ribbon.seed ?? 1;
    // A stable leader carries a faster ripple. Reduced motion keeps the
    // exact channel pinned to moving endpoints, including vertical arcs.
    const phase = reducedMotion ? 0 : time * 29;
    if (this.side.lengthSq() === 0) this.side.set(1, 0, 0);
    const amplitude = Math.min(.43, distance * .145) * (reducedMotion ? .6 : 1);
    this.start.copy(ribbon.start);
    // A negative packed alpha marks the two low, persistent Ram skid ribbons.
    const opacity=(ribbon.opacity??1)*(ribbon.clipToHud?-1:1);
    for (let i = 1; i <= segments; i++) {
      if (this.mesh.count >= this.capacity) break;
      const t = i === segments ? 1 : (i + Math.sin(i * 73.1 + seed) * .24) / segments;
      this.endpoint.copy(ribbon.start).addScaledVector(this.direction, t);
      if (ribbon.lightning && i < segments) {
        const noise = Math.sin(i * i * 2.71 + seed * 17.7) + .43 * Math.sin(i * 8.3 + phase + seed);
        const spread = 4 * t * (1 - t) * amplitude;
        this.endpoint.addScaledVector(this.side, noise * spread);
        this.endpoint.y += spread * (.24 + .21 * Math.cos(seed + i * 5.3 - phase * .64));
      }
      const width = ribbon.lightning ? Math.max(.008, Math.min(.06, ribbon.width ?? .035)) * (1 - t * .45) : ribbon.width ?? .045;
      this.align(this.start, this.endpoint);
      this.segment(width * 3, ribbon.color ?? 0xb79cff, opacity * (ribbon.lightning ? .24 : .14), 1.2);
      this.segment(width, ribbon.lightning ? 0xafe4ff : ribbon.color ?? 0xb79cff, opacity, ribbon.lightning ? 3.6 : 3);
      if (ribbon.lightning && distance > 1 && !this.low && i % 3 === 0 && i < segments) {
        this.branch.copy(this.endpoint).addScaledVector(this.direction, .68 / segments)
          .addScaledVector(this.side, Math.sin(seed + i * 7.1) * amplitude * 1.25);
        this.branch.y += .12 + Math.sin(i + phase) * .12;
        this.align(this.endpoint, this.branch);
        this.segment(width * .45, 0xd9cbff, (ribbon.opacity ?? 1) * .65, 2);
      }
      this.start.copy(this.endpoint);
    }
  }
  // The halo and core share an axis, length and midpoint.
  private align(a: T.Vector3, b: T.Vector3): void {
    this.midpoint.subVectors(b, a);
    this.scale.y = this.midpoint.length();
    this.orientation.setFromUnitVectors(UP, this.midpoint.divideScalar(this.scale.y || 1));
    this.midpoint.copy(a).add(b).multiplyScalar(.5);
    this.matrix.compose(this.midpoint, this.orientation, this.scale);
  }
  private segment(width: number, color: T.ColorRepresentation, opacity: number, hdr: number): void {
    if (this.mesh.count >= this.capacity) return;
    // Scale only the radial columns. The halo and core use the exact same
    // rotation, axial scale and translation, with no second quaternion expansion.
    const index = this.mesh.count, offset = 16 * index;
    const target = this.mesh.instanceMatrix.array, m = this.matrix.elements;
    target[offset] = m[0] * width;
    target[offset+1] = m[1] * width;
    target[offset+2] = m[2] * width;
    target[offset+4] = m[4];
    target[offset+5] = m[5];
    target[offset+6] = m[6];
    target[offset+8] = m[8] * width;
    target[offset+9] = m[9] * width;
    target[offset+10] = m[10] * width;
    target[offset+12] = m[12];
    target[offset+13] = m[13];
    target[offset+14] = m[14];
    // InstancedMesh initializes the untouched homogeneous row to [0,0,0,1].
    let linear: T.Color;
    if (typeof color === 'number') {
      const cached = this.palette.get(color);
      if (cached) linear = cached;
      else {
        linear = this.color.set(color);
        if (this.palette.size < 64) this.palette.set(color, linear.clone());
      }
    } else linear = this.color.set(color);
    this.mesh.instanceColor!.setXYZ(index, linear.r * hdr, linear.g * hdr, linear.b * hdr);
    this.alpha.setX(this.mesh.count++, opacity);
  }
  end(): void {
    const count = this.mesh.count;
    submitInstances(this.mesh, count);
    uploadPrefix(this.alpha, count);
  }
  clear(): void { this.mesh.count = 0; }
  dispose(): void { this.clear(); this.mesh.geometry.dispose(); (this.mesh.material as T.Material).dispose(); this.mesh.removeFromParent(); }
}
