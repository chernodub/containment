import * as T from 'three';
import type {MapBuilder,MapLight} from './contract';
import {lightCeiling,litByMap} from './light';
import {loadMapModel,shine,type TintCopy} from './model';
import {slidingDoor} from './door';
import {coldVapour} from './vapour';
import {hoistReceiver} from './hoistReceiver';
import {bayRecovery} from './bayRecovery';
import {hatchGlow} from './hatches';

/**
 * Cold light falls almost straight down through the hoist shaft in the ceiling.
 * It fills the open pod, which lies on its back, and slides past the sleepers,
 * who stand upright: that alone makes one pod bright and thirty dark.
 */
const LIGHT:MapLight={
 ambient:{sky:0x5d7fa6,ground:0x1d2a38,intensity:1.1},
 key:{color:0xd8edff,intensity:3.4,from:[-2.5,20,-2.2]},
 fill:{color:0x4f86c6,intensity:.75,from:[6,10,14]},
 rim:{color:0x9fd2ff,intensity:.25,from:[-8,6,-10]},
 actors:.75,
 outside:0x04070b,
 // The two banks share a soft wash. The second catches the sill heater.
 washes:[
  {x:17.2,z:24.84,width:13.6,depth:1.75,soft:3.9,color:0xa9d0ee,strength:.62},
  {x:15.38,z:3.03,width:1.7,depth:1.04,soft:3.52,color:0x83cbea,strength:.77},
 ],
};
/** Sleepers sink into the dark with every tier, and make room round the open pod. */
const sleeper:TintCopy=(name,at,color)=>{
 if(name.startsWith('vault-port')){
  color.setRGB(.37,.68,1).multiplyScalar(.77*Math.pow(.73,Math.max(0,(-at.y-2.6)/.4)));
  return;
 }
 if(!name.startsWith('pod'))return;
 const depth=Math.max(0,(-at.y-3.4)/3.2),near=Math.max(0,1-Math.abs(at.x-16.6)/2.6);
 // Jacket replacements arrived in three batches. Keep the lamp and pane
 // independent of the enamel so every occupied berth still reads as live.
 const bay=Math.round((at.x-10.975)/1.75),row=Math.round((-at.y-2.1)/3.2);
 const batch=(bay+2*row)%5;
 if(batch===0||batch===3)color.setRGB(.48,.88,.86);
 else if(batch===2)color.setRGB(.86,.84,.80);
 else color.setRGB(.59,.75,1);
 color.multiplyScalar((batch===1 ? .49 : .70)*Math.pow(.45,depth)*(1-.55*near));
};

/** Only the two continuous floor meshes use this finish. The cork is made
 * from compressed flecks, the plates have been brushed along the rolling axis. */
function floorFinish(cork:boolean){
 const material=litByMap(new T.MeshStandardMaterial({
  name:cork?'recovery-cork':'rolled-deck',vertexColors:true,
  roughness:cork ? .83 : .55,metalness:cork ? 0 : .15,
 }));
 material.userData.mapFinish=true;
 const compile=material.onBeforeCompile,key=material.customProgramCacheKey();
 material.onBeforeCompile=(shader,renderer)=>{
  compile.call(material,shader,renderer);
  shader.uniforms.bayGrain={value:cork?new T.Vector2(23,26):new T.Vector2(35,12)};
  shader.vertexShader='varying vec2 bayFloor;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   bayFloor=(modelMatrix*vec4(transformed,1.)).xz;
  `);
  shader.fragmentShader=`
   varying vec2 bayFloor;
   uniform vec2 bayGrain;
   float chip(vec2 p){
    vec3 u=fract(p.xyx*vec3(.1031,.1030,.0973));
    u+=dot(u,u.yzx+33.33);
    return fract((u.x+u.y)*u.z);
   }
   float aggregate(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(chip(i),chip(i+vec2(1,0)),f.x),
               mix(chip(i+vec2(0,1)),chip(i+1.),f.x),f.y);
   }
  `+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 grit=bayFloor*bayGrain;
   float grain=aggregate(grit);
   float small=1.-smoothstep(.48,1.,max(fwidth(grit.x),fwidth(grit.y)));
   diffuseColor.rgb*=.79+.24*aggregate(bayFloor*1.78)+.18*aggregate(bayFloor*7.7)
                     +small*(.21*(grain-.5)+.18*smoothstep(.83,.96,grain));
  `);
 };
 material.customProgramCacheKey=()=>key+':awakening-floor';
 return material;
}

