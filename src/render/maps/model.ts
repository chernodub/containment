import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {litByMap} from './light';
import {getStaticColliderParts,setStaticColliderParts} from '../StaticColliderParts';

/** How strongly lamps and life lights outshine a lit surface, so they bloom. */
const GLOW=2.35;

function prepare(material:T.Material){
 if(!(material instanceof T.MeshStandardMaterial))return material;
 if(material.name==='glow'){
  const glow=new T.MeshBasicMaterial({name:'glow',vertexColors:true});
  glow.color.setScalar(GLOW);
  material.dispose();
  return glow;
 }
 if(material.name==='glass'){
  material.transparent=true;material.depthWrite=false;
 }
 if(!material.transparent){
  material.userData.mapFinish=true;
  // Expanded roughness contrast (#03): crisp metals stay glossy while matte stone keeps velvety range.
  if(material.name==='metal')material.roughness=Math.min(material.roughness,0.34);
  else if(material.name==='soft')material.roughness=Math.max(0.76,material.roughness);
  else if(material.roughness>0.68)material.roughness=Math.max(0.46,material.roughness-0.10);
 }
 return litByMap(material);
}

/**
 * Clear inserts under tread bars support bodies even where a single settling
 * ray slips through the gaps. Borrow the authored glazing for deck collision
 * since the normal static pass skips transparent materials.
 */
export function glazedDeck(model:T.Group,deck:T.Mesh,opacity:number,roughness:number){
 const guards=model.getObjectByName('guards');
 if(!(guards instanceof T.Mesh))return;
 const glass=guards.material as T.MeshStandardMaterial;
 glass.side=T.FrontSide;
 glass.opacity=opacity;
 glass.roughness=roughness;
 guards.userData.ragdollCollision=false;
 const panels=getStaticColliderParts(deck)??[{geometry:deck.geometry,matrix:new T.Matrix4(),name:deck.name}];
 const matrix=deck.matrixWorld.clone().invert().multiply(guards.matrixWorld);
 setStaticColliderParts(deck,[...panels,{geometry:guards.geometry,matrix,name:guards.name}]);
}

/** Let the glowing parts of one named group outshine the rest, such as the one lamp that marks the way. */
export function shine(model:T.Object3D,name:string,strength:number){
 model.getObjectByName(name)?.traverse(object=>{
  if(object instanceof T.Mesh&&(object.material as T.Material).name==='glow'){
   const bright=(object.material as T.MeshBasicMaterial).clone();
   bright.color.setScalar(GLOW*strength);object.material=bright;
  }
 });
}

/** Both security cameras turn within 0.8 m of their pivot. Animate every
 * frame, but refresh the room shadow only after at most 14 mm of travel
 * (under half a texel across these rooms' 2048-wide key projections). */
export function cameraSwivel(model:T.Object3D){
 const eye=model.getObjectByName('eye');
 let shadowPan=Infinity;
 return (pan:number,snap:boolean)=>{
  if(!eye)return false;
  if(eye.rotation.y!==pan){
   eye.rotation.y=pan;
   // The rest of the map is frozen.
   eye.updateMatrix();
   eye.updateMatrixWorld(true);
  }
  if(shadowPan===pan||(!snap&&Math.abs(shadowPan-pan)<.017))return false;
  shadowPan=pan;
  return true;
 };
}

/** Multiplies the color of one copy of a repeated object. Copies are named `<object>.<number>`. */
export type TintCopy=(name:string,position:T.Vector3,color:T.Color)=>void;

/**
 * Load `public/assets/maps/<id>.glb` as a group of named objects.
 * Objects that share one mesh in the file are drawn together as instances.
 * `tint` can shade each copy by where it stands; lamps and glass keep their color.
 */
export async function loadMapModel(id:string,tint?:TintCopy):Promise<T.Group>{
 const url=`${import.meta.env.BASE_URL}assets/maps/${id}.glb`;
 const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
 scene.updateMatrixWorld(true);
 const materials=new Map<T.Material,T.Material>(),copies=new Map<T.BufferGeometry,T.Mesh[]>();
 scene.traverse(object=>{
  if(!(object instanceof T.Mesh))return;
  const source=object.material as T.Material;
  if(!materials.has(source))materials.set(source,prepare(source));
  object.material=materials.get(source)!;
  object.castShadow=source.name!=='glass'&&source.name!=='glow';
  object.receiveShadow=true;
  copies.set(object.geometry,[...copies.get(object.geometry)??[],object]);
 });
 for(const [geometry,meshes] of copies){
  if(meshes.length===1)continue;
  const batch=new T.InstancedMesh(geometry,meshes[0].material,meshes.length);
  batch.name=meshes[0].name;
  batch.castShadow=meshes[0].castShadow;batch.receiveShadow=true;
  const lit=batch.castShadow&&tint,position=new T.Vector3(),color=new T.Color();
  meshes.forEach((mesh,index)=>{
   batch.setMatrixAt(index,mesh.matrixWorld);
   if(lit){
    tint(mesh.parent?.name||mesh.name,position.setFromMatrixPosition(mesh.matrixWorld),color.setScalar(1));
    batch.setColorAt(index,color);
   }
  });
  meshes.forEach(mesh=>mesh.removeFromParent());
  batch.computeBoundingSphere();
  scene.add(batch);
 }
 scene.name='map-model-'+id;
 return scene;
}
