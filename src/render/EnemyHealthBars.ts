import {isBroodSpecies, SPECIES_RIG} from '../game/enemies/species';
import type { ElitePowerSnapshot } from '../game/enemies/elitePowers';
import {HealthBarLayout, type ScreenBounds} from './HealthBarLayout';
import { EliteMarks } from './EliteMarks';
import { submitInstances } from './InstanceUploads';
import * as T from 'three';
export const HEALTH_BAR_FLASH_SECONDS = 0.075;
export const HEALTH_BAR_LETHAL_FLASH_SECONDS = 0.11;
export const HEALTH_BAR_CHIP_HOLD_SECONDS = 0.16;
export const HEALTH_BAR_CHIP_DRAIN_SECONDS = 0.30;
export const HEALTH_BAR_ARMOR_BREAK_SECONDS = 0.22;

export type HealthBarStatus={chilled?:boolean;chillStacks?:number;burning?:boolean;poisoned?:boolean;frozen?:boolean;shocked?:boolean};
export type HealthBarEntry={
 id?:number;
 x:number;z:number;height:number;health:number;maxHealth:number;
 family?:string;boss?:boolean;barWidth?:number;barHeight?:number;
 actor?: T.Object3D;
 /** The actual upper edge, in viewport pixels, for the HUD crest and banked damage. */
 screenTop?:number;
 marked?:boolean;
 elite?:boolean;power?:ElitePowerSnapshot;protected?:boolean;
 armor?:number;maxArmor?:number;loss?:number;hits?:number;status?:HealthBarStatus;
 /** 0..1 pure-white overlay across bar fill on damage (75ms decay). */
 flash?:number;
 /** Trailing HP loss points behind current fill (amber-white chip bar). */
 hpLoss?:number;
 /** Trailing armor loss points behind current armor fill. */
 armorLoss?:number;
 /** 0..1 shattered cyan-white ghost rail flash when armor breaks (220ms). */
 armorBroken?:number;
 /** Damped billboard micro-shake offset in screen pixels (1.5–3.5px typical). */
 shakeX?:number;
 shakeY?:number;
 /** Transient extra bar height in screen pixels (+1.5px typical on hit). */
 swell?:number;
};

type ImpactState={
 flashAge:number;
 holdAge:number;
 drainAge:number;
 chipRatio:number;
 armorBreakAge:number;
 armorChipRatio:number;
 shakeAge:number;
 shakeAmp:number;
 shakePhase:number;
 swellAge:number;
 lastHealth:number;
 lastArmor:number;
};

