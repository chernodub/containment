import type { ImpactContact, ImpactElement } from './elementalImpact';
import type { StationInput } from './stations/events';
import type { CryoChillProducer } from './stations';
import {handlingOf, handlingNumber, type AmplifierId} from './handlingVariants';
import { boonStat, FRAGMENTATION_MIN_DOT, statValue } from './boonStats';
import {segmentDistance} from '../abilities/AbilitySystem';
import type {CombatSystem} from '../combat/CombatSystem';
import {BUILD_LIMITS} from './builds';
import type {MutationId,ProtocolBoonId} from './types';
import type {ProtocolNote} from '../combat/CombatSystem';
import type {BuildCause,BuildWeapon} from './builds';
import type {DamageCardKey} from '../abilities/RunStats';
import {MUTATION_CATALOG} from './mutationCatalog';
import type {MutationTarget} from './MutationRuntime';
import type {BoonVisualMeta} from './boonMeta';

const DAMAGE_EFFECT_TAGS: Readonly<Record<string,MutationId>>={cross:'crossfire','cross-arc':'crossfire',ricochet:'ricochet-rounds',wallbounce:'ricochet-rounds',lance:'ice-lance','rod-src':'arc-filament','rod-anchor':'arc-filament','rod-line':'arc-filament',orb:'ball-lightning',frag:'fragmentation',thermal:'thermal-shock',brittle:'brittle-impact',meteor:'meteor-slam',ground:'ground-fault',pillar:'firestorm',mine:'aftershock',storm:'storm-network','incendiary-flare':'incendiary','wake-ring':'glacial-wake'};

export type BoonEffect='frost'|'arc'|'burn'|'impact'|'leech'|'shield'|'overload'|'poison'|'charge'|'blast'|'combustion'|'shatter'|'field';
export type BoonEffectSink = (kind:BoonEffect,x:number,y:number,targetX?:number,targetY?:number,radius?:number,durationMs?:number,angle?:number,metaId?:string,tier?:0|1|2|3|4,meta?:Partial<BoonVisualMeta>,victims?:readonly {readonly x:number;readonly y:number}[])=>void;
export type BoonSiteMeta = Readonly<{ form?: 'a' | 'b'; angle?: number; auxRadius?: number }>;
export type BoonSiteVisitor = (kind:'ice'|'cinder'|'mine'|'orb'|'fuse'|'fuse-short'|'fuse-dash'|'charge-demo'|'primer', x:number, y:number, radius:number, remainingMs:number, armingMs:number, meta?:BoonSiteMeta)=>void;
type LogisticsFollowup='frost-pocket'|'flash-vent'|'return-stroke'|'deck-vise';
type Point={x:number;y:number};
type Host={
 evolution:import('./EvolutionRuntime').EvolutionRuntime;
 stationEvent?:(event:StationInput)=>void;
 combat:CombatSystem;targets:()=>readonly MutationTarget[];player:()=>Point;dashing?:()=>boolean;
 stacks:(id:number)=>number;burning:(id:number)=>boolean;clearChill:(id:number,chain?:string)=>void;clearBurn:(id:number)=>void;
 chill:(target:MutationTarget,stacks:number,duration:number,cause?:BuildCause,producer?:CryoChillProducer)=>boolean|void;
 stripArmor?:(id:number,amount:number)=>number;
 onShock?:()=>void;
 ignite:(target:MutationTarget,cause:BuildCause,id:string,react?:boolean,firestorm?:boolean,resonantSpread?:boolean,tick?:number,duration?:number)=>void;
 damage:(target:MutationTarget,amount:number,cause:BuildCause,id:string,source?:'status'|'boon',beforeDamage?:()=>void,card?:DamageCardKey,outcome?:string|false)=>boolean;
 push:(target:MutationTarget,dx:number,dy:number,cause:BuildCause,id:string)=>boolean|void;
 explosion?:(x:number,y:number,radius:number,metaId?:string)=>void;
 visible:(a:Point,b:Point)=>boolean;
 spentImpact:(chain:string,id:number)=>ImpactElement|undefined;
 effect:BoonEffectSink;
 worked?:(card:'shock-absorber'|'glacial-wake',x:number,y:number,outcome?:string)=>void;
};
type Orb={x:number;y:number;until:number;nextZap:number;cause:BuildCause;id:string};
type Fuse=Point & {at:number;cause:BuildCause;id:string;dash:number};
type Mine={x:number;y:number;armAt:number;until:number;cause:BuildCause;id:string;angle:number};
type Charge={point:Point;anchor:Point;inward:Point;at:number;canReplant:boolean};
const CONCUSSION_LAUNCH_SPEED=220; // Shared by Aftershock and Demolition Protocol.
const protocol=(id:ProtocolBoonId|'thermal-shock',key:string)=>statValue(id,key,1);
type CinderPool={core:boolean;firestorm:boolean;x:number;y:number;anchor:Point;until:number;next:number;cause:BuildCause;id:string;radius?:number};
type SteamCloud={x:number;y:number;anchor:Point;until:number;next:number;cause:BuildCause;id:string;radius:number;tick:number;interval:number};

