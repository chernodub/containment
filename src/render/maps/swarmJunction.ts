import * as T from 'three';
import type {MapBuilder} from './contract';
import {block,clay,greybox,type Box} from './greybox';
import {slidingDoor} from './door';
import {hatchGlow} from './hatches';

const U=32;

/** Sightline study. All coordinates along the train are relative to its front face. */
export const swarmJunction:MapBuilder=plan=>{
 const root=greybox(plan,['walls']);
 const lining=clay(0x414d57),edge=clay(0x86919a),iron=clay(0x27323b);
 const rib=clay(0x81645d),shell=clay(0xc9cfbf),dark=clay(0x152630);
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
 const track=new T.Group();
 track.position.set(292/U,0,391/U);
 track.rotation.y=Math.atan(1/3);
 root.add(track);
 block(track,iron,[[2.95,-1.34,0,11.44,.44,2.86]],'rail bed');
 block(track,edge,[-.69,.69].map(z=>[2.95,-.92,z,11.3,.26,.14]),'guide rails');
 block(track,lining,[[-2.62,-.86,0,.24,.98,2.88],[2.95,-.9,-1.73,11.45,1.92,.5]],'stop');
 block(track,dark,[[3.41,-.68,0,6.5,.66,1.93],[3.40,.46,0,6.76,1.04,2.08]],'running gear and glass');
 block(track,shell,[[3.40,-.03,0,6.8,.56,2.18],[3.40,1.43,0,6.8,.43,2.18],
  [.54,.5,0,.18,.98,2.17],[2.12,.5,0,.18,.98,2.17],[3.61,.5,0,.18,.98,2.17],
  [0,.5,0,.055,.98,.14]],'car envelope');
 for(const [x,h] of [[4.5,2.25],[5.65,2.41],[6.44,2.56]]){
  block(track,rib,[[x,-.74,1.17,.43,h+.74,.27],[x,-.74,-1.17,.43,h+.74,.27],
   [x,h-.28,0,.43,.3,2.49]],'clamp');
 }
 const glow=hatchGlow(plan.hatches);
 glow.mesh.userData.ragdollCollision=false;
 root.add(glow.mesh);
 return {
  root,state:'ready',ready:Promise.resolve(),
  light:{
   ambient:{sky:0xe4f0fe,ground:0x9d8c99,intensity:.91},
   key:{color:0xfff0de,intensity:1.73,from:[-8,16,6]},
   fill:{color:0x99d5cf,intensity:.82,from:[10,9,7]},
   rim:{color:0xceb5d0,intensity:.84,from:[0,8,-11]},
   actors:.98,outside:0x101822,
  },
  lamps:[],
  sealedGates:{x:900/U,z:40/U,yaw:0,halfWidth:56/U,depthScale:.25,timer:[972/U,.017,75/U]},
  update({time,dt,incoming,reducedMotion,exitOpen,snapExit}){
   glow.update(time,dt,incoming,reducedMotion);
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
