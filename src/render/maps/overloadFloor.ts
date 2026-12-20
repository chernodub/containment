import * as T from 'three';
import type {MapBuilder} from './contract';
import {loadMapModel} from './model';
import {litByMap} from './light';
import {hatchGlow} from './hatches';

const U=32;
const x=626/U,z=598/U;

// Ground-in scratches along the rolling direction of the stock. World coordinates
// keep the grain stationary under the marine and continuous across cut triangles.
function rolledSteel(mill:number){
 const material=litByMap(new T.MeshStandardMaterial({
  name:'roller-deck',vertexColors:true,roughness:.66+mill*.09,metalness:.16,
 }));
 material.userData.mapFinish=true;
 const compile=material.onBeforeCompile,key=material.customProgramCacheKey();
 material.onBeforeCompile=(shader,renderer)=>{
  compile.call(material,shader,renderer);
  shader.uniforms.mill={value:new T.Vector2(Math.cos(mill*1.14),Math.sin(mill*1.14))};
  shader.vertexShader='varying vec2 rolled;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   rolled=(modelMatrix*vec4(transformed,1.)).xz;
  `);
  shader.fragmentShader=`
   varying vec2 rolled;
   uniform vec2 mill;
   float fleck(vec2 p){
    vec3 u=fract(p.xyx*vec3(.1031,.1030,.0973));
    u+=dot(u,u.yzx+33.33);
    return fract((u.x+u.y)*u.z);
   }
   float grain(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(fleck(i),fleck(i+vec2(1,0)),f.x),
               mix(fleck(i+vec2(0,1)),fleck(i+1.),f.x),f.y);
   }
  `+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 along=mat2(mill.x,-mill.y,mill.y,mill.x)*rolled;
   float scuff=grain(along*vec2(8.,34.));
   float scuffMask=grain(rolled*3.1);
   diffuseColor.rgb*=.75+.14*scuff+.22*scuffMask+.24*grain(rolled*15.)+.27*smoothstep(.78,.93,scuff)*scuffMask;
  `);
 };
 material.customProgramCacheKey=()=>key+':overload-rolled';
 return material;
}

export const overloadFloor:MapBuilder=plan=>{
 const root=new T.Group();
 root.name='map-'+plan.id;
 const flux:T.MeshBasicMaterial[]=[];
 let seam:T.MeshBasicMaterial|undefined;
 const reflect=litByMap(new T.MeshStandardMaterial({
  name:'reflected-heat',vertexColors:true,roughness:.63,metalness:.12,
 }));
 reflect.userData.mapFinish=true;
 function expose(progress:number,cleared:boolean){
  // The siege begins on beat two. Even a fully earned hold can leave enemies alive.
  const hot=T.MathUtils.clamp(progress/3,0,1);
  const hold=T.MathUtils.clamp(progress-2,0,1);
  for(const band of flux){
   if(cleared)band.color.setRGB(6,7,8);
   else band.color.setRGB(3+2*hot,.69+1.98*hot,.11+1.13*hot*hot);
  }
  if(seam){
   if(cleared)seam.color.setRGB(4.5,4.7,5.4);
   else seam.color.setRGB(.28+3.26*hold,.057+1.24*hold,.02+.36*hold*hold);
  }
  const bounce=cleared?1.72:.095*hot+.72*hold;
  reflect.color.setRGB(1+.69*bounce,1-.16*hold,1-.43*hold);
  reflect.emissive.setRGB(bounce,bounce*(cleared?.66:.24),bounce*(cleared?.36:.044));
 }
 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  for(const name of ['trim','exterior']){
   model.getObjectByName(name)?.traverse(o=>{o.userData.ragdollCollision=false;});
  }
  model.traverse(o=>{
   if(!(o instanceof T.Mesh))return;
   if(o.name.startsWith('walkway-'))o.material=rolledSteel(Number(o.name.slice(-1)));
   if(o.name==='load-glass'){
    // Laminated inspection covers take the weight of the marine and fallen bodies.
    o.material.side=T.FrontSide;
    o.material.opacity=.5;
    o.material.color.setScalar(.32);
    o.material.roughness=.49;
   }
   if(o.name==='reflect'||o.parent?.name==='reflect')o.material=reflect;
   if(o.material.name!=='glow')return;
   o.userData.ragdollCollision=false;
   if(o.name==='seam')seam=o.material=o.material.clone();
   if(o.name.startsWith('flux-'))flux.push(o.material=o.material.clone());
  });
  expose(0,false);
 });
 const glow=hatchGlow(plan.hatches);
 glow.mesh.userData.ragdollCollision=false;
 root.add(glow.mesh);
 return {
  root,state:'ready',ready,encounterProgress:true,heatOrigin:{x,z},
  light:{
   ambient:{sky:0xe9efff,ground:0x9588a6,intensity:.84},
   key:{color:0xfff0d7,intensity:1.75,from:[-8,16,9]},
   fill:{color:0xacc5eb,intensity:.69,from:[10,8,6]},
   rim:{color:0xc2b1ff,intensity:1.07,from:[0,8,-11]},
   actors:.98,outside:0x101524,
   washes:[{x,z,width:5,depth:4,soft:4,color:0xff9749,strength:.74}],
  },
  lamps:[
   {x,y:-1.38,z:z+.34,color:0xff9852,power:25,distance:3.6},
   {x:364/U,y:1.75,z:43/U,color:0xffb468,power:19,distance:3.7},
   {x:1012/U,y:1.95,z:69/U,color:0xffaf65,power:22,distance:3.9},
   {x,y:-2.72,z:z+.38,color:0xffbb60,power:21,distance:3.3},
  ],
  update({time,dt,incoming,reducedMotion,encounterProgress=0,cleared}){
   expose(encounterProgress,cleared);
   glow.update(time,dt,incoming,reducedMotion);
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
