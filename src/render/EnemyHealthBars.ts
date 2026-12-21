import type { ElitePowerSnapshot } from '../game/enemies/elitePowers';
import { EliteMarks } from './EliteMarks';
import { submitInstances } from './InstanceUploads';
import * as T from 'three';
export type HealthBarStatus={chilled?:boolean;chillStacks?:number;burning?:boolean;poisoned?:boolean;frozen?:boolean;shocked?:boolean};
export type HealthBarEntry={x:number;z:number;height:number;health:number;maxHealth:number;elite?:boolean;power?:ElitePowerSnapshot;protected?:boolean;armor?:number;maxArmor?:number;loss?:number;hits?:number;status?:HealthBarStatus};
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
/** Instanced health and status pips at a constant pixel size. */
export class EnemyHealthBars{
 readonly root=new T.Group();private background:T.InstancedMesh;private fill:T.InstancedMesh;private pips:T.InstancedMesh;private up=new T.Vector3();private dummy=new T.Object3D();private right=new T.Vector3();private cameraPoint=new T.Vector3();private color=new T.Color();
 private readonly marks:EliteMarks;
 constructor(private capacity=128){
  this.marks=new EliteMarks(capacity);
  this.root.add(this.marks.mesh);
  const shape=new T.PlaneGeometry(1,1);this.background=new T.InstancedMesh(shape,new T.MeshBasicMaterial({color:0x071110,depthWrite:false,depthTest:false,toneMapped:false}),capacity);
  this.fill=new T.InstancedMesh(shape,new T.MeshBasicMaterial({depthWrite:false,depthTest:false,toneMapped:false}),capacity*3);
  this.pips=new T.InstancedMesh(shape,new T.MeshBasicMaterial({depthWrite:false,depthTest:false,toneMapped:false}),capacity*8);
  this.pips.renderOrder=1002;this.pips.setColorAt(0,new T.Color(0x9be8fa));
  this.background.renderOrder=1000;this.fill.renderOrder=1001;this.fill.setColorAt(0,new T.Color(0xbcd5b2));
  for(const mesh of [this.background,this.fill,this.pips]){mesh.frustumCulled=false;mesh.count=0;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);this.root.add(mesh);}
 }
 /** Rails and the trailing chip share one draw. Bounds are fractions of the same bar. */
 private segment(index:number,e:HealthBarEntry,width:number,pixel:number,y:number,h:number,start:number,end:number,color:number){
  this.dummy.position.set(e.x,e.height+.24,e.z).addScaledVector(this.up,y*pixel).addScaledVector(this.right,width*(start+end-1)*.5);
  this.dummy.scale.set(width*(end-start),h*pixel,1);this.dummy.updateMatrix();
  this.fill.setMatrixAt(index,this.dummy.matrix);this.fill.setColorAt(index,this.color.setHex(color));
 }
 update(entries:HealthBarEntry[],camera:T.OrthographicCamera|T.PerspectiveCamera,viewportHeight:number,hidden=false){
  this.root.visible=!hidden;const perspective=camera instanceof T.PerspectiveCamera,view=perspective?2*Math.tan(T.MathUtils.degToRad(camera.fov/2)):camera.top-camera.bottom,perPixel=view/(Math.max(1,viewportHeight)*camera.zoom);this.right.set(1,0,0).applyQuaternion(camera.quaternion);this.up.set(0,1,0).applyQuaternion(camera.quaternion);let count=0,pipCount=0,segments=0;
  for(const e of entries){const fraction=healthFraction(e.health,e.maxHealth);const stacks=Math.min(3,e.status?.chillStacks??0),hits=Math.min(5,e.hits??0);
   const armor=healthFraction(e.armor??0,e.maxArmor??0),loss=e.loss??0;
   if(hidden||fraction<=0||(!hits&&!stacks&&!e.elite&&!e.power&&!e.protected&&fraction>=1&&(!e.maxArmor||armor>=1))||count>=this.capacity)continue;
   // Camera-space depth, rather than distance to the camera, preserves pixel
   // size for actors both off-axis and at different positions along the deck.
   const depth=perspective?-this.cameraPoint.set(e.x,e.height+.24,e.z).applyMatrix4(camera.matrixWorldInverse).z:1;if(depth<=0)continue;const pixel=perPixel*depth,width=(e.elite?44:36)*pixel;
   this.dummy.quaternion.copy(camera.quaternion);
   this.dummy.position.set(e.x,e.height+.24,e.z).addScaledVector(this.up,armor?2.5*pixel:0);
   this.dummy.scale.set(width+6*pixel,(armor?14:9)*pixel,1);this.dummy.updateMatrix();this.background.setMatrixAt(count++,this.dummy.matrix);
   const mark=e.protected?'shield':e.power?.id;
   if(mark){
    this.dummy.position.addScaledVector(this.right,-width*.5-14*pixel);
    this.dummy.scale.set(22*pixel,22*pixel,1);
    this.dummy.updateMatrix();
    this.marks.add(this.dummy.matrix,mark,mark==='shield'||e.power?.phase==='warning'||e.power?.phase==='active');
   }
   this.segment(segments++,e,width,pixel,0,5,0,fraction,healthBarColor(e,fraction));
   if(armor)this.segment(segments++,e,width,pixel,6,3,0,armor,0x6fdcff);
   if(loss>0&&fraction<1)this.segment(segments++,e,width,pixel,0,5,fraction,Math.min(1,fraction+loss/e.maxHealth),0xff964a);
   if(loss<0&&armor>0&&armor<1)this.segment(segments++,e,width,pixel,6,3,armor,Math.min(1,armor-loss/e.maxArmor!),0xf4ffff);
   for(let pip=0;pip<stacks;pip++){
    this.dummy.position.set(e.x,e.height+.24,e.z).addScaledVector(this.up,(armor?13:8)*pixel).addScaledVector(this.right,(pip-(stacks-1)/2)*6*pixel);
    this.dummy.scale.set(4*pixel,3*pixel,1);this.dummy.updateMatrix();this.pips.setMatrixAt(pipCount,this.dummy.matrix);this.pips.setColorAt(pipCount++,this.color.setHex(0x9be8fa));
   }
   for(let pip=0;pip<hits;pip++){
    this.dummy.position.set(e.x,e.height+.24,e.z).addScaledVector(this.up,-8*pixel).addScaledVector(this.right,(pip-(hits-1)/2)*6*pixel);
    this.dummy.scale.set(4*pixel,3*pixel,1);this.dummy.updateMatrix();this.pips.setMatrixAt(pipCount,this.dummy.matrix);
    this.pips.setColorAt(pipCount++,this.color.setHex(0xffd99b));
   }
  }
  this.marks.flush();
  submitInstances(this.pips,pipCount);
  submitInstances(this.background,count);
  submitInstances(this.fill,segments);
 }
 dispose(){this.marks.dispose();this.background.geometry.dispose();(this.background.material as T.Material).dispose();(this.fill.material as T.Material).dispose();(this.pips.material as T.Material).dispose();this.root.removeFromParent();}
}
