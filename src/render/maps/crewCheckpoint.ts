import * as T from 'three';
import type {MapBuilder,MapLight} from './contract';
import {lightCeiling} from './light';
import {fallenFlood} from './checkpointLight';
import {slidingDoor} from './door';
import {hatchGlow} from './hatches';
import {loadMapModel,shine} from './model';
import {coldVapour} from './vapour';

const U=32;

const LIGHT:MapLight={
 ambient:{sky:0x839fb7,ground:0x35445a,intensity:1.17},
 key:{color:0xe4f1ff,intensity:1.68,from:[-5,19,-7]},
 fill:{color:0x739bb9,intensity:.77,from:[7,10,12]},
 rim:{color:0x99deff,intensity:.36,from:[6,6,-10]},
 actors:.92,outside:0x050910,
 washes:[
  {x:852/U,z:562/U,width:2.9,depth:1.75,soft:3.2,color:0xe6f4ff,strength:1.02},
  {x:822/U,z:324/U,width:1.8,depth:.9,soft:3.5,color:0xa3dafa,strength:.48},
 ],
};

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
 // The long light well ends inside the intake threshold and leaves the service galleries dim.
 root.add(lightCeiling(LIGHT,plan.width/U,plan.height/U,[[1.25,4.4,37.7,23.45,5.65]]));

 return {
  root,state:'ready',ready,
  light:LIGHT,
  lamps:[
   // Low keeps both tripods, including the one on its side.
   {x:840/U,y:.6,z:533/U,color:0xf9fcff,power:6.5,distance:2.6},
   {x:312/U,y:2.3,z:644/U,color:0xf2fcff,power:65,distance:4.9},
   {x:822/U,y:3,z:364/U,color:0xa9dfff,power:41,distance:4.8},
   {x:1420/U,y:2.4,z:452/U,color:0xffae5c,power:48,distance:5.5},
  ],
  update({time,dt,incoming,reducedMotion,exitOpen,snapExit}){
   const doorMoved=exit?.update(dt,exitOpen,snapExit)??false;
   dust.update(reducedMotion?0:time);
   glow.update(time,dt,incoming,reducedMotion);
   return doorMoved;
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
