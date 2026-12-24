import * as T from 'three';
import type {DepthGame} from '../../DepthGame';
import {canOccupyExpedition, canTraverseExpedition, type ExpeditionGeometry} from '../../game/world/expeditionGeometry';
import {wallContact} from '../../game/world/wallContact';
import type {WallSurfaceProbe} from '../wallSurface';
import {MIN_COPLANAR_SEPARATION_M} from '../world/surfaceDepthLayers';
import {hash1} from './core/VfxMotion';
import {DROPS, IchorBatch, MARKS, Print} from './IchorBatch';

type Wall = NonNullable<ReturnType<WallSurfaceProbe['resolve']>>;
const UNIT=32, GRAVITY=21;
// Strictly above DECK_Y_DECAL (0.026) and below DECK_Y_ZONE (0.036) with >=0.005m separation.
const DECK=0.031;
const clamp=T.MathUtils.clamp;

class Mark {
  readonly p=new T.Vector3();
  readonly normal=new T.Vector3();
  kind=Print.Splash;
  length=0; width=0; angle=0; seed=0; age=0; life=0; opacity=0;
  visible=true;
  owner?:T.Mesh;
  instance?:number;
  readonly matrix=new T.Matrix4();
}

class Drop {
  readonly p=new T.Vector3();
  readonly v=new T.Vector3();
  readonly outward=new T.Vector3();
  age=0; life=0; size=0; streak=0; angle=0;
  lands=false;
}

type Track={x:number; z:number; angle:number; age:number; next:number; sliding:boolean};
type Boot={bone:T.Object3D; rest:number; down:boolean; load:number; last:T.Vector3};

/** Renderer-owned traces. Positions and distances are in render metres. */
export class Ichor {
  readonly batch:IchorBatch;
  private readonly marks:Mark[]=[];
  private readonly free=Array.from({length:MARKS},()=>new Mark());
  private readonly drops=Array.from({length:DROPS},()=>new Drop());
  private readonly tracks=new Map<number,Track>();
  private readonly boots:Boot[]=[];
  private readonly point=new T.Vector3();
  private readonly velocity=new T.Vector3();
  private readonly matrix=new T.Matrix4();
  private readonly sphere=new T.Sphere();
  private readonly from={x:0,y:0};
  private readonly to={x:0,y:0};
  private deck?:ExpeditionGeometry;
  private frustum?:T.Frustum;
  private low=false;
  private reduced=false;
  private active=0;
  private moving=false;
  private seedCursor=1;

  constructor(scene:T.Scene,empty:T.Texture){
    this.batch=new IchorBatch(scene,empty);
  }

  bindBoots(root:T.Object3D){
    for(const name of ['footL','footR']){
      const bone=root.getObjectByName(name);
      if(!bone)continue;
      const rest=bone.getWorldPosition(this.point).y-root.position.y;
      this.boots.push({bone,rest,down:false,load:0,last:new T.Vector3()});
    }
  }

  setOptions(low:boolean,reduced:boolean){
    this.low=low;
    this.reduced=reduced;
    while(this.marks.length>this.capacity)this.recycle(this.evict());
    this.active=reduced?0:Math.min(this.active,this.dropLimit);
  }

  setDeck(deck:ExpeditionGeometry,frustum:T.Frustum){
    this.frustum=frustum;
    if(this.deck===deck)return;
    this.deck=deck;
    // Infinite reuses the same nine physical tiles. Retain the overlap in
    // world space and retire the outgoing strip, including its pickup sources.
    for(let i=this.marks.length-1;i>=0;i--){
      const m=this.marks[i];
      if(m.kind===Print.Wall? !this.onDeck(m.p.x,m.p.z) : !this.fits(m.p.x,m.p.z,m.angle,m.length,m.width))
        this.recycle(this.marks.splice(i,1)[0]);
    }
  }

  private onDeck(x:number,z:number){
    const b=this.deck!.bounds;
    return x*UNIT>=b.x && x*UNIT<=b.x+b.width && z*UNIT>=b.y && z*UNIT<=b.y+b.height;
  }

  private visible(p:T.Vector3,radius:number){
    this.sphere.center.copy(p);
    this.sphere.radius=radius;
    return !this.frustum||this.frustum.intersectsSphere(this.sphere);
  }

  private get capacity(){return this.low?112:MARKS;}
  private get dropLimit(){return this.low?40:DROPS;}

  private recycle(m:Mark){
    m.owner=undefined;
    this.free.push(m);
  }

