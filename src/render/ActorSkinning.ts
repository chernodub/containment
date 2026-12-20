import type {Material, SkinnedMesh, WebGLRenderer} from 'three';

// One program size covers the marine (122 bones) and the brood. Leave at
// least 256 vertex uniform vectors for Three's transforms, lights and hooks.
const poseCapacity = 128;
export function supportsActorPose(renderer: WebGLRenderer): boolean {
  return renderer.capabilities.maxVertexUniforms >= 4 * poseCapacity + 256;
}

export const actorPoseShader = /* glsl */ `
#ifdef USE_SKINNING
  uniform mat4 bindMatrix, bindMatrixInverse;
  uniform mat4 actorPose[${poseCapacity}];
  mat4 getBoneMatrix(const in float i) { return actorPose[int(i)]; }
#endif
`;

// Materials are cloned per actor. Three uploads standard material uniforms
// only on a material change, so a finish shared across different skeletons
// must keep using Three's per-draw texture binding.
const poses = new WeakMap<Material, Float32Array | null>();
export function registerActorPose(mesh: SkinnedMesh): void {
  const {bones, boneMatrices} = mesh.skeleton;
  const fits = bones.length > 0 && bones.length <= poseCapacity && boneMatrices?.length === 16 * bones.length;
  for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
    if (!material.userData.authoredActorFinish) continue;
    const previous = poses.get(material);
    poses.set(material, fits && (previous === undefined || previous === boneMatrices) ? boneMatrices : null);
  }
}

export function actorPose(material: Material): Float32Array | null {
  return poses.get(material) ?? null;
}

/**
 * Most suit and creature vertices are rigid. Keep Three's position,
 * normal and tangent math and its summation order, but don't fetch a
 * matrix whose coefficient is exactly zero. Check
 * lanes independently so this also works with sparse frost and LOD weights.
 */
export const actorSkinBase = /* glsl */ `
#ifdef USE_SKINNING
  mat4 boneMatX = getBoneMatrix(skinIndex.x);
  mat4 boneMatY = mat4(0.0);
  mat4 boneMatZ = mat4(0.0);
  mat4 boneMatW = mat4(0.0);
  if (skinWeight.y != 0.0) boneMatY = getBoneMatrix(skinIndex.y);
  if (skinWeight.z != 0.0) boneMatZ = getBoneMatrix(skinIndex.z);
  if (skinWeight.w != 0.0) boneMatW = getBoneMatrix(skinIndex.w);
#endif
`;

// Accumulate positions and directions together, so each active bone is read
// once and need not stay live across the rest of the vertex shader. Weight
// the transformed point, not the matrix, to keep Three's rounding order.
// The depth and mask passes use exactly the same position calculation.
function actorSkin(normals: boolean): string {
  return /* glsl */ `
#ifdef USE_SKINNING
  vec4 skinVertex = bindMatrix * vec4(transformed, 1.0);
  mat4 bone = getBoneMatrix(skinIndex.x);
  vec4 skinned = bone * skinVertex * skinWeight.x;
  ${normals ? 'mat3 skinMatrix = skinWeight.x * mat3(bone);' : ''}
  ${['y', 'z', 'w'].map(lane => /* glsl */ `
  if (skinWeight.${lane} != 0.0) {
    bone = getBoneMatrix(skinIndex.${lane});
    skinned += bone * skinVertex * skinWeight.${lane};
    ${normals ? `skinMatrix += skinWeight.${lane} * mat3(bone);` : ''}
  }`).join('\n')}
  transformed = (bindMatrixInverse * skinned).xyz;
#endif
`;
}

export const actorSkinPosition = actorSkin(false);

// Directions have w=0, so only the linear part of each affine matrix enters
// the normal and tangent calculation.
const actorSkinWithNormals = actorSkin(true) + /* glsl */ `
#ifdef USE_SKINNING
  skinMatrix = mat3(bindMatrixInverse) * skinMatrix * mat3(bindMatrix);
  objectNormal = skinMatrix * objectNormal;
  #ifdef USE_TANGENT
    objectTangent = skinMatrix * objectTangent;
  #endif
#endif
`;

// Move the position setup, including any plate motion and morph targets,
// ahead of skinning. Leave normal projection and displacement in that order.
// An unfamiliar chunk layout keeps Three's original skinning path.
const standardSkin = /#include <skinbase_vertex>\s*#include <skinnormal_vertex>\s*(#include <defaultnormal_vertex>\s*#include <normal_vertex>)\s*(#include <begin_vertex>[\s\S]*?#include <morphtarget_vertex>)\s*#include <skinning_vertex>/;

export function skinActorVertices(source: string): string {
  return source.replace(standardSkin, `$2\n${actorSkinWithNormals}\n$1`);
}
