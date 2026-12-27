import { lightHunter, plated, shoots, swarms } from '../game/enemies/speciesTactics';
import { DISCHARGE, grenadeHeight } from './vfx/Ordnance';
import {evolutions} from '../game/roguelike/evolutions';
import { BroodRemains } from './damage/BroodRemains';
import { CombatMotion } from './CombatMotion';
import { submitInstances } from './InstanceUploads';
import { FlightDeckMarker } from './markers/FlightDeckMarker';
import { SurveyPostMarker } from './markers/SurveyPostMarker';
import {SupportSetupMarkers} from './markers/SupportSetupMarkers';
import {StationMarkers} from './markers/StationMarkers';
import {SettlementMarks} from './markers/SettlementMarks';
import {arenaAperture} from './lighting/ArenaAperture';
import {OVERLAP_ALIVE,swarmAct} from '../game/waves/swarmTuning';
import {ARENA_APERTURE} from './lighting/RoomValueStandard';
import {rigAccent} from './ActorIdentity';
import {FloorChoiceMarkers} from './markers/FloorChoiceMarkers';
import { PincerPresentation } from './world/PincerPresentation';
import { emitCastPulse } from './lighting/CastPulse';
import {setRoomBlackout,setRoomKeyFloor,setSurfacePaintDiagnostic} from './lighting/LocalLightShading';
import {ShipConditionVisuals} from './vfx/ShipConditionVisuals';
import {CONDITION_LIGHT_RADIUS} from '../game/roguelike/shipConditions';
import {showIncidentColliders} from './world/IncidentColliderDebug';
import {RoomCutawayTargets} from './world/RoomCutawayTargets';
import {groundedCollapse} from './motion/GroundedCollapse';
import {OverdriveReactions} from './motion/OverdriveReactions';
import {combatPresentationHoldSeconds} from '../game/observation/combatPresentationClock';
import {combatPointVisible} from '../game/observation/combatVisibility';
import {SiegeBoundary} from './markers/SiegeBoundary';
import {setActorLOD} from './ActorLOD';
import {DrawnMarineEnvelope} from './camera/DrawnMarineEnvelope';
// E10: actor contact ownership; actor models and motion remain unchanged.
import {useActorContactShadows} from './lighting/ActorContactPolicy';
import {roomValueProfile,setRoomValueField} from './lighting/RoomValueStandard';
import {DeckMaps,deckLightSources} from './world/E10DeckSurfaces';
import {setOriginalShipKitQuality} from './world/OriginalShipKitAssets';
import {setCeilingQuality} from './world/E10CeilingServices';
import {InfiniteWorld} from './world/InfiniteWorld';
import {attachOriginalRoomInteriors} from './world/OriginalRoomInteriors';
import {INTERIOR_ROOMS} from './world/RoomInteriors';
import {buildMapScene} from './maps';
import {buildRoomInteriors} from './world/RoomInteriors';
import {PresentationHold} from './motion/PresentationHold'; // M10 bounded presentation clock
import {Tumble} from './motion/Tumble';
import {actorImpact,actorDeathCue,enemyMotionAim} from './motion/MotionEvents'; // M9 presentation-only routing
import {attachRoomKits,KIT_STANDARD_ROOMS} from './world/RoomKitDressing';
import {AREA_ATTACK_DELAY_MS} from '../game/enemies/QueenBossSystem';
import { registerGeometry, GEOMETRY_CLASSES } from './post/GeometryBuffer';
import { expandCorpseBounds } from './OriginalCreatureAnatomy';
import {DeathRagdolls,type DeathHit} from './DeathRagdolls';
import {prepareBodyShapes} from './physics/bodyShapes';
import {prepareKitAssets} from './world/RoomKitAssets';
import {freezeStaticRoom,skipHiddenTransforms} from './StaticRoomTransforms';
import {PreparedRoom, expeditionRooms, roomKey} from './PreparedRoom';
import {batchStaticRoom} from './StaticRoomBatching';
import {MaterialWarmup} from './MaterialWarmup';
import {configureCinematicLayers,CINEMATIC_LAYER} from './CinematicLayers';
import {ContextResources} from './ContextResources';
import {addRoomPracticals} from './lighting/RoomPracticals';
import {addInteriorPracticals} from './lighting/InteriorPracticals';
import {updateHotFixtureSurfaces} from './lighting/HotFixtureSurface';
import {PracticalPools} from './lighting/PracticalPools';
import {optimizeLocalLights} from './lighting/LocalLightShading';
import {COMBAT_VIEW_HEIGHT,aimLeadOffset,bossFocusOffset,protectPlayerFrame} from './camera/CombatFraming';
import {CameraRig} from './camera/CameraRig';
import {RoomCombatFraming,type CameraPlan} from './camera/RoomCombatFraming';
import {HudCombatFraming,FULL_COMBAT_VIEWPORT,ZERO_HUD_INSETS,type HudInsets} from './camera/HudCombatFraming';
import {PostPipeline} from './post/PostPipeline';
import {Atmosphere} from './atmosphere/Atmosphere';
import {ShipBackdrop} from './atmosphere/ShipBackdrop';
import {ArenaStaging} from './vfx/ArenaStaging';
import {addExitSignal,updateExitSignal} from './world/ExitSignal';
import {TitlePresentation,TITLE_STAGE,styleTitleActor} from './world/TitlePresentation';
import {addDeckMarkings} from './world/DeckMarkings';
import {addWorldDressing,updateWorldDressing} from './world/WorldDressing';
import {clearInteriorCutaways,updateOriginalInteriorCutaways} from './world/OriginalInteriorCutaways';
import {PlayerBeacon} from './vfx/PlayerBeacon';
import {SceneLighting,ContactShadows} from './SceneLighting';
import {BroodStudy, type SpecimenView} from './BroodStudy';
import {ActorPool,CORPSE_CAP,CORPSE_FADE_RESERVE,WAVE_RESERVES} from './ActorPool';
import {PickupInstances} from './PickupInstances';
import {batch} from './meshParts';
import {CombatFrameQueue,RENDER_BUDGET,type GraphicsTier} from './FrameBudget';
import {GRAPHICS_PRESETS,resolveGraphicsAblation,resolveGraphicsOptions,type GraphicsAblation,type GraphicsOptions} from './graphicsOptions';
import {EnvironmentMaterials} from './EnvironmentMaterials';
import {setFloorLeaks} from './lighting/FloorVariation';
import {addEnvironmentalStory,setEnvironmentalStoryOptions} from './world/EnvironmentalStory';
import {shipEnvironment,environmentObstacle,environmentArchitecture,appendEnvironment,type ShipEnvironment} from './ShipEnvironments';
import * as T from 'three';
import {StoryCamera} from './campaign/StoryCamera';
import {LastLight} from './campaign/LastLight';
import {OrchardRow} from './campaign/OrchardRow';
import type {CampaignFrame} from '../game/campaign/Meridian';
import {EnemyHealthBars,type HealthBarEntry} from './EnemyHealthBars';
import {AttackEffects} from './AttackEffects';
// V2 ability routing: isolated from world presentation.
import {AbilityVisuals} from './abilities/AbilityVisuals';
import {acidPoolGeometry, AcidPoolMaterial, ACID_POOL_Y} from './acidPool';
import {AfflictionBatches} from './afflictions';
import {WEAPON_MOTION, createProjectileGeometry, createRocketProjectileGeometry, createGrenadeProjectileGeometry, createPlasmaBoltGeometry} from './weapons';
import {guardianVisualRadius} from '../game/enemies/bossDefinitions';
import type {WeaponId} from '../game/combat/types';
import {BuildLooks,LOOK_PALETTES} from './abilities/BuildLook';
import {BuildSignature} from './vfx/BuildSignature';
import {BodyImpacts} from './vfx/BodyImpacts';
import type {BodyImpactCue} from '../game/audio/contract';
import {RoomReflectionCapture} from './lighting/RoomReflectionCapture';
import {getEnvironmentMood} from './lighting/EnvironmentMoods';
import {applyRoomMood} from './lighting/applyRoomMood';

import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {MAT,box,ball,rod,marine,alien,nest,updateNest,disposeModel,freezeCorpse,type ActorModel} from './models';
import {WEAPON_IMPULSE, bodyClass} from './physics/bodyTypes';
import {canOccupyExpedition,expeditionTemplate} from '../game/world/expeditionGeometry';
import type {DepthGame,GameEffect} from '../DepthGame';
import type {RunNode,RoomTemplate} from '../game/roguelike/types';
// Three floors logical size × ratio. Give it the logical extent of the
// rounded device pixels so the compositor needn't stretch a whole frame
// by one pixel at fractional zoom. Guard against division rounding down.
function logicalExtent(pixels:number,ratio:number){
 const extent=pixels/ratio;
 return extent*ratio<pixels ? extent+extent*Number.EPSILON : extent;
}

const UNIT=32;
const PREPARATION_CANCELLED=Symbol('graphics-generation-replaced');
export type RoomPreparationTiming={room:string;started:number;total:number;phases:Record<string,number>;compilePasses:number;textureUploads:number;programsBefore:number;programsAfter:number;materialProfiles:number};
type Corpse={
 admission?:{bone:T.Object3D;last:T.Vector3;offset:T.Vector3};
 model:ActorModel;id:number;x:number;y:number;age:number;pendingEffect?:GameEffect;startDeath?:GameEffect;
 fallbackDuration?:number;fallbackHeld?:boolean;fallbackCollapse?:(age:number)=>void;evictAge?:number;
};
const dissolveStart = (c:Corpse) => c.model.groundedDeath ? 2.5 : 18;
const DISSOLVE_DURATION = 2;
function corpseFade(c:Corpse) {
 const eviction=c.evictAge===undefined?0:(c.age-c.evictAge)/.45;
 return Math.max(0,(c.age-dissolveStart(c))/DISSOLVE_DURATION,eviction);
}

