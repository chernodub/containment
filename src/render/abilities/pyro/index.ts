import { Vector3, type Object3D } from 'three';
import type { AbilityEvent, AbilityZoneSnapshot } from '../../../game/abilities/contract';
import { ABILITY_CATALOG } from '../../../game/abilities/catalog';
import type { ElementKit } from '../ElementKit';
import { UNIT, type AbilityFrame, type AbilityPresentation } from '../types';
import { authoredVariation, impactBeat } from '../GraphicLanguage';
import { POOL_FLAME_PHASE } from '../EffectAtlas';
import { FxMode, type FxSlot } from '../FlagshipFx';
import { BOON_PALETTE } from '../../vfx/BoonPalette';
import { ShellMode } from '../../vfx/VolumetricVfxShaders';
import {
  spawnPyroCelBurst,
  spawnPyroCelPillar,
  spawnPyroCelSweep,
  spawnPyroCelWhipArc,
} from '../../vfx/divisionCelFx';

const FIRE = BOON_PALETTE.pyro.primary; // #ffb833 solar gold
const CORE = BOON_PALETTE.pyro.core;    // #fff5d4 molten white-gold
const SOOT = 0x101418;
const HOT = 0xffaf39;
const OCHRE = BOON_PALETTE.pyro.rim;    // #c85a10 deep ochre
const FAN = ABILITY_CATALOG.flashfire.shape;
const FAN_RANGE = FAN.kind === 'cone' ? FAN.range / UNIT : 0;
const FAN_ARC = FAN.kind === 'cone' ? FAN.arcRadians : 0;
const FUEL_FADE_MS = 600;
const TRANSIENT_CAPACITY = 24;
type Footprint = { live: boolean; x: number; z: number; angle: number; age: number };
type Transient = {
  live: boolean;
  lightId: number;
  kind: 'cone' | 'lob' | 'exhaust' | 'ignition' | 'cooling' | 'relay';
  age: number;
  life: number;
  x: number;
  z: number;
  tx: number;
  tz: number;
  angle: number;
  radius: number;
  range: number;
  targetIds?: readonly number[];
  arc: number;
  triplet?: boolean;
  tripletIndex?: number;
  scorchedFan?: boolean;
};

/** Four physical sources: a pressure jet, deck fuel, a liquid fire and a charged suit. */
class PyroPresentation implements AbilityPresentation {
  private readonly effects: Transient[] = Array.from({ length: TRANSIENT_CAPACITY }, (_, lightId) => ({
    live: false, lightId: 7100 + lightId, kind: 'cone', age: 0, life: 1, x: 0, z: 0, tx: 0, tz: 0,
    angle: 0, radius: 0, range: 0, arc: 0,
  }));
  private readonly surfaces = Array.from({ length: 32 }, () => ({ id: -1, part: 0, seen: false, seed: -1, slot: undefined as FxSlot | undefined }));
  private readonly burnYield = Array.from({ length: 32 }, () => ({
    zone: -1, seen: false, gain: 1, settledPockets: 0, supported: 0,
  }));
  private next = 0;

  /** Retained procedural surface; refreshed from native snapshots, no per-frame meshes/materials. */
  private surface(id: number, part: number, x: number, z: number, range: number, angle: number, arc: number, h0: number, h1: number, intensity: number, fuel = false, stripLength = -1, force?: FxMode): void {
    let owner: (typeof this.surfaces)[number] | undefined;
    for (const candidate of this.surfaces) if (candidate.id === id && candidate.part === part) { owner = candidate; break; }
    if (!owner) for (const candidate of this.surfaces) if (candidate.id === -1) { owner = candidate; break; }
    if (!owner) return;
    owner.id = id; owner.part = part; owner.seen = true;
    const mode = force ?? (stripLength >= 0 ? FxMode.FuelStrip : fuel ? FxMode.Fuel : FxMode.Fire);
    let slot = owner.slot;
    if (!slot?.live || slot.seed !== owner.seed || slot.mode !== mode || slot.life < 1000) {
      slot = owner.slot = this.kit.fx.spawn(mode, x, z, 1e6); owner.seed = slot.seed;
    }
    slot.x = x; slot.z = z; slot.mx = x; slot.mz = z;
    slot.range = stripLength >= 0 ? stripLength : range; slot.angle = angle; slot.arc = arc; slot.inner = stripLength >= 0 ? range : 0;
    slot.h0 = h0; slot.h1 = h1; slot.param = part % 2 ? .45 : .12;
    // Hold the hot portion of the Fire envelope; flow still uses the presentation clock.
    if (!fuel) slot.age = .09;
    slot.intensity = intensity;
    if (fuel) slot.param = intensity;
    else if (id < 0 || range < 1.5) slot.param = -1;
    if (mode === FxMode.Tongues) { slot.param = intensity; slot.intensity = 1; slot.angle = angle; }
  }
  private emission = 0;
  private shimmer = 0;
  private readonly prints: Footprint[] = Array.from({ length: 12 }, () => ({ live: false, x: 0, z: 0, angle: 0, age: 0 }));
  private printCursor = 0;
  private printClock = 0;
  private disposed = false;
  private suitAngle = 0;
  private muzzle?: Object3D;
  private readonly source = new Vector3();
  private suit?: Object3D;
  private readonly shoulders: (Object3D | undefined)[] = [undefined, undefined];
  private readonly vent = new Vector3();
  private readonly locateVents = (node: Object3D): void => {
    const name = node.name.replace(/\./g, '');
    if (name === 'upper_armL') this.shoulders[0] = node;
    if (name === 'upper_armR') this.shoulders[1] = node;
  };

  constructor(private readonly kit: ElementKit) {}

  private tripletCount = 0;
  private lastRelayFlash = -1;
  private coreImmunityUntil = -1;
  private acquire(kind: Transient['kind'], x: number, z: number, life: number): Transient {
    const effect = this.effects[this.next++ % TRANSIENT_CAPACITY];
    effect.live = true; effect.kind = kind; effect.x = x; effect.z = z;
    effect.tx = x; effect.tz = z; effect.age = 0; effect.life = life;
    effect.angle = 0; effect.radius = 0; effect.range = 0; effect.arc = 0;
    effect.triplet = false; effect.tripletIndex = 0; effect.scorchedFan = false;
    return effect;
  }

