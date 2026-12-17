import * as T from 'three';
import type {MapBuilder,MapLight} from './contract';
import {block,clay,greybox,type Box} from './greybox';
import {lightCeiling,type Opening} from './light';
import {coldVapour} from './vapour';
import {hatchGlow} from './hatches';

const U=32;

/**
 * Cryogenic vault lighting: cool moonlit glacier-silver key and fill keep the
 * walkable nave clearly lighter than dark enemies without the weapon light,
 * while the deep pod chasm and the one stripped spare rack fall into contrast.
 */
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

// Disjoint ceiling openings: upper lit sleeper rows flanking the dark stripped
// rack catch crisp key light, walkable decks sit a calm step below, and the
// stripped dark rack (x 18.0..20.0) and chasm floor stay in deep shadow.
const CEILING_OPENINGS:readonly Opening[]=[
 [10.2,25.9,7.65,2.2,.15],   // South chasm lit pods WEST of the dark gap
 [20.15,25.9,4.75,2.2,.15],  // South chasm lit pods EAST of the dark gap
 [3.2,30.9,28.6,9.8,.8],     // South arrival landing
 [.9,9.2,8.6,21.5,.4],       // West nave and cryo manifold bay
 [25.5,9.2,8.4,21.5,.4],     // East overlook, console and arena
 [10.0,19.45,15.0,6.4,.2],   // Central bridge deck
 [3.4,1.2,28.2,7.7,.6],      // North crossing and airlock recess
 [10.2,9.05,14.6,2.1,.2],    // North chasm upper lit pod wall
];

const TIER_Y=[-2.35,-4.55,-6.75,-8.95,-11.15] as const;

