import { MathUtils, Vector3, type Object3D } from 'three';
import type { AbilityEvent, AbilityLinkSnapshot, DeployableSnapshot } from '../../../game/abilities/contract';
import type { ElementKit } from '../ElementKit';
import { ELEMENT_COLORS, UNIT, isContactJoint, type AbilityFrame, type AbilityPresentation } from '../types';
import { FxMode, type FxSlot } from '../FlagshipFx';
import { ShellMode } from '../../vfx/VolumetricVfxShaders';
import {
  spawnArcCelBolt,
  spawnArcCelBurst,
  spawnArcCelFence,
  spawnArcCelStrike,
} from '../../vfx/divisionCelFx';
import { MarineTimeEcho } from './MarineTimeEcho';
import { NativeMarineEchoes } from './NativeMarineEchoes';

const VIOLET = ELEMENT_COLORS.arc;
const CYAN = 0x4ee6ff;
const CYAN_BRIGHT = 0x80eaff;
const ARC_LIGHT = 0x6543ff;
const WHITE = 0xf2ecff;
const STEEL = 0x34414d;
const TAU = Math.PI * 2;
const NO_LINKS: readonly AbilityLinkSnapshot[] = [];
const NO_DEPLOYABLES: readonly DeployableSnapshot[] = [];
type Discharge = { terminal: boolean; overload: boolean; pullFirst: boolean; fx: number; fz: number; sx: number; sz: number; sy: number; ty: number; victimId: number; x: number; z: number; live: boolean; age: number; delay: number; life: number; fired: boolean; seed: number };
type PylonState = { id: number; health: number; flash: number; seen: boolean; prevX: number; prevZ: number; vx: number; vz: number; hadPos: boolean };
type Blink = { live: boolean; x: number; z: number; angle: number; age: number };
type Bolt = { live: boolean; x: number; z: number; tx: number; tz: number; age: number };
type Echo = { live: boolean; x: number; z: number; angle: number; age: number; articulated: boolean; native: boolean; pose: Float32Array; gunX: number; gunY: number; gunZ: number };
type ShotEcho = { live: boolean; x: number; y: number; z: number; angle: number; age: number; dx: number; dz: number };
type Front = { live: boolean; x: number; z: number; radius: number; age: number; life: number; reverse: boolean; time: boolean };
type WirePulse = { live: boolean; sx: number; sz: number; tx: number; tz: number; age: number; life: number };

/** Heavy violet-white discharges, grounded machinery and cool time-dilation language. */
class ArcPresentation implements AbilityPresentation {
  private discharges: Discharge[] = Array.from({ length: 48 }, () => ({ terminal: false, overload: false, pullFirst: false, fx: 0, fz: 0, sx: 0, sz: 0, sy: .95, ty: .75, victimId: -1, live: false, x: 0, z: 0, age: 0, delay: 0, life: .55, fired: false, seed: 0 }));
  private pylons: PylonState[] = Array.from({ length: 8 }, () => ({ id: -1, health: 0, flash: 0, seen: false, prevX: 0, prevZ: 0, vx: 0, vz: 0, hadPos: false }));
  private blinks: Blink[] = Array.from({ length: 6 }, () => ({ live: false, x: 0, z: 0, angle: 0, age: 0 }));
  private bolts: Bolt[] = Array.from({ length: 6 }, () => ({ live: false, x: 0, z: 0, tx: 0, tz: 0, age: 0 }));
  private fronts: Front[] = Array.from({ length: 12 }, () => ({ live: false, x: 0, z: 0, radius: 1, age: 0, life: 1, reverse: false, time: false }));
  private wirePulses: WirePulse[] = Array.from({ length: 8 }, () => ({ live: false, sx: 0, sz: 0, tx: 0, tz: 0, age: 0, life: .22 }));
  private nextWirePulse = 0;
  private echoes: Echo[] = Array.from({ length: 2 }, () => ({ live: false, x: 0, z: 0, angle: 0, age: 0, articulated: false, native: false, pose: MarineTimeEcho.pose(), gunX: 0, gunY: 0, gunZ: 0 }));
  private echoCursor = 0;
  private mirrorCapturedAt = -1;
  private mirrorRefUntil = -1;
  private readonly marineEcho = new MarineTimeEcho();
  private readonly nativeEchoes: NativeMarineEchoes;
  private readonly shotEchoes: ShotEcho[] = Array.from({ length: 24 }, () => ({ live: false, x: 0, y: 0, z: 0, angle: 0, age: 0, dx: 0, dz: 0 }));
  private nextShot = 0;
  private shotsObserved = 0;
  private shotBaseline = false;
  private echoAge = 0;
  private overclockAge = 0;
  private readonly start = new Vector3();
  private readonly end = new Vector3();
  private muzzle?: Object3D;
  private readonly contactBones = new WeakMap<Object3D, Object3D | null>();
  private nextDischarge = 0;
  private nextBlink = 0;
  private chainAt = -100;
  private chainHop = 0;
  private chainFirstX = 0;
  private chainFirstZ = 0;
  private forkedPull = false;
  private emissionAge = 0;
  private nextBolt = 0;
  private nextFront = 0;
  private dashLive = false;
  private dashX = 0;
  private dashZ = 0;
  private timeField?: FxSlot;
  private timeFieldSeed = -1;
  private disposed = false;

  constructor(private readonly kit: ElementKit) { this.nativeEchoes = new NativeMarineEchoes(kit.root); }

