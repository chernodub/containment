import * as T from 'three';
import type {MapBuilder,MapLight} from './contract';
import {block,clay,greybox,type Box} from './greybox';
import {lightCeiling} from './light';
import {loadMapModel,type TintCopy} from './model';
import {slidingDoor} from './door';
import {coldVapour} from './vapour';
import {hatchGlow} from './hatches';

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
 // The two banks of cradles: the cover south of the well.
 washes:[
  {x:12.2,z:24.5,width:3.6,depth:.8,soft:3.6,color:0xa9d0ee,strength:.62},
  {x:22.5,z:24.5,width:2.2,depth:.8,soft:3.6,color:0xa9d0ee,strength:.62},
 ],
};
/** Sleepers sink into the dark with every tier, and make room round the open pod. */
const sleeper:TintCopy=(name,at,color)=>{
 if(!name.startsWith('pod'))return;
 const depth=Math.max(0,(-at.y-3.4)/3.2),near=Math.max(0,1-Math.abs(at.x-16.6)/2.6);
 color.setRGB(.62,.78,1).multiplyScalar(.42*Math.pow(.42,depth)*(1-.45*near));
};

/** Blockout for judging the layout. The authored models replace all of it. */
export const awakeningBay:MapBuilder=plan=>{
 const root=greybox(plan,['walls','solid-0','solid-1','solid-2','solid-3','solid-4','solid-5','solid-6']);
 const frame=clay(0xc3ccd2),steel=clay(0x6f7a83),soft=clay(0x8a7c6c);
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
 const hatches=hatchGlow(plan.hatches,{'stitched cut':[40.1,23.9]});root.add(hatches.mesh);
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
   // The morning lamp, the doctor's lamp at the door, cold light out of the open pod, the walking rails.
   {x:36.6,y:12.5,z:8,color:0xffb987,power:1250,distance:27},
   {x:28.8,y:4,z:3,color:0xffa65c,power:210,distance:6.8},
   {x:16.6,y:4.2,z:16.6,color:0xbfe9ff,power:130,distance:6.9},
   {x:35.5,y:9,z:29.5,color:0xffbe8c,power:360,distance:14.4},
  ],
  update({time,dt,exitOpen,reducedMotion,incoming}){
   exit?.update(dt,exitOpen,reducedMotion);
   leaf.position.y=exitOpen?2.9:0;
   if(!reducedMotion)vapour.update(time);
   hatches.update(time,dt,incoming,reducedMotion);
  },
  dispose(){vapour.dispose();hatches.dispose();},
 };
};
