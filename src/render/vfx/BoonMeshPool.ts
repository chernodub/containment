import * as T from 'three';
import {
  VFX_MESH_NAMES,
  createFallbackVfxGeometries,
  getLoadedVfxTemplates,
  isVfxShellName,
  loadVfxMeshKit,
  type VfxMeshName,
  type VfxShellName,
  type VfxSolidName,
} from './VolumetricVfxAssets';
import {
  ShellMode,
  createLitVfxSolidMaterial,
  createVolumetricShellMaterial,
} from './VolumetricVfxShaders';

export type LegacyBoonMeshKind = 'crystal' | 'shard' | 'cone' | 'ring' | 'orb' | 'beacon';
export type BoonMeshKind = LegacyBoonMeshKind | VfxMeshName;
export type BoonMeshCurve = 'snap' | 'burst' | 'hold' | 'implode';

export interface BoonMeshSpawn {
  kind: BoonMeshKind;
  x: number;
  y: number;
  z: number;
  vx?: number;
  vy?: number;
  vz?: number;
  /** Gravity (m/s^2, e.g. -14 for tumbling shards, 0 for floating beacons/rings). */
  gravity?: number;
  /** Initial scale (uniform or xyz tuple). */
  scale: number | readonly [number, number, number];
  /** End scale multiplier over lifetime (e.g. 1.8 for expanding ring, 0.2 for shrinking shard). */
  endScale?: number;
  /** Initial Euler rotation (radians). */
  rotX?: number;
  rotY?: number;
  rotZ?: number;
  /** Angular velocity (rad/s). */
  spinX?: number;
  spinY?: number;
  spinZ?: number;
  /** Lifetime in seconds. */
  life: number;
  /** Primary & rim/emissive colors (hex). */
  color: number;
  rimColor?: number;
  /** HDR bloom gain (1.0-3.0 on High; auto-clamped to <=1.25 on Low). */
  hdr?: number;
  /** Extinction cover (0 = pure additive energy, 0.85 = dense opaque). */
  cover?: number;
  /** Fresnel edge sharpness (default 2.2). */
  fresnel?: number;
  /** Easing curve ID for scale/dissolve ('snap' | 'burst' | 'hold' | 'implode'). */
  curve?: BoonMeshCurve;
  // ── VolumetricShellShader extensions ──
  mode?: ShellMode | number;
  scrollU?: number;
  scrollV?: number;
  noiseScale?: number;
  dispAmp?: number;
  // ── LitVfxSolidShader extensions ──
  roughness?: number;
  metallic?: number;
  subsurface?: number;
  emissiveCore?: number;
  rimStrength?: number;
  scrollSpeed?: number;
  /** Optional explicit erosion/dissolve override for initial spawn. */
  seed?: number;
}

const LEGACY_ALIAS: Readonly<Record<LegacyBoonMeshKind, VfxMeshName>> = {
  crystal: 'vfx_crystal_obelisk',
  shard: 'vfx_ice_shard',
  cone: 'vfx_shock_wedge',
  ring: 'vfx_shock_torus',
  orb: 'vfx_molten_core',
  beacon: 'vfx_holo_beacon',
};

function resolveMeshName(kind: BoonMeshKind): VfxMeshName {
  return (LEGACY_ALIAS as Readonly<Record<string, VfxMeshName>>)[kind] ?? (kind as VfxMeshName);
}

function isLegacyKind(kind: BoonMeshKind): kind is LegacyBoonMeshKind {
  return Object.prototype.hasOwnProperty.call(LEGACY_ALIAS, kind);
}

const BUCKET_CAPS: Readonly<Record<VfxMeshName, { high: number; low: number }>> = {
  // Group A: 8 Volumetric Erosion Shells
  vfx_flame_funnel: { high: 32, low: 8 },
  vfx_flame_lick: { high: 64, low: 0 },
  vfx_blast_dome: { high: 24, low: 6 },
  vfx_shock_torus: { high: 32, low: 8 },
  vfx_shock_wedge: { high: 32, low: 8 },
  vfx_slash_crescent: { high: 24, low: 6 },
  vfx_vortex_funnel: { high: 24, low: 6 },
  vfx_shield_baffle: { high: 24, low: 8 },
  // Group B: 7 Lit Sculpted 3D Solids
  vfx_crystal_obelisk: { high: 64, low: 16 },
  vfx_crystal_cluster: { high: 32, low: 8 },
  vfx_ice_shard: { high: 96, low: 0 },
  vfx_slag_chunk: { high: 64, low: 0 },
  vfx_molten_core: { high: 24, low: 8 },
  vfx_arc_insulator: { high: 32, low: 8 },
  vfx_holo_beacon: { high: 24, low: 8 },
};

