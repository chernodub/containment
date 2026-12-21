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

// Warning extents stay fixed. Only the hot front moves. The release collapses
// in opacity inside those same edges and never draws into the safe centre.
export const ELITE_INK = /* glsl */ `
vec4 eliteInk(vec2 p,float frame,vec4 shape,float flash){
  float t=shape.z;
  bool released=shape.w>.5;
  if(frame>5.5){
    // A ribbed copper cable, dashed before protection engages. The two
    // broken ends recoil from the midpoint without leaving a live strand.
    bool snap=frame>6.5;
    float x=(p.x+1.)*shape.x;
    float side=abs(p.y);
    float rib=abs(fract(x/.46)-.5);
    float wire=1.-smoothstep(.38,.57,side);
    float cuff=1.-smoothstep(.095,.16,rib);
    float ink=max(wire,cuff*(1.-smoothstep(.68,.84,side)));
    float gap=snap?smoothstep(.04+t*.94,.10+t*.94,abs(p.x)):1.;
    float lock=released?1.:1.-smoothstep(t-.03,t+.03,p.x*.5+.5);
    float alpha=snap?1.-t:released?1.:mix(.18,.85,lock)*(1.-smoothstep(.32,.43,rib));
    vec3 copper=mix(vec3(.94,.22,.07),vec3(1.,.72,.35),max(cuff,1.-smoothstep(.02,.24,side)));
    return vec4(mix(vec3(.045,.009,.006),copper,ink),alpha*gap*(1.-smoothstep(.88,1.,side)));
  }
  bool ring=frame>4.5;
  vec2 q=p*shape.xy;
  float radius=length(p)*shape.x;
  float edge=ring?min(radius-shape.y,shape.x-radius):min(shape.x-abs(q.x),shape.y-abs(q.y));
  float aa=clamp(fwidth(edge),.009,.045);
  if(edge<0.)discard;
  float front=ring?radius-mix(shape.y,shape.x,t):q.x-mix(-shape.x,shape.x,t);
  float rim=1.-smoothstep(.044,.044+aa,edge);
  float rail=1.-smoothstep(.095,.095+aa,edge);
  float advance=1.-smoothstep(-.05,.05,front);
  // Opposed teeth on both sides of the band. The lane has forward barbs.
  float tooth=ring?abs(fract(atan(p.y,p.x)*5.092958+.5)-.5):abs(fract((q.x+abs(q.y)*.65)/.88)-.5);
  float teeth=1.-smoothstep(.245,.29,edge+tooth*.73);
  float sweep=1.-smoothstep(.032,.032+aa,abs(front));
  float hot=released?1.-t:sweep;
  float ink=max(rim,teeth);
  vec3 ember=mix(vec3(.84,.055,.024),vec3(1.,.30,.065),released?1.:advance);
  vec3 color=mix(vec3(.56,.044,.022),vec3(.014,.006,.003),rail);
  color=mix(color,ember,ink);
  color=mix(color,vec3(1.35,.76,.38),hot*(.46+.54*flash));
  float alpha=max(.115+.12*advance,max(.8*rail,.94*ink));
  alpha=max(alpha,hot*(released?.34+.48*flash:.82));
  return vec4(color,alpha*(released?1.-smoothstep(.18,1.,t):1.));
}
`;
