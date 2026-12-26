import * as T from 'three';
import type { GameEffect } from '../../DepthGame';
import type { EnemySnapshot } from '../../game/enemies/EnemySystem';
import type { Telegraph } from './TelegraphBatch';

// Frame codes 0–3 belong to the native union, firing cues and recovery brackets.
const LANCE = 4, RING = 5, LINK = 6, SNAP = 7;
const WHITE = new T.Color(0xffffff);

type Cue = Telegraph & {
  frame:number; active:boolean; progress:number; elevation:number;
  angle:number; length:number; width:number; radius:number; innerRadius:number;
};
function cue(): Cue {
  return { shape:'line', x:0, z:0, frame:0, active:false, progress:0, elevation:0,
    angle:0, length:0, width:0, radius:0, innerRadius:0 };
}

function lane(s:Cue, x:number, y:number, endX:number, endY:number, width:number, frame:number) {
  s.shape='line';
  s.x=x/32;
  s.z=y/32;
  s.angle=Math.atan2(endY-y,endX-x);
  s.length=Math.hypot(endX-x,endY-y)/32;
  s.width=width;
  s.radius=s.innerRadius=0;
  s.flatEnds=true;
  s.frame=frame;
  s.elevation=frame===LANCE ? .04 : .56;
}

/** Borrow the depth-tested hostile batch. Only severed ends outlive a snapshot. */
export class EliteTelegraphs {
  private readonly live:Cue[]=[];
  private count=0;
  private readonly snaps=Array.from({length:8},()=>({...cue(),durationMs:0}));
  private cursor=0;
  private readonly dummy=new T.Object3D();
  readonly protectedIds=new Set<number>();

  sync(enemies:readonly EnemySnapshot[]) {
    this.count=0;
    this.protectedIds.clear();
    for(const enemy of enemies){
      const p=enemy.elitePower;
      if(!p || enemy.health<=0 || p.id==='charge' || (p.phase!=='warning' && p.phase!=='active'))continue;
      const s=this.live[this.count]??=cue();
      if(p.id==='ring'){
        if(!p.outerRadius || !p.innerRadius || p.innerRadius>=p.outerRadius)continue;
        s.shape='shockwave';
        s.frame=RING;
        s.width=s.length=0;
        s.flatEnds=false;
        s.x=p.x/32;
        s.z=p.y/32;
        s.radius=p.outerRadius/32;
        s.innerRadius=p.innerRadius/32;
        s.angle=0;
        s.elevation=.04;
      }else{
        if(p.endX===undefined || p.endY===undefined)continue;
        if(p.id==='link'){
          if(p.targetId===undefined)continue;
          if(p.phase==='active')this.protectedIds.add(p.targetId);
          lane(s,p.x,p.y,p.endX,p.endY,.22,LINK);
        }else{
          if(!p.width)continue;
          lane(s,p.x,p.y,p.endX,p.endY,p.width/32,LANCE);
        }
      }
      s.active=p.phase==='active';
      s.progress=1-T.MathUtils.clamp(p.remainingMs/Math.max(1,p.durationMs),0,1);
      this.count++;
    }
  }

  snap(e:GameEffect) {
    if(e.targetX===undefined || e.targetY===undefined)return;
    const s=this.snaps[this.cursor++%this.snaps.length];
    lane(s,e.x,e.y,e.targetX,e.targetY,.22,SNAP);
    s.active=true;
    s.durationMs=Math.max(1,e.durationMs??200);
    s.progress=0;
  }

  visit(visit:(shape:Readonly<Telegraph>)=>void) {
    for(let i=0;i<this.count;i++)visit(this.live[i]);
  }

  near(x:number,z:number,padding:number) {
    for(let i=0;i<this.count;i++){
      const s=this.live[i],dx=x-s.x,dz=z-s.z;
      if(s.frame===RING){
        const d=Math.hypot(dx,dz);
        if(d>=s.innerRadius-padding && d<=s.radius+padding)return true;
      }else{
        const c=Math.cos(s.angle),sn=Math.sin(s.angle),along=dx*c+dz*sn;
        if(along>=-padding && along<=s.length+padding && Math.abs(dz*c-dx*sn)<=s.width*.5+padding)return true;
      }
    }
    return false;
  }

  draw(mesh:T.InstancedMesh,index:number,dt:number) {
    for(let i=0;i<this.count;i++)index=this.write(mesh,index,this.live[i]);
    for(const s of this.snaps)if(s.active){
      s.progress+=dt*1000/s.durationMs;
      if(s.progress>=1)s.active=false;
      else index=this.write(mesh,index,s);
    }
    return index;
  }

