import * as T from 'three';
import type {MapBuilder} from './contract';
import {loadMapModel} from './model';
import {litByMap} from './light';
import {hatchGlow} from './hatches';
import {slidingDoor} from './door';
import {applySurfacePolygonOffset} from '../world/surfaceDepthLayers';
import {passengerTraces} from './passengerTraces';

const U=32,X=576/U,Z=432/U;
const spineZ=400/U;

function passengerDisplay(){
 const canvas=document.createElement('canvas');
 canvas.width=512;
 canvas.height=384;
 const ctx=canvas.getContext('2d')!;
 ctx.fillStyle='#061423';
 ctx.fillRect(0,0,512,384);
 ctx.textAlign='center';
 ctx.fillStyle='#eef9fe';
 ctx.font='700 82px "Barlow Condensed", sans-serif';
 ctx.fillText('PASSENGERS',256,78,492);
 ctx.letterSpacing='8px';
 ctx.fillText('ALIVE',260,161);
 ctx.letterSpacing='0px';
 ctx.fillStyle='#76f6ff';
 ctx.font='700 236px "Barlow Condensed", sans-serif';
 ctx.fillText('100%',256,353,494);
 const map=new T.CanvasTexture(canvas);
 map.colorSpace=T.SRGBColorSpace;
 const material=new T.MeshBasicMaterial({name:'passenger-display',map});
 applySurfacePolygonOffset(material,'recessedDisplay');
 const face=new T.Mesh(new T.PlaneGeometry(53/U,39/U),material);
 face.name='passenger-display';
 face.userData.ragdollCollision=false;
 face.rotation.x=-Math.PI/2;
 face.position.set(233/U,.815,330/U);
 return face;
}

/** The spun steel under the covers and the wider honed walking surface
 * reflect different parts of the same pulse. Coordinates are plan units. */
function inspectionDeck(pulse:T.IUniform<number>){
 const floor=litByMap(new T.MeshStandardMaterial({
  name:'inspection-deck',vertexColors:true,metalness:.18,roughness:.5,
 }));
 floor.userData.mapFinish=true;
 const compile=floor.onBeforeCompile,key=floor.customProgramCacheKey();
 floor.customProgramCacheKey=()=>key+':annulus-brush';
 floor.onBeforeCompile=(shader,renderer)=>{
  compile.call(floor,shader,renderer);
  shader.uniforms.annulusPulse=pulse;
  shader.vertexShader='varying vec2 vPlan;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   vPlan=(modelMatrix*vec4(transformed,1.)).xz*32.;
  `);
  shader.fragmentShader=`
   varying vec2 vPlan;
   uniform float annulusPulse;
   float stock(vec2 p) {
    vec3 n=fract(floor(p).xyx*vec3(.1031,.103,.0973));
    n+=dot(n,n.yzx+33.33);
    return fract((n.x+n.y)*n.z);
   }
   float spread(vec2 p,vec2 size){
    return 1.-smoothstep(.0,1.,length(p/size));
   }
  `+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 radial=vPlan-vec2(576.,432.);
   float radius=length(radial);
   float buff=stock(vPlan*.86)-.5;
   float milling=sin(radius*1.14+.26*buff);
   float land=smoothstep(169.,186.,radius)*(1.-smoothstep(230.,246.,radius));
   float toe=1.-smoothstep(5.,29.,abs(radius-264.));
   float glaze=.5+.5*dot(normalize(radial),normalize(vec2(-.49,-1.)));
   vec3 honed=mix(vec3(.74,.82,.96),vec3(1.43,1.51,1.65),land);
   honed*=1.-.39*toe+.055*buff+.031*milling;
   float sweep=spread(radial-vec2(-62.,-170.),vec2(209.,184.));
   float polish=spread(radial-vec2(-189.,113.),vec2(142.,157.));
   diffuseColor.rgb*=honed*(.88+.20*glaze+.21*polish);
   float brush=.115*buff+.049*milling;
   float finish=.585-.195*land-.08*polish+.085*buff;
   float spill=1.-smoothstep(144.,220.,radius);
   totalEmissiveRadiance+=vec3(.124,.075,.29)*spill*annulusPulse;
   totalEmissiveRadiance+=vec3(.09,.096,.156)*sweep*land;
   // Long reflections of the twin diffusers in the transfer table.
   vec2 gate=vec2(1040.-vPlan.x,abs(radial.y));
   float pool=spread(gate-vec2(0.,63.),vec2(155.,78.));
   float glint=spread(gate-vec2(35.,34.),vec2(84.,23.));
   float relay=spread(gate-vec2(214.,43.),vec2(145.,43.));
   totalEmissiveRadiance+=vec3(.19,.168,.37)*(pool+.49*glint+.42*relay*annulusPulse);
   finish-=.173*pool;
   float reader=spread(vPlan-vec2(232.,335.),vec2(219.,123.));
   totalEmissiveRadiance+=vec3(.014,.128,.16)*reader;
  `).replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   roughnessFactor=finish;
  `).replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   vec2 direction=normalize(radial);
   normal=normalize(normal+brush*(viewMatrix[0].xyz*direction.x+viewMatrix[2].xyz*direction.y));
  `);
 };
 return floor;
}

