import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {MapPlan} from '../../game/maps/contract';
import type {MapBuilder} from './contract';
import {litByMap} from './light';
import {slidingDoor} from './door';
import {hatchGlow} from './hatches';
import {cameraSwivel,loadMapModel,shine} from './model';
import {cryoBypass} from './cryoBypass';

const U=32;

/** Only the removable plates receive this finish. The blue-green stain in the
 * baked colour marks the low points that retain a thin film between the treads. */
function treadPlate(){
 const material=litByMap(new T.MeshStandardMaterial({
  name:'pump-deck',vertexColors:true,roughness:.71,metalness:.18,
 }));
 material.userData.mapFinish=true;
 const compile=material.onBeforeCompile,key=material.customProgramCacheKey();
 material.customProgramCacheKey=()=>key+':coolant-tread';
 material.onBeforeCompile=(shader,renderer)=>{
  compile.call(material,shader,renderer);
  shader.vertexShader='varying vec2 vPlate;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   vPlate=(modelMatrix*vec4(transformed,1.)).xz;
  `);
  shader.fragmentShader=`
   varying vec2 vPlate;
   float scaleGrain(vec2 p){
    vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));
    v+=dot(v,v.yzx+33.33);
    return fract((v.x+v.y)*v.z);
   }
   float scalePatch(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(scaleGrain(i),scaleGrain(i+vec2(1,0)),f.x),
               mix(scaleGrain(i+vec2(0,1)),scaleGrain(i+1.),f.x),f.y);
   }
  `+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   float brush=scalePatch(vPlate*vec2(6.,26.));
   float scale=scalePatch(vPlate*3.8);
   float runoff=diffuseColor.g-diffuseColor.r+.047*(scale-.5)+.026*(brush-.5);
   float film=smoothstep(.082,.098,runoff);
   float salt=1.-smoothstep(.0,.009,abs(runoff-.076));
   // Alternating pressed diamonds, buffed nearly smooth along the walked crown.
   vec2 cell=vPlate*4.8;
   vec2 uv=fract(cell)-.5;
   float hand=mod(dot(floor(cell),vec2(1.)),2.)*2.-1.;
   vec2 lug=vec2(uv.x-hand*uv.y,uv.x+hand*uv.y);
   float aa=clamp(length(fwidth(cell)),.045,.22);
   float rib=abs(lug.x)+.26*abs(lug.y);
   float crown=1.-smoothstep(.14-aa,.14+aa,rib);
   float relief=(.27+.54*scale)*(1.-smoothstep(.17,.28,diffuseColor.r));
   diffuseColor.rgb*=.78+.23*brush+.19*scale+.32*relief*crown;
   diffuseColor.rgb+=vec3(.041,.032,.016)*salt;
   diffuseColor.rgb*=1.-.41*film;
   vec2 spill=(vPlate-vec2(1040.,539.)/32.)*vec2(1.14,.55);
   float green=1.-smoothstep(.35,2.52,length(spill)+.25*scale);
   vec2 rim=(vPlate-vec2(727.,1097.)/32.)*vec2(.91,.42);
   green+=1.-smoothstep(.1,1.8,length(rim)+.36*scale);
   diffuseColor.rgb+=vec3(.035,.225,.124)*film*green*(.3+.7*brush);
  `).replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   roughnessFactor=mix(.76,.28,film)+.06*(brush-.5);
  `).replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   float slope=relief*clamp(lug.x/aa,-1.,1.)*(1.-smoothstep(.09,.22+aa,rib));
   normal=normalize(normal+.24*slope*(viewMatrix[0].xyz-hand*viewMatrix[2].xyz));
  `);
 };
 return material;
}