  event(event: AbilityEvent, x: number, y: number): void {
    if (this.disposed || !Number.isFinite(x) || !Number.isFinite(y)) return;
    x /= UNIT; const z = y / UNIT, kit = this.kit;
    if (event.phase === 'denied' || event.phase === 'ready' || event.phase === 'overdrive-ready') return;
    if (event.ability === 'afterburn') {
      if (event.phase === 'dash-start') {
        const p = this.acquire('exhaust', x, z, .3);
        p.angle = event.angle ?? 0;
        p.tx = (event.targetX ?? x * UNIT) / UNIT;
        p.tz = (event.targetY ?? y) / UNIT;
        kit.flash(x, z, FIRE, 14, 5.5, 2, .18);
        if (!kit.low) {
          const cx = Math.cos(p.angle), sz = Math.sin(p.angle);
          for (let side = -1; side <= 1; side += 2) {
            kit.spawnBoonMesh({
              kind: 'vfx_flame_funnel',
              x: x - cx * 0.32 - sz * side * 0.22,
              y: 0.72,
              z: z - sz * 0.32 + cx * side * 0.22,
              scale: [0.36, 0.95, 0.36],
              endScale: 1.25,
              rotZ: -Math.PI / 2,
              rotY: -(p.angle + Math.PI),
              life: 0.22,
              color: 0xe66800,
              rimColor: CORE,
              mode: ShellMode.Pyro,
              fresnel: 1.4,
              cover: 0.72,
              hdr: 2.35,
              curve: 'snap',
            });
          }
        }
      } else if (event.phase === 'dash-end') {
        const tx = (event.targetX ?? x * UNIT) / UNIT, tz = (event.targetY ?? y) / UNIT;
        kit.burst(tx, .15, tz, 'pyro', 16, 1.4, .4);
        kit.distort(tx, tz, 1.8, .0038, .45, true);
        if (kit.celSink) {
          spawnPyroCelWhipArc(kit.celSink, x, z, tx, tz, x + z, 0.52, 0.55, 0.42);
          spawnPyroCelBurst(kit.celSink, tx, tz, 1.5, tx + tz, 1, true, 0.85);
        }
        const length = Math.hypot(tx - x, tz - z);
        kit.scar('soot', (x + tx) * .5, (z + tz) * .5, Math.max(.7, length * .5),
          SOOT, 4.5, Math.atan2(tz - z, tx - x), .68);
      }
      return;
    }
    if (event.ability === 'flashfire') {
      // Panel 05: Ember Relay parabolic ballistic arcs MUST be handled BEFORE the circle early-return!
      if (event.transformation === 'ember-relay' && event.phase === 'impact') {
        const tx = (event.targetX ?? x * UNIT) / UNIT, tz = (event.targetY ?? y) / UNIT;
        const r = this.acquire('relay', x, z, .34);
        r.tx = tx; r.tz = tz; r.radius = Math.max(.45, (event.radius ?? 24) / UNIT);
        if (kit.celSink) spawnPyroCelWhipArc(kit.celSink, x, z, tx, tz, x * 2 + z, 0.36, 1.25, 0.38);
        if (!kit.low && kit.time - this.lastRelayFlash > 0.12) {
          this.lastRelayFlash = kit.time;
          kit.flash(tx, tz, FIRE, 10, 3.8, 2, .16);
        }
        return;
      }
      if (event.phase === 'burst') {
        const ballR = Math.max(0.95, (event.radius ?? 42) / UNIT);
        kit.burst(x, .6, z, 'pyro', 12, 2.2, .45);
        kit.flash(x, z, CORE, 9, 3.4, 3, .18);
        if (kit.celSink) {
          spawnPyroCelBurst(kit.celSink, x, z, Math.max(1.4, ballR * 0.95), x + z, 2, true, 0.9);
        } else {
          kit.spawnBoonMesh({
            kind: 'vfx_flame_funnel', x, y: 0.04, z,
            scale: [ballR * 0.42, ballR * 1.05, ballR * 0.42], endScale: 1.18, spinY: 5.5,
            life: 0.4, color: 0xff9e1b, rimColor: CORE,
            mode: ShellMode.Pyro, fresnel: 1.4, cover: 0.78, noiseScale: 2.1, dispAmp: 0.1, hdr: 2.35, curve: 'burst',
          });
        }
        kit.spawnBoonMesh({
          kind: 'vfx_shock_torus', x, y: 0.16, z,
          scale: ballR * 0.52, endScale: 1.9,
          life: 0.36, color: 0xff9e1b, rimColor: CORE,
          mode: ShellMode.Pyro, fresnel: 2.0, cover: 0.6, hdr: 2.3, curve: 'burst',
        });
        if (!kit.low) {
          for (let i = 0; i < 4; i++) {
            const a = i * Math.PI * 0.5 + 0.4;
            kit.spawnBoonMesh({
              kind: 'vfx_flame_lick',
              x: x + Math.cos(a) * 0.22, y: 0.08, z: z + Math.sin(a) * 0.22,
              vx: Math.cos(a) * 1.8, vy: 0.5, vz: Math.sin(a) * 1.8,
              scale: [0.58, 0.78, 0.58], endScale: 1.28,
              rotX: 0.58, rotY: Math.PI * 0.5 - a,
              life: 0.34, color: 0xe66800, rimColor: CORE,
              mode: ShellMode.Pyro, fresnel: 1.35, cover: 0.74, hdr: 2.3, curve: 'burst',
            });
            kit.spawnBoonMesh({
              kind: 'vfx_slag_chunk', x, y: 0.42, z,
              vx: Math.cos(a + 0.3) * (2.6 + (i % 2) * 1.4),
              vy: 2.8 + (i % 2) * 1.2,
              vz: Math.sin(a + 0.3) * (2.6 + (i % 2) * 1.4),
              gravity: -14, scale: 0.24, endScale: 0.32, spinX: 6, spinY: 4,
              life: 0.5, color: 0x26211e, rimColor: FIRE, roughness: 0.44, metallic: 0.8, emissiveCore: 1.45, hdr: 2.25, curve: 'burst',
            });
          }
        }
        return;
      }
      // Panel 04: Scorched Fan emits a separate circle receipt; draw its ribbed charred fan + leading crest!
      if (event.transformation === 'scorched-fan' && event.phase === 'impact') {
        const fanAngle = event.angle ?? 0;
        const tx = (event.targetX ?? x * UNIT) / UNIT, tz = (event.targetY ?? y) / UNIT;
        const fanRange = Math.max(2.5, Math.hypot(tx - x, tz - z) + ((event.radius ?? 120) / UNIT) * 0.65);
        const scorch = kit.fx.spawn(FxMode.Scorch, x, z, 2.2);
        scorch.angle = fanAngle; scorch.arc = 1.25; scorch.range = fanRange; scorch.inner = .06; scorch.h0 = scorch.h1 = .038;
        scorch.param = 1.0; // Triggers Panel 04 ribbed charred fan + golden veins + hooked leading crest
        if (kit.celSink) spawnPyroCelSweep(kit.celSink, x, z, fanAngle, fanRange, 0.62, x + z);
        kit.flash(x + Math.cos(fanAngle) * fanRange * .72, z + Math.sin(fanAngle) * fanRange * .72, FIRE, 11, 5.5, 3, .26);
        kit.distort(x + Math.cos(fanAngle) * fanRange * .5, z + Math.sin(fanAngle) * fanRange * .5, fanRange * .5, .0045, .65, true);
        if (!kit.low) {
          for (let i = 0; i < 6; i++) {
            const a = fanAngle + (i / 5 - 0.5) * 1.05;
            kit.spawnBoonMesh({
              kind: 'vfx_slag_chunk',
              x: x + Math.cos(a) * fanRange * 0.78, y: 0.2, z: z + Math.sin(a) * fanRange * 0.78,
              vx: Math.cos(a) * (2.2 + (i % 3) * 0.9), vy: 2.2 + (i % 2) * 1.2, vz: Math.sin(a) * (2.2 + (i % 3) * 0.9),
              gravity: -12, scale: 0.22, endScale: 0.32, spinX: 5, spinY: 3.5,
              life: 0.54, color: 0x26211e, rimColor: FIRE, roughness: 0.44, metallic: 0.8, emissiveCore: 1.45, hdr: 2.25, curve: 'burst',
            });
          }
        }
        return;
      }
      // Scorched Fan emits a separate circle receipt; its snapshot supplies the pool.
      if (event.radius !== undefined && event.arcRadians === undefined) return;
      if (event.phase === 'cast') {
        const a = event.angle ?? 0;
        kit.mote('spark', x + Math.cos(a) * .35, .7, z + Math.sin(a) * .35,
          Math.cos(a) * 1.5, .2, Math.sin(a) * 1.5, .05, .12, CORE);
      } else if (event.phase === 'impact') {
        const p = this.acquire('cone', x, z, 1.35);
        p.angle = event.angle ?? 0; p.range = (event.length ?? FAN_RANGE * UNIT) / UNIT;
        p.arc = event.arcRadians ?? FAN_ARC;
        p.targetIds = event.targetIds;
        const c = Math.cos(p.angle), s = Math.sin(p.angle);
        const scorch = kit.fx.spawn(FxMode.Scorch, x, z, 2.4);
        scorch.angle = p.angle; scorch.arc = p.arc; scorch.range = p.range; scorch.inner = .06; scorch.h0 = scorch.h1 = .034;
        scorch.param = 0.0;
        if (kit.celSink) spawnPyroCelSweep(kit.celSink, x, z, p.angle, p.range, p.arc * 0.5, x + z + 3);
        kit.flash(x + c * 1.2, z + s * 1.2, CORE, 22, 8.5, 4, .2);
        kit.flash(x + c * p.range * .6, z + s * p.range * .6, FIRE, 14, p.range, 3, .34);
        kit.distort(x + c * p.range * .5, z + s * p.range * .5, p.range * .55, .0055, .7, true);
        kit.camera(.24, p.angle);
        // Embers thrown forward through the cone (inside the arc), falling under gravity.
        for (let i = 0, n = kit.low ? 8 : 30; i < n; i++) {
          const v = authoredVariation(i * 1.37 + 2.1), a = p.angle + (authoredVariation(i * 2.71, 3) - .5) * p.arc * .8;
          const speed = p.range * (.9 + v * 1.1);
          kit.mote('spark', x + c * .6, .85 + v * .3, z + s * .6, Math.cos(a) * speed, .6 + v * 1.4, Math.sin(a) * speed,
            .022 + v * .02, .45 + v * .5, i % 3 ? HOT : CORE);
        }
      }
      return;
    }
    if (event.ability === 'napalm-charge') {
      const isTriplet = event.transformation === 'napalm-triplet';
      if (event.phase === 'cast') {
        const p = this.acquire('lob', x, z, Math.max(.05, (event.durationMs ?? 350) / 1000));
        p.tx = (event.targetX ?? x * UNIT) / UNIT; p.tz = (event.targetY ?? y) / UNIT;
        p.radius = (event.radius ?? 120) / UNIT;
        p.triplet = isTriplet;
        p.tripletIndex = isTriplet ? (this.tripletCount++ % 3) : 0;
      } else if (event.phase === 'impact') {
        this.tripletCount = 0;
        const tx = (event.targetX ?? x * UNIT) / UNIT, tz = (event.targetY ?? y) / UNIT;
        const radius = (event.radius ?? 120) / UNIT;
        // Authoritative landing immediately retires matching in-flight canisters.
        for (const p of this.effects) if (p.live && p.kind === 'lob' && Math.hypot(p.tx - tx, p.tz - tz) < .02) p.live = false;
        kit.burst(tx, .25, tz, 'pyro', isTriplet ? 22 : 36, 3.5, .65);
        // Landing splashes are ballistic liquid, never a ring of repeated fire stamps.
        const heading = authoredVariation(tx, tz) * Math.PI * 2;
        kit.scar('fuel-rim', tx, tz, radius, SOOT, 10, heading, radius * .78);
        kit.flash(tx, tz, CORE, isTriplet ? 18 : 24, Math.max(6, radius * 1.8), isTriplet ? 4 : 5, .28);
        kit.distort(tx, tz, radius * 1.1, .004, .65, true);
        kit.camera(isTriplet ? .18 : .26);
        if (kit.celSink) {
          spawnPyroCelBurst(kit.celSink, tx, tz, Math.max(1.8, radius * 0.85), tx + tz, isTriplet ? 2 : 3, true, isTriplet ? 0.88 : 1.0);
        } else {
          kit.spawnBoonMesh({
            kind: 'vfx_shock_torus', x: tx, y: 0.16, z: tz,
            scale: radius * 0.5, endScale: 1.95,
            life: 0.42, color: 0xff9e1b, rimColor: CORE,
            mode: ShellMode.Pyro, fresnel: 2.0, cover: 0.6, hdr: 2.3, curve: 'burst',
          });
          kit.spawnBoonMesh({
            kind: 'vfx_flame_funnel', x: tx, y: 0.04, z: tz,
            scale: [radius * 0.36, radius * 0.72, radius * 0.36], endScale: 1.18, spinY: 5.2,
            life: 0.46, color: 0xe66800, rimColor: CORE,
            mode: ShellMode.Pyro, fresnel: 1.45, cover: 0.72, hdr: 2.35, curve: 'burst',
          });
        }
        if (!kit.low) {
          const shardCount = isTriplet ? 4 : 7;
          for (let i = 0; i < shardCount; i++) {
            const a = heading + i * (Math.PI * 2 / shardCount);
            kit.spawnBoonMesh({
              kind: 'vfx_slag_chunk', x: tx, y: 0.25, z: tz,
              vx: Math.cos(a) * (2.8 + (i % 2) * 1.4), vy: 3.1 + (i % 3) * 0.9, vz: Math.sin(a) * (2.8 + (i % 2) * 1.4),
              gravity: -14, scale: 0.26, endScale: 0.34, spinX: 6, spinY: 4,
              life: 0.56, color: 0x221b16, rimColor: FIRE, roughness: 0.46, metallic: 0.78, emissiveCore: 1.45, hdr: 2.25, curve: 'burst',
            });
          }
        }
        const p = this.acquire('ignition', tx, tz, .65); p.radius = radius; p.range = 1; p.angle = heading;
      }
      return;
    }
    if (event.ability === 'meltdown') {
      if (event.phase === 'tick') {
        const ids = event.targetIds;
        if (!ids || kit.time < kit.heatUntil) return;
        let chosen: number | undefined, best = -Infinity;
        for (const id of ids) {
          const candidate = kit.statusActor(id);
          if (!candidate || !candidate.root.visible) continue;
          const p = candidate.root.position;
          const margin = kit.landingMargin(p.x, candidate.height, p.z);
          const separation = Math.hypot(p.x-x, p.z-z);
          const score = Math.min(0, margin)*20 + Math.min(3, separation) + candidate.height*.8;
          if (score > best) { best = score; chosen = id; }
        }
        const actor = chosen === undefined ? undefined : kit.statusActor(chosen);
        if (actor && chosen !== undefined) {
          kit.heatVictim = chosen;
          kit.heatUntil = kit.time + .59;
          const body = actor.root.position;
          const angle = Math.atan2(body.z - z, body.x - x);
          actor.hit?.(.82, angle);
          actor.reactToElement?.('fire', angle);
          actor.powerAccent?.('pyro', angle);
          for (let i = -1; i <= 1; i++) {
            const a = angle + i * .38;
            kit.mote('spark', body.x, body.y + actor.height * .58, body.z,
              Math.cos(a) * 2.8, 1.3 + i * .3, Math.sin(a) * 2.8,
              i === 0 ? .46 : .24, .32, i === 0 ? CORE : HOT);
          }
        }
        return;
      }
      if (event.phase === 'impact' || event.phase === 'burst') {
        const radius = (event.radius ?? 130) / UNIT;
        const p = this.acquire('ignition', x, z, event.phase === 'burst' ? .38 : .65); p.radius = radius; p.angle = event.angle ?? 0;
        if (event.phase === 'impact') kit.ringEjecta(x, z, radius, 'pyro');
        else kit.burst(x, .35, z, 'pyro', 12, 3, .65);
        if (event.phase === 'burst' && (event.transformation === 'meltdown-core' || (event.radius ?? 0) > 130)) {
          // Meltdown Core Phase 2: blinding solar core detonation across 260 units!
          const isCore = event.transformation === 'meltdown-core';
          if (isCore) {
            this.coreImmunityUntil = kit.time + 0.6;
            kit.exposureFlash(0.65);
            const col = kit.fx.spawn(FxMode.Pillar, x, z, .48);
            col.param = 1; col.range = 1.6; col.h0 = .05; col.h1 = 4.5; col.color = CORE; col.intensity = 1.6;
            kit.camera(.55);
            if (kit.celSink) spawnPyroCelPillar(kit.celSink, x, z, Math.max(2.6, radius * 0.85), 4.4, x + z, 3);
            kit.spawnBoonMesh({
              kind: 'vfx_molten_core', x, y: 0.75, z, scale: 0.65, endScale: 0.4,
              spinX: 3.2, spinY: 4.5, life: 0.52,
              color: 0x221610, rimColor: CORE, roughness: 0.44, metallic: 0.2, emissiveCore: 2.0, hdr: 2.55, curve: 'snap',
            });
            kit.spawnBoonMesh({
              kind: 'vfx_flame_funnel', x, y: 0.04, z,
              scale: [radius * 0.38, radius * 0.95, radius * 0.38], endScale: 1.2, spinY: 6.2,
              life: 0.52, color: 0xff9e1b, rimColor: CORE,
              mode: ShellMode.Pyro, fresnel: 1.4, cover: 0.78, noiseScale: 2.1, dispAmp: 0.1, hdr: 2.35, curve: 'burst',
            });
            kit.spawnBoonMesh({
              kind: 'vfx_shock_torus', x, y: 0.38, z, scale: 0.8, endScale: radius / 0.8,
              life: 0.44, color: 0xe66800, rimColor: CORE,
              mode: ShellMode.Pyro, fresnel: 2.2, cover: 0.56, hdr: 2.35, curve: 'burst',
            });
            if (!kit.low) {
              for (let i = 0; i < 14; i++) {
                const a = i * 2.39996 + 0.2, v = (i % 4) / 4;
                kit.spawnBoonMesh({
                  kind: 'vfx_slag_chunk', x, y: 0.55, z,
                  vx: Math.cos(a) * (4.2 + v * 5.2), vy: 3.6 + v * 4.2, vz: Math.sin(a) * (4.2 + v * 5.2),
                  gravity: -15, scale: 0.32, endScale: 0.34, spinX: 6.5, spinY: 4.2,
                  life: 0.72, color: 0x26211e, rimColor: FIRE, roughness: 0.44, metallic: 0.8, emissiveCore: 1.5, hdr: 2.25, curve: 'burst',
                });
              }
            }
          }
          const front = kit.fx.spawn(FxMode.Climax, x, z, .62);
          front.range = radius; front.arc = 2; front.h0 = .044;
          front.param = 1; front.color = HOT;
          kit.flash(x, z, CORE, isCore ? 34 : 18, isCore ? 12 : 8, 6, isCore ? .26 : .2);
          kit.flash(x, z, FIRE, isCore ? 18 : 10, isCore ? 10 : 7, 4, .45);
          kit.distort(x, z, radius, isCore ? .0085 : .005, isCore ? .95 : .6, true);
        } else {
          kit.flash(x, z, FIRE, event.phase === 'burst' ? 5 : 14, 6, event.phase === 'burst' ? 3 : 6, .25);
          kit.distort(x, z, radius, .004, .6, true);
        }
        // VFX15: the rupture (heat column, molten floor) lives in OverdrivePayoff; no ring.
        void radius;
      } else if (event.phase === 'end') {
        const cooling=this.acquire('cooling',x,z,.65);cooling.angle=this.suitAngle;
        kit.ring(x, z, .9, HOT, .35, true);
        kit.burst(x, .2, z, 'pyro', 12, .8, .7);
        for (let i = 0; i < (kit.low ? 2 : 5); i++) kit.mote('smoke', x + Math.cos(i * 2.4) * .4, .5, z + Math.sin(i * 2.4) * .4, 0, .55, 0, .5, 1.3, SOOT);
      }
    }
  }

