import * as T from 'three';
import type {MapBuilder,MapLight} from './contract';
import {block,clay,greybox,type Box} from './greybox';
import {lightCeiling,type Opening} from './light';
import {loadMapModel,type TintCopy} from './model';
import {coldVapour} from './vapour';
import {hatchGlow} from './hatches';

const U=32;

const LIGHT:MapLight={
 ambient:{sky:0x63828d,ground:0x1f2c34,intensity:1.08},
 key:{color:0xdcf2f7,intensity:2.55,from:[-2.6,22,-3.6]},
 fill:{color:0x548294,intensity:.78,from:[7,11,14]},
 rim:{color:0x9de6f5,intensity:.26,from:[-8,7,-11]},
 actors:.82,
 outside:0x04080d,
 washes:[
  // South-west cryo service cart and south chasm lit-pod rim.
  {x:13.2,z:28.2,width:8.0,depth:3.4,soft:3.8,color:0xbceeff,strength:.58},
  // North crossing, spare clamp frame and east life-support console approach.
  {x:17.5,z:9.6,width:10.4,depth:5.2,soft:4.4,color:0xb6e3ef,strength:.46},
 ],
};

// Disjoint ceiling openings: upper lit sleeper rows flanking the stripped dark
// rack (x 18.22..21.10) catch crisp key light while the stripped bay stays dark.
const CEILING_OPENINGS:readonly Opening[]=[
 [10.4,25.9,7.65,2.4,.15],   // South chasm lit pods WEST of the stripped bays (bays 0..4)
 [21.25,25.9,3.75,2.4,.15],  // South chasm lit pods EAST of the stripped bays (bays 7..8)
 [3.2,30.9,28.6,9.8,.8],     // South arrival landing
 [.9,9.2,8.6,21.5,.4],       // West nave and cryo manifold bay
 [25.5,9.2,8.4,21.5,.4],     // East overlook, console and arena
 [10.0,19.45,15.0,6.4,.2],   // Central bridge deck
 [3.4,1.2,28.2,7.7,.6],      // North crossing and airlock recess
 [10.4,9.05,14.2,2.3,.2],    // North chasm upper lit pod wall
];

/** Sleepers shine along the top tier and sink smoothly into cold blue-slate with depth. */
const sleeper:TintCopy=(name,at,color)=>{
 if(!name.startsWith('pod'))return;
 const depth=Math.max(0,(-at.y-2.1)/2.82);
 color.setRGB(.82,.93,1).multiplyScalar(.96*Math.pow(.54,depth));
};

