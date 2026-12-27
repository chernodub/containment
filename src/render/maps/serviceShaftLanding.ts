import * as T from 'three';
import {crankAngle,liftTravel,rimPitch} from '../campaign/LiftDrive';
import {setStaticColliderParts} from '../StaticColliderParts';
import type {MapBuilder,MapFrame} from './contract';
import {articulate,hardware,pivot,pose} from './hardware';
import {slidingDoor} from './door';
import {litByMap,setMapWashes} from './light';
import {loadMapModel,shine} from './model';
import {hatchGlow,type HatchOutlet} from './hatches';

const U=32;

/** Rolled stock on the removable panels. The two wheels share an axle, so
 * their swept radii differ by the track width even on the turn into the lift. */
function runningSurface(){
 const plate=litByMap(new T.MeshStandardMaterial({
  name:'shaft-stock',vertexColors:true,roughness:.7,metalness:.18,
 }));
 plate.userData.mapFinish=true;
 const compile=plate.onBeforeCompile,key=plate.customProgramCacheKey();
 plate.customProgramCacheKey=()=>key+':shaft-stock';
 plate.onBeforeCompile=(shader,renderer)=>{
  compile.call(plate,shader,renderer);
  shader.vertexShader='varying vec2 vStock;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   vStock=(modelMatrix*vec4(transformed,1.)).xz;
  `);
  shader.fragmentShader=`
   varying vec2 vStock;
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
  `+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 p=vStock*32.;
   float mottling=grain(vStock*3.1);
   float brush=grain(vStock*vec2(8.,29.));
   float grit=grain(vStock*24.);
   vec2 east=max(p-vec2(806.,536.),0.);
   vec2 west=max(vec2(421.,729.)-p,0.);
   float radius=p.x<421. ? 101.-length(west) : length(east)-92.;
   float path=smoothstep(514.,530.,p.y)*(1.-smoothstep(733.,843.,p.y));
   float tyre=abs(abs(radius+2.6*(mottling-.5))-21.);
   float scrub=path*(1.-smoothstep(5.,14.,tyre));
   // Transverse slip leaves a dark, wide shoulder. Only intermittent
   // scratches at the centre of it polish through to the underlying steel.
   float score=grain(vec2((p.x+.4*p.y)*.056,radius*1.14));
   float polish=scrub*smoothstep(.71,1.3,score+.83*mottling+.26*grit)
              *(1.-smoothstep(1.6,6.,tyre));
   // Pressed cross ribs survive on the two bronze shoulders. Their rounded
   // crests disappear where boots step across to the wheel bed.
   vec2 q=abs(p-vec2(664.,628.));
   float shoulder=step(q.x,168.)*step(q.y,100.)*smoothstep(54.,60.,q.y);
   float tooth=fract((p.x+.35*q.y)/6.)-.5;
   float aa=clamp(fwidth(p.x)/6.,.04,.24);
   float grip=shoulder*(1.-smoothstep(.15-aa,.15+aa,abs(tooth)));
   // Shallow anti-slip teeth on the replaceable bed. Flecks are worn
   // level in the wheel tracks and left rough between them.
   vec2 cell=vec2(p.x+p.y,p.x-p.y)/7.;
   vec2 relief=abs(fract(cell)-.5);
   float bed=step(q.x,168.)*step(q.y,54.);
   float bite=(1.-smoothstep(.15,.31,relief.x+.4*relief.y))*bed*(1.-.91*scrub);
   // Only the first footfall within the pressure door still carries coolant.
   float film=length((p-vec2(1291.,448.))/vec2(53.,59.))+.38*(mottling-.5)+.1*(brush-.5);
   float wet=1.-smoothstep(.60,.76,film);
   float edge=1.-smoothstep(0.,.047,abs(.68-film));
   diffuseColor.rgb*=.72+.12*brush+.20*mottling+.24*grit+.29*grip+.23*bite-.35*scrub;
   diffuseColor.rgb+=vec3(.135,.119,.09)*polish;
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.025,.117,.127),.88*wet);
   diffuseColor.rgb+=vec3(.011,.047,.046)*edge;
  `).replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   roughnessFactor=clamp(.76-.29*polish-.45*wet-.12*brush,.25,.84);
  `).replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   float crown=.29*grip*clamp(tooth/aa,-1.,1.);
   float edgeSlope=bite*clamp(7.*(fract(cell.x)-.5),-1.,1.);
   normal=normalize(normal+viewMatrix[0].xyz*crown
                    +(viewMatrix[0].xyz+viewMatrix[2].xyz)*(.34*edgeSlope+.09*(grit-.5)));
  `);
 };
 return plate;
}