  hasLiveEffects(): boolean { return this.effects.some(p => p.live) || this.prints.some(p => p.live) || this.surfaces.some(p => p.id >= 0); }

  update(frame: AbilityFrame): void {
    if (this.disposed || !frame.visible) return;
    const kit = this.kit, dt = Math.max(0, frame.dt);
    for (const pool of this.burnYield) {
      if (!pool.seen) pool.zone = -1;
      pool.seen = false;
    }
    for (const surface of this.surfaces) surface.seen = false;
    this.emission += dt; this.shimmer += dt;
    const emit = dt > 0 && this.emission >= (kit.low ? .15 : .065);
    const shimmer = dt > 0 && this.shimmer >= .32;
    if (emit) this.emission = 0;
    if (shimmer) this.shimmer = 0;
    for (const p of this.effects) {
      if (!p.live) continue;
      p.age += dt;
      if (p.age >= p.life) { p.live = false; continue; }
      if (p.kind === 'cone') this.cone(p, emit, frame);
      else if (p.kind === 'lob') this.lob(p, emit);
      else if (p.kind === 'exhaust') this.exhaust(p, frame, emit);
      else if (p.kind === 'cooling') this.cooling(p);
      else if (p.kind === 'relay') this.relay(p);
      else this.ignition(p);
    }
    if (frame.snapshot?.slots?.overdrive?.id === 'meltdown' && frame.snapshot.overdrive.active && frame.game) {
      const player = frame.game.player;
      this.printClock -= dt;
      if (dt > 0 && Math.hypot(player.vx, player.vy) > 18 && this.printClock <= 0) {
        const print = this.prints[this.printCursor++ % this.prints.length], side = this.printCursor % 2 ? 1 : -1;
        print.live = true; print.age = 0; print.angle = Math.atan2(player.vy, player.vx);
        print.x = player.x / UNIT - Math.cos(print.angle) * .3 - Math.sin(print.angle) * side * .14;
        print.z = player.y / UNIT - Math.sin(print.angle) * .3 + Math.cos(print.angle) * side * .14;
        this.printClock = kit.low ? .28 : .16;
      }
    }
    for (const print of this.prints) {
      if (!print.live) continue;
      print.age += dt;
      if (print.age >= 1.5) { print.live = false; continue; }
      const fade = 1 - print.age / 1.5;
      kit.draw('decal', print.x, .035, print.z, .64, .22, 1, 0x231b16, fade * .58, 0, -print.angle, 9);
      kit.directedFlame(print.x, .04, print.z, .16, .36, print.angle + Math.PI, 1.1, print.angle + print.x, fade * .42);
    }
    // Post-Meltdown-Core 0.6s escape immunity golden-white halo around the marine
    if (kit.time < this.coreImmunityUntil && frame.game) {
      const px = frame.game.player.x / UNIT, pz = frame.game.player.y / UNIT;
      const haloFade = Math.max(0, (this.coreImmunityUntil - kit.time) / 0.6);
      kit.outline(px, pz, 0.85, CORE, 0.72 * haloFade, 1);
      kit.pushImmediateBoonMesh({
        kind: 'ring', x: px, y: 1.05, z: pz, scale: 0.78, rotX: Math.PI / 2,
        color: CORE, rimColor: FIRE, hdr: 3.0, cover: 0.25,
      });
    }
    if (!frame.snapshot) {
      for (const surface of this.surfaces) { if (surface.slot && surface.slot.seed === surface.seed) surface.slot.live = false; surface.id = -1; surface.slot = undefined; }
      return;
    }
    for (const zone of frame.snapshot.zones) {
      if (zone.element !== 'pyro' || zone.remainingMs <= 0) continue;
      if (zone.shape === 'strip') this.fireStrip(zone, emit);
      else this.firePool(zone, emit, shimmer, frame);
    }
    if (frame.snapshot.slots?.overdrive?.id === 'meltdown' && frame.snapshot.overdrive.active && frame.game) {
      kit.grade(.7);
      let count = 0;
      for (const bullet of frame.game.bullets) {
        if (bullet.kind !== 'player') continue;
        if (count++ >= (kit.low ? 8 : 30)) break;
        const bx = bullet.x / UNIT, bz = bullet.y / UNIT, a = bullet.request.angle;
        kit.ribbon(bx - Math.cos(a) * .9, .85, bz - Math.sin(a) * .9, bx, .85, bz, CORE, .045, .7, false);
        if (emit && !kit.low) kit.mote('spark', bx, .85, bz, -.1 * Math.cos(a), .2, -.1 * Math.sin(a), .035, .32, FIRE);
      }
    }
    for (const surface of this.surfaces) if (!surface.seen && surface.id !== -1) {
      if (surface.slot && surface.slot.seed === surface.seed) surface.slot.live = false;
      surface.id = -1; surface.slot = undefined;
    }
  }

