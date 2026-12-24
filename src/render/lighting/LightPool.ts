import * as T from 'three';
import type { GraphicsTier } from '../FrameBudget';

export type LightRequest = Readonly<{
  x: number; y?: number; z: number; color: number; intensity?: number; distance?: number;
  duration?: number; priority?: number;
}>;
type Slot = {
  light: T.PointLight;
  age: number;
  duration: number;
  energy: number;
  targetEnergy: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  priority: number;
  attachment: string | number | null;
  serial: number;
};

/** One High shader topology; zero-energy slots are rejected before local shading. */
export const LIGHT_POOL_PREWARM_COUNTS = Object.freeze([9] as const);
const HALF_PREWARM_COUNTS = Object.freeze([4] as const);
const LOW_PREWARM_COUNTS = Object.freeze([2] as const);
const DISABLED_PREWARM_COUNTS = Object.freeze([0] as const);

/** Fixed resources and light counts keep combat from selecting new shader programs. */
export class LightPool {
  readonly root = new T.Group();
  readonly lights: readonly T.PointLight[];
  private readonly slots: Slot[];
  private readonly highPrewarmCounts: readonly number[];
  private budget = 9;
  private prewarmCount: number | null = null;
  private serial = 0;
  private intensityScale = 1;
  private disposed = false;
  constructor(tier: GraphicsTier = 'high', private readonly highBudget = 9) {
    this.root.name = 'dynamic-light-pool';
    this.highPrewarmCounts = highBudget === 9 ? LIGHT_POOL_PREWARM_COUNTS : Object.freeze([this.allowedBudget(highBudget)]);
    this.slots = Array.from({ length: 10 }, () => ({
      light: new T.PointLight(0xffffff, 0, 5, 2),
      age: 0, duration: 0, energy: 0, targetEnergy: 0,
      targetX: 0, targetY: 1.35, targetZ: 0,
      priority: -Infinity, attachment: null, serial: 0,
    }));
    this.lights = this.slots.map(slot => slot.light);
    this.root.add(...this.lights);
    this.setQuality(tier);
  }
  /** Quality selects the fixed visible count and the admission budget together. */
  setQuality(tier: GraphicsTier, enabled = true, halfPool = false) {
    this.budget = enabled ? tier === 'high' ? this.allowedBudget(halfPool ? Math.floor(this.highBudget / 2) : this.highBudget) : 2 : 0;
    for (let i = 0; i < this.slots.length; i++) {
      if (i >= this.budget) this.clear(this.slots[i]);
    }
    this.refreshVisibility();
  }
  get capacity() { return this.budget; }
  get prewarmCounts(): readonly number[] { return this.budget === 0 ? DISABLED_PREWARM_COUNTS : this.budget === 2 ? LOW_PREWARM_COUNTS : this.budget === 4 ? HALF_PREWARM_COUNTS : this.highPrewarmCounts; }
  /** Temporarily expose first-N slots for renderer prewarming; null restores the tier count. */
  setPrewarmCount(count: number | null) {
    this.prewarmCount = count === null ? null : Math.min(this.budget, this.allowedBudget(count));
    this.refreshVisibility();
  }
  private get intensityCap(): number {
    return this.budget <= 2 ? 12 : 22;
  }
  private envelope(slot: Slot): number {
    if (slot.duration <= 0 || slot.age >= slot.duration) return 0;
    const u = Math.max(0, Math.min(1, slot.age / slot.duration));
    // Smooth attack (0 -> 1.0 over first 22%) and gentle decay — zero 1-frame snap!
    if (u < 0.22) {
      const k = u / 0.22;
      return k * k * (3 - 2 * k);
    }
    return Math.pow(Math.max(0, 1 - (u - 0.22) / 0.78), 1.85);
  }
  /** Photosensitivity setting scales emitted energy without changing source lifetimes. */
  setIntensityScale(value: number) {
    this.intensityScale = Math.max(0, Math.min(1, value));
    const cap = this.intensityCap;
    for (const slot of this.slots) {
      const env = slot.attachment !== null ? Math.min(1, slot.age / Math.max(0.05, Math.min(0.14, slot.duration))) : this.envelope(slot);
      slot.light.intensity = Math.min(cap, slot.energy * env) * this.intensityScale;
    }
  }
  /** Lowest priority/oldest light is replaced; a weak flash never steals a stronger event. */
  flash(request: LightRequest, intensityIsScaled = false): T.PointLight | null {
    const slot = this.acquire(request.priority ?? 1);
    if (!slot) return null;
    this.configure(slot, request, intensityIsScaled, false);
    slot.attachment = null;
    return slot.light;
  }
  /** Refresh an attached source each frame with smooth position/energy slew, or call release to fade out. */
  attach(id: string | number, request: LightRequest): T.PointLight | null {
    let slot: Slot | undefined;
    for (let i = 0; i < this.budget; i++) if (this.slots[i].attachment === id) { slot = this.slots[i]; break; }
    const isReattach = !!slot;
    slot ??= this.acquire(request.priority ?? 1) ?? undefined;
    if (!slot) return null;
    this.configure(slot, request, false, isReattach);
    slot.attachment = id;
    return slot.light;
  }
  release(id: string | number, fade = .18) {
    for (const slot of this.slots) if (slot.attachment === id) {
      slot.attachment = null;
      slot.duration = Math.max(.05, fade);
      slot.age = slot.duration * 0.22; // start smoothly at release peak without re-attacking
      slot.energy = this.intensityScale > 0 ? slot.light.intensity / this.intensityScale : 0;
      slot.targetEnergy = slot.energy;
    }
  }
  update(dt: number) {
    const delta = Number.isFinite(dt) ? Math.max(0, dt) : 0;
    const cap = this.intensityCap;
    const slew = 1 - Math.exp(-delta * 12);
    for (let i = 0; i < this.budget; i++) {
      const slot = this.slots[i];
      if (slot.duration === 0) continue;
      slot.age += delta;
      if (slot.attachment !== null) {
        slot.energy += (slot.targetEnergy - slot.energy) * slew;
        slot.light.position.x += (slot.targetX - slot.light.position.x) * slew;
        slot.light.position.y += (slot.targetY - slot.light.position.y) * slew;
        slot.light.position.z += (slot.targetZ - slot.light.position.z) * slew;
      }
      if (slot.age >= slot.duration) { this.clear(slot); continue; }
      slot.light.intensity = Math.min(cap, slot.energy * this.envelope(slot)) * this.intensityScale;
    }
  }
  reset() { for (const slot of this.slots) this.clear(slot); }
  dispose() {
    if (this.disposed) return;
    this.disposed = true; this.reset(); this.root.removeFromParent(); this.root.clear();
  }
  private allowedBudget(value: number): number {
    return value >= 9 ? 9 : Number.isFinite(value) ? Math.max(0, Math.floor(value / 2) * 2) : 0;
  }
  private refreshVisibility() {
    const count = this.prewarmCount === null ? this.budget : Math.min(this.budget, this.prewarmCount);
    for (let i = 0; i < this.slots.length; i++) this.slots[i].light.visible = i < count;
  }
  private acquire(priority: number): Slot | null {
    if (this.disposed) return null;
    let selected: Slot | null = null;
    for (let i = 0; i < this.budget; i++) {
      const slot = this.slots[i];
      if (slot.duration === 0) return slot;
      if (!selected || slot.priority < selected.priority || slot.priority === selected.priority && slot.serial < selected.serial) selected = slot;
    }
    return selected && selected.priority <= priority ? selected : null;
  }
  private configure(slot: Slot, request: LightRequest, intensityIsScaled = false, isReattach = false) {
    const ty = request.y ?? 1.35;
    slot.targetX = request.x;
    slot.targetY = ty;
    slot.targetZ = request.z;
    slot.light.color.setHex(request.color);
    slot.light.distance = Math.max(.1, Math.min(16, request.distance ?? 6));
    const sourceEnergy = intensityIsScaled && this.intensityScale > 0
      ? (request.intensity ?? 8) / this.intensityScale
      : request.intensity ?? 8;
    const cap = this.intensityCap;
    const clampedEnergy = Math.max(0, Math.min(cap, sourceEnergy));
    slot.targetEnergy = clampedEnergy;
    slot.duration = Math.max(.08, Math.min(10, request.duration ?? .22));
    slot.priority = request.priority ?? 1;
    slot.serial = this.serial++;
    if (isReattach) {
      // Hold smoothly at the plateau while refreshed so continuous sources never blink!
      slot.age = Math.min(slot.age, slot.duration * 0.22);
    } else {
      slot.light.position.set(request.x, ty, request.z);
      slot.energy = clampedEnergy;
      slot.light.intensity = 0; // smooth ramp from 0 in update()
      slot.age = 0;
    }
  }
  private clear(slot: Slot) { slot.light.intensity = 0; slot.duration = 0; slot.age = 0; slot.energy = 0; slot.targetEnergy = 0; slot.priority = -Infinity; slot.attachment = null; }
}

