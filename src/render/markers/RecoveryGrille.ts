import {BoxGeometry,Float32BufferAttribute,Mesh,MeshBasicMaterial} from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {Color} from 'three';

export interface GrillePose {x:number;y:number;angle:number;escorts?:number;state:string;changedAt:number;returnPosition?:{x:number;y:number};laneOccupied?:boolean}
export class RecoveryGrille {
  private readonly material=new MeshBasicMaterial({vertexColors:true});
  readonly bars:Mesh;
  readonly frame:Mesh;
  readonly notch:Mesh;
  private readonly originalBars:Mesh['geometry'];
  private readonly originalFrame:Mesh['geometry'];
  private readonly guardBars:Mesh['geometry'];
  private readonly guardFrame:Mesh['geometry'];
  constructor(){
    const merge=(parts:number[][])=>{
      const geometry=parts.map(([x,y,z,w,h,d,tint])=>{
        const box=new BoxGeometry(w,h,d).translate(x,y,z),color=new Color(tint);
        const rgb=new Float32Array(box.attributes.position.count*3);
        for(let i=0;i<rgb.length;i+=3)color.toArray(rgb,i);
        box.setAttribute('color',new Float32BufferAttribute(rgb,3));return box;
      });
      const merged=mergeGeometries(geometry)!;geometry.forEach(g=>g.dispose());
      return merged;
    };
    const batch=(parts:number[][])=>new Mesh(merge(parts),this.material);
    // The two open bays frame the waiting heads. The shutter drops between
    // the fixed jambs, in front of the lit aisle lining and the creatures.
    this.bars=batch([[0,1.07,0,.15,.16,3.28,0xaab3aa],
      ...[-1.58,0,1.58].map(z=>[-.34,.64,z,.72,.12,.11,0x929c94]),
      ...[-1.5,-.5,.5,1.5].map(z=>[0,.55,z,.12,1.1,.11,0x586464])]);
    this.frame=batch([
      ...[-1.72,0,1.72].map(z=>[.04,.83,z,.15,1.66,.12,0x303b40]),
      [0,1.73,0,.22,.17,3.58,0x788184],
      [-1.85,.78,0,.16,1.56,3.48,0xa78350],
      [-1.74,1.47,0,.10,.13,3.34,0xffdc8c],
      [-1.19,.055,0,1.28,.10,3.36,0xaa8c61]]);
    this.notch=batch([
      [0,.025,0,.95,.05,1.32,0x343d40],
      [0,.055,-.52,.95,.11,.19,0xb89657],
      [0,.055,.52,.95,.11,.19,0xb89657],
      [-.43,.045,0,.08,.09,.86,0x647477]]);
    this.originalBars=this.bars.geometry;
    this.originalFrame=this.frame.geometry;
    this.guardFrame=merge([
      [0,.036,0,.18,.072,3.38,0x303b40],
      [0,.071,0,.14,.026,3.32,0x788589],
      ...[-1.69,1.69].flatMap(z=>[
        [0,.14,z,.23,.28,.18,0x39464c],
        [0,.291,z,.20,.058,.15,0xc18a39],
        [.112,.167,z,.032,.105,.115,0xe3ae53]]),
      ...[-1.2,-.4,.4,1.2].map(z=>[0,.052,z,.206,.104,.074,0x526167])]);
    // Scale from deck level so the slat roots stay inside the sill throughout travel.
    this.guardBars=merge(Array.from({length:16},(_,i)=>{
      const z=(i-7.5)*.2;
      return [[0,.158,z,.094,.244,.092,0x536269],
        [0,.287,z,.106,.042,.104,0xaab5b4]];
    }).flat());
    this.frame.add(this.bars,this.notch);this.frame.visible=false;
  }
  update(pose:GrillePose|undefined,time:number,lowGuard=false){
    const guard=lowGuard&&!!pose&&pose.state!=='entered';
    if(guard!==(this.bars.geometry===this.guardBars)){
      this.frame.geometry=guard?this.guardFrame:this.originalFrame;
      this.bars.geometry=guard?this.guardBars:this.originalBars;
      this.bars.scale.y=1;
      this.bars.position.y=0;
    }
    this.frame.visible=!!pose&&pose.state!=='entered';if(!pose)return;
    this.frame.scale.z=Math.max(1,(pose.escorts??2)/2);
    this.frame.position.set(pose.x/32,0,pose.y/32);this.frame.rotation.y=-pose.angle;
    const point=pose.returnPosition;
    this.notch.visible=point!==undefined&&pose.state==='waiting';
    if(point){
      const dx=(point.x-pose.x)/32,dz=(point.y-pose.y)/32;
      const c=Math.cos(pose.angle),s=Math.sin(pose.angle);
      this.notch.position.set(dx*c+dz*s,0,(dz*c-dx*s)/this.frame.scale.z);
      this.notch.scale.z=1/this.frame.scale.z;
      this.notch.position.y=pose.laneOccupied?.025:0;
    }
    const open=pose.state==='closed'?Math.max(0,1-100*(time-pose.changedAt)**2):1;
    this.bars.position.y=guard?0:.64*open;
    if(guard)this.bars.scale.y=1-.8*open;
  }
  dispose(){
    this.frame.removeFromParent();
    this.originalBars.dispose();this.originalFrame.dispose();
    this.guardBars.dispose();this.guardFrame.dispose();
    this.notch.geometry.dispose();this.material.dispose();
  }
}
