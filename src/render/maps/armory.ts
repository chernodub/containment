import * as T from 'three';
import type {SceneUpdate} from './campaignProps';
import {wardensThrow} from './watchPost';
import type {MapBuilder,MapLight} from './contract';
import {finishArmoryDeck} from './armoryDeck';
import {lightCeiling} from './light';
import {slidingDoor} from './door';
import {hatchGlow} from './hatches';
import {loadMapModel,shine} from './model';
import {coldVapour} from './vapour';

const U=32;
const LIGHT:MapLight={
 ambient:{sky:0x97b2cb,ground:0x484148,intensity:1.05},
 key:{color:0xfbf4e7,intensity:2.3,from:[-10,19,-9]},
 fill:{color:0x7d9bb8,intensity:.75,from:[11,10,8]},
 rim:{color:0x93d1ed,intensity:.38,from:[2,8,-11]},
 actors:.92,outside:0x070d15,
 washes:[
  {x:445/U,z:428/U,width:2.55,depth:1.24,soft:2.23,color:0xffce8f,strength:1.69},
  {x:766/U,z:33/U,width:2.95,depth:1.85,soft:2.65,color:0xffc28a,strength:1.58},
 ],
};

export const armory:MapBuilder=plan=>{
 const root=new T.Group();
 root.name='map-'+plan.id;
 let exit:ReturnType<typeof slidingDoor>|undefined;
 let lock:SceneUpdate|undefined;
 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  finishArmoryDeck(model);
  shine(model,'rack-lenses',2.6);
  lock=wardensThrow(model,LIGHT.washes!);
  exit=slidingDoor(model,1.55);
 });

 // A broken ram vents at the inner release. The trapped indexer stays still.
 const leak=coldVapour([{from:[162/U,2.08,311/U],to:[190/U,.08,292/U],width:.29,count:11,seconds:3.8}],0xb7d8e2,.085);
 const glow=hatchGlow(plan.hatches);
 // Let the steel trays support fallen bodies all the way to the rails.
 glow.mesh.userData.ragdollCollision=false;
 root.add(leak.mesh,glow.mesh);
 root.add(lightCeiling(LIGHT,plan.width/U,plan.height/U,[[1.91,1.81,37.68,22.17,5.2]]));
 return {
  // Light leaks between the teeth of the vault and catches the press shavings.
  deckLight:{
   beyond:0xff9c4a,
   shade:0x38485b,
   pools:[[435,409,277,224,0x85542b],[914,350,240,301,0x794b20],[774,134,184,158,0x674634]],
   beams:[[145,432,661,615,243,3,0x719cb8],[938,439,700,721,173,2,0x865933]],
  },
  root,state:'ready',ready,light:LIGHT,
  lamps:[
   // Low keeps the release and the press. The carousel and gate have washes.
   {x:187/U,y:2.55,z:339/U,color:0xc2ecff,power:124,distance:4.03},
   {x:898/U,y:2.15,z:381/U,color:0xffa140,power:92,distance:3.42},
   {x:90/U,y:2.7,z:435/U,color:0xffaa54,power:112,distance:4.29},
   {x:445/U,y:2.27,z:439/U,color:0xffae5d,power:83,distance:3.58},
  ],
  update(frame){
   const {time,dt,reducedMotion,exitOpen,snapExit}=frame;
   lock?.(frame);
   const doorMoved=exit?.update(dt,exitOpen,snapExit)??false;
   leak.update(reducedMotion?0:time);
   glow.update(frame);
   return doorMoved;
  },
  dispose(){
   leak.dispose();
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
