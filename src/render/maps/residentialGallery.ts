import * as T from 'three';
import type {SceneUpdate} from './campaignProps';
import {valeLuggage} from './valeArrival';
import type {MapBuilder,MapLight} from './contract';
import {litByMap,lightCeiling,type Opening} from './light';
import {loadMapModel,shine} from './model';
import {slidingDoor} from './door';
import {hatchGlow} from './hatches';

const U=32;

/**
 * Cool desaturated slate corridor key and fill keep the public residential street
 * calm and clearly lighter than dark enemies without the weapon flashlight, while
 * warm tungsten cabin lamps fill the three domestic watch-crew cabins and spill
 * out through the breached walls and doorways.
 */
const LIGHT:MapLight={
 ambient:{sky:0x627788,ground:0x222c36,intensity:1.06},
 key:{color:0xcfe0ee,intensity:2.02,from:[-2.4,21,-3.4]},
 fill:{color:0x56748a,intensity:.76,from:[7,11,14]},
 rim:{color:0x9ec6e0,intensity:.22,from:[-8,7,-10]},
 actors:.85,
 outside:0x04070c,
 washes:[
  // Arrival Bulkhead apron and coupled three-cart boarding queue readability on High and Low.
  {x:11.4,z:21.8,width:9.2,depth:5.4,soft:3.8,color:0xffdeac,strength:.30},
  // Warm domestic tungsten glow inside Cabins 1-3 spilling into the crooked street.
  {x:32,z:5.5,width:21,depth:7.8,soft:4.7,color:0xffb36e,strength:.47},
 ],
};

// Frames the playable street and cabins cleanly while leaving outer habitation hull ribs in moody shadow.
const CEILING_OPENINGS:readonly Opening[]=[
 [.6,1.6,45.1,32.1,1.2],
];

type MotePool=Readonly<{
 center:readonly [x:number,y:number,z:number];
 spread:readonly [rx:number,ry:number,rz:number];
 count:number;
 seconds:number;
}>;

const hash=(n:number)=>{const v=Math.sin(n*127.1+19.3)*43758.5453;return v-Math.floor(v);};

/** Soft radial glow texture for warm domestic dust motes, generated once per scene load. */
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
 * Slow, subtle warm dust motes drifting lazily inside the warm cabin tungsten lamp pools,
 * leaving the cool-slate public street in dead still air. Single instanced draw call.
 */
function warmDustMotes(pools:readonly MotePool[],color=0xffcf88,strength=.42){
 const count=pools.reduce((sum,p)=>sum+p.count,0);
 const map=moteSprite();
 // Tilted to face the 54-degree downward south camera cleanly without per-frame quaternion work.
 const geometry=new T.PlaneGeometry(1,1).rotateX(-.63);
 const material=new T.MeshBasicMaterial({
  map,transparent:true,depthWrite:false,fog:false,blending:T.AdditiveBlending,
 });
 const mesh=new T.InstancedMesh(geometry,material,count);
 mesh.name='cabin-dust-motes';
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
   const radius=.032+.026*d;
   matrix.compose(place,turn,scale.set(radius,radius,radius));
   mesh.setMatrixAt(i,matrix);
   const falloff=Math.max(0,1-.42*(ox*ox+oy*oy+oz*oz));
   const shimmer=.65+.35*Math.sin(phase*1.5+d*6.28);
   mesh.setColorAt(i,tint.setHex(color).multiplyScalar(strength*falloff*shimmer));
  }
  mesh.instanceMatrix.needsUpdate=true;
  mesh.instanceColor!.needsUpdate=true;
 };
 draw(0);
 return {
  mesh,
  update:draw,
  dispose(){
   map.dispose();
   geometry.dispose();
   material.dispose();
  },
 };
}

// Floor pieces share the static kit's materials on import. Give only the named
// surfaces their own finish. All yarn and wear stay fixed to the ship in metres.
const floorGrain={
 terrazzo:`
  float chips=threadNoise(deck*27.);
  float rub=threadNoise(deck*vec2(4.,33.));
  diffuseColor.rgb*=.82+.19*chips+.13*rub+.12*smoothstep(.72,.93,chips);
 `,
 parquet:`
  float burl=threadNoise(deck*vec2(.65,3.8));
  float grain=threadNoise(vec2(deck.x*1.6,deck.y*25.+burl*3.));
  diffuseColor.rgb*=.68+.21*burl+.37*grain+.11*threadNoise(deck*16.);
 `,
 moquette:`
  // Herringbone pile in the public bays, three different kilims under the bunks.
  vec2 loom=deck;
  if(deck.y<10.4){
   bool west=deck.x<27., east=deck.x>36.;
   vec2 local=west?deck-vec2(23.37,6.11):east?deck.yx-vec2(6.615,40.89):deck-vec2(32.05,5.81);
   vec2 pitch=west?vec2(1.70,2.13):east?vec2(1.31,1.31):vec2(2.24,2.24);
   vec2 tile=abs(fract(local/pitch+.5)-.5)*2.;
   float rhombus=tile.x+tile.y;
   float ring=1.-smoothstep(.052,.09,abs(rhombus-.69));
   float bud=1.-smoothstep(.13,.22,rhombus);
   float hem=abs(local.y);
   float band=1.-smoothstep(.027,.061,abs(hem-1.10-.094*tile.x));
   vec2 edge=(west?vec2(3.01,1.65):east?vec2(2.435,1.75):vec2(2.69,1.59))-abs(local);
   float inside=smoothstep(.34,.38,min(edge.x,edge.y));
   float brocade=west?ring+.8*bud:east?ring*.57+bud:band+ring*.45+bud;
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.58,.36,.15),inside*brocade*.42);
   diffuseColor.rgb*=1.-inside*.18*(1.-smoothstep(.34,.40,rhombus));
   loom=local;
  }else{
   float twill=abs(fract(deck.x*1.4)-.5);
   loom.y+=twill*.38;
   diffuseColor.rgb*=.94+.10*cos(loom.y*38.);
  }
  float nap=threadNoise(loom*vec2(24.,31.));
  float rib=cos(loom.y*110.)*clamp(1.-fwidth(loom.y)*33.,0.,1.);
  diffuseColor.rgb*=.70+.44*nap+.18*threadNoise(loom*3.2)+.18*rib;
 `,
};

