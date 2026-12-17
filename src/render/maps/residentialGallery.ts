import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {Rect} from '../../game/roguelike/types';
import type {MapBuilder,MapLight} from './contract';
import {block,clay,greybox,type Box} from './greybox';
import {lightCeiling,type Opening} from './light';
import {hatchGlow} from './hatches';

const U=32;

/**
 * Cool desaturated slate corridor key and fill keep the public residential street
 * clearly lighter than dark enemies without the weapon flashlight, while warm
 * tungsten cabin lamps spill out through the breached partition walls and doorways.
 */
const LIGHT:MapLight={
 ambient:{sky:0x627788,ground:0x222c36,intensity:1.06},
 key:{color:0xcfe0ee,intensity:2.05,from:[-2.4,21,-3.4]},
 fill:{color:0x56748a,intensity:.76,from:[7,11,14]},
 rim:{color:0x9ec6e0,intensity:.22,from:[-8,7,-10]},
 actors:.84,
 outside:0x04070c,
 washes:[
  // Luggage queue and lead baggage cart readability on High and Low.
  {x:9.8,z:18.2,width:7.4,depth:4.8,soft:3.8,color:0xede2d0,strength:.44},
  // Warm tungsten interior cabin floor and crooked street bend highlight.
  {x:28.0,z:7.2,width:18.0,depth:5.6,soft:4.2,color:0xffc27d,strength:.38},
 ],
};

// One clean hull opening lights the playable deck while leaving outer hull ribs in moody shadow.
const CEILING_OPENINGS:readonly Opening[]=[
 [.6,1.6,43.9,33.4,1.2],
];

type RectMetres=Readonly<{x:number;z:number;w:number;d:number;cx:number;cz:number}>;

function toMetres(r:Rect|undefined):RectMetres|undefined{
 return r?{x:r.x/U,z:r.y/U,w:r.width/U,d:r.height/U,cx:(r.x+r.width/2)/U,cz:(r.y+r.height/2)/U}:undefined;
}

/** Merge axis-aligned boxes with optional pre-transformed geometries into one draw call. */
function mergedBlock(
 root:T.Object3D,
 material:T.Material,
 rows:readonly Box[],
 extras:readonly T.BufferGeometry[],
 name:string,
){
 const parts=rows.map(([x,y,z,w,h,d])=>new T.BoxGeometry(w,h,d).translate(x,y+h/2,z));
 const all=[...parts,...extras];
 const mesh=new T.Mesh(mergeGeometries(all),material);
 mesh.name=name;
 all.forEach(part=>part.dispose());
 mesh.castShadow=mesh.receiveShadow=true;
 root.add(mesh);
 return mesh;
}

