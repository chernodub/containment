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
  box(dark,-80,376+side*68,176,20,-.26,side<0?2.35:.63);
  box(violet,20,376+side*64,7,10,.08,side<0?2.35:.5);
 }
 const lens=box(new T.MeshBasicMaterial(),609,31,24,13,2.56,.16,'door-lamp');
 const original=lens.material;
 const door=slidingDoor(root,58/U);
 original.dispose();
 lens.userData.ragdollCollision=false;

 const [desk,seat,isolator]=plan.cover;
 const cx=desk.x+desk.width/2,cz=desk.y+desk.height/2;
 // The back steps up toward the switches. Walking feet stay above its silhouette.
 box(dark,cx,cz,desk.width,desk.height,0,.26);
 box(dark,cx,cz+4,desk.width-1,desk.height-9,.24,.31);
 box(fabric,cx,cz+8,desk.width-2,desk.height-18,.53,.27);
 // Low open hood behind the two cylinders, with a work light across its lip.
 for(const side of [-1,1]){
  box(dark,cx+side*82,cz-5,6,6,.78,.36);
  const x=cx+5+side*39;
  disk(dark,x,cz+9,15.5,.78,.09);
  disk(ivory,x,cz+9,13.8,.85,.10);
  disk(recess,x,cz+9,10,.94,.04);
  for(const s of [-1,1])box(steel,x+s*6.6,cz+9,5,14,.96,.095);
  disk(recess,x,cz+6,5.6,.975,.1);
 }
 box(dark,cx,cz-5,170,5,1.08,.105);
 box(white,cx,cz-2,56,3,1.065,.09);
 box(brass,cx-34,cz+9,8,9,1.04,.36);
 box(brass,cx-34,cz+9,38,10,1.34,.24);
 box(brass,cx-34,cz+16,9,16,1.3,.24);
 box(white,cx+63,cz+13,4,18,.79,.055);
 const sx=seat.x+seat.width/2,sz=seat.y+seat.height/2;
 box(dark,sx,sz,seat.width,seat.height,0,.48);
 box(fabric,sx,sz,seat.width-2,seat.height-3,.46,.17);
 box(fabric,sx,sz+12,seat.width-4,6,.55,.92);
 for(const side of [-1,1])box(ivory,sx+side*11,sz,4,22,.54,.27);
 const ix=isolator.x+isolator.width/2,iz=isolator.y+isolator.height/2;
 box(dark,ix,iz,isolator.width,isolator.height,0,.28);
 box(dark,ix,iz+6,isolator.width-2,isolator.height-14,.26,.39);
 box(steel,ix,iz+15,isolator.width-6,isolator.height-36,.63,.54);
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
   {x:cx/U,y:1.88,z:(cz+4)/U,color:0xffe6be,power:4.6,distance:4.3},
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