function finishDeck(model:T.Group){
 for(const [name,grain] of Object.entries(floorGrain)){
  const mesh=model.getObjectByName(name);
  if(!(mesh instanceof T.Mesh))continue;
  const material=litByMap(new T.MeshStandardMaterial({
   name,vertexColors:true,roughness:name==='terrazzo'?.43:name==='parquet'?.64:.92,
   metalness:name==='terrazzo'?.22:0,
  }));
  material.userData.mapFinish=true;
  const compile=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.onBeforeCompile=(shader,renderer)=>{
   compile.call(material,shader,renderer);
   shader.vertexShader='varying vec2 deck;\n'+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    deck=(modelMatrix*vec4(transformed,1.)).xz;
   `);
   shader.fragmentShader=`
    varying vec2 deck;
    float yarn(vec2 p){
     vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
     q+=dot(q,q.yzx+33.33);
     return fract((q.x+q.y)*q.z);
    }
    float threadNoise(vec2 p){
     vec2 i=floor(p),f=fract(p);
     f=f*f*(3.-2.*f);
     return mix(mix(yarn(i),yarn(i+vec2(1,0)),f.x),
                mix(yarn(i+vec2(0,1)),yarn(i+1.),f.x),f.y);
    }
   `+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+grain);
  };
  material.customProgramCacheKey=()=>key+':residential-'+name;
  mesh.material=material;
 }
}

export const residentialGallery:MapBuilder=plan=>{
 const root=new T.Group();
 root.name='map-'+plan.id;
 let exit:ReturnType<typeof slidingDoor>|undefined;
 let home:SceneUpdate|undefined;
 const ready=loadMapModel(plan.id).then(model=>{
  finishDeck(model);
  root.add(model);
  shine(model,'arrival-lamp',4.5);
  shine(model,'sealed-lamp',2.4);
  shine(model,'cabin-lamp',4.8);
  shine(model,'exit-lamp',4.8);
  shine(model,'ai-eye',3.0);
  home=valeLuggage(model,LIGHT.washes!);
  exit=slidingDoor(model,1.35,'z');
 });

 const motes=warmDustMotes([
  {center:[22.1,.86,3.4],spread:[1.55,.44,1.35],count:13,seconds:17},
  {center:[31.9,.88,3.5],spread:[2.10,.46,1.45],count:17,seconds:19},
  {center:[40.9,.84,3.4],spread:[1.45,.42,1.30],count:12,seconds:18},
 ]);
 root.add(motes.mesh);

 const hatches=hatchGlow(plan.hatches,{
  'cabin 1 breach':[24.875,1.98],
  'cabin 3 suture':[38.625,1.98],
  'baggage hoist':[.98,25.3125],
  'steward duct':[31.125,25.31],
 });
 root.add(hatches.mesh);

 root.add(lightCeiling(LIGHT,plan.width/U,plan.height/U,CEILING_OPENINGS));

 return {
  // Three tungsten doorways cast different lengths of light onto the unpowered street.
  deckLight:{
   beyond:0xffae75,
   shade:0x404d63,
   pools:[[436,748,309,246,0x6a3718],[990,208,484,238,0x66371d],[1398,553,237,192,0x2d6872]],
   beams:[[680,269,837,748,134,1,0xa06036],[1023,249,934,599,129,2,0xb06424],[1326,276,1141,701,126,1,0x8e4523]],
  },
  root,
  state:'ready',
  ready,
  light:LIGHT,
  lamps:[
   // 1. Arrival Bulkhead boarding floodlights over closed leaves & luggage queue (kept on Low).
   {x:12.4,y:4.6,z:20.9,color:0xffdb9e,power:350,distance:7.3},
   // 2. Cabin 2 warm tungsten banker lamp over watch desk, open sea-bag & street breach (kept on Low).
   {x:31.6,y:4.4,z:5.2,color:0xffad58,power:330,distance:7.0},
   // 3. The steward’s night light bounces off the angled shaving mirror.
   {x:41.15,y:3.1,z:3.46,color:0xffb464,power:182,distance:4.9},
   // 4. Twin hooded warm threshold work-lamps over the working East Airlock Exit Door.
   {x:43.2,y:4.4,z:16.8,color:0xffc682,power:320,distance:6.9},
  ],
  update(frame){
   const {time,dt,exitOpen,snapExit,reducedMotion}=frame;
   home?.(frame);
   const doorMoved=exit?.update(dt,exitOpen,snapExit)??false;
   if(!reducedMotion)motes.update(time);
   hatches.update(frame);
   return doorMoved;
  },
  dispose(){
   root.getObjectByName('home-fittings')?.traverse(o=>{if(o instanceof T.Mesh)o.material.dispose();});
   motes.dispose();
   hatches.dispose();
  },
 };
};
