import * as T from 'three';
import {WallTriangleGrid} from './WallTriangleGrid';

// Centre the impact one third of the way down the supported patch. Narrow
// wall panels can still carry long vertical runs below the contact.
const SPLASH_SIZES=[[.63,.47],[.35,.47],[.21,.31]] as const;

/** Presentation-only wall probes. Keep Three's native intersections and scene order. */
export class WallSurfaceProbe {
 private readonly ray=new T.Raycaster();
 private readonly hits:T.Intersection[]=[];
 private readonly supportHits:T.Intersection[]=[];
 private readonly origin=new T.Vector3();
 private readonly direction=new T.Vector3();
 private readonly tangent=new T.Vector3();
 private readonly up=new T.Vector3();
 private readonly sample=new T.Vector3();
 private readonly difference=new T.Vector3();
 private readonly supportNormal=new T.Vector3();
 private readonly normalMatrix=new T.Matrix3();
 private readonly instance=new T.Matrix4();

 private readonly grid=new WallTriangleGrid();
 prepare(world:T.Object3D){this.grid.prepare(world);}
 clear(){this.grid.clear();this.hits.length=this.supportHits.length=0;}

 resolve(world:T.Object3D,p:T.Vector3,outward:T.Vector3,footprint=.085,splash=false){
  // Start past the protruding trim and stop before an unrelated distant wall.
  world.updateWorldMatrix(true,true);
  this.ray.set(this.origin.copy(p).addScaledVector(outward,.6),this.direction.copy(outward).negate());
  this.ray.far=.95;
  this.hits.length=0;
  for(let ancestor=world.parent;ancestor;ancestor=ancestor.parent)if(!ancestor.visible)return undefined;
  this.grid.intersect(world,this.ray,this.hits);
  for(const hit of this.hits){
   if(!hit.face||!(hit.object instanceof T.Mesh))continue;
   if(hit.object instanceof T.InstancedMesh && hit.instanceId!==undefined){
    hit.object.getMatrixAt(hit.instanceId,this.instance);
    this.normalMatrix.getNormalMatrix(this.instance.premultiply(hit.object.matrixWorld));
   }else this.normalMatrix.getNormalMatrix(hit.object.matrixWorld);
   const normal=hit.face.normal.clone().applyNormalMatrix(this.normalMatrix).normalize();
   if(Math.abs(normal.y)>.3||normal.dot(outward)<.2)continue;
   // A mark can rotate, so reserve its bounding square on this same face.
   this.tangent.set(normal.z,0,-normal.x).normalize();
   this.up.crossVectors(normal,this.tangent);
   const mesh=hit.object;
   const material=Array.isArray(mesh.material)?mesh.material[hit.face.materialIndex]:mesh.material;
   const fits=(width:number,height:number,drips=false)=>{
    const step=drips?1:2;
    for(let x=-1;x<=1;x+=step)for(let y=-1;y<=1;y+=step){
     this.sample.copy(hit.point).addScaledVector(this.tangent,x*width).addScaledVector(this.up,(y-(drips?1/3:0))*height);
     this.ray.set(this.origin.copy(this.sample).addScaledVector(normal,.1),this.direction.copy(normal).negate());
     this.ray.far=.12;
     this.supportHits.length=0;
     this.grid.intersect(world,this.ray,this.supportHits,mesh);
     const support=this.supportHits[0];
     if(!support?.face||support.instanceId!==hit.instanceId||
        Math.abs(this.difference.subVectors(support.point,this.sample).dot(normal))>.005||
        this.supportNormal.copy(support.face.normal).applyNormalMatrix(this.normalMatrix).normalize().dot(normal)<.98)return false;
    }
    return true;
   };
   // Keep the entire splash, including the lowest tip, on opaque backing.
   // Edge midpoints reject openings that a four-corner test would straddle.
   let splashWidth=0,splashHeight=0;
   if(splash&&material?.visible&&!material.transparent&&material.depthWrite){
    const scale=Math.min(1,(p.y-.18)/.63,(1.42-p.y)/.32);
    if(scale>.3)for(const [w,h] of SPLASH_SIZES)if(fits(w*scale,h*scale,true)){
     splashWidth=w*scale*2;splashHeight=h*scale*2;break;
    }
   }
   const supported=footprint>0&&fits(footprint,footprint);
   this.hits.length=this.supportHits.length=0;
   return {point:hit.point,normal,supported,splashWidth,splashHeight,mesh,instanceId:hit.instanceId};
  }
  this.hits.length=0;
  return undefined;
 }
}