/** Additional elemental interactions share bounded target, shot and cooldown gates. */
/** How long after a shatter the same attack may still finish the enemy as a frozen kill: the spread of one blast's pellets. */
const THAW_GRACE_MS=250;
export class ElementalRuntime{
 private time=0;private cooldowns=new Map<string,number>();private once=new Map<string,string>();
 private roots=new Map<number,number>();private shocks=new Map<number,number>();private staggers=new Map<number,number>();
 private crossfirePrimer?:Point & {id:number;weapon:BuildWeapon;swap:number;until:number};
 private fuses:Fuse[]=[];private fuseDash=0;private fuseSpent=false;
 private lastWeapon=new Map<number,BuildWeapon>();private lastHitDir=new Map<number,Point>();
 private fragmentationDirection=new Map<number,{shot:string;direction:Point}>();
 private orbs:Orb[]=[];private mines:Mine[]=[];private fields:Array<Point&{until:number;nextPulse?:number;paid?:boolean}>=[];private cinderPools:CinderPool[]=[];private steamClouds:SteamCloud[]=[];
 private charges:Charge[]=[];private demolitionChains=new Map<string,boolean>();private burnTicks=0;
 get protocolTriggers(){return this.h.combat.protocolTriggers;}
 private carriedCharge?: {cause: BuildCause; id: string; enemy: number};
 private rod:{id:number;until:number;hits:number;lastPos:Point;moved:number}|null=null;private rodBolts=0;private gridShocksForOrb=0;private orbSpawnReadyAt=0;
 constructor(private h:Host){}
 private form(id:AmplifierId){return handlingOf(this.h.combat.build,id);}
 private n(id:AmplifierId,key:string){return handlingNumber(this.h.combat.build,id,key)!;}
 private scaled(id:AmplifierId,key:string){return this.n(id,key)*this.h.combat.potency(id);}
 private v(id:MutationId,key:string){return boonStat(this.h.combat.build,id,key);}
 private fieldRadius=85;private fieldSlow=.60;private fieldBuild:CombatSystem['build']|undefined;
 prepareMovement(){const build=this.h.combat.build;if(this.fieldBuild===build)return;this.fieldBuild=build;this.fieldRadius=this.v('glacial-wake','radius');this.fieldSlow=1-this.v('glacial-wake','slow')/100;if(this.form('glacial-wake')){this.fieldRadius=this.n('glacial-wake','radius');this.fieldSlow=1-Math.min(.79,this.n('glacial-wake','slow')*this.h.combat.potency('glacial-wake'));}}
 private has(id:MutationId){return this.h.combat.hasMutation(id);}
 private ready(key:string,ms:number){if((this.cooldowns.get(key)??0)>this.time)return false;this.cooldowns.set(key,this.time+ms);return true;}
 private resonantInFlight=new Set<string>();
 private resonantProc(boon:ProtocolBoonId,point:Point,cause:BuildCause,apply:()=>boolean|ProtocolNote,key=String(boon),angle?:number){
  if(!this.has(boon)||cause.depth>BUILD_LIMITS.maxDepth||(this.cooldowns.get(key)??0)>this.time||this.resonantInFlight.has(key))return;
  this.resonantInFlight.add(key);
  try{
   const result=apply();
   if(result){this.ready(key,protocol(boon,'cooldown'));this.h.combat.recordProtocolTrigger(boon,point,result===true?undefined:result,angle);}
  }finally{this.resonantInFlight.delete(key);}
 }
 private liveFuseChain(point:Point,cause:BuildCause,id:string,exclude?:number){
  const boon='live-fuse';
  this.resonantProc(boon,point,cause,()=>{
   let affected=false;
   const targets=this.nearby(point,protocol(boon,'radius'),protocol(boon,'targets'),exclude,point);
   for(const victim of targets){
    const hit=`${id}:${boon}:${victim.id}`,wasShocked=this.shocked(victim.id);
    const dmg=protocol(boon,wasShocked?'area':'direct');
    if(!this.strike(victim,dmg,cause,hit,'boon',()=>this.h.ignite(victim,cause,hit,false,false,true)))continue;
    affected=true;
    this.h.effect('arc',point.x,point.y,victim.x,victim.y,undefined,undefined,undefined,boon,3);
    this.h.effect('combustion',victim.x,victim.y,undefined,undefined,60,undefined,undefined,boon,3);
    if(!wasShocked)this.shock(victim,protocol(boon,'shock'),cause,hit,'crosslink');
   }
   return affected;
  });
 }
 private resonantArea(boon:'flashover'|'live-fuse'|'short-circuit',point:Point,anchor:Point,cause:BuildCause,id:string,exclude?:number,eligible?:(target:MutationTarget)=>boolean,paid?:Set<number>){
  if(boon==='live-fuse'){this.liveFuseChain(point,cause,id,exclude);return;}
  this.resonantProc(boon,point,cause,()=>{
   let affected=false;
   for(const victim of this.nearby(point,protocol(boon,'radius'),protocol(boon,'targets'),exclude,anchor,eligible)){
    const hit=`${id}:${boon}:${victim.id}`,shock=boon==='short-circuit';
    if(!this.strike(victim,protocol(boon,shock?'direct':'area'),cause,hit,'boon',
     shock?undefined:()=>this.h.ignite(victim,cause,hit,false,false,false,boon==='flashover'?protocol(boon,'tick'):undefined,boon==='flashover'?protocol(boon,'burn'):undefined)))continue;
    affected=true;
    if(shock){paid?.add(victim.id);this.h.effect('arc',point.x,point.y,victim.x,victim.y,undefined,undefined,undefined,boon,3,{stacks:paid?.size??1});this.shock(victim,protocol(boon,'shock'),cause,hit,'crosslink');}
   }
   if(affected&&boon==='flashover')this.h.effect('combustion',point.x,point.y,undefined,undefined,protocol(boon,'radius'),undefined,undefined,boon,3);
   return affected;
  });
 }
 /** Icebreaker reads the enemy as the dash met it, after Shattershot has had the same ice: the two stack instead of one cancelling the other. */
 icebreak(t:MutationTarget,entry:Readonly<{chilled:boolean;frozen:boolean}>,cause:BuildCause,id:string,direction:Point){
  const ice='icebreaker';
  if(t.arrivalProtected||!this.has(ice)||!entry.frozen&&!entry.chilled)return;
  // The two steps keep separate clocks, so a second dash charge can shatter what the first one froze.
  if(entry.frozen)this.resonantProc(ice,t,cause,()=>this.strike(t,protocol(ice,'direct'),cause,`${id}:${ice}`,'boon',()=>{
   this.shatter(t);this.h.clearChill(t.id,cause.chainId);this.h.effect('shatter',t.x,t.y,undefined,undefined,undefined,undefined,Math.atan2(direction.y,direction.x),ice,3,{stacks:2});
  })&&'shattered',`${ice}:${t.id}`,Math.atan2(direction.y,direction.x));
  else this.resonantProc(ice,t,cause,()=>{
   if(!this.h.targets().some(live=>live.id===t.id&&live.health>0))return false;
   this.freeze(t,protocol(ice,'freeze'));this.h.effect('frost',t.x,t.y,undefined,undefined,undefined,undefined,Math.atan2(direction.y,direction.x),ice,3,{stacks:1});
   return t.immovable||t.resistant?'resisted':'frozen';
  },`${ice}:freeze:${t.id}`,Math.atan2(direction.y,direction.x));
 }
 dashedThrough(t:MutationTarget,direction:Point,recovering:boolean,cause:BuildCause,id:string,launch:(speed:number)=>boolean){
  if(t.arrivalProtected)return;
  const fire='backdraft', body='body-check', cable='jumper-cable';
  if(this.has(fire)&&this.h.burning(t.id))this.resonantProc(fire,t,cause,()=>{
   if(!this.strike(t,protocol(fire,'direct'),cause,`${id}:${fire}`))return false;
   const radius=protocol(fire,'radius');
   this.h.effect('combustion',t.x,t.y,undefined,undefined,radius,undefined,Math.atan2(direction.y,direction.x),fire,3);
   for(const v of this.nearby(t,radius,protocol(fire,'targets'),t.id)){
    const hit=`${id}:${fire}:${v.id}`;
    this.strike(v,protocol(fire,'area'),cause,hit,'boon',()=>this.h.ignite(v,cause,hit));
    // The blast shoves the pack off the marine, who has just dashed into the middle of it.
    const dx=v.x-t.x,dy=v.y-t.y,d=Math.hypot(dx,dy)||1,shove=protocol(fire,'push');
    this.h.push(v,dx/d*shove,dy/d*shove,cause,`${hit}:push`);
   }
   return true;
  },`${fire}:${t.id}`,Math.atan2(direction.y,direction.x));
  if(this.has(body)&&recovering&&(direction.x||direction.y))this.resonantProc(body,t,cause,()=>{
   let launched=false;
   if(!this.strike(t,protocol(body,'direct'),cause,`${id}:${body}`,'boon',()=>{launched=launch(protocol(body,'launch'));}))return false;
   // An ordinary enemy that is already flying faster keeps its launch: only one too heavy to launch is staggered.
   this.h.effect('impact',t.x,t.y,undefined,undefined,undefined,undefined,Math.atan2(direction.y,direction.x),body,3);return launched||!(t.immovable||t.resistant||t.guardian)||'resisted';
  },`${body}:${t.id}`,Math.atan2(direction.y,direction.x));
  if(this.has(cable)&&!this.carriedCharge&&this.shocked(t.id)&&(this.cooldowns.get(`${cable}:${t.id}`)??0)<=this.time){
   this.carriedCharge={cause,id,enemy:t.id};
   const pl=this.h.player();
   this.h.effect('charge',t.x,t.y,pl.x,pl.y,undefined,280,Math.atan2(pl.y-t.y,pl.x-t.x),cable,2);
  }
 }
 dashEnded(point:Point,start:Point,contact:ReadonlySet<number>){
  if(this.form('aftershock')==='b'&&Math.hypot(point.x-start.x,point.y-start.y)>=this.n('aftershock','travel'))this.plantHandlingMine(point,Math.atan2(point.y-start.y,point.x-start.x));
  if(this.form('glacial-wake')==='b'&&Math.hypot(point.x-start.x,point.y-start.y)>=this.n('glacial-wake','travel'))this.addFrostField(point,Math.atan2(point.y-start.y,point.x-start.x));
  const seeds=this.returnSeeds;
  this.returnSeeds=[];
  const stroke='return-stroke';
  // The nearest shocked enemy at departure that the dash left behind: untouched and now far enough away.
  const seed=Math.hypot(point.x-start.x,point.y-start.y)>=protocol(stroke,'travel')?seeds.find(seed=>!contact.has(seed.id)&&
   Math.hypot(point.x-seed.x,point.y-seed.y)-Math.hypot(start.x-seed.x,start.y-seed.y)>=protocol(stroke,'withdrawal')):undefined;
  if(seed){
   // The bolt runs back from the landing through where the shocked enemy stood when the dash began,
   // and on for its full length into whatever followed that enemy.
   const scale=protocol(stroke,'length')/Math.hypot(seed.x-point.x,seed.y-point.y);
   this.returnStrike({x:point.x,y:point.y},{x:point.x+(seed.x-point.x)*scale,y:point.y+(seed.y-point.y)*scale});
  }
  const boon='frost-pocket';
  const candidates=this.has(boon)&&Math.hypot(point.x-start.x,point.y-start.y)>=protocol(boon,'travel')
   ?this.nearby(point,protocol(boon,'radius'),protocol(boon,'targets'),undefined,point,t=>
    !contact.has(t.id)&&this.h.stacks(t.id)>0&&!this.frozen(t.id)&&this.followupEligible(boon,t)).map(t=>t.id):[];
  this.dischargeCable(point,start);
  if(!candidates.length)return;
  const chainId=this.h.combat.nextMutationEventId(boon),cause={chainId,depth:0};
  this.resonantProc(boon,point,cause,()=>{
   let paid=false;
   const victimPts:{x:number;y:number}[]=[];
   for(const id of candidates){
    const t=this.h.targets().find(t=>t.id===id);
    if(!t||this.frozen(id)||!this.payFollowup(boon,t,cause,'direct'))continue;
    paid=true;
    victimPts.push({x:t.x,y:t.y});
    const survivor=this.h.targets().find(t=>t.id===id&&t.health>0);
    if(survivor)this.freeze(survivor,protocol(boon,'freeze'));
    this.h.effect('frost',t.x,t.y,undefined,undefined,undefined,undefined,undefined,boon,3);
   }
   if(paid)this.h.effect('frost',point.x,point.y,undefined,undefined,protocol(boon,'radius'),undefined,undefined,boon,3,undefined,victimPts);
   return paid;
  });
 }
 private followupEligible(boon:LogisticsFollowup,t:MutationTarget){
  return t.health>0&&!t.arrivalProtected&&(this.cooldowns.get(`${boon}:${t.id}`)??0)<=this.time;
 }
 private payFollowup(boon:LogisticsFollowup,t:MutationTarget,cause:BuildCause,stat:string){
  if(!this.followupEligible(boon,t)||!this.strike(t,protocol(boon,stat),cause,`${cause.chainId}:${boon}:${t.id}`))return false;
  this.ready(`${boon}:${t.id}`,protocol(boon,'lock'));
  return true;
 }
 private returnSeeds:(Point&{id:number})[]=[];
 private returnStrike(from:Point,to:Point){
  const boon='return-stroke',dx=to.x-from.x,dy=to.y-from.y,len=Math.hypot(dx,dy),angle=Math.atan2(dy,dx);
  if(!len)return;
  const along=(t:Point)=>((t.x-from.x)*dx+(t.y-from.y)*dy)/len;
  const candidates=this.h.targets().filter(t=>this.followupEligible(boon,t)&&along(t)>=0&&along(t)<=len&&
   Math.abs((t.x-from.x)*dy-(t.y-from.y)*dx)/len<=protocol(boon,'width')/2&&this.h.visible(from,t))
   .sort((a,b)=>Math.hypot(a.x-from.x,a.y-from.y)-Math.hypot(b.x-from.x,b.y-from.y)||a.id-b.id).slice(0,protocol(boon,'targets')).map(t=>t.id);
  this.settlePlacementLink(boon,from,angle,candidates);
 }
 deckVise(point:Point,ids?:ReadonlySet<number>){
  const boon='deck-vise';
  if(!this.has(boon)||(this.cooldowns.get(boon)??0)>this.time)return;
  // Twelve nearest, so a crowd on one side does not hide the enemy on the other.
  const targets=this.nearby(point,protocol(boon,'radius'),protocol(boon,'shortlist'),undefined,point,
   t=>(!ids||ids.has(t.id))&&this.followupEligible(boon,t)&&(t.x!==point.x||t.y!==point.y));
  let pair:{ids:number[];angle:number;distance:number}|undefined;
  for(let i=0;i<targets.length;i++)for(let j=i+1;j<targets.length;j++){
   const [a,b]=[targets[i],targets[j]].sort((a,b)=>a.id-b.id);
   const ax=a.x-point.x,ay=a.y-point.y,bx=b.x-point.x,by=b.y-point.y;
   const ad=Math.hypot(ax,ay),bd=Math.hypot(bx,by),distance=ad+bd;
   // Opposite sides: at least 90 degrees apart around the placement.
   if(ax*bx+ay*by>0)continue;
   if(!pair||distance<pair.distance||distance===pair.distance&&(a.id<pair.ids[0]||a.id===pair.ids[0]&&b.id<pair.ids[1]))
    pair={ids:[a.id,b.id],angle:Math.atan2(b.y-a.y,b.x-a.x),distance};
  }
  return pair;
 }
 prepareDeckVise(point:Point){
  const pair=this.deckVise(point);
  return pair?()=>{this.settlePlacementLink('deck-vise',point,pair.angle,pair.ids);}:undefined;
 }
 private settlePlacementLink(boon:'return-stroke'|'deck-vise',point:Point,angle:number,ids:number[]){
  if(!ids.length)return false;
  const chainId=this.h.combat.nextMutationEventId(boon),cause={chainId,depth:0};
  let paid=false;
  this.resonantProc(boon,point,cause,()=>{
   const inwardLaunch=boon==='deck-vise'?protocol(boon,'launch'):0;
   for(const id of ids){
    const t=this.h.targets().find(t=>t.id===id);
    if(!t||!this.payFollowup(boon,t,cause,'direct'))continue;
    paid=true;
    const survivor=this.h.targets().find(t=>t.id===id&&t.health>0);
    if(survivor){
     if(boon==='return-stroke')this.shock(survivor,protocol(boon,'shock'),cause,chainId,'crosslink');
     else{
      this.stagger(survivor,protocol(boon,survivor.resistant||survivor.immovable?'heavy':'stagger'));
      if(inwardLaunch>0&&!survivor.resistant&&!survivor.immovable){
       const dx=point.x-survivor.x,dy=point.y-survivor.y,d=Math.hypot(dx,dy)||1;
       this.h.push(survivor,dx/d*inwardLaunch,dy/d*inwardLaunch,cause,`${chainId}:vise-push:${id}`);
      }
     }
    }
    this.h.effect(boon==='return-stroke'?'arc':'impact',t.x,t.y,boon==='deck-vise'?point.x:undefined,boon==='deck-vise'?point.y:undefined,undefined,undefined,undefined,boon,3);
   }
   return paid;
  },boon,angle);
  return paid;
 }
 manualReload(point:Point,angle:number,rounds:number,capacity:number){
  const boon='flash-vent';
  if(!this.has(boon)||rounds<=0||rounds>Math.floor(capacity*0.75)||!Number.isFinite(angle))return;
  const x=Math.cos(angle),y=Math.sin(angle);
  const strip=(p:Point,length:number,width:number,cap:number,eligible:(t:MutationTarget)=>boolean)=>{
   const along=(t:Point)=>(t.x-p.x)*x+(t.y-p.y)*y, aside=(t:Point)=>Math.abs((t.x-p.x)*y-(t.y-p.y)*x);
   return this.h.targets().filter(t=>this.followupEligible(boon,t)&&along(t)>0&&along(t)<=length&&aside(t)<=width/2&&
    this.h.visible(p,t)&&eligible(t)).sort((a,b)=>along(a)-along(b)||aside(a)-aside(b)||a.id-b.id).slice(0,cap);
  };
  const seed=strip(point,protocol(boon,'length'),protocol(boon,'width'),1,t=>this.h.burning(t.id))[0];
  if(!seed)return;
  const tail=strip(seed,protocol(boon,'tailLength'),protocol(boon,'tailWidth'),protocol(boon,'targets'),t=>t.id!==seed.id&&this.h.visible(point,t)).map(t=>t.id);
  const chainId=this.h.combat.nextMutationEventId(boon),cause={chainId,depth:0};
  this.resonantProc(boon,seed,cause,()=>{
   if(!this.payFollowup(boon,seed,cause,'direct'))return false;
   this.h.effect('combustion',seed.x,seed.y,undefined,undefined,protocol(boon,'tailLength'),undefined,angle,boon,3);
   for(const id of tail){
    const t=this.h.targets().find(t=>t.id===id);
    if(!t||!this.payFollowup(boon,t,cause,'area'))continue;
    this.h.effect('combustion',t.x,t.y,undefined,undefined,undefined,undefined,angle,boon,3);
    const survivor=this.h.targets().find(t=>t.id===id&&t.health>0);
    if(survivor)this.h.ignite(survivor,{chainId,depth:1},`${chainId}:ignite:${id}`,true,false,false,protocol(boon,'tick'),protocol(boon,'burn'));
   }
   return true;
  },boon,angle);
 }
 private dischargeCable(point:Point,start:Point){
  const charge=this.carriedCharge;this.carriedCharge=undefined;
  if(!charge)return;
  const boon='jumper-cable',{cause,id,enemy}=charge;
  this.resonantProc(boon,point,cause,()=>{
   let affected=false,stacks=0;
   for(const v of this.nearby(point,protocol(boon,'radius'),protocol(boon,'targets'))){
    const hit=`${id}:${boon}:${v.id}`;
    if(!this.strike(v,protocol(boon,'direct'),cause,hit))continue;
    this.h.effect('arc',point.x,point.y,v.x,v.y,undefined,undefined,undefined,boon,3,{stacks:++stacks});
    this.shock(v,protocol(boon,'shock'),cause,hit,'crosslink');affected=true;
   }
   return affected;
  },`${boon}:${enemy}`,Math.atan2(point.y-start.y,point.x-start.x));
 }
 chilled(t:MutationTarget,cause:BuildCause,id:string){
  const boon='cold-circuit';
  if(t.arrivalProtected||!this.shocked(t.id))return;
  const resistant=!!(t.resistant||t.immovable);
  this.resonantProc(boon,t,cause,()=>this.strike(t,protocol(boon,resistant?'resistant':'direct'),cause,`${id}:${boon}`,'boon',()=>{
   if(resistant)this.stagger(t,protocol(boon,'stagger'));
   else this.freeze(t,protocol(boon,'freeze'));
   this.h.effect('frost',t.x,t.y,undefined,undefined,undefined,undefined,undefined,boon,3);
  }),`${boon}:${t.id}`);
 }
 ignited(t:MutationTarget,cause:BuildCause,id:string){
  if(!t.arrivalProtected)this.h.evolution.ignite(t);
  if(t.arrivalProtected||!this.shocked(t.id))return;
  this.liveFuseChain(t,cause,id,t.id);
 }
 launched(t:MutationTarget,direction:Point,cause:BuildCause,id:string){
  if(!this.has('avalanche')&&!this.has('comet-trail'))return;
  const length=Math.hypot(direction.x,direction.y),ux=direction.x/length,uy=direction.y/length;
  const at=(d:number)=>({x:t.x+ux*d,y:t.y+uy*d});
  const wave='avalanche',trail='comet-trail';
  if(this.h.stacks(t.id)>0)this.resonantProc(wave,t,cause,()=>{
   const reach=protocol(wave,'length'),end=at(reach),half=protocol(wave,'width')/2;
   // The wave is the stated box: its length ahead of the launched enemy and half its width to each side.
   const along=(v:MutationTarget)=>(v.x-t.x)*ux+(v.y-t.y)*uy,aside=(v:MutationTarget)=>Math.abs((v.x-t.x)*uy-(v.y-t.y)*ux);
   const victims=this.h.targets().filter(v=>v.health>0&&!v.arrivalProtected&&v.id!==t.id&&
    along(v)>0&&along(v)<=reach+v.radius&&aside(v)<=half+v.radius&&this.h.visible(t,v))
    .sort((a,b)=>Math.hypot(a.x-t.x,a.y-t.y)-Math.hypot(b.x-t.x,b.y-t.y)||a.id-b.id).slice(0,protocol(wave,'targets'));
   let affected=false;
   for(const victim of victims)if(this.strike(victim,protocol(wave,'direct'),cause,`${id}:${wave}:${victim.id}`)){
    affected=true;this.h.chill(victim,Math.min(3,this.h.stacks(victim.id)+protocol(wave,'chill')),this.v('cryogenic','duration'),cause);
   }
   if(affected)this.h.effect('frost',t.x,t.y,end.x,end.y,protocol(wave,'width')/2,undefined,Math.atan2(uy,ux),wave,3);
   return affected;
  });
  if(this.h.burning(t.id))this.resonantProc(trail,t,cause,()=>{
   let placed=false;
   const burstDmg=protocol(trail,'area'),burstR=protocol(trail,'radius'),poolR=protocol(trail,'poolRadius');
   for(let i=1;i<=protocol(trail,'pools');i++){
    const p=at(i*protocol(trail,'spacing'));
    if(!this.h.visible(t,p))continue;
    this.h.effect('combustion',p.x,p.y,undefined,undefined,burstR,undefined,undefined,trail,3);
    for(const victim of this.nearby(p,burstR,BUILD_LIMITS.maxAreaTargets,undefined,t)){
     const hit=`${id}:${trail}:burst:${i}:${victim.id}`;
     this.strike(victim,burstDmg,cause,hit,'boon',()=>this.h.ignite(victim,cause,hit,false));
    }
    this.cinder(p,cause,`${id}:${trail}:${i}`,protocol(trail,'count'),t,false,poolR,trail,3);placed=true;
   }
   return placed;
  });
 }
 private first(effect:string,chain:string){
  const key=`${effect}:${chain}`;
  if(this.once.has(key)||this.once.size>=4096)return false;
  this.once.set(key,chain);return true;
 }
 /** Delayed strikes keep their original chain alive. Demolition charges
  * receive a fresh chain on detonation, but their launched bodies can replant. */
 pruneInfiniteHistory(chains:Set<string>,active:ReadonlySet<number>){
  for(const sites of [this.orbs,this.mines,this.cinderPools,this.steamClouds,this.fuses])
   for(const site of sites)chains.add(site.cause.chainId);
  if(this.carriedCharge)chains.add(this.carriedCharge.cause.chainId);
  for(const [key,chain] of this.once)if(!chains.has(chain))this.once.delete(key);
  for(const chain of this.demolitionChains.keys())if(!chains.has(chain))this.demolitionChains.delete(chain);
  for(const [key,until] of this.cooldowns)if(until<=this.time)this.cooldowns.delete(key);
  for(const records of [this.lastWeapon,this.lastHitDir,this.fragmentationDirection,this.gridShocks])
   for(const id of records.keys())if(!active.has(id))records.delete(id);
 }
 private nearby(point:Point,radius:number,cap:number,exclude?:number,anchor=point,eligible?:(t:MutationTarget)=>boolean){return this.h.targets().filter(t=>t.health>0&&!t.arrivalProtected&&t.id!==exclude&&Math.hypot(t.x-point.x,t.y-point.y)<=radius&&this.h.visible(anchor,t)&&(!eligible||eligible(t))).sort((a,b)=>(a.x-point.x)**2+(a.y-point.y)**2-((b.x-point.x)**2+(b.y-point.y)**2)||a.id-b.id).slice(0,cap);}
 private strike(t:MutationTarget,n:number,cause:BuildCause,id:string,source:'status'|'boon'='boon',beforeDamage?:()=>void,outcome?:string|false){
  if(cause.depth>BUILD_LIMITS.maxDepth)return false;
  // Read the innermost effect tag, not the ancestor that started the chain.
  const boon=source==='boon'?id.split(':').reverse().map(tag=>tag.replace(/-\d+$/, '')).map(tag=>Object.hasOwn(DAMAGE_EFFECT_TAGS,tag)?DAMAGE_EFFECT_TAGS[tag]:tag).find(tag=>Object.hasOwn(MUTATION_CATALOG,tag)) as MutationId|undefined:undefined;
  return this.h.damage(t,n,cause,id,source,beforeDamage,source==='status'?'status:cinder':boon?`boon:${boon}`:undefined,outcome);
 }
 private tick(t:MutationTarget,n:number,cause:BuildCause){const id=this.h.combat.nextMutationEventId('status');this.strike(t,n,{chainId:id,depth:cause.depth},id,'status');}
 private blast(p:Point,n:number,r:number,cap:number,cause:BuildCause,id:string,kind:BoonEffect='blast',exclude?:number,pushPower=0,requirePaidPush=false,outcome?:string,metaId?:string,tier?:0|1|2|3|4){
  if(cause.depth>3)return;this.h.effect(kind,p.x,p.y,undefined,undefined,r,undefined,undefined,metaId,tier);
  for(const t of this.nearby(p,r,cap,exclude)){
   const paid=this.strike(t,n,cause,`${id}:${t.id}`,'boon',undefined,outcome);
   if(pushPower>0&&(!requirePaidPush||paid)){const dx=t.x-p.x,dy=t.y-p.y,d=Math.hypot(dx,dy)||1;this.h.push(t,dx/d*pushPower,dy/d*pushPower,cause,`${id}:push:${t.id}`);}
  }
 }
 private addFrostField(p:Point,angle?:number){this.prepareMovement();
  const form=this.form('glacial-wake');
  if(form){
   const duration=this.n('glacial-wake','duration')*this.h.combat.potency('glacial-wake');
   if(this.fields.length>=this.n('glacial-wake','cap'))this.fields.shift();
   this.fields.push({...p,until:this.time+duration,nextPulse:this.time+this.n('glacial-wake','interval')});
   this.h.effect('field',p.x,p.y,undefined,undefined,this.fieldRadius,duration,angle,'glacial-wake',2,{form});
   if(form==='b'){
    const id=this.h.combat.nextMutationEventId('wake-ring'),cause={chainId:id,depth:1};
    const ringDmg=this.scaled('glacial-wake','ring');
    this.h.effect('frost',p.x,p.y,undefined,undefined,this.fieldRadius,undefined,angle,'glacial-wake',2,{form});
    for(const t of this.nearby(p,this.fieldRadius,6,undefined,p,v=>this.h.stacks(v.id)>0)){
     this.strike(t,ringDmg,cause,`${id}:${t.id}`,'boon',undefined,'Frost ring');
    }
   }
   return;
  }
  if(this.fields.length>=this.v('glacial-wake','count'))this.fields.shift();this.fields.push({x:p.x,y:p.y,until:this.time+this.v('glacial-wake','duration')});this.h.effect('field',p.x,p.y,undefined,undefined,this.v('glacial-wake','radius'),this.v('glacial-wake','duration'),angle,'glacial-wake',2);}
 private spawnOrb(p:Point,cause:BuildCause,id:string,force=false){
  if(!this.has('ball-lightning'))return;
  if(!force&&this.time<this.orbSpawnReadyAt)return;
  this.orbSpawnReadyAt=this.time+1400;
  if(this.orbs.length>=this.v('ball-lightning','count'))this.orbs.shift();
  const form=this.form('ball-lightning');
  const orb:Orb={x:p.x,y:p.y,until:this.time+this.v('ball-lightning','duration'),nextZap:this.time+this.v('ball-lightning','interval'),cause,id};
  this.orbs.push(orb);this.h.effect('charge',orb.x,orb.y,undefined,undefined,this.v('ball-lightning','zapRadius'),this.v('ball-lightning','duration'),undefined,'ball-lightning',1,form?{form}:undefined);
 }
 private detonateOrb(orb:Orb){
  const card='ball-lightning',form=this.form(card);
  const shockMs=form?this.n(card,'shock'):300;
  const r=form?this.n(card,'radius'):this.v(card,'radius');
  const dmg=form?this.scaled(card,'burst'):this.v(card,'area');
  const cap=form?this.n(card,'targets'):this.v(card,'targets');
  const pushPower=form?this.n(card,'push'):160;
  this.h.effect('arc',orb.x,orb.y,undefined,undefined,r,undefined,undefined,card,2,form?{form}:undefined);
  const victims=this.nearby(orb,r,cap);
  for(const t of victims){
   const paid=this.strike(t,dmg,orb.cause,`${orb.id}:detonate:${t.id}`,'boon',undefined,'Orb burst');
   this.shock(t,shockMs,orb.cause,`${orb.id}:detonate:${t.id}`,'primary',true);
   if(pushPower>0&&(!form||paid)){const dx=t.x-orb.x,dy=t.y-orb.y,d=Math.hypot(dx,dy)||1;this.h.push(t,dx/d*pushPower,dy/d*pushPower,orb.cause,`${orb.id}:push:${t.id}`);}
  }
  if(form==='a'){
   const hitIds=new Set(victims.map(v=>v.id));
   const chain=this.nearby(orb,r+180,1,undefined,orb,v=>!hitIds.has(v.id))[0];
   if(chain){
    this.h.effect('arc',orb.x,orb.y,chain.x,chain.y,undefined,undefined,undefined,card,2,{form:'a',stacks:1});
    this.strike(chain,dmg,orb.cause,`${orb.id}:chain:${chain.id}`,'boon',undefined,'Orb chain');
    this.shock(chain,shockMs,orb.cause,`${orb.id}:chain:${chain.id}`,'primary',true);
   }
  }
 }
 /** A hit that consumes a freeze (Shattershot, Icebreaker, Thermal Shock) lands before the kill is reported: remember which attack spent it so that attack's kill still counts as a frozen one. */
 private thawed=new Map<number,{until:number;chain?:string}>();
 clearFreeze(id:number,chain?:string){if(this.frozen(id))this.thawed.set(id,{until:this.time+THAW_GRACE_MS,chain});this.roots.delete(id);}
 /**
  * A shatter spends the freeze just before its own damage lands: a kill by that attack (the shattering hit, or a later
  * pellet of the same blast) is still a frozen kill. Another attack that happens to land in the same instant earned nothing.
  * Each enemy keeps its own marker for as long as the pellets of one blast can still be arriving; a kill spends it.
  */
 justThawed(id:number,chain:string|undefined){const thaw=this.thawed.get(id);return chain!==undefined&&!!thaw&&thaw.chain===chain&&this.time<=thaw.until;}
 freeze(t:MutationTarget,duration:number,producer?:string){
  if(t.immovable||t.resistant)this.stagger(t);
  else {
   const previous=this.roots.get(t.id)??0;
   this.roots.set(t.id,Math.max(previous,this.time+duration));
   if(producer&&this.time+duration>previous)this.h.stationEvent?.({kind:'status',actor:t.id,status:'freeze',producer,amount:duration});
  }
 }
 gridShockWitness(id:number,horizonMs=0){return Math.min(this.gridShocks.get(id)??0,this.shocks.get(id)??0)>this.time+horizonMs;}
 private gridShocks=new Map<number,number>();
 shock(t:MutationTarget,duration:number,cause:BuildCause,id:string,mode:'primary'|'jump'|'crosslink'='primary', grid=false,producer?:string){
  if(t.arrivalProtected||cause.depth>BUILD_LIMITS.maxDepth||!this.h.targets().some(live=>live.id===t.id&&live.health>0))return;
  this.h.evolution.shock(t);
  this.shocks.set(t.id,Math.max(this.shocks.get(t.id)??0,this.time+(t.immovable||t.resistant?350:duration)));
  if(grid){
   const amount=t.immovable||t.resistant?350:duration;
   this.gridShocks.set(t.id,this.time+amount);
   this.h.stationEvent?.({kind:'status',actor:t.id,status:'shock',producer:producer??'power-grid',amount});
   if(mode==='primary'&&this.has('ball-lightning')&&++this.gridShocksForOrb%3===0){
    this.spawnOrb(t,cause,`${id}:grid-orb:${this.gridShocksForOrb}`);
   }
  }
  this.h.onShock?.();
  if(mode==='crosslink')return;
  for(const boon of ['superconductor','plasma-arc'] as const){
   if(!this.has(boon)||(boon==='superconductor'?this.h.stacks(t.id)<=0:!this.h.burning(t.id)))continue;
   const victims=this.nearby(t,protocol(boon,'radius'),protocol(boon,'targets'),boon==='superconductor'?t.id:undefined);
   if(!victims.length||!this.ready(`${boon}:${t.id}`,protocol(boon,'cooldown')))continue;
   let triggered=false;
   for(const victim of victims){
    const hit=`${id}:${boon}:${victim.id}`;
    if(!this.strike(victim,protocol(boon,boon==='superconductor'?'direct':'area'),cause,hit,'boon',boon==='plasma-arc'?()=>this.h.ignite(victim,cause,hit,false):undefined))continue;
    triggered=true;if(victim.id===t.id)this.h.effect('combustion',t.x,t.y,undefined,undefined,protocol(boon,'radius'),undefined,undefined,boon,3);
    else this.h.effect('arc',t.x,t.y,victim.x,victim.y,undefined,undefined,undefined,boon,3);
    if(boon==='superconductor')this.h.chill(victim,Math.min(3,this.h.stacks(victim.id)+(this.frozen(t.id)?2:protocol(boon,'chill'))),this.v('cryogenic','duration'),cause);
   }
   if(triggered)this.h.combat.recordProtocolTrigger(boon,t);
  }
  if(this.has('live-fuse')&&this.h.burning(t.id))this.liveFuseChain(t,cause,id);
  const boon='storm-network';
  if(mode!=='primary'||!this.has(boon)||!this.ready('storm-global',350))return;
  let origin=t,triggered=false;
  for(let hop=0;hop<protocol(boon,'jumps');hop++){
   const [next]=this.nearby(origin,protocol(boon,'radius'),1,origin.id,origin,v=>!this.shocked(v.id)&&(this.cooldowns.get(`storm:${v.id}`)??0)<=this.time);
   if(!next)break;
   const hit=`${id}:storm:${hop}:${next.id}`;
   if(!this.strike(next,protocol(boon,'direct'),cause,hit))break;
   this.ready(`storm:${next.id}`,protocol(boon,'cooldown'));triggered=true;
   this.h.effect('arc',origin.x,origin.y,next.x,next.y,undefined,undefined,undefined,boon,4,{stacks:hop});
   this.shock(next,duration,cause,hit,'jump');origin=next;
  }
  if(!triggered&&(this.cooldowns.get(`storm-solo:${t.id}`)??0)<=this.time){
   const hit=`${id}:storm:${t.id}`;
   if(this.strike(t,protocol(boon,'solo'),cause,hit)){
    this.ready(`storm-solo:${t.id}`,protocol(boon,'cooldown'));triggered=true;
    this.h.effect('arc',t.x,t.y,undefined,undefined,60,undefined,undefined,boon,4,{stacks:0});
   }
  }
  if(triggered)this.h.combat.recordProtocolTrigger(boon,t);
 }
 shatter(t:MutationTarget){
  this.h.evolution.shatter(t);
  return this.zeroKelvin(t);
 }
 zeroKelvin(t:MutationTarget){
  const boon='zero-kelvin';
  if(!this.has(boon))return;
  const radius=protocol(boon,'radius'),victims=this.nearby(t,radius,Infinity,t.id);
  // A wave that reaches nobody must not spend the cooldown or count as a trigger.
  if(!victims.length||!this.ready(boon,protocol(boon,'cooldown')))return;
  const id=this.h.combat.nextMutationEventId(boon),cause={chainId:id,depth:1};
  this.h.combat.recordProtocolTrigger(boon,t);
  const victimPts=victims.slice(0,6).map(v=>({x:v.x,y:v.y}));
  this.h.effect('shatter',t.x,t.y,undefined,undefined,radius,undefined,undefined,boon,4,undefined,victimPts);
  for(const victim of victims){
   const resistant=!!(victim.resistant||victim.immovable);
   this.strike(victim,protocol(boon,resistant?'resistant':'area'),cause,`${id}:${boon}:${victim.id}`);
   if(resistant)this.stagger(victim,protocol(boon,'stagger'));
   else this.freeze(victim,protocol(boon,'freeze'));
  }
  return true;
 }
 /** Read only: a pool already on the ground can beat a round to an unlit receiver. */
 pendingCinderIgnition(target:MutationTarget,horizonMs:number,position:(ms:number)=>Point):boolean {
  if(horizonMs<=0)return false;
  const radius=this.v('incendiary','poolRadius')+target.radius;
  return this.cinderPools.some(pool=>{
   const due=Math.max(0,pool.next-this.time);
   if(due>horizonMs+1e-7||pool.next>=pool.until||pool.until<=this.time)return false;
   const at=position(due);
   return Math.hypot(at.x-pool.x,at.y-pool.y)<=radius&&this.h.visible(pool.anchor,at);
  });
 }
 addCinderPool(p:Point,count=1){
  const id=this.h.combat.nextMutationEventId('cinder-pool'),cause={chainId:id,depth:1};
  for(let i=0;i<count;i++)this.cinder(p,cause,`${id}:${i}`,4,p,false,undefined,'meltdown-core',3);
 }
 private cinder(p:Point,cause:BuildCause,id:string,cap=this.v('incendiary','poolCount'),anchor=p,firestorm=false,radius?:number,metaId='incendiary',tier:0|1|2|3|4=1){
  const core=metaId==='meltdown-core';
  const comet=!core&&this.has('comet-trail');
  if(comet)cap=Math.min(cap,protocol('comet-trail','count'));
  const group=this.cinderPools.filter(pool=>pool.core===core);
  while(group.length&&group.length>=cap){
   this.cinderPools.splice(this.cinderPools.indexOf(group.shift()!),1);
   if(!comet)break;
  }
  const r=radius??this.v('incendiary','poolRadius');
  this.cinderPools.push({core,firestorm,x:p.x,y:p.y,anchor:{x:anchor.x,y:anchor.y},until:this.time+this.v('incendiary','poolDuration'),next:this.time+this.v('incendiary','poolInterval'),cause,id,radius});
  this.h.effect('burn',p.x,p.y,undefined,undefined,r,this.v('incendiary','poolDuration'),undefined,metaId,tier);
 }
 onFireZone(p:Point):boolean{
  const defaultR=this.v('incendiary','poolRadius');
  return this.cinderPools.some(pool=>pool.until>this.time&&Math.hypot(p.x-pool.x,p.y-pool.y)<=(pool.radius??defaultR));
 }
 onGlacialPatch(p:Point):boolean{
  if(this.form('glacial-wake')!=='b')return false;
  return this.fields.some(f=>f.until>this.time&&Math.hypot(p.x-f.x,p.y-f.y)<=this.fieldRadius);
 }
 checkLaunchedOrbSegment(from:Point,to:Point){
  if(!this.orbs.length)return;
  for(let i=this.orbs.length-1;i>=0;i--){
   if(this.sweptEntry(this.orbs[i],from,to,48)!==null){
    const [orb]=this.orbs.splice(i,1);
    this.detonateOrb(orb);
   }
  }
 }
 advanceFirestorm(t:MutationTarget,ticks:number,cause:BuildCause,id:string){
  const boon='firestorm';
  if(!this.has(boon))return;
  const threshold=protocol(boon,'ticks');
  const before=Math.floor(this.burnTicks/threshold);
  this.burnTicks+=ticks;
  if(Math.floor(this.burnTicks/threshold)<=before)return;
  this.h.combat.recordProtocolTrigger(boon,t);
  const r=protocol(boon,'radius');
  this.h.effect('combustion',t.x,t.y,undefined,undefined,r,undefined,undefined,boon,4);
  for(const victim of this.nearby(t,r,BUILD_LIMITS.maxAreaTargets)){
   const hit=`${id}:pillar:${victim.id}`;
   this.strike(victim,protocol(boon,'area'),cause,hit,'boon',()=>this.h.ignite(victim,cause,hit,false));
  }
  this.cinder(t,cause,`${id}:pillar-pool`,protocol(boon,'count'),t,true,undefined,boon,4);
 }
 burnTick(t:MutationTarget,cause:BuildCause,id:string){
  this.advanceFirestorm(t,1,cause,id);
 }
 slam(kind:'wall'|'body',t:MutationTarget,point:Point,inward:Point,cause:BuildCause,id:string,impact?:ImpactContact){
  if(cause.depth>BUILD_LIMITS.maxDepth)return;
  const brittle='brittle-impact',meteor='meteor-slam',ground='ground-fault',demo='demolition-protocol';
  // A transferred launch cannot turn this same shot's freshly spread fire
  // into another Meteor Slam or re-break its own Brittle Impact freeze.
  const spent=this.h.spentImpact(cause.chainId,t.id);
  const chilled=spent!=='ice'&&(impact?.element==='ice'||this.h.stacks(t.id)>0);
  const burning=spent!=='fire'&&(impact?.element==='fire'||this.h.burning(t.id));
  const arcPaid=impact?.element==='arc'?impact.paid:undefined;
  if(chilled&&this.has(brittle)&&this.ready(`brittle:${t.id}`,450)){
   const radius=protocol(brittle,'radius');
   if(impact)impact.burstOwner='brittle-impact';
   // A corpse already paid its frozen kill, wave and Zero Kelvin at death.
   if(!impact?.corpse){this.h.clearChill(t.id,cause.chainId);this.shatter(t);}
   this.h.combat.recordProtocolTrigger(brittle,point);this.h.effect('shatter',point.x,point.y,undefined,undefined,radius,undefined,undefined,brittle,3);
   for(const victim of this.nearby(point,radius,BUILD_LIMITS.maxAreaTargets,undefined,t)){
    if(!this.strike(victim,protocol(brittle,'area'),cause,`${id}:brittle:${victim.id}`))continue;
    impact?.paid.add(victim.id);
    if(this.h.targets().some(live=>live.id===victim.id&&live.health>0))this.freeze(victim,protocol(brittle,'freeze'));
   }
  }
  if(burning&&this.has(meteor)){
   const radius=protocol(meteor,'radius');
   this.h.combat.recordProtocolTrigger(meteor,point);this.h.explosion?.(point.x,point.y,radius);
   this.h.effect('combustion',point.x,point.y,undefined,undefined,radius,undefined,Math.atan2(inward.y,inward.x),meteor,3);
   for(const victim of this.nearby(point,radius,BUILD_LIMITS.maxAreaTargets,undefined,t)){
    const hit=`${id}:meteor:${victim.id}`;
    this.strike(victim,protocol(meteor,'area'),cause,hit,'boon',()=>this.h.ignite(victim,cause,hit,false));
   }
   this.cinder(point,cause,`${id}:meteor-pool`,protocol(meteor,'count'),t,false,undefined,meteor,3);
  }
  if(kind==='wall'&&this.has(ground)){
   const victims=this.nearby(point,protocol(ground,'radius'),protocol(ground,'targets'),undefined,t);
   if(victims.length&&this.ready(ground,protocol(ground,'cooldown'))){
    let triggered=false,stacks=0;
    for(const victim of victims){
     const hit=`${id}:ground:${victim.id}`;
     if(!this.strike(victim,protocol(ground,'direct'),cause,hit))continue;
     arcPaid?.add(victim.id);triggered=true;this.h.effect('arc',point.x,point.y,victim.x,victim.y,undefined,undefined,undefined,ground,3,{stacks:++stacks});this.shock(victim,protocol(ground,'shock'),cause,hit,'crosslink');
    }
    if(triggered)this.h.combat.recordProtocolTrigger(ground,point);
   }
  }
  if(kind==='body')this.resonantArea('short-circuit',point,t,cause,id,undefined,undefined,arcPaid);
  const parent=this.demolitionChains.get(cause.chainId);
  if(kind==='wall'&&this.has(demo)&&parent!==false&&this.charges.length<protocol(demo,'count')){
   if(parent)this.demolitionChains.set(cause.chainId,false);
   this.h.combat.recordProtocolTrigger(demo,point);
   const delay=protocol(demo,'delay');
   this.charges.push({point:{...point},anchor:{x:t.x,y:t.y},inward,at:this.time+delay,canReplant:parent===undefined});
   this.h.effect('charge',point.x,point.y,undefined,undefined,protocol(demo,'radius'),delay,undefined,demo,4);
  }
 }
 stagger(t:MutationTarget,duration=350){this.staggers.set(t.id,Math.max(this.staggers.get(t.id)??0,this.time+duration));}
 /** The resisted-control time a stagger actually adds beyond what the target already had. */
 extendStagger(t:MutationTarget,duration:number){const before=Math.max(this.time,this.staggers.get(t.id)??0);this.stagger(t,duration);return Math.max(0,(this.staggers.get(t.id)??0)-before);}
 reachedChill(t:MutationTarget,before:number){
  if(before>=3||this.h.stacks(t.id)<3||!this.has('cryogenic')||!this.ready(`zero:${t.id}`,this.v('cryogenic','cooldown')))return;
  this.freeze(t,this.v('cryogenic','freeze'),'cryogenic');this.h.effect('frost',t.x,t.y,undefined,undefined,undefined,undefined,undefined,'cryogenic',2,{stacks:3});
 }
 checkThermalShock(t:MutationTarget,cause:BuildCause,id:string):boolean{
  if(cause.depth>BUILD_LIMITS.maxDepth||!this.has('thermal-shock')||this.h.stacks(t.id)<=0||!this.h.burning(t.id)||!this.ready(`thermal:${t.id}`,protocol('thermal-shock','cooldown')))return false;
  this.h.combat.recordProtocolTrigger('thermal-shock',t);this.shatter(t);
  this.h.clearChill(t.id,cause.chainId);this.h.clearBurn(t.id);
  this.blast(t,protocol('thermal-shock','area'),protocol('thermal-shock','radius'),protocol('thermal-shock','targets'),cause,`${id}:thermal`,'shatter',undefined,protocol('thermal-shock','push'),false,undefined,'thermal-shock',3);
  const steamR=protocol('thermal-shock','steamRadius'),steamDur=protocol('thermal-shock','steamDuration');
  if(this.steamClouds.length>=2)this.steamClouds.shift();
  this.steamClouds.push({x:t.x,y:t.y,anchor:{x:t.x,y:t.y},until:this.time+steamDur,next:this.time+protocol('thermal-shock','steamInterval'),cause,id:`${id}:thermal-steam`,radius:steamR,tick:protocol('thermal-shock','steamTick'),interval:protocol('thermal-shock','steamInterval')});
  this.h.evolution.steam(t,steamR,steamDur);
  return true;
 }
 /** `fell`: the enemy was burning when the dash met it and an earlier effect of the same dash killed it. */
 tryCombustion(t:MutationTarget,shotId:string,cause:BuildCause,fell=false,trigger:'dash'|'shot'='dash',entryBurn=false):boolean{
  const card='combustion',form=this.form(card);
  if(form&&(t.arrivalProtected||(form==='a'?(trigger!=='dash'||!entryBurn):trigger!=='shot')))return false;
  if(!this.has('combustion')||!fell&&!this.h.burning(t.id)||!this.ready('combustion',(form?this.n(card,'cooldown'):this.v('combustion','cooldown')))||!this.first('combustion',shotId))return false;
  this.h.clearBurn(t.id);
  if(form){
   const r=this.n(card,'radius'),dmg=this.scaled(card,'damage'),push=this.n(card,'push');
   const pl=this.h.player(),shotAngle=Math.atan2(t.y-pl.y,t.x-pl.x);
   this.h.effect('combustion',t.x,t.y,form==='b'?pl.x:undefined,form==='b'?pl.y:undefined,r,undefined,shotAngle,card,2,{form});
   for(const v of this.nearby(t,r,this.n(card,'targets'))){
    const hit=`${shotId}:combustion:${v.id}`;
    const paid=this.strike(v,dmg,cause,hit,'boon',form==='a'?()=>this.h.ignite(v,cause,hit,false):undefined);
    if(push>0&&paid){const dx=v.x-t.x,dy=v.y-t.y,d=Math.hypot(dx,dy)||1;this.h.push(v,dx/d*push,dy/d*push,cause,`${hit}:push`);}
   }
   if(form==='b'&&(t.resistant||t.immovable)&&this.h.targets().some(live=>live.id===t.id&&live.health>0))
    this.h.ignite(t,cause,`${shotId}:smolder`,false,false,true,undefined,750);
   return true;
  }
  this.blast(t,this.v('combustion','area'),this.v('combustion','radius'),this.v('combustion','targets'),cause,`${shotId}:combustion`,'combustion',undefined,150,false,undefined,'combustion',2);
  return true;
 }
 frozen(id:number){return (this.roots.get(id)??0)>this.time;}
 shocked(id:number){return (this.shocks.get(id)??0)>this.time;}
 staggered(id:number){return (this.staggers.get(id)??0)>this.time;}
 controlResisted(id:number){return (this.staggers.get(id)??0)>this.time||this.shocked(id);}
 poisoned(_id:number){return false;}
 wakeApplied(t:MutationTarget,otherSlow:number){
  if(!this.form('glacial-wake')||t.arrivalProtected||t.immovable||otherSlow<=this.fieldSlow||this.slow(t,true)<=this.fieldSlow)return;
  const patch=this.fields.find(f=>f.until>this.time&&Math.hypot(f.x-t.x,f.y-t.y)<=this.fieldRadius&&this.h.visible(f,t));
  if(patch&&!patch.paid){patch.paid=true;this.h.worked?.('glacial-wake',t.x,t.y,'Slowed');}
 }
 slow(t:MutationTarget,noField=false){if(!t.immovable&&!t.resistant&&(this.frozen(t.id)||this.shocked(t.id)))return 0;const control=(this.staggers.get(t.id)??0)>this.time||this.shocked(t.id)?.65:1;return Math.min(control,!noField&&(!t.arrivalProtected||!this.form('glacial-wake'))&&this.fields.some(f=>f.until>this.time&&Math.hypot(f.x-t.x,f.y-t.y)<=this.fieldRadius&&this.h.visible(f,t))?this.fieldSlow:1);}