const LANDING_LIGHT=[
 {x:1008/U,z:516/U,width:1.7,depth:.48,soft:1.62,color:0xffca89,strength:1.69},
 {x:898/U,z:519/U,width:2.5,depth:1.3,soft:3.9,color:0xffdfa6,strength:1.06},
];

/** The hand wheel seats through the fixed right stile, forward of the
 * sliding shoes. Its projecting grip clears the third panel at full travel. */
function handWheel(){
 const shaft=(r:number,z:number,length:number,n=16)=>
  new T.CylinderGeometry(r,r,length,n).rotateX(Math.PI/2).translate(0,0,z);
 const parts:[T.BufferGeometry,number][]=[
  [shaft(.23,-.465,.235),0x2d4647],
  [shaft(.187,-.366,.122),0xa4a8a0],
  [shaft(.093,-.206,.342),0xb7894b],
  [shaft(.146,-.006,.169),0xb44d24],
  [shaft(.091,.088,.08,8),0xd6ac6c],
  [new T.TorusGeometry(.36,.052,8,36),0xd86020],
  [new T.TorusGeometry(.36,.062,8,7,.86).rotateZ(2.4),0xf3cb8b],
  [shaft(.058,.093,.234).translate(.36,0,0),0xe0b074],
  [shaft(.071,.23,.234).translate(.36,0,0),0x273735],
  [shaft(.077,.34,.053).translate(.36,0,0),0xe5cf9f],
 ];
 for(let i=0;i<3;i++)parts.push([
  new T.BoxGeometry(.313,.069,.069).translate(.215,0,0).rotateZ(i*Math.PI*2/3),0x9e4724,
 ]);
 const wheel=hardware('lift-handwheel',parts);
 wheel.position.set(953/U,1.28,525/U);
 wheel.rotation.x=rimPitch;
 wheel.visible=false;
 return wheel;
}

