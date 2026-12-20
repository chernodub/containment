import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {MapPlan} from '../../game/maps/contract';
import type {MapBuilder} from './contract';
import {slidingDoor} from './door';
import {hatchGlow} from './hatches';
import {cameraSwivel,loadMapModel,shine} from './model';

const U=32;

/** The service lamps break up in the wake. One opaque surface, no reflection pass. */
function water(plan:MapPlan){
 const parts=plan.pits.map((pit,i)=>{
  const shape=new T.Shape(pit.map(p=>new T.Vector2(p.x/U,-p.y/U)));
  return new T.ShapeGeometry(shape).rotateX(-Math.PI/2).translate(0,-[1.25,2.4,1.8][i],0);
 });
 const phase={value:0};
 const material=new T.MeshBasicMaterial();
 material.customProgramCacheKey=()=>'coolant-wake';
 material.onBeforeCompile=shader=>{
  shader.uniforms.uWake=phase;
  shader.vertexShader='varying vec3 vWell;\n'+shader.vertexShader.replace(
   '#include <begin_vertex>','#include <begin_vertex>\n vWell=position;');
  shader.fragmentShader='varying vec3 vWell;\nuniform float uWake;\n'+shader.fragmentShader.replace(
   '#include <color_fragment>',`
   vec2 source=vWell.y < -2.0 ? vec2(476.,452.) : (vWell.y < -1.5 ? vec2(806.,742.) : vec2(850.,256.));
   vec2 p=vWell.xz-source/32.;
   float swell=sin(2.7*p.x+1.6*p.y+.45*uWake)+.65*cos(3.9*p.y-1.4*p.x-.72*uWake);
   float crosswake=sin(4.3*p.x+4.*p.y+uWake*.7+swell)+.52*sin(8.*p.x-3.*p.y-uWake);
   float wave=p.y+.065*swell+.026*crosswake;
   float crest=sin(23.*wave+.98*crosswake-uWake*1.3)+.58*sin(41.*wave-1.7*crosswake+uWake*.88);
   float wake=sin(9.*wave+crosswake-uWake*.8);
   float strip=abs(p.x+.34*crosswake+.23*crest);
   float sheen=(1.-smoothstep(.10,1.37,strip))*exp(-.56*p.y);
   float line=smoothstep(.92,1.36,crest)*smoothstep(-.76,.51,wake);
   vec3 tint=vec3(.006,.023,.037)+vec3(.002,.007,.011)*(wake+.22*crest+.31*swell);
   tint+=vec3(.021,.162,.126)*sheen+vec3(.57,1.68,1.27)*line*sheen;
   tint+=vec3(.016,.038,.053)*line;
   if(vWell.y > -1.5){
    float copper=1.-smoothstep(.08,.75,abs(p.x-3.66+.23*crosswake+.11*crest));
    tint+=vec3(.24,.083,.026)*copper*(.11+line)*smoothstep(.3,2.8,p.y);
   }
   diffuseColor.rgb=tint;`);
 };
 const mesh=new T.Mesh(mergeGeometries(parts),material);
 parts.forEach(p=>p.dispose());
 mesh.name='water';
 mesh.userData.ragdollCollision=false;
 return {mesh,phase};
}

export const coolantPlant:MapBuilder=plan=>{
 const root=new T.Group();
 root.name='map-'+plan.id;
 const glow=hatchGlow(plan.hatches),wake=water(plan);
 glow.mesh.userData.ragdollCollision=false;
 root.add(glow.mesh,wake.mesh);
 let door:ReturnType<typeof slidingDoor>|undefined;
 let swivel:ReturnType<typeof cameraSwivel>|undefined;
 let coupling:T.Object3D|undefined;
 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  door=slidingDoor(model,62/U,'z');
  swivel=cameraSwivel(model);
  shine(model,'eye',2.2);
  shine(model,'lining',1.45);
  coupling=model.getObjectByName('coupling');
  for(const name of ['sleeve','lining','outboard']){
   model.getObjectByName(name)?.traverse(o=>{o.userData.ragdollCollision=false;});
  }
 });
 return {
  root,state:'ready',ready,
  light:{
   ambient:{sky:0xe5f4f3,ground:0x949eac,intensity:.8},
   key:{color:0xe4f6e8,intensity:1.55,from:[-8,16,-7]},
   fill:{color:0x96cad6,intensity:.78,from:[10,9,7]},
   rim:{color:0xf9dcbb,intensity:.62,from:[0,8,-11]},
   actors:.96,outside:0x0c1219,
   washes:[
    {x:1016/U,z:529/U,width:3,depth:2,soft:3.65,color:0x9fffe1,strength:1.49},
    {x:476/U,z:452/U,width:3,depth:1.2,soft:3.5,color:0x99ffdf,strength:1.32},
   ],
  },
  lamps:[
   {x:1040/U,y:.44,z:538/U,color:0x9affd1,power:5,distance:2.42},
   {x:18/U,y:2.2,z:535/U,color:0xa7dded,power:22,distance:3.47},
   {x:476/U,y:.64,z:456/U,color:0x98ffcb,power:7,distance:2.28},
   {x:789/U,y:2.25,z:31/U,color:0x90ffd9,power:24,distance:4.7},
  ],
  sealedGates:{x:18/U,z:plan.exit.y/U,yaw:Math.PI/2,halfWidth:60/U,depthScale:.46,timer:[54/U,.017,525/U]},
  update({time,dt,incoming,reducedMotion,exitOpen,snapExit}){
   const t=reducedMotion?0:time;
   const doorMoved=door?.update(dt,exitOpen,snapExit)??false;
   const eyeMoved=swivel?.(.14*Math.sin(t*.66),snapExit)??false;
   const angle=t*1.72;
   const turning=!!coupling&&coupling.rotation.x!==angle;
   if(coupling&&turning){
    coupling.rotation.x=angle;
    coupling.updateMatrix();
    coupling.updateMatrixWorld(true);
   }
   wake.phase.value=t;
   glow.update(time,dt,incoming,reducedMotion);
   return doorMoved||eyeMoved||turning;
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
