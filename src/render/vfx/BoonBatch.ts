import { fuelSpillShader } from './FuelSpill';
import { filamentShader } from './ElectricChannel';
import { gravityWellShader } from './GravityWellShader';
import { fractureTexture } from './BoonFracture';
import * as T from 'three';
import { bindPriorityMask } from '../abilities/PriorityMask';

export const enum Cut {
  Discharge = -1,
  Glow,
  Strand,
  Splinter,
  Tongue,
  Pearl,
  Shock,
  Rime,
  Cinder,
  Coil,
  Plate,
  Lens,
  Vortex,
  Glacier,
  Fault,
  Infall,
}
const capacity = 768;
const stride = 16;

// One world pass. Instance axes describe either the deck, camera-facing artwork
// or a segment between two world contacts. Widths are half-extents in metres.
const vertexShader = `
attribute vec4 centerCut, axisFade, crossPhase, hueMode;
varying vec2 p;
varying vec4 ink;
varying vec2 shape;
varying float halfSpan;
void main(){
 p=position.xy;
 halfSpan=0.;
 ink=vec4(hueMode.rgb,axisFade.w);
 shape=vec2(centerCut.w,crossPhase.w);
 vec4 v=modelViewMatrix*vec4(centerCut.xyz,1.);
 if(hueMode.w<.5){
   v.xyz+=mat3(modelViewMatrix)*(p.x*axisFade.xyz+p.y*crossPhase.xyz);
 }else if(hueMode.w<1.5){
   v.xy+=p.x*axisFade.xy+p.y*crossPhase.xy;
 }else{
   vec3 tangent=mat3(modelViewMatrix)*axisFade.xyz;
   vec2 normal=vec2(-tangent.y,tangent.x)/max(.001,length(tangent.xy));
   v.xyz+=p.x*tangent;
   v.xy+=normal*crossPhase.x*p.y;
   if(centerCut.w<-.5){
     // Round the joins in the same quad, including on Low without glow cards.
     halfSpan=length(tangent.xy)/max(.0001,crossPhase.x);
     v.xy+=vec2(normal.y,-normal.x)*crossPhase.x*p.x;
     p.x*=halfSpan+1.;
   }
 }
 gl_Position=projectionMatrix*v;
}`;

