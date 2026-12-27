import {isBroodSpecies} from '../game/enemies/species';
import {intactGeometry, retainedVertices} from './damage/BroodAnatomy';
import * as T from 'three';
import {isAnatomicalBone} from './motion/AnatomicalFrost';
import {registerActorPose} from './ActorSkinning';

const families:Readonly<Partial<Record<string,string>>>={
 marine:'marine',dretch:'crawler',basilisk:'stalker',marauder:'spitter',dragoon:'carrier',brute:'brute',tyrant:'brute',
};

type Attribute=T.BufferAttribute|T.InterleavedBufferAttribute;
type WeightedSlots={
 indices:Attribute;weights:Attribute;indexVersion:number;weightVersion:number;
 slots:ReadonlySet<number>;lanes:number;
 bounds?:{positions:T.BufferAttribute;version:number;vertices:Uint32Array};
 initial?:{
  positions:Attribute;version:number;bind:T.Matrix4;inverse:T.Matrix4;
  palette:T.Matrix4[];box:T.Box3;sphere:T.Sphere;
 };
};
const weightedByGeometry=new WeakMap<T.BufferGeometry,WeightedSlots>();
const version=(attribute:Attribute)=>attribute instanceof T.InterleavedBufferAttribute?attribute.data.version:attribute.version;

function skinLayout(geometry:T.BufferGeometry):WeightedSlots|undefined {
 // A cut only swaps the index. Keep the full set of weighted slots seeded
 // and reuse its prepared palette instead of scanning the skin on impact.
 geometry=intactGeometry(geometry);
 const indices=geometry.getAttribute('skinIndex'),weights=geometry.getAttribute('skinWeight');
 if(!indices||!weights)return;
 const indexVersion=version(indices),weightVersion=version(weights),cached=weightedByGeometry.get(geometry);
 if(cached&&cached.indices===indices&&cached.weights===weights&&cached.indexVersion===indexVersion&&cached.weightVersion===weightVersion)return cached;
 const slots=new Set<number>();
 let lanes=0;
 for(let i=0;i<indices.count;i++)for(let c=0;c<4;c++)if(weights.getComponent(i,c)!==0){
  slots.add(indices.getComponent(i,c));
  lanes=Math.max(lanes,c+1);
 }
 const layout={indices,weights,indexVersion,weightVersion,slots,lanes};
 weightedByGeometry.set(geometry,layout);
 return layout;
}

export function weightedSlots(geometry:T.BufferGeometry):ReadonlySet<number>|undefined {
 return skinLayout(geometry)?.slots;
}

/** Skip only trailing zero weights during CPU posing. A sparse four-lane
 * skin with a single weight in W must still visit all four lanes. */
export function skinWeightLanes(geometry:T.BufferGeometry):number {
 return skinLayout(geometry)?.lanes??4;
}

/** Split normals and UV seams duplicate positions in the authored skins.
 * Keep the first occurrence for CPU bounds and camera framing only.
 * Creatures prepare both LODs up front. The marine prepares each visible rig. */
