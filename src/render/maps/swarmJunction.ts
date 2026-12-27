import * as T from 'three';
import type {MapBuilder} from './contract';
import {litByMap} from './light';
import {loadMapModel} from './model';
import {slidingDoor} from './door';
import {hatchGlow} from './hatches';
import {tramPressure} from './tramPressure';

const U=32;

/** Cast mineral floor and replaceable traction inserts. All marks use deck
 * coordinates, including the paired scars that arc away from the rent. */
function platform(swell:T.IUniform<number>){
 const floor=litByMap(new T.MeshStandardMaterial({
  name:'platform',vertexColors:true,roughness:.7,metalness:.13,
 }));
 floor.userData.mapFinish=true;
 const compile=floor.onBeforeCompile,key=floor.customProgramCacheKey();
 floor.customProgramCacheKey=()=>key+':junction-platform';
 floor.onBeforeCompile=(shader,renderer)=>{
  compile.call(floor,shader,renderer);
  shader.uniforms.swell=swell;
  shader.vertexShader='varying vec3 vPlatform;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   vPlatform=(modelMatrix*vec4(transformed,1.)).xzy*vec3(32.,32.,1.);
  `);
  shader.fragmentShader=`
   uniform float swell;
   varying vec3 vPlatform;
   float chip(vec2 p){
    vec3 n=fract(p.xyx*vec3(.1031,.1030,.0973));
    n+=dot(n,n.yzx+33.33);
    return fract((n.x+n.y)*n.z);
   }
   float grain(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(chip(i),chip(i+vec2(1.,0.)),f.x),
               mix(chip(i+vec2(0.,1.)),chip(i+1.),f.x),f.y);
   }
   float deposit(vec2 centre,vec2 span){
    return length((vPlatform.xy-centre)/span);
   }
  `+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 p=vPlatform.xy;
   float grit=grain(p*.72),stone=grain(p*.154),veil=grain(p*.038);
   float erosion=.47*(veil-.5)+.115*(stone-.5)+.035*(grit-.5);
   float chips=smoothstep(.72,.93,grit);
   // The edge of the old boarding apron and the cooler field vestibule.
   vec2 track=mat2(.94868,.31623,-.31623,.94868)*(p-vec2(296.,380.));
   float apron=1.-smoothstep(127.,152.,track.y+erosion*21.);
   apron*=smoothstep(-128.,-96.,track.x)*(1.-smoothstep(179.,248.,track.x));
   float insert=step(.005,vPlatform.z);
   float grooves=abs(fract((p.x+.54*p.y)/4.8)-.5);
   float relief=(1.-smoothstep(.06,.24,grooves))*insert;
   float aggregate=.72+.205*grit+.112*stone+.184*veil+.126*chips;
   diffuseColor.rgb*=aggregate*(1.-.24*relief);
   diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.34,1.08,.82),apron*(1.-insert));
   vec2 vestibule=p-vec2(900.,12.);
   float mat=1.-smoothstep(138.,143.,length(vestibule)+erosion*3.);
   diffuseColor.rgb*=mix(vec3(1.),vec3(.68,.77,.96),mat);
   // Two wheels turned around the grip. The inner tyre slewed sideways
   // through resin and then tracked it back towards the foot of the car.
   vec2 radial=p-vec2(974.,394.);
   float radius=length(radial);
   float arc=radius-244.+1.8*erosion;
   float swept=smoothstep(332.,485.,p.y+32.*veil)*(1.-smoothstep(814.,1010.,p.x+85.*erosion));
   float roller=abs(abs(arc)-22.);
   float drag=grain(vec2(radius*.66,(p.x-p.y)*.037));
   swept*=smoothstep(.13,.41,veil+erosion+.11*drag);
   float trackWear=(1.-smoothstep(3.,11.,roller+erosion*6.))*swept;
   float cut=trackWear*smoothstep(.62,.85,drag+.21*grit);
   float wipe=1.-smoothstep(19.,88.,abs(arc+7.));
   float press=wipe*swept*(.23+.6*drag+.21*stone);
   diffuseColor.rgb*=1.-.32*trackWear-.19*press;
   diffuseColor.rgb+=vec3(.10,.091,.065)*cut;
   float wax=min(min(deposit(vec2(933,428),vec2(143,123)),deposit(vec2(850,378),vec2(111,51))),
                 min(deposit(vec2(489,386),vec2(114,72)),deposit(vec2(429,685),vec2(137,90))));
   wax=min(wax,min(deposit(vec2(708,78),vec2(88,64)),deposit(vec2(1101,102),vec2(116,71))));
   wax=min(wax,deposit(vec2(1268,452),vec2(72,174)));
   float damp=min(deposit(vec2(1011,477),vec2(135,135)),deposit(vec2(561,396),vec2(98,87)));
   float wet=1.-smoothstep(.61,1.07,damp+erosion);
   float rim=1.-smoothstep(.015,.14,abs(wax+erosion-.87));
   float skin=1.-smoothstep(.48,1.04,wax+erosion);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.041,.062,.072)*aggregate,.75*wet);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.077,.032,.039)*aggregate,.85*skin);
   diffuseColor.rgb+=vec3(.089,.043,.018)*(.26*rim+skin*stone);
   // Light leaking through the thin edge, strongest near exposed folds.
   float lining=min(min(deposit(vec2(486,372),vec2(92,78)),deposit(vec2(948,453),vec2(117,105))),
                    min(deposit(vec2(1113,108),vec2(99,68)),deposit(vec2(719,89),vec2(78,61))));
   totalEmissiveRadiance+=vec3(.076,.03,.004)*swell*(1.-smoothstep(.13,1.,lining));
  `).replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   roughnessFactor=clamp(.79-.14*grit-.49*wet-.31*skin-.26*press-.16*cut,.19,.82);
  `).replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   float profile=relief*clamp((fract((p.x+.54*p.y)/4.8)-.5)*7.,-1.,1.);
   normal=normalize(normal+(viewMatrix[0].xyz+.54*viewMatrix[2].xyz)*(.36*profile+.1*(grit-.5)));
  `);
 };
 return floor;
}