export const passengerVault:MapBuilder=plan=>{
 // The chasm shaft, sleeper pods, stripped rack, bridge trusses, kerbs and rails are modelled.
 const root=greybox(plan,['shaft']);
 const ready=loadMapModel(plan.id,sleeper).then(model=>{root.add(model);});

 // Temporary greybox stand-ins for cover, exit door and outer wall hatches until Stage 2 models replace them.
 const standInTop:Box[]=[],standInBody:Box[]=[],standInDark:Box[]=[],standInGlow:Box[]=[],aiEye:Box[]=[];
 const cRect=(i:number)=>{
  const r=plan.cover[i];
  return r?{x:r.x/U,z:r.y/U,w:r.width/U,d:r.height/U,cx:(r.x+r.width/2)/U,cz:(r.y+r.height/2)/U}:undefined;
 };
 const cart=cRect(0);
 if(cart){
  standInBody.push([cart.cx,0,cart.cz,cart.w-.04,.86,cart.d-.04]);
  standInTop.push([cart.cx,.86,cart.cz,cart.w,.12,cart.d]);
 }
 const consoleBox=cRect(1);
 if(consoleBox){
  standInBody.push([consoleBox.cx,0,consoleBox.cz,consoleBox.w-.04,.88,consoleBox.d-.04]);
  standInTop.push([consoleBox.cx,.88,consoleBox.cz,consoleBox.w,.14,consoleBox.d]);
  standInGlow.push([consoleBox.x+.73,1.03,consoleBox.cz,.06,.11,consoleBox.d-1.0]);
  const sx=consoleBox.x+.36,sz=consoleBox.z+.30;
  standInBody.push([sx,1.02,sz,.14,1.76,.14]);
  aiEye.push([sx+.52,2.62,sz+.36,.14,.11,.08]);
 }
 const frame=cRect(2);
 if(frame){
  standInBody.push([frame.cx,0,frame.cz,frame.w-.06,.82,frame.d-.06]);
  standInTop.push([frame.cx,.82,frame.cz,frame.w,.14,frame.d]);
 }

 const exitX=plan.exit.x/U;
 standInBody.push([exitX-1.92,0,.92,.58,3.10,.42],[exitX+1.92,0,.92,.58,3.10,.42]);
 standInTop.push([exitX,2.66,.95,4.42,.56,.46]);
 standInBody.push([exitX-.82,0,.88,1.56,2.68,.20],[exitX+.82,0,.88,1.56,2.68,.20]);
 standInDark.push([exitX,0,.82,.18,2.66,.16]);
 standInDark.push([.67,.01,25.625,.14,.98,1.52],[32.44,.01,29.875,.14,.98,1.52],[6.875,.01,2.56,1.56,1.72,.16]);

 const topMat=clay(0xcfe0e6),bodyMat=clay(0x6e8088),darkMat=clay(0x141d24);
 const glowMat=clay(0x84ecff,2.2),aiEyeMat=clay(0xffae45,2.4),exitLampMat=clay(0xa82418,1.6);
 block(root,bodyMat,standInBody,'temp-body');
 block(root,topMat,standInTop,'temp-top');
 block(root,darkMat,standInDark,'temp-dark');
 block(root,glowMat,standInGlow,'temp-glow').castShadow=false;
 block(root,aiEyeMat,aiEye,'temp-ai-eye').castShadow=false;
 block(root,exitLampMat,[[exitX,2.84,1.16,1.92,.18,.12]],'temp-exit-lamp').castShadow=false;

 const vapour=coldVapour([
  {from:[14.5,-.4,26.3],width:2.6,to:[15.2,-5.2,29.4],count:14,seconds:11},
  {from:[10.4,-.3,14.2],width:2.0,to:[13.8,-6.2,14.8],count:12,seconds:10},
  {from:[17.8,-.5,9.6],width:3.4,to:[17.4,-6.8,13.5],count:14,seconds:12},
 ],0x9ad8ee,.22);
 root.add(vapour.mesh);

 const hatches=hatchGlow(plan.hatches,{
  'west plenum':[.75,25.625],
  'stripped rack':[17.5,19.52],
  'suture cut':[32.35,29.875],
  'return grille':[6.875,2.65],
 });
 root.add(hatches.mesh);

 root.add(lightCeiling(LIGHT,plan.width/U,plan.height/U,CEILING_OPENINGS));

 let lastExitOpen:boolean|undefined;

 return {
  root,
  state:'ready',
  ready,
  light:LIGHT,
  lamps:[
   // 1. Cold cyan-ice chasm glow over the South Chasm lit pods west of the stripped dark rack.
   {x:14.4,y:4.8,z:27.1,color:0x96ecff,power:360,distance:7.6},
   // 2. Warm ivory-amber instrument lamp at the Life-Support Console and East Overlook.
   {x:27.4,y:6.0,z:14.2,color:0xffcb88,power:430,distance:9.6},
   // 3. Warm ivory-amber beacon lamp pooling on the floor in front of the North Exit Door.
   {x:17.5,y:4.6,z:3.1,color:0xffc47a,power:380,distance:7.3},
   // 4. Secondary cold cyan-ice chasm glow on the east lit pod bank (leaving bays 5..6 dark).
   {x:22.8,y:4.2,z:27.1,color:0x96ecff,power:210,distance:6.7},
  ],
  update({time,dt,exitOpen,reducedMotion,incoming}){
   if(exitOpen!==lastExitOpen){
    lastExitOpen=exitOpen;
    const hex=exitOpen?0x44df82:0xa82418;
    exitLampMat.color.setHex(hex);
    exitLampMat.emissive.setHex(hex);
    exitLampMat.emissiveIntensity=exitOpen?2.2:1.6;
   }
   if(!reducedMotion)vapour.update(time);
   hatches.update(time,dt,incoming,reducedMotion);
  },
  dispose(){
   vapour.dispose();
   hatches.dispose();
   const geometries=new Set<T.BufferGeometry>();
   const materials=new Set<T.Material>();
   root.traverse(object=>{
    if(!(object instanceof T.Mesh))return;
    geometries.add(object.geometry);
    for(const mat of Array.isArray(object.material)?object.material:[object.material])materials.add(mat);
   });
   geometries.forEach(g=>g.dispose());
   materials.forEach(m=>m.dispose());
  },
 };
};
