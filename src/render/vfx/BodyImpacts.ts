import * as T from 'three';
import type {AttackEffects} from '../AttackEffects';
import type {CameraRig} from '../camera/CameraRig';
import type {BodyImpactCue} from '../../game/audio/contract';
import {bodyClass, type BodyContact, type BodyContactKind} from '../physics/bodyTypes';

const UNIT=32;
const clamp=T.MathUtils.clamp, lerp=T.MathUtils.lerp;
const SLOTS=24;
/** Heft of a spitter/medium-heavy body starts feeling grounded deck weight in the camera. */
const CAMERA_HEFT=.42, CAMERA_REACH=9, CAMERA_REST=.36;
const SKID_INTERVAL=.11, STEP_REST=.24;
/** A native wall slam and the solved contact it describes arrive this close together. */
const SAME_WALL=.25;
/** A dead body's native landing waits this long for the contact that shows it. */
const LANDING_GRACE=.1;
/** Patience for a solver that still owns the body. The fallback is a safety net, not a race. */
const SOLVER_GRACE=.3;

/** 0 for a crawler, 1 for a brute. Logarithmic, so each caste is a clear step. */
const heftOf=(kg:number)=>clamp(Math.log(kg/35)/Math.log(12),0,1.2);

type Slot={id:number;family:string;kind:BodyContactKind;core:boolean;landing:boolean;x:number;y:number;z:number;
  nx:number;nz:number;speed:number;slide:number;heft:number;rank:number};
type Body={family:string;kg:number;root?:T.Object3D;x:number;z:number;angle:number;clock:number;age:number;
  grace:number;speed:number;down:boolean;lastCore:number;
  /** When the fallback spoke for this body. */
  guessed:number};
/** `solved` is true while physics owns the fall and will report its own contact. */
export type CorpsePlace={x:number;z:number;airborne:boolean;below:boolean;solved:boolean};

/** One owner for a dead or thrown body's meeting with the ship. Solved contacts,
 * native landings and the no-physics fallback all become one response here. */
export class BodyImpacts {
  onImpact?:(impact:BodyImpactCue)=>void;
  low=false;
  reduced=false;
  private readonly slots:Slot[]=Array.from({length:SLOTS},()=>({id:0,family:'',kind:'deck',core:false,landing:false,
    x:0,y:0,z:0,nx:0,nz:0,speed:0,slide:0,heft:0,rank:0}));
  private readonly order:Slot[]=[];
  private used=0;
  private readonly bodies=new Map<number,Body>();
  private readonly slams=new Map<number,number>();
  private readonly skids=new Map<number,number>();
  private readonly cue={family:'',kind:'deck' as BodyContactKind,core:false,landing:false,x:0,y:0,heft:0,force:0,slide:0};
  private readonly place:CorpsePlace={x:0,z:0,airborne:false,below:false,solved:false};
  private time=0;
  private nextDip=0;
  private nextStepDip=0;
  private marineX=0;
  private marineZ=0;
  private skidBudget=8;
  private smoke=0;
  private grit=0;

  constructor(private readonly effects:AttackEffects,private readonly camera:CameraRig,
    private readonly locate:(id:number,out:CorpsePlace)=>boolean){}

  clear(){this.used=0;this.bodies.clear();this.slams.clear();this.skids.clear();this.nextDip=this.nextStepDip=this.time=0;}
  dispose(){this.clear();this.onImpact=undefined;}

  private body(id:number,family:string,x:number,z:number,angle=0){
    let body=this.bodies.get(id);
    if(!body){
      body={family,kg:bodyClass(family).kg,x,z,angle,clock:0,age:0,grace:Infinity,speed:0,down:false,lastCore:-1,guessed:-Infinity};
      this.bodies.set(id,body);
    }
    return body;
  }

  /** A corpse will fall. Its thud waits for the first real contact. */
  expect(id:number,family:string,root:T.Object3D,x:number,z:number,vx:number,vz:number,kg=bodyClass(family).kg){
    const body=this.body(id,family,x,z,Math.atan2(vz,vx));
    body.root=root;
    body.kg=kg;
  }

