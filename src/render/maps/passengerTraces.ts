import * as T from 'three';
import type {MapFrame,MapWash} from './contract';
import {smooth,text} from './campaignProps';
import {setMapWashes} from './light';
import {applySurfacePolygonOffset} from '../world/surfaceDepthLayers';

/** The repeater's inspection page. A single upload under the existing
 * sight glass. The phosphor sweeps across the printed contacts on the GPU. */
function traces(state:T.Uniform<T.Vector4>){
 const page=document.createElement('canvas');
 page.width=512;
 page.height=384;
 const c=page.getContext('2d')!;
 c.fillStyle='#061423';c.fillRect(0,0,512,384);
 c.textAlign='center';
 text(c,'4,111',94,79,92,161,'#9bfff1');
 text(c,'ALIVE',231,77,51,105,'#def8fb');
 c.fillStyle='#628590';c.fillRect(304,18,3,68);
 text(c,'PURGE',406,42,37,156,'#cce2ed');
 text(c,'IDLE',406,86,51,154,'#f3d9ac');
 c.lineJoin='round';
 for(const [i,name] of ['MARA','OREN','TALA'].entries()){
  const top=100+i*92,y=top+51;
  const ink=['#64ffcb','#6ce5ff','#bde3ed'][i];
  c.fillStyle='#355562';c.fillRect(12,top,488,2);
  text(c,['042','043','508'][i],50,y+11,43,76,ink);
  text(c,name,146,y+11,43,107,'#f3ffff');
  c.fillStyle='#183440';
  for(let n=0;n<11;n++)c.fillRect(214+n*28,top+9,1,74);
  for(let n=0;n<3;n++)c.fillRect(214,top+19+n*26,280,1);
  c.beginPath();c.moveTo(214,y);
  for(let n=0;n<2;n++){
   const x=214+n*140;
   c.bezierCurveTo(x+9,y,x+10,y-12,x+20,y-5);
   c.lineTo(x+28,y+1);c.lineTo(x+31,y+10);
   c.lineTo(x+37,y-36+i*3);c.lineTo(x+43,y+20-i*2);c.lineTo(x+50,y);
   c.bezierCurveTo(x+68,y+4,x+74,y-20+i*3,x+87,y-5);
   c.bezierCurveTo(x+95,y+5,x+109,y-2,x+140,y);
  }
  c.strokeStyle=ink;c.lineWidth=5;c.stroke();
 }
 const map=new T.CanvasTexture(page);
 map.colorSpace=T.SRGBColorSpace;
 const m=new T.MeshBasicMaterial({name:'passenger-traces',map});
 applySurfacePolygonOffset(m,'recessedDisplay');
 m.customProgramCacheKey=()=>'annulus-repeater';
 m.onBeforeCompile=shader=>{
  shader.uniforms.contact=state;
  shader.fragmentShader='uniform vec4 contact;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   #ifdef USE_MAP
    vec2 p=vec2(vMapUv.x,1.-vMapUv.y)*vec2(512.,384.);
    float row=floor((p.y-100.)/92.);
    if(row>=0.&&row<3.){
     float t=row<.5?contact.x:(row<1.5?contact.y:contact.z);
     float phase=fract(.132+t/2.04);
     float lead=fract(phase-(p.x-214.)/280.);
     float glow=(1.-smoothstep(.0,.25,lead))*contact.w;
     float trace=smoothstep(208.,214.,p.x);
     float level=mix(1.,.88+1.85*glow,trace);
     diffuseColor.rgb=mix(vec3(.002,.009,.017),level*diffuseColor.rgb,smoothstep(-.04,.18,t));
    }
   #endif
  `);
 };
 m.addEventListener('dispose',()=>map.dispose());
 return m;
}

/** All three contacts are on the original instrument, beneath the glass.
 * The return pulses are offset just as they were at the two vault tags. */
function pilotLights(model:T.Group){
 const glow=new T.Uniform(new T.Vector3(-1,0,0));
 model.getObjectByName('trim')?.traverse(o=>{
  if(!(o instanceof T.Mesh)||o.material.name!=='glow')return;
  const m=o.material as T.MeshBasicMaterial;
  const previous=m.onBeforeCompile,key=m.customProgramCacheKey();
  m.customProgramCacheKey=()=>key+':repeater-lenses';
  m.onBeforeCompile=(shader,renderer)=>{
   previous.call(m,shader,renderer);
   shader.uniforms.readings=glow;
   shader.vertexShader='uniform vec3 readings;\n'+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    if(readings.x>=0.){
     vec3 q=(modelMatrix*vec4(transformed,1.)).xyz;
     vec2 face=q.xz*32.-vec2(233.,358.);
     if(q.y>.79&&q.y<.89&&abs(face.x)<23.&&abs(face.y)<4.){
      float value=face.x< -8.?readings.x:(face.x<8.?readings.y:readings.z);
      vColor.rgb*=.23+1.89*value;
     }
    }
   `);
  };
 });
 return glow.value;
}

function contact(t:number,reduced:boolean){
 if(t<0)return 0;
 if(reduced)return .53;
 const phase=t%1.02;
 return .21+.73*smooth(phase,0,.046)*(1-smooth(phase,.046,.2))
  +.47*smooth(phase,.18,.23)*(1-smooth(phase,.23,.39));
}

export function passengerTraces(model:T.Group,face:T.Mesh,ordinary:readonly MapWash[]){
 const state=new T.Uniform(new T.Vector4());
 const display=new T.Mesh(face.geometry,traces(state));
 display.position.copy(face.position);display.rotation.copy(face.rotation);
 display.name='vale-and-mori';display.visible=false;
 display.userData.ragdollCollision=false;
 model.add(display);
 const lenses=pilotLights(model);
 const lamp={x:233/32,z:348/32,width:1.75,depth:1.96,soft:1.72,color:0x78edff,strength:1};
 const lights=[ordinary[0],lamp];
 function update({campaign:scene,reducedMotion:reduced,cleared}:MapFrame){
  const pair=scene?.beat==='pulse-pair',listening=scene?.beat==='pulse-ready';
  const viewed=pair||listening||!!(scene?.stage==='combat'&&cleared);
  if(!viewed){
   if(display.visible)setMapWashes(ordinary);
   display.visible=false;face.visible=true;
   lenses.x=-1;
   return;
  }
  face.visible=false;display.visible=true;
  const t=pair?scene.seconds:listening?3.2+scene.seconds:9;
  // Bring up Mori's contact with the recording, even if the player advanced
  // past the first sentence or skipped the exchange altogether.
  const hear=!pair&&(!listening||(scene.lineIndex??0)>0);
  const tala=!hear?-1:listening&&scene.lineIndex===1&&!reduced?scene.lineAge??0:1.55;
  const mara=t,oren=t-.32;
  state.value.set(mara,oren,tala,reduced?0:1);
  lenses.set(contact(mara,reduced),contact(oren,reduced),contact(tala,reduced));
  lamp.strength=.98+.5*lenses.x+.41*lenses.y+.35*lenses.z;
  setMapWashes(lights);
 }
 return {update};
}