/** The service lamps break up in the wake. One opaque surface, no reflection pass. */
function water(plan:MapPlan){
 const parts=plan.pits.map((pit,i)=>{
  const shape=new T.Shape(pit.map(p=>new T.Vector2(p.x/U,-p.y/U)));
  return new T.ShapeGeometry(shape).rotateX(-Math.PI/2).translate(0,-[1.25,2.4,1.8][i],0);
 });
 const phase={value:0};
 const material=new T.MeshBasicMaterial();
 material.customProgramCacheKey=()=>'coolant-wake-return';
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
   vec3 tint=vec3(.006,.024,.039)+vec3(.002,.007,.011)*(wake+.22*crest+.31*swell);
   // Localized cyan-teal refractive caustic webs (#08) across the submerged basin.
   vec2 cwA=vWell.xz*2.3+vec2(.18*swell,-.14*crosswake)+vec2(.22,-.17)*uWake;
   vec2 cwB=vWell.xz*3.1-vec2(.15*crosswake,.19*swell)-vec2(.19,.24)*uWake;
   float web=pow(clamp(.5+.5*sin(cwA.x*2.7+sin(cwA.y*2.3))*cos(cwB.y*2.9+sin(cwB.x*2.1)),0.,1.),3.8);
   tint+=vec3(.028,.165,.148)*web*(.55+.45*smoothstep(-.5,.6,wake));
   // Subtle Fresnel surface glint (#07/#09) from the overhead service lighting.
   vec3 wView=normalize(cameraPosition-vWell);
   float wFres=pow(1.-clamp(wView.y,0.,1.),2.8);
   tint+=vec3(.018,.058,.066)*wFres*(.65+.35*swell);
   tint+=vec3(.024,.175,.136)*sheen+vec3(.62,1.76,1.34)*line*sheen;
   tint+=vec3(.018,.042,.058)*line;
   if(vWell.y > -1.5){
    float copper=1.-smoothstep(.08,.75,abs(p.x-3.66+.23*crosswake+.11*crest));
    tint+=vec3(.28,.098,.032)*copper*(.14+line)*smoothstep(.3,2.8,p.y);
   }
   // The tail draws water down through the submerged throat. Keep the
   // centre pinned to the socket, even when motion is disabled.
   if(vWell.y < -1.5 && vWell.y > -2.){
    vec2 q=vWell.xz-vec2(887.,796.)/32.;
    float d=length(q);
    float eddy=sin(17.*d+uWake*2.+1.8*crosswake+1.4*swell);
    float foam=smoothstep(.31,1.22,crest+.38*crosswake)*smoothstep(.17,.95,eddy);
    float pull=1.-smoothstep(.34,1.52,d);
    float shade=1.-smoothstep(.12,.69,length(vec2(q.x-.15,.42*q.y+.10)));
    tint*=1.-.56*shade-.22*pull;
    tint+=vec3(.21,.56,.45)*pull*foam;
    tint+=vec3(.027,.092,.068)*pull*(.5+.5*eddy)*smoothstep(-.4,.7,wake);
   }else if(vWell.y < -2.){
    // The weighted pickup pulls a narrow, broken wake back into the hose.
    vec2 pickup=vWell.xz-vec2(357.7,552.8)/32.;
    float radius=length(pickup);
    float eddy=sin(21.*radius+uWake*2.7+.66*swell+.39*crosswake);
    float ring=(1.-smoothstep(.2,1.08,radius))*smoothstep(.35,1.,eddy);
    tint*=.55+.45*smoothstep(.15,.55,radius);
    tint+=vec3(.21,.57,.45)*ring*smoothstep(-.65,.91,crest+.4*crosswake);
    float churn=1.-smoothstep(.1,1.46,length(vec2(abs(p.x)-1.56,p.y-.51)));
    tint+=vec3(.09,.29,.26)*churn*(.11+smoothstep(.47,1.48,crest+.31*swell));
   }
   diffuseColor.rgb=tint;`);
 };
 const mesh=new T.Mesh(mergeGeometries(parts),material);
 parts.forEach(p=>p.dispose());
 mesh.name='water';
 // The opaque water hides the actor ink of bodies that have sunk below it.
 mesh.userData.containmentInkBlock=true;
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
 const washes=[
  {x:1016/U,z:529/U,width:3,depth:2,soft:3.65,color:0x9fffe1,strength:1.49},
  {x:476/U,z:452/U,width:3,depth:1.2,soft:3.5,color:0x99ffdf,strength:1.32},
 ];
 let bypass:ReturnType<typeof cryoBypass>|undefined;
 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  const plates=model.getObjectByName('tread');
  if(plates instanceof T.Mesh)plates.material=treadPlate();
  model.getObjectByName('sleeve')?.traverse(o=>{
   if(o instanceof T.Mesh&&o.material.name==='paint'){
    const resin=litByMap(new T.MeshStandardMaterial({name:'wet-resin',vertexColors:true,roughness:.31,metalness:.04}));
    resin.userData.mapFinish=true;
    o.material=resin;
   }
  });
  door=slidingDoor(model,62/U,'z');
  swivel=cameraSwivel(model);
  shine(model,'eye',2.2);
  shine(model,'lining',1.45);
  bypass=cryoBypass(model,washes);
  coupling=model.getObjectByName('coupling');
  for(const name of ['sleeve','lining','outboard']){
   model.getObjectByName(name)?.traverse(o=>{o.userData.ragdollCollision=false;});
  }
 });
 return {
  // Soft green return from flooded sumps with hard slats across the only dry crossing.
  deckLight:{
   beyond:0x84c6ff,
   shade:0x354b53,
   pools:[[424,615,329,353,0x20604b],[921,374,412,284,0x296961],[855,843,329,228,0x185745],[132,601,220,214,0x864723]],
   beams:[[1133,407,620,767,240,4,0x8db073]],
  },
  root,state:'ready',ready,
  light:{
   ambient:{sky:0xe5f4f3,ground:0x949eac,intensity:.8},
   key:{color:0xe4f6e8,intensity:1.55,from:[-8,16,-7]},
   fill:{color:0x96cad6,intensity:.78,from:[10,9,7]},
   rim:{color:0xf9dcbb,intensity:.62,from:[0,8,-11]},
   actors:.96,outside:0x0c1219,
   washes,
  },
  lamps:[
   {x:1040/U,y:.44,z:538/U,color:0x9affd1,power:5,distance:2.42},
   {x:18/U,y:2.2,z:535/U,color:0xa7dded,power:22,distance:3.47},
   {x:476/U,y:.64,z:456/U,color:0x98ffcb,power:7,distance:2.28},
   {x:789/U,y:2.25,z:31/U,color:0x90ffd9,power:24,distance:4.7},
  ],
  sealedGates:{x:18/U,z:plan.exit.y/U,yaw:Math.PI/2,halfWidth:60/U,depthScale:.46,timer:[54/U,.017,525/U]},
  update(frame){
   const {time,dt,reducedMotion,exitOpen,snapExit}=frame;
   const t=reducedMotion?0:time;
   const doorMoved=door?.update(dt,exitOpen,snapExit)??false;
   const bypassMoved=bypass?.update(frame)??false;
   const eyeMoved=swivel?.(.14*Math.sin(t*.66)+(bypass?.follow??0),snapExit)??false;
   const angle=t*1.72;
   const turning=!!coupling&&coupling.rotation.x!==angle;
   if(coupling&&turning){
    coupling.rotation.x=angle;
    coupling.updateMatrix();
    coupling.updateMatrixWorld(true);
   }
   wake.phase.value=t;
   glow.update(frame);
   return doorMoved||eyeMoved||turning||bypassMoved;
  },
  dispose(){
   bypass?.dispose();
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
