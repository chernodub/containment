import * as T from 'three';
import type {MapBuilder,MapLight} from './contract';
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
 key:{color:0xffbb8e,intensity:1.8,from:[-11,16,-9]},
 fill:{color:0x66afbe,intensity:1.08,from:[7,11,14]},
 rim:{color:0xff936a,intensity:.42,from:[-8,7,-10]},
 actors:.85,
 outside:0x04080c,
 washes:[
  // Central warm golden-rose sunset pool around the Great Tree & tapped basin.
  {x:21.25,z:20.5,width:5.8,depth:5.8,soft:4.5,color:0xff8046,strength:.28},
  // West arrival threshold, Welcome Podium & SW Banquet Table readability on High and Low.
  {x:11.2,z:20.5,width:6.2,depth:10.6,soft:3.8,color:0xffcca2,strength:.15},
 ],
};

// Octagonal ceiling opening frames the circular rotunda and alcoves while leaving outer hull ribs in moody shadow.
const CEILING_OPENINGS:readonly Opening[]=[
 [1.6,1.5,38.1,36.5,7.0],
];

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
 const emitters:{color:T.Color;steady:T.Color}[]=[];

 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  shine(model,'sunset-ring',5.0);
  shine(model,'dusk-cove',2.8);
  shine(model,'exit-lamp',4.4);
  shine(model,'ai-eye',3.0);
  model.getObjectByName('sunset-ring')?.traverse(object=>{
   if(object instanceof T.Mesh&&object.material instanceof T.MeshBasicMaterial&&object.material.name==='glow'){
    const {color}=object.material;
    emitters.push({color,steady:color.clone()});
   }
  });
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
  'root-drain sump':[33.875,32.95],
  'pantry shutter':[9.25,32.375],
 });
 root.add(hatches.mesh);

 root.add(lightCeiling(LIGHT,plan.width/U,plan.height/U,CEILING_OPENINGS));

 return {
  root,
  state:'ready',
  ready,
  light:LIGHT,
  lamps:[
   // 1. Central Sunset Armillary Ring Lamp — carries the repeating sunset focal pool on High and Low.
   {x:20.2,y:4.5,z:19.1,color:0xff944b,power:211,distance:7.1},
   // 2. West Arrival, Welcome Podium & SW Banquet Table Lamp (kept on Low).
   {x:11.6,y:4.6,z:20.6,color:0xffc799,power:157,distance:7.3},
   // 3. North Security Airlock Threshold Work-Lamps.
   {x:21.25,y:4.4,z:3.2,color:0xffb471,power:235,distance:7.0},
   // 4. East Banquet Loggia & NE Catering Trolley Lamp.
   {x:32.6,y:4.8,z:18.6,color:0xffbb84,power:270,distance:7.6},
  ],
  update({time,dt,exitOpen,snapExit,reducedMotion,incoming}){
   const doorMoved=exit?.update(dt,exitOpen,snapExit)??false;
   const gain=reducedMotion?1:1+.07*Math.sin(time*.55);
   for(const {color,steady} of emitters)color.copy(steady).multiplyScalar(gain);
   if(!reducedMotion)motes.update(time);
   hatches.update(time,dt,incoming,reducedMotion);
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
