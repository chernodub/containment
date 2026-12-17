import {deckWindow} from './lighting/DeckWindows';
import {publishBakedRoomPracticals} from './lighting/BakedRoomPracticals';
import {actorArenaKey,arenaKeySource,arenaReceiver,arenaReceiverColor,arenaDeckResponse} from './lighting/ArenaKey';
import {laneWorklight} from './lighting/LaneWorklight';
import {SHIP_ARCHITECTURE_LAYOUTS} from '../game/roguelike/shipArchitectureLayouts';
import {ENVIRONMENT_COMPOSITION} from './lighting/EnvironmentComposition';
import * as T from 'three';
import {groundIndicatorMaterial} from './vfx/GroundIndicatorMaterial';
import {uploadPrefix} from './InstanceUploads';
import type {ShipEnvironment} from './ShipEnvironments';
import type {GraphicsTier} from './FrameBudget';
import type {MapLight} from './maps/contract';
import {setMapWashes} from './maps/light';
import type {ShadowQuality} from './graphicsOptions';
import {getEnvironmentMood,type EnvironmentMood} from './lighting/EnvironmentMoods';
import {LightPool} from './lighting/LightPool';
import {MarineLamp} from './lighting/MarineLamp';
import {roomComposition,type RoomComposition} from './lighting/RoomCompositions';
import {roomValueProfile,setMarineFloorGlow,type RoomValueProfile} from './lighting/RoomValueStandard';

