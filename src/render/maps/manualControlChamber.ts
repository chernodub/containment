import * as T from 'three';
import type {MapBuilder} from './contract';
import {litByMap} from './light';
import {loadMapModel} from './model';
import {slidingDoor} from './door';
import {hatchGlow} from './hatches';

const U=32;

/** The removable tread rubber is polished in a fan about the swivel.
 * The plated walk has a much longer grain. Both are anchored to the deck. */
function walkingFinish(rubber:boolean){
 const m=litByMap(new T.MeshStandardMaterial({
  name:rubber?'heel-pad':'satin-deck',vertexColors:true,
  roughness:rubber?.84:.58,metalness:rubber?0:.19,
 }));
 m.userData.mapFinish=true;
 const compile=m.onBeforeCompile,key=m.customProgramCacheKey();
 m.customProgramCacheKey=()=>key+(rubber?':manual-pad':':manual-deck');
 m.onBeforeCompile=(shader,renderer)=>{
  compile.call(m,shader,renderer);
  shader.vertexShader='varying vec2 plan;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   plan=(modelMatrix*vec4(transformed,1.)).xz*32.;
  `);
  shader.fragmentShader=`
   varying vec2 plan;
   float chip(vec2 p){
    vec3 n=fract(floor(p).xyx*vec3(.1031,.103,.0973));
    n+=dot(n,n.yzx+33.33);
    return fract((n.x+n.y)*n.z)-.5;
   }
   float trace(vec2 delta,float r,vec2 end,float width){
    float d=abs(length(delta)-r);
    return (1.-smoothstep(.15,width,d))*(1.-smoothstep(.0,19.,distance(delta,end)));
   }
   float spread(vec2 p,vec2 size){return 1.-smoothstep(.0,1.,length(p/size));}
  `+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   float tooth=chip(plan*.91);
   float buff;
   ${rubber?`
    vec2 heel=plan-vec2(341.,395.);
    vec2 h=heel+vec2(.52*tooth,.15*tooth);
    float swipe=trace(h,31.,vec2(-29.,10.),1.8)+trace(h,28.,vec2(-25.,13.),.94)
      +trace(h-vec2(-2.,4.),36.,vec2(-19.,31.),1.45)
      +trace(h+vec2(4.,2.),26.,vec2(-3.,26.),1.9)
      +trace(h-vec2(3.,1.),42.,vec2(-41.,7.),1.2);
    float pressure=spread(heel+vec2(32.,-4.),vec2(12.,18.));
    pressure+=spread(heel+vec2(13.,-24.),vec2(9.,17.));
    float tread=sin(plan.x*2.35)*sin(plan.y*2.35);
    buff=clamp(swipe*(.67+.79*chip(plan*.23))+.34*pressure,0.,1.);
    diffuseColor.rgb*=1.+.21*tooth+.12*tread*(1.-buff);
    diffuseColor.rgb+=vec3(.103,.086,.055)*buff;
    float seat=spread(heel-vec2(6.,7.),vec2(29.,26.));
    float base=spread(vec2(max(0.,abs(plan.x-360.)-84.),plan.y-379.),vec2(25.,15.));
    diffuseColor.rgb*=1.-.72*max(seat,base);
   `:`
    vec2 roll=plan.y>480.?plan.yx:plan;
    float brush=chip(roll*vec2(.073,.86));
    vec2 gate=vec2(abs(plan.x-532.)-65.,plan.y-42.);
    vec2 entry=vec2(abs(plan.y-376.)-65.,plan.x-26.);
    float jamb=spread(gate,vec2(52.,128.))+spread(entry,vec2(52.,128.));
    float pool=spread(gate-vec2(0.,36.),vec2(19.,94.));
    float track=spread(plan-vec2(532.,167.),vec2(59.,151.));
    track+=spread(plan-vec2(169.,375.),vec2(195.,55.));
    float relay=spread(plan-vec2(747.,375.),vec2(122.,178.));
    buff=.43*track+.58*jamb+.24*relay;
    diffuseColor.rgb*=.94+.102*tooth+.115*brush+.13*buff;
    totalEmissiveRadiance+=vec3(.095,.088,.175)*(jamb+.39*pool);
    float bleed=spread(plan-vec2(757.,118.),vec2(71.,95.));
    float brass=spread(plan-vec2(343.,96.),vec2(56.,84.));
    float terminal=spread(plan-vec2(910.,378.),vec2(103.,73.));
    totalEmissiveRadiance+=vec3(.017,.041,.092)*relay+vec3(.039,.083,.15)*(bleed+terminal)
     +vec3(.084,.057,.027)*brass;
   `}
  `).replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   roughnessFactor+=.09*tooth-${rubber?'.39':'.21'}*buff;
  `);
 };
 return m;
}

/** Local bounce from the bleed sight and outboard terminal. */
function lightInstruments(m:T.MeshStandardMaterial){
 const compile=m.onBeforeCompile,key=m.customProgramCacheKey();
 m.customProgramCacheKey=()=>key+':manual-instruments';
 m.onBeforeCompile=(shader,renderer)=>{
  compile.call(m,shader,renderer);
  shader.vertexShader='varying vec3 chamber;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   chamber=(modelMatrix*vec4(transformed,1.)).xyz;
  `);
  shader.fragmentShader='varying vec3 chamber;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec3 p=chamber*32.;
   float box=1.-smoothstep(0.,74.,length(p-vec3(939.,33.,378.)));
   float slot=1.-smoothstep(0.,65.,length(p-vec3(760.,55.,109.)));
   float bounce=1.-smoothstep(0.,63.,length(p-vec3(718.,33.,329.)));
   totalEmissiveRadiance+=vec3(.11,.23,.33)*(box+.56*slot+.34*bounce);
  `);
 };
}

/** Parallel faces of the 87 mm laminate displace the apparent pipe depth.
 * Apply Snell's law only to the two runs below it. The pane itself and all
 * contact geometry stay put. No scene colour or depth copy on either tier. */
function underGlass(source:T.MeshStandardMaterial){
 const m=litByMap(new T.MeshStandardMaterial({
  name:'insulated-'+source.name,vertexColors:true,
  metalness:source.metalness,roughness:source.roughness,
 }));
 m.userData.mapFinish=true;
 const compile=m.onBeforeCompile,key=m.customProgramCacheKey();
 m.customProgramCacheKey=()=>key+':manual-laminate';
 m.onBeforeCompile=(shader,renderer)=>{
  compile.call(m,shader,renderer);
  shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   vec3 up=viewMatrix[1].xyz;
   float c=abs(dot(normalize(mvPosition.xyz),up));
   mvPosition.xyz+=up*(.087*(1.-c/sqrt(1.49*1.49-1.+c*c)));
   gl_Position=projectionMatrix*mvPosition;
  `);
 };
 return m;
}