export function prepareSkinBounds(geometry: T.BufferGeometry): void {
 const positions = geometry.getAttribute('position');
 if (!(positions instanceof T.BufferAttribute) || !(positions.array instanceof Float32Array) ||
     positions.itemSize !== 3 || positions.normalized || geometry.hasAttribute('identityRole') ||
     Object.keys(geometry.morphAttributes).length) return;
 const layout = skinLayout(geometry);
 if (!layout || layout.bounds) return;
 const {indices, weights, lanes} = layout;
 const count = positions.count;
 if (!count || indices.count !== count || weights.count !== count || indices.itemSize !== 4 || weights.itemSize !== 4) return;

 const xyz = new Uint32Array(positions.array.buffer, positions.array.byteOffset, count * 3);
 const table = new Uint32Array(T.MathUtils.ceilPowerOfTwo(2 * count));
 const mask = table.length - 1;
 const vertices = new Uint32Array(count);
 let kept = 0;
 vertex: for (let i = 0; i < count; i++) {
  const p = i * 3;
  const hash = Math.imul(xyz[p], 73856093) ^ Math.imul(xyz[p+1], 19349663) ^ Math.imul(xyz[p+2], 83492791);
  let slot = (hash ^ (hash >>> 16)) & mask;
  // Probe through collisions and keep distinct joints at a shared position.
  while (table[slot]) {
   const j = table[slot] - 1;
   if (xyz[p] === xyz[j*3] && xyz[p+1] === xyz[j*3+1] && xyz[p+2] === xyz[j*3+2]) {
    let c = 0;
    while (c < lanes && indices.getComponent(i,c) === indices.getComponent(j,c) &&
           weights.getComponent(i,c) === weights.getComponent(j,c)) c++;
    if (c === lanes) continue vertex;
   }
   slot = (slot + 1) & mask;
  }
  table[slot] = i + 1;
  vertices[kept++] = i;
 }
 if (kept < count) layout.bounds = {positions, version: positions.version, vertices: vertices.slice(0, kept)};
}

/** Modified buffers, procedural overlays and other unprepared geometry use every vertex. */
export function skinBoundsVertices(geometry: T.BufferGeometry): Uint32Array | undefined {
 const retained = retainedVertices(geometry);
 if (retained) return retained;
 const bounds = skinLayout(geometry)?.bounds;
 if (bounds && bounds.positions === geometry.getAttribute('position') && bounds.version === bounds.positions.version &&
     !geometry.hasAttribute('identityRole')) return bounds.vertices;
}

const boneMatrices: T.Matrix4[] = [];
const bindVertex = new T.Vector4();
const skinPoint = new T.Vector3();
const identity = new T.Matrix4();

/** Skin a pose once per bounds query. As in Three, spheres and their boxes
 * use mesh coordinates. A box alone accumulates the world-space corpse. */
