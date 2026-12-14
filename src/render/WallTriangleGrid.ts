import * as T from 'three';

type Entry={mesh:T.Mesh;matrix:T.Matrix4;geometry:T.BufferGeometry;order:number;active:boolean};
type Bin={entry:Entry;index:T.BufferAttribute;faces:Uint32Array;box:T.Box3;sphere:T.Sphere};
const CELL=2, EDGE=1e-7;
// Include the full runout of a wall splash centred at .8 m.
const LOW=.14,HIGH=1.46;
const key=(x:number,z:number)=>`${x},${z}`;
const visible=(object:T.Object3D)=>{for(let o:T.Object3D|null=object;o;o=o.parent)if(!o.visible)return false;return true;};

/** Short horizontal probes over room geometry. Raycasts are synchronous, so
 * all cells in a prepared deck can share a single off-scene query mesh.
 * Each cell owns only indices, source face IDs and local bounds. */
export class WallTriangleGrid {
 private readonly entries=new Map<T.Object3D,Entry>();
 private readonly cells=new Map<string,Bin[]>();
 private readonly fallback:T.Object3D[]=[];
 private readonly order=new Map<T.Object3D,number>();
 private readonly end=new T.Vector3();
 private query?:T.Mesh;
 private world?:T.Object3D;

 prepare(world:T.Object3D){
  this.clear();this.world=world;
  world.updateWorldMatrix(true,true);
  const point=new T.Vector3(),local=new T.Vector3(),bounds=new T.Box3();
  world.traverse(object=>{
   const order=this.order.size;this.order.set(object,order);
   if(object.raycast===T.Object3D.prototype.raycast)return;
   if(Object.getPrototypeOf(object)!==T.Mesh.prototype||object.raycast!==T.Mesh.prototype.raycast){this.fallback.push(object);return;}
   const mesh=object as T.Mesh,geometry=mesh.geometry,position=geometry.getAttribute('position'),index=geometry.index;
   if(!position||'isGLBufferAttribute' in position||Array.isArray(mesh.material)||geometry.morphAttributes.position?.length||
      geometry.drawRange.start!==0||geometry.drawRange.count<(index?.count??position.count)){
    this.fallback.push(object);return;
   }
   const entry={mesh,matrix:mesh.matrixWorld.clone(),geometry,order,active:false};
   const bins=new Map<string,{indices:number[];faces:number[];bounds:T.Box3}>();
   for(let i=0;i+2<(index?.count??position.count);i+=3){
    bounds.makeEmpty();let low=Infinity,high=-Infinity;
    for(let j=0;j<3;j++){
     point.fromBufferAttribute(position,index?.getX(i+j)??i+j).applyMatrix4(entry.matrix);
     bounds.expandByPoint(point);low=Math.min(low,point.y);high=Math.max(high,point.y);
    }
    if(high<LOW||low>HIGH)continue;
    for(let x=Math.floor((bounds.min.x-EDGE)/CELL);x<=Math.floor((bounds.max.x+EDGE)/CELL);x++)
     for(let z=Math.floor((bounds.min.z-EDGE)/CELL);z<=Math.floor((bounds.max.z+EDGE)/CELL);z++){
      const cell=key(x,z);
      let b=bins.get(cell);
      if(!b){b={indices:[],faces:[],bounds:new T.Box3()};bins.set(cell,b);}
      for(let j=0;j<3;j++){
       const v=index?.getX(i+j)??i+j;b.indices.push(v);b.bounds.expandByPoint(local.fromBufferAttribute(position,v));
      }
      b.faces.push(i/3);
     }
   }
   this.entries.set(mesh,entry);
   for(const [cell,b] of bins){
    const query=this.query??=new T.Mesh(new T.BufferGeometry(),mesh.material);
    // Let Three select the index width exactly as it would for a separate mesh.
    const index=query.geometry.setIndex(b.indices).index!;
    const list=this.cells.get(cell)??[];
    list.push({entry,index,faces:new Uint32Array(b.faces),box:b.bounds,sphere:b.bounds.getBoundingSphere(new T.Sphere())});
    this.cells.set(cell,list);
   }
  });
 }

 clear(){
  this.query?.geometry.dispose();this.query=undefined;
  this.cells.clear();this.entries.clear();this.order.clear();this.fallback.length=0;this.world=undefined;
 }

 intersect(world:T.Object3D,ray:T.Raycaster,hits:T.Intersection[],only?:T.Object3D){
  ray.ray.at(ray.far,this.end);
  if(this.world!==world||Math.min(ray.ray.origin.y,this.end.y)<LOW||Math.max(ray.ray.origin.y,this.end.y)>HIGH){
   ray.intersectObject(only??world,!only,hits);
   if(!only)for(let i=hits.length-1;i>=0;i--)if(!visible(hits[i].object))hits.splice(i,1);
   return;
  }
  const active=(entry:Entry)=>entry.mesh.geometry===entry.geometry&&entry.mesh.matrixWorld.equals(entry.matrix)&&!Array.isArray(entry.mesh.material);
  if(only){
   const entry=this.entries.get(only);
   if(!entry||!active(entry)){ray.intersectObject(only,false,hits);return;}
  }else{
   for(const entry of this.entries.values()){
    entry.active=entry.mesh.layers.test(ray.layers)&&visible(entry.mesh);
    if(entry.active&&!active(entry)){entry.active=false;entry.mesh.raycast(ray,hits);}
   }
   for(const object of this.fallback)if(object.layers.test(ray.layers)&&visible(object))object.raycast(ray,hits);
  }
  const origin=ray.ray.origin;
  // The longest probe is shorter than a cell. This covers crossed cells and
  // at most one extra corner cell without boundary-sensitive DDA stepping.
  for(let x=Math.floor((Math.min(origin.x,this.end.x)-EDGE)/CELL);x<=Math.floor((Math.max(origin.x,this.end.x)+EDGE)/CELL);x++)
   for(let z=Math.floor((Math.min(origin.z,this.end.z)-EDGE)/CELL);z<=Math.floor((Math.max(origin.z,this.end.z)+EDGE)/CELL);z++){
    const list=this.cells.get(key(x,z));if(!list)continue;
    for(const {entry,index,faces,box,sphere} of list){
     if(only?entry.mesh!==only:!entry.active)continue;
     const query=this.query!,geometry=query.geometry;
     geometry.attributes=entry.geometry.attributes;
     geometry.index=index;geometry.boundingBox=box;geometry.boundingSphere=sphere;
     query.matrixWorld.copy(entry.matrix);query.material=entry.mesh.material;
     const start=hits.length;query.raycast(ray,hits);
     for(let i=start;i<hits.length;i++){const hit=hits[i];hit.object=entry.mesh;hit.faceIndex=faces[hit.faceIndex!];}
    }
   }
  hits.sort((a,b)=>a.distance-b.distance||(this.order.get(a.object)??0)-(this.order.get(b.object)??0)||
   (this.entries.has(a.object)?(a.faceIndex??0)-(b.faceIndex??0):0));
 }
}
