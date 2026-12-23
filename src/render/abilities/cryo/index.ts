import type { AbilityEvent, AbilityZoneSnapshot, DeployableSnapshot } from '../../../game/abilities/contract';
import type { ElementKit } from '../ElementKit';
import { ELEMENT_COLORS, UNIT, type AbilityFrame, type AbilityPresentation } from '../types';
import { FxMode, type FxSlot } from '../FlagshipFx';
import type { EnemySnapshot } from '../../../game/enemies/EnemySystem';
import { authoredVariation } from '../GraphicLanguage';
import { ShellMode } from '../../vfx/VolumetricVfxShaders';
import {
  spawnCryoCelBurst,
  spawnCryoCelNova,
  spawnCryoCelRail,
} from '../../vfx/divisionCelFx';

const ICE = ELEMENT_COLORS.cryo;
const CORE = 0xf4fbff;
const PRISM = 0x2f9eff;
const TAU = Math.PI * 2;
const EMPTY_ZONES: readonly AbilityZoneSnapshot[] = [];
const EMPTY_DEPLOYABLES: readonly DeployableSnapshot[] = [];
const EMPTY_ENEMIES: readonly EnemySnapshot[] = [];
const PULSE_CAPACITY = 24;
const WALL_SECTIONS = [0, .11, .24, .39, .57, .72, .87, 1] as const;
const LOW_WALL_SECTIONS = [0, .17, .39, .61, .82, 1] as const;
type ColdWave = { live: boolean; x: number; z: number; radius: number; age: number; life: number; shatter: boolean; aftermath: boolean; vortex?: boolean; vortexRadius?: number };
type ZoneClock = { id: number; pulse: number; seen: boolean; fx?: FxSlot; fxSeed?: number };
type WallState = { id: number; health: number; flash: number; seen: boolean };

/** Four Cryo signatures + 4 augments composed exclusively from the shared, prewarmed instance pools. */
class CryoPresentation implements AbilityPresentation {
  private readonly deposits = Array.from({ length: 7 }, () => ({ zone: -1, x: 0, z: 0, born: 0, next: 0, live: false }));
  private waves: ColdWave[] = Array.from({ length: PULSE_CAPACITY }, () => ({ live: false, x: 0, z: 0, radius: 1, age: 0, life: 1, shatter: false, aftermath: false }));
  private zones: ZoneClock[] = Array.from({ length: 24 }, () => ({ id: -1, pulse: 0, seen: false, fx: undefined, fxSeed: -1 }));
  private walls: WallState[] = Array.from({ length: 8 }, () => ({ id: -1, health: 0, flash: 0, seen: false }));
  private cursor = 0;
  private mistAge = 0;
  private emitMist = false;
  private disposed = false;

  constructor(private readonly kit: ElementKit) {}

