import * as T from 'three';
import type {MapBuilder,MapLight} from './contract';
import {lightCeiling,litByMap,type Opening} from './light';
import {loadMapModel,shine} from './model';
import {slidingDoor} from './door';
import {hatchGlow} from './hatches';
import {applySurfacePolygonOffset} from '../world/surfaceDepthLayers';

const U=32;
const GLOW_BASE=1.5;

/**
 * Cool botanical teal-slate ambient and fill keep the concentric terrazzo and
 * travertine deck clearly lighter than dark enemies without the weapon flashlight,
 * while the central sunset armillary ring and dusk horizon coves bathe the empty
 * reception court in a repeating New Earth dusk on High and Low.
 */
const LIGHT:MapLight={
 ambient:{sky:0x637e88,ground:0x222f34,intensity:1.06},
 key:{color:0xf4dfc6,intensity:2.06,from:[-2.2,21,-3.0]},
 fill:{color:0x507a88,intensity:.78,from:[7,11,14]},
 rim:{color:0xffc488,intensity:.24,from:[-8,7,-10]},
 actors:.85,
 outside:0x04080c,
 washes:[
  // Central warm golden-rose sunset pool around the Great Tree & tapped basin.
  {x:21.25,z:20.5,width:9.8,depth:9.2,soft:4.4,color:0xffb86b,strength:.62},
  // West arrival threshold, Welcome Podium & SW Banquet Table readability on High and Low.
  {x:11.2,z:20.5,width:6.2,depth:10.6,soft:3.8,color:0xe8d8be,strength:.26},
 ],
};

// Octagonal ceiling opening frames the circular rotunda and alcoves while leaving outer hull ribs in moody shadow.
const CEILING_OPENINGS:readonly Opening[]=[
 [1.6,1.5,38.1,36.5,7.0],
];

type StrokeSeg=readonly [x0:number,y0:number,x1:number,y1:number];
type StrokeArc=readonly [cx:number,cy:number,rx:number,ry:number,a0:number,a1:number];
type GlyphSpec=Readonly<{w:number;segs?:readonly StrokeSeg[];arcs?:readonly StrokeArc[]}>;

/**
 * Clean geometric architectural capital letterforms (normalized y in 0..1 top-to-bottom)
 * for the 11 letters used in "WELCOME TO NEW EARTH". Rasterized via exact signed distance
 * at 512x256 so the podium display plate reads with crisp museum typography at 1920x1080.
 */
const GLYPHS:Readonly<Record<string,GlyphSpec>>={
 A:{w:.78,segs:[[.04,1,.39,0],[.74,1,.39,0],[.17,.64,.61,.64]]},
 C:{w:.72,arcs:[[.40,.50,.33,.48,.58,5.70]]},
 E:{w:.62,segs:[[.08,0,.08,1],[.08,0,.58,0],[.08,.49,.50,.49],[.08,1,.58,1]]},
 H:{w:.70,segs:[[.08,0,.08,1],[.62,0,.62,1],[.08,.49,.62,.49]]},
 L:{w:.58,segs:[[.08,0,.08,1],[.08,1,.56,1]]},
 M:{w:.88,segs:[[.07,1,.07,0],[.07,0,.44,.64],[.44,.64,.81,0],[.81,0,.81,1]]},
 N:{w:.74,segs:[[.08,1,.08,0],[.08,0,.66,1],[.66,1,.66,0]]},
 O:{w:.78,arcs:[[.39,.50,.32,.48,0,Math.PI*2+.01]]},
 R:{w:.68,segs:[[.08,0,.08,1],[.08,0,.38,0],[.08,.50,.38,.50],[.38,.50,.63,1]],arcs:[[.37,.25,.24,.25,-Math.PI/2,Math.PI/2]]},
 T:{w:.66,segs:[[.03,0,.63,0],[.33,0,.33,1]]},
 W:{w:.98,segs:[[.04,0,.24,1],[.24,1,.49,.26],[.49,.26,.74,1],[.74,1,.94,0]]},
 ' ':{w:.42},
};

