import * as T from 'three';
import {LOOK_PALETTES,MAX_CAPSTONE_MOTES,LOW_CAPSTONE_MOTES,type BuildLook} from '../abilities/BuildLook';

/**
 * r39v: a thin ring of small lit shards that orbits the marine, one per held capstone (Cross-link or
 * Singular) in that capstone's Division colours. A Cross-link carries a small companion in its second
 * Division's colour. It is one instanced draw that shares the projectile program (vertex colours,
 * no lights, opaque), so it needs no shader preparation and costs one draw call on either tier.
 * Low graphics keeps the same ring with at most LOW_CAPSTONE_MOTES shards and no companions.
 * Presentation only: the marine's collision, hits and statuses never read it.
 */
const RING_RADIUS=.8,RING_HEIGHT=.78,SPIN=.7;
type Mote={key:string;born:number};
export class BuildSignature{
  readonly mesh:T.InstancedMesh;
  private readonly dummy=new T.Object3D();
  private readonly color=new T.Color();
  private readonly known=new Map<string,Mote>();
  private clock=0;
  private primed=false;
  private disposed=false;
  constructor(scene:T.Scene){
    const geometry=new T.OctahedronGeometry(1,0);
    // White vertex colours keep the program identical to the projectile mesh (instancing + vertexColors).
    geometry.setAttribute('color',new T.BufferAttribute(new Float32Array(geometry.getAttribute('position').count*3).fill(1),3));
    this.mesh=new T.InstancedMesh(geometry,new T.MeshBasicMaterial({color:0xffffff,vertexColors:true}),MAX_CAPSTONE_MOTES*2);
    this.mesh.name='build-signature';
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.mesh.setColorAt(0,this.color.setHex(0xffffff));
    this.mesh.frustumCulled=false;this.mesh.count=0;this.mesh.visible=false;
    scene.add(this.mesh);
  }
  /** x and z in world units (metres). Call once per frame. */
  update(look:BuildLook,x:number,z:number,dt:number,show:boolean,low:boolean,reducedMotion:boolean){
    if(this.disposed)return;
    this.clock+=reducedMotion?0:dt;
    const limit=low?LOW_CAPSTONE_MOTES:MAX_CAPSTONE_MOTES,list=look.capstones.slice(0,limit);
    if(!show||!list.length){this.mesh.count=0;this.mesh.visible=false;if(!show)this.primed=false;return;}
    // A capstone taken during play arrives with a short pop; ones already held at load just appear.
    const live=new Set<string>();
    for(const c of list){live.add(c.key);if(!this.known.has(c.key))this.known.set(c.key,{key:c.key,born:this.primed?this.clock:-10});}
    for(const key of this.known.keys())if(!live.has(key))this.known.delete(key);
    this.primed=true;
    let index=0;const n=list.length;
    for(let i=0;i<n;i++){
      const c=list[i],mote=this.known.get(c.key)!;
      const angle=this.clock*SPIN+i*Math.PI*2/n+(reducedMotion?i*.4:0);
      const bob=reducedMotion?0:Math.sin(this.clock*1.7+i*1.9)*.06;
      const age=this.clock-mote.born,pop=age<.5&&!reducedMotion?1+(1-age/.5)*(1-age/.5)*1.1:1;
      const base=(c.singular?.125:.092)*pop;
      const px=x+Math.cos(angle)*RING_RADIUS,pz=z+Math.sin(angle)*RING_RADIUS,py=RING_HEIGHT+bob;
      this.place(index++,px,py,pz,base,angle,LOOK_PALETTES[c.primary].tracer,c.singular?1.8:1.5);
      if(!low&&c.secondary!==c.primary){
        // A Cross-link's companion rides a little further out, in the partner Division's colour.
        const back=angle-.32;
        this.place(index++,x+Math.cos(back)*(RING_RADIUS+.05),py-.03,z+Math.sin(back)*(RING_RADIUS+.05),base*.6,back,LOOK_PALETTES[c.secondary].tracer,1.4);
      }
    }
    this.mesh.count=index;this.mesh.visible=true;
    this.mesh.instanceMatrix.needsUpdate=true;if(this.mesh.instanceColor)this.mesh.instanceColor.needsUpdate=true;
  }
  private place(i:number,x:number,y:number,z:number,size:number,spin:number,color:number,gain:number){
    this.dummy.position.set(x,y,z);this.dummy.rotation.set(0,spin*1.3,0);this.dummy.scale.set(size,size*1.7,size);this.dummy.updateMatrix();
    this.mesh.setMatrixAt(i,this.dummy.matrix);this.mesh.setColorAt(i,this.color.setHex(color).multiplyScalar(gain));
  }
  reset(){this.known.clear();this.primed=false;this.mesh.count=0;this.mesh.visible=false;}
  dispose(){
    if(this.disposed)return;this.disposed=true;
    this.mesh.removeFromParent();this.mesh.geometry.dispose();(this.mesh.material as T.Material).dispose();this.mesh.dispose();
  }
}