  event(event: AbilityEvent, x: number, y: number): void {
    if (this.disposed || !Number.isFinite(x) || !Number.isFinite(y)) return;
    const k = this.kit, px = x / UNIT, pz = y / UNIT;
    if (event.ability === 'frost-trail') {
      if (event.phase === 'dash-start') {
        k.burst(px, .12, pz, 'cryo', 10, 1.4, .45);
        const dir = event.angle ?? 0;
        for (let i = 0; i < (k.low ? 0 : 4); i++) {
          const a = dir + Math.PI + (i - 1.5) * 0.35;
          k.spawnBoonMesh({ kind: 'vfx_ice_shard', x: px, y: 0.25, z: pz, vx: Math.cos(a) * 3.8, vy: 1.8, vz: Math.sin(a) * 3.8, gravity: -12, scale: 0.17, endScale: 0.28, spinX: 8, spinY: 6, life: 0.38, color: 0x2278bd, rimColor: 0x7ef2ff, roughness: 0.12, subsurface: 0.9, hdr: 2.2, curve: 'burst' });
        }
        if (Number.isFinite(event.targetX) && Number.isFinite(event.targetY)) {
          k.beam(px, .075, pz, event.targetX! / UNIT, .075, event.targetY! / UNIT, CORE, .06, .18, false);
        }
      } else if (event.phase === 'dash-end') {
        const tx = (event.targetX ?? x) / UNIT, tz = (event.targetY ?? y) / UNIT;
        this.wave(tx, tz, .85, .45, false);
        k.burst(tx, .12, tz, 'cryo', 12, 1.7, .65);
        if (k.celSink) {
          spawnCryoCelRail(k.celSink, px, pz, tx, tz, px + pz, 0.30);
          spawnCryoCelBurst(k.celSink, tx, tz, 1.5, tx + tz, 1, true, 0.85);
        }
        const dir = event.angle ?? 0;
        k.spawnBoonMesh({ kind: 'vfx_crystal_cluster', x: tx, y: 0.02, z: tz, scale: [0.32, 0.56, 0.32], endScale: 1.06, rotY: dir, life: 0.44, color: 0x165e9c, rimColor: 0x7ef2ff, roughness: 0.14, subsurface: 0.92, emissiveCore: 0.85, hdr: 2.2, curve: 'hold' });
        for (let i = 0; i < (k.low ? 0 : 6); i++) {
          const a = dir + Math.PI + (i - 2.5) * 0.32;
          k.spawnBoonMesh({ kind: 'vfx_ice_shard', x: tx, y: 0.22, z: tz, vx: Math.cos(a) * 4.4, vy: 2.1, vz: Math.sin(a) * 4.4, gravity: -12, scale: 0.18, endScale: 0.24, spinX: 9, spinY: 7, life: 0.42, color: 0x2278bd, rimColor: 0x7ef2ff, roughness: 0.12, subsurface: 0.9, hdr: 2.2, curve: 'burst' });
        }
        k.flash(tx, tz, ICE, 7, 3.5, 2, .14);
        k.distort(tx, tz, 1.4, -.0025, .22);
      }
      return;
    }
    if (event.ability === 'cryo-nova' && event.phase === 'burst' && event.transformation === 'shard-harvest') {
      // ★ Shard Harvest: sculpted sapphire 3D homing obelisk darts curving out of shattered corpse into victims!
      const targets = event.targets ?? [];
      k.draw('spark', px, .8, pz, 0.8, 0.8, 1, CORE, 0.85);
      k.flash(px, pz, CORE, 13, 4.5, 3, .18);
      k.distort(px, pz, 2.2, -.0035, .25);
      if (k.celSink) spawnCryoCelBurst(k.celSink, px, pz, 1.6, px + pz, 2, true, 0.82);
      for (let i = 0; i < targets.length; i++) {
        const tx = targets[i].x / UNIT, tz = targets[i].y / UNIT;
        const dx = tx - px, dz = tz - pz, dist = Math.hypot(dx, dz) || 1;
        const dir = Math.atan2(dz, dx);
        k.beam(px, .72, pz, tx, .72, tz, CORE, .048, .28, false);
        k.beam(px, .75, pz, tx, .75, tz, 0x38b6ff, .092, .24, false);
        k.spawnBoonMesh({
          kind: 'vfx_crystal_obelisk', x: px, y: .78, z: pz,
          vx: (dx / dist) * (dist / 0.22) * 1.16, vy: 0.3, vz: (dz / dist) * (dist / 0.22) * 1.16,
          gravity: 0, scale: [0.18, 0.56, 0.18], endScale: 0.85,
          rotY: -dir, rotZ: -Math.PI / 2, spinX: k.reducedMotion ? 0 : 16,
          life: 0.26, color: 0x165e9c, rimColor: 0x7ef2ff, roughness: 0.12, subsurface: 0.92, emissiveCore: 0.85, hdr: 2.3, fresnel: 2.5, curve: 'hold',
        });
        if (!k.low) {
          for (let s = 0; s < 3; s++) {
            const sa = dir + s * 2.1;
            k.spawnBoonMesh({
              kind: 'vfx_ice_shard', x: tx, y: .72, z: tz,
              vx: Math.cos(sa) * 4.5, vy: 2.2, vz: Math.sin(sa) * 4.5, gravity: -12,
              scale: 0.16, endScale: 0.22, spinX: 9, spinY: 7, life: 0.38,
              color: 0x2278bd, rimColor: 0x7ef2ff, roughness: 0.12, subsurface: 0.9, hdr: 2.2, curve: 'burst',
            });
          }
        }
      }
      return;
    }
    if (event.ability === 'cryo-nova' && event.phase === 'impact') {
      const radius = (event.radius ?? 210) / UNIT;
      const isVortex = event.augment === 'spreading-nova';
      const vortexR = isVortex ? (event.vortexRadius ?? 260) / UNIT : 0;
      this.wave(px, pz, radius, .78, false, true, isVortex, vortexR);
      k.ringEjecta(px, pz, radius, 'cryo');
      const shock = k.fx.spawn(FxMode.Shock, px, pz, .42);
      shock.param = 1; shock.range = radius; shock.h0 = .07; shock.color = ICE; shock.intensity = .38;
      const frost = k.fx.spawn(FxMode.Frost, px, pz, 6.5);
      frost.range = radius; frost.h0 = .036; frost.color = ICE;
      if (k.celSink) spawnCryoCelNova(k.celSink, px, pz, Math.max(2.0, radius * 0.78), px + pz, isVortex, false);
      k.spawnBoonMesh({
        kind: 'vfx_shock_torus', x: px, y: 0.18, z: pz,
        scale: 0.68, endScale: Math.max(1.2, radius * 0.85 / 0.68),
        life: 0.44, color: 0x1b7ed6, rimColor: 0x7ef2ff,
        mode: ShellMode.Cryo, fresnel: 2.1, cover: 0.56, hdr: 2.25, curve: 'burst',
      });

      if (isVortex) {
        k.spawnBoonMesh({
          kind: 'vfx_vortex_funnel', x: px, y: 0.04, z: pz,
          scale: [Math.min(2.2, vortexR * 0.45), 2.1, Math.min(2.2, vortexR * 0.45)],
          endScale: 0.72, spinY: 8.5, life: 0.56,
          color: 0x1b7ed6, rimColor: 0x7ef2ff, mode: ShellMode.Cryo, fresnel: 1.75, cover: 0.58, hdr: 2.3, curve: 'implode',
        });
        const chips = k.low ? 0 : 9;
        for (let i = 0; i < chips; i++) {
          const a = (i * TAU) / chips;
          const cr = Math.max(1.2, Math.min(radius * 0.9, vortexR * 0.78));
          const rx = Math.cos(a), rz = Math.sin(a);
          k.spawnBoonMesh({
            kind: 'vfx_ice_shard', x: px + rx * cr, y: 0.45 + (i % 3) * 0.14, z: pz + rz * cr,
            vx: -rx * 4.5 - rz * 3.2, vy: 0, vz: -rz * 4.5 + rx * 3.2,
            gravity: 0, scale: 0.22, endScale: 0.45, spinX: 8, spinY: 10,
            life: 0.36, color: 0x2278bd, rimColor: 0x7ef2ff, roughness: 0.12, subsurface: 0.92, hdr: 2.2, curve: 'implode',
          });
        }
      }
      const clusters = k.low ? 3 : 6;
      for (let i = 0; i < clusters; i++) {
        const a = (i * TAU) / clusters + 0.2;
        const dist = radius * 0.72;
        k.spawnBoonMesh({
          kind: i % 2 === 0 ? 'vfx_crystal_cluster' : 'vfx_crystal_obelisk',
          x: px + Math.cos(a) * dist, y: 0.02, z: pz + Math.sin(a) * dist,
          scale: [0.34, 0.72 + (i % 3) * 0.18, 0.34], endScale: 1.04,
          rotX: Math.sin(a) * 0.34, rotZ: -Math.cos(a) * 0.34, rotY: a,
          life: 0.62, color: 0x165e9c, rimColor: 0x7ef2ff, roughness: 0.14, subsurface: 0.92, emissiveCore: 0.85, hdr: 2.25, curve: 'hold',
        });
      }
      if (!k.low) {
        for (let i = 0; i < 8; i++) {
          const a = (i * TAU) / 8 + 0.3, spd = 5.2 + (i % 3) * 1.4;
          k.spawnBoonMesh({
            kind: 'vfx_ice_shard', x: px + Math.cos(a) * 0.35, y: 0.48, z: pz + Math.sin(a) * 0.35,
            vx: Math.cos(a) * spd, vy: 1.8 + (i % 3) * 0.6, vz: Math.sin(a) * spd,
            gravity: -11, scale: 0.18, endScale: 0.25, spinX: 9, spinY: 8,
            life: 0.52, color: 0x2278bd, rimColor: 0x7ef2ff, roughness: 0.12, subsurface: 0.9, hdr: 2.2, curve: 'burst',
          });
        }
      }
      k.flash(px, pz, CORE, isVortex ? 20 : 18, Math.min(12, radius + 2), 4, .16);
      k.distort(px, pz, isVortex ? vortexR : radius, isVortex ? -.007 : -.0055, .50);
      k.camera(.23);
    } else if (event.ability === 'glacier') {
      if (event.phase === 'impact') {
        const tx = (event.targetX ?? x) / UNIT, tz = (event.targetY ?? y) / UNIT;
        k.burst(tx, .1, tz, 'cryo', 18, 2.1, .65);
        const spurs = k.low ? 2 : 5;
        for (let i = 0; i < spurs; i++) {
          const a = (event.angle ?? 0) + (i % 2 === 0 ? 0 : Math.PI) + ((i - 2) * 0.22);
          k.spawnBoonMesh({
            kind: i % 2 === 0 ? 'vfx_crystal_cluster' : 'vfx_crystal_obelisk',
            x: tx + Math.cos(a) * 0.6, y: 0.02, z: tz + Math.sin(a) * 0.6,
            scale: [0.28, 0.62, 0.28], rotX: Math.sin(a) * 0.32, rotZ: -Math.cos(a) * 0.32, rotY: a,
            life: 0.5, color: 0x165e9c, rimColor: 0x7ef2ff, roughness: 0.14, subsurface: 0.92, emissiveCore: 0.85, hdr: 2.25, curve: 'burst',
          });
        }
        k.flash(tx, tz, ICE, 11, 5.5, 3, .22);
        k.distort(tx, tz, 2.2, -.003, .25);
        k.camera(.2);
      } else if (event.phase === 'burst') {
        const radius = (event.radius ?? 150) / UNIT;
        this.wave(px, pz, radius, .85, true);
        k.debris(px, pz, radius, 'cryo', 18);
        k.burst(px, .9, pz, 'cryo', 10, 5.5, 1.3);
        k.spawnBoonMesh({
          kind: 'vfx_shock_torus', x: px, y: 0.16, z: pz,
          scale: Math.max(0.55, radius * 0.48), endScale: 1.9,
          life: 0.46, color: 0x1b7ed6, rimColor: 0x7ef2ff, mode: ShellMode.Cryo, fresnel: 2.1, cover: 0.56, hdr: 2.25, curve: 'burst',
        });
        const prisms = k.low ? 3 : 8;
        for (let i = 0; i < prisms; i++) {
          const a = i * 2.39996, spd = 5 + (i % 4) * 1.3;
          k.spawnBoonMesh({
            kind: 'vfx_crystal_obelisk', x: px, y: 0.65, z: pz,
            vx: Math.cos(a) * spd, vy: 2.5 + (i % 3) * 1.1, vz: Math.sin(a) * spd,
            gravity: -15, scale: [0.22, 0.58, 0.22], endScale: 0.28, spinX: 7, spinY: 9,
            life: 0.65, color: 0x165e9c, rimColor: 0x7ef2ff, roughness: 0.14, subsurface: 0.92, hdr: 2.25, curve: 'burst',
          });
        }
        if (!k.low) {
          for (let i = 0; i < 10; i++) {
            const a = i * 2.39996 + 0.5, spd = 6 + (i % 4);
            k.spawnBoonMesh({
              kind: 'vfx_ice_shard', x: px, y: 0.6, z: pz,
              vx: Math.cos(a) * spd, vy: 3.2, vz: Math.sin(a) * spd,
              gravity: -15, scale: 0.18, endScale: 0.22, spinX: 11, spinY: 8,
              life: 0.6, color: 0x2278bd, rimColor: 0x7ef2ff, roughness: 0.12, subsurface: 0.9, hdr: 2.2, curve: 'burst',
            });
          }
        }
        const frost = k.fx.spawn(FxMode.Frost, px, pz, 7);
        frost.range = radius; frost.color = ICE; frost.intensity = .35;
        k.distort(px, pz, radius, -.0055, .55);
        k.flash(px, pz, CORE, 20, radius + 2, 4, .18);
        k.camera(.3);
        if (k.celSink) spawnCryoCelBurst(k.celSink, px, pz, Math.max(2.2, radius * 0.8), px + pz, 3, true, 0.96);
      }
    } else if (event.ability === 'whiteout') {
      if (event.phase === 'burst') {
        k.burst(px, .35, pz, 'cryo', 8, 1.4, .45);
        if (k.celSink) spawnCryoCelNova(k.celSink, px, pz, 4.2, px + pz, false, true);
      }
    }
  }

