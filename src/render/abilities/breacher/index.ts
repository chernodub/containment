import { ABILITY_CATALOG } from '../../../game/abilities/catalog';
import type { AbilityEvent, AbilityZoneSnapshot, DeployableSnapshot } from '../../../game/abilities/contract';
import type { ElementKit } from '../ElementKit';
import { UNIT, ELEMENT_COLORS, type AbilityFrame, type AbilityPresentation } from '../types';
import { FxMode, type FxSlot } from '../FlagshipFx';
import { ShellMode } from '../../vfx/VolumetricVfxShaders';
import { spawnOrdnanceHeroBurst } from '../../vfx/heroCelFx';
import {
  spawnOrdnanceCelCone,
  spawnOrdnanceCelFissure,
  spawnOrdnanceCelRail,
} from '../../vfx/divisionCelFx';

// Canonical Ordnance Division palette (Lookdev Panels 01, 04, 05, 06 — ZERO Cryo cyan!)
const AMBER = ELEMENT_COLORS.kinetic; // 0xffb454 / tungsten amber
const EDGE = 0xffb454; // Bulwark hex lattice & emitter slits (replaces Cryo cyan 0x9fe8ff!)
const CORE = 0xfff7db; // Molten-white tungsten core
const BRONZE = 0xa46b2d; // Forged bronze mid-edge
const IRON = 0x262b31; // Rich gunmetal iron / armor debris
const DUST = 0x727675;
const STEEL = 0x46627f; // Grounded shock-distortion steel (zero milky AgX washout)
const ARMOR_SLATE = 0x2d343a; // Heavy armored steel end-posts (Panel 05)
const SLAM_RADIUS = 190; // Authoritative Seismic Slam / Afterquake radius
const TAU = Math.PI * 2;
const yawFor = (angle: number) => Math.PI * 0.5 - angle;
const NO_ENEMIES = Object.freeze([]);
const NO_DEPLOYABLES: readonly DeployableSnapshot[] = [];
const NO_ZONES: readonly AbilityZoneSnapshot[] = [];
export const BREACHER_LIMITS = Object.freeze({ casts: 8, impacts: 12, barriers: 8, panels: 7 });

type Cast = { live: boolean; rail: boolean; afterquake: boolean; x: number; z: number; angle: number; radius: number; length: number; age: number; life: number };
type Impact = { live: boolean; kind: 'slam' | 'afterquake' | 'rail' | 'ram' | 'ram-arrival'; x: number; z: number; angle: number; size: number; age: number; life: number; wallDone: boolean; wallDist: number };
type Barrier = { id: number; seen: boolean; x: number; z: number; prevX: number; prevZ: number; moving: boolean; skidClock: number; rumbleClock: number; angle: number; length: number; health: number; pulse: number; contact: number; shotPulse: number; shotContact: number; hostileContact: number; hostileAge: number };
type Crossing = { bullet?: object; barrier: number };

/** Hard industrial kinetic language, composed entirely through the shared fixed pools. */
export class BreacherPresentation implements AbilityPresentation {
  private readonly casts: Cast[] = Array.from({ length: BREACHER_LIMITS.casts }, () => ({
    live: false, rail: false, afterquake: false, x: 0, z: 0, angle: 0, radius: 1, length: 1, age: 0, life: 1,
  }));
  private readonly impacts: Impact[] = Array.from({ length: BREACHER_LIMITS.impacts }, () => ({
    live: false, kind: 'slam', x: 0, z: 0, angle: 0, size: 1, age: 0, life: 1, wallDone: false, wallDist: Infinity,
  }));
  private readonly barriers: Barrier[] = Array.from({ length: BREACHER_LIMITS.barriers }, () => ({
    id: -1, seen: false, x: 0, z: 0, prevX: 0, prevZ: 0, moving: false, skidClock: 0, rumbleClock: 0, angle: 0, length: 1, health: 1, pulse: 0, contact: 0, shotPulse: 0, shotContact: 0, hostileContact: 0, hostileAge: 1,
  }));
  private readonly crossings: Crossing[] = Array.from({ length: 64 }, () => ({ barrier: -1 }));
  private crossingCursor = 0;
  private nextCast = 0;
  private nextImpact = 0;
  private emissionClock = 0;
  private ramStartX = 0;
  private ramStartZ = 0;
  private ramStartAge = 0;
  private ramStartValid = false;
  private disposed = false;
  private pressure?: FxSlot;
  private pressureSeed = -1;
  private readonly contacts = Array.from({ length: 64 }, () => ({ id: -1, x: 0, z: 0, h: .8 }));
  private contactCursor = 0;

  constructor(private readonly kit: ElementKit) {}