export class DepthRenderer {
 readonly motion = new CombatMotion();
 readonly menuPresentation='cinematic' as const;
 readonly renderer:T.WebGLRenderer;readonly scene=new T.Scene();camera:T.OrthographicCamera|T.PerspectiveCamera=new T.PerspectiveCamera(28);
 private readonly pincerPresentation = new PincerPresentation();
 private get roomDepth(){return this.room.depth;}
 private contextResources=new ContextResources();
 private afflictions=new AfflictionBatches();
 private healthBars=new EnemyHealthBars();
 private hudScene=new T.Scene();
 private supportSetup=new SupportSetupMarkers(this.hudScene);
 private flightDeckMarker=new FlightDeckMarker(this.scene);
 private surveyPostMarker=new SurveyPostMarker(this.scene);
 private stationMarkers=new StationMarkers(this.scene);
 private settlementMarks=new SettlementMarks(this.scene);
 private stationViewRevision=-1;
 private padView?:DepthGame['flightDeckSite'];
 private postView?:DepthGame['surveyPostSite'];
 private spotterView?:DepthGame['gunneryView'];
 private riposteView?:DepthGame['supportRiposteMarks'];
 private actors=new Map<number,ActorModel>();
 private nests=new Map<number,T.Group>();
 private queen:ActorModel|null=null;
 private readonly deckMaps=new DeckMaps();
 private readonly rooms=new Map<string,PreparedRoom>();
 private room=new PreparedRoom();
 private get world(){return this.room.world;}
 private get kitDressing(){return this.room.kit;}
 private get infiniteDeck(){return this.room.stream;}
 private assembling=false;
 private interimAbilities=new AbilityVisuals(this.scene);private abilityWarmupRoot:T.Object3D|undefined;
 private presentationHold=new PresentationHold();private marineDeathStarted=false; // M10
 private readonly overdriveReactions=new OverdriveReactions();
 private nextImpactKick=0;
 private nextMicroHitKick=0;
 private readonly residualKick={x:0,z:0};
 private readonly heavyFootstep=(worldPos:T.Vector3,_foot:'L'|'R',family:string,kg?:number)=>this.bodyImpacts.footstep(family,worldPos.x,worldPos.z,kg);
 private readonly tumbles=new Map<number,Tumble>();
 private readonly chargeTracks=new Map<number,{x:number;y:number;dirX:number;dirZ:number;peakSpeed:number;active:boolean;slammed:boolean;hitMarine:boolean}>();
 private readonly chargeTrackPool:Array<{x:number;y:number;dirX:number;dirZ:number;peakSpeed:number;active:boolean;slammed:boolean;hitMarine:boolean}>=[];
 private readonly chargeProbe={x:0,y:0};
 private readonly strikerInfo={id:-1,family:'stalker',kg:70};
 private get ragdolls(){return this.room.physics;}
 private corpseIds=new Set<number>();
 private readonly remains=new BroodRemains(this.scene,()=>this.ragdolls,this.contextResources);
 // M10: conservative pose-only culling; roots, warnings and actor visibility stay native.
 private actorPoseFrustum=new T.Frustum();private actorPoseMatrix=new T.Matrix4();private actorPoseBounds=new T.Sphere();
 private study?:BroodStudy;
 presentSpecimen(view:SpecimenView|undefined,delta:number,reduced:boolean){
  if(view?.canvas?.isConnected&&!this.disposed&&!this.recoveringGraphics&&!this.roomLoading){
   this.study??=new BroodStudy(this.actorPool,this.scene.environment);
   this.study.render(this.renderer,view,delta,reduced);
  }else if(this.study){
   this.study.dispose();
   this.study=undefined;
  }
 }
 private actorPool=new ActorPool();private player=marine();private playerBeacon=new PlayerBeacon(this.player.root,this.hudScene);private corpses:Corpse[]=[];private readonly corpseBounds=new T.Box3();private effects:AttackEffects;
 private initializedTextures=new WeakMap<T.Texture,number>();private introspectedPrograms=new WeakSet<object>();
 private preparationHistory:RoomPreparationTiming[]=[];private preparationTiming:RoomPreparationTiming|null=null;
 /** Bounded room-load evidence; read only by capture/benchmark tooling. */
 get preparationDiagnostics(){return this.preparationHistory.map(row=>({...row,phases:{...row.phases}}));}
 private preparationTargets=new Set<T.WebGLRenderTarget>();private graphicsGeneration=0;private roomWarmPending=false;private roomWarmWork:Promise<void>=Promise.resolve();private roomWarmCompiling=false;private warmAgain=false;private deferredRoom:{node:RunNode;environment?:ShipEnvironment}|null=null;
 private materialWarmup:MaterialWarmup;private surfaces:EnvironmentMaterials;private floorMaterial:T.MeshStandardMaterial;
 private practicalPools=new PracticalPools(this.scene);private arena=new ArenaStaging(this.scene);private backdrop=new ShipBackdrop(this.scene);private atmosphere=new Atmosphere(this.scene);private heatClock=0;private lighting=new SceneLighting(true);private contacts=new ContactShadows();private muzzle:T.PointLight;private muzzlePeak=0;private muzzleDuration=1;private muzzleAge=1;private nextPostPulseTime=0;
 private readonly recoveryPosition = new T.Vector3();
 private readonly keyLightDir = new T.Vector3();
 private readonly pyroGradeBounds = { x: 0, z: 0, radius: 0 };
 private bodyImpacts:BodyImpacts;
 /** Solved and native body landings, for the application's audio director. */
 set onBodyImpact(listener:((impact:BodyImpactCue)=>void)|undefined){this.bodyImpacts.onImpact=listener;}
 private liveGame?:DepthGame;
 private readonly strikePosition = (id:number) => this.actors.get(id)?.strikeSocket?.(this.recoveryPosition);
 private fadingStrikeOwner=-1;
 private readonly actorPosition = (id:number) => this.actors.get(id)?.body.getWorldPosition(this.recoveryPosition);
 private pendingShots:GameEffect[]=[];private shotSocket=new T.Vector3();
 private reflection:RoomReflectionCapture;private roomWidth=0;private roomHeight=0;private roomEnvironment:ShipEnvironment='cryogenics';private recoveringGraphics=false;private loseGraphics=()=>{this.presentSpecimen(undefined,0,true);this.frameQueue.reset();this.graphicsGeneration++;this.initializedTextures=new WeakMap();this.introspectedPrograms=new WeakSet();for(const target of this.preparationTargets)target.dispose();this.preparationTargets.clear();this.recoveringGraphics=true;this.roomDepth.detach();this.contextResources.track(this.scene);this.contextResources.track(this.hudScene);this.contextResources.invalidate();this.reflection.invalidate(true);this.post.invalidate();this.lighting.invalidateShadows();};private restoreGraphics=()=>{
  this.shadowsDirty=true;this.recoveringGraphics=true;
  const generation=this.graphicsGeneration;
  // An in-flight room warmup belongs to the lost context, even while it waits on assets.
  if(this.roomWarmPending)this.warmAgain=true;
  else this.queueRoomWarmup();
  void this.finishGraphicsRecovery(generation);
 };
 private async finishGraphicsRecovery(generation:number){
  try{
   while(this.roomWarmPending&&generation===this.graphicsGeneration)await this.roomWarmWork;
  }catch{
   // queueRoomWarmup reports preparation failures and the renderer can still draw.
  }
  if(!this.disposed&&generation===this.graphicsGeneration)this.recoveringGraphics=false;
 }
 private focus=new T.Vector3(18,0,14);private raycaster=new T.Raycaster();private ground=new T.Plane(new T.Vector3(0,1,0),0);
 private mapShadowPending=false;
 private post:PostPipeline;private tier:GraphicsTier='high';private shadowTime=0;private shadowsDirty=true;
 private options:GraphicsOptions=GRAPHICS_PRESETS.high;
 private storyCamera=new StoryCamera();
 private lastLight=new LastLight();
 private orchard=new OrchardRow();
 private vaultNode?:RunNode;
 private marineEnvelope=new DrawnMarineEnvelope();private roomCombatFraming=new RoomCombatFraming();private cameraRig=new CameraRig();private viewHeight=13;private viewWidth=13;private desiredFocus=new T.Vector3();private screenPoint=new T.Vector3();private screenTarget=new T.Vector3();private bulletColor=new T.Color();private playerVelocity={x:0,y:0};private attachedLight={x:0,y:1,z:0,color:0xffffff,intensity:1,distance:3,duration:.1,priority:1};
 hudCoachedTargetId:number|null=null;
 private aimOffsetTarget = new T.Vector2();
 private bossOffsetTarget = new T.Vector2();
 private cameraPlan: CameraPlan = { x: 0, z: 0, zoom: 1, zoomFloor: 0, fresh: true, smallX: false, smallZ: false };
 private impulseOffset = new T.Vector2();
 private readonly reconcileCameraFocus = (dx: number, dz: number) => this.cameraRig.reconcileFocus(dx, dz);
 private hudFraming=new HudCombatFraming();
 private actorLODStudy:'auto'|'full'|'low'='auto';
 setActorLODStudy(mode:'auto'|'full'|'low'){this.actorLODStudy=mode;}
 private readonly lodDistances=new Float64Array(4);
 private cameraContactHeight=(id:number)=>this.actors.get(id)?.height??3.2;
 /** Current effective CSS-pixel HUD reservations; invalid or oversized values are bounded. */
 get hudInsets():HudInsets{return this.hudFraming?.insets??ZERO_HUD_INSETS;}
 /** Bounded renderer-only camera proof for the opt-in capture adapter. */
 get combatFramingDiagnostics(){const framing=this.hudFraming?.diagnostics;return framing?{...framing,roomConstraints:this.roomCombatFraming?.diagnostics}:undefined;}
 /** Reserve the actual desktop HUD. Defaults to zero; no DOM query or simulation mutation. */
 setHudInsets(insets:HudInsets){const framing=this.hudFraming??=new HudCombatFraming();framing.resize(this.viewportWidth,this.viewportHeight);framing.setInsets(insets);}
 private viewportSize?:{width:number;height:number};
 /** CSS viewport dimensions sampled on resize, shared with pooled DOM projection. */
 get viewportWidth(){return this.viewportSize?.width??this.canvas.clientWidth;}
 get viewportHeight(){return this.viewportSize?.height??this.canvas.clientHeight;}
 private readonly pointerNdc=new T.Vector2();
 private readonly pointerCenter=new T.Vector3();
 private readonly pointerScale=new T.Vector3();
 private readonly pointerHit=new T.Vector3();
 private readonly pointerRay=new T.Ray();
 private readonly pointerAimPlane=new T.Plane(new T.Vector3(0,1,0),0);
 private readonly pointerTorso=new T.Vector3();
 private readonly unitSphere=new T.Sphere(new T.Vector3(),1);
 private readonly ejectSocket=new T.Vector3();
 get pointerBounds(){return this.canvasRect??this.canvas.getBoundingClientRect();}
 private canvasRect?:DOMRect;private projectedPlayer?:{left:number;top:number;right:number;bottom:number};
 private visiblePoint=new T.Vector3();private activePoolIds=new Set<number>();private activeActorIds=new Set<number>();private activeNestIds=new Set<number>();private healthEntries:HealthBarEntry[]=Array.from({length:128},()=>({x:0,z:0,height:0,health:0,maxHealth:1,elite:false,armor:0,maxArmor:0}));
 private motionChanged=()=>this.applyQuality();
 private motionQuery=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null;
 private crowdRim=0;
 private disposed=false;private time=0;private recoil=0;private recoilWeapon:WeaponId='pistol';private roomKey='';private roomRevision=-1;
 private firstMapFrame=true;
 private projectileMaterial:T.MeshBasicMaterial;
 private bulletMesh:T.InstancedMesh;
 private rocketMesh:T.InstancedMesh;
 private grenadeMesh:T.InstancedMesh;
 private plasmaMesh:T.InstancedMesh;
 private projectileMeshes:T.InstancedMesh[];
 private dummy=new T.Object3D();private buildLooks=new BuildLooks();private buildSignature?:BuildSignature;private lookHot=new T.Color();
 private readonly pickupInstances:PickupInstances;
 private colliderDebug=false;
 setColliderDebug(visible:boolean){this.colliderDebug=visible;showIncidentColliders(this.world,visible);}
 private warning=new T.Group();private poolMeshes=new Map<number,T.Mesh<T.BufferGeometry,AcidPoolMaterial>>();private menuActors=new T.Group();private menuMarine=marine();private menuAlien=alien('brute');private lastMenu=false;private menuThreatClock=0;
 private title=new TitlePresentation(this.scene);
 private readonly conditionVisuals=new ShipConditionVisuals(UNIT);
 private readonly floorChoiceMarkers=new FloorChoiceMarkers();
 private readonly siegeBoundary=new SiegeBoundary(UNIT);
 readonly frameQueue:CombatFrameQueue;
 constructor(readonly canvas:HTMLCanvasElement,assetRenderer?:T.WebGLRenderer,pickupTemplates?:T.Group){
  this.pickupInstances=new PickupInstances(pickupTemplates);
  this.renderer=assetRenderer??new T.WebGLRenderer({canvas,antialias:false,alpha:false,stencil:true});
  this.frameQueue=new CombatFrameQueue(this.renderer.getContext() as WebGL2RenderingContext);
  // Scene roots remain identity; only moving descendants compose local matrices.
  this.scene.matrixAutoUpdate=false;this.hudScene.matrixAutoUpdate=false;
  this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.22;
  this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFShadowMap;this.renderer.shadowMap.autoUpdate=false;this.renderer.info.autoReset=false;
  this.hudScene.add(this.healthBars.root);this.scene.add(this.afflictions.root);
  this.scene.background=new T.Color(0x081014);this.scene.fog=new T.FogExp2(0x102027,.014);
  this.reflection=new RoomReflectionCapture(this.renderer,this.scene);this.canvas.addEventListener('webglcontextlost',this.loseGraphics);this.canvas.addEventListener('webglcontextrestored',this.restoreGraphics);this.motionQuery?.addEventListener('change',this.motionChanged);
  // Use this frame's joint matrices after the scene update and before
  // Three uploads the shared contact batch, including during recovery.
  this.scene.onBeforeRender=()=>this.contacts.end(this.keyLightDir,this.tier==='high'&&this.options.ambientOcclusion);
  this.scene.add(this.lighting.root,this.contacts.mesh,this.floorChoiceMarkers.root,this.siegeBoundary.root,this.conditionVisuals.root,this.pincerPresentation.root);
  // Shared pickup/nest finishes can appear after a kill in a different room.
  // Match their future shaders to the retained generic material family before preparation.
  for(const material of Object.values(MAT))optimizeLocalLights(material);
  this.surfaces=new EnvironmentMaterials(this.renderer.capabilities.getMaxAnisotropy());this.floorMaterial=this.surfaces.floor;this.materialWarmup=new MaterialWarmup(this.surfaces);this.scene.add(this.materialWarmup.root);this.materialWarmup.register(this.title.root);this.materialWarmup.register(this.conditionVisuals.root);this.pincerPresentation.registerWarmup(root=>this.materialWarmup.register(root));this.conditionVisuals.update(null,false,false);
  this.scene.add(this.world,this.player.root,this.pickupInstances.root);this.materialWarmup.register(this.pickupInstances.root);
  this.muzzle=new T.PointLight(0xffc679,0,5.5,2);this.scene.add(this.muzzle);
  this.effects=new AttackEffects(this.scene,undefined,this.world);this.effects.setPriorityScene(this.hudScene);
  this.afflictions.setVfxEngine(this.effects.vfx);
  this.materialWarmup.register(this.effects.vfx.root);
  this.materialWarmup.register(this.effects.ichor.batch.mesh);
  for(const hostile of this.effects.hostileWarmupMeshes)this.materialWarmup.register(hostile);
  this.effects.ichor.bindBoots(this.player.root);
  this.bodyImpacts=new BodyImpacts(this.effects,this.cameraRig,(id,out)=>{
   const corpse=this.corpses.find(c=>c.id===id),anchor=this.ragdolls.position(id);
   if(!corpse&&!anchor)return false;
   out.x=anchor?.x??corpse!.x;out.z=anchor?.z??corpse!.y;
   out.solved=this.ragdolls.isActive(id);
   out.below=!!anchor&&anchor.y<-.85;
   out.airborne=!!this.liveGame?.flight(id)||this.ragdolls.has(id)&&!this.ragdolls.touchingDeck(id);
   return true;
  });
  this.effects.setFeedback({flash:event=>this.lighting.pool.flash({x:event.position.x,y:event.position.y,z:event.position.z,color:event.color,intensity:event.intensity,distance:event.radius,duration:event.duration,priority:event.priority},true),shockwave:event=>this.post.distortion.shockwave(event.position.x,event.position.z,event.radius,event.strength*.012,event.duration),heat:event=>this.post.distortion.heat(event.position.x,event.position.z,event.radius,event.strength*.012,event.duration),implode:event=>this.post.distortion.implode(event.position.x,event.position.z,event.radius,event.strength*.012,event.duration),bounce:event=>emitCastPulse(event.position.x,event.position.z,event.radius,event.color,event.strength,event.duration,this.tier==='low')});


  // Opaque rounds write depth. Exclude their pixels from the deck ink
  // pass so the depth step doesn't draw black rims around every pellet.
  this.projectileMaterial=new T.MeshBasicMaterial({color:0xffffff,vertexColors:true});
  const initProjectilePool=(geometry:T.BufferGeometry,capacity:number)=>{
   const mesh=new T.InstancedMesh(geometry,this.projectileMaterial,capacity);
   mesh.userData.containmentInkBlock=true;
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
   mesh.setColorAt(0,this.bulletColor);
   mesh.frustumCulled=false;
   mesh.count=0;
   this.scene.add(mesh);
   this.materialWarmup.register(mesh);
   return mesh;
  };
  this.bulletMesh=initProjectilePool(createProjectileGeometry(),320);
  this.rocketMesh=initProjectilePool(createRocketProjectileGeometry(),48);
  this.grenadeMesh=initProjectilePool(createGrenadeProjectileGeometry(),32);
  this.plasmaMesh=initProjectilePool(createPlasmaBoltGeometry(),160);
  this.projectileMeshes=[this.bulletMesh,this.rocketMesh,this.grenadeMesh,this.plasmaMesh];
  this.buildSignature=new BuildSignature(this.scene);
  this.post=new PostPipeline(this.renderer,this.scene,this.camera);this.post.setOptions(this.options,this.tier);
  // V2: public pooled feedback services, constructed before shader preparation.
  this.interimAbilities.setHostilePrioritySource(this.effects);
  this.interimAbilities.setVfxEngine(this.effects.vfx);
  this.interimAbilities.bind({
   marineMuzzle:target=>this.player?.muzzleWorld?.(target),
   statusActor:id=>id===-1?this.queen??undefined:this.actors.get(id)??this.corpses.find(c=>c.id===id)?.model,
   lights:this.lighting.pool,
   distortion:this.post.distortion,
   camera:this.cameraRig,
   presentation:this.post,
   emitCastBounce:(x,z,radius,colorHex,strength,duration)=>emitCastPulse(x,z,radius,colorHex,strength,duration,this.tier==='low'),
  });
  // Boss telegraphs share the prepared hostile priority batch.
  this.scene.add(this.warning);this.warning.visible=false;
  this.menuActors.add(this.menuMarine.root,this.menuAlien.root);this.menuMarine.root.scale.setScalar(1.9);this.menuMarine.setAimPitch?.(TITLE_STAGE.marine.aimPitch);this.menuAlien.root.scale.set(1.95,1.22,1.95);this.menuAlien.root.traverse(o=>{if(o instanceof T.Mesh)for(const m of Array.isArray(o.material)?o.material:[o.material])if(m instanceof T.MeshStandardMaterial)m.color.multiplyScalar(.68);});this.menuAlien.setStageLight?.(.55);styleTitleActor(this.menuMarine.root,true);styleTitleActor(this.menuAlien.root,false);this.scene.add(this.menuActors);
  configureCinematicLayers(this.title.root,this.menuActors,this.lighting,this.contacts.mesh,this.muzzle);
  skipHiddenTransforms(this.title.root);
  skipHiddenTransforms(this.menuActors);
  skipHiddenTransforms(this.materialWarmup.root);
  this.contextResources.track(this.scene);this.contextResources.track(this.hudScene);this.resize();
 }
 setPlacementPreview(value:Parameters<AbilityVisuals['setPlacementPreview']>[0]){
  this.interimAbilities.setPlacementPreview(value);
 }
 private graphicsAblation: GraphicsAblation | null = null;
 /** Apply one validated debug-only change before preparing the measured room. */
 setGraphicsAblation(value: unknown){
  const ablation=resolveGraphicsAblation(value);
  if(!ablation)throw Error("Unknown graphics ablation");
  this.graphicsAblation=ablation;
  setSurfacePaintDiagnostic(ablation!=="surfacePaint");
  this.post.diagnosticInkWear=ablation!=="inkWear";
  this.post.diagnosticFinalAA=ablation!=="finalAA";
  this.post.diagnosticSoftDepth=ablation!=="softDepth";
  this.post.adaptive.minimumScale=ablation==="adaptive80"?.8:RENDER_BUDGET.adaptiveMinScale;
  this.applyQuality();
  this.queueRoomWarmup();
 }
 get qualityTier(){return this.tier;}
 /** Current immutable settings; selecting a tier resets its overrides. */
 get graphicsOptions(){return this.options;}
 /** Apply presentation settings without changing deterministic game state. */
 setGraphicsOptions(partial:Partial<GraphicsOptions>){
  const previous=this.options??GRAPHICS_PRESETS[this.tier??'high'];this.options=resolveGraphicsOptions(this.options??GRAPHICS_PRESETS.high,partial);this.applyQuality();if(this.materialWarmup&&(previous.dynamicLights!==this.options.dynamicLights||previous.shadows!==this.options.shadows||previous.atmosphere!==this.options.atmosphere||(this.tier==='low'&&(previous.inkOutlines==='off')!==(this.options.inkOutlines==='off'))))this.queueRoomWarmup();
 }
 setQuality(value:'high'|'low'='high'){
  const previous=this.options,priorTier=this.tier;
  this.tier=value==='low'?'low':'high';
  this.options=GRAPHICS_PRESETS[this.tier];
  if(priorTier!==this.tier&&this.rooms.size){
   if(this.tier==='low')this.roomDepth.detach();
   this.contextResources.releaseTierPrograms();
  }
  this.ragdolls.setQuality(this.tier);
  this.trimCorpses(true);
  this.applyQuality();
  if(this.materialWarmup&&(priorTier!==this.tier||previous?.dynamicLights!==this.options.dynamicLights||
   previous?.shadows!==this.options.shadows||previous?.atmosphere!==this.options.atmosphere||
   (this.tier==='low'&&(previous?.inkOutlines==='off')!==(this.options.inkOutlines==='off'))))this.queueRoomWarmup();
 }
 private applyQuality(){
  this.bodyImpacts.low=this.tier==='low';this.bodyImpacts.reduced=!!this.motionQuery?.matches;
  this.remains.motion=this.motionQuery?.matches?0:1;
  if(this.tier==='low')this.reflection?.releasePrograms();this.pickupInstances?.setLow(this.tier==='low');this.shadowsDirty=true;if(this.muzzle)this.muzzle.visible=this.options.dynamicLights;this.lighting?.setQuality(this.tier,this.options.dynamicLights,this.options.atmosphere,this.options.flashIntensity*(this.motionQuery?.matches?.5:1),this.options.shadows,this.graphicsAblation==='halfLightPool');this.renderer.shadowMap.enabled=!!this.lighting?.shadowed;this.post?.setOptions(this.motionQuery?.matches?{...this.options,distortion:false,lensEffects:false}:this.options,this.tier);this.effects?.setOptions({...this.options,tier:this.tier,reducedMotion:!!this.motionQuery?.matches});this.interimAbilities?.setOptions?.(this.options,this.tier,!!this.motionQuery?.matches);this.afflictions?.setOptions({...this.options,tier:this.tier,reducedMotion:!!this.motionQuery?.matches});this.atmosphere?.setOptions(this.graphicsAblation==='atmosphereLayers'?{atmosphere:false}:this.options,this.tier,!!this.motionQuery?.matches);this.backdrop?.setQuality(this.tier);this.player?.setFlashIntensity?.(this.options.flashIntensity);for(const actor of this.actors?.values()??[])actor.setFlashIntensity?.(this.options.flashIntensity);this.queen?.setFlashIntensity?.(this.options.flashIntensity);for(const corpse of this.corpses??[])corpse.model.setFlashIntensity?.(this.options.flashIntensity);setCeilingQuality(this.world,this.tier==='high');setOriginalShipKitQuality(this.world,this.tier==='high');setEnvironmentalStoryOptions(this.world,this.tier==='high'&&this.options.atmosphere);this.resize();}
 // The compositor retains the last presented canvas while a modal is open.
 // A resize (including quality/recovery), late asset or new effect needs a fresh draw.
 private frameRevision=0;
 get presentationRevision(){return this.frameRevision;}
 get intermissionSettled(){
  return !this.roomLoading&&!this.arrivalReleases.size
   &&!this.corpses.some(c=>c.pendingEffect||c.evictAge!==undefined||this.ragdolls.isActive(c.id)
    ||c.age<dissolveStart(c)+DISSOLVE_DURATION)
   &&!this.ragdolls.snapshot().movingParts
   &&!this.supportSetup.hasMotion&&!this.effects.hasMotion&&(!this.corpses.length||!this.ragdolls.snapshot().falling);
 }
 resize(){
  this.frameQueue.reset();
  this.frameRevision++;
  this.canvasRect=this.canvas.getBoundingClientRect();
  const w=window.innerWidth,h=window.innerHeight,post=this.tier==='high';
  const maxPixels=post?8_500_000:4_000_000;
  const areaCap=Math.sqrt(maxPixels/Math.max(1,w*h));
  const basePixelRatio=Math.min(Math.max(1,devicePixelRatio||1),post?2:1.5,Math.max(1,areaCap));
  const ratio=basePixelRatio*this.options.resolutionScale;
  const width=Math.round(w*ratio),height=Math.round(h*ratio);
  const logicalWidth=logicalExtent(width,ratio),logicalHeight=logicalExtent(height,ratio);
  // Preparation also calls resize. Avoid clearing the canvas on a same-size
  // request and use its integer dimensions for the post targets.
  if(this.renderer.getPixelRatio()!==ratio||this.canvas.width!==width||this.canvas.height!==height){
   this.renderer.setDrawingBufferSize(logicalWidth,logicalHeight,ratio);
  }else this.renderer.setViewport(0,0,logicalWidth,logicalHeight);
  this.effects?.setPriorityViewport(this.canvas.width,this.canvas.height);
  this.post.setSize(this.canvas.width,this.canvas.height);
  const viewport=this.viewportSize??={width:0,height:0};viewport.width=this.canvas.clientWidth??Math.round(this.canvasRect.width);viewport.height=this.canvas.clientHeight??Math.round(this.canvasRect.height);this.hudFraming?.resize(viewport.width,viewport.height);
  const view=h>w?18:COMBAT_VIEW_HEIGHT;this.viewHeight=view;this.viewWidth=view*w/h;
  if(this.camera instanceof T.OrthographicCamera){
   this.camera.left=-this.viewWidth/2;this.camera.right=this.viewWidth/2;this.camera.top=view/2;this.camera.bottom=-view/2;
  }else{
   this.camera.aspect=w/h;
   // The overview rig looks down from >24 m. Reserve D24 precision for
   // millimetre-scale joints at deck distance instead of the empty foreground.
   this.camera.near=2;
  }
  this.camera.far=160;this.camera.updateProjectionMatrix();
 }
 /** Switch projection for matched-framing art review; perspective is the shipping default. */
 setCameraProjection(projection:'orthographic'|'perspective'){
  if((projection==='perspective')===(this.camera instanceof T.PerspectiveCamera))return;
  this.camera=projection==='perspective'?new T.PerspectiveCamera(28):new T.OrthographicCamera();
  this.post.setCamera(this.camera);this.resize();this.cameraRig.apply(this.camera,this.lastMenu?1.23:this.cameraRig.currentZoom,this.viewHeight,this.options.screenShake);
 }
 /** Choose the filmic operator for matching-scene art review. */
 setToneMapping(operator:'aces'|'agx'){this.post.setToneMapping(operator);}
 /** Select the AO implementation for measured matching-scene review. */
 setAmbientOcclusionAlgorithm(algorithm:'contact'|'gtao'){this.post.setAmbientOcclusionAlgorithm(algorithm);}
 /** Renderer-only camera feedback for future combat ability integrations. */
 addTrauma(amount:number){this.cameraRig.addTrauma(amount);}
 kick(angle:number,amount:number){this.cameraRig.kick(angle,amount);}
 punch(amount:number,ms:number){this.cameraRig.punch(amount,ms);}
 /** Build each finite presentation once, then warm combat materials with
  * the story reactor and the starting room's lighting layouts. */
 async prepareExpedition(first:RunNode,report:(percent:number,label:string,note:string)=>void){
  const generation=this.graphicsGeneration, nodes=expeditionRooms();
  this.vaultNode=nodes.find(node=>node.templateId==='passenger-vault'&&!node.arena);
  const paint=()=>new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
  this.assembling=true;
  try{
   await Promise.all([this.surfaces.ready,this.prepareAbilityAssets(),this.deckMaps.prepare(),prepareKitAssets()]);
   for(const [index,node] of nodes.entries()){
    const name=expeditionTemplate(node).name;
    report(32+51*index/nodes.length,'Preparing decks',`${index+1} / ${nodes.length}   ·   ${node.arena?'Infinite · ':''}${name}`);
    await paint();
    this.checkGraphicsGeneration(generation);
    this.loadRoom(node);
    await this.room.ready();
    this.checkGraphicsGeneration(generation);
    if(this.kitDressing?.state==='fallback')throw new Error('Could not load '+name);
    this.freezeRoomTransforms();
    this.room.walls.prepare(this.world);
    this.ragdolls.setRoom(expeditionTemplate(node),this.world,this.infiniteDeck);
    registerGeometry(this.world);
    // Register the exact depth and lit variants once, including for a Low
    // start followed by a switch to High. Low never attaches proxies for play.
    this.roomDepth.prepare(this.scene,this.world);
    this.materialWarmup.register(this.roomDepth.root);
    this.roomDepth.detach();
    this.materialWarmup.register(this.world);
    this.contextResources.track(this.world,{room:true});
    this.captureRoomReflections();
   }
  }finally{this.assembling=false;}
  const reactor=nodes.find(node=>node.templateId==='manual-control-chamber')!;
  for(const [index,node] of [reactor,first].entries()){
   const stage=index?'Finishing combat effects':'Compiling lighting and shadows';
   report(83+index*10,'Preparing graphics',stage+'…');
   await paint();
   this.checkGraphicsGeneration(generation);
   this.loadRoom(node);
   this.compileProgress=(done,total)=>report(83+index*10+(index?6:9)*done/total,'Preparing graphics',stage+' · '+done+' / '+total);
   try{
    this.queueRoomWarmup();
    while(this.roomWarmPending)await this.roomWarmWork;
   }finally{this.compileProgress=undefined;}
  }
  this.checkGraphicsGeneration(generation);
  this.prepareDeathPhysics(first);
 }
 /** Only during startup, while the effect pools are still empty. */
 prepareContactEffects(deck:DepthGame['geometry'], impacts:readonly GameEffect[]){
  this.effects.prepareContact(deck,impacts);
 }
 // Loading a room builds static colliders but never exercises articulated
 // bodies. Run the first joint solves off-scene so the first kill doesn't
 // compile them during combat or touch a prepared room's contact history.
 private prepareDeathPhysics(first:RunNode){
  const room=expeditionTemplate(first),x=room.spawn.x/UNIT,z=room.spawn.y/UNIT;
  const physics=new DeathRagdolls(),model=this.actorPool.take('crawler');
  try{
   physics.setRoom(room);
   const release=this.remains.releaseInto(()=>physics);
   // Fit the actual wounded skin, including both limb sockets and the
   // axial cut, at each detail level. No event enters the game or audio.
   for(const low of [true,false])for(const side of [-1,1,0]){
    model.root.position.set(x,0,z);
    model.animate(0,1,0);
    setActorLOD(model.root,low);
    const angle=Math.PI/2-model.root.rotation.y+side*Math.PI/2;
    model.damage?.impact({type:'hit',targetId:1,x,y:z,weapon:'shotgun',pellets:3,
     damage:40,lethal:true,precision:side===0?true:undefined},angle);
    model.damage?.finish(release,false,0);
    if(physics.add(1,model,'crawler',{x:1,z:0},'none',{hit:{x,z,angle,weapon:'shotgun'}})){
     for(let i=0;i<2;i++)physics.update(1/120,x,z);
    }
    physics.reset();
    model.reset?.();
   }
  }finally{
   physics.dispose();
   this.actorPool.release(model);
  }
 }
 /** Debug fixtures select the same ready room as a native transition. */
 async prepare(node:RunNode){
  while(this.roomWarmPending)await this.roomWarmWork;
  this.loadRoom(node);
  while(this.roomWarmPending)await this.roomWarmWork;
 }
 /** Serialize room preparation, keeping input blocked until every actual material is ready. */
 private queueRoomWarmup(){
  if(this.assembling||!this.rooms.size)return;
  if(this.roomWarmPending){if(this.roomWarmCompiling)this.warmAgain=true;return;}
  this.roomWarmPending=true;this.roomWarmCompiling=false;const world=this.world,generation=this.graphicsGeneration,timing=this.preparationTiming,waitStarted=performance.now();
  const ready=[this.surfaces.ready,this.room.ready(),this.prepareAbilityAssets()];
  this.roomWarmWork=Promise.all(ready).then(async()=>{if(this.disposed||this.world!==world||generation!==this.graphicsGeneration||this.renderer.getContext().isContextLost())return;this.roomWarmCompiling=true;if(timing)timing.phases.assets=(timing.phases.assets??0)+performance.now()-waitStarted;const captureStarted=performance.now();this.captureRoomReflections();if(timing)timing.phases.reflection=(timing.phases.reflection??0)+performance.now()-captureStarted;const warmStarted=performance.now();await this.prepareScene();if(timing){timing.phases.warm=(timing.phases.warm??0)+performance.now()-warmStarted;timing.total=performance.now()-timing.started;timing.programsAfter=this.renderer.info.programs?.length??0;timing.materialProfiles=this.materialWarmup?.profileCount??0;}}).catch(error=>{if(error!==PREPARATION_CANCELLED&&generation===this.graphicsGeneration&&!this.renderer.getContext().isContextLost())throw error;}).finally(()=>{
   this.roomWarmPending=false;this.roomWarmCompiling=false;const next=this.deferredRoom;this.deferredRoom=null;
   if(this.disposed)return;
   if(next)this.loadRoom(next.node,next.environment);
   if(this.warmAgain){this.warmAgain=false;this.queueRoomWarmup();}
  });
  void this.roomWarmWork.catch(error=>console.error('Room graphics preparation failed',error));
 }
 /** Decode and upload the shared atlas at startup and restore its GPU binding on recovery. */
 private async prepareAbilityAssets(){
  const generation=this.graphicsGeneration;
  await Promise.all([this.interimAbilities.prepare(),this.pickupInstances.prepare(this.renderer,root=>this.materialWarmup.register(root)),this.effects.vfxMeshesReady]);this.checkGraphicsGeneration(generation);
  this.materialWarmup.register(this.effects.vfx.root);
  this.materialWarmup.register(this.effects.ichor.batch.mesh);
  for(const hostile of this.effects.hostileWarmupMeshes)this.materialWarmup.register(hostile);
  const root=this.interimAbilities.root;
  if(this.abilityWarmupRoot!==root){
   this.materialWarmup?.register(root);this.contextResources?.track(root);this.abilityWarmupRoot=root;
  }
 }
 private compileProgress?: (done:number,total:number)=>void;
 /** Generation-aware polling avoids Three's uncancellable async callbacks on a lost context. */
 private async compilePrepared(scene:T.Scene|T.Group,camera:T.Camera,targetScene?:T.Scene){
  const generation=this.graphicsGeneration;this.checkGraphicsGeneration(generation);const timing=targetScene?null:this.preparationTiming,submitted=performance.now();if(timing)timing.compilePasses++;this.renderer.compile(scene,camera,targetScene);if(timing)timing.phases.compileSubmission=(timing.phases.compileSubmission??0)+performance.now()-submitted;const waitStarted=performance.now();
  const programs=(this.renderer.info.programs??[]).slice() as unknown as {program?:unknown;isReady?:()=>boolean;getUniforms?:()=>unknown;getAttributes?:()=>unknown}[];
  const progress=scene===this.scene?this.compileProgress:undefined;
  let previous=-1;
  for(;;){
   this.checkGraphicsGeneration(generation);
   let done=0;
   for(const program of programs)if(('program' in program&&program.program===undefined)||!program.isReady||program.isReady())done++;
   if(done!==previous&&programs.length)progress?.(done,programs.length);
   previous=done;
   if(done===programs.length)break;
   await new Promise<void>(resolve=>setTimeout(resolve,10));
  }
  const ready=this.introspectedPrograms??=new WeakSet<object>();
  for(const program of programs){
   if(('program' in program&&program.program===undefined)||ready.has(program))continue;
   const started=performance.now();
   program.getUniforms?.();program.getAttributes?.();ready.add(program);
   if(timing)timing.phases.introspection=(timing.phases.introspection??0)+performance.now()-started;
  }
  if(timing)timing.phases.compileWait=(timing.phases.compileWait??0)+performance.now()-waitStarted;
 }
 private checkGraphicsGeneration(generation:number){if(this.disposed||generation!==this.graphicsGeneration||this.renderer.getContext().isContextLost())throw PREPARATION_CANCELLED;}
 private freezeRoomTransforms(){freezeStaticRoom(this.world);}
 // Compilation prepares programs, but Three uploads instance attributes only
 // for visible draws. Include the real pools even when their count is zero.
 // A tier change or context restore can also enter here with live instances.
 private warmInstanceBuffers(scene:T.Scene,pools:T.Object3D[],camera:T.Camera=this.camera,marks:T.Object3D[]=[]){
  // Dormant markers are still at the world origin, often far outside the
  // first room. Touch their buffers in the same offscreen pass as the pools.
  const hidden=pools.concat(marks).filter(object=>!object.visible);
  const culled=marks.filter(object=>object.frustumCulled);
  for(const object of hidden)object.visible=true;
  for(const object of culled)object.frustumCulled=false;
  try{this.renderer.render(scene,camera);}
  finally{
   for(const object of culled)object.frustumCulled=true;
   for(const object of hidden)object.visible=false;
  }
 }
 private async prepareScene(){
  const generation=this.graphicsGeneration;this.freezeRoomTransforms();
  const warm:T.Group=new T.Group(),models:ActorModel[]=[];this.scene.add(warm);
  const cuts=new T.Group(),preparedCuts=new Set<T.BufferGeometry>();
  warm.add(cuts);
  let sliceStarted=performance.now();
  // Yield by CPU work rather than per texture: timer clamping used to add hundreds
  // of milliseconds of idle delay to every already-cached room entry.
  const yieldTask=async()=>{if(performance.now()-sliceStarted<8)return;await new Promise<void>(resolve=>setTimeout(resolve,0));sliceStarted=performance.now();};
  const shadowEnabled=this.renderer.shadowMap.enabled,mapping=this.renderer.toneMapping,originalTarget=this.renderer.getRenderTarget(),warmTarget=new T.WebGLRenderTarget(64,64,{type:T.HalfFloatType}),restoreMaterials=this.materialWarmup.prepare(),restoreAtmosphere=this.atmosphere.prepare(),restoreBackdrop=this.backdrop.prepare(),restoreArena=this.arena.prepare();
  this.preparationTargets.add(warmTarget);
  const actorsStarted=performance.now();
  try{
   const prepareActor=async(kind:string,elite=false,champion?:'warden'|'matron',low=false)=>{
    const m=this.actorPool.take(kind,elite,champion);
    models.push(m);
    m.prepare?.();
    if(champion)m.setThreat?.(0,null,champion,1);
    m.animate(0,1,0);
    if(low)setActorLOD(m.root,true);
    prepareBodyShapes(m.root);
    const skin=m.damage?.skin;
    if(skin&&!elite&&!champion&&!preparedCuts.has(skin.geometry)){
     // Multiple crawlers can shed the same part in one shotgun volley.
     // Reserve each regular LOD once, leaving rarer variants on demand.
     preparedCuts.add(skin.geometry);
     this.remains.prepareWave(cuts,skin,kind==='crawler'?5:swarms(kind)||shoots(kind)?2:1);
    }
    m.root.position.copy(this.focus);
    warm.add(m.root);
    await yieldTask();
   };
   for(const [kind,{regular,elite}] of Object.entries(WAVE_RESERVES)){
    // One ordinary rig exercises the lower LOD. The Warden borrows
    // a Brute rig, while the Matron has a separate pool of her own.
    for(let i=0;i<regular;i++){
     await prepareActor(kind,false,kind==='brute'&&i===1?'warden':undefined,i===regular-1);
    }
    for(let i=0;i<elite;i++)await prepareActor(kind,true);
   }
   await prepareActor('carrier',false,'matron');
   await prepareActor('queen');
   const sample=models.find(m=>m.damage)?.damage;
   if(sample)this.remains.prepare(warm,sample.skin);
   for(const id of ['pistol','rifle','shotgun','plasma','rocket'] as const){this.player.equip?.(id);this.player.animate(0,0,0);await yieldTask();}this.player.equip?.('shotgun');useActorContactShadows(this.player.root,true);
   if(this.preparationTiming)this.preparationTiming.phases.actors=performance.now()-actorsStarted;
   this.scene.traverse(object=>{if(object instanceof T.Mesh)for(const material of Array.isArray(object.material)?object.material:[object.material])if(material instanceof T.MeshStandardMaterial&&!material.userData.retainedRoomWarmup)optimizeLocalLights(material);});
   registerGeometry(this.scene);registerGeometry(this.player.root,GEOMETRY_CLASSES.marine);registerGeometry(this.menuMarine.root,GEOMETRY_CLASSES.marine);registerGeometry(this.menuAlien.root,GEOMETRY_CLASSES.enemy);for(const model of models)registerGeometry(model.root,GEOMETRY_CLASSES.enemy);for(const model of this.actors.values())registerGeometry(model.root,model.root.userData.containmentGeometryClass??GEOMETRY_CLASSES.enemy);if(this.queen)registerGeometry(this.queen.root,GEOMETRY_CLASSES.boss);
   if(this.tier==='high')this.roomDepth.prepare(this.scene,this.world);
   this.contextResources?.track(this.scene);this.contextResources?.track(this.hudScene);
   const textures=new Set<T.Texture>();this.scene.traverse(o=>{if(o instanceof T.Mesh)for(const material of Array.isArray(o.material)?o.material:[o.material])for(const value of Object.values(material))if(value instanceof T.Texture)textures.add(value);});
   // Only the active room is in the scene. The custom light
   // samplers of cached rooms must also survive a context replacement.
   for(const room of this.rooms.values()){
    const texture=room.map?.deckTexture;
    if(texture){
     this.contextResources.trackTexture(texture);
     textures.add(texture);
    }
   }
   const targetAnisotropy=Math.min(8,this.renderer.capabilities.getMaxAnisotropy());
   const uploadsStarted=performance.now();for(const texture of textures){this.checkGraphicsGeneration(generation);const flagged=texture as T.Texture&{isRenderTargetTexture?:boolean;isDepthTexture?:boolean;isCubeTexture?:boolean};if(!flagged.isRenderTargetTexture&&!flagged.isDepthTexture&&!flagged.isCubeTexture&&(texture.minFilter===T.LinearMipmapLinearFilter||texture.minFilter===T.LinearMipmapNearestFilter)&&texture.anisotropy<targetAnisotropy)texture.anisotropy=targetAnisotropy;const initialized=this.initializedTextures??=new WeakMap<T.Texture,number>();if(initialized.get(texture)!==texture.version){this.renderer.initTexture(texture);initialized.set(texture,texture.version);if(this.preparationTiming)this.preparationTiming.textureUploads++;}await yieldTask();}
   if(this.preparationTiming)this.preparationTiming.phases.uploads=performance.now()-uploadsStarted;
   this.camera.position.copy(this.focus).add(new T.Vector3(0,26,19));this.camera.lookAt(this.focus);this.scene.updateMatrixWorld(true);
   // Prepare the selected configuration. Graphics-setting changes hold readiness
   // and come through this same queue; warming six unused configurations here
   // multiplied the retained library again at the reactor's different key type.
   this.applyQuality();
   this.renderer.setRenderTarget(this.tier==='high'?warmTarget:null);this.renderer.toneMapping=this.tier==='high'?T.NoToneMapping:T.ACESFilmicToneMapping;
   this.renderer.setViewport(0,0,64,64);this.renderer.setScissor(0,0,64,64);this.renderer.setScissorTest(true);
   await this.compilePrepared(this.scene,this.camera);
   const uploadStarted=performance.now();
   const restoreRigVariants=this.player.prepareRigVariants?.();
   const restoreVfx=this.effects.vfx.warm();
   const ichorMesh=this.effects.ichor.batch.mesh;
   const prevIchorCount=ichorMesh.count;
   const seedIchor=prevIchorCount===0;
   if(seedIchor){
    this.dummy.position.set(0,-1000,0);
    this.dummy.scale.setScalar(0);
    this.dummy.updateMatrix();
    ichorMesh.setMatrixAt(0,this.dummy.matrix);
    ichorMesh.instanceMatrix.needsUpdate=true;
    const traceAttr=ichorMesh.geometry.getAttribute('trace') as T.InstancedBufferAttribute|undefined;
    if(traceAttr){traceAttr.setXYZW(0,0,0,0,0);traceAttr.needsUpdate=true;}
    ichorMesh.count=1;
   }
   const sceneHostile=this.effects.hostileWarmupMeshes.filter(m=>m.parent===this.scene);
   const hudHostile=this.effects.hostileWarmupMeshes.filter(m=>m.parent===this.hudScene);
   try{
    this.renderer.shadowMap.needsUpdate=true;
    const pickups=this.pickupInstances.root;
    this.warmInstanceBuffers(this.scene,[ichorMesh,...this.effects.vfx.warmupMeshes,...this.interimAbilities.warmupMeshes,...this.projectileMeshes,...sceneHostile,pickups,...pickups.children],this.camera,[
     ...this.flightDeckMarker.warmupMeshes,...this.surveyPostMarker.warmupMeshes,
     ...this.stationMarkers.warmupMeshes,...this.settlementMarks.warmupMeshes,
     ...this.floorChoiceMarkers.warmupMeshes,...this.siegeBoundary.warmupMeshes,
     ...this.pincerPresentation.warmupMeshes,
    ]);
   }
   finally{if(seedIchor)ichorMesh.count=prevIchorCount;restoreVfx();restoreRigVariants?.();}
   if(this.preparationTiming)this.preparationTiming.phases.warmRenderWithShadows=performance.now()-uploadStarted;
   // HUD skins and bars draw to the screen after HDR compositing, so they
   // require the screen color-space/tone-mapping program, not the HDR variant.
   this.renderer.setRenderTarget(null);this.renderer.toneMapping=mapping;
   this.contextResources.track(this.lastLight.scene);
   await this.compilePrepared(this.lastLight.scene,this.lastLight.camera);
   this.contextResources.track(this.orchard.scene);
   await this.compilePrepared(this.orchard.scene,this.orchard.camera);
   await this.compilePrepared(this.hudScene,this.camera);
   // Bind bars, damage rails and status pips against their actual output.
   // An empty scissor also protects a paused frame during graphics changes.
   const bars=this.healthBars.root,scissor=this.renderer.getScissor(new T.Vector4());
   this.renderer.setScissor(0,0,0,0);
   try{
    this.warmInstanceBuffers(this.hudScene,[bars,...bars.children,...hudHostile],this.camera,[
     ...this.supportSetup.warmupMeshes,...this.playerBeacon.warmupMeshes,
    ]);
    this.warmInstanceBuffers(this.lastLight.scene,this.lastLight.scene.children,this.lastLight.camera);
    this.warmInstanceBuffers(this.orchard.scene,this.orchard.scene.children,this.orchard.camera);
   }
   finally{this.renderer.setScissor(scissor);}
   this.renderer.setRenderTarget(this.playerBeacon.target);await this.compilePrepared(this.playerBeacon.maskScene,this.camera);
   this.renderer.setRenderTarget(this.tier==='high'?warmTarget:null);this.renderer.toneMapping=this.tier==='high'?T.NoToneMapping:T.ACESFilmicToneMapping;
   await this.post.prepare((scene,camera)=>this.compilePrepared(scene,camera));
   // The final sample above is the launcher. Start the next visible frame
   // from the live loadout without playing a draw from the warmup pose.
   this.player.resetMotion();
  }finally{
   // Return reserved meshes and detach borrowed skeletons before disposing the warmup group.
   cuts.clear();
   this.lighting.pool.setPrewarmCount(null);this.applyQuality();this.preparationTargets.delete(warmTarget);warmTarget.dispose();restoreMaterials();restoreArena();restoreBackdrop();restoreAtmosphere();this.renderer.setRenderTarget(originalTarget);this.renderer.toneMapping=mapping;this.renderer.shadowMap.enabled=shadowEnabled;this.renderer.setScissorTest(false);this.resize();for(const m of models)this.actorPool.release(m);disposeModel(warm);this.shadowsDirty=true;}
 }
 pointer(clientX:number,clientY:number,targets:readonly {id:number;x:number;y:number;radius:number;fodder?:boolean;pod?:boolean;champion?:'warden'|'matron'}[]=[],
   reachable?:(target:{x:number;y:number})=>boolean){
  const rect=this.pointerBounds;
  if(rect.width<=0||rect.height<=0||!Number.isFinite(clientX)||!Number.isFinite(clientY))return null;
  // Re-clamp at projection time so a stationary pointer stays valid on resize.
  const nx=T.MathUtils.clamp((clientX-rect.left)/rect.width,0,1);
  const ny=T.MathUtils.clamp((clientY-rect.top)/rect.height,0,1);
  this.raycaster.setFromCamera(this.pointerNdc.set(nx*2-1,1-ny*2),this.camera);
  // Only a pointer over the torso corrects the floor projection. No cone magnetism.
  let nearest=Infinity,selected:{x:number;y:number}|null=null;
  let nearPlaneY=0,nearWeight=0;
  for(const t of targets){const model=t.id===-1?this.queen:this.actors.get(t.id);if(!model)continue;
   const simX=t.x/UNIT,simZ=t.y/UNIT;
   const mx=model.root.position.x,mz=model.root.position.z;
   const useVisual=t.id!==-1&&Math.hypot(mx-simX,mz-simZ)<4;
   const cx=useVisual?mx:simX,cz=useVisual?mz:simZ;
   const baseRadius=t.champion?Math.max(t.radius,guardianVisualRadius(t.champion,t.radius)):t.radius;
   const radius=baseRadius/UNIT;
   const torsoHeight=Math.min(model.height*.78,Math.max(.45,model.height-.18));
   const centerY=torsoHeight*.54;
   const center=this.pointerCenter.set(cx,centerY,cz);
   const scale=this.pointerScale.set(radius,Math.max(.15,torsoHeight*.46),radius);
   const ray=this.pointerRay.copy(this.raycaster.ray);ray.origin.sub(center).divide(scale);ray.direction.divide(scale).normalize();
   const contact=ray.intersectSphere(this.unitSphere,this.pointerHit);
   if(contact){
    const distance=contact.multiply(scale).add(center).distanceToSquared(this.raycaster.ray.origin);
    // Visibility only matters for a torso under the pointer that could win.
    if(distance<nearest&&(!reachable||reachable(t))){nearest=distance;selected={x:t.x,y:t.y};}
    continue;
   }
   // Soften oblique ground-plane cliff when grazing within a narrow halo of an enemy torso.
   const dist=this.raycaster.ray.distanceToPoint(this.pointerTorso.set(cx,centerY,cz));
   const margin=.65;
   if(dist<radius+margin){
    const w=1-T.MathUtils.smoothstep(dist,radius,radius+margin);
    if(w>nearWeight){nearWeight=w;nearPlaneY=Math.min(.58,centerY);}
   }
  }
  if(selected)return selected;
  const result=this.pointerHit;
  if(nearWeight>0){
   this.pointerAimPlane.setComponents(0,1,0,-nearPlaneY*nearWeight);
   return this.raycaster.ray.intersectPlane(this.pointerAimPlane,result)?{x:result.x*UNIT,y:result.z*UNIT}:null;
  }
  return this.raycaster.ray.intersectPlane(this.ground,result)?{x:result.x*UNIT,y:result.z*UNIT}:null;
 }
 visible(x:number,y:number){const p=this.visiblePoint.set(x/UNIT,.6,y/UNIT).project(this.camera),v=this.hudFraming?.viewport??FULL_COMBAT_VIEWPORT;return combatPointVisible(p,v);}
 actorBarTop(id:number){
  for(const entry of this.healthEntries)if(entry.id===id)return entry.screenTop;
 }
 /** Fill caller-owned CSS bounds for a live body, including its authored family/rank height. */
 actorScreenBounds(id:number,x:number,y:number,radius:number,out:{left:number;top:number;right:number;bottom:number}):boolean {
  const model=id===-1?this.queen:this.actors.get(id);
  if(!model||!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(radius)||radius<0||!Number.isFinite(model.height))return false;
  const rect=this.canvasRect;if(!rect)return false;
  const point=this.screenPoint,base=model.root.position.y;
  out.left=out.top=Infinity;out.right=out.bottom=-Infinity;
  for(let ix=-1;ix<=1;ix+=2)for(let iz=-1;iz<=1;iz+=2)for(let iy=0;iy<2;iy++){
   point.set((x+ix*radius)/UNIT,base+iy*model.height,(y+iz*radius)/UNIT).project(this.camera);
   const px=rect.left+(point.x+1)*rect.width/2,py=rect.top+(1-point.y)*rect.height/2;
   out.left=Math.min(out.left,px);out.right=Math.max(out.right,px);out.top=Math.min(out.top,py);out.bottom=Math.max(out.bottom,py);
  }
  return Number.isFinite(out.left)&&Number.isFinite(out.right)&&Number.isFinite(out.top)&&Number.isFinite(out.bottom);
 }
 warningObstructs(left:number,top:number,right:number,bottom:number):boolean {
  return this.interimAbilities.priorityMask?.intersectsDanger(left/this.viewportWidth,top/this.viewportHeight,right/this.viewportWidth,bottom/this.viewportHeight) ?? false;
 }
 healthBarObstructs(left:number,top:number,right:number,bottom:number):boolean {
  return this.healthBars.intersects(left,top,right,bottom);
 }
 playerScreenBounds(radius:number){
  const rect=this.canvasRect??this.canvas.getBoundingClientRect(),position=this.player.root.position,point=this.screenPoint??=new T.Vector3();
  const result=this.projectedPlayer??={left:0,top:0,right:0,bottom:0};
  result.left=result.top=Infinity;result.right=result.bottom=-Infinity;
  for(let ix=-1;ix<=1;ix+=2)for(let iz=-1;iz<=1;iz+=2)for(let iy=0;iy<2;iy++){
   point.set(position.x+ix*radius/UNIT,position.y+iy*this.player.height,position.z+iz*radius/UNIT).project(this.camera);
   const x=rect.left+(point.x+1)*rect.width/2,y=rect.top+(1-point.y)*rect.height/2;
   result.left=Math.min(result.left,x);result.right=Math.max(result.right,x);result.top=Math.min(result.top,y);result.bottom=Math.max(result.bottom,y);
  }
  return result;
 }
 private bakeWorld(){
  this.world.updateMatrixWorld(true);const buckets=new Map<T.Material,T.BufferGeometry[]>();
  for(const child of [...this.world.children])if(child instanceof T.Mesh&&child.material!==this.floorMaterial){
   const material=child.material;
   // Flattened environments retain fitted transforms in matrix, not position.
   const {x,y,z}=new T.Vector3().setFromMatrixPosition(child.matrix);
   if(material instanceof T.MeshStandardMaterial&&material.emissiveIntensity>=.5&&material.emissive.getHex()!==0&&y>=-.05){
    const fixtures=this.world.userData.lightFixtures??=[];
    if(fixtures.length<256)fixtures.push({x,y:Math.max(.32,y),z,color:material.emissive.getHex()});
   }
   const g=(child.geometry.index?child.geometry.toNonIndexed():child.geometry.clone()).applyMatrix4(child.matrix);const mat=child.material as T.Material;const list=buckets.get(mat)??[];list.push(g);buckets.set(mat,list);if(child.geometry.userData.environmentUV)child.geometry.dispose();this.world.remove(child);
  }
  for(const [mat,list]of buckets){const merged=mergeGeometries(list);list.forEach(g=>g.dispose());if(merged){const mesh=new T.Mesh(merged,mat);mesh.userData.bakedEnvironment=true;mesh.castShadow=true;mesh.receiveShadow=true;this.world.add(mesh);}}
 }
 loadRoom(node:RunNode,environment:ShipEnvironment|undefined=shipEnvironment(node.templateId)??(node.templateId==='reactor-vault'?'reactor':undefined)){
  if(this.roomWarmPending){this.deferredRoom={node,environment};return;}
  this.frameRevision++;

  this.floorChoiceMarkers.resetRoom();
  this.siegeBoundary.root.visible = false;
  const timing:RoomPreparationTiming={room:node.templateId,started:performance.now(),total:0,phases:{},compilePasses:0,textureUploads:0,programsBefore:this.renderer?.info?.programs?.length??0,programsAfter:0,materialProfiles:0};this.preparationTiming=timing;(this.preparationHistory??=[]).push(timing);if(this.preparationHistory.length>24)this.preparationHistory.shift();
  this.clearPools();
  this.roomDepth.detach();
  this.ragdolls.reset();
  this.room.map?.updateShutter?.(undefined);
  this.world.removeFromParent();
  const key=roomKey(node),cached=this.rooms.get(key);
  if(!cached&&!this.assembling)throw new Error('Missing prepared room '+key);
  this.room=cached??new PreparedRoom();
  if(!cached)this.rooms.set(key,this.room);
  this.world.visible=true;
  this.scene.add(this.world);
  this.reflection.select(this.world);
  this.roomEnvironment=environment??'cryogenics';
  this.roomKey=node.arena ? String(node.arena.arenaSeed) : node.id;
  this.roomRevision=-1;this.post.adaptive.clearHistory();this.shadowsDirty=true;
  this.firstMapFrame=true;
  this.ragdolls.setQuality(this.tier);
  this.effects.setWorld(this.world,this.room.walls);
  this.bodyImpacts.clear();this.ragdolls.onContact=this.bodyImpacts.contact;
  for(const m of this.actors.values()){this.pincerPresentation.releaseActor(m);this.actorPool.release(m);}this.actors.clear();for(const n of this.nests.values())disposeModel(n);this.nests.clear();if(this.queen)this.actorPool.release(this.queen);this.queen=null;
  this.nextImpactKick=0;this.nextMicroHitKick=0;this.nextPostPulseTime=0;this.residualKick.x=this.residualKick.z=0;this.tumbles.clear();this.clearChargeTracks();this.marineDeathStarted=false;this.presentationHold?.reset();for(const c of this.corpses)this.actorPool.release(c.model);this.corpses=[];this.pickupInstances?.clear();this.effects.clear();this.supportSetup.clearReturns();this.interimAbilities.clear();this.afflictions.clear();this.pendingShots=[];this.muzzleAge=this.muzzleDuration;this.muzzlePeak=0;this.recoil=0;this.buildSignature?.reset();this.buildLooks.reset();
  // The marine survives room changes, but pending casts and death poses do not.
  this.player.resetMotion();
  const t=expeditionTemplate(node),w=t.width/UNIT,h=t.height/UNIT;this.roomWidth=w;this.roomHeight=h;
  this.arrivalWoundTimes.clear();this.arrivalReleases.clear();this.hitPips.clear();this.healthBars.clearImpacts();this.overdriveReactions.reset();this.corpseIds?.clear();
  this.muzzle.intensity=0;this.contacts.begin();
  const act=Math.min(2,Math.floor(node.depth/4));this.surfaces.theme(act);if(environment)this.surfaces.shipTheme(environment);
  this.focus.set(t.spawn.x/UNIT,0,t.spawn.y/UNIT);this.cameraRig.reset(t.spawn.x/UNIT,t.spawn.y/UNIT);this.roomCombatFraming.reset();
  if(!cached){
   this.buildWorld(node,t,environment,act,w,h,timing);
  }else{
   setCeilingQuality(this.world,this.tier==='high');
   setOriginalShipKitQuality(this.world,this.tier==='high');
   setEnvironmentalStoryOptions(this.world,this.tier==='high'&&this.options.atmosphere,node.templateId);
   if(this.infiniteDeck&&node.arena)this.infiniteDeck.reset(node.arena);
  }
  if(this.colliderDebug)showIncidentColliders(this.world,true);
  const lightingStarted=performance.now();
  const map=this.room.map;
  this.effects.setWarningDeck(map?.deckTexture,w,h);
  const pools=map?.lamps??deckLightSources(t).filter(p=>p.z>=1).map(p=>({x:p.x,z:p.y}));
  this.lighting.loadRoom(this.world,w,h,environment,node.templateId,pools);setRoomKeyFloor(map?.light.actors??0);this.renderer.shadowMap.enabled=this.lighting.shadowed;
  ARENA_APERTURE.value.fromArray(arenaAperture(node.templateId));setRoomValueField(pools.length?pools:[{x:w/2,z:h/2}],t.exit.x/UNIT,t.exit.y/UNIT,map?undefined:roomValueProfile(node.templateId));
  this.floorMaterial.userData.roomBaseColor=(this.floorMaterial.userData.roomBaseColor??new T.Color()).copy(this.floorMaterial.color);if(!map)applyRoomMood(this.world,environment,node.templateId,this.lighting.practicalShapes);timing.phases.lightingSetup=performance.now()-lightingStarted;
  const leaks=this.world.getObjectByName('g2-world-dressing')?.userData.leakPositions??[];this.world.traverse(object=>{if(object instanceof T.Mesh)for(const material of Array.isArray(object.material)?object.material:[object.material])if(material instanceof T.MeshStandardMaterial)setFloorLeaks(material,leaks);});
  const mood=getEnvironmentMood(environment);this.scene.fog=new T.FogExp2(mood.fog.color,mood.fog.density*.25);this.scene.background=map?new T.Color(map.light.outside):new T.Color(mood.fog.color).multiplyScalar(.24);this.scene.environmentIntensity=mood.reflectionIntensity;this.post?.setMood(mood,map?.light.outside);this.atmosphere?.loadRoom(environment,w,h,this.lighting.fixtures);this.backdrop?.loadRoom(this.world,w,h,environment);this.arena?.loadRoom(node.templateId,w,h);this.post?.distortion.clear();this.heatClock=0;
  if(!cached&&!map&&(node.arena||KIT_STANDARD_ROOMS.has(node.templateId))){
   const original=!!node.arena||INTERIOR_ROOMS.has(node.templateId);
   const kitWorld=this.world,changed=()=>{if(this.world!==kitWorld)return;setCeilingQuality(kitWorld,this.tier==='high');setOriginalShipKitQuality(kitWorld,this.tier==='high');const lightingStarted=performance.now();if(original)this.lighting.loadRoom(kitWorld,w,h,this.roomEnvironment,node.templateId,pools);applyRoomMood(kitWorld,this.roomEnvironment,node.templateId,this.lighting.practicalShapes);timing.phases.lightingSetup+=performance.now()-lightingStarted;};
   const fixtures=this.room.ready();
   this.room.kit=original?attachOriginalRoomInteriors(this.deckMaps,kitWorld,t,changed,fixtures,()=>this.tier==='high',this.renderer,(phase,ms)=>{timing.phases[phase]=(timing.phases[phase]??0)+ms;},this.infiniteDeck):attachRoomKits(kitWorld,t,this.roomEnvironment,node.templateId,changed,fixtures);
  }
  if(!this.assembling){
   if(this.infiniteDeck)this.ragdolls.refreshDeck(this.infiniteDeck);
   if(this.tier==='high'){
    this.roomDepth.prepare(this.scene,this.world);
    this.contextResources.track(this.roomDepth.root);
   }
   this.contextResources.track(this.world,{room:true});
   // The legacy Vault uses a shadow-casting spotlight in place of the
   // directional story key. Warm its depth and retained surface variants
   // only when a save enters it, before the first projectile or acid pool.
   if(node.templateId==='reactor-vault')this.queueRoomWarmup();
  }
  timing.phases.build=performance.now()-timing.started;
  timing.total=timing.phases.build;
  timing.programsAfter=this.renderer.info.programs?.length??0;
  timing.materialProfiles=this.materialWarmup.profileCount;
 }
 private buildWorld(node:RunNode,t:RoomTemplate,environment:ShipEnvironment|undefined,act:number,w:number,h:number,timing:RoomPreparationTiming){
  const map=node.arena?undefined:buildMapScene(node.templateId);
  if(map){
   this.room.map=map;
   this.world.userData.lightFixtures=map.lamps.map(({power,...lamp})=>({...lamp,gain:power,nativeColor:true}));
   this.world.userData.mapLight=map.light;
   this.world.add(map.root);
   return;
  }
  if(!node.arena){
  const floor=box(this.world,w/2,-.18,h/2,w,.32,h,this.floorMaterial,0);floor.receiveShadow=true;this.surfaces.uv(floor,3.2);
  box(this.world,w/2,-.57,h/2,w+.6,.5,h+.6,MAT.black);
  // Low foreground parapets and tall rear bulkheads keep combat readable.
  for(let x=1;x<w;x+=2){if(!environment)this.wallPanel(x,0,2.6,2,0);this.wallPanel(x,h,.65,2,0);}
  for(let z=1;z<h;z+=2){this.wallPanel(0,z,1.1,2,Math.PI/2);this.wallPanel(w,z,1.1,2,Math.PI/2);}
  for(let x=2;x<w-1;x+=5){
   // Keep the existing rear emitters and their light-fixture origins unchanged.
   box(this.world,x,2.2,.21,1.05,.075,.09,MAT.cyan);
   box(this.world,x,.07,1,.9,.02,.06,MAT.amber,.01);box(this.world,x,.075,h-1,.9,.02,.06,MAT.amber,.01);
  }
  for(const [obstacleIndex,r] of t.obstacles.entries()){
   const x=(r.x+r.width/2)/UNIT,z=(r.y+r.height/2)/UNIT,rw=r.width/UNIT,rh=r.height/UNIT;
   if(environment){appendEnvironment(this.world,environmentObstacle(environment,{x:r.x/UNIT,y:r.y/UNIT,width:rw,height:rh},obstacleIndex,node.templateId,this.roomSeed(node.id)));continue;}
   const tall=act===1;const height=tall?1.45:1.05;
   this.surfaces.uv(box(this.world,x,height/2,z,rw,height,rh,this.surfaces.cover,.055),2);this.surfaces.uv(box(this.world,x,height-.08,z,rw-.07,.16,rh-.07,this.surfaces.cover),2);
   for(let a=-rw/2+.25;a<rw/2;a+=.8){box(this.world,x+a,height+.02,z,.045,.02,rh-.25,MAT.edge,.01);}
   box(this.world,x,height+.06,z,rw-.35,.08,.1,MAT.trim,.015);
   for(const side of [-1,1])box(this.world,x+side*(rw/2-.11),height*.5,z,.12,height*.83,rh-.16,MAT.edge,.02);
   if(act===2){
    for(let dz=-rh/2+.4;dz<rh/2-.2;dz+=1.2){rod(this.world,new T.Vector3(x-rw*.3,height+.10,z+dz),new T.Vector3(x+rw*.3,height+.10,z+dz),.13,.13,MAT.copper);ball(this.world,x,height+.20,z+dz,.24,.22,.22,MAT.shellDark);}
   }
   if(tall){
    for(let dz=-rh/2+.7;dz<rh/2-.2;dz+=1.3){
     rod(this.world,new T.Vector3(x,.3,z+dz),new T.Vector3(x,1.95,z+dz),.38,.38,MAT.shellDark);
     box(this.world,x,1.7,z+dz,.68,.13,.68,node.templateId==='specimen-bay'?MAT.acid:MAT.cyan);
    }
   }else{
    for(let dz=-rh/2+.6;dz<rh/2-.1;dz+=1.1){box(this.world,x,height+.19,z+dz,Math.max(.3,rw-.5),.25,.8,MAT.dark);box(this.world,x-.22,height+.34,z+dz,.28,.02,.4,MAT.cyan,.01);}
   }
  }
  for(let z=2;z<h-1;z+=3.2)box(this.world,w/2,.001,z,w-1,.012,.022,MAT.black,0);
  for(const x of [1.35,w-1.35])for(let z=2;z<h-2;z+=1.2)box(this.world,x,.012,z,.075,.015,.6,MAT.industrialPaint,0);
  // Overhead utility pipes along the back edge, independently lit panels and vents.
  for(const z of [.42,.72]){rod(this.world,new T.Vector3(.4,2.65,z),new T.Vector3(w-.4,2.65,z),.09,.09,MAT.edge);}
  for(let x=3;x<w;x+=6){box(this.world,x,2.65,.58,.12,.28,.8,MAT.dark);}
  for(const b of t.breaches){const x=b.x/UNIT,z=b.y/UNIT;box(this.world,x,.04,z,1.25,.06,1.1,MAT.black);for(let i=-4;i<=4;i++)box(this.world,x+i*.12,.085,z,.05,.04,.9,MAT.edge,.01);}
  if(environment)environmentArchitecture(this.world,environment,w,h,node.templateId,this.roomSeed(node.id));
  if(node.templateId==='reactor-vault'){const hot=MAT.cyan.clone();hot.name='ship-cold-practical';hot.userData.actorMaterial=true;this.world.traverse(object=>{if(object instanceof T.Mesh&&object.material===MAT.cyan)object.material=hot;});}
  this.bakeWorld();
  }
  this.room.exit=null;
  if(!node.arena){
   this.room.exit=new T.Group();this.room.exit.position.set(t.exit.x/UNIT,0,t.exit.y/UNIT);this.world.add(this.room.exit);
   for(const side of [-1,1]){box(this.room.exit,0,.7,side*.7,.12,1.4,.18,MAT.steel);box(this.room.exit,.08,.7,side*.7,.04,1.05,.05,MAT.cyan,.01);}
   box(this.room.exit,0,1.5,0,.2,.2,1.6,MAT.dark);box(this.room.exit,0,.035,0,1.7,.02,1.55,MAT.dark);
   // Rigid exit parts share finishes and transforms; retain three merged draws.
   batch(this.room.exit,true);
   // Flat markings and obstacle-supported dressing are registered before room preparation.
   addExitSignal(this.room.exit);addDeckMarkings(this.world,t,this.roomEnvironment,node.templateId);
  }
  if(!node.arena)addWorldDressing(this.world,t,this.roomEnvironment,node.templateId,this.roomSeed(node.id));
  if(!node.arena)addEnvironmentalStory(this.world,t,this.roomEnvironment,node.templateId,this.roomSeed(node.id));
  setCeilingQuality(this.world,this.tier==='high');setOriginalShipKitQuality(this.world,this.tier==='high');setEnvironmentalStoryOptions(this.world,this.tier==='high'&&this.options.atmosphere,node.templateId);
  this.world.userData.incidentObstacles=t.incidentObstacles;
  const interiors=node.arena?null:buildRoomInteriors(node.templateId,t,this.world);if(interiors)this.world.add(interiors);
  this.world.userData.lightingBoundary=t.boundary?.map(p=>({x:p.x/UNIT,y:p.y/UNIT}));
  if(!node.arena){
   addRoomPracticals(this.world,w,h,this.roomEnvironment,this.roomEnvironment==='reactor'?undefined:this.world.userData.lightingBoundary);
   addInteriorPracticals(this.world,t,this.roomEnvironment);
  }
  const batchStarted=performance.now();this.world.userData.staticBatching=batchStaticRoom(this.world);timing.phases.staticBatching=performance.now()-batchStarted;
  if(node.arena){
   this.room.stream=new InfiniteWorld(node.arena);
   this.world.add(this.room.stream.root);
  }
 }
 private roomSeed(id:string){let seed=2166136261;for(let i=0;i<id.length;i++)seed=Math.imul(seed^id.charCodeAt(i),16777619);return seed>>>0;}
 private wallPanel(x:number,z:number,height:number,length:number,rotation:number){
  const g=new T.Group();g.position.set(x,0,z);g.rotation.y=rotation;
  this.surfaces.uv(box(g,0,height/2,0,length,height,.32,this.surfaces.wall),2);box(g,0,height/2,.19,length-.17,height-.15,.12,this.surfaces.cover);box(g,0,height+.015,0,length,.08,.48,MAT.edge);
  for(const side of [-1,1])box(g,side*(length/2-.1),height/2,.22,.11,height,.12,MAT.edge,.015);
  g.updateMatrix();for(const child of [...g.children]){child.applyMatrix4(g.matrix);this.world.add(child);}
 }
 private readonly hitPips = new Map<number,{count:number;until:number;loss?:number;at?:number;shell?:string}>();
 noteHitPips(id:number,count=1) {
  const previous=this.hitPips.get(id);
  const pips=previous&&previous.until>this.time?previous:{count:0,until:0};
  pips.count=Math.min(5,pips.count+count);pips.until=this.time+.35;
  this.hitPips.set(id,pips);
  return pips;
 }
 private arrivalWoundTimes=new Map<number,number>();
 private arrivalReleases=new Map<number,{effect:GameEffect;at:number}>();
 /** Kills between draws need the same fitted skin and motion seed as a
  * visible spawn. Configure a pooled actor once, whichever path runs first. */
 private borrowEnemyModel(id:number,kind:string,elite=false,champion?:string,fodder=false){
  const model=this.actorPool.take(kind,elite,champion,fodder);
  if(!champion)model.applyCombatFinish?.();
  useActorContactShadows(model.root,true);
  model.setMotionSeed?.(id);
  model.setFlashIntensity?.(this.options.flashIntensity);
  registerGeometry(model.root,champion?GEOMETRY_CLASSES.boss:GEOMETRY_CLASSES.enemy);
  this.scene.add(model.root);
  this.contextResources?.track(model.root);
  return model;
 }
 private currentEnemyModel(id:number,kind:string,elite=false,champion?:string,fodder=false){
  const model=this.actors.get(id);
  if(!model)return;
  // A lethal hit can arrive between a hatch or family change and the
  // next drawn frame. Never hand a prior occupant's pose to a new body.
  if(this.actorPool.matches(model,kind,elite,champion,fodder))return model;
  this.tumbles.delete(id);
  this.releaseChargeTrack(id);
  this.pincerPresentation.releaseActor(model);
  this.actorPool.release(model);
  this.actors.delete(id);
 }
 effect(effect:GameEffect){
  this.frameRevision++;
  if(effect.type==='card-paid')this.settlementMarks.paid(effect);
  if(effect.type==='recovery-grille-closed'){
   this.cameraRig?.punch(.012,100);
  }
  if(effect.reserveCut){
   this.floorChoiceMarkers.closeReserve(effect.x,effect.y,effect.reserveCut.closedEntry,effect.angle);
   return;
  }
  this.overdriveReactions.event(effect,this.actors,this.corpses,this.interimAbilities.kit ?? undefined);
  const hold=combatPresentationHoldSeconds(effect);if(hold)this.presentationHold?.request(hold,this.options.screenShake,!!this.motionQuery?.matches);
  if(effect.type==='ability'){this.player?.motionEvent?.(effect);if(effect.ability){this.interimAbilities.event(effect.ability,effect.x,effect.y);}return;}
  const x=effect.x/UNIT,z=effect.y/UNIT;
  if(effect.type==='hurt'){
   /* FEEL12: native receipt drives a stable incoming-side marker. */
   const hasSource=effect.sourceX!==undefined&&effect.sourceY!==undefined;
   if(hasSource||effect.angle!==undefined)this.playerBeacon.hit(hasSource?Math.atan2(effect.sourceY!-effect.y,effect.sourceX!-effect.x):(effect.angle??0)+Math.PI,(this.options.flashIntensity??1)*(this.motionQuery?.matches?.65:1));
   const src=effect.incomingSource??'';
   const enemyBlow=src==='enemy-contact'||src==='enemy-charge'||src==='boss-attack';
   let attackerKg:number|undefined;
   if(enemyBlow){
    this.resolveStriker(effect,this.strikerInfo);
    attackerKg=this.strikerInfo.kg;
   }
   const reducedMotion=!!this.motionQuery?.matches;
   const shake=reducedMotion?0:this.options.screenShake;
   const heavyHurt=(effect.damage??0)>=28;
   const blowAngle=hasSource?Math.atan2(effect.y-effect.sourceY!,effect.x-effect.sourceX!):((effect.angle??0)+Math.PI);
   if(shake>0){
    if(enemyBlow&&attackerKg!==undefined){
     const heft=T.MathUtils.clamp(Math.log(Math.max(35,attackerKg)/35)/Math.log(12),0,1.2);
     const boost=src==='enemy-charge'?1.25:src==='boss-attack'?1.15:1;
     const roll=heavyHurt?(Math.sin(blowAngle)>=0?.0035:-.0035):0;
     this.cameraRig?.addTrauma(T.MathUtils.clamp((.16+.40*heft)*boost,.16,.72));
     this.cameraRig?.punch(T.MathUtils.clamp((.008+.026*heft)*boost,.008,.048),Math.round(120+120*Math.min(1,heft)*boost));
     this.cameraRig?.impactImpulse(blowAngle,(.03+.11*heft)*boost,roll);
    }else{
     const roll=heavyHurt?(Math.sin(blowAngle)>=0?.0035:-.0035):0;
     this.cameraRig?.addTrauma(src==='acid-pool'?.14:src==='self-blast'?.42:.30);
     this.cameraRig?.punch(src==='acid-pool'?.006:src==='self-blast'?.025:.015,180);
     if(heavyHurt)this.cameraRig?.impactImpulse(blowAngle,.12,roll);
    }
   }
   if(heavyHurt&&!reducedMotion&&this.time>=this.nextPostPulseTime){this.nextPostPulseTime=this.time+.28;this.post.pulseImpact({vignette:.35,chroma:.45});}
   actorImpact(this.player,effect,undefined,undefined,attackerKg);
   if(enemyBlow&&attackerKg!==undefined&&(attackerKg>=190||src==='enemy-charge'||src==='boss-attack')){
    const slamKg=Math.max(attackerKg,src==='enemy-charge'?420:attackerKg);
    const heft=T.MathUtils.clamp(Math.log(Math.max(35,slamKg)/35)/Math.log(12),0,1.2);
    this.bodyImpacts.strike(this.strikerInfo.id,this.strikerInfo.family,x,z,slamKg,src==='enemy-charge'?7.5:4.2+1.8*Math.min(1,heft));
   }
   if(effect.selfBlast)this.effects.event(effect);
   return;
  }if(effect.type==='sync-corpse')return;
  const reducedMotion=!!this.motionQuery?.matches;
  // The directed boon draws the pull or breach. Only the paired explosion
  // carries the actual blast radius for lighting, camera and ragdoll impulses.
  const pairedBlast=effect.meta?.id==='implosion-grenade'||effect.meta?.id==='demolition-protocol';
  if(effect.type==='explosion'||(effect.type==='boon'&&((effect.boon==='blast'&&!pairedBlast)||(effect.boon==='overload'&&effect.radius!==undefined)))){
   const tint=effect.boon==='overload'?0xb69aff:effect.elements?.includes('fire')?0xff963a:
    effect.elements?.includes('ice')?0x87dfff:effect.elements?.includes('poison')?0xa2d675:0xffbc76;
   this.lighting.explosion(x,z,(effect.radius??48)/UNIT,tint);
   this.cameraRig?.addTrauma(.32);this.cameraRig?.punch(.035,240);
   if(!reducedMotion){
    const blastAngle=Math.atan2(this.player.root.position.z-z,this.player.root.position.x-x);
    this.cameraRig?.impactImpulse(blastAngle,.10,(Math.sin(blastAngle)>=0?.0025:-.0025));
    if(this.time>=this.nextPostPulseTime){this.nextPostPulseTime=this.time+.28;this.post.pulseImpact({vignette:.18,bloom:.14});}
   }
   this.ragdolls.disturb(x,z,(effect.radius??48)/UNIT*1.35,220);
  }
  if(effect.type==='wall-slam'){
   if((effect.impulse??0)>900)this.ragdolls.disturb(x,z,1.5,170);
   if((effect.impulse??0)>=400&&!reducedMotion){
    const slamAngle=effect.wall?Math.atan2(effect.wall.y,effect.wall.x):(effect.angle??0);
    this.cameraRig?.impactImpulse(slamAngle,T.MathUtils.clamp((effect.impulse??0)/3500,.06,.14));
    if(this.time>=this.nextPostPulseTime){this.nextPostPulseTime=this.time+.28;this.post.pulseImpact({vignette:.12});}
   }
  }
  if(effect.type==='shot'){
   this.recoil=1;
   if(effect.weapon)this.recoilWeapon=effect.weapon;
   const shotAngle=effect.angle??0;
   const shake=reducedMotion?0:this.options.screenShake;
   if(effect.weapon==='shotgun'){
    this.cameraRig?.weaponKick(shotAngle,effect.weapon,1,0);
    if(shake>0){
     const rollSign=Math.sin(shotAngle)>=0?1:-1;
     this.cameraRig?.addTrauma(.16);
     this.cameraRig?.punch(.014,110,'out');
     this.cameraRig?.addRoll(rollSign*.004);
     this.post.pulseImpact({vignette:.14,bloom:.25});
    }
   }else if(effect.weapon==='rocket'){
    this.cameraRig?.weaponKick(shotAngle,effect.weapon,1,0);
    if(shake>0){
     const rollSign=Math.sin(shotAngle)>=0?1:-1;
     this.cameraRig?.addTrauma(.26);
     this.cameraRig?.punch(.024,180,'out');
     this.cameraRig?.addRoll(rollSign*.004);
     this.post.pulseImpact({vignette:.22,chroma:.35,bloom:.35});
    }
   }else{
    this.cameraRig?.weaponKick(shotAngle,effect.weapon);
    if(shake>0&&effect.weapon==='rifle')this.cameraRig?.addTrauma(.032);
   }
   if(this.pendingShots.length<4)this.pendingShots.push({...effect,precision:effect.precision});
   return;
  }
  if(effect.type==='recovery-stagger'&&effect.id!==undefined)this.actors.get(effect.id)?.recoveryStagger?.();
  if(effect.type==='enemy-attack'&&(!effect.elitePower||effect.elitePower==='charge'||effect.elitePhase==='active')){if(effect.id===-1)this.queen?.attack?.();else this.actors.get(effect.id!)?.attack?.(effect.elitePower,!effect.meleeShape);}
  let motionDeathCue:'none'|'frost'|'burn'|'arc'|'acid'='none';
  let corpseEffectOwned=false;
  if(effect.type==='corpse'){
   if(effect.id===undefined)return;
   this.corpseIds??=new Set();if(this.corpseIds.has(effect.id))return;this.corpseIds.add(effect.id);
   let existing=effect.family?this.currentEnemyModel(effect.id,effect.pod?'brood-pod':effect.family,effect.elite,effect.guardian,effect.fodder):this.actors.get(effect.id);
   if(!existing&&effect.family){
    existing=this.borrowEnemyModel(effect.id,effect.pod?'brood-pod':effect.family,effect.elite,effect.guardian,effect.fodder);
    if(effect.guardian)existing.setThreat?.(0,null,effect.guardian,1);
   }
   if(existing){
    this.pincerPresentation.releaseActor(existing);
    motionDeathCue=actorDeathCue(existing);
    existing.root.userData.motionDeathCue=motionDeathCue;
    // Retain the last displayed chest before the lethal snapshot moves the root.
    const bone=this.actors.has(effect.id)&&motionDeathCue!=='frost'?existing.root.getObjectByName('chest'):undefined;
    const admission=bone?{bone,last:new T.Vector3().setFromMatrixPosition(bone.matrixWorld),offset:new T.Vector3()}:undefined;
    existing.root.position.set(x,0,z);
    freezeCorpse(existing);
    // A lethal contact can start a launch after this receipt in the same tick.
    // Wait for the settled snapshot before assigning the pose to Rapier.
    const startDeath=!existing.groundedDeath&&!existing.root.userData.broodPod?effect:undefined;
    this.actors.delete(effect.id);this.releaseChargeTrack(effect.id);
    corpseEffectOwned=true;
    this.corpses.push({startDeath,admission:startDeath?admission:undefined,pendingEffect:effect,model:existing,id:effect.id,x,y:z,age:0});
    this.bodyImpacts.expect(effect.id,effect.pod?'crawler':effect.guardian??effect.family??existing.root.name.replace('alien-',''),existing.root,x,z,effect.vx??0,effect.vy??0,existing.bodyClass?.kg);
    this.trimCorpses(true);
   }
  }
  if(effect.lethal&&effect.targetId!==undefined){
   const hasSource=effect.sourceX!==undefined&&effect.sourceY!==undefined;
   const hitAngle=hasSource?Math.atan2(effect.y-effect.sourceY!,effect.x-effect.sourceX!):(effect.angle??0);
   const weapon=effect.grenade?'grenade':effect.weapon;
   this.deathHits.set(effect.targetId,{
    x,z,angle:hitAngle,weapon,pellets:effect.pellets,
    sourceX:hasSource?effect.sourceX!/UNIT:undefined,
    sourceZ:hasSource?effect.sourceY!/UNIT:undefined,
    impulse:effect.impulse??(effect.grenade?WEAPON_IMPULSE.grenade:undefined),
    upward:effect.weapon==='rocket'?.34:effect.grenade?.32:(effect.weapon==='shotgun'&&(effect.pellets??1)>=3)?.28:undefined,
    precision:!!effect.precision,
    plateBroken:!!effect.plateBroken,
    exposedHit:!!effect.exposedHit,
    crit:!!effect.critKind,
   });
  }
  if(effect.type==='landing'){
   if(effect.targetId!==undefined){
    const living=this.actors.get(effect.targetId);
    const landingFamily=effect.pod?'crawler':effect.guardian??effect.family??living?.root.name.replace('alien-','');
    this.bodyImpacts.landing(effect.targetId,landingFamily,x,z,effect.impulse??0,living?.bodyClass?.kg);
   }
   return;
  }
  if(effect.type==='wall-slam'&&effect.targetId!==undefined)this.bodyImpacts.slammed(effect.targetId);
  // FEEL12: presentation family survives native lethal-event actor retirement.
  let targetModel=effect.targetId===undefined?undefined:effect.targetId===-1?this.queen:this.actors.get(effect.targetId);
  if(!targetModel&&effect.targetId!==undefined)for(const corpse of this.corpses)if(corpse.id===effect.targetId){targetModel=corpse.model;break;}
  // The killing weapon receipt can follow the corpse receipt within one native tick.
  if(effect.planReaction){
   const marine=new T.Vector3().setFromMatrixPosition(this.player.root.matrixWorld);
   const actual=new T.Vector3(x,.1,z);
   if(actual.distanceTo(marine)>7||!this.visible(effect.x,effect.y)){
    const direction=actual.sub(marine).normalize();
    const near=marine.clone().addScaledVector(direction,2.5);
    if(!this.visible(near.x*UNIT,near.z*UNIT))near.copy(marine).addScaledVector(direction,.8);
    this.effects.event({type:'boon',boon:'shield',x:near.x*UNIT,y:near.z*UNIT,radius:20});
   }
  }
  if(effect.type==='arrival-wound'&&effect.targetId!==undefined)this.arrivalWoundTimes.set(effect.targetId,this.time);
  if(effect.type==='arrival-wound'&&targetModel){
   targetModel.root.userData.arrivalWoundGlow=Math.min(.8,(targetModel.root.userData.arrivalWoundGlow??0)+(effect.damage??0)/80);
   targetModel.hit?.(Math.min(1,.2+(effect.damage??0)/65));
  }
  if(effect.type==='arrival-recovery'&&effect.id!==undefined){
   const at=(this.arrivalWoundTimes.get(effect.id)??-Infinity)+.16;
   if(this.time<at){this.arrivalReleases.set(effect.id,{effect,at});return;}
   this.arrivalWoundTimes.delete(effect.id);
   const actor=this.actors.get(effect.id)??this.corpses.find(c=>c.id===effect.id)?.model;
   if(actor){
    actor.root.userData.arrivalWoundGlow=0;
    if(effect.damage)actor.hit?.(Math.min(1,.3+effect.damage/65));
   }
  }
  let sameShell=false;
  if(effect.weapon&&effect.damage&&effect.targetId!==undefined&&!effect.lethal){
   const pips=this.noteHitPips(effect.targetId,0);
   sameShell=!!effect.pellets&&!!effect.shotId&&pips.shell===effect.shotId;
   if(effect.pellets)pips.shell=effect.shotId;
   // Preserve plate rail sign while never wiping loss to 0 on plateBroken.
   const loss=effect.plateBroken?(effect.healthDamage??effect.damage):effect.contact==='armor'?-effect.damage:effect.damage;
   const previous=pips.loss??0;
   pips.loss=loss+((sameShell||pips.at===this.time)&&previous*loss>0?previous:0);pips.at=this.time;
  }
  const skipDuplicateFlinch=sameShell&&!effect.plateBroken;
  if(!skipDuplicateFlinch&&effect.type==='hit'&&effect.damage){
   const pellets=effect.pellets??0;
   const rocketHit=effect.weapon==='rocket';
   const shotgunKill=effect.weapon==='shotgun'&&pellets>=3&&!!effect.lethal;
   const heavyKill=shotgunKill||(rocketHit&&!!effect.lethal);
   const hasCrit=!!(effect.precision||effect.exposedHit||effect.critKind||effect.plateBroken);
   const rollSign=((effect.targetId??Math.round((effect.angle??0)*10))&1)?1:-1;
   if(!reducedMotion&&(effect.lethal||effect.plateBroken||pellets>=3||hasCrit)&&this.time>=this.nextImpactKick){
    this.nextImpactKick=this.time+.065;
    this.nextMicroHitKick=Math.max(this.nextMicroHitKick,this.time+.055);
    const big=effect.weapon==='shotgun'||rocketHit||!!effect.plateBroken;
    const kickAmt=big?.082:effect.weapon==='rifle'?.036:.052;
    this.cameraRig.impactImpulse(effect.angle??0,kickAmt);
    this.cameraRig.addTrauma(big?.16:.075);
   }else if(!reducedMotion&&this.time>=this.nextMicroHitKick){
    this.nextMicroHitKick=this.time+.055;
    const microKick=effect.weapon==='shotgun'||effect.weapon==='pistol'?.018:effect.weapon==='plasma'?.016:effect.weapon==='rocket'?.018:.012;
    const microTrauma=effect.weapon==='shotgun'?.032:effect.weapon==='plasma'?.028:effect.weapon==='pistol'?.024:effect.weapon==='rocket'?.032:.018;
    this.cameraRig.impactImpulse(effect.angle??0,microKick);
    this.cameraRig.addTrauma(microTrauma);
   }
   if(hasCrit&&!reducedMotion)this.cameraRig.punchIn(effect.plateBroken?.024:.018,140);
   if((effect.plateBroken||heavyKill||rocketHit)&&!reducedMotion)this.cameraRig.addRoll(rollSign*.0035);
   if(!reducedMotion&&effect.plateBroken&&this.time>=this.nextPostPulseTime){
    this.nextPostPulseTime=this.time+.28;
    this.post.pulseImpact({vignette:.12});
   }
   if(this.tier==='high'&&this.options.distortion&&!reducedMotion){
    if(effect.plateBroken)this.post.distortion.shockwave(x,z,2.2,.0065,.26);
    else if(shotgunKill)this.post.distortion.shockwave(x,z,2.0,.0055,.24);
    else if(rocketHit)this.post.distortion.shockwave(x,z,2.8,.008,.30);
   }
  }
  if(!skipDuplicateFlinch&&effect.damage&&effect.damage>0&&effect.targetId!==undefined&&(effect.targetId>=0||effect.targetId<=-100)){
   const enemySnap=this.liveGame?.enemies.getSnapshot(effect.targetId);
   const hpDmg=effect.healthDamage??(effect.contact==='armor'?0:effect.damage);
   const armorDmg=effect.absorbedByArmor??(effect.contact==='armor'?effect.damage:0);
   const curHpFrac=effect.healthFraction!==undefined
    ?effect.healthFraction
    :enemySnap&&enemySnap.maxHealth>0?T.MathUtils.clamp(enemySnap.health/enemySnap.maxHealth,0,1):0;
   const dmgRatio=effect.damageRatio!==undefined
    ?(hpDmg>0&&effect.damage>0?effect.damageRatio*(hpDmg/effect.damage):0)
    :enemySnap&&enemySnap.maxHealth>0?hpDmg/enemySnap.maxHealth:0;
   const prevHpFrac=T.MathUtils.clamp(curHpFrac+dmgRatio,0,1);
   const curArmorFrac=enemySnap&&enemySnap.maxArmor>0?T.MathUtils.clamp(enemySnap.armor/enemySnap.maxArmor,0,1):0;
   const prevArmorFrac=enemySnap&&enemySnap.maxArmor>0
    ?T.MathUtils.clamp(curArmorFrac+armorDmg/enemySnap.maxArmor,0,1)
    :effect.plateBroken?1:curArmorFrac;
   const heavyBar=!!(effect.plateBroken||effect.lethal||effect.weapon==='shotgun'||effect.weapon==='rocket'||effect.precision||effect.critKind||(effect.damageRatio??0)>=.25);
   this.healthBars.noteHit(effect.targetId,prevHpFrac,prevArmorFrac,!!effect.plateBroken,heavyBar);
  }
  if(!skipDuplicateFlinch&&(effect.contact==='damage'||effect.contact==='armor'))actorImpact(targetModel??undefined,effect,x,z);
  if(corpseEffectOwned)return;
  if(effect.quietTracer&&effect.targetX!==undefined&&effect.targetY!==undefined){
   // Recipient impacts arrive separately, even for a terminal rebound.
   this.supportSetup.returnTracer(effect.x,effect.y,effect.targetX,effect.targetY,UNIT,effect.returnAccent);
   return;
  }
  const targetFamily=effect.pod?'crawler':effect.guardian??effect.family??targetModel?.root.name.replace('alien-','');
  this.effects.event(effect,motionDeathCue,targetFamily,undefined,targetModel??undefined,
   effect.targetId===undefined?0:this.tumbles.get(effect.targetId)?.elevation);
 }
 private flushCorpseEffect(c:Corpse){
  if(!c.pendingEffect)return;
  const cue=c.model.root.userData.motionDeathCue??'none';
  const origin=cue==='frost'?c.model.body.getWorldPosition(this.actorPoseBounds.center):undefined;
  if(origin)origin.y=Math.max(origin.y,c.model.root.position.y+c.model.height*.42);
  const anchor=this.ragdolls.position(c.id)??c.model.root.position;
  this.effects.event({...c.pendingEffect,x:anchor.x*UNIT,y:anchor.z*UNIT},cue,undefined,origin);
  c.pendingEffect=undefined;
 }
 private releaseCorpse(c:Corpse){
  this.flushCorpseEffect(c);
  this.tumbles.delete(c.id);
  this.ragdolls.remove(c.id);
  if(this.infiniteDeck)this.corpseIds.delete(c.id);
  this.actorPool.release(c.model);
 }
 private trimCorpses(hardOnly=false){
  const cap=CORPSE_CAP[this.tier];
  while(this.corpses.length>cap+CORPSE_FADE_RESERVE){
   this.releaseCorpse(this.corpses.splice(this.corpseEvictionCandidate(true),1)[0]);
  }
  if(hardOnly||this.corpses.length<=cap)return;
  let excess=this.corpses.length-cap;
  for(const corpse of this.corpses)if(corpse.evictAge!==undefined)excess--;
  for(;excess>0;excess--){
   const index=this.corpseEvictionCandidate(false);
   if(index<0)break;
   const corpse=this.corpses[index];
   corpse.evictAge=corpse.age;
  }
 }
 private corpseOnScreen(c:Corpse){
  const anchor=this.ragdolls.position(c.id)??c.model.root.position;
  this.actorPoseBounds.center.copy(anchor);
  this.actorPoseBounds.center.y+=c.model.height*.5;
  this.actorPoseBounds.radius=c.model.height+2.2;
  return this.actorPoseFrustum.intersectsSphere(this.actorPoseBounds);
 }
 private corpseEvictionCandidate(hard:boolean){
  let best=-1,bestPriority=-1;
  for(let i=0;i<this.corpses.length;i++){
   const corpse=this.corpses[i];
   if(!hard&&corpse.evictAge!==undefined)continue;
   const offscreen=!this.corpseOnScreen(corpse);
   if(!hard&&!offscreen&&corpse.age<2.5)continue;
   const settled=!this.ragdolls.isActive(corpse.id)&&(this.ragdolls.has(corpse.id)||corpse.age>=2.5);
   const priority=Number(offscreen||settled);
   if(priority>bestPriority||(priority===bestPriority&&corpse.age>this.corpses[best].age)){
    best=i;
    bestPriority=priority;
   }
  }
  return best;
 }
 private skinFloor(model:ActorModel){
  model.root.updateMatrixWorld(true);
  this.corpseBounds.makeEmpty();
  for(const child of model.root.children)child.traverseVisible(node=>{
   if(node instanceof T.SkinnedMesh)expandCorpseBounds(node,this.corpseBounds);
  });
  return this.corpseBounds.min.y;
 }
 private poseFallback(c:Corpse){
  const model=c.model;
  model.root.position.x=c.x;model.root.position.z=c.y;
  if(model.groundedDeath==='authored'||c.fallbackHeld)return;
  if(model.groundedDeath){
   const roll=T.MathUtils.smoothstep(c.age,0,.48)*Math.PI/2;
   if(model.body.rotation.z===roll)return;
   model.body.rotation.z=roll;
   model.root.position.y=0;
   const floor=this.skinFloor(model);
   if(Number.isFinite(floor))model.root.position.y=T.MathUtils.clamp(-floor,0,1.5);
   return;
  }
  model.root.position.y=0;
  const cue=model.root.userData.motionDeathCue??'none';
  c.fallbackDuration??=model.elementalHold?.() ? .64 : model.poseDeath?.(cue,0)??0;
  if(c.fallbackDuration>0){
   const progress=Math.min(1,c.age/c.fallbackDuration);
   model.poseDeath?.(cue,progress);
   const floor=this.skinFloor(model);
   if(progress===1){
    if(floor<0){
     const pivot=model.body.getWorldPosition(this.actorPoseBounds.center);
     pivot.y-=floor;
     model.body.position.copy(model.body.parent!.worldToLocal(pivot));
    }
    c.fallbackHeld=true;
   }else if(Number.isFinite(floor)&&floor<0)model.root.position.y=T.MathUtils.clamp(-floor,0,1.5);
  }else{
   c.fallbackCollapse??=groundedCollapse(model.root,model.body);
   c.fallbackCollapse(c.age);
  }
 }
 private resolveStriker(effect:GameEffect,out:{id:number;family:string;kg:number}){
  const sx=effect.sourceX,sy=effect.sourceY;
  if(sx!==undefined&&sy!==undefined){
   let bestDist=Infinity,bestId=-1,bestFamily='',bestKg:number|undefined;
   const live=this.liveGame?.enemies.snapshot.enemies;
   if(live)for(let i=0;i<live.length;i++){
    const e=live[i],d=Math.hypot(e.x-sx,e.y-sy);
    if(d<bestDist&&d<=e.radius+72){bestDist=d;bestId=e.id;bestFamily=e.champion??e.type;bestKg=bodyClass(bestFamily,e.elite,e.fodder).kg;}
   }
   if(!bestFamily){
    const mx=sx/UNIT,mz=sy/UNIT;
    for(const [id,model] of this.actors){
     const d=Math.hypot(model.root.position.x-mx,model.root.position.z-mz);
     if(d<bestDist&&d<=3){bestDist=d;bestId=id;bestFamily=model.root.name.replace('alien-','');bestKg=model.bodyClass?.kg;}
    }
   }
   if(!bestFamily&&effect.incomingSource==='boss-attack'&&this.queen){
    bestId=-1;bestFamily='queen';
   }
   if(bestFamily){
    out.id=bestId;out.family=bestFamily;out.kg=bestKg??bodyClass(bestFamily).kg;
    return;
   }
  }
  const dmg=effect.damage;
  const family=dmg!==undefined&&Number.isFinite(dmg)
   ?(dmg>=35?'brute':dmg>=22?'carrier':dmg>=14?'stalker':'crawler')
   :(effect.incomingSource==='enemy-charge'?'brute':effect.incomingSource==='boss-attack'?'warden':'stalker');
  out.id=-1;out.family=family;out.kg=bodyClass(family).kg;
 }
 private releaseChargeTrack(id:number){
  const track=this.chargeTracks.get(id);
  if(!track)return;
  this.chargeTracks.delete(id);
  track.active=track.slammed=track.hitMarine=false;track.peakSpeed=0;
  if(this.chargeTrackPool.length<8)this.chargeTrackPool.push(track);
 }
 private clearChargeTracks(){
  for(const track of this.chargeTracks.values()){
   track.active=track.slammed=track.hitMarine=false;track.peakSpeed=0;
   if(this.chargeTrackPool.length<8)this.chargeTrackPool.push(track);
  }
  this.chargeTracks.clear();
 }
 /** Detect a high-speed charge arresting against cover/walls and fire recoil + wall impact. */
 private syncChargeStop(
  e:ReturnType<DepthGame['enemies']['snapshot']['enemies']['at']>&object,
  model:ActorModel,game:DepthGame,dt:number,frozen:boolean,launched:boolean,struckBy:GameEffect|undefined,
 ){
  if(frozen||launched){this.releaseChargeTrack(e.id);return;}
  let track=this.chargeTracks.get(e.id);
  const hitMarine=struckBy?.incomingSource==='enemy-charge'&&Math.hypot((struckBy.sourceX??Infinity)-e.x,(struckBy.sourceY??Infinity)-e.y)<e.radius+48;
  if(e.chargeMs>0){
   const lockLen=Math.hypot(e.lockX,e.lockY);
   const dirX=lockLen>1e-4?e.lockX/lockLen:track?.dirX??1;
   const dirZ=lockLen>1e-4?e.lockY/lockLen:track?.dirZ??0;
   if(!track){
    track=this.chargeTrackPool.pop()??{x:e.x,y:e.y,dirX,dirZ,peakSpeed:0,active:false,slammed:false,hitMarine:false};
    this.chargeTracks.set(e.id,track);
   }
   if(!track.active){
    track.active=true;track.slammed=false;track.hitMarine=hitMarine;track.peakSpeed=0;
    track.x=e.x;track.y=e.y;track.dirX=dirX;track.dirZ=dirZ;
    return;
   }
   if(hitMarine)track.hitMarine=true;
   if(dt<=0)return;
   const forwardSpeed=((e.x-track.x)*dirX+(e.y-track.y)*dirZ)/UNIT/dt;
   track.x=e.x;track.y=e.y;track.dirX=dirX;track.dirZ=dirZ;
   if(track.slammed)return;
   if(forwardSpeed>track.peakSpeed)track.peakSpeed=forwardSpeed;
   if(track.peakSpeed>=4&&forwardSpeed<track.peakSpeed*.30&&!track.hitMarine){
    this.chargeProbe.x=e.x+dirX*16;this.chargeProbe.y=e.y+dirZ*16;
    if(!canOccupyExpedition(game.geometry,this.chargeProbe,e.radius)){
     track.slammed=true;
     this.emitChargeWallSlam(e,model,dirX,dirZ,track.peakSpeed);
    }
   }
   return;
  }
  if(!track)return;
  if(hitMarine)track.hitMarine=true;
  if(track.active&&!track.slammed&&!track.hitMarine&&track.peakSpeed>=4){
   const stunnedAtWall=(e.champion==='warden'||e.type==='ram')&&(e.stunRemainingMs??0)>0;
   this.chargeProbe.x=e.x+track.dirX*18;this.chargeProbe.y=e.y+track.dirZ*18;
   if(stunnedAtWall||!canOccupyExpedition(game.geometry,this.chargeProbe,e.radius)){
    this.emitChargeWallSlam(e,model,track.dirX,track.dirZ,track.peakSpeed);
   }else if(plated(e.type)){
    model.springs?.surge(0,-.45,1.35,.7);
   }
  }
  this.releaseChargeTrack(e.id);
 }
 private emitChargeWallSlam(
  e:ReturnType<DepthGame['enemies']['snapshot']['enemies']['at']>&object,
  model:ActorModel,dirX:number,dirZ:number,speed:number,
 ){
  const family=e.champion??e.type,kg=model.bodyClass?.kg??bodyClass(family).kg;
  if(e.champion!=='warden'&&e.type!=='ram'){
   const jolt=T.MathUtils.clamp(speed*.52,3.4,5.5);
   model.springs?.brace(dirX*jolt,-2.4,dirZ*jolt);
  }
  this.bodyImpacts.wallImpact(e.id,family,(e.x+dirX*e.radius)/UNIT,.85,(e.y+dirZ*e.radius)/UNIT,-dirX,-dirZ,kg,T.MathUtils.clamp(speed,4.5,10.5));
 }
 private tumble(model:ActorModel,id:number,family:string,game:DepthGame,dt:number){
  const flight=game.flight(id);
  let pose=this.tumbles.get(id);
  if(!pose){
   if(!flight)return;
   pose=new Tumble();this.tumbles.set(id,pose);
  }
  const active=pose.pose(model,flight,dt,!!this.motionQuery?.matches);
  if(dt>0&&pose.elevation<.065){
   const speed=flight
    ?Math.min(14,flight.speed/UNIT*Math.exp(-.004*flight.age))
    :Math.hypot(pose.exit.x,pose.exit.z);
   if(speed>=.9){
    const dirX=flight?Math.cos(flight.angle):pose.exit.x;
    const dirZ=flight?Math.sin(flight.angle):pose.exit.z;
    this.bodyImpacts.skid(id,family,model.root.position.x,model.root.position.z,dirX,dirZ,speed,model.bodyClass?.kg);
   }
  }
  if(!active)this.tumbles.delete(id);
  if(dt>0&&flight)this.effects.ichor.flight(id,model.root.position,pose.elevation+model.height*.42,flight);
  else if(dt>0)this.effects.ichor.slide(id,model.root.position,pose.elevation<.065,.54);
 }
 /** Killing receipts waiting for their corpse. Either can arrive first in a tick. */
 private readonly deathHits=new Map<number,DeathHit>();
 private startDeaths(game:DepthGame,dt:number){
  this.ragdolls.reduced=!!this.motionQuery?.matches;
  for(const c of this.corpses){
   // Undo the presentation correction before fitting or advancing physics.
   if(c.admission)c.model.root.position.sub(c.admission.offset);
   if(c.pendingEffect || c.age===0){
    c.model.damage?.finish(this.remains.release,c.model.root.userData.motionDeathCue==='frost',game.flight(c.id)?.speed??0);
   }
   // A live launch owns the travel, before and after the body goes limp.
   const launch=game.status==='playing'||game.status==='paused'?game.flight(c.id):undefined;
   const speed=launch?launch.speed/UNIT*Math.exp(-.004*launch.age):0;
   const flight=launch&&{seconds:Math.max(0,launch.duration-launch.age)/1000,vx:Math.cos(launch.angle)*speed,vz:Math.sin(launch.angle)*speed};
   const event=c.startDeath,{model,id}=c;
   if(event){
    // The body falls from the pose on screen, including a launch it was already riding.
    const pose=this.tumbles.get(id),hit=this.deathHits.get(id);
    const deathFamily=event.pod?'crawler':event.family??model.root.name.replace('alien-','');
    const started=this.ragdolls.add(id,model,deathFamily,
     {x:(event.vx??0)/UNIT,z:(event.vy??0)/UNIT},model.root.userData.motionDeathCue,{hit,flight});
    if(!started||this.ragdolls.isActive(id))pose?.restore(model);
    this.tumbles.delete(id);
    c.startDeath=undefined;
   }else if(flight)this.ragdolls.launch(id,flight);
   if(dt>0&&launch){
    const at=this.ragdolls.position(id);
    if(at)this.effects.ichor.flight(id,at,at.y,launch);
   }
  }
  this.deathHits.clear();
 }
 private updateCorpses(dt:number){
  for(const c of this.corpses){
   c.age+=dt;
   const position=this.ragdolls.position(c.id);
   const blend=c.admission;
   if(blend&&position){
    const {bone,last,offset}=blend;
    bone.updateWorldMatrix(true,false);
    const e=bone.matrixWorld.elements;
    // A held launch can deliver several native steps at admission. Ease only
    // that discontinuity, leaving ongoing flight and solver contacts intact.
    const dx=e[12]-last.x,dz=e[14]-last.z,gap=Math.hypot(dx,dz);
    if(c.age<.14&&gap>.075&&gap<.6&&offset.lengthSq()===0){
     offset.set(-dx,0,-dz);
    }
    offset.multiplyScalar(Math.exp(-12*dt));
    if(offset.lengthSq()<1e-6)offset.set(0,0,0);
    c.model.root.position.add(offset);
    last.set(e[12]+offset.x,e[13],e[14]+offset.z);
    if(c.age>=.14&&offset.lengthSq()===0)c.admission=undefined;
   }else if(blend)c.admission=undefined;
   setActorLOD(c.model.root,true);
   c.model.setDeathAge?.(c.age);
   if(c.model.root.userData.broodPod&&!position){
    const fold=T.MathUtils.smoothstep(c.age,0,.65);
    const width=1-.4*T.MathUtils.smoothstep(c.age,.35,1.45);
    c.model.root.position.set(c.x,0,c.y);
    c.model.root.scale.set(width,1-.75*fold,width);
   }else if(position){c.x=position.x;c.y=position.z;}
   else if(!c.startDeath&&dt>0)this.poseFallback(c);
   if(dt>0&&!c.startDeath&&c.age<4&&!c.model.root.userData.broodPod&&c.model.root.userData.motionDeathCue!=='frost'){
    this.effects.ichor.slide(c.id,position??c.model.root.position,!position||this.ragdolls.touchingDeck(c.id),
     T.MathUtils.clamp(c.model.height*.64,.52,1.06));
   }
   if(c.pendingEffect&&(c.model.corpseEffectReady?.(c.age)??true))this.flushCorpseEffect(c);
   c.model.dissolve?.(corpseFade(c));
  }
  for(let i=this.corpses.length-1;i>=0;i--){
   const c=this.corpses[i];
   if(c.evictAge!==undefined&&c.age-c.evictAge>=.45){
    this.corpses.splice(i,1);
    this.releaseCorpse(c);
   }
  }
 }
 syncCorpse(id:number,x:number,y:number){this.frameRevision++;const corpse=this.corpses.find(c=>c.id===id);if(corpse){corpse.x=x/UNIT;corpse.y=y/UNIT;if(this.ragdolls.has(id))this.ragdolls.sync(id,x/UNIT,y/UNIT);else{corpse.model.root.position.x=x/UNIT;corpse.model.root.position.z=y/UNIT;}}}
 get roomLoading(){return this.assembling||this.roomWarmPending||this.recoveringGraphics;}

