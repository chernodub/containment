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
function pointSegmentDistanceSquared(p:Point,a:Point,b:Point):number {
 const dx=b.x-a.x,dy=b.y-a.y,length=dx*dx+dy*dy;
 const t=length?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/length)):0;
 return (p.x-a.x-t*dx)**2+(p.y-a.y-t*dy)**2;
}
function crossesRay(p:Point,a:Point,b:Point):boolean {
 return (a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x;
}
const cross=(p:Point,q:Point,r:Point)=>(q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x);
function segmentDistanceSquared(a:Point,b:Point,c:Point,d:Point):number {
 if(a===b)return pointSegmentDistanceSquared(a,c,d);
 const abC=cross(a,b,c),abD=cross(a,b,d),cdA=cross(c,d,a),cdB=cross(c,d,b);
 if(((abC>0&&abD<0)||(abC<0&&abD>0))&&((cdA>0&&cdB<0)||(cdA<0&&cdB>0)))return 0;
 return Math.min(pointSegmentDistanceSquared(a,c,d),pointSegmentDistanceSquared(b,c,d),pointSegmentDistanceSquared(c,a,b),pointSegmentDistanceSquared(d,a,b));
}
// One pass through the hull for both endpoint classifications and the sweep.
// An endpoint within the original edge tolerance counts as inside, regardless
// of parity. This admits boundary contact and rejects contact with a void.
function clearPolygon(polygon:readonly Point[],interior:boolean,from:Point,to:Point,radius:number,minX:number,maxX:number,minY:number,maxY:number):boolean {
 const same=from===to,radiusSquared=radius*radius;
 let fromInside=false,toInside=false,fromOnEdge=false,toOnEdge=false;
 for(let i=0;i<polygon.length;i++){
  const a=polygon[i],b=polygon[(i+1)%polygon.length];
  const lowY=Math.min(a.y,b.y),highY=Math.max(a.y,b.y);
  if(highY<minY||lowY>maxY)continue;
  if(crossesRay(from,a,b))fromInside=!fromInside;
  if(!same&&crossesRay(to,a,b))toInside=!toInside;
  // Conservative swept bounds only reject distant edges. Nearby edges retain
  // the exact continuous distance predicate, including tangency and thin voids.
  const lowX=Math.min(a.x,b.x),highX=Math.max(a.x,b.x);
  if(highX<minX||lowX>maxX)continue;
  const distance=segmentDistanceSquared(from,to,a,b);
  if(radius===0?distance<EPS:distance+EPS<radiusSquared)return false;
  if(distance>=EPS)continue;
  if(from.x>=lowX-EDGE_MARGIN&&from.x<=highX+EDGE_MARGIN&&from.y>=lowY-EDGE_MARGIN&&from.y<=highY+EDGE_MARGIN
   &&(same||pointSegmentDistanceSquared(from,a,b)<EPS))fromOnEdge=true;
  if(!same&&to.x>=lowX-EDGE_MARGIN&&to.x<=highX+EDGE_MARGIN&&to.y>=lowY-EDGE_MARGIN&&to.y<=highY+EDGE_MARGIN
   &&pointSegmentDistanceSquared(to,a,b)<EPS)toOnEdge=true;
 }
 return (fromInside||fromOnEdge)===interior&&(same||(toInside||toOnEdge)===interior);
}
/** Continuous swept-disc test, including concave edges and arbitrarily thin voids.
 * No sampling or rectangle approximation: rendering and physics use identical edges. */
export function clearPolygonTopology(topology:PolygonTopology,from:Point,to:Point,radius=0):boolean {
 if(!Number.isFinite(from.x)||!Number.isFinite(from.y)||!Number.isFinite(to.x)||!Number.isFinite(to.y)||!Number.isFinite(radius)||radius<0)return false;
 const boundary=topology.boundary,voids=topology.voids;
 const margin=radius+EDGE_MARGIN,minX=Math.min(from.x,to.x)-margin,maxX=Math.max(from.x,to.x)+margin,minY=Math.min(from.y,to.y)-margin,maxY=Math.max(from.y,to.y)+margin;
 if(boundary&&!clearPolygon(boundary,true,from,to,radius,minX,maxX,minY,maxY))return false;
 if(voids?.length){
  const bounds=getVoidBounds(voids);
  for(let i=0;i<voids.length;i++){
   const box=bounds?.[i];
   // The padded swept box also contains the endpoints' edge tolerance.
   if(box&&(box.maxX<minX||box.minX>maxX||box.maxY<minY||box.minY>maxY))continue;
   const polygon=voids[i];
   if(!clearPolygon(polygon,false,from,to,radius,minX,maxX,minY,maxY))return false;
  }
 }
 return true;
}
