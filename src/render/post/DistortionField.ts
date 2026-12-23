import { Camera, Vector3, Vector4 } from 'three';

export const DISTORTION_CAPACITY = 12;

export type DistortionMode = 0 | 1 | 2;

type DistortionSlot = {
  x: number; z: number; radius: number; strength: number;
  age: number; duration: number; mode: DistortionMode;
};

/** A bounded, allocation-free world-space effect pool, projected into the post buffer. */
export class DistortionField {
  readonly waves = Array.from({ length: DISTORTION_CAPACITY }, () => new Vector4());
  readonly shapes = Array.from({ length: DISTORTION_CAPACITY }, () => new Vector4());
  private readonly slots: DistortionSlot[] = Array.from({ length: DISTORTION_CAPACITY }, () => ({
    x: 0, z: 0, radius: 1, strength: 0, age: 0, duration: 0, mode: 0,
  }));
  private readonly center = new Vector3();
  private readonly edge = new Vector3();
  private enabled = true;

  /** Starts a ground-plane blast ring (mode 0). Strength is a UV offset, usually 0.006–0.014. */
  shockwave(x: number, z: number, radius = 3, strength = 0.009, duration = 0.45): void {
    this.spawn(x, z, radius, strength, duration, 0);
  }

  /** Starts a localized rising convection shimmer (mode 1). */
  heat(x: number, z: number, radius = 2, strength = 0.0045, duration = 0.9): void {
    this.spawn(x, z, radius, strength, duration, 1);
  }

  /** Starts an inward electromagnetic / cryo implosion pinch (mode 2). */
  implode(x: number, z: number, radius = 3, strength = 0.008, duration = 0.28): void {
    this.spawn(x, z, radius, strength, duration, 2);
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) this.clear();
  }

  get activeCount(): number {
    let count = 0;
    for (const slot of this.slots) if (slot.duration > slot.age) count++;
    return count;
  }

  /** Advances existing slots without allocating arrays or vectors. */
  update(dt: number, camera: Camera): void {
    const step = Number.isFinite(dt) ? Math.max(0, Math.min(dt, 0.1)) : 0;
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      const wave = this.waves[i];
      const shape = this.shapes[i];
      slot.age += step;
      if (slot.age >= slot.duration) { wave.set(0, 0, 0, 0); continue; }
      const progress = slot.age / slot.duration;
      const radius = slot.radius * (slot.mode === 1 ? 1 : slot.mode === 2 ? 1.0 - progress * 0.65 : 0.14 + progress * 0.86);
      this.center.set(slot.x, 0.18, slot.z).project(camera);
      this.edge.set(slot.x + radius, 0.18, slot.z).project(camera).sub(this.center);
      const rx = Math.max(Math.hypot(this.edge.x, this.edge.y) * 0.5, 0.0001);
      this.edge.set(slot.x, 0.18, slot.z + radius).project(camera).sub(this.center);
      const ry = Math.max(Math.hypot(this.edge.x, this.edge.y) * 0.5, 0.0001);
      wave.set(this.center.x * 0.5 + 0.5, this.center.y * 0.5 + 0.5, rx, ry);
      const env = slot.mode === 1
        ? Math.sin(progress * Math.PI)
        : Math.pow(1 - progress, 1.45) * Math.min(1, progress / 0.06);
      shape.set(slot.strength * env, progress, slot.mode, this.center.z <= 1 ? 1 : 0);
    }
  }

  clear(): void {
    for (let i = 0; i < this.slots.length; i++) {
      this.slots[i].duration = 0;
      this.slots[i].age = 0;
      this.waves[i].set(0, 0, 0, 0);
      this.shapes[i].set(0, 0, 0, 0);
    }
  }

  dispose(): void { this.clear(); }

  private spawn(x: number, z: number, radius: number, strength: number, duration: number, mode: DistortionMode): void {
    if (!this.enabled || !Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(radius)
      || !Number.isFinite(strength) || !Number.isFinite(duration) || radius <= 0 || duration <= 0) return;
    let index = 0;
    let oldest = -1;
    for (let i = 0; i < this.slots.length; i++) {
      const candidate = this.slots[i];
      if (candidate.age >= candidate.duration) { index = i; break; }
      const progress = candidate.age / candidate.duration;
      if (progress > oldest) { oldest = progress; index = i; }
    }
    const slot = this.slots[index];
    slot.x = x; slot.z = z; slot.radius = Math.min(radius, 32);
    slot.strength = Math.max(-0.025, Math.min(strength, 0.025));
    slot.age = 0; slot.duration = Math.min(duration, 30); slot.mode = mode;
  }
}

export const distortionFragment = /* glsl */ `
varying vec2 vUv;
uniform vec4 waves[12];
uniform vec4 shapes[12];
uniform float time;
void main() {
  vec2 offset = vec2(0.0);
  for (int i = 0; i < 12; i++) {
    vec4 wave = waves[i];
    vec4 shape = shapes[i];
    if (wave.z <= 0.0 || wave.w <= 0.0 || shape.w < 0.5) continue;
    vec2 delta = (vUv - wave.xy) / wave.zw;
    float distance = length(delta);
    // shape.z is a per-wave mode: 0 = double-lip shockwave, 1 = rising heat shimmer, 2 = implosion pinch.
    vec2 dir = delta / max(distance, 0.01);
    if (shape.z > 1.5) {
      float b1 = (distance - 1.0) * 12.5;
      offset -= dir * exp(-b1 * b1) * abs(shape.x);
    } else if (shape.z > 0.5) {
      if (distance >= 1.0) continue;
      vec2 heat = vec2(sin(delta.y * 15.0 + time * 9.0), cos(delta.x * 11.0 - time * 5.0));
      float envelope = 1.0 - smoothstep(0.28, 1.0, distance);
      offset += heat * envelope * 0.45 * shape.x;
    } else {
      float b1 = (distance - 1.0) * 12.5;
      float b2 = (distance - 0.84) * 16.0;
      offset += dir * (exp(-b1 * b1) - 0.38 * exp(-b2 * b2)) * shape.x;
    }
  }
  gl_FragColor = vec4(clamp(offset, -0.025, 0.025), 0.0, 1.0);
}`;
