import * as T from 'three';
import type { GraphicsOptions } from '../graphicsOptions';
import type { GraphicsTier } from '../FrameBudget';
import type { LightPool } from '../lighting/LightPool';
import type { DistortionField } from '../post/DistortionField';
import type { AbilityEvent, AbilityElement } from '../../game/abilities/contract';
import { UNIT } from './types';
import type { VfxEngine } from '../vfx/core/VfxEngine';
import { StampKind, StampOrient } from '../vfx/core/VfxStampPool';
import type { VfxPaletteId } from '../vfx/core/VfxPalette';
import { DECK_Y_ZONE } from '../vfx/core/VfxMotion';

export const ABILITY_VFX_LIMITS = Object.freeze({ particles: 768, rings: 64, beams: 64, decals: 32, instances: 2048 });

export interface StatusActor {
  readonly root: T.Object3D;
  readonly height: number;
  hit?(strength: number, direction: number): void;
  powerAccent?(element: AbilityElement, bearing: number): void;
  reactToElement?(element: 'kinetic' | 'ice' | 'fire', angle: number): void;
  elementContact?(element: AbilityElement): void;
}

export interface AbilityServices {
  statusActor?: (id: number) => StatusActor | undefined;
  lights: LightPool;
  distortion: DistortionField;
  camera: {
    addTrauma(n: number): void;
    punch(n: number, ms: number): void;
    kick(angle: number, n: number): void;
  };
  presentation?: {
    setFlameGrade?(x: number, z: number, radius: number): void;
    setAbilityPresentation(exposure: number, warm: number, cool: number): void;
  };
  emitCastBounce?: (x: number, z: number, radius: number, colorHex: number, strength: number, duration?: number) => void;
}

class StatusOwnership {
  private epoch = 1;
  private readonly marks = new WeakMap<T.Object3D, number>();
  reset(): void { this.epoch++; }
  mark(root: T.Object3D): void { this.marks.set(root, this.epoch); }
  has(root: T.Object3D): boolean { return this.marks.get(root) === this.epoch; }
}

function elementToPalette(element: AbilityElement): VfxPaletteId {
  switch (element) {
    case 'cryo': return 'cryo';
    case 'pyro': return 'pyro';
    case 'arc': return 'arc';
    default: return 'breacher';
  }
}

function hexToPalette(color: number): VfxPaletteId {
  const r = (color >> 16) & 255;
  const g = (color >> 8) & 255;
  const b = color & 255;
  if (b > r + 40 && g > r + 20) return 'cryo';
  if (b > g + 30 && r > g) return 'arc';
  if (g > r + 30 && b > r) return 'logistics';
  if (r > b + 60 && g > b + 20) return 'pyro';
  return 'breacher';
}

/**
 * Clean-slate AbilityKit (exported as `ElementKit`) backed 100% by `VfxEngine`.
 * Zero legacy atlases, zero EffectAtlas, zero InstanceBatch, zero FlagshipFx, zero ZoneMaterials.
 */
export class ElementKit {
  readonly root: T.Object3D;
  readonly statusOwners = new StatusOwnership();
  /** Retained compatibility field for DepthRenderer HUD viewport forwarding. */
  readonly ribbons = { hudViewport: new T.Vector4(-1, -1, 1, 1) };

  vfx?: VfxEngine;
  services?: AbilityServices;
  time = 0;
  low = false;
  reducedMotion = false;
  flashIntensity = 1;
  private camera?: T.Camera;

  constructor(root: T.Object3D) {
    this.root = root;
  }

  setVfxEngine(vfx: VfxEngine): void {
    this.vfx = vfx;
  }

  prepare(): Promise<void> {
    return Promise.resolve();
  }

  bind(services: AbilityServices): void {
    this.services = services;
  }

  setOptions(options: GraphicsOptions, tier: GraphicsTier, reducedMotion: boolean): void {
    this.low = tier === 'low';
    this.reducedMotion = reducedMotion;
    this.flashIntensity = Math.max(0, Math.min(1, options.flashIntensity ?? 1));
  }

  setView(camera: T.Camera): void {
    this.camera = camera;
    this.vfx?.setCamera(camera);
  }

  begin(dt: number): void {
    this.time += dt;
    this.statusOwners.reset();
    void this.camera;
  }

  end(): void {}

  hideFloorResidues(): void {}

  contact(event: AbilityEvent, x: number, y: number): void {
    if (!this.vfx) return;
    if (event.phase === 'impact' || event.phase === 'burst') {
      const pal = elementToPalette(event.element);
      this.vfx.emitImpact(x / UNIT, 0.65, y / UNIT, event.angle ?? 0, pal, event.phase === 'burst', false);
    }
  }

  /** Lightweight solid proxy draw for MarineTimeEcho compatibility. */
  draw(_kind: string, x: number, y: number, z: number, sx: number, sy: number, _sz: number, color: number, _opacity = 1, _yaw = 0, _tilt = 0): void {
    this.vfx?.stamps.spawn({
      kind: StampKind.ImpactStar,
      palette: hexToPalette(color),
      x, y, z,
      scale0: Math.max(sx, sy) * 0.55,
      scale1: Math.max(sx, sy) * 0.72,
      life: 0.08,
      erodeStart: 0.3,
    });
  }

  ribbon(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, color: number, width = 0.08, _opacity = 1, lightning = false): void {
    if (!this.vfx) return;
    const pal = hexToPalette(color);
    if (lightning) {
      this.vfx.ribbons.lightningBolt(x0, y0, z0, x1, y1, z1, pal, Math.max(0.08, width), 0.14, this.time * 13.7, 1);
    } else {
      this.vfx.ribbons.tracer(x0, y0, z0, x1, y1, z1, pal, Math.max(0.04, width), 0.09, 1.15);
    }
  }

  zoneRing(x: number, z: number, radius: number, palette: VfxPaletteId, life = 0.25): void {
    this.vfx?.stamps.spawn({
      kind: StampKind.TacticalZone,
      palette,
      x, y: DECK_Y_ZONE, z,
      scale0: radius * 1.9,
      scale1: radius * 2.0,
      life,
      orient: StampOrient.Deck,
      erodeStart: 0.45,
      inkWidth: 0.075,
    });
  }

  afterImage(x: number, z: number, angle: number, color: number, _alpha = 0.8, _life = 0.1): void {
    this.vfx?.stamps.spawn({
      kind: StampKind.ShockCrescent,
      palette: hexToPalette(color),
      x, y: DECK_Y_ZONE + 0.02, z,
      scale0: 0.8, scale1: 1.15,
      rotation: -angle, life: 0.12, orient: StampOrient.Deck,
    });
  }

  overclockContact(x: number, y: number, z: number, _height: number, angle: number): void {
    this.vfx?.emitImpact(x, y, z, angle, 'arc', false, false);
  }

  get counts() {
    const c = this.vfx?.counts ?? { stamps: 0, ribbons: 0, particles: 0, meshes: 0 };
    return {
      particles: c.particles,
      stamps: c.stamps,
      ribbons: c.ribbons,
      meshes: c.meshes,
    };
  }

  clear(): void {
    this.statusOwners.reset();
  }

  dispose(): void {
    this.statusOwners.reset();
  }
}
