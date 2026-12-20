import * as T from 'three';
import type {MapBuilder} from './contract';
import {block,clay,greybox} from './greybox';
import {hatchGlow} from './hatches';
import {loadMapModel} from './model';
import {coolantShell} from './coolantShell';

const U=32;

/** Review blockout. Test the maximum pump envelope and the drop with live actors. */
export const coolantPlant:MapBuilder=plan=>{
 const root=greybox(plan,['walls']);
 const door=coolantShell(root,plan);
 const well=clay(0x235556,.14),iron=clay(0x384651),shell=clay(0xb7c9bd);
 const warm=clay(0xb57a4c),sleeve=clay(0x98798b),cold=clay(0x6a939c);
 const light=new T.MeshBasicMaterial({color:0xb8ffdc});
 const glow=hatchGlow(plan.hatches);
 glow.mesh.userData.ragdollCollision=false;root.add(glow.mesh);
 for(const [i,pit] of plan.pits.entries()){
  const shape=new T.Shape(pit.map(p=>new T.Vector2(p.x/U,-p.y/U)));
  const face=new T.Mesh(new T.ShapeGeometry(shape).rotateX(-Math.PI/2),well);
  face.position.y=-[1.25,2.4,1.8][i];
  face.name='water';face.userData.ragdollCollision=false;root.add(face);
 }
 block(root,iron,plan.hatches.map(p=>[p.x/U,-.06,p.y/U,1.95,.08,1.55]),'hatches');
 block(root,iron,plan.cover.slice(1).map((p,i)=>[(p.x+p.width/2)/U,-.12,(p.y+p.height/2)/U,p.width/U,.22,p.height/U]),'footings');
 // Step the strainer up towards the outfall, clear of feet on the north walk.
 block(root,iron,[[476/U,.065,427/U,162/U,.33,48/U],
  [476/U,.36,436/U,158/U,.58,28/U]],'strainer');

 let dog:T.Object3D|undefined;
 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  dog=model.getObjectByName('coupling');
  model.getObjectByName('sleeve')?.traverse(o=>{o.userData.ragdollCollision=false;});
 });
 return {
  root,state:'ready',ready,
  light:{
   ambient:{sky:0xe5f4f3,ground:0x949eac,intensity:.8},
   key:{color:0xe4f6e8,intensity:1.55,from:[-8,16,-7]},
   fill:{color:0x96cad6,intensity:.78,from:[10,9,7]},
   rim:{color:0xf9dcbb,intensity:.62,from:[0,8,-11]},
   actors:.96,outside:0x0c1219,
   washes:[{x:984/U,z:503/U,width:2.7,depth:2.2,soft:3.5,color:0x9fffe1,strength:1.28}],
  },
  lamps:[
   {x:1040/U,y:1.55,z:533/U,color:0x9affd1,power:11,distance:2.42},
   {x:18/U,y:2.2,z:546/U,color:0xa7dded,power:22,distance:3.47},
  ],
  sealedGates:{x:18/U,z:plan.exit.y/U,yaw:Math.PI/2,halfWidth:60/U,depthScale:.46,timer:[54/U,.017,525/U]},
  update({time,dt,incoming,reducedMotion,exitOpen,snapExit}){
   const doorMoved=door.update(dt,exitOpen,snapExit);
   const angle=reducedMotion?0:time*1.72;
   const turning=angle!==dog?.rotation.x;
   if(turning&&dog){
    dog.rotation.x=angle;dog.updateMatrix();dog.updateMatrixWorld(true);
   }
   glow.update(time,dt,incoming,reducedMotion);
   return doorMoved||turning;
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