  private readonly joints = new WeakMap<Object3D,Object3D[]>();
  private readonly hitPosition = new Vector3();

  private cone(p: Transient, emit: boolean, frame: AbilityFrame): void {
    const kit = this.kit, hot = impactBeat(p.age);
    const c = Math.cos(p.angle), s = Math.sin(p.angle);
    const fade = Math.max(0, 1 - Math.max(0, p.age - .18) / .4);
    if (fade > 0) {
      if (!this.muzzle || !this.visibleSocket(this.muzzle, frame.marine)) this.muzzle = frame.marine ? this.findMuzzle(frame.marine) : undefined;
      if (this.muzzle) this.muzzle.getWorldPosition(this.source);
      else this.source.set(p.x + c * .55, .95, p.z + s * .55);
      kit.sprite('glow', p.x + c*p.range*.48, .05, p.z + s*p.range*.48, p.range*.42, p.range*.27, FIRE, fade*.25, 0, 'ground-light');
      if (p.age < .12) for (const id of p.targetIds ?? []) {
        const actor=kit.statusActor(id);
        if (!actor) continue;
        const root=actor.root, pos=root.position;
        let bones=this.joints.get(root);
        if (!bones) {
          bones=[];
          root.traverse(node=>{ if (node.type==='Bone') bones!.push(node); });
          this.joints.set(root,bones);
        }
        root.updateWorldMatrix(true,true);
        const dx=p.x-pos.x, dz=p.z-pos.z, distance=Math.max(.01,Math.hypot(dx,dz));
        let best=-Infinity;
        this.hitPosition.set(pos.x,actor.height*.48,pos.z);
        for (const bone of bones) {
          const m=bone.matrixWorld.elements;
          if (m[13]<actor.height*.22 || m[13]>actor.height*.82) continue;
          const facing=((m[12]-pos.x)*dx+(m[14]-pos.z)*dz)/distance;
          const score=facing-.55*Math.abs(m[13]-actor.height*.52);
          if (score>best) { best=score; this.hitPosition.set(m[12],m[13],m[14]); }
        }
        const hit=this.hitPosition, age=p.age/.12;
        const variation=authoredVariation(id*1.73);
        const side=id%2 ? 1 : -1;
        const outward=.17+.12*variation;
        const hx=hit.x+dx/distance*outward, hz=hit.z+dz/distance*outward;
        kit.draw('contact',hx,hit.y,hz,.25+.09*variation,.30,1,CORE,(1.-age*.55)*kit.flashIntensity,0,id*.71,900+age);
        kit.draw('contact',hx+side*dz/distance*.22,hit.y+.16,hz-side*dx/distance*.22,
          .12,.24,1,HOT,(1.-age)*.88,0,side*.72,900+age);
      }
      const tongueOpacity = fade * (.16 + .84 * Math.max(0, 1 - Math.max(0, p.age - .045) / .15));
      kit.fireFan(p.x, p.z, p.range, p.angle, p.arc, tongueOpacity, this.source.y, this.source.x, this.source.z, p.age <= .15);
    }
    // Compact white-yellow muzzle core, only for the first beats.
    if (p.age < .055) {
      const k = 1 - p.age / .055;
      kit.draw('spark', this.source.x + c * .15, this.source.y, this.source.z + s * .15, .68 * k + .16, .46 * k + .12, 1, 0xfff9e9, k);
      kit.draw('spark', this.source.x + c * .4, this.source.y, this.source.z + s * .4, .5 * k, .14 * k, 1, 0xffd27a, .8 * k, 0, -p.angle);
    }
    kit.lightAt(p.lightId, p.x + c * p.range * .4, p.z + s * p.range * .4, FIRE, (5 + 18 * hot) * fade * (.28 + .72 * Math.max(0, 1 - p.age / .2)), Math.max(8, p.range * 1.2));
    if (emit && !kit.low && p.age < .5) {
      const a = p.angle + Math.sin(p.age * 43) * p.arc * .3, r = p.range * (.5 + (p.age * 3.1) % .4);
      kit.mote('spark', p.x + Math.cos(a) * r, .5, p.z + Math.sin(a) * r, Math.cos(a) * 2, 1.4, Math.sin(a) * 2, .03, .8, HOT);
    }
  }

