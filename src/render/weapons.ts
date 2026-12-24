import * as T from 'three';
import {instantiateAsset} from './assets';
import type {WeaponId} from '../game/combat/types';
export type GunModel={root:T.Group;muzzle:T.Object3D;support:T.Object3D;ejection?:T.Object3D;slide:T.Group;id:WeaponId;setForeEnd:(metres:number)=>void};
export const WEAPON_APPEARANCE:Record<WeaponId,{recoil:number;color:number}>={
 pistol:{recoil:.075,color:0xffdfab},rifle:{recoil:.06,color:0xffcc7f},
 shotgun:{recoil:.12,color:0xffb968},plasma:{recoil:.045,color:0x69ecff},rocket:{recoil:.10,color:0xffad59},
};
const SLIDE_SNAP_SECONDS = .018;
/** Total bolt/slide reciprocation duration in seconds per weapon. */
export function weaponSlideDuration(id: WeaponId): number {
 return id === 'shotgun' || id === 'rocket' ? .160 : .110;
}
/** Local -Z gun slide offset in metres: snap back over 0..18 ms, spring forward with subtle lock-up settle. */
export function sampleWeaponSlide(id: WeaponId, age: number): number {
 if (!(id in WEAPON_APPEARANCE) || age < 0 || !Number.isFinite(age)) return 0;
 const total = weaponSlideDuration(id);
 if (age >= total) return 0;
 const travel = WEAPON_APPEARANCE[id].recoil;
 if (age <= SLIDE_SNAP_SECONDS) {
  const t = age / SLIDE_SNAP_SECONDS;
  return -travel * (1 - (1 - t) * (1 - t));
 }
 const u = (age - SLIDE_SNAP_SECONDS) / (total - SLIDE_SNAP_SECONDS);
 return -travel * (1 - u) * (1 - u) * Math.cos(u * Math.PI * .78);
}
/** Shoulder-local response; no weapon impulse moves the simulated actor root. */
export const WEAPON_MOTION:Record<WeaponId,{kick:number;pitch:number;returnRate:number}>={
 pistol:{kick:.016,pitch:.070,returnRate:24},
 rifle:{kick:.010,pitch:.040,returnRate:30},
 shotgun:{kick:.038,pitch:.120,returnRate:18},
 plasma:{kick:.008,pitch:.025,returnRate:16},
 rocket:{kick:.032,pitch:.090,returnRate:14},
};
export const WEAPON_FIT:Record<WeaponId,{scale:number;aimYaw:number;gripOffset:readonly [number,number,number]}>={
 pistol:{scale:.65146,aimYaw:-5.69,gripOffset:[0,.020,-.010]},
 rifle:{scale:.60640,aimYaw:2.99,gripOffset:[0,.014,0]},
 shotgun:{scale:.65039,aimYaw:7.62,gripOffset:[0,.018,0]},
 plasma:{scale:.84341,aimYaw:2.53,gripOffset:[0,.028,0]},
 rocket:{scale:.84286,aimYaw:3.70,gripOffset:[0,.008,0]},
};
/** Bathys glove fits in unscaled prop coordinates. The motion baker also
 * reads these positions. The shotgun contact travels with the moving mesh. */
export const SUPPORT_WRIST: Record<WeaponId, readonly [number, number, number]> = {
 pistol: [.178,-.322,-.258],
 rifle: [.143,-.138,.134],
 shotgun: [.120,-.123,.301],
 plasma: [.110,-.156,.098],
 rocket: [.114,-.168,.130],
};

/** Hand L has +Y through the knuckles and -Z into the palm. Turn the
 * glove up under wide props and inwards around the narrower handles. */