/** The live feed reaches the lock. Neither cylinder moves on clear. */
export const manualControlChamber:MapBuilder=plan=>{
 const root=new T.Group();
 root.name='map-'+plan.id;
 const ports:T.MeshBasicMaterial[]=[];
 let door:ReturnType<typeof slidingDoor>|undefined;
 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  door=slidingDoor(model,58/U);
  for(const name of ['trim','exterior']){
   model.getObjectByName(name)?.traverse(o=>{o.userData.ragdollCollision=false;});
  }
  model.traverse(o=>{
   if(!(o instanceof T.Mesh))return;
   if(o.name==='walkway'||o.name==='footing')o.material=walkingFinish(o.name==='footing');
   if(o.material.name==='paint'&&o.parent?.name==='static')lightInstruments(o.material);
   if(o.parent?.name==='conduits'){
    o.material=underGlass(o.material);
    o.userData.ragdollCollision=false;
   }
   if(o.name==='laminate'){
    // A solid upper skin for the two load-bearing observation slots.
    o.material.side=T.FrontSide;
    o.material.opacity=.52;
    o.material.roughness=.16;
    o.material.emissive.setRGB(.012,.029,.054);
   }
   if(o.name==='sights'){
    o.material=litByMap(new T.MeshStandardMaterial({
     name:'interlock-cover',vertexColors:true,transparent:true,opacity:.22,
     roughness:.13,depthWrite:false,
    }));
    o.userData.ragdollCollision=false;
   }
   // Light cannot reach the lined interior below the keyway's undercut.
   if(o.name==='keyway')o.material=new T.MeshBasicMaterial({vertexColors:true});
   if(o.material.name!=='glow')return;
   o.userData.ragdollCollision=false;
   const port=/^feed-(\d)$/.exec(o.name);
   if(port){
    const material=o.material.clone();
    ports[Number(port[1])]=material;
    o.material=material;
   }
  });
 });
 const glow=hatchGlow(plan.hatches);
 glow.mesh.userData.ragdollCollision=false;
 root.add(glow.mesh);
 return {
  root,state:'ready',ready,lowRecoveryGuard:true,
  light:{
   ambient:{sky:0xe9efff,ground:0x9389a5,intensity:.79},
   key:{color:0xfff1de,intensity:1.78,from:[-8,16,9]},
   fill:{color:0xacc5eb,intensity:.71,from:[10,8,6]},
   rim:{color:0xc2b1ff,intensity:1.05,from:[0,8,-11]},
   actors:.98,outside:0x0d1523,
   washes:[
    {x:358/U,z:381/U,width:4.3,depth:1.96,soft:2.71,color:0xffca86,strength:1.53},
    {x:532/U,z:51/U,width:2.65,depth:2.2,soft:2.9,color:0xbba7ff,strength:.54},
   ],
  },
  lamps:[
   {x:329/U,y:2.32,z:387/U,color:0xffda9b,power:28,distance:3.68},
   {x:20/U,y:2.18,z:311/U,color:0xd9d3ff,power:13,distance:3.42},
   {x:467/U,y:1.76,z:48/U,color:0xddd2ff,power:14,distance:2.8},
   {x:597/U,y:1.76,z:48/U,color:0xddd2ff,power:14,distance:2.8},
  ],
  sealedGates:{x:532/U,z:41/U,yaw:0,halfWidth:56/U,depthScale:.25,timer:[606/U,.047,84/U]},
  update({time,dt,incoming,reducedMotion,exitOpen,snapExit}){
   glow.update(time,dt,incoming,reducedMotion);
   for(const [index,port] of ports.entries()){
    port.color.setScalar(.78+(reducedMotion?0:.24*Math.sin(time*1.05-index*1.38)));
   }
   return door?.update(dt,exitOpen,snapExit)??false;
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
