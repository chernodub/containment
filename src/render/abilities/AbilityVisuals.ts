import * as T from 'three';
import { advanceCastPulse, clearCastPulses, startCastPulse } from '../lighting/CastPulse';
import { ABILITY_CATALOG, ABILITY_SLOTS } from '../../game/abilities/catalog';
import { PlacementPreview, type PlacementPreviewState } from './PlacementPreview';
import { AbilityPriorityMask, bindPriorityMask, type HostilePrioritySource } from './PriorityMask';
import type { AbilitiesSnapshot, AbilityEvent, RigId } from '../../game/abilities/contract';
import type { DepthGame } from '../../DepthGame';
import type { GraphicsOptions } from '../graphicsOptions';
import type { GraphicsTier } from '../FrameBudget';
import { createBreacherPresentation } from './breacher';
import { createCryoPresentation } from './cryo';
import { createPyroPresentation } from './pyro';
import { createArcPresentation } from './arc';
import { createSystemPresentation } from './system';
import { ElementKit, type AbilityServices } from './ElementKit';
import type { AbilityFrame, AbilityPresentation, PresentationFactory } from './types';
import { UNIT } from './types';
import type { VfxEngine } from '../vfx/core/VfxEngine';
import type { VfxPaletteId } from '../vfx/core/VfxPalette';
import { StampKind, StampOrient } from '../vfx/core/VfxStampPool';
import { ParticleKind } from '../vfx/core/VfxParticlePool';
import { DECK_Y_BURST } from '../vfx/core/VfxMotion';
import { drawOrdnanceGravityGrenade } from '../vfx/ordnanceFx';

function rigToPalette(rig: RigId): VfxPaletteId {
  switch (rig) {
    case 'cryo': return 'cryo';
    case 'pyro': return 'pyro';
    case 'arc': return 'arc';
    default: return 'breacher';
  }
}

/**
 * Clean-slate owner for ability routing, priority mask, placement preview, and VfxEngine binding.
 * Zero legacy AbilityGeometry / FriendlyBoundary / EffectAtlas / FlagshipFx code remains.
 */
export class AbilityVisuals {
  readonly root = new T.Group();
  readonly kit: ElementKit;
  readonly priorityMask = new AbilityPriorityMask();
  readonly placementPreview: PlacementPreview;

  private prioritySource?: HostilePrioritySource;
  private registry = new Map<RigId, AbilityPresentation>();
  private system?: AbilityPresentation;
  private frame: AbilityFrame = { snapshot: undefined, dt: 0, visible: true };
  private readonly active = new Set<RigId>();
  private dead = false;
  private wasVisible = true;
  private lastMarineX = 0;
  private lastMarineZ = 0;
  private hasLastMarine = false;

  constructor(scene: T.Object3D) {
    this.root.name = 'ability-visuals';
    scene.add(this.root);
    this.kit = new ElementKit(this.root);
    this.placementPreview = new PlacementPreview(this.root);
    this.register('breacher', createBreacherPresentation);
    this.register('cryo', createCryoPresentation);
    this.register('pyro', createPyroPresentation);
    this.register('arc', createArcPresentation);
    this.registerSystem(createSystemPresentation);
    this.root.traverse(node => {
      if (!(node instanceof T.Mesh)) return;
      const materials = Array.isArray(node.material) ? node.material : [node.material];
      for (const material of materials) {
        if (material instanceof T.ShaderMaterial) {
          bindPriorityMask(material, this.priorityMask.texture, true, 1);
        }
      }
    });
  }

  setVfxEngine(vfx: VfxEngine): void {
    this.kit.setVfxEngine(vfx);
  }

  setPlacementPreview(value: PlacementPreviewState | null): void {
    this.placementPreview.set(value);
  }

  setHostilePrioritySource(source: unknown): void {
    this.prioritySource = source as HostilePrioritySource;
  }

  prepare(): Promise<void> {
    return this.kit.prepare();
  }

  /** Retained no-op: legacy soft-depth sprite batches have been purged. */
  setSoftDepth(_texture: T.Texture | null, _near = 0.1, _far = 100, _perspective = true): void {}

  register(rig: RigId, factory: PresentationFactory): void {
    this.registry.get(rig)?.dispose();
    this.registry.set(rig, factory(this.kit));
  }

  registerSystem(factory: PresentationFactory): void {
    this.system?.dispose();
    this.system = factory(this.kit);
  }

  bind(services: AbilityServices): void {
    this.kit.bind(services);
  }

  setOptions(options: GraphicsOptions, tier: GraphicsTier, reducedMotion: boolean): void {
    this.kit.setOptions(options, tier, reducedMotion);
  }

