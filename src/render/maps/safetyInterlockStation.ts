import * as T from 'three';
import type {MapBuilder} from './contract';
import {slidingDoor} from './door';
import {hatchGlow} from './hatches';
import {cameraSwivel,loadMapModel,shine} from './model';
import {litByMap} from './light';

const U=32;

// Only the lift-out deck castings and the oilcloth in the archive carry
// this grain. The wear along the walking routes is baked into the model.
function floorFinish(){
 const floor=litByMap(new T.MeshStandardMaterial({
  name:'archive-floor',vertexColors:true,metalness:.12,roughness:.7,
 }));
 floor.userData.mapFinish=true;
 const compile=floor.onBeforeCompile,key=floor.customProgramCacheKey();
 floor.onBeforeCompile=(shader,renderer)=>{
  compile.call(floor,shader,renderer);
  shader.vertexShader='varying vec2 deckPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   deckPoint=(modelMatrix*vec4(transformed,1.)).xz;
  `);
  shader.fragmentShader=`
   varying vec2 deckPoint;
   float fibre(vec2 p){
    vec3 n=fract(p.xyx*vec3(.1031,.1030,.0973));
    n+=dot(n,n.yzx+33.33);
    return fract((n.x+n.y)*n.z);
   }
   float tooth(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(fibre(i),fibre(i+vec2(1,0)),f.x),
               mix(fibre(i+vec2(0,1)),fibre(i+1.),f.x),f.y);
   }
  `+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 station=deckPoint*32.;
   float buff=tooth(deckPoint*2.7);
   float scuff=tooth(deckPoint*vec2(5.,29.));
   float grain=.74+.15*buff+.25*tooth(deckPoint*19.)+.107*scuff;
   if(all(lessThan(abs(station-vec2(703.,463.5)),vec2(199.,161.5)))){
    // The shallow diamond emboss wears smooth at the standing positions.
    vec2 lattice=mat2(1.,1.,-1.,1.)*deckPoint*3.1;
    vec2 rib=abs(fract(lattice)-.5);
    float ridge=smoothstep(.33,.465,max(rib.x,rib.y));
    grain*=1.04-.28*ridge*(1.-smoothstep(.10,.24,diffuseColor.r));
   }else{
    grain+=.23*smoothstep(.75,.95,scuff)*buff;
   }
   diffuseColor.rgb*=grain;
  `).replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   roughnessFactor-=.23*smoothstep(.10,.27,diffuseColor.r);
  `);
 };
 floor.customProgramCacheKey=()=>key+':archive-floor';
 return floor;
}

export const safetyInterlockStation:MapBuilder=plan=>{
 const root=new T.Group();
 root.name='map-'+plan.id;
 const x=24,{y}=plan.exit;
 const glow=hatchGlow(plan.hatches);
 glow.mesh.userData.ragdollCollision=false;
 root.add(glow.mesh);
 let door:ReturnType<typeof slidingDoor>|undefined;
 let swivel:ReturnType<typeof cameraSwivel>|undefined;
 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  const floor=model.getObjectByName('archive-deck');
  if(floor instanceof T.Mesh)floor.material=floorFinish();
  door=slidingDoor(model,62/U,'z');
  swivel=cameraSwivel(model);
  shine(model,'eye',2.2);
  shine(model,'inspection',2.45);
 });
 return {
  root,state:'ready',ready,
  light:{
   ambient:{sky:0xe9f3dc,ground:0x705343,intensity:.64},
   key:{color:0xffe6bf,intensity:1.62,from:[-11,14,-12]},
   fill:{color:0x94cabb,intensity:.72,from:[10,8,7]},
   rim:{color:0xc2dedc,intensity:.57,from:[0,8,-11]},
   actors:.96,outside:0x100e13,
   washes:[
    {x:808/U,z:681/U,width:2.4,depth:2.3,soft:4.45,color:0xffb565,strength:1.85},
    {x:19/U,z:410/U,width:1.5,depth:3.5,soft:4.7,color:0x84d8e3,strength:1.05},
   ],
  },
  // The relay is inland. The temporary shutter rides just inside the hull track.
  sealedGates:{x:(x-5.5)/U,z:y/U,yaw:Math.PI/2,halfWidth:58/U,depthScale:.46,timer:[(x+26)/U,.017,(y-63)/U]},
  lamps:[
   {x:803/U,y:2.34,z:636/U,color:0xffcf81,power:17,distance:3.65},
   {x:-18/U,y:2.08,z:377/U,color:0x91defa,power:26,distance:4},
   {x:734/U,y:1.63,z:35/U,color:0xffd49a,power:5,distance:2.55},
   {x:524/U,y:1.61,z:573/U,color:0x80e8bf,power:2,distance:2.48},
  ],
  update({time,dt,incoming,reducedMotion,exitOpen,snapExit}){
   const doorMoved=door?.update(dt,exitOpen,snapExit)??false;
   const eyeMoved=swivel?.(reducedMotion?0:.14*Math.sin(time*.66),snapExit)??false;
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
