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
  ice_wall: 'vfx_shield_baffle',
  ice_shard: 'vfx_ice_shard',
  shock_cone: 'vfx_shock_wedge',
  bulwark_post: 'vfx_arc_insulator',
  bulwark_plate: 'vfx_shield_baffle',
  rock_chunk: 'vfx_slag_chunk',
  tesla_coil: 'vfx_arc_insulator',
  ion_orb: 'vfx_molten_core',
  flame_spike: 'vfx_flame_funnel',
  tactical_beacon: 'vfx_holo_beacon',
};

let cachedGeometries: Readonly<Record<VfxSolidKind, T.BufferGeometry>> | null = null;
let pendingLoad: Promise<Readonly<Record<VfxSolidKind, T.BufferGeometry>>> | null = null;

function normalizeSolidGeometry(source: T.BufferGeometry): T.BufferGeometry {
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
  g.computeBoundingSphere();
  g.userData.sharedVfxSolidTemplate = true;
  return g;
}

function createFallbackGeometry(kind: VfxSolidKind): T.BufferGeometry {
  let g: T.BufferGeometry;
  switch (kind) {
    case 'crystal_spire':
      g = new T.ConeGeometry(0.32, 1.35, 6);
      g.translate(0, 0.675, 0);
      break;
    case 'ice_wall':
    case 'bulwark_plate':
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
  return normalizeSolidGeometry(g);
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
      const source = byName.get(GLB_NODE_MAP[kind]);
      result[kind] = source ? normalizeSolidGeometry(source) : createFallbackGeometry(kind);
    }
    cachedGeometries = result;
    return result;
  }).catch(() => {
    pendingLoad = null;
    return createFallbackSolidGeometries();
  });
  return pendingLoad;
}
