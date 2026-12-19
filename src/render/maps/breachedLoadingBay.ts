import * as T from 'three';
import type {MapBuilder,MapLight} from './contract';
import {block,clay,greybox} from './greybox';
import {loadMapModel,shine} from './model';
import {slidingDoor} from './door';
import {hatchGlow} from './hatches';

const U=32;
const LIGHT:MapLight={
 ambient:{sky:0xb1b6cf,ground:0x48566a,intensity:1.04},
 key:{color:0xc9e7ff,intensity:2.17,from:[-8,17,-11]},
 fill:{color:0xcac1ef,intensity:.68,from:[10,8,7]},
 rim:{color:0xa9d2ec,intensity:.56,from:[0,8,-11]},
 actors:.96,outside:0x080c13,
 washes:[
  {x:1340/U,z:374/U,width:4,depth:3,soft:5,color:0xffae57,strength:1.84},
  {x:930/U,z:380/U,width:5,depth:2,soft:3,color:0xa397ed,strength:.94},
 ],
};

/** Study of the two inboard returns and the sight line along the collar. */
export const breachedLoadingBay:MapBuilder=plan=>{
 const root=greybox(plan,['walls']);
 const iron=clay(0x354459),edge=clay(0x8795a1),recess=clay(0x121725);
 const warm=clay(0xc89764),cold=clay(0x9abbce);
 const box=(material:T.Material,x:number,z:number,y:number,w:number,d:number,h:number,name='')=>
  block(root,material,[[x/U,y/U,z/U,w/U,h/U,d/U]],name);

 const points=plan.boundary;
 points.forEach((a,i)=>{
  const b=points[(i+1)%points.length];
  if(a.x>=736&&a.x<1120&&b.x<=1120&&a.y<=380)return; // Glazing and transfer.
  if(a.x===28&&b.x===28||a.x===1484&&b.x===1484)return;
  const dx=b.x-a.x,dz=b.y-a.y,len=Math.hypot(dx,dz);
  const height=dx>0?77:dx<0?22:47;
  const wall=box(iron,0,0,-12,len+10,18,height+12);
  wall.rotation.y=-Math.atan2(dz,dx);
  wall.position.set(((a.x+b.x)/2+9*dz/len)/U,0,((a.y+b.y)/2-9*dx/len)/U);
 });
 let graft:T.MeshBasicMaterial|undefined;
 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  shine(model,'graft',1);
  shine(model,'stars',2.4);
  model.getObjectByName('graft')?.traverse(o=>{
   if(o instanceof T.Mesh&&o.material.name==='glow')graft=o.material;
  });
 });

 // One pressure lock at either end. Leave the far deck visible past the leaves.
 for(const west of [true,false]){
  const x=west?28:1484,y=west?plan.exit.y:312,out=west?-1:1;
  box(iron,x+out*84,y,-14,170,170,13);
  for(const s of [-1,1]){
   box(iron,x+out*80,y+s*92,-6,164,50,59);
   box(edge,x+out*17,y+s*89,-5,40,52,83);
   box(west?cold:warm,x+out*10,y+s*32,-3,18,64,69,west?(s<0?'door-left':'door-right'):'');
  }
 }
 const lens=new T.MeshBasicMaterial();
 box(lens,30,225,77,12,22,6,'door-lamp');
 const exit=slidingDoor(root,1.1,'z');
 lens.dispose();

 const [clamp]=plan.cover;
 for(const r of plan.cover){
  const x=r.x+r.width/2,z=r.y+r.height/2;
  box(iron,x,z,-3,r.width,r.height,15);
  if(r===clamp){
   for(const s of [-1,1])box(warm,x+s*42,z+10,10,32,54,27);
   box(edge,x,z+8,8,68,31,20);
  }else{
   box(edge,x,z+9,10,r.width-12,r.height-30,23);
   box(cold,x-50,z+20,29,60,55,26);
   box(iron,x+32,z+11,31,76,45,11);
  }
 }
 for(const h of plan.hatches){
  const horizontal=h.faces==='north'||h.faces==='south';
  box(recess,h.x,h.y,-1,horizontal?68:40,horizontal?40:68,2);
 }
 const glow=hatchGlow(plan.hatches);
 root.add(glow.mesh);
 return {
  root,state:'ready',ready,light:LIGHT,
  lamps:[
   {x:46/U,y:2.9,z:268/U,color:0x92e5ff,power:33,distance:4.5},
   {x:1440/U,y:3,z:300/U,color:0xffad5d,power:32,distance:4.7},
  ],
  update({time,dt,incoming,reducedMotion,exitOpen,snapExit}){
   graft?.color.setScalar(reducedMotion?1.6:1.6+.58*Math.sin(time*1.73));
   exit.update(dt,exitOpen,snapExit);
   glow.update(time,dt,incoming,reducedMotion);
  },
  dispose(){
   glow.dispose();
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