  private visibleSocket(socket: Object3D, root?: Object3D): boolean {
    for (let node: Object3D | null = socket; node; node = node.parent) {
      if (!node.visible) return false;
      if (node === root) return true;
    }
    return false;
  }

  private findMuzzle(node: Object3D): Object3D | undefined {
    if (!node.visible) return undefined;
    if (node.name === 'muzzle') return node;
    for (const child of node.children) { const socket = this.findMuzzle(child); if (socket) return socket; }
    return undefined;
  }

  private relay(p: Transient): void {
    const kit = this.kit, t = p.age / p.life;
    const dist = Math.hypot(p.tx - p.x, p.tz - p.z);
    const apex = Math.max(0.9, Math.min(2.4, dist * 0.42));
    const headT = kit.reducedMotion ? 1 : Math.min(1, 1 - (1 - Math.min(1, t / 0.62)) ** 3);
    const tailT = kit.reducedMotion ? 0 : Math.max(0, headT - 0.58);
    const segs = kit.low ? 4 : 7;
    let px = p.x + (p.tx - p.x) * tailT, pz = p.z + (p.tz - p.z) * tailT;
    let py = 0.55 - 0.1 * tailT + 4 * tailT * (1 - tailT) * apex;
    for (let i = 1; i <= segs; i++) {
      const f = tailT + ((headT - tailT) * i) / segs;
      const nx = p.x + (p.tx - p.x) * f, nz = p.z + (p.tz - p.z) * f;
      const ny = 0.55 - 0.1 * f + 4 * f * (1 - f) * apex;
      const prog = i / segs;
      kit.ribbon(px, py, pz, nx, ny, nz, prog > 0.7 ? 0xffe082 : prog > 0.35 ? 0xe67e00 : OCHRE, 0.025 + 0.068 * prog * prog, (1 - t) * (0.65 + 0.35 * prog), false);
      px = nx; py = ny; pz = nz;
    }
    // Origin launch flare + comet head bead
    if (t < 0.36) {
      const k = 1 - t / 0.36;
      kit.draw('spark', p.x, 0.55, p.z, 0.28 * k + 0.08, 0.28 * k + 0.08, 1, CORE, k);
    }
    kit.draw('spark', px, py, pz, 0.22, 0.26, 1, CORE, Math.max(0, 1 - t * 0.9));
    if (!kit.low && !kit.reducedMotion && t < 0.65) {
      kit.pushImmediateBoonMesh({
        kind: 'vfx_molten_core', x: px, y: py, z: pz, scale: 0.16,
        color: 0x221610, rimColor: CORE, roughness: 0.42, metallic: 0.2, emissiveCore: 2.0, hdr: 2.35,
      });
    }
    // Landing ignition ring + sparks
    if (t >= 0.42) {
      const lt = (t - 0.42) / 0.58;
      kit.ring(p.tx, p.tz, 0.95 * (0.4 + 0.6 * lt), FIRE, 0.22, false);
      kit.draw('spark', p.tx, 0.35, p.tz, 0.34 * (1 - lt) + 0.08, 0.34 * (1 - lt) + 0.08, 1, CORE, 1 - lt);
    }
  }

  private lob(p: Transient, emit: boolean): void {
    const kit = this.kit, t = p.age / p.life;
    const x = p.x + (p.tx - p.x) * t, z = p.z + (p.tz - p.z) * t;
    const arcH = p.triplet ? (p.tripletIndex === 1 ? 2.55 : 2.0) : 2.3;
    const height = .85 * (1 - t) + Math.sin(t * Math.PI) * arcH + .15;
    const spin = kit.reducedMotion ? 0 : t * Math.PI * 3;
    kit.draw('solid', x, height, z, .24, .42, .24, 0x283238, .98, spin, spin);
    // Landing marker: thin solar amber outline at the exact radius, filling with flight time.
    kit.outline(p.tx, p.tz, p.radius, FIRE, .42, t);
    kit.draw('solid', x, height + .09, z, .25, .07, .25, FIRE, .95, spin, spin);
    kit.draw('spark', x, height + .15, z, .14, .18, 1, CORE, .95);
    if (emit) kit.mote('smoke', x, height, z, 0, .2, 0, .18, .5, SOOT);
    for (let i = 1; i <= (kit.low ? 2 : 5); i++) {
      const tail = Math.max(0, t - i * .045), h = .85 * (1 - tail) + Math.sin(tail * Math.PI) * arcH + .15;
      kit.draw('flame', p.x + (p.tx - p.x) * tail, h, p.z + (p.tz - p.z) * tail, .08, .13, 1, HOT, .7 - i * .09);
    }
    if (kit.low) return;
    // Eight warm solar amber-gold trajectory segments (purged legacy cyan 0x9fe8ff).
    for (let i = 0; i < 8; i++) {
      const a = i / 8, b = (i + .55) / 8;
      if (a < t) continue;
      kit.ribbon(p.x + (p.tx - p.x) * a, .85 * (1 - a) + Math.sin(a * Math.PI) * arcH + .15, p.z + (p.tz - p.z) * a,
        p.x + (p.tx - p.x) * b, .85 * (1 - b) + Math.sin(b * Math.PI) * arcH + .15, p.z + (p.tz - p.z) * b, 0xffc966, .012, .34, false);
    }
  }

