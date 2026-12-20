import * as T from 'three';
import type {MapBuilder} from './contract';
import {block,clay,greybox} from './greybox';
import {hatchGlow} from './hatches';
import {slidingDoor} from './door';

const U=32;

/** Working volumes for the two faces of the mill and the opposing bench returns. */
export const infestedWorkshop:MapBuilder=plan=>{
 const root=greybox(plan,['walls']);
 const iron=clay(0x314654),frame=clay(0x447774),lip=clay(0xb9c6c3);
 const shape=(material:T.Material,x:number,z:number,w:number,d:number,h:number,bottom=0,name='')=>
  block(root,material,[[x/U,bottom,z/U,w/U,h,d/U]],name);
 const wall=clay(0x667984);
 const run=(x:number,z:number,xx:number,zz:number)=>{
  const length=Math.hypot(xx-x,zz-z);
  const piece=shape(wall,0,-5,length+1,10,xx>x?2.45:.52);
  piece.rotation.y=-Math.atan2(zz-z,xx-x);
  piece.position.set((x+xx)/64,0,(z+zz)/64);
 };
 plan.boundary.forEach(({x,y},i)=>{
  const b=plan.boundary[(i+1)%plan.boundary.length];
  if(y===70&&b.y===70){
   run(x,y,362,y);run(478,y,b.x,b.y);
  }else if(x===1280&&b.x===1280){
   run(x,y,x,522);run(x,622,x,b.y);
  }else run(x,y,b.x,b.y);
 });
 // Car centre and south-facing grille translated from the stop above.
 shape(iron,420,5.5,129,139,.19,-.18);
 shape(lip,420,70,130,11,.05,-.028);
 for(const x of [362,478])shape(frame,x,16,16,115,2.4);
 shape(frame,420,-56,124,12,2.48);
 shape(lip,420,70,130,10,.21,2.31);
 for(const [x,z] of [[400,-14],[440,26]])shape(iron,x,z,5,5,4.4);
 // Maximum silhouettes. The low aprons keep the north lip of each cell playable.
 plan.cover.forEach(({x,y,width,height},i)=>{
  const c=x+width/2;
  shape(iron,c,y+height/2,width,height,.22);
  shape(i===0?frame:wall,c,y+height/2+11,width-8,height-22,.56,.20);
 });
 shape(frame,597,292,190,32,1.74,.74);
 shape(iron,597,344,198,72,.19,.75);
 shape(lip,597,306,154,14,.22,2.31);
 const resin=clay(0xb9cd73);
 for(const x of [548,646]){
  const stock=x===548?lip:resin;
  shape(iron,x,316,14,18,1.35,1.11);
  shape(stock,x,327,68,24,.21,.92);
  for(const dx of [-25,25])shape(stock,x+dx,355,18,36,.21,.92);
 }
 shape(iron,1298,572,48,100,.18,-.17);
 for(const dir of [-1,1])shape(frame,1282,572+dir*25,8,50,2.55,0,dir<0?'door-left':'door-right');
 const door=slidingDoor(root,52/U,'z');
 for(const {x,y} of plan.hatches)shape(iron,x,y,54,46,.04,-.03);
 const glow=hatchGlow(plan.hatches);
 glow.mesh.userData.ragdollCollision=false;
 root.add(glow.mesh);
 return {
  root,state:'ready',ready:Promise.resolve(),
  light:{
   ambient:{sky:0xdaefff,ground:0x90969c,intensity:1.04},
   key:{color:0xfff0d7,intensity:1.84,from:[-8,16,6]},
   fill:{color:0x99d5df,intensity:.86,from:[10,9,7]},
   rim:{color:0x98cce0,intensity:.75,from:[0,8,-11]},
   actors:.98,outside:0x0d1822,
  },
  lamps:[
   {x:597/U,y:2.46,z:356/U,color:0xffe6bc,power:25,distance:3.88},
   {x:1260/U,y:2.35,z:572/U,color:0xa5dcc7,power:22,distance:3.7},
  ],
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