export const swarmJunction:MapBuilder=plan=>{
 const root=new T.Group();
 root.name='map-'+plan.id;
 let door:ReturnType<typeof slidingDoor>|undefined;
 const cores:T.MeshBasicMaterial[]=[];
 const swell={value:.5};
 const washes=[
  {x:298/U,z:373/U,width:2.1,depth:2.4,soft:2.6,color:0xffdfa1,strength:.96},
  {x:900/U,z:10/U,width:3.4,depth:2.6,soft:2.4,color:0xb8a2ff,strength:1.23},
 ];
 let pressure:ReturnType<typeof tramPressure>|undefined;
 const lining=litByMap(new T.MeshStandardMaterial({
  name:'wet-lining',vertexColors:true,roughness:.235,metalness:.045,
 }));
 lining.userData.mapFinish=true;
 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  door=slidingDoor(model,58/U);
  model.getObjectByName('lining')?.traverse(o=>{o.userData.ragdollCollision=false;});
  const apron=model.getObjectByName('aggregate'),membrane=model.getObjectByName('membrane');
  const treads=model.getObjectByName('treads');
  if(apron instanceof T.Mesh&&treads instanceof T.Mesh){
   apron.material=treads.material=platform(swell);
   treads.userData.ragdollCollision=false;
  }
  if(membrane instanceof T.Mesh)membrane.material=lining;
  for(const name of ['throat','return-vein','outer-vein']){
   model.getObjectByName(name)?.traverse(o=>{
    if(o instanceof T.Mesh&&o.material.name==='glow'){
     // The east seam continues down the pit liner. Only the solid root carries weight.
     o.userData.ragdollCollision=false;
     o.material=o.material.clone();
     cores.push(o.material);
    }
   });
  }
  pressure=tramPressure(model,washes,lining,cores,swell);
 });
 const glow=hatchGlow(plan.hatches);
 glow.mesh.userData.ragdollCollision=false;
 root.add(glow.mesh);
 return {
  // Warm tram windows rake the boarding edge. Cold light returns from the split tendon.
  deckLight:{
   beyond:0xbb9bff,
   shade:0x514054,
   pools:[[385,440,378,248,0x9a3e22,-.33],[1008,476,278,314,0x236954],[877,131,231,236,0x6b5488],[377,752,284,197,0x612439]],
   beams:[[326,375,534,793,269,4,0xc7662c]],
  },
  root,state:'ready',ready,
  light:{
   ambient:{sky:0xd3e6ee,ground:0x876482,intensity:.74},
   key:{color:0xffedda,intensity:1.67,from:[-10,15,8]},
   fill:{color:0x8dd3c6,intensity:.75,from:[10,9,7]},
   rim:{color:0xef9ac6,intensity:.86,from:[0,8,-11]},
   actors:.98,outside:0x0d1523,
   washes,
  },
  lamps:[
   {x:15.36,y:2.6,z:11.78,color:0xffaa52,power:30,distance:4.08},
   {x:29.73,y:2.1,z:13.33,color:0xff8a54,power:22,distance:3.31},
   {x:839/U,y:2.95,z:38/U,color:0xd3cafe,power:14,distance:4.63},
   {x:11.14,y:1.68,z:12.29,color:0xffce84,power:16,distance:2.65},
  ],
  sealedGates:{x:900/U,z:40/U,yaw:0,halfWidth:56/U,depthScale:.25,timer:[972/U,.017,75/U]},
  update(frame){
   const {dt,exitOpen,snapExit}=frame;
   glow.update(frame);
   const moved=pressure?.update(frame)??false;
   return (door?.update(dt,exitOpen,snapExit)??false)||moved;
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
