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
  [0,0,-13,150,3,48],[0,2,0,148,25,22],
 ]);
 place('roller slats',silver,rx,rz,Array.from({length:12},(_,i):Box=>[(i-5.5)*12,26,0,10,4.5,21]));

 for(const step of [left,right]){
  const x=step.x+step.width/2,z=step.y+step.height-17;
  place('shield foot',steel,x,z,[[0,0,-12,62,4,55]]);
  place('angled shield',steel,x,z,[[0,3,0,60,28,12]],.32);
  place('shield face',silver,x,z,[[0,7,6,56,25,3]],.32);
 }

 const x=line.x,z=line.y;
 const span=line.width/4;
 for(let i=0;i<4;i++){
  const cx=x+(i+.5)*span;
  place('post brace',steel,cx,z,[
   [0,0,35,span-2,3,68],[0,2,46,span-1,29,34],
  ]);
  place('ballistic panel',silver,cx,z,[
   [0,6,63,span-3,26,6],[0,30,46,span-3,3,35],
  ]);
  if(i===1||i===3)place('south firing port',dark,cx,z,[[0,19,66,29,9,6]]);
 }
 place('abandoned gun',dark,x,z,[[112,2,27,6,6,23],[112,5,20,11,5,12]]);
 place('reload box',steel,x,z,[[135,2,17,21,13,16]]);

 // The lamp lies across the north lip with its lens facing east.
 for(const angle of [-.36,0,.36]){
  place('folded tripod leg',dark,x+19,z+9,[[-9,2.7,0,18,2,2]],angle);
 }
 place('fallen lamp',steel,x+25,z+9,[[0,2,0,13,9,11]]);
 place('lamp lens',clay(0xfff4ce,.85),x+32,z+9,[[0,3,0,3,7,10]]);

 place('fallen louver',steel,862,375,[
  [-26,0,0,4,1,32],[26,0,0,4,1,32],
  [0,0,-14,49,1.3,4],[0,0,14,49,1.3,4],
  ...[-8,0,8].map((v):Box=>[0,0,v,49,.7,4]),
 ],-.29);
}