  private exhaust(p: Transient, frame: AbilityFrame, emit: boolean): void {
    const kit = this.kit, fraction = Math.min(1, p.age / .14), fade = 1 - p.age / p.life;
    const x = frame.snapshot?.slots?.dash?.id === 'afterburn' && frame.snapshot.dashing && frame.game ? frame.game.player.x / UNIT : p.x + (p.tx - p.x) * fraction;
    const z = frame.snapshot?.slots?.dash?.id === 'afterburn' && frame.snapshot.dashing && frame.game ? frame.game.player.y / UNIT : p.z + (p.tz - p.z) * fraction;
    const cx = Math.cos(p.angle), sz = Math.sin(p.angle);
    for (let side = -1; side <= 1; side += 2) {
      const bx = x - cx * .35 - sz * side * .22, bz = z - sz * .35 + cx * side * .22;
      kit.ribbon(bx, .65, bz, bx - cx * .8 * fade, .35, bz - sz * .8 * fade, HOT, .025 * fade, .6, false);
      this.surface(-100 - p.lightId, side < 0 ? 0 : 1, bx, bz, 1.2 * fade,
        p.angle + Math.PI, .7, .65, .22, fade * .85);
      if (emit) {
        kit.mote('spark', bx, .5, bz, -cx * 3, .65, -sz * 3, .035, .6, CORE);
        if (!kit.low) kit.mote('smoke', bx - cx * .6, .5, bz - sz * .6, -cx * .6, .35, -sz * .6, .3, .7, SOOT);
      }
    }
  }

  private ignition(p: Transient): void {
    const kit = this.kit, t = p.age / p.life, fade = 1 - t;
    if (p.range > 0) {
      // A canister throws heavy fuel lobes: outward travel, then gravity returns them to the pool.
      for (let i = 0; i < (kit.low ? 4 : 9); i++) {
        const scatter = authoredVariation(p.angle, i);
        const a = p.angle + i * 2.399963 + scatter * .6, r = p.radius * t * (.42 + scatter * .46);
        const h = .08 + Math.sin(t * Math.PI) * (.6 + i % 4 * .18);
        kit.fuelDroplet(p.x + Math.cos(a) * r, h, p.z + Math.sin(a) * r,
          .09 + i % 3 * .025 + fade * .045, .14 + i % 4 * .035 + fade * .1,
          -a + t * .35, i * 1.73, fade * .9);
        if (!kit.low) kit.directedFlame(p.x + Math.cos(a) * r, h, p.z + Math.sin(a) * r,
          .14, .38 * fade, a, 1.5, i, fade * .6);
      }
      for (let i = 0; i < 3; i++) {
        const angle = p.angle + i * 2.4, reach = p.radius * (.16 + .26 * t);
        const x = p.x + Math.cos(angle) * reach, z = p.z + Math.sin(angle) * reach;
        const height = (1.6 + i * .35) * (.8 + Math.sin(t * Math.PI) * .65);
        kit.draw('flame', x, height * .55, z, (.65 + .2 * i) * fade, height * .5, 1,
          CORE, fade, 0, Math.cos(angle) * .23, POOL_FLAME_PHASE + i * 7);
        kit.sprite('glow', x, height * .3, z, .32 * fade, .44 * fade, CORE, fade, i, 'light');
      }
    } else {
      // Meltdown activation vents upward at the backpack; no radial carpet of fires.
      for (let i = 0; i < 2; i++) {
        const side = i === 0 ? -1 : 1, hot = impactBeat(p.age);
        kit.directedFlame(p.x - Math.cos(p.angle) * .22 - Math.sin(p.angle) * side * .37, .9,
          p.z - Math.sin(p.angle) * .22 + Math.cos(p.angle) * side * .37, .23 + hot * .09,
          (.85 + hot * .5 - i * .16) * fade, side, .65, i * 2.73, fade * .90, true);
      }
    }
  }

  private cooling(p: Transient): void {
    const kit=this.kit,t=p.age/p.life,c=Math.cos(p.angle),s=Math.sin(p.angle);
    for(let i=0;i<(kit.low?1:3);i++){
      const side=i-1;
      kit.draw('smoke',p.x-c*.3-s*side*.3,.9+t*.85,p.z-s*.3+c*side*.3,
        .23+t*.15,.30+t*.14,1,0xa1cad7,(1-t)*.38,0,0,64+i*17);
    }
  }

  private fireStrip(zone: AbilityZoneSnapshot, emit: boolean): void {
    const kit = this.kit, x = zone.x / UNIT, z = zone.y / UNIT, ex = zone.x2 / UNIT, ez = zone.y2 / UNIT;
    const angle = Math.atan2(ez - z, ex - x), radius = zone.width / UNIT * .5;
    const c = Math.cos(angle), s = Math.sin(angle), length = Math.hypot(ex - x, ez - z);
    const fade = Math.min(1, zone.remainingMs / 350), points = Math.min(kit.low ? 3 : 5, Math.max(2, Math.ceil(length / 1.4)));
    // One connected native-width strip avoids a row of circular fire stamps.
    this.surface(zone.id, 0, x, z, radius, angle, 0, .038, .038, fade * .85, true, length);
    for (let i = 0; i < points; i++) {
      const variation = authoredVariation(zone.id + i * 2.4);
      const t = (i + .15 + variation * .7) / points;
      const cross = Math.sin(i * 2.4 + zone.id) * radius * .55;
      const px = x + (ex - x) * t - s * cross, pz = z + (ez - z) * t + c * cross;
      const reach = .28 + variation * .62;
      kit.flowFlame(px, .07, pz, px - c * reach, .14 + variation * .19, pz - s * reach,
        .13 + variation * .09, zone.id + i, fade * .42);
    }
    kit.sprite('glow', (x+ex)*.5, .05, (z+ez)*.5, length*.52, radius, FIRE, .3*fade, zone.id, 'ground-light', 0, -angle);
    kit.lightAt(zone.id, (x + ex) * .5, (z + ez) * .5, FIRE, 4 * fade, 4);
    if (emit) {
      const t = (Math.floor(kit.time * 13) * .61803398875) % 1;
      const px = x + (ex - x) * t, pz = z + (ez - z) * t;
      kit.mote('spark', px, .12, pz, c * .7, .4, s * .7, .025, .5, CORE);
      if (!kit.low) kit.mote('smoke', px, .18, pz, c * .2, .3, s * .2, .2, .8, SOOT);
    }
  }

