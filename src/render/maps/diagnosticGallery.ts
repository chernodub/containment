import * as T from 'three';
import type {MapBuilder} from './contract';
import {cellGreybox} from './diagnosticCellGreybox';
import {slidingDoor} from './door';
import {block,clay,greybox} from './greybox';
import {hatchGlow} from './hatches';

const U=32;

/** Review blockout. Keep the two long sightlines and the height of the cutaway in play. */
export const diagnosticGallery:MapBuilder=plan=>{
 const root=greybox(plan,['walls','solid-0']);
 const wall=clay(0x75848d),dark=clay(0x303f48),pale=clay(0xa6c2c7);
 const {exit,boundary}=plan;
 const lockX=exit.x/U,lockZ=Math.min(...boundary.map(p=>p.y))/U;
 for(let i=0;i<boundary.length;i++){
  const a=boundary[i],b=boundary[(i+1)%boundary.length],dx=b.x-a.x,dz=b.y-a.y;
  if(a.y===lockZ*U&&b.y===a.y){
   const side=(dx/U-3.5)/2;
   for(const sign of [-1,1]){
    block(root,wall,[[lockX+sign*(1.75+side/2),0,lockZ-.25,side,3,.5]]);
    block(root,pale,[[lockX+sign*.875,0,lockZ-.12,1.75,2.52,.23]],sign<0?'door-left':'door-right');
   }
   continue;
  }
  const span=Math.hypot(dx,dz);
  const panel=block(root,wall,[[0,0,-.17,span/U+.18,dx>0?2.45:.66,.34]]);
  panel.rotation.y=-Math.atan2(dz,dx);
  panel.position.set((a.x+b.x)/(2*U),0,(a.y+b.y)/(2*U));
 }
 block(root,dark,[[lockX,-.4,lockZ-2.1,3.54,.38,4.24]]);
 block(root,new T.MeshBasicMaterial(),[[lockX,2.75,lockZ-.1,1.1,.14,.19]],'door-lamp');
 const door=slidingDoor(root,1.82);
 const bench=plan.solids[0],x=(bench.x+bench.width/2)/U,z=(bench.y+bench.height/2)/U;
 block(root,dark,[[x,0,z,bench.width/U-.06,.89,bench.height/U-.06]],'service-stand');
 const hull=new T.Mesh(new T.CylinderGeometry(.92,.92,6.42,12),pale);
 hull.rotation.z=Math.PI/2;
 hull.position.set(x,1.81,z-.17);
 hull.castShadow=hull.receiveShadow=true;
 root.add(hull);
 block(root,wall,[[x-2.4,1.15,z+.68,2.35,.61,.58],[x-2.4,1.15,z-1.04,2.35,.61,.58]]);
 block(root,dark,[[x-2.3,.8,z+1,1.66,.35,.61]]);
 // Turn the cutaway up toward the player, clear of the arrival title.
 const face=new T.Group();
 face.position.set(x+.12,2.59,z+.385);
 face.rotation.x=-.9;
 root.add(face);
 block(face,dark,[[0,-.48,-.25,4.28,.96,.5]]);
 const live=new T.MeshBasicMaterial({color:0xb8ffef});
 block(face,live,[[0,-.38,0,4,.12,.08],[0,-.06,0,4,.12,.08],[0,.26,0,4,.12,.08]]);
 const [cell,pump]=plan.cover;
 cellGreybox(root,cell);
 block(root,clay(0x947b60),[[(pump.x+pump.width/2)/U,0,(pump.y+pump.height/2)/U,pump.width/U,.84,pump.height/U]],'pump');
 const glow=hatchGlow(plan.hatches);
 glow.mesh.userData.ragdollCollision=false;
 root.add(glow.mesh);
 return {
  root,state:'ready',ready:Promise.resolve(),
  light:{
   ambient:{sky:0xbad8e9,ground:0x536069,intensity:.86},
   key:{color:0xe1f0ff,intensity:1.55,from:[-8,17,-8]},
   fill:{color:0xb5cddd,intensity:.88,from:[10,8,7]},
   rim:{color:0xb7e6ea,intensity:.6,from:[0,8,-11]},
   actors:.96,outside:0x0d1520,
  },
  lamps:[
   {x,y:2.1,z:z+1.36,color:0xb8ffe9,power:25,distance:4.7},
   {x:lockX,y:2.82,z:lockZ+.4,color:0xaadfff,power:35,distance:4.5},
  ],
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
