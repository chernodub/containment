import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {clay} from './greybox';

export function dishProxy():T.Group {
 const root=new T.Group();
 const axis=new T.Vector3(-.51,.722,-.47).normalize();
 const up=new T.Vector3(0,1,0);
 const pivot=up.clone().cross(axis).normalize();
 const radial=axis.clone().cross(pivot);
 const frame=new T.Matrix4().makeBasis(pivot,radial,axis);
 const along=(distance:number)=>axis.clone().multiplyScalar(distance);
 const horn:T.BufferGeometry[]=[],ceramic:T.BufferGeometry[]=[],mist:T.BufferGeometry[]=[],steel:T.BufferGeometry[]=[],dark:T.BufferGeometry[]=[];

 // Bend closed sectors around the focal axis, leaving narrow radial seams.
 const pitch=Math.PI/6;
 for(let i=0;i<12;i++){
  const shape=new T.Shape();
  shape.absarc(0,0,2.56,i*pitch+.009,(i+1)*pitch-.009,false);
  shape.absarc(0,0,.24,(i+1)*pitch-.009,i*pitch+.009,true);
  shape.closePath();
  const panel=new T.ExtrudeGeometry(shape,{depth:.13,bevelEnabled:false,curveSegments:4});
  const p=panel.attributes.position;
  for(let j=0;j<p.count;j++){
   const r=Math.hypot(p.getX(j),p.getY(j));
   p.setZ(j,p.getZ(j)-.13+.52*(r/2.56)**2);
  }
  panel.computeVertexNormals();
  (i%2?ceramic:mist).push(panel.applyMatrix4(frame));
 }

 function shaft(parts:T.BufferGeometry[],a:T.Vector3,b:T.Vector3,r:number,end=r){
  const direction=b.clone().sub(a);
  const mid=a.clone().lerp(b,.5);
  const cylinder=new T.CylinderGeometry(end,r,direction.length(),20)
   .applyQuaternion(new T.Quaternion().setFromUnitVectors(up,direction.normalize()))
   .translate(mid.x,mid.y,mid.z);
  parts.push(cylinder);
 }
 for(let i=0;i<3;i++){
  const angle=(i*4+.5)*pitch;
  const foot=new T.Vector3(2.42*Math.cos(angle),2.42*Math.sin(angle),.43).applyMatrix4(frame);
  shaft(steel,foot,along(3.32),.072);
 }
 shaft(horn,along(2.95),along(3.37),.37,.18);
 shaft(steel,along(3.31),along(3.6),.21);

 const hub=along(-.52);
 const base=(y:number)=>new T.Vector3(hub.x,y,hub.z);
 shaft(steel,hub,along(.06),.35,.49);
 shaft(dark,hub.clone().addScaledVector(pivot,-.74),hub.clone().addScaledVector(pivot,.74),.44);
 shaft(dark,base(-2.87),hub,.53,.31);
 shaft(steel,base(-3.25),base(-2.79),1.04);
 for(const [parts,color] of [[horn,0xb5d2df],[ceramic,0xe2e8e7],[mist,0xb5d2df],[steel,0x617988],[dark,0x30414d]] as const){
  const mesh=new T.Mesh(mergeGeometries(parts),clay(color));
  mesh.castShadow=mesh.receiveShadow=true;
  root.add(mesh);
  parts.forEach(part=>part.dispose());
 }
 return root;
}
