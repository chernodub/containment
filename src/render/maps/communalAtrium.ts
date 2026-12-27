import * as T from 'three';
import type {SceneUpdate} from './campaignProps';
import {arrivalSunset} from './valeArrival';
import type {MapBuilder,MapLamp,MapLight} from './contract';
import {lightCeiling,litByMap,type Opening} from './light';
import {loadMapModel,shine} from './model';
import {slidingDoor} from './door';
import {hatchGlow} from './hatches';
import {applySurfacePolygonOffset} from '../world/surfaceDepthLayers';

const U=32;

/**
 * Cool botanical teal-slate ambient and fill keep the concentric terrazzo and
 * travertine deck clearly lighter than dark enemies without the weapon flashlight,
 * while the central sunset armillary ring and dusk horizon coves bathe the empty
 * reception court in a repeating New Earth dusk on High and Low.
 */
const LIGHT:MapLight={
 ambient:{sky:0x6996ae,ground:0x332332,intensity:1.25},
 key:{color:0xffb492,intensity:1.85,from:[-11,16,-9]},
 fill:{color:0x6ab7bd,intensity:1.07,from:[7,11,14]},
 rim:{color:0xff895d,intensity:.62,from:[-8,7,-10]},
 actors:.85,
 outside:0x04080c,
 washes:[
  // Central warm golden-rose sunset pool around the Great Tree & tapped basin.
  {x:21.25,z:20.5,width:5.8,depth:5.8,soft:4.5,color:0xff9b46,strength:.42},
  // The two long cove windows frame the door even without the High threshold lamp.
  {x:21.25,z:5.6,width:13.6,depth:4.7,soft:5.2,color:0xff8049,strength:.59},
 ],
};

const LAMPS:readonly MapLamp[]=[
 // 1. Central Sunset Armillary Ring Lamp — carries the repeating sunset focal pool on High and Low.
 {x:20.2,y:4.5,z:19.1,color:0xffb345,power:303,distance:7.1},
 // 2. West Arrival, Welcome Podium & SW Banquet Table Lamp (kept on Low).
 {x:11.6,y:4.6,z:20.6,color:0xffb35d,power:183,distance:7.3},
 // 3. North Security Airlock Threshold Work-Lamps.
 {x:21.25,y:4.4,z:3.2,color:0xff9d50,power:248,distance:7.0},
 // The east loggia lights the main fight. Keep the warm floor bounce
 // below the pack so pale heads and orange melee arcs stay distinct.
 {x:32.6,y:4.8,z:18.6,color:0xffac68,power:172,distance:7.6},
];

// Octagonal ceiling opening frames the circular rotunda and alcoves while leaving outer hull ribs in moody shadow.
const CEILING_OPENINGS:readonly Opening[]=[
 [1.6,1.5,38.1,36.5,7.0],
];

// Only the promenade and bridge stone share this finish. The Blender mesh carries
// the slab joints, traffic polish, wet margins and reflected light. Cut shells
// range from grit to thumb-sized chips, fixed in metres across triangle edges.
function finishPaving(model:T.Group){
 const floor=model.getObjectByName('paving');
 if(!(floor instanceof T.Mesh))return;
 const material=litByMap(new T.MeshStandardMaterial({
  name:'atrium-terrazzo',vertexColors:true,roughness:.48,metalness:.12,
 }));
 material.userData.mapFinish=true;
 const compile=material.onBeforeCompile,key=material.customProgramCacheKey();
 material.onBeforeCompile=(shader,renderer)=>{
  compile.call(material,shader,renderer);
  shader.vertexShader='varying vec2 stone;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   stone=(modelMatrix*vec4(transformed,1.)).xz;
  `);
  shader.fragmentShader=`
   varying vec2 stone;
   vec3 aggregate(vec2 p){
    vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));
    v+=dot(v,v.yzx+33.33);
    return fract((v.xxy+v.yzz)*v.zyx);
   }
   float chips(vec2 p){
    vec3 seed=aggregate(floor(p));
    vec2 q=fract(p)-.5+(seed.xy-.5)*.51;
    q.x+=q.y*(seed.x-.5);
    float d=max(abs(q.x),abs(q.y)*1.3)+.36*abs(q.x+q.y);
    float footprint=max(fwidth(p.x),fwidth(p.y));
    return (seed.z-.49)*(1.-smoothstep(.07,.27+footprint*.42,d))*
           (1.-smoothstep(.45,1.3,footprint));
   }
  `+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 cut=mat2(.8,-.6,.6,.8)*stone;
   float chip=chips(stone*6.7)+.75*chips(cut*14.1)+.46*chips(stone*29.);
   diffuseColor.rgb*=1.+min(0.,chip)*1.12;
   diffuseColor.rgb+=vec3(.36,.34,.25)*max(0.,chip);
  `);
 };
 material.customProgramCacheKey=()=>key+':atrium-terrazzo';
 floor.material=material;
}

