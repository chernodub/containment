import * as T from 'three';
import type {MapBuilder} from './contract';
import {loadMapModel} from './model';
import {slidingDoor} from './door';
import {hatchGlow} from './hatches';

const U=32;

export const swarmJunction:MapBuilder=plan=>{
 const root=new T.Group();
 root.name='map-'+plan.id;
 let door:ReturnType<typeof slidingDoor>|undefined;
 const tissue:T.MeshBasicMaterial[][]=[];
 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  door=slidingDoor(model,58/U);
  model.getObjectByName('lining')?.traverse(o=>{o.userData.ragdollCollision=false;});
  // The emissive seams share a finish with each other. Only their phase differs.
  for(const name of ['throat','return-vein','outer-vein']){
   const veins:T.MeshBasicMaterial[]=[];
   model.getObjectByName(name)?.traverse(o=>{
    if(o instanceof T.Mesh&&o.material.name==='glow'){
     // The east seam continues down the pit liner. Only the solid root carries weight.
     o.userData.ragdollCollision=false;
     o.material=o.material.clone();
     veins.push(o.material);
    }
   });
   tissue.push(veins);
  }
 });
 const glow=hatchGlow(plan.hatches);
 glow.mesh.userData.ragdollCollision=false;
 root.add(glow.mesh);
 return {
  root,state:'ready',ready,
  light:{
   ambient:{sky:0xd3e6ee,ground:0x876482,intensity:.84},
   key:{color:0xffedda,intensity:1.83,from:[-10,15,8]},
   fill:{color:0x8dd3c6,intensity:.75,from:[10,9,7]},
   rim:{color:0xef9ac6,intensity:.86,from:[0,8,-11]},
   actors:.98,outside:0x0d1523,
   washes:[
    {x:298/U,z:373/U,width:2.1,depth:2.4,soft:2.6,color:0xffe6c6,strength:.8},
    {x:900/U,z:10/U,width:3.4,depth:2.6,soft:2.4,color:0xc2baff,strength:.86},
   ],
  },
  lamps:[
   {x:11.14,y:1.68,z:12.29,color:0xffce84,power:15,distance:2.65},
   {x:15.24,y:2.05,z:11.59,color:0xd6f391,power:12,distance:3.24},
   {x:839/U,y:2.95,z:38/U,color:0xd3cafe,power:14,distance:4.63},
   {x:51/U,y:2.14,z:323/U,color:0xb6eef1,power:11,distance:3.55},
  ],
  sealedGates:{x:900/U,z:40/U,yaw:0,halfWidth:56/U,depthScale:.25,timer:[972/U,.017,75/U]},
  update({time,dt,incoming,reducedMotion,exitOpen,snapExit}){
   glow.update(time,dt,incoming,reducedMotion);
   for(const [i,veins] of tissue.entries()){
    const breath=reducedMotion ? .5 : .5+.5*Math.cos(time*1.36-i*.36);
    for(const vein of veins)vein.color.setScalar(.87+.91*breath*breath);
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
