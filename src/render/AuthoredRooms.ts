import {applySurfacePolygonOffset, markKitFallback} from './world/surfaceDepthLayers';
import * as T from 'three';
import type {RoomTemplate} from '../game/roguelike/types';
import {shipDeckGeometry} from './world/ShipDeckGeometry';
import {act1ShipPresentation} from './world/Act1ShipPresentation';
import {act4Architecture} from './Act4Architecture';
import {room8OrganicVoids,room8RepairArchitecture,room8UsesAuthoredLoadingFloor} from './Room8RepairArchitecture';
import {relayRacksRoom} from './RelayRacksRoom';
import {PASSENGER_FINISHES} from './RoomEquipmentPalette';
import {PASSENGER_BLOCKOUT} from '../game/roguelike/authoredRoomTopologies';
import {containmentAnnulusBlockout} from './ContainmentAnnulusBlockout';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

type Point=Readonly<{x:number;y:number}>;
type Outline=readonly Point[];
type RoomPlan=Readonly<{width:number;height:number;boundary?:Outline;voids?:readonly Outline[];obstacles:readonly {x:number;y:number;width:number;height:number}[]}>;
const U=32,TAU=Math.PI*2;
export const AUTHORED_ROOMS=['passenger-vault','breached-loading-bay','relay-racks','overload-floor'] as const;
const outline=(t:RoomPlan):Outline=>t.boundary??[{x:0,y:0},{x:t.width,y:0},{x:t.width,y:t.height},{x:0,y:t.height}];
const path=(points:Outline)=>points.map(p=>new T.Vector2(p.x/U,-p.y/U));
/** The collision template is the sole source of deck edges and cut-outs. */
export function roomDeckShape(t:RoomPlan):T.Shape{
 const shape=new T.Shape(path(outline(t)));for(const hole of t.voids??[])shape.holes.push(new T.Path(path(hole)));return shape;
}
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
const bounds=(points:Outline)=>{const xs=points.map(p=>p.x/U),zs=points.map(p=>p.y/U),x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs);return {x:(x0+x1)/2,z:(z0+z1)/2,w:x1-x0,d:z1-z0,x0,x1,z0,z1};};
function contains(points:Outline,x:number,z:number){let inside=false;for(let i=0,j=points.length-1;i<points.length;j=i++){const a=points[i],b=points[j];if((a.y>z*U)!==(b.y>z*U)&&x*U<(b.x-a.x)*(z*U-a.y)/(b.y-a.y)+a.x)inside=!inside;}return inside;}