  /** Native landing. A living body answers now; a dead one still owes its contact. */
  landing(id:number,living:string|undefined,x:number,z:number,impulse:number,kg?:number){
    const launch=Math.min(1,impulse/1650), speed=2+3.2*launch;
    const body=this.bodies.get(id);
    if(body){
      if(!body.down){body.grace=LANDING_GRACE;body.speed=speed;}
      return;
    }
    if(!living)return;
    // It keeps its feet, so it lands softer than a dead weight.
    this.push(id,living,'deck',true,true,x,0,z,0,0,speed*.86,launch*6,heftOf(kg??bodyClass(living).kg));
  }

  /** The native slam keeps its own sound and fan. Mute the solved echo. */
  slammed(id:number){this.slams.set(id,this.time);}

  /** A heavy living strike or charge slams into the marine: emit body thud and tremor. */
  strike(id:number,family:string,x:number,z:number,kg:number,speed:number){
    const heft=heftOf(kg);
    if(heft<CAMERA_HEFT)return;
    this.push(id,family,'body',true,true,x,.6,z,0,0,speed,0,heft);
  }

  /** A live charging heavy body slams into a wall or cover: dust burst, bulkhead thud and tremor. */
  wallImpact(id:number,family:string,x:number,y:number,z:number,nx:number,nz:number,kg:number,speed:number){
    if(speed<1.8)return;
    if(this.time-(this.slams.get(id)??-Infinity)<SAME_WALL)return;
    this.slams.set(id,this.time);
    this.push(id,family,'wall',true,true,x,y,z,nx,nz,speed,0,heftOf(kg));
  }

  /** Throttled low deck skid for live knocked-back/sliding actors. Zero new shaders. */
  skid(id:number,family:string,x:number,z:number,dirX:number,dirZ:number,speed:number,kg=bodyClass(family).kg){
    const heft=heftOf(kg);
    if(speed<.9||this.skidBudget<=0)return;
    const last=this.skids.get(id);
    if(last!==undefined&&this.time-last<SKID_INTERVAL)return;
    this.skids.set(id,this.time);
    this.skidBudget--;
    const len=Math.hypot(dirX,dirZ)||1,dx=dirX/len,dz=dirZ/len;
    const calm=this.reduced?.45:1,light=this.low||this.reduced;
    const scale=clamp(speed/6,.45,1.25)*(0.7+.45*clamp(heft,0,1.2));
    const puffs=light?2:speed>3.6?4:3;
    const heading=Math.atan2(dz,dx);
    for(let i=0;i<puffs;i++){
      const side=(i%2?1:-1)*(.14+.10*i),rough=((i*.618+id*.37)%1-.5)*.22;
      const push=(.65+speed*.26)*calm*(.8+.35*((i*.37)%1));
      this.effects.dust(
        x-dz*side-dx*.12,.06+.04*clamp(heft,0,1),z+dx*side-dz*.12,
        (-dx*push-dz*rough)*calm,.09,(-dz*push+dx*rough)*calm,
        (.22+.24*clamp(heft,0,1))*scale,.26+.18*clamp(heft,0,1),1.05,.52,heading);
    }
    const chips=light?2:3;
    for(let i=0;i<chips;i++){
      const spread=(i-1)*.55+(((id*13+i*7)%5)-2)*.12;
      const c=Math.cos(spread),s=Math.sin(spread),gx=dx*c-dz*s,gz=dx*s+dz*c;
      const gSpeed=(1.1+speed*.32+i*.25)*calm;
      this.effects.grit(x-dx*.08,.04,z-dz*.08,-gx*gSpeed,(.45+.22*(i%3))*calm,-gz*gSpeed,.028+.016*clamp(heft,0,1),.32+.12*clamp(heft,0,1));
    }
  }