const cutOff=new Set(['shaft-dark','shaft-crank','shaft-lift','shaft-exit']);
function manualLift(model:T.Group,door:ReturnType<typeof slidingDoor>){
 const socket=model.getObjectByName('socket');
 const lamp=socket instanceof T.Mesh?socket.material as T.MeshBasicMaterial:undefined;
 const standby=lamp?.color.r??1;
 // The unplugged camera has one last charge. Its amber glass goes dark
 // just after the two contacts in the empty socket stop trying to connect.
 const lens=pivot('dropped-eye',1033/U,.792,513/U);
 const local=new T.Quaternion().setFromEuler(new T.Euler(.20944,-.139626,0,'YXZ')).invert();
 const active=articulate(model,[lens],(p,finish)=>{
  if(finish!=='paint'||p.x<32||p.x>32.6||p.y<.92||p.y>1.17||p.z<15.76||p.z>16.45)return;
  p.sub(lens.position).applyQuaternion(local);
  if(p.y>.218&&p.y<.317&&p.x*p.x+p.z*p.z<.235**2)return lens;
 });
 const ring=lens.children[0];
 let glass:T.MeshStandardMaterial|undefined;
 if(ring instanceof T.Mesh){
  glass=litByMap(ring.material.clone() as T.MeshStandardMaterial);
  glass.emissive.setHex(0xff891c);
  ring.material=glass;
 }
 const wheel=handWheel();
 model.add(wheel);
 const eye={...LANDING_LIGHT[0]},lift={...LANDING_LIGHT[1]},lights=[eye,lift];
 const smooth=T.MathUtils.smoothstep;
 let handle=-1,travel=-1;
 return ({campaign:scene,dt,snapExit,reducedMotion:reduced,exitOpen,cleared}:MapFrame)=>{
  const t=scene?.seconds??0,beat=scene?.beat;
  const wasVisible=wheel.visible;
  wheel.visible=!!scene;
  active(wheel.visible);
  const dead=!!scene&&(cutOff.has(scene.beat)||(scene.stage==='combat'&&cleared));
  const loss=beat==='shaft-loss'?reduced?2:t:dead?2:-1;
  const crank=beat==='shaft-lift',done=beat==='shaft-exit'||(dead&&scene?.stage==='combat');
  const progress=done?1:crank?liftTravel(t,reduced):0;
  if(scene){
   // The two lit spring fingers try to reconnect once, then the socket
   // and the amber light cast across the dropped lens both stay dark.
   const link=1-.75*smooth(loss,.09,.26)+.56*smooth(loss,.28,.4)-.81*smooth(loss,.47,.94);
   const charge=1-.26*smooth(loss,.13,.32)+.16*smooth(loss,.33,.51)-.90*smooth(loss,.58,1.32);
   if(glass){
    glass.emissiveIntensity=2.38*charge;
    glass.color.setScalar(.24+.54*charge);
   }
   lamp?.color.setScalar(.018+6.6*link);
   eye.strength=2.52*link;
   lift.strength=.29+.77*link+.83*progress;
   setMapWashes(lights);
  }else if(wasVisible||snapExit){
   lamp?.color.setScalar(standby);
   setMapWashes(LANDING_LIGHT);
  }
  const moving=wheel.visible!==wasVisible||wheel.visible&&progress!==handle;
  if(moving&&wheel.visible){
   wheel.rotation.z=crankAngle(progress);
   pose(wheel);
  }
  handle=progress;
  // Drive the existing .9-second door from the beat clock. A restored or
  // skipped beat can seek straight to its position without another turn.
  let shifted=false;
  if(crank&&!reduced){
   const next=T.MathUtils.clamp((t-.42)/1.37,0,1);
   if(travel<0||next<travel){shifted=door.update(0,false,true);travel=0;}
   shifted=door.update(.9*(next-travel),true,false)||shifted;
   travel=next;
  }else{
   shifted=door.update(dt,crank||done||exitOpen,snapExit||crank||done||travel>=0);
   travel=-1;
  }
  return shifted||moving;
 };
}