// The vertex tint falls away at the culvert walls. Ripple normals break up the
// reflected fittings without a planar reflection pass or another depth buffer.
function finishWater(model:T.Group,clock:T.Uniform<number>){
 const race=model.getObjectByName('greywater');
 if(!(race instanceof T.Mesh))return;
 const material=litByMap(new T.MeshStandardMaterial({
  name:'atrium-water',vertexColors:true,roughness:.31,metalness:.22,
 }));
 material.userData.mapFinish=true;
 const compile=material.onBeforeCompile,key=material.customProgramCacheKey();
 const fittings=LAMPS.map(({x,y,z})=>new T.Vector3(x,y,z));
 const tint=LAMPS.map(({color,power})=>new T.Color(color).multiplyScalar(power/300));
 material.onBeforeCompile=(shader,renderer)=>{
  compile.call(material,shader,renderer);
  shader.uniforms.raceTime=clock;
  shader.uniforms.fitting={value:fittings};
  shader.uniforms.lampTint={value:tint};
  shader.vertexShader='varying vec3 racePoint;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   racePoint=(modelMatrix*vec4(transformed,1.)).xyz;
  `);
  shader.fragmentShader=`
   varying vec3 racePoint;
   uniform vec3 fitting[4],lampTint[4];
   uniform float raceTime;
  `+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
   #include <emissivemap_fragment>
   vec2 p=racePoint.xz;
   // Slow eddies steer two short, crossing ripples. Keep their wavelengths
   // well above a pixel at play height and still when motion is reduced.
   vec2 bend=sin(mat2(2.5,-4.7,3.8,1.9)*p+vec2(.21,-.19)*raceTime);
   vec2 swell=sin(mat2(5.1,2.4,-3.3,7.2)*p+1.4*bend.yx+vec2(-.29,.34)*raceTime);
   vec2 ripple=sin(mat2(7.5,-9.6,15.2,12.7)*p+1.25*swell+1.7*bend-.48*raceTime);
   vec2 wake=sin(mat2(-4.5,12.4,22.,6.1)*p+1.6*swell.yx-1.6*bend.yx+.57*raceTime);
   vec2 slope=.12*swell+.07*bend+(.21+.045*bend.x)*ripple+.13*wake;
   // The still-working intake in the north-west canal draws short
   // crests towards the brass collar. Match the drop in parts/filter.py.
   vec2 toPipe=p-vec2(15.37375,12.5475);
   float radius=length(toPipe);
   float crest=0.;
   if(radius<1.12){
    float reach=1.-smoothstep(.2,1.12,radius);
    float phase=radius*23.+raceTime*3.1+.57*swell.y;
    slope+=toPipe/max(.16,radius)*(.19*cos(phase)*reach);
    float glint=smoothstep(.72,.99,sin(phase));
    crest=reach*glint*(.61+.28*bend.x+.11*ripple.y);
   }
   vec3 N=normalize(vec3(slope.x,1.,slope.y));
   vec3 viewDir=normalize(cameraPosition-racePoint);
   vec3 ray=reflect(-viewDir,N);
   float fresnel=pow(1.-clamp(dot(N,viewDir),0.,1.),3.4);
   float bank=smoothstep(.018,.145,diffuseColor.g);
   // Localized animated water caustics (#08) rippling through the teal canal.
   vec2 cUv=p*2.6+slope*0.9;
   float caustA=sin(cUv.x*3.1+raceTime*0.65+sin(cUv.y*2.4-raceTime*0.4));
   float caustB=sin(cUv.y*3.4-raceTime*0.58+cos(cUv.x*2.9+raceTime*0.5));
   float caustic=pow(clamp(0.5+0.5*(caustA*caustB),0.,1.),4.2);
   vec3 caustTint=mix(vec3(.09,.38,.36),vec3(.42,.36,.18),smoothstep(16.,22.,p.x)*smoothstep(14.,21.,p.y));
   vec3 reflected=vec3(.036,.138,.158)*smoothstep(.38,.98,ray.y);
   for(int i=0;i<4;i++){
    vec3 L=normalize(fitting[i]-racePoint);
    float facing=max(0.,dot(ray,L));
    reflected+=lampTint[i]*(.22*pow(facing,9.)+1.25*pow(facing,38.));
   }
   totalEmissiveRadiance+=vec3(.113,.29,.26)*crest;
   totalEmissiveRadiance+=bank*(reflected*(.68+.22*bend.y+.52*fresnel)+caustTint*caustic*(.28+.18*bend.x));
  `);
 };
 material.customProgramCacheKey=()=>key+':atrium-water-intake';
 race.material=material;
}

