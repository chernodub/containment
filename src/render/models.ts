import {isBroodSpecies, SPECIES_RIG} from '../game/enemies/species';
import {poseSocket} from './motion/PoseSocket';
import {broodGround} from './motion/BroodGround';
import {broodHinges,type CastClock} from './motion/BroodHinges';
import type {SuitLook} from './abilities/BuildLook';
import type { AbilitiesSnapshot, AbilityElement } from '../game/abilities/contract';
import {eliteDeckLight} from './ActorGlints';
import {BroodDamage} from './damage/BroodDamage';
import {groundedCollapse} from './motion/GroundedCollapse';
import {actorLODGeometry,setActorLOD} from './ActorLOD';
import {wardenRecoil} from './motion/WardenRecoil';
import {heavyContacts} from './motion/HeavyContacts';
import {guardianStunIndicator} from './GuardianStunIndicator';
import {weaponTopEdge} from './lighting/WeaponTopEdge';
import * as T from 'three';
import {AuthoredMotionPlayer} from './motion/AuthoredMotion';
import {AuthoredMarineMotion} from './motion/AuthoredMarineMotion';
import {AuthoredEnemyMotion,BroodHitLayer,broodStepBank} from './motion/AuthoredEnemyMotion';
import {AnatomicalFrost} from './motion/AnatomicalFrost';
import {originalCreatureFrost,originalCreatureHeight,originalCreatureFootprints,originalCreatureRankScale,originalCreatureRankHeight,originalCreatureStandingBounds,posedFootLift,wardenDeckOffset,originalCreatureEmission,type CreatureEmissionRegion} from './OriginalCreatureAnatomy';
import {lowestSkin} from './physics/bodyShapes';
import {EnemyMotion,type EnemyAttackPhase,type EnemyStrikeShape} from './motion/EnemyMotion';
import type {Blow,HitSprings} from './motion/HitSprings';
import {MarineMotion} from './motion/MarineMotion';
import {MarineActionMotion,statusDeathCue} from './motion/MotionEvents';
import type {GameEffect} from '../DepthGame';
import {chargeSpeed} from '../game/enemies/attackShapes';
import {RAM_STUN_MS} from '../game/enemies/speciesTactics';
import {ENEMY_SPAN} from '../game/combat/enemyContact';
import {ENEMIES,ENEMY_FAMILY_SCALE,ELITE_BODY_SCALE,enemyBodyRadius} from '../game/enemies/catalog';
import {MAT,shell,rod,box,ring,batch,disposeModel,geometry} from './meshParts';
import {instantiateAsset,type AssetName} from './assets';
import {afflictionEffects,NO_AFFLICTION,type AfflictionStatus} from './afflictions';
import {evolvedWeapons} from './EvolvedWeapons';
import type {Form} from '../game/roguelike/evolutions';
import {weaponModel,type GunModel} from './weapons';
import type {WeaponId} from '../game/combat/types';
import {actorSurface} from './vfx/ActorSurface';
import {setGraphicShadowPlane} from './lighting/GraphicSurface';
// Radians per bind-space unit. K11 skeletons use different authoring scales.
const HIDE_FREQUENCY: Readonly<Partial<Record<string,number>>> = {crawler:50,stalker:25,spitter:15,carrier:7};
// Shadow terminator, edge terminator, shadow gain and Carrier atlas flag.
const BROOD_FORM: Readonly<Partial<Record<string, readonly [number, number, number, number]>>> = {
 crawler: [-.06,.94,.34,2], spitter: [-.24,.94,.38,3], stalker: [.26,.95,.32,4],
 carrier: [-.04,.93,.40,1], matron: [-.20,.94,.45,1],
};
/** SHADER25b: small families keep a lighter shadow plane so they stay findable on the darkest decks. */
const SMALL_FAMILY_SHADOW_PLANE=.68;
// CREATURE26: Brute zone levels (lit albedo: carapace, plate, flesh, bone) for its three anatomy value shapes.
// CREATURE26: the Warden's rank scale fell 3.8 -> 2.79 so its drawn reach is ~2.3 m; this presentation-only
// stature factor (was .86) keeps its in-game height at the WARDEN25 4.41 m.
// Preserve the public fit with the taller vertical sail (HEAVY42 bind height 8.817).
const WARDEN_STATURE=1.146;
// Armour, plate, flesh, bone and the wet highlight on flesh.
const CREATURE_ZONE_LEVELS: Readonly<Partial<Record<string, readonly [number, number, number, number, number]>>> = {
 crawler: [.050, .050, .14308, .180, .08],
 stalker: [.052, .052, .07121, .187, .06],
 spitter: [.048, .048, .16245, .185, .10],
 carrier: [.050, .050, .108, .180, .075],
 brute: [.050, .050, .105, .190, .16],
};
import {alienIdentity,marineIdentity,FAMILY_IDENTITY,FAMILY_LANTERNS, ENEMY_BODY_COLORS,CREATURE_BODY_HUES,CREATURE_DECK_TINTS,rigAccent} from './ActorIdentity';
export {MAT,box,ball,rod,disposeModel} from './meshParts';
export type ActorModel={
 damage?:BroodDamage;
 spotter?:(strength:number,angle:number)=>void;
 outlet?:(out:T.Vector3)=>T.Vector3;
 torsoSocket?:(out:T.Vector3)=>T.Vector3;
 strikeLight?:(point:T.Vector3|undefined,strength:number,dt?:number)=>void;strikeSocket?:(out:T.Vector3)=>T.Vector3|undefined;powerAccent?:(element:AbilityElement,bearing:number)=>void;elementContact?:(element:AbilityElement)=>void;root:T.Group;body:T.Group;limbs:T.Group[];height:number;weapon?:T.Group;
 animate:(time:number,moving:number,aim:number,recoil?:number,reload?:number,velocity?:{x:number;y:number},slots?:AbilitiesSnapshot['slots'])=>void;
 /** Refresh attached weapon after presentation changes the body pose, before sampling the muzzle. */
 syncWeaponPose?:()=>void;
 scenePose?:MarineMotion['scenePose'];
 posePortrait?:()=>void;
 weaponImpact?:(angle:number,power:number,cool:boolean,tone?:'flesh'|'armor'|'crit',duration?:number)=>void;
 recoveryStagger?:()=>void;
 deflect?:()=>void;
 setBloodFill?:(amount:number)=>void;
 setWaitingState?:(waiting:boolean,feintProgress?:number,ordinary?:boolean,paceSide?:number,planted?:boolean)=>void;
 setDeathAge?:(seconds:number)=>void;
 readonly groundedDeath?:boolean|'authored';
 bodyClass?:import('./physics/bodyTypes').BodyClass;
 setPodCountdown?:(remainingMs:number,stage?:import('../game/enemies/EnemySystem').PodStage,remainingFraction?:number)=>void;
 setPlateOpen?:(open:number)=>void;
 setBossState?:(stunMs:number,broodMs:number,chargeMs:number,specialCooldownMs?:number,marineBearing?:number,wallHit?:boolean)=>void;
 setEmissionRegion?:(region:CreatureEmissionRegion,strength:number)=>void;
 /** Renderer visibility/waiting-pose LOD only; direct rig studies stay full rate. */
 setMotionVisible?:(visible:boolean,quietLocomotion?:boolean)=>void;
 terminalCue?:(cue:import('./DeathRagdolls').DeathCue)=>import('./DeathRagdolls').DeathCue;
 setQueuedBite?:(queued:boolean)=>void;
 shadeCastPeak?:()=>void;
 reactToElement?:(element:import('./motion/OverdriveReactions').TargetElement,angle:number)=>void;
 applyCombatFinish?:()=>void;
 elementalHold?:()=>boolean;
 corpseEffectReady?:(seconds:number)=>boolean;
 poseDeath?:(cue:import('./DeathRagdolls').DeathCue,progress:number)=>number;
 setAttackState?:(phase:EnemyAttackPhase,progress:number,lockedAngle:number,shape?:EnemyStrikeShape|null,power?:CastClock)=>void;
 setCrowdRim?:(strength:number)=>void;setRig?:(rig:string|null,suit?:SuitLook|null,charge?:number)=>void;prepareRigVariants?:()=>()=>void;setAimPitch?:(radians:number)=>void;setStageLight?:(strength:number)=>void;setThreat?:(windupMs:number,pendingAttack:'spit'|'charge'|null,champion?:string,alpha?:number,durationMs?:number)=>void;equip?:(id:WeaponId,form?:Form)=>void;muzzleWorld?:(target:T.Vector3)=>T.Vector3;ejectionWorld?:(target:T.Vector3)=>T.Vector3|null;
 /** Optional heel-strike callback for heavy actors (brute/warden/matron) at walk phases 0.0 and 0.5. */
 onFootstep?:(worldPos:T.Vector3,foot:'L'|'R',family:string,kg?:number)=>void;
 reset?:()=>void;prepare?:()=>void;setAffliction?:(status:AfflictionStatus)=>void;freeze?:()=>void;attack?:(power?:import('../game/enemies/elitePowers').ElitePowerId,shot?:boolean)=>void;hit?:(strength?:number,direction?:number,heavy?:boolean,weapon?:WeaponId,blow?:Readonly<Blow>)=>void;
 /** Secondary body motion: thrown limbs, landings and blows that connect. */
 readonly springs?:HitSprings;connectBlow?:()=>void;setMotionOptions?:(strength:number,reducedMotion:boolean)=>void;setMotionSeed?:(seed:number)=>void;setAction?:(id:string,progress:number)=>void;setDead?:(dead:boolean)=>void;motionEvent?:(event:GameEffect)=>void;setExposed?:(exposed:boolean)=>void;stop?:()=>void;
 dissolve?:(progress:number)=>void;setFlashIntensity?:(value:number)=>void;setColliderDebug?:(visible:boolean,radius?:number)=>void;};
