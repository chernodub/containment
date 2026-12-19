import * as T from 'three';
import type {MapBuilder,MapLight} from './contract';
import {slidingDoor} from './door';
import {hatchGlow} from './hatches';
import {loadMapModel,shine} from './model';

const U=32;
const LIGHT:MapLight={
 ambient:{sky:0xa7b7da,ground:0x435169,intensity:.92},
 key:{color:0xc9e7ff,intensity:1.88,from:[-8,17,-11]},
 fill:{color:0xbac7ef,intensity:.65,from:[10,8,7]},
 rim:{color:0x99dbf0,intensity:.64,from:[0,8,-11]},
 actors:.96,outside:0x070b16,
 washes:[
  {x:752/U,z:439/U,width:1.15,depth:.87,soft:2.2,color:0xffba70,strength:1.85},
  {x:986/U,z:97/U,width:6.7,depth:.65,soft:3.3,color:0x65e7d4,strength:.85},
 ],
};

export const relayRacks:MapBuilder=plan=>{
 const root=new T.Group();
 root.name='map-'+plan.id;
 const glow=hatchGlow(plan.hatches);
 glow.mesh.userData.ragdollCollision=false;
 root.add(glow.mesh);
 let exit:ReturnType<typeof slidingDoor>|undefined;
 let eye:T.Object3D|undefined,beacon:T.MeshBasicMaterial|undefined;
 let cassette:T.Object3D,field:T.Object3D,spent:T.Object3D;
 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  exit=slidingDoor(model,1.78);
  eye=model.getObjectByName('eye');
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
   {x:375/U,y:2.8,z:32/U,color:0x9de4ff,power:29,distance:4.8},
   {x:1307/U,y:2.35,z:562/U,color:0xffad59,power:28,distance:5.7},
   {x:944/U,y:1.66,z:106/U,color:0x83ffde,power:9,distance:3.2},
  ],
  updateShutter(frame){
   if(!cassette)return;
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
   if(eye){
    const pan=reducedMotion?-.38:-.38+.27*Math.sin(time*.58);
    if(eye.rotation.y!==pan){
     eye.rotation.y=pan;
     eye.updateMatrix();
     eye.updateMatrixWorld(true);
    }
   }
   exit?.update(dt,exitOpen,snapExit);
   glow.update(time,dt,incoming,reducedMotion);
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
