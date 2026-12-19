import * as T from 'three';
import type {MapBuilder,MapLight} from './contract';
import {block,clay,greybox} from './greybox';
import {blockArmoryProps} from './armoryProps';
import {hatchGlow} from './hatches';
import {slidingDoor} from './door';

const U=32;
const LIGHT:MapLight={
 ambient:{sky:0x9bacc3,ground:0x414c5b,intensity:1.04},
 key:{color:0xf2f9ff,intensity:1.8,from:[-8,20,6]},
 fill:{color:0x6190af,intensity:.65,from:[11,10,8]},
 rim:{color:0x93d1ed,intensity:.48,from:[2,8,-11]},
 actors:.9,outside:0x070d15,
 washes:[
  {x:445/U,z:402/U,width:3,depth:2.4,soft:2.6,color:0xfff0ce,strength:.8},
  {x:430/U,z:685/U,width:10,depth:1.2,soft:2.4,color:0xc2e0f2,strength:1.1},
 ],
};

/** Full-size working volumes for the two returns and the heavy's impact walls. */
export const armory:MapBuilder=plan=>{
 const root=greybox(plan,['walls']);
 const steel=clay(0x536874),lip=clay(0xb6ced8),dark=clay(0x202c36);
 const edges=plan.boundary;
 function wall(x:number,y:number,endX:number,endY:number,h:number,m=steel){
  const length=Math.hypot(endX-x,endY-y);
  const depth=m===lip?1.52:.68;
  const piece=block(root,m,[[0,-.18,-depth/2,length/U+.05,h+.18,depth]]);
  piece.rotation.y=-Math.atan2(endY-y,endX-x);
  piece.position.set((x+endX)/2/U,0,(y+endY)/2/U);
 }
 const doorX=plan.exit.x;
 edges.forEach(({x,y},i)=>{
  const b=edges[(i+1)%edges.length];
  if(x===174&&x===b.x)return; // The parked slab and sockets occupy the jambs.
  if(y===380&&y===b.y)return wall(x,y,131,y,1.8);
  if(y===596&&y===b.y)return wall(131,y,b.x,y,.65);
  if(x<doorX&&b.x>doorX&&y===b.y){
   wall(x,y,doorX-48,y,3);
   wall(doorX+48,y,b.x,b.y,3);
  }else if(y===686&&y===b.y||x===1184&&x===b.x){
   wall(x,y,b.x,b.y,y===686?1.06:1.75,lip);
  }else wall(x,y,b.x,b.y,b.x>x?3:.8);
 });
 blockArmoryProps(root);
 // Lower the north end to expose feet directly behind it.
 const bench=plan.cover[3];
 const center=(bench.x+bench.width/2)/U;
 const top=(bench.y+bench.height/2+20)/U;
 block(root,steel,[
  [center,0,top,bench.width/U,.93,(bench.height-40)/U],
  [center,0,(bench.y+21)/U,bench.width/U,.43,42/U],
 ]);
 block(root,lip,[[center,.89,top,(bench.width-2)/U,.17,(bench.height-42)/U]]);
 const glow=hatchGlow(plan.hatches);
 root.add(glow.mesh);
 for(const h of plan.hatches){
  const side=h.faces==='west';
  block(root,dark,[[h.x/U,-.12,h.y/U,side?1:2.6,.15,side?2.6:1]]);
 }
 for(const s of [-1,1]){
  block(root,dark,[[(doorX+s*24)/U,-.12,1.18,1.5,2.85,.56]],s<0?'door-left':'door-right');
 }
 const signal=new T.MeshBasicMaterial();
 block(root,signal,[[(doorX-62)/U,2.97,1.21,.65,.14,.42]],'door-lamp');
 const exit=slidingDoor(root,1.55);
 signal.dispose();
 return {
  root,state:'ready',ready:Promise.resolve(),light:LIGHT,
  lamps:[
   {x:419/U,y:1.9,z:402/U,color:0xffbe72,power:13,distance:3},
   {x:480/U,y:2.28,z:446/U,color:0xffb76b,power:16,distance:3.4},
  ],
  update({time,dt,incoming,reducedMotion,exitOpen,snapExit}){
   exit.update(dt,exitOpen,snapExit);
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
