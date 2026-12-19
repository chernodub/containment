import * as T from 'three';
import type {MapBuilder} from './contract';
import {block,clay,greybox,type Box} from './greybox';
import {hatchGlow} from './hatches';

const U=32;

/** Review blockout. All positions are in deck units except vertical dimensions in metres. */
export const relayRacks:MapBuilder=plan=>{
 const root=greybox({...plan,solids:[...plan.cover,...plan.solids]});
 const dark=clay(0x263640),steel=clay(0x68828d),live=clay(0x61efd2,1.3);
 const warm=clay(0xffcd86,2),jacket=clay(0xe4a840),socket=clay(0x344653);
 const box=(name:string,mat:T.Material,...rows:Box[])=>block(root,mat,
  rows.map(([x,y,z,w,h,d])=>[x/U,y,z/U,w/U,h,d/U]),name);
 const cover=(i:number)=>root.getObjectByName('solid-'+i) as T.Mesh;
 const old=cover(0).material as T.Material;
 for(const [i,h] of [.10,.10,.08,.10,3.8].entries()){
  const m=cover(i);
  m.scale.y=h/1.15;
  m.material=i===2?dark:steel;
 }
 old.dispose();
 // Low fronts expose a conduit below both trench lips.
 box('lips',steel,[264,-.12,587,8,.15,124],[354,-.12,587,8,.15,124]);
 box('well',dark,[309,-2.1,587,96,.2,124]);
 box('conduit',clay(0x38858d,.3),[296,-.92,587,15,.34,126],[322,-1.1,587,10,.26,126]);
 box('drawers',steel,[309,.05,453,94,.42,144],[309,.05,733,94,.42,131],[770,.05,780,100,.42,130]);
 box('drawer backs',dark,[310,.32,457,81,.44,123],[310,.28,744,81,.44,102],[770,.32,792,85,.45,99]);
 box('live bank',live,[914,2.4,98,118,.23,5],[1066,2.4,98,102,.23,5],[310,.74,432,68,.075,9]);
 // Block in the target diameter, angled faces, three core groups and unbroken partner.
 box('navigation bus',clay(0x338c88,.36),[815,.045,386,390,.39,15]);
 box('trunk return',socket,[638,.03,429,49,1.02,75]);
 box('sockets',socket,[686,.04,433,60,1.38,70],[994,.04,433,58,1.38,70]);
 const core=clay(0xffe6be,.46);
 for(const [x,z,sign] of [[830,427,1],[898,419,-1]]){
  const cut=new T.Matrix4().makeShear(0,0,-.7*sign,0,-.38*sign,0);
  const cylinder=(mat:T.Material,r:number,len:number,dx:number,dy=0,dz=0)=>{
   const geometry=new T.CylinderGeometry(r,r,len,20).rotateZ(-Math.PI/2)
    .translate(dx,dy,dz).applyMatrix4(cut);
   const mesh=new T.Mesh(geometry,mat);
   mesh.position.set(x/U,1.02,z/U);
   root.add(mesh);
  };
  const length=sign>0?4.05:2.85;
  cylinder(jacket,.91,length,-length*.5*sign);
  cylinder(dark,.73,.11,.015*sign);
  for(const [y,b] of [[.33,0],[-.18,.32],[-.18,-.32]])cylinder(core,.19,.09,.07*sign,y,b);
 }
 box('splice',steel,[864,.02,455,48,.52,22]);
 box('task light',warm,[864,1.96,417,39,.14,9]);
 box('task post',dark,[864,.035,417,7,1.96,7]);
 box('east lock',dark,[1314,-.04,562,6,2.1,128]);
 box('north door',dark,[375,-.04,20,120,3.2,6]);
 const exitLens=clay(0x9c3425,1.3);
 box('door light',exitLens,[375,2.72,24,90,.16,5]);
 const glow=hatchGlow(plan.hatches);
 glow.mesh.userData.ragdollCollision=false;
 root.add(glow.mesh);
 box('ingress',dark,...plan.hatches.map(({x,y}):Box=>[x,-.15,y,46,.17,46]));

 // The cassette sits in the deck. Only the kinetic screen stops rounds.
 // Its two end caps survive a ram, with the field completely extinguished.
 const field=clay(0xff9556,1.4);
 const rail=box('shutter track',dark,[0,-.05,0,18,.09,140]);
 const caps=box('shutter ends',steel,[0,0,-61,17,.32,16],[0,0,61,17,.32,16]);
 const screen=box('shutter field',field,[0,.06,0,11,.036,126],[0,.68,0,3,.046,126],
  ...Array.from({length:9},(_,i):Box=>[0,.085,14*(i-4),2,.61,2]));
 screen.castShadow=false;
 screen.userData.ragdollCollision=false;
 const cassette=new T.Group();
 cassette.name='rack shutter';
 cassette.add(rail,caps,screen);
 root.add(cassette);
 cassette.visible=false;

 return {
  root,state:'ready',ready:Promise.resolve(),
  light:{
   ambient:{sky:0xaac6de,ground:0x48566a,intensity:1.04},
   key:{color:0xc9e7ff,intensity:2.17,from:[-8,17,-11]},
   fill:{color:0xcac1ef,intensity:.68,from:[10,8,7]},
   rim:{color:0xa9d2ec,intensity:.56,from:[0,8,-11]},
   actors:.96,outside:0x080c13,
  },
  lamps:[
   {x:864/U,y:2.02,z:423/U,color:0xffc880,power:15,distance:4.7},
   {x:375/U,y:2.8,z:41/U,color:0x9de4ff,power:28,distance:4.8},
  ],
  updateShutter(frame){
   if(!frame){cassette.visible=false;return;}
   screen.visible=!frame.broken;
   if(cassette.visible)return;
   cassette.visible=true;
   cassette.position.set((frame.x+frame.width/2)/U,0,(frame.y+frame.height/2)/U);
   cassette.updateMatrix();
   cassette.updateMatrixWorld(true);
  },
  update({time,dt,incoming,reducedMotion,exitOpen}){
   exitLens.emissive.setHex(exitOpen?0x55ffab:0x9c3425);
   glow.update(time,dt,incoming,reducedMotion);
  },
  dispose(){
   glow.dispose();
   glow.mesh.dispose();
   const materials=new Set<T.Material>();
   root.traverse(object=>{
    if(object instanceof T.Mesh)materials.add(object.material);
   });
   materials.forEach(m=>m.dispose());
  },
 };
};
