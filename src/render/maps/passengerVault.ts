import * as T from 'three';
import type {MapBuilder,MapLight} from './contract';
import {lightCeiling,type Opening} from './light';
import {loadMapModel,shine,type TintCopy} from './model';
import {slidingDoor} from './door';
import {coldVapour} from './vapour';
import {hatchGlow} from './hatches';

const U=32;

/**
 * Calm moonlit glacier-silver key light illuminates the walkable bridges and upper
 * sleeper racks while keeping the exterior hull galleries in cold shadow so the
 * hundreds of sleeper life lights shine out of the dark. Restrained warm ivory-amber
 * task lamps mark the life-support console and north airlock exit.
 */
const LIGHT:MapLight={
 ambient:{sky:0x60808c,ground:0x1d2a32,intensity:1.02},
 key:{color:0xdcf2f7,intensity:2.12,from:[-2.4,22,-3.2]},
 fill:{color:0x528092,intensity:.74,from:[7,11,14]},
 rim:{color:0x9de6f5,intensity:.24,from:[-8,7,-11]},
 actors:.85,
 outside:0x03070c,
 washes:[
  // Doctor's south-west cryo service trolley and south chasm approach.
  {x:10.2,z:35.2,width:5.6,depth:3.2,soft:4.0,color:0xc2ecfa,strength:.42},
  // Unbolted spare clamp-bar assembly on the north chasm kerb (keeps console unclipped).
  {x:17.5,z:8.2,width:4.6,depth:2.0,soft:3.4,color:0xcfeaf5,strength:.38},
 ],
};

// One clean vault aperture frames the playable room and chasm rims with zero shadow
// bars across the bridges, while shading the outer hull galleries beyond the walls.
const CEILING_OPENINGS:readonly Opening[]=[
 [.6,.7,33.8,41.1,1.5],
];

/** Occupied pods read as cool moonlit ceramic at deck level and sink into deep slate with tier depth. */
const sleeper:TintCopy=(name,at,color)=>{
 if(!name.startsWith('pod'))return;
 const depth=Math.max(0,(-at.y-2.1)/2.82);
 color.setRGB(.74,.88,1).multiplyScalar(.78*Math.pow(.48,depth));
};

/** Boost instanced pod life-status lenses alongside distant vault life-light sparks. */
function brightenPodLifeLights(model:T.Object3D){
 model.traverse(object=>{
  if(object instanceof T.InstancedMesh&&object.name.startsWith('pod-')&&(object.material as T.Material).name==='glow'){
   const bright=(object.material as T.MeshBasicMaterial).clone();
   bright.color.setScalar(3.4);
   object.material=bright;
  }
 });
}

export const passengerVault:MapBuilder=plan=>{
 const root=new T.Group();
 root.name='map-'+plan.id;
 let exit:ReturnType<typeof slidingDoor>|undefined;
 const ready=loadMapModel(plan.id,sleeper).then(model=>{
  root.add(model);
  shine(model,'console-lamp',5);
  shine(model,'exit-lamp',5);
  shine(model,'life-lights',2.3);
  brightenPodLifeLights(model);
  exit=slidingDoor(model);
 });

 const vapour=coldVapour([
  {from:[14.4,-.35,26.4],width:2.6,to:[15.2,-5.4,29.4],count:14,seconds:11},
  {from:[10.4,-.30,14.2],width:2.0,to:[13.8,-6.2,14.8],count:12,seconds:10},
  {from:[17.8,-.45,9.6],width:3.4,to:[17.4,-6.8,13.5],count:14,seconds:12},
 ],0x9ad8ee,.22);
 root.add(vapour.mesh);

 const hatches=hatchGlow(plan.hatches,{
  'west plenum':[.82,25.625],
  'stripped rack':[17.5,19.46],
  'suture cut':[32.30,29.875],
  'return grille':[6.875,2.95],
 });
 root.add(hatches.mesh);

 root.add(lightCeiling(LIGHT,plan.width/U,plan.height/U,CEILING_OPENINGS));

 return {
  root,
  state:'ready',
  ready,
  light:LIGHT,
  lamps:[
   // 1. Twin hooded warm work-lamps over the North Exit airlock threshold.
   {x:17.5,y:4.4,z:2.6,color:0xffc67d,power:400,distance:7.2},
   // 2. Gooseneck warm task lamp pooling on the floor in front of the Life-Support Console.
   {x:28.3,y:5.0,z:14.0,color:0xffcb88,power:340,distance:8.0},
   // 3. Cold cyan-ice sleeper glow along the South Chasm lit pods west of the stripped dark bay.
   {x:14.2,y:4.6,z:27.2,color:0x86e8ff,power:300,distance:7.2},
   // 4. Cold cyan-ice sleeper glow rising from the North Chasm racks onto the unbolted clamp bar.
   {x:17.5,y:5.4,z:10.8,color:0x86e8ff,power:320,distance:8.6},
  ],
  update({time,dt,exitOpen,snapExit,reducedMotion,incoming}){
   const doorMoved=exit?.update(dt,exitOpen,snapExit)??false;
   if(!reducedMotion)vapour.update(time);
   hatches.update(time,dt,incoming,reducedMotion);
   return doorMoved;
  },
  dispose(){
   vapour.dispose();
   hatches.dispose();
  },
 };
};
