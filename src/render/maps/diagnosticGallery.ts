import * as T from 'three';
import {getStaticColliderParts,setStaticColliderParts} from '../StaticColliderParts';
import type {MapBuilder} from './contract';
import {litByMap} from './light';
import {slidingDoor} from './door';
import {hatchGlow} from './hatches';
import {cameraSwivel,loadMapModel,shine} from './model';

const U=32;

// Fine, fixed fleck in the anti-static compound. Boots leave polished
// patches at the test jacks and pump. Evaporation leaves a lip along the basin.
function finishDeck(model:T.Group){
 const sheets=model.getObjectByName('sheets');
 if(!(sheets instanceof T.Mesh))return;
 const material=litByMap(new T.MeshStandardMaterial({
  name:'gallery-floor',vertexColors:true,metalness:.095,roughness:.71,
 }));
 material.userData.mapFinish=true;
 const compile=material.onBeforeCompile,key=material.customProgramCacheKey();
 material.onBeforeCompile=(shader,renderer)=>{
  compile.call(material,shader,renderer);
  shader.vertexShader='varying vec2 gallery;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   gallery=(modelMatrix*vec4(transformed,1.)).xz;
  `);
  shader.fragmentShader=`
   varying vec2 gallery;
   float granule(vec2 p){
    vec3 n=fract(p.xyx*vec3(.1031,.103,.0973));
    n+=dot(n,n.yzx+33.33);
    return fract((n.x+n.y)*n.z);
   }
   float mottle(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(granule(i),granule(i+vec2(1,0)),f.x),
               mix(granule(i+vec2(0,1)),granule(i+1.),f.x),f.y);
   }
   float heel(vec2 p,vec2 span){
    return 1.-smoothstep(.2,1.1,length(p/span));
   }
  `+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 p=gallery;
   float speck=mottle(p*25.);
   float cloud=mottle(p*2.7);
   vec2 cell=abs(p-vec2(747.,430.)/32.)-vec2(5.5,1.25);
   float edge=length(max(cell,0.))+.18*(cloud-.5)+.07*(speck-.5);
   float wet=(1.-smoothstep(.15,.55,edge))+.33*(1.-smoothstep(.01,.08,abs(edge-.57)));
   float wear=heel(p-vec2(11.04,13.66),vec2(1.46,.57))+
              heel(p-vec2(13.45,20.56),vec2(1.2,.78))+
              heel(p-vec2(25.3,3.8),vec2(1.86,2.52))+
              heel(p-vec2(36.76,17.33),vec2(1.38,1.44));
   vec2 brushed=mat2(.97,-.24,.24,.97)*p;
   float rub=mottle(brushed*vec2(3.2,32.));
   float ceramic=smoothstep(.15,.35,diffuseColor.g);
   diffuseColor.rgb*=.71+.27*speck+.19*cloud+.13*rub+.18*smoothstep(.78,.94,speck)*(1.-ceramic);
   diffuseColor.rgb*=1.+wear*(.33*cloud+.6*rub);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.185,.135),wet*.58);
  `).replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   roughnessFactor-=.09*ceramic+.23*wear+.17*wet+.08*(rub-.5);
  `);
 };
 material.customProgramCacheKey=()=>key+':gallery-floor';
 sheets.material=material;
 const polish=model.getObjectByName('polish');
 if(polish instanceof T.Mesh){
  polish.material=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.18,depthWrite:false});
  polish.userData.ragdollCollision=false;
  polish.receiveShadow=false;
 }
 const lids=model.getObjectByName('inspection');
 if(lids instanceof T.Mesh){
  const laminate=litByMap(lids.material.clone() as T.MeshStandardMaterial);
  laminate.side=T.FrontSide;
  laminate.opacity=.5;
  laminate.roughness=.29;
  laminate.color.setScalar(.23);
  lids.material=laminate;
 }
}

// The paired faces must add only a little tint to the actor. A stronger, narrow
// reflection carries the outline through the actor without masking the warning.
function sealGlass(model:T.Group){
 // Transparent surfaces are skipped by the ragdoll pass. Let the stationary
 // steel sill borrow the closed pane in its own (quantized) mesh space.
 const sill=model.getObjectByName('static')?.getObjectsByProperty('isMesh',true)
  .find((o):o is T.Mesh=>o instanceof T.Mesh&&o.material.name==='metal');
 for(const [name,opacity] of [['glazing',.052],['glints',.29]] as const){
  model.getObjectByName(name)?.traverse(o=>{
   if(!(o instanceof T.Mesh)||o.material.name!=='glass')return;
   const source=o.material as T.MeshStandardMaterial;
   if(name==='glints'){
    // Both groups share the one glass material in the packed file.
    o.material=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity,depthWrite:false});
   }else{
    source.opacity=opacity;
    source.roughness=.38;
    if(sill){
     const parts=getStaticColliderParts(sill)??[{geometry:sill.geometry,matrix:new T.Matrix4(),name:sill.name}];
     const matrix=sill.matrixWorld.clone().invert().multiply(o.matrixWorld);
     setStaticColliderParts(sill,[...parts,{geometry:o.geometry,matrix,name:o.name}]);
    }
   }
   o.userData.ragdollCollision=false;
   o.receiveShadow=false;
  });
 }
}

export const diagnosticGallery:MapBuilder=plan=>{
 const root=new T.Group();
 root.name='map-'+plan.id;
 const glow=hatchGlow(plan.hatches);
 glow.mesh.userData.ragdollCollision=false;
 root.add(glow.mesh);
 let door:ReturnType<typeof slidingDoor>|undefined;
 let swivel:ReturnType<typeof cameraSwivel>|undefined;
 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  door=slidingDoor(model,1.82);
  swivel=cameraSwivel(model);
  shine(model,'eye',2.2);
  shine(model,'berths',3.3);
  finishDeck(model);
  sealGlass(model);
 });
 return {
  root,state:'ready',ready,
  light:{
   ambient:{sky:0xcedae2,ground:0x536069,intensity:.86},
   key:{color:0xfff3dd,intensity:1.65,from:[-8,17,-8]},
   fill:{color:0xb5cddd,intensity:.88,from:[10,8,7]},
   rim:{color:0xb7e6ea,intensity:.6,from:[0,8,-11]},
   actors:.96,outside:0x09131f,
   washes:[
    {x:287/U,z:410/U,width:4.7,depth:.8,soft:3.34,color:0x76ebff,strength:1.85},
    {x:810/U,z:60/U,width:3.1,depth:2.6,soft:4.1,color:0xbbefff,strength:1.35},
   ],
  },
  lamps:[
   {x:293/U,y:2.1,z:414/U,color:0x71edff,power:61,distance:3.34},
   {x:24.0025,y:2.49,z:-.2375,color:0xaadfff,power:41,distance:3.95},
   {x:1194/U,y:2.17,z:536/U,color:0x91f5de,power:47,distance:3.38},
  ],
  update({time,dt,incoming,reducedMotion,exitOpen,snapExit}){
   const eyeMoved=swivel?.(reducedMotion?0:.14*Math.sin(time*.66),snapExit)??false;
   const doorMoved=door?.update(dt,exitOpen,snapExit)??false;
   glow.update(time,dt,incoming,reducedMotion);
   return doorMoved||eyeMoved;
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
