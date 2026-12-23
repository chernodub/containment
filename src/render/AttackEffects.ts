import { submitInstances, uploadPrefix } from './InstanceUploads';
import { Cut, grenadeHeight, DISCHARGE, DISCHARGE_FRAGMENT, PRESSURE_FRAGMENT, STREAK_FRAGMENT } from './vfx/Ordnance';
import type { CombatMotion } from './CombatMotion';
import { EliteTelegraphs, ELITE_INK } from './vfx/EliteTelegraphs';
import {Ichor} from './vfx/Ichor';
import {BoonVisuals} from './vfx/BoonVisuals';
import {emitSpecializationMuzzle,isLogisticsOrStationId} from './vfx/logisticsFx';
import {FULL_COMBAT_VIEWPORT,type CombatViewport} from './camera/HudCombatFraming';
import { bindPriorityMask } from './abilities/PriorityMask';
import {BOSS_BODIES} from '../game/enemies/bossDefinitions';
import {meleeStrikeContains} from '../game/enemies/meleeAttacks';
import {ENEMY_ATTACK_SHAPES} from '../game/enemies/attackShapes';
import {airspace,canTraverseExpedition} from '../game/world/expeditionGeometry';
import type {Telegraph} from './vfx/TelegraphBatch';
import type {EnemySnapshot} from '../game/enemies/EnemySystem';
import type {DepthGame} from '../DepthGame';
import * as T from 'three';
import type {WeaponId} from '../game/combat/types';
import type {Bullet,GameEffect} from '../DepthGame';
import {WEAPON_APPEARANCE} from './weapons';
import {EMPTY_LOOK,LOOK_PALETTES,type BuildLook,type LookPalette} from './abilities/BuildLook';
import {FAMILY_IDENTITY} from './ActorIdentity';
import {WallSurfaceProbe} from './wallSurface';
import {GRAPHIC_COMBUSTION_GLSL} from './abilities/GraphicLanguage';
import type {GraphicsOptions} from './graphicsOptions';
import type {GraphicsTier} from './FrameBudget';
import type {DeathCue} from './DeathRagdolls';
const WHITE=new T.Color(0xffffff);
const NATIVE_WARNING_CAPACITY=2+64;
const meleeWarningWeight=(family:string,elite=false)=>family==='crawler'?(elite?.17:.12):family==='stalker'?.56:family==='brute'||family==='carrier'?.48:elite?.34:.24;
export type AttackEffectOptions=Partial<GraphicsOptions>&{reducedMotion?:boolean;tier?:GraphicsTier};
export type AttackFeedback={
 flash?:(event:{position:T.Vector3;color:number;intensity:number;radius:number;duration:number;priority:number})=>void;
 shockwave?:(event:{position:T.Vector3;radius:number;strength:number;duration:number})=>void;
 heat?:(event:{position:T.Vector3;radius:number;strength:number;duration:number})=>void;
 implode?:(event:{position:T.Vector3;radius:number;strength:number;duration:number})=>void;
 bounce?:(event:{position:T.Vector3;radius:number;color:number;strength:number;duration:number})=>void;
};
type Particle={variant?:number;liquid?:boolean;wall?:T.Vector3;growth?:number;aspect?:number;direction?:number;p:T.Vector3;v:T.Vector3;color:T.Color;age:number;life:number;size:number;stretch:number;spin:number;rotation:number;gravity:number;ground:boolean;dim?:number};
type Pulse={p:T.Vector3;color:T.Color;age:number;life:number;radius:number;angle:number;slash:boolean;stable:boolean;arrival?:boolean;leak?:boolean;dim?:number};
/** Ease warning-priority dimming so effects crossing a warning edge, or a warning starting/ending, never blink. */
const easeDim=(current:number|undefined,target:number,dt:number)=>current===undefined?target:Math.abs(target-current)<.005?target:current+(target-current)*Math.min(1,dt*10);
export const EFFECT_LIMITS={glow:360,smoke:80,debris:80,pulses:24,decals:64,beams:320,fire:16} as const;
export const PRIORITY_ACTOR_LIMIT=130;
const vertex=`uniform float style;attribute float effectFrame; varying float vFrame;attribute vec4 effectShape;varying vec4 vShape;attribute float effectAlpha;varying vec2 vUv;varying vec3 vColor;varying float vAlpha;varying vec2 warningWorld;
void main(){vShape=effectShape;
 if(style>1.9&&style<2.1){
  vec3 facet=mat3(instanceMatrix)*normal;
  vShape.x=dot(facet,vec3(-.4,.74,.54))/max(.0001,length(facet));
 }
 vFrame=effectFrame;vUv=uv;vColor=instanceColor;vAlpha=effectAlpha;warningWorld=(modelMatrix*instanceMatrix*vec4(position,1.0)).xz;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.0);}`;
