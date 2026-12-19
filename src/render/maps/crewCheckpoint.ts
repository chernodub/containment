import * as T from 'three';
import type {MapBuilder} from './contract';
import {block,clay,greybox} from './greybox';
import {checkpointCover} from './checkpointCover';
import {slidingDoor} from './door';
import {hatchGlow} from './hatches';

import {loadMapModel,shine} from './model';
import {fallenFlood} from './checkpointLight';
import {coldVapour} from './vapour';

const U=32;

export const crewCheckpoint:MapBuilder=plan=>{
 const root=greybox(plan,['walls']);
 const floor=root.getObjectByName('floor') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>;
 floor.material.color.setHex(0x596f81);
 checkpointCover(root,plan);

 const wall=clay(0x728292),iron=clay(0x354350),lip=clay(0xb1bec3),dark=clay(0x090d14);
 const gateX=1264/U,gateZ=plan.exit.y/U;
 // Follow the clockwise hull outside the collision line. Leave a full three metres clear.
 function run(x:number,z:number,endX:number,endZ:number,height:number){
  const dx=endX-x,dz=endZ-z;
  const mesh=block(root,wall,[[0,0,-.15,Math.hypot(dx,dz)+.28,height,.3]],'walls');
  mesh.rotation.y=-Math.atan2(dz,dx);
  mesh.position.set((x+endX)/2,0,(z+endZ)/2);
 }
 const edges=plan.boundary;
 edges.forEach((a,i)=>{
  const b=edges[(i+1)%edges.length],prev=edges[(i+edges.length-1)%edges.length],next=edges[(i+2)%edges.length];
  if(a.y===304&&b.y===304)return;
  if(a.x/U===gateX&&b.x===a.x){
   run(gateX,a.y/U,gateX,gateZ-1.64,1.1);
   run(gateX,gateZ+1.64,gateX,b.y/U,1.1);
  }else{
   const tall=b.x>a.x||(a.x===b.x&&prev.x<a.x&&next.x>b.x);
   run(a.x/U,a.y/U,b.x/U,b.y/U,tall?3.6:1.1);
  }
 });
 block(root,iron,[[gateX+.55,-.25,gateZ,1.2,.24,3]],'threshold');
 for(const side of [-1,1]){
  block(root,lip,[[gateX+.14,0,gateZ+side*1.68,.74,2.4,.36]],'jamb');
  block(root,iron,[[gateX+.14,0,gateZ+side*.75,.25,2.15,1.49]],side<0?'door-left':'door-right');
 }
 const lens=new T.MeshBasicMaterial();
 block(root,lens,[[gateX+.14,2.39,gateZ-1.68,.58,.08,.23]],'door-lamp');
 const exit=slidingDoor(root,1.55,'z');
 lens.dispose(); // slidingDoor owns a clone on the mesh.
 block(root,lip,[[614/U,1.09,922/U+.15,3.8,.07,.27],[614/U,0,922/U-.46,3.8,.02,.15]],'entry');

 for(const h of plan.hatches){
  if(h.name==='plenum drop')continue;
  const x=h.x/U,z=h.y/U;
  block(root,dark,[[x,0,z,1.42,.022,1.16]],'hatch');
  block(root,iron,[-1,1].map(s=>[x+s*.71,0,z,.1,.047,1.22]));
 }
 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  shine(model,'fallen-lens',3.3);
 });
 const dust=coldVapour([{from:[25.69,2.9,9.55],to:[26.9,.05,12],width:.65,count:14,seconds:4.7}],0xa0cedf,.13);
 root.add(fallenFlood(),dust.mesh);
 const glow=hatchGlow(plan.hatches);
 root.add(glow.mesh);
 return {
  root,state:'ready',ready,
  light:{
   ambient:{sky:0x9bbdd4,ground:0x485363,intensity:1.2},
   key:{color:0xe4f1ff,intensity:1.65,from:[-8,16,-7]},
   fill:{color:0x91bcd5,intensity:.95,from:[7,10,12]},
   rim:{color:0x99deff,intensity:.55,from:[6,6,-10]},
   actors:.88,outside:0x050910,
   washes:[{x:852/U,z:563/U,width:3.5,depth:1.8,soft:2,color:0xe6f4ff,strength:.63}],
  },
  lamps:[
   {x:840/U,y:.6,z:533/U,color:0xf9fcff,power:6.5,distance:2.6},
   {x:822/U,y:3,z:364/U,color:0x95dfff,power:51,distance:4.8},
   {x:1200/U,y:3,z:gateZ,color:0xb8e6ff,power:58,distance:4.8},
  ],
  update({time,dt,incoming,reducedMotion,exitOpen,snapExit}){
   exit.update(dt,exitOpen,snapExit);
   dust.update(reducedMotion?0:time);
   glow.update(time,dt,incoming,reducedMotion);
  },
  dispose(){
   glow.dispose();
   dust.dispose();
   const materials=new Set<T.Material>();
   root.traverse(object=>{
    if(object instanceof T.InstancedMesh)object.dispose();
    if(object instanceof T.Mesh){
     for(const m of Array.isArray(object.material)?object.material:[object.material])materials.add(m);
    }
   });
   materials.forEach(m=>m.dispose());
  },
 };
};
