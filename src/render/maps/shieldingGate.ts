import * as T from 'three';
import type {MapBuilder} from './contract';
import {block,clay,greybox} from './greybox';
import {hatchGlow} from './hatches';
import {slidingDoor} from './door';

const U=32;

/** Working volumes for the west slide, diagonal service truck and east receiver. */
export const shieldingGate:MapBuilder=plan=>{
 const root=greybox(plan,['walls']);
 for(const c of plan.cover)block(root,clay(0x95856b),[[(c.x+c.width/2)/U,0,(c.y+c.height/2)/U,c.width/U,1.05,c.height/U]]);
 const iron=clay(0x31404e),jacket=clay(0x82789c),core=clay(0xc3bcd2);
 const bright=clay(0xe3ebec),rubber=clay(0x192534),ochre=clay(0xd19841);
 const light=clay(0xc8afff,2),wall=clay(0x627080),deck=clay(0x535f68);
 function bar(parent:T.Object3D,m:T.Material,x:number,z:number,y:number,w:number,d:number,h:number,name=''){
  return block(parent,m,[[x/U,y,z/U,w/U,h,d/U]],name);
 }
 function wheel(parent:T.Object3D,m:T.Material,x:number,z:number,y:number,r:number,d:number){
  const mesh=new T.Mesh(new T.CylinderGeometry(r/U,r/U,d/U,16).rotateX(Math.PI/2),m);
  mesh.castShadow=mesh.receiveShadow=true;
  mesh.position.set(x/U,y,z/U);
  parent.add(mesh);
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
 // Extend the slab exactly to the wheel line outside the playable polygon.
 const apron=new T.Shape(edges.slice(24,30).map(p=>new T.Vector2(p.x/U,-p.y/U)));
 apron.lineTo(252/U,-480/U);
 const support=new T.Mesh(new T.ExtrudeGeometry(apron,{depth:.42,bevelEnabled:false}).rotateX(-Math.PI/2).translate(0,-.42,0),deck);
 support.receiveShadow=true;
 root.add(support);
 bar(root,wall,219,605,0,85,18,1.55);
 const flank=rotated(313,662,-Math.atan2(97,122));
 bar(flank,wall,0,-13,0,160,26,.88);
 bar(root,iron,422,516,0,354,68,.41);
 bar(root,wall,272,570,0,70,88,1.53);
 bar(root,iron,955,546,0,230,112,.62);
 for(const x of [860,911,962,1013]){
  bar(root,jacket,x,563,.55,39,76,1.68);
  bar(root,core,x,570,2.21,18,57,.16);
 }
 // Flush tracks continue to the receiver across the one playable passage.
 for(const z of [561,585]){
  bar(root,iron,577,z,-.012,546,8,.025);
  bar(root,wall,577,z,.007,542,3,.015);
 }
 const slide=new T.Group();slide.name='shield-slide';root.add(slide);
 // Lift the nose 160 mm around the west axle. The dog normally passes
 // below the fixed stop. Jacked up, the two side faces take the thrust.
 const pitch=Math.atan2(.16,221/U);
 slide.rotation.z=pitch;
 slide.position.set((1-Math.cos(pitch))*342/U,-Math.sin(pitch)*342/U,0);
 bar(slide,jacket,453,573,.51,290,38,1.98);
 for(const x of [342,405,468,531]){
  bar(slide,core,x,574,2.47,48,31,.16);
  bar(slide,iron,x,593,.67,14,6,1.66);
 }
 for(const x of [342,563]){
  for(const z of [561,585])wheel(slide,rubber,x,z,.335,10,10);
  bar(slide,iron,x,573,.31,18,18,.27);
 }
 // Raised dog between two fixed stops on the drive. The nose is off its runner.
 bar(slide,ochre,524.3,592,2.38,20,16,.505);
 bar(root,iron,438,573,2.94,232,20,.28);
 for(const x of [502,542])bar(root,bright,x,590,2.91,20,21,.26);
 bar(root,iron,302,574,0,48,60,3.3);
 bar(slide,light,594,588,.53,10,21,1.86);
 bar(root,light,848,584,.34,11,45,1.94);

 const loader=rotated(490,656,Math.atan2(3,4));
 loader.name='freight-loader';
 const part=(m:T.Material,x:number,z:number,y:number,w:number,d:number,h:number)=>bar(loader,m,x,z,y,w,d,h);
 part(iron,-60,0,.26,112,46,.52);
 part(ochre,-96,0,.48,45,60,.94);
 part(ochre,-111,0,.23,18,56,.52);
 part(rubber,-65,0,.76,19,28,.19);
 part(rubber,-73,0,.89,6,28,.59);
 part(iron,-35,-6,.73,10,13,.62);
 part(bright,-34,-6,1.3,14,18,.08);
 part(iron,-6,0,.14,13,61,.38);
 part(ochre,0,0,.88,11,58,.28);
 for(const s of [-1,1]){
  for(const x of [-94,-21]){
   wheel(loader,rubber,x,26*s,17/U,17,14);
   wheel(loader,ochre,x,33*s,17/U,9,3);
  }
  part(iron,-10,25*s,.28,10,8,1.91);
  part(bright,-3,25*s,.44,5,5,1.6);
  part(bright,4,20*s,1.02,8,10,.56);
  part(bright,34,20*s,1.0,66,10,.19);
  // Two steel lands under the diagonal lifting yoke. Load runs back to the heels.
  part(ochre,57,20*s,1.18,17,16,.21);
  part(iron,61,20*s,1.36,9,12,.46);
 }
 part(core,63,0,1.79,18,60,.34);
 part(jacket,81,8,1.82,22,32,.28);
 bar(slide,jacket,554,602,1.64,33,34,.5);
 part(ochre,-8,0,2.1,16,61,.14);
 for(const h of plan.hatches)bar(root,rubber,h.x,h.y,.002,56,38,.016);
 const glow=hatchGlow(plan.hatches);
 glow.mesh.userData.ragdollCollision=false;
 root.add(glow.mesh);
 return {
  root,state:'ready',ready:Promise.resolve(),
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
   {x:606/U,y:2.31,z:600/U,color:0xb89aff,power:21,distance:3.6},
   {x:830/U,y:2.31,z:589/U,color:0xb89aff,power:19,distance:3.6},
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
