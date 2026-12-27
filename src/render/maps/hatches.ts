import * as T from 'three';
import {hatchLanding} from '../../game/world/expeditionGeometry';
import type {MapFrame} from './contract';
import type {MapHatch,Side} from '../../game/maps/contract';

// The top of the texture points north. The hot throat sits 0.75 m from
// the back of the card. Only the raking spill extends onto the landing.
export const HATCH_YAW:Readonly<Record<Side,number>>={north:0,east:-Math.PI/2,south:Math.PI,west:Math.PI/2};
const LENGTH=4.5,OFFSET=LENGTH/2-.75;

// Both the raking light and the pressure leaking through the bars share
// one small mask. Each scene owns a texture, but the bytes are immutable.
const width=64,height=128,jet=64;
function lightMask(){
 const data=new Uint8Array(width*(height+jet)*4);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const u=(x+.5)/width*2-1,v=(y+.5)/height*LENGTH-.75;
  const fan=u/(.42+.14*Math.max(0,v));
  const penumbra=Math.exp(-2.8*fan*fan-1.08*Math.abs(v));
  const bars=.5+.5*Math.cos(17*fan);
  const slit=Math.exp(-6*u**4-18*v*v);
  const falloff=T.MathUtils.smoothstep(v,-.75,-.16)*(1-T.MathUtils.smoothstep(v,2,3.75))
    *(1-T.MathUtils.smoothstep(Math.abs(u),.76,1));
  const cast=penumbra*(.55+.45*bars*Math.exp(-.55*Math.abs(v)));
  const i=(y*width+x)*4;
  data[i]=255*falloff*Math.min(1,.7*slit+.86*cast);
  data[i+1]=255*falloff*(.19*slit+.058*cast);
  data[i+2]=255*falloff*(.039*slit+.009*cast);
  data[i+3]=255;
 }
 // Narrow jets break up into a single fan above the intake. Their shape
 // is fixed in space, so pausing or scrubbing the clock never changes it.
 for(let y=0;y<jet;y++)for(let x=0;x<width;x++){
  const u=(x+.5)/width*2-1,v=(y+.5)/jet;
  const gust=v*(.066*Math.cos(v*10+2*u)+.069*Math.sin(v*18-4*u));
  const across=(u+gust)/(.38+.55*v);
  const breaks=.48+.22*Math.sin(16*u+17*v)+.19*Math.sin(33*u-21*v)+.11*Math.cos(21*u+37*v);
  let plume=0;
  for(let n=-2;n<=2;n++){
   const dx=(across-.285*n)/(.055+.21*v);
   const reach=.68+.28*Math.cos(n*4.4+.3);
   plume+=Math.exp(-dx*dx)*(1-T.MathUtils.smoothstep(v,.04,reach));
  }
  const fade=(.71+.29*breaks)*(1-T.MathUtils.smoothstep(Math.abs(u),.69,1));
  const mist=plume*fade;
  const i=((height+y)*width+x)*4;
  data[i]=255*Math.min(1,mist*.93);
  data[i+1]=255*mist*(.44+.23*v);
  data[i+2]=255*mist*(.13+.34*v);
  data[i+3]=255;
 }
 return data;
}

let pixels:Uint8Array<ArrayBuffer>|undefined;
function hatchLight(){
 const map=new T.DataTexture(pixels??=lightMask(),width,height+jet);
 map.magFilter=map.minFilter=T.LinearFilter;
 map.needsUpdate=true;
 return map;
}

/** A shallow pool and two crossing curtains. Lifting only the local Y
 * axis keeps the warning fixed on its grate even at a side entrance. */
function hatchGeometry(){
 const p:number[]=[],uv:number[]=[],indices:number[]=[];
 const split=height/(height+jet),padding=.5/(height+jet);
 function card(dx:number,dz:number,top:number,back:number,front:number,v0:number,v1:number){
  const first=p.length/3;
  p.push(-dx,0,back-dz,dx,0,back+dz,-dx,top,front-dz,dx,top,front+dz);
  uv.push(0,v0,1,v0,0,v1,1,v1);
  indices.push(first,first+1,first+2,first+1,first+3,first+2);
 }
 card(1.675,0,0,LENGTH/2,-LENGTH/2,padding,split-padding);
 card(1.48,.21,1.52,OFFSET-.06,OFFSET-.33,split+padding,1-padding);
 card(-.32,.93,1.14,OFFSET+.04,OFFSET-.22,split+padding,1-padding);
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(p,3));
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geometry.setIndex(indices);
 return geometry;
}

