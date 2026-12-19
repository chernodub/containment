import type * as T from 'three';
import type {MapPlan} from '../../game/maps/contract';
import {block,clay,type Box} from './greybox';

export function checkpointCover(root:T.Group,plan:MapPlan):void {
 const steel=clay(0x374652),silver=clay(0xe0e8ec),dark=clay(0x101920);
 // Local boxes use native units, with the pivot on the deck for angled pieces.
 function place(name:string,material:T.Material,x:number,z:number,boxes:Box[],yaw=0){
  const mesh=block(root,material,boxes.map(([a,b,c,w,h,d]):Box=>[a/32,b/32,c/32,w/32,h/32,d/32]),name);
  mesh.position.set(x/32,0,z/32);
  mesh.rotation.y=yaw;
 }

 const [roller,left,right,line]=plan.cover;
 const rx=roller.x+roller.width/2,rz=roller.y+roller.height-12;
 place('inspection bed',steel,rx,rz,[
  [0,0,-10,150,1,44],[0,.5,0,148,26.5,22],
 ]);
 place('roller slats',silver,rx,rz,Array.from({length:12},(_,i):Box=>[(i-5.5)*12,26,0,10,4.5,21]));

 for(const step of [left,right]){
  const x=step.x+step.width/2,z=step.y+step.height-17;
  place('shield foot',steel,x,z,[[0,0,-10,62,1,52]]);
  place('angled shield',steel,x,z,[[0,.5,0,60,30.5,12]],.32);
  place('shield face',silver,x,z,[[0,7,6,56,25,3]],.32);
 }

 // Keep the crew's equipment visible from the south, behind the tall front faces.
 const {x,y:z,width,height}=line,span=width/4,front=z+height;
 place('watch platform',steel,x,z,[[width/2,0,height/2+3,width,2,height-6]]);
 for(let i=0;i<4;i++){
  const cx=x+(i+.5)*span;
  place('post brace',dark,cx,front,[
   [0,1,-17,span-2,28,18],[-8,1,-30,4,16,19],[8,1,-30,4,16,19],
  ]);
  place('ballistic panel',silver,cx,front,[
   [0,3,-6,span-1,29,6],[0,28,-14,span-1,5,18],
  ]);
  if(i===0||i===3)place('south firing port',dark,cx,front,[[0,18,-3,19,10,5]]);
 }
 place('reload box',clay(0x827658),x+94,z+26,[[0,1,0,39,12,25]]);
 place('abandoned gun',dark,x+94,z+26,[
  [-9,12,1,14,4,6],[7,13,1,20,2,2],[-8,12,5,5,3,5],
 ],.18);
 place('magazine',dark,x+99,z+18,[[0,12,0,7,3,4]],-.24);

 // A fallen tripod rakes the rear of the post.
 for(const angle of [-.42,0,.42]){
  place('folded tripod leg',dark,x+35,z+24,[[-16,1.7,0,32,3,3]],angle);
 }
 place('fallen lamp',steel,x+41,z+24,[[0,1,0,16,12,22]]);
 place('lamp lens',clay(0xf6fdff,2.1),x+48,z+24,[[0,5,0,6,9,18]]);

 place('fallen louver',steel,862,416,[
  [-26,0,0,4,1,32],[26,0,0,4,1,32],
  [0,0,-14,49,1.3,4],[0,0,14,49,1.3,4],
  ...[-8,0,8].map((v):Box=>[0,0,v,49,.7,4]),
 ],-.29);
}
