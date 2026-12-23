import * as T from 'three';
import { emitCastPulse } from '../../lighting/CastPulse';
import { VFX_PALETTE, type VfxPaletteId } from './VfxPalette';
import { DECK_Y_BURST, hash1 } from './VfxMotion';
import { VfxStampPool, StampKind, StampOrient } from './VfxStampPool';
import { VfxRibbonPool, RibbonOrient } from './VfxRibbonPool';
import { VfxParticlePool, ParticleKind } from './VfxParticlePool';
import { VfxMeshPool } from './VfxMeshPool';

export interface VfxFeedback {
  flash?: (event: { position: T.Vector3; color: number; intensity: number; radius: number; duration: number; priority: number }) => void;
  shockwave?: (event: { position: T.Vector3; radius: number; strength: number; duration: number }) => void;
  heat?: (event: { position: T.Vector3; radius: number; strength: number; duration: number }) => void;
  implode?: (event: { position: T.Vector3; radius: number; strength: number; duration: number }) => void;
  bounce?: (event: { position: T.Vector3; radius: number; color: number; strength: number; duration: number }) => void;
}

/**
 * Clean-Slate Graphic-Kinetic Inked Pipeline (GKIP) VFX Engine.
 * ONE owner for all world/combat/ability VFX:
 *   - 1 instanced draw call for 14 analytical SDF stamps
 *   - 1 instanced draw call for animated UV-travel ribbons
 *   - 1 instanced draw call for 8 ballistic SDF particles
 *   - 1 unified cel-shaded 3D solid shader across 11 solid kinds
 * ZERO legacy flipbooks, ZERO soft Gaussian glow, ZERO FBM noise shells.
 */
export class VfxEngine {
  readonly root = new T.Group();
  readonly stamps: VfxStampPool;
  readonly ribbons: VfxRibbonPool;
  readonly particles: VfxParticlePool;
  readonly meshes: VfxMeshPool;

  private low = false;
  private reducedMotion = false;
  private flashScale = 1;
  private feedback: VfxFeedback = {};
  private camera?: T.Camera;
  private disposed = false;
  private readonly tmpPos = new T.Vector3();
  private emitSeed = 1;

  constructor(parent: T.Object3D, emptyPriorityTexture: T.Texture) {
    this.root.name = 'vfx-gkip-engine';
    parent.add(this.root);
    this.stamps = new VfxStampPool(this.root, emptyPriorityTexture);
    this.ribbons = new VfxRibbonPool(this.root, emptyPriorityTexture);
    this.particles = new VfxParticlePool(this.root, emptyPriorityTexture);
    this.meshes = new VfxMeshPool(this.root, emptyPriorityTexture);
  }

  get warmupMeshes(): T.InstancedMesh[] {
    return [
      this.stamps.mesh,
      this.ribbons.mesh,
      this.particles.mesh,
      ...this.meshes.warmupMeshes,
    ];
  }

  get counts() {
    return {
      stamps: this.stamps.activeCount,
      ribbons: this.ribbons.activeCount,
      particles: this.particles.activeCount,
      meshes: this.meshes.activeCount,
    };
  }

  get isLow(): boolean { return this.low; }
  get isReducedMotion(): boolean { return this.reducedMotion; }
  get currentFlashScale(): number { return this.flashScale; }

  prepare(): Promise<void> {
    return this.meshes.prepare();
  }

  warm(): () => void {
    const rStamps = this.stamps.warm();
    const rRibbons = this.ribbons.warm();
    const rParticles = this.particles.warm();
    const rMeshes = this.meshes.warm();
    return () => {
      rMeshes();
      rParticles();
      rRibbons();
      rStamps();
    };
  }

  setOptions(low: boolean, reducedMotion: boolean, flashScale: number): void {
    this.low = low;
    this.reducedMotion = reducedMotion;
    this.flashScale = Math.max(0, Math.min(1, flashScale));
    this.stamps.setOptions(low, reducedMotion, this.flashScale);
    this.ribbons.setOptions(low, reducedMotion, this.flashScale);
    this.particles.setOptions(low, reducedMotion, this.flashScale);
    this.meshes.setOptions(low, reducedMotion, this.flashScale);
  }

  setPriorityTexture(texture: T.Texture, sample = true): void {
    for (const mat of [this.stamps.material, this.ribbons.material, this.particles.material, this.meshes.material]) {
      if (mat.uniforms.abilityPriorityMap) {
        mat.uniforms.abilityPriorityMap.value = texture;
        mat.uniforms.diagnosticPrioritySampling.value = sample;
      }
    }
  }

