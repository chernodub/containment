import {applySurfacePolygonOffset, markKitFallback} from './surfaceDepthLayers';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {RoomTemplate,Point} from '../../game/roguelike/types';
import {SHIP_ARCHITECTURE_LAYOUTS,SHIP_ARCHITECTURE_PLANS} from '../../game/roguelike/shipArchitectureLayouts';
import {environmentObstacle,shipEnvironment} from '../ShipEnvironments';
import {act4Architecture} from '../Act4Architecture';
import {shipDeckGeometry} from './ShipDeckGeometry';

/** One template-driven deck/bulkhead family, batched at the room boundary.
 * Cutaway heights keep foreground walls below bodies. Solids never overhang
 * their collision polygons; external ribs sit outside the authored hull. */
export const BESPOKE_SHIP_ROOMS=new Set(['overload-floor']);
export function shipArchitectureRoom(id:string,t:RoomTemplate):T.Group|null {
  if(t.arenaSeed===undefined&&(!Object.hasOwn(SHIP_ARCHITECTURE_LAYOUTS,id)||BESPOKE_SHIP_ROOMS.has(id)))return null;
  const root=new T.Group();root.name='l8-ship-architecture';
  const environment=shipEnvironment(id)!;
  const material=(name:string,color:number,metalness=.2)=>{
    const m=new T.MeshStandardMaterial({color,metalness,roughness:.83});
    m.name=name;m.userData.actorMaterial=true;return m;
  };
  const deck=material('painted-steel-deck',environment==='habitation'?0x646861:0x46565c);
  const steel=material('ship-bulkhead',environment==='habitation'?0x6f7568:0x55646b,.45);
  const cutaway=material('ship-interior-cutaway',0x758990,.35);cutaway.vertexColors=true;
  applySurfacePolygonOffset(cutaway, 'recessedShell');
  const dark=material('ship-bulkhead-recess',0x17232b);
  const trim=material('ship-bulkhead-ribs',0x85908b,.55);
  const practical=material(environment==='habitation'?'ship-warm-practical':'ship-cold-practical',environment==='habitation'?0xe4b37b:0x9bc7d2);
  practical.emissive.copy(practical.color);practical.emissiveIntensity=.65;practical.userData.motivatedEmitter=true;
  const batches=new Map<T.Material,T.BufferGeometry[]>();
  const push=(g:T.BufferGeometry,m:T.Material)=>{const flat=g.index?g.toNonIndexed():g.clone();g.dispose();if(m===cutaway){const normal=flat.getAttribute('normal'),values=new Float32Array(normal.count*3);for(let i=0;i<normal.count;i++){const v=normal.getY(i)>.5?1.15:normal.getZ(i)>.35?.38:.72;values.set([v,v,v],i*3);}flat.setAttribute('color',new T.BufferAttribute(values,3));}const a=batches.get(m)??[];a.push(flat);batches.set(m,a);};
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,m:T.Material,angle=0)=>push(new T.BoxGeometry(w,h,d).rotateY(angle).translate(x,y,z),m);
  const hull=t.boundary??[{x:0,y:0},{x:t.width,y:0},{x:t.width,y:t.height},{x:0,y:t.height}];
  const path=(p:readonly Point[])=>p.map(v=>new T.Vector2(v.x/32,-v.y/32));
  push(shipDeckGeometry(t),deck);
  root.userData.lightFixtures=[];
  // Winding in game XY is clockwise. The left normal is exterior in render XZ.
  for(let i=0;i<hull.length;i++){
    const a=hull[i],b=hull[(i+1)%hull.length],dx=(b.x-a.x)/32,dz=(b.y-a.y)/32,length=Math.hypot(dx,dz),angle=-Math.atan2(dz,dx);
    const nx=dz/length,nz=-dx/length,midX=(a.x+b.x)/64,midZ=(a.y+b.y)/64;
    const height=dx>0?1.65:dx<0?.48:.85;
    box(midX+nx*.15,height/2,midZ+nz*.15,length,height,.30,steel,angle);
    box(midX+nx*.15,height+.025,midZ+nz*.15,length,.05,.32,trim,angle);
    const count=Math.max(1,Math.ceil(length/3.8));
    for(let j=0;j<count;j++){
      const f=(j+.5)/count,x=(a.x+(b.x-a.x)*f)/32,z=(a.y+(b.y-a.y)*f)/32;
      box(x+nx*.24,height/2,z+nz*.24,.16,height,.24,dark,angle);
      if(dx<=0)continue;
      box(x+nx*.02,height-.16,z+nz*.02,Math.min(1.1,length/count*.4),.08,.08,practical,angle);
      root.userData.lightFixtures.push({x:x+nx*.02,y:height-.16,z:z+nz*.02,color:practical.emissive.getHex(),nativeColor:true,poolStyle:1,poolAngle:angle,poolWidth:.35,poolDepth:5,gain:.55});
    }
  }
  // Partitions are sealed wall ribbons; unlike scenery boxes their top and
  // sides reproduce the exact polygon.
  for(const p of t.voids??[]){
    const wallShape=new T.Shape(path(p));
    const wall=new T.ExtrudeGeometry(wallShape,{depth:.90,bevelEnabled:false,steps:1,curveSegments:1});wall.rotateX(-Math.PI/2);push(wall,cutaway);
    for(let i=0;i<p.length;i++){
      const a=p[i],b=p[(i+1)%p.length],dx=(b.x-a.x)/32,dz=(b.y-a.y)/32,length=Math.hypot(dx,dz);
      if(length<1)continue;
      for(let s=.4;s<length-.1;s+=.8){
       const f=s/length,x=(a.x+(b.x-a.x)*f)/32,z=(a.y+(b.y-a.y)*f)/32;
       box(x,.40,z,.045,.68,.045,dark);
       if(environment==='security')box(x,.83,z,.035,.12,.035,trim);
      }
      box((a.x+b.x)/64,.89,(a.y+b.y)/64,length,.04,.04,trim,-Math.atan2(dz,dx));
    }
  }
  for(const [m,parts]of batches){const merged=mergeGeometries(parts,false)!;parts.forEach(p=>p.dispose());const mesh=new T.Mesh(merged,m);mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);}
  for(const material of [deck,steel,cutaway,dark,trim,practical])if(!batches.has(material))material.dispose();
  const act4=act4Architecture(id,t,undefined,SHIP_ARCHITECTURE_PLANS[id as keyof typeof SHIP_ARCHITECTURE_PLANS]);if(act4)root.add(act4);
  const equipment=markKitFallback(new T.Group());equipment.name='l8-equipment';root.add(equipment);
  for(const [i,r]of t.obstacles.entries()){
    if(t.arenaSeed!==undefined){
     const h=.90;
     const g=new T.BoxGeometry(r.width/32,h,r.height/32).translate((r.x+r.width/2)/32,h/2,(r.y+r.height/2)/32);
     const mesh=new T.Mesh(g,dark.clone());mesh.material.userData.actorMaterial=true;mesh.name='cutaway-equipment-plinth';mesh.castShadow=mesh.receiveShadow=true;equipment.add(mesh);
    }else {
     const model=environmentObstacle(environment,{x:r.x/32,y:r.y/32,width:r.width/32,height:r.height/32},i,id);
     model.updateMatrixWorld(true);const sourceHeight=new T.Box3().setFromObject(model).max.y;
     // Live hull machinery uses the same low cutaway datum as partitions.
     // Keep the shared source owner, footprint, palette and legacy builder.
     if(sourceHeight>.91)model.scale.y*=.91/sourceHeight;
     model.userData.cutawaySourceHeight=sourceHeight;model.userData.cutawayHeight=.91;equipment.add(model);
    }
  }
  root.userData.templateArchitecture=true;
  return root;
}
