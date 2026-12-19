import {applySurfacePolygonOffset} from './world/surfaceDepthLayers';
import * as T from 'three';
import type {RoomTemplate} from '../game/roguelike/types';
import {shipDeckGeometry} from './world/ShipDeckGeometry';
import {act4Architecture} from './Act4Architecture';
import {relayRacksRoom} from './RelayRacksRoom';
import {containmentAnnulusBlockout} from './ContainmentAnnulusBlockout';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

type Point=Readonly<{x:number;y:number}>;
type Outline=readonly Point[];
type RoomPlan=Readonly<{width:number;height:number;boundary?:Outline;voids?:readonly Outline[];obstacles:readonly {x:number;y:number;width:number;height:number}[]}>;
const U=32,TAU=Math.PI*2;
export const AUTHORED_ROOMS=['relay-racks','overload-floor'] as const;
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
 readonly bolts=this.mat(0x69767a,.78,.47);
 readonly seam=this.mat(0x293a40,.3,.88);readonly stencil=this.mat(0x77745c,.2,.9);
 constructor(){
  this.contact.userData.actorMaterial=true;this.contact.name='environment-contact';this.cold.name='ship-cold-practical';this.warm.name='ship-warm-practical';this.shaft.name='shaft-liner';
  const contactData=new Uint8Array(32*32*4);for(let y=0;y<32;y++)for(let x=0;x<32;x++){const edge=Math.min(x,y,31-x,31-y)/6;contactData.set([255,255,255,Math.round(255*Math.min(1,edge)**2)],(y*32+x)*4);}
  const contactMap=new T.DataTexture(contactData,32,32);contactMap.needsUpdate=true;contactMap.magFilter=T.LinearFilter;this.contact.map=contactMap;this.contact.addEventListener('dispose',()=>contactMap.dispose());
  this.bolts.name='reactor-fasteners';this.deck.name='painted-steel-deck';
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
function edgeArchitecture(f:Fabricator,t:RoomPlan){
 const perimeter=outline(t);
 // Separate armoured cassettes follow each true polygon edge, including sloped facets.
 for(let i=0;i<perimeter.length;i++){
  const a=perimeter[i],b=perimeter[(i+1)%perimeter.length],ax=a.x/U,az=a.y/U,bx=b.x/U,bz=b.y/U,length=Math.hypot(bx-ax,bz-az),angle=-Math.atan2(bz-az,bx-ax),segments=Math.max(1,Math.ceil(length/2.8));
  const rear=(az+bz)/2<t.height/U*.32,height=rear?1.55:.42;
  for(let j=0;j<segments;j++){const s=(j+.5)/segments,x=ax+(bx-ax)*s,z=az+(bz-az)*s,w=length/segments-.055;
   f.box(x,height/2-.25,z,w,height,.38,f.paint,.055,angle);f.box(x,height-.22,z,w,.09,.5,f.edge,.025,angle);
   if(j%2===0)f.box(x,height-.15,z,.68,.045,.12,rear?f.cold:f.warm,.012,angle);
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
   f.pipe(p.clone().setY(-.26),q.clone().setY(-.26),.16,f.edge);f.pipe(p.clone().setY(.45),q.clone().setY(.45),.045,f.ivory);
   // Inset liners and projecting ribs stay inside the opening, not under deck.
   const center=bounds(hole),inward=v(center.x-(p.x+q.x)/2,0,center.z-(p.z+q.z)/2).normalize();
   const a=p.clone().addScaledVector(inward,.2),b=q.clone().addScaledVector(inward,.2),mid=a.clone().add(b).multiplyScalar(.5);
   f.box(mid.x,-2.15,mid.z,length,3.9,.12,f.shaft,.02,-Math.atan2(q.z-p.z,q.x-p.x));
   for(const y of [-1.2,-2.5,-3.7])f.pipe(a.clone().setY(y),b.clone().setY(y),.065,f.cold);
   for(let j=0;j<steps;j++){const s=a.clone().lerp(b,(j+.5)/steps).addScaledVector(inward,.14);f.pipe(s.clone().setY(-4),s.clone().setY(-.18),.105,f.shaft);}
  }
 }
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
 if((t.boundary?.length??0)<=8)equipment(f,t);
}
/** Coherent equipment assemblies inside exact collision footprints; no arbitrary object stretching. */
function equipment(f:Fabricator,t:RoomPlan){
 for(const r of t.obstacles){const x=(r.x+r.width/2)/U,z=(r.y+r.height/2)/U,w=r.width/U,d=r.height/U;
  for(const side of [-1,1])f.box(x+side*w*.34,.12,z,.16,.24,d*.78,f.dark,.035);f.box(x,.47,z,w-.12,.62,d-.12,f.paint,.09);f.box(x,.82,z,w-.18,.1,d-.18,f.edge,.03);
  for(let dx=-w/2+.65;dx<w/2-.3;dx+=1.25){f.box(x+dx,.91,z,.93,.14,Math.max(.3,d-.55),f.dark,.055);f.box(x+dx,1,z-.13,.62,.025,Math.min(.5,d*.3),f.cold,.025);for(let j=0;j<3;j++)f.box(x+dx-.22+j*.2,1.015,z+.29,.09,.02,.07,j===0?f.warm:f.ivory,.008);}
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
 f.add(shipDeckGeometry(t,.44,-.02),f.deck);
 f.root.userData.templateGeometry=t;
 edgeArchitecture(f,t);
 if((t.boundary?.length??0)<=8)deckServices(f,t);
 reactorFloor(f,t);
 const root=f.finish();
 if(id==='overload-floor'&&(t.boundary?.length??0)>8){const act4=act4Architecture(id,t);if(act4)root.add(act4);}
 return root;
}