/** Infer volumetric shell mode from color hue when legacy callers omit `mode`. */
function inferShellMode(r: number, g: number, b: number, name: VfxShellName): number {
  if (name === 'vfx_flame_funnel' || name === 'vfx_flame_lick') return ShellMode.Pyro;
  if (name === 'vfx_shield_baffle') return ShellMode.Logistics;
  if (name === 'vfx_shock_wedge') return ShellMode.Ordnance;
  // Detect hue dominance in linear sRGB.
  if (g > r * 1.15 && g > b * 0.9 && b > r * 1.05) return ShellMode.Logistics; // emerald-teal
  if (b > r * 1.25 && g > r * 1.05) return ShellMode.Cryo; // sapphire/cyan
  if (b > g * 1.15 && r > g * 0.7) return ShellMode.Arc; // violet-plasma
  if (r > g * 1.15 && r > b * 1.6) return ShellMode.Pyro; // amber-gold
  return ShellMode.Ordnance; // steel/tungsten
}

interface PoolSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  sx: number;
  sy: number;
  sz: number;
  endScale: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  spinX: number;
  spinY: number;
  spinZ: number;
  age: number;
  life: number;
  r: number;
  g: number;
  b: number;
  rr: number;
  rg: number;
  rb: number;
  hdr: number;
  // Shared semantic packed slots:
  // Shell: aFlow=(p0=scrollU, p1=scrollV, p2=noiseScale, p3=seed), aParams=(q0=fresnel, q1=cover, q2=dispAmp, q3=mode)
  // Solid: aMatProps=(p0=roughness, p1=metallic, p2=subsurface, p3=emissiveCore), aSeedStyle=(q0=fresnel, q1=rimStrength, q2=scrollSpeed, q3=seed)
  p0: number;
  p1: number;
  p2: number;
  p3: number;
  q0: number;
  q1: number;
  q2: number;
  q3: number;
  curve: BoonMeshCurve;
}

function makeSlot(): PoolSlot {
  return {
    active: false,
    x: 0, y: 0, z: 0,
    vx: 0, vy: 0, vz: 0,
    gravity: 0,
    sx: 1, sy: 1, sz: 1,
    endScale: 1,
    rotX: 0, rotY: 0, rotZ: 0,
    spinX: 0, spinY: 0, spinZ: 0,
    age: 0, life: 1,
    r: 1, g: 1, b: 1,
    rr: 1, rg: 1, rb: 1,
    hdr: 2.0,
    p0: 0, p1: 0, p2: 0, p3: 0,
    q0: 2.2, q1: 0.5, q2: 0, q3: 0,
    curve: 'burst',
  };
}

interface MeshBucket {
  name: VfxMeshName;
  isShell: boolean;
  highCap: number;
  lowCap: number;
  mesh: T.InstancedMesh;
  colBase: T.InstancedBufferAttribute;
  colRim: T.InstancedBufferAttribute;
  attr2: T.InstancedBufferAttribute; // aFlow (shell) | aMatProps (solid)
  attr3: T.InstancedBufferAttribute; // aParams (shell) | aSeedStyle (solid)
  slots: PoolSlot[];
  activeCount: number;
  immediateCount: number;
}

function curveEval(curve: BoonMeshCurve, t: number): { scaleT: number; dissolve: number } {
  const x = t < 0 ? 0 : t > 1 ? 1 : t;
  switch (curve) {
    case 'snap': {
      const s = x < 0.14 ? x / 0.14 : 1;
      return { scaleT: s, dissolve: Math.max(0, (x - 0.36) / 0.64) };
    }
    case 'hold': {
      const s = x < 0.1 ? x / 0.1 : 1;
      return { scaleT: s, dissolve: Math.max(0, (x - 0.68) / 0.32) };
    }
    case 'implode': {
      const k = 1 - x * x;
      return { scaleT: k, dissolve: x * 0.72 };
    }
    default: {
      const e = 1 - (1 - x) * (1 - x) * (1 - x);
      return { scaleT: e, dissolve: Math.max(0, (x - 0.25) / 0.75) };
    }
  }
}