  setFeedback(fb: VfxFeedback): void {
    this.feedback = fb;
  }

  setCamera(camera: T.Camera): void {
    this.camera = camera;
  }

  update(dt: number, camera?: T.Camera): void {
    if (this.disposed) return;
    if (camera) this.camera = camera;
    const step = Number.isFinite(dt) ? Math.max(0, Math.min(0.1, dt)) : 0;
    this.stamps.update(step, this.camera);
    this.ribbons.update(step, this.camera);
    this.particles.update(step, this.camera);
    this.meshes.update(step);
  }

  // ─────────────────────────────────────────────────────────────────────
  // PR 1 Starter Core Combat Emitters (4-beat 60fps graphic-kinetic motion)
  // ─────────────────────────────────────────────────────────────────────

  /**
   * 3-pronged directional MuzzleFlare + tumbling ShellCasing + muzzle LightPool flash.
   */
  emitMuzzle(
    x: number, y: number, z: number,
    angle: number,
    palette: VfxPaletteId = 'ballistic',
    power = 1,
    ejectShell = true,
    lightIntensity = 12,
  ): void {
    if (this.disposed) return;
    const fx = Math.cos(angle), fz = Math.sin(angle);
    const rx = -fz, rz = fx;
    const seed = hash1(this.emitSeed++);

    // Primary 3-pronged muzzle flare aligned along shot vector (crisp 3-frame hit!)
    this.stamps.spawn({
      kind: StampKind.MuzzleFlare,
      palette,
      x: x + fx * (0.34 * power),
      y,
      z: z + fz * (0.34 * power),
      scale0: 0.92 * power,
      scale1: 1.24 * power,
      aspect: 1.38,
      rotation: -angle,
      life: 0.085,
      orient: StampOrient.Deck,
      erodeStart: 0.25,
      inkWidth: 0.095,
      seed,
      hdr: 1.22,
    });

    // Cross-plane upright muzzle star flash so top-down + angled camera both catch the kick
    this.stamps.spawn({
      kind: StampKind.ImpactStar,
      palette,
      x: x + fx * 0.14,
      y,
      z: z + fz * 0.14,
      scale0: 0.56 * power,
      scale1: 0.72 * power,
      rotation: seed * Math.PI,
      life: 0.065,
      orient: StampOrient.Billboard,
      erodeStart: 0.2,
      inkWidth: 0.08,
      seed,
      hdr: 1.28,
    });

    // Forward muzzle sparks
    const sparkCount = this.low ? 2 : Math.round(3 + power * 2);
    for (let i = 0; i < sparkCount; i++) {
      const s = hash1(this.emitSeed++);
      const spread = (s - 0.5) * 0.65;
      const spd = (5.5 + hash1(this.emitSeed++) * 6.5) * power;
      const sa = angle + spread;
      this.particles.spawn({
        kind: ParticleKind.Spark,
        palette,
        x: x + fx * 0.18,
        y,
        z: z + fz * 0.18,
        vx: Math.cos(sa) * spd,
        vy: 0.4 + hash1(this.emitSeed++) * 1.4,
        vz: Math.sin(sa) * spd,
        size: 0.06 + s * 0.035,
        life: 0.09 + s * 0.08,
        gravity: 4.5,
        drag: 3.4,
        stretch: 2.2,
        hdr: 1.25,
      });
    }

    // Tumbling brass shell casing ejected to the right with real deck bounce
    if (ejectShell) {
      const s = hash1(this.emitSeed++);
      this.particles.spawn({
        kind: ParticleKind.ShellCasing,
        palette: 'breacher',
        x: x - fx * 0.35 + rx * 0.14,
        y: y + 0.04,
        z: z - fz * 0.35 + rz * 0.14,
        vx: rx * (2.2 + s * 1.1) - fx * 0.6,
        vy: 2.3 + s * 0.9,
        vz: rz * (2.2 + s * 1.1) - fz * 0.6,
        size: 0.062 * Math.max(0.8, Math.min(1.25, power)),
        life: 0.68,
        gravity: 11.5,
        drag: 0.8,
        bounce: 0.42,
        spin: 18 * (s > 0.5 ? 1 : -1),
        stretch: 1.8,
        hdr: 1.0,
      });
    }

    // Muzzle light flash
    if (lightIntensity > 0) {
      this.feedback.flash?.({
        position: this.tmpPos.set(x + fx * 0.28, y, z + fz * 0.28),
        color: VFX_PALETTE[palette].lightHex,
        intensity: lightIntensity * this.flashScale,
        radius: 3.2 * power,
        duration: 0.075,
        priority: 3,
      });
    }
  }

