import * as T from 'three';
import type {SceneUpdate} from './campaignProps';
import {relayRepair} from './distressSplice';
import type {MapBuilder,MapLight} from './contract';
import {litByMap} from './light';
import {slidingDoor} from './door';
import {hatchGlow} from './hatches';
import {cameraSwivel,glazedDeck,loadMapModel,shine} from './model';

const U=32;
const LIGHT:MapLight={
 ambient:{sky:0xa7b7da,ground:0x435169,intensity:.82},
 key:{color:0xc9e7ff,intensity:1.69,from:[-8,17,-11]},
 fill:{color:0xbac7ef,intensity:.77,from:[10,8,7]},
 rim:{color:0x99dbf0,intensity:.64,from:[0,8,-11]},
 actors:.96,outside:0x070b16,
 washes:[
  {x:772/U,z:458/U,width:2.08,depth:1.52,soft:4.39,color:0xffb665,strength:2.08},
  {x:681/U,z:92/U,width:29.8,depth:.35,soft:3.26,color:0x62ffcf,strength:.89},
 ],
};

// Short fibres in cast resin. Keep this on the replaceable sections only.
// The scuffed patch by the meter is where a knee pad swept through the dust.
function finishDeck(model:T.Group){
 const deck=model.getObjectByName('composite');
 if(!(deck instanceof T.Mesh))return;
 const material=litByMap(new T.MeshStandardMaterial({
  name:'relay-graphite',vertexColors:true,roughness:.72,metalness:.09,
 }));
 material.userData.mapFinish=true;
 const compile=material.onBeforeCompile,key=material.customProgramCacheKey();
 material.onBeforeCompile=(shader,renderer)=>{
  compile.call(material,shader,renderer);
  shader.vertexShader='varying vec2 resin;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   resin=(modelMatrix*vec4(transformed,1.)).xz;
  `);
  shader.fragmentShader=`
   varying vec2 resin;
   float fibre(vec2 p){
    vec3 h=fract(floor(p).xyx*vec3(.1031,.103,.0973));
    h+=dot(h,h.yzx+33.33);
    vec2 ends=fract((h.xx+h.yz)*h.zy);
    vec2 d=fract(p)-.5;
    d.y+=d.x*(ends.x-.5);
    float span=max(abs(d.x),abs(d.y)*1.8);
    float width=max(fwidth(p.x),fwidth(p.y));
    return (ends.y-.5)*(1.-smoothstep(.14,.43+width*.29,span))*(1.-smoothstep(.52,1.18,width));
   }
  `+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 cut=mat2(.8,-.6,.6,.8)*resin;
   float strand=fibre(cut*vec2(12.,27.))+fibre(resin*vec2(24.,14.));
   vec2 knee=mat2(.96,-.28,.28,.96)*(resin-vec2(23.52,17.04));
   float rub=length(knee*vec2(3.65,2.25))+.23*strand;
   float polish=1.-smoothstep(.66,1.1,rub);
   float dust=1.-smoothstep(.04,.33,abs(rub-1.11));
   diffuseColor.rgb*=1.+.27*strand+.14*fibre(resin*6.)-.36*polish+.16*dust;
  `).replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   roughnessFactor-=.27*polish+.08*strand;
  `);
 };
 material.customProgramCacheKey=()=>key+':relay-graphite';
 deck.material=material;
 glazedDeck(model,deck,.12,.32);
}

export const relayRacks:MapBuilder=plan=>{
 const root=new T.Group();
 root.name='map-'+plan.id;
 const glow=hatchGlow(plan.hatches);
 glow.mesh.userData.ragdollCollision=false;
 root.add(glow.mesh);
 let exit:ReturnType<typeof slidingDoor>|undefined;
 let repair:SceneUpdate|undefined;
 let swivel:ReturnType<typeof cameraSwivel>|undefined;
 let beacon:T.MeshBasicMaterial|undefined,shutterChanged=false;
 const impellers:T.Object3D[]=[];
 let cassette:T.Object3D,field:T.Object3D,spent:T.Object3D;
 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  finishDeck(model);
  for(const name of ['supply-fan','return-fan']){
   const rotor=model.getObjectByName(name)!;
   // Below the opaque bearing supports, outside the pressure hull.
   rotor.traverse(o=>{o.castShadow=false;o.userData.ragdollCollision=false;});
   impellers.push(rotor);
  }
  repair=relayRepair(model,LIGHT.washes!);
  exit=slidingDoor(model,1.78);
  swivel=cameraSwivel(model);
  shine(model,'eye',2.2);
  shine(model,'field',2.6);
  shine(model,'beacon',1);
  model.getObjectByName('beacon')?.traverse(o=>{
   if(o instanceof T.Mesh&&o.material.name==='glow')beacon=o.material;
  });

  cassette=model.getObjectByName('cassette')!;
  field=model.getObjectByName('field')!;
  spent=model.getObjectByName('spent')!;
  cassette.visible=field.visible=spent.visible=false;
  field.traverse(o=>{if(o instanceof T.Mesh)o.userData.ragdollCollision=false;});
 });

 return {
  // The live navigation bank lights the cross aisle. The splice is the only warm source.
  deckLight:{
   beyond:0x9aceff,
   shade:0x38415c,
   pools:[[762,485,273,179,0x995329],[290,577,215,356,0x206770],[391,118,243,174,0x599180],[884,782,327,244,0x36466d]],
   beams:[[973,85,1105,626,304,4,0x4c9586],[282,721,608,840,138,2,0x337486]],
  },
  root,state:'ready',ready,light:LIGHT,
  lamps:[
   {x:753/U,y:1.98,z:420/U,color:0xffc477,power:39,distance:4.6},
   {x:375/U,y:2.61,z:41/U,color:0x9de4ff,power:54,distance:6.14},
   {x:208/U,y:1.93,z:110/U,color:0x77ffd1,power:23,distance:3.05},
   {x:1300/U,y:1.28,z:253/U,color:0x59d3db,power:52,distance:6.4},
  ],
  updateShutter(frame){
   if(!cassette)return;
   if(cassette.visible!==!!frame||spent.visible!==!!frame?.broken)shutterChanged=true;
   if(!frame){cassette.visible=field.visible=spent.visible=false;return;}
   field.visible=!frame.broken;
   spent.visible=frame.broken;
   if(cassette.visible)return;
   cassette.visible=true;
   for(const part of [cassette,field,spent]){
    part.position.set((frame.x+frame.width/2)/U,0,(frame.y+frame.height/2)/U);
    part.updateMatrix();
    part.updateMatrixWorld(true);
   }
  },
  update(frame){
   const {time,dt,reducedMotion,exitOpen,snapExit}=frame;
   repair?.(frame);
   for(const [i,rotor] of impellers.entries()){
    const spin=reducedMotion?0:time*(i ? .84 : -1.13);
    if(rotor.rotation.y!==spin){
     rotor.rotation.y=spin;
     rotor.updateMatrix();
     rotor.updateMatrixWorld(true);
    }
   }
   // One long acknowledgement every three seconds, even when the bank is dark.
   beacon?.color.setScalar(reducedMotion?2.55:1.40+3.26*(.5+.5*Math.cos(time*2.1))**6);
   const pan=reducedMotion?-.38:-.38+.27*Math.sin(time*.58);
   const eyeMoved=swivel?.(pan,snapExit)??false;
   const doorMoved=exit?.update(dt,exitOpen,snapExit)??false;
   glow.update(frame);
   const changed=shutterChanged||doorMoved||eyeMoved;
   shutterChanged=false;
   return changed;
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
