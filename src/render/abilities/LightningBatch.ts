import { filamentShader } from '../vfx/ElectricChannel';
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

/** Fixed ability-only pool for cores, halos and branching strikes. */
export class AbilityLightningBatch {
  low = false;
  readonly hudViewport = new T.Vector4(-1,-1,1,1);
  private readonly branch = new T.Vector3();
  readonly mesh: T.InstancedMesh;
  private readonly start = new T.Vector3();
  private readonly endpoint = new T.Vector3();
  private readonly direction = new T.Vector3();
  private readonly side = new T.Vector3();
  private readonly color = new T.Color();
  private readonly palette = new Map<number, T.Color>();
  private readonly alpha: T.InstancedBufferAttribute;

  constructor(scene: T.Object3D, readonly capacity = 256) {
    const geometry = new T.PlaneGeometry(2, 2);
    this.alpha = new T.InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(T.DynamicDrawUsage);
    geometry.setAttribute('ribbonAlpha', this.alpha);
    const material = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      uniforms: {hudViewport: {value: this.hudViewport}},
      vertexShader: `
attribute float ribbonAlpha;
varying float alpha;
varying vec3 color, local;
varying vec4 hudClip;
varying float electric, bend;
void main(){
 alpha=ribbonAlpha;
 color=instanceColor;
 // One camera-facing strip per segment. Keep depth along the actual
 // axis and extend the ends in screen space to close sharp bends.
 vec4 center=modelViewMatrix*instanceMatrix[3];
 vec3 axis=mat3(modelViewMatrix)*instanceMatrix[1].xyz;
 float span=length(axis.xy);
 vec2 along=span>.00001?axis.xy/span:vec2(0.,1.);
 float width=instanceMatrix[0].x;
 electric=instanceMatrix[0].y;
 bend=instanceMatrix[0].z;
 vec2 extent=vec2(4.,span/max(.00001,width)+4.);
 local=vec3(position.xy*extent,extent.y-4.);
 center.xy+=width*(local.x*vec2(along.y,-along.x)+local.y*along);
 center.z+=position.y*axis.z;
 gl_Position=projectionMatrix*center;
 hudClip=gl_Position;
}`,
      fragmentShader: `
uniform vec4 hudViewport;
varying float alpha;
varying vec3 color, local;
varying vec4 hudClip;
varying float electric, bend;
${filamentShader}
void main(){
 if(alpha<0.){
   vec2 ndc=hudClip.xy/hudClip.w;
   if(any(lessThan(ndc,hudViewport.xy))||any(greaterThan(ndc,hudViewport.zw)))discard;
 }
 float cap=max(0.,abs(local.y)-local.z);
 // Secondary kinks meet at the joint. Keep the corona centred on
 // the broad path and leave short contact sparks nearly straight.
 float arc=bend*max(0.,1.-abs(local.y)/max(.001,local.z))*min(1.,local.z*.18);
 float offset=local.x-arc;
 float radius=length(vec2(offset,cap));
 float core=filamentCoverage(offset,.74)*(1.-smoothstep(.0,1.05,cap));
 float sheath=max(0.,1.-radius*.51);
 float glow=max(0.,1.-length(vec2(local.x,cap))*.25);
 vec3 hot=mix(color*3.,vec3(2.4,3.8,5.),electric);
 vec3 light=hot*core+color*(.68*sheath*sheath+(.32+.36*electric)*glow*glow);
 gl_FragColor=vec4(light,abs(alpha));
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
      this.segment(this.start, this.endpoint, width, ribbon.color ?? 0xb79cff, opacity, !!ribbon.lightning, ribbon.lightning ? Math.sin(seed + i * 4.1) * 1.65 : 0);
      if (ribbon.lightning && distance > 1 && !this.low && i % 3 === 0 && i < segments) {
        this.branch.copy(this.endpoint).addScaledVector(this.direction, .68 / segments)
          .addScaledVector(this.side, Math.sin(seed + i * 7.1) * amplitude * 1.25);
        this.branch.y += .12 + Math.sin(i + phase) * .12;
        this.segment(this.endpoint, this.branch, width * .54, 0xb79cff, opacity * .65, true);
      }
      this.start.copy(this.endpoint);
    }
  }
  private segment(a: T.Vector3, b: T.Vector3, width: number, color: T.ColorRepresentation, opacity: number, electric: boolean, bend = 0): void {
    if (this.mesh.count >= this.capacity || width <= 0) return;
    // Pack width/type, half-axis and midpoint into the existing instance
    // columns. The homogeneous row retains Three's identity defaults.
    const index = this.mesh.count, offset = 16 * index;
    const target = this.mesh.instanceMatrix.array;
    target[offset] = width;
    target[offset+1] = electric ? 1 : 0;
    target[offset+2] = bend;
    target[offset+4] = (b.x-a.x)*.5;
    target[offset+5] = (b.y-a.y)*.5;
    target[offset+6] = (b.z-a.z)*.5;
    target[offset+12] = (a.x+b.x)*.5;
    target[offset+13] = (a.y+b.y)*.5;
    target[offset+14] = (a.z+b.z)*.5;
    let linear: T.Color;
    if (typeof color === 'number') {
      const cached = this.palette.get(color);
      if (cached) linear = cached;
      else {
        linear = this.color.set(color);
        if (this.palette.size < 64) this.palette.set(color, linear.clone());
      }
    } else linear = this.color.set(color);
    this.mesh.setColorAt(index, linear);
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
