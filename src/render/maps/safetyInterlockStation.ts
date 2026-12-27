import * as T from 'three';
import type {MapBuilder,MapFrame} from './contract';
import {articulate,pivot,pose} from './hardware';
import {slidingDoor} from './door';
import {hatchGlow} from './hatches';
import {cameraSwivel,glazedDeck,loadMapModel,shine} from './model';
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

/** The narrow copy that runs over the two impressions on the archive bed.
 * The type stays registered to the stock while the leading edge feeds out. */
function safetyRecord(){
 const paper=document.createElement('canvas');
 paper.width=1152;paper.height=512;
 const ink=paper.getContext('2d')!;
 ink.fillStyle='#e6d9b3';
 ink.fillRect(0,0,1152,512);
 ink.fillStyle='#a57f55';
 for(const x of [51,1100]){
  ink.fillRect(x,0,3,512);
  for(let y=29;y<512;y+=65){
   ink.beginPath();ink.arc(x<100?27:1125,y,11,0,Math.PI*2);ink.fill();
  }
 }
 const rows=[
  ['03:14:08','PURGE','0 SURVIVORS'],
  ['03:14:10','READ','PURSER'],
  ['03:16:42','WAKE','POD 4112'],
 ];
 for(const [i,[at,event,record]] of rows.entries()){
  const y=135+i*149;
  ink.fillStyle='#927a54';
  ink.fillRect(71,y-107,1008,3);
  ink.fillStyle='#23231e';
  ink.font='700 92px "Barlow Condensed", sans-serif';
  ink.fillText(at,81,y,286);
  ink.fillText(event,405,y,194);
  ink.fillText('/',626,y);
  ink.fillStyle=i===0?'#971e13':'#26231f';
  ink.fillText(record,685,y,388);
 }
 ink.fillStyle='#927a54';
 ink.fillRect(71,475,1008,3);
 const map=new T.CanvasTexture(paper);
 map.colorSpace=T.SRGBColorSpace;
 map.anisotropy=4;
 const material=litByMap(new T.MeshStandardMaterial({name:'safety-record',map,roughness:.88}));
 const width=.976;
 const web=new T.BoxGeometry(1,.014,width,48);
 const {position,normal,uv}=web.attributes;
 for(let i=0;i<position.count;i++){
  const u=position.getX(i)+.5;
  // Shallow curl at the cut edge and a little spring over the two seals.
  const raised=.024*Math.pow(1-u,12)+.008*Math.sin(u*Math.PI*2);
  position.setXYZ(i,u-1,position.getY(i)+raised,position.getZ(i));
  if(normal.getY(i)>.9)uv.setXY(i,u,.5-position.getZ(i)/width);
  else uv.setXY(i,0,.99);
 }
 web.computeVertexNormals();
 const slip=new T.Mesh(web,material);
 slip.name='safety-record';
 slip.userData.ragdollCollision=false;
 slip.position.set(812/U+.794,1.639,654/U);
 slip.castShadow=true;
 slip.visible=false;
 return slip;
}

const printed=new Set(['audit-proof','audit-ask','audit-wait','audit-answer','audit-quiet','audit-cost','audit-exit']);
function stripReader(model:T.Group){
 const reel=pivot('archive-reel',812/U+1.79,1.99,654/U);
 const active=articulate(model,[reel],p=>{
  const z=p.z-reel.position.z;
  if(z<.64||z>.83)return;
  const r2=(p.x-reel.position.x)**2+(p.y-reel.position.y)**2;
  if(r2>.19**2&&r2<.61**2)return reel;
 });
 const slip=safetyRecord();
 model.add(slip);
 let last=0;
 function update({campaign:scene,reducedMotion:reduced,cleared}:MapFrame){
  let feed=0;
  if(scene?.beat==='audit-print'){
   // Five strokes of the ratchet, in phase with the die. Leave the last
   // eight tenths of the shot for reading the order of the three strikes.
   const t=T.MathUtils.clamp((scene.seconds-.073)/1.69,0,1)*5;
   feed=reduced?1:(Math.floor(t)+T.MathUtils.smoothstep(t%1,0,.83))/5;
  }else if(scene&&(printed.has(scene.beat)||(scene.stage==='combat'&&cleared)))feed=1;
  if(last===feed)return false;
  last=feed;
  active(feed>0);
  slip.visible=feed>0;
  if(feed>0){
   const length=2.286*feed;
   reel.rotation.z=length/.636;
   pose(reel);
   slip.scale.x=length;
   slip.material.map!.repeat.x=feed;
   pose(slip);
  }
  return true;
 }
 return {update,dispose:()=>slip.material.map?.dispose()};
}

/** The witness glances up from the recorder, holds the operator's gaze,
 * then looks just past them. Only the hood tips. The brass post stays seated. */
