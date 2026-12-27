import {fitSkinBounds} from './ActorSkeletonScheduling';
import {LooseParts} from './damage/LooseParts';
import type {InfiniteWorld} from './world/InfiniteWorld';
import {isAnatomicalBone} from './motion/AnatomicalFrost';
import {getStaticColliderParts} from './StaticColliderParts';
import SIMD, {type Collider, type ColliderDesc, type ImpulseJoint, type RevoluteImpulseJoint, type RigidBody, type World} from '@dimforge/rapier3d-simd-compat';
import * as T from 'three';
import type {ActorModel} from './models';
import type {RoomTemplate} from '../game/roguelike/types';
import {BODY_GRAVITY, WEAPON_IMPULSE, bodyClass, type BodyClass, type BodyContact, type BodyContactListener} from './physics/bodyTypes';
import {bodyPlan, distributeMass, type BodyPlan, type PartRole, type PartSpec} from './physics/bodyPlans';
import {PartPoints, bindHinge, fitPart, partCollider, restingSkinFloor, stubShape, type PartShape} from './physics/bodyShapes';
import {hinge, holdBall, holdHinge, limitBall} from './physics/bodyJoints';

let ready=false,initializing:Promise<void>|undefined;
let RAPIER=SIMD;
export function initDeathPhysics(){
 return initializing??=initializeEngine();
}

async function initializeEngine(){
 try{
  await SIMD.init();
 }catch(error){
  // Keep the existing scalar solver available to browsers without Wasm SIMD.
  if(!(error instanceof WebAssembly.CompileError))throw error;
  const fallback=await import('@dimforge/rapier3d-compat');
  await fallback.init();
  // Same Rapier version and API. Private handles belong to separate
  // packages, so select the whole module before creating any worlds.
  RAPIER=fallback.default as unknown as typeof SIMD;
 }
 ready=true;
}
const PHYSICS_BUDGET_MS={high:1.5,low:1.0};
// Limbs meet only the room. One core per body also meets other cores, alive in
// the solver or settled, so corpses heap up without limbs tangling.
// Room geometry is one big triangle mesh. Over plain deck a flat slab stands in
// for it, at a fraction of the cost. Walls, props, steps and pits still use it.
const SLAB_GROUPS=0x00080006,SMOOTH_GROUPS=0x00020008,SMOOTH_CORE_GROUPS=0x0006000c,CELL=.5,FLAT=.025;
const GROUPS=0x00020001,CORE_GROUPS=0x00060005,PILE_GROUPS=0x00040004,STATIC_GROUPS=0x00010002;
const STEP=1/120,SOLVER_ITERATIONS=4;
// Round elapsed presentation time to the nearest physics tick. Starting
// exactly on the boundary makes 8.3 / 8.4 ms callbacks alternate between
// no movement and two solves. Keep the fractional remainder across frames.
const INITIAL_PHASE=STEP/2;
/** Fully articulated bodies. Older ones keep falling as one welded shape. */
export const RAGDOLL_BUDGET={high:7,low:4} as const;
const WELDED_BUDGET={high:3,low:2} as const;
const BODY_BUDGET={high:50,low:24} as const;
/** A heavy body still on its haunches. Frozen now, it would sit there for good. */
const upright=(r:RagdollRecord)=>r.clock<1.3&&(r.kg>80&&r.rise>.4||r.kg>150&&r.landed<0);
const CROWD={high:30,low:12} as const,ADMISSIONS={high:4,low:2} as const;
/** Resting damping of heavy flesh. Limbs shed momentum faster than the trunk. */
const LIMP=2.60,CORE_LINEAR_DAMP=.85,LIMB_LINEAR_DAMP=1.10,CORE_ANGULAR_DAMP=1.20;
const MAX_CONTACTS=8,CONTACT_GAP=.14;
/** How far each part is thrown about by the launch that carries the body. */
const TRAIL:Record<PartRole,number>={core:0,spine:.25,sac:.7,head:.8,upper:.65,lower:1};
/** Read only by presentation; supplied from the last living status snapshot. */
export type DeathCue='none'|'frost'|'burn'|'arc'|'acid';
/** Authored seconds shown before physics takes over a pose that is still moving. */
const LEAD:Record<DeathCue,number>={none:0,arc:0,frost:.24,burn:.14,acid:.12};
const ELEMENT_LEAD=.415;

/** Where and how hard the killing shot landed, from the accepted receipt. */
export type DeathHit=Readonly<{
 x:number;z:number;angle:number;weapon?:string;pellets?:number;
 sourceX?:number;sourceZ?:number;impulse?:number;upward?:number;
 precision?:boolean;plateBroken?:boolean;exposedHit?:boolean;crit?:boolean;
}>;
/** What is left of a native launch. Velocity in metres per second. */
export type DeathFlight=Readonly<{seconds:number;vx:number;vz:number}>;

type BonePose={bone:T.Bone;position:T.Vector3;rotation:T.Quaternion;scale:T.Vector3;auto:boolean};
type Part={
 bone:T.Bone;role:PartRole;body:RigidBody;collider:Collider;shape:PartShape;cloud:Float32Array;bindLinear:T.Matrix4;
 mass:number;inertia:number;parent?:Part;anchor:T.Vector3;joint?:ImpulseJoint;hinged:boolean;release:number;held:boolean;curl:number;frame?:T.Quaternion;twist:number;swing:number;
 /** Displayed transform. Joints hold exactly here even if the solver drifts. */
 at:T.Vector3;turn:T.Quaternion;
 low:number;reach:number;
 /** How far the skin has sunk into real deck, which a thin shell of triangles cannot push back. */
 deep:number;cellX:number;cellZ:number;smooth:boolean;
 vx:number;vy:number;vz:number;wx:number;wy:number;wz:number;quietUntil:number;probed:number;
};
type PoseNode={node:T.Object3D;part:Part|undefined};
type Support={leg?:Part;part:Part;at:T.Vector3;force:number;until:number;damping:number};
type Carriage={flying:boolean;seen:boolean;seconds:number;vx:number;vz:number;x:number;z:number;fromX:number;fromZ:number;nx:number;nz:number;moved:boolean;idle:number};
type RagdollRecord={
 id:number;family:string;model:ActorModel;cue:DeathCue;plan:BodyPlan;kind:BodyClass;kg:number;
 parts:Part[];core?:Part;hierarchy:PoseNode[];joints:ImpulseJoint[];supports:Support[];carriage?:Carriage;poses:BonePose[];
 age:number;clock:number;pulse:number;energy:number;landed:number;sink:number;held:number;damping:number;still:number;first:boolean;welded:boolean;whole:boolean;sunk:number;pending?:DeathFlight;
 /** Highest the trunk has been, whether the one rebound is spent, and where the body leans once its arms go. */
 peak:number;bounced:boolean;rise:number;lean:T.Vector2;trunk?:readonly [Part,Part];
 quiet:number;
 /** Age at which a blast last threw this corpse again. Time limits run from here. */
 woken:number;
 settled:boolean;falling:boolean;piled:boolean;proxy?:Collider;fallSpeed:number;lowestY?:number;
 coreHeight:number;support:T.Vector3;supportLift:number;rootPosition:T.Vector3;anchor:T.Vector3;anchorOffset:T.Vector2;
};
type Track={bone:T.Bone;at:T.Vector3;turn:T.Quaternion;velocity:T.Vector3;spin:T.Vector3};
type AuthoredDeath={flight?:DeathFlight;hold?:boolean;id:number;model:ActorModel;family:string;velocity:{x:number;z:number};cue:DeathCue;hit?:DeathHit;age:number;duration:number;lead:number;sunk:number;poses:BonePose[];tracks:Track[];rootPosition:T.Vector3;anchor:T.Vector3};
type Room=Pick<RoomTemplate,'width'|'height'|'obstacles'|'boundary'|'voids'>;

const UP=new T.Vector3(0,1,0),RIGHT=new T.Vector3(1,0,0),IDENTITY=new T.Quaternion();
const bare=(name:string)=>name.replaceAll('.','');