 /** Cut back to the actual, prepared 042 and 043. Keep the final run node,
  * crew state and input on the overload floor. The next ordinary draw
  * selects its own world by key, including after a retry or context restore. */
 private finalVault(scene:CampaignFrame,dt:number){
  if(this.room!==this.rooms.get('passenger-vault'))this.loadRoom(this.vaultNode!);
  this.captureRoomReflections(); // The context may have been lost since our first visit.
  const reduced=!!this.motionQuery?.matches;
  // Keep the prepared point-light count. suppressCombatFeedback zeros the
  // muzzle without compiling a new set of shaders at the cut to the pods.
  const hidden=this.scene.children.filter(o=>o.visible&&o!==this.world&&o!==this.lighting.root&&o!==this.muzzle);
  for(const o of hidden)o.visible=false;
  try{
   this.lighting.setMenu(false);
   this.lighting.suppressCombatFeedback(this.muzzle);
   this.lighting.setBlackout(false);
   this.lighting.setPlayer(28,14,0,dt);
   this.lighting.update(dt);
   this.room.map!.update({time:scene.seconds,dt,reducedMotion:reduced,exitOpen:true,
    cleared:true,snapExit:true,campaign:scene,incoming:[]});
   this.storyCamera.apply(this.camera,scene,reduced);
   this.renderer.shadowMap.needsUpdate=this.firstMapFrame;
   this.firstMapFrame=false;
   this.post.setReducedMotion(reduced);
   this.post.setFocus?.(8,false);
   this.post.beginCombatOutlines();
   this.post.finishCombatOutlines(dt);
   this.post.render(dt);
  }finally{for(const o of hidden)o.visible=true;}
 }

