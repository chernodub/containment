import * as T from 'three';
import type {MapHatch} from '../../game/maps/contract';

const U=32,COLOR=new T.Color(0xff3b1e);

/**
 * A dull red breath inside every hatch. It never goes out, and it swells for
 * as long as something is climbing toward that hatch. One draw for all of them.
 * `holes` gives the middle of an opening, in metres, where it lies beside its hatch.
 */
export function hatchGlow(hatches:readonly MapHatch[],holes:Readonly<Record<string,readonly [x:number,z:number]>>={}){
 const size=64,data=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const r=Math.min(1,Math.hypot(x/(size-1)*2-1,y/(size-1)*2-1)),a=(1-r)**2*(1+2*r),i=(y*size+x)*4;
  data[i]=data[i+1]=data[i+2]=a*255;data[i+3]=255;
 }
 const map=new T.DataTexture(data,size,size);map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true;
 const mesh=new T.InstancedMesh(
  new T.PlaneGeometry(1.7,1.35).rotateX(-Math.PI/2),
  new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,fog:false,blending:T.AdditiveBlending}),hatches.length);
 mesh.name='hatch-glow';mesh.frustumCulled=false;mesh.renderOrder=2;
 const tint=new T.Color(),strength=hatches.map(()=>0);
 hatches.forEach((h,i)=>{
  const [x,z]=holes[h.name]??[h.x/U,h.y/U];
  mesh.setMatrixAt(i,new T.Matrix4().makeTranslation(x,.06,z));mesh.setColorAt(i,tint.setScalar(0));
 });
 return {
  mesh,
  update(time:number,dt:number,incoming:readonly Readonly<{x:number;y:number}>[],reducedMotion:boolean){
   hatches.forEach((h,i)=>{
    const stirring=incoming.some(p=>Math.hypot(p.x-h.x,p.y-h.y)<60),target=stirring?1:0;
    strength[i]+=(target-strength[i])*Math.min(1,dt*(stirring?7:1.6));
    const breath=reducedMotion?0:Math.sin(time*(1.1+2.2*strength[i])+i*1.9);
    mesh.setColorAt(i,tint.copy(COLOR).multiplyScalar(.055+.02*breath+strength[i]*(.5+.12*breath)));
   });
   mesh.instanceColor!.needsUpdate=true;
  },
  dispose(){map.dispose();},
 };
}
