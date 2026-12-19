import * as T from 'three';
import type {MapBuilder,MapLight} from './contract';
import {slidingDoor} from './door';
import {hatchGlow} from './hatches';
import {cameraSwivel,loadMapModel,shine} from './model';

const U=32;
const LIGHT:MapLight={
 ambient:{sky:0xa7b7da,ground:0x435169,intensity:.82},
 key:{color:0xc9e7ff,intensity:1.69,from:[-8,17,-11]},
 fill:{color:0xbac7ef,intensity:.77,from:[10,8,7]},
 rim:{color:0x99dbf0,intensity:.64,from:[0,8,-11]},
 actors:.96,outside:0x070b16,
 washes:[
  {x:752/U,z:439/U,width:1.15,depth:1.13,soft:3.26,color:0xffba70,strength:1.85},
  {x:986/U,z:97/U,width:6.7,depth:.65,soft:4.7,color:0x65e7d4,strength:1.31},
 ],
};

export const relayRacks:MapBuilder=plan=>{
 const root=new T.Group();
 root.name='map-'+plan.id;
 const glow=hatchGlow(plan.hatches);
 glow.mesh.userData.ragdollCollision=false;
 root.add(glow.mesh);
 let exit:ReturnType<typeof slidingDoor>|undefined;
 let swivel:ReturnType<typeof cameraSwivel>|undefined;
 let beacon:T.MeshBasicMaterial|undefined,shutterChanged=false;
 let cassette:T.Object3D,field:T.Object3D,spent:T.Object3D;
 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  exit=slidingDoor(model,1.78);
  swivel=cameraSwivel(model);
  shine(model,'eye',2.2);
  shine(model,'field',2.6);
  shine(model,'beacon',1);
  model.getObjectByName('beacon')?.traverse(o=>{
   if(o instanceof T.Mesh&&o.material.name==='glow')beacon=o.material;
  });

  cassette=model.getObjectByName('cassette')!;
  field=model.getObjectByName('field')!;
  spent=model.getObjectByName('spent')!;
  cassette.visible=field.visible=spent.visible=false;
  field.traverse(o=>{if(o instanceof T.Mesh)o.userData.ragdollCollision=false;});
 });

 return {
  root,state:'ready',ready,light:LIGHT,
  lamps:[
   {x:753/U,y:1.98,z:420/U,color:0xffc477,power:36,distance:4.2},
   {x:375/U,y:2.61,z:41/U,color:0x9de4ff,power:54,distance:6.14},
   {x:1307/U,y:2.35,z:562/U,color:0xffad59,power:49,distance:6.4},
   {x:277/U,y:.1,z:584/U,color:0xbce7ff,power:6,distance:3.6},
  ],
  updateShutter(frame){
   if(!cassette)return;
   if(cassette.visible!==!!frame||spent.visible!==!!frame?.broken)shutterChanged=true;
   if(!frame){cassette.visible=field.visible=spent.visible=false;return;}
   field.visible=!frame.broken;
   spent.visible=frame.broken;
   if(cassette.visible)return;
   cassette.visible=true;
   for(const part of [cassette,field,spent]){
    part.position.set((frame.x+frame.width/2)/U,0,(frame.y+frame.height/2)/U);
    part.updateMatrix();
    part.updateMatrixWorld(true);
   }
  },
  update({time,dt,incoming,reducedMotion,exitOpen,snapExit}){
   // One long acknowledgement every three seconds, even when the bank is dark.
   beacon?.color.setScalar(reducedMotion?2.1:.47+3.3*(.5+.5*Math.cos(time*2.1))**6);
   const pan=reducedMotion?-.38:-.38+.27*Math.sin(time*.58);
   const eyeMoved=swivel?.(pan,snapExit)??false;
   const doorMoved=exit?.update(dt,exitOpen,snapExit)??false;
   glow.update(time,dt,incoming,reducedMotion);
   const changed=shutterChanged||doorMoved||eyeMoved;
   shutterChanged=false;
   return changed;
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