/**
 * Dual-shader pooled 3D VFX system hosting all 15 Blender-sculpted meshes:
 * - 7 Group B lit sculpted solids (`LitVfxSolidShader`, renderOrder 13, depthWrite true, FrontSide)
 * - 8 Group A volumetric erosion shells (`VolumetricShellShader`, renderOrder 14, depthWrite false, DoubleSide)
 *
 * Zero per-frame allocations. Preserves full backward compatibility with all 6 legacy `BoonMeshKind` aliases.
 */
export class BoonMeshPool {
  readonly root = new T.Group();
  readonly shellMaterial: T.ShaderMaterial;
  readonly solidMaterial: T.ShaderMaterial;
  /** Primary shader alias for legacy readers (points to shellMaterial). */
  readonly material: T.ShaderMaterial;
  private readonly buckets: Record<VfxMeshName, MeshBucket>;
  private readonly dummyPos = new T.Vector3();
  private readonly dummyQuat = new T.Quaternion();
  private readonly dummyEuler = new T.Euler();
  private readonly dummyScale = new T.Vector3();
  private readonly dummyMat = new T.Matrix4();
  private readonly scratchColor = new T.Color();
  private readonly scratchRim = new T.Color();
  private low = false;
  private calm = false;
  private flashScale = 1;
  private serial = 0;
  private disposed = false;
  private templatesBound = false;
  private prepareWork: Promise<void> | null = null;
  private pyroMinX = 0;
  private pyroMaxX = 0;
  private pyroMinZ = 0;
  private pyroMaxZ = 0;
  private pyroActive = false;
  private immPyroMinX = 0;
  private immPyroMaxX = 0;
  private immPyroMinZ = 0;
  private immPyroMaxZ = 0;
  private immPyroActive = false;

  /** Bounding circle of active Pyro volumetric shells rendered this frame (zero allocations). */
  readPyroBounds(out: { x: number; z: number; radius: number }): boolean {
    if (!this.pyroActive) return false;
    out.x = (this.pyroMinX + this.pyroMaxX) * 0.5;
    out.z = (this.pyroMinZ + this.pyroMaxZ) * 0.5;
    out.radius = Math.max(0.5, Math.hypot(this.pyroMaxX - this.pyroMinX, this.pyroMaxZ - this.pyroMinZ) * 0.5 + 0.65);
    return true;
  }

  private includePyro(x: number, z: number, r: number, immediate: boolean): void {
    if (immediate) {
      if (!this.immPyroActive) {
        this.immPyroActive = true;
        this.immPyroMinX = x - r; this.immPyroMaxX = x + r;
        this.immPyroMinZ = z - r; this.immPyroMaxZ = z + r;
      } else {
        if (x - r < this.immPyroMinX) this.immPyroMinX = x - r;
        if (x + r > this.immPyroMaxX) this.immPyroMaxX = x + r;
        if (z - r < this.immPyroMinZ) this.immPyroMinZ = z - r;
        if (z + r > this.immPyroMaxZ) this.immPyroMaxZ = z + r;
      }
      return;
    }
    if (!this.pyroActive) {
      this.pyroActive = true;
      this.pyroMinX = x - r; this.pyroMaxX = x + r;
      this.pyroMinZ = z - r; this.pyroMaxZ = z + r;
    } else {
      if (x - r < this.pyroMinX) this.pyroMinX = x - r;
      if (x + r > this.pyroMaxX) this.pyroMaxX = x + r;
      if (z - r < this.pyroMinZ) this.pyroMinZ = z - r;
      if (z + r > this.pyroMaxZ) this.pyroMaxZ = z + r;
    }
  }

