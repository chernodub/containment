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
const WASH=`#include <lights_fragment_end>
 vec3 washAt=transpose(mat3(viewMatrix))*geometryPosition+cameraPosition;
 float washUp=.3+.7*max(0.,dot(viewMatrix[1].xyz,geometryNormal));
 ${washes.map((_,i)=>`reflectedLight.indirectDiffuse+=diffuseColor.rgb*mapWashLight${i}.rgb*(washUp*(1.-smoothstep(0.,mapWashLight${i}.w,length(max(abs(washAt.xz-mapWash${i}.xy)-mapWash${i}.zw,0.)))));`).join('\n ')}
`;

const SHEEN=`#include <lights_physical_fragment>
{
 float mapUp=dot(viewMatrix[1].xyz,normal);
 if(mapUp>0.65){
  vec3 mapWorld=transpose(mat3(viewMatrix))*(-vViewPosition)+cameraPosition;
  float mapFloor=smoothstep(0.65,0.92,mapUp);
  float mapWave=sin(mapWorld.x*0.34+mapWorld.z*0.19)*cos(mapWorld.z*0.31-mapWorld.x*0.23);
  float mapSheen=smoothstep(-0.25,0.65,mapWave);
  material.roughness=clamp(material.roughness-mapFloor*mapSheen*0.28+mapFloor*(1.0-mapSheen)*0.08,0.18,0.96);
  float mapLift=mapFloor*mapSheen*0.14;
  material.metalness=clamp(material.metalness+mapLift,0.0,1.0);
  material.specularColorBlended=mix(material.specularColor,diffuseColor.rgb,material.metalness);
  material.diffuseContribution=diffuseColor.rgb*(1.0-material.metalness);
 }
}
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
  washes.forEach(({place,light},i)=>{shader.uniforms['mapWash'+i]=place;shader.uniforms['mapWashLight'+i]=light;});
  shader.fragmentShader=washes.map((_,i)=>`uniform vec4 mapWash${i};uniform vec4 mapWashLight${i};\n`).join('')
   +(sheen?shader.fragmentShader.replace('#include <lights_physical_fragment>',SHEEN):shader.fragmentShader)
    .replace('#include <lights_fragment_end>',WASH);
 };
 material.customProgramCacheKey=()=>key+(sheen?':map-wash-v3:sheen':':map-wash-v3');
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
