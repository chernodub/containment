import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {Point,Rect} from '../../game/roguelike/types';
import type {MapBuilder,MapLight} from './contract';
import {clay,greybox,type Box} from './greybox';
import {lightCeiling,litByMap,type Opening} from './light';
import {hatchGlow} from './hatches';
import {applySurfacePolygonOffset} from '../world/surfaceDepthLayers';

const U=32;
const CX=21.25;
const CZ=20.5;
const DRUM_R=17.375;

/**
 * Cool botanical teal-slate ambient and fill keep the circular deck clearly lighter
 * than dark enemies without the weapon flashlight, while the central sunset armillary
 * ring and arrival washes carry the repeating sunset reception programme on High and Low.
 */
const LIGHT:MapLight={
 ambient:{sky:0x5f7b84,ground:0x202c30,intensity:1.05},
 key:{color:0xf4dfc6,intensity:2.08,from:[-2.2,21,-3.0]},
 fill:{color:0x4d7784,intensity:.76,from:[7,11,14]},
 rim:{color:0xffc488,intensity:.24,from:[-8,7,-10]},
 actors:.85,
 outside:0x04080c,
 washes:[
  // Central warm golden-rose sunset pool around the Great Tree & Inner Root Court.
  {x:21.25,z:20.5,width:9.6,depth:9.0,soft:4.2,color:0xffb86b,strength:.64},
  // West arrival threshold, Welcome Podium & SW Banquet Table readability.
  {x:11.2,z:20.5,width:5.8,depth:10.4,soft:3.6,color:0xe8d8be,strength:.22},
 ],
};

// Octagonal opening lights the circular rotunda and alcoves while leaving outer hull corners in moody shadow.
const CEILING_OPENINGS:readonly Opening[]=[
 [1.6,1.5,38.1,36.5,7.0],
];

type RectMetres=Readonly<{x:number;z:number;w:number;d:number;cx:number;cz:number}>;

function toMetres(r:Rect|undefined):RectMetres|undefined{
 return r?{x:r.x/U,z:r.y/U,w:r.width/U,d:r.height/U,cx:(r.x+r.width/2)/U,cz:(r.y+r.height/2)/U}:undefined;
}

/** Normalize indexed and non-indexed primitives to matching position/normal/uv buffers before merging. */
function normalizeForMerge(geometry:T.BufferGeometry):T.BufferGeometry{
 const g=geometry.index?geometry.toNonIndexed():geometry;
 if(g!==geometry)geometry.dispose();
 if(!g.attributes.normal)g.computeVertexNormals();
 for(const key of Object.keys(g.attributes)){
  if(key!=='position'&&key!=='normal'&&key!=='uv')g.deleteAttribute(key);
 }
 return g;
}

/** Merge axis-aligned boxes with optional pre-transformed geometries into one draw call. */
function mergedBlock(
 root:T.Object3D,
 material:T.Material,
 rows:readonly Box[],
 extras:readonly T.BufferGeometry[],
 name:string,
){
 const all:T.BufferGeometry[]=[
  ...rows.map(([x,y,z,w,h,d])=>normalizeForMerge(new T.BoxGeometry(w,h,d).translate(x,y+h/2,z))),
  ...extras.map(normalizeForMerge),
 ];
 const merged=mergeGeometries(all,false);
 all.forEach(part=>part.dispose());
 if(!merged)throw new Error(`communal-atrium: failed to merge geometry bucket "${name}"`);
 const mesh=new T.Mesh(merged,material);
 mesh.name=name;
 mesh.castShadow=mesh.receiveShadow=true;
 root.add(mesh);
 return mesh;
}

/** Add an oriented box placed in an edge-local frame (local +X along edge, local +Z inward). */
function orientedBox(
 bucket:T.BufferGeometry[],
 originX:number,
 originZ:number,
 yaw:number,
 lx:number,
 yBottom:number,
 lz:number,
 w:number,
 h:number,
 d:number,
){
 bucket.push(
  new T.BoxGeometry(w,h,d)
   .translate(lx,yBottom+h/2,lz)
   .rotateY(yaw)
   .translate(originX,0,originZ),
 );
}

/** Add a cylinder tube spanning directly between two 3D points. */
function addSegmentTube(
 bucket:T.BufferGeometry[],
 ax:number,ay:number,az:number,
 bx:number,by:number,bz:number,
 rStart:number,
 rEnd=rStart,
 radialSegments=8,
){
 const start=new T.Vector3(ax,ay,az);
 const end=new T.Vector3(bx,by,bz);
 const dir=end.clone().sub(start);
 const len=dir.length();
 if(len<.005)return;
 const mid=start.clone().add(end).multiplyScalar(.5);
 const quat=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());
 const g=new T.CylinderGeometry(rEnd,rStart,len,radialSegments,1,false);
 g.applyQuaternion(quat);
 g.translate(mid.x,mid.y,mid.z);
 bucket.push(g);
}

/** Add a vertical cylinder with underside at yBottom. */
function addCylinder(
 bucket:T.BufferGeometry[],
 x:number,yBottom:number,z:number,
 rTop:number,rBottom:number,h:number,
 radialSegments=10,
){
 bucket.push(new T.CylinderGeometry(rTop,rBottom,h,radialSegments).translate(x,yBottom+h/2,z));
}

type BoundaryEdgeInfo=Readonly<{
 index:number;
 ax:number;az:number;bx:number;bz:number;
 mx:number;mz:number;length:number;
 yaw:number;nx:number;nz:number;
 tall:boolean;
}>;

/** Match greybox's tall-wall predicate and inward normal convention on plan.boundary. */
function boundaryEdges(boundary:readonly Point[]):BoundaryEdgeInfo[]{
 const n=boundary.length;
 const faces=(i:number)=>boundary[(i+1)%n].x-boundary[i%n].x;
 const isTall=(i:number)=>faces(i)>1||faces(i)===0&&faces(i+n-1)>1&&faces(i+1)>1;
 const out:BoundaryEdgeInfo[]=[];
 for(let i=0;i<n;i++){
  const a=boundary[i],b=boundary[(i+1)%n];
  const ax=a.x/U,az=a.y/U,bx=b.x/U,bz=b.y/U;
  const dx=bx-ax,dz=bz-az,length=Math.hypot(dx,dz);
  if(length<.001)continue;
  out.push({
   index:i,ax,az,bx,bz,
   mx:(ax+bx)/2,mz:(az+bz)/2,length,
   yaw:-Math.atan2(dz,dx),
   nx:-dz/length,nz:dx/length,
   tall:isTall(i),
  });
 }
 return out;
}

/** Project a point onto the closest boundary edge to anchor wall fixtures cleanly. */
function closestEdge(edges:readonly BoundaryEdgeInfo[],px:number,pz:number){
 let best=edges[0];
 let bestDist=Infinity;
 let bestX=px,bestZ=pz;
 for(const e of edges){
  const vx=e.bx-e.ax,vz=e.bz-e.az;
  const t=Math.max(0,Math.min(1,((px-e.ax)*vx+(pz-e.az)*vz)/(e.length*e.length)));
  const qx=e.ax+t*vx,qz=e.az+t*vz;
  const dist=Math.hypot(px-qx,pz-qz);
  if(dist<bestDist){
   bestDist=dist;best=e;bestX=qx;bestZ=qz;
  }
 }
 return {edge:best,x:bestX,z:bestZ,dist:bestDist};
}

