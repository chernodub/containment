import * as T from 'three';
import type {MapBuilder} from './contract';
import {slidingDoor} from './door';
import {loadMapModel} from './model';
import {hatchGlow} from './hatches';

const U=32;

export const serviceShaftLanding:MapBuilder=plan=>{
 const root=new T.Group();
 root.name='map-'+plan.id;
 const followers:{lead:T.Object3D;panel:T.Object3D;stop:number;left:boolean}[]=[];
 let door:ReturnType<typeof slidingDoor>|undefined;
 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  model.getObjectByName('lining')?.traverse(o=>{o.userData.ragdollCollision=false;});
  for(const name of ['door-left','door-right']){
   const lead=model.getObjectByName(name)!;
   for(const i of [1,2]){
    const panel=model.getObjectByName(name+'-'+i)!;
    followers.push({lead,panel,stop:panel.position.x,left:name==='door-left'});
   }
  }
  door=slidingDoor(model,48/U);
 });
 const glow=hatchGlow(plan.hatches);
 glow.mesh.userData.ragdollCollision=false;
 root.add(glow.mesh);
 return {
  root,state:'ready',ready,
  light:{
   ambient:{sky:0xdaefff,ground:0x8c9398,intensity:.88},
   key:{color:0xfff0d7,intensity:1.78,from:[-8,16,6]},
   fill:{color:0x99d5df,intensity:.87,from:[10,9,7]},
   rim:{color:0x98cce0,intensity:.73,from:[0,8,-11]},
   actors:.98,outside:0x08121d,
   washes:[
    {x:988/U,z:481/U,width:3,depth:3.4,soft:3.6,color:0xffe6bf,strength:1.22},
    {x:874/U,z:445/U,width:3.5,depth:3,soft:3.4,color:0xabf9ec,strength:.94},
   ],
  },
  lamps:[
   {x:898/U,y:2.4,z:533/U,color:0xb6f3ff,power:19,distance:3.81},
   {x:696/U,y:-1.76,z:255/U,color:0xffae60,power:88,distance:6.8},
   {x:236/U,y:-.18,z:645/U,color:0xffb565,power:8,distance:3.3},
   {x:646/U,y:2.41,z:-13/U,color:0xacdfff,power:38,distance:5.8},
  ],
  // The landing shutter sits between the descending work lamp and the bridge.
  sealedGates:{x:898/U,z:526.25/U,yaw:0,halfWidth:46/U,depthScale:.16,timer:[842/U,.017,550/U]},
  update({time,dt,incoming,reducedMotion,exitOpen,snapExit}){
   glow.update(time,dt,incoming,reducedMotion);
   const moved=door?.update(dt,exitOpen,snapExit)??false;
   // The driven panel takes up each sliding stop in turn. On closing,
   // the followers stop at their own jamb while the lead keeps travelling.
   if(moved)for(const {lead,panel,stop,left} of followers){
    panel.position.x=left?Math.min(stop,lead.position.x):Math.max(stop,lead.position.x);
    panel.updateMatrix();panel.updateMatrixWorld(true);
   }
   return moved;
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
