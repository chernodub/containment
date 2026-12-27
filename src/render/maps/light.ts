import {deckLightFor} from './deckLight';
import * as T from 'three';
import {optimizeLocalLights} from '../lighting/LocalLightShading';
import type {MapLight,MapWash} from './contract';

/** Middle and half size of each wash, and its color with the width of its fade. */
const washes=[0,1].map(()=>({place:{value:new T.Vector4()},light:{value:new T.Vector4(0,0,0,1)}}));
const color=new T.Color();
export function setMapWashes(list:readonly MapWash[]=[]){
 washes.forEach(({place,light},i)=>{
  const wash=list[i];
  if(!wash){light.value.set(0,0,0,1);return;}
  color.setHex(wash.color).multiplyScalar(wash.strength);
  place.value.set(wash.x,wash.z,wash.width/2,wash.depth/2);light.value.set(color.r,color.g,color.b,wash.soft);
 });
}
const SHEEN=`#include <lights_physical_fragment>
if(surfacePaint.x>0.5){
 vec3 mapWorld=transpose(mat3(viewMatrix))*(-vViewPosition)+cameraPosition;
 float mapUp=dot(viewMatrix[1].xyz,normal);
 float mapFoot=max(fwidth(mapWorld.x),fwidth(mapWorld.z));
 float mapFade=1.0-smoothstep(0.18,0.65,mapFoot);
 // Procedural micro-relief (#01): alias-free world-space mineral/brushed grain.
 float gMacro=sin(mapWorld.x*1.17+mapWorld.z*0.83)*cos(mapWorld.z*1.09-mapWorld.x*0.71);
 float gMid=sin(mapWorld.x*5.7+gMacro*0.6)*cos(mapWorld.z*5.3-gMacro*0.5);
 float gFine=sin(mapWorld.x*19.3+mapWorld.y*11.7)*cos(mapWorld.z*18.1-mapWorld.y*9.3);
 float relief=(0.022*gMacro+0.018*gMid+0.014*gFine*mapFade);
 diffuseColor.rgb*=1.0+relief;
 // Analytic seam & grain normal slopes (#02): subtle bevel light catch without fighting ink.
 float hField=(gMid*0.55+gFine*0.45*mapFade);
 vec2 dH=vec2(dFdx(hField),dFdy(hField))*mapFade;
 if(mapUp>0.55){
  normal=normalize(normal+0.028*clamp(dH.x,-0.6,0.6)*viewMatrix[0].xyz+0.028*clamp(dH.y,-0.6,0.6)*viewMatrix[2].xyz);
  float mapFloor=smoothstep(0.55,0.90,mapUp);
  float mapWave=sin(mapWorld.x*0.34+mapWorld.z*0.19)*cos(mapWorld.z*0.31-mapWorld.x*0.23);
  float mapSheen=smoothstep(-0.22,0.62,mapWave);
  // Expanded wet/metal/matte roughness contrast (#03).
  float rBase=material.roughness;
  float rContrast=mix(clamp(rBase+0.06,0.20,0.94),clamp(rBase-0.28,0.14,0.88),mapSheen);
  material.roughness=mix(rBase,rContrast,mapFloor);
  float mapLift=mapFloor*mapSheen*0.16;
  material.metalness=clamp(material.metalness+mapLift,0.0,1.0);
 }else{
  // Vertical bulkheads, ribs & pipes: crisp machined/metal roughness separation.
  float sideWave=sin(mapWorld.x*1.4+mapWorld.y*3.2+mapWorld.z*1.1);
  material.roughness=clamp(material.roughness+0.06*sideWave*mapFade,0.16,0.94);
  normal=normalize(normal+0.020*clamp(dH.y,-0.5,0.5)*viewMatrix[1].xyz);
 }
 material.specularColorBlended=mix(material.specularColor,diffuseColor.rgb,material.metalness);
 material.diffuseContribution=diffuseColor.rgb*(1.0-material.metalness);
}
`;
const MAP_FRESNEL=`#include <lights_fragment_end>
 vec3 washAt=transpose(mat3(viewMatrix))*geometryPosition+cameraPosition;
 // Project the skylight only onto the top of the deck. Lamps, glass
 // covers and surfaces above the kerbs retain their own response.
 float floorWeight=(1.-smoothstep(.055,.34,abs(washAt.y)))*smoothstep(.34,.8,dot(viewMatrix[1].xyz,geometryNormal));
 if(floorWeight>0.&&deckLightScale.x>0.){
  vec3 bounce=texture2D(deckIrradiance,washAt.xz*deckLightScale).rgb*(255./112.);
  vec3 gain=mix(vec3(1.),bounce,floorWeight);
  reflectedLight.directDiffuse*=gain;
  reflectedLight.indirectDiffuse*=gain;
  reflectedLight.directSpecular*=mix(vec3(1.),gain,.56);
  reflectedLight.indirectSpecular*=mix(vec3(1.),gain,.34);
 }
 // The room behind the threshold lights the landing through the actual
 // aperture. The two penumbras meet at zero travel without a bright pop.
 if(doorSpill.w>0.){
  vec2 rel=washAt.xz-doorSill.xy;
  vec2 into=doorSill.zw;
  float run=dot(rel,into);
  float across=rel.x*into.y-rel.y*into.x;
  float away=max(0.,run);
  float aperture=doorSpill.w*(1.+.105*away);
  float soft=.064+.132*away;
  float side=smoothstep(-soft,soft,across+aperture)-smoothstep(-soft,soft,across-aperture);
  float reach=smoothstep(-3.,-.24,run)*(1.-smoothstep(.1,7.8,away));
  float facing=max(0.,dot(mat3(viewMatrix)*vec3(-into.x,.86,-into.y),geometryNormal));
  float sill=1.-smoothstep(1.35,2.65,abs(washAt.y));
  vec3 through=doorSpill.rgb*(side*reach*sill);
  reflectedLight.indirectDiffuse+=diffuseColor.rgb*through*(.18+.82*facing);
  // A low grazing reflection reveals the treads behind the weather seal.
  reflectedLight.indirectSpecular+=through*(.057*floorWeight*(1.-smoothstep(-.3,.28,run)));
 }
 float washUp=.3+.7*max(0.,dot(viewMatrix[1].xyz,geometryNormal));
 ${washes.map((_,i)=>`reflectedLight.indirectDiffuse+=diffuseColor.rgb*mapWashLight${i}.rgb*(washUp*(1.-smoothstep(0.,mapWashLight${i}.w,length(max(abs(washAt.xz-mapWash${i}.xy)-mapWash${i}.zw,0.)))));`).join('\n ')}
 if(surfacePaint.x>0.5){
  // Subtle wet/bevel Fresnel edge sheen (#07) so damp slabs, copper pipes & steel ribs catch ambient sky.
  float mapNdotV=clamp(dot(geometryNormal,geometryViewDir),0.0,1.0);
  float mapFresnel=pow(1.0-mapNdotV,3.6)*(1.0-smoothstep(0.55,0.92,material.roughness));
  vec3 mapEnvLuma=reflectedLight.indirectDiffuse+reflectedLight.directDiffuse;
  reflectedLight.indirectSpecular+=(vec3(0.032,0.044,0.056)+mapEnvLuma*0.09)*mapFresnel*smoothstep(-0.2,0.85,dot(viewMatrix[1].xyz,geometryNormal));
 }
 // Sky and distant keys lose sight of the lower workings. Leave baked
 // emission, status lamps and warning light untouched down the shaft.
 float drop=max(0.,-washAt.y-.26);
 vec3 shaft=mix(vec3(1.),vec3(.18,.26,.35),1.-1./(1.+drop*.52));
 reflectedLight.indirectDiffuse*=shaft;
 reflectedLight.indirectSpecular*=shaft;
 reflectedLight.directDiffuse*=mix(vec3(1.),shaft,.52);
 reflectedLight.directSpecular*=mix(vec3(1.),shaft,.38);
`;

