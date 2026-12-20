import * as T from 'three';
import type {MapBuilder} from './contract';
import {loadMapModel} from './model';
import {litByMap} from './light';
import {hatchGlow} from './hatches';
import {slidingDoor} from './door';
import {applySurfacePolygonOffset} from '../world/surfaceDepthLayers';

const U=32,X=576/U,Z=432/U;
const spineZ=400/U;

function passengerDisplay(){
 const canvas=document.createElement('canvas');
 canvas.width=512;
 canvas.height=384;
 const ctx=canvas.getContext('2d')!;
 ctx.fillStyle='#061423';
 ctx.fillRect(0,0,512,384);
 ctx.textAlign='center';
 ctx.fillStyle='#eef9fe';
 ctx.font='700 82px "Barlow Condensed", sans-serif';
 ctx.fillText('PASSENGERS',256,78,492);
 ctx.letterSpacing='8px';
 ctx.fillText('ALIVE',260,161);
 ctx.letterSpacing='0px';
 ctx.fillStyle='#76f6ff';
 ctx.font='700 236px "Barlow Condensed", sans-serif';
 ctx.fillText('100%',256,353,494);
 const map=new T.CanvasTexture(canvas);
 map.colorSpace=T.SRGBColorSpace;
 const material=new T.MeshBasicMaterial({name:'passenger-display',map});
 applySurfacePolygonOffset(material,'recessedDisplay');
 const face=new T.Mesh(new T.PlaneGeometry(53/U,39/U),material);
 face.name='passenger-display';
 face.userData.ragdollCollision=false;
 face.rotation.x=-Math.PI/2;
 face.position.set(233/U,.815,330/U);
 return face;
}

export const containmentAnnulus:MapBuilder=plan=>{
 const root=new T.Group();
 root.name='map-'+plan.id;
 const face=passengerDisplay();
 root.add(face);
 const flux:T.MeshBasicMaterial[]=[];
 let door:ReturnType<typeof slidingDoor>|undefined;
 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  door=slidingDoor(model,58/U,'z');
  for(const name of ['trim','exterior']){
   model.getObjectByName(name)?.traverse(o=>{o.userData.ragdollCollision=false;});
  }
  model.traverse(o=>{
   if(!(o instanceof T.Mesh))return;
   if(o.name==='walkway'){
    // The paint on the continuous, non-slip inspection deck is more diffuse than the ceramic.
    o.material=litByMap(new T.MeshStandardMaterial({
     name:'inspection-deck',vertexColors:true,roughness:.72,metalness:.1,
    }));
    o.material.userData.mapFinish=true;
   }
   if(o.material.name!=='glow')return;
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
   washes:[
    {x:X,z:Z,width:3.55,depth:3.2,soft:3.85,color:0x906aff,strength:.54},
    {x:430/U,z:742/U,width:4.15,depth:1.75,soft:3.35,color:0xd9ceff,strength:1.76},
   ],
  },
  lamps:[
   {x:X,y:-1.38,z:spineZ+.34,color:0x8556ff,power:24,distance:3.6},
   {x:X,y:-2.72,z:spineZ+.38,color:0x9561ff,power:21,distance:3.3},
   {x:1034/U,y:1.42,z:367/U,color:0xddd2ff,power:23,distance:3.35},
   {x:1034/U,y:1.42,z:497/U,color:0xddd2ff,power:23,distance:3.35},
  ],
  sealedGates:{x:1041/U,z:Z,yaw:Math.PI/2,halfWidth:56/U,depthScale:.25,timer:[996/U,.047,361/U]},
  update({time,dt,incoming,reducedMotion,exitOpen,snapExit}){
   glow.update(time,dt,incoming,reducedMotion);
   for(let i=0;i<flux.length;i++){
    const wave=reducedMotion?0:Math.sin(time*1.05-i*1.38);
    flux[i].color.setScalar(2.3+1.06*wave);
   }
   return door?.update(dt,exitOpen,snapExit)??false;
  },
  dispose(){
   glow.dispose();
   face.material.map?.dispose();
   const materials=new Set<T.Material>();
   root.traverse(o=>{
    if(o instanceof T.InstancedMesh)o.dispose();
    if(o instanceof T.Mesh)materials.add(o.material);
   });
   materials.forEach(m=>m.dispose());
  },
 };
};