  event(event: AbilityEvent, x: number, y: number): void {
    if (this.dead || !Number.isFinite(x) || !Number.isFinite(y)) return;
    startCastPulse(event, x, y, this.kit.flashIntensity);
    if (event.ability === 'evade') {
      const tx = (event.targetX ?? x + Math.cos(event.angle ?? 0) * 140) / UNIT;
      const tz = (event.targetY ?? y + Math.sin(event.angle ?? 0) * 140) / UNIT;
      const wx = x / UNIT, wz = y / UNIT;
      const vfx = this.kit.vfx;
      vfx?.emitDash(wx, wz, tx, tz, rigToPalette(event.rig));
      if (vfx && event.augment === 'impact-thruster') {
        const r = Math.max(1.8, (event.radius ?? 110) / UNIT);
        vfx.stamps.spawn({ kind: StampKind.ShockRing, palette: 'breacher', x: wx, y: DECK_Y_BURST, z: wz, scale0: 0.6, scale1: r * 1.45, life: 0.24, orient: StampOrient.Deck, hdr: 1.32 });
      } else if (vfx && event.augment === 'gravity-anchor') {
        drawOrdnanceGravityGrenade(vfx, wx, wz, Math.max(2.4, (event.radius ?? 160) / UNIT), this.kit.time, this.kit.services?.distortion?.implode?.bind(this.kit.services.distortion));
      } else if (vfx && event.augment === 'blitz-reset') {
        vfx.stamps.spawn({ kind: StampKind.ShockRing, palette: 'logistics', x: wx, y: DECK_Y_BURST, z: wz, scale0: 0.45, scale1: 2.0, life: 0.22, orient: StampOrient.Deck, hdr: 1.34 });
        const count = this.kit.low ? 3 : 6;
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2;
          vfx.particles.spawn({ kind: ParticleKind.SpeedLine, palette: 'logistics', x: wx, y: 0.65, z: wz, vx: Math.cos(a) * 9, vy: 0.4, vz: Math.sin(a) * 9, size: 0.1, life: 0.16, stretch: 3.4, hdr: 1.34 });
        }
      }
    } else {
      this.kit.contact(event, x, y);
      this.registry.get(event.rig)?.event(event, x, y);
    }
    this.system?.event(event, x, y);
  }

  private includeAbility(id: keyof typeof ABILITY_CATALOG): void {
    const definition = ABILITY_CATALOG[id];
    if (!definition.neutral) this.active.add(definition.rig);
  }

  update(
    snapshot: AbilitiesSnapshot | undefined,
    dt: number,
    visible = true,
    game?: DepthGame,
    marine?: T.Object3D,
    camera?: T.Camera,
    marineBody?: T.Object3D,
  ): void {
    if (this.dead) return;
    if (camera) this.kit.setView(camera);
    if (game && (game.status === 'dead' || game.status === 'complete' || game.status === 'menu')) visible = false;
    if (!visible && this.wasVisible) this.clear();
    this.wasVisible = visible;
    this.active.clear();
    if (visible) {
      for (const slot of ABILITY_SLOTS) {
        const division = snapshot?.slots?.[slot]?.division;
        if (division) this.active.add(division);
      }
      if (snapshot) {
        for (const zone of snapshot.zones) if (zone.remainingMs > 0) this.includeAbility(zone.ability);
        for (const deployable of snapshot.deployables) if (deployable.remainingMs > 0) this.includeAbility(deployable.ability);
        for (const link of snapshot.links ?? []) this.includeAbility(link.ability);
      }
      for (const [division, presentation] of this.registry) {
        if (!this.active.has(division) && presentation.hasLiveEffects?.()) this.active.add(division);
      }
      if (game?.reflection) this.active.add('arc');
      if (game) {
        this.lastMarineX = game.player.x / UNIT;
        this.lastMarineZ = game.player.y / UNIT;
        this.hasLastMarine = true;
      }
    }
    void this.lastMarineX;
    void this.lastMarineZ;
    void this.hasLastMarine;
    dt = visible && Number.isFinite(dt) ? Math.max(0, dt) : 0;
    advanceCastPulse(dt);
    this.kit.begin(dt);
    const f = this.frame;
    f.snapshot = snapshot;
    f.dt = dt;
    f.visible = visible;
    f.game = game;
    f.marine = marine;
    f.marineBody = marineBody;
    for (const [division, presentation] of this.registry) {
      if (this.active.has(division)) presentation.update(f);
    }
    this.system?.update(f);
    this.placementPreview.update(this.kit.time, this.kit.reducedMotion, visible);
    this.kit.end();
  }

  updatePriority(camera: T.Camera): void {
    this.priorityMask.update(this.wasVisible ? this.frame.game : undefined, camera, this.prioritySource);
  }

  clear(): void {
    clearCastPulses();
    this.placementPreview?.clear();
    this.priorityMask?.clear();
    this.kit?.clear();
    for (const p of this.registry.values()) p.clear();
    this.system?.clear();
    this.hasLastMarine = false;
  }

  dispose(): void {
    if (this.dead) return;
    this.dead = true;
    for (const p of this.registry.values()) p.dispose();
    this.system?.dispose();
    this.placementPreview.dispose();
    this.kit.dispose();
    this.priorityMask.dispose();
    this.root.removeFromParent();
  }
}
