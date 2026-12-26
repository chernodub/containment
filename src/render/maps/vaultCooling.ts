import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {MapFrame,MapWash} from './contract';
import {litByMap,setMapWashes} from './light';
import {Fittings,place} from './campaignProps';
import {pose} from './hardware';

/** A pair of paper labels, tied to the surgical tape on 042 and the clamp on 043.
 * One small atlas for the hand-drawn pear and the two passenger names. */
function luggageTags(){
 const paper=document.createElement('canvas');
 paper.width=512;
 paper.height=384;
 const ink=paper.getContext('2d')!;
 ink.textAlign='center';
 for(const [i,name] of ['OREN','MARA'].entries()){
  ink.save();
  ink.translate(i*256,0);
  ink.fillStyle=i?'#ffe9ba':'#efe2c8';
  ink.fillRect(0,0,256,384);
  ink.fillStyle='#af5129';
  ink.fillRect(0,350,256,10);
  ink.fillRect(0,366,256,4);
  ink.fillStyle='#43372b';
  ink.font='700 76px "Barlow Condensed", sans-serif';
  ink.fillText(name,128,337,220);
  ink.font='700 38px "Barlow Condensed", sans-serif';
  ink.fillText(i?'042':'043',128,105);
  if(!i){
   ink.strokeStyle='#795936';
   ink.lineWidth=4;
   for(const y of [142,189,236]){
    ink.beginPath();
    ink.moveTo(32,y);ink.lineTo(224,y);
    ink.stroke();
   }
   ink.restore();
   continue;
  }
  ink.lineJoin='round';
  ink.beginPath();
  ink.moveTo(124,137);
  ink.bezierCurveTo(87,141,108,158,73,186);
  ink.bezierCurveTo(32,228,77,265,126,252);
  ink.bezierCurveTo(171,269,223,227,178,180);
  ink.bezierCurveTo(153,154,158,132,124,137);
  ink.lineWidth=10;ink.strokeStyle='#303c1c';ink.stroke();
  ink.fillStyle='#a5c124';ink.fill();
  ink.fillStyle='#354522';
  ink.fill(new Path2D('M121 146 L105 113 L117 111 L129 134 Q148 106 198 116 Q178 140 134 137 L131 145Z'));
  ink.restore();
 }
 ink.fillStyle='#fff';
 ink.fillRect(0,0,12,12);
 const texture=new T.CanvasTexture(paper);
 texture.colorSpace=T.SRGBColorSpace;

 const parts:T.BufferGeometry[]=[];
 function part(geometry:T.BufferGeometry,mara:boolean,color:number,print=false){
  const count=geometry.getAttribute('position').count,tint=new T.Color(color);
  const colors=new T.BufferAttribute(new Float32Array(count*3),3);
  const {position,uv,normal}=geometry.attributes;
  for(let i=0;i<count;i++){
   colors.setXYZ(i,tint.r,tint.g,tint.b);
   if(print&&normal.getZ(i)>.9){
    uv.setXY(i,(mara ? .5 : 0)+.25+.49*position.getX(i)/.33,.5+.98*(position.getY(i)+.026)/.45);
   }else uv.setXY(i,.012,.986);
  }
  geometry.setAttribute('color',colors);
  geometry.applyMatrix4(mara?maraPose:orenPose);
  if(geometry.index){parts.push(geometry.toNonIndexed());geometry.dispose();}
  else parts.push(geometry);
 }
 const maraPose=new T.Matrix4().makeRotationFromEuler(new T.Euler(-.21,.06,-.13)).setPosition(17.943,-1.553,27.232);
 const orenPose=new T.Matrix4().makeRotationFromEuler(new T.Euler(-.24,-.08,.11)).setPosition(16.45,-1.583,27.24);
 const card=new T.Shape();
 card.moveTo(-.165,.123).lineTo(-.093,.199).lineTo(.093,.199).lineTo(.165,.123)
  .lineTo(.165,-.251).lineTo(-.165,-.251).closePath();
 card.holes.push(new T.Path().absarc(0,.154,.023,0,Math.PI*2,false));
 for(const mara of [false,true]){
  part(new T.ExtrudeGeometry(card,{depth:.014,bevelEnabled:false,curveSegments:8}).translate(0,0,-.014),mara,0xffffff,true);
  part(new T.TorusGeometry(.025,.008,5,12).translate(0,.154,0),mara,0x6a4830);
  const loop=new T.CatmullRomCurve3([
   mara?new T.Vector3(-.06,.286,-.178):new T.Vector3(-.105,.364,-.02),
   new T.Vector3(-.075,.25,.016),new T.Vector3(0,.159,.012),new T.Vector3(.006,.17,-.022),
   mara?new T.Vector3(-.027,.255,-.188):new T.Vector3(-.081,.344,-.034),
  ]);
  part(new T.TubeGeometry(loop,15,.008,5,false),mara,0xc96b35);
 }
 const geometry=mergeGeometries(parts);
 parts.forEach(part=>part.dispose());
 const material=litByMap(new T.MeshStandardMaterial({name:'luggage-tags',vertexColors:true,map:texture,roughness:.81}));
 const mesh=new T.Mesh(geometry,material);
 mesh.name='vale-labels';
 mesh.userData.ragdollCollision=false;
 mesh.visible=false;
 return mesh;
}

