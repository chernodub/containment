import * as T from 'three';
import type { GameEffect } from '../../DepthGame';
import type { EnemySnapshot } from '../../game/enemies/EnemySystem';
import type { ActorModel } from '../models';
import type { Telegraph } from './TelegraphBatch';

// Frame codes 0–3 belong to the native union, firing cues and recovery flecks.
const LANCE = 4, RING = 5, LINK = 6, SNAP = 7, MEND = 8, SEVER_MEND = 9, THROAT = 10;
const WHITE = new T.Color(0xffffff);

type Cue = Telegraph & {
  frame:number; active:boolean; progress:number; elevation:number;
  funnel?: Cue;
  owner?: number; strand?: {start:T.Vector3; end:T.Vector3};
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
  private readonly long=new T.Vector3();
  private readonly across=new T.Vector3();
  private readonly face=new T.Vector3();
  readonly protectedIds=new Set<number>();

  sync(enemies:readonly EnemySnapshot[], actors?: ReadonlyMap<number,ActorModel>) {
    this.count=0;
    this.protectedIds.clear();
    for(const enemy of enemies){
      const p=enemy.elitePower;
      if(!p || enemy.health<=0 || p.id==='charge' || (p.phase!=='warning' && p.phase!=='active'))continue;
      const s=this.live[this.count]??=cue();
      s.owner=undefined;
      if(s.funnel)s.funnel.owner=undefined;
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
        if(p.id==='link'||p.id==='mend'){
          if(p.targetId===undefined)continue;
          if(p.id==='link' && p.phase==='active')this.protectedIds.add(p.targetId);
          lane(s,p.x,p.y,p.endX,p.endY,p.id==='mend'?.32:.22,p.id==='mend'?MEND:LINK);
          const source=actors?.get(enemy.id),target=actors?.get(p.targetId);
          if(source?.outlet && target){
            const strand=s.strand??={start:new T.Vector3(),end:new T.Vector3()};
            source.outlet(strand.start);
            if(target.torsoSocket)target.torsoSocket(strand.end);
            else{
              target.root.getWorldPosition(strand.end);
              strand.end.y+=target.height*target.root.scale.y*.61;
            }
            s.owner=enemy.id;
          }
        }else{
          if(!p.width)continue;
          lane(s,p.x,p.y,p.endX,p.endY,p.width/32,LANCE);
        }
      }
      s.active=p.phase==='active';
      s.progress=1-T.MathUtils.clamp(p.remainingMs/Math.max(1,p.durationMs),0,1);
      // The exact warning and hit stay on the deck. Connect the Siren's
      // moving throat to the centre of that lane with a separate taper.
      if(s.frame===LANCE && enemy.type==='siren'){
        const source=actors?.get(enemy.id);
        const throat=s.funnel??=cue();
        const strand=throat.strand??={start:new T.Vector3(),end:new T.Vector3()};
        if(source?.strikeSocket?.(strand.start)){
          const dx=Math.cos(s.angle),dz=Math.sin(s.angle);
          const along=(strand.start.x-s.x)*dx+(strand.start.z-s.z)*dz;
          const reach=Math.min(s.length,along+(s.active?1.55:.88));
          if(reach>along+.08){
            strand.end.set(s.x+dx*reach,.075,s.z+dz*reach);
            throat.frame=THROAT;
            throat.owner=enemy.id;
            throat.active=s.active;
            throat.progress=s.progress;
          }
        }
      }
      this.count++;
    }
  }

  snap(e:GameEffect) {
    if(e.targetX===undefined || e.targetY===undefined)return;
    const s=this.snaps[this.cursor++%this.snaps.length];
    const mend=e.elitePower==='mend';
    lane(s,e.x,e.y,e.targetX,e.targetY,mend?.32:.22,mend?SEVER_MEND:SNAP);
    s.owner=undefined;
    // The broken ends recoil from the last visible strand even if an
    // actor has already been released to the pool on this same tick.
    if(e.id!==undefined) for(let i=0;i<this.count;i++){
      const last=this.live[i];
      if(last.owner!==e.id || !last.strand)continue;
      const strand=s.strand??={start:new T.Vector3(),end:new T.Vector3()};
      strand.start.copy(last.strand.start);
      strand.end.copy(last.strand.end);
      s.owner=e.id;
      break;
    }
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
    for(let i=0;i<this.count;i++){
      const s=this.live[i];
      index=this.write(mesh,index,s);
      if(s.funnel?.owner!==undefined)index=this.write(mesh,index,s.funnel);
    }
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
    // Keep room for bowed threads around the native line.
    const b=ring?s.innerRadius:s.frame>=MEND?.32:s.frame>=LINK?.38:s.width*.5;
    let a=ring?s.radius:half;
    if(s.owner!==undefined && s.strand){
      // Tilt only the visible strands. The priority mask and proximity
      // queries retain the native lane and link endpoints.
      const {start,end}=s.strand;
      this.long.subVectors(end,start);
      a=this.long.length()*.5;
      if(a<.001)return index;
      this.across.set(this.long.z,0,-this.long.x);
      if(this.across.lengthSq()<1e-8)this.across.set(1,0,0);
      this.across.normalize().multiplyScalar(b);
      this.face.crossVectors(this.long,this.across).normalize();
      this.dummy.position.addVectors(start,end).multiplyScalar(.5);
      this.dummy.matrix.makeBasis(this.long.multiplyScalar(.5),this.across,this.face).setPosition(this.dummy.position);
    }else{
      this.dummy.position.set(s.x+Math.cos(s.angle)*half,s.elevation,s.z+Math.sin(s.angle)*half);
      this.dummy.rotation.set(-Math.PI/2,0,-s.angle);
      this.dummy.scale.set(a,ring?a:b,1);
      this.dummy.updateMatrix();
    }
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
// A taut hot filament with two slacker strands. The loose strand passes
// over then under the core. Its travelling knot carries energy to the guard.
vec4 guardThread(vec2 p,vec4 shape,float flash,bool snap){
  float t=shape.z, u=.5+.5*p.x;
  float phase=mix(.32,t,warningMotion);
  float x=2.*u*shape.x;
  float slack=(1.-p.x*p.x)*min(1.,shape.x);
  float twist=x*3.6-10.*phase;
  float bow=sin(5.*u-6.*phase)+.36*sin(twist);
  float drag=snap?t*.37*sign(p.x):0.;
  float y=p.y-slack*(.24*bow+.12+drag);
  float loose=y-slack*(.44*sin(twist+bow)+.082*cos(7.7*x-8.*phase));
  float back=y+slack*(.37*sin(twist+.58)-.12*bow);
  float cut=abs(p.x)-(.014+.99*t);
  float spark=snap?1.-smoothstep(.006,.17,abs(cut-.08)):
    1.-smoothstep(.015,.149,abs(fract(u-phase*3.1+.5)-.5));
  float fed=shape.w>.5?1.:1.-smoothstep(t-.07,t+.04,u);
  float hot=spark*fed;
  float core=1.-smoothstep(.035,.145+.096*hot,abs(y));
  float thread=1.-smoothstep(.028,.114,abs(loose));
  float trace=1.-smoothstep(.009,.094,abs(back));
  float heel=1.-smoothstep(.17,.37,abs(y));
  float glow=1.-smoothstep(.062,.66,abs(y));
  float sparks=thread*(.59+.35*cos(twist+1.6));
  float silk=max(sparks,.49*trace);
  float knot=hot*(1.-smoothstep(.05,.46,abs(y)));
  vec3 c=mix(vec3(.67,.083,.012),vec3(.11,.009,.009),heel);
  c=mix(c,vec3(1.,.32,.031),max(core,silk));
  c=mix(c,vec3(1.,.77,.32)+flash*vec3(.42,.27,.12),max(core*(.56+.42*hot),max(knot,sparks)));
  float fade=snap?(1.-t)*smoothstep(0.,.079,cut):.29+.71*fed;
  float coverage=max(max(.37*glow,.87*heel),max(silk,core));
  return vec4(c,fade*coverage*(1.-smoothstep(.8,1.,abs(p.y))));
}

vec4 sirenThroat(vec2 p,float t,float flash,bool released){
  // Compression ripples gather inward while the throat opens. Only
  // connect it to the full cutting beam once the pulse goes live.
  float u=.5+.5*p.x;
  float phase=warningMotion*(released?1.-t:t);
  float wave=sin(14.*u+8.*phase);
  float y=abs(p.y+.04*wave);
  float aa=clamp(fwidth(p.y),.016,.14);
  float envelope=smoothstep(.0,.08,u)*(1.-smoothstep(.59,1.,u));
  float throat=1.-smoothstep(.09,.69,length(vec2((u-.14)*3.1,y)));
  vec3 pearl=vec3(1.,.84,.46)+flash*vec3(.35,.22,.11);
  if(!released){
    float twist=sin(7.*p.y+10.*u+4.4*phase);
    float lip=.21+.24*t+.41*u+.09*twist;
    float aperture=1.-smoothstep(lip-.27,lip,y);
    float crest=length(vec2(u,y*.51))+.018*wave+.024*twist;
    float turn=17.*crest+phase*12.;
    float rings=.5+.5*cos(turn);
    float rim=smoothstep(.72,.99,rings)*aperture;
    float foam=smoothstep(.56,.94,.5+.5*cos(turn+.86+twist*.31))*aperture;
    float caustic=(1.-smoothstep(.008,.04+aa,abs(y-lip+.05)))*(.6+.4*wave);
    float glow=max(.91*rim,.62*caustic);
    vec3 color=mix(vec3(.58,.011,.025),vec3(1.,.31,.021),max(glow,.85*foam));
    color=mix(color,pearl,max(throat,glow*(.59+.40*t)));
    float ink=max(throat,.20*aperture+max(.73*foam,glow));
    return vec4(color,ink*envelope*(.36+.63*t));
  }
  float width=.57+.29*u+.055*wave;
  float folds=1.-smoothstep(.028,.052+aa,abs(y-width));
  float core=1.-smoothstep(.12,.98,y/width);
  float glow=max(.65*folds,core*(.96-.55*t));
  vec3 color=mix(vec3(.77,.023,.013),vec3(1.,.50,.09),max(.86*folds,.94*core));
  color=mix(color,pearl,max(throat,core*(1.-t)));
  return vec4(color,max(throat,glow)*envelope*(1.-smoothstep(.26,1.,t)));
}

vec4 eliteInk(vec2 p,float frame,vec4 shape,float flash){
  float t=shape.z;
  bool released=shape.w>.5;
  if(frame>9.5)return sirenThroat(p,t,flash,released);
  if(frame>7.5){
    // The Choir feeds a single dose along a pair of twisting capillaries.
    // The leading bead reaches the wound on the native heal frame.
    bool severed=frame>8.5;
    float u=.5+.5*p.x, x=u*shape.x*2.;
    float slack=(1.-p.x*p.x)*min(1.,shape.x);
    float phase=warningMotion*(released?1.+t:t);
    float twist=4.4*x-phase*6.283;
    float bow=.21*sin(4.5*u-3.1*phase)+.091*sin(twist);
    float cut=abs(p.x)-(.014+.99*t);
    float pull=severed?t*.53*sign(p.x):0.;
    float y=p.y-slack*(bow+pull);
    float braid=slack*(.24*cos(twist)+.076*sin(7.*x-4.*phase));
    float inner=abs(y-braid);
    float outer=abs(y+braid-.079*slack);
    float distanceToVein=min(inner,outer);
    float run=released?1.:t;
    float pulse=length(vec2((u-mix(.68,run,warningMotion))*shape.x*5.,y));
    float dose=(1.-smoothstep(.068,.48,pulse))*(released?1.-t:1.);
    float fed=severed?1.:released?1.-t:1.-smoothstep(t-.08,t+.11,u);
    float core=1.-smoothstep(.035,.156+.065*dose,distanceToVein);
    float rim=1.-smoothstep(.091,.236,distanceToVein);
    float filament=.24*(1.-smoothstep(.11,.49,abs(y)));
    float tear=severed?1.-smoothstep(.02,.13,abs(cut-.08)):0.;
    float glint=core*(.56+.34*cos(twist+.5))*fed;
    vec3 vein=mix(vec3(.006,.069,.056),vec3(.083,.78,.39),core);
    vein=mix(vein,vec3(.80,1.,.51)+flash*vec3(.25,.36,.19),max(glint,max(dose,tear*rim)));
    float alpha=max(max(.89*rim,filament),max(dose,core));
    float fade=severed?(1.-t)*smoothstep(.0,.084,cut):.29+.71*fed;
    return vec4(vein,alpha*fade*(1.-smoothstep(.81,1.,abs(p.y))));
  }
  if(frame>5.5)return guardThread(p,shape,flash,frame>6.5);
  bool ring=frame>4.5;
  vec2 q=p*shape.xy;
  float radius=length(p)*shape.x;
  float edge=ring?min(radius-shape.y,shape.x-radius):min(shape.x-abs(q.x),shape.y-abs(q.y));
  float aa=clamp(fwidth(edge),.009,.045);
  if(edge<0.)discard;
  float along=ring?atan(p.y,p.x)*.15915494:p.x*.5+.5;
  float across=ring?2.*(radius-shape.y)/(shape.x-shape.y)-1.:p.y;
  float front=ring?radius-mix(shape.y,shape.x,t):q.x-mix(-shape.x,shape.x,t);
  // The cut stays exact at the deck. Weight it unevenly from the inside,
  // as if the wave were dragging tongues of molten metal along its lip.
  float phase=mix(.43,t,warningMotion);
  float a=along*6.2831853;
  float run=ring?a*7.:q.x*2.7;
  float bend=sin(run-phase*6.3+across*2.9);
  float fibre=sin((ring?17.*a:q.x*6.1)+bend*2.1-phase*8.);
  float grain=sin((ring?39.*a:q.x*14.5)+fibre*1.6+across*9.);
  float flakes=smoothstep(-.16,.93,.49*bend+.38*fibre+.26*grain);
  float rim=1.-smoothstep(.025+.039*flakes,.032+aa+.039*flakes,edge);
  float rail=1.-smoothstep(.078+.059*flakes,.09+aa+.059*flakes,edge);
  float peel=edge-.05-.13*flakes;
  float tongue=(1.-smoothstep(.001,.036+aa,abs(peel)))*flakes;
  float advance=1.-smoothstep(-.13,.08,front);
  if(released){
    float pixel=aa/(ring?.5*(shape.x-shape.y):shape.y);
    vec4 strike=eliteRelease(along,across,t,pixel,flash,ring);
    float edgeLight=max(.72*tongue,rim);
    strike.rgb=mix(strike.rgb,vec3(1.,.25,.04),edgeLight);
    strike.a=max(strike.a,edgeLight)*(1.-smoothstep(.25,1.,t));
    return strike;
  }
  float cut,slip,wake,filings;
  if(ring){
    // The leading curl rolls around the safe core. A second, much
    // thinner filament splits away, then dissolves into broken streaks.
    cut=front-.11*bend-.045*fibre;
    slip=abs(cut+.14+.12*fibre+.076*bend);
    wake=smoothstep(.15,.83,sin(5.*a-4.1*phase+across*4.9+fibre*.39));
    filings=smoothstep(.43,.88,grain)*wake*(1.-smoothstep(.09,.43,abs(cut+.26)));
  }else{
    // The lance drives a wedge down the locked lane. Its two skirts
    // pull away at different rates as the tip reaches the wall.
    cut=front+.49*across*across+.054*grain+.047*across;
    float wing=abs(across+.085*bend+.044*fibre);
    slip=abs(wing-.13-.49*smoothstep(.06,1.97,-cut));
    wake=smoothstep(.24,.89,sin(24.*across+2.6*bend+.47*fibre));
    float streak=abs(wing-.64-.14*sin(q.x*1.6-phase*7.+across));
    filings=(1.-smoothstep(.014,.068+aa,streak))*smoothstep(-.36,.79,fibre+.5*bend);
  }
  float stroke=1.-smoothstep(.014,.039+aa+.063*flakes,abs(cut));
  float pressure=1.-smoothstep(.05,.52+.14*bend,abs(cut+.084));
  float foil=(1.-smoothstep(.004,.036+aa,slip))*(.22+.78*wake);
  float steam=advance*(1.-smoothstep(.27,ring ? .95 : 2.86,-cut));
  float ink=max(rim,tongue);
  float hot=max(stroke*(.73+.27*flakes),max(.82*foil*steam,filings*(.29+.48*advance)));
  float cinders=wake*steam*(.22+.58*flakes);
  float fire=max(max(.6*pressure,.75*cinders),hot)*smoothstep(.01,.13,edge);
  vec3 ember=mix(vec3(.94,.037,.016),vec3(1.,.19,.025),.17*flakes+.83*advance);
  vec3 color=mix(vec3(.37,.012,.017),vec3(.015,.006,.005),rail);
  color=mix(color,ember,max(fire,ink));
  color=mix(color,vec3(1.,.60,.19)+flash*vec3(.34,.14,.12),max(.66*tongue,hot));
  float alpha=max(.108+.097*advance+.36*pressure,max(.83*rail,.95*ink));
  return vec4(color,max(alpha,fire));
}
`;
