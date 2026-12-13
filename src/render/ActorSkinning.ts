/**
 * Most suit and creature vertices are rigid. Each getBoneMatrix fetches four
 * texels. Keep Three's position, normal and tangent math and its summation
 * order, but don't fetch a matrix whose coefficient is exactly zero. Check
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

// Bones and bind transforms are affine. Normal and tangent directions have
// w=0, so only the linear part enters Three's skinning calculation. Keep
// the same order of the weighted sum and both bind transforms.
const actorNormals = /* glsl */ `
#ifdef USE_SKINNING
  mat3 skinMatrix = skinWeight.x * mat3(boneMatX);
  skinMatrix += skinWeight.y * mat3(boneMatY);
  skinMatrix += skinWeight.z * mat3(boneMatZ);
  skinMatrix += skinWeight.w * mat3(boneMatW);
  skinMatrix = mat3(bindMatrixInverse) * skinMatrix * mat3(bindMatrix);
  objectNormal = skinMatrix * objectNormal;
  #ifdef USE_TANGENT
    objectTangent = skinMatrix * objectTangent;
  #endif
#endif
`;

export function skinActorVertices(source: string): string {
  return source.replace('#include <skinbase_vertex>', actorSkinBase)
    .replace('#include <skinnormal_vertex>', actorNormals);
}
