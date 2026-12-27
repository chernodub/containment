import * as T from 'three';
import type {MapBuilder,MapFrame} from './contract';
import {litByMap,setMapWashes} from './light';
import {articulate,pivot,pose} from './hardware';
import {reactorKey} from './reactorKey';
import {operatorGlove} from './operatorGlove';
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
function underGlass(source:T.MeshStandardMaterial,power:T.IUniform<number>){
 const m=litByMap(new T.MeshStandardMaterial({
  name:'insulated-'+source.name,vertexColors:true,
  metalness:source.metalness,roughness:source.roughness,
 }));
 m.userData.mapFinish=true;
 const compile=m.onBeforeCompile,key=m.customProgramCacheKey();
 m.customProgramCacheKey=()=>key+':manual-laminate';
 m.onBeforeCompile=(shader,renderer)=>{
  compile.call(m,shader,renderer);
  shader.uniforms.overloadTime=power;
  shader.vertexShader='varying vec2 feedPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   feedPoint=(modelMatrix*vec4(transformed,1.)).xz;
   vec3 up=viewMatrix[1].xyz;
   float c=abs(dot(normalize(mvPosition.xyz),up));
   mvPosition.xyz+=up*(.087*(1.-c/sqrt(1.49*1.49-1.+c*c)));
   gl_Position=projectionMatrix*mvPosition;
  `);
  shader.fragmentShader='uniform float overloadTime; varying vec2 feedPoint;\n'
   +shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    // The pair under the north trench feeds the exit. Match the travelling
    // front to the three physical sight ports in the bridges above.
    if(overloadTime>0.&&abs(feedPoint.x-14.59375)<.47){
     float age=overloadTime-1.08-(7.15625-feedPoint.y)*.171594;
     float made=smoothstep(-.12,.09,age);
     float surge=1.-smoothstep(.08,.51,age);
     totalEmissiveRadiance+=vec3(1.,.207,.032)*made*(.82+3.1*surge);
    }
   `);
 };
 return m;
}

const DESK_LIGHT=[
 {x:358/U,z:381/U,width:4.3,depth:1.96,soft:2.71,color:0xffca86,strength:1.53},
 {x:532/U,z:51/U,width:2.65,depth:2.2,soft:2.9,color:0xbba7ff,strength:.54},
];

/** The rotating dog, barrel, bit recess and east contact are the actual
 * solids from interlock.py. Leave the fixed anvils and glass in the desk. */
function secondLock(model:T.Group,ports:T.MeshBasicMaterial[],voltage:T.IUniform<number>){
 const key=reactorKey();
 const grip=operatorGlove(key);
 key.visible=false;
 model.add(key);
 const socket=pivot('lock-II',402/U,0,362/U);
 const bolt=pivot('east-plunger',363/U,.941,365/U);
 const active=articulate(model,[socket,bolt],(p,finish,ink)=>{
  if(finish==='keyway')return socket;
  if(p.y<.84||p.y>1.16||p.x<11.63||p.x>13.08||p.z<11||p.z>11.81)return;
  const x=p.x-socket.position.x,z=p.z-socket.position.z;
  if(finish==='paint'){
   const face=x*x+z*z<.307**2&&p.y>.894&&p.y<1.064&&(p.y<.94||p.y>1.016);
   const dog=ink.b<.26&&Math.abs(x)<.103&&z>.25&&z<.488&&p.y>.994&&p.y<1.154;
   if(face||dog)return socket;
  }
  const along=p.x-363/U,r2=(p.y-.941)**2+(p.z-365/U)**2;
  if(along>=.30&&((finish==='metal'&&along<=.79&&r2<.103**2)||
   (finish==='paint'&&along<=.387&&r2<.1**2)))return bolt;
 },['static','keyway']);

 const contact={...DESK_LIGHT[0]},run={...DESK_LIGHT[1],x:467/U,width:.9,depth:1.6,soft:2.3,color:0xff9f50};
 const power=[contact,run];
 const smooth=T.MathUtils.smoothstep;
 const stop=.715;
 let position=-1,rotation=-1,plunge=0,powered=false;
 let spring=0,loadedAt=0;
 return ({campaign:scene,reducedMotion:reduced,time,snapExit}:MapFrame)=>{
  const beat=scene?.beat,seconds=scene?.seconds??0;
  const committed=beat==='key-commit'||beat==='key-live';
  const visible=committed||beat==='key-turn'||beat==='key-decide'||beat==='key-insert';
  const insertion=!visible?-1:beat==='key-insert'&&!reduced?Math.min(seconds,1.35):1.35;
  const clock=!committed?-1:beat==='key-live'||reduced?3:seconds;
  voltage.value=clock;
  // The return spring loads progressively against a physical stop. Dropping
  // the input cancels immediately in the simulation. Only the rendering of
  // the grip, barrel and glove take a fifth of a second to unwind.
  let turn=0;
  if(beat==='key-turn'){
   const p=T.MathUtils.clamp(scene?.progress??0,0,1);
   const demand=stop*p*(1.44-.44*p);
   const returning=reduced||seconds<loadedAt?0:spring*(1-smooth(seconds-loadedAt,0,.21));
   if(demand>=returning){spring=demand;loadedAt=seconds;}
   turn=Math.max(demand,returning);
  }else{
   spring=loadedAt=0;
   // The pawl lifts and the switch snaps past centre on the two latch
   // sounds. The covered contact follows, just before the feed goes live.
   if(committed)turn=stop+(.8-stop)*smooth(clock,0,.2)+.2*smooth(clock,.2,.33);
  }
  const stroke=smooth(clock,.27,.87);
  const moved=active(turn>0)||position!==insertion||rotation!==turn||plunge!==stroke;
  if(moved){
   position=insertion;rotation=turn;plunge=stroke;
   key.visible=visible;
   if(visible){
    // Come in over the operator's right shoulder, level out over the bit,
    // then push straight down. The authority stop stays closed until commit.
    const reach=1-smooth(insertion,0,.81),seat=1-smooth(insertion,.81,1.31);
    key.position.set(402/U+1.79*reach,.89+1.04*reach+.61*seat,362/U+2.86*reach);
    key.rotation.set(.49*reach,(turn-1)*Math.PI/2+.63*reach,-.47*reach,'YXZ');
    pose(key);
   }
   socket.rotation.y=turn*Math.PI/2;
   bolt.position.x=(363-6*stroke)/U;
   pose(socket);pose(bolt);
  }
  const gloved=grip(visible&&clock<1.06,turn,insertion,clock,reduced);
  for(const [index,port] of ports.entries()){
   const t=clock-1.08-index*.37;
   const wave=smooth(t,-.12,.09);
   const surge=reduced?0:wave*(1-smooth(t,.1,.54));
   const idle=.78+(reduced?0:.24*Math.sin(time*1.05-index*1.38));
   const dim=idle*(1-wave);
   port.color.setRGB(dim+6.8*wave+5*surge,dim+2.18*wave+2.9*surge,dim+.076*wave+.15*surge);
  }
  if(committed){
   const made=smooth(clock,.71,1.04),travel=smooth(clock,.95,2.28);
   contact.strength=1.53+made*(.34+(reduced?0:.93*(1-travel)));
   run.z=(245-194*travel)/U;
   run.x=(467+65*smooth(clock,1.88,2.28))/U;
   run.strength=made*(1.75+(reduced?0:1.76*(1-travel)));
   setMapWashes(power);
  }else if(powered||snapExit)setMapWashes(DESK_LIGHT);
  powered=committed;
  return moved||gloved;
 };
}

