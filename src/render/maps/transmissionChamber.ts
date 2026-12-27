import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {DISH} from '../../game/campaign/screenplay';
import type {MapBuilder,MapFrame,MapLight,MapWash} from './contract';
import {slidingDoor} from './door';
import {articulate,pivot,pose} from './hardware';
import {hatchGlow} from './hatches';
import {litByMap,setMapWashes} from './light';
import {cameraSwivel,loadMapModel,shine} from './model';

const U=32;
const LIGHT:MapLight={
 ambient:{sky:0xa7bad6,ground:0x455564,intensity:.80},
 key:{color:0xc9e7ff,intensity:1.75,from:[-8,17,-11]},
 fill:{color:0xbac7ef,intensity:.58,from:[10,8,7]},
 rim:{color:0x99dbf0,intensity:.66,from:[0,8,-11]},
 actors:.96,outside:0x070b16,
 washes:[
  {x:507/U,z:969/U,width:2.6,depth:1.75,soft:4.7,color:0xffae5f,strength:1.65},
  {x:752/U,z:192/U,width:2.1,depth:3.3,soft:4.1,color:0xffb360,strength:1.25},
 ],
};
const REPLY:readonly MapWash[]=[
 {x:428/U,z:581/U,width:15.2,depth:16.5,soft:10.7,color:0xffe6ae,strength:2.15},
 {x:989/U,z:554/U,width:10.7,depth:17,soft:10.8,color:0x83ffeb,strength:2.55},
];

// Only the recess under the pressure window opens on space.
function stars(){
 const parts:T.BufferGeometry[]=[];
 const fraction=(n:number)=>n-Math.floor(n);
 for(let i=0;i<116;i++){
  parts.push(new T.OctahedronGeometry(.018+.039*fraction(i*1.235)).translate(
   15.4+fraction(i*.618034)*9.4,-7.3-fraction(i*.72991)*2.65,1.3+fraction(i*.373657)*11.5));
 }
 const sky=new T.Mesh(mergeGeometries(parts),new T.MeshBasicMaterial({color:0xd9ecff,fog:false}));
 parts.forEach(g=>g.dispose());
 sky.userData.ragdollCollision=false;
 return sky;
}