/** Presentation-only world. Never fed back into combat, navigation or mutation state. */
export class DeathRagdolls {
 /** Presentation feedback for solved body contacts. Never read by gameplay. */
 onContact?:BodyContactListener;
 /** Keep the collapse and drop the flinging. Set by the renderer every frame. */
 reduced=false;
 private world:World|undefined;
 private pieces?: LooseParts;
 scatter(mesh:T.Mesh,velocity:T.Vector3,spin:T.Vector3) {
  return this.pieces?.add(mesh,velocity,spin,this.tier==='low') ?? false;
 }
 private records=new Map<number,RagdollRecord>();
 private authored=new Map<number,AuthoredDeath>();
 private tier:'high'|'low'='high';private accumulator=INITIAL_PHASE;
 private inverse=new T.Matrix4();private rigidWorld=new T.Matrix4();
 private stepEstimateMs=0;private elapsedMs=0;private physicsMs=0;private starts=0;private steps=0;private overflow=0;private subDeckRecoveries=0;
 private physicsVelocity={x:0,y:0,z:0};
 private physicsPosition={x:0,y:0,z:0};
 private physicsRotation={x:0,y:0,z:0,w:1};
 private readonly bounds=new T.Box3();
 private readonly point=new T.Vector3();
 private readonly axis=new T.Vector3();
 private readonly spinQ=new T.Quaternion();
 private admissionCap?:number;
 setAdmissions(count?:number){this.admissionCap=count===undefined?undefined:Math.max(1,Math.floor(count));}
 private get maxAdmissions(){return this.admissionCap??ADMISSIONS[this.tier];}
 setQuality(tier:'high'|'low'){
  this.tier=tier;this.pieces?.trim(tier==='low');
  this.makeRoom(0,0);
  for(const [id,death] of this.authored){
   if(this.authored.size<=RAGDOLL_BUDGET[tier])break;
   this.authored.delete(id);if(death.hold)this.waiting--;
   this.settleWithoutPhysics(id,death);
  }
 }
 private statics:Collider[]=[];
 /** Rapier's continuous sweep still visits a fixed collider after it has been
  * removed, and panics. While bodies may move, switch fixed shapes off and use
  * them again instead. */
 private readonly spares:Collider[]=[];
 private slab=false;private readonly flat=new Map<number,boolean>();
 private fallLimit=-32;
 private supportRay=new RAPIER.Ray({x:0,y:0,z:0},{x:0,y:-1,z:0});
 private collisionMaterial=new T.MeshBasicMaterial({side:T.DoubleSide});
 setRoom(room:Room,world?:T.Object3D,stream?:InfiniteWorld){
  this.dispose();if(!ready)return;
  this.world=new RAPIER.World({x:0,y:-BODY_GRAVITY,z:0});this.world.integrationParameters.numSolverIterations=SOLVER_ITERATIONS;
  this.pieces=new LooseParts(this.world,RAPIER,GROUPS);
  if(stream){this.refreshDeck(stream);return;}
  if(world){this.refreshStatic(world);return;}
  // Compatibility proxy only. Without rendered geometry furniture heights are
  // unknown, so do not fabricate them. Polygon voids remain floor holes.
  const group=new T.Group(),boundary=room.boundary??[{x:0,y:0},{x:room.width,y:0},{x:room.width,y:room.height},{x:0,y:room.height}];
  const shape=new T.Shape(boundary.map(p=>new T.Vector2(p.x/32,-p.y/32)));
  for(const hole of room.voids??[])shape.holes.push(new T.Path(hole.map(p=>new T.Vector2(p.x/32,-p.y/32))));
  const floor=new T.Mesh(new T.ShapeGeometry(shape),this.collisionMaterial);floor.rotation.x=-Math.PI/2;group.add(floor);
  for(let i=0;i<boundary.length;i++){
   const a=boundary[i],b=boundary[(i+1)%boundary.length],dx=(b.x-a.x)/32,dz=(b.y-a.y)/32;
   const mesh=new T.Mesh(new T.BoxGeometry(Math.hypot(dx,dz),3,.24),this.collisionMaterial);
   mesh.position.set((a.x+b.x)/64,1.5,(a.y+b.y)/64);mesh.rotation.y=-Math.atan2(dz,dx);group.add(mesh);
  }
  this.refreshStatic(group);group.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();});
 }
 /** Move the one flat slab and fitted machinery proxies. Preserve every
  * dynamic body, in-flight death and settled pose across tile recycling. */
 refreshDeck(deck:InfiniteWorld){
  const world=this.world;if(!world)return;
  this.slab=false;let used=0;
  const box=(x:number,y:number,z:number,w:number,h:number,d:number)=>{
   const old=this.statics[used++];
   if(old){old.setShape(new RAPIER.Cuboid(w/2,h/2,d/2));old.setTranslation({x,y,z});old.setRotation(IDENTITY);old.setCollisionGroups(STATIC_GROUPS);old.setFriction(.8);old.setEnabled(true);return;}
   const shape=RAPIER.ColliderDesc.cuboid(w/2,h/2,d/2).setTranslation(x,y,z);
   this.statics.push(world.createCollider(shape.setCollisionGroups(STATIC_GROUPS).setFriction(.8)));
  };
  const first=deck.tiles[0],last=deck.tiles[deck.tiles.length-1];
  const w=(last.x-first.x+last.template.width)/32,d=(last.y-first.y+last.template.height)/32;
  box(first.x/32+w/2,-.12,first.y/32+d/2,w,.24,d);
  for(const {bounds:{min,max}} of deck.cover){
   box((min.x+max.x)/2,(min.y+max.y)/2,(min.z+max.z)/2,max.x-min.x,max.y-min.y,max.z-min.z);
  }
  while(used<this.statics.length)this.statics[used++].setEnabled(false);
  const timestep=world.timestep;world.timestep=0;world.step();world.timestep=timestep;
 }
 /** Replace static triangles only. Existing ragdolls and their poses survive. */
 refreshStatic(world:T.Object3D){
  if(!this.world)return;
  let used=0;
  const put=(desc:ColliderDesc,groups:number)=>{
   const old=this.statics[used++];
   if(old){old.setShape(desc.shape);old.setTranslation(desc.translation);old.setRotation(desc.rotation);old.setCollisionGroups(groups);old.setFriction(.8);old.setEnabled(true);}
   else this.statics.push(this.world!.createCollider(desc.setCollisionGroups(groups).setFriction(.8)));
  };
  this.flat.clear();this.slab=true;
  put(RAPIER.ColliderDesc.cuboid(500,.5,500).setTranslation(0,-.5,0),SLAB_GROUPS);
  this.fallLimit=-32;world.updateWorldMatrix(true,true);const partMatrix=new T.Matrix4();
  // Room materials often span the entire deck. Separate broad-phase boxes
  // make every falling limb visit dozens of unrelated triangle trees. Fit
  // each original part first, then let Rapier index the room as one surface.
  const surfaces:{position:T.BufferAttribute|T.InterleavedBufferAttribute;index:T.BufferAttribute|null;count:number}[]=[];
  let vertexCount=0,indexCount=0;
  world.traverseVisible(o=>{
   if(!(o instanceof T.Mesh)||o instanceof T.SkinnedMesh||o.userData.ragdollCollision===false)return;
   const materials=Array.isArray(o.material)?o.material:[o.material];
   if(materials.every(m=>!m.visible||(m.transparent&&m.opacity<.5)))return;
   const add=(geometry:T.BufferGeometry,matrix:T.Matrix4)=>{
    let g=geometry.clone();
    const rawPos=g.getAttribute('position');
    if(rawPos&&(rawPos.normalized||!(rawPos instanceof T.BufferAttribute)||!(rawPos.array instanceof Float32Array))){
     const unquantized=new Float32Array(rawPos.count*3);
     for(let i=0,v=0;i<rawPos.count;i++){unquantized[v++]=rawPos.getX(i);unquantized[v++]=rawPos.getY(i);unquantized[v++]=rawPos.getZ(i);}
     g.setAttribute('position',new T.BufferAttribute(unquantized,3));
    }
    g.deleteAttribute('normal');g.deleteAttribute('tangent');
    g.applyMatrix4(matrix);g.computeBoundingBox();
    this.fallLimit=Math.min(this.fallLimit,g.boundingBox!.min.y-32);
    const size=g.boundingBox!.getSize(new T.Vector3());
    // Dense standalone equipment gets a fitted finite-height proxy. Broad deck
    // meshes keep triangles so authored concave cutouts remain open.
    if((g.index?.count??g.getAttribute('position')?.count??0)>12288&&size.x<8&&size.z<8&&size.y>.15){
     const center=g.boundingBox!.getCenter(new T.Vector3());g.dispose();g=new T.BoxGeometry(size.x,size.y,size.z).translate(center.x,center.y,center.z);
    }
    const position=g.getAttribute('position'),index=g.index;
    const count=index?.count??position?.count??0;
    if(position&&count>=3){
     // Never join an incomplete triangle to the following part.
     const complete=count-count%3;
     surfaces.push({position,index,count:complete});
     vertexCount+=position.count;indexCount+=complete;
    }
    g.dispose();
   };
   const parts=getStaticColliderParts(o);
   if(parts){for(const part of parts)add(part.geometry,partMatrix.multiplyMatrices(o.matrixWorld,part.matrix));}
   else if(o instanceof T.InstancedMesh){for(let i=0;i<o.count;i++){o.getMatrixAt(i,partMatrix);add(o.geometry,partMatrix.premultiply(o.matrixWorld));}}else add(o.geometry,o.matrixWorld);
  });
  if(indexCount){
   const vertices=new Float32Array(vertexCount*3),indices=new Uint32Array(indexCount);
   let base=0,offset=0;
   for(const {position,index,count} of surfaces){
    if(position instanceof T.BufferAttribute && position.array instanceof Float32Array && position.itemSize===3){
     vertices.set(position.array,base*3);
    }else{
     for(let i=0,v=base*3;i<position.count;i++){
      vertices[v++]=position.getX(i);vertices[v++]=position.getY(i);vertices[v++]=position.getZ(i);
     }
    }
    for(let i=0;i<count;i++)indices[offset++]=base+(index?index.getX(i):i);
    base+=position.count;
   }
   put(RAPIER.ColliderDesc.trimesh(vertices,indices),STATIC_GROUPS);
  }
  while(used<this.statics.length)this.statics[used++].setEnabled(false);
  // Rapier 0.20 scene queries share the simulation broad phase. Publish changed
  // statics with a zero-duration step, without advancing existing bodies.
  const timestep=this.world.timestep;this.world.timestep=0;this.world.step();this.world.timestep=timestep;
  for(const r of this.records.values())if(r.settled)this.drop(r);
 }
 /** Take over a dying actor. A live launch makes the body airborne from this
  * frame; otherwise it stands on failing legs in the pose it was shot in. */
 add(id:number,model:ActorModel,family:string,velocity:{x:number;z:number},cue:DeathCue=model.root.userData.motionDeathCue??'none',options:{hit?:DeathHit;flight?:DeathFlight}={}){
  if(!this.world||this.records.has(id)||this.authored.has(id))return false;
  const {hit,flight}=options;
  if(!flight&&model.poseDeath){
   const held=!!model.elementalHold?.(),lead=held?ELEMENT_LEAD:LEAD[cue];
   if(lead>0){
    const poses=this.capturePoses(model);
    for(const pose of poses)pose.bone.matrixAutoUpdate=true;
    const duration=model.poseDeath(cue,0);
    if(duration>0){
     const bones=this.simulatedBones(model,family,cue),sunk=model.root.userData.deathLift??0,rootPosition=model.root.position.clone();
     model.root.userData.deathLift=0;model.root.position.y-=sunk;
     this.authored.set(id,{id,model,family,velocity,cue,hit,flight,age:0,duration,lead:Math.min(lead,duration),sunk,poses,rootPosition,anchor:rootPosition.clone(),
      tracks:bones.map(({bone})=>({bone,at:new T.Vector3(),turn:new T.Quaternion(),velocity:new T.Vector3(),spin:new T.Vector3()}))});
     return true;
    }
    for(const pose of poses)pose.bone.matrixAutoUpdate=pose.auto;
   }
  }
  const poses=this.capturePoses(model);
  model.freeze?.();
  // Building a body is the costly part. A mass kill spreads it over frames and
  // the rest wait in the pose they were shot in.
  if(this.admitted>=this.maxAdmissions||this.waiting||this.crowd){
   const sunk=model.root.userData.deathLift??0,rootPosition=model.root.position.clone();
   model.root.userData.deathLift=0;model.root.position.y-=sunk;
   this.authored.set(id,{id,model,family,velocity,cue,hit,flight,hold:true,age:0,duration:1,lead:0,sunk,poses,tracks:[],rootPosition,anchor:rootPosition.clone()});
   this.waiting++;
   return true;
  }
  return this.begin(id,model,family,velocity,cue,hit,flight,poses);
 }
 private admitted=0;private waiting=0;private crowd=false;private places:number=ADMISSIONS.high;
 private begin(id:number,model:ActorModel,family:string,velocity:{x:number;z:number},cue:DeathCue,hit:DeathHit|undefined,flight:DeathFlight|undefined,poses:BonePose[]):boolean{
  const record=this.blank(id,model,family,cue,poses,model.root.position.clone());
  if(!this.embody(record,true,true))return false;
  this.admitted++;
  this.records.set(id,record);this.starts++;
  // The launch may be held for a few frames by the impact pause. The body takes
  // the blow standing and leaves the deck with the native motion.
  this.seedLean(record,velocity);
  this.brace(record,hit);
  if(flight)record.pending=flight;
  else if(!hit){this.push(record,velocity);if(record.whole&&record.kg<=45)this.tumbleLight(record,record.lean.x,record.lean.y,0,55);}
  if(hit)this.strike(record,hit);
  if(cue==='frost'&&!flight)this.shatter(record);
  this.measureEnergy(record);
  return true;
 }
 private capturePoses(model:ActorModel):BonePose[]{
  const poses:BonePose[]=[];
  model.root.traverse(o=>{if(o instanceof T.Bone)poses.push({bone:o,position:o.position.clone(),rotation:o.quaternion.clone(),scale:o.scale.clone(),auto:o.matrixAutoUpdate});});
  return poses;
 }
 private blank(id:number,model:ActorModel,family:string,cue:DeathCue,poses:BonePose[],rootPosition:T.Vector3):RagdollRecord{
  const kind=model.bodyClass??bodyClass(family);
  return {id,family,model,cue,plan:bodyPlan(family),kind,kg:kind.kg,parts:[],hierarchy:[],joints:[],supports:[],poses,age:0,clock:0,pulse:0,energy:0,landed:-1,sink:0,held:0,damping:0,still:0,first:false,welded:false,whole:cue!=='frost',sunk:0,quiet:0,woken:0,peak:0,bounced:false,rise:0,lean:new T.Vector2(),
   settled:false,falling:false,piled:false,fallSpeed:0,coreHeight:0,support:new T.Vector3(),supportLift:.25,rootPosition,anchor:rootPosition.clone(),anchorOffset:new T.Vector2()};
 }
 /** Frost breaks along its own rigid islands. Everything else follows the plan. */
 private simulatedBones(model:ActorModel,family:string,cue:DeathCue,leanOverride=false):{bone:T.Bone;spec:PartSpec}[]{
  const found=new Map<string,T.Bone>(),out:{bone:T.Bone;spec:PartSpec}[]=[],plan=bodyPlan(family);
  // In a crowd nobody can follow single shins, so they ride with the thigh.
  const lean=leanOverride||this.tier==='low'||this.load().parts>26;
  model.root.traverse(o=>{if(o instanceof T.Bone&&!found.has(bare(o.name)))found.set(bare(o.name),o);});
  if(cue!=='frost')for(const spec of plan.parts){
   const bone=found.get(spec.bone);
   if(bone&&!(spec.fine&&lean&&family!=='marine'))out.push({bone,spec});
  }
  if(out.length>2)return out;
  out.length=0;
  const roles=new Map(plan.parts.map(spec=>[spec.bone,spec]));
  for(const [name,bone]of found)if(isAnatomicalBone(bone.name,family)&&out.length<20)out.push({bone,spec:roles.get(name)??{bone:name,role:out.length?'lower':'core',hull:true}});
  return out;
 }
 /** Build bodies and joints around the current world pose of the skeleton. */
 private embody(r:RagdollRecord,admit:boolean,brace=false,leanOverride=false):boolean{
  const world=this.world!,{model,family}=r;
  model.root.updateMatrixWorld(true);
  const bones=this.simulatedBones(model,family,r.cue,leanOverride);
  if(bones.length<3)return false;
  if(admit&&!this.makeRoom(bones.length,1)){this.overflow++;return false;}
  const points=new PartPoints(model.root,new Set(bones.map(b=>b.bone)));
  // The authored stance can press a claw into the deck. Lift it out once, so
  // the solver never has to eject it.
  const lift=this.clearDeck(r,points.lowest);
  if(admit)r.sunk=lift+(model.root.userData.deathLift??0);
  model.root.userData.deathLift=0;
  const entries:{bone:T.Bone;spec:PartSpec;shape:PartShape;origin:T.Vector3;turn:T.Quaternion}[]=[],scale=new T.Vector3();
  for(const {bone,spec}of bones){
   const origin=new T.Vector3(),turn=new T.Quaternion();
   bone.matrixWorld.decompose(origin,turn,scale);turn.normalize();origin.y-=lift;
   const shape=fitPart(points.of(bone),origin,!!spec.hull||spec.role!=='upper'&&spec.role!=='lower');
   // Severed and unskinned bones leave no collider to prop the torso up.
   if(!shape&&(entries.length||points.any))continue;
   origin.y+=lift;entries.push({bone,spec,shape:shape??stubShape(),origin,turn});
  }
  if(entries.length<2)return false;
  const masses=distributeMass(r.kg,entries.map(e=>e.spec.role),entries.map(e=>e.shape.volume));
  const byName=new Map<string,Part>(),{kind}=r;
  let core=0;entries.forEach((e,i)=>{if((e.spec.role==='core'||e.spec.role==='spine')&&masses[i]>masses[core])core=i;});
  entries.forEach(({bone,spec,shape,origin},i)=>{
   const limb=spec.role==='upper'||spec.role==='lower',main=i===core;
   const desc=RAPIER.RigidBodyDesc.dynamic().setTranslation(origin.x,origin.y,origin.z).setLinearDamping(limb?LIMB_LINEAR_DAMP:CORE_LINEAR_DAMP).setAngularDamping(limb?LIMP:CORE_ANGULAR_DAMP);
   const body=world.createRigidBody(desc);
   const rest=this.reduced?0:limb?(r.kg<50?Math.min(.05,kind.restitution):0):r.kg>=190?0:Math.min(.05,kind.restitution);
   const collider=world.createCollider(partCollider(RAPIER,shape).setMass(masses[i]).setCollisionGroups(main?CORE_GROUPS:GROUPS)
    .setFriction(limb?.88:.95).setRestitution(rest).setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Min),body);
   const part:Part={bone,role:spec.role,body,collider,shape,cloud:shape.points,bindLinear:bone.matrixWorld.clone().setPosition(0,0,0),mass:masses[i],
    inertia:masses[i]*Math.max(4e-4,shape.tip.lengthSq()*.16),anchor:new T.Vector3(),hinged:false,release:0,held:false,curl:0,twist:0,swing:0,at:origin.clone(),turn:new T.Quaternion(),
    low:Infinity,reach:shape.tip.length(),deep:0,cellX:0,cellZ:0,smooth:false,vx:0,vy:0,vz:0,wx:0,wy:0,wz:0,quietUntil:0,probed:0};
   bone.matrixAutoUpdate=false;
   if(main)r.core=part;
   if(i){
    // A severed link hands its child to the nearest part that is still there.
    let name=spec.parent,parent=name===undefined?undefined:byName.get(name);
    while(!parent&&name!==undefined){name=r.plan.parts.find(p=>p.bone===name)?.parent;parent=name===undefined?undefined:byName.get(name);}
    if(!parent&&r.whole){let scene=bone.parent;while(scene&&!parent){parent=byName.get(bare(scene.name));scene=scene.parent;}}
    part.parent=parent??r.parts[0];
    part.anchor.subVectors(part.at,part.parent.at);
   }
   r.parts.push(part);byName.set(spec.bone,part);
  });
  r.parts.forEach((part,i)=>{
   const parent=part.parent;if(!parent)return;
   const spec=entries[i].spec,a=parent.body,b=part.body;
   if(!r.whole){
    // Ice is one brittle piece until it lands.
    const joint=world.createImpulseJoint(RAPIER.JointData.fixed(part.anchor,IDENTITY,{x:0,y:0,z:0},IDENTITY),a,b,true);
    joint.setContactsEnabled(false);part.joint=joint;r.joints.push(joint);return;
   }
   if(spec.flex&&parent.parent){
    const key=family+':'+spec.bone,local=bindHinge(key,model.root,parent.bone,part.bone);
    const bend=hinge(part.anchor,part.shape.tip,local?.clone().applyQuaternion(entries[r.parts.indexOf(parent)].turn),spec.flex);
    const joint=world.createImpulseJoint(RAPIER.JointData.revolute(part.anchor,{x:0,y:0,z:0},bend.axis),a,b,true) as RevoluteImpulseJoint;
    const frame=new T.Quaternion().setFromUnitVectors(RIGHT,bend.axis);
    joint.setFrameX1(frame);joint.setFrameX2(frame);
    joint.setLimits(bend.min,bend.max);part.hinged=true;part.joint=joint;
    part.curl=Math.min(bend.max*.8,r.plan.curl);
   }else{
    part.frame=new T.Quaternion().setFromUnitVectors(RIGHT,this.axis.copy(part.shape.tip).normalize());
    part.twist=spec.twist??.3;part.swing=spec.swing??.6;this.ball(part);
   }
   part.joint!.setContactsEnabled(false);r.joints.push(part.joint!);
   if(!brace)this.relax(r,part);
  });
  const byBone=new Map(r.parts.map(p=>[p.bone as T.Object3D,p]));
  const ends=r.plan.trunk?.map(name=>byName.get(name));const top=ends?.[0]??r.core!,base=ends?.[1]??r.core!;r.trunk=r.whole&&ends&&top!==base?[top,base]:undefined;r.rise=0;
  r.hierarchy=[];model.root.traverse(node=>{if(node!==model.root)r.hierarchy.push({node,part:byBone.get(node)});});
  const first=r.parts[0].at;
  r.anchor.set(r.anchor.x,first.y,r.anchor.z);r.anchorOffset.set(r.anchor.x-first.x,r.anchor.z-first.z);
  this.footing(r,true);
  r.settled=false;r.falling=false;r.piled=false;r.still=0;r.quiet=0;r.damping=0;r.landed=-1;r.sink=r.held=0;r.clock=0;
  return true;
 }
 /** Nothing but level deck here, from the ceiling down. Measured once per cell. */
 private level(x:number,z:number):boolean{
  const key=x*65536+z;
  let flat=this.flat.get(key);
  if(flat===undefined){
   const origin=this.supportRay.origin;origin.x=(x+.5)*CELL;origin.y=6;origin.z=(z+.5)*CELL;
   const hit=this.world!.castRay(this.supportRay,7,true,RAPIER.QueryFilterFlags.ONLY_FIXED,GROUPS);
   this.flat.set(key,flat=!!hit&&Math.abs(origin.y-hit.timeOfImpact)<FLAT);
  }
  return flat;
 }
 /** Choose what each part collides with, from where it is now. */
 private footing(r:RagdollRecord,force=false){
  if(!this.slab)return;
  const even=Math.abs(r.rootPosition.y)<.3;
  for(const p of r.parts){
   const cx=Math.floor((p.at.x+p.shape.center.x)/CELL),cz=Math.floor((p.at.z+p.shape.center.z)/CELL);
   if(!force&&cx===p.cellX&&cz===p.cellZ)continue;
   p.cellX=cx;p.cellZ=cz;
   const main=p===r.core,reach=main?Math.max(2,Math.ceil(p.shape.tip.length()/CELL)):1;
   let smooth=even;
   for(let x=-reach;smooth&&x<=reach;x++)for(let z=-reach;smooth&&z<=reach;z++)smooth=this.level(cx+x,cz+z);
   if(!force&&smooth===p.smooth)continue;
   p.smooth=smooth;
   // A claw crosses more than its own thickness in one tick, and triangles have none.
   if(p.shape.radius<.07)p.body.setSoftCcdPrediction(smooth?0:.08);
   p.collider.setCollisionGroups(main?smooth?SMOOTH_CORE_GROUPS:CORE_GROUPS:smooth?SMOOTH_GROUPS:GROUPS);
  }
 }
 private clearDeck(r:RagdollRecord,lowest:number):number{
  const root=r.model.root.position,origin=this.supportRay.origin;
  if(lowest>=root.y+.08||!Number.isFinite(lowest))return 0;
  origin.x=root.x;origin.y=r.rootPosition.y+.35;origin.z=root.z;
  const hit=this.world!.castRay(this.supportRay,.45+Math.max(0,r.rootPosition.y-lowest),true,RAPIER.QueryFilterFlags.ONLY_FIXED,GROUPS);
  if(!hit)return 0;
  const floor=origin.y-hit.timeOfImpact,lift=floor-lowest;
  if(floor>r.rootPosition.y+.08||lift<=0)return 0;
  root.y+=lift;r.model.root.updateMatrixWorld(true);
  return lift;
 }
 private ball(part:Part){
  const joint=this.world!.createImpulseJoint(RAPIER.JointData.spherical(part.anchor,{x:0,y:0,z:0}),part.parent!.body,part.body,true);
  joint.setFrameX1(part.frame!);joint.setFrameX2(part.frame!);
  limitBall(joint,part.twist,part.swing);joint.setContactsEnabled(false);
  part.joint=joint;
 }
 /** Flesh: no pull, only a drag on the joint and a faint curl. */
 private relax(r:RagdollRecord,part:Part){
  const limb=part.role==='upper'||part.role==='lower';
  // Burn stiffens the core/spine slightly, never the legs — stiff legs prop
  // heavy quadrupeds and octopods upright like stilts.
  const drag=limb?1.4:r.cue==='burn'?4:part.role==='sac'||part.role==='head'?1.4:2+r.kg/220;
  const springy=part.role==='spine'||part.role==='sac';
  // A motor costs three solver rows even when slack. Limp limbs do without one
  // and lose their swing to the body's own angular damping.
  if(part.held&&part.joint&&r.whole&&!part.hinged&&!springy){
   const at=r.joints.indexOf(part.joint);
   this.world!.removeImpulseJoint(part.joint,true);this.ball(part);r.joints[at]=part.joint;
  }
  part.held=false;
  const pull=part.curl?r.kg>150?6:r.kg<=45?32:20:0;
  if(part.hinged)holdHinge(part.joint as RevoluteImpulseJoint,part.curl,pull,drag);
  else if(part.joint&&r.whole&&springy)holdBall(part.joint!,9,drag);
 }
 /** Grounded kill. Every leg still carries its share for a moment; the near
  * ones go first, so the body folds over them instead of dropping flat. */
 private brace(r:RagdollRecord,hit?:DeathHit){
  if(!r.whole||r.parts.length<3)return;
  const {plan,kind}=r,tone=kind.tone+(r.cue==='arc'?.16:0),legs:Part[]=[];
  r.parts.forEach(part=>{
   const spec=plan.parts.find(p=>p.bone===bare(part.bone.name));
   if(spec?.leg)legs.push(part);
   // The neck goes first: it is the earliest thing an eye reads as death.
   part.release=tone*(part.role==='head'?0:part.role==='spine'||part.role==='sac'?plan.hang?plan.legTone*.6:.45:.4);
  });
  if(!legs.length)return;
  const away=this.axis.set(0,0,0),core=r.core!;
  away.set(r.anchor.x,0,r.anchor.z);
  // Sort along the shot once strike() knows it; the stance itself decides otherwise.
  const dx=r.model.root.userData.motionHitDirection,dirX=typeof dx==='number'?Math.cos(dx):1,dirZ=typeof dx==='number'?Math.sin(dx):0;
  legs.sort((a,b)=>(a.at.x-b.at.x)*dirX+(a.at.z-b.at.z)*dirZ||a.at.z-b.at.z);
  const hang=plan.hang&&r.parts.find(p=>bare(p.bone.name)===plan.hang!.part);
  const carried=r.parts.reduce((sum,p)=>sum+(p.role==='upper'||p.role==='lower'?0:p.mass),0);
  const held=hang?carried*.62:0,each=(carried-held)*BODY_GRAVITY/legs.length;
  legs.forEach((leg,i)=>{
   const until=tone*plan.legTone*(legs.length>1?(.12+.88*i/(legs.length-1)):1);
   r.supports.push({leg,part:leg.parent??core,at:leg.anchor.clone(),force:each,until,damping:0});
   leg.release=until;for(const part of r.parts)if(part.parent===leg)part.release=until;
  });
  if(hang&&plan.hang){
   const until=tone*plan.hang.until,arms=r.parts.filter(p=>p.role==='upper'&&p.parent===hang);
   // Both arms lock for the second beat and fail one just after the other.
   arms.forEach((arm,i)=>{
    r.supports.push({part:hang,at:arm.anchor.clone(),force:(held+arms.reduce((sum,p)=>sum+p.mass,0))*BODY_GRAVITY/arms.length,until:until-.05*i,damping:r.kg*4/arms.length});
    arm.release=until-.05*i;for(const part of r.parts)if(part.parent===arm)part.release=arm.release;
   });
  }
  const snappyKill=!!hit&&(hit.weapon==='rocket'||(hit.weapon==='shotgun'&&(hit.pellets??1)>=3)||hit.crit||hit.precision||hit.exposedHit||hit.plateBroken);
  const hingeStiff=snappyKill?220:520,ballStiff=snappyKill?180:420;
  for(const part of r.parts)if(part.joint){
   part.held=true;
   if(part.hinged)holdHinge(part.joint as RevoluteImpulseJoint,0,hingeStiff,snappyKill?20:34);
   else holdBall(part.joint!,ballStiff,snappyKill?18:30);
  }
 }
 /** Ensure every death has a non-zero roll/lean direction, even status kills. */
 private seedLean(r:RagdollRecord,velocity:{x:number;z:number}){
  const speed=Math.hypot(velocity.x,velocity.z);
  if(speed>=.05){r.lean.set(velocity.x/speed,velocity.z/speed);return;}
  const hash=((Math.imul(r.id|0,0x9e3779b1)>>>0)/4294967296);
  if(r.trunk){
   const [top,base]=r.trunk,fx=top.at.x-base.at.x,fz=top.at.z-base.at.z,flat=Math.hypot(fx,fz);
   if(flat>.1){const sign=hash<.5?-1:1;r.lean.set(-fz/flat*sign,fx/flat*sign);return;}
  }
  const angle=hash*Math.PI*2;r.lean.set(Math.cos(angle),Math.sin(angle));
 }
 /** Grounded lethal hit on a light crawler: curl legs and roll onto flank/back
  * with forward skid carry, without any launch arc. */
 private tumbleLight(r:RagdollRecord,dx:number,dz:number,side:number,impulse:number,finisher=false){
  r.supports.length=0;
  for(const part of r.parts)if(part.held)this.relax(r,part);
  if(this.reduced)return;
  const hash=((Math.imul(r.id|0,0x9e3779b1)>>>0)/4294967296);
  const rollSign=Math.abs(side)>.01?Math.sign(side):hash<.5?-1:1;
  const sideBias=Math.min(1,Math.abs(side)/.18);
  const roll=(5+hash*2+sideBias*1)*rollSign,pitch=2.8+(1-hash)*1.2+sideBias*.8,yaw=(hash-.5)*2.4+sideBias*1.0*rollSign;
  const skid=Math.min(finisher?1.8:1.1,impulse/r.kg*(finisher?1.1:.85));
  for(const part of r.parts){
   const limb=part.role==='upper'||part.role==='lower';
   part.vx+=dx*skid*(limb?.7:1);part.vz+=dz*skid*(limb?.7:1);
   part.vy+=limb?.14:.32;
   if(!limb){
    part.wx+=dx*roll+dz*pitch;part.wy+=yaw;part.wz+=dz*roll-dx*pitch;
    this.writeAngular(part);
   }
   this.writeLinear(part);
  }
 }
 /** Deaths without a shot behind them still lean the way they were shoved. */
 private push(r:RagdollRecord,velocity:{x:number;z:number}){
  const speed=Math.hypot(velocity.x,velocity.z);if(speed<.05)return;
  const gain=Math.min(2.6/Math.sqrt(r.kg/70),speed*.3)/speed*(this.reduced?.35:1);
  for(const part of r.parts){
   const high=T.MathUtils.clamp((part.at.y-r.rootPosition.y)/Math.max(.3,r.model.height*.6),.2,1.3);
   part.vx+=velocity.x*gain*high;part.vz+=velocity.z*gain*high;this.writeLinear(part);
  }
 }
 /** Put the shot into the part it struck. Whatever that part cannot carry goes
  * to the mass behind it, and the joints drag the rest along. */
 private strike(r:RagdollRecord,hit:DeathHit){
  const angle=Number.isFinite(hit.angle)?hit.angle
   :hit.sourceX!==undefined&&hit.sourceZ!==undefined?Math.atan2(hit.z-hit.sourceZ,hit.x-hit.sourceX):0;
  const dx=Math.cos(angle),dz=Math.sin(angle),core=r.core!;
  const height=r.rootPosition.y+Math.min(1.05,r.model.height*.58);
  let struck=core,best=Infinity;
  for(const part of r.parts){
   const c=part.shape.center,x=part.at.x+c.x-hit.x,y=part.at.y+c.y-height,z=part.at.z+c.z-hit.z;
   const along=x*dx+z*dz,side=x*dz-z*dx,reach=part.shape.kind==='hull'?.22*r.model.height:part.shape.radius;
   const miss=Math.max(0,Math.hypot(side,y*.7)-reach)+Math.max(0,along)*.18;
   if(miss<best){best=miss;struck=part;}
  }
  const base=hit.impulse!==undefined&&Number.isFinite(hit.impulse)&&hit.impulse>0
   ?hit.impulse:(WEAPON_IMPULSE[hit.weapon as keyof typeof WEAPON_IMPULSE]??70);
  const multiplier=hit.plateBroken?1.65:(hit.precision||hit.exposedHit||hit.crit)?1.3:1.0;
  const finisher=hit.weapon==='rocket'||(hit.weapon==='shotgun'&&(hit.pellets??1)>=3);
  const impulse=Math.min(r.kg*5.8,base*(hit.weapon==='shotgun'?Math.max(1,hit.pellets??1):1)*multiplier)*(this.reduced?.35:1);
  // A pending launch already carries the body; here only the struck part gives.
  const own=Math.min(impulse,struck.mass*(r.pending?3.5:6.5)),rest=r.pending?0:impulse-own,c=struck.shape.center;
  const at=this.point.set(struck.at.x+c.x-dx*struck.shape.radius,struck.at.y+c.y+struck.shape.radius*.35,struck.at.z+c.z-dz*struck.shape.radius);
  // Aim the blow through the point of contact, not the middle of the limb.
  const side=T.MathUtils.clamp((hit.x-at.x)*-dz+(hit.z-at.z)*dx,-struck.shape.radius*1.4,struck.shape.radius*1.4);
  at.x-=dz*side;at.z+=dx*side;
  const liftBase=hit.upward??(hit.weapon==='rocket'?.32:finisher?.28:.22);
  const liftFactor=T.MathUtils.clamp(liftBase/Math.sqrt(Math.max(20,r.kg)/70),.08,.38)*(this.reduced?.3:1);
  struck.body.applyImpulseAtPoint({x:dx*own,y:own*liftFactor,z:dz*own},at,true);
  if(rest>0){
   const to=struck===core?struck:core,cc=to.shape.center;
   to.body.applyImpulseAtPoint({x:dx*rest,y:rest*liftFactor*.5,z:dz*rest},{x:to.at.x+cc.x,y:to.at.y+cc.y+to.shape.radius*.3,z:to.at.z+cc.z},true);
  }
  for(const part of r.parts)this.readVelocity(part);
  r.lean.set(dx,dz);
  if(r.plan.hang&&r.trunk){
   // It pitches onto its chest and rolls over the shoulder that was hit.
   const [top,base]=r.trunk,fx=top.at.x-base.at.x,fz=top.at.z-base.at.z,size=Math.hypot(fx,fz)||1,side=-fz*dx+fx*dz>=0?1:-1;
   r.lean.set(fx/size*.62-fz/size*side*.78,fz/size*.62+fx/size*side*.78);
  }
  if(!r.pending&&r.kg<=45&&r.whole){
   this.tumbleLight(r,dx,dz,side,impulse,finisher);
   return;
  }
  if(r.supports.length){
   // Legs on the side that took the shot are the first to go.
   const legs=r.supports.filter(s=>!s.damping),times=legs.map(s=>s.until).sort((a,b)=>a-b);
   const along=(s:Support)=>(s.part.at.x+s.at.x)*dx+(s.part.at.z+s.at.z)*dz;
   legs.sort((a,b)=>along(a)-along(b)).forEach((support,i)=>{
    support.until=times[i];
    const leg=r.parts.find(p=>p.parent===support.part&&p.anchor.equals(support.at));
    if(leg){leg.release=times[i];for(const part of r.parts)if(part.parent===leg)part.release=times[i];}
   });
  }
 }
 /** The simulation owns how far a launched body travels. The solver owns the
  * rise, the fall and everything the limbs do, inside that moving carriage. */
 private takeOff(r:RagdollRecord,flight:DeathFlight){
  const {plan}=r,speed=Math.hypot(flight.vx,flight.vz),dx=speed?flight.vx/speed:1,dz=speed?flight.vz/speed:0;
  const calm=this.reduced?.3:1;
  r.supports.length=0;r.landed=-1;r.sink=r.held=0;r.damping=0;r.still=0;
  for(const part of r.parts)if(part.held)this.relax(r,part);
  const seconds=Math.max(.05,flight.seconds*plan.loft),core=r.core!;
  let low=Infinity;for(let i=1;i<core.cloud.length;i+=3)low=Math.min(low,core.cloud[i]);
  const drop=core.at.y+low-r.rootPosition.y;
  const rise=T.MathUtils.clamp((-Math.max(0,drop)/seconds+BODY_GRAVITY*seconds/2)*(this.reduced?.45:1),0,plan.hop*calm);
  const force=T.MathUtils.clamp(speed/24,.5,1),tumble=plan.tumble*force*calm*(this.reduced?.3:1);
  // Top over bottom, away from the blow, with a twist that differs per body.
  const yaw=((Math.imul(r.id|0,0x9e3779b1)>>>0)/4294967296-.5)*tumble*.8;
  const ox=dz*tumble,oz=-dx*tumble,cx=core.at.x+core.shape.center.x,cy=core.at.y+core.shape.center.y,cz=core.at.z+core.shape.center.z;
  const lag=Math.min(3.4,speed*.075)*calm;
  // Preserve a small fraction of angular whip on first launch without stacking linear speed.
  const carryAng=r.pending && r.whole && !this.reduced ? .12 : 0;
  for(const part of r.parts){
   const c=part.shape.center,rx=part.at.x+c.x-cx,ry=part.at.y+c.y-cy,rz=part.at.z+c.z-cz,trail=r.whole?TRAIL[part.role]*lag:0;
   part.wx=ox+carryAng*part.wx;part.wy=yaw+carryAng*part.wy;part.wz=oz+carryAng*part.wz;
   part.vx=yaw*rz-oz*ry-dx*trail;
   part.vy=rise+oz*rx-ox*rz-trail*.18;
   part.vz=ox*ry-yaw*rx-dz*trail;
   this.writeLinear(part);this.writeAngular(part);
  }
  r.lean.set(dx,dz);r.peak=core.at.y;r.bounced=false;
  const ride=this.carriage(r);
  ride.flying=ride.seen=true;ride.idle=0;
  ride.seconds=flight.seconds;ride.vx=flight.vx;ride.vz=flight.vz;
  this.measureEnergy(r);
 }
 /** Report the native launch while it lasts. Call every frame it is live. */
 launch(id:number,flight:DeathFlight){
  const r=this.records.get(id);
  if(!r){const waiting=this.authored.get(id);if(waiting)waiting.flight=flight;return;}
  const ride=r.carriage,held=r.pending;
  if(held){
   if(flight.seconds>held.seconds+1e-4)return;
   this.takeOff(r,flight);r.pending=undefined;return;
  }
  if(ride?.flying){
   // A follow-up shot restarts the arc. Ordinary frames only age it.
   if(flight.seconds>ride.seconds+.03)this.takeOff(r,flight);
   else{ride.seconds=flight.seconds;ride.vx=flight.vx;ride.vz=flight.vz;ride.seen=true;}
   return;
  }
  if(r.settled){if(!this.wake(r))return;this.release(r);}
  if(!r.welded)this.takeOff(r,flight);
 }
 private touchDown(r:RagdollRecord,ride:Carriage){
  ride.flying=false;ride.idle=0;
  const speed=Math.hypot(ride.vx,ride.vz);
  // Hand the body back to heavy deck friction with a restrained skid carry.
  const kept=speed?Math.min(2.2,speed*.18)/speed:0;
  for(const part of r.parts){part.vx+=ride.vx*kept;part.vz+=ride.vz*kept;this.writeLinear(part);}
  if(!r.whole)this.shatter(r);
  this.measureEnergy(r);
 }
 /** Brittle pieces let go of each other and keep whatever speed they had. */
 private shatter(r:RagdollRecord){
  for(const joint of r.joints)this.world!.removeImpulseJoint(joint,true);
  r.joints=[];
  const core=r.core!,calm=this.reduced?.4:1;
  r.parts.forEach((part,i)=>{
   part.joint=part.parent=undefined;
   const dx=part.at.x+part.shape.center.x-core.at.x,dz=part.at.z+part.shape.center.z-core.at.z,length=Math.hypot(dx,dz)||1;
   const burst=(part===core?.3:1.5)*calm,sign=i%2?-1:1;
   part.vx+=dx/length*burst;part.vz+=dz/length*burst;part.vy+=(.5+.35*(i%3))*calm;
   part.wx+=sign*2.6*calm;part.wz-=sign*1.9*calm;
   this.writeLinear(part);this.writeAngular(part);
  });
 }
 /** Blast and slam pressure on bodies that are already dead. */
 disturb(x:number,z:number,radius:number,impulse:number){
  if(!this.world||!(radius>0)||!(impulse>0))return;
  // Find the closest settled bodies first (measured to near hull edge), up to 5
  // within the active ragdoll and rigid-body budgets.
  const woken:RagdollRecord[]=[];
  while(woken.length<5){
   const load=this.load();
   if(load.full>=RAGDOLL_BUDGET[this.tier])break;
   let nearest:RagdollRecord|undefined,best=radius*.92;
   for(const r of this.records.values())if(r.settled&&!r.falling&&r.age>.2&&!r.model.groundedDeath){
    if(load.parts+this.wakeParts(r)>BODY_BUDGET[this.tier])continue;
    const hull=r.core?.shape.radius??0;
    const distance=Math.max(0,Math.hypot(r.anchor.x-x,r.anchor.z-z)-hull);
    if(distance<best){best=distance;nearest=r;}
   }
   if(!nearest||!this.wake(nearest))break;
   woken.push(nearest);
  }
  // Whatever lay on them and stayed asleep has lost its support.
  for(const r of woken)this.release(r);
  for(const r of this.records.values()){
   if(r.settled||r.carriage?.flying)continue;
   // Heavy corpses stay anchored under blasts — no projected-area trampoline amplification.
   const heavy=r.kg>150,giant=r.kg>=190;
   const gain=impulse*(this.reduced?.35:1)/r.kg,cap=giant?.45:heavy?1.4:3.6;let moved=false;
   for(const part of r.parts){
    const c=part.shape.center,dx=part.at.x+c.x-x,dz=part.at.z+c.z-z,distance=Math.hypot(dx,dz);
    if(distance>=radius)continue;
    const push=Math.min(cap,gain*(1-distance/radius)*(part.role==='lower'?1.15:1)),near=Math.max(.15,distance);
    const nx=dx/near,nz=dz/near;
    const vy=giant?Math.min(.12,push*.24):heavy?Math.min(.22,push*.24):push*.28;
    part.vx+=nx*push;part.vz+=nz*push;part.vy+=vy;this.writeLinear(part);
    if(heavy&&part.role!=='upper'&&part.role!=='lower'){
     const roll=Math.min(giant?.8:1.6,push*(giant?.55:.7));
     part.wx+=nz*roll;part.wz-=nx*roll;this.writeAngular(part);
    }
    moved=true;
   }
   if(moved){r.still=0;r.landed=-1;r.sink=r.held=0;r.supports.length=0;this.soften(r,0);this.measureEnergy(r);}
  }
 }
 private wakeParts(r:RagdollRecord){
  let n=0;for(const p of r.plan.parts)if(!p.fine||r.family==='marine')n++;return n||r.plan.parts.length;
 }
 private wake(r:RagdollRecord):boolean{
  const bodies=this.load();
  if(r.model.groundedDeath||bodies.full+1>RAGDOLL_BUDGET[this.tier]||bodies.parts+this.wakeParts(r)>BODY_BUDGET[this.tier])return false;
  this.lift(r);r.welded=false;r.whole=r.cue!=='frost';r.supports.length=0;
  if(!this.embody(r,false,false,true)){r.settled=true;return false;}
  if(!r.whole){for(const joint of r.joints)this.world!.removeImpulseJoint(joint,true);r.joints=[];for(const part of r.parts)part.parent=part.joint=undefined;}
  r.carriage=undefined;r.woken=r.age;this.measureEnergy(r);
  return true;
 }
 private readVelocity(p:Part){
  const v=p.body.linvel(this.physicsVelocity);p.vx=v.x;p.vy=v.y;p.vz=v.z;
  const w=p.body.angvel(this.physicsVelocity);p.wx=w.x;p.wy=w.y;p.wz=w.z;
 }
 private writeLinear(p:Part){const v=this.physicsVelocity;v.x=p.vx;v.y=p.vy;v.z=p.vz;p.body.setLinvel(v,true);}
 private writeAngular(p:Part){const v=this.physicsVelocity;v.x=p.wx;v.y=p.wy;v.z=p.wz;p.body.setAngvel(v,true);}
 private measureEnergy(r:RagdollRecord){
  let energy=0;
  for(const p of r.parts)energy+=.5*p.mass*(p.vx*p.vx+p.vy*p.vy+p.vz*p.vz)+.5*p.inertia*(p.wx*p.wx+p.wy*p.wy+p.wz*p.wz);
  r.energy=energy;
 }
 /** Seconds of extra room left; far below zero, another spell may start. */
 private spell=-5;
 private load(){
  let full=this.authored.size,welded=0,parts=0;
  for(const r of this.records.values())if(!r.settled){if(r.welded)welded++;else full++;parts+=r.parts.length;}
  return {full,welded,parts};
 }
 /** Free capacity without ever stopping a body in mid-air. Rest the stillest,
  * then weld the oldest into one falling shape. */
 private makeRoom(bodies:number,actors:number):boolean{
  // A brute takes a second to go down. Run over for that long rather than
  // freeze the rest, but only now and then: a massacre gets no extra room.
  let spare=0;
  if(this.spell>0)spare=1;
  else if(this.spell<-4)for(const r of this.records.values())if(r.kg>300&&!r.settled&&!r.welded&&upright(r)){spare=1;this.spell=1.1;break;}
  for(let guard=0;guard<24;guard++){
   const load=this.load(),full=load.full+actors>RAGDOLL_BUDGET[this.tier]+spare,crowded=load.parts+bodies>BODY_BUDGET[this.tier]+spare*10;
   if(!full&&!crowded&&load.welded<=WELDED_BUDGET[this.tier])return true;
   let calm:RagdollRecord|undefined,quiet=Infinity,oldest:RagdollRecord|undefined,welded:RagdollRecord|undefined;
   for(const r of this.records.values())if(!r.settled){
    if(r.welded){if(!welded||welded.landed<0&&r.landed>=0)welded=r;}else if(r.id!==-2147483648&&(!oldest||upright(oldest)&&!upright(r)))oldest=r;
    if(r.landed<0||r.clock-r.landed<.3||r.id===-2147483648||upright(r))continue;
    const activity=r.energy/r.kg;
    if(activity<quiet){quiet=activity;calm=r;}
   }
   if(calm&&quiet<.12)this.retire(calm);
   else if(welded&&load.welded>=WELDED_BUDGET[this.tier])this.retire(welded);
   else if(oldest)this.weld(oldest);
   else if(welded)this.retire(welded);
   else return !crowded&&load.full<RAGDOLL_BUDGET[this.tier]+2;
  }
  return false;
 }
 /** Collapse an old body into its root. It keeps its pose, speed and fall. */
 private weld(r:RagdollRecord){
  const world=this.world!,host=r.parts[0];
  this.apply(r);
  // Broken ice is already a set of loose pieces; there is nothing to merge.
  if(!r.joints.length){this.retire(r);return;}
  const points:number[]=[],relative=new T.Quaternion(),offset=new T.Vector3(),back=host.turn.clone().invert();
  let mass=0,vx=0,vy=0,vz=0;
  for(const p of r.parts){
   mass+=p.mass;vx+=p.mass*p.vx;vy+=p.mass*p.vy;vz+=p.mass*p.vz;
   relative.multiplyQuaternions(back,p.turn);offset.subVectors(p.at,host.at).applyQuaternion(back);
   for(let i=0;i<p.cloud.length;i+=3){this.point.fromArray(p.cloud,i).applyQuaternion(relative).add(offset);points.push(this.point.x,this.point.y,this.point.z);}
   if(p!==host)world.removeRigidBody(p.body);
  }
  // One shape for the whole heap, from the same extreme points.
  const shape=fitPart(points,this.point.set(0,0,0),true)!,desc=partCollider(RAPIER,shape);
  host.shape=shape;host.reach=shape.tip.length();
  host.collider.setShape(desc.shape);host.collider.setTranslationWrtParent(desc.translation);host.collider.setRotationWrtParent(desc.rotation);
  host.collider.setMass(mass);host.collider.setCollisionGroups(CORE_GROUPS);host.collider.setFriction(.95);host.collider.setRestitution(0);host.collider.setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Min);
  for(const node of r.hierarchy)if(node.part!==host)node.part=undefined;
  r.parts=[host];r.core=host;r.joints=[];r.supports.length=0;r.welded=true;
  host.cloud=shape.points;this.footing(r,true);host.mass=mass;host.inertia=mass*Math.max(.01,r.model.height*r.model.height*.06);
  host.vx=vx/mass;host.vy=vy/mass;host.vz=vz/mass;
  this.writeLinear(host);this.measureEnergy(r);
 }
 update(dt:number,marineX?:number,marineZ?:number,progress=1){
  this.elapsedMs=this.physicsMs=0;if(!this.world||dt<=0)return;
  const delta=Math.min(dt,.05);
  this.spell-=delta;
  this.crowd=this.load().parts>CROWD[this.tier];
  // Under load, build bodies on the frames that do not solve.
  this.places=!this.crowd?this.maxAdmissions:this.accumulator+delta+1e-9>=2*STEP?0:1;
  for(const death of this.authored.values())this.lead(death,delta);
  this.admitted=0;
  let active=!!this.pieces?.active,falling=false;for(const r of this.records.values()){active ||= !r.settled;falling ||= r.falling;}
  if(!active){
   this.accumulator=INITIAL_PHASE;
   if(!falling){this.pieces?.update(delta);return;}
  }
  const start=performance.now();
  this.emitted=0;
  if(active){
   for(const r of this.records.values())if(r.carriage&&!r.settled)this.ride(r,delta,progress);
   const budget=PHYSICS_BUDGET_MS[this.tier];
   this.accumulator+=delta;
   // A crowd runs on one 60 Hz solve: nobody can tell, and it costs half.
   const {crowd}=this;
   let solves=0;
   while(solves<3&&this.accumulator+1e-9>=(crowd?2*STEP:STEP)){
    // Once a solve is expensive, or the display runs below 60, cover two
    // ticks at once. Dropping the time instead would make every fall float.
    const available=this.accumulator+1e-9;
    const ticks=crowd||available>=2*STEP&&(available>=3*STEP||this.stepEstimateMs*2>=budget)?2:1;
    const timestep=ticks*STEP;
    if(solves&&performance.now()-start+this.stepEstimateMs>budget*(ticks>1?2:1))break;
    for(const r of this.records.values())if(!r.settled)this.drive(r,timestep);
    this.world.timestep=timestep;
    const stepStart=performance.now();this.world.step();
    const stepMs=performance.now()-stepStart;
    this.physicsMs+=stepMs;
    this.stepEstimateMs=this.stepEstimateMs*.7+stepMs*.3;
    solves++;
    for(const r of this.records.values())if(!r.settled)this.resolve(r,timestep);
    this.accumulator-=timestep;this.steps++;
   }
   // Keep fractional time only. Busy frames never force a burst later.
   this.accumulator=Math.max(0,this.accumulator)%(crowd?2*STEP:STEP);
  }
  for(const r of this.records.values()){
   r.age+=delta;r.model.setDeathAge?.(r.age);if(r.sunk>0)r.sunk=r.sunk>.002?r.sunk*Math.exp(-delta*14):0;if(r.falling){this.fall(r,delta);continue;}if(r.settled)continue;this.apply(r,delta);this.footing(r);
   if(r.anchor.y<r.rootPosition.y-.85&&this.recoverSubDeck(r))continue;
   const loose=r.age-r.woken;
   const distant=marineX!==undefined&&marineZ!==undefined&&loose>=1.5&&
    (r.anchor.x-marineX)**2+(r.anchor.z-marineZ)**2>18**2;
   if(r.pending&&r.age>.3)r.pending=undefined;
   if(r.still>=4||loose>=6||distant&&r.energy<r.kg*.02)this.retire(r,true);
  }
  this.pieces?.update(delta);
  this.elapsedMs=performance.now()-start;
 }
 /** Elemental deaths keep their authored first beat. Remember how every bone
  * was moving, so the solver receives a fall in progress. */
 private lead(death:AuthoredDeath,delta:number){
  const {model}=death;
  if(death.hold){
   death.age+=delta;
   if(this.admitted>=this.places&&(this.admitted||death.age<.034))return;
   this.authored.delete(death.id);this.waiting--;
   model.root.position.y+=death.sunk;model.root.userData.deathLift=death.sunk;
   if(!this.begin(death.id,model,death.family,death.velocity,death.cue,death.hit,death.flight,death.poses))this.settleWithoutPhysics(death.id,death);
   return;
  }
  death.age+=delta;
  // An ability can identify its victim after the native corpse event.
  death.cue=model.terminalCue?.(death.cue)??death.cue;
  const duration=model.poseDeath?.(death.cue,Math.min(1,death.age/death.duration));
  if(duration)death.duration=duration;
  model.setDeathAge?.(death.age);
  const speed=Math.hypot(death.velocity.x,death.velocity.z),{kg}=bodyClass(death.family);
  const momentum=Math.min(.22,4/Math.max(.001,speed))/Math.sqrt(kg/35)*(this.reduced?.4:1);
  const travel=(Math.exp(-Math.max(0,death.age-delta)*7)-Math.exp(-death.age*7))/7*momentum;
  const dx=death.velocity.x*travel,dz=death.velocity.z*travel;
  // Rise out of a stance that was pressed into the deck instead of popping.
  const rise=death.age>=death.lead?death.sunk:death.sunk*(1-Math.exp(-delta*14));
  death.sunk-=rise;model.root.position.y+=rise;
  model.root.position.x+=dx;model.root.position.z+=dz;
  death.anchor.x+=dx;death.anchor.z+=dz;
  model.root.updateMatrixWorld(true);
  const {point,spinQ,axis}=this;
  for(const track of death.tracks){
   track.bone.matrixWorld.decompose(point,spinQ,axis);spinQ.normalize();
   if(death.age>delta){
    track.velocity.subVectors(point,track.at).divideScalar(delta);
    track.turn.invert().premultiply(spinQ);
    const sign=track.turn.w<0?-1:1,angle=2*Math.acos(Math.min(1,Math.abs(track.turn.w))),sine=Math.sqrt(Math.max(1e-8,1-track.turn.w**2));
    track.spin.set(track.turn.x,track.turn.y,track.turn.z).multiplyScalar(sign*angle/sine/delta);
   }
   track.at.copy(point);track.turn.copy(spinQ);
  }
  if(death.age<death.lead||this.admitted>=this.maxAdmissions)return;
  this.admitted++;
  this.authored.delete(death.id);
  const poses=this.capturePoses(model);
  const r=this.blank(death.id,model,death.family,death.cue,poses,model.root.position.clone());
  if(!this.embody(r,true)){this.settleWithoutPhysics(death.id,death);return;}
  r.age=death.age;r.poses=death.poses;r.rootPosition.copy(death.rootPosition);
  r.rootPosition.y=death.rootPosition.y;r.pending=death.flight;this.starts++;
  this.records.set(death.id,r);
  for(const part of r.parts){
   const track=death.tracks.find(t=>t.bone===part.bone);if(!track)continue;
   track.velocity.clampLength(0,5);track.spin.clampLength(0,9);
   const c=part.shape.center,{velocity:v,spin:w}=track;
   part.wx=w.x;part.wy=w.y;part.wz=w.z;
   part.vx=v.x+w.y*c.z-w.z*c.y;part.vy=Math.min(1,v.y+w.z*c.x-w.x*c.z);part.vz=v.z+w.x*c.y-w.y*c.x;
   this.writeLinear(part);this.writeAngular(part);
  }
  this.seedLean(r,death.velocity);
  if(r.whole){
   if(death.hit)this.strike(r,death.hit);
   else if(r.kg<=45&&!death.flight)this.tumbleLight(r,r.lean.x,r.lean.y,0,55);
   if(death.flight){this.takeOff(r,death.flight);r.pending=undefined;}
   else if(r.kg>150)this.collapse(r);
  }
  else {
   this.shatter(r);
   if(death.flight){this.takeOff(r,death.flight);r.pending=undefined;}
  }
  this.measureEnergy(r);
 }
 /** Move every part by the native step. Positions shift, velocities do not:
  * the solver keeps working in the frame of the moving body. */
 private ride(r:RagdollRecord,dt:number,progress:number){
  const ride=r.carriage!;
  if(ride.flying){
   // The simulation syncs once per tick, while the solver can run twice.
   // Finish the final segment before handing the body over to deck friction.
   const t=ride.seen?progress:1;
   const x=T.MathUtils.lerp(ride.fromX,ride.nx,t),z=T.MathUtils.lerp(ride.fromZ,ride.nz,t);
   const dx=x-ride.x,dz=z-ride.z;
   if(dx||dz){
    this.shift(r,dx,dz);
    // drive() compares the anchor and carriage before apply() refreshes it.
    r.anchor.x+=dx;r.anchor.z+=dz;
   }
   ride.x=x;ride.z=z;ride.moved=false;
   if(!ride.seen)this.touchDown(r,ride);
   ride.seen=false;
   return;
  }
  if(!ride.moved){if(++ride.idle>2)r.carriage=undefined;return;}
  ride.moved=false;ride.idle=0;
  // On the deck the body slides on its own. Gently rein in drift without snapping limbs.
  const ex=ride.nx-r.anchor.x,ez=ride.nz-r.anchor.z,gap=Math.hypot(ex,ez);
  if(gap<.22)return;
  const pull=Math.min(2.0,(gap-.22)*6)*Math.min(1,dt*30);
  for(const part of r.parts){part.vx+=ex/gap*pull;part.vz+=ez/gap*pull;this.writeLinear(part);}
  r.energy+=r.kg*pull*pull*.5+r.kg*pull*2;
 }
 private shift(r:RagdollRecord,dx:number,dz:number){
  for(const part of r.parts){
   const at=part.body.translation(this.physicsPosition);at.x+=dx;at.z+=dz;
   part.body.setTranslation(at,true);
  }
 }
 /** Forces for one solve: failing legs, the carriage braking, live current. */
 private drive(r:RagdollRecord,dt:number){
  r.clock+=dt;
  const ride=r.carriage;
  if(ride?.flying){
   const speed=Math.hypot(ride.vx,ride.vz),x=r.anchor.x-ride.x,z=r.anchor.z-ride.z;
   // The launch brakes at four times its speed. Limbs feel a share of that
   // and swing past the core, then the whole body is held to the native path.
   const brake=Math.min(15,speed*.4)*(this.reduced?.25:1)*dt/Math.max(.01,speed);
   let mx=0,mz=0;for(const p of r.parts){mx+=p.mass*p.vx;mz+=p.mass*p.vz;}
   const hold=Math.min(1,dt*16),cx=-mx/r.kg*hold-x*dt*70,cz=-mz/r.kg*hold-z*dt*70;
   for(const p of r.parts){
    const swing=r.whole?brake*TRAIL[p.role]:0;
    // A foot still on the deck is left behind and trips the body over it.
    const drag=p.role==='lower'&&p.low<r.rootPosition.y+.05?Math.min(110,speed*8)*dt/Math.max(.01,speed):0;
    p.vx+=ride.vx*(swing-drag)+cx;p.vz+=ride.vz*(swing-drag)+cz;this.writeLinear(p);
   }
  }
  if(r.supports.length){
   for(const support of r.supports){
    const left=support.until-r.clock;
    if(left<=0){
     // Straight legs would go on standing as dead props. Fold them out once.
     if(support.leg&&r.kg>150)this.splay(support.leg,support.part,r.kg>300?7.5:6.5);
     support.leg=undefined;continue;
    }
    const {part}=support,fade=Math.min(1,left/.05);
    // Failing muscle gives way faster and faster rather than letting go at once.
   const spent=1-left/Math.max(.01,support.until),hold=support.damping?.9-.12*spent:.82-.5*spent*spent;
   const force=(support.force*hold+support.damping*Math.max(0,-part.vy))*fade*dt;
    this.point.copy(support.at).applyQuaternion(this.readTurn(part));
    const at=part.body.translation(this.physicsPosition);
    this.point.x+=at.x;this.point.y+=at.y;this.point.z+=at.z;
    this.lift3.y=force;
    part.body.applyImpulseAtPoint(this.lift3,this.point,true);
   }
   if(r.supports.every(support=>support.until<=r.clock)){r.supports.length=0;if(r.plan.hang||r.kg>150)this.collapse(r);}
  }
  if(!r.supports.length&&!r.pending&&!ride?.flying&&(r.landed>=0?r.kg>80||r.clock>r.landed+.2:r.kg>150&&r.clock>.08||r.clock>.35)&&r.age-r.woken<3)this.topple(r,dt);
  for(const p of r.parts)if(p.deep>.015){
   const rise=Math.min(2.4,(p.deep-.015)*24);
   if(p.vy>=rise)continue;
   r.energy+=p.mass*rise*rise*.5;p.vy=rise;this.writeLinear(p);
  }
  if(r.clock<1.2)for(const part of r.parts)if(part.held&&r.clock>=part.release)this.relax(r,part);
  if(r.cue==='arc'&&!this.reduced&&!r.welded&&r.clock<.34){
   const pulse=Math.floor(r.clock/.055);
   if(pulse>r.pulse){
    r.pulse=pulse;
    const strength=(1-r.clock/.4)*Math.min(8,r.plan.maxSpin*.6);
    r.parts.forEach((p,i)=>{
     const sign=(i+pulse)%2?-1:1,gain=p.role==='core'?.18:p.role==='spine'?.3:1;
     p.wx+=sign*strength*gain;p.wz+=(i%3-1)*strength*.6*gain;this.writeAngular(p);
    });
    r.energy+=r.kg*.5;
   }
  }
 }
 private splay(p:Part,body:Part,rate:number){
  const speed=rate*(this.reduced?.5:1),ox=p.at.x+p.shape.center.x-body.at.x-body.shape.center.x,oz=p.at.z+p.shape.center.z-body.at.z-body.shape.center.z,far=Math.hypot(ox,oz)||1;
  // Swing the foot away from the trunk: up x out, seen from a hanging limb.
  p.wx-=oz/far*speed;p.wz+=ox/far*speed;this.writeAngular(p);
 }
 /** The limbs let go. They fold out from under the chest/belly, which goes
  * down over the side that failed first. */
 private collapse(r:RagdollRecord){
  const calm=this.reduced?.5:1,core=r.core!;
  let lx=r.lean.x,lz=r.lean.y;
  // Multi-legged bodies without hang (carrier) roll sideways off their legs.
  if(!r.plan.hang&&r.trunk){
   const [top,base]=r.trunk,fx=top.at.x-base.at.x,fz=top.at.z-base.at.z,flat=Math.hypot(fx,fz);
   if(flat>.1){const sx=-fz/flat,sz=fx/flat,sign=lx*sx+lz*sz>=0?1:-1;lx=sx*sign;lz=sz*sign;r.lean.set(lx,lz);}
  }
  const size=Math.hypot(lx,lz)||1;lx/=size;lz/=size;
  const roll=r.plan.hang?3.0:6.2;
  for(const p of r.parts){
   const limb=p.role==='upper'||p.role==='lower';
   // Elbows and knees out: limbs left straight would hold the whole trunk up.
   if(p.role==='upper')this.splay(p,p.parent??core,r.plan.hang&&p.parent===core?10:9.5);
   else if(!limb){p.wx+=lz*roll*calm;p.wz-=lx*roll*calm;}
   if(!limb)p.vy-=1.2*calm;p.vx+=lx*(r.plan.hang?.55:.85)*calm;p.vz+=lz*(r.plan.hang?.55:.85)*calm;
   this.writeLinear(p);this.writeAngular(p);
  }
  this.measureEnergy(r);
 }
 /** A trunk that comes to rest upright (or a quadruped/octopod still propped on
  * its legs) is a puppet. Splay the legs and tip it until it lies down. */
 private topple(r:RagdollRecord,dt:number){
  const core=r.core;if((!r.trunk&&!(r.kg>150&&core))||r.welded)return;
  let trunkRise=0,dx=0,dz=0,baseY=r.rootPosition.y;
  if(r.trunk){
   const [top,base]=r.trunk;
   dx=top.at.x-base.at.x;dz=top.at.z-base.at.z;baseY=base.at.y;
   const dy=top.at.y+top.shape.center.y*.5-base.at.y;
   trunkRise=dy/(Math.hypot(dx,dy,dz)||1);
  }
  let quadRise=0;
  if(r.kg>150&&core){
   // Tip a heavy body balancing on its legs. Once it is falling or rolling,
   // pushing each step can turn a rifle hit into a second launch.
   const travel=Math.hypot(core.vx,core.vy,core.vz)/r.plan.maxSpeed;
   const roll=Math.hypot(core.wx,core.wy,core.wz)/r.plan.maxSpin;
   const gain=1-T.MathUtils.smoothstep(Math.max(travel,.45*roll),.09,.3);
   if(!gain){r.rise=0;return;}
   dt*=gain;
   const clearance=core.low-r.rootPosition.y,coreHigh=core.at.y-r.rootPosition.y;
   const upY=1-2*(core.turn.x*core.turn.x+core.turn.z*core.turn.z);
   const clearRise=r.kg>300?T.MathUtils.clamp((clearance-.04)*5,0,1):T.MathUtils.clamp((clearance-.05)*4.5,0,1);
   const tiltRise=r.kg>300?(coreHigh>.54?T.MathUtils.clamp((upY-.48)*2.2,0,1):0):(coreHigh>.34||clearance>.065?T.MathUtils.clamp((upY-.38)*2.0,0,1):0);
   quadRise=Math.max(clearRise,tiltRise);
  }
  const rise=Math.max(trunkRise,quadRise);
  r.rise=rise;if(rise<.24)return;
  let lx=r.lean.x,lz=r.lean.y;const flat=Math.hypot(dx,dz),sideRoll=r.kg>150&&trunkRise<.35&&flat>.1;
  if(sideRoll){
   // Horizontal spine: roll sideways around the spine instead of pushing into front legs.
   const sx=-dz/flat,sz=dx/flat,sign=lx*sx+lz*sz>=0?1:-1;lx=sx*sign;lz=sz*sign;
  }else if(flat>.12){lx=lx*.6+dx/flat;lz=lz*.6+dz/flat;}
  const size=Math.hypot(lx,lz)||1,octo=r.kg>150&&r.kg<=300;
  const turn=Math.min(1,.25+(rise-.24)*2.2)*(16+(r.kg>80?Math.min(20,Math.max(0,r.clock-.4)*32):0))*(octo?1.75:1)*dt;
  const pivotY=sideRoll?r.rootPosition.y:baseY;
  for(const p of r.parts)if(p.role!=='upper'&&p.role!=='lower'){
   const wx=lz/size*turn,wz=-lx/size*turn;
   r.energy+=p.inertia*(Math.abs(p.wx*wx+p.wz*wz)+turn*turn);
   p.wx+=wx;p.wz+=wz;
   const push=Math.max(0,p.at.y-pivotY)*turn*(quadRise>trunkRise?.45:.6);
   const drop=quadRise>.24?(octo?2.5:4.5)*Math.min(1,quadRise)*dt:0;
   p.vx+=lx/size*push;p.vz+=lz/size*push;p.vy-=drop;
   r.energy+=p.mass*(push*(Math.abs(p.vx)+Math.abs(p.vz)+push)+drop*(Math.abs(p.vy)+drop));
   this.writeLinear(p);this.writeAngular(p);
  }
  if(r.kg>150&&core){
   const spread=Math.min(1,.3+rise)*(r.kg>300?28:36)*dt;
   for(const p of r.parts){
    if(p.role!=='upper'&&p.role!=='lower')continue;
    const host=p.role==='upper'?p.parent??core:core;
    const ox=p.at.x+p.shape.center.x-host.at.x-host.shape.center.x,oz=p.at.z+p.shape.center.z-host.at.z-host.shape.center.z,far=Math.hypot(ox,oz)||1;
    // On a side-rolling multi-legged body, tuck the fall-side legs out of the
    // way so they cannot brace like outriggers against the roll.
    const under=sideRoll&&(ox*lx+oz*lz)/size>0;
    if(p.role==='upper'){
     const lift=under?spread*1.4:spread;
     p.wx-=oz/far*lift;p.wz+=ox/far*lift;this.writeAngular(p);
    }
    const slip=spread*(under?-.22:.18);
    p.vx+=ox/far*slip;p.vz+=oz/far*slip;if(under)p.vy+=spread*.16;this.writeLinear(p);
    r.energy+=p.mass*Math.abs(slip)*(Math.abs(p.vx)+Math.abs(p.vz)+Math.abs(slip))+p.inertia*spread*spread*.6;
   }
  }
 }
 private readonly lift3={x:0,y:0,z:0};
 private readTurn(p:Part){
  const q=p.body.rotation(this.physicsRotation);return this.spinQ.set(q.x,q.y,q.z,q.w);
 }
 /** Read one solve back: notice impacts, refuse invented energy, bleed speed
  * once the body is down, and count how long it has been still. */
 private resolve(r:RagdollRecord,dt:number){
  const {plan,kind}=r,flying=!!r.carriage?.flying,fall=BODY_GRAVITY*dt;
  let energy=0,work=0,fastest=0,spinning=0,mx=0,my=0,mz=0;
  const core=r.core!,sinking=core.vy;
  for(const p of r.parts){
   const ox=p.vx,oy=p.vy,oz=p.vz,owx=p.wx,owy=p.wy,owz=p.wz;
   this.readVelocity(p);
   const jolt=Math.abs(p.vx-ox)+Math.abs(p.vy-oy+fall)+Math.abs(p.vz-oz),main=p===core;
   if(r.clock>=p.probed&&(main?jolt>(r.landed<0?.3:.9):jolt>1.5&&r.clock>=p.quietUntil))this.contact(r,p,ox,oy,oz,owx,owy,owz,jolt);
   work-=p.mass*BODY_GRAVITY*dt*.5*(oy+p.vy);
   mx+=p.mass*p.vx;my+=p.mass*p.vy;mz+=p.mass*p.vz;
   const speed=p.vx*p.vx+p.vy*p.vy+p.vz*p.vz,spin=p.wx*p.wx+p.wy*p.wy+p.wz*p.wz;
   energy+=.5*p.mass*speed+.5*p.inertia*spin;
   fastest=Math.max(fastest,speed);spinning=Math.max(spinning,spin);
  }
  mx/=r.kg;my/=r.kg;mz/=r.kg;
  // Contacts and joints can only spend what the fall and the shot put in. Trim
  // the motion inside the body; its travel as a whole stays untouched.
  const whole=.5*r.kg*(mx*mx+my*my+mz*mz);
  const allowed=Math.max(0,r.energy+work)+r.kg*(flying?1.5:.012);
  const keep=energy>allowed&&energy-whole>1e-6?Math.sqrt(Math.max(.04,(allowed-whole)/(energy-whole))):1;
  const top=plan.maxSpeed,whirl=plan.maxSpin;
  if(keep<.999||fastest>top*top||spinning>whirl*whirl){
   for(const p of r.parts){
    const dx=p.vx-mx,dy=p.vy-my,dz=p.vz-mz,speed=Math.hypot(dx,dy,dz)*keep,spin=Math.hypot(p.wx,p.wy,p.wz)*keep;
    const a=keep*(speed>top?top/speed:1),b=keep*(spin>whirl?whirl/spin:1);
    if(a<.999){p.vx=mx+dx*a;p.vy=my+dy*a;p.vz=mz+dz*a;this.writeLinear(p);}
    if(b<.999){p.wx*=b;p.wy*=b;p.wz*=b;this.writeAngular(p);}
   }
   this.measureEnergy(r);
  }else r.energy=energy;
  if(flying)r.peak=Math.max(r.peak,core.at.y);
  r.sink=Math.max(r.sink*Math.exp(-dt*4),-core.vy);
  if(flying||r.supports.length||r.pending)return;
  if(r.landed<0)r.peak=Math.max(r.peak,core.at.y);
  if(r.landed<0){
   // Some bodies come down on folded limbs and the core never meets the deck.
   // A chest that came down fast and stopped on its own folded arms has slammed.
   const rolling=r.kg<=45&&r.clock<.18;
   const high=rolling||r.kg>150&&core.low>r.rootPosition.y+.11&&r.clock<.9;
   const slammed=!high&&!r.first&&r.sink>(r.kg>100?1.1:.6)&&core.vy>-.5&&core.low<r.rootPosition.y+r.model.height*.3;
   r.held=slammed?1:!high&&core.vy>-.45&&sinking>-.9&&r.clock>.1?r.held+dt:0;
   if(r.held<(core.low<r.rootPosition.y+.07?.06:.17)||core.at.y>r.rootPosition.y+r.model.height)return;
   this.thud(r);
  }else if(core.vy<-2.2){
   // Rolled off an edge: this was not the last landing.
   r.landed=-1;r.held=0;this.soften(r,0);return;
  }
  // Once the trunk lies still, the limbs only get a moment longer.
  const propped=r.rise>.24&&r.kg>80&&r.clock<1.45;
  const lying=!propped&&core.vx*core.vx+core.vy*core.vy+core.vz*core.vz<.05&&core.wx*core.wx+core.wy*core.wy+core.wz*core.wz<.7;
  r.quiet=propped?0:lying?r.quiet+dt:Math.max(0,r.quiet-dt*2);
  // Nor does it stiffen while the trunk still has to go over.
  const down=Math.min(propped?.15:9,Math.max((r.clock-r.landed)/plan.settle,r.quiet>.16?.55+(r.quiet-.16)*2.6:0));
  this.soften(r,down);
  if(!propped&&(fastest<.0064&&spinning<.2||down>.5&&fastest<.02&&spinning<.8||down>1.05&&fastest<.16||down>1.35&&fastest<1||r.quiet>.4&&fastest<.3))r.still++;else r.still=0;
 }
 /** The core stopped falling without touching anything itself. */
 private thud(r:RagdollRecord){
  r.landed=r.clock;
  if(r.first)return;
  r.first=true;if(!this.onContact)return;
  const e=this.event,at=r.core!.at;
  e.id=r.id;e.family=r.family;e.kind='deck';e.part='core';e.kg=r.kg;e.x=at.x;e.y=r.rootPosition.y;e.z=at.z;e.nx=e.nz=0;e.ny=1;
  // Even a low body drops its weight. Listeners ignore anything softer.
  e.speed=Math.max(1.2,r.sink);e.slide=Math.hypot(r.core!.vx,r.core!.vz);e.first=true;this.onContact(e);
 }
 /** Damping grows from the first thud so rest arrives on time, not by chance. */
 private soften(r:RagdollRecord,down:number){
  const level=Math.max(0,Math.min(12,Math.ceil(down*10)));
  if(level===r.damping)return;
  r.damping=level;
  const u=level/10,heavy=r.kg>150?1.4:1;
  for(const p of r.parts){
   const limb=p.role==='upper'||p.role==='lower';
   p.body.setLinearDamping((limb?LIMB_LINEAR_DAMP:CORE_LINEAR_DAMP)+(1.2*u+13*u*u*u)*heavy);
   p.body.setAngularDamping((limb?LIMP:CORE_ANGULAR_DAMP)+((limb?2.2:3.2)*u+18*u*u*u)*heavy);
  }
 }
 private emitted=0;
 private readonly event:{-readonly [K in keyof BodyContact]:BodyContact[K]}={id:0,family:'',kind:'deck',part:'core',kg:0,x:0,y:0,z:0,nx:0,ny:1,nz:0,speed:0,slide:0,first:false};
 private readonly normal={x:0,y:0,z:0};
 private readonly found={hit:false,fixed:false,depth:0,nx:0,ny:0,nz:0,x:0,y:0,z:0,other:undefined as Collider|undefined,self:undefined as Collider|undefined};
 private readonly visitPair=(other:Collider)=>{
  this.found.other=other;
  this.world!.contactPair(this.found.self!,other,this.visitManifold);
 };
 private readonly visitManifold=(manifold:import('@dimforge/rapier3d-simd-compat').TempContactManifold,flipped:boolean)=>{
  const {found}=this;
  // Pairs against the room's triangles report geometry but no solver points.
  let at=-1,distance=.02;
  for(let i=manifold.numContacts()-1;i>=0;i--){const d=manifold.contactDist(i);if(d<distance){distance=d;at=i;}}
  if(at<0||found.hit&&distance>=found.depth)return;
  // The normal leaves the first collider; a listener wants it back at the body.
  const first=flipped?found.other!:found.self!,n=manifold.normal(this.normal),sign=flipped?1:-1;
  const local=manifold.localContactPoint1(at,this.physicsPosition);if(!local)return;
  const q=first.rotation(),t=first.translation();
  this.point.set(local.x,local.y,local.z).applyQuaternion(this.spinQ.set(q.x,q.y,q.z,q.w));
  found.hit=true;found.depth=distance;found.nx=n.x*sign;found.ny=n.y*sign;found.nz=n.z*sign;
  found.x=this.point.x+t.x;found.y=this.point.y+t.y;found.z=this.point.z+t.z;
  found.fixed=found.other!.parent()===null&&found.other!.collisionGroups()!==PILE_GROUPS;
 };
 private contact(r:RagdollRecord,p:Part,vx:number,vy:number,vz:number,wx:number,wy:number,wz:number,jolt:number){
  const {found}=this,main=p===r.core;
  // Contact queries cross into Wasm; a part that keeps jostling asks rarely.
  p.probed=r.clock+(main?.03:.05);
  found.hit=false;found.self=p.collider;
  this.world!.contactPairsWith(p.collider,this.visitPair);
  if(!found.hit)return;
  const {nx,ny,nz}=found,deck=found.fixed&&ny>.6;let settled=false;
  if(main&&(deck||!found.fixed&&ny>.5)&&r.landed<0&&!r.carriage?.flying&&!r.supports.length&&!(r.kg<=45&&r.clock<.18)){
   r.landed=r.clock;settled=r.sink>.8;
  }
  // Thrown against a wall, it slides down and tips back into the room.
  if(main&&found.fixed&&Math.abs(ny)<.4){const flat=Math.hypot(nx,nz)||1;r.lean.set(nx/flat*2.5,nz/flat*2.5);}
  // Closing speed at the point itself, so a whipped claw outranks its root.
  const com=p.body.worldCom(this.physicsPosition),rx=found.x-com.x,ry=found.y-com.y,rz=found.z-com.z;
  const px=vx+wy*rz-wz*ry,py=vy+wz*rx-wx*rz,pz=vz+wx*ry-wy*rx,closing=-(px*nx+py*ny+pz*nz);
  // A belly that was already on the deck has not landed. thud() reports that one.
  // After a flight the hips count too: whichever half of the trunk lands first.
  const first=(main||p.role==='spine'&&r.peak>0&&r.whole)&&deck&&!r.first&&!r.pending&&closing>=(r.carriage?.flying||!main?1.4:.35);
  if(settled&&deck&&!first&&!r.first){this.thud(r);return;}
  if(!first&&(r.clock<p.quietUntil||closing<(main?.8:1.6)||jolt<.5))return;
  if(first)r.first=true;
  if((main||first)&&deck&&closing>1.6)this.rebound(r,closing);
  p.quietUntil=r.clock+CONTACT_GAP;
  if(!this.onContact||this.emitted>=MAX_CONTACTS&&!first)return;
  this.emitted++;
  const ride=r.carriage?.flying?r.carriage:undefined,e=this.event;
  e.id=r.id;e.family=r.family;e.kind=deck?'deck':found.fixed?'wall':'body';e.part=main||first?'core':'limb';e.kg=main||first?r.kg:p.mass;
  e.x=found.x;e.y=found.y;e.z=found.z;e.nx=nx;e.ny=ny;e.nz=nz;
  // Failing legs ease the last centimetres; the fall just before still counts.
  e.speed=Math.max(0,closing,first?Math.max(1.2,r.sink):0);
  const tx=px+closing*nx+(ride?.vx??0),ty=py+closing*ny,tz=pz+closing*nz+(ride?.vz??0);
  e.slide=Math.hypot(tx,ty,tz);e.first=first;
  this.onContact(e);
 }
 /** Limbs soak up a landing that a real body would return. Give a light one
  * back its small, single bounce, never more than it came down with. */
 private rebound(r:RagdollRecord,closing:number){
  const share=r.plan.rebound;
  if(!share||r.bounced||this.reduced||!r.whole||r.welded||r.peak<=0)return;
  r.bounced=true;
  const height=Math.max(0,r.peak-r.core!.at.y)*share,speed=Math.min(closing*.4,Math.sqrt(2*BODY_GRAVITY*height));
  if(speed<.7)return;
  for(const p of r.parts){p.vy=Math.max(p.vy,0)*.3+speed*(p.role==='lower'?.8:1);this.writeLinear(p);}
  r.landed=-1;r.held=0;r.energy+=r.kg*speed*speed*.5;
 }
 private fall(r:RagdollRecord,dt:number){
  r.fallSpeed-=BODY_GRAVITY*dt;let dy=r.fallSpeed*dt;
  // The frozen pose only translates. Its cached bottom-center support avoids
  // rescanning every skinned vertex or accepting an AABB corner across a pit.
  // Start above shallow solver penetration rather than casting below the floor.
  const lift=r.supportLift,origin=this.supportRay.origin;
  origin.x=r.support.x;origin.y=r.support.y+lift;origin.z=r.support.z;
  const hit=this.world!.castRay(this.supportRay,lift-dy,true,RAPIER.QueryFilterFlags.ONLY_FIXED,GROUPS);
  r.supportLift=.25;
  if(hit){
   const gap=lift-hit.timeOfImpact;
   // Ease a pressed-in claw out over a few frames instead of popping the corpse.
   if(gap>.012&&gap<.2){dy=Math.max(.003,gap*.3);r.fallSpeed=0;r.supportLift=lift;}
   else{dy=gap;r.falling=false;r.fallSpeed=0;}
  }
  else if(r.support.y+dy<r.rootPosition.y-.15){
   origin.x=r.anchor.x;origin.y=r.rootPosition.y+.25;origin.z=r.anchor.z;
   const anchorHit=this.world!.castRay(this.supportRay,.45,true,RAPIER.QueryFilterFlags.ONLY_FIXED,GROUPS);
   const floorY=anchorHit?origin.y-anchorHit.timeOfImpact:Infinity;
   if(anchorHit&&floorY<=r.rootPosition.y+.08){
    dy=floorY-r.support.y;r.falling=false;r.fallSpeed=0;this.subDeckRecoveries++;
   }
  }
  r.model.root.position.y+=dy;r.anchor.y+=dy;r.support.y+=dy;r.model.root.updateMatrixWorld(true);
  // Stop retained renderer-owned corpses below every static, including real pits.
  if(r.support.y<this.fallLimit){r.falling=false;r.fallSpeed=0;}
  if(!r.falling)this.heap(r);
 }
 /** Leave a fixed copy of the core so later bodies land on this one. */
 private heap(r:RagdollRecord){
  const core=r.core;
  if(!core||r.proxy||!r.whole)return;
  core.at.y=r.anchor.y+(core.at.y-r.coreHeight);r.coreHeight=r.anchor.y;
  const desc=partCollider(RAPIER,core.shape,core.at,core.turn),spare=this.spares.pop();
  if(spare){spare.setShape(desc.shape);spare.setTranslation(desc.translation);spare.setRotation(desc.rotation);spare.setEnabled(true);r.proxy=spare;}
  else r.proxy=this.world!.createCollider(desc.setCollisionGroups(PILE_GROUPS).setFriction(.8));
 }
 private lift(r:RagdollRecord){
  if(r.proxy){r.proxy.setEnabled(false);this.spares.push(r.proxy);r.proxy=undefined;}
 }
 /** Let a settled body find the deck again, with anything that lay on it. */
 private drop(r:RagdollRecord){
  // Native pushes can arrive on every frame of one fall. Keep its speed.
  this.lift(r);r.falling=true;r.piled=false;
 }
 private release(gone:RagdollRecord){
  for(const r of this.records.values())
   if(r!==gone&&r.settled&&r.piled&&(r.anchor.x-gone.anchor.x)**2+(r.anchor.z-gone.anchor.z)**2<9)this.drop(r);
 }
 /** Project the fitted skin points onto deck up. The pose already holds
  * the solved rotations, so this needs no additional Rapier queries. */
 touchingDeck(id:number){
  const r=this.records.get(id);
  if(!r)return this.authored.has(id);
  const y=r.settled?r.support.y:r.lowestY;
  return y!==undefined&&y>=-.09&&y<=.065;
 }
 private apply(r:RagdollRecord,dt=0){
  // Joints hold exactly in the picture: each part hangs from its parent's
  // displayed anchor, so solver error never stretches or opens a limb.
  let lowest=Infinity;
  for(const p of r.parts){
   const q=p.body.rotation(this.physicsRotation);p.turn.set(q.x,q.y,q.z,q.w);
   if(p.parent)p.at.copy(p.anchor).applyQuaternion(p.parent.turn).add(p.parent.at);
   else{p.at.copy(p.body.translation(this.physicsPosition));p.at.y-=r.sunk;}
   // Third row of the rotation: the height each point contributes.
   const {x,y,z,w}=p.turn,a=2*(x*y+w*z),b=1-2*(x*x+z*z),c=2*(y*z-w*x),cloud=p.cloud;
   // High in the air no point of this part can be the lowest or the buried one.
   if(p.at.y-p.reach>Math.min(lowest,r.rootPosition.y+.2)){p.low=p.at.y-p.reach;p.deep=0;continue;}
   let low=Infinity,at=0;
   for(let i=0;i<cloud.length;i+=3){const y=a*cloud[i]+b*cloud[i+1]+c*cloud[i+2];if(y<low){low=y;at=i;}}
   p.low=p.at.y+low;lowest=Math.min(lowest,p.low);
   p.deep=p.low+r.sunk<r.rootPosition.y-.02?this.sunken(r,p,at):0;
  }
  r.lowestY=lowest;
  // Parent-first world -> local mapping retains imported bind matrices and GPU
  // skinning. Unsimulated bones follow the nearest simulated parent unchanged.
  r.model.root.updateWorldMatrix(true,false);
  for(const {node,part:p} of r.hierarchy){
   if(p){
    // Nonuniform fitted skins introduce shear below rotated parents. A TRS
    // decomposition loses that shear and lets rendered skin escape its fitted
    // physics proxies. Retain the exact captured linear map under rigid motion.
    this.inverse.copy(node.parent!.matrixWorld).invert();
    this.rigidWorld.makeRotationFromQuaternion(p.turn).setPosition(p.at);
    node.matrix.multiplyMatrices(this.inverse,this.rigidWorld).multiply(p.bindLinear);
   }
   // Frozen unsimulated bones have matrixAutoUpdate=false, so force their world
   // matrix to follow the already updated parent while retaining their locals.
   node.matrixWorldNeedsUpdate=true;node.updateWorldMatrix(false,false);
  }
  const first=r.parts[0].at;
  // Ease the rig origin onto the body. A spinning corpse has no other centre.
  r.anchorOffset.multiplyScalar(.94 ** (60*dt));
  r.anchor.set(first.x+r.anchorOffset.x,first.y,first.z+r.anchorOffset.y);
 }
 /** Depth of the lowest skin point under solid deck. Zero over a pit. */
 private sunken(r:RagdollRecord,p:Part,at:number):number{
  const low=p.low+r.sunk,origin=this.supportRay.origin;
  if(low<r.rootPosition.y-.7)return 0;
  this.point.fromArray(p.cloud,at).applyQuaternion(p.turn).add(p.at);
  origin.x=this.point.x;origin.y=r.rootPosition.y+.3;origin.z=this.point.z;
  const hit=this.world!.castRay(this.supportRay,.34,true,RAPIER.QueryFilterFlags.ONLY_FIXED,GROUPS);
  const depth=hit?origin.y-hit.timeOfImpact-low:0;
  return depth>0&&depth<.7?depth:0;
 }
 private cacheSupport(r:RagdollRecord){
  this.poseBounds(r,this.bounds);
  if(this.bounds.isEmpty())r.support.copy(r.anchor).y-=.05;
  else {this.bounds.getCenter(r.support);r.support.y=this.bounds.min.y;}
  if(r.whole&&r.family!=='marine'){
   const y=restingSkinFloor(r.model.root);
   if(Number.isFinite(y))r.support.y=y;
  }
  // The marine uses a different skin layout from the compressed creatures.
  // Refine only the height once, retaining the original pit probe location
  // and the independent support of shattered fragments.
  if(r.whole&&r.family==='marine'){
   this.bounds.makeEmpty();
   for(const child of r.model.root.children)child.traverseVisible(node=>{
    if(!(node instanceof T.SkinnedMesh)||node.geometry.hasAttribute('identityRole'))return;
    const material=node.material;
    if(Array.isArray(material)?material.every(m=>!m.visible||m.opacity===0):!material.visible||material.opacity===0)return;
    fitSkinBounds(node,this.bounds);
   });
   if(!this.bounds.isEmpty())r.support.y=this.bounds.min.y;
  }
  // Reach the deck even when the terminal skin is embedded, staying below overhead fixtures.
  r.supportLift=T.MathUtils.clamp(r.rootPosition.y+.25-r.support.y,.25,1.1);
 }
 /** Once ice breaks apart, only the fragment carrying the corpse anchor
  * supports the final pose. A shard falling through a hole elsewhere must
  * never lift the pieces that stayed on deck. */
 private poseBounds(r:RagdollRecord,bounds:T.Box3){
  bounds.makeEmpty();
  if(!r.parts.length){
   const root=r.model.root,points=new PartPoints(root,new Set([root])).of(root);
   for(let i=0;i<points.length;i+=3)bounds.expandByPoint(this.point.fromArray(points,i));
   return;
  }
  for(const p of r.parts){
   for(let i=0;i<p.cloud.length;i+=3)
    bounds.expandByPoint(this.point.fromArray(p.cloud,i).applyQuaternion(p.turn).add(p.at));
   if(!r.whole&&!r.joints.length)break; // apply() anchors to the first part.
  }
 }
 private settleWithoutPhysics(id:number,death:AuthoredDeath){
  death.model.poseDeath?.(death.cue,1);
  death.model.root.updateMatrixWorld(true);
  const record=this.blank(id,death.model,death.family,death.cue,death.poses,death.rootPosition);
  record.age=death.age;record.settled=true;record.falling=true;record.anchor.copy(death.anchor);
  this.cacheSupport(record);
  this.records.set(id,record);
 }
 private recoverSubDeck(r:RagdollRecord):boolean {
  const origin=this.supportRay.origin;
  origin.x=r.anchor.x;origin.y=r.rootPosition.y+.35;origin.z=r.anchor.z;
  const hit=this.world!.castRay(this.supportRay,.55,true,RAPIER.QueryFilterFlags.ONLY_FIXED,GROUPS);
  if(!hit)return false;
  const floorY=origin.y-hit.timeOfImpact;
  if(floorY>r.rootPosition.y+.08)return false;
  this.retire(r,true);
  const lift=floorY-r.support.y;
  if(lift>0){
   r.model.root.position.y+=lift;r.anchor.y+=lift;r.support.y+=lift;
   r.model.root.updateMatrixWorld(true);
  }
  r.falling=false;r.fallSpeed=0;
  this.subDeckRecoveries++;
  return true;
 }
 private retire(r:RagdollRecord,poseCurrent=false){
  if(r.settled)return;
  if(!poseCurrent)this.apply(r);
  this.cacheSupport(r);
  // A body resting on another corpse stays there; the deck is not its floor.
  const {found}=this;
  r.piled=false;
  if(r.core&&r.whole){
   found.hit=false;found.self=r.core.collider;
   this.world!.contactPairsWith(r.core.collider,this.visitPair);
   r.piled=found.hit&&!found.fixed&&found.ny>.35&&r.support.y>r.rootPosition.y+.02;
  }
  for(const p of r.parts)this.world!.removeRigidBody(p.body);
  for(const {node,part} of r.hierarchy)if(part)node.matrix.decompose(node.position,node.quaternion,node.scale);
  if(!r.first){
   // Thin bodies can come to rest on their limbs alone.
   r.first=true;
   if(this.onContact&&r.support.y<r.rootPosition.y+.12){
    const e=this.event;e.id=r.id;e.family=r.family;e.kind='deck';e.part='core';e.kg=r.kg;e.x=r.anchor.x;e.y=r.support.y;e.z=r.anchor.z;e.nx=e.nz=0;e.ny=1;e.speed=r.sink;e.slide=0;e.first=true;
    this.onContact(e);
   }
  }
  r.parts=[];r.hierarchy=[];r.joints=[];r.supports.length=0;r.carriage=undefined;r.coreHeight=r.anchor.y;
  r.settled=true;r.falling=!r.piled;r.fallSpeed=0;
  if(r.piled)this.heap(r);
 }
 has(id:number){return this.records.has(id)||this.authored.has(id);}
 isActive(id:number){return this.authored.has(id)||this.records.get(id)?.settled===false;}
 position(id:number){return this.records.get(id)?.anchor??this.authored.get(id)?.anchor;}
 private carriage(r:RagdollRecord):Carriage{
  const {x,z}=r.anchor;
  return r.carriage??={flying:false,seen:false,seconds:0,vx:0,vz:0,x,z,fromX:x,fromZ:z,nx:x,nz:z,moved:false,idle:0};
 }
 /** Accept the native corpse position. In the air it drives the body; on the
  * deck it only tethers it. Nothing is teleported or stopped dead. */
 sync(id:number,x:number,z:number){
  const pending=this.authored.get(id);if(pending){pending.model.root.position.x+=x-pending.anchor.x;pending.model.root.position.z+=z-pending.anchor.z;pending.anchor.x=x;pending.anchor.z=z;pending.velocity.x=pending.velocity.z=0;return;}
  const r=this.records.get(id);if(!r)return;
  if(r.settled){
   const dx=x-r.anchor.x,dz=z-r.anchor.z,gap=Math.hypot(dx,dz);
   // The body already came to rest near here. Follow only a real move.
   if(gap<.6)return;
   this.release(r);
   // Trail it at that distance, so even a late native push never jumps.
   const pull=gap>3?1:(gap-.58)/gap;x=r.anchor.x+dx*pull;z=r.anchor.z+dz*pull;
   r.model.root.position.x+=dx*pull;r.model.root.position.z+=dz*pull;r.support.x+=dx*pull;r.support.z+=dz*pull;r.anchor.x=x;r.anchor.z=z;
   if(r.core){r.core.at.x+=dx*pull;r.core.at.z+=dz*pull;}
   this.drop(r);return;
  }
  const ride=this.carriage(r);
  ride.fromX=ride.nx;ride.fromZ=ride.nz;
  ride.nx=x;ride.nz=z;ride.moved=true;
 }
 private restore(poses:BonePose[]){
  for(const p of poses){p.bone.position.copy(p.position);p.bone.quaternion.copy(p.rotation);p.bone.scale.copy(p.scale);p.bone.matrixAutoUpdate=p.auto;p.bone.updateMatrix();}
 }
 remove(id:number){
  const pending=this.authored.get(id);if(pending){this.restore(pending.poses);pending.model.root.position.copy(pending.rootPosition);this.authored.delete(id);if(pending.hold)this.waiting--;return;}
  const r=this.records.get(id);if(!r)return;
  if(!r.settled)for(const p of r.parts)this.world!.removeRigidBody(p.body);
  this.lift(r);this.records.delete(id);this.release(r);
  this.restore(r.poses);
  r.model.root.position.copy(r.rootPosition);r.model.root.updateMatrixWorld(true);
 }
 inspect(id:number){return this.records.get(id)?.parts.map(p=>({name:p.bone.name,mass:p.mass,position:{...p.body.translation()},rotation:{...p.body.rotation()},sleeping:p.body.isSleeping()}));}
 maxJointError(id:number){
  let error=0;for(const j of this.records.get(id)?.joints??[]){const a=j.body1(),b=j.body2(),qa=a.rotation(),qb=b.rotation();const va=new T.Vector3().copy(j.anchor1()).applyQuaternion(new T.Quaternion(qa.x,qa.y,qa.z,qa.w)).add(a.translation());const vb=new T.Vector3().copy(j.anchor2()).applyQuaternion(new T.Quaternion(qb.x,qb.y,qb.z,qb.w)).add(b.translation());error=Math.max(error,va.distanceTo(vb));}return error;
 }
 snapshot(contacts=false){let pairs=0;if(contacts&&this.world)for(const r of this.records.values())for(const part of r.parts)this.world.contactPairsWith(part.body.collider(0),()=>{pairs++;});let active=this.authored.size,falling=0,bodies=0,joints=0,welded=0,heaped=0,colliders=0,disabledStatics=0;for(const c of this.statics)if(!c.isEnabled())disabledStatics++;for(const r of this.records.values()){if(!r.settled)active++;if(r.falling)falling++;if(r.welded&&!r.settled)welded++;if(r.proxy)heaped++;bodies+=r.parts.length;joints+=r.joints.length;for(const part of r.parts)colliders+=part.body.numColliders();}return{active,falling,bodies,joints,welded,settled:this.records.size+this.authored.size-active-falling,budget:RAGDOLL_BUDGET[this.tier],collisionGroups:GROUPS,looseParts:this.pieces?.count??0,movingParts:this.pieces?.active??0,staticColliders:(this.world?.colliders.len()??0)-colliders-heaped-this.spares.length-disabledStatics-(this.pieces?.active??0),stepMs:this.elapsedMs,physicsMs:this.physicsMs,starts:this.starts,contacts:pairs,steps:this.steps,overflow:this.overflow,subDeckRecoveries:this.subDeckRecoveries};}
 /** Return to the prepared static world without retaining bodies from an earlier visit. */
 reset(){
  for(const id of [...this.authored.keys()])this.remove(id);
  for(const id of [...this.records.keys()])this.remove(id);
  this.pieces?.clear();
  // A recent heavy fall can borrow a solver slot for 1.1 seconds. Its
  // cooldown and the last crowd's admission queue belong to that visit.
  this.spell=-5;this.admitted=this.waiting=this.emitted=0;
  this.crowd=false;this.places=this.maxAdmissions;
  this.accumulator=INITIAL_PHASE;this.elapsedMs=0;this.steps=0;this.starts=0;
  this.physicsMs=0;this.stepEstimateMs=0;this.overflow=0;this.subDeckRecoveries=0;
 }
 dispose(){this.reset();this.pieces=undefined;this.world?.free();this.world=undefined;this.statics=[];this.spares.length=0;}
}
