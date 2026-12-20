import * as T from 'three';
import type {MapBuilder} from './contract';
import {loadMapModel} from './model';
import {slidingDoor} from './door';
import {hatchGlow} from './hatches';

const U=32;

/** The live feed reaches the lock. Neither cylinder moves on clear. */
export const manualControlChamber:MapBuilder=plan=>{
 const root=new T.Group();
 root.name='map-'+plan.id;
 const ports:T.MeshBasicMaterial[]=[];
 let door:ReturnType<typeof slidingDoor>|undefined;
 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  door=slidingDoor(model,58/U);
  for(const name of ['trim','exterior']){
   model.getObjectByName(name)?.traverse(o=>{o.userData.ragdollCollision=false;});
  }
  model.traverse(o=>{
   if(!(o instanceof T.Mesh))return;
   // Light cannot reach the lined interior below the keyway's undercut.
   if(o.name==='keyway')o.material=new T.MeshBasicMaterial({vertexColors:true});
   if(o.material.name!=='glow')return;
   o.userData.ragdollCollision=false;
   const port=/^feed-(\d)$/.exec(o.name);
   if(port){
    const material=o.material.clone();
    ports[Number(port[1])]=material;
    o.material=material;
   }
  });
 });
 const glow=hatchGlow(plan.hatches);
 glow.mesh.userData.ragdollCollision=false;
 root.add(glow.mesh);
 return {
  root,state:'ready',ready,lowRecoveryGuard:true,
  light:{
   ambient:{sky:0xe9efff,ground:0x9389a5,intensity:.79},
   key:{color:0xfff0d7,intensity:1.75,from:[-8,16,9]},
   fill:{color:0xacc5eb,intensity:.71,from:[10,8,6]},
   rim:{color:0xc2b1ff,intensity:1.05,from:[0,8,-11]},
   actors:.98,outside:0x0d1523,
   washes:[
    {x:358/U,z:382/U,width:5.25,depth:2.6,soft:3.85,color:0xffdea1,strength:.39},
    {x:532/U,z:51/U,width:2.65,depth:2.2,soft:2.9,color:0xbba7ff,strength:.37},
   ],
  },
  lamps:[
   {x:363/U,y:1.53,z:365/U,color:0xffe6be,power:1.9,distance:2.42},
   {x:20/U,y:2.18,z:311/U,color:0xd9d3ff,power:13,distance:3.42},
   {x:467/U,y:1.76,z:48/U,color:0xddd2ff,power:14,distance:2.8},
   {x:597/U,y:1.76,z:48/U,color:0xddd2ff,power:14,distance:2.8},
  ],
  sealedGates:{x:532/U,z:41/U,yaw:0,halfWidth:56/U,depthScale:.25,timer:[606/U,.047,84/U]},
  update({time,dt,incoming,reducedMotion,exitOpen,snapExit}){
   glow.update(time,dt,incoming,reducedMotion);
   for(const [index,port] of ports.entries()){
    port.color.setScalar(.78+(reducedMotion?0:.24*Math.sin(time*1.05-index*1.38)));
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