 render(game:DepthGame,delta:number,menu=false,frameMs?:number,fastDisplay=false){
  this.storyCamera.resetLens(this.camera,this.player);
  const scene=!menu&&game.campaign?.quiet?game.campaign:undefined;
  const memorial=!!game.campaign&&game.status==='complete';
  if(memorial||scene?.stage==='finale'&&['core-pear','core-window','detonate','names','orchard'].includes(scene.beat)){
   if(this.roomLoading)return;
   this.renderer.info.reset();
   if(memorial||scene?.beat==='orchard'){
    this.orchard.pose(this.viewportWidth/this.viewportHeight,scene?.seconds??7.5,!!this.motionQuery?.matches);
    this.renderer.render(this.orchard.scene,this.orchard.camera);
   }else if(scene?.beat==='core-pear')this.finalVault(scene,game.status==='paused'?0:Math.min(delta,.05));
   else if(scene){
    this.lastLight.pose(this.viewportWidth/this.viewportHeight,scene.beat,scene.seconds,
     !!this.motionQuery?.matches,this.options.flashIntensity);
    this.renderer.render(this.lastLight.scene,this.lastLight.camera);
   }
   this.frameQueue.submitted(frameMs);
   return;
  }
  // An explicit load from the application already cleared room-owned state.
  // Bind that new room to its first snapshot without queuing a duplicate warmup.
  // Infinite advances through ordinary perk nodes without leaving this deck.
  const key=game.node.arena ? String(game.node.arena.arenaSeed) : game.node.id;
  if(this.roomKey!==key||(this.roomRevision!==-1&&this.roomRevision!==game.roomRevision)){
   this.loadRoom(game.node);
  }
  this.roomRevision=game.roomRevision;
  for(const [id,release] of this.arrivalReleases){
   if(this.time<release.at)continue;
   this.arrivalReleases.delete(id);
   this.effect(release.effect);
  }
  // RUN15 condition presentation consumes the room's deterministic state.
  const condition=menu?null:game.conditionState,blackout=condition?.condition.id==='dark';
  this.conditionVisuals.update(this.graphicsAblation==='conditions'?null:condition,this.tier==='low',!!this.motionQuery?.matches,game,this.lighting.pool,this.interimAbilities.priorityMask?.texture,this.room.map?.sealedGates);
  setRoomBlackout(blackout);
  this.lighting.setBlackout(blackout);
  this.scene.environmentIntensity=getEnvironmentMood(this.roomEnvironment).reflectionIntensity*(blackout?.12:1);
  if(this.roomLoading)return;
  // Avoid raising GPU load in the middle of a swarm. Endless decks have
  // no reliable beat break, so let them recover on timing alone.
  const canGrow=!fastDisplay||!!this.infiniteDeck||
   (game.incoming.length===0&&game.enemies.activeCount<=OVERLAP_ALIVE[swarmAct(game.node.depth)]);
  if(frameMs!==undefined)this.post.updateResolution(frameMs,fastDisplay,canGrow);
  if(this.infiniteDeck&&game.infiniteTiles&&this.infiniteDeck.sync(game.infiniteTiles)){
   const {x,y,width,height}=game.geometry.bounds;
   this.lighting.moveDeck((x+width/2)/UNIT,(y+height/2)/UNIT,this.infiniteDeck.lamps);
   this.atmosphere.wrapMotes(x/UNIT,y/UNIT,width/UNIT,height/UNIT);
   this.shadowsDirty=true;
   this.ragdolls.refreshDeck(this.infiniteDeck);
  }
  this.captureRoomReflections();
  if(game.status!=='playing'){for(const model of this.actors.values())model.hit?.(0);this.queen?.hit?.(0);}
  const intermission=game.status==='reward'||game.status==='route';
  const realDt=game.status==='paused'||intermission?0:Math.min(delta,.05);const dt=this.presentationHold?.advance(realDt,this.options.screenShake,!!this.motionQuery?.matches)??realDt;this.time+=dt;const p=this.motion.player(game.player);
  // The sector-clear UI freezes combat, not the last victim's presentation.
  const deathDt=!menu&&intermission?Math.min(delta,.05):dt;
  const bounds=game.geometry.bounds,enemies=game.enemies.snapshot.enemies;
  const grille=this.floorChoiceMarkers.updateHatches(game,UNIT,realDt,menu,this.room.map?.lowRecoveryGuard);
  this.room.map?.updateShutter?.(menu?undefined:game.relayShutterFrame);
  const reducedMotion=!!this.motionQuery?.matches;
  // The siege getter retires while paused. A resize or graphics restore
  // should redraw the last charged relay and both choices on the frozen deck.
  if (game.status !== 'paused' || menu || scene) {
   const floorTime = reducedMotion ? .57 : game.elapsed;
   this.floorChoiceMarkers.update(menu || scene ? [] : game.floorControls, game.geometry.breaches, UNIT,
    menu || scene ? undefined : game.relayShelter, menu || scene ? undefined : game.storyHoldGrace,
    realDt, game.roomRevision, floorTime);
   this.siegeBoundary.update(menu || scene ? null : game.siege, p, enemies, floorTime, game.geometry);
  }
  this.pincerPresentation.update(game, UNIT, grille, menu, reducedMotion);
  const bossFrame = game.boss.snapshot;
  const bossWeight = !menu && bossFrame.active && !bossFrame.defeated;
  const hud = this.hudFraming ??= new HudCombatFraming();
  if (menu) {
   if (!this.lastMenu) this.cameraRig.reset(22, 14, 1.23);
   this.cameraRig.update(dt, 22, 14, this.options.screenShake, true, 1.23);
   this.cameraRig.apply(this.camera, 1.23, this.viewHeight, this.options.screenShake);
   this.focus.copy(this.cameraRig.focus);
   this.title?.apply(this.camera, this.time, !!this.motionQuery?.matches, this.tier === 'high' && this.options.atmosphere);
  } else {
   if (this.lastMenu) this.roomCombatFraming.reset();
   const aimPoint = game.currentAimPoint;
   const aimDistance = aimPoint ? Math.hypot(aimPoint.x - p.x, aimPoint.y - p.y) / UNIT : undefined;
   // Rapid automatic retargeting can reverse the marine's facing several times per second.
   if (scene||game.infiniteAssists?.autoFire) this.aimOffsetTarget.set(0, 0);
   else aimLeadOffset(aimPoint ? Math.atan2(aimPoint.y - p.y, aimPoint.x - p.x) : p.angle, reducedMotion, this.aimOffsetTarget, aimDistance);
   this.cameraRig.updateAimOffset(dt, this.aimOffsetTarget.x, this.aimOffsetTarget.y, reducedMotion);
   bossFocusOffset(p.x / UNIT, p.y / UNIT, bossFrame.x / UNIT, bossFrame.y / UNIT, bossWeight, this.bossOffsetTarget);
   const aimWeight = bossWeight ? .4 : 1;
   this.desiredFocus.set(p.x / UNIT + this.cameraRig.currentAimOffset.x * aimWeight + this.bossOffsetTarget.x,
    0, p.y / UNIT + this.cameraRig.currentAimOffset.y * aimWeight + this.bossOffsetTarget.y);
   hud.selectContacts(p.x / UNIT, p.y / UNIT, p.angle, enemies, UNIT, this.cameraContactHeight, undefined, this.hudCoachedTargetId);
   if (bossWeight) hud.selectPrimaryContact(-1, bossFrame.x / UNIT, bossFrame.y / UNIT, 3.4, this.queen?.height ?? 4.5);
   this.roomCombatFraming.plan(this.camera, this.viewHeight, this.desiredFocus.x, this.desiredFocus.z,
    p.x / UNIT, p.y / UNIT, this.player.height, bounds.width / UNIT, bounds.height / UNIT,
    game.geometry.boundary, hud.viewport, this.viewportHeight, bossWeight, dt === 0, dt === 0 && game.elapsed === 0, this.cameraPlan);
   if (condition?.condition.id === 'vent' && condition.ventLive && dt > 0) this.cameraRig.setRumbleFloor(.19);
   if (this.cameraPlan.fresh) this.cameraRig.reset(this.cameraPlan.x, this.cameraPlan.z, this.cameraPlan.zoom);
   else this.cameraRig.update(dt, this.cameraPlan.x, this.cameraPlan.z, this.options.screenShake, reducedMotion, this.cameraPlan.zoom, this.cameraPlan.smallX, this.cameraPlan.smallZ);
   this.cameraRig.applyClean(this.camera, this.cameraRig.currentZoom, this.viewHeight);
   this.focus.copy(this.cameraRig.focus);
  }
  if(this.title)this.title.root.visible=menu;this.world.visible=!menu;if(this.backdrop)this.backdrop.root.visible=!menu&&!this.room.map;

  this.effects.beginPriorityActors(this.camera);
  // The shadow projection remains anchored to the room, avoiding subpixel shimmer.
  this.player.setColliderDebug?.(this.colliderDebug,p.radius/UNIT);if(!this.ragdolls.has(-2147483648))this.player.root.position.set(p.x/UNIT,0,p.y/UNIT);this.player.root.visible=!menu;this.player.root.rotation.z=0; // M10 death belongs to bones
  const combat=game.combat.snapshot;this.player.equip?.(combat.weaponId,evolutions(game.combat.build).weapons[combat.weaponId]?.name);
  const abilities=game.abilities?.snapshot;
  const look=this.buildLooks.read(menu?undefined:game.expedition?.build);
  const rig=look.suit?.pack??abilities?.rig??null;
  this.player.setRig?.(rig,look.suit,abilities?.overdrive.active?1:abilities?.overdrive.charge);
  this.menuMarine?.setRig?.(abilities?.rig??null);
  // M9: preferences scale secondary motion; authoritative roots remain snapshot-owned.
  this.player.setMotionOptions?.(this.options.screenShake,!!this.motionQuery?.matches);this.player.setDead?.(combat.dead);
  if(!combat.dead){this.ragdolls.remove(-2147483648);this.marineDeathStarted=false;}
  // Read the frozen snapshot once for crowd lighting, the nearest four
  // full-detail actors and the first striker in simulation order.
  let closeEnemies=0, striker:typeof enemies[number]|undefined;
  const distances=this.lodDistances;
  distances.fill(Infinity);
  for(let index=0;index<enemies.length;index++){
   const e=enemies[index],d=(e.x-p.x)**2+(e.y-p.y)**2;
   if(!menu&&!combat.dead&&e.health>0&&d<=(4*UNIT)**2)closeEnemies++;
   if(!striker&&swarms(e.type)&&(e.meleePhase==='strike'||e.meleePhase==='recovery'&&e.meleeProgress<.75))striker=e;
   if(d<distances[3]){
    let i=3;
    while(i>0&&d<distances[i-1]){distances[i]=distances[i-1];i--;}
    distances[i]=d;
   }
  }
  this.crowdRim+=((closeEnemies>=3?1:0)-this.crowdRim)*(1-Math.exp(-dt*12));
  this.player.setCrowdRim?.(this.crowdRim);
  if(scene)this.player.setAimPitch?.(scene.unarmed?-.57:-.32);
  this.playerVelocity.x=p.vx;this.playerVelocity.y=p.vy;
  if(!this.ragdolls.has(-2147483648))this.player.animate(this.time,p.moving?1:0,p.angle,this.recoil,!scene&&combat.reloading?Math.max(.001,1-combat.reloadRemainingMs/combat.reloadDurationMs):0,this.playerVelocity,abilities?.slots);
  this.recoil=Math.max(0,this.recoil-dt*(WEAPON_MOTION[this.recoilWeapon]?.returnRate??14));
  if(scene)this.storyCamera.pose(scene,this.player,!!this.motionQuery?.matches);
  // M10: one articulated marine death; native killing direction, retained physics owner.
  if(combat.dead&&!this.marineDeathStarted){
   this.marineDeathStarted=true;
   const direction=this.player.root.userData.motionHitDirection??p.angle;
   this.trimCorpses(true);
   this.ragdolls.add(-2147483648,this.player,'marine',{x:Math.cos(direction)*5,z:Math.sin(direction)*5},'none');
  }
  this.lighting.setMenu?.(menu);
  const syncFixtures=this.lighting.setPlayer(menu?TITLE_STAGE.marine.x:p.x/UNIT,menu?TITLE_STAGE.marine.z:p.y/UNIT,menu?TITLE_STAGE.marine.angle:p.angle,dt);
  this.actorPoseFrustum.setFromProjectionMatrix(this.actorPoseMatrix.multiplyMatrices(this.camera.projectionMatrix,this.camera.matrixWorldInverse));
  // M10: borrow this settled frustum for warning GPU instances only.
  this.effects.setWarningFrustum(this.actorPoseFrustum);
  if(!menu){
   this.effects.ichor.setDeck(game.geometry,this.actorPoseFrustum);
   if(dt>0)this.effects.ichor.steps(dt,p.moving&&!combat.dead&&!game.abilities.dashing,Math.atan2(p.vy,p.vx));
  }
  // E10: contact-only actor pool changes do not invalidate the static architecture atlas.
  let queuedBite=-1;
  if(striker){
   let nearest=Infinity;
   for(let index=0;index<enemies.length;index++){
    const e=enemies[index];
    if(!swarms(e.type)||e.meleePhase!=='approach'||e.engagement!=='waiting')continue;
    const distance=(striker.x-e.x)**2+(striker.y-e.y)**2;
    if(distance<(striker.radius+e.radius+UNIT)**2 && distance<nearest){nearest=distance;queuedBite=e.id;}
   }
  }
  const struckBy=this.player.root.userData.struckBy as GameEffect|undefined;
  this.player.root.userData.struckBy=undefined;
  for(let index=0;index<enemies.length;index++){
   const e=enemies[index];
   let model=this.currentEnemyModel(e.id,e.pod?'brood-pod':e.type,e.elite,e.champion,e.fodder);
   if(!model){
    model=this.borrowEnemyModel(e.id,e.pod?'brood-pod':e.type,e.elite,e.champion,e.fodder);
    this.actors.set(e.id,model);
   }
   if(!e.pod&&(plated(e.type)||e.champion==='warden'||e.champion==='matron')){
    model.onFootstep=this.heavyFootstep;
   }else if(model.onFootstep){
    model.onFootstep=undefined;
   }
   this.tumbles.get(e.id)?.restore(model);
   const position=this.motion.enemy(e);
   model.setColliderDebug?.(this.colliderDebug,e.radius/UNIT);if(Number.isFinite(e.x)&&Number.isFinite(e.y))model.root.position.set(position.x/UNIT,0,position.y/UNIT);
   if(e.fodder&&swarms(e.type))this.actorPool.setSwarmBite(model,!!e.strongBite,e.meleePhase==='windup'?e.meleeProgress:0);
   const distanceToSuit=blackout?Math.hypot(e.x-p.x,e.y-p.y):0;
   model.setStageLight?.(blackout?1-.88*T.MathUtils.smoothstep(distanceToSuit,170,260):1);
   // Catch the edges of overlapping shells in the suit lamp. Keep the falloff
   // inside the reveal radius and never trace the contour of a cloaked Stalker.
   model.setCrowdRim?.(blackout && e.camouflageState !== 'camouflaged'
    ? .45 * (1 - T.MathUtils.smoothstep(distanceToSuit,100,CONDITION_LIGHT_RADIUS)) : 0);
   const status=game.boonStatuses(e.id);model.setAffliction?.(status);model.root.userData.visualStatus=status;model.setMotionOptions?.(this.options.screenShake,!!this.motionQuery?.matches);model.setExposed?.(e.maxArmor>0&&e.armor===0);
   const power=e.elitePower?.phase==='warning'?e.elitePower:undefined;
   const lance=power?.id==='lance'?power.remainingMs:0;
   model.setThreat?.(e.windupMs||lance||(e.broodRemainingMs??0),e.broodRemainingMs||lance?'spit':e.pendingAttack,
    e.champion,e.alpha,lance?power?.durationMs:e.windupDurationMs||undefined);
   const showStun=e.champion||e.type==='ram'||(plated(e.type)&&e.maxArmor>0&&e.armor<=0);
   model.setBossState?.(showStun?e.stunRemainingMs??0:0,e.broodRemainingMs??0,e.chargeMs,e.specialCooldownMs,
    e.champion?Math.atan2(p.y-e.y,p.x-e.x):undefined,e.wallStunAngle!==undefined);
   if(e.pod)model.setPodCountdown?.(e.podRemainingMs??0,e.podStage,e.podProgress);const ordinary=!e.champion&&!e.pod;
   model.damage?.update(e,this.remains.release);
   model.setPlateOpen?.(e.maxArmor>0?Math.floor(3*(1-e.armor/e.maxArmor))/3:0);
   const ranged=e.engagement==='ranged';
   const waiting=!!e.readyBehaviour||ordinary&&!e.attackSlot&&!e.pendingAttack&&e.meleePhase==='approach'&&
     (e.engagement==='waiting'||ranged)&&Math.hypot(e.x-p.x,e.y-p.y)<(ranged?440:e.meleeShape.range+110);
   const feintProgress='feintProgress' in e&&typeof e.feintProgress==='number'?e.feintProgress:undefined;
   const laneCut=e.laneCutter&&e.readyBehaviour==='pace';
   const dx=e.targetX-e.x,dy=e.targetY-e.y;
   const paceSide=laneCut?((p.x-e.x)*dy-(p.y-e.y)*dx>=0?1:-1):0;
   model.setWaitingState?.(waiting,ordinary?feintProgress:undefined,ordinary,paceSide,laneCut&&Math.hypot(dx,dy)<e.radius);
   if(e.id===queuedBite && striker){
    const nx=-Math.sin(striker.meleeAngle), nz=Math.cos(striker.meleeAngle);
    const side=(e.x-striker.x)*nx+(e.y-striker.y)*nz>=0?1:-1;
    const release=striker.meleePhase==='recovery'?1-T.MathUtils.smoothstep(striker.meleeProgress,.2,.75):1;
    const step=side*release*.55*e.radius/UNIT;
    model.root.position.x+=nx*step;
    model.root.position.z+=nz*step;
   }
   if(swarms(e.type))model.setQueuedBite?.(e.id===queuedBite);
   if(e.type==='leech')model.setBloodFill?.(e.bloodFill??0);
   model.setAttackState?.(e.meleePhase,e.meleeProgress,e.meleeAngle,e.meleeShape,e.elitePower);
   if(struckBy&&Math.hypot((struckBy.sourceX??Infinity)-e.x,(struckBy.sourceY??Infinity)-e.y)<e.radius)model.connectBlow?.();
   this.actorPoseBounds.center.set(position.x/UNIT,model.height*.5,position.y/UNIT);this.actorPoseBounds.radius=Math.hypot(model.height*.6,e.radius/UNIT*1.35)+.4+/* C10: footprint-scaled presentation travel culling. */ (lightHunter(e.type)&&e.meleePhase!=='approach'?e.meleeShape.range/UNIT:0);model.root.userData.perf13CullRadius=this.actorPoseBounds.radius;model.setMotionVisible?.(this.actorPoseFrustum.intersectsSphere(this.actorPoseBounds),e.engagement==='waiting'&&e.meleePhase==='approach'&&!status.chilled&&!status.burning&&!status.poisoned&&!status.frozen&&!status.shocked);
   // A launch owns travel until the skid ends. The stored pursuit velocity
   // would make the feet keep running forward while the body flies back.
   const launched=game.isLaunched(e.id);
   if(e.chargeMs>0||this.chargeTracks.has(e.id))this.syncChargeStop(e,model,game,dt,status.frozen,launched,struckBy);
   this.playerVelocity.x=launched?0:e.velocityX;
   this.playerVelocity.y=launched?0:e.velocityY;
   const stride=Math.hypot(this.playerVelocity.x,this.playerVelocity.y)>2?1:.12;
   const pose=this.pincerPresentation.retreatPose(model,game,e,UNIT,enemyMotionAim(e,p),stride,this.playerVelocity);
   model.animate(this.time+e.id,pose.stride,pose.angle,0,0,this.playerVelocity);
   this.pincerPresentation.bossPose(model,e,game,UNIT);
   this.tumble(model,e.id,e.champion??e.type,game,dt);
   setActorLOD(model.root,!e.pod&&!e.elite&&!e.champion&&(this.actorLODStudy==='low'||this.actorLODStudy!=='full'&&(e.x-p.x)**2+(e.y-p.y)**2>Math.max((3*UNIT)**2,this.lodDistances[3])));}
  // Every unique snapshot ID now has an actor, including replacements.
  // Only rebuild the membership set when the map contains extra actors.
  if(this.actors.size>enemies.length){
   const active=this.activeActorIds;
   active.clear();
   for(const e of enemies)active.add(e.id);
   for(const [id,model] of this.actors)if(!active.has(id)){
    this.pincerPresentation.releaseActor(model);
    this.actorPool.release(model);
    this.tumbles.delete(id);this.releaseChargeTrack(id);this.actors.delete(id);
   }
  }
  for(const [id,pips] of this.hitPips)if(pips.until<=this.time)this.hitPips.delete(id);
  if(menu)this.effects.elite.clear();else this.effects.elite.sync(enemies,this.actors);
  let healthCount=0;
  for(let index=0;index<enemies.length&&healthCount<128;index++){
   const e=enemies[index];
   if(blackout&&Math.hypot(e.x-p.x,e.y-p.y)>CONDITION_LIGHT_RADIUS)continue;
   const bar=this.healthEntries[healthCount++],position=this.motion.enemy(e),actor=this.actors.get(e.id);
   bar.id=e.id;
   bar.x=actor?.root.position.x??position.x/UNIT;bar.z=actor?.root.position.z??position.y/UNIT;
   bar.actor=actor?.root;
   bar.marked=!!(e.priority||e.controlResistant||e.arrivalBanked);
   bar.height=(actor?.height??1)+Math.max(0,actor?.body.position.y??0)*(this.tumbles.has(e.id)?1:0);
   bar.health=e.health;bar.maxHealth=e.maxHealth;bar.family=e.type;bar.boss=!!e.champion;bar.elite=e.elite||!!e.champion;
   bar.power=e.elitePower;
   bar.protected=this.effects.elite.protectedIds.has(e.id);
   bar.armor=e.armor;bar.maxArmor=e.maxArmor;
   const impact=this.hitPips.get(e.id);
   bar.hits=impact?.count;
   bar.loss=0;
   bar.status=actor?.root.userData.visualStatus;
  }
  for(const n of game.boss.snapshot.nests){if(healthCount===128)break;const bar=this.healthEntries[healthCount++];bar.id=-100-n.id;bar.x=n.x/UNIT;bar.z=n.y/UNIT;bar.height=1.35;bar.actor=undefined;bar.marked=false;bar.health=n.health;bar.maxHealth=n.maxHealth;bar.family=undefined;bar.boss=false;bar.elite=false;bar.power=undefined;bar.protected=false;bar.loss=bar.armor=bar.maxArmor=0;bar.hits=undefined;bar.status=undefined;}for(let i=healthCount;i<128;i++){this.healthEntries[i].actor=undefined;this.healthEntries[i].id=undefined;this.healthEntries[i].health=0;this.healthEntries[i].family=undefined;this.healthEntries[i].boss=false;}
  this.menuActors.visible=menu;
  if(menu){this.menuMarine.root.position.set(TITLE_STAGE.marine.x,0,TITLE_STAGE.marine.z);this.menuAlien.root.position.set(TITLE_STAGE.creature.x,0,TITLE_STAGE.creature.z);this.menuMarine.animate(this.time,0,TITLE_STAGE.marine.angle);this.menuThreatClock=this.motionQuery?.matches?0:this.menuThreatClock+dt;if(this.menuThreatClock>5.5){this.menuAlien.attack?.();this.menuThreatClock=0;}this.menuAlien.animate(this.time,.12,TITLE_STAGE.creature.angle);}else this.menuThreatClock=0;
  if(this.lastMenu!==menu)this.shadowsDirty=true;
  this.lastMenu=menu;
  const q=game.boss.snapshot;this.lighting.setBossState?.(q.x/UNIT,q.y/UNIT,q.vulnerable,q.defeated);
  this.warning.visible=false;
  // ROOM14 shares pickups and live hazard footprints between scenery cutaways.
  const visiblePickups=game.pickups.snapshot;
  this.roomCutawayTargets.update(visiblePickups,game,this.effects);
  const telegraph=q.pendingTelegraph;this.effects.setBossWarning((telegraph?.targetX??0)/UNIT,(telegraph?.targetY??0)/UNIT,(telegraph?.radius??0)/UNIT,1-(telegraph?.delayRemainingMs??0)/AREA_ATTACK_DELAY_MS,!!telegraph&&!menu);
  this.syncPools(game.pools,game.node.arena?game.geometry.boundary:undefined);

  if(q.active&&!this.queen){this.queen=this.actorPool.take('queen');registerGeometry(this.queen.root,GEOMETRY_CLASSES.boss);this.queen.setFlashIntensity?.(this.options.flashIntensity);this.scene.add(this.queen.root);this.contextResources?.track(this.queen.root);}
  if(this.queen){this.queen.setColliderDebug?.(this.colliderDebug,92/UNIT);this.queen.setExposed?.(q.vulnerable);this.queen.setAffliction?.(q.defeated?{chilled:false,burning:false,poisoned:false,frozen:false}:game.boonStatuses(-1));this.queen.root.position.set(q.x/UNIT,0,q.y/UNIT);this.queen.animate(this.time,.4,q.rotation);if(q.defeated){this.queen.root.rotation.z=1.25;this.queen.root.position.y=-.35;}}
  const nestIds=this.activeNestIds;nestIds.clear();for(const n of q.nests){nestIds.add(n.id);let model=this.nests.get(n.id);if(!model){model=nest();registerGeometry(model,GEOMETRY_CLASSES.enemy);this.nests.set(n.id,model);this.scene.add(model);this.contextResources?.track(model);}model.position.set(n.x/UNIT,0,n.y/UNIT);updateNest(model,this.time+n.id);}
  for(const[id,model]of this.nests)if(!nestIds.has(id)){updateNest(model,this.time,true);if(this.nests.size>10){disposeModel(model);this.nests.delete(id);}}
  this.startDeaths(game,deathDt);
  this.ragdolls.update(deathDt,p.x/UNIT,p.y/UNIT,this.motion.progress);if(this.ragdolls.has(-2147483648))this.player.syncWeaponPose?.(); // M10 falling hand keeps weapon socket
  this.updateCorpses(deathDt);
  this.liveGame=game;this.bodyImpacts.update(deathDt,p.x/UNIT,p.y/UNIT);

  updateHotFixtureSurfaces(this.motionQuery?.matches?0:this.time);this.lighting.update(dt);
  if(syncFixtures)this.atmosphere?.syncFixtures(this.lighting.fixtures);
  this.practicalPools?.update(this.room.map?[]:this.lighting.fixtures,this.tier==='high');
  this.contacts.begin();
  if(!menu)useActorContactShadows(this.player.root);
  if(menu){this.contacts.add(TITLE_STAGE.marine.x,TITLE_STAGE.marine.z,.75);this.contacts.add(TITLE_STAGE.creature.x,TITLE_STAGE.creature.z,1.2);}else{
   this.contacts.add(p.x/UNIT,p.y/UNIT,.45);
   if(this.queen)this.contacts.add(q.x/UNIT,q.y/UNIT,1.95);
   for(const n of q.nests)this.contacts.add(n.x/UNIT,n.y/UNIT,.7);
   for(let index=0;index<enemies.length;index++){
    const e=enemies[index];
    if(!blackout&&!e.pod&&this.contacts.brood.add(this.actors.get(e.id),e.alpha))continue;
    const attacking=e.elitePower?.phase==='warning'||e.elitePower?.phase==='active'||e.windupMs>0||(e.broodRemainingMs??0)>0||e.meleePhase==='windup'||e.meleePhase==='strike'||e.chargeMs>0;
    const contact=blackout&&e.health>0&&(attacking||Math.hypot(e.x-p.x,e.y-p.y)<=6*UNIT);
    const shooter=shoots(e.type)&&!e.pod&&e.windupMs>0&&e.pendingAttack==='spit';
    const contactScale=contact&&!shooter?1.25:1;
    const contactInk=contact?(shooter?3:1):0;
    const position=this.motion.enemy(e);
    if(!blackout||contact)this.contacts.add(position.x/UNIT,position.y/UNIT,guardianVisualRadius(e.champion,e.radius)/UNIT*contactScale,contactInk,contact?enemyMotionAim(e,p):0);
   }
   for(const b of game.bullets)if(b.kind==='grenade'){
    const position=this.motion.projectile(b);
    this.contacts.add(position.x/UNIT,position.y/UNIT,.21+.045*grenadeHeight(b.life,b.supportingCover?.coverHeightM));
   }
   for(const c of this.corpses){
    if(!blackout&&this.contacts.brood.add(c.model,.92*(1-corpseFade(c))))continue;
    this.contacts.add(c.x,c.y,.45);
   }
   // Append small palm shadows after all body and threat indicators.
   if(!blackout)for(let index=0;index<enemies.length;index++){
    const e=enemies[index];
    if(!plated(e.type))continue;
    const actor=this.actors.get(e.id);
    if(actor?.damage)continue;
    const palms=actor?.root.userData.heavyPalmContacts;
    if(palms)for(const palm of palms)if(palm.held)
     this.contacts.add(palm.anchor.x,palm.anchor.z,e.radius/UNIT*.24,4);
   }
  }
  if(!menu&&!blackout)this.remains.contacts(this.contacts);
  this.contacts.mesh.visible=this.graphicsAblation!=='contacts';
  const exitOpen=game.escortExitOpen||intermission||!!scene?.current?.opensDoor;
  this.atmosphere.update(dt,this.camera);this.backdrop?.update(dt,this.focus);this.arena?.update(dt,this.options.flashIntensity,reducedMotion);
  updateExitSignal(this.room.exit,this.time,exitOpen,reducedMotion);
  // Intermissions freeze the map clock. A cached room can still have its last exit pose.
  const snapExit=this.firstMapFrame||intermission||reducedMotion;
  const casterMoved=this.room.map?.update({time:this.time,dt,exitOpen,reducedMotion,incoming:game.incoming,snapExit,campaign:menu?undefined:game.campaign,
   encounterProgress:this.room.map.encounterProgress&&!menu?game.encounterProgress:undefined,
   cleared:!menu&&game.expedition.run.completedNodeIds.length>game.node.depth});
  this.firstMapFrame=false;
  if(this.atmosphere?.root)this.atmosphere.root.visible=!menu&&!this.room.map&&this.tier==='high'&&this.options.atmosphere;
  this.heatClock+=dt;if(this.heatClock>1.5&&this.tier==='high'&&this.options.atmosphere&&this.options.distortion&&!this.motionQuery?.matches){this.heatClock=0;if(this.roomEnvironment==='engineering'||this.roomEnvironment==='reactor'||this.roomEnvironment==='cryogenics'){const fixture=this.lighting.fixtures[0],core=this.room.map?.heatOrigin;this.post.distortion.heat(core?.x??fixture.position.x,core?.z??fixture.position.z,core?2.4:3,core?.0024:this.roomEnvironment==='cryogenics'?-.0006:.0012,2.5);}}
  // Age the shared pool before refreshing every continuously attached source.
  if(this.tier==='high'&&this.options.dynamicLights)for(let index=0;index<enemies.length;index++){
   const e=enemies[index],status=this.actors.get(e.id)?.root.userData.visualStatus;
   if(status&&(status.burning||status.frozen||status.poisoned)){
    const light=this.attachedLight;
    light.x=e.x/UNIT;light.z=e.y/UNIT;
    light.color=status.burning?0xffb440:status.poisoned?0x7de6cf:0x7fd6ff;
    light.intensity=status.burning?2:1.1;light.priority=1;
    this.lighting.pool.attach(e.id,light);
   }
  }
  this.effects.syncEnemyWarnings(enemies,game.geometry,game,this.strikePosition);
  if(blackout)this.effects.forEachShooterPriority((x,y,z,angle,id)=>{
   this.lighting.pool.attach(`hostile-windup-${id}`,{x:x+Math.cos(angle)*.2,y:y+.22,z:z+Math.sin(angle)*.2,color:0xb85234,intensity:1.0,distance:1.6,duration:.08,priority:4});
  });
  this.interimAbilities.update(abilities,dt,!menu,game,this.player.root,this.camera,this.player.body);
  // V2 owns body offsets; solve its sibling weapon/socket from that final pose.
  this.player.syncWeaponPose?.();
  // CAM12: sample the final drawn pose before final room/HUD framing.
  if (!menu) {
   this.marineEnvelope.capture(this.player.root, this.camera);
   hud.setMarineEnvelope(this.marineEnvelope);
   this.cameraRig.getImpulseOffset(this.options.screenShake, this.impulseOffset);
   const punchScale = this.cameraRig.getPunchScale(this.options.screenShake);
   this.residualKick.x = 0;
   this.residualKick.z = 0;
   this.roomCombatFraming.apply(this.camera, this.cameraRig.focus, p.x/UNIT, p.y/UNIT, p.radius/UNIT,
    this.player.height, bounds.width/UNIT, bounds.height/UNIT, hud.viewport, this.viewportHeight, dt,
    !!this.motionQuery?.matches, game.geometry.boundary, hud, this.player.height, p.angle, this.marineEnvelope,
    this.reconcileCameraFocus, this.impulseOffset.x, this.impulseOffset.y, punchScale, this.cameraPlan.zoomFloor,
    this.residualKick);
   this.cameraRig.setResidualKick(this.residualKick.x, this.residualKick.z);
   const roll = this.motionQuery?.matches ? 0 : this.cameraRig.currentRoll * this.options.screenShake;
   if (Math.abs(roll) > 1e-5) {
    this.camera.rotateZ(roll);
    this.camera.updateMatrixWorld();
   }
   hud.refreshFit(this.camera, this.screenPoint);
   this.focus.copy(this.cameraRig.focus);
  }
  if(scene){
   this.storyCamera.weapon(scene,this.player);
   this.storyCamera.apply(this.camera,scene,reducedMotion);
  }
  // PERF13: submit actors only inside the final camera's conservative pose sphere.
  this.actorPoseFrustum.setFromProjectionMatrix(this.actorPoseMatrix.multiplyMatrices(this.camera.projectionMatrix,this.camera.matrixWorldInverse));
  for(const model of this.actors.values()){this.actorPoseBounds.center.copy(model.root.position);this.actorPoseBounds.center.y+=model.height*.5;this.actorPoseBounds.radius=model.root.userData.perf13CullRadius??model.height+2;model.root.visible=this.actorPoseFrustum.intersectsSphere(this.actorPoseBounds);}
  this.trimCorpses();
  for(const corpse of this.corpses){
   if(this.ragdolls.isActive(corpse.id)){corpse.model.root.visible=true;continue;}
   corpse.model.root.visible=this.corpseOnScreen(corpse);
  }
  // CAM12: camera-projected presentation consumers use the final matrix.
  if(menu)clearInteriorCutaways();
  else updateOriginalInteriorCutaways(this.world.getObjectByName('e9-original-ship-kit'),this.camera,p,this.player.height,enemies,this.actors,this.roomCutawayTargets,deathDt,!!this.motionQuery?.matches,this.corpses);
  updateWorldDressing(this.world,this.time,!!this.motionQuery?.matches);
  this.effects.beginPriorityActors(this.camera);
  this.healthBars.advance(deathDt);
  // CAM12 final-pose framing end.
  const socket=this.player.muzzleWorld!(this.shotSocket);
  const ejectPos=this.player.ejectionWorld?.(this.ejectSocket)??undefined;
  const weaponLook=look.weapon?LOOK_PALETTES[look.weapon.core]:null;this.effects.setBuildLook(look);
  this.muzzleAge+=dt;
  for(const shot of this.pendingShots){
   const id=shot.weapon??'pistol',profile=DISCHARGE[id];
   this.effects.shot(socket,shot.angle??p.angle,id,shot.form,shot.spec,shot.heatFraction,ejectPos,shot.precision,shot.shotId);
   if(shot.bullRush){
    const sa=shot.angle??p.angle,sdx=Math.cos(sa),sdz=Math.sin(sa);
    this.effects.vfx.emitImpact(socket.x+sdx*.38,Math.max(.55,socket.y),socket.z+sdz*.38,sa,'breacher',shot.bullRushForm==='b',false);
   }
   const nextDur=Math.max(.11,profile.life*2.2);
   const nextPeak=profile.light*.32;
   // Smooth blend during rapid automatic fire: steady warm barrel glow instead of 12Hz strobe!
   if(this.muzzleAge<this.muzzleDuration&&this.muzzlePeak>0){
    this.muzzleAge=Math.min(this.muzzleAge,.025);
    this.muzzleDuration=Math.max(this.muzzleDuration,nextDur);
    this.muzzlePeak=Math.max(this.muzzlePeak,nextPeak);
   }else{
    this.muzzleAge=0;
    this.muzzleDuration=nextDur;
    this.muzzlePeak=nextPeak;
   }
   this.muzzle.color.setHex(weaponLook?.tracer??profile.tint);
   const angle=shot.angle??p.angle;
   this.muzzle.position.set(socket.x+.22*Math.cos(angle),socket.y,socket.z+.22*Math.sin(angle));
  }
  this.pendingShots.length=0;
  for(const b of game.bullets)if(b.kind==='player'&&!b.visualMuzzle){const distance=Math.max(0,(socket.x-p.x/UNIT)*Math.cos(b.request.angle)+(socket.z-p.y/UNIT)*Math.sin(b.request.angle))*UNIT;b.visualMuzzle={x:socket.x,y:socket.y,z:socket.z,distance};}
  if(this.muzzleAge<this.muzzleDuration&&this.muzzlePeak>0){
   const u=Math.max(0,Math.min(1,this.muzzleAge/this.muzzleDuration));
   // Match the muzzle stamp's first exposure. A round can travel all the
   // way to a nearby target before the next presentation frame.
   const env=u<.22 ? .28+.72*T.MathUtils.smoothstep(u,0,.22) : Math.pow(1-(u-.22)/.78,1.8);
   this.muzzle.intensity=this.muzzlePeak*env*this.options.flashIntensity*(this.motionQuery?.matches?.5:1);
  }else{
   this.muzzle.intensity=0;
  }
  this.interimAbilities.kit?.ribbons.hudViewport.set(hud.viewport.left,hud.viewport.bottom,hud.viewport.right,hud.viewport.top);
  this.interimAbilities.updatePriority(this.camera);
  if(this.graphicsAblation==='prioritySampling')this.interimAbilities.root.traverse(object=>{
   const material=(object as T.Mesh<T.BufferGeometry,T.ShaderMaterial>).material;
   const sampling=material?.uniforms?.diagnosticPrioritySampling;
   if(sampling)sampling.value=false;
  });
  this.effects.setGroundPriorityTexture(this.interimAbilities.priorityMask?.texture,this.graphicsAblation!=='prioritySampling');
  const overclockMs=!menu&&abilities?.slots?.overdrive?.id==='overclock'&&abilities.hostileTimeScale<1
   ? abilities.overdrive.activeRemainingMs : 0;
  this.effects.update(deathDt,this.camera,game.bullets,p.x/UNIT,p.y/UNIT,p.radius/UNIT,enemies,this.actorPosition,this.strikePosition,hud.viewport,menu?undefined:game,this.motion,overclockMs);
  // The previous owner keeps tracking its own socket while its claw glow fades out.
  const strikeOwner=this.effects.strikeOwner,fadingStrike=this.fadingStrikeOwner;
  this.actors.forEach((actor,id)=>{
   const owner=id===strikeOwner,point=owner||id===fadingStrike?this.strikePosition(id):undefined;
   actor.strikeLight?.(point,owner?this.effects.strikeStrength:0,deathDt);
  });
  if(strikeOwner>=0)this.fadingStrikeOwner=strikeOwner;
  if(this.graphicsAblation==='floorResidues'){
   this.effects.showFloorDecals(false);
   this.interimAbilities.kit?.hideFloorResidues();
  }
  const hdrRounds=this.tier==='high';
  let bulletCount=0,rocketCount=0,grenadeCount=0,plasmaCount=0;
  for(const b of game.bullets){
   if(b.kind==='hazard')continue;
   if(b.kind==='player'&&(2-b.life)*b.request.speed<(b.visualMuzzle?.distance??0))continue;
   const id=b.request.weaponId,grenade=b.kind==='grenade',own=b.kind==='player'?weaponLook:null;
   let poolMesh:T.InstancedMesh,slot:number;
   if(grenade){if(grenadeCount>=32)continue;poolMesh=this.grenadeMesh;slot=grenadeCount;}
   else if(id==='rocket'){if(rocketCount>=48)continue;poolMesh=this.rocketMesh;slot=rocketCount;}
   else if(id==='plasma'){if(plasmaCount>=160)continue;poolMesh=this.plasmaMesh;slot=plasmaCount;}
   else{if(bulletCount>=320)continue;poolMesh=this.bulletMesh;slot=bulletCount;}
   const position=this.motion.projectile(b);
   this.dummy.position.set(position.x/UNIT,grenade?grenadeHeight(b.life,b.supportingCover?.coverHeightM):b.visualMuzzle?.y??.95,position.y/UNIT);
   this.dummy.rotation.set(0,Math.PI/2-b.request.angle,0);
   const heat=T.MathUtils.clamp(b.request.heatFraction??0,0,1);
   const spec=b.kind==='player'?b.request.spec:undefined;
   const precisionPistol=id==='pistol'&&!!b.request.precision;
   if(grenade){this.dummy.rotateX((1-b.life/1.1)*7.0);this.dummy.scale.set(.116,.116,.164);}
   else if(id==='rocket'){this.dummy.scale.set(.071,.071,.29);}
   else if(id==='plasma'){const plasmaScale=T.MathUtils.lerp(1,1.32,heat);this.dummy.scale.set(.071*plasmaScale,.071*plasmaScale,.23*plasmaScale);}
   else if(id==='shotgun'){this.dummy.scale.set(.026,.026,.095);}
   else if(id==='rifle'){this.dummy.scale.set(.028,.028,.15);}
   else{this.dummy.scale.set(.030,.030,.115);}
   if(precisionPistol&&spec!=='fifth-rail'){this.dummy.scale.x*=1.35;this.dummy.scale.y*=1.35;}
   if(spec==='deadeye'){this.dummy.scale.z*=1.35;}
   else if(spec==='fifth-rail'){this.dummy.scale.x*=1.35;this.dummy.scale.y*=1.35;this.dummy.scale.z*=1.8;}
   else if(spec==='redline'){const hs=1+Math.min(.28,Math.max(0,((b.request.heatFraction??0.5)-.5)/.5)*.28);this.dummy.scale.multiplyScalar(hs);}
   else if(spec==='fast-fuse'){this.dummy.scale.z*=1.3;}
   if(own){this.dummy.scale.x*=own.head;this.dummy.scale.y*=own.head;}
   this.dummy.updateMatrix();
   poolMesh.setMatrixAt(slot,this.dummy.matrix);
   if(spec==='deadeye')this.bulletColor.setHex(0xfff6dd);
   else if(spec==='fifth-rail')this.bulletColor.setHex(0xfff8dc);
   else if(spec==='redline')this.bulletColor.setHex(0x86f0ff).lerp(this.lookHot.setHex(0xf4fbff),Math.min(1,Math.max(0,((b.request.heatFraction??0.5)-.5)/.45)));
   else if(spec==='fast-fuse')this.bulletColor.setHex(0xfff5d4);
   else if(own)this.bulletColor.setHex(own.tracer).lerp(this.lookHot.setHex(own.core),.45);
   else this.bulletColor.setHex(grenade?0xd98a3c:id==='plasma'?0x86f0ff:id==='rocket'?0xffba6b:id==='shotgun'?0xffc882:id==='rifle'?0xffdc9e:0xffe5b8);
   if(hdrRounds){
    const flash=this.options.flashIntensity;
    const gain=flash<=0?1:id==='rocket'?1+flash*.28:id==='plasma'?1+flash*T.MathUtils.lerp(.20,.35,heat):precisionPistol?1+flash*.30:grenade?1+flash*.12:1+flash*.18;
    this.bulletColor.multiplyScalar(gain);
   }
   poolMesh.setColorAt(slot,this.bulletColor);
   if(grenade)grenadeCount++;
   else if(id==='rocket')rocketCount++;
   else if(id==='plasma')plasmaCount++;
   else bulletCount++;
  }
  submitInstances(this.bulletMesh,bulletCount);
  submitInstances(this.rocketMesh,rocketCount);
  submitInstances(this.grenadeMesh,grenadeCount);
  submitInstances(this.plasmaMesh,plasmaCount);
  this.buildSignature?.update(look,p.x/UNIT,p.y/UNIT,dt,!menu&&!scene&&!game.combat.snapshot.dead,this.tier==='low',!!this.motionQuery?.matches);

  const revealed=game.savedArmourReveal;
  this.pickupInstances?.update(visiblePickups,this.time,revealed&&{id:revealed.id,age:game.elapsed-revealed.at},!!this.motionQuery?.matches);
  if(this.pickupInstances)this.pickupInstances.root.visible=!menu&&!scene;
  // Rebuilt maps keep their key even on Low. Rate-limit moving casters, but
  // flush the last pose when motion stops or the map clock freezes.
  if(casterMoved)this.mapShadowPending=true;
  if(this.mapShadowPending&&(!casterMoved||snapExit||dt===0))this.shadowsDirty=true;
  const periodic=menu||this.mapShadowPending||(!this.room.map&&!game.node.arena&&!INTERIOR_ROOMS.has(game.node.templateId));
  this.shadowTime+=dt;
  this.renderer.shadowMap.needsUpdate=this.shadowsDirty||(periodic&&this.shadowTime>=1/30);
  if(this.renderer.shadowMap.needsUpdate){this.shadowTime=0;this.shadowsDirty=false;this.mapShadowPending=false;}
  this.afflictions.update(this.scene.children,this.camera,this.time,this.interimAbilities.kit?.statusOwners);this.renderer.info.reset();
  this.screenPoint.set(menu?TITLE_STAGE.marine.x:p.x/UNIT,1.4,menu?TITLE_STAGE.marine.z:p.y/UNIT).applyMatrix4(this.camera.matrixWorldInverse);this.post.setFocus?.(-this.screenPoint.z,menu);
  // Keep preparation/picking on the normal layer, including after interrupted frames.
  if(menu)this.lighting.suppressCombatFeedback?.(this.muzzle);
  const cameraLayerMask=this.camera.layers.mask,autoClear=this.renderer.autoClear;this.camera.layers.set(menu?CINEMATIC_LAYER:0);
  // WARN16 uses the existing ink composite and the actor IDs in its opaque buffer.
  let overlap=0;
  this.post.beginCombatOutlines();
  if(!menu&&this.graphicsAblation!=='silhouette')for(let index=0;index<enemies.length;index++){
   const enemy=enemies[index];
   if(enemy.health>0){
    const reach=enemy.radius+p.radius;
    overlap=Math.max(overlap,1-T.MathUtils.smoothstep(Math.hypot(enemy.x-p.x,enemy.y-p.y),reach*.4,reach));
   }
   // Small bodies inherit the same exclusive owner as the contact stroke.
   if(!plated(enemy.type) && enemy.id!==this.effects.strikeOwner)continue;
   if(enemy.champion==='warden'||enemy.health<=0||!(enemy.windupMs>0||enemy.chargeMs>0||enemy.meleeOrder===1||enemy.meleePhase==='strike'))continue;
   const actor=this.actors.get(enemy.id);if(actor)this.post.markCombatOutline(actor.root);
  }
  this.post.finishCombatOutlines(deathDt);
  try{
   this.roomDepth.update(!menu&&this.tier==='high');
   const hidden=menu||combat.dead||!!scene;
   const reveal=this.graphicsAblation!=='silhouette';
   this.playerBeacon.update(this.player.root,p.angle,hidden,this.effects.warningNear(p.x/UNIT,p.y/UNIT),dt,blackout,reveal,reducedMotion,overlap);
   // The mask needs this frame's pose and depth. Draw it before presentation
   // so the full-resolution canvas stays bound through the HUD draw.
   // Post grade stays on the PR #205 COMBAT_GRADE LUT fast path (preserveVfxChroma handles HDR highlights).
   const activeKey=this.lighting.key;
   this.keyLightDir.subVectors(activeKey.position,activeKey.target.position);
   if(this.keyLightDir.lengthSq()>1e-6){
    this.keyLightDir.normalize();
    (this.post as {setKeyLightDirection?:(x:number,y:number,z:number)=>void}).setKeyLightDirection?.(this.keyLightDir.x,this.keyLightDir.y,this.keyLightDir.z);
   }
   this.post.setReducedMotion(reducedMotion);
   const postKick=this.cameraRig.getPostKick(reducedMotion?0:this.options.screenShake);
   this.post.setImpactKickFallback(postKick.x,postKick.y);
   const activeSupport=!menu&&!scene&&(game.status==='playing'||game.status==='paused');
   // Pause suppresses placement sites and discharge readiness in the live
   // getters. Redraw the last usable snapshot against the current camera
   // on resize or recovery, without changing the predictions on screen.
   if(!activeSupport||game.status!=='paused'||this.stationViewRevision!==game.roomRevision){
    this.stationViewRevision=game.roomRevision;
    this.padView=activeSupport?game.flightDeckSite:undefined;
    this.postView=activeSupport?game.surveyPostSite:undefined;
    this.spotterView=activeSupport?game.gunneryView:undefined;
    this.riposteView=activeSupport?game.supportRiposteMarks:undefined;
   }
   this.flightDeckMarker.update(this.padView,UNIT,reducedMotion);
   this.surveyPostMarker.update(this.postView,UNIT,reducedMotion);
   const stationAnchor=(id:number)=>{
    // The legacy boss and its nests use the same presentation as ordinary
    // targets. Their contact radii live on the targeting snapshot.
    if(id<0){
     if(!q.active||q.defeated)return;
     const target=game.targets().find(t=>t.id===id&&t.health>0);
     const model=id===-1?this.queen?.root:this.nests.get(-100-id);
     return target&&model?.visible?{
      x:target.x,y:target.y,radius:target.radius,height:id===-1?this.queen?.height??4.5:1.35,
      spotter:id===-1?this.queen?.spotter:undefined,
     }:undefined;
    }
    const enemy=enemies.find(e=>e.id===id&&e.health>0), actor=this.actors.get(id);
    return enemy&&actor?.root.visible?{
     x:actor.root.position.x*UNIT,y:actor.root.position.z*UNIT,
     height:actor.height,radius:enemy.radius,spotter:actor.spotter,
    }:undefined;
   };
   this.stationMarkers.update(this.spotterView,stationAnchor,UNIT,this.camera,reducedMotion);
   this.settlementMarks.update(activeSupport?game.elapsed:undefined,stationAnchor,UNIT,this.camera,reducedMotion);
   this.post.render(dt, hidden || !reveal ? undefined : () => {
    this.playerBeacon.renderMask(this.renderer, this.camera, p, this.player.height,
     this.post.sceneDepthTexture, this.post.sceneGeometryTexture, rigAccent(rig));
   });
   // The world pass has resolved this frame's bones, including pose and rank changes.
   this.healthBars.update(this.healthEntries,this.camera,this.viewportWidth,this.viewportHeight,menu,menu?undefined:this.playerScreenBounds(p.radius));
   const site=activeSupport?game.supportSalvage:undefined;
   const mark=activeSupport?game.supportReturnMark:undefined;
   const markedId=mark&&mark.remainingMs>0?mark.id:undefined;
   const returnTarget=markedId!==undefined?stationAnchor(markedId):undefined;
   const reply=this.riposteView?.flatMap(m=>{
    const actor=stationAnchor(m.id);
    return actor?[{...actor,fireNow:m.fireNow}]:[];
   });
   const alignment=activeSupport?game.supportCarryAlignment:undefined;
   const front=alignment&&stationAnchor(alignment.front),rear=alignment&&stationAnchor(alignment.rear);
   const primerView=activeSupport?game.supportCrossBorePrimer:undefined;
   const primer=primerView&&primerView.remainingMs>0?stationAnchor(primerView.id):undefined;
   this.supportSetup.update(site&&site.remainingMs>0?site.at:undefined,returnTarget,
    UNIT,this.camera,reply,front&&rear?{front,rear}:undefined,primer,game.elapsed,reducedMotion,this.viewportHeight);
   this.supportSetup.updateReturns(game.status==='reward'||game.status==='route'?Math.min(delta,.05):dt,this.camera,!menu,reducedMotion,this.viewportHeight);
   this.renderer.autoClear=false;this.renderer.render(this.hudScene,this.camera);
   this.frameQueue.submitted(frameMs);
  }
  finally{
   this.playerBeacon.releaseSceneTextures();
   this.renderer.autoClear=autoClear;this.camera.layers.mask=cameraLayerMask;
  }
 }

