import * as T from 'three';
import {setStaticColliderParts} from '../StaticColliderParts';
import type {MapBuilder} from './contract';
import {litByMap} from './light';
import {slidingDoor} from './door';
import {hatchGlow} from './hatches';
import {loadMapModel} from './model';
import {copyingMill} from './copyingMill';

const U=32;

/** Planed stock. The skid comes off the lift and turns in front of the mill.
 * Coolant and resin collect under the jaws and the two ends of the chip bed. */
function millFloor(){
 const floor=litByMap(new T.MeshStandardMaterial({
  name:'mill-stock',vertexColors:true,metalness:.18,roughness:.7,
 }));
 floor.userData.mapFinish=true;
 const compile=floor.onBeforeCompile,key=floor.customProgramCacheKey();
 floor.customProgramCacheKey=()=>key+':mill-stock';
 floor.onBeforeCompile=(shader,renderer)=>{
  compile.call(floor,shader,renderer);
  shader.vertexShader='varying vec2 vMill;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   vMill=(modelMatrix*vec4(transformed,1.)).xz*32.;
  `);
  shader.fragmentShader=`
   varying vec2 vMill;
   float fleck(vec2 p){
    vec3 n=fract(p.xyx*vec3(.1031,.1030,.0973));
    n+=dot(n,n.yzx+33.33);
    return fract((n.x+n.y)*n.z);
   }
   float grain(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(fleck(i),fleck(i+vec2(1.,0.)),f.x),
               mix(fleck(i+vec2(0.,1.)),fleck(i+1.),f.x),f.y);
   }
   float stain(vec2 origin,vec2 span){return length((vMill-origin)/span);}
  `+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 p=vMill;
   float grit=grain(p*.72),bruise=grain(p*.111),brush=grain(p*vec2(.141,.43));
   float stainGrain=grain(p*.042+.14*bruise);
   vec2 turn=max(vec2(533.,p.y)-vec2(p.x,327.),0.);
   float radius=length(turn);
   float tyre=abs(abs(radius-113.+1.8*(bruise-.5))-21.);
   float tread=(1.-smoothstep(3.,11.,tyre))*(1.-smoothstep(478.,537.,p.x));
   float score=grain(vec2(radius*1.04,(p.x+p.y)*.055));
   float scratch=(1.-smoothstep(2.,5.,tyre))*smoothstep(.59,.91,score+.29*grit)*tread;
   float wax=min(min(stain(vec2(659,369),vec2(99,60)),stain(vec2(644,627),vec2(92,99))),
                 min(stain(vec2(954,554),vec2(80,76)),stain(vec2(1259,653),vec2(91,43))));
   float film=min(stain(vec2(431,665),vec2(98,132)),stain(vec2(551,361),vec2(93,56)));
   float broken=.46*(stainGrain-.5)+.23*(bruise-.5)+.075*(grit-.5);
   wax+=broken;
   film+=broken;
   float wet=1.-smoothstep(.57,.84,film);
   float lip=1.-smoothstep(.0,.088,abs(wax-.75));
   float resin=1.-smoothstep(.62,.85,wax);
   // Cross-knurl in the loading apron and the replaceable mat at the shear.
   float mat=step(337.,p.x)*step(p.x,599.)*step(536.,p.y)*step(p.y,806.);
   float apron=step(284.,p.x)*step(p.x,536.)*step(p.y,292.);
   vec2 cells=abs(fract(vec2(p.x+p.y,p.x-p.y)/6.7)-.5);
   float tooth=(mat+apron)*(1.-smoothstep(.11,.29,cells.x+.44*cells.y))*(1.-tread);
   diffuseColor.rgb*=.64+.28*grit+.22*bruise+.15*brush+.18*stainGrain+.31*tooth-.24*tread;
   diffuseColor.rgb+=vec3(.133,.121,.092)*scratch;
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.024,.068,.077),wet*.73);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.098,.039,.028),resin*.89);
   diffuseColor.rgb+=vec3(.106,.06,.021)*(.65*lip+resin*grit);
  `).replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   roughnessFactor=clamp(.78-.12*grit-.46*wet-.34*resin-.34*scratch,.17,.84);
  `).replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   float cut=tooth*clamp((fract((p.x+p.y)/6.7)-.5)*7.,-1.,1.);
   normal=normalize(normal+(viewMatrix[0].xyz+viewMatrix[2].xyz)*(.31*cut+.08*(grit-.5)));
  `);
 };
 return floor;
}