export function fitSkinBounds(mesh: T.SkinnedMesh, bounds: T.Box3 | null, sphere?: T.Sphere): void {
  const point = skinPoint;
  const positions = mesh.geometry.getAttribute('position');
  const joints = mesh.geometry.getAttribute('skinIndex');
  const weights = mesh.geometry.getAttribute('skinWeight');
  const standardSkin = mesh.getVertexPosition === T.SkinnedMesh.prototype.getVertexPosition
    && mesh.applyBoneTransform === T.SkinnedMesh.prototype.applyBoneTransform
    && !mesh.morphTargetInfluences?.length && joints?.itemSize === 4 && weights?.itemSize === 4;
  const layout = standardSkin ? skinLayout(mesh.geometry) : undefined;
  const lanes = layout?.lanes ?? 4;
  const localFit = bounds && sphere && bounds.isEmpty() && sphere.isEmpty();
  // The shipped skins use tightly packed joints and normalized weights.
  // Read them directly without decoding the attribute type per influence.
  const jointData = joints instanceof T.BufferAttribute && !joints.normalized &&
    (joints.array instanceof Uint8Array || joints.array instanceof Uint16Array) ? joints.array : undefined;
  const weightData = weights instanceof T.BufferAttribute && weights.normalized &&
    weights.array instanceof Uint16Array ? weights.array : undefined;
  const applyBind = !mesh.bindMatrix.equals(identity);
  const applyInverse = !mesh.bindMatrixInverse.equals(identity);
  if (standardSkin) {
    const {bones, boneInverses} = mesh.skeleton;
    for (let i = 0; i < bones.length; i++) {
      (boneMatrices[i] ??= new T.Matrix4()).multiplyMatrices(bones[i].matrixWorld, boneInverses[i]);
    }
    // Pooled clones start in the same pose. Only reuse the initial local
    // bounds for the identical geometry, bind transforms and bone palette.
    // skinLayout already invalidates on either joint or weight changes.
    const initial = layout?.initial;
    if (localFit && initial && initial.positions === positions && initial.version === version(positions) &&
        initial.bind.equals(mesh.bindMatrix) && initial.inverse.equals(mesh.bindMatrixInverse) &&
        initial.palette.length === bones.length && initial.palette.every((m, i) => m.equals(boneMatrices[i]))) {
      bounds.copy(initial.box);
      sphere.copy(initial.sphere);
      return;
    }
  }
  // Keep the original accumulation order for Three's expanding sphere.
  const vertices = standardSkin && !sphere ? skinBoundsVertices(mesh.geometry) : undefined;
  const count = vertices?.length ?? positions.count;
  for (let iVertex = 0; iVertex < count; iVertex++) {
    const index = vertices ? vertices[iVertex] : iVertex;
    if (standardSkin) {
      bindVertex.set(positions.getX(index), positions.getY(index), positions.getZ(index), 1);
      if (applyBind) bindVertex.applyMatrix4(mesh.bindMatrix);
      const {x, y, z, w} = bindVertex;
      let px = 0, py = 0, pz = 0;
      for (let i = 0; i < lanes; i++) {
        const offset = index * 4 + i;
        const weight = weightData ? weightData[offset] / 65535 : weights.getComponent(index, i);
        if (weight === 0) continue;
        const e = boneMatrices[jointData ? jointData[offset] : joints.getComponent(index, i)].elements;
        px += (e[0]*x + e[4]*y + e[8]*z + e[12]*w) * weight;
        py += (e[1]*x + e[5]*y + e[9]*z + e[13]*w) * weight;
        pz += (e[2]*x + e[6]*y + e[10]*z + e[14]*w) * weight;
      }
      point.set(px, py, pz);
      if (applyInverse) point.applyMatrix4(mesh.bindMatrixInverse);
    } else {
      mesh.getVertexPosition(index, point);
    }
    if (sphere) sphere.expandByPoint(point);
    else point.applyMatrix4(mesh.matrixWorld);
    bounds?.expandByPoint(point);
  }
  if (localFit && layout && !layout.initial) {
    layout.initial = {
      positions, version: version(positions), bind: mesh.bindMatrix.clone(), inverse: mesh.bindMatrixInverse.clone(),
      palette: boneMatrices.slice(0, mesh.skeleton.bones.length).map(m => m.clone()),
      box: bounds.clone(), sphere: sphere.clone(),
    };
  }
}

// Three requests this lazily for transparent sorting even with culling
// disabled. Reuse the joint matrices on the first Overclock echo instead
// of recomputing them for every weighted vertex of every suit piece.
function computeSkinSphere(this: T.SkinnedMesh): void {
 const sphere = (this.boundingSphere ??= new T.Sphere()).makeEmpty();
 fitSkinBounds(this, null, sphere);
}

const updateObject = T.Object3D.prototype.updateMatrixWorld;

// Freshly cloned bones are animated through quaternions. Defer the conversion
// to Euler angles until a caller actually uses them. Keep the proxy on the
// Euler object so the renderer's frequent bone property reads stay direct.
function deferBoneEuler(bone: T.Bone): void {
  const {rotation, quaternion} = bone;
  const sync = quaternion._onChangeCallback;
  let dirty = false, active = false;
  quaternion._onChange(() => { dirty = true; });
  const activate = () => {
    if (active) return;
    // Restore the original two-way binding permanently, even for a caller
    // that retains bone.rotation and only reads it after later pose changes.
    active = true;
    quaternion._onChange(sync);
    if (dirty) sync.call(quaternion);
  };
  Object.defineProperty(bone, 'rotation', {value: new Proxy(rotation, {
    get(target, key, receiver) {
      activate();
      return Reflect.get(target, key, receiver);
    },
    set(target, key, value, receiver) {
      activate();
      return Reflect.set(target, key, value, receiver);
    },
  })});
}

