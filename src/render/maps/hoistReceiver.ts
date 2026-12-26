import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {hardware} from './hardware';
import type {MapFrame} from './contract';

/** The little service camera rides on the crane's south girder, directly
 * above 4112. Its amber annulus returns on the interlock and in the shaft. */
export function hoistReceiver(root:T.Group) {
 const parts:[T.BufferGeometry,number][]=[];
 function part(shape:T.BufferGeometry,color:number){parts.push([shape,color]);}
 const box=(x:number,y:number,z:number,w:number,h:number,d:number,c:number,r=.014)=>
  part(new RoundedBoxGeometry(w,h,d,2,r).translate(x,y,z),c);
 const ring=(radius:number,y:number,height:number,color:number,x=0,z=0)=>
  part(new T.CylinderGeometry(radius,radius,height,40).translate(x,y,z),color);
 const enamel=0xe6ecdb,steel=0x9ca9ad,jade=0x356168,night=0x0b1621,brass=0xb87534;
 const assembly=new T.Group();
 assembly.name='4112-service-camera';
 root.add(assembly);
 function body(name:string){
  const mesh=hardware(name,parts);
  parts.length=0;
  mesh.castShadow=mesh.receiveShadow=false;
  assembly.add(mesh);
  return mesh;
 }
 // Overhead arm, recessed conduit and pinned cheeks of the cradle.
 box(0,.27,.374,.266,.132,.178,jade);
 box(0,.195,.18,.168,.126,.52,steel);
 box(0,.137,.16,.098,.044,.42,night);
 box(0,.144,0,.62,.121,.133,jade);
 for(const sign of [-1,1]){
  box(sign*.286,.055,0,.061,.233,.146,steel);
  box(sign*.272,0,0,.098,.077,.074,brass);
 }
 body('camera-yoke');
 // The head swings between the two pins. A split rubber boot, a brass trim
 // ring, relief cuts, two glints on the inner glass and an amber signal lamp.
 box(0,.027,0,.507,.212,.382,jade,.058);
 box(0,-.045,0,.523,.122,.401,enamel,.047);
 box(0,-.095,0,.46,.046,.346,night,.023);
 ring(.168,-.128,.074,0x293a42);
 ring(.148,-.164,.036,steel);
 ring(.135,-.185,.033,night);
 ring(.12,-.201,.021,brass);
 ring(.086,-.213,.031,0x251916);
 ring(.072,-.231,.013,0x070b0c);
 ring(.051,-.239,.011,0x16333d);
 ring(.032,-.248,.012,0x090d12);
 ring(.012,-.256,.005,0xf6d8ad,-.018,-.015);
 ring(.006,-.253,.005,steel,.033,.014);
 for(const side of [-1,1]){
  for(const z of [-.118,.118])ring(.013,-.118,.013,steel,side*.192,z);
  for(let i=-2;i<=2;i++)box(side*.194,-.119,i*.034,.04,.011,.014,0x495663,.005);
 }
 const head=body('camera-visor');
 const lamp=new T.Mesh(new T.TorusGeometry(.102,.012,8,56).rotateX(Math.PI/2),
  new T.MeshBasicMaterial({name:'pod-annulus',color:0xff9c38}));
 lamp.userData.ragdollCollision=false;
 lamp.position.y=-.217;
 head.add(lamp);
 assembly.position.set(16.56,3.33,14.126);
 assembly.visible=false;
 return {
  update(scene:MapFrame['campaign'],reduced:boolean) {
   const id=scene?.beat;
   assembly.visible=id==='sealed'||id==='cracked'||id==='opening';
   if(!scene||!assembly.visible)return;
   const look=reduced?1:T.MathUtils.smoothstep(scene.time,0,.88);
   const hit=id==='cracked'&&!reduced?Math.sin(Math.PI*T.MathUtils.smoothstep(scene.seconds,0,.56)):0;
   const free=id==='opening'?T.MathUtils.smoothstep(scene.seconds,.15,.8):0;
   head.rotation.x=.37-.5*look+.21*hit+(reduced?0:.36*free);
   head.updateMatrix();
   head.updateMatrixWorld(true);
   lamp.material.color.setRGB(1,.32+.33*free,.031+.18*free).multiplyScalar(reduced?4:3.8+1.25*Math.sin(scene.time*4.85)+4*hit);
  },
 };
}
