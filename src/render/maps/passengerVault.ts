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
  {x:14.2,z:31.2,width:8.6,depth:3.4,soft:3.8,color:0xbceeff,strength:.58},
  // North crossing, spare clamp frame and west coolant manifold approach.
  {x:15.2,z:10.4,width:10.4,depth:5.6,soft:4.4,color:0xb6e3ef,strength:.46},
 ],
};

// Disjoint ceiling openings: upper lit sleeper rows Flanking the dark stripped
// rack catch crisp key light, walkable decks sit a calm step below, and the
// stripped dark rack (x 19.75..21.75) and chasm floor stay in deep shadow.
const CEILING_OPENINGS:readonly Opening[]=[
 [11.0,29.35,8.55,2.3,.15],  // South chasm lit pods WEST of the dark gap
 [21.95,29.35,4.75,2.3,.15], // South chasm lit pods EAST of the dark gap
 [3.4,34.7,30.6,10.6,.8],    // South arrival landing
 [.9,10.2,9.5,24,.4],        // West nave and cryo manifold bay
 [27.1,10.2,9.4,24,.4],      // East overlook, console and arena
 [10.9,22.6,15.7,6.65,.2],   // Central bridge deck
 [3.6,1.2,30.3,8.6,.6],      // North crossing and airlock recess
 [11.0,10.0,15.6,2.2,.2],    // North chasm upper lit pod wall
];

const TIER_Y=[-2.35,-4.55,-6.75,-8.95,-11.15] as const;