  event(event: AbilityEvent, x: number, y: number): void {
    if (this.disposed || !Number.isFinite(x) || !Number.isFinite(y)) return;
    const k = this.kit, px = x / UNIT, pz = y / UNIT;
    if (event.phase === 'denied' || event.phase === 'ready' || event.phase === 'overdrive-ready') return;
    if (event.ability === 'static-step') {
      if (event.phase === 'dash-start') {
        this.dashX = px; this.dashZ = pz; this.dashLive = true;
        this.blink(px, pz, event.angle ?? 0);
        k.burst(px, .9, pz, 'arc', 14, 1.8, .32);
        k.flash(px, pz, WHITE, 10, 4.5, 3, .1);
        k.distort(px, pz, 1.4, -.0035, .18);
        k.spawnBoonMesh({
          kind: 'vfx_shock_torus', x: px, y: .85, z: pz, scale: .45, endScale: 1.15,
          spinY: 4.5, life: .22, color: 0x6c30ff, rimColor: CYAN_BRIGHT, mode: ShellMode.Arc,
          fresnel: 1.9, cover: .58, hdr: 2.15, curve: 'snap',
        });
      } else if (event.phase === 'dash-end') {
        const tx=(event.targetX??x)/UNIT,tz=(event.targetY??y)/UNIT;
        if (this.dashLive) {
          const bolt = this.bolts[this.nextBolt++ % this.bolts.length];
          bolt.live = true; bolt.x = this.dashX; bolt.z = this.dashZ; bolt.tx = tx; bolt.tz = tz; bolt.age = 0;
          const dx = tx - this.dashX, dz = tz - this.dashZ;
          const trail = k.fx.spawn(FxMode.Wake, this.dashX, this.dashZ, .22);
          trail.angle = Math.atan2(dz, dx); trail.range = Math.hypot(dx, dz);
          trail.inner = .18; trail.h0 = trail.h1 = .85; trail.param = 3;
          trail.color = CYAN_BRIGHT; trail.intensity = .78;
        }
        this.dashLive = false;
        this.blink(tx, tz, event.angle ?? 0);
        k.ring(tx, tz, .9, VIOLET, .3);
        this.front(tx, tz, .75, .28);
        k.scar('star', tx, tz, 1.2, 0x271947, 7, event.angle ?? 0);
        k.flash(tx, tz, WHITE, 13, 4.8, 4, .11);
        k.distort(tx, tz, 1.6, .003, .24);
        k.burst(tx, .2, tz, 'arc', 24, 3, .55);
        if (k.celSink) {
          spawnArcCelBolt(k.celSink, this.dashX, 0.85, this.dashZ, tx, 0.85, tz, tx + tz, 0.34, 0.32, 1, false);
          spawnArcCelBurst(k.celSink, tx, tz, 1.85, tx * 2 + tz, 2, 0.88);
        }
        const dashAng = event.angle ?? 0;
        k.spawnBoonMesh({
          kind: 'vfx_shock_torus', x: tx, y: .9, z: tz, scale: 1.3, endScale: .35,
          rotX: 0, rotY: -dashAng, rotZ: -Math.PI * .5, life: .18, color: 0x1cb8ff, rimColor: WHITE,
          mode: ShellMode.Arc, fresnel: 1.9, cover: .58, hdr: 2.25, curve: 'implode',
        });
        k.spawnBoonMesh({
          kind: 'vfx_shock_torus', x: tx, y: .12, z: tz, scale: .32, endScale: 1.35,
          spinY: -3.8, life: .28, color: 0x6c30ff, rimColor: CYAN_BRIGHT,
          mode: ShellMode.Arc, fresnel: 1.9, cover: .56, hdr: 2.1, curve: 'snap',
        });
      } else if (event.phase === 'link') this.strike(event, px, pz, .012);
      return;
    }
    if (event.ability === 'overload') {
      if (event.phase === 'link') {
        // B15 FIX: width identifies persistent Live Wire ticks — never spawn duplicate chain strikes!
        if (event.width !== undefined) {
          const wp = this.wirePulses[this.nextWirePulse++ % this.wirePulses.length];
          wp.live = true; wp.sx = px; wp.sz = pz;
          wp.tx = (event.targetX ?? x) / UNIT; wp.tz = (event.targetY ?? y) / UNIT;
          wp.age = 0; wp.life = .22;
          if (event.targetIds?.length) k.burst((px + wp.tx) * .5, .88, (pz + wp.tz) * .5, 'arc', 6, 1.3, .26);
          return;
        }
        // Links of a native chain arrive synchronously; presentation adds the hop rhythm only.
        if (k.time - this.chainAt > .03) {
          this.chainHop = 0;
          this.chainFirstX = (event.targetX ?? x) / UNIT;
          this.chainFirstZ = (event.targetY ?? y) / UNIT;
          this.forkedPull = false;
        }
        this.chainAt = k.time;
        const hop = Math.min(7, this.chainHop++);
        this.strike(event, px, pz, hop * .016, false, hop === 0);
      } else if (event.phase === 'impact') {
        const last = this.discharges[(this.nextDischarge + this.discharges.length - 1) % this.discharges.length];
        if (last.live && last.age === 0 && last.victimId === event.targetIds?.[event.targetIds.length - 1]) {
          last.terminal = true;
          last.life = .42;
        }
        k.flash(px, pz, VIOLET, 5, 4, 4, .12);
        k.camera(.24);
      }
      return;
    }
    if (event.ability === 'tesla-pylon') {
      if (event.phase === 'impact') {
        const tx = (event.targetX ?? x) / UNIT, tz = (event.targetY ?? y) / UNIT;
        k.ring(tx, tz, 1.25, CYAN_BRIGHT, .45);
        this.front(tx, tz, .72, .32);
        k.burst(tx, .08, tz, 'arc', 26, 3.2, .6);
        k.scar('star', tx, tz, 1.2, 0x271947, 8);
        k.flash(tx, tz, WHITE, 15, 5.5, 4, .12);
        k.camera(.25);
        if (k.celSink) spawnArcCelStrike(k.celSink, tx, tz, 2.2, tx + tz, 0.96);
        k.spawnBoonMesh({
          kind: 'vfx_shock_torus', x: tx, y: .12, z: tz, scale: .4, endScale: 1.65,
          spinY: 3.0, life: .34, color: 0x1cb8ff, rimColor: VIOLET,
          mode: ShellMode.Arc, fresnel: 1.9, cover: .58, hdr: 2.15, curve: 'snap',
        });
        const chunks = k.low ? 4 : 12;
        for (let i = 0; i < chunks; i++) {
          const a = i * 2.39996323;
          k.mote('solid', tx, .12, tz, Math.cos(a) * (1.5 + i % 3), 1.5 + i % 4 * .5,
            Math.sin(a) * (1.5 + i % 3), .06 + i % 3 * .025, .8, STEEL);
        }
      } else if (event.phase === 'link') {
        // width identifies the persistent marine link; its authoritative snapshot draws that cable.
        if (event.width === undefined) {
          this.strike(event, px, pz, 0, true);
          if (k.celSink && Number.isFinite(event.targetX) && Number.isFinite(event.targetY)) {
            spawnArcCelFence(k.celSink, px, pz, event.targetX! / UNIT, event.targetY! / UNIT, px + pz, 0.24);
          }
        }
        else if (event.targetIds?.length) k.burst(px, .4, pz, 'arc', 5, 1.1, .3);
      } else if (event.phase === 'end' || event.phase === 'burst') {
        k.burst(px, .85, pz, 'arc', 18, 1.7, .65);
        for (let i = 0; i < (k.low ? 3 : 8); i++) {
          const a = i * 2.39996323;
          k.mote('shard', px + Math.cos(a) * .25, .65 + i % 3 * .3, pz + Math.sin(a) * .25,
            Math.cos(a) * .65, .25, Math.sin(a) * .65, .07 + i % 2 * .025, .65, i % 2 ? VIOLET : STEEL);
        }
        k.ring(px, pz, 1.1, VIOLET, .5, true);
      }
      return;
    }
    if (event.ability === 'overclock') {
      if (event.phase === 'impact') {
        // VFX15: the chromatic snap and fracture field live in OverdrivePayoff.
        k.burst(px, .65, pz, 'arc', 24, 3.2, .6);
        if (k.celSink) spawnArcCelBurst(k.celSink, px, pz, 2.8, px + pz, 3, 1.0);
      } else if (event.phase === 'end') {
        // A short reverse collapse ends the temporal state in one hard beat.
        k.burst(px, .2, pz, 'arc', 12, 1.5, .4);
      }
    }
  }

  private blink(x: number, z: number, angle: number): void {
    const b = this.blinks[this.nextBlink++ % this.blinks.length];
    b.live = true; b.x = x; b.z = z; b.angle = angle; b.age = 0;
  }

  private front(x: number, z: number, radius: number, life: number, reverse = false, time = false): void {
    const f = this.fronts[this.nextFront++ % this.fronts.length];
    f.live = true; f.x = x; f.z = z; f.radius = radius; f.life = life; f.age = 0; f.reverse = reverse; f.time = time;
  }