  constructor(scene: T.Scene, emptyPriorityTexture: T.Texture, maskTexture: T.Texture) {
    this.root.name = 'boon-meshes-3d';
    this.solidMaterial = createLitVfxSolidMaterial(emptyPriorityTexture, maskTexture);
    this.shellMaterial = createVolumetricShellMaterial(emptyPriorityTexture, maskTexture);
    this.material = this.shellMaterial;

    const initialTemplates = getLoadedVfxTemplates() ?? createFallbackVfxGeometries();
    this.templatesBound = getLoadedVfxTemplates() !== null;
    const record = {} as Record<VfxMeshName, MeshBucket>;

    for (const name of VFX_MESH_NAMES) {
      const cap = BUCKET_CAPS[name];
      const isShell = isVfxShellName(name);
      const geometry = initialTemplates[name].clone();

      const colBase = new T.InstancedBufferAttribute(new Float32Array(cap.high * 4), 4).setUsage(T.DynamicDrawUsage);
      const colRim = new T.InstancedBufferAttribute(new Float32Array(cap.high * 4), 4).setUsage(T.DynamicDrawUsage);
      const attr2 = new T.InstancedBufferAttribute(new Float32Array(cap.high * 4), 4).setUsage(T.DynamicDrawUsage);
      const attr3 = new T.InstancedBufferAttribute(new Float32Array(cap.high * 4), 4).setUsage(T.DynamicDrawUsage);

      geometry.setAttribute('aColBase', colBase);
      geometry.setAttribute('aColRim', colRim);
      if (isShell) {
        geometry.setAttribute('aFlow', attr2);
        geometry.setAttribute('aParams', attr3);
      } else {
        geometry.setAttribute('aMatProps', attr2);
        geometry.setAttribute('aSeedStyle', attr3);
      }

      const mesh = new T.InstancedMesh(geometry, isShell ? this.shellMaterial : this.solidMaterial, cap.high);
      mesh.name = `boon-mesh-${name}`;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.renderOrder = isShell ? 14 : 13;
      mesh.count = 0;
      mesh.visible = false;
      this.root.add(mesh);

      record[name] = {
        name,
        isShell,
        highCap: cap.high,
        lowCap: cap.low,
        mesh,
        colBase,
        colRim,
        attr2,
        attr3,
        slots: Array.from({ length: cap.high }, makeSlot),
        activeCount: 0,
        immediateCount: 0,
      };
    }
    this.buckets = record;
    scene.add(this.root);
  }

  get materials(): readonly T.ShaderMaterial[] {
    return [this.solidMaterial, this.shellMaterial];
  }

  /** Lazily load and swap in the sculpted Blender GLB templates before shader warmup. */
  prepare(): Promise<void> {
    if (this.disposed || this.templatesBound) return Promise.resolve();
    if (this.prepareWork) return this.prepareWork;

    this.prepareWork = loadVfxMeshKit()
      .then(templates => {
        if (this.disposed) return;
        for (const name of VFX_MESH_NAMES) {
          const b = this.buckets[name];
          const nextGeo = templates[name].clone();
          nextGeo.setAttribute('aColBase', b.colBase);
          nextGeo.setAttribute('aColRim', b.colRim);
          if (b.isShell) {
            nextGeo.setAttribute('aFlow', b.attr2);
            nextGeo.setAttribute('aParams', b.attr3);
          } else {
            nextGeo.setAttribute('aMatProps', b.attr2);
            nextGeo.setAttribute('aSeedStyle', b.attr3);
          }
          const prevGeo = b.mesh.geometry;
          b.mesh.geometry = nextGeo;
          prevGeo.dispose();
        }
        this.templatesBound = true;
      })
      .finally(() => {
        this.prepareWork = null;
      });
    return this.prepareWork;
  }

  get hasMotion(): boolean {
    for (let i = 0; i < VFX_MESH_NAMES.length; i++) {
      const b = this.buckets[VFX_MESH_NAMES[i]];
      if (b.activeCount > 0 || b.immediateCount > 0) return true;
    }
    return false;
  }

  /** Provide the live bucket meshes for renderer.warmInstanceBuffers(). */
  get warmupMeshes(): readonly T.InstancedMesh[] {
    return VFX_MESH_NAMES.map(k => this.buckets[k].mesh);
  }

  setOptions(low: boolean, reducedMotion: boolean, flashScale: number): void {
    this.low = low;
    this.calm = reducedMotion;
    this.flashScale = flashScale * (reducedMotion ? 0.55 : 1);
    const lowFlag = low ? 1 : 0;
    this.shellMaterial.uniforms.uFlashScale.value = this.flashScale;
    this.shellMaterial.uniforms.uLow.value = lowFlag;
    this.solidMaterial.uniforms.uFlashScale.value = this.flashScale;
    this.solidMaterial.uniforms.uLow.value = lowFlag;
    if (low) {
      for (const name of VFX_MESH_NAMES) {
        const b = this.buckets[name];
        if (b.lowCap === 0) {
          for (let i = 0; i < b.activeCount; i++) b.slots[i].active = false;
          b.activeCount = 0;
          b.immediateCount = 0;
          b.mesh.count = 0;
          b.mesh.visible = false;
        }
      }
    }
  }

  setMaskTexture(maskTexture: T.Texture): void {
    this.shellMaterial.uniforms.uBoonMasks.value = maskTexture;
    this.solidMaterial.uniforms.uBoonMasks.value = maskTexture;
  }

