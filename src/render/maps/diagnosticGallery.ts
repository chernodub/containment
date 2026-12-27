import * as T from 'three';
import {getStaticColliderParts,setStaticColliderParts} from '../StaticColliderParts';
import type {MapBuilder,MapFrame} from './contract';
import {hardware,pose} from './hardware';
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

/** A shorting link between the two ceramic test sockets in bench.py.
 * The loop is deliberately a different colour from the ship's live bus. */
function safetyJumper(){
 const pieces:[T.BufferGeometry,number][]=[];
 for(const x of [-.215,.215]){
  pieces.push(
   [new T.CylinderGeometry(.053,.046,.14,10).translate(x,.103,0),0xc98e4c],
   [new T.CylinderGeometry(.091,.091,.14,12).translate(x,.167,0),0xe5e6da],
   [new T.CylinderGeometry(.085,.096,.06,12).translate(x,.236,0),0x293533],
   [new T.CylinderGeometry(.058,.075,.09,10).translate(x,.292,0),0xe98221],
  );
 }
 const loop=new T.CatmullRomCurve3([
  new T.Vector3(-.215,.30,0),new T.Vector3(-.187,.449,.057),
  new T.Vector3(0,.511,.123),new T.Vector3(.177,.439,.061),new T.Vector3(.215,.30,0),
 ]);
 pieces.push([new T.TubeGeometry(loop,18,.041,8),0xe98221]);
 const jumper=hardware('diagnostic-jumper',pieces);
 jumper.visible=false;
 return jumper;
}

/** Light the physical hull, deck cross-sections and eighteen inset heel
 * beacons of the cutaway. The probe's own live input never turns red. */