export const passengerVault:MapBuilder=plan=>{
 const root=greybox(plan);

 const podBoxes:[Box[],Box[],Box[],Box[]]=[[],[],[],[]];
 const lifeUpper:Box[]=[],lifeDeep:Box[]=[];
 const steel:Box[]=[],dark:Box[]=[],resin:Box[]=[],rails:Box[]=[],tape:Box[]=[],aiEye:Box[]=[],hull:Box[]=[];

 const addSouthFacingPod=(cx:number,shelfY:number,wallZ:number,tier:number,scale=1)=>{
  const bucket=podBoxes[Math.min(3,tier)];
  const w=.78*scale,h=1.54*scale,d=.64*scale;
  bucket.push([cx,shelfY-.04,wallZ+d/2-.08,w,h,d]);
  const vw=.60*scale,vh=1.22*scale,vd=.24*scale;
  bucket.push([cx,shelfY+.12*scale,wallZ+d-.08+vd/2-.06,vw,vh,vd]);
  const pip:Box=[cx,shelfY+1.16*scale,wallZ+d-.08+vd-.04,.36*scale,.11*scale,.08*scale];
  (tier<=1?lifeUpper:lifeDeep).push(pip);
 };

 const addSideFacingPod=(wallX:number,dir:1|-1,cz:number,shelfY:number,tier:number)=>{
  const bucket=podBoxes[Math.min(3,tier)];
  const d=.60,h=1.50,w=.76;
  bucket.push([wallX+dir*(d/2-.08),shelfY-.04,cz,d,h,w]);
  const vd=.22,vh=1.18,vw=.58;
  bucket.push([wallX+dir*(d-.08+vd/2-.06),shelfY+.12,cz,vd,vh,vw]);
  const pip:Box=[wallX+dir*(d-.08+vd-.04),shelfY+1.12,cz,.08,.11,.34];
  (tier<=1?lifeUpper:lifeDeep).push(pip);
 };

 const addGuardRunX=(x0:number,x1:number,z:number)=>{
  if(x1-x0<.2)return;
  const len=x1-x0,cx=(x0+x1)/2;
  rails.push([cx,-.02,z,len,.16,.16]);
  rails.push([cx,.88,z,len,.06,.07]);
  rails.push([cx,.48,z,len,.04,.05]);
  const steps=Math.max(1,Math.round(len/1.9));
  for(let i=0;i<=steps;i++)rails.push([x0+len*i/steps,.08,z,.08,.86,.08]);
 };

 const addGuardRunZ=(z0:number,z1:number,x:number)=>{
  if(z1-z0<.2)return;
  const len=z1-z0,cz=(z0+z1)/2;
  rails.push([x,-.02,cz,.16,.16,len]);
  rails.push([x,.88,cz,.07,.06,len]);
  rails.push([x,.48,cz,.05,.04,len]);
  const steps=Math.max(1,Math.round(len/1.9));
  for(let i=0;i<=steps;i++)rails.push([x,.08,z0+len*i/steps,.08,.86,.08]);
 };

 // ==========================================================================
 // 1. SOUTH CHASM (First Frame landmark: lit sleeper tiers + ONE DARK GAP)
 //    Pit 1: x = 9.6875..25.3125 (310..810), z = 25.9375..30.75 (830..984)
 //    13 central rack bays (x = 11.0..24.0); bays 7 & 8 (x = 18.0..20.0) are
 //    the stripped spare rack: NO pods, NO life lights.
 // ==========================================================================
 const scZ=25.9375,pitW=9.6875,pitE=25.3125;
 for(let t=0;t<4;t++){
  const y=TIER_Y[t];
  steel.push([14.4,y-.20,scZ+.45,7.2,.20,1.16]);   // West lit shelf (x 10.8..18.0)
  steel.push([22.1,y-.20,scZ+.45,4.2,.20,1.16]);   // East lit shelf (x 20.0..24.2)
  for(let k=0;k<13;k++){
   if(k===7||k===8)continue;
   addSouthFacingPod(11.5+k,y,scZ,t);
  }
  // Recessed dark rack cross-rails, open unbolted clamp jaws, and resin suture caps in the dark gap.
  dark.push([19.0,y+.76,scZ+.09,1.96,.12,.14]);
  dark.push([19.0,y-.14,scZ+.07,1.96,.14,.16]);
  for(const cx of [18.27,18.73,19.27,19.73]){
   podBoxes[2].push([cx,y+1.18,scZ+.36,.12,.12,.48]);
   podBoxes[2].push([cx,y+.34,scZ+.36,.12,.12,.48]);
  }
  for(const stubX of [18.12,19.88]){
   resin.push([stubX,y+1.26,scZ+.26,.16,.18,.32]);
   resin.push([stubX,y+.42,scZ+.26,.16,.18,.32]);
  }
 }
 dark.push([19.0,-9.4,scZ+.04,1.98,9.1,.12]);
 for(const vx of [18.27,18.73,19.27,19.73])dark.push([vx,-9.4,scZ+.11,.10,9.0,.14]);
 for(const px of [10.85,14.5,17.97,20.03,24.15])steel.push([px,-9.4,scZ+.32,.14,9.1,.86]);

 // Crisp white medical tape beside the intact lit pod immediately west of the dark gap (x = 17.5).
 tape.push([17.5,.135,scZ-.08,.24,.028,.08]);
 tape.push([17.5,-.26,scZ+.30,.20,.09,.04]);

 // South Chasm west & east side wall sleeper pods (2 bays x 4 tiers each side, inside chamfers).
 for(let t=0;t<4;t++){
  const y=TIER_Y[t];
  steel.push([pitW+.38,y-.20,28.34,1.0,.20,2.2]);
  steel.push([pitE-.38,y-.20,28.34,1.0,.20,2.2]);
  for(let j=0;j<2;j++){
   const cz=27.84+j;
   addSideFacingPod(pitW,1,cz,y,t);
   addSideFacingPod(pitE,-1,cz,y,t);
  }
 }

 // ==========================================================================
 // 2. NORTH MAIN CHASM (Vast living sleeper wall: 5 tiers north, 4 tiers sides)
 //    Pit 0: x = 9.6875..25.3125, z = 9.0625..19.375 (290..620)
 // ==========================================================================
 const ncZ=9.0625;
 for(let t=0;t<5;t++){
  const y=TIER_Y[t];
  steel.push([17.5,y-.20,ncZ+.45,13.4,.20,1.16]);
  for(let k=0;k<13;k++)addSouthFacingPod(11.5+k,y,ncZ,t);
 }
 for(const px of [10.85,14.2,17.5,20.8,24.15])steel.push([px,-11.6,ncZ+.32,.14,11.3,.86]);

 // North Chasm west and east walls (7 bays x 4 tiers each side, clear of corner chamfers).
 for(let t=0;t<4;t++){
  const y=TIER_Y[t];
  steel.push([pitW+.38,y-.20,14.2,1.0,.20,7.4]);
  steel.push([pitE-.38,y-.20,14.2,1.0,.20,7.4]);
  for(let j=0;j<7;j++){
   const cz=11.2+j;
   addSideFacingPod(pitW,1,cz,y,t);
   addSideFacingPod(pitE,-1,cz,y,t);
  }
 }

 // ==========================================================================
 // 3. NORTH WALL OBSERVATION FRAMES & OUTER HULL RIBS
 // ==========================================================================
 const addObsFrame=(x0:number,w:number)=>{
  const cx=x0+w/2;
  steel.push([cx,1.12,2.58,w+.24,.14,.28]);
  steel.push([cx,3.18,2.58,w+.24,.16,.30]);
  const mullions=Math.max(1,Math.round(w/2));
  for(let i=0;i<=mullions;i++)steel.push([x0+w*i/mullions,1.18,2.59,.12,2.02,.26]);
 };
 addObsFrame(22.2,7.2); // East north wall observation frame (x = 22.2..29.4)

 // Outer ship hull plates, structural ribs, and longitudinal pipes beyond the walls.
 hull.push([17.5,3.38,-.7,31.6,.18,3.2]);
 hull.push([-1.1,-1.35,21.5,3.4,.22,38.0]);
 hull.push([36.1,-1.35,21.5,3.4,.22,38.0]);
 for(let rz=4;rz<=39;rz+=3.2){
  hull.push([-1.0,-1.15,rz,2.8,.55,.22]);
  hull.push([36.0,-1.15,rz,2.8,.55,.22]);
 }
 steel.push([-.5,-.45,21.5,.24,.24,37.0]);
 steel.push([35.5,-.45,21.5,.24,.24,37.0]);

 // ==========================================================================
 // 4. HEAVY BRIDGE BEAMS & GUARD RAILS
 // ==========================================================================
 steel.push([17.5,-.68,scZ+.08,15.2,.52,.44]);
 steel.push([17.5,-1.25,19.45,15.2,.70,.52]);
 for(const cx of [10.2,24.8]){
  steel.push([cx,-2.1,scZ+.14,.86,1.5,.52]);
  steel.push([cx,-2.5,19.30,.86,1.9,.64]);
 }
 for(const tz of [12.5,16.5,28.3])steel.push([17.5,-11.8,tz,15.2,.45,.60]);

 // Pit 0 (North Chasm) guard rails, interrupted flush for cover[1], cover[2] and 'stripped rack'.
 addGuardRunX(10.82,15.42,8.98);   // North edge west of cover[2] (15.5..19.5)
 addGuardRunX(19.58,24.18,8.98);   // North edge east of cover[2]
 addGuardRunX(10.94,16.72,19.46);  // Bridge north edge west of 'stripped rack' (17.5)
 addGuardRunX(18.28,24.06,19.46);  // Bridge north edge east of 'stripped rack'
 addGuardRunZ(10.20,18.12,9.60);   // West edge straight span
 addGuardRunZ(10.20,11.30,25.40);  // East edge north of cover[1] (11.375..15.0)
 addGuardRunZ(15.08,18.12,25.40);  // East edge south of cover[1]

 // Pit 1 (South Chasm) perimeter guard rails along straight spans.
 addGuardRunX(10.82,24.18,25.85);
 addGuardRunX(10.82,24.18,30.83);
 addGuardRunZ(27.06,29.62,9.60);
 addGuardRunZ(27.06,29.62,25.40);

 // ==========================================================================
 // 5. COVER BLOCKS (plan.cover[0..2] — every collision blocker rendered clearly)
 // ==========================================================================
 const cRect=(i:number)=>{
  const r=plan.cover[i];
  return r?{x:r.x/U,z:r.y/U,w:r.width/U,d:r.height/U,cx:(r.x+r.width/2)/U,cz:(r.y+r.height/2)/U}:undefined;
 };

 // cover[0]: Doctor's cryo service cart on SW landing.
 const cart=cRect(0);
 if(cart){
  dark.push([cart.cx,-.02,cart.cz,cart.w-.28,.22,cart.d-.28]);
  rails.push([cart.cx,.18,cart.cz,cart.w-.04,.72,cart.d-.04]);
  podBoxes[0].push([cart.cx,.86,cart.cz,cart.w,.12,cart.d]);
  steel.push([cart.cx-.80,.96,cart.cz-.10,1.05,.22,.66]);
  lifeUpper.push([cart.cx-.80,1.02,cart.cz+.24,.72,.10,.06]);
  tape.push([cart.cx-.40,1.17,cart.cz-.10,.18,.025,.22]);
  podBoxes[1].push([cart.cx+.62,.96,cart.cz-.20,.48,.18,.48]);
  podBoxes[1].push([cart.cx+1.16,.96,cart.cz-.20,.48,.18,.48]);
 }

 // cover[1]: Life-support console overlooking the North Chasm (story object + AI eye).
 const consoleBox=cRect(1);
 if(consoleBox){
  steel.push([consoleBox.cx,-.02,consoleBox.cz,consoleBox.w-.16,.26,consoleBox.d-.16]);
  rails.push([consoleBox.cx,.20,consoleBox.cz,consoleBox.w-.04,.72,consoleBox.d-.04]);
  podBoxes[0].push([consoleBox.cx,.88,consoleBox.cz,consoleBox.w,.14,consoleBox.d]);
  podBoxes[0].push([consoleBox.x+.38,.98,consoleBox.cz,.68,.20,consoleBox.d-.16]);
  lifeUpper.push([consoleBox.x+.73,1.03,consoleBox.cz,.06,.11,consoleBox.d-1.0]);
  const sx=consoleBox.x+.36,sz=consoleBox.z+.30;
  steel.push([sx,1.06,sz,.14,1.82,.14]);
  steel.push([sx+.30,2.76,sz+.14,.70,.12,.38]);
  podBoxes[2].push([sx+.62,2.56,sz+.30,.34,.24,.30]);
  aiEye.push([sx+.62,2.62,sz+.46,.14,.11,.08]);
 }

 // cover[2]: Unbolted spare clamp frame resting on the north chasm kerb.
 const frame=cRect(2);
 if(frame){
  steel.push([frame.cx,-.02,frame.cz,frame.w-.06,.24,frame.d-.06]);
  rails.push([frame.cx,.18,frame.cz,frame.w-.08,.68,frame.d-.08]);
  podBoxes[0].push([frame.cx,.82,frame.cz,frame.w,.14,frame.d]);
  for(const dx of [-1.15,1.15]){
   podBoxes[2].push([frame.cx+dx,.94,frame.cz-.42,.64,.18,.32]);
   podBoxes[2].push([frame.cx+dx,.94,frame.cz+.42,.64,.18,.32]);
  }
 }

 // ==========================================================================
 // 6. NORTH EXIT DOOR (inside North Airlock recess, north face z = 0.75)
 // ==========================================================================
 const exitX=plan.exit.x/U;
 rails.push([exitX-1.92,-.02,.92,.58,3.12,.42]);
 rails.push([exitX+1.92,-.02,.92,.58,3.12,.42]);
 podBoxes[0].push([exitX,2.66,.95,4.42,.56,.46]);
 rails.push([exitX-.82,-.02,.88,1.56,2.70,.20]);
 rails.push([exitX+.82,-.02,.88,1.56,2.70,.20]);
 dark.push([exitX,-.02,.82,.18,2.68,.16]);
 steel.push([exitX,-.01,1.06,3.6,.04,.64]);

 // ==========================================================================
 // 7. PHYSICAL HATCH OPENINGS & BROOD SUTURE LIPS (4 hatches)
 // ==========================================================================
 // 'west plenum' on west manifold bay wall (x = 0.625, z = 820/32 = 25.625).
 dark.push([.67,.01,25.625,.14,.98,1.52]);
 steel.push([.72,.96,25.625,.26,.16,1.82]);
 steel.push([.72,-.02,24.78,.26,1.12,.18]);
 steel.push([.72,-.02,26.47,.26,1.12,.18]);
 resin.push([.76,-.01,25.625,.24,.15,1.52]);

 // 'stripped rack' climb out of North Chasm onto Central Bridge north lip (x = 17.5, z = 19.375).
 dark.push([17.5,-6.8,19.24,1.42,6.84,.36]);
 for(const rx of [17.05,17.95])dark.push([rx,-6.8,19.10,.12,6.88,.16]);
 dark.push([17.5,-.12,19.46,1.48,.16,.36]);
 for(const cx of [16.82,18.18]){
  podBoxes[2].push([cx,-.01,19.46,.20,.38,.36]);
  resin.push([cx,-.01,19.50,.28,.20,.30]);
 }

 // 'suture cut' on east wall (x = 32.5, z = 956/32 = 29.875).
 dark.push([32.44,.01,29.875,.14,.98,1.52]);
 resin.push([32.38,.96,29.875,.28,.16,1.84]);
 resin.push([32.38,-.02,29.03,.28,1.12,.20]);
 resin.push([32.38,-.02,30.72,.28,1.12,.20]);
 steel.push([32.42,-.01,29.875,.22,.06,1.64]);

 // 'return grille' on tall north-west wall (x = 220/32 = 6.875, z = 2.5).
 dark.push([6.875,.01,2.56,1.56,1.72,.16]);
 steel.push([6.875,1.72,2.62,1.88,.18,.28]);
 steel.push([6.02,-.02,2.62,.18,1.90,.28]);
 steel.push([7.73,-.02,2.62,.18,1.90,.28]);
 steel.push([6.875,1.48,2.66,1.54,.08,.18]);
 steel.push([6.875,1.26,2.66,1.54,.08,.18]);
 resin.push([6.875,-.01,2.65,1.64,.16,.26]);

 // ==========================================================================
 // 8. MERGED MESHES, REACTIVE EXIT LAMP, VAPOUR, HATCH GLOW & LIGHT CEILING
 // ==========================================================================
 const podMat0=clay(0xcfe0e6),podMat1=clay(0x7c96a1),podMat2=clay(0x415662),podMat3=clay(0x202e38);
 const lifeUpperMat=clay(0x84ecff,2.6),lifeDeepMat=clay(0x4fc0e0,1.25);
 const steelMat=clay(0x2c3b45),darkMat=clay(0x141d24),resinMat=clay(0x3b1b23),railMat=clay(0x7b8c94);
 const hullMat=clay(0x19232b);
 const tapeMat=clay(0xf0ece0),aiEyeMat=clay(0xffae45,2.4);
 const exitLampMat=clay(0xa82418,1.6);

 block(root,hullMat,hull,'outer-hull');
 block(root,podMat0,podBoxes[0],'pods-t0');
 block(root,podMat1,podBoxes[1],'pods-t1');
 block(root,podMat2,podBoxes[2],'pods-t2');
 block(root,podMat3,podBoxes[3],'pods-t3');

 const lifeUpperMesh=block(root,lifeUpperMat,lifeUpper,'life-lights-upper');
 lifeUpperMesh.castShadow=false;
 const lifeDeepMesh=block(root,lifeDeepMat,lifeDeep,'life-lights-deep');
 lifeDeepMesh.castShadow=false;

 block(root,steelMat,steel,'steel-structure');
 block(root,darkMat,dark,'dark-recesses');
 block(root,resinMat,resin,'brood-sutures');
 block(root,railMat,rails,'rails-and-cover');

 const tapeMesh=block(root,tapeMat,tape,'medical-tape');
 tapeMesh.castShadow=false;
 const aiEyeMesh=block(root,aiEyeMat,aiEye,'ai-eye-lamp');
 aiEyeMesh.castShadow=false;
 const exitLampMesh=block(root,exitLampMat,[[exitX,2.84,1.16,1.92,.18,.12]],'exit-header-lamp');
 exitLampMesh.castShadow=false;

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
  ready:Promise.resolve(),
  light:LIGHT,
  lamps:[
   // 1. Cold cyan-ice chasm glow over the South Chasm lit pods west of the dark gap (Low keeps 1 & 2).
   {x:14.4,y:4.8,z:27.1,color:0x96ecff,power:360,distance:7.6},
   // 2. Warm ivory-amber instrument lamp at the Life-Support Console and East Overlook.
   {x:27.4,y:6.0,z:14.2,color:0xffcb88,power:430,distance:9.6},
   // 3. Warm ivory-amber beacon lamp pooling on the floor in front of the North Exit Door.
   {x:17.5,y:4.6,z:3.1,color:0xffc47a,power:380,distance:7.3},
   // 4. Secondary cold cyan-ice chasm glow on the east lit pod bank (leaving x 18..20 dark).
   {x:22.4,y:4.4,z:27.1,color:0x96ecff,power:240,distance:7.0},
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
