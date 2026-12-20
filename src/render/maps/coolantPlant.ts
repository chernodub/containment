import * as T from 'three';
import type {MapBuilder} from './contract';
import {block,clay,greybox} from './greybox';
import {hatchGlow} from './hatches';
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
 block(root,iron,plan.cover.map((p,i)=>[(p.x+p.width/2)/U,-.12,(p.y+p.height/2)/U,p.width/U,i ? .22 : .39,p.height/U]),'footings');
 // Step the strainer up towards the outfall, clear of feet on the north walk.
 block(root,iron,[[476/U,.065,427/U,162/U,.33,48/U],
  [476/U,.36,436/U,158/U,.58,28/U]],'strainer');

 // X is the shaft axis. The motor and volute rise out of the same low bed.
 function drum(x:number,y:number,z:number,r:number,w:number,material:T.Material){
  const mesh=new T.Mesh(new T.CylinderGeometry(r,r,w,16).rotateZ(Math.PI/2),material);
  mesh.position.set(x/U,y,z/U);mesh.receiveShadow=mesh.castShadow=true;root.add(mesh);
 }
 drum(992,1,505,.89,1.68,shell);
 drum(1099,.92,511,.68,2.14,cold);
 drum(1044,.96,511,.2,2.7,iron);
 const dog=block(root,warm,[[0,-.6,0,.54,1.09,.5],[0,.32,0,.63,.3,.78]],'coupling');
 dog.position.set(1037/U,.96,511/U);
 block(root,iron,[[1099/U,.24,510/U,2.3,.52,1.48],[992/U,.24,505/U,1.77,.45,1.53],
  [967/U,.24,444/U,.42,2.57,.5],[1117/U,.24,444/U,.42,2.57,.5]],'supports');
 block(root,cold,[[988/U,.8,427/U,.61,1.7,1.2],[988/U,.83,454/U,.61,.6,1.9],
  [988/U,-1.7,393/U,.61,3.3,.6],[988/U,.94,408/U,.61,.58,1.14]],'intact feed');
 block(root,warm,[[990/U,2.54,448/U,2.84,.7,.76],[1097/U,2.54,448/U,2.05,.7,.76],
  [1117/U,.2,449/U,.64,2.59,.66],[975/U,2.22,448/U,.62,.56,.63]],'split branch');
 const lip=block(root,warm,[[0,0,0,.57,.17,.74]],'peeled seam');
 lip.position.set(1038/U,3.21,448/U);lip.rotation.z=.55;
 block(root,warm,[[952/U,.25,501/U,.78,.88,1.88],[949/U,.67,476/U,.38,.43,2.9],
  [950/U,.68,441/U,.4,2.13,.53]],'isolators');
 block(root,shell,[[952/U,1.1,485/U,.57,.12,.26],[952/U,1.1,516/U,.57,.12,.26]],'tab positions');
 block(root,sleeve,[[917/U,.59,452/U,2.25,.42,.45],[887/U,.58,488/U,.45,.44,2.57],
  [887/U,-1.08,525/U,.45,1.8,.45],[887/U,-1.08,536/U,.45,.42,.89],
  [887/U,-1.32,755/U,.5,.5,1.14],[887/U,-2.36,771/U,.5,1.44,.52]],'bypass');
 block(root,light,[[1057/U,.25,532/U,.94,.17,.13]],'worklight');
 return {
  root,state:'ready',ready:Promise.resolve(),
  light:{
   ambient:{sky:0xe5f4f3,ground:0x949eac,intensity:.8},
   key:{color:0xe4f6e8,intensity:1.55,from:[-8,16,-7]},
   fill:{color:0x96cad6,intensity:.78,from:[10,9,7]},
   rim:{color:0xf9dcbb,intensity:.62,from:[0,8,-11]},
   actors:.96,outside:0x0c1219,
  },
  lamps:[
   {x:1057/U,y:2.5,z:533/U,color:0x9affd1,power:25,distance:3.98},
   {x:18/U,y:2.2,z:546/U,color:0xa7dded,power:22,distance:3.47},
  ],
  sealedGates:{x:18/U,z:plan.exit.y/U,yaw:Math.PI/2,halfWidth:60/U,depthScale:.46,timer:[54/U,.017,525/U]},
  update({time,dt,incoming,reducedMotion,exitOpen,snapExit}){
   const doorMoved=door.update(dt,exitOpen,snapExit);
   const angle=reducedMotion?0:time*1.72;
   const turning=angle!==dog.rotation.x;
   if(turning){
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