/** 5x7 crisp bitmap font for the arrival podium welcome display plaque (SSR/headless-safe DataTexture). */
const FONT_5X7:Readonly<Record<string,readonly string[]>>={
 A:['.XXX.','X...X','X...X','XXXXX','X...X','X...X','X...X'],
 C:['.XXXX','X....','X....','X....','X....','X....','.XXXX'],
 E:['XXXXX','X....','X....','XXXX.','X....','X....','XXXXX'],
 H:['X...X','X...X','X...X','XXXXX','X...X','X...X','X...X'],
 L:['X....','X....','X....','X....','X....','X....','XXXXX'],
 M:['X...X','XX.XX','X.X.X','X...X','X...X','X...X','X...X'],
 N:['X...X','XX..X','X.X.X','X..XX','X...X','X...X','X...X'],
 O:['.XXX.','X...X','X...X','X...X','X...X','X...X','.XXX.'],
 R:['XXXX.','X...X','X...X','XXXX.','X.X..','X..X.','X...X'],
 T:['XXXXX','..X..','..X..','..X..','..X..','..X..','..X..'],
 W:['X...X','X...X','X...X','X...X','X.X.X','XX.XX','X...X'],
 ' ':['.....','.....','.....','.....','.....','.....','.....'],
};

function welcomePlaqueTexture():T.DataTexture{
 const width=256,height=128;
 const data=new Uint8Array(width*height*4);
 const setPixel=(px:number,py:number,r:number,g:number,b:number)=>{
  if(px<0||px>=width||py<0||py>=height)return;
  // DataTexture defaults to flipY=false, so row 0 is bottom (v=0); invert py so text reads top-down.
  const idx=((height-1-py)*width+px)*4;
  data[idx]=r;data[idx+1]=g;data[idx+2]=b;data[idx+3]=255;
 };
 const fillRect=(x0:number,y0:number,w:number,h:number,r:number,g:number,b:number)=>{
  for(let y=y0;y<y0+h;y++)for(let x=x0;x<x0+w;x++)setPixel(x,y,r,g,b);
 };

 // Warm dark espresso-bronze face with recessed golden-brass border and subtle inner rule.
 fillRect(0,0,width,height,24,18,14);
 fillRect(5,5,width-10,3,186,148,88);
 fillRect(5,height-8,width-10,3,186,148,88);
 fillRect(5,5,3,height-10,186,148,88);
 fillRect(width-8,5,3,height-10,186,148,88);
 fillRect(34,63,width-68,2,148,116,68);

 const drawLine=(text:string,topY:number,scaleX:number,scaleY:number)=>{
  const cols=text.length*6-1;
  const startX=Math.floor((width-cols*scaleX)/2);
  for(let ci=0;ci<text.length;ci++){
   const glyph=FONT_5X7[text[ci]]??FONT_5X7[' '];
   for(let row=0;row<7;row++){
    for(let col=0;col<5;col++){
     if(glyph[row][col]!=='X')continue;
     fillRect(startX+(ci*6+col)*scaleX,topY+row*scaleY,scaleX,scaleY,255,232,184);
    }
   }
  }
 };
 drawLine('WELCOME TO',24,3,4);
 drawLine('NEW EARTH',75,3,4);

 const texture=new T.DataTexture(data,width,height);
 texture.magFilter=T.LinearFilter;
 texture.minFilter=T.LinearFilter;
 texture.colorSpace=T.SRGBColorSpace;
 texture.needsUpdate=true;
 return texture;
}