  event(event: AbilityEvent, worldX: number, worldY: number): void {
    if (this.disposed || event.rig !== 'breacher' || !Number.isFinite(worldX) || !Number.isFinite(worldY)) return;
    const x = worldX / UNIT, z = worldY / UNIT, angle = event.angle ?? 0;
    if (event.phase === 'cast' && (event.ability === 'seismic-slam' || event.ability === 'railbreaker')) {
      const cast = this.casts[this.nextCast++ % this.casts.length];
      cast.live = true; cast.rail = event.ability === 'railbreaker'; cast.afterquake = event.transformation === 'afterquake'; cast.x = x; cast.z = z; cast.angle = angle;
      cast.radius = (event.radius ?? SLAM_RADIUS) / UNIT; cast.age = 0; cast.life = Math.max(.02, (event.durationMs ?? (cast.afterquake ? 450 : 220)) / 1000);
      const shape = ABILITY_CATALOG.railbreaker.shape;
      cast.length = (event.length ?? (shape.kind === 'line' ? shape.length : 900)) / UNIT;
      if (cast.rail) {this.kit.flash(x, z, AMBER, 1.5, 2, 2, .4);this.kit.anticipate?.(cast.life*1000);}
      return;
    }
    if (event.ability === 'ram' && event.phase === 'dash-start') {
      this.ramStartX = x; this.ramStartZ = z; this.ramStartAge = 0; this.ramStartValid = true;
      this.impact('ram', x, z, angle, (event.length ?? 150) / UNIT, .32);
      const pressure = this.pressure = this.kit.fx.spawn(FxMode.Pressure, x, z, .32);
      this.pressureSeed = pressure.seed; pressure.angle = angle; pressure.arc = 1.3;
      pressure.range = .9; pressure.h0 = .12; pressure.h1 = .5; pressure.color = AMBER;
      this.kit.distort(x, z, 1.8, .0045, .28);
      return;
    }
    if (event.ability === 'ram' && event.phase === 'burst') {
      this.kit.burst(x, .5, z, 'kinetic', 12, 2.5, .4);
      this.kit.flash(x, z, CORE, 16, 4.5, 4, .09);
      this.kit.distort(x, z, 2.2, .006, .32);
      this.kit.camera(.32, angle);
      if (this.kit.celSink) spawnOrdnanceCelCone(this.kit.celSink, x, z, angle, 2.4, 0.72, x + z);
      this.spawnShards(x, .55, z, angle, 1.15, this.kit.low ? 0 : 6, 3.2, 6.8, .38);
      return;
    }
    if (event.ability === 'ram' && event.phase === 'dash-end') {
      const tx=(event.targetX??worldX)/UNIT,tz=(event.targetY??worldY)/UNIT;
      if (this.ramStartValid && this.ramStartAge <= .5) this.ramSkids(tx, tz);
      this.ramStartValid = false;
      this.impact('ram-arrival', tx, tz, angle, .68, .3);
      this.kit.burst(tx, .25, tz, 'kinetic', 20, 3.3, .55);
      this.spawnShards(tx, .28, tz, angle, 1.25, this.kit.low ? 0 : 6, 2.6, 5.4, .38);
      const nx = Math.cos(angle), nz = Math.sin(angle), dust = this.kit.low ? 4 : 10;
      for (let i = 0; i < dust; i++) {
        const side = (i / Math.max(1, dust - 1) - .5) * 1.25;
        this.kit.mote('smoke', tx + nx * .25 - nz * side, .22, tz + nz * .25 + nx * side,
          nx * 2.8 - nz * side, .35 + i % 3 * .18, nz * 2.8 + nx * side, .5 + i % 3 * .1, .7, DUST);
      }
      this.kit.flash(tx, tz, AMBER, 7, 3.5, 3, .1);
      return;
    }
    if (event.phase !== 'impact' && event.phase !== 'burst') return;
    if (event.ability === 'seismic-slam') {
      // B1 FIX: fault-line 0.5s pulse emits 3 localized fissure thumps — NEVER 3 full-slam shakes/hit-stops!
      if (event.transformation === 'fault-line') {
        this.kit.flash(x, z, AMBER, 8, 3.2, 2, .14);
        if (this.kit.celSink) spawnOrdnanceCelFissure(this.kit.celSink, x, z, angle, 6.2, x + z);
        this.kit.camera(.08);
        for (let i = 0; i < (this.kit.low ? 2 : 5); i++) {
          const a = angle + (i - 2) * .65;
          this.kit.mote('spark', x, .18, z, Math.cos(a) * 1.4, 2.4 + (i % 3) * 1.1, Math.sin(a) * 1.4, .05, .36, i % 2 ? AMBER : CORE);
        }
        return;
      }
      const isAfterquake = event.transformation === 'afterquake';
      const radius = (event.radius ?? SLAM_RADIUS) / UNIT;
      this.impact(isAfterquake ? 'afterquake' : 'slam', x, z, angle, radius, .48);
      const shock = this.kit.fx.spawn(FxMode.Shock, x, z, .48);
      shock.intensity = isAfterquake ? .72 : .62; shock.param = 2; shock.range = radius; shock.color = AMBER; shock.h0 = .065;
      this.kit.distort(x, z, radius, isAfterquake ? .009 : .008, .45);
      this.kit.flash(x, z, CORE, isAfterquake ? 12 : 10, radius * 2.0, 5, .14);
      this.kit.flash(x, z, AMBER, isAfterquake ? 16 : 14, radius * 1.85, 4, .24);
      this.kit.camera(isAfterquake ? .62 : .54);
      this.kit.anticipate(34, .045);

      const svc = this.kit.abilityServices;
      if (svc?.spawnCelFlipbook && svc.spawnCelParticle && svc.celRibbons) {
        spawnOrdnanceHeroBurst(
          {
            low: this.kit.low,
            calm: this.kit.reducedMotion,
            spawnMesh: spec => this.kit.spawnBoonMesh(spec),
            spawnFlipbook: svc.spawnCelFlipbook,
            spawnParticle: svc.spawnCelParticle,
            ribbons: svc.celRibbons,
            bounce: svc.emitCastBounce,
            shock: (sx, sz, sr, str, dur) => this.kit.distort(sx, sz, sr, str * 0.012, dur),
          },
          x, z, radius, angle + (isAfterquake ? 1.1 : 0), isAfterquake ? 1.08 : 1.0, true,
        );
      }

      // Sculpted concave 3D compression torus (+ harmonic ring on Afterquake) — sleek low profile!
      this.kit.spawnBoonMesh({
        kind: 'vfx_shock_torus', x, y: .12, z, scale: [1.0, .24, 1.0], endScale: radius * .92,
        life: .28, color: STEEL, rimColor: AMBER, mode: ShellMode.Ordnance,
        scrollU: .22, scrollV: 2.8, noiseScale: 1.9, dispAmp: .035,
        cover: .6, fresnel: 1.9, hdr: 1.9, curve: 'burst',
      });
      if (isAfterquake && !this.kit.low) {
        this.kit.spawnBoonMesh({
          kind: 'vfx_shock_torus', x, y: .24, z, scale: [.82, .24, .82], endScale: radius * .84,
          life: .34, color: BRONZE, rimColor: AMBER, mode: ShellMode.Ordnance,
          scrollU: -.25, scrollV: 2.4, noiseScale: 1.8, dispAmp: .035,
          cover: .56, fresnel: 1.92, hdr: 1.95, curve: 'burst',
        });
      }
      this.spawnShards(x, .24, z, 0, Math.PI, this.kit.low ? 0 : (isAfterquake ? 12 : 10), radius * .85, radius * 1.25, .48, isAfterquake ? 3.2 : 2.4, isAfterquake ? 6.4 : 5.2);
      this.kit.ringEjecta(x, z, radius, 'kinetic');
      this.dust(x, z, radius, this.kit.low ? 5 : 14, .48);
    } else if (event.ability === 'railbreaker') {
      const shape = ABILITY_CATALOG.railbreaker.shape;
      const length = (event.length ?? (shape.kind === 'line' ? shape.length : 900)) / UNIT;
      const endX = x + Math.cos(angle) * length, endZ = z + Math.sin(angle) * length;
      this.impact('rail', x, z, angle, length, 2.6);
      const kit = this.kit, halfWidth = (event.width ?? (shape.kind === 'line' ? shape.width : 44)) / UNIT * .5;
      const lance = kit.fx.spawn(FxMode.Lance, x, z, .2);
      lance.angle = angle; lance.range = length; lance.inner = Math.min(.7, halfWidth); lance.h0 = .85; lance.color = AMBER; lance.intensity = 1.2;
      const wake = kit.fx.spawn(FxMode.Wake, x, z, kit.low ? .7 : 1.15);
      wake.angle = angle; wake.range = length; wake.inner = Math.min(.55, halfWidth * .8); wake.h0 = .08; wake.color = AMBER;
      kit.beam(x, .85, z, endX, .85, endZ, 0xfff5e5, .045, .033, false);
      kit.beam(x, .065, z, endX, .065, endZ, AMBER, .075, .14, false);
      kit.scar('trench', (x + endX) * .5, (z + endZ) * .5, length * .5, 0x111b22, 12, angle, .62);
      kit.draw('spark', x + Math.cos(angle) * .7, .9, z + Math.sin(angle) * .7, 1.3, .32, 1, CORE, 1, 0, -angle);
      kit.burst(x, .85, z, 'kinetic', 20, 6.5, .5);
      kit.flash(x, z, CORE, 24, 6, 6, .033);
      kit.flash(x + Math.cos(angle) * length * .5, z + Math.sin(angle) * length * .5, AMBER, 13, Math.min(7, length * .35), 5, .12);
      kit.camera(.92, angle);
      kit.anticipate(40, .06);
      if (kit.celSink) spawnOrdnanceCelRail(kit.celSink, x, z, endX, endZ, x + z, 0.44);

      // 6 (High) / 3 (Low) upright supersonic 3D Mach torus collars spaced evenly down the rail path
      const machCount = kit.low ? 3 : 6;
      for (let i = 0; i < machCount; i++) {
        const dist = Math.min(length - .4, (i + 1) * (kit.low ? 4.4 : 2.6));
        if (dist <= .2) continue;
        kit.spawnBoonMesh({
          kind: 'vfx_shock_torus',
          x: x + Math.cos(angle) * dist,
          y: .85,
          z: z + Math.sin(angle) * dist,
          scale: [.42, 1.05, .42],
          endScale: 2.2,
          rotX: 0,
          rotY: -angle,
          rotZ: -Math.PI * .5,
          life: .34 + i * .014,
          color: STEEL,
          rimColor: AMBER,
          mode: ShellMode.Ordnance,
          scrollU: .3, scrollV: 3.0, noiseScale: 1.9, dispAmp: .03,
          cover: .56,
          fresnel: 1.9,
          hdr: 2.1,
          curve: 'burst',
        });
      }

      for (let i = 1; i <= 4; i++) {
        const t = i / 5;
        kit.distort(x + Math.cos(angle) * length * t, z + Math.sin(angle) * length * t, 2, .005, .55, true);
      }
      const ids = event.targetIds;
      if (ids) for (let i = 0; i < ids.length && i < 8; i++) {
        const actor = kit.statusActor(ids[i]);
        let tx: number, tz: number, h: number;
        if (actor) {
          const m = actor.root.matrixWorld.elements; tx = m[12]; tz = m[14]; h = Math.min(1.2, actor.height * .55);
        } else {
          let cached: (typeof this.contacts)[number] | undefined;
          for (const contact of this.contacts) if (contact.id === ids[i]) { cached = contact; break; }
          if (!cached) continue;
          tx = cached.x; tz = cached.z; h = cached.h;
        }
        kit.draw('spark', tx, h, tz, .75, .75, 1, CORE, 1);
        kit.draw('spark', tx, h, tz, 1.4, .2, 1, AMBER, .9, 0, -angle);
        for (let j = 0; j < (kit.low ? 3 : 9); j++) {
          const side = j % 2 ? 1 : -1, a = angle + side * (.5 + (j % 4) * .3);
          kit.mote('spark', tx, h, tz, Math.cos(a) * (3 + j % 3 * 2), 1 + j % 3, Math.sin(a) * (3 + j % 3 * 2), .03, .45 + j % 3 * .12, j % 3 ? AMBER : CORE);
        }
        kit.flash(tx, tz, AMBER, 6, 3, 3, .033);
      }
      const count = this.kit.low ? 6 : 15;
      for (let i = 0; i < count; i++) {
        const t = i / count, px = x + (endX - x) * t, pz = z + (endZ - z) * t;
        this.kit.mote('smoke', px, .35, pz, -Math.sin(angle) * .4, .5, Math.cos(angle) * .4, .4, 1.2, DUST);
      }
    } else if (event.ability === 'bulwark') {
      const px = (event.targetX ?? worldX) / UNIT, pz = (event.targetY ?? worldY) / UNIT;
      const shockR = (event.radius ?? 45) / UNIT;
      if (event.transformation === 'reinforced-bulwark') {
        // Curved 3D tungsten shock-wedge wave (zero flat 2D triangle)
        const shock = this.kit.fx.spawn(FxMode.Shock, px, pz, .34);
        shock.range = shockR; shock.color = AMBER; shock.intensity = .85; shock.h0 = .08; shock.param = 2;
        this.kit.spawnBoonMesh({
          kind: 'vfx_shock_wedge', x: px, y: .72, z: pz,
          vx: Math.cos(angle) * 3.5, vz: Math.sin(angle) * 3.5,
          scale: [1.35, .72, 1.05], endScale: 2.05, rotY: yawFor(angle),
          life: .24, color: STEEL, rimColor: AMBER, mode: ShellMode.Ordnance,
          scrollU: .15, scrollV: 2.8, noiseScale: 1.8, dispAmp: .035,
          cover: .6, fresnel: 1.85, hdr: 1.95, curve: 'snap',
        });
        this.spawnShards(px, .65, pz, angle, 1.1, this.kit.low ? 0 : 8, 3.8, 7.6, .42);
        this.kit.distort(px, pz, shockR, .007, .32);
        this.kit.flash(px, pz, CORE, 20, 5.2, 4, .14);
        if (this.kit.celSink) spawnOrdnanceCelCone(this.kit.celSink, px, pz, angle, Math.max(2.6, shockR), 0.85, px + pz);
        this.kit.camera(.35, angle);
      } else if (event.transformation === 'siege-plow') {
        this.spawnShards(px, .55, pz, angle, .85, this.kit.low ? 0 : 6, 3.4, 6.8, .38);
        this.kit.flash(px, pz, AMBER, 12, 4.0, 3, .12);
        this.kit.camera(.22, angle);
      } else {
        if (event.phase === 'impact') { this.kit.camera(.14); this.kit.distort(px, pz, 1.8, .0035, .26); }
        this.kit.ring(px, pz, 1.4, EDGE, .32);
        this.kit.flash(px, pz, CORE, 12, 4.5, 4, .14);
        this.kit.burst(px, .1, pz, 'kinetic', 10, 1.5, .4);
        this.spawnShards(px, .25, pz, 0, Math.PI, this.kit.low ? 0 : 6, 2.2, 4.5, .36);
      }
    }
  }

