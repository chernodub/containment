import * as T from 'three';
import { bindPriorityMask } from '../../abilities/PriorityMask';
import { submitInstances, uploadPrefix } from '../../InstanceUploads';
import { coreGain, midGain, VFX_PALETTE, type VfxPaletteId } from './VfxPalette';
import {
  createFallbackSolidGeometries,
  getLoadedSolidTemplates,
  loadVfxSolidKit,
  VFX_SOLID_KINDS,
  type VfxSolidKind,
} from './VfxMeshAssets';

export interface SolidMeshSpawn {
  kind: VfxSolidKind;
  palette: VfxPaletteId;
  x: number; y: number; z: number;
  vx?: number; vy?: number; vz?: number;
  gravity?: number;
  scale0: number | readonly [number, number, number];
  scale1?: number | readonly [number, number, number];
  rotX?: number; rotY?: number; rotZ?: number;
  spinX?: number; spinY?: number; spinZ?: number;
  life: number;
  hdr?: number;
  /** Initial dissolve in [0, 1]. Default 0 (solid). */
  dissolve0?: number;
  /** Start normalized age of cutout dissolve. Default 0.62. */
  dissolveStart?: number;
  /** Elastic pop overshoot (> 1 gives crisp 0 -> peak -> 1.0 thrust!). Default 0. */
  overshoot?: number;
  /** Optional start delay in seconds for staggered crystal rings / fault waves. */
  delay?: number;
  /** Optional horizontal air drag. */
  drag?: number;
  /** Optional custom linear mid/core overrides (e.g. dark slate concrete slabs vs golden armor). */
  midRgb?: readonly [number, number, number];
  coreRgb?: readonly [number, number, number];
  /** Per-instance emissive lift (0 = bold 2-step cel shadow, 1 = full unshaded glow + upward core boost). */
  emissive?: number;
}

export interface PersistentMeshSpec {
  /** Track an attached origin exactly, including the frame of a dash. */
  follow?: boolean;
  kind: VfxSolidKind;
  palette: VfxPaletteId;
  x: number; y: number; z: number;
  scale: number | readonly [number, number, number];
  rotX?: number; rotY?: number; rotZ?: number;
  hdr?: number;
  emissive?: number;
  midRgb?: readonly [number, number, number];
  coreRgb?: readonly [number, number, number];
  fadeInSec?: number;
  fadeOutSec?: number;
}

const DEFAULT_SOLID_EMISSIVE: Readonly<Partial<Record<VfxSolidKind, number>>> = {
  flame_spike: 0.82,
  crystal_spire: 0.62,
  ice_wall: 0.62,
  ice_shard: 0.62,
  ion_orb: 0.85,
  tesla_coil: 0.85,
  bulwark_plate: 0.35,
  rock_chunk: 0.0,
  bulwark_post: 0.0,
};

const HIGH_PER_KIND = 48;
const LOW_PER_KIND = 16;
const isBarrier = (kind: VfxSolidKind): boolean =>
  kind === 'ice_wall' || kind === 'bulwark_plate' || kind === 'bulwark_post';

const VERTEX_SHADER = /* glsl */ `
attribute vec4 aState;
attribute vec4 aSurface;
attribute vec2 aShape;
attribute vec3 aInk;
attribute vec3 aMid;
attribute vec3 aCore;

varying vec4 vSurface;
varying vec3 vFacet;
varying vec3 vNormalView;
varying vec3 vViewPos;
varying vec3 vLocalPos;
varying vec4 vState;
varying vec3 vInk;
varying vec3 vMid;
varying vec3 vCore;

void main(){
  vLocalPos = position;
  vState = aState;
  vInk = aInk;
  vMid = aMid;
  vCore = aCore;
  vSurface = aSurface;
  vFacet = vec3(aShape, dot(instanceMatrix[3].xz, vec2(.93,.66)));
  // Inverse transpose for TRS instances: a long, canted shard should keep
  // its broad dark face and fine bright facets as it grows.
  mat3 basis = mat3(instanceMatrix);
  vec3 squareScale = vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
  vec3 worldN = basis * (normal / max(squareScale,vec3(1e-8)));
  vNormalView = normalize(normalMatrix * worldN);
  vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  vViewPos = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`;

