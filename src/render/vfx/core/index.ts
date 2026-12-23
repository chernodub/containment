export {
  VFX_PALETTE,
  writeScaledRgb,
  midGain,
  coreGain,
  type VfxPaletteId,
  type VfxPaletteEntry,
} from './VfxPalette';
export {
  DECK_Y_DECAL,
  DECK_Y_ZONE,
  DECK_Y_BURST,
  DECK_Y_ARC,
  hash1,
  hash2,
  popEnvelope,
  erodeEnvelope,
  overshootScale,
  steppedClock,
} from './VfxMotion';
export { VfxStampPool, StampKind, StampOrient, type StampSpawn } from './VfxStampPool';
export { VfxRibbonPool, RibbonOrient, type RibbonSegmentSpec } from './VfxRibbonPool';
export { VfxParticlePool, ParticleKind, type ParticleSpawn } from './VfxParticlePool';
export {
  VFX_SOLID_KINDS,
  createFallbackSolidGeometries,
  getLoadedSolidTemplates,
  loadVfxSolidKit,
  type VfxSolidKind,
} from './VfxMeshAssets';
export { VfxMeshPool, type SolidMeshSpawn } from './VfxMeshPool';
export { VfxEngine, type VfxFeedback } from './VfxEngine';