export const residentialGallery:MapBuilder=plan=>{
 // Omit generic solid placeholders so custom clay pieces carry zero coplanar overlap.
 const root=greybox(plan,plan.solids.map((_,i)=>'solid-'+i));

 // Clay geometry buckets (14 merged meshes total, plus greybox floor and walls).
 const hull:Box[]=[];
 const steel:Box[]=[];
 const dark:Box[]=[];
 const panels:Box[]=[];
 const wood:Box[]=[];
 const trunks:Box[]=[];
 const coverCaps:Box[]=[];
 const brass:Box[]=[];
 const resin:Box[]=[];
 const arrivalLamp:Box[]=[];
 const sealedBar:Box[]=[];
 const cabinLamps:Box[]=[];
 const aiEye:Box[]=[];
 const woodExtras:T.BufferGeometry[]=[];
 const steelExtras:T.BufferGeometry[]=[];

 // ==========================================================================
 // 1. SEALED ARRIVAL BULKHEAD (x = 5.4..15.2 m on north wall z = 14.375 m)
 // ==========================================================================
 const bhZ=14.375;
 const bhCx=10.3;
 // Deep portal surround socketed into the north wall.
 steel.push([bhCx,-.02,bhZ-.01,9.70,3.52,.14]);
 // Heavy splayed outer piers and inner shoulders (east outer pier sits clear of solid[0]).
 panels.push([5.97,-.02,bhZ+.20,1.10,3.54,.52]);
 panels.push([6.93,-.02,bhZ+.12,0.94,3.36,.36]);
 panels.push([14.74,-.02,bhZ+.20,0.92,3.54,.52]);
 panels.push([13.76,-.02,bhZ+.11,1.12,3.36,.34]);
 // Heavy plinth boots and cornice bands on the splayed piers.
 steel.push([5.97,-.02,bhZ+.23,1.18,.34,.58]);
 steel.push([14.74,-.02,bhZ+.23,1.00,.34,.58]);
 // Massive overhead lintel and cantilevered boarding floodlight hood.
 steel.push([bhCx,2.86,bhZ+.25,9.92,.69,.64]);
 steel.push([bhCx,2.98,bhZ+.71,5.40,.28,.46]);
 arrivalLamp.push([bhCx,2.94,bhZ+.75,4.80,.12,.28]);
 // Twin closed disembarkation blast leaves (x = 7.4..13.2 m) with central dark seam.
 panels.push([8.82,-.02,bhZ+.06,2.80,2.94,.22]);
 panels.push([11.78,-.02,bhZ+.06,2.80,2.94,.22]);
 dark.push([bhCx,-.02,bhZ+.03,.24,2.92,.16]);
 // Horizontal leaf armor bands.
 for(const ry of [.32,2.24]){
  steel.push([8.82,ry,bhZ+.18,2.56,.16,.10]);
  steel.push([11.78,ry,bhZ+.18,2.56,.16,.10]);
 }
 // Heavy horizontal dogging/locking bars clamping the central seam shut.
 for(const ly of [1.16,1.68]){
  steel.push([bhCx,ly,bhZ+.23,3.70,.22,.20]);
  for(const cx of [8.65,bhCx,11.95])brass.push([cx,ly-.03,bhZ+.26,.34,.28,.24]);
 }
 // Steady sealed amber-red status bar above the locking bars and pier repeaters.
 steel.push([bhCx,2.52,bhZ+.17,2.84,.28,.12]);
 sealedBar.push([bhCx,2.58,bhZ+.21,2.60,.16,.12]);
 sealedBar.push([5.97,2.28,bhZ+.46,.42,.16,.08]);
 sealedBar.push([14.74,2.28,bhZ+.46,.42,.16,.08]);
 // Boarding apron threshold west of solid[0].
 steel.push([9.11,-.01,bhZ+.44,3.62,.04,.76]);

 // ==========================================================================
 // 2. COVER CARTS (plan.cover[0..2] — wheeled brass-rail baggage carts)
 // ==========================================================================
 const addLuggageCart=(rect:RectMetres|undefined,variant:0|1|2)=>{
  if(!rect)return;
  const {x,z,w,d,cx,cz}=rect;
  // Undercarriage & 4 heavy casters.
  dark.push([cx,-.02,cz,w-.36,.20,d-.36]);
  for(const sx of [-1,1])for(const sz of [-1,1]){
   dark.push([cx+sx*(w/2-.24),-.02,cz+sz*(d/2-.22),.22,.22,.16]);
  }
  // Steel flatbed deck.
  steel.push([cx,.18,cz,w-.04,.14,d-.04]);
  // Brass bellhop/porter frame rails at both ends (kept waist-to-chest height).
  for(const ex of [x+.12,x+w-.12]){
   brass.push([ex,.28,z+.18,.08,.84,.08]);
   brass.push([ex,.28,z+d-.18,.08,.84,.08]);
   brass.push([ex,1.05,cz,.06,.06,d-.30]);
   brass.push([ex,.68,cz,.05,.05,d-.32]);
  }
  brass.push([cx,1.07,z+.18,w-.24,.06,.06]);
  // Strapped colony trunks with noticeably lighter top caps so cover reads at a glance.
  const leftW=w*.46,rightW=w*.38;
  const leftCx=x+.24+leftW/2,rightCx=x+w-.24-rightW/2;
  const leftH=variant===1?.64:.58;
  const rightH=variant===2?.52:.62;
  trunks.push([leftCx,.30,cz+.04,leftW,leftH,d-.34]);
  coverCaps.push([leftCx,.30+leftH-.02,cz+.04,leftW+.04,.10,d-.30]);
  brass.push([leftCx-leftW*.28,.29,cz+.04,.08,leftH+.12,d-.26]);
  brass.push([leftCx+leftW*.28,.29,cz+.04,.08,leftH+.12,d-.26]);

  wood.push([rightCx,.30,cz-.04,rightW,rightH,d-.42]);
  coverCaps.push([rightCx,.30+rightH-.02,cz-.04,rightW+.04,.10,d-.38]);
  brass.push([rightCx,.29,cz-.04,.09,rightH+.12,d-.34]);

  // Smaller stacked travel case on top for silhouette variety.
  const topCx=variant===0?leftCx+.12:variant===1?rightCx-.10:cx;
  const topBase=.30+(variant===1?rightH:leftH)+.06;
  trunks.push([topCx,topBase,cz-.06,.92,.18,.78]);
  coverCaps.push([topCx,topBase+.16,cz-.06,.96,.08,.82]);
 };
 addLuggageCart(toMetres(plan.cover[0]),0);
 addLuggageCart(toMetres(plan.cover[1]),1);
 addLuggageCart(toMetres(plan.cover[2]),2);

 // ==========================================================================
 // 3. SOLID[0]: ARRIVAL MANIFEST PODIUM & OPEN FAMILY TRUNK
 // ==========================================================================
 const s0=toMetres(plan.solids[0]);
 if(s0){
  // Manifest podium on west side of solid[0], clear of bulkhead leaves.
  const px=s0.x+.60,pz=s0.z+.96;
  steel.push([px,-.02,pz,1.04,.16,1.06]);
  wood.push([px,.12,pz,.88,.92,.88]);
  wood.push([px,1.00,pz,1.08,.12,1.06]);
  coverCaps.push([px,1.10,pz+.04,.74,.06,.58]);
  brass.push([px,1.14,pz-.16,.66,.04,.06]);
  // Open family trunk on east side of solid[0], overflowing with folded linens.
  const tx=s0.x+s0.w-.98,tz=s0.z+.98;
  trunks.push([tx,-.02,tz,1.78,.62,1.10]);
  brass.push([tx-.62,.02,tz,.09,.56,1.14]);
  brass.push([tx+.62,.02,tz,.09,.56,1.14]);
  coverCaps.push([tx,.56,tz+.04,1.54,.16,.84]);
  wood.push([tx+.36,.66,tz+.08,.56,.22,.46]);
  coverCaps.push([tx+.36,.86,tz+.08,.58,.05,.48]);
  // Propped open trunk lid along the north edge of the trunk (south of bulkhead face).
  trunks.push([tx,.52,tz-.50,1.74,.72,.14]);
  coverCaps.push([tx,.58,tz-.42,1.56,.58,.06]);
  brass.push([tx,.54,tz-.50,1.82,.08,.18]);
 }

 // ==========================================================================
 // 4. SOLID[1] & SOLID[2]: CUTAWAY STREET-FRONT CABIN WALLS (<= 1.04 m TALL)
 //    + SINGLE CREW TRACE: TILTED CHAIR WEDGED UNDER CABIN 2'S LATCHED DOOR
 // ==========================================================================
 const addCutawayCabinWall=(rect:RectMetres|undefined,doorCenters:readonly number[])=>{
  if(!rect)return;
  const {z,w,d,cx,cz}=rect;
  // Painted cutaway wall body (top 0.94 m) and dark structural wall-core cap (top 1.02 m).
  panels.push([cx,-.02,cz,w-.04,.96,d-.04]);
  steel.push([cx,.92,cz,w,.10,d]);
  steel.push([cx,-.02,z+d-.02,w-.02,.16,.04]);
  // Latched corridor doors cut cleanly at <= 1.04 m with engaged interior bolts.
  for(const dcx of doorCenters){
   wood.push([dcx,-.02,cz,1.14,1.01,d+.03]);
   steel.push([dcx-.62,-.02,cz,.14,1.06,d+.06]);
   steel.push([dcx+.62,-.02,cz,.14,1.06,d+.06]);
   // Engaged brass deadbolt & interior door handle on the north (cabin-interior) face.
   dark.push([dcx-.34,.78,z-.03,.24,.18,.06]);
   brass.push([dcx-.22,.89,z-.04,.32,.06,.09]);
   brass.push([dcx-.40,.81,z-.05,.20,.06,.08]);
   // Exterior corridor pull bar on south face.
   brass.push([dcx-.26,.82,z+d+.04,.24,.06,.07]);
  }
 };
 const s1=toMetres(plan.solids[1]);
 const s2=toMetres(plan.solids[2]);
 addCutawayCabinWall(s1,[22.95,26.40]);
 addCutawayCabinWall(s2,[35.75]);

 // Tilted cabin chair wedged under Cabin 2's latched interior door handle (x ≈ 26.18, z = 9.91..10.37).
 {
  const pivotX=26.18,pivotZ=10.16,tilt=.23;
  const addTilted=(bucket:T.BufferGeometry[],lx:number,ly:number,lz:number,w:number,h:number,d:number)=>{
   const g=new T.BoxGeometry(w,h,d)
    .translate(lx,ly+h/2,lz)
    .rotateX(tilt)
    .translate(pivotX,0,pivotZ);
   bucket.push(g);
  };
  // Rear legs braced on floor, leaning backrest jammed beneath the interior door handle.
  addTilted(steelExtras,-.21,-.01,0,.05,.92,.05);
  addTilted(steelExtras,.21,-.01,0,.05,.92,.05);
  // Front legs slightly lifted off the deck by the tilt.
  addTilted(steelExtras,-.21,.02,-.26,.05,.41,.05);
  addTilted(steelExtras,.21,.02,-.26,.05,.41,.05);
  // Side stretcher bars.
  addTilted(steelExtras,-.21,.16,-.13,.04,.04,.26);
  addTilted(steelExtras,.21,.16,-.13,.04,.04,.26);
  // Warm wooden seat and twin backrest slats (offset cleanly on front of steel posts).
  addTilted(woodExtras,0,.42,-.14,.48,.06,.32);
  addTilted(woodExtras,0,.64,-.012,.46,.11,.036);
  addTilted(woodExtras,0,.80,-.012,.46,.11,.036);
 }

 // ==========================================================================
 // 5. SOLID[3..6]: BREACHED PARTITION PIERS & BROOD-SUTURED WALL HOLES (5.25 m)
 // ==========================================================================
 const addBreachedPartition=(northSolid:RectMetres|undefined,southSolid:RectMetres|undefined)=>{
  if(!northSolid||!southSolid)return;
  const cx=northSolid.cx,w=northSolid.w;
  // North pier (2.55 m tall), socketed cleanly into north wall z = 1.875 m.
  panels.push([cx,-.02,northSolid.cz-.03,w-.06,2.48,northSolid.d]);
  steel.push([cx,2.44,northSolid.cz-.02,w,.11,northSolid.d+.04]);
  dark.push([cx,-.02,northSolid.z+northSolid.d-.02,w-.20,2.44,.08]);
  // Neat dark oxblood brood-resin suture ribs lining the north raw cut jamb.
  for(const sy of [.04,.64,1.24,1.84]){
   resin.push([cx,sy,northSolid.z+northSolid.d+.03,w+.08,.48,.16]);
  }
  resin.push([cx,2.30,northSolid.z+northSolid.d+.04,w+.12,.22,.18]);

  // South pier (1.08 m cutaway), socketed cleanly into cutaway street wall.
  panels.push([cx,-.02,southSolid.cz+.02,w-.08,1.00,southSolid.d+.04]);
  steel.push([cx,.96,southSolid.cz+.03,w,.12,southSolid.d+.08]);
  dark.push([cx,-.02,southSolid.z+.02,w-.20,1.00,.08]);
  // Neat dark oxblood brood-resin suture ribs lining the south raw cut jamb.
  for(const sy of [.04,.54]){
   resin.push([cx,sy,southSolid.z-.03,w+.08,.42,.16]);
  }
  resin.push([cx,.92,southSolid.z-.04,w+.12,.14,.18]);

  // Flush-socketed floor breach threshold & neat resin suture seams (y <= 0.03 m).
  const gapZ0=northSolid.z+northSolid.d,gapZ1=southSolid.z;
  const gapLen=gapZ1-gapZ0,gapCz=(gapZ0+gapZ1)/2;
  dark.push([cx,-.01,gapCz,w-.16,.032,gapLen-.06]);
  for(let rz=gapZ0+.45;rz<=gapZ1-.45;rz+=.95){
   resin.push([cx,-.01,rz,w+.06,.038,.36]);
  }
 };
 addBreachedPartition(toMetres(plan.solids[3]),toMetres(plan.solids[4]));
 addBreachedPartition(toMetres(plan.solids[5]),toMetres(plan.solids[6]));

 // ==========================================================================
 // 6. SOLID[7..9]: CABIN BUILT-IN BUNKS, WATCH DESK & WARM LAMPS
 //    SOLID[10]: PORTER STAGING RACK ALONG WEST ARRIVAL WALL
 // ==========================================================================
 // solid[7]: Cabin 1 crew bunk, upper locker & warm wall sconce (clear of NW chamfer x + z = 20.0).
 const s7=toMetres(plan.solids[7]);
 if(s7){
  const bunkX0=s7.x+1.50,bunkX1=s7.x+s7.w-.04;
  const bunkW=bunkX1-bunkX0,bunkCx=(bunkX0+bunkX1)/2;
  const bunkCz=s7.z+.92;
  steel.push([bunkCx,-.02,bunkCz,bunkW,.48,1.28]);
  wood.push([bunkCx,.06,bunkCz+.63,bunkW-.16,.34,.08]);
  // 0.68 m mattress deck + blanket + pillow.
  coverCaps.push([bunkCx,.46,bunkCz,bunkW-.08,.22,1.18]);
  trunks.push([bunkCx+.38,.52,bunkCz,bunkW*.56,.20,1.22]);
  coverCaps.push([bunkX0+.38,.66,bunkCz,.58,.14,.84]);
  // Low footlocker tucked inside the chamfer corner.
  trunks.push([s7.x+1.03,-.02,s7.z+1.29,.82,.44,.56]);
  coverCaps.push([s7.x+1.03,.40,s7.z+1.29,.86,.07,.60]);
  // 2.2 m upper wall locker against the 3.6 m north wall + warm wall sconce.
  wood.push([s7.x+2.82,1.48,s7.z+.26,1.70,.74,.58]);
  brass.push([s7.x+2.82,1.62,s7.z+.56,1.40,.06,.05]);
  brass.push([s7.x+2.85,1.38,s7.z+.12,.42,.08,.22]);
  cabinLamps.push([s7.x+2.85,1.24,s7.z+.12,.34,.15,.16]);
 }

 // solid[8]: Cabin 2 watch desk (west) + hooded desk lamp + unmade crew bunk (east) + upper shelves.
 const s8=toMetres(plan.solids[8]);
 if(s8){
  // West half: built-in watch desk (0.82 m high).
  const deskCx=s8.x+1.66,deskCz=s8.z+.76;
  wood.push([s8.x+.40,-.02,deskCz+.02,.68,.76,1.46]);
  wood.push([s8.x+2.90,-.02,deskCz+.02,.68,.76,1.46]);
  dark.push([deskCx,-.02,s8.z+.24,1.92,.74,.46]);
  wood.push([deskCx,.72,deskCz,3.26,.10,1.60]);
  // Open watch logbook & ledger pages on desk surface.
  coverCaps.push([deskCx-.04,.81,deskCz+.26,.92,.05,.58]);
  brass.push([deskCx-.04,.85,deskCz+.02,.76,.03,.04]);
  // Warm glowing hooded desk lamp on east side of watch desk.
  const lampX=s8.x+2.64,lampZ=s8.z+.62;
  brass.push([lampX,.80,lampZ,.26,.06,.26]);
  brass.push([lampX+.06,.84,lampZ-.06,.06,.52,.06]);
  brass.push([lampX-.08,1.30,lampZ+.04,.56,.14,.38]);
  cabinLamps.push([lampX-.08,1.23,lampZ+.04,.44,.09,.30]);
  // Upper cabin shelves above desk.
  wood.push([deskCx,1.62,s8.z+.24,3.00,.10,.52]);
  wood.push([deskCx,2.16,s8.z+.24,3.00,.10,.52]);
  trunks.push([s8.x+.92,1.70,s8.z+.28,.64,.34,.38]);
  coverCaps.push([s8.x+2.18,1.70,s8.z+.28,.72,.26,.36]);
  // East half: unmade crew bunk + upper locker.
  const bunkCx=s8.x+5.08,bunkCz=s8.z+.80;
  steel.push([bunkCx,-.02,bunkCz,3.24,.50,1.54]);
  wood.push([bunkCx,.06,bunkCz+.75,3.08,.36,.08]);
  coverCaps.push([bunkCx,.48,bunkCz,3.12,.22,1.42]);
  // Bunched blanket at foot & askew pillow at head.
  trunks.push([bunkCx+.74,.64,bunkCz+.06,1.54,.20,1.38]);
  coverCaps.push([bunkCx-1.08,.68,bunkCz-.08,.64,.14,.76]);
  wood.push([bunkCx,1.64,s8.z+.26,2.96,.70,.58]);
  brass.push([bunkCx,1.80,s8.z+.56,2.60,.06,.05]);
 }

 // solid[9]: Cabin 3 steward berth & warm glowing bedside lamp.
 const s9=toMetres(plan.solids[9]);
 if(s9){
  const cz=s9.z+.80;
  steel.push([s9.cx,-.02,cz,s9.w-.06,.50,1.54]);
  trunks.push([s9.cx+.18,.48,cz,s9.w-.48,.22,1.42]);
  coverCaps.push([s9.x+s9.w-.42,.68,cz-.06,.56,.14,.86]);
  // Bedside cabinet and warm bedside lamp on west end.
  wood.push([s9.x+.36,.45,s9.z+.37,.62,.49,.62]);
  brass.push([s9.x+.36,.92,s9.z+.36,.24,.06,.24]);
  brass.push([s9.x+.36,1.18,s9.z+.36,.36,.12,.36]);
  cabinLamps.push([s9.x+.36,.97,s9.z+.36,.26,.22,.26]);
  // Overhead cabin locker.
  wood.push([s9.cx,1.64,s9.z+.24,s9.w-.18,.64,.52]);
  brass.push([s9.cx,1.78,s9.z+.51,s9.w-.48,.05,.05]);
 }

 // solid[10]: Porter staging rack & folded luggage straps along west arrival wall (1.12 m tall).
 const s10=toMetres(plan.solids[10]);
 if(s10){
  const rx=s10.cx+.02,rw=s10.w-.08;
  // Steel rack uprights and twin shelves (clear of 1.1 m cutaway wall).
  steel.push([rx,.16,s10.cz,rw,.08,s10.d-.12]);
  steel.push([rx,.94,s10.cz,rw,.08,s10.d-.12]);
  for(const rz of [s10.z+.12,s10.cz,s10.z+s10.d-.12]){
   steel.push([s10.x+.12,-.02,rz,.10,1.14,.10]);
   steel.push([s10.x+s10.w-.10,-.02,rz,.10,1.14,.10]);
  }
  // Stowed valises on lower deck and bright folded straps/tags on top deck.
  trunks.push([rx,.22,s10.cz-.96,rw-.22,.54,1.38]);
  trunks.push([rx,.22,s10.cz+.96,rw-.22,.50,1.42]);
  coverCaps.push([rx,1.00,s10.cz-.82,rw-.24,.10,1.22]);
  coverCaps.push([rx,1.00,s10.cz+.86,rw-.24,.10,1.18]);
  brass.push([rx,1.08,s10.cz-.82,rw-.18,.04,.16]);
  brass.push([rx,1.08,s10.cz+.86,rw-.18,.04,.16]);
 }

 // ==========================================================================
 // 7. THE AI'S EYE (x = 16.08 m, y = 2.68 m, z = 14.62 m)
 // ==========================================================================
 // Cantilevered corner bracket on the Arrival Bulkhead / Cabin 1 street corner,
 // aimed down the public street while all three breached cabins lie behind its gaze.
 steel.push([16.08,2.56,14.38,.28,.38,.12]);
 steel.push([16.08,2.74,14.52,.12,.10,.26]);
 dark.push([16.08,2.58,14.52,.30,.22,.22]);
 aiEye.push([16.08,2.63,14.62,.14,.11,.08]);

 // ==========================================================================
 // 8. WORKING EAST EXIT DOOR (x = 44.15 m, z = 16.56 m)
 // ==========================================================================
 const exitZ=plan.exit.y/U;
 const exitX=44.15;
 // Clearly smaller and mechanically distinct from the monumental Sealed Arrival Bulkhead.
 steel.push([exitX-.09,-.02,exitZ-1.56,.44,2.88,.42]); // North jamb
 steel.push([exitX-.09,-.02,exitZ+1.56,.44,2.88,.42]); // South jamb
 steel.push([exitX-.10,2.42,exitZ,.50,.46,3.64]);      // Header lintel
 panels.push([exitX-.05,-.02,exitZ-.68,.24,2.46,1.28]); // North sliding leaf
 panels.push([exitX-.05,-.02,exitZ+.68,.24,2.46,1.28]); // South sliding leaf
 dark.push([exitX-.01,-.02,exitZ,.20,2.45,.14]);       // Central leaf seam
 brass.push([exitX-.18,1.06,exitZ-.36,.08,.12,.34]);   // North leaf handle bar
 brass.push([exitX-.18,1.06,exitZ+.36,.08,.12,.34]);   // South leaf handle bar
 steel.push([exitX-.28,-.01,exitZ,.50,.04,3.10]);      // Threshold plate

 // ==========================================================================
 // 9. PHYSICAL HATCH OPENINGS & BROOD SUTURE LIPS (4 hatches)
 // ==========================================================================
 // 'cabin 1 breach' on north wall (x = 22.375, z = 1.875) — breached service trunk.
 dark.push([22.375,.01,1.93,1.48,1.65,.17]);
 steel.push([22.375,1.64,1.99,1.80,.20,.30]);
 steel.push([21.555,-.02,1.98,.20,1.84,.28]);
 steel.push([23.195,-.02,1.98,.20,1.84,.28]);
 steel.push([22.375,1.38,2.02,1.44,.08,.16]);
 resin.push([22.375,-.01,2.04,1.56,.14,.24]);
 resin.push([21.60,.12,2.08,.22,.84,.20]);
 resin.push([23.15,.12,2.08,.22,.84,.20]);

 // 'cabin 3 suture' on north wall (x = 36.5, z = 1.875) — clean resin-stitched cut.
 dark.push([36.5,.01,1.93,1.44,1.57,.17]);
 resin.push([36.5,1.54,2.00,1.82,.22,.32]);
 resin.push([35.70,-.02,1.99,.24,1.74,.30]);
 resin.push([37.30,-.02,1.99,.24,1.74,.30]);
 resin.push([36.5,-.01,2.04,1.52,.12,.24]);
 steel.push([36.5,-.01,2.09,1.62,.05,.26]);

 // 'baggage hoist' on west alcove wall (x = 0.875, z = 21.875, cutaway <= 1.06 m).
 dark.push([.91,.01,21.875,.16,.95,1.56]);
 steel.push([.97,-.02,21.015,.26,1.07,.20]);
 steel.push([.97,-.02,22.735,.26,1.07,.20]);
 steel.push([.98,.94,21.875,.28,.12,1.92]);
 panels.push([1.05,.78,21.875,.18,.17,1.50]);
 resin.push([1.04,-.01,21.875,.24,.12,1.50]);

 // 'steward duct' on south street wall (x = 28.75, z = 25.0, cutaway <= 1.04 m).
 dark.push([28.75,.01,24.95,1.50,.91,.15]);
 steel.push([27.92,-.02,24.90,.18,1.05,.25]);
 steel.push([29.58,-.02,24.90,.18,1.05,.25]);
 steel.push([28.75,.92,24.90,1.88,.12,.28]);
 steel.push([28.75,.78,24.87,1.46,.08,.14]);
 resin.push([28.75,-.01,24.85,1.52,.11,.22]);

 // ==========================================================================
 // 10. RESIDENTIAL INTERIOR WALL RHYTHM & OUTER SHIP CONTEXT
 // ==========================================================================
 // Subtle pilasters, cornices and brass handrails on the tall 3.6 m interior walls.
 steel.push([29.35,3.32,1.95,22.30,.22,.22]);
 steel.push([4.87,3.32,14.43,1.00,.22,.18]);
 steel.push([15.76,3.32,14.43,1.04,.22,.18]);
 for(const pz of [5.4,8.2,11.2,13.6])panels.push([16.31,-.02,pz,.20,3.54,.36]);
 for(const pz of [5.4,8.2,11.2])panels.push([42.44,-.02,pz,.20,3.54,.36]);
 brass.push([16.29,.96,9.10,.14,.10,9.80]);
 brass.push([42.44,.96,8.30,.14,.10,8.20]);

 // Dark unlit embarkation gangway vestibule beyond the Sealed Arrival Bulkhead (west of Cabin 1).
 hull.push([10.4,-.58,12.32,10.24,.52,3.44]);
 hull.push([5.45,-.08,12.42,.30,3.34,3.24]);
 hull.push([15.25,-.08,12.42,.30,3.34,3.24]);
 dark.push([10.3,-.08,10.75,5.80,3.06,.30]);
 for(const gz of [11.2,12.2,13.2])steel.push([10.4,2.95,gz,9.8,.36,.24]);
 steel.push([7.6,-.06,12.42,.18,.12,3.10]);
 steel.push([13.0,-.06,12.42,.18,.12,3.10]);

 // North outer hull roof apron, structural ribs and utility conduit (north of z = 1.575).
 hull.push([29.5,3.22,-.14,24.0,.20,3.32]);
 for(let rx=18.6;rx<=40.4;rx+=3.2)hull.push([rx,2.90,-.04,.26,.62,3.12]);
 steel.push([29.5,3.42,.60,23.6,.22,.22]);

 // West outer hull step, ribs, hoist shaft exterior and conduit (west of x = 0.575).
 hull.push([-.84,-1.25,23.75,2.72,.23,18.5]);
 for(let rz=15.5;rz<=32.5;rz+=3.0)hull.push([-.80,-1.04,rz,2.60,.56,.24]);
 hull.push([-.54,-2.20,21.85,2.14,3.18,5.70]);
 dark.push([-.54,.92,21.85,1.50,.10,4.60]);
 steel.push([-.35,-.45,23.9,.22,.24,17.8]);

 // East outer hull step, ribs, exit corridor stub and conduit (east of x = 44.55).
 hull.push([46.01,-1.25,14.0,2.78,.23,21.0]);
 for(let rz=4.5;rz<=23.5;rz+=3.0)hull.push([45.96,-1.04,rz,2.68,.56,.24]);
 hull.push([45.80,-.60,exitZ,2.40,1.56,4.30]);
 steel.push([45.25,-.45,14.0,.22,.24,20.0]);

 // ==========================================================================
 // 11. MERGED CLAY MESHES, REACTIVE EXIT LAMP, HATCH GLOW & LIGHT CEILING
 // ==========================================================================
 const hullMat=clay(0x1b252e);
 const steelMat=clay(0x303e49);
 const darkMat=clay(0x141c24);
 const panelMat=clay(0x88949e);
 const woodMat=clay(0x6e5542);
 const trunkMat=clay(0x8a6d52);
 const coverCapMat=clay(0xd8ccb8);
 const brassMat=clay(0xb89658);
 const resinMat=clay(0x3d1a22);
 const arrivalLampMat=clay(0xfff0d4,2.4);
 const sealedBarMat=clay(0xc83a24,1.8);
 const cabinLampMat=clay(0xffb662,2.6);
 const aiEyeMat=clay(0xffae45,2.4);
 const exitLampMat=clay(0xa82418,1.6);

 block(root,hullMat,hull,'outer-hull');
 mergedBlock(root,steelMat,steel,steelExtras,'steel-structure');
 block(root,darkMat,dark,'dark-recesses');
 block(root,panelMat,panels,'bulkhead-panels');
 mergedBlock(root,woodMat,wood,woodExtras,'cabin-wood');
 block(root,trunkMat,trunks,'trunk-body');
 block(root,coverCapMat,coverCaps,'cover-caps');
 block(root,brassMat,brass,'brass-trim');
 block(root,resinMat,resin,'brood-sutures');

 const arrivalLampMesh=block(root,arrivalLampMat,arrivalLamp,'arrival-lamp');
 arrivalLampMesh.castShadow=false;
 const sealedBarMesh=block(root,sealedBarMat,sealedBar,'sealed-bar');
 sealedBarMesh.castShadow=false;
 const cabinLampMesh=block(root,cabinLampMat,cabinLamps,'cabin-lamps');
 cabinLampMesh.castShadow=false;
 const aiEyeMesh=block(root,aiEyeMat,aiEye,'ai-eye-lamp');
 aiEyeMesh.castShadow=false;
 const exitLampMesh=block(root,exitLampMat,[[exitX-.37,2.54,exitZ,.12,.18,1.84]],'exit-header-lamp');
 exitLampMesh.castShadow=false;

 const hatches=hatchGlow(plan.hatches,{
  'cabin 1 breach':[22.375,1.95],
  'cabin 3 suture':[36.5,1.95],
  'baggage hoist':[.95,21.875],
  'steward duct':[28.75,24.92],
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
   // 1. Arrival Bulkhead boarding arch lamp over the luggage queue and manifest trunk (survives on Low).
   {x:10.6,y:5.5,z:16.8,color:0xffe6c2,power:540,distance:8.8},
   // 2. Cabin 2 warm tungsten desk lamp spilling through both breached partitions (survives on Low).
   {x:29.8,y:4.8,z:5.6,color:0xffad58,power:480,distance:7.8},
   // 3. Cabin 1 warm berth sconce spilling gold across the crooked street bend.
   {x:19.4,y:4.6,z:6.4,color:0xffb464,power:390,distance:7.4},
   // 4. Cabin 3 and East Exit threshold warm spill.
   {x:40.4,y:5.0,z:13.2,color:0xffc07a,power:410,distance:8.2},
  ],
  update({time,dt,exitOpen,reducedMotion,incoming}){
   if(exitOpen!==lastExitOpen){
    lastExitOpen=exitOpen;
    const hex=exitOpen?0x44df82:0xa82418;
    exitLampMat.color.setHex(hex);
    exitLampMat.emissive.setHex(hex);
    exitLampMat.emissiveIntensity=exitOpen?2.2:1.6;
   }
   hatches.update(time,dt,incoming,reducedMotion);
  },
  dispose(){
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