  private wave(x: number, z: number, radius: number, life: number, shatter: boolean, aftermath = false, vortex = false, vortexRadius = 0): void {
    const wave = this.waves[this.cursor++ % this.waves.length];
    wave.live = true; wave.x = x; wave.z = z; wave.radius = radius; wave.life = life; wave.age = 0; wave.shatter = shatter; wave.aftermath = aftermath;
    wave.vortex = vortex; wave.vortexRadius = vortexRadius;
  }

  hasLiveEffects(): boolean { return this.waves.some(p => p.live) || this.zones.some(p => p.id >= 0) || this.walls.some(p => p.id >= 0); }

  update(frame: AbilityFrame): void {
    if (this.disposed || !frame.visible) return;
    const k = this.kit, dt = frame.dt;
    this.mistAge += dt;
    this.emitMist = dt > 0 && this.mistAge >= (k.low ? .15 : .065);
    if (this.emitMist) this.mistAge %= k.low ? .15 : .065;
    let whiteout: AbilityZoneSnapshot | undefined;
    for (const zone of frame.snapshot?.zones ?? EMPTY_ZONES) if (zone.ability === 'whiteout' && zone.remainingMs > 0) { whiteout = zone; break; }
    for (const wave of this.waves) {
      if (!wave.live) continue;
      wave.age += dt;
      if (wave.age >= wave.life + (wave.aftermath ? 2.2 : 0)) { wave.live = false; continue; }
      const progress = Math.min(1, wave.age / wave.life);
      const travel = .12 + .88 * (1 - (1 - Math.min(1, wave.age / .24)) ** 3);
      const radius = wave.radius * travel;
      const insideStorm = whiteout && Math.hypot(wave.x - whiteout.x / UNIT, wave.z - whiteout.y / UNIT) + wave.radius < whiteout.radius / UNIT;
      const localYield = insideStorm && wave.age > .10 ? .16 : wave.aftermath ? .38 : 1;
      const fade = (1 - progress) * (.45 + .55 * k.flashIntensity) * localYield;
      const count = k.low ? 8 : 24;
      for (let i = 0; i < count && wave.age < wave.life; i++) {
        const seed = i * 1.873, angle = (i + Math.sin(seed) * .32) * TAU / count;
        const c = Math.cos(angle), s = Math.sin(angle);
        const size = .10 + Math.sin(seed * 3.1) ** 2 * .15;
        k.draw('shard', wave.x + c * Math.max(0, radius - size * 1.65), .15 + Math.sin(i * 1.7) ** 2 * .18, wave.z + s * Math.max(0, radius - size * 1.65),
          size, size * (wave.shatter ? 3.6 : 2.7), size * .8, i % 3 ? ICE : CORE, fade * .85, angle + Math.sin(seed * 2.3) * .55, .1 + Math.sin(seed) * .12);

      }
      if (wave.vortex && wave.age < 0.48) {
        // Panel 04 (VORTEX NOVA): 3 curved inward-spiraling ribbon arms hugging wave.radius toward hollow eye
        const vt = wave.age / 0.48;
        const vr = wave.radius * (0.9 - 0.56 * vt * vt);
        const swirl = k.reducedMotion ? 0 : vt * 2.4;
        const vFade = (1 - vt) * 0.94;
        for (let arm = 0; arm < 3; arm++) {
          const baseA = (arm * TAU) / 3 + swirl;
          const segs = k.low ? 4 : 7;
          for (let s = 0; s < segs; s++) {
            const a0 = baseA + s * 0.24;
            const a1 = a0 + 0.24;
            const r0 = vr * (1 - s * 0.085);
            const r1 = vr * (1 - (s + 1) * 0.085);
            k.ribbon(
              wave.x + Math.cos(a0) * r0, 0.22, wave.z + Math.sin(a0) * r0,
              wave.x + Math.cos(a1) * r1, 0.22, wave.z + Math.sin(a1) * r1,
              s < 2 ? CORE : s < 5 ? 0x38b6ff : PRISM, (0.085 - s * 0.008), vFade, false,
            );
          }
        }
      }
      if (wave.aftermath) this.obstacleCrystals(wave.x, wave.z, radius, localYield);
      if (wave.aftermath) {
        // Crystal spikes erupt from the deck where the front passes, in leaning clusters, then sink.
        const clusters = k.low ? 4 : 8, lingering = Math.min(1, (wave.life + 2.2 - wave.age) / 1.1);
        for (let i = 0; i < clusters; i++) {
          const a = i * 2.39996323 + .4, r = wave.radius * (.84 + ((i * .618034) % 1) * .12);
          const g0 = Math.min(1, Math.max(0, (radius - r) / .35)), growth = 1 - (1 - g0) ** 3;
          if (growth <= 0 || !k.supportsEffect(frame.game?.geometry, wave.x + Math.cos(a) * r, wave.z + Math.sin(a) * r, .18)) continue;
          const tall = (.5 + (i % 4) * .14) * growth * (.55 + .45 * lingering);
          for (let j = 0; j < (k.low ? 2 : 3); j++) {
            const ja = a + (j - 1) * .09, jr = r + (j - 1) * .08, h = tall * (j === 1 ? 1 : .62);
            k.draw('shard', wave.x + Math.cos(ja) * jr, h * .45, wave.z + Math.sin(ja) * jr,
              .08 + j % 2 * .03, h, .07, j === 1 ? CORE : ICE, lingering * .9 * localYield, -ja, (j - 1) * .35 + .25);
          }
        }
      }
    }
    for (const clock of this.zones) clock.seen = false;
    for (const state of this.walls) { state.seen = false; state.flash = Math.max(0, state.flash - dt * 5); }
    for (const zone of frame.snapshot?.zones ?? EMPTY_ZONES) {
      if (zone.remainingMs <= 0 || zone.element !== 'cryo') continue;
      if (zone.ability === 'frost-trail' && zone.shape === 'strip') this.frostStrip(zone, whiteout, frame);
      else if (zone.ability === 'whiteout') this.blizzard(zone, dt, frame);
    }
    const liveWalls: DeployableSnapshot[] = [];
    for (const wall of frame.snapshot?.deployables ?? EMPTY_DEPLOYABLES) {
      if (wall.kind === 'ice-wall' && wall.health > 0 && wall.remainingMs > 0) {
        this.glacier(wall, dt);
        liveWalls.push(wall);
      }
    }
    // Twin Glacier: shimmering crystalline frost-bridge connecting paired parallel ice walls!
    if (liveWalls.length >= 2) {
      for (let i = 0; i < liveWalls.length; i++) {
        for (let j = i + 1; j < liveWalls.length; j++) {
          const a = liveWalls[i], b = liveWalls[j];
          const sep = Math.hypot(b.x - a.x, b.y - a.y) / UNIT;
          if (sep > 3.5 || Math.abs(Math.cos(a.angle - b.angle)) < 0.92) continue;
          const ax = a.x / UNIT, az = a.y / UNIT, bx = b.x / UNIT, bz = b.y / UNIT;
          const alongX = -Math.sin(a.angle), alongZ = Math.cos(a.angle);
          const len = Math.min(a.length, b.length) / UNIT;
          const fade = Math.min(1, Math.min(a.remainingMs, b.remainingMs) / 250);
          k.frostFilm((ax + bx) * 0.5, (az + bz) * 0.5, len * 0.85, sep * 0.45, a.angle, 0.32 * fade);
          const offsets = k.low ? [-0.3, 0.3] : [-0.35, 0, 0.35];
          for (let s = 0; s < offsets.length; s++) {
            const off = offsets[s] * len;
            const shim = k.reducedMotion ? 0.55 : 0.45 + 0.25 * Math.sin(k.time * 4 + s);
            for (const h of [0.22, 0.72]) {
              k.ribbon(ax + alongX * off, h, az + alongZ * off, bx + alongX * off, h, bz + alongZ * off, CORE, 0.024, shim * fade, false);
            }
          }
          if (!k.low) {
            for (const w of [a, b]) {
              k.pushImmediateBoonMesh({ kind: 'vfx_crystal_obelisk', x: w.x / UNIT, y: 0.02, z: w.y / UNIT, scale: [0.16, 0.36, 0.16], rotY: -w.angle, color: 0x165e9c, rimColor: 0x7ef2ff, roughness: 0.14, subsurface: 0.92, emissiveCore: 0.85, hdr: 2.2 });
            }
          }
        }
      }
    }
    for (const clock of this.zones) if (!clock.seen) {
      if (clock.fx && clock.fx.seed === clock.fxSeed) clock.fx.live = false;
      clock.fx = undefined;
      clock.id = -1;
    }
    for (const state of this.walls) if (!state.seen) { state.id = -1; }
  }