/**
 * The console bars, the single taped pod, all instanced lenses and the distant
 * life lights are already in the room. Colour those vertices in their existing
 * passes. No new lights or mesh swaps when the pump is turned on.
 */
function coolingCircuit(model:T.Object3D){
 const supply=new T.Uniform(new T.Vector4(-2,0,0,-1));
 const seen=new Set<T.Material>();
 model.traverse(o=>{
  if(!(o instanceof T.Mesh)||o.material.name!=='glow'||seen.has(o.material))return;
  const m=o.material as T.MeshBasicMaterial;
  seen.add(m);
  const compile=m.onBeforeCompile,key=m.customProgramCacheKey();
  m.onBeforeCompile=(shader,renderer)=>{
   compile.call(m,shader,renderer);
   shader.uniforms.vaultSupply=supply;
   shader.vertexShader='uniform vec4 vaultSupply;\n'+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    if(vaultSupply.x>-1.5){
     vec4 lamp=vec4(transformed,1.);
     #ifdef USE_INSTANCING
      lamp=instanceMatrix*lamp;
     #endif
     lamp=modelMatrix*lamp;
     bool gauge=lamp.x>25.4 && lamp.x<26.2 && lamp.z>11.5 && lamp.z<14.7 && lamp.y>1.1 && lamp.y<1.5;
     if(lamp.y<-.5 || gauge){
      // Three gauges in the overlook, then the north nave, then the south
      // manifold. Each deep tier comes up just behind the one above it.
      float across=clamp((25.2-lamp.x)/15.4,0.,1.);
      float start=gauge ? .13*(14.7-lamp.z) :
       (lamp.z<21. ? .28+1.35*across : 1.83+1.15*across)+.018*max(0.,-lamp.y-2.);
      float t=vaultSupply.x-start;
      float online=smoothstep(-.075,.085,t);
      float surge=(1.-smoothstep(.0,.48,t))*vaultSupply.z;
      // Amber never goes dark. Every passenger is still alive.
      vec3 alarm=vec3(1.,.092,.009)*vaultSupply.y;
      vec3 cold=mix(vColor.rgb,vec3(.07,.96,.78),.52)+surge*vec3(.23,1.9,1.3);
      vColor.rgb=mix(alarm,cold,online);
      if(lamp.z>27. && lamp.z<27.4 && lamp.y> -2. && lamp.x>15.9 && lamp.x<17.68){
       // The taped single keeps the same brightness as its instanced neighbour.
       bool mara=lamp.x>16.78;
       if(mara)vColor.rgb*=2.15;
       if(vaultSupply.w>=0.){
        // The soft double knock from the contact microphone. Two independent pulses.
        float phase=mod(vaultSupply.w-(mara?0.:.32),1.02);
        float pulse=smoothstep(.0,.046,phase)*(1.-smoothstep(.046,.2,phase))
         +.64*smoothstep(.18,.23,phase)*(1.-smoothstep(.23,.39,phase));
        vColor.rgb*=.72+.98*pulse;
       }
      }
     }
    }
   `);
  };
  m.customProgramCacheKey=()=>key+':vault-cooling';
 });
 return supply.value;
}

const restored=new Set(['vault-online','vault-mara','vault-promise','vault-exit']);

/** The spring-loaded circulation switch sits under the operator's thumb.
 * The latch answers the physical press before the relief wave hits the pods. */
function circulationSwitch(model:T.Group){
 const fittings=new Fittings();
 fittings.box(0x26373e,0,.019,0,.192,.064,.30,.03);
 for(const side of [-1,1])fittings.box(0x919999,0,.06,side*.132,.177,.081,.037,.01);
 const cage=place(fittings.mesh('circulation-cage'),865,422,.96);
 fittings.box(0xffffff,0,0,0,.139,.067,.199,.018);
 const key=place(fittings.mesh('circulation-switch'),865,422,1.05);
 model.add(cage,key);
 cage.visible=key.visible=false;
 return {
  update(scene:MapFrame['campaign'],online:boolean){
   cage.visible=key.visible=!!scene;
   if(!scene)return;
   const pushed=scene.beat==='vault-switch'?T.MathUtils.smoothstep(scene.seconds,.52,.7):
    scene.beat==='vault-restart'||online?1:0;
   key.position.y=1.069-pushed*.034;
   key.material.emissive.setRGB(1-pushed,.28+pushed*.66,.035+pushed*.77);
   key.material.color.copy(key.material.emissive);
   pose(key);
  },
 };
}
export function vaultCooling(model:T.Group,ordinary:readonly MapWash[]){
 const tag=luggageTags(),supply=coolingCircuit(model);
 const control=circulationSwitch(model);
 model.add(tag);
 const north={x:26,z:13.2,width:2.5,depth:3.2,soft:3.8,color:0xff541d,strength:1};
 const south={x:16.78,z:27.2,width:2.2,depth:.9,soft:2.2,color:0xff541d,strength:1};
 const washes=[north,south],spare=[ordinary[0],south];
 const amber=new T.Color(0xff541d),ice=new T.Color(0x67f2ff),mix=new T.Color();
 // Spill the travelling light onto the porcelain around the live hardware.
 // Restored waves broaden, leaving the two banks gently lit in the same colour.
 function bank(wash:typeof north,time:number,x:number,z:number,pulse:number,reduced:boolean){
  const duration=wash===north?1.35:1.15;
  const u=T.MathUtils.clamp(time/duration,0,1);
  const firing=T.MathUtils.smoothstep(time,-.2,.15);
  const settle=T.MathUtils.smoothstep(time,duration-.18,duration+.35);
  const sweep=reduced?0:firing*(1-settle);
  wash.x=x+(25.8-16*u-x)*sweep;
  wash.z=z+(10.35-z)*sweep*(wash===north?1:0);
  wash.width=(wash===north?2.5:2.2)+settle*2;
  wash.color=mix.copy(amber).lerp(ice,firing).getHex();
  wash.strength=(1.34+.3*pulse)*(1-firing)+firing*1.35+6.6*sweep;
 }
 function update({campaign:scene,reducedMotion:reduced,snapExit,cleared,time}:MapFrame){
  const online=!!scene&&(restored.has(scene.beat)||scene.stage==='finale'||(scene.stage==='combat'&&cleared));
  control.update(scene,online);
  if(!scene){
   if(tag.visible||snapExit)setMapWashes(ordinary);
   tag.visible=false;supply.x=-2;
   return;
  }
  tag.visible=true;
  const t=scene.beat==='vault-restart'?scene.seconds:online?4:-1;
  const pulse=reduced?0:Math.sin((scene.stage==='combat'?time:scene.time)*3.1);
  const listen=scene.beat==='vault-reserve'||scene.beat==='vault-online'||scene.stage==='finale';
  supply.set(t,.84+.28*pulse,reduced?0:1,listen&&!reduced?scene.seconds:-1);
  bank(north,t-.28,26,13.2,pulse,reduced);
  bank(south,t-1.83,16.78,27.2,pulse,reduced);
  setMapWashes(scene.beat==='vault-spare'?spare:washes);
 }
 return {update,dispose:()=>tag.material.map?.dispose()};
}
