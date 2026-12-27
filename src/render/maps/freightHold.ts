import * as T from 'three';
import type {SceneUpdate} from './campaignProps';
import {cargoInspection} from './colonyFreight';
import type {MapBuilder,MapLight} from './contract';
import {finishFreightDeck} from './freightDeck';
import {slidingDoor} from './door';
import {cameraSwivel,loadMapModel,shine} from './model';
import {hatchGlow} from './hatches';
import {lightCeiling} from './light';

const U=32;
const LIGHT:MapLight={
 ambient:{sky:0xadbddb,ground:0x583947,intensity:.98},
 key:{color:0xffce96,intensity:2.05,from:[-10,15,-8]},
 fill:{color:0xffd5a5,intensity:.71,from:[11,10,8]},
 rim:{color:0x9ec8fc,intensity:.65,from:[2,8,-11]},
 actors:.92,outside:0x090f19,
 washes:[
  {x:524/U,z:461/U,width:3.1,depth:3.7,soft:3.1,color:0xaedfff,strength:.76},
  {x:872/U,z:822/U,width:2.1,depth:2.4,soft:4.4,color:0xff9a32,strength:1.62},
 ],
};

export const freightHold:MapBuilder=plan=>{
 const root=new T.Group();
 root.name='map-'+plan.id;
 let exit:ReturnType<typeof slidingDoor>|undefined;
 let cargo:SceneUpdate|undefined;
 let swivel:ReturnType<typeof cameraSwivel>|undefined;
 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  finishFreightDeck(model);
  // The shelves beyond the coaming never touch a body on the deck.
  model.getObjectByName('stowage')?.traverse(o=>{o.userData.ragdollCollision=false;});
  shine(model,'eye',2.4);
  swivel=cameraSwivel(model);
  cargo=cargoInspection(model,LIGHT.washes!);
  exit=slidingDoor(model,1.65,'z');
 });
 const glow=hatchGlow(plan.hatches);
 glow.mesh.userData.ragdollCollision=false;
 root.add(glow.mesh);
 // The gantry stops short of the west pressure lock.
 root.add(lightCeiling(LIGHT,plan.width/U,plan.height/U,[[4.06,2.84,36.57,27.18,4.13]]));
 return {
  // The gantry splits the sodium light. The port chute stays cold.
  deckLight:{
   beyond:0x93c9ff,
   shade:0x494555,
   pools:[[830,657,345,306,0x854020],[260,466,234,300,0x275877],[981,244,374,171,0x57321c]],
   beams:[[532,88,896,941,338,3,0xae6b2b],[322,193,501,645,156,2,0x804322]],
  },
  root,state:'ready',ready,light:LIGHT,
  lamps:[
   {x:897/U,y:3.91,z:712/U,color:0xffb24f,power:104,distance:6.16},
   {x:275/U,y:3.53,z:99/U,color:0xffcd86,power:84,distance:5.48},
   {x:44/U,y:2.56,z:415/U,color:0xff9160,power:79,distance:4.06},
   {x:916/U,y:1.46,z:303/U,color:0xffa43d,power:46,distance:2.32},
  ],
  update(frame){
   const {time,dt,reducedMotion,exitOpen,snapExit}=frame;
   cargo?.(frame);
   // The rack is at the western end of the hold. Sweep east from the
   // bearing aimed at the sorted load, towards the approaching marine.
   const pan=reducedMotion?0:.1*(1-Math.cos(time*.66));
   const eyeMoved=swivel?.(pan,snapExit)??false;
   const doorMoved=exit?.update(dt,exitOpen,snapExit)??false;
   glow.update(frame);
   return doorMoved||eyeMoved;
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