  private spawnShards(x: number, y: number, z: number, axis: number, spread: number, count: number, minSpd: number, maxSpd: number, life: number, vyMin = 2.0, vyMax = 4.6): void {
    if (this.kit.low || count <= 0) return;
    for (let i = 0; i < count; i++) {
      const f = count > 1 ? i / (count - 1) - .5 : 0;
      const a = axis + f * spread * 2 + Math.sin(i * 4.73) * .25;
      const spd = minSpd + (maxSpd - minSpd) * ((i * .382) % 1);
      const sc = .28 + (i % 3) * .11;
      this.kit.spawnBoonMesh({
        kind: 'vfx_slag_chunk',
        x: x + Math.cos(a) * .18, y, z: z + Math.sin(a) * .18,
        vx: Math.cos(a) * spd, vy: vyMin + (vyMax - vyMin) * ((i * .618) % 1), vz: Math.sin(a) * spd,
        gravity: -16,
        scale: [sc * .95, sc * .68, sc * 1.18], endScale: .8,
        rotX: i * 1.3, rotY: yawFor(a), rotZ: i * .9,
        spinX: (i % 2 ? 1 : -1) * 9, spinY: 6, spinZ: (i % 3 ? -1 : 1) * 8,
        life, color: i % 4 === 0 ? 0x3a434e : IRON, rimColor: AMBER,
        roughness: .42, metallic: .82, subsurface: 0, emissiveCore: 1.15,
        fresnel: 2.5, rimStrength: .82, scrollSpeed: .18, hdr: 2.15, curve: 'burst',
      });
    }
  }

  private impact(kind: Impact['kind'], x: number, z: number, angle: number, size: number, life: number): void {
    const p = this.impacts[this.nextImpact++ % this.impacts.length];
    p.live = true; p.kind = kind; p.x = x; p.z = z; p.angle = angle; p.size = size; p.life = life; p.age = 0; p.wallDone = false; p.wallDist = Infinity;
  }

  private dust(x: number, z: number, radius: number, count: number, maxLife = 1.2): void {
    for (let i = 0; i < count; i++) {
      const a = TAU * i / count, r = radius * .12;
      this.kit.mote('smoke', x + Math.cos(a) * r, .15, z + Math.sin(a) * r,
        Math.cos(a) * radius * .8, .3 + i % 4 * .16, Math.sin(a) * radius * .8, .48 + i % 3 * .14, Math.min(maxLife, .95 + i % 4 * .08), DUST);
    }
  }

  private ramSkids(x: number, z: number): void {
    const dx = x - this.ramStartX, dz = z - this.ramStartZ, length = Math.hypot(dx, dz);
    if (length < .08) return;
    const nx = dx / length, nz = dz / length, angle = Math.atan2(dz, dx);
    for (let side = -1; side <= 1; side += 2) {
      const sx = -nz * side * .38, sz = nx * side * .38;
      // Both traces stop at the observed arrival; the dash-start target is deliberately unused.
      this.kit.scar('trench', (this.ramStartX + x) * .5 + sx, (this.ramStartZ + z) * .5 + sz,
        length * .5, 0x20313a, 2.4, angle, .075);
      this.kit.beam(this.ramStartX + sx, .055, this.ramStartZ + sz, x + sx, .055, z + sz,
        AMBER, .04, .65, false, 0, true);
    }
    const dust = this.kit.low ? 2 : 4;
    for (let i = 0; i < dust; i++) {
      const t = (i + .5) / dust;
      this.kit.mote('smoke', this.ramStartX + dx * t, .12, this.ramStartZ + dz * t,
        nx * .2, .12, nz * .2, .38 + i % 2 * .12, .85, DUST);
    }
  }

  hasLiveEffects(): boolean { return this.ramStartValid || (this.pressure?.seed === this.pressureSeed && this.pressure.live) || this.casts.some(p => p.live) || this.impacts.some(p => p.live) || this.barriers.some(p => p.id >= 0); }

