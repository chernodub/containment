import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {MapBuilder,MapLight} from './contract';
import {slidingDoor} from './door';
import {greybox,block,clay} from './greybox';
import {hatchGlow} from './hatches';
import {cameraSwivel,loadMapModel} from './model';

const U=32;
const LIGHT:MapLight={
 ambient:{sky:0xa7bad6,ground:0x455564,intensity:.80},
 key:{color:0xc9e7ff,intensity:1.75,from:[-8,17,-11]},
 fill:{color:0xbac7ef,intensity:.58,from:[10,8,7]},
 rim:{color:0x99dbf0,intensity:.66,from:[0,8,-11]},
 actors:.96,outside:0x070b16,
};

// Review blockout. Replace the masses with the packed map after layout approval.
export const transmissionChamber:MapBuilder=plan=>{
 const root=greybox(plan,['walls']);
 const wall=clay(0x546978),steel=clay(0x8699a2),dark=clay(0x253342),pale=clay(0xc0caca);
 const part=(shape:T.BufferGeometry,material:T.Material,x:number,y:number,z:number)=>{
  const mesh=new T.Mesh(shape,material);
  mesh.position.set(x,y,z);
  mesh.castShadow=mesh.receiveShadow=true;
  root.add(mesh);
  return mesh;
 };
 const run=(x:number,z:number,w:number,h:number,d:number,mat:T.Material,bottom=0,name='')=>
  block(root,mat,[[x/U,bottom,z/U,w/U,h,d/U]],name);

 // The round table lies flush, with no lip or painted objective underneath the native hold.
 const stage=new T.Shape();
 for(let i=0;i<64;i++){
  const t=2*Math.PI*i/64,x=plan.arena.x+228*Math.cos(t),y=plan.arena.y+228*Math.sin(t);
  const sill=x<740?528-(x-568)*32/172:496-(x-740)*164/60;
  const edge=Math.max(y,sill);
  if(!i)stage.moveTo(x/U,-edge/U);else stage.lineTo(x/U,-edge/U);
 }
 part(new T.ExtrudeGeometry(stage,{depth:.14,bevelEnabled:false}).rotateX(-Math.PI/2),clay(0x74808a),0,-.126,0);
 for(const [i,a] of plan.boundary.entries()){
  const b=plan.boundary[(i+1)%plan.boundary.length],dx=b.x-a.x,dz=b.y-a.y,len=Math.hypot(dx,dz);
  if((i>=2&&i<=4)||a.x===1136&&b.x===1136)continue;
  const h=dx>0?2.45:.73;
  const mesh=part(new T.BoxGeometry((len+6)/U,h+.62,.44),wall,
   (a.x+b.x)/64+dz/len*.22,(h-.62)/2,(a.y+b.y)/64-dx/len*.22);
  mesh.rotation.y=-Math.atan2(dz,dx);
 }
 for(const i of [2,3,4]){
  const a=plan.boundary[i],b=plan.boundary[i+1],dx=b.x-a.x,dz=b.y-a.y,len=Math.hypot(dx,dz);
  const x=(a.x+b.x)/64+dz/len*.185,z=(a.y+b.y)/64-dx/len*.185;
  const sill=part(new T.BoxGeometry((len+6)/U,1,.38),steel,x,-.24,z);
  sill.rotation.y=-Math.atan2(dz,dx);
  const glass=part(new T.BoxGeometry(len/U,8,.06),new T.MeshBasicMaterial({transparent:true,opacity:.018,color:0x72bbe1,depthWrite:false}),x,4.23,z);
  glass.rotation.y=sill.rotation.y;
  glass.userData.ragdollCollision=false;glass.castShadow=false;
 }
 for(const i of [2,5]){const a=plan.boundary[i];run(a.x,a.y-7,16,4.35,16,wall);}
 // Exterior pressure rib under the angled pane. The short arc of the hold
 // beyond the playable deck falls inside its volume, clear of the star field.
 const brace=new T.Shape([[694,499],[724,449],[763,393],[778,388],[739,495]]
  .map(([x,z])=>new T.Vector2(x/U,-z/U)));
 part(new T.ExtrudeGeometry(brace,{depth:1.04,bevelEnabled:false}).rotateX(-Math.PI/2),dark,0,-.87,0);
 const ready=loadMapModel(plan.id).then(model=>{root.add(model);});
 run(670,430,36,.66,166,dark,-6.24);
 run(670,430,10,.23,160,steel,-5.65);
 run(670,501,35,6.03,22,dark,-6.18);

 // Points well below the glass, beyond the cradle. No luminous plate edge.
 const stars:T.BufferGeometry[]=[];
 for(let i=0;i<650;i++){
  const f=(n:number)=>n-Math.floor(n);
  stars.push(new T.OctahedronGeometry(.018+.039*f(i*1.235)).translate(
   f(i*.618034)*70-16,-11-f(i*.72991)*4,f(i*.373657)*29-14));
 }
 const sky=part(mergeGeometries(stars),new T.MeshBasicMaterial({color:0xd9ecff,fog:false}),0,0,0);
 sky.castShadow=sky.receiveShadow=false;
 sky.userData.ragdollCollision=false;
 stars.forEach(g=>g.dispose());

 const [r]=plan.cover;
 const cx=r.x+r.width/2,cz=r.y+r.height-39;
 // A low toe plate keeps a running boot and the crawler's feet clear on the return.
 run(cx,r.y+r.height/2,r.width,.19,r.height,dark,-.1);
 run(cx,r.y+r.height/2+13,r.width-2,.39,r.height-28,dark,.04);
 run(r.x+35,cz,66,1.85,72,steel,.26);
 run(r.x+r.width-16,cz,28,1.94,68,wall,.23);
 const gland=(x:number,length:number,radius:number,mat:T.Material)=>
  part(new T.CylinderGeometry(radius,radius,length/U,24).rotateZ(Math.PI/2),mat,x/U,1.18,cz/U);
 gland(cx+15,70,.91,clay(0xe4a840));
 for(const x of [r.x+69,r.x+r.width-31]){
  gland(x,16,.967,dark);gland(x,6,1.055,pale);
 }
 run(r.x+32,cz+28,37,.28,23,pale,1.93);
 run(r.x+32,cz+34,29,.13,7,clay(0xffcc89,1),2.16);
 run(800,344,6,.16,22,steel,2.66);
 const eye=run(0,0,14,.32,13,dark,0,'eye');
 eye.position.set(800/U,2.4,353/U);
 eye.add(new T.Mesh(new T.BoxGeometry(.16,.15,.1).translate(0,.15,.22),new T.MeshBasicMaterial({color:0xffb644})));
 const swivel=cameraSwivel(root);

 // Inactive call stations on the window and at the diagnostic threshold.
 for(const x of [156,208,260,312])run(x,332,45,1.55,32,wall,2.32);
 for(const z of [490,638])run(1147,z,26,2.75,37,steel);
 run(1202,564,138,.42,115,wall,-.435);
 run(1142,536,12,2.7,56,steel,0,'door-left');
 run(1142,592,12,2.7,56,dark,0,'door-right');
 run(1136,494,21,.14,24,new T.MeshBasicMaterial(),2.69,'door-lamp');
 const door=slidingDoor(root,1.78,'z');
 const glow=hatchGlow(plan.hatches);
 glow.mesh.userData.ragdollCollision=false;
 root.add(glow.mesh);
 for(const h of plan.hatches)run(h.x,h.y,49,.16,49,dark,-.14);

 return {
  root,state:'ready',ready,light:LIGHT,
  lamps:[
   {x:(r.x+32)/U,y:2.55,z:(cz+37)/U,color:0xffc477,power:25,distance:4.7},
   {x:1127/U,y:2.7,z:500/U,color:0xb1e5ff,power:12,distance:5.6},
  ],
  sealedGates:{x:1141/U,z:564/U,yaw:Math.PI/2,halfWidth:55/U,depthScale:.46,timer:[1118/U,.027,500/U]},
  update({time,dt,incoming,reducedMotion,exitOpen,snapExit}){
   const eyeMoved=swivel(reducedMotion?-.38:-.38+.27*Math.sin(time*.58),snapExit);
   const doorMoved=door.update(dt,exitOpen,snapExit);
   glow.update(time,dt,incoming,reducedMotion);
   return doorMoved||eyeMoved;
  },
  dispose(){
   glow.dispose();
   const materials=new Set<T.Material>();
   root.traverse(o=>{
    if(o instanceof T.InstancedMesh)o.dispose();
    if(o instanceof T.Mesh){
     for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);
    }
   });
   materials.forEach(m=>m.dispose());
  },
 };
};