// A rig made entirely of bones and plain socket transforms contributes
// no draws. World matrix updates and skinning run independently of Three's
// visibility walk. Restore normal traversal before any new attachment renders.
function skipEmptyRig(root: T.Bone): void {
  if (!root.visible) return;
  const nodes: T.Object3D[] = [];
  root.traverse(node => nodes.push(node));
  if (nodes.some(node => node.constructor !== T.Bone && node.constructor !== T.Object3D)) return;
  // traverse collects parents before children. While the rig is unchanged,
  // a forced refresh can walk that same list without recursing or checking
  // each socket's type. Partial updates still follow Three's dirty flags.
  const updateRig = function(this: T.Bone, force?: boolean) {
    if (!force || !this.parent) return updateObject.call(this, force);
    for (const node of nodes) {
      if (node.matrixAutoUpdate) node.updateMatrix();
      if (node.matrixWorldAutoUpdate) node.matrixWorld.multiplyMatrices(node.parent!.matrixWorld, node.matrix);
      node.matrixWorldNeedsUpdate = false;
    }
  };
  if (nodes.every(node => node === root || node.updateMatrixWorld === updateObject)) {
    root.updateMatrixWorld = updateRig;
  }
  const restore = () => {
    root.visible = true;
    if (root.updateMatrixWorld === updateRig) root.updateMatrixWorld = updateBoneRoot;
    for (const node of nodes) {
      node.removeEventListener('childadded', restore);
      node.removeEventListener('childremoved', restore);
    }
  };
  for (const node of nodes) {
    node.addEventListener('childadded', restore);
    node.addEventListener('childremoved', restore);
  }
  root.visible = false;
}

// A moving actor forces all descendant matrices to be refreshed. Keep that
// common walk on bones only, without dispatching through each scene node.
// Follow the live hierarchy so new attachments always get their own update.
function updateBone(bone:T.Bone, parent:T.Object3D):void {
 if(bone.matrixAutoUpdate)bone.updateMatrix();
 if(bone.matrixWorldAutoUpdate)bone.matrixWorld.multiplyMatrices(parent.matrixWorld,bone.matrix);
 bone.matrixWorldNeedsUpdate=false;
 const children=bone.children;
 for(let i=0,n=children.length;i<n;i++){
  const child=children[i];
  if(child instanceof T.Bone && child.updateMatrixWorld===updateObject)updateBone(child,bone);
  else child.updateMatrixWorld(true);
 }
}

function updateBoneRoot(this:T.Bone,force?:boolean):void {
 if(force && this.parent)updateBone(this,this.parent);
 else updateObject.call(this,force);
}

// Three addresses four RGBA texels per bone using the actual texture width.
// One row fits every shipped rig (including the marine) and lets the texture
// use the original Float32 palette without copying or uploading square padding.
function computeActorBoneTexture<S extends T.Skeleton>(this:S):S {
 const matrices=this.boneMatrices;
 const width=this.bones.length*4;
 // Keep the stock layout for empty, padded or unusually large skeletons.
 // WebGL2 guarantees a texture width of at least 2048.
 if(!matrices||!width||width>2048||matrices.length!==width*4){
  T.Skeleton.prototype.computeBoneTexture.call(this);
  return this;
 }
 this.boneTexture=new T.DataTexture(matrices,width,1,T.RGBAFormat,T.FloatType);
 this.boneTexture.needsUpdate=true;
 return this;
}