  private strike(event: AbilityEvent, x: number, z: number, delay: number, pylon = false, isFirstHop = false): void {
    if (!Number.isFinite(event.targetX) || !Number.isFinite(event.targetY)) return;
    const k = this.kit, tx = event.targetX! / UNIT, tz = event.targetY! / UNIT;
    // The shared procedural surface supplies a white core and violet halo.
    // Only authoritative links create a strike; no decorative bolt invents another target.
    // Delay the complete discharge (surface, light and contacts) together.
    // The source and destination are immutable native link receipts.
    const d = this.discharges[this.nextDischarge++ % this.discharges.length];
    d.sx = x; d.sz = z; d.sy = pylon ? 1.5 : .95;
    d.terminal = event.ability !== 'overload';
    d.overload = event.ability === 'overload';
    d.pullFirst = d.overload && !isFirstHop;
    d.fx = this.chainFirstX; d.fz = this.chainFirstZ;
    d.live = true; d.x = tx; d.z = tz; d.age = 0; d.delay = delay; d.life = d.overload ? .38 : 2.1; d.fired = false; d.seed = this.nextDischarge;
    d.ty = .75; d.victimId = event.targetIds?.[0] ?? -1;
    const id = event.targetIds?.[0], root = id === undefined ? undefined : k.statusActor(id)?.root;
    if (root) {
      let joint = this.contactBones.get(root);
      if (joint === undefined) {
        joint = null;
        root.traverse(node => { if (!joint && isContactJoint(node)) joint = node; });
        this.contactBones.set(root, joint);
      }
      if (joint?.parent) {
        const tip = joint.matrixWorld.elements;
        d.x = tip[12]; d.ty = tip[13]; d.z = tip[14];
      }
    }
  }

  hasLiveEffects(): boolean { return this.dashLive || this.fronts.some(p => p.live) || this.discharges.some(p => p.live) || this.bolts.some(p => p.live) || this.blinks.some(p => p.live) || this.echoes.some(p => p.live) || this.shotEchoes.some(p => p.live) || this.wirePulses.some(p => p.live) || !!this.timeField?.live; }