const fragment=`uniform sampler2D map;uniform float inset;uniform float grid;uniform float textured;uniform float flashScale;varying float vFrame;uniform float style;varying vec4 vShape;varying vec2 vUv;varying vec3 vColor;varying float vAlpha;
${GRAPHIC_COMBUSTION_GLSL}
${ELITE_INK}
uniform vec4 warningOrigin[57];uniform vec4 warningSize[57];uniform vec4 warningTime[57];
uniform vec2 warningMarine;uniform int warningCount;uniform int primaryWarning;uniform float warningFillScale;varying vec2 warningWorld;
void main(){vec2 p=vUv*2.0-1.0;float d=length(p);float alpha=vAlpha;vec3 color=vColor;
if(style>6.5){
 if(vFrame<-.5){
  if(d>1.0)discard;
  color=vec3(.008,.012,.007);alpha*=.36*(1.0-smoothstep(.20,1.0,d));
 }else{
  float tailT=clamp((p.x+.95)/1.17,0.0,1.0);
  float ripple=1.0+.06*sin(vShape.x*18.0-p.x*5.0)*(1.0-tailT);
  float tailW=.68*smoothstep(0.0,1.0,tailT)*ripple;
  float dist=p.x>=.22?length(vec2((p.x-.22)/.62,p.y/.68)):(p.x<-.95?2.0:abs(p.y)/max(.02,tailW));
  if(dist>1.0)discard;
  float body=1.0-smoothstep(.68,.92,dist);
  float nucleus=1.0-smoothstep(.08,.58,length(vec2((p.x-.30)/.34,(p.y-.10)/.28)));
  color=mix(vec3(.022,.032,.015),mix(vec3(.24,.38,.09),vec3(.62,.84,.22),(.35+.65*tailT)*body),body);
  float film=smoothstep(.42,.63,dist)*(1.-smoothstep(.65,.79,dist));
  float glint=1.-smoothstep(.045,.17,length(vec2((p.x-.48)*1.5,p.y-.29)));
  color=mix(color,vec3(1.12,1.28,.52),nucleus*.78);
  color+=vec3(.39,.61,.12)*film*max(0.,-p.y)+vec3(.69,.78,.44)*glint;
  alpha*=smoothstep(0.0,.18,tailT)*(1.0-smoothstep(.86,1.0,dist));
 }
}
else if(style>5.5 && vFrame>3.5){
 vec4 elite=eliteInk(p,vFrame,vShape,flashScale);
 color=elite.rgb; alpha=elite.a;
}
else if(style>5.5 && vFrame>2.5){
 // Exposed recovery: four thin corner brackets, so it cannot be mistaken for the elite's full gold ring.
 float ring=1.-smoothstep(.02,.075,abs(d-.76));
 float corners=smoothstep(.62,.8,abs(sin(2.*atan(p.y,p.x))));
 color=vec3(.89,.73,.44);
 alpha*=ring*corners;
}
else if(style>5.5 && vFrame>.5){
 float shaft=(1.-smoothstep(.06,.24,abs(p.y)))*(1.-smoothstep(.65,1.,vUv.x))*smoothstep(0.,.12,vUv.x);
 float organ=1.-smoothstep(.42,.95,length(vec2((vUv.x-.08)*8.,p.y*1.25)));
 color=mix(vec3(.42,.50,.18),vec3(.76,.54,.22),vShape.x);
 alpha*=max(shaft*.26,organ*(.22+.20*vShape.x));
}
else if(style>5.5){
 // Merge the capsule footprints before inking their perimeter. A group
 // shares the longitudinal front of its earliest commitment.
 float fill=0.,core=0.,key=0.,pulseInk=0.,queuedInk=0.,laneBoundary=1e4;
 float leakRim=0.,leakTeeth=0.,leakBase=0.,leakFill=0.;
 for(int i=0;i<57;i++){
  if(i>=warningCount)break;
  vec4 o=warningOrigin[i],sz=warningSize[i],tm=warningTime[i];
  vec2 delta=warningWorld-o.xy;
  vec2 q=vec2(dot(delta,o.zw),dot(delta,vec2(-o.w,o.z)));
  bool lane=sz.w>.5&&sz.w<1.5;
  float radial=length(lane?vec2(q.x-clamp(q.x,0.,sz.y),q.y):q);
  float boundary=radial-sz.x;
  if(boundary>.08)continue;
  if(sz.w>1.5){
   float angle=abs(atan(q.y,q.x))-sz.z;
   boundary=max(boundary,sin(clamp(angle,-1.5708,1.5708))*radial);
  }
  if(boundary>.08)continue;
  if(tm.z<0.){queuedInk=max(queuedInk,.18*(1.-smoothstep(.008,.028,abs(boundary))));continue;}
  if(tm.z>1.5){
   // Acid vents are fixed from the first warning frame. Reuse the live
   // pool's orange teeth and black backing at the exact damage perimeter.
   float depth=-boundary;
   float tooth=abs(fract(atan(q.y,q.x)*2.864789+.5)-.5);
   float teeth=smoothstep(.08,.105,depth)*(1.-smoothstep(.27,.30,depth+tooth*.63));
   float rim=1.-smoothstep(.028,.052,abs(depth));
   leakRim=max(leakRim,rim);
   leakTeeth=max(leakTeeth,teeth);
   leakBase=max(leakBase,1.-smoothstep(.077,.102,abs(depth-.025)));
   leakFill=max(leakFill,smoothstep(0.,.04,depth)*(.075+.095*tm.x)*warningFillScale);
   continue;
  }
  int leader=int(tm.w);
  bool primary=leader==primaryWarning || i==primaryWarning;
  float pulse=primary ? sin(3.14159*clamp(warningTime[max(0,primaryWarning)].y/.2,0.,1.))*flashScale : 0.;
  // Preserve the full extent from the first frame. Only the leading threat gets the hot keyline.
  float urgent=primary?1.-smoothstep(.05,.42,tm.y):0.;
  float advance=lane?smoothstep(0.,max(.08,sz.y+sz.x),q.x):smoothstep(0.,sz.x,radial);
  if(boundary<=0.)fill=max(fill,.042*advance*warningFillScale);

  if(lane){
   laneBoundary=min(laneBoundary,boundary);
   vec4 lead=warningOrigin[leader],extent=warningSize[leader];
   float along=dot(warningWorld-lead.xy,lead.zw);
   float front=mix(0.,extent.y+extent.x,clamp(warningTime[leader].x,.12,1.));
   float edge=abs(along-front);
   float hull=1.-smoothstep(-.015,.035,boundary);
   float stroke=hull*(1.-smoothstep(.014+.005*pulse,.036+.005*pulse,edge));
   core=max(core,stroke*(primary?.51+.24*urgent:.25));
   pulseInk=max(pulseInk,stroke*pulse);
  }else{
   float edge=abs(boundary);
   float limit=1.-smoothstep(.003,.032,boundary);
   key=max(key,(primary?.52:.29)*(1.-smoothstep(.026,.066,abs(boundary))));
   float stroke=limit*(1.-smoothstep(.008+.005*pulse,.028+.006*pulse,edge));
   core=max(core,stroke*(primary?.58+.19*urgent+.08*pulse:.36));
   pulseInk=max(pulseInk,stroke*pulse);
  }
 }
 float hullDistance=abs(laneBoundary);
 float hullInk=.39*(1.-smoothstep(.012,.034,hullDistance));
 key=max(key,.34*(1.-smoothstep(.026,.067,hullDistance)));
 vec3 ember=vec3(.89,.137,.055);
 vec3 primaryEmber=vec3(1.,.32,.08);
 float ink=max(fill,key);
 color=mix(vec3(.012,.008,.009),vec3(.36,.09,.06),fill/max(.001,fill+key));
 color=mix(color,ember,clamp(hullInk*2.2,0.,1.));
 color=mix(color,mix(ember,primaryEmber,clamp(pulseInk+.35,0.,1.)),clamp(core*1.8,0.,1.));
 alpha=max(max(ink,hullInk),core);
 if(queuedInk>alpha){color=vec3(.38,.13,.10);alpha=queuedInk;}
 if(leakFill>alpha){color=vec3(.63,.10,.018);alpha=leakFill;}
 if(leakBase>alpha){color=vec3(.018,.008,.004);alpha=.92*leakBase;}
 float ventInk=max(leakRim,leakTeeth);
 color=mix(color,mix(vec3(1.,.24,.035),vec3(1.,.50,.075),leakTeeth),ventInk);
 alpha=max(alpha,.96*ventInk);

}
else if(style>4.5){
 float grain=fract(sin(dot(floor(p*80.0),vec2(12.9898,78.233)))*43758.5453);
 float edge=1.0-smoothstep(.70+grain*.18,1.0,d);
 if(vFrame<.5){float hole=1.0-smoothstep(.08,.38,d);float rim=(1.0-smoothstep(.34,.53,d))*.28;color=mix(color,vec3(.012,.017,.019),hole);alpha*=max(hole,rim)*edge;}
 else if(vFrame<1.5){alpha*=edge*(.3+grain*.35)*(1.0-smoothstep(.25,.95,d));}
 else if(vFrame<2.5){float pools=sin(p.x*11.0+p.y*4.0)*sin(p.y*13.0-p.x*3.0);alpha*=edge*(.18+smoothstep(-.3,.4,pools)*.5);}
 else if(vFrame<3.5){float crystal=pow(1.0-abs(sin(atan(p.y,p.x)*6.0+d*12.0)),12.0);alpha*=edge*(.08+crystal*.6);}
 else{float drops=sin(p.x*17.0)*sin(p.y*21.0);alpha*=edge*(.18+smoothstep(-.1,.4,drops)*.6);}
}
else if(style<.5 && vFrame<-.5){
${DISCHARGE_FRAGMENT}
}
else if(vFrame<0.0){float drop=length(vec2(p.x/(.76-.18*p.y),p.y));alpha*=1.0-smoothstep(.82,1.0,drop);color*=.72+.28*max(0.0,1.0-drop);color=mix(color,mix(color,vec3(1.0),.35),.35*(1.0-smoothstep(.08,.30,length(p-vec2(-.22,.28)))));}
else if(style<0.5){alpha*=pow(max(0.0,1.0-d),1.8);color*=1.0+2.0*pow(max(0.0,1.0-d),5.0);}
else if(style<1.5){float n=.86+.09*sin(p.x*13.0+p.y*7.0)+.05*sin(p.y*19.0-p.x*4.0);alpha*=(1.0-smoothstep(.15,1.0,d/n))*.48;}
else if(style>2.1&&style<2.4){${STREAK_FRAGMENT}}
else if(style>2.4&&style<2.5){${PRESSURE_FRAGMENT}}
else if(style>1.9&&style<2.1){
 color*=.52+.67*abs(vShape.x);
 color+=vec3(.23,.18,.11)*pow(max(0.,vShape.x),12.);
}
if(textured>.5&&vFrame>=0.0){
 float frame=floor(vFrame);
 vec2 cell=vec2(mod(frame,grid),grid-1.0-floor(frame/grid));
 vec2 uv=clamp(vUv,inset,1.0-inset);
 vec4 tex=texture2D(map,(cell+uv)/grid,.85);
 if(style>2.5){
  float next=min(frame+1.,grid*grid-1.);
  vec2 adjacent=vec2(mod(next,grid),grid-1.-floor(next/grid));
  vec4 other=texture2D(map,(adjacent+uv)/grid,.85);
  float blend=fract(vFrame);
  vec2 weight=vec2((1.-blend)*tex.a,blend*other.a);
  tex.a=weight.x+weight.y;
  tex.rgb=(tex.rgb*weight.x+other.rgb*weight.y)/max(.001,tex.a);
  color=graphicCombustion(tex);
  alpha=vAlpha*graphicCoverage(tex.a)*.93*smoothstep(.0,.12,vUv.y);
 }else{
  color=graphicSmoke(tex,vColor);
  alpha=vAlpha*graphicCoverage(tex.a)*.52;
 }
}
if(style<.5||style>2.5&&style<3.5)alpha*=flashScale;
if(alpha<.003)discard;gl_FragColor=vec4(color,alpha);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
function pool(scene:T.Scene,geometry:T.BufferGeometry,count:number,style:number,additive=false,texture?:T.Texture,grid=1){
 geometry.setAttribute('effectShape',new T.InstancedBufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage));
 geometry.setAttribute('effectFrame',new T.InstancedBufferAttribute(new Float32Array(count),1));
 const alpha=new T.InstancedBufferAttribute(new Float32Array(count),1);alpha.setUsage(T.DynamicDrawUsage);geometry.setAttribute('effectAlpha',alpha);
 const material=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms:{style:{value:style},flashScale:{value:1},map:{value:texture??null},grid:{value:grid},inset:{value:grid===5?.5/256:.5/128},textured:{value:texture?1:0}},transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:geometry instanceof T.PlaneGeometry||geometry instanceof T.RingGeometry,blending:additive?T.AdditiveBlending:T.NormalBlending});
 const mesh=new T.InstancedMesh(geometry,material,count);mesh.count=0;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.setColorAt(0,WHITE);mesh.frustumCulled=false;scene.add(mesh);return mesh;
}
/** Bounded GPU instance pools: no lights or draw call per pellet / particle. */
export class AttackEffects {
 readonly elite=new EliteTelegraphs();
 private nativeCount=0;
 private readonly nativeWarnings=Array.from({length:32},()=>({active:false,brooding:false,secondPod:{shape:'circle',x:0,z:0} as Telegraph,id:0,family:'',melee:false,later:false,striking:false,heavy:false,weight:1,durationMs:1,remainingMs:0,shape:{shape:'line',x:0,z:0,length:-1,width:0,angle:0} as Telegraph}));
 private readonly shooters = new Map<number, {x:number;y:number;z:number;angle:number;progress:number;fade:number}>();
 private readonly activeShooters = new Set<number>();
 private readonly warningFrom={x:0,y:0};private readonly warningTo={x:0,y:0};
 private warningFrustum:T.Frustum|undefined;private readonly warningBounds=new T.Sphere();
 /** Borrow the renderer's settled frustum; warning state and priority stay live. */
 setWarningFrustum(frustum:T.Frustum):void{this.warningFrustum=frustum;}
 private warningVisible(x:number,z:number,radius:number,length=0,angle=0,y=.04):boolean{
  if(!this.warningFrustum)return true;
  const halfLength=length*.5;
  this.warningBounds.center.set(x+Math.cos(angle)*halfLength,y,z+Math.sin(angle)*halfLength);this.warningBounds.radius=halfLength+radius;
  return this.warningFrustum.intersectsSphere(this.warningBounds);
 }
 /** Presentation-only overlap for the suit locator; no attack acceptance uses this. */
 warningNear(x:number,z:number,padding=.8):boolean{
  if(this.elite.near(x,z,padding))return true;
  for(const warning of this.nativeWarnings){
   if(!warning.active)continue;
   if(warning.brooding && Math.hypot(x-warning.secondPod.x,z-warning.secondPod.z)<=(warning.secondPod.radius??0)+padding)return true;
   const w=warning.shape,dx=x-w.x,dz=z-w.z,angle=w.angle??0;
   const reach=Math.max(w.radius??0,w.length??0)+(w.width??0)*.5+padding;
   if(Math.abs(dx)>reach||Math.abs(dz)>reach)continue;
   if(w.shape==='line'||w.shape==='wall'){
    const along=dx*Math.cos(angle)+dz*Math.sin(angle),side=-dx*Math.sin(angle)+dz*Math.cos(angle);
    const outside=Math.max(0,-along,along-(w.length??0)),radius=(w.width??0)*.5+padding;
    if(outside*outside+side*side<=radius*radius)return true;
   }else{
    const radius=(w.radius??0)+padding;
    if(dx*dx+dz*dz>radius*radius)continue;
    if(w.shape!=='cone'||Math.abs(Math.atan2(Math.sin(Math.atan2(dz,dx)-angle),Math.cos(Math.atan2(dz,dx)-angle)))<=(w.arc??Math.PI)*.5+Math.asin(Math.min(1,padding/Math.max(padding,Math.hypot(dx,dz)))))return true;
   }
  }
  for(const pulse of this.pulses)if(pulse.stable&&pulse.age<pulse.life&&Math.hypot(x-pulse.p.x,z-pulse.p.z)<=pulse.radius+padding)return true;
  const boss=this.bossWarning;
  return !!boss&&Math.hypot(x-boss.x,z-boss.z)<=boss.radius+padding;
 }
 private readonly priorityShape={shape:'circle' as const,x:0,z:0,radius:0};
 /** Read-only live hostile warning footprints for friendly-effect priority. No copies or rendering changes. */
 forEachHostilePriority(visit:(shape:Readonly<Telegraph>)=>void):void{this.elite.visit(visit);for(const warning of this.nativeWarnings)if(warning.active&&warning.shape.length!==-1){visit(warning.shape);if(warning.brooding)visit(warning.secondPod);}for(const p of this.pulses){if(!p.stable||p.age>=p.life)continue;const s=this.priorityShape;s.x=p.p.x;s.z=p.p.z;s.radius=p.radius;visit(s);}if(this.bossWarning){const s=this.priorityShape,w=this.bossWarning;s.x=w.x;s.z=w.z;s.radius=w.radius;visit(s);}}
 forEachShooterPriority(visit:(x:number,y:number,z:number,angle:number,id:number)=>void):void {
  for (const [id,cue] of this.shooters) visit(cue.x,cue.y,cue.z,cue.angle,id);
 }
 readonly ichor:Ichor;
 readonly boons:BoonVisuals;
 readonly boonMasksTexture?:T.Texture;
 readonly boonMasksReady:Promise<void>;
 readonly vfxMeshesReady:Promise<void>;
 private readonly boonOrigin=new T.Vector3();
 private fire:Particle[]=[];private fireMesh:T.InstancedMesh;private textures:T.Texture[]=[];
 private glow:Particle[]=[];private smoke:Particle[]=[];private debris:Particle[]=[];private decals:Particle[]=[];private pulses:Pulse[]=[];
 private glowMesh:T.InstancedMesh;private smokeMesh:T.InstancedMesh;private debrisMesh:T.InstancedMesh;private decalMesh:T.InstancedMesh;private pulseMesh:T.InstancedMesh;private slashMesh:T.InstancedMesh;private beamMesh:T.InstancedMesh;
 private readonly emptyPriorityTexture = new T.DataTexture(new Uint8Array(4),1,1,T.RGBAFormat);
 private readonly maskedGround: T.ShaderMaterial[] = [];
 setGroundPriorityTexture(texture: T.Texture | undefined, sample = true): void {
  for (const material of this.maskedGround) {
   material.uniforms.abilityPriorityMap.value = texture ?? this.emptyPriorityTexture;
   material.uniforms.diagnosticPrioritySampling.value = sample;
  }
 }
 showFloorDecals(visible: boolean): void { this.decalMesh.visible = visible; this.ichor.batch.mesh.visible=visible; }
 private hostileMesh:T.InstancedMesh;private hostileWarningMesh:T.InstancedMesh;private bossWarning:{x:number;z:number;radius:number;progress:number}|null=null;
 private readonly priorityViewport=new T.Vector2(1,1);
 private priorityCamera:T.Camera|undefined;private readonly priorityPoint=new T.Vector3();
 private readonly warningMarineShape: {kind: "cone"|"line";range:number;width:number;halfAngle:number}={kind:'cone',range:0,width:0,halfAngle:0};
 private readonly primaryWarning={value:-1};
 private readonly warningOrigins=Array.from({length:57},()=>new T.Vector4());
 private readonly warningSizes=Array.from({length:57},()=>new T.Vector4());
 private readonly warningTimes=Array.from({length:57},()=>new T.Vector4());
 private readonly originBuffer=new Float32Array(this.warningOrigins.length*4);
 private readonly sizeBuffer=new Float32Array(this.warningSizes.length*4);
 private readonly timeBuffer=new Float32Array(this.warningTimes.length*4);
 private lastStrikeOwner=-1;
 private readonly strikeRight=new T.Vector3();
 private readonly strikeAlong=new T.Vector3();
 private readonly strikeNormal=new T.Vector3();
 private readonly strikeBasis=new T.Matrix4();
 private readonly warningOwners=new Int32Array(57);
 private readonly warningFamilies:string[]=Array(57).fill('');
 private readonly warningParents=new Int16Array(57);private readonly warningSoonest=new Int16Array(57);
 private readonly unionCount={value:0};private readonly unionFillScale={value:1};
 private warningMinX=0;private warningMinZ=0;private warningMaxX=0;private warningMaxZ=0;private warningCoverage=0;

 private dummy=new T.Object3D();private forward=new T.Vector3();private previous=new WeakMap<Bullet,T.Vector3>();private trailClock=0;private boonBursts=0;
 private options:AttackEffectOptions={flashIntensity:1,reducedMotion:false,tier:'high',dynamicLights:true,distortion:true};
 private feedback:AttackFeedback={};private particleFree=new Map<Particle[],Particle[]>();private disposed=false;
 private bulletPosition=new T.Vector3();private bulletPrevious=new T.Vector3();private axis=new T.Vector3(0,0,1);private beamColor=new T.Color();
 constructor(scene:T.Scene,loader:T.TextureLoader|undefined=typeof document==='undefined'?undefined:new T.TextureLoader(),private world?:T.Object3D){
  const texture=(name:string,srgb=false)=>{const t=loader?.load(`${import.meta.env.BASE_URL}assets/vfx/${name}.png`)??new T.Texture();t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;this.textures.push(t);return t;};
  this.fireMesh=pool(scene,new T.PlaneGeometry(1,1),EFFECT_LIMITS.fire,3,false,texture('Explosion01',true),5);this.fireMesh.name='explosion-fire';
  this.glowMesh=pool(scene,new T.PlaneGeometry(1,1),EFFECT_LIMITS.glow,0,true);
  this.smokeMesh=pool(scene,new T.PlaneGeometry(1,1),EFFECT_LIMITS.smoke,1,false,texture('WispySmoke02'),8);
  this.debrisMesh=pool(scene,new T.BoxGeometry(1,1,1),EFFECT_LIMITS.debris,2);
  this.decalMesh=pool(scene,new T.PlaneGeometry(1,1),EFFECT_LIMITS.decals,5);this.decalMesh.name='contact-decals';
  this.pulseMesh=pool(scene,new T.RingGeometry(.65,1,72),EFFECT_LIMITS.pulses,2.45,true);this.pulseMesh.renderOrder=20;
  this.slashMesh=pool(scene,new T.RingGeometry(.72,1,16,1,-.65,1.3),EFFECT_LIMITS.pulses,2,true);
  this.beamMesh=pool(scene,new T.PlaneGeometry(1,1),EFFECT_LIMITS.beams,2.2,true);this.beamMesh.name='weapon-tracers';
  // Keep the existing pool order stable for renderer diagnostics.
  scene.remove(this.fireMesh);scene.add(this.fireMesh);
  this.ichor=new Ichor(scene,this.emptyPriorityTexture);
  this.maskedGround.push(this.ichor.batch.mesh.material);
  let resolveMaskReady:(()=>void)|undefined;
  this.boonMasksReady=loader?new Promise<void>(resolve=>{resolveMaskReady=resolve;}):Promise.resolve();
  const boonMasks=loader?.load(
   `${import.meta.env.BASE_URL}assets/vfx/boon-masks.png`,
   tex=>{
    tex.wrapS=tex.wrapT=T.RepeatWrapping;
    tex.minFilter=T.LinearMipmapLinearFilter;
    tex.magFilter=T.LinearFilter;
    tex.generateMipmaps=true;
    tex.colorSpace=T.NoColorSpace;
    tex.needsUpdate=true;
    this.boons?.setMaskTexture(tex);
    resolveMaskReady?.();
   },
   undefined,
   ()=>resolveMaskReady?.(),
  );
  if(boonMasks){
   boonMasks.wrapS=boonMasks.wrapT=T.RepeatWrapping;
   boonMasks.minFilter=T.LinearMipmapLinearFilter;
   boonMasks.magFilter=T.LinearFilter;
   boonMasks.generateMipmaps=true;
   boonMasks.colorSpace=T.NoColorSpace;
   this.textures.push(boonMasks);
   this.boonMasksTexture=boonMasks;
  }
  this.boons=new BoonVisuals(scene,this.emptyPriorityTexture,{
   flash:(x,y,z,color,intensity,radius,duration,priority)=>{
    this.flash(this.boonOrigin.set(x,y,z),color,intensity,radius,duration,priority);
   },
   shockwave:(x,z,radius,strength,duration)=>{
    if(this.options.distortion===false||this.options.reducedMotion)return;
    this.feedback.shockwave?.({position:this.boonOrigin.set(x,.1,z),radius,strength,duration});
   },
   heat:(x,z,radius,strength,duration)=>{
    if(this.options.distortion===false||this.options.reducedMotion)return;
    this.feedback.heat?.({position:this.boonOrigin.set(x,.1,z),radius,strength,duration});
   },
   implode:(x,z,radius,strength,duration)=>{
    if(this.options.distortion===false||this.options.reducedMotion)return;
    this.feedback.implode?.({position:this.boonOrigin.set(x,.1,z),radius,strength,duration});
   },
   bounce:(x,z,radius,color,strength,duration)=>{
    this.feedback.bounce?.({position:this.boonOrigin.set(x,.1,z),radius,color,strength,duration});
   },
  });
  this.maskedGround.push(this.boons.batch.material);
  this.maskedGround.push(this.boons.meshPool.solidMaterial, this.boons.meshPool.shellMaterial);
  this.maskedGround.push(this.boons.celFlipbooks.material, this.boons.celParticles.material, this.boons.celRibbons.material);
  this.vfxMeshesReady=loader?this.boons.prepare():Promise.resolve();
  this.hostileMesh=pool(scene,new T.PlaneGeometry(2,2),320,7);this.hostileMesh.name='hostile-projectiles';this.hostileMesh.renderOrder=40;(this.hostileMesh.material as T.Material).depthTest=false;
  this.hostileWarningMesh=pool(scene,new T.PlaneGeometry(2,2),NATIVE_WARNING_CAPACITY+16,6);this.hostileWarningMesh.name='hostile-warning-union';this.hostileWarningMesh.renderOrder=30;(this.hostileWarningMesh.material as T.Material).depthTest=true;(this.hostileWarningMesh.material as T.Material).forceSinglePass=true;
  Object.assign((this.hostileWarningMesh.material as T.ShaderMaterial).uniforms,{warningMarine:{value:new T.Vector2()},warningOrigin:{value:this.originBuffer},warningSize:{value:this.sizeBuffer},warningTime:{value:this.timeBuffer},warningCount:this.unionCount,primaryWarning:this.primaryWarning,warningFillScale:this.unionFillScale});
  this.emptyPriorityTexture.needsUpdate=true;
  for (const mesh of [this.decalMesh,this.pulseMesh,this.slashMesh,this.beamMesh,this.fireMesh,this.smokeMesh,this.glowMesh]) {
   const material=mesh.material as T.ShaderMaterial;
   bindPriorityMask(material,this.emptyPriorityTexture,mesh===this.glowMesh,mesh===this.glowMesh?.7:1);
   this.maskedGround.push(material);
  }
  for(const [list,limit]of [[this.fire,EFFECT_LIMITS.fire],[this.glow,EFFECT_LIMITS.glow],[this.smoke,EFFECT_LIMITS.smoke],[this.debris,EFFECT_LIMITS.debris],[this.decals,EFFECT_LIMITS.decals]] as const){
   const free:Particle[]=[];for(let i=0;i<limit;i++)free.push({p:new T.Vector3(),v:new T.Vector3(),color:new T.Color(),age:0,life:0,size:0,stretch:1,spin:0,rotation:0,gravity:0,ground:false});this.particleFree.set(list,free);
  }
 }
 /** Additive preferences; safe to change during combat or tier switches. */
 setOptions(options:AttackEffectOptions){
  this.options={...this.options,...options,flashIntensity:T.MathUtils.clamp(options.flashIntensity??this.options.flashIntensity??1,0,1)};
  this.ichor.setOptions(this.options.tier==='low',!!this.options.reducedMotion);
  this.boons.setOptions(this.options.tier==='low',!!this.options.reducedMotion,(this.options.flashIntensity??1)*(this.options.reducedMotion?.55:1));
  for(const mesh of this.meshes())(mesh.material as T.ShaderMaterial).uniforms.flashScale.value=(this.options.flashIntensity??1)*(this.options.reducedMotion?.55:1);
  if(this.options.tier==='low')for(const [list,free]of this.particleFree){const limit=list===this.fire?EFFECT_LIMITS.fire:list===this.glow?EFFECT_LIMITS.glow:list===this.smoke?EFFECT_LIMITS.smoke:list===this.debris?EFFECT_LIMITS.debris:EFFECT_LIMITS.decals;const cap=Math.max(4,Math.floor(limit*.45));while(list.length>cap)free.push(list.pop()!);}
 }
 /** Event-local vectors may be reused; copy the position if a callback retains it. */
 setFeedback(feedback:AttackFeedback){this.feedback=feedback;}
 /** Exercise impact particles and deck marks before play. Keep the sample
  * out of the light and distortion pools and return every particle. */
 prepareContact(deck:DepthGame['geometry'],impacts:readonly GameEffect[]){
  const feedback=this.feedback;
  this.feedback={};
  try{
   this.ichor.setDeck(deck,new T.Frustum());
   for(const hit of impacts)this.event(hit,'none','crawler');
  }finally{
   this.feedback=feedback;
   this.clear();
  }
 }
 /** r39v: the build's weapon look. Presentation only; it never decides a hit. */
 private look:BuildLook=EMPTY_LOOK;private lookBursts=0;private lookTrail=0;
 setBuildLook(look:BuildLook){this.look=look;}
 private readonly lookV=new T.Vector3();
 /** One trail mote per tick, in the trail Division's own style. Bounded per frame. */
 private lookTrailParticle(p:T.Vector3){
  const w=this.look.weapon!,low=this.options.tier==='low';if(this.lookTrail>=(low?2:5))return;this.lookTrail++;
  const pal=LOOK_PALETTES[w.trail],v=this.lookV,calm=this.options.reducedMotion?.4:1,r=()=>Math.random()-.5;
  switch(w.trail){
   case 'cryo':v.set(r()*.5*calm,.12*calm,r()*.5*calm);this.particle(this.glow,EFFECT_LIMITS.glow,p,this.lookTrail%2?pal.core:pal.tracer,.07+Math.random()*.05,.45,v,.5);break;
   case 'pyro':v.set(r()*.6*calm,.7*calm,r()*.6*calm);this.particle(this.glow,EFFECT_LIMITS.glow,p,this.lookTrail%2?pal.spark:pal.tracer,.08,.5,v,-.3);break;
   case 'arc':v.set(r()*7*calm,r()*2,r()*7*calm);this.particle(this.glow,EFFECT_LIMITS.glow,p,this.lookTrail%2?pal.core:pal.tracer,.07,.12,v);break;
   default:v.set(r()*.4,.15,r()*.4);this.particle(this.smoke,EFFECT_LIMITS.smoke,p,0xa8916a,.16,.34,v);
  }
 }
 private lookPalette():LookPalette|null{const w=this.look.weapon;return w?LOOK_PALETTES[w.core]:null;}
 /** Frost burst, ember scatter, arc snap or shock ring where a player round lands. Bounded per frame. */
 private lookImpact(p:T.Vector3,angle:number,heavy:boolean,form:GameEffect['form']){
  const w=this.look.weapon;if(!w||this.lookBursts>=(this.options.tier==='low'?3:8))return;this.lookBursts++;
  const pal=LOOK_PALETTES[w.core],tail=LOOK_PALETTES[w.trail],low=this.options.tier==='low',calm=this.options.reducedMotion?.5:1,n=(low?3:heavy?7:5);
  const back=angle+Math.PI;
  switch(w.core){
   case 'cryo':{
    this.pulse(p,pal.tracer,heavy?.75:.58,.34);
    for(let i=0;i<n;i++){const a=back+(i-(n-1)/2)*.62+(Math.random()-.5)*.2;this.forward.set(Math.cos(a)*2.3*calm,(1.2+i%3*.5)*calm,Math.sin(a)*2.3*calm);this.particle(this.glow,EFFECT_LIMITS.glow,p,i%2?pal.core:pal.tracer,.12,.36+i%3*.04,this.forward,4.5,1.5);}
    break;}
   case 'pyro':{
    this.particle(this.glow,EFFECT_LIMITS.glow,p,pal.core,heavy?.5:.4,.09);
    for(let i=0;i<n;i++){const a=Math.random()*6.28;this.forward.set(Math.cos(a)*1.6*calm,(1.6+Math.random()*1.6)*calm,Math.sin(a)*1.6*calm);this.particle(this.glow,EFFECT_LIMITS.glow,p,i%3?pal.tracer:pal.core,.1,.45+Math.random()*.25,this.forward,2.2);}
    break;}
   case 'arc':{
    const a=back+(Math.random()-.5)*1.6,reach=.5+Math.random()*.35;
    this.boons.spark(p,this.forward.set(p.x+Math.cos(a)*reach,p.y+.05,p.z+Math.sin(a)*reach));
    this.particle(this.glow,EFFECT_LIMITS.glow,p,pal.core,.36,.08);
    break;}
   default:{
    // Gravity's own horizon replaces the flat impact ring over its center.
    if(form!=='Gravity')this.pulse(p,pal.tracer,heavy?1.0:.78,.3);
    for(let i=0;i<(low?2:4);i++){const a=back+(i-1.5)*.7;this.forward.set(Math.cos(a)*3.2*calm,(.8+i%2*.5)*calm,Math.sin(a)*3.2*calm);this.particle(this.glow,EFFECT_LIMITS.glow,p,i%2?pal.core:pal.spark,.14,.22,this.forward,6);}
   }
  }
  // A blended build adds one spark in the trail Division's colour.
  if(w.blended&&!low){this.forward.set(Math.cos(back)*1.5,1.2,Math.sin(back)*1.5);this.particle(this.glow,EFFECT_LIMITS.glow,p,tail.spark,.1,.3,this.forward,3);}
 }
 /** Projectiles retain post-HDR priority; union warnings stay depth-tested
  * beneath the actual actor silhouettes in the world pass. */
 setPriorityScene(scene:T.Object3D){scene.add(this.hostileMesh);}
 /** Actual screen framebuffer pixels, matching gl_FragCoord after HDR/post. */
 setPriorityViewport(width:number,height:number){this.priorityViewport.set(Math.max(1,width),Math.max(1,height));}
 /** Ground warnings remain in the world depth pass: actors occlude their exact silhouettes. */
 beginPriorityActors(camera:T.Camera){this.priorityCamera=camera;}
 /** Retained caller API; no screen-space discs or approximate body cut-outs. */
 addPriorityActor(_x:number,_z:number,_radius:number,_height:number){}
 private queueWarning(x:number,z:number,radius:number,length:number,angle:number,arc:number,kind:number,progress:number,remaining:number,heavy:boolean,marineX:number,marineZ:number,marineRadius:number,family="",outlineOnly=false,owner=-1){
  const i=this.unionCount.value;if(i>=57||radius<=0)return;
  this.warningOwners[i]=owner;
  this.warningFamilies[i]=family;
  this.warningOrigins[i].set(x,z,Math.cos(angle),Math.sin(angle));
  this.warningSizes[i].set(radius,length,arc,kind);this.warningTimes[i].set(progress,Math.max(0,remaining)/1000,outlineOnly?-1:family==="leak"?2:heavy?1:0,0);this.unionCount.value++;
  const shape=this.warningMarineShape;
  shape.kind=kind===1?'line':'cone';shape.range=kind===1?length:radius;shape.width=radius*2;shape.halfAngle=arc;
  const hits=kind===0?Math.hypot(marineX-x,marineZ-z)<=radius+marineRadius:
   meleeStrikeContains(shape,x,z,angle,marineX,marineZ,marineRadius);
  const previous=this.primaryWarning.value;
  if(!outlineOnly&&hits&&(previous<0||remaining/1000<this.warningTimes[previous].y))this.primaryWarning.value=i;
  const reach=radius+.14,endX=x+(kind===1?Math.cos(angle)*length:0),endZ=z+(kind===1?Math.sin(angle)*length:0);
  const minX=Math.min(x,endX)-reach,maxX=Math.max(x,endX)+reach,minZ=Math.min(z,endZ)-reach,maxZ=Math.max(z,endZ)+reach;
  this.warningMinX=Math.min(this.warningMinX,minX);this.warningMaxX=Math.max(this.warningMaxX,maxX);this.warningMinZ=Math.min(this.warningMinZ,minZ);this.warningMaxZ=Math.max(this.warningMaxZ,maxZ);
  // Conservative projected AABB × maximum fill alpha bounds total optical fill
  // coverage to 7% of the viewport. Edges are deliberately outside this budget.
  if(this.priorityCamera){let l=1,r=-1,t=1,b=-1;for(let k=0;k<4;k++){const p=this.priorityPoint.set(k&1?maxX:minX,.04,k&2?maxZ:minZ).project(this.priorityCamera);l=Math.min(l,p.x);r=Math.max(r,p.x);t=Math.min(t,p.y);b=Math.max(b,p.y);}
   const area=Math.max(0,Math.min(1,r)-Math.max(-1,l))*Math.max(0,Math.min(1,b)-Math.max(-1,t))*.25;
   const urgency=1-T.MathUtils.smoothstep(Math.max(0,remaining)/1000,.055,.30);
   this.warningCoverage+=family==="leak"?area*.17:area*T.MathUtils.lerp(.012,heavy?.08:.06,urgency);
  }
 }
 private warningRoot(i:number):number{while(this.warningParents[i]!==i)i=this.warningParents[i];return i;}
 private groupWarnings(){
  const n=this.unionCount.value;
  for(let i=0;i<n;i++){this.warningParents[i]=i;this.warningSoonest[i]=i;}
  for(let i=0;i<n;i++)for(let j=0;j<i;j++){
   if(this.warningTimes[i].z<0||this.warningTimes[j].z<0)continue;
   const a=this.warningOrigins[i],b=this.warningOrigins[j],sa=this.warningSizes[i],sb=this.warningSizes[j];
   const la=sa.w>.5&&sa.w<1.5?sa.y:0,lb=sb.w>.5&&sb.w<1.5?sb.y:0;
   if(!la||!lb||this.warningFamilies[i]!==this.warningFamilies[j]||a.z*b.z+a.w*b.w<.92)continue;
   const ax=a.x+a.z*la,az=a.y+a.w*la,bx=b.x+b.z*lb,bz=b.y+b.w*lb;
   // Conservative footprint AABB components catch crossing lanes whose far
   // endpoints differ. This changes hierarchy only, never a shape's clip.
   if(Math.max(a.x,ax)+sa.x<Math.min(b.x,bx)-sb.x||Math.max(b.x,bx)+sb.x<Math.min(a.x,ax)-sa.x||Math.max(a.y,az)+sa.x<Math.min(b.y,bz)-sb.x||Math.max(b.y,bz)+sb.x<Math.min(a.y,az)-sa.x)continue;
   // Measure the lateral gap over the shared longitudinal interval. The
   // broad-phase AABBs alone overjoin oblique rows across empty floor.
   const dx=b.x-a.x,dz=b.y-a.y;
   const start=dx*a.z+dz*a.w, alignment=b.z*a.z+b.w*a.w;
   const end=start+lb*alignment;
   const from=Math.max(0,start),to=Math.min(la,end),reach=sa.x+sb.x;
   if(from>to+reach)continue;
   const side=dz*a.z-dx*a.w,slope=(b.w*a.z-b.z*a.w)/alignment;
   const sideFrom=side+(T.MathUtils.clamp(from,start,end)-start)*slope;
   const sideTo=side+(T.MathUtils.clamp(to,start,end)-start)*slope;
   if(sideFrom*sideTo>0&&Math.min(Math.abs(sideFrom),Math.abs(sideTo))>reach)continue;
   const ra=this.warningRoot(i),rb=this.warningRoot(j);if(ra===rb)continue;
   this.warningParents[rb]=ra;
   if(this.warningTimes[this.warningSoonest[rb]].y<this.warningTimes[this.warningSoonest[ra]].y)this.warningSoonest[ra]=this.warningSoonest[rb];
  }
  const primary=this.primaryWarning.value;
  if(primary>=0)this.warningSoonest[this.warningRoot(primary)]=primary;
  // Keep the full-precision values for grouping. Pack only the active
  // prefix for the shader instead of flattening all 57 slots per draw.
  for(let i=0;i<n;i++){
   this.warningTimes[i].w=this.warningSoonest[this.warningRoot(i)];
   this.warningOrigins[i].toArray(this.originBuffer,i*4);
   this.warningSizes[i].toArray(this.sizeBuffer,i*4);
   this.warningTimes[i].toArray(this.timeBuffer,i*4);
  }
 }
 /** Synchronize attack presentation to native shape and remaining wind-up; never drives a hit. */
 syncEnemyWarnings(enemies:DepthGame['enemies']['snapshot']['enemies'],geometry:DepthGame['geometry'], game?:DepthGame, firingSocket?:(id:number)=>T.Vector3|undefined):void {
  if (game) for (const enemy of enemies) {
   if (!game.getEscortRetreat(enemy.id)) continue;
   // A retreat can start while the earlier arrival ring is still on deck.
   for (const pulse of this.pulses) {
    if (pulse.arrival && Math.hypot(pulse.p.x - enemy.x / 32, pulse.p.z - enemy.y / 32) <= pulse.radius)
     pulse.age = pulse.life;
   }
  }
  this.activeShooters.clear();
  const relayVolley=game?.relayVolley;
  for (const enemy of enemies) {
   if (enemy.type !== 'spitter' || enemy.pod || enemy.health <= 0 || enemy.pendingAttack !== 'spit' || enemy.windupMs <= 0 || game?.getEscortRetreat(enemy.id)) continue;
   const angle = Math.atan2(enemy.lockY-enemy.y,enemy.lockX-enemy.x);
   const distance = enemy.radius / 32 * .55;
   const cue = this.shooters.get(enemy.id) ?? {x:0,y:0,z:0,angle:0,progress:0,fade:-1};
   const socket=firingSocket?.(enemy.id);
   cue.x=socket?.x??enemy.x/32+Math.cos(angle)*distance;
   cue.z=socket?.z??enemy.y/32+Math.sin(angle)*distance;
   cue.y=socket?socket.y+.06:.99;
   cue.angle=angle;
   cue.progress=1-Math.min(1,enemy.windupMs/650);
   cue.fade=-1;
   this.activeShooters.add(enemy.id);
   this.shooters.set(enemy.id,cue);
  }
  for (const [id, cue] of this.shooters) if (cue.fade < 0 && !this.activeShooters.has(id)) this.shooters.delete(id);
  for(const warning of this.nativeWarnings){
   if(!warning.active)continue;
   if(game?.getEscortRetreat(warning.id)){warning.active=false;continue;}
   let enemy:typeof enemies[number]|undefined;
   for(const candidate of enemies)if(candidate.id===warning.id){enemy=candidate;break;}
   warning.family=enemy?.type??'';
   warning.heavy=!!enemy&&(enemy.type==='brute'||!!enemy.champion);
   if(warning.melee){
    if(!enemy||enemy.health<=0||(enemy.meleePhase!=='windup'&&enemy.meleePhase!=='strike')){warning.active=false;continue;}
    const w=warning.shape,m=enemy.meleeShape;w.shape=m.kind==='line'?'line':'cone';w.x=enemy.meleeOriginX/32;w.z=enemy.meleeOriginY/32;w.angle=enemy.meleeAngle;w.radius=m.range/32;w.length=m.range/32;w.width=m.width/32;w.arc=m.halfAngle*2;warning.later=enemy.meleePhase==='strike'||(enemy.meleeOrder??1)>1;warning.striking=enemy.meleePhase==='strike';w.progress=warning.striking?1:enemy.meleeProgress;warning.remainingMs=enemy.meleeRemainingMs;warning.weight=meleeWarningWeight(enemy.type,enemy.elite);continue;
   }
   warning.brooding=false;
   if(enemy?.champion==='matron' && enemy.health>0 && enemy.broodRemainingMs){
    const remaining=enemy.broodRemainingMs/1000;
    const distance=(BOSS_BODIES.matron.hatchRingMin+BOSS_BODIES.matron.hatchRingMax)/64;
    const dx=Math.cos(enemy.id*2.399)*distance,dz=Math.sin(enemy.id*2.399)*distance;
    const shape=warning.shape;
    shape.shape='circle';shape.length=0;shape.x=enemy.x/32+dx;shape.z=enemy.y/32+dz;
    shape.radius=.42+.68*remaining;shape.progress=1-remaining;
    Object.assign(warning.secondPod,shape,{x:enemy.x/32-dx,z:enemy.y/32-dz});
    warning.remainingMs=enemy.broodRemainingMs;warning.brooding=true;
    continue;
   }
   if(enemy?.pod && enemy.health>0 && enemy.podRemainingMs){
    const shape=warning.shape;
    shape.shape='circle';shape.length=0;shape.x=enemy.x/32;shape.z=enemy.y/32;
    shape.radius=enemy.radius/32;shape.width=enemy.radius*2/32;
    warning.remainingMs=enemy.podRemainingMs;shape.progress=1-enemy.podRemainingMs/warning.durationMs;
    continue;
   }
   if(!enemy||enemy.health<=0||enemy.windupMs<=0||!enemy.pendingAttack){warning.active=false;continue;}
   const shape=warning.shape,charge=enemy.pendingAttack==='charge';
   const angle=charge?Math.atan2(enemy.lockY,enemy.lockX):Math.atan2(enemy.lockY-enemy.y,enemy.lockX-enemy.x);
   const radius=charge?enemy.radius:enemy.pod?enemy.radius:(enemy.broodRemainingMs??0)>0?BOSS_BODIES.matron.hatchRingMax:ENEMY_ATTACK_SHAPES.spitterProjectileRadius;
   if(!charge&&enemy.id!==relayVolley){shape.shape='circle';shape.x=enemy.lockX/32;shape.z=enemy.lockY/32;shape.radius=radius/32;shape.width=radius*2/32;shape.length=0;shape.angle=angle;warning.remainingMs=enemy.windupMs;shape.progress=1-enemy.windupMs/warning.durationMs;continue;}
   shape.shape='line';
   if(shape.length!<0||Math.hypot(shape.x-enemy.x/32,shape.z-enemy.y/32)>.03){
    const maximum=charge?(enemy.chargeWarningLength??ENEMY_ATTACK_SHAPES.chargeSpeed*ENEMY_ATTACK_SHAPES.chargeDurationMs/1000):ENEMY_ATTACK_SHAPES.spitterProjectileSpeed*ENEMY_ATTACK_SHAPES.spitterProjectileLife;
    const lane=charge?geometry:airspace(geometry);
    this.warningFrom.x=enemy.x;this.warningFrom.y=enemy.y;
    let legal=0,blocked=maximum;
    for(let distance=16;distance<=maximum+16;distance+=16){const probe=Math.min(distance,maximum);this.warningTo.x=enemy.x+Math.cos(angle)*probe;this.warningTo.y=enemy.y+Math.sin(angle)*probe;if(!canTraverseExpedition(lane,this.warningFrom,this.warningTo,radius)){blocked=probe;break;}legal=probe;if(probe===maximum)break;}
    if(legal<maximum)for(let step=0;step<6;step++){const probe=(legal+blocked)/2;this.warningTo.x=enemy.x+Math.cos(angle)*probe;this.warningTo.y=enemy.y+Math.sin(angle)*probe;if(canTraverseExpedition(lane,this.warningFrom,this.warningTo,radius))legal=probe;else blocked=probe;}
    shape.length=legal/32;
   }
   shape.x=enemy.x/32;shape.z=enemy.y/32;shape.angle=angle;shape.width=radius*2/32;
   warning.remainingMs=enemy.windupMs;shape.progress=1-enemy.windupMs/warning.durationMs;
  }
 }

 /** Snapshot coordinates in world units; one reserved prewarmed warning slot. */
 setBossWarning(x:number,z:number,radius:number,progress:number,visible=true){
  if(!visible){this.bossWarning=null;return;}
  const w=this.bossWarning??(this.bossWarning={x:0,z:0,radius:0,progress:0});w.x=x;w.z=z;w.radius=radius;w.progress=T.MathUtils.clamp(progress,0,1);
 }
 private flash(position:T.Vector3,color:number,intensity:number,radius:number,duration:number,priority:number){
  if(this.options.dynamicLights===false||!(this.options.flashIntensity??1))return;
  this.feedback.flash?.({position,color,intensity:intensity*(this.options.flashIntensity??1)*(this.options.reducedMotion?.5:1),radius,duration,priority});
 }
 /** Room loads replace the rendered geometry group. Never retain its disposed predecessor. */
 private wallProbe=new WallSurfaceProbe();
 private readonly wallQueue:(()=>void)[]=[];
 /** The prepared room owns its wall grid for the full session. */
 setWorld(world:T.Object3D,probe:WallSurfaceProbe){this.wallQueue.length=0;this.world=world;this.wallProbe=probe;}
 private particle(list:Particle[],limit:number,p:T.Vector3,color:number,size:number,life:number,v?:T.Vector3,gravity=0,stretch=1,rotation?:number){
  const cap=this.options.tier==='low'?Math.max(4,Math.floor(limit*.45)):limit;
  const item=list.length>=cap?list.shift()!:this.particleFree.get(list)!.pop()!;
  item.p.copy(p);if(v)item.v.copy(v);else item.v.set(0,0,0);item.color.setHex(color);item.age=0;item.life=life;item.size=size;item.stretch=stretch;
  item.spin=list===this.decals||list===this.fire?0:(Math.random()-.5)*(list===this.smoke?.9:12)*(this.options.reducedMotion?.2:1);item.rotation=rotation??Math.random()*6.28;item.gravity=gravity;item.ground=list===this.decals;
  item.liquid=false;item.wall=undefined;item.growth=undefined;item.aspect=undefined;item.direction=undefined;item.variant=list===this.decals?1:undefined;item.dim=undefined;list.push(item);return item;
 }
 private pulse(p:T.Vector3,color:number,radius:number,life:number,angle=0,slash=false,stable=false,arrival=false,leak=false){
  if(this.pulses.length>=EFFECT_LIMITS.pulses){
   const friendly=this.pulses.findIndex(item=>!item.stable);
   if(friendly>=0)this.pulses.splice(friendly,1);
   else if(stable){
    const expendable=this.pulses.findIndex(item=>!item.leak);
    if(expendable<0)return;
    this.pulses.splice(expendable,1);
   }else return;
  }
  this.pulses.push({p:p.clone(),color:new T.Color(color),radius,life,age:0,angle,slash,stable,arrival,leak});
 }
 shot(p:T.Vector3,angle:number,id:WeaponId,form?:GameEffect['form'],spec?:GameEffect['spec'],heatFraction?:number){
  if(this.disposed)return;
  if(form)this.boons.evolution.muzzle(p.x,p.y,p.z,angle,form);
  if(spec){
   emitSpecializationMuzzle(this.boons.batch,this.boons.meshPool,p.x,p.y,p.z,angle,spec,heatFraction??0,this.options.tier==='low',!!this.options.reducedMotion,{
    flash:(x,y,z,color,intensity,radius,duration,priority)=>this.flash(this.lookV.set(x,y,z),color,intensity*.28,radius,duration,priority),
    shock:(x,z,radius,strength,duration,heat=false)=>{if(!this.warningNear(x,z,radius)&&this.options.distortion!==false&&!this.options.reducedMotion){const v=this.lookV.set(x,.1,z);if(heat)this.feedback.heat?.({position:v,radius,strength,duration});else this.feedback.shockwave?.({position:v,radius,strength,duration});}},
   });
  }
  const cfg=WEAPON_APPEARANCE[id],look=this.look.weapon,pal=this.lookPalette(),hue=pal?pal.tracer:cfg.color,forward=new T.Vector3(Math.cos(angle),0,Math.sin(angle)),right=new T.Vector3(-forward.z,0,forward.x);
  const profile=DISCHARGE[id],calm=this.options.reducedMotion;
  const length=profile.length*(calm?.72:1);
  // A single socket-bound jet survives the first displayed frame even on a slow GPU.
  const jet=this.particle(this.glow,EFFECT_LIMITS.glow,p,hue,length,profile.life);
  jet.p.addScaledVector(forward,length*.44);
  jet.direction=angle;jet.aspect=profile.breadth;jet.spin=0;
  jet.variant=id==='plasma'?Cut.Coil:Cut.Jet;
  const flare=this.particle(this.glow,EFFECT_LIMITS.glow,p,hue,length*.86,profile.life*1.25);
  flare.p.addScaledVector(forward,.11);flare.spin=0;
  if(id==='shotgun'||id==='rocket'){
   for(const side of [-1,1]){
    const tongue=this.particle(this.glow,EFFECT_LIMITS.glow,p,hue,length*.66,profile.life*.85);
    tongue.p.addScaledVector(forward,.24).addScaledVector(right,side*.098);
    tongue.variant=Cut.Jet;tongue.direction=angle+side*.37;tongue.aspect=.35;tongue.spin=0;
   }
  }
  for(let i=0;i<(id==='shotgun'?5:id==='rocket'?4:2);i++){
   const v=forward.clone().multiplyScalar(2+Math.random()*5).addScaledVector(right,(Math.random()-.5)*2);v.y=Math.random()*1.4;
   this.particle(this.glow,EFFECT_LIMITS.glow,p,cfg.color,.05,.09+Math.random()*.08,v,2);
  }
  if(id==='plasma'){
   // Cool gas leaves the receiver instead of another bright airborne ring.
   for(const side of [-1,1]){
    const vent=p.clone().addScaledVector(forward,-.38).addScaledVector(right,side*.09);
    this.particle(this.smoke,EFFECT_LIMITS.smoke,vent,0x65b3bd,.13,.22,right.clone().multiplyScalar(side*.4).add(new T.Vector3(0,.15,0)));
   }
  }
  else{
   const exhaust=id==='rocket'?p.clone().addScaledVector(forward,-.9):p;
   this.particle(this.smoke,EFFECT_LIMITS.smoke,exhaust,0x82938d,id==='rocket'?.32:.21,id==='rocket'?.30:.22,forward.clone().multiplyScalar(id==='rocket'?-.8:.3).add(new T.Vector3(0,.3,0)));
   if(id!=='rocket'){
    const casing=p.clone().addScaledVector(forward,-.65).addScaledVector(right,.09);
    const v=right.multiplyScalar(id==='rifle'?2.5:id==='shotgun'?2.35:1.6+Math.random()).addScaledVector(forward,-.42);v.y=id==='shotgun'?1.85:1.7;
    this.particle(this.debris,EFFECT_LIMITS.debris,casing,id==='shotgun'?0xd59952:0xe9b450,id==='shotgun'?.065:id==='rifle'?.061:.038,id==='rifle'?.58:id==='shotgun'?1.8:2.8,v,9.8,id==='rifle'?1.95:2.5);
   }
  }
  if(look&&pal){
   // r39v: the Division's own muzzle signature on top of the weapon's flash.
   const low=this.options.tier==='low',calm=this.options.reducedMotion?.5:1;
   switch(look.core){
    case 'cryo':for(let i=0;i<(low?2:4);i++){const v=forward.clone().multiplyScalar(.9+Math.random()*1.2).addScaledVector(right,(Math.random()-.5)*1.6);v.y=.5+Math.random()*.7;this.particle(this.glow,EFFECT_LIMITS.glow,p,i%2?pal.core:pal.tracer,.1,.38,v.multiplyScalar(calm),3.2);}break;
    case 'pyro':for(let i=0;i<(low?2:4);i++){const v=forward.clone().multiplyScalar(1.4+Math.random()*2).addScaledVector(right,(Math.random()-.5)*1.4);v.y=.9+Math.random()*1.1;this.particle(this.glow,EFFECT_LIMITS.glow,p,i%2?pal.core:pal.tracer,.09,.45+Math.random()*.15,v.multiplyScalar(calm),2.4);}break;
    case 'arc':this.boons.spark(p,this.lookV.copy(p).addScaledVector(forward,.55+Math.random()*.2).addScaledVector(right,(Math.random()-.5)*.35));break;
    default:if(form!=='Gravity')this.pulse(p,pal.tracer,id==='shotgun'||id==='rocket'?.9:.66,.24,angle);
   }
  }
 }
 private hitSliver(p:T.Vector3,angle:number,tint:number,length:number,width:number,speed:number,life:number){
  const v=this.forward.set(Math.cos(angle),0,Math.sin(angle));
  const chip=this.particle(this.glow,EFFECT_LIMITS.glow,p,tint,length,life,v,0,1,0);
  chip.p.addScaledVector(v,length*.36);
  chip.v.multiplyScalar(this.options.reducedMotion?0:speed);
  chip.direction=angle;chip.aspect=width/length;chip.variant=Cut.Splinter;chip.spin=0;
 }
 private weaponContact(e:GameEffect,p:T.Vector3,angle:number,family?:string){
  const low=this.options.tier==='low',calm=this.options.reducedMotion;
  const plate=e.contact==='armor',bolt=e.weapon==='plasma';
  const big=e.plateBroken||(e.lethal&&e.weapon!=='rifle')||e.precision||e.pierced==='carry'||(e.pellets??0)>=3;
  const size=e.plateBroken?1.48:big?1.26:e.pierced==='plasma'?.76:e.weapon==='rifle'?.72:1;
  const tint=e.plateBroken?0xb7faff:plate?0x77c9ff:bolt?0x62eeff:e.lethal?0xffbe54:0xff974d;
  const back=angle+Math.PI;
  const look=!plate&&this.lookPalette();
  if(look)this.lookImpact(p,angle,!!big,e.form);
  if(e.spec&&e.spec!=='fast-fuse'){
   this.boons.recordSpecBurst(e.spec,p.x,p.y,p.z,angle,0,false,e.heatFraction??0.75);
  }
  if(e.exposedHit)this.pulse(p,0xffd28a,.29,1);
  this.flash(p,tint,big?7:4,big?3:2.4,.14,1);
  this.particle(this.glow,EFFECT_LIMITS.glow,p,tint,.64*size,e.plateBroken?.16:.105);
  const contact=this.particle(this.glow,EFFECT_LIMITS.glow,p,tint,(plate?.97:.66)*size,e.plateBroken?.16:.092);
  contact.variant=Cut.Glint;contact.direction=angle+(plate?.67:.19);contact.spin=0;
  // A line into the contact and diverging fragments back toward the shooter.
  // Only a second confirmed impact gets the paired, longer trail.
  if(e.pierced){
   for(const side of [-1,1])this.hitSliver(p,back+side*.085,0x93f6ff,1.36,.097,.45,.155);
  }else this.hitSliver(p,back,look?look.tracer:tint,.89*size,.11,.2,.095);
  const count=low||calm?2:big?6:4;
  for(let i=0;i<count;i++){
   const sign=i%2===0?1:-1,band=i>>1;
   const a=back+sign*((plate?1.23:.58)+band*(plate?-.36:.48)+.18*Math.random());
   const length=(.48+Math.random()*.23)*size*(1-band*.19);
   this.hitSliver(p,a,i%3?tint:0xfff9e3,length,e.plateBroken?.15:plate?.085:.115,
    2.4+Math.random()*1.8,(e.plateBroken?.21:.14)+band*.036);
  }
  if(plate){
   // A plate break throws solid fragments across the shot instead of ichor.
   if(e.plateBroken)for(let i=0;i<(low?2:4);i++){
    const a=back+(i%2?1:-1)*(.68+i*.22),speed=calm?.45:3.6+i*.52;
    this.forward.set(Math.cos(a)*speed,calm?.4:1.6+i*.5,Math.sin(a)*speed);
    this.particle(this.debris,EFFECT_LIMITS.debris,p,i%2?0xa9d9ef:0x877469,i===0?.34:.145,.88+i*.09,this.forward,9.8,1.55);
   }
   return;
  }
  if(!family)return;
  // A single round leaves a compact exit spray. A finishing shot strips
  // larger chips from the shell and throws longer streaks downrange.
  const round=e.weapon==='rocket'?1.28:e.weapon==='shotgun'?.72+.095*Math.min(6,e.pellets??1):
   e.weapon==='rifle'?.65:e.weapon==='plasma'?.92:.8;
  const scale=Math.min(1.5,round+(e.lethal?.33:e.precision||e.exposedHit?.17:0));
  this.spray(p,angle,scale);
 }
 private spray(p:T.Vector3,angle:number,scale:number,rebound=false){
  const calm=this.options.reducedMotion,low=this.options.tier==='low';
  const power=scale*(calm?.52:1);
  const chips=scale>=1?(low?3:6):(low?1:2);
  for(let i=0;i<chips;i++){
   const a=angle+(i%2?-1:1)*(.46+i*.29);
   const v=this.forward.set(Math.cos(a)*4,1.8+i*.49,Math.sin(a)*4).multiplyScalar(power);
   this.particle(this.debris,EFFECT_LIMITS.debris,p,i%2?0x512639:0xe1b787,.105*scale,.72+i*.06,v,15,2.45);
  }
  this.ichor.spray(p,angle,scale,rebound);
 }
 event(e:GameEffect,deathCue:DeathCue='none',targetFamily?:string,frozenBody?:T.Vector3,
  actor?:{root:T.Object3D;height:number},lift=0){
  if(this.disposed)return;
  if((e.type==='enemy-warning'||e.type==='enemy-attack')&&e.elitePower&&e.elitePower!=='charge'){
   if(e.elitePower==='link'&&e.elitePhase==='break')this.elite.snap(e);
   return;
  }
  if(e.elementalImpact){
   this.boons.event(e);
   if(e.elementalImpact.burstOwner)return;
   const kind=e.elementalImpact.element;
   this.flash(this.boonOrigin.set(e.x/32,.85,e.y/32),kind==='ice'?0x58caff:kind==='fire'?0xff821b:0x9173ff,3.8,4,.17,3);
   return;
  }
  if(e.type==='card-paid'||e.type==='protocol-trigger'){this.boons.event(e);return;}
  if(e.type==='boon'&&!e.planReaction){
   if(!this.boons.event(e))return;
   // Ordnance singularity / breach dome & Logistics/Station VFX own their full visual language — skip generic fiery smoke/flash lobes.
   if(e.meta?.id==='implosion-grenade'||e.meta?.id==='demolition-protocol'||isLogisticsOrStationId(e.meta?.id))return;
   const kind=e.boon,blast=kind==='blast'||kind==='overload'&&e.radius!==undefined;
   const fiery=kind==='combustion'&&e.radius!==undefined,cold=kind==='shatter',heavy=blast||fiery||cold;
   if(!heavy&&kind!=='arc'&&kind!=='burn'&&kind!=='frost'&&kind!=='poison')return;
   // Limit costly secondary feedback independently from the confirmed paths.
   if(this.boonBursts++>=(this.options.tier==='low'?3:7))return;
   const p=this.boonOrigin.set(e.x/32,heavy?.47:.79,e.y/32);
   const r=(e.radius??54)/32;
   const tint=cold||kind==='frost'?0x71dfff:kind==='arc'?0xb69aff:kind==='poison'?0x87e592:0xffb450;
   this.flash(p,tint,heavy?4:1.55,heavy?Math.min(7,r*2):2.6,heavy?.22:.12,heavy?3:2);
   if((blast||fiery)&&!this.warningNear(p.x,p.z,r)&&this.options.distortion!==false&&!this.options.reducedMotion){
    this.feedback.shockwave?.({position:p,radius:r,strength:.38*(this.options.flashIntensity??1),duration:.31});
   }
   if(fiery||cold){
    // Pyro combustion & Cryo shatter now own full 3D volumetric VFX (no legacy giant flat 2D fire billboards or muddy smoke puddles).
    return;
   }
   if(heavy||kind==='poison'){
    const n=this.options.tier==='low'?2:kind==='poison'?7:4;
    for(let i=0;i<n;i++){
     const a=i*2.4,s=r*(.51+i*.056);
     this.particle(this.smoke,EFFECT_LIMITS.smoke,p,kind==='poison'?0x72a156:0x736457,
      Math.min(1.35,r*.45),.66,this.forward.set(Math.cos(a)*s,.42,Math.sin(a)*s));
    }
   }
   return;
  }
  const p=new T.Vector3(e.x/32,(e.type==='explosion'||e.radius!==undefined)? .10:.8,e.y/32);
  if(e.bodyImpact){
   p.y=T.MathUtils.clamp((actor?.height??1)*.62,.35,1.35);
   this.spray(p,e.angle??0,.92);
   return;
  }
  if(e.planReaction){
   const start=new T.Vector3(e.x/32,.55,e.y/32);
   const end=new T.Vector3((e.targetX??e.x)/32,.55,(e.targetY??e.y)/32);
   for(let i=0;i<=7;i++){
    const point=start.clone().lerp(end,i/7);
    this.particle(this.glow,EFFECT_LIMITS.glow,point,0x8df9db,.13,.28+i*.035);
   }
   return;
  }
  if(e.selfBlast&&e.sourceX!==undefined&&e.sourceY!==undefined){
   const out=new T.Vector3(e.x-e.sourceX,0,e.y-e.sourceY);
   if(out.lengthSq()<.001)out.set(1,0,0);
   out.normalize();
   const from=new T.Vector3(e.x/32,.06,e.y/32);
   const length=(e.selfBlast.radius-e.selfBlast.distance+12)/32;
   for(let i=1;i<=5;i++)this.pulse(from.clone().addScaledVector(out,length*i/5),0xffbd68,i===5?.34:.09,1);
  }

  if(e.type==='recovery-stagger'){this.pulse(p,0xffd28a,.38,1.35);return;}
  if(e.type==='wall-slam'&&e.wall){p.y=.8;if(e.meta?.id==='breacher')this.boons.event({type:'boon',boon:'impact',x:e.x,y:e.y,angle:Math.atan2(e.wall.y,e.wall.x),meta:e.meta});this.wallQueue.push(()=>this.wallSlam(e,p));return;}
  if(e.type==='corpse'){this.death(e,p,deathCue,frozenBody);return;}
  const angle=e.angle??0,forward=new T.Vector3(Math.cos(angle),0,Math.sin(angle));
  if(e.contact){
   const blocked=e.contact!=='damage',heavy=e.weapon==='shotgun'||e.weapon==='rocket'||!!e.lethal;
   if(e.weapon&&e.damage&&e.damage>0){
    // Entry is on the swept collision envelope. Seat the burst just inside
    // the visible near flank, at this rig's height, even on a lethal receipt.
    if(actor){
     const inset=e.contact==='armor'?.42:.69;
     p.x+=(actor.root.position.x-p.x)*inset;
     p.z+=(actor.root.position.z-p.z)*inset;
     p.y=lift+T.MathUtils.clamp(actor.height*.56,.22,1.45);
    }
    this.weaponContact(e,p,angle,targetFamily);
    return;
   }
   const color=blocked?0x90baca:0xffe6b7;
   this.flash(p,color,heavy?1.1:.65,heavy?2.1:1.7,.07,1);
   // A compact point spark and three short backward splinters locate the
   // accepted impact; the separate liquid follows the shot through the body.
   this.particle(this.glow,EFFECT_LIMITS.glow,p,color,blocked?.16:heavy?.30:.22,.065);
   for(let i=0;i<3;i++){
    const a=angle+Math.PI+(i-1)*.8;
    this.forward.set(Math.cos(a)*2,.5+i*.3,Math.sin(a)*2);
    this.particle(this.glow,EFFECT_LIMITS.glow,p,color,.045,.12+i*.025,this.forward,4);
   }
   const ichor=targetFamily?FAMILY_IDENTITY[targetFamily as keyof typeof FAMILY_IDENTITY]:undefined;
   if(!blocked&&ichor!==undefined){
    const reduced=this.options.reducedMotion?.4:1,rifle=e.weapon==='rifle',count=rifle?2:heavy?5:3;
    for(let i=0;i<count;i++){
     const a=angle+(i-(count-1)*.5)*.30,speed=(rifle?3.3+i*.7:heavy?2.5:1.4)*reduced;
     this.forward.set(Math.cos(a)*speed,(.55+(i%2)*.35)*reduced,Math.sin(a)*speed);
     this.particle(this.smoke,EFFECT_LIMITS.smoke,p,ichor,rifle?.09:heavy?.075:.06,rifle?.14:.20+i*.025,this.forward,6,1.8);
     const drop=this.smoke[this.smoke.length-1];drop.liquid=true;drop.spin=0;if(rifle)drop.aspect=3.5;
    }
   }
   return;
  }
  // Successful bullet damage also uses "acid"; only untargeted hazards spray liquid.
  if(e.type==='acid'&&e.targetId===undefined){this.acidSplash(e,p);return;}
  if(e.type==='enemy-warning'){
   if(e.id!==undefined&&e.family){
    let warning=this.nativeWarnings.find(w=>w.active&&w.id===e.id);
    warning??=this.nativeWarnings.find(w=>!w.active);
    if(warning){warning.brooding=false;warning.striking=false;warning.active=true;warning.id=e.id;warning.melee=!!e.meleeShape;warning.weight=e.meleeShape?meleeWarningWeight(e.family??'crawler',e.elite):e.dangerWeight==='low'?.27:1;warning.durationMs=e.durationMs??650;warning.remainingMs=warning.durationMs;warning.shape.length=-1;}
    return;
   }
   p.y=.035;const life=(e.durationMs??650)/1000;
   // A warning always shows its complete hit radius, never an expanding approximation.
   this.pulse(p,0xb84a32,(e.radius??38)/32,life,0,false,true,!e.leak,e.leak);
   if(e.targetX!==undefined&&e.targetY!==undefined){const target=new T.Vector3(e.targetX/32,.04,e.targetY/32);this.pulse(target,0xb84a32,.8,life,0,false,true);const direction=target.clone().sub(p);for(let i=0;i<12;i++)this.particle(this.glow,EFFECT_LIMITS.glow,p.clone().addScaledVector(direction,i/12),0xb84a32,.045,life);}
   return;
  }
  if(e.type==='enemy-attack'){
   const shooter=e.id===undefined?undefined:this.shooters.get(e.id);
   if(shooter && e.family==='spitter' && !e.meleeShape){shooter.fade=.15;shooter.progress=1;}
   for(const warning of this.nativeWarnings)if(warning.active&&warning.id===e.id&&!warning.melee)warning.active=false;
   // Native melee impact flashes the exact retained footprint, not a generic slash.
   if(e.meleeShape)return;
   if(e.id===-1)return;
   if(e.family==='spitter'){
    p.y=.8;for(let i=0;i<7;i++)this.particle(this.glow,EFFECT_LIMITS.glow,p,0x9bd25e,.1,.3,forward.clone().multiplyScalar(1+Math.random()*2).add(new T.Vector3(0,Math.random(),0)),2);
   }else{p.y=.38;this.pulse(p,0xc8c6a3,1.1,.16,angle,true);}return;
  }
  if(e.type==='pickup'){
   const xp=e.shardXp!==undefined,color=xp?0x46fff2:0x9fffd0;
   const size=xp?.46+Math.min(.26,Math.log2(1+e.shardXp!)*.055):.75;
   const gleam=this.particle(this.glow,EFFECT_LIMITS.glow,p,color,size,.29);
   gleam.rotation=gleam.spin=0;gleam.variant=xp?Cut.Catch:Cut.Glint;
   if(!this.options.reducedMotion){
    gleam.v.y=1.3;
    this.particle(this.glow,EFFECT_LIMITS.glow,p,color,size*1.35,.2);
   }
   return;
  }
  if(e.type==='hurt'||e.type==='shot'||e.type==='sync-corpse')return;
  const explosion=e.type==='explosion',acid=e.type==='acid';
  const impactColor=acid?0x9ebc5e:e.weapon==='plasma'?0x69ddff:0xffc68b;
  if(explosion||(acid&&e.radius)){
   const r=(e.radius??100)/32,fiery=e.elements?.includes('fire')??false;
   const icy=e.elements?.includes('ice')??false,toxic=e.elements?.includes('poison')??false;
   // Native ordnance includes the status list even on an empty deck. Nest and pod ruptures do not.
   const ordnance=e.weapon==='rocket'||e.elements!==undefined;
   // Suppress fiery grenade fireball lobes when Ordnance singularity/demolition owns the blast!
   const ordnanceOwned=e.meta?.id==='implosion-grenade'||e.meta?.id==='demolition-protocol';
   if(ordnanceOwned)return;
   if(e.spec==='fast-fuse'){
    this.boons.recordSpecBurst(e.spec,p.x,p.y,p.z,e.angle??0,r,true,1);
   }
   const color=acid||toxic?0x8dd45a:icy&&!fiery?0xb9efff:fiery||ordnance?0xffb64e:0xcbd8dc;
   const warningOverlap=this.warningNear(p.x,p.z,r);
   if(!acid&&!warningOverlap&&this.options.distortion!==false&&!this.options.reducedMotion)
    this.feedback.shockwave?.({position:p,radius:r,strength:.52*(this.options.flashIntensity??1),duration:.36});
   // Mixed statuses compose local cues; no global-build tint or hidden priority.
   if(icy)this.event({type:'boon',boon:'shatter',x:e.x,y:e.y,radius:e.radius});
   if(toxic)for(let i=0;i<8;i++){const a=i*Math.PI/4;this.particle(this.debris,EFFECT_LIMITS.debris,p,0x76d958,.08,.55,new T.Vector3(Math.cos(a)*2,1.5,Math.sin(a)*2),6,0);}
   if(toxic)for(let i=0;i<4;i++){const a=i*Math.PI/2;this.particle(this.smoke,EFFECT_LIMITS.smoke,p,0x76c999,.55,.45,new T.Vector3(Math.cos(a)*1.5,.5,Math.sin(a)*1.5));}
   this.blast(p,r,color,ordnance,fiery,icy,warningOverlap);
  }else{
   if(!acid){
    this.flash(p,impactColor,3,2.2,.12,1);
    if(e.targetId===undefined){
     const rotation=Math.random()*6.28,impact=p.clone(),outward=forward.clone().negate();
     this.wallQueue.push(()=>{
      const surface=this.world&&this.wallProbe.resolve(this.world,impact,outward,.3);
      if(!surface?.supported)impact.y=.012;
      this.particle(this.decals,EFFECT_LIMITS.decals,surface?.supported?surface.point:impact,0x1a2224,e.weapon==='plasma'?.34:.2,18,undefined,0,1,rotation);
      const mark=this.decals[this.decals.length-1];mark.variant=e.weapon==='plasma'?1:0;if(surface?.supported)mark.wall=surface.normal;
     });
    }
   }
   if(!acid)for(let i=0;i<(e.targetId!==undefined?4:3);i++){const a=angle+Math.PI+(Math.random()-.5)*1.1,s=1+Math.random()*2,target=e.targetId!==undefined;this.particle(this.debris,EFFECT_LIMITS.debris,p,0x898477,target?.022+Math.random()*.012:.045,target?.35+Math.random()*.3:3.5,new T.Vector3(Math.cos(a)*s,1+Math.random()*1.5,Math.sin(a)*s),9.8,1.8);}
   for(let i=0;i<(acid?7:9);i++){
    const a=acid?Math.random()*6.28:angle+Math.PI+(Math.random()-.5)*1.3,s=.8+Math.random()*3,v=new T.Vector3(Math.cos(a)*s,Math.random()*2.8,Math.sin(a)*s).addScaledVector(forward,acid?1.5:-1.5);
    this.particle(this.glow,EFFECT_LIMITS.glow,p,impactColor,acid?.095:.065,.15+Math.random()*.24,v,7);
   }
   this.particle(this.glow,EFFECT_LIMITS.glow,p,impactColor,acid?.3:.4,.075);
   if(!acid)this.particle(this.smoke,EFFECT_LIMITS.smoke,p,0x8b9185,.35,.45,new T.Vector3(0,.3,0));
   if(acid){
    this.particle(this.decals,EFFECT_LIMITS.decals,new T.Vector3(p.x,.009,p.z),0x263524,.5,16);
    this.decals[this.decals.length-1].variant=2;
    const target=e.targetId!==undefined;
    for(let i=0;i<(target?4:2);i++)this.particle(this.debris,EFFECT_LIMITS.debris,p,i%2?0x4c5541:0x9a9872,target?.025+Math.random()*.025:.075+Math.random()*.08,target?.35+Math.random()*.3:6,new T.Vector3((Math.random()-.5)*3,1+Math.random()*3,(Math.random()-.5)*3),9.8,1.7);
   }
  }
 }
 /** A lifted core, a fast ground wave and delayed soot moving out between the fragments. */
 private blast(p:T.Vector3,r:number,color:number,ordnance:boolean,fiery:boolean,icy:boolean,warning:boolean){
  const restrained=this.options.tier==='low'||this.options.reducedMotion||warning;
  const motion=this.options.reducedMotion?.28:1;
  this.pulse(p,color,r,.32);
  const flash=this.particle(this.glow,EFFECT_LIMITS.glow,p,color,r*.86,.115);
  flash.p.y=.58;
  if(ordnance){
   const size=Math.min(fiery?5:4.4,r*(fiery?1.5:1.18));
   const core=this.particle(this.fire,EFFECT_LIMITS.fire,p,0xffffff,size,fiery?.62:.43);
   core.p.y=size*.32;core.v.y=.96*motion;core.rotation=0;
   if(!restrained){
    // Off-axis pressure lobes peel away from the rising centre.
    for(let i=0;i<3;i++){
     const a=p.x+p.z+i*2.0944;
     this.forward.set(Math.cos(a)*r*1.26,.75+i*.61,Math.sin(a)*r*1.26);
     const lobe=this.particle(this.fire,EFFECT_LIMITS.fire,p,color,size*(.39+i*.065),.32+i*.052,this.forward);
     lobe.p.y=.51;lobe.age=-.024*i;lobe.rotation=.34*Math.sin(a);
    }
   }
   const mark=this.particle(this.decals,EFFECT_LIMITS.decals,p,icy?0x72a3ae:0x191714,r*1.31,fiery?14:7);
   mark.p.y=.026;mark.variant=icy?3:1;
  }
  const count=restrained?6:15;
  for(let i=0;i<count;i++){
   const a=i*2.39996+p.x*.72+p.z*.93,c=Math.cos(a),s=Math.sin(a);
   const speed=Math.min(14,r*(1.55+i%5*.53))*motion;
   this.forward.set(c*speed,(1.4+i%4)*motion,s*speed);
   const spark=this.particle(this.glow,EFFECT_LIMITS.glow,p,i%3?color:0xfff0cf,
    .11+(i%3)*.035,.25+i%5*.064,this.forward,7);
   spark.p.y=.32;
   if(i%2===0){
    this.forward.multiplyScalar(.48);this.forward.y+=motion*1.7;
    this.particle(this.debris,EFFECT_LIMITS.debris,p,icy?0x98d6ef:i%4?0x665d54:0xa5abb1,
     .065+(i%3)*.035,1.4+i%3*.46,this.forward,9.8,1.8);
   }
   if(i%3===0){
    const tint=icy?0x96cadb:ordnance?0x756052:0x889296;
    this.forward.set(c*r*.68*motion,.74*motion,s*r*.68*motion);
    const dust=this.particle(this.smoke,EFFECT_LIMITS.smoke,p,tint,Math.min(1.05,r*.31),.65+i*.026,this.forward);
    dust.p.y=.27;dust.age=-.045-i*.006;dust.growth=1.62;
   }
  }
 }
 /** Family-sized fragments follow the killing impulse, leaving the body readable. */
 private death(e:GameEffect,p:T.Vector3,cue:DeathCue,frozenBody?:T.Vector3){
  if(cue==='none')cue=e.elements?.includes('ice')?'frost':e.elements?.includes('fire')?'burn':e.elements?.includes('poison')?'acid':'none';
  const large=e.family==='brute'||e.family==='carrier';
  const baseCount=e.family===undefined||large?10:e.family==='spitter'?7:5;
  const dx=(e.vx??0)/32,dz=(e.vy??0)/32,speed=Math.hypot(dx,dz);
  // Native rocket-strength killing momentum gets three longer trailing pieces.
  // This is an impulse variant, not a claim about unreported health overshoot.
  const highImpulse=speed>=24;
  const count=this.options.reducedMotion?3:this.options.tier==='low'?Math.ceil(baseCount*.62):baseCount+(highImpulse?3:0);
  const momentum=Math.min(2.1,speed*.08),direction=Math.atan2(dz,dx);
  const color=cue==='frost'?0xa3eaf3:cue==='burn'?0xd98643:cue==='arc'?0xc6baff:cue==='acid'?0x79aa58:FAMILY_IDENTITY[e.family as keyof typeof FAMILY_IDENTITY]??0x7d8868;
  const reduced=this.options.reducedMotion?.45:1;
  p.y=e.family==='brute'?.55:e.family==='spitter'?.8:.4;
  if(cue==='frost' && frozenBody)p.copy(frozenBody);
  for(let i=0;i<count;i++){
   const trailing=highImpulse&&i>=baseCount;
   const angle=trailing?direction+(i-baseCount-1)*.16:speed>.001?direction+(i-(baseCount-1)/2)*.37:i*Math.PI*2/baseCount;
   const v=new T.Vector3((Math.cos(angle)*.7+Math.cos(direction)*momentum)*reduced,(trailing?.35:cue==='frost'?.8:cue==='burn'?.35:1.1)*reduced, (Math.sin(angle)*.7+Math.sin(direction)*momentum)*reduced);
   if(cue==='frost'){
    const a=i*2.39996;
    v.set(Math.cos(a)*2.7,.65+i%3*.45,Math.sin(a)*2.7).multiplyScalar(reduced);
   }
   this.particle(this.debris,EFFECT_LIMITS.debris,p,color,cue==='frost'?.065:.025+(i%3)*.008,(cue==='frost'?.55:cue==='burn'?.35:.48)+(trailing?.12:0),v,9.8,cue==='frost'?2.6:1.7);
  }
  if(cue==='acid'){
   this.acidSplash(e,p);
  }else if(cue==='burn'){
   for(let i=0;i<3;i++)this.particle(this.smoke,EFFECT_LIMITS.smoke,p,0x48504a,.25,.45,new T.Vector3((i-1)*.15,.25+i*.08,0));
   for(let i=0;i<4;i++){
    const a=direction+2.4*i;
    this.forward.set(.8*Math.cos(a)+momentum*Math.cos(direction),.9+i*.42,.8*Math.sin(a)+momentum*Math.sin(direction));
    this.particle(this.glow,EFFECT_LIMITS.glow,p,color,.12-i*.011,.26+i*.064,this.forward.multiplyScalar(reduced),-.6);
   }
  }else if(cue==='arc'){
   if(!this.options.reducedMotion)this.boons.spark(p,this.forward.set(p.x+.32,.1,p.z-.41));
   for(let i=0;i<4;i++){
    const a=direction+i*2.39996;this.particle(this.glow,EFFECT_LIMITS.glow,p,color,.35,.095+i*.019,this.forward.set(Math.cos(a)*1.2,.2,Math.sin(a)*1.2));
    const spark=this.glow[this.glow.length-1];spark.direction=a;spark.aspect=.2;spark.spin=0;
   }
  }else if(cue==='frost'){
   this.particle(this.smoke,EFFECT_LIMITS.smoke,p,0x98c8dc,.54,.42,this.forward.set(0,.32,0));
   for(let i=0;i<3;i++){
    this.particle(this.glow,EFFECT_LIMITS.glow,p,0xa3eaf3,.41,.145,new T.Vector3(Math.cos(i*2.1)*.6,.2,Math.sin(i*2.1)*.6));
    const glint=this.glow[this.glow.length-1];glint.direction=i*2.1;glint.variant=Cut.Glint;glint.aspect=.56;glint.spin=0;
   }
  }
  // Ordinary deaths already leave the exit stain and a grounded landing.
  if(cue==='none')return;
  const mark=new T.Vector3(p.x,.009,p.z);
  this.particle(this.decals,EFFECT_LIMITS.decals,mark,cue==='frost'?0x5d8290:cue==='burn'?0x18201e:0x263524,large?.65:.42,10);
  this.decals[this.decals.length-1].variant=cue==='frost'?3:cue==='burn'?1:4;
 }
 private acidSplash(e:GameEffect,p:T.Vector3){
  const area=e.radius!==undefined,r=area?Math.min(3,Math.max(.5,(e.radius??32)/32)):1;
  const count=this.options.reducedMotion?4:this.options.tier==='low'?7:area?16:10;
  // Normal-blended procedural drops share the smoke budget, never spark beams.
  for(let i=0;i<count;i++){
   const a=i*Math.PI*2/count+(Math.random()-.5)*.25,s=(.8+Math.random()*1.4)*r;
   const v=new T.Vector3(Math.cos(a)*s,1.6+Math.random()*1.6,Math.sin(a)*s).multiplyScalar(this.options.reducedMotion?.36:1);
   if(!area){v.x+=Math.cos(e.angle??0)*.8;v.z+=Math.sin(e.angle??0)*.8;}
   this.particle(this.smoke,EFFECT_LIMITS.smoke,p,i%3?0x689d35:0x96bb4f,.12+Math.random()*.12,.8+Math.random()*.3,v,9.8);
   const drop=this.smoke[this.smoke.length-1];drop.liquid=true;drop.spin=0;drop.aspect=1.1+i%3*.42;
  }
 }
 /** Body dust and grit borrow spare pool room only. A pile of corpses must not
  * evict the smoke and fragments of a live explosion. */
 dust(x:number,y:number,z:number,vx:number,vy:number,vz:number,size:number,life:number,growth:number,aspect:number,heading?:number){
  if(this.disposed||this.smoke.length>=EFFECT_LIMITS.smoke*(this.options.tier==='low'?.4:.8))return;
  const puff=this.particle(this.smoke,EFFECT_LIMITS.smoke,this.contactPoint.set(x,y,z),0x948778,size,life,this.forward.set(vx,vy,vz));
  puff.aspect=aspect;puff.growth=growth;
  // Lay a ring segment along its arc, so neighbours join into one low front.
  if(heading!==undefined){puff.direction=heading;puff.spin=0;}
 }
 grit(x:number,y:number,z:number,vx:number,vy:number,vz:number,size:number,life:number){
  if(this.disposed||this.debris.length>=EFFECT_LIMITS.debris*(this.options.tier==='low'?.4:.8))return;
  this.particle(this.debris,EFFECT_LIMITS.debris,this.contactPoint.set(x,y,z),size>.047?0x6f675c:0x57483f,size,life,this.forward.set(vx,vy,vz),9.8,1.8);
 }
 private readonly contactPoint=new T.Vector3();
 /** Resolve at most one wall print per frame, behind the native slams. */
 wallPrint(x:number,y:number,z:number,nx:number,nz:number,power:number){
  if(this.disposed||this.wallQueue.length)return;
  this.wallQueue.push(()=>{
   const surface=this.world&&this.wallProbe.resolve(this.world,new T.Vector3(x,y,z),new T.Vector3(nx,0,nz),.35,true);
   if(surface)this.ichor.wall(surface,power);
  });
 }
 /** Body-sized contact fan. No explosion atlas, ground ring or radial particle burst. */
 private wallSlam(e:GameEffect,p:T.Vector3){
  let n=new T.Vector3(e.wall!.x,0,e.wall!.y).normalize();
  const surface=this.world&&this.wallProbe.resolve(this.world,p,n,.35,(e.impulse??0)>180);
  if(surface){p.copy(surface.point);n=surface.normal;}
  p.addScaledVector(n,.025);
  const tangent=new T.Vector3(-n.z,0,n.x);
  // A compact flash behind the body, with a few sheared metal glints.
  this.particle(this.glow,EFFECT_LIMITS.glow,p,0xe8ece7,.7,.075);
  for(let i=0;i<6;i++){
   const v=n.clone().multiplyScalar(1.2+Math.random()).addScaledVector(tangent,(Math.random()-.5)*5);v.y=.4+Math.random()*2;
   this.particle(this.glow,EFFECT_LIMITS.glow,p,0xdac8a6,.055,.12+Math.random()*.09,v,5);
  }
  for(let i=0;i<(this.options.reducedMotion?4:this.options.tier==='low'?9:18);i++){
   const pos=p.clone().addScaledVector(tangent,(Math.random()-.5)*.8);pos.y+=(Math.random()-.5)*.35;
   const v=n.clone().multiplyScalar(.8+Math.random()*1.8).addScaledVector(tangent,(Math.random()-.5)*6);v.y=.7+Math.random()*2.6;
   this.particle(this.debris,EFFECT_LIMITS.debris,pos,i%3===0?0xc4cbc7:i%3===1?0x8f9b9e:0x667074,.07+Math.random()*.09,.65+Math.random()*.4,v,8,1.6+Math.random());
  }
  if((e.impulse??0)>180){
   const power=T.MathUtils.clamp((e.impulse??0)/850,.78,1.28);
   if(surface)this.ichor.wall(surface,power);
   this.spray(p,Math.atan2(n.z,n.x),power,true);
  }
  if(surface?.supported){
   this.particle(this.decals,EFFECT_LIMITS.decals,p,0x121b1e,.48,1.15);
   const mark=this.decals[this.decals.length-1];mark.wall=n;mark.spin=0;mark.ground=true;
  }
  // Textured lobes spread along the wall, not out into a spherical blast cloud.
  for(let i=0;i<7;i++){
   const side=(i-3)/3,pos=p.clone().addScaledVector(tangent,side*.65).addScaledVector(n,.08);pos.y+=(i%3-1)*.15;
   const v=tangent.clone().multiplyScalar(side*.65).addScaledVector(n,.25+Math.random()*.15);v.y=.14+Math.random()*.15;
   this.particle(this.smoke,EFFECT_LIMITS.smoke,pos,i%3===0?0xc4cbc7:i%3===1?0xa3afaf:0x849094,.7+Math.random()*.2,.45+Math.random()*.25,v);
   const dust=this.smoke[this.smoke.length-1];dust.wall=n;dust.growth=.45;dust.aspect=.72;dust.spin=0;
  }
 }
 private drawParticles(list:Particle[],mesh:T.InstancedMesh,dt:number,camera:T.Camera,mode:'glow'|'smoke'|'debris'|'decal'|'fire',beam=0,beamLimit=0){
  const alpha=mesh.geometry.getAttribute('effectAlpha') as T.InstancedBufferAttribute;
  const frame=mesh.geometry.getAttribute('effectFrame') as T.InstancedBufferAttribute;
  const free=this.particleFree.get(list)!;
  let index=0,write=0;
  for(const s of list){
   // Jets start at the socket resolved for this draw. Use their age
   // before advancing so even a long frame presents the ignition.
   const before=s.age;
   s.age+=dt;
   const jet=s.variant===Cut.Jet||s.variant===Cut.Coil;
   const age=jet?before:s.age;
   if(age>=s.life){free.push(s);continue;}
   list[write++]=s;
   if(age<0)continue;
   const t=age/s.life;
   const delta=before<0?s.age:dt;
   if(!s.ground){
    const drag=mode==='smoke'&&!s.liquid?1.65:mode==='glow'?2.15:0;
    const travel=drag?delta/(1+drag*delta*.5):delta;
    s.p.addScaledVector(s.v,travel);s.p.y-=.5*s.gravity*delta*delta;
    if(drag)s.v.multiplyScalar(1-drag*travel);
    s.v.y-=s.gravity*delta;s.rotation+=s.spin*delta;
    if((mode==='debris'||mode==='glow')&&s.p.y<.035&&s.gravity>0){
     s.p.y=.035;s.v.y=Math.abs(s.v.y)*.26;s.v.x*=.63;s.v.z*=.63;s.spin*=.52;
     if(s.v.y<.35&&Math.hypot(s.v.x,s.v.z)<.3){s.ground=true;s.v.set(0,0,0);s.spin=0;}
    }
   }
   if(s.liquid&&s.p.y<=.012){s.p.y=.012;s.ground=true;s.v.set(0,0,0);}
   // The projected warning mask clips the exact overlap. Avoid erasing a whole
   // fireball or plume just because its centre is near one edge of a lane.
   const yieldScale=mode==='fire'?.78:mode==='smoke'?.53:.27;
   const priority=s.dim=easeDim(s.dim,this.warningNear(s.p.x,s.p.z,.25)?yieldScale:1,dt);
   // Attach the tail to this frame's integrated spark and share its warning fade.
   if(beam<beamLimit&&s.variant===undefined&&s.v.lengthSq()>=4){
    const speed=s.v.length();
    this.forward.copy(s.v).multiplyScalar(1/speed);
    beam=this.streak(beam,s.p,this.forward,Math.min(.48,speed*.048),.032,s.color,
     (1-t)*priority*(this.options.flashIntensity??1),0);
   }
   this.dummy.position.copy(s.p);this.dummy.quaternion.copy(camera.quaternion);
   if(s.liquid){
    if(s.ground)this.dummy.rotation.set(-Math.PI/2,0,s.rotation);
    else{this.forward.copy(s.v).applyQuaternion(this.dummy.quaternion.invert());this.dummy.quaternion.copy(camera.quaternion);this.dummy.rotateZ(Math.atan2(this.forward.y,this.forward.x)-Math.PI/2);}
    const size=s.size*(s.ground?1.8:1);this.dummy.scale.set(size,size*(s.ground?.8:s.aspect??1.6),1);this.dummy.updateMatrix();
    mesh.setMatrixAt(index,this.dummy.matrix);mesh.setColorAt(index,s.color);frame.setX(index,-1);alpha.setX(index,priority*.9*Math.min(1,(1-t)*4));index++;continue;
   }
   if(mode==='decal'||mode==='smoke'&&s.wall){if(s.wall){this.dummy.quaternion.setFromUnitVectors(this.axis,s.wall);this.dummy.rotateZ(s.rotation);}else this.dummy.rotation.set(-Math.PI/2,0,s.rotation);}
   else if(mode==='debris')this.dummy.rotation.set(s.rotation,s.rotation*.7,s.rotation*.4);
   else if(s.direction!==undefined){
    this.forward.set(Math.cos(s.direction),0,Math.sin(s.direction)).applyQuaternion(this.dummy.quaternion.invert());
    this.dummy.quaternion.copy(camera.quaternion);this.dummy.rotateZ(Math.atan2(this.forward.y,this.forward.x));
   }else this.dummy.rotateZ(s.rotation);
   const size=s.size*(mode==='smoke'?1+t*(s.growth??2.5):mode==='glow'?1-t*(s.variant===Cut.Catch?.82:.4):mode==='fire'?.76+.49*(1-(1-t)**3):1);
   // Retract the tip toward the socket as the plume cools.
   if(jet&&s.direction!==undefined){
    const retract=(s.size-size)*.44;
    this.dummy.position.x-=Math.cos(s.direction)*retract;
    this.dummy.position.z-=Math.sin(s.direction)*retract;
   }
   frame.setX(index,s.variant??(mode==='fire'?t*24:Math.floor(t*64)));
   this.dummy.scale.set(size,mode==='debris'?size*.5:size*(s.aspect??1),size*s.stretch);this.dummy.updateMatrix();mesh.setMatrixAt(index,this.dummy.matrix);mesh.setColorAt(index,s.color);alpha.setX(index,priority*(mode==='decal'?.75*(1-t*t):mode==='debris'?Math.min(1,(1-t)*4):mode==='fire'?Math.min(1,(1-t)*4):(1-t)*(mode==='smoke'?Math.min(1,t*10):1)));index++;
  }
  list.length=write;
  this.finish(mesh,index);
  return beam;
 }
 private finish(mesh:T.InstancedMesh,count:number){
  submitInstances(mesh,count);
  if(!count)return;
  const attributes=mesh.geometry.attributes;
  uploadPrefix(attributes.effectFrame as T.InstancedBufferAttribute,count);
  uploadPrefix(attributes.effectAlpha as T.InstancedBufferAttribute,count);
  // All other batches keep the initial zero shape for their entire lifetime.
  if(mesh===this.hostileWarningMesh||mesh===this.hostileMesh)
   uploadPrefix(attributes.effectShape as T.InstancedBufferAttribute,count);
 }
 // A deck skip marks a segment that has already passed beside a visible
 // hostile. It never predicts whether the projectile will hit a later target.
 private readonly skippedRifles: (Bullet | undefined)[] = new Array(24);
 private skipCursor = 0;
 private deckSkip(b:Bullet,from:T.Vector3,to:T.Vector3,targets:readonly EnemySnapshot[]) {
  const dx=to.x-from.x,dz=to.z-from.z,length2=dx*dx+dz*dz;
  if(length2<.0001 || this.skippedRifles.includes(b))return;
  for(const target of targets){
   if(target.health<=0)continue;
   const x=target.x/32-from.x,z=target.y/32-from.z;
   const t=(x*dx+z*dz)/length2;
   if(t<=0 || t>1)continue;
   const gap=Math.hypot(x-t*dx,z-t*dz)-target.radius/32;
   if(gap<.13 || gap>.80)continue;
   this.skippedRifles[this.skipCursor]=b;
   this.skipCursor=(this.skipCursor+1)%this.skippedRifles.length;
   this.bulletSkipPoint.set(from.x+t*dx,.045,from.z+t*dz);
   this.forward.set(dx,.12,dz).normalize().multiplyScalar(1.8);
   this.particle(this.debris,EFFECT_LIMITS.debris,this.bulletSkipPoint,0xc5c0a9,.097,.22,this.forward,7,2.4);
   this.forward.multiplyScalar(.55);
   this.forward.y=.58;
   this.particle(this.debris,EFFECT_LIMITS.debris,this.bulletSkipPoint,0x999584,.066,.14,this.forward,8,1.8);
   return;
  }
 }
 private readonly bulletSkipPoint=new T.Vector3();
 private readonly across=new T.Vector3();
 private readonly facing=new T.Vector3();
 private readonly streakMatrix=new T.Matrix4();
 private readonly streakCenter=new T.Vector3();
 /** The visible segment ends at the interpolated head. Flight and impact never read it back. */
 private streak(index:number,head:T.Vector3,axis:T.Vector3,length:number,width:number,
     color:T.Color,opacity:number,frame:number){
  this.across.crossVectors(axis,this.facing);
  if(this.across.lengthSq()<1e-6)return index;
  this.across.normalize().multiplyScalar(width*2);
  this.streakCenter.copy(head).addScaledVector(axis,-length*.5);
  this.streakMatrix.makeBasis(this.across,axis.multiplyScalar(length),this.facing).setPosition(this.streakCenter);
  const mesh=this.beamMesh;
  mesh.setMatrixAt(index,this.streakMatrix);mesh.setColorAt(index,color);
  mesh.geometry.getAttribute('effectFrame').setX(index,frame);
  mesh.geometry.getAttribute('effectAlpha').setX(index,opacity);
  return index+1;
 }
 update(dt:number,camera:T.Camera,bullets:readonly Bullet[],marineX=Infinity,marineZ=Infinity,marineRadius=0,targets?:readonly EnemySnapshot[],actorPosition?:(id:number)=>T.Vector3|undefined,strikePosition?:(id:number)=>T.Vector3|undefined,viewport:CombatViewport=FULL_COMBAT_VIEWPORT,game?:DepthGame,motion?:CombatMotion,overclockMs=0){
  if(this.disposed)return;
  // A paused refresh or hit stop can still bring a new snapshot. Replace
  // only the elite tail, preserving all native clocks and severed ends.
  if(dt<=0){
   if(this.elite.visible || this.hostileWarningMesh.count>this.nativeCount)
    this.finish(this.hostileWarningMesh,this.elite.draw(this.hostileWarningMesh,this.nativeCount,0));
   return;
  }
  const allowProbe=this.wallQueue.length<2;
  for(let i=0;i<2&&this.wallQueue.length;i++)this.wallQueue.shift()!();
  this.ichor.update(dt,camera,this.wallProbe,this.world,allowProbe);
  this.boonBursts=0;this.lookBursts=this.lookTrail=0;const lookPal=this.lookPalette();this.trailClock+=dt;const trail=this.trailClock>.04;if(trail)this.trailClock%=.04;
  let beam=0,hostile=0;const beamLimit=this.options.tier==='low'?120:EFFECT_LIMITS.beams;
  const overclock=Math.min(1,overclockMs/450)*(this.options.flashIntensity??1);
  this.facing.setFromMatrixColumn(camera.matrixWorld,2);
  for(const b of bullets){
   if(b.kind==='player'&&(2-b.life)*b.request.speed<(b.visualMuzzle?.distance??0))continue;
   const id=b.request.weaponId,grenade=b.kind==='grenade',hazard=b.kind==='hazard';
   const position=motion?.projectile(b)??b;
   const p=this.bulletPosition.set(position.x/32,grenade?grenadeHeight(b.life):b.visualMuzzle?.y??.95,position.y/32);
   if(hazard&&hostile<318){
    // Flight-aligned caustic bio-acid bolus plus soft grounded deck shadow.
    this.dummy.position.copy(p);this.dummy.quaternion.copy(camera.quaternion);
    this.forward.set(Math.cos(b.request.angle),0,Math.sin(b.request.angle)).applyQuaternion(this.dummy.quaternion.invert());
    this.dummy.quaternion.copy(camera.quaternion);this.dummy.rotateZ(Math.atan2(this.forward.y,this.forward.x));
    this.dummy.scale.set(.264,.133,1);this.dummy.updateMatrix();this.hostileMesh.setMatrixAt(hostile,this.dummy.matrix);this.hostileMesh.setColorAt(hostile,WHITE);(this.hostileMesh.geometry.getAttribute('effectShape') as T.InstancedBufferAttribute).setXYZW(hostile,this.options.reducedMotion?0:b.life,b.request.angle,0,0);(this.hostileMesh.geometry.getAttribute('effectFrame') as T.InstancedBufferAttribute).setX(hostile,0);(this.hostileMesh.geometry.getAttribute('effectAlpha') as T.InstancedBufferAttribute).setX(hostile++,1);
    this.dummy.position.set(p.x,.035,p.z);this.dummy.rotation.set(-Math.PI/2,0,-b.request.angle);this.dummy.scale.set(.16,.08,1);this.dummy.updateMatrix();this.hostileMesh.setMatrixAt(hostile,this.dummy.matrix);this.hostileMesh.setColorAt(hostile,WHITE);(this.hostileMesh.geometry.getAttribute('effectFrame') as T.InstancedBufferAttribute).setX(hostile,-1);(this.hostileMesh.geometry.getAttribute('effectAlpha') as T.InstancedBufferAttribute).setX(hostile++,1);
   }
   if(beam<beamLimit){
    const profile=DISCHARGE[id],own=b.kind==='player'?lookPal:null;
    const velocity=b.request.speed/32;
    const exposure=hazard?.046:grenade?.042:own?Math.max(profile.exposure,own.tail/60):profile.exposure;
    // A second, simulation-tick ribbon used to lead the interpolated
    // projectile and extend behind the shooter on its first frame.
    const boost=b.kind==='player'?overclock:0;
    const base=velocity*exposure;
    const reach=(base+boost*Math.max(0,(this.options.tier==='low'?2.6:3.4)-base))*(this.options.reducedMotion?.6:1);
    // Keep the tail forward of the muzzle even on the first interpolated tick.
    const axis=this.forward.set(Math.cos(b.request.angle),0,Math.sin(b.request.angle));
    const muzzle=b.visualMuzzle;
    const travel=muzzle?(p.x-muzzle.x)*axis.x+(p.z-muzzle.z)*axis.z:Infinity;
    let length=Math.min(reach,travel);
    if(muzzle&&travel>0&&travel<2*reach){
     // The bore sits to one side of the simulation ray. Start the tail
     // at the actual socket and ease onto the ray as it clears the gun.
     const blend=1-T.MathUtils.smoothstep(travel,reach,2*reach);
     const lateral=((p.z-muzzle.z)*axis.x-(p.x-muzzle.x)*axis.z)*blend;
     axis.set(axis.x*length-axis.z*lateral,0,axis.z*length+axis.x*lateral);
     length=axis.length();
    }
    if(grenade){
     const dtTrail=Math.min(exposure*(this.options.reducedMotion?.6:1),Math.max(0,1.1-b.life));
     axis.multiplyScalar(velocity*dtTrail);
     axis.y=p.y-grenadeHeight(b.life+dtTrail);
     length=axis.length();
    }
    if(length>.005){
     const width=hazard?.045:grenade?.05:Math.max(profile.width,own?.beam??0);
     const hue=hazard?0x8ab83e:grenade?0xffbe64:own?.tracer??WEAPON_APPEARANCE[id].color;
     const opacity=hazard?.56:grenade?.68:id==='shotgun'?.72:.94;
     this.beamColor.setHex(hue);
     if(boost)this.beamColor.lerp(WHITE,boost*.55);
     beam=this.streak(beam,p,axis.normalize(),length,width,this.beamColor,
       opacity*(.46+.54*(this.options.flashIntensity??1)),hazard||grenade?3:id==='plasma'?2:1);
    }
   }
   // Only the rifle's deck skip needs history. All trails use exposure distance.
   if(targets&&id==='rifle'&&b.kind==='player'){
    const previous=this.previous.get(b);
    const from=previous??this.bulletPrevious;
    if(!previous){
     if(b.visualMuzzle)from.set(b.visualMuzzle.x,b.visualMuzzle.y,b.visualMuzzle.z);
     else from.copy(p).addScaledVector(this.forward.set(Math.cos(b.request.angle),0,Math.sin(b.request.angle)),-b.request.speed/32*dt);
    }
    this.deckSkip(b,from,p,targets);
    if(previous)previous.copy(p);else this.previous.set(b,p.clone());
   }
   if(trail&&lookPal&&b.kind==='player'&&this.look.weapon)this.lookTrailParticle(p);
   if(trail&&(id==='plasma'||id==='rocket'||hazard)&&!grenade){
    this.particle(this.glow,EFFECT_LIMITS.glow,p,hazard?0x8ebc42:WEAPON_APPEARANCE[id].color,hazard?.09:id==='rocket'?.22:.19,hazard?.14:.16);
    if(id==='rocket')this.particle(this.smoke,EFFECT_LIMITS.smoke,p,0x77817d,.25,.6,this.forward.set(0,.2,0));
   }
  }
  this.finish(this.hostileMesh,hostile);
  this.drawParticles(this.fire,this.fireMesh,dt,camera,'fire');
  beam=this.drawParticles(this.glow,this.glowMesh,dt,camera,'glow',beam,this.options.reducedMotion?0:beamLimit);
  this.finish(this.beamMesh,beam);
  this.drawParticles(this.smoke,this.smokeMesh,dt,camera,'smoke');
  this.drawParticles(this.debris,this.debrisMesh,dt,camera,'debris');
  this.drawParticles(this.decals,this.decalMesh,dt,camera,'decal');
  const primaryDiv=this.look.singulars[0]??this.look.resonances[0];
  this.boons.setBuildState(this.look.escalationTier,primaryDiv,this.warningNear(marineX,marineZ,1.5));
  this.boons.update(dt,game,this.warningFrustum,this.options.tier==='low',!!this.options.reducedMotion,this.options.flashIntensity??1);
  this.primaryWarning.value=-1;this.unionCount.value=0;this.warningCoverage=0;this.warningMinX=this.warningMinZ=Infinity;this.warningMaxX=this.warningMaxZ=-Infinity;
  let ring=0,slash=0;for(const pulse of this.pulses){pulse.age+=dt;if(pulse.age>=pulse.life)continue;if(pulse.stable){if(this.warningVisible(pulse.p.x,pulse.p.z,pulse.radius))this.queueWarning(pulse.p.x,pulse.p.z,pulse.radius,0,0,0,0,pulse.age/pulse.life,(pulse.life-pulse.age)*1000,pulse.radius>2,marineX,marineZ,marineRadius,pulse.leak?"leak":"");continue;}
   const t=pulse.age/pulse.life,mesh=pulse.slash?this.slashMesh:this.pulseMesh,index=pulse.slash?slash++:ring++;
   this.dummy.position.copy(pulse.p);this.dummy.rotation.set(-Math.PI/2,0,-pulse.angle);this.dummy.scale.setScalar(pulse.radius*(pulse.slash?.65+t*.35:this.options.reducedMotion?.9+t*.1:1-.86*(1-t)**2));this.dummy.updateMatrix();mesh.setMatrixAt(index,this.dummy.matrix);mesh.setColorAt(index,pulse.color);(mesh.geometry.getAttribute('effectFrame') as T.InstancedBufferAttribute).setX(index,0);(mesh.geometry.getAttribute('effectAlpha') as T.InstancedBufferAttribute).setX(index,(1-t)*(this.options.reducedMotion?.46:1)*(.3+.7*(this.options.flashIntensity??1))*(pulse.dim=easeDim(pulse.dim,this.warningNear(pulse.p.x,pulse.p.z,pulse.radius)?.20:.8,dt)));
  }
  for(const enemy of targets??[]){
   if(enemy.feintProgress===undefined)continue;
   const x=enemy.x/32,z=enemy.y/32,shape=enemy.meleeShape;
   const angle=Math.atan2(marineZ-z,marineX-x),line=shape.kind==='line';
   const radius=(line?shape.width/2:shape.range)/32,length=line?shape.range/32:0;
   if(this.warningVisible(x,z,radius,length,angle))this.queueWarning(x,z,radius,length,angle,shape.halfAngle,line?1:2,enemy.feintProgress,0,false,marineX,marineZ,marineRadius,enemy.type,true);
  }
  for(const native of this.nativeWarnings){if(!native.active)continue;const w=native.shape,sector=w.shape==='cone',circle=w.shape==='circle',radius=sector||circle?w.radius!:w.width!*.5,length=sector||circle?0:w.length!,angle=w.angle??0;
   if(this.warningVisible(w.x,w.z,radius,length,angle))this.queueWarning(w.x,w.z,radius,length,angle,sector?w.arc!*.5:0,sector?2:circle?0:1,w.progress??0,native.striking?0:native.remainingMs,native.heavy,marineX,marineZ,marineRadius,native.family,native.melee&&native.later,native.id);
   if(native.brooding){
    const pod=native.secondPod;
    if(this.warningVisible(pod.x,pod.z,radius))this.queueWarning(pod.x,pod.z,radius,0,0,0,0,pod.progress??0,native.remainingMs,true,marineX,marineZ,marineRadius,native.family,false,native.id);
   }
  }
  if(this.bossWarning){const w=this.bossWarning;if(this.warningVisible(w.x,w.z,w.radius))this.queueWarning(w.x,w.z,w.radius,0,0,0,0,w.progress,(1-w.progress)*1000,true,marineX,marineZ,marineRadius);}
  this.groupWarnings();
  (this.hostileWarningMesh.material as T.ShaderMaterial).uniforms.warningMarine.value.set(marineX,marineZ);
  this.unionFillScale.value=Math.min(1,.028/Math.max(.028,this.warningCoverage));
  if(this.unionCount.value){this.dummy.position.set((this.warningMinX+this.warningMaxX)*.5,.04,(this.warningMinZ+this.warningMaxZ)*.5);this.dummy.rotation.set(-Math.PI/2,0,0);this.dummy.scale.set((this.warningMaxX-this.warningMinX)*.5,(this.warningMaxZ-this.warningMinZ)*.5,1);this.dummy.updateMatrix();this.hostileWarningMesh.setMatrixAt(0,this.dummy.matrix);this.hostileWarningMesh.setColorAt(0,WHITE);}
  let write=0;for(const p of this.pulses)if(p.age<p.life)this.pulses[write++]=p;this.pulses.length=write;this.finish(this.pulseMesh,ring);this.finish(this.slashMesh,slash);
  const cues=this.drawShooterCues(this.unionCount.value?1:0,dt,camera,viewport);
  this.nativeCount=this.drawRecovery(this.drawFirstLimb(cues,targets,strikePosition),targets,actorPosition);
  this.finish(this.hostileWarningMesh,this.elite.draw(this.hostileWarningMesh,this.nativeCount,dt));

 }
 private drawRecovery(count:number, targets:readonly EnemySnapshot[]|undefined,actorPosition?:(id:number)=>T.Vector3|undefined):number {
  const mesh=this.hostileWarningMesh;
  for(const enemy of targets??[]){
   if(!enemy.exposedMs||enemy.health<=0||count>=NATIVE_WARNING_CAPACITY)continue;
   const radius=enemy.radius/32;
   const position=actorPosition?.(enemy.id);
   this.dummy.position.set(position?.x??enemy.x/32,.065,position?.z??enemy.y/32);
   this.dummy.rotation.set(-Math.PI/2,0,0);
   this.dummy.scale.set(radius*1.23,radius*1.23,1);
   this.dummy.updateMatrix();
   mesh.setMatrixAt(count,this.dummy.matrix);
   mesh.setColorAt(count,WHITE);
   (mesh.geometry.getAttribute('effectFrame') as T.InstancedBufferAttribute).setX(count,3);
   (mesh.geometry.getAttribute('effectAlpha') as T.InstancedBufferAttribute).setX(count,.48*Math.min(1,enemy.exposedMs/100));
   count++;
  }
  return count;
 }
 private releaseStrength=0;
 get strikeOwner(){return this.primaryWarning.value>=0?this.warningOwners[this.primaryWarning.value]:this.lastStrikeOwner;}
 get strikeStrength(){return this.primaryWarning.value>=0?.32+.68*this.warningTimes[this.primaryWarning.value].x:this.releaseStrength;}
 private drawFirstLimb(count:number,targets:readonly EnemySnapshot[]|undefined,_socket?: (id:number)=>T.Vector3|undefined):number {
  const primary=this.primaryWarning.value;
  const id=primary>=0?this.warningOwners[primary]:this.lastStrikeOwner;
  const first=targets?.find(e=>e.id===id);
  const recoil=first?.type==='crawler' && first.meleePhase==='recovery'?Math.max(0,1-first.meleeProgress*first.meleeDurationMs/120):0;
  this.releaseStrength=recoil||1;
  if(!first || (primary<0 && first.meleePhase!=='strike' && !recoil)){this.lastStrikeOwner=-1;return count;}
  this.lastStrikeOwner=id;
  return count;
 }
 private readonly shooterRayEnd=new T.Vector3();
 private drawShooterCues(count:number,dt:number,camera:T.Camera,viewport:CombatViewport):number {
  const mesh=this.hostileWarningMesh;
  const frame=mesh.geometry.getAttribute('effectFrame') as T.InstancedBufferAttribute;
  const shape=mesh.geometry.getAttribute('effectShape') as T.InstancedBufferAttribute;
  const alpha=mesh.geometry.getAttribute('effectAlpha') as T.InstancedBufferAttribute;
  frame.setX(0,0);
  alpha.setX(0,1);
  for (const [id,cue] of this.shooters) {
   if (cue.fade>=0) {
    cue.fade=Math.max(0,cue.fade-dt);
    if (cue.fade===0) {this.shooters.delete(id);continue;}
   }
   if (count>=NATIVE_WARNING_CAPACITY-1) continue;
   const offset=.64;
   this.dummy.position.set(cue.x+Math.cos(cue.angle)*offset,cue.y,cue.z+Math.sin(cue.angle)*offset);
   const projected=this.shooterRayEnd.copy(this.dummy.position).project(camera);
   const x=T.MathUtils.clamp(projected.x,viewport.left+.10,viewport.right-.10);
   const y=T.MathUtils.clamp(projected.y,viewport.bottom+.20,viewport.top-.09);
   if(x!==projected.x || y!==projected.y){
    // Keep the displaced stroke at muzzle height on either side of the deck.
    const start=this.dummy.position.set(x,y,-1).unproject(camera);
    const ray=projected.set(x,y,1).unproject(camera).sub(start);
    if(Math.abs(ray.y)>.0001)start.addScaledVector(ray,(cue.y-start.y)/ray.y);
   }
   this.dummy.rotation.set(-Math.PI/2,0,-cue.angle);
   this.dummy.scale.set(.46,.085,1);
   this.dummy.updateMatrix();
   mesh.setMatrixAt(count,this.dummy.matrix);
   mesh.setColorAt(count,WHITE);
   frame.setX(count,1);
   shape.setX(count,cue.progress);
   alpha.setX(count,cue.fade<0?1:cue.fade/.15);
   count++;
  }
  return count;
 }
 clear(){this.nativeCount=0;this.elite.clear();this.lastStrikeOwner=-1;this.wallQueue.length=0;this.shooters.clear();this.activeShooters.clear();this.skippedRifles.fill(undefined);this.skipCursor=0;for(const warning of this.nativeWarnings)warning.active=false;this.unionCount.value=0;this.bossWarning=null;this.boons.clear();this.ichor.clear();this.trailClock=0;this.boonBursts=0;this.pulses.length=0;for(const [list,free]of this.particleFree){for(const item of list)free.push(item);list.length=0;}this.previous=new WeakMap();for(const m of this.meshes())m.count=0;}
 get hasMotion(){
  return !!(this.elite.hasMotion||this.wallQueue.length||this.shooters.size||this.pulses.length||this.fire.length||
   this.glow.length||this.smoke.length||this.debris.length||this.decals.length||this.ichor.hasMotion||this.boons.hasMotion);
 }
 get counts(){return{fire:this.fire.length,glow:this.glow.length,smoke:this.smoke.length,debris:this.debris.length,pulses:this.pulses.length,decals:this.decals.length};}
 private meshes(){return[this.fireMesh,this.glowMesh,this.smokeMesh,this.debrisMesh,this.decalMesh,this.pulseMesh,this.slashMesh,this.beamMesh,this.hostileMesh,this.hostileWarningMesh];}
 dispose(){if(this.disposed)return;this.clear();this.disposed=true;this.boons.dispose();this.ichor.batch.dispose();this.emptyPriorityTexture.dispose();this.feedback={};for(const t of this.textures)t.dispose();for(const m of this.meshes()){m.geometry.dispose();(m.material as T.Material).dispose();m.removeFromParent();}this.particleFree.clear();}
}