// The rolled tread is only on replaceable walking plates. Broad burnishing
// lives in their vertex colours. Finer scuffs run across the mill grain
// except where boots scrub tangentially around the inspection ports.
function finishPlates(model:T.Group){
 const plates=model.getObjectByName('satin');
 if(!(plates instanceof T.Mesh))return;
 const m=litByMap(new T.MeshStandardMaterial({
  name:'watch-satin',vertexColors:true,metalness:.18,roughness:.65,
 }));
 m.userData.mapFinish=true;
 const compile=m.onBeforeCompile,key=m.customProgramCacheKey();
 m.onBeforeCompile=(shader,renderer)=>{
  compile.call(m,shader,renderer);
  shader.vertexShader='varying vec2 platen;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   platen=(modelMatrix*vec4(transformed,1.)).xz-vec2(28.25,17.625);
  `);
  shader.fragmentShader=`
   varying vec2 platen;
   float tooth(vec2 p){
    vec3 n=fract(floor(p).xyx*vec3(.1031,.103,.0973));
    n+=dot(n,n.yzx+33.33);
    vec2 h=fract((n.xx+n.yz)*n.zy);
    vec2 f=fract(p)-.5;
    float edge=max(abs(f.x),abs(f.y+f.x*(h.x-.5))*1.6);
    return (h.y-.5)*(1.-smoothstep(.17,.5,edge));
   }
  `+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   float radius=length(platen);
   float buff=(1.-smoothstep(.05,.46,abs(radius-3.47)))*smoothstep(2.6,3.54,-platen.x-.34*platen.y);
   vec2 shear=mat2(.96,-.28,.28,.96)*platen;
   float mill=tooth(shear*vec2(7.,23.))+.67*tooth(platen.yx*vec2(17.,31.));
   float sweep=tooth(vec2(shear.y*2.7,radius*22.));
   float scratch=mix(mill,sweep*1.7,buff);
   diffuseColor.rgb*=1.+.32*scratch+.13*tooth(platen*3.4);
  `).replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   roughnessFactor-=.11*buff+.13*scratch;
  `);
 };
 m.customProgramCacheKey=()=>key+':watch-satin';
 plates.material=m;
}

/** The reflector and its three feed struts share the optical axis, all
 * riding the one transverse pin through the drive. The fork stays put. */
function trackingArray(model:T.Group,indicators:T.MeshBasicMaterial){
 const vertex=new T.Vector3(665/U,-3.015,366/U);
 const axis=new T.Vector3(-.415,.765,-.485).normalize();
 const axle=new T.Vector3().crossVectors(new T.Vector3(0,1,0),axis).normalize();
 const centre=vertex.clone().addScaledVector(axis,-.52);
 const dish=pivot('tracking-array',centre.x,centre.y,centre.z);
 // The spanner grips the hex on the sloping porcelain cheek. Its jaw,
 // keeper and rivet travel around the spindle, clear of the brass race.
 const slope=Math.SQRT1_2,normal=new T.Vector3(0,slope,slope);
 const wheel=pivot('receiver-spanner',295/U-.23,1.44875+.16*slope,613/U-.16*slope);
 const skew=T.MathUtils.degToRad(38),c=Math.cos(skew),s=Math.sin(skew);
 const active=articulate(model,[dish,wheel],(p,finish,ink)=>{
  if(p.y>.7&&p.y<2.1&&p.z>18.35&&p.z<20.12&&p.x>8.3&&p.x<10.1){
   const u=p.x-wheel.position.x,v=(p.y-wheel.position.y-p.z+wheel.position.z)*slope;
   const height=(p.y-wheel.position.y+p.z-wheel.position.z)*slope;
   if(height<.076||height>.304)return;
   const x=u*c+v*s,y=-u*s+v*c;
   if(finish==='metal'&&u*u+v*v<.268**2)return wheel;
   if((finish==='paint'||(finish==='metal'&&height>.12))&&Math.abs(x)<.126&&y> -1.18&&y<-.10)return wheel;
   return;
  }
  if(p.y>-.36||p.x<17||p.x>24||p.z<8||p.z>15)return;
  p.sub(vertex);
  const height=p.dot(axis),r2=p.lengthSq()-height*height;
  if(r2>2.117**2||height>3.01)return;
  // The aft stub fits inside the bearing. Exclude its fixed copper elbow.
  if(finish==='metal'?(height>-.24||height>-.59&&r2<.36**2&&ink.r<.25):height>-.12)return dish;
 },['static','reply']);

 // The transmitter illuminates the actual reflector petals. Each outward
 // sweep dies at the rim. The first reply travels in the opposite direction.
 const carrier=new T.Uniform(new T.Vector3());
 let horn:T.MeshBasicMaterial|undefined;
 for(const mesh of dish.children){
  if(!(mesh instanceof T.Mesh))continue;
  const source=mesh.material;
  if(source.name==='glow'){
   horn=new T.MeshBasicMaterial({name:'feed-horn'});
   mesh.material=horn;
   continue;
  }
  const m=litByMap(source.clone() as T.MeshStandardMaterial);
  const compile=m.onBeforeCompile,key=m.customProgramCacheKey();
  m.customProgramCacheKey=()=>key+':meridian-reflector';
  m.onBeforeCompile=(shader,renderer)=>{
   compile.call(m,shader,renderer);
   shader.uniforms.carrier=carrier;
   shader.vertexShader='varying float dishRadius;\n'+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    dishRadius=length(cross(position,normalize(vec3(-.415,.765,-.485))));
   `);
   shader.fragmentShader='uniform vec3 carrier; varying float dishRadius;\n'
    +shader.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     float band=1.-smoothstep(0.,.39,abs(dishRadius-carrier.y));
     vec3 signal=mix(vec3(.13,.58,1.),vec3(.18,1.,.57),carrier.z);
     totalEmissiveRadiance+=signal*(carrier.x*(.16+1.85*band));
    `);
  };
  mesh.material=m;
 }
 // Only the operator's panel transmits. The whole chamber, including the
 // corridors behind the pressure doors, acknowledges a returning packet.
 const reply=new T.Uniform(new T.Vector2(-1,-1));
 const compile=indicators.onBeforeCompile,key=indicators.customProgramCacheKey();
 indicators.customProgramCacheKey=()=>key+':meridian-reply';
 indicators.onBeforeCompile=(shader,renderer)=>{
  compile.call(indicators,shader,renderer);
  shader.uniforms.reply=reply;
  shader.vertexShader='uniform vec2 reply;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   if(reply.x>=0.){
    vec2 lamp=(modelMatrix*vec4(transformed,1.)).xz;
    float d=distance(lamp,vec2(9.22,19.16));
    float receive=smoothstep(.04,.31,reply.y-.036*d);
    vec3 outbox=mix(vColor.rgb*.018,vec3(1.,.37,.074)*reply.x,1.-smoothstep(3.,4.1,d));
    vColor.rgb=mix(outbox,4.7*vColor.rgb,receive);
   }
  `);
 };
 const consoleLight={x:10.45,z:19,width:3.3,depth:2.2,soft:3.5,color:0xff9b54,strength:1.55};
 const bowl={x:vertex.x,z:vertex.z,width:3.8,depth:3.6,soft:2.2,color:0x79cbff,strength:1};
 const outgoing=[consoleLight,bowl];
 const answer=REPLY.map(wash=>({...wash}));
 // The matching unit on the keel carries a second copy of the dial.
 // Its pointer sits beneath a fixed crystal and casts no additional shadow.
 const needle=model.getObjectByName('bearing-needle');
 if(needle)needle.userData.ragdollCollision=false;
 function indicate(bearing:number){
  if(!needle)return;
  const angle=T.MathUtils.degToRad(64-4*bearing);
  if(needle.rotation.y===angle)return;
  needle.rotation.y=angle;
  pose(needle);
 }
 const smooth=T.MathUtils.smoothstep;
 let pitch=-1,handle=-1,ordinary:boolean|undefined;
 return ({campaign:scene,reducedMotion:reduced,time,snapExit,cleared}:MapFrame)=>{
  const changed=active(!!scene);
  if(!scene){
   // Away from the story, scan below the green sector until the room clears.
   indicate(cleared?DISH.bearing:12+(reduced?0:8*Math.sin(time*1.17)));
   if(changed||ordinary!==cleared||snapExit){
    setMapWashes(cleared?REPLY:LIGHT.washes);
    indicators.color.setScalar(cleared?4.7:.018);
    ordinary=cleared;
    reply.value.x=-1;
   }
   return changed;
  }
  const {beat,stage,seconds}=scene;
  const grip=beat==='uplink-aim'?0:beat==='uplink-wheel'&&!reduced?smooth(seconds,.43,.88):1;
  const bearing=beat==='uplink-aim'||beat==='uplink-wheel'?0:beat==='uplink-track'?(scene.bearing??0):DISH.bearing;
  indicate(bearing);
  const aligned=bearing/DISH.bearing;
  // Direct handwheel input remains visible with camera motion disabled.
  const tilt=T.MathUtils.degToRad(DISH.bearing)*(1-aligned);
  const moved=changed||tilt!==pitch||grip!==handle;
  if(changed||tilt!==pitch){
   pitch=tilt;
   dish.quaternion.setFromAxisAngle(axle,pitch);
   pose(dish);
  }
  if(changed||grip!==handle){
   handle=grip;
   wheel.quaternion.setFromAxisAngle(normal,-1.117*handle);
   pose(wheel);
  }
  const sent=beat==='uplink-warning'||beat==='uplink-guard'||stage==='combat'||stage==='after';
  const received=stage==='after'||(stage==='combat'&&cleared);
  const ack=!received?-1:reduced||beat!=='uplink-ack'?3:seconds;
  const clock=stage==='combat'?time:seconds;
  const wave=sent?(stage==='combat'?.38:.93):.48*smooth(aligned,.53,1);
  const inbound=smooth(ack,0,.24);
  const radius=reduced?4:received?2.75-3.5*ack:3.25*((clock*.97)%1)-.55;
  carrier.value.set(wave*(1-.82*smooth(ack,.8,1.47)),radius,inbound);
  horn?.color.setRGB(.4,2.4+3.1*inbound,5.6-2.8*inbound).multiplyScalar(.02+aligned+wave);
  indicators.color.setScalar(1);
  reply.value.set(.31+1.7*aligned+wave,ack);
  consoleLight.strength=1.45+1.73*wave;
  bowl.strength=.32+.91*aligned+1.05*wave;
  if(received){
   for(let i=0;i<answer.length;i++){
    const t=smooth(ack,.08+i*.38,.87+i*.38);
    const from=outgoing[i],to=REPLY[i],wash=answer[i];
    wash.x=T.MathUtils.lerp(from.x,to.x,t);wash.z=T.MathUtils.lerp(from.z,to.z,t);
    wash.width=T.MathUtils.lerp(from.width,to.width,t);wash.depth=T.MathUtils.lerp(from.depth,to.depth,t);
    wash.soft=T.MathUtils.lerp(from.soft,to.soft,t);
    wash.strength=T.MathUtils.lerp(from.strength,to.strength,t)+(reduced?0:1.6*Math.sin(Math.PI*t));
   }
  }
  setMapWashes(received?answer:outgoing);
  return moved;
 };
}

