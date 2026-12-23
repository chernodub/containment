import * as T from 'three';
import {bindPriorityMask} from '../abilities/PriorityMask';
import {submitInstances, uploadPrefix} from '../InstanceUploads';
import {applyInteriorCutaway} from '../world/OriginalInteriorCutaways';

export const MARKS = 192, DROPS = 56;
export const enum Print { Splash, Skid, Boot, Wall, Stream, Beads }

// The +X axis follows the shot, drag or toe. On a wall +Y is the projected
// vertical, independent of the contact normal and the camera.
const vertexShader = /* glsl */ `
attribute vec4 trace;
varying vec4 vTrace;
varying vec2 vPoint;
void main(){
  vTrace=trace;
  vPoint=uv*2.-1.;
  #include <begin_vertex>
  #include <project_vertex>
}`;

const fragmentShader = /* glsl */ `
varying vec4 vTrace;
varying vec2 vPoint;
float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float ink(float edge,float d){
  float aa=clamp(fwidth(d)*.55,.015,.15);
  return 1.-smoothstep(edge-aa,edge+aa,d);
}
float flecks(vec2 p,float seed){
  vec2 grid=p*vec2(5.,4.)+seed;
  float n=hash(floor(grid));
  vec2 q=fract(grid)-.5+vec2(n-.5,fract(n*13.)-.5)*.4;
  return ink(.05+.22*n*n,length(q))*smoothstep(.45,.7,n)*(1.-smoothstep(.6,1.,length(p)));
}
void main(){
  #include <clipping_planes_fragment>
  vec2 p=vPoint;
  float kind=vTrace.x, seed=vTrace.y, age=vTrace.z;
  float wet=1.-smoothstep(.45,11.,age);
  float thick=0., stain=0., sheen=0.;
  float edge=1.-smoothstep(.89,1.,max(abs(p.x),abs(p.y)));
  if(kind>4.5){
    // A streak of diminishing beads. Preserve a legible silhouette even for
    // the smallest drops, which can span just a handful of display pixels.
    float y=p.y+.11*sin(seed+4.*p.x);
    float head=length(vec2((p.x-.24)*(2.18+.41*cos(seed)),y*1.72));
    float tail=length(vec2((p.x+.18)*(1.56+.37*sin(seed)),y*(4.4-2.*p.x)));
    float bead=length((p-vec2(.78,.32*sin(seed)))*vec2(1.7,1.));
    float d=min(head,tail);
    stain=max(ink(.91,d),ink(.21,bead));
    thick=.18+.5*(1.-smoothstep(.1,.94,d));
    sheen=ink(.13,length(vec2((p.x-.32)*1.75,y-.30)));
  }else if(kind>3.5){
    // Fast leading bead stretching into a filament and breaking at the tail.
    float w=.05+.40*(p.x+1.)+.25*smoothstep(.22,.74,p.x);
    float d=length(vec2(p.x,p.y/w));
    stain=ink(.96,d);
    thick=smoothstep(.05,.78,d);
    sheen=ink(.18,length(vec2(p.x-.57,p.y+.28)));
  }else if(kind>1.5 && kind<2.5){
    // Split heel, instep, toe cap and a chevron tread with broken lugs.
    float heel=length(vec2((p.x+.59)*3.,p.y*1.52));
    float toe=length(vec2((p.x-.37)*1.71,(p.y+.06*p.x)*1.25));
    float sole=min(heel,toe);
    float gaps=abs(fract(p.x*3.1-abs(p.y)*.32)-.5);
    float ridges=mix(.22,1.,smoothstep(.035,.18,gaps));
    stain=ink(1.,sole)*ridges*(.63+.37*hash(floor(p*9.)+seed));
    thick=.12;
  }else if(kind>.5 && kind<1.5){
    // Longitudinal channels continue through overlapping drag segments.
    float y=p.y+.055*sin(p.x*2.+seed);
    float grain=sin(y*22.+seed)+.5*sin(y*49.-seed);
    float d=abs(y)+.06*grain+.08*p.x;
    stain=ink(.61,d)*(.76+.18*grain)+ink(.047,abs(d-.74))*.55;
    thick=1.-smoothstep(.12,.78,d);
    edge*=1.-smoothstep(.65,1.1,length(vec2(p.x,p.y*.78)));
  }else{
    bool wall=kind>2.5;
    vec2 q=wall ? vec2(p.x,(p.y-.34)*1.38) :
      vec2((p.x+.21)*(1.+.21*sin(seed*2.7)),p.y*(1.12+.30*cos(seed*2.1)+p.x*.37));
    // Broad lobes, narrow channels downstream and an uneven meniscus.
    // Keep the deep centre smooth so small contours do not read as spokes.
    float lean=.22*sin(seed);
    q.y+=q.x*lean;
    vec2 bend=vec2(sin(q.y*13.+seed),sin(q.x*9.-seed));
    vec2 w=q+.055*bend+.023*sin(q.yx*32.+seed);
    float basin=length(w*vec2(1.+.15*sin(seed),1.16+.13*cos(seed)));
    float lobe=length((w-vec2(.32,.23*sin(seed)))*vec2(.7,1.3));
    float d=min(basin,lobe+.19);
    vec2 r=mix(q,w,.63);
    float fork=cos(seed*4.);
    float tip=length(vec2((r.x-.32)*(.76+.26*fork),(r.y-.095*cos(seed)-.15*r.x)*(4.+1.4*sin(seed))));
    float jet=length(vec2((r.x-.47)*(.76-.30*fork),(r.y+.22+(.26+.20*fork)*r.x)*5.))+.16*cos(seed);
    float flow=min(d,min(tip+.12,jet+.24));
    thick=1.-smoothstep(.06,.57,length(q));
    sheen=ink(.029,abs(flow-.40))*smoothstep(.08,.44,q.y)*(.64+.36*bend.y);
    stain=max(ink(.48,flow),flecks(wall?q:p,seed));
    if(wall){
      // A bead leads each rivulet. Each lane has its own delay and runout.
      float lane=p.x*5.+.5;
      float id=floor(lane);
      float n=hash(vec2(id,seed));
      float centre=1.-abs(id)*.5;
      float x=(fract(lane)-.5)*.20+.045*(n-.5)+.011*sin(p.y*11.+seed+n*5.);
      float run=smoothstep(.08+n*.82,1.6+1.3*centre+n*.77,age);
      float tip=.26-run*(.14+.62*centre+.38*fract(n*9.));
      float width=.015+.021*centre+.008*n;
      float drip=length(vec2(x,p.y-clamp(p.y,tip,.30)));
      float bead=length(vec2(x,(p.y-tip)*.70));
      float rivulet=max(ink(width,drip),ink(width*1.5,bead));
      float coverage=1.-smoothstep(.37,.49,abs(p.x));
      stain=max(stain,rivulet*coverage);
      sheen=max(sheen,ink(width*.55,bead)*coverage);
    }
  }
  float alpha=clamp(stain,0.,1.)*edge*vTrace.w;
  vec3 wine=mix(vec3(.073,.001,.012),vec3(.246,.001,.022),wet);
  vec3 tint=mix(wine,wine*vec3(.49,.46,.54),thick);
  tint+=vec3(.34,.054,.084)*wet*sheen;
  if(kind>3.5 && kind<4.5)tint+=vec3(.41,.005,.046);
  vec4 diffuseColor=vec4(tint,alpha);
  #include <color_fragment>
  gl_FragColor=diffuseColor;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** One normal-blended, depth-tested draw, including all airborne strands. */
export class IchorBatch {
  private readonly trace=new T.InstancedBufferAttribute(new Float32Array((MARKS+DROPS)*4),4).setUsage(T.DynamicDrawUsage);
  private readonly transform=new T.Object3D();
  private readonly axis=new T.Vector3();
  private readonly tangent=new T.Vector3();
  private readonly basis=new T.Matrix4();
  private count=0;
  readonly mesh:T.InstancedMesh<T.PlaneGeometry,T.ShaderMaterial>;

  constructor(scene:T.Scene,empty:T.Texture){
    const geometry=new T.PlaneGeometry();
    geometry.setAttribute('trace',this.trace);
    const material=new T.ShaderMaterial({vertexShader,fragmentShader,transparent:true,depthWrite:false});
    // enemyContact = true keeps airborne ichor streams visible across enemy silhouettes
    // while still respecting marine silhouette and hostile warning priority.
    bindPriorityMask(material,empty,true);
    applyInteriorCutaway(material);
    this.mesh=new T.InstancedMesh(geometry,material,MARKS+DROPS);
    this.mesh.name='alien-ichor';
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.mesh.frustumCulled=false;
    this.mesh.renderOrder=-1;
    this.mesh.count=0;
    scene.add(this.mesh);
  }

  add(kind:Print,p:T.Vector3,length:number,width:number,angle:number,seed:number,age:number,alpha:number,normal:T.Vector3,camera:T.Camera){
    const o=this.transform;
    o.position.copy(p);
    if(kind===Print.Wall){
      this.tangent.set(normal.z,0,-normal.x).normalize();
      o.quaternion.setFromRotationMatrix(this.basis.makeBasis(this.tangent,this.axis.crossVectors(normal,this.tangent),normal));
    }else if(kind===Print.Stream){
      this.axis.copy(normal).applyQuaternion(o.quaternion.copy(camera.quaternion).invert());
      o.quaternion.copy(camera.quaternion);
      o.rotateZ(Math.atan2(this.axis.y,this.axis.x));
    }else o.rotation.set(-Math.PI/2,0,-angle);
    o.scale.set(length,width,1);
    o.updateMatrix();
    this.mesh.setMatrixAt(this.count,o.matrix);
    this.trace.setXYZW(this.count++,kind,seed,age,alpha);
  }

  flush(){
    submitInstances(this.mesh,this.count);
    uploadPrefix(this.trace,this.count);
    this.count=0;
  }

  dispose(){
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
