import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {hardware,pose} from './hardware';
import type {MapFrame,MapWash} from './contract';
import {litByMap,setMapWashes} from './light';

type Point=readonly [number,number,number];
type Direction=NonNullable<MapFrame['campaign']>;
type Lamp={-readonly [K in keyof MapWash]: MapWash[K]};
export type SceneUpdate=(frame:MapFrame)=>void;
export const smooth=T.MathUtils.smoothstep;

/** Place a fitting on the authored 32-unit plan. Hardware dimensions are metres.
 * The room graph is frozen once prepared, so only reset a moving branch. */
export function place<O extends T.Object3D>(o:O,x:number,y:number,height:number,pitch=0,yaw=0,roll=0){
 o.position.set(x/32,height,y/32);
 o.rotation.set(pitch,yaw,roll,'YXZ');
 pose(o);
 return o;
}

/** Batch the metalwork and the luminous contacts separately. Every separated
 * moving piece has a real underside and a local pivot. */
export class Fittings {
 private parts:[T.BufferGeometry,number][]=[];
 part(g:T.BufferGeometry,hex:number){this.parts.push([g,hex]);}
 box(tint:number,x:number,h:number,z:number,w:number,rise:number,d:number,r=.008){
  const g=r?new RoundedBoxGeometry(w,rise,d,1,r):new T.BoxGeometry(w,rise,d);
  this.part(g.translate(x,h,z),tint);
 }
 drum(color:number,x:number,h:number,z:number,r:number,rise:number,n=24){
  this.part(new T.CylinderGeometry(r,r,rise,n).translate(x,h,z),color);
 }
 tube(color:number,r:number,...points:Point[]){
  const curve=new T.CatmullRomCurve3(points.map(([x,h,z])=>new T.Vector3(x,h,z)));
  this.part(new T.TubeGeometry(curve,Math.max(3,points.length*3),r,7,false),color);
 }
 mesh(name:string){
  const mesh=hardware(name,this.parts);
  this.parts.length=0;
  mesh.castShadow=mesh.receiveShadow=false;
  mesh.material.metalness=.13;
  mesh.material.roughness=.69;
  return mesh;
 }
}

/** Ink is baked once on a closed card or a recessed instrument face. Its back
 * and edge take the paper colour. The texture lives as long as its material. */
export function print(name:string,width:number,height:number,stock:number,draw:(c:CanvasRenderingContext2D)=>void,display=false){
 const page=document.createElement('canvas');
 page.width=512;
 page.height=256;
 const c=page.getContext('2d')!;
 c.fillStyle='#'+stock.toString(16).padStart(6,'0');
 c.fillRect(0,0,512,256);
 c.textAlign='center';
 c.lineJoin='round';
 draw(c);
 const texture=new T.CanvasTexture(page);
 texture.colorSpace=T.SRGBColorSpace;
 texture.anisotropy=4;
 const shape=new T.BoxGeometry(width,height,.018);
 const {normal,uv}=shape.attributes;
 for(let i=0;i<normal.count;i++)if(normal.getZ(i)<.9)uv.setXY(i,.005,.995);
 const settings={name,map:texture};
 const m=display?new T.MeshBasicMaterial(settings):
  litByMap(new T.MeshStandardMaterial({...settings,roughness:.86,emissiveMap:texture,emissive:0x474747}));
 m.addEventListener('dispose',()=>texture.dispose());
 const mesh=new T.Mesh(shape,m);
 mesh.name=name;
 return mesh;
}

export function text(c:CanvasRenderingContext2D,words:string,x:number,y:number,size:number,width:number,ink:string,font='"Barlow Condensed"'){
 c.fillStyle=ink;
 c.font='700 '+size+'px '+font+', sans-serif';
 c.fillText(words,x,y,width);
}

/** Keep the two existing map washes, including on Low. */
export function spot(lamp:Lamp,x:number,y:number,width:number,depth:number,soft:number,color:number,strength:number){
 lamp.x=x/32;lamp.z=y/32;lamp.width=width;lamp.depth=depth;
 lamp.soft=soft;lamp.color=color;lamp.strength=strength;
}

/** A campaign keeps the props in the room between shots. Freeze their pose
 * once per encounter, including after a checkpoint restore. Clear the washes
 * and any lamp overrides before returning to the normal map lighting. */
export function stage(model:T.Group,ordinary:readonly MapWash[],prefix:string,parts:T.Object3D[],
 direct:(scene:Direction,reduced:boolean,first:Lamp,second:Lamp,settled:boolean)=>void,restore?:()=>void):SceneUpdate{
 const group=new T.Group();
 group.name=prefix+'-fittings';
 group.add(...parts);
 group.visible=false;
 group.traverse(o=>{o.userData.ragdollCollision=false;});
 model.add(group);
 const lights=ordinary.map(lamp=>({...lamp}));
 let atRest:boolean|undefined;
 return ({campaign:scene,reducedMotion,cleared})=>{
  if(!scene){
   if(group.visible){setMapWashes(ordinary);restore?.();}
   atRest=undefined;
   group.visible=false;
   return;
  }
  const active=scene.beat.startsWith(prefix+'-');
  if(!active&&atRest===cleared)return;
  atRest=active?undefined:cleared;
  group.visible=true;
  Object.assign(lights[0],ordinary[0]);
  Object.assign(lights[1],ordinary[1]);
  direct(scene,!active||reducedMotion,lights[0],lights[1],!active&&cleared);
  if(!active)restore?.();
  setMapWashes(active?lights:ordinary);
 };
}

/** A tapered band of airborne light, soft at both ends. The solid surfaces
 * beneath it receive a matching map wash. No depth or shadow writes. */
export function shaft(name:string,from:Point,to:Point,width:number,tint:number){
 const points:number[]=[],colors:number[]=[],triangles:number[]=[];
 const dx=to[0]-from[0],dz=to[2]-from[2],span=Math.hypot(dx,dz);
 const ramp=[0,.14,.76,1],side=[-1,-.54,.5,1];
 for(const [j,t] of ramp.entries())for(const [i,s] of side.entries()){
  const w=(.14+.86*t)*width*s/span;
  points.push(from[0]+dx*t-dz*w,T.MathUtils.lerp(from[1],to[1],t),from[2]+dz*t+dx*w);
  const a=(i===0||i===3||j===0||j===3)?0:j===1 ? .7 : 1;
  colors.push(a,a,a);
  const k=4*j+i;
  if(i&&j)triangles.push(k-5,k-1,k,k-5,k,k-4);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 g.setIndex(triangles);
 const mesh=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,color:tint,transparent:true,
  opacity:.2,fog:false,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}));
 mesh.material.forceSinglePass=true;
 mesh.name=name;
 return mesh;
}