  /** Prepare zero-scale dummy instance across all 15 buckets so WebGL compiles once before combat. */
  warm(): () => void {
    const prev: { count: number; visible: boolean }[] = [];
    this.dummyMat.makeScale(0, 0, 0);
    for (let i = 0; i < VFX_MESH_NAMES.length; i++) {
      const b = this.buckets[VFX_MESH_NAMES[i]];
      prev.push({ count: b.mesh.count, visible: b.mesh.visible });
      if (b.mesh.count === 0) {
        b.mesh.setMatrixAt(0, this.dummyMat);
        b.colBase.setXYZW(0, 0.2, 0.4, 0.8, 1.5);
        b.colRim.setXYZW(0, 0.5, 0.9, 1.0, 0);
        if (b.isShell) {
          b.attr2.setXYZW(0, 0.2, 2.0, 1.6, 0);
          b.attr3.setXYZW(0, 2.2, 0.35, 0.04, 1);
        } else {
          b.attr2.setXYZW(0, 0.25, 0.2, 0.5, 1.0);
          b.attr3.setXYZW(0, 2.4, 0.8, 0.2, 0);
        }
        b.mesh.count = 1;
        b.mesh.instanceMatrix.needsUpdate = true;
        b.colBase.needsUpdate = true;
        b.colRim.needsUpdate = true;
        b.attr2.needsUpdate = true;
        b.attr3.needsUpdate = true;
      }
      b.mesh.visible = true;
    }
    return () => {
      for (let i = 0; i < VFX_MESH_NAMES.length; i++) {
        const b = this.buckets[VFX_MESH_NAMES[i]];
        b.mesh.count = prev[i].count;
        b.mesh.visible = prev[i].visible;
      }
    };
  }

  /**
   * Resolve primary/rim colors + material properties, automatically upgrading legacy
   * callers that passed flat pastel emissive colors without PBR overrides.
   */
  private resolveParams(
    spec: Omit<BoonMeshSpawn, 'life' | 'vx' | 'vy' | 'vz' | 'gravity'>,
    name: VfxMeshName,
    isShell: boolean,
    seed: number,
  ): {
    hdr: number;
    p0: number; p1: number; p2: number; p3: number;
    q0: number; q1: number; q2: number; q3: number;
  } {
    this.scratchColor.setHex(spec.color);
    this.scratchRim.setHex(spec.rimColor ?? spec.color);
    const hasExplicitPbr =
      spec.roughness !== undefined ||
      spec.metallic !== undefined ||
      spec.emissiveCore !== undefined ||
      spec.subsurface !== undefined ||
      spec.mode !== undefined;
    const legacy = isLegacyKind(spec.kind) && !hasExplicitPbr;
    const maxHdr = this.low ? 1.25 : (isShell ? 3.0 : 2.8);
    const hdr = Math.min(maxHdr, Math.max(0.5, spec.hdr ?? (isShell ? 2.4 : 2.2)));

    if (isShell) {
      const shellName = name as VfxShellName;
      const mode = spec.mode ?? inferShellMode(this.scratchColor.r, this.scratchColor.g, this.scratchColor.b, shellName);
      const scrollU = spec.scrollU ?? (shellName === 'vfx_vortex_funnel' ? 0.75 : shellName === 'vfx_slash_crescent' ? 0.6 : 0.25);
      const scrollV = spec.scrollV ?? (shellName === 'vfx_shield_baffle' ? 1.4 : shellName === 'vfx_shock_wedge' ? 2.8 : 2.2);
      const noiseScale = spec.noiseScale ?? (shellName === 'vfx_shield_baffle' ? 1.5 : 1.8);
      const fresnel = spec.fresnel ?? (mode === ShellMode.Pyro ? 1.55 : 2.25);
      const cover = spec.cover ?? (mode === ShellMode.Pyro ? 0.80 : 0.70);
      const dispAmp = spec.dispAmp ?? (shellName === 'vfx_flame_funnel' ? 0.08 : shellName === 'vfx_flame_lick' ? 0.06 : shellName === 'vfx_shield_baffle' ? 0.02 : 0.04);
      return { hdr, p0: scrollU, p1: scrollV, p2: noiseScale, p3: seed, q0: fresnel, q1: cover, q2: dispAmp, q3: mode };
    }

    // Group B: Lit sculpted solid
    const solidName = name as VfxSolidName;
    if (legacy) {
      // Auto-upgrade legacy bright emissive color specs into deep rich jewel/obsidian/slate PBR solids.
      if (solidName === 'vfx_molten_core') {
        const coreCol = this.scratchColor.getHex();
        this.scratchColor.setHex(0x1c1511); // obsidian crust
        this.scratchRim.setHex(coreCol); // glowing magma seams
      } else if (solidName === 'vfx_holo_beacon') {
        const slitCol = this.scratchColor.getHex();
        this.scratchColor.setHex(0x203038); // tactical slate housing
        this.scratchRim.setHex(slitCol); // mint emitter slits & floating lens
      } else if (solidName === 'vfx_arc_insulator') {
        const ionCol = this.scratchColor.getHex();
        this.scratchColor.setHex(0x232d3b); // ceramic steel collars
        this.scratchRim.setHex(ionCol); // ion plasma core rod
      } else if (solidName === 'vfx_slag_chunk') {
        this.scratchColor.setHex(0x282d33); // gunmetal iron
      } else if (solidName === 'vfx_crystal_obelisk' || solidName === 'vfx_crystal_cluster' || solidName === 'vfx_ice_shard') {
        // Deepen overly bright pastel legacy crystal colors into jewel sapphire with bright cyan glow.
        const lum = this.scratchColor.r * 0.2126 + this.scratchColor.g * 0.7152 + this.scratchColor.b * 0.0722;
        if (lum > 0.35) {
          this.scratchRim.copy(this.scratchColor);
          this.scratchColor.multiplyScalar(0.32);
        }
      }
    }

    const isMetal = solidName === 'vfx_slag_chunk' || solidName === 'vfx_arc_insulator' || solidName === 'vfx_holo_beacon';
    const isCrystal = solidName === 'vfx_crystal_obelisk' || solidName === 'vfx_crystal_cluster' || solidName === 'vfx_ice_shard';
    const rough = spec.roughness ?? (isCrystal ? 0.14 : solidName === 'vfx_molten_core' ? 0.58 : solidName === 'vfx_slag_chunk' ? 0.44 : 0.36);
    const metal = spec.metallic ?? (solidName === 'vfx_slag_chunk' ? 0.82 : isMetal ? 0.75 : solidName === 'vfx_molten_core' ? 0.15 : 0.05);
    const sss = spec.subsurface ?? (isCrystal ? 0.90 : solidName === 'vfx_holo_beacon' ? 0.35 : solidName === 'vfx_molten_core' ? 0.15 : 0.05);
    const core = spec.emissiveCore ?? (solidName === 'vfx_molten_core' ? 1.65 : isMetal ? 1.38 : 0.75);
    const fresnel = spec.fresnel ?? (isCrystal ? 2.4 : 2.3);
    const rimStrength = spec.rimStrength ?? (isCrystal ? 0.92 : 0.78);
    const scrollSpeed = spec.scrollSpeed ?? (solidName === 'vfx_molten_core' ? 0.45 : solidName === 'vfx_arc_insulator' ? 0.6 : 0.2);

    return { hdr, p0: rough, p1: metal, p2: sss, p3: core, q0: fresnel, q1: rimStrength, q2: scrollSpeed, q3: seed };
  }

