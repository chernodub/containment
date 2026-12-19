import * as T from 'three';
import type {MapBuilder,MapLight} from './contract';
import {slidingDoor} from './door';
import {loadMapModel,shine} from './model';
import {hatchGlow} from './hatches';
import {lightCeiling} from './light';

const U=32;
const LIGHT:MapLight={
 ambient:{sky:0x9caec6,ground:0x385373,intensity:1.04},
 key:{color:0xffcc89,intensity:2.22,from:[-10,15,-8]},
 fill:{color:0x98b8d7,intensity:.78,from:[11,10,8]},
 rim:{color:0xb9e8ef,intensity:.49,from:[2,8,-11]},
 actors:.92,outside:0x090f19,
 washes:[
  {x:524/U,z:476/U,width:3.85,depth:3.65,soft:2.4,color:0xbbdeff,strength:.94},
  {x:882/U,z:882/U,width:3.4,depth:4.15,soft:3.8,color:0xffb665,strength:1.37},
 ],
};

export const freightHold:MapBuilder=plan=>{
 const root=new T.Group();
 root.name='map-'+plan.id;
 let exit:ReturnType<typeof slidingDoor>|undefined;
 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  shine(model,'eye',2.4);
  exit=slidingDoor(model,1.65,'z');
 });
 const glow=hatchGlow(plan.hatches);
 root.add(glow.mesh);
 // The gantry stops short of the west pressure lock.
 root.add(lightCeiling(LIGHT,plan.width/U,plan.height/U,[[5.6,4.54,32.36,22.64,4.13]]));
 return {
  root,state:'ready',ready,light:LIGHT,
  lamps:[
   {x:891/U,y:3.98,z:704/U,color:0xd9efff,power:21,distance:4.5},
   {x:275/U,y:3.56,z:99/U,color:0xffe7be,power:31,distance:5.48},
   {x:45/U,y:2.85,z:431/U,color:0xc2e3ff,power:26,distance:4.5},
   {x:797/U,y:3.53,z:53/U,color:0xffac52,power:64,distance:5.5},
  ],
  update({time,dt,incoming,reducedMotion,exitOpen,snapExit}){
   exit?.update(dt,exitOpen,snapExit);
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