function segDist(px:number,py:number,ax:number,ay:number,bx:number,by:number):number{
 const dx=bx-ax,dy=by-ay,l2=dx*dx+dy*dy;
 const t=l2>1e-9?Math.max(0,Math.min(1,((px-ax)*dx+(py-ay)*dy)/l2)):0;
 return Math.hypot(px-(ax+t*dx),py-(ay+t*dy));
}

/**
 * Build a crisp 512x256 SSR/headless-safe procedural DataTexture for the Welcome Podium:
 * dark architectural bronze plate, double brushed-brass rule with chamfered corners,
 * subtle rising solar-horizon arc emblem, and anti-aliased geometric "WELCOME TO NEW EARTH".
 */
function welcomePlaqueTexture():T.DataTexture{
 const width=512,height=256;
 const data=new Uint8Array(width*height*4);

 // Pre-flatten glyph strokes into pixel-space segments for fast single-pass SDF evaluation.
 const flatSegs:Array<{ax:number;ay:number;bx:number;by:number;r:number;tone:number}>=[];
 const addLineText=(text:string,cy:number,capH:number,track:number,strokeR:number,tone:number)=>{
  let totalW=0;
  for(let i=0;i<text.length;i++){
   totalW+=(GLYPHS[text[i]]?.w??.42)*capH+(i+1<text.length?track:0);
  }
  let x=(width-totalW)/2;
  const y0=cy-capH/2;
  for(let i=0;i<text.length;i++){
   const g=GLYPHS[text[i]]??GLYPHS[' '];
   if(g.segs){
    for(const [sx0,sy0,sx1,sy1] of g.segs){
     flatSegs.push({ax:x+sx0*capH,ay:y0+sy0*capH,bx:x+sx1*capH,by:y0+sy1*capH,r:strokeR,tone});
    }
   }
   if(g.arcs){
    const steps=18;
    for(const [acx,acy,arx,ary,a0,a1] of g.arcs){
     for(let s=0;s<steps;s++){
      const t0=a0+(a1-a0)*(s/steps),t1=a0+(a1-a0)*((s+1)/steps);
      flatSegs.push({
       ax:x+(acx+Math.cos(t0)*arx)*capH,
       ay:y0+(acy+Math.sin(t0)*ary)*capH,
       bx:x+(acx+Math.cos(t1)*arx)*capH,
       by:y0+(acy+Math.sin(t1)*ary)*capH,
       r:strokeR,
       tone,
      });
     }
    }
   }
   x+=g.w*capH+track;
  }
 };

 // Subtle rising New Earth horizon emblem centered at top (y = 54).
 const emCx=width/2,emCy=58;
 for(let s=0;s<24;s++){
  const a0=Math.PI*1.12+(Math.PI*.76)*(s/24),a1=Math.PI*1.12+(Math.PI*.76)*((s+1)/24);
  flatSegs.push({
   ax:emCx+Math.cos(a0)*54,ay:emCy+Math.sin(a0)*22,
   bx:emCx+Math.cos(a1)*54,by:emCy+Math.sin(a1)*22,
   r:1.25,tone:0,
  });
 }
 // Rising solar crest semi-circle above the horizon arc + 3 delicate sun ticks.
 for(let s=0;s<14;s++){
  const a0=Math.PI+(Math.PI)*(s/14),a1=Math.PI+(Math.PI)*((s+1)/14);
  flatSegs.push({
   ax:emCx+Math.cos(a0)*11,ay:emCy-7+Math.sin(a0)*11,
   bx:emCx+Math.cos(a1)*11,by:emCy-7+Math.sin(a1)*11,
   r:1.3,tone:1,
  });
 }
 for(const deg of [-125,-90,-55]){
  const rad=deg*Math.PI/180;
  flatSegs.push({
   ax:emCx+Math.cos(rad)*16,ay:emCy-7+Math.sin(rad)*16,
   bx:emCx+Math.cos(rad)*22,by:emCy-7+Math.sin(rad)*22,
   r:1.1,tone:0,
  });
 }
 // Centered thin brass divider rule with diamond pip between lines (y = 136).
 flatSegs.push({ax:106,ay:136,bx:244,by:136,r:1.0,tone:0});
 flatSegs.push({ax:268,ay:136,bx:406,by:136,r:1.0,tone:0});
 flatSegs.push({ax:252,ay:136,bx:256,by:132,r:1.1,tone:1});
 flatSegs.push({ax:256,ay:132,bx:260,by:136,r:1.1,tone:1});
 flatSegs.push({ax:260,ay:136,bx:256,by:140,r:1.1,tone:1});
 flatSegs.push({ax:256,ay:140,bx:252,by:136,r:1.1,tone:1});

 // Two lines of crisp architectural shipboard display typography.
 addLineText('WELCOME TO',100,28,7.5,2.05,1);
 addLineText('NEW EARTH',182,42,10.5,2.85,2);

 for(let py=0;py<height;py++){
  const v=py/(height-1);
  for(let px=0;px<width;px++){
   const u=px/(width-1);
   const cx=px+.5,cy=py+.5;

   // Rich obsidian-espresso display plate background with subtle warm horizon glow around center.
   const radial=Math.hypot((u-.5)*1.15,(v-.48)*1.35);
   const glowBg=Math.max(0,1-radial);
   let r=19+16*glowBg*glowBg;
   let g=15+11*glowBg*glowBg;
   let b=13+6*glowBg*glowBg;

   // Outer & inner brushed-brass architectural border rules with chamfered inner corners.
   const dxEdge=Math.min(cx,width-cx),dyEdge=Math.min(cy,height-cy);
   const outerBorder=Math.min(dxEdge,dyEdge);
   const cornerCut=(18-dxEdge)+(18-dyEdge);
   const innerDist=Math.max(Math.abs(Math.min(dxEdge,dyEdge)-15),cornerCut>0?Math.abs(cornerCut-9.5)*0.707:0);
   let brassMask=0;
   if(outerBorder>=5.5&&outerBorder<=8.5){
    brassMask=Math.max(brassMask,1-Math.abs(outerBorder-7)/1.8);
   }
   if(dxEdge>=13.5&&dyEdge>=13.5&&(dxEdge+dyEdge>=38)){
    const dIn=Math.abs(Math.min(dxEdge,dyEdge)-15);
    if(dIn<1.6)brassMask=Math.max(brassMask,(1-dIn/1.6)*.72);
   }else if(dxEdge<24&&dyEdge<24){
    const dChamfer=Math.abs((dxEdge+dyEdge)-38)*.707;
    if(dChamfer<1.6&&dxEdge>=13.5&&dyEdge>=13.5)brassMask=Math.max(brassMask,(1-dChamfer/1.6)*.72);
   }
   if(innerDist<-999)brassMask=0; // keep compiler happy without dead branch
   if(brassMask>0){
    const sheen=.88+.12*Math.sin(u*Math.PI);
    r+=(198*sheen-r)*brassMask;
    g+=(156*sheen-g)*brassMask;
    b+=(92*sheen-b)*brassMask;
   }

   // Evaluate SDF strokes & soft warm amber halo around active glyphs.
   let bestText=0,bestBrass=0,halo=0;
   for(let i=0;i<flatSegs.length;i++){
    const s=flatSegs[i];
    // Fast AABB reject (+10 px halo padding).
    if(cx<Math.min(s.ax,s.bx)-10||cx>Math.max(s.ax,s.bx)+10||cy<Math.min(s.ay,s.by)-10||cy>Math.max(s.ay,s.by)+10)continue;
    const d=segDist(cx,cy,s.ax,s.ay,s.bx,s.by)-s.r;
    if(d<8.5){
     const h=Math.max(0,1-Math.max(0,d)/8.5);
     if(s.tone>0&&h>halo)halo=h;
    }
    if(d<.75){
     const cov=Math.max(0,Math.min(1,(.65-d)/1.25));
     if(s.tone===0){if(cov>bestBrass)bestBrass=cov;}
     else{if(cov>bestText)bestText=Math.max(bestText,cov*(s.tone===2?1:.94));}
    }
   }

   if(halo>0){
    const h2=halo*halo*.28;
    r+=(255-r)*h2;
    g+=(168-g)*h2;
    b+=(74-b)*h2;
   }
   if(bestBrass>0){
    r+=(208-r)*bestBrass;
    g+=(165-g)*bestBrass;
    b+=(98-b)*bestBrass;
   }
   if(bestText>0){
    r+=(255-r)*bestText;
    g+=(238-g)*bestText;
    b+=(196-b)*bestText;
   }

   // DataTexture defaults to flipY=false (row 0 = bottom v=0), so invert py cleanly.
   const idx=((height-1-py)*width+px)*4;
   data[idx]=Math.max(0,Math.min(255,Math.round(r)));
   data[idx+1]=Math.max(0,Math.min(255,Math.round(g)));
   data[idx+2]=Math.max(0,Math.min(255,Math.round(b)));
   data[idx+3]=255;
  }
 }

 const texture=new T.DataTexture(data,width,height);
 texture.magFilter=T.LinearFilter;
 texture.minFilter=T.LinearFilter;
 texture.colorSpace=T.SRGBColorSpace;
 texture.needsUpdate=true;
 return texture;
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
  dispose(){
   map.dispose();
   geometry.dispose();
   material.dispose();
  },
 };
}