  spawn(spec: BoonMeshSpawn): boolean {
    if (this.disposed || spec.life <= 0) return false;
    const name = resolveMeshName(spec.kind);
    const b = this.buckets[name];
    const cap = this.low ? b.lowCap : b.highCap;
    if (cap <= 0) return false;

    let slot: PoolSlot;
    if (b.activeCount < cap) {
      slot = b.slots[b.activeCount++];
    } else {
      let oldestIdx = 0;
      let bestRatio = -1;
      for (let i = 0; i < b.activeCount; i++) {
        const s = b.slots[i];
        const ratio = s.age / s.life;
        if (ratio > bestRatio) {
          bestRatio = ratio;
          oldestIdx = i;
        }
      }
      slot = b.slots[oldestIdx];
    }

    const sc = spec.scale;
    const sx = typeof sc === 'number' ? sc : sc[0];
    const sy = typeof sc === 'number' ? sc : sc[1];
    const sz = typeof sc === 'number' ? sc : sc[2];
    const seed = spec.seed ?? ((++this.serial * 0.6180339) % 1);
    const resolved = this.resolveParams(spec, name, b.isShell, seed);

    slot.active = true;
    slot.x = spec.x;
    slot.y = spec.y;
    slot.z = spec.z;
    slot.vx = (spec.vx ?? 0) * (this.calm ? 0.35 : 1);
    slot.vy = (spec.vy ?? 0) * (this.calm ? 0.35 : 1);
    slot.vz = (spec.vz ?? 0) * (this.calm ? 0.35 : 1);
    slot.gravity = (spec.gravity ?? 0) * (this.calm ? 0.35 : 1);
    slot.sx = sx;
    slot.sy = sy;
    slot.sz = sz;
    slot.endScale = spec.endScale ?? 1;
    slot.rotX = spec.rotX ?? 0;
    slot.rotY = spec.rotY ?? 0;
    slot.rotZ = spec.rotZ ?? 0;
    slot.spinX = (spec.spinX ?? 0) * (this.calm ? 0.15 : 1);
    slot.spinY = (spec.spinY ?? 0) * (this.calm ? 0.15 : 1);
    slot.spinZ = (spec.spinZ ?? 0) * (this.calm ? 0.15 : 1);
    slot.age = 0;
    slot.life = spec.life;
    slot.r = this.scratchColor.r;
    slot.g = this.scratchColor.g;
    slot.b = this.scratchColor.b;
    slot.rr = this.scratchRim.r;
    slot.rg = this.scratchRim.g;
    slot.rb = this.scratchRim.b;
    slot.hdr = resolved.hdr;
    slot.p0 = resolved.p0;
    slot.p1 = resolved.p1;
    slot.p2 = resolved.p2;
    slot.p3 = resolved.p3;
    slot.q0 = resolved.q0;
    slot.q1 = resolved.q1;
    slot.q2 = resolved.q2;
    slot.q3 = resolved.q3;
    slot.curve = spec.curve ?? 'burst';
    return true;
  }