  /** Crisp ink-rimmed zipping VfxRibbonPool projectile dart. */
  emitTracer(
    x0: number, y0: number, z0: number,
    x1: number, y1: number, z1: number,
    palette: VfxPaletteId = 'ballistic',
    width = 0.095,
    life = 0.09,
  ): void {
    if (this.disposed) return;
    this.ribbons.tracer(x0, y0, z0, x1, y1, z1, palette, width, life, 1.32);
  }

  /**
   * 2-frame blazing ImpactStar (4.8 HDR core on High) + radial SpeedLines +
   * directional bouncing Sparks + CastPulse bounce + crisp comic SmokePuff on heavy hits.
   */
  emitImpact(
    x: number, y: number, z: number,
    angle: number,
    palette: VfxPaletteId = 'ballistic',
    heavy = false,
    withSmoke = heavy,
  ): void {
    if (this.disposed) return;
    const scale = heavy ? 1.45 : 0.92;
    const seed = hash1(this.emitSeed++);
    const back = angle + Math.PI;

    // 2-frame blazing kinetic ImpactStar
    this.stamps.spawn({
      kind: StampKind.ImpactStar,
      palette,
      x, y, z,
      scale0: 0.62 * scale,
      scale1: 1.38 * scale,
      overshoot: 1.32,
      rotation: seed * Math.PI,
      life: heavy ? 0.145 : 0.095,
      erodeStart: 0.28,
      inkWidth: 0.09,
      seed,
      hdr: this.low ? 1.0 : 1.15,
    });

    // Crisp deck ShockRing on heavy impacts
    if (heavy) {
      this.stamps.spawn({
        kind: StampKind.ShockRing,
        palette,
        x, y: DECK_Y_BURST, z,
        scale0: 0.45,
        scale1: 2.15,
        life: 0.22,
        orient: StampOrient.Deck,
        erodeStart: 0.35,
        inkWidth: 0.075,
        seed,
        hdr: 1.1,
      });
    }

    // Radial kinetic SpeedLines whipping outward
    const lineCount = this.low ? 2 : heavy ? 6 : 3;
    for (let i = 0; i < lineCount; i++) {
      const s = hash1(this.emitSeed++);
      const a = back + (i - (lineCount - 1) * 0.5) * (heavy ? 0.85 : 0.72) + (s - 0.5) * 0.28;
      const spd = (heavy ? 9.5 : 7.0) + s * 4.5;
      this.particles.spawn({
        kind: ParticleKind.SpeedLine,
        palette,
        x, y, z,
        vx: Math.cos(a) * spd,
        vy: (s - 0.25) * 2.2,
        vz: Math.sin(a) * spd,
        size: (heavy ? 0.11 : 0.078),
        life: heavy ? 0.16 : 0.11,
        drag: 5.5,
        stretch: 3.4,
        hdr: 1.25,
      });
    }

    // Directional bouncing sparks with real deck physics
    const sparkCount = this.low ? 3 : heavy ? 10 : 5;
    for (let i = 0; i < sparkCount; i++) {
      const s1 = hash1(this.emitSeed++), s2 = hash1(this.emitSeed++);
      const a = back + (s1 - 0.5) * (heavy ? 3.2 : 1.75);
      const spd = (heavy ? 4.8 : 3.2) + s2 * 5.2;
      this.particles.spawn({
        kind: ParticleKind.Spark,
        palette,
        x, y, z,
        vx: Math.cos(a) * spd,
        vy: 1.8 + s2 * 3.6,
        vz: Math.sin(a) * spd,
        size: 0.068 + s1 * 0.042,
        life: 0.24 + s2 * 0.22,
        gravity: 12.5,
        drag: 1.4,
        bounce: 0.44,
        stretch: 2.3,
        hdr: 1.18,
      });
    }

    // Stylized scalloped comic SmokePuff eroding cleanly on heavy hits
    if (withSmoke) {
      const puffs = this.low ? 1 : 2;
      for (let i = 0; i < puffs; i++) {
        const s = hash1(this.emitSeed++);
        this.stamps.spawn({
          kind: StampKind.SmokePuff,
          palette: 'smoke',
          x: x + (s - 0.5) * 0.45,
          y: y + 0.1 + i * 0.16,
          z: z + (hash1(this.emitSeed++) - 0.5) * 0.45,
          scale0: 0.55 * scale,
          scale1: 1.22 * scale,
          vy: 0.9 + s * 0.6,
          life: 0.36 + s * 0.14,
          erodeStart: 0.22,
          inkWidth: 0.08,
          seed: s,
          hdr: 0.95,
          delay: i * 0.035,
        });
      }
    }

    // Analytical CastPulse bounce light + dynamic flash
    emitCastPulse(
      x, z,
      heavy ? 3.8 : 2.1,
      VFX_PALETTE[palette].lightHex,
      (heavy ? 0.65 : 0.32) * this.flashScale,
      heavy ? 0.24 : 0.14,
      this.low,
    );
    this.feedback.flash?.({
      position: this.tmpPos.set(x, y, z),
      color: VFX_PALETTE[palette].lightHex,
      intensity: (heavy ? 10 : 5) * this.flashScale,
      radius: heavy ? 4.4 : 2.6,
      duration: heavy ? 0.14 : 0.09,
      priority: heavy ? 2 : 1,
    });
  }

