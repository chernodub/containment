import { MORTAR_DELAY_MS, MORTAR_POOL_SECONDS, MORTAR_RADIUS, QUILL_ANGLES, QUILL_SPEED, QUILL_RADIUS, lightHunter, ranged, swarms, plated, type Shooter } from './game/enemies/speciesTactics';
import {grenadeHeight} from './game/combat/grenadeArc';
import type { StationHost, StationInput } from './game/roguelike/stations/events';
import { createReentry } from './game/infinite/arena';
import { advanceInfiniteProgression } from './game/infinite/progression';
import { InfiniteRun, readInfiniteBest } from './game/infinite/InfiniteRun';
import type { InfiniteAssists } from './game/infinite/types';
import { RIG_CATALOG, ABILITY_CATALOG } from './game/abilities/catalog';
import { StationRuntime, type StationReceipt } from './game/roguelike/StationRuntime';
import type { Mark } from './game/roguelike/stations/GunneryRuntime';
import { BANK_WARRANT, ICE_STITCH, PILOT_LIGHT, RETURN_ROUND, SWITCHYARD, SPOTTER_SIGHT, RETURN_PAD, SURVEY_POST, type GunneryLinkId, isStationLinkId, stationLinks, iceStitchOutcome, isCryoChillProducer, isPayableStationCard, isRevivedStationCard, type CryoChillProducer, type StationLinkId } from './game/roguelike/stations';
import {formatDamage} from './game/formatDamage';
import {SupportHandling,supportAmount,type SupportShot} from './game/roguelike/SupportHandling';
import {HANDLING, handlingOf, handlingNumber, isAmplifierId, isHandlingId, type HandlingForm} from './game/roguelike/handlingVariants';
import {MAX_ACTIVE_ENEMIES} from './game/constants';
import type {RepairDecision} from './game/roguelike/types';
import {floorChoicePair} from './game/waves/FloorChoices';
import {wardenOpeningAim,wardenOpeningSpawn} from './game/waves/WardenOpening';
import {demonstratedAugment,rigDrillPlan} from './game/waves/RigDrill';
import {boonStat} from './game/roguelike/boonStats';
import {abilityStat} from './game/abilities/abilityStats';
import {TRANSFORMATIVE_AUGMENT_PAIRS,TRANSFORMATIVE_AUGMENT_IDS,type AugmentId} from './game/abilities/augmentCatalog';
import {EARLY_LOCKER} from './game/roguelike/economy';
import {ROOM_TEMPLATES} from './game/roguelike/roomTemplates';
import {mapPlan} from './game/maps';
import {SHAFT_APPROACH,shaftGallery,shaftLunge} from './game/maps/serviceShaftLanding';
import {stageCoverLesson,type CoverLesson} from './game/waves/CoverLesson';
import {segmentIntersectsRect} from './game/input/aimAssist';
import {WEAPONS,PLASMA_RETAINED_DAMAGE,ROCKET_ARM_DISTANCE} from './game/combat/catalog';
import {AWAKENING_DRILL} from './game/waves/authoredEncounters';
import {BOSS_BODIES,guardianRadius} from './game/enemies/bossDefinitions';
import {SERVICE_IDS,serviceRepairAmounts,serviceCost,serviceStock,availableAugmentUpgrades,GUARDIAN_PAYOUTS,GUARDIAN_SUPPLY_DEPTH,GUARDIAN_ROUTE_DEPTH,GUARDIAN_ROUTES,GUARDIAN_SUPPLIES,fieldWorkshopDepth,fieldInfirmaryHealth,detourOffers,type ServiceId,type DetourChoice} from './game/roguelike/economy';
import {addMutation,upgradeBuildAugment} from './game/roguelike/builds';
import {markExpeditionAllocation,recordExpeditionPurchase} from './game/roguelike/expedition';
import {PERKS,STOCK} from './game/roguelike/outfit';
import {EXPEDITION_BOONS,DIFFICULTIES,difficultyId,incomingDamageLimit,onePickRelief,latePressureProgress,type DifficultyId} from './game/difficulty';
import {ExchangeHistory, type LastExchange, type DamageOrigin} from './game/enemies/LastExchange';
import {MELEE_ATTACKS, meleeStrikeContains, type MeleeStrikeShape} from './game/enemies/meleeAttacks';
import {ENEMY_ATTACK_SHAPES} from './game/enemies/attackShapes';
import {PresentationBudget} from './game/abilities/PresentationBudget';
import {AbilitySystem,type AbilityHazardSink} from './game/abilities/AbilitySystem';
import type {AbilityEvent,AbilityId,AbilitySlot,RigId} from './game/abilities/contract';
import {RunStats,type DamageCardKey,type DamageSource,type IncomingDamageOrigin} from './game/abilities/RunStats';
import {chooseExpeditionRig} from './game/roguelike/expedition';
import {enemyShotRadius,enemyVisualRadius,sweptCircle} from './game/combat/enemyContact';
import {moveMarine} from './game/world/marineMovement';
import {wallContact} from './game/world/wallContact';
import type {BoonEffect,BoonSiteVisitor} from './game/roguelike/ElementalRuntime';
import {familyBonuses} from './game/roguelike/builds';
import {CombatSystem,ProjectileHitTracker,calculateSplashDamage,type ProjectileRequest} from './game/combat/CombatSystem';
import {EnemySystem,type EnemyEvent,type EnemyCommitment,type EnemySnapshot,type EnemySpawnOptions} from './game/enemies/EnemySystem';
import {QueenBossSystem,type QueenBossEvent} from './game/enemies/QueenBossSystem';
import {ENEMIES,enemyBodyRadius} from './game/enemies/catalog';
import {COUNTERATTACK_KILLS_PER_CREDIT,FODDER_DAMAGE_SCALE,FODDER_SIPHON_KILLS,fodderSiphon} from './game/waves/swarmTuning';
import type {StandardEnemyId} from './game/enemies/types';
import {PickupSystem,type PickupKind} from './game/pickups/PickupSystem';
import {EncounterDirector,type EncounterEvent} from './game/waves/EncounterDirector';
import {armoryGuardian} from './game/roguelike/economy';
import {FacilityNavigation,type IngressNavigation} from './game/world/FacilityNavigation';
import {airspace,hatchLanding,ingressCandidate,createExpeditionGeometry,canOccupyExpedition,canTraverseExpedition,hasClearExpeditionShot,clipExpeditionLane} from './game/world/expeditionGeometry';
import {laterCacheRooms,expeditionDealerEdition,expeditionDealtSignal,holdExpeditionChoice,expeditionSaveFields,rerollExpedition,createExpedition,completeExpeditionRoom,claimExpeditionOffer,claimExpeditionResources,chooseExpeditionRoute,defeatExpedition,restoreExpedition,expeditionClaimPending,expeditionRewardOffers,expeditionRewardSource,expeditionSalvageValue,expeditionSignalOptions,expeditionFollowUp,expeditionPartPreview,expeditionCacheStep,expeditionActiveHazard,expeditionActiveReward,expeditionHazardWager,expeditionBroodPiece,expeditionHazardKind,expeditionHazardLock,expeditionHazardOptions,type Expedition,type ExpeditionStartOptions} from './game/roguelike/expedition';
import {abilityDivision,abilityKey,BOON_META,dominantDivision,equippedAbilities,kitOf,ownedWeaponCore,requirementsMet,type RewardSourceId} from './game/roguelike/divisions';
import {DRAFT_TUNING,changesPlay,isNewHandling,moduleHandlingFor,finalFittingChoice,legalTransformativeAugments as legalAugments,type DraftOffer} from './game/roguelike/cacheDraft';
import {progressionFor} from './game/roguelike/progression';
import {orderRoom,orderRecovery} from './game/roguelike/orderJunctions';
import {generateRun} from './game/roguelike/run';
import {authorizeExpeditionDestruction} from './game/roguelike/expedition';
import {RIFLE} from './game/campaign/screenplay';
import {Meridian, type CampaignFrame} from './game/campaign/Meridian';
import {isPassengerMessage, type PassengerMessage} from './game/campaign/recordings';
import {storyRoomFor,SACRIFICE_ENDING} from './game/roguelike/storyRooms';
import type {ElementalImpact, FlightVisitor} from './game/roguelike/elementalImpact';
import {buildBoonMeta, SIGNATURE_META, type BoonVisualMeta} from './game/roguelike/boonMeta';
import {MutationRuntime,type MutationTarget} from './game/roguelike/MutationRuntime';
import {loadCheckpoint,CheckpointSession,decodeProtocolOutcome,recordLastProtocolOutcome,savedReturnForm,paymentSignature,type ClosingLesson,type LastProtocolOutcomes,type StorageLike} from './game/roguelike/checkpoints';
import type {MutationId,Point,RunNode} from './game/roguelike/types';
import {contractFor,contractIndex,contractSector,CONTRACT_ENDS,CONTRACT_PROFILE_KEY} from './game/roguelike/contracts';
import {RoomConditionRuntime,onConditionZone} from './game/roguelike/RoomConditionRuntime';
import {shipCondition,isJunction,BROOD_HATCH_MS,CONDITION_LIGHT_RADIUS} from './game/roguelike/shipConditions';
import {storyOpening} from './game/waves/authoredEncounters';
import type {WeaponId} from './game/combat/types';
type RearHit={kind:'plasma'|'carry'|'rounds'|'modifier';scale:number;native:number};
export type GameEffect={
 /** A body can die before the renderer sees its first live snapshot. */
 fodder?:true;
 /** Presentation-only boon escalation & identity metadata; never affects simulation. */
 meta?:BoonVisualMeta;
 /** Presentation-only Berth 13 specialization firing/impacting on this shot/hit/explosion. */
 spec?:import('./game/combat/CombatSystem').WeaponSpecId;
 /** Presentation-only 0..1 plasma heat at discharge (for Redline escalation). */
 heatFraction?:number;
 /** Presentation-only secondary origin / health vs armor cue flag. */
 fromX?:number; fromY?:number; healthRestore?:boolean;
 /** Presentation-only bounded victim coordinates for multi-crown bursts (e.g. Zero Kelvin, Frost Pocket). */
 victims?:readonly {readonly x:number;readonly y:number}[];
 /** Presentation-only Bull Rush state & form flags for muzzle/arc cues. */
 bullRush?:boolean; bullRushForm?:'a'|'b';
 elitePower?:import('./game/enemies/elitePowers').ElitePowerId;elitePhase?:'warning'|'active'|'break';
 secondPulse?:number;
 signature?:import('./game/roguelike/EvolutionRuntime').Signature;
 form?:import('./game/roguelike/evolutions').Form;
 elementalImpact?:ElementalImpact;
 bodyImpact?:true;
 leak?:true; shardXp?:number; pickupKind?:PickupKind;
 /** Presentation-only outward surface normal at impact. */
 hitNormal?:{readonly x:number;readonly y:number};
 /** Presentation-only damage / target health ratios & splits for impact scaling. */
 damageRatio?:number;
 healthFraction?:number;
 absorbedByArmor?:number;
 healthDamage?:number;
 overkill?:number;
 critKind?:'precision'|'finisher'|'exposed'|'weak-plate'|'fifth-rail'|'redline'|'brittle'|'ambush'|'bull-rush';
 critMultiplier?:number;
 knockbackApplied?:{readonly x:number;readonly y:number};
 blastFalloff?:number;
 /** Only a confirmed second body may display a piercing accent. */
 pierced?:RearHit['kind']; precision?:true; pellets?:number;
 /** Presentation-only read-only magazine state at shot frame 0 (low-mag pitch / empty ping). */
 magazine?:number; magazineCapacity?:number;
 /** Presentation-only flag marking a hand-thrown grenade blast/hit. */
 grenade?:true;
 postPayment?:{card:'survey-post';recipients:readonly number[]};flightDeckPayment?:{card:'return-pad'|'cold-crossing';recipients:readonly number[];frozen:number;points?:readonly {x:number;y:number}[]};quietTracer?:true;returnAccent?:{x:number;y:number};stationReceipt?:StationReceipt;outcome?:string;protocol?:import('./game/roguelike/checkpoints').CapstoneId;firstProtocolTrigger?:true;protocolNote?:import('./game/combat/CombatSystem').ProtocolNote;pod?:boolean;guardian?:'warden'|'matron';grilleEscorts?:number;arrivalSwing?:'strike'|'recovery';reserveCut?:{count:number;family:StandardEnemyId;closedEntry?:string};shutterBroken?:true;plateBroken?:true;shellGuard?:true;exposedHit?:true;floorChoice?:string;planReaction?:true;selfBlast?:{distance:number;radius:number};incomingSource?:IncomingDamageOrigin['source'];encounterCue?:'flank'|'crossfire'|'priority'|'escort-broken'|'pincer-broken';cueX?:number;cueY?:number;meleeShape?:MeleeStrikeShape;strongBite?:boolean;dangerWeight?:'low';sourceX?:number;sourceY?:number;ability?:AbilityEvent;damage?:number;lethal?:boolean;source?:DamageSource;card?:DamageCardKey;impulse?:number;contact?:'damage'|'armor'|'blocked'|'wall';rocketUnarmed?:true;wall?:{x:number;y:number};shotId?:string;type:'brood-heal'|'elemental-impact'|'landing'|'protocol-trigger'|'breach-departure'|'spitter-escort-arrived'|'guardian-reserve-committing'|'guardian-reserve-held'|'story-hold-grace'|'recovery-grille-closed'|'recovery-escort-entered'|'ability'|'melee-miss'|'recovery-stagger'|'wall-slam'|'shot'|'hit'|'corpse'|'explosion'|'acid'|'hurt'|'pickup'|'sync-corpse'|'ambush'|'enemy-attack'|'enemy-warning'|'arrival-recovery'|'arrival-wound'|'reserve-cut'|'boon'|'card-paid';boon?:BoonEffect;elements?:readonly ('ice'|'poison'|'fire')[];x:number;y:number;id?:number;vx?:number;vy?:number;radius?:number;weapon?:WeaponId;family?:StandardEnemyId;elite?:boolean;angle?:number;targetId?:number;targetX?:number;targetY?:number;durationMs?:number};
type DamageHitDetails={applied:boolean;died:boolean;absorbedByArmor:number;healthDamage:number;damage:number;overkill:number;damageRatio?:number;healthFraction?:number;plateBroken?:true;shellGuard?:true;exposedHit?:true;critKind?:GameEffect['critKind'];critMultiplier?:number;knockbackApplied?:{readonly x:number;readonly y:number};family?:StandardEnemyId;elite?:boolean;guardian?:'warden'|'matron';pod?:boolean};
type DamageHitMeta={angle?:number;hitNormal?:{readonly x:number;readonly y:number};blastFalloff?:number;sourceX?:number;sourceY?:number;finisher?:boolean;critKind?:GameEffect['critKind'];critMultiplier?:number;grenade?:true;onBeforeEvents?:(details:DamageHitDetails)=>void};
const CRIT_PRIORITY:Readonly<Record<NonNullable<GameEffect['critKind']>,number>>=Object.freeze({
 finisher:9,'fifth-rail':8,precision:7,'weak-plate':6,brittle:5,redline:4,'bull-rush':3,ambush:2,exposed:1,
});
export type GameInput={x:number;y:number;fire:boolean;angle:number|null;autoAim:boolean;aimPoint?:{x:number;y:number}|null};
type CrossfireContact={shot:string;target:MutationTarget;weapon:WeaponId;swap:number;at:number};
type ShotReceipt=import('./game/roguelike/EvolutionRuntime').Volley & {hit:boolean;swap:number;stationPrimaryId?:number;crossfireUsed?:true;support?:SupportShot};
export type Bullet={spitTarget?:{x:number;y:number};supportingCover?:ReturnType<typeof createExpeditionGeometry>['blockers'][number];returnContacts?:number[];stationFirst?:{id:number;died:boolean};lastExit?:{x:number;y:number};rear?:RearHit;bulwarkBoosted?:boolean;hostileOwner?:number;hostileFamily?:Shooter;firedAt?:number;preview?:true;previewAt?:number;sourceX?:number;sourceY?:number;visualMuzzle?:{x:number;y:number;z:number;distance:number};x:number;y:number;life:number;kind:'player'|'grenade'|'hazard';request:ProjectileRequest;tracker:ProjectileHitTracker;hitReceipt?:ShotReceipt};
export type Pool={id:number;x:number;y:number;radius:number;life:number;warning:number;damage:number;tick:number;mortarOwner?:number;fromX?:number;fromY?:number;spitterOpening?:true;leak?:true};
const IDLE:GameInput={x:0,y:0,fire:false,angle:null,autoAim:false};
const SPITTER_PROJECTILE_RADIUS=ENEMY_ATTACK_SHAPES.spitterProjectileRadius;
const EARLY_SPIT_IMPACT_RADIUS=128;
const RELAY_RACKS_SHUTTER_SPITTER={x:670,y:142};
/** A standing body overlapping a shot line by less than this is a graze, too fine to forecast a block from. */
const GUNNERY_GRAZE=6;
/** Seconds of play between two repeat notices of one card; a card's first payment of a room is never held back. */
const CARD_NOTICE_GAP=4;

const SIEGE_DURATION_MS=12000;

export class DepthGame {
 private presentation=new PresentationBudget(e=>this.emit(e));
 abilities:AbilitySystem;private runStats=new RunStats();private aimPoint:{x:number;y:number}|null=null;private runSequence=1729;private feedbackBatch=false;private feedback=new Map<string,GameEffect>();
 get stats(){return this.runStats.snapshot;}
 get diagTelemetry(){return{supportPayments:Object.fromEntries(this.runStats.supportPayments),supportControlMs:Object.fromEntries(this.runStats.supportControlMs),supportSpeed:Object.fromEntries(this.runStats.supportSpeed),boonProcCounts:Object.fromEntries(this.runStats.boonProcCounts),evolutionDamage:Object.fromEntries(this.runStats.evolutionDamage)};}
 /** Where creatures are about to climb in. */
 get incoming():readonly Readonly<{x:number;y:number}>[]{return this.pending;}
 private readonly stations=new StationRuntime();
 private settlingStation = false;
 private readonly stationHost: StationHost = {
  player: ()=>this.player,
  controlLaunch: (id,velocity)=>this.mutations.controlLaunch(id,velocity),
  launched: id=>this.mutations.isLaunched(id),
  owns: id=>!!this.combat.build.stationCards?.includes(id),
  mark: now=>this.stations.projectileMarkId(now),
  site: id=>this.stations.site(id),
  targets: ()=>this.targets(),
  visible: (from,to)=>this.hasClearShot(from,to),
  statuses: id=>this.mutations.statuses(id),
  cryoWitness: (id,horizon)=>!!this.mutations.cryoWitness(id,horizon),
  position: (target,ms)=>this.gunneryPosition(target,ms,true),
  canDeckStagger: (target,ms)=>{
   const before=this.enemies.getSnapshot(target.id);
   return !!before&&!target.arrivalProtected&&(before.stunRemainingMs??0)<ms;
  },
  deckStagger: (target,ms)=>{
   if(!this.stationHost.canDeckStagger(target,ms))return false;
   this.enemies.stagger(target.id,ms);
   return (this.enemies.getSnapshot(target.id)?.stunRemainingMs??0)>=ms;
  },
  deckFreeze: (target,ms)=>this.mutations.freezeForStation(target,ms),
  deckPaid: (id,at,outcome,recipients,frozen,points)=>{
   this.deckReceiptBodies=this.deckReceiptStep===this.elapsed?[...this.deckReceiptBodies,...recipients]:recipients;
   this.deckReceiptStep=this.elapsed;
   this.returnPadSpeedUntil=this.elapsed+1.0;
   const padSite=this.stations.flightDeckSite();
   if(padSite&&padSite.landing){
    this.presentation.push({
     type:'boon',boon:id==='cold-crossing'?'frost':'shield',
     x:id==='cold-crossing'?padSite.at.x:padSite.landing.x,
     y:id==='cold-crossing'?padSite.at.y:padSite.landing.y,
     targetX:id==='cold-crossing'?padSite.landing.x:padSite.at.x,
     targetY:id==='cold-crossing'?padSite.landing.y:padSite.at.y,
     radius:id==='cold-crossing'?115:80,
     ...(points?.length?{victims:points}:{}),
     meta:{id,tier:id==='cold-crossing'?3:2,stacks:id==='cold-crossing'?frozen:recipients.length},
    });
   }
   this.emit({type:'card-paid',card:`boon:${id}`,x:at.x,y:at.y,outcome,flightDeckPayment:{card:id,recipients,frozen,points}});
   this.combat.recordProtocolTrigger(id,at,undefined,undefined,outcome);
  },
  strike: (card,target,amount)=>{
   const previous=this.settlingStation, burning=!!this.mutations.statuses(target.id).burning;this.settlingStation=true;
   let died=false;
   try {
    const receipt=this.damage(target.id,amount,undefined,'boon',true,undefined,undefined,`boon:${card}`,undefined,false);
    died=receipt.died;
    if(died)this.mutations.kill(target,'secondary');
    return receipt;
   } finally {
    this.settlingStation=previous;
    // A tool's kill of a burning foe still reaches Kiln Door. A link's own kills stay quiet, so jets never chain.
    if(died&&(card===RETURN_PAD.id||card===SURVEY_POST.id))this.stationEvent({kind:'kill',actor:target.id,at:{x:target.x,y:target.y},burning});
   }
  },
  stagger: (target,ms)=>{
   const before=this.enemies.getSnapshot(target.id);
   if(!before||target.resistant||target.immovable||target.arrivalProtected||(before.stunRemainingMs??0)>=ms)return false;
   this.enemies.stagger(target.id,ms);
   return (this.enemies.getSnapshot(target.id)?.stunRemainingMs??0)>=ms;
  },
  launch: (target,velocity)=>{
   const previous=this.settlingStation;this.settlingStation=true;
   try {return this.mutations.launchAbility(target,velocity.x,velocity.y);}
   finally {this.settlingStation=previous;}
  },
  postPaid: (at,recipient)=>{
   const postSite=this.stations.fieldworksSite();
   const from=postSite?.at??at;
   this.presentation.push({
    type:'boon',boon:'shield',x:from.x,y:from.y,targetX:at.x,targetY:at.y,
    angle:Math.atan2(at.y-from.y,at.x-from.x),radius:85,
    meta:{id:'survey-post',tier:2},
   });
   this.emit({type:'card-paid',card:'boon:survey-post',x:at.x,y:at.y,outcome:'Shoved from post',postPayment:{card:'survey-post',recipients:[recipient]}});
  },
  ignite: (target,tick,ms,id)=>{
   const previous=this.settlingStation;this.settlingStation=true;
   try {return this.mutations.stationBurn(target,tick,ms,id);}
   finally {this.settlingStation=previous;}
  },
  shock: (target,ms,producer)=>{
   const previous=this.settlingStation;this.settlingStation=true;
   try {this.mutations.applyAbilityStatus(target,'shock',ms,undefined,undefined,false,'arc',producer);return true;}
   finally {this.settlingStation=previous;}
  },
  effect: (boon,from,to,radius,durationMs)=>{
   this.presentation.push({type:'boon',boon,x:from.x,y:from.y,targetX:to?.x,targetY:to?.y,radius,durationMs});
  },
  settled: receipt=>{
   const {link,origin,endpoint,outcome,points}=receipt;
   const boonKind=link==='cold-storage'?'frost':link==='loop-current'||link==='ground-wire'?'arc':link==='firebreak'||link==='kiln-door'?'combustion':'impact';
   this.presentation.push({
    type:'boon',boon:boonKind,x:origin.x,y:origin.y,targetX:endpoint.x,targetY:endpoint.y,
    angle:Math.atan2(endpoint.y-origin.y,endpoint.x-origin.x),
    radius:link==='firebreak'?160:link==='kiln-door'?140:link==='pile-driver'?175:link==='cold-storage'?120:72,
    ...(points?.length?{victims:points}:{}),
    meta:{id:link,tier:3,stacks:receipt.recipients.length},
   });
   this.cardPaid(`boon:${link}`,origin.x,origin.y,!this.combat.protocolTriggers[link],outcome,receipt);
   this.combat.recordProtocolTrigger(link,origin,undefined,Math.atan2(endpoint.y-origin.y,endpoint.x-origin.x),outcome);
  },
 };
 /** Presentation only: the bodies the latest pad step acted on, so its receipt can be placed clear of them. */
 deckReceiptBodies:readonly number[]=[];
 private deckReceiptStep=-1;
 private returnPadSpeedUntil=-1;
 private hasExpansionStation() {
  const cards=this.combat.build.stationCards;
  return cards?.includes(RETURN_PAD.id)||cards?.includes(SURVEY_POST.id);
 }
 private stationEvent(event: StationInput) {
  if(this.settlingStation||!this.hasExpansionStation())return;
  this.stations.accept({...event,now:this.elapsed*1000},this.stationHost);
 }
 get surveyPostSite(){
  const site=this.stations.fieldworksSite(),now=this.elapsed*1000;
  if(!site||this.status!=='playing'||site.until<=now)return;
  const shoved=site.shoved,body=shoved&&now<shoved.at+450?this.targets().find(t=>t.id===shoved.actor):undefined;
  return {...site,remainingMs:site.until-now,
   // How far the shoved body's near edge is along its line, for the deck kick; undefined once the kick is over.
   kick:shoved&&now<shoved.at+450?{ms:shoved.at+450-now,angle:shoved.angle,from:shoved.from,
    length:body&&Math.max(0,(body.x-shoved.from.x)*Math.cos(shoved.angle)+(body.y-shoved.from.y)*Math.sin(shoved.angle)-body.radius)}:undefined,
   kiln:!!this.combat.build.stationCards?.includes('kiln-door'),
   flareMs:site.firedAt===undefined?0:Math.max(0,site.firedAt+300-now)};
 }
 get flightDeckSite(){
  const site=this.stations.flightDeckSite(),now=this.elapsed*1000;
  if(!site||this.status!=='playing'||site.until<=now)return;
  const speed=(this.roomCondition?.marineStagger||this.abilities.dashing?0:220)*
   this.abilities.moveSpeedMultiplier*this.mutations.surgeMultiplier()*this.support.surge()*(this.mutations.onGlacialPatch(this.player)?1.15:1)*(this.elapsed<this.returnPadSpeedUntil?1.35:1);
  return {...site,remainingMs:site.until-now,paidLaneMs:Math.max(0,(site.paidLaneUntil??0)-now),
   trapReady:!!this.combat.build.stationCards?.includes('firebreak')&&site.firedAt===undefined&&now>=(site.armedAt??Infinity),
   flareMs:site.firedAt===undefined?0:Math.max(0,site.firedAt+300-now),cue:this.stations.flightDeckCue(now,this.player,speed,this.stationHost)};
 }
 get spotterMarkId(){const id=this.stations.markId(this.elapsed*1000);return id!==undefined&&this.targets().some(t=>t.id===id&&t.health>0)?id:undefined;}
 /**
  * Presentation-only Spotter Sight view: the live mark id and any link setup the marine's next
  * direct shot could use. Read-only; native contacts still decide every mark and payment.
  */
 private gunneryReleaseStep=0;
 get gunneryView(){
  const cards=this.combat.build.stationCards,id=this.spotterMarkId,now=this.elapsed*1000;
  if(!cards?.includes(SPOTTER_SIGHT.id)||id===undefined)return undefined;
  const targets=this.targets(), mark=targets.find(t=>t.id===id);
  return {id,now,resistant:!!(mark?.resistant||mark?.immovable),spent:this.stations.markSpent(now,card=>cards.includes(card)),remainingMs:this.stations.markRemaining(now),lifetimeMs:SPOTTER_SIGHT.stats[0].value,
   cues:this.stations.cues(now,this.player,{owns:card=>cards.includes(card),targets:()=>targets,canDischarge:this.status==='playing'&&this.combat.canDischarge,shot:(t,moving)=>this.gunneryShot(t,targets,moving),
    incoming:(t,ms,accepts,moving)=>this.gunneryIncoming(t,targets,ms,accepts,moving),
    position:(t,ms,observeMotion)=>this.gunneryPosition(t,ms,observeMotion),
    steady:(t,ms)=>!!t.immovable||!this.mutations.isLaunched(t.id)&&(this.enemies.getSnapshot(t.id)?.stunRemainingMs??0)>ms,
    incomingBurn:(t,ms)=>{
     // Zones and cinder advance before enemy movement and projectile contact.
     const step=1000/60;
     // At discharge, this update's ability phase has already run, but its projectile sweep has not.
     const contactTick=Math.max(0,Math.ceil((ms-this.gunneryReleaseStep)/step-1e-9))*step;
     const position=(due:number)=>this.gunneryPosition(t,Math.max(0,Math.ceil(due/step-1e-9)-1)*step,true);
     return this.abilities.pendingPyroPulse(t,contactTick,position)||this.mutations.pendingCinderIgnition(t,contactTick,position);
    },
    slam:(t,ms)=>{
     const struck=this.abilities.pendingSlam(t,ms);
     if(struck==='kills'&&!this.enemies.getSnapshot(t.id)?.armor)return 'kills';
     return struck&&!t.resistant&&!t.immovable?'throws':undefined;
    },
    visible:(a,b)=>this.hasClearShot(a,b),cryo:(target,ms)=>!!this.mutations.cryoWitness(target,ms),
    thermal:(target,ms)=>this.mutations.thermalWitness(target,ms),grid:(target,ms)=>this.mutations.gridWitness(target,ms),
    burning:target=>this.mutations.statuses(target).burning})};
 }
 get iceStitchSetupCandidates(){
  if(this.spotterMarkId!==undefined||!this.combat.build.stationCards?.includes(ICE_STITCH.id))return [];
  const targets=this.targets();
  return this.stations.iceSetupCandidates(this.player,{
   targets:()=>targets,visible:(a,b)=>this.hasClearShot(a,b),
  });
 }
 /** Read-only Ice Stitch setup diagnostic for the campaign observer. */
 get iceStitchSetupStage(){
  return this.stations.iceSetupStage(this.elapsed*1000,this.player,{
   targets:()=>this.targets(),visible:(a,b)=>this.hasClearShot(a,b),
   cryo:id=>!!this.mutations.cryoWitness(id),
  });
 }
 private makeCombat(){return new CombatSystem((protocol,first,point,note,angle,outcome)=>{if(outcome)recordLastProtocolOutcome(this.lastProtocolOutcomes,protocol,outcome,handlingOf(this.combat.build,'piercing-rounds')??'original');this.presentation.push({angle,outcome,type:'protocol-trigger',protocol,firstProtocolTrigger:first?true:undefined,protocolNote:note,x:point.x,y:point.y,meta:buildBoonMeta(this.combat.build,protocol)});});}
 private lastProtocolOutcomes: LastProtocolOutcomes = {};
 protocolOutcome(id: string){return decodeProtocolOutcome(id,(this.lastProtocolOutcomes as Record<string,number>)[id]);}
 get returnRoundOutcomeForm(){return savedReturnForm(this.lastProtocolOutcomes['return-round']);}
 get returnRoundOutcome(){return this.protocolOutcome('return-round');}
 combat=this.makeCombat();boss=new QueenBossSystem();pickups=new PickupSystem(0,(a,b,r)=>canTraverseExpedition(this.geometry,a,b,r));
 expedition:Expedition;node:RunNode;geometry:ReturnType<typeof createExpeditionGeometry>;navigation:FacilityNavigation;enemies:EnemySystem;
 player={x:0,y:0,radius:16,angle:0,moving:false,vx:0,vy:0,firing:false,reloading:false};bullets:Bullet[]=[];pools:Pool[]=[];
 private lastWeaponDischargeAt=-Infinity;
 private readonly dynamicNavClear=(
  from:{x:number;y:number},
  to:{x:number;y:number},
  radius:number,
 ):boolean=>!this.abilities?.blocksMovement(from,to,radius);
 status:'menu'|'playing'|'paused'|'reward'|'route'|'dead'|'complete'='menu';kills=0;elapsed=0;roomRevision=0;
 private difficultyMode:DifficultyId='standard';
 // Keep the protections already in force for a live Veteran encounter.
 private keepVeteranRelief=false;
 get difficulty(){return this.survival?'standard':this.difficultyMode;}
 setDifficulty(value:DifficultyId){
  if(this.survival)return false;
  const id=difficultyId(value),rank={story:0,standard:1,veteran:2};
  const fresh=['menu','dead','complete'].includes(this.status);
  if(!fresh&&(this.status!=='paused'||rank[id]>rank[this.difficultyMode]))return false;
  if(!fresh&&!this.checkpoint.current())return false;
  const changed=id!==this.difficultyMode;
  if(changed)this.keepVeteranRelief=!fresh&&this.difficultyMode==='veteran'&&id==='standard'&&this.meridian?.stage!=='before';
  this.difficultyMode=id;
  if(!fresh){
   // Lowering difficulty while setting up the transmitter must apply to
   // the entire upcoming fight. Never replace a live encounter.
   if(changed&&this.meridian?.stage==='before'&&this.expedition.run.phase==='combat')this.director=this.makeDirector();
   const cp=this.checkpoint.snapshot();
   if(cp){
    const result=this.checkpoint.save({...cp,difficulty:id});
    this.checkpointState=result.status==='saved'?'saved':this.storage?'save-failed':'unavailable';
   }
  }
  return true;
 }
 private exchangeHistory=new ExchangeHistory();
 private finalExchange?:LastExchange;
 get deathExchange(){return this.finalExchange;}
 private entrySuit=0;
 private lastRepair?: RepairDecision;
 get repairDecision(){return this.lastRepair;}

 get depletedArrival(){
  const loss=this.stats.costliestRoom;
  return this.entrySuit<=65&&loss&&loss.leadingHit.room!==this.node.id
   ? {entrySuit:this.entrySuit,...loss}:undefined;
 }
 private recordRoomLoss(){
  const leading=this.roomDamage[0];
  if(leading)this.runStats.recordRoomLoss(
   this.roomDamageTotal,leading);
 }
 private roomDamageLedger=new Map<string,IncomingDamageOrigin & {amount:number}>();
 get roomDamageTotal(){return [...this.roomDamageLedger.values()].reduce((sum,entry)=>sum+entry.amount,0);}
 get roomDamage(){return [...this.roomDamageLedger.values()].sort((a,b)=>b.amount-a.amount).slice(0,3).map(value=>({...value}));}

 private readonly checkpoint:CheckpointSession;
 private checkpointState:'none'|'saved'|'save-failed'|'clear-failed'|'unavailable'='none';
 get checkpointStatus(){return this.checkpoint.conflict?'superseded':this.checkpointState;}
 refreshCheckpoint(){this.checkpoint.current();}
 get checkpointWarning(){
  if(this.checkpoint.conflict)return 'Another tab changed or removed the checkpoint. This run will no longer save. Return to the title to check Continue.';
  if(this.checkpointState==='clear-failed')return 'Could not remove the previous checkpoint. Reloading may restore an old run.';
  if(this.checkpointState==='save-failed')return 'Progress could not be saved. Leaving or reloading may lose progress or restore an older checkpoint.';
  if(this.checkpointState==='unavailable')return 'Saving is unavailable in this browser. Progress will be lost when you leave or reload.';
  return '';
 }
 get checkpointNote(){return this.checkpointWarning||(this.checkpointState==='saved'?'Checkpoint saved. Leaving a fight returns to the last saved choice or room boundary.':'No checkpoint saved yet. Complete a room to save progress.');}
 private discardCheckpoint(fresh=false){
  const cleared=fresh?this.checkpoint.start():this.checkpoint.clear();
  this.suppressSave=!cleared&&!this.checkpoint.conflict;
  this.checkpointState=cleared?'none':this.storage?'clear-failed':'unavailable';
 }
 private lastAbilityReady:Partial<Record<AbilitySlot,number>>={};
 private abilitySampleAt=-Infinity;
 private deathReadySlot:AbilitySlot|undefined;
 get deathReadyAbility(){return this.status==='dead'?this.deathReadySlot:undefined;}
 private sampleAbilityReadiness(){
  this.abilitySampleAt=this.elapsed;
  const slots=this.usableAbilities.slots;
  if(!slots)return;
  for(const slot of ['dash','tactical','power','overdrive'] as const)
   if(slots[slot]?.ready)this.lastAbilityReady[slot]=this.elapsed;
 }
 private plateRifleHits=0;
 private spawnNavigation=new Map<number,IngressNavigation>();
 private relayCrossfire=false;
 private relayVolleyId?:number;
 private consoleRelease=0;
 private get recoveryGrilles(){return this.grilleOverride??(this.difficulty==='standard'?'staged-side':false);}
 private recoveryGrilleState?:{x:number;y:number;angle:number;escorts:number;attackerId?:number;
  state:'waiting'|'closed'|'entered';changedAt:number;expiresAt:number;attackStarted?:true;grilleReserveCount?:number};
 get recoveryGrille(){
  const grille=this.recoveryGrilleState;
  if(grille&&(grille.attackerId!==undefined||this.usesManualGrilleLane&&this.consoleExchange)&&
   (grille.state==='waiting'||this.elapsed-grille.changedAt<2)){
   const {attackStarted:_,...visible}=grille;
   return {...visible,
    returnPosition:this.usesManualGrilleLane?this.consoleExchange?.landing:undefined,
    laneOccupied:this.usesManualGrilleLane&&this.consoleExchange!==undefined&&
      Math.hypot(this.player.x-this.consoleExchange.landing.x,this.player.y-this.consoleExchange.landing.y)<=62,
    returnArcCosine:this.recoveryGrilles==='staged-arc'?Math.cos(Math.PI/6):undefined,
    returnRange:this.recoveryGrilles===true?176:undefined,returnHalfWidth:64,
    returnAisleSide:this.recoveryGrilles==='staged-side'&&!this.usesManualGrilleLane};
  }
 }
 private findRecoveryAisle(lead:{x:number;y:number},approach:{x:number;y:number}){
  if(!hasClearExpeditionShot(this.geometry,approach,lead))return;
  const bearing=Math.atan2(lead.y-approach.y,lead.x-approach.x);
  for(const distance of [96,80,64]){
   for(const offset of [0,.2,-.2,.4,-.4]){
    const heading=bearing+offset;
    const point={x:lead.x+Math.cos(heading)*distance,y:lead.y+Math.sin(heading)*distance};
    if(canOccupyExpedition(this.geometry,point,32)&&hasClearExpeditionShot(this.geometry,approach,point))
     return {...point,angle:Math.atan2(lead.y-point.y,lead.x-point.x)};
   }
  }
 }
 private findLegacyGrille(lead:{x:number;y:number},reference:{x:number;y:number}){
  const bearing=Math.atan2(reference.y-lead.y,reference.x-lead.x);
  for(const offset of [Math.PI/2,-Math.PI/2,1,-1,.45,-.45,0,2,-2,Math.PI]){
   const angle=bearing+offset,point={x:lead.x+Math.cos(angle)*99,y:lead.y+Math.sin(angle)*99};
   if(canOccupyExpedition(this.geometry,point,25)&&hasClearExpeditionShot(this.geometry,reference,point))
    return {...point,angle:Math.atan2(lead.y-point.y,lead.x-point.x)};
  }
 }
 private get usesManualGrilleLane(){
  return (this.recoveryGrilles==='staged-side'||this.recoveryGrilles==='release-only')&&this.node.templateId==='manual-control-chamber';
 }
 private resolveRecoveryGrille(closed:boolean){
  const grille=this.recoveryGrilleState;
  if(!grille||grille.state!=='waiting')return;
  grille.state=closed?'closed':'entered';grille.changedAt=this.elapsed;
  let reserve=0;
  if(closed){
   reserve=this.director.reportRecoveryGrilleClosed(false);
   grille.grilleReserveCount=reserve;
   this.pending=this.pending.filter(spawn=>!spawn.grilleEscort);
  }
  this.presentation.push({type:closed?'recovery-grille-closed':'recovery-escort-entered',
   x:grille.x,y:grille.y,angle:grille.angle,grilleEscorts:grille.escorts+reserve});
 }
 private tickRecoveryGrille(){
  const grille=this.recoveryGrilleState;
  if(grille?.state!=='waiting')return;
  const attacker=grille.attackerId===undefined?undefined:this.enemies.getSnapshot(grille.attackerId);
  if(attacker?.meleePhase==='windup'||attacker?.meleePhase==='strike'||attacker?.meleePhase==='recovery')
   grille.attackStarted=true;
  const finished=grille.attackerId!==undefined&&(!attacker||grille.attackStarted&&attacker.meleePhase==='approach');
  if(this.elapsed>=grille.expiresAt||finished)this.resolveRecoveryGrille(false);
 }
 private consoleExchange?:{bait:{x:number;y:number};landing:{x:number;y:number};target:{x:number;y:number}};
 get manualExchange(){return this.consoleRelease>this.elapsed?this.consoleExchange:undefined;}
 private shaftApproach?:{id:number;readyAt:number};
 private residentialLane?:{plate:{x:number;y:number};side:{x:number;y:number}};
 private shaftIngress?:{beat:number;deckY:number;x:number};
 private platedLessonTarget:number|undefined;
 private promptedWeapons=0;
 private weaponLesson:{weapon:'plasma'|'rocket';target:number;until:number}|undefined;
 private coverLesson:CoverLesson|undefined;
 private readonly stagedCover=new Set<CoverLesson['cover']>();
 private blockedCombatRemovals=0;
 private departures=new Map<number,{flinchMs:number;elapsedMs:number;stalledMs?:number;bestDistance?:number;approach?:{x:number;y:number};waypoint?:{x:number;y:number};escort:boolean;guardian?:true;breach:{x:number;y:number}}>();
 private breakAnnounced=false;
 private broodPodsDestroyed=0;
 private director:EncounterDirector;private mutations:MutationRuntime;private pending:Array<{type:StandardEnemyId;x:number;y:number;elite:boolean;delay:number;guardian?:'warden'|'matron';options?:EnemySpawnOptions;carrierChild?:true;shutterSpitter?:true;approachLeadMs?:number;chilledArrival?:true;crossingEnd?:{x:number;y:number};interceptionEscort?:true;delayedHatch?:string;clutchHoldUntil?:number;consoleHold?:true;grilleEscort?:true;grilleDelayedEscort?:true;attempts?:number}>=[];private clearRequested=false;private bossSlow=1;private hurtCooldown=0;private heavyHitGrace=0;private recentHits:{at:number;damage:number}[]=[];private grenadeRefunds=0;private firedSinceSwap=false;private tacticalLogisticsArmored=0;private overclockShots=0;private overclockLastTarget:number|undefined;private lastHitSwap=new Map<number,number>();private poolId=0;private suppressSave=false;private fodderKills=0;
 private siphonArmor=0;
 private counterattackKills=0;
 constructor(readonly emit:(e:GameEffect)=>void=()=>{},readonly storage:StorageLike|null=null,private readonly grilleOverride?:boolean|'release-only'|'staged-arc'|'staged-side'){
  this.checkpoint=new CheckpointSession(storage);
  if(!storage)this.checkpointState='unavailable';
  this.bestTime=readInfiniteBest(storage);
  this.expedition=createExpedition(1729,this.combat.getRunResources());this.node=this.findNode();this.geometry=createExpeditionGeometry(this.node);this.navigation=new FacilityNavigation(this.geometry);this.enemies=this.makeEnemies();this.director=this.makeDirector();this.mutations=this.makeMutations();this.abilities=this.makeAbilities();this.syncKit(0);Object.assign(this.player,this.geometry.playerSpawn);
 }
 private findNode():RunNode{
  const {run}=this.expedition;
  const node=generateRun(run.seed,run.version,run.roomOrder).nodes.find(n=>n.id===run.currentNodeId)!;
  // Rewards use the story stage. Only the physical deck belongs to Infinite.
  const deck=this.survival?.world.node;
  return deck?{...node,templateId:deck.templateId,arena:deck.arena}:node;
 }
 private roomStartCredits=0;
 private hiddenEnemiesMs=0;
 private roomCondition:RoomConditionRuntime|null=null;
 get conditionState(){return this.inScene ? null : this.roomCondition;}
 get conditionObservation(){
  const state=this.roomCondition;
  return state?{id:state.condition.id,zones:state.zones,ventLive:state.ventLive,ventWarning:state.ventWarning,conduitLive:state.conduitLive,eggIds:[...state.eggs]}:null;
 }
 private conditionsEnabled=true;
 private get openBreaches(){return this.geometry.breaches.filter(b=>!this.roomCondition?.closedBreaches.includes(b.id));}
 private makeDirector(){
  const breaches=this.openBreaches;
  return new EncounterDirector({seed:this.expedition.run.seed,node:this.node,difficulty:this.difficulty,recoveryGrilles:!!this.recoveryGrilles,transmissionAugment:this.transmissionAugment,runStructure:this.expedition.run.runStructure,roomOrder:this.expedition.run.roomOrder,holdUntilMs:this.roomCondition?.exitLockMs,brood:this.condition?.id==='brood',guardianRoute:this.expedition.run.guardianRoute,junctions:this.expedition.run.junctions,salvage:this.expedition.run.detour?.depth===this.node.depth&&this.expedition.run.detour.choice==='salvage',breaches,breachIds:breaches.map(b=>b.id)});
 }
 private broodSupply?:{pod:number;pickup:number};
 private savedArmour?:{id:number;at:number;room:number};
 get savedArmourReveal(){
  const saved=this.savedArmour;
  return saved&&saved.room===this.roomRevision&&this.elapsed-saved.at<1.15?saved:undefined;
 }
 private broodChoiceUsed=false;
 private broodMarksShownAt:number|undefined;
 private repelSavedBroodLane(pod:{x:number;y:number}){
  const screens=this.enemies.snapshot.enemies.filter(enemy=>!enemy.pod&&lightHunter(enemy.type))
   .sort((a,b)=>Math.hypot(a.x-pod.x,a.y-pod.y)-Math.hypot(b.x-pod.x,b.y-pod.y)).slice(0,3);
  for(const enemy of screens){
   const dx=enemy.x-pod.x,dy=enemy.y-pod.y,distance=Math.hypot(dx,dy);
   if(distance>300||distance===0)continue;
   this.shoveEnemy(enemy.id,dx/distance*95,dy/distance*95);
   this.enemies.stagger(enemy.id,950);
  }
  this.presentation.push({type:'boon',boon:'shield',x:pod.x,y:pod.y,durationMs:950,radius:96});
 }
 private stageBroodChoice(index:number, fallback:{x:number;y:number}){
  const player=this.player,exit=this.geometry.exitPoint;
  const bearing=Math.atan2(exit.y-player.y,exit.x-player.x);
  for(const turn of [0,Math.PI/2,-Math.PI/2,Math.PI]){
   const angle=bearing+turn;
   const pair=[{x:player.x+Math.cos(angle)*164,y:player.y+Math.sin(angle)*164},
    {x:player.x+Math.cos(angle)*84-Math.sin(angle)*92,y:player.y+Math.sin(angle)*84+Math.cos(angle)*92}];
   if(pair.every(point=>canOccupyExpedition(this.geometry,point,26)&&hasClearExpeditionShot(this.geometry,player,point)))
    return pair[index]??fallback;
  }
  return fallback;
 }
 private rackShutter:{wardenId?:number;spitterId?:number;broken:boolean;openedAt?:number;shotThrough?:boolean}|undefined;
 get relayShutterFrame(){
  return this.rackShutter?{x:491,y:158,width:18,height:140,broken:this.rackShutter.broken}:undefined;
 }
 get relayShutter(){
  const frame=this.relayShutterFrame;
  return frame&&!frame.broken?frame:undefined;
 }
 hasClearShot(from:Point,to:Point){
  const panel=this.relayShutter;
  return (!panel||!segmentIntersectsRect(from,to,panel))&&hasClearExpeditionShot(this.geometry,from,to);
 }
 private ramShutterContact(id:number,from:Point,to:Point,radius:number){
  if(this.rackShutter?.wardenId!==id)return;
  const shutter=this.relayShutter;
  if(shutter&&segmentIntersectsRect(from,to,{
   x:shutter.x-radius,y:shutter.y-radius,width:shutter.width+2*radius,height:shutter.height+2*radius,
  }))return shutter;
 }
 isShutterProtected(id:number){
  const shutter=this.rackShutter;
  return !!shutter&&!shutter.broken&&shutter.spitterId===id&&
    (shutter.wardenId===undefined||!!this.enemies.getSnapshot(shutter.wardenId));
 }
 get shutterCameraPoint(){
  const shutter=this.rackShutter,frame=this.relayShutterFrame;
  if(!shutter||!frame||shutter.shotThrough)return;
  const warden=shutter.wardenId===undefined?undefined:this.enemies.getSnapshot(shutter.wardenId);
  if(warden?.pendingAttack==='charge'||warden?.chargeMs||shutter.broken&&this.elapsed-(shutter.openedAt??0)<2)
   return {x:frame.x+frame.width/2,y:frame.y+frame.height/2};
 }
 get shutterBait(){
  const shutter=this.relayShutter,warden=this.rackShutter?.wardenId;
  const enemy=warden===undefined?undefined:this.enemies.getSnapshot(warden);
  if(!shutter||!enemy||enemy.pendingAttack||enemy.chargeMs)return;
  return {x:shutter.x-50,y:250,wardenId:enemy.id};
 }
 private get crawlerPressureRoom(){
  return ['service-shaft-landing','coolant-plant','overload-floor'].includes(this.node.templateId);
 }
 private featuredVolleyUsed=false;
 private earlyPressureAt: number|undefined;
 private earlyHatchReversed?:{breach:ReturnType<typeof createExpeditionGeometry>['breaches'][number];at:number;remainingMs:number};
 private earlyPressureFollow?:{x:number;y:number;shooter:number;at:number;hatch?:string};
 private stageEarlyPressure(firstLane?:{x:number;y:number;hatch?:string}){
  this.earlyPressureAt=Infinity;
  const covers=ROOM_TEMPLATES[this.node.templateId]?.incidentObstacles??[];
  const lane=stageCoverLesson(this.geometry,covers,this.player);
  const origin={x:this.player.x,y:this.player.y};
  const family=firstLane?'brute':'spitter';
  const breach=this.geometry.breaches.find(point=>point.id===firstLane?.hatch);
  const ingressPoint=breach&&hatchLanding(breach);
  const ingress=firstLane?64:128;
  const travel=firstLane?Math.atan2(origin.y-firstLane.y,origin.x-firstLane.x):
   Math.hypot(this.player.vx,this.player.vy)>30?Math.atan2(this.player.vy,this.player.vx):this.player.angle;
  for(let turn=0;turn<16;turn++){
   const offset=turn%2?-(turn+1)/2:turn/2;
   const angle=travel+offset*Math.PI/8;
   const stagedPoint=ingressPoint??(!firstLane&&this.node.depth<=3?lane?.shooter:undefined);
   const shooter=(turn===0?stagedPoint:undefined)??
    {x:origin.x+Math.cos(angle)*ingress,y:origin.y+Math.sin(angle)*ingress};
   if(!canOccupyExpedition(this.geometry,shooter,enemyBodyRadius(family,false))||
    shooter!==ingressPoint&&shooter!==lane?.shooter&&!canTraverseExpedition(airspace(this.geometry),shooter,origin,SPITTER_PROJECTILE_RADIUS))continue;
   const sidesteps=[1,-1].map(side=>({x:origin.x-side*Math.sin(angle)*146,y:origin.y+side*Math.cos(angle)*146}));
   const reward=lane?.pickup??sidesteps.find(step=>canTraverseExpedition(this.geometry,origin,step,this.player.radius));
   if(!reward)continue;
   this.pending.push({type:family,...shooter,elite:false,delay:firstLane?80:350,delayedHatch:shooter===ingressPoint?breach?.id:undefined,
    options:{closeIngress:true,interceptOpening:!!firstLane,
     openingVolley:firstLane?undefined:this.node.depth<=3?'lead-marine-wide':'lead-marine'}});
   this.presentation.push({type:'enemy-warning',...shooter,durationMs:firstLane?80:350,radius:32});
   this.pickups.spawn('armor',firstLane?40:24,reward.x,reward.y);
   break;
  }
 }
 private collectEnemyTacticalHazards(out:AbilityHazardSink[]):number{
  let count=0;
  const rc=this.roomCondition;
  if(rc){
   if(rc.condition.id==='vent'&&(rc.ventLive||rc.ventWarning)){
    const severity=rc.ventLive?1:0.75;
    for(let i=0;i<rc.zones.length;i++){
     const z=rc.zones[i];
     let slot=out[count];
     if(!slot)slot=out[count]={x:0,y:0,x2:0,y2:0,radius:0,isStrip:false,severity:0,roomHazard:true};
     slot.x=slot.x2=z.x;
     slot.y=slot.y2=z.y;
     slot.radius=z.radius;
     slot.isStrip=false;
     slot.severity=severity;
     slot.roomHazard=true;
     count++;
    }
   }else if(rc.condition.id==='conduit'&&(rc.conduitLive||rc.countdown<=750)){
    const severity=rc.conduitLive?0.95:0.7;
    for(let i=0;i<rc.zones.length;i++){
     const z=rc.zones[i];
     let slot=out[count];
     if(!slot)slot=out[count]={x:0,y:0,x2:0,y2:0,radius:0,isStrip:false,severity:0,roomHazard:true};
     const strip=z.end!==undefined;
     slot.x=z.x;
     slot.y=z.y;
     slot.x2=strip?z.end!.x:z.x;
     slot.y2=strip?z.end!.y:z.y;
     slot.radius=z.radius;
     slot.isStrip=strip;
     slot.severity=severity;
     slot.roomHazard=true;
     count++;
    }
   }
  }
  return this.abilities?this.abilities.collectTacticalHazards(out,count):count;
 }
 private makeEnemies(){
  // Pausing can change difficulty and Infinite progression can change depth
  // without replacing the active enemy system.
  const tuning=(mode:DifficultyId,depth:number,authored:boolean)=>{
   const d=DIFFICULTIES[mode];
   const progress=latePressureProgress(depth,mode,authored);
   const lateWindups=Math.round(d.windups+(d.lateWindups-d.windups)*progress);
   const lateMovement=1+(d.lateMovement-1)*progress;
   return {mode,depth,authored,...d,lateWindups,lateMovement};
  };
  let cached:ReturnType<typeof tuning>|undefined;
  const difficulty=()=>{
   const mode=this.difficulty,depth=this.node.depth,authored=this.expedition.run.version===3;
   if(!cached||mode!==cached.mode||depth!==cached.depth||authored!==cached.authored)cached=tuning(mode,depth,authored);
   return cached;
  };
  return new EnemySystem({
 powerBlocked:id=>!!this.rigDrill||!!this.dodgeDrill||this.director.guardianBeat||!!this.guardianReserve||this.pending.some(p=>p.guardian)||
  this.elapsed<this.guardianGroundUntil||this.bullets.some(b=>b.kind==='hazard'&&b.hostileOwner===id),
 streaming:!!this.survival,crawlerWallQueue:this.difficulty!=='story'||this.node.depth>=4,crawlerBiteCap:this.crawlerPressureRoom?2:undefined,readySeed:this.expedition.run.seed,spitWindupMs:this.condition?.id==='dark'?650:500,slick:p=>this.roomCondition?.slick(p)??false,
 difficulty,ordinaryIdleScale:this.difficulty!=='story'&&this.node.depth>=14?.85:1,
 openingWindup:!this.survival&&this.node.depth===0?1.5:1,lateDifficulty:this.node.depth>=10,canSeePlayer:(a,b)=>this.hasClearShot(a,b),launched:id=>this.mutations?.isLaunched(id)??false,immovables:()=>{const q=this.boss.snapshot;return q.active?[{x:q.x,y:q.y,radius:92,health:q.health},...q.nests.map(n=>({x:n.x,y:n.y,radius:28,health:n.health}))]:[];},balance:this.survival?.director.balance??progressionFor(this.node),roomSpeedMultiplier:this.activeHazard==='swift'?DRAFT_TUNING.hazard.enemySpeed:1,roomHealthMultiplier:this.activeHazard==='brood'?DRAFT_TUNING.hazard.enemyHealth:1,wardenOpeningAim:this.expedition.run.version===3?(enemy,player)=>{
  if(!this.relayShutter)return wardenOpeningAim(this.geometry,enemy,player);
 }:undefined,canCommit:(enemy,player,others,attack,attempting)=>{
  if(this.storyFirstHold&&(enemy.type==='brute'||enemy.type==='carrier')&&
   [...others].some(other=>other.id!==enemy.id&&(other.type==='brute'||other.type==='carrier')&&
    (other.meleePhase==='windup'||other.meleePhase==='strike'||other.pendingAttack||other.chargeMs)))return false;
  if(this.shaftApproach?.id===enemy.id&&this.elapsed<this.shaftApproach.readyAt)return false;
  if(!this.relayHeavyRecovered&&enemy.beat===this.director.returnShotBeat&&
    (lightHunter(enemy.type)||ranged(enemy.type))){
   for(const other of others)if(other.beat===enemy.beat&&other.type==='brute'&&other.role==='anchor')return false;
  }
  return this.director.canCommit(enemy,player,others,attack,
   this.difficulty==='standard'||this.difficulty==='story'?{
    radius:this.player.radius,attempting,
    ...(this.node.templateId==='service-shaft-landing'&&this.encounter.grammar==='pincer'?{
     cover:(point:{x:number;y:number},pack:Iterable<EnemyCommitment>)=>{
      for(const threat of pack){
       if(ranged(threat.type)&&Math.hypot(point.x-threat.x,point.y-threat.y)<480&&
        canTraverseExpedition(airspace(this.geometry),threat,point,SPITTER_PROJECTILE_RADIUS))return false;
       if(threat.id!==enemy.id&&threat.meleePhase==='approach'&&
        Math.hypot(point.x-threat.x,point.y-threat.y)<100&&
        canTraverseExpedition(this.geometry,threat,point,this.player.radius))return false;
      }
      return !this.pending.some(next=>next.options?.beat===enemy.beat&&next.delay<=900&&
       Math.hypot(point.x-next.x,point.y-next.y)<110&&
       canTraverseExpedition(this.geometry,next,point,this.player.radius));
     },
    }:{}),
    clear:point=>canTraverseExpedition(this.geometry,player,point,this.player.radius)&&
     !this.abilities?.blocksMovement(player,point,this.player.radius),
   }:undefined);
 },canAttack:(a,b)=>{
   const shutter=this.relayShutter;
   if(shutter&&segmentIntersectsRect(a,b,shutter))return false;
   return (ranged(a.type)?canTraverseExpedition(airspace(this.geometry),a,b,a.type==='quillback'?QUILL_RADIUS:SPITTER_PROJECTILE_RADIUS):hasClearExpeditionShot(this.geometry,a,b))&&
     !this.abilities?.blocksMovement(a,b,0);
 },chargeObstacleAim:(id,from,player)=>{
   const shutter=this.relayShutter;
   if(!shutter||id!==this.rackShutter?.wardenId||player.x>=shutter.x)return;
   // Target the near face so ordinary sight and cover checks still apply.
   const x=shutter.x+shutter.width+0.01;
   if(from.x<=x||!segmentIntersectsRect(from,player,shutter))return;
   const crossingY=from.y+(player.y-from.y)*(x-from.x)/(player.x-from.x);
   const y=Math.max(shutter.y,Math.min(shutter.y+shutter.height,crossingY));
   if(Math.hypot(x-from.x,y-from.y)<=ENEMY_ATTACK_SHAPES.chargeSpeed*ENEMY_ATTACK_SHAPES.chargeDurationMs/1000)return {x,y};
 },chargeObstacle:(id,from,to,radius)=>{
   const shutter=this.ramShutterContact(id,from,to,radius);
   if(!shutter||!this.rackShutter)return false;
   this.rackShutter.broken=true;
   this.rackShutter.openedAt=this.elapsed;
   const spitterId=this.rackShutter.spitterId;
   const spitter=spitterId===undefined?null:this.enemies.getSnapshot(spitterId);
   if(spitter){
    const opening={x:shutter.x+shutter.width/2,y:shutter.y+shutter.height/2};
    const angle=Math.atan2(opening.y-spitter.y,opening.x-spitter.x);
    const target={x:opening.x+Math.cos(angle)*160,y:opening.y+Math.sin(angle)*160};
    this.enemyEvents(this.enemies.startOpeningVolley(spitter.id,target,this.player));
   }
   this.presentation.push({type:'wall-slam',shutterBroken:true,x:shutter.x+shutter.width/2,y:shutter.y+shutter.height/2,targetId:id});
   return true;
  },canMove:(id,from,to,radius)=>{
   if(this.rackShutter?.spitterId===id&&(this.isShutterProtected(id)||this.elapsed-(this.rackShutter.openedAt??-Infinity)<3)
      &&Math.hypot(from.x-RELAY_RACKS_SHUTTER_SPITTER.x,from.y-RELAY_RACKS_SHUTTER_SPITTER.y)<42)return false;
   return canTraverseExpedition(this.geometry,from,to,radius)&&!this.abilities?.blocksMovement(from,to,radius);
  },route:(e,p)=>this.navigation.waypoint(e,p,1,this.dynamicNavClear),roomDepth:()=>this.node.depth,drillsActive:()=>Boolean(this.rigDrill||this.dodgeDrill||(this.coverLesson&&!this.coverLesson.learned)),isCoverAdjacent:(p,r)=>this.navigation.isCoverAdjacent(p,r),collectHazards:out=>this.collectEnemyTacticalHazards(out)});}
 private support=new SupportHandling(()=>this.combat,{
  player:()=>this.player,targets:()=>this.targets(),
  eligible:t=>t.health>0&&!t.arrivalProtected&&!this.isGuardianReserveEscort(t.id)&&!this.isShutterProtected(t.id),
  visible:(a,b)=>this.hasClearShot(a,b),
  shotRadius:t=>{const e=this.enemies.getSnapshot(t.id);return e?enemyShotRadius(e.type,e.elite,e.radius,e.champion,{pod:e.pod,fodder:e.fodder}):t.radius;},
  traverse:(a,b,r)=>{const shutter=this.relayShutter;return (!shutter||!segmentIntersectsRect(a,b,shutter))&&canTraverseExpedition(airspace(this.geometry),a,b,r);},
  deck:point=>canOccupyExpedition(this.geometry,point,0),
  phase:id=>this.supportPhase(id),
  available:(card,cap)=>this.mutations.supportBudget(card,cap),
  restore:(card,amount,cap,health)=>this.mutations.supportRestore(card,amount,cap,health),
  strike:(t,amount,card,outcome)=>{const r=this.damage(t.id,amount,undefined,'boon',true,undefined,undefined,`boon:${card}`,undefined,outcome);if(r.died)this.mutations.kill(t,'secondary');},
  trimReload:(fraction)=>this.combat.trimReload(fraction),
  slow:(t,ms)=>{const credit=this.mutations.supportSlow(t,ms);this.runStats.recordSupportControl('phase-drain',credit);if(credit>0)this.stationEvent({kind:'status',actor:t.id,status:'slow',producer:'phase-drain',amount:credit});return credit;},clearSlow:()=>this.mutations.clearSupportSlow(),
  pulse:(targets,at,direction,freeze,chill,launch)=>{
   const receipt=this.mutations.supportPulse(targets,at,direction,freeze,chill,launch);
   if(receipt){this.runStats.recordSupportControl('shock-absorber',receipt.control);this.supportPaid('shock-absorber',receipt.at,receipt.outcome);}
  },
  speed:(distance,ms)=>this.runStats.recordSupportSpeed(distance,ms),
  paid:(card,at,outcome,restored)=>{
   this.runStats.recordRestore(card,restored??0);
   this.supportPaid(card,at,outcome);
  },
  cue:(card,form,kind,at,extra)=>{
   const boon=kind==='restore'?(extra?.health?'leech':'shield'):kind==='drain'?(extra?.health?'leech':'shield'):kind==='vent'||kind==='carrier'?'shield':kind==='pierce'?'impact':'overload';
   this.presentation.push({
    type:'boon',boon,x:at.x,y:at.y,
    targetX:extra?.to?.x,targetY:extra?.to?.y,
    angle:extra?.angle,radius:extra?.radius,durationMs:extra?.durationMs,
    ...(extra?.health!==undefined?{healthRestore:extra.health}:{}),
    ...(extra?.targets?.length?{victims:extra.targets}:{}),
    meta:buildBoonMeta(this.combat.build,card,{...(form?{form}:{}),tier:2}),
   });
  },
 });
 private supportPhase(id:number){
  const e=this.enemies.getSnapshot(id);
  if(e?.pendingAttack==='charge')return 'charge' as const;
  if(e?.elitePower?.phase==='recovery')return 'recovery' as const;
  if(e?.elitePower?.phase==='warning')return 'windup' as const;
  if(e?.meleePhase==='recovery'||e?.meleePhase==='windup')return e.meleePhase;
 }
 private supportPaid(card:import('./game/roguelike/handlingVariants').SupportFormId,at:{x:number;y:number},outcome:string){
  const first=this.runStats.recordSupportPayment(card);
  this.cardPaid(`boon:${card}`,at.x,at.y,first,outcome);
 }
 get supportBreachEntry(){return this.support.breachEntry;}
 get supportSalvage(){return this.support.salvage;}
 get supportSurgeMs(){return this.support.surgeRemainingMs;}
 get supportSurgeForm(){return this.support.surgeForm;}
 get supportShockCarrierMs(){return this.support.shockCarrierRemainingMs;}
 get supportCrossBorePrimer(){return this.support.crossBorePrimer;}
 get blitzRemainingMs(){return this.abilities.blitzRemainingMs;}
 get focusBreakMark(){return this.mutations.focusBreakMark;}
 get supportCarryAlignment(){
  return this.support.carryAlignment((front,weapon,damage,ms)=>
   this.gunneryLethal(front,weapon,damage,ms,this.combat.pistolPrecisionReady),this.spotterMarkId);
 }
 get supportRiposteMarks(){
  const marks=this.support.riposteMarks;
  if(!marks.length)return [];
  const targets=this.targets();
  return marks.map(mark=>{
   const target=targets.find(t=>t.id===mark.id);
   const clear=!!target&&this.gunneryShot(target,targets).reaches;
   return {...mark,clear,fireNow:clear&&this.status==='playing'&&this.combat.canDischarge};
  });
 }
 get supportReturnMark(){return this.support.returnMark;}
 flight(id:number){return this.mutations.flight(id);}
 isLaunched(id:number){return this.mutations.isLaunched(id);}
 get bullRushState(){return this.combat.bullRushState;}
 forEachElementalFlight(visit:FlightVisitor){this.mutations.forEachElementalFlight(visit);}
 forEachKineticFlight(visit:(at:{x:number;y:number},angle:number,age:number,duration:number,speed:number,tier:3|5)=>void){this.mutations.forEachKineticFlight(visit);}
 private makeMutations(){return new MutationRuntime(this.combat,{
  onDiagProc:(key,damage)=>this.runStats.recordDiagProc(key,damage),
  impactEligible:t=>!this.isShutterProtected(t.id),
  elementalImpact:(at,elementalImpact)=>this.presentation.push({type:'elemental-impact',x:at.x,y:at.y,elementalImpact,...(elementalImpact.element==='arc'?{meta:buildBoonMeta(this.combat.build,'shock-chain',{tier:2,stacks:elementalImpact.hits.length})}:{})}),
  bodyHit:(target,angle,impulse)=>this.presentation.push({type:'hit',bodyImpact:true,targetId:target.id,
    x:target.x,y:target.y,angle,impulse,contact:'damage'}),
  landed:(t,impulse)=>this.presentation.push({type:'landing',x:t.x,y:t.y,targetId:t.id,impulse}),
  signature:(signature,at,radius,durationMs,end,meta)=>{const info=SIGNATURE_META[signature];const id=meta?.id??info?.id;this.presentation.push({
   type:'boon',signature,x:at.x,y:at.y,radius,durationMs,targetX:end?.x,targetY:end?.y,
   meta:id?buildBoonMeta(this.combat.build,id,{...(info?{tier:info.tier}:{}),...meta}):meta,
  });},stripArmor:(id,amount)=>id>0?this.enemies.stripArmor(id,amount):0,onShock:()=>{if(familyBonuses(this.combat.build).reactor)this.abilities.trimTacticalCooldown(350,600);},stationEvent:event=>this.stationEvent(event),restored:(card,amount)=>{const credit=this.runStats.recordRestore(card,amount);if(credit)this.cardPaid(`boon:${card}`,this.player.x,this.player.y,credit==='first',`Restored ${formatDamage(amount)} suit`);},cardWorked:(card,x,y,outcome)=>{if(this.status==='playing'){if(card==='shock-absorber'&&outcome)this.supportPaid(card,{x,y},outcome);else this.cardPaid(`boon:${card}`,x,y,false,outcome);}},player:()=>this.player,playerDashing:()=>this.abilities.dashing,targets:()=>this.targets(),damage:(id,n,source,card,outcome,initiator)=>this.damage(id,n,undefined,source??'boon',true,undefined,undefined,card,undefined,outcome,undefined,undefined,undefined,initiator),move:(id,x,y)=>this.shoveEnemy(id,x,y),onLaunch:id=>{if(id>0)this.enemies.clearKnockback(id);},moveCorpse:(t,x,y)=>{const m=this.moveCorpse(t,x,y,true);this.presentation.push({type:'sync-corpse',id:t.id,x:m.x,y:m.y});return m;},setSlow:(id,m)=>{if(id>0)this.enemies.setSlow(id,m);else if(id===-1)this.bossSlow=Math.max(.65,m);},launchCollision:(from,target,wall)=>{if(this.roomCondition?.slick(from)||this.roomCondition?.slick(target))this.damageOutsideMutation(target.id,wall?12:6,'boon');},canAffect:(a,b)=>hasClearExpeditionShot(this.geometry,a,b),boonEffect:(boon,x,y,targetX,targetY,radius,durationMs,angle,metaId,tier,meta,victims)=>{
   const id=meta?.id??metaId;
   // Base Breach Harvest reports the donor. Snapshot the suit at payment,
   // before further movement in this step can shift the end of the tether.
   if(id==='breach-harvest'&&targetX===undefined&&targetY===undefined){targetX=this.player.x;targetY=this.player.y;}
   const overrides=tier!==undefined||meta?{...(tier!==undefined?{tier}:{}),...meta}:undefined;this.presentation.push({type:'boon',boon,x,y,targetX,targetY,radius,durationMs,angle,...(victims?.length?{victims}:{}),meta:id?buildBoonMeta(this.combat.build,id,overrides):overrides});},wallContact:(from,to)=>wallContact(this.geometry,from,to,from.radius),wallSlam:(from,to,impulse,c)=>{this.presentation.push({type:'wall-slam',x:c.x,y:c.y,wall:c.normal,targetId:from.id,vx:to.x-from.x,vy:to.y-from.y,impulse,meta:this.combat.hasMutation('breacher')?buildBoonMeta(this.combat.build,'breacher',{tier:2}):undefined});},effect:(x,y,radius,metaId)=>this.presentation.push({type:'explosion',x,y,radius,...(metaId?{meta:buildBoonMeta(this.combat.build,metaId,{tier:metaId==='demolition-protocol'?4:2})}:{})})});}
 private abilityPulseDamage=0;
 private readonly protectedStatuses=new Map<number,{kind:'chill'|'freeze'|'burn'|'shock';amount:number;burnDamage?:number;cryo?:CryoChillProducer;native?:'pyro'|'arc';producer?:string}[]>();
 private readonly protectedDamage=new Map<number,{amount:number;source:DamageSource;card?:DamageCardKey;unboosted?:number}[]>();
 private replayingWound=false;
 private applyRigStatus(target:MutationTarget,kind:'chill'|'freeze'|'burn'|'shock',amount:number,burnDamage?:number,cryo?:CryoChillProducer,native?:'pyro'|'arc',producer?:string){
  if(!this.enemies.getSnapshot(target.id)?.arrivalProtected){
   this.mutations.applyAbilityStatus(target,kind,amount,burnDamage,cryo,true,native,producer);
   return;
  }
  const pending=this.protectedStatuses.get(target.id)??[];
  pending.push({kind,amount,burnDamage,cryo,native,producer});
  this.protectedStatuses.set(target.id,pending);
 }
 deckVisePreview(point:{x:number;y:number},ids?:ReadonlySet<number>){return this.mutations.deckVise(point,ids);}
 private makeAbilities(){return new AbilitySystem({potency:key=>this.combat.potency(key),roomDepth:()=>this.node.depth,enabled:()=>this.status==='playing',overdriveRoomLimit:()=>this.expedition.run.version===3&&this.node.depth!==9&&this.node.depth!==19?1:Infinity,placementRevision:()=>this.geometry,dashDistanceScale:p=>this.roomCondition?.slick(p)?1.5:1,chainThrough:(a,b)=>this.roomCondition?.condition.id==='conduit'&&this.roomCondition.zones.some(z=>onConditionZone(a,z)&&onConditionZone(b,z))||false,advance:ms=>this.mutations.update(ms),player:()=>this.player,targets:()=>this.targets(),visible:(a,b)=>this.hasClearShot(a,b),clearAirspace:(a,b,r)=>canTraverseExpedition(airspace(this.geometry),a,b,r),traverse:(a,b,r)=>canTraverseExpedition(this.geometry,a,b,r),movePlayer:(dx,dy)=>{const before={x:this.player.x,y:this.player.y},p=this.moveMarine(dx,dy,false);this.player.x=p.x;this.player.y=p.y;if(before.x!==p.x||before.y!==p.y){this.mutations.dashSegment(before,p);this.support.movement(before,p,'dash');this.stationEvent({kind:'dash-path',from:before,to:p});}return p.blocked;},damage:(target,n,ability,card,settled)=>{this.mutations.evolution.detonateFuse(target,true);const r=this.damage(target.id,n,undefined,'ability',true,undefined,undefined,card??`ability:${ability}`,undefined,settled?false:undefined);if(r.applied&&r.damage>0)settled?.(target);this.abilityPulseDamage+=r.damage;this.mutations.evolution.mirror(target,r.damage);if(r.died)this.mutations.kill(target,'direct');return r.died;},statuses:id=>this.mutations.statuses(id),consumeBurn:id=>this.mutations.consumeBurn(id),onBurnDetonate:t=>{this.mutations.checkThermalShock(t);this.mutations.burnDetonated(t);},impede:t=>this.mutations.impedeWithFire(t),stagger:(t,ms)=>{if(t.id>0)this.enemies.stagger(t.id,ms);},tarSlow:(t,ms)=>this.mutations.tarSlow(t,ms),cinderPool:(p,count)=>this.mutations.addCinderPool(p,count),onFireZone:(p,inAbilityZone)=>familyBonuses(this.combat.build).thermal&&(inAbilityZone||this.mutations.onFireZone(p)),status:(t,k,n,burnDamage,producer)=>this.applyRigStatus(t,k,n,burnDamage,isCryoChillProducer(producer)?producer:undefined,producer==='scorched-fan'||producer==='ember-relay'||producer&&ABILITY_CATALOG[producer as keyof typeof ABILITY_CATALOG]?.rig==='pyro'?'pyro':producer==='live-wire'||producer&&ABILITY_CATALOG[producer as keyof typeof ABILITY_CATALOG]?.rig==='arc'?'arc':undefined,producer),launch:(t,x,y,owner,producer)=>this.mutations.launchAbility(t,x,y,owner,producer),has:id=>this.combat.hasMutation(id),reactorSetBonus:()=>familyBonuses(this.combat.build).reactor,orderedDashContacts:()=>Boolean(handlingOf(this.combat.build,'phase-drain')),dashThrough:(t,d)=>{this.support.dashCross(t);const snap=this.enemies.getSnapshot(t.id);return this.mutations.dashThrough(t,d,this.punishableEnemy(snap)||snap?.meleePhase==='windup'||snap?.elitePower?.phase==='warning');},dashContact:(t,hit)=>this.mutations.dashContact(t.id,hit),dashCrossed:t=>this.support.dashCrossed(t),cardWorked:(card,at,outcome)=>{if(this.status==='playing')this.cardPaid(`boon:${card}`,at?.x??this.player.x,at?.y??this.player.y,false,outcome);},boonEffect:(id,x,y,extra)=>this.presentation.push({type:'boon',boon:id==='gravity-anchor'?'charge':'impact',x,y,targetX:extra?.targetX,targetY:extra?.targetY,radius:extra?.radius,angle:extra?.angle,durationMs:extra?.durationMs,meta:buildBoonMeta(this.combat.build,id,{tier:extra?.tier??2,stacks:extra?.stacks})}),coreWorked:(core,at,outcome)=>{if(this.status==='playing')this.cardPaid(`ability:${core}`,at.x,at.y,false,outcome);},powerExpired:(at,actor)=>this.stationEvent({kind:'power-expired',at,actor}),prepareDeckVise:p=>{this.stationEvent({kind:'power-placed',at:p});return this.mutations.prepareDeckVise(p);},dashEnded:(p,start,contact)=>{this.mutations.dashEnded(p,start,contact);this.support.dashEnd(p,start);this.stationEvent({kind:'dash-land',from:start,to:p});},onDash:(start,end)=>{this.support.dashStart();this.combat.armBullRush();this.mutations.onDash(start,end);this.stationEvent({kind:'dash-start',at:start});},upgraded:id=>this.expedition.build.augmentUpgrades?.includes(id)??false,reload:()=>{if(this.combat.instantReload()){this.support.interruptReload();this.mutations.completedReload(this.player);}},emit:(ability,x,y)=>{const measured=ability.targetIds&&['tick','impact','burst','link','dash-end'].includes(ability.phase);const totalDamage=measured?this.abilityPulseDamage:undefined;if(measured)this.abilityPulseDamage=0;this.observeRigDrill(ability);this.presentation.push({type:'ability',ability:totalDamage===undefined?ability:{...ability,totalDamage},x,y});}});}
 /** World-space cursor point for placed abilities; null falls back to aim and maximum range. */
 get currentAimPoint(){return this.aimPoint && Object.freeze({...this.aimPoint});}
 setAimPoint(point:{x:number;y:number}|null){this.aimPoint=point&&Number.isFinite(point.x)&&Number.isFinite(point.y)?{...point}:null;this.abilities.setIntent(this.player.vx,this.player.vy,this.aimPoint);}
 /** Activate the current rig slot from keyboard or presentation controls. */
 useAbility(slot:AbilitySlot):boolean{if(this.inScene)return false;const lock=this.hazardLock;if(lock&&kitOf(this.expedition.build)[slot]===lock)return false;const used=this.abilities.use(slot,this.status==='playing');if(used){if(slot==='overdrive')this.mutations.evolution.overdrive();else if(slot==='tactical'&&this.combat.hasMutation('red-giant')){if(this.abilities.overdriveSpent&&this.abilities.overdriveAllowance().charge>=1)this.mutations.evolution.meteorBarrage(5,()=>this.abilities.consumeOverdriveCharge());else this.mutations.evolution.redGiantTactical();}this.runStats.recordAbilityUse(slot);this.syncOverclock();}return used;}
 /** Select a rig during an explicitly requested rig-select phase. */
 chooseRig(id:RigId):boolean{if(this.status!=='reward'||this.expedition.run.phase!=='rig-select')return false;try{this.expedition=chooseExpeditionRig(this.expedition,id);this.combat.setBuild(this.expedition.build);this.syncKit(0);if(this.checkpointState!=='clear-failed')this.save();return true;}catch{return false;}}
 private syncOverclock(active=this.abilities.overclocked){const before=this.combat.snapshot;this.combat.setOverclock(active);if(!active){this.overclockShots=0;this.overclockLastTarget=undefined;}if(this.combat.snapshot.magazine>before.magazine)this.mutations.completedReload(this.player);}
 private reportDamage(effect:GameEffect){if(this.feedbackBatch&&(effect.source==='status'||effect.source==='boon')){const key=`${effect.targetId}:${effect.source}`,old=this.feedback.get(key);if(effect.lethal){if(old){effect.damage=(effect.damage??0)+(old.damage??0);if(old.absorbedByArmor!==undefined||effect.absorbedByArmor!==undefined)effect.absorbedByArmor=(effect.absorbedByArmor??0)+(old.absorbedByArmor??0);if(old.healthDamage!==undefined||effect.healthDamage!==undefined)effect.healthDamage=(effect.healthDamage??0)+(old.healthDamage??0);if(old.plateBroken)effect.plateBroken=true;if(old.exposedHit)effect.exposedHit=true;if(old.critKind&&(!effect.critKind||CRIT_PRIORITY[old.critKind]>CRIT_PRIORITY[effect.critKind])){effect.critKind=old.critKind;effect.critMultiplier=old.critMultiplier;}this.feedback.delete(key);}this.presentation.push(effect);return;}if(old){old.damage=(old.damage??0)+(effect.damage??0);if(old.absorbedByArmor!==undefined||effect.absorbedByArmor!==undefined)old.absorbedByArmor=(old.absorbedByArmor??0)+(effect.absorbedByArmor??0);if(old.healthDamage!==undefined||effect.healthDamage!==undefined)old.healthDamage=(old.healthDamage??0)+(effect.healthDamage??0);if(effect.overkill!==undefined)old.overkill=Math.max(old.overkill??0,effect.overkill);if(effect.plateBroken)old.plateBroken=true;if(effect.exposedHit)old.exposedHit=true;if(effect.critKind&&(!old.critKind||CRIT_PRIORITY[effect.critKind]>=CRIT_PRIORITY[old.critKind])){old.critKind=effect.critKind;old.critMultiplier=effect.critMultiplier;}old.lethal=old.lethal||effect.lethal;}else if(this.feedback.size<128)this.feedback.set(key,effect);}else this.presentation.push(effect);}
 private flushFeedback(){for(const effect of this.feedback.values())this.presentation.push(effect);this.feedback.clear();this.feedbackBatch=false;}
 private usedContractMedkit=false;
 get contractOffer(){
  const run=this.expedition.run;
  if(!run.runStructure||run.contract||this.node.depth!==2||this.status!=='route')return undefined;
  try{if(this.storage?.getItem(CONTRACT_PROFILE_KEY)==='1')return contractFor(run.seed);}catch{}
  return undefined;
 }
 acceptContract(){
  if(!this.contractOffer)return false;
  this.writeContract({progress:0,earned:0});
  this.save();
  return true;
 }
 private writeContract(contract:NonNullable<import('./game/roguelike/types').RunState['contract']>, rerollTokens=this.expedition.run.rerollTokens){
  this.expedition=Object.freeze({...this.expedition,run:Object.freeze({...this.expedition.run,contract:Object.freeze(contract),...(rerollTokens===undefined?{}:{rerollTokens})})});
 }
 get futureRerollAvailable(){
  const {run}=this.expedition;
  return run.version!==1&&(!!this.survival||laterCacheRooms(run,this.node.depth)>0);
 }
 private settleContract(){
  const run=this.expedition.run, contract=run.contract, depth=this.node.depth;
  if(!contract||depth<3||depth>18)return;
  const goal=contractIndex(run.seed);
  const damage=[...this.roomDamageLedger.values()].reduce((sum,entry)=>sum+entry.amount,0);
  const time=this.stats.roomTimeMs[this.node.id]??0;
  const progress=contract.progress+(goal===0?Number(this.usedContractMedkit):goal===1?damage:Number(time>90000));
  if(depth!==CONTRACT_ENDS[contractSector(depth)]){this.writeContract({...contract,progress});return;}
  const earned=progress<=(goal===1?60:0);
  if(earned&&goal===1)this.combat.restoreArmor(25);
  if(earned&&goal===2)this.abilities.addCharge(6000);
  const reroll=earned&&goal===0;
  if(reroll&&!this.futureRerollAvailable)this.awardCredits(serviceCost('reroll',depth));
  const tokens=reroll&&this.futureRerollAvailable?Math.min(3,(run.rerollTokens??0)+1):run.rerollTokens;
  this.writeContract({progress:0,earned:contract.earned+Number(earned),lastPayout:earned},tokens);
 }
 private rememberExpedition(){
  if(!this.checkpoint.current())return;
  try{this.storage?.setItem(CONTRACT_PROFILE_KEY,'1');}catch{}
 }
 private siegeBeat=-1;private siegeRemainingMs=SIEGE_DURATION_MS;private siegePoint={x:0,y:0};
 private prepareSiegePoint(){
  this.navigation.prepare(this.geometry.playerSpawn,1);
  const target=mapPlan(this.node.templateId)?.defend??this.geometry.exitPoint;
  for(let ring=0;ring<=320;ring+=16){
   for(let i=0;i<(ring?24:1);i++){
    const angle=i*Math.PI/12,p={x:target.x+Math.cos(angle)*ring,y:target.y+Math.sin(angle)*ring};
    if(canOccupyExpedition(this.geometry,p,this.player.radius)&&this.navigation.reachable(p)){
     this.siegePoint=p;return;
    }
   }
  }
  this.siegePoint={...this.geometry.playerSpawn};
 }
 private gateHold:{id:string;ms:number;x:number;y:number}|undefined;
 private gateGraceUntil=0;
 private holdTeachingUntil=0;
 private holdTeachingGraceUntil=0;
 private holdCornerDashUsed=false;
 private heldSiegeBeat=-1;
 private get storyFirstHold(){return this.difficulty==='story'&&this.node.templateId==='safety-interlock-station';}
 get storyHoldPrompt(){return this.elapsed<this.holdTeachingUntil;}

 private gatePreviousStrikes=new Set<number>();
 get storyHoldGrace(){
  const hold=this.gateHold;
  const remainingMs=Math.max(0,(this.gateGraceUntil-this.elapsed)*1000);
  if(this.difficulty==='story'&&hold&&remainingMs>0)return {...hold,remainingMs,durationMs:2500,...(hold.id==='siege'?{radius:220,chargeDurationMs:SIEGE_DURATION_MS,teaching:this.elapsed<this.holdTeachingGraceUntil}:{})};
 }
 private gateStaged=false;
 private gatePads:{x:number;y:number}[]=[];
 private relayBanks:{x:number;y:number}[]=[];
 private relayBank:{x:number;y:number}|undefined;
 get floorControls(){
  if(this.status!=='playing'&&this.status!=='paused')return [];
  const {pincer,reserve}=this.encounter;
  const breach=reserve&&this.geometry.breaches.find(point=>point.id===reserve.breachId);
  if(breach)return [{...breach,kind:'reserve' as const,radius:34+8*(reserve!.remainingMs%1000)/1000}];
  if(this.node.templateId==='safety-interlock-station'&&pincer?.state==='staging'&&!this.director.closedFlank){
   const breaches=[...new Set(pincer.flankers.map(flank=>flank.breachId))];
   const pads=this.gatePads.slice(0,breaches.length);
   if(pads.length===2){
    const [first,second]=breaches.map(id=>this.geometry.breaches.find(breach=>breach.id===id));
    if(first&&second){
     const distance=(a:{x:number;y:number},b:{x:number;y:number})=>Math.hypot(a.x-b.x,a.y-b.y);
     if(distance(pads[0],first)+distance(pads[1],second)>distance(pads[0],second)+distance(pads[1],first))breaches.reverse();
    }
   }
   return pads.map((point,index)=>({...point,id:breaches[index],threats:pincer.flankers.filter(flank=>flank.breachId===breaches[index]).length,kind:'gate' as const,radius:28}));
  }
  if(this.node.templateId==='overload-floor'&&this.siege&&!this.relayBank)
   return [...this.relayBanks.map((point,index)=>({...point,id:String(index),kind:'bank' as const,radius:68})),
    ...(this.crossingRequired?[{...this.siegePoint,id:'failed-bank',kind:'failed-bank' as const,radius:220}]:[])];
  return [];
 }
 get encounterHatch(){
  const reserve=this.guardianReserve;
  if(reserve)return {x:reserve.breach.x,y:reserve.breach.y,angle:reserve.breach.angle,
   state:reserve.heldAt===undefined?'waiting':'closed',changedAt:reserve.heldAt??reserve.committedAt};
  const retreat=this.guardianIngressClosure;
  if(retreat)return {x:retreat.effect.x,y:retreat.effect.y,angle:retreat.effect.angle??0,
   state:'waiting',changedAt:retreat.at-1.9};
 }
 get rehearsalHatchReversal(){
  const hatch=this.earlyHatchReversed;
  if(hatch&&this.elapsed<hatch.at+1.1)return {...hatch,age:this.elapsed-hatch.at};
 }
 get delayedPincerHatch(){
  const arrivals=this.pending.filter(spawn=>spawn.delayedHatch!==undefined);
  const opening=this.earlyPressureFollow;
  const openingBreach=opening&&this.geometry.breaches.find(point=>point.id===opening.hatch);
  if(opening&&openingBreach)return {breach:openingBreach,arrivals:[Math.max(0,(opening.at-this.elapsed)*1000)]};
  const breach=this.geometry.breaches.find(point=>point.id===arrivals[0]?.delayedHatch);
  return breach?{breach,arrivals:arrivals.map(spawn=>spawn.delay)}:undefined;
 }
 get markedClosedEntry(){
  const encounter=this.director.snapshot;
  const pending=encounter.grammar==='pincer'&&this.pending.some(spawn=>spawn.options?.beat===encounter.beat);
  const id=this.director.markedClosedEntry(pending);
  return id===undefined?undefined:this.geometry.breaches.find(breach=>breach.id===id);
 }
 get closedFlank(){return this.director.closedFlank;}
 private relayRoutes:{x:number;y:number}[][]=[];
 get relayApproaches(){return this.crossingRequired&&!this.relayBank?this.relayRoutes:[];}
 private relayRoute(goal:{x:number;y:number},navigator:FacilityNavigation){
  const route=[this.siegePoint];
  for(let i=0;i<24;i++){
   const from=route.at(-1)!;
   if(canTraverseExpedition(this.geometry,from,goal,this.player.radius))return [...route,goal];
   const step=navigator.waypoint({...from,radius:this.player.radius},goal,1);
   if(!step||route.some(point=>Math.hypot(point.x-step.x,point.y-step.y)<1))break;
   route.push(step);
  }
  return route;
 }
 /** Query cover without breaking the panel or triggering its opening volley. */
 readonly clipHostileLane=(from:Point,to:Point,radius:number=SPITTER_PROJECTILE_RADIUS,grounded=false,ownerId?:number)=>{
  const shutter=this.relayShutter;
  return clipExpeditionLane(grounded?this.geometry:airspace(this.geometry),from,to,radius,(a,b,r)=>
    this.abilities.blocksMovement(a,b,r)||!!shutter&&(grounded
      ?ownerId!==undefined&&!!this.ramShutterContact(ownerId,a,b,r)
      :segmentIntersectsRect(a,b,shutter)));
 };
 get relayShelter(){
  if(this.node.templateId!=='overload-floor'||!this.relayCoverPreview&&!this.crossingRequired||this.relayBank)return;
  return this.relayShelterStep;
 }
 private relayShelterStep?:{x:number;y:number};
 private coverPreview?:{x:number;y:number;from:{x:number;y:number};until:number;impactUntil?:number};
 get relayCoverPreview(){return this.coverPreview&&this.elapsed<this.coverPreview.until?this.coverPreview:undefined;}
 private previewRelayCover(){
  const bank=this.relayShelterStep;
  if(!bank)return;
  const source=this.siegePoint;
  const lane=clipExpeditionLane(this.geometry,source,bank,SPITTER_PROJECTILE_RADIUS);
  if(!lane.blocked)return;
  this.coverPreview={...lane.point,from:source,until:this.elapsed+4};
  const angle=Math.atan2(bank.y-source.y,bank.x-source.x);
  for(const offset of [0,.22,.44])this.bullets.push({preview:true,previewAt:this.elapsed+offset,x:source.x,y:source.y,life:ENEMY_ATTACK_SHAPES.spitterProjectileLife,kind:'hazard',
   request:{weaponId:'plasma',damage:0,speed:ENEMY_ATTACK_SHAPES.spitterProjectileSpeed,radius:SPITTER_PROJECTILE_RADIUS,angle,penetration:1,splashRadius:0,knockback:0},
   tracker:new ProjectileHitTracker(1)});
 }
 private stageRelayCrossfire(){
  this.relayCrossfire=true;
  const near=this.relayBanks[0];
  const midpoint={x:(near.x+this.siegePoint.x)/2,y:(near.y+this.siegePoint.y)/2};
  const bearing=Math.atan2(near.y-this.siegePoint.y,near.x-this.siegePoint.x);
  const origins:{x:number;y:number}[]=[];
  for(const side of [1,-1])for(const range of [180,150,120,220]){
   if(origins.length===2)break;
   const point={x:midpoint.x-Math.sin(bearing)*side*range,y:midpoint.y+Math.cos(bearing)*side*range};
   if(!canOccupyExpedition(this.geometry,point,enemyBodyRadius('spitter',false))||
    !hasClearExpeditionShot(this.geometry,point,midpoint)||
    origins.some(other=>Math.hypot(other.x-point.x,other.y-point.y)<60))continue;
   origins.push(point);
  }
  for(const point of origins){
   const options={beat:this.encounter.beat,role:'ranged' as const};
   if(this.relayVolleyId===undefined&&Math.hypot(point.x-this.player.x,point.y-this.player.y)>100){
    const spawn=this.enemies.spawn('spitter',point.x,point.y,false,options);
    if(spawn.spawned){
     this.relayVolleyId=spawn.enemy.id;
     this.enemyEvents(this.enemies.startOpeningVolley(spawn.enemy.id,midpoint,this.player));
     continue;
    }
   }
   this.pending.push({type:'spitter',...point,elite:false,delay:400,options});
   this.presentation.push({type:'enemy-warning',...point,radius:32,durationMs:400});
  }
 }
 get relayVolley(){
  if(!this.crossingRequired||this.relayVolleyId===undefined)return undefined;
  const enemy=this.enemies.getSnapshot(this.relayVolleyId);
  const near=this.relayBanks[0];
  if(enemy?.pendingAttack==='spit'&&enemy.lockX===(near.x+this.siegePoint.x)/2&&
   enemy.lockY===(near.y+this.siegePoint.y)/2)return enemy.id;
 }
 private get crossingRequired(){
  return this.node.templateId==='overload-floor'&&this.siegeBeat>=0&&this.siegeRemainingMs<=4000&&this.relayBanks.length>0
   &&this.director.snapshot.grammar==='siege';
 }
 /** Presentation may still need the earned hold while combat is paused or over. */
 get encounterProgress():number|undefined{
  if(this.status==='menu'||this.survival)return undefined;
  const {beat,beatCount,grammar}=this.director.snapshot;
  if(beat===undefined||!beatCount)return undefined;
  const held=grammar==='siege'&&this.siegeBeat===beat?Math.max(0,Math.min(1,1-this.siegeRemainingMs/SIEGE_DURATION_MS)):0;
  return Math.min(beatCount,beat+held);
 }
 get siege(){
  const encounter=this.director?.snapshot;
  if(this.status!=='playing'||encounter?.grammar!=='siege'||(encounter.lullRemainingMs??0)>0)return null;
  const crossing=this.crossingRequired;
  const target=crossing?(this.relayBank??this.relayBanks.reduce((best,point)=>
   Math.hypot(point.x-this.player.x,point.y-this.player.y)<Math.hypot(best.x-this.player.x,best.y-this.player.y)?point:best)):this.siegePoint;
  return {beat:encounter.beat??0,x:target.x,y:target.y,radius:crossing?68:220,durationMs:SIEGE_DURATION_MS,
   selectedBank:crossing&&this.relayBank?(this.relayBank.x===this.relayBanks[0].x&&this.relayBank.y===this.relayBanks[0].y?'near':'far'):undefined,
   nearLaneWindup:this.relayVolley!==undefined,
   nearMeleePressure:crossing&&!this.relayBank&&this.enemies.snapshot.enemies.some(enemy=>{
    if(enemy.health<=0||enemy.pod||ranged(enemy.type))return false;
    const near=this.relayBanks[0],dx=near.x-this.siegePoint.x,dy=near.y-this.siegePoint.y;
    const along=Math.max(0,Math.min(1,((enemy.x-this.siegePoint.x)*dx+(enemy.y-this.siegePoint.y)*dy)/(dx*dx+dy*dy)));
    const intercept={x:this.siegePoint.x+dx*along,y:this.siegePoint.y+dy*along};
    return Math.hypot(enemy.x-intercept.x,enemy.y-intercept.y)<230&&canTraverseExpedition(this.geometry,enemy,intercept,enemy.radius);
   }),
   nearBank:crossing&&!this.relayBank?this.relayBanks[0]:undefined,
   remainingMs:this.siegeBeat===encounter.beat?this.siegeRemainingMs:SIEGE_DURATION_MS,crossing,choosing:crossing&&!this.relayBank,farBank:crossing&&!this.relayBank?this.relayBanks[1]:undefined};
 }
 private tickFloorObjectives(ms:number){
  if(!this.gateStaged&&this.node.templateId==='safety-interlock-station'&&this.encounter.pincer?.state==='staging'){
   this.gateStaged=true;
   const heading=Math.atan2(this.geometry.exitPoint.y-this.player.y,this.geometry.exitPoint.x-this.player.x);
   const pads=floorChoicePair(this.geometry,this.player,p=>this.navigation.reachable(p),64,160,heading);
   if(pads.length===2)this.gatePads=pads;
  }
  if(this.crossingRequired&&!this.relayCrossfire)this.stageRelayCrossfire();
  if(this.heldSiegeBeat>=0&&(!this.siege||this.siegeRemainingMs<=0)){this.heldSiegeBeat=-1;this.gateHold=undefined;this.gateGraceUntil=0;this.gatePreviousStrikes.clear();}
  const pad=this.floorControls.find(control=>Math.hypot(control.x-this.player.x,control.y-this.player.y)<=control.radius
   &&(control.kind==='gate'||control.kind==='bank'&&this.crossingRequired));
  if(this.difficulty==='story'&&this.gateHold&&this.heldSiegeBeat<0){
   const hold=this.gateHold;
   const strikes=this.enemies.snapshot.enemies.filter(enemy=>(enemy.meleePhase==='windup'||enemy.meleePhase==='strike')&&
    meleeStrikeContains(enemy.meleeShape,enemy.meleeOriginX,enemy.meleeOriginY,enemy.meleeAngle,hold.x,hold.y,this.player.radius));
   const current=new Set(strikes.map(enemy=>enemy.id));
   for(const id of this.gatePreviousStrikes)if(!current.has(id))this.gatePreviousStrikes.delete(id);
   if(pad?.id!==hold.id&&this.gateGraceUntil<=this.elapsed){
    const striker=strikes.find(enemy=>!this.gatePreviousStrikes.has(enemy.id));
    if(striker){
     this.gatePreviousStrikes.add(striker.id);
     this.gateGraceUntil=this.elapsed+2.5;
     this.presentation.push({type:'story-hold-grace',x:hold.x,y:hold.y,id:striker.id,durationMs:2500});
    }
   }
  }
  if(pad?.kind==='gate'){
   if(this.gateHold?.id!==pad.id)this.gateHold={id:pad.id,ms:0,x:pad.x,y:pad.y};
   this.gateGraceUntil=0;
   this.gateHold.ms+=ms;
   if(this.gateHold.ms>=950&&this.director.closeFlank(pad.id))
    this.presentation.push({type:'boon',boon:'shield',x:pad.x,y:pad.y,encounterCue:'pincer-broken',floorChoice:'gate:'+pad.id});
  }else{
   if(this.heldSiegeBeat<0&&(!this.storyHoldGrace||!this.floorControls.some(control=>control.id===this.gateHold?.id)))this.gateHold=undefined;
   if(pad?.kind==='bank'&&!this.relayBank){
    this.relayBank=pad;
    this.presentation.push({type:'boon',boon:'shield',x:pad.x,y:pad.y,floorChoice:pad.id==='0'?'near bank':'far bank'});
   }
  }
  if(this.storyFirstHold&&!this.holdCornerDashUsed&&this.abilities.snapshot.slots?.dash?.charges===0&&
   this.enemies.snapshot.enemies.some(enemy=>Math.hypot(enemy.x-this.player.x,enemy.y-this.player.y)<95)&&
   [[1,0],[-1,0],[0,1],[0,-1]].filter(([x,y])=>!canTraverseExpedition(this.geometry,this.player,
    {x:this.player.x+x*48,y:this.player.y+y*48},this.player.radius)).length>=2)
   this.holdCornerDashUsed=this.abilities.recoverDashCharge();
  const siege=this.siege;
  if(!siege)return;
  if(this.siegeBeat!==siege.beat){
   const firstSwarmHold=this.difficulty==='standard'&&this.node.templateId==='swarm-junction'&&
    siege.beat===0&&orderRoom(this.expedition.run.roomOrder,this.node.depth).second===false;
   this.siegeBeat=siege.beat;
   this.siegeRemainingMs=firstSwarmHold?8000:SIEGE_DURATION_MS;
   this.relayBank=undefined;this.coverPreview=undefined;
  }
  if(this.node.templateId==='overload-floor'&&!this.coverPreview&&!siege.crossing&&
   Math.hypot(this.player.x-this.siegePoint.x,this.player.y-this.siegePoint.y)<=320)this.previewRelayCover();
  if(this.storyFirstHold&&this.siegeRemainingMs>0){
   if(this.heldSiegeBeat!==siege.beat){this.gatePreviousStrikes.clear();this.gateGraceUntil=0;this.heldSiegeBeat=siege.beat;}
   this.gateHold={id:'siege',x:siege.x,y:siege.y,ms:SIEGE_DURATION_MS-this.siegeRemainingMs};
   const strikes=this.enemies.snapshot.enemies.filter(enemy=>(enemy.type==='brute'||enemy.type==='carrier')&&
    (enemy.meleePhase==='windup'||enemy.meleePhase==='strike')&&
    meleeStrikeContains(enemy.meleeShape,enemy.meleeOriginX,enemy.meleeOriginY,enemy.meleeAngle,siege.x,siege.y,siege.radius));
   for(const id of this.gatePreviousStrikes)if(!strikes.some(enemy=>enemy.id===id))this.gatePreviousStrikes.delete(id);
   const striker=strikes.find(enemy=>!this.gatePreviousStrikes.has(enemy.id));
   if(striker){
    this.gatePreviousStrikes.add(striker.id);
    const teaching=this.holdTeachingUntil===0&&striker.meleePhase==='windup';
    if(teaching){this.enemies.extendWindup(striker.id,650);this.holdTeachingUntil=this.elapsed+2.5;}
    this.gateGraceUntil=Math.max(this.gateGraceUntil,this.elapsed+2.5+(striker.meleePhase==='windup'?striker.meleeRemainingMs/1000:0)+(teaching?.65:0));
    if(teaching)this.holdTeachingGraceUntil=this.gateGraceUntil;
    this.presentation.push({type:'story-hold-grace',x:siege.x,y:siege.y,id:striker.id,durationMs:2500});
   }
  }
  if(!siege.choosing&&Math.hypot(this.player.x-siege.x,this.player.y-siege.y)<=siege.radius){
   const floor=this.node.templateId==='overload-floor'&&this.relayBanks.length&&!this.relayBank?4000:0;
   this.siegeRemainingMs=Math.max(floor,this.siegeRemainingMs-ms);
  }
 }

 get encounterGuardian(){
  return this.expedition.run.version===3
   ?this.director.plan.schedule.find(spawn=>spawn.guardian)?.guardian??null
   :progressionFor(this.node).guardianKind;
 }
 get handlingTuning(){return HANDLING;}
 get reflection(){return this.mutations.evolution.reflection;}
 forEachSignature(visit:import('./game/roguelike/EvolutionRuntime').SignatureSink){
  this.mutations.evolution.visit(visit);
  if(this.debtMs>0)visit('debt',this.player,55,this.debtMs);
 }
 forEachBoonSite(visit:BoonSiteVisitor){this.mutations.forEachBoonSite(visit);}
 get thunderheadCharge(){return this.mutations.thunderheadCharge;}
 get handlingCharges(){return this.mutations.handlingCharges;}
 get encounter(){return this.director.snapshot;}
 get encounterRemaining(){return this.director.snapshot.remaining+this.enemies.activeCount+this.enemies.reservedCount+this.pending.reduce((n,p)=>n+(p.type==='carrier'?4:1),0);}
 get safeguardStats(){return {...this.enemies.safeguardDiagnostics,blockedCombatRemovals:this.blockedCombatRemovals};}
 get canContinue(){const cp=this.suppressSave&&!this.checkpoint.conflict?null:loadCheckpoint(this.storage);if(!cp)return false;const c=new CombatSystem();c.setBuild(cp.build);return c.restoreRunResources(cp.resources);}
 private survival?:InfiniteRun;
 private bestTime=0;
 get infiniteTiles(){return this.survival?.world.tiles;}
 get infiniteBest(){return this.bestTime;}
 get infinite(){return this.survival?.snapshot(this.enemies.snapshot.enemies);}
 get infiniteAssists(){return this.survival?.assists;}
 setInfiniteAssists(options:InfiniteAssists){
  if(this.status!=='paused'||!this.survival)return false;
  this.survival.setAssists(options);
  return true;
 }
 startInfinite(rig:RigId,seed:number,assists?:InfiniteAssists){
  if(!Object.hasOwn(RIG_CATALOG,rig)||!Number.isInteger(seed)||seed<1||seed>0x7fffffff)return false;
  this.nextRigDrill=null;
  this.conditionsEnabled=false;
  this.combat=this.makeCombat();
  this.combat.switchWeapon('rifle');
  this.combat.enableUnlimitedReserves();
  this.expedition=createExpedition(seed,this.combat.getRunResources(),{liaison:rig});
  this.survival=new InfiniteRun(seed,rig,assists);
  this.meridian=undefined;
  this.openSession();
  this.runStats.reset();
  this.lastRepair=undefined;
  this.combat.setBuild(this.expedition.build);
  this.syncKit(0);
  this.kills=0;
  this.elapsed=0;
  this.enterRoom(false);
  this.status='reward';
  return true;
 }

 private resumeInfinite(){
  this.expedition=advanceInfiniteProgression(this.expedition,this.node);
  this.node=this.findNode();
  // One earned level is a room for perk budgets. Crossing a tile or taking an
  // extra Install pick never refills them, and combat itself remains live.
  this.mutations.resetRecoveryLimits();this.debtSpent=false;
  this.grenadeRefunds=0;this.firedSinceSwap=false;this.tacticalLogisticsArmored=0;this.overclockShots=0;this.overclockLastTarget=undefined;this.lastHitSwap.clear();
  this.abilities.resetOverdriveLimit();
  this.combat.setWave(this.node.depth+1);
  if(familyBonuses(this.combat.build).recovery)this.combat.restoreArmor(6);
  this.status='playing';
  this.hurtCooldown=Math.max(this.hurtCooldown,.65);
  this.presentation.push({type:'boon',boon:'shield',x:this.player.x,y:this.player.y,radius:66,durationMs:650});
 }
 newRun(seed=(this.runSequence=Math.imul(this.runSequence,1664525)+1013904223>>>0),options:ExpeditionStartOptions={}){
  this.survival=undefined;
  this.nextRigDrill=null;
  this.blockedCombatRemovals=0;
  this.conditionsEnabled=options.shipConditions!==false;
  this.difficultyMode=difficultyId(options.difficulty??this.difficultyMode);
  const nextCombat=this.makeCombat();
  nextCombat.switchWeapon((options.version??3)===3&&!options.rig&&!options.rigSelect&&!options.startingBoon?'rifle':'shotgun');
  const nextExpedition=createExpedition(seed,nextCombat.getRunResources(),{
   ...options,difficulty:this.difficulty,outfit:options.outfit??STOCK,
  });
  if((nextExpedition.run.launch||nextExpedition.run.outfit)&&!nextCombat.restoreRunResources(nextExpedition.resources))throw new Error('Invalid launch supplies');
  this.presentation.reset();
  this.discardCheckpoint(true);
  this.combat=nextCombat;
  this.expedition=nextExpedition;
  this.meridian=options.campaign && !nextExpedition.build.rig && nextExpedition.run.phase==='starting-boon' ? new Meridian() : undefined;
  this.openSession();
  this.runStats.reset();
  this.lastRepair=undefined;
  this.combat.setBuild(this.expedition.build);
  this.syncKit(0);
  this.kills=0;
  this.elapsed=0;
  const combat=this.expedition.run.phase==='combat';
  this.enterRoom(combat);
  if(this.meridian)this.meridian.enter('awakening-bay','before');
  else if(!combat)this.status='reward';
  if(this.checkpointState!=='clear-failed')this.save();
 }
 continueRun(){
  const cp=this.suppressSave&&!this.checkpoint.conflict?null:this.checkpoint.resume();
  if(!cp)return false;
  const c=this.makeCombat();
  c.setBuild(cp.build);
  if(!c.restoreRunResources(cp.resources))return false;
  c.restoreProtocolTriggers(cp.protocolTriggers);
  this.survival=undefined;
  this.conditionsEnabled=true;
  this.combat=c;
  this.difficultyMode=difficultyId(cp.difficulty);
  this.expedition=restoreExpedition(cp);
  this.meridian=cp.campaign?new Meridian(cp.campaign,cp.passengerMessage):undefined;
  this.openSession();
  this.restorePaymentHistory(cp);
  this.unreadLessons=cp.unreadLessons??[];
  this.repeatReturnFit=cp.repeatReturnFit;
  this.rerollOwed=!!cp.rerollOwed;
  this.repeatCore=cp.repeatCore;
  this.repeatRecipe=cp.repeatRecipe;
  this.lastProtocolOutcomes={...cp.lastProtocolOutcomes};
  this.runStats.reset(cp.stats);
  this.lastRepair=cp.repairDecision;
  this.combat.setBuild(this.expedition.build);
  this.syncKit(cp.abilities?.overdriveCharge??0);
  this.kills=this.runStats.snapshot.kills.total;
  this.elapsed=Object.values(this.runStats.snapshot.roomTimeMs).reduce((a,b)=>a+b,0)/1000;
  const atCase=cp.campaign==='meridian'&&cp.run.phase==='starting-boon';
  this.enterRoom(false,true,atCase?{x:RIFLE.x-26,y:RIFLE.y,angle:0}:undefined);
  this.nextRigDrill=cp.pendingRigDrill?{augment:cp.pendingRigDrill,depth:this.node.depth+1}:null;
  this.status=cp.run.phase==='route'?'route':'reward';
  this.suppressSave=false;
  this.checkpointState='saved';
  if(this.meridian && this.storyRoom){
   if(cp.campaign==='wake'||cp.campaign==='after'){
    this.meridian.enter(this.storyRoom.templateId,cp.campaign==='wake'?'before':'after');
    this.status='playing';
   }
  }
  if(this.status==='route')this.finishChoice();
  return true;
 }
 retryLoadout(seed:number,{liaison,recipePin,launch,outfit}:Pick<ExpeditionStartOptions,'liaison'|'recipePin'|'launch'|'outfit'>={}){
  if(this.status!=='dead'||this.survival)return false;
  const {build,run}=this.expedition;
  // Division Protocol runs redraft their kit from the first Cache; only a legacy rig preset carries over.
  const options={campaign:!!this.meridian,...(build.rig?{rig:build.rig}:{}),difficulty:this.difficulty,version:run.version,liaison,recipePin,launch,outfit};
  const startingBoon=build.rig&&run.version===3?build.mutations[0]:undefined;
  if(startingBoon){
   try{this.newRun(seed,{...options,startingBoon,startingForm:run.startingForm??(isHandlingId(startingBoon)?build.handlingVariants?.[startingBoon]:undefined)});return true;}catch{/* The saved kit may no longer have a legal first boon. */}
  }
  try{this.newRun(seed,options);return true;}catch{return false;}
 }
 private enterRoom(start=true,preserveCredit=false,arrival?:{x:number;y:number;angle:number}){
 this.keepVeteranRelief=false;
 this.combat.setSpecialization(this.expedition.run.outfit?.weapon??undefined);
 this.counterattackKills=0;
 this.fodderKills=0;
 this.siphonArmor=0;
 this.blockedCombatRemovals=0;this.guardianReserve=undefined;this.guardianGroundUntil=0;this.guardianIngressClosure=undefined;this.escortInterceptUntil=0;this.spitterCrossing=undefined;this.consoleRelease=0;this.recoveryGrilleState=undefined;this.consoleExchange=undefined;this.broodStarted.clear();this.protectedStatuses.clear();this.protectedDamage.clear();this.exchangeHistory.clear();this.finalExchange=undefined;this.featuredVolleyUsed=false;this.earlyPressureAt=undefined;this.earlyPressureFollow=undefined;this.earlyHatchReversed=undefined;this.residentialLane=undefined;this.broodSupply=undefined;this.broodChoiceUsed=false;this.broodMarksShownAt=undefined;this.coverPreview=undefined;this.rackShutter=undefined;this.shaftApproach=undefined;this.shaftIngress=undefined;this.relayHeavyRecovered=this.relayHeavyRecovering=false;this.plateRifleHits=0;this.relayCrossfire=false;this.relayVolleyId=undefined;this.hiddenEnemiesMs=0;this.roomStartCredits=this.combat.snapshot.credits;this.usedContractMedkit=false;this.dodgeDrill=null;this.rigDrill=null;this.departures.clear();this.coverLesson=undefined;this.lastAbilityReady={};this.abilitySampleAt=-Infinity;this.deathReadySlot=undefined;this.platedLessonTarget=undefined;this.promptedWeapons=0;this.weaponLesson=undefined;this.stagedCover.clear();this.breakAnnounced=false;this.lastPriorityPoint=undefined;this.broodPodsDestroyed=0;this.broodCollapse=undefined;this.siegeBeat=-1;this.siegeRemainingMs=SIEGE_DURATION_MS;this.relayBank=undefined;this.roomDamageLedger.clear();this.presentation.flush();this.presentation.reset();this.abilityPulseDamage=0;this.storySkipped=false;this.aimPoint=null;this.debtHit=undefined;this.debtMs=0;this.debtKills=0;this.debtSpent=false;this.returnPadSpeedUntil=-1;this.mutations.reset();this.support.reset();this.stations.reset();this.markStrikes=[];this.abilities.resetRoom();this.combat.setOverclock(false);this.node=this.findNode();this.runStats.enterRoom(this.expedition.run.currentNodeId,preserveCredit);this.geometry=this.survival?.world.geometry??createExpeditionGeometry(this.node);
 this.navigation=new FacilityNavigation(this.geometry);
 if(!this.survival)this.prepareSiegePoint();
 else this.navigation.prepare(this.geometry.playerSpawn,1);
 this.gateStaged=false;this.holdTeachingUntil=0;this.holdTeachingGraceUntil=0;this.holdCornerDashUsed=false;this.heldSiegeBeat=-1;this.gateHold=undefined;this.gateGraceUntil=0;this.gatePreviousStrikes.clear();this.spawnNavigation.clear();
 this.gatePads=this.node.templateId==='safety-interlock-station'?floorChoicePair(this.geometry,this.geometry.playerSpawn,p=>this.navigation.reachable(p),64,128):[];
 this.relayBanks=[];this.relayRoutes=[];this.relayShelterStep=undefined;
 if(this.node.templateId==='overload-floor'){
  const reachable=(point:{x:number;y:number})=>this.navigation.reachable(point);
  const [near]=floorChoicePair(this.geometry,this.siegePoint,p=>reachable(p)&&hasClearExpeditionShot(this.geometry,this.siegePoint,p),292,388);
  const [far]=floorChoicePair(this.geometry,this.siegePoint,p=>reachable(p)&&!hasClearExpeditionShot(this.geometry,this.siegePoint,p)
   &&(!near||(p.y-this.siegePoint.y)*(near.y-this.siegePoint.y)<0
    &&Math.hypot(p.x-near.x,p.y-near.y)>450),704,864);
  this.relayBanks=near&&far?[near,far]:floorChoicePair(this.geometry,this.siegePoint,reachable,304,496);
  const routes=new FacilityNavigation(this.geometry);
  this.relayRoutes=this.relayBanks.map(bank=>this.relayRoute(bank,routes));
  const covered=this.relayRoutes[1];
  if(covered)for(let i=1;i<covered.length&&!this.relayShelterStep;i++){
   const from=covered[i-1],to=covered[i],steps=Math.ceil(Math.hypot(to.x-from.x,to.y-from.y)/12);
   for(let step=1;step<=steps;step++){
    const point={x:from.x+(to.x-from.x)*step/steps,y:from.y+(to.y-from.y)*step/steps};
    if(canOccupyExpedition(this.geometry,point,this.player.radius)&&
     clipExpeditionLane(this.geometry,this.siegePoint,point,SPITTER_PROJECTILE_RADIUS+this.player.radius).blocked&&
     clipExpeditionLane(this.geometry,this.siegePoint,point,SPITTER_PROJECTILE_RADIUS).blocked){
     this.relayShelterStep=point;
     break;
    }
   }
  }
 }
 const condition=this.condition;this.roomCondition=condition?new RoomConditionRuntime(condition,this.geometry,this.expedition.run.seed+this.node.depth):null;this.enemies=this.makeEnemies();this.boss.reset();this.bossSlow=1;this.pickups.reset(this.expedition.run.seed+this.node.depth,!!this.survival);this.bullets=[];this.pools=[];this.pending=[];this.clearRequested=false;this.grenadeRefunds=0;this.firedSinceSwap=false;this.tacticalLogisticsArmored=0;this.overclockShots=0;this.overclockLastTarget=undefined;this.lastHitSwap.clear();this.hurtCooldown=0;this.heavyHitGrace=0;this.recentHits=[];this.mutations=this.makeMutations();this.director=this.makeDirector();this.combat.setBuild(this.expedition.build);this.combat.setWave(this.node.depth+1);this.lastWeaponDischargeAt=-Infinity;Object.assign(this.player,this.geometry.playerSpawn,{angle:0,moving:false,vx:0,vy:0,firing:false,reloading:false});this.roomRevision++;this.status='playing';
 if(arrival)Object.assign(this.player,arrival);
 // Build each scheduled body's clearance grid once, before the first
 // combat tick. Unscheduled arrivals still use the same lazy fallback.
 if(!this.survival){
  for(const request of this.director.plan.schedule){
   this.ingressFor(guardianRadius(request.guardian,enemyBodyRadius(request.enemyId,request.elite)));
  }
 }
 const junctionRecovery=orderRecovery(this.difficulty);
 if(start&&junctionRecovery.armor&&orderRoom(this.expedition.run.roomOrder,this.node.depth).second){
  const entrance=this.moveCorpse({...this.player,radius:14},48,0);
  this.pickups.spawn('armor',junctionRecovery.armor,entrance.x,entrance.y);
 }
 if(start&&this.expedition.run.version===3&&this.difficulty==='story'){
  const {health,armor}=this.combat.snapshot;
  const suit=health+armor;
  if(this.node.templateId==='diagnostic-gallery'&&suit<=70)
   this.pickups.spawn('health',suit<=12?65:25,260,485);
  const recovery=this.node.depth===11&&health<50?35:this.node.templateId==='infested-workshop'&&health<=60?25:0;
  if(recovery){
   const entrance=this.moveCorpse({...this.player,radius:14},48,0);
   this.pickups.spawn('health',recovery,entrance.x,entrance.y);
  }
 }
 const room=this.storyRoom;
 if(this.meridian)this.meridian.armoryGuard=armoryGuardian(this.expedition.run.guardianRoute);
 const staging=this.meridian&&room&&this.meridian.enter(room.templateId,
  start&&room.templateId!=='awakening-bay'?'before':'combat');
 if(start&&!staging)this.beginEncounter();
 this.entrySuit=this.combat.snapshot.health+this.combat.snapshot.armor;
 }
 private beginEncounter(){
  this.stageRigDrill();
  this.placeConditionEggs();
  if(this.node.depth===15&&this.expedition.run.junctions?.[11]==='salvage')this.abilities.addCharge(3000);
  this.combat.replenishReserves();
  if(familyBonuses(this.expedition.build).recovery)this.combat.restoreArmor(6);
  this.encounterEvents(this.director.start());
 }
 private meridian?:Meridian;
 get campaign():CampaignFrame|undefined{return this.meridian;}
 get inScene(){return !!this.meridian?.quiet;}
 attachMessage(message?:PassengerMessage){
  if(this.status!=='playing'||this.meridian?.beat!=='uplink-send'||(message!==undefined&&!isPassengerMessage(message)))return false;
  this.meridian.message=message;
  return true;
 }
 advanceDialogue(all=false){if(this.status==='playing')this.meridian?.advance(all);}
 interact(){
  const scene=this.meridian;
  if(this.status!=='playing'||!scene?.quiet)return false;
  const site=scene.action?.site;
  if(!scene.use(this.player))return false;
  if(site)this.player.angle=Math.atan2(site.y-this.player.y,site.x-this.player.x);
  return true;
 }
 turnKey(held:boolean){
  if(!held)this.meridian?.cancelTurn();
  else if(this.status==='playing')this.meridian?.beginTurn(this.player);
 }
 aimDish(angle:number){
  if(this.status==='playing')this.meridian?.aimDish(angle);
 }
 /** A quiet deck keeps native collision and walking. Its clock cannot charge a
  * weapon, spend a consumable, advance a siege or add minutes to the run. */
 private walkScene(scene:Meridian,ms:number,input:GameInput){
  const step=scene.current, p=this.player, dt=ms/1000;
  const stride=step?.shot||step?.still ? 0 : dt*220/Math.max(1,Math.hypot(input.x,input.y));
  let dx=input.x*stride,dy=input.y*stride;
  const object=step?.reach??(scene.opening&&scene.beat==='armed'?RIFLE:undefined);
  if(object&&scene.seconds<(step?.reach ? .4 : .21)){
   const approach=Math.max(-dt*170,Math.min(dt*170,Math.hypot(p.x-object.x,p.y-object.y)-26));
   dx=Math.cos(p.angle)*approach;
   dy=Math.sin(p.angle)*approach;
  }
  const move=this.moveMarine(dx,dy,true);
  p.vx=dt?(move.x-p.x)/dt:0;p.vy=dt?(move.y-p.y)/dt:0;
  p.moving=Math.hypot(p.vx,p.vy)>3;
  if(object)p.angle=Math.atan2(object.y-move.y,object.x-move.x);
  else if(p.moving)p.angle=Math.atan2(p.vy,p.vx);
  else if(step?.action?.site&&scene.inReach(p))p.angle=Math.atan2(step.action.site.y-p.y,step.action.site.x-p.x);
  p.x=move.x;p.y=move.y;
  const wasAuthorized=scene.authorized,wasDestroyed=scene.destroyed;
  const ended=scene.tick(dt,p,input.x);
  if(!wasAuthorized&&scene.authorized)this.save();
  // The cut to Receiving follows the blast. There is no live checkpoint,
  // recoverable health or second reward during that transmission.
  if(!wasDestroyed&&scene.destroyed)this.finishRoom();
  if(!ended)return;
  p.moving=false;p.vx=p.vy=0;
  if(ended==='before'&&this.expedition.run.phase==='combat'){
   this.beginEncounter();
   this.entrySuit=this.combat.snapshot.health+this.combat.snapshot.armor;
  }else if(ended==='authorization'){
   if(scene.authorized)this.commitOverload();
  }else if(ended==='finale'){
   this.status='complete';
  }else{
   this.status='reward';
   this.save();
  }
 }
 pause(){if(this.status==='playing'){this.meridian?.cancelTurn();this.status='paused';this.player.moving=false;}}
 resume(){if(this.status==='paused')this.status='playing';}
 menu(){this.finishRigDrill();this.survival=undefined;this.meridian=undefined;this.status='menu';this.player.moving=false;}
 unreadLessons:readonly ClosingLesson[]=[];
 repeatReturnFit:'a'|'b'|undefined;
 /** A retired card's free reroll that is waiting for room in the reroll store. */
 rerollOwed=false;
 /** A Repeat highlights its card until the first Cache that shows it is resolved. */
 repeatCore:AbilityId|undefined;
 repeatRecipe:StationLinkId|undefined;
 setRepeatCore(ability:AbilityId|undefined){
  this.repeatCore=ability;
  if(this.meridian?.opening||this.status==='reward')this.save();
 }
 /** The recipe must be the run's pin: a Repeat is a pin that remembers the player asked for it. */
 setRepeatRecipe(recipe:StationLinkId|undefined){
  this.repeatRecipe=recipe&&this.expedition.run.recipePin===recipe?recipe:undefined;
  if(this.meridian?.opening||this.status==='reward')this.save();
 }
 /** `shown` is the Cache the player just resolved, by taking a card, salvaging or rerolling it. */
 private settleRepeat(shown:readonly DraftOffer[]){
  if(this.repeatCore&&shown.some(offer=>offer.key===abilityKey(this.repeatCore!)))this.repeatCore=undefined;
  if(this.repeatRecipe&&shown.some(offer=>offer.station===this.repeatRecipe)){this.repeatRecipe=undefined;this.repeatReturnFit=undefined;}
 }
 setUnreadLessons(lessons:readonly ClosingLesson[]){
  this.unreadLessons=lessons;
  if(this.status==='reward')this.save();
 }
 setRepeatReturnFit(fit:'a'|'b'|undefined){
  this.repeatReturnFit=fit;
  if(this.meridian?.opening||this.status==='reward'||this.status==='route')this.save();
 }
 private save(){if(this.survival)return;const build=this.expedition.build,run=this.expedition.run;
 const retired=build.stationCards?.filter(id=>!isPayableStationCard(id)||this.rerollOwed&&isRevivedStationCard(id))??[];
 const history=Object.fromEntries([...this.paymentHistory].filter(([id,fit])=>paymentSignature(build,id)===fit));
 const unread=run.phase==='reward'?this.unreadLessons.filter(lesson=>paymentSignature(build,lesson.id.replace(/^boon:/,'').split('#')[0])):[];
 const result=this.checkpoint.save({version:1,...(this.meridian?{campaign:this.meridian.checkpoint}:{}),
  ...(this.meridian?.message?{passengerMessage:this.meridian.message}:{}),paymentHistory:history,...(retired.length?{retiredCards:retired}:{}),...(retired.length&&this.rerollOwed?{rerollOwed:true}:{}),...(unread.length?{unreadLessons:unread}:{}),...(this.repeatReturnFit&&run.recipePin==='return-round'?{repeatReturnFit:this.repeatReturnFit}:{}),...(this.repeatCore&&run.phase!=='rig-select'&&kitOf(build).tactical!==this.repeatCore?{repeatCore:this.repeatCore}:{}),...(this.repeatRecipe&&run.recipePin===this.repeatRecipe&&!build.stationCards?.includes(this.repeatRecipe)?{repeatRecipe:this.repeatRecipe}:{}),difficulty:this.difficulty,savedAt:Math.round(this.elapsed*1000),...expeditionSaveFields(this.expedition,this.combat.protocolTriggers),...(Object.keys(this.lastProtocolOutcomes).length?{lastProtocolOutcomes:this.lastProtocolOutcomes}:{}),...(this.lastRepair?{repairDecision:this.lastRepair}:{}),...(this.nextRigDrill&&['reward','route'].includes(this.expedition.run.phase)?{pendingRigDrill:this.nextRigDrill.augment}:{}),abilities:{overdriveCharge:this.abilities.snapshot.overdrive.charge},stats:this.stats});if(result.status==='saved'){this.suppressSave=false;this.checkpointState='saved';}else if(result.status==='unavailable'||result.status==='invalid'){if(this.checkpointState!=='clear-failed')this.checkpointState=this.storage?'save-failed':'unavailable';}}
 /** Cards of the pending draft (starting Cache, Division Cache, Logistics drop or Overclock Module). */
 get rewardOffers():readonly DraftOffer[]{return this.status==='reward'?expeditionRewardOffers(this.expedition):[];}
 /** Source of the pending draft, or null when the current reward is not a draft. */
 get rewardSource():RewardSourceId|null{return this.status==='reward'?expeditionRewardSource(this.expedition):null;}
 get activeHazard(){return expeditionActiveHazard(this.expedition,this.node.depth);}
 /** The ability a lockout wager names for this room. It is locked only for the first `lockMs` of the fight: a whole room without it cost the bot 29 more damage and two of three deaths. */
 get hazardLockAbility(){return this.activeHazard==='lockout'?expeditionHazardLock(this.expedition):null;}
 get hazardLockRemainingMs(){return this.hazardLockAbility?Math.max(0,DRAFT_TUNING.hazard.lockMs-this.runStats.roomMs(this.node.id)):0;}
 get hazardLock(){return this.hazardLockRemainingMs>0?this.hazardLockAbility:null;}
 /** The ability snapshot as the player can use it: a slot locked by a wager is not ready, whatever its charge. */
 get usableAbilities(){
  const lock=this.hazardLock,snapshot=this.abilities.snapshot;
  if(!lock||!snapshot.slots)return snapshot;
  const slots={...snapshot.slots};
  for(const slot of ['dash','tactical','power','overdrive'] as const){const value=slots[slot];if(value?.id===lock)slots[slot]={...value,ready:false};}
  return {...snapshot,slots};
 }
 get activeHazardReward(){return expeditionActiveReward(this.expedition,this.node.depth);}
 hazardWager(source:RewardSourceId,key?:string){try{return expeditionHazardWager(this.expedition,source,key);}catch{return null;}}
 get hazardActive(){return this.activeHazard!==null;}
 hazardKind(source:RewardSourceId,key?:string){try{return expeditionHazardKind(this.expedition,source,key);}catch{return null;}}
 hazardPiece(source:RewardSourceId,key?:string,active=false){return expeditionBroodPiece(this.expedition,source,key,active);}
 hazardOptions(_key?:string):readonly RewardSourceId[]{return [];}
 /** The player no longer chooses the next Cache: this is always empty. See `nextCache`. */
 signalOptions(_key?:string):readonly RewardSourceId[]{return [];}
 /** The source of the Cache the game will deal for the next draft room if card `key` (or a salvage, when omitted) is taken, or null. */
 nextCache(key?:string):RewardSourceId|null{if(this.status!=='reward')return null;try{return expeditionDealtSignal(this.expedition,key).options[0]??null;}catch{return null;}}
 /** The named next step one of those signals carries for a recipe the player has started, or null. */
 followUp(key?:string){if(this.status!=='reward')return null;try{return expeditionFollowUp(this.expedition,key);}catch{return null;}}
 /** The card a named-part signal's Cache will hold, with the build it meets, so the signal can name what it replaces. */
 partPreview(key?:string){if(this.status!=='reward')return null;try{return expeditionPartPreview(this.expedition,key);}catch{return null;}}
 /** The follow-up that brought the player to the Cache on screen, or null. */
 get cacheStep(){return this.status==='reward'?expeditionCacheStep(this.expedition):null;}
 /** Credits for declining the pending Cache (35 for passing on its cards, 60 when it is empty), or 0 when it cannot be declined. */
 get salvageValue():number{return this.status==='reward'?expeditionSalvageValue(this.expedition):0;}
 get pendingRewardChoice():string|null{return this.expedition.run.pendingChoice??null;}
 /** Handling form held with the pending reward (`handlingVariants.ts`), or null. Used when resuming the form step. */
 get pendingRewardForm():HandlingForm|null{const decision=this.pendingRewardDecision;return decision==='a'||decision==='b'?decision:null;}
 /** Module refit (phase two contract): what the Module offer `key` can do to a held form, or null for a plain level. */
 moduleHandling(key:string):import('./game/roguelike/handlingVariants').ModuleHandling|null{const offer=this.rewardOffers.find(card=>card.key===key);return offer?moduleHandlingFor(this.expedition.build,offer,this.node.depth):null;}
 /** Report the actions a displayed reward offers without choosing or mutating it. */
 rewardOfferActions(key:string){
  const offer=this.rewardOffers.find(card=>card.key===key);
  return {existing:!!offer&&changesPlay(offer),handling:offer?isNewHandling(offer,this.expedition.build)??null:null,module:!!this.moduleHandling(key)};
 }
 /** The decision held with a pending Module pick (a form, 'original' or 'level'), or null. */
 get pendingRewardDecision():import('./game/roguelike/handlingVariants').ModuleDecision|null{return this.expedition.run.pendingModuleDecision??this.expedition.run.pendingChoiceForm??null;}
 /** Updates pursuit without changing the reservation already recorded for this room. */
 pinRecipe(id: string): boolean {
  const {run,build}=this.expedition;
  if(run.version!==3||!['reward','paused'].includes(this.status)||!isStationLinkId(id)||!stationLinks(expeditionDealerEdition(this.expedition)).some(link=>link.id===id)||build.stationCards?.includes(id))return false;
  if(!this.survival&&!this.checkpoint.current())return false;
  const {recipePin:previous,...rest}=run;
  const pin=previous===id?{}:{recipePin:id};
  this.expedition={...this.expedition,run:{...rest,...pin}};
  if(id!=='return-round'||previous===id)this.repeatReturnFit=undefined;
  // Unpinning a repeated recipe, or pinning another, is the player's own choice to drop it.
  this.repeatRecipe=undefined;
  if(this.survival)return true;
  if(this.status==='reward')this.save();
  else {
   const cp=this.checkpoint.snapshot();
   if(cp?.run.seed===run.seed){
    const {recipePin:_previous,...saved}=cp.run;
    const {repeatReturnFit:_fit,repeatRecipe:_goal,...checkpoint}=cp;
    const result=this.checkpoint.save({...checkpoint,run:{...saved,...pin}});
    this.checkpointState=result.status==='saved'?'saved':'save-failed';
   }
  }
  return true;
 }
 /** Holds a card and its handling decision while its form is chosen. */
 holdRewardChoice(key:string|null,decision?:import('./game/roguelike/handlingVariants').ModuleDecision):boolean{
  if(this.status!=='reward'||this.expedition.run.phase!=='reward'&&this.expedition.run.phase!=='starting-boon')return false;
  try{this.expedition=holdExpeditionChoice(this.expedition,key,decision);}catch{return false;}
  this.save();return true;
 }
 /** Claim one offered card by key; the game then deals the next draft room's Cache (`nextCache`). A newly dealt handling card needs its
  *  handling form ('a' or 'b'). A Module with handling requires a refit or exchange decision. */
 chooseOffer(key:string,decision?:import('./game/roguelike/handlingVariants').ModuleDecision):boolean{if(this.status!=='reward'||this.expedition.run.phase==='rig-select')return false;const hadAugment=TRANSFORMATIVE_AUGMENT_IDS.some(augment=>this.expedition.build.mutations.includes(augment));
 const piercing=this.repeatReturnFit&&decision&&(key==='piercing-rounds'||this.moduleHandling(key)?.amplifier==='piercing-rounds');
 const shown=this.rewardOffers;
 try{this.expedition=claimExpeditionOffer(this.expedition,key,undefined,false,decision);}catch{return false;}
 this.unreadLessons=[];this.settleRepeat(shown);
 if(piercing)this.repeatReturnFit=undefined;
 if(!this.survival)this.scheduleFirstAugmentDrill(key,hadAugment);
 this.combat.setBuild(this.expedition.build);this.syncKit();
 if(this.expedition.run.phase==='reward'){this.save();return true;}
 if(this.expedition.run.phase==='combat'){
  // Keep the marine at the case while the first Cache is fitted.
  const {x,y,angle}=this.player;
  this.enterRoom(!this.survival,false,this.meridian?{x,y,angle}:undefined);
  return true;
 }
 this.finishChoice();return true;}
 private scheduleFirstAugmentDrill(key:string,hadAugment:boolean){
  if(!hadAugment&&TRANSFORMATIVE_AUGMENT_IDS.includes(key as AugmentId))this.nextRigDrill={augment:key as AugmentId,depth:this.node.depth+1};
 }
 /** @deprecated Use chooseOffer. */
 chooseMutation(id:MutationId){this.chooseOffer(id);}
 /** Synchronize the equipped kit while preserving the meter unless the run supplies a restored value. */
 private syncKit(charge?:number){const build=this.expedition.build;for(const [id,fit] of this.paymentHistory)if(paymentSignature(build,id)!==fit)this.paymentHistory.delete(id);this.abilities.setKit(kitOf(build),charge??this.abilities.snapshot.overdrive.charge,dominantDivision(build));}
 reroll(){if(this.status!=='reward')return false;const shown=this.rewardOffers;try{this.expedition=rerollExpedition(this.expedition);this.combat.setCredits(this.expedition.resources.credits);this.grantOwedReroll();this.settleRepeat(shown);this.save();return true;}catch{return false;}}
 private grantOwedReroll(){
  const {run}=this.expedition,tokens=run.rerollTokens??0;
  if(!this.rerollOwed||tokens>=3)return;
  this.expedition=Object.freeze({...this.expedition,run:Object.freeze({...run,rerollTokens:tokens+1})});
  this.rerollOwed=false;
 }
 private applyHealingAllocation(combat:CombatSystem){const act=progressionFor(this.node).act;combat.restoreHealth(25+act*5);combat.restoreArmor(10);}
 /** Preview the free allocation before deciding whether a paid item adds value. */
 private serviceAllocation(combat:CombatSystem){
  if(this.expedition.run.service?.nodeId===this.node.id&&this.expedition.run.service.allocationClaimed)return;
  if(this.node.reward==='healing')this.applyHealingAllocation(combat);
  else if(this.node.reward==='supplies'){combat.collectAmmoPack(false);combat.collectAmmoPack(false);combat.addGrenades(1);}
 }
 /** Detached post-collection state for stock eligibility and item quotes. */
 previewServiceAllocation(){
  const preview=new CombatSystem();
  preview.setModifiers(this.combat.modifiers);
  preview.setBuild(this.expedition.build);
  if(!preview.restoreRunResources(this.combat.getRunResources()))return undefined;
  this.serviceAllocation(preview);
  return preview;
 }
 private allocateService(){this.serviceAllocation(this.combat);this.expedition=markExpeditionAllocation(this.expedition,this.combat.getRunResources());}
 private equippedAugmentPairs(){
  const kit=kitOf(this.expedition.build),keys=(['tactical','power','dash','overdrive'] as const).flatMap(slot=>kit[slot]?[abilityKey(kit[slot]!)]:[]);
  const seen=new Set<RigId>();
  return (['tactical','power','dash','overdrive'] as const).flatMap(slot=>{
   const ability=kit[slot],division=ability&&abilityDivision(ability);
   if(!ability||!division||seen.has(division))return [];
   const pair=TRANSFORMATIVE_AUGMENT_PAIRS[division],key=abilityKey(ability);
   if(!pair.some(id=>BOON_META[id]?.needs?.includes(key)))return [];
   seen.add(division);
   return [{pair,equipped:pair.filter(id=>BOON_META[id]?.needs?.some(need=>keys.includes(need)))}];
  });
 }
 private legalTransformativeAugments(tieSeed?:number){return legalAugments(this.expedition.build,tieSeed);}
 get returningRigAugments(){
  return serviceStock(this.expedition.run,'rig-return')?[...new Set(this.legalTransformativeAugments())].slice(0,3):[];
 }
 get finalFitting(){
  const {run,build}=this.expedition;
  if(this.status!=='reward'||run.phase!=='reward'||this.node.reward!=='supplies'||this.node.depth!==18||run.version!==3||run.completedNodeIds.length!==19)return undefined;
  if(run.service?.purchases.includes('final-fitting')){
   const id=build.mutations.at(-1);
   return id?{id,installed:true}:undefined;
  }
  const id=finalFittingChoice(build,run.seed,this.node.depth);
  return id?{id,installed:false}:undefined;
 }
 canPurchaseService(purchase:ServiceId,augment?:string){
  if(this.status!=='reward'||this.expedition.run.phase!=='reward'||!['healing','supplies'].includes(this.node.reward)||this.combat.snapshot.dead||!SERVICE_IDS.includes(purchase))return false;
  if(this.survival&&['ammo','route-ammo','revive'].includes(purchase))return false;
  if(!serviceStock(this.expedition.run,purchase)||this.combat.snapshot.credits<serviceCost(purchase,this.node.depth))return false;
  if(purchase==='rig-return')return this.returningRigAugments.some(id=>augment===undefined||id===augment);
  if(purchase==='final-fitting'){const fitting=this.finalFitting;return !!fitting&&!fitting.installed&&(augment===undefined||augment===fitting.id);}
  const preview=this.previewServiceAllocation();if(!preview)return false;
  if(purchase==='heal')return preview.restoreHealth(serviceRepairAmounts(this.difficulty).heal)>0;
  if(purchase==='armor')return preview.restoreArmor(serviceRepairAmounts(this.difficulty).armor)>0;
  if(purchase==='medkit')return preview.snapshot.medkits<6;
  if(purchase==='grenade')return preview.snapshot.grenades<6;
  if(purchase==='reroll')return this.futureRerollAvailable&&(this.expedition.run.rerollTokens??0)<3;
  if(purchase==='upgrade')return availableAugmentUpgrades(this.expedition.build).some(id=>augment===undefined||id===augment);
  if(purchase==='revive')return !this.expedition.run.finaleRevive;
  if(purchase==='route-ammo'){
   const route=this.expedition.run.guardianRoute;
   if(!route)return false;
   const supply=GUARDIAN_SUPPLIES[route];
   if(supply.weapon==='rocket')return preview.nextRoomRockets(supply.rounds)>preview.nextRoomRockets();
   const {reserve,maxReserve}=preview.mutationResources(supply.weapon);
   return reserve<maxReserve;
  }
  const before=preview.getRunResources();preview.refillShopAmmo();const after=preview.getRunResources();return (Object.keys(before.ammo) as WeaponId[]).some(id=>after.ammo[id].reserve>before.ammo[id].reserve);
 }
 purchaseService(purchase:ServiceId,augment?:string){
  const upgrade=availableAugmentUpgrades(this.expedition.build).find(id=>id===augment);
  const returning=purchase==='final-fitting'?this.finalFitting?.id:this.returningRigAugments.find(id=>id===augment);
  if(((purchase==='rig-return'||purchase==='final-fitting')&&!returning)||(purchase==='upgrade'&&!upgrade)||!this.canPurchaseService(purchase,augment))return false;
  const preview=new CombatSystem();preview.setBuild(this.expedition.build);
  if(!preview.restoreRunResources(this.combat.getRunResources()))return false;
  this.serviceAllocation(preview);
  const apply=(combat:CombatSystem)=>{
   if(purchase==='heal')combat.restoreHealth(serviceRepairAmounts(this.difficulty).heal);
   else if(purchase==='armor')combat.restoreArmor(serviceRepairAmounts(this.difficulty).armor);
   else if(purchase==='ammo')combat.refillShopAmmo();
   else if(purchase==='route-ammo'&&this.expedition.run.guardianRoute){
    const supply=GUARDIAN_SUPPLIES[this.expedition.run.guardianRoute];combat.grantRouteAmmo(supply.weapon,supply.rounds);
   }
   else if(purchase==='medkit'){const before=combat.getRunResources();combat.restoreRunResources({...before,medkits:Math.min(6,before.medkits+1)});}
   else if(purchase==='grenade')combat.addGrenades(2);
  };
  const oldBuild=this.expedition.build;
  let next:Expedition;
  try{
   const allocated=markExpeditionAllocation(this.expedition,preview.getRunResources());
   apply(preview);
   const build=purchase==='rig-return'||purchase==='final-fitting'?addMutation(oldBuild,returning!):purchase==='upgrade'?upgradeBuildAugment(oldBuild,upgrade!):oldBuild;
   next=recordExpeditionPurchase(allocated,purchase,{...preview.getRunResources(),credits:allocated.resources.credits-serviceCost(purchase,this.node.depth)},build);
  }catch{return false;}
  this.serviceAllocation(this.combat);const before=this.combat.snapshot.health;
  apply(this.combat);this.combat.setCredits(next.resources.credits);
  if(purchase==='heal'){
   const previous=this.lastRepair?.room===this.node.id&&this.lastRepair.offer==='service'?this.lastRepair.hp:0;
   this.lastRepair={room:this.node.id,offer:'service',choice:'took',hp:previous+this.combat.snapshot.health-before};
  }
  if(returning&&(purchase==='rig-return'||purchase==='final-fitting'))this.scheduleFirstAugmentDrill(returning!,TRANSFORMATIVE_AUGMENT_IDS.some(id=>oldBuild.mutations.includes(id)));
  this.expedition=next;this.combat.setBuild(next.build);this.syncKit();this.save();return true;
 }
 claimResources(purchase:ServiceId|null=null):boolean{
  if(this.status!=='reward'||this.expedition.run.phase!=='reward')return false;
  if(this.node.reward==='upgrade'||this.node.reward==='rare-upgrade'){
   const value=this.salvageValue;
   if(purchase||!value)return false;
   const credits=this.combat.snapshot.credits+value,shown=this.rewardOffers;
   let next:Expedition;
   try{next=claimExpeditionResources(this.expedition,{...this.combat.getRunResources(),credits});}catch{return false;}
   if(!this.combat.setCredits(credits))return false;
   this.runStats.recordCredits(value);
   this.settleRepeat(shown);
   this.expedition=next;
  }else{
   if(!['healing','supplies'].includes(this.node.reward))return false;
   if(purchase&&!this.purchaseService(purchase))return false;
   this.allocateService();
   const boughtRepair=this.expedition.run.service?.purchases.includes('heal');
   if(!boughtRepair&&this.canPurchaseService('heal')){
    this.lastRepair={room:this.node.id,offer:'service',choice:'passed',
     hp:Math.min(100-this.combat.snapshot.health,serviceRepairAmounts(this.difficulty).heal)};
   }
   this.expedition=claimExpeditionResources(this.expedition,this.combat.getRunResources());
  }
  this.syncKit();this.finishChoice();return true;
 }
 private finishChoice(){
  this.unreadLessons=[];
  if(this.survival)return this.resumeInfinite();
  this.status='route';
  this.save();
  if(this.meridian&&this.node.templateId==='manual-control-chamber'){
   if(this.meridian.authorized)this.commitOverload();
   else if(this.meridian.enter('manual-control-chamber','authorization'))this.status='playing';
   return;
  }
  if(this.expedition.run.version===3&&this.node.templateId!=='manual-control-chamber'&&
     !detourOffers(this.expedition.run).length&&!this.conditionFor(this.node.depth+1)&&this.node.next.length===1){
   this.expedition=chooseExpeditionRoute(this.expedition,this.node.next[0]);
   this.enterRoom();
  }
 }
 readonly boonStatuses=(id:number)=>this.mutations.statuses(id);
 conditionFor(depth:number,salvage=false){return shipCondition(this.expedition.run,depth,salvage);}
 get condition(){return this.conditionsEnabled?this.conditionFor(this.node.depth,this.expedition.run.detour?.choice==='salvage'):undefined;}
 get storyRoom(){return storyRoomFor(this.node.templateId);}
 openingName(depth?:number,salvage=false){
  if(depth===undefined)return this.director.plan.openingName;
  const run=this.expedition.run;
  if(depth===8&&run.version===3)return 'Bait the ram into the rack shutter';
  if(depth===9&&run.version===3)return 'Use the relay receiver as cover';
  if(depth===GUARDIAN_ROUTE_DEPTH&&run.guardianRoute){
   const route=GUARDIAN_ROUTES[run.guardianRoute];
   return `${route.name} · ${route.banner}`;
  }
  return run.runStructure?storyOpening(run.seed,depth,this.difficulty==='story',salvage&&isJunction(depth),run.junctions).name:undefined;
 }
 private startWeaponLesson(weapon:'plasma'|'rocket',target:number){
  if(this.expedition.run.version!==3)return;
  const flag=weapon==='plasma'?1:2;
  const lessons=this.expedition.run.weaponLessons??0;
  if(((lessons|this.promptedWeapons)&flag)!==0||this.weaponLessonPrompt)return;
  this.promptedWeapons|=flag;
  this.weaponLesson={weapon,target,until:this.elapsed+4};
 }
 private completeWeaponLesson(flag:1|2){
  if(this.expedition.run.version!==3)return;
  const lessons=this.expedition.run.weaponLessons??0;
  if((lessons&flag)!==0)return;
  if(this.weaponLesson?.weapon===(flag===1?'plasma':'rocket'))this.weaponLesson=undefined;
  this.expedition=Object.freeze({...this.expedition,run:Object.freeze({
   ...this.expedition.run,weaponLessons:(lessons|flag) as 1|2|3,
  })});
 }
 get weaponLessonPrompt(){
  const lesson=this.weaponLesson;
  if(!lesson||this.elapsed>=lesson.until){
   const plate=this.node.templateId==='residential-gallery'&&this.platedLessonTarget!==undefined?this.enemies.getSnapshot(this.platedLessonTarget):undefined;
   return plate?.armor?{target:plate,text:'4 · Plasma breaks armour'}:undefined;
  }
  if(lesson.weapon==='rocket'&&!this.rocketLessonLead(lesson.target))return undefined;
  const target=this.enemies.getSnapshot(lesson.target);
  if(!target||lesson.weapon==='plasma'&&!target.armor)return undefined;
  return {target,text:lesson.weapon==='plasma'?'4 · Plasma breaks armour':'5 · Rocket the incoming pair from range'};
 }
 private lookForWeaponLessons(){
  if(this.expedition.run.version!==3||this.weaponLessonPrompt)return;
  const remaining=3&~((this.expedition.run.weaponLessons??0)|this.promptedWeapons);
  if(!remaining)return;
  const enemies=this.enemies.snapshot.enemies;
  if(enemies.some(enemy=>enemy.elitePower?.phase==='warning'||enemy.elitePower?.phase==='active'||enemy.windupMs>0||enemy.chargeMs>0||enemy.meleePhase==='windup'||enemy.pod||(enemy.broodRemainingMs??0)>0))return;
  if(this.node.depth>=2&&(remaining&1)){
   const plate=enemies.find(enemy=>enemy.armor>0&&Math.hypot(enemy.x-this.player.x,enemy.y-this.player.y)<=360
    &&hasClearExpeditionShot(this.geometry,this.player,enemy));
   if(plate){this.startWeaponLesson('plasma',plate.id);return;}
  }
  if(this.node.depth<2||!(remaining&2))return;
  const lead=this.rocketLessonLead();
  if(lead)this.startWeaponLesson('rocket',lead.id);
 }
 private rocketLessonLead(requiredId?:number){
  const enemies=this.enemies.snapshot.enemies;
  const rocket=WEAPONS.rocket;
  // Project the draw and one simulation step, then solve relative motion in flight.
  const draw=.2;
  const incoming=enemies.filter(enemy=>{
   if(!lightHunter(enemy.type))return false;
   const x=this.player.x-enemy.x,y=this.player.y-enemy.y,distance=Math.hypot(x,y);
   const closing=(x*enemy.velocityX+y*enemy.velocityY)/distance;
   const radius=enemyShotRadius(enemy.type,enemy.elite,enemy.radius,enemy.champion,{pod:enemy.pod,fodder:enemy.fodder});
   const gap=distance-radius-rocket.projectileRadius-closing*draw;
   const contact=gap*rocket.projectileSpeed/(rocket.projectileSpeed+closing);
   return contact>=Math.max(ROCKET_ARM_DISTANCE,rocket.splashRadius)&&distance<=400
    &&x*enemy.velocityX+y*enemy.velocityY>distance*35&&hasClearExpeditionShot(this.geometry,this.player,enemy);
  });
  return incoming.find(enemy=>(requiredId===undefined||enemy.id===requiredId)&&incoming.some(other=>other!==enemy&&Math.hypot(enemy.x-other.x,enemy.y-other.y)<=88
   &&hasClearExpeditionShot(this.geometry,enemy,other)));
 }

 get coverLessonActive(){
  return !!this.coverLesson&&!this.coverLesson.learned&&this.enemies.snapshot.enemies.some(enemy=>enemy.type==='spitter');
 }
 get escortExitOpen(){
  if(this.status!=='playing'||!this.clearRequested||this.pending.length)return false;
  const live=this.enemies.snapshot.enemies;
  return live.length>0&&live.every(enemy=>this.departures.get(enemy.id)?.escort);
 }
 get encounterObjective(){if(this.status!=='playing')return '';if(this.elapsed<this.guardianGroundUntil)return this.guardianIngressClosure?'Reserve cut · finish the escort':'Ingress sealed · finish the escort';if(this.guardianReserve)return this.guardianReserve.heldAt!==undefined?'Escort held at the hatch · finish the guardian':'Escort at the hatch · interrupt the guardian';if(this.usesManualGrilleLane&&this.recoveryGrille?.state==='closed')return this.recoveryGrille.grilleReserveCount?'Grille sealed · later reserves cut':'Grille sealed';if(this.usesManualGrilleLane&&this.recoveryGrille?.state==='waiting')return 'Use the console as cover against the escort, or round the corner and shoot the recovering Brute';if(this.elapsed<this.escortInterceptUntil)return 'Spitter escort incoming · intercept it at the marked hatch';if(this.escortExitOpen)return 'Exit open · escorts retreating';if(this.dodgeDrill)return this.dodgeDrill.confirmation>0?(this.dodgeDrill.earned?'Punished · 20 CR':'Drill ended'):(this.dodgeDrill.caught?'Practice strike — no damage. Step across the red edge sooner, then shoot the recovering body.':'Bonus drill · 20 CR — Step across the red edge, then shoot the recovering body.');if(this.rigDrill)return this.rigDrill.won?'Augment demonstrated · 15 CR':this.drillPlan(this.rigDrill.augment).prompt;if(this.director.objectiveBroken)return this.encounter.grammar==='pincer'?'PINCER BROKEN — flank sealed':'Leader down · finish the escort';const {pincer,reserve}=this.encounter;if(reserve)return `Reserve breach · ${Math.ceil(reserve.remainingMs/1000)}s · Kill the marked ${reserve.leader}`;if(this.floorControls.some(pad=>pad.kind==='gate'))return 'Hold either floor control to seal its flank';if(pincer?.state==='staging')return `Flank massing · ${Math.ceil(pincer.remainingMs/1000)}s to break the screen`;if(pincer?.state==='open')return 'Flank gate open';const siege=this.siege;if(siege){if(siege.choosing)return 'Relay bank failing · Short · exposed / Long · covered';if(this.relayCoverPreview)return 'Next bank · Short · exposed / Long · covered';if(siege.remainingMs<=0)return 'Relay charged — clear the remaining attackers.';return `${Math.hypot(this.player.x-siege.x,this.player.y-siege.y)<=siege.radius?'Hold':'Reach'} the exit relay: ${Math.ceil(siege.remainingMs/1000)}s charge remaining.`;}const brood=this.broodInterruption;if(brood)return brood.canceled?`BROOD INTERRUPTED — ${brood.canceled} arrivals stopped`:'BROOD INTERRUPTED — punish the Matron';const threats=this.enemies.snapshot.enemies;if(threats.some(enemy=>enemy.champion==='warden'&&enemy.wallStunAngle!==undefined))return 'Warden stunned by the wall — punish the opening.';if(this.relayShutter&&threats.some(enemy=>enemy.champion==='warden'))return 'Rack shutter · Bait the Warden’s ram into the marked panel';if(threats.some(enemy=>enemy.champion==='matron'&&(enemy.broodRemainingMs??0)>0))return 'Matron is brooding — focus fire to interrupt.';if(threats.some(enemy=>enemy.pod))return 'Destroy the brood pods before they hatch.';
  const encounter=this.director.snapshot;
  if(this.node.templateId==='overload-floor'&&!siege&&!(encounter.lullRemainingMs??0)&&this.hiddenEnemiesMs>=10000)return 'Sweep around the reactor to reach the remaining attackers';
  if(!encounter.lullRemainingMs && encounter.beatRemaining===0 && !this.pending.length &&
    threats.length>0 && threats.length<=3 && threats.every(enemy=>!enemy.priority&&!enemy.champion)){
   const nearest=threats.reduce((a,b)=>Math.hypot(a.x-this.player.x,a.y-this.player.y)<=Math.hypot(b.x-this.player.x,b.y-this.player.y)?a:b);
   return `${threats.length} left in wave · nearest ${nearest.type}`;
  }
  if((encounter.canceledReinforcements??0)>0&&!(encounter.lullRemainingMs??0))return `Reinforcements stopped · ${encounter.canceledReinforcements} arrivals canceled`;
  if(!encounter.lullRemainingMs && threats.some(enemy=>swarms(enemy.type))){
   if(threats.some(enemy=>enemy.type==='stalker'&&enemy.meleePhase==='windup'))return 'Stalker winding up · sidestep';
   if(threats.some(enemy=>enemy.type==='quillback'&&enemy.pendingAttack==='spit'))return 'Quillback volley · take cover';
   if(threats.some(enemy=>enemy.type==='mortar'&&enemy.pendingAttack==='spit'))return 'Mortar incoming · leave the ring';
   if(threats.some(enemy=>enemy.type==='spitter'&&!enemy.pod))return 'Spitter in the swarm · break line of sight';
  }
  return (encounter.lullRemainingMs??0)>0?`Regroup · next wave in ${Math.ceil(encounter.lullRemainingMs!/1000)}s`:(encounter.beatLabel??'');}
 private storySkipped=false;
 get storyPresentation(){return this.storySkipped||this.meridian?undefined:this.storyRoom?.story;}
 skipStory(){this.storySkipped=true;}
 get storyStatus(){
  if(!this.storyRoom)return '';
  if(this.status==='complete'||this.meridian?.destroyed)return SACRIFICE_ENDING;
  const depth=this.node.depth,cleared=this.expedition.run.completedNodeIds.length>depth;
  if(this.meridian){
   const scene=this.meridian;
   const through=depth+Number(cleared&&scene.stage!=='after');
   if(scene.authorized)return 'New Earth warned · 4,111 alive · Overload authorized';
   if(through>=14||depth===13&&scene.stage==='after'&&!['shaft-eye','shaft-loss'].includes(scene.beat))
    return '4,111 alive · PURSER offline · Overload off';
   if(through>=12||depth===11&&scene.stage==='after'&&!['audit-pull','audit-print'].includes(scene.beat))
    return 'PURSER knew the purge would kill us before waking me.';
   if(through>=11||['sim-zero','sim-actual','sim-audit'].includes(scene.beat))return '4,111 alive · The simulation predicts no survivors.';
   if(through>=10||depth===9&&cleared)return 'New Earth warned · Meridian still on course';
   if(depth===9&&(scene.stage==='combat'||scene.beat==='uplink-warning'||scene.beat==='uplink-guard'))
    return 'Warning transmitting · Waiting for New Earth';
   if(through>=2)return 'PURSER says the purge will save all 4,111 sleepers and me.';
   if(through>=1)return '4,111 people asleep in cryo · Reach the transmitter';
   return scene.opening ? 'Migration ship Meridian' : 'Warn New Earth about the boarding.';
  }
  if(depth>=11)return 'NEW EARTH WARNED / PASSENGERS ALIVE / AI LIED. THE PURGE KILLS EVERYONE. LOCAL RECORD: AI KNEW BEFORE AWAKENING.';
  if(depth>=10)return 'WARNING RECEIVED / NEW EARTH PREPARING FOR WAR / SERVICE DISPLAY: PURGE DESTROYS OCCUPIED CRYO DECKS.';
  if(depth===9&&cleared)return 'WARNING RECEIVED / NEW EARTH PREPARING FOR WAR / PASSENGERS ALIVE';
  return 'MERCENARY / PASSENGERS ALIVE / AI PROMISE: YOU AND THE PASSENGERS WILL SURVIVE.';
 }
 authorizeDestruction(){
  if(this.meridian||this.status!=='route'||this.node.templateId!=='manual-control-chamber')return false;
  return this.commitOverload();
 }
 private commitOverload(){
  this.expedition=authorizeExpeditionDestruction(this.expedition);this.enterRoom();return true;
 }
 private collectLoot(sweep=false){
  const pickupEfficiency=this.survival?1:DIFFICULTIES[this.difficulty].pickups;
  for(const p of this.pickups.snapshot){
   const c=this.pickups.collect(p.id,sweep?p:this.player,{pickupEfficiency});
   if(!c.collected)continue;
   const r=c.reward;
   if(r.kind==='xp'){
    if(this.survival)this.survival.xp+=r.amount;
   }else if(r.kind==='health')this.combat.restoreHealth(r.amount);
   else if(r.kind==='armor')this.combat.restoreArmor(r.amount);
   else if(r.kind==='ammo')this.combat.collectAmmoPack();
   else if(r.kind==='grenade'){
    this.combat.addGrenades(r.amount);
    if(this.survival?.openCache(p.id,this.pickups))
     this.presentation.push({type:'boon',boon:'charge',x:p.x,y:p.y,radius:100});
   }else{
    const credits=Math.max(1,Math.round(r.amount*.15));
    this.combat.setCredits(this.combat.snapshot.credits+credits);
    this.runStats.recordCredits(credits);
   }
   this.presentation.push({type:'pickup',x:p.x,y:p.y,pickupKind:r.kind,shardXp:r.kind==='xp'?r.amount:undefined});
  }
 }

 route(id:string,detour?:DetourChoice,augment?:string){
  if(this.status!=='route'||this.node.templateId==='manual-control-chamber')return;
  const depth=this.node.depth;
  const upgrade=availableAugmentUpgrades(this.expedition.build).find(id=>id===augment);
  if(detour==='salvage'&&(depth===fieldWorkshopDepth&&(!upgrade||this.combat.snapshot.credits<180)||depth===6&&this.combat.snapshot.credits<70))return;
  const healthBefore=this.combat.snapshot.health;
  this.expedition=chooseExpeditionRoute(this.expedition,id,detour);
  const guardianRoute=depth===2?this.expedition.run.guardianRoute:undefined;
  if(!guardianRoute&&detour==='direct'&&depth===2){
   this.combat.restoreHealth(EARLY_LOCKER.health);this.combat.addGrenades(EARLY_LOCKER.grenades);
  }
  if(detour==='direct'&&depth===fieldWorkshopDepth)this.combat.restoreHealth(fieldInfirmaryHealth);
  if(detour&&(depth===fieldWorkshopDepth||depth===2&&!guardianRoute)){
   const infirmary=depth===fieldWorkshopDepth;
   this.lastRepair={room:this.node.id,offer:infirmary?'infirmary':'locker',
    choice:detour==='direct'?'took':'passed',hp:detour==='direct'
     ?this.combat.snapshot.health-healthBefore
     :Math.min(100-healthBefore,infirmary?fieldInfirmaryHealth:EARLY_LOCKER.health)};
  }
  if(detour==='salvage'){
   if(depth===2&&!guardianRoute)this.awardCredits(EARLY_LOCKER.salvageCredits);
   if(depth===6){this.awardCredits(-70);this.combat.restoreArmor(25);this.combat.addGrenades(2);}
   if(depth===fieldWorkshopDepth&&upgrade){
    this.awardCredits(-180);
    const build=upgradeBuildAugment(this.expedition.build,upgrade);
    this.expedition=Object.freeze({...this.expedition,build});this.combat.setBuild(build);this.syncKit();
   }
  }
  if(guardianRoute)this.awardCredits(EARLY_LOCKER.salvageCredits);
  this.expedition=Object.freeze({...this.expedition,resources:this.combat.getRunResources()});
  this.enterRoom();
  if(guardianRoute){
   this.combat.grantRouteAmmo(guardianRoute==='brood'?'rocket':'plasma',guardianRoute==='brood'?2:24);
   this.expedition=Object.freeze({...this.expedition,resources:this.combat.getRunResources()});
  }
 }
 private awardCredits(amount:number){
  this.combat.setCredits(this.combat.snapshot.credits+amount);
  if(amount>0)this.runStats.recordCredits(amount);
 }
 private moveMarine(dx:number,dy:number,slide:boolean){
  const solids=this.boss.snapshot.active?this.targets().filter(t=>t.id<0&&t.immovable&&t.health>0):[];
  return moveMarine(this.geometry,this.player,dx,dy,solids,slide);
 }
 moveCorpse(p:{x:number;y:number;radius:number},dx:number,dy:number,blockDeployables=false){
  const solids=p===this.player&&this.boss.snapshot.active?this.targets().filter(t=>t.id<0&&t.immovable&&t.health>0):[];
  // An embedded marine may increase clearance, even before clearing the full radius.
  // Dash passes through ordinary enemies but never enters Queen/nest solids.
  const canMove=(nextX:number,nextY:number,fromX:number,fromY:number)=>{
   const from={x:fromX,y:fromY},to={x:nextX,y:nextY};
   const clear=canOccupyExpedition(this.geometry,from,p.radius)
    ?canTraverseExpedition(this.geometry,from,to,p.radius):canOccupyExpedition(this.geometry,to,p.radius);
   return clear&&(!blockDeployables||!this.abilities.blocksMovement(from,to,p.radius))&&solids.every(t=>{
    const radius=p.radius+t.radius,before=Math.hypot(from.x-t.x,from.y-t.y),after=Math.hypot(to.x-t.x,to.y-t.y);
    return after>=radius-1e-7||before<radius&&after>before+1e-9;
   });
  };
  let x=p.x,y=p.y,blocked=false;const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/6));
  for(let i=0;i<steps;i++){
   if(dx){if(canMove(x+dx/steps,y,x,y))x+=dx/steps;else blocked=true;}
   if(dy){if(canMove(x,y+dy/steps,x,y))y+=dy/steps;else blocked=true;}
  }
  return{x,y,blocked};
 }
 private previousTargetSample?: {revision:number;at:number;ms:number};
 private readonly previousTargetPositions = new Map<number, {x:number;y:number}>();
 private readonly shotRadii = new Map<number, number>();
 private readonly previousTargetBuffer: {x:number;y:number}[] = [];
 private targetCache:MutationTarget[]|null=null;private targetSnapshot:unknown;private targetBossActive=false;
 private punishableEnemy(enemy: {meleePhase?:string;stunRemainingMs?:number;elitePower?:EnemySnapshot['elitePower']}|null|undefined):boolean{
  return !!enemy&&(enemy.elitePower?.phase==='recovery'||enemy.meleePhase==='recovery'||(enemy.stunRemainingMs??0)>0);
 }
 targets():MutationTarget[]{
  const snapshot=this.enemies.snapshot,q=this.boss.snapshot;
  if(!q.active&&!this.targetBossActive&&this.targetCache&&this.targetSnapshot===snapshot)return this.targetCache;
  this.targetBossActive=q.active;this.targetSnapshot=snapshot;
  const a:MutationTarget[]=snapshot.enemies.filter(e=>!this.isGuardianReserveEscort(e.id)).map(e=>({
   id:e.id,x:e.x,y:e.y,radius:e.radius,health:e.health,maxHealth:e.maxHealth,immovable:e.pod?true:undefined,
   family:e.type,elite:e.elite,champion:e.champion,fodder:e.fodder,
   arrivalProtected:e.arrivalProtected,guardian:!!e.champion,
   resistant:this.expedition.run.version===3?Boolean(e.controlResistant||e.champion||(e.type==='brute'&&e.elite)):e.elite||!!e.champion,
  }));
  if(q.active){
   a.push({id:-1,x:q.x,y:q.y,radius:92,health:q.health,maxHealth:q.maxHealth,immovable:true});
   for(const n of q.nests)a.push({id:-100-n.id,x:n.x,y:n.y,radius:28,health:n.health,maxHealth:n.maxHealth,immovable:true});
  }
  this.targetCache=a;return a;
 }
 private ingressFor(radius:number){
  if(this.survival){this.navigation.prepare(this.player,1);return this.navigation;}
  let navigation=this.spawnNavigation.get(radius);
  if(!navigation){
   navigation=this.navigation.forRadius(radius).ingress(this.geometry.playerSpawn,1);
   this.spawnNavigation.set(radius,navigation);
  }
  return navigation;
 }
 private spawn(type:StandardEnemyId,x:number,y:number,elite=false,guardian?:'warden'|'matron',options:EnemySpawnOptions={},shutterSpitter?:true,approachLeadMs?:number,chilledArrival?:true,crossingEnd?:{x:number;y:number},interceptionEscort?:true){
  if(this.storyFirstHold&&this.siegeRemainingMs>8000)elite=false;
  const radius=guardianRadius(guardian,enemyBodyRadius(type,elite)),origin=options.podOrigin;
  const ingress=this.ingressFor(radius);
  const podNeighbors=origin?this.enemies.snapshot.enemies:undefined;
  // I13 pod retries search the entire authored hatch annulus, never a remote breach.
  const tries=origin?73:25,baseAngle=origin?Math.atan2(y-origin.y,x-origin.x):0;
  for(let i=0;i<tries;i++){
   let p=ingressCandidate(x,y,i);
   if(origin&&i>0){
    const angle=baseAngle+((i-1)%24)*Math.PI*2/24;
    const ring=BOSS_BODIES.matron.hatchRingMin+(Math.floor((i-1)/24)+.5)*(BOSS_BODIES.matron.hatchRingMax-BOSS_BODIES.matron.hatchRingMin)/3;
    p={x:origin.x+Math.cos(angle)*ring,y:origin.y+Math.sin(angle)*ring};
   }
   if(origin){const ringDistance=Math.hypot(p.x-origin.x,p.y-origin.y);if(ringDistance<BOSS_BODIES.matron.hatchRingMin||ringDistance>BOSS_BODIES.matron.hatchRingMax)continue;}
   // I13: rooted pods cannot separate themselves; reserve a clear native body circle.
   if(podNeighbors){let occupied=false;for(const neighbor of podNeighbors)if(Math.hypot(p.x-neighbor.x,p.y-neighbor.y)<radius+neighbor.radius+.5){occupied=true;break;}if(occupied)continue;}
   if(Math.hypot(p.x-this.player.x,p.y-this.player.y)>radius+this.player.radius+(options.pod?0:options.closeIngress?0:options.lesson||guardian==='warden'?20:80)&&canOccupyExpedition(this.geometry,p,radius)){
    // A legal circle inside an isolated pocket is not an entrance. The pending
    // request rotates to another open breach when no connected candidate fits.
    if(!ingress.reachable(p,radius))continue;
    const result=this.enemies.spawn(type,p.x,p.y,elite,options);if(result.spawned){
     if(options.recoveryFloorMs&&this.recoveryGrilleState?.state==='waiting'&&this.recoveryGrilleState.attackerId===undefined){
      const grille=this.recoveryGrilleState;
      const aisle=this.findRecoveryAisle(p,this.player);
      if(aisle)Object.assign(grille,aisle);
      for(const escort of this.pending){
       if(!escort.grilleEscort)continue;
       escort.x=grille.x+Math.cos(grille.angle)*24;
       escort.y=grille.y+Math.sin(grille.angle)*24;
      }
      grille.changedAt=this.elapsed;
      grille.attackerId=result.enemy.id;
     }
     if(chilledArrival){
      const target=this.targets().find(enemy=>enemy.id===result.enemy.id);
      if(target)this.applyRigStatus(target,'chill',1);
     }
     if(interceptionEscort){
      this.presentation.push({type:'spitter-escort-arrived',id:result.enemy.id,family:'spitter',x:p.x,y:p.y});
     }
     if(crossingEnd){
      this.spitterCrossing={id:result.enemy.id,end:crossingEnd,until:this.elapsed+1.8};
      this.enemies.stagger(result.enemy.id,250);
     }
     if(approachLeadMs)this.shaftApproach={id:result.enemy.id,readyAt:this.elapsed+approachLeadMs/1000};
     if(options.closeIngress||options.lesson==='stalker'&&this.node.templateId==='residential-gallery'){
      const aim=options.baitAim?{...this.player,...options.baitAim}:this.player;
      this.enemyEvents(this.enemies.beginArrivalSwing(result.enemy.id,aim,options.interceptOpening));
     }
     if(guardian){
      this.enemies.promote(result.enemy.id,guardian);
      this.commitGuardianReserve(result.enemy.id,options.beat,p);
     }
     if(this.rackShutter&&guardian==='warden')this.rackShutter.wardenId=result.enemy.id;
     if(options.broodDestination&&this.enemies.snapshot.enemies.filter(enemy=>enemy.broodDestination).length>=2)
      this.broodMarksShownAt=this.elapsed;
     if(options.broodSupply){
      const pickup=this.pickups.spawn('armor',35,p.x+Math.cos(Math.atan2(this.player.y-p.y,this.player.x-p.x))*28,p.y+Math.sin(Math.atan2(this.player.y-p.y,this.player.x-p.x))*28);
      if(pickup.spawned)this.broodSupply={pod:result.enemy.id,pickup:pickup.pickup.id};
     }
     if(type==='spitter'&&!interceptionEscort&&!options.openingVolley&&this.crawlerPressureRoom&&!this.featuredVolleyUsed&&
      canTraverseExpedition(airspace(this.geometry),p,this.player,SPITTER_PROJECTILE_RADIUS)){
      this.featuredVolleyUsed=true;
      this.enemyEvents(this.enemies.startOpeningVolley(result.enemy.id,this.player,this.player));
     }
     if(this.rackShutter&&shutterSpitter)this.rackShutter.spitterId=result.enemy.id;
     if(this.node.templateId==='residential-gallery'&&options.beat===0&&type==='brute'&&this.residentialLane)
      this.platedLessonTarget=result.enemy.id;
     if(this.node.templateId==='passenger-vault'&&options.lesson==='brute'){
      this.platedLessonTarget=result.enemy.id;
      const angle=Math.atan2(p.y-this.player.y,p.x-this.player.x)+Math.PI/2;
      for(const distance of [148,124,96]){
       const side=[1,-1].find(side=>canTraverseExpedition(this.geometry,this.player,{
        x:this.player.x+side*distance*Math.cos(angle),y:this.player.y+side*distance*Math.sin(angle),
       },this.player.radius));
       if(side===undefined)continue;
       const step={x:this.player.x+side*distance*Math.cos(angle),y:this.player.y+side*distance*Math.sin(angle)};
       this.pickups.spawn('armor',12,step.x,step.y);
       break;
      }
      this.startWeaponLesson('plasma',result.enemy.id);
     }
    }
    return result.spawned;
   }
  }
  return false;
 }

 private get authoredViewTarget(){
  return {x:this.player.x+64*Math.cos(this.player.angle),y:this.player.y+64*Math.sin(this.player.angle)};
 }
 private reserveBendRecoil?:{x:number;y:number;angle:number;at:number;room:number};
 get queuedReserveBend(){return this.reserveBend();}
 private reserveBend(defeated?:{x:number;y:number}){
  const recoil=this.reserveBendRecoil;
  if(recoil?.room===this.roomRevision&&this.elapsed-recoil.at<1.1)
   return {...recoil,recoilAge:this.elapsed-recoil.at};
  const reserve=this.encounter.reserve;
  if(!reserve||!['coolant-plant','infested-workshop'].includes(this.node.templateId))return;
  const leader=defeated??this.enemies.snapshot.enemies.find(enemy=>enemy.priority);
  if(!leader)return;
  const view=this.authoredViewTarget;
  const entry=this.director.coolantReserveEntry(leader,view)??this.geometry.breaches.find(breach=>breach.id===reserve.breachId);
  if(!entry)return;
  for(const fraction of [.15,.3,.5,.7]){
   const bend={x:entry.x+(view.x-entry.x)*fraction,y:entry.y+(view.y-entry.y)*fraction};
   if(Math.abs(bend.x-view.x)<=144&&Math.abs(bend.y-view.y)<=80&&canOccupyExpedition(this.geometry,bend,15))
    return {...bend,angle:Math.atan2(view.y-bend.y,view.x-bend.x),recoilAge:undefined};
  }
 }
 private reserveBearing?:{from:{x:number;y:number};to:{x:number;y:number};until:number;room:number};
 get sealedEntryBearing(){
  const bearing=this.reserveBearing;
  return bearing&&bearing.room===this.roomRevision&&this.elapsed<bearing.until?bearing:undefined;
 }
 private get transmissionAugment(){
  if(this.node.templateId!=='transmission-chamber')return;
  return this.equippedAugmentPairs().flatMap(({equipped})=>equipped).find(id=>this.expedition.build.mutations.includes(id));
 }

 private encounterEvents(events:readonly EncounterEvent[]){for(const e of events){if(e.type==='reserve-cut'){
 const breach=this.geometry.breaches.find(point=>point.id===e.breachId);
 const closed=this.geometry.breaches.find(point=>point.id===e.closedEntry);
 if(closed&&this.lastPriorityPoint)this.reserveBearing={from:this.lastPriorityPoint,to:closed,until:this.elapsed+2,room:this.roomRevision};
 if(breach)this.presentation.push({type:'reserve-cut',x:breach.x,y:breach.y,durationMs:3000,reserveCut:e});
 }else if(e.type==='spawn-request'){
 if(e.beat===0&&this.earlyPressureAt===undefined&&this.difficulty==='standard'&&
  this.node.depth>=2&&this.node.depth<=7)this.earlyPressureAt=this.elapsed+1.6;
 const chosen=this.geometry.breaches.find(b=>b.id===e.breachId)??this.geometry.breaches[0];

 let {x,y}=hatchLanding(chosen);
 let openingVolley:EnemySpawnOptions['openingVolley'];
 if(this.node.templateId==='relay-racks'&&e.guardian==='warden'){
  this.rackShutter={broken:false};
  ({x,y}={x:620,y:250});
 }
 if(e.shutterSpitter)({x,y}=RELAY_RACKS_SHUTTER_SPITTER);
 if(e.cargoLoader)({x,y}={x:465,y:565});
 // The cover lesson relocates its shooter and supplies a pickup. Later
 // counterattacks need to keep their authored entry opposite the screen.
 const counterattack=this.director.isCounterattack(e.beat);
 if(!counterattack&&!e.interceptionEscort&&!e.shutterSpitter&&e.enemyId==='spitter'&&(!this.coverLesson||this.coverLesson.learned)){
  const covers=(ROOM_TEMPLATES[this.node.templateId]?.incidentObstacles??[]).filter(rect=>!this.stagedCover.has(rect));
  const lesson=stageCoverLesson(this.geometry,covers,this.player);
  if(lesson){
   this.coverLesson=lesson;
   this.stagedCover.add(lesson.cover);
   ({x,y}=lesson.shooter);
   if(this.node.templateId==='passenger-vault'||
      this.node.templateId==='transmission-chamber'&&e.spawnId.endsWith('spawn-0'))openingVolley=lesson.pickup;
   const pickup=lesson.pickup;
   if(this.node.depth<=2)this.pickups.spawn('armor',15,pickup.x,pickup.y);
   else this.pickups.spawn('credits',60,pickup.x,pickup.y);
  }
 }
 const galleryOpening=this.node.templateId==='diagnostic-gallery'&&e.beat===0;
 const firstHeavy=(galleryOpening||this.node.templateId==='communal-atrium')&&
  e.spawnId===this.director.plan.schedule.find(request=>request.enemyId==='brute'&&!request.guardian)?.spawnId;
 const shaftLanding=this.node.templateId==='service-shaft-landing';
 if(galleryOpening){
  const [anchor,flanker]=this.director.plan.schedule;
  if(e.spawnId===anchor?.spawnId)({x,y}={x:460,y:300});
  if(e.spawnId===flanker?.spawnId)({x,y}={x:550,y:527});
 }
 if(shaftLanding){
  const [first,second]=this.director.plan.schedule.filter(request=>request.enemyId==='stalker');
  const firstLunge=e.spawnId===first?.spawnId;
  const secondLunge=e.spawnId===second?.spawnId;
  const farApproach=SHAFT_APPROACH;
  if(firstLunge&&second&&!second.approachLeadMs)this.presentation.push({type:'enemy-warning',...farApproach,
   radius:38,durationMs:1050,encounterCue:'flank',cueX:farApproach.x,cueY:farApproach.y});
  const radius=enemyBodyRadius(e.enemyId,e.elite);
  if(secondLunge){
   ({x,y}=farApproach);
  }else if(firstLunge){
   // A delayed interception can follow crossfire on the opposite landing.
   // Keep its scheduled hatch when the player has already left the entry lane.
   const {escape,approaches,contact}=shaftLunge(this.player,radius);
   if(canTraverseExpedition(this.geometry,this.player,escape,this.player.radius)){
    const near=approaches.find(p=>canTraverseExpedition(this.geometry,p,contact,radius));
    if(near)({x,y}=near);
   }
  }else if(e.beat!==undefined){
   if(this.shaftIngress?.beat!==e.beat)this.shaftIngress=shaftGallery(e.beat,this.player,e.grammar==='pincer');
   const ingress=this.shaftIngress;
   const offsets=[0,-38,38];
   const point=offsets.map(offset=>({x:ingress.x,y:ingress.deckY+offset})).find(point=>
    canOccupyExpedition(this.geometry,point,radius)&&
    Math.hypot(point.x-this.player.x,point.y-this.player.y)>radius+this.player.radius+80);
   if(point)({x,y}=point);
  }
 }
 if(firstHeavy||e.rehearsalFlank||e.openingExchange&&!e.lesson&&e.enemyId!=='spitter'){
  const bearing=Math.atan2(y-this.player.y,x-this.player.x);
  const radius=enemyBodyRadius(e.enemyId,e.elite);
  const distance=firstHeavy?84:e.openingExchange?(e.enemyId==='brute'?178:150):144;
  for(const offset of (firstHeavy?Array.from({length:16},(_,i)=>i*Math.PI/8):[0,.5,-.5,1,-1,1.5,-1.5,Math.PI])){
   const heading=bearing+offset,point={x:this.player.x+Math.cos(heading)*distance,y:this.player.y+Math.sin(heading)*distance};
   if(!canOccupyExpedition(this.geometry,point,radius)||!hasClearExpeditionShot(this.geometry,this.player,point)||
    firstHeavy&&!canTraverseExpedition(this.geometry,point,this.player,this.player.radius))continue;
   ({x,y}=point);
   break;
  }
 }
 if(e.augmentPosition&&this.transmissionAugment){
  const augment=this.transmissionAugment;
  const spacing=augment==='ember-relay'?74:augment==='pilgrim-pylon'?140:82;
  const sideways=augment==='siege-plow'?0:36;
  const radius=enemyBodyRadius(e.enemyId,e.elite);
  const anchor={x:this.player.x,y:this.player.y};
  const receiver=ROOM_TEMPLATES[this.node.templateId]?.incidentObstacles?.[0];
  const bearing=receiver?Math.atan2(receiver.y+receiver.height/2-anchor.y,receiver.x+receiver.width/2-anchor.x):this.player.angle;
  for(const offset of [0,.5,-.5,1,-1,1.5,-1.5,2,-2,Math.PI]){
   const angle=bearing+offset,fx=Math.cos(angle),fy=Math.sin(angle);
   const near={x:anchor.x+fx*125,y:anchor.y+fy*125};
   const far={x:near.x+fx*spacing-fy*sideways,y:near.y+fy*spacing+fx*sideways};
   if(!canOccupyExpedition(this.geometry,near,46)||!canOccupyExpedition(this.geometry,far,46)||
    !hasClearExpeditionShot(this.geometry,anchor,far)||!hasClearExpeditionShot(this.geometry,near,far))continue;
   const point=e.augmentPosition==='approach'?near:far;
   if(canOccupyExpedition(this.geometry,point,radius)){({x,y}=point);break;}
  }
 }
 let consoleApproachMs=0;
 if(e.consoleLead){
  this.consoleRelease=this.elapsed+4.8;
  const console=ROOM_TEMPLATES[this.node.templateId]?.incidentObstacles?.[0];
  if(console){
   const radius=enemyBodyRadius(e.enemyId,e.elite);
   const nearSide=this.player.y<console.y+console.height/2?-1:1;
   const nearY=nearSide<0?console.y:console.y+console.height;
   const farY=nearSide<0?console.y+console.height:console.y;
   const midX=console.x+console.width/2;
   const ends=this.player.x<midX?[console.x,console.x+console.width]:[console.x+console.width,console.x];
   for(const end of ends){
    const side=end<midX?-1:1;
    const edgeY=e.grilleLead?nearY:farY;
    const out=e.grilleLead?nearSide:-nearSide;
    const target={x:end-side*24,y:edgeY+out*(radius+8)};
    const bait={x:end+side*54,y:edgeY+out*10};
    const swing=Math.atan2(bait.y-target.y,bait.x-target.x);
    const landing=e.grilleLead?[-48,-84,-12].map(offset=>({x:end+side*offset,y:edgeY+out*(radius+64)}))
     .filter(point=>canTraverseExpedition(this.geometry,this.player,point,this.player.radius)&&
      hasClearExpeditionShot(this.geometry,point,target)&&
      !meleeStrikeContains(MELEE_ATTACKS.brute.shape,target.x,target.y,swing,point.x,point.y,this.player.radius+62))
     .sort((a,b)=>Math.hypot(a.x-this.player.x,a.y-this.player.y)-Math.hypot(b.x-this.player.x,b.y-this.player.y))[0]:
     {x:end+side*62,y:edgeY+out*78};
    if(!landing)continue;
    const retreat={x:midX,y:nearY+nearSide*95};
    if(!canOccupyExpedition(this.geometry,target,radius)||
     !e.grilleLead&&!canTraverseExpedition(this.geometry,bait,landing,this.player.radius)||
     !hasClearExpeditionShot(this.geometry,bait,target)||
     !hasClearExpeditionShot(this.geometry,landing,target)||
     (e.grilleLead?!hasClearExpeditionShot(this.geometry,this.player,target):
      hasClearExpeditionShot(this.geometry,retreat,target)))continue;
    this.consoleExchange={bait,landing,target};
    const approach=Math.hypot(bait.x-this.player.x,bait.y-this.player.y);
    consoleApproachMs=Math.min(e.grilleLead?700:3000,Math.round(approach/220*1000+350));
    this.consoleRelease+=consoleApproachMs/1000;
    ({x,y}=target);
    break;
   }
  }
  if(!this.consoleExchange){
   for(let i=0;i<16;i++){
    const angle=i*Math.PI/8,target={x:this.player.x+82*Math.cos(angle),y:this.player.y+82*Math.sin(angle)};
    if(!canOccupyExpedition(this.geometry,target,enemyBodyRadius(e.enemyId,e.elite))||!hasClearExpeditionShot(this.geometry,target,this.player))continue;
    ({x,y}=target);break;
   }
  }
 }
 if(e.lateExchange){
  const covers=ROOM_TEMPLATES[this.node.templateId]?.incidentObstacles??[];
  const shoulder=stageCoverLesson(this.geometry,covers,this.player);
  if(shoulder&&canOccupyExpedition(this.geometry,shoulder.shooter,enemyBodyRadius(e.enemyId,e.elite)))
   ({x,y}=shoulder.shooter);
 }
 if(this.node.templateId==='residential-gallery'&&e.enemyId==='brute'&&e.beat===0){
  if(!this.residentialLane){
   const player=this.player;
   for(let i=0;i<16;i++){
    const angle=player.angle+i*Math.PI/8,dx=Math.cos(angle),dy=Math.sin(angle);
    const plate={x:player.x+dx*150,y:player.y+dy*150};
    const reward={x:plate.x+dx*58,y:plate.y+dy*58};
    if(!canOccupyExpedition(this.geometry,plate,enemyBodyRadius(e.enemyId,e.elite))||
     !canTraverseExpedition(this.geometry,player,reward,player.radius)||
     !hasClearExpeditionShot(this.geometry,player,plate))continue;
    this.residentialLane={plate,side:{x:-dy,y:dx}};
    const cover=this.difficulty==='standard'&&stageCoverLesson(this.geometry,
     ROOM_TEMPLATES[this.node.templateId]?.incidentObstacles??[],player);
    const pickup=cover?cover.pickup:reward;
    this.pickups.spawn('armor',20,pickup.x,pickup.y);
    break;
   }
  }
  if(this.residentialLane)({x,y}=this.residentialLane.plate);
 }
 if(e.lesson){
  const distance=e.lesson==='brute'&&this.node.templateId==='passenger-vault'?70:e.lesson==='brute'?215:e.lesson==='crawler'?90:100;
  const offsets=e.lesson==='brute'?[0,.2,-.2,.35,-.35,.5,-.5,1,-1]:e.lesson==='stalker'?[1,-1,1.5,-1.5,.5,-.5,0]:[0,.5,-.5,1,-1];
  const legal=offsets.map(offset=>{
   const angle=this.player.angle+offset;
   return {x:this.player.x+Math.cos(angle)*distance,y:this.player.y+Math.sin(angle)*distance};
  }).filter(point=>canOccupyExpedition(this.geometry,point,enemyBodyRadius(e.enemyId,e.elite))&&hasClearExpeditionShot(this.geometry,this.player,point));
  const cover=ROOM_TEMPLATES[this.node.templateId]?.incidentObstacles??[];
  const nearCover=e.lesson==='brute'&&this.node.templateId!=='passenger-vault'?legal.find(point=>cover.some(rect=>
   Math.hypot(Math.max(rect.x-point.x,0,point.x-rect.x-rect.width),Math.max(rect.y-point.y,0,point.y-rect.y-rect.height))<55)):undefined;
  const sidestep=e.lesson==='stalker'?legal.find(point=>{
   const angle=Math.atan2(point.y-this.player.y,point.x-this.player.x)+Math.PI/2;
   return [-1,1].some(side=>canTraverseExpedition(this.geometry,this.player,{
    x:this.player.x+side*65*Math.cos(angle),y:this.player.y+side*65*Math.sin(angle),
   },this.player.radius));
  }):undefined;
  const point=nearCover??sidestep??legal[0];
  if(point){
   ({x,y}=point);
   if(e.lesson==='stalker'&&this.node.templateId==='residential-gallery'){
    const angle=Math.atan2(point.y-this.player.y,point.x-this.player.x);
    for(const side of [1,-1]){
     const plate={x:point.x+Math.cos(angle)*70-Math.sin(angle)*side*88,
      y:point.y+Math.sin(angle)*70+Math.cos(angle)*side*88};
     const lane=Math.atan2(plate.y-this.player.y,plate.x-this.player.x);
     const reward={x:plate.x+Math.cos(lane)*58,y:plate.y+Math.sin(lane)*58};
     if(!canOccupyExpedition(this.geometry,plate,enemyBodyRadius('brute',true))||
      !canTraverseExpedition(this.geometry,this.player,reward,this.player.radius)||
      !hasClearExpeditionShot(this.geometry,this.player,plate))continue;
     this.residentialLane={plate,side:{x:-Math.sin(angle)*side,y:Math.cos(angle)*side}};
     const coveredReward=this.difficulty==='standard'&&stageCoverLesson(this.geometry,cover,this.player);
     const pickup=coveredReward?coveredReward.pickup:reward;
     this.pickups.spawn('armor',20,pickup.x,pickup.y);
     break;
    }
   }
  }
 }
 let crossingEnd:{x:number;y:number}|undefined;
 if(e.interceptionEscort){
  this.escortInterceptUntil=this.elapsed+3.4;
  const radius=enemyBodyRadius(e.enemyId,e.elite);
  for(const offset of [0,.5,-.5,1,-1,1.5,-1.5,Math.PI]){
   const angle=this.player.angle+offset,fx=Math.cos(angle),fy=Math.sin(angle);
   const start={x:this.player.x+fx*172+fy*65,y:this.player.y+fy*172-fx*65};
   const end={x:start.x-fy*138,y:start.y+fx*138};
   if(!canTraverseExpedition(this.geometry,start,end,radius)||
    !hasClearExpeditionShot(this.geometry,this.player,start)||!hasClearExpeditionShot(this.geometry,this.player,end))continue;
   ({x,y}=start);crossingEnd=end;break;
  }
 }
 const guardian=e.guardian??(this.expedition.run.version!==3&&progressionFor(this.node).guardian&&e.spawnId.endsWith('spawn-0')?(progressionFor(this.node).guardianKind??undefined):undefined);
  if(guardian==='warden'&&this.expedition.run.version===3&&!this.relayShutter){
   const stage=wardenOpeningSpawn(this.geometry,this.player,Math.atan2(y-this.player.y,x-this.player.x),this.enemies.snapshot.enemies);
   if(stage){x=stage.x;y=stage.y;}
  }
 if(e.grilleLead){
  const reference=this.consoleExchange?.landing??this.player;
  const lead={x,y};
  const aisle=this.findRecoveryAisle(lead,reference);
  const grille=aisle??this.findLegacyGrille(lead,reference);
  if(grille)this.recoveryGrilleState={...grille,escorts:e.grilleLead,state:'waiting',
   changedAt:this.elapsed,expiresAt:this.elapsed+7};
 }
 const grilleClosed=this.recoveryGrilleState?.state==='closed';
 if(e.grilleEscort&&grilleClosed)continue;
 if(e.thresholdEscort&&this.recoveryGrilleState){
  const grille=this.recoveryGrilleState;
  const point={x:grille.x-Math.cos(grille.angle)*26,y:grille.y-Math.sin(grille.angle)*26};
  if(canOccupyExpedition(this.geometry,point,enemyBodyRadius(e.enemyId,e.elite)))({x,y}=point);
 }
 if(e.grilleEscort&&this.recoveryGrilleState){
  const grille=this.recoveryGrilleState;
  ({x,y}={x:grille.x+Math.cos(grille.angle)*24,y:grille.y+Math.sin(grille.angle)*24});
 }
 // Melee uses the attack profile rather than the contact stat. Keep the
 // small crawlers' bite light even when the pack closes at once.
 const lessonDamageScale=counterattack&&e.fodder?FODDER_DAMAGE_SCALE:
  e.lesson==='brute'&&this.node.templateId==='passenger-vault'?.3:
  this.node.depth>=1&&this.node.depth<=3&&(e.lesson||firstHeavy)?.65:undefined;
 // Opt in here, after the authored roll. Fixtures, Infinite and legacy spawns
 // do not infer powers from rank. Scripted entrances keep their native attack.
 const empowered=e.elite&&!this.survival&&this.expedition.run.version===3&&this.node.depth>=3&&
  e.role!==undefined&&!guardian&&!e.lesson&&!e.fodder&&!e.openingExchange&&!e.lateExchange&&
  !e.grilleLead&&!e.grilleEscort&&!e.consoleLead&&!e.consoleHold&&!e.thresholdEscort&&
  !e.shutterSpitter&&!e.interceptionEscort&&!e.approachLeadMs&&!e.augmentPosition&&
  !e.rehearsalFlank&&!e.guardianReserveAtMs&&!openingVolley&&!crossingEnd&&!this.director.guardianBeat;
 this.pending.push({type:guardian?(guardian==='matron'?'carrier':'brute'):e.enemyId,x,y,elite:e.elite,delay:(e.fodder?300:650)+consoleApproachMs+(e.hatchDelayMs??0),consoleHold:e.thresholdEscort?undefined:e.grilleEscort&&!this.recoveryGrilleState?e.consoleHold:e.grilleEscort?undefined:e.consoleHold,grilleEscort:e.grilleEscort,delayedHatch:e.hatchDelayMs?chosen.id:undefined,clutchHoldUntil:e.afterMarkedClutch?this.elapsed+4:undefined,guardian,crossingEnd,interceptionEscort:e.interceptionEscort,shutterSpitter:e.shutterSpitter,approachLeadMs:e.approachLeadMs,chilledArrival:e.augmentPosition==='approach'&&this.transmissionAugment==='shard-harvest'?true:undefined,options:{empowered,closeIngress:e.interceptionEscort||firstHeavy||!!e.grilleLead||e.consoleLead||e.lesson==='brute'&&this.node.templateId==='passenger-vault',lessonDamageScale,baitAim:e.consoleLead?this.consoleExchange?.bait:undefined,recoveryFloorMs:e.grilleLead?(this.usesManualGrilleLane?3200:1900):undefined,openingVolley,healthScale:e.healthScale,role:e.role,priority:e.priority,controlResistant:e.controlResistant,beat:e.beat,lesson:e.lesson,fodder:e.fodder?true:undefined}});this.presentation.push({type:'enemy-warning',x,y,radius:38,durationMs:(e.fodder?300:650)+consoleApproachMs+(e.hatchDelayMs??0),encounterCue:e.hatchDelayMs||e.relievedFlank||e.fixedIngress||e.cargoLoader?'flank':e.grammar==='interception'&&e.role==='flanker'?'flank':e.grammar==='crossfire'&&e.role==='ranged'?'crossfire':undefined,cueX:e.interceptionEscort||firstHeavy||e.cargoLoader||e.rehearsalFlank||e.openingExchange||galleryOpening||shaftLanding?x:chosen.x,cueY:e.interceptionEscort||firstHeavy||e.cargoLoader||e.rehearsalFlank||e.openingExchange||galleryOpening||shaftLanding?y:chosen.y});}else if(e.type==='boss-start')this.boss.start(this.geometry.bossSpawn.x,this.geometry.bossSpawn.y);else if(e.type==='room-clear'){if(this.node.kind==='boss'||this.enemies.activeCount>0||this.pending.length)this.clearRequested=true;
 else this.clearRoom();}}}
 private dodgeDrill: {id:number; entered:boolean; evaded:boolean; confirmation:number; earned?:true; caught?:number} | null = null;
 get awakeningDrill(){return this.dodgeDrill ? Object.freeze({...this.dodgeDrill}) : null;}
 skipAwakeningDrill(){if(this.status!=='playing')return;if(this.rigDrill)this.finishRigDrill();else this.finishAwakeningDrill(false);}

 private nextRigDrill:{augment:AugmentId;depth:number}|null=null;
 private rigDrill:{augment:AugmentId;ids:number[];until:number;won:boolean;allowance?:ReturnType<AbilitySystem['overdriveAllowance']>}|null=null;
 get augmentDrillActive(){return this.rigDrill!==null;}
 get augmentDrillTarget(){
  const drill=this.rigDrill;
  if(drill&&!drill.won)for(const id of drill.ids){
   const enemy=this.enemies.getSnapshot(id);
   if(enemy)return enemy;
  }
 }

 private stageRigDrill(){
  const next=this.nextRigDrill;
  this.nextRigDrill=null;
  if(!next||next.depth!==this.node.depth)return;
  const ids:number[]=[];
  for(const bearing of [0,.55,-.55,1.1,-1.1,Math.PI]){
   const points=[{distance:150,angle:bearing},{distance:214,angle:bearing+.25}].map(({distance,angle})=>({
    x:this.player.x+Math.cos(angle)*distance,y:this.player.y+Math.sin(angle)*distance,
   }));
   if(!points.every(point=>canOccupyExpedition(this.geometry,point,28)&&hasClearExpeditionShot(this.geometry,this.player,point)))continue;
   for(const point of points){
    const result=this.enemies.spawn(next.augment==='shard-harvest'?'crawler':'brute',point.x,point.y,false);
    if(result.spawned){ids.push(result.enemy.id);this.enemies.stagger(result.enemy.id,650);}
   }
   break;
  }
  if(ids.length!==2){for(const id of ids)this.enemies.remove(id,'drill-reset');return;}
  this.rigDrill={augment:next.augment,ids,until:this.elapsed+12,won:false};
  if(next.augment==='shard-harvest'){
   const target=this.targets().find(enemy=>enemy.id===ids[0]);
   if(target)this.mutations.applyAbilityStatus(target,'chill',2);
  }
  // A drill that can only be done with the Overdrive lends a full meter; finishRigDrill takes it back.
  if(this.drillPlan(next.augment).overdrive){
   this.rigDrill.allowance=this.abilities.overdriveAllowance();
   this.abilities.addCharge(12000);
  }
 }
 /** The drill for this build's kit and weapon Core. */
 private drillPlan(augment:AugmentId){
  const build=this.expedition.build,weapon=ownedWeaponCore(build);
  return rigDrillPlan(augment,[...Object.values(kitOf(build)).map(abilityKey),...(weapon?[weapon]:[])]);
 }

 private observeRigDrill(event:AbilityEvent){
  const drill=this.rigDrill;
  if(!drill||drill.won||!demonstratedAugment(drill.augment,event,drill.ids))return;
  drill.won=true;
  drill.until=Math.min(drill.until,this.elapsed+1.1);
  this.awardCredits(15);
 }

 private finishRigDrill(){
  const drill=this.rigDrill;
  for(const id of drill?.ids??[])this.enemies.releaseStagger(id);
  if(drill){
   // Only the ability the drill practised is reset: a Whiteout the player cast for themselves during a weapon drill stays.
   const build=this.expedition.build,practised=this.drillPlan(drill.augment).key;
   for(const [slot,id] of Object.entries(kitOf(build))){
    if(id&&(practised?abilityKey(id)===practised:BOON_META[drill.augment]?.needs?.includes(abilityKey(id))))this.abilities.finishPractice(id,slot==='overdrive'?drill.allowance:undefined);
   }
  }
  this.rigDrill=null;
 }

 private finishAwakeningDrill(earned:boolean){
  const drill=this.dodgeDrill;
  if(!drill||drill.confirmation>0)return;
  drill.confirmation=Math.max(1200,AWAKENING_DRILL.confirmationMs);
  const enemy=this.enemies.getSnapshot(drill.id);
  if(earned){
   drill.earned=true;
   this.awardCredits(AWAKENING_DRILL.credits);
   if(enemy)this.presentation.push({type:'pickup',x:enemy.x,y:enemy.y});
  }
  if(enemy){
   const target=this.targets().find(t=>t.id===drill.id);
   const result=this.enemies.applyDamage(drill.id,enemy.health+enemy.armor);
   this.enemyEvents(result.events);
   if(result.died&&target&&this.mutations.isLaunched(drill.id))this.mutations.kill(target,'secondary');
  }
 }
 private updateAwakeningDrill(ms:number){
  const drill=this.dodgeDrill;
  if(!drill)return;
  if(drill.confirmation>0){
   drill.confirmation-=ms;
   if(drill.confirmation<=0)this.clearRoom();
   return;
  }
  const enemy=this.enemies.getSnapshot(drill.id);
  if(!enemy){this.clearRoom();return;}
  const inside=meleeStrikeContains(enemy.meleeShape,enemy.meleeOriginX,enemy.meleeOriginY,enemy.meleeAngle,this.player.x,this.player.y,this.player.radius);
  if(enemy.meleePhase==='windup'){drill.entered ||= inside;drill.evaded=false;}
  else if(enemy.meleePhase==='recovery'){drill.entered=false;}
  else if(enemy.meleePhase==='approach'){drill.entered=false;drill.evaded=false;}
 }
 private payHazardCache():number|undefined{
  const {swiftHeal,misfireCredits}=DRAFT_TUNING.hazard;
  if(this.activeHazardReward==='swift')return this.combat.restoreSuit(swiftHeal);
  if(this.activeHazardReward==='misfire'){this.awardCredits(misfireCredits);return misfireCredits;}
 }
 private payClearPerks(){
  const {outfit,completedNodeIds}=this.expedition.run;
  if(!outfit)return;
  const {weld,press}=outfit.ranks;
  if(weld)this.runStats.recordWeld(this.combat.restoreArmor(PERKS.weld.values[weld]));
  if(press&&(completedNodeIds.length+1)%PERKS.press.values[press]===0)this.runStats.recordPress(this.combat.addGrenades(1));
 }
 private clearRoom(){
  if(this.inScene||this.combat.snapshot.dead||this.expedition.run.phase!=='combat')return;
  this.payDebt();
  this.finishRigDrill();
  this.dodgeDrill=null;
  if(this.meridian&&this.node.templateId==='overload-floor'&&this.meridian.enter('overload-floor','finale')){
   this.standDown();
   return;
  }
  this.finishRoom();
 }
 private standDown(){
  this.bullets=[];this.pools=[];this.pending=[];
  this.support.reset();this.enemies.reset();this.abilities.resetRoom();
  this.combat.setOverclock(false);
  this.player.moving=false;
  this.player.firing=false;
 }
 private finishRoom(){
  this.recordRoomLoss();
  this.collectLoot(true);
  const {run}=this.expedition,depth=this.node.depth;
  const ordered=orderRoom(run.roomOrder,depth);
  if(ordered.opening!==undefined&&!ordered.second)this.combat.restoreHealth(orderRecovery(this.difficulty).hp);
  if(this.condition?.id==='brood')this.awardCredits(Math.round(Math.max(0,this.combat.snapshot.credits-this.roomStartCredits)*.3));
  if(depth===GUARDIAN_SUPPLY_DEPTH&&(run.guardianRoute||run.junctions?.[3]==='salvage'))this.awardCredits(GUARDIAN_PAYOUTS.credits);
  if(depth===GUARDIAN_ROUTE_DEPTH&&run.guardianRoute){this.combat.restoreHealth(GUARDIAN_PAYOUTS.health);this.combat.restoreArmor(GUARDIAN_PAYOUTS.armor);}
  if(this.difficulty==='story'&&depth===2)this.combat.restoreHealth(35);
  if(run.detour?.depth===depth&&run.detour.choice==='salvage'){
   if(depth===15)this.awardCredits(160);
   if(depth===18)this.abilities.addCharge(24000);
  }
  this.settleContract();
  const payout=this.payHazardCache();
  this.payClearPerks();
  this.expedition=completeExpeditionRoom(this.expedition,this.combat.getRunResources(),payout);
  this.standDown();
  if(this.expedition.run.phase==='complete'){
   if(!this.meridian?.destroyed)this.status='complete';
   this.rememberExpedition();
   if(this.storyRoom){
    this.combat.applyDamage(1000000);
    this.expedition=Object.freeze({...this.expedition,resources:this.combat.getRunResources()});
    if(!this.meridian)this.presentation.push({type:'explosion',x:this.player.x,y:this.player.y,radius:900});
   }
   this.discardCheckpoint();
   return;
  }
  const staging=this.meridian&&this.storyRoom&&this.meridian.enter(this.storyRoom.templateId,'after');
  this.status=staging?'playing':'reward';
  this.save();
 }
 private relayHeavyRecovered=false;
 private relayHeavyRecovering=false;
 private escortInterceptUntil=0;
 private spitterCrossing?:{id:number;end:{x:number;y:number};until:number};
 private guardianGroundUntil=0;
 private guardianIngressClosure?:{at:number;effect:GameEffect};
 private guardianReserve?:{guardian:number;heldAt?:number;breach:{x:number;y:number;angle:number};ids:number[];committedAt:number};
 private spawnPending(ms:number){
  if(!this.pending.length)return;
  const open=this.openBreaches;
  for(let i=this.pending.length-1;i>=0;i--){
   const p=this.pending[i];
   p.delay-=ms;
   if(p.delay>0||p.grilleEscort&&this.recoveryGrilleState?.state==='waiting'||
    p.consoleHold&&this.elapsed<this.consoleRelease||
    (p.clutchHoldUntil??0)>this.elapsed&&this.elapsed<(this.broodMarksShownAt??Infinity)+.4)continue;
   if(this.enemies.activeCount+this.enemies.reservedCount>=MAX_ACTIVE_ENEMIES)continue;
   const attempt=p.attempts??0;
   if(attempt>0&&!p.options?.podOrigin){
    const breach=open[attempt-1];
    if(breach){
     Object.assign(p,hatchLanding(breach));
    }else{
     const radius=guardianRadius(p.guardian,enemyBodyRadius(p.type,p.elite));
     const point=this.ingressFor(radius).interiorPoint(this.player,radius+this.player.radius+81);
     if(point){p.x=point.x;p.y=point.y;}
    }
   }
   if(this.spawn(p.type,p.x,p.y,p.elite,p.guardian,p.options,p.shutterSpitter,p.approachLeadMs,
    p.chilledArrival,p.crossingEnd,p.interceptionEscort)){
    this.pending.splice(i,1);
    continue;
   }
   // Rooted pods retry only their annulus. Ordinary requests try each open
   // hatch and a connected interior cell before retiring an impossible arrival.
   if(attempt>=(p.options?.podOrigin?40:open.length+1)){this.pending.splice(i,1);continue;}
   p.attempts=attempt+1;
   p.delay=100;
  }
 }

 private commitGuardianReserve(id:number,beat:number|undefined,guardian:{x:number;y:number}){
  const queued=this.director.featuredGuardianReserve(beat);
  if(beat===undefined||!queued.length)return;
  const point=(breach:{x:number;y:number;angle:number},depth:number,offset:number)=>{
   const c=Math.cos(breach.angle),s=Math.sin(breach.angle);
   return {x:breach.x+c*depth-s*offset,y:breach.y+s*depth+c*offset};
  };
  const radius=enemyBodyRadius(queued[0].enemyId,false);
  const bearing=Math.atan2(guardian.y-this.player.y,guardian.x-this.player.x);
  // Use an inset maintenance hatch on the shoulder of the live fight.
  const candidates=[-.9,.9,-1.45,1.45,-.45,.45,Math.PI].flatMap(offset=>
   [156,116,192].map(distance=>{
    const angle=bearing+offset;
    return {x:this.player.x+Math.cos(angle)*distance,y:this.player.y+Math.sin(angle)*distance,angle};
   }));
  const breach=candidates.find(entry=>
   canOccupyExpedition(this.geometry,entry,37)&&
   canTraverseExpedition(this.geometry,entry,point(entry,radius+20,0),radius)&&
   hasClearExpeditionShot(this.geometry,this.player,entry)&&Math.hypot(entry.x-guardian.x,entry.y-guardian.y)>70);
  if(!breach)return;
  const ids:number[]=[];
  for(const [index,request] of queued.slice(0,3).entries()){
   const start=point(breach,radius+20+Math.floor(index/2)*20,(index===0?0:index===1?1:-1)*(2*radius+8));
   if(!canOccupyExpedition(this.geometry,start,radius))continue;
   const result=this.enemies.spawn(request.enemyId,start.x,start.y,false);
   if(!result.spawned)continue;
   ids.push(result.enemy.id);
   this.enemies.beginWithdrawal(result.enemy.id);
   this.departures.set(result.enemy.id,{elapsedMs:0,flinchMs:150,breach,escort:true,guardian:true});
  }
  if(!ids.length)return;
  this.guardianReserve={guardian:id,breach,ids,committedAt:this.elapsed};
  this.director.guardianReserveBeat=beat;
  this.presentation.push({type:'guardian-reserve-committing',x:breach.x,y:breach.y,durationMs:1600});
 }
 private holdGuardianReserve(id:number){
  const reserve=this.guardianReserve;
  if(!reserve||reserve.guardian!==id||reserve.heldAt!==undefined)return;
  reserve.heldAt=this.elapsed;
  this.presentation.push({type:'guardian-reserve-held',x:reserve.breach.x,y:reserve.breach.y,durationMs:1600});
 }
 private releaseGuardianReserveIntoCombat(reserve=this.guardianReserve){
  if(!reserve)return;
  if(this.guardianReserve===reserve)this.guardianReserve=undefined;
  for(const id of reserve.ids){
   this.enemies.cancelWithdrawal(id);
   this.departures.delete(id);
   this.enemies.beginRush(id);
  }
  this.director.consumeGuardianReserve(this.director.guardianReserveBeat,reserve.ids.length);
 }
 private guardianGround(id:number,beat:number|undefined){
  const reserve=this.guardianReserve;
  const earned=reserve?.guardian===id&&reserve.heldAt!==undefined;
  const queued=this.director.reportFeaturedGuardianDefeated(beat,earned);
  if(!earned||!queued?.length){
   if(reserve?.guardian===id)this.releaseGuardianReserveIntoCombat(reserve);
   return;
  }
  this.guardianReserve=undefined;
  const {breach}=reserve;
  // The held escort stays and fights; only the queued reserve behind the hatch is cut.
  for(const escortId of reserve.ids){
   this.enemies.cancelWithdrawal(escortId);
   this.departures.delete(escortId);
   this.enemies.beginRush(escortId,true);
  }
  this.guardianGroundUntil=this.elapsed+3.5;
  this.guardianIngressClosure={at:this.elapsed+1.9,effect:{type:'reserve-cut',x:breach.x,y:breach.y,angle:breach.angle,durationMs:3000,
   reserveCut:{count:queued.length,family:queued[0].enemyId}}};
 }

 private readonly broodStarted=new Set<number>();
 private enemyEvents(events:readonly EnemyEvent[]){this.exchangeHistory.record(events,this.elapsed,2*SPITTER_PROJECTILE_RADIUS);for(const e of events){if(e.type==='melee-warning'||e.type==='attack-warning')this.support.beginAttack(e.enemyId);if(this.roomCondition?.condition.id==='dark'&&(e.type==='attack-warning'||e.type==='melee-warning'||e.type==='contact-attack'||e.type==='hazard-attack'))this.roomCondition.openedAttacks.add(e.enemyId);if(e.type==='elite-power'){
  const p=e.power,phase=e.broken?'break':p.phase==='warning'?'warning':'active';
  if(phase==='warning'){
   this.support.beginAttack(e.enemyId);
   if(this.roomCondition?.condition.id==='dark')this.roomCondition.openedAttacks.add(e.enemyId);
  }
  this.presentation.push({type:phase==='warning'?'enemy-warning':'enemy-attack',id:e.enemyId,
   family:e.enemyType,elite:e.elite,elitePower:p.id,elitePhase:phase,x:p.x,y:p.y,
   targetX:p.endX,targetY:p.endY,targetId:p.targetId,durationMs:e.broken?200:p.durationMs});
  if(e.damage&&(p.id==='lance'||p.id==='ring')){
   const taken=this.hurt(e.damage,{x:p.x,y:p.y},{
    source:p.id==='lance'?'enemy-projectile':'enemy-contact',enemyFamily:e.enemyType,power:p.id},undefined,e.enemyId);
   if(taken&&e.enemyType==='bell'&&this.status==='playing'){
    const dx=this.player.x-p.x,dy=this.player.y-p.y,k=40/(Math.hypot(dx,dy)||1);
    const point=this.moveCorpse(this.player,dx*k,dy*k,true);
    this.support.clearWalk();
    this.player.x=point.x;this.player.y=point.y;
   }
  }
 }else if(e.type==='brood-heal'){
  this.targetCache=null;
  this.presentation.push({type:'brood-heal',id:e.enemyId,targetId:e.targetId,family:e.enemyType,x:e.x,y:e.y});
 }else if(e.type==='arrival-wound'){
 this.presentation.push({type:e.type,targetId:e.enemyId,family:e.enemyType,x:e.x,y:e.y,damage:e.damage});
 }else if(e.type==='arrival-recovery'){
 this.presentation.push({type:e.type,arrivalSwing:'recovery',id:e.enemyId,family:e.enemyType,x:e.x,y:e.y,damage:e.damage});
 const damage=this.protectedDamage.get(e.enemyId)??[];
 const statuses=this.protectedStatuses.get(e.enemyId)??[];
 this.protectedDamage.delete(e.enemyId);
 this.protectedStatuses.delete(e.enemyId);
 // A banked hit was already scaled by the room's wager when it landed.
 this.replayingWound=true;
 try{for(const hit of damage)this.damageOutsideMutation(e.enemyId,hit.amount,hit.source,false,hit.card,hit.unboosted);}finally{this.replayingWound=false;}
 const target=this.targets().find(t=>t.id===e.enemyId);
 if(target)for(const status of statuses)this.applyRigStatus(target,status.kind,status.amount,status.burnDamage,status.cryo,status.native,status.producer);
 }else if(e.type==='melee-miss'||e.type==='recovery-stagger'){if(e.type==='melee-miss')this.support.meleeMiss(e.enemyId);this.presentation.push({type:e.type,id:e.enemyId,x:e.x,y:e.y});}else if(e.type==='ready-shove'){this.support.clearWalk();const point=this.moveCorpse(this.player,e.x,e.y);this.player.x=point.x;this.player.y=point.y;}else if(e.type==='death'){if(e.guardian)this.guardianGround(e.enemyId,e.beat);if(!this.survival&&e.enemyType==='carrier'&&!this.broodStarted.has(e.enemyId))this.director.reportWorkshopBroodLeaderDefeated(e.beat,e);if(!this.survival&&e.priority&&e.beat!==undefined){this.lastPriorityPoint={x:e.x,y:e.y};const bend=this.reserveBend(e);
 const cut=this.director.reportPriorityDefeated(e.beat,e,this.authoredViewTarget);
 if(cut){
  if(bend)this.reserveBendRecoil={...bend,at:this.elapsed,room:this.roomRevision};
  this.encounterEvents([cut]);
 }}const training=this.dodgeDrill?.id===e.enemyId||this.rigDrill?.ids.includes(e.enemyId);if(!training){this.kills++;this.runStats.recordKill(e.enemyType,e.guardian);}
 if(this.survival){
  this.awardCredits(this.survival.kill(e,this.kills,this.pickups,this.combat));
  if(e.elite)this.presentation.push({type:'boon',boon:'charge',x:e.x,y:e.y,radius:100});
 }
 else if(!training){
  let reward=Math.max(1,Math.round(e.reward*.15));
  if(this.director.isCounterattack(e.beat)){
   if(e.fodder)this.counterattackKills++;
   reward=!e.fodder||this.counterattackKills%COUNTERATTACK_KILLS_PER_CREDIT===0?1:0;
  }
  const retreating=this.departures.get(e.enemyId)?.escort;
  if(reward)this.awardCredits(retreating?Math.floor(reward/2):reward);
  if(e.fodder&&++this.fodderKills%FODDER_SIPHON_KILLS===0){
   const siphon=fodderSiphon(this.node.depth,this.difficulty,!!this.expedition.run.outfit);
   this.siphonArmor+=this.combat.restoreArmor(siphon.armor,siphon.limit-this.siphonArmor);
  }
  if(!retreating)this.pickups.rollEnemyDrop(e.enemyType,e.x,e.y,e.dropChance/(ENEMIES[e.enemyType].dropChance||1));
 }
 this.presentation.push({type:'corpse',guardian:e.guardian,pod:e.pod,fodder:e.fodder,encounterCue:e.priority?'priority':undefined,id:e.enemyId,x:e.x,y:e.y,vx:e.impulse?.x??0,vy:e.impulse?.y??0,family:e.enemyType,elite:e.elite});}else if(e.type==='contact-attack'&&this.dodgeDrill?.id===e.enemyId){const drill=this.dodgeDrill;drill.caught=(drill.caught??0)+1;if(drill.caught>=3)this.finishAwakeningDrill(false);}else if(e.type==='contact-attack'){
  const attacker=this.enemies.getSnapshot(e.enemyId);
  const taken=this.hurt(e.damage,attacker??e.origin,{source:e.attack==='charge'?'enemy-charge':'enemy-contact',enemyFamily:e.enemyType},attacker?.champion,e.enemyId);
  if(e.enemyType==='leech'&&attacker&&taken?.healthDamage&&this.enemies.feedLeech(e.enemyId,taken.healthDamage)>0){
   this.targetCache=null;
   this.presentation.push({type:'brood-heal',id:e.enemyId,targetId:e.enemyId,family:'leech',
    x:attacker.x,y:attacker.y,fromX:this.player.x,fromY:this.player.y});
  }
 }else if(e.type==='melee-warning'){this.presentation.push({type:'enemy-warning',id:e.enemyId,family:e.enemyType,elite:e.elite,x:e.x,y:e.y,angle:e.angle,meleeShape:e.shape,strongBite:this.enemies.getSnapshot(e.enemyId)?.strongBite,dangerWeight:'low',durationMs:e.durationMs});}else if(e.type==='melee-strike'){const drill=this.dodgeDrill;if(drill?.id===e.enemyId)drill.evaded=drill.entered&&!meleeStrikeContains(e.shape,e.x,e.y,e.angle,this.player.x,this.player.y,this.player.radius);this.presentation.push({type:'enemy-attack',arrivalSwing:e.arrivalSwing?'strike':undefined,id:e.enemyId,family:e.enemyType,elite:e.elite,x:e.x,y:e.y,angle:e.angle,meleeShape:e.shape,strongBite:this.enemies.getSnapshot(e.enemyId)?.strongBite,dangerWeight:'low'});}else if(e.type==='spawn-request'){
 const broodChoice=e.pod&&this.node.templateId==='swarm-junction'&&!this.broodChoiceUsed;
 const point=broodChoice?this.stageBroodChoice(e.requestIndex,e):e;
 // The only non-pod spawn requests are the Carrier's reserved children on death.
 this.pending.push({type:e.enemyType,x:point.x,y:point.y,elite:e.elite,delay:450,
  carrierChild:e.enemyType==='crawler'&&!e.pod&&e.sourceEnemyId!==undefined?true:undefined,options:{
  pod:e.pod,hatchMs:e.hatchMs,beat:e.beat,broodDestination:broodChoice?(e.requestIndex===0?'relay':'supply'):undefined,broodSupply:broodChoice&&e.requestIndex===1,
  ...(e.pod&&!broodChoice?{podOrigin:this.enemies.getSnapshot(e.sourceEnemyId)??{x:e.x,y:e.y}}:{}),
 }});
 if(broodChoice&&e.requestIndex===1)this.broodChoiceUsed=true;
 }else if(e.type==='attack-warning'){
  if(e.enemyType==='carrier'&&!this.survival){this.broodPodsDestroyed=0;this.broodStarted.add(e.enemyId);}
  this.presentation.push({type:'enemy-warning',id:e.enemyId,family:e.enemyType,x:e.x,y:e.y,targetX:e.targetX,targetY:e.targetY,durationMs:e.durationMs,radius:32,elite:e.elite,...(e.empowered?{elitePower:'charge',elitePhase:'warning'}:{})});
  if(e.spread){
   const away=this.node.depth<=3?e:{x:2*this.player.x-e.x,y:2*this.player.y-e.y};
   const hatch=this.openBreaches.filter(breach=>canOccupyExpedition(this.geometry,hatchLanding(breach),enemyBodyRadius('brute',false))&&
    (this.node.depth>3||hasClearExpeditionShot(this.geometry,this.player,hatchLanding(breach)))).sort((a,b)=>
    Math.hypot(a.x-away.x,a.y-away.y)-Math.hypot(b.x-away.x,b.y-away.y))[0];
   this.earlyPressureFollow={x:e.x,y:e.y,shooter:e.enemyId,at:this.elapsed+.64,hatch:hatch?.id};
   const angle=Math.atan2(e.targetY-e.y,e.targetX-e.x);
   const range=Math.hypot(e.targetX-e.x,e.targetY-e.y);
   // The ground warning covers windup and flight. A temporary wall can expire before contact.
   const flight=range/ENEMY_ATTACK_SHAPES.spitterProjectileSpeed;
   if(flight<=ENEMY_ATTACK_SHAPES.spitterProjectileLife&&canTraverseExpedition(airspace(this.geometry),e,{x:e.targetX,y:e.targetY},SPITTER_PROJECTILE_RADIUS))
    this.presentation.push({type:'enemy-warning',x:e.targetX,y:e.targetY,durationMs:e.durationMs+flight*1000,radius:EARLY_SPIT_IMPACT_RADIUS});
   for(const edge of [-e.spread,e.spread])this.presentation.push({type:'enemy-warning',x:e.x,y:e.y,
    targetX:e.x+Math.cos(angle+edge)*range,targetY:e.y+Math.sin(angle+edge)*range,
    durationMs:e.durationMs,radius:12});
  }
 }else if(e.type==='hazard-attack'){
  const angle=Math.atan2(e.targetY-e.sourceY,e.targetX-e.sourceX);
  this.presentation.push({type:'enemy-attack',id:e.enemyId,family:e.enemyType,elite:e.elite,x:e.sourceX,y:e.sourceY,angle,
   targetX:e.targetX,targetY:e.targetY});
  if(e.enemyType==='mortar'){
   const from={x:e.sourceX,y:e.sourceY},to={x:e.targetX,y:e.targetY};
   if(canTraverseExpedition(airspace(this.geometry),from,to,SPITTER_PROJECTILE_RADIUS)&&
      !this.abilities.blocksMovement(from,to,0)){
    // The marker and the lingering acid have one ID and one hostile clock.
    this.pools.push({id:++this.poolId,x:to.x,y:to.y,mortarOwner:e.enemyId,fromX:from.x,fromY:from.y,radius:MORTAR_RADIUS,
     warning:MORTAR_DELAY_MS/1000,life:MORTAR_POOL_SECONDS+MORTAR_DELAY_MS/1000,damage:e.damage,tick:0});
   }
   continue;
  }
  // Only the center shot carries acid. Interception consumes it with the shot.
  const target={x:e.targetX,y:e.targetY};
  const carriesAcid=e.enemyType==='spitter'&&e.spread&&Math.hypot(target.x-e.sourceX,target.y-e.sourceY)<=
   ENEMY_ATTACK_SHAPES.spitterProjectileSpeed*ENEMY_ATTACK_SHAPES.spitterProjectileLife&&
   canTraverseExpedition(airspace(this.geometry),{x:e.sourceX,y:e.sourceY},target,SPITTER_PROJECTILE_RADIUS);
  const quills=e.enemyType==='quillback';
  const rays=quills?QUILL_ANGLES:e.spread?[-e.spread,-e.spread/2,0,e.spread/2,e.spread]:[0];
  for(const ray of rays)this.bullets.push({firedAt:this.elapsed,hostileOwner:e.enemyId,hostileFamily:e.enemyType,
   sourceX:e.sourceX,sourceY:e.sourceY,x:e.sourceX,y:e.sourceY,
   spitTarget:carriesAcid&&ray===0?target:undefined,
   life:ENEMY_ATTACK_SHAPES.spitterProjectileLife,kind:'hazard',
   request:{weaponId:'plasma',damage:e.damage,speed:quills?QUILL_SPEED:ENEMY_ATTACK_SHAPES.spitterProjectileSpeed,
    radius:quills?QUILL_RADIUS:SPITTER_PROJECTILE_RADIUS,
    angle:angle+ray,penetration:1,splashRadius:0,knockback:0},tracker:new ProjectileHitTracker(1)});
 }}}
 private queenEvents(events:readonly QueenBossEvent[]){for(const e of events){if(e.type==='minion-spawn-request'&&this.enemies.activeCount+this.pending.length<20)this.pending.push({type:'crawler',x:e.x,y:e.y,elite:false,delay:650});else if(e.type==='area-attack'){this.presentation.push({type:'enemy-attack',id:-1,x:this.boss.snapshot.x,y:this.boss.snapshot.y});this.presentation.push({type:'acid',x:e.x,y:e.y,radius:e.radius});if(Math.hypot(this.player.x-e.x,this.player.y-e.y)<e.radius+this.player.radius)this.hurt(e.damage,{x:e.x,y:e.y,radius:e.radius},{source:'boss-attack',enemyFamily:'queen'});this.pools.push({id:++this.poolId,x:e.x,y:e.y,radius:e.radius*.75,life:2,warning:0,damage:6,tick:.5});}else if(e.type==='nest-destroyed')this.presentation.push({type:'explosion',x:e.x,y:e.y,radius:64});else if(e.type==='queen-defeated'){this.presentation.push({type:'explosion',x:e.x,y:e.y,radius:240});this.encounterEvents(this.director.reportBossDefeated());}}}
 private visualRadiusFor(t:Pick<MutationTarget,'id'|'radius'>){
  if(t.id<=0)return t.radius;
  const e=this.enemies.getSnapshot(t.id);
  return e?enemyVisualRadius(e.type,e.elite,e.radius,e.champion,{pod:e.pod,fodder:e.fodder}):t.radius;
 }
 private enemySurfaceContact(from:Point,dir:Point,center:Point,surfaceRadius:number,fallback:Point){
  const fx=from.x-center.x,fy=from.y-center.y;
  const b=fx*dir.x+fy*dir.y,c=fx*fx+fy*fy-surfaceRadius*surfaceRadius,disc=b*b-c;
  let x=fallback.x,y=fallback.y;
  if(disc>=0){
   const t=-b-Math.sqrt(disc);
   if(t>=0){x=from.x+dir.x*t;y=from.y+dir.y*t;}
   else{
    const d=Math.hypot(fallback.x-center.x,fallback.y-center.y);
    if(d>1e-6){x=center.x+(fallback.x-center.x)/d*surfaceRadius;y=center.y+(fallback.y-center.y)/d*surfaceRadius;}
   }
  }else{
   const t=Math.max(0,-b),px=from.x+dir.x*t-center.x,py=from.y+dir.y*t-center.y,d=Math.hypot(px,py);
   if(d>1e-6){x=center.x+px/d*surfaceRadius;y=center.y+py/d*surfaceRadius;}
  }
  const nx=x-center.x,ny=y-center.y,nd=Math.hypot(nx,ny);
  return{x,y,normal:nd>1e-6?{x:nx/nd,y:ny/nd}:{x:-dir.x,y:-dir.y}};
 }
 private shutterContact(from:Point,next:Point,rect:{x:number;y:number;width:number;height:number},radius:number){
  const minX=rect.x-radius,maxX=rect.x+rect.width+radius,minY=rect.y-radius,maxY=rect.y+rect.height+radius;
  const dx=next.x-from.x,dy=next.y-from.y;
  let tmin=0,tmax=1,normal={x:dx?Math.sign(-dx):0,y:!dx&&dy?Math.sign(-dy):0};
  if(Math.abs(dx)>1e-9){
   const tx1=(minX-from.x)/dx,tx2=(maxX-from.x)/dx,tEnter=Math.min(tx1,tx2),tExit=Math.max(tx1,tx2);
   if(tEnter>tmin){tmin=tEnter;normal={x:dx>0?-1:1,y:0};}
   tmax=Math.min(tmax,tExit);
  }
  if(Math.abs(dy)>1e-9){
   const ty1=(minY-from.y)/dy,ty2=(maxY-from.y)/dy,tEnter=Math.min(ty1,ty2),tExit=Math.max(ty1,ty2);
   if(tEnter>tmin){tmin=tEnter;normal={x:0,y:dy>0?-1:1};}
   tmax=Math.min(tmax,tExit);
  }
  const t=tmin<=tmax?Math.max(0,Math.min(1,tmin)):0;
  return{x:from.x+dx*t-normal.x*radius,y:from.y+dy*t-normal.y*radius,normal};
 }
 observeWeaponDamage?: (weapon: WeaponId, family: string, damage: number, lethal: boolean) => void;
 damage(id:number,amount:number,impulse?:{x:number;y:number},source:DamageSource='weapon',feedback=true,weapon?:WeaponId,shot?:Pick<Bullet,'sourceX'|'sourceY'>&{request?:{mutationShotId?:string;bullRushBonus?:number;bullRushFlat?:number}},card?:DamageCardKey,unboosted?:number,outcome?:string|false,piercing?:{nominal:number;label:string},bonusCard:DamageCardKey='boon:bull-rush',hitMeta?:DamageHitMeta,initiator?:string){if(this.isGuardianReserveEscort(id)||this.isShutterProtected(id))return {applied:false,died:false,absorbedByArmor:0,damage:0,exposedHit:undefined};if(source==='weapon'&&this.activeHazard==='misfire'&&!this.replayingWound){amount*=DRAFT_TUNING.hazard.weaponDamage;if(unboosted!==undefined)unboosted*=DRAFT_TUNING.hazard.weaponDamage;if(piercing)piercing.nominal*=DRAFT_TUNING.hazard.weaponDamage;}const target=this.targets().find(t=>t.id===id),frozen=target?this.mutations.statuses(id).frozen||this.mutations.shatteredNow(id,shot?.request?.mutationShotId):false;this.targetCache=null;let applied=false,died=false,absorbedByArmor=0,healthDamage=0,damage=0,overkill=0;let exposedHit: true|undefined,shellGuard: true|undefined;let ambush=false,brittle=false,exposedMult=1;let knockbackApplied:{readonly x:number;readonly y:number}|undefined;let pendingEnemyEvents:readonly EnemyEvent[]|undefined,pendingQueenEvents:readonly QueenBossEvent[]|undefined;
  const before=id>0?this.enemies.getSnapshot(id):undefined;
  const boons=!this.survival&&this.expedition.run.version===3?EXPEDITION_BOONS[this.difficulty]:undefined;
  const drill=this.dodgeDrill;
  const practicing=drill?.id===id;
  if(practicing&&(!drill.evaded||this.enemies.getSnapshot(id)?.meleePhase!=='recovery'))return {applied:false,died:false,absorbedByArmor:0,damage:0};
  if(id>0){const condition=this.roomCondition;
   if(weapon&&before?.exposedMs){const exposed=!before.champion&&(plated(before.type)||before.type==='carrier')?1.4:1.15;amount*=exposed;if(unboosted!==undefined)unboosted*=exposed;if(piercing)piercing.nominal*=exposed;exposedHit=true;exposedMult=Math.max(exposedMult,exposed);}
   if(weapon&&this.mutations.isBreachExposed(id)){amount*=1.25;if(unboosted!==undefined)unboosted*=1.25;if(piercing)piercing.nominal*=1.25;exposedHit=true;exposedMult*=1.25;}
   if(weapon&&this.mutations.evolution.ghostMarked(id)){amount*=1.2;if(unboosted!==undefined)unboosted*=1.2;if(piercing)piercing.nominal*=1.2;}
   if(weapon&&frozen){
    if(this.combat.hasMutation('cryogenic')){const primer=1+boonStat(this.combat.build,'cryogenic','primer')/100;amount*=primer;if(unboosted!==undefined)unboosted*=primer;if(piercing)piercing.nominal*=primer;}
    if(this.mutations.consumeBrittleLattice(id)){amount*=1.35;if(unboosted!==undefined)unboosted*=1.35;if(piercing)piercing.nominal*=1.35;brittle=true;}
   }
   const grille=this.recoveryGrille;
   if(weapon&&this.recoveryGrilles!=='release-only'&&grille&&grille.state==='waiting'&&grille.attackerId===id&&
    before?.meleePhase==='recovery'&&shot?.sourceX!==undefined&&shot.sourceY!==undefined){
    const dx=shot.sourceX-before.x,dy=shot.sourceY-before.y;
    const forwardX=Math.cos(grille.angle),forwardY=Math.sin(grille.angle);
    const distance=Math.hypot(dx,dy);
    const gx=grille.x-before.x,gy=grille.y-before.y;
    const legacyAngle=grille.returnArcCosine!==undefined&&
     dx*gx+dy*gy>=grille.returnArcCosine*distance*Math.hypot(gx,gy);
    const aisleShot=grille.returnRange!==undefined&&distance<=grille.returnRange&&
     dx*forwardX+dy*forwardY>0&&Math.abs(dx*forwardY-dy*forwardX)<=grille.returnHalfWidth;
    const sideShot=grille.returnAisleSide&&dx*forwardX+dy*forwardY>0;
    const positionShot=grille.returnPosition&&Math.hypot(shot.sourceX-grille.returnPosition.x,shot.sourceY-grille.returnPosition.y)<=62;
    if(legacyAngle||aisleShot||sideShot||positionShot||this.usesManualGrilleLane&&!grille.returnPosition&&dx*forwardX+dy*forwardY>0)
     this.resolveRecoveryGrille(true);
   }
   if(before&&!before.pod&&condition?.condition.id==='dark'&&!condition.ambushed.has(id)&&source!=='status'){
    condition.ambushed.add(id);
    if(!condition.openedAttacks.has(id)){amount*=1.3;if(unboosted!==undefined)unboosted*=1.3;if(piercing)piercing.nominal*=1.3;ambush=true;}
   }
   const slickImpulse=target&&impulse&&before&&condition?.slick(before)?impulse:undefined;
   // Rocket displacement is swept by the launch solver below. Applying the
   // instantaneous shove as well would skip bodies and walls near the blast.
   const shotOrigin=before?.type==='bastion'&&weapon&&hitMeta?.blastFalloff===undefined
    ? {x:shot?.sourceX??hitMeta?.sourceX??this.player.x,y:shot?.sourceY??hitMeta?.sourceY??this.player.y}
    : undefined;
   const r=this.enemies.applyDamage(id,amount,slickImpulse||weapon==='rocket'?undefined:impulse,
    weapon!==undefined,source==='ability',source==='boon'?boons?.overlapDamage:undefined,weapon,shotOrigin);
   for(const event of r.events)if(event.type==='arrival-wound'){
    const pending=this.protectedDamage.get(id)??[];
    pending.push({amount:event.damage,source,card,...(unboosted===undefined?{}:{unboosted:Math.max(0,unboosted-r.absorbedByArmor)})});this.protectedDamage.set(id,pending);
   }
   if(ambush&&before&&r.applied)this.presentation.push({type:'ambush',x:before.x,y:before.y,id});
   if(target&&slickImpulse&&r.applied&&!r.died&&!before?.arrivalProtected){
    const magnitude=Math.hypot(slickImpulse.x,slickImpulse.y);
    const scale=magnitude?4*Math.min(magnitude,120)/magnitude:0;
    this.mutations.launchAbility(target,slickImpulse.x*scale,slickImpulse.y*scale);
   }
   const departure=this.departures.get(id);
   if(r.applied&&!r.died&&source!=='status'&&departure&&!departure.escort){
    this.enemies.cancelWithdrawal(id);
    this.departures.delete(id);
    this.enemies.beginRush(id,true);
   }
   if(r.died&&condition?.eggs.delete(id)&&!condition.eggs.size&&!condition.broodLost)this.director.cancelNextReinforcements();
   if(before?.champion==='matron'&&!r.died&&before.broodRemainingMs&& !this.enemies.getSnapshot(id)?.broodRemainingMs)this.interruptBrood(id,before.beat);
   if(before?.broodDestination&&r.died){
    this.repelSavedBroodLane(before);
    if(before.broodDestination==='supply'&&this.broodSupply?.pod===id)
     this.savedArmour={id:this.broodSupply.pickup,at:this.elapsed,room:this.roomRevision};
   }
   if(before?.pod&&r.died&&++this.broodPodsDestroyed===2){
    const matron=this.enemies.snapshot.enemies.find(enemy=>enemy.champion==='matron');
    if(matron)this.interruptBrood(matron.id,matron.beat);
   }
   if(weapon&&r.applied&&before)this.observeWeaponDamage?.(weapon,before.pod?'pod':before.champion??before.type,r.healthDamage+r.absorbedByArmor,r.died);
   applied=r.applied;died=r.died;absorbedByArmor=r.absorbedByArmor;healthDamage=r.healthDamage;damage=r.healthDamage+r.absorbedByArmor;
   if(r.appliedKnockback.x!==0||r.appliedKnockback.y!==0)knockbackApplied=r.appliedKnockback;
   shellGuard=r.shellGuard;overkill=r.overkill;
   pendingEnemyEvents=r.events;if(r.died)this.departures.delete(id);}else{const r=this.boss.applyDamage(id===-1?{type:'queen'}:{type:'nest',id:-100-id},amount);applied=r.applied;died=r.destroyed;healthDamage=r.damage;damage=r.damage;if(r.destroyed&&target)overkill=Math.max(0,amount-target.health);if(id===-1&&r.destroyed){this.kills++;this.runStats.recordKill('queen');}pendingQueenEvents=r.events;}
  if(practicing&&applied&&damage>0)this.finishAwakeningDrill(true);
  const plateBroken=weapon&&absorbedByArmor>0&&!this.enemies.getSnapshot(id)?.armor?true as const:undefined;
  const drilled=piercing?Math.max(0,damage-piercing.nominal):0;
  const maxHp=before?.maxHealth??target?.maxHealth??0;
  const preHp=before?.health??target?.health??0;
  const healthFraction=maxHp>0?Math.max(0,Math.min(1,died?0:(preHp-healthDamage)/maxHp)):undefined;
  const damageRatio=maxHp>0?Math.min(4,damage/maxHp):undefined;
  let critKind:GameEffect['critKind']=hitMeta?.critKind;
  let critMultiplier:number|undefined=hitMeta?.critMultiplier;
  const pickCrit=(kind:NonNullable<GameEffect['critKind']>,mult:number)=>{
   if(!critKind||CRIT_PRIORITY[kind]>CRIT_PRIORITY[critKind]){critKind=kind;critMultiplier=mult;}
  };
  if(applied&&damage>0){
   // A card's first credit of a room is announced on its own, where it landed: the damage-number budget below may merge or drop the hit.
   const rush=unboosted===undefined?0:Math.max(0,damage-drilled-unboosted);
   if(rush>0){
    const paid=this.runStats.recordDamage('boon',rush,bonusCard);
    if(paid&&target)this.cardPaid(bonusCard,target.x,target.y,paid==='first',bonusCard==='boon:bull-rush'?(handlingOf(this.combat.build,'bull-rush')?`Rush +${formatDamage(rush)}`:undefined):`Blast +${formatDamage(rush)}`);
    if(bonusCard==='boon:bull-rush')pickCrit('bull-rush',unboosted&&unboosted>0?(unboosted+rush)/unboosted:1.25);
   }
   if(hitMeta?.finisher)pickCrit('finisher',2);
   if(plateBroken)pickCrit('weak-plate',weapon==='plasma'?4:1.35);
   if(brittle)pickCrit('brittle',1.35);
   if(ambush)pickCrit('ambush',1.3);
   if(exposedHit)pickCrit('exposed',exposedMult);
   if(drilled>0&&piercing&&target){const credit=this.runStats.recordDamage('weapon',drilled,'boon:piercing-rounds');if(credit)this.supportPaid('piercing-rounds',target,piercing.label==='Drilled'?`Drilled +${drilled<1?formatDamage(drilled):supportAmount(drilled)}`:piercing.label);}
   const credit=this.runStats.recordDamage(card==='boon:scavenger'||card==='boon:pilot-light'?'boon':source,damage-rush-drilled,card,
     weapon??(source==='weapon'&&shot?'grenade':initiator));
   if(credit&&target&&outcome!==false&&(card?.startsWith('boon:')||card?.startsWith('ability:')&&credit==='first'))this.cardPaid(card,target.x,target.y,credit==='first',outcome?`${outcome} ${formatDamage(damage-rush-drilled)}`:this.formDamageOutcome(card,damage-rush-drilled)??(died?'Landed the killing hit':'Hit 1 enemy'));
   // Charge from actual damage and the kill once. A chain of passive kills
   // should not fund the next Overdrive as quickly as direct play.
   const tuning=DIFFICULTIES[this.difficulty];
   const gain=tuning.overdrive*(this.node.depth>=10?tuning.lateOverdrive:1)
    *(source==='boon'||source==='status'?boons?.passiveCharge??1:1);
   this.abilities.addCharge(damage*gain,died?gain:0);
   if(died&&source==='weapon'&&this.combat.hasMutation('reserve-thruster'))this.abilities.refundDashCooldown(450);
   const details:DamageHitDetails={applied,died,absorbedByArmor,healthDamage,damage,overkill,damageRatio,healthFraction,plateBroken,shellGuard,exposedHit,critKind,critMultiplier,knockbackApplied,family:before?.type,elite:before?.elite,guardian:before?.champion,pod:before?.pod};
   if(hitMeta?.onBeforeEvents)hitMeta.onBeforeEvents(details);
   if(feedback&&target){
    const hitAngle=impulse&&(impulse.x!==0||impulse.y!==0)?Math.atan2(impulse.y,impulse.x):hitMeta?.angle;
    const contactKind=absorbedByArmor>0&&absorbedByArmor>=healthDamage?'armor':'damage';
    this.reportDamage({
     type:'hit',weapon,angle:hitAngle,contact:contactKind,x:target.x,y:target.y,targetId:id,damage,lethal:died,source,exposedHit,plateBroken,shellGuard,
     absorbedByArmor,healthDamage,overkill,damageRatio,healthFraction,
     ...(critKind?{critKind,critMultiplier}:{}),
     ...(knockbackApplied?{knockbackApplied}:{}),
     ...(hitMeta?.hitNormal?{hitNormal:hitMeta.hitNormal}:{}),
     ...(hitMeta?.blastFalloff!==undefined?{blastFalloff:hitMeta.blastFalloff}:{}),
     ...(hitMeta?.sourceX!==undefined?{sourceX:hitMeta.sourceX,sourceY:hitMeta.sourceY}:shot?.sourceX!==undefined?{sourceX:shot.sourceX,sourceY:shot.sourceY}:{}),
     ...(hitMeta?.grenade?{grenade:true as const}:{}),
     ...(before?{family:before.type,elite:before.elite,guardian:before.champion,pod:before.pod}:{}),
    });
   }
  }
  // Emit lethal hit effects strictly BEFORE corpse events so springs/death-hits observe the fatal blow first.
  if(pendingEnemyEvents)this.enemyEvents(pendingEnemyEvents);
  if(pendingQueenEvents)this.queenEvents(pendingQueenEvents);
  if(applied&&damage>0&&died&&target){if(this.debtMs>0){this.debtKills+=before?.elite||before?.champion?2:1;if(this.debtKills>=2)this.payDebt();}this.abilities.onKill(target,frozen);this.stationEvent({kind:'kill',actor:id,at:target,burning:this.mutations.burningAtDeath(id)});}
  return{applied,died,absorbedByArmor,healthDamage,damage,overkill,damageRatio,healthFraction,exposedHit,drilled,plateBroken,shellGuard,critKind,critMultiplier,knockbackApplied};
 }
 /** Presentation baseline for the work strip, plus the payment history of current installations. */
 sessionCards:ReadonlySet<string>=new Set();
 private paymentHistory=new Map<string,string>();
 private restorePaymentHistory(cp:import('./game/roguelike/checkpoints').ProtocolCheckpoint){
  const build=cp.build;
  const history=cp.paymentHistory??Object.fromEntries([...build.mutations,...(build.stationCards??[])].flatMap(id=>{
   const fit=paymentSignature(build,id);
   return fit&&((cp.stats?.damageByCard?.[`boon:${id}`]??0)>0||(cp.stats?.suitByCard as Record<string,number>|undefined)?.[`boon:${id}`]||Number((cp.protocolTriggers as Record<string,number>|undefined)?.[id]??0)>0)?[[id,fit]]:[];
  }));
  // Saves written before equipped Cores had history keys: credited damage is the proof that one has paid.
  const cores=Object.fromEntries(equippedAbilities(build).flatMap(ability=>
   (cp.stats?.damageByCard?.[`ability:${ability}`]??0)>0?[[abilityKey(ability),'held']]:[]));
  this.paymentHistory=new Map(Object.entries({...cores,...history}));
  this.sessionCards=new Set([...this.paymentHistory.keys()].map(id=>id.startsWith('ability:')?id:`boon:${id}`));
 }
 private cardNoticeAt=new Map<string,number>();
 private openSession(){this.unreadLessons=[];this.rerollOwed=false;this.repeatReturnFit=undefined;this.repeatCore=undefined;this.repeatRecipe=undefined;this.paymentHistory.clear();this.lastProtocolOutcomes={};this.sessionCards=new Set([...this.expedition.build.mutations,...(this.expedition.build.stationCards??[])].map(id=>`boon:${id}`));this.cardNoticeAt.clear();}
 /** A card paid or did its job here. Its first payment of a room is always announced; later ones at most once per card every few seconds of play. */
 private formDamageOutcome(card:DamageCardKey,damage:number){
  const id=card.slice(5);
  if(!isAmplifierId(id))return;
  const form=handlingOf(this.combat.build,id);
  if(!form)return;
  const labels:Partial<Record<typeof id,string>>={
   'chain-reaction':'Collision','seismic-impact':'Wave','ricochet-rounds':'Bounced',
   'shattershot':'Shattered','ice-lance':form==='a'?'Fan hit':'Needle',
   'scavenger':'Burn','combustion':'Burst','volatile-remains':'Fuse',
   'fragmentation':'Fragments','aftershock':'Mine','crossfire':'Swap hit',
  };
  const label=labels[id];
  if(label)return `${label} ${formatDamage(damage)}`;
 }
 private cardPaid(card:DamageCardKey,x:number,y:number,first:boolean,outcome?:string,stationReceipt?:StationReceipt){
  // Boons are remembered by id; an equipped Core keeps its `ability:` prefix, so the two can never collide.
  const id=card.startsWith('boon:')?card.slice(5):card,fit=paymentSignature(this.expedition.build,id);if(fit&&(id!=='spotter-sight'||outcome==='Staggered mark'))this.paymentHistory.set(id,fit);const last=this.cardNoticeAt.get(card);if(!stationReceipt&&!first&&last!==undefined&&this.elapsed-last<CARD_NOTICE_GAP)return;this.cardNoticeAt.set(card,this.elapsed);this.emit({type:'card-paid',x,y,card,meta:buildBoonMeta(this.combat.build,id,{tier:2}),...(outcome?{outcome}:{}),...(stationReceipt?{stationReceipt,shotId:stationReceipt.shotId}:{})});}
 /** Hazards and deferred wounds have no projectile or build command to hand off a launched corpse. */
 private damageOutsideMutation(id:number,amount:number,source:DamageSource,feedback=true,card?:DamageCardKey,unboosted?:number){
  const launched=this.mutations.isLaunched(id)?this.targets().find(t=>t.id===id):undefined;
  const result=this.damage(id,amount,undefined,source,feedback,undefined,undefined,card,unboosted);
  if(result.died&&launched)this.mutations.kill(launched,'secondary');
 }
 /** Native attacks carry typed sources; direct unattributed damage also serves opt-in UI fixtures. */
 private updateHitGrace(damage:number){
  const graceDuration=this.node.depth>=5&&this.difficulty==='standard'&&!this.keepVeteranRelief?1:2;
  if(damage>20+1e-7){this.heavyHitGrace=graceDuration;this.recentHits=[];return;}
  if(this.difficulty==='veteran'||this.heavyHitGrace>0||damage<=0)return;
  this.recentHits=this.recentHits.filter(hit=>this.elapsed-hit.at<=1.5);
  this.recentHits.push({at:this.elapsed,damage});
  if(this.recentHits.reduce((total,hit)=>total+hit.damage,0)>=24){this.heavyHitGrace=graceDuration;this.recentHits=[];}
 }
 private debtSpent=false;
 private debtKills=0;
 private debtHit?:{exchange?:LastExchange};
 get timeDebtKills(){return this.debtKills;}
 get timeDebtExpired(){return this.status==='dead'&&!!this.debtHit;}
 private debtMs=0;
 get timeDebtMs(){return this.debtMs;}
 private payDebt(){
  if(!this.debtMs)return;
  this.debtHit=undefined;
  this.debtMs=0;
  this.debtKills=0;
  const amount=this.combat.restoreHealth(30);
  const credit=this.runStats.recordRestore('time-debt',amount);
  this.cardPaid('boon:time-debt',this.player.x,this.player.y,credit==='first','Debt paid');
  this.presentation.push({type:'boon',signature:'paid',x:this.player.x,y:this.player.y,radius:66,durationMs:500,meta:buildBoonMeta(this.combat.build,'time-debt',{tier:4})});
 }
 hurt(amount:number,origin?:DamageOrigin,source:IncomingDamageOrigin={source:'unknown'},guardian?:'warden'|'matron',fatalOwner?:number){
  if(this.status!=='playing'||this.inScene||this.debtMs>0||this.abilities.invulnerable||this.hurtCooldown>0||!Number.isFinite(amount)||amount<=0)return;
  if(guardian)source={...source,guardian};
  this.hurtCooldown=.30;
  const armorBefore=this.combat.snapshot.armor,healthBefore=this.combat.snapshot.health;
  const capped=source.source!=='unknown'&&source.source!=='scripted'&&source.source!=='self-blast';
  const family=source.enemyFamily??'unknown',depth=this.node.depth;
  const hazard=this.activeHazard==='hits'&&capped?DRAFT_TUNING.hazard.incomingDamage:1;
  const grace=this.heavyHitGrace>0&&source.source==='enemy-contact'&&(lightHunter(family)||ranged(family));
  const contact=(mode:DifficultyId)=>{
   const limit=capped?incomingDamageLimit(mode,family,depth):Infinity;
   const relief=capped&&(source.enemyFamily||guardian)?onePickRelief(depth,!!this.survival,mode,!!this.expedition.run.outfit):1;
   let incoming=Math.min(amount*DIFFICULTIES[mode].damage,limit)*hazard*relief;
   if(grace)incoming*=depth>=5&&mode==='standard'?.5:.25;
   return {incoming,limit};
  };
  let {incoming,limit}=contact(this.difficulty);
  if(this.keepVeteranRelief){
   const previous=contact('veteran');
   incoming=Math.min(incoming,previous.incoming);
   limit=Math.min(limit,previous.limit);
  }
  const received=this.combat.applyDamage(incoming*this.abilities.incomingDamageMultiplier,limit*hazard,
    !this.debtSpent&&!(this.node.depth===19&&this.expedition.run.finaleRevive)&&this.combat.hasMutation('time-debt')?()=>{
      this.debtHit={exchange:this.exchangeHistory.snapshot(this.player,this.geometry.blockers,this.elapsed,fatalOwner,source,origin)};this.debtSpent=true;this.debtKills=0;this.debtMs=3200;this.mutations.timeDebtFreeze(this.player,120,1000);}:undefined);
  this.updateHitGrace(received.absorbedByArmor+received.healthDamage);
  const firstSelfBlast=source.source==='self-blast'&&!this.stats.selfBlastDamage;
  const roomDamage=armorBefore+healthBefore-this.combat.snapshot.armor-this.combat.snapshot.health;
  this.runStats.recordDamageTaken(roomDamage,source);
  if(roomDamage>0){
   const key=source.source+':'+(source.guardian??source.enemyFamily??'')+':'+(source.power??'');
   const prior=this.roomDamageLedger.get(key);
   this.roomDamageLedger.set(key,{...source,amount:(prior?.amount??0)+roomDamage});
  }
  if(!this.combat.snapshot.dead)this.mutations.hurt(armorBefore,this.combat.snapshot.armor,this.player);
  this.presentation.push({type:'hurt',x:this.player.x,y:this.player.y,damage:roomDamage,absorbedByArmor:received.absorbedByArmor,healthDamage:received.healthDamage,incomingSource:source.source,...(firstSelfBlast&&roomDamage>0&&origin?.radius?{selfBlast:{distance:Math.hypot(this.player.x-origin.x,this.player.y-origin.y),radius:origin.radius}}:{}),...(origin&&Number.isFinite(origin.x)&&Number.isFinite(origin.y)?{sourceX:origin.x,sourceY:origin.y}:{})});
  if(this.combat.snapshot.dead&&this.node.depth===19&&this.expedition.run.finaleRevive){
  const {finaleRevive:revive,...run}=this.expedition.run;
  this.combat.revive(45);
  this.expedition=Object.freeze({...this.expedition,run:Object.freeze(run)});
  this.heavyHitGrace=2;this.presentation.push({type:'boon',boon:'shield',x:this.player.x,y:this.player.y,meta:{id:'finale-revive',tier:4}});
 }
 if(this.combat.snapshot.dead)this.finishDeath(fatalOwner,source,origin);
 return roomDamage>0?received:undefined;
 }
 private finishDeath(fatalOwner:number|undefined,source:IncomingDamageOrigin,origin?:DamageOrigin){
 // This also catches an unpaid Time Debt. The finale service fires first,
 // and the story ending deliberately never visits the combat death path.
 const {run}=this.expedition, {outfit}=run;
 if(outfit&&!outfit.pulseSpent&&outfit.ranks.pulse){
  const health=PERKS.pulse.values[outfit.ranks.pulse];
  if(this.combat.revive(health)){
   this.runStats.recordRescue(this.node.depth+1);
   this.debtHit=undefined;
   this.expedition=Object.freeze({...this.expedition,run:Object.freeze({
    ...run,outfit:Object.freeze({...outfit,pulseSpent:true as const}),
   })});
   this.hurtCooldown=1.5;
   this.presentation.push({type:'boon',boon:'shield',secondPulse:health,x:this.player.x,y:this.player.y,radius:90,durationMs:1500});
   return;
  }
 }
 this.finalExchange=this.debtHit?this.debtHit.exchange:this.exchangeHistory.snapshot(this.player,this.geometry.blockers,this.elapsed,fatalOwner,source,origin);
 this.sampleAbilityReadiness();
 this.deathReadySlot=(['dash','tactical','power','overdrive'] as const)
  .find(slot=>this.elapsed-(this.lastAbilityReady[slot]??-Infinity)<=1);
 this.finishRigDrill();
 if(this.survival)this.bestTime=this.survival.finish(this.elapsed,Math.max(this.bestTime,readInfiniteBest(this.storage)),this.storage);
 else{this.expedition=defeatExpedition(this.expedition);this.rememberExpedition();this.discardCheckpoint();}
 this.status='dead';this.player.moving=false;this.director.reportPlayerDefeated();this.bullets=[];this.pools=[];this.support.reset();this.abilities.resetRoom();this.combat.setOverclock(false);}
 reload(angle=this.player.angle){
  if(this.status!=='playing'||this.inScene)return;
  const before=this.combat.snapshot,point={x:this.player.x,y:this.player.y};
  if(!this.combat.startReload())return;
  this.support.update(0);
  if(this.combat.snapshot.magazine>before.magazine)this.mutations.completedReload(point);
  if(before.magazine>=before.magazineCapacity*0.4)this.mutations.evolution.empty(angle,true);
  this.mutations.manualReload(point,angle,before.magazine,before.magazineCapacity);
  this.support.manualReload(point,angle,before.magazine,before.magazineCapacity,before.weaponId);
 }
 heal(){if(this.status==='playing'&&!this.inScene&&this.combat.consumeMedkit())this.usedContractMedkit=true;}
 switchWeapon(id:WeaponId){if(this.status==='playing'&&!this.inScene){const before=this.combat.getRunResources().ammo[id].magazine;const revision=this.combat.weaponSwapRevision;if(this.combat.switchWeapon(id)){if(this.combat.weaponSwapRevision!==revision){this.mutations.evolution.swap();const fired=this.firedSinceSwap;this.firedSinceSwap=false;if(fired&&familyBonuses(this.combat.build).recovery&&this.tacticalLogisticsArmored<12){const gained=this.combat.restoreArmor(1);this.tacticalLogisticsArmored+=gained;}}this.stations.switched(this.combat.weaponSwapRevision);if(this.combat.snapshot.magazine>before)this.mutations.completedReload(this.player);}this.syncOverclock();}}
 grenade(target?:{x:number;y:number}|null){
  if(this.status!=='playing'||this.inScene)return;
  const fuse=1.1;
  const dx=target?target.x-this.player.x:0,dy=target?target.y-this.player.y:0;
  const r=this.combat.throwGrenade(target?Math.atan2(dy,dx):this.player.angle);
  if(r){
   const speed=target?Math.min(r.speed,Math.hypot(dx,dy)/fuse):r.speed;
   const splashRadius=handlingNumber(this.combat.build,'implosion-grenade','radius')??(this.combat.hasMutation('implosion-grenade')?r.splashRadius*(1+boonStat(this.combat.build,'implosion-grenade','bonus')/100):r.splashRadius);this.bullets.push({x:this.player.x,y:this.player.y,life:fuse,kind:'grenade',request:{...r,speed,splashRadius,weaponId:'rocket',radius:7,penetration:1,mutationShotId:this.combat.nextMutationEventId('grenade')},tracker:new ProjectileHitTracker(1)});
  }
 }
 /** Status witnesses for a weapon contact, read before its damage applies. */
 private stationWitness(b:Bullet,t:MutationTarget){
  const cards=this.combat.build.stationCards;
  const shot=b.kind==='player'&&b.hitReceipt&&cards?.includes(SPOTTER_SIGHT.id)?b.hitReceipt:undefined;
  const mark=shot?this.stations.projectileMarkId(this.elapsed*1000):undefined;
  return {shot,mark,
   grid:mark===t.id&&this.mutations.gridWitness(t.id),
   burn:!!cards?.includes(PILOT_LIGHT.id)&&mark!==undefined&&mark!==t.id&&this.mutations.thermalWitness(mark)&&!this.mutations.statuses(t.id).burning,
   chill:!!shot&&!!this.mutations.cryoWitness(t.id)};
 }
 /**
  * One damaging direct weapon contact reaches the station listeners: projectile contacts in order,
  * and a rocket's confirmed direct primary. Splash bystanders never come through here.
  */
 private stationContact(b:Bullet,t:MutationTarget,r:{damage:number;died:boolean;drilled?:number},shot:string,
  w:ReturnType<DepthGame['stationWitness']>,muzzle:{x:number;y:number},from:{x:number;y:number},pierceCredit:boolean){
  if(r.damage<=0)return;
  const {shot:stationShot,mark:stationMark}=w;
  if(stationShot){
   if(stationMark!==undefined){
    if(this.combat.build.stationCards?.includes(RETURN_ROUND.id)) (b.returnContacts??=[]).push(t.id);
    if(w.grid)this.settleStationLink(SWITCHYARD.id,b,shot,stationMark,t,muzzle);
    // Pilot Light settles on the discharge's direct primary, never on a contact pierced after it.
    if(w.burn&&stationShot.stationPrimaryId===t.id&&!b.stationFirst)this.settleStationLink(PILOT_LIGHT.id,b,shot,stationMark,t,muzzle);
    const form=handlingOf(this.combat.build,'piercing-rounds');
    if(['rifle','pistol','plasma'].includes(b.request.weaponId)&&this.combat.hasMutation('piercing-rounds')&&
     (form==='b'?t.id===stationMark&&(r.drilled??0)>0:
      b.stationFirst?.id===stationMark&&t.id!==stationMark&&(form==='a'?b.stationFirst.died&&(r.drilled??0)>0:pierceCredit)))
     this.settleStationLink(RETURN_ROUND.id,b,shot,stationMark,t,muzzle);
   }
   b.stationFirst??={id:t.id,died:r.died};
  }
  this.stationEvent({kind:'direct-hit',actor:t.id,at:t,origin:muzzle,from,root:b.hitReceipt??b,damage:r.damage,lethal:r.died});
  // A link can kill the body its own shot landed on, and a corpse neither takes a new mark nor spends the gun swap.
  const survived=!r.died&&this.targets().some(body=>body.id===t.id&&body.health>0);
  if(stationShot)this.stations.direct(this.elapsed*1000,stationShot.swap,stationShot,shot,
   muzzle,t,survived,w.chill,!!this.combat.build.stationCards?.includes(ICE_STITCH.id),{
    targets:()=>this.targets(),visible:(a,b)=>this.hasClearShot(a,b),
    stagger:(_,ms)=>{if(t.resistant||t.immovable||(this.enemies.getSnapshot(t.id)?.stunRemainingMs??0)>=ms)return false;
     this.enemies.stagger(t.id,ms);
     if((this.enemies.getSnapshot(t.id)?.stunRemainingMs??0)<ms)return false;
     this.cardPaid('boon:spotter-sight',t.x,t.y,false,'Staggered mark');return true;},
    resisted:at=>this.cardPaid('boon:spotter-sight',at.x,at.y,false,'Mark resists stagger'),
    strike:(victim,amount)=>{const hit=this.damage(victim.id,amount,undefined,'boon',true,undefined,undefined,'boon:ice-stitch',undefined,false);
     if(hit.died)this.mutations.kill(victim,'secondary');return hit;},
    chill:(victim,stacks)=>this.mutations.applyAbilityStatus(victim,'chill',stacks,undefined,undefined,false),
    // The live bracket (StationMarkers) carries the mark; this is only the moment it lands.
    marked:at=>this.presentation.push({type:'boon',boon:'shield',x:at.x,y:at.y,targetId:at.id,meta:{id:'spotter-sight',form:'a',tier:1}}),
    settled:receipt=>{
     const {origin,endpoint}=receipt, outcome=iceStitchOutcome(receipt.chilled,receipt.recipients.length);
     // The paid strip skips the status-burst budget: its own chill receipts would otherwise drop it.
     this.emit({type:'boon',boon:'frost',x:origin.x,y:origin.y,targetX:endpoint.x,targetY:endpoint.y,shotId:receipt.shotId,victims:receipt.points,meta:{id:'ice-stitch',tier:2,stacks:receipt.recipients.length}});
     this.cardPaid('boon:ice-stitch',origin.x,origin.y,this.combat.protocolTriggers[ICE_STITCH.id]===0,outcome,receipt);
     this.combat.recordProtocolTrigger(ICE_STITCH.id,origin,undefined,Math.atan2(endpoint.y-origin.y,endpoint.x-origin.x),outcome);
    },
   });
  const mark=stationShot&&survived?this.stations.strikeable(this.elapsed*1000,t.id,stationShot):undefined;
  if(mark&&!this.markStrikes.some(strike=>strike.mark===mark))this.markStrikes.push({mark,bullet:b,due:this.elapsed+.15});
 }
 /** Spotter Sight's bonus hits, held until the round that earned them has finished with the bodies behind the mark. */
 private markStrikes:{mark:Mark;bullet:Bullet;due:number}[]=[];
 private settleMarkStrikes(){
  if(!this.markStrikes.length)return;
  const waiting=this.markStrikes;this.markStrikes=[];
  for(const strike of waiting){
   if(this.elapsed<strike.due&&this.bullets.includes(strike.bullet)){this.markStrikes.push(strike);continue;}
   const target=this.targets().find(body=>body.id===strike.mark.id&&body.health>0);
   if(!target||strike.mark.struck)continue;
   const hit=this.damage(target.id,SPOTTER_SIGHT.stats[2].value,undefined,'boon',true,undefined,undefined,'boon:spotter-sight',undefined,false);
   if(hit.damage<=0)continue;
   this.stations.markStruck(this.elapsed*1000,strike.mark);
   this.presentation.push({type:'boon',boon:'impact',x:this.player.x,y:this.player.y,targetX:target.x,targetY:target.y,meta:{id:'spotter-sight',form:'b',tier:2}});
   const fit=paymentSignature(this.expedition.build,'spotter-sight');if(fit)this.paymentHistory.set('spotter-sight',fit);
   if(hit.died){this.stations.markFelled(target.id);this.mutations.kill(target,'secondary');}
  }
 }
 private settleStationLink(id: Exclude<GunneryLinkId,'ice-stitch'>, bullet: Bullet, shot: string,
  mark: number, target: MutationTarget, from: {x:number;y:number}){
  if(!this.combat.build.stationCards?.includes(id))return;
  this.stations.linked(id,this.elapsed*1000,bullet.hitReceipt??bullet,shot,mark,target,from,{
   targets:()=>this.targets(),visible:(a,b)=>this.hasClearShot(a,b),
   stagger:(victim,ms)=>{
    if(victim.resistant||victim.immovable||(this.enemies.getSnapshot(victim.id)?.stunRemainingMs??0)>=ms)return false;
    this.enemies.stagger(victim.id,ms);
    return (this.enemies.getSnapshot(victim.id)?.stunRemainingMs??0)>=ms;
   },
   strike:(victim,amount)=>{
    const hit=this.damage(victim.id,amount,undefined,'boon',true,undefined,undefined,`boon:${id}`,undefined,false);
    if(hit.died)this.mutations.kill(victim,'secondary');return hit;
   },
   ignite:(victim,damage,duration)=>this.mutations.stationIgnite(victim,damage,duration,shot),
   shock:(victim,duration)=>{
    const before=this.mutations.statuses(victim.id).shocked;
    this.mutations.applyAbilityStatus(victim,'shock',duration,undefined,undefined,false);
    return !before&&this.mutations.statuses(victim.id).shocked;
   },
   launch:(victim,velocity)=>this.mutations.launchAbility(victim,velocity.x,velocity.y),
   heavyStagger:(victim,ms)=>this.mutations.heavyStagger(victim,ms),
   returnContacts:bullet.returnContacts,
   emptyReturn:(origin,endpoint)=>this.presentation.push({type:'boon',boon:'impact',quietTracer:true,
    x:origin.x,y:origin.y,targetX:endpoint.x,targetY:endpoint.y,shotId:shot,meta:{id:'return-round',tier:1}}),
   settled:receipt=>{
    const {origin,endpoint,outcome}=receipt;
    if(id===SWITCHYARD.id){
     // Each branch draws to where its recipient stood when paid, even when the branch killed it.
     receipt.recipients.forEach((recipient,index)=>{
      const at=receipt.points?.[index]??this.enemies.getSnapshot(recipient);
      if(at)this.presentation.push({type:'boon',boon:'arc',x:origin.x,y:origin.y,targetX:at.x,targetY:at.y,shotId:shot,meta:{id:'switchyard',tier:2,stacks:receipt.recipients.length}});
     });
    }else if(id===PILOT_LIGHT.id){
     this.presentation.push({type:'boon',boon:'burn',x:origin.x,y:origin.y,targetX:endpoint.x,targetY:endpoint.y,shotId:shot,victims:receipt.points,meta:{id:'pilot-light',tier:2,stacks:receipt.recipients.length}});
    }else if(id===RETURN_ROUND.id){
     const returnAccent=outcome==='Rebounded into mark'?receipt.points?.[0]:undefined;
     this.presentation.push({type:'boon',boon:'impact',quietTracer:true,x:origin.x,y:origin.y,
      targetX:endpoint.x,targetY:endpoint.y,shotId:shot,returnAccent,victims:receipt.points,meta:{id:'return-round',tier:2,stacks:receipt.recipients.length}});
     for(const at of receipt.points??[])this.presentation.push({type:'boon',boon:'impact',x:at.x,y:at.y,shotId:shot,meta:{id:'return-round',tier:1}});
    }else this.presentation.push({type:'boon',boon:'impact',x:origin.x,y:origin.y,targetX:endpoint.x,targetY:endpoint.y,shotId:shot,meta:{id,tier:2,stacks:receipt.recipients.length}});
    const noticeAt=id===RETURN_ROUND.id?receipt.points?.[0]??origin:origin;
    this.cardPaid(`boon:${id}`,noticeAt.x,noticeAt.y,!this.combat.protocolTriggers[id],outcome,receipt);
    this.combat.recordProtocolTrigger(id,noticeAt,undefined,Math.atan2(endpoint.y-origin.y,endpoint.x-origin.x),outcome);
   },
  });
 }
 private projectileDamage(b:Bullet){
  const power=b.bulwarkBoosted?1+boonStat(this.combat.build,'reinforced-bulwark','bonus')/100:1;
  return b.request.damage*power;
 }
 /** Decide once at the front body, before stripping its plate. Carry and Original
  * replace a native pass, so a piercing bolt can never earn a third contact. */
 private nativeRearPower(weapon:WeaponId,t:MutationTarget){
  return weapon==='plasma'&&t.id>0&&this.enemies.getSnapshot(t.id)?.armor===0?PLASMA_RETAINED_DAMAGE:0;
 }
 private rearHit(b:Bullet,native:number,killed:boolean):RearHit|undefined{
  const carry=killed?this.support.carryBonus(b.hitReceipt?.support):0;
  // Deadeye already reaches the second body. Only credit the boon for
  // damage above the precision round it replaced.
  const baseline=b.request.weaponId==='pistol'&&b.request.precision&&this.combat.specialization==='pistol'?1:native;
  if(carry)return {kind:'carry',scale:1+carry,native:baseline};
  if(b.request.pierceBonus)return {kind:'rounds',scale:1+b.request.pierceBonus,native:baseline};
  if(native)return {kind:'plasma',scale:native,native};
  if(b.request.weaponId!=='plasma'&&b.tracker.remainingPenetration)return {kind:'modifier',scale:1,native:1};
 }
 private weaponImpactDamage({weaponId,precision}:Pick<ProjectileRequest,'weaponId'|'precision'>, id:number,damage:number,allowFinisher=true){
  if(!damage||weaponId!=='pistol'&&weaponId!=='plasma'&&weaponId!=='rifle')return damage;
  const enemy=this.enemies.getSnapshot(id);
  switch(weaponId){
   case 'rifle': {
    if(!enemy?.armor)return damage;
    const plate=Math.min(enemy.armor,damage*.42);
    return plate+damage*(1-plate/(damage*.42));
   }
   case 'pistol': {
    const recovering=this.punishableEnemy(enemy);
    const finishing=allowFinisher&&recovering&&enemy&&enemy.armor===0&&enemy.health<=damage*2;
    return damage*(finishing?2:precision?1.85:1);
   }
   case 'plasma': {
    const plate=Math.min(enemy?.armor??0,damage*4);
    // Extra plate damage never transfers into health on the breaking hit.
    return plate + damage*.8*(1-plate/(damage*4));
   }
  }
 }
 private rocketArmed(b:Bullet){
  return Math.hypot(b.x-b.sourceX!,b.y-b.sourceY!)>=ROCKET_ARM_DISTANCE;
 }
 private pullGravityGrenade(b:Bullet,form:'a'|'b'){
  const n=(key:string)=>handlingNumber(this.combat.build,'implosion-grenade',key)!;
  const ux=-Math.cos(b.request.angle),uy=-Math.sin(b.request.angle);
  const distance=(t:{x:number;y:number})=>Math.hypot(t.x-b.x,t.y-b.y);
  let moved=0,included=0,anchor:{x:number;y:number}|undefined,entrant:typeof anchor;
  for(const t of this.targets().slice().sort((a,c)=>distance(a)-distance(c)||a.id-c.id)){
   if(t.id<=0||t.health<=0||t.immovable||t.resistant||t.arrivalProtected||!hasClearExpeditionShot(this.geometry,b,t,b.supportingCover))continue;
   const dx=t.x-b.x,dy=t.y-b.y,d=distance(t);
   if(d<=28)continue;
   if(form==='a'){if(d>n('pullRadius'))continue;}
   else {
    const forward=dx*ux+dy*uy;
    if(forward<0||forward>n('laneLength')||Math.abs(dx*uy-dy*ux)>n('laneHalfWidth'))continue;
   }
   const pull=Math.min(d-24,n('pullCap'));
   this.enemies.moveBy(t.id,-dx/d*pull,-dy/d*pull);
   const after=this.enemies.getSnapshot(t.id);
   if(after&&distance(after)<d){
    moved++;anchor??=after;
    if(form==='a'){this.enemies.stagger(t.id,n('stagger'));}
    else {const launch=n('launch');if(launch>0)this.mutations.launchAbility(after,-dx/d*launch,-dy/d*launch,undefined,'implosion-grenade');}
    if(d>b.request.splashRadius+t.radius&&distance(after)<b.request.splashRadius+t.radius&&hasClearExpeditionShot(this.geometry,b,after,b.supportingCover)){included++;entrant??=after;}
    if(moved===1)this.presentation.push({type:'boon',boon:'impact',x:b.x,y:b.y,targetX:after.x,targetY:after.y,meta:buildBoonMeta(this.combat.build,'implosion-grenade',{form,tier:2})});
   }
  }
  const at=entrant??anchor;
  if(at){this.runStats.recordDiagProc('boon:implosion-grenade');this.cardPaid('boon:implosion-grenade',at.x,at.y,false,included?`Pulled ${included} into blast`:`Pulled ${moved}`);}
  return moved;
 }

 private blast(b:Bullet,directHit?:number,crossfireContact?:(target:MutationTarget,shot:string)=>void){
  if(b.kind==='player'){
   if(!this.rocketArmed(b)){
    const dir={x:Math.cos(b.request.angle),y:Math.sin(b.request.angle)};
    const hitNormal={x:-dir.x,y:-dir.y};
    if(directHit!==undefined&&directHit>0)this.enemies.moveBy(directHit,dir.x*18,dir.y*18,false);
    const hitEnemy=directHit!==undefined?this.enemies.getSnapshot(directHit):undefined;
    this.presentation.push({
     type:'hit',x:b.x,y:b.y,angle:b.request.angle,weapon:'rocket',contact:'blocked',rocketUnarmed:true,
     hitNormal,sourceX:b.sourceX,sourceY:b.sourceY,
     ...(directHit!==undefined?{targetId:directHit}:{}),
     ...(hitEnemy?{family:hitEnemy.type,elite:hitEnemy.elite,guardian:hitEnemy.champion,pod:hitEnemy.pod}:{}),
     ...(directHit!==undefined&&directHit>0?{knockbackApplied:{x:dir.x*18,y:dir.y*18}}:{}),
    });
    return;
   }
  }
  const implosion=b.kind==='grenade'&&this.combat.hasMutation('implosion-grenade');
  const gravityForm=implosion?handlingOf(this.combat.build,'implosion-grenade'):undefined;
  let gravityMoved=0;
  if(gravityForm)gravityMoved=this.pullGravityGrenade(b,gravityForm);
  else if(implosion){
   for(const t of this.targets()){
    if(t.id<=0||t.immovable||t.resistant||Math.hypot(t.x-b.x,t.y-b.y)>boonStat(this.combat.build,'implosion-grenade','radius')||!hasClearExpeditionShot(this.geometry,b,t,b.supportingCover))continue;
    const dx=b.x-t.x,dy=b.y-t.y,dist=Math.hypot(dx,dy);
    if(dist>28){const pull=Math.min(dist-24,65);this.shoveEnemy(t.id,dx/dist*pull,dy/dist*pull);gravityMoved++;}
   }
  }
  if(implosion){
   const gRadius=gravityForm==='a'?handlingNumber(this.combat.build,'implosion-grenade','pullRadius')!:gravityForm==='b'?handlingNumber(this.combat.build,'implosion-grenade','laneLength')!:boonStat(this.combat.build,'implosion-grenade','radius');
   this.presentation.push({type:'boon',boon:'blast',x:b.x,y:b.y,radius:gRadius,angle:b.request.angle,durationMs:520,meta:buildBoonMeta(this.combat.build,'implosion-grenade',{form:gravityForm,tier:2,stacks:gravityMoved})});
  }
  const distanceToBlast=Math.hypot(this.player.x-b.x,this.player.y-b.y);
  if(distanceToBlast<b.request.splashRadius&&hasClearExpeditionShot(this.geometry,b,this.player,b.supportingCover)){
   this.hurt(calculateSplashDamage(b.kind==='grenade'?36:72,distanceToBlast,b.request.splashRadius),
    {x:b.x,y:b.y,radius:b.request.splashRadius},{source:'self-blast'});
  }
  const targets=this.targets().filter(t=>Math.hypot(t.x-b.x,t.y-b.y)<=b.request.splashRadius+this.visualRadiusFor(t)&&hasClearExpeditionShot(this.geometry,b,t,b.supportingCover));
  const burnDamage=this.abilities.ignitingShots?abilityStat('meltdown','burn',this.combat.potency(abilityKey('meltdown'))):undefined;
  let rocketHits=0,grenadeKills=0;
  const incoming={x:Math.cos(b.request.angle),y:Math.sin(b.request.angle)};
  const pincer=b.kind==='player'&&targets.filter(t=>this.enemies.getSnapshot(t.id)?.role==='flanker').length>=2;
  const elements=new Set<'ice'|'poison'|'fire'>();for(const t of targets){const s=this.mutations.statuses(t.id);if(s.chilled||s.frozen)elements.add('ice');if(s.poisoned)elements.add('poison');if(s.burning)elements.add('fire');}this.presentation.push({type:'explosion',x:b.x,y:b.y,angle:b.request.angle,radius:b.request.splashRadius,weapon:b.kind==='player'?b.request.weaponId:undefined,...(b.kind==='grenade'?{grenade:true as const}:{}),elements:[...elements],...(b.request.spec?{spec:b.request.spec}:{}),...(implosion?{meta:buildBoonMeta(this.combat.build,'implosion-grenade',{form:gravityForm,tier:2})}:{})});const cause={chainId:b.request.mutationShotId??this.combat.nextMutationEventId('blast'),depth:0};for(const t of targets){const distance=Math.hypot(t.x-b.x,t.y-b.y);const enemy=b.kind==='player'?this.enemies.getSnapshot(t.id):null;
   const edgeDistance=Math.max(0,distance-this.visualRadiusFor(t));
   const coreHit=b.kind==='player'&&(t.id===directHit||edgeDistance<=28);
   let multiplier=1;
   if(b.kind==='player'){
    if(enemy?.pod||enemy?.broodRemainingMs)multiplier=1.2;
    else if(pincer&&enemy?.role==='flanker')multiplier=1.1;
    else if(!coreHit)multiplier=enemy?.type==='crawler'?.42:.7;
   }
   const knock=implosion?0:b.request.knockback;
   const phase=b.hitReceipt?.support?this.supportPhase(t.id):undefined;const directContact=b.kind==='player'&&t.id===directHit;const station=directContact?this.stationWitness(b,t):undefined;const entryBurn=directContact&&handlingOf(this.combat.build,'combustion')==='b'&&this.mutations.statuses(t.id).burning;const gravityDmgMult=gravityForm?1+handlingNumber(this.combat.build,'implosion-grenade','bonus')!*this.combat.potency('implosion-grenade')/100:1;const blastDamage=this.projectileDamage(b)*multiplier*gravityDmgMult;const blastDistance=coreHit?0:edgeDistance;const n=calculateSplashDamage(blastDamage,blastDistance,b.request.splashRadius);const hasRush=!!(b.request.bullRushBonus||b.request.bullRushFlat);const rushFlatShare=b.request.bullRushFlat&&b.request.damage>0?blastDamage*(b.request.bullRushFlat/b.request.damage):0;const unboosted=hasRush?calculateSplashDamage((blastDamage-rushFlatShare)/(1+(b.request.bullRushBonus??0)),blastDistance,b.request.splashRadius):gravityForm&&gravityDmgMult>1?calculateSplashDamage(blastDamage/gravityDmgMult,blastDistance,b.request.splashRadius):undefined;const bonusCard=gravityForm&&gravityDmgMult>1?'boon:implosion-grenade' as const:undefined;if(burnDamage!==undefined)this.applyRigStatus(t,'burn',1,burnDamage,undefined,'pyro');
   const outward=directContact||!distance?incoming:{x:(t.x-b.x)/distance,y:(t.y-b.y)/distance};
   const blastFalloff=b.request.splashRadius>0?Math.max(0,Math.min(1,1-blastDistance/b.request.splashRadius)):1;
   const r=this.damage(t.id,n,{x:outward.x*knock,y:outward.y*knock},'weapon',true,b.kind==='player'?b.request.weaponId:undefined,b,undefined,unboosted,undefined,undefined,bonusCard,{angle:Math.atan2(outward.y,outward.x),hitNormal:{x:-outward.x,y:-outward.y},blastFalloff,sourceX:b.x,sourceY:b.y,...(b.kind==='grenade'?{grenade:true as const}:{})});if(r.applied){
    // The confirmed direct rocket primary reaches Spotter Sight and the Gunnery links like any direct hit.
    if(station)this.stationContact(b,t,r,cause.chainId,station,{x:b.sourceX??b.x,y:b.sourceY??b.y},{x:b.x,y:b.y},false);
    if(b.kind==='player'&&++rocketHits===2)this.completeWeaponLesson(2);if(b.hitReceipt&&!b.hitReceipt.hit){b.hitReceipt.hit=true;this.runStats.recordShotHit();}this.mutations.hit(cause.chainId,b.request.weaponId,t,outward,b.request.primed,Boolean(b.request.bullRush||b.bulwarkBoosted),b.request.knockback,directContact,b.kind==='player',incoming,entryBurn&&r.damage>0?{entryBurn,distance:Math.hypot(t.x-this.player.x,t.y-this.player.y)}:undefined,directContact&&handlingOf(this.combat.build,'fragmentation')?incoming:undefined);
    if(b.kind==='player'&&r.damage>0)this.mutations.weaponImpact(cause.chainId,'rocket',t,outward,r,{blastScale:coreHit?1:n/blastDamage});
     if(directContact&&r.damage>0){const prevSwap=this.lastHitSwap.get(t.id);const swapped=prevSwap!==undefined&&prevSwap!==this.combat.weaponSwapRevision;this.lastHitSwap.set(t.id,this.combat.weaponSwapRevision);this.mutations.evolution.directHit(t,swapped);this.support.contact(b.hitReceipt?.support,t,b,r.died,phase,0);crossfireContact?.(t,cause.chainId);}if(r.died){this.mutations.kill(t,'direct',cause);if(b.kind==='grenade')grenadeKills++;}}}
  if(b.kind==='player')this.mutations.evolution.rocket(b,b.request);
  if(implosion&&grenadeKills>=boonStat(this.combat.build,'implosion-grenade','kills')&&this.grenadeRefunds<boonStat(this.combat.build,'implosion-grenade','refunds')&&this.combat.addGrenades(1)){this.grenadeRefunds++;this.runStats.recordDiagProc('boon:implosion-grenade');if(gravityForm)this.cardPaid('boon:implosion-grenade',this.player.x,this.player.y,false,'Grenade refunded');this.presentation.push({type:'boon',boon:'charge',x:this.player.x,y:this.player.y,meta:buildBoonMeta(this.combat.build,'implosion-grenade',{form:gravityForm,tier:2})});}}
 /** Static preview and moving-target projectile sweeps share entry and cover checks. */
 private shotContactEntry(from:Point,next:Point,_target:Point,
  start:Point,end:Point,origin:Point,radius:number,shotRadius:number,impact:{x:number;y:number}){
  const entry=sweptCircle(start,end,origin,radius);
  if(entry===null)return null;
  impact.x=from.x+(next.x-from.x)*entry;impact.y=from.y+(next.y-from.y)*entry;
  if(!hasClearExpeditionShot(this.geometry,from,impact))return null;
  return canTraverseExpedition(airspace(this.geometry),from,impact,shotRadius)?entry:null;
 }

 /** Relative sweep against a short motion projection, shared by both forecasts. */
 private gunneryContacts(from:Point,targets:readonly MutationTarget[],shot:Pick<ProjectileRequest,'angle'|'radius'|'speed'>,
  length:number, shotRadii:ReadonlyMap<number,number>, skip?:(id:number)=>boolean, moving=false){
  const next={x:from.x+Math.cos(shot.angle)*length,y:from.y+Math.sin(shot.angle)*length},impact={x:0,y:0};
  return targets.flatMap(t=>{
   if(t.health<=0||skip?.(t.id))return [];
   const radius=(shotRadii.get(t.id)??t.radius)+shot.radius;
   const projected=moving?this.gunneryPosition(t,length/shot.speed*1000,true):t;
   const relativeEnd={x:next.x-(projected.x-t.x),y:next.y-(projected.y-t.y)};
   const entry=this.shotContactEntry(from,next,t,from,relativeEnd,t,radius,shot.radius,impact);
   if(entry===null||this.relayShutter&&segmentIntersectsRect(from,impact,this.relayShutter))return [];
   return [{id:t.id,entry}];
  }).sort((a,b)=>a.entry-b.entry);
 }

 /** Nearest reachable contacts, with the same deterministic tie break for
  * keyboard and simulation. The desktop can skip offscreen contacts. */
 *assistedTargets(){
  const targets=this.targets(), player=this.player;
  const range=this.condition?.id==='dark'?CONDITION_LIGHT_RADIUS:720;
  const distance=(t:Point)=>(t.x-player.x)**2+(t.y-player.y)**2;
  const candidates=targets.filter(t=>t.health>0&&!t.arrivalProtected&&distance(t)<range*range);
  candidates.sort((a,b)=>distance(a)-distance(b)||a.id-b.id);
  const weapon=WEAPONS[this.combat.snapshot.weaponId];
  const drill=this.dodgeDrill;
  let radii:ReadonlyMap<number,number>|undefined;
  for(const t of candidates){
   if(this.isShutterProtected(t.id)||t.id===-1&&!this.boss.snapshot.vulnerable)continue;
   if(drill?.id===t.id&&(!drill.evaded||this.enemies.getSnapshot(t.id)?.meleePhase!=='recovery'))continue;
   // Trace the center line before spread. A protected body can intercept fire
   // even though it is not itself eligible for a lock.
   const length=Math.sqrt(distance(t));
   const shot={angle:Math.atan2(t.y-player.y,t.x-player.x),speed:weapon.projectileSpeed,radius:weapon.projectileRadius};
   radii??=this.gunneryShotRadii();
   const first=this.gunneryContacts(player,targets,shot,length,radii)[0];
   if(first?.id===t.id&&(!weapon.splashRadius||first.entry*length>=ROCKET_ARM_DISTANCE))yield t;
  }
 }

 private gunneryShotRadii(){
  return new Map(this.enemies.snapshot.enemies.map(e=>[e.id,enemyShotRadius(e.type,e.elite,e.radius,e.champion,{pod:e.pod,fodder:e.fodder})]));
 }

 /**
  * Read only: warned hatch arrivals that will be standing on a round's path, ahead of its target, while it is
  * still in the air. Uses the spawn tick and the same placement search as `spawn`, without spawning anything.
  */
 private gunneryArrivals(shot:Pick<ProjectileRequest,'angle'|'radius'|'speed'>,targetMs:number){
  if(!this.pending.length)return 0;
  const from=this.player,ux=Math.cos(shot.angle),uy=Math.sin(shot.angle),step=1000/60;
  const tick=(ms:number)=>Math.ceil(ms/step-1e-6);
  let ahead=0;
  for(const p of this.pending){
   if(p.options?.podOrigin||p.grilleEscort&&this.recoveryGrilleState?.state==='waiting'||
    p.consoleHold&&this.elapsed<this.consoleRelease||(p.clutchHoldUntil??0)>this.elapsed)continue;
   // The request spawns after that update's bullets have moved, so only a later update can strike it.
   const present=Math.max(1,tick(p.delay/this.abilities.hostileTimeScale))+1;
   if(present>tick(targetMs))continue;
   const radius=guardianRadius(p.guardian,enemyBodyRadius(p.type,p.elite));
   const reach=enemyShotRadius(p.type,p.elite,radius,p.guardian,{pod:p.options?.pod,fodder:p.options?.fodder})+shot.radius;
   const at=this.arrivalPoint(p,radius);
   if(!at)continue;
   const x=at.x-from.x,y=at.y-from.y,along=x*ux+y*uy,side=Math.abs(x*uy-y*ux);
   if(side>reach)continue;
   const chord=Math.sqrt(reach*reach-side*side);
   const enters=Math.max(0,along-chord)/shot.speed*1000,leaves=(along+chord)/shot.speed*1000;
   if(along+chord<0||tick(leaves)<present||enters>=targetMs||!hasClearExpeditionShot(this.geometry,from,at))continue;
   ahead++;
  }
  return ahead;
 }

 private arrivalPoint(p:{x:number;y:number;guardian?:'warden'|'matron';options?:EnemySpawnOptions},radius:number){
  const clearance=radius+this.player.radius+(p.options?.pod||p.options?.closeIngress?0:p.options?.lesson||p.guardian==='warden'?20:80);
  const ingress=this.ingressFor(radius);
  for(let i=0;i<25;i++){
   const point=ingressCandidate(p.x,p.y,i);
   if(Math.hypot(point.x-this.player.x,point.y-this.player.y)<=clearance||!canOccupyExpedition(this.geometry,point,radius)||
    !ingress.reachable(point,radius))continue;
   return this.shovedArrival(point,radius);
  }
 }

 /** Bodies already standing on a hatch shove the newcomer clear within its first update: one pass of the crowd solver, on copies. */
 private shovedArrival(point:{x:number;y:number},radius:number){
  let {x,y}=point;
  const near=this.enemies.snapshot.enemies.filter(other=>!this.mutations.isLaunched(other.id)&&
   Math.hypot(other.x-x,other.y-y)<radius+other.radius+48).map(other=>({x:other.x,y:other.y,radius:other.radius}));
  for(let pass=0;pass<6&&near.length;pass++){
   let cx=0,cy=0;
   for(const other of near){
    const dx=x-other.x,dy=y-other.y,gap=Math.hypot(dx,dy),overlap=radius+other.radius+.5-gap;
    if(overlap<=.05||!gap)continue;
    const half=(overlap-.05)*.5,ux=dx/gap,uy=dy/gap,yielded=Math.min(.9,8/half)*half;
    cx+=ux*half;cy+=uy*half;other.x-=ux*yielded;other.y-=uy*yielded;
   }
   const length=Math.hypot(cx,cy);
   if(length<.01)break;
   const scale=Math.min(.9,8/length);x+=cx*scale;y+=cy*scale;
  }
  return {x,y};
 }

 /** Centre aim at a snapshot target. Never used by a real projectile or settlement. */
 private gunneryShot(target:MutationTarget,targets:readonly MutationTarget[],moving=false){
  const from=this.player, range=Math.hypot(target.x-from.x,target.y-from.y);
  const angle=Math.atan2(target.y-from.y,target.x-from.x);
  const shotRadii=this.gunneryShotRadii();
  const contacts:{id:number;frame:number;pellet:number;entry:number;ms:number}[]=[];
  const paths=this.combat.shotPaths(angle),weaponId=this.combat.snapshot.weaponId;
  const carry=this.support.canCarry(weaponId);
  for(const [pellet,shot] of paths.entries()){
   const length=Math.min(shot.speed*2,range+target.radius+shot.radius);
   const ordered=this.gunneryContacts(from,targets,shot,length,shotRadii,undefined,moving);
   let limit=shot.penetration;
   if(ordered.length>1&&(limit>1||carry)){
    const front=targets.find(t=>t.id===ordered[0].id)!;
    const canPass=weaponId==='plasma'?shot.pierceBonus||this.nativeRearPower(weaponId,front):limit>1;
    const frontMs=Math.ceil(ordered[0].entry*length/shot.speed*60)*1000/60;
    const earned=carry&&this.gunneryLethal(front,weaponId,this.combat.baseProjectileDamage,frontMs,this.combat.pistolPrecisionReady);
    limit=this.support.attackable(front)&&(canPass||earned)?2:1;
   }
   for(const hit of ordered.slice(0,limit)){
    const distance=hit.entry*length,ms=distance/shot.speed*1000;
    if(!shot.splashRadius||distance>=ROCKET_ARM_DISTANCE)
     contacts.push({...hit,pellet,ms,frame:Math.ceil(ms*.06)});
   }
  }
  contacts.sort((a,b)=>a.frame-b.frame||a.pellet-b.pellet||a.entry-b.entry);
  const first=contacts.find(t=>t.id===target.id);
  const lethal=!!first&&contacts[0]?.id===target.id&&
   this.gunneryLethal(target,weaponId,this.combat.baseProjectileDamage,first.frame*1000/60,this.combat.pistolPrecisionReady);
  // Statuses are read in the fixed update that lands the round, not at the continuous flight time.
  // A shot released inside an update has already spent that update's status clock.
  const dueMs=first?Math.max(1,Math.ceil(first.ms*.06-1e-6))*1000/60-this.gunneryReleaseStep:Infinity;
  // A spread has other pellets to carry the contact; only a single round can be taken away outright.
  const arrivals=first&&paths.length===1?this.gunneryArrivals(paths[0],first.ms):0;
  const live=arrivals?contacts.indexOf(first!):0;
  // A body squarely where it stands now that the round would meet before the moving contact. One further
  // along does not count: a target walking in is met in front of it.
  const solid=moving?new Map([...shotRadii].map(([id,radius])=>[id,radius-GUNNERY_GRAZE])):shotRadii;
  const obstructed=moving&&!!first&&paths.some(shot=>{
   const length=Math.min(shot.speed*2,range+target.radius+shot.radius);
   const others=targets.filter(other=>other.id!==target.id);
   const squarely=new Set(this.gunneryContacts(from,others,shot,length,solid).map(contact=>contact.id));
   const hit=this.gunneryContacts(from,others,shot,length,shotRadii).find(contact=>squarely.has(contact.id));
   return !!hit&&hit.entry*length/shot.speed*1000<first.ms;
  });
  const felled=first?this.gunneryFelled(contacts.slice(0,contacts.indexOf(first)),targets,weaponId):[];
  return {reaches:!!first,primary:contacts[0]?.id===target.id,contactMs:first?.ms??Infinity,dueMs,lethal,obstructed,felled,
   contested:arrivals>0,blocked:arrivals>0&&live+arrivals>=paths[0].penetration};
 }

 /** Bodies that a discharge's own earlier contacts, pellet by pellet, kill before its later ones land. */
 private gunneryFelled(earlier:readonly {id:number;frame:number}[],targets:readonly MutationTarget[],weaponId:WeaponId){
  const dealt=new Map<number,number>(),felled:number[]=[];
  for(const hit of earlier){
   const body=targets.find(t=>t.id===hit.id);
   if(!body||felled.includes(hit.id))continue;
   const total=(dealt.get(hit.id)??0)+
    this.gunneryDamage(body,weaponId,this.combat.baseProjectileDamage,hit.frame*1000/60,this.combat.pistolPrecisionReady);
   dealt.set(hit.id,total);
   if(total>=body.health)felled.push(hit.id);
  }
  return felled;
 }

 /** Short straight-line extrapolation for the receipt geometry, never for native contact. */
 private gunneryPosition(target:MutationTarget,ms:number,observeMotion=false):MutationTarget{
  if(ms<=0||target.immovable)return target;
  const launched=observeMotion&&this.mutations.projectedLaunchTravel(target,ms,1000/60);
  if(launched){
   const next={x:target.x+launched.x,y:target.y+launched.y};
   return {...target,...clipExpeditionLane(this.geometry,target,next,target.radius).point};
  }
  const enemy=this.enemies.getSnapshot(target.id);
  if(!enemy||enemy.stunRemainingMs)return target;
  const seconds=ms/1000*this.abilities.hostileTimeScale;
  let dx=enemy.velocityX*seconds,dy=enemy.velocityY*seconds;
  // Actual movement also includes crowd and terrain adjustments. Use the last
  // completed sweep when available, rather than treating steering as displacement.
  const prior=observeMotion&&this.previousTargetSample?.revision===this.roomRevision&&
   this.elapsed-this.previousTargetSample.at<=.05 ? this.previousTargetPositions.get(target.id) : undefined;
  if(prior){
   const mx=target.x-prior.x,my=target.y-prior.y, distance=Math.hypot(mx,my);
   const ratio=ms/this.previousTargetSample!.ms;
   if(distance>.15&&distance<=this.previousTargetSample!.ms) {dx=mx*ratio;dy=my*ratio;}
  }
  if(!dx&&!dy)return target;
  const next={x:target.x+dx,y:target.y+dy};
  if(observeMotion)return {...target,...clipExpeditionLane(this.geometry,target,next,target.radius).point};
  return canTraverseExpedition(this.geometry,target,next,target.radius)?{...target,...next}:target;
 }

 /** A lower bound for a direct, unarmored contact. A stagger must persist through the contact tick. */
 private gunneryDamage(target:MutationTarget,weaponId:WeaponId,damage:number,contactMs:number,precision=false){
  const enemy=this.enemies.getSnapshot(target.id);
  if(!enemy||enemy.armor)return 0;
  const recovering=(enemy.stunRemainingMs??0)>contactMs||
   enemy.exposedMs>contactMs;
  const scale=this.activeHazard==='misfire'?DRAFT_TUNING.hazard.weaponDamage:1;
  return this.weaponImpactDamage({weaponId,precision},target.id,damage,recovering)*scale;
 }

 private gunneryLethal(target:MutationTarget,weaponId:WeaponId,damage:number,contactMs:number,precision=false){
  const dealt=this.gunneryDamage(target,weaponId,damage,contactMs,precision);
  return dealt>0&&target.health<=dealt;
 }

 private gunneryIncoming(target:MutationTarget,targets:readonly MutationTarget[],beforeMs:number,
  accepts:(ms:number,from:Point,root:object,primary:boolean,lethal:boolean,revision:number,felled:boolean)=>boolean,moving=false){
  if(!this.bullets.length)return false;
  const shotRadii=this.gunneryShotRadii();
  return this.bullets.some(b=>{
   const shot=b.request,root=b.hitReceipt;
   if(b.kind!=='player'||!root||shot.splashRadius||!b.tracker.remainingPenetration||b.tracker.hasHit(target.id)||
    b.sourceX===undefined||b.sourceY===undefined)return false;
   const lastTick=Math.ceil(beforeMs/(1000/60)-1e-9)*(1000/60);
   const length=shot.speed*Math.min(b.life,(moving?lastTick:beforeMs)/1000);
   if(length<=0)return false;
   // Only reserve a stable, unobstructed first contact. Do not speculate about piercing or rockets.
   const hit=this.gunneryContacts(b,targets,shot,length,shotRadii,id=>b.tracker.hasHit(id),moving)[0];
   if(hit?.id!==target.id)return false;
   const eta=hit.entry*length/shot.speed*1000;
   const dealt=this.gunneryDamage(target,shot.weaponId,this.projectileDamage(b)*(b.rear?.scale??1),Math.ceil(eta*.06)*1000/60,shot.precision);
   const lethal=dealt>0&&target.health<=dealt;
   // Links settle before Spotter Sight's bonus hit, so only a later shot finds the mark already felled by it.
   const felled=lethal||dealt>0&&target.health<=dealt+(this.stations.strikeable(this.elapsed*1000+eta,target.id,root)?SPOTTER_SIGHT.stats[2].value:0);
   return accepts(eta,{x:b.sourceX,y:b.sourceY},root,root.stationPrimaryId===undefined,lethal,root.swap,felled);
  });
 }

 private updateBullets(dt:number,previousTargets:Map<number,{x:number;y:number}>=new Map(),hostileScale=this.abilities.hostileTimeScale){
  const shotRadii=this.shotRadii;
  shotRadii.clear();
  for(const enemy of this.enemies.snapshot.enemies){
   shotRadii.set(enemy.id,enemyShotRadius(enemy.type,enemy.elite,enemy.radius,enemy.champion,{pod:enemy.pod,fodder:enemy.fodder}));
  }
  const contacts: {t:MutationTarget;entry:number}[]=[];
  let scatter:Map<string,GameEffect>|undefined;
  let pelletKnockback:Map<string,number>|undefined;
  const pellets:{order:number;args:Parameters<SupportHandling['contact']>}[]=[];
  const crossfire=handlingOf(this.combat.build,'crossfire')?new Map<ShotReceipt,CrossfireContact>():undefined;
  const shotRelay=handlingOf(this.combat.build,'ball-lightning')==='a';
  const noteCrossfire=(b:Bullet,target:MutationTarget,shot:string,at:number)=>{
   const receipt=b.hitReceipt;
   if(!crossfire||!receipt||receipt.crossfireUsed)return;
   const earlier=crossfire.get(receipt);
   if(!earlier||at<earlier.at||at===earlier.at&&target.id<earlier.target.id)
    crossfire.set(receipt,{shot,target,weapon:b.request.weaponId,swap:receipt.swap,at});
  };
  const start={x:0,y:0},end={x:0,y:0},origin={x:0,y:0},impact={x:0,y:0};
  for(const b of [...this.bullets]){if(this.status!=='playing')break;if((b.previewAt??0)>this.elapsed)continue;
   if(b.rear?.kind==='carry'&&!this.support.carryBonus(b.hitReceipt?.support)){
    // A refit can revoke the earned continuation while a bolt is in flight.
    if(!b.rear.native){const index=this.bullets.indexOf(b);if(index>=0)this.bullets.splice(index,1);continue;}
    b.rear={kind:b.request.weaponId==='plasma'?'plasma':'modifier',scale:b.rear.native,native:b.rear.native};
   }
   const bulletDt=dt*(b.kind==='hazard'?hostileScale:1);const travelDt=b.kind==='grenade'?Math.min(b.life,bulletDt):bulletDt;b.life-=bulletDt;const dx=Math.cos(b.request.angle)*b.request.speed*travelDt,dy=Math.sin(b.request.angle)*b.request.speed*travelDt;const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/7));let done=false;for(let i=0;i<steps&&!done;i++){
   const from={x:b.x,y:b.y},next={x:b.x+dx/steps,y:b.y+dy/steps};const barrierBlocked=b.kind==='hazard'&&!b.preview&&this.abilities.interceptProjectile(from,next,b.request.radius,b.request.damage);if(barrierBlocked){done=true;break;}if(b.kind==='player'){if(!b.bulwarkBoosted&&this.combat.hasMutation('reinforced-bulwark')&&this.abilities.crossesBarrier(from,next))b.bulwarkBoosted=true;if(!shotRelay)this.mutations.checkShotSegment(from,next);}// Lobbed grenades clear the rack panel. Direct rounds stop from either side.
   const shutter=b.kind!=='grenade'&&this.relayShutter;
   const opened=b.kind==='player'&&this.rackShutter?.broken&&this.relayShutterFrame;
   if(opened&&this.rackShutter&&segmentIntersectsRect(from,next,opened))this.rackShutter.shotThrough=true;
   if(shutter&&segmentIntersectsRect(from,next,shutter)){
    const c=this.shutterContact(from,next,shutter,b.request.radius);
    this.presentation.push({type:'hit',x:c.x,y:c.y,angle:b.request.angle,weapon:b.request.weaponId,shotId:b.request.mutationShotId,contact:'wall',wall:c.normal,hitNormal:c.normal,sourceX:b.sourceX,sourceY:b.sourceY});
    done=true;break;
   }
   // The parabola is concave, so its lower endpoint bounds this whole substep.
   let clearanceM=0;
   if(b.kind==='grenade'){
    const remaining=Math.max(0,b.life)+travelDt*(steps-i)/steps;
    clearanceM=Math.min(grenadeHeight(remaining),grenadeHeight(remaining-travelDt/steps))-.1;
   }
   const wallBlocked=!canTraverseExpedition(airspace(this.geometry),from,next,b.request.radius,clearanceM);if(wallBlocked&&b.kind!=='player'){
    if(b.preview&&this.coverPreview){
     this.coverPreview.impactUntil=this.elapsed+1.3;
     this.presentation.push({type:'hit',x:this.coverPreview.x,y:this.coverPreview.y,durationMs:1300,contact:'blocked'});
    }
    const lesson=this.coverLesson;
    const r=b.request.radius;
    if(b.kind==='hazard'&&lesson&&!lesson.learned&&b.sourceX!==undefined&&b.sourceY!==undefined
      &&(lesson.solids.some(solid=>segmentIntersectsRect(from,next,{x:solid.x-r,y:solid.y-r,width:solid.width+2*r,height:solid.height+2*r}))
        ||Math.hypot(Math.max(0,lesson.cover.x-next.x,next.x-lesson.cover.x-lesson.cover.width),
          Math.max(0,lesson.cover.y-next.y,next.y-lesson.cover.y-lesson.cover.height))<=42)
      &&segmentIntersectsRect({x:b.sourceX,y:b.sourceY},this.player,lesson.cover))lesson.learned=true;if(b.kind==='grenade'){
     // A descending throw may land on the top face. Only that supporting
     // rectangle is below the burst and cannot occlude its own explosion.
     b.supportingCover=this.geometry.blockers.find(rect=>rect.coverHeightM!==undefined&&
      b.x>=rect.x&&b.x<=rect.x+rect.width&&b.y>=rect.y&&b.y<=rect.y+rect.height);
     b.request={...b.request,speed:0};break;
    }if(b.request.splashRadius)this.blast(b);else{const c=wallContact(airspace(this.geometry),from,next,b.request.radius);this.presentation.push({type:'hit',x:c.x,y:c.y,angle:b.request.angle,weapon:b.request.weaponId,shotId:b.request.mutationShotId,contact:'wall',wall:c.normal,hitNormal:c.normal,sourceX:b.sourceX,sourceY:b.sourceY});}done=true;break;}b.x=next.x;b.y=next.y;
   if(b.spitTarget){
    const target=b.spitTarget;
    const arrived=(target.x-b.x)*Math.cos(b.request.angle)+(target.y-b.y)*Math.sin(b.request.angle)<=0;
    const contact=Math.hypot(b.x-this.player.x,b.y-this.player.y)<b.request.radius+this.player.radius;
    if(arrived||contact){
     const point=arrived?target:b;
     this.pools.push({id:++this.poolId,x:point.x,y:point.y,radius:EARLY_SPIT_IMPACT_RADIUS,warning:0,life:.36,
      damage:12,tick:0,spitterOpening:true});
     b.spitTarget=undefined;
    }
   }
   if(b.kind==='hazard'){if(!b.preview&&Math.hypot(b.x-this.player.x,b.y-this.player.y)<b.request.radius+this.player.radius){// A quill breaks against the suit. The native hurt event owns its impact.
    if(b.hostileFamily!=='quillback')this.presentation.push({type:'acid',x:b.x,y:b.y,angle:b.request.angle});
    this.hurt(b.request.damage,Number.isFinite(b.sourceX)&&Number.isFinite(b.sourceY)?{x:b.sourceX!,y:b.sourceY!,shotAngle:b.request.angle,firedAt:b.firedAt}:undefined,{source:'enemy-projectile',enemyFamily:b.hostileFamily??'spitter'},undefined,b.hostileOwner);done=true;}continue;}if(b.kind==='grenade')continue;
   contacts.length=0;
   for(const t of this.targets()){
    if(t.health<=0)continue;
    const radius=shotRadii.get(t.id)??t.radius;
    const previous=previousTargets.get(t.id)??t,mx=t.x-previous.x,my=t.y-previous.y;
    start.x=from.x-previous.x-mx*i/steps;start.y=from.y-previous.y-my*i/steps;
    end.x=next.x-previous.x-mx*(i+1)/steps;end.y=next.y-previous.y-my*(i+1)/steps;
    const entry=this.shotContactEntry(from,next,t,start,end,origin,radius+b.request.radius,b.request.radius,impact);
    if(entry!==null)contacts.push({t,entry});
   }
   const breakTies=crossfire||b.hitReceipt?.support;
   contacts.sort((a,b)=>a.entry-b.entry||(breakTies?a.t.id-b.t.id:0));
   let relayFrom=from;
   const burnDamage=this.abilities.ignitingShots?abilityStat('meltdown','burn',this.combat.potency(abilityKey('meltdown'))):undefined;
   for(const {t,entry} of contacts){
    const live=t.id>0?this.enemies.getSnapshot(t.id):this.targets().find(target=>target.id===t.id);
    if(!live||live.health<=0)continue;
    const hit=b.tracker.hit(t.id);
    if(!hit.applied)continue;
    if(shotRelay){
     const contact={x:from.x+(next.x-from.x)*entry,y:from.y+(next.y-from.y)*entry};
     this.mutations.checkShotSegment(relayFrom,contact,true);relayFrom=contact;
    }
    if(b.hitReceipt)b.hitReceipt.stationPrimaryId??=t.id;
    if(b.request.splashRadius){
     b.x=from.x+(next.x-from.x)*entry;b.y=from.y+(next.y-from.y)*entry;
     this.blast(b,t.id,crossfire?(target,shot)=>noteCrossfire(b,target,shot,(i+entry)/steps):undefined);done=true;break;
    }
    const direction={x:Math.cos(b.request.angle),y:Math.sin(b.request.angle)};
    if(b.kind==='player'&&'meleePhase' in live&&(this.punishableEnemy(live)||this.mutations.statuses(t.id).shocked))this.mutations.punishedRecovery(this.player,t);
    const station=this.stationWitness(b,t);
    const entryBurn=handlingOf(this.combat.build,'combustion')==='b'&&this.mutations.statuses(t.id).burning;
    const native=this.nativeRearPower(b.request.weaponId,t);
    const base=this.projectileDamage(b);
    const supportShot=b.hitReceipt?.support,phase=supportShot?this.supportPhase(t.id):undefined;
    const armored=t.id>0&&(this.enemies.getSnapshot(t.id)?.armor??0)>0;
    const rawDrill=b.rear?undefined:this.support.drillBonus(supportShot,t);
    const drill=rawDrill?(armored?rawDrill*1.5:rawDrill):undefined;
    const riposteBonus=supportShot?this.support.riposteBonus(supportShot,t):0;
    const projectile=base*(b.rear?.scale??1)*(1+riposteBonus);
    const impactDamage=this.weaponImpactDamage(b.request,t.id,projectile+(drill??0));
    // Credit only the gain over what this projectile could do unaided, including
    // the half-strength plasma hit. Health caps and plate absorption still apply.
    const piercing=drill?{nominal:this.weaponImpactDamage(b.request,t.id,base),label:'Drilled'}:
     b.rear?.kind==='carry'||b.rear?.kind==='rounds'?{
      nominal:b.rear.native?this.weaponImpactDamage(b.request,t.id,base*b.rear.native):0,
      label:b.rear.kind==='carry'?'Carried 1':'Pierced 1',
     }:undefined;
    const hasRush=!!(b.request.bullRushBonus||b.request.bullRushFlat);
    const rushFlatShare=b.request.bullRushFlat&&b.request.damage>0?base*(b.request.bullRushFlat/b.request.damage):0;
    const unboosted=hasRush?this.weaponImpactDamage(b.request,t.id,(base-rushFlatShare)*(b.rear?.native??1)/(1+(b.request.bullRushBonus??0))):undefined;
    if(burnDamage!==undefined)this.applyRigStatus(t,'burn',1,burnDamage,undefined,'pyro');
    const liveShotRadius=shotRadii.get(t.id)??t.radius;
    const liveVisualRadius=this.visualRadiusFor(t);
    const surfaceRadius=Math.min(liveShotRadius,liveVisualRadius*0.96);
    const sweptX=from.x+(next.x-from.x)*entry,sweptY=from.y+(next.y-from.y)*entry;
    const surface=this.enemySurfaceContact(from,direction,t,surfaceRadius,{x:sweptX,y:sweptY});
    const hitX=surface.x,hitY=surface.y;
    const isFinisher=b.request.weaponId==='pistol'&&'meleePhase' in live&&this.punishableEnemy(live)&&(live.armor??0)===0&&live.health<=(projectile+(drill??0))*2;
    const shotCritKind:GameEffect['critKind']=isFinisher?'finisher':b.request.spec==='fifth-rail'?'fifth-rail':b.request.precision?'precision':b.request.spec==='redline'?'redline':undefined;
    const shotCritMult=isFinisher?2:b.request.spec==='fifth-rail'?2.5:b.request.precision?(b.request.spec==='deadeye'?1.85*1.35:1.85):b.request.spec==='redline'?1.7:undefined;
    let knockAmount=b.request.knockback;
    if(b.request.weaponId==='shotgun'&&knockAmount>0){
     const key=(b.request.mutationShotId??'shell')+':'+t.id;
     const used=pelletKnockback?.get(key)??0;
     knockAmount=Math.min(knockAmount/8,Math.max(0,knockAmount-used));
     if(knockAmount>0){pelletKnockback??=new Map();pelletKnockback.set(key,used+knockAmount);}
    }
    const hitImpulse=knockAmount>0?{x:direction.x*knockAmount,y:direction.y*knockAmount}:undefined;
    const mergeScatter=(prior:GameEffect,contact:GameEffect,weight:number)=>{
     const count=prior.pellets=(prior.pellets??1)+1;
     prior.x+=(contact.x-prior.x)/count;prior.y+=(contact.y-prior.y)/count;
     prior.damage=(prior.damage??0)+(contact.damage??0);
     prior.absorbedByArmor=(prior.absorbedByArmor??0)+(contact.absorbedByArmor??0);
     prior.healthDamage=(prior.healthDamage??0)+(contact.healthDamage??0);
     prior.overkill=Math.max(prior.overkill??0,contact.overkill??0);
     prior.healthFraction=contact.healthFraction;
     prior.damageRatio=Math.min(4,(prior.damageRatio??0)+(contact.damageRatio??0));
     prior.lethal||=contact.lethal;prior.plateBroken||=contact.plateBroken;prior.shellGuard||=contact.shellGuard;prior.exposedHit||=contact.exposedHit;
     if(contact.critKind&&(!prior.critKind||CRIT_PRIORITY[contact.critKind]>=CRIT_PRIORITY[prior.critKind])){
      prior.critKind=contact.critKind;prior.critMultiplier=contact.critMultiplier;
     }
     if(contact.hitNormal){
      const prevW=Math.max(1,count-1);
      const nx=(prior.hitNormal?.x??0)*prevW+contact.hitNormal.x*weight;
      const ny=(prior.hitNormal?.y??0)*prevW+contact.hitNormal.y*weight;
      const nd=Math.hypot(nx,ny);
      prior.hitNormal=nd>1e-6?{x:nx/nd,y:ny/nd}:contact.hitNormal;
     }
     if(contact.knockbackApplied){
      prior.knockbackApplied={x:(prior.knockbackApplied?.x??0)+contact.knockbackApplied.x,y:(prior.knockbackApplied?.y??0)+contact.knockbackApplied.y};
     }
     prior.contact=(prior.absorbedByArmor??0)>0&&(prior.absorbedByArmor??0)>=(prior.healthDamage??0)?'armor':'damage';
    };
    let emittedInHook=false;
    const r=this.damage(t.id,impactDamage,hitImpulse,'weapon',false,b.request.weaponId,b,undefined,unboosted,undefined,piercing,undefined,{
     hitNormal:surface.normal,sourceX:b.sourceX??this.player.x,sourceY:b.sourceY??this.player.y,
     finisher:isFinisher,critKind:shotCritKind,critMultiplier:shotCritMult,
     onBeforeEvents:details=>{
      if(!details.died)return;
      const lethalContact:GameEffect={
       type:'hit',shotId:b.request.mutationShotId,form:b.request.form,
       contact:details.absorbedByArmor>0&&details.absorbedByArmor>=details.healthDamage?'armor':'damage',
       x:hitX,y:hitY,hitNormal:surface.normal,angle:b.request.angle,weapon:b.request.weaponId,targetId:t.id,
       sourceX:b.sourceX??this.player.x,sourceY:b.sourceY??this.player.y,
       ...(b.request.spec?{spec:b.request.spec}:{}),...(b.request.heatFraction!==undefined?{heatFraction:b.request.heatFraction}:{}),
       damage:details.damage,absorbedByArmor:details.absorbedByArmor,healthDamage:details.healthDamage,
       overkill:details.overkill,damageRatio:details.damageRatio,healthFraction:details.healthFraction,
       lethal:true,source:'weapon',plateBroken:details.plateBroken,shellGuard:details.shellGuard,exposedHit:details.exposedHit,
       pierced:details.damage>0?b.rear?.kind:undefined,precision:b.request.precision?true as const:undefined,
       ...(details.critKind?{critKind:details.critKind,critMultiplier:details.critMultiplier}:{}),
       ...(details.knockbackApplied?{knockbackApplied:details.knockbackApplied}:{}),
       ...(details.family?{family:details.family,elite:details.elite,guardian:details.guardian,pod:details.pod}:{}),
      };
      if(lethalContact.weapon==='shotgun'&&lethalContact.shotId&&details.damage>0){
       const key=lethalContact.shotId+':'+t.id,prior=scatter?.get(key);
       if(prior){mergeScatter(prior,lethalContact,Math.max(1,details.damage));scatter!.delete(key);this.presentation.push(prior);}
       else this.presentation.push({...lethalContact,pellets:1});
      }else this.presentation.push(lethalContact);
      emittedInHook=true;
     },
    });
    const {plateBroken}=r;
    const contact:GameEffect={type:'hit',shotId:b.request.mutationShotId,form:b.request.form,
     contact:r.applied?(r.absorbedByArmor>0&&r.absorbedByArmor>=(r.healthDamage??0)?'armor':'damage'):'blocked',
     x:hitX,y:hitY,hitNormal:surface.normal,angle:b.request.angle,weapon:b.request.weaponId,targetId:t.id,
     sourceX:b.sourceX??this.player.x,sourceY:b.sourceY??this.player.y,
     ...(b.request.spec?{spec:b.request.spec}:{}),...(b.request.heatFraction!==undefined?{heatFraction:b.request.heatFraction}:{}),
     ...(r.applied?{damage:r.damage,absorbedByArmor:r.absorbedByArmor,healthDamage:r.healthDamage,overkill:r.overkill,
       damageRatio:r.damageRatio,healthFraction:r.healthFraction,lethal:r.died,source:'weapon' as const,plateBroken,shellGuard:r.shellGuard,exposedHit:r.exposedHit,
       pierced:r.damage>0?b.rear?.kind:undefined,precision:b.request.precision?true as const:undefined,
       ...(r.critKind?{critKind:r.critKind,critMultiplier:r.critMultiplier}:{}),
       ...(r.knockbackApplied?{knockbackApplied:r.knockbackApplied}:{}),
       ...(live&&'type' in live?{family:live.type,elite:live.elite,guardian:live.champion,pod:live.pod}:{})}:{})};
    if(!b.rear&&r.damage>0){
     b.lastExit={x:hitX,y:hitY};
     if((r.drilled??0)>0){
      this.presentation.push({type:'boon',boon:'impact',x:hitX,y:hitY,angle:b.request.angle,meta:buildBoonMeta(this.combat.build,'piercing-rounds',{form:'b',tier:2})});
     }
    }else if(b.rear?.kind==='carry'&&r.damage>0){
     const exit=b.lastExit??from;
     this.presentation.push({type:'boon',boon:'impact',x:exit.x,y:exit.y,targetX:hitX,targetY:hitY,angle:b.request.angle,meta:buildBoonMeta(this.combat.build,'piercing-rounds',{form:'a',tier:2})});
    }
    if(!emittedInHook){
     if(contact.weapon==='shotgun'&&contact.shotId&&r.damage>0){
      // Pellets still settle independently for combat. One target gets one
      // coherent impact per discharge in this step, including the killing pellet.
      scatter??=new Map();
      const key=contact.shotId+':'+t.id,prior=scatter.get(key);
      if(!prior)scatter.set(key,{...contact,pellets:1});
      else mergeScatter(prior,contact,Math.max(1,r.damage));
     }else this.presentation.push(contact);
    }
    if(plateBroken&&b.request.weaponId==='plasma'){
     const firstStrip=this.expedition.run.version===3&&!((this.expedition.run.weaponLessons??0)&1);
     this.completeWeaponLesson(1);
     if(this.node.templateId==='residential-gallery'||firstStrip&&(this.difficulty==='story'||t.id===this.platedLessonTarget)){
      this.combat.setCredits(this.combat.snapshot.credits+15);
      this.runStats.recordCredits(15);
      if(!r.died&&t.id===this.platedLessonTarget&&this.residentialLane){
       const side=this.residentialLane.side;
       this.shoveEnemy(t.id,side.x*72,side.y*72);
      }
      if(!r.died)this.enemies.stagger(t.id,this.difficulty==='story'||this.node.templateId==='residential-gallery'?1600:1100);
      this.presentation.push({type:'boon',boon:'shield',x:t.x,y:t.y,targetId:t.id});
     }
    }
    if(b.request.weaponId==='rifle'&&t.id===this.platedLessonTarget&&r.absorbedByArmor>0&&!r.died&&this.enemies.getSnapshot(t.id)?.armor){
     this.startWeaponLesson('plasma',t.id);
     if(++this.plateRifleHits===3)this.enemies.releaseStagger(t.id);
    }
    if(r.applied){
     if(b.hitReceipt&&!b.hitReceipt.hit){b.hitReceipt.hit=true;this.runStats.recordShotHit();}
     let target=t;
     const after=t.id>0&&!r.died?this.enemies.getSnapshot(t.id):undefined;
     if(after&&(after.x!==t.x||after.y!==t.y)){
      // This displacement has already resolved. Later pellets must not sweep it again.
      const point={x:after.x,y:after.y};
      previousTargets.set(t.id,point);
      target={...t,...point};
     }
     const shot=b.request.mutationShotId??this.combat.nextMutationEventId('hit');
     this.stationContact(b,t,r,shot,station,{x:b.sourceX??from.x,y:b.sourceY??from.y},from,b.rear?.kind==='rounds'&&(r.drilled??0)>0);
     this.mutations.hit(shot,b.request.weaponId,target,direction,b.request.primed,Boolean(b.request.bullRush||b.bulwarkBoosted),b.request.knockback,true,true,direction,entryBurn&&r.damage>0?{entryBurn,distance:Math.hypot(t.x-this.player.x,t.y-this.player.y)}:undefined,undefined,b.request.precision);
     if(r.damage>0)this.mutations.weaponImpact(shot,b.request.weaponId,target,direction,r,{precision:b.request.precision});
     if(r.damage>0){
      const prevSwap=this.lastHitSwap.get(t.id);const swapped=prevSwap!==undefined&&prevSwap!==this.combat.weaponSwapRevision;this.lastHitSwap.set(t.id,this.combat.weaponSwapRevision);
      if(swapped)this.mutations.evolution.detonateFuse(target,true);
      if(this.abilities.overclocked){
       const switched=this.overclockLastTarget!==undefined&&this.overclockLastTarget!==t.id;
       this.overclockLastTarget=t.id;
       if(switched||++this.overclockShots%4===0){
        const boltDmg=abilityStat('overclock','bolt',this.combat.potency(abilityKey('overclock')));
        this.applyRigStatus(target,'shock',200,undefined,undefined,'arc','overclock');
        const br=this.damage(target.id,boltDmg,undefined,'ability',true,undefined,undefined,'ability:overclock');
        this.presentation.push({type:'boon',boon:'arc',x:this.player.x,y:this.player.y,targetX:target.x,targetY:target.y,meta:buildBoonMeta(this.combat.build,'overclock',{tier:2})});
        if(br.died)this.mutations.kill(target,'secondary');
       }
      }
     }
     if(b.hitReceipt&&r.damage>0)this.mutations.evolution.impact(target,b.request,b.hitReceipt);
     if(crossfire&&r.damage>0)noteCrossfire(b,target,shot,(i+entry)/steps);
     if(r.died)this.mutations.kill(target,'direct',{chainId:shot,depth:0});
    }
    if(r.damage>0){
     if(supportShot){
      const args:Parameters<SupportHandling['contact']>=[supportShot,t,{x:from.x+(next.x-from.x)*entry,y:from.y+(next.y-from.y)*entry},r.died,phase,r.drilled??0];
      if(b.request.weaponId==='shotgun')pellets.push({order:(i+entry)/steps,args});else this.support.contact(...args);
     }
    }
    const rear=!b.rear&&r.damage>0&&this.support.attackable(t)?this.rearHit(b,native,r.died):undefined;
    if(!rear){done=true;break;}
    b.rear=rear;
    if(hit.exhausted)b.tracker.extend();
   }
   if(shotRelay&&!done){
    let end=next;
    if(wallBlocked){
     // Use the last traversable center, not the wall surface or the rejected endpoint.
     let lo=0,hi=1;
     for(let j=0;j<16;j++){
      const u=(lo+hi)/2,p={x:from.x+(next.x-from.x)*u,y:from.y+(next.y-from.y)*u};
      if(canTraverseExpedition(airspace(this.geometry),from,p,b.request.radius))lo=u;else hi=u;
     }
     end={x:from.x+(next.x-from.x)*lo,y:from.y+(next.y-from.y)*lo};
    }
    this.mutations.checkShotSegment(relayFrom,end,true);
   }
   if(!done&&wallBlocked){b.x=from.x;b.y=from.y;if(b.request.splashRadius)this.blast(b);else{let bank:ReturnType<typeof wallContact>|undefined;if(b.kind==='player'&&this.combat.hasMutation('ricochet-rounds')){const bounceShot=b.request.mutationShotId??this.combat.nextMutationEventId('wall');bank=handlingOf(this.combat.build,'ricochet-rounds')==='a'?wallContact(airspace(this.geometry),from,next,b.request.radius):undefined;const victim=this.mutations.wallBounce(bounceShot,bank?{x:bank.x+bank.normal.x*.01,y:bank.y+bank.normal.y*.01}:from,bank?.normal);
     if(bank&&victim&&this.stations.markId(this.elapsed*1000)===victim.id){
      const x=-bank.normal.y,y=bank.normal.x;
      const sign=x*Math.cos(b.request.angle)+y*Math.sin(b.request.angle)<0?-1:1;
      this.settleStationLink(BANK_WARRANT.id,b,bounceShot,victim.id,victim,{x:x*sign,y:y*sign});
     }}const c=bank??wallContact(airspace(this.geometry),from,next,b.request.radius);this.presentation.push({type:'hit',x:c.x,y:c.y,angle:b.request.angle,weapon:b.request.weaponId,shotId:b.request.mutationShotId,contact:'wall',wall:c.normal,hitNormal:c.normal,sourceX:b.sourceX,sourceY:b.sourceY});}done=true;}
  }if(b.life<=0){if(b.kind==='grenade')this.blast(b);done=true;}if(done){const i=this.bullets.indexOf(b);if(i>=0)this.bullets.splice(i,1);}}
  this.settleMarkStrikes();
  if(scatter)for(const contact of scatter.values())this.presentation.push(contact);
  for(const {args} of pellets.sort((a,b)=>a.order-b.order||a.args[1].id-b.args[1].id))this.support.contact(...args);
  // A shotgun cast shares one receipt. Choose its primary after comparing all
  // damaging pellet contacts in this step, not by pellet iteration order.
  if(crossfire)for(const [receipt,hit] of [...crossfire].sort((a,b)=>a[1].at-b[1].at||a[1].target.id-b[1].target.id)){
   receipt.crossfireUsed=true;
   this.mutations.crossfirePrimary(hit.shot,hit.target,hit.weapon,hit.swap);
  }
  this.support.pruneAttacks();
 }
 update(deltaMs:number,input:GameInput=IDLE){
  if(this.status!=='playing'||!Number.isFinite(deltaMs))return;
  const ms=Math.min(50,Math.max(0,deltaMs));
  if(this.meridian?.quiet){this.walkScene(this.meridian,ms,input);return;}
  const expiry=this.abilities.overclocked?this.abilities.snapshot.overdrive.activeRemainingMs:0;
  if(expiry>1e-7&&expiry<ms-1e-7){this.updateStep(expiry,input);this.updateStep(ms-expiry,input);}
  else this.updateStep(ms,input);
 }
 private broodCollapse: {id:number; canceled:number; pods:readonly {x:number;y:number}[]} | undefined;
 get broodInterruption(){
  const collapse=this.broodCollapse;
    const remainingMs=collapse?this.enemies.getSnapshot(collapse.id)?.stunRemainingMs??0:0;
  return collapse&&remainingMs>0?{...collapse,remainingMs}:undefined;
 }

 private lastPriorityPoint:{x:number;y:number}|undefined;
 private interruptBrood(id:number,beat:number|undefined){
  this.holdGuardianReserve(id);
  const reserve=this.director.reportBroodInterrupted(beat);
  const pods=this.enemies.snapshot.enemies.filter(enemy=>enemy.pod&&enemy.beat===beat&&beat!==undefined);
  this.broodCollapse={id,canceled:reserve+pods.length,pods};
  const parent=this.enemies.getSnapshot(id),pod=pods[0];
  if(parent)this.presentation.push({type:'boon',planReaction:true,x:parent.x,y:parent.y,
   targetX:pod?.x??parent.x,targetY:pod?.y??parent.y});
  for(const pod of pods)if(this.enemies.remove(pod.id,'brood-interrupted')){
   this.presentation.push({type:'corpse',pod:true,id:pod.id,x:pod.x,y:pod.y,family:pod.type,elite:pod.elite});
  }
  this.pending=this.pending.filter(request=>!request.options?.pod||request.options.beat!==beat);
  this.enemies.stagger(id,1800);
 }

 isGuardianReserveEscort(id:number){return this.guardianReserve?.ids.includes(id)??false;}
 isCrossingEscort(id:number){return this.spitterCrossing?.id===id;}
 escortMovement(id:number){
  const crossing=this.spitterCrossing;
  if(crossing?.id===id)return {to:crossing.end,speed:this.mutations.statuses(id).frozen?0:80};
  const reserve=this.guardianReserve;
  if(reserve?.ids.includes(id))return {to:reserve.breach,
   speed:reserve.heldAt===undefined&&this.elapsed-reserve.committedAt<.65?65:0};
 }
 getEnemyRetreat(id:number){
  const retreat=this.departures.get(id);
  return retreat&&{...(retreat.waypoint??retreat.breach),escort:retreat.escort,flinching:retreat.flinchMs>0};
 }
 getEscortRetreat(id:number){
  const retreat=this.getEnemyRetreat(id);
  return retreat?.escort?retreat:undefined;
 }
 private updateCleanup(ms:number){
  const live=this.enemies.snapshot.enemies;
  const cleanupCohort=live.filter(enemy=>!this.departures.get(enemy.id)?.escort);
  const mode=this.director.resolveCleanup(cleanupCohort,this.pending.length,(this.siege?.remainingMs??0)<=0);
  if(this.director.objectiveBroken){
   const beat=this.encounter.beat;
   this.pending=this.pending.filter(request=>request.carrierChild||request.options?.beat!==beat);
   if(!this.breakAnnounced&&this.encounter.pincer?.state==='sealed'){
    for(const id of new Set(this.encounter.pincer.flankers.map(enemy=>enemy.breachId))){
     const breach=this.geometry.breaches.find(point=>point.id===id);
     if(breach)this.presentation.push({type:'boon',encounterCue:'pincer-broken',x:breach.x,y:breach.y});
    }
    this.breakAnnounced=true;
   }else if(!this.breakAnnounced&&this.encounter.grammar==='priority'){
    const first=live.filter(enemy=>!enemy.priority).sort((a,b)=>
      Math.hypot(a.x-this.player.x,a.y-this.player.y)-Math.hypot(b.x-this.player.x,b.y-this.player.y))[0];
    const from=this.lastPriorityPoint??this.player;
    this.presentation.push({type:'boon',encounterCue:'escort-broken',planReaction:true,x:from.x,y:from.y,
     targetX:first?.x??from.x,targetY:first?.y??from.y,targetId:first?.id});
    this.breakAnnounced=true;
   }
  }else this.breakAnnounced=false;
  for(const enemy of live){
   if(enemy.priority||this.isCrossingEscort(enemy.id)||enemy.id===this.platedLessonTarget&&(enemy.armor>0||(enemy.stunRemainingMs??0)>0))continue;
   const departure=this.departures.get(enemy.id);
   if(!mode&&!departure)continue;
   if(!departure){
    // Enemies never retreat into hatches: every cleanup (including 'withdraw' beats and broken escorts)
    // commits the survivors to the fight so nothing leaves the room alive.
    if(mode==='withdraw'&&enemy.pod)continue;
    this.enemies.beginRush(enemy.id,true);
    continue;
   }
   const reserve=this.guardianReserve;
   if(reserve?.ids.includes(enemy.id)){
    if(reserve.heldAt===undefined&&this.elapsed-reserve.committedAt>=6){
     this.releaseGuardianReserveIntoCombat(reserve);
     continue;
    }
    const distance=Math.hypot(enemy.x-reserve.breach.x,enemy.y-reserve.breach.y);
    const stop=enemy.radius+4;
    if(reserve.heldAt===undefined&&this.elapsed-reserve.committedAt<.65&&distance>stop){
     const step=Math.min((distance-stop)/distance,ms*.065/distance);
     this.enemies.moveBy(enemy.id,(reserve.breach.x-enemy.x)*step,(reserve.breach.y-enemy.y)*step);
    }
    continue;
   }
   // Nothing may leave the room through a hatch: a departure outside a live guardian reserve fights instead.
   this.enemies.cancelWithdrawal(enemy.id);
   this.departures.delete(enemy.id);
   this.enemies.beginRush(enemy.id,true);
  }
 }
 private placeConditionEggs(){
  const state=this.roomCondition;
  if(state?.condition.id!=='brood')return;
  for(const point of state.zones){
   const egg=this.enemies.spawn('crawler',point.x,point.y,false,{pod:true,hatchMs:BROOD_HATCH_MS});
   if(egg.spawned)state.eggs.add(egg.enemy.id);
  }
 }

 private conditionWalk(x:number,y:number,dt:number){
  if(this.abilities.dashing)return this.moveCorpse(this.player,0,0);
  if(this.roomCondition?.slick(this.player)){
   const keep=Math.exp(-dt/.12);
   x=x*(1-keep)+this.player.vx*keep;
   y=y*(1-keep)+this.player.vy*keep;
  }
  return this.moveMarine(x*dt,y*dt,true);
 }

 private shoveEnemy(id:number,x:number,y:number){
  const enemy=this.enemies.getSnapshot(id);
  const slick=enemy&&this.roomCondition?.slick(enemy);
  return this.enemies.moveBy(id,x*(slick?1.5:1),y*(slick?1.5:1));
 }

 private updateRoomCondition(ms:number){
  const state=this.roomCondition;
  if(!state||this.status!=='playing')return;
  switch(state.condition.id){
   case 'brood':
    state.broodRemaining=0;
    for(const id of state.eggs){
     const egg=this.enemies.getSnapshot(id);
     if(!egg)continue;
     if(egg.pod){state.broodRemaining=Math.max(state.broodRemaining,egg.podRemainingMs??0);continue;}
     state.broodLost=true;
     state.eggs.delete(id);
     this.pending.push({type:'crawler',x:egg.x+36,y:egg.y,elite:false,delay:0});
    }
    break;
   case 'conduit': {
    if(!state.conduitLive)return;
    if(!state.struck.has(0)&&state.line(this.player)){
     state.struck.add(0);
     state.marineStagger=180;
     this.hurt(3,state.zones.find(zone=>onConditionZone(this.player,zone)),{source:'scripted'});
    }
    for(const enemy of this.enemies.snapshot.enemies){
     if(enemy.pod||state.struck.has(enemy.id)||!state.line(enemy))continue;
     state.struck.add(enemy.id);
     this.enemies.stagger(enemy.id,this.mutations.isLaunched(enemy.id)?1000:220);
     this.damageOutsideMutation(enemy.id,6,'status');
    }
    break;
   }
   case 'vent': {
    if(!state.ventLive)return;
    const breach=state.zones[0];
    if(!breach)return;
    const pull=(point:{x:number;y:number},speed:number)=>{
     const x=breach.x-point.x,y=breach.y-point.y,d=Math.hypot(x,y);
     const length=Math.min(d,speed*ms/1000);
     return {x:x/(d||1)*length,y:y/(d||1)*length,d};
    };
    if(!this.abilities.dashing){
     const force=pull(this.player,66);
     if(force.x||force.y)this.support.clearWalk();
     const moved=this.moveCorpse(this.player,force.x,force.y);
     this.player.x=moved.x;this.player.y=moved.y;
     if(force.d<38&&!state.struck.has(0)){state.struck.add(0);this.hurt(24,breach,{source:'scripted'});}
    }
    for(const enemy of this.enemies.snapshot.enemies){
     if(enemy.pod)continue;
     const light=lightHunter(enemy.type);
     const force=pull(enemy,light?120:26);
     if(force.d<52&&(this.mutations.isLaunched(enemy.id)||light&&state.struck.has(enemy.id))){this.damageOutsideMutation(enemy.id,enemy.health+enemy.armor,'status');continue;}
     this.enemies.moveBy(enemy.id,force.x,force.y,false);
     if(light&&!state.struck.has(enemy.id)){state.struck.add(enemy.id);this.enemies.stagger(enemy.id,230);}
    }
    break;
   }
  }
 }

 private infiniteInput(run:InfiniteRun,input:GameInput,ms:number):GameInput{
  const {autoFire,autoCast}=run.assists;
  const target=run.aim(ms,this.player,this.enemies.snapshot.enemies,this.geometry,this.combat);
  const manual=input.fire&&input.angle!==null&&!input.autoAim;
  if(autoFire&&!manual){
   input={...input,angle:target?.angle??null,aimPoint:target?.point??null,fire:!!target?.safe,autoAim:false};
  }
  if(input.angle!==null&&Number.isFinite(input.angle))this.player.angle=input.angle;
  if(autoCast&&target){
   const facing=this.player.angle;
   if(!manual)this.player.angle=target.angle;
   this.abilities.setIntent(input.x,input.y,manual?input.aimPoint??null:target.point);
   run.autoCast(target.distance,this.abilities,slot=>this.useAbility(slot));
   this.player.angle=facing;
  }
  return input;
 }

 private streamDeck(run:InfiniteRun){
  this.geometry=run.world.geometry;
  this.navigation=new FacilityNavigation(this.geometry);
  this.spawnNavigation.clear();
  // Only pursuers left behind on unloaded floor rejoin at an offscreen hatch.
  // Active actors, projectiles, powers, and timers keep their world coordinates.
  const reentry=createReentry(this.geometry,this.player,[...this.enemies.snapshot.enemies,...this.pending]);
  for(const enemy of this.enemies.snapshot.enemies){
   const point=reentry(enemy,enemy.radius);
   if(point)this.enemies.rejoin(enemy.id,point);
  }
  for(const request of this.pending){
   const point=reentry(request,enemyBodyRadius(request.type,request.elite));
   if(point){request.x=point.x;request.y=point.y;}
  }
 }

 private updateInfinite(run:InfiniteRun,ms:number){
  for(const spawn of run.director.update(ms,this.player,this.enemies,this.pending)){
   this.pending.push(spawn);
   this.presentation.push({type:'enemy-warning',x:spawn.x,y:spawn.y,durationMs:spawn.delay,
    radius:spawn.elite?55:32,encounterCue:spawn.elite?'priority':undefined});
  }
  run.supplies(ms,this.player,this.pickups);
  const leak=run.leak(ms,this.player,this.elapsed,this.geometry);
  if(leak)for(const point of leak.points){
   const {radius,warningMs}=leak;
   if(warningMs)this.presentation.push({type:'enemy-warning',...point,leak:true,radius,durationMs:warningMs});
   else{
    this.presentation.push({type:'acid',...point,radius});
    const damage=9+Math.min(15,Math.floor(this.elapsed/60));
    this.pools.push({id:++this.poolId,...point,radius,warning:0,life:2.1,damage,tick:0,leak:true});
   }
  }
  this.mutations.pruneInfiniteHistory(this.bullets);
  this.syncOverclock();
  if(run.tryLevelUp()){
   this.payDebt();
   this.expedition=completeExpeditionRoom(this.expedition,this.combat.getRunResources());
   this.presentation.flush();
   this.status='reward';
  }
 }

 private discharge(ms:number){
  this.gunneryReleaseStep=ms;
  try{return this.combat.fire(this.player.angle);}finally{this.gunneryReleaseStep=0;}
 }

 private updateStep(deltaMs:number,input:GameInput){if(this.status!=='playing'||this.inScene)return;if(!Number.isFinite(deltaMs))return;const ms=Math.min(50,Math.max(0,deltaMs)),dt=ms/1000;const weaponOverclock=this.abilities.overclocked,hostileMs=this.abilities.hostileDelta(ms),hostileScale=ms?hostileMs/ms:1;if(this.debtMs>0){
    this.debtMs=Math.max(0,this.debtMs-ms);
    if(!this.debtMs){this.combat.applyDamage(1e6);this.finishDeath(undefined,{source:'unknown'});return;}
  }
  if(this.combat.hasMutation('red-giant')&&(this.combat.snapshot.health<=65||this.combat.snapshot.armor===0))this.abilities.gainCharge(dt*.08);
  this.presentation.update(ms);this.runStats.update(ms,this.survival?undefined:this.expedition.run.currentNodeId);this.elapsed+=dt;if(this.hasExpansionStation())this.stations.advance(this.elapsed*1000,this.stationHost);this.support.update(ms);this.exchangeHistory.sample(this.player,this.elapsed);if(this.elapsed-this.abilitySampleAt>=.1)this.sampleAbilityReadiness();this.heavyHitGrace=Math.max(0,this.heavyHitGrace-dt);this.hurtCooldown=Math.max(0,this.hurtCooldown-dt);const length=Math.max(1,Math.hypot(input.x,input.y));const speed=this.roomCondition?.marineStagger?0:220;this.roomCondition?.advance(ms);if(input.aimPoint!==undefined)this.aimPoint=input.aimPoint;this.abilities.setIntent(input.x,input.y,this.aimPoint);const frameX=this.player.x,frameY=this.player.y;const surge=this.support.surge();const nativeMul=this.abilities.moveSpeedMultiplier*this.mutations.surgeMultiplier()*(this.elapsed<this.returnPadSpeedUntil?1.35:1);const speedMul=nativeMul*surge;const baseline=surge>1&&!this.abilities.dashing?this.conditionWalk(input.x/length*speed*nativeMul,input.y/length*speed*nativeMul,dt):undefined;const moved=this.conditionWalk(input.x/length*speed*speedMul,input.y/length*speed*speedMul,dt);this.player.vx=dt?(moved.x-this.player.x)/dt:0;this.player.vy=dt?(moved.y-this.player.y)/dt:0;this.player.moving=Math.hypot(this.player.vx,this.player.vy)>3;this.player.x=moved.x;this.player.y=moved.y;if(!this.abilities.dashing){this.support.movement({x:frameX,y:frameY},moved,input.x||input.y?'walk':'idle',baseline);if(frameX!==moved.x||frameY!==moved.y)this.stationEvent({kind:'foot-path',from:{x:frameX,y:frameY},to:moved});}this.tickFloorObjectives(ms);
  if(this.survival&&(this.survival.assists.autoFire||this.survival.assists.autoCast))input=this.infiniteInput(this.survival,input,ms);
  else if(input.angle!==null&&Number.isFinite(input.angle))this.player.angle=input.angle;
  else if(input.autoAim){
   const target=this.assistedTargets().next().value;
   if(target)this.player.angle=Math.atan2(target.y-this.player.y,target.x-this.player.x);
   else input={...input,fire:false};
  }
  this.feedbackBatch=true;try{this.abilities.update(ms,this.activeHazard==='jam'?DRAFT_TUNING.hazard.rechargeRate:1);}finally{this.flushFeedback();}this.player.vx=dt?(this.player.x-frameX)/dt:0;this.player.vy=dt?(this.player.y-frameY)/dt:0;this.player.moving=Math.hypot(this.player.vx,this.player.vy)>3;this.syncOverclock(weaponOverclock);if(this.status!=='playing')return;
  if(this.survival?.travel(this.player))this.streamDeck(this.survival);
  this.combat.regenerateReserves(ms);
  const loaded=this.combat.update(ms,input.fire);
  if(loaded)for(const weapon of loaded){
   this.mutations.completedReload(this.player);
   if(weapon===this.combat.snapshot.weaponId)this.support.reloaded();
   if(familyBonuses(this.combat.build).recovery&&this.tacticalLogisticsArmored<12){const gained=this.combat.restoreArmor(1);this.tacticalLogisticsArmored+=gained;}}if(input.fire){const shots=this.discharge(ms);if(shots.length){this.lastWeaponDischargeAt=this.elapsed;this.firedSinceSwap=true;this.runStats.recordShot();const hitReceipt={hit:false,swap:this.combat.weaponSwapRevision,support:this.support.shot(shots[0].weaponId,this.player,this.player.angle)};if(this.combat.snapshot.magazine===0)this.mutations.evolution.empty(this.player.angle);
  const shotSnap=this.combat.snapshot;this.presentation.push({type:'shot',shotId:shots[0].mutationShotId,form:shots[0].form,x:this.player.x,y:this.player.y,weapon:shots[0].weaponId,angle:this.player.angle,...(shots[0].precision?{precision:true as const}:{}),magazine:shotSnap.magazine,magazineCapacity:shotSnap.magazineCapacity,...(shots[0].spec?{spec:shots[0].spec}:{}),...(shots[0].heatFraction!==undefined?{heatFraction:shots[0].heatFraction}:{}),...(shots[0].bullRush?{bullRush:true,bullRushForm:handlingOf(this.combat.build,'bull-rush')}:{})});for(const request of shots)this.bullets.push({sourceX:this.player.x,sourceY:this.player.y,x:this.player.x,y:this.player.y,life:2,kind:'player',request,hitReceipt,tracker:new ProjectileHitTracker(request.penetration)});}}this.combat.reloadIfEmpty();this.player.reloading=this.combat.isReloading;this.player.firing=!this.player.reloading&&(Boolean(input.fire)||this.elapsed-this.lastWeaponDischargeAt<=0.28);
  const previousTargets=this.previousTargetPositions;
  this.previousTargetSample=ms>0?{revision:this.roomRevision,at:this.elapsed,ms}:undefined;
  previousTargets.clear();
  let previousIndex=0;
  for(const target of this.targets()){
   const point=this.previousTargetBuffer[previousIndex]??(this.previousTargetBuffer[previousIndex]={x:0,y:0});
   point.x=target.x;point.y=target.y;
   previousTargets.set(target.id,point);previousIndex++;
  }
  if(this.rigDrill&&this.elapsed>=this.rigDrill.until)this.finishRigDrill();
  if(this.earlyPressureAt!==undefined&&this.elapsed>=this.earlyPressureAt)this.stageEarlyPressure();
  const follow=this.earlyPressureFollow;
  if(follow&&(this.elapsed>=follow.at||this.enemies.getSnapshot(follow.shooter)?.pendingAttack!=='spit')){
   this.earlyPressureFollow=undefined;
   if(this.enemies.getSnapshot(follow.shooter)?.pendingAttack==='spit')this.stageEarlyPressure(follow);
   else if(this.node.depth<=3){
    const hatch=this.geometry.breaches.find(breach=>breach.id===follow.hatch);
    if(hatch)this.earlyHatchReversed={breach:hatch,at:this.elapsed,remainingMs:Math.max(0,(follow.at-this.elapsed)*1000)};
   }
  }
  if(!this.survival)this.updateCleanup(ms);
  if(this.guardianIngressClosure&&this.elapsed>=this.guardianIngressClosure.at){
   this.presentation.push(this.guardianIngressClosure.effect);
   this.guardianIngressClosure=undefined;
  }
  const crossing=this.spitterCrossing;
  if(crossing){
   const enemy=this.enemies.getSnapshot(crossing.id);
   if(!enemy||this.elapsed>=crossing.until)this.spitterCrossing=undefined;
   else if(!this.mutations.statuses(enemy.id).frozen&&!this.mutations.isLaunched(enemy.id)){
    this.enemies.stagger(enemy.id,75);
    const dx=crossing.end.x-enemy.x,dy=crossing.end.y-enemy.y,distance=Math.hypot(dx,dy);
    if(distance>1){
     const step=Math.min(1,hostileMs*.08/distance);
     this.enemies.moveBy(enemy.id,dx*step,dy*step);
    }
   }
  }
  this.navigation.prepare(this.player,1);this.enemyEvents(this.enemies.update(hostileMs,this.player));
  if(this.guardianReserve&&this.guardianReserve.heldAt===undefined&&
   this.enemies.getSnapshot(this.guardianReserve.guardian)?.wallStunAngle!==undefined)
   this.holdGuardianReserve(this.guardianReserve.guardian);
  if(this.broodSupply){
   const pod=this.enemies.getSnapshot(this.broodSupply.pod);
   if(!pod||!pod.pod){
    if(pod&&this.pickups.remove(this.broodSupply.pickup))this.presentation.push({type:'explosion',x:pod.x,y:pod.y,radius:30});
    this.broodSupply=undefined;
   }
  }
  const rehearsalBeat=this.director.rehearsalBeat??this.director.returnShotBeat;
  if(rehearsalBeat>=0&&!this.relayHeavyRecovered){
   const recovering=this.enemies.snapshot.enemies.some(enemy=>enemy.beat===rehearsalBeat&&enemy.type==='brute'&&enemy.role==='anchor'&&enemy.meleePhase==='recovery');
   this.relayHeavyRecovered=this.relayHeavyRecovering&&!recovering;
   this.relayHeavyRecovering=recovering;
  }
  this.updateRoomCondition(ms);if(this.node.templateId==='overload-floor'){const live=this.enemies.snapshot.enemies;this.hiddenEnemiesMs=live.length&&!live.some(enemy=>hasClearExpeditionShot(this.geometry,this.player,enemy))?this.hiddenEnemiesMs+ms:0;}if(this.status!=='playing')return;this.updateAwakeningDrill(ms);if(this.status!=='playing')return;this.queenEvents(this.boss.update(hostileMs*this.bossSlow,this.player,this.enemies.activeCount+this.pending.length));this.updateBullets(dt,previousTargets,hostileScale);if(this.status!=='playing')return;
  for(const pool of this.pools){
   pool.life-=hostileMs/1000;
   if(pool.warning>0){
    pool.warning=Math.max(0,pool.warning-hostileMs/1000);
    if(pool.warning>0)continue;
    if(pool.mortarOwner)this.exchangeHistory.impact(pool.mortarOwner,pool,this.elapsed);
    this.presentation.push({type:'acid',x:pool.x,y:pool.y,radius:pool.radius,family:pool.mortarOwner?'mortar':undefined});
   }
   pool.tick-=hostileMs/1000;
   if(pool.tick>0)continue;
   pool.tick=.5;
   if(pool.spitterOpening)this.presentation.push({type:'acid',x:pool.x,y:pool.y,radius:pool.radius});
   if(Math.hypot(pool.x-this.player.x,pool.y-this.player.y)<pool.radius+this.player.radius&&
    (!(pool.spitterOpening||pool.leak||pool.mortarOwner)||hasClearExpeditionShot(this.geometry,pool,this.player))) {
    this.hurt(pool.damage,pool,{source:'acid-pool',
     enemyFamily:pool.leak?undefined:pool.mortarOwner?'mortar':pool.spitterOpening?'spitter':'queen'},undefined,pool.mortarOwner);
   }
   if(pool.mortarOwner)pool.damage=5;
  }
  this.pools=this.pools.filter(p=>p.life>0);if(this.status!=='playing')return;
  const recovery=familyBonuses(this.combat.build).recovery;
  this.pickups.update(ms,this.player,this.survival?{magnetEnabled:true,magnetRange:recovery?228:190,magnetSpeed:540}:
   {magnetEnabled:true,magnetRange:recovery?144:120});this.collectLoot();
  this.tickRecoveryGrille();
  this.spawnPending(hostileMs);
  if(this.survival)return this.updateInfinite(this.survival,ms);
  this.lookForWeaponLessons();
  const shaftCrawlerSlots=this.node.templateId==='service-shaft-landing'?Math.max(0,3
   -this.enemies.snapshot.enemies.filter(enemy=>swarms(enemy.type)).length
   -this.pending.filter(request=>swarms(request.type)).length):Infinity;
  if(!this.rigDrill&&this.elapsed>=this.guardianGroundUntil)this.encounterEvents(this.director.update(ms,this.enemies.activeCount-[...this.departures.values()].filter(departure=>departure.escort).length+this.enemies.reservedCount+this.pending.reduce((n,p)=>n+(p.type==='carrier'?4:1),0),(this.siege?.remainingMs??0)<=0,this.player,this.relayHeavyRecovered,shaftCrawlerSlots));
  if(this.clearRequested&&!this.dodgeDrill){
   const usedExit=this.escortExitOpen&&Math.hypot(this.player.x-this.geometry.exitPoint.x,this.player.y-this.geometry.exitPoint.y)<=64;
   const queenDefeated=this.node.kind==='boss'&&this.boss.snapshot.defeated;
   if(usedExit||queenDefeated||(!this.pending.length&&this.enemies.activeCount===0)){
    this.clearRequested=false;
    this.clearRoom();
   }
  }
  this.syncOverclock();
 }
}