export const communalAtrium:MapBuilder=plan=>{
 // Omit -14 m abyssal shafts and raw solid cubes so custom clay geometry draws cleanly with zero duplicates.
 const root=greybox(plan,['shaft',...plan.solids.map((_,i)=>'solid-'+i)]);
 const edges=boundaryEdges(plan.boundary);

 // Merged clay geometry buckets (18 meshes total including floor, walls, plaque, hatch-glow & light-ceiling).
 const hull:Box[]=[];
 const hullExtras:T.BufferGeometry[]=[];
 const steel:Box[]=[];
 const steelExtras:T.BufferGeometry[]=[];
 const dark:Box[]=[];
 const darkExtras:T.BufferGeometry[]=[];
 const stone:Box[]=[];
 const stoneExtras:T.BufferGeometry[]=[];
 const waterExtras:T.BufferGeometry[]=[];
 const wood:Box[]=[];
 const woodExtras:T.BufferGeometry[]=[];
 const foliageExtras:T.BufferGeometry[]=[];
 const linen:Box[]=[];
 const linenExtras:T.BufferGeometry[]=[];
 const brass:Box[]=[];
 const brassExtras:T.BufferGeometry[]=[];
 const resin:Box[]=[];
 const resinExtras:T.BufferGeometry[]=[];
 const sunsetLampExtras:T.BufferGeometry[]=[];
 const aiEyeExtras:T.BufferGeometry[]=[];

 // ==========================================================================
 // 1. FOUR SHALLOW SUNKEN IRRIGATION CANALS (derived directly from plan.pits)
 // ==========================================================================
 for(const pit of plan.pits){
  if(pit.length<3)continue;
  // Stone canal basin floor (top y = -0.88 m) and glossy dark greywater sheet (top y = -0.74 m).
  const pitShape=new T.Shape(pit.map(p=>new T.Vector2(p.x/U,-p.y/U)));
  stoneExtras.push(new T.ExtrudeGeometry(pitShape,{depth:.16,bevelEnabled:false}).rotateX(-Math.PI/2).translate(0,-1.04,0));
  waterExtras.push(new T.ExtrudeGeometry(pitShape,{depth:.06,bevelEnabled:false}).rotateX(-Math.PI/2).translate(0,-.80,0));

  // Inner stone canal liner walls stepped 7 cm inside the pit perimeter (zero coplanar overlap with deck hole).
  const pts=pit.map(p=>({x:p.x/U,z:p.y/U}));
  for(let i=0;i<pts.length;i++){
   const a=pts[i],b=pts[(i+1)%pts.length];
   const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
   if(len<.01)continue;
   const yaw=-Math.atan2(dz,dx);
   // Centered at z_local = -0.02, thickness 0.18 -> buried 11 cm into deck, inner face 7 cm inside pit, top y = -0.04.
   orientedBox(stoneExtras,(a.x+b.x)/2,(a.z+b.z)/2,yaw,0,-1.04,-.02,len+.16,1.00,.18);
  }

  // Compute quadrant canal arc midline for curved brass greywater pipes and brood resin arteries.
  const cMidX=pts.reduce((s,p)=>s+p.x,0)/pts.length;
  const cMidZ=pts.reduce((s,p)=>s+p.z,0)/pts.length;
  const baseAngle=Math.atan2(cMidZ-CZ,cMidX-CX);
  const pipeRadius=8.55;
  const pipeArcSpan=.36;
  const steps=5;
  const pipeNodes:Array<[number,number]>=[];
  for(let s=0;s<=steps;s++){
   const t=s/steps*2-1;
   const a=baseAngle+t*pipeArcSpan;
   pipeNodes.push([CX+Math.cos(a)*pipeRadius,CZ+Math.sin(a)*pipeRadius]);
  }
  for(let s=0;s<steps;s++){
   const [ax,az]=pipeNodes[s],[bx,bz]=pipeNodes[s+1];
   // Main brass irrigation supply line at y = -0.66 m above wet greywater.
   addSegmentTube(brassExtras,ax,-.66,az,bx,-.66,bz,.078,.078,8);
   // Secondary parallel return line slightly inward.
   const inScale=.93;
   const iax=CX+(ax-CX)*inScale,iaz=CZ+(az-CZ)*inScale;
   const ibx=CX+(bx-CX)*inScale,ibz=CZ+(bz-CZ)*inScale;
   addSegmentTube(brassExtras,iax,-.62,iaz,ibx,-.62,ibz,.052,.052,8);
   // Brood resin artery snaking along and gripping the tapped irrigation pipes.
   const wobble=(s%2===0?.12:-.12);
   const midX=(ax+bx)/2+Math.cos(baseAngle)*wobble;
   const midZ=(az+bz)/2+Math.sin(baseAngle)*wobble;
   addSegmentTube(resinExtras,ax,-.60,az,midX,-.55,midZ,.062,.076,7);
   addSegmentTube(resinExtras,midX,-.55,midZ,bx,-.60,bz,.076,.060,7);
  }
  // Pipe mounting brackets & end culvert sleeves socketing cleanly into the spoke bridge abutments.
  for(let s=0;s<=steps;s+=2){
   const [px,pz]=pipeNodes[s];
   addCylinder(brassExtras,px,-.90,pz,.10,.12,.30,8);
  }
  for(const endIdx of [0,steps]){
   const [px,pz]=pipeNodes[endIdx];
   const dir=endIdx===0?-1:1;
   const aEnd=baseAngle+dir*(pipeArcSpan+.16);
   const tx=CX+Math.cos(aEnd)*pipeRadius,tz=CZ+Math.sin(aEnd)*pipeRadius;
   addSegmentTube(brassExtras,px,-.66,pz,tx,-.66,tz,.084,.084,8);
   addSegmentTube(resinExtras,px,-.60,pz,tx,-.61,tz,.055,.055,7);
  }

  // Sub-deck culvert mouths in the inner and outer canal liner walls (carries tapped resin under the walkable deck, keeping deck calm).
  const inCulvertX=CX+Math.cos(baseAngle)*7.82;
  const inCulvertZ=CZ+Math.sin(baseAngle)*7.82;
  const inPipeX=CX+Math.cos(baseAngle)*8.12;
  const inPipeZ=CZ+Math.sin(baseAngle)*8.12;
  orientedBox(darkExtras,inCulvertX,inCulvertZ,-baseAngle+Math.PI/2,0,-.72,0,.58,.46,.22);
  orientedBox(brassExtras,inCulvertX,inCulvertZ,-baseAngle+Math.PI/2,0,-.74,0,.68,.52,.14);
  addSegmentTube(resinExtras,inCulvertX,-.54,inCulvertZ,inPipeX,-.60,inPipeZ,.078,.068,8);
  addSegmentTube(resinExtras,inCulvertX,-.48,inCulvertZ,inPipeX,-.56,inPipeZ+.08,.052,.046,7);
 }

  // Outer canal wall culvert mouths recessed flush into each pit's outer sloped stone liner wall.
  for(const [pitIdx,edgeIdx] of [[0,1],[2,0]] as const){
   const pit=plan.pits[pitIdx];
   if(!pit)continue;
   const a=pit[edgeIdx],b=pit[(edgeIdx+1)%pit.length];
   const ax=a.x/U,az=a.y/U,bx=b.x/U,bz=b.y/U;
   const mx=(ax+bx)/2,mz=(az+bz)/2,dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz);
   const yaw=-Math.atan2(dz,dx);
   // Inward normal into the pit (pit vertices wind clockwise in (x, z)).
   const nx=-dz/len,nz=dx/len;
   const ox=mx+nx*.08,oz=mz+nz*.08;
   const ix=CX+(ox-CX)*.82,iz=CZ+(oz-CZ)*.82;
   orientedBox(darkExtras,ox,oz,yaw,0,-.72,0,.62,.48,.16);
   orientedBox(brassExtras,ox,oz,yaw,0,-.74,0,.72,.54,.10);
   addSegmentTube(resinExtras,ix,-.58,iz,ox,-.52,oz,.072,.080,8);
  }

 // ==========================================================================
 // 2. LANDMARK: THE GREAT TREE, CRACKED STONE IRRIGATION BASIN & SUNSET RING
 //    solids[0]: x = 18.875..23.625, z = 18.25..22.75, center (21.25, 20.50)
 //    54-DEGREE VISIBILITY INVARIANT: EVERY OPAQUE PART HAS z_min - 1.08 * y_max >= 18.15!
 // ==========================================================================
 // Chamfered octagonal stone plinth & stepped root basin inside solids[0].
 {
  const oct=(rx:number,rz:number,cut:number)=>new T.Shape([
   [-rx+cut,-rz],[rx-cut,-rz],[rx,-rz+cut],[rx,rz-cut],
   [rx-cut,rz],[-rx+cut,rz],[-rx,rz-cut],[-rx,-rz+cut],
  ].map(([x,z])=>new T.Vector2(CX+x,-(CZ+z))));
  // Base plinth (z_min = 18.30, y_max = 0.11 -> 18.18 >= 18.15).
  stoneExtras.push(new T.ExtrudeGeometry(oct(2.30,2.20,.68),{depth:.13,bevelEnabled:false}).rotateX(-Math.PI/2).translate(0,-.02,0));
  // Main octagonal kerb ring with central hole (z_min = 18.42, y_max = 0.44, lower north crack cut below).
  const outerKerb=oct(2.18,2.08,.62);
  const innerHole=new T.Path([
   [-1.72+.46,-1.62],[1.72-.46,-1.62],[1.72,-1.62+.46],[1.72,1.62-.46],
   [1.72-.46,1.62],[-1.72+.46,1.62],[-1.72,1.62-.46],[-1.72,-1.62+.46],
  ].map(([x,z])=>new T.Vector2(CX+x,-(CZ+z))));
  outerKerb.holes.push(innerHole);
  stoneExtras.push(new T.ExtrudeGeometry(outerKerb,{depth:.36,bevelEnabled:false}).rotateX(-Math.PI/2).translate(0,.08,0));
  // Brighter warm-lit top coping ring on south & side facets so the octagonal basin reads crisply.
  linen.push([CX,.42,22.34,3.10,.07,.38]);
  linen.push([19.30,.42,20.72,.38,.07,2.08]);
  linen.push([23.20,.42,20.72,.38,.07,2.08]);
  // Dark botanical soil bed inside octagonal basin (y = 0.30 m).
  darkExtras.push(new T.ExtrudeGeometry(oct(1.74,1.64,.46),{depth:.30,bevelEnabled:false}).rotateX(-Math.PI/2).translate(0,.02,0));
 }
 // Exposed cracked brass irrigation ring & grafted brood resin manifold couplers around the root collar!
 {
  const irrRing=new T.TorusGeometry(1.42,.068,8,24);
  irrRing.rotateX(Math.PI/2);
  irrRing.translate(CX,.34,20.48);
  brassExtras.push(irrRing);
  // North, West, East, South cracked manifold junction boxes & dark brood resin grafts drinking from the ring.
  for(const [ang,rad] of [[-Math.PI/2,1.42],[Math.PI,1.42],[0,1.42],[-2.35,1.42],[-.78,1.42],[.78,1.42],[2.35,1.42]] as const){
   const jx=CX+Math.cos(ang)*rad,jz=20.48+Math.sin(ang)*rad;
   brass.push([jx,.28,jz,.22,.16,.22]);
   resin.push([jx+Math.cos(ang)*.10,.26,jz+Math.sin(ang)*.10,.26,.20,.26]);
   // Neat resin artery diving down into the basin's sub-deck culvert header.
   addSegmentTube(resinExtras,jx,.35,jz,CX+Math.cos(ang)*(rad+.38),.12,20.48+Math.sin(ang)*(rad+.38),.062,.072,7);
  }
 }
 // Raised central root mound (z = 19.70..21.90, y_max = 0.56 -> 19.10 >= 18.15).
 darkExtras.push(new T.CylinderGeometry(.92,1.34,.32,12).translate(CX,.42,20.78));

 // Flared buttress roots gripping the soil & bridging over the tapped brass irrigation ring.
 addSegmentTube(woodExtras,21.25,.66,20.82,21.14,.32,19.22,.20,.09,8);
 addSegmentTube(woodExtras,20.96,.62,20.86,19.72,.32,19.68,.18,.09,8);
 addSegmentTube(woodExtras,21.54,.62,20.86,22.78,.32,19.72,.18,.09,8);
 addSegmentTube(woodExtras,20.92,.64,21.06,19.68,.34,21.84,.20,.10,8);
 addSegmentTube(woodExtras,21.58,.64,21.06,22.82,.34,21.82,.20,.10,8);
 addSegmentTube(woodExtras,21.25,.66,21.16,21.25,.36,22.10,.21,.11,8);
 // Brood resin sutures grafted cleanly to the root manifold collar (not random gore).
 addSegmentTube(resinExtras,21.25,.34,19.06,21.22,.50,19.92,.068,.054,7);

 // Sculpted multi-stem gnarled trunk clearly visible in the heart of the basin (z = 20.62..21.45):
 // Main twisted heartwood trunk (z_min = 20.56, y_max = 1.72 -> 20.56 - 1.08*1.72 = 18.70 >= 18.15).
 addSegmentTube(woodExtras,21.25,.42,20.88,21.20,1.68,21.02,.36,.24,10);
 // Forking west, east, and upper-south primary boughs with visible air space between foliage tiers!
 addSegmentTube(woodExtras,21.12,1.18,20.96,19.86,1.68,21.18,.21,.12,8);
 addSegmentTube(woodExtras,21.34,1.22,20.96,22.64,1.74,21.20,.21,.12,8);
 addSegmentTube(woodExtras,21.16,1.52,21.02,20.44,2.34,21.62,.18,.10,8);
 addSegmentTube(woodExtras,21.30,1.56,21.04,22.06,2.38,21.66,.18,.10,8);
 addSegmentTube(woodExtras,21.22,1.64,21.04,21.25,2.72,21.88,.20,.11,8);

 // Separated, asymmetric bonsai/olive terraced foliage pads so trunk & boughs read clearly between pads!
 // Every pad strictly satisfies z_min - 1.08 * y_max >= 18.22!
 const canopyTiers:readonly (readonly [x:number,y:number,z:number,sx:number,sy:number,sz:number,ry:number])[]=[
  // Low-west horizontal bough pad (z_min = 20.52, y_max = 1.94 -> 18.42 >= 18.15).
  [19.76,1.70,21.18,.86,.24,.66,.28],
  // Low-east horizontal bough pad (z_min = 20.54, y_max = 2.00 -> 18.38 >= 18.15).
  [22.74,1.76,21.20,.84,.24,.66,-.32],
  // Mid-west sunset terrace pad (z_min = 21.02, y_max = 2.58 -> 18.23 >= 18.15).
  [20.36,2.34,21.62,.82,.24,.60,.46],
  // Mid-east sunset terrace pad (z_min = 21.06, y_max = 2.62 -> 18.23 >= 18.15).
  [22.14,2.38,21.66,.80,.24,.60,-.40],
  // High central crown canopy bathed directly under the sunset crest (z_min = 21.28, y_max = 2.86 -> 18.19 >= 18.15).
  [21.25,2.64,21.86,.96,.22,.58,.14],
 ];
 for(const [x,y,z,sx,sy,sz,ry] of canopyTiers){
  foliageExtras.push(
   new T.IcosahedronGeometry(1,1)
    .scale(sx,sy,sz)
    .rotateY(ry)
    .translate(x,y,z),
  );
 }

 // Tilted Brass & Glowing Golden-Rose Sunset Armillary / Horizon Ring:
 // Center (21.25, 1.56, 20.94), radius 1.88 m, tilted 32 deg down toward north (rotateX(-0.5585)).
 // Analytic worst-case (northmost arc): z_min = 19.26, y_max = 0.66 -> 19.26 - 1.08*0.66 = 18.547 >= 18.15!
 // Southmost arc: z_min = 22.44, y_max = 2.65 -> 22.44 - 1.08*2.65 = 19.578 >= 18.15!
 const ringCy=1.56,ringCz=20.94,ringTilt=32*Math.PI/180;
 const placeRing=(geometry:T.BufferGeometry)=>{
  // TorusGeometry starts in XY plane; rotateX(PI/2) lays it in XZ plane, then rotateX(-ringTilt) tilts north down.
  geometry.rotateX(Math.PI/2-ringTilt);
  geometry.translate(CX,ringCy,ringCz);
  return geometry;
 };
 // Outer structural brass armillary ring & secondary meridian fin.
 brassExtras.push(placeRing(new T.TorusGeometry(1.88,.085,10,36)));
 brassExtras.push(placeRing(new T.TorusGeometry(1.98,.038,8,36)));
 // Inner glowing golden-rose sunset emitter ring (socketed cleanly inside brass ring).
 sunsetLampExtras.push(placeRing(new T.TorusGeometry(1.76,.056,10,36)));
 // Elevated south solar horizon reflector arc crowning the upper south crest of the armillary ring.
 {
  const arc=new T.TorusGeometry(1.86,.095,8,16,Math.PI*.48);
  arc.rotateZ(Math.PI*.26);
  arc.rotateX(Math.PI/2-ringTilt);
  arc.translate(CX,ringCy+.12,ringCz+.04);
  sunsetLampExtras.push(arc);
 }
 // East & West structural brass gimbal cradle pylons rising from the stone kerb (z_min = 20.80, y_max = 1.66 -> 19.01 >= 18.15).
 for(const side of [-1,1]){
  const px=CX+side*1.90;
  brass.push([px,.44,ringCz,.24,1.22,.24]);
  brass.push([px,1.46,ringCz,.34,.22,.34]);
  stone.push([px,.38,ringCz,.36,.22,.36]);
 }
 // Low north brass anchor strut supporting the dipped north arc (z_min = 19.24, y_max = 0.62 -> 18.57 >= 18.15).
 brass.push([CX,.22,19.36,.26,.40,.22]);
 // South brass gimbal fin bracing the high south arc to the south kerb (z = 22.40, y_max = 2.58 -> 19.61 >= 18.15).
 addSegmentTube(brassExtras,CX,.52,22.42,CX,2.52,22.50,.075,.060,8);

 // ==========================================================================
 // 3. COVER[0..2]: BANQUET TABLE, CATERING CART + PROGRAMME TABLE, PLANTER BENCH
 // ==========================================================================
 // cover[0]: Set Arrival Reception Banquet Table (x = 10.375..12.0625, z = 23.8125..27.0625, y = 0.78 m).
 const c0=toMetres(plan.cover[0]);
 if(c0){
  // Recessed dark undercarriage & pedestal legs.
  dark.push([c0.cx,-.02,c0.cz,c0.w-.44,.70,c0.d-.54]);
  // Draped reception tablecloth body.
  wood.push([c0.cx,.12,c0.cz,c0.w-.18,.62,c0.d-.18]);
  // Bright cream-linen tabletop (y = 0.78 m) + brass chamfered edge trim so cover pops at a glance.
  linen.push([c0.cx,.70,c0.cz,c0.w-.06,.08,c0.d-.06]);
  brass.push([c0.cx,.66,c0.cz,c0.w-.02,.04,c0.d-.02]);
  // 4 tucked banquet chairs cleanly inside footprint (2 west, 2 east).
  for(const cz of [c0.z+.82,c0.z+c0.d-.82]){
   for(const sx of [-1,1]){
    const chX=c0.cx+sx*(c0.w/2-.18);
    wood.push([chX,-.02,cz,.24,.46,.42]);
    linen.push([chX,.42,cz,.22,.06,.38]);
    wood.push([chX+sx*.08,.44,cz,.07,.42,.40]);
   }
  }
  // Place settings: ceramic dinner plates, brass flatware & stemmed glasses + central low botanical runner.
  for(const pz of [c0.z+.56,c0.z+1.22,c0.z+2.02,c0.z+2.68]){
   for(const sx of [-1,1]){
    const px=c0.cx+sx*.44;
    addCylinder(linenExtras,px,.765,pz,.15,.13,.04,10);
    brass.push([px+sx*.18,.77,pz,.04,.025,.20]);
    addCylinder(brassExtras,px-sx*.14,.77,pz+.16,.042,.032,.13,8);
   }
  }
  // Central brass candle holder & low floral table runner.
  brass.push([c0.cx,.77,c0.cz,.22,.05,1.46]);
  addCylinder(brassExtras,c0.cx,.80,c0.cz,.09,.12,.16,8);
  foliageExtras.push(new T.IcosahedronGeometry(.14,0).scale(1.1,.55,2.4).translate(c0.cx,.84,c0.cz));
 }

 // cover[1]: Wheeled Catering Service Cart & Programme Table (x = 24.5625..28.25, z = 10.3125..12.00, y = 0.86 m).
 const c1=toMetres(plan.cover[1]);
 if(c1){
  // West half: Wheeled brass-rail catering service cart.
  const cartW=c1.w*.47,cartCx=c1.x+cartW/2+.04;
  for(const sx of [-1,1])for(const sz of [-1,1]){
   dark.push([cartCx+sx*(cartW/2-.18),-.02,c1.cz+sz*(c1.d/2-.18),.16,.18,.16]);
   brass.push([cartCx+sx*(cartW/2-.10),.14,c1.cz+sz*(c1.d/2-.10),.06,.74,.06]);
  }
  steel.push([cartCx,.16,c1.cz,cartW-.10,.08,c1.d-.12]);
  linen.push([cartCx,.74,c1.cz,cartW-.06,.09,c1.d-.08]);
  // Perimeter brass gallery rails reaching y = 0.86..0.90 m.
  brass.push([cartCx,.84,c1.z+.10,cartW-.14,.05,.05]);
  brass.push([cartCx,.84,c1.z+c1.d-.10,cartW-.14,.05,.05]);
  brass.push([c1.x+.12,.84,c1.cz,.05,.06,c1.d-.16]);
  // Single crew trace: catering checklist clipboard, half-poured carafe & two unused glasses.
  orientedBox(woodExtras,cartCx-.28,c1.cz+.12,.22,0,.815,0,.32,.03,.44);
  orientedBox(linenExtras,cartCx-.28,c1.cz+.12,.22,0,.835,0,.26,.02,.36);
  orientedBox(brassExtras,cartCx-.28,c1.cz+.12,.22,0,.845,-.16,.12,.025,.05);
  // Half-poured carafe (dark base fill + brass neck collar) & unused glasses.
  addCylinder(resinExtras,cartCx+.34,.815,c1.cz-.16,.09,.10,.11,10);
  addCylinder(brassExtras,cartCx+.34,.90,c1.cz-.16,.05,.085,.12,10);
  addCylinder(brassExtras,cartCx+.58,.815,c1.cz+.08,.045,.035,.12,8);
  addCylinder(brassExtras,cartCx+.46,.815,c1.cz+.24,.045,.035,.12,8);

  // East half: Arrival Programme Table with crisp stack of printed arrival programmes.
  const tabW=c1.w*.47,tabCx=c1.x+c1.w-tabW/2-.04;
  wood.push([tabCx,-.02,c1.cz,tabW-.24,.76,c1.d-.26]);
  linen.push([tabCx,.74,c1.cz,tabW-.04,.10,c1.d-.06]);
  brass.push([tabCx,.70,c1.cz,tabW,.04,c1.d-.02]);
  // Neat stack of arrival programmes + brass paperweight + fanned spare programme.
  linen.push([tabCx-.26,.82,c1.cz+.04,.46,.11,.36]);
  brass.push([tabCx-.26,.92,c1.cz+.04,.22,.03,.08]);
  orientedBox(linenExtras,tabCx+.34,c1.cz-.06,-.28,0,.825,0,.38,.035,.28);
  orientedBox(linenExtras,tabCx+.40,c1.cz+.20,.16,0,.825,0,.36,.030,.26);
 }

 // cover[2]: Curved Stone Botanical Planter Bench (x = 24.5625..28.3125, z = 29.00..30.6875, y = 0.82 m).
 const c2=toMetres(plan.cover[2]);
 if(c2){
  // Three gently angled stone segments echoing the SE canal curve inside the cover footprint.
  const segs:readonly (readonly [ox:number,oz:number,yaw:number,len:number])[]=[
   [-1.18,-.08,.14,1.26],
   [0,.04,.02,1.34],
   [1.18,-.08,-.14,1.26],
  ];
  for(const [ox,oz,yaw,len] of segs){
   const sx=c2.cx+ox,sz=c2.cz+oz;
   // Stone planter body (north half, y = 0.82 m) + light stone coping rim.
   orientedBox(stoneExtras,sx,sz,yaw,0,-.02,-.24,len,.78,.94);
   orientedBox(linenExtras,sx,sz,yaw,0,.74,-.24,len+.04,.08,.98);
   // Dark soil inside planter trough.
   orientedBox(darkExtras,sx,sz,yaw,0,.64,-.24,len-.18,.12,.64);
   // Built-in carved stone bench seat facing south promenade (y = 0.48 m) + light stone seat cap.
   orientedBox(stoneExtras,sx,sz,yaw,0,-.02,.44,len-.04,.44,.52);
   orientedBox(linenExtras,sx,sz,yaw,0,.40,.44,len,.08,.56);
   // Low trimmed botanical fern cluster in the planter trough (y <= 1.02 m).
   foliageExtras.push(
    new T.IcosahedronGeometry(.34,1)
     .scale(1.32,.62,.84)
     .rotateY(yaw+.4)
     .translate(sx,.84,sz-.24),
   );
  }
 }

 // ==========================================================================
 // 4. SOLIDS[1..3]: ARRIVAL WELCOME PODIUM (+ PLAQUE), SIDEBOARD, VIEWING SETTEE
 // ==========================================================================
 // solids[1]: Story Mode Arrival Welcome Podium (x = 10.4375..12.0625, z = 13.9375..17.1875, y <= 1.06 m).
 const s1=toMetres(plan.solids[1]);
 const plaqueTex=welcomePlaqueTexture();
 const plaqueMat=litByMap(new T.MeshStandardMaterial({
  map:plaqueTex,
  emissiveMap:plaqueTex,
  emissive:new T.Color(0xffe4b0),
  emissiveIntensity:.68,
  roughness:.42,
  metalness:.10,
 }));
 applySurfacePolygonOffset(plaqueMat,'recessedDisplay');
 let plaqueMesh:T.Mesh|undefined;
 if(s1){
  // Low stone & brass arrival plinth spanning the podium bay.
  stone.push([s1.cx,-.02,s1.cz,s1.w-.08,.14,s1.d-.08]);
  brass.push([s1.cx,.10,s1.cz,s1.w-.14,.04,s1.d-.14]);
  // Central sculpted wooden reception podium facing SW toward spawn (8.375, 20.875).
  const podX=s1.cx-.04,podZ=s1.cz;
  wood.push([podX,.12,podZ,.96,.68,1.22]);
  brass.push([podX,.18,podZ,1.02,.08,1.28]);
  brass.push([podX,.68,podZ,1.04,.08,1.30]);
  // Angled lectern desk slab & brass plaque bezel (top <= 1.05 m, facing SW & 54-deg south camera).
  const deskTilt=-Math.PI/2+.52; // Normal (0, 0.867, 0.497): faces up & south toward camera.
  const deskYaw=-.28;            // Turned 16 deg west toward spawn.
  const deskY=.88;
  const deskFrame=new T.BoxGeometry(1.16,.64,.055);
  deskFrame.translate(0,0,-.048);
  deskFrame.rotateX(deskTilt);
  deskFrame.rotateY(deskYaw);
  deskFrame.translate(podX,deskY,podZ);
  brassExtras.push(deskFrame);
  // Separate physical WELCOME TO NEW EARTH plaque mesh offset 20 mm proud of deskFrame (zero z-fighting).
  const plaqueGeo=new T.PlaneGeometry(1.04,.52);
  plaqueGeo.rotateX(deskTilt);
  plaqueGeo.rotateY(deskYaw);
  plaqueGeo.translate(podX,deskY,podZ);
  plaqueMesh=new T.Mesh(plaqueGeo,plaqueMat);
  plaqueMesh.name='welcome-plaque';
  plaqueMesh.castShadow=false;
  plaqueMesh.receiveShadow=true;
  root.add(plaqueMesh);
  // Flanking brass reception stanchions & arrival guide rails north and south inside footprint.
  for(const sz of [s1.z+.42,s1.z+s1.d-.42]){
   addCylinder(brassExtras,s1.cx,.12,sz,.22,.26,.08,10);
   addCylinder(brassExtras,s1.cx,.18,sz,.055,.065,.72,8);
   addCylinder(brassExtras,s1.cx,.88,sz,.09,.09,.08,10);
  }
  addSegmentTube(resinExtras,s1.cx,.82,s1.z+.42,s1.cx,.76,podZ-.54,.032,.032,7);
  addSegmentTube(resinExtras,s1.cx,.76,podZ+.54,s1.cx,.82,s1.z+s1.d-.42,.032,.032,7);
 }

 // solids[2]: East Loggia Refreshment Sideboard (x = 38.00..39.625, z = 15.25..17.875, y = 0.94 m).
 const s2=toMetres(plan.solids[2]);
 if(s2){
  dark.push([s2.cx+.04,-.02,s2.cz,s2.w-.18,.14,s2.d-.16]);
  wood.push([s2.cx,.10,s2.cz,s2.w-.10,.76,s2.d-.10]);
  linen.push([s2.cx,.84,s2.cz,s2.w-.04,.10,s2.d-.04]);
  // Brass west-facing cabinet pulls & service tray + samovar on counter.
  for(const bz of [s2.z+.62,s2.cz,s2.z+s2.d-.62]){
   brass.push([s2.x+.04,.58,bz,.06,.06,.42]);
  }
  brass.push([s2.cx-.08,.92,s2.cz-.56,.62,.04,.82]);
  addCylinder(brassExtras,s2.cx-.04,.94,s2.cz-.56,.16,.19,.24,10);
  addCylinder(linenExtras,s2.cx-.12,.92,s2.cz+.52,.11,.10,.10,8);
  addCylinder(linenExtras,s2.cx+.18,.92,s2.cz+.72,.11,.10,.10,8);
 }

 // solids[3]: South Promenade Viewing Settee (x = 18.25..24.25, z = 36.00..37.53125, y = 0.86 m).
 const s3=toMetres(plan.solids[3]);
 if(s3){
  // Three gently curved viewing bench bays facing north toward the Great Tree.
  const bays:readonly (readonly [ox:number,oz:number,yaw:number,len:number])[]=[
   [-1.92,-.08,-.10,1.94],
   [0,.04,0,2.04],
   [1.92,-.08,.10,1.94],
  ];
  for(const [ox,oz,yaw,len] of bays){
   const bx=s3.cx+ox,bz=s3.cz+oz;
   wood.push([bx,-.02,bz,len-.18,.38,1.08]);
   orientedBox(linenExtras,bx,bz,yaw,0,.34,-.06,len,.16,.96);
   orientedBox(woodExtras,bx,bz,yaw,0,.44,.42,len+.02,.42,.24);
   orientedBox(linenExtras,bx,bz,yaw,0,.48,.28,len-.06,.34,.12);
  }
  // Brass outer armrests.
  brass.push([s3.x+.14,.36,s3.cz-.08,.16,.38,1.16]);
  brass.push([s3.x+s3.w-.14,.36,s3.cz-.08,.16,.38,1.16]);
 }

 // ==========================================================================
 // 5. WEST ARRIVAL PORTAL, NORTH SECURITY AIRLOCK EXIT & REACTIVE LAMP
 // ==========================================================================
 // West Arrival Portal (x = 1.625, z = 17.125..23.875): closed double boarding leaves (cutaway <= 1.16 m).
 const westX=1.625;
 steel.push([westX+.12,-.02,17.92,.42,1.18,.44]);
 steel.push([westX+.12,-.02,23.08,.42,1.18,.44]);
 stone.push([westX+.08,-.02,19.22,.26,1.12,2.14]);
 stone.push([westX+.08,-.02,21.78,.26,1.12,2.14]);
 dark.push([westX+.05,-.02,CZ,.18,1.10,.16]);
 // Horizontal brass dogging bars clamping arrival portal shut behind spawn.
 brass.push([westX+.24,.64,CZ,.14,.14,3.10]);
 steel.push([westX+.34,-.01,CZ,.52,.04,4.80]);
 // Tall pilaster & cornice on the 3.6 m north vestibule wall (z = 17.125).
 stone.push([2.92,-.02,17.22,2.20,3.52,.22]);
 steel.push([2.92,3.26,17.30,2.40,.24,.32]);

 // North Security Airlock Exit (x = 17.875..24.625, z = 1.50, exit at (21.25, 2.75)).
 const exitX=plan.exit.x/U;
 const exitWallZ=1.50;
 // Portal surround, heavy jamb piers & lintel on 3.6 m north airlock wall.
 steel.push([exitX-1.66,-.02,exitWallZ+.16,.56,3.16,.54]);
 steel.push([exitX+1.66,-.02,exitWallZ+.16,.56,3.16,.54]);
 steel.push([exitX,2.54,exitWallZ+.20,4.16,.64,.62]);
 // Twin security airlock door leaves (x = 19.85..22.65) with central dark seam and brass lock handles.
 stone.push([exitX-.72,-.02,exitWallZ+.12,1.34,2.58,.28]);
 stone.push([exitX+.72,-.02,exitWallZ+.12,1.34,2.58,.28]);
 dark.push([exitX,-.02,exitWallZ+.08,.16,2.56,.22]);
 brass.push([exitX-.28,1.14,exitWallZ+.28,.36,.12,.10]);
 brass.push([exitX+.28,1.14,exitWallZ+.28,.36,.12,.10]);
 steel.push([exitX,-.01,exitWallZ+.54,3.16,.04,.64]);
 // Reactive header status bar (locked red 0xa82418 -> open green 0x44df82).
 const exitLampMat=clay(0xa82418,1.6);
 const exitLampMesh=mergedBlock(root,exitLampMat,[[exitX,2.72,exitWallZ+.54,2.24,.18,.12]],[],'exit-header-lamp');
 exitLampMesh.castShadow=false;

 // ==========================================================================
 // 6. UPPER NORTHERN ROTUNDA SUNSET COVE ARCHES & THE AI'S EYE
 // ==========================================================================
 for(const e of edges){
  if(!e.tall||e.length<2.6)continue;
  // Exclude the North Airlock recess back wall, the West Arrival Vestibule north wall, and NW Greywater alcove wall.
  if(e.mz<2.2||e.mx<4.8)continue;
  if(Math.abs(e.mz-8.0)<.4&&e.mx>6.4&&e.mx<10.8)continue;
  // Flanking stone pilasters on each tall northern rotunda facet.
  const pilSpan=e.length/2-.24;
  if(pilSpan>.5){
   orientedBox(stoneExtras,e.mx,e.mz,e.yaw,-pilSpan,-.02,.08,.34,3.52,.24);
   orientedBox(stoneExtras,e.mx,e.mz,e.yaw,pilSpan,-.02,.08,.34,3.52,.24);
  }
  // Upper structural cornice & recessed warm dusk sunset cove arch (y = 2.40..3.22 m).
  const coveW=Math.min(e.length-.90,4.20);
  if(coveW>1.1){
   orientedBox(darkExtras,e.mx,e.mz,e.yaw,0,2.42,.04,coveW,.76,.12);
   orientedBox(brassExtras,e.mx,e.mz,e.yaw,0,3.12,.14,coveW+.24,.14,.28);
   orientedBox(stoneExtras,e.mx,e.mz,e.yaw,0,2.36,.12,coveW+.24,.12,.24);
   orientedBox(sunsetLampExtras,e.mx,e.mz,e.yaw,0,2.58,.11,coveW-.24,.44,.08);
  }
 }

 // The AI's Eye: small camera with amber lamp (0xffae45, emissive 2.4) mounted on NW promenade arch near (16.4, 2.85, 3.65).
 {
  const anchor=closestEdge(edges,16.4,3.65);
  const e=anchor.edge;
  // Wall mounting bracket socketed into the tall NW arch wall, cantilevered inward toward the empty reception.
  orientedBox(steelExtras,anchor.x,anchor.z,e.yaw,0,2.68,.04,.30,.38,.14);
  orientedBox(steelExtras,anchor.x,anchor.z,e.yaw,0,2.84,.18,.12,.10,.26);
  orientedBox(darkExtras,anchor.x,anchor.z,e.yaw,0,2.72,.28,.32,.22,.24);
  orientedBox(aiEyeExtras,anchor.x,anchor.z,e.yaw,0,2.77,.41,.16,.11,.08);
 }

 // ==========================================================================
 // 7. PHYSICAL HATCH OPENINGS & BROOD SUTURE LIPS (4 hatches)
 // ==========================================================================
 const hatchHoles:Record<string,readonly [number,number]>={};
 for(const h of plan.hatches){
  const hx=h.x/U,hz=h.y/U;
  const hit=closestEdge(edges,hx,hz);
  const e=hit.edge;
  const openW=1.52;
  const openH=e.tall?1.64:.92;
  const frameH=e.tall?1.80:1.04;
  // Dark recessed breach throat socketed into the wall face.
  orientedBox(darkExtras,hit.x,hit.z,e.yaw,0,.01,.05,openW,openH,.16);
  // Steel frame jambs & lintel.
  orientedBox(steelExtras,hit.x,hit.z,e.yaw,-openW/2-.09,-.02,.10,.20,frameH,.26);
  orientedBox(steelExtras,hit.x,hit.z,e.yaw,openW/2+.09,-.02,.10,.20,frameH,.26);
  orientedBox(steelExtras,hit.x,hit.z,e.yaw,0,openH-.02,.10,openW+.38,.18,.28);
  // Brass utility collar & neat dark reddish-plum brood resin suture lips.
  orientedBox(brassExtras,hit.x,hit.z,e.yaw,0,openH-.22,.14,openW-.08,.08,.14);
  orientedBox(resinExtras,hit.x,hit.z,e.yaw,0,-.01,.16,openW+.12,.14,.24);
  orientedBox(resinExtras,hit.x,hit.z,e.yaw,-openW/2-.04,.12,.18,.22,openH*.52,.20);
  orientedBox(resinExtras,hit.x,hit.z,e.yaw,openW/2+.04,.12,.18,.22,openH*.52,.20);
  // Anchor hatchGlow right at the floor throat of the physical opening.
  hatchHoles[h.name]=[hit.x+e.nx*.34,hit.z+e.nz*.34];
 }

 // ==========================================================================
 // 8. EXTERIOR SHIP RIBS & CIRCULAR PRESSURE-HULL FRAMING
 // ==========================================================================
 // 20 radial ship hull ribs & circumferential outer pressure ring framing the 16-sided drum.
 const ribCount=20;
 for(let i=0;i<ribCount;i++){
  const a=i/ribCount*Math.PI*2+.15;
  const cosA=Math.cos(a),sinA=Math.sin(a);
  const mx=CX+cosA*(DRUM_R+2.05);
  const mz=CZ+sinA*(DRUM_R+2.05);
  const yaw=-a;
  // Skip direct overlap with the recessed North Airlock, West Arrival corridor, and East Loggia vestibules.
  const inNorthExit=mz<3.6&&Math.abs(mx-CX)<4.4;
  const inWestDoor=mx<3.2&&Math.abs(mz-CZ)<4.2;
  const inEastLoggia=mx>38.6&&Math.abs(mz-CZ)<5.6;
  if(inNorthExit||inWestDoor||inEastLoggia)continue;
  const isNorthHalf=sinA<-.08;
  // Lower outer structural hull apron & heavy radial rib.
  orientedBox(hullExtras,mx,mz,yaw,0,-1.35,0,3.60,.36,3.40);
  orientedBox(hullExtras,mx,mz,yaw,0,-1.05,0,3.50,isNorthHalf?4.35:1.95,.34);
  if(isNorthHalf){
   // Upper northern roof rib ring & exterior service conduit.
   orientedBox(hullExtras,mx,mz,yaw,-.20,3.18,0,3.30,.24,3.10);
   orientedBox(steelExtras,mx,mz,yaw,-.65,3.40,0,.28,.24,3.10);
  }else{
   orientedBox(steelExtras,mx,mz,yaw,-.55,-.52,0,.26,.28,3.10);
  }
 }

 // West exterior boarding corridor vestibule (x = -1.6..1.55, z = 16.8..24.2, cutaway below 1.05 m).
 hull.push([-.05,-.62,CZ,3.10,.56,7.10]);
 hull.push([-.05,-.08,17.02,3.10,1.08,.36]);
 hull.push([-.05,-.08,23.98,3.10,1.08,.36]);
 dark.push([-1.45,-.08,CZ,.34,1.02,6.40]);
 for(const rx of [-.95,.05,.95])steel.push([rx,-.08,CZ,.22,.12,6.30]);

 // North exterior security airlock compartment beyond exit door (x = 17.4..25.1, z = -1.6..1.42).
 hull.push([CX,-.62,-.12,7.60,.56,3.10]);
 hull.push([17.56,-.08,-.12,.38,3.52,3.10]);
 hull.push([24.94,-.08,-.12,.38,3.52,3.10]);
 dark.push([CX,-.08,-1.52,6.90,3.26,.34]);
 for(const gz of [-.95,-.05,.85])steel.push([CX,3.02,gz,7.20,.34,.26]);

 // East exterior banquet service gallery beyond East Loggia (x = 39.72..42.45, z = 14.8..26.2).
 hull.push([41.08,-1.28,CZ,2.76,.26,11.60]);
 for(let rz=15.6;rz<=25.4;rz+=2.45)hull.push([41.04,-1.04,rz,2.68,.62,.28]);
 steel.push([40.42,-.46,CZ,.24,.26,10.80]);

 // ==========================================================================
 // 9. MERGED CLAY MESHES, HATCH GLOW & LIGHT CEILING
 // ==========================================================================
 const hullMat=clay(0x18232b);
 const steelMat=clay(0x31404a);
 const darkMat=clay(0x171d22);
 const stoneMat=clay(0x8a918e);
 const waterMat=clay(0x162b33);
 waterMat.roughness=.16;
 waterMat.metalness=.26;
 const woodMat=clay(0x6c4c38);
 const foliageMat=clay(0x48764c);
 foliageMat.roughness=.84;
 const linenMat=clay(0xb3a896);
 const brassMat=clay(0xc49e58);
 brassMat.roughness=.42;
 brassMat.metalness=.68;
 const resinMat=clay(0x3c1b24);
 resinMat.roughness=.52;
 const sunsetLampMat=clay(0xffad58,3.1);
 const aiEyeMat=clay(0xffae45,2.4);

 mergedBlock(root,hullMat,hull,hullExtras,'outer-hull');
 mergedBlock(root,steelMat,steel,steelExtras,'steel-structure');
 mergedBlock(root,darkMat,dark,darkExtras,'dark-recesses');
 mergedBlock(root,stoneMat,stone,stoneExtras,'stone-architecture');
 const waterMesh=mergedBlock(root,waterMat,[],waterExtras,'wet-greywater');
 waterMesh.castShadow=false;
 mergedBlock(root,woodMat,wood,woodExtras,'wood-furnishings');
 mergedBlock(root,foliageMat,[],foliageExtras,'foliage-canopy');
 mergedBlock(root,linenMat,linen,linenExtras,'linen-caps');
 mergedBlock(root,brassMat,brass,brassExtras,'brass-hardware');
 mergedBlock(root,resinMat,resin,resinExtras,'brood-resin');

 const sunsetLampMesh=mergedBlock(root,sunsetLampMat,[],sunsetLampExtras,'sunset-ring-lamp');
 sunsetLampMesh.castShadow=false;
 const aiEyeMesh=mergedBlock(root,aiEyeMat,[],aiEyeExtras,'ai-eye-lamp');
 aiEyeMesh.castShadow=false;

 const hatches=hatchGlow(plan.hatches,hatchHoles);
 root.add(hatches.mesh);

 root.add(lightCeiling(LIGHT,plan.width/U,plan.height/U,CEILING_OPENINGS));

 let lastExitOpen:boolean|undefined;

 return {
  root,
  state:'ready',
  ready:Promise.resolve(),
  light:LIGHT,
  lamps:[
   // 1. Central Sunset Ring Lamp — carries the sunset story & brightest focal pool on High and Low.
   {x:21.25,y:5.0,z:20.6,color:0xffad5c,power:1060,distance:9.6},
   // 2. West Arrival & Reception Tables Lamp — lights entrance, Welcome Podium & SW Banquet Table on High and Low.
   {x:11.6,y:4.6,z:20.6,color:0xffd49a,power:270,distance:7.6},
   // 3. North Security Airlock Exit Lamp.
   {x:21.25,y:4.4,z:3.2,color:0xffc984,power:380,distance:7.4},
   // 4. East Banquet Loggia & Catering Cart Lamp.
   {x:32.8,y:4.8,z:18.8,color:0xffbc78,power:400,distance:8.4},
  ],
  update({time,dt,exitOpen,reducedMotion,incoming}){
   if(exitOpen!==lastExitOpen){
    lastExitOpen=exitOpen;
    const hex=exitOpen?0x44df82:0xa82418;
    exitLampMat.color.setHex(hex);
    exitLampMat.emissive.setHex(hex);
    exitLampMat.emissiveIntensity=exitOpen?2.2:1.6;
   }
   sunsetLampMat.emissiveIntensity=reducedMotion?3.1:3.05+.26*Math.sin(time*.55);
   hatches.update(time,dt,incoming,reducedMotion);
  },
  dispose(){
   hatches.dispose();
   plaqueTex.dispose();
   const geometries=new Set<T.BufferGeometry>();
   const materials=new Set<T.Material>();
   root.traverse(object=>{
    if(!(object instanceof T.Mesh))return;
    geometries.add(object.geometry);
    for(const mat of Array.isArray(object.material)?object.material:[object.material])materials.add(mat);
   });
   geometries.forEach(g=>g.dispose());
   materials.forEach(m=>m.dispose());
  },
 };
};
