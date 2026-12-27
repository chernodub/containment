import {BROOD_SPECIES, isBroodSpecies, SPECIES_RIG, type BroodRig} from '../game/enemies/species';
import {scheduleActorSkeletons} from './ActorSkeletonScheduling';
import {extractActorLODs} from './ActorLOD';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import * as T from 'three';
import {loadAuthoredMotion} from './motion/MotionAssets';
import {initDeathPhysics} from './DeathRagdolls';
import {GLTFLoader,type GLTF} from 'three/addons/loaders/GLTFLoader.js';
import {KTX2Loader} from 'three/addons/loaders/KTX2Loader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {prepareFlatActorSkin} from './ActorFlatSkin';
import {authorActorRegions} from './ActorRegions';
import {decodePickupModels} from './PickupModels';
export const ASSET_NAMES=['marine','dretch','basilisk','marauder','dragoon','tyrant','pistol','rifle','shotgun','plasma','rocket','brood-pod','matron','brute',...BROOD_SPECIES] as const;
export type AssetName=typeof ASSET_NAMES[number];
const rigAssets: Record<BroodRig, AssetName> = {
 crawler:'dretch', stalker:'basilisk', spitter:'marauder', carrier:'dragoon', brute:'brute',
};
// The scene owns the buffers, materials and textures used by live clones.
// Drop the parser and the compressed GLB after decoding the final clip.
type ActorTemplate=Pick<GLTF,'scene'|'animations'>;
const templates=new Map<AssetName,ActorTemplate>();
const pending=new Map<AssetName,Promise<ActorTemplate>>();
let assetDirectory='assets/models/';
function loadAsset(name:AssetName,loader:GLTFLoader):Promise<ActorTemplate>{
 const existing=templates.get(name);if(existing)return Promise.resolve(existing);
 const inFlight=pending.get(name);if(inFlight)return inFlight;
 // Share the entire decode, not just its HTTP transfer: each parser owns its
 // embedded images. A failed request must remain retryable on the next boot.
 const url=name==='brood-pod'?`${import.meta.env.BASE_URL}assets/brood-growth/brood-pod${assetDirectory.endsWith('plain/')?'':'-ktx'}.glb`:`${import.meta.env.BASE_URL}${assetDirectory}${name}.glb`;
 const work=loader.loadAsync(url).then(async asset=>{
  // Share locomotion, construction pose and fallback clips. A strike baked
  // on this particular skin takes precedence over the shared attack, with
  // its own contact frame. Each live actor still has an independent mixer.
  const shared=isBroodSpecies(name)
   ? (await loadAsset(rigAssets[SPECIES_RIG[name]],loader)).animations
   : await loadAuthoredMotion(name,loader);
  const local=new Set<string>();
  asset.animations.forEach((clip,i)=>{
   if(!clip.name.startsWith('m10-'))return;
   Object.assign(clip,{userData:{...asset.parser.json.animations[i].extras,broodSequence:true}});
   local.add(clip.name);
  });
  for(const clip of shared)if(!local.has(clip.name))asset.animations.push(clip);
  return registerAsset(name,asset);
 }).finally(()=>pending.delete(name));
 pending.set(name,work);return work;
}
export function registerAsset(name:AssetName,asset:ActorTemplate){
 if(name==='matron')asset.scene.traverse(node=>{
  if(!(node instanceof T.Mesh))return;
  const mask=node.geometry.getAttribute('_k11region');
  if(mask)node.geometry.setAttribute('k11EmissionRegion',mask);
 });
 const finishLOD=extractActorLODs(asset.scene);
 // Keep k11Family for semantic rig masks. The reference height is specific
 // to the skin, including its hood, sail or spines.
 if(isBroodSpecies(name))asset.scene.traverse(node=>{
  if(node instanceof T.SkinnedMesh)node.userData.broodSpecies=name;
 });
 if(name==='matron'||name==='brood-pod')authorActorRegions(asset.scene,false);
 if(['pistol','rifle','shotgun','plasma','rocket'].includes(name)){
  asset.scene.traverse(node=>{
   if(node instanceof T.Mesh){
    const count=node.geometry.getAttribute('position').count;
    node.geometry.setAttribute('actorRegion',new T.Uint8BufferAttribute(new Uint8Array(count).fill(8),1));
   }
  });
 }
 if(isBroodSpecies(name)||['marine','tyrant','brute','marauder','basilisk','dretch','dragoon'].includes(name)){authorActorRegions(asset.scene,name==='marine');prepareFlatActorSkin(asset.scene,name,asset.animations);}
 asset.scene.traverse(o=>{if(o instanceof T.Mesh){o.geometry.userData.sharedAsset=true;o.castShadow=o.receiveShadow=true;o.frustumCulled=false;const materials=Array.isArray(o.material)?o.material:[o.material];for(const m of materials)if(m instanceof T.MeshStandardMaterial){for(const map of [m.map,m.normalMap,m.roughnessMap,m.metalnessMap,m.emissiveMap])if(map)map.anisotropy=8;}}});
 finishLOD();
 const template={scene:asset.scene,animations:asset.animations};
 templates.set(name,template);
 return template;
}
export async function preloadAssets(progress:(fraction:number)=>void=()=>{},renderer?:T.WebGLRenderer){
 // Physics is optional presentation. Asset loading must survive WASM failure.
 const physics=initDeathPhysics().catch(()=>{/* Frozen-pose toss remains available. */});
 const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);let completed=0;
 const compressed=renderer&&['WEBGL_compressed_texture_astc','WEBGL_compressed_texture_etc','WEBGL_compressed_texture_s3tc','EXT_texture_compression_bptc'].some(name=>renderer.extensions.has(name));
 const ktx=compressed?new KTX2Loader().setTranscoderPath(`${import.meta.env.BASE_URL}assets/basis/`).setWorkerLimit(2).detectSupport(renderer):undefined;
 assetDirectory=ktx?'assets/models/':'assets/models/plain/';
 if(ktx)loader.setKTX2Loader(ktx);
 // Four concurrent transfers keep startup responsive on slower connections.
 // Decode the pickup atlas with the actor workers while they are still alive.
 // The scene passes to PickupInstances, which owns its textures and disposal.
 const queue:Array<AssetName|'pickups'>=[...ASSET_NAMES,'pickups'];
 const total=queue.length;
 let pickups:T.Group|undefined;
 try{
  await Promise.all(Array.from({length:4},async()=>{
   while(queue.length){
    const name=queue.shift()!;
    if(name==='pickups')pickups=await decodePickupModels(loader);
    else await loadAsset(name,loader);
    progress(++completed/total);
   }
  }));
 }finally{ktx?.dispose();}
 await physics;
 return pickups;
}
export function instantiateAsset(name:AssetName){
 const asset=templates.get(name);if(!asset)throw new Error(`Asset ${name} was not loaded`);
 const root=clone(asset.scene);const materials:T.MeshStandardMaterial[]=[],materialCopies=new Map<T.Material,T.Material>(),skeletons:T.Skeleton[]=[];
 root.traverse(o=>{if(o instanceof T.Mesh){
  const copy=(m:T.Material)=>{let c=materialCopies.get(m);if(!c){c=m.clone();c.userData.actorMaterial=true;materialCopies.set(m,c);if(c instanceof T.MeshStandardMaterial)materials.push(c);}return c;};
  o.material=Array.isArray(o.material)?o.material.map(copy):copy(o.material);
  if(o instanceof T.SkinnedMesh){const own=o.skeleton,shared=skeletons.find(s=>s.bones.length===own.bones.length&&s.bones.every((b,i)=>b===own.bones[i]&&s.boneInverses[i].equals(own.boneInverses[i])));if(shared)o.skeleton=shared;else skeletons.push(own);}
 }});
 scheduleActorSkeletons(root,name);
 return{root,clips:asset.animations,materials};
}
