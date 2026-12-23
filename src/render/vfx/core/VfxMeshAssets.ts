import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const VFX_SOLID_KINDS = [
  'crystal_spire',
  'ice_wall',
  'ice_shard',
  'shock_cone',
  'bulwark_post',
  'bulwark_plate',
  'rock_chunk',
  'tesla_coil',
  'ion_orb',
  'flame_spike',
  'tactical_beacon',
] as const;

export type VfxSolidKind = (typeof VFX_SOLID_KINDS)[number];

/** Maps clean solid 3D kinds to authored GLB node names inside `public/assets/vfx/vfx-meshes.glb`. */
const GLB_NODE_MAP: Record<VfxSolidKind, string> = {
  crystal_spire: 'vfx_crystal_obelisk',
  ice_wall: 'vfx_crystal_cluster',
  ice_shard: 'vfx_ice_shard',
  shock_cone: 'vfx_shock_wedge',
  bulwark_post: 'vfx_holo_beacon',
  bulwark_plate: 'vfx_shield_baffle',
  rock_chunk: 'vfx_slag_chunk',
  tesla_coil: 'vfx_arc_insulator',
  ion_orb: 'vfx_molten_core',
  flame_spike: 'vfx_flame_funnel',
  tactical_beacon: 'vfx_holo_beacon',
};

const GROUND_SEATED_KINDS = new Set<VfxSolidKind>([
  'crystal_spire',
  'ice_wall',
  'bulwark_post',
  'bulwark_plate',
  'tesla_coil',
  'flame_spike',
  'tactical_beacon',
]);

let cachedGeometries: Readonly<Record<VfxSolidKind, T.BufferGeometry>> | null = null;
let pendingLoad: Promise<Readonly<Record<VfxSolidKind, T.BufferGeometry>>> | null = null;

function normalizeSolidGeometry(source: T.BufferGeometry, kind: VfxSolidKind): T.BufferGeometry {
  const g = source.clone();
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  if (!g.getAttribute('uv')) {
    const pos = g.getAttribute('position');
    const uvs = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      uvs[i * 2] = pos.getX(i) * 0.5 + 0.5;
      uvs[i * 2 + 1] = pos.getY(i);
    }
    g.setAttribute('uv', new T.BufferAttribute(uvs, 2));
  }
  if (g.getAttribute('color')) g.deleteAttribute('color');
  g.computeBoundingBox();
  if (g.boundingBox) {
    // Center XZ so Y-rotations pivot cleanly (fixes offset vfx_shield_baffle z=0.58..1.01!)
    const cx = (g.boundingBox.min.x + g.boundingBox.max.x) * 0.5;
    const cz = (g.boundingBox.min.z + g.boundingBox.max.z) * 0.5;
    const cy = GROUND_SEATED_KINDS.has(kind)
      ? g.boundingBox.min.y
      : (g.boundingBox.min.y + g.boundingBox.max.y) * 0.5;
    if (Math.abs(cx) > 1e-4 || Math.abs(cy) > 1e-4 || Math.abs(cz) > 1e-4) {
      g.translate(-cx, -cy, -cz);
    }
  }
  g.computeBoundingBox();
  g.computeBoundingSphere();
  g.userData.sharedVfxSolidTemplate = true;
  return g;
}

/** Procedural solid beveled armored barricade panel (w=1.0, h=1.25, t=0.24, flush at y=0, along local X). */
function createBulwarkPlateGeometry(): T.BufferGeometry {
  const bevel = 0.04;
  const hw = 0.5 - bevel;       // 0.46 -> total width 1.0
  const baseH = 0.0;
  const shoulderY = 0.94;
  const topY = 1.25 - bevel;    // 1.21 -> total height 1.25
  const topHw = 0.36;
  const shape = new T.Shape();
  shape.moveTo(-hw, baseH + bevel);
  shape.lineTo(hw, baseH + bevel);
  shape.lineTo(hw, shoulderY);
  shape.lineTo(topHw, topY);
  shape.lineTo(-topHw, topY);
  shape.lineTo(-hw, shoulderY);
  shape.closePath();

  const extrude = new T.ExtrudeGeometry(shape, {
    depth: 0.16, // 0.16 + 2 * 0.04 = 0.24 total thickness
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
    curveSegments: 1,
  });
  const faceted = extrude.toNonIndexed();
  extrude.dispose();
  faceted.computeVertexNormals();
  return normalizeSolidGeometry(faceted, 'bulwark_plate');
}

