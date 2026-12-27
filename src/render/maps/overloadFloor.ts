import * as T from 'three';
import type {MapBuilder} from './contract';
import {loadMapModel} from './model';
import {litByMap,setMapWashes} from './light';
import {hatchGlow} from './hatches';

const U=32;
const x=626/U,z=598/U;

// The same front crosses the shaft, the two drives and finally the last
// four seconds of the hold. Distance follows the run beyond each drive.
// No clock or accumulated state, including on paused and cached frames.
const thermal=`
 uniform vec2 loadState;
 varying vec2 plan;
 float spread(vec2 offset,vec2 size){
  return 1.-smoothstep(.0,1.,length(offset/size));
 }
 vec3 radiance(vec2 p){
  float drive=length(p-vec2(626.,598.))/355.;
  float north=clamp((660.-p.x)/300.,0.,1.);
  float east=clamp((p.y-360.)/282.,0.,1.);
  float arrival=1.38+.66*drive;
  arrival=mix(arrival,2.03+.54*north,(1.-smoothstep(288.,370.,p.y))*(1.-smoothstep(706.,791.,p.x)));
  arrival=mix(arrival,2.13+.44*east+.16*clamp((310.-p.y)/220.,0.,1.),smoothstep(842.,942.,p.x));
  float warm=smoothstep(arrival-.44,arrival+.15,loadState.x);
  float hot=smoothstep(arrival,arrival+.52,loadState.x);
  float arc=smoothstep(.04,.65,loadState.y-min(1.1,drive)*.31);
  return mix(vec3(1.11,.247,.030)*warm+vec3(.82,.59,.274)*hot,
             vec3(2.42,2.52,2.66),arc);
 }
`;
type Load={value:T.Vector2};