  /** Heavy Brute/Warden/boss footstep deck thud + subtle camera micro-dip. */
  footstep(family:string,x:number,z:number,kg=bodyClass(family).kg){
    const heft=heftOf(kg);
    if(heft<CAMERA_HEFT)return;
    const calm=this.reduced?.4:1,light=this.low||this.reduced;
    const puffs=light?2:3;
    for(let i=0;i<puffs;i++){
      const a=i*Math.PI*2/puffs+((x+z)*.37);
      const c=Math.cos(a),s=Math.sin(a),r=.18+.18*heft,out=(.65+1.1*heft)*calm;
      this.effects.dust(x+c*r,.05+.04*heft,z+s*r,c*out,.07,s*out,.26+.28*heft,.26+.16*heft,1.05,.55,a+Math.PI/2);
    }
    const chips=light?1:2;
    for(let i=0;i<chips;i++){
      const a=(i*2.39996+(x-z)*.71),out=(.8+1.2*heft)*calm;
      this.effects.grit(x+Math.cos(a)*.2,.04,z+Math.sin(a)*.2,Math.cos(a)*out,.45*calm,Math.sin(a)*out,.03+.015*heft,.28);
    }
    if(this.reduced||this.time<this.nextStepDip)return;
    const near=1-Math.hypot(x-this.marineX,z-this.marineZ)/CAMERA_REACH;
    if(near<=.08)return;
    this.nextStepDip=this.time+STEP_REST;
    this.camera.dip(.028*clamp(heft,0,1.2)*Math.min(1,near*1.35));
  }

  /** Called inside the solver loop. Copies and returns. */
  readonly contact=(c:Readonly<BodyContact>)=>{
    const core=c.part==='core';
    if(c.speed<(core?1.1:1.8))return;
    if(c.kind==='wall'&&this.time-(this.slams.get(c.id)??-Infinity)<SAME_WALL)return;
    let landing=false;
    if(core){
      const body=this.body(c.id,c.family,c.x,c.z);
      // A blast can throw a settled corpse again. That fall counts as new.
      const since=this.time-body.lastCore;
      if(c.first&&this.time-body.guessed<.6)return;
      if(c.kind!=='wall'&&(!body.down||c.speed>3.5&&since>.6))landing=body.down=true;
      else if(since<.12)return;
      body.lastCore=this.time;
    }
    this.push(c.id,c.family,c.kind,core,landing,c.x,c.y,c.z,c.nx,c.nz,c.speed,c.slide,heftOf(c.kg));
  };

  private push(id:number,family:string,kind:BodyContactKind,core:boolean,landing:boolean,x:number,y:number,z:number,
    nx:number,nz:number,speed:number,slide:number,heft:number){
    const rank=(landing?10:core?3:0)+(.3+heft)*speed;
    let slot:Slot;
    if(this.used<SLOTS)slot=this.slots[this.used++];
    else{
      slot=this.slots[0];
      for(const other of this.slots)if(other.rank<slot.rank)slot=other;
      if(slot.rank>=rank)return;
    }
    slot.id=id;slot.family=family;slot.kind=kind;slot.core=core;slot.landing=landing;
    slot.x=x;slot.y=y;slot.z=z;slot.nx=nx;slot.nz=nz;slot.speed=speed;slot.slide=slide;slot.heft=heft;slot.rank=rank;
  }

