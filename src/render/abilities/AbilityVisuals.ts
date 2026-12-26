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
  /** Static field buffers need one real draw alongside the effect pools. */
  readonly warmupMeshes: T.Mesh[] = [];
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
      this.warmupMeshes.push(node);
      const materials = Array.isArray(node.material) ? node.material : [node.material];
      for (const material of materials) {
        if (material instanceof T.ShaderMaterial) {
          // Weather, placement and time fields pass behind both teams.
          // Enemy contact sparks live in the separate VfxEngine pools.
          bindPriorityMask(material, this.priorityMask.texture);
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
      // The confirmed dash owns the streak. Denials, charge refunds,
      // and the unrelated augments already have their own feedback.
      if (event.phase === 'dash-start' && event.targetX !== undefined && event.targetY !== undefined) {
        this.kit.vfx?.emitDash(x / UNIT, y / UNIT, event.targetX / UNIT, event.targetY / UNIT, rigToPalette(event.rig));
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
    this.kit.vfx?.casterVisibility.setRoom(visible ? game?.geometry : undefined);
    this.active.clear();
    if (visible) {
      for (const slot of ABILITY_SLOTS) {
        const division = snapshot?.slots?.[slot]?.division;
        if (division) this.active.add(division);
      }
      if (snapshot) {
        for (const zone of snapshot.zones) {
          if (zone.remainingMs <= 0) continue;
          this.includeAbility(zone.ability);
          if (zone.ability === 'whiteout' || zone.ability === 'meltdown') {
            this.kit.vfx?.casterVisibility.update(zone.x, zone.y, zone.radius);
          }
        }
        for (const deployable of snapshot.deployables) if (deployable.remainingMs > 0) this.includeAbility(deployable.ability);
        for (const link of snapshot.links ?? []) this.includeAbility(link.ability);
      }
      for (const [division, presentation] of this.registry) {
        if (!this.active.has(division) && presentation.hasLiveEffects?.()) this.active.add(division);
      }
      if (game?.reflection) this.active.add('arc');
    }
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
  }

  dispose(): void {
    if (this.dead) return;
    this.dead = true;
    for (const p of this.registry.values()) p.dispose();
    this.system?.dispose();
    this.placementPreview.dispose();
    this.kit.dispose();
    this.priorityMask.dispose();
    this.warmupMeshes.length = 0;
    this.root.removeFromParent();
  }
}