  private evict(){
    let index=0, best=-Infinity;
    for(let i=0;i<this.marks.length;i++){
      const m=this.marks[i];
      // Protect new arrivals briefly. Otherwise, when every slot is a large
      // stain, each fresh bead immediately replaces the one ahead of it.
      const settled=Math.min(1,m.age*.25);
      const detail=m.kind===Print.Beads?.85:m.kind===Print.Skid?.24:0;
      const score=settled+m.age/m.life+(m.visible?0:.72)+detail-(m.kind===Print.Wall?.35:0);
      if(score>best){best=score;index=i;}
    }
    const expired=this.marks[index];
    this.marks.copyWithin(index,index+1);
    this.marks.pop();
    return expired;
  }

  private take(kind:Print,p:T.Vector3,length:number,width:number,angle:number,opacity:number){
    const m=this.marks.length<this.capacity?this.free.pop()!:this.evict();
    m.kind=kind; m.p.copy(p); m.length=length; m.width=width; m.angle=angle;
    m.opacity=opacity; m.age=0; m.seed=hash1(this.seedCursor++)*32; m.owner=undefined; m.visible=true;
    m.life=kind===Print.Boot?9:kind===Print.Beads?45:180;
    this.marks.push(m);
    return m;
  }

  // The enclosing capsule includes all four corners, even on an oblique skid
  // across a concave hull or a narrow cutout. Do this only when writing a mark.
  private fits(x:number,z:number,angle:number,length:number,width:number){
    const dx=Math.cos(angle)*length*.5, dz=Math.sin(angle)*length*.5;
    this.from.x=(x-dx)*UNIT; this.from.y=(z-dz)*UNIT;
    this.to.x=(x+dx)*UNIT; this.to.y=(z+dz)*UNIT;
    return !!this.deck&&canTraverseExpedition(this.deck,this.from,this.to,width*.5*UNIT);
  }

  private stamp(kind:Print,x:number,z:number,angle:number,length:number,width:number,opacity:number){
    const p=this.point.set(x,DECK,z);
    if(!this.visible(p,Math.max(length,width)*.71))return;
    if(!this.fits(x,z,angle,length,width)){
      if(kind===Print.Boot)return;
      if(kind!==Print.Skid)length*=.48;
      width*=.48;
      if(!this.fits(x,z,angle,length,width))return;
    }
    if(kind===Print.Splash||kind===Print.Beads){
      for(let i=this.marks.length-1;i>=0;i--){
        const m=this.marks[i];
        if(m.kind!==kind||m.p.distanceToSquared(p)>.12*Math.max(width,m.width)**2)continue;
        // Deepen repeated hits without rotating an old stain or stacking layers.
        if(m.width>=width*.8){m.age=0;m.opacity=Math.min(.94,m.opacity+.09);return;}
        this.recycle(this.marks.splice(i,1)[0]);
        break;
      }
    }
    this.take(kind,p,length,width,angle,opacity);
  }

  wall(surface:Wall,power:number){
    if(!surface.splashWidth||!this.visible(surface.point,1))return;
    for(const m of this.marks)if(m.owner===surface.mesh&&m.instance===surface.instanceId&&
        m.normal.dot(surface.normal)>.99&&m.p.distanceToSquared(surface.point)<.12){
      m.opacity=.96;
      m.age=Math.min(m.age,4);
      return;
    }
    const scale=clamp(power,.68,1);
    const m=this.take(Print.Wall,surface.point,surface.splashWidth*scale,surface.splashHeight*scale,0,.94);
    m.normal.copy(surface.normal);
    const up=this.velocity.set(0,1,0).projectOnPlane(m.normal).normalize();
    m.p.addScaledVector(m.normal,2*MIN_COPLANAR_SEPARATION_M).addScaledVector(up,-m.width/6);
    m.owner=surface.mesh; m.instance=surface.instanceId;
    this.ownerMatrix(m,m.matrix);
  }

  private ownerMatrix(m:Mark,out:T.Matrix4){
    const owner=m.owner!;
    if(owner instanceof T.InstancedMesh&&m.instance!==undefined){
      owner.getMatrixAt(m.instance,out);
      return out.premultiply(owner.matrixWorld);
    }
    return out.copy(owner.matrixWorld);
  }

  private supported(m:Mark){
    const material=m.owner!.material;
    if(!Array.isArray(material)&&(!material.visible||material.transparent||!material.depthWrite))return false;
    if(m.owner instanceof T.InstancedMesh&&m.instance!==undefined&&m.instance>=m.owner.count)return false;
    for(let node:T.Object3D|null=m.owner!;node;node=node.parent){
      if(!node.visible)return false;
      if(node instanceof T.Scene)return this.ownerMatrix(m,this.matrix).equals(m.matrix);
    }
    return false;
  }