/** Let the map's own lamps, lights and washes decide how bright a surface is, with no hidden fill. */
export function litByMap<M extends T.MeshStandardMaterial>(material:M){
 // These surfaces never receive the legacy room grade or arena lamps.
 optimizeLocalLights(material,0.34,1,0);
 const sheen=material.name!=='glow'&&!material.transparent;
 const compile=material.onBeforeCompile,key=material.customProgramCacheKey();
 material.onBeforeCompile=(shader,renderer)=>{
  shader.fragmentShader='#define MAP_OWN_LIGHT\n'+shader.fragmentShader;
  compile.call(material,shader,renderer);
  const field=deckLightFor(material);
  shader.uniforms.deckIrradiance=field?.map??{value:null};
  shader.uniforms.deckLightScale=field?.scale??{value:new T.Vector2()};
  shader.uniforms.doorSill=field?.sill??{value:new T.Vector4(0,0,0,0)};
  shader.uniforms.doorSpill=field?.spill??{value:new T.Vector4(0,0,0,0)};
  shader.fragmentShader='uniform vec4 doorSill,doorSpill;uniform sampler2D deckIrradiance;uniform vec2 deckLightScale;\n'+shader.fragmentShader;
  washes.forEach(({place,light},i)=>{shader.uniforms['mapWash'+i]=place;shader.uniforms['mapWashLight'+i]=light;});
  shader.fragmentShader=washes.map((_,i)=>`uniform vec4 mapWash${i};uniform vec4 mapWashLight${i};\n`).join('')
   +(sheen?shader.fragmentShader.replace('#include <lights_physical_fragment>',SHEEN):shader.fragmentShader)
    .replace('#include <lights_fragment_end>',MAP_FRESNEL);
 };
 material.customProgramCacheKey=()=>key+(sheen?':map-wash-v6:sheen-aces':':map-wash-v6');
 return material;
}

/**
 * A patch of light: its corner and size in metres, with the corners cut off by `cut`.
 * Let its edges fall on kerbs, machines or into pits. Soft pools on open deck are a lamp's job.
 */
export type Opening=readonly [x:number,z:number,width:number,depth:number,cut:number];
const CEILING=10;

/** A ceiling nobody sees: it holds back the key light everywhere but under its openings. */
export function lightCeiling(light:MapLight,width:number,depth:number,openings:readonly Opening[]){
 const [fx,fy,fz]=light.key.from,dx=fx/fy*CEILING,dz=fz/fy*CEILING,reach=24;
 const shape=new T.Shape([[-reach,-reach],[width+reach,-reach],[width+reach,depth+reach],[-reach,depth+reach]].map(([x,z])=>new T.Vector2(x,z)));
 for(const [x,z,w,d,c] of openings){
  const l=x+dx,t=z+dz,r=l+w,b=t+d;
  shape.holes.push(new T.Path([[l+c,t],[l,t+c],[l,b-c],[l+c,b],[r-c,b],[r,b-c],[r,t+c],[r-c,t]].map(([a,e])=>new T.Vector2(a,e))));
 }
 const ceiling=new T.Mesh(new T.ShapeGeometry(shape).rotateX(Math.PI/2).translate(0,CEILING,0),
  new T.MeshBasicMaterial({colorWrite:false,depthWrite:false,side:T.DoubleSide}));
 ceiling.name='light-ceiling';ceiling.castShadow=true;ceiling.userData.ragdollCollision=false;
 return ceiling;
}
