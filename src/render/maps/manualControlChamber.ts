import * as T from 'three';
import type {MapBuilder} from './contract';
import {block,clay,greybox} from './greybox';
import {loadMapModel} from './model';
import {slidingDoor} from './door';
import {hatchGlow} from './hatches';

const U=32;

/** Review blockout. Only the door moves. The authorization is still outstanding. */
export const manualControlChamber:MapBuilder=plan=>{
 const root=greybox(plan,['walls']);
 const steel=clay(0x788791),dark=clay(0x293443),ivory=clay(0xcecebf);
 const black=clay(0x0b121a);
 const violet=clay(0xb7aeff,.62);
 const box=(material:T.Material,x:number,z:number,w:number,d:number,y:number,h:number,name='')=>
  block(root,material,[[x/U,y,z/U,w/U,h,d/U]],name);
 // Low cut walls at the south and the return. Stand-ins for the two lock passages.
 for(const [i,a] of plan.boundary.entries()){
  const b=plan.boundary[(i+1)%plan.boundary.length],dx=b.x-a.x,dz=b.y-a.y;
  if(a.y===42&&b.y===42||a.x===26&&b.x===26)continue;
  const length=Math.hypot(dx,dz),h=dx>0?2.45:.51;
  const wall=new T.Mesh(new T.BoxGeometry((length+8)/U,h,12/U),steel);
  wall.position.set(((a.x+b.x)/2+dz/length*6)/U,h/2,((a.y+b.y)/2-dx/length*6)/U);
  wall.rotation.y=-Math.atan2(dz,dx);
  wall.castShadow=wall.receiveShadow=true;
  root.add(wall);
 }
 box(dark,532,-60,118,205,-.52,.51);
 box(dark,-61,376,174,116,-.52,.51);
 for(const side of [-1,1]){
  box(steel,532+side*68,-51,24,183,-.3,2.9);
  box(steel,532+side*100,28,88,28,0,2.58);
  box(ivory,532+side*28,31,55,13,0,2.25,side<0?'door-left':'door-right');
  box(violet,532+side*61,43,6,6,.1,2.2);
  box(steel,13,376+side*83,26,54,0,side<0?2.4:.52);
  box(dark,-80,376+side*68,176,20,-.26,side<0?2.35:.63);
  box(violet,20,376+side*64,7,10,.08,side<0?2.35:.5);
 }
 const lens=box(new T.MeshBasicMaterial(),609,31,24,13,2.56,.16,'door-lamp');
 const original=lens.material;
 const door=slidingDoor(root,58/U);
 original.dispose();
 lens.userData.ragdollCollision=false;

 const ready=loadMapModel(plan.id).then(model=>{
  model.traverse(o=>{
   if(o instanceof T.Mesh&&o.material.name==='glow')o.userData.ragdollCollision=false;
  });
  root.add(model);
 });
 const [desk,,isolator]=plan.cover;
 const cx=desk.x+desk.width/2,cz=desk.y+desk.height/2;
 const ix=isolator.x+isolator.width/2,iz=isolator.y+isolator.height/2;
 box(dark,ix,iz,isolator.width,isolator.height,0,.28);
 box(dark,ix,iz+6,isolator.width-2,isolator.height-14,.26,.39);
 box(steel,ix,iz+15,isolator.width-6,isolator.height-36,.63,.54);
 for(const h of plan.hatches)box(black,h.x,h.y,44,36,-.05,.07);
 const glow=hatchGlow(plan.hatches);
 glow.mesh.userData.ragdollCollision=false;
 root.add(glow.mesh);
 return {
  root,state:'ready',ready,lowRecoveryGuard:true,
  light:{
   ambient:{sky:0xe9efff,ground:0x9389a5,intensity:.78},
   key:{color:0xfff0d7,intensity:1.75,from:[-8,16,9]},
   fill:{color:0xacc5eb,intensity:.66,from:[10,8,6]},
   rim:{color:0xc2b1ff,intensity:1.05,from:[0,8,-11]},
   actors:.98,outside:0x0d1523,
   washes:[{x:cx/U,z:(cz+27)/U,width:4.2,depth:2.4,soft:3.3,color:0xffdea1,strength:.43}],
  },
  lamps:[
   {x:363/U,y:1.69,z:357/U,color:0xffe6be,power:4.6,distance:4.3},
   {x:532/U,y:2.4,z:52/U,color:0xb8a5ff,power:22,distance:3.7},
  ],
  sealedGates:{x:532/U,z:41/U,yaw:0,halfWidth:56/U,depthScale:.25,timer:[606/U,.047,84/U]},
  update({time,dt,incoming,reducedMotion,exitOpen,snapExit}){
   glow.update(time,dt,incoming,reducedMotion);
   return door.update(dt,exitOpen,snapExit);
  },
  dispose(){
   glow.dispose();
   const materials=new Set<T.Material>();
   root.traverse(o=>{
    if(o instanceof T.InstancedMesh)o.dispose();
    if(o instanceof T.Mesh)materials.add(o.material);
   });
   materials.forEach(m=>m.dispose());
  },
 };
};