type Fixture={x:number;y:number;z:number;color:number;nativeColor?:boolean;poolAngle?:number;poolStyle?:number;gain?:number;poolWidth?:number;poolDepth?:number;distance?:number;growthSource?:boolean};
const STREAM_FULL_RANGE=10,STREAM_PICKUP_RANGE=14,STREAM_RELEASE_RANGE=16;
const STREAM_FADE_SECONDS=.25;
const APERTURE_STYLE:Readonly<Record<ShipEnvironment,number>>={cryogenics:0,habitation:1,security:1,cargo:2,communications:2,engineering:2,maintenance:0,infested:3,containment:1,reactor:4};
export type ReactorStaging=Readonly<{coreX:number;coreY:number;coreZ:number;coreColor:number;coreRadius:number}>;
/** Stable room lights, motivated practicals and a bounded combat-light pool. */
export class SceneLighting {
 readonly root=new T.Group();
 readonly ambient=new T.HemisphereLight();
 private readonly directionalKey=new T.DirectionalLight();
 readonly coreKey=new T.SpotLight(0xffdfad,352,60,Math.PI*.4,.65,2);
 private get usesCoreSpot():boolean{return this.mood.environment==='reactor'&&(this.bossArena||this.keyPower===0);}
 get key():T.DirectionalLight|T.SpotLight{return this.usesCoreSpot?this.coreKey:this.directionalKey;}
 readonly fill=new T.DirectionalLight();
 readonly rim=new T.DirectionalLight();
 readonly practicalShapes=Array.from({length:4},()=>new T.Vector4(1,0,1,3));
 readonly fixtures=Array.from({length:4},()=>new T.PointLight(0x9edcec,0,5.8,2));
 private readonly arenaKey={position:new T.Vector3(),color:new T.Color()};
 private keyPower=0;
 readonly blast=new T.PointLight(0xffc18a,0,7,2);
 readonly pool=new LightPool('high',4);
 readonly lamp=new MarineLamp();
 mood:EnvironmentMood=getEnvironmentMood();
 staging:ReactorStaging|null=null;
 private window?:ReturnType<typeof deckWindow>;
 /** Set when the room is built on the map contract and brings its own light. */
 private mapLight?:MapLight;
 /** A rebuilt map shapes its light with one shadow that is drawn once, so it keeps it in every setting. */
 get shadowed(){return !!this.mapLight||this.tier==='high'&&this.shadowQuality!=='off';}
 private valueProfile:RoomValueProfile|undefined;private composition:RoomComposition=roomComposition();private width=0;private height=0;private bossArena=false;private manualConsole=false;private overloadFloor=false;private menuPresentation=false;
 private templateArchitecture=false;private interiorPresentation=false;
 private readonly mounts:(Fixture|undefined)[]=new Array(this.fixtures.length);
 private readonly fixtureTint=new T.Color();
 private streamFixtures?:readonly Fixture[];
 private streamX=NaN;
 private streamZ=NaN;
 private refreshFixtures=true;
 private laneLight:{x:number;y:number;z:number;color:number;priority:number;duration:number;distance:number;intensity:number}|undefined;
 private blackout=false;
 private blastLife=0;private blastDuration=1;private blastPeak=0;private time=0;private tier:GraphicsTier='high';private dynamicLights=true;private flashIntensity=1;private disposed=false;private shadowQuality:ShadowQuality='high';
 constructor(private readonly publishActorKey=false){
  this.directionalKey.castShadow=true;this.coreKey.visible=false;this.coreKey.castShadow=true;
  this.coreKey.shadow.mapSize.set(2048,2048);this.coreKey.shadow.camera.near=.3;this.coreKey.shadow.camera.far=75;this.coreKey.shadow.normalBias=.025;this.coreKey.shadow.bias=-.0002;this.coreKey.shadow.radius=1.8;this.coreKey.shadow.intensity=.56;
  const shadow=this.directionalKey.shadow;shadow.mapSize.set(2048,2048);
  Object.assign(shadow.camera,{left:-24,right:24,top:24,bottom:-24,near:.5,far:70});
  shadow.normalBias=.015;shadow.bias=-.0002;shadow.radius=1.8;shadow.intensity=.56;
  this.root.name='scene-lighting';
  this.root.add(this.ambient,this.directionalKey,this.directionalKey.target,this.coreKey,this.coreKey.target,this.fill,this.fill.target,this.rim,this.rim.target,...this.fixtures,this.blast,this.pool.root,this.lamp.root);
  this.applyMood(0,0);
 }
 /** Settings changes may alter shader topology; updates and combat effects never do. */
 setQuality(tier:GraphicsTier,dynamicLights=true,atmosphere=true,flashIntensity=1,shadows:ShadowQuality='high',halfPool=false){
  this.tier=tier;this.shadowQuality=shadows;this.dynamicLights=dynamicLights;this.flashIntensity=Math.max(0,Math.min(1,flashIntensity));
  this.pool.setIntensityScale(this.flashIntensity);
  this.key.castShadow=this.shadowed;const size=shadows==='low'?512:tier==='low'?1024:2048,radius=shadows==='low'?2.5:1.8;for(const light of [this.directionalKey,this.coreKey]){light.shadow.radius=radius;if(light.shadow.mapSize.x!==size){light.shadow.map?.dispose();light.shadow.map=null;light.shadow.mapSize.set(size,size);light.shadow.needsUpdate=true;}}this.pool.setQuality(tier,tier==='high'&&dynamicLights,halfPool);
  this.updateArenaKey();
  if(this.mapLight&&!this.blackout&&!this.menuPresentation)this.applyMapLight(this.mapLight,this.width,this.height);
  this.blast.visible=dynamicLights;this.lamp.setQuality(tier==='high',atmosphere);
  if(!dynamicLights){this.blastLife=0;this.blast.intensity=0;}
  for(let i=0;i<this.fixtures.length;i++){this.fixtures[i].visible=tier==='high'||i<2;if(!this.fixtures[i].visible){this.fixtures[i].intensity=0;this.practicalShapes[i].z=0;}}this.refreshFixtures=true;
 }
 loadRoom(world:T.Group,width:number,height:number,environment?:ShipEnvironment,templateId?:string,pools:readonly {x:number;z:number}[]=[]){
  if(this.publishActorKey){
   publishBakedRoomPracticals(world);
   arenaDeckResponse.value.set(
     templateId==='coolant-plant'?.53:1,
     templateId==='manual-control-chamber'?.52:1,
     templateId==='coolant-plant'?.25:0,
     0,
   );
  }
  const interior=world.getObjectByName('e9-room-interiors');
  const streaming=interior?.userData.streamingDeck;
  const mapLight:MapLight|undefined=world.userData.mapLight;
  // A rebuilt map keeps its whole deck and outer walls inside the shadow map.
  const size=streaming?38:mapLight?Math.hypot(width,height)/2+2:24;
  const shadow=this.directionalKey.shadow.camera;
  if(shadow.right!==size){
   Object.assign(shadow,{left:-size,right:size,top:size,bottom:-size});
   shadow.updateProjectionMatrix();
  }
  this.interiorPresentation=!!interior;
  this.templateArchitecture=Object.hasOwn(SHIP_ARCHITECTURE_LAYOUTS,templateId??'');
  this.width=width;this.height=height;this.bossArena=templateId==='reactor-vault';this.manualConsole=templateId==='manual-control-chamber';this.overloadFloor=templateId==='overload-floor';this.mapLight=mapLight;this.composition=roomComposition(templateId);this.valueProfile=this.mapLight?undefined:roomValueProfile(templateId);this.menuPresentation=false;
  const legacyId=this.mapLight?'':templateId??'';
  this.window=deckWindow(legacyId);
  const source=arenaKeySource(legacyId);
  this.keyPower=source?26*source.y*source.y:0;
  if(source){
   this.arenaKey.position.set(source.x,source.y,source.z);
   this.arenaKey.color.setHex(source.color).lerp(new T.Color(0xfff4dd),.28);
  }
  const service=laneWorklight(legacyId);
  // A worklight is part of the room. Transient flashes must not evict it.
  this.laneLight=service?{x:service.x/32,y:service.y,z:service.z/32,color:service.color,priority:Infinity,duration:1,distance:9.2,intensity:0}:undefined;
  this.blastLife=0;this.blast.intensity=0;this.pool.reset();this.time=0;
  this.mood=getEnvironmentMood(environment??(templateId==='reactor-vault'?'reactor':undefined));
  this.staging=templateId==='reactor-vault'?{coreX:width/2,coreY:2.6,coreZ:height/2,coreColor:0xffdfab,coreRadius:4.9}:null;
  world.updateWorldMatrix(true,true);
  if(templateId==='overload-floor')this.staging=this.authoredCore(world,width,height);
  this.blackout=false;this.updateArenaKey();this.applyMood(width,height);
  world.updateWorldMatrix(true,true);const candidates:Fixture[]=[],position=new T.Vector3();
  world.traverse(object=>{
   const authored=object.userData.lightFixtures as Fixture[]|undefined;
   if(authored)for(const fixture of authored){position.set(fixture.x,fixture.y,fixture.z).applyMatrix4(object.matrixWorld);candidates.push({...fixture,x:position.x,y:position.y,z:position.z});}
   // Authored meshes are merged by material: their centers are never fixture origins.
   if(object.userData.bakedEnvironment||!(object instanceof T.Mesh)||Array.isArray(object.material))return;
   const material=object.material;
   if(!(material instanceof T.MeshStandardMaterial)||material.emissiveIntensity<.5||material.emissive.getHex()===0)return;
   object.getWorldPosition(position);if(position.y<.65)return;
   candidates.push({x:position.x,y:position.y,z:position.z,color:material.emissive.getHex()});
  });
  const boundary=world.userData.lightingBoundary as readonly {x:number;y:number}[]|undefined;
  if(this.mood.environment!=='reactor'&&boundary?.length){
   const inverse=world.matrixWorld.clone().invert();let write=0;
   for(const fixture of candidates){
    position.set(fixture.x,fixture.y,fixture.z).applyMatrix4(inverse);let inside=false,edgeDistance=Infinity;
    for(let i=0,j=boundary.length-1;i<boundary.length;j=i++){
     const a=boundary[i],b=boundary[j];
     if((a.y>position.z)!==(b.y>position.z)&&position.x<(b.x-a.x)*(position.z-a.y)/(b.y-a.y)+a.x)inside=!inside;
     const dx=b.x-a.x,dz=b.y-a.y,t=Math.max(0,Math.min(1,((position.x-a.x)*dx+(position.z-a.y)*dz)/(dx*dx+dz*dz||1)));
     edgeDistance=Math.min(edgeDistance,Math.hypot(position.x-a.x-dx*t,position.z-a.y-dz*t));
    }
    if(inside||edgeDistance<=1.1)candidates[write++]=fixture;
   }
   candidates.length=write;
  }
  // Match each baked pool to a real lamp once. Camera coverage and the
  // marine's position must never move a lit fixture to a different wall.
  this.streamFixtures=streaming?candidates:undefined;
  this.mounts.fill(undefined);
  if(this.staging)this.mounts[0]={x:this.staging.coreX,y:this.staging.coreY,z:this.staging.coreZ,color:this.staging.coreColor};
  for(let i=0;i<this.fixtures.length;i++){
   const pool=pools[i];
   this.mounts[i]??=this.nearestMount(candidates,pool?.x??width/2,pool?.z??height/2);
   this.bindFixture(i);
  }
  this.refreshFixtures=true;
 }
 private nearestMount(candidates:readonly Fixture[],x:number,z:number,range=Infinity){
  let nearest:Fixture|undefined,best=range*range;
  for(const f of candidates){
   const distance=((f.x-x)**2+(f.z-z)**2)/(f.growthSource?4:1);
   if(distance>=best)continue;
   if(this.mounts.some(other=>other&&(f.x-other.x)**2+(f.z-other.z)**2<4))continue;
   nearest=f;best=distance;
  }
  return nearest;
 }
 private bindFixture(i:number,fade=1){
  const light=this.fixtures[i],fixture=this.mounts[i],core=!!this.staging&&i===0;
  light.userData.reactorCore=core;light.userData.reactorMood=this.mood.environment==='reactor';
  light.userData.poolCenterX=this.width/2;light.userData.poolCenterZ=this.height/2;
  light.userData.fixtureFade=fade;
  if(!fixture){light.intensity=0;this.practicalShapes[i].z=0;return;}
  light.position.set(fixture.x,fixture.y,fixture.z);light.color.setHex(fixture.color);this.setFixtureShape(light,fixture,i);
  if(!core&&!fixture.nativeColor){
   const accent=this.mood.environment==='infested'&&i%3===2?0xdc5bcb:this.mood.environment==='security'&&i%2?0xf1f4ff:this.mood.practical.color;
   light.color.lerp(this.fixtureTint.setHex(accent),this.mood.environment==='reactor'?.92:.9);
  }
  light.distance=fixture.distance??(core?10:this.mood.environment==='reactor'?7.5:this.mood.practical.distance);
  light.intensity=light.visible?(this.mapLight?fixture.gain??0:core?14:this.mood.practical.intensity):0;
 }
 /** Shift the orthographic shadow map without changing the sun direction,
  * resetting transient lights, or rebuilding the lighting topology. */
 moveDeck(x:number,z:number,fixtures:Fixture[]){
  this.streamFixtures=fixtures;
  this.streamX=this.streamZ=NaN;
  const {position,target}=this.directionalKey;
  position.x+=x-target.position.x;
  position.z+=z-target.position.z;
  target.position.x=x;target.position.z=z;
 }
 private updateArenaKey(){
  const light=this.arenaKey;
  if(this.publishActorKey){
   const active=!this.menuPresentation&&!this.blackout&&this.keyPower>0;
   actorArenaKey.value.set(light.position.x,light.position.y,light.position.z,active?this.keyPower:0);
   arenaReceiver.value.set(light.position.x,light.position.y,light.position.z,active?(this.tier==='low'?1:-this.keyPower):0);
   arenaReceiverColor.value.copy(light.color);
  }
 }
 private setFixtureShape(light:T.PointLight,fixture:Fixture,index:number){
  const angle=fixture.poolAngle??Math.atan2(this.width/2-fixture.x,this.height/2-fixture.z);
  light.userData.poolAngle=angle;light.userData.worldBounceGain=this.interiorPresentation?0:ENVIRONMENT_COMPOSITION[this.mood.environment].bounce;
  const profile=ENVIRONMENT_COMPOSITION[this.mood.environment],style=fixture.poolStyle??(this.templateArchitecture?1:APERTURE_STYLE[this.mood.environment]);light.userData.poolStyle=style;light.userData.fixtureGain=fixture.gain??1;light.userData.poolWidth=fixture.poolWidth??(this.templateArchitecture?.55:profile.width);light.userData.poolDepth=fixture.poolDepth??(this.templateArchitecture?7:profile.depth);
  // Long axis follows the visible emitter toward the room; cross-axis stays narrow.
  this.practicalShapes[index].set(Math.sin(angle),Math.cos(angle),light.visible?(fixture.poolWidth??(this.templateArchitecture?.55:profile.width)):0,fixture.poolDepth??(this.templateArchitecture?7:profile.depth));
 }
 setPlayer(x:number,z:number,aimRadians:number,dt:number){
  this.lamp.update(x,z,aimRadians);setMarineFloorGlow(x,z);
  if(this.menuPresentation)return false;
  const refresh=this.refreshFixtures;
  this.refreshFixtures=false;
  if(!this.streamFixtures){
   if(refresh)for(let i=0;i<this.fixtures.length;i++)this.bindFixture(i);
   return refresh;
  }

  // Infinite has no fixed room perimeter. Keep each slot on its mount
  // until its light is out of range, then bring the replacement up gently.
  if(refresh)this.mounts.fill(undefined);
  const search=refresh||!Number.isFinite(this.streamX)||Math.hypot(x-this.streamX,z-this.streamZ)>=1.25;
  if(search){this.streamX=x;this.streamZ=z;}
  let changed=refresh;
  for(let i=0;i<this.fixtures.length;i++){
   const light=this.fixtures[i];
   if(!light.visible)continue;
   let mount=this.mounts[i];
   if(!mount){
    if(!search)continue;
    mount=this.mounts[i]=this.nearestMount(this.streamFixtures,x,z,STREAM_PICKUP_RANGE);
    this.bindFixture(i,0);
    if(!mount)continue;
    changed=true;
   }
   const distance=Math.hypot(mount.x-x,mount.z-z);
   const target=1-T.MathUtils.smoothstep(distance,STREAM_FULL_RANGE,STREAM_RELEASE_RANGE);
   const fade=light.userData.fixtureFade,step=dt/STREAM_FADE_SECONDS;
   const next=refresh?target:fade+T.MathUtils.clamp(target-fade,-step,step);
   if(next!==fade){light.userData.fixtureFade=next;changed=true;}
   if(next===0&&distance>=STREAM_RELEASE_RANGE){
    this.mounts[i]=undefined;
    this.bindFixture(i,0);
    this.streamX=NaN;
   }
  }
  return changed;
 }
 explosion(x:number,z:number,radius:number,color=0xffbc76){
  if(!this.dynamicLights)return;
  // A small sympathetic pop should not drag the dominant light off a larger detonation.
  const peak=Math.min(17,4+radius*2.7);
  if(this.blast.intensity>peak*this.flashIntensity)return;
  this.blast.position.set(x,Math.min(1.45,.42+radius*.2),z);
  this.blast.distance=Math.min(8,Math.max(2.4,radius*1.72));
  this.blast.color.setHex(color);
  this.blastPeak=peak;
  this.blastDuration=this.blastLife=Math.min(.38,.17+radius*.04);
  this.blast.intensity=peak*this.flashIntensity;
 }
 update(dt:number){
  const delta=Number.isFinite(dt)?Math.max(0,dt):0;this.time+=delta;this.pool.update(delta);
  this.blastLife=Math.max(0,this.blastLife-delta);const heat=this.blastLife/this.blastDuration;
  this.blast.intensity=this.blastPeak*this.flashIntensity*(.67*heat**4+.33*heat**2);
  if(this.menuPresentation)return;
  if(this.laneLight&&this.tier==='high'&&this.dynamicLights){
   // Match floor illuminance at the source, compensating for the lower lamp height.
   this.laneLight.intensity=1.30*this.lamp.light.intensity*(this.laneLight.y/1.65)**2*(this.blackout?.15:1);
   this.pool.attach('lane-worklight',this.laneLight);
  }
  const behavior=this.mood.practical.behavior;
  for(let i=0;i<this.fixtures.length;i++){
   const light=this.fixtures[i];if(!light.visible||!this.mounts[i])continue;
   const phase=this.time+i*1.73;
   const animated=behavior==='alarm'?.8+.2*Math.sin(phase*3):behavior==='pulse'?.72+.28*Math.sin(phase*1.4):behavior==='reactor'?(light.userData.reactorCore?.9+.1*Math.sin(this.time*2.1):.65+.35*Math.pow(Math.max(0,Math.cos(this.time*1.2-i*Math.PI/2)),4)):1;
   const climax=this.mood.environment==='reactor'&&!!this.staging&&!this.bossArena;if(climax&&i>0){light.color.setHex(0xff3018);light.distance=4.2;}
   const reserve=this.blackout?(i===0&&(this.staging||this.valueProfile?.landmark) ? .12 : 0):1;
   light.intensity=this.mapLight?reserve*light.userData.fixtureGain:reserve*(light.userData.reactorCore?this.bossArena?25:14:climax?65:this.mood.practical.intensity*this.composition.practicalGain*(this.valueProfile?.practicals??1))*(light.userData.fixtureGain??1)*light.userData.fixtureFade*(1+(animated-1)*this.flashIntensity);
  }
 }
 setBlackout(active:boolean){
  if(this.blackout===active)return;
  this.blackout=active;this.updateArenaKey();this.refreshFixtures=true;
  this.applyMood(this.width,this.height);
  this.lamp.setBlackout(active);
  if(active){
   for(const light of [this.ambient,this.key,this.fill,this.rim])light.intensity*=.17;
  }
 }
 /** Reuses the prepared fixed lights; menu transitions create no shader topology. */
 setMenu(enabled:boolean){
  if(this.menuPresentation===enabled)return;this.menuPresentation=enabled;this.updateArenaKey();
  if(!enabled){this.applyMood(this.width,this.height);this.refreshFixtures=true;return;}
  this.suppressCombatFeedback();
  this.ambient.intensity=.078;this.ambient.color.setHex(0x8098b0);
  this.key.position.set(25.9,4.55,11.2);this.key.target.position.set(23.4,2,14.7);this.key.color.setHex(0xc9eafa);this.key.intensity=this.key instanceof T.SpotLight?1320:2.16;
  this.fill.position.set(28,4,19);this.fill.target.position.set(24,1,13);this.fill.color.setHex(0x98b5c4);this.fill.intensity=1.35;
  this.rim.position.set(26.2,4.9,11.7);this.rim.target.position.set(23.4,1.8,14.7);this.rim.color.setHex(0xc5f2ff);this.rim.intensity=2.4;
  // Existing practical slots light only the cast's half of the set. The fixture
  // keeps its warm source, with a restrained cool return from the occupied berth.
  for(let i=0;i<4;i++){const light=this.fixtures[i];light.position.set(i===1?24.5:25.9,i===1?2.8:4.55,i===1?10.5:11.2);light.color.setHex(i===1?0x9fe8ff:0xff9a70);light.intensity=i===0?110:i===1?38:0;light.distance=i===1?5.5:7;}
  this.lamp.setRoom(0);this.lamp.light.intensity=12;
 }
 /** Keep fixed slots visible for shader reuse, with no combat radiance in the title. */
 suppressCombatFeedback(muzzle?:T.PointLight){this.pool.reset();this.blastLife=0;this.blast.intensity=0;if(muzzle)muzzle.intensity=0;}
 /** The Queen's face remains keyed in armored, exposed and defeated states. */
 setBossState(x:number,z:number,vulnerable:boolean,defeated:boolean){
  if(!this.bossArena||this.menuPresentation)return;
  this.coreKey.position.set(x,9,z+7);this.coreKey.target.position.set(x,1.2,z);
  this.coreKey.color.setHex(vulnerable?0xffd9f4:0xffe6c6);this.coreKey.intensity=defeated?480:720;
  this.fill.intensity=defeated?3.5:5.5;this.rim.intensity=.55;
  this.fixtures[0].position.set(x,4.5,z+1.8);this.fixtures[0].color.setHex(vulnerable?0xff83ce:0xc0dcff);this.fixtures[0].distance=14;
 }
 invalidateShadows(){for(const light of [this.directionalKey,this.coreKey]){light.shadow.map?.dispose();light.shadow.map=null;light.shadow.mapPass?.dispose();light.shadow.mapPass=null;light.shadow.needsUpdate=true;}}
 dispose(){if(this.disposed)return;this.disposed=true;this.directionalKey.shadow.dispose();this.coreKey.shadow.dispose();this.pool.dispose();this.lamp.dispose();this.root.removeFromParent();}
 /** Baked cold-emitter vertices below the deck identify the real authored well, never a merged mesh center. */
 private authoredCore(world:T.Group,width:number,height:number):ReactorStaging {
  const bounds=new T.Box3(),point=new T.Vector3();
  world.traverse(object=>{
   if(!(object instanceof T.Mesh)||Array.isArray(object.material)||object.material.name!=='ship-cold-practical')return;
   const vertices=object.geometry.getAttribute('position');if(!vertices)return;
   for(let i=0;i<vertices.count;i++){
    point.fromBufferAttribute(vertices,i);if(point.y>-.75)continue;
    point.applyMatrix4(object.matrixWorld);bounds.expandByPoint(point);
   }
  });
  if(bounds.isEmpty())return{coreX:width/2,coreY:3.2,coreZ:height/2,coreColor:0xffdfad,coreRadius:4.9};
  return{coreX:(bounds.min.x+bounds.max.x)/2,coreY:3.2,coreZ:(bounds.min.z+bounds.max.z)/2,coreColor:0xffdfad,coreRadius:Math.max(bounds.max.x-bounds.min.x,bounds.max.z-bounds.min.z)/2};
 }
 private applyMood(width:number,height:number){
  const mood=this.mood;const reactor=mood.environment==='reactor';this.key.castShadow=this.shadowed;this.directionalKey.visible=!this.usesCoreSpot;this.coreKey.visible=this.usesCoreSpot;this.lamp.setRoom(this.templateArchitecture?0:mood.environment==='cargo'?40:this.manualConsole?36:this.overloadFloor?48:24);this.ambient.color.setHex(mood.ambient.sky);this.ambient.groundColor.setHex(mood.ambient.ground);this.ambient.intensity=mood.ambient.intensity;
  this.lamp.light.intensity=mood.environment==='infested'?8:12;
  for(const [light,data] of [[this.key,mood.key],[this.fill,mood.fill],[this.rim,mood.rim]] as const){light.color.setHex(data.color);light.intensity=data.intensity*(data.irradianceScale??1);light.target.position.set(width/2,0,height/2);light.position.set(width/2+data.offset[0],data.offset[1],height/2+data.offset[2]);}
  if(this.valueProfile){this.ambient.intensity*=this.valueProfile.ambient;this.fill.intensity*=this.valueProfile.ambient;if(this.manualConsole)this.fill.intensity*=.45;}
  if(!reactor){
   const offset=this.composition===roomComposition()?mood.key.offset:this.composition.keyOffset;
   // Limit grazing angles so tall kit pieces cast across a lane
   // without blacking out its entire width.
   const reach=Math.hypot(offset[0],offset[2]);
   const elevation=this.interiorPresentation?Math.max(offset[1],.82*reach):offset[1];
   this.key.position.set(width/2+offset[0],elevation,height/2+offset[2]);
   this.key.intensity*=this.composition.keyGain;
   this.fill.intensity*=this.composition.fillGain;
  }
  if(reactor){
   this.coreKey.angle=this.bossArena?.58:this.manualConsole?Math.PI*.28:Math.PI*.4;this.coreKey.penumbra=.72;const shadowSize=this.shadowQuality==='low'?512:2048;this.coreKey.shadow.radius=this.shadowQuality==='low'?2.5:1.8;this.coreKey.shadow.mapSize.set(shadowSize,shadowSize);
   const core=this.staging;this.coreKey.position.set(core?.coreX??width/2,core?.coreY??3.2,core?.coreZ??height/2);
   this.coreKey.target.position.set(width*.12,0,core?.coreZ??height/2);this.coreKey.intensity=mood.key.intensity*980*this.composition.keyGain;this.coreKey.distance=Math.max(30,Math.hypot(width,height)*1.1);this.fill.intensity*=this.composition.fillGain;
   if(this.manualConsole&&this.staging){this.coreKey.target.position.set(width*.28,0,this.staging.coreZ);}
   if(this.keyPower>0){
    // Restore raking directional shadow relief in story reactor rooms alongside
    // the mounted arena lens so consoles, core housings and actors model cleanly.
    if(!this.usesCoreSpot){
     this.directionalKey.position.set(width/2-12,16,height/2+9);
     this.directionalKey.target.position.set(width/2,0,height/2);
     this.directionalKey.color.setHex(this.manualConsole?0xffdfc2:0xffcaa0);
     this.directionalKey.intensity=this.manualConsole?.64:.72;
    }
   }
   if(this.bossArena){this.coreKey.position.set(width/2,9,height/2+7);this.coreKey.target.position.set(width/2,1.2,height/2);this.coreKey.intensity=720;this.coreKey.color.setHex(0xffe6c6);this.fill.intensity=5.5;this.rim.color.setHex(0x9ecfe6);this.rim.intensity=.65;this.ambient.intensity=.18;}
  }
  this.directionalKey.shadow.intensity=this.interiorPresentation?.88:.72;
  if(this.window){
   // Share the projection's azimuth with the existing architecture shadow.
   const key=this.directionalKey;
   const reach=Math.hypot(key.position.x-width/2,key.position.z-height/2);
   key.position.x=width/2-reach*Math.sin(this.window.angle);
   key.position.z=height/2-reach*Math.cos(this.window.angle);
   key.color.lerp(this.fixtureTint.setHex(this.window.light),.42);
   this.rim.color.setHex(this.window.spill);
  }
  this.rim.intensity*=this.interiorPresentation?3.4:1.75;
  this.rim.position.y=3;
  this.fill.color.setHex(0x74a7ff);
  if(this.mapLight)this.applyMapLight(this.mapLight,width,height);
 }
 private applyMapLight(own:MapLight,width:number,height:number){
  this.ambient.color.setHex(own.ambient.sky);this.ambient.groundColor.setHex(own.ambient.ground);
  // Low has no reflections to lift the shadows.
  this.ambient.intensity=own.ambient.intensity*(this.tier==='low'?2:1);
  for(const [light,data] of [[this.directionalKey,own.key],[this.fill,own.fill],[this.rim,own.rim]] as const){
   light.color.setHex(data.color);light.intensity=data.intensity;
   light.target.position.set(width/2,0,height/2);
   light.position.set(width/2+data.from[0],data.from[1],height/2+data.from[2]);
  }
  this.directionalKey.shadow.intensity=1;
  setMapWashes(own.washes);
 }
}