const fragmentShader = `
varying vec2 p;
varying vec4 ink;
varying vec2 shape;
varying float halfSpan;
uniform float flashScale;
uniform sampler2D fractures;
float edge(float x,float at,float softness){
 return 1.-smoothstep(at-softness,at+softness,x);
}
${gravityWellShader}
${fuelSpillShader}
${filamentShader}
void main(){
 float kind=shape.x, phase=shape.y;
 float a=ink.a, d=length(p);
 vec3 c=ink.rgb;
 // The soft light and hard body share a draw, with separate extinction.
 float cover=.18;
 if(kind<-.5){
   // A secondary kink along each span returns to the centre at both
   // joints. The white channel, blue sheath and violet air share the quad.
   float tip=max(0.,abs(p.x)-halfSpan);
   float kink=max(0.,1.-abs(p.x)/max(.001,halfSpan));
   float offset=p.y-phase*kink;
   float y=length(vec2(offset,tip));
   float core=filamentCoverage(offset,.108)*edge(tip,.105,.095);
   float sheath=max(0.,1.-y*2.7);
   float glow=max(0.,1.-y);
   c=vec3(2.9,3.8,4.)*core+vec3(.17,.61,2.1)*sheath+c*1.65;
   a*=max(glow*glow,core)*edge(abs(p.y),.93,.07);
 }else if(kind<.5){
   float glow=max(0.,1.-d);
   a*=glow*glow*glow*flashScale;
 }else if(kind<1.5){
   float y=abs(p.y)/mix(1.,.51+.46*p.x,phase);
   float aa=clamp(fwidth(p.y)*.5,.07,.63);
   float core=edge(y,.16,aa)*min(1.,.23/aa);
   float body=max(0.,1.-y);
   a*=max(core,body*body*.58)*mix(1.,smoothstep(-1.,.68,p.x)*edge(p.x,.92,.08),phase);
   c=mix(c*1.35,c*1.55+vec3(.85),core);
 }else if(kind<2.5){
   // An asymmetric cut, a dark back facet, reflected light and a bevel.
   float u=p.x+.13*p.y, w=min((1.-p.y)*.71,(p.y+1.)*1.84);
   float rim=w-abs(u);
   a*=smoothstep(-.07,.08,rim);
   float face=smoothstep(.16*p.y-.035,.16*p.y+.035,u);
   float cap=step(.35+p.y*.47,abs(u));
   c=c*mix(.36,1.35,face)+cap*c*.4;
   c+=vec3(.68,.92,1.)*max(edge(abs(u-.16*p.y),.035,.04),edge(rim,.08,.07))*.82;
   cover=.94;
 }else if(kind<3.5){
   float h=.5+.5*p.y;
   float x=p.x+.24*sin(h*6.-phase)*h+.12*sin(phase*1.3+h*12.);
   float body=abs(x)+h*.83+.085*sin(phase+h*14.+x*6.);
   float heat=edge(body,.59,.09)*edge(h,.6,.25);
   float lick=edge(abs(x+.12*sin(phase+h*8.)),.14,.085)*edge(h,.59,.18);
   a*=edge(body,.88,.09)*smoothstep(0.,.16,h)*edge(h,.87,.13);
   c=mix(c*vec3(.84,.33,.15),c*1.9+vec3(.37,.13,.0),heat)+vec3(1.,1.24,.52)*lick;
   cover=.86;
 }else if(kind<4.5){
   float spec=edge(length(p+vec2(.24,-.29)),.16,.09);
   float shell=edge(abs(d-.7),.08,.06);
   float meniscus=edge(abs(d-.59),.03,.05)*smoothstep(.06,.53,-p.y);
   a*=edge(d,.83,.09);
   c=c*(.48+shell*.83+max(0.,.3-p.y))+spec*vec3(1.7)+meniscus*c*.69;
   cover=.74;
 }else if(kind<5.5){
   float angle=atan(p.y,p.x);
   float wind=sin(angle*7.+phase)+.52*sin(angle*13.-phase);
   float shred=sin(angle*27.+phase)*sin(angle*19.+phase);
   float line=d-.88-.019*wind-.008*shred;
   float lip=edge(abs(line),.009,.011);
   float skirt=edge(abs(line+.044),.036,.06);
   float echo=edge(abs(line+.065+.039*wind),.006,.009);
   a*=(lip*.84+skirt*.28+echo*.42)*smoothstep(-1.25,.78,wind+shred)*edge(d,.98,.02);
   c*=.81+lip;
 }else if(kind<7.5){
   if(d>1.)discard;
   vec2 uv=p*.61+vec2(.13,.21)*phase;
   vec4 plate=texture2D(fractures,uv);
   vec4 grain=texture2D(fractures,mat2(2.4,-1.7,1.7,2.4)*uv);
   float vein=edge(plate.r,.061,.041);
   float splinter=edge(grain.r,.082,.062);
   float rim=step(0.,phase)*edge(abs(d-.968),.006,.009)*smoothstep(.15,.55,plate.g);
   float body=edge(d+.12*(grain.g-.5)+.2*(plate.g-.5),.76,.18);
   if(kind<6.5){
     float frost=plate.g*.24+plate.b*.08+grain.a*.076;
     float joints=vein*(.15+.62*grain.g)+splinter*plate.b*.26;
     a*=max(body*(frost+joints),rim*.81);
     c=mix(vec3(.026,.18,.31),c*1.27,clamp(frost*1.56+joints+rim,0.,1.));
     c+=vec3(.32,.44,.49)*vein;
   }else{
     float heat=smoothstep(.22,.91,.32*plate.g+.24*grain.g+.23*plate.b+.48*vein+.3*splinter);
     // Negative phases belong to the short jets, which keep their narrow wake.
     if(phase>=0.){
       #ifdef HAS_ABILITY_PRIORITY_MASK
       // Keep a subdued cinder bed beneath hostile warnings.
       prioritySample*=.64;
       #endif
       float edgeDist=fuelSpill(vec2(p.x,-p.y),phase)+.42*(plate.g-.5)+.19*(grain.g-.5);
       body=edge(edgeDist,0.,.07)*edge(d,.94,.06);
       heat=max(heat,edge(abs(edgeDist+.055),.046,.043)*grain.b);
     }
     a*=body*(.51+.45*heat);
     c=mix(vec3(.053,.014,.006),c*1.84,heat)+vec3(.69,.49,.11)*vein*heat;
   }
   cover=.76;
 }else if(kind<8.5){
   float angle=atan(p.y,p.x);
   float gate=smoothstep(-.44,-.15,cos(angle*4.+phase));
   float rim=edge(abs(d-.95),.016,.015)*gate;
   float inner=edge(abs(d-.78),.012,.013)*smoothstep(.88,.96,cos(angle*16.+phase*4.));
   a*=max(inner*.76,rim);
 }else if(kind<9.5){
   float bevel=max(abs(p.x)+abs(p.y)*.45,abs(p.y));
   float rim=edge(abs(bevel-.82),.076,.05);
   a*=edge(bevel,.89,.06)*(.3+.7*rim);
   c*=.53+rim;
   cover=.65;
 }else{
   if(d>1.)discard;
   float angle=atan(p.y,p.x);
   float rim=edge(d,.91,.09);
   if(kind<10.5){
     vec4 lens=gravityLens(p,phase);
     c=lens.rgb;
     a*=rim;
     cover=min(1.,lens.a);
   }else if(kind<11.5){
     // Hot hooked leading edges and broken, cooling tails. Leave the eye clear.
     float swirl=angle*3.-d*8.+phase;
     float v=.5+.5*sin(swirl+.27*sin(7.*angle+phase));
     float grit=texture2D(fractures,p*.39+vec2(.21*sin(phase),.23*cos(phase))).g;
     float tongue=smoothstep(.77,1.02,v+grit*.11);
     float wick=edge(abs(v-.92),.016,.031)*(.48+grit);
     float tail=.35+.65*pow(.5+.5*cos(angle*2.+d*12.+phase*.6),2.);
     a*=rim*smoothstep(.09,.4,d)*(.035+(wick+tongue*.56)*tail);
     c=mix(c*vec3(1.,.31,.1),vec3(1.8,.93,.21),wick);
     cover=.46;
   }else if(kind<12.5){
     float hex=cos(mod(angle+.523599,1.047198)-.523599)*d;
     float lip=edge(abs(hex-.81),.009,.013);
     float arms=abs(sin(angle*3.))*d;
     float stem=edge(arms,.019,.016);
     float vein=edge(abs(arms-.52*fract(6.*d)),.014,.016)*edge(arms,.22,.05);
     float ice=texture2D(fractures,p*.84).r;
     a*=max(lip,(stem+.65*vein+edge(ice,.036,.03)*.39)*edge(hex,.8,.02)*smoothstep(.15,.55,d));
     c+=vec3(.53,.71,.83)*(lip+stem);
   }else if(kind<13.5){
     float cell=fract(angle*1.90986+.5);
     float serration=abs(cell-.5);
     float wedge=edge(abs(d-.78+serration*.54),.038,.023);
     a*=rim*(wedge*step(.23,cell)*step(cell,.77)+.6*edge(abs(d-.84),.014,.01));
     c+=vec3(.7,.47,.29)*wedge;
   }else{
     vec4 wake=gravityWake(d,angle,phase);
     c=wake.rgb;
     cover=wake.a;
     a*=rim;
   }
 }
 if(a<.004)discard;
 gl_FragColor=vec4(c*(.58+.42*flashScale),min(a,1.));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 gl_FragColor.rgb*=gl_FragColor.a;
 gl_FragColor.a*=cover;
}`;

