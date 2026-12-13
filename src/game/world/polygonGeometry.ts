import type {Point} from '../roguelike/types';
export type PolygonTopology=Readonly<{boundary?:readonly Point[];voids?:readonly (readonly Point[])[]}>;
const EPS=1e-8,EDGE_MARGIN=1e-4;
type VoidBounds = Readonly<{minX:number;maxX:number;minY:number;maxY:number}>;
const voidBoundsCache = new WeakMap<NonNullable<PolygonTopology['voids']>, readonly VoidBounds[] | null>();

function getVoidBounds(voids: NonNullable<PolygonTopology['voids']>): readonly VoidBounds[] | null {
 const cached = voidBoundsCache.get(voids);
 if(cached!==undefined)return cached;
 const immutable=Object.isFrozen(voids)&&voids.every(polygon=>Object.isFrozen(polygon)&&polygon.every(Object.isFrozen));
 const bounds=immutable?voids.map(polygon=>{
  let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
  for(const p of polygon){
   minX=Math.min(minX,p.x);maxX=Math.max(maxX,p.x);
   minY=Math.min(minY,p.y);maxY=Math.max(maxY,p.y);
  }
  return {minX,maxX,minY,maxY};
 }):null;
 voidBoundsCache.set(voids,bounds);
 return bounds;
}
// (x,y) is relative to the segment start, (dx,dy) is the segment vector.
function pointSegmentDistanceSquared(x:number,y:number,dx:number,dy:number,lengthSquared:number):number {
 const t=lengthSquared?Math.max(0,Math.min(1,(x*dx+y*dy)/lengthSquared)):0;
 return (x-t*dx)**2+(y-t*dy)**2;
}
function oppositeSigns(a:number,b:number):boolean {
 return (a>0&&b<0)||(a<0&&b>0);
}
// One pass through the hull for both endpoint classifications and the sweep.
// An endpoint within the original edge tolerance counts as inside, regardless
// of parity. This admits boundary contact and rejects contact with a void.
function clearPolygon(polygon:readonly Point[],interior:boolean,fx:number,fy:number,tx:number,ty:number,same:boolean,
 radius:number,minX:number,maxX:number,minY:number,maxY:number):boolean {
 const radiusSquared=radius*radius;
 const sx=tx-fx,sy=ty-fy,sweepLengthSquared=sx*sx+sy*sy;
 let fromInside=false,toInside=false,fromOnEdge=false,toOnEdge=false;
 for(let i=0;i<polygon.length;i++){
  const a=polygon[i],b=polygon[(i+1)%polygon.length];
  const ay=a.y,by=b.y,lowY=Math.min(ay,by),highY=Math.max(ay,by);
  if(highY<minY||lowY>maxY)continue;
  const ax=a.x,bx=b.x,dx=bx-ax,dy=by-ay;
  if((ay>fy)!==(by>fy)&&fx<dx*(fy-ay)/dy+ax)fromInside=!fromInside;
  if(!same&&(ay>ty)!==(by>ty)&&tx<dx*(ty-ay)/dy+ax)toInside=!toInside;
  // Conservative swept bounds only reject distant edges. Nearby edges retain
  // the exact continuous distance predicate, including tangency and thin voids.
  const lowX=Math.min(ax,bx),highX=Math.max(ax,bx);
  if(highX<minX||lowX>maxX)continue;
  const edgeLengthSquared=dx*dx+dy*dy;
  const fromDistance=pointSegmentDistanceSquared(fx-ax,fy-ay,dx,dy,edgeLengthSquared);
  let distance=fromDistance,toDistance=fromDistance;
  if(!same){
   toDistance=pointSegmentDistanceSquared(tx-ax,ty-ay,dx,dy,edgeLengthSquared);
   const crosses=oppositeSigns(sx*(ay-fy)-sy*(ax-fx),sx*(by-fy)-sy*(bx-fx))
    &&oppositeSigns(dx*(fy-ay)-dy*(fx-ax),dx*(ty-ay)-dy*(tx-ax));
   distance=crosses?0:Math.min(fromDistance,toDistance,
    pointSegmentDistanceSquared(ax-fx,ay-fy,sx,sy,sweepLengthSquared),
    pointSegmentDistanceSquared(bx-fx,by-fy,sx,sy,sweepLengthSquared));
  }
  if(radius===0?distance<EPS:distance+EPS<radiusSquared)return false;
  if(distance>=EPS)continue;
  if(fx>=lowX-EDGE_MARGIN&&fx<=highX+EDGE_MARGIN&&fy>=lowY-EDGE_MARGIN&&fy<=highY+EDGE_MARGIN
   &&(same||fromDistance<EPS))fromOnEdge=true;
  if(!same&&tx>=lowX-EDGE_MARGIN&&tx<=highX+EDGE_MARGIN&&ty>=lowY-EDGE_MARGIN&&ty<=highY+EDGE_MARGIN
   &&toDistance<EPS)toOnEdge=true;
 }
 return (fromInside||fromOnEdge)===interior&&(same||(toInside||toOnEdge)===interior);
}
/** Continuous swept-disc test, including concave edges and arbitrarily thin voids.
 * No sampling or rectangle approximation: rendering and physics use identical edges. */
export function clearPolygonTopology(topology:PolygonTopology,from:Point,to:Point,radius=0):boolean {
 // Points range from mutable actor states to frozen room vertices. Read each
 // coordinate once and keep object layout checks out of the edge loop.
 const fx=from.x,fy=from.y,tx=to.x,ty=to.y,same=from===to;
 if(!Number.isFinite(fx)||!Number.isFinite(fy)||!Number.isFinite(tx)||!Number.isFinite(ty)||!Number.isFinite(radius)||radius<0)return false;
 const boundary=topology.boundary,voids=topology.voids;
 const margin=radius+EDGE_MARGIN,minX=Math.min(fx,tx)-margin,maxX=Math.max(fx,tx)+margin,minY=Math.min(fy,ty)-margin,maxY=Math.max(fy,ty)+margin;
 if(boundary&&!clearPolygon(boundary,true,fx,fy,tx,ty,same,radius,minX,maxX,minY,maxY))return false;
 if(voids?.length){
  const bounds=getVoidBounds(voids);
  for(let i=0;i<voids.length;i++){
   const box=bounds?.[i];
   // The padded swept box also contains the endpoints' edge tolerance.
   if(box&&(box.maxX<minX||box.minX>maxX||box.maxY<minY||box.minY>maxY))continue;
   const polygon=voids[i];
   if(!clearPolygon(polygon,false,fx,fy,tx,ty,same,radius,minX,maxX,minY,maxY))return false;
  }
 }
 return true;
}