  /** Follow every waiting corpse, then answer this frame's contacts, heaviest first. */
  update(dt:number,marineX:number,marineZ:number){
    if(dt<=0)return;
    this.time+=dt;
    this.marineX=marineX;
    this.marineZ=marineZ;
    this.skidBudget=this.reduced?2:this.low?4:8;
    for(const [id,at] of this.slams)if(this.time-at>SAME_WALL)this.slams.delete(id);
    for(const [id,at] of this.skids)if(this.time-at>SKID_INTERVAL*4)this.skids.delete(id);
    for(const [id,body] of this.bodies){
      body.age+=dt;
      const place=this.place, found=this.locate(id,place);
      if(found){
        const dx=place.x-body.x,dz=place.z-body.z;
        if(dx*dx+dz*dz>.0004)body.angle=Math.atan2(dz,dx);
        body.x=place.x;body.z=place.z;
      }
      if(body.down){if(!found)this.bodies.delete(id);continue;}
      // A body lost to a pit, or never settled, lands without a sound.
      if(!found||place.below||body.age>5){this.bodies.delete(id);continue;}
      body.grace-=dt;
      if(!place.airborne)body.clock+=dt;
      const heft=heftOf(body.kg);
      if(body.grace>0&&body.clock<lerp(.36,.88,Math.min(1,heft))+(place.solved?SOLVER_GRACE:0))continue;
      body.down=true;body.lastCore=body.guessed=this.time;
      this.push(id,body.family,'deck',true,true,body.x,0,body.z,0,0,body.speed||lerp(2.8,4.2,heft),0,heft);
    }
    if(!this.used)return;
    const order=this.order;
    order.length=0;
    for(let i=0;i<this.used;i++){
      const slot=this.slots[i];
      slot.rank/=1+Math.hypot(slot.x-marineX,slot.z-marineZ)/12;
      let at=order.length;
      order.push(slot);
      while(at>0&&order[at-1].rank<slot.rank){order[at]=order[at-1];at--;}
      order[at]=slot;
    }
    this.used=0;
    this.smoke=this.reduced?6:this.low?11:26;
    this.grit=this.reduced?6:this.low?12:26;
    let sounds=0, limbs=0;
    for(let i=0;i<order.length;i++){
      const slot=order[i], force=clamp(slot.speed/6,.1,1.4);
      if(slot.core||limbs++<3)this.draw(slot,force,order.length-1-i);
      if(slot.core&&slot.landing)this.dip(slot,force,marineX,marineZ);
      if(!this.onImpact||sounds++>=6)continue;
      const cue=this.cue;
      cue.family=slot.family;cue.kind=slot.kind;cue.core=slot.core;cue.landing=slot.landing;
      cue.x=slot.x*UNIT;cue.y=slot.z*UNIT;cue.heft=slot.heft;cue.force=force;cue.slide=slot.slide;
      this.onImpact(cue);
    }
  }

  /** One drop and return. Walls and limbs never move the view. */
  private dip(slot:Slot,force:number,marineX:number,marineZ:number){
    if(slot.heft<CAMERA_HEFT||this.reduced||this.time<this.nextDip)return;
    const near=1-Math.hypot(slot.x-marineX,slot.z-marineZ)/CAMERA_REACH;
    if(near<=.05)return;
    this.nextDip=this.time+CAMERA_REST;
    this.camera.dip(.105*slot.heft*(.5+.5*Math.min(1,force))*Math.min(1,near*1.35));
  }

  private draw(slot:Slot,force:number,waiting:number){
    const body=this.bodies.get(slot.id), heft=slot.heft, calm=this.reduced?.4:1;
    const angle=body?.angle??slot.id*.81;
    if(slot.kind==='wall'){this.wall(slot,force,calm);return;}
    if(!slot.core){
      // A slap lifts one or two flecks. It never earns its own cloud.
      if(slot.speed>2.6&&this.grit-->0)
        this.effects.grit(slot.x,.04,slot.z,Math.cos(angle)*slot.speed*.2,.7,Math.sin(angle)*slot.speed*.2,.045,.3);
      return;
    }
    const full=slot.landing?1:.4;
    if(slot.landing&&slot.kind==='deck'&&slot.family!=='marine'&&body?.root?.userData.motionDeathCue!=='frost')
      this.effects.ichor.print(slot.id,slot.x,slot.z,angle,(1.05+1.45*heft)*(.8+.2*force),(.72+1.08*heft)*(.8+.2*force));
    const drift=clamp(slot.slide/6,0,1), light=heft<.2;
    const share=(want:number,left:number)=>Math.max(0,Math.min(Math.ceil(want*full*(this.low||this.reduced?.5:1)),left-waiting));
    // Heavy: a low closed ring pushed outward. Light: a scuff thrown ahead.
    const puffs=slot.kind==='body'?Math.min(1,this.smoke):share(light?2:4+7*heft,this.smoke);
    this.smoke-=puffs;
    const radius=.14+.42*heft, out=(.9+2.9*heft)*(.6+.4*force)*calm;
    for(let i=0;i<puffs;i++){
      // Ragged front: segments leave at different speeds, so it never closes into a drawn circle.
      const rough=(i*.618+slot.id*.37)%1, push=out*(.68+.52*rough);
      const a=light?angle+(i?.5:-.5):angle+(i+.3+.4*rough)*Math.PI*2/puffs;
      const c=Math.cos(a),s=Math.sin(a), ahead=light?slot.slide*.22*calm:drift*1.6*calm;
      this.effects.dust(slot.x+c*radius,.07+.06*heft,slot.z+s*radius,
        c*push+Math.cos(angle)*ahead,.1,s*push+Math.sin(angle)*ahead,
        (.32+.62*heft)*(.8+.2*force)*(.72+.42*rough),.30+.36*heft,1.1+1.0*heft,.52,light?a:a+Math.PI/2);
    }
    const chips=share(2+7*heft,this.grit);
    this.grit-=chips;
    for(let i=0;i<chips;i++){
      // Golden-angle spread, folded toward the slide as the body carries speed.
      const spread=((i*2.39996+slot.id*.81)%(Math.PI*2)-Math.PI)*(1-.68*drift);
      const a=angle+spread, speed=(1+2.6*heft+i*.16)*(.5+.5*force)*calm+slot.slide*.24*calm;
      this.effects.grit(slot.x+Math.cos(a)*radius,.045,slot.z+Math.sin(a)*radius,
        Math.cos(a)*speed,(.65+(i%3)*.28)*(.6+.5*force)*calm,Math.sin(a)*speed,(.032+.022*heft)*(1+(i%3)*.2),.40+.16*heft);
    }
  }