const FRAGMENT_SHADER = /* glsl */ `
uniform float uFlashScale;
uniform float uHdrCap;
uniform float uInkScale;
uniform float uMotionTime;

varying vec4 vSurface;
varying vec3 vFacet;
varying vec3 vNormalView;
varying vec3 vViewPos;
varying vec3 vLocalPos;
varying vec4 vState;
varying vec3 vInk;
varying vec3 vMid;
varying vec3 vCore;

// Chipped silhouettes break up along intersecting planes attached to each
// object. The advancing edge glows for just the width of one bevel.
float cleave(vec3 p){
  vec3 f = abs(fract(vec3(p.x + p.z*.61, p.z - p.y*.77, p.y + p.x*.41)
                         * vec3(3.2,4.7,3.8) + .13) - .5);
  return min(f.x + .55*f.y, f.z + .72*f.x);
}

vec3 crystal(vec3 n, float key, float rim, float spec, float bevel, float facet){
  float thin = vSurface.a;
  float seam = vSurface.r;
  float sky = .5 + .5*n.y;
  // Dark refracted base, cobalt caustics, turquoise shoulder, clear tips.
  float turn = smoothstep(-.32,.42,key);
  vec3 cobalt = vMid * vec3(.045,.081,.54);
  vec3 water = mix(vec3(.002,.008,.072),cobalt,.12 + .76*turn);
  vec3 glass = mix(water,vMid,.04 + .28 * sky + .13 * seam);
  float blade = smoothstep(.16,.18,facet) - smoothstep(.22,.235,facet);
  float stratum = dot(vLocalPos, vec3(.7,1.,-.33)) - .23 * facet;
  float gleam = .5 + .5 * sin(7.5*stratum - uMotionTime*2.35 + vFacet.z);
  float lens = smoothstep(.75,.985,gleam);
  glass *= (.45 + .62 * vSurface.b) * (.8 + .26 * turn);
  glass += cobalt * (.18 * blade + .36 * lens + .29 * rim);
  float reflection = 1.-smoothstep(.018,.056,abs(fract(stratum*2.4+.12)-.5));
  glass *= .52 + .42*turn + .12*thin;
  glass += vec3(.006,.19,.28) * reflection * (.12+.53*thin);
  float white = .021 * seam + .18 * thin * thin * sky + .13 * spec;
  white += bevel * (.25 + .47 * lens) + .17 * lens * blade;
  white += .31 * smoothstep(.88,.96,sky) * (.31 + .69 * lens);
  return mix(glass,vCore,clamp(white,0.,1.));
}

void main(){
  float dissolve = clamp(vState.x,0.,1.);
  float finish = vFacet.x;
  float height = vFacet.y;
  float emissive = clamp(vState.z,0.,1.);
  float facet = cleave(vLocalPos);
  float shard = (1.-height) * .59 + .41 * clamp(facet*1.52,0.,1.);
  if(dissolve > .001 && shard < dissolve) discard;
  float edge = (1.-smoothstep(.0,.072,shard-dissolve)) * smoothstep(.0,.052,dissolve);

  vec3 n = normalize(vNormalView);
  vec3 v = normalize(vViewPos);
  vec3 l = normalize(vec3(-.42,.78,.46));
  float key = dot(n,l);
  float spec = smoothstep(.83,.984,dot(n,normalize(l+v)));
  float rim = 1.-max(0.,dot(n,v));
  float outline = smoothstep(1.-.26*uInkScale,1.-.05*uInkScale,rim);
  float bevel = smoothstep(.38,.93,vSurface.g);
  float pulse = .5+.5*sin(height*7.7 - 3.6*uMotionTime + vFacet.z);
  float seam = smoothstep(.09,.85,vSurface.r);
  float shade = .36 + .31*smoothstep(-.27,-.11,key) + .33*smoothstep(.35,.52,key);
  vec3 fill;
  if(finish < .5){
    fill = mix(vMid*mix(shade,1.,emissive),vCore, .35*spec + emissive*(.31*height+.15*rim));
  }else if(finish < 1.5){
    fill = crystal(n,key,rim,spec,bevel,facet) * (.79 + .34*emissive);
    outline *= .62*(1.-.58*bevel);
  }else{
    // Baked crevices belong to the armour. Only the cut faces, running
    // lights and small exposed parts of the orb receive the core colour.
    float shell = finish > 3.5 ? .68 : finish > 2.5 ? .90 : .47;
    vec3 plate = mix(vInk,vMid,shade * shell * (.36 + .64*vSurface.b));
    float light = bevel * (.056 + .14*spec) + .065*spec;
    float heat = seam * (.5+.5*emissive) * (.58+.42*pulse);
    fill = mix(plate,vMid,heat);
    fill = mix(fill,vCore,min(1.,light+.51*heat*heat + .12*seam*bevel));
    outline *= 1.-.60*seam;
  }

  fill = mix(fill,vCore,edge*(.23+.40*uFlashScale)) * vState.y;
  vec3 col = mix(fill,vInk,outline);
  // Preserve the chroma of the base even with flash intensity disabled.
  col = min(col,vec3(1.)) + max(col-1.,vec3(0.)) * vState.w * uFlashScale;
  gl_FragColor = vec4(min(col,vec3(uHdrCap)),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

interface PersistentMeshEntry {
  kind: VfxSolidKind;
  x: number; y: number; z: number;
  tx: number; ty: number; tz: number;
  sx: number; sy: number; sz: number;
  tsx: number; tsy: number; tsz: number;
  rx: number; ry: number; rz: number;
  trx: number; try: number; trz: number;
  hdr: number;
  emissive: number;
  inkRgb: [number, number, number];
  midRgb: [number, number, number];
  coreRgb: [number, number, number];
  progress: number;
  fadeInSec: number;
  fadeOutSec: number;
  touched: boolean;
  fading: boolean;
}

interface SolidBucket {
  readonly kind: VfxSolidKind;
  readonly mesh: T.InstancedMesh;
  readonly attrState: T.InstancedBufferAttribute;
  readonly attrInk: T.InstancedBufferAttribute;
  readonly attrMid: T.InstancedBufferAttribute;
  readonly attrCore: T.InstancedBufferAttribute;
  count: number;
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly z: Float32Array;
  readonly vx: Float32Array;
  readonly vy: Float32Array;
  readonly vz: Float32Array;
  readonly gravity: Float32Array;
  readonly drag: Float32Array;
  readonly overshoot: Float32Array;
  readonly s0x: Float32Array; readonly s0y: Float32Array; readonly s0z: Float32Array;
  readonly s1x: Float32Array; readonly s1y: Float32Array; readonly s1z: Float32Array;
  readonly rx: Float32Array; readonly ry: Float32Array; readonly rz: Float32Array;
  readonly sx: Float32Array; readonly sy: Float32Array; readonly sz: Float32Array;
  readonly age: Float32Array;
  readonly life: Float32Array;
  readonly hdr: Float32Array;
  readonly emissive: Float32Array;
  readonly dissolve0: Float32Array;
  readonly dissolveStart: Float32Array;
  readonly inkRgb: Float32Array;
  readonly midRgb: Float32Array;
  readonly coreRgb: Float32Array;
}

/** One prepared material for every finish, from ice to gunmetal. */
export class VfxMeshPool {
  readonly root = new T.Group();
  readonly material: T.ShaderMaterial;
  readonly warmupMeshes: T.InstancedMesh[] = [];
  private readonly buckets = new Map<VfxSolidKind, SolidBucket>();
  private readonly persistent = new Map<string, PersistentMeshEntry>();
  private readonly outCounts = new Map<VfxSolidKind, number>();
  private capPerKind = HIGH_PER_KIND;
  private low = false;
  private reducedMotion = false;
  private readonly dummy = new T.Object3D();
  private readyPromise: Promise<void> | null = null;
  private disposed = false;

  constructor(parent: T.Object3D, emptyPriorityTexture: T.Texture) {
    this.root.name = 'vfx-gkip-solids';
    parent.add(this.root);

    this.material = new T.ShaderMaterial({
      uniforms: {
        uFlashScale: { value: 1 },
        uHdrCap: { value: 2.0 },
        uInkScale: { value: 1 },
        uMotionTime: { value: 0 },
      },
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      depthTest: true,
      depthWrite: true,
      side: T.FrontSide,
    });
    this.material.customProgramCacheKey = () => 'vfx-faceted-solids-v6';
    bindPriorityMask(this.material, emptyPriorityTexture, true, 0.25);

    const templates = getLoadedSolidTemplates() ?? createFallbackSolidGeometries();
    for (const kind of VFX_SOLID_KINDS) {
      const geo = templates[kind].clone();
      const attrState = new T.InstancedBufferAttribute(new Float32Array(HIGH_PER_KIND * 4), 4).setUsage(T.DynamicDrawUsage);
      const attrInk = new T.InstancedBufferAttribute(new Float32Array(HIGH_PER_KIND * 3), 3).setUsage(T.DynamicDrawUsage);
      const attrMid = new T.InstancedBufferAttribute(new Float32Array(HIGH_PER_KIND * 3), 3).setUsage(T.DynamicDrawUsage);
      const attrCore = new T.InstancedBufferAttribute(new Float32Array(HIGH_PER_KIND * 3), 3).setUsage(T.DynamicDrawUsage);
      geo.setAttribute('aState', attrState);
      geo.setAttribute('aInk', attrInk);
      geo.setAttribute('aMid', attrMid);
      geo.setAttribute('aCore', attrCore);

      const mesh = new T.InstancedMesh(geo, this.material, HIGH_PER_KIND);
      mesh.name = `vfx-solid-${kind}`;
      mesh.count = 0;
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      this.root.add(mesh);
      this.warmupMeshes.push(mesh);

      this.buckets.set(kind, {
        kind, mesh, attrState, attrInk, attrMid, attrCore, count: 0,
        x: new Float32Array(HIGH_PER_KIND), y: new Float32Array(HIGH_PER_KIND), z: new Float32Array(HIGH_PER_KIND),
        vx: new Float32Array(HIGH_PER_KIND), vy: new Float32Array(HIGH_PER_KIND), vz: new Float32Array(HIGH_PER_KIND),
        gravity: new Float32Array(HIGH_PER_KIND),
        drag: new Float32Array(HIGH_PER_KIND),
        overshoot: new Float32Array(HIGH_PER_KIND),
        s0x: new Float32Array(HIGH_PER_KIND), s0y: new Float32Array(HIGH_PER_KIND), s0z: new Float32Array(HIGH_PER_KIND),
        s1x: new Float32Array(HIGH_PER_KIND), s1y: new Float32Array(HIGH_PER_KIND), s1z: new Float32Array(HIGH_PER_KIND),
        rx: new Float32Array(HIGH_PER_KIND), ry: new Float32Array(HIGH_PER_KIND), rz: new Float32Array(HIGH_PER_KIND),
        sx: new Float32Array(HIGH_PER_KIND), sy: new Float32Array(HIGH_PER_KIND), sz: new Float32Array(HIGH_PER_KIND),
        age: new Float32Array(HIGH_PER_KIND), life: new Float32Array(HIGH_PER_KIND),
        hdr: new Float32Array(HIGH_PER_KIND), emissive: new Float32Array(HIGH_PER_KIND), dissolve0: new Float32Array(HIGH_PER_KIND), dissolveStart: new Float32Array(HIGH_PER_KIND),
        inkRgb: new Float32Array(HIGH_PER_KIND * 3),
        midRgb: new Float32Array(HIGH_PER_KIND * 3),
        coreRgb: new Float32Array(HIGH_PER_KIND * 3),
      });
    }
  }

  get activeCount(): number {
    let total = this.persistent.size;
    for (const b of this.buckets.values()) total += b.count;
    return total;
  }

  prepare(): Promise<void> {
    if (this.readyPromise) return this.readyPromise;
    this.readyPromise = loadVfxSolidKit().then(templates => {
      if (this.disposed) return;
      for (const [kind, bucket] of this.buckets) {
        const next = templates[kind].clone();
        next.setAttribute('aState', bucket.attrState);
        next.setAttribute('aInk', bucket.attrInk);
        next.setAttribute('aMid', bucket.attrMid);
        next.setAttribute('aCore', bucket.attrCore);
        const old = bucket.mesh.geometry;
        bucket.mesh.geometry = next;
        // B9: detach shared instanced attributes before disposing old fallback geometry.
        old.deleteAttribute('aState');
        old.deleteAttribute('aInk');
        old.deleteAttribute('aMid');
        old.deleteAttribute('aCore');
        old.dispose();
      }
    });
    return this.readyPromise;
  }

  setOptions(low: boolean, reducedMotion: boolean, flashScale: number): void {
    this.low = low;
    this.reducedMotion = reducedMotion;
    this.capPerKind = low ? LOW_PER_KIND : HIGH_PER_KIND;
    this.material.uniforms.uFlashScale.value = flashScale;
    this.material.uniforms.uHdrCap.value = low ? 1.15 : 2.0;
    this.material.uniforms.uInkScale.value = low ? 0.72 : 1.0;
    for (const b of this.buckets.values()) if (b.count > this.capPerKind) b.count = this.capPerKind;
  }

  /**
   * Keyed persistent solid mesh handle (walls, pylons, orbs, beacons, turrets).
   * Stays at dissolve=0 while refreshed (ZERO shatter-edge flashes!), smoothly lerps
   * transforms, smoothly scales in (~0.14s), and smoothly dissolves out (~0.24s) on expiry.
   */
  upsertPersistentMesh(key: string, spec: PersistentMeshSpec): void {
    const pal = VFX_PALETTE[spec.palette];
    const mGain = midGain(pal, this.low);
    const cGain = coreGain(pal, this.low);
    const mid = spec.midRgb ?? pal.mid;
    const core = spec.coreRgb ?? pal.core;
    const sc = spec.scale;
    const tsx = typeof sc === 'number' ? sc : sc[0];
    const tsy = typeof sc === 'number' ? sc : sc[1];
    const tsz = typeof sc === 'number' ? sc : sc[2];

    const existing = this.persistent.get(key);
    if (existing) {
      existing.kind = spec.kind;
      existing.tx = spec.x; existing.ty = spec.y; existing.tz = spec.z;
      if (spec.follow) {
        existing.x = spec.x; existing.y = spec.y; existing.z = spec.z;
        existing.rx = spec.rotX ?? 0; existing.ry = spec.rotY ?? 0; existing.rz = spec.rotZ ?? 0;
      }
      existing.tsx = tsx; existing.tsy = tsy; existing.tsz = tsz;
      existing.trx = spec.rotX ?? existing.trx;
      existing.try = spec.rotY ?? existing.try;
      existing.trz = spec.rotZ ?? existing.trz;
      existing.hdr = spec.hdr ?? 1;
      existing.emissive = spec.emissive ?? DEFAULT_SOLID_EMISSIVE[spec.kind] ?? 0;
      existing.inkRgb[0] = pal.ink[0]; existing.inkRgb[1] = pal.ink[1]; existing.inkRgb[2] = pal.ink[2];
      existing.midRgb[0] = mid[0] * mGain; existing.midRgb[1] = mid[1] * mGain; existing.midRgb[2] = mid[2] * mGain;
      existing.coreRgb[0] = core[0] * cGain; existing.coreRgb[1] = core[1] * cGain; existing.coreRgb[2] = core[2] * cGain;
      if (spec.fadeInSec !== undefined) existing.fadeInSec = Math.max(0.05, spec.fadeInSec);
      if (spec.fadeOutSec !== undefined) existing.fadeOutSec = Math.max(0.08, spec.fadeOutSec);
      existing.touched = true;
      existing.fading = false;
      return;
    }

    if (this.persistent.size >= 64) return;
    // Walls occupy their fitted span from the first deploy frame. Extrude
    // vertically rather than shrinking each segment away from its neighbours.
    const seated = isBarrier(spec.kind);
    const footprint = seated ? 1 : .15;
    this.persistent.set(key, {
      kind: spec.kind,
      x: spec.x, y: spec.y, z: spec.z,
      tx: spec.x, ty: spec.y, tz: spec.z,
      sx: tsx * footprint, sy: tsy * .15, sz: tsz * footprint,
      tsx, tsy, tsz,
      rx: spec.rotX ?? 0, ry: spec.rotY ?? 0, rz: spec.rotZ ?? 0,
      trx: spec.rotX ?? 0, try: spec.rotY ?? 0, trz: spec.rotZ ?? 0,
      hdr: spec.hdr ?? 1,
      emissive: spec.emissive ?? DEFAULT_SOLID_EMISSIVE[spec.kind] ?? 0,
      inkRgb: [pal.ink[0], pal.ink[1], pal.ink[2]],
      midRgb: [mid[0] * mGain, mid[1] * mGain, mid[2] * mGain],
      coreRgb: [core[0] * cGain, core[1] * cGain, core[2] * cGain],
      progress: 0,
      fadeInSec: Math.max(0.05, spec.fadeInSec ?? 0.14),
      fadeOutSec: Math.max(0.08, spec.fadeOutSec ?? 0.24),
      touched: true,
      fading: false,
    });
  }

  private static lerpAngle(cur: number, target: number, alpha: number): number {
    const diff = Math.atan2(Math.sin(target - cur), Math.cos(target - cur));
    return cur + diff * alpha;
  }

  endPersistentFrame(dt: number): void {
    const step = Number.isFinite(dt) ? Math.max(0, Math.min(0.1, dt)) : 0;
    if (step <= 0) return;
    const lerpK = 1 - Math.exp(-step * 14);
    for (const [key, e] of this.persistent) {
      e.x += (e.tx - e.x) * lerpK;
      e.y += (e.ty - e.y) * lerpK;
      e.z += (e.tz - e.z) * lerpK;
      e.rx = VfxMeshPool.lerpAngle(e.rx, e.trx, lerpK);
      e.ry = VfxMeshPool.lerpAngle(e.ry, e.try, lerpK);
      e.rz = VfxMeshPool.lerpAngle(e.rz, e.trz, lerpK);
      if (e.touched) {
        e.progress = Math.min(1, e.progress + step / e.fadeInSec);
        e.sx += (e.tsx - e.sx) * lerpK;
        e.sy += (e.tsy - e.sy) * lerpK;
        e.sz += (e.tsz - e.sz) * lerpK;
        e.fading = false;
        e.touched = false;
      } else {
        e.fading = true;
        e.progress = Math.max(0, e.progress - step / e.fadeOutSec);
        if (e.progress <= 0.002) {
          this.persistent.delete(key);
        }
      }
    }
  }

  spawn(spec: SolidMeshSpawn): boolean {
    const b = this.buckets.get(spec.kind);
    if (!b || b.count >= this.capPerKind) return false;
    const i = b.count++;
    const pal = VFX_PALETTE[spec.palette];
    const motion = this.reducedMotion ? 0.35 : 1;
    b.x[i] = spec.x; b.y[i] = spec.y; b.z[i] = spec.z;
    b.vx[i] = (spec.vx ?? 0) * motion; b.vy[i] = (spec.vy ?? 0) * motion; b.vz[i] = (spec.vz ?? 0) * motion;
    b.gravity[i] = spec.gravity ?? 0;
    b.drag[i] = spec.drag ?? 0;
    b.overshoot[i] = Math.min(1.08, spec.overshoot ?? 0);

    const s0 = spec.scale0;
    const s1 = spec.scale1 ?? s0;
    if (typeof s0 === 'number') { b.s0x[i] = b.s0y[i] = b.s0z[i] = s0; }
    else { b.s0x[i] = s0[0]; b.s0y[i] = s0[1]; b.s0z[i] = s0[2]; }
    if (typeof s1 === 'number') { b.s1x[i] = b.s1y[i] = b.s1z[i] = s1; }
    else { b.s1x[i] = s1[0]; b.s1y[i] = s1[1]; b.s1z[i] = s1[2]; }

    b.rx[i] = spec.rotX ?? 0; b.ry[i] = spec.rotY ?? 0; b.rz[i] = spec.rotZ ?? 0;
    if (spec.kind === 'rock_chunk' && typeof s0 === 'number' && typeof s1 === 'number') {
      // Fan debris away from the contact at different attitudes. Keep
      // authored anisotropic scales (mechanical plates) unchanged.
      const direction = Math.atan2(b.vz[i], b.vx[i]);
      const skew = Math.sin(direction * 5 + s0 * 13);
      b.ry[i] = spec.rotY ?? -direction + skew;
      b.rx[i] = spec.rotX ?? .85 * skew;
      b.s0x[i] *= 1.15 + .30 * skew; b.s1x[i] *= 1.15 + .30 * skew;
      b.s0z[i] *= .83 - .16 * skew; b.s1z[i] *= .83 - .16 * skew;
    }
    b.sx[i] = (spec.spinX ?? 0) * motion; b.sy[i] = (spec.spinY ?? 0) * motion; b.sz[i] = (spec.spinZ ?? 0) * motion;
    b.age[i] = -(spec.delay ?? 0); b.life[i] = Math.max(0.05, spec.life);
    b.hdr[i] = spec.hdr ?? 1;
    b.emissive[i] = spec.emissive ?? DEFAULT_SOLID_EMISSIVE[spec.kind] ?? 0;
    b.dissolve0[i] = spec.dissolve0 ?? 0;
    b.dissolveStart[i] = spec.dissolveStart ?? 0.62;

    const i3 = i * 3;
    const mGain = midGain(pal, this.low);
    const cGain = coreGain(pal, this.low);
    const mid = spec.midRgb ?? pal.mid;
    const core = spec.coreRgb ?? pal.core;
    b.inkRgb[i3] = pal.ink[0]; b.inkRgb[i3 + 1] = pal.ink[1]; b.inkRgb[i3 + 2] = pal.ink[2];
    b.midRgb[i3] = mid[0] * mGain; b.midRgb[i3 + 1] = mid[1] * mGain; b.midRgb[i3 + 2] = mid[2] * mGain;
    b.coreRgb[i3] = core[0] * cGain; b.coreRgb[i3 + 1] = core[1] * cGain; b.coreRgb[i3 + 2] = core[2] * cGain;
    return true;
  }

  private swapRemove(b: SolidBucket, i: number): void {
    const last = --b.count;
    if (i === last) return;
    b.x[i] = b.x[last]; b.y[i] = b.y[last]; b.z[i] = b.z[last];
    b.vx[i] = b.vx[last]; b.vy[i] = b.vy[last]; b.vz[i] = b.vz[last];
    b.gravity[i] = b.gravity[last];
    b.drag[i] = b.drag[last];
    b.overshoot[i] = b.overshoot[last];
    b.s0x[i] = b.s0x[last]; b.s0y[i] = b.s0y[last]; b.s0z[i] = b.s0z[last];
    b.s1x[i] = b.s1x[last]; b.s1y[i] = b.s1y[last]; b.s1z[i] = b.s1z[last];
    b.rx[i] = b.rx[last]; b.ry[i] = b.ry[last]; b.rz[i] = b.rz[last];
    b.sx[i] = b.sx[last]; b.sy[i] = b.sy[last]; b.sz[i] = b.sz[last];
    b.age[i] = b.age[last]; b.life[i] = b.life[last];
    b.hdr[i] = b.hdr[last]; b.emissive[i] = b.emissive[last]; b.dissolve0[i] = b.dissolve0[last]; b.dissolveStart[i] = b.dissolveStart[last];
    const i3 = i * 3, l3 = last * 3;
    b.inkRgb[i3] = b.inkRgb[l3]; b.inkRgb[i3 + 1] = b.inkRgb[l3 + 1]; b.inkRgb[i3 + 2] = b.inkRgb[l3 + 2];
    b.midRgb[i3] = b.midRgb[l3]; b.midRgb[i3 + 1] = b.midRgb[l3 + 1]; b.midRgb[i3 + 2] = b.midRgb[l3 + 2];
    b.coreRgb[i3] = b.coreRgb[l3]; b.coreRgb[i3 + 1] = b.coreRgb[l3 + 1]; b.coreRgb[i3 + 2] = b.coreRgb[l3 + 2];
  }

  update(dt: number, motionTime: number): void {
    this.material.uniforms.uMotionTime.value = motionTime;
    const dummy = this.dummy;
    const outCounts = this.outCounts;
    for (const b of this.buckets.values()) outCounts.set(b.kind, 0);

    // Emit persistent meshes first with dissolve = 0 while alive; dissolve smoothly only when retiring.
    for (const e of this.persistent.values()) {
      const b = this.buckets.get(e.kind);
      if (!b) continue;
      const out = outCounts.get(e.kind) ?? 0;
      if (out >= this.capPerKind || e.progress <= 0.002) continue;
      const sm = e.progress * e.progress * (3 - 2 * e.progress);
      const scalePop = e.fading ? 1.0 : (0.4 + 0.6 * sm);
      const width = isBarrier(e.kind) ? 1 : scalePop;
      dummy.position.set(e.x, e.y, e.z);
      dummy.rotation.set(e.rx, e.ry, e.rz);
      dummy.scale.set(
        Math.max(0.01, e.sx * width),
        Math.max(0.01, e.sy * scalePop),
        Math.max(0.01, e.sz * width),
      );
      dummy.updateMatrix();
      b.mesh.setMatrixAt(out, dummy.matrix);
      const dis = e.fading ? (1 - sm) : 0;
      b.attrState.setXYZW(out, dis, e.hdr, e.emissive, sm * 0.65);
      b.attrInk.setXYZ(out, e.inkRgb[0], e.inkRgb[1], e.inkRgb[2]);
      b.attrMid.setXYZ(out, e.midRgb[0], e.midRgb[1], e.midRgb[2]);
      b.attrCore.setXYZ(out, e.coreRgb[0], e.coreRgb[1], e.coreRgb[2]);
      outCounts.set(e.kind, out + 1);
    }

    for (const b of this.buckets.values()) {
      let out = outCounts.get(b.kind) ?? 0;
      for (let i = 0; i < b.count; ) {
        const prevAge = b.age[i];
        if (prevAge >= b.life[i]) {
          this.swapRemove(b, i);
          continue;
        }
        if (prevAge < 0) {
          b.age[i] = prevAge + dt;
          if (b.age[i] > 0) b.age[i] = 0;
          i++;
          continue;
        }

        // Evaluate t BEFORE incrementing age so spawn frame enters smoothly at t = 0.
        const t = Math.max(0, Math.min(1, prevAge / b.life[i]));
        const ease = 1 - (1 - t) * (1 - t);
        let pop = 1;
        const ov = b.overshoot[i];
        if (ov > 1) {
          if (t < 0.20) {
            const k = t / 0.20;
            const sm = k * k * (3 - 2 * k);
            pop = 0.28 + (ov - 0.28) * sm;
          } else if (t < 0.44) {
            const k = (t - 0.20) / 0.24;
            pop = ov + (1 - ov) * (k * k * (3 - 2 * k));
          }
        }
        if (out < this.capPerKind) {
          dummy.position.set(b.x[i], b.y[i], b.z[i]);
          dummy.rotation.set(b.rx[i], b.ry[i], b.rz[i]);
          dummy.scale.set(
            (b.s0x[i] + (b.s1x[i] - b.s0x[i]) * ease) * (ov > 1 ? Math.max(0.08, pop) : 1),
            (b.s0y[i] + (b.s1y[i] - b.s0y[i]) * ease) * (ov > 1 ? Math.max(0.08, pop) : 1),
            (b.s0z[i] + (b.s1z[i] - b.s0z[i]) * ease) * (ov > 1 ? Math.max(0.08, pop) : 1),
          );
          dummy.updateMatrix();
          b.mesh.setMatrixAt(out, dummy.matrix);

          const ds = b.dissolveStart[i];
          const dis = t <= ds ? b.dissolve0[i] : Math.min(1, b.dissolve0[i] + (1 - b.dissolve0[i]) * ((t - ds) / Math.max(0.01, 1 - ds)));
          const hdrEnv = Math.min(1, Math.max(0, t / 0.18)) * (1 - Math.min(1, Math.max(0, (t - 0.30) / 0.55)));
          b.attrState.setXYZW(out, dis, b.hdr[i], b.emissive[i], hdrEnv);
          const i3 = i * 3;
          b.attrInk.setXYZ(out, b.inkRgb[i3], b.inkRgb[i3 + 1], b.inkRgb[i3 + 2]);
          b.attrMid.setXYZ(out, b.midRgb[i3], b.midRgb[i3 + 1], b.midRgb[i3 + 2]);
          b.attrCore.setXYZ(out, b.coreRgb[i3], b.coreRgb[i3 + 1], b.coreRgb[i3 + 2]);
          out++;
        }

        const drag = b.drag[i];
        if (drag > 0) {
          const damp = Math.exp(-drag * dt);
          b.vx[i] *= damp;
          b.vz[i] *= damp;
        }
        b.x[i] += b.vx[i] * dt;
        // Integrate constant acceleration over the interval. This keeps
        // the airborne Napalm Charge on the same parabola as its ribbon.
        b.y[i] += (b.vy[i] - .5 * b.gravity[i] * dt) * dt;
        b.vy[i] -= b.gravity[i] * dt;
        b.z[i] += b.vz[i] * dt;
        if (b.gravity[i] > 0 && b.y[i] < 0.04) {
          b.y[i] = 0.04;
          b.vy[i] = Math.abs(b.vy[i]) * 0.28;
          b.vx[i] *= 0.65;
          b.vz[i] *= 0.65;
          b.sx[i] *= 0.6;
          b.sz[i] *= 0.6;
        }
        b.rx[i] += b.sx[i] * dt;
        b.ry[i] += b.sy[i] * dt;
        b.rz[i] += b.sz[i] * dt;
        b.age[i] = prevAge + dt;
        i++;
      }
      submitInstances(b.mesh, out);
      if (out > 0) {
        uploadPrefix(b.attrState, out);
        uploadPrefix(b.attrInk, out);
        uploadPrefix(b.attrMid, out);
        uploadPrefix(b.attrCore, out);
      }
    }
  }

  warm(): () => void {
    const saved: Array<{ mesh: T.InstancedMesh; count: number }> = [];
    for (const b of this.buckets.values()) {
      saved.push({ mesh: b.mesh, count: b.mesh.count });
      if (b.mesh.count === 0) {
        this.dummy.position.set(0, -40, 0);
        this.dummy.scale.set(0.001, 0.001, 0.001);
        this.dummy.updateMatrix();
        b.mesh.setMatrixAt(0, this.dummy.matrix);
        b.attrState.setXYZW(0, 0, 1, 0, 0);
        b.attrInk.setXYZ(0, 0, 0, 0);
        b.attrMid.setXYZ(0, 1, 1, 1);
        b.attrCore.setXYZ(0, 1, 1, 1);
        b.mesh.count = 1;
        b.mesh.instanceMatrix.needsUpdate = true;
        b.attrState.needsUpdate = true;
        b.attrInk.needsUpdate = true;
        b.attrMid.needsUpdate = true;
        b.attrCore.needsUpdate = true;
      }
    }
    return () => {
      for (const s of saved) s.mesh.count = s.count;
    };
  }

  clear(): void {
    this.persistent.clear();
    for (const b of this.buckets.values()) {
      b.count = 0;
      b.mesh.count = 0;
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.persistent.clear();
    for (const b of this.buckets.values()) {
      b.mesh.geometry.dispose();
      b.mesh.dispose();
    }
    this.buckets.clear();
    this.material.dispose();
    this.root.removeFromParent();
  }
}
