import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {litByMap} from './light';

/** Socketed pieces of one small moving part, batched into one opaque surface. */
export function hardware(name:string,pieces:readonly [T.BufferGeometry,number][]){
 const parts=pieces.map(([source,ink])=>{
  const part=source.index?source.toNonIndexed():source;
  if(part!==source)source.dispose();
  const count=part.getAttribute('position').count,color=new T.Color(ink);
  const colors=new T.BufferAttribute(new Float32Array(count*3),3);
  for(let i=0;i<count;i++)colors.setXYZ(i,color.r,color.g,color.b);
  part.setAttribute('color',colors);
  return part;
 });
 const geometry=mergeGeometries(parts);
 parts.forEach(part=>part.dispose());
 const material=litByMap(new T.MeshStandardMaterial({name,vertexColors:true,metalness:.37,roughness:.39}));
 const mesh=new T.Mesh(geometry,material);
 mesh.name=name;
 mesh.castShadow=mesh.receiveShadow=true;
 mesh.userData.ragdollCollision=false;
 return mesh;
}

export function pivot(name:string,x:number,y:number,z:number){
 const group=new T.Group();
 group.name=name;
 group.position.set(x,y,z);
 group.visible=false;
 group.userData.ragdollCollision=false;
 return group;
}

/**
 * The ship kits export the individual solids of a fixture in a single batch
 * per finish. Give a moving solid back its pivot without unbatching the room.
 * Stow the original triangles at the end of the index and hide that tail only
 * while the pivot is in use. Static runs retain their single draw per finish.
 * Each moving part has its own compact buffers, only the material is shared.
 */
export function articulate(model:T.Group,pivots:readonly T.Group[],
 select:(p:T.Vector3,finish:string,ink:T.Color)=>T.Group|undefined,sources=['static']){
 const ranges:{geometry:T.BufferGeometry;fixed:number;full:number}[]=[];
 const p=new T.Vector3(),ink=new T.Color();
 for(const source of sources)model.getObjectByName(source)?.traverse(o=>{
  if(!(o instanceof T.Mesh)||o instanceof T.InstancedMesh)return;
  const geometry=o.geometry as T.BufferGeometry;
  const {index,attributes:{position,color}}=geometry;
  if(!index||!color||o.material.transparent)return;
  const owners=new Uint8Array(position.count),mapped=new Uint32Array(position.count);
  const parts=pivots.map(group=>({group,vertices:[] as number[],triangles:[] as number[]}));
  for(let i=0;i<position.count;i++){
   p.fromBufferAttribute(position,i).applyMatrix4(o.matrixWorld);
   const group=select(p,o.material.name,ink.fromBufferAttribute(color,i));
   if(!group)continue;
   const owner=pivots.indexOf(group);
   owners[i]=owner+1;
   mapped[i]=parts[owner].vertices.push(i)-1;
  }
  if(!parts.some(part=>part.vertices.length))return;
  const moving:number[]=[];
  let fixed=0;
  for(let i=0;i<index.count;i+=3){
   const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2),owner=owners[a];
   if(owner&&owners[b]===owner&&owners[c]===owner){
    parts[owner-1].triangles.push(mapped[a],mapped[b],mapped[c]);
    moving.push(a,b,c);
   }else{
    index.array[fixed++]=a;index.array[fixed++]=b;index.array[fixed++]=c;
   }
  }
  index.array.set(moving,fixed);
  ranges.push({geometry,fixed,full:index.count});
  for(const {group,vertices,triangles} of parts){
   if(!triangles.length)continue;
   const part=new T.BufferGeometry().setIndex(triangles);
   for(const [name,attribute] of Object.entries(geometry.attributes)){
    const size=attribute.itemSize,packed=new Float32Array(vertices.length*size);
    for(let i=0;i<vertices.length;i++)for(let j=0;j<size;j++)
     packed[i*size+j]=attribute.getComponent(vertices[i],j);
    part.setAttribute(name,new T.BufferAttribute(packed,size));
   }
   const at=group.position;
   part.applyMatrix4(new T.Matrix4().makeTranslation(-at.x,-at.y,-at.z).multiply(o.matrixWorld));
   const mesh=new T.Mesh(part,o.material);
   mesh.name=group.name+'-'+o.material.name;
   mesh.castShadow=o.castShadow;
   mesh.receiveShadow=o.receiveShadow;
   mesh.userData.ragdollCollision=false;
   group.add(mesh);
  }
 });
 model.add(...pivots);
 let active=false;
 return (on:boolean)=>{
  if(active===on)return false;
  active=on;
  for(const {geometry,fixed,full} of ranges)geometry.setDrawRange(0,on?fixed:full);
  for(const group of pivots)group.visible=on;
  return true;
 };
}

/** Dynamic fixtures live in the room's otherwise frozen transform hierarchy. */
export function pose(part:T.Object3D){
 part.updateMatrix();
 part.updateMatrixWorld(true);
}