// Warm golden backlit subsurface scattering (#06) strictly on the Great Tree
// canopy & corner planter foliage leaves (identified by world position + leaf chroma).
function finishFoliage(model:T.Group){
 const staticGroup=model.getObjectByName('static');
 if(!staticGroup)return;
 const seen=new Set<T.Material>();
 staticGroup.traverse(object=>{
  if(!(object instanceof T.Mesh)||Array.isArray(object.material))return;
  const mat=object.material;
  if(!(mat instanceof T.MeshStandardMaterial)||seen.has(mat)||mat.transparent||mat.name==='glow')return;
  if(mat.name!=='paint'&&mat.name!=='soft')return;
  seen.add(mat);
  const prevCompile=mat.onBeforeCompile,prevKey=mat.customProgramCacheKey();
  mat.onBeforeCompile=(shader,renderer)=>{
   prevCompile.call(mat,shader,renderer);
   shader.vertexShader='varying vec3 atriumPos;\n'+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    atriumPos=(modelMatrix*vec4(transformed,1.)).xyz;
   `);
   shader.fragmentShader='varying vec3 atriumPos;\n'+shader.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
    if(surfacePaint.x>0.5){
     float leafGreen=diffuseColor.g-max(diffuseColor.r*0.72,diffuseColor.b*1.08);
     float nearTree=1.-smoothstep(2.8,4.6,length(atriumPos.xz-vec2(21.25,20.5)));
     float leafMask=smoothstep(0.03,0.16,leafGreen)*smoothstep(0.55,1.25,atriumPos.y)*max(nearTree,step(1.35,atriumPos.y)*0.55);
     if(leafMask>0.01){
      vec3 sunDir=normalize(mat3(viewMatrix)*vec3(-11.,16.,-9.));
      float backLit=pow(clamp(dot(geometryViewDir,-sunDir),0.,1.),2.2);
      float topGlow=smoothstep(-0.1,0.9,dot(viewMatrix[1].xyz,geometryNormal));
      vec3 sssTint=mix(vec3(0.20,0.40,0.08),vec3(0.56,0.42,0.10),topGlow);
      reflectedLight.indirectDiffuse+=sssTint*leafMask*(0.10+0.24*backLit+0.06*topGlow);
     }
    }
   `);
  };
  mat.customProgramCacheKey=()=>prevKey+':atrium-foliage-sss';
  mat.needsUpdate=true;
 });
}