export const communalAtrium:MapBuilder=plan=>{
 const root=new T.Group();
 root.name='map-'+plan.id;

 let exit:ReturnType<typeof slidingDoor>|undefined;
 const sunsetRingMats:T.MeshBasicMaterial[]=[];

 const ready=loadMapModel(plan.id).then(model=>{
  root.add(model);
  shine(model,'sunset-ring',4.1);
  shine(model,'dusk-cove',3.6);
  shine(model,'exit-lamp',4.4);
  shine(model,'ai-eye',3.0);
  model.getObjectByName('sunset-ring')?.traverse(object=>{
   if(object instanceof T.Mesh&&object.material instanceof T.MeshBasicMaterial&&(object.material as T.Material).name==='glow'){
    sunsetRingMats.push(object.material);
   }
  });
  exit=slidingDoor(model,1.35,'x');
 });

 // Separate procedural 512x256 "WELCOME TO NEW EARTH" display surface mounted 20 mm proud
 // of the Welcome Podium's recessed dark bezel (zero text in Blender/GLB).
 const plaqueTex=welcomePlaqueTexture();
 const plaqueGeo=new T.PlaneGeometry(.84,.42);
 const plaqueMat=litByMap(new T.MeshStandardMaterial({
  name:'welcome-plaque',
  map:plaqueTex,
  emissive:new T.Color(0xffbe6b),
  emissiveMap:plaqueTex,
  emissiveIntensity:.62,
  roughness:.36,
  metalness:.18,
 }));
 applySurfacePolygonOffset(plaqueMat,'recessedDisplay');
 const plaqueMesh=new T.Mesh(plaqueGeo,plaqueMat);
 plaqueMesh.name='welcome-plaque';
 plaqueMesh.position.set(11.1564,.9770,15.6300);
 plaqueMesh.rotation.set(-58*Math.PI/180,-20*Math.PI/180,0,'YXZ');
 plaqueMesh.receiveShadow=true;
 root.add(plaqueMesh);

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
   {x:21.25,y:5.0,z:20.6,color:0xffa852,power:910,distance:9.8},
   // 2. West Arrival, Welcome Podium & SW Banquet Table Lamp (kept on Low).
   {x:11.6,y:4.6,z:20.6,color:0xffd49a,power:285,distance:7.8},
   // 3. North Security Airlock Threshold Work-Lamps.
   {x:21.25,y:4.4,z:3.2,color:0xffc984,power:390,distance:7.6},
   // 4. East Banquet Loggia & NE Catering Trolley Lamp.
   {x:32.6,y:4.8,z:18.6,color:0xffbc78,power:410,distance:8.6},
  ],
  update({time,dt,exitOpen,reducedMotion,incoming}){
   exit?.update(dt,exitOpen,reducedMotion);
   const ringScalar=GLOW_BASE*(reducedMotion?4.1:4.06+.28*Math.sin(time*.55));
   for(const mat of sunsetRingMats)mat.color.setScalar(ringScalar);
   if(!reducedMotion)motes.update(time);
   hatches.update(time,dt,incoming,reducedMotion);
  },
  dispose(){
   motes.dispose();
   hatches.dispose();
   plaqueTex.dispose();
   plaqueGeo.dispose();
   plaqueMat.dispose();
  },
 };
};
