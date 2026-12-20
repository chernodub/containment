import * as T from 'three';
import type {MapBuilder} from './contract';
import {block,clay,greybox} from './greybox';
import {slidingDoor} from './door';
import {hatchGlow} from './hatches';

const U=32;

/** Review blockout. Only the door moves. The authorization is still outstanding. */
export const manualControlChamber:MapBuilder=plan=>{
 const root=greybox(plan,['walls']);
 const steel=clay(0x788791),dark=clay(0x293443),ivory=clay(0xcecebf);
 const black=clay(0x0b121a),brass=clay(0xe88724),white=clay(0xfff9d5,1.05);
 const recess=new T.MeshBasicMaterial({color:0x100e13});
 const violet=clay(0xb7aeff,.62),fabric=clay(0x395967);
 const box=(material:T.Material,x:number,z:number,w:number,d:number,y:number,h:number,name='')=>
  block(root,material,[[x/U,y,z/U,w/U,h,d/U]],name);
 const disk=(material:T.Material,x:number,z:number,r:number,y:number,h:number)=>{
  const mesh=new T.Mesh(new T.CylinderGeometry(r/U,r/U,h,24),material);
  mesh.position.set(x/U,y+h/2,z/U);
  mesh.castShadow=mesh.receiveShadow=true;
  root.add(mesh);
 };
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
  box(dark,-80,376+side*66,176,20,-.26,side<0?2.35:.63);
  box(violet,20,376+side*64,7,10,.08,side<0?2.35:.5);
 }
 const lens=box(new T.MeshBasicMaterial(),609,31,24,13,2.56,.16,'door-lamp');
 const original=lens.material;
 const door=slidingDoor(root,58/U);
 original.dispose();
 lens.userData.ragdollCollision=false;

 const [desk,seat,isolator]=plan.cover;
 const cx=desk.x+desk.width/2,cz=desk.y+desk.height/2;
 box(dark,cx,cz,desk.width,desk.height,0,.91);
 box(fabric,cx,cz,desk.width-2,desk.height-2,.89,.16);
 // The hood's open frame is behind both stops. Keep the centre clear for the lamp.
 for(const side of [-1,1]){
  box(dark,cx+side*82,cz-16,6,8,1,.86);
  const x=cx+side*48;
  disk(dark,x,cz+5,20,1.03,.095);
  disk(ivory,x,cz+5,16,1.115,.11);
  disk(recess,x,cz+5,12,1.21,.04);
  for(const s of [-1,1])box(steel,x+s*7,cz+5,6,15,1.22,.1);
  disk(recess,x,cz+2,6,1.245,.09);
 }
 box(dark,cx,cz-16,170,7,1.8,.12);
 box(white,cx,cz-12,56,4,1.78,.1);
 box(brass,cx-48,cz+5,8,9,1.28,.64);
 box(brass,cx-48,cz+5,38,10,1.84,.24);
 box(brass,cx-48,cz+13,9,20,1.77,.26);
 box(white,cx+70,cz+12,4,18,1.04,.04);
 const sx=seat.x+seat.width/2,sz=seat.y+seat.height/2;
 box(dark,sx,sz,seat.width,seat.height,0,.48);
 box(fabric,sx,sz,seat.width-2,seat.height-3,.46,.17);
 box(fabric,sx+3,sz+12,seat.width-4,6,.55,.92);
 for(const side of [-1,1])box(ivory,sx+side*13,sz,4,22,.55,.26);
 const ix=isolator.x+isolator.width/2,iz=isolator.y+isolator.height/2;
 box(dark,ix,iz,isolator.width,isolator.height,0,.82);
 box(steel,ix,iz,isolator.width-6,isolator.height-6,.8,.42);
 for(const h of plan.hatches)box(black,h.x,h.y,44,36,-.05,.07);
 const glow=hatchGlow(plan.hatches);
 glow.mesh.userData.ragdollCollision=false;
 root.add(glow.mesh);
 return {
  root,state:'ready',ready:Promise.resolve(),
  light:{
   ambient:{sky:0xe9efff,ground:0x9389a5,intensity:.78},
   key:{color:0xfff0d7,intensity:1.75,from:[-8,16,9]},
   fill:{color:0xacc5eb,intensity:.66,from:[10,8,6]},
   rim:{color:0xc2b1ff,intensity:1.05,from:[0,8,-11]},
   actors:.98,outside:0x0d1523,
   washes:[{x:cx/U,z:(cz+27)/U,width:4.2,depth:2.4,soft:3.3,color:0xffdea1,strength:.43}],
  },
  lamps:[
   {x:cx/U,y:2.48,z:(cz+4)/U,color:0xffe6be,power:9,distance:4.3},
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
