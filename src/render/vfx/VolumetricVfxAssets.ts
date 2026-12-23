import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  createBeaconGeometry,
  createConeGeometry,
  createCrystalGeometry,
  createOrbGeometry,
  createRingGeometry,
  createShardGeometry,
} from './BoonMeshGeometries';

export const VFX_SHELL_NAMES = [
  'vfx_flame_funnel',
  'vfx_flame_lick',
  'vfx_blast_dome',
  'vfx_shock_torus',
  'vfx_shock_wedge',
  'vfx_slash_crescent',
  'vfx_vortex_funnel',
  'vfx_shield_baffle',
] as const;

export const VFX_SOLID_NAMES = [
  'vfx_crystal_obelisk',
  'vfx_crystal_cluster',
  'vfx_ice_shard',
  'vfx_slag_chunk',
  'vfx_molten_core',
  'vfx_arc_insulator',
  'vfx_holo_beacon',
] as const;

export const VFX_MESH_NAMES = [...VFX_SHELL_NAMES, ...VFX_SOLID_NAMES] as const;

export type VfxShellName = (typeof VFX_SHELL_NAMES)[number];
export type VfxSolidName = (typeof VFX_SOLID_NAMES)[number];
export type VfxMeshName = (typeof VFX_MESH_NAMES)[number];

const SHELL_NAME_SET: ReadonlySet<string> = new Set(VFX_SHELL_NAMES);
export function isVfxShellName(name: string): name is VfxShellName {
  return SHELL_NAME_SET.has(name);
}

let cachedTemplates: Readonly<Record<VfxMeshName, T.BufferGeometry>> | null = null;
let pendingLoad: Promise<Readonly<Record<VfxMeshName, T.BufferGeometry>>> | null = null;

/** Ensure every geometry carries exact `position`, `normal`, `uv`, and linear Float32 `aMask` (4 floats). */
function normalizeTemplateGeometry(source: T.BufferGeometry, isShell: boolean): T.BufferGeometry {
  const g = source.clone();
  if (!g.getAttribute('normal')) {
    g.computeVertexNormals();
  }
  const pos = g.getAttribute('position');
  const count = pos.count;
  if (!g.getAttribute('uv')) {
    const uvs = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      uvs[i * 2] = pos.getX(i) * 0.5 + 0.5;
      uvs[i * 2 + 1] = pos.getY(i);
    }
    g.setAttribute('uv', new T.BufferAttribute(uvs, 2));
  }

  // Convert GLB `color` (COLOR_0, possibly normalized Uint16/Uint8 or Float32) -> linear Float32 `aMask` (vec4).
  const colorAttr = g.getAttribute('color');
  const maskData = new Float32Array(count * 4);
  if (colorAttr) {
    const hasAlpha = colorAttr.itemSize >= 4;
    for (let i = 0; i < count; i++) {
      maskData[i * 4 + 0] = colorAttr.getX(i);
      maskData[i * 4 + 1] = colorAttr.getY(i);
      maskData[i * 4 + 2] = colorAttr.getZ(i);
      maskData[i * 4 + 3] = hasAlpha ? colorAttr.getW(i) : (isShell ? 0.5 : 0.4);
    }
    g.deleteAttribute('color');
  } else {
    // Clean deterministic defaults when falling back to procedural geometry.
    for (let i = 0; i < count; i++) {
      const y = pos.getY(i);
      if (isShell) {
        const yn = Math.max(0, Math.min(1, y));
        maskData[i * 4 + 0] = 1 - yn * 0.6;
        maskData[i * 4 + 1] = 1 - yn * 0.7;
        maskData[i * 4 + 2] = Math.sin(Math.PI * Math.max(0.08, Math.min(0.92, yn)));
        maskData[i * 4 + 3] = yn;
      } else {
        const yn = Math.max(0, Math.min(1, y));
        maskData[i * 4 + 0] = 0.25;
        maskData[i * 4 + 1] = 0.35;
        maskData[i * 4 + 2] = 0.2 + 0.8 * yn;
        maskData[i * 4 + 3] = 0.5;
      }
    }
  }
  g.setAttribute('aMask', new T.Float32BufferAttribute(maskData, 4));
  g.computeBoundingSphere();
  g.userData.sharedVfxTemplate = true;
  return g;
}