/** Soft grounding survives the performance tier without another shadow render. */
export class ContactShadows {
 readonly mesh:T.InstancedMesh;
 private dummy=new T.Object3D();private count=0;
 private readonly contactInk=new T.InstancedBufferAttribute(new Float32Array(64),1).setUsage(T.DynamicDrawUsage);
 constructor(){
  const geometry=new T.PlaneGeometry(2,2);geometry.rotateX(-Math.PI/2);
  const material=groundIndicatorMaterial('contact',new T.Color(.12,.15,.15));
  geometry.setAttribute('contactInk',this.contactInk);
  material.vertexShader='attribute float contactInk; varying float ink;\n'+material.vertexShader.replace('indicatorUV=uv;','indicatorUV=uv; ink=contactInk;');
  material.fragmentShader='varying float ink;\n'+material.fragmentShader.replace(')*.4;',')*.22;').replace('  gl_FragColor',`
  if(ink<-.5){
    color=vec3(.19,.46,.65);
    if(ink < -1.5)color=vec3(.66,.33,.05);
    if(ink < -2.5)color=vec3(.31,.54,.10);
    if(ink < -3.5)color=vec3(.32,.14,.66);
    alpha=(ink < -1.5 && ink > -2.5 ? .32 : .19)*(1.-smoothstep(.16,.98,radius));
  }
  if(ink>.5){
    color=vec3(.20,.29,.35);
    alpha=.16*(1.0-smoothstep(.04,.99,radius));
    if(ink>2.5){
      float pixelDistance=abs(radius-.87)/max(length(vec2(dFdx(radius),dFdy(radius))),.0001);
      float warning=(1.0-smoothstep(1.0,2.0,pixelDistance))*.32;
      float total=warning+alpha*(1.0-warning);
      color=mix(color,vec3(.62,.18,.12),warning/max(total,.001));
      alpha=total;
    }
  }
  if(ink>3.5){color=vec3(.012,.009,.015);alpha=.65*(1.-smoothstep(.35,1.,radius));}
  gl_FragColor`);
  this.mesh=new T.InstancedMesh(geometry,material,64);this.mesh.name='actor-contact-shadows';this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);this.mesh.frustumCulled=false;this.mesh.count=0;
 }
 begin(){this.count=0;}
 add(x:number,z:number,radius:number,ink=0,angle=0){
  if(this.count===64)return;
  this.dummy.position.set(x,.025,z);
  this.dummy.rotation.y=-angle;
  this.dummy.scale.set(radius*.98,1,radius*.82);
  this.dummy.updateMatrix();
  this.contactInk.setX(this.count,ink);
  this.mesh.setMatrixAt(this.count++,this.dummy.matrix);
 }
 end(){
  this.mesh.count=this.count;
  uploadPrefix(this.mesh.instanceMatrix,this.count);
  uploadPrefix(this.contactInk,this.count);
 }
 dispose(){this.mesh.dispose();this.mesh.geometry.dispose();(this.mesh.material as T.Material).dispose();this.mesh.removeFromParent();}
}