  private firePool(zone: AbilityZoneSnapshot, emit: boolean, shimmer: boolean, frame: AbilityFrame): void {
    const kit = this.kit, x = zone.x / UNIT, z = zone.y / UNIT, radius = zone.radius / UNIT;
    const elapsed = (zone.durationMs - zone.remainingMs) / 1000;
    const fade = Math.min(1, zone.remainingMs / FUEL_FADE_MS);
    const meltdown = zone.ability === 'meltdown';
    const enemies = frame.game?.enemies.snapshot.enemies;
    const zones = frame.snapshot?.zones;
    const radiusSquared = zone.radius ** 2;
    let hasContact = false;
    if (meltdown && enemies) for (const enemy of enemies) {
      if (enemy.health <= 0 || (enemy.x - zone.x) ** 2 + (enemy.y - zone.y) ** 2 > radiusSquared) continue;
      hasContact = true;
      break;
    }
    // Fixed pools settle once. Only the suit aura yields to contact effects.
    const desiredGain = 1 - (hasContact ? .84 : .66) * Math.min(1, Math.max(0, (elapsed - .08) / .22));
    const pockets = meltdown ? 0 : kit.low ? 10 : 16;
    const heading = authoredVariation(zone.id + x, z) * Math.PI * 2;
    const clock = kit.reducedMotion ? 0 : kit.time;
    let pool = this.burnYield.find(entry => entry.zone === zone.id);
    if (!pool) {
      pool = this.burnYield.find(entry => entry.zone === -1);
      if (pool) { pool.zone = zone.id; pool.gain = 1; pool.settledPockets = 0; }
    }
    if (pool) {
      pool.seen = true;
      const step = Math.max(0, frame.dt) * 8;
      pool.gain += Math.min(step, Math.max(-step, desiredGain - pool.gain));
    }
    const flameGain = pool?.gain ?? desiredGain;
    const opacity = fade * (.58 + .42 * flameGain);
    const spread = Math.min(1, .15 + elapsed * 3.2);
    const geometry = frame.game?.geometry;
    // Once a fixed pool spreads its roots stay put, even as the tips lean.
    const settled = !meltdown && spread === 1 && geometry && !geometry.streaming ? pool : undefined;
    const reuse = settled?.settledPockets === pockets;
    let supported = reuse ? settled.supported : 0;
    for (let i = 0; i < pockets; i++) {
      if (reuse && !(supported & (1 << i))) continue;
      // Feed uneven clusters along the two runs. First give each cluster a
      // tall flame, then fill the gaps with shorter, independently moving tips.
      const cluster = i % 6, layer = Math.floor(i / 6);
      const seed = heading * 7 + i * 2.39996;
      const scatter = authoredVariation(seed);
      const run = authoredVariation(heading, cluster);
      const angle = heading + (cluster % 4) * Math.PI / 2 + (run - .5) * .68;
      // Push perimeter flames toward 0.62..0.92 * radius so the dark glossy oil interior stays visible (Panel 01).
      const reach = radius * spread * (cluster < 4 ? .62 + .30 * run : .52 + .24 * run);
      const cross = layer === 0 ? 0 : (layer === 1 ? 1 : -1) * (.17 + scatter * .34);
      const c = Math.cos(angle), s = Math.sin(angle);
      const px = x + c * reach - s * cross, pz = z + s * reach + c * cross;
      if (!reuse) {
        if (!kit.supportsEffect(geometry, px, pz, .16)) continue;
        supported |= 1 << i;
      }
      const strength = opacity * (zones ? this.uncoveredFuel(zones, zone.id, px, pz) : 1);
      if (strength <= 0) continue;
      const pulse = .85 + .15 * Math.sin(clock * (4 + scatter * 3) + seed);
      const height = (layer === 0 ? .85 + .90 * scatter : .34 + .66 * scatter) * pulse * (.6 + .4 * fade);
      const width = .13 + height * .22;
      const lean = .16 * Math.sin(clock * 2.3 + seed) + .09 * c;
      kit.draw('flame', px, .06 + height * .5, pz, width, height * .5, 1, HOT,
        strength, 0, lean, POOL_FLAME_PHASE + seed % 32);
      if (layer === 0) {
        kit.sprite('glow', px, .06, pz, width * 2.6, width * 2, FIRE, strength * .45, seed, 'ground-light');
        if (!kit.low) kit.flowFlame(px, .08, pz, px + .32 * c, .18 + height * .48,
          pz + .32 * s, width * .83, seed, strength * .85, true);
        if (emit && cluster === Math.floor(kit.time * 11) % 6)
          kit.mote('spark', px, height * .59, pz, .48 * c, 1.65 + scatter, .48 * s, .049, .86, HOT);
      }
    }
    if (settled && !reuse) {
      settled.settledPockets = pockets;
      settled.supported = supported;
    }
    if (!meltdown) kit.sprite('glow', x, .052, z, radius * 1.18, radius * 1.18, FIRE, .27 * fade, zone.id, 'ground-light');
    // A fixed spill lights its own deck, even when the nearest victim changes.
    let nearest = radius * radius, lx = x, lz = z;
    if (meltdown && enemies) for (const enemy of enemies) {
      const ex = enemy.x / UNIT, ez = enemy.y / UNIT;
      const dist = (ex-x)**2 + (ez-z)**2;
      if (enemy.health <= 0 || dist > radius*radius || enemy.meleePhase !== 'approach' || enemy.windupMs > 0 || enemy.chargeMs > 0) continue;
      const foot = enemy.radius / UNIT * .66;
      if (dist < nearest) { nearest=dist; lx=ex+foot; lz=ez+.22; }
    }
    const contact = meltdown && kit.time < kit.heatUntil ? kit.statusActor(kit.heatVictim) : undefined;
    if (contact) { lx = contact.root.position.x; lz = contact.root.position.z; }
    kit.lightAt(zone.id,lx,lz,meltdown ? CORE : HOT,(contact ? 9 : meltdown ? 4 : 15)*fade,Math.min(8,radius*2),3,.48);
    if (zone.ability === 'meltdown') {
      if (zone.purpose === 'core') {
        // Meltdown Core Phase 1: 2-second critical fuse with 3D faceted solar core + counter-rotating rings!
        const dur = Math.max(1, zone.durationMs);
        const ct = Math.max(0, Math.min(1, 1 - zone.remainingMs / dur));
        const coreRad = 260 / UNIT;
        kit.outline(x, z, coreRad, FIRE, 0.32 + 0.45 * ct * ct, ct);
        kit.lightAt(zone.id, x, z, FIRE, 10 + 14 * ct, 7.5, 4, .48);
        const spin = kit.reducedMotion ? 0 : kit.time * (2 + 12 * ct * ct);
        kit.pushImmediateBoonMesh({
          kind: 'vfx_molten_core', x, y: 1.65, z,
          scale: 0.48 + 0.32 * ct * ct,
          rotX: spin * 0.55, rotY: spin,
          color: 0x221610, rimColor: 0xffa81f, roughness: 0.44, metallic: 0.22, subsurface: 0.18, emissiveCore: 2.0,
          hdr: 2.25 + 0.35 * ct, fresnel: 2.1,
        });
        const ringSpin = kit.reducedMotion ? 0 : kit.time * (4 + 10 * ct);
        const ringScale = 0.7 + 0.35 * Math.sin(ct * Math.PI);
        kit.pushImmediateBoonMesh({
          kind: 'vfx_shock_torus', x, y: 1.65, z,
          scale: ringScale, rotX: 0.66, rotY: ringSpin,
          color: 0xd96000, rimColor: 0xffe082, mode: ShellMode.Pyro, fresnel: 2.2, hdr: 2.3, cover: 0.56,
        });
        if (!kit.low) {
          kit.pushImmediateBoonMesh({
            kind: 'vfx_shock_torus', x, y: 1.65, z,
            scale: ringScale * 1.15, rotX: -0.66, rotY: -ringSpin * 1.15,
            color: 0xe67e00, rimColor: 0xffe082, mode: ShellMode.Pyro, fresnel: 2.2, hdr: 2.25, cover: 0.52,
          });
          if (ct > 0.75 && emit) {
            for (let i = 0; i < 4; i++) {
              const a = kit.time * 9 + i * 1.57;
              const dist = 2.6 * (1 - (ct - 0.75) * 2.5);
              kit.mote('spark', x + Math.cos(a) * dist, 1.0, z + Math.sin(a) * dist,
                -Math.cos(a) * 6, 1.8, -Math.sin(a) * 6, 0.04, 0.22, CORE);
            }
          }
        }
        return;
      }
      if (contact) {
        const target = contact.root.position;
        const lead = Math.min(1, (.59 - kit.heatUntil + kit.time) / .075);
        const tail = Math.min(1, (kit.heatUntil - kit.time) / .24);
        const dx = target.x - x, dz = target.z - z;
        kit.flowFlame(x + dx*.32, .10, z + dz*.32,
          x + dx*(.32 + .61*lead), .15 + contact.height*.27*lead,
          z + dz*(.32 + .61*lead), .22, zone.id, fade*tail*.82);
      }
      this.meltdown(zone, x, z, fade * flameGain * (contact ? .16 : 1), frame, emit && !contact);
      if (shimmer) {
        const player = frame.game?.player;
        const angle = player && Math.hypot(player.vx, player.vy) > 18
          ? Math.atan2(player.vy, player.vx) : player?.angle ?? 0;
        kit.distort(x - Math.cos(angle) * .40, z - Math.sin(angle) * .40, 1.05, .0028 * fade, .45, true);
      }
      return;
    }
    // One charred footprint under the rising flames.
    this.surface(zone.id, 0, x, z, radius, heading, 0, .035, .035, fade, true);
    // A single loose smoke column rises from the hottest interior fuel pocket.
    for (let i = 0; i < (kit.low ? 1 : 2); i++) {
      const rise = kit.reducedMotion ? .5 : (kit.time * .3 + i * .23) % 1;
      kit.draw('smoke', x + Math.sin(i * 2.4 + rise) * radius * .14, 1 + rise * 2.1,
        z + Math.cos(i * 2.4 + rise) * radius * .12,
        .45 + rise * .65, .55 + rise * .5, 1, SOOT, (.3 - rise * .09) * fade);
    }

    if (shimmer) kit.distort(x, z, radius, .003 * fade, .9, true);
    if (emit && !kit.low) kit.mote('spark', x, .2, z, .08, 1.4, .04, .035, .9, CORE);
  }

