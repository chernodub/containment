import * as T from 'three';
import type {MapBuilder} from './contract';
import {block,clay,greybox} from './greybox';
import {loadMapModel} from './model';
import {hatchGlow} from './hatches';
import {slidingDoor} from './door';

const U=32;

/** Working volumes for the west slide, diagonal service truck and east receiver. */
export const shieldingGate:MapBuilder=plan=>{
 const root=greybox(plan,['walls','floor']);
 const ready=loadMapModel(plan.id).then(model=>{root.add(model);});
 for(const c of plan.cover)block(root,clay(0x95856b),[[(c.x+c.width/2)/U,0,(c.y+c.height/2)/U,c.width/U,1.05,c.height/U]]);
 const iron=clay(0x31404e),jacket=clay(0x82789c),core=clay(0xc3bcd2);
 const bright=clay(0xe3ebec),rubber=clay(0x192534),ochre=clay(0xd19841);
 const light=clay(0xc8afff,2),wall=clay(0x627080),deck=clay(0x535f68);
 function bar(parent:T.Object3D,m:T.Material,x:number,z:number,y:number,w:number,d:number,h:number,name=''){
  return block(parent,m,[[x/U,y,z/U,w/U,h,d/U]],name);
 }
 function rotated(x:number,z:number,a:number){
  const group=new T.Group();
  group.position.set(x/U,0,z/U);
  group.rotation.y=a;
  root.add(group);
  return group;
 }
 // Cut the outside wall away where the parked machine defines the hull.
 const edges=plan.boundary;
 edges.forEach(({x,y},i)=>{
  const b=edges[(i+1)%edges.length],dx=b.x-x,dz=b.y-y;
  if(i>=23&&i<=28||i===8||i===9||i===10||i===17||i===20)return;
  if(i===3){
   bar(root,wall,741,y-10,0,102,20,2.6);
   bar(root,wall,993,y-10,0,166,20,2.6);
   return;
  }
  const g=rotated((x+b.x)/2,(y+b.y)/2,-Math.atan2(dz,dx));
  bar(g,wall,0,-8,0,Math.hypot(dx,dz)+4,16,dx>0?2.45:.53);
 });
 for(const s of [-1,1]){
  bar(root,core,850+s*28,22,0,56,10,2.44,s<0?'door-left':'door-right');
  bar(root,iron,850+s*62,22,0,12,24,2.75);
 }
 bar(root,deck,850,-22,-.28,116,112,.27);
 const lens=new T.Group();lens.name='door-lamp';root.add(lens);
 bar(lens,new T.MeshBasicMaterial(),788,34,2.07,10,5,.19);
 const door=slidingDoor(root,58/U);
 // Incoming plant lock and two low, south-facing banks.
 bar(root,jacket,551,963,0,126,30,.42);
 bar(root,core,551,962,.4,110,12,.11);
 const lock=rotated(116,944,-Math.atan2(144,108));
 bar(lock,iron,0,8,0,180,16,1.1);
 bar(lock,core,0,1,.76,112,10,.23);
 bar(root,wall,219,605,0,85,18,1.55);
 const flank=rotated(313,662,-Math.atan2(97,122));
 bar(flank,wall,0,-13,0,160,26,.88);
 for(const h of plan.hatches)bar(root,rubber,h.x,h.y,.002,56,38,.016);
 const glow=hatchGlow(plan.hatches);
 glow.mesh.userData.ragdollCollision=false;
 root.add(glow.mesh);
 return {
  root,state:'ready',ready,
  light:{
   ambient:{sky:0xe9efff,ground:0x9888af,intensity:.86},
   key:{color:0xfff3dd,intensity:1.75,from:[-8,16,9]},
   fill:{color:0xacc5eb,intensity:.74,from:[10,8,6]},
   rim:{color:0xc2b1ff,intensity:1.12,from:[0,8,-11]},
   actors:.98,outside:0x0d1523,
   washes:[
    {x:720/U,z:538/U,width:6.6,depth:3.1,soft:3.4,color:0xa27bff,strength:1.55},
    {x:794/U,z:211/U,width:13,depth:7,soft:5,color:0xeceaff,strength:.44},
   ],
  },
  lamps:[
   {x:603/U,y:1.88,z:604/U,color:0xb89aff,power:20,distance:2.97},
   {x:835/U,y:1.88,z:600/U,color:0xb89aff,power:20,distance:2.97},
  ],
  sealedGates:{x:850/U,z:30/U,yaw:0,halfWidth:56/U,depthScale:.25,timer:[922/U,.017,66/U]},
  update({time,dt,incoming,reducedMotion,exitOpen,snapExit}){
   glow.update(time,dt,incoming,reducedMotion);
   return door.update(dt,exitOpen,snapExit);
  },
  dispose(){
   glow.dispose();
   const materials=new Set<T.Material>();
   root.traverse(o=>{
    if(o instanceof T.Mesh){
     o.geometry.dispose();
     materials.add(o.material);
    }
   });
   materials.forEach(m=>m.dispose());
  },
 };
};