  private frostStrip(zone: AbilityZoneSnapshot, whiteout: AbilityZoneSnapshot | undefined, frame: AbilityFrame): void {
    const k = this.kit, x = zone.x / UNIT, z = zone.y / UNIT;
    const dx = (zone.x2 - zone.x) / UNIT, dz = (zone.y2 - zone.y) / UNIT;
    const length = Math.hypot(dx, dz), direction = Math.atan2(dz, dx);
    const cx = Math.cos(direction), sz = Math.sin(direction), half = zone.width / UNIT / 2;
    if (half <= 0) return;
    const isRoad = zone.purpose === 'ice-road';
    const fade = Math.min(1, zone.remainingMs / 450), age = (zone.durationMs - zone.remainingMs) / 1000;
    let clock: ZoneClock | undefined;
    for (const item of this.zones) if (item.id === zone.id) { clock = item; break; }
    if (!clock) {
      for (const item of this.zones) if (item.id < 0) { clock = item; break; }
      if (clock) clock.id = zone.id;
    }
    if (clock) {
      clock.seen = true;
      if (!clock.fx?.live || clock.fx.mode !== FxMode.FrostStrip || clock.fx.seed !== clock.fxSeed) {
        clock.fx = k.fx.spawn(FxMode.FrostStrip, x, z, Math.max(.1, zone.remainingMs / 1000));
        clock.fxSeed = clock.fx.seed;
      }
      const ice = clock.fx;
      ice.x = x; ice.z = z; ice.angle = direction; ice.range = length; ice.inner = half;
      ice.age = age; ice.life = Math.max(.1, zone.durationMs / 1000);
      ice.h0 = isRoad ? .048 : .065; ice.color = ICE; ice.intensity = isRoad ? .60 : .75; ice.param = 1;
    }
    if (isRoad) {
      // ★ Ice Road: distinct traversable skating highway with specular edge rails, curb prisms & animated boost chevrons!
      const nx = -sz, nz = cx;
      const marine = frame.game?.player;
      const skating = !!(marine && Math.hypot(marine.x / UNIT - (x + dx * 0.5), marine.y / UNIT - (z + dz * 0.5)) <= Math.max(half, length * 0.5));
      for (const side of [-1, 1]) {
        const lat = side * half * 0.92;
        k.ribbon(x + nx * lat, 0.06, z + nz * lat, x + dx + nx * lat, 0.06, z + dz + nz * lat, CORE, 0.045, (skating ? 0.95 : 0.72) * fade, false);
        k.ribbon(x + nx * lat, 0.055, z + nz * lat, x + dx + nx * lat, 0.055, z + dz + nz * lat, ICE, 0.095, 0.42 * fade, false);
      }
      const perSide = k.low ? 2 : 5;
      for (let side of [-1, 1]) {
        for (let i = 0; i < perSide; i++) {
          const f = (i + 0.5) / perSide;
          k.pushImmediateBoonMesh({
            kind: 'vfx_crystal_obelisk',
            x: x + dx * f + nx * side * half * 0.96,
            y: 0.01,
            z: z + dz * f + nz * side * half * 0.96,
            scale: [0.16, 0.34, 0.18],
            rotX: nz * side * 0.38,
            rotZ: -nx * side * 0.38,
            rotY: -direction,
            color: 0x165e9c, rimColor: 0x7ef2ff, roughness: 0.14, subsurface: 0.92, emissiveCore: 0.85, hdr: skating ? 2.35 : 2.1,
          });
        }
      }
      const chevrons = k.low ? 3 : 5;
      const scroll = k.reducedMotion ? 0 : (age * 2.8) / Math.max(0.5, length);
      for (let i = 0; i < chevrons; i++) {
        const f = ((i / chevrons) + scroll) % 1;
        const px = x + dx * f, pz = z + dz * f;
        const cw = half * 0.65, back = 0.36;
        const cCol = skating ? CORE : ICE;
        k.ribbon(px - cx * back + nx * cw, 0.065, pz - sz * back + nz * cw, px + cx * 0.18, 0.065, pz + sz * 0.18, cCol, 0.036, (skating ? 0.95 : 0.65) * fade, false);
        k.ribbon(px - cx * back - nx * cw, 0.065, pz - sz * back - nz * cw, px + cx * 0.18, 0.065, pz + sz * 0.18, cCol, 0.036, (skating ? 0.95 : 0.65) * fade, false);
      }
      k.lightAt(zone.id, x + dx * .5, z + dz * .5, ICE, 1.4 * fade, 4.2);
      return;
    }
    // New contact retains its brief frost hit; settled coverage yields even on
    // unoccupied deck, with the exact capsule and its crystal edges unchanged.
    const covered = whiteout && Math.hypot(zone.x - whiteout.x, zone.y - whiteout.y) < whiteout.radius && Math.hypot(zone.x2 - whiteout.x, zone.y2 - whiteout.y) < whiteout.radius;
    const overlapYield = covered && age > .25 ? .22 : 1;
    const groundYield = overlapYield * (1 - .68 * Math.min(1, Math.max(0, (age - .25) / .12)));
    k.frostFilm(x + dx * .5, z + dz * .5, length, half, direction, fade * .62 * groundYield);
    // Broken fern seams describe the real capsule, with a dark open centre instead of a filled sheet.
    const count = k.low ? 6 : 13, perimeter = 2 * length + TAU * half;
    for (let i = 0; i < count; i++) {
      const seed = i * 2.731 + zone.id * .83, variation = Math.sin(seed * 2.1) ** 2;
      const path = perimeter * (i + .23 + Math.sin(seed) * .19) / count;
      const cluster = i % (k.low ? 2 : 4) === 1;
      const inset = half * (cluster ? .46 + variation * .06 : .63 + variation * .1);
      let along: number, lateral: number, tangent: number;
      if (path < length) { along = path; lateral = inset; tangent = 0; }
      else if (path < length + Math.PI * half) {
        const a = (path - length) / half;
        along = length + Math.sin(a) * inset; lateral = Math.cos(a) * inset; tangent = -a;
      } else if (path < 2 * length + Math.PI * half) {
        along = length - (path - length - Math.PI * half); lateral = -inset; tangent = Math.PI;
      } else {
        const a = (path - 2 * length - Math.PI * half) / half;
        along = -Math.sin(a) * inset; lateral = -Math.cos(a) * inset; tangent = Math.PI - a;
      }
      const px = x + cx * along - sz * lateral, pz = z + sz * along + cx * lateral;
      const size = Math.min(half * (cluster ? .22 : .13), (cluster ? .12 : .055) + variation * .075);
      const growth = k.reducedMotion ? 1 : Math.min(1, Math.max(.02, age * 10 - i * .035));
      const height = Math.min(half * (cluster ? .95 : .65), (cluster ? .4 : .14) + variation * .3) * growth;
      // Needles lean along the dash, never a repeated diamond paving pattern.
      if (!k.low && i % 3 === 0) {
        k.pushImmediateBoonMesh({
          kind: 'crystal', x: px, y: 0.02, z: pz,
          scale: [0.09, Math.min(0.54, height * 1.1), 0.09],
          rotX: Math.sin(direction) * 0.35, rotZ: -Math.cos(direction) * 0.35, rotY: -direction,
          color: ICE, rimColor: CORE, cover: 0.88, hdr: 2.2,
        });
      } else {
        k.draw('shard', px, height * .76 + .025, pz, size, height, size * .62,
          i % 5 ? ICE : CORE, fade * (.55 + variation * .25) * overlapYield, -direction + Math.sin(seed) * .7, .12, 21 + variation * 3);
      }
      if (cluster) {
        const shift = half * .12;
        k.draw('shard', px + Math.cos(direction) * shift, height * .42 + .025, pz + Math.sin(direction) * shift,
          size * .62, height * .52, size * .5, CORE, fade * .62 * overlapYield, -direction - .38, -.08, 22 + variation * 3);
      }
      if (i % (k.low ? 3 : 2) === 0) {
        const stamp = Math.min(half * .13, .10 + variation * .03);
        k.sprite('frost', px, .034, pz, stamp, stamp, ICE,
          fade * .62 * overlapYield, seed, 'ground', 0, -direction - tangent);
      }
      if (i % (k.low ? 3 : 2) === 0) {
        const t = length > 0 ? Math.max(0, Math.min(length, along)) : 0;
        const drift = k.reducedMotion ? 0 : Math.sin(age * 1.8 + seed) * half * .13;
        k.draw('smoke', x + cx * t - sz * drift, .12, z + sz * t + cx * drift,
          half * .52, .13 + variation * .075, .1, 0xa9d3e4, fade * .34 * groundYield);
      }
    }
    k.lightAt(zone.id, x + dx * .5, z + dz * .5, ICE, 1.1 * fade, 3);
  }

