import * as T from 'three';
import type {MapBuilder,MapLight} from './contract';
import {lightCeiling,litByMap,type Opening} from './light';
import {loadMapModel,shine,type TintCopy} from './model';
import {vaultCooling} from './vaultCooling';
import {slidingDoor} from './door';
import {coldVapour} from './vapour';
import {hatchGlow} from './hatches';

const U=32;

/**
 * Calm moonlit glacier-silver key light illuminates the walkable bridges and upper
 * sleeper racks while keeping the exterior hull galleries in cold shadow so the
 * hundreds of sleeper life lights shine out of the dark. Restrained warm ivory-amber
 * task lamps mark the life-support console and north airlock exit.
 */
const LIGHT:MapLight={
 ambient:{sky:0x6a829a,ground:0x1d2a32,intensity:1.02},
 key:{color:0xdcf2f7,intensity:2.36,from:[-5.8,22,-4.8]},
 fill:{color:0x78a6c3,intensity:.92,from:[7,11,14]},
 rim:{color:0x9de6f5,intensity:.46,from:[-8,7,-11]},
 actors:.85,
 outside:0x03070c,
 washes:[
  // Raking light from the service head over the missing spare.
  {x:19.66,z:27.5,width:2.72,depth:1.04,soft:3.44,color:0xc2ecfa,strength:.91},
  // Unbolted spare clamp-bar assembly on the north chasm kerb (keeps console unclipped).
  {x:17.5,z:8.2,width:4.6,depth:2.0,soft:3.4,color:0xcfeaf5,strength:.38},
 ],
};

// One clean vault aperture frames the playable room and chasm rims with zero shadow
// bars across the bridges, while shading the outer hull galleries beyond the walls.
const CEILING_OPENINGS:readonly Opening[]=[
 [.6,.7,33.8,41.1,1.5],
];

/** Occupied pods read as cool moonlit ceramic at deck level and sink into deep slate with tier depth. */
const sleeper:TintCopy=(name,at,color)=>{
 if(!name.startsWith('pod'))return;
 const depth=Math.max(0,(-at.y-2.1)/2.82);
 const column=Math.round((at.x+at.z)/1.44),row=Math.round(depth);
 const batch=(column+row*3)%5;
 if(batch===1)color.setRGB(.54,.87,.90);
 else if(batch===3)color.setRGB(.96,.91,.79);
 else color.setRGB(.72,.86,1);
 color.multiplyScalar((batch===0 ? .66 : .91)*Math.pow(.43,depth));
};

/** Boost instanced pod life-status lenses alongside distant vault life-light sparks. */
function brightenPodLifeLights(model:T.Object3D){
 model.traverse(object=>{
  if(object instanceof T.InstancedMesh&&object.name.startsWith('pod-')&&(object.material as T.Material).name==='glow'){
   const bright=(object.material as T.MeshBasicMaterial).clone();
   bright.color.setScalar(5.2);
   object.material=bright;
  }
 });
}

/** Cold rolled plate on the walking surface only. Condensate gathers beside
 * the two actual drains and breaks into droplets towards the dry centre. */