  update(frame: AbilityFrame): void {
    this.nativeEchoes.begin();
    if (this.disposed || !frame.visible) return;
    const k = this.kit, dt = frame.dt;
    this.emissionAge += dt;
    const emit = dt > 0 && this.emissionAge > .085;
    if (emit) this.emissionAge %= .085;
    for (const f of this.fronts) {
      if (!f.live) continue;
      f.age += dt;
      if (f.age >= f.life) { f.live = false; continue; }
      const t = f.age / f.life, progress = f.reverse ? 1 - t : Math.min(1, .08 + f.age / .22);
      if (f.time) this.timeFront(f, progress, 1 - t);
      else {
        // A local forked electrical contact, not a shiny expanding volume. One retained instance.
        const radius = f.radius * (.65 + progress * .35);
        k.sprite('impact', f.x, .06, f.z, radius, radius, VIOLET, (1 - t) * .8, f.radius, 'ground', 0, f.age * 1.4);
      }
    }
    if (this.dashLive && frame.game) {
      const player = frame.game.player;
      this.bolt(this.dashX, this.dashZ, player.x / UNIT, player.y / UNIT, .85);
      this.lightningBody(player.x / UNIT, player.y / UNIT, player.angle ?? 0, .85);
    }
    for (const b of this.bolts) {
      if (!b.live) continue;
      b.age += dt;
      if (b.age >= .27) { b.live = false; continue; }
      this.bolt(b.x, b.z, b.tx, b.tz, (1 - b.age / .27) * .85);
    }
    let litHops = 0;
    for (const d of this.discharges) {
      if (!d.live) continue;
      d.age += dt;
      if (d.age >= d.delay + d.life) { d.live = false; continue; }
      if (d.age < d.delay) continue;
      if (!d.fired && dt > 0) {
        d.fired = true;
        const dx = d.x - d.sx, dz = d.z - d.sz, length = Math.hypot(dx, dz);
        if (length > .01) {
          const arc = k.fx.spawn(FxMode.Wake, d.sx, d.sz, d.overload ? .195 : Math.min(.55, d.life * .53));
          arc.angle = Math.atan2(dz, dx); arc.range = length; arc.inner = d.overload ? (d.delay === 0 ? 1.04 : .85) : .54;
          arc.h0 = d.sy; arc.h1 = d.ty; arc.param = d.overload ? 4 : 3; arc.color = VIOLET; arc.intensity = .86;
          if (d.overload) {
            // Project this native hop onto the deck once, before its airborne bolts expire.
            const heading = Math.atan2(dz,dx);
            k.scar('arc-track',(d.x+d.sx)*.5,(d.z+d.sz)*.5,length*.5,0x271947,.46,heading,.30);
            const bendX=(d.sx+d.x)*.5-dz/length*.24, bendZ=(d.sz+d.z)*.5+dx/length*.24;
            const crest=Math.max(d.sy,d.ty)+.92;
            k.beam(d.sx,d.sy,d.sz,bendX,crest,bendZ,CYAN_BRIGHT,.035,.25,true);
            k.beam(bendX,crest,bendZ,d.x,d.ty,d.z,VIOLET,.031,.25,true);
            // B14: Magnetic Overload inward focal vortex + pull tethers back to target #1!
            const hasPull = !!frame.game?.combat.hasMutation('forked-overload');
            if (hasPull) {
              if (!d.pullFirst && !this.forkedPull) {
                this.forkedPull = true;
                k.spawnBoonMesh({
                  kind: 'vfx_shock_torus', x: d.x, y: .78, z: d.z, scale: 1.8, endScale: .35,
                  spinY: -4.6, life: .34, color: 0x6c30ff, rimColor: CYAN_BRIGHT,
                  mode: ShellMode.Arc, fresnel: 1.9, cover: .58, hdr: 2.2, curve: 'implode',
                });
                k.distort(d.x, d.z, 2.4, -.0045, .24);
              } else if (d.pullFirst) {
                k.beam(d.x, d.ty, d.z, d.fx, .85, d.fz, CYAN_BRIGHT, .026, .24, true);
              }
            }
            if (!k.low) {
              for (let s = 0; s < 2; s++) {
                const a = d.seed + s * 2.4;
                k.spawnBoonMesh({
                  kind: 'vfx_ice_shard', x: d.x, y: d.ty, z: d.z,
                  vx: Math.cos(a) * 2.8, vy: 2.2, vz: Math.sin(a) * 2.8, gravity: -12,
                  scale: [.14, .28, .14], endScale: .2, rotX: 0, rotY: -a, rotZ: -Math.PI * .5,
                  spinX: 6, spinY: 4, life: .22,
                  color: 0x2652a6, rimColor: CYAN_BRIGHT,
                  roughness: .16, metallic: .35, subsurface: .82, emissiveCore: 1.35, hdr: 2.35, curve: 'burst',
                });
              }
            }
          }
          // Two asymmetric branches meet the same native contact; no invented target.
          for (let side = -1; side <= 1; side += 2) {
            const t = side < 0 ? .43 : .67;
            const bx = d.sx + dx * t - dz / length * side * .18;
            const bz = d.sz + dz * t + dx / length * side * .18;
            k.beam(bx, d.sy + .13, bz, d.x, d.ty, d.z, VIOLET, d.overload ? .023 : .029, .18, true);
          }
        }
        if (!d.overload) {
          const node = k.fx.spawn(FxMode.Shock, d.x, d.z, .3);
          node.range = .55; node.h0 = .045; node.color = VIOLET; node.intensity = .56;
        }
        k.flash(d.x, d.z, ARC_LIGHT, 10, 3.2, 3, .16);
        k.burst(d.x, .7, d.z, 'arc', 9, 1.8, .45);
      }
      const fade = 1 - (d.age - d.delay) / d.life;
      if (!d.overload) k.ribbon(d.sx, .045, d.sz, d.x, .045, d.z, VIOLET, .09, fade * .36, false);
      const firstContact = d.overload && d.delay === 0;
      const elapsed = d.age - d.delay;
      const duration = d.overload ? .17 : .068;
      // A short-lived pool light follows the charge along the confirmed hop.
      if (litHops < 2 && elapsed < .23 && Math.hypot(d.x - d.sx, d.z - d.sz) > 1) {
        const t = k.reducedMotion ? .5 : .25 + .53 * MathUtils.smoothstep(elapsed, 0, .18);
        const power = (firstContact ? 18 : 12) * (1 - MathUtils.smoothstep(elapsed, .05, .23));
        k.lightAt(10000 + litHops++, d.sx + (d.x - d.sx) * t, d.sz + (d.z - d.sz) * t, ARC_LIGHT, power, 4, 3, .94);
      }
      const contact = elapsed < duration;
      if (contact) {
        const energy = k.flashIntensity * (1 - MathUtils.smoothstep(elapsed, .018, duration));
        k.sprite('glow', d.x, d.ty, d.z, firstContact ? .70 : .52, firstContact ? .85 : .6, VIOLET, energy, d.seed, 'light');
        if (d.overload && elapsed < .058)
          k.sprite('glow', d.x, d.ty + .32, d.z, .63, .49, 0xffffff, energy * (1 - elapsed / .058), d.seed, 'light');
      }
      k.sprite('scorch', d.x, .048, d.z, .44, .36, VIOLET, fade * .72, d.seed, 'ground');
      if (d.victimId >= 0 && d.age - d.delay < (d.terminal ? .42 : .34)) {
        const actor = k.statusActor(d.victimId);
        const joint = actor && this.contactBones.get(actor.root);
        if (actor && (d.terminal || d.overload && contact)) {
          const root = actor.root.position, tip = joint?.matrixWorld.elements;
          const radius = (frame.game?.enemies.snapshot.enemies.find(e => e.id === d.victimId)?.radius ?? 24) / UNIT;
          const dx = d.sx - root.x, dz = d.sz - root.z, length = Math.max(.001, Math.hypot(dx, dz));
          // Some attachment bones extend well outside the visible shell. Fit the
          // fork to the native body envelope on the same side as the struck limb.
          const jx = tip ? tip[12] - root.x : dx, jz = tip ? tip[14] - root.z : dz;
          const jointLength = Math.max(.001, Math.hypot(jx, jz));
          const x = root.x + jx / jointLength * radius * .24;
          const z = root.z + jz / jointLength * radius * .24;
          const y = root.y + Math.min(actor.height * .6, radius * 1.35);
          const spread = d.terminal ? 1.9 : 1;
          const crest = y + radius * .68 * spread;
          const power = Math.min(1, (Math.min(.42, d.life) - (d.age - d.delay)) / .08);
          for (let side = -1; side <= 1; side += 2) {
            const bx = x + (-dx * .12 - side * dz * .32 * spread) / length * radius;
            const bz = z + (-dz * .12 + side * dx * .32 * spread) / length * radius;
            if (d.terminal) {
              const reach = radius * (side < 0 ? .52 : .78) / length;
              k.ribbon(bx, crest, bz, bx - (dx + side * dz * .4) * reach,
                crest + radius * .24, bz - (dz - side * dx * .4) * reach, VIOLET, .02, power * .8, true);
            }
            k.ribbon(bx, crest, bz, x, y + .08, z, VIOLET, .029, power, true);
          }
          k.sprite('spark', x, y + .12, z, .16, .22, WHITE, power, d.seed, 'light');
        } else if (joint?.parent) {
          const base = joint.parent.matrixWorld.elements, tip = joint.matrixWorld.elements;
          k.ribbon(base[12], base[13], base[14], tip[12], tip[13], tip[14], 0xb8caff, .022, .9 * fade, true);
        }
      }
      if (d.age - d.delay > .28) continue;
      const count = k.low ? 2 : 5;
      for (let i = 0; i < count; i++) {
        const a = d.seed + i * TAU / count + (k.reducedMotion ? 0 : k.time * 5);
        const radius = .22 + i % 2 * .18;
        k.sprite('spark', d.x + Math.cos(a) * radius, .5 + i % 3 * .22, d.z + Math.sin(a) * radius,
          .075, .15, i % 2 ? VIOLET : WHITE, fade * .8, d.seed + i, 'light', -a, .7);
        if (!k.low && i % 2 === 0) k.ribbon(d.x, .55, d.z, d.x + Math.cos(a) * radius, .9, d.z + Math.sin(a) * radius, VIOLET, .025, fade * .55, true);
      }
    }
    for (const b of this.blinks) {
      if (!b.live) continue;
      b.age += dt;
      if (b.age > .19) { b.live = false; continue; }
      const fade = 1 - b.age / .19;
      this.lightningBody(b.x, b.z, b.angle, fade * .75);
      k.afterImage(b.x, b.z, b.angle, VIOLET, fade * .22);
    }
    for (const state of this.pylons) { state.seen = false; state.flash = Math.max(0, state.flash - dt * 6); }
    const hasPilgrim = !!frame.game?.combat.hasMutation('pilgrim-pylon');
    const pilgrimUpgraded = hasPilgrim && !!(frame.game?.expedition.build.augmentUpgrades?.includes('pilgrim-pylon'));
    const hasTwin = !!frame.game?.combat.hasMutation('twin-pylon');
    const livePylons: DeployableSnapshot[] = [];
    for (const pylon of frame.snapshot?.deployables ?? NO_DEPLOYABLES) {
      if (pylon.kind === 'pylon' && pylon.health > 0 && pylon.remainingMs > 0) {
        livePylons.push(pylon);
        this.pylon(pylon, dt, hasPilgrim, pilgrimUpgraded, hasTwin, livePylons.length - 1);
      }
    }
    for (const state of this.pylons) if (!state.seen) { state.id = -1; state.hadPos = false; }
    // B12: Twin Pylon real damaging static fence between both live pylons (matches AbilitySystem:1145-1164!)
    if (hasTwin && livePylons.length >= 2) {
      const a = livePylons[0], b = livePylons[1];
      const ax = a.x / UNIT, az = a.y / UNIT, bx = b.x / UNIT, bz = b.y / UNIT;
      const pyY = hasPilgrim ? 1.56 : 1.32;
      k.ribbon(ax, pyY, az, bx, pyY, bz, CYAN_BRIGHT, .026, .62, true);
      k.ribbon(ax, pyY, az, bx, pyY, bz, WHITE, .01, .82, false);
      k.ribbon(ax, pyY - .22, az, bx, pyY - .22, bz, VIOLET, .02, .48, true);
    }
    // Live Wire traveling voltage pulse beads (B15)
    for (const wp of this.wirePulses) {
      if (!wp.live) continue;
      wp.age += dt;
      if (wp.age >= wp.life) { wp.live = false; continue; }
      const p = wp.age / wp.life;
      const bx = wp.sx + (wp.tx - wp.sx) * p;
      const bz = wp.sz + (wp.tz - wp.sz) * p;
      const by = 1.05 - .2 * p;
      k.sprite('glow', bx, by, bz, .38, .38, WHITE, (1 - p) * 1.4, this.nextWirePulse, 'light');
      k.sprite('glow', bx, by, bz, .55, .55, CYAN_BRIGHT, (1 - p) * .9, this.nextWirePulse + 1, 'light');
    }
    let litLinks = 0, pylonLinks = 0;
    for (const link of frame.snapshot?.links ?? NO_LINKS) {
      const x = link.x / UNIT, z = link.y / UNIT, tx = link.targetX / UNIT, tz = link.targetY / UNIT;
      const isLiveWire = link.ability === 'overload';
      const sy = isLiveWire ? 1.05 : (hasPilgrim ? 1.72 : 1.5);
      const ty = isLiveWire ? .85 : 1.05;
      if (!isLiveWire) pylonLinks++;
      const dx = tx - x, dz = tz - z, length = Math.max(.001, Math.hypot(dx, dz));
      const swayBase = isLiveWire ? Math.min(.32, Math.max(.12, (link.width ?? 28) / UNIT * .32)) : .12;
      const sway = k.reducedMotion ? .05 : Math.sin(k.time * (isLiveWire ? 16 : 13) + link.x) * swayBase;
      const mx = (x + tx) * .5 - dz / length * sway, mz = (z + tz) * .5 + dx / length * sway;
      if (litLinks < 2) k.lightAt(10100 + litLinks++, mx, mz, isLiveWire ? CYAN_BRIGHT : ARC_LIGHT, isLiveWire ? 7 : 5, 3.8);
      if (isLiveWire) {
        // B15: Braided dual-filament Live Wire from marine chest (1.05m) + rotating target collar ring!
        const mx2 = (x + tx) * .5 + dz / length * sway, mz2 = (z + tz) * .5 - dx / length * sway;
        k.ribbon(x, sy, z, mx, (sy + ty) * .5, mz, CYAN_BRIGHT, .03, .62, true);
        k.ribbon(mx, (sy + ty) * .5, mz, tx, ty, tz, CYAN_BRIGHT, .03, .62, true);
        k.ribbon(x, sy, z, mx2, (sy + ty) * .5, mz2, VIOLET, .03, .58, true);
        k.ribbon(mx2, (sy + ty) * .5, mz2, tx, ty, tz, VIOLET, .03, .58, true);
        k.ribbon(x, sy, z, tx, ty, tz, WHITE, .016, .88, true);
        k.pushImmediateBoonMesh({
          kind: 'vfx_shock_torus', x: tx, y: .78, z: tz, scale: .62,
          rotX: .22, rotY: k.reducedMotion ? 0 : k.time * 4.2,
          color: 0x6c30ff, rimColor: CYAN_BRIGHT, mode: ShellMode.Arc, fresnel: 1.9, cover: .58, hdr: 2.1,
        });
      } else {
        k.ribbon(x, sy, z, mx, (sy + ty) * .5 + .05, mz, VIOLET, .026, .42, true);
        k.ribbon(mx, (sy + ty) * .5 + .05, mz, tx, ty, tz, VIOLET, .026, .42, true);
        k.ribbon(x, sy, z, mx, (sy + ty) * .5 + .05, mz, CYAN_BRIGHT, .014, .68, false);
        k.ribbon(x, sy, z, mx, (sy + ty) * .5 + .05, mz, WHITE, .009, .75, false);
      }
      if (emit && !k.low) {
        const t = (Math.sin(k.time * 1.3) + 1) * .5;
        k.mote('spark', x + (tx - x) * t, sy - t * (sy - ty), z + (tz - z) * t, 0, .2, 0, .045, .22, isLiveWire ? CYAN_BRIGHT : VIOLET);
      }
    }
    // B12: Dual-Bus Convergence Collar where 2 pylon cables meet the marine
    if (hasTwin && pylonLinks >= 2 && frame.game) {
      const mx = frame.game.player.x / UNIT, mz = frame.game.player.y / UNIT;
      k.sprite('glow', mx, 1.15, mz, .62, .62, CYAN_BRIGHT, .95, 777, 'light');
      k.pushImmediateBoonMesh({
        kind: 'vfx_shock_torus', x: mx, y: 1.08, z: mz, scale: .56,
        rotY: k.reducedMotion ? 0 : k.time * 3.8, color: 0x1cb8ff, rimColor: WHITE,
        mode: ShellMode.Arc, fresnel: 1.9, cover: .56, hdr: 2.15,
      });
    }
    // Mirror Self 3D holographic native marine echo (Slot 2, style = 1!)
    const refl = frame.game?.reflection;
    if (refl && !k.low && frame.marine) {
      if (this.mirrorRefUntil !== refl.until) {
        this.mirrorRefUntil = refl.until;
        this.mirrorCapturedAt = k.time;
        this.nativeEchoes.capture(2, frame.marine, frame.game!.player.x / UNIT, frame.game!.player.y / UNIT);
      }
      const echoFade = Math.min(1, Math.max(0, (refl.until - this.mirrorCapturedAt) / 200) + .55);
      this.nativeEchoes.draw(2, refl.x / UNIT, refl.y / UNIT, .58 * echoFade, k.time, false, 1);
    } else {
      this.mirrorRefUntil = -1;
    }
    if (frame.snapshot?.slots?.overdrive?.id === 'overclock' && frame.snapshot.hostileTimeScale < 1) this.overclock(frame, emit);
    else {
      if (this.timeField && this.timeField.seed === this.timeFieldSeed) this.timeField.live = false;
      this.timeField = undefined;
      this.overclockAge = 0; this.echoAge = 0;
      for (const echo of this.echoes) echo.live = false;
      for (const shot of this.shotEchoes) shot.live = false;
      this.shotsObserved = frame.game?.stats?.shotsFired ?? 0;
      this.shotBaseline = true;
    }
  }