  private uncoveredFuel(zones: readonly AbilityZoneSnapshot[], id: number, x: number, z: number): number {
    // Crossfade overlapping tongues as the older patch burns out.
    let uncovered = 1;
    for (const other of zones) {
      if (other.id >= id || other.ability === 'meltdown' || other.element !== 'pyro' || other.shape !== 'circle') continue;
      const dx = x - other.x / UNIT, dz = z - other.y / UNIT, radius = other.radius / UNIT;
      if (dx * dx + dz * dz >= radius * radius) continue;
      if (other.remainingMs >= FUEL_FADE_MS) return 0;
      uncovered = Math.min(uncovered, 1 - other.remainingMs / FUEL_FADE_MS);
    }
    return uncovered;
  }

  private meltdown(zone: AbilityZoneSnapshot, x: number, z: number, fade: number, frame: AbilityFrame, emit: boolean): void {
    const kit = this.kit, angle = frame.game?.player.angle ?? 0, c = Math.cos(angle), s = Math.sin(angle);
    const move = frame.game?.player, moving = move && Math.hypot(move.vx, move.vy) > 18;
    const exhaustAngle = moving ? Math.atan2(-move.vy, -move.vx) : angle + Math.PI;
    const pulse = kit.reducedMotion ? 1 : .88 + Math.sin(kit.time * 8) * .12;
    kit.sprite('glow', x, .055, z, 1.35, 1.1, HOT, fade * .48, zone.id, 'ground-light');
    this.suitAngle=angle;
    if (frame.marine !== this.suit) {
      this.suit=frame.marine;this.shoulders.fill(undefined);this.suit?.traverse(this.locateVents);
    }
    // Short unequal exhaust curls stay close to the heated shoulder hardware.
    for (let side = -1; side <= 1; side += 2) {
      const shoulder=this.shoulders[side<0?0:1];
      shoulder?.getWorldPosition(this.vent);
      const bx = shoulder?this.vent.x-c*.14:x-c*.3-s*side*.48;
      const bz = shoulder?this.vent.z-s*.14:z-s*.3+c*side*.48;
      const base = shoulder?this.vent.y:side<0?1.3:1.25;
      kit.draw('solid', bx, base+.06, bz, .32, .20, .35, OCHRE, (.9 + pulse * .1) * fade, -angle);
      kit.draw('spark', bx, base+.1, bz, .18, .14, 1, CORE, .96 * fade);
      const exhaust = exhaustAngle + side * .32;
      const reach = side < 0 ? .70 : .45;
      kit.flowFlame(bx, base, bz, bx + Math.cos(exhaust) * reach, base + .74,
        bz + Math.sin(exhaust) * reach, .30, zone.id + side, .78 * fade);
      if (!kit.low) {
        // Replace the long parallel backpack tongue with a small moving ember.
        const turn = kit.reducedMotion ? side : kit.time * 4 + side * 1.7;
        kit.draw('spark', bx - c * .25 + Math.cos(turn) * .12, base + .18 + Math.sin(turn) * .14,
          bz - s * .25 + Math.sin(turn) * .12, .028, .052, 1, HOT, .72 * fade);
      }
    }
    // Low short flank fire and small embers surround the suit without a horn crown.
    // Its narrow shoulders leave the cyan helmet and central aiming silhouette exposed.
    kit.draw('solid', x - c * .3, 1.12, z - s * .3, .22, .55, .36, 0x965410, .94 * fade, -angle);
    // Short heated armor seams describe shoulders, chest and weapon, leaving the helmet open.
    for (let side = -1; side <= 1; side += 2) {
      kit.ribbon(x + c * .08 - s * side * .25, 1.25, z + s * .08 + c * side * .25,
        x + c * .18 - s * side * .14, 1.02, z + s * .18 + c * side * .14, HOT, .035, .9 * fade, false);
      kit.ribbon(x - c * .15 - s * side * .34, 1.5, z - s * .15 + c * side * .34,
        x + c * .04 - s * side * .29, 1.42, z + s * .04 + c * side * .29, CORE, .025, .84 * fade, false);
    }
    kit.grade(.65 * fade);

    if (emit) {
      for (let i = 0; i < (kit.low ? 1 : 3); i++) {
        const turn = kit.time * 3.2 + i * 2.4, rad = .48 + i * .22;
        kit.mote('spark', x + Math.cos(turn) * rad, .15, z + Math.sin(turn) * rad,
          .18 * Math.cos(turn), 2.4 + i * .35, .18 * Math.sin(turn), .046, .92, HOT);
      }
      // Bounded ember storm is attached to the moving suit, never a floor aura fill.
      for (let i = 0; i < (kit.low ? 1 : 3); i++) {
        const a = exhaustAngle + (i - 1) * .7, side = i - 1;
        kit.mote('spark', x - c * .3 - s * side * .22, 1.05 + i * .22, z - s * .3 + c * side * .22,
          Math.cos(a) * (.8 + i * .3), .65 + i * .35, Math.sin(a) * (.8 + i * .3), .025 + i * .008, .65, CORE);
      }
      if (!kit.low) kit.mote('smoke', x - c * .35, 1.2, z - s * .35,
        Math.cos(exhaustAngle) * .4, .45, Math.sin(exhaustAngle) * .4, .23, .9, SOOT);
    }
  }

  clear(): void {
    for (const pool of this.burnYield) { pool.zone = -1; pool.seen = false; }
    for (const surface of this.surfaces) { if (surface.slot && surface.slot.seed === surface.seed) surface.slot.live = false; surface.id = -1; surface.slot = undefined; }
    for (const p of this.effects) p.live = false;
    for (const print of this.prints) print.live = false;
    this.next = 0; this.emission = 0; this.shimmer = 0; this.printCursor = 0; this.printClock = 0; this.muzzle = undefined; this.suit=undefined;this.shoulders.fill(undefined); this.suitAngle=0;
  }

  dispose(): void {
    if (this.disposed) return;
    this.clear(); this.disposed = true;
  }
}

/** Construct the four Pyro signatures without adding GPU resources outside ElementKit. */
export function createPyroPresentation(kit: ElementKit): AbilityPresentation {
  return new PyroPresentation(kit);
}