function rolledPlate(){
 const material=litByMap(new T.MeshStandardMaterial({
  name:'vault-plating',vertexColors:true,metalness:.18,roughness:.58,
 }));
 material.userData.mapFinish=true;
 const compile=material.onBeforeCompile,key=material.customProgramCacheKey();
 material.onBeforeCompile=(shader,renderer)=>{
  compile.call(material,shader,renderer);
  shader.vertexShader='varying vec2 platePos;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   platePos=(modelMatrix*vec4(transformed,1.)).xz;
  `);
  shader.fragmentShader=`
   varying vec2 platePos;
   float fleck(vec2 p){
    vec3 u=fract(p.xyx*vec3(.1031,.1030,.0973));
    u+=dot(u,u.yzx+33.33);
    return fract((u.x+u.y)*u.z);
   }
   float grainAt(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(fleck(i),fleck(i+vec2(1,0)),f.x),
               mix(fleck(i+vec2(0,1)),fleck(i+1.),f.x),f.y);
   }
  `+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 roll=platePos*vec2(32.,6.);
   float grain=(grainAt(roll)-.5)*(1.-smoothstep(.48,1.,max(fwidth(roll.x),fwidth(roll.y))));
   float mottle=grainAt(platePos*1.55),scuff=grainAt(platePos*8.6);
   float runoff=min(length(platePos-vec2(clamp(platePos.x,11.74,23.26),31.35)),
                    length(platePos-vec2(2.85,clamp(platePos.y,18.2,23.2))));
   float damp=1.-smoothstep(.06,.31,runoff-1.16*mottle-.28*scuff);
   diffuseColor.rgb*=(.73+.33*mottle+.21*scuff+.17*grain)*mix(vec3(1.),vec3(.44,.67,.77),damp);
  `).replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   roughnessFactor+=.09*grain-.33*damp;
  `);
 };
 material.customProgramCacheKey=()=>key+':vault-plating';
 return material;
}

export const passengerVault:MapBuilder=plan=>{
 const root=new T.Group();
 root.name='map-'+plan.id;
 let exit:ReturnType<typeof slidingDoor>|undefined;
 let cooling:ReturnType<typeof vaultCooling>|undefined;
 const ready=loadMapModel(plan.id,sleeper).then(model=>{
  root.add(model);
  const deck=model.getObjectByName('vault-plating');
  if(deck instanceof T.Mesh)deck.material=rolledPlate();
  shine(model,'console-lamp',5);
  shine(model,'exit-lamp',5);
  shine(model,'life-lights',2.3);
  brightenPodLifeLights(model);
  cooling=vaultCooling(model,LIGHT.washes!);
  exit=slidingDoor(model);
 });

 const vapour=coldVapour([
  {from:[14.4,-.35,26.4],width:2.6,to:[15.2,-5.4,29.4],count:14,seconds:11},
  {from:[10.4,-.30,14.2],width:2.0,to:[13.8,-6.2,14.8],count:12,seconds:10},
  {from:[17.8,-.45,9.6],width:3.4,to:[17.4,-6.8,13.5],count:14,seconds:12},
  {from:[2.05,.42,20.56],width:.76,to:[4.1,.07,21.98],count:6,seconds:6},
 ],0x9ad8ee,.22);
 root.add(vapour.mesh);

 const hatches=hatchGlow(plan.hatches,{
  'west plenum':[.82,25.625],
  'stripped rack':[17.5,19.46],
  'suture cut':[32.30,29.875],
  'return grille':[6.875,2.95],
 });
 root.add(hatches.mesh);

 root.add(lightCeiling(LIGHT,plan.width/U,plan.height/U,CEILING_OPENINGS));

 return {
  // Light escapes sideways from both tiers. The dark gap marks the stripped rack.
  deckLight:{
   beyond:0xffc380,
   shade:0x39495d,
   pools:[[355,468,242,418,0x174e76],[800,430,185,304,0x505042],[550,895,429,240,0x306771],[546,134,224,222,0x925429]],
   beams:[[344,870,144,1310,164,3,0x52859a],[752,848,922,1220,165,3,0x427192]],
  },
  root,
  state:'ready',
  ready,
  light:LIGHT,
  lamps:[
   // 1. Twin hooded warm work-lamps over the North Exit airlock threshold.
   {x:17.5,y:4.4,z:2.6,color:0xffc67d,power:280,distance:7.2},
   // 2. Gooseneck warm task lamp pooling on the floor in front of the Life-Support Console.
   {x:28.3,y:5.0,z:14.0,color:0xffcb88,power:340,distance:8.0},
   // 3. Cold cyan-ice sleeper glow over the south drip tray.
   {x:16.4,y:4.3,z:30.3,color:0x86e8ff,power:360,distance:6.8},
   // 4. West skid work light, spilling across the frost and condensate basket.
   {x:2.86,y:3.58,z:20.48,color:0x8beaff,power:215,distance:5.8},
  ],
  update(frame){
   const {time,dt,exitOpen,snapExit,reducedMotion}=frame;
   const doorMoved=exit?.update(dt,exitOpen,snapExit)??false;
   cooling?.update(frame);
   if(!reducedMotion)vapour.update(time);
   hatches.update(frame);
   return doorMoved;
  },
  dispose(){
   cooling?.dispose();
   vapour.dispose();
   hatches.dispose();
   const materials=new Set<T.Material>();
   root.traverse(o=>{
    if(o instanceof T.InstancedMesh)o.dispose();
    if(o instanceof T.Mesh)materials.add(o.material);
   });
   materials.forEach(m=>m.dispose());
  },
 };
};
