import * as T from 'three';
import type {MapBuilder,MapLight} from './contract';
import {slidingDoor} from './door';
import {loadMapModel,shine} from './model';
import {hatchGlow} from './hatches';
import {lightCeiling} from './light';

const U=32;
const LIGHT:MapLight={
 ambient:{sky:0x9caec6,ground:0x385373,intensity:1.04},
 key:{color:0xffc47a,intensity:2.38,from:[-10,15,-8]},
 fill:{color:0x98b8d7,intensity:.78,from:[11,10,8]},
 rim:{color:0xb9e8ef,intensity:.49,from:[2,8,-11]},
 actors:.92,outside:0x090f19,
 washes:[
  {x:524/U,z:461/U,width:4.08,depth:5.25,soft:2.4,color:0xb6e5ff,strength:1.04},
  {x:882/U,z:882/U,width:3.4,depth:4.15,soft:3.8,color:0xffb665,strength:1.37},
 ],
};

export const freightHold:MapBuilder=plan=>{
 const root=new T.Group();
 root.name='map-'+plan.id;
 let exit:ReturnType<typeof slidingDoor>|undefined;
 let eye:T.Object3D|undefined;
 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  shine(model,'eye',2.4);
  eye=model.getObjectByName('eye');
  exit=slidingDoor(model,1.65,'z');
 });
 const glow=hatchGlow(plan.hatches);
 root.add(glow.mesh);
 // The gantry stops short of the west pressure lock.
 root.add(lightCeiling(LIGHT,plan.width/U,plan.height/U,[[4.06,2.84,36.57,27.18,4.13]]));
 return {
  root,state:'ready',ready,light:LIGHT,
  lamps:[
   {x:891/U,y:3.98,z:704/U,color:0xd9efff,power:21,distance:4.5},
   {x:275/U,y:3.56,z:99/U,color:0xffe7be,power:31,distance:5.48},
   {x:45/U,y:2.85,z:431/U,color:0xc2e3ff,power:26,distance:4.5},
   {x:906/U,y:1.46,z:319/U,color:0xffac52,power:18,distance:4.7},
  ],
  update({time,dt,incoming,reducedMotion,exitOpen,snapExit}){
   if(eye){
    // The rack is at the western end of the hold. Sweep east from the
    // bearing aimed at the sorted load, towards the approaching marine.
    const pan=reducedMotion?0:.1*(1-Math.cos(time*.66));
    if(eye.rotation.y!==pan){
     eye.rotation.y=pan;
     // Static room transforms are frozen. Only the swivel needs a refresh.
     eye.updateMatrix();
     eye.updateMatrixWorld(true);
    }
   }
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
