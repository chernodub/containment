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