export function healthFraction(health:number,maxHealth:number){return Number.isFinite(health)&&Number.isFinite(maxHealth)&&maxHealth>0?T.MathUtils.clamp(health/maxHealth,0,1):0;}
/** Critical health stays readable; armor and active statuses tint healthier bars. */
export function healthBarColor(entry:HealthBarEntry,fraction=healthFraction(entry.health,entry.maxHealth)){
 if(fraction<=.25)return 0xff8b72;
 if((entry.armor??0)>0)return entry.elite?0xdbe8f1:0xd7e0df;
 if(entry.status?.frozen)return 0xb6e4ef;
 if(entry.status?.shocked)return 0xb5a4d7;
 if(entry.status?.burning)return 0xd7a374;
 if(entry.status?.poisoned)return 0xa3bf7d;
 if(entry.status?.chilled)return 0x8ec9d5;
 if(entry.elite)return 0xdbe8f1;
 return fraction<=.5?0xffa183:0xe8f0ed;
}
/** Instanced health, trailing chip, armor shatter, flash and status pips at constant pixel size. */
export class EnemyHealthBars{
 readonly root=new T.Group();
 private background:T.InstancedMesh;
 private fill:T.InstancedMesh;
 private pips:T.InstancedMesh;
 private up=new T.Vector3();
 private dummy=new T.Object3D();
 private right=new T.Vector3();
 private cameraPoint=new T.Vector3();
 private color=new T.Color();
 private blendColor=new T.Color();
 private readonly marks:EliteMarks;
 private readonly screenRects:Float32Array;
 private readonly impacts=new Map<number,ImpactState>();
 private time=0;
 private layoutDt=0;
 private readonly layout:HealthBarLayout;
 constructor(private capacity=128){
  this.screenRects=new Float32Array(capacity*4);
  this.layout=new HealthBarLayout(capacity);
  this.marks=new EliteMarks(capacity);
  this.root.add(this.marks.mesh);
  const shape=new T.PlaneGeometry(1,1);
  this.background=new T.InstancedMesh(shape,new T.MeshBasicMaterial({color:0x071110,depthWrite:false,depthTest:false,toneMapped:false}),capacity);
  // Up to 5 segments per bar (HP fill, trailing HP chip, armor/ghost rail, armor chip, white hit flash) in one draw call.
  this.fill=new T.InstancedMesh(shape,new T.MeshBasicMaterial({depthWrite:false,depthTest:false,toneMapped:false}),capacity*5);
  this.pips=new T.InstancedMesh(shape,new T.MeshBasicMaterial({depthWrite:false,depthTest:false,toneMapped:false}),capacity*8);
  this.pips.renderOrder=1002;this.pips.setColorAt(0,new T.Color(0x9be8fa));
  this.background.renderOrder=1000;this.fill.renderOrder=1001;this.fill.setColorAt(0,new T.Color(0xbcd5b2));
  for(const mesh of [this.background,this.fill,this.pips]){mesh.frustumCulled=false;mesh.count=0;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);this.root.add(mesh);}
 }
 /** Optional internal impact pulse helper for callers that prefer event-driven updates over per-entry fields. */
 noteHit(id:number,prevHealth:number,prevArmor:number,armorBroken=false,heavy=false):void{
  let s=this.impacts.get(id);
  if(!s){
   s={flashAge:0,holdAge:0,drainAge:0,chipRatio:prevHealth,armorBreakAge:Infinity,armorChipRatio:prevArmor,shakeAge:0,shakeAmp:heavy?4.8:2.8,shakePhase:id*1.618,swellAge:0,lastHealth:prevHealth,lastArmor:prevArmor};
   this.impacts.set(id,s);
  }else{
   s.flashAge=0;
   if(s.chipRatio<prevHealth)s.chipRatio=prevHealth;
   if(s.holdAge>HEALTH_BAR_CHIP_HOLD_SECONDS)s.drainAge=0;
   s.holdAge=0;
   if(s.armorChipRatio<prevArmor)s.armorChipRatio=prevArmor;
   s.shakeAge=0;
   s.shakeAmp=Math.max(s.shakeAmp*0.65,heavy?4.8:2.8);
   s.swellAge=0;
  }
  if(armorBroken)s.armorBreakAge=0;
 }
 /** Only advance the layout and impact timers on a fresh game frame. */
 advance(dt:number):void{
  const step=this.layoutDt=Number.isFinite(dt)?Math.max(0,Math.min(.05,dt)):0;
  if(!this.impacts.size||!step)return;
  this.time+=step;
  for(const [id,s] of this.impacts){
   s.flashAge+=step;
   s.shakeAge+=step;
   s.swellAge+=step;
   if(s.armorBreakAge<HEALTH_BAR_ARMOR_BREAK_SECONDS)s.armorBreakAge+=step;
   if(s.holdAge<HEALTH_BAR_CHIP_HOLD_SECONDS){
    s.holdAge+=step;
   }else{
    s.drainAge+=step;
   }
   const doneFlash=s.flashAge>=Math.max(HEALTH_BAR_FLASH_SECONDS,HEALTH_BAR_LETHAL_FLASH_SECONDS);
   const doneShake=s.shakeAge>=0.24;
   const doneSwell=s.swellAge>=0.14;
   const doneArmor=s.armorBreakAge>=HEALTH_BAR_ARMOR_BREAK_SECONDS;
   const doneDrain=s.drainAge>=HEALTH_BAR_CHIP_DRAIN_SECONDS;
   if(doneFlash&&doneShake&&doneSwell&&doneArmor&&doneDrain)this.impacts.delete(id);
  }
 }
 clearImpacts():void{this.impacts.clear();this.layout.clear();}
 /** Rails, trailing chips, shattered armor ghost, and flash share one instanced draw. */
 private segment(index:number,x:number,yWorld:number,z:number,width:number,pixel:number,yPx:number,hPx:number,start:number,end:number,colorHex:number){
  if(end<=start||index>=this.capacity*5)return 0;
  this.dummy.position.set(x,yWorld,z).addScaledVector(this.up,yPx*pixel).addScaledVector(this.right,width*(start+end-1)*.5);
  this.dummy.scale.set(width*(end-start),hPx*pixel,1);this.dummy.updateMatrix();
  this.fill.setMatrixAt(index,this.dummy.matrix);this.fill.setColorAt(index,this.color.setHex(colorHex));
  return 1;
 }
 /** Screen-space rails in the same CSS pixels as floating combat text. */
 intersects(left:number,top:number,right:number,bottom:number):boolean{
  const rects=this.screenRects;
  for(let i=0,end=this.background.count*4;i<end;i+=4){
   if(right>rects[i]&&left<rects[i+2]&&bottom>rects[i+1]&&top<rects[i+3])return true;
  }
  return false;
 }
 update(entries:HealthBarEntry[],camera:T.OrthographicCamera|T.PerspectiveCamera,viewportWidth:number,viewportHeight:number,hidden=false,player?:ScreenBounds){
  this.root.visible=!hidden;
  if(!hidden)this.layout.begin(entries,camera,viewportWidth,viewportHeight,this.layoutDt,player);
  this.layoutDt=0;
  const perspective=camera instanceof T.PerspectiveCamera;
  const view=perspective?2*Math.tan(T.MathUtils.degToRad(camera.fov/2)):camera.top-camera.bottom;
  const perPixel=view/(Math.max(1,viewportHeight)*camera.zoom);
  this.right.set(1,0,0).applyQuaternion(camera.quaternion);
  this.up.set(0,1,0).applyQuaternion(camera.quaternion);
  const maxSegments=this.capacity*5;
  const hasImpacts=this.impacts.size>0;
  let count=0,pipCount=0,segments=0;
  for(let index=0;index<entries.length;index++){
   const e=entries[index];
   e.screenTop=undefined;
   const fraction=healthFraction(e.health,e.maxHealth);
   const stacks=Math.min(3,e.status?.chillStacks??0),hits=Math.min(5,e.hits??0);
   const armor=healthFraction(e.armor??0,e.maxArmor??0),loss=e.loss??0;
   const impact=hasImpacts&&e.id!==undefined?this.impacts.get(e.id):undefined;
   let flash=e.flash??0;
   let hpLoss=e.hpLoss??0;
   let armorLoss=e.armorLoss??0;
   let armorBroken=e.armorBroken??0;
   let shakeX=e.shakeX??0;
   let shakeY=e.shakeY??0;
   let swell=e.swell??0;
   const impactDraining=!!impact&&(impact.holdAge<HEALTH_BAR_CHIP_HOLD_SECONDS||impact.drainAge<HEALTH_BAR_CHIP_DRAIN_SECONDS);
   if(impact){
    if(flash<=0&&impact.flashAge<HEALTH_BAR_FLASH_SECONDS){
     flash=1-impact.flashAge/HEALTH_BAR_FLASH_SECONDS;
    }
    if(e.hpLoss===undefined&&e.maxHealth>0&&impact.chipRatio>fraction){
     const drain=impact.holdAge<HEALTH_BAR_CHIP_HOLD_SECONDS?0:Math.min(1,impact.drainAge/HEALTH_BAR_CHIP_DRAIN_SECONDS);
     const eased=1-Math.pow(1-drain,2.2);
     const ratio=impact.chipRatio-(impact.chipRatio-fraction)*eased;
     if(ratio>fraction)hpLoss=(ratio-fraction)*e.maxHealth;
    }
    if(e.armorLoss===undefined&&(e.maxArmor??0)>0&&impact.armorChipRatio>armor&&armor>0){
     const drain=impact.holdAge<HEALTH_BAR_CHIP_HOLD_SECONDS?0:Math.min(1,impact.drainAge/HEALTH_BAR_CHIP_DRAIN_SECONDS);
     const eased=1-Math.pow(1-drain,2.2);
     const ratio=impact.armorChipRatio-(impact.armorChipRatio-armor)*eased;
     if(ratio>armor)armorLoss=(ratio-armor)*e.maxArmor!;
    }
    if(armorBroken<=0&&impact.armorBreakAge<HEALTH_BAR_ARMOR_BREAK_SECONDS){
     armorBroken=1-impact.armorBreakAge/HEALTH_BAR_ARMOR_BREAK_SECONDS;
    }
    if(shakeX===0&&shakeY===0&&impact.shakeAge<0.24){
     const env=Math.exp(-impact.shakeAge*15);
     shakeX=Math.sin(this.time*88+impact.shakePhase)*impact.shakeAmp*env;
     shakeY=Math.cos(this.time*73+impact.shakePhase*1.7)*impact.shakeAmp*0.48*env;
    }
    if(swell===0&&impact.swellAge<0.14){
     swell=1.5*Math.pow(1-impact.swellAge/0.14,2);
    }
   }
   // Let impact.chipRatio own trailing loss; fall back to legacy e.loss only when no impact chip is active.
   if(e.hpLoss===undefined&&!impactDraining&&loss>0)hpLoss=loss;
   if(e.armorLoss===undefined&&!impactDraining&&loss<0)armorLoss=-loss;
   const lethalPop=fraction<=0&&!!impact&&impact.flashAge<HEALTH_BAR_LETHAL_FLASH_SECONDS;
   const hasArmorRail=armor>0||armorBroken>0||armorLoss>0;
   const activeVisual=hits||stacks||e.elite||e.boss||e.power||e.protected||fraction<1||(e.maxArmor&&armor<1)||flash>0||armorBroken>0||hpLoss>0||armorLoss>0;
   if(hidden||e.actor?.visible===false||(fraction<=0&&!lethalPop)||(!activeVisual&&!lethalPop)||count>=this.capacity)continue;
   // Camera-space depth preserves pixel size for actors both off-axis and along the deck.
   // Anchor over the torso and clear the most elevated visible appendage.
   const rig=e.family&&isBroodSpecies(e.family)?SPECIES_RIG[e.family]:e.family;
   const body=this.layout.bodies[index];
   const posed=Number.isFinite(body?.top);
   const baseY=posed?e.height*.42:e.height+.24;
   const point=this.cameraPoint.set(e.x,baseY,e.z).applyMatrix4(camera.matrixWorldInverse);
   const depth=perspective?-point.z:1;
   if(depth<=0)continue;
   point.applyMatrix4(camera.projectionMatrix);
   const centerY=(1-point.y)*viewportHeight*.5;
   if(posed){
    const clearance=(hits?19:e.power||e.protected?16:12)+(rig==='brute'?1:0);
    shakeY+=Math.max(0,centerY-body.top)+clearance;
   }
   const widthPx=e.barWidth??(
    e.boss?56
     :rig==='brute'?56
      :rig==='carrier'?46
       :rig==='stalker'||rig==='spitter'?38
        :rig==='crawler'?34
         :e.elite?46:36
   );
   const baseH=e.barHeight??((e.boss||e.elite||rig==='brute'||rig==='carrier')?6:5);
   const pixel=perPixel*depth,width=widthPx*pixel;
   const barH=baseH+Math.max(0,Math.min(3,swell));
   const heightPx=baseH+(hasArmorRail?9:4)+Math.max(0,swell);
   const mark=e.protected?'shield':e.power?.id;
   // The billboard axes are camera right/up. Lay out in CSS pixels before
   // applying the same offset to the backing, rails, marks and pips.
   const cx=(point.x+1)*viewportWidth*.5+shakeX,cy=centerY-shakeY-(hasArmorRail?2.5:0);
   const halfW=widthPx*.5+3,halfH=Math.max(heightPx*.5,mark?11:0);
   const rect=count*4;
   this.screenRects[rect]=cx-halfW-(mark?22:0);
   this.screenRects[rect+1]=cy-(stacks?Math.max(14,halfH):halfH);
   this.screenRects[rect+2]=cx+halfW;
   this.screenRects[rect+3]=cy+(hits?Math.max(13,halfH):halfH);
   if(posed){
    const offset=this.layout.offset(e,body,cx,this.screenRects,rect);
    shakeX+=offset;
    this.screenRects[rect]+=offset;
    this.screenRects[rect+2]+=offset;
   }
   if(e.marked)e.screenTop=centerY-shakeY-(hasArmorRail?11:6)-(stacks?6:0);
   const barX=e.x+this.right.x*shakeX*pixel+this.up.x*shakeY*pixel;
   const barY=baseY+this.right.y*shakeX*pixel+this.up.y*shakeY*pixel;
   const barZ=e.z+this.right.z*shakeX*pixel+this.up.z*shakeY*pixel;
   this.dummy.quaternion.copy(camera.quaternion);
   this.dummy.position.set(barX,barY,barZ).addScaledVector(this.up,hasArmorRail?2.5*pixel:0);
   this.dummy.scale.set(width+6*pixel,heightPx*pixel,1);
   this.dummy.updateMatrix();
   this.background.setMatrixAt(count++,this.dummy.matrix);
   if(mark){
    this.dummy.position.addScaledVector(this.right,-width*.5-14*pixel);
    this.dummy.scale.set(22*pixel,22*pixel,1);
    this.dummy.updateMatrix();
    this.marks.add(this.dummy.matrix,mark,mark==='shield'||e.power?.phase==='warning'||e.power?.phase==='active');
   }
   if(lethalPop){
    // Crisp white-flash shatter-pop on the depleted bar over 0.11s in the same draw call.
    const popT=impact!.flashAge/HEALTH_BAR_LETHAL_FLASH_SECONDS;
    const popH=Math.max(1.5,barH*(1.45-0.85*popT));
    const gap=0.02+0.22*popT*popT;
    const recoil=0.06*popT;
    const popColor=popT<0.45?0xffffff:0xffe4b5;
    segments+=this.segment(segments,barX,barY,barZ,width,pixel,0,popH,-recoil,Math.max(0.05,0.5-gap),popColor);
    if(segments<maxSegments){
     segments+=this.segment(segments,barX,barY,barZ,width,pixel,0,popH,Math.min(0.95,0.5+gap),1+recoil,popColor);
    }
   }else{
    // Zero-overhead steady path when no flash / chip / shatter is active.
    let hpColor=healthBarColor(e,fraction);
    if(flash>0&&flash<0.55){
     this.color.setHex(hpColor);
     this.blendColor.setHex(0xffffff);
     this.color.lerp(this.blendColor,Math.min(1,flash*1.4));
     hpColor=this.color.getHex();
    }
    segments+=this.segment(segments,barX,barY,barZ,width,pixel,0,barH,0,fraction,hpColor);
    if(flash>=0.55&&segments<maxSegments){
     // Pure white overlay across the bar fill on fresh damage (75ms snap).
     segments+=this.segment(segments,barX,barY,barZ,width,pixel,0,barH,0,fraction,0xffffff);
    }
    if(hpLoss>0&&fraction<1&&e.maxHealth>0&&segments<maxSegments){
     const chipEnd=Math.min(1,fraction+hpLoss/e.maxHealth);
     const chipColor=flash>0.15?0xfff1d6:0xffa852;
     segments+=this.segment(segments,barX,barY,barZ,width,pixel,0,barH,fraction,chipEnd,chipColor);
    }
   }
   const railY=baseH+1;
   if(armor>0&&segments<maxSegments){
    segments+=this.segment(segments,barX,barY,barZ,width,pixel,railY,3,0,armor,0x6fdcff);
    if(armorLoss>0&&(e.maxArmor??0)>0&&armor<1&&segments<maxSegments){
     segments+=this.segment(segments,barX,barY,barZ,width,pixel,railY,3,armor,Math.min(1,armor+armorLoss/e.maxArmor!),0xf4ffff);
    }
   }else if(armorBroken>0&&segments<maxSegments){
    // Shattered cyan-white ghost rail flash when plateBroken triggers.
    const ghostH=Math.max(1.5,3*(0.55+0.9*armorBroken));
    const ghostColor=armorBroken>0.55?0xffffff:0xbff6ff;
    const gap=0.04*(1-armorBroken);
    segments+=this.segment(segments,barX,barY,barZ,width,pixel,railY,ghostH,0,Math.max(0.05,0.48-gap),ghostColor);
    if(segments<maxSegments){
     segments+=this.segment(segments,barX,barY,barZ,width,pixel,railY,ghostH,Math.min(0.95,0.52+gap),1,ghostColor);
    }
   }
   for(let pip=0;pip<stacks;pip++){
    this.dummy.position.set(barX,barY,barZ).addScaledVector(this.up,(hasArmorRail?baseH+8:baseH+3)*pixel).addScaledVector(this.right,(pip-(stacks-1)/2)*6*pixel);
    this.dummy.scale.set(4*pixel,3*pixel,1);this.dummy.updateMatrix();this.pips.setMatrixAt(pipCount,this.dummy.matrix);this.pips.setColorAt(pipCount++,this.color.setHex(0x9be8fa));
   }
   for(let pip=0;pip<hits;pip++){
    this.dummy.position.set(barX,barY,barZ).addScaledVector(this.up,-8*pixel).addScaledVector(this.right,(pip-(hits-1)/2)*6*pixel);
    this.dummy.scale.set(4*pixel,3*pixel,1);this.dummy.updateMatrix();this.pips.setMatrixAt(pipCount,this.dummy.matrix);
    this.pips.setColorAt(pipCount++,this.color.setHex(0xffd99b));
   }
  }
  this.marks.flush();
  submitInstances(this.pips,pipCount);
  submitInstances(this.background,count);
  submitInstances(this.fill,segments);
 }
 dispose(){this.impacts.clear();this.marks.dispose();this.background.geometry.dispose();(this.background.material as T.Material).dispose();(this.fill.material as T.Material).dispose();(this.pips.material as T.Material).dispose();this.root.removeFromParent();}
}
