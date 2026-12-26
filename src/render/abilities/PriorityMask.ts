import * as T from 'three';
import type { DepthGame } from '../../DepthGame';
import type { Telegraph } from '../vfx/TelegraphBatch';
import { ACTOR_STENCIL } from '../post/GeometryBuffer';

/** Optional presentation accessor. Coordinates are renderer metres, never simulation units. */
export interface HostilePrioritySource {
  forEachShooterPriority?(visit: (x:number,y:number,z:number,angle:number)=>void): void;
  forEachHostilePriority?(visit: (shape: Readonly<Telegraph>) => void): void;
}

// Distances are measured in mask texels. Interpolate distance before evaluating coverage.
// Capping the distance here yields about 70% coverage at its smoothstep.
const SHOOTER_DISTANCE_CAP = .082;
const DISTANCE_RANGE = 1.5;

/** Shared shader hook; all materials are patched before renderer preparation. */
export function bindPriorityMask(material: T.ShaderMaterial, texture: T.Texture, enemyContact = false, strength = 1): void {
  if (material.uniforms.abilityPriorityMap) return;
  const baseKey = material.customProgramCacheKey();
  material.customProgramCacheKey = () => baseKey + ':priority-mask-danger';
  // Test only the actor pixels written by the closest opaque surfaces.
  // Effects anchored to an enemy joint must still reach that surface.
  material.stencilWrite = true;
  material.stencilWriteMask = 0;
  material.stencilFunc = T.EqualStencilFunc;
  material.stencilRef = 0;
  material.stencilFuncMask = ACTOR_STENCIL.marine | (enemyContact ? 0 : ACTOR_STENCIL.enemy);
  material.uniforms.abilityPriorityMap = { value: texture };
  material.uniforms.abilityPriorityStrength = { value: strength };
  material.uniforms.diagnosticPrioritySampling = { value: true };
  material.vertexShader = 'varying vec4 priorityClip;\n' + material.vertexShader
    .replace(/gl_Position\s*=\s*([^;]+);|#include <project_vertex>/, '$&\npriorityClip=gl_Position;');
  material.fragmentShader = `uniform sampler2D abilityPriorityMap;uniform float abilityPriorityStrength;uniform bool diagnosticPrioritySampling;varying vec4 priorityClip;
#define HAS_ABILITY_PRIORITY_MASK
float abilityPriority(){
 if(!diagnosticPrioritySampling||abilityPriorityStrength==0.)return 0.;
 float distanceSample=texture2D(abilityPriorityMap,priorityClip.xy/max(.001,priorityClip.w)*.5+.5).r;
 return abilityPriorityStrength*smoothstep(.4,.6,distanceSample);
}
` + material.fragmentShader;
  material.fragmentShader = material.fragmentShader.replace('void main(){', 'void main(){float prioritySample=abilityPriority();')
    .replaceAll('#include <tonemapping_fragment>', `
 gl_FragColor.a=min(gl_FragColor.a*(1.-prioritySample),1.-.5*step(.5,prioritySample));
 if(gl_FragColor.a<.004)discard;
 #include <tonemapping_fragment>`);
}

/** 128×72 hostile warning and hazard mask. CPU rasterization reuses storage; no extra draw or render target. */
export class AbilityPriorityMask {
  readonly width = 128;
  readonly height = 72;
  readonly pixels = new Uint8Array(this.width * this.height);
  readonly texture = new T.DataTexture(this.pixels, this.width, this.height, T.RedFormat);
  private readonly raster = new Uint8Array(this.pixels.length);
  private readonly edgeDistanceSquared = new Float64Array(this.width);
  private readonly polygon = new Float32Array(128);
  // Each edge can cross a scanline at most once.
  private readonly crossings = new Float64Array(this.polygon.length / 2);
  private hasDanger = false;
  private hasMask = false;
  private readonly point = new T.Vector3();
  private camera?: T.Camera;
  private disposed = false;
  private readonly shooter = (x:number,y:number,z:number,angle:number) => {
    this.segment(x,y,z,x+Math.cos(angle)*1.44,y,z+Math.sin(angle)*1.44,.6,SHOOTER_DISTANCE_CAP);
    this.segment(x,y,z,x,y,z,.22);
  };
  private readonly visit = (shape: Readonly<Telegraph>) => this.shape(shape);

  constructor() {
    this.texture.name = 'ability-priority-mask';
    this.texture.minFilter = this.texture.magFilter = T.LinearFilter;
    this.texture.generateMipmaps = false;
    this.texture.needsUpdate = true;
  }

  update(game: DepthGame | undefined, camera: T.Camera | undefined, source?: HostilePrioritySource): void {
    this.camera = camera;
    if (!game || !camera) {this.clear();return;}
    this.raster.fill(0);
    this.hasDanger = false;
    // Native attack contours and firing cues already include the wind-up.
    // A second mask around the attacker would also clear unrelated deck pixels.
    if (!source?.forEachHostilePriority) {
      for (const e of game.enemies.snapshot.enemies) {
        if (e.health <= 0 || e.windupMs <= 0 || !e.pendingAttack) continue;
        const tx = e.pendingAttack === 'charge' ? e.x + e.lockX : e.lockX;
        const tz = e.pendingAttack === 'charge' ? e.y + e.lockY : e.lockY;
        this.segment(e.x / 32, .07, e.y / 32, tx / 32, .07, tz / 32, e.pendingAttack === 'charge' ? .8 : .32);
      }
    }
    const q = game.boss?.snapshot;
    if (q?.pendingTelegraph) {
      const t = q.pendingTelegraph;
      this.shape({shape:'circle', x:t.targetX / 32, z:t.targetY / 32, radius:t.radius / 32});
    }
    // Persistent hostile ground remains dangerous after its wind-up retires.
    // Friendly weather and placement previews must yield to the hot pool rim.
    for (const pool of game.pools ?? []) if (pool.life > 0)
      this.shape({shape:'circle', x:pool.x / 32, z:pool.y / 32, radius:pool.radius / 32});
    for (const b of game.bullets) {
      if (b.kind !== 'hazard') continue;
      const x = b.x / 32, z = b.y / 32, a = b.request.angle;
      this.segment(x, .65, z, x, .65, z, 1, .01);
      this.segment(x - Math.cos(a) * .6, .65, z - Math.sin(a) * .6,
        x + Math.cos(a) * .35, .65, z + Math.sin(a) * .35, .35);
    }
    source?.forEachHostilePriority?.(this.visit);
    source?.forEachShooterPriority?.(this.shooter);
    this.hasMask=true;
    // Camera and actor motion can quantize to the same mask, including paused frames.
    for(let i=0;i<this.raster.length;i++){
      if(this.raster[i]===this.pixels[i])continue;
      this.pixels.set(this.raster);
      this.texture.needsUpdate=true;
      break;
    }
  }

  private segment(x: number, y: number, z: number, tx: number, ty: number, tz: number, radius: number, distanceCap = DISTANCE_RANGE): void {
    this.point.set(x, y, z).project(this.camera!);
    const px = (this.point.x * .5 + .5) * this.width, py = (this.point.y * .5 + .5) * this.height;
    this.point.set(x + radius, y, z).project(this.camera!);
    const projectedRadius = Math.abs((this.point.x * .5 + .5) * this.width - px);
    this.point.set(tx, ty, tz).project(this.camera!);
    const dx = (this.point.x * .5 + .5) * this.width - px;
    const dy = (this.point.y * .5 + .5) * this.height - py;
    const r = Math.max(1.1, projectedRadius) + .35;
    const inverseLengthSquared = 1 / Math.max(1e-6, dx * dx + dy * dy);
    const extent = r + DISTANCE_RANGE;
    const x0 = Math.max(0, Math.floor(px + Math.min(0, dx) - extent));
    const x1 = Math.min(this.width, Math.ceil(px + Math.max(0, dx) + extent));
    const y0 = Math.max(0, Math.floor(py + Math.min(0, dy) - extent));
    const y1 = Math.min(this.height, Math.ceil(py + Math.max(0, dy) + extent));
    for (let row = y0; row < y1; row++) {
      const ry = row + .5 - py;
      for (let column = x0; column < x1; column++) {
        const rx = column + .5 - px;
        const t = Math.max(0, Math.min(1, (rx * dx + ry * dy) * inverseLengthSquared));
        this.writeDistance(column, row, Math.min(distanceCap, r - Math.sqrt((rx - dx * t) ** 2 + (ry - dy * t) ** 2)));
      }
    }
  }

  private writeDistance(x: number, y: number, distance: number): void {
    const index = y * this.width + x;
    const value = Math.min(255, Math.round(127.5 * (1 + distance / DISTANCE_RANGE)));
    if (value <= this.raster[index]) return;
    this.raster[index] = value;
    if (value >= 128) this.hasDanger = true;
  }

  /** Project the native ground contour, then fill scanlines in the existing small mask. */
  private shape(s: Readonly<Telegraph>): void {
    const camera = this.camera;
    if (!camera) return;
    const lane = s.shape === 'line' || s.shape === 'wall';
    const sector = s.shape === 'cone';
    const radius = lane ? (s.width ?? 0) / 2 : s.radius ?? 0;
    if (radius <= 0) return;
    const heading = s.angle ?? 0;
    const span = sector ? s.arc ?? Math.PI : 2 * Math.PI;
    const length = lane ? s.length ?? 0 : 0;
    const flat = lane && s.flatEnds;
    const annulus = s.shape === 'shockwave' && s.innerRadius;
    const count = flat ? 4 : annulus ? 64 : sector ? 34 : 32;
    const elevation = s.elevation ?? .04;
    let left = Infinity, right = -Infinity, bottom = Infinity, top = -Infinity;
    for (let i = 0; i < count; i++) {
      const angle = flat ? heading + (i === 0 || i === 3 ? -1 : 1) * Math.PI / 2
        : lane ? heading - Math.PI / 2 + (i % 16) * Math.PI / 15 + (i >= 16 ? Math.PI : 0)
        : heading - span / 2 + (sector ? (i - 1) * span / 32 : i * span / 32);
      const reach = sector && i === 0 ? 0 : annulus && i >= 32 ? annulus : radius;
      const end = lane && i < (flat ? 2 : 16) ? length : 0;
      this.point.set(s.x + Math.cos(heading) * end + Math.cos(angle) * reach, elevation,
        s.z + Math.sin(heading) * end + Math.sin(angle) * reach).project(camera);
      const x = this.polygon[i * 2] = (this.point.x * .5 + .5) * this.width;
      left = Math.min(left, x);
      right = Math.max(right, x);
      const y = this.polygon[i * 2 + 1] = (this.point.y * .5 + .5) * this.height;
      bottom = Math.min(bottom, y);
      top = Math.max(top, y);
    }
    // A half-strength shoulder around the exact warning contour limits nearby bloom.
    this.point.set(s.x, elevation, s.z).project(camera);
    const originX = this.point.x;
    this.point.set(s.x + 1, elevation, s.z).project(camera);
    const shoulder = Math.abs(this.point.x - originX) * this.width * .5;
    const extent = DISTANCE_RANGE + shoulder;
    const x0 = Math.max(0, Math.floor(left - extent));
    const x1 = Math.min(this.width, Math.ceil(right + extent));
    if (x0 >= x1) return;
    const y0 = Math.max(0, Math.floor(bottom - extent));
    const y1 = Math.min(this.height, Math.ceil(top + extent));
    const crossings = this.crossings;
    for (let y = y0; y < y1; y++) {
      const row = y + .5;
      let crossingCount = 0;
      this.edgeDistanceSquared.fill(extent ** 2, x0, x1);
      // Two closed loops share the even-odd fill. Never erase another
      // warning crossing the safe core, or join the loops with a seam.
      for (let i = 0, j = annulus ? 31 : count - 1; i < count; j = i++) {
        if (i === 32 && annulus) j = 63;
        const ax = this.polygon[j * 2], ay = this.polygon[j * 2 + 1];
        const bx = this.polygon[i * 2], by = this.polygon[i * 2 + 1];
        const dx = bx - ax, dy = by - ay;
        if ((ay > row) !== (by > row)) {
          // Usually a pair. Keep the intersections ordered as they arrive
          // so even a wide cone needs no scratch array or per-row sort.
          const x = ax + (row - ay) * dx / dy;
          let k = crossingCount++;
          while (k > 0 && crossings[k - 1] > x) {
            crossings[k] = crossings[k - 1];
            k--;
          }
          crossings[k] = x;
        }
        if (row < Math.min(ay, by) - extent || row > Math.max(ay, by) + extent) continue;
        const start = Math.max(x0, Math.floor(Math.min(ax, bx) - extent));
        const end = Math.min(x1, Math.ceil(Math.max(ax, bx) + extent));
        const inverseLengthSquared = 1 / Math.max(1e-6, dx * dx + dy * dy);
        const ry = row - ay;
        for (let x = start; x < end; x++) {
          const rx = x + .5 - ax;
          const t = Math.max(0, Math.min(1, (rx * dx + ry * dy) * inverseLengthSquared));
          const distanceSquared = (rx - t * dx) ** 2 + (ry - t * dy) ** 2;
          this.edgeDistanceSquared[x] = Math.min(this.edgeDistanceSquared[x], distanceSquared);
        }
      }
      let crossing = 0;
      for (let x = x0; x < x1; x++) {
        while (crossing < crossingCount && crossings[crossing] <= x + .5) crossing++;
        const distance = Math.sqrt(this.edgeDistanceSquared[x]);
        const signed = crossing % 2 ? distance : -distance;
        this.writeDistance(x, y, Math.max(signed, Math.min(.01, signed + shoulder)));
      }
    }
  }

  intersectsDanger(left: number, top: number, right: number, bottom: number): boolean {
    if (!this.hasDanger) return false;
    for (let y = Math.max(0, Math.floor((1-bottom)*this.height)-1); y <= Math.min(this.height-1, Math.ceil((1-top)*this.height)+1); y++) {
      for (let x = Math.max(0, Math.floor(left*this.width)-1); x <= Math.min(this.width-1, Math.ceil(right*this.width)+1); x++) {
        if (this.pixels[y*this.width+x] >= 128) return true;
      }
    }
    return false;
  }

  clear(): void {
    if(!this.hasMask)return;
    this.hasMask=false;
    this.hasDanger=false;
    this.pixels.fill(0);
    this.texture.needsUpdate=true;
  }
  dispose(): void { if (this.disposed) return; this.disposed = true; this.texture.dispose(); }
}