/** Room-local resources. No dimension-keyed global cache and no retained source meshes. */
class Fabricator{
 readonly root=new T.Group();private parts=new Map<T.Material,T.BufferGeometry[]>();
 readonly contact=new T.MeshBasicMaterial({color:0x020609,transparent:true,depthWrite:false,opacity:.34});
 readonly shaft=this.mat(0x536d76,.3,.83,0x24414a,.26);
 readonly paint=this.mat(0x34454b,.62,.66);readonly edge=this.mat(0x718184,.7,.36);
 readonly dark=this.mat(0x101b22,.5,.65);readonly deck=this.mat(0x263238,.32,.91);
 readonly ivory=this.mat(0x9dada6,.58,.4);readonly bronze=this.mat(0x91714a,.73,.42);
 readonly rust=this.mat(0x71452d,.56,.72);readonly chitin=this.mat(0x303b35,.25,.78);
 readonly ribs=this.mat(0x697164,.48,.64);readonly bolts=this.mat(0x69767a,.78,.47);
 readonly seam=this.mat(0x293a40,.3,.88);readonly stencil=this.mat(0x77745c,.2,.9);
 constructor(){
  this.contact.userData.actorMaterial=true;this.contact.name='environment-contact';this.cold.name='ship-cold-practical';this.warm.name='ship-warm-practical';this.shaft.name='shaft-liner';
  const contactData=new Uint8Array(32*32*4);for(let y=0;y<32;y++)for(let x=0;x<32;x++){const edge=Math.min(x,y,31-x,31-y)/6;contactData.set([255,255,255,Math.round(255*Math.min(1,edge)**2)],(y*32+x)*4);}
  const contactMap=new T.DataTexture(contactData,32,32);contactMap.needsUpdate=true;contactMap.magFilter=T.LinearFilter;this.contact.map=contactMap;this.contact.addEventListener('dispose',()=>contactMap.dispose());
  this.chitin.name='boarding-carapace';this.ribs.name='boarding-ribs';this.bolts.name='reactor-fasteners';this.deck.name='painted-steel-deck';
  // Eight-metre paint sheet: fine rolled grain, broad rubbed patches and sparse
  // staggered plate joints. No image requests or canvas dependency.
  const size=256,albedo=new Uint8Array(size*size*4),rough=new Uint8Array(size*size*4),normal=new Uint8Array(size*size*4);
  const relief=(x:number,z:number)=>{x=(x+size)%size;z=(z+size)%size;const dx=Math.min((x+(z<128?0:96))%256,256-(x+(z<128?0:96))%256),dz=Math.min(z%128,128-z%128);return -Math.max(0,1-Math.min(dx,dz)/2.5);};
  for(let z=0;z<size;z++)for(let x=0;x<size;x++){
   const i=(z*size+x)*4,hash=((x*73856093)^(z*19349663))>>>0,grain=(hash%13)-6;
   const wear=Math.sin(x*.037+Math.sin(z*.025))*3+Math.cos(z*.052)*2;
   const joint=(z===0||z===128||((x+(z<128?0:96))%256===0))?14:0;
   const scratch=(hash%229===0&&x%19<12)?9:0,c=Math.round(228+grain*.55+wear-joint+scratch);
   albedo.set([c,c,c,255],i);const r=Math.round(234+wear*2);rough.set([r,r,r,255],i);
   const n=new T.Vector3((relief(x-1,z)-relief(x+1,z))*.9,(relief(x,z-1)-relief(x,z+1))*.9,1).normalize();normal.set([Math.round(128+n.x*127),Math.round(128+n.y*127),Math.round(128+n.z*127),255],i);
  }
  const texture=(data:Uint8Array)=>{const t=new T.DataTexture(data,size,size);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t;};
  this.deck.map=texture(albedo);this.deck.map.colorSpace=T.SRGBColorSpace;this.deck.roughnessMap=texture(rough);this.deck.normalMap=texture(normal);this.deck.normalScale.set(.65,.65);
  this.deck.addEventListener('dispose',()=>{this.deck.map?.dispose();this.deck.roughnessMap?.dispose();this.deck.normalMap?.dispose();});
 }
 readonly cold=this.mat(0x6ac9d3,.42,.27,0x38919c,.8);readonly warm=this.mat(0xe7ab65,.4,.38,0xd67d34,.7);
 readonly body=this.mat(0x53646b,.1,.83);readonly skin=this.mat(0xb5a48e,.1,.77);
 private mat(color:number,metalness:number,roughness:number,emissive=0,emissiveIntensity=0){const m=new T.MeshStandardMaterial({color,metalness,roughness,emissive,emissiveIntensity});m.userData.actorMaterial=true;return m;}
 add(g:T.BufferGeometry,m:T.Material,position=new T.Vector3(),rotation=new T.Euler(),scale=new T.Vector3(1,1,1)){
  // Capture local origins before material batching erases individual fixtures.
  if(m instanceof T.MeshStandardMaterial&&m.emissiveIntensity>=.5&&m.emissive.getHex()!==0&&position.y>=.65){
   const fixtures=this.root.userData.lightFixtures??=[];
   if(fixtures.length<256)fixtures.push({x:position.x,y:position.y,z:position.z,color:m.emissive.getHex()});
  }
  const matrix=new T.Matrix4().compose(position,new T.Quaternion().setFromEuler(rotation),scale),flat=g.index?g.toNonIndexed():g.clone();g.dispose();flat.applyMatrix4(matrix);if(m===this.deck){const p=flat.getAttribute('position'),uv=flat.getAttribute('uv');for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)/8,p.getZ(i)/8);}const parts=this.parts.get(m)??[];parts.push(flat);this.parts.set(m,parts);
 }
 box(x:number,y:number,z:number,w:number,h:number,d:number,m:T.Material,r=.04,angle=0){if(y-h/2<=.05&&y+h/2>.25&&h>.3)this.add(new T.PlaneGeometry(w+.6,d+.6),this.contact,v(x,.012,z),new T.Euler(-Math.PI/2,0,angle));this.add(r?new RoundedBoxGeometry(w,h,d,1,Math.min(r,w/3,h/3,d/3)):new T.BoxGeometry(w,h,d),m,v(x,y,z),new T.Euler(0,angle,0));}
 pipe(a:T.Vector3,b:T.Vector3,r:number,m:T.Material,r2=r){const g=new T.CylinderGeometry(r2,r,a.distanceTo(b),10);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(v(0,1,0),b.clone().sub(a).normalize()));this.add(g,m,a.clone().add(b).multiplyScalar(.5));}
 ring(x:number,y:number,z:number,r:number,t:number,m:T.Material,start=0,length=TAU){this.add(new T.TorusGeometry(r,t,6,64,length),m,v(x,y,z),new T.Euler(-Math.PI/2,0,start));}
 ellipsoid(x:number,y:number,z:number,w:number,h:number,d:number,m:T.Material){this.add(new T.SphereGeometry(1,12,8),m,v(x,y,z),new T.Euler(),v(w,h,d));}
 slab(points:Outline,y:number,depth:number,m:T.Material){this.add(new T.ExtrudeGeometry(new T.Shape(path(points)),{depth,bevelEnabled:false,steps:1}),m,v(0,y,0),new T.Euler(-Math.PI/2,0,0));}
 sign(text:string,x:number,y:number,z:number,width:number){
  this.box(x,y,z,width,.09,.8,this.dark,.035);
  if(typeof document==='undefined')return;
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=128;const c=canvas.getContext('2d');if(!c)return;c.fillStyle='#18262b';c.fillRect(0,0,1024,128);c.fillStyle='#edc28a';c.font='600 66px monospace';c.textAlign='center';c.textBaseline='middle';c.fillText(text,512,66,990);
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=8;
  const material=new T.MeshStandardMaterial({map:texture,emissiveMap:texture,emissive:0xffffff,emissiveIntensity:.25,roughness:.7});applySurfacePolygonOffset(material, 'recessedDisplay');material.userData.actorMaterial=true;material.addEventListener('dispose',()=>texture.dispose());
  this.add(new T.PlaneGeometry(width-.1,.7),material,v(x,y+.056,z),new T.Euler(-Math.PI/2,0,0));
 }
 finish(){for(const [material,parts]of this.parts){const geometry=mergeGeometries(parts,false);parts.forEach(g=>g.dispose());if(geometry){const mesh=new T.Mesh(geometry,material);mesh.userData.bakedEnvironment=true;mesh.castShadow=material!==this.contact;mesh.receiveShadow=material!==this.contact;this.root.add(mesh);}}
  // Dispose palette entries unused by this room as well.
  const used=new Set(this.parts.keys());for(const value of Object.values(this))if(value instanceof T.Material&&!used.has(value))value.dispose();this.parts.clear();return this.root;
 }
}
function edgeArchitecture(f:Fabricator,t:RoomPlan,scar=false){
 const perimeter=outline(t);
 // Separate armoured cassettes follow each true polygon edge, including sloped facets.
 for(let i=0;i<perimeter.length;i++){
  const a=perimeter[i],b=perimeter[(i+1)%perimeter.length],ax=a.x/U,az=a.y/U,bx=b.x/U,bz=b.y/U,length=Math.hypot(bx-ax,bz-az),angle=-Math.atan2(bz-az,bx-ax),segments=Math.max(1,Math.ceil(length/2.8));
  const rear=(az+bz)/2<t.height/U*.32,height=rear?1.55:.42;
  for(let j=0;j<segments;j++){const s=(j+.5)/segments,x=ax+(bx-ax)*s,z=az+(bz-az)*s,w=length/segments-.055;
   f.box(x,height/2-.25,z,w,height,.38,f.paint,.055,angle);f.box(x,height-.22,z,w,.09,.5,f.edge,.025,angle);
   if(j%2===0)f.box(x,height-.15,z,.68,.045,.12,rear?f.cold:f.warm,.012,angle);
   if(scar&&rear){f.box(x,.36,z,w-.12,.7,.46,f.rust,.04,angle);f.box(x,.77,z,w-.08,.09,.57,f.bronze,.02,angle);for(const side of [-1,1])f.pipe(v(x+Math.cos(-angle)*side*w*.4,-.15,z+Math.sin(-angle)*side*w*.4),v(x+Math.cos(-angle)*side*w*.4,1.1,z+Math.sin(-angle)*side*w*.4),.08,f.edge);}
  }
  // Sparse flush service hatches and inset edge seams supply scale, not a tile grid.
  const midpoint=v((ax+bx)/2,0,(az+bz)/2),center=bounds(perimeter),inward=v(center.x-midpoint.x,0,center.z-midpoint.z).normalize();
  const hatch=midpoint.clone().addScaledVector(inward,1.15);
  if(i%2===0&&contains(perimeter,hatch.x,hatch.z)&&!(t.voids??[]).some(h=>contains(h,hatch.x,hatch.z))){f.box(hatch.x,-.012,hatch.z,1.45,.016,.82,f.dark,.025,angle);f.box(hatch.x,-.001,hatch.z,1.35,.01,.72,f.paint,.02,angle);f.box(hatch.x,.006,hatch.z,.32,.012,.05,f.edge,.008,angle);}
  f.pipe(v(ax,-.58,az),v(bx,-.58,bz),.17,f.dark);
 }
 for(const hole of t.voids??[]){
  f.slab(hole,-5,.12,f.dark);
  for(let i=0;i<hole.length;i++){
   const start=hole[i],end=hole[(i+1)%hole.length],p=v(start.x/U,0,start.y/U),q=v(end.x/U,0,end.y/U),length=p.distanceTo(q),steps=Math.ceil(length/2.2);
   f.pipe(p.clone().setY(-.26),q.clone().setY(-.26),.16,f.edge);if(scar)continue;f.pipe(p.clone().setY(.45),q.clone().setY(.45),.045,f.ivory);
   // Inset liners and projecting ribs stay inside the opening, not under deck.
   const center=bounds(hole),inward=v(center.x-(p.x+q.x)/2,0,center.z-(p.z+q.z)/2).normalize();
   const a=p.clone().addScaledVector(inward,.2),b=q.clone().addScaledVector(inward,.2),mid=a.clone().add(b).multiplyScalar(.5);
   f.box(mid.x,-2.15,mid.z,length,3.9,.12,f.shaft,.02,-Math.atan2(q.z-p.z,q.x-p.x));
   for(const y of [-1.2,-2.5,-3.7])f.pipe(a.clone().setY(y),b.clone().setY(y),.065,f.cold);
   for(let j=0;j<steps;j++){const s=a.clone().lerp(b,(j+.5)/steps).addScaledVector(inward,.14);f.pipe(s.clone().setY(-4),s.clone().setY(-.18),.105,f.shaft);}
  }
 }
}
function passengerVault(room:Fabricator,t:RoomPlan){
 const f=new Fabricator();
 // These finishes belong only to this fallback, never the perimeter or global MAT.
 f.paint.color.setHex(PASSENGER_FINISHES.PV_shared_enclosure_monitor_atlas.color);
 f.ivory.color.setHex(PASSENGER_FINISHES.PV_shell.color);
 f.ivory.name='passenger-fallback-lids';
 f.dark.color.setHex(PASSENGER_FINISHES.PV_ancillary_recess.color);
 f.dark.metalness=PASSENGER_FINISHES.PV_ancillary_recess.metalness!;
 f.dark.roughness=PASSENGER_FINISHES.PV_ancillary_recess.roughness!;
 const box=(x:number,h:number,y:number,w:number,d:number,l:number,m:T.Material)=>f.box(x/U,h/U,y/U,w/U,d/U,l/U,m,0);
 // Neutral blockout only. A full-height sealed plinth makes the whole row
 // contact conservative, including the infill between closed chamber volumes.
 f.root.userData.sealedPassengers=16;
 f.root.userData.storyFixtures=PASSENGER_BLOCKOUT.map(({id},i)=>({id,footprint:t.voids?.[i]}));
 for(const [i,role] of PASSENGER_BLOCKOUT.entries()){
  const b=bounds(t.voids![i]),x=b.x*U,y=b.z*U;
  box(x,role.row?12:role.height/2,y,b.w*U,role.row?24:role.height,b.d*U,f.paint);
  if(!role.row)continue;
  const north=i<2,cy=y+(north?8:-8);
  for(let slot=0;slot<4;slot++){
   const cx=b.x0*U+25+slot*50;
   box(cx,32,cy,40,16,88,f.ivory);
   // Broad live band at each working face; no exposed occupants or glass.
   box(cx,36,north?b.z1*U-9:b.z0*U+9,32,6,2,f.cold);
  }
  box(x,28,north?b.z0*U+8:b.z1*U-8,200,8,16,f.dark);
 }
 // Flush, neutral route annotations. No raised pipes or extra blockers.
 for(const x of [420,780])for(const [y,length] of [[184,128],[696,128]])box(x,.08,y,3,.16,length,f.seam);
 const fallback=f.finish();fallback.name='passenger-equipment-fallback';room.root.add(fallback);
 room.root.userData.sealedPassengers=16;room.root.userData.storyFixtures=fallback.userData.storyFixtures;
 room.root.userData.lightFixtures=fallback.userData.lightFixtures;delete fallback.userData.lightFixtures;
 // Perimeter volumes are outside the same boundary queried by actors/shots.
 const wall=(x:number,h:number,y:number,w:number,d:number,l:number)=>room.box(x/U,h/U,y/U,w/U,d/U,l/U,room.paint,0);
 if((t.boundary?.length??0)<=8){wall(600,24,34,1132,48,12);wall(600,12,846,1132,24,12);
 wall(34,12,440,12,24,800);wall(1166,12,440,12,24,800);}
}
function breachedBay(f:Fabricator,t:RoomPlan & Pick<RoomTemplate,'exit'>){
 // R11: torn pressure plating, exposed frames and supported freight assemblies.
 // All apron relief is flush. Raised details remain inside existing solid cover.
 f.deck.color.setHex(0x354246);
 f.chitin.color.setHex(0x293c30);f.ribs.color.setHex(0x788167);
 if(!room8UsesAuthoredLoadingFloor(t)){
 const apron=f.paint.clone();apron.name='room8-freight-apron';apron.color.setHex(0x485357);apron.roughness=.91;
 const markings=f.stencil.clone();markings.name='room8-apron-markings';markings.color.setHex(0xbaa16a);
 const rubber=f.dark.clone();rubber.name='room8-docking-channels';rubber.roughness=.96;
 const flush=(x:number,z:number,w:number,d:number,m:T.Material,y=.005)=>f.box(x/U,y,z/U,w/U,.008,d/U,m,0);
 // Low-contrast modular loading plates give the empty fighting apron a purpose.
 for(const [x,z,w,d]of [[280,470,210,160],[630,645,370,96],[900,690,170,80],[300,310,160,80]]){
  flush(x,z,w,d,apron);
  for(const side of [-1,1]){
   flush(x+side*(w/2-5),z,2,d-12,f.edge,.013);
   for(const end of [-1,1])flush(x+side*(w/2-17),z+end*(d/2-6),22,3,markings,.016);
  }
 }
 // Recessed freight guide channels stop before the turning space and scar.
 for(const x of [245,430]){
  flush(x,585,7,110,rubber,.016);flush(x+2,585,1.5,110,f.edge,.022);
  for(let z=540;z<=630;z+=18)flush(x,z,11,2,f.bronze,.025);
 }
 for(const x of [610,790]){
  flush(x,738,7,96,rubber,.016);flush(x+2,738,1.5,96,f.edge,.022);
 }
 // A dashed freight boundary reads as paint, not an invisible barrier.
 for(let x=470;x<990;x+=34)flush(x,710,19,3,markings,.017);
 for(let z=355;z<570;z+=30)flush(182,z,3,16,markings,.017);
 }
 // Rear wall reinforcement stays on the existing perimeter. No new lane solids.
 const perimeter=outline(t);
 for(let i=0;i<2;i++){
  const a=perimeter[i],b=perimeter[i+1],angle=-Math.atan2(b.y-a.y,b.x-a.x),length=Math.hypot(b.x-a.x,b.y-a.y),n=Math.ceil(length/100);
  for(let j=0;j<n;j++){
   const s=(j+.5)/n,x=(a.x+(b.x-a.x)*s)/U,z=(a.y+(b.y-a.y)*s)/U;
   f.box(x,.45,z,.28,1.55,.62,f.dark,.035,angle);
   f.box(x,.49,z,.11,1.43,.67,f.edge,.02,angle);
   f.box(x,1.22,z,.46,.1,.7,f.bronze,.025,angle);
  }
 }
 // The collision polygon is solid cover, never an exposed opening to space.
 const seal=f.paint.clone();seal.name='room8-hull-seal';seal.color.setHex(0x4f6165);
 for(const hole of room8OrganicVoids(t)){const b=bounds(hole);
  f.slab(hole,-.04,.28,seal);
  // Overlapping repair welds and captive bolts read as a closed steel patch.
  for(let z=b.z0+.25;z<b.z1;z+=.78)for(let x=b.x0+.25;x<b.x1;x+=.3){
   if(!contains(hole,x-.15,z)||!contains(hole,x+.15,z))continue;
   f.box(x,.247,z,.27,.014,.025,f.seam,0);
  }
  for(let i=0;i<hole.length;i++){
   const a=hole[i],q=hole[(i+1)%hole.length],length=Math.hypot(q.x-a.x,q.y-a.y)/U;
   for(let j=.35;j<length;j+=.65){
    const s=j/length,x=(a.x+(q.x-a.x)*s)/U,z=(a.y+(q.y-a.y)*s)/U;
    const p=v(x,.26,z).lerp(v(b.x,.26,b.z),.065);
    f.pipe(p,p.clone().setY(.3),.045,f.bolts);
   }
  }
  // Pressure skin has torn along rigid frames. Angular thick plates replace
  // the former smooth tissue sheet, which read as draped fabric in R11.
  const axis=v(.81,0,.586).normalize(),across=v(-axis.z,0,axis.x),origin=v(b.x,0,b.z);
  for(const [along,width,height]of [[-3.4,1.35,.72],[-1.4,1.1,.93],[1.1,1.55,.57],[3.3,.9,.84]]){
   const center=origin.clone().addScaledVector(axis,along);
   // Three members expose the cut I-section; each frame ends inside the seal.
   for(const side of [-1,1]){
    const base=center.clone().addScaledVector(across,side*width);
    if(!contains(hole,base.x,base.z))continue;
    const tip=base.clone().addScaledVector(axis,side*.16).setY(height);
    for(const offset of [-.075,.075]){
     const shift=across.clone().multiplyScalar(offset);
     f.pipe(base.clone().setY(.27).add(shift),tip.clone().add(shift),.032,f.edge);
    }
    f.pipe(base.clone().setY(.27),tip,.055,f.dark);
    f.box(tip.x,tip.y,tip.z,.21,.055,.16,f.edge,.005);
   }
  }
  const torn=f.edge.clone();torn.name='room8-torn-metal';torn.color.setHex(0x687773);torn.roughness=.88;
  // Six unequal folded remnants, each with an embedded root and closed thickness.
  const remnants=[[0,.27,1.75,.95,.62],[1,.62,1.15,.74,1.12],[2,.3,.82,.68,.43],[3,.24,1.4,1.05,.9],[3,.72,.92,.78,.52],[4,.55,1.65,.87,1.22]];
  for(const [edge,s,width,depth,rise]of remnants){
   const a=hole[edge],q=hole[(edge+1)%hole.length],tangent=v(q.x-a.x,0,q.y-a.y).normalize();
   const p=v((a.x+(q.x-a.x)*s)/U,.25,(a.y+(q.y-a.y)*s)/U);
   const inward=v(b.x-p.x,0,b.z-p.z).normalize();p.addScaledVector(inward,.18);
   const skew=edge%2===0?1:-1;
   const profile=[[-.5,0,0],[.5,0,0],[.46,.46,.62],[.28+skew*.08,.83,1],[-.06,.67,.74],[-.42,.37,.56]];
   const top=profile.map(([u,d,h])=>p.clone().addScaledVector(tangent,u*width).addScaledVector(inward,d*depth).add(v(0,h*rise,0)));
   const bottom=top.map(p=>p.clone().add(v(0,-.12,0))),points=[...top,...bottom];
   const faces=[[0,1,2],[0,2,5],[5,2,3],[5,3,4],[6,8,7],[6,11,8],[11,9,8],[11,10,9]];
   for(let j=0;j<6;j++){const k=(j+1)%6;faces.push([j,j+6,k],[k,j+6,k+6]);}
   const positions:number[]=[];for(const face of faces)for(const i of [...face].reverse()){const p=points[i];positions.push(p.x,p.y,p.z);}
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(new Array(positions.length/3*2).fill(0),2));g.computeVertexNormals();f.add(g,torn);
   // Bright cut thickness and dark seam stop at the torn edge, no soft folds.
   for(const j of [2,3,4])f.pipe(top[j],top[j+1],.018,f.edge);
   for(const u of [-.32,0,.32]){const rivet=p.clone().addScaledVector(tangent,u*width).addScaledVector(inward,.08);f.pipe(rivet.clone().setY(.26),rivet.clone().setY(.31),.032,f.bolts);}
   const brace=p.clone().addScaledVector(inward,depth*.35);
   f.pipe(p.clone().setY(.29),brace.setY(.29+rise*.38),.045,f.dark);
  }
  for(let i=0;i<hole.length;i++){const a=hole[i],q=hole[(i+1)%hole.length],x=(a.x+q.x)/2/U,z=(a.y+q.y)/2/U,angle=-Math.atan2(q.y-a.y,q.x-a.x);
   const tangent=v(Math.cos(-angle),0,Math.sin(-angle)),inward=v(b.x-x,0,b.z-z).normalize();
   const anchor=v(x,0,z).addScaledVector(inward,.25),toe=anchor.clone().addScaledVector(inward,.8);
   f.box(anchor.x,.32,anchor.z,.7,.5,.66,f.paint,.035,angle);f.box(anchor.x,.6,anchor.z,.58,.06,.5,f.bronze,.02,angle);
   f.pipe(anchor.clone().setY(.56),toe.clone().setY(.26),.12,f.edge);f.box(toe.x,.23,toe.z,.58,.25,.38,f.dark,.025,angle);
   for(const side of [-1,1]){const bolt=anchor.clone().addScaledVector(tangent,side*.22);f.pipe(bolt.clone().setY(.62),bolt.clone().setY(.69),.065,f.bronze);}
   f.box(anchor.x,.66,anchor.z,.23,.035,.12,f.warm,.01,angle);
  }
 }
 const b=bounds(outline(t));f.sign('EMERGENCY HULL SEAL / HOLD',b.x,1.35,b.z0+.35,8);
 const fallback=new Fabricator();
 equipment(fallback,{...t,obstacles:t.obstacles.slice(0,1)},'cargo');
 const supports=fallback.edge.clone();supports.name='room8-freight-supports';supports.color.setHex(0x71817b);
 // Fork sockets, corner castings and a ribbed load-bearing skirt stay within
 // the pressure container's existing collision rectangle.
 for(const r of t.obstacles.slice(0,1)){
  const x=(r.x+r.width/2)/U,z=(r.y+r.height/2)/U,w=r.width/U,d=r.height/U;
  for(const side of [-1,1]){
   const zz=z+side*(d/2-.05);
   for(const dx of [-w*.29,w*.29]){
    fallback.box(x+dx,.16,zz,.62,.27,.09,supports,.02);
    fallback.box(x+dx,.17,zz+side*.048,.39,.11,.015,fallback.dark,.005);
   }
   for(const dx of [-w/2+.14,w/2-.14]){
    fallback.box(x+dx,.48,zz,.23,.63,.1,supports,.02);
    fallback.box(x+dx,.81,zz,.28,.16,.1,fallback.bronze,.025);
   }
  }
 }
 // Outbound pallet has visible skids, fork gaps, slatted deck and strapped loads.
 for(const r of t.obstacles.slice(1)){
  const x=(r.x+r.width/2)/U,z=(r.y+r.height/2)/U,w=r.width/U,d=r.height/U;
  for(const side of [-1,0,1])fallback.box(x+side*w*.36,.09,z,.22,.18,d-.05,supports,.025);
  for(let i=0;i<5;i++)fallback.box(x,.21,z-d*.4+i*d*.2,w,.1,.21,supports,.015);
  for(const side of [-1,1]){
   const cx=x+side*w*.235;
   fallback.box(cx,.55,z,w*.43,.58,d-.12,fallback.ivory,.07);
   fallback.box(cx,.85,z,w*.43,.04,.13,fallback.bronze,.01);
   for(const edge of [-1,1]){
    fallback.box(cx,.56,z+edge*(d/2-.075),.14,.6,.05,fallback.bronze,.01);
    fallback.box(cx,.53,z+edge*(d/2-.045),.25,.17,.04,fallback.dark,.015);
    fallback.box(cx,.53,z+edge*(d/2-.021),.16,.1,.02,supports,.008);
   }
  }
 }
 const obstacleFallback=markKitFallback(fallback.finish());obstacleFallback.name='breached-bay-obstacle-fallbacks';f.root.add(obstacleFallback);
 // Local cladding on the existing east exit fixture. The shared exit behavior
 // and opening are untouched; pale post sleeves make its dark frame readable.
 const exitTrim=f.edge.clone();exitTrim.name='room8-east-fixture';exitTrim.color.setHex(0x8a9995);
 const ex=t.exit.x/U,ez=t.exit.y/U;
 for(const side of [-1,1]){
  f.box(ex-.069,.7,ez+side*.7,.018,1.36,.18,exitTrim,.005);
  f.box(ex,.1,ez+side*.7,.18,.16,.21,f.bronze,.018);
  f.box(ex-.115,1.5,ez+side*.49,.03,.17,.43,exitTrim,.01);
 }
 for(const side of [-1,1])f.box(ex+side*.68,.051,ez,.1,.008,1.35,exitTrim,0);
}
function reactorFloor(f:Fabricator,t:RoomPlan){
 for(const hole of t.voids??[]){const b=bounds(hole),radius=Math.min(b.w,b.d)*.36;
  // The perimeter practicals are replaced with the wall kit. Keep the
  // animated heart in its own batch so it survives that hand-off.
  const plasma=f.cold.clone();
  plasma.userData.liveReactor=true;
  f.root.userData.hotCore={x:b.x,z:b.z,radius};
  f.pipe(v(b.x,-4.5,b.z),v(b.x,-.5,b.z),radius*.7,f.dark);
  for(const y of [-3.3,-1.4,.15]){f.ring(b.x,y,b.z,radius,.15,f.edge);f.ring(b.x,y+.2,b.z,radius*.83,.055,plasma);}
  f.pipe(v(b.x,-3.9,b.z),v(b.x,.65,b.z),radius*.32,plasma);
  f.ring(b.x,.72,b.z,radius*.45,.19,f.bronze);f.ring(b.x,.86,b.z,radius*.66,.13,f.edge);
  // A compact incandescent heart and twisting energy cages stay inside the real well.
  f.ellipsoid(b.x,.72,b.z,radius*.27,.18,radius*.27,plasma);
  f.ring(b.x,1.28,b.z,radius*.39,.045,plasma);
  f.ring(b.x,1.88,b.z,radius*.41,.036,plasma);
  for(let strand=0;strand<3;strand++)for(let segment=0;segment<14;segment++){
   const a=segment/14*TAU+strand*TAU/3,beta=(segment+1)/14*TAU+strand*TAU/3;
   const y=.75+segment/14*1.88,ny=.75+(segment+1)/14*1.88;
   const r=radius*(.18+.065*Math.sin(a*2)),nr=radius*(.18+.065*Math.sin(beta*2));
   f.pipe(v(b.x+Math.cos(a)*r,y,b.z+Math.sin(a)*r),v(b.x+Math.cos(beta)*nr,ny,b.z+Math.sin(beta)*nr),.045,plasma,.042);
  }
  for(let ember=0;ember<9;ember++){const a=ember*2.399,r=radius*(.13+.02*(ember%4));f.ellipsoid(b.x+Math.cos(a)*r,.96+(ember%4)*.28,b.z+Math.sin(a)*r,.018,.055,.018,f.warm);}
  for(let i=0;i<12;i++){const a=i*TAU/12,dx=Math.cos(a),dz=Math.sin(a);
   f.pipe(v(b.x+dx*radius*.82,-3.4,b.z+dz*radius*.82),v(b.x+dx*radius*.61,.55,b.z+dz*radius*.61),.16,f.bronze);
   // Suspended clamps are contained inside the non-walkable well.
   if(i%2===0){const x=b.x+dx*radius,z=b.z+dz*radius;
    f.box(x,.15,z,.78,.65,1.5,f.paint,.07,-a);f.box(x,.485,z,.64,.1,1.3,f.edge,.025,-a);
    f.box(x,.555,z,.43,.05,.72,f.dark,.025,-a);
    for(const side of [-1,1])for(const end of [-1,1]){const bx=x+dx*side*.25-dz*end*.52,bz=z+dz*side*.25+dx*end*.52;f.pipe(v(bx,.525,bz),v(bx,.625,bz),.065,f.bolts);}
    for(let j=-2;j<=2;j++)f.box(x-dz*j*.19,.605,z+dx*j*.19,.36,.035,.05,f.bronze,.008,-a);
    f.pipe(v(b.x+dx*radius*.5,.88,b.z+dz*radius*.5),v(x,.15,z),.10,f.edge);
    for(const side of [-1,1]){const start=v(x-dz*side*.25,-.3,z+dx*side*.25),elbow=start.clone().add(v(dx*.25,-1.2,dz*.25));f.pipe(start,elbow,.09,f.bronze);f.pipe(elbow,elbow.clone().add(v(-dx*.9,-.6,-dz*.9)),.09,f.paint);}
    f.box(x,.625,z,.14,.025,.14,i%4===0?f.warm:f.cold,.01);
   }
  }
  for(let i=0;i<3;i++){const a=i*TAU/3+.3,dx=Math.cos(a),dz=Math.sin(a);for(const offset of [-.2,.2])f.pipe(v(b.x+dx*radius*.75,-1,b.z+dz*radius*.75+offset),v(b.x+dx*radius*1.1,-2.8,b.z+dz*radius*1.1+offset),.18,f.paint);}
 }
 const b=bounds(outline(t));f.sign('CORE / MANUAL OVERLOAD',b.x,1.36,b.z0+.35,7);
 // Live Overload machinery is fitted by act4Architecture; preserve legacy fallback.
 if((t.boundary?.length??0)<=8)equipment(f,t,'reactor');
}
/** Coherent equipment assemblies inside exact collision footprints; no arbitrary object stretching. */
function equipment(f:Fabricator,t:RoomPlan,kind:'cryo'|'cargo'|'reactor'){
 for(const r of t.obstacles){const x=(r.x+r.width/2)/U,z=(r.y+r.height/2)/U,w=r.width/U,d=r.height/U;
  for(const side of [-1,1])f.box(x+side*w*.34,.12,z,.16,.24,d*.78,f.dark,.035);f.box(x,.47,z,w-.12,.62,d-.12,kind==='cargo'?f.rust:f.paint,.09);f.box(x,.82,z,w-.18,.1,d-.18,f.edge,.03);
  if(kind==='cargo'){
   // One reinforced pressure freight container, with lifting sockets and panel seams.
   for(let dx=-w/2+.3;dx<w/2;dx+=1.3)for(const side of [-1,1])f.box(x+dx,.49,z+side*(d/2-.1),.1,.71,.13,f.bronze,.02);
   f.box(x,.89,z,Math.min(2,w*.6),.045,.12,f.warm,.01);
  }else{
   for(let dx=-w/2+.65;dx<w/2-.3;dx+=1.25){f.box(x+dx,.91,z,.93,.14,Math.max(.3,d-.55),f.dark,.055);f.box(x+dx,1,z-.13,.62,.025,Math.min(.5,d*.3),f.cold,.025);for(let j=0;j<3;j++)f.box(x+dx-.22+j*.2,1.015,z+.29,.09,.02,.07,j===0?f.warm:f.ivory,.008);}
  }
  for(const side of [-1,1])f.box(x+side*(w/2-.12),.49,z,.15,.83,Math.max(.1,d-.12),f.ivory,.04);
 }
}
/** Flush service trenches and short paint brackets preserve quiet combat lanes. */
function deckServices(f:Fabricator,t:RoomPlan){
 const perimeter=outline(t),center=bounds(perimeter),walkable=(x:number,z:number)=>contains(perimeter,x,z)&&!(t.voids??[]).some(h=>contains(h,x,z));
 const strip=(a:T.Vector3,b:T.Vector3,width:number,m:T.Material)=>{
  const d=b.clone().sub(a),steps=Math.ceil(d.length()/.35);
  for(let i=0;i<=steps;i++){const p=a.clone().lerp(b,i/steps);if(!walkable(p.x,p.z))return;}
  const p=a.clone().add(b).multiplyScalar(.5);f.box(p.x,-.004,p.z,d.length(),.012,width,m,0,-Math.atan2(d.z,d.x));
 };
 for(let i=0;i<perimeter.length;i++){
  const a=perimeter[i],b=perimeter[(i+1)%perimeter.length],p=v(a.x/U,0,a.y/U),q=v(b.x/U,0,b.y/U),inward=v(center.x-(p.x+q.x)/2,0,center.z-(p.z+q.z)/2).normalize();
  p.lerp(q,.1).addScaledVector(inward,.8);q.lerp(v(a.x/U,0,a.y/U),.1).addScaledVector(inward,.8);
  strip(p,q,.075,f.seam);if(i%2===0)strip(p.clone().addScaledVector(inward,.12),q.clone().addScaledVector(inward,.12),.035,f.seam);
 }
 for(const hole of t.voids??[])for(let i=0;i<hole.length;i++){
  const a=hole[i],b=hole[(i+1)%hole.length],mid=v((a.x+b.x)/64,0,(a.y+b.y)/64),h=bounds(hole),out=mid.clone().sub(v(h.x,0,h.z)).normalize(),tangent=v(b.x-a.x,0,b.y-a.y).normalize();
  const p=mid.clone().addScaledVector(out,.52),q=p.clone().addScaledVector(tangent,.95);
  strip(p.clone().addScaledVector(tangent,-.95),q,.09,f.stencil);strip(q,q.clone().addScaledVector(out,.32),.07,f.stencil);
  for(let j=0;j<3;j++){const tick=p.clone().addScaledVector(tangent,(j-1)*.23).addScaledVector(out,.22);strip(tick,tick.clone().addScaledVector(out,.14),.06,f.stencil);}
 }
}
export function authoredRoom(id:string,t:RoomTemplate):T.Group|null{
 if(id==='containment-annulus')return containmentAnnulusBlockout(t);
 if(id==='relay-racks')return relayRacksRoom(false,t);
 if(!(AUTHORED_ROOMS as readonly string[]).includes(id))return null;
 const f=new Fabricator();f.root.name=`authored-${id}`;
 const deckPlan=id==='passenger-vault'?{...t,voids:[]}:t;
 f.add(shipDeckGeometry(deckPlan,.44,-.02),f.deck);
 f.root.userData.templateGeometry=t;
 if(id!=='passenger-vault')edgeArchitecture(f,t,id==='breached-loading-bay');
 if(id!=='passenger-vault'&&(t.boundary?.length??0)<=8)deckServices(f,t);
 if(id==='passenger-vault')passengerVault(f,t);else if(id==='breached-loading-bay')breachedBay(f,t);else reactorFloor(f,t);
 const root=f.finish();
 if(id==='breached-loading-bay')root.add(room8RepairArchitecture(t));
 const act1=act1ShipPresentation(id,t);if(act1)root.add(act1);
 if(id==='overload-floor'&&(t.boundary?.length??0)>8){const act4=act4Architecture(id,t);if(act4)root.add(act4);}
 return root;
}