function purgeProjection(model:T.Group){
 const jumper=safetyJumper();
 model.add(jumper);
 // Purge front, edge gain, berth pulse, return to live telemetry.
 const signal=new T.Uniform(new T.Vector4(-1,0,0,0));
 const seen=new Set<T.Material>();
 function project(o:T.Object3D){
  if(!(o instanceof T.Mesh)||o.material.transparent||seen.has(o.material))return;
  const m=o.material as T.Material;
  seen.add(m);
  const lit=m instanceof T.MeshStandardMaterial;
  const compile=m.onBeforeCompile,key=m.customProgramCacheKey();
  m.customProgramCacheKey=()=>key+':purge-projection';
  m.onBeforeCompile=(shader,renderer)=>{
   compile.call(m,shader,renderer);
   shader.uniforms.purge=signal;
   const declarations='uniform vec4 purge;\n'+(lit?'varying float heated;\n':'');
   shader.vertexShader=declarations+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    ${lit?'heated=0.;':''}
    if(purge.x>0.){
     vec3 local=(modelMatrix*vec4(transformed,1.)).xyz-vec3(8.96875,1.81,11.3925);
     // Undo the roll of the model on its trunnions. Follow the three deck
     // rows separately so the cryo lamps go one berth at a time.
     vec2 radial=mat2(.62161,.78333,-.78333,.62161)*local.yz;
     float at=local.x+8.96875-.23*radial.x;
     float reached=smoothstep(at-.093,at+.093,purge.x);
     ${lit?`
      bool shell=local.x> -3.2&&local.x<3.22&&dot(radial,radial)<.917&&local.y>-.913;
      bool engine=local.x> -3.56&&local.x< -1.19
        &&distance(vec2(abs(radial.x),radial.y),vec2(1.133,.21))<.32;
      if(shell||engine){
       float edge=1.-smoothstep(.0,.45,abs(at-purge.x));
       heated=reached*(.18+edge*purge.y)*(1.-purge.w);
       vec3 hot=vec3(.42+.74*max(max(vColor.r,vColor.g),vColor.b),.029,.009);
       vec3 live=vColor.rgb*vec3(.4,.9,1.1)+vec3(0.,.012,.025);
       vColor.rgb=mix(mix(vColor.rgb,hot,reached),live,purge.w);
      }`
     :`
      if(abs(local.x)<1.76&&local.y>.018&&local.y<.69&&abs(local.z)<.67){
       vec3 projected=mix(vColor.rgb,vec3(.96,.006,.003),reached);
       vColor.rgb=mix(projected,vec3(.007,.37,.077)*purge.z,purge.w);
      }
      if(distance(local,vec3(3.14,-.58,1.016))<.18)
       vColor.rgb=vec3(.08,1.2,.73)*purge.z;`}
    }
   `);
   if(lit)shader.fragmentShader='varying float heated;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    totalEmissiveRadiance+=vec3(.87,.037,.006)*heated;
   `);
  };
 }
 model.getObjectByName('static')?.traverse(project);
 model.getObjectByName('berths')?.traverse(project);
 let last=-1;
 return ({campaign:scene,reducedMotion:reduced,cleared}:MapFrame)=>{
  const active=scene&&(scene.beat==='sim-run'||scene.beat==='sim-zero'||scene.beat==='sim-actual'||
   scene.beat==='sim-audit'||(scene.stage==='combat'&&cleared));
  const seconds=active?scene.beat==='sim-run'?scene.seconds:6:-1;
  const seated=seconds<0?-1:reduced?1:T.MathUtils.smoothstep(seconds,0,.38);
  if(active){
   const {smoothstep:smooth,clamp}=T.MathUtils;
   const progress=clamp((seconds-.27)/4.59,0,1);
   const projected=scene.beat==='sim-run'||scene.beat==='sim-zero';
   const live=projected?0:scene.beat==='sim-actual'&&!reduced?smooth(scene.seconds,0,.8):1;
   // Match the vault's two beats under each berth. The jumper stays seated
   // when the simulation is dismissed, even if the exchange was skipped.
   const phase=scene.seconds%1.02;
   const pulse=projected||reduced||scene.stage==='combat'?0:
    smooth(phase,0,.046)*(1-smooth(phase,.046,.2))+.64*smooth(phase,.18,.23)*(1-smooth(phase,.23,.39));
   signal.value.set(5.1+7.4*progress,reduced?0:.79,1.05+1.63*pulse,live);
  }else signal.value.x=-1;
  if(seated===last)return false;
  last=seated;
  jumper.visible=seated>=0;
  if(jumper.visible){
   jumper.position.set(287/U+2.495,1.174+.62*(1-seated),370/U+.97+.54*(1-seated));
   jumper.rotation.x=.24435+.27*(1-seated);
   pose(jumper);
  }
  return true;
 };
}

export const diagnosticGallery:MapBuilder=plan=>{
 const root=new T.Group();
 root.name='map-'+plan.id;
 const glow=hatchGlow(plan.hatches);
 glow.mesh.userData.ragdollCollision=false;
 root.add(glow.mesh);
 let door:ReturnType<typeof slidingDoor>|undefined;
 let swivel:ReturnType<typeof cameraSwivel>|undefined;
 let projection:ReturnType<typeof purgeProjection>|undefined;
 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  door=slidingDoor(model,1.82);
  swivel=cameraSwivel(model);
  shine(model,'eye',2.2);
  shine(model,'berths',3.3);
  finishDeck(model);
  sealGlass(model);
  projection=purgeProjection(model);
 });
 return {
  // A blue cutaway reflection crosses the probe benches and dies on the test cell.
  deckLight:{
   beyond:0xffbf77,
   shade:0x3e4955,
   pools:[[340,399,313,232,0x427fa3],[530,748,242,188,0x874c22],[832,135,263,210,0x377580]],
   beams:[[635,426,973,871,402,2,0x579194],[460,279,793,168,173,1,0x8f5429]],
  },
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
  update(frame){
   const {time,dt,reducedMotion,exitOpen,snapExit}=frame;
   const moved=projection?.(frame)??false;
   const eyeMoved=swivel?.(reducedMotion?0:.14*Math.sin(time*.66),snapExit)??false;
   const doorMoved=door?.update(dt,exitOpen,snapExit)??false;
   glow.update(frame);
   return doorMoved||eyeMoved||moved;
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