function createFallbackGeometry(kind: VfxSolidKind): T.BufferGeometry {
  if (kind === 'bulwark_plate') return createBulwarkPlateGeometry();
  let g: T.BufferGeometry;
  switch (kind) {
    case 'crystal_spire':
      g = new T.ConeGeometry(0.32, 1.35, 6);
      g.translate(0, 0.675, 0);
      break;
    case 'ice_wall':
      g = new T.BoxGeometry(1.15, 0.85, 0.18);
      g.translate(0, 0.425, 0);
      break;
    case 'ice_shard':
      g = new T.OctahedronGeometry(0.28, 0);
      g.scale(0.65, 1.65, 0.55);
      break;
    case 'shock_cone':
      g = new T.ConeGeometry(0.55, 1.15, 8);
      g.rotateX(Math.PI * 0.5);
      break;
    case 'bulwark_post':
    case 'tesla_coil':
      g = new T.CylinderGeometry(0.14, 0.2, 1.15, 6);
      g.translate(0, 0.575, 0);
      break;
    case 'rock_chunk':
      g = new T.DodecahedronGeometry(0.34, 0);
      break;
    case 'ion_orb':
      g = new T.IcosahedronGeometry(0.38, 1);
      break;
    case 'flame_spike':
      g = new T.ConeGeometry(0.36, 1.2, 7);
      g.translate(0, 0.6, 0);
      break;
    case 'tactical_beacon':
      g = new T.CylinderGeometry(0.18, 0.34, 1.2, 6);
      g.translate(0, 0.6, 0);
      break;
  }
  return normalizeSolidGeometry(g, kind);
}

export function createFallbackSolidGeometries(): Record<VfxSolidKind, T.BufferGeometry> {
  const out = {} as Record<VfxSolidKind, T.BufferGeometry>;
  for (const kind of VFX_SOLID_KINDS) out[kind] = createFallbackGeometry(kind);
  return out;
}

export function getLoadedSolidTemplates(): Readonly<Record<VfxSolidKind, T.BufferGeometry>> | null {
  return cachedGeometries;
}

export function loadVfxSolidKit(): Promise<Readonly<Record<VfxSolidKind, T.BufferGeometry>>> {
  if (cachedGeometries) return Promise.resolve(cachedGeometries);
  if (pendingLoad) return pendingLoad;
  if (typeof document === 'undefined') {
    cachedGeometries = createFallbackSolidGeometries();
    return Promise.resolve(cachedGeometries);
  }
  const url = `${import.meta.env.BASE_URL}assets/vfx/vfx-meshes.glb`;
  const loader = new GLTFLoader();
  pendingLoad = loader.loadAsync(url).then(gltf => {
    const byName = new Map<string, T.BufferGeometry>();
    gltf.scene.traverse(node => {
      if (node instanceof T.Mesh && node.geometry) {
        byName.set(node.name, node.geometry);
        if (node.parent && node.parent.name && !byName.has(node.parent.name)) {
          byName.set(node.parent.name, node.geometry);
        }
      }
    });
    const result = {} as Record<VfxSolidKind, T.BufferGeometry>;
    for (const kind of VFX_SOLID_KINDS) {
      if (kind === 'bulwark_plate') {
        result[kind] = createBulwarkPlateGeometry();
        continue;
      }
      const source = byName.get(GLB_NODE_MAP[kind]);
      result[kind] = source ? normalizeSolidGeometry(source, kind) : createFallbackGeometry(kind);
    }
    cachedGeometries = result;
    return result;
  }).catch(() => {
    pendingLoad = null;
    return createFallbackSolidGeometries();
  });
  return pendingLoad;
}
