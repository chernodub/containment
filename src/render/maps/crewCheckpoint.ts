import * as T from 'three';
import type {MapBuilder} from './contract';
import {fallenFlood} from './checkpointLight';
import {slidingDoor} from './door';
import {hatchGlow} from './hatches';
import {loadMapModel,shine} from './model';
import {coldVapour} from './vapour';

const U=32;

export const crewCheckpoint:MapBuilder=plan=>{
 const root=new T.Group();
 root.name='map-'+plan.id;
 let exit:ReturnType<typeof slidingDoor>|undefined;
 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  shine(model,'fallen-lens',3.3);
  shine(model,'upright-lens',2.4);
  exit=slidingDoor(model,1.55,'z');
 });

 const dust=coldVapour([{from:[822/U,2.9,9.55],to:[862/U,.05,12],width:.65,count:14,seconds:4.7}],0xa0cedf,.13);
 const glow=hatchGlow(plan.hatches,{'plenum drop':[822/U,318/U]});
 root.add(fallenFlood(),dust.mesh,glow.mesh);

 return {
  root,state:'ready',ready,
  light:{
   ambient:{sky:0x9bbdd4,ground:0x485363,intensity:1.04},
   key:{color:0xe4f1ff,intensity:1.52,from:[-8,16,-7]},
   fill:{color:0x91bcd5,intensity:.85,from:[7,10,12]},
   rim:{color:0x99deff,intensity:.48,from:[6,6,-10]},
   actors:.92,outside:0x050910,
   washes:[
    {x:852/U,z:562/U,width:3.3,depth:1.65,soft:2.4,color:0xe6f4ff,strength:.74},
    {x:822/U,z:324/U,width:2,depth:.9,soft:2.6,color:0xa3dafa,strength:.45},
   ],
  },
  lamps:[
   // Low keeps both tripods, including the one on its side.
   {x:840/U,y:.6,z:533/U,color:0xf9fcff,power:6.5,distance:2.6},
   {x:312/U,y:2.3,z:644/U,color:0xf2fcff,power:54,distance:4.5},
   {x:822/U,y:3,z:364/U,color:0xa9dfff,power:41,distance:4.8},
   {x:1420/U,y:2.4,z:452/U,color:0xffae5c,power:48,distance:5.5},
  ],
  update({time,dt,incoming,reducedMotion,exitOpen,snapExit}){
   exit?.update(dt,exitOpen,snapExit);
   dust.update(reducedMotion?0:time);
   glow.update(time,dt,incoming,reducedMotion);
  },
  dispose(){
   glow.dispose();
   dust.dispose();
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
