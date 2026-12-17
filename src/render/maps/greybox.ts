import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {MapPlan} from '../../game/maps/contract';
import {litByMap} from './light';

const U=32;
export type Box=readonly [x:number,y:number,z:number,width:number,height:number,depth:number];

/** Axis-aligned block: centre x and z, underside y, all in metres. */
export function block(root:T.Object3D,material:T.Material,rows:readonly Box[],name=''){
 const parts=rows.map(([x,y,z,w,h,d])=>new T.BoxGeometry(w,h,d).translate(x,y+h/2,z));
 const mesh=new T.Mesh(mergeGeometries(parts),material);mesh.name=name;
 parts.forEach(part=>part.dispose());
 mesh.castShadow=mesh.receiveShadow=true;
 root.add(mesh);
 return mesh;
}

export const clay=(color:number,emissive=0)=>litByMap(new T.MeshStandardMaterial({color,roughness:.82,metalness:.05,emissive:color,emissiveIntensity:emissive}));

/**
 * Plain deck, walls and solids straight from the plan, to judge a layout in the real game.
 * `modelled` names what already has an authored model: `walls`, `floor`, `shaft`, or `solid-` and its place in the plan.
 */
export function greybox(plan:MapPlan,modelled:readonly string[]=[]){
 const root=new T.Group();root.name='map-'+plan.id;
 const floor=clay(0x59636b),wall=clay(0x7c8891),solid=clay(0x8b7d62),shaft=clay(0x2b3944);
 const shape=new T.Shape(plan.boundary.map(p=>new T.Vector2(p.x/U,-p.y/U)));
 for(const pit of plan.pits)shape.holes.push(new T.Path(pit.map(p=>new T.Vector2(p.x/U,-p.y/U))));
 const deck=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:.6,bevelEnabled:false}).rotateX(-Math.PI/2).translate(0,-.6,0),floor);
 deck.name='floor';deck.receiveShadow=true;root.add(deck);
 const run=(points:readonly Readonly<{x:number;y:number}>[],height:(edge:number)=>number,bottom:number,material:T.Material,out:number,name:string)=>{
  const parts:T.BufferGeometry[]=[];
  for(let i=0;i<points.length;i++){
   const a=points[i],b=points[(i+1)%points.length],dx=(b.x-a.x)/U,dz=(b.y-a.y)/U,length=Math.hypot(dx,dz),h=height(i);
   parts.push(new T.BoxGeometry(length+.3,h-bottom,.3).translate(0,(h+bottom)/2,-out*.15)
    .rotateY(-Math.atan2(dz,dx)).translate((a.x+b.x)/2/U,0,(a.y+b.y)/2/U));
  }
  const mesh=new T.Mesh(mergeGeometries(parts),material);mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);
  parts.forEach(part=>part.dispose());
 };
 // Walls that face the camera stand tall, with the returns that join them.
 // The rest stay below the fight.
 const edges=plan.boundary,faces=(i:number)=>edges[(i+1)%edges.length].x-edges[i%edges.length].x;
 const tall=(i:number)=>faces(i)>1||faces(i)===0&&faces(i+edges.length-1)>1&&faces(i+1)>1;
 run(edges,i=>tall(i)?3.6:1.1,0,wall,1,'walls');
 for(const pit of plan.pits)run(pit,()=>-.6,-14,shaft,1,'shaft');
 plan.solids.forEach((r,i)=>block(root,solid,[[(r.x+r.width/2)/U,0,(r.y+r.height/2)/U,r.width/U,1.15,r.height/U]],'solid-'+i));
 // Taking a blockout away after building it keeps this list readable, and nothing is drawn twice.
 for(const part of root.children.filter(c=>modelled.includes(c.name))){part.removeFromParent();(part as T.Mesh).geometry.dispose();}
 return root;
}
