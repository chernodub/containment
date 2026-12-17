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
  // Arrival Bulkhead apron, luggage queue and lead baggage cart readability on High and Low.
  {x:11.2,z:21.8,width:8.6,depth:5.2,soft:3.8,color:0xf4ead8,strength:.52},
  // Warm tungsten interior cabin floor and crooked street bend highlight.
  {x:31.0,z:7.4,width:17.5,depth:5.8,soft:4.2,color:0xffc27d,strength:.40},
 ],
};

// One clean hull opening lights the playable deck while leaving outer hull ribs in moody shadow.
const CEILING_OPENINGS:readonly Opening[]=[
 [.6,1.6,45.1,32.1,1.2],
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
 const hullExtras:T.BufferGeometry[]=[];
 const woodExtras:T.BufferGeometry[]=[];
 const steelExtras:T.BufferGeometry[]=[];
 const coverCapExtras:T.BufferGeometry[]=[];
 const brassExtras:T.BufferGeometry[]=[];

 // ==========================================================================
 // 1. SEALED ARRIVAL BULKHEAD (x = 7.4..15.5 m on north wall z = 19.25 m, y <= 2.52 m)
 // ==========================================================================
 const bhZ=19.25;
 const bhCx=11.45;
 // Deep portal surround socketed into the north wall (fits 100% inside Frame 1 at y <= 2.52 m).
 steel.push([bhCx,-.02,bhZ+.02,8.06,2.46,.14]);
 // Heavy splayed outer piers and inner shoulders (east outer pier sits cleanly west of solid[0]).
 panels.push([7.90,-.02,bhZ+.20,.90,2.48,.50]);
 panels.push([8.66,-.02,bhZ+.12,.72,2.30,.34]);
 panels.push([15.00,-.02,bhZ+.20,.90,2.48,.50]);
 panels.push([14.24,-.02,bhZ+.12,.72,2.30,.34]);
 // Heavy plinth boots on the splayed piers.
 steel.push([7.90,-.02,bhZ+.23,.98,.28,.56]);
 steel.push([15.00,-.02,bhZ+.23,.98,.28,.56]);
 // Compact overhead lintel (top 2.52 m) and stepped cantilevered boarding floodlight hood (top 2.50 m).
 steel.push([bhCx,2.18,bhZ+.25,8.10,.34,.60]);
 steel.push([bhCx,2.34,bhZ+.58,5.20,.16,.40]);
 arrivalLamp.push([bhCx,2.21,bhZ+.68,4.72,.15,.28]);
 // Twin closed disembarkation blast leaves (x = 8.98..13.92 m) with central dark seam.
 panels.push([10.18,-.02,bhZ+.08,2.40,2.22,.22]);
 panels.push([12.72,-.02,bhZ+.08,2.40,2.22,.22]);
 dark.push([bhCx,-.02,bhZ+.05,.22,2.20,.16]);
 // Lower leaf kick-armor band.
 steel.push([10.18,.26,bhZ+.19,2.18,.14,.08]);
 steel.push([12.72,.26,bhZ+.19,2.18,.14,.08]);
 // Heavy horizontal brass-clamped dogging bars centered at y = 0.85 m and y = 1.35 m.
 for(const ly of [.85,1.35]){
  steel.push([bhCx,ly-.09,bhZ+.23,3.50,.18,.18]);
  for(const cx of [9.95,bhCx,12.95])brass.push([cx,ly-.12,bhZ+.26,.34,.24,.22]);
 }
 // Steady sealed amber-red status bar centered at y = 1.88 m and pier repeaters.
 steel.push([bhCx,1.75,bhZ+.20,2.90,.26,.14]);
 sealedBar.push([bhCx,1.81,bhZ+.25,2.64,.14,.12]);
 sealedBar.push([7.90,1.81,bhZ+.45,.42,.14,.08]);
 sealedBar.push([15.00,1.81,bhZ+.45,.42,.14,.08]);
 // Boarding apron threshold centered under blast leaves, clear of solid[0].
 steel.push([bhCx,-.01,bhZ+.48,5.20,.04,.78]);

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
 addCutawayCabinWall(s1,[25.45,28.95]);
 // Cabin 3 door shifted clear of south pier solid[6] (x = 36.0..36.875) inside solid[2] (35.0..39.375).
 addCutawayCabinWall(s2,[37.75]);

 // Tilted cabin chair wedged under Cabin 2's latched interior door handle (x = 28.90, z = 9.59..10.35),
 // leaning back at 26 deg so the bright warm-oak seat cushion, lifted front legs, and angled brass
 // prop bar read unmistakably from the 54-deg south camera clear of solid[4] and the walkthrough lane.
 {
  const pivotX=28.90,pivotZ=9.94,tilt=.45;
  const addTilted=(bucket:T.BufferGeometry[],lx:number,ly:number,lz:number,w:number,h:number,d:number)=>{
   const g=new T.BoxGeometry(w,h,d)
    .translate(lx,ly+h/2,lz)
    .rotateX(tilt)
    .translate(pivotX,0,pivotZ);
   bucket.push(g);
  };
  // Rear legs braced on floor at z = 9.94, leaning backrest jammed under the 0.90 m brass door handle.
  addTilted(steelExtras,-.25,-.01,0,.06,.95,.06);
  addTilted(steelExtras,.25,-.01,0,.06,.95,.06);
  // Front legs clearly lifted off the deck at z ≈ 9.59 m.
  addTilted(steelExtras,-.25,.02,-.40,.06,.44,.06);
  addTilted(steelExtras,.25,.02,-.40,.06,.44,.06);
  // Side stretcher bars and front seat rail.
  addTilted(steelExtras,-.25,.18,-.20,.05,.05,.40);
  addTilted(steelExtras,.25,.18,-.20,.05,.05,.40);
  addTilted(steelExtras,0,.40,-.39,.50,.05,.05);
  // Warm wooden seat base, high-contrast warm-oak/cream seat cushion, and twin backrest slats.
  addTilted(woodExtras,0,.43,-.21,.56,.06,.44);
  addTilted(coverCapExtras,0,.48,-.22,.50,.06,.38);
  addTilted(woodExtras,0,.66,-.02,.54,.11,.04);
  addTilted(woodExtras,0,.81,-.02,.54,.11,.04);
  // Brass top wedge rail pressed directly against the interior door latch.
  addTilted(brassExtras,0,.92,-.01,.56,.06,.06);
  // Angled brass prop bar wedged from the floor (z = 9.66) straight up under the 0.90 m door handle (z = 10.33).
  const propLen=Math.hypot(.86,.67);
  brassExtras.push(
   new T.BoxGeometry(.065,propLen,.065)
    .rotateX(Math.atan2(.67,.86))
    .translate(28.59,.45,9.995),
  );
  // Floor foot-chock anchoring the angled prop bar.
  steelExtras.push(new T.BoxGeometry(.16,.07,.16).translate(28.59,.035,9.66));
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

  // Calm dark recessed wall-track sill across the full breach (leaving central 3.5 m clean).
  const gapZ0=northSolid.z+northSolid.d,gapZ1=southSolid.z;
  const gapLen=gapZ1-gapZ0,gapCz=(gapZ0+gapZ1)/2;
  dark.push([cx,-.01,gapCz,w-.16,.026,gapLen-.04]);
  // Organic stepped dark-oxblood brood-resin suture collars clustered within 0.85 m of each cut jamb.
  resin.push([cx,-.01,gapZ0+.14,w+.16,.13,.28]);
  resin.push([cx-.04,-.01,gapZ0+.40,w+.04,.075,.30]);
  resin.push([cx+.05,-.01,gapZ0+.68,w-.12,.036,.30]);
  resin.push([cx,-.01,gapZ1-.14,w+.16,.12,.28]);
  resin.push([cx+.04,-.01,gapZ1-.40,w+.04,.07,.30]);
  resin.push([cx-.05,-.01,gapZ1-.68,w-.12,.036,.30]);
 };
 addBreachedPartition(toMetres(plan.solids[3]),toMetres(plan.solids[4]));
 addBreachedPartition(toMetres(plan.solids[5]),toMetres(plan.solids[6]));

 // ==========================================================================
 // 6. SOLID[7..9]: CABIN BUILT-IN BUNKS, WATCH DESK & WARM LAMPS
 //    SOLID[10]: PORTER STAGING RACK ALONG WEST ARRIVAL WALL
 // ==========================================================================
 // solid[7]: Cabin 1 crew bunk, upper locker & warm wall sconce (clear of NW chamfer x + z = 23.125).
 const s7=toMetres(plan.solids[7]);
 if(s7){
  const bunkX0=s7.x+1.62,bunkX1=s7.x+s7.w-.04;
  const bunkW=bunkX1-bunkX0,bunkCx=(bunkX0+bunkX1)/2;
  const bunkCz=s7.z+.92;
  steel.push([bunkCx,-.02,bunkCz,bunkW,.48,1.28]);
  wood.push([bunkCx,.06,bunkCz+.63,bunkW-.16,.34,.08]);
  // 0.68 m mattress deck + blanket + pillow.
  coverCaps.push([bunkCx,.46,bunkCz,bunkW-.08,.22,1.18]);
  trunks.push([bunkCx+.36,.52,bunkCz,bunkW*.56,.20,1.22]);
  coverCaps.push([bunkX0+.36,.66,bunkCz,.56,.14,.84]);
  // Low footlocker tucked inside the chamfer corner.
  trunks.push([s7.x+1.12,-.02,s7.z+1.32,.72,.44,.52]);
  coverCaps.push([s7.x+1.12,.40,s7.z+1.32,.76,.07,.56]);
  // 2.2 m upper wall locker against the 3.6 m north wall + warm wall sconce.
  wood.push([s7.x+2.74,1.48,s7.z+.26,1.60,.74,.58]);
  brass.push([s7.x+2.74,1.62,s7.z+.56,1.32,.06,.05]);
  brass.push([s7.x+2.74,1.38,s7.z+.12,.42,.08,.22]);
  cabinLamps.push([s7.x+2.74,1.24,s7.z+.12,.34,.15,.16]);
 }

 // solid[8]: Cabin 2 watch desk (west) + hooded desk lamp + unmade crew bunk (east) + upper shelves.
 const s8=toMetres(plan.solids[8]);
 if(s8){
  // West half: built-in watch desk (0.82 m high).
  const deskCx=s8.x+1.60,deskCz=s8.z+.76;
  wood.push([s8.x+.38,-.02,deskCz+.02,.64,.76,1.46]);
  wood.push([s8.x+2.80,-.02,deskCz+.02,.64,.76,1.46]);
  dark.push([deskCx,-.02,s8.z+.24,1.82,.74,.46]);
  wood.push([deskCx,.72,deskCz,3.14,.10,1.60]);
  // Open watch logbook & ledger pages on desk surface.
  coverCaps.push([deskCx-.04,.81,deskCz+.26,.90,.05,.58]);
  brass.push([deskCx-.04,.85,deskCz+.02,.74,.03,.04]);
  // Warm glowing hooded desk lamp on east side of watch desk.
  const lampX=s8.x+2.54,lampZ=s8.z+.62;
  brass.push([lampX,.80,lampZ,.26,.06,.26]);
  brass.push([lampX+.06,.84,lampZ-.06,.06,.52,.06]);
  brass.push([lampX-.08,1.30,lampZ+.04,.56,.14,.38]);
  cabinLamps.push([lampX-.08,1.23,lampZ+.04,.44,.09,.30]);
  // Upper cabin shelves above desk.
  wood.push([deskCx,1.62,s8.z+.24,2.90,.10,.52]);
  wood.push([deskCx,2.16,s8.z+.24,2.90,.10,.52]);
  trunks.push([s8.x+.88,1.70,s8.z+.28,.62,.34,.38]);
  coverCaps.push([s8.x+2.10,1.70,s8.z+.28,.70,.26,.36]);
  // East half: unmade crew bunk + upper locker.
  const bunkCx=s8.x+4.88,bunkCz=s8.z+.80;
  steel.push([bunkCx,-.02,bunkCz,3.14,.50,1.54]);
  wood.push([bunkCx,.06,bunkCz+.75,2.98,.36,.08]);
  coverCaps.push([bunkCx,.48,bunkCz,3.02,.22,1.42]);
  // Bunched blanket at foot & askew pillow at head.
  trunks.push([bunkCx+.70,.64,bunkCz+.06,1.48,.20,1.38]);
  coverCaps.push([bunkCx-1.04,.68,bunkCz-.08,.62,.14,.76]);
  wood.push([bunkCx,1.64,s8.z+.26,2.88,.70,.58]);
  brass.push([bunkCx,1.80,s8.z+.56,2.52,.06,.05]);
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
  // Stowed valises on lower deck and bright folded straps/tags on top deck (sized to s10.d).
  trunks.push([rx,.22,s10.cz-s10.d*.23,rw-.22,.54,s10.d*.36]);
  trunks.push([rx,.22,s10.cz+s10.d*.23,rw-.22,.50,s10.d*.37]);
  coverCaps.push([rx,1.00,s10.cz-s10.d*.21,rw-.24,.10,s10.d*.32]);
  coverCaps.push([rx,1.00,s10.cz+s10.d*.21,rw-.24,.10,s10.d*.31]);
  brass.push([rx,1.08,s10.cz-s10.d*.21,rw-.18,.04,.14]);
  brass.push([rx,1.08,s10.cz+s10.d*.21,rw-.18,.04,.14]);
 }

 // ==========================================================================
 // 7. THE AI'S EYE (x = 19.22 m, y = 2.18 m, z = 19.50 m — 100% inside Frame 1)
 // ==========================================================================
 // Cantilevered corner bracket on the Arrival Bulkhead / Cabin 1 street corner,
 // aimed down the public street while all three breached cabins lie behind its gaze.
 steel.push([19.22,2.02,19.26,.28,.36,.12]);
 steel.push([19.22,2.22,19.40,.12,.10,.26]);
 dark.push([19.22,2.07,19.40,.30,.22,.22]);
 aiEye.push([19.22,2.125,19.50,.16,.11,.08]);

 // ==========================================================================
 // 8. WORKING EAST EXIT DOOR (x = 45.65 m, z = 17.1875 m)
 // ==========================================================================
 const exitZ=plan.exit.y/U;
 const exitX=45.65;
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
 // 'cabin 1 breach' on north wall (x = 24.875, z = 1.875) — breached service trunk.
 dark.push([24.875,.01,1.93,1.48,1.65,.17]);
 steel.push([24.875,1.64,1.99,1.80,.20,.30]);
 steel.push([24.055,-.02,1.98,.20,1.84,.28]);
 steel.push([25.695,-.02,1.98,.20,1.84,.28]);
 steel.push([24.875,1.38,2.02,1.44,.08,.16]);
 resin.push([24.875,-.01,2.04,1.56,.14,.24]);
 resin.push([24.10,.12,2.08,.22,.84,.20]);
 resin.push([25.65,.12,2.08,.22,.84,.20]);

 // 'cabin 3 suture' on north wall (x = 38.625, z = 1.875) — clean resin-stitched cut.
 dark.push([38.625,.01,1.93,1.44,1.57,.17]);
 resin.push([38.625,1.54,2.00,1.82,.22,.32]);
 resin.push([37.825,-.02,1.99,.24,1.74,.30]);
 resin.push([39.425,-.02,1.99,.24,1.74,.30]);
 resin.push([38.625,-.01,2.04,1.52,.12,.24]);
 steel.push([38.625,-.01,2.09,1.62,.05,.26]);

 // 'baggage hoist' on west alcove wall (x = 0.875, z = 25.3125, cutaway <= 1.06 m).
 dark.push([.91,.01,25.3125,.16,.95,1.56]);
 steel.push([.97,-.02,24.4525,.26,1.07,.20]);
 steel.push([.97,-.02,26.1725,.26,1.07,.20]);
 steel.push([.98,.94,25.3125,.28,.12,1.92]);
 panels.push([1.05,.78,25.3125,.18,.17,1.50]);
 resin.push([1.04,-.01,25.3125,.24,.12,1.50]);

 // 'steward duct' on south street wall (x = 31.125, z = 25.625, cutaway <= 1.04 m).
 dark.push([31.125,.01,25.575,1.50,.91,.15]);
 steel.push([30.295,-.02,25.525,.18,1.05,.25]);
 steel.push([31.955,-.02,25.525,.18,1.05,.25]);
 steel.push([31.125,.92,25.525,1.88,.12,.28]);
 steel.push([31.125,.78,25.495,1.46,.08,.14]);
 resin.push([31.125,-.01,25.475,1.52,.11,.22]);

 // ==========================================================================
 // 10. RESIDENTIAL INTERIOR WALL RHYTHM & OUTER SHIP CONTEXT (1480 x 1096)
 // ==========================================================================
 // Subtle pilasters, cornices and brass handrails on the tall 3.6 m interior walls.
 steel.push([31.875,3.32,1.95,21.10,.22,.22]);
 steel.push([11.875,3.32,19.30,14.80,.22,.18]);
 for(const pz of [5.4,8.6,12.0,15.4,18.2])panels.push([19.435,-.02,pz,.20,3.54,.36]);
 for(const pz of [5.4,8.4,11.4])panels.push([44.315,-.02,pz,.20,3.54,.36]);
 brass.push([19.42,.96,11.70,.14,.10,13.40]);
 brass.push([44.315,.96,8.60,.14,.10,7.20]);

 // Dark unlit embarkation gangway vestibule beyond the Sealed Arrival Bulkhead (x = 7.2..18.2, z = 15.6..18.95).
 hull.push([12.70,-.58,17.28,10.90,.52,3.34]);
 hull.push([7.35,-.08,17.30,.30,3.30,3.24]);
 hull.push([18.05,-.08,17.30,.30,3.30,3.24]);
 dark.push([12.70,-.08,15.78,6.20,3.00,.28]);
 for(const gz of [16.25,17.25,18.25])steel.push([12.70,2.90,gz,10.40,.34,.24]);
 steel.push([9.60,-.06,17.30,.18,.12,3.08]);
 steel.push([15.80,-.06,17.30,.18,.12,3.08]);

 // North outer hull roof apron, structural ribs and utility conduit (x = 21.25..42.5, z < 1.55).
 hull.push([31.875,3.22,-.14,21.20,.20,3.30]);
 for(let rx=22.2;rx<=41.6;rx+=3.2)hull.push([rx,2.90,-.06,.26,.62,3.12]);
 steel.push([31.875,3.42,.56,20.80,.22,.22]);

 // West outer hull step, ribs, hoist shaft exterior and conduit (west of x = 0.575).
 hull.push([-.84,-1.25,27.0,2.72,.23,16.0]);
 for(let rz=20.0;rz<=34.0;rz+=2.8)hull.push([-.80,-1.04,rz,2.60,.56,.24]);
 hull.push([-.54,-2.20,25.3125,2.14,3.18,5.70]);
 dark.push([-.54,.92,25.3125,1.50,.10,4.60]);
 steel.push([-.35,-.45,27.0,.22,.24,15.4]);

 // East outer hull step, ribs, exit corridor stub and conduit (east of x = 46.05).
 hull.push([47.48,-1.25,19.0,2.78,.23,32.0]);
 for(let rz=4.5;rz<=34.5;rz+=3.0)hull.push([47.44,-1.04,rz,2.68,.56,.24]);
 hull.push([47.30,-.60,exitZ,2.40,1.56,4.30]);
 steel.push([46.75,-.45,19.0,.22,.24,31.0]);

 // South-east exterior lower-deck hull framing, transverse ribs, longitudinal pipes & deck plating
 // (y = -1.25..-0.35 m, strictly outside z > 25.85 m and southeast of [28.125, 25.625]->[23.75, 32.5]).
 {
  const diagDx=23.75-28.125,diagDz=32.5-25.625;
  const diagLen=Math.hypot(diagDx,diagDz);
  const diagRot=-Math.atan2(diagDz,diagDx);
  const diagMx=(28.125+23.75)/2,diagMz=(25.625+32.5)/2;
  // Diagonal hull skirt hugging the outer face of the diagonal wall with zero playable intrusion.
  hullExtras.push(
   new T.BoxGeometry(diagLen+.12,.22,2.20)
    .translate(.14,-1.28+.11,-1.40)
    .rotateY(diagRot)
    .translate(diagMx,0,diagMz),
  );
  // Diagonal transverse flange ribs and steel service conduit parallel to the diagonal wall.
  for(const lx of [-2.4,0,2.4]){
   hullExtras.push(
    new T.BoxGeometry(.24,.44,1.90)
     .translate(lx,-1.06+.22,-1.35)
     .rotateY(diagRot)
     .translate(diagMx,0,diagMz),
   );
  }
  steelExtras.push(
   new T.BoxGeometry(diagLen-.20,.22,.22)
    .translate(.10,-.60+.11,-.82)
    .rotateY(diagRot)
    .translate(diagMx,0,diagMz),
  );
  // Stepped horizontal lower-deck hull plates across the SE exterior setback (no coplanar overlap).
  const seBands:readonly [z0:number,z1:number,x0:number][]=[
   [25.92,27.80,28.35],
   [27.80,29.60,27.25],
   [29.60,31.40,26.10],
   [31.40,32.90,24.95],
   [32.90,35.20,17.65],
  ];
  for(const [z0,z1,x0] of seBands){
   const w=46.09-x0,d=z1-z0;
   hull.push([x0+w/2,-1.25,z0+d/2,w,.23,d]);
  }
  // Transverse structural ship ribs running N-S across the SE hull deck (y = -1.04..-0.52).
  for(const rx of [26.5,29.5,32.5,35.5,38.5,41.5,44.5]){
   const z0=rx<29.0?29.25:26.05;
   const d=34.90-z0;
   hull.push([rx,-1.04,z0+d/2,.28,.52,d]);
  }
  // Dark recessed deck-plating bays between transverse ribs (y = -1.06..-0.98).
  for(const bx of [28.0,31.0,34.0,37.0,40.0,43.0]){
   const z0=bx<29.5?29.35:26.3;
   const d=34.6-z0;
   dark.push([bx,-1.06,z0+d/2,2.10,.08,d]);
  }
  // Longitudinal E-W hull girders and steel service pipes (y = -1.06..-0.42).
  for(const rz of [26.80,29.40,32.00,34.00]){
   const wallX=rz<32.5?23.75+(32.5-rz)*(4.375/6.875):23.75;
   const x0=Math.max(24.30,wallX+.65);
   const w=46.05-x0;
   hull.push([x0+w/2,-1.06,rz,w,.38,.24]);
  }
  for(const rz of [27.35,30.10,32.75]){
   const wallX=rz<32.5?23.75+(32.5-rz)*(4.375/6.875):23.75;
   const x0=Math.max(24.40,wallX+.75);
   const w=46.05-x0;
   steel.push([x0+w/2,-.64,rz,w,.22,.20]);
  }
 }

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
 const resinMat=clay(0x4a1d26);
 const arrivalLampMat=clay(0xfff0d4,2.4);
 const sealedBarMat=clay(0xc83a24,1.8);
 const cabinLampMat=clay(0xffb662,2.6);
 const aiEyeMat=clay(0xffae45,2.4);
 const exitLampMat=clay(0xa82418,1.6);

 mergedBlock(root,hullMat,hull,hullExtras,'outer-hull');
 mergedBlock(root,steelMat,steel,steelExtras,'steel-structure');
 block(root,darkMat,dark,'dark-recesses');
 block(root,panelMat,panels,'bulkhead-panels');
 mergedBlock(root,woodMat,wood,woodExtras,'cabin-wood');
 block(root,trunkMat,trunks,'trunk-body');
 mergedBlock(root,coverCapMat,coverCaps,coverCapExtras,'cover-caps');
 mergedBlock(root,brassMat,brass,brassExtras,'brass-trim');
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
  'cabin 1 breach':[24.875,1.95],
  'cabin 3 suture':[38.625,1.95],
  'baggage hoist':[.95,25.3125],
  'steward duct':[31.125,25.54],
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
   // 1. Arrival Bulkhead boarding flood over landmark & luggage queue (survives on Low).
   {x:11.6,y:5.4,z:20.8,color:0xffe8c6,power:620,distance:8.8},
   // 2. Cabin 2 warm tungsten desk lamp spilling through breaches & mid-street doorway (survives on Low).
   {x:31.8,y:4.8,z:5.6,color:0xffad58,power:490,distance:7.8},
   // 3. Cabin 1 warm berth sconce spilling gold out of Cabin 1's doorway across the street bend in Frame 1.
   {x:21.8,y:4.6,z:8.6,color:0xffb464,power:410,distance:7.4},
   // 4. Cabin 3 and East Exit threshold warm spill.
   {x:42.0,y:5.0,z:13.8,color:0xffc07a,power:420,distance:8.2},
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
