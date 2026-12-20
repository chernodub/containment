import * as T from 'three';
import type {MapBuilder} from './contract';
import {slidingDoor} from './door';
import {hatchGlow} from './hatches';
import {loadMapModel} from './model';

const U=32;

export const infestedWorkshop:MapBuilder=plan=>{
 const root=new T.Group();
 root.name='map-'+plan.id;
 const sap:T.MeshBasicMaterial[]=[];
 let door:ReturnType<typeof slidingDoor>|undefined;
 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  model.getObjectByName('lining')?.traverse(o=>{o.userData.ragdollCollision=false;});
  // Each window belongs to a different part of the continuous feed.
  // Leave the work lamp and lift on the model's shared glow material.
  for(let i=0;i<3;i++)model.getObjectByName('sap-'+i)?.traverse(o=>{
   if(o instanceof T.Mesh){
    const material=(o.material as T.MeshBasicMaterial).clone();
    o.material=material;
    sap.push(material);
   }
  });
  door=slidingDoor(model,52/U,'z');
 });
 const glow=hatchGlow(plan.hatches);
 glow.mesh.userData.ragdollCollision=false;
 root.add(glow.mesh);
 return {
  root,state:'ready',ready,
  light:{
   ambient:{sky:0xd9e6f4,ground:0x947699,intensity:.89},
   key:{color:0xfff0e2,intensity:1.63,from:[-8,16,6]},
   fill:{color:0x8dd3c6,intensity:.81,from:[10,9,7]},
   rim:{color:0xc689b0,intensity:.86,from:[0,8,-11]},
   actors:.98,outside:0x0d1523,
   washes:[
    {x:644/U,z:328/U,width:2.4,depth:1.8,soft:3,color:0xdeff9b,strength:.86},
    {x:1325/U,z:629/U,width:2.8,depth:4,soft:3.3,color:0xa5eef0,strength:.90},
   ],
  },
  lamps:[
   {x:582/U,y:2.68,z:298/U,color:0xffe6bc,power:17,distance:4.20},
   {x:420/U,y:2.40,z:85/U,color:0xb6f3ff,power:18,distance:3.81},
   {x:1431/U,y:.48,z:629/U,color:0xa5dcc7,power:3,distance:.76},
   {x:1480/U,y:2.48,z:572/U,color:0xb9ecff,power:24,distance:3.85},
  ],
  update({time,dt,incoming,reducedMotion,exitOpen,snapExit}){
   glow.update(time,dt,incoming,reducedMotion);
   for(let i=0;i<sap.length;i++){
    const swell=reducedMotion ? .5 : .5+.5*Math.sin(time*2.7-i*1.41);
    sap[i].color.setScalar(.91+.98*swell*swell);
   }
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