/** The podium's changeable face sits above the brass bezel in the model. */
function welcomePlaque(){
 if(typeof document==='undefined')return;
 const canvas=document.createElement('canvas');
 canvas.width=512;
 canvas.height=256;
 const ctx=canvas.getContext('2d');
 if(!ctx)return;

 ctx.fillStyle='#1c1411';
 ctx.fillRect(0,0,512,256);
 ctx.strokeStyle='#d9a557';
 ctx.lineWidth=5;
 ctx.strokeRect(9,9,494,238);
 ctx.beginPath();
 ctx.moveTo(117,62);
 ctx.lineTo(395,62);
 ctx.moveTo(232,62);
 ctx.arc(256,62,24,Math.PI,2*Math.PI);
 ctx.stroke();

 ctx.fillStyle='#ffecc2';
 ctx.textAlign='center';
 ctx.font='600 48px Barlow, sans-serif';
 ctx.letterSpacing='7px';
 ctx.fillText('WELCOME TO',256,127,428);
 ctx.font='600 76px Barlow, sans-serif';
 ctx.letterSpacing='3px';
 ctx.fillText('NEW EARTH',256,211,444);

 const map=new T.CanvasTexture(canvas);
 map.colorSpace=T.SRGBColorSpace;
 const material=litByMap(new T.MeshStandardMaterial({
  name:'welcome-plaque',map,emissiveMap:map,emissive:0xffbe6b,emissiveIntensity:.75,
  roughness:.5,metalness:.1,
 }));
 applySurfacePolygonOffset(material,'recessedDisplay');
 const mesh=new T.Mesh(new T.PlaneGeometry(.84,.42),material);
 mesh.name='welcome-plaque';
 mesh.position.set(11.1564,.977,15.63);
 mesh.rotation.set(-58*Math.PI/180,-20*Math.PI/180,0,'YXZ');
 mesh.receiveShadow=true;
 return mesh;
}

type MotePool=Readonly<{
 center:readonly [x:number,y:number,z:number];
 spread:readonly [rx:number,ry:number,rz:number];
 count:number;
 seconds:number;
}>;

const hash=(n:number)=>{const v=Math.sin(n*127.1+19.3)*43758.5453;return v-Math.floor(v);};

/** Soft radial glow sprite for golden sunset pollen motes, generated once per scene load. */
function moteSprite(size=32){
 const data=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const dx=x/(size-1)*2-1,dy=y/(size-1)*2-1,r=Math.hypot(dx,dy);
  const a=Math.max(0,1-r)**2.2,i=(y*size+x)*4;
  data[i]=data[i+1]=data[i+2]=Math.min(255,Math.round(a*255));
  data[i+3]=255;
 }
 const texture=new T.DataTexture(data,size,size);
 texture.magFilter=texture.minFilter=T.LinearFilter;
 texture.colorSpace=T.SRGBColorSpace;
 texture.needsUpdate=true;
 return texture;
}

/**
 * Gentle golden pollen and dust motes drifting lazily inside the central Great Tree
 * sunset pool. Single instanced draw call; frozen when prefers-reduced-motion is active.
 */
function sunsetPollenMotes(pools:readonly MotePool[],color=0xffc878,strength=.40){
 const count=pools.reduce((sum,p)=>sum+p.count,0);
 const map=moteSprite();
 const geometry=new T.PlaneGeometry(1,1).rotateX(-.63);
 const material=new T.MeshBasicMaterial({
  map,transparent:true,depthWrite:false,fog:false,blending:T.AdditiveBlending,
 });
 const mesh=new T.InstancedMesh(geometry,material,count);
 mesh.name='sunset-pollen-motes';
 mesh.frustumCulled=false;
 mesh.renderOrder=3;
 mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage);
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);

 const matrix=new T.Matrix4(),place=new T.Vector3(),turn=new T.Quaternion(),scale=new T.Vector3(),tint=new T.Color();
 const draw=(time:number)=>{
  let i=0;
  for(const p of pools)for(let k=0;k<p.count;k++,i++){
   const a=hash(i*5+1),b=hash(i*5+2),c=hash(i*5+3),d=hash(i*5+4);
   const phase=time*(Math.PI*2)/(p.seconds*(.82+.36*a))+k*2.39996;
   const ox=Math.sin(phase+a*6.28)*.42+(b-.5)*2*.58;
   const oy=Math.sin(phase*.73+b*6.28)*.45+(c-.5)*2*.55;
   const oz=Math.cos(phase*.89+c*6.28)*.42+(d-.5)*2*.58;
   place.set(
    p.center[0]+ox*p.spread[0],
    p.center[1]+oy*p.spread[1],
    p.center[2]+oz*p.spread[2],
   );
   const radius=.030+.024*d;
   matrix.compose(place,turn,scale.set(radius,radius,radius));
   mesh.setMatrixAt(i,matrix);
   const falloff=Math.max(0,1-.42*(ox*ox+oy*oy+oz*oz));
   const shimmer=.68+.32*Math.sin(phase*1.4+d*6.28);
   mesh.setColorAt(i,tint.setHex(color).multiplyScalar(strength*falloff*shimmer));
  }
  mesh.instanceMatrix.needsUpdate=true;
  mesh.instanceColor!.needsUpdate=true;
 };
 draw(0);
 return {
  mesh,
  update:draw,
  dispose(){map.dispose();},
 };
}

