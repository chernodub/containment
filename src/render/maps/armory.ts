import * as T from 'three';
import type {MapBuilder,MapLight} from './contract';
import {lightCeiling} from './light';
import {slidingDoor} from './door';
import {hatchGlow} from './hatches';
import {loadMapModel,shine} from './model';
import {coldVapour} from './vapour';

const U=32;
const LIGHT:MapLight={
 ambient:{sky:0x93abc3,ground:0x374658,intensity:1.16},
 key:{color:0xe4f2ff,intensity:2.08,from:[-6,20,-5]},
 fill:{color:0x7d9bb8,intensity:.75,from:[11,10,8]},
 rim:{color:0x93d1ed,intensity:.38,from:[2,8,-11]},
 actors:.92,outside:0x070d15,
 washes:[
  {x:445/U,z:428/U,width:2.55,depth:1.24,soft:2.23,color:0xffcf93,strength:1.45},
  {x:766/U,z:33/U,width:2.95,depth:1.85,soft:2.65,color:0xffe6c6,strength:1.17},
 ],
};

export const armory:MapBuilder=plan=>{
 const root=new T.Group();
 root.name='map-'+plan.id;
 let exit:ReturnType<typeof slidingDoor>|undefined;
 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  shine(model,'rack-lenses',2.6);
  exit=slidingDoor(model,1.55);
 });

 // A broken ram vents at the inner release. The trapped indexer stays still.
 const leak=coldVapour([{from:[162/U,2.08,311/U],to:[190/U,.08,292/U],width:.29,count:11,seconds:3.8}],0xb7d8e2,.085);
 const glow=hatchGlow(plan.hatches);
 // Let the steel trays support fallen bodies all the way to the rails.
 glow.mesh.userData.ragdollCollision=false;
 root.add(leak.mesh,glow.mesh);
 root.add(lightCeiling(LIGHT,plan.width/U,plan.height/U,[[3.74,3.21,34.59,19.5,3.36]]));
 return {
  root,state:'ready',ready,light:LIGHT,
  lamps:[
   // Low keeps both warm work lamps, over the fork and the last carrier.
   {x:412/U,y:1.53,z:409/U,color:0xffad59,power:39,distance:2.44},
   {x:481/U,y:1.85,z:442/U,color:0xffbd76,power:42,distance:2.94},
   {x:766/U,y:2.18,z:17/U,color:0xffaf52,power:48,distance:3.46},
   {x:177/U,y:2.37,z:299/U,color:0xd9f4ff,power:48,distance:3.78},
  ],
  update({time,dt,incoming,reducedMotion,exitOpen,snapExit}){
   const doorMoved=exit?.update(dt,exitOpen,snapExit)??false;
   leak.update(reducedMotion?0:time);
   glow.update(time,dt,incoming,reducedMotion);
   return doorMoved;
  },
  dispose(){
   leak.dispose();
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
