import * as T from 'three';
import {BROOD_SPECIES, SPECIES_RIG} from '../game/enemies/species';
import {DIFFICULTIES} from '../game/difficulty';
import {bodyClass} from './physics/bodyTypes';
import {FODDER_VISUAL_SCALE,SWARM_CONCURRENT_CAP} from '../game/waves/swarmTuning';
import {matronModel} from './MatronModel';
import {broodPodModel} from './BroodPodModel';
import {setActorLOD} from './ActorLOD';
import {skipHiddenTransforms} from './StaticRoomTransforms';
import {alien,disposeModel,type ActorModel} from './models';
type Baseline={rootScale:T.Vector3;bodyPosition:T.Vector3;bodyQuaternion:T.Quaternion;bodyScale:T.Vector3};
// Falling and fading bodies keep their rigs while the director fills the
// live slots again. Prepare enough for both, including a Low to High switch.
export const CORPSE_CAP = {high:10,low:6} as const;
export const CORPSE_FADE_RESERVE = 6;
// Standard and Veteran can admit three extra bodies in late encounters.
const liveSlots = Math.max(...SWARM_CONCURRENT_CAP) + DIFFICULTIES.standard.finalActConcurrentBonus;
const crawlerReserve = liveSlots + CORPSE_CAP.high + CORPSE_FADE_RESERVE;

// Warm both ranks before combat. Late flanks can bring ten Stalkers, and
// Veteran interleaves Spitters with the firing lanes and crawler screen.
// These are preparation budgets only. Overlapping beats can still borrow
// extra rigs, and the pool keeps them for the next wave.
export const WAVE_RESERVES = {
 ...Object.fromEntries(BROOD_SPECIES.map(id => [id, {
   regular: SPECIES_RIG[id] === 'crawler' ? 3 : 2, elite: 1,
 }])),
 crawler: {regular: crawlerReserve, elite: 2},
 brute: {regular: 3, elite: 3},
 spitter: {regular: 10, elite: 6},
 stalker: {regular: 10, elite: 6},
 carrier: {regular: 2, elite: 2},
 'brood-pod': {regular: 3, elite: 1},
} as const;
/** Retain prepared rigs/materials after death instead of rebuilding and releasing GPU programs. */
export class ActorPool {
 private free=new Map<string,ActorModel[]>();
 private keys=new WeakMap<ActorModel,{key:string;kind:string;elite:boolean;champion?:string;fodder:boolean}>();
 private baselines=new WeakMap<ActorModel,Baseline>();
 private sanitize(model:ActorModel){
  const baseline=this.baselines.get(model);
  model.root.position.set(0,0,0);model.root.rotation.set(0,0,0);
  if(baseline)model.root.scale.copy(baseline.rootScale);
  model.root.visible=true;
  if(baseline){
   model.body.position.copy(baseline.bodyPosition);
   model.body.quaternion.copy(baseline.bodyQuaternion);
   model.body.scale.copy(baseline.bodyScale);
  }
  model.body.visible=true;
  model.dissolve?.(0);
  model.root.traverse(node=>{
   if(node instanceof T.Bone)node.matrixAutoUpdate=true;
   if(node instanceof T.Mesh)node.frustumCulled=false;
  });
 }
 /** An ID can survive a hatch, promotion or local encounter reset. Match
  * the actual model that was borrowed, without building keys every frame. */
 matches(model:ActorModel,kind:string,elite=false,champion?:string,fodder=false){
  const skin=this.keys.get(model);
  return !!skin&&skin.kind===kind&&skin.elite===elite&&skin.champion===champion&&skin.fodder===fodder;
 }
 take(kind:string,elite=false,champion?:string,fodder=false){
  const matron=kind==='carrier' && champion==='matron';
  const key=matron?'matron':`${kind}:${elite}`;
  let model=this.free.get(key)?.pop();
  if(!model){
   model=matron?matronModel():kind==='brood-pod'?broodPodModel():alien(kind,elite);
   // The final camera sets root visibility before the scene walk. Death
   // handoff and preparation force a full update even when off screen.
   skipHiddenTransforms(model.root);
   this.keys.set(model,{key,kind,elite,champion,fodder});
   this.baselines.set(model,{
    rootScale:model.root.scale.clone(),
    bodyPosition:model.body.position.clone(),
    bodyQuaternion:model.body.quaternion.clone(),
    bodyScale:model.body.scale.clone(),
   });
  }else{
   // Warden and Brute borrow the same armature. The rank determines the
   // visible mesh, stance and finish for this particular borrow.
   const skin=this.keys.get(model)!;
   skin.elite=elite;skin.champion=champion;skin.fodder=fodder;
  }
  this.sanitize(model);
  // Size and inertia belong to this borrow. A lethal hit can arrive before
  // a live frame, and the next borrower can be a different size.
  if(fodder)model.root.scale.multiplyScalar(FODDER_VISUAL_SCALE);
  model.bodyClass=bodyClass(champion??kind,elite,fodder);
  model.springs?.setMass(model.bodyClass.kg);
  return model;
 }
 /** Apply the warning pose relative to the original rig every frame. A
  * recycled swarm actor can change both size and bite on the next borrow. */
 setSwarmBite(model:ActorModel,strong:boolean,windup:number){
  const baseline=this.baselines.get(model);
  if(!baseline)return;
  const scale=model.root.scale.copy(baseline.rootScale).multiplyScalar(FODDER_VISUAL_SCALE);
  if(strong){
   scale.x*=1.24;
   scale.y*=1.24+.22*windup;
  }
 }
 release(model:ActorModel){
  model.root.removeFromParent();const key=this.keys.get(model)?.key;if(!key){disposeModel(model.root);return;}
  const list=this.free.get(key)??[];if(list.includes(model))return;
  const capacity=key==='crawler:false'?crawlerReserve:key.endsWith(':true')?8:24;
  if(list.length>=capacity){model.stop?.();disposeModel(model.root);return;}
  setActorLOD(model.root,false);model.reset?.();this.sanitize(model);model.bodyClass=undefined;list.push(model);this.free.set(key,list);
 }
 dispose(){for(const list of this.free.values())for(const model of list){model.stop?.();disposeModel(model.root);}this.free.clear();}
}
