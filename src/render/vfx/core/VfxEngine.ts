import * as T from 'three';
import { emitCastPulse } from '../../lighting/CastPulse';
import { VFX_PALETTE, type VfxPaletteId } from './VfxPalette';
import { DECK_Y_BURST, DECK_Y_DECAL, hash1 } from './VfxMotion';
import { VfxStampPool, StampKind, StampOrient } from './VfxStampPool';
import { VfxRibbonPool, RibbonOrient } from './VfxRibbonPool';
import { VfxParticlePool, ParticleKind } from './VfxParticlePool';
import { VfxMeshPool } from './VfxMeshPool';

export type WeaponImpactTier = 'light' | 'medium' | 'heavy' | 'blast';

export interface ImpactOptions {
  weapon?: 'pistol' | 'rifle' | 'shotgun' | 'plasma' | 'rocket';
  pellets?: number;
  pierce?: boolean;
  lethal?: boolean;
  normalX?: number;
  normalZ?: number;
}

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
   * 3D crossed directional MuzzleFlare (Deck + upright aim-aligned plane) + tight barrel glint +
   * tumbling ShellCasing (optional ejection socket) + muzzle LightPool flash.
   * Offset forward by halfLength * 0.72 so flash NEVER extends backward over the marine's head!
   */
  emitMuzzle(
    x: number, y: number, z: number,
    angle: number,
    palette: VfxPaletteId = 'ballistic',
    power = 1,
    ejectShell = true,
    lightIntensity = 12,
    weaponId?: 'pistol' | 'rifle' | 'shotgun' | 'plasma' | 'rocket',
    ejectPos?: { x: number; y: number; z: number },
  ): void {
    if (this.disposed) return;
    const fx = Math.cos(angle), fz = Math.sin(angle);
    const rx = -fz, rz = fx;
    const seed = hash1(this.emitSeed++);

    const isPistol = weaponId === 'pistol';
    const isShotgun = weaponId === 'shotgun';
    const isPlasma = weaponId === 'plasma' || palette === 'plasma';
    const isRocket = weaponId === 'rocket';

    // ~40% tighter than legacy stickers — crisp kinetic weapon flashes!
    const flareScale0 = isPistol ? 0.36 : isShotgun ? 0.62 : isRocket ? 0.84 : isPlasma ? 0.50 : 0.50 * power;
    const flareScale1 = isPistol ? 0.52 : isShotgun ? 0.88 : isRocket ? 1.18 : isPlasma ? 0.74 : 0.72 * power;
    const flareAspect = isPistol ? 1.48 : isShotgun ? 1.24 : isRocket ? 1.32 : isPlasma ? 1.42 : 1.45;
    const flareLife = isPistol ? 0.055 : isShotgun ? 0.046 : isRocket ? 0.115 : isPlasma ? 0.072 : 0.065;
    const forwardOffset = flareScale1 * flareAspect * 0.36;
    const mx = x + fx * forwardOffset;
    const mz = z + fz * forwardOffset;

    // Horizontal flare aligned along barrel vector
    this.stamps.spawn({
      kind: isPlasma ? StampKind.ElectricBurst : StampKind.MuzzleFlare,
      palette,
      x: mx,
      y,
      z: mz,
      scale0: flareScale0,
      scale1: flareScale1,
      aspect: flareAspect,
      rotation: -angle,
      life: flareLife,
      orient: StampOrient.Deck,
      erodeStart: 0.22,
      inkWidth: 0.012,
      seed,
      hdr: 1.38,
    });

    // Crossed upright aim-aligned flare so muzzle reads volumetrically from every camera angle
    if (!isPlasma) {
      this.stamps.spawn({
        kind: StampKind.MuzzleFlare,
        palette,
        x: mx,
        y,
        z: mz,
        scale0: flareScale0 * 0.82,
        scale1: flareScale1 * 0.82,
        aspect: flareAspect,
        rotation: 0,
        life: flareLife * 0.92,
        orient: StampOrient.NormalAligned,
        normalX: rx,
        normalY: 0,
        normalZ: rz,
        erodeStart: 0.22,
        inkWidth: 0.012,
        seed,
        hdr: 1.32,
      });
    }

    // Tight barrel-exit diamond glint
    this.stamps.spawn({
      kind: StampKind.ImpactStar,
      palette,
      x: x + fx * 0.08,
      y,
      z: z + fz * 0.08,
      scale0: isPistol ? 0.24 : isShotgun ? 0.44 : isPlasma ? 0.34 : 0.30,
      scale1: isPistol ? 0.34 : isShotgun ? 0.62 : isPlasma ? 0.48 : 0.42,
      rotation: isPlasma ? 0 : seed * Math.PI,
      life: isPistol ? 0.044 : isShotgun ? 0.038 : 0.056,
      orient: StampOrient.Billboard,
      erodeStart: 0.18,
      inkWidth: 0.010,
      seed: isPlasma ? 0.25 : seed,
      hdr: 1.48,
    });

    // Subtle concussive ring strictly on rocket backblast/launch
    if (isRocket) {
      this.stamps.spawn({
        kind: StampKind.ShockCrescent,
        palette,
        x: x + fx * 0.28,
        y,
        z: z + fz * 0.28,
        scale0: 0.48,
        scale1: 1.05,
        overshoot: 1.18,
        rotation: 0,
        life: 0.12,
        orient: StampOrient.NormalAligned,
        normalX: fx,
        normalY: 0,
        normalZ: fz,
        erodeStart: 0.24,
        inkWidth: 0.024,
        seed,
        hdr: 1.22,
      });
    }

    // Soft smoke strictly on rocket backblast (and tiny wisp on shotgun) — never on pistol/rifle/plasma
    if ((isRocket || isShotgun) && !this.low) {
      this.stamps.spawn({
        kind: StampKind.SmokePuff,
        palette: 'smoke',
        x: x + fx * (isRocket ? -0.32 : 0.38),
        y: y + 0.04,
        z: z + fz * (isRocket ? -0.32 : 0.38),
        vx: fx * (isRocket ? -1.8 : 1.4),
        vy: 0.55,
        vz: fz * (isRocket ? -1.8 : 1.4),
        scale0: isRocket ? 0.44 : 0.26,
        scale1: isRocket ? 0.88 : 0.54,
        life: isRocket ? 0.24 : 0.18,
        erodeStart: 0.30,
        inkWidth: 0.022,
        seed,
        hdr: 0.92,
      });
    }

    // Forward muzzle sparks / plasma glints
    const sparkCount = this.low
      ? (isShotgun ? 4 : 2)
      : isPistol ? 3 : isShotgun ? 9 : isRocket ? 6 : isPlasma ? 4 : Math.round(4 + power);
    for (let i = 0; i < sparkCount; i++) {
      const s = hash1(this.emitSeed++);
      const s2 = hash1(this.emitSeed++);
      const fanT = sparkCount > 1 ? (i / (sparkCount - 1)) * 2 - 1 : 0;
      const spread = isShotgun
        ? fanT * 0.44 + (s - 0.5) * 0.36 // stratified cone + deterministic ±0.18 rad fan variance
        : (s - 0.5) * (isPistol ? 0.44 : 0.58);
      const spd = (isShotgun ? 5.8 + s2 * 8.4 : 6.0 + s2 * 6.8) * Math.max(0.85, power * 0.9);
      const sa = angle + spread;
      const latOff = isShotgun ? fanT * 0.06 : 0;
      this.particles.spawn({
        kind: isPlasma && i % 2 === 0 ? ParticleKind.StarGlint : ParticleKind.Spark,
        palette,
        x: x + fx * 0.14 + rx * latOff,
        y,
        z: z + fz * 0.14 + rz * latOff,
        vx: Math.cos(sa) * spd,
        vy: isShotgun ? (s - 0.35) * 2.4 : 0.2 + s2 * 1.2,
        vz: Math.sin(sa) * spd,
        size: isShotgun ? 0.046 + s * 0.032 : isPistol ? 0.042 + s * 0.020 : 0.048 + s * 0.026,
        life: isShotgun ? 0.058 + s2 * 0.068 : 0.075 + s * 0.065,
        gravity: isPlasma ? 0 : 4.8,
        drag: isShotgun ? 3.8 : 3.4,
        stretch: isPlasma && i % 2 === 0 ? 1.0 : isShotgun ? 2.1 + s * 1.4 : 2.9,
        hdr: 1.42,
      });
    }

    // Tumbling brass shell casing ejected from weapon ejection socket (or barrel offset fallback)
    if (ejectShell && !isPlasma && !isRocket) {
      const s = hash1(this.emitSeed++);
      const ex = ejectPos ? ejectPos.x : x - fx * 0.28 + rx * 0.14;
      const ey = ejectPos ? ejectPos.y : y + 0.04;
      const ez = ejectPos ? ejectPos.z : z - fz * 0.28 + rz * 0.14;
      this.particles.spawn({
        kind: ParticleKind.ShellCasing,
        palette: 'breacher',
        x: ex,
        y: ey,
        z: ez,
        vx: rx * (isShotgun ? 2.9 : 2.3 + s * 1.1) - fx * 0.55,
        vy: (isShotgun ? 2.7 : 2.2) + s * 0.85,
        vz: rz * (isShotgun ? 2.9 : 2.3 + s * 1.1) - fz * 0.55,
        size: isShotgun ? 0.076 : isPistol ? 0.048 : 0.058,
        life: 0.65,
        gravity: 11.8,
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
        position: this.tmpPos.set(x + fx * 0.24, y, z + fz * 0.24),
        color: VFX_PALETTE[palette].lightHex,
        intensity: lightIntensity * this.flashScale,
        radius: (isShotgun ? 3.8 : isRocket ? 4.4 : isPistol ? 2.4 : 3.0) * Math.max(0.85, power * 0.9),
        duration: 0.068,
        priority: 3,
      });
    }
  }

  /** Crisp ink-rimmed zipping VfxRibbonPool projectile needle. */
  emitTracer(
    x0: number, y0: number, z0: number,
    x1: number, y1: number, z1: number,
    palette: VfxPaletteId = 'ballistic',
    width = 0.046,
    life = 0.028,
  ): void {
    if (this.disposed) return;
    this.ribbons.tracer(x0, y0, z0, x1, y1, z1, palette, width, life, 1.48);
  }

  /**
   * Weapon-tiered, un-inked kinetic entry flash + directional sparks & speed lines.
   * NO cartoon SmokePuff clouds on bullet/shotgun/flesh hits.
   * NO giant gold floor ShockRing bullseyes on regular bullet/shotgun/crawler hits.
   */
  emitImpact(
    x: number, y: number, z: number,
    angle: number,
    palette: VfxPaletteId = 'ballistic',
    tierOrHeavy: boolean | WeaponImpactTier = 'medium',
    withSmoke = false,
    opts?: ImpactOptions,
  ): void {
    if (this.disposed) return;
    const tier: WeaponImpactTier = typeof tierOrHeavy === 'boolean'
      ? (tierOrHeavy ? 'heavy' : 'medium')
      : tierOrHeavy;
    const isBlast = tier === 'blast';
    const isHeavy = tier === 'heavy' || isBlast;
    const isLight = tier === 'light';
    const seed = hash1(this.emitSeed++);
    const fx = Math.cos(angle), fz = Math.sin(angle);
    const nx = opts?.normalX ?? -fx, nz = opts?.normalZ ?? -fz;
    const back = Math.atan2(nz, nx);
    const isPlasma = palette === 'plasma' || opts?.weapon === 'plasma';
    const isShotgun = opts?.weapon === 'shotgun';

    // Tight, un-inked razor kinetic entry flash oriented perpendicular to incoming bullet!
    const s0 = isLight ? 0.16 : isBlast ? 0.42 : isHeavy ? 0.30 : 0.22;
    const s1 = isLight ? 0.30 : isBlast ? 0.78 : isHeavy ? 0.58 : 0.38;
    const flashLife = isLight ? 0.056 : isBlast ? 0.115 : isHeavy ? 0.088 : 0.068;

    this.stamps.spawn({
      kind: isPlasma && !isBlast ? StampKind.ElectricBurst : StampKind.ImpactStar,
      palette,
      x, y, z,
      scale0: s0,
      scale1: s1,
      overshoot: 1.25,
      rotation: seed * Math.PI,
      life: flashLife,
      orient: StampOrient.NormalAligned,
      normalX: nx,
      normalY: 0.18,
      normalZ: nz,
      erodeStart: 0.24,
      inkWidth: 0.012,
      seed,
      hdr: this.low ? 1.12 : 1.42,
    });

    // Shotgun: distributed micro-pellet entry flashes across hit cone (zero giant puff/bullseye!)
    if (isShotgun && !this.low) {
      const extra = Math.min(2, Math.max(1, Math.floor((opts?.pellets ?? 3) * 0.5)));
      const rx = -fz, rz = fx;
      for (let i = 0; i < extra; i++) {
        const s = hash1(this.emitSeed++);
        const lat = (i === 0 ? -1 : 1) * (0.14 + s * 0.16);
        const vy = (s - 0.5) * 0.22;
        this.stamps.spawn({
          kind: StampKind.ImpactStar,
          palette,
          x: x + rx * lat, y: y + vy, z: z + rz * lat,
          scale0: 0.14, scale1: 0.28,
          rotation: s * Math.PI,
          life: 0.052 + i * 0.012,
          orient: StampOrient.NormalAligned,
          normalX: nx, normalY: 0.15, normalZ: nz,
          erodeStart: 0.2,
          inkWidth: 0.010,
          seed: s,
          delay: i * 0.008,
          hdr: 1.38,
        });
      }
    }

    // Plasma: ionized diamond glint + brief surface micro-arc ribbon
    if (isPlasma) {
      this.particles.spawn({
        kind: ParticleKind.StarGlint,
        palette,
        x, y, z,
        vx: 0, vy: 0.25, vz: 0,
        size: isHeavy ? 0.26 : 0.18,
        life: 0.095,
        hdr: 1.42,
      });
      if (!this.low) {
        const rx = -fz, rz = fx;
        const side = seed > 0.5 ? 1 : -1;
        this.ribbons.lightningBolt(
          x - rx * side * 0.18, y - 0.08, z - rz * side * 0.18,
          x + rx * side * 0.28, y + 0.12, z + rz * side * 0.28,
          palette, 0.036, 0.08, seed * 19, 0, 0, 1.45,
        );
      }
    }

    // Subtle ground ShockRing STRICTLY for blast tier (rockets/explosions/heavy slams)
    if (isBlast) {
      this.stamps.spawn({
        kind: StampKind.ShockRing,
        palette,
        x, y: DECK_Y_BURST, z,
        scale0: 0.34,
        scale1: 1.38,
        life: 0.19,
        orient: StampOrient.Deck,
        erodeStart: 0.34,
        inkWidth: 0.042,
        seed,
        hdr: 1.15,
      });
    }

    // Radial kinetic SpeedLines whipping back along incoming normal
    const lineCount = this.low ? 1 : isBlast ? 5 : isHeavy ? 4 : isLight ? 2 : 3;
    for (let i = 0; i < lineCount; i++) {
      const s = hash1(this.emitSeed++);
      const a = back + (i - (lineCount - 1) * 0.5) * (isHeavy ? 0.68 : 0.58) + (s - 0.5) * 0.22;
      const spd = (isBlast ? 10.5 : isHeavy ? 8.8 : isLight ? 6.2 : 7.4) + s * 4.2;
      this.particles.spawn({
        kind: ParticleKind.SpeedLine,
        palette,
        x, y, z,
        vx: Math.cos(a) * spd,
        vy: (s - 0.25) * 2.0,
        vz: Math.sin(a) * spd,
        size: isBlast ? 0.072 : isHeavy ? 0.058 : isLight ? 0.040 : 0.048,
        life: isBlast ? 0.13 : isHeavy ? 0.105 : 0.082,
        drag: 5.8,
        stretch: 3.8,
        hdr: 1.35,
      });
    }

    // Directional entry sparks (reflected back along normal)
    const sparkCount = this.low ? (isHeavy ? 3 : 2) : isBlast ? 9 : isHeavy ? 6 : isLight ? 3 : 4;
    for (let i = 0; i < sparkCount; i++) {
      const s1 = hash1(this.emitSeed++), s2 = hash1(this.emitSeed++);
      const a = back + (s1 - 0.5) * (isHeavy ? 1.85 : 1.35);
      const spd = (isBlast ? 6.2 : isHeavy ? 5.2 : isLight ? 3.8 : 4.4) + s2 * 5.0;
      this.particles.spawn({
        kind: ParticleKind.Spark,
        palette,
        x, y, z,
        vx: Math.cos(a) * spd,
        vy: 1.4 + s2 * 3.0,
        vz: Math.sin(a) * spd,
        size: isLight ? 0.036 + s1 * 0.018 : 0.044 + s1 * 0.026,
        life: 0.18 + s2 * 0.16,
        gravity: 13.0,
        drag: 1.5,
        bounce: 0.44,
        stretch: 2.9,
        hdr: 1.32,
      });
    }

    // Exit spray streaks on heavy / pierce / lethal flesh hits
    if ((isHeavy || opts?.pierce || opts?.lethal) && !isBlast) {
      const exitCount = this.low ? 2 : 4;
      for (let i = 0; i < exitCount; i++) {
        const s = hash1(this.emitSeed++);
        const a = angle + (s - 0.5) * 0.55;
        const spd = 7.5 + s * 4.5;
        this.particles.spawn({
          kind: ParticleKind.Spark,
          palette,
          x: x + fx * 0.18, y, z: z + fz * 0.18,
          vx: Math.cos(a) * spd,
          vy: 0.6 + (s - 0.3) * 1.8,
          vz: Math.sin(a) * spd,
          size: 0.040 + s * 0.020,
          life: 0.11 + s * 0.07,
          gravity: 9.5,
          drag: 2.4,
          stretch: 3.4,
          hdr: 1.25,
        });
      }
    }

    // Soft smoke strictly for true blast explosions (NEVER bullet/shotgun/flesh impacts!)
    if (isBlast && withSmoke) {
      const s = hash1(this.emitSeed++);
      this.stamps.spawn({
        kind: StampKind.SmokePuff,
        palette: 'smoke',
        x: x + (s - 0.5) * 0.28,
        y: y + 0.08,
        z: z + (hash1(this.emitSeed++) - 0.5) * 0.28,
        scale0: 0.38,
        scale1: 0.86,
        vy: 0.72,
        life: 0.26,
        erodeStart: 0.32,
        inkWidth: 0.024,
        seed: s,
        hdr: 0.94,
      });
    }

    // Analytical CastPulse bounce light + dynamic flash
    emitCastPulse(
      x, z,
      isBlast ? 3.4 : isHeavy ? 2.6 : 1.7,
      VFX_PALETTE[palette].lightHex,
      (isBlast ? 0.60 : isHeavy ? 0.42 : 0.24) * this.flashScale,
      isBlast ? 0.20 : 0.11,
      this.low,
    );
    this.feedback.flash?.({
      position: this.tmpPos.set(x, y, z),
      color: VFX_PALETTE[palette].lightHex,
      intensity: (isBlast ? 10 : isHeavy ? 6.5 : 3.8) * this.flashScale,
      radius: isBlast ? 4.0 : isHeavy ? 3.0 : 2.1,
      duration: isBlast ? 0.13 : 0.075,
      priority: isBlast ? 3 : isHeavy ? 2 : 1,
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
      inkWidth: 0.012,
      seed,
      hdr: this.low ? 1.05 : 1.32,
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
      inkWidth: 0.044,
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
        inkWidth: 0.024,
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

  /**
   * Armor / carapace deflect: normal-aligned hot diamond glint + incandescent white-gold
   * spark shower + 2–3 razor tapered ricochet streaks + armor shards + micro flash.
   * ZERO wine ichor, ZERO flat horizontal mid-air pancake!
   */
  emitArmorDeflect(x: number, y: number, z: number, angle: number, nx?: number, nz?: number): void {
    if (this.disposed) return;
    const fx = Math.cos(angle), fz = Math.sin(angle);
    const rnx = nx ?? -fx, rnz = nz ?? -fz;
    const nLen = Math.hypot(rnx, rnz) || 1;
    const ux = rnx / nLen, uz = rnz / nLen;
    const reflAngle = Math.atan2(uz, ux);
    const seed = hash1(this.emitSeed++);

    // Normal-aligned razor diamond contact glint
    this.stamps.spawn({
      kind: StampKind.ImpactStar,
      palette: 'ballistic',
      x, y, z,
      scale0: 0.20,
      scale1: 0.44,
      overshoot: 1.28,
      rotation: Math.PI * 0.25 + (seed - 0.5) * 0.4,
      life: 0.072,
      orient: StampOrient.NormalAligned,
      normalX: ux,
      normalY: 0.20,
      normalZ: uz,
      erodeStart: 0.20,
      inkWidth: 0.010,
      seed,
      hdr: 1.62,
    });

    // 10–14 narrow incandescent white-gold sparks reflected off armor normal
    const sparkCount = this.low ? 5 : 12;
    for (let i = 0; i < sparkCount; i++) {
      const s1 = hash1(this.emitSeed++), s2 = hash1(this.emitSeed++);
      const a = reflAngle + (s1 - 0.5) * 1.45;
      const spd = 6.2 + s2 * 6.5;
      this.particles.spawn({
        kind: ParticleKind.Spark,
        palette: 'ballistic',
        x, y, z,
        vx: Math.cos(a) * spd,
        vy: 1.2 + s2 * 3.8,
        vz: Math.sin(a) * spd,
        size: 0.036 + s1 * 0.022,
        life: 0.14 + s2 * 0.16,
        gravity: 13.5,
        drag: 1.8,
        bounce: 0.52,
        stretch: 3.9,
        hdr: 1.65,
      });
    }

    // 2–3 sharp tapered ricochet needle streaks
    const streaks = this.low ? 1 : 3;
    for (let i = 0; i < streaks; i++) {
      const s = hash1(this.emitSeed++);
      const a = reflAngle + (i - (streaks - 1) * 0.5) * 0.68 + (s - 0.5) * 0.28;
      const len = 0.72 + s * 0.65;
      const lift = 0.14 + s * 0.42;
      this.ribbons.ricochet(
        x, y, z,
        x + Math.cos(a) * len, y + lift, z + Math.sin(a) * len,
        'ballistic', 0.048, 0.095 + s * 0.04, 1.75,
      );
    }

    // Metallic armor deflection chips
    const shards = this.low ? 1 : 3;
    for (let i = 0; i < shards; i++) {
      const s = hash1(this.emitSeed++);
      const a = reflAngle + (s - 0.5) * 1.3;
      const spd = 4.2 + hash1(this.emitSeed++) * 3.8;
      this.particles.spawn({
        kind: ParticleKind.Shard,
        palette: 'breacher',
        x, y, z,
        vx: Math.cos(a) * spd,
        vy: 2.0 + s * 2.4,
        vz: Math.sin(a) * spd,
        size: 0.056,
        life: 0.24 + s * 0.12,
        gravity: 12.0,
        drag: 1.2,
        bounce: 0.52,
        spin: 15 * (s > 0.5 ? 1 : -1),
        midRgb: VFX_PALETTE.breacher.accent,
        hdr: 1.2,
      });
    }

    emitCastPulse(x, z, 2.2, VFX_PALETTE.ballistic.lightHex, 0.44 * this.flashScale, 0.10, this.low);
    this.feedback.flash?.({
      position: this.tmpPos.set(x, y, z),
      color: VFX_PALETTE.ballistic.lightHex,
      intensity: 9 * this.flashScale,
      radius: 2.8,
      duration: 0.075,
      priority: 2,
    });
  }

  /** Wall bullet ricochet: crisp wall-normal spark cone, bouncing streaks, micro contact glint. */
  emitWallRicochet(x: number, y: number, z: number, nx: number, nz: number, palette: VfxPaletteId = 'ballistic'): void {
    if (this.disposed) return;
    const nLen = Math.hypot(nx, nz) || 1;
    const ux = nx / nLen, uz = nz / nLen;
    const reflAngle = Math.atan2(uz, ux);
    const seed = hash1(this.emitSeed++);

    this.stamps.spawn({
      kind: StampKind.ImpactStar,
      palette,
      x: x + ux * 0.05, y, z: z + uz * 0.05,
      scale0: 0.18,
      scale1: 0.34,
      rotation: seed * Math.PI,
      life: 0.062,
      orient: StampOrient.NormalAligned,
      normalX: ux,
      normalY: 0,
      normalZ: uz,
      erodeStart: 0.22,
      inkWidth: 0.010,
      seed,
      hdr: 1.48,
    });

    const sparkCount = this.low ? 3 : 8;
    for (let i = 0; i < sparkCount; i++) {
      const s1 = hash1(this.emitSeed++), s2 = hash1(this.emitSeed++);
      const a = reflAngle + (s1 - 0.5) * 1.25;
      const spd = 5.4 + s2 * 5.8;
      this.particles.spawn({
        kind: ParticleKind.Spark,
        palette,
        x: x + ux * 0.05, y, z: z + uz * 0.05,
        vx: Math.cos(a) * spd,
        vy: 1.0 + s2 * 3.0,
        vz: Math.sin(a) * spd,
        size: 0.032 + s1 * 0.020,
        life: 0.14 + s2 * 0.14,
        gravity: 13.0,
        drag: 1.6,
        bounce: 0.50,
        stretch: 3.6,
        hdr: 1.52,
      });
    }

    const streaks = this.low ? 1 : 2;
    for (let i = 0; i < streaks; i++) {
      const s = hash1(this.emitSeed++);
      const a = reflAngle + (s - 0.5) * 0.85;
      const len = 0.58 + s * 0.52;
      this.ribbons.ricochet(
        x + ux * 0.04, y, z + uz * 0.04,
        x + Math.cos(a) * len, y + 0.08 + s * 0.26, z + Math.sin(a) * len,
        palette, 0.040, 0.088 + s * 0.03, 1.55,
      );
    }

    // Tiny dust/concrete fleck chips
    const flecks = this.low ? 1 : 3;
    for (let i = 0; i < flecks; i++) {
      const s = hash1(this.emitSeed++);
      const a = reflAngle + (s - 0.5) * 1.4;
      const spd = 2.0 + s * 2.4;
      this.particles.spawn({
        kind: ParticleKind.SootFleck,
        palette: 'smoke',
        x: x + ux * 0.05, y, z: z + uz * 0.05,
        vx: Math.cos(a) * spd, vy: 1.2 + s * 1.4, vz: Math.sin(a) * spd,
        size: 0.045, life: 0.22, gravity: 11.0,
      });
    }

    emitCastPulse(x, z, 1.6, VFX_PALETTE[palette].lightHex, 0.26 * this.flashScale, 0.08, this.low);
    this.feedback.flash?.({
      position: this.tmpPos.set(x + ux * 0.06, y, z + uz * 0.06),
      color: VFX_PALETTE[palette].lightHex,
      intensity: 4.5 * this.flashScale,
      radius: 2.0,
      duration: 0.065,
      priority: 1,
    });
  }

  /** Exposed / precision / plate-broken critical accent: element-tinted razor X-glint + flying shards on break. */
  emitCritAccent(x: number, y: number, z: number, angle: number, palette: VfxPaletteId = 'ballistic', plateBroken = false): void {
    if (this.disposed) return;
    const fx = Math.cos(angle), fz = Math.sin(angle);
    this.stamps.spawn({
      kind: StampKind.ImpactStar,
      palette,
      x, y: y + 0.04, z,
      scale0: 0.28,
      scale1: plateBroken ? 0.68 : 0.58,
      overshoot: 1.28,
      rotation: Math.PI * 0.25,
      life: 0.11,
      orient: StampOrient.Billboard,
      erodeStart: 0.22,
      inkWidth: 0.012,
      seed: 0.25,
      hdr: 1.58,
    });
    const lines = this.low ? 2 : 5;
    for (let i = 0; i < lines; i++) {
      const a = angle + Math.PI + (i - (lines - 1) * 0.5) * 0.52;
      this.particles.spawn({
        kind: ParticleKind.SpeedLine,
        palette,
        x, y, z,
        vx: Math.cos(a) * 14.8,
        vy: 0.9 + hash1(this.emitSeed++) * 1.8,
        vz: Math.sin(a) * 14.8,
        size: 0.068,
        life: 0.12,
        drag: 5.5,
        stretch: 4.0,
        hdr: 1.48,
      });
    }
    if (plateBroken) {
      const shards = this.low ? 2 : 6;
      for (let i = 0; i < shards; i++) {
        const s = hash1(this.emitSeed++);
        const a = angle + Math.PI + (s - 0.5) * 2.4;
        const spd = 4.2 + hash1(this.emitSeed++) * 4.2;
        this.particles.spawn({
          kind: ParticleKind.Shard,
          palette: 'breacher',
          x, y, z,
          vx: Math.cos(a) * spd,
          vy: 2.2 + s * 2.8,
          vz: Math.sin(a) * spd,
          size: 0.088,
          life: 0.36 + s * 0.18,
          gravity: 12.2,
          drag: 1.2,
          bounce: 0.50,
          spin: 16 * (s > 0.5 ? 1 : -1),
          midRgb: [0.36, 0.42, 0.50],
          coreRgb: [0.78, 0.84, 0.92],
          hdr: 1.18,
        });
      }
      if (!this.low) {
        for (let i = 0; i < 3; i++) {
          const s = hash1(this.emitSeed++);
          const a = -angle + (s - 0.5) * 2.0;
          const spd = 3.2 + s * 2.8;
          this.meshes.spawn({
            kind: 'rock_chunk', palette: 'breacher',
            x: x - fx * 0.1, y: Math.max(0.32, y), z: z - fz * 0.1,
            vx: Math.cos(a) * spd, vy: 3.4 + s * 2.2, vz: Math.sin(a) * spd,
            gravity: 12.5, drag: 1.0, scale0: 0.42, scale1: 0.36,
            spinX: 11 * (s > 0.5 ? 1 : -1), spinY: 8, spinZ: -10,
            life: 0.48, dissolveStart: 0.55, hdr: 1.05,
            midRgb: [0.30, 0.36, 0.44], coreRgb: [0.74, 0.82, 0.90],
          });
        }
      }
    }
    this.feedback.flash?.({
      position: this.tmpPos.set(x, y, z),
      color: VFX_PALETTE[palette].lightHex,
      intensity: (plateBroken ? 12 : 9.5) * this.flashScale,
      radius: plateBroken ? 3.6 : 2.8,
      duration: 0.088,
      priority: 3,
    });
  }

  /** Mass-scaled directional kinetic kill-blow burst (0.14s) for non-elemental kills. */
  emitKillBurst(x: number, y: number, z: number, angle: number, family = 'crawler', palette: VfxPaletteId = 'ballistic'): void {
    if (this.disposed) return;
    const mass = family === 'crawler' ? 0.72 : (family === 'brute' || family === 'carrier' || family === 'warden' || family === 'matron') ? 1.42 : 0.96;
    const fx = Math.cos(angle), fz = Math.sin(angle);
    const seed = hash1(this.emitSeed++);

    // Tight hot burst flash oriented perpendicular to killing blow
    this.stamps.spawn({
      kind: StampKind.ImpactStar,
      palette,
      x, y, z,
      scale0: 0.28 * mass,
      scale1: 0.58 * mass,
      overshoot: 1.24,
      rotation: seed * Math.PI,
      life: 0.115,
      orient: StampOrient.NormalAligned,
      normalX: -fx,
      normalY: 0.22,
      normalZ: -fz,
      erodeStart: 0.24,
      inkWidth: 0.012,
      seed,
      hdr: 1.45,
    });

    // Exit jet sparks & speed lines along killing angle
    const exitLines = this.low ? 2 : Math.round(5 * Math.min(1.4, mass));
    for (let i = 0; i < exitLines; i++) {
      const s = hash1(this.emitSeed++);
      const a = angle + (s - 0.5) * 0.95;
      const spd = (6.8 + s * 6.2) * Math.min(1.3, mass);
      this.particles.spawn({
        kind: i % 2 === 0 ? ParticleKind.SpeedLine : ParticleKind.Spark,
        palette,
        x: x + fx * 0.14, y, z: z + fz * 0.14,
        vx: Math.cos(a) * spd,
        vy: 1.2 + s * 2.8,
        vz: Math.sin(a) * spd,
        size: 0.052 * Math.min(1.3, mass),
        life: 0.13 + s * 0.06,
        drag: 3.4,
        stretch: 3.5,
        hdr: 1.35,
      });
    }

    // Dark chitin chunks bursting outward
    const chunks = this.low ? 1 : Math.round(3 * mass);
    for (let i = 0; i < chunks; i++) {
      const s = hash1(this.emitSeed++);
      const a = angle + (s - 0.5) * 1.9;
      const spd = 2.8 + hash1(this.emitSeed++) * 3.8;
      const sz = (0.34 + s * 0.24) * Math.min(1.25, mass);
      this.meshes.spawn({
        kind: 'rock_chunk', palette: 'smoke',
        x, y: Math.max(0.28, y), z,
        vx: Math.cos(a) * spd, vy: 2.8 + s * 2.4, vz: Math.sin(a) * spd,
        gravity: 13.0, drag: 1.1, scale0: sz, scale1: sz * 0.85,
        spinX: (s - 0.5) * 14, spinY: 9, spinZ: (hash1(this.emitSeed++) - 0.5) * 14,
        life: 0.44 + s * 0.14, dissolveStart: 0.55, hdr: 0.85,
        midRgb: [0.07, 0.05, 0.08], coreRgb: [0.22, 0.14, 0.18],
      });
    }

    emitCastPulse(x, z, 2.4 * Math.min(1.35, mass), VFX_PALETTE[palette].lightHex, 0.36 * this.flashScale, 0.14, this.low);
  }

  /** Wall-slam impact: wall-normal-aligned crescent, concrete shards, scorch crack, and 3D rock chips. */
  emitWallSlam(x: number, y: number, z: number, nx: number, nz: number, heavy = true): void {
    if (this.disposed) return;
    const angle = Math.atan2(nz, nx);
    const seed = hash1(this.emitSeed++);
    this.stamps.spawn({
      kind: StampKind.ShockCrescent,
      palette: 'breacher',
      x: x + nx * 0.10, y, z: z + nz * 0.10,
      scale0: heavy ? 0.62 : 0.42,
      scale1: heavy ? 1.28 : 0.86,
      overshoot: 1.22,
      rotation: 0,
      life: 0.18,
      orient: StampOrient.NormalAligned,
      normalX: nx,
      normalY: 0,
      normalZ: nz,
      erodeStart: 0.26,
      inkWidth: 0.032,
      seed,
      hdr: 1.18,
    });
    this.stamps.spawn({
      kind: StampKind.ScorchCrack,
      palette: 'smoke',
      x: x + nx * 0.22, y: DECK_Y_DECAL, z: z + nz * 0.22,
      scale0: 0.65, scale1: heavy ? 1.22 : 0.85,
      life: 0.58, orient: StampOrient.Deck, erodeStart: 0.5, inkWidth: 0.056,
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
        size: 0.082, life: 0.34, gravity: 12, drag: 1.4, bounce: 0.45,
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
        x: x + nx * 0.22, y: y + 0.08, z: z + nz * 0.22,
        vx: nx * 1.0, vy: 0.6, vz: nz * 1.0,
        scale0: 0.42, scale1: 0.88, life: 0.24,
        erodeStart: 0.32, inkWidth: 0.026, seed, hdr: 0.92,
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