function witness(model:T.Group){
 const pan=cameraSwivel(model),eye=model.getObjectByName('eye');
 const hood=eye?.getObjectByName('eye-mesh');
 const head=new T.Group();
 head.name='witness-tilt';
 let lamp:T.MeshBasicMaterial|undefined;
 if(eye&&hood){
  for(const piece of [...hood.children]){
   if(!(piece instanceof T.Mesh))continue;
   if(piece.material.name==='metal')eye.attach(piece);
   if(piece.material.name==='glow')lamp=piece.material;
  }
  eye.add(head);
  head.add(hood);
 }
 const power=lamp?.color.r??1;
 // The kit casts the front ring 14 degrees east and 29 degrees below level.
 const angle=T.MathUtils.degToRad(14),axis=new T.Vector3(Math.cos(angle),0,-Math.sin(angle));
 const smooth=T.MathUtils.smoothstep;
 let tilt=0;
 return ({campaign:scene,time,reducedMotion:reduced,snapExit}:MapFrame)=>{
  const t=scene?.seconds??0,beat=scene?.beat;
  const observing=beat==='audit-ask'||beat==='audit-wait'||beat==='audit-answer'||
   beat==='audit-quiet'||beat==='audit-cost';
  let yaw=reduced?0:.14*Math.sin(time*.66),pitch=0,light=power;
  if(observing){
   const attention=beat==='audit-ask'&&!reduced?smooth(t,.16,.98):1;
   const lift=beat==='audit-ask'&&!reduced?smooth(t,.27,1.22):1;
   const avert=reduced?0:beat==='audit-answer'?smooth(t,.42,1.4):beat==='audit-quiet'||beat==='audit-cost'?1:0;
   const hold=beat==='audit-cost'&&!reduced?1-smooth(t,.37,1.81):1;
   yaw=(-.465*attention+.17*avert)*hold;
   pitch=(-.48-.565*lift+.136*avert)*hold;
   light+=(.23*attention-.51*avert)*hold;
  }else if(beat==='audit-proof'||beat==='audit-print'){
   yaw=0;
   if(beat==='audit-proof'&&!reduced)pitch=-.48*smooth(t,.25,1.57);
  }
  lamp?.color.setScalar(light);
  const turned=pan(yaw,snapExit);
  if(pitch===tilt)return turned;
  tilt=pitch;
  head.quaternion.setFromAxisAngle(axis,tilt);
  pose(head);
  return true;
 };
}

/** The fraction of a beat is time earned at the west post. Stepping
 * outside, pausing or re-entering leaves both parts on the same tooth. */
function escapement(model:T.Group){
 const wheel=model.getObjectByName('hold-wheel'),pawl=model.getObjectByName('hold-pawl');
 if(!wheel||!pawl)return;
 // The stationary seat and spindle cast the shadow and support debris.
 for(const part of [wheel,pawl])part.traverse(child=>{
  child.castShadow=false;
  child.userData.ragdollCollision=false;
 });
 const smooth=T.MathUtils.smoothstep;
 let position=0;
 return ({encounterProgress=0,reducedMotion}:MapFrame)=>{
  const teeth=reducedMotion?0:(encounterProgress%1)*12;
  if(position===teeth)return;
  position=teeth;
  const phase=smooth(teeth%1,.08,.92);
  wheel.rotation.y=-(Math.floor(teeth)+phase)*Math.PI/6;
  // Match the roller and cam generated in parts/escapement.py.
  pawl.rotation.y=.244*smooth(phase,0,.68)*(1-smooth(phase,.68,1));
  pose(wheel);
  pose(pawl);
 };
}

export const safetyInterlockStation:MapBuilder=plan=>{
 const root=new T.Group();
 root.name='map-'+plan.id;
 const x=24,{y}=plan.exit;
 const glow=hatchGlow(plan.hatches);
 glow.mesh.userData.ragdollCollision=false;
 root.add(glow.mesh);
 let door:ReturnType<typeof slidingDoor>|undefined;
 let swivel:ReturnType<typeof witness>|undefined;
 let reader:ReturnType<typeof stripReader>|undefined;
 let ratchet:ReturnType<typeof escapement>;
 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  const floor=model.getObjectByName('archive-deck');
  if(floor instanceof T.Mesh){
   floor.material=floorFinish();
   glazedDeck(model,floor,.11,.29);
  }
  door=slidingDoor(model,62/U,'z');
  shine(model,'eye',2.2);
  swivel=witness(model);
  shine(model,'inspection',2.45);
  reader=stripReader(model);
  ratchet=escapement(model);
 });
 return {
  // Brass reflection on the protected side. Cool work light on the patrol path.
  deckLight:{
   beyond:0x87ffde,
   shade:0x454452,
   pools:[[734,540,326,342,0x76451a],[816,695,237,184,0x9b6829],[234,426,248,382,0x375d62],[744,150,452,157,0x4d553d]],
   beams:[[1178,347,860,691,195,3,0x8b7b55]],
  },
  root,state:'ready',ready,encounterProgress:true,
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
  update(frame){
   const {dt,exitOpen,snapExit}=frame;
   ratchet?.(frame);
   const fed=reader?.update(frame)??false;
   const doorMoved=door?.update(dt,exitOpen,snapExit)??false;
   const eyeMoved=swivel?.(frame)??false;
   glow.update(frame);
   return doorMoved||eyeMoved||fed;
  },
  dispose(){
   reader?.dispose();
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
