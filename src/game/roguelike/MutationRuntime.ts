import { ImpactChain, type ElementalImpact, type FlightVisitor, type ImpactContact, type ImpactElement } from './elementalImpact';
import { EvolutionRuntime, type SignatureSink } from './EvolutionRuntime';
import type { StationInput } from './stations/events';
import { WEAPON_BOONS } from './weaponCards';
import { isCryoChillProducer, STATION_LINK_TUNING } from './stations';
import type { CryoChillProducer } from './stations';
import {handlingOf, handlingNumber} from './handlingVariants';
import type {DamageCardKey} from '../abilities/RunStats';
import { boonStat } from './boonStats';
import {RIG_BURN_DAMAGE} from '../abilities/catalog';
import {ElementalRuntime,type BoonEffectSink,type BoonSiteVisitor} from './ElementalRuntime';
import type { CombatSystem } from '../combat/CombatSystem';
import { sweptCircle } from '../combat/enemyContact';
import { BUILD_LIMITS, familyBonuses, WALL_SLAM } from './builds';
import type { BuildCause, BuildCommand, BuildEvent, BuildWeapon } from './builds';
import { enemyMassFactor, enemyMassProfile, type EnemyMassProfile } from '../enemies/massProfiles';
import type { StandardEnemyId } from '../enemies/types';

export type MutationTarget = Readonly<{ id: number; x: number; y: number; radius: number; health: number; maxHealth?:number; immovable?:boolean; resistant?:boolean; guardian?:boolean; arrivalProtected?:true; family?: StandardEnemyId; elite?: boolean; champion?: 'warden' | 'matron'; fodder?: true }>;
export type MutationHost = Readonly<{
  stationEvent?: (event: StationInput) => void;
  targets: () => readonly MutationTarget[];
  player?:()=>{x:number;y:number};
  playerDashing?:()=>boolean;
  /** Apply damage and ordinary death rewards; do not report another mutation kill here. */
  damage: (id: number, amount: number, source?:'status'|'boon'|'weapon', card?:DamageCardKey, outcome?:string|false, initiator?:string) => Readonly<{ applied: boolean; died: boolean; damage: number }>;
  /** Move through the same collision/bounds solver used by ordinary enemies. */
  move: (id: number, dx: number, dy: number) => Readonly<{ blocked: boolean }>;
  /** Called immediately when a launch takes ownership of a live target so buffered knockback is cleared. */
  onLaunch?: (id: number) => void;
  /** Same collision solver for a corpse whose live entity was already removed. */
  moveCorpse: (target: MutationTarget, dx: number, dy: number) => Readonly<{ x: number; y: number; blocked: boolean }>;
  /** Persistent speed multiplier, 1 restores normal movement. */
  setSlow: (id: number, multiplier: number) => void;
  canAffect?:(from:Readonly<{x:number;y:number}>,to:Readonly<{x:number;y:number}>)=>boolean;
  signature?:SignatureSink;
  boonEffect?:BoonEffectSink;
  /** Health and armor a card gave back, for the room's credit line. */
  restored?:(card:import('./types').MutationId,amount:number)=>void;
  /** Presentation only: a card with no damage of its own just did its job at this point. */
  cardWorked?:(card:'shock-absorber'|'gravity-anchor'|'scavenger'|'glacial-wake'|'cryogenic'|'incendiary'|'breacher',x:number,y:number,outcome?:string)=>void;
  effect?: (x: number, y: number, radius: number, metaId?: string) => void;
  elementalImpact?: (at:Point,impact:ElementalImpact)=>void;
  impactEligible?: (target:MutationTarget)=>boolean;
  bodyHit?:(target:MutationTarget,angle:number,impulse:number)=>void;
  landed?:(target:MutationTarget,impulse:number)=>void;
  launchCollision?: (from: MutationTarget, target: MutationTarget, wall: boolean) => void;
  /** One presentation contact for an accepted wall collision, before its damage commands. */
  wallContact?: (from:MutationTarget,to:Point)=>WallContact;
  wallSlam?: (from:MutationTarget,to:Point,impulse:number,contact:WallContact)=>void;
  stripArmor?: (id:number,amount:number)=>number;
  onShock?: ()=>void;
  onDiagProc?: (key:string,damage:number)=>void;
}>;
type Point={x:number;y:number};
type WallContact=Point&{normal:Point};
/** Shared by the launches from one cast. Never used to resolve combat. */
export type GravityAnchorLaunch = { readonly kind: 'gravity-anchor'; readonly anchor: Readonly<Point>; reported: boolean };
// Grounded weapon finishing velocities (+20% lethal follow-through, no pinball catapults).
// At 32 u/m with per-family launchDrag (Crawler 9.0, Brute 15.5) and enemyMassFactor(kg):
// rifle 0.24m/0.02m, pistol 0.36m/0.03m, plasma 0.50m/0.04m, shotgun 0.92m/0.07m, rocket 2.38m/0.19m.
const finishingSpeed:Record<BuildWeapon,number>={rifle:68,pistol:105,plasma:145,shotgun:265,rocket:720};
const RAILBREAKER_MAX_SPEED=1520;
// Cap elemental carries after mass scaling so heavy bodies that used to
// reach the landing threshold can still release their charge on contact.
const RIFLE_CARRY_SPEED_LIMIT=540;
type Flight = {angle:number; speed:number; duration:number; age:number; weaponHit?:'live'|'lethal'};
type Launch = { flight?:Flight; ballistic?:boolean; carried?:ImpactElement|'chill'; released?:boolean; drag:number; x: number; y: number; cause: BuildCause; commandId: string; remainingMs: number; touched: Set<number>; ghost?: MutationTarget; owner?: GravityAnchorLaunch; producer?: string };
type ShotHit = { spread?: {x:number;y:number;count:number}; shotId: string; state: 'rejected' | 'hit' | 'bull-rush' };
const MAX_LAUNCH_SPEED=2400;
// A thrown body loses most of its remaining speed on deck contact. Keep
// the short skid in the swept solver so it can still reach a nearby wall.
const LANDING_SPEED_FRACTION = .32;

/** Engine-independent host for all nonterminal build commands. */
export class MutationRuntime {
  readonly #combat: CombatSystem;
  readonly #host: MutationHost;
  readonly #positions = new Map<number, MutationTarget>();
  readonly #chill = new Map<number, { stacks: number; expiresAt: number; cryo?: { producer: CryoChillProducer; until: number } }>();
  readonly #impactChains = new Map<string, ImpactChain>();
  readonly #launches = new Map<number, Launch>();
  readonly #killed = new Map<number, string | undefined>();
  readonly #bursts = new Map<number,{at:number;count:number}>();
  readonly #hits = new Map<string, ShotHit>();
  #pruneAt = 1000;
  readonly #commands: BuildCommand[] = [];
  readonly evolution:EvolutionRuntime;
  #elements:ElementalRuntime;
  #slow=new Map<number,number>();private secondaryBudget=new Map<string,number>();
  #executing = false;
  #time = 0;
  #breachHarvested = 0;
  #phaseDrained = 0;
  #surgeArmored = 0;
  #surgeUntil = 0;
  #surgeCooldownUntil = 0;
  #wallSlamKills = new Set<number>();
  #activeShot:string|undefined;
  #shotWeapons=new Map<string,BuildWeapon>();
  #fireSlowUntil = new Map<number, number>();
  #phaseSlowUntil = new Map<number, number>();
  #tarSlowUntil = new Map<number, number>();
  #clingingNapalmUntil = new Map<number, number>();
  #breachExposedUntil = new Map<number, number>();
  #brittleLatticeSpent = new Set<number>();
  #rifleChillReady = new Map<number, number>();
  #breacherShoveReady = new Map<number, number>();
  #bodyBreakReady = new Map<number, number>();
  #emberSplashReady = 0;
  #shotgunPellets = new Map<string, number>();
  #burns=new Map<number,{expiresAt:number;nextTick:number;ticks:number;applications:{expiresAt:number;tickDamage:number;command:BuildCommand;firestorm:boolean}[]}>();