type WarningFrame=Pick<MapFrame,'time'|'dt'|'incoming'|'reducedMotion'|'snapExit'>;
type Landing=Readonly<{x:number;y:number}>;
/** A strip of grilles can cover a range of landing points along a gallery. */
type Strip=Readonly<{x:number;y:number;halfWidth:number;halfDepth:number}>;
export type HatchOutlet=MapHatch&Readonly<{strip?:Strip}>;

/** All vents in one draw. Keep the rendered throat (metres) separate from
 * the point on the deck used by the encounter director (game units). */
export function hatchWarnings(count:number,radius:number){
 const map=hatchLight();
 const mesh=new T.InstancedMesh(
  hatchGeometry(),
  new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,fog:false,side:T.DoubleSide,forceSinglePass:true,blending:T.AdditiveBlending}),count);
 mesh.name='hatch-glow';mesh.frustumCulled=false;mesh.renderOrder=2;
 mesh.userData.ragdollCollision=false;
 const tint=new T.Color(),strength=new Float32Array(count),matrix=new T.Matrix4();
 const mounts:{x:number;y:number;strip?:Strip}[]=Array.from({length:count},()=>({x:NaN,y:NaN}));
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
 if(count)mesh.setColorAt(0,tint.setScalar(0));
 mesh.instanceColor?.setUsage(T.DynamicDrawUsage);
 return {
  mesh,
  mount(i:number,x:number,z:number,yaw:number,landing:Landing,strip?:Strip){
   const at=mounts[i];
   // A scrolling deck reuses slots. Clear only the retired sector's steam.
   if(at.x===landing.x&&at.y===landing.y&&at.strip===strip)return;
   at.x=landing.x;at.y=landing.y;at.strip=strip;strength[i]=0;
   mesh.setMatrixAt(i,matrix.makeRotationY(yaw).setPosition(
    x-Math.sin(yaw)*OFFSET,.06,z-Math.cos(yaw)*OFFSET));
   mesh.setColorAt(i,tint.setScalar(0));
   mesh.instanceMatrix.needsUpdate=mesh.instanceColor!.needsUpdate=true;
  },
  update({time,dt,incoming,reducedMotion,snapExit}:WarningFrame){
   if(!count)return;
   for(let i=0;i<mounts.length;i++){
    const at=mounts[i],strip=at.strip;
    let active=false;
    for(const p of incoming){
     // Half-open intervals assign a seam to exactly one outlet.
     if(strip ? p.x>=strip.x-strip.halfWidth && p.x<strip.x+strip.halfWidth &&
       Math.abs(p.y-strip.y)<=strip.halfDepth : (p.x-at.x)**2+(p.y-at.y)**2<radius*radius){
      active=true;break;
     }
    }
    const target=active?1:0;
    // Keep phase continuous as successive runners share the same entrance.
    if(snapExit)strength[i]=target;
    else strength[i]+=(target-strength[i])*(1-Math.exp(-dt*(active?12:3.4)));
    const breath=reducedMotion?0:Math.sin(time*1.35+i*1.9);
    const lift=reducedMotion?1:.94+.085*Math.cos(time*7.7+i*2.7)+.031*Math.sin(time*10+i);
    // Rotation is about Y only, so element 5 controls just the jet height.
    mesh.instanceMatrix.array[i*16+5]=.012+strength[i]*lift;
    const idle=strip?0:.068+.015*breath;
    mesh.setColorAt(i,tint.setScalar(idle+strength[i]*(.77+.076*breath)));
   }
   mesh.instanceMatrix.needsUpdate=mesh.instanceColor!.needsUpdate=true;
  },
  dispose(){map.dispose();},
 };
}


/** Authored vents can be recessed behind their landing or in a ceiling. */
export function hatchGlow(hatches:readonly HatchOutlet[],holes:Readonly<Record<string,readonly [x:number,z:number]>>={}){
 const glow=hatchWarnings(hatches.length,48);
 hatches.forEach((h,i)=>{
  const [x,z]=holes[h.name]??[h.x/32,h.y/32];
  glow.mount(i,x,z,HATCH_YAW[h.faces],hatchLanding({x:h.x,y:h.y,facing:h.faces}),h.strip);
 });
 return glow;
}
