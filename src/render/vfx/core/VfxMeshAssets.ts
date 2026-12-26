import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { buildBulwarkPanel } from '../../abilities/breacher/BulwarkPlate';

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

// All buckets share one program. Shells have a different COLOR_0 contract
// from the sculpted solids in tools/assets/vfx/build_vfx_meshes.py.
const FINISH: Record<VfxSolidKind, number> = {
  flame_spike: 0, shock_cone: 0,
  crystal_spire: 1, ice_wall: 1, ice_shard: 1,
  bulwark_plate: 2, bulwark_post: 2, tesla_coil: 2, tactical_beacon: 2,
  rock_chunk: 3, ion_orb: 4,
};

function normalizeSolidGeometry(source: T.BufferGeometry, kind: VfxSolidKind): T.BufferGeometry {
  const g = source.clone();
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  g.computeBoundingBox();
  if (g.boundingBox) {
    const pos = g.getAttribute('position');
    const color = FINISH[kind] ? g.getAttribute('color') : undefined;
    const mask = new T.BufferAttribute(new Float32Array(pos.count * 4), 4);
    const shape = new T.BufferAttribute(new Float32Array(pos.count * 2), 2);
    const minY = g.boundingBox.min.y;
    const height = Math.max(1e-5, g.boundingBox.max.y - minY);
    for (let i = 0; i < pos.count; i++) {
      const t = (pos.getY(i) - minY) / height;
      shape.setXY(i, FINISH[kind], t);
      // Fracture / emitter, bevel, baked AO and transmission. Give fallback
      // primitives the same attributes so recovery never needs a new program.
      if (color) mask.setXYZW(i, color.getX(i), color.getY(i), color.getZ(i), color.itemSize > 3 ? color.getW(i) : 0);
      else mask.setXYZW(i, .48 * t, .12, .38 + .62 * t, .7 * t);
    }
    g.deleteAttribute('color');
    g.deleteAttribute('uv');
    g.setAttribute('aSurface', mask);
    g.setAttribute('aShape', shape);
    // Center XZ so Y-rotations pivot cleanly (fixes offset vfx_shield_baffle z=0.58..1.01!)
    const cx = (g.boundingBox.min.x + g.boundingBox.max.x) * 0.5;
    const cz = (g.boundingBox.min.z + g.boundingBox.max.z) * 0.5;
    const cy = GROUND_SEATED_KINDS.has(kind)
      ? g.boundingBox.min.y
      : (g.boundingBox.min.y + g.boundingBox.max.y) * 0.5;
    if (Math.abs(cx) > 1e-4 || Math.abs(cy) > 1e-4 || Math.abs(cz) > 1e-4) {
      g.translate(-cx, -cy, -cz);
    }
    if (kind === 'rock_chunk') {
      // Break the regular octagonal rim into a wedge. Apply to the owned
      // template once, so the bevel and molten underside travel with it.
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        pos.setXYZ(i, x + .32*z + .44*y, y*(.80 + .73*x) - .11*z, z*(.78 - .87*x) + .21*y);
      }
      g.computeVertexNormals();
    }
  }
  g.computeBoundingBox();
  g.computeBoundingSphere();
  g.userData.sharedVfxSolidTemplate = true;
  return g;
}

function createBulwarkPlateGeometry(): T.BufferGeometry {
  const panel = buildBulwarkPanel();
  const result = normalizeSolidGeometry(panel, 'bulwark_plate');
  panel.dispose();
  return result;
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