  private wall(slot:Slot,force:number,calm:number){
    if(!slot.core||slot.speed<1.8)return;
    const length=Math.hypot(slot.nx,slot.nz);
    if(length<.2)return;
    const nx=slot.nx/length,nz=slot.nz/length,heft=slot.heft;
    const y=clamp(slot.y,.2,1.5);
    const puffs=Math.min(this.smoke,this.low||this.reduced?2:Math.round(2+3*heft));
    this.smoke-=puffs;
    for(let i=0;i<puffs;i++){
      const side=puffs>1?i/(puffs-1)*2-1:0;
      this.effects.dust(slot.x-nz*side*.3+nx*.12,y+((i*.618)%1-.5)*.5,slot.z+nx*side*.3+nz*.12,
        (-nz*side*(.8+1.4*heft)+nx*.45)*calm,-.35,(nx*side*(.8+1.4*heft)+nz*.45)*calm,
        (.30+.42*heft)*(.8+.2*force),.32+.22*heft,1.1,.72,Math.atan2(nx,-nz));
    }
    if(slot.landing&&heft>=CAMERA_HEFT){
      // Heavy charge arrests also kick a low deck-level dust crescent back from the bulkhead.
      const ring=Math.min(this.smoke,this.low||this.reduced?2:4);
      this.smoke-=ring;
      const baseAngle=Math.atan2(nz,nx);
      for(let i=0;i<ring;i++){
        const spread=ring>1?(i/(ring-1)*2-1)*1.15:0, a=baseAngle+spread;
        const c=Math.cos(a),s=Math.sin(a), push=(1.4+2.1*heft)*(.7+.3*Math.min(1.2,force))*calm;
        this.effects.dust(slot.x+c*.28,.12,slot.z+s*.28,c*push,.16,s*push,
          (.36+.46*heft)*(.85+.15*force),.36+.26*heft,1.25,.58,a+Math.PI/2);
      }
    }
    const chips=Math.min(this.grit,Math.round((2+4*heft)*(this.low||this.reduced?.5:1)));
    this.grit-=chips;
    for(let i=0;i<chips;i++){
      const side=(i%2?1:-1)*(.4+i*.22), speed=(1+heft+force)*calm;
      this.effects.grit(slot.x+nx*.08,y,slot.z+nz*.08,(nx*.7-nz*side)*speed,.5+.2*(i%3),(nz*.7+nx*side)*speed,
        .034+.020*heft,.45);
    }
    if(slot.speed>2.8&&slot.family!=='marine')this.effects.wallPrint(slot.x,y,slot.z,nx,nz,.68+.32*heft);
  }
}