export const passengerVault:MapBuilder=plan=>{
 const root=greybox(plan);

 // Clay buckets merged into one draw per material family (< 25 total meshes).
 const podBoxes:[Box[],Box[],Box[],Box[]]=[[],[],[],[]];
 const lifeUpper:Box[]=[],lifeDeep:Box[]=[];
 const steel:Box[]=[],dark:Box[]=[],resin:Box[]=[],rails:Box[]=[],tape:Box[]=[],aiEye:Box[]=[];

 const addSouthFacingPod=(cx:number,shelfY:number,wallZ:number,tier:number,scale=1)=>{
  const bucket=podBoxes[Math.min(3,tier)];
  const w=.78*scale,h=1.54*scale,d=.64*scale;
  // Main capsule housing socketed into the shaft wall and down onto the shelf.
  bucket.push([cx,shelfY-.04,wallZ+d/2-.08,w,h,d]);
  // Stepped outer visor shell for crisp 2-block clay silhouette.
  const vw=.60*scale,vh=1.22*scale,vd=.24*scale;
  bucket.push([cx,shelfY+.12*scale,wallZ+d-.08+vd/2-.06,vw,vh,vd]);
  // Steady cyan-ice life light pip on the upper front of the capsule.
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
  const len=x1-x0,cx=(x0+x1)/2;
  rails.push([cx,-.02,z,len,.16,.16]);
  rails.push([cx,.88,z,len,.06,.07]);
  rails.push([cx,.48,z,len,.04,.05]);
  const steps=Math.max(1,Math.round(len/2));
  for(let i=0;i<=steps;i++)rails.push([x0+len*i/steps,.08,z,.08,.86,.08]);
 };

 const addGuardRunZ=(z0:number,z1:number,x:number)=>{
  const len=z1-z0,cz=(z0+z1)/2;
  rails.push([x,-.02,cz,.16,.16,len]);
  rails.push([x,.88,cz,.07,.06,len]);
  rails.push([x,.48,cz,.05,.04,len]);
  const steps=Math.max(1,Math.round(len/2));
  for(let i=0;i<=steps;i++)rails.push([x,.08,z0+len*i/steps,.08,.86,.08]);
 };

 // ==========================================================================
 // 1. SOUTH CHASM (First Frame landmark: lit sleeper tiers + ONE DARK GAP)
 //    Pit 1: x = 10.625..26.875, z = 29.375..34.5
 //    16 rack bays (x = 10.75..26.75, 1 m pitch); bays 9 & 10 (x = 19.75..21.75)
 //    are the stripped spare rack: NO pods, NO life lights.
 // ==========================================================================
 const scZ=29.375;
 for(let t=0;t<4;t++){
  const y=TIER_Y[t];
  // Protruding steel ledges west and east of the dark gap, cut cleanly at the gap.
  steel.push([15.25,y-.20,scZ+.45,9,.20,1.16]);    // x = 10.75..19.75
  steel.push([24.25,y-.20,scZ+.45,5,.20,1.16]);    // x = 21.75..26.75
  for(let k=0;k<16;k++){
   if(k===9||k===10)continue;
   addSouthFacingPod(11.25+k,y,scZ,t);
  }
  // Recessed dark rack cross-rails, open unbolted clamp jaws, and resin suture caps in the dark gap.
  dark.push([20.75,y+.76,scZ+.09,1.96,.12,.14]);
  dark.push([20.75,y-.14,scZ+.07,1.96,.14,.16]);
  for(const cx of [20.02,20.48,21.02,21.48]){
   // Open upper and lower clamp jaws waiting around empty space.
   podBoxes[2].push([cx,y+1.18,scZ+.36,.12,.12,.48]);
   podBoxes[2].push([cx,y+.34,scZ+.36,.12,.12,.48]);
  }
  // Neat dark oxblood brood-resin suture caps on severed coolant stubs, stopping short of adjacent lit pods.
  for(const stubX of [19.86,21.64]){
   resin.push([stubX,y+1.26,scZ+.26,.16,.18,.32]);
   resin.push([stubX,y+.42,scZ+.26,.16,.18,.32]);
  }
 }
 // Deep hollow dark backplate and vertical rack rails inside the stripped gap (x = 19.75..21.75).
 dark.push([20.75,-9.4,scZ+.04,1.98,9.1,.12]);
 for(const vx of [20.02,20.48,21.02,21.48])dark.push([vx,-9.4,scZ+.11,.10,9.0,.14]);
 // Vertical rack framing pilasters flanking the dark gap and outer chasm walls.
 for(const px of [10.72,15.75,19.72,21.78,26.78])steel.push([px,-9.4,scZ+.32,.14,9.1,.86]);

 // Crisp white medical tape beside the intact lit pod immediately west of the dark gap (bay 8, x = 19.25).
 tape.push([19.25,.135,29.29,.24,.028,.08]);
 tape.push([19.25,-.26,29.68,.20,.09,.04]);

 // South Chasm west & east side wall sleeper pods (3 bays x 4 tiers each side).
 for(let t=0;t<4;t++){
  const y=TIER_Y[t];
  steel.push([11.02,y-.20,32.35,1.02,.20,3.20]);
  steel.push([26.48,y-.20,32.35,1.02,.20,3.20]);
  for(let j=0;j<3;j++){
   const cz=31.35+j;
   addSideFacingPod(10.625,1,cz,y,t);
   addSideFacingPod(26.875,-1,cz,y,t);
  }
 }

 // ==========================================================================
 // 2. NORTH MAIN CHASM (Vast living sleeper wall: 5 tiers north, 4 tiers east & west)
 //    Pit 0: x = 10.625..26.875, z = 10.0..22.5
 // ==========================================================================
 const ncZ=10.0;
 for(let t=0;t<5;t++){
  const y=TIER_Y[t];
  steel.push([18.75,y-.20,ncZ+.45,16.1,.20,1.16]);
  for(let k=0;k<16;k++)addSouthFacingPod(11.25+k,y,ncZ,t);
 }
 for(const px of [10.72,14.75,18.75,22.75,26.78])steel.push([px,-11.6,ncZ+.32,.14,11.3,.86]);

 // North Chasm west and east walls (10 bays x 4 tiers each side).
 for(let t=0;t<4;t++){
  const y=TIER_Y[t];
  steel.push([11.02,y-.20,16.4,1.02,.20,10.2]);
  steel.push([26.48,y-.20,16.4,1.02,.20,10.2]);
  for(let j=0;j<10;j++){
   const cz=11.9+j;
   addSideFacingPod(10.625,1,cz,y,t);
   addSideFacingPod(26.875,-1,cz,y,t);
  }
 }

 // ==========================================================================
 // 3. NORTH WALL OBSERVATION WINDOWS & OUTER HULL RIBS
 //    Framed windows look DOWN into descending sleeper rows behind the north
 //    wall (never sticking above the roof), and hull ribs frame the exterior.
 // ==========================================================================
 const hull:Box[]=[];
 const addObsBay=(x0:number,count:number)=>{
  const w=count,cx=x0+w/2;
  // Deep dark vault recess behind the north wall (z = -3.2..2.45, below wall top y = 3.6).
  dark.push([cx,-2.2,2.42,w+.24,5.4,.12]);
  dark.push([cx,-2.4,-.4,w+.8,5.6,.16]);
  steel.push([cx,1.12,2.58,w+.28,.14,.30]);
  steel.push([cx,3.18,2.58,w+.28,.16,.32]);
  for(let i=0;i<=count;i+=2)steel.push([x0+i,1.18,2.59,.12,2.04,.28]);
  // Descending sleeper tiers visible through the window panes (stepping DOWN and away).
  for(const [rowZ,rowY,tier] of [[1.55,1.35,1],[.65,.45,2],[-.25,-.45,3]] as const){
   steel.push([cx,rowY-.14,rowZ+.22,w+.4,.14,.62]);
   for(let i=0;i<count;i++)addSouthFacingPod(x0+.5+i,rowY,rowZ,tier,.56);
  }
 };
 addObsBay(5.8,8);  // West north wall window (x = 5.8..13.8)
 addObsBay(23.7,5); // East north wall window (x = 23.7..28.7, clear of 'return grille' at x = 30.0)

 // Outer ship hull plates, structural ribs, and longitudinal pipes beyond the walls
 // so the room sits inside a real vessel rather than floating in pure black.
 hull.push([18.75,3.38,-.7,34.4,.18,3.2]);          // North bulkhead roof deck
 hull.push([-1.2,-1.35,23.5,3.4,.22,42.0]);         // Port outer hull step
 hull.push([38.7,-1.35,23.5,3.4,.22,42.0]);         // Starboard outer hull step
 for(let rz=4;rz<=43;rz+=3.2){
  hull.push([-1.1,-1.15,rz,2.8,.55,.22]);
  hull.push([38.6,-1.15,rz,2.8,.55,.22]);
 }
 steel.push([-.6,-.45,23.5,.24,.24,41.0]);          // Port longitudinal coolant main
 steel.push([38.1,-.45,23.5,.24,.24,41.0]);         // Starboard longitudinal coolant main

 // ==========================================================================
 // 4. HEAVY BRIDGE BEAMS & GUARD RAILS
 // ==========================================================================
 // Central bridge load-bearing fascia girders and haunch corbels across the chasm.
 steel.push([18.75,-.68,29.46,16.5,.52,.44]);     // South bridge lip girder (above tier 0 pods)
 steel.push([18.75,-1.25,22.58,16.5,.70,.52]);    // North bridge lip girder
 // Bridge wall corbels anchoring both bridge faces into the east/west chasm piers.
 for(const cx of [11.05,26.45]){
  steel.push([cx,-2.1,29.52,.86,1.5,.52]);
  steel.push([cx,-2.5,22.42,.86,1.9,.64]);
 }
 // Deep chasm cross-ties below the pod tiers so the void reads as continuous ship structure.
 for(const tz of [13.5,18.5,31.9])steel.push([18.75,-11.8,tz,16.5,.45,.60]);

 // Pit 0 (North Chasm) guard rails, interrupted flush for cover[1..3] and 'stripped rack'.
 addGuardRunX(10.625,16.70,9.92);  // North edge west of cover[3]
 addGuardRunX(20.80,26.875,9.92);  // North edge east of cover[3]
 addGuardRunX(10.625,16.70,22.58); // Bridge north edge west of 'stripped rack' breach
 addGuardRunX(18.30,26.875,22.58); // Bridge north edge east of 'stripped rack' breach
 addGuardRunZ(10.0,14.32,10.54);   // West edge north of cover[2]
 addGuardRunZ(18.18,22.5,10.54);   // West edge south of cover[2]
 addGuardRunZ(10.0,16.70,26.96);   // East edge north of cover[1]
 addGuardRunZ(20.68,22.5,26.96);   // East edge south of cover[1]

 // Pit 1 (South Chasm) continuous perimeter guard rails.
 addGuardRunX(10.625,26.875,29.29);
 addGuardRunX(10.625,26.875,34.58);
 addGuardRunZ(29.375,34.5,10.54);
 addGuardRunZ(29.375,34.5,26.96);

 // ==========================================================================
 // 5. COVER BLOCKS (plan.cover[0..3] — every collision blocker rendered clearly)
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
  // Diagnostic pod monitor on west half + medical tape + cryo canisters on east half.
  steel.push([cart.cx-.85,.96,cart.cz-.12,1.10,.22,.72]);
  lifeUpper.push([cart.cx-.85,1.02,cart.cz+.25,.76,.10,.06]);
  tape.push([cart.cx-.42,1.17,cart.cz-.12,.18,.025,.24]);
  podBoxes[1].push([cart.cx+.68,.96,cart.cz-.25,.52,.18,.52]);
  podBoxes[1].push([cart.cx+1.26,.96,cart.cz-.25,.52,.18,.52]);
  rails.push([cart.x+cart.w-.08,.96,cart.cz,.08,.18,cart.d-.36]);
 }

 // cover[1]: Life-support console overlooking the North Chasm (story object + AI eye).
 const consoleBox=cRect(1);
 if(consoleBox){
  steel.push([consoleBox.cx,-.02,consoleBox.cz,consoleBox.w-.18,.26,consoleBox.d-.16]);
  rails.push([consoleBox.cx,.20,consoleBox.cz,consoleBox.w-.04,.72,consoleBox.d-.04]);
  podBoxes[0].push([consoleBox.cx,.88,consoleBox.cz,consoleBox.w,.14,consoleBox.d]);
  // Raised chasm-side instrument hood facing west over the chasm, with calm status strip toward operator.
  podBoxes[0].push([consoleBox.x+.40,.98,consoleBox.cz,.72,.20,consoleBox.d-.16]);
  lifeUpper.push([consoleBox.x+.77,1.03,consoleBox.cz,.06,.11,consoleBox.d-1.1]);
  lifeUpper.push([consoleBox.x+.40,1.04,consoleBox.z+consoleBox.d-.07,.48,.09,.06]);
  // Overhead stanchion on north-west corner carrying the AI's camera eye and amber lamp.
  const sx=consoleBox.x+.38,sz=consoleBox.z+.30;
  steel.push([sx,1.06,sz,.14,1.82,.14]);
  steel.push([sx+.30,2.76,sz+.14,.70,.12,.38]);
  podBoxes[2].push([sx+.62,2.56,sz+.30,.34,.24,.30]);
  aiEye.push([sx+.62,2.62,sz+.46,.14,.11,.08]);
 }

 // cover[2]: West coolant distribution manifold on west chasm kerb.
 const manifold=cRect(2);
 if(manifold){
  steel.push([manifold.cx,-.02,manifold.cz,manifold.w-.10,.24,manifold.d-.10]);
  rails.push([manifold.cx,.18,manifold.cz,manifold.w-.04,.72,manifold.d-.04]);
  podBoxes[0].push([manifold.cx,.86,manifold.cz,manifold.w,.14,manifold.d]);
  for(const dz of [-1.05,0,1.05])podBoxes[1].push([manifold.cx,.98,manifold.cz+dz,.96,.16,.58]);
  // Coolant header pipes turning down over the west chasm lip between pod bays to feed the sleeper tiers.
  for(const dz of [-.85,1.15]){
   steel.push([manifold.x+manifold.w+.08,.56,manifold.cz+dz,.44,.22,.22]);
   steel.push([manifold.x+manifold.w+.20,-2.42,manifold.cz+dz,.22,3.07,.22]);
  }
 }

 // cover[3]: Unbolted spare clamp frame resting on the north chasm kerb.
 const frame=cRect(3);
 if(frame){
  steel.push([frame.cx,-.02,frame.cz,frame.w-.06,.24,frame.d-.06]);
  rails.push([frame.cx,.18,frame.cz,frame.w-.08,.68,frame.d-.08]);
  podBoxes[0].push([frame.cx,.82,frame.cz,frame.w,.14,frame.d]);
  // Open U-clamp jaws matching the stripped rack below.
  for(const dx of [-1.15,1.15]){
   podBoxes[2].push([frame.cx+dx,.94,frame.cz-.45,.64,.18,.34]);
   podBoxes[2].push([frame.cx+dx,.94,frame.cz+.45,.64,.18,.34]);
  }
 }

 // ==========================================================================
 // 6. NORTH EXIT DOOR (inside North Airlock recess, north face z = 0.75)
 // ==========================================================================
 const exitX=plan.exit.x/U;
 rails.push([exitX-1.92,-.02,.92,.58,3.12,.42]);  // West jamb
 rails.push([exitX+1.92,-.02,.92,.58,3.12,.42]);  // East jamb
 podBoxes[0].push([exitX,2.66,.95,4.42,.56,.46]); // Heavy airlock header lintel
 rails.push([exitX-.82,-.02,.88,1.56,2.70,.20]);  // West leaf
 rails.push([exitX+.82,-.02,.88,1.56,2.70,.20]);  // East leaf
 dark.push([exitX,-.02,.82,.18,2.68,.16]);        // Central leaf seam
 steel.push([exitX,-.01,1.06,3.6,.04,.64]);       // Door threshold plate

 // ==========================================================================
 // 7. PHYSICAL HATCH OPENINGS & BROOD SUTURE LIPS (4 hatches)
 // ==========================================================================
 // 'west plenum' on west manifold bay wall (x = 0.625, z = 21.38).
 dark.push([.67,.01,21.38,.14,.98,1.52]);
 steel.push([.72,.96,21.38,.26,.16,1.82]);
 steel.push([.72,-.02,20.54,.26,1.12,.18]);
 steel.push([.72,-.02,22.22,.26,1.12,.18]);
 resin.push([.76,-.01,21.38,.24,.15,1.52]);

 // 'stripped rack' climb out of North Chasm onto Central Bridge north lip (x = 17.5, z = 22.5).
 dark.push([17.5,-6.8,22.36,1.42,6.84,.36]);
 for(const rx of [17.05,17.95])dark.push([rx,-6.8,22.22,.12,6.88,.16]);
 dark.push([17.5,-.12,22.58,1.48,.16,.36]);
 for(const cx of [16.82,18.18]){
  podBoxes[2].push([cx,-.01,22.58,.20,.38,.36]);
  resin.push([cx,-.01,22.62,.28,.20,.30]);
 }

 // 'suture cut' on east wall (x = 35.0, z = 35.0).
 dark.push([34.94,.01,35.0,.14,.98,1.52]);
 resin.push([34.88,.96,35.0,.28,.16,1.84]);
 resin.push([34.88,-.02,34.16,.28,1.12,.20]);
 resin.push([34.88,-.02,35.84,.28,1.12,.20]);
 steel.push([34.92,-.01,35.0,.22,.06,1.64]);

 // 'return grille' on tall north wall (x = 30.0, z = 2.5).
 dark.push([30.0,.01,2.56,1.56,1.72,.16]);
 steel.push([30.0,1.72,2.62,1.88,.18,.28]);
 steel.push([29.15,-.02,2.62,.18,1.90,.28]);
 steel.push([30.85,-.02,2.62,.18,1.90,.28]);
 steel.push([30.0,1.48,2.66,1.54,.08,.18]);
 steel.push([30.0,1.26,2.66,1.54,.08,.18]);
 resin.push([30.0,-.01,2.65,1.64,.16,.26]);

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
  {from:[15.6,-.4,29.8],width:2.8,to:[16.2,-5.2,32.8],count:14,seconds:11},
  {from:[11.2,-.3,16.2],width:2.0,to:[14.8,-6.2,16.8],count:12,seconds:10},
  {from:[19.4,-.5,10.6],width:3.6,to:[19.0,-6.8,14.5],count:14,seconds:12},
 ],0x9ad8ee,.22);
 root.add(vapour.mesh);

 const hatches=hatchGlow(plan.hatches,{
  'west plenum':[.75,21.38],
  'stripped rack':[17.5,22.65],
  'suture cut':[34.85,35],
  'return grille':[30,2.65],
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
   {x:15.4,y:4.8,z:30.6,color:0x96ecff,power:360,distance:7.6},
   // 2. Warm ivory-amber instrument lamp at the Life-Support Console and East Overlook.
   {x:29.6,y:6.0,z:19.5,color:0xffcb88,power:430,distance:9.6},
   // 3. Warm ivory-amber beacon lamp pooling on the floor in front of the North Exit Door.
   {x:18.75,y:4.6,z:3.1,color:0xffc47a,power:380,distance:7.3},
   // 4. Secondary cold cyan-ice chasm glow on the east lit pod bank (leaving x 19.75..21.75 dark).
   {x:24.4,y:4.4,z:30.6,color:0x96ecff,power:240,distance:7.0},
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