  /**
   * Directional ShockCrescent launch burst + twin tapered slipstream VfxRibbonPool trails + trailing sparks.
   */
  emitDash(
    x0: number, z0: number,
    x1: number, z1: number,
    palette: VfxPaletteId = 'cryo',
  ): void {
    if (this.disposed) return;
    const dx = x1 - x0, dz = z1 - z0;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.08) return;
    const angle = Math.atan2(dz, dx);
    const fx = dx / dist, fz = dz / dist;
    const rx = -fz, rz = fx;
    const seed = hash1(this.emitSeed++);

    // Directional ShockCrescent burst at launch point
    this.stamps.spawn({
      kind: StampKind.ShockCrescent,
      palette,
      x: x0 + fx * 0.25,
      y: DECK_Y_BURST,
      z: z0 + fz * 0.25,
      scale0: 0.95,
      scale1: 1.88,
      overshoot: 1.24,
      rotation: -angle,
      life: 0.24,
      orient: StampOrient.Deck,
      erodeStart: 0.26,
      inkWidth: 0.085,
      seed,
      hdr: 1.18,
    });

    // Twin tapered slipstream ribbons zipping from launch -> landing
    for (const side of [-1, 1]) {
      const off = side * 0.42;
      const sx0 = x0 + rx * off, sz0 = z0 + rz * off;
      const sx1 = x1 + rx * (off * 0.55), sz1 = z1 + rz * (off * 0.55);
      const cx = (sx0 + sx1) * 0.5 + rx * side * 0.24;
      const cz = (sz0 + sz1) * 0.5 + rz * side * 0.24;
      this.ribbons.bezierWhip(
        sx0, 0.58, sz0,
        cx, 0.64, cz,
        sx1, 0.54, sz1,
        palette,
        0.24, 0.08,
        0.28,
        7,
        1.22,
        RibbonOrient.CameraFacing,
      );
    }

    // Center ground rush line
    this.ribbons.segment({
      palette,
      x0, y0: DECK_Y_BURST + 0.01, z0,
      x1, y1: DECK_Y_BURST + 0.01, z1,
      w0: 0.28, w1: 0.10,
      u0: 0, u1: 1,
      life: 0.22,
      orient: RibbonOrient.DeckAligned,
      headDurationFrac: 0.2,
      tailStartFrac: 0.16,
      capStart: true,
      capEnd: true,
      inkWidth: 0.18,
      hdr: 1.05,
    });

    // Trailing speed-lines & sparks along slipstream
    const sparks = this.low ? 3 : 8;
    for (let i = 0; i < sparks; i++) {
      const t = i / Math.max(1, sparks - 1);
      const s = hash1(this.emitSeed++);
      const side = (i % 2 === 0 ? 1 : -1) * (0.28 + s * 0.34);
      this.particles.spawn({
        kind: i % 2 === 0 ? ParticleKind.SpeedLine : ParticleKind.Spark,
        palette,
        x: x0 + dx * t + rx * side,
        y: 0.28 + s * 0.55,
        z: z0 + dz * t + rz * side,
        vx: -fx * (2.6 + s * 2.8) + rx * side * 1.4,
        vy: 0.6 + s * 1.1,
        vz: -fz * (2.6 + s * 2.8) + rz * side * 1.4,
        size: 0.095 + s * 0.04,
        life: 0.20 + s * 0.12,
        drag: 3.6,
        stretch: 2.8,
        hdr: 1.15,
      });
    }

    emitCastPulse(x0, z0, 3.2, VFX_PALETTE[palette].lightHex, 0.45 * this.flashScale, 0.20, this.low);
  }

  clear(): void {
    this.stamps.clear();
    this.ribbons.clear();
    this.particles.clear();
    this.meshes.clear();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stamps.dispose();
    this.ribbons.dispose();
    this.particles.dispose();
    this.meshes.dispose();
    this.root.removeFromParent();
  }
}