  spray(p:T.Vector3,angle:number,power:number,rebound=false,heavySplash=false){
    if(!this.deck||!this.visible(p,2))return;
    const inset=rebound?.56:.16;
    // Normal hits stamp crisp ~0.85×0.58m splatters (1.25× width); heavy/lethal/shotgun blasts stamp 1.5–1.85m pools.
    const splatLen=heavySplash?Math.min(1.85,1.48*power):Math.min(1.18,0.85*power);
    const splatWid=heavySplash?Math.min(1.32,1.02*power):Math.min(0.82,0.58*power);
    this.stamp(Print.Splash,p.x+Math.cos(angle)*inset,p.z+Math.sin(angle)*inset,angle,splatLen,splatWid,heavySplash?.88:.76);
    const count=this.reduced?3:Math.ceil((this.low?5:10)*power);
    for(let i=0;i<count;i++){
      const lead=i===0, fan=i<3?.28:1.45;
      const r1=hash1(this.seedCursor++), r2=hash1(this.seedCursor++), r3=hash1(this.seedCursor++), r4=hash1(this.seedCursor++);
      const heading=angle+(r1-.5)*(rebound?2.4:fan);
      const speed=(lead?11.5:2.2+r2*8.8)*power*(rebound?.45:1);
      this.launch(p.x,p.y,p.z,heading,speed,lead?1.9:r3*3.0-.5,
        power*(lead?.13:.042+r4*.068),i<3?1.25:.52,lead);
    }
  }

  private launch(x:number,y:number,z:number,angle:number,speed:number,lift:number,size:number,streak:number,lead=false){
    if(!this.deck||this.active>=this.dropLimit)return;
    const d=this.drops[this.active];
    d.p.set(x,y,z);
    d.v.set(Math.cos(angle)*speed,lift,Math.sin(angle)*speed);
    d.size=size; d.streak=streak; d.angle=angle; d.age=0;
    d.life=(lift+Math.sqrt(lift*lift+2*GRAVITY*Math.max(.01,y-DECK)))/GRAVITY;
    this.from.x=x*UNIT; this.from.y=z*UNIT;
    this.to.x=(x+d.v.x*d.life)*UNIT; this.to.y=(z+d.v.z*d.life)*UNIT;
    d.outward.setScalar(0);
    d.lands=canTraverseExpedition(this.deck,this.from,this.to,0);
    if(!d.lands){
      // Only the leading filament earns a wall probe. Stop all other droplets
      // before the obstruction, including when a pit interrupts the lane.
      if(this.reduced||!canOccupyExpedition(this.deck,this.from,0))return;
      if(lead){
        const hit=wallContact(this.deck,this.from,this.to,0);
        d.life=Math.min(d.life,Math.hypot(hit.x-this.from.x,hit.y-this.from.y)/(UNIT*speed));
        d.outward.set(hit.normal.x,0,hit.normal.y);
      }else{
        let clear=0, blocked=d.life;
        for(let i=0;i<5;i++){
          const t=(clear+blocked)*.5;
          this.to.x=(x+d.v.x*t)*UNIT; this.to.y=(z+d.v.z*t)*UNIT;
          if(canTraverseExpedition(this.deck,this.from,this.to,0))clear=t;else blocked=t;
        }
        d.life=clear;
      }
    }
    if(this.reduced)d.age=d.life;
    this.active++;
  }

  private track(id:number,x:number,z:number){
    let t=this.tracks.get(id);
    if(!t){
      t={x,z,angle:0,age:0,next:0,sliding:false};
      this.tracks.set(id,t);
    }
    return t;
  }

  flight(id:number,p:T.Vector3,height:number,f:NonNullable<ReturnType<DepthGame['flight']>>){
    if(!this.visible(p,2))return;
    const t=this.track(id,p.x,p.z);
    const distance=Math.hypot(p.x-t.x,p.z-t.z);
    t.age=0; t.angle=f.angle; t.sliding=false;
    t.x=p.x; t.z=p.z;
    if(this.reduced||f.speed<540||f.age>f.duration*.92)return;
    t.next-=distance;
    if(t.next>0)return;
    t.next=(this.low?1.14:.76)+hash1(this.seedCursor++)*.65;
    this.launch(p.x,height,p.z,f.angle+(hash1(this.seedCursor++)-.5)*1.12,1.8,-1.7,.07+hash1(this.seedCursor++)*.075,.76);
  }

  /** A body's first wet contact. Its skid starts here. */
  print(id:number,x:number,z:number,angle:number,length:number,width:number){
    const t=this.track(id,x,z);
    t.x=x; t.z=z; t.age=0; t.sliding=true; t.angle=angle;
    this.stamp(Print.Splash,x,z,angle,length,width,.88);
  }