function buildFallbackGeometry(name: VfxMeshName): T.BufferGeometry {
  let raw: T.BufferGeometry;
  switch (name) {
    case 'vfx_flame_funnel':
      raw = new T.CylinderGeometry(0.12, 0.42, 1.0, 12, 4, true);
      raw.translate(0, 0.5, 0);
      break;
    case 'vfx_flame_lick':
      raw = new T.PlaneGeometry(0.42, 0.85, 4, 6);
      raw.translate(0, 0.42, 0);
      break;
    case 'vfx_blast_dome':
      raw = new T.SphereGeometry(1.0, 14, 6, 0, Math.PI * 2, 0, Math.PI * 0.5);
      break;
    case 'vfx_shock_torus':
      raw = createRingGeometry();
      break;
    case 'vfx_shock_wedge':
      raw = createConeGeometry();
      break;
    case 'vfx_slash_crescent':
      raw = new T.RingGeometry(0.58, 1.0, 12, 2, -Math.PI * 0.6, Math.PI * 1.2);
      raw.rotateX(-Math.PI * 0.5);
      break;
    case 'vfx_vortex_funnel':
      raw = new T.CylinderGeometry(1.0, 0.22, 1.0, 14, 4, true);
      raw.translate(0, 0.5, 0);
      break;
    case 'vfx_shield_baffle':
      raw = new T.CylinderGeometry(0.95, 0.95, 1.0, 10, 2, true, -Math.PI * 0.28, Math.PI * 0.56);
      raw.translate(0, 0.5, 0);
      break;
    case 'vfx_crystal_obelisk':
    case 'vfx_crystal_cluster':
      raw = createCrystalGeometry();
      break;
    case 'vfx_ice_shard':
      raw = createShardGeometry();
      break;
    case 'vfx_slag_chunk':
      raw = new T.DodecahedronGeometry(0.35, 0);
      raw.scale(1.1, 0.48, 0.92);
      break;
    case 'vfx_molten_core':
      raw = createOrbGeometry();
      break;
    case 'vfx_arc_insulator':
    case 'vfx_holo_beacon':
      raw = createBeaconGeometry();
      break;
  }
  const normalized = normalizeTemplateGeometry(raw, isVfxShellName(name));
  raw.dispose();
  return normalized;
}

/** Build deterministic fallback templates so pools are immediately valid and shader-warmable before GLB finishes. */
export function createFallbackVfxGeometries(): Record<VfxMeshName, T.BufferGeometry> {
  const out = {} as Record<VfxMeshName, T.BufferGeometry>;
  for (const name of VFX_MESH_NAMES) {
    out[name] = buildFallbackGeometry(name);
  }
  return out;
}

/** Returns already-loaded immutable GLB template geometries, or null if not yet loaded. */
export function getLoadedVfxTemplates(): Readonly<Record<VfxMeshName, T.BufferGeometry>> | null {
  return cachedTemplates;
}

/**
 * Lazy retryable singleton loader for `public/assets/vfx/vfx-meshes.glb`.
 * Stays idle on title/settings; awaited inside `prepareAbilityAssets()` before gameplay warmup.
 */
export function loadVfxMeshKit(): Promise<Readonly<Record<VfxMeshName, T.BufferGeometry>>> {
  if (cachedTemplates) return Promise.resolve(cachedTemplates);
  if (pendingLoad) return pendingLoad;

  const url = `${import.meta.env.BASE_URL}assets/vfx/vfx-meshes.glb`;
  const loader = new GLTFLoader();
  pendingLoad = loader
    .loadAsync(url)
    .then(gltf => {
      const found = new Map<string, T.BufferGeometry>();
      gltf.scene.traverse(node => {
        if (!(node instanceof T.Mesh)) return;
        const name = node.name || node.parent?.name || '';
        if (name && (VFX_MESH_NAMES as readonly string[]).includes(name)) {
          found.set(name, node.geometry);
        }
        // Dispose any unused materials created by GLTFLoader.
        const mats = Array.isArray(node.material) ? node.material : [node.material];
        for (const m of mats) m.dispose();
      });

      const result = {} as Record<VfxMeshName, T.BufferGeometry>;
      for (const name of VFX_MESH_NAMES) {
        const geo = found.get(name);
        if (geo) {
          result[name] = normalizeTemplateGeometry(geo, isVfxShellName(name));
          geo.dispose();
        } else {
          console.warn(`[VolumetricVfxAssets] Missing mesh '${name}' in ${url}; using fallback.`);
          result[name] = buildFallbackGeometry(name);
        }
      }
      cachedTemplates = result;
      return result;
    })
    .catch(err => {
      console.warn(`[VolumetricVfxAssets] Failed to load ${url}; using fallback geometries.`, err);
      const fallback = createFallbackVfxGeometries();
      // Keep non-fatal fallback without locking out future retry if caller explicitly wants retry,
      // wait: return fallback immediately so startup never stalls offline.
      return fallback;
    })
    .finally(() => {
      pendingLoad = null;
    });

  return pendingLoad;
}
