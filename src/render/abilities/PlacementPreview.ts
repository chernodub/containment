import * as T from 'three';
import { ABILITY_CATALOG } from '../../game/abilities/catalog';
import { ELEMENT_COLORS, UNIT } from './types';

export type PlacementAbility = 'glacier' | 'napalm-charge' | 'tesla-pylon' | 'bulwark';
export type PlacementPreviewPoint = { x: number; y: number; valid: boolean; radius?: number; width?: number; length?: number };
/** Simulation coordinates; optional points describe the native twin/triplet augment placements. */
export type PlacementPreviewState = {
  ability: PlacementAbility;
  x: number;
  y: number;
  angle: number;
  valid: boolean;
  /** Pointer presence alone stays idle; only a held placement key or denial emphasizes it. */
  intent?: 'idle' | 'aiming' | 'denied';
  reason?: string;
  points?: readonly PlacementPreviewPoint[];
  pointCount?: number;
  viseAngle?: number;
};

const vertex = `attribute vec4 preview;attribute vec3 tint;
varying vec2 local;varying vec2 symbol;varying vec4 data;varying vec3 color;
void main(){local=uv*2.-1.;data=preview;color=tint;
// A denial stays legible beside the cursor even on a narrow wall.
vec2 marker=preview.x<.5?vec2(.55,0.):vec2(.45,0.);
symbol=(modelViewMatrix*instanceMatrix*vec4(position.xy-marker,0.,0.)).xy/.9;
gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`;
const fragment = `varying vec2 local;varying vec2 symbol;varying vec4 data;varying vec3 color;
uniform float sheenTime;
float band(float x,float width){return 1.-smoothstep(width-.54,width+.54,abs(x));}
void main(){
 vec2 p=local;
 float time=sheenTime;
 if(data.x>1.5){
   // Deck Vise draws wind and fragments inward from the two eligible sides.
   // The live pair supplies the axis. Both slipstreams stop before the centre.
   float u=abs(p.x), signX=sign(p.x);
   float trail=0., grit=0.;
   for(int i=0;i<4;i++){
     float fi=float(i), seed=fi*7.7+signX*1.35;
     float t=fract(time*(.79+.056*fi)+seed*.27);
     float reach=1.-t*.87;
     float offset=(fi-1.6)*.27*u+.091*sin(seed+u*7.-time*2.7);
     float width=.072+.064*sin(fi+1.);
     float v=abs(p.y-offset);
     float cut=smoothstep(-.05,.08,u-reach)*(1.-smoothstep(.07,.41,u-reach));
     float pulse=sin(t*3.14159);
     trail=max(trail,pulse*cut*(1.-smoothstep(.002,width,v)));
     grit=max(grit,pulse*(1.-smoothstep(.15,1.,length(vec2((u-reach)*16.,v*18.)))));
   }
   float alpha=max(grit,trail*.86)*(1.-smoothstep(.84,1.,u));
   if(alpha<.005)discard;
   gl_FragColor=vec4(mix(color,vec3(1.,.94,.76),grit),alpha*.85);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
   return;
 }
 // Measure inward from the exact native edge. Wind, frost and heat can
 // fray the inner lip but never extend the promised reach by a pixel.
 bool wall=data.x>.5;
 float r=length(p);
 vec2 remaining=(1.-abs(p))/max(fwidth(p),vec2(.0001));
 float depth=wall?min(remaining.x,remaining.y):(1.-r)/max(fwidth(r),.0001);
 bool idle=data.w<.4&&data.y>.5;
 if(depth<0.||depth>16.&&!(wall&&idle)&&(data.y>.5||length(symbol)>.34))discard;
 // Spatial grain follows the placement. Smooth waves move through the
 // material without reseeding the surface as the pointer travels.
 float along=wall?p.x*2.37:dot(p,vec2(.67,1.2));
 float rake=dot(p,wall?vec2(71.,2.8):vec2(44.,-22.));
 float chisel=sin(rake+1.84*sin(4.7*along))+sin(rake*2.79)*.42;
 float wave=sin(9.8*along+1.7*p.y-time*2.)+.5*cos(rake*.51-time*1.58);
 float glint=smoothstep(.22,1.27,wave+.21*chisel);
 float grain=smoothstep(-1.14,1.03,chisel+.55*wave);
 float hot=mix(.24,1.,grain)*(.51+.49*glint);
 float edge=band(depth-1.04,.93);
 float soot=band(depth-1.75,1.72);
 float at=depth-1.;
 float lip=0.;
 if(wall){
   // Travelling frost splits into fine slivers. The heavier steel wall
   // puts down a low scrape with small amber filings at the ends.
   float tip=1.-smoothstep(.0,7.,remaining.x);
   float frost=band(at-(1.2+grain*6.)*(.46+.47*wave),.73);
   float scrape=band(at-1.75-1.13*chisel-.62*wave,1.);
   lip=data.z<1.5?frost*(.35+.65*grain):scrape*glint;
   hot=max(hot,tip*.94);
 }else{
   // A pylon has a small, cool corona. Napalm rolls in much broader folds.
   float lift=data.z<3.5?3.9+2.6*wave:1.55+1.3*chisel;
   lip=band(at-lift,1.+.69*grain)*(.29+.71*glint);
 }
 float wash=(1.-smoothstep(1.,7.+7.*hot,depth))*(.21+.53*glint)*grain;
 if(idle){
   // A passive mouse hover should never box in the fight. A few chips
   // mark the span, with a precise outline reserved for deliberate aim.
   float trace;
   if(wall){
     float u=p.x;
     float end=abs(u);
     float drift=.12*sin(12.*u-time*1.6)+.08*sin(u*33.+1.4);
     float breakage=smoothstep(.03,.91,.54*sin(13.*u+time*.88)+.34*chisel+.41*glint);
     float ends=smoothstep(.70,.963,end);
     float feather=1.-smoothstep(.083,.32+.44*grain,abs(p.y-drift));
     float tip=1.-smoothstep(.023,.246,abs(p.y-drift-(.43+.22*chisel)*u*ends));
     float shoulder=smoothstep(.33,.86,end);
     float face=(.34+.66*hot)*feather*(.15+.81*breakage)*shoulder;
     trace=max(face,ends*(.37*feather+tip*(.58+.42*hot)));
     trace=max(trace,lip*breakage*shoulder*.57);
   }else{
     // Uncommitted napalm sheds embers while the pylon leaks sparks.
     // Space the tips at varying depths so they don't describe a dashed rim.
     float breath=.5+.5*sin(p.x*8.6+p.y*5.4+1.6*wave-time*.75);
     float fleck=smoothstep(.47,.91,.46*breath+.49*grain+.21*glint);
     float sweep=depth-4.9-2.65*chisel-2.12*wave;
     float curl=band(sweep,data.z<3.5?1.+1.47*hot:.86);
     float spark=band(sweep-2.6+1.44*wave,.73)*glint;
     trace=max(max(curl,spark)*fleck,wash*(.09+.38*fleck));
   }
   if(trace<.025)discard;
   gl_FragColor=vec4(mix(color,vec3(1.,.94,.83),.54*hot),trace*data.w);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
   return;
 }
 float denied=0.;
 if(data.y<.5){
   vec2 q=abs(symbol);
   denied=(1.-smoothstep(.025,.064,abs(q.x-q.y)))*(1.-smoothstep(.138,.18,max(q.x,q.y)));
 }
 float pigment=max(edge*(.56+.44*hot),lip*.91);
 float alpha=max(denied,max(max(edge,soot*.6)*(.32+.68*hot),max(wash,lip*.62)))*data.w;
 if(alpha<.005)discard;
 vec3 ink=vec3(.003,.008,.014);
 vec3 light=mix(color,vec3(1.,.95,.82),.54*hot+.23*denied);
 gl_FragColor=vec4(mix(ink,light,max(denied,max(pigment,.61*wash))),alpha);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;

/** One pooled draw, prepared with the other ability materials; no textures or per-press GPU work. */
export class PlacementPreview {
  readonly mesh: T.InstancedMesh;
  private readonly data = new T.InstancedBufferAttribute(new Float32Array(16), 4).setUsage(T.DynamicDrawUsage);
  private readonly tint = new T.InstancedBufferAttribute(new Float32Array(12), 3).setUsage(T.DynamicDrawUsage);
  private readonly dummy = new T.Object3D();
  private readonly color = new T.Color();
  private readonly sheen = { value: 0 };
  private state: PlacementPreviewState | null = null;
  private disposed = false;

  constructor(root: T.Object3D) {
    const geometry = new T.PlaneGeometry(2, 2);
    geometry.setAttribute('preview', this.data);
    geometry.setAttribute('tint', this.tint);
    const material = new T.ShaderMaterial({
      name: 'ability-placement-preview', vertexShader: vertex, fragmentShader: fragment,
      uniforms: { sheenTime: this.sheen },
      transparent: true, depthTest: true, depthWrite: false, side: T.DoubleSide,
    });
    material.forceSinglePass = true;
    this.mesh = new T.InstancedMesh(geometry, material, 4);
    this.mesh.name = 'ability-placement-preview';
    this.mesh.renderOrder = -2;
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.mesh.count = 0;
    root.add(this.mesh);
  }

  /** Copy/update the caller's pooled state; invalid numeric input clears the preview. */
  set(value: PlacementPreviewState | null): void {
    if (this.disposed) return;
    this.state = value && Number.isFinite(value.x) && Number.isFinite(value.y) && Number.isFinite(value.angle) ? value : null;
    this.sync(true);
  }

  update(time: number, reducedMotion: boolean, visible = true): void {
    this.sheen.value = reducedMotion ? 0 : time;
    this.sync(visible);
  }

  private sync(visible: boolean): void {
    const state = this.state;
    this.mesh.count = 0;
    if (this.disposed || !state || !visible) return;
    const definition = ABILITY_CATALOG[state.ability], shape = definition?.shape;
    if (!shape || shape.kind !== 'circle' && shape.kind !== 'wall') return;
    const count = Math.min(3, Math.max(0, state.pointCount ?? state.points?.length ?? 1));
    for (let i = 0; i < count; i++) {
      const point = state.points?.[i] ?? state;
      if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) continue;
      const valid = point.valid;
      const wallHalfLength = shape.kind === 'wall' ? ((point as PlacementPreviewPoint).length ?? shape.length) / UNIT / 2 : 0;
      const radius = shape.kind === 'circle' ? (state.ability === 'tesla-pylon' ? ((point as PlacementPreviewPoint).radius && (point as PlacementPreviewPoint).radius! <= 18 ? (point as PlacementPreviewPoint).radius! : 18) : (point as PlacementPreviewPoint).radius ?? shape.radius) / UNIT : 0;
      this.dummy.position.set(point.x / UNIT, .042, point.y / UNIT);
      // Walls are centered at the target and perpendicular to the native facing.
      this.dummy.rotation.set(-Math.PI / 2, 0, -state.angle - Math.PI / 2);
      this.dummy.scale.set(shape.kind === 'wall' ? wallHalfLength : radius,
        shape.kind === 'wall' ? ((point as PlacementPreviewPoint).width ?? shape.thickness) / UNIT / 2 : radius, 1);
      this.dummy.updateMatrix();
      const slot = this.mesh.count++;
      this.mesh.setMatrixAt(slot, this.dummy.matrix);
      const material = state.ability === 'glacier' ? 1 : state.ability === 'bulwark' ? 2 : state.ability === 'napalm-charge' ? 3 : 4;
      this.data.setXYZW(slot, shape.kind === 'wall' ? 1 : 0, +valid, material,
        state.intent === 'denied' ? .74 : shape.kind === 'wall' || state.intent === 'aiming' ? .67 : .32);
      this.color.set(ELEMENT_COLORS[definition.element]);
      this.tint.setXYZ(slot, this.color.r, this.color.g, this.color.b);
    }
    if(state.valid&&Number.isFinite(state.viseAngle)){
      const slot=this.mesh.count++;
      this.dummy.position.set(state.x/UNIT,.048,state.y/UNIT);
      this.dummy.rotation.set(-Math.PI/2,0,-state.viseAngle!);
      this.dummy.scale.set(135/UNIT,45/UNIT,1);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(slot,this.dummy.matrix);
      this.data.setXYZW(slot,2,1,0,0);
      this.color.set('#ffb454');
      this.tint.setXYZ(slot,this.color.r,this.color.g,this.color.b);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.data.needsUpdate = this.tint.needsUpdate = true;
  }

  clear(): void { this.state = null; this.mesh.count = 0; }
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clear(); this.mesh.geometry.dispose(); (this.mesh.material as T.Material).dispose(); this.mesh.removeFromParent();
  }
}