  slide(id:number,p:T.Vector3,contact:boolean,width:number){
    const t=this.track(id,p.x,p.z);
    t.age=0;
    if(!contact||!t.sliding){
      t.sliding=contact;
      t.x=p.x; t.z=p.z;
      return;
    }
    const dx=p.x-t.x,dz=p.z-t.z, distance=Math.hypot(dx,dz);
    if(distance<.14)return;
    if(distance<1.6){
      const angle=Math.atan2(dz,dx);
      this.stamp(Print.Skid,(p.x+t.x)*.5,(p.z+t.z)*.5,angle,distance+.17,width,.81);
      t.angle=angle;
    }
    t.x=p.x; t.z=p.z;
  }

  steps(dt:number,moving:boolean,angle:number){
    if(!this.marks.length&&!this.boots.some(b=>b.load>0))return;
    for(const boot of this.boots){
      boot.load=Math.max(0,boot.load-dt*.063);
      if(!moving){boot.down=false;continue;}
      const p=boot.bone.getWorldPosition(this.point);
      if(p.y>boot.rest+.09){boot.down=false;continue;}
      if(boot.down||p.y>boot.rest+.045)continue;
      boot.down=true;
      if(boot.last.distanceToSquared(p)<.12)continue;
      boot.last.copy(p);
      if(!this.fits(p.x,p.z,angle,.52,.30))continue;
      for(const m of this.marks){
        if(m.kind===Print.Wall||m.kind===Print.Boot||m.age>24)continue;
        const x=p.x-m.p.x,z=p.z-m.p.z;
        if(Math.abs(x)+Math.abs(z)>m.length+m.width+.4)continue;
        const c=Math.cos(m.angle),s=Math.sin(m.angle);
        if(((x*c+z*s)/(.16+m.length*.32))**2+((z*c-x*s)/(.12+m.width*.31))**2<=1)
          boot.load=Math.max(boot.load,Math.min(1,m.width*1.65)*(1-m.age/30));
      }
      if(boot.load<.13)continue;
      this.take(Print.Boot,p.setY(DECK),.52,.30,angle,boot.load);
      boot.load*=.73;
    }
  }

  update(dt:number,camera:T.Camera,probe:WallSurfaceProbe,world:T.Object3D|undefined,allowProbe:boolean){
    this.moving=false;
    for(const [id,t] of this.tracks)if((t.age+=dt)>.5)this.tracks.delete(id);
    for(let i=this.active-1;i>=0;i--){
      const d=this.drops[i];
      d.age+=dt;
      if(d.age<d.life)continue;
      const p=this.point.copy(d.p).addScaledVector(d.v,d.life);
      p.y-=.5*GRAVITY*d.life*d.life;
      if(d.lands){
        this.stamp(Print.Beads,p.x,p.z,d.angle,d.size*(3+d.streak*4),d.size*2.35,.86);
      }else if(world&&allowProbe&&p.y>.37&&p.y<1.32&&d.outward.lengthSq()>.5&&this.visible(p,1)){
        const wall=probe.resolve(world,p,d.outward,0,true);
        if(wall)this.wall(wall,d.size*5.6);
        allowProbe=false;
      }
      this.drops[i]=this.drops[--this.active];this.drops[this.active]=d;
    }
    let live=0;
    for(const m of this.marks){
      m.age+=dt;
      if(this.reduced&&m.kind===Print.Wall)m.age=Math.max(4,m.age);
      if(m.age>=m.life||m.owner&&!this.supported(m)){
        this.recycle(m);continue;
      }
      this.marks[live++]=m;
      m.visible=this.visible(m.p,Math.max(m.length,m.width)*.71);
      if(!m.visible)continue;
      const fade=1-T.MathUtils.smoothstep(m.age,m.life*.57,m.life);
      this.moving||=m.kind===Print.Boot||m.kind===Print.Wall&&m.age<4;
      this.batch.add(m.kind,m.p,m.length,m.width,m.angle,m.seed,m.age,m.opacity*fade,m.normal,camera);
    }
    this.marks.length=live;
    for(let i=0;i<this.active;i++){
      const d=this.drops[i];
      const p=this.point.copy(d.p).addScaledVector(d.v,d.age);
      p.y-=.5*GRAVITY*d.age*d.age;
      if(!this.visible(p,1))continue;
      const v=this.velocity.copy(d.v); v.y-=GRAVITY*d.age;
      const length=Math.min(d.age,d.life-d.age,.078)*v.length()*d.streak+d.size;
      this.batch.add(Print.Stream,p,length,d.size,0,0,0,.95,v,camera);
    }
    this.batch.flush();
  }

  get hasMotion(){return this.active>0||this.moving;}
  clear(){
    for(const m of this.marks)this.recycle(m);
    this.marks.length=this.active=0;
    this.tracks.clear();
    this.moving=false;
    this.deck=undefined;
    for(const b of this.boots){b.load=0;b.down=false;b.last.setScalar(0);}
    this.batch.flush();
  }
}
