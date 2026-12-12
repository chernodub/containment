import * as THREE from 'three';

/** Prefer real separation for distinct faces; bias is for intentional overlays. */
export const MIN_COPLANAR_SEPARATION_M = 0.004;

/** One height for every zone of a deck. Keep the walking skin clear of the
 * structural hatches below it and the flush hardware mounted above it. */
export function interiorDeckHeight(id: string): number {
  // The secondary cladding and grates on these decks reach 10 mm.
  if (id === 'service-shaft-landing' || id === 'awakening-bay') return .010 + MIN_COPLANAR_SEPARATION_M;
  // The interlock's cable troughs start at 8 mm.
  if (id === 'safety-interlock-station') return MIN_COPLANAR_SEPARATION_M;
  return 2 * MIN_COPLANAR_SEPARATION_M;
}

export const SURFACE_POLYGON_OFFSETS = {
  recessedShell: 2,
  baseDeck: 1,
  defaultSurface: 0,
  flushOverlay: -1,
  interiorDeckSkin: -2,
  thresholdTrim: -3,
  recessedDisplay: -4,
} as const;
export type SurfacePolygonOffsetTier = keyof typeof SURFACE_POLYGON_OFFSETS;

export function applySurfacePolygonOffset(material: THREE.Material, tier: SurfacePolygonOffsetTier, units = SURFACE_POLYGON_OFFSETS[tier] as number): void {
  const factor = SURFACE_POLYGON_OFFSETS[tier];
  const enabled = factor !== 0 || units !== 0;
  if (material.polygonOffset === enabled && material.polygonOffsetFactor === factor && material.polygonOffsetUnits === units) return;
  material.polygonOffset = enabled;
  material.polygonOffsetFactor = factor;
  material.polygonOffsetUnits = units;
  material.needsUpdate = true;
}

/** Tie-break intentional flush finishes in imported and batched scenery.
 * Slope bias scales with pixel footprint and can pull a whole shell through
 * its fittings at lower render scales. Use only a few depth units per tier. */
export function applyFlushFinish(material: THREE.Material, tier: SurfacePolygonOffsetTier): void {
  applySurfacePolygonOffset(material, 'defaultSurface', 6 * SURFACE_POLYGON_OFFSETS[tier]);
}

/** Give the receiving mesh an owned material without changing the source or its textures. */
export function installRenderLocalSurface<M extends THREE.Material>(
  material: M, tier: SurfacePolygonOffsetTier,
  side = material.transparent ? material.side : THREE.FrontSide, units?: number,
): M {
  const local = material.clone();
  local.side = side;
  local.userData.renderLocalSurface = true;
  applySurfacePolygonOffset(local, tier, units);
  return local;
}

/** The GLB owner exclusively owns these materials and retains their textures in the replacements. */
export function installOwnedRoomSurfaces(root: THREE.Object3D, tierFor: (material: THREE.MeshStandardMaterial) => SurfacePolygonOffsetTier): void {
  const replacements = new Map<THREE.MeshStandardMaterial, THREE.MeshStandardMaterial>();
  root.traverse(object => {
    if (!(object instanceof THREE.Mesh) || !(object.material instanceof THREE.MeshStandardMaterial)) return;
    const source = object.material;
    let local = replacements.get(source);
    if (!local) {
      local = installRenderLocalSurface(source, tierFor(source));
      replacements.set(source, local);
    }
    object.material = local;
  });
  for (const source of replacements.keys()) source.dispose();
}

export function markKitFallback<T extends THREE.Object3D>(object: T): T {
  object.userData.kitFallback = true;
  return object;
}

export function isKitFallback(object: THREE.Object3D): boolean {
  return object.userData?.kitFallback === true;
}