const vec=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
// Nominal metres per armature unit in m10-motion/enemy_light.py and
// enemy_heavy.py. The new shells share clips but fit different footprints.
const GAIT_SCALE: Readonly<Record<string,number>> = {
 crawler:.4753, stalker:.2498, spitter:.1118, carrier:.07945, brute:.246, warden:.3504,
};
const BROOD_STRIDE: Readonly<Record<string,number>> = {
 crawler:.95, stalker:1.36, spitter:.80, carrier:1.1028, brute:.9594, warden:2.25,
};
const species:Record<string,{asset:AssetName;span:number;height?:number}>={
 crawler:{asset:'dretch',span:ENEMY_SPAN.crawler},stalker:{asset:'basilisk',span:ENEMY_SPAN.stalker},spitter:{asset:'marauder',span:ENEMY_SPAN.spitter},
 carrier:{asset:'dragoon',span:ENEMY_SPAN.carrier},brute:{asset:'brute',span:ENEMY_SPAN.brute},queen:{asset:'tyrant',span:ENEMY_SPAN.queen},
};
// Reference stand envelopes keep edits to a claw or muzzle from rescaling the animal.
const standBounds: Partial<Record<AssetName,{size:T.Vector3;center:T.Vector3;minY:number}>> = {
 tyrant: {
  size: new T.Vector3(8.041213, 4.992038, 7.173330),
  center: new T.Vector3(.001445, 2.477302, .898714),
  minY: -.018717,
 },
 basilisk: {
  size: new T.Vector3(3.879815939802743, 2.098119851548299, 3.210807095892439),
  center: new T.Vector3(0.06267397533740793, 1.0037272526236696, -0.06145616414854349),
  minY: -0.04533267315047994,
 },
};
const rigMetrics=new Map<string,{size:T.Vector3;center:T.Vector3;minY:number}>();
/** Opt-in capture aid. Ordinary actors allocate no debug mesh/material or draw. */
export function colliderDebug(root:T.Group,defaultRadius:number){
 let disc:T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>|undefined;
 return(visible:boolean,radius=defaultRadius)=>{
  if(!disc&&visible){
   const material=new T.MeshBasicMaterial({color:root.name==='marine'?0x9fe8ff:0xff5a36,transparent:true,opacity:.72,depthWrite:false,side:T.DoubleSide});material.userData.actorMaterial=true;
   disc=new T.Mesh(geometry('g4-debug-collider-ring',()=>new T.RingGeometry(.92,1,48)),material);disc.name='debug-collider-disc';disc.rotation.x=-Math.PI/2;disc.position.y=.028;disc.castShadow=disc.receiveShadow=false;root.add(disc);
  }
  if(disc){disc.visible=visible;disc.scale.setScalar(Math.max(0,radius));disc.castShadow=disc.receiveShadow=false;}
 };
}
function rig(name:AssetName,span:number,human=false,collisionRadius?:number){
 const source=instantiateAsset(name),root=new T.Group(),body=new T.Group();root.add(body);body.add(source.root);source.root.rotation.y=-Math.PI/2;
 const mixer=new T.AnimationMixer(source.root),actions=new Map<string,T.AnimationAction>(),upper=new Set<string>();
 if(human)source.root.getObjectByName('ribs')?.traverse(o=>upper.add(o.name));
 const action=(name:string):T.AnimationAction|undefined=>{let existing=actions.get(name);if(existing)return existing;const clip=source.clips.find(c=>c.name===name);if(!clip)return;
  const masked=human&&!name.startsWith('m10-')?new T.AnimationClip(clip.name,clip.duration,clip.tracks.filter(t=>clip.name.endsWith('_delta')?upper.has(t.name.split('.')[0]):!upper.has(t.name.split('.')[0]))):clip;
  existing=mixer.clipAction(masked);actions.set(name,existing);return existing;
 };
 const idle=action('stand')??action('idle');idle?.play();if(human){const pose=action('shotgun_delta');pose?.play();if(pose)pose.paused=true;}mixer.update(0);root.updateMatrixWorld(true);
 const reference=standBounds[name];
 let metrics=reference && source.materials.some(material=>material.userData.k11Original&&!material.userData.authoredActorFinish)?reference:rigMetrics.get(name);if(!metrics){const bounds=new T.Box3();root.traverseVisible(object=>{/* HERO24: rig kit (Arc mast, Cryo dewars) may stand above the helmet; the marine's scale stays fitted to the body. */if(object instanceof T.Mesh&&!(human&&/^k10-rig-/.test(object.name||object.parent?.name||'')))bounds.expandByObject(object,true);});metrics={size:bounds.getSize(new T.Vector3()),center:bounds.getCenter(new T.Vector3()),minY:bounds.min.y};rigMetrics.set(name,metrics);}
 const {size,center,minY}=metrics,factor=span/(human?size.y:Math.max(size.x,size.z));
 // A collider is a circle: fitting only the widest axis lets diagonal legs and
 // thoraxes cross a touching neighbor. Preserve height, tighten horizontal stance.
 const radial=Math.hypot(size.x,size.z)*.5*factor;
 const horizontal=collisionRadius===undefined?1:Math.min(1,collisionRadius*.94/radial);
 // K11 Lantern Brood skins are sculpted in collider-fitted proportions: height follows the authored aspect.
 let k11Aspect=0;source.root.traverse(o=>{if(o.userData.k11Aspect)k11Aspect=o.userData.k11Aspect;});
 const vertical=k11Aspect?factor*horizontal*k11Aspect:factor;
 source.root.scale.set(factor*horizontal,vertical,factor*horizontal);body.position.y=-minY*vertical;source.root.position.x=-center.x*factor*horizontal;source.root.position.z=-center.z*factor*horizontal;
 root.userData.colliderRadius=collisionRadius;
 const restBones:Array<{bone:T.Bone;position:T.Vector3;quaternion:T.Quaternion;scale:T.Vector3}>=[];
 source.root.traverse(o=>{if(o instanceof T.Bone)restBones.push({bone:o,position:o.position.clone(),quaternion:o.quaternion.clone(),scale:o.scale.clone()});});
 const height=size.y*vertical;let current=idle,previous:number|undefined,attackTime=0,phase=0,rate=1;
 const switchTo=(next:T.AnimationAction|undefined,oneShot=false)=>{if(!next||next===current&&!oneShot)return;next.reset().setEffectiveWeight(1).setEffectiveTimeScale(oneShot?1:rate);next.setLoop(oneShot?T.LoopOnce:T.LoopRepeat,oneShot?1:Infinity);next.clampWhenFinished=oneShot;if(!oneShot)next.time=next.getClip().duration*phase;next.play();current?.fadeOut(.13);next.fadeIn(.13);current=next;};
 const step=(time:number,moving:number,backwards=false,speed=1)=>{const dt=previous===undefined?0:Math.max(0,Math.min(.05,time-previous));previous=time;attackTime=Math.max(0,attackTime-dt);if(!attackTime)switchTo(moving>.3?(backwards?action('run_back'):action('run'))??action('walk'):idle);if(current&&moving>.3&&!attackTime)current.setEffectiveTimeScale(speed*rate);mixer.update(dt);};
 return{...source,assetRoot:source.root,root,body,height,span:span*horizontal,mixer,actions,action,step,setPhase(value:number){phase=((value*.61803398875)%1+1)%1;rate=.94+.12*(((value*.41421356237)%1+1)%1);if(current){current.time=current.getClip().duration*phase;if(current===idle)current.setEffectiveTimeScale(rate);}},
 brace(){attackTime=0;switchTo(idle);},react(heavy:boolean){const pain=action(heavy?'pain2':'pain1')??action('pain')??action('pain1');if(pain){switchTo(pain,true);attackTime=.24;pain.setEffectiveTimeScale(pain.getClip().duration/.24);}},
 reset(){mixer.stopAllAction();for(const p of restBones){p.bone.position.copy(p.position);p.bone.quaternion.copy(p.quaternion);p.bone.scale.copy(p.scale);}mixer.timeScale=1;previous=undefined;attackTime=0;current=idle;idle?.reset().setEffectiveWeight(1).setEffectiveTimeScale(1).play();root.position.set(0,0,0);root.rotation.set(0,0,0);root.scale.set(1,1,1);body.scale.set(1,1,1);root.visible=true;body.visible=true;body.rotation.set(0,0,0);root.traverse(o=>{if(o instanceof T.Bone)o.matrixAutoUpdate=true;if(o instanceof T.Mesh)o.castShadow=o.receiveShadow=true;});mixer.update(0);},freeze(){mixer.timeScale=0;},attack(){const attack=action('attack');if(attack){switchTo(attack,true);attackTime=attack.getClip().duration;}},stop(){mixer.stopAllAction();mixer.uncacheRoot(source.root);}};
}
export function alien(id:string,elite=false):ActorModel{
 // Anatomy follows a compatible skeleton. Fit, health-bar height and the
 // pool key belong to this particular skin, including its outlying limbs.
 const kind=isBroodSpecies(id)?SPECIES_RIG[id]:id;
 const def=isBroodSpecies(id)?{asset:id,span:ENEMY_SPAN[id]}:species[kind]??species.crawler;
 const collisionRadius=(kind==='queen'?92:ENEMIES[id as keyof typeof ENEMIES]?.radius??14)/32;
 const r=rig(def.asset,def.span,false,kind==='brute'?28/32:collisionRadius);
 const hinges=broodHinges(r.root,id);
 r.root.name=`alien-${id}`;r.root.userData.graphicActorBase=ENEMY_BODY_COLORS[kind as keyof typeof ENEMY_BODY_COLORS];
 const recoilJaw=kind==='brute'?wardenRecoil(r.root):undefined;
 const family=id as keyof typeof ENEMY_FAMILY_SCALE;
 const familyScale=ENEMY_FAMILY_SCALE[family]??1;
 const actorScale=familyScale*(elite?ELITE_BODY_SCALE:1);
 const original=r.materials.some(m=>m.userData.k11Original);
 const authoredShape=r.materials.some(m=>m.userData.authoredActorFinish);
 const legacyFinish=original&&!authoredShape;
 // Small shells need more diffuse separation under the deck lights. Retain
 // the original swatch for studio and inspection borrows from the same pool.
 const swatches = authoredShape && kind!=='queen' ? r.materials.map(m=>m.color.clone()) : undefined;
 const contacts=kind==='brute'?heavyContacts(r.root):undefined;
 if(kind==='brute'&&!original){r.assetRoot.scale.y*=.78;r.body.position.y*=.78;r.height*=.78;}
 if(kind==='queen'){r.assetRoot.scale.y*=1.08;r.body.position.y*=1.08;r.height*=1.08;}
 if(kind==='stalker'&&!original){r.assetRoot.scale.z*=.62;r.assetRoot.scale.y*=.72;r.body.position.y*=.72;r.height*=.72;}
 // I11b: settled production-idle feet/skin radial fit, measured against the
 // native contact circle. Preserve vertical stature; native strike rules are unchanged.
 const sourceScale=r.assetRoot.scale.clone(),sourcePosition=r.assetRoot.position.clone(),sourceSpan=r.span;
 const footprintFits=original&&kind!=='queen'?originalCreatureFootprints(r.root,r.assetRoot,r.clips,id,kind==='brute'?28/32:collisionRadius,kind):{};
 if(original)r.root.userData.k11FootprintFits=footprintFits;
 const groundY=r.body.position.y;
 let visualJitter=1;// CREATURE18: presentation-only crowd scale (colliders, reach and span unchanged)
 let fittedStandHeight: number | undefined;
 const fitFootprint=(rank?:string)=>{
  if(!original||kind==='queen')return;
  const jitter=rank?1:visualJitter;
  const rankKey=rank?'boss':elite?'elite':'base';
  const regularBrute=kind==='brute'&&!rank;
  // Brute melee is authored at the nominal fitted plan scale. Keep that
  // scale throughout the gait and swing, so no scale pop breaks a plant.
  const planJitter=regularBrute?1:jitter;
  const rankAdjustment=rank?1:actorScale/originalCreatureRankScale(id,rankKey);
  const fit=(footprintFits[rankKey]??1)*(regularBrute?collisionRadius/(28/32):1)*rankAdjustment;
  const rankHeight=originalCreatureRankHeight(id,rankKey);
  const rankScale=regularBrute&&rankHeight>0?2.95/rankHeight:originalCreatureRankScale(id,rankKey);
  // CREATURE19: the Warden stands low and heavy (presentation only; collider, reach and span unchanged).
  // New skins carry the artist's proportions at the existing collider fit.
  const verticalScale=legacyFinish?
   (regularBrute?rankScale*(elite?ELITE_BODY_SCALE:1):rankScale*rankAdjustment)*(rank==='warden'?WARDEN_STATURE:1):fit;
  r.assetRoot.scale.x=sourceScale.x*fit*planJitter;r.assetRoot.scale.z=sourceScale.z*fit*planJitter;
  // K11 boss tier: uniform rank scale; keep the feet on the deck by moving the asset origin, not the pooled body.
  r.assetRoot.scale.y=sourceScale.y*verticalScale*jitter;r.assetRoot.position.y=sourcePosition.y+groundY*(verticalScale*jitter-1);
  const standing=authoredShape?originalCreatureStandingBounds(id,rankKey):undefined;
  if(standing){
   r.assetRoot.position.y-=standing.floor*verticalScale*jitter;
   fittedStandHeight=(standing.top-standing.floor)*verticalScale*jitter;
  }
  r.assetRoot.position.x=sourcePosition.x*fit*planJitter;r.assetRoot.position.z=sourcePosition.z*fit*planJitter;r.span=sourceSpan*fit;
  if(r.root.userData.affliction)r.root.userData.affliction.span=r.span;
 };
 fitFootprint();
 const persistentMark=kind==='crawler'||kind==='spitter'||kind==='stalker';
 const organStrength=r.materials.map(m=>m.emissiveIntensity),emission=originalCreatureEmission(r.materials);
 const color=new T.Color(FAMILY_IDENTITY[kind as keyof typeof FAMILY_IDENTITY]??FAMILY_IDENTITY.crawler).lerp(new T.Color(0xffffff),.08);const value=kind==='brute'?.62:kind==='carrier'?.75:kind==='spitter'?.70:kind==='stalker'?.40:kind==='queen'?.28:.68;if(!original)for(const m of r.materials)m.color.multiply(color).multiplyScalar(value);
 if(legacyFinish && kind==='brute') for(const material of r.materials) material.defines={...material.defines,BRUTE_PLANES:1};
 const form=legacyFinish && BROOD_FORM[kind];
 if(form)for(const material of r.materials)material.defines={...material.defines,BROOD_PLANES:1};
 const surface=actorSurface(r.materials,false,elite||kind==='queen',HIDE_FREQUENCY[kind]);
 let impulsePivot: T.Group | undefined;
 let accentLife=0, accentKind=0, accentBearing=0;
 let impulseGain=1,reducedImpact=false;
  let contactLife=0, contactKind=0, statusAge=0;
 if(form)surface.form(...form);
 surface.body(CREATURE_BODY_HUES[kind as keyof typeof CREATURE_BODY_HUES]??CREATURE_BODY_HUES.crawler);
 const deckTints=legacyFinish && CREATURE_DECK_TINTS[kind];
 let previousFog:T.Scene['fog']|undefined, previousMatron=false;
 const applyDeckTint=(matron:boolean)=>{
  if(!deckTints)return;
  const parent=r.root.parent, fog=parent instanceof T.Scene?parent.fog:null;
  if(fog===previousFog&&matron===previousMatron)return;
  previousFog=fog;previousMatron=matron;
  if(form && kind==='carrier')surface.form(...(matron ? BROOD_FORM.matron! : form));
  // Room fog carries the authored ambient palette. A greener fill shifts the skin towards its cool swatch.
  const sky=fog?.color;
  const cool=sky?T.MathUtils.clamp(5*(sky.g-sky.r)/Math.max(.001,sky.g),0,1):0;
  const {warm,cool:cold,coolFlesh}=deckTints;
  if(levels && coolFlesh!==undefined){
   surface.zones(levels[0],levels[1],T.MathUtils.lerp(levels[2],coolFlesh,cool),levels[3],levels[4]);
  }
  for(const m of r.materials){
   if(matron)m.color.setRGB(1,1,1);
   else m.color.setRGB(T.MathUtils.lerp(warm[0],cold[0],cool),T.MathUtils.lerp(warm[1],cold[1],cool),T.MathUtils.lerp(warm[2],cold[2],cool));
  }
 };
 const levels=CREATURE_ZONE_LEVELS[kind];
 if(original && levels)surface.zones(...levels);
 if(kind==='crawler'||kind==='spitter'||kind==='stalker'){
  const shadow=original && kind==='stalker' ? .82 : SMALL_FAMILY_SHADOW_PLANE;
  for(const material of r.materials)setGraphicShadowPlane(material,shadow);
 }
 surface.identity(kind==='queen'?ENEMY_BODY_COLORS.queen:elite?0xc1d8e5:FAMILY_IDENTITY[kind as keyof typeof FAMILY_IDENTITY]??FAMILY_IDENTITY.crawler,elite,kind==='queen'?.48:undefined);
 surface.lantern(FAMILY_LANTERNS[kind as keyof typeof FAMILY_LANTERNS]??FAMILY_LANTERNS.crawler);
 const identity=alienIdentity(r.root,kind,r.span,r.height,elite);
 /* CREATURE18: every creature knows its rest-pose height so the corpse wipe is crisp. */{const bounds=new T.Box3();r.assetRoot.traverse(o=>{if(o instanceof T.SkinnedMesh){o.geometry.computeBoundingBox();bounds.union(o.geometry.boundingBox!);}});surface.plateBounds(bounds.min.y,bounds.max.y-bounds.min.y,(bounds.min.z+bounds.max.z)/2,bounds.max.z-bounds.min.z,(bounds.min.x+bounds.max.x)/2,(bounds.max.x-bounds.min.x)*.18);}
 let castShadeTime=0, spitFollowThrough=0;
 let broodRelease=0, wardenTurnRemaining=0, wallStunStartMs=0, recoilBearing=0;
 let bossStun=0,stageLight=1,brood=0,bossCharge=0;
 let flash=0,flashPeak=0,flashAge=1,flashDuration=.095,lastDeathAge=0,previous:number|undefined,exposed=false,dead=false,status:AfflictionStatus=NO_AFFLICTION,windup=0,champion:string|undefined,alpha=1,flinch=0,windupDuration=500,threatKind:'spit'|'charge'|null=null,emergence=0,emissiveHex=-1;
 let lastStepHalf=-1;
 const footstepPos=new T.Vector3();
 // K7's procedural growth keeps its legacy reserve; K11 geometry already
 // contains the caste mass and uses explicit rank/pose clearance below.
 const frameHeight=kind==='brute'&&!original?r.height/.78:r.height;
 // I13: world attachments must clear the full authored boss tier across clips,
 // even if rank selection first occurs in a low spawn/anticipation pose.
 const attachmentHeight=()=>fittedStandHeight!==undefined?fittedStandHeight+.08:original&&kind!=='queen'
  ?Math.max(champion==='warden'?4.5:champion==='matron'?4.8:kind==='brute'?3.03:0,originalCreatureHeight(r.root)+.08,frameHeight*Math.max(kind==='stalker'?1.3:1.12,champion?1.4:elite?1.25:1))
  :frameHeight*Math.max(kind==='queen'?1.4:kind==='spitter'?1.55:kind==='carrier'?1.35:kind==='stalker'?1.5:1,champion?1.72:elite?1.28:1);

 const restBodyY=r.body.position.y,emergenceDuration=.22,emergenceDepth=Math.min(.28,r.height*.14);
 const clipNumber=(name:string,key:string)=>{
  for(let i=r.clips.length-1;i>=0;i--)if(r.clips[i].name===name){
   const value=(r.clips[i] as T.AnimationClip & {userData?:Record<string,number>}).userData?.[key];
   return value!==undefined&&Number.isFinite(value)&&value>0?value:undefined;
  }
 };
 const runStride=clipNumber('m10-run','m10StrideMetres');
 const wardenRunStride=clipNumber('m10-warden-run','m10StrideMetres');
 const ramStride=clipNumber('m10-ram-charge','m10StrideMetres')??5.15625;
 // Undo the motion bank's reference fit once. At playback, scale this
 // distance by the actual skin and root, including rank, jitter and fodder.
 const customStride=clipNumber('m10-run','m10StrideUnits');
 const walkUnits=customStride??(runStride??BROOD_STRIDE[kind])/GAIT_SCALE[kind];
 const wardenUnits=(wardenRunStride??BROOD_STRIDE.warden)/GAIT_SCALE.warden;
 const gallopUnits=clipNumber('m10-ram-charge','m10StrideUnits')??ramStride/GAIT_SCALE.warden;
 let ramHitWall=false;
 const wardenDeath=clipNumber('m10-warden-death-none','m10RagdollHandoff');
 let yawReady=false, yawError=0, turnClip='', turnAge=0, ramPhase=0, brakeAge=Infinity, footLift=0, footLiftVelocity=0;
 const broodClips=kind==='queen'?[]:broodStepBank(r.clips,r.assetRoot,kind==='brute');
 const broodPlayer=new AuthoredMotionPlayer(r.mixer,broodClips,undefined,r.assetRoot);
 const authored=new AuthoredEnemyMotion(broodPlayer,new BroodHitLayer(broodPlayer,broodClips),kind,name=>clipNumber(name,'m10RagdollHandoff'));
 const motion=new EnemyMotion(r.root,r.body,r.assetRoot,kind,fittedStandHeight??r.height);motion.authored=authored.player.available;
 let settleWarden: ((age:number)=>void) | undefined;
 let brokenRam=false;
 const frost=kind==='queen'?undefined:originalCreatureFrost(r.root,id)??new AnatomicalFrost(r.root,id);let deathCue:'none'|'frost'|'burn'|'acid'|'arc'='none',terminalDissolve=0,liveCrack=false;
 const stunIndicator=kind==='brute'?guardianStunIndicator(r.root):undefined;
 const effects=afflictionEffects(r.root,r.span,r.height),setColliderDebug=colliderDebug(r.root,ENEMY_FAMILY_SCALE[family]?enemyBodyRadius(family,elite)/32:collisionRadius);
 const halo=elite&&ENEMY_FAMILY_SCALE[family]?eliteDeckLight(r.root,enemyBodyRadius(family,true)/32+.135):undefined;
 // Offsets use the K11 mesh bind coordinates and follow the posed joint,
 // including the presentation-only bite extension and rank fit.
 const sockets = new Map<string,(out:T.Vector3)=>T.Vector3>();
 let skin:T.SkinnedMesh|undefined;
 r.assetRoot.traverse(o=>{if(!skin && o instanceof T.SkinnedMesh)skin=o;});
 const ground=skin&&broodGround(r.root,skin);
 const damage=skin&&authoredShape&&kind!=='queen'?new BroodDamage(r.root,skin,kind,surface):undefined;
 const attach = (key:string,name?:string,bindPoint?:T.Vector3) => {
  if(!skin)return;
  let marker:T.Object3D|undefined;
  if(authoredShape){
   if(elite)marker=r.assetRoot.getObjectByName(`socket_${key}_elite`);
   marker??=r.assetRoot.getObjectByName(`socket_${key}`);
  }
  if(marker){
   sockets.set(key,poseSocket(r.root,marker));
   return;
  }
  if(!name)return;
  const index=skin.skeleton.bones.findIndex(b=>b.name===name || b.name===T.PropertyBinding.sanitizeNodeName(name));
  if(index<0)return;
  const point=bindPoint?.applyMatrix4(skin.bindMatrix).applyMatrix4(skin.skeleton.boneInverses[index]);
  sockets.set(key,poseSocket(r.root,skin.skeleton.bones[index],point));
 };
 attach('torso');
 if(kind==='brute'){
  attach('torso_core');
  if(id==='brute'){
   attach('torso_warden');
   attach('torso_core_warden');
  }
 }
 const torso=sockets.get('torso'),core=sockets.get('torso_core');
 const wardenTorso=sockets.get('torso_warden'),wardenCore=sockets.get('torso_core_warden');
 const torsoSocket=core&&torso ? (out:T.Vector3)=>{
  const bare=damage?.backRemoved;
  if(champion==='warden'&&wardenTorso&&wardenCore)return (bare?wardenCore:wardenTorso)(out);
  return (bare?core:torso)(out);
 } : torso;
 if(kind==='crawler'){
  attach('attack','antenna_right0',new T.Vector3(1.08,-.51,.42));
  attach('prow','chest',new T.Vector3(.30,0,.55));
  attach('tail','tail',new T.Vector3(-.80,0,.60));
  const prow=sockets.get('prow'),tail=sockets.get('tail');
  if(prow && tail)motion.bindShellAxis(prow,tail);
 }
 const bite=kind==='crawler'?sockets.get('attack'):undefined;
 if(bite)motion.bindBiteContact(bite);
 if(kind==='stalker')attach('attack','claw.R',new T.Vector3(-1.30,-1.58,1.04));
 if(kind==='spitter')attach('attack','jaw',new T.Vector3(4.72,0,2.62));
 const muzzle=kind==='spitter'?sockets.get('attack'):undefined;
 const neck=muzzle?r.assetRoot.getObjectByName('neck'):undefined;
 if(muzzle && neck)motion.bindMuzzlePose(neck,muzzle);
 if(kind==='carrier'){attach('attack','claw.R');attach('brood','tip');}
 if(kind==='brute'){
  attach('attack','fingertip.0.r');
  if(r.assetRoot.getObjectByName('socket_attack_warden'))attach('attack_warden','jaw');
  attach('ram','jaw');
  // The regular and elite club's centre digit is rigid on the shoulder.
  // This is its distal point from heavy_support.planted_hand in mesh space.
  attach('club','shoulder.r',new T.Vector3(2.15+1.63,-3,(4.57-.38)/1.8));
 }
 const sampleFlash=(dt:number)=>{
  if(authored.flashedOut){flash=flashPeak=0;flashAge=1;return 0;}
  if(flashPeak<=0&&flash<=0)return 0;
  // Smooth 22ms ease-in + 130ms exponential decay (zero 12Hz white/dark strobing);
  // driven by motion.heldDt so active highlight rests cleanly through per-target hitstop.
  let out=0;
  if(flashAge<.022){
   const k=Math.max(0,flashAge/.022);
   out=flashPeak*k*k*(3-2*k);
  }else{
   out=flashPeak*Math.exp(-(flashAge-.022)/.130);
  }
  flashAge+=dt;
  if(flashAge>=flashDuration||out<.008){flash=flashPeak=0;out=0;}
  else flash=out;
  const scaled=reducedImpact?out*.32:out;
  return authored.elementalHold?Math.min(.22,scaled):scaled;
 };
 const weaponImpact=(angle:number,power:number,cool:boolean,tone?:'flesh'|'armor'|'crit',duration?:number)=>{
  surface.weaponImpact(angle,power,cool,tone,duration);
  if(power>0){
   const heavyFlash=tone==='crit'||tone==='armor'||(duration??0)>=.14||power>=.86;
   const targetPeak=heavyFlash?0.92:Math.max(.45,Math.min(.78,power));
   const nextDur=Math.max(.18,duration??(heavyFlash?.24:.18));
   if(flash>.2){
    // Per-actor re-trigger damper: gently sustain/bump instead of resetting dark->white.
    flashPeak=Math.min(1.0,Math.max(flashPeak,flash+0.18));
    flashAge=Math.min(flashAge,.022);
    flashDuration=Math.max(flashDuration,nextDur);
   }else{
    flashPeak=targetPeak;
    flashDuration=nextDur;
    flashAge=0;
   }
   flash=Math.max(flash,Math.min(1,flashPeak));
  }
 };
 const model:ActorModel={root:r.root,body:r.body,limbs:[],damage,
  setCrowdRim:surface.reveal,
  applyCombatFinish(){
   if(swatches)for(let i=0;i<swatches.length;i++)r.materials[i].color.copy(swatches[i]).multiplyScalar(1.44);
  },
  outlet:id==='weaver'||id==='choir'?sockets.get('brood'):undefined,
  torsoSocket,
  springs:motion.springs,connectBlow:motion.connect.bind(motion),weaponImpact,spotter:surface.spotter,strikeLight:surface.strike,strikeSocket(out){
   const key=champion==='matron'&&brood>0?'brood'
    :id==='ram'||champion==='warden'&&threatKind==='charge'?'ram'
    :kind==='brute'&&!champion?'club':'attack';
   const socket=champion==='warden' && key==='attack' ? sockets.get('attack_warden')??sockets.get(key) : sockets.get(key);
   return socket?.(out);
  },powerAccent(element,bearing){
   if (!impulsePivot) {
    impulsePivot = new T.Group();
    r.body.parent!.add(impulsePivot);
    impulsePivot.add(r.body);
   }
   accentBearing=bearing;
   accentKind=element==='cryo'?1:element==='pyro'?2:4;
   accentLife=.59;
  },elementContact(element){
   contactKind=element==='cryo'?1:element==='pyro'?2:element==='arc'?3:4;
   contactLife=.5;
  },deflect:id==='bastion'?()=>hinges?.deflect():undefined,
  setBloodFill:id==='leech'?amount=>hinges?.feed(amount):undefined,
  setQueuedBite(queued){surface.prime(queued?1:0);},shadeCastPeak(){castShadeTime=.18;surface.castShade(1);},setPlateOpen(open){if(kind==='brute'){brokenRam=open>=1;surface.expose(open);surface.shedShoulder(open>=1?1:0);}},setEmissionRegion:emission.set,
  setBossState(stunMs,broodMs,chargeMs,specialCooldownMs=0,marineBearing=0,wallHit=false){
   if(kind==='carrier')surface.prime(broodMs>0?Math.sin(Math.PI*Math.min(1,broodMs/1000)):0);
   if(brood>0&&broodMs===0&&specialCooldownMs>4000)broodRelease=.16;
   const wasStunned=bossStun>0;
   ramHitWall=id==='ram'&&wallHit;
   bossStun=Math.max(0,stunMs);
   if(bossCharge>0&&chargeMs<=0&&bossStun<=0)brakeAge=0;
   if(chargeMs>0&&bossCharge<=0){ramPhase=0;brakeAge=Infinity;}
   bossCharge=Math.max(0,chargeMs);
   brood=Math.max(0,broodMs);
   if(bossStun>0&&!wasStunned){
    if(champion==='warden')motion.springs.surge(0,-1.1,3.2);
    wallStunStartMs=ramHitWall?RAM_STUN_MS:bossStun;
    recoilBearing=marineBearing;
    brakeAge=Infinity;
   }else if(wasStunned&&bossStun===0&&champion==='warden')wardenTurnRemaining=.24;
   stunIndicator?.update(bossStun,attachmentHeight(),champion==='warden',reducedImpact,wallStunStartMs-bossStun);
   surface.wallRecoil(champion==='warden'&&bossStun>0);
   if(champion==='warden')emission.set('warden-ram',bossStun>0||wardenTurnRemaining>0||brokenRam||chargeMs>0
    ?2.5:windup>0?1.8*(1-Math.min(1,windup/windupDuration)):0);
   if(champion==='matron')emission.set('matron-vents',broodMs>0?1.5*(1-Math.min(1,broodMs/1000)):0);
  },
  get height(){return attachmentHeight();},get groundedDeath(){return champion==='warden'?'authored' as const:false;},setColliderDebug,setStageLight(strength){stageLight=strength;surface.stage(strength);identity.mesh.material.uniforms.identityStageLight.value=T.MathUtils.clamp(strength,0,1);},setDeathAge(age){
   if(champion==='warden'&&wardenDeath&&deathCue!=='frost'&&!settleWarden){
    authored.death(deathCue,Math.min(1,age/wardenDeath));
    if(age>=wardenDeath&&!settleWarden)settleWarden=groundedCollapse(r.root,r.body,false);
   }
   settleWarden?.(age);if(deathCue==='acid'){terminalDissolve=Math.min(1,.10+Math.max(0,age-.04)/1.15);surface.dissolve(terminalDissolve);identity.mesh.material.uniforms.identityDissolve.value=terminalDissolve;}const ddt=Math.max(0,Math.min(.05,age-lastDeathAge));lastDeathAge=age;if(flashPeak>0||flash>0)surface.hit(sampleFlash(ddt));else if(age>=.15)surface.hit(0);if(age>=.15)surface.clearImpact();else surface.advanceImpact(ddt,reducedImpact);r.root.userData.motionDeathProgress=terminalDissolve;},dissolve(progress){const amount=Math.max(progress,terminalDissolve);surface.dissolve(amount);identity.mesh.material.uniforms.identityDissolve.value=amount;},setFlashIntensity:surface.setFlashIntensity,recoveryStagger(){authored.stagger();motion.springs.surge(0,-.8,-1.1);},setMotionVisible(visible){motion.setVisible(visible);authored.setVisible(visible);},setMotionOptions(strength,reduced){reducedImpact=reduced;impulseGain=reduced?0:strength;surface.setReduced(reduced);motion.setOptions(strength,reduced);authored.setOptions(strength,reduced);},setWaitingState(waiting,feintProgress,ordinary,paceSide,planted){authored.setWaitingState(waiting,feintProgress,ordinary??!champion,paceSide,planted);},setMotionSeed(seed){hinges?.seed(seed);authored.seedWaiting(seed);motion.setSeed(seed);r.setPhase(seed);const h=Math.imul((seed|0)^0x9e3779b9,0x85ebca6b)>>>0;visualJitter=.94+.12*((h%1000)/999);fitFootprint(champion);},setAttackState(phase,progress,angle,shape,power){hinges?.attack(phase,progress,power);const meleeLoad=phase==='windup'?progress:phase==='strike'?1:phase==='recovery'?1-progress:0;const spitLoad=kind==='spitter' && threatKind==='spit'?.4+.6*(1-windup/windupDuration):spitFollowThrough/.10;surface.load(Math.max(meleeLoad,spitLoad));if(kind==='stalker')surface.reveal(phase==='windup'?.55+progress*.65:phase==='strike'?1.2:phase==='recovery'?.45:0);motion.setAttackState(phase,progress,angle,shape);authored.state(phase,progress,elite,shape?.range);},elementalHold:()=>authored.elementalHold,corpseEffectReady:seconds=>!authored.elementalHold||seconds>=.43,terminalCue:authored.terminalCue.bind(authored),reactToElement(element,direction){authored.reactToElement(element);
   if(!authored.elementalHold)return;
   flash=Math.min(flash,.22);
   if(element==='kinetic')motion.beam(direction);
   if(dead){deathCue=authored.terminalCue(deathCue);surface.death(deathCue);surface.hit(0);surface.stage(stageLight*.36);surface.camouflage(.30);if(deathCue==='frost')frost?.use();r.root.userData.motionDeathCue=deathCue;}
  },poseDeath(cue,progress){if(authored.elementalHold){surface.hit(0);surface.stage(stageLight*.36);surface.camouflage(.30);}if(!clipNumber('m10-death-'+cue,'m10RagdollHandoff'))motion.carryIntoFall(progress);motion.springs.release();const handoff=authored.death(cue,progress);motion.springs.update(1/60);return handoff;},attack(power,shot){
   if(dead||status.frozen)return;
   hinges?.fire();
   // A singer channels through the pipes, a weaver through the spindles.
   // Preserve the planted feet and never replay a bite during a cast.
   if(power&&(id==='weaver'||id==='choir'||id==='bell'))return;
   motion.attack();
   // An interrupted volley also clears pendingAttack. Only a genuine
   // release can kick back the barrel or snap the quills forward.
   if(shot&&kind==='spitter'){
    spitFollowThrough=.10;
    authored.spitRelease();
   }else authored.attack();
   if(!motion.authored)r.attack();
  },freeze(){if(dead)return;lastStepHalf=-1;const keepFlash=flashAge<.04&&(flashPeak>0||flash>0);if(!keepFlash)surface.clearImpact();surface.strike(undefined,0);stunIndicator?.reset();emission.reset();identity.mesh.material.uniforms.identityStatus.value=status.frozen?1:status.burning?2:status.poisoned?3:0;deathCue=statusDeathCue(status);deathCue=authored.terminalCue(deathCue);surface.death(deathCue);if(deathCue==='frost')frost?.use();r.root.userData.motionDeathCue=deathCue;dead=true;if(halo)halo.mesh.visible=false;spitFollowThrough=0;surface.load(0);motion.freeze(true);emergence=emergenceDuration;r.root.updateWorldMatrix(true,true);if(champion==='warden'&&(!wardenDeath||deathCue==='frost')){
    settleWarden=groundedCollapse(r.root,r.body);
    settleWarden(0);
   }else{
    const buried=r.root.position.y-lowestSkin(r.assetRoot);
    r.root.userData.deathLift=buried>0&&buried<1.5?buried:0;r.body.position.y+=r.root.userData.deathLift;
   }status=NO_AFFLICTION;effects?.reset(deathCue==='frost');for(const [i,m] of r.materials.entries())m.emissiveIntensity=original?organStrength[i]*.30:0;surface.hit(keepFlash?(reducedImpact?flashPeak*.32:flashPeak):0);surface.reveal(0);identity.update(0,0,champion,false,1,true);r.freeze();},stop:r.stop,prepare(){stunIndicator?.prepare(r.height);r.action('run');r.action('attack');r.action('pain1');r.action('pain2');r.action('pain');},reset(){ground?.release();hinges?.reset();damage?.reset();model.onFootstep=undefined;lastStepHalf=-1;yawReady=false;yawError=turnAge=ramPhase=footLift=footLiftVelocity=0;turnClip='';brakeAge=Infinity;ramHitWall=false;settleWarden=undefined;brokenRam=false;recoilJaw?.release();contacts?.release();contacts?.reset();spitFollowThrough=0;accentLife=0;if(impulsePivot){impulsePivot.rotation.set(0,0,0);impulsePivot.position.y=0;}contactLife=0;contactKind=0;statusAge=0;r.root.userData.arrivalWoundGlow=0;r.root.userData.motionHitDirection=undefined;broodRelease=0;castShadeTime=0;wardenTurnRemaining=wallStunStartMs=0;bossStun=0;brood=0;bossCharge=0;stageLight=1;emission.reset();authored.reset();liveCrack=false;frost?.reset();deathCue='none';terminalDissolve=0;r.root.userData.motionDeathProgress=0;motion.reset();r.reset();stunIndicator?.reset();r.root.userData.visualStatus=undefined;r.root.userData.motionDeathCue='none';surface.reset();halo?.reset();surface.identity(kind==='queen'?ENEMY_BODY_COLORS.queen:elite?0xc1d8e5:FAMILY_IDENTITY[kind as keyof typeof FAMILY_IDENTITY]??FAMILY_IDENTITY.crawler,elite,kind==='queen'?.48:undefined);identity.reset();identity.mesh.castShadow=identity.mesh.receiveShadow=false;windup=0;windupDuration=500;threatKind=null;champion=undefined;motion.springs.setClass(kind);surface.warden(false);surface.matron(false);fitFootprint();alpha=1;flinch=0;emergence=0;r.body.position.set(0,restBodyY,0);flash=flashPeak=0;flashAge=1;flashDuration=.095;lastDeathAge=0;previous=undefined;exposed=dead=false;status=NO_AFFLICTION;effects?.reset();setColliderDebug(false);for(const [i,m] of r.materials.entries()){if(swatches)m.color.copy(swatches[i]);m.emissiveIntensity=original?organStrength[i]:0;if(legacyFinish)m.emissive.setHex(0xffffff);}},
 hit(strength=1,direction=0,heavy=false,weapon,blow){
  if(!strength){surface.clearImpact();flash=flashPeak=0;flashAge=1;}
  else{
   const nextFlash=Math.max(0,Math.min(1,strength));
   const targetPeak=heavy?0.92:Math.max(.45,Math.min(.78,nextFlash));
   const nextDur=heavy?.24:.18;
   if(flash>.2){
    flashPeak=Math.min(1.0,Math.max(flashPeak,flash+0.18));
    flashAge=Math.min(flashAge,.022);
    flashDuration=Math.max(flashDuration,nextDur);
   }else{
    flashPeak=targetPeak;
    flashDuration=nextDur;
    flashAge=0;
   }
   flash=Math.max(flash,Math.min(1,flashPeak));
  }
  flinch=flash;
  // Ice holds the pose. Momentum banked there would burst out on thaw.
  if(!dead&&!status.frozen)motion.hit(strength,direction,heavy,weapon,blow);
  authored.hit(strength,direction,heavy,weapon);
  if(!motion.authored&&strength>0&&!dead&&!status.frozen&&windup===0)r.react(heavy);
 },setThreat(ms,attack,rank,camouflage=1,durationMs){
  applyDeckTint(rank==='matron');
  if(kind!=='spitter'&&threatKind&&!attack&&windup>0&&!status.frozen)motion.attack();
  const remaining=attack?Math.max(0,ms):0;
  if(attack&&(attack!==threatKind||remaining>windup)){
   windupDuration=Math.max(1,durationMs??remaining);
   if(!motion.authored)r.brace();
  }
  threatKind=attack;windup=remaining;
  if(champion!==rank)motion.springs.setClass(rank??id,elite);if(champion!==rank)surface.identity(rank||elite?0xc1d8e5:FAMILY_IDENTITY[kind as keyof typeof FAMILY_IDENTITY]??FAMILY_IDENTITY.crawler,!!rank||elite,kind==='queen'?.48:undefined);champion=rank;authored.warden=rank==='warden';surface.warden(rank==='warden');surface.matron(rank==='matron');if(halo)halo.mesh.visible=!rank&&!dead;fitFootprint(rank);alpha=camouflage;surface.camouflage(kind==='stalker'?alpha:1);},setExposed(v){exposed=v;if(kind!=="queen")surface.expose(v?1:0);},setAffliction(v){
  if(dead)return;
  if((v.burning&&!status.burning)||(v.chilled&&!status.chilled)||(v.frozen&&!status.frozen)||(v.shocked&&!status.shocked))statusAge=0;
  status=v;surface.cold(!!v.frozen,v.chilled);identity.mesh.material.uniforms.identityStatus.value=v.frozen||v.chilled?1:v.burning?2:v.poisoned?3:0;
  effects?.set(v);r.mixer.timeScale=v.frozen?0:1;if(v.frozen)emergence=emergenceDuration;
 },
 animate(time,moving,aim,_recoil=0,_reload=0,velocity){const dt=previous===undefined?0:Math.max(0,Math.min(.05,time-previous));previous=time;
  if(!dead&&!status.frozen){ground?.release();damage?.releasePose();}
  recoilJaw?.release();
  contacts?.release();
  contactLife=Math.max(0,contactLife-dt);
  const statusKind=status.burning?2:status.frozen||status.chilled?1:status.shocked?3:0;
  statusAge+=dt;
  const statusTint=(status.frozen?1:status.chilled?.32:statusKind?.82:0)*(.12+.88*Math.max(0,1-statusAge/.5));
  accentLife=Math.max(0,accentLife-dt);
  authored.advanceContact(dt);
  const reaction = !dead && !status.frozen && accentLife<=0 ? authored.contactElement : undefined;
  const phase = reaction ? authored.contactPhase : 0;
  const response = reaction ? T.MathUtils.smoothstep(phase,0,.1)*(1-T.MathUtils.smoothstep(phase,.38,1))*(reducedImpact?.48:1) : 0;
  if (reaction) {
   const element = reaction==='ice'?1:reaction==='fire'?2:reaction==='arc'?3:4;
   surface.contact(element,response,0,reducedImpact?.38:phase);
  } else {
   surface.contact(accentLife>0?accentKind:contactLife>0?contactKind:statusKind,dead?0:contactLife>0?Math.min(1,contactLife/.22):statusTint,dead?0:Math.min(1,accentLife/.14),accentLife>0?accentBearing:0);
  }
  spitFollowThrough=Math.max(0,spitFollowThrough-dt);castShadeTime=Math.max(0,castShadeTime-dt);surface.castShade(Math.min(1,castShadeTime/.035));if(!status.frozen&&!dead&&bossStun===0){
   const travel=velocity?Math.hypot(velocity.x,velocity.y):0;
   const moveBearing=velocity?Math.atan2(velocity.y,velocity.x):aim;
   const sideSlip=kind==='spitter'&&moving>.3&&travel>2&&!motion.inMeleePose&&!windup&&Math.cos(aim-moveBearing)<.5;
   const yaw=Math.PI/2-(sideSlip?moveBearing:aim);
   const delta=yaw-r.root.rotation.y;
   yawError=Math.atan2(Math.sin(delta),Math.cos(delta));
   const rate=champion==='warden'?3.5:kind==='crawler'?14:kind==='stalker'?12:kind==='spitter'?9:kind==='carrier'?6:5;
   if(!yawReady||!motion.authored||id==='bastion'){r.root.rotation.y=yaw;yawReady=true;}
   else r.root.rotation.y+=T.MathUtils.clamp(yawError,-rate*dt,rate*dt);
   wardenTurnRemaining=Math.max(0,wardenTurnRemaining-dt);
  }
  const statusFinish=(!motion.authored&&flash>=.25)||deathCue!=='none';
  if(original && kind==='brute')surface.formShadow(statusFinish?-2:0);
  if(form){
   // The broad side of a shell fills more of its projection as it turns.
   // Compensate the terminator without rotating the view-space key.
   const yaw=r.root.rotation.y;
   let shadow=form[0];
   if(kind==='crawler')shadow+=.46*Math.cos(yaw)+.12*Math.sin(yaw);
   if(kind==='stalker')shadow+=-.24*Math.cos(yaw)+.42*Math.sin(yaw);
   if(kind==='carrier')shadow=champion==='matron'?BROOD_FORM.matron![0]:shadow+.06*Math.sin(yaw);
   surface.formShadow(statusFinish?-2:T.MathUtils.clamp(shadow,-.45,.55));
  }
  // Keep the graphic hit pose while retaining the creature's painted values.
  // Camouflage remains under the stalker's control throughout the reaction.
  surface.stage(stageLight*(bossStun>0?.68:1-.54*response));
  if(!dead && liveCrack!==authored.exposedIce){
   liveCrack=authored.exposedIce;
   if(liveCrack)frost?.use();else frost?.reset();
  }
  if(!dead&&!status.frozen){
   const visualTime=motion.begin(time,false);
   const travel=velocity?Math.hypot(velocity.x,velocity.y):undefined;
   if(travel!==undefined) moving=travel>2?1:.12;
   const speed=motion.rate*(travel===undefined?1:T.MathUtils.clamp(travel/(ENEMIES[id as keyof typeof ENEMIES]?.speed??150),0,2));
   const stride=authoredShape&&kind!=='queen'
    ?(champion==='warden'?wardenUnits:walkUnits)*r.assetRoot.scale.x*r.root.scale.x
    :(runStride??BROOD_STRIDE[kind])*(elite?ELITE_BODY_SCALE:1)*visualJitter;
   const runSpeed=travel!==undefined&&stride>0?travel/32*authored.player.duration(champion==='warden'&&authored.player.has('m10-warden-run')?'m10-warden-run':'m10-run')/stride:speed;
   const anticipation=windup>0?1-Math.min(1,windup/windupDuration):0;
   let special='', specialPhase=0;
   // The charge, emergency brake and wall rebound carry a different
   // load path from the ram's short horn thrust at melee range.
   const ramming=champion==='warden'||id==='ram';
   if(bossStun>0){
    const impact=champion==='warden'||ramHitWall;
    special=impact?'m10-wall-stun':'m10-stagger';
    specialPhase=ramHitWall?Math.max(0,1-bossStun/RAM_STUN_MS)
     :Math.min(1,(wallStunStartMs-bossStun)/(impact?100:350));
   }else if(hinges?.cast!==undefined){
    special='m10-channel';specialPhase=hinges.cast;
   }else if(ramming&&bossCharge>0){
    special='m10-ram-charge';
    const cycle=authoredShape?gallopUnits*r.assetRoot.scale.x*r.root.scale.x:ramStride;
    ramPhase=(ramPhase+dt*(travel??chargeSpeed(id))/(32*cycle))%1;
    specialPhase=ramPhase;
   }else if(ramming&&threatKind==='charge'&&windup>0){
    special='m10-ram-load';specialPhase=anticipation;
   }else if(ramming&&brakeAge<.35&&authored.player.has('m10-ram-brake')){
    special='m10-ram-brake';specialPhase=brakeAge/.35;
   }else if(champion==='matron'&&(brood>0||broodRelease>0)){
    special='m10-brood';specialPhase=brood>0?.70*(1-brood/1000):1;
   }else if(moving<=.3&&!windup&&!motion.inMeleePose){
    if(!turnClip&&Math.abs(yawError)>.87){
     const name=yawError>0?'m10-turn-left':'m10-turn-right';
     if(authored.player.has(name)){turnClip=name;turnAge=0;}
    }
    if(turnClip){special=turnClip;turnAge+=dt;specialPhase=turnAge/.3;if(turnAge>=.3)turnClip='';}
   }else turnClip='';
   brakeAge+=dt;
   broodRelease=Math.max(0,broodRelease-dt);
   if(!authored.update(visualTime,moving,Math.PI/2-r.root.rotation.y,windup>0,anticipation,false,status.burning,!!status.shocked,speed,runSpeed,threatKind==='spit'&&windup>0,special,specialPhase))r.step(visualTime,windup>0?0:moving,false,speed);
   motion.apply(time,aim,moving,anticipation,windup>0,false,status.burning,!!status.shocked);
   const slideSpeed=id==='viper'&&travel!==undefined?travel/(32*r.assetRoot.scale.x*r.root.scale.x):undefined;
   hinges?.advance(motion.heldDt,moving,bossCharge>0?1:anticipation,reducedImpact,yawError,slideSpeed,authored.stridePhase);
   if(id==='leech')emission.set('leech-crop',hinges?.cropLight??0);
   damage?.pose(r.body,motion.heldDt,authored.stridePhase,impulseGain);
   if(kind==='crawler')surface.load(motion.biteEdgeLight);
   const correcting=!(champion==='warden'?wardenRunStride:runStride??customStride)&&authoredShape&&((kind==='stalker'&&motion.inMeleePose)||(kind==='spitter'&&(threatKind==='spit'||spitFollowThrough>0))||(champion==='warden'&&(motion.inMeleePose||!!special)));
   const lift=correcting?Math.max(0,champion==='warden'?wardenDeckOffset(r.root):posedFootLift(r.root)):0;
   // Exact critically damped step (50 ms time constant). Carry the current
   // lift across pose boundaries instead of fitting a different foot instantly.
   const groundError=footLift-lift, groundImpulse=footLiftVelocity+20*groundError;
   const groundDecay=Math.exp(-20*dt);
   footLift=Math.max(0,lift+(groundError+groundImpulse*dt)*groundDecay);
   footLiftVelocity=(footLiftVelocity-20*groundImpulse*dt)*groundDecay;
   r.body.position.y+=footLift;
   if(kind==='spitter'&&(threatKind==='spit'||spitFollowThrough>0))motion.aimMuzzle(aim);
  }else if(!dead)motion.begin(time,true);
  // Advance flash & surface weapon-impact clocks by motion.heldDt so both remain
  // pinned across the entire per-target hitstop and decay cleanly on release.
  const flashDt=!dead&&!status.frozen?motion.heldDt:dt;
  surface.advanceImpact(flashDt,reducedImpact);
  const liveFlash=sampleFlash(flashDt);
  surface.hit(Math.max(liveFlash,r.root.userData.arrivalWoundGlow??0));
  if (impulsePivot && (accentLife > 0 || impulsePivot.rotation.x || impulsePivot.rotation.z || impulsePivot.position.y)) {
   const beat=(.59-accentLife)/.59;
   const impulse=accentLife>0 && !windup && !dead ? impulseGain*Math.min(1,beat/.12)*(1-beat)**1.2 : 0;
   impulsePivot.position.y=accentKind===4?.18*impulse:0;
   const localBearing=accentBearing+r.root.rotation.y;
   impulsePivot.rotation.set(Math.sin(localBearing)*impulse*.45,0,-Math.cos(localBearing)*impulse*.45);
  }
  if(champion==='warden'&&!dead&&!status.frozen&&!authored.player.has('m10-wall-stun'))recoilJaw?.apply(bossStun>0?1:Math.max(brokenRam ? .36 : 0,wardenTurnRemaining/.24),recoilBearing);
  // A full-speed bound has a flight phase. Let the moving hoof peel
  // off the deck without the walking heel adjustment holding it down.
  if(!dead&&!status.frozen)ground?.apply(champion==='warden'?'ranked':id==='ram'&&bossCharge>0?'flight':'walk');
  if(contacts){
   const walk=bossStun<=0&&bossCharge<=0&&!dead&&!status.frozen&&moving>.3&&authored.player.isCurrent('m10-run')?r.action('m10-run'):undefined;
   const turning=contacts.turn(r.root.rotation.y);
   const atRest=!champion&&!dead&&!status.frozen&&authored.player.isCurrent('m10-idle');
   const phase=walk?walk.time/walk.getClip().duration:atRest?turning:-1;
   if(!motion.authored)contacts.apply(phase,champion==='warden');
   const grip=(u:number)=>walk?T.MathUtils.smoothstep(u%1,0,.28)*(1-T.MathUtils.smoothstep(u%1,.42,.72)):0;
   const peel=(u:number)=>walk?T.MathUtils.smoothstep(u%1,.58,.67)*(1-T.MathUtils.smoothstep(u%1,.73,.88)):0;
   surface.grip(grip(phase),grip(phase+.5),peel(phase),peel(phase+.5),contacts.bossOffsets);
  }
  if(kind==='brute'||champion==='warden'||champion==='matron'){
   const walkAction=bossStun<=0&&!dead&&!status.frozen&&moving>.3
    ?(bossCharge>0&&authored.player.has('m10-ram-charge')?r.action('m10-ram-charge')
     :champion==='warden'&&authored.player.isCurrent('m10-warden-run')?r.action('m10-warden-run')
     :authored.player.isCurrent('m10-run')?r.action('m10-run'):undefined)
    :undefined;
   if(walkAction&&walkAction.getClip().duration>0){
    const bounding=bossCharge>0&&id==='ram';
    const rawPhase=bossCharge>0&&(champion==='warden'||bounding)
     ?ramPhase
     :((walkAction.time/walkAction.getClip().duration)%1+1)%1;
    const stepHalf=rawPhase<.5?0:1;
    if(lastStepHalf!==-1&&stepHalf!==lastStepHalf&&model.onFootstep){
     const foot:'L'|'R'=stepHalf===0?'L':'R';
     const side=foot==='L'?-1:1;
     // The first half of the ram's bound lands on the hocks and the
     // second on the forehooves. Keep the two dust kicks under the pads.
     const fit=r.assetRoot.scale.x*r.root.scale.x;
     const footOffset=(bounding?(stepHalf?2.91:2.17)*fit:champion==='warden'?.85:champion==='matron'?.75:.55)*side;
     const along=bounding?(stepHalf?1.69:-2.85)*fit:0;
     const sin=Math.sin(r.root.rotation.y),cos=Math.cos(r.root.rotation.y);
     footstepPos.set(
      r.root.position.x+cos*footOffset+sin*along,
      r.root.position.y,
      r.root.position.z-sin*footOffset+cos*along,
     );
     model.onFootstep(footstepPos,foot,champion??id,model.bodyClass?.kg);
    }
    lastStepHalf=stepHalf;
   }else lastStepHalf=-1;
  }
  halo?.update(time,reducedImpact);
  identity.update(time,windup>0?1-Math.min(1,windup/windupDuration):0,champion,exposed,kind==='stalker'?alpha:1,dead);
  if(kind==='queen'){
   const opening=identity.mesh.material.uniforms.identityOpening.value;
   surface.expose(opening);
   if(authoredShape)emission.set('warden-ram',dead?0:opening*2.4);
  }
  if(original&&r.root.userData.affliction)r.root.userData.affliction.height=attachmentHeight();effects?.animate(time);const hex=status.frozen?0x79ddff:0xffdfb0,intensity=flash*.1+(status.frozen?.018:0);
  const boost=1+flash*.65+(elite?.28:0)+(champion==='matron'?1.45:champion?.45:0)+(windup>0?(1-Math.min(1,windup/windupDuration))*1.8:0);
  // The small directional marks hold their exposure as the pose changes.
  // Compensate for the actor surface's higher emission gain on elite bodies.
  const liveGain=persistentMark?(elite?1.8/2.3:1):boost;
  for(const [i,m] of r.materials.entries()){
   if(original){
    if(legacyFinish)m.emissive.setHex(0xffffff);
    m.emissiveIntensity=organStrength[i]*(dead?.10:bossStun>0&&champion!=='warden'?.15:liveGain)+intensity;
   }else{
    if(hex!==emissiveHex)m.emissive.setHex(hex);
    m.emissiveIntensity=intensity;
   }
  }
  emissiveHex=hex;
 }};
 return model;
}
/** LIGHT13: the carried weapon reads mid-grey against a dark deck, never a black hole in the marine. */
const liftedWeaponMaterials=new WeakSet<T.Material>(),weaponGrey=new T.Color(0x5d666f);
function liftWeaponValue(root:T.Object3D){root.traverse(object=>{if(!(object instanceof T.Mesh))return;for(const m of Array.isArray(object.material)?object.material:[object.material]){if(!(m instanceof T.MeshStandardMaterial)||liftedWeaponMaterials.has(m))continue;liftedWeaponMaterials.add(m);if(m.color.getHSL({h:0,s:0,l:0}).l<.3)m.color.lerp(weaponGrey,.55);}});}
// K10's source sole is mesh Z=0 (glTF Y-up, with the skin authored
// sideways). Transform that plane by each foot's inverse bind, not its pose.
const flattenedMarineBoots=new WeakSet<T.BufferGeometry>();
function flattenMarineBoots(root:T.Object3D){
 root.traverse(mesh=>{
  if(!(mesh instanceof T.SkinnedMesh)||!/^k10-body(?:__lod_low)?$/.test(mesh.name))return;
  for(const geometry of [mesh.geometry,actorLODGeometry(mesh.geometry)]){
   if(!geometry||flattenedMarineBoots.has(geometry))continue;
   const position=geometry.getAttribute('position'),joints=geometry.getAttribute('skinIndex'),weights=geometry.getAttribute('skinWeight');
   const point=new T.Vector3(),plane=new T.Plane(),normalMatrix=new T.Matrix3();
   let changed=false;
   for(const name of ['foot.L','foot.R']){
    const joint=mesh.skeleton.bones.findIndex(b=>b.userData.name===name||b.name===name.replace('.',''));
    if(joint<0)continue;
    const toFoot=mesh.skeleton.boneInverses[joint].clone().multiply(mesh.bindMatrix),fromFoot=toFoot.clone().invert();
    plane.setComponents(0,0,1,0).applyMatrix4(toFoot,normalMatrix.getNormalMatrix(toFoot));
    for(let i=0;i<position.count;i++){
     if(position.getZ(i)>=-.001)continue;
     let weight=0;
     for(let k=0;k<4;k++)if(joints.getComponent(i,k)===joint)weight+=weights.getComponent(i,k);
     if(weight<=.5)continue;
     point.fromBufferAttribute(position,i).applyMatrix4(toFoot);
     plane.projectPoint(point,point).applyMatrix4(fromFoot);
     position.setXYZ(i,point.x,point.y,point.z);changed=true;
    }
   }
   if(changed){
    position.needsUpdate=true;
    geometry.computeBoundingBox();geometry.computeBoundingSphere();
   }
   flattenedMarineBoots.add(geometry);
  }
 });
}
export function marine():ActorModel & {resetMotion():void}{
 // The marine's weighted torso already fits its .5m collider. Retain a rigid,
 // uniform source transform so authored hand sockets never inherit shear.
 const r=rig('marine',2.05,true),weapon=new T.Group();r.root.name='marine';r.root.userData.colliderRadius=.5;r.root.add(weapon);
 // The authored clips deliberately leave origin untracked. Retain the ready
 // origin captured by rig(), then retire legacy stand/weapon bindings before
 // authored actions capture their original state (same path as pooled reset).
 const soleY=r.body.position.y-.370*r.assetRoot.scale.y;
 flattenMarineBoots(r.assetRoot);
 r.body.position.y=soleY;
 r.reset();r.mixer.stopAllAction();
 const surface=actorSurface(r.materials,true),identity=marineIdentity(r.root),authoredPlayer=new AuthoredMotionPlayer(r.mixer,r.clips,r.assetRoot);
 surface.rig(rigAccent(null));
 const attachments=new Map<WeaponId,(form?:Form)=>void>();
 const guns=new Map<WeaponId,GunModel>();let current:GunModel;const socket=r.assetRoot.getObjectByName('tag_weapon')!;let pose=authoredPlayer.available?undefined:r.action('shotgun_delta');
 const equip=(id:WeaponId)=>{if(current?.id===id)return;let gun=guns.get(id);if(!gun){gun=weaponModel(id);guns.set(id,gun);weapon.add(gun.root);liftWeaponValue(gun.root);weaponTopEdge(gun.root);attachments.set(id,evolvedWeapons(gun));}for(const g of guns.values()){g.root.visible=g===gun;g.slide.position.z=0;}current=gun;pose?.stop();pose=authoredPlayer.available?undefined:r.action(`${({pistol:'blaster',plasma:'prifle',rocket:'lcannon'} as Partial<Record<WeaponId,string>>)[id]??id}_delta`);if(pose){pose.play();pose.paused=true;}};equip('shotgun');let requested:WeaponId='shotgun',requestedForm:Form|undefined;
 const inverse=new T.Matrix4(),socketMatrix=new T.Matrix4(),scale=new T.Vector3();
 const desiredForward=new T.Vector3(),barrelRight=new T.Vector3(),barrelUp=new T.Vector3(),barrelBasis=new T.Matrix4();
 const socketWorld=new T.Quaternion(),desiredSocket=new T.Quaternion(),handWorld=new T.Quaternion(),parentWorld=new T.Quaternion();
 const firingHand=r.assetRoot.getObjectByName('handR');let aimConstrained=true;
 const aimWeapon=()=>{
  // Correct the wrist in world space before attaching the receiver. Rotating
  // only the detached gun group leaves cast hands visibly beside the grip.
  if(aimConstrained&&(!motion.authored||authored.aimWeight>.001)&&firingHand?.parent){
   socket.getWorldQuaternion(socketWorld).invert();
   const barrelPitch=aimPitch+(motion.authored?authored.barrelKick:motion.recoilKick*.10);
   r.root.getWorldQuaternion(parentWorld);desiredForward.set(0,Math.sin(barrelPitch),Math.cos(barrelPitch)).applyQuaternion(parentWorld);
   barrelRight.set(0,1,0).cross(desiredForward).normalize().applyAxisAngle(desiredForward,authored.aimCant);
   barrelUp.crossVectors(desiredForward,barrelRight);
   desiredSocket.setFromRotationMatrix(barrelBasis.makeBasis(barrelRight,barrelUp,desiredForward));
   firingHand.getWorldQuaternion(handWorld).premultiply(socketWorld).premultiply(desiredSocket);
   firingHand.parent.getWorldQuaternion(parentWorld).invert();
   firingHand.quaternion.slerp(parentWorld.multiply(handWorld),motion.authored?authored.aimWeight:1);
  }
 };
 const syncWeaponPose=()=>{
  socket.updateWorldMatrix(true,false);inverse.copy(r.root.matrixWorld).invert();
  socketMatrix.multiplyMatrices(inverse,socket.matrixWorld);socketMatrix.decompose(weapon.position,weapon.quaternion,scale);weapon.scale.setScalar(1);
 };
 const motion=new MarineMotion(r.root,r.assetRoot),actionMotion=new MarineActionMotion(motion),authored=new AuthoredMarineMotion(authoredPlayer,motion);motion.authored=authoredPlayer.available;let aimPitch=0;
 const resetMotion=()=>{
  aimConstrained=true;
  actionMotion.reset();
  motion.reset();
  authored.reset();
 };
 return{root:r.root,body:r.body,limbs:[],height:r.height,weapon,equip(id,form){requested=id;requestedForm=form;if(!motion.authored)equip(id);},scenePose:motion.scenePose.bind(motion),syncWeaponPose,setCrowdRim:surface.reveal,prepareRigVariants:identity.prepareRigVariants,posePortrait(){equip(requested);current.slide.position.z=0;authoredPlayer.clearUpper();authoredPlayer.snapNext();authoredPlayer.sample('m10-portrait-'+current.id,0,0);aimWeapon();syncWeaponPose();},setColliderDebug:colliderDebug(r.root,.5),setAimPitch(radians){aimPitch=T.MathUtils.clamp(radians,-.6,.6);},setRig(rig,suit,charge){
    motion.rig=rig;
    identity.setRig(rig);
    surface.rig(rig==='pyro'?0xffa036:rigAccent(rig),suit,charge);
  },setFlashIntensity:surface.setFlashIntensity,stop:r.stop,muzzleWorld(target){return current.muzzle.getWorldPosition(target);},ejectionWorld(target){return current.ejection?current.ejection.getWorldPosition(target):null;},
  setMotionOptions(strength,reduced){motion.setOptions(strength,reduced);authored.setOptions(strength,reduced);},setAction:motion.setAction.bind(motion),poseDeath(cue,progress){const handoff=authored.death(cue,progress);if(handoff&&!aimConstrained)syncWeaponPose();return handoff;},springs:motion.springs,hit(strength=1,direction=0,heavy,_weapon,blow){motion.hit(strength,direction,heavy,blow);authored.hit(strength,direction);},setDead(dead){aimConstrained=!dead;motion.setDead(dead);},motionEvent:actionMotion.event.bind(actionMotion),resetMotion,
 reset(){resetMotion();for(const g of guns.values())g.slide.position.z=0;r.reset();r.body.position.set(0,soleY,0);if(motion.authored)r.mixer.stopAllAction();equip(requested);pose?.play();if(pose)pose.paused=true;r.mixer.update(0);},
 animate(time,moving,aim,recoil=0,reload=0,velocity,slots){r.root.rotation.y=Math.PI/2-aim;
  if(actionMotion.update(time,slots)==='cancelled')authored.cancelCast();
  motion.begin(time,moving,aim,velocity?.x??Math.cos(aim)*moving*220,velocity?.y??Math.sin(aim)*moving*220);
  if(authored.update(motion.visualTime,aim,recoil,reload,velocity?.x??Math.cos(aim)*moving*220,velocity?.y??Math.sin(aim)*moving*220,requested))equip((authored.displayWeapon||requested) as WeaponId);
  else r.step(motion.visualTime,motion.moving,motion.backwards,motion.speed);
  r.assetRoot.rotation.y=-Math.PI/2+motion.gaitYaw;
  attachments.get(current.id)?.(current.id===requested?requestedForm:undefined);
  current.setForeEnd(authored.foreEnd);
  motion.finish(current.id,recoil,reload,aimPitch);
  current.slide.position.z=current.id===requested?(motion.authored?authored.slideOffset:motion.slideOffset):0;
  aimWeapon();syncWeaponPose();motion.supportGrip(current);
 }};
}