 private captureRoomReflections(){
  if(!this.reflection||this.reflection.texture)return;
  // A retained world can still be in the middle of a projection, a
  // key turn or a reactor surge after a context restore. Keep those
  // transient states out of the static room reflection.
  const map=this.room.map;
  if(map){
   map.update({time:0,dt:0,exitOpen:false,reducedMotion:true,incoming:[],snapExit:true,cleared:false});
   this.firstMapFrame=true;
  }
  const excluded=this.scene.children.filter(object=>object!==this.world&&object!==this.lighting.root&&object!==this.arena?.root);
  excluded.push(this.lighting.lamp.root,this.lighting.pool.root,this.lighting.blast);
  const storyParticles=this.world.getObjectByName('source-anchored-story-particles');if(storyParticles)excluded.push(storyParticles);
  clearInteriorCutaways();
  this.reflection.capture(this.roomWidth/2,2,this.roomHeight/2,excluded,this.tier==='high'&&this.preparationTiming?.room!=='reactor-vault'?this.materialWarmup?.root:undefined);
 }

 /** Fit both silhouettes below the boss header and above the desktop action bar. */
 private protectBossFraming(px:number,pz:number,playerRadius:number,qx:number,qz:number){
  // Reserve 18% at the top and 24% below; this envelope is independent of DOM layout.
  const queenHeight=this.queen?.height??4.5,v=this.hudFraming?.viewport??FULL_COMBAT_VIEWPORT;
  for(let pass=0;pass<3;pass++){
   let left=Infinity,right=-Infinity,top=-Infinity,bottom=Infinity;
   for(let actor=0;actor<2;actor++){
    const x=actor?qx:px,z=actor?qz:pz,radius=actor?3.4:playerRadius,height=actor?queenHeight:this.player.height;
    for(let ix=-1;ix<=1;ix+=2)for(let iz=-1;iz<=1;iz+=2)for(let iy=0;iy<2;iy++){
     this.screenPoint.set(x+ix*radius,iy*height,z+iz*radius).project(this.camera);
     left=Math.min(left,this.screenPoint.x);right=Math.max(right,this.screenPoint.x);top=Math.max(top,this.screenPoint.y);bottom=Math.min(bottom,this.screenPoint.y);
    }
   }
   const scale=Math.min(1,1.8*v.halfX/(right-left),1.12*v.halfY/(top-bottom));
   if(scale<1){this.camera.zoom*=scale*.98;this.camera.updateProjectionMatrix();continue;}
   const dx=(left+right)*.5-v.centerX,dy=(top+bottom)*.5-v.centerY-.08*v.halfY;
   this.screenPoint.set((px+qx)*.5,0,(pz+qz)*.5).project(this.camera);this.screenTarget.copy(this.screenPoint);this.screenTarget.x-=dx;this.screenTarget.y-=dy;
   this.screenPoint.unproject(this.camera);this.screenTarget.unproject(this.camera);this.screenPoint.sub(this.screenTarget);
   this.screenPoint.z-=this.screenPoint.y*this.camera.matrixWorld.elements[10]/this.camera.matrixWorld.elements[9];this.screenPoint.y=0;
   this.camera.position.add(this.screenPoint);this.camera.updateMatrixWorld();
  }
 }