/** The interlock logs the approach to the keys. Contact cuts the motor
 * and the reels coast to a stop. The full spool turns more slowly to pass
 * the same length of tape over the recording head as the empty one. */
function recorder(model:T.Group){
 const supply=model.getObjectByName('supply-reel');
 const takeup=model.getObjectByName('takeup-reel');
 if(!supply||!takeup)return;
 for(const reel of [supply,takeup]){
  // The stationary backing disc already casts the shadow of each reel.
  reel.traverse(o=>{o.castShadow=false;o.userData.ragdollCollision=false;});
 }
 let travel=0,speed=0;
 return ({dt,snapExit,campaign,cleared,reducedMotion}:MapFrame)=>{
  const stopped=campaign?campaign.beat==='key-commit'||campaign.beat==='key-live':cleared;
  const target=stopped?0:.41;
  speed=snapExit?target:T.MathUtils.damp(speed,target,4.6,dt);
  if(reducedMotion||dt<=0||speed<.001)return;
  travel+=speed*dt;
  supply.rotation.y=-travel/.38;
  takeup.rotation.y=-travel/.234;
  pose(supply);pose(takeup);
 };
}

/** The live feed reaches the lock. Neither cylinder moves on clear. */
export const manualControlChamber:MapBuilder=plan=>{
 const root=new T.Group();
 root.name='map-'+plan.id;
 const ports:T.MeshBasicMaterial[]=[];
 const voltage=new T.Uniform(-1);
 let tape:ReturnType<typeof recorder>;
 let lock:ReturnType<typeof secondLock>|undefined;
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
    o.material=underGlass(o.material,voltage);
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
   if(o.name==='keyway')o.material=new T.MeshBasicMaterial({name:'keyway',vertexColors:true});
   if(o.material.name!=='glow')return;
   o.userData.ragdollCollision=false;
   const port=/^feed-(\d)$/.exec(o.name);
   if(port){
    const material=o.material.clone();
    ports[Number(port[1])]=material;
    o.material=material;
   }
  });
  tape=recorder(model);
  lock=secondLock(model,ports,voltage);
 });
 const glow=hatchGlow(plan.hatches);
 glow.mesh.userData.ragdollCollision=false;
 root.add(glow.mesh);
 return {
  // A single reading lamp catches the empty chair. A thin blue return outlines the isolator.
  deckLight:{
   beyond:0xff884b,
   shade:0x3d4159,
   pools:[[369,397,236,224,0xa7602c],[729,350,184,248,0x33628c],[542,133,230,182,0x504869]],
   beams:[[178,343,424,598,126,1,0x865032]],
  },
  root,state:'ready',ready,lowRecoveryGuard:true,
  light:{
   ambient:{sky:0xe9efff,ground:0x9389a5,intensity:.79},
   key:{color:0xfff1de,intensity:1.78,from:[-8,16,9]},
   fill:{color:0xacc5eb,intensity:.71,from:[10,8,6]},
   rim:{color:0xc2b1ff,intensity:1.05,from:[0,8,-11]},
   actors:.98,outside:0x0d1523,
   washes:DESK_LIGHT,
  },
  lamps:[
   {x:329/U,y:2.32,z:387/U,color:0xffda9b,power:28,distance:3.68},
   {x:20/U,y:2.18,z:311/U,color:0xd9d3ff,power:13,distance:3.42},
   {x:467/U,y:1.76,z:48/U,color:0xddd2ff,power:14,distance:2.8},
   {x:597/U,y:1.76,z:48/U,color:0xddd2ff,power:14,distance:2.8},
  ],
  sealedGates:{x:532/U,z:41/U,yaw:0,halfWidth:56/U,depthScale:.25,timer:[606/U,.047,84/U]},
  update(frame){
   const {dt,exitOpen,snapExit}=frame;
   glow.update(frame);
   tape?.(frame);
   const moved=lock?.(frame)??false;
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