export {nest,updateNest} from './NestPresentation';


export {pickupModel} from './PickupModels';

/** Retain GPU skinning and freeze the existing pose; no per-death vertex cloning or normal rebuild. */
export function freezeCorpse(model:ActorModel){setActorLOD(model.root,true);model.freeze?.();model.root.updateMatrixWorld(true);model.root.traverse(o=>{if(o instanceof T.Mesh){o.castShadow=false;o.receiveShadow=false;for(const m of Array.isArray(o.material)?o.material:[o.material])if(m instanceof T.MeshStandardMaterial&&!m.userData.k11Original&&!m.userData.authoredActorFinish)m.emissiveIntensity=0;}if(o instanceof T.Bone)o.matrixAutoUpdate=false;});}

/** Bake the deformed skin, so thrown bodies keep the exact impact pose. */
export function collapseCorpse(model:ActorModel){
 model.setAffliction?.(NO_AFFLICTION);
 for(const child of [...model.root.children])if(child.userData.afflictionEffect)disposeModel(child);
 model.root.updateMatrixWorld(true);const inverse=model.root.matrixWorld.clone().invert(),baked=new T.Group(),position=new T.Vector3();
 model.root.traverseVisible(object=>{if(object instanceof T.Mesh){
  const geometry=object.geometry.clone();delete geometry.userData.sharedAsset;
  if(object instanceof T.SkinnedMesh){object.skeleton.update();const vertices=geometry.getAttribute('position');for(let i=0;i<vertices.count;i++){object.getVertexPosition(i,position);vertices.setXYZ(i,position.x,position.y,position.z);}geometry.deleteAttribute('skinIndex');geometry.deleteAttribute('skinWeight');geometry.deleteAttribute('tangent');geometry.computeVertexNormals();}
  geometry.applyMatrix4(inverse.clone().multiply(object.matrixWorld));const mesh=new T.Mesh(geometry,object.material);mesh.castShadow=mesh.receiveShadow=true;baked.add(mesh);
 }});
 model.stop?.();model.root.traverse(o=>{if(o instanceof T.SkinnedMesh)o.skeleton.dispose();});for(const child of [...model.root.children])child.removeFromParent();model.root.add(baked);model.body=baked;model.limbs.length=0;
}