export const transmissionChamber:MapBuilder=plan=>{
 const root=new T.Group();
 root.name='map-'+plan.id;
 const glow=hatchGlow(plan.hatches);
 glow.mesh.userData.ragdollCollision=false;
 root.add(glow.mesh,stars());
 let door:ReturnType<typeof slidingDoor>|undefined;
 let swivel:ReturnType<typeof cameraSwivel>|undefined;
 let tracking:ReturnType<typeof trackingArray>|undefined;
 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  door=slidingDoor(model,1.78,'z');
  swivel=cameraSwivel(model);
  shine(model,'eye',2.2);
  finishPlates(model);
  model.traverse(o=>{
   if(o instanceof T.Mesh&&o.material.name==='glass'){
    if(o.name==='ports'){
     // These pressure covers also support fallen bodies.
     o.material=litByMap(o.material.clone());
     o.material.opacity=.5;
     o.material.side=T.FrontSide;
     o.material.roughness=.29;
     return;
    }
    // A solid laminate. Only its crew-facing surface reflects the interior.
    o.material.side=T.FrontSide;
    o.material.opacity=.255;
    o.userData.ragdollCollision=false;
   }
  });
  // A single shared set of lenses on the receiver, returns and passage.
  shine(model,'reply',1);
  let indicators:T.MeshBasicMaterial|undefined;
  model.getObjectByName('reply')?.traverse(o=>{
   if(o instanceof T.Mesh&&o.material.name==='glow'){
    indicators=o.material;
    o.material.color.setScalar(.018);
   }
  });
  if(indicators)tracking=trackingArray(model,indicators);
 });

 return {
  // The dish glazing projects across the receiver. The outer arms remain in eclipse.
  deckLight:{
   beyond:0xb7fff9,
   shade:0x38455b,
   pools:[[345,579,236,213,0x96532a],[926,573,258,277,0x376785],[978,222,179,234,0x55528b],[978,914,205,296,0x57417a]],
   beams:[[510,299,771,937,424,3,0x69a1c9]],
  },
  root,state:'ready',ready,light:LIGHT,
  lamps:[
   {x:294/U,y:2.29,z:604/U,color:0xffc477,power:39,distance:5.7},
   {x:1127/U,y:2.7,z:500/U,color:0xb1e5ff,power:26,distance:6.4},
  ],
  sealedGates:{x:1141/U,z:564/U,yaw:Math.PI/2,halfWidth:55/U,depthScale:.46,timer:[1118/U,.027,500/U]},
  update(frame){
   const {time,dt,reducedMotion,exitOpen,snapExit}=frame;
   const moved=tracking?.(frame)??false;
   const eyeMoved=swivel?.(reducedMotion?-.38:-.38+.27*Math.sin(time*.58),snapExit)??false;
   const doorMoved=door?.update(dt,exitOpen,snapExit)??false;
   glow.update(frame);
   return doorMoved||eyeMoved||moved;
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
