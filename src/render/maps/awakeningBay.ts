import * as T from 'three';
import type {MapBuilder,MapLight} from './contract';
import {block,clay,greybox,type Box} from './greybox';
import {lightCeiling} from './light';
import {loadMapModel,type TintCopy} from './model';
import {slidingDoor} from './door';
import {coldVapour} from './vapour';

/**
 * Cold light falls almost straight down through the hoist shaft in the ceiling.
 * It fills the open pod, which lies on its back, and slides past the sleepers,
 * who stand upright: that alone makes one pod bright and thirty dark.
 */
const LIGHT:MapLight={
 ambient:{sky:0x5d7fa6,ground:0x1d2a38,intensity:1.1},
 key:{color:0xd8edff,intensity:3.4,from:[-2.5,20,-2.2]},
 fill:{color:0x4f86c6,intensity:.75,from:[6,10,14]},
 rim:{color:0x9fd2ff,intensity:.25,from:[-8,6,-10]},
 actors:.75,
 outside:0x04070b,
};
/** Sleepers sink into the dark with every tier, and make room round the open pod. */
const sleeper:TintCopy=(_name,at,color)=>{
 const depth=Math.max(0,(-at.y-3.4)/3.2),near=Math.max(0,1-Math.abs(at.x-16.6)/2.6);
 color.setRGB(.62,.78,1).multiplyScalar(.42*Math.pow(.42,depth)*(1-.45*near));
};

/** Middle of each cradle, west to east. */
const CRADLES=[10.3,12.25,14.2,21.3,23.75];

/** Blockout for judging the layout. The authored models replace all of it. */
export const awakeningBay:MapBuilder=plan=>{
 const root=greybox(plan,['solid-0','solid-1']);
 const frame=clay(0xc3ccd2),steel=clay(0x6f7a83),pod=clay(0x93a7b4),ice=clay(0x9fe4ff,1.1),warm=clay(0xffb066,2.2),cut=clay(0x1b1014),cloth=clay(0xb9b3a4),soft=clay(0x8a7c6c);
 // Recovery has its own floor, so the two halves read as two places.
 block(root,soft,[[33.4,.004,18.3,13.2,.02,33.9]],'floor');
 let exit:ReturnType<typeof slidingDoor>|undefined;
 const ready=loadMapModel(plan.id,sleeper).then(model=>{root.add(model);exit=slidingDoor(model);});
 // The open pod pours cold: part of it sinks into the well, the rest creeps over the kerb to the soldier's feet.
 const vapour=coldVapour([
  {from:[16.56,.8,15.9],width:.8,to:[15.2,.14,20],count:14,seconds:11},
  {from:[16.56,.8,15.9],width:.8,to:[17.9,.14,19.8],count:14,seconds:10},
  {from:[16.56,.5,15.3],width:1.2,to:[16.5,-6,14.6],count:12,seconds:7},
 ],0x9fd0ee,.3);
 root.add(vapour.mesh);
 // Five cradles made ready for pods that never came: low saddles, hoses coiled,
 // a folded blanket on each shelf.
 for(let i=0;i<5;i++){
  const x=CRADLES[i],z=24.55;
  block(root,steel,[[x,0,z,1.1,.3,2.7],[x-.62,.3,z-.8,.22,.4,.3],[x+.62,.3,z-.8,.22,.4,.3],[x-.62,.3,z+.8,.22,.4,.3],[x+.62,.3,z+.8,.22,.4,.3]],'cradles');
  block(root,pod,[[x,.3,z-.8,1.1,.16,.3],[x,.3,z+.8,1.1,.16,.3]],'cradles');
  block(root,frame,[[x,.3,z+1.35,1.3,.22,.4]],'cradles');
  block(root,cloth,[[x,.52,z+1.35,.7,.16,.34]],'cradles');
 }
 block(root,cut,plan.hatches.map((h):Box=>[h.x/32,.03,h.y/32,1.5,.04,1.2]),'hatches');
 // Fixed lamp beside the exit, and the recovery trolley.
 block(root,warm,[[28.1,2.5,1.45,.7,.45,.2]],'hall');
 block(root,steel,[[28.1,2.3,1.35,.9,.85,.14],[37.6,.1,2.7,1.5,.85,.75]],'hall');
 // Down the hoist shaft into the well, ending on its kerb.
 root.add(lightCeiling(LIGHT,plan.width/32,plan.height/32,[
  [14.2,10,4.8,6.22,.01],
 ]));
 const door=new T.Group();door.name='door';door.position.set(plan.exit.x/32,0,.35);root.add(door);
 block(door,frame,[[-1.5,0,0,.4,3.3,.5],[1.5,0,0,.4,3.3,.5],[0,2.9,0,3.4,.5,.5]]);
 const leaf=block(door,steel,[[0,0,0,2.6,2.9,.2]]);
 return {
  root,door,state:'ready',ready,
  light:LIGHT,
  lamps:[
   // The hall's ceiling, the doctor's lamp at the door, cold light out of the open pod, the glow of the well.
   {x:34,y:14,z:17,color:0xffbe8c,power:1500,distance:19.5},
   {x:28.8,y:4,z:3,color:0xffa65c,power:210,distance:6.8},
   {x:16.6,y:4.2,z:16.6,color:0xbfe9ff,power:130,distance:6.9},
   {x:17.1,y:-4.5,z:12.8,color:0x4fa8e8,power:26,distance:10},
  ],
  update({time,dt,exitOpen,reducedMotion}){
   exit?.update(dt,exitOpen,reducedMotion);
   leaf.position.y=exitOpen?2.9:0;
   if(!reducedMotion)vapour.update(time);
  },
  dispose(){vapour.dispose();},
 };
};