export const containmentAnnulus:MapBuilder=plan=>{
 const root=new T.Group();
 root.name='map-'+plan.id;
 const face=passengerDisplay();
 root.add(face);
 const washes=[
  {x:X,z:Z,width:3.55,depth:3.2,soft:3.85,color:0x906aff,strength:.61},
  {x:430/U,z:742/U,width:4.15,depth:1.75,soft:3.35,color:0xd9ceff,strength:1.76},
 ];
 let monitor:ReturnType<typeof passengerTraces>|undefined;
 const pulse={value:1};
 const flux:T.MeshBasicMaterial[]=[];
 let door:ReturnType<typeof slidingDoor>|undefined;
 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  door=slidingDoor(model,58/U,'z');
  for(const name of ['trim','exterior']){
   model.getObjectByName(name)?.traverse(o=>{o.userData.ragdollCollision=false;});
  }
  model.traverse(o=>{
   if(!(o instanceof T.Mesh))return;
   if(o.name==='walkway')o.material=inspectionDeck(pulse);
   if(o.name==='glasswork'){
    o.material.opacity=.52;
    o.material.roughness=.16;
    o.material.emissive.setRGB(.012,.028,.052);
    o.material.side=T.FrontSide;
   }
   if(o.name==='instrument'){
    // Keep the black backing and the white letters legible through this pane.
    const glass=litByMap(new T.MeshStandardMaterial({
     name:'reader-cover',vertexColors:true,roughness:.14,transparent:true,
     opacity:.058,depthWrite:false,
    }));
    o.material=glass;
    o.userData.ragdollCollision=false;
   }
   if(o instanceof T.InstancedMesh)o.userData.ragdollCollision=false;
   if(o.material.name!=='glow')return;
   o.userData.ragdollCollision=false;
   const band=/^flux-(\d)$/.exec(o.name);
   if(band){
    const material=o.material.clone();
    flux[Number(band[1])]=material;
    o.material=material;
   }
  });
  monitor=passengerTraces(model,face,washes);
 });
 const glow=hatchGlow(plan.hatches);
 glow.mesh.userData.ragdollCollision=false;
 root.add(glow.mesh);
 return {
  // The shield reflects across the inside lane. The berth repeater stands in a cooler pool.
  deckLight:{
   beyond:0xffcf9f,
   shade:0x444662,
   pools:[[572,451,403,402,0x7546a9],[228,319,197,222,0x377781],[955,439,155,201,0x967050],[586,245,325,158,0x5683a6]],
  },
  root,state:'ready',ready,
  light:{
   ambient:{sky:0xe9efff,ground:0x9588a6,intensity:.83},
   key:{color:0xfff0d7,intensity:1.88,from:[-8,16,9]},
   fill:{color:0xacc5eb,intensity:.69,from:[10,8,6]},
   rim:{color:0xc2b1ff,intensity:1.07,from:[0,8,-11]},
   actors:.98,outside:0x0d1523,
   washes,
  },
  lamps:[
   {x:X,y:-1.38,z:spineZ+.34,color:0x8556ff,power:24,distance:3.6},
   {x:X,y:-2.72,z:spineZ+.38,color:0x9561ff,power:21,distance:3.3},
   {x:1034/U,y:1.42,z:367/U,color:0xddd2ff,power:23,distance:3.35},
   {x:1034/U,y:1.42,z:497/U,color:0xddd2ff,power:23,distance:3.35},
  ],
  sealedGates:{x:1041/U,z:Z,yaw:Math.PI/2,halfWidth:56/U,depthScale:.25,timer:[996/U,.047,361/U]},
  update(frame){
   const {time,dt,reducedMotion,exitOpen,snapExit}=frame;
   monitor?.update(frame);
   glow.update(frame);
   for(let i=0;i<flux.length;i++){
    const wave=reducedMotion?0:Math.sin(time*1.05-i*1.38);
    if(i===1)pulse.value=1+.39*wave;
    flux[i].color.setScalar(2.3+1.06*wave);
   }
   return door?.update(dt,exitOpen,snapExit)??false;
  },
  dispose(){
   glow.dispose();
   face.material.map?.dispose();
   const materials=new Set<T.Material>();
   root.traverse(o=>{
    if(o instanceof T.InstancedMesh)o.dispose();
    if(o instanceof T.Mesh)materials.add(o.material);
   });
   materials.forEach(m=>m.dispose());
  },
 };
};