  private blizzard(zone: AbilityZoneSnapshot, dt: number, frame: AbilityFrame): void {
    const k = this.kit, x = zone.x / UNIT, z = zone.y / UNIT, radius = zone.radius / UNIT;
    const age = zone.durationMs - zone.remainingMs, fade = Math.min(1, zone.remainingMs / 600, age / 150);
    let clock: ZoneClock | undefined;
    for (const item of this.zones) if (item.id === zone.id) { clock = item; break; }
    if (!clock) {
      for (const item of this.zones) if (item.id === -1) { clock = item; item.id = zone.id; item.pulse = 0; break; }
    }
    if (clock) {
      clock.seen = true;
      const pulse = Math.floor(age / 2000);
      if (dt > 0 && pulse > clock.pulse) {
        clock.pulse = pulse;
        k.flash(x, z, ICE, 1.1, 4, 3, .1);
      }
    }
    const growth = Math.min(1, age / 150);
    const front = radius * growth;
    // Whiteout moves with the player. A cluster stays where it first grew and
    // melts as the field leaves it. Stagger replacements around the advancing edge.
    const count = k.low ? 4 : 7;
    for (let i = 0; i < count; i++) {
      const bed = this.deposits[i];
      if (bed.zone !== zone.id) {
        bed.zone = zone.id;
        bed.live = false;
        bed.next = 105 + i * 13;
      }
      if (!bed.live && age >= bed.next) {
        const a = i * 2.39996 + zone.id + bed.next * .00056;
        const reach = Math.max(0, front - .62 - .54 * authoredVariation(i + zone.id));
        bed.x = x + Math.cos(a) * reach;
        bed.z = z + Math.sin(a) * reach;
        bed.live = k.supportsEffect(frame.game?.geometry, bed.x, bed.z, .28);
        bed.born = age;
        bed.next = age + 260;
      }
      if (!bed.live) continue;
      const margin = front - Math.hypot(bed.x - x, bed.z - z);
      if (margin < .15) { bed.live = false; continue; }
      const strength = fade * Math.min(1, (margin - .15) / .64, (age - bed.born) / 170);
      if (strength <= 0) continue;
      const h = (.48 + .58 * authoredVariation(i + zone.id)) * strength;
      const angle = i * 2.39996 + zone.id;
      k.draw('shard', bed.x, h * .45, bed.z, .19, h, .12, ICE, strength, angle, .38);
      k.draw('shard', bed.x + .16, h * .33, bed.z, .105, h * .70, .09, CORE, strength, angle, -.16);
    }
    // Discontinuous banks follow one prevailing wind around the native edge.
    const drift = k.reducedMotion ? 0 : age * .00033;
    // Whiteout Frontier Rim: 6 crisp segmented arc ticks + orbiting 3D ice needles riding the storm perimeter!
    const rimTicks = 6;
    for (let i = 0; i < rimTicks; i++) {
      const a = (i * TAU) / rimTicks + drift * 0.7;
      const rr = Math.max(0.5, front - 0.15);
      const tx = -Math.sin(a) * 0.55, tz = Math.cos(a) * 0.55;
      k.ribbon(x + Math.cos(a) * rr - tx, 0.18, z + Math.sin(a) * rr - tz, x + Math.cos(a) * rr + tx, 0.18, z + Math.sin(a) * rr + tz, CORE, 0.04, 0.55 * fade, false);
    }
    const needles = k.low ? 4 : 8;
    for (let i = 0; i < needles; i++) {
      const a = (i * TAU) / needles + (k.reducedMotion ? 0 : age * 0.0014);
      const nr = front * (0.86 + 0.08 * Math.sin(i * 2.1));
      const ny = 0.55 + (k.reducedMotion ? 0 : 0.35 * Math.sin(age * 0.002 + i));
      k.pushImmediateBoonMesh({
        kind: 'vfx_crystal_obelisk',
        x: x + Math.cos(a) * nr, y: ny, z: z + Math.sin(a) * nr,
        scale: [0.14, 0.48, 0.14],
        rotX: 0, rotY: -(a + Math.PI * 0.5), rotZ: -Math.PI / 2,
        color: 0x165e9c, rimColor: 0x7ef2ff, roughness: 0.14, subsurface: 0.92, emissiveCore: 0.82, hdr: 2.2,
      });
    }
    for (let i = 0; i < (k.low ? 4 : 9); i++) {
      const seed = i * 2.39996 + zone.id, phase = seed + drift;
      const r = Math.max(0, front - 1.07 - .41 * Math.cos(seed + drift * 2));
      const px = x + Math.cos(phase) * r, pz = z + Math.sin(phase) * r;
      if (!k.supportsEffect(frame.game?.geometry, px, pz, .06)) continue;
      const envelope = fade * (.56 + .34 * Math.sin(seed * 3 - drift * 4));
      k.gust(px, pz, 2.35, .63, phase + 1.25, seed, envelope * .62);
      if (!k.low) k.stormWisp(px, .32, pz, .9, .34, seed, envelope * .46);
    }
    let plumes = 0;
    for (const enemy of frame.game?.enemies.snapshot.enemies ?? EMPTY_ENEMIES) {
      const distance = Math.hypot(enemy.x - zone.x, enemy.y - zone.y) / UNIT;
      if (enemy.health <= 0 || distance > front) continue;
      const pulse = age % 2000;
      const witness = enemy.id === k.frostVictim && k.time < k.frostUntil;
      const envelope = witness ? 1 : Math.sin(Math.PI * Math.min(1, pulse / 540));
      if (envelope <= .001) continue;
      const actor = k.statusActor(enemy.id);
      if (!actor) continue;
      const body = actor.root.position, width = enemy.radius / UNIT;
      const rise = Math.min(1, Math.max(0, (age - distance / radius * 150) / 320));
      for (let i = 0; i < 3; i++) {
        const angle = enemy.id + i * TAU / 3;
        const height = (.32 + i * .19) * actor.height * rise * (.36 + .64 * envelope);
        k.draw('shard', body.x + Math.cos(angle) * width * .82, body.y + height * .50,
          body.z + Math.sin(angle) * width * .82, width * .36, height, width * .24,
          i === 2 ? CORE : ICE, fade * envelope * .82, angle, .14);
      }
      if (++plumes >= (k.low ? 5 : 10)) break;
    }
    k.lightAt(zone.id, x, z, ICE, .85 * fade, 4.5);
    this.obstacleCrystals(x, z, front, fade);
    this.frostRims(zone, frame, fade * .85);
  }


