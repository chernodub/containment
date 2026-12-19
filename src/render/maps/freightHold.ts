import * as T from 'three';
import type {MapPlan} from '../../game/maps/contract';
import type {MapBuilder,MapLight} from './contract';
import {slidingDoor} from './door';
import {loadMapModel} from './model';
import {freightStackStudy} from './freightStackStudy';
import {block,clay,greybox} from './greybox';
import {hatchGlow} from './hatches';

const U=32;
const LIGHT:MapLight={
 ambient:{sky:0xa0b5cd,ground:0x435065,intensity:1.04},
 key:{color:0xffd69a,intensity:2.06,from:[-10,15,-8]},
 fill:{color:0x9ab8cd,intensity:.74,from:[11,10,8]},
 rim:{color:0x9cc7dc,intensity:.42,from:[2,8,-11]},
 actors:.92,outside:0x0d1520,
 washes:[
  {x:524/U,z:476/U,width:3.85,depth:3.65,soft:2.4,color:0xbbdeff,strength:.70},
  {x:868/U,z:852/U,width:3.4,depth:4,soft:3.8,color:0xffbf78,strength:1.05},
 ],
};

/** Keep both thresholds physically open in the study, with a working pressure door. */
function shell(root:T.Group,plan:MapPlan){
 const wall=clay(0x465964),returns=clay(0x35444f),leaf=clay(0x9ca5a7);
 const hull=plan.boundary;
 for(const [i,a] of hull.entries()){
  const b=hull[(i+1)%hull.length];
  if(a.x===32&&b.x===32||a.y===988&&b.y===988)continue;
  const dx=b.x-a.x,dz=b.y-a.y,length=Math.hypot(dx,dz);
  const part=block(root,wall,[[0,0,-.17,length/U+.34,dx>0?3.5:.65,.34]],'bulkhead');
  part.position.set((a.x+b.x)/(2*U),0,(a.y+b.y)/(2*U));
  part.rotation.y=-Math.atan2(dz,dx);
 }
 const z=plan.exit.y/U;
 block(root,returns,[
  [-1,-.38,z,4.1,.38,7],[-1,0,z-2.61,4.1,3.2,2.1],[-1,0,z+2.61,4.1,.77,2.1],
  [864/U,-.38,32.86,7.37,.38,4.1],
 ],'adjoining-decks');
 block(root,leaf,[[.68,0,z-.78,.35,2.96,1.56]],'door-left');
 block(root,leaf,[[.68,0,z+.78,.35,2.96,1.56]],'door-right');
 const indicator=new T.MeshBasicMaterial();
 block(root,indicator,[[1.04,2.57,z-1.92,.1,.18,.56]],'door-lamp');
 const door=slidingDoor(root,1.65,'z');
 indicator.dispose();

 // Pick up the starboard roller bed from the Armory, leaving the center open.
 block(root,returns,Array.from({length:12},(_,i)=>[924/U,-.07,(1002-i*16)/U,1.6,.089,.26] as const),'roller-bed');
 block(root,returns,plan.hatches.map(h=>[h.x/U,-.04,h.y/U,1.45,.058,1.42] as const),'hatch-mouths');
 return door;
}

/** Greybox for the court, crane return and cut load, using the shipping camera. */
export const freightHold:MapBuilder=plan=>{
 const root=greybox(plan,['walls','solid-0']);
 const door=shell(root,plan);
 const ready=loadMapModel(plan.id).then(model=>{root.add(model);});
 freightStackStudy(root,plan);
 const glow=hatchGlow(plan.hatches);
 root.add(glow.mesh);
 return {
  root,state:'ready',ready,light:LIGHT,
  lamps:[
   {x:890/U,y:3.98,z:704/U,color:0xd9efff,power:13,distance:4.5},
   {x:718/U,y:4.7,z:416/U,color:0xffae5f,power:66,distance:7.34},
   {x:55/U,y:3.1,z:465/U,color:0xffc478,power:38,distance:4.8},
  ],
  update({time,dt,incoming,reducedMotion,exitOpen,snapExit}){
   door.update(dt,exitOpen,snapExit);
   glow.update(time,dt,incoming,reducedMotion);
  },
  dispose(){
   glow.dispose();
   const materials=new Set<T.Material>();
   root.traverse(object=>{
    if(object instanceof T.InstancedMesh)object.dispose();
    if(object instanceof T.Mesh)for(const material of Array.isArray(object.material)?object.material:[object.material])materials.add(material);
   });
   materials.forEach(m=>m.dispose());
  },
 };
};