  /** Immediate-mode per-frame slot for sustained 3D objects (e.g. Second Sun, Ball Lightning cage, beacons). */
  pushImmediate(
    spec: Omit<BoonMeshSpawn, 'life' | 'vx' | 'vy' | 'vz' | 'gravity'> & { dissolve?: number },
  ): boolean {
    if (this.disposed) return false;
    const name = resolveMeshName(spec.kind);
    const b = this.buckets[name];
    const cap = this.low ? b.lowCap : b.highCap;
    const idx = b.activeCount + b.immediateCount;
    if (cap <= 0 || idx >= cap || idx >= b.highCap) return false;

    const sc = spec.scale;
    const sx = typeof sc === 'number' ? sc : sc[0];
    const sy = typeof sc === 'number' ? sc : sc[1];
    const sz = typeof sc === 'number' ? sc : sc[2];
    const seed = spec.seed ?? ((idx * 0.317) % 1);
    const resolved = this.resolveParams(spec, name, b.isShell, seed);
    const dissolve = Math.max(0, Math.min(1, spec.dissolve ?? 0));

    this.dummyPos.set(spec.x, spec.y, spec.z);
    this.dummyEuler.set(spec.rotX ?? 0, spec.rotY ?? 0, spec.rotZ ?? 0);
    this.dummyQuat.setFromEuler(this.dummyEuler);
    this.dummyScale.set(sx, sy, sz);
    this.dummyMat.compose(this.dummyPos, this.dummyQuat, this.dummyScale);

    b.mesh.setMatrixAt(idx, this.dummyMat);
    b.colBase.setXYZW(idx, this.scratchColor.r, this.scratchColor.g, this.scratchColor.b, resolved.hdr);
    b.colRim.setXYZW(idx, this.scratchRim.r, this.scratchRim.g, this.scratchRim.b, dissolve);
    b.attr2.setXYZW(idx, resolved.p0, resolved.p1, resolved.p2, resolved.p3);
    b.attr3.setXYZW(idx, resolved.q0, resolved.q1, resolved.q2, resolved.q3);
    if (b.isShell && resolved.q3 < 0.5) {
      this.includePyro(spec.x, spec.z, Math.max(sx, sz) * 1.15, true);
    }
    b.immediateCount++;
    return true;
  }

