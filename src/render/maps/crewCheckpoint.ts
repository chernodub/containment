import * as T from 'three';
import type {SceneUpdate} from './campaignProps';
import {okoro} from './watchPost';
import type {MapBuilder,MapLight} from './contract';
import {lightCeiling} from './light';
import {fallenFlood,finishCheckpoint} from './checkpointLight';
import {slidingDoor} from './door';
import {hatchGlow} from './hatches';
import {loadMapModel,shine} from './model';
import {coldVapour} from './vapour';

const U=32;

const LIGHT:MapLight={
 ambient:{sky:0x8fa6b6,ground:0x464658,intensity:.94},
 key:{color:0xf8fdff,intensity:2.08,from:[-8,17,-10]},
 fill:{color:0x6896ba,intensity:.59,from:[7,10,12]},
 rim:{color:0x9fe5ff,intensity:.44,from:[6,6,-10]},
 actors:.92,outside:0x050910,
 washes:[
  {x:852/U,z:562/U,width:3.32,depth:2.12,soft:2.9,color:0xf9fcff,strength:1.04},
  {x:563/U,z:679/U,width:4.7,depth:1.82,soft:3.8,color:0xf5fbff,strength:1.31},
 ],
};

export const crewCheckpoint:MapBuilder=plan=>{
 const root=new T.Group();
 root.name='map-'+plan.id;
 let exit:ReturnType<typeof slidingDoor>|undefined;
 let watch:SceneUpdate|undefined;
 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  finishCheckpoint(model);
  shine(model,'fallen-lens',4.1);
  shine(model,'upright-lens',3.3);
  watch=okoro(model,LIGHT.washes!);
  exit=slidingDoor(model,1.55,'z');
 });

 const dust=coldVapour([{from:[822/U,2.9,9.55],to:[862/U,.05,12],width:.65,count:14,seconds:4.7}],0xa0cedf,.13);
 const glow=hatchGlow(plan.hatches,{'plenum drop':[822/U,318/U]});
 root.add(fallenFlood(),dust.mesh,glow.mesh);
 // The long light well ends inside the intake threshold and leaves the service galleries dim.
 root.add(lightCeiling(LIGHT,plan.width/U,plan.height/U,[[1.25,4.4,37.7,23.45,5.65]]));

 return {
  // Crossed beams from the watch and the fallen flood. The rear approach is in shadow.
  deckLight:{
   beyond:0xffcda2,
   shade:0x394759,
   pools:[[636,688,320,220,0x40525d],[1049,215,203,177,0x856439],[1188,532,220,170,0x6a401b]],
   beams:[[832,472,312,313,196,2,0x98afb2],[277,556,528,899,136,1,0xb5723b],[248,509,18,661,91,3,0xbae8ff]],
  },
  root,state:'ready',ready,
  light:LIGHT,
  lamps:[
   // Low keeps both tripods, including the one on its side.
   {x:840/U,y:.6,z:533/U,color:0xf9fcff,power:14,distance:2.65},
   {x:312/U,y:2.3,z:644/U,color:0xf2fcff,power:138,distance:5.3},
   {x:822/U,y:3,z:364/U,color:0xa9dfff,power:94,distance:5.9},
   {x:1420/U,y:2.4,z:452/U,color:0xffae5c,power:103,distance:6.9},
  ],
  update(frame){
   const {time,dt,reducedMotion,exitOpen,snapExit}=frame;
   watch?.(frame);
   const doorMoved=exit?.update(dt,exitOpen,snapExit)??false;
   dust.update(reducedMotion?0:time);
   glow.update(frame);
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
