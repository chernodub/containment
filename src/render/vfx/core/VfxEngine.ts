import * as T from 'three';
import { CasterVisibility } from '../../abilities/CasterVisibility';
import { emitCastPulse } from '../../lighting/CastPulse';
import { VFX_PALETTE, type VfxPaletteId } from './VfxPalette';
import { DECK_Y_BURST, DECK_Y_DECAL, hash1 } from './VfxMotion';
import { VfxStampPool, StampKind, StampOrient, type PersistentStampSpec } from './VfxStampPool';
import { VfxRibbonPool, RibbonOrient, type PersistentRibbonSpec } from './VfxRibbonPool';
import { VfxParticlePool, ParticleKind } from './VfxParticlePool';
import { VfxMeshPool, type PersistentMeshSpec } from './VfxMeshPool';

export type WeaponImpactTier = 'light' | 'medium' | 'heavy' | 'blast';

export interface ImpactOptions {
  weapon?: 'pistol' | 'rifle' | 'shotgun' | 'plasma' | 'rocket';
  pellets?: number;
  pierce?: boolean;
  lethal?: boolean;
  crit?: boolean;
  fleshHit?: boolean;
  normalX?: number;
  normalZ?: number;
}

export interface MuzzleOptions {
  precision?: boolean;
  heatFraction?: number;
  skipLight?: boolean;
}

const MAX_PENDING_CASINGS = 16;
interface PendingCasing {
  active: boolean;
  delay: number;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  size: number;
  life: number;
  spin: number;
  stretch: number;
  palette: VfxPaletteId;
  midRgb: readonly [number, number, number];
  coreRgb: readonly [number, number, number];
  hdr: number;
}

export interface VfxFeedback {
  flash?: (event: { position: T.Vector3; color: number; intensity: number; radius: number; duration: number; priority: number }) => void;
  shockwave?: (event: { position: T.Vector3; radius: number; strength: number; duration: number }) => void;
  heat?: (event: { position: T.Vector3; radius: number; strength: number; duration: number }) => void;
  implode?: (event: { position: T.Vector3; radius: number; strength: number; duration: number }) => void;
  bounce?: (event: { position: T.Vector3; radius: number; color: number; strength: number; duration: number }) => void;
}

/**
 * Combat, ability and reward effects share instanced stamps, ribbons,
 * particles and a solid mesh program. The renderer owns their clocks,
 * graphics settings, priority texture and preparation lifetime.
 */
export class VfxEngine {
  readonly root = new T.Group();
  readonly stamps: VfxStampPool;
  readonly ribbons: VfxRibbonPool;
  readonly particles: VfxParticlePool;
  readonly meshes: VfxMeshPool;
  readonly casterVisibility = new CasterVisibility();

  private low = false;
  private reducedMotion = false;
  private flashScale = 1;
  private feedback: VfxFeedback = {};
  private camera?: T.Camera;
  private disposed = false;
  private readonly tmpPos = new T.Vector3();
  private emitSeed = 1;
  private readonly pendingCasings: PendingCasing[] = Array.from({ length: MAX_PENDING_CASINGS }, () => ({
    active: false, delay: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
    size: 0.078, life: 3.8, spin: 18, stretch: 2.0, palette: 'breacher',
    midRgb: [0.85, 0.62, 0.18], coreRgb: [1.0, 0.95, 0.72], hdr: 1.08,
  }));
  private pendingCasingCursor = 0;
  private vfxTime = 0;
  private animationTime = 0;
  private readonly lightHistory: Array<{ x: number; z: number; t: number }> = [];

  private canEmitLight(x: number, z: number, cooldown = 0.12, radiusSq = 6.25): boolean {
    const now = this.vfxTime;
    let write = 0;
    let blocked = false;
    for (let i = 0; i < this.lightHistory.length; i++) {
      const entry = this.lightHistory[i];
      if (now - entry.t > 0.25) continue;
      if (now - entry.t < cooldown) {
        const dx = entry.x - x, dz = entry.z - z;
        if (dx * dx + dz * dz <= radiusSq) blocked = true;
      }
      this.lightHistory[write++] = entry;
    }
    this.lightHistory.length = write;
    if (blocked) return false;
    if (this.lightHistory.length < 24) {
      this.lightHistory.push({ x, z, t: now });
    }
    return true;
  }

