import * as T from 'three';
import type {MapBuilder} from './contract';
import {slidingDoor} from './door';
import {block,clay,greybox,type Box} from './greybox';
import {hatchGlow} from './hatches';

const U=32;
// Plan coordinates in units, elevations and heights in metres.
const box=(x:number,y:number,z:number,w:number,h:number,d:number):Box=>[x/U,y,z/U,w/U,h,d/U];

export const serviceShaftLanding:MapBuilder=plan=>{
 const root=greybox(plan,['solid-0']);
 const pale=clay(0xb7c5c9),steel=clay(0x677985),dark=clay(0x344452),rope=clay(0xd0c3a2);
 block(root,steel,[box(236,0,466,104,.16,144),box(236,.12,477,101,.6,120)],'west-cover');

 // Open top for the play camera. The car sill is almost flush with the bridge.
 block(root,dark,[box(898,-.12,455,131,.15,146),box(898,0,388,130,2.38,12),
  box(839,0,450,12,2.4,128),box(957,0,450,12,2.4,128)],'car');
 block(root,pale,[box(842,0,506,20,2.48,15),box(954,0,506,20,2.48,15),
  box(898,2.32,518,132,.2,12),box(898,.026,520,128,.045,5)],'track');
 const leaves=[-1,1].map(side=>{
  const bars=block(root,pale,Array.from({length:5},(_,i)=>box(side*(4+i*10),.06,520,3,2.28,4)),
   side<0?'door-left':'door-right');
  bars.position.x=898/U;
  return bars;
 });
 const door=slidingDoor(root,48/U);

 function wheel(x:number,y:number,z:number,r:number,length:number,material:T.Material){
  const mesh=new T.Mesh(new T.CylinderGeometry(r,r,length/U,24).rotateX(Math.PI/2),material);
  mesh.position.set(x/U,y,z/U);mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);
 }
 block(root,steel,[box(1006,0,444,84,.32,167),box(1006,.28,371,60,1.35,20),
  box(998,.28,509,42,1.35,20)],'supports');
 // The rear uprights belong to the well. Only the hitch below the wheels rides the car.
 block(root,steel,[box(840,-13,373,11,16.28,12),box(956,-13,373,11,16.28,12),
  box(898,2.88,373,130,.46,13),box(879,3.17,429,13,.47,111),
  box(898,3.35,430,45,.33,7),box(898,3.35,480,45,.33,7)],'headframe');
 block(root,dark,[box(840,-1.7,294,12,.56,156),box(956,-1.7,294,12,.56,156)],'ties');
 block(root,steel,[box(898,2.22,455,126,.23,13),box(898,2.38,455,11,.17,34)],'hitch');
 wheel(915.6,3.62,455,.12,60,dark);
 wheel(1006,1.45,444,1.01,112,dark);
 for(const z of [389,499])wheel(1006,1.45,z,1.15,7,pale);
 for(const z of [444,466]){
  wheel(915.6,3.62,z,.61,10,pale);
  // Common upper tangent between the two pitch circles.
  const span=block(root,rope,[box(0,-.07,0,113,.14,4.5)]);
  span.position.set(973.45/U,3.248,z/U);
  span.rotation.z=-.506;
  block(root,rope,[box(898,2.51,z,4.5,1.13,4.5)]);
  wheel(915.6,3.62,z,.63,4,rope);
  wheel(1006,1.45,z,1.145,4,rope);
 }
 block(root,dark,[box(1042,.24,510,8,1.32,10),box(1040,1.53,510,13,.13,12)],'saddle');
 block(root,pale,[box(1029,.27,517,18,.48,18)],'detached-housing');

 block(root,clay(0x53626b),[box(658,-13,857,8,12.95,10),box(763,-13,857,8,12.95,10)],'guides');
 block(root,pale,[box(664,-.29,525,336,.28,6),box(686,-.29,731,572,.28,6)],'bridge-lips');
 const glow=hatchGlow(plan.hatches);
 glow.mesh.userData.ragdollCollision=false;
 root.add(glow.mesh);
 return {
  root,state:'ready',ready:Promise.resolve(),
  light:{
   ambient:{sky:0xd9ecff,ground:0x8594a4,intensity:.86},
   key:{color:0xe1efff,intensity:1.55,from:[-8,16,-7]},
   fill:{color:0x96cad6,intensity:.78,from:[10,9,7]},
   rim:{color:0xc2d7ed,intensity:.62,from:[0,8,-11]},
   actors:.96,outside:0x0c1219,
  },
  lamps:[
   {x:898/U,y:3.3,z:564/U,color:0xd7efff,power:42,distance:6},
   {x:740/U,y:-3,z:314/U,color:0xffae60,power:64,distance:7},
   {x:1144/U,y:4,z:448/U,color:0xc2e6ff,power:56,distance:8},
   {x:380/U,y:4,z:628/U,color:0xc2e6ff,power:50,distance:8},
  ],
  sealedGates:{x:898/U,z:525/U,yaw:0,halfWidth:46/U,depthScale:.46,timer:[898/U,.017,550/U]},
  update({time,dt,incoming,reducedMotion,exitOpen,snapExit}){
   glow.update(time,dt,incoming,reducedMotion);
   const moved=door.update(dt,exitOpen,snapExit||reducedMotion);
   // Concertina into the two jambs without sliding out above the well.
   if(moved)for(const leaf of leaves){
    leaf.scale.x=1-.64*Math.abs(leaf.position.x*U-898)/48;
    leaf.updateMatrix();leaf.updateMatrixWorld(true);
   }
   return moved;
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
