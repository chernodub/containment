import * as T from 'three';
import { emitCastPulse } from '../../lighting/CastPulse';
import { VFX_PALETTE, type VfxPaletteId } from './VfxPalette';
import { DECK_Y_BURST, DECK_Y_DECAL, hash1 } from './VfxMotion';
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
   * Distinct silhouettes for pistol / rifle / shotgun / plasma / rocket.
   */
  emitMuzzle(
    x: number, y: number, z: number,
    angle: number,
    palette: VfxPaletteId = 'ballistic',
    power = 1,
    ejectShell = true,
    lightIntensity = 12,
    weaponId?: 'pistol' | 'rifle' | 'shotgun' | 'plasma' | 'rocket',
  ): void {
    if (this.disposed) return;
    const fx = Math.cos(angle), fz = Math.sin(angle);
    const rx = -fz, rz = fx;
    const seed = hash1(this.emitSeed++);

    const isPistol = weaponId === 'pistol';
    const isShotgun = weaponId === 'shotgun';
    const isPlasma = weaponId === 'plasma' || palette === 'plasma';
    const isRocket = weaponId === 'rocket';

    const flareScale0 = isPistol ? 0.68 : isShotgun ? 1.38 : isRocket ? 1.48 : isPlasma ? 0.88 : 0.94 * power;
    const flareScale1 = isPistol ? 0.90 : isShotgun ? 1.85 : isRocket ? 1.98 : isPlasma ? 1.18 : 1.26 * power;
    const flareAspect = isPistol ? 1.42 : isShotgun ? 1.12 : isRocket ? 1.25 : isPlasma ? 1.55 : 1.38;
    const flareLife = isPistol ? 0.068 : isShotgun ? 0.115 : isRocket ? 0.135 : 0.085;

    // Primary directional muzzle flare aligned along shot vector (crisp 3-frame hit!)
    this.stamps.spawn({
      kind: isPlasma ? StampKind.ElectricBurst : StampKind.MuzzleFlare,
      palette,
      x: x + fx * (0.30 * Math.max(0.8, power)),
      y,
      z: z + fz * (0.30 * Math.max(0.8, power)),
      scale0: flareScale0,
      scale1: flareScale1,
      aspect: flareAspect,
      rotation: -angle,
      life: flareLife,
      orient: StampOrient.Deck,
      erodeStart: 0.25,
      inkWidth: isPlasma ? 0.075 : 0.088,
      seed,
      hdr: 1.24,
    });

    // Cross-plane upright muzzle star / diamond flash
    this.stamps.spawn({
      kind: StampKind.ImpactStar,
      palette,
      x: x + fx * 0.14,
      y,
      z: z + fz * 0.14,
      scale0: (isPistol ? 0.44 : isShotgun ? 0.88 : isPlasma ? 0.66 : 0.56) * Math.max(0.85, power * 0.85),
      scale1: (isPistol ? 0.58 : isShotgun ? 1.18 : isPlasma ? 0.92 : 0.74) * Math.max(0.85, power * 0.85),
      rotation: isPlasma ? 0 : seed * Math.PI,
      life: isPistol ? 0.052 : 0.072,
      orient: StampOrient.Billboard,
      erodeStart: 0.2,
      inkWidth: 0.075,
      seed: isPlasma ? 0.25 : seed,
      hdr: 1.32,
    });

    // Shotgun / rocket directional muzzle ShockCrescent kick
    if (isShotgun || isRocket) {
      this.stamps.spawn({
        kind: StampKind.ShockCrescent,
        palette,
        x: x + fx * 0.42,
        y,
        z: z + fz * 0.42,
        scale0: isRocket ? 0.85 : 0.72,
        scale1: isRocket ? 1.85 : 1.52,
        overshoot: 1.22,
        rotation: -angle,
        life: 0.15,
        orient: StampOrient.Deck,
        erodeStart: 0.26,
        inkWidth: 0.075,
        seed,
        hdr: 1.18,
      });
    }

    // Light comic SmokePuff ONLY on shotgun blasts & rocket launch (zero lingering circles on pistol/rifle/plasma!)
    if ((isShotgun || isRocket) && !this.low) {
      this.stamps.spawn({
        kind: StampKind.SmokePuff,
        palette: 'smoke',
        x: x + fx * (isRocket ? -0.35 : 0.55),
        y: y + 0.06,
        z: z + fz * (isRocket ? -0.35 : 0.55),
        vx: fx * (isRocket ? -1.8 : 1.6),
        vy: 0.65,
        vz: fz * (isRocket ? -1.8 : 1.6),
        scale0: isRocket ? 0.65 : 0.46,
        scale1: isRocket ? 1.35 : 0.96,
        life: 0.26,
        erodeStart: 0.34,
        inkWidth: 0.06,
        seed,
        hdr: 0.95,
      });
    }

    // Forward muzzle sparks / plasma glints
    const sparkCount = this.low
      ? (isShotgun ? 4 : 2)
      : isPistol ? 3 : isShotgun ? 10 : isRocket ? 6 : isPlasma ? 4 : Math.round(4 + power);
    for (let i = 0; i < sparkCount; i++) {
      const s = hash1(this.emitSeed++);
      const spread = (s - 0.5) * (isShotgun ? 0.92 : isPistol ? 0.48 : 0.65);
      const spd = (isShotgun ? 6.5 : 5.5 + hash1(this.emitSeed++) * 6.5) * Math.max(0.85, power * 0.9);
      const sa = angle + spread;
      this.particles.spawn({
        kind: isPlasma && i % 2 === 0 ? ParticleKind.StarGlint : ParticleKind.Spark,
        palette,
        x: x + fx * 0.18,
        y,
        z: z + fz * 0.18,
        vx: Math.cos(sa) * spd,
        vy: 0.3 + hash1(this.emitSeed++) * 1.4,
        vz: Math.sin(sa) * spd,
        size: isShotgun ? 0.072 + s * 0.038 : isPistol ? 0.052 + s * 0.024 : 0.06 + s * 0.032,
        life: 0.085 + s * 0.075,
        gravity: isPlasma ? 0 : 4.5,
        drag: 3.4,
        stretch: isPlasma && i % 2 === 0 ? 1.0 : 2.3,
        hdr: 1.25,
      });
    }

    // Tumbling brass shell casing ejected to the right with real deck bounce (zero on plasma/rocket)
    if (ejectShell && !isPlasma && !isRocket) {
      const s = hash1(this.emitSeed++);
      this.particles.spawn({
        kind: ParticleKind.ShellCasing,
        palette: 'breacher',
        x: x - fx * 0.32 + rx * 0.14,
        y: y + 0.04,
        z: z - fz * 0.32 + rz * 0.14,
        vx: rx * (isShotgun ? 2.8 : 2.2 + s * 1.1) - fx * 0.6,
        vy: (isShotgun ? 2.7 : 2.2) + s * 0.9,
        vz: rz * (isShotgun ? 2.8 : 2.2 + s * 1.1) - fz * 0.6,
        size: isShotgun ? 0.082 : isPistol ? 0.052 : 0.062,
        life: 0.68,
        gravity: 11.5,
        drag: 0.8,
        bounce: 0.44,
        spin: 18 * (s > 0.5 ? 1 : -1),
        stretch: isShotgun ? 2.1 : 1.8,
        hdr: 1.0,
      });
    }

    // Muzzle light flash
    if (lightIntensity > 0) {
      this.feedback.flash?.({
        position: this.tmpPos.set(x + fx * 0.28, y, z + fz * 0.28),
        color: VFX_PALETTE[palette].lightHex,
        intensity: lightIntensity * this.flashScale,
        radius: (isShotgun ? 4.2 : isRocket ? 4.8 : isPistol ? 2.6 : 3.2) * Math.max(0.85, power * 0.9),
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
   * directional bouncing Sparks + CastPulse bounce + lighter comic SmokePuff ONLY when requested.
   */
  emitImpact(
    x: number, y: number, z: number,
    angle: number,
    palette: VfxPaletteId = 'ballistic',
    heavy = false,
    withSmoke = false,
  ): void {
    if (this.disposed) return;
    const scale = heavy ? 1.45 : 0.92;
    const seed = hash1(this.emitSeed++);
    const back = angle + Math.PI;
    const isPlasma = palette === 'plasma';

    // 2-frame blazing kinetic ImpactStar
    this.stamps.spawn({
      kind: isPlasma && !heavy ? StampKind.ElectricBurst : StampKind.ImpactStar,
      palette,
      x, y, z,
      scale0: 0.62 * scale,
      scale1: 1.38 * scale,
      overshoot: 1.32,
      rotation: seed * Math.PI,
      life: heavy ? 0.145 : 0.088,
      erodeStart: 0.28,
      inkWidth: 0.082,
      seed,
      hdr: this.low ? 1.0 : 1.18,
    });

    // Ionized plasma diamond glint pop
    if (isPlasma) {
      this.particles.spawn({
        kind: ParticleKind.StarGlint,
        palette: 'plasma',
        x, y, z,
        vx: 0, vy: 0.35, vz: 0,
        size: heavy ? 0.36 : 0.24,
        life: 0.13,
        hdr: 1.32,
      });
    }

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
        inkWidth: 0.072,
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

    // Lighter, snappier comic SmokePuff eroding center-out (only on shotgun/explosions/ordnance!)
    if (withSmoke) {
      const puffs = this.low ? 1 : 2;
      for (let i = 0; i < puffs; i++) {
        const s = hash1(this.emitSeed++);
        this.stamps.spawn({
          kind: StampKind.SmokePuff,
          palette: 'smoke',
          x: x + (s - 0.5) * 0.48,
          y: y + 0.1 + i * 0.14,
          z: z + (hash1(this.emitSeed++) - 0.5) * 0.48,
          scale0: 0.52 * scale,
          scale1: 1.16 * scale,
          vy: 0.85 + s * 0.55,
          life: 0.28 + s * 0.10,
          erodeStart: 0.34,
          inkWidth: 0.06,
          seed: s,
          hdr: 0.96,
          delay: i * 0.03,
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
   * 4-beat graphic-kinetic explosion (rocket / grenade / nest / queen / ordnance):
   *   Beat 1 (0–33ms): blazing ImpactStar + CastPulse + LightPool flash + shockwave distortion
   *   Beat 2 (33–166ms): hollow expanding ShockRing + angled FlameLicks + tumbling 3D rock_chunks + Sparks/SpeedLines
   *   Beat 3 (166–380ms): light comic SmokePuff outer ring eroding center-out + cooling ScorchCrack decal
   */
  emitExplosion(
    x: number, y: number, z: number,
    radius = 2.4,
    angle = 0,
    palette: VfxPaletteId = 'pyro',
    options?: { decal?: boolean; chunks?: boolean; distortion?: boolean; flameLicks?: number },
  ): void {
    if (this.disposed) return;
    const r = Math.max(1.1, radius);
    const seed = hash1(this.emitSeed++);
    const pal = VFX_PALETTE[palette];
    const isAcid = palette === 'hostileAcid';
    const isCryo = palette === 'cryo';

    // Beat 1: blazing hit-flash star + floor bounce + LightPool flash + shockwave
    this.stamps.spawn({
      kind: isAcid ? StampKind.AcidSplash : StampKind.ImpactStar,
      palette,
      x, y: Math.max(0.48, y), z,
      scale0: r * 0.62,
      scale1: r * 1.48,
      overshoot: 1.38,
      rotation: seed * Math.PI,
      life: 0.14,
      erodeStart: 0.24,
      inkWidth: 0.085,
      seed,
      hdr: this.low ? 1.05 : 1.25,
    });
    emitCastPulse(x, z, r * 2.2, pal.lightHex, 0.85 * this.flashScale, 0.28, this.low);
    this.feedback.flash?.({
      position: this.tmpPos.set(x, Math.max(0.4, y), z),
      color: pal.lightHex,
      intensity: 14 * this.flashScale,
      radius: r * 2.6,
      duration: 0.18,
      priority: 4,
    });
    if (options?.distortion !== false && !this.reducedMotion) {
      this.feedback.shockwave?.({
        position: this.tmpPos.set(x, 0.1, z),
        radius: r * 1.15,
        strength: 0.48 * this.flashScale,
        duration: 0.34,
      });
    }

    // Beat 2: hollow expanding ShockRing + angled FlameLick crown + tumbling 3D rock_chunks + radial spray
    this.stamps.spawn({
      kind: StampKind.ShockRing,
      palette,
      x, y: DECK_Y_BURST, z,
      scale0: r * 0.32,
      scale1: r * 2.25,
      life: 0.28,
      orient: StampOrient.Deck,
      erodeStart: 0.38,
      inkWidth: 0.068,
      seed,
      hdr: 1.15,
    });

    const licks = this.low ? 2 : (options?.flameLicks ?? 4);
    if (!isAcid) {
      for (let i = 0; i < licks; i++) {
        const a = angle + (i / licks) * Math.PI * 2 + (hash1(this.emitSeed++) - 0.5) * 0.45;
        const dist = r * (0.28 + hash1(this.emitSeed++) * 0.22);
        this.stamps.spawn({
          kind: isCryo ? StampKind.FrostHex : StampKind.FlameLick,
          palette,
          x: x + Math.cos(a) * dist,
          y: isCryo ? DECK_Y_BURST + 0.01 : 0.48 + hash1(this.emitSeed++) * 0.28,
          z: z + Math.sin(a) * dist,
          vx: Math.cos(a) * 1.8,
          vy: isCryo ? 0 : 1.1 + hash1(this.emitSeed++) * 0.9,
          vz: Math.sin(a) * 1.8,
          scale0: r * 0.48,
          scale1: r * 0.95,
          rotation: isCryo ? a : (Math.cos(a) * -0.45),
          life: 0.24 + i * 0.025,
          orient: isCryo ? StampOrient.Deck : StampOrient.Billboard,
          overshoot: 1.24,
          erodeStart: 0.3,
          inkWidth: 0.075,
          delay: 0.025 + i * 0.018,
          hdr: 1.2,
        });
      }
    }

    if (options?.chunks !== false) {
      const chunks = this.low ? 2 : 5;
      for (let i = 0; i < chunks; i++) {
        const a = angle + (i / chunks) * Math.PI * 2 + (hash1(this.emitSeed++) - 0.5) * 0.5;
        const spd = 2.8 + hash1(this.emitSeed++) * 3.4;
        const sz = 0.55 + hash1(this.emitSeed++) * 0.55;
        this.meshes.spawn({
          kind: isCryo ? 'ice_shard' : 'rock_chunk',
          palette: isCryo ? 'cryo' : 'breacher',
          x: x + Math.cos(a) * 0.35,
          y: 0.22,
          z: z + Math.sin(a) * 0.35,
          vx: Math.cos(a) * spd,
          vy: 3.6 + hash1(this.emitSeed++) * 2.8,
          vz: Math.sin(a) * spd,
          gravity: 12.5,
          drag: 1.1,
          scale0: sz,
          scale1: sz * 0.85,
          spinX: (hash1(this.emitSeed++) - 0.5) * 11,
          spinY: (hash1(this.emitSeed++) - 0.5) * 9,
          spinZ: (hash1(this.emitSeed++) - 0.5) * 11,
          life: 0.52 + hash1(this.emitSeed++) * 0.18,
          dissolveStart: 0.58,
          hdr: isCryo ? 1.15 : 0.9,
          delay: 0.02,
          midRgb: isCryo ? undefined : [0.18, 0.21, 0.26],
          coreRgb: isCryo ? undefined : [0.46, 0.52, 0.60],
        });
      }
    }

    const lineCount = this.low ? 3 : 8;
    for (let i = 0; i < lineCount; i++) {
      const a = angle + (i / lineCount) * Math.PI * 2 + (hash1(this.emitSeed++) - 0.5) * 0.3;
      const spd = 8.5 + hash1(this.emitSeed++) * 6.5;
      this.particles.spawn({
        kind: ParticleKind.SpeedLine,
        palette,
        x, y: 0.48, z,
        vx: Math.cos(a) * spd,
        vy: 1.2 + hash1(this.emitSeed++) * 2.4,
        vz: Math.sin(a) * spd,
        size: 0.115,
        life: 0.16,
        drag: 5.0,
        stretch: 3.8,
        hdr: 1.25,
      });
    }

    const sparkCount = this.low ? 5 : 14;
    for (let i = 0; i < sparkCount; i++) {
      const s1 = hash1(this.emitSeed++), s2 = hash1(this.emitSeed++);
      const a = s1 * Math.PI * 2;
      const spd = 3.8 + s2 * 6.5;
      this.particles.spawn({
        kind: isAcid ? ParticleKind.AcidDrop : isCryo ? ParticleKind.Shard : ParticleKind.Spark,
        palette,
        x, y: 0.38, z,
        vx: Math.cos(a) * spd,
        vy: 2.4 + s2 * 4.2,
        vz: Math.sin(a) * spd,
        size: 0.078 + s1 * 0.045,
        life: 0.28 + s2 * 0.22,
        gravity: 11.8,
        drag: 1.3,
        bounce: 0.42,
        stretch: isCryo ? 1.5 : 2.3,
        hdr: 1.2,
      });
    }

    // Beat 3: outer comic SmokePuff ring eroding cleanly center-out + cooling ScorchCrack decal
    const puffCount = this.low ? 2 : 5;
    for (let i = 0; i < puffCount; i++) {
      const a = (i / puffCount) * Math.PI * 2 + seed * 1.3;
      const dist = r * 0.56;
      this.stamps.spawn({
        kind: StampKind.SmokePuff,
        palette: 'smoke',
        x: x + Math.cos(a) * dist,
        y: 0.34 + (i % 2) * 0.18,
        z: z + Math.sin(a) * dist,
        vx: Math.cos(a) * 1.35,
        vy: 0.75 + hash1(this.emitSeed++) * 0.55,
        vz: Math.sin(a) * 1.35,
        scale0: r * 0.34,
        scale1: r * 0.62,
        life: 0.26,
        erodeStart: 0.28,
        inkWidth: 0.048,
        seed: hash1(this.emitSeed++),
        hdr: 0.94,
        delay: 0.05 + i * 0.014,
      });
    }

    if (options?.decal !== false) {
      this.stamps.spawn({
        kind: isCryo ? StampKind.FrostHex : isAcid ? StampKind.AcidSplash : StampKind.ScorchCrack,
        palette: isCryo ? 'cryo' : isAcid ? 'hostileAcid' : 'smoke',
        x, y: DECK_Y_DECAL, z,
        scale0: r * 0.92,
        scale1: r * 1.48,
        life: 0.65,
        orient: StampOrient.Deck,
        erodeStart: 0.52,
        inkWidth: 0.052,
        delay: 0.04,
      });
    }
  }

  /** Armor / blocked ricochet deflection: steel shards + crisp crescent. */
  emitArmorDeflect(x: number, y: number, z: number, angle: number): void {
    if (this.disposed) return;
    const back = angle + Math.PI;
    const seed = hash1(this.emitSeed++);
    this.stamps.spawn({
      kind: StampKind.ShockCrescent,
      palette: 'breacher',
      x, y, z,
      scale0: 0.45,
      scale1: 1.05,
      overshoot: 1.24,
      rotation: -back,
      life: 0.15,
      orient: StampOrient.Deck,
      erodeStart: 0.28,
      inkWidth: 0.072,
      seed,
      hdr: 1.12,
    });
    const shards = this.low ? 3 : 6;
    for (let i = 0; i < shards; i++) {
      const s = hash1(this.emitSeed++);
      const a = back + (s - 0.5) * 1.55;
      const spd = 4.5 + hash1(this.emitSeed++) * 4.2;
      this.particles.spawn({
        kind: ParticleKind.Shard,
        palette: 'breacher',
        x, y, z,
        vx: Math.cos(a) * spd,
        vy: 1.8 + s * 2.5,
        vz: Math.sin(a) * spd,
        size: 0.078,
        life: 0.24 + s * 0.14,
        gravity: 11.5,
        drag: 1.2,
        bounce: 0.52,
        spin: 14 * (s > 0.5 ? 1 : -1),
        midRgb: VFX_PALETTE.breacher.accent,
        hdr: 1.15,
      });
    }
  }

  /** Exposed / precision / plate-broken critical accent: golden StarGlint + radial SpeedLines. */
  emitCritAccent(x: number, y: number, z: number, angle: number, palette: VfxPaletteId = 'ballistic'): void {
    if (this.disposed) return;
    this.particles.spawn({
      kind: ParticleKind.StarGlint,
      palette,
      x, y: y + 0.06, z,
      vx: 0, vy: 0.4, vz: 0,
      size: 0.42,
      life: 0.18,
      hdr: 1.4,
    });
    const lines = this.low ? 2 : 5;
    for (let i = 0; i < lines; i++) {
      const a = angle + Math.PI + (i - (lines - 1) * 0.5) * 0.52;
      this.particles.spawn({
        kind: ParticleKind.SpeedLine,
        palette,
        x, y, z,
        vx: Math.cos(a) * 10.5,
        vy: 0.8 + hash1(this.emitSeed++) * 1.6,
        vz: Math.sin(a) * 10.5,
        size: 0.095,
        life: 0.14,
        drag: 5.5,
        stretch: 3.6,
        hdr: 1.32,
      });
    }
  }

  /** Wall-slam impact: normal-aligned crescent, concrete shards, scorch crack, and 3D rock chips. */
  emitWallSlam(x: number, y: number, z: number, nx: number, nz: number, heavy = true): void {
    if (this.disposed) return;
    const angle = Math.atan2(nz, nx);
    const seed = hash1(this.emitSeed++);
    this.stamps.spawn({
      kind: StampKind.ShockCrescent,
      palette: 'breacher',
      x: x + nx * 0.15, y, z: z + nz * 0.15,
      scale0: heavy ? 0.85 : 0.55,
      scale1: heavy ? 1.85 : 1.15,
      overshoot: 1.25,
      rotation: -angle,
      life: 0.22,
      orient: StampOrient.Deck,
      erodeStart: 0.28,
      inkWidth: 0.075,
      seed,
      hdr: 1.15,
    });
    this.stamps.spawn({
      kind: StampKind.ScorchCrack,
      palette: 'smoke',
      x: x + nx * 0.25, y: DECK_Y_DECAL, z: z + nz * 0.25,
      scale0: 0.72, scale1: heavy ? 1.35 : 0.95,
      life: 0.58, orient: StampOrient.Deck, erodeStart: 0.5, inkWidth: 0.068,
    });
    const shards = this.low ? 3 : heavy ? 8 : 5;
    for (let i = 0; i < shards; i++) {
      const s = hash1(this.emitSeed++);
      const a = angle + (s - 0.5) * 1.4;
      const spd = 2.8 + hash1(this.emitSeed++) * 4.2;
      this.particles.spawn({
        kind: ParticleKind.Shard,
        palette: 'breacher',
        x, y, z,
        vx: Math.cos(a) * spd, vy: 1.8 + s * 2.8, vz: Math.sin(a) * spd,
        size: 0.088, life: 0.34, gravity: 12, drag: 1.4, bounce: 0.45,
        midRgb: VFX_PALETTE.breacher.accent,
      });
    }
    if (heavy) {
      const chips = this.low ? 1 : 3;
      for (let i = 0; i < chips; i++) {
        const s = hash1(this.emitSeed++);
        const a = angle + (s - 0.5) * 1.2;
        const spd = 2.5 + s * 2.8;
        this.meshes.spawn({
          kind: 'rock_chunk', palette: 'breacher',
          x: x + nx * 0.12, y: Math.max(0.28, y), z: z + nz * 0.12,
          vx: Math.cos(a) * spd, vy: 2.8 + s * 1.8, vz: Math.sin(a) * spd,
          gravity: 12, drag: 1.1, scale0: 0.48, scale1: 0.42,
          spinX: 8, spinZ: -7, life: 0.48, dissolveStart: 0.55, hdr: 0.92,
        });
      }
      this.stamps.spawn({
        kind: StampKind.SmokePuff, palette: 'smoke',
        x: x + nx * 0.25, y: y + 0.1, z: z + nz * 0.25,
        vx: nx * 1.1, vy: 0.7, vz: nz * 1.1,
        scale0: 0.52, scale1: 1.08, life: 0.28,
        erodeStart: 0.34, inkWidth: 0.06, seed, hdr: 0.95,
      });
    }
    emitCastPulse(x, z, heavy ? 3.2 : 2.0, VFX_PALETTE.breacher.lightHex, 0.52 * this.flashScale, 0.18, this.low);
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

    // Directional ShockCrescent wrapping cleanly behind marine shoulders along actual dash vector
    this.stamps.spawn({
      kind: StampKind.ShockCrescent,
      palette,
      x: x0 - fx * 0.22,
      y: DECK_Y_BURST,
      z: z0 - fz * 0.22,
      scale0: 0.92,
      scale1: 1.78,
      overshoot: 1.24,
      rotation: -angle,
      life: 0.20,
      orient: StampOrient.Deck,
      erodeStart: 0.28,
      inkWidth: 0.072,
      seed,
      hdr: 1.18,
    });

    // Twin silky slipstream ribbons tapering cleanly to ZERO width at tip (zero floating stub!)
    for (const side of [-1, 1]) {
      const off = side * 0.42;
      const sx0 = x0 + rx * off, sz0 = z0 + rz * off;
      const sx1 = x1 + rx * (off * 0.38), sz1 = z1 + rz * (off * 0.38);
      const cx = (sx0 + sx1) * 0.5 + rx * side * 0.22;
      const cz = (sz0 + sz1) * 0.5 + rz * side * 0.22;
      this.ribbons.bezierWhip(
        sx0, 0.58, sz0,
        cx, 0.62, cz,
        sx1, 0.54, sz1,
        palette,
        0.22, 0.0,
        0.24,
        8,
        1.22,
        RibbonOrient.CameraFacing,
        0,
        0.20,
        0.14,
      );
    }

    // Center ground rush line tapering to zero at tail
    this.ribbons.segment({
      palette,
      x0, y0: DECK_Y_BURST + 0.01, z0,
      x1, y1: DECK_Y_BURST + 0.01, z1,
      w0: 0.26, w1: 0.0,
      u0: 0, u1: 1,
      life: 0.19,
      orient: RibbonOrient.DeckAligned,
      headDurationFrac: 0.18,
      tailStartFrac: 0.12,
      capStart: true,
      capEnd: true,
      inkWidth: 0.16,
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