  private obstacleCrystals(x: number, z: number, radius: number, opacity: number): void {
    const k = this.kit;
    let clusters = 0;
    for (const rect of k.fx.blockers) {
      const px = Math.max(rect.x / UNIT, Math.min(x, (rect.x + rect.width) / UNIT));
      const pz = Math.max(rect.y / UNIT, Math.min(z, (rect.y + rect.height) / UNIT));
      const dx = x - px, dz = z - pz, d = Math.hypot(dx, dz);
      if (d < .01 || d + .18 > radius) continue;
      const angle = Math.atan2(dz, dx);
      k.draw('shard', px + dx / d * .18, .34, pz + dz / d * .18,
        .21, .72, .14, ICE, opacity, angle, .31);
      k.draw('shard', px + dx / d * .32, .29, pz + dz / d * .32,
        .10, .58, .08, CORE, opacity, angle, -.18);
      if (++clusters >= (k.low ? 2 : 4)) break;
    }
  }

  private frostRims(zone: AbilityZoneSnapshot, frame: AbilityFrame, fade: number): void {
    const geometry=frame.game?.geometry;
    if(!geometry)return;
    const k=this.kit,radius=zone.radius/UNIT,creep=Math.min(1,(zone.durationMs-zone.remainingMs)/2400);
    const width=.16+creep*.24,height=.12+creep*.14;
    let count=0;
    // Authored machinery may be a blocker or an occupied deck void. Frost only
    // their actual skirts/edges; never modify source prop materials or colliders.
    for(const rect of geometry.blockers){
      if(geometry.boundaryWalls?.includes(rect))continue;
      for(let corner=0;corner<4;corner++){
        const x=(rect.x+(corner%2)*rect.width)/UNIT,z=(rect.y+Math.floor(corner/2)*rect.height)/UNIT;
        if(Math.hypot(x-zone.x/UNIT,z-zone.y/UNIT)+Math.hypot(width,height)>=radius)continue;
        this.frostEdge(x,z,width,height,corner*Math.PI/2,fade,corner+rect.x*.13);
        if(++count>=(k.low?2:4))return;
      }
    }
    if(geometry.voids)for(const polygon of geometry.voids)for(let i=0;i<polygon.length;i++){
      const a=polygon[i],b=polygon[(i+1)%polygon.length],x=(a.x+b.x)/UNIT/2,z=(a.y+b.y)/UNIT/2;
      if(Math.hypot(x-zone.x/UNIT,z-zone.y/UNIT)+Math.hypot(width,height)>=radius)continue;
      this.frostEdge(x,z,width,height,-Math.atan2(b.y-a.y,b.x-a.x),fade,i+a.x*.13);
      if(++count>=(k.low?2:4))return;
    }
  }

