import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {MapBuilder,MapLight,MapWash} from './contract';
import {slidingDoor} from './door';
import {hatchGlow} from './hatches';
import {litByMap,setMapWashes} from './light';
import {cameraSwivel,loadMapModel,shine} from './model';

const U=32;
const LIGHT:MapLight={
 ambient:{sky:0xa7bad6,ground:0x455564,intensity:.80},
 key:{color:0xc9e7ff,intensity:1.75,from:[-8,17,-11]},
 fill:{color:0xbac7ef,intensity:.58,from:[10,8,7]},
 rim:{color:0x99dbf0,intensity:.66,from:[0,8,-11]},
 actors:.96,outside:0x070b16,
 washes:[
  {x:507/U,z:969/U,width:2.6,depth:1.75,soft:4.7,color:0xffae5f,strength:1.65},
  {x:752/U,z:192/U,width:2.1,depth:3.3,soft:4.1,color:0xffb360,strength:1.25},
 ],
};
const REPLY:readonly MapWash[]=[
 {x:428/U,z:581/U,width:15.2,depth:16.5,soft:10.7,color:0xffe6ae,strength:2.15},
 {x:989/U,z:554/U,width:10.7,depth:17,soft:10.8,color:0x83ffeb,strength:2.55},
];

// Only the recess under the pressure window opens on space.
function stars(){
 const parts:T.BufferGeometry[]=[];
 const fraction=(n:number)=>n-Math.floor(n);
 for(let i=0;i<116;i++){
  parts.push(new T.OctahedronGeometry(.018+.039*fraction(i*1.235)).translate(
   15.4+fraction(i*.618034)*9.4,-7.3-fraction(i*.72991)*2.65,1.3+fraction(i*.373657)*11.5));
 }
 const sky=new T.Mesh(mergeGeometries(parts),new T.MeshBasicMaterial({color:0xd9ecff,fog:false}));
 parts.forEach(g=>g.dispose());
 sky.userData.ragdollCollision=false;
 return sky;
}

// The rolled tread is only on replaceable walking plates. Broad burnishing
// lives in their vertex colours. Finer scuffs run across the mill grain
// except where boots scrub tangentially around the inspection ports.
function finishPlates(model:T.Group){
 const plates=model.getObjectByName('satin');
 if(!(plates instanceof T.Mesh))return;
 const m=litByMap(new T.MeshStandardMaterial({
  name:'watch-satin',vertexColors:true,metalness:.18,roughness:.65,
 }));
 m.userData.mapFinish=true;
 const compile=m.onBeforeCompile,key=m.customProgramCacheKey();
 m.onBeforeCompile=(shader,renderer)=>{
  compile.call(m,shader,renderer);
  shader.vertexShader='varying vec2 platen;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   platen=(modelMatrix*vec4(transformed,1.)).xz-vec2(28.25,17.625);
  `);
  shader.fragmentShader=`
   varying vec2 platen;
   float tooth(vec2 p){
    vec3 n=fract(floor(p).xyx*vec3(.1031,.103,.0973));
    n+=dot(n,n.yzx+33.33);
    vec2 h=fract((n.xx+n.yz)*n.zy);
    vec2 f=fract(p)-.5;
    float edge=max(abs(f.x),abs(f.y+f.x*(h.x-.5))*1.6);
    return (h.y-.5)*(1.-smoothstep(.17,.5,edge));
   }
  `+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   float radius=length(platen);
   float buff=(1.-smoothstep(.05,.46,abs(radius-3.47)))*smoothstep(2.6,3.54,-platen.x-.34*platen.y);
   vec2 shear=mat2(.96,-.28,.28,.96)*platen;
   float mill=tooth(shear*vec2(7.,23.))+.67*tooth(platen.yx*vec2(17.,31.));
   float sweep=tooth(vec2(shear.y*2.7,radius*22.));
   float scratch=mix(mill,sweep*1.7,buff);
   diffuseColor.rgb*=1.+.32*scratch+.13*tooth(platen*3.4);
  `).replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   roughnessFactor-=.11*buff+.13*scratch;
  `);
 };
 m.customProgramCacheKey=()=>key+':watch-satin';
 plates.material=m;
}

export const transmissionChamber:MapBuilder=plan=>{
 const root=new T.Group();
 root.name='map-'+plan.id;
 const glow=hatchGlow(plan.hatches);
 glow.mesh.userData.ragdollCollision=false;
 root.add(glow.mesh,stars());
 let door:ReturnType<typeof slidingDoor>|undefined;
 let swivel:ReturnType<typeof cameraSwivel>|undefined;
 let indicators:T.MeshBasicMaterial|undefined;
 let answered:boolean|undefined;
 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  door=slidingDoor(model,1.78,'z');
  swivel=cameraSwivel(model);
  shine(model,'eye',2.2);
  finishPlates(model);
  model.traverse(o=>{
   if(o instanceof T.Mesh&&o.material.name==='glass'){
    if(o.name==='ports'){
     // These pressure covers also support fallen bodies.
     o.material=litByMap(o.material.clone());
     o.material.opacity=.5;
     o.material.side=T.FrontSide;
     o.material.roughness=.29;
     return;
    }
    // A solid laminate. Only its crew-facing surface reflects the interior.
    o.material.side=T.FrontSide;
    o.material.opacity=.255;
    o.userData.ragdollCollision=false;
   }
  });
  // A single shared set of lenses on the receiver, returns and passage.
  shine(model,'reply',1);
  model.getObjectByName('reply')?.traverse(o=>{
   if(o instanceof T.Mesh&&o.material.name==='glow'){
    indicators=o.material;
    o.material.color.setScalar(.018);
   }
  });
  answered=undefined;
 });

 return {
  root,state:'ready',ready,light:LIGHT,
  lamps:[
   {x:294/U,y:2.29,z:604/U,color:0xffc477,power:39,distance:5.7},
   {x:1127/U,y:2.7,z:500/U,color:0xb1e5ff,power:26,distance:6.4},
  ],
  sealedGates:{x:1141/U,z:564/U,yaw:Math.PI/2,halfWidth:55/U,depthScale:.46,timer:[1118/U,.027,500/U]},
  update({time,dt,incoming,reducedMotion,exitOpen,snapExit,cleared}){
   // The map clock stops at clearance. A room or quality change can also reset the shared washes.
   if(cleared!==answered||snapExit){
    setMapWashes(cleared?REPLY:LIGHT.washes);
    indicators?.color.setScalar(cleared?4.7:.018);
    answered=cleared;
   }
   const eyeMoved=swivel?.(reducedMotion?-.38:-.38+.27*Math.sin(time*.58),snapExit)??false;
   const doorMoved=door?.update(dt,exitOpen,snapExit)??false;
   glow.update(time,dt,incoming,reducedMotion);
   return doorMoved||eyeMoved;
  },
  dispose(){
   glow.dispose();
   const materials=new Set<T.Material>();
   root.traverse(o=>{
    if(o instanceof T.InstancedMesh)o.dispose();
    if(o instanceof T.Mesh){
     for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);
    }
   });
   materials.forEach(m=>m.dispose());
  },
 };
};
