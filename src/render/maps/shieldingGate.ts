import * as T from 'three';
import type {MapBuilder} from './contract';
import {loadMapModel} from './model';
import {hatchGlow} from './hatches';
import {slidingDoor} from './door';

const U=32;

export const shieldingGate:MapBuilder=plan=>{
 const root=new T.Group();
 root.name='map-'+plan.id;
 let door:ReturnType<typeof slidingDoor>|undefined;
 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  door=slidingDoor(model,58/U);
  model.getObjectByName('lining')?.traverse(o=>{o.userData.ragdollCollision=false;});
 });
 const glow=hatchGlow(plan.hatches);
 glow.mesh.userData.ragdollCollision=false;
 root.add(glow.mesh);
 return {
  root,state:'ready',ready,
  light:{
   ambient:{sky:0xe9efff,ground:0x9588a6,intensity:.83},
   key:{color:0xfff0d7,intensity:1.88,from:[-8,16,9]},
   fill:{color:0xacc5eb,intensity:.69,from:[10,8,6]},
   rim:{color:0xc2b1ff,intensity:1.07,from:[0,8,-11]},
   actors:.98,outside:0x0d1523,
   washes:[
    {x:720/U,z:556/U,width:6.5,depth:2.1,soft:2.58,color:0xae94ff,strength:1.83},
    {x:850/U,z:45/U,width:4.1,depth:1.75,soft:3.35,color:0xd9ceff,strength:2.35},
   ],
  },
  lamps:[
   {x:599/U,y:1.88,z:606/U,color:0xb89aff,power:21,distance:2.98},
   {x:840/U,y:1.88,z:603/U,color:0xb89aff,power:21,distance:2.98},
   {x:785/U,y:1.42,z:44/U,color:0xddd2ff,power:23,distance:3.35},
   {x:915/U,y:1.42,z:44/U,color:0xddd2ff,power:23,distance:3.35},
  ],
  sealedGates:{x:850/U,z:30/U,yaw:0,halfWidth:56/U,depthScale:.25,timer:[922/U,.017,66/U]},
  update({time,dt,incoming,reducedMotion,exitOpen,snapExit}){
   glow.update(time,dt,incoming,reducedMotion);
   return door?.update(dt,exitOpen,snapExit)??false;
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