export const infestedWorkshop:MapBuilder=plan=>{
 const root=new T.Group();
 root.name='map-'+plan.id;
 const sap:T.MeshBasicMaterial[]=[];
 let door:ReturnType<typeof slidingDoor>|undefined;
 const washes=[
  {x:421/U,z:671/U,width:.74,depth:1.4,soft:3.16,color:0x8dd3ff,strength:1.36},
  {x:590/U,z:291/U,width:1.2,depth:.55,soft:3.52,color:0xffac55,strength:1.36},
 ];
 let mill:ReturnType<typeof copyingMill>|undefined;
 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  const floor=model.getObjectByName('stock'),guards=model.getObjectByName('guards');
  if(floor instanceof T.Mesh&&guards instanceof T.Mesh){
   floor.material=millFloor();
   const glass=guards.material as T.MeshStandardMaterial;
   glass.side=T.FrontSide;
   glass.opacity=.175;
   glass.roughness=.38;
   // Transparent covers still support a body between the retainer bars.
   guards.userData.ragdollCollision=false;
   setStaticColliderParts(floor,[
    {geometry:floor.geometry,matrix:new T.Matrix4(),name:floor.name},
    {geometry:guards.geometry,matrix:floor.matrixWorld.clone().invert().multiply(guards.matrixWorld),name:guards.name},
   ]);
  }
  const tissue=model.getObjectByName('tissue');
  if(tissue instanceof T.Mesh){
   const wet=litByMap(new T.MeshStandardMaterial({
    name:'fresh-resin',vertexColors:true,metalness:.06,roughness:.19,
   }));
   wet.userData.mapFinish=true;
   const prevC=wet.onBeforeCompile,prevK=wet.customProgramCacheKey();
   wet.onBeforeCompile=(shader,renderer)=>{
    prevC.call(wet,shader,renderer);
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
     if(surfacePaint.x>0.5){
      // Organic warm-magenta backlit SSS (#06) + wet mucus Fresnel rim (#07).
      float tNdotV=clamp(dot(geometryNormal,geometryViewDir),0.,1.);
      float tFres=pow(1.-tNdotV,2.6);
      vec3 sssLight=normalize(mat3(viewMatrix)*vec3(-8.,16.,6.));
      float sssWrap=pow(clamp(dot(geometryViewDir,-sssLight)*0.6+0.4,0.,1.),2.0);
      vec3 sssHue=mix(vec3(0.38,0.08,0.20),vec3(0.68,0.21,0.12),clamp(diffuseColor.r-diffuseColor.b,0.,1.));
      reflectedLight.indirectDiffuse+=sssHue*(0.15*sssWrap+0.10*(1.-tNdotV));
      reflectedLight.indirectSpecular+=vec3(0.24,0.16,0.22)*tFres*0.52;
     }
    `);
   };
   wet.customProgramCacheKey=()=>prevK+':workshop-tissue-sss';
   tissue.material=wet;
  }
  model.getObjectByName('lining')?.traverse(o=>{o.userData.ragdollCollision=false;});
  // Each window belongs to a different part of the continuous feed.
  // Leave the work lamp and lift on the model's shared glow material.
  for(let i=0;i<3;i++)model.getObjectByName('sap-'+i)?.traverse(o=>{
   if(o instanceof T.Mesh){
    const material=(o.material as T.MeshBasicMaterial).clone();
    o.material=material;
    sap.push(material);
   }
  });
  mill=copyingMill(model,washes);
  door=slidingDoor(model,52/U,'z');
 });
 const glow=hatchGlow(plan.hatches);
 glow.mesh.userData.ragdollCollision=false;
 root.add(glow.mesh);
 return {
  // The copying bed and still-live bench lights fight the green vat glow.
  deckLight:{
   shade:0x454256,
   pools:[[608,338,326,277,0x855139],[983,427,302,255,0x256654],[493,699,296,267,0x6a293c],[1223,557,205,163,0x678550]],
   beams:[[401,173,722,634,263,3,0x93a366]],
  },
  root,state:'ready',ready,
  light:{
   ambient:{sky:0xd9e6f4,ground:0x947699,intensity:.70},
   key:{color:0xffebd8,intensity:1.52,from:[-8,16,6]},
   fill:{color:0x8dd3c6,intensity:.72,from:[10,9,7]},
   rim:{color:0xc689b0,intensity:.86,from:[0,8,-11]},
   actors:.98,outside:0x0d1523,
   washes,
  },
  lamps:[
   {x:591/U,y:2.68,z:296/U,color:0xffdfa1,power:27,distance:4.28},
   {x:420/U,y:2.40,z:85/U,color:0xffdfad,power:30,distance:3.81},
   {x:1311/U,y:2.86,z:587/U,color:0x9fe5ff,power:38,distance:4.54},
   {x:949/U,y:1.38,z:565/U,color:0xffbf67,power:18,distance:2.2},
  ],
  update(frame){
   const {time,dt,reducedMotion,exitOpen,snapExit}=frame;
   glow.update(frame);
   const moved=mill?.update(frame)??false;
   for(let i=0;i<sap.length;i++){
    const swell=reducedMotion ? .5 : .5+.5*Math.sin(time*2.7-i*1.41);
    const off=mill?.coast??0;
    sap[i].color.setScalar(T.MathUtils.lerp(.91+.98*swell*swell,.085,T.MathUtils.smoothstep(off,.26+i*.46,.79+i*.46)));
   }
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