export const awakeningBay:MapBuilder=plan=>{
 const root=new T.Group();root.name='map-'+plan.id;
 const eye=hoistReceiver(root);
 const recovery=bayRecovery(root,LIGHT.washes!);
 const thawClock=new T.Uniform(0);
 let exit:ReturnType<typeof slidingDoor>|undefined;
 const ready=loadMapModel(plan.id,sleeper).then(model=>{
  root.add(model);
  for(const name of ['clinic-floor','thaw-deck']){
   const mesh=model.getObjectByName(name);
   if(mesh instanceof T.Mesh)mesh.material=floorFinish(name==='clinic-floor');
  }
  const water=model.getObjectByName('meltwater');
  if(water instanceof T.Mesh){
   water.userData.ragdollCollision=false;
   const runoff=litByMap(new T.MeshStandardMaterial({name:'runoff',vertexColors:true,roughness:.14,metalness:.26}));
   runoff.userData.mapFinish=true;
   const prevC=runoff.onBeforeCompile,prevK=runoff.customProgramCacheKey();
   runoff.onBeforeCompile=(shader,renderer)=>{
    prevC.call(runoff,shader,renderer);
    shader.uniforms.thawTime=thawClock;
    shader.vertexShader='varying vec3 thawPos;\n'+shader.vertexShader.replace('#include <project_vertex>',`
     #include <project_vertex>
     thawPos=(modelMatrix*vec4(transformed,1.)).xyz;
    `);
    shader.fragmentShader='varying vec3 thawPos;\nuniform float thawTime;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
     #include <emissivemap_fragment>
     vec2 tp=thawPos.xz*4.2;
     float rA=sin(tp.x*3.4+thawTime*0.85+cos(tp.y*2.8-thawTime*0.6));
     float rB=cos(tp.y*3.7-thawTime*0.72+sin(tp.x*3.1+thawTime*0.5));
     float caustic=pow(clamp(0.5+0.5*rA*rB,0.,1.),4.5);
     vec3 tN=normalize(vec3(0.08*rA,1.,0.08*rB));
     vec3 tV=normalize(cameraPosition-thawPos);
     float tFres=pow(1.-clamp(dot(tN,tV),0.,1.),2.8);
     totalEmissiveRadiance+=vec3(0.14,0.34,0.48)*caustic*0.32+vec3(0.12,0.24,0.36)*tFres*0.50;
    `);
   };
   runoff.customProgramCacheKey=()=>prevK+':thaw-caustics';
   water.material=runoff;
  }
  shine(model,'doctor-lamp',5);
  exit=slidingDoor(model);
 });
 // The open pod pours cold: part of it sinks into the well, the rest creeps over the kerb to the soldier's feet.
 const vapour=coldVapour([
  {from:[16.56,.8,15.9],width:.8,to:[15.2,.14,20],count:14,seconds:11},
  {from:[16.56,.8,15.9],width:.8,to:[17.9,.14,19.8],count:14,seconds:10},
  {from:[16.56,.5,15.3],width:1.2,to:[16.5,-6,14.6],count:12,seconds:7},
 ],0x9fd0ee,.20);
 root.add(vapour.mesh);
 const hatches=hatchGlow(plan.hatches,{'stitched cut':[40.1,23.9]});root.add(hatches.mesh);
 // Down the hoist shaft into the well, ending on its kerb.
 root.add(lightCeiling(LIGHT,plan.width/32,plan.height/32,[
  [14.2,10,4.8,6.22,.01],
 ]));
 return {
  // The hoist throws three cold panes across the thaw rail. The therapy lamp stays warm.
  deckLight:{
   beyond:0x85dcff,
   shade:0x424f60,
   pools:[[540,514,335,220,0x36628e],[1036,264,238,361,0x633117],[1040,740,290,378,0x291e14]],
   beams:[[373,421,749,957,335,3,0x537899],[1240,126,816,485,170,2,0x904d1b]],
  },
  root,state:'ready',ready,
  light:LIGHT,
  lamps:[
   // The morning lamp, cold light out of the open pod, the doctor's lamp at the door, the walking rails.
   {x:36.6,y:12.5,z:8,color:0xffb987,power:1250,distance:27},
   {x:16.6,y:4.2,z:16.6,color:0xbfe9ff,power:130,distance:6.9},
   {x:28.8,y:4,z:3,color:0xffb26a,power:330,distance:7},
   {x:35.5,y:9,z:29.5,color:0xffbe8c,power:360,distance:14.4},
  ],
  update(frame){
   const {time,dt,exitOpen,snapExit,reducedMotion,campaign}=frame;
   eye.update(campaign,reducedMotion);
   recovery.update(campaign,reducedMotion);
   const doorMoved=exit?.update(dt,exitOpen,snapExit)??false;
   if(!reducedMotion){thawClock.value=time;vapour.update(time);}
   hatches.update(frame);
   return doorMoved;
  },
  dispose(){
   vapour.dispose();hatches.dispose();
   const materials=new Set<T.Material>();
   root.traverse(o=>{
    if(o instanceof T.InstancedMesh)o.dispose();
    if(o instanceof T.Mesh)materials.add(o.material);
   });
   materials.forEach(m=>m.dispose());
  },
 };
};