 /** Reserve projected body headroom even while aim lead or recoil is settling. */
 private protectPlayerFraming(x:number,z:number,radius:number,angle=0){
  protectPlayerFrame(this.camera,this.cameraRig.focus,x,z,radius,this.player.height,this.screenPoint,this.screenTarget,this.hudFraming?.viewport??FULL_COMBAT_VIEWPORT,angle);this.focus.copy(this.cameraRig.focus);
 }

 private readonly roomCutawayTargets=new RoomCutawayTargets();
 private syncPools(pools:readonly {id:number;x:number;y:number;radius:number;life:number;warning:number}[],hull?:RoomTemplate['boundary']){
  const poolIds=this.activePoolIds;poolIds.clear();
  for(const p of pools){
   if(p.warning>0)continue;
   poolIds.add(p.id);let mesh=this.poolMeshes.get(p.id);
   if(!mesh){mesh=new T.Mesh(acidPoolGeometry(p,hull),new AcidPoolMaterial(p.id));registerGeometry(mesh);mesh.renderOrder=29;mesh.rotation.x=-Math.PI/2;this.scene.add(mesh);this.contextResources?.track(mesh);this.poolMeshes.set(p.id,mesh);}
   mesh.position.set(p.x/UNIT,ACID_POOL_Y,p.y/UNIT);mesh.scale.setScalar(p.radius/UNIT);
   if(this.tier==='high'&&this.options.dynamicLights){const light=this.attachedLight;light.x=p.x/UNIT;light.y=.18;light.z=p.y/UNIT;light.color=0x9dff5a;light.intensity=1.8;light.distance=Math.min(5,2+p.radius/UNIT);light.priority=1;this.lighting.pool.attach(2000000+p.id,light);light.y=1;light.distance=3;}
   mesh.material.opacity=Math.min(.3,p.life*.3);mesh.material.surfaceTime.value=this.motionQuery?.matches?0:this.time;
  }
  for(const[id,mesh]of this.poolMeshes)if(!poolIds.has(id)){mesh.geometry.dispose();mesh.material.dispose();mesh.removeFromParent();this.poolMeshes.delete(id);}
 }
 private clearPools(){for(const mesh of this.poolMeshes.values()){mesh.geometry.dispose();mesh.material.dispose();mesh.removeFromParent();}this.poolMeshes.clear();}
 dispose(){if(this.disposed)return;this.disposed=true;this.presentSpecimen(undefined,0,true);this.lastLight.dispose();this.orchard.dispose();this.bodyImpacts.dispose();for(const room of this.rooms.values())room.physics.onContact=undefined;this.frameQueue.reset();this.pincerPresentation.dispose();this.conditionVisuals.dispose();this.siegeBoundary.dispose();this.supportSetup.dispose();this.stationMarkers.dispose();this.settlementMarks.dispose();this.flightDeckMarker.dispose();this.surveyPostMarker.dispose();this.floorChoiceMarkers.dispose();for(const room of this.rooms.values())room.dispose();this.rooms.clear();this.deckMaps.dispose();this.remains.dispose();for(const c of this.corpses)this.actorPool.release(c.model);this.corpses=[];this.corpseIds?.clear();for(const model of this.actors.values())this.actorPool.release(model);this.actors.clear();for(const n of this.nests.values())disposeModel(n);this.nests.clear();if(this.queen)this.actorPool.release(this.queen);this.queen=null;this.clearPools();this.practicalPools?.dispose();this.arena?.dispose();this.title?.dispose();this.backdrop?.dispose();this.atmosphere.dispose();this.lighting.dispose();this.contacts.dispose();this.afflictions.dispose();this.actorPool.dispose();this.healthBars.dispose();this.pickupInstances?.dispose();this.buildSignature?.dispose();this.playerBeacon?.dispose();this.effects.dispose();this.interimAbilities.dispose();for(const model of [this.player,this.menuMarine,this.menuAlien])if(model){model.stop?.();disposeModel(model.root);}if(this.projectileMeshes){for(const mesh of this.projectileMeshes){mesh.geometry?.dispose();mesh.removeFromParent();}}this.projectileMaterial?.dispose();for(const object of this.warning.children)if(object instanceof T.Mesh){object.geometry.dispose();(object.material as T.Material).dispose();}this.canvas.removeEventListener('webglcontextlost',this.loseGraphics);this.canvas.removeEventListener('webglcontextrestored',this.restoreGraphics);this.motionQuery?.removeEventListener('change',this.motionChanged);this.reflection.dispose();this.post.dispose();this.materialWarmup?.dispose();this.contextResources?.invalidate();this.renderer.dispose();this.surfaces.dispose();}
}
