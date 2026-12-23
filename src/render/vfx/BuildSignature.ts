import * as T from 'three';
import {moteColor,MAX_CAPSTONE_MOTES,LOW_CAPSTONE_MOTES,type BuildLook,type MoteColorId} from '../abilities/BuildLook';
import {BOON_PALETTE} from './BoonPalette';

/**
 * Tiered orbital presence around the marine (zero extra shader programs; shares the projectile vertex-colored basic program):
 * - Tier 0 / Tier 1: hidden (clean early-game silhouette).
 * - Tier 2 (3+ Resonance, Tier-3 Reaction, or Cross-link / Station Link): 1-4 shards (+ companions on High),
 *   or 2 opposing Resonance crystals when no capstone/station link is held yet (including Logistics 3+ mint #49ffce).
 * - Tier 3 (Tier-5 Reaction, Singular Capstone, or Dual Resonance): up to 6 primary shards (2 on Low, 0 companions on Low).
 *   Singulars render as taller diamond spires with a counter-orbiting core micro-facet.
 * Presentation only: collision, hits, and statuses never read it.
 */
const RING_RADIUS=.86,RING_HEIGHT=.76,SPIN=.72;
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
    const tier=look.escalationTier??0;
    const limit=low?LOW_CAPSTONE_MOTES:MAX_CAPSTONE_MOTES;
    const capstones=look.capstones.slice(0,limit);
    const hasResonanceNodes=capstones.length===0&&tier>=2&&look.resonances.length>0;
    if(!show||tier<2||(!capstones.length&&!hasResonanceNodes)){
      this.mesh.count=0;this.mesh.visible=false;if(!show)this.primed=false;return;
    }
    let index=0;
    if(hasResonanceNodes){
      const primaryDiv=look.resonances[0];
      const hex=BOON_PALETTE[primaryDiv]?.primary??moteColor(primaryDiv as MoteColorId);
      const count=low?2:tier>=3?3:2;
      const gain=low?1.2:tier>=3?1.85:1.55;
      const size=tier>=3?.095:.088;
      for(let i=0;i<count&&index<MAX_CAPSTONE_MOTES*2;i++){
        const angle=this.clock*SPIN+i*Math.PI*2/count+(reducedMotion?i*.4:0);
        const bob=reducedMotion?0:Math.sin(this.clock*1.7+i*1.9)*.05;
        const div=look.resonances[i%look.resonances.length]??primaryDiv;
        const col=BOON_PALETTE[div]?.primary??hex;
        this.place(index++,x+Math.cos(angle)*RING_RADIUS,RING_HEIGHT+bob,z+Math.sin(angle)*RING_RADIUS,size,angle,col,gain,1.75);
      }
      this.mesh.count=index;this.mesh.visible=true;
      this.mesh.instanceMatrix.needsUpdate=true;if(this.mesh.instanceColor)this.mesh.instanceColor.needsUpdate=true;
      return;
    }
    // A capstone taken during play arrives with a short pop; ones already held at load just appear.
    const live=new Set<string>();
    for(const c of capstones){live.add(c.key);if(!this.known.has(c.key))this.known.set(c.key,{key:c.key,born:this.primed?this.clock:-10});}
    for(const key of this.known.keys())if(!live.has(key))this.known.delete(key);
    this.primed=true;
    const n=capstones.length;
    for(let i=0;i<n;i++){
      const c=capstones[i],mote=this.known.get(c.key)!;
      const angle=this.clock*SPIN+i*Math.PI*2/n+(reducedMotion?i*.4:0);
      const bob=reducedMotion?0:Math.sin(this.clock*1.7+i*1.9)*.05;
      const age=this.clock-mote.born,pop=age<.5&&!reducedMotion?1+(1-age/.5)*(1-age/.5)*1.1:1;
      const base=(c.singular?.11:.092)*pop;
      const px=x+Math.cos(angle)*RING_RADIUS,pz=z+Math.sin(angle)*RING_RADIUS,py=RING_HEIGHT+bob;
      const stretch=c.singular?2.27:1.7;
      const gain=low?(c.singular?1.25:1.15):(c.singular?2.1:1.55);
      this.place(index++,px,py,pz,base,angle,moteColor(c.primary),gain,stretch);
      if(!low&&index<MAX_CAPSTONE_MOTES*2){
        if(c.singular){
          const counter=-this.clock*1.15+i*Math.PI*2/n;
          const coreHex=c.primary in BOON_PALETTE?BOON_PALETTE[c.primary as keyof typeof BOON_PALETTE].core:0xe8fbff;
          this.place(index++,x+Math.cos(counter)*(RING_RADIUS-.1),py+.06,z+Math.sin(counter)*(RING_RADIUS-.1),.05,counter,coreHex,2.0,1.4);
        }else if(c.secondary!==c.primary){
          // A Cross-link's companion rides a little further out, in the partner Division's colour.
          const back=angle-.32;
          this.place(index++,x+Math.cos(back)*(RING_RADIUS+.05),py-.03,z+Math.sin(back)*(RING_RADIUS+.05),base*.6,back,moteColor(c.secondary),1.4,1.6);
        }
      }
    }
    this.mesh.count=index;this.mesh.visible=true;
    this.mesh.instanceMatrix.needsUpdate=true;if(this.mesh.instanceColor)this.mesh.instanceColor.needsUpdate=true;
  }
  private place(i:number,x:number,y:number,z:number,size:number,spin:number,color:number,gain:number,stretch=1.7){
    this.dummy.position.set(x,y,z);this.dummy.rotation.set(0,spin*1.3,0);this.dummy.scale.set(size,size*stretch,size);this.dummy.updateMatrix();
    this.mesh.setMatrixAt(i,this.dummy.matrix);this.mesh.setColorAt(i,this.color.setHex(color).multiplyScalar(gain));
  }
  reset(){this.known.clear();this.primed=false;this.mesh.count=0;this.mesh.visible=false;}
  dispose(){
    if(this.disposed)return;this.disposed=true;
    this.mesh.removeFromParent();this.mesh.geometry.dispose();(this.mesh.material as T.Material).dispose();this.mesh.dispose();
  }
}