  update(dt: number, time: number): void {
    if (this.disposed) return;
    this.shellMaterial.uniforms.uTime.value = time;
    this.solidMaterial.uniforms.uTime.value = time;
    this.pyroActive = this.immPyroActive;
    if (this.immPyroActive) {
      this.pyroMinX = this.immPyroMinX; this.pyroMaxX = this.immPyroMaxX;
      this.pyroMinZ = this.immPyroMinZ; this.pyroMaxZ = this.immPyroMaxZ;
    }
    this.immPyroActive = false;

    for (let k = 0; k < VFX_MESH_NAMES.length; k++) {
      const b = this.buckets[VFX_MESH_NAMES[k]];
      const cap = this.low ? b.lowCap : b.highCap;
      let write = 0;
      for (let i = 0; i < b.activeCount; i++) {
        const s = b.slots[i];
        s.age += dt;
        if (s.age >= s.life || write >= cap) {
          s.active = false;
          continue;
        }
        if (write !== i) {
          const dead = b.slots[write];
          b.slots[write] = s;
          b.slots[i] = dead;
        }
        s.vx *= 1 - Math.min(0.6, dt * 1.4);
        s.vz *= 1 - Math.min(0.6, dt * 1.4);
        s.vy += s.gravity * dt;
        s.x += s.vx * dt;
        s.y = Math.max(0.0, s.y + s.vy * dt);
        s.z += s.vz * dt;
        s.rotX += s.spinX * dt;
        s.rotY += s.spinY * dt;
        s.rotZ += s.spinZ * dt;

        const t = s.age / s.life;
        const { scaleT, dissolve } = curveEval(s.curve, t);
        const mul = 1 + (s.endScale - 1) * scaleT;

        this.dummyPos.set(s.x, s.y, s.z);
        this.dummyEuler.set(s.rotX, s.rotY, s.rotZ);
        this.dummyQuat.setFromEuler(this.dummyEuler);
        this.dummyScale.set(s.sx * mul, s.sy * mul, s.sz * mul);
        this.dummyMat.compose(this.dummyPos, this.dummyQuat, this.dummyScale);

        b.mesh.setMatrixAt(write, this.dummyMat);
        b.colBase.setXYZW(write, s.r, s.g, s.b, s.hdr);
        b.colRim.setXYZW(write, s.rr, s.rg, s.rb, dissolve);
        b.attr2.setXYZW(write, s.p0, s.p1, s.p2, s.p3);
        b.attr3.setXYZW(write, s.q0, s.q1, s.q2, s.q3);
        if (b.isShell && s.q3 < 0.5) {
          this.includePyro(s.x, s.z, Math.max(s.sx, s.sz) * mul * 1.15, false);
        }
        write++;
      }

      const imm = b.immediateCount;
      if (imm > 0 && write !== b.activeCount) {
        const srcStart = b.activeCount;
        const matArr = b.mesh.instanceMatrix.array as Float32Array;
        const cArr = b.colBase.array as Float32Array;
        const rArr = b.colRim.array as Float32Array;
        const a2Arr = b.attr2.array as Float32Array;
        const a3Arr = b.attr3.array as Float32Array;
        for (let m = 0; m < imm; m++) {
          const from = srcStart + m;
          const to = write + m;
          if (to >= cap) break;
          matArr.copyWithin(to * 16, from * 16, from * 16 + 16);
          cArr.copyWithin(to * 4, from * 4, from * 4 + 4);
          rArr.copyWithin(to * 4, from * 4, from * 4 + 4);
          a2Arr.copyWithin(to * 4, from * 4, from * 4 + 4);
          a3Arr.copyWithin(to * 4, from * 4, from * 4 + 4);
        }
      }
      b.activeCount = write;
      const total = Math.min(cap, write + imm);
      b.immediateCount = 0;
      b.mesh.count = total;
      b.mesh.visible = total > 0;
      if (total > 0) {
        b.mesh.instanceMatrix.clearUpdateRanges();
        b.mesh.instanceMatrix.addUpdateRange(0, total * 16);
        b.mesh.instanceMatrix.needsUpdate = true;

        b.colBase.clearUpdateRanges();
        b.colBase.addUpdateRange(0, total * 4);
        b.colBase.needsUpdate = true;

        b.colRim.clearUpdateRanges();
        b.colRim.addUpdateRange(0, total * 4);
        b.colRim.needsUpdate = true;

        b.attr2.clearUpdateRanges();
        b.attr2.addUpdateRange(0, total * 4);
        b.attr2.needsUpdate = true;

        b.attr3.clearUpdateRanges();
        b.attr3.addUpdateRange(0, total * 4);
        b.attr3.needsUpdate = true;
      }
    }
  }

  clear(): void {
    for (let k = 0; k < VFX_MESH_NAMES.length; k++) {
      const b = this.buckets[VFX_MESH_NAMES[k]];
      for (let i = 0; i < b.activeCount; i++) b.slots[i].active = false;
      b.activeCount = 0;
      b.immediateCount = 0;
      b.mesh.count = 0;
      b.mesh.visible = false;
    }
    this.serial = 0;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clear();
    for (const name of VFX_MESH_NAMES) {
      const b = this.buckets[name];
      b.mesh.geometry.dispose();
      b.mesh.removeFromParent();
    }
    this.shellMaterial.dispose();
    this.solidMaterial.dispose();
    this.root.removeFromParent();
  }
}