export const communalAtrium:MapBuilder=plan=>{
 const root=new T.Group();
 root.name='map-'+plan.id;

 let exit:ReturnType<typeof slidingDoor>|undefined;
 let table:SceneUpdate|undefined;
 const clock=new T.Uniform(0);
 const emitters:{color:T.Color;steady:T.Color}[]=[];

 const ready=loadMapModel(plan.id).then(model=>{
  finishPaving(model);
  finishWater(model,clock);
  finishFoliage(model);
  root.add(model);
  shine(model,'sunset-ring',5.0);
  shine(model,'dusk-cove',3.65);
  shine(model,'exit-lamp',4.4);
  shine(model,'ai-eye',3.0);
  model.getObjectByName('sunset-ring')?.traverse(object=>{
   if(object instanceof T.Mesh&&object.material instanceof T.MeshBasicMaterial&&object.material.name==='glow'){
    const {color}=object.material;
    emitters.push({color,steady:color.clone()});
   }
  });
  table=arrivalSunset(model,LIGHT.washes!);
  exit=slidingDoor(model,1.35,'x');
 });

 const plaque=welcomePlaque();
 if(plaque)root.add(plaque);

 const motes=sunsetPollenMotes([
  {center:[21.25,1.55,20.5],spread:[2.25,.72,2.10],count:28,seconds:19},
  {center:[14.8,1.95,6.4],spread:[1.90,.48,1.25],count:8,seconds:21},
  {center:[27.7,1.95,6.4],spread:[1.90,.48,1.25],count:8,seconds:21},
 ]);
 root.add(motes.mesh);

 const hatches=hatchGlow(plan.hatches,{
  'greywater main':[8.625,8.05],
  'misting return':[33.25,8.625],
  'root-drain sump':[33.875,32.54],
  'pantry shutter':[9.25,32.375],
 });
 root.add(hatches.mesh);

 root.add(lightCeiling(LIGHT,plan.width/U,plan.height/U,CEILING_OPENINGS));

 return {
  // Sunset reaches under the crown. The four exposed canals return a cooler light.
  deckLight:{
   beyond:0xbee5ff,
   shade:0x50455b,
   pools:[[533,561,284,352,0x1f5854],[854,725,289,330,0x194f45],[663,128,175,236,0x98814a],[343,800,255,262,0x804523],[1106,620,218,343,0x4d3025]],
   beams:[[1129,266,630,1017,530,4,0xba6737],[567,199,164,784,228,2,0x894026]],
  },
  root,
  state:'ready',
  ready,
  light:LIGHT,
  lamps:LAMPS,
  update(frame){
   const {time,dt,exitOpen,snapExit,reducedMotion}=frame;
   table?.(frame);
   const doorMoved=exit?.update(dt,exitOpen,snapExit)??false;
   if(!reducedMotion)clock.value=time;
   const gain=reducedMotion?1:1+.07*Math.sin(time*.55);
   for(const {color,steady} of emitters)color.copy(steady).multiplyScalar(gain);
   if(!reducedMotion)motes.update(time);
   hatches.update(frame);
   return doorMoved;
  },
  dispose(){
   motes.dispose();
   hatches.dispose();
   plaque?.material.map?.dispose();
   // PreparedRoom releases the geometries after the map releases its own resources.
   const materials=new Set<T.Material>();
   root.traverse(object=>{
    if(object instanceof T.InstancedMesh)object.dispose();
    if(object instanceof T.Mesh){
     for(const mat of Array.isArray(object.material)?object.material:[object.material])materials.add(mat);
    }
   });
   for(const material of materials)material.dispose();
  },
 };
};