export class BoonBatch {
  private readonly fractures = fractureTexture();
  private readonly geometry = new T.InstancedBufferGeometry();
  private readonly data = new T.InstancedInterleavedBuffer(new Float32Array(stride * capacity), stride).setUsage(
    T.DynamicDrawUsage,
  );
  readonly material = new T.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: { flashScale: { value: 1 }, fractures: { value: this.fractures } },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
  });
  private readonly mesh = new T.Mesh(this.geometry, this.material);
  private count = 0;
  private limit = capacity;
  constructor(scene: T.Scene, empty: T.Texture) {
    const g = this.geometry;
    g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    ['centerCut', 'axisFade', 'crossPhase', 'hueMode'].forEach((name, i) =>
      g.setAttribute(name, new T.InterleavedBufferAttribute(this.data, 4, i * 4)),
    );
    g.instanceCount = 0;
    bindPriorityMask(this.material, empty);
    this.mesh.name = 'boon-artwork';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 12;
    scene.add(this.mesh);
  }
  begin(low: boolean, flash: number) {
    this.count = 0;
    this.limit = low ? 320 : capacity;
    this.material.uniforms.flashScale.value = flash;
  }
  get empty() { return this.count === 0; }
  get full() {
    return this.count >= this.limit;
  }
  get remaining() {
    return this.limit - this.count;
  }
  private put(
    cut: Cut,
    x: number,
    y: number,
    z: number,
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    color: T.Color,
    alpha: number,
    phase: number,
    mode: number,
  ) {
    if (this.full || alpha < 0.004) return;
    const a = this.data.array,
      i = this.count++ * stride;
    a[i] = x;
    a[i + 1] = y;
    a[i + 2] = z;
    a[i + 3] = cut;
    a[i + 4] = ax;
    a[i + 5] = ay;
    a[i + 6] = az;
    a[i + 7] = alpha;
    a[i + 8] = bx;
    a[i + 9] = by;
    a[i + 10] = bz;
    a[i + 11] = phase;
    a[i + 12] = color.r;
    a[i + 13] = color.g;
    a[i + 14] = color.b;
    a[i + 15] = mode;
  }
  card(
    cut: Cut,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    color: T.Color,
    alpha: number,
    angle = 0,
    phase = 0,
  ) {
    const c = Math.cos(angle),
      s = Math.sin(angle);
    this.put(cut, x, y, z, c * w, s * w, 0, -s * h, c * h, 0, color, alpha, phase, 1);
  }
  deck(cut: Cut, x: number, z: number, r: number, color: T.Color, alpha: number, phase = 0) {
    this.put(cut, x, 0.045, z, r, 0, 0, 0, 0, -r, color, alpha, phase, 0);
  }
  line(
    x: number,
    y: number,
    z: number,
    u: number,
    v: number,
    w: number,
    width: number,
    color: T.Color,
    alpha: number,
    phase = 0,
    cut: Cut.Strand | Cut.Discharge = Cut.Strand,
  ) {
    this.put(
      cut,
      (x + u) * 0.5,
      (y + v) * 0.5,
      (z + w) * 0.5,
      (u - x) * 0.5,
      (v - y) * 0.5,
      (w - z) * 0.5,
      width,
      0,
      0,
      color,
      alpha,
      phase,
      2,
    );
  }
  end() {
    this.geometry.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
    if (!this.count) return;
    this.data.clearUpdateRanges();
    this.data.addUpdateRange(0, this.count * stride);
    this.data.needsUpdate = true;
  }
  clear() {
    this.count = this.geometry.instanceCount = 0;
  }
  dispose() {
    this.mesh.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
    this.fractures.dispose();
  }
}