  private frostEdge(x:number,z:number,width:number,height:number,angle:number,fade:number,seed:number):void{
    this.kit.sprite('frost',x,.032,z,width,height,CORE,fade*.55,seed,'ground',0,angle);
    this.kit.sprite('frost',x,.18,z,width*.85,.14,ICE,fade*.65,seed,'vertical',angle,0);
  }

  private glacier(wall: DeployableSnapshot, dt: number): void {
    const k = this.kit, x = wall.x / UNIT, z = wall.y / UNIT;
    const length = wall.length / UNIT, thickness = wall.thickness / UNIT;
    const alongX = -Math.sin(wall.angle), alongZ = Math.cos(wall.angle);
    const faceX = Math.cos(wall.angle), faceZ = Math.sin(wall.angle);
    const age = (wall.durationMs - wall.remainingMs) / 1000;
    const fade = Math.min(1, wall.remainingMs / 130);
    let state: WallState | undefined;
    for (const item of this.walls) if (item.id === wall.id) { state = item; break; }
    if (!state) for (const item of this.walls) if (item.id === -1) {
      state = item; item.id = wall.id; item.health = wall.health; item.flash = 0;
      const base = k.fx.spawn(FxMode.Frost, x, z, wall.remainingMs / 1000 + 3);
      base.range = Math.min(thickness * .5, length * .5); base.color = ICE; base.intensity = .6;
      break;
    }
    if (state) {
      state.seen = true;
      if (dt > 0 && wall.health < state.health) {
        state.flash = 1;
        k.burst(x, .7, z, 'cryo', 8, 1.3, .45);
      }
      state.health = wall.health;
    }
    // A low continuous frozen ridge grounds unequal tapered crystals. Texture
    // facets carry the internal light; no folded planes or procedural glow seams.
    const baseRise = k.reducedMotion ? 1 : Math.min(1, Math.max(.02, age / .095));
    k.draw('shard', x, .30 * baseRise, z, thickness * .46, .30 * baseRise, length * .5,
      0x3c809d, fade * .96, -wall.angle, 0, 3.7);
    k.sprite('frost', x, .036, z, length * .51, thickness * .74, ICE, fade * .42, wall.id, 'ground', 0, -wall.angle - Math.PI / 2);
    const baseSections = k.low ? LOW_WALL_SECTIONS : WALL_SECTIONS, baseCount = baseSections.length - 1;
    const count = wall.length >= 200 ? baseCount : Math.max(1, Math.min(baseCount, Math.round(baseCount * wall.length / 200)));
    for (let i = 0; i < count; i++) {
      const seed = wall.id * .73 + i * 2.731, variation = authoredVariation(seed, 2);
      const lo = count === baseCount ? baseSections[i] * length - length * .5 : (i / count - .5) * length;
      const hi = count === baseCount ? baseSections[i + 1] * length - length * .5 : ((i + 1) / count - .5) * length;
      const offset = (lo + hi) * .5, column = hi - lo;
      const rise = k.reducedMotion ? 1 : Math.min(1, Math.max(.02, (age - i * .012) / .095));
      const height = (1.45 + variation * 1.5 + (i % 3 === 1 ? .38 : 0)) * rise;
      const yaw = -wall.angle + (variation - .5) * .075;
      const px = x + alongX * offset, pz = z + alongZ * offset;
      const width = Math.max(.04, Math.min(column * .58, length * .5 - Math.abs(offset) - Math.min(thickness * .06, column * .2)));
      const depth = thickness * (.37 - Math.abs(Math.sin(yaw + wall.angle)) * .4);
      // Unequal tapered crystal teeth share the same exact native blocking strip.
      k.draw('shard', px, height * .5, pz, depth, height * .5, width,
        i % 2 ? 0x61badb : 0x9adcec, fade * .94, yaw, 0, 22 + variation * 4);
      if (i === 0 || i === count - 1 || !k.low && i === 2) {
        const ankle = .22 + variation * .14;
        k.draw('shard', px, ankle, pz, thickness * .39, ankle,
          Math.max(.04, Math.min(width, length * .5 - Math.abs(offset))), 0x4e8baf, fade * .68, -wall.angle, 0, 8 + variation);
      }
      if (!k.low && this.emitMist && i % 3 === 0) {
        k.mote('smoke', px, .12, pz, faceX * .1, .04, faceZ * .1, .3, .8, 0x8eafc0);
      }
      // Subsurface core follows each erupting tooth and stays inside its native footprint.
      k.ribbon(px, .08, pz, px, Math.max(.09, height * .76), pz,
        CORE, Math.min(.028, depth * .12), fade * (.18 + (state?.flash ?? 0) * .45), false);
      // Dark oblique seams make health loss read as cracking rather than a white flash.
      const damage = Math.min(1, (state?.flash ?? 0));
      if (damage > .05) {
        k.ribbon(px - alongX * width * .45, height * .28, pz - alongZ * width * .45,
          px + alongX * width * .35, height * .69, pz + alongZ * width * .35,
          0x234c64, .018, fade * damage * .72, false);
      }
      if ((state?.flash ?? 0) > .1 && i % 2 === 0) {
        k.sprite('star', px, height * .57, pz, .14, .3, CORE,
          fade * (state?.flash ?? 0) * .45, seed, 'light');
      }

    }
    k.lightAt(wall.id, x, z, ICE, 2.6 * fade, 4.8);
  }

  clear(): void {
    for (const bed of this.deposits) bed.zone = -1;
    for (const wave of this.waves) wave.live = false;
    for (const clock of this.zones) {
      if (clock.fx && clock.fx.seed === clock.fxSeed) clock.fx.live = false;
      clock.fx = undefined;
      clock.id = -1; clock.pulse = 0; clock.seen = false;
    }
    for (const state of this.walls) { state.id = -1; state.flash = 0; state.seen = false; }
    this.cursor = 0; this.mistAge = 0; this.emitMist = false;
  }

  dispose(): void { if (this.disposed) return; this.clear(); this.disposed = true; }
}

/** Registry factory; all GPU resources remain owned by ElementKit. */
export function createCryoPresentation(kit: ElementKit): AbilityPresentation {
  return new CryoPresentation(kit);
}
