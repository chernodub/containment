import * as T from 'three';
import type {MapBuilder,MapLight} from './contract';
import {loadMapModel,shine} from './model';
import {slidingDoor} from './door';
import {hatchGlow} from './hatches';

const U=32;
const LIGHT:MapLight={
 ambient:{sky:0xb1b6cf,ground:0x48566a,intensity:1.04},
 key:{color:0xc9e7ff,intensity:2.17,from:[-8,17,-11]},
 fill:{color:0xcac1ef,intensity:.68,from:[10,8,7]},
 rim:{color:0xa9d2ec,intensity:.56,from:[0,8,-11]},
 actors:.96,outside:0x080c13,
 washes:[
  {x:1350/U,z:330/U,width:5,depth:2.4,soft:4.7,color:0xffae57,strength:1.84},
  {x:930/U,z:380/U,width:5,depth:2,soft:3,color:0xa397ed,strength:.94},
 ],
};

export const breachedLoadingBay:MapBuilder=plan=>{
 const root=new T.Group();
 root.name='map-'+plan.id;
 let exit:ReturnType<typeof slidingDoor>|undefined;
 let eye:T.Object3D|undefined;
 let graft:T.MeshBasicMaterial|undefined;
 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  shine(model,'eye',2.4);
  eye=model.getObjectByName('eye');
  shine(model,'stars',2.4);
  shine(model,'graft',1);
  model.getObjectByName('graft')?.traverse(object=>{
   if(object instanceof T.Mesh&&object.material.name==='glow')graft=object.material;
  });
  exit=slidingDoor(model,1.65,'z');
 });
 const glow=hatchGlow(plan.hatches);
 root.add(glow.mesh);

 return {
  root,state:'ready',ready,light:LIGHT,
  // Between the west lock's hooked shoes and the deck edge at x=28.
  // The timer sits flush at the foot of the north jamb, below the suit HUD.
  sealedGates:{x:22.5/U,z:plan.exit.y/U,yaw:Math.PI/2,halfWidth:46/U,depthScale:.46,timer:[44/U,.017,217/U]},
  lamps:[
   {x:21/U,y:2.63,z:251/U,color:0x9de4ff,power:28,distance:4.8},
   {x:1491/U,y:2.63,z:252/U,color:0xffae59,power:41,distance:5.7},
   {x:780/U,y:.43,z:309/U,color:0xb9dbff,power:4,distance:2.55},
   {x:1076/U,y:.43,z:309/U,color:0xb9dbff,power:4,distance:2.55},
  ],
  update({time,dt,incoming,reducedMotion,exitOpen,snapExit}){
   graft?.color.setScalar(reducedMotion?1.64:1.64+.69*Math.sin(time*1.73));
   if(eye){
    // Sweep from the transfer sill to the ends of the three roots.
    const pan=reducedMotion ? .06 : .06+.036*Math.sin(time*.67);
    if(eye.rotation.y!==pan){
     eye.rotation.y=pan;
     // Static room transforms are frozen. Only the swivel needs a refresh.
     eye.updateMatrix();
     eye.updateMatrixWorld(true);
    }
   }
   exit?.update(dt,exitOpen,snapExit);
   glow.update(time,dt,incoming,reducedMotion);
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
