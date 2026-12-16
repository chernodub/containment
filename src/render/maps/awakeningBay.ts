import * as T from 'three';
import type {MapBuilder} from './contract';
import {block,clay,greybox,type Box} from './greybox';

/** Blockout for judging the layout. The authored models replace all of it. */
export const awakeningBay:MapBuilder=plan=>{
 const root=greybox(plan);
 const frame=clay(0xc3ccd2),steel=clay(0x6f7a83),pod=clay(0x93a7b4),ice=clay(0x9fe4ff,1.1),warm=clay(0xffb066,2.2),cut=clay(0x1b1014),cloth=clay(0xb9b3a4),soft=clay(0x8a7c6c);
 const [west,east,north,south]=[8.75,25.6,9.06,16.25];
 // Recovery has its own floor, so the two halves read as two places.
 block(root,soft,[[33.4,.004,18.3,13.2,.02,33.9]]);
 // Rail around the well, broken where something climbed out.
 const rail:Box[]=[],mid=(north+south)/2,deep=south-north;
 for(const z of [north,south])rail.push([(west+east)/2,.95,z,east-west,.07,.07],[(west+east)/2,0,z,east-west,.2,.3]);
 rail.push([west,.95,mid,.07,.07,deep],[west,0,mid,.3,.2,deep],[east,0,mid,.3,.2,deep],[east,.95,south-1.5,.07,.07,3],[east,.95,north+.8,.07,.07,1.6]);
 for(let x=west;x<=east+.1;x+=2.1)rail.push([x,0,north,.08,1,.08],[x,0,south,.08,1,.08]);
 block(root,steel,rail);
 // Gantry: leg frames on rails, twin girders, trolley and hoist.
 const beams:Box[]=[],z=14.4;
 for(const x of [8.1,26.25])beams.push([x,0,z,.5,.45,4],[x,.45,z-1.5,.42,3.2,.5],[x,.45,z+1.5,.42,3.2,.5],[x,3.6,z,.55,.55,3.6]);
 beams.push([17.2,3.75,z-.65,18.9,.7,.36],[17.2,3.75,z+.65,18.9,.7,.36],[16.6,3.9,z,2.2,.95,1.9]);
 block(root,frame,beams);
 block(root,steel,[[15.9,2,z,.06,1.9,.06],[17.3,2,z,.06,1.9,.06],[16.6,1.85,z,1.8,.26,.5]]);
 // Your pod, hanging open in its yoke and tipped towards the camera.
 const hung=new T.Group();hung.position.set(16.6,.2,14.6);hung.rotation.x=.62;root.add(hung);
 block(hung,pod,[[0,-.35,-.1,1.35,.5,2.7],[-.62,0,-.1,.14,.5,2.7],[.62,0,-.1,.14,.5,2.7]]);
 block(hung,ice,[[0,.16,-.1,1.05,.04,2.4]]);
 const lid=new T.Group();lid.position.set(-.7,.5,-.1);lid.rotation.z=2.3;hung.add(lid);
 block(lid,frame,[[.65,0,0,1.3,.12,2.6]]);
 // Racks of waiting pods on the well's north wall.
 const racks:Box[]=[],lights:Box[]=[];
 for(let tier=0;tier<5;tier++)for(let i=0;i<9;i++){
  const x=9.9+i*1.85,y=-2.6-tier*2.1;
  if((tier*9+i)%11===4)continue;
  racks.push([x,y,north+.7,1.4,.95,1.4]);lights.push([x,y+.35,north+1.43,.9,.22,.04]);
 }
 block(root,pod,racks);block(root,ice,lights);
 block(root,steel,Array.from({length:6},(_,i):Box=>[17.2,-1.7-i*2.1,north+.7,16.6,.16,1.7]));
 // Five cradles made ready for pods that never came: low saddles, hoses coiled,
 // a folded blanket on each shelf.
 for(let i=0;i<5;i++){
  const x=i<3?9+i*2.4:21.25+(i-3)*2.5,z=24.55;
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
  root,door,state:'ready',ready:Promise.resolve(),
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