  update(frame: AbilityFrame): void {
    if (this.disposed) return;
    const dt = Number.isFinite(frame.dt) ? Math.max(0, frame.dt) : 0;
    if (this.ramStartValid && (this.ramStartAge += dt) > .5) this.ramStartValid = false;
    for (const enemy of frame.game?.enemies.snapshot.enemies ?? NO_ENEMIES) {
      let contact: (typeof this.contacts)[number] | undefined;
      for (const candidate of this.contacts) if (candidate.id === enemy.id) { contact = candidate; break; }
      if (!contact) contact = this.contacts[this.contactCursor++ % this.contacts.length];
      contact.id = enemy.id; contact.x = enemy.x / UNIT; contact.z = enemy.y / UNIT;
      contact.h = Math.min(1.2, this.kit.statusActor(enemy.id)?.height ?? .8);
    }
    this.emissionClock += dt;
    const emit = dt > 0 && this.emissionClock >= (this.kit.low ? .1 : .035);
    if (emit) this.emissionClock = 0;
    for (const c of this.casts) {
      if (!c.live) continue;
      c.age += dt;
      if (c.age >= c.life) { c.live = false; continue; }
      const t = c.age / c.life;
      if (c.rail) this.drawRailCharge(c, t, emit);
      else this.drawSlamCharge(c, t, emit);
    }
    for (const p of this.impacts) {
      if (!p.live) continue;
      p.age += dt;
      if (p.age >= p.life) { p.live = false; continue; }
      if (p.kind === 'ram') this.drawRam(p, frame, emit);
      else if (p.kind === 'ram-arrival') this.drawRamArrival(p);
      else if (p.kind === 'slam' || p.kind === 'afterquake') this.drawSlam(p);
      else this.drawRailTail(p, frame);
    }
    // B1 FIX: Persistent Fault Line molten chasm strip + erupting 3D deck plates (Lookdev Panel 04)
    for (const zone of frame.snapshot?.zones ?? NO_ZONES) {
      if (zone.ability === 'seismic-slam' && zone.shape === 'strip' && zone.remainingMs > 0) {
        this.drawFaultLine(zone);
      }
    }
    for (const b of this.barriers) b.seen = false;
    for (const entity of frame.snapshot?.deployables ?? NO_DEPLOYABLES) {
      if (entity.ability !== 'bulwark' || entity.health <= 0 || entity.remainingMs <= 0) continue;
      this.drawBulwark(entity, dt, frame);
    }
    for (const b of this.barriers) {
      if (b.id < 0 || b.seen) continue;
      this.collapseBarrier(b);
      b.id = -1;
    }
  }

