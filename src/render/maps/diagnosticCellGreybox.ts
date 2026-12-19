import * as T from 'three';
import type {Rect} from '../../game/roguelike/types';
import {block,clay,type Box} from './greybox';

const U=32;

export function cellGreybox(root:T.Group,rect:Readonly<Rect>):void{
 const x=(rect.x+rect.width/2)/U,z=(rect.y+rect.height/2)/U;
 const w=rect.width/U,d=rect.height/U,h=2.1,seal=.075;
 const rim=(y:number,height:number,t:number):Box[]=>[
  [x,y,z-(d-t)/2,w,height,t],[x,y,z+(d-t)/2,w,height,t],
  [x-(w-t)/2,y,z,t,height,d-2*t],[x+(w-t)/2,y,z,t,height,d-2*t],
 ];
 block(root,clay(0x84959c,.12),rim(0,seal,.105),'cell-toe-seal');

 const glass=(rows:Box[],opacity:number,name:string,side:T.Side)=>{
  const material=new T.MeshBasicMaterial({color:0xbce7f3,transparent:true,opacity,depthWrite:false,side});
  const mesh=block(root,material,rows,name);
  mesh.castShadow=mesh.receiveShadow=false;
  mesh.userData.ragdollCollision=false;
 };
 // Both faces of the shell contribute a light tint along the sightline.
 glass([[x,seal/2,z,w,h-seal/2,d]],.055,'cell-glazing',T.DoubleSide);
 const t=.026,edges=rim(h-t,t,t);
 for(const face of [z-d/2+t/2,z+d/2-t/2]){
  for(const post of [x-w/2+t/2,x-w/6,x+w/6,x+w/2-t/2]){
   edges.push([post,seal,face,t,h-t-seal,t]);
  }
 }
 glass(edges,.29,'cell-edge-reflections',T.FrontSide);
}
