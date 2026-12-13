/** Shared by surface lighting, bloom extraction and the final color grade. */
export const finiteHdrGLSL = /* glsl */ `
float finiteHdrChannel(float value) {
  // Nonnegative float bits sort in numeric order. The sign bit, infinities
  // and NaNs all sort above this finite limit. Both zeros yield zero.
  if (floatBitsToUint(value) <= floatBitsToUint(65000.0)) return value;
  return 0.0;
}
vec3 finiteHdr(vec3 value) {
  return vec3(finiteHdrChannel(value.r), finiteHdrChannel(value.g), finiteHdrChannel(value.b));
}`;
