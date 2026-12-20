import {markKitFallback} from './surfaceDepthLayers';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {Point,RoomTemplate} from '../../game/roguelike/types';
import {clearPolygonTopology} from '../../game/world/polygonGeometry';
import {environmentObstacle} from '../ShipEnvironments';

export const ACT3_PRESENTATION_ROOMS:ReadonlySet<string>=new Set(['service-shaft-landing','infested-workshop']);
export type Act3Fixture=Readonly<{x:number;y:number;z:number;color:number;nativeColor:true;poolStyle:1;poolAngle:number;poolWidth:number;poolDepth:number;gain:number}>;
/** Called once alongside the template hull builder (or the bespoke shaft).
 * Replaces generic obstacle dispatch in the workshop. Existing
 * workshop mechanics and their owned materials remain whole.
 * Fixture coordinates are render metres; construction coordinates below are
 * simulation units. All raised geometry occupies a live solid or hull edge. */
export function act3ShipPresentation(id:string,t:RoomTemplate):T.Group|null {
 if(!ACT3_PRESENTATION_ROOMS.has(id))return null;
 const root=new T.Group();root.name='l8-act3-presentation';root.userData.roomId=id;
 const obstaclesGroup=markKitFallback(new T.Group());obstaclesGroup.name='act3-obstacle-fallbacks';root.add(obstaclesGroup);
 const material=(name:string,color:number,metalness=.25,roughness=.86)=>{
  const m=new T.MeshStandardMaterial({name:`act3-${name}`,color,metalness,roughness});m.userData.actorMaterial=true;return m;
 };
 const edge=material('machined-edges',0x87958e,.6,.66),dark=material('service-recess',0x17272e,.25,.94),lamp=material('diffuser',0xb8d4cf,.1,.76),resin=material('seam-resin',0x343e31,0,.98);
 lamp.emissive.setHex(0x85b6bc);lamp.emissiveIntensity=.55;lamp.userData.motivatedEmitter=true;
 const batches=new Map<T.Material,T.BufferGeometry[]>(),obstacleBatches=new Map<T.Material,T.BufferGeometry[]>();
 const pushTo=(target:Map<T.Material,T.BufferGeometry[]>,g:T.BufferGeometry,m:T.Material)=>{const part=g.index?g.toNonIndexed():g.clone();g.dispose();const parts=target.get(m)??[];parts.push(part);target.set(m,parts);};
 const box=(x:number,y:number,z:number,w:number,h:number,d:number,m:T.Material,angle=0,target=batches)=>pushTo(target,new T.BoxGeometry(w/32,h/32,d/32).rotateY(angle).translate(x/32,y/32,z/32),m);
 const tube=(a:readonly[number,number,number],b:readonly[number,number,number],radius:number,m:T.Material,target=obstacleBatches)=>{
  const p=new T.Vector3(...a).divideScalar(32),q=new T.Vector3(...b).divideScalar(32),g=new T.CylinderGeometry(radius/32,radius/32,p.distanceTo(q),10,1);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),q.clone().sub(p).normalize()));g.translate((p.x+q.x)/2,(p.y+q.y)/2,(p.z+q.z)/2);pushTo(target,g,m);
 };
 const floorSupported=(x:number,z:number,w:number,d:number)=>{
  const corners=[[-1,-1],[-1,1],[1,1],[1,-1]].map(([sx,sz])=>({x:x+sx*w/2,y:z+sz*d/2}));
  const clear=(a:Point,b:Point)=>clearPolygonTopology(t,a,b)&&t.obstacles.every(r=>{
   // The strip's axis-aligned box, rather than only its center, stays off bases.
   const minX=Math.min(a.x,b.x),maxX=Math.max(a.x,b.x),minY=Math.min(a.y,b.y),maxY=Math.max(a.y,b.y);
   return maxX<r.x||minX>r.x+r.width||maxY<r.y||minY>r.y+r.height;
  });
  return corners.every((p,i)=>clear(p,p)&&clear(p,corners[(i+1)%4]))&&clear(corners[0],corners[2])&&clear(corners[1],corners[3]);
 };
 const floorLine=(a:Point,b:Point,width:number,m:T.Material)=>{
  const dx=b.x-a.x,dz=b.y-a.y,length=Math.hypot(dx,dz),count=Math.ceil(length/32),alongX=dz===0;
  for(let j=0;j<count;j++){
   const f=(j+.5)/count,x=a.x+dx*f,z=a.y+dz*f,w=alongX?length/count:width,d=alongX?width:length/count;
   if(floorSupported(x,z,w,d))box(x,.35,z,w,.22,d,m);
  }
 };
 const fixtures:Act3Fixture[]=[];root.userData.lightFixtures=fixtures;
 const fixture=(x:number,z:number,angle:number,width:number,depth:number,color:number,gain:number,y=1.30)=>{
  if(y>.9)box(x,(y*32+28)/2,z,3,y*32-28,3,edge);
  box(x,y*32-1.5,z,52,5,7,dark,angle);box(x,y*32+.2,z,46,2.6,2.5,gain<.2?dark:lamp,angle);
  fixtures.push({x:x/32,y,z:z/32,color,nativeColor:true,poolStyle:1,poolAngle:angle,poolWidth:width,poolDepth:depth,gain});
 };
 if(id==='service-shaft-landing'){
  // Source machinery, texture grain and the local task light remain in the
  // bespoke builder. These two sources reveal actual docking recesses only.
  fixture(1060,6,0,.35,5.4,0xa8c9d0,.56);fixture(1060,874,Math.PI,.3,5.2,0xc4a376,.28,.78);
 }else if(id==='infested-workshop'){
  const equipment=new T.Group();equipment.name='act3-source-equipment';obstaclesGroup.add(equipment);
  for(const [i,r]of t.obstacles.entries()){
   if(i===1||i===4)continue; // P11 low repair bench and wall-backed milling machine own these solids.
   const source=environmentObstacle('infested',{x:r.x/32,y:r.y/32,width:r.width/32,height:r.height/32},i,id);
   // Foreground workbench and stock do not form a tall actor-hiding wall.
   if(i===1||i===3){const bounds=new T.Box3().setFromObject(source);source.scale.y=Math.min(1,.90/(bounds.max.y||1));}
   equipment.add(source);
  }
  // Growth uses the actual lathe separator, torn doorway and return partition.
  // All segments sit on solid roof/seam surfaces, with no free floor islands.
  for(const points of [[[572,29,24],[572,29,112],[572,29,186]],[[1108,29,450],[1032,29,450],[1092,29,456],[1092,29,548]],[[472,29,876],[472,29,932],[472,29,986]]] as const){
   for(let i=1;i<points.length;i++)tube(points[i-1],points[i],2.4+(i%2)*.5,resin);
  }
  floorLine({x:488,y:820},{x:488,y:982},.9,dark);floorLine({x:1012,y:320},{x:1012,y:430},.9,dark);
  fixture(800,6,0,.40,6.4,0xa8c7bc,.45);fixture(572,170,-Math.PI/2,.30,4.5,0xb7c9c5,.58,.86);fixture(1108,528,Math.PI/2,.28,4.8,0xc8aa85,.22,.84);
 }
 for(const [m,parts]of batches){
  const merged=mergeGeometries(parts,false)!;parts.forEach(p=>p.dispose());merged.userData.environmentUV=true;
  const mesh=new T.Mesh(merged,m);mesh.name=`act3-batch-${m.name}`;mesh.userData.bakedEnvironment=true;mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);
 }
 for(const [m,parts]of obstacleBatches){
  const merged=mergeGeometries(parts,false)!;parts.forEach(p=>p.dispose());merged.userData.environmentUV=true;
  const mesh=new T.Mesh(merged,m);mesh.name=`act3-obstacle-${m.name}`;mesh.userData.bakedEnvironment=true;mesh.castShadow=mesh.receiveShadow=true;obstaclesGroup.add(mesh);
 }
 // Unused room-private finishes still have one disposal owner.
 for(const m of [edge,dark,lamp,resin])if(!batches.has(m)&&!obstacleBatches.has(m))m.dispose();
 root.userData.replacesGenericObstacles=id!=='service-shaft-landing';
 return root;
}
