import * as T from 'three';
import type {MapBuilder} from './contract';
import {block,clay,greybox,type Box} from './greybox';
import {loadMapModel} from './model';

/** Blockout for judging the layout. The authored models replace all of it. */
export const awakeningBay:MapBuilder=plan=>{
 const root=greybox(plan,[0,1]);
 const frame=clay(0xc3ccd2),steel=clay(0x6f7a83),pod=clay(0x93a7b4),ice=clay(0x9fe4ff,1.1),warm=clay(0xffb066,2.2),cut=clay(0x1b1014),cloth=clay(0xb9b3a4),soft=clay(0x8a7c6c);
 // Recovery has its own floor, so the two halves read as two places.
 block(root,soft,[[33.4,.004,18.3,13.2,.02,33.9]]);
 const ready=loadMapModel(plan.id).then(model=>{root.add(model);});
 // Five cradles made ready for pods that never came: low saddles, hoses coiled,
 // a folded blanket on each shelf.
 for(let i=0;i<5;i++){
  const x=i<3?10.3+i*1.95:21.3+(i-3)*2.45,z=24.55;
  block(root,steel,[[x,0,z,1.1,.3,2.7],[x-.62,.3,z-.8,.22,.4,.3],[x+.62,.3,z-.8,.22,.4,.3],[x-.62,.3,z+.8,.22,.4,.3],[x+.62,.3,z+.8,.22,.4,.3]]);
  block(root,pod,[[x,.3,z-.8,1.1,.16,.3],[x,.3,z+.8,1.1,.16,.3]]);
  block(root,frame,[[x,.3,z+1.35,1.3,.22,.4]]);
  block(root,cloth,[[x,.52,z+1.35,.7,.16,.34]]);
 }
 block(root,cut,plan.hatches.map((h):Box=>[h.x/32,.03,h.y/32,1.5,.04,1.2]));
 // Fixed lamp beside the exit, and the recovery trolley.
 block(root,warm,[[28.1,2.5,1.45,.7,.45,.2]]);
 block(root,steel,[[28.1,2.3,1.35,.9,.85,.14],[37.6,.1,2.7,1.5,.85,.75]]);
 const flood=new T.SpotLight(0xffa050,900,40,.62,.75,1.7);
 flood.position.set(28.3,3.4,2.2);flood.target.position.set(29.6,0,22);root.add(flood,flood.target);
 const door=new T.Group();door.position.set(plan.exit.x/32,0,.35);root.add(door);
 block(door,frame,[[-1.5,0,0,.4,3.3,.5],[1.5,0,0,.4,3.3,.5],[0,2.9,0,3.4,.5,.5]]);
 const leaf=block(door,steel,[[0,0,0,2.6,2.9,.2]]);
 return {
  root,door,state:'ready',ready,
  lamps:[
   {x:28.4,y:2.3,z:2.6,color:0xffa65c,gain:2.2,distance:9},
   {x:32.4,y:3.4,z:15,color:0xffb27a,gain:1.1,distance:11},
   {x:16.6,y:1.4,z:15.6,color:0xa8e6ff,gain:1.5,distance:8},
   {x:17.2,y:-2,z:11.5,color:0x7ccfff,gain:1.6,distance:9},
  ],
  update({exitOpen}){leaf.position.y=exitOpen?2.9:0;},
  dispose(){},
 };
};