  private drawSlamCharge(c: Cast, t: number, emit: boolean): void {
    const eIn = t * t;
    if (c.afterquake) {
      // B2 FIX: 450ms pulsing molten tectonic anticipation fissures (smooth sin curve — zero binary blink!)
      const pulse = this.kit.reducedMotion ? .9 : .72 + .28 * Math.sin(t * Math.PI * 6);
      this.kit.outline(c.x, c.z, c.radius, AMBER, (.25 + .42 * eIn) * pulse, t);
      const fissures = this.kit.low ? 4 : 6;
      for (let i = 0; i < fissures; i++) {
        const a = c.angle + i * TAU / fissures;
        const rIn = .35;
        const rOut = c.radius * (.45 + .55 * eIn);
        this.kit.ribbon(
          c.x + Math.cos(a) * rIn, .055, c.z + Math.sin(a) * rIn,
          c.x + Math.cos(a) * rOut, .055, c.z + Math.sin(a) * rOut,
          i % 2 === 0 ? CORE : AMBER, .045 + .035 * eIn, (.45 + .5 * eIn) * pulse, false,
        );
      }
      return;
    }
    const count = this.kit.low ? 6 : 16, radius = c.radius * (1 - eIn * .72);
    this.kit.outline(c.x, c.z, c.radius, AMBER, .22 + .35 * eIn, t);
    for (let i = 0; i < count; i++) {
      const a = i * TAU / count + .05, x = c.x + Math.cos(a) * radius, z = c.z + Math.sin(a) * radius;
      this.kit.ribbon(x, .065, z, x - Math.cos(a) * .32, .065, z - Math.sin(a) * .32, i % 3 ? AMBER : STEEL, .018, .28 + t * .38, false);
      if (emit && !this.kit.low && i % 2 === 0) this.kit.mote('smoke', x, .12, z, -Math.cos(a) * 6, .05, -Math.sin(a) * 6, .12, .16, DUST);
    }
    // Four rigid sculpted gunmetal stabilizer slabs slam downward around the crouched cast
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2, r = .45 + (1 - t) * .25;
      this.kit.pushImmediateBoonMesh({
        kind: 'vfx_slag_chunk', x: c.x + Math.cos(a) * r, y: .52 - .4 * eIn, z: c.z + Math.sin(a) * r,
        scale: [.26, .48, .3], rotY: yawFor(a), color: IRON, rimColor: AMBER,
        roughness: .4, metallic: .84, subsurface: 0, emissiveCore: 1.15, fresnel: 2.5, rimStrength: .82, hdr: 2.0,
      });
    }
  }

  private drawRailCharge(c: Cast, t: number, emit: boolean): void {
    const nx = Math.cos(c.angle), nz = Math.sin(c.angle), sx = -nz, sz = nx;
    const width = .045 + (1 - t) * .85;
    this.kit.ribbon(c.x + nx * .6, .85, c.z + nz * .6,
      c.x + nx * c.length, .85, c.z + nz * c.length, CORE, .012 + t * .019, .2 + t * .7, false);
    this.kit.lightAt(7101, c.x + nx * .8, c.z + nz * .8, AMBER, 2 + t * t * 16, 3 + t * 4);
    for (let side = -1; side <= 1; side += 2) {
      this.kit.ribbon(c.x + sx * width * side, .82, c.z + sz * width * side,
        c.x + nx * (1 + t), .82, c.z + nz * (1 + t), AMBER, .018 + t * .012, .35 + t * .45, false);
      this.kit.draw('solid', c.x + sx * .33 * side + nx * .3, .8, c.z + sz * .33 * side + nz * .3,
        .05, .08, .65, STEEL, .7, Math.PI / 2 - c.angle);
    }
    this.kit.sprite('star', c.x + nx * .7, .85, c.z + nz * .7, .15 + t * .3, .15 + t * .3, CORE, .2 + t * .8, 0, 'light', -c.angle);
    if (emit && !this.kit.low) {
      for (let i = 0; i < 6; i++) {
        const a = this.kit.time * 11 + i * TAU / 6, r = 1.2 * (1 - t * .4);
        this.kit.mote('spark', c.x + Math.cos(a) * r + nx * .7, .85 + Math.sin(a) * .3, c.z + Math.sin(a) * r + nz * .7,
          -Math.cos(a) * 4, 0, -Math.sin(a) * 4, .055, .2, AMBER);
      }
    }
  }

  private drawRam(p: Impact, frame: AbilityFrame, emit: boolean): void {
    const t = Math.min(1, p.age / .14), player = frame.game?.player;
    const x = player ? player.x / UNIT : p.x + Math.cos(p.angle) * p.size * t;
    const z = player ? player.y / UNIT : p.z + Math.sin(p.angle) * p.size * t;
    const fade = Math.max(0, 1 - p.age / p.life), nx = Math.cos(p.angle), nz = Math.sin(p.angle), sx = -nz, sz = nx;
    if (this.pressure?.live && this.pressure.seed === this.pressureSeed) {
      this.pressure.x = x + nx * .25; this.pressure.z = z + nz * .25;
      this.pressure.mx = this.pressure.x; this.pressure.mz = this.pressure.z;
    }
    // Forward curved 3D kinetic shock-prow mounted ahead of marine + double tungsten V-bow
    this.kit.pushImmediateBoonMesh({
      kind: 'vfx_shock_wedge', x: x + nx * .55, y: .78, z: z + nz * .55,
      scale: [.82, .72, 1.05], rotY: yawFor(p.angle),
      color: STEEL, rimColor: AMBER, mode: ShellMode.Ordnance,
      scrollU: .18, scrollV: 3.0, noiseScale: 1.8, dispAmp: .03,
      cover: .62, fresnel: 1.85, hdr: 2.05,
    });
    this.kit.sprite('impact', x + nx * .78, .85, z + nz * .78, 1.15, .95, CORE, fade * (this.kit.low ? .28 : .42), 0, 'light');
    for (let side = -1; side <= 1; side += 2) {
      this.kit.ribbon(x + sx * side * .75 + nx * .05, .38, z + sz * side * .75 + nz * .05,
        x + nx * 1.05, 1.05, z + nz * 1.05, side < 0 ? CORE : AMBER, .045, fade * .85, false);
    }
    this.kit.ribbon(x + nx * .93, .48, z + nz * .93,
      x + nx * 1.08, 1.27, z + nz * 1.08, CORE, .035, fade * .7, false);
    for (let side = -1; side <= 1; side += 2) {
      this.kit.draw('smoke', x - nx * .4 + sx * side * .38, .28, z - nz * .4 + sz * side * .38,
        .6, .35, .3, DUST, fade * .35);
      if (emit) this.kit.mote('spark', x + sx * side * .5, .1, z + sz * side * .5,
        -nx * 3 + sx * side, .5, -nz * 3 + sz * side, .07, .35, AMBER);
    }
  }

  private drawRamArrival(p: Impact): void {
    const t = p.age / p.life, fade = 1 - t, nx = Math.cos(p.angle), nz = Math.sin(p.angle);
    const lead = .3 + t * .6, x = p.x + nx * lead, z = p.z + nz * lead;
    // Twin shock-arc ribbons and impact flare retain a directional shove without an opaque block.
    this.kit.sprite('impact', x + nx * .04, .82, z + nz * .04, p.size * 1.1, p.size * .88, AMBER, fade * (this.kit.low ? .38 : .58), 0, 'light');
    for (let side = -1; side <= 1; side += 2) {
      const spread = p.size * .55;
      this.kit.ribbon(x - nx * .12 - nz * side * spread, .56, z - nz * .12 + nx * side * spread,
        x + nx * .24, 1.06, z + nz * .24, side < 0 ? CORE : AMBER, .048, fade * .78, false);
      const offset = side * p.size * .8;
      this.kit.draw('smoke', x - nz * offset, .4 + t * .25, z + nx * offset,
        .62 + t * .25, .48, .3, DUST, fade * .52);
      this.kit.ribbon(p.x - nz * offset, .12, p.z + nx * offset,
        x + nx * .25 - nz * offset, .16, z + nz * .25 + nx * offset, AMBER, .05, fade * .65, false);
    }
    const chips = this.kit.low ? 2 : 5;
    for (let i = 0; i < chips; i++) {
      const side = (i % 2 ? -1 : 1) * (.22 + i * .07), travel = t * (.42 + i * .07);
      this.kit.draw('solid', p.x + nx * travel - nz * side, .05 + Math.sin(t * Math.PI) * (.12 + i * .025),
        p.z + nz * travel + nx * side, .24 + i % 2 * .10, .025, .08 + i % 3 * .03,
        i % 3 ? STEEL : 0x91a5ad, fade * .72, -p.angle + i + t, t * side, 30);
    }
  }

  private drawSlam(p: Impact): void {
    const k = this.kit, t = p.age / p.life;
    const u = Math.min(1, p.age / .235);
    const radius = p.size * (k.reducedMotion ? 1 : 1 - (1 - u) ** 2);
    const frontFade = Math.max(0, 1 - p.age / .42);
    if (p.age < .065) k.sprite('impact', p.x, .24, p.z, .8, .58, CORE, (1 - p.age / .065) * .75, 0, 'light');
    // Seven massive heavy beveled gunmetal 3D deck slabs erupt radially around the marine (target-ordnance.png!)
    const buckle = Math.max(0, 1 - p.age / .48), sectors = k.low ? 3 : 7;
    const slabPush = !k.low && buckle > 0;
    for (let i = 0; i < sectors && buckle > 0; i++) {
      const a = p.angle + i * TAU / sectors + Math.sin(i * 2.7) * .12, c = Math.cos(a), s = Math.sin(a);
      const inner = p.size * .14, outer = p.size * (.44 + .24 * (Math.sin(i * 3.76 + .2) ** 2));
      const arrival = Math.min(1, Math.max(0, (p.age - .012 * i) / .38));
      const bend = k.reducedMotion ? .08 : .42 * (1 - arrival * .45) * Math.min(1, arrival * 4.5);
      k.ribbon(p.x + c * inner, .052, p.z + s * inner,
        p.x + c * outer, .052, p.z + s * outer, 0x18191e, .09, buckle * .92, false);
      if (slabPush) {
        const sc = p.size * (.16 + .06 * (Math.sin(i * 2.1) ** 2));
        k.pushImmediateBoonMesh({
          kind: 'vfx_slag_chunk',
          x: p.x + c * (p.size * (.41 + .10 * (i % 2))), y: .16 + bend * .86, z: p.z + s * (p.size * (.41 + .10 * (i % 2))),
          scale: [sc * 1.18, .72 + bend * .88, Math.max(1.08, (outer - inner) * 1.24)],
          rotX: -bend * .92, rotY: yawFor(a) + (i % 2 ? .22 : -.18), rotZ: (i % 2 ? 1 : -1) * bend * .36,
          color: 0x686e78, rimColor: 0xffc341, roughness: .48, metallic: .52, subsurface: 0,
          emissiveCore: 1.15 * buckle, fresnel: 2.35, rimStrength: .92, hdr: 2.15,
        });
      }
      k.ribbon(p.x + c * inner - s * .08, .062, p.z + s * inner + c * .08,
        p.x + c * outer - s * .08, .062, p.z + s * outer + c * .08, 0xffc341, .022, buckle * .75, false);
    }
    const count = k.low ? 5 : 11;
    for (let i = 0; i < count; i++) {
      const seed = i * 2.39996323, f = Math.sin(seed * 3.17 + .4) ** 2;
      const a = seed + Math.sin(seed * 2.73) * .24;
      const c = Math.cos(a), s = Math.sin(a);
      const r = Math.min(p.size - .28, p.size * (.1 + f * .12) + (k.reducedMotion ? .045 : p.age) * p.size * (.45 + f * .35));
      const hop = Math.max(0, Math.sin(Math.min(1, p.age / (.45 + f * .2)) * Math.PI));
      // Unequal clipped steel shards eject along the same radial fissures.
      k.draw('shard', p.x + c * r, .065 + hop * (.18 + f * .38), p.z + s * r,
        .18 + f * .32, .035 + f * .025, .12 + (1 - f) * .16,
        i % 3 ? STEEL : 0x91a5ad, (1 - t) * .85,
        Math.PI / 2 - a + p.age * (f - .5), hop * (f - .4), 30);
      if (p.age < .24 && i % 3 === 0) {
        const px = p.x + c * r, pz = p.z + s * r;
        k.ribbon(px, .09 + hop * .3, pz, px - c * .32, .08 + hop * .3, pz - s * .32,
          AMBER, .018, frontFade * .65, false);
      }
      if (i % 2 === 0 && frontFade > 0) {
        const wake = radius * (.88 + f * .05);
        k.draw('smoke', p.x + c * wake, .18 + p.age * .28, p.z + s * wake,
          .42 + f * .52, .21 + f * .18, .2, DUST, frontFade * (.28 + f * .15), -a, .16 * Math.sin(a));
      }
    }
  }

  private drawRailTail(p: Impact, frame: AbilityFrame): void {
    const nx = Math.cos(p.angle), nz = Math.sin(p.angle), fade = 1 - p.age / p.life;
    if (!p.wallDone && frame.dt > 0 && frame.game?.geometry) {
      p.wallDone = true;
      this.railWallImpact(p, frame);
    }
    const heat = fade * .78, sideX = -nz, sideZ = nx, count = this.kit.low ? 2 : 4;
    for (let i = 0; i < count; i++) {
      const along = (.12 + i * .21 + Math.sin(i * 3.73) * .04) * p.size, px = p.x + nx * along, pz = p.z + nz * along;
      this.kit.ribbon(px - sideX * .12, .045, pz - sideZ * .12,
        px + nx * (1.3 + i * .21), .045, pz + nz * (1.3 + i * .21), AMBER, .025, heat, false);
      this.kit.ribbon(px + sideX * .12, .045, pz + sideZ * .12,
        px + nx * (1.3 + i * .21), .045, pz + nz * (1.3 + i * .21), AMBER, .025, heat, false);
    }
  }

  private railWallImpact(p: Impact, frame: AbilityFrame): void {
    const geometry = frame.game!.geometry, nx = Math.cos(p.angle), nz = Math.sin(p.angle);
    let contact = Infinity;
    // Presentation-only ray/edge intersections: no geometry mutation, collider query or scratch allocation.
    for (let i = -1; i < geometry.blockers.length; i++) {
      const r = i < 0 ? geometry.bounds : geometry.blockers[i];
      const x = r.x / UNIT, z = r.y / UNIT, right = (r.x + r.width) / UNIT, bottom = (r.y + r.height) / UNIT;
      contact = Math.min(contact, this.contactDistance(p, nx, nz, x, z, right, z),
        this.contactDistance(p, nx, nz, right, z, right, bottom),
        this.contactDistance(p, nx, nz, right, bottom, x, bottom),
        this.contactDistance(p, nx, nz, x, bottom, x, z));
    }
    for (let set = 0; set <= (geometry.voids?.length ?? 0); set++) {
      const polygon = set === 0 ? geometry.boundary : geometry.voids![set - 1];
      if (!polygon) continue;
      for (let i = 0; i < polygon.length; i++) {
        const a = polygon[i], b = polygon[(i + 1) % polygon.length];
        contact = Math.min(contact, this.contactDistance(p, nx, nz, a.x / UNIT, a.y / UNIT, b.x / UNIT, b.y / UNIT));
      }
    }
    if (!Number.isFinite(contact) || contact > p.size) return;
    const x = p.x + nx * contact, z = p.z + nz * contact, count = this.kit.low ? 8 : 24;
    p.wallDist = contact;
    this.kit.burst(x, .85, z, 'kinetic', this.kit.low ? 8 : 32, 5.5, .65);
    this.kit.flash(x, z, AMBER, 15, 6, 5, .2);
    this.kit.distort(x, z, 3.2, .009, .42);
    this.kit.spawnBoonMesh({
      kind: 'vfx_shock_wedge', x: x - nx * .12, y: .82, z: z - nz * .12,
      scale: [1.05, .85, 1.0], endScale: 2.0, rotY: yawFor(p.angle + Math.PI),
      life: .24, color: STEEL, rimColor: AMBER, mode: ShellMode.Ordnance,
      scrollU: .2, scrollV: 2.9, noiseScale: 1.8, dispAmp: .035,
      cover: .62, fresnel: 1.85, hdr: 2.1, curve: 'snap',
    });
    this.spawnShards(x - nx * .14, .75, z - nz * .14, p.angle + Math.PI, 1.15, this.kit.low ? 0 : 10, 4.2, 8.8, .54);
    this.kit.draw('spark', x - nx * .1, .85, z - nz * .1, 1.1, 1.1, 1, CORE, 1);
    const ring = this.kit.fx.spawn(FxMode.Shock, x - nx * .15, z - nz * .15, .45);
    ring.range = 1.1; ring.h0 = .06; ring.color = AMBER; ring.intensity = 1.3;
    for (let i = 0; i < count; i++) {
      const side = (i % 2 ? -1 : 1), lateral = .8 + i % 5 * .45;
      this.kit.mote('solid', x - nx * .08, .5 + i % 4 * .2, z - nz * .08,
        -nx * (1.1 + i % 3) - nz * lateral * side, 2.3 + i % 5 * .5,
        -nz * (1.1 + i % 3) + nx * lateral * side, .055 + i % 3 * .025, .9, i % 3 ? AMBER : STEEL);
    }
    this.dust(x, z, 2, this.kit.low ? 3 : 10);
  }

  private contactDistance(p: Impact, nx: number, nz: number, ax: number, az: number, bx: number, bz: number): number {
    const ex = bx - ax, ez = bz - az, determinant = nx * ez - nz * ex;
    if (Math.abs(determinant) < .000001) return Infinity;
    const dx = ax - p.x, dz = az - p.z;
    const along = (dx * ez - dz * ex) / determinant, edge = (dx * nz - dz * nx) / determinant;
    return along > .05 && edge >= 0 && edge <= 1 ? along : Infinity;
  }

  /** Lookdev Panel 04: Persistent glowing molten tectonic chasm + upheaved 3D steel deck slabs. */
  private drawFaultLine(zone: AbilityZoneSnapshot): void {
    const k = this.kit;
    const x0 = zone.x / UNIT, z0 = zone.y / UNIT, x1 = zone.x2 / UNIT, z1 = zone.y2 / UNIT;
    const dx = x1 - x0, dz = z1 - z0, length = Math.hypot(dx, dz);
    if (length < .2) return;
    const nx = dx / length, nz = dz / length, tx = -nz, tz = nx, angle = Math.atan2(dz, dx);
    const age = Math.max(0, (zone.durationMs - zone.remainingMs) / 1000);
    const open = k.reducedMotion ? 1 : Math.min(1, 1 - (1 - Math.min(1, age / .22)) ** 3);
    const settle = Math.min(1, zone.remainingMs / 350);
    const front = length * open;
    const endX = x0 + nx * front, endZ = z0 + nz * front;
    const pulse = k.reducedMotion ? .9 : .78 + .22 * Math.sin(k.time * 7 + zone.id);

    // Dark chasm trench + blazing molten inner core ribbon (Panel 04!)
    k.ribbon(x0, .048, z0, endX, .048, endZ, 0x0d0b09, Math.max(.42, zone.width / UNIT * .56), settle * .96, false);
    k.ribbon(x0, .054, z0, endX, .054, endZ, BRONZE, .28 * pulse, settle * .92, false);
    k.ribbon(x0, .06, z0, endX, .06, endZ, AMBER, .15 * pulse, settle * .98, false);
    k.ribbon(x0, .064, z0, endX, .064, endZ, CORE, .065 * pulse, settle, false);

    // Paired upheaved sculpted gunmetal deck slabs + molten-tungsten rift vents lining the chasm
    const pairs = k.low ? 3 : 7;
    for (let i = 0; i < pairs; i++) {
      const f = (i + .5) / pairs;
      if (f > open) break;
      const px = x0 + dx * f, pz = z0 + dz * f;
      const slabH = (.26 + .18 * Math.sin(i * 2.4 + zone.id) ** 2) * settle;
      for (let side = -1; side <= 1; side += 2) {
        const lat = side * (.44 + Math.sin(i * 3.1 + side) * .08);
        k.pushImmediateBoonMesh({
          kind: 'vfx_slag_chunk',
          x: px + tx * lat, y: slabH * .52, z: pz + tz * lat,
          scale: [.62, .42, .88],
          rotX: 0, rotY: yawFor(angle) + side * .14, rotZ: -side * (.52 * settle),
          color: IRON, rimColor: AMBER, roughness: .46, metallic: .8, subsurface: 0,
          emissiveCore: 1.35 * pulse, fresnel: 2.5, rimStrength: .82, hdr: 2.1 * pulse,
        });
      }
      if (!k.low && i % 2 === 0) {
        k.pushImmediateBoonMesh({
          kind: 'vfx_flame_lick',
          x: px, y: .06, z: pz,
          scale: [.34, .58 * pulse * settle, .34],
          rotX: .24 * Math.sin(i * 1.9 + k.time * 4), rotY: yawFor(angle) + (i % 4 ? .5 : -.5),
          color: 0xe67a10, rimColor: AMBER, mode: ShellMode.Pyro,
          scrollU: .22, scrollV: 2.7, noiseScale: 2.0, dispAmp: .06,
          fresnel: 1.45, cover: .68, hdr: 2.05 * pulse,
        });
      }
    }
  }

  private drawBulwark(e: DeployableSnapshot, dt: number, frame: AbilityFrame): void {
    let slot: Barrier | undefined;
    for (const b of this.barriers) if (b.id === e.id) { slot = b; break; }
    if (!slot) for (const b of this.barriers) if (b.id < 0) { slot = b; break; }
    if (!slot) return;
    const k = this.kit, x = e.x / UNIT, z = e.y / UNIT, length = e.length / UNIT, thickness = e.thickness / UNIT;
    const reinforced = !!e.reinforced, plow = !!e.plow, plowFast = !!e.plowUpgraded;
    if (slot.id !== e.id) {
      slot.id = e.id; slot.health = e.health; slot.pulse = slot.shotPulse = 0;
      slot.prevX = x; slot.prevZ = z; slot.moving = false; slot.skidClock = 0; slot.rumbleClock = 0;
      slot.contact = slot.shotContact = slot.hostileContact = 0; slot.hostileAge = 1;
    } else {
      slot.moving = plow && Math.hypot(x - slot.prevX, z - slot.prevZ) > .003;
      slot.prevX = x; slot.prevZ = z;
      if (dt > 0 && e.health < slot.health) {
        slot.pulse = .22;
        slot.contact = slot.hostileAge < .15 ? slot.hostileContact : 0;
        k.burst(x - Math.sin(e.angle) * slot.contact, .85, z + Math.cos(e.angle) * slot.contact, 'kinetic', 7, 1.4, .3);
        k.flash(x, z, EDGE, 3, 3.2, 2, .08);
        k.distort(x, z, length * .5, .002, .22, true);
      }
    }
    slot.seen = true; slot.health = e.health; slot.x = x; slot.z = z; slot.angle = e.angle; slot.length = length;
    slot.pulse = Math.max(0, slot.pulse - dt);
    slot.shotPulse = Math.max(0, slot.shotPulse - dt);
    slot.hostileAge += dt;
    const nx = Math.cos(e.angle), nz = Math.sin(e.angle), ux = -nz, uz = nx;
    const age = Math.max(0, (e.durationMs - e.remainingMs) / 1000);
    const growth = k.reducedMotion ? 1 : Math.min(1, age / .14), h = 2.4 * growth;
    const fade = Math.min(1, e.remainingMs / 180);
    const flicker = e.remainingMs < 1000 && !k.reducedMotion && !k.low
      ? .86 + Math.sin(k.time * 19 + e.id) * .05 : 1;
    const singlePost = e.length < 220 && length <= thickness * .9;
    const emitterSides = singlePost ? [0] : [-1, 1];
    const capZ = (scale: number) => singlePost ? Math.min(scale, length * .95) : scale;
    for (const side of emitterSides) {
      const along = side === 0 ? 0 : side * (e.length < 220 ? Math.max(thickness * .15, length * .5 - thickness * .35) : length * .5 - thickness * .35);
      const px = x + ux * along, pz = z + uz * along;
      // Heavy armored steel posts with glowing tungsten-amber vertical slits (Lookdev Panel 05)
      k.draw('bulwarkPost', px, .09, pz, thickness * .96, .18, capZ(thickness * .68), ARMOR_SLATE, fade, -e.angle);
      k.draw('bulwarkPost', px, h * .5 + .12, pz, thickness * .70, h * .94, capZ(thickness * .52),
        IRON, fade, -e.angle);
      k.draw('bulwarkPost', px - nx * thickness * .08, h + .12, pz - nz * thickness * .08,
        thickness * .65, h * .10, capZ(thickness * .54), EDGE, fade * .94, -e.angle);
      if (growth > 0) {
        k.ribbon(px - nx * thickness * .37, .25, pz - nz * thickness * .37,
          px - nx * thickness * .37, h * .78 + .14, pz - nz * thickness * .37, EDGE, .042, fade * .95, false, k.bulwarkRibbons);
        if (!k.low) k.sprite('glow', px - nx * thickness * .38, h * .53 + .14, pz - nz * thickness * .38,
          thickness * .62, h * .42, EDGE, fade * .32, side, 'bulwark', Math.PI / 2 - e.angle);
        if (reinforced) {
          k.pushImmediateBoonMesh({
            kind: 'vfx_shock_wedge', x: px + nx * .24, y: h * .5 + .1, z: pz + nz * .24,
            scale: [.34, .65, .48], rotY: yawFor(e.angle),
            color: STEEL, rimColor: EDGE, mode: ShellMode.Ordnance,
            scrollU: .18, scrollV: 2.2, noiseScale: 1.6, dispAmp: .025,
            cover: .56, fresnel: 1.9, hdr: 1.95,
          });
        }
      }
    }
    if (growth > 0) {
      const halfLength = Math.max(.01, length * .5 - thickness * .16), yaw = Math.PI / 2 - e.angle;
      const ribCount = Math.max(2, Math.min(BREACHER_LIMITS.panels, Math.round(BREACHER_LIMITS.panels * e.length / 220)));
      for (let panel = 0; panel < ribCount; panel++) {
        const along = (panel / (ribCount - 1) - .5) * halfLength * 2;
        const unfold = k.reducedMotion ? 1 : Math.max(0, Math.min(1, (age - Math.abs(panel - 3) * .025) / .18));
        if (unfold <= 0) continue;
        k.ribbon(x + ux * along, .12, z + uz * along,
          x + ux * along - nx * .08 * (1 - unfold), .12 + h * unfold, z + uz * along - nz * .08 * (1 - unfold),
          panel % 2 ? EDGE : CORE, reinforced ? .024 : .018, fade * (reinforced ? .68 : .52), false, k.bulwarkRibbons);
      }
      // Lookdev Panel 05: crisp curved 3D tungsten-amber shield baffle energy barrier
      k.pushImmediateBoonMesh({
        kind: 'vfx_shield_baffle',
        x: x - nx * (Math.max(.45, halfLength * .55)),
        y: .08,
        z: z - nz * (Math.max(.45, halfLength * .55)),
        scale: [Math.max(.55, halfLength * 1.15), h * .98, Math.max(.55, halfLength * .72)],
        rotY: yaw,
        color: reinforced ? 0x6b88a6 : 0x4c6884,
        rimColor: EDGE,
        mode: ShellMode.Ordnance,
        scrollU: .14, scrollV: 1.35, noiseScale: 1.6, dispAmp: .015,
        fresnel: 1.8, cover: fade * flicker * (reinforced ? .62 : .5), hdr: reinforced ? 2.05 : 1.85,
      });
      k.sprite(k.low ? 'scan' : 'hex', x - nx * thickness * .12, h * .5 + .12, z - nz * thickness * .12,
        halfLength, h * .5, EDGE, fade * flicker * (reinforced ? .44 : .34), e.id, 'bulwark', yaw);
      if (!k.low) k.sprite('scan', x + nx * thickness * .10, h * .5 + .12, z + nz * thickness * .10,
        halfLength, h * .5, BRONZE, fade * flicker * (reinforced ? .24 : .16), e.id, 'bulwark', yaw);
      k.ribbon(x + ux * halfLength, h + .12, z + uz * halfLength,
        x - ux * halfLength, h + .12, z - uz * halfLength, CORE, reinforced ? .046 : .036, .88 * fade, false, k.bulwarkRibbons);
      k.ribbon(x + ux * halfLength, .12, z + uz * halfLength,
        x - ux * halfLength, .12, z - uz * halfLength, BRONZE, .024, .48 * fade, false, k.bulwarkRibbons);

      // B4 FIX: Siege Plow advancing curved 3D armored prow wedge + flank ground-scraping sparks & skid trenches
      if (plow) {
        for (let side = -1; side <= 1; side += 2) {
          k.pushImmediateBoonMesh({
            kind: 'vfx_shock_wedge',
            x: x + ux * (side * halfLength * .45) + nx * .28, y: .58, z: z + uz * (side * halfLength * .45) + nz * .28,
            scale: [halfLength * .56, .62, .72], rotY: yawFor(e.angle + side * .42),
            color: IRON, rimColor: EDGE, mode: ShellMode.Ordnance,
            scrollU: .2, scrollV: 2.6, noiseScale: 1.8, dispAmp: .025,
            cover: .72, fresnel: 1.8, hdr: 2.0,
          });
        }
        if (slot.moving && dt > 0) {
          slot.skidClock += dt;
          slot.rumbleClock += dt;
          const sparkStep = k.low ? .09 : plowFast ? .025 : .035;
          if (slot.skidClock >= sparkStep) {
            slot.skidClock = 0;
            for (let side = -1; side <= 1; side += 2) {
              const px = x + ux * side * halfLength, pz = z + uz * side * halfLength;
              k.mote('spark', px, .08, pz, -nx * 3.8 + ux * side * .9, .9, -nz * 3.8 + uz * side * .9, .045, .28, side > 0 ? CORE : EDGE);
              k.scar('skid', px - nx * .18, pz - nz * .18, .28, IRON, 2.8, e.angle, .12);
            }
          }
          if (!k.low && !k.reducedMotion && slot.rumbleClock >= .28) {
            slot.rumbleClock = 0;
            k.distort(x + nx * .4, z + nz * .4, 2.1, .003, .26);
          }
        }
      }
      this.observeBarrierBullets(slot, e, frame, dt);
      this.fieldRipple(slot, x, z, nx, nz, ux, uz, thickness, halfLength, h, fade, yaw, false);
      this.fieldRipple(slot, x, z, nx, nz, ux, uz, thickness, halfLength, h, fade, yaw, true, reinforced);
    }
    k.lightAt(e.id, x, z, EDGE, reinforced ? 2.4 * fade : 1.8 * fade, 4.8);
  }

  private observeBarrierBullets(slot: Barrier, e: DeployableSnapshot, frame: AbilityFrame, dt: number): void {
    const bullets = frame.game?.bullets;
    if (dt <= 0 || !bullets) return;
    const nx = Math.cos(e.angle), nz = Math.sin(e.angle), ux = -nz, uz = nx;
    const x = e.x / UNIT, z = e.y / UNIT, halfLength = e.length / UNIT * .5;
    let considered = 0;
    for (const bullet of bullets) {
      if (bullet.kind !== 'player' && bullet.kind !== 'hazard') continue;
      if (considered++ >= 64) break;
      const vx = Math.cos(bullet.request.angle) * bullet.request.speed / UNIT;
      const vz = Math.sin(bullet.request.angle) * bullet.request.speed / UNIT;
      const dx = bullet.x / UNIT - x, dz = bullet.y / UNIT - z;
      const side = dx * nx + dz * nz, speed = vx * nx + vz * nz;
      if (Math.abs(speed) < .0001) continue;
      const along = dx * ux + dz * uz - side / speed * (vx * ux + vz * uz);
      if (Math.abs(along) >= halfLength) continue;
      if (bullet.kind === 'hazard') {
        const reach = bullet.request.speed / UNIT * dt * (frame.snapshot?.hostileTimeScale ?? 1);
        if (side * speed < 0 && Math.abs(side) < reach * 1.5 + e.thickness / UNIT) {
          slot.hostileContact = along; slot.hostileAge = 0;
        }
        continue;
      }
      // Reconstruct only the observed native player's last segment; never an aim ray.
      if (side * (side - speed * dt) > 0) continue;
      let seen = false;
      for (const crossing of this.crossings) if (crossing.bullet === bullet && crossing.barrier === e.id) { seen = true; break; }
      if (seen) continue;
      const crossing = this.crossings[this.crossingCursor++ % this.crossings.length];
      crossing.bullet = bullet; crossing.barrier = e.id;
      slot.shotContact = along; slot.shotPulse = .20;
    }
  }

  private fieldRipple(slot: Barrier, x: number, z: number, nx: number, nz: number, ux: number, uz: number,
    thickness: number, halfLength: number, height: number, fade: number, yaw: number, friendly: boolean, reinforced = false): void {
    const life = friendly ? .20 : .22, pulse = friendly ? slot.shotPulse : slot.pulse;
    if (pulse <= 0) return;
    const along = friendly ? slot.shotContact : slot.contact, age = life - pulse;
    const radius = Math.max(.02, Math.min(.14 + age * 2.7, halfLength - Math.abs(along), height * .42));
    const px = x + ux * along - nx * thickness * .14, pz = z + uz * along - nz * thickness * .14;
    this.kit.sprite('ring', px, Math.min(.85, height * .5 + .12), pz, radius, radius,
      friendly ? CORE : EDGE, pulse / life * fade * .92, 0, 'bulwark', yaw);
    if (friendly && reinforced) {
      this.kit.sprite('ring', px, Math.min(.85, height * .5 + .12), pz, radius * 1.45, radius * 1.45,
        EDGE, pulse / life * fade * .85, 0, 'bulwark', yaw);
      if (age < .04) {
        this.kit.spawnBoonMesh({
          kind: 'vfx_shock_wedge', x: px + nx * .18, y: Math.min(.85, height * .5 + .12), z: pz + nz * .18,
          scale: [.42, .42, .6], endScale: 1.4, rotY: yawFor(slot.angle),
          life: .14, color: STEEL, rimColor: EDGE, mode: ShellMode.Ordnance,
          scrollU: .2, scrollV: 3.0, noiseScale: 1.8, dispAmp: .03,
          cover: .58, fresnel: 1.85, hdr: 2.0, curve: 'snap',
        });
      }
    }
    if (!this.kit.low && age < .065) this.kit.sprite('impact', px, Math.min(.85, height * .5 + .12), pz,
      radius * .7, radius * .7, CORE, (1 - age / .065) * fade * .7, 0, 'light');
  }

  private collapseBarrier(b: Barrier): void {
    const count = this.kit.low ? 6 : 21, ux = -Math.sin(b.angle), uz = Math.cos(b.angle);
    this.spawnShards(b.x, .9, b.z, b.angle, Math.PI * .5, this.kit.low ? 0 : 8, 1.4, 3.8, .55, -.5, 1.8);
    for (let i = 0; i < count; i++) {
      const along = (i / Math.max(1, count - 1) - .5) * b.length;
      this.kit.mote('shard', b.x + ux * along, .5 + i % 4 * .55, b.z + uz * along,
        ux * Math.sin(i) * .9, -.4 - i % 3 * .2, uz * Math.sin(i) * .9, .1 + i % 3 * .035, .6 + i % 3 * .1, i % 3 ? EDGE : BRONZE);
    }
  }

  clear(): void {
    for (const c of this.casts) c.live = false;
    for (const p of this.impacts) p.live = false;
    for (const b of this.barriers) { b.id = -1; b.seen = false; b.pulse = b.shotPulse = 0; b.contact = b.shotContact = b.hostileContact = 0; b.hostileAge = 1; }
    for (const crossing of this.crossings) { crossing.bullet = undefined; crossing.barrier = -1; }
    this.crossingCursor = 0;
    for (const contact of this.contacts) contact.id = -1;
    this.contactCursor = 0;
    this.emissionClock = 0;
    this.ramStartValid = false; this.ramStartAge = 0;
    if (this.pressure?.seed === this.pressureSeed) this.pressure.live = false;
    this.pressure = undefined;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clear();
  }
}

/** Register this factory before renderer material preparation. */
export function createBreacherPresentation(kit: ElementKit): AbilityPresentation {
  return new BreacherPresentation(kit);
}
