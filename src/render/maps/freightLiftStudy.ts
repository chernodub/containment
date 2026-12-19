import * as T from 'three';
import type {Rect} from '../../game/roguelike/types';
import {block,clay} from './greybox';

export function freightLiftStudy(root:T.Group,cradle:Rect){
 const frame=clay(0x536069),dark=clay(0x242e36),steel=clay(0x879298);
 const cab=clay(0xc3cbc9),accent=clay(0xffda88,.35);
 const base=new T.Group();
 base.name='freight-lift-study';
 base.position.set((cradle.x+cradle.width/2)/32,0,(cradle.y+cradle.height-65)/32);
 root.add(base);

 const w=cradle.width/32,d=cradle.height/32;
 const x=(cradle.x+cradle.width/2)/32-base.position.x;
 const z=(cradle.y+cradle.height/2)/32-base.position.z;
 block(base,frame,[[x,0,z,w,.09,d]],'cradle');
 for(const side of [-1,1]){
  block(base,steel,[[x,.08,z+side*(d/2-.16),w-.12,.15,.22]],'cradle-rail');
 }

 // A cantilever keeps the west approach and the view of the cab open.
 const mast=x+w/2-.45;
 block(base,frame,[
  [mast,.08,0,.8,.42,1.8],
  [mast,.48,0,.36,4.33,.46],
  [mast/2-.25,4.71,0,mast+.98,.22,.25],
 ],'jib');
 block(base,steel,[[0,4.36,0,.66,.42,.52],[0,4.08,0,.12,.36,.12]],'trolley');

 const truck=new T.Group();
 truck.rotation.y=T.MathUtils.degToRad(16);
 base.add(truck);
 block(truck,frame,[ [0,1.43,0,5.4,.37,1.88] ],'chassis');
 block(truck,cab,[
  [-1.77,1.77,0,1.86,.55,2.24],
  [-1.61,3.04,0,1.6,.15,2.26],
 ],'cab');
 block(truck,dark,[[-1.61,2.3,0,1.52,.76,2.15]],'glass');
 block(truck,accent,[[-2.71,2.05,0,.06,.12,1.75]],'nose');
 block(truck,steel,[
  [1,1.78,0,3.4,.19,2.3],
  [1,1.96,-1.06,3.4,.46,.18],
  [1,1.96,1.06,3.4,.46,.18],
  [2.61,1.96,0,.18,.46,1.98],
 ],'bed');

 block(truck,steel,[[0,3.96,0,1.58,.16,.18]],'spreader');
 for(const side of [-1,1]){
  const axle=side*1.78,sling=side*.62;
  block(truck,frame,[[axle,.065,.09,.54,.33,2.61]],'empty-saddle');
  block(truck,steel,[
   [sling,3.81,0,.14,.17,2.55],
   [sling,1.32,0,.14,.14,2.55],
  ],'sling-bars');
  for(const flank of [-1,1]){
   block(truck,steel,[
    [axle,.38,flank*1.04+.09,.62,.14,.49],
    [sling,1.44,flank*1.23,.09,2.39,.09],
   ],'saddle-pad-and-sling');
   const wheel=new T.Mesh(new T.CylinderGeometry(.51,.51,.47,24),dark);
   wheel.rotation.x=Math.PI/2;
   wheel.position.set(axle,1.55,flank*.99);
   wheel.castShadow=wheel.receiveShadow=true;
   truck.add(wheel);
  }
 }
}
