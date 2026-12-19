import * as T from 'three';
import type {MapBuilder} from './contract';
import {slidingDoor} from './door';
import {hatchGlow} from './hatches';
import {cameraSwivel,loadMapModel,shine} from './model';

const U=32;

export const safetyInterlockStation:MapBuilder=plan=>{
 const root=new T.Group();
 root.name='map-'+plan.id;
 const x=24,{y}=plan.exit;
 const glow=hatchGlow(plan.hatches);
 glow.mesh.userData.ragdollCollision=false;
 root.add(glow.mesh);
 let door:ReturnType<typeof slidingDoor>|undefined;
 let swivel:ReturnType<typeof cameraSwivel>|undefined;
 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  door=slidingDoor(model,62/U,'z');
  swivel=cameraSwivel(model);
  shine(model,'eye',2.2);
  shine(model,'inspection',2.45);
 });
 return {
  root,state:'ready',ready,
  light:{
   ambient:{sky:0xfff0d7,ground:0x796456,intensity:.72},
   key:{color:0xffedd3,intensity:1.47,from:[-8,17,-8]},
   fill:{color:0xabccca,intensity:.75,from:[10,8,7]},
   rim:{color:0xd3e3ed,intensity:.62,from:[0,8,-11]},
   actors:.96,outside:0x100e13,
   washes:[
    {x:808/U,z:682/U,width:2.1,depth:1.9,soft:3.85,color:0xffae59,strength:1.58},
    {x:19/U,z:410/U,width:1.5,depth:3.5,soft:4.7,color:0x84e3e3,strength:1.37},
   ],
  },
  // The relay is inland. The temporary shutter rides just inside the hull track.
  sealedGates:{x:(x-5.5)/U,z:y/U,yaw:Math.PI/2,halfWidth:58/U,depthScale:.46,timer:[(x+26)/U,.017,(y-63)/U]},
  lamps:[
   {x:803/U,y:2.34,z:636/U,color:0xffcf81,power:17,distance:3.65},
   {x:-18/U,y:2.08,z:377/U,color:0x91defa,power:26,distance:4},
   {x:734/U,y:1.63,z:35/U,color:0xffd49a,power:17,distance:3.8},
   {x:524/U,y:1.61,z:573/U,color:0x80e8bf,power:4,distance:2.48},
  ],
  update({time,dt,incoming,reducedMotion,exitOpen,snapExit}){
   const doorMoved=door?.update(dt,exitOpen,snapExit)??false;
   const eyeMoved=swivel?.(reducedMotion?0:.14*Math.sin(time*.66),snapExit)??false;
   glow.update(time,dt,incoming,reducedMotion);
   return doorMoved||eyeMoved;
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