  constructor(parent: T.Object3D, emptyPriorityTexture: T.Texture) {
    this.root.name = 'vfx-gkip-engine';
    parent.add(this.root);
    this.stamps = new VfxStampPool(this.root, emptyPriorityTexture, this.casterVisibility);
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
  get elapsedTime(): number { return this.vfxTime; }
  /** Shared time for continuous motion. Lifetimes and gameplay cues keep real time. */
  get motionTime(): number { return this.animationTime; }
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

  upsertPersistentStamp(key: string, spec: PersistentStampSpec): void {
    if (this.disposed) return;
    this.stamps.upsertPersistent(key, spec);
  }

  upsertPersistentRibbon(key: string, spec: PersistentRibbonSpec): void {
    if (this.disposed) return;
    this.ribbons.upsertPersistentRibbon(key, spec);
  }

  upsertPersistentMesh(key: string, spec: PersistentMeshSpec): void {
    if (this.disposed) return;
    this.meshes.upsertPersistentMesh(key, spec);
  }

  update(dt: number, camera?: T.Camera): void {
    if (this.disposed) return;
    if (camera) this.camera = camera;
    const step = Number.isFinite(dt) ? Math.max(0, Math.min(0.1, dt)) : 0;
    for (let i = 0; i < MAX_PENDING_CASINGS; i++) {
      const c = this.pendingCasings[i];
      if (!c.active) continue;
      c.delay -= step;
      if (c.delay <= 0) {
        c.active = false;
        this.particles.spawn({
          kind: ParticleKind.ShellCasing,
          palette: c.palette,
          x: c.x, y: c.y, z: c.z,
          vx: c.vx, vy: c.vy, vz: c.vz,
          size: c.size,
          life: c.life,
          gravity: 11.8,
          drag: 0.8,
          bounce: 0.42,
          spin: c.spin,
          stretch: c.stretch,
          midRgb: c.midRgb,
          coreRgb: c.coreRgb,
          hdr: c.hdr,
        });
      }
    }
    this.vfxTime += step;
    this.animationTime += step * (this.reducedMotion ? 0.25 : 1);
    this.stamps.endPersistentFrame(step);
    this.ribbons.endPersistentFrame(step);
    this.meshes.endPersistentFrame(step);
    this.stamps.update(step, this.animationTime, this.camera);
    this.ribbons.update(step, this.animationTime, this.camera);
    this.particles.update(step, this.camera);
    this.meshes.update(step, this.animationTime);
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
    opts?: MuzzleOptions,
  ): void {
    if (this.disposed) return;
    const fx = Math.cos(angle), fz = Math.sin(angle);
    const rx = -fz, rz = fx;
    const seed = hash1(this.emitSeed++);

    const isPistol = weaponId === 'pistol';
    const isShotgun = weaponId === 'shotgun';
    const isPlasma = weaponId === 'plasma' || palette === 'plasma';
    const isRocket = weaponId === 'rocket';
    const isPrecision = !!(isPistol && opts?.precision);
    const heat = isPlasma ? Math.max(0, Math.min(1, opts?.heatFraction ?? 0)) : 0;
    const scaleBoost = isPrecision ? 1.22 : isPlasma ? (1 + heat * 0.38) : 1;
    const hdrBoost = isPrecision ? 1.24 : isPlasma ? (1 + heat * 0.35) : 1;

    const pal = VFX_PALETTE[palette];
    const plasmaMid: readonly [number, number, number] | undefined = isPlasma && heat > 0.02
      ? [
          pal.mid[0] + (0.62 - pal.mid[0]) * heat,
          pal.mid[1] + (1.0 - pal.mid[1]) * heat,
          pal.mid[2] + (0.98 - pal.mid[2]) * heat,
        ]
      : undefined;
    const plasmaCore: readonly [number, number, number] | undefined = isPlasma && heat > 0.02
      ? [
          pal.core[0] + (1.0 - pal.core[0]) * heat,
          pal.core[1] + (1.0 - pal.core[1]) * heat,
          pal.core[2] + (1.0 - pal.core[2]) * heat,
        ]
      : isPrecision ? [1.0, 0.99, 0.93] : undefined;

    const flareScale0 = (isPistol ? 0.41 : isShotgun ? 0.66 : isRocket ? 0.86 : isPlasma ? 0.57 : 0.53 * power) * scaleBoost;
    const flareScale1 = (isPistol ? 0.59 : isShotgun ? 1.04 : isRocket ? 1.23 : isPlasma ? 0.89 : 0.76 * power) * scaleBoost;
    const flareAspect = isPistol ? 1.29 : isShotgun ? 1.26 : isRocket ? 1.32 : isPlasma ? 1.42 : 1.56;
    const flareLife = isPistol ? 0.096 : isShotgun ? 0.126 : isRocket ? 0.145 : isPlasma ? 0.105 : 0.095;
    const flareKind = isPistol ? StampKind.PistolFlash : isShotgun ? StampKind.ScatterFlash : StampKind.MuzzleFlare;
    const forwardOffset = flareScale1 * flareAspect * 0.36;
    const mx = x + fx * forwardOffset;
    const mz = z + fz * forwardOffset;

    // Horizontal flare aligned along barrel vector
    this.stamps.spawn({
      kind: isPlasma ? StampKind.ElectricBurst : flareKind,
      palette,
      x: mx,
      y,
      z: mz,
      scale0: flareScale0,
      scale1: flareScale1,
      overshoot: 1.06,
      aspect: flareAspect,
      rotation: -angle,
      life: flareLife,
      orient: StampOrient.Deck,
      erodeStart: 0.32,
      inkWidth: 0.012,
      seed,
      hdr: Math.min(1.18, 1.10 * hdrBoost),
      midRgb: plasmaMid,
      coreRgb: plasmaCore,
    });

    // Crossed upright aim-aligned flare so muzzle reads volumetrically from every camera angle
    if (!isPlasma) {
      this.stamps.spawn({
        kind: flareKind,
        palette,
        x: mx,
        y,
        z: mz,
        scale0: flareScale0 * 0.84,
        scale1: flareScale1 * 0.84,
        overshoot: 1.06,
        aspect: flareAspect,
        rotation: 0,
        life: flareLife,
        orient: StampOrient.NormalAligned,
        normalX: rx,
        normalY: 0,
        normalZ: rz,
        erodeStart: 0.32,
        inkWidth: 0.012,
        seed,
        hdr: Math.min(1.16, 1.08 * hdrBoost),
        coreRgb: plasmaCore,
      });
    }

    // Tight barrel-exit diamond glint
    this.stamps.spawn({
      kind: StampKind.ImpactStar,
      palette,
      x: x + fx * 0.08,
      y,
      z: z + fz * 0.08,
      scale0: (isPistol ? 0.24 : isShotgun ? 0.40 : isPlasma ? 0.32 : 0.28) * scaleBoost,
      scale1: (isPistol ? 0.34 : isShotgun ? 0.56 : isPlasma ? 0.46 : 0.40) * scaleBoost,
      overshoot: 1.06,
      rotation: isPlasma ? 0 : seed * Math.PI,
      life: isPistol ? 0.090 : isShotgun ? 0.090 : isRocket ? 0.105 : 0.095,
      orient: StampOrient.Billboard,
      erodeStart: 0.28,
      inkWidth: 0.010,
      seed: isPlasma ? 0.25 : seed,
      hdr: Math.min(1.18, 1.14 * hdrBoost),
      midRgb: plasmaMid,
      coreRgb: plasmaCore,
    });

    // Precision pistol warm ivory glint
    if (isPrecision) {
      this.particles.spawn({
        kind: ParticleKind.StarGlint,
        palette: 'ballistic',
        x: x + fx * 0.12, y, z: z + fz * 0.12,
        vx: fx * 0.8, vy: 0.2, vz: fz * 0.8,
        size: 0.20, life: 0.10,
        coreRgb: [1.0, 0.99, 0.94],
        hdr: 1.18,
      });
    }

    // Concussive ring & ember cone STRICTLY on rocket REAR BACKBLAST (-0.38m behind breech)
    if (isRocket) {
      const bx = x - fx * 0.38;
      const bz = z - fz * 0.38;
      this.stamps.spawn({
        kind: StampKind.ShockCrescent,
        palette,
        x: bx,
        y,
        z: bz,
        scale0: 0.50,
        scale1: 1.08,
        overshoot: 1.06,
        rotation: 0,
        life: 0.16,
        orient: StampOrient.NormalAligned,
        normalX: -fx,
        normalY: 0,
        normalZ: -fz,
        erodeStart: 0.30,
        inkWidth: 0.024,
        seed,
        hdr: 1.08,
      });
      const emberCount = this.low ? 3 : 8;
      for (let i = 0; i < emberCount; i++) {
        const s1 = hash1(this.emitSeed++), s2 = hash1(this.emitSeed++);
        const ea = angle + Math.PI + (s1 - 0.5) * 0.96;
        const espd = 4.5 + s2 * 5.0;
        this.particles.spawn({
          kind: ParticleKind.Ember,
          palette: 'pyro',
          x: bx, y: y + (s1 - 0.5) * 0.12, z: bz,
          vx: Math.cos(ea) * espd,
          vy: 0.4 + s2 * 1.4,
          vz: Math.sin(ea) * espd,
          size: 0.055 + s1 * 0.032,
          life: 0.18 + s2 * 0.16,
          gravity: 3.5,
          drag: 3.2,
          stretch: 2.2,
          hdr: 1.15,
        });
      }
    }

    // Crisp warm directional smoke wisp on shotgun & backblast smoke on rocket (never pistol/rifle/plasma)
    if ((isRocket || isShotgun) && !this.low) {
      this.stamps.spawn({
        kind: StampKind.SmokePuff,
        palette: 'smoke',
        x: x + fx * (isRocket ? -0.44 : 0.46),
        y: y + 0.04,
        z: z + fz * (isRocket ? -0.44 : 0.46),
        vx: fx * (isRocket ? -2.2 : 1.75),
        vy: 0.62,
        vz: fz * (isRocket ? -2.2 : 1.75),
        scale0: isRocket ? 0.48 : 0.38,
        scale1: isRocket ? 0.96 : 0.86,
        life: 0.26,
        erodeStart: 0.28,
        inkWidth: 0.020,
        seed,
        midRgb: isShotgun ? [0.42, 0.34, 0.26] : undefined,
        coreRgb: isShotgun ? [0.76, 0.62, 0.46] : undefined,
        hdr: 0.92,
      });
    }

    // Forward muzzle sparks / plasma glints
    const sparkCount = this.low
      ? (isShotgun ? 6 : isPistol ? 2 : 3)
      : isPistol ? 5 : isShotgun ? 16 : isRocket ? 8 : isPlasma ? 5 : 7;
    for (let i = 0; i < sparkCount; i++) {
      const s = hash1(this.emitSeed++);
      const s2 = hash1(this.emitSeed++);
      const fanT = sparkCount > 1 ? (i / (sparkCount - 1)) * 2 - 1 : 0;
      const spread = isShotgun
        ? fanT * 0.48 + (s - 0.5) * 0.30 // stratified fan across cone
        : (s - 0.5) * (isPistol ? 0.44 : 0.58);
      const spd = (isShotgun ? 6.2 + s2 * 8.8 : 6.4 + s2 * 7.0) * Math.max(0.85, power * 0.9);
      const sa = angle + spread;
      const latOff = isShotgun ? fanT * 0.07 : 0;
      this.particles.spawn({
        kind: isPlasma && i % 2 === 0 ? ParticleKind.StarGlint : ParticleKind.Spark,
        palette,
        x: x + fx * 0.14 + rx * latOff,
        y,
        z: z + fz * 0.14 + rz * latOff,
        vx: Math.cos(sa) * spd,
        vy: isShotgun ? (s - 0.35) * 2.5 : 0.2 + s2 * 1.2,
        vz: Math.sin(sa) * spd,
        size: isShotgun ? 0.046 + s * 0.032 : isPistol ? 0.042 + s * 0.020 : 0.048 + s * 0.026,
        life: isShotgun ? 0.095 + s2 * 0.068 : 0.105 + s * 0.065,
        gravity: isPlasma ? 0 : 4.8,
        drag: isShotgun ? 3.8 : 3.4,
        stretch: isPlasma && i % 2 === 0 ? 1.0 : isShotgun ? 2.1 + s * 1.4 : 2.9,
        hdr: 1.12,
        midRgb: plasmaMid,
        coreRgb: plasmaCore,
      });
    }

    // Persistent gleaming shell casing ejected from weapon socket (shotgun delayed 0.29s for pump sync!)
    if (ejectShell && !isPlasma && !isRocket) {
      const s = hash1(this.emitSeed++);
      const ex = ejectPos ? ejectPos.x : x - fx * 0.28 + rx * 0.14;
      const ey = ejectPos ? ejectPos.y : y + 0.04;
      const ez = ejectPos ? ejectPos.z : z - fz * 0.28 + rz * 0.14;
      const shellLife = this.low ? 1.6 : 3.8;
      const shellSize = isShotgun ? 0.105 : isPistol ? 0.065 : 0.078;
      const svx = rx * (isShotgun ? 2.9 : 2.3 + s * 1.1) - fx * 0.55;
      const svy = (isShotgun ? 2.8 : 2.2) + s * 0.85;
      const svz = rz * (isShotgun ? 2.9 : 2.3 + s * 1.1) - fz * 0.55;
      const sspin = 18 * (s > 0.5 ? 1 : -1);
      const sstretch = isShotgun ? 2.1 : 1.85;
      if (isShotgun) {
        const slot = this.pendingCasings[this.pendingCasingCursor];
        this.pendingCasingCursor = (this.pendingCasingCursor + 1) % MAX_PENDING_CASINGS;
        slot.active = true;
        slot.delay = 0.29;
        slot.x = ex; slot.y = ey; slot.z = ez;
        slot.vx = svx; slot.vy = svy; slot.vz = svz;
        slot.size = shellSize;
        slot.life = shellLife;
        slot.spin = sspin;
        slot.stretch = sstretch;
        slot.palette = 'hostileStrike';
        slot.midRgb = [0.62, 0.045, 0.038];
        slot.coreRgb = [1.0, 0.72, 0.30];
        slot.hdr = 1.08;
      } else {
        this.particles.spawn({
          kind: ParticleKind.ShellCasing,
          palette: 'breacher',
          x: ex,
          y: ey,
          z: ez,
          vx: svx,
          vy: svy,
          vz: svz,
          size: shellSize,
          life: shellLife,
          gravity: 11.8,
          drag: 0.8,
          bounce: 0.42,
          spin: sspin,
          stretch: sstretch,
          midRgb: [0.85, 0.62, 0.18],
          coreRgb: [1.0, 0.95, 0.72],
          hdr: 1.08,
        });
      }
    }

    // Single ownership: DepthRenderer.muzzle owns the smooth barrel glow light.
    void lightIntensity;
  }

  /** Crisp ink-rimmed zipping VfxRibbonPool projectile needle. */
  emitTracer(
    x0: number, y0: number, z0: number,
    x1: number, y1: number, z1: number,
    palette: VfxPaletteId = 'ballistic',
    width = 0.046,
    life = 0.065,
    hdr = 1.12,
  ): void {
    if (this.disposed) return;
    this.ribbons.tracer(x0, y0, z0, x1, y1, z1, palette, width, Math.max(0.065, life), Math.min(1.18, hdr));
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

    // Keep bullets tight to the surface. The ion spray opens towards the
    // shooter so a side-on view can still see the charge break apart.
    const ion = isPlasma && !isBlast;
    const s0 = ion ? .48 : isLight ? .21 : isBlast ? .42 : isHeavy ? .38 : .27;
    const s1 = ion ? (isHeavy ? 1.57 : 1.23) : isLight ? .40 : isBlast ? .78 : isHeavy ? .71 : .51;
    const flashLife = ion ? .187 : isLight ? .095 : isBlast ? .155 : isHeavy ? .125 : .105;

    this.stamps.spawn({
      kind: ion ? StampKind.IonSplash : StampKind.ImpactStar,
      palette,
      x, y, z,
      scale0: s0,
      scale1: s1,
      overshoot: 1.06,
      rotation: ion ? -back : seed * Math.PI,
      life: flashLife,
      orient: ion ? StampOrient.Deck : StampOrient.NormalAligned,
      normalX: nx,
      normalY: 0.18,
      normalZ: nz,
      erodeStart: 0.30,
      inkWidth: 0.012,
      seed,
      hdr: this.low ? 1.02 : 1.16,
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
          life: 0.095 + i * 0.014,
          orient: StampOrient.NormalAligned,
          normalX: nx, normalY: 0.15, normalZ: nz,
          erodeStart: 0.28,
          inkWidth: 0.010,
          seed: s,
          delay: i * 0.010,
          hdr: 1.12,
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
        size: isHeavy ? .36 : .28,
        life: .17,
        hdr: 1.14,
      });
      if (!this.low) {
        const rx = -fz, rz = fx;
        const side = seed > 0.5 ? 1 : -1;
        this.ribbons.lightningBolt(
          x - rx * side * .34, y - .12, z - rz * side * .34,
          x + rx * side * .43, y + .24, z + rz * side * .43,
          palette, .062, .16, seed * 19, 0, 0, 1.16,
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
        life: 0.24,
        orient: StampOrient.Deck,
        erodeStart: 0.36,
        inkWidth: 0.0,
        seed,
        hdr: 0.84,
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
        size: isBlast ? 0.070 : isHeavy ? 0.056 : isLight ? 0.038 : 0.046,
        life: isBlast ? 0.16 : isHeavy ? 0.13 : 0.105,
        drag: 5.8,
        stretch: 3.8,
        hdr: 1.12,
      });
    }

    // Directional entry sparks (reflected back along normal)
    const sparkCount = this.low ? (isHeavy ? 6 : isLight ? 3 : 4) : isBlast ? 16 : isHeavy ? 14 : isLight ? 6 : 9;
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
        hdr: 1.10,
      });
    }

    // Exit spray streaks on heavy / pierce / lethal flesh hits + crisp droplets on non-lethal rifle hits
    if ((isHeavy || opts?.pierce || opts?.lethal) && !isBlast) {
      const exitCount = this.low ? 3 : 7;
      for (let i = 0; i < exitCount; i++) {
        const s = hash1(this.emitSeed++);
        const a = angle + (s - 0.5) * 0.62;
        const spd = 7.6 + s * 4.8;
        this.particles.spawn({
          kind: ParticleKind.Spark,
          palette,
          x: x + fx * 0.18, y, z: z + fz * 0.18,
          vx: Math.cos(a) * spd,
          vy: 0.6 + (s - 0.3) * 1.9,
          vz: Math.sin(a) * spd,
          size: 0.040 + s * 0.020,
          life: 0.13 + s * 0.07,
          gravity: 9.5,
          drag: 2.4,
          stretch: 3.4,
          hdr: 1.08,
        });
      }
    } else if (!isBlast && opts?.weapon === 'rifle') {
      const exitCount = this.low ? 1 : 3;
      for (let i = 0; i < exitCount; i++) {
        const s = hash1(this.emitSeed++);
        const a = angle + (s - 0.5) * 0.46;
        const spd = 6.2 + s * 3.4;
        this.particles.spawn({
          kind: ParticleKind.Shard,
          palette: 'hostileStrike',
          x: x + fx * 0.16, y, z: z + fz * 0.16,
          vx: Math.cos(a) * spd,
          vy: 0.8 + s * 1.4,
          vz: Math.sin(a) * spd,
          size: 0.046 + s * 0.018,
          life: 0.16 + s * 0.09,
          gravity: 11.5,
          drag: 2.0,
          bounce: 0.32,
          midRgb: [0.34, 0.018, 0.032],
          coreRgb: [0.68, 0.12, 0.15],
          hdr: 1.05,
        });
      }
    }

    // Dark chitin chips (oxblood/bone tint) on every flesh hit + 3D rock_chunk on non-lethal shotgun (>=3) & rifle crits
    if (opts?.fleshHit !== false && !isBlast) {
      const chipCount = this.low ? 1 : 2 + (seed > 0.45 ? 1 : 0);
      for (let i = 0; i < chipCount; i++) {
        const s1 = hash1(this.emitSeed++), s2 = hash1(this.emitSeed++);
        const a = back + (s1 - 0.5) * 1.7;
        const spd = 3.2 + s2 * 3.8;
        this.particles.spawn({
          kind: ParticleKind.Shard,
          palette: 'smoke',
          x, y, z,
          vx: Math.cos(a) * spd,
          vy: 1.8 + s2 * 2.4,
          vz: Math.sin(a) * spd,
          size: 0.058 + s1 * 0.026,
          life: 0.24 + s2 * 0.14,
          gravity: 12.2,
          drag: 1.4,
          bounce: 0.40,
          spin: 14 * (s1 > 0.5 ? 1 : -1),
          midRgb: [0.18, 0.028, 0.036],
          coreRgb: [0.58, 0.46, 0.40],
          hdr: 0.96,
        });
      }
      const heavyShotgunChunk = isShotgun && (opts?.pellets ?? 1) >= 3 && !opts?.lethal;
      const heavyRifleCritChunk = opts?.weapon === 'rifle' && !!opts?.crit;
      if (!this.low && (heavyShotgunChunk || heavyRifleCritChunk)) {
        for (let i = 0; i < 2; i++) {
          const s = hash1(this.emitSeed++);
          const a = angle + (s - 0.5) * 1.6;
          const spd = 3.0 + s * 3.2;
          this.meshes.spawn({
            kind: 'rock_chunk',
            palette: 'smoke',
            x: x + fx * 0.08, y: Math.max(0.28, y), z: z + fz * 0.08,
            vx: Math.cos(a) * spd, vy: 2.6 + s * 2.2, vz: Math.sin(a) * spd,
            gravity: 12.8, drag: 1.1,
            scale0: 0.34 + s * 0.14, scale1: 0.28 + s * 0.12,
            spinX: (s - 0.5) * 13, spinY: 8, spinZ: (hash1(this.emitSeed++) - 0.5) * 13,
            life: 0.42 + s * 0.14, dissolveStart: 0.56, hdr: 0.92,
            midRgb: [0.16, 0.030, 0.040],
            coreRgb: [0.56, 0.42, 0.38],
          });
        }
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

    // Spatial/temporal coalesced bounce light strictly on heavy/blast impacts (never routine hits!)
    if ((isHeavy || isBlast) && this.canEmitLight(x, z)) {
      emitCastPulse(
        x, z,
        isBlast ? 3.2 : 2.4,
        VFX_PALETTE[palette].lightHex,
        (isBlast ? 0.36 : 0.22) * this.flashScale,
        isBlast ? 0.26 : 0.18,
        this.low,
      );
      if (isBlast) {
        this.feedback.flash?.({
          position: this.tmpPos.set(x, y, z),
          color: VFX_PALETTE[palette].lightHex,
          intensity: 6.5 * this.flashScale,
          radius: 3.8,
          duration: 0.20,
          priority: 3,
        });
      }
    }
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
    options?: { decal?: boolean; chunks?: boolean; distortion?: boolean; flameLicks?: number; source?: 'grenade' | 'rocket' },
  ): void {
    if (this.disposed) return;
    const r = Math.max(1.1, radius);
    const seed = hash1(this.emitSeed++);
    const pal = VFX_PALETTE[palette];
    const isAcid = palette === 'hostileAcid';
    const isCryo = palette === 'cryo';
    const coverRow = this.casterVisibility.burst(x, z, r, this.vfxTime);
    const rocket = palette === 'pyro' && options?.source === 'rocket';
    const grenade = palette === 'pyro' && options?.source === 'grenade';

    // Keep the ignition centred. The rocket's rolling shell stretches along
    // the projected shot, while the grenade lifts above a low metal spray.
    if (palette === 'pyro' || palette === 'breacher') {
      let rotation = (seed-.5)*.37;
      if (rocket) {
        const shot = this.tmpPos.set(Math.cos(angle), 0, Math.sin(angle));
        if (this.camera) shot.transformDirection(this.camera.matrixWorldInverse);
        rotation = (this.camera ? Math.atan2(shot.y, shot.x) : -angle) - Math.PI / 2;
      }
      this.stamps.spawn({
        kind: StampKind.Fireball, palette, coverRow, x, y: Math.min(1.13,.53+.14*r), z,
        scale0: r * 1.14, scale1: r * 1.79, aspect: rocket ? .62 : grenade ? .84 : 1,
        vy: grenade ? 3.1 : rocket ? .68 : 1.39,
        rotation, spin: .43*(seed-.5), seed,
        life: .39, erodeStart: .39, hdr: this.low ? .95 : 1.04,
      });
    }

    // Beat 1: smooth hit-flash star + floor bounce + shockwave (SceneLighting owns explosion light!)
    this.stamps.spawn({
      kind: isAcid ? StampKind.AcidSplash : StampKind.ImpactStar,
      palette, coverRow,
      x, y: Math.max(0.48, y), z,
      scale0: r * 0.62,
      scale1: r * 1.42,
      overshoot: 1.06,
      rotation: seed * Math.PI,
      life: 0.20,
      erodeStart: 0.30,
      inkWidth: 0.012,
      seed,
      hdr: this.low ? 1.02 : 1.15,
    });
    if (this.canEmitLight(x, z)) {
      emitCastPulse(x, z, r * 2.0, pal.lightHex, 0.42 * this.flashScale, 0.32, this.low);
    }
    if (options?.distortion !== false && !this.reducedMotion) {
      this.feedback.shockwave?.({
        position: this.tmpPos.set(x, 0.1, z),
        radius: r * 1.15,
        strength: 0.28 * this.flashScale,
        duration: 0.36,
      });
    }

    // Beat 2: hollow expanding ShockRing + angled FlameLick crown + tumbling 3D rock_chunks + radial spray
    this.stamps.spawn({
      kind: StampKind.ShockRing, coverRow,
      palette,
      x, y: DECK_Y_BURST, z,
      scale0: r * 0.32,
      scale1: r * 2.18,
      life: 0.32,
      orient: StampOrient.Deck,
      erodeStart: 0.38,
      inkWidth: 0.0,
      seed,
      hdr: 0.86,
    });

    // Low keeps the leading jet and one shoulder even with only two slots.
    const ejectAngle = (i: number, count: number, jitter: number) => {
      const offset = hash1(this.emitSeed++) - .5;
      return rocket ? angle + (i % 2 ? -1 : 1) * i / count + offset * (i ? .38 : .09)
        : angle + (i / count) * Math.PI * 2 + offset * jitter;
    };
    const licks = this.low ? 2 : (options?.flameLicks ?? 4);
    if (!isAcid) {
      for (let i = 0; i < licks; i++) {
        const a = ejectAngle(i, licks, .79);
        const size = hash1(this.emitSeed++);
        const jet = rocket && i === 0;
        const dist = r * (jet ? .41 : grenade ? .11 + size * .14 : .19 + size * .23);
        this.stamps.spawn({
          kind: isCryo ? StampKind.FrostHex : StampKind.FlameLick, coverRow,
          palette,
          x: x + Math.cos(a) * dist,
          y: isCryo ? DECK_Y_BURST + 0.01 : 0.48 + hash1(this.emitSeed++) * 0.28,
          z: z + Math.sin(a) * dist,
          vx: Math.cos(a) * 1.8,
          vy: isCryo ? 0 : (grenade ? 2.85 : rocket ? .24 : 1.1) + hash1(this.emitSeed++) * .9,
          vz: Math.sin(a) * 1.8,
          scale0: r * .42,
          scale1: r * (jet ? 1.26 : .73+.53*size),
          aspect: rocket ? .59 : grenade ? .78 : 1,
          rotation: rocket ? -a - Math.PI / 2 : isCryo ? a : Math.cos(a) * (grenade ? -.37 : -.84),
          life: .26 + size*.12,
          orient: isCryo || rocket ? StampOrient.Deck : StampOrient.Billboard,
          overshoot: 1.06,
          erodeStart: 0.32,
          inkWidth: 0.075,
          delay: (rocket ? .004 : grenade ? .052 : .025) + i * .018,
          hdr: 1.10,
        });
      }
    }

    // Fire clips to the cover mask. Loose fragments kick back from a close
    // bulkhead instead of carrying the whole spray through it.
    const recoil = rocket && this.casterVisibility.distance(coverRow, angle) < r * .7 ? Math.PI : 0;
    if (options?.chunks !== false) {
      const chunks = this.low ? 2 : 5;
      for (let i = 0; i < chunks; i++) {
        const a = ejectAngle(i, chunks, .5) + recoil;
        const spd = 2.8 + hash1(this.emitSeed++) * 3.4;
        const sz = .27 + hash1(this.emitSeed++) * .53;
        this.meshes.spawn({
          kind: isCryo ? 'ice_shard' : 'rock_chunk',
          palette: isCryo ? 'cryo' : 'breacher',
          x: x + Math.cos(a) * 0.35,
          y: 0.22,
          z: z + Math.sin(a) * 0.35,
          vx: Math.cos(a) * spd,
          vy: (3.6 + hash1(this.emitSeed++) * 2.8) * (grenade ? .4 : 1),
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
          midRgb: isCryo ? undefined : [.066,.048,.062],
          coreRgb: isCryo ? undefined : [1.32,.38,.064],
        });
      }
    }

    const lineCount = this.low ? 3 : 8;
    for (let i = 0; i < lineCount; i++) {
      const a = ejectAngle(i, lineCount, grenade ? .72 : .3) + recoil;
      const spd = 8.5 + hash1(this.emitSeed++) * 6.5;
      this.particles.spawn({
        kind: ParticleKind.SpeedLine,
        palette,
        x, y: 0.48, z,
        vx: Math.cos(a) * spd,
        vy: (1.2 + hash1(this.emitSeed++) * 2.4) * (grenade ? .22 : 1),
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
      const a = rocket && i % 4 !== 3 ? angle + recoil + (s1 - .5) * 2.1 : s1 * Math.PI * 2;
      const spd = 3.8 + s2 * 6.5;
      this.particles.spawn({
        kind: isAcid ? ParticleKind.AcidDrop : isCryo ? ParticleKind.Shard : ParticleKind.Spark,
        palette,
        x, y: 0.38, z,
        vx: Math.cos(a) * spd,
        vy: (2.4 + s2 * 4.2) * (grenade ? .18 : 1),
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

    // Soot curls up the grenade column or rolls off either side of the jet.
    const puffCount = this.low ? 2 : 5;
    for (let i = 0; i < puffCount; i++) {
      const size = hash1(this.emitSeed++);
      const a = rocket ? angle + (i % 2 ? -1 : 1) * (.44 + .81*size)
        : (i / puffCount) * Math.PI * 2 + seed * 1.3 + .52*size;
      const dist = r * (grenade ? .12+.15*size : .39+.19*size);
      this.stamps.spawn({
        kind: StampKind.SmokePuff, coverRow,
        palette: 'smoke',
        x: x + Math.cos(a) * dist,
        y: 0.34 + (i % 2) * 0.18,
        z: z + Math.sin(a) * dist,
        vx: Math.cos(a) * 1.35,
        vy: (grenade ? 3.6 : .75) + hash1(this.emitSeed++) * .55,
        vz: Math.sin(a) * 1.35,
        scale0: r * 0.34,
        scale1: r * (.53+.31*size),
        life: .32+.17*size,
        erodeStart: .34,
        inkWidth: 0.024,
        seed: hash1(this.emitSeed++),
        hdr: 0.94,
        delay: .086 + i * .017,
      });
    }

    if (options?.decal !== false) {
      this.stamps.spawn({
        kind: isCryo ? StampKind.FrostHex : isAcid ? StampKind.AcidSplash : StampKind.ScorchCrack, coverRow,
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
      scale1: 0.42,
      overshoot: 1.06,
      rotation: Math.PI * 0.25 + (seed - 0.5) * 0.4,
      life: 0.11,
      orient: StampOrient.NormalAligned,
      normalX: ux,
      normalY: 0.20,
      normalZ: uz,
      erodeStart: 0.28,
      inkWidth: 0.010,
      seed,
      hdr: 1.16,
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
        life: 0.16 + s2 * 0.16,
        gravity: 13.5,
        drag: 1.8,
        bounce: 0.52,
        stretch: 3.9,
        hdr: 1.15,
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
        'ballistic', 0.048, 0.12 + s * 0.04, 1.18,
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

    if (this.canEmitLight(x, z)) {
      emitCastPulse(x, z, 2.0, VFX_PALETTE.ballistic.lightHex, 0.22 * this.flashScale, 0.18, this.low);
    }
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
      life: 0.095,
      orient: StampOrient.NormalAligned,
      normalX: ux,
      normalY: 0,
      normalZ: uz,
      erodeStart: 0.28,
      inkWidth: 0.010,
      seed,
      hdr: 1.12,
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
        life: 0.15 + s2 * 0.14,
        gravity: 13.0,
        drag: 1.6,
        bounce: 0.50,
        stretch: 3.6,
        hdr: 1.12,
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
        palette, 0.040, 0.10 + s * 0.03, 1.15,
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
    // No LightPool / CastPulse on routine wall ricochets.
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
      scale1: plateBroken ? 0.64 : 0.54,
      overshoot: 1.06,
      rotation: Math.PI * 0.25,
      life: 0.14,
      orient: StampOrient.Billboard,
      erodeStart: 0.28,
      inkWidth: 0.012,
      seed: 0.25,
      hdr: 1.16,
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
        size: 0.064,
        life: 0.14,
        drag: 5.5,
        stretch: 4.0,
        hdr: 1.15,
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
    // Single ownership: no duplicate LightPool.flash on crit accent.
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
      scale1: 0.56 * mass,
      overshoot: 1.06,
      rotation: seed * Math.PI,
      life: 0.145,
      orient: StampOrient.NormalAligned,
      normalX: -fx,
      normalY: 0.22,
      normalZ: -fz,
      erodeStart: 0.28,
      inkWidth: 0.012,
      seed,
      hdr: 1.15,
    });

    // Exit jet sparks & speed lines along killing angle
    const exitLines = this.low ? 3 : Math.round(9 * mass);
    for (let i = 0; i < exitLines; i++) {
      const s = hash1(this.emitSeed++);
      const a = angle + (s - 0.5) * 1.05;
      const spd = (7.0 + s * 6.5) * Math.min(1.35, mass);
      this.particles.spawn({
        kind: i % 2 === 0 ? ParticleKind.SpeedLine : ParticleKind.Spark,
        palette,
        x: x + fx * 0.14, y, z: z + fz * 0.14,
        vx: Math.cos(a) * spd,
        vy: 1.2 + s * 3.0,
        vz: Math.sin(a) * spd,
        size: 0.056 * Math.min(1.35, mass),
        life: 0.14 + s * 0.07,
        drag: 3.4,
        stretch: 3.6,
        hdr: 1.40,
      });
    }

    // Rich oxblood/bone chitin chunks bursting outward
    const chunks = this.low ? 2 : Math.round(5 * mass);
    for (let i = 0; i < chunks; i++) {
      const s = hash1(this.emitSeed++);
      const a = angle + (s - 0.5) * 2.0;
      const spd = 3.0 + hash1(this.emitSeed++) * 4.2;
      const sz = (0.36 + s * 0.26) * Math.min(1.25, mass);
      this.meshes.spawn({
        kind: 'rock_chunk', palette: 'smoke',
        x, y: Math.max(0.28, y), z,
        vx: Math.cos(a) * spd, vy: 3.0 + s * 2.5, vz: Math.sin(a) * spd,
        gravity: 13.0, drag: 1.1, scale0: sz, scale1: sz * 0.85,
        spinX: (s - 0.5) * 14, spinY: 9, spinZ: (hash1(this.emitSeed++) - 0.5) * 14,
        life: 0.48 + s * 0.16, dissolveStart: 0.56, hdr: 0.92,
        midRgb: [0.22, 0.025, 0.038], coreRgb: [0.64, 0.48, 0.42],
      });
    }

    if (this.canEmitLight(x, z)) {
      emitCastPulse(x, z, 2.2 * Math.min(1.35, mass), VFX_PALETTE[palette].lightHex, 0.22 * this.flashScale, 0.18, this.low);
    }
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
      scale1: heavy ? 1.24 : 0.84,
      overshoot: 1.06,
      rotation: 0,
      life: 0.20,
      orient: StampOrient.NormalAligned,
      normalX: nx,
      normalY: 0,
      normalZ: nz,
      erodeStart: 0.28,
      inkWidth: 0.032,
      seed,
      hdr: 1.12,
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
    if (this.canEmitLight(x, z)) {
      emitCastPulse(x, z, heavy ? 3.0 : 2.0, VFX_PALETTE.breacher.lightHex, 0.28 * this.flashScale, 0.22, this.low);
    }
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
      scale1: 1.72,
      overshoot: 1.06,
      rotation: -angle,
      life: 0.22,
      orient: StampOrient.Deck,
      erodeStart: 0.30,
      inkWidth: 0.072,
      seed,
      hdr: 1.10,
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

    if (this.canEmitLight(x0, z0)) {
      emitCastPulse(x0, z0, 3.0, VFX_PALETTE[palette].lightHex, 0.26 * this.flashScale, 0.22, this.low);
    }
  }

  clear(): void {
    this.animationTime = 0;
    this.vfxTime = 0;
    for (let i = 0; i < MAX_PENDING_CASINGS; i++) this.pendingCasings[i].active = false;
    this.pendingCasingCursor = 0;
    this.lightHistory.length = 0;
    this.casterVisibility.clear();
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
    this.casterVisibility.dispose();
    this.root.removeFromParent();
  }
}
