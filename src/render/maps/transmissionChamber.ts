import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {MapBuilder,MapLight,MapWash} from './contract';
import {slidingDoor} from './door';
import {hatchGlow} from './hatches';
import {setMapWashes} from './light';
import {cameraSwivel,loadMapModel,shine} from './model';

const U=32;
const LIGHT:MapLight={
 ambient:{sky:0xa7bad6,ground:0x455564,intensity:.80},
 key:{color:0xc9e7ff,intensity:1.75,from:[-8,17,-11]},
 fill:{color:0xbac7ef,intensity:.58,from:[10,8,7]},
 rim:{color:0x99dbf0,intensity:.66,from:[0,8,-11]},
 actors:.96,outside:0x070b16,
};
const REPLY:readonly MapWash[]=[
 {x:326/U,z:428/U,width:10.2,depth:3.1,soft:8.7,color:0xffe6ae,strength:1.82},
 {x:1120/U,z:564/U,width:3.1,depth:12,soft:10.8,color:0x83ffeb,strength:2.86},
];

// Luminous points at differing depths beyond the cradle. No plate or visible sky edge.
function stars(){
 const parts:T.BufferGeometry[]=[];
 const fraction=(n:number)=>n-Math.floor(n);
 for(let i=0;i<650;i++){
  parts.push(new T.OctahedronGeometry(.018+.039*fraction(i*1.235)).translate(
   fraction(i*.618034)*70-16,-11-fraction(i*.72991)*4,fraction(i*.373657)*29-14));
 }
 const sky=new T.Mesh(mergeGeometries(parts),new T.MeshBasicMaterial({color:0xd9ecff,fog:false}));
 parts.forEach(g=>g.dispose());
 sky.userData.ragdollCollision=false;
 return sky;
}

export const transmissionChamber:MapBuilder=plan=>{
 const root=new T.Group();
 root.name='map-'+plan.id;
 const glow=hatchGlow(plan.hatches);
 glow.mesh.userData.ragdollCollision=false;
 root.add(glow.mesh,stars());
 let door:ReturnType<typeof slidingDoor>|undefined;
 let swivel:ReturnType<typeof cameraSwivel>|undefined;
 let indicators:T.MeshBasicMaterial|undefined;
 let answered:boolean|undefined;
 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  door=slidingDoor(model,1.78,'z');
  swivel=cameraSwivel(model);
  shine(model,'eye',2.2);
  model.traverse(o=>{
   if(o instanceof T.Mesh&&o.material.name==='glass'){
    // Let the tint disappear into space above the glazing rebate. A hard
    // top edge would project as a blue triangle over the stars from the drive.
    const g=o.geometry,c=g.getAttribute('color'),p=g.getAttribute('position');
    g.computeBoundingBox();
    const {min,max}=g.boundingBox!;
    const rgba=new T.BufferAttribute(new Float32Array(p.count*4),4);
    for(let i=0;i<p.count;i++){
     const fade=(max.y-p.getY(i))/(max.y-min.y);
     rgba.setXYZW(i,c.getX(i),c.getY(i),c.getZ(i),fade);
    }
    g.setAttribute('color',rgba);
    o.material.opacity=.104;
    o.userData.ragdollCollision=false;
   }
  });
  // A single shared set of lenses on the receiver, returns and passage.
  shine(model,'reply',1);
  model.getObjectByName('reply')?.traverse(o=>{
   if(o instanceof T.Mesh&&o.material.name==='glow'){
    indicators=o.material;
    o.material.color.setScalar(.018);
   }
  });
  answered=undefined;
 });

 return {
  root,state:'ready',ready,light:LIGHT,
  lamps:[
   {x:294/U,y:2.29,z:604/U,color:0xffc477,power:28,distance:4.7},
   {x:1127/U,y:2.7,z:500/U,color:0xb1e5ff,power:14,distance:5.6},
  ],
  sealedGates:{x:1141/U,z:564/U,yaw:Math.PI/2,halfWidth:55/U,depthScale:.46,timer:[1118/U,.027,500/U]},
  update({time,dt,incoming,reducedMotion,exitOpen,snapExit,cleared}){
   // The map clock stops at clearance. A room or quality change can also reset the shared washes.
   if(cleared!==answered||snapExit){
    setMapWashes(cleared?REPLY:LIGHT.washes);
    indicators?.color.setScalar(cleared?4.7:.018);
    answered=cleared;
   }
   const eyeMoved=swivel?.(reducedMotion?-.38:-.38+.27*Math.sin(time*.58),snapExit)??false;
   const doorMoved=door?.update(dt,exitOpen,snapExit)??false;
   glow.update(time,dt,incoming,reducedMotion);
   return doorMoved||eyeMoved;
  },
  dispose(){
   glow.dispose();
   const materials=new Set<T.Material>();
   root.traverse(o=>{
    if(o instanceof T.InstancedMesh)o.dispose();
    if(o instanceof T.Mesh){
     for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);
    }
   });
   materials.forEach(m=>m.dispose());
  },
 };
};