function lightSurface(m:T.MeshStandardMaterial|T.MeshBasicMaterial,load:Load,name:string,finish:string){
 const compile=m.onBeforeCompile,key=m.customProgramCacheKey();
 m.customProgramCacheKey=()=>key+':overload-'+name;
 m.onBeforeCompile=(shader,renderer)=>{
  compile.call(m,shader,renderer);
  shader.uniforms.loadState=load;
  shader.vertexShader='varying vec2 plan;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   plan=(modelMatrix*vec4(transformed,1.)).xz*32.;
  `);
  shader.fragmentShader=thermal+shader.fragmentShader.replace('#include <color_fragment>',
   '#include <color_fragment>\n'+finish);
 };
}

// The cut edges return the light of the cabinet. A broad reflection from
// the overhead rail bridges both pipes. The feet stay on the original pane.
const laminate=`
 float span=dot(plan,vec2(.831,-.556));
 float rail=abs(mod(span+53.,143.)-71.);
 float sheen=.084*(1.-smoothstep(2.,33.,rail))+.036*(1.-smoothstep(.5,4.,abs(rail-22.)));
 float hood=spread(plan-vec2(1012.,222.),vec2(162.,138.))+spread(plan-vec2(364.,96.),vec2(161.,93.));
 totalEmissiveRadiance+=vec3(.022,.048,.077)+vec3(.63,.86,1.)*(sheen+.043*hood);
 totalEmissiveRadiance+=radiance(plan)*(.039+.56*sheen);
`;

// Fine directional grain alternates with the radius of the brushing tool.
// Only the short arcs under the swing of a released guard are burnished.
function rolledSteel(mill:number,load:Load){
 const material=litByMap(new T.MeshStandardMaterial({
  name:'roller-deck',vertexColors:true,roughness:.59+mill*.09,metalness:.18,
 }));
 material.userData.mapFinish=true;
 lightSurface(material,load,'rolled',`
   vec2 along=mat2(mill.x,-mill.y,mill.y,mill.x)*plan;
   float tooth=fleck(floor(plan*.93))-.5;
   vec2 radial=plan-vec2(626.,598.);
   float radius=length(radial);
   float graze=spread(radial,vec2(322.,319.));
   float brush=grain(vec2(radius*1.1,along.x*.07));
   float roll=grain(along*vec2(.125,.89));
   float flecks=grain(plan*.13);
   float scuff=rub(plan-vec2(402.,635.),37.,vec2(-37.,-5.))
              +rub(plan-vec2(835.,508.),47.,vec2(47.,3.))
              +rub(plan-vec2(1152.,184.),51.,vec2(32.,40.))
              +rub(plan-vec2(217.,139.),35.,vec2(-35.,1.));
   float burnish=clamp(scuff*(.36+.84*flecks+.3*tooth),0.,1.);
   float grainValue=mix(roll,brush,graze);
   diffuseColor.rgb*=.71+.28*grainValue+.27*flecks+.14*tooth;
   diffuseColor.rgb+=vec3(.108,.081,.048)*burnish;
   vec2 nearBank=plan-vec2(964.,642.);
   vec2 farBank=plan-vec2(360.,178.);
   float well=1.-smoothstep(123.,244.,radius+12.*flecks);
   float hotEdge=spread(nearBank,vec2(113.,126.))+spread(farBank,vec2(128.,104.))
       +.55*spread(plan-vec2(1040.,360.),vec2(144.,124.));
   float contact=spread(plan-vec2(1115.,644.),vec2(145.,85.))
       +spread(plan-vec2(669.,257.),vec2(100.,114.));
   // The open copper straps on the north carriage end at the porcelain
   // return. Their light rolls over the brushed steel beside each rail.
   vec2 strap=abs(plan-vec2(770.,274.));
   float reflection=spread(vec2(max(0.,strap.x-31.),strap.y-17.2),vec2(67.,53.));
   contact+=reflection*(.62+.72*brush);
   totalEmissiveRadiance+=vec3(.09,.034,.012)*well;
   totalEmissiveRadiance+=radiance(plan)*(.18*well+.15*hotEdge+.09*contact)*(.69+.46*grainValue);
 `);
 const compile=material.onBeforeCompile;
 material.onBeforeCompile=(shader,renderer)=>{
  compile.call(material,shader,renderer);
  shader.uniforms.mill={value:new T.Vector2(Math.cos(mill*1.14),Math.sin(mill*1.14))};
  shader.fragmentShader=`
   uniform vec2 mill;
   float fleck(vec2 p){
    vec3 u=fract(p.xyx*vec3(.1031,.1030,.0973));
    u+=dot(u,u.yzx+33.33);
    return fract((u.x+u.y)*u.z);
   }
   float grain(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(fleck(i),fleck(i+vec2(1,0)),f.x),
               mix(fleck(i+vec2(0,1)),fleck(i+1.),f.x),f.y);
   }
   float rub(vec2 q,float radius,vec2 stop){
    float r=length(q)-radius;
    float score=min(abs(r),min(abs(r+3.1),abs(r-5.2)));
    return (1.-smoothstep(8.,32.,distance(q,stop)))*
      (.36*(1.-smoothstep(0.,13.,abs(r)))+.8*(1.-smoothstep(.12,1.,score)));
   }
  `+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   roughnessFactor+=.09*tooth-.28*burnish-.12*graze;
  `);
 };
 return material;
}

