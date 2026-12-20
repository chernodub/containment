import * as T from 'three';
import type {MapBuilder} from './contract';
import {block,clay,greybox} from './greybox';
import {loadMapModel} from './model';
import {hatchGlow} from './hatches';

const U=32,X=576/U,Z=432/U;
const spineZ=400/U;

export const containmentAnnulus:MapBuilder=plan=>{
 const root=greybox(plan);
 const ceramic=clay(0xd3cfea),shield=clay(0x69728d),steel=clay(0x38435b);
 const violet=clay(0xb69aff,.6);
 plan.cover.forEach((r,i)=>{
  // The foot reaches the collider. Rake the back away from the boots of
  // someone skirting the north edge, where the camera sees the least.
  const section=new T.Shape([
   new T.Vector2(0,-.04),new T.Vector2(0,.08),new T.Vector2(26/U,.78),
   new T.Vector2(r.height/U,.78),new T.Vector2(r.height/U,-.04),
  ]);
  const geometry=new T.ExtrudeGeometry(section,{depth:r.width/U,bevelEnabled:false})
   .rotateY(-Math.PI/2).translate((r.x+r.width)/U,0,r.y/U);
  const mesh=new T.Mesh(geometry,i===0?ceramic:shield);
  mesh.name=i===0?'reader':'shield-shoe';
  mesh.castShadow=mesh.receiveShadow=true;
  root.add(mesh);
 });

 const trim=new T.Group();
 root.add(trim);
 block(trim,steel,[[233/U,.74,342/U,1.56,.06,2.15]],'reader-inset');
 block(trim,clay(0x50cad1,1.1),[218,233,248].map(x=>[x/U,.77,359/U,.3,.07,.17]),'deck-lamps');
 block(trim,violet,[[365,741],[495,763]].map(([x,y])=>[x/U,-.2,y/U,.85,1.75,.65]),'entry-returns');
 block(trim,violet,[[1040/U,.02,Z,.04,1.04,3.5]],'east-lock');
 block(trim,steel,plan.hatches.map(h=>[h.x/U,-.05,h.y/U,1.6,.062,1.18]),'grates');
 trim.traverse(o=>{o.userData.ragdollCollision=false;});

 const flux:T.MeshBasicMaterial[]=[];
 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  model.traverse(o=>{
   if(!(o instanceof T.Mesh)||o.material.name!=='glow')return;
   o.userData.ragdollCollision=false;
   const band=/^flux-(\d)$/.exec(o.name);
   if(band){
    const material=o.material.clone();
    flux[Number(band[1])]=material;
    o.material=material;
   }
  });
 });
 const glow=hatchGlow(plan.hatches);
 glow.mesh.userData.ragdollCollision=false;
 root.add(glow.mesh);
 return {
  root,state:'ready',ready,
  light:{
   ambient:{sky:0xe9efff,ground:0x9588a6,intensity:.83},
   key:{color:0xfff0d7,intensity:1.88,from:[-8,16,9]},
   fill:{color:0xacc5eb,intensity:.69,from:[10,8,6]},
   rim:{color:0xc2b1ff,intensity:1.07,from:[0,8,-11]},
   actors:.98,outside:0x0d1523,
  },
  lamps:[
   {x:X,y:-.74,z:spineZ,color:0xc5acff,power:19,distance:4.2},
   {x:X,y:-2.48,z:spineZ,color:0xb69aff,power:16,distance:4},
  ],
  update({time,dt,incoming,reducedMotion}){
   glow.update(time,dt,incoming,reducedMotion);
   for(let i=0;i<flux.length;i++){
    const wave=reducedMotion?0:Math.sin(time*1.05-i*1.38);
    flux[i].color.setScalar(1.7+.47*wave);
   }
   return false;
  },
  dispose(){
   glow.dispose();
   const materials=new Set<T.Material>();
   root.traverse(o=>{
    if(o instanceof T.InstancedMesh)o.dispose();
    if(o instanceof T.Mesh)materials.add(o.material);
   });
   materials.forEach(m=>m.dispose());
  },
 };
};