  constructor(combat: CombatSystem, host: MutationHost) {
    this.#combat = combat;
    this.#host = host;
    this.evolution=new EvolutionRuntime({
      combat,player:host.player??(()=>({x:0,y:0})),targets:host.targets,
      visible:(a,b)=>host.canAffect?.(a,b)!==false,
      fx:(...args)=>host.signature?.(...args),
      status:(t,status,amount,producer)=>{
        const rig=producer && WEAPON_BOONS[producer].rig;
        this.applyAbilityStatus(t,status,amount,undefined,isCryoChillProducer(producer)?producer:undefined,
          true,rig==='pyro'||rig==='arc'?rig:undefined,producer);
      },
      breakIce:t=>{
        if(!this.#elements.frozen(t.id)||!host.targets().some(v=>v.id===t.id&&v.health>0))return;
        this.#elements.shatter(t);
        this.#removeChill(t.id);
        this.#elements.clearFreeze(t.id);
      },
      chilled:id=>this.#stacks(id)>0||this.#elements.frozen(id),
      frozen:id=>this.#elements.frozen(id),
      burning:id=>(this.#burns.get(id)?.expiresAt??0)>this.#time,
      strike:(t,amount,card,diagKey)=>{
        const id=combat.nextMutationEventId('evolution');
        try{this.#damage(t,amount,{type:'damage',targetId:String(t.id),amount,source:'secondary',cause:{chainId:id,depth:1},id,creditBoon:card},'boon',undefined,undefined,undefined,diagKey);}
        finally{this.secondaryBudget.delete(id);}
      },
      launch:(t,x,y,corpse)=>{
        // A direct kill already has the shot's vector and chain. Stampede adds
        // collision damage without replacing that trajectory with a second launch.
        if(corpse&&this.#launches.get(t.id)?.ballistic)return;
        const id=combat.nextMutationEventId('eject');
        if(corpse||host.targets().some(v=>v.id===t.id&&v.health>0))this.#startLaunch(t,x,y,{chainId:id,depth:1},id,750,corpse);
      },
    });
    this.#elements=new ElementalRuntime({combat,evolution:this.evolution,targets:host.targets,player:host.player??(()=>({x:0,y:0})),dashing:host.playerDashing,visible:(a,b)=>host.canAffect?.(a,b)!==false,
      spentImpact:(chain,id)=>this.#impactChains.get(chain)?.spent(id),
      stacks:id=>this.#stacks(id),burning:id=>(this.#burns.get(id)?.expiresAt??0)>this.#time,clearChill:(id,chain)=>{this.#removeChill(id);this.#elements.clearFreeze(id,chain);},clearBurn:id=>{if(this.#burns.delete(id))this.#consumedBurns.set(id,this.#time);},
      chill:(t,stacks,duration,cause,producer)=>{
        const before=this.#stacks(t.id),expiry=this.#chill.get(t.id)?.expiresAt??0;
        this.#addChill(t,stacks,duration,producer);
        const reactionCause=cause??{chainId:this.#combat.nextMutationEventId('chill-shock'),depth:1};
        if(cause)this.#elements.reachedChill(t,before);else this.#elements.checkThermalShock(t,reactionCause,`chill-shock:${t.id}`);
        if(stacks>0)this.#elements.chilled(t,reactionCause,`chill:${t.id}`);
        return this.#stacks(t.id)>before||(this.#chill.get(t.id)?.expiresAt??0)>Math.max(this.#time,expiry);
      },
      ignite:(t,cause,id,react=true,firestorm=false,resonantSpread=false,tick?:number,duration?:number)=>{const cmd:BuildCommand={type:'damage',targetId:String(t.id),amount:4,source:'secondary',id,cause};this.#ignite(t,cmd,tick,duration,firestorm,resonantSpread);if(react)this.#elements.checkThermalShock(t,cause,id);},
      stripArmor:host.stripArmor,
      onShock:host.onShock,
      stationEvent:host.stationEvent,
      explosion:host.effect,
      effect:(...args)=>host.boonEffect?.(...args),
      worked:(card,x,y,outcome)=>host.cardWorked?.(card,x,y,outcome),
      damage:(t,n,cause,id,source,beforeDamage,card,outcome)=>{try{return this.#damage(t,n,{type:'damage',targetId:String(t.id),amount:n,source:'secondary',cause,id},source,beforeDamage,card,outcome);}finally{if(source==='status')this.secondaryBudget.delete(cause.chainId);}},
      push:(t,x,y,cause,id)=>{
        const live=host.targets().find(target=>target.id===t.id&&target.health>0);
        return live?this.#startLaunch(live,x,y,cause,id,700):false;
      },
    });
  }

  #movementBuild:CombatSystem['build']|undefined;
  #chillSlow=.15;#phaseSlow=.6;
  #kindling=false;#kindlingInterval=2;#kindlingContact=70;#kindlingDamage=4;#kindlingDuration=1500;#burnInterval=250;
  #prepareMovement(){
    const build=this.#combat.build;if(this.#movementBuild===build)return;this.#movementBuild=build;
    this.#chillSlow=this.v('cryogenic','slow')/100;this.#phaseSlow=1-this.v('phase-drain','slow')/100;this.#elements.prepareMovement();
    this.#kindling=this.#combat.hasMutation('scavenger');
    this.#kindlingInterval=this.v('scavenger','interval');this.#kindlingContact=this.v('scavenger','contact');
    this.#kindlingDamage=this.v('scavenger','tick');this.#kindlingDuration=this.v('scavenger','duration');this.#burnInterval=this.v('incendiary','interval');
  }
  forEachBoonSite(visit:BoonSiteVisitor){this.#elements.forEachBoonSite(visit);}
  addCinderPool(p:Point,count=1){this.#elements.addCinderPool(p,count);}
  onFireZone(p:Point):boolean{return this.#elements.onFireZone(p);}
  onGlacialPatch(p:Point):boolean{return this.#elements.onGlacialPatch(p);}
  isBreachExposed(id:number):boolean{return (this.#breachExposedUntil.get(id)??0)>this.#time;}
  consumeBrittleLattice(id:number):boolean{
    if(!familyBonuses(this.#combat.build).cryo||!this.#elements.frozen(id)||this.#brittleLatticeSpent.has(id))return false;
    this.#brittleLatticeSpent.add(id);
    return true;
  }
  tarSlow(target:MutationTarget,durationMs=1200):void{
    this.#tarSlowUntil.set(target.id,this.#time+durationMs);
    this.#refreshSlow(target);
  }
  checkThermalShock(target:MutationTarget):boolean{
    const id=this.#combat.nextMutationEventId('flashfire-ts');
    return this.#elements.checkThermalShock(target,{chainId:id,depth:1},id);
  }
  burnDetonated(target:MutationTarget):void{
    const id=this.#combat.nextMutationEventId('burn-det');
    this.#elements.advanceFirestorm(target,2,{chainId:id,depth:1},id);
    this.evolution.fireWhirlFlareAt(target);
  }
  timeDebtFreeze(center:Point,radius:number,durationMs:number):void{
    for(const t of this.#host.targets()){
      if(t.health<=0||t.arrivalProtected||Math.hypot(t.x-center.x,t.y-center.y)>radius)continue;
      this.#elements.freeze(t,durationMs);
      this.#host.boonEffect?.('frost',t.x,t.y,undefined,undefined,undefined,undefined,undefined,'time-debt',3);
      this.#refreshSlow(t);
    }
  }
  get thunderheadCharge(){return this.evolution.thunderheadCharge;}
  get handlingCharges(){return {orbs:this.#elements.liveOrbs,fuses:this.form('volatile-remains')==='b'?this.#elements.liveDashFuses:[],rodId:this.#elements.liveRod};}
  private form(id:import('./handlingVariants').AmplifierId){return handlingOf(this.#combat.build,id);}
  private n(id:import('./handlingVariants').AmplifierId,key:string){return handlingNumber(this.#combat.build,id,key)!;}
  #focusBreak?: {target:number;time:number;count:number};
  get focusBreakMark(){
    const mark=this.#focusBreak;
    return mark&&this.#time>=this.#focusReadyAt?{target:mark.target,remainingMs:Math.max(0,mark.time+this.n('shattershot','streakGap')-this.#time)}:undefined;
  }
  #focusShots=new Set<string>();
  #focusReadyAt=0;
  #removeChill(id:number){
    this.#chill.delete(id);
    if(this.#focusBreak?.target===id)this.#focusBreak=undefined;
  }
  #advanceFocusStreak(target:MutationTarget,stacks:number):boolean {
    const old=this.#focusBreak;
    const count=stacks?(old?.target===target.id&&this.#time-old.time<=this.n('shattershot','streakGap')?old.count+1:1):0;
    const broke=count>=this.n('shattershot','streak');
    this.#focusBreak=broke||!count?undefined:{target:target.id,time:this.#time,count};
    return broke;
  }
  private v(id:import('./types').MutationId,key:string){return boonStat(this.#combat.build,id,key);}

  get protocolTriggers(): Readonly<Record<string,number>> {return this.#elements.protocolTriggers;}

  cryoWitness(id:number, horizonMs=0):CryoChillProducer|undefined {
    const chill=this.#chill.get(id);
    return chill?.cryo && chill.stacks>0 && chill.expiresAt>this.#time+horizonMs && chill.cryo.until>this.#time+horizonMs ? chill.cryo.producer : undefined;
  }

  /** Ability control shares weapon chill, elemental roots and ordinary burn reactions. */
  freezeForStation(target:MutationTarget,ms:number):boolean {
    if(target.resistant||target.immovable||target.arrivalProtected||this.#elements.frozen(target.id))return false;
    this.#elements.freeze(target,ms);
    this.#host.boonEffect?.('frost',target.x,target.y,undefined,undefined,undefined,undefined,undefined,'cold-storage',2);
    return this.#elements.frozen(target.id);
  }

  applyAbilityStatus(target:MutationTarget,kind:'chill'|'freeze'|'burn'|'shock',amount:number,burnDamage=RIG_BURN_DAMAGE, cryo?:CryoChillProducer, reactive=true, native?:'pyro'|'arc',producer?:string):void {
    if(!Number.isFinite(amount)||amount<=0||!this.#host.targets().some(t=>t.id===target.id&&t.health>0))return;
    const id=this.#combat.nextMutationEventId(`ability-${kind}`),cause={chainId:id,depth:0};
    if(kind==='chill'){
      const before=this.#stacks(target.id),family=familyBonuses(this.#combat.build);
      this.#addChill(target,Math.min(3,before+Math.floor(amount)),this.v('cryogenic','duration')+(family.cryo?500:0),cryo);
      if(reactive){this.#elements.reachedChill(target,before);
      this.#elements.checkThermalShock(target,cause,id);
      this.#elements.chilled(target,cause,id);}
    }else if(kind==='freeze'){
      if(!target.immovable&&!target.resistant)this.#addChill(target,3,amount);
      this.#elements.freeze(target,amount,producer);
      this.#elements.checkThermalShock(target,cause,id);
    }else if(kind==='shock')this.#elements.shock(target,amount,cause,id,reactive?'primary':'crosslink',native==='arc',producer);
    else {
      this.#ignite(target,{type:'damage',targetId:String(target.id),amount:burnDamage,source:'secondary',cause,id},burnDamage,1500,false,false,native==='pyro',producer);
      if(reactive)this.#elements.checkThermalShock(target,cause,id);
    }
    this.#refreshSlow(target);
  }

  #thermalUntil = new Map<number,number>();
  thermalWitness(id:number, horizonMs=0) {
    return Math.min(this.#thermalUntil.get(id)??0, this.#burns.get(id)?.expiresAt??0)>this.#time+horizonMs &&
      this.#host.targets().some(t=>t.id===id&&t.health>0);
  }
  pendingCinderIgnition(target:MutationTarget,horizonMs:number,position:(ms:number)=>Point) {
    return this.#elements.pendingCinderIgnition(target,horizonMs,position);
  }
  gridWitness(id:number, horizonMs=0) { return this.#elements.gridShockWitness(id,horizonMs); }
  stationIgnite(target:MutationTarget, damage:number,duration:number,shot:string) {
    return !!this.#ignite(target,{type:'damage',targetId:String(target.id),amount:damage,source:'secondary',
      id:shot,cause:{chainId:shot,depth:1},pilotLight:true},damage,duration,false,true);
  }
  /** A station link's fire: an ordinary burn with a station cause, so its ticks are plain burn damage. */
  stationBurn(target:MutationTarget, damage:number, duration:number, id:string):boolean {
    return !!this.#ignite(target,{type:'damage',targetId:String(target.id),amount:damage,source:'secondary',id,cause:{chainId:id,depth:1}},damage,duration);
  }
  /** A target too heavy to stun or throw keeps the native resisted-control stagger. True when control time was added. */
  heavyStagger(target:MutationTarget, duration:number):boolean {
    const live=this.#host.targets().find(t=>t.id===target.id&&t.health>0);
    if(!live||live.arrivalProtected||!(live.immovable||live.resistant))return false;
    const added=this.#elements.extendStagger(live,duration)>0;
    if(added)this.#refreshSlow(live);
    return added;
  }
  consumeBurn(id: number): void { if(this.#burns.delete(id))this.#consumedBurns.set(id,this.#time); this.#thermalUntil.delete(id); }
  /** Whether a body is burning as it dies: a burn still on it, or one a detonation consumed on this very step. */
  burningAtDeath(id:number):boolean { return (this.#burns.get(id)?.expiresAt??-1)>=this.#time||this.#consumedBurns.get(id)===this.#time; }
  #consumedBurns=new Map<number,number>();

  impedeWithFire(target: MutationTarget): void {
    this.#fireSlowUntil.set(target.id, this.#time + 650);
    this.#refreshSlow(target);
  }

  #massProfile(target:MutationTarget):EnemyMassProfile {
    return enemyMassProfile(target.family??'crawler',{
      elite:target.elite,
      champion:target.champion,
      fodder:target.fodder,
    });
  }

  /** Crowd constraints yield to the existing swept launch/body-chain solver. */
  /** Read-only straight flight, before deflections, using the native per-mass launch decay. */
  projectedLaunchTravel(target:MutationTarget,horizonMs:number,stepMs:number):Point|undefined {
    const launch=this.#launches.get(target.id);
    if(!launch||launch.ghost||horizonMs<=0)return undefined;
    const landing=launch.flight?.weaponHit ? launch.flight.duration-launch.flight.age : Infinity;
    let travel=0;
    for(let ms=0;ms<horizonMs&&ms<launch.remainingMs;ms+=stepMs){
      const decay=Math.exp(-launch.drag*ms/1000)*(ms>=landing?LANDING_SPEED_FRACTION:1);
      travel+=decay*Math.min(stepMs,horizonMs-ms)/1000;
      if(Math.hypot(launch.x,launch.y)*decay<10)break;
    }
    // Live moveBy applies resistance again after launch velocity is scaled.
    travel*=this.#massProfile(target).knockbackResist;
    return {x:launch.x*travel,y:launch.y*travel};
  }

  controlLaunch(id:number, velocity?:Point):boolean {
    const launch=this.#launches.get(id);
    if(!launch || launch.ghost)return false;
    if(!velocity)this.#endLaunch(id,launch);
    else {
      const speed=Math.hypot(velocity.x,velocity.y);
      if(!speed)return false;
      launch.x=velocity.x;
      launch.y=velocity.y;
      if(launch.flight)launch.flight.angle=Math.atan2(velocity.y,velocity.x);
    }
    return true;
  }

  isLaunched(id:number):boolean { return this.#launches.has(id); }

  flight(id:number):Readonly<Flight>|undefined {return this.#launches.get(id)?.flight;}

  // Live statuses can expire or be consumed. A lethal flight takes exactly
  // one remaining element with it, without reviving any timers on the corpse.
  #impactElement(id:number,dead:boolean):ImpactElement|'chill'|undefined {
    if(this.#elements.frozen(id))return 'ice';
    if(this.#stacks(id)>0&&(this.#bodyBreak()||this.#combat.hasMutation('brittle-impact')))return 'chill';
    if(dead&&this.#elements.shocked(id))return 'arc';
    if((this.#burns.get(id)?.expiresAt??0)>this.#time)return 'fire';
  }

  #bodyBreak(){return this.#combat.hasMutation('shattershot')&&this.form('shattershot')!=='a';}

  #charge(id:number,launch:Launch,wall=false) {
    if(!launch.ballistic||launch.released||launch.cause.depth>=BUILD_LIMITS.maxDepth)return;
    // At a wall we must sample shock before the slam can kill and clear it.
    if(launch.ghost)return launch.carried;
    return this.#impactElement(id,false)??(wall&&this.#elements.shocked(id)?'arc':undefined);
  }

  forEachElementalFlight(visit:FlightVisitor){
    for(const [id,launch] of this.#launches){
      const f=launch.flight;
      if(!f)continue;
      const element=this.#charge(id,launch),at=launch.ghost??this.#positions.get(id);
      if(element&&at&&this.#impactChains.get(launch.cause.chainId)?.ready(id)!==false)
        visit(element==='chill'?'ice':element,at,f.angle,f.age,f.duration,f.speed);
    }
  }
  /** Presentation-only read-only visitor for Stampede hurtling bodies (Tier 3 / Tier 5). */
  forEachKineticFlight(visit:(at:Point,angle:number,age:number,duration:number,speed:number,tier:3|5)=>void){
    const count=this.evolution.breacherCount;
    if(count<3)return;
    const tier:3|5=count>=5?5:3;
    for(const [id,launch] of this.#launches){
      const f=launch.flight;
      if(!f||!launch.ghost||f.speed<140)continue;
      const at=launch.ghost??this.#positions.get(id);
      if(at)visit(at,f.angle,f.age,f.duration,f.speed,tier);
    }
  }

  /** Only accepted weapon damage builds momentum. Pellets share a shot receipt
   * across ticks so a fan can deliver one shove and a subsequent killing blow. */
  weaponImpact(shot:string,weapon:BuildWeapon,t:MutationTarget,direction:Point,
      hit:{died:boolean;plateBroken?:boolean;exposedHit?:boolean},
      options:{precision?:boolean;blastScale?:number}){
    if(t.arrivalProtected||t.immovable||t.resistant||t.guardian||this.#killed.has(t.id))return;
    const receipt=this.#hits.get(`${shot}:hit:${t.id}`);
    if(!receipt||receipt.state==='rejected')return;
    let force=0,vector=direction,burst=false,speedLimit=MAX_LAUNCH_SPEED;
    const elementalCarry=weapon==='rifle'&&hit.died&&Boolean(this.#impactElement(t.id,true));
    if(weapon==='rifle'){
      // The direct hit already applied its small push. Only elemental carries,
      // bull-rush shots, or lethal follow-through initiate a MutationRuntime slide.
      if(receipt.state!=='bull-rush'&&!hit.died)return;
      if(elementalCarry)speedLimit=RIFLE_CARRY_SPEED_LIMIT;
    }else if(weapon==='shotgun'){
      const spread=receipt.spread??={x:0,y:0,count:0};
      spread.x+=direction.x;spread.y+=direction.y;spread.count++;
      vector=spread;
      if(spread.count===3)force=220;
    }else if(weapon==='rocket'){
      force=600;
    }else{
      // Three quick hits reward tracking a moving target or switching weapons.
      const last=this.#bursts.get(t.id);
      const count=last&&this.#time-last.at<=410?last.count+1:1;
      if(count===3){this.#bursts.delete(t.id);burst=true;force=115;}
      else this.#bursts.set(t.id,{at:this.#time,count});
      if(options.precision)force=Math.max(force,90);
    }
    if(hit.plateBroken)force=Math.max(force,240);
    if(receipt.state==='bull-rush')force=Math.max(force,460);
    if(hit.died){
      const previous=this.#launches.get(t.id);
      const followUp=previous?.flight&&previous.cause.chainId!==shot;
      force=elementalCarry?300:finishingSpeed[weapon]*(followUp||burst?1.15:1);
    }
    if(!force)return;
    const massFactor=enemyMassFactor(this.#massProfile(t).kg);
    const speed=Math.min(speedLimit,force*massFactor*(options.blastScale??1)*(hit.exposedHit?1.15:1));
    const length=Math.hypot(vector.x,vector.y);
    if(!length||(!hit.died&&speed<35&&weapon!=='rocket'))return;
    const cause={chainId:shot,depth:1};
    this.#startLaunch(t,vector.x*speed/length,vector.y*speed/length,cause,`${shot}:impact:${t.id}`,
      hit.died?720:Math.min(600,150+speed*.28),hit.died,true,undefined,'weapon-impact',true);
  }

  #startLaunch(target:MutationTarget,x:number,y:number,cause:BuildCause,commandId:string,remainingMs:number,dead=false,upgradeShot=false,owner?:GravityAnchorLaunch,producer?:string,preScaled=false):boolean {
    const largest=Math.max(Math.abs(x),Math.abs(y));
    if(target.arrivalProtected||!Number.isFinite(largest)||largest===0)return false;
    if(target.immovable||target.resistant){
      if(!dead){this.#elements.stagger(target);this.#refreshSlow(target);}
      return false;
    }
    const profile=this.#massProfile(target);
    // Normalize first so even very large finite components keep their direction.
    const length=Math.hypot(x/largest,y/largest);
    if(largest>MAX_LAUNCH_SPEED/length){x=x/largest/length*MAX_LAUNCH_SPEED;y=y/largest/length*MAX_LAUNCH_SPEED;}
    if(!preScaled){
      const massFactor=enemyMassFactor(profile.kg);
      x*=massFactor;
      y*=massFactor;
      if(producer==='railbreaker'){
        const railSpeed=Math.hypot(x,y);
        if(railSpeed>RAILBREAKER_MAX_SPEED){
          const clampScale=RAILBREAKER_MAX_SPEED/railSpeed;
          x*=clampScale;
          y*=clampScale;
        }
      }
    }
    const old=this.#launches.get(target.id);
    if(old&&Math.hypot(x,y)<=Math.hypot(old.x,old.y)+1e-6)return false;
    const upgraded=upgradeShot&&old?.cause.chainId===cause.chainId&&old.cause.depth===cause.depth?old:undefined;
    const speed=Math.hypot(x,y);
    const ballistic=producer==='weapon-impact';
    const flight:Flight|undefined=speed>=profile.airborneMinSpeed?{
      angle:Math.atan2(y,x),speed,duration:Math.min(remainingMs,190+speed*.145),age:0,
      weaponHit:ballistic?(dead?'lethal':'live'):undefined,
    }:undefined;
    // A faster shot can take over the trajectory without stealing the station
    // credit of a Breacher or another native shove on this same discharge.
    producer=upgraded?.producer??producer;
    this.#launches.set(target.id,{x,y,flight,ballistic,drag:profile.launchDrag,cause,commandId:upgraded?.commandId??commandId,remainingMs,
      released:upgraded?.released,carried:upgraded?.carried,
      touched:upgraded?.touched??new Set([target.id]),
      owner,
      producer,
      ghost:dead?(old?.ghost??{...target,health:0}):undefined,
    });
    if (!dead) this.#host.onLaunch?.(target.id);
    if (!dead && this.#host.stationEvent) {
      this.#host.stationEvent({kind:'launch',actor:target.id,at:target,direction:{x:x/speed,y:y/speed},speed,
        producer,redirected:!!old,action:upgraded?.commandId??commandId});
    }
    if (!dead && ((this.#burns.get(target.id)?.expiresAt??0)>this.#time) && (this.onFireZone(target) || (this.#tarSlowUntil.get(target.id)??0)>this.#time)) {
      this.#clingingNapalmUntil.set(target.id, this.#time + 1500);
    }
    if(!upgraded)this.#elements.launched(target,{x,y},cause,commandId);
    return true;
  }

  /** Launch abilities use the ordinary wall/body collision reaction path. */
  /** True when the launch was accepted. Displacement is resolved later. */
  launchAbility(target:MutationTarget,x:number,y:number,owner?:GravityAnchorLaunch,producer?:string):boolean {
    if(!Number.isFinite(x)||!Number.isFinite(y)||(!x&&!y))return false;
    const live=this.#host.targets().find(t=>t.id===target.id&&t.health>0);
    if(!live)return false;
    const id=this.#combat.nextMutationEventId('ability-launch');
    return this.#startLaunch(live,x,y,{chainId:id,depth:0},id,900,false,false,owner,producer??owner?.kind);
  }

  #bullRush(eventId:string,receipt:ShotHit,target:MutationTarget,direction:Readonly<{x:number;y:number}>):void {
    receipt.state='bull-rush';
    const live=this.#host.targets().find(t=>t.id===target.id&&t.health>0);
    const length=Math.hypot(direction.x,direction.y);
    if(!length||!Number.isFinite(length)||target.arrivalProtected||live?.arrivalProtected)return;
    const speed=this.form('bull-rush')?this.n('bull-rush','launch'):250;
    const launched=this.#startLaunch(live??target,direction.x/length*speed,direction.y/length*speed,
      {chainId:receipt.shotId,depth:1},`${eventId}:launch`,this.form('bull-rush')?this.n('bull-rush','launchMs'):900,!live,true);
    if(launched||live&&(live.immovable||live.resistant)&&!this.#launches.has(target.id))this.#host.boonEffect?.('impact',target.x,target.y,undefined,undefined,undefined,undefined,Math.atan2(direction.y,direction.y===0&&direction.x===0?1:direction.x),'bull-rush',2,{form:this.form('bull-rush')});
  }

  /** Call after base projectile damage, preserving the target even when the hit was lethal. */
  hit(shotId: string, weapon: BuildWeapon, target: MutationTarget, direction: Readonly<{ x: number; y: number }>, _primed=false, bullRush=false, knockback=0, projectileContact=true, weaponHit=true, incoming=direction,direct?:{entryBurn:boolean;distance:number},lethalDirection?:Point,precision=false): void {
    const eventId=`${shotId}:hit:${target.id}`;
    const prior=this.#hits.get(eventId);
    if(prior){
      // Shotgun pellet counting for Cryogenic 2-stack threshold (≥4 pellets).
      if(weapon==='shotgun'&&this.#combat.hasMutation('cryogenic')){
        const count=(this.#shotgunPellets.get(eventId)??1)+1;
        this.#shotgunPellets.set(eventId,count);
        if(count===4&&this.#host.targets().some(t=>t.id===target.id&&t.health>0)){
          const before=this.#stacks(target.id);
          this.#addChill(target,Math.min(3,before+1),this.v('cryogenic','duration')+(familyBonuses(this.#combat.build).cryo?600:0),'cryogenic');
          this.#elements.reachedChill(target,before);
        }
      }
      // A later shotgun pellet cannot refresh or upgrade the shove.
      if(bullRush&&weapon!=='shotgun'&&prior.state==='hit')this.#bullRush(eventId,prior,target,direction);
      return;
    }
    if(this.#hits.size>=BUILD_LIMITS.maxEncounterEvents)return;
    if(weapon==='shotgun')this.#shotgunPellets.set(eventId,1);
    const receipt:ShotHit={shotId,state:'rejected'};
    this.#hits.set(eventId,receipt);
    this.#shotWeapons.set(shotId,weapon);
    this.#activeShot=shotId;
    try {
    this.#remember(target);
    const current = this.#chill.get(target.id);
    const chilledStacks = current && current.expiresAt > this.#time ? current.stacks : 0;
    const before={chill:chilledStacks,burn:(this.#burns.get(target.id)?.expiresAt??0)>this.#time};
    let focusBreak=false;
    // The primary direct contact owns the check. Splash victims and later pellets cannot spend it.
    if(weaponHit&&projectileContact&&!target.arrivalProtected&&this.form('shattershot')==='a'&&!this.#focusShots.has(shotId)){
      this.#focusShots.add(shotId);
      const streakBreak=this.#advanceFocusStreak(target,chilledStacks);
      // The ice needs `cooldown` to re-form after a burst; the streak and the held stacks wait it out.
      focusBreak=(chilledStacks>=3||streakBreak)&&this.#time>=this.#focusReadyAt;
      if(focusBreak)this.#focusReadyAt=this.#time+this.n('shattershot','cooldown');
    }
    const rifleChillBlocked = weapon==='rifle'&&this.#combat.hasMutation('cryogenic')&&(this.#rifleChillReady.get(target.id)??0)>this.#time;
    const prevChill = this.#chill.get(target.id);
    if(!this.#dispatch({ id: eventId, cause: { chainId: shotId, depth: 0 }, type: 'hit',
      weapon, targetId: String(target.id), direction, chilledStacks, ...(focusBreak?{focusBreak:true}:{}) }))return;
    receipt.state='hit';
    const has=(id:import('./types').MutationId)=>this.#combat.hasMutation(id);
    if(has('cryogenic')&&!(this.form('shattershot')==='a'&&focusBreak)){
      if(rifleChillBlocked){
        if(prevChill)this.#chill.set(target.id,prevChill);else this.#chill.delete(target.id);
      } else if(weapon==='rifle'){
        this.#rifleChillReady.set(target.id,this.#time+280);
      } else if(projectileContact&&(weapon==='plasma'||(weapon==='pistol'&&precision)||weapon==='rocket')){
        const bonusStacks = weapon==='rocket'?2:1;
        this.#addChill(target,Math.min(3,this.#stacks(target.id)+bonusStacks),this.v('cryogenic','duration')+(familyBonuses(this.#combat.build).cryo?600:0),'cryogenic');
      }
    }
    if(focusBreak)this.#triggerShatter(target,{chainId:shotId,depth:1},`${eventId}:focus`,undefined,Math.atan2(direction.y,direction.x));
    const reaction=this.#elements.hit(shotId,weapon,target,direction,before,projectileContact,weaponHit,incoming,direct,lethalDirection);
    const player=this.#host.player?.()??{x:target.x,y:target.y};
    if(bullRush)this.#bullRush(eventId,receipt,target,direction);
    else if(has('breacher')&&weapon!=='shotgun'&&Math.hypot(player.x-target.x,player.y-target.y)<=this.v('breacher','range')&&!this.#launches.has(target.id)&&(this.#breacherShoveReady.get(target.id)??0)<=this.#time){
     const len=Math.hypot(direction.x,direction.y)||1;
     const live=this.#host.targets().find(t=>t.id===target.id&&t.health>0);
     if(live&&this.#startLaunch(live,direction.x/len*this.v('breacher','shove'),direction.y/len*this.v('breacher','shove'),{chainId:shotId,depth:1},`${eventId}:launch`,900,false,false,undefined,'breacher')){
      this.#breacherShoveReady.set(target.id,this.#time+350);
      this.#host.boonEffect?.('impact',live.x,live.y,undefined,undefined,undefined,undefined,Math.atan2(direction.y,direction.x),'breacher',1);
      this.#host.cardWorked?.('breacher',live.x,live.y,'Launched 1 enemy');
     }
    }
    const command:BuildCommand={type:'damage',targetId:String(target.id),amount:0,source:'secondary',id:`${eventId}:proc`,cause:{chainId:shotId,depth:1}};
    if(!reaction.skipBurn&&has('incendiary')&&this.#host.targets().some(t=>t.id===target.id&&t.health>0)){
      if(before.burn&&this.#time>=this.#emberSplashReady){
        const splashTarget=this.#host.targets().find(v=>v.id!==target.id&&v.health>0&&!v.arrivalProtected&&(this.#burns.get(v.id)?.expiresAt??0)<=this.#time&&Math.hypot(v.x-target.x,v.y-target.y)<=90&&this.#host.canAffect?.(target,v)!==false);
        if(splashTarget){
          this.#emberSplashReady=this.#time+600;
          const splashCmd:BuildCommand={type:'damage',targetId:String(splashTarget.id),amount:this.v('incendiary','splash'),source:'secondary',id:`${eventId}:ember`,cause:command.cause,creditBoon:'incendiary'};
          this.#damage(splashTarget,splashCmd.amount,splashCmd,'boon',undefined,'boon:incendiary','Ember splash');
          this.#ignite(splashTarget,splashCmd,undefined,undefined,false,false,true);
          this.#host.boonEffect?.('burn',target.x,target.y,splashTarget.x,splashTarget.y,undefined,undefined,undefined,'incendiary',1);
        }
      }
      if(this.#ignite(target,command,undefined,undefined,false,false,true))this.#host.cardWorked?.('incendiary',target.x,target.y,'Ignited 1 enemy');
      this.#elements.checkThermalShock(target,command.cause,command.id);
    }
    } finally {this.#activeShot=undefined;}
  }

  crossfirePrimary(shot:string,target:MutationTarget,weapon:BuildWeapon,swap:number):void{this.#elements.crossfirePrimary(shot,target,weapon,swap);}
  wallBounce(shotId:string,point:Readonly<{x:number;y:number}>,normal?:Point){return this.#elements.wallBounce(shotId,point,normal);}
  checkShotSegment(from:Point,to:Point,clipped=false):void{this.#elements.checkShotSegment(from,to,clipped);this.evolution.checkHunterSegment(from,to,false);}
  dashSegment(from:Point,to:Point):void{this.#elements.dashSegment(from,to);this.evolution.checkHunterSegment(from,to,true);}
  prepareDeckVise(point:{x:number;y:number}){return this.#elements.prepareDeckVise(point);}
  deckVise(point:{x:number;y:number},ids?:ReadonlySet<number>){return this.#elements.deckVise(point,ids);}
  onDash(start:Readonly<{x:number;y:number}>,end?:Readonly<{x:number;y:number}>):void{this.#elements.onDash(start,end);}
  dashEnded(point:Readonly<{x:number;y:number}>,start:Readonly<{x:number;y:number}>,contact:ReadonlySet<number>):void{this.#combat.landBullRush(point,start);this.#elements.dashEnded(point,start,contact);this.evolution.dash(point,start);}
  manualReload(point:Readonly<{x:number;y:number}>,angle:number,rounds:number,capacity:number):void{this.#elements.manualReload(point,angle,rounds,capacity);}
  dashThrough(target:MutationTarget,direction:Readonly<{x:number;y:number}>,recovering=false):boolean{
    let bodyChecked=false;
    const live=this.#host.targets().find(t=>t.id===target.id&&t.health>0);
    if(!live)return false;
    const id=this.#combat.nextMutationEventId('dash-hit'),cause={chainId:id,depth:0};
    this.#dashContact={target:live.id,chain:id};
    if(this.#combat.hasMutation('phase-drain')&&!handlingOf(this.#combat.build,'phase-drain')){
      if(this.#phaseDrained<this.v('phase-drain','cap')){
        const gain=this.#combat.restoreArmor(Math.min(this.v('phase-drain','armor'),this.v('phase-drain','cap')-this.#phaseDrained));
        this.#phaseDrained+=gain;this.#host.restored?.('phase-drain',gain);
        if(gain){
          const player=this.#host.player?.();
          this.#host.boonEffect?.('shield',live.x,live.y,player?.x,player?.y,undefined,undefined,undefined,'phase-drain',2);
        }
      }
      this.#phaseSlowUntil.set(live.id,this.#time+this.v('phase-drain','duration'));
      this.#refreshSlow(live);
    }
    // The ice is read once, on entry: Shattershot and Icebreaker both answer to it, and neither can clear it from under the other.
    const entry={chilled:this.#stacks(live.id)>0,frozen:this.#elements.frozen(live.id),burning:(this.#burns.get(live.id)?.expiresAt??0)>this.#time};
    this.#elements.dashedThrough(live,direction,recovering||this.#elements.shocked(live.id)||this.#elements.staggered(live.id),cause,id,speed=>{
      const length=Math.hypot(direction.x,direction.y);
      bodyChecked=true;
      return this.#startLaunch(live.guardian?{...live,immovable:true}:live,direction.x/length*speed,direction.y/length*speed,cause,`${id}:body-launch`,900);
    });
    // Through a frozen enemy Icebreaker strikes first and Shattershot's burst follows even if that strike killed it;
    // through a chilled one Shattershot shatters first and Icebreaker freezes whoever is left standing.
    if(entry.frozen)this.#elements.icebreak(live,entry,cause,id,direction);
    // Ice is ice whoever made it: a freeze that carries no chill stacks (Icebreaker's own) still shatters.
    if((entry.chilled||entry.frozen)&&this.#combat.hasMutation('shattershot')&&this.form('shattershot')!=='a')this.#triggerShatter(live,cause,id,undefined,direction.x||direction.y?Math.atan2(direction.y,direction.x):undefined);
    if(!entry.frozen)this.#elements.icebreak(live,entry,cause,id,direction);
    // Combustion answers to the fire the dash met: an earlier dash effect that killed the enemy took its burn with it, not the blast.
    const fell=!this.#host.targets().some(t=>t.id===live.id&&t.health>0);
    if(this.#combat.hasMutation('combustion')&&(fell?entry.burning:(this.#burns.get(live.id)?.expiresAt??0)>this.#time))this.#elements.tryCombustion(live,id,cause,fell,'dash',entry.burning);
    return bodyChecked;
  }
  supportBudget(card:'breach-harvest'|'phase-drain'|'adrenaline-surge',cap:number){
    const used = card==='breach-harvest'?this.#breachHarvested:card==='phase-drain'?this.#phaseDrained:this.#surgeArmored;
    return Math.max(0,cap-used);
  }
  supportRestore(card:'breach-harvest'|'phase-drain'|'adrenaline-surge',amount:number,cap:number,health=false){
    const budget=this.supportBudget(card,cap);
    const gain=health?this.#combat.restoreHealth(amount,budget):this.#combat.restoreArmor(amount,budget);
    if(card==='breach-harvest')this.#breachHarvested+=gain;
    else if(card==='phase-drain')this.#phaseDrained+=gain;
    else this.#surgeArmored+=gain;
    return gain;
  }
  clearSupportSlow(){this.#supportSlowUntil.clear();this.#pendingSupportPush.clear();}
  #pendingSupportPush=new Map<string,Set<number>>();
  #supportSlowUntil=new Map<number,number>();
  supportSlow(t:MutationTarget,ms:number){
    const threshold=1-(handlingNumber(this.#combat.build,'phase-drain','slow')??0);
    const stacks=this.#stacks(t.id),chill=stacks?1-Math.min(.79,stacks*this.#chillSlow+(familyBonuses(this.#combat.build).cryo?.05:0)):1;
    const previous=Math.max(this.#time,this.#supportSlowUntil.get(t.id)??0,this.#fireSlowUntil.get(t.id)??0,
      this.#elements.controlThrough(t,threshold),chill<=threshold?this.#chill.get(t.id)?.expiresAt??0:0);
    this.#supportSlowUntil.set(t.id,this.#time+ms);this.#refreshSlow(t);
    return Math.max(0,this.#time+ms-previous);
  }
  supportPulse(targets:readonly MutationTarget[],at:Point,direction:Point,freeze:number,chill:number,launch:number){
    const receipt=this.#elements.supportPulse(targets,at,direction,freeze,chill,launch);
    if(!receipt.payment&&receipt.pushedTargets.length)this.#pendingSupportPush.set(receipt.chain,new Set(receipt.pushedTargets.map(t=>t.id)));
    return receipt.payment;
  }
  surgeMultiplier():number{return this.#surgeUntil>this.#time?1+this.v('adrenaline-surge','bonus')/100:1;}
  punishedRecovery(player:Readonly<{x:number;y:number}>,target:Readonly<{x:number;y:number}>):void{
    if(!this.#combat.hasMutation('adrenaline-surge')||handlingOf(this.#combat.build,'adrenaline-surge')||this.#time<this.#surgeCooldownUntil||Math.hypot(target.x-player.x,target.y-player.y)>this.v('adrenaline-surge','range'))return;
    this.#surgeCooldownUntil=this.#time+this.v('adrenaline-surge','cooldown');this.#surgeUntil=this.#time+this.v('adrenaline-surge','duration');
    const gain=this.supportRestore('adrenaline-surge',this.v('adrenaline-surge','armor'),30);
    if(gain)this.#host.restored?.('adrenaline-surge',gain);
    this.#host.boonEffect?.('overload',player.x,player.y,undefined,undefined,undefined,undefined,undefined,'adrenaline-surge',2);
  }

  #spreadKindling(source:MutationTarget,id:string,cause:BuildCause,cap:number){
    const card='scavenger',build=this.#combat.build,form=this.form(card);
    if(cause.depth>BUILD_LIMITS.maxDepth)return;
    const n=(key:string)=>handlingNumber(build,card,key)!;
    const power=this.#combat.potency(card);
    const targets=this.#host.targets().filter(t=>t.id!==source.id&&t.health>0&&!t.arrivalProtected&&
      (this.#burns.get(t.id)?.expiresAt??0)<=this.#time&&Math.hypot(t.x-source.x,t.y-source.y)<=n('range')&&
      this.#host.canAffect?.(source,t)!==false)
      .sort((a,b)=>Math.hypot(a.x-source.x,a.y-source.y)-Math.hypot(b.x-source.x,b.y-source.y)||a.id-b.id).slice(0,cap);
    if(form==='a'){
      const flare=n('flare')*power;
      this.#damage(source,flare,{type:'damage',targetId:String(source.id),amount:flare,source:'secondary',id:`${id}:flare`,cause,creditBoon:card},'boon',undefined,'boon:scavenger','Internal flare');
      if(!targets.length)this.#host.boonEffect?.('burn',source.x,source.y,undefined,undefined,n('range'),undefined,undefined,card,2,{form});
    }
    if(form==='b'){
      const burst=n('burst')*power;
      const nearby=this.#host.targets().filter(t=>t.id!==source.id&&t.health>0&&!t.arrivalProtected&&Math.hypot(t.x-source.x,t.y-source.y)<=n('range')&&this.#host.canAffect?.(source,t)!==false)
        .sort((a,b)=>Math.hypot(a.x-source.x,a.y-source.y)-Math.hypot(b.x-source.x,b.y-source.y)||a.id-b.id).slice(0,cap);
      for(const t of nearby)this.#damage(t,burst,{type:'damage',targetId:String(t.id),amount:burst,source:'secondary',id:`${id}:burst:${t.id}`,cause,creditBoon:card},'boon',undefined,'boon:scavenger','Ember burst');
    }
    let announced=false;
    for(const t of targets){
      if((this.#burns.get(t.id)?.expiresAt??0)>this.#time)continue;
      const lit=this.#ignite(t,{type:'damage',targetId:String(t.id),amount:n('tick'),source:'secondary',id:`${id}:${t.id}`,cause,creditBoon:card},
        n('tick')*power,n('duration')*power,false,false,true);
      if(lit){
        this.#host.boonEffect?.('burn',source.x,source.y,t.x,t.y,n('range'),undefined,undefined,card,2,form?{form}:undefined);
        if(!announced){this.#host.cardWorked?.(card,t.x,t.y,form==='a'?'Flame spread':form==='b'?'Flame passed':undefined);announced=true;}
      }
    }
  }

  #ignite(target:MutationTarget,command:BuildCommand,tickDamage=this.v('incendiary','tick'),duration=this.v('incendiary','duration'),firestorm=false,resonantSpread=false,thermal=false,producer?:string){
    if(command.cause.depth>BUILD_LIMITS.maxDepth||!this.#host.targets().some(t=>t.id===target.id&&t.health>0))return;
    const old=this.#burns.get(target.id);
    const newlyBurning=(old?.expiresAt??0)<=this.#time;
    const expiresAt=this.#time+duration;
    if(thermal)this.#thermalUntil.set(target.id,expiresAt);
    const burn=old??{expiresAt,nextTick:this.#time+(command.pilotLight?STATION_LINK_TUNING['pilot-light'].tick:this.v('incendiary','interval')),ticks:0,applications:[]};
    burn.expiresAt=Math.max(burn.expiresAt,expiresAt);
    const applications=burn.applications.filter(entry=>entry.expiresAt>this.#time);
    if(!applications.some(entry=>entry.firestorm===firestorm&&entry.tickDamage>=tickDamage&&entry.expiresAt>=expiresAt)){
      burn.applications=applications.filter(entry=>entry.firestorm!==firestorm||entry.tickDamage>tickDamage||entry.expiresAt>expiresAt);
      burn.applications.push({expiresAt,tickDamage,command,firestorm});
    }
    this.#burns.set(target.id,burn);
    if(thermal)this.#host.stationEvent?.({kind:'status',actor:target.id,status:'burn',producer:producer??'thermal',amount:duration});
    if(!old)this.#host.boonEffect?.('burn',target.x,target.y,undefined,undefined,undefined,undefined,undefined,'incendiary',1);
    if(newlyBurning&&!resonantSpread)this.#elements.ignited(target,command.cause,command.id);
    return newlyBurning;
  }

  #triggerShatter(target:MutationTarget,cause:BuildCause,id:string,impact?:ImpactContact,angle?:number):void{
    const form=this.form('shattershot');
    if(form&&(target.arrivalProtected||cause.depth>BUILD_LIMITS.maxDepth))return;
    if(form==='b'){
      if((this.#bodyBreakReady.get(target.id)??0)>this.#time)return;
      this.#bodyBreakReady.set(target.id,this.#time+this.n('shattershot','cooldown'));
    }
    const stat=(key:string)=>form?this.n('shattershot',key)*(key==='direct'||key==='area'?this.#combat.potency('shattershot'):1):this.v('shattershot',key);
    if(!impact||!this.#killed.has(target.id)){
      this.#elements.shatter(target);
      this.#removeChill(target.id);this.#elements.clearFreeze(target.id,cause.chainId);this.#refreshSlow(target);
    }
    this.#host.boonEffect?.('shatter',target.x,target.y,undefined,undefined,stat('radius'),undefined,angle,'shattershot',2,form?{form}:undefined);
    const cmd:BuildCommand={type:'damage',targetId:String(target.id),amount:stat('direct'),source:'secondary',visual:'shatter',id,cause,creditBoon:'shattershot'};
    this.#damage(target,cmd.amount,cmd);
    // Bugfix: exclude primary target from area sweep.
    const radius=stat('radius'),area=stat('area');const nearby=this.#host.targets().filter(t=>t.id!==target.id&&t.health>0&&(!form||!t.arrivalProtected)&&Math.hypot(t.x-target.x,t.y-target.y)<=radius&&this.#host.canAffect?.(target,t)!==false)
      .sort((a,b)=>Math.hypot(a.x-target.x,a.y-target.y)-Math.hypot(b.x-target.x,b.y-target.y)||a.id-b.id)
      .slice(0,stat('targets'));
    for(const victim of nearby)if(this.#damage(victim,area,cmd))impact?.paid.add(victim.id);
  }

  /** A direct lethal hit calls hit first, then kill using the same shot cause. */
  kill(target: MutationTarget, source: 'direct' | 'secondary' = 'direct', cause?: BuildCause, eventId?: string): void {
    if (this.#killed.has(target.id)) return;
    this.#bursts.delete(target.id);
    this.#killed.set(target.id,cause?.chainId??eventId);
    this.#remember(target);
    const wallSlamKill = this.#wallSlamKills.delete(target.id);
    const launch = this.#launches.get(target.id);
    if (launch) {
      if(launch.ballistic&&!launch.released)launch.carried=this.#impactElement(target.id,true);
      launch.ghost ??= { ...target, health: 0 };
      launch.remainingMs = Math.max(500, launch.remainingMs);
    }
    if (this.#combat.hasMutation('breach-harvest') && !handlingOf(this.#combat.build,'breach-harvest') && this.#breachHarvested < this.v('breach-harvest','cap')) {
      const player = this.#host.player?.() ?? { x: target.x, y: target.y };
      if (wallSlamKill || Math.hypot(target.x - player.x, target.y - player.y) <= this.v('breach-harvest','range')) {
        const res = this.#combat.mutationResources();
        if (res.armor < res.maxArmor) {
          const gained = this.#combat.restoreArmor(Math.min(this.v('breach-harvest','armor'), this.v('breach-harvest','cap') - this.#breachHarvested));
          this.#breachHarvested += gained;this.#host.restored?.('breach-harvest',gained);
          if (gained) this.#host.boonEffect?.('shield', target.x, target.y,undefined,undefined,undefined,undefined,undefined,'breach-harvest',2);
        } else {
          const gained = this.#combat.restoreHealth(Math.min(this.v('breach-harvest','health'), this.v('breach-harvest','cap') - this.#breachHarvested));
          this.#breachHarvested += gained;this.#host.restored?.('breach-harvest',gained);
          if (gained) this.#host.boonEffect?.('leech', target.x, target.y,undefined,undefined,undefined,undefined,undefined,'breach-harvest',2);
        }
      }
    }
    const killCause=cause??{chainId:eventId??this.#combat.nextMutationEventId('kill-element'),depth:0};
    if(!cause&&!eventId)this.#killed.set(target.id,killCause.chainId);
    const kindling=handlingOf(this.#combat.build,'scavenger');
    if(kindling==='b'&&(this.#burns.get(target.id)?.expiresAt??-1)>=this.#time)
      this.#spreadKindling(target,`${killCause.chainId}:kindling:${target.id}`,{...killCause,depth:killCause.depth+1},handlingNumber(this.#combat.build,'scavenger','targets')!);
    if(!kindling&&(this.#burns.get(target.id)?.expiresAt??-1)>=this.#time&&this.#combat.hasMutation('scavenger')&&killCause.depth<BUILD_LIMITS.maxDepth){
      const nearby=this.#host.targets().filter(t=>t.id!==target.id&&t.health>0&&Math.hypot(t.x-target.x,t.y-target.y)<=this.v('scavenger','radius')&&this.#host.canAffect?.(target,t)!==false).sort((a,b)=>Math.hypot(a.x-target.x,a.y-target.y)-Math.hypot(b.x-target.x,b.y-target.y)||a.id-b.id).slice(0,this.v('scavenger','targets'));
      for(const t of nearby)this.#ignite(t,{type:'damage',targetId:String(t.id),amount:4,source:'secondary',id:`${killCause.chainId}:kindling:${target.id}:${t.id}`,cause:{chainId:killCause.chainId,depth:killCause.depth+1}},this.v('scavenger','tick'),this.v('scavenger','duration'),false,false,true);
    }
    this.evolution.kill(target,source==='direct',wallSlamKill||!!launch);
    this.#elements.kill(target,source,killCause);
    this.#removeChill(target.id);this.#burns.delete(target.id);this.#thermalUntil.delete(target.id);this.#fireSlowUntil.delete(target.id);this.#phaseSlowUntil.delete(target.id);this.#supportSlowUntil.delete(target.id);
    const id = eventId ?? this.#combat.nextMutationEventId('kill');
    this.#dispatch({ id, cause: killCause, type: 'kill', targetId: String(target.id), source, resources: this.#combat.mutationResources(this.#shotWeapons.get(killCause.chainId)) });
  }

  update(deltaMs: number): void {
    if (!Number.isFinite(deltaMs) || deltaMs < 0) return;
    this.#time += deltaMs;
    const active = new Set(this.#host.targets().filter((target) => target.health > 0).map((target) => target.id));
    for (const [id, chill] of this.#chill) {
      if (chill.expiresAt <= this.#time || !active.has(id)) {
        this.#removeChill(id);

      }
    }
    this.#prepareMovement();
    for(const [id,burn]of this.#burns){
      const target=this.#host.targets().find(t=>t.id===id&&t.health>0);
      if(!target){this.#burns.delete(id);this.#thermalUntil.delete(id);continue;}
      let ticks=0;while(burn.nextTick<=this.#time+1e-7&&burn.nextTick<=burn.expiresAt+1e-7&&ticks++<4){
        if(!this.#host.targets().some(t=>t.id===id&&t.health>0))break;
        const applications=burn.applications.filter(entry=>entry.expiresAt+1e-7>=burn.nextTick);
        const strongest=applications.reduce((best,entry)=>entry.tickDamage>best.tickDamage?entry:best);
        const tickId=this.#combat.nextMutationEventId('burn-tick'),cause={chainId:tickId,depth:strongest.command.cause.depth};
        const tickDmg=(this.#clingingNapalmUntil.get(id)??0)>this.#time?strongest.tickDamage*1.5:strongest.tickDamage;
        try{if(this.#damage(target,tickDmg,{...strongest.command,id:tickId,cause},'status',undefined,strongest.command.pilotLight?'boon:pilot-light':strongest.command.creditBoon==='scavenger'?'boon:scavenger':undefined,strongest.command.pilotLight?false:undefined)&&applications.some(entry=>!entry.firestorm&&!entry.command.pilotLight))this.#elements.burnTick(target,cause,tickId);}finally{this.secondaryBudget.delete(tickId);}
        if(++burn.ticks%this.#kindlingInterval===0&&this.#kindling&&!strongest.command.pilotLight&&strongest.command.cause.depth<BUILD_LIMITS.maxDepth){
          const form=handlingOf(this.#combat.build,'scavenger');
          if(form==='a'&&this.#host.targets().some(t=>t.id===id&&t.health>0&&!t.arrivalProtected))
            this.#spreadKindling(target,`${tickId}:contact`,{chainId:tickId,depth:strongest.command.cause.depth+1},handlingNumber(this.#combat.build,'scavenger','targets')??2);
          if(!form){
            const neighbor=this.#host.targets().find(t=>t.id!==id&&t.health>0&&(this.#burns.get(t.id)?.expiresAt??0)<=this.#time&&Math.hypot(t.x-target.x,t.y-target.y)<=this.#kindlingContact&&this.#host.canAffect?.(target,t)!==false);
            if(neighbor)this.#ignite(neighbor,{type:'damage',targetId:String(neighbor.id),amount:4,source:'secondary',id:`${tickId}:contact`,cause:{chainId:tickId,depth:strongest.command.cause.depth+1}},this.#kindlingDamage,this.#kindlingDuration,false,false,true);
          }
        }
        const playerPos=this.#host.player?.();
        const updraft=familyBonuses(this.#combat.build).thermal&&playerPos&&Math.hypot(target.x-playerPos.x,target.y-playerPos.y)<=220;
        burn.nextTick+=strongest.command.pilotLight?STATION_LINK_TUNING['pilot-light'].tick:updraft?this.#burnInterval*0.8:this.#burnInterval;
      }
      if(this.#time>=burn.expiresAt){this.#burns.delete(id);this.#thermalUntil.delete(id);}
    }
    this.#elements.update(deltaMs);
    this.evolution.update(deltaMs);
    const cryo=familyBonuses(this.#combat.build).cryo;for(const target of this.#host.targets())this.#refreshSlow(target,cryo);
    for(const id of this.#slow.keys())if(!active.has(id))this.#slow.delete(id);
    // At most 100ms catch-up; body contacts sweep each resolved movement substep.
    let remaining = Math.min(deltaMs, 100);
    while (remaining > 0) {
      const step = Math.min(25, remaining);
      this.#stepLaunches(step);
      remaining -= step;
    }
  }

  /** Infinite has no room transition to retire completed attacks. Collect only
   * between steps, when all synchronous hits, kills and commands have settled.
   * The interval controls cost. Actual owners determine which receipts survive. */
  pruneInfiniteHistory(bullets: readonly {request:{mutationShotId?:string}}[]): void {
    if (this.#time < this.#pruneAt) return;
    this.#pruneAt = this.#time + 1000;
    const chains = new Set<string>();
    for (const {request} of bullets) if (request.mutationShotId) chains.add(request.mutationShotId);
    if (this.#dashContact) chains.add(this.#dashContact.chain);
    const active = new Set(this.#host.targets().map(t => t.id));
    for (const [id, launch] of this.#launches) {
      active.add(id); // A launched corpse still owns its last position and wall contacts.
      chains.add(launch.cause.chainId);
    }
    for (const burn of this.#burns.values())
      for (const application of burn.applications) chains.add(application.command.cause.chainId);
    this.#elements.pruneInfiniteHistory(chains, active);
    this.evolution.pruneInfiniteHistory();
    this.#combat.retainMutationChains(chains);
    for (const [id, hit] of this.#hits) if (!chains.has(hit.shotId)) this.#hits.delete(id);
    for (const id of this.#shotgunPellets.keys()) if (!this.#hits.has(id)) this.#shotgunPellets.delete(id);
    for (const records of [this.#shotWeapons, this.#focusShots, this.secondaryBudget, this.#impactChains])
      for (const chain of records.keys()) if (!chains.has(chain)) records.delete(chain);
    for (const [id, chain] of this.#killed)
      if (!active.has(id) && (!chain || !chains.has(chain))) this.#killed.delete(id);
    for (const records of [this.#bursts, this.#positions, this.#wallSlamKills, this.#consumedBurns, this.#thermalUntil,
      this.#fireSlowUntil, this.#phaseSlowUntil, this.#supportSlowUntil,
      this.#tarSlowUntil, this.#clingingNapalmUntil, this.#breachExposedUntil,
      this.#rifleChillReady, this.#breacherShoveReady, this.#bodyBreakReady])
      for (const id of records.keys()) if (!active.has(id)) records.delete(id);
    for (const id of this.#brittleLatticeSpent) if (!active.has(id)) this.#brittleLatticeSpent.delete(id);
  }

  /** A new Cache cycle renews room-limited recovery without canceling live hits. */
  resetRecoveryLimits(): void {
    this.#breachHarvested = 0;
    this.#phaseDrained = 0;
    this.#surgeArmored = 0;
  }

  reset(): void {
    this.#pruneAt = 1000;
    for (const id of this.#slow.keys()) this.#host.setSlow(id, 1);
    this.#positions.clear();
    this.#chill.clear();
    this.#launches.clear();
    this.#impactChains.clear();
    this.#killed.clear();
    this.#hits.clear();
    this.#bursts.clear();
    this.#shotWeapons.clear();this.#activeShot=undefined;
    this.#commands.length = 0;
    this.#focusBreak=undefined;this.#focusShots.clear();this.#focusReadyAt=0;
    this.evolution.reset();this.#elements.reset();this.#slow.clear();this.secondaryBudget.clear();this.#time = 0;this.#dashContact=undefined;this.resetRecoveryLimits();this.#surgeUntil=0;this.#surgeCooldownUntil=0;this.#wallSlamKills.clear();this.#burns.clear();this.#consumedBurns.clear();this.#thermalUntil.clear();this.#fireSlowUntil.clear();this.#phaseSlowUntil.clear();this.#tarSlowUntil.clear();this.#clingingNapalmUntil.clear();this.#breachExposedUntil.clear();this.#brittleLatticeSpent.clear();this.#rifleChillReady.clear();this.#breacherShoveReady.clear();this.#bodyBreakReady.clear();this.#emberSplashReady=0;this.#shotgunPellets.clear();
    this.#combat.resetMutationEncounter();
  }

  /** The attack chain whose secondary damage is landing right now (see `#damage`). */
  #strikeChain:string|undefined;
  /** The last enemy a dash passed through and the chain its dash-through effects ran under. */
  #dashContact:{target:number;chain:string}|undefined;
  /**
   * Lands a dash's own contact damage under the chain its dash-through effects just used on the same enemy, so a Ram
   * that finishes an enemy its Shattershot thawed still makes a frozen kill. Any other target runs unchanged.
   */
  dashContact(id:number,run:()=>void):void{
    const contact=this.#dashContact;this.#dashContact=undefined;
    if(contact?.target!==id){run();return;}
    const outer=this.#strikeChain;this.#strikeChain=contact.chain;
    try{run();}finally{this.#strikeChain=outer;}
  }
  /**
   * True when the attack now landing is the one that just spent this enemy's freeze, so its killing hit still counts as a
   * frozen kill. `chain` names a weapon shot; secondary damage is recognised by the chain that is dealing it.
   */
  shatteredNow(id:number,chain?:string):boolean{return this.#elements.justThawed(id,chain??this.#strikeChain);}
  statuses(id:number){const alive=this.#host.targets().some(t=>t.id===id&&t.health>0),chillStacks=alive?this.#stacks(id):0;return{chilled:chillStacks>0,chillStacks,controlResisted:alive&&this.#elements.controlResisted(id),burning:alive&&(this.#burns.get(id)?.expiresAt??0)>this.#time,poisoned:alive&&this.#elements.poisoned(id),frozen:alive&&this.#elements.frozen(id),shocked:alive&&this.#elements.shocked(id)};}
  hurt(beforeArmor:number,afterArmor:number,player:{x:number;y:number}){this.#elements.hurt(beforeArmor,afterArmor,player);}
  #stacks(id:number){const c=this.#chill.get(id);return c&&c.expiresAt>this.#time?c.stacks:0;}
  #addChill(t:MutationTarget,stacks:number,duration:number,cryo?:CryoChillProducer){if(!this.#host.targets().some(x=>x.id===t.id&&x.health>0))return;const nextStacks=Math.max(stacks,this.#stacks(t.id));this.#chill.set(t.id,{stacks:nextStacks,expiresAt:Math.max(this.#time+duration,this.#chill.get(t.id)?.expiresAt??0),cryo:cryo?{producer:cryo,until:this.#time+duration}:this.#chill.get(t.id)?.cryo});this.#host.boonEffect?.('frost',t.x,t.y,undefined,undefined,undefined,undefined,undefined,'cryogenic',1,{stacks:nextStacks});if(cryo)this.#host.stationEvent?.({kind:'status',actor:t.id,status:'chill',producer:cryo,amount:stacks});}
  #refreshSlow(t:MutationTarget,cryo?:boolean){
    if(cryo===undefined){this.#prepareMovement();cryo=familyBonuses(this.#combat.build).cryo;}
    const stacks=this.#stacks(t.id);
    const otherSlow=Math.min(stacks?1-Math.min(.79,stacks*this.#chillSlow):1,
      (this.#fireSlowUntil.get(t.id)??0)>this.#time?.55:1,(this.#phaseSlowUntil.get(t.id)??0)>this.#time?this.#phaseSlow:1,
      (this.#tarSlowUntil.get(t.id)??0)>this.#time?.65:1,
      (this.#supportSlowUntil.get(t.id)??0)>this.#time?1-(handlingNumber(this.#combat.build,'phase-drain','slow')??0):1);
    const slow=Math.min(otherSlow,this.#elements.slow(t));
    this.#elements.wakeApplied(t,otherSlow);
    if((this.#slow.get(t.id)??1)!==slow){this.#slow.set(t.id,slow);this.#host.setSlow(t.id,slow);}
  }
  completedReload(_player:Readonly<{x:number;y:number}>):void{this.evolution.reload();}

  #chainReaction(from:MutationTarget,hit:MutationTarget,direction:{x:number;y:number},speed:number,cause:BuildCause,id:string){
    const card='chain-reaction',form=this.form(card);
    if(!form||hit.arrivalProtected||cause.depth>=BUILD_LIMITS.maxDepth||speed<=0)return;
    const next={chainId:cause.chainId,depth:cause.depth+1};
    const amount=Math.min(this.n(card,'damageCap'),speed*this.n(card,'damagePerSpeed'))*this.#combat.potency(card);
    if(!this.#damage(hit,amount,{type:'damage',targetId:String(hit.id),amount,source:'secondary',cause:next,id,creditBoon:card}))return;
    let dx=direction.x,dy=direction.y;
    if(form==='b'){
      const side=this.#ordnanceTargets(hit,t=>{
        if(t.id===from.id||t.id===hit.id)return false;
        const x=t.x-hit.x,y=t.y-hit.y,d=Math.hypot(x,y);
        if(!d||d>this.n(card,'sideRange'))return false;
        const cosine=(x*dx+y*dy)/(d*speed);
        return cosine<=Math.cos(this.n(card,'sideMin')*Math.PI/180)&&cosine>=Math.cos(this.n(card,'sideMax')*Math.PI/180);
      })[0];
      if(side){dx=side.x-hit.x;dy=side.y-hit.y;}
      else {
        // Fallback: kick perpendicular (90°) toward the nearer wall (≤130u).
        const px=-dy/speed,py=dx/speed;
        const w1=this.#host.wallContact?.(hit,{x:hit.x+px*130,y:hit.y+py*130});
        const w2=this.#host.wallContact?.(hit,{x:hit.x-px*130,y:hit.y-py*130});
        const d1=w1?Math.hypot(w1.x-hit.x,w1.y-hit.y):Infinity;
        const d2=w2?Math.hypot(w2.x-hit.x,w2.y-hit.y):Infinity;
        const sign=d1<=d2?1:-1;
        dx=px*sign;dy=py*sign;
      }
    }
    const length=Math.hypot(dx,dy),force=Math.min(speed,this.n(card,'speedCap'))*this.n(card,'transfer');
    const outNx=length?dx/length:1,outNy=length?dy/length:0;
    this.#host.boonEffect?.('impact',hit.x,hit.y,hit.x+outNx*96,hit.y+outNy*96,undefined,undefined,Math.atan2(outNy,outNx),card,2,{form,stacks:cause.depth});
    const live=this.#host.targets().find(t=>t.id===hit.id&&t.health>0);
    if(length)this.#startLaunch(live??hit,outNx*force,outNy*force,next,`${id}:transfer`,900,!live);
  }

  #ordnanceTargets(origin:MutationTarget,eligible:(t:MutationTarget)=>boolean){
    const distance=(t:MutationTarget)=>Math.hypot(t.x-origin.x,t.y-origin.y);
    return this.#host.targets().filter(t=>t.health>0&&!t.arrivalProtected&&eligible(t)&&this.#host.canAffect?.(origin,t)!==false)
      .sort((a,b)=>distance(a)-distance(b)||a.id-b.id);
  }

  #seismicImpact(origin:MutationTarget,normal:{x:number;y:number},cause:BuildCause,id:string){
    const card='seismic-impact',form=this.form(card);
    if(!form||cause.depth>=BUILD_LIMITS.maxDepth)return;
    const length=this.n(card,'length'),next={chainId:cause.chainId,depth:cause.depth+1};
    const amount=this.n(card,'damage')*this.#combat.potency(card);
    const push=this.n(card,'push');
    // Bugfix: exclude origin.id from sweep!
    const targets=this.#ordnanceTargets(origin,t=>{
      if(t.id===origin.id)return false;
      const dx=t.x-origin.x,dy=t.y-origin.y,forward=dx*normal.x+dy*normal.y;
      if(form==='a')return Math.abs(dx*normal.y-dy*normal.x)<=length&&Math.abs(forward)<=this.n(card,'halfWidth');
      const d=Math.hypot(dx,dy);
      return d<=length&&forward>=d*Math.cos(this.n(card,'halfAngle')*Math.PI/180);
    }).slice(0,this.n(card,'targets'));
    let paidCount=0;
    for(const t of targets)if(this.#damage(t,amount,{type:'damage',targetId:String(t.id),amount,source:'secondary',visual:'wall-slam',cause:next,id:`${id}:wave:${t.id}`,creditBoon:card})){
      paidCount++;
      if(push>0){
        if(form==='a'){
          const tx=-normal.y,ty=normal.x;
          const side=((t.x-origin.x)*tx+(t.y-origin.y)*ty)>=0?1:-1;
          this.#startLaunch(t,tx*push*side,ty*push*side,next,`${id}:wave-push:${t.id}`,600);
        } else {
          this.#startLaunch(t,normal.x*push,normal.y*push,next,`${id}:wave-push:${t.id}`,650);
        }
      }
    }
    if(paidCount>0)this.#host.boonEffect?.('blast',origin.x,origin.y,undefined,undefined,length,undefined,Math.atan2(normal.y,normal.x),card,2,{form,stacks:paidCount});
  }

  #remember(target: MutationTarget): void {
    this.#positions.set(target.id, { ...target });
  }

  #dispatch(event: BuildEvent, contact?:()=>void): boolean {
    const result = this.#combat.resolveMutationEvent(event);
    if(result.rejected)return false;
    contact?.(); // Accepted native contacts can react even without a damage boon.
    this.#commands.push(...result.commands);
    if (this.#executing) return true;
    this.#executing = true;
    try {
      while (this.#commands.length) this.#execute(this.#commands.shift()!);
    } finally {
      this.#executing = false;
    }
    if (event.type === 'body-collision') {
      const targetId = Number(event.targetId);
      if (familyBonuses(this.#combat.build).kinetic && Number.isSafeInteger(targetId)) {
        this.#breachExposedUntil.set(targetId, this.#time + 2500);
        this.#host.stripArmor?.(targetId, 20);
      }
    }
    if (event.type === 'wall-hit') {
      const targetId = Number(event.targetId);
      if (Number.isSafeInteger(targetId)) {
        if (this.#combat.hasMutation('breacher')) {
          this.#host.stripArmor?.(targetId, this.v('breacher', 'strip'));
        }
        if (familyBonuses(this.#combat.build).kinetic) {
          this.#breachExposedUntil.set(targetId, this.#time + 2500);
          this.#host.stripArmor?.(targetId, 20);
        }
      }
      const origin=this.form('seismic-impact')&&this.#positions.get(targetId);
      if(origin&&event.normal&&event.impulse>0)this.#seismicImpact(origin,event.normal,event.cause,event.id);
      const live = Number.isSafeInteger(targetId) ? this.#host.targets().find(t => t.id === targetId && t.health > 0) : undefined;
      if (live) {
        if (this.#combat.hasMutation('breacher') && (live.resistant || live.immovable) && event.impulse > 0) {
          const extra = Math.min(this.v('breacher', 'cap'), event.impulse * this.v('breacher', 'ratio') / 100) * 0.3;
          if (extra > 0) this.#damage(live, extra, { type: 'damage', targetId: String(live.id), amount: extra, source: 'secondary', visual: 'wall-slam', cause: event.cause, id: `${event.id}:breach-res`, creditBoon: 'breacher' });
        }
        this.#elements.stagger(live, Math.max(WALL_SLAM.staggerMs, this.#combat.hasMutation('breacher') ? this.v('breacher','stagger') : 0));
        this.#refreshSlow(live);
      }
    }
    return true;
  }

  #execute(command: BuildCommand): void {
    if (command.type === 'resources' || command.type === 'shot-bonus') return;
    const targetId = Number(command.type === 'explosion' ? command.centerTargetId : command.targetId);
    if (!Number.isSafeInteger(targetId)) return;
    const live = this.#host.targets().find((target) => target.id === targetId && target.health > 0);
    if (live) this.#remember(live);
    if (command.type === 'chill') {
      if (command.stacks === 0) {const target=live??this.#positions.get(targetId);if(target&&this.#stacks(targetId)>0)this.#elements.shatter(target);this.#removeChill(targetId);this.#elements.clearFreeze(targetId,command.cause.chainId);}
      if (!live) return;
      const before = this.#stacks(targetId);
      if (command.stacks > 0) this.#chill.set(targetId, { stacks: command.stacks, expiresAt: this.#time + command.durationMs, cryo:{producer:'cryogenic',until:this.#time + command.durationMs} });
      this.#host.setSlow(targetId, 1 - command.slowFraction);this.#slow.set(targetId,1-command.slowFraction);
      if(command.stacks>0){if(command.stacks>before&&this.#combat.hasMutation('cryogenic'))this.#host.cardWorked?.('cryogenic',live.x,live.y,'Chilled 1 enemy');this.#host.stationEvent?.({kind:'status',actor:targetId,status:'chill',producer:'cryogenic',amount:command.stacks});this.#host.boonEffect?.('frost',live.x,live.y,undefined,undefined,undefined,undefined,undefined,'cryogenic',1,{stacks:this.#stacks(targetId)});this.#elements.chilled(live,command.cause,command.id);}
    } else if (command.type === 'impulse') {
      const target = live ?? this.#positions.get(targetId);
      if (!target) return;
      this.#startLaunch(target,command.x,command.y,command.cause,command.id,900,!live,false,undefined,command.creditBoon);
    } else if (command.type === 'damage') {
      if (live){if(!command.visual)this.#host.boonEffect?.('impact',live.x,live.y);this.#damage(live, command.amount, command);}
    } else if (command.type === 'explosion') {
      const center = live ?? this.#positions.get(targetId);
      if (!center) return;
      if(command.visual==='shatter')this.#host.boonEffect?.('shatter',center.x,center.y,undefined,undefined,command.radius,undefined,undefined,'shattershot',2);
      else if(command.visual!=='wall-slam')this.#host.effect?.(center.x, center.y, command.radius);
      const targets = this.#host.targets().filter((target) => target.health > 0 && Math.hypot(target.x - center.x, target.y - center.y) <= command.radius && this.#host.canAffect?.(center,target)!==false)
        .sort((a, b) => Math.hypot(a.x - center.x, a.y - center.y) - Math.hypot(b.x - center.x, b.y - center.y) || a.id - b.id)
        .slice(0, command.maxTargets);
      for (const target of targets) {
        this.#damage(target, command.damage, command);
        if (!command.visual && !target.immovable && !target.resistant && this.#host.targets().some(t => t.id === target.id && t.health > 0)) {
          const dx = target.x - center.x, dy = target.y - center.y, dist = Math.hypot(dx, dy) || 1;
          this.#startLaunch(target,dx/dist*165,dy/dist*165,command.cause,`${command.id}:push:${target.id}`,700);
        }
      }
    }
  }

  #damage(target: MutationTarget, amount: number, command: BuildCommand, source:'status'|'boon'|'weapon'='boon',beforeDamage?:()=>void, card?:DamageCardKey, outcome?:string|false, diagKey?:string): boolean {
    const used=this.secondaryBudget.get(command.cause.chainId)??0;
    if((source!=='status'&&this.secondaryBudget.size>=4096&&!this.secondaryBudget.has(command.cause.chainId))||command.cause.depth>BUILD_LIMITS.maxDepth||used>=BUILD_LIMITS.maxEventsPerChain||!this.#host.targets().some(t=>t.id===target.id&&t.health>0))return false;
    this.secondaryBudget.set(command.cause.chainId,used+1);this.#remember(target);
    const outer=this.#strikeChain;this.#strikeChain=command.cause.chainId;
    let result:ReturnType<MutationHost['damage']>;
    try{
      beforeDamage?.();
      result = this.#host.damage(target.id, amount,source,card ?? (source==='status'?'status:burn':command.creditBoon?`boon:${command.creditBoon}`:undefined),outcome,diagKey);
    }finally{this.#strikeChain=outer;}
    if (result.applied && result.damage > 0) {
      if (diagKey) this.#host.onDiagProc?.(diagKey, result.damage);
      else if ('visual' in command && command.visual === 'wall-slam') this.#host.onDiagProc?.('wall-slam', result.damage);
    }
    if (result.applied && result.died) {
      if ('visual' in command && command.visual === 'wall-slam') this.#wallSlamKills.add(target.id);
      this.kill(target, 'secondary', command.cause, `${command.id}:kill:${target.id}`);
    }
    // A fitted swap consumes its shared cooldown only on damage, not on contact.
    return result.applied && (card!=='boon:crossfire'||!this.form('crossfire')||result.damage>0);
  }

  #endLaunch(id: number, launch: Launch): void {
    this.#launches.delete(id);
    if (!launch.ghost) this.#host.stationEvent?.({kind:'launch-end',actor:id,action:launch.commandId});
  }

  #contact(id:number,launch:Launch,wall=false):ImpactContact|undefined {
    const element=this.#charge(id,launch,wall);
    // Keep the original chilled Body Break trigger even after the shard budget runs out.
    if(!element)return;
    const type=element==='chill'?'ice':element;
    if(this.#impactChains.get(launch.cause.chainId)?.ready(id)===false&&!(type==='ice'&&this.#bodyBreak()))return;
    return {element:type,corpse:!!launch.ghost,paid:new Set()};
  }

  #releaseImpact(t:MutationTarget,launch:Launch,impact:ImpactContact,at:Point,direction:Point,speed:number,wall=false){
    launch.released=true;
    const {element}=impact;
    const cause={chainId:launch.cause.chainId,depth:launch.cause.depth+1};
    const id=launch.commandId+':impact';
    // A chilled death paid its wave, but only a true freeze paid Zero Kelvin.
    if(launch.carried==='chill')this.#elements.zeroKelvin(t);
    if(element==='ice'&&!impact.burstOwner){
      if(this.#bodyBreak()){
        impact.burstOwner='shattershot';
        this.#triggerShatter(t,cause,id+':ice',impact);
      }
      else if(!this.#killed.has(t.id)){
        this.#removeChill(t.id);
        this.#elements.clearFreeze(t.id,cause.chainId);
        if(this.#elements.shatter(t))impact.burstOwner='zero-kelvin';
        this.#refreshSlow(t);
      }
    }

    let chain=this.#impactChains.get(cause.chainId);
    if(!chain)this.#impactChains.set(cause.chainId,chain=new ImpactChain());
    if(!chain.ready(t.id))return;
    const result=chain.release(t.id,at,direction,wall,speed,impact,{
      targets:this.#host.targets,
      visible:(a,b)=>this.#host.impactEligible?.(b)!==false&&this.#host.canAffect?.(a,b)!==false,
      burning:id=>(this.#burns.get(id)?.expiresAt??0)>this.#time,
      apply:(target,amount)=>{
        const hit=id+':'+element+':'+target.id;
        const cmd:BuildCommand={type:'damage',targetId:String(target.id),amount,source:'secondary',cause,id:hit};
        if(element==='fire'){
          if(!this.#ignite(target,cmd,amount,1000))return false;
          this.#elements.checkThermalShock(target,cause,hit);
        }else{
          if(!this.#damage(target,amount,cmd,'weapon'))return false;
          // A secondary bolt can prime a follow-up shot, never another primary network.
          if(element==='arc')this.#elements.shock(target,175,cause,hit,'crosslink');
        }
        return true;
      },
    });
    if((element==='ice'&&!impact.burstOwner)||result.hits.length)this.#host.elementalImpact?.(at,result);
  }

  #bodyImpact(from:MutationTarget,other:MutationTarget,launch:Launch,speed:number,stampede=false,carried?:Launch['carried']){
    const {cause,commandId}=launch;
    if(other.arrivalProtected||speed<240||cause.depth>=BUILD_LIMITS.maxDepth)return;
    const next={chainId:cause.chainId,depth:cause.depth+1},id=commandId+':ram:'+other.id;
    const angle=Math.atan2(launch.y,launch.x);
    this.#host.bodyHit?.(other,angle,speed);
    if(!launch.ballistic)return;
    // Chain Reaction runs first. Preserve its redirect and contact history even
    // if its damage already killed the recipient and only a moving corpse remains.
    const transfer=this.#launches.get(other.id);
    const linked=transfer?.cause.chainId===cause.chainId&&transfer.cause.depth===next.depth;
    const amount=Math.min(18,speed*.014);
    if(!((linked||stampede)&&transfer?.ghost)&&!this.#damage(other,amount,{
      type:'damage',targetId:String(other.id),amount,source:'secondary',cause:next,id
    },'weapon'))return;
    if(speed>=450){
      const bearing=linked?Math.atan2(transfer.y,transfer.x):angle;
      const live=this.#host.targets().find(t=>t.id===other.id&&t.health>0);
      const inherit=stampede?speed*.80:linked?speed*.68:Math.min(520,speed*.45);
      const force=inherit*enemyMassFactor(this.#massProfile(other).kg);
      if(this.#startLaunch(live??other,Math.cos(bearing)*force,Math.sin(bearing)*force,next,id,480,!live,linked,undefined,'weapon-impact',true)){
        const outgoing=this.#launches.get(other.id)!;
        outgoing.touched.add(from.id);
        if(!live)outgoing.carried=carried;
      }
    }
    launch.x*=.76;launch.y*=.76;
  }

  #stepLaunches(deltaMs: number): void {
    const movedSupport=new Map<string,{count:number;at:MutationTarget}>();
    for (const [id, launch] of [...this.#launches]) {
      if (this.#launches.get(id) !== launch) continue;
      const before = launch.ghost ?? this.#host.targets().find((target) => target.id === id && target.health > 0);
      if (!before||before.arrivalProtected) { this.#endLaunch(id,launch); continue; }
      this.#remember(before);
      const from=this.#positions.get(id)!;
      let speed = Math.hypot(launch.x, launch.y);
      const dx = launch.x * deltaMs / 1000;
      const dy = launch.y * deltaMs / 1000;
      if(!Number.isFinite(dx)||!Number.isFinite(dy)){this.#endLaunch(id,launch);continue;}
      let blocked: boolean;
      if (launch.ghost) {
        const moved = this.#host.moveCorpse(before, dx, dy);
        launch.ghost = { ...before, x: moved.x, y: moved.y };
        blocked = moved.blocked;
      } else blocked = this.#host.move(id, dx, dy).blocked;
      const current = launch.ghost ?? this.#host.targets().find((target) => target.id === id && target.health > 0);
      if (!current) { if(this.#launches.get(id)===launch)this.#endLaunch(id,launch); continue; }
      const owner = launch.owner;
      if (!launch.ghost && (current.x!==from.x||current.y!==from.y)) {
        this.#host.stationEvent?.({kind:'launch-path',actor:id,action:launch.commandId,producer:launch.producer,from,to:current,anchor:owner?.anchor});
        this.#elements.checkLaunchedOrbSegment(from,current);
      }
      if (owner && !owner.reported && !launch.ghost && this.#launches.get(id) === launch) {
        const { x, y } = owner.anchor;
        if (Math.hypot(current.x - x, current.y - y) < Math.hypot(from.x - x, from.y - y)) {
          owner.reported = true;
          this.#host.cardWorked?.(owner.kind, x, y);
        }
      }
      this.#remember(current);
      const contacts:Array<{target:MutationTarget;entry:number}>=[];
      const travelledX=current.x-from.x,travelledY=current.y-from.y;
      if(!launch.ghost&&(travelledX||travelledY)&&this.#pendingSupportPush.get(launch.cause.chainId)?.delete(id)){
        const prior=movedSupport.get(launch.cause.chainId);
        if(prior)prior.count++;else movedSupport.set(launch.cause.chainId,{count:1,at:current});
      }
      if(travelledX||travelledY){
        const targets=this.#host.targets();
        for(let i=0;i<Math.min(targets.length,BUILD_LIMITS.maxEncounterEvents);i++){
          const other=targets[i];
          if(other.health<=0||launch.touched.has(other.id))continue;
          const entry=sweptCircle(from,current,other,other.radius+current.radius);
          if(entry===null||entry===0&&travelledX*(other.x-from.x)+travelledY*(other.y-from.y)<=0)continue;
          const contact={x:from.x+travelledX*entry,y:from.y+travelledY*entry};
          if(this.#host.canAffect?.(from,contact)===false||this.#host.canAffect?.(contact,other)===false)continue;
          contacts.push({target:other,entry});
        }
      }
      contacts.sort((a,b)=>a.entry-b.entry||a.target.id-b.target.id);
      for(const {target:other,entry}of contacts){
        if(other.arrivalProtected||!this.#host.targets().some(t=>t.id===other.id&&t.health>0))continue;
        launch.touched.add(other.id);
        const carried=launch.ballistic&&speed>=450?this.#impactElement(other.id,true):undefined;
        const point={x:from.x+travelledX*entry,y:from.y+travelledY*entry};
        const direction={x:launch.x/speed,y:launch.y/speed};
        const impact=speed>=240?this.#contact(id,launch):undefined;
        this.#host.launchCollision?.(from,other,false);
        const stampede=this.evolution.body(other,Math.atan2(launch.y,launch.x),speed,!!launch.ghost);
        this.#remember(other);
        if(this.#dispatch({ id: `${launch.commandId}:body:${other.id}`, cause: launch.cause, type: 'body-collision', targetId: String(other.id), impulse: speed, direction: { x: launch.x, y: launch.y } },()=>this.#elements.slam('body',current,point,{x:-direction.x,y:-direction.y},launch.cause,`${launch.commandId}:body:${other.id}`,impact))){
          this.#chainReaction(current,other,launch,speed,launch.cause,`${launch.commandId}:body:${other.id}`);
          this.#bodyImpact(current,other,launch,speed,stampede,carried);
          if(impact)this.#releaseImpact(current,launch,impact,point,direction,speed);
          speed=Math.hypot(launch.x,launch.y);
        }
      }
      if (blocked) {
        if(!launch.ghost){
          this.#host.launchCollision?.(from,current,true);
          // A lethal environmental collision can hand off the body at its final wall pose.
          const stopped=this.#launches.get(id);
          if(stopped===launch&&stopped.ghost)this.#host.moveCorpse(stopped.ghost,0,0);
        }
        if(this.#launches.get(id)===launch)this.#endLaunch(id,launch);
        const to={x:from.x+dx,y:from.y+dy},reverse={x:-launch.x/speed,y:-launch.y/speed};
        const contact=this.#host.wallContact?.(current,to)??{x:current.x,y:current.y,normal:reverse};
        const normal=contact.normal.x||contact.normal.y?contact.normal:reverse;
        // The wall itself can finish a stunned carrier after launch ownership ends.
        const impact=this.#contact(id,launch,true);
        const wallId=launch.commandId+':wall';
        const accepted=this.#dispatch({id:wallId,cause:launch.cause,type:'wall-hit',targetId:String(id),impulse:speed,
          ...(this.form('seismic-impact')?{normal}:{})},()=>{
          this.#host.wallSlam?.(current,to,speed,contact);
          this.#elements.slam('wall',current,contact,normal,launch.cause,wallId,impact);
        });
        if(accepted){
          // Trace from the resolved body centre, on the playable side of cover.
          if(impact&&(impact.element!=='arc'||this.#killed.has(id)))
            this.#releaseImpact(current,launch,impact,current,normal,speed,true);
          else if(!launch.ballistic&&this.#bodyBreak()&&this.#stacks(id)>0&&!this.#killed.has(id))
            this.#triggerShatter(current,{chainId:launch.cause.chainId,depth:launch.cause.depth+1},wallId+':wall-shatter');
        }
        continue;
      }
      if(launch.flight){
        const f=launch.flight,age=f.age+deltaMs;
        if(age>=f.duration){
          const impact=this.#contact(id,launch);
          if(impact&&impact.element!=='ice')
            this.#releaseImpact(current,launch,impact,current,{x:launch.x/speed,y:launch.y/speed},speed);
          if(f.weaponHit){
            launch.x*=LANDING_SPEED_FRACTION;
            launch.y*=LANDING_SPEED_FRACTION;
          }
          launch.flight=undefined;
          this.#host.landed?.(current,f.speed);
        }else f.age=age;
      }
      launch.remainingMs -= deltaMs;
      const decay = Math.exp(-launch.drag * deltaMs / 1000);
      launch.x *= decay;
      launch.y *= decay;
      if ((launch.remainingMs <= 0 || !launch.ghost && speed < 10)&&this.#launches.get(id)===launch) this.#endLaunch(id,launch);
    }
    for(const [chain,{count,at}] of movedSupport){
      this.#pendingSupportPush.delete(chain);
      this.#host.cardWorked?.('shock-absorber',at.x,at.y,`Pushed ${count}`);
    }
    for(const [chain,ids] of this.#pendingSupportPush)
      if(![...ids].some(id=>this.#launches.get(id)?.cause.chainId===chain))this.#pendingSupportPush.delete(chain);

  }
}