  private write(mesh:T.InstancedMesh,index:number,s:Cue) {
    if(index>=mesh.instanceMatrix.count)return index;
    const ring=s.frame===RING,half=ring?0:s.length*.5;
    const a=ring?s.radius:half,b=ring?s.innerRadius:s.width*.5;
    this.dummy.position.set(s.x+Math.cos(s.angle)*half,s.elevation,s.z+Math.sin(s.angle)*half);
    this.dummy.rotation.set(-Math.PI/2,0,-s.angle);
    this.dummy.scale.set(a,ring?a:b,1);
    this.dummy.updateMatrix();
    mesh.setMatrixAt(index,this.dummy.matrix);
    mesh.setColorAt(index,WHITE);
    mesh.geometry.getAttribute('effectFrame').setX(index,s.frame);
    mesh.geometry.getAttribute('effectShape').setXYZW(index,a,b,s.progress,s.active?1:0);
    mesh.geometry.getAttribute('effectAlpha').setX(index,1);
    return index+1;
  }

  get visible(){return this.count>0 || this.hasMotion;}
  get hasMotion(){return this.snaps.some(s=>s.active);}
  clear(){
    this.count=this.cursor=0;
    this.protectedIds.clear();
    for(const s of this.snaps)s.active=false;
  }
}

