import * as T from 'three';
import type {MapBuilder} from './contract';
import {block,clay,greybox} from './greybox';
import {hatchGlow} from './hatches';

const U=32;
const x=626/U,z=598/U;

/** Scale study of the Annulus spindle with the shielding off. All the hot parts stay below shots. */
function bareSpindle(root:T.Group){
 const dark=clay(0x28213d),enamel=clay(0xece7ff),brass=clay(0xdaa567);
 const live=clay(0xff9a4f,2),steel=clay(0xb9c4c4);
 function disc(material:T.Material,cx:number,bottom:number,top:number,r:number,sides=32){
  const mesh=new T.Mesh(new T.CylinderGeometry(r,r,top-bottom,sides),material);
  mesh.position.set(cx,(bottom+top)/2,z);
  mesh.castShadow=mesh.receiveShadow=true;
  root.add(mesh);
  return mesh;
 }
 disc(dark,x,-13.96,-4.78,1.14);
 disc(steel,x,-5.22,-4.12,.87);
 disc(live,x,-4.22,-.20,.478);
 for(const side of [-1,1]){
  const h=side<0?-.932:-2.265;
  disc(dark,x+side*.45,h-.26,h+.05,1.14);
  disc(enamel,x+side*.45,h+.005,h+.217,1.14);
  block(root,brass,[[x+side*1.34,h-.235,z,.69,.53,.50]]);
  disc(steel,x+side*1.32,h+.265,h+.44,.114,8);
  block(root,steel,[-1,1].map(s=>[x+side*1.9,h-.207,z+s*.295,1.27,.34,.216]));
  block(root,dark,[
   [x+side*2.51,-13.97,z,.58,14.17+h,1.28],
   [x+side*3.65,h-.66,z,2.38,.8,.91],
  ]);
 }
 disc(dark,x,-.32,-.113,.52);
 disc(live,x,-.148,-.06,.38);
 for(const a of [30,150,270]){
  const arm=block(root,steel,[[.33,-.18,0,.37,.145,.125]]);
  arm.position.set(x,0,z);
  arm.rotation.y=T.MathUtils.degToRad(a);
 }
 disc(brass,x,-.13,-.024,.18,6);
}

/** Walkable plate and machinery envelopes for layout review. */
export const overloadFloor:MapBuilder=plan=>{
 const root=greybox(plan);
 const armour=clay(0x9a8dae),rubber=clay(0x242737),brass=clay(0xb68b60);
 block(root,rubber,[[plan.width/64,-14.4,plan.height/64,plan.width/U,.60,plan.height/U]],'receiving-deck');
 bareSpindle(root);
 for(const r of plan.cover){
  const cx=(r.x+r.width/2)/U,cz=(r.y+r.height/2)/U;
  // The runner stays low under a crawler's feet. Put the bulk of the motor further south.
  block(root,armour,[
   [cx,-.24,cz,r.width/U,.48,r.height/U],
   [cx,.18,cz+.34,r.width/U-.08,.69,r.height/U-.84],
  ],'drive');
  block(root,brass,[[cx,.81,cz+.37,r.width/U-.25,.36,r.height/U-1.42]]);
 }
 // Placeholders for the retracted leaves, seated in the two drops.
 block(root,armour,[
  [797/U,-3.3,509/U,2.38,2.98,1.78],
  [534/U,-4.1,262/U,4.52,3.8,2.42],
 ]);
 block(root,rubber,plan.hatches.map(h=>[h.x/U,-.18,h.y/U,2,.19,1.45]),'ingress');
 const glow=hatchGlow(plan.hatches);
 glow.mesh.userData.ragdollCollision=false;
 root.add(glow.mesh);
 // The near and far sockets are flush. Keep the floor controls completely exposed.
 for(const p of plan.places){
  const cx=(p.x+p.width/2)/U,cz=(p.y+p.height/2)/U;
  block(root,brass,[-1,1].map(s=>[cx+s*1.36,-.16,cz,.28,.175,2.2]));
 }
 block(root,brass,[[plan.exit.x/U,-.12,plan.exit.y/U,2,.133,1.3]],'relay');
 block(root,rubber,[-1,1].map(s=>[(472+s*29)/U,-.16,1001/U,58/U,2.56,.5]),'closed-entry');
 return {
  root,state:'ready',ready:Promise.resolve(),
  light:{
   ambient:{sky:0xe9efff,ground:0x9588a6,intensity:.84},
   key:{color:0xfff0d7,intensity:1.75,from:[-8,16,9]},
   fill:{color:0xacc5eb,intensity:.69,from:[10,8,6]},
   rim:{color:0xc2b1ff,intensity:1.07,from:[0,8,-11]},
   actors:.98,outside:0x101524,
   washes:[{x,z,width:5,depth:4,soft:4,color:0xff9749,strength:.74}],
  },
  lamps:[
   {x,y:-1.38,z:z+.34,color:0xff9852,power:25,distance:3.6},
   {x,y:-2.72,z:z+.38,color:0xffbb60,power:21,distance:3.3},
  ],
  update({time,dt,incoming,reducedMotion}){
   glow.update(time,dt,incoming,reducedMotion);
   return false;
  },
  dispose(){
   glow.dispose();
   glow.mesh.dispose();
   const materials=new Set<T.Material>();
   root.traverse(o=>{if(o instanceof T.Mesh)materials.add(o.material);});
   materials.forEach(m=>m.dispose());
  },
 };
};