export const overloadFloor:MapBuilder=plan=>{
 const root=new T.Group();
 root.name='map-'+plan.id;
 const flux:T.MeshBasicMaterial[]=[];
 const load={value:new T.Vector2()};
 const normal=[{x,z,width:5,depth:4,soft:4,color:0xff9749,strength:.74}];
 const surge=[{...normal[0]}, {x,z,width:5,depth:4,soft:9,color:0xc2edff,strength:0}];
 let saturated=false;
 const reflect=litByMap(new T.MeshStandardMaterial({
  name:'reflected-heat',vertexColors:true,roughness:.63,metalness:.12,
 }));
 reflect.userData.mapFinish=true;
 lightSurface(reflect,load,'porcelain',`
  vec3 heat=radiance(plan);
  totalEmissiveRadiance+=heat*(.24+.52*diffuseColor.r);
  diffuseColor.rgb*=vec3(1.,1.-.12*heat.r,1.-.21*heat.r);
 `);
 function expose(progress:number,cleared:boolean,ramp=0){
  // The siege begins on beat two. Even a fully earned hold can leave enemies alive.
  load.value.set(progress,cleared?1:ramp);
  if(ramp){
   surge[0].strength=.74+2.6*ramp;
   surge[1].strength=5*ramp*ramp;
   surge[1].width=surge[1].depth=6+20*ramp;
   setMapWashes(surge);
  }else if(saturated)setMapWashes(normal);
  saturated=!!ramp;
  const hot=T.MathUtils.clamp(progress/3,0,1);
  for(const band of flux){
   if(cleared)band.color.setRGB(6.2,7.2,8.4);
   else band.color.setRGB(3.25+2.75*hot+4*ramp,.72+2.35*hot+7*ramp,.13+1.26*hot*hot+12*ramp);
  }
 }
 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  for(const name of ['trim','exterior']){
   model.getObjectByName(name)?.traverse(o=>{o.userData.ragdollCollision=false;});
  }
  model.traverse(o=>{
   if(!(o instanceof T.Mesh))return;
   if(o.name.startsWith('walkway-'))o.material=rolledSteel(Number(o.name.slice(-1)),load);
   if(o.name==='load-glass'){
    // Laminated inspection covers take the weight of the marine and fallen bodies.
    o.material.side=T.FrontSide;
    o.material.opacity=.52;
    o.material.color.setScalar(.43);
    o.material.roughness=.16;
    lightSurface(o.material,load,'laminate',laminate);
   }
   if(o.name==='reflect'||o.parent?.name==='reflect')o.material=reflect;
   if(o.material.name!=='glow')return;
   o.userData.ragdollCollision=false;
   if(o.name==='seam'){
    o.material=o.material.clone();
    o.material.color.setScalar(1);
    lightSurface(o.material,load,'heater',`
     diffuseColor.rgb*=vec3(.65,.142,.037)+2.9*radiance(plan);
    `);
   }
   if(o.name.startsWith('flux-'))flux.push(o.material=o.material.clone());
  });
  expose(0,false);
 });
 const glow=hatchGlow(plan.hatches);
 glow.mesh.userData.ragdollCollision=false;
 root.add(glow.mesh);
 return {
  // Opposite mouths of the bore. Raking orange light meets the blue-white contact at the final relay.
  deckLight:{
   shade:0x563e4c,
   pools:[[621,640,496,396,0xb44313],[458,325,385,301,0x983925],[1028,325,254,266,0x6c80a6],[1112,662,225,230,0x91451b]],
   beams:[[739,525,1096,147,324,3,0xea985a],[471,591,164,861,218,2,0xc85525]],
  },
  root,state:'ready',ready,encounterProgress:true,heatOrigin:{x,z},
  light:{
   ambient:{sky:0xe9efff,ground:0x9588a6,intensity:.84},
   key:{color:0xfff0d7,intensity:1.75,from:[-8,16,9]},
   fill:{color:0xacc5eb,intensity:.69,from:[10,8,6]},
   rim:{color:0xc2b1ff,intensity:1.07,from:[0,8,-11]},
   actors:.98,outside:0x101524,
   washes:normal,
  },
  lamps:[
   {x,y:-1.38,z:z+.34,color:0xff9852,power:25,distance:3.6},
   {x:364/U,y:1.75,z:43/U,color:0xffb468,power:19,distance:3.7},
   {x:1012/U,y:1.95,z:69/U,color:0xffaf65,power:22,distance:3.9},
   {x,y:-2.72,z:z+.38,color:0xffbb60,power:21,distance:3.3},
  ],
  update(frame){
   const {encounterProgress=0,cleared,campaign}=frame;
   const arc=campaign?.stage==='finale'?T.MathUtils.smoothstep(
    campaign.seconds+(campaign.beat==='core-lock'?0:3.1),.3,6.8):0;
   expose(encounterProgress,cleared,arc);
   glow.update(frame);
   return false;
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