 hit(shot:string,weapon:BuildWeapon,t:MutationTarget,direction:Point,before:{chill:number;burn:boolean},projectileContact=true,weaponHit=true,incoming=direction,direct?:{entryBurn:boolean;distance:number},lethalDirection?:Point){
  const cause={chainId:shot,depth:1},id=`${shot}:element:${t.id}`;
  this.lastHitDir.set(t.id,direction);
  if(this.form('fragmentation'))this.fragmentationDirection.set(t.id,{shot,direction:lethalDirection??direction});
  let thermal=false,combusted=false;
  if(before.chill&&this.h.stacks(t.id)>0&&before.burn){
   thermal=this.checkThermalShock(t,cause,id);
  }
  if(!thermal&&before.burn&&this.shocked(t.id))this.liveFuseChain(t,cause,id,t.id);
  const distToPlayer=Math.hypot(this.h.player().x-t.x,this.h.player().y-t.y);
  const combustion=this.form('combustion');
  if(!thermal&&combustion==='b'&&direct?.entryBurn&&direct.distance>=this.n('combustion','minRange')){
   combusted=this.tryCombustion(t,shot,cause,false,'shot');
  }
  if(!combustion&&!thermal&&before.burn&&(distToPlayer<=this.v('combustion','range')||weapon==='shotgun'||weapon==='rocket')){
   combusted=this.tryCombustion(t,shot,cause,false,'shot');
  }
  const previous=this.lastWeapon.get(t.id);this.lastWeapon.set(t.id,weapon);
  if(!this.form('crossfire')&&this.has('crossfire')&&previous&&previous!==weapon&&this.ready(`cross:${t.id}`,this.v('crossfire','cooldown'))){this.strike(t,this.v('crossfire','direct'),cause,`${id}:cross`);this.stagger(t,this.v('crossfire','duration'));this.h.effect('arc',t.x,t.y,undefined,undefined,undefined,undefined,undefined,'crossfire',2);}
  if(projectileContact&&!t.arrivalProtected&&this.form('ricochet-rounds')==='b')this.handlingBounce(shot,t,t.id,incoming,weapon);
  if(this.has('ricochet-rounds')&&!this.form('ricochet-rounds')&&this.ready('ricochet',this.v('ricochet-rounds','cooldown'))){const other=this.nearby(t,this.v('ricochet-rounds','radius'),this.v('ricochet-rounds','targets'),t.id)[0];if(other){this.strike(other,this.v('ricochet-rounds','direct'),cause,`${id}:ricochet`);this.h.effect('impact',t.x,t.y,other.x,other.y);}}
  if(!thermal)this.reachedChill(t,before.chill);
  if(weaponHit&&!t.arrivalProtected&&before.chill&&this.form('ice-lance'))this.handlingLance(shot,t,incoming,cause,id);
  if(this.has('ice-lance')&&!this.form('ice-lance')&&before.chill&&this.ready('lance',this.v('ice-lance','cooldown'))&&this.first('lance',shot)){
   const len=Math.hypot(direction.x,direction.y)||1,ux=direction.x/len,uy=direction.y/len;
   const end={x:t.x+ux*this.v('ice-lance','length'),y:t.y+uy*this.v('ice-lance','length')};
   this.h.effect('frost',t.x,t.y,end.x,end.y,undefined,undefined,Math.atan2(uy,ux),'ice-lance',2);
   const pierced=this.h.targets().filter(other=>other.health>0&&other.id!==t.id&&segmentDistance(other,t,end)<=this.v('ice-lance','width')+other.radius&&this.h.visible(t,other))
    .sort((a,b)=>Math.hypot(a.x-t.x,a.y-t.y)-Math.hypot(b.x-t.x,b.y-t.y)||a.id-b.id).slice(0,this.v('ice-lance','targets'));
   for(const other of pierced){this.strike(other,this.v('ice-lance','direct'),cause,`${id}:lance:${other.id}`);this.h.chill(other,1,this.v('ice-lance','duration'),undefined,'ice-lance');}
  }
  if(this.has('arc-filament')){
   if(this.rod&&this.rod.until<=this.time)this.rod=null;
   const playerPos=this.h.player();
   if(this.rod&&this.rod.id!==t.id){
    const anchor=this.h.targets().find(x=>x.id===this.rod!.id&&x.health>0);
    if(anchor&&this.h.visible(t,anchor)){
     if(this.ready('rod',this.v('arc-filament','cooldown'))){
      this.h.effect('arc',t.x,t.y,anchor.x,anchor.y,undefined,undefined,undefined,'arc-filament',2);
      this.strike(t,this.v('arc-filament','direct'),cause,`${id}:rod-src`);
      this.strike(anchor,this.v('arc-filament','bolt'),cause,`${id}:rod-anchor`);this.shock(anchor,this.v('arc-filament','shock'),cause,`${id}:rod-anchor`,'primary',true);
      const lineTargets=this.h.targets().filter(other=>other.health>0&&other.id!==t.id&&other.id!==anchor.id&&segmentDistance(other,t,anchor)<=this.v('arc-filament','width')+other.radius&&this.h.visible(t,other))
       .sort((a,b)=>Math.hypot(a.x-t.x,a.y-t.y)-Math.hypot(b.x-t.x,b.y-t.y)||a.id-b.id).slice(0,this.v('arc-filament','targets'));
      for(let li=0;li<lineTargets.length;li++){const victim=lineTargets[li];this.strike(victim,this.v('arc-filament','bolt'),cause,`${id}:rod-line:${victim.id}`);this.shock(victim,this.v('arc-filament','shock'),cause,`${id}:rod-line:${victim.id}`,'primary',true);this.h.effect('arc',victim.x,victim.y,undefined,undefined,undefined,undefined,undefined,'arc-filament',1,{stacks:li+1});}
      if(this.has('ball-lightning')&&++this.rodBolts%this.v('ball-lightning','bolts')===0){
       const relay=this.form('ball-lightning')==='b';
       this.spawnOrb(relay?t:{x:(t.x+anchor.x)*.5,y:(t.y+anchor.y)*.5},cause,`${id}:orb:${this.rodBolts}`,true);
      }
      this.rod={id:t.id,until:this.time+this.v('arc-filament','duration'),hits:1,lastPos:{...playerPos},moved:0};
     }
    }else{
     this.rod={id:t.id,until:this.time+this.v('arc-filament','duration'),hits:1,lastPos:{...playerPos},moved:0};
     this.h.effect('charge',t.x,t.y,undefined,undefined,28,800,undefined,'arc-filament',1);
    }
   }else{
    if(!this.rod){
     this.h.effect('charge',t.x,t.y,undefined,undefined,28,800,undefined,'arc-filament',1);
     this.rod={id:t.id,until:this.time+this.v('arc-filament','duration'),hits:1,lastPos:{...playerPos},moved:0};
    } else {
     this.rod.until=this.time+this.v('arc-filament','duration');
     this.rod.moved+=Math.hypot(playerPos.x-this.rod.lastPos.x,playerPos.y-this.rod.lastPos.y);
     this.rod.lastPos.x=playerPos.x;this.rod.lastPos.y=playerPos.y;
     this.rod.hits++;
     // Ground Discharge: solo enemy LoS check (no second enemy visible from t).
     const alone=!this.h.targets().some(x=>x.health>0&&x.id!==t.id&&this.h.visible(t,x));
     if(alone&&this.rod.hits>=4&&this.rod.moved>=60&&this.ready('rod-ground',1200)){
      this.rod.hits=0;this.rod.moved=0;
      this.h.effect('arc',playerPos.x,playerPos.y,t.x,t.y,undefined,undefined,undefined,'arc-filament',2);
      this.strike(t,this.v('arc-filament','discharge'),cause,`${id}:rod-anchor`);
      this.shock(t,this.v('arc-filament','shock'),cause,`${id}:rod-anchor`,'primary',true);
      if(this.has('ball-lightning')&&++this.rodBolts%this.v('ball-lightning','bolts')===0){
       this.spawnOrb(t,cause,`${id}:orb:${this.rodBolts}`,true);
      }
     }
    }
   }
  }
  return {skipBurn:thermal||combusted};
 }
 private handlingLance(shot:string,t:MutationTarget,direction:Point,cause:BuildCause,id:string){
  const card='ice-lance',fan=this.form(card)==='a';
  if(this.once.has(`lance:${shot}`)||!this.ready('lance',this.n(card,'cooldown'))||!this.first('lance',shot))return;
  const len=Math.hypot(direction.x,direction.y)||1,ux=direction.x/len,uy=direction.y/len;
  const reach=this.n(card,fan?'reach':'length');
  const hits=this.nearby(t,fan?reach:Math.hypot(reach,this.n(card,'halfWidth')),this.n(card,'targets'),t.id,t,other=>{
   const dx=other.x-t.x,dy=other.y-t.y,forward=dx*ux+dy*uy;
   return !other.arrivalProtected&&(fan?forward>=Math.hypot(dx,dy)*Math.cos(this.n(card,'halfAngle')*Math.PI/180):
    forward>=0&&forward<=reach&&Math.abs(dx*uy-dy*ux)<=this.n(card,'halfWidth'));
  });
  const power=this.h.combat.potency(card);
  const form=this.form(card);
  const ang=Math.atan2(uy,ux);
  const stacks=this.n(card,'stacks')??1;
  for(const other of hits)if(this.strike(other,this.n(card,'damage')*power,cause,`${id}:lance:${other.id}`)){
   this.h.chill(other,Math.min(3,this.h.stacks(other.id)+stacks),this.n(card,'chill')*power,undefined,card);
   this.h.effect('frost',t.x,t.y,other.x,other.y,undefined,undefined,ang,card,2,{form});
  }
 }
 private handlingBounce(shot:string,point:Point,exclude?:number,direction?:Point,_weapon?:BuildWeapon,normal?:Point){
  const card='ricochet-rounds',form=this.form(card),key=`handling-bounce:${shot}`;
  if(this.once.has(key)||(this.cooldowns.get('ricochet')??0)>this.time)return;
  const victim=this.nearby(point,this.n(card,'range'),1,exclude,point,t=>{
   if(t.arrivalProtected)return false;
   if(!direction||form==='a')return true;
   const dx=t.x-point.x,dy=t.y-point.y,d=Math.hypot(dx,dy),dirLen=Math.hypot(direction.x,direction.y);
   if(!d||!dirLen)return false;
   const cos=(dx*direction.x+dy*direction.y)/(d*dirLen);
   // Edge Bounce (B): lateral 45°–105° band.
   return cos<=Math.cos(this.n(card,'minAngle')*Math.PI/180)&&cos>=Math.cos(this.n(card,'maxAngle')*Math.PI/180);
  })[0];
  const cause={chainId:shot,depth:1};
  if(victim&&this.strike(victim,this.n(card,'damage')*this.h.combat.potency(card),cause,`${shot}:wallbounce`)){
   this.first('handling-bounce',shot);this.ready('ricochet',this.n(card,'cooldown'));
   this.h.effect('impact',point.x,point.y,victim.x,victim.y,undefined,undefined,form==='a'&&normal?Math.atan2(normal.y,normal.x):Math.atan2(victim.y-point.y,victim.x-point.x),card,2,form?{form}:undefined);
   if(form==='a'){
    const push=this.n(card,'push');
    if(push>0){const dx=victim.x-point.x,dy=victim.y-point.y,d=Math.hypot(dx,dy)||1;this.h.push(victim,dx/d*push,dy/d*push,cause,`${shot}:wallbounce-push`);}
    // Inherit weapon Core status on Wall Bank!
    if(this.has('cryogenic'))this.h.chill(victim,Math.min(3,this.h.stacks(victim.id)+1),this.v('cryogenic','duration'),cause,'cryogenic');
    if(this.has('incendiary'))this.h.ignite(victim,cause,`${shot}:wallbounce-burn`,true,false,false);
    if(this.has('arc-filament'))this.shock(victim,this.v('arc-filament','shock'),cause,`${shot}:wallbounce-shock`,'primary',true);
   }
   return victim;
  }
 }
 wallBounce(shotId:string,point:Point,normal?:Point){
  const form=this.form('ricochet-rounds');
  if(form)return form==='a' ? this.handlingBounce(shotId,point,undefined,undefined,undefined,normal) : undefined;
  if(!this.has('ricochet-rounds')||!this.first('wallbounce',shotId))return;
  const other=this.nearby(point,this.v('ricochet-rounds','radius'),this.v('ricochet-rounds','targets'))[0];
  if(other){this.strike(other,this.v('ricochet-rounds','direct'),{chainId:shotId,depth:1},`${shotId}:wallbounce`);this.h.effect('impact',point.x,point.y,other.x,other.y,undefined,undefined,normal?Math.atan2(normal.y,normal.x):Math.atan2(other.y-point.y,other.x-point.x),'ricochet-rounds',2);}
 }
 crossfirePrimary(shot:string,t:MutationTarget,weapon:BuildWeapon,swap:number){
  const cause={chainId:shot,depth:1},id=`${shot}:element:${t.id}`;
  const card='crossfire',form=this.form(card);
  if(!this.first('cross-primary',cause.chainId))return;
  const previous=this.crossfirePrimer;
  this.crossfirePrimer={id:t.id,x:t.x,y:t.y,weapon,swap,until:this.time+this.n(card,'window')};
  if(!previous||previous.until<this.time||previous.swap>=swap||previous.weapon===weapon)return;
  const valid=form==='a'?previous.id===t.id:
   previous.id!==t.id&&Math.hypot(t.x-previous.x,t.y-previous.y)<=this.n(card,'range');
  if(valid&&this.h.targets().some(live=>live.id===t.id&&live.health>0)&&(this.cooldowns.get(card)??0)<=this.time&&
   this.strike(t,this.scaled(card,'damage'),cause,`${id}:cross`)){
   this.ready(card,this.n(card,'cooldown'));
   const shockMs=this.n(card,'shock');
   this.stagger(t,this.scaled(card,'stagger'));
   this.shock(t,shockMs,cause,`${id}:cross`,'primary',true);
   if(form==='a'){
    this.h.stripArmor?.(t.id,this.n(card,'strip'));
    this.h.effect('arc',t.x,t.y,undefined,undefined,undefined,undefined,undefined,card,2,{form:'a'});
   }else{
    const first=this.h.targets().find(live=>live.id===previous.id&&live.health>0);
    if(first){
     this.strike(first,this.scaled(card,'arc'),cause,`${id}:cross-arc`);
     this.shock(first,shockMs,cause,`${id}:cross-arc`,'primary',true);
     this.h.effect('arc',t.x,t.y,first.x,first.y,undefined,undefined,undefined,card,2,{form:'b'});
    }else this.h.effect('arc',previous.x,previous.y,t.x,t.y,undefined,undefined,undefined,card,2,{form:'b'});
   }
  }
 }
 checkShotSegment(from:Point,to:Point,clipped=false){
  const form=this.form('ball-lightning');
  if(form==='b'||(form==='a')!==clipped)return;
  if(!this.orbs.length)return;
  for(let i=this.orbs.length-1;i>=0;i--)if(form?this.sweptEntry(this.orbs[i],from,to,this.n('ball-lightning','shotRange'))!==null:segmentDistance(this.orbs[i],from,to)<=32){const[orb]=this.orbs.splice(i,1);this.detonateOrb(orb);}
 }
 private sweptEntry(point:Point,from:Point,to:Point,r:number){
  const x=to.x-from.x,y=to.y-from.y,dx=from.x-point.x,dy=from.y-point.y;
  const a=x*x+y*y,c=dx*dx+dy*dy-r*r,b=dx*x+dy*y,disc=b*b-a*c;
  const entry=c<=0?0:a&&disc>=0?(-b-Math.sqrt(disc))/a:-1;
  if(entry<0||entry>1)return null;
  const u=a?Math.max(entry,Math.min(1,-b/a)):0;
  return this.h.visible({x:from.x+x*u,y:from.y+y*u},point)?entry:null;
 }
 dashSegment(from:Point,to:Point){
  if(this.form('ball-lightning')==='b'){
   for(const orb of [...this.orbs]){
    if(this.sweptEntry(orb,from,to,this.n('ball-lightning','dashRange'))===null)continue;
    this.orbs.splice(this.orbs.indexOf(orb),1);this.detonateOrb(orb);
    this.h.stationEvent?.({kind:'dash-relay',at:orb,action:orb.id});
   }
  }
  if(this.form('volatile-remains')!=='b'||this.fuseSpent)return;
  let first:Fuse|undefined,at=Infinity;
  for(const fuse of this.fuses){
   if(fuse.dash===this.fuseDash||fuse.at<=this.time)continue;
   const entry=this.sweptEntry(fuse,from,to,this.n('volatile-remains','trigger'));
   if(entry!==null&&entry<at){first=fuse;at=entry;}
  }
  if(first){
   this.h.effect('burn',from.x,from.y,first.x,first.y,undefined,220,undefined,'volatile-remains',2,{form:'b'});
   this.fuseSpent=true;this.fuses.splice(this.fuses.indexOf(first),1);this.detonateFuse(first);
  }
 }
 private plantHandlingMine(p:Point,angle=0){
  const card='aftershock',form=this.form(card),arm=this.n(card,'arm'),live=this.n(card,'live'),trigger=this.n(card,'trigger');
  if(!this.ready('mine-placement',this.n(card,'placementGap')))return;
  if(this.mines.length>=this.n(card,'cap'))this.mines.shift();
  const id=this.h.combat.nextMutationEventId('mine');
  this.mines.push({...p,armAt:this.time+arm,until:this.time+arm+live,cause:{chainId:id,depth:1},id,angle});
  this.h.effect('field',p.x,p.y,undefined,undefined,trigger,live,angle,card,1,form?{form}:undefined);
  this.h.effect('charge',p.x,p.y,undefined,undefined,trigger,arm,angle,card,1,form?{form}:undefined);
 }
 private detonateFuse(fuse:Fuse){
  const card='volatile-remains',form=this.form(card);
  const r=this.n(card,'radius'),dmg=this.scaled(card,'damage'),push=this.n(card,'launch');
  this.h.effect('combustion',fuse.x,fuse.y,undefined,undefined,r,undefined,undefined,card,2,form?{form}:undefined);
  for(const t of this.nearby(fuse,r,this.n(card,'targets'))){
   const hit=`${fuse.id}:${t.id}`;
   const paid=this.strike(t,dmg,fuse.cause,hit,'boon');
   if(paid){
    if(this.h.targets().some(live=>live.id===t.id&&live.health>0))this.h.ignite(t,fuse.cause,`${hit}:burn`,true,false,false,undefined,1500);
    if(push>0){const dx=t.x-fuse.x,dy=t.y-fuse.y,d=Math.hypot(dx,dy)||1;this.h.push(t,dx/d*push,dy/d*push,fuse.cause,`${hit}:push`);}
   }
  }
 }
 onDash(start:Point,end?:Point){
  if(this.form('volatile-remains')==='b'){this.fuseDash++;this.fuseSpent=false;}
  this.carriedCharge=undefined;
  // Every shocked enemy in range, nearest first: the dash may touch the nearer ones and leave a farther one behind.
  this.returnSeeds=this.has('return-stroke')?this.nearby(start,protocol('return-stroke','seed'),Infinity,undefined,start,t=>this.shocked(t.id))
   .map(t=>({id:t.id,x:t.x,y:t.y})):[];
  const dashAngle=end?Math.atan2(end.y-start.y,end.x-start.x):undefined;
  if(this.has('glacial-wake')&&this.form('glacial-wake')!=='b')this.addFrostField(start,dashAngle);
  if(this.form('aftershock')==='a')this.plantHandlingMine(start,dashAngle??0);
  if(this.has('aftershock')&&!this.form('aftershock')){
   if(this.mines.length>=this.v('aftershock','count'))this.mines.shift();
   const id=this.h.combat.nextMutationEventId('mine');
   this.mines.push({x:start.x,y:start.y,armAt:this.time+this.v('aftershock','arm'),until:this.time+this.v('aftershock','arm')+this.v('aftershock','duration'),cause:{chainId:id,depth:1},id,angle:dashAngle??0});
   this.h.effect('field',start.x,start.y,undefined,undefined,this.v('aftershock','trigger'),this.v('aftershock','duration'),dashAngle??0,'aftershock',1);
   this.h.effect('charge',start.x,start.y,undefined,undefined,this.v('aftershock','trigger'),this.v('aftershock','arm'),dashAngle??0,'aftershock',1);
  }
 }
 private handlingFragments(t:MutationTarget,ux:number,uy:number,cause:BuildCause,id:string,burning=false){
  const card='fragmentation',form=this.form(card),side=form==='b',ax=side?-uy:ux,ay=side?ux:uy;
  const minDot=Math.cos(this.n(card,'halfAngle')*Math.PI/180);
  const along=(other:Point)=>(other.x-t.x)*ax+(other.y-t.y)*ay;
  const victims=this.nearby(t,this.n(card,'reach'),this.n(card,'targets'),t.id,t,other=>{
   const dot=along(other);return (side?Math.abs(dot):dot)>=(Math.hypot(other.x-t.x,other.y-t.y)||1)*minDot;
  });
  if(victims.length)this.h.effect('combustion',t.x,t.y,undefined,undefined,this.n(card,'reach'),undefined,Math.atan2(uy,ux),card,2,form?{form}:undefined);
  const dmg=this.scaled(card,'damage')*(burning?1.3:1);
  for(const victim of victims)if(this.strike(victim,dmg,cause,`${id}:frag:${victim.id}`)){
   this.h.effect(burning?'burn':'impact',t.x,t.y,victim.x,victim.y,undefined,undefined,Math.atan2(uy,ux),card,1,form?{form}:undefined);
   if(burning&&this.h.targets().some(live=>live.id===victim.id&&live.health>0))this.h.ignite(victim,cause,`${id}:frag-burn:${victim.id}`,true,false,false,undefined,1500);
   const shove=this.n(card,'push')*(side&&along(victim)<0?-1:1);
   this.h.push(victim,ax*shove,ay*shove,cause,`${id}:frag-push:${victim.id}`);
  }
 }
 kill(t:MutationTarget,source:'direct'|'secondary',cause:BuildCause){
  const next={chainId:cause.chainId,depth:cause.depth+1},id=`${cause.chainId}:death:${t.id}`;
  const wasBurning=this.h.burning(t.id);
  const fuse=this.form('volatile-remains');
  if(fuse&&next.depth<=BUILD_LIMITS.maxDepth){
   const card='volatile-remains',delay=this.n(card,fuse==='a'?'delay':'life');
   if(this.fuses.length>=this.n(card,'charges'))this.fuses.shift();
   this.fuses.push({x:t.x,y:t.y,at:this.time+delay,cause:next,id:`${id}:${card}`,dash:this.fuseDash});
   this.h.effect('charge',t.x,t.y,undefined,undefined,this.n(card,'radius'),delay,undefined,card,2,{form:fuse});
  }
  if(source==='direct'&&this.has('fragmentation')&&this.first('frag',cause.chainId)){
   const form=this.form('fragmentation'), lethal=this.fragmentationDirection.get(t.id);
   const raw=(form?(lethal?.shot===cause.chainId?lethal.direction:undefined):this.lastHitDir.get(t.id))??{x:t.x-this.h.player().x,y:t.y-this.h.player().y};
   const len=Math.hypot(raw.x,raw.y)||1,ux=raw.x/len,uy=raw.y/len;
   if(form)this.handlingFragments(t,ux,uy,next,id,wasBurning);
   else {
    const radius=this.v('fragmentation','radius');
    const cone=this.nearby(t,radius,this.v('fragmentation','targets'),t.id).filter(other=>{const dx=other.x-t.x,dy=other.y-t.y,d=Math.hypot(dx,dy)||1;return(dx*ux+dy*uy)/d>=FRAGMENTATION_MIN_DOT;});
    if(cone.length){this.h.effect('impact',t.x,t.y,undefined,undefined,radius,undefined,Math.atan2(uy,ux),'fragmentation',2);const dmg=this.v('fragmentation','area')*(wasBurning?1.3:1);for(const victim of cone){this.strike(victim,dmg,next,`${id}:frag:${victim.id}`);if(wasBurning)this.h.ignite(victim,next,`${id}:frag-burn:${victim.id}`,true,false,false,undefined,1500);this.h.push(victim,ux*140,uy*140,next,`${id}:frag-push:${victim.id}`);}}
   }
  }
  this.fragmentationDirection.delete(t.id);
  if(this.has('incendiary')&&wasBurning&&next.depth<=3&&this.first('cinder',cause.chainId)){
   const poolRadius=this.v('incendiary','poolRadius');
   const pool=this.cinderPools.find(p=>p.until>this.time&&Math.hypot(t.x-p.x,t.y-p.y)<=(p.radius??poolRadius)+t.radius);
   if(pool&&this.ready('incendiary-flare',750)){
    const flareR=this.v('incendiary','flareRadius'),flareDmg=this.v('incendiary','flare');
    this.h.effect('combustion',pool.x,pool.y,undefined,undefined,flareR,undefined,undefined,'incendiary',1);
    for(const victim of this.nearby(pool,flareR,6,t.id))this.strike(victim,flareDmg,next,`${id}:incendiary-flare:${victim.id}`);
   }
   this.cinder(t,next,`${id}:cinder`);
  }
  if(wasBurning)this.advanceFirestorm(t,2,next,`${id}:burn-kill`);
  if(this.has('glacial-wake')&&!this.form('glacial-wake')&&this.h.stacks(t.id)>0&&this.first('wake',cause.chainId))this.addFrostField(t);
  // EvolutionRuntime.kill already handled the shatter wave for this death.
  if(this.frozen(t.id)){this.zeroKelvin(t);this.resonantArea('flashover',t,t,next,id,t.id);}
  else if(this.justThawed(t.id,cause.chainId))this.resonantArea('flashover',t,t,next,id,t.id);
  this.thawed.delete(t.id);
  if(this.rod?.id===t.id)this.rod=null;
  this.roots.delete(t.id);this.shocks.delete(t.id);this.gridShocks.delete(t.id);this.staggers.delete(t.id);this.lastWeapon.delete(t.id);this.lastHitDir.delete(t.id);
 }
 reload(_player:Point){}
 hardControlUntil(t:MutationTarget){return t.resistant||t.immovable?0:Math.max(this.roots.get(t.id)??0,this.shocks.get(t.id)??0);}
 controlThrough(t:MutationTarget, threshold:number){
  let until=this.hardControlUntil(t);
  if(this.fieldSlow<=threshold)for(const field of this.fields)
   if(field.until>until&&Math.hypot(field.x-t.x,field.y-t.y)<=this.fieldRadius&&this.h.visible(field,t))until=field.until;
  return until;
 }
 supportPulse(targets:readonly MutationTarget[],at:Point,direction:Point,freeze:number,chill:number,launch:number){
  const chain=this.h.combat.nextMutationEventId('absorber'),cause={chainId:chain,depth:1};
  const counts=[0,0,0], labels=['Froze','Staggered','Chilled'];
  const pushedTargets:MutationTarget[]=[];
  let control=0;
  let first:MutationTarget|undefined;
  for(const t of targets){
   const chilled=this.h.chill(t,Math.min(3,this.h.stacks(t.id)+1),chill);
   if(!this.h.targets().some(live=>live.id===t.id&&live.health>0))continue;
   const resistant=t.immovable||t.resistant;
   const before=resistant?this.staggers.get(t.id)??0:this.hardControlUntil(t);
   this.freeze(t,freeze);
   const extended=Math.max(0,(resistant?this.staggers.get(t.id)??0:this.roots.get(t.id)??0)-Math.max(this.time,before));
   const d=Math.hypot(t.x-at.x,t.y-at.y);
   const pushed=this.h.push(t,(d?(t.x-at.x)/d:direction.x)*launch,(d?(t.y-at.y)/d:direction.y)*launch,cause,`${chain}:push:${t.id}`);
   if(extended){counts[resistant?1:0]++;control+=extended;}
   if(chilled)counts[2]++;
   if(pushed)pushedTargets.push(t);
   if(extended||chilled)first??=t;
  }
  const i=counts.findIndex(n=>n>0);
  return {payment:first?{at:first,outcome:`${labels[i]} ${counts[i]}`,control}:undefined,chain,pushedTargets};
 }
 hurt(armorBefore:number,armorAfter:number,player:Point){
  const chain=this.h.combat.nextMutationEventId('defense'),cause={chainId:chain,depth:1};
  const absorbed=Math.max(0,armorBefore-armorAfter);
  if(this.has('shock-absorber')&&!handlingOf(this.h.combat.build,'shock-absorber')&&((armorBefore>0&&armorAfter===0)||absorbed>=this.v('shock-absorber','threshold'))&&this.ready('absorber',this.v('shock-absorber','cooldown'))){
   let reached=0;
   for(const t of this.nearby(player,this.v('shock-absorber','radius'),this.v('shock-absorber','targets'))){
    reached++;this.h.chill(t,1,this.v('shock-absorber','duration'));this.freeze(t,this.v('shock-absorber','freeze'));
    const dx=t.x-player.x,dy=t.y-player.y,d=Math.hypot(dx,dy)||1;
    this.h.push(t,dx/d*220,dy/d*220,cause,`${chain}:push:${t.id}`);
   }
   this.h.effect('shatter',player.x,player.y,undefined,undefined,this.v('shock-absorber','radius'),undefined,undefined,'shock-absorber',2);
   if(reached)this.h.worked?.('shock-absorber',player.x,player.y);
  }
 }
 update(deltaMs:number){
  this.time+=Math.min(100,deltaMs);
  while(this.fuses.length&&this.fuses[0].at<=this.time){
   const fuse=this.fuses.shift()!;
   if(this.form('volatile-remains')==='a')this.detonateFuse(fuse);
  }
  for(const [id,thaw] of this.thawed)if(this.time>thaw.until)this.thawed.delete(id);
  while(this.charges.length&&this.charges[0].at<=this.time){
   const charge=this.charges.shift()!,boon='demolition-protocol',radius=protocol(boon,'radius'),launch=protocol(boon,'launch');
   const id=this.h.combat.nextMutationEventId(boon),cause={chainId:id,depth:0};
   this.demolitionChains.set(id,charge.canReplant);
   const inwardAngle=Math.atan2(charge.inward.y,charge.inward.x);
   this.h.effect('blast',charge.point.x,charge.point.y,charge.point.x+charge.inward.x*radius,charge.point.y+charge.inward.y*radius,radius,720,inwardAngle,boon,4);
   this.h.explosion?.(charge.point.x,charge.point.y,radius,'demolition-protocol');
   for(const victim of this.nearby(charge.point,radius,BUILD_LIMITS.maxAreaTargets,undefined,charge.anchor)){
    if(!this.strike(victim,protocol(boon,'area'),cause,`${id}:${victim.id}`))continue;
    const dx=victim.x-charge.point.x,dy=victim.y-charge.point.y,len=Math.hypot(dx,dy)||1;
    const along=dx*charge.inward.x+dy*charge.inward.y;
    const direction=along>0?{x:dx/len,y:dy/len}:charge.inward;
    this.h.push(victim,direction.x*launch,direction.y*launch,cause,`${id}:push:${victim.id}`);
   }
  }
  const active=this.h.targets();
  if(this.rod&&(this.rod.until<=this.time||!active.some(t=>t.id===this.rod!.id&&t.health>0)))this.rod=null;
  this.cinderPools=this.cinderPools.filter(pool=>pool.until>this.time);
  // A tick's kill can open a pool and evict the oldest: walk the pools present now, newest first, and skip any evicted meanwhile.
  for(const pool of [...this.cinderPools].reverse()){
   if(pool.next<=this.time&&this.cinderPools.includes(pool)){
    pool.next+=this.v('incendiary','poolInterval');
    this.h.effect('burn',pool.x,pool.y,undefined,undefined,undefined,undefined,undefined,pool.firestorm?'firestorm':'incendiary',pool.firestorm?3:1); const damage=this.v('incendiary','poolTick'),radius=pool.radius??this.v('incendiary','poolRadius');
    for(const t of active)if(t.health>0&&Math.hypot(t.x-pool.x,t.y-pool.y)<=radius+t.radius&&this.h.visible(pool.anchor,t)){this.h.ignite(t,pool.cause,`${pool.id}:${t.id}`,true,pool.firestorm);this.tick(t,damage,pool.cause);}
   }
  }
  this.steamClouds=this.steamClouds.filter(cloud=>cloud.until>this.time);
  for(const cloud of [...this.steamClouds]){
   if(cloud.next<=this.time&&this.steamClouds.includes(cloud)){
    cloud.next+=cloud.interval;
    this.h.evolution.steam(cloud,cloud.radius,cloud.interval+60);
    for(const t of active)if(t.health>0&&!t.arrivalProtected&&Math.hypot(t.x-cloud.x,t.y-cloud.y)<=cloud.radius+t.radius&&this.h.visible(cloud.anchor,t)){
     this.strike(t,cloud.tick,cloud.cause,`${cloud.id}:${Math.round(this.time)}:thermal-shock:${t.id}`,'boon');
     this.h.chill(t,Math.min(3,this.h.stacks(t.id)+1),this.v('cryogenic','duration'),cloud.cause);
    }
   }
  }
  for(let i=this.mines.length-1;i>=0;i--){
   const mine=this.mines[i];
   if(mine.until<=this.time){this.mines.splice(i,1);continue;}
   const card='aftershock',form=this.form(card);
   const trigger=form?this.n(card,'trigger'):this.v(card,'trigger');
   if(this.time>=mine.armAt&&(form?this.h.targets():active).some(t=>t.health>0&&(!form||!t.arrivalProtected)&&Math.hypot(t.x-mine.x,t.y-mine.y)<=trigger+t.radius&&this.h.visible(mine,t))){
    this.mines.splice(i,1);
    if(form){
     const r=this.n(card,'radius'),dmg=this.scaled(card,'damage'),push=this.n(card,'launch'),shockMs=this.n(card,'shock');
     this.h.effect('arc',mine.x,mine.y,undefined,undefined,r,undefined,mine.angle,card,2,{form});
     for(const t of this.nearby(mine,r,this.n(card,'targets'))){
      const paid=this.strike(t,dmg,mine.cause,`${mine.id}:${t.id}`,'boon');
      this.shock(t,shockMs,mine.cause,`${mine.id}:${t.id}`,'primary',true);
      if(paid&&push>0){const dx=t.x-mine.x,dy=t.y-mine.y,d=Math.hypot(dx,dy)||1;this.h.push(t,dx/d*push,dy/d*push,mine.cause,`${mine.id}:push:${t.id}`);}
     }
    }
    else this.blast(mine,this.v('aftershock','area'),this.v('aftershock','radius'),this.v('aftershock','targets'),mine.cause,mine.id,'arc',undefined,CONCUSSION_LAUNCH_SPEED,false,undefined,'aftershock',2);
   }
  }
  const player=this.h.player(),dashing=this.h.dashing?.()??false;
  for(let i=this.orbs.length-1;i>=0;i--){
   const orb=this.orbs[i];
   const relay=this.form('ball-lightning');
   if(orb.until<=this.time||(!relay&&dashing&&Math.hypot(player.x-orb.x,player.y-orb.y)<=85)){
    this.orbs.splice(i,1);if(!relay)this.detonateOrb(orb);continue;
   }
   if(orb.nextZap<=this.time){
    orb.nextZap+=this.v('ball-lightning','interval');
    const victim=this.nearby(orb,this.v('ball-lightning','zapRadius'),1)[0];
    if(victim){this.strike(victim,this.v('ball-lightning','direct'),orb.cause,`${orb.id}:zap`,'boon',undefined,relay?false:undefined);this.shock(victim,this.v('ball-lightning','shock'),orb.cause,`${orb.id}:zap`,'primary',true);this.h.effect('arc',orb.x,orb.y,victim.x,victim.y,undefined,undefined,undefined,'ball-lightning',1,relay?{form:relay}:undefined);}
   }
  }
  this.fields=this.fields.filter(f=>f.until>this.time);
  const wakeForm=this.form('glacial-wake');
  if(wakeForm&&this.fields.length){
   const interval=this.n('glacial-wake','interval'),frostDmg=this.scaled('glacial-wake','damage'),chillMs=this.v('cryogenic','duration');
   for(const field of this.fields){
    if(field.nextPulse!==undefined&&field.nextPulse<=this.time){
     field.nextPulse+=interval;
     const pulseId=this.h.combat.nextMutationEventId('wake'),cause={chainId:pulseId,depth:1};
     for(const t of active){
      if(t.health<=0||t.arrivalProtected||Math.hypot(t.x-field.x,t.y-field.y)>this.fieldRadius+t.radius||!this.h.visible(field,t))continue;
      const alreadyChilled=this.h.stacks(t.id)>0||this.frozen(t.id);
      this.h.chill(t,Math.min(3,this.h.stacks(t.id)+1),chillMs,undefined,'glacial-wake');
      if(alreadyChilled){this.strike(t,frostDmg,cause,`${pulseId}:glacial-wake:${t.id}`,'boon',undefined,'Frostbite');field.paid=true;}
     }
    }
   }
  }
  for(const controls of [this.roots,this.shocks,this.staggers])for(const[id,until]of controls)if(until<=this.time||!active.some(t=>t.id===id&&t.health>0))controls.delete(id);
 }
 reset(){this.crossfirePrimer=undefined;this.fuses=[];this.fuseDash=0;this.fuseSpent=false;this.returnSeeds=[];this.carriedCharge=undefined;this.thawed.clear();this.charges=[];this.demolitionChains.clear();this.burnTicks=0;this.time=0;this.cooldowns.clear();this.once.clear();this.roots.clear();this.shocks.clear();this.gridShocks.clear();this.staggers.clear();this.lastWeapon.clear();this.lastHitDir.clear();this.fragmentationDirection.clear();this.orbs=[];this.mines=[];this.fields=[];this.cinderPools=[];this.steamClouds=[];this.rod=null;this.rodBolts=0;this.gridShocksForOrb=0;this.orbSpawnReadyAt=0;}
 /** Only scalar snapshots cross the presentation boundary. Expired and displaced sites disappear immediately. */
 forEachBoonSite(visit:BoonSiteVisitor){
  for(const field of this.fields)if(field.until>this.time)
   visit('ice',field.x,field.y,this.fieldRadius,field.until-this.time,0);
  if(this.cinderPools.length){
   const defaultR=this.v('incendiary','poolRadius');
   for(const pool of this.cinderPools)if(pool.until>this.time)
    visit('cinder',pool.x,pool.y,pool.radius??defaultR,pool.until-this.time,0);
  }
  if(this.mines.length){
   const form=this.form('aftershock');
   const trigger=form?this.n('aftershock','trigger'):this.v('aftershock','trigger');
   for(const mine of this.mines)if(mine.until>this.time)
    visit('mine',mine.x,mine.y,trigger,mine.until-this.time,Math.max(0,mine.armAt-this.time),{form,angle:mine.angle});
  }
  if(this.orbs.length){
   const orbForm=this.form('ball-lightning');
   const orbRange=orbForm==='a'?this.n('ball-lightning','shotRange'):orbForm==='b'?this.n('ball-lightning','dashRange'):85;
   for(const orb of this.orbs)if(orb.until>this.time)visit('orb',orb.x,orb.y,orbRange,orb.until-this.time,0,orbForm?{form:orbForm}:undefined);
  }
  if(this.crossfirePrimer&&this.crossfirePrimer.until>this.time){
   const cfForm=this.form('crossfire');
   const live=this.h.targets().find(t=>t.id===this.crossfirePrimer!.id&&t.health>0);
   const px=live?live.x:this.crossfirePrimer.x,py=live?live.y:this.crossfirePrimer.y;
   visit('primer',px,py,cfForm==='b'?this.n('crossfire','range'):24,this.crossfirePrimer.until-this.time,this.n('crossfire','window'),cfForm?{form:cfForm}:undefined);
  }
  if(this.fuses.length){
   const fuseForm=this.form('volatile-remains');
   const fuseKind=fuseForm==='b'?'fuse-dash':'fuse-short';
   const fuseRadius=this.n('volatile-remains',fuseForm==='b'?'trigger':'radius');
   const fuseArm=this.n('volatile-remains',fuseForm==='b'?'life':'delay');
   for(const fuse of this.fuses)if(fuse.at>this.time)visit(fuseKind,fuse.x,fuse.y,fuseRadius,fuse.at-this.time,fuseArm);
  }
  for(const charge of this.charges)if(charge.at>this.time)visit('charge-demo',charge.point.x,charge.point.y,protocol('demolition-protocol','radius'),charge.at-this.time,500,{angle:Math.atan2(charge.inward.y,charge.inward.x)});
 }
 get liveOrbs(){return this.orbs.filter(orb=>orb.until>this.time).map(({x,y})=>({x,y}));}
 get liveDashFuses(){return this.fuses.filter(fuse=>fuse.at>this.time).map(({x,y})=>({x,y}));}
 get liveRod(){return this.rod&&this.rod.until>this.time?this.rod.id:undefined;}
 get counts(){return{charges:this.fuses.length+this.mines.length+this.orbs.length+this.charges.length,fields:this.fields.length,poison:0};}
}
