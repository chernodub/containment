import * as T from 'three';
import type {SceneUpdate} from './campaignProps';
import {pressureScan} from './colonyFreight';
import type {MapBuilder,MapLight} from './contract';
import {cameraSwivel,loadMapModel,shine} from './model';
import {litByMap} from './light';
import {finishLoadingApron} from './loadingApron';
import {slidingDoor} from './door';
import {hatchGlow} from './hatches';

const U=32;
const LIGHT:MapLight={
 ambient:{sky:0xb6bad9,ground:0x48566a,intensity:1.04},
 key:{color:0xbadfff,intensity:2.17,from:[-8,17,-11]},
 fill:{color:0xe0b4ff,intensity:.79,from:[10,8,7]},
 rim:{color:0xa9d2ec,intensity:.56,from:[0,8,-11]},
 actors:.96,outside:0x080c13,
 washes:[
  {x:1380/U,z:330/U,width:5,depth:2.4,soft:5.2,color:0xff943d,strength:1.52},
  {x:930/U,z:380/U,width:5,depth:2,soft:3,color:0xb490ff,strength:1.13},
 ],
};

export const breachedLoadingBay:MapBuilder=plan=>{
 const root=new T.Group();
 root.name='map-'+plan.id;
 let exit:ReturnType<typeof slidingDoor>|undefined;
 let scan:SceneUpdate|undefined;
 let swivel:ReturnType<typeof cameraSwivel>|undefined;
 let graft:T.MeshBasicMaterial|undefined;
 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  finishLoadingApron(model);
  model.getObjectByName('outboard')?.traverse(o=>{o.userData.ragdollCollision=false;});
  const seal=model.getObjectByName('resin');
  if(seal instanceof T.Mesh){
   // Share the paint program but keep a wet highlight on the resin alone.
   const resin=litByMap((seal.material as T.MeshStandardMaterial).clone());
   resin.roughness=.24;
   resin.metalness=.16;
   seal.material=resin;
   seal.userData.ragdollCollision=false;
  }
  shine(model,'eye',2.4);
  swivel=cameraSwivel(model);
  shine(model,'stars',2.4);
  shine(model,'graft',1);
  model.getObjectByName('graft')?.traverse(object=>{
   if(object instanceof T.Mesh&&object.material.name==='glow')graft=object.material;
  });
  scan=pressureScan(model,LIGHT.washes!);
  exit=slidingDoor(model,1.65,'z');
 });
 const glow=hatchGlow(plan.hatches);
 glow.mesh.userData.ragdollCollision=false;
 root.add(glow.mesh);

 return {
  // Starlight through the graft fans over the apron between two red dock lamps.
  deckLight:{
   beyond:0x85d7ff,
   shade:0x42425c,
   pools:[[906,412,325,227,0x504880],[323,393,277,274,0x89251b],[1265,478,284,223,0x732024],[706,868,408,173,0x334a60]],
   beams:[[989,305,557,911,390,3,0x719ccf]],
  },
  root,state:'ready',ready,light:LIGHT,
  // Between the west lock's hooked shoes and the deck edge at x=28.
  // The timer sits flush at the foot of the north jamb, below the suit HUD.
  sealedGates:{x:22.5/U,z:plan.exit.y/U,yaw:Math.PI/2,halfWidth:46/U,depthScale:.46,timer:[44/U,.017,217/U]},
  lamps:[
   {x:46/U,y:2.48,z:260/U,color:0x8ddfff,power:72,distance:5.8},
   {x:1491/U,y:2.63,z:252/U,color:0xffae59,power:41,distance:5.7},
   {x:432/U,y:2.17,z:192/U,color:0xff784b,power:26,distance:4.7},
   {x:137/U,y:1.65,z:570/U,color:0x7dd2ff,power:24,distance:3.6},
  ],
  update(frame){
   const {time,dt,reducedMotion,exitOpen,snapExit}=frame;
   scan?.(frame);
   graft?.color.setScalar(reducedMotion?1.64:1.64+.69*Math.sin(time*1.73));
   // Sweep from the transfer sill to the ends of the three roots.
   const pan=reducedMotion ? .06 : .06+.036*Math.sin(time*.67);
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
