import * as T from 'three';
import type {MapBuilder} from './contract';
import {block,clay,greybox,type Box} from './greybox';

/** Blockout for judging the layout. The authored models replace all of it. */
export const awakeningBay:MapBuilder=plan=>{
 const root=greybox(plan);
 const frame=clay(0xc3ccd2),steel=clay(0x6f7a83),pod=clay(0x93a7b4),ice=clay(0x9fe4ff,1.1),warm=clay(0xffb066,2.2),cut=clay(0x1b1014),cloth=clay(0xb9b3a4),soft=clay(0x8a7c6c);
 const [west,east,north,south]=[9.5,24.69,9.06,16.25];
 // Recovery has its own floor, so the two halves read as two places.
 block(root,soft,[[33.4,.004,18.3,13.2,.02,33.9]]);
 // Rail around the well, broken where something climbed out.
 const rail:Box[]=[],mid=(north+south)/2,deep=south-north;
 for(const z of [north,south])rail.push([(west+east)/2,.95,z,east-west,.07,.07],[(west+east)/2,0,z,east-west,.2,.3]);
 rail.push([west,.95,mid,.07,.07,deep],[west,0,mid,.3,.2,deep],[east,0,mid,.3,.2,deep],[east,.95,south-1.5,.07,.07,3],[east,.95,north+.8,.07,.07,1.6]);
 for(let x=west;x<=east+.1;x+=2.1)rail.push([x,0,north,.08,1,.08],[x,0,south,.08,1,.08]);
 block(root,steel,rail);
 // Gantry: leg frames on rails, twin girders, trolley and hoist.
 const beams:Box[]=[],under=3.6;
 for(const x of [8.9,25.31]){
  beams.push([x,0,14.35,.5,.45,3.7],[x,.45,13.1,.36,under-.45,.4],[x,.45,15.6,.36,under-.45,.4],[x,under-.5,14.35,.5,.5,3]);
  block(root,steel,[[x,-.03,18.3,.08,.035,17.8]]);
 }
 beams.push([17.1,under,13.55,17.6,.6,.3],[17.1,under,14.5,17.6,.6,.3]);
 block(root,frame,beams);
 block(root,pod,[[16.56,under+.6,14.05,2.2,.35,1.3],[17.2,under+.95,14.05,.6,.5,.7]]);
 const drum=new T.Mesh(new T.CylinderGeometry(.3,.3,.9,16).rotateZ(Math.PI/2).translate(16.3,under+1.1,14.05),steel);drum.castShadow=true;root.add(drum);
 block(root,steel,[[15.7,1.9,14.13,.06,2.6,.06],[17.42,1.9,14.13,.06,2.6,.06],[16.56,2.65,14.1,1.9,.24,.4],[15.7,1.75,14.13,.12,1,.16],[17.42,1.75,14.13,.12,1,.16]]);
 // Your pod, hanging open in its yoke and tipped towards the camera.
 const hung=new T.Group();hung.position.set(16.56,1.5,14.65);hung.rotation.x=Math.PI/5;root.add(hung);
 const capsule=new T.Mesh(new T.CapsuleGeometry(.68,1.54,8,20).rotateX(Math.PI/2).scale(1,.62,1),pod);capsule.castShadow=true;hung.add(capsule);
 const hollow=new T.Mesh(new T.CapsuleGeometry(.48,1.5,6,16).rotateX(Math.PI/2).scale(1,.3,1).translate(0,.33,0),soft);hung.add(hollow);
 const lid=new T.Group();lid.position.set(-.72,.3,0);lid.rotation.z=2;hung.add(lid);
 const cover=new T.Mesh(new T.CapsuleGeometry(.66,1.5,8,20).rotateX(Math.PI/2).scale(1,.22,1).translate(.66,0,0),frame);cover.castShadow=true;lid.add(cover);
 // Sleepers standing in racks on the well's north wall.
 const shells:T.BufferGeometry[]=[],lights:Box[]=[];
 for(let tier=0;tier<4;tier++)for(let i=0;i<8;i++){
  if(tier===1&&i===3)continue;
  const x=17.1+(i-3.5)*1.75,y=-2.1-tier*3.2,z=10.2+tier*.35;
  shells.push(new T.CapsuleGeometry(.68,1.54,5,14).scale(1,1,.6).rotateX(-.1).translate(x,y,z));lights.push([x,y+1.02,z+.3,.22,.1,.1]);
 }
 shells.forEach(shell=>{const mesh=new T.Mesh(shell,pod);mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);});block(root,ice,lights);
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