  private timeFront(f: Front, progress: number, fade: number): void {
    this.timeRipple(f.x, f.z, f.radius * .7 * Math.max(.02, progress), fade * (f.reverse ? .25 : .18), f.reverse ? -.4 : .2);
  }

  private timeRipple(x: number, z: number, radius: number, opacity: number, phase: number): void {
    const k = this.kit, count = k.low ? 3 : 4;
    // Broken caustic arcs are confined to the same real ripple support. A quiet
    // center leaves the marine and moving hostile bodies above this world layer.
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996323 + phase, r = radius * (.9 + i % 3 * .04);
      k.sprite('caustic', x + Math.cos(a) * r * .55, .055, z + Math.sin(a) * r * .55,
        r * .55, r * .25, VIOLET, opacity * (1.4 + i % 2 * .3), i * 3.17 + phase,
        'ground', 0, -a - Math.PI / 2);
    }
  }

  private bolt(x: number, z: number, tx: number, tz: number, fade: number): void {
    const k = this.kit, dx = tx - x, dz = tz - z, length = Math.hypot(dx, dz);
    if (length < .015) return;
    k.ribbon(x, .85, z, tx, .85, tz, VIOLET, .035, fade, true);
  }

  private lightningBody(x: number, z: number, angle: number, fade: number): void {
    const k = this.kit, sx = -Math.sin(angle), sz = Math.cos(angle);
    k.ribbon(x, 1.65, z, x, .7, z, WHITE, .028, fade, true);
    k.ribbon(x, 1.3, z, x + sx * .42, .9, z + sz * .42, VIOLET, .024, fade, true);
    k.ribbon(x, 1.3, z, x - sx * .42, .9, z - sz * .42, VIOLET, .024, fade, true);
    k.ribbon(x, .7, z, x + sx * .22, .05, z + sz * .22, VIOLET, .028, fade, true);
    k.ribbon(x, .7, z, x - sx * .22, .05, z - sz * .22, VIOLET, .028, fade, true);
    k.boltCard(x, 1.65, z, x, .7, z, .1, 0, fade * .8, WHITE);
    for (let side = -1; side <= 1; side += 2) {
      k.boltCard(x, 1.3, z, x + sx * .42 * side, .9, z + sz * .42 * side, .085, side + 2, fade * .8);
      if (!k.low) k.boltCard(x, .7, z, x + sx * .22 * side, .05, z + sz * .22 * side, .075, side + 5, fade * .7);
    }
  }

  private pylon(p: DeployableSnapshot, dt: number, pilgrim = false, pilgrimUpgraded = false, twin = false, twinIndex = 0): void {
    const k = this.kit, x = p.x / UNIT, z = p.y / UNIT, radius = p.radius / UNIT;
    const age = (p.durationMs - p.remainingMs) / 1000;
    const dropRise = k.reducedMotion ? 1 : 1 + Math.exp(-age * 18) * 1.8 - Math.sin(Math.min(1, age / .24) * Math.PI) * .16;
    const hoverLift = pilgrim ? (.24 + (k.reducedMotion ? 0 : .05 * Math.sin(k.time * 5 + p.id))) : 0;
    const rise = dropRise;
    const fade = Math.min(1, p.remainingMs / 220);
    // Panel 04: 500ms zap anticipation cycle (last 140ms smoothly ramps crown brightness!)
    const zapPhase = (age % .5) / .5;
    const zapCharge = zapPhase > .72 ? ((zapPhase - .72) / .28) ** 2 : 0;
    const twinSync = twin ? (twinIndex % 2 === 0 ? Math.sin(age * TAU * 2) : Math.cos(age * TAU * 2)) : Math.sin(age * TAU * 2);
    const pulse = k.reducedMotion ? .75 : .68 + twinSync * .18 + zapCharge * .45;
    const expiry = p.remainingMs < 1000 && !k.reducedMotion ? .75 + Math.sin(k.time * 17) * .15 : 1;
    let state: PylonState | undefined;
    for (const s of this.pylons) if (s.id === p.id) { state = s; break; }
    if (!state) for (const s of this.pylons) if (s.id === -1) { state = s; s.id = p.id; s.health = p.health; s.flash = 0; s.hadPos = false; break; }
    let vx = 0, vz = 0;
    if (state) {
      state.seen = true;
      if (state.hadPos && dt > .001) {
        vx = (x - state.prevX) / dt; vz = (z - state.prevZ) / dt;
        state.vx += (vx - state.vx) * Math.min(1, dt * 10);
        state.vz += (vz - state.vz) * Math.min(1, dt * 10);
      }
      state.prevX = x; state.prevZ = z; state.hadPos = true;
      vx = state.vx; vz = state.vz;
      if (dt > 0 && p.health < state.health) { state.flash = 1; k.burst(x, .5 + hoverLift, z, 'arc', 8, 1.3, .35); }
      state.health = p.health;
    }
    const glow = (pulse + (state?.flash ?? 0) * .4) * expiry;
    // B13: Pilgrim Pylon hovering 3D thruster ring + downward glow + wake sparks
    if (pilgrim) {
      const speed = Math.hypot(vx, vz);
      const tiltX = k.reducedMotion ? 0 : Math.max(-.25, Math.min(.25, vz * .06));
      const tiltZ = k.reducedMotion ? 0 : Math.max(-.25, Math.min(.25, -vx * .06));
      k.pushImmediateBoonMesh({
        kind: 'vfx_shock_torus', x, y: .14, z, scale: .54,
        rotX: tiltX, rotZ: tiltZ, rotY: k.reducedMotion ? 0 : k.time * 4.5,
        color: 0x1cb8ff, rimColor: VIOLET, mode: ShellMode.Arc, fresnel: 1.9, cover: .58, hdr: 2.15,
      });
      if (pilgrimUpgraded && !k.low) {
        k.pushImmediateBoonMesh({
          kind: 'vfx_shock_torus', x, y: .22, z, scale: .38,
          rotX: tiltX, rotZ: tiltZ, rotY: k.reducedMotion ? 0 : -k.time * 6.0,
          color: 0x6c30ff, rimColor: CYAN_BRIGHT, mode: ShellMode.Arc, fresnel: 1.9, cover: .56, hdr: 2.2,
        });
      }
      k.sprite('glow', x, .06, z, .72, .72, CYAN_BRIGHT, .52 * fade, p.id + 50, 'ground');
      if (speed > .3 && !k.low && !k.reducedMotion && Math.sin(k.time * 24 + p.id) > .4) {
        k.mote('spark', x, .18, z, -vx * .18, .25, -vz * .18, .045, .28, CYAN_BRIGHT);
      }
    }
    // Panel 04 chassis: industrial dark-steel tripod + vertical stem + plasma cyan windings + 3D emitter crown!
    k.draw('solid', x, .1 + hoverLift, z, radius * 1.35, .18, radius * 1.35, 0x18232c, fade, -.2);
    for (let i = 0; i < 3; i++) {
      const angle = i * TAU / 3 + p.angle;
      k.draw('solid', x + Math.cos(angle) * radius * .5, .13 + hoverLift, z + Math.sin(angle) * radius * .5,
        radius * .9, .13, .13, STEEL, fade, -angle);
      k.draw('solid', x + Math.cos(angle) * radius * .89, .16 + hoverLift, z + Math.sin(angle) * radius * .89,
        .11, .15, .18, CYAN, .72 * fade, -angle);
    }
    k.draw('solid', x, .66 * rise + hoverLift, z, .26, 1.17 * rise, .26, 0x263440, fade, -.3);
    k.draw('solid', x, .7 * rise + hoverLift, z, .072, 1.15 * rise, .072, WHITE, .9 * fade, -.3);
    // 3 luminous plasma cyan stem induction windings (Panel 04 signature!)
    const windings = k.low ? 2 : 3, segments = k.low ? 6 : 12;
    for (let row = 0; row < windings; row++) {
      const height = (1.03 + row * .22) * rise + hoverLift, coilRadius = radius * (.51 + row * .045) * rise;
      for (let i = 0; i < segments; i++) {
        const a = i * TAU / segments, b = (i + 1) * TAU / segments;
        k.ribbon(x + Math.cos(a) * coilRadius, height, z + Math.sin(a) * coilRadius,
          x + Math.cos(b) * coilRadius, height, z + Math.sin(b) * coilRadius, CYAN_BRIGHT, .026, glow * fade, false);
      }
    }
    // Sculpted ceramic-steel stepped insulator coil housing + orbiting 3D shock torus crown!
    k.pushImmediateBoonMesh({
      kind: 'vfx_arc_insulator', x, y: hoverLift + .04, z,
      scale: [.62, 1.48 * rise, .62], rotY: p.angle,
      color: 0x222c3c, rimColor: CYAN_BRIGHT,
      roughness: .32, metallic: .74, subsurface: .12, emissiveCore: 1.95 + zapCharge * .6,
      fresnel: 2.1, rimStrength: 1.1, scrollSpeed: .6, hdr: 2.3 + zapCharge * .4,
    });
    k.pushImmediateBoonMesh({
      kind: 'vfx_shock_torus', x, y: 1.52 * rise + hoverLift, z, scale: .42 + zapCharge * .08,
      rotY: k.reducedMotion ? 0 : k.time * 2.8 + twinIndex * 1.5,
      color: zapCharge > .3 ? 0x1cb8ff : 0x6c30ff, rimColor: zapCharge > .3 ? WHITE : CYAN_BRIGHT,
      mode: ShellMode.Arc, fresnel: 1.9, cover: .6, hdr: 2.15 + zapCharge * .45,
    });
    k.draw('shard', x, 1.63 * rise + hoverLift, z, .12, .14, .12, WHITE, fade * .88, p.angle);
    k.sprite('glow', x, 1.5 * rise + hoverLift, z, .34 + zapCharge * .18, .38 + zapCharge * .18, CYAN_BRIGHT, glow * fade * .72, p.id, 'light');
    const arcs = k.low ? 1 : 3;
    for (let i = 0; i < arcs; i++) {
      const a = p.angle + i * TAU / arcs + (k.reducedMotion ? 0 : k.time * (1.7 + zapCharge * 2.5) + .28 * Math.sin(k.time * 9 + i));
      const tighten = 1 - zapCharge * .42;
      k.boltCard(x, 1.55 * rise + hoverLift, z, x + Math.cos(a) * radius * .7 * tighten, (1.08 + zapCharge * .35) * rise + hoverLift,
        z + Math.sin(a) * radius * .7 * tighten, .085, p.id + i, glow * fade * .72, CYAN_BRIGHT);
    }
    k.lightAt(p.id, x, z, ARC_LIGHT, 5 * glow * fade, 4.8);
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
    for (const child of node.children) {
      const socket = this.findMuzzle(child);
      if (socket) return socket;
    }
    return undefined;
  }

  private seam(frame: AbilityFrame, sx: number, sy: number, sz: number, ex: number, ey: number, ez: number, width: number, opacity: number): void {
    const g = frame.game!;
    if (frame.marine) {
      this.start.set(sx, sy, sz).applyMatrix4(frame.marine.matrixWorld);
      this.end.set(ex, ey, ez).applyMatrix4(frame.marine.matrixWorld);
    } else {
      const angle = g.player.angle ?? 0, c = Math.cos(angle), s = Math.sin(angle);
      this.start.set(g.player.x / UNIT + c * sz + s * sx, sy, g.player.y / UNIT + s * sz - c * sx);
      this.end.set(g.player.x / UNIT + c * ez + s * ex, ey, g.player.y / UNIT + s * ez - c * ex);
    }
    const k = this.kit;
    k.ribbon(this.start.x, this.start.y, this.start.z, this.end.x, this.end.y, this.end.z, VIOLET, width * 3, opacity, false);
    // Animated branches crawl over the same armor rails, rather than orbiting the suit.
    if (!k.low || sy > 1.4) k.boltCard(this.start.x, this.start.y, this.start.z, this.end.x, this.end.y, this.end.z,
      width * (k.low ? 5.6 : 7.2), sx * 7.1 + sy * 11.3, opacity * .8, WHITE);
  }

  private overclock(frame: AbilityFrame, emit: boolean): void {
    const g = frame.game, k = this.kit;
    if (!g) return;
    const x = g.player.x / UNIT, z = g.player.y / UNIT;
    const remaining = frame.snapshot?.slots?.overdrive?.id === 'overclock' ? frame.snapshot.overdrive.activeRemainingMs : 0;
    const fade = Math.min(1, remaining / 450);
    k.grade(0, fade * .22);
    const starting = this.overclockAge === 0;
    this.overclockAge += frame.dt;
    this.echoAge += frame.dt;
    const angle = g.player.angle ?? 0;
    // The suit changes first: charged shoulder plates, chest seams, greaves and gun rail.
    // These signals are attached to the marine rather than orbiting symbols.
    frame.marine?.updateWorldMatrix(true, false);
    for (let side = -1; side <= 1; side += 2) {
      this.seam(frame, side * .24, 1.52, -.04, side * .36, 1.46, .13, .032, fade);
      this.seam(frame, side * .16, 1.36, .22, side * .14, 1.06, .22, .026, fade);
      this.seam(frame, side * .17, .65, .11, side * .19, .2, .12, .022, fade * .9);
    }
    this.seam(frame, -.12, 1.77, .13, .12, 1.77, .13, .022, fade);
    // Prefer the visible weapon's authored socket, including animation and weapon switching.
    if (!this.muzzle || !this.visibleSocket(this.muzzle, frame.marine)) this.muzzle = frame.marine ? this.findMuzzle(frame.marine) : undefined;
    if (this.muzzle) this.muzzle.getWorldPosition(this.end);
    else this.end.set(x + Math.cos(angle) * .85, 1.25, z + Math.sin(angle) * .85);
    const mx = this.end.x, my = this.end.y, mz = this.end.z;
    k.ribbon(mx - Math.cos(angle) * .48, my, mz - Math.sin(angle) * .48, mx, my, mz,
      WHITE, .032, fade, false);
    k.boltCard(mx - Math.cos(angle) * .48, my, mz - Math.sin(angle) * .48, mx, my, mz, .11, 19, fade * .85, WHITE);
    const crackles = k.low ? 1 : 3;
    for (let i = 0; i < crackles; i++) {
      const a = angle + i * TAU / crackles + (k.reducedMotion ? 0 : k.time * 2.3 + .32 * Math.sin(k.time * 12 + i));
      k.boltCard(mx, my, mz, mx + Math.cos(a) * .27, my + .13 + i * .045, mz + Math.sin(a) * .27,
        .105, i * 1.73, fade * .9, VIOLET);
    }
    if (starting || frame.dt > 0 && this.echoAge >= .095) {
      this.echoAge %= .095;
      // Panel 05: 2 progressive electric-violet Time Echoes trailing solid marine along velocity vector!
      const speed = Math.hypot(g.player.vx, g.player.vy);
      const dx = speed > 25 ? g.player.vx / speed : Math.cos(angle);
      const dz = speed > 25 ? g.player.vy / speed : Math.sin(angle);
      const slotIndex = this.echoCursor++ % this.echoes.length;
      const echo = this.echoes[slotIndex];
      const lag = slotIndex === 0 ? .95 : 1.9;
      echo.live = true; echo.age = -frame.dt;
      echo.x = x - dx * lag - dz * .22; echo.z = z - dz * lag + dx * .22; echo.angle = angle;
      echo.gunX = mx - x; echo.gunY = my; echo.gunZ = mz - z;
      echo.native = this.nativeEchoes.capture(slotIndex, frame.marine, x, z);
      echo.articulated = !echo.native && this.marineEcho.capture(echo.pose, frame.marine, x, z, mx, my, mz, angle);
      if (starting && !k.low) {
        // Seed slot 1 immediately behind slot 0 so Panel 05 reads cleanly on frame 1!
        const e1 = this.echoes[1];
        e1.live = true; e1.age = -frame.dt;
        e1.x = x - dx * 1.9 - dz * .38; e1.z = z - dz * 1.9 + dx * .38; e1.angle = angle;
        e1.gunX = mx - x; e1.gunY = my; e1.gunZ = mz - z;
        e1.native = this.nativeEchoes.capture(1, frame.marine, x, z);
        e1.articulated = !e1.native && this.marineEcho.capture(e1.pose, frame.marine, x, z, mx, my, mz, angle);
      }
    }
    for (let index = 0; index < this.echoes.length; index++) {
      const echo = this.echoes[index];
      if (!echo.live) continue;
      echo.age += frame.dt;
      if (echo.age >= .38) { echo.live = false; continue; }
      const slotGain = index === 0 ? .38 : .20;
      const opacity = fade * (1 - echo.age / .38) * slotGain;
      if (echo.native) {
        this.nativeEchoes.draw(index, echo.x, echo.z, opacity, k.time, k.low, 0);
        if (!k.low || index === 0) {
          const ex = echo.x + echo.gunX, ez = echo.z + echo.gunZ;
          k.ribbon(ex - Math.cos(echo.angle) * .62, echo.gunY, ez - Math.sin(echo.angle) * .62,
            ex, echo.gunY, ez, VIOLET, .028, opacity * .8, false);
        }
      }
      else if (echo.articulated) this.marineEcho.draw(k, echo.pose, echo.x, echo.z, opacity);
      else k.afterImage(echo.x, echo.z, echo.angle, VIOLET, opacity);
      // Panel 05 cyan-violet speed streak ribbons connecting solid marine -> Echo 0 -> Echo 1!
      if (!k.low && opacity > .02) {
        const srcX = index === 0 ? x : this.echoes[0].x;
        const srcZ = index === 0 ? z : this.echoes[0].z;
        for (const h of [.32, 1.18]) {
          k.ribbon(srcX, h, srcZ, echo.x, h, echo.z, h > 1 ? CYAN_BRIGHT : VIOLET, .022, opacity * 1.4, false);
        }
      }
    }
    this.firingEchoes(frame, mx, my, mz, angle, fade);
    const speed = Math.hypot(g.player.vx, g.player.vy);
    if (speed > 25) {
      const dx = g.player.vx / speed, dz = g.player.vy / speed;
      for (let side = -1; side <= 1; side += 2) this.motionContour(
        x - dz * side * .28, 1.18, z + dx * side * .28, dx, dz,
        Math.min(1.4, .5 + speed / UNIT * .07), fade * .28);
    }
    const progress = k.reducedMotion ? .7 : (this.overclockAge * .65) % 1;
    this.timeRipple(x, z, 1.3 + progress * 2.2, fade * Math.sin(progress * Math.PI) * .12,
      k.reducedMotion ? 0 : this.overclockAge * .08);
    k.lightAt(9000, x, z, VIOLET, 1.1 * fade, 4);
    {
      let n = 0;
      for (const e of g.enemies.snapshot.enemies) {
        if (n++ >= (k.low ? 12 : 25)) break;
        const speed = Math.hypot(e.velocityX, e.velocityY);
        if (speed < 1) continue;
        // Short contour fragments stay attached to motion. Round, soft-capped
        // pooled ribbons taper in both width and alpha; no rectangular scan cards.
        const length = Math.min(.9, Math.max(.32, speed / UNIT * .28));
        const dx = e.velocityX / speed, dz = e.velocityY / speed;
        const radius = Math.max(.2, Math.min(.7, (e.radius ?? 16) / UNIT));
        this.motionContour(e.x / UNIT, .35, e.y / UNIT, dx, dz, length, fade * .19);
        if (!k.low) this.motionContour(e.x / UNIT - dz * radius * .45, .7,
          e.y / UNIT + dx * radius * .45, dx, dz, length * .75, fade * .10);
      }
      // Player tracers are extended by AttackEffects at the interpolated
      // head. Keep only the separated hostile time smear here.
      let hostile = 0;
      for (const bullet of g.bullets) {
        if (bullet.kind !== 'hazard') continue;
        if (hostile++ >= (k.low ? 8 : 20)) break;
        const a = bullet.request.angle, dx = Math.cos(a), dz = Math.sin(a);
        const px = bullet.x / UNIT, pz = bullet.y / UNIT;
        this.motionContour(px - dx * .28, .5, pz - dz * .28, dx, dz, .82, fade * .12);
      }
      if (emit && Math.hypot(g.player.vx, g.player.vy) > 25) {
        const vx = g.player.vx / UNIT, vz = g.player.vy / UNIT;
        k.mote('spark', x - vx * .06, .6, z - vz * .06, -vx * .1, .2, -vz * .1, .055, .3, VIOLET);
      }
    }
  }

  /** Contiguous round segments shrink toward the wake; existing material fades both caps. */
  private motionContour(x: number, y: number, z: number, dx: number, dz: number, length: number, opacity: number): void {
    const k = this.kit, segments = k.low ? 2 : 3;
    for (let i = 0; i < segments; i++) {
      const t = i / segments, next = (i + 1) / segments;
      k.ribbon(x - dx * length * t, y, z - dz * length * t,
        x - dx * length * next, y, z - dz * length * next,
        VIOLET, .037 * (1 - t * .8), opacity * (1 - t) * (1 - t), false);
    }
  }

  private firingEchoes(frame: AbilityFrame, x: number, y: number, z: number, angle: number, fade: number): void {
    const g = frame.game!, k = this.kit, total = g.stats?.shotsFired;
    // Run statistics are authoritative shot receipts, including projectiles that
    // hit and retire before the renderer sees them. Never infer a shot from ammo
    // (Overclock consumes none), elapsed time or a repeatedly observed bullet.
    if (Number.isFinite(total)) {
      if (this.shotBaseline && frame.dt > 0) {
        const count = Math.min(this.shotEchoes.length, Math.max(0, total! - this.shotsObserved));
        const speed = Math.hypot(g.player.vx, g.player.vy);
        const dx = speed > 25 ? g.player.vx / speed : Math.cos(angle);
        const dz = speed > 25 ? g.player.vy / speed : Math.sin(angle);
        for (let i = 0; i < count; i++) {
          const shot = this.shotEchoes[this.nextShot++ % this.shotEchoes.length];
          shot.live = true; shot.x = x; shot.y = y; shot.z = z; shot.angle = angle;
          shot.dx = dx; shot.dz = dz; shot.age = -frame.dt;
        }
      }
      this.shotsObserved = total!; this.shotBaseline = true;
    }
    for (const shot of this.shotEchoes) {
      if (!shot.live) continue;
      shot.age += frame.dt;
      if (shot.age >= .36) { shot.live = false; continue; }
      const age = shot.age - .045;
      if (age < 0 || age >= .17) continue;
      const sx = shot.x - shot.dx * 1.05 - shot.dz * .3;
      const sz = shot.z - shot.dz * 1.05 + shot.dx * .3;
      const c = Math.cos(shot.angle), s = Math.sin(shot.angle);
      const travel = age * 13, opacity = fade * (1 - age / .17) * .25;
      this.motionContour(sx + c * (travel + 1.1), shot.y, sz + s * (travel + 1.1),
        c, s, 1.1, opacity);
      if (age < .065) k.sprite('impact', sx, shot.y, sz, .13, .13, VIOLET,
        opacity * (1 - age / .065), this.nextShot, 'light');
    }
  }

  clear(): void {
    for (const d of this.discharges) d.live = false;
    for (const echo of this.echoes) echo.live = false;
    for (const shot of this.shotEchoes) shot.live = false;
    if (this.timeField && this.timeField.seed === this.timeFieldSeed) this.timeField.live = false;
    this.timeField = undefined;
    this.marineEcho.clear(); this.nativeEchoes.clear(); this.nextShot = 0; this.shotsObserved = 0; this.shotBaseline = false;
    this.overclockAge = 0; this.echoAge = 0; this.muzzle = undefined;
    for (const b of this.blinks) b.live = false;
    for (const p of this.pylons) { p.id = -1; p.hadPos = false; }
    for (const b of this.bolts) b.live = false;
    for (const f of this.fronts) f.live = false;
    for (const wp of this.wirePulses) wp.live = false;
    this.mirrorRefUntil = -1; this.echoCursor = 0;
    this.chainAt = -100; this.chainHop = 0; this.emissionAge = 0; this.dashLive = false; this.forkedPull = false;
  }
  dispose(): void { if (this.disposed) return; this.disposed = true; this.clear(); this.nativeEchoes.dispose(); }
}

/** Register the Arc rig with the shared ability presentation owner. */
export function createArcPresentation(kit: ElementKit): AbilityPresentation { return new ArcPresentation(kit); }