export const serviceShaftLanding:MapBuilder=plan=>{
 const root=new T.Group();
 root.name='map-'+plan.id;
 const followers:{lead:T.Object3D;panel:T.Object3D;stop:number;left:boolean}[]=[];
 let drive:ReturnType<typeof manualLift>|undefined;
 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  const stock=model.getObjectByName('stock');
  if(stock instanceof T.Mesh){
   stock.material=runningSurface();
   // A resting body can span several bars while the final support ray
   // lands between them. The deck carries the transparent inserts too.
   const guards=model.getObjectByName('guards');
   if(guards instanceof T.Mesh){
    const glass=guards.material as T.MeshStandardMaterial;
    glass.side=T.FrontSide;
    glass.opacity=.085;
    glass.roughness=.4;
    guards.userData.ragdollCollision=false;
    setStaticColliderParts(stock,[
     {geometry:stock.geometry,matrix:new T.Matrix4(),name:stock.name},
     {geometry:guards.geometry,matrix:stock.matrixWorld.clone().invert().multiply(guards.matrixWorld),name:guards.name},
    ]);
   }
  }
  shine(model,'socket',2.2);
  model.getObjectByName('socket')?.traverse(o=>{o.userData.ragdollCollision=false;});
  model.getObjectByName('lining')?.traverse(o=>{o.userData.ragdollCollision=false;});
  for(const name of ['door-left','door-right']){
   const lead=model.getObjectByName(name)!;
   for(const i of [1,2]){
    const panel=model.getObjectByName(name+'-'+i)!;
    followers.push({lead,panel,stop:panel.position.x,left:name==='door-left'});
   }
  }
  drive=manualLift(model,slidingDoor(model,48/U));
 });
 // The director can place a whole beat along either side gallery.
 // Give each register its own strip of that rail, including the +/-38
 // clearance offsets. The south rail's second slot is the oil return.
 const strip=(x:number,north:boolean)=>({x,y:north?114:957,halfWidth:30,halfDepth:51});
 const vents:HatchOutlet[]=plan.hatches.map(h=>h.name==='oil return'?{...h,strip:strip(h.x,false)}:h);
 for(const north of [true,false]){
  for(let i=0;i<10;i++){
   if(!north&&i===1)continue;
   const x=278+60*i;
   vents.push({name:'gallery',x,y:north?28:1032,faces:north?'south':'north',strip:strip(x,north)});
  }
 }
 // The four large grates are recessed into the coaming. Light the threshold
 // four units in from the rim, clear of the duct's steel surround.
 const glow=hatchGlow(vents,{
  'brake duct':[96/32,196/32],
  'motor supply':[982/32,66/32],
  'oil return':[338/32,1040/32],
  'cable transit':[1284/32,812/32],
 });
 glow.mesh.userData.ragdollCollision=false;
 root.add(glow.mesh);
 return {
  // Brake light over the well. A cold cage shadow cuts across the narrow span.
  deckLight:{
   shade:0x324158,
   pools:[[883,530,303,240,0x775135],[298,587,306,364,0x284058],[795,215,500,174,0x193457],[834,898,489,203,0x28385c]],
   beams:[[1053,387,584,854,308,3,0x5883b5],[153,416,495,641,158,1,0x99492c]],
  },
  root,state:'ready',ready,
  light:{
   ambient:{sky:0xdaefff,ground:0x8c9398,intensity:.69},
   key:{color:0xfff0d7,intensity:1.68,from:[-12,16,4]},
   fill:{color:0x99d5df,intensity:.69,from:[10,9,7]},
   rim:{color:0x98cce0,intensity:.81,from:[0,8,-11]},
   actors:.98,outside:0x040a11,
   washes:LANDING_LIGHT,
  },
  lamps:[
   {x:898/U,y:2.4,z:533/U,color:0xffdb9c,power:32,distance:4.7},
   // Low keeps two lamps. Spend one below the lip to show the next stop.
   {x:722/U,y:-2.87,z:269/U,color:0xffae60,power:82,distance:5.8},
   {x:989/U,y:2.16,z:521/U,color:0xffbe71,power:7,distance:2.54},
   {x:646/U,y:2.41,z:-13/U,color:0xacdfff,power:38,distance:5.8},
  ],
  // The landing shutter sits between the descending work lamp and the bridge.
  sealedGates:{x:898/U,z:526.25/U,yaw:0,halfWidth:46/U,depthScale:.16,timer:[842/U,.017,550/U]},
  update(frame){
   glow.update(frame);
   const moved=drive?.(frame)??false;
   // The driven panel takes up each sliding stop in turn. On closing,
   // the followers stop at their own jamb while the lead keeps travelling.
   if(moved)for(const {lead,panel,stop,left} of followers){
    panel.position.x=left?Math.min(stop,lead.position.x):Math.max(stop,lead.position.x);
    panel.updateMatrix();panel.updateMatrixWorld(true);
   }
   return moved;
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