/** Source skins and rigid frost islands share a palette across geometry swaps. */
export function scheduleActorSkeletons(root:T.Object3D,assetName?:string):void {
 // A skin can borrow a motion bank while owning a different set of
 // rigid frost joints (the Viper's vertebrae are the clearest example).
 const family=assetName&&(isBroodSpecies(assetName)?assetName:families[assetName]);
 const palettes=new Map<T.Skeleton,Set<number>>();
 const meshesBySkeleton=new Map<T.Skeleton,Array<{mesh:T.SkinnedMesh;geometry:T.BufferGeometry}>>();
 root.traverse(object=>{
  if(object instanceof T.Bone){
   deferBoneEuler(object);
   if(!(object.parent instanceof T.Bone) && object.updateMatrixWorld===updateObject){
    object.updateMatrixWorld=updateBoneRoot;
    skipEmptyRig(object);
   }
   return;
  }
  if(!(object instanceof T.SkinnedMesh))return;
  if(object.computeBoundingSphere===T.SkinnedMesh.prototype.computeBoundingSphere)
   object.computeBoundingSphere=computeSkinSphere;
  const slots=weightedSlots(object.geometry);
  if(!slots)return;
  let used=palettes.get(object.skeleton);
  if(!used){used=new Set();palettes.set(object.skeleton,used);}
  for(const slot of slots)used.add(slot);
  let tracked=meshesBySkeleton.get(object.skeleton);
  if(!tracked){tracked=[];meshesBySkeleton.set(object.skeleton,tracked);}
  tracked.push({mesh:object,geometry:object.geometry});
 });
 const diagnostics:{bones:number;weighted:number}[]=[];
 for(const [skeleton,used]of palettes){
  if(!skeleton.boneTexture&&skeleton.computeBoneTexture===T.Skeleton.prototype.computeBoneTexture)
   skeleton.computeBoneTexture=computeActorBoneTexture;
  // Only bind an array that stays in place if a shadow or effect pass
  // first requests a texture. Three's default may replace it with a padded one.
  const tracked=meshesBySkeleton.get(skeleton)??[];
  if(skeleton.computeBoneTexture===computeActorBoneTexture)
   for(const {mesh} of tracked)registerActorPose(mesh);
  if(family)skeleton.bones.forEach((bone,i)=>{if(isAnatomicalBone(bone.name,family))used.add(i);});
  const entry={bones:skeleton.bones.length,weighted:used.size};
  diagnostics.push(entry);
  if(used.size>=skeleton.bones.length||[...used].some(i=>i<0||i>=skeleton.bones.length))continue;
  let slots=[...used],seeded=false,bypassed=false;
  const offset=new T.Matrix4(),original=skeleton.update.bind(skeleton);
  skeleton.update=()=>{
   if(bypassed){original();return;}
   for(const item of tracked){
    if(item.mesh.geometry===item.geometry)continue;
    item.geometry=item.mesh.geometry;
    const next=weightedSlots(item.geometry);
    if(next){
     let grown=false;
     for(const slot of next)if(!used.has(slot)){used.add(slot);grown=true;}
     if(grown){
      entry.weighted=used.size;
      if(used.size>=skeleton.bones.length||[...used].some(i=>i<0||i>=skeleton.bones.length)){bypassed=true;original();return;}
      slots=[...used];seeded=false;
     }
    }
   }
   const matrices=skeleton.boneMatrices;
   if(!matrices||!seeded){
    original();
    if(skeleton.boneMatrices)seeded=true;
    return;
   }
   let changed=false;
   for(const index of slots){
    offset.multiplyMatrices(skeleton.bones[index].matrixWorld,skeleton.boneInverses[index]);
    // The texture upload covers the whole palette. Once a difference is
    // found, write the remaining slots straight into the Float32 buffer.
    const start=index*16;
    if(!changed){
     for(let c=0;c<16;c++){
      if(matrices[start+c]!==Math.fround(offset.elements[c])){changed=true;break;}
     }
    }
    if(changed)for(let c=0;c<16;c++)matrices[start+c]=offset.elements[c];
   }
   if(changed&&skeleton.boneTexture)skeleton.boneTexture.needsUpdate=true;
  };
 }
 root.userData.perf13Skeletons=diagnostics;
}