// The two edges are the authoritative hit shape. Use the space *between*
// them for the moving pressure front, then tear the band on the 160ms hit.
export const ELITE_INK = /* glsl */ `
uniform float warningMotion;
// Across runs from -1 to 1. Along is a turn for a ring, or the fraction of
// the locked lane for a lance. Integer frequencies keep the polar seam shut.
vec4 eliteRelease(float along,float across,float t,float aa,float flash,bool ring){
  float drift=mix(.28,t,warningMotion);
  float rip=mix(.02,.36,smoothstep(.18,.95,t));
  float f=along*6.2831853;
  float grain=sin(f*13.-drift*4.)+.4*cos(f*21.+drift*7.);
  float spine,foil,crest,sliver;
  if(ring){
    // Two rows of opposed hooked talons grow into the ring. A narrower
    // split races along their cutting edges as the two rows come apart.
    float hook=sin(7.*f+2.6*across-3.1*drift+.35*grain);
    float fold=across-.24*hook-.063*grain;
    float gap=.26+.36*drift;
    spine=abs(abs(fold)-gap);
    foil=.124+.069*hook+.075*sin(f*4.+drift*4.);
    crest=abs(fold+.165*hook)-.064;
    sliver=abs(fold)-gap-.22;
  }else{
    // A dense cutting core and a splayed barbed wake, both tapering to
    // the actual wall contact. No light spills beyond the flat end.
    float width=.90-.49*along+.15*sin(f*2.-6.*drift);
    float fold=across-.042*grain*width;
    float tooth=fract(along*6.8+abs(fold)*.32-.76*drift);
    float barb=tooth*tooth*(1.-smoothstep(.88,1.,tooth));
    spine=abs(fold);
    foil=(.19+.38*barb)*width;
    crest=abs(abs(fold)-(.42+.47*barb)*width)-.053;
    sliver=abs(fold)-(.77+.21*barb)*width;
  }
  float edge=spine-foil+rip*.41;
  float body=1.-smoothstep(.03,.085+aa,edge);
  float core=1.-smoothstep(-.132,-.041+aa,edge);
  float curl=(1.-smoothstep(0.,aa+.06,crest))*(1.-smoothstep(.3,.96,t));
  float splinter=(1.-smoothstep(.018,.04+aa,abs(sliver)))*smoothstep(.08,.69,grain);
  float streak=max(curl,splinter);
  float glow=1.-smoothstep(.01,.46,edge);
  // Keep the hostile red under the white cut, especially in a fire pool.
  float key=1.-smoothstep(.078,.122+aa,edge);
  vec3 c=mix(vec3(.19,.003,.021),vec3(.82,.017,.024),glow);
  c=mix(c,vec3(.19,.003,.014),key);
  c=mix(c,vec3(1.,.087,.021),body);
  c=mix(c,vec3(1.,.55,.18)+flash*vec3(.61,.28,.21),max(core,.83*streak));
  float opacity=max(max(.61*key,max(.95*body,.83*streak)),(.29+.21*glow)*(.68+.32*flash));
  return vec4(c,opacity);
}
vec4 eliteInk(vec2 p,float frame,vec4 shape,float flash){
  float t=shape.z;
  bool released=shape.w>.5;
  if(frame>5.5){
    // A ribbed copper cable, dashed before protection engages. The two
    // broken ends recoil from the midpoint without leaving a live strand.
    bool snap=frame>6.5;
    float x=(p.x+1.)*shape.x;
    // A travelling charge shows which end supplies the protection. The
    // cut pulls the light back with the two stumps instead of bridging it.
    float fromSource=.5+.5*p.x;
    float pulse=abs(fract(fromSource-t*3.1+.5)-.5);
    float energy=snap?1.-smoothstep(.018,.16,abs(abs(p.x)-(.09+.94*t))):
        released?(1.-smoothstep(.012,.13,pulse))*warningMotion:0.;
    float braid=p.y+.14*warningMotion*sin(x*11.-6.*t)*(1.-abs(p.y));
    float side=abs(braid);
    float rib=abs(fract(x/.46)-.5);
    float wire=1.-smoothstep(.38,.57,side);
    float cuff=1.-smoothstep(.095,.16,rib);
    float ink=max(wire,cuff*(1.-smoothstep(.68,.84,side)));
    float gap=snap?smoothstep(.04+t*.94,.10+t*.94,abs(p.x)):1.;
    float lock=released?1.:1.-smoothstep(t-.03,t+.03,p.x*.5+.5);
    float alpha=snap?1.-t:released?1.:mix(.18,.85,lock)*(1.-smoothstep(.32,.43,rib));
    vec3 copper=mix(vec3(.94,.22,.07),vec3(1.,.72,.35),max(cuff,1.-smoothstep(.02,.24,side)));
    copper=mix(copper,vec3(1.0,.89,.55)+flash*.27,energy);
    return vec4(mix(vec3(.045,.009,.006),copper,ink),alpha*gap*(1.-smoothstep(.88,1.,side)));
  }
  bool ring=frame>4.5;
  vec2 q=p*shape.xy;
  float radius=length(p)*shape.x;
  float edge=ring?min(radius-shape.y,shape.x-radius):min(shape.x-abs(q.x),shape.y-abs(q.y));
  float aa=clamp(fwidth(edge),.009,.045);
  if(edge<0.)discard;
  float along=ring?atan(p.y,p.x)*.15915494:p.x*.5+.5;
  float across=ring?2.*(radius-shape.y)/(shape.x-shape.y)-1.:p.y;
  float front=ring?radius-mix(shape.y,shape.x,t):q.x-mix(-shape.x,shape.x,t);
  float rim=1.-smoothstep(.044,.044+aa,edge);
  float rail=1.-smoothstep(.095,.095+aa,edge);
  float advance=1.-smoothstep(-.05,.05,front);
  // Opposed teeth on both sides of the band. The lane has forward barbs.
  float tooth=ring?abs(fract(along*32.+.5)-.5):abs(fract((q.x+abs(q.y)*.65)/.88)-.5);
  float height=.255+.073*smoothstep(.5,.91,t);
  float teeth=1.-smoothstep(height,height+aa,edge+tooth*.73);
  if(released){
    float pixel=aa/(ring?.5*(shape.x-shape.y):shape.y);
    vec4 strike=eliteRelease(along,across,t,pixel,flash,ring);
    float edgeLight=max(.75*teeth,rim);
    strike.rgb=mix(strike.rgb,vec3(1.,.25,.04),edgeLight);
    strike.a=max(strike.a,edgeLight)*(1.-smoothstep(.25,1.,t));
    return strike;
  }
  float sweep=1.-smoothstep(.032,.032+aa,abs(front));
  float pressure=1.-smoothstep(.035,.38,abs(front+.06));
  float ink=max(rim,teeth);
  float bevel=teeth*smoothstep(.095,.21,edge);
  vec3 ember=mix(vec3(.84,.055,.024),vec3(1.,.30,.065),advance);
  ember=mix(ember,vec3(1.,.64,.25),bevel*(.56+.39*advance));
  vec3 color=mix(vec3(.56,.044,.022),vec3(.014,.006,.003),rail);
  color=mix(color,ember,ink);
  color=mix(color,vec3(1.,.63,.24)+flash*vec3(.35,.13,.14),.36*pressure+.64*sweep);
  float alpha=max(.115+.095*advance+.17*pressure,max(.8*rail,.94*ink));
  return vec4(color,max(alpha,.82*sweep));
}
`;