function palm(sweep: number, cradle = false) {
 const base = cradle ? new T.Quaternion(Math.SQRT1_2,0,0,Math.SQRT1_2) : new T.Quaternion(.5,.5,.5,.5);
 return base.premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),sweep));
}
const SUPPORT_ROTATION: Record<WeaponId,T.Quaternion> = {
 pistol: palm(-1.07,true), rifle: palm(-.29), shotgun: palm(-1.02,true),
 plasma: palm(-.28), rocket: palm(-.34),
};
export function weaponModel(id:WeaponId):GunModel{
 const asset=instantiateAsset(id),root=new T.Group(),slide=new T.Group();root.name=`weapon-${id}`;root.add(slide);slide.add(asset.root);asset.root.scale.multiplyScalar(WEAPON_FIT[id].scale);asset.root.position.set(...WEAPON_FIT[id].gripOffset);
 // Preserve the authored enamel and emitter zones under room lighting.
 asset.root.traverse(o=>{if(o instanceof T.Mesh)for(const m of Array.isArray(objectMaterials(o.material))?objectMaterials(o.material):[o.material])m.userData.k10Original=true;});
 const muzzle=asset.root.getObjectByName('muzzle');if(!muzzle)throw new Error(`Missing muzzle socket: ${id}`);
 const ejection=asset.root.getObjectByName('ejection')??undefined;
 const foreEnd=asset.root.getObjectByName('fore-end')??asset.root.getObjectByName('pump');
 const foreEndZ=foreEnd?.position.z??0;
 // Parent the glove marker to the moving mesh so both share a single transform.
 const support=new T.Object3D();
 support.name='support-wrist';
 support.position.set(...SUPPORT_WRIST[id]);
 support.quaternion.copy(SUPPORT_ROTATION[id]);
 asset.root.add(support);
 foreEnd?.attach(support);
 return{root,slide,muzzle,support,ejection,id,setForeEnd(metres){if(foreEnd)foreEnd.position.z=foreEndZ+metres/WEAPON_FIT[id].scale;}};
}
/** Tapered ballistic needle dart along +Z with dark rear jacket and bright nose vertex colors. */
export function createProjectileGeometry():T.BufferGeometry{
 const segments=8;
 const rings:readonly (readonly [number,number,number,number,number])[]=[
  [-1.0,.18,.26,.22,.18],
  [-.55,.68,.46,.40,.34],
  [.12,1.0,.82,.76,.68],
  [.58,.62,.98,.96,.92],
 ];
 const positions:number[]=[],colors:number[]=[],indices:number[]=[];
 for(const [z,radius,r,g,b] of rings){
  for(let s=0;s<segments;s++){
   const angle=(s/segments)*Math.PI*2;
   positions.push(Math.cos(angle)*radius,Math.sin(angle)*radius,z);
   colors.push(r,g,b);
  }
 }
 const tailIndex=rings.length*segments,noseIndex=tailIndex+1;
 positions.push(0,0,-1.0,0,0,1.0);
 colors.push(.18,.16,.14,1,1,1);
 for(let r=0;r<rings.length-1;r++){
  const base=r*segments,nextBase=(r+1)*segments;
  for(let s=0;s<segments;s++){
   const n=(s+1)%segments;
   indices.push(base+s,base+n,nextBase+s,base+n,nextBase+n,nextBase+s);
  }
 }
 const lastBase=(rings.length-1)*segments;
 for(let s=0;s<segments;s++){
  const n=(s+1)%segments;
  indices.push(tailIndex,n,s,lastBase+s,lastBase+n,noseIndex);
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 geometry.setIndex(indices);
 geometry.computeVertexNormals();
 return geometry;
}

/** Finned warhead geometry along +Z for rockets (distinct silhouette from bullets and grenades). */
export function createRocketProjectileGeometry():T.BufferGeometry{
 const segments=8;
 const rings:readonly (readonly [number,number,number,number,number])[]=[
  [-1.0,.42,.20,.18,.16],
  [-.68,.72,.30,.28,.26],
  [-.55,.88,.54,.44,.22],
  [.28,.88,.76,.74,.70],
  [.52,.64,.96,.52,.18],
 ];
 const positions:number[]=[],colors:number[]=[],indices:number[]=[];
 for(const [z,radius,r,g,b] of rings){
  for(let s=0;s<segments;s++){
   const angle=(s/segments)*Math.PI*2;
   positions.push(Math.cos(angle)*radius,Math.sin(angle)*radius,z);
   colors.push(r,g,b);
  }
 }
 const tailIndex=rings.length*segments,noseIndex=tailIndex+1;
 positions.push(0,0,-1.0,0,0,1.0);
 colors.push(1.0,.62,.20,.98,.92,.82);
 for(let r=0;r<rings.length-1;r++){
  const base=r*segments,nextBase=(r+1)*segments;
  for(let s=0;s<segments;s++){
   const n=(s+1)%segments;
   indices.push(base+s,base+n,nextBase+s,base+n,nextBase+n,nextBase+s);
  }
 }
 const lastBase=(rings.length-1)*segments;
 for(let s=0;s<segments;s++){
  const n=(s+1)%segments;
  indices.push(tailIndex,n,s,lastBase+s,lastBase+n,noseIndex);
 }
 // 4 cruciform tail fins for unmistakable rocket silhouette
 for(let f=0;f<4;f++){
  const a=(f/4)*Math.PI*2+Math.PI/4;
  const cx=Math.cos(a),cy=Math.sin(a),tx=-cy*.08,ty=cx*.08;
  const base=positions.length/3;
  positions.push(
   cx*.55+tx,cy*.55+ty,-0.45,
   cx*1.62+tx,cy*1.62+ty,-0.96,
   cx*.48+tx,cy*.48+ty,-1.0,
   cx*.55-tx,cy*.55-ty,-0.45,
   cx*1.62-tx,cy*1.62-ty,-0.96,
   cx*.48-tx,cy*.48-ty,-1.0,
  );
  for(let k=0;k<6;k++)colors.push(.26,.28,.32);
  indices.push(base,base+1,base+2,base+3,base+5,base+4,base,base+3,base+4,base,base+4,base+1);
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 geometry.setIndex(indices);
 geometry.computeVertexNormals();
 return geometry;
}

/** Ribbed ovoid canister geometry along +Z for thrown grenades. */
export function createGrenadeProjectileGeometry():T.BufferGeometry{
 const segments=10;
 const rings:readonly (readonly [number,number,number,number,number])[]=[
  [-.72,.48,.22,.24,.22],
  [-.42,.86,.34,.36,.32],
  [-.08,.96,.92,.56,.16],
  [.14,.96,.92,.56,.16],
  [.44,.84,.36,.38,.34],
  [.74,.44,.52,.54,.50],
 ];
 const positions:number[]=[],colors:number[]=[],indices:number[]=[];
 for(const [z,radius,r,g,b] of rings){
  for(let s=0;s<segments;s++){
   const angle=(s/segments)*Math.PI*2;
   positions.push(Math.cos(angle)*radius,Math.sin(angle)*radius,z);
   colors.push(r,g,b);
  }
 }
 const tailIndex=rings.length*segments,noseIndex=tailIndex+1;
 positions.push(0,0,-.82,0,0,.92);
 colors.push(.18,.20,.18,.82,.84,.78);
 for(let r=0;r<rings.length-1;r++){
  const base=r*segments,nextBase=(r+1)*segments;
  for(let s=0;s<segments;s++){
   const n=(s+1)%segments;
   indices.push(base+s,base+n,nextBase+s,base+n,nextBase+n,nextBase+s);
  }
 }
 const lastBase=(rings.length-1)*segments;
 for(let s=0;s<segments;s++){
  const n=(s+1)%segments;
  indices.push(tailIndex,n,s,lastBase+s,lastBase+n,noseIndex);
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 geometry.setIndex(indices);
 geometry.computeVertexNormals();
 return geometry;
}

/** Elongated faceted plasma bolt core along +Z (electric teal-mint vertex gradient). */
export function createPlasmaBoltGeometry():T.BufferGeometry{
 const segments=6;
 const rings:readonly (readonly [number,number,number,number,number])[]=[
  [-.85,.28,.08,.78,.72],
  [-.25,.88,.18,1.0,.88],
  [.32,.76,.76,1.0,.98],
 ];
 const positions:number[]=[],colors:number[]=[],indices:number[]=[];
 for(const [z,radius,r,g,b] of rings){
  for(let s=0;s<segments;s++){
   const angle=(s/segments)*Math.PI*2;
   positions.push(Math.cos(angle)*radius,Math.sin(angle)*radius,z);
   colors.push(r,g,b);
  }
 }
 const tailIndex=rings.length*segments,noseIndex=tailIndex+1;
 positions.push(0,0,-1.0,0,0,1.0);
 colors.push(.05,.62,.58,1,1,1);
 for(let r=0;r<rings.length-1;r++){
  const base=r*segments,nextBase=(r+1)*segments;
  for(let s=0;s<segments;s++){
   const n=(s+1)%segments;
   indices.push(base+s,base+n,nextBase+s,base+n,nextBase+n,nextBase+s);
  }
 }
 const lastBase=(rings.length-1)*segments;
 for(let s=0;s<segments;s++){
  const n=(s+1)%segments;
  indices.push(tailIndex,n,s,lastBase+s,lastBase+n,noseIndex);
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 geometry.setIndex(indices);
 geometry.computeVertexNormals();
 return geometry;
}
function objectMaterials(material:T.Material|T.Material[]):T.Material[]{return Array.isArray(material)?material:[material];}
