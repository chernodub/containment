import * as T from 'three';
import {getStaticColliderParts,setStaticColliderParts} from '../StaticColliderParts';
import type {MapBuilder} from './contract';
import {slidingDoor} from './door';
import {hatchGlow} from './hatches';
import {cameraSwivel,loadMapModel,shine} from './model';

const U=32;

// The paired faces must add only a little tint to the actor. A stronger, narrow
// reflection carries the outline through the actor without masking the warning.
function sealGlass(model:T.Group){
 // Transparent surfaces are skipped by the ragdoll pass. Let the stationary
 // steel sill borrow the closed pane in its own (quantized) mesh space.
 const sill=model.getObjectByName('static')?.getObjectsByProperty('isMesh',true)
  .find((o):o is T.Mesh=>o instanceof T.Mesh&&o.material.name==='metal');
 for(const [name,opacity] of [['glazing',.052],['glints',.29]] as const){
  model.getObjectByName(name)?.traverse(o=>{
   if(!(o instanceof T.Mesh)||o.material.name!=='glass')return;
   const source=o.material as T.MeshStandardMaterial;
   if(name==='glints'){
    // Both groups share the one glass material in the packed file.
    o.material=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity,depthWrite:false});
   }else{
    source.opacity=opacity;
    source.roughness=.38;
    if(sill){
     const parts=getStaticColliderParts(sill)??[{geometry:sill.geometry,matrix:new T.Matrix4(),name:sill.name}];
     const matrix=sill.matrixWorld.clone().invert().multiply(o.matrixWorld);
     setStaticColliderParts(sill,[...parts,{geometry:o.geometry,matrix,name:o.name}]);
    }
   }
   o.userData.ragdollCollision=false;
   o.receiveShadow=false;
  });
 }
}

export const diagnosticGallery:MapBuilder=plan=>{
 const root=new T.Group();
 root.name='map-'+plan.id;
 const glow=hatchGlow(plan.hatches);
 glow.mesh.userData.ragdollCollision=false;
 root.add(glow.mesh);
 let door:ReturnType<typeof slidingDoor>|undefined;
 let swivel:ReturnType<typeof cameraSwivel>|undefined;
 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  door=slidingDoor(model,1.82);
  swivel=cameraSwivel(model);
  shine(model,'eye',2.2);
  sealGlass(model);
 });
 return {
  root,state:'ready',ready,
  light:{
   ambient:{sky:0xbad8e9,ground:0x536069,intensity:.86},
   key:{color:0xe1f0ff,intensity:1.55,from:[-8,17,-8]},
   fill:{color:0xb5cddd,intensity:.88,from:[10,8,7]},
   rim:{color:0xb7e6ea,intensity:.6,from:[0,8,-11]},
   actors:.96,outside:0x09131f,
   washes:[
    {x:287/U,z:410/U,width:4.7,depth:.8,soft:3.34,color:0x7fdef2,strength:1.38},
    {x:810/U,z:60/U,width:3.1,depth:2.6,soft:4.1,color:0xbbefff,strength:1.35},
   ],
  },
  lamps:[
   {x:293/U,y:2.1,z:414/U,color:0x71edff,power:49,distance:3.34},
   {x:24.0025,y:2.49,z:-.2375,color:0xaadfff,power:41,distance:3.95},
  ],
  update({time,dt,incoming,reducedMotion,exitOpen,snapExit}){
   const eyeMoved=swivel?.(reducedMotion?0:.14*Math.sin(time*.66),snapExit)??false;
   const doorMoved=door?.update(dt,exitOpen,snapExit)??false;
   glow.update(time,dt,incoming,reducedMotion);
   return doorMoved||eyeMoved;
  },
  dispose(){
   glow.dispose();
   const materials=new Set<T.Material>();
   root.traverse(o=>{
    if(o instanceof T.InstancedMesh)o.dispose();
    if(o instanceof T.Mesh)materials.add(o.material);
   });
   materials.forEach(m=>m.dispose());
  },
 };
};
