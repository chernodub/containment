import * as T from 'three';

/** Cheap repeatable random numbers, 0 to 1. */
const hash=(n:number)=>{const v=Math.sin(n*127.1+11.7)*43758.5453;return v-Math.floor(v);};

/** A soft puff with a torn edge, drawn once. */
function puff(size=64){
 const data=new Uint8Array(size*size*4),cell=8;
 const value=(x:number,y:number)=>{
  const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,s=u*u*(3-2*u),t=v*v*(3-2*v),at=(a:number,b:number)=>hash((a%cell)*17.3+(b%cell)*71.9);
  return T.MathUtils.lerp(T.MathUtils.lerp(at(i,j),at(i+1,j),s),T.MathUtils.lerp(at(i,j+1),at(i+1,j+1),s),t);
 };
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const dx=x/(size-1)*2-1,dy=y/(size-1)*2-1,r=Math.hypot(dx,dy),n=.55*value(x/size*4,y/size*2)+.3*value(x/size*8,y/size*4)+.15*value(x/size*16,y/size*8);
  const a=Math.max(0,1-r)*T.MathUtils.smoothstep(n,.28,.8)*1.5,i=(y*size+x)*4;
  data[i]=data[i+1]=data[i+2]=Math.min(255,a*255);data[i+3]=255;
 }
 const texture=new T.DataTexture(data,size,size);
 texture.magFilter=texture.minFilter=T.LinearFilter;texture.colorSpace=T.SRGBColorSpace;texture.needsUpdate=true;
 return texture;
}

export type VapourStream=Readonly<{
 /** Where the cold air spills, how wide the spill is, and where it has thinned out to nothing. */
 from:readonly [x:number,y:number,z:number];width:number;to:readonly [x:number,y:number,z:number];
 count:number;seconds:number;
}>;

/** Cold air pouring down and creeping over the deck. One draw for all streams. */
export function coldVapour(streams:readonly VapourStream[],color=0x8fc4e6,strength=.2){
 const count=streams.reduce((sum,s)=>sum+s.count,0);
 const map=puff(),geometry=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
 const material=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,fog:false,blending:T.AdditiveBlending});
 const mesh=new T.InstancedMesh(geometry,material,count);
 mesh.name='cold-vapour';mesh.frustumCulled=false;mesh.renderOrder=3;
 mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage);
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
 const matrix=new T.Matrix4(),place=new T.Vector3(),turn=new T.Quaternion(),size=new T.Vector3(),tint=new T.Color(),up=new T.Vector3(0,1,0);
 const draw=(time:number)=>{
  let i=0;
  for(const s of streams)for(let k=0;k<s.count;k++,i++){
   const a=hash(i*3+1),b=hash(i*3+2),c=hash(i*3+3),u=(k/s.count+time/(s.seconds*(.85+.3*a))+b)%1;
   // Cold air falls first, then spreads flat: the puffs lie on the deck and never cut into it.
   const fall=1-(1-Math.min(1,u*2))**2,run=u*u*(3-2*u);
   place.set(
    T.MathUtils.lerp(s.from[0],s.to[0],run)+(a-.5)*s.width*(1+1.6*run),
    T.MathUtils.lerp(s.from[1],s.to[1],fall)+.1*c,
    T.MathUtils.lerp(s.from[2],s.to[2],run*(.6+.4*c)));
   const grow=(.6+1.3*Math.sqrt(u))*(.8+.5*c);
   matrix.compose(place,turn.setFromAxisAngle(up,(b-.5)*1.1),size.set(grow,1,grow*1.7));
   mesh.setMatrixAt(i,matrix);
   mesh.setColorAt(i,tint.setHex(color).multiplyScalar(strength*Math.sin(Math.PI*Math.sqrt(u))));
  }
  mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor!.needsUpdate=true;
 };
 draw(0);
 return {mesh,update:draw,dispose(){map.dispose();}};
}
