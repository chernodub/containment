import * as T from 'three';
import type {MapBuilder} from './contract';
import {block,clay,greybox,type Box} from './greybox';
import {loadMapModel} from './model';
import {slidingDoor} from './door';
import {hatchGlow} from './hatches';

const U=32;

/** Sightline study. All coordinates along the train are relative to its front face. */
export const swarmJunction:MapBuilder=plan=>{
 const root=greybox(plan,['walls']);
 const lining=clay(0x414d57),edge=clay(0x86919a),iron=clay(0x27323b);
 const rib=clay(0x81645d);
 const spans:Box[]=[];
 for(const [i,p] of plan.boundary.entries()){
  const q=plan.boundary[(i+1)%plan.boundary.length];
  if(i===4||i===5||(p.y===42&&q.y===42)||i===plan.boundary.length-1)continue;
  const dx=q.x-p.x,dz=q.y-p.y;
  const wall=block(root,lining,[[0,-.52,-.22,Math.hypot(dx,dz)/U+.15,dx>0?3.15:1.04,.44]]);
  wall.position.set((p.x+q.x)/64,0,(p.y+q.y)/64);
  wall.rotation.y=-Math.atan2(dz,dx);
 }
 // Keep the full blocking footprint, with a low north toe for the crawler's legs.
 for(const c of plan.cover){
  const x=(c.x+c.width/2)/U,z=(c.y+c.height/2)/U;
  spans.push([x,0,z,c.width/U,.16,c.height/U],
   [x,.12,z+.39,c.width/U-.04,.54,c.height/U-.82]);
 }
 block(root,rib,spans,'anchors');
 block(root,edge,plan.hatches.map(h=>[h.x/U,-.09,h.y/U,2,.10,1.52]),'hatch-rims');
 block(root,iron,plan.hatches.map(h=>[h.x/U,-.04,h.y/U,1.72,.058,1.27]),'hatch-mouths');
 block(root,edge,[[0,-.5,447/U,1.04,.512,100/U],[900/U,-.58,-.2,4.4,.592,3.08]],'thresholds');
 block(root,lining,[[.25,0,364/U,.5,1.1,2.1],[.25,0,560/U,.5,1.1,4],
  [842/U,0,34/U,.75,2.7,.6],[958/U,0,34/U,.75,2.7,.6]]);
 for(const [n,x] of [['left',872],['right',928]] as const)
  block(root,edge,[[x/U,0,33/U,1.75,2.41,.2]],'door-'+n);
 const door=slidingDoor(root,58/U);
 const tissue:T.MeshBasicMaterial[][]=[];
 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  for(const name of ['throat','return-vein','outer-vein']){
   const veins:T.MeshBasicMaterial[]=[];
   model.getObjectByName(name)?.traverse(o=>{
    if(o instanceof T.Mesh&&o.material.name==='glow'){
     o.material=o.material.clone();
     veins.push(o.material);
    }
   });
   tissue.push(veins);
  }
 });
 const glow=hatchGlow(plan.hatches);
 glow.mesh.userData.ragdollCollision=false;
 root.add(glow.mesh);
 return {
  root,state:'ready',ready,
  light:{
   ambient:{sky:0xe4f0fe,ground:0x9d8c99,intensity:.91},
   key:{color:0xfff0de,intensity:1.73,from:[-8,16,6]},
   fill:{color:0x99d5cf,intensity:.82,from:[10,9,7]},
   rim:{color:0xceb5d0,intensity:.84,from:[0,8,-11]},
   actors:.98,outside:0x101822,
  },
  lamps:[
   {x:10.91,y:1.75,z:12.48,color:0xffce84,power:12,distance:2.79},
   {x:15.10,y:2.15,z:11.10,color:0xd9f899,power:10,distance:3.37},
  ],
  sealedGates:{x:900/U,z:40/U,yaw:0,halfWidth:56/U,depthScale:.25,timer:[972/U,.017,75/U]},
  update({time,dt,incoming,reducedMotion,exitOpen,snapExit}){
   glow.update(time,dt,incoming,reducedMotion);
   for(const [i,veins] of tissue.entries()){
    const breath=reducedMotion ? .5 : .5+.5*Math.cos(time*1.36-i*.36);
    for(const vein of veins)vein.color.setScalar(.87+.91*breath*breath);
   }
   return door.update(dt,exitOpen,snapExit);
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
