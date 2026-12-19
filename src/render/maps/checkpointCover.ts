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

 const [roller,left,right]=plan.cover;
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
}
