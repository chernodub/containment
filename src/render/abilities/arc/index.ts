import { Vector3 } from 'three';
import type { AbilityEvent } from '../../../game/abilities/contract';
import type { ElementKit, StatusActor } from '../ElementKit';
import type { AbilityFrame, AbilityPresentation } from '../types';
import { UNIT } from '../types';
import type { VfxEngine } from '../../vfx/core/VfxEngine';
import { StampKind } from '../../vfx/core/VfxStampPool';
import { emitCastPulse } from '../../lighting/CastPulse';
import { VFX_PALETTE } from '../../vfx/core/VfxPalette';
import {
  drawArcBolt, drawArcBurst, drawArcChain, drawPylonSeed, drawPylonDischarge,
  drawTeslaPylon, upsertArcWire, upsertTeslaPylon,
} from '../../vfx/arcFx';
import { upsertMirrorCharge } from '../../vfx/ArcSignatures';
import { NativeMarineEchoes } from './NativeMarineEchoes';
import { drawStepWake, drawTimeBreak } from './ArcMovement';
import { TimeDilation } from './TimeDilation';

class ArcPresentation implements AbilityPresentation {
  private readonly nativeEchoes: NativeMarineEchoes;
  private readonly timeDilation: TimeDilation;
  private seed = 1;
  private hop = 0;
  private readonly origin = new Vector3();
  private readonly tip = new Vector3();
  private dashStart?: { x: number; z: number };
  private mirror?: { x: number; z: number; yaw: number; until: number; age: number; tail: number; valid: boolean };
  private echoClock = 0;
  private echoTimer = 0;
  private echoCaptureSlot = 0;
  private readonly echoPos = [
    { x: 0, z: 0, valid: false },
    { x: 0, z: 0, valid: false },
  ];

  constructor(private readonly kit: ElementKit) {
    this.nativeEchoes = new NativeMarineEchoes(kit.root);
    this.timeDilation = new TimeDilation(kit.root);
  }

  /** Sample only after the simulation has named a victim. The dorsal
   * marker rides the shell or crest, including on small hatchlings. */
  private touch(actor: StatusActor): Vector3 {
    if (actor.torsoSocket) return actor.torsoSocket(this.tip);
    actor.root.getWorldPosition(this.tip);
    this.tip.y += actor.height * actor.root.scale.y * .64;
    return this.tip;
  }

  private endpoint(id: number | undefined, x: number, z: number) {
    const actor = id === undefined ? undefined : this.kit.services?.statusActor?.(id);
    return actor ? this.touch(actor) : this.tip.set(x, .95, z);
  }

  /** Static Step and Overload deliver one link per actual hop. Preserve
   * the previous contact so the next branch leaves that exact spot. */
  private jump(vfx: VfxEngine, e: AbilityEvent, x: number, z: number, tx: number, tz: number): void {
    const index = this.hop++;
    const delay = Math.min(.18, index * .032);
    const from = this.origin, to = this.endpoint(e.targetIds?.[0], tx, tz);
    if (!index) {
      if (e.ability !== 'overload' || !this.kit.services?.marineMuzzle?.(from)) from.set(x, .95, z);
    }
    drawArcBolt(vfx, from.x, from.y, from.z, to.x, to.y, to.z, this.seed++, delay, index ? .166 : .25, undefined, 'cast');
    drawArcBurst(vfx, to.x, to.z, index ? .99 : 1.48, undefined, delay + .024, to.y);
    from.copy(to);
  }

  /** The link's endpoint can be the marine or a second pylon. Emit contact
   * sparks only on the enemies in its damage receipt, including fresh kills. */
  private cross(vfx: VfxEngine, e: AbilityEvent): void {
    if (!e.targetIds?.length || !this.kit.services?.statusActor) return;
    const count = Math.min(e.targetIds.length, this.kit.low ? 2 : 5);
    for (let i = 0; i < count; i++) {
      const victim = this.kit.services.statusActor(e.targetIds[i]);
      if (!victim) continue;
      const point = this.touch(victim);
      drawArcBurst(vfx, point.x, point.z, .90, undefined, 0, point.y);
    }
  }

  event(e: AbilityEvent, x: number, y: number): void {
    const vfx = this.kit.vfx;
    if (!vfx) return;
    const wx = x / UNIT, wz = y / UNIT;
    const tx = (e.targetX ?? x) / UNIT, tz = (e.targetY ?? y) / UNIT;
    const targeted = e.targetX !== undefined && e.targetY !== undefined;

    if (e.ability === 'static-step') {
      if (e.phase === 'dash-start') {
        this.hop = 0;
        this.dashStart = { x: wx, z: wz };
        this.echoTimer = .41;
        drawArcBurst(vfx, wx, wz, 1.12, undefined, 0, .28);
        if (e.targets?.length) {
          drawArcChain(vfx, tx, tz, e.targets.map(t => ({ x: t.x / UNIT, z: t.y / UNIT })), this.seed++);
        }
      } else if (e.phase === 'link' && targeted) {
        this.jump(vfx, e, wx, wz, tx, tz);
      } else if (e.phase === 'dash-end') {
        this.dashStart = undefined;
        drawStepWake(vfx, wx, wz, tx, tz, this.seed++);
        emitCastPulse(tx, tz, 2.95, VFX_PALETTE.arc.lightHex, .27 * this.kit.flashIntensity, .27, this.kit.low);
      }
      return;
    }

    if (e.ability === 'overload') {
      if (e.phase === 'cast') {
        this.hop = 0;
        const start = this.kit.services?.marineMuzzle?.(this.origin) ?? this.origin.set(wx, 1.03, wz);
        vfx.stamps.spawn({
          kind: StampKind.ImpactStar, palette: 'arc', x: start.x, y: start.y, z: start.z,
          scale0: 1.02, scale1: 1.88, rotation: e.angle ?? 0, aspect: 1.46,
          life: .17, inkWidth: .012, hdr: 1.09,
        });
      } else if (e.phase === 'link' && targeted) {
        // Live Wire sends its initial link and then numbered contact receipts.
        if (e.entityId !== undefined) this.cross(vfx, e);
        else this.jump(vfx, e, wx, wz, tx, tz);
      } else if (e.phase === 'burst') {
        const point = this.endpoint(e.targetIds?.[0], wx, wz);
        drawArcBolt(vfx, point.x + .29, point.y + 1.66, point.z, point.x, point.y, point.z, this.seed++, 0, .18, undefined, 'cast');
        drawArcBurst(vfx, point.x, point.z, 1.42, undefined, .02, point.y);
      } else if (e.phase === 'impact' && !this.hop) {
        if (e.targets?.length) {
          drawArcChain(vfx, wx, wz, e.targets.map(t => ({ x: t.x / UNIT, z: t.y / UNIT })), this.seed++);
        } else {
          // A spent cast with no victim sheds its charge at the muzzle.
          const angle = e.angle ?? 0;
          const point = this.kit.services?.marineMuzzle?.(this.origin) ?? this.origin.set(wx + Math.cos(angle), 1.05, wz + Math.sin(angle));
          drawArcBurst(vfx, point.x, point.z, .84, undefined, 0, point.y);
        }
      }
      return;
    }

    if (e.ability === 'tesla-pylon') {
      if (e.phase === 'cast') {
        if (targeted) drawPylonSeed(vfx, wx, wz, tx, tz, this.seed++);
        else drawTeslaPylon(vfx, wx, wz, (e.radius ?? 96) / UNIT, .32);
      } else if (e.phase === 'impact') {
        drawPylonDischarge(vfx, tx, tz, false, this.seed++);
      } else if (e.phase === 'link' && targeted) {
        if (e.width !== undefined) {
          this.cross(vfx, e);
        } else {
          const point = this.endpoint(e.targetIds?.[0], tx, tz);
          drawArcBolt(vfx, wx, 1.42, wz, point.x, point.y, point.z, this.seed++, 0, .17);
          drawArcBurst(vfx, point.x, point.z, 1.11, undefined, .032, point.y);
        }
      } else if (e.phase === 'end') {
        drawPylonDischarge(vfx, wx, wz, true, this.seed++);
      }
      return;
    }

    if (e.ability === 'overclock') {
      // No cast time, so cast and impact arrive together. One opening only.
      if ((e.phase === 'cast' || e.phase === 'impact') && !this.timeDilation.live) {
        this.timeDilation.start(wx, wz);
        drawTimeBreak(vfx, wx, wz, false, this.seed++);
        if (!this.kit.reducedMotion) {
          this.kit.services?.distortion?.implode(wx, wz, 4.65, .005 * this.kit.flashIntensity, .31);
        }
        emitCastPulse(wx, wz, 4.72, VFX_PALETTE.arc.lightHex, .39 * this.kit.flashIntensity, .48, this.kit.low);
        this.kit.services?.presentation?.setAbilityPresentation(.13 * this.kit.flashIntensity, 0, .32 * this.kit.flashIntensity);
      } else if (e.phase === 'end') {
        drawTimeBreak(vfx, wx, wz, true, this.seed++);
      }
    }
  }

  hasLiveEffects(): boolean {
    return this.echoTimer > 0 || this.timeDilation.live || !!this.dashStart || !!this.mirror;
  }

  update(frame: AbilityFrame): void {
    const vfx = this.kit.vfx;
    if (!frame.visible || !frame.snapshot || !vfx) {
      this.clear();
      return;
    }
    const active = frame.snapshot.hostileTimeScale < .99;
    const mx = (frame.game?.player.x ?? 0) / UNIT, mz = (frame.game?.player.y ?? 0) / UNIT;
    if (frame.game) this.timeDilation.update(vfx, frame.dt, active, mx, mz);
    else if (this.timeDilation.live) this.timeDilation.update(vfx, frame.dt, active);
    this.echoTimer = Math.max(0, this.echoTimer - frame.dt);
    this.nativeEchoes.begin(vfx.currentFlashScale);
    this.reflection(vfx, frame, mx, mz);
    if (frame.game && frame.marine && (active || this.echoTimer > 0) && !this.kit.reducedMotion) {
      this.echoes(frame.marine, mx, mz, frame.dt, active ? 1 : Math.min(1, this.echoTimer / .18));
    } else {
      this.echoPos[0].valid = this.echoPos[1].valid = false;
    }

    if (this.dashStart) {
      if (frame.snapshot.dashing && frame.game) {
        upsertArcWire(vfx, 'static-step', this.dashStart.x, this.dashStart.z, mx, mz, .24, .81, .21);
      } else this.dashStart = undefined;
    }
    for (const d of frame.snapshot.deployables) {
      if (d.remainingMs <= 0 || d.kind !== 'pylon') continue;
      upsertTeslaPylon(vfx, `arc-pylon:${d.id}`, d.x / UNIT, d.y / UNIT, 3.2, 1.42, d.id, d.durationMs - d.remainingMs);
    }
    for (const link of frame.snapshot.links ?? []) {
      const pylon = link.ability === 'tesla-pylon';
      // Tether identity comes from its live sockets, not a balance value
      // such as corridor width that can change independently of the art.
      const fence = pylon && frame.snapshot.deployables.some(d => d.kind === 'pylon'
        && d.x === link.targetX && d.y === link.targetY);
      const actor = link.targetId === undefined ? undefined : this.kit.services?.statusActor?.(link.targetId);
      const end = actor ? this.touch(actor) : this.tip.set(link.targetX / UNIT, fence ? 1.42 : .86, link.targetY / UNIT);
      upsertArcWire(vfx, `arc-link:${link.id}`, link.x / UNIT, link.y / UNIT, end.x, end.z,
        pylon ? 1.42 : .86, end.y, pylon ? .155 : .18, link.id);
    }
  }

  private reflection(vfx: VfxEngine, frame: AbilityFrame, mx: number, mz: number): void {
    const site = frame.game?.reflection;
    if (site && frame.game) {
      const x = site.x / UNIT, z = site.y / UNIT;
      upsertMirrorCharge(vfx, x, z, site.angle);
      if (!this.mirror || this.mirror.until !== site.until) {
        this.mirror = {
          x, z, yaw: frame.game.player.angle - site.angle, until: site.until, age: 0, tail: 0, valid: false,
        };
      }
      if (!this.mirror.valid && !this.kit.low && frame.marine) {
        this.mirror.valid = this.nativeEchoes.capture(2, frame.marine, mx, mz);
      }
    }
    const pose = this.mirror;
    if (!pose) return;
    if (!site) pose.tail += frame.dt;
    if (pose.tail >= .17) { this.mirror = undefined; return; }
    pose.age += frame.dt;
    if (pose.valid && !this.kit.low) {
      const t = Math.min(1, pose.age / .12) * (1 - pose.tail / .17);
      this.nativeEchoes.draw(2, pose.x, pose.z, .70 * t * t * (3 - 2 * t), vfx.motionTime, false, pose.yaw);
    }
  }

  private echoes(marine: NonNullable<AbilityFrame['marine']>, x: number, z: number, dt: number, fade: number): void {
    const interval = .125;
    const first = !this.echoPos[0].valid && !this.echoPos[1].valid;
    this.echoClock += dt;
    if (first || this.echoClock >= interval) {
      this.echoClock = first ? 0 : this.echoClock % interval;
      this.echoCaptureSlot = first || this.kit.low ? 0 : 1 - this.echoCaptureSlot;
      const fresh = this.echoPos[this.echoCaptureSlot];
      fresh.valid = this.nativeEchoes.capture(this.echoCaptureSlot, marine, x, z);
      if (first || !this.kit.low) { fresh.x = x; fresh.z = z; }
    }
    if (this.kit.low) {
      // One borrowed pose with a smooth positional lag on Low.
      const ghost = this.echoPos[0], k = 1 - Math.exp(-dt * 8);
      ghost.x += (x - ghost.x) * k; ghost.z += (z - ghost.z) * k;
      this.echoPos[1].valid = false;
      if (ghost.valid) this.nativeEchoes.draw(0, ghost.x, ghost.z, .38 * fade, this.kit.time, true, 0, x, z);
      return;
    }
    // Complementary Hermite weights keep total opacity continuous on a swap.
    const t = this.echoClock / interval, mix = t * t * (3 - 2 * t);
    for (let i = 0; i < 2; i++) {
      const ghost = this.echoPos[i];
      if (!ghost.valid) continue;
      const strength = i === this.echoCaptureSlot ? mix : 1 - mix;
      this.nativeEchoes.draw(i, ghost.x, ghost.z, .56 * strength * fade, this.kit.time, false, 0, x, z);
    }
  }

  clear(): void {
    this.seed = 1;
    this.hop = this.echoClock = this.echoTimer = this.echoCaptureSlot = 0;
    this.dashStart = undefined;
    this.mirror = undefined;
    this.echoPos[0].valid = this.echoPos[1].valid = false;
    this.nativeEchoes.clear();
    this.timeDilation.clear();
  }

  dispose(): void {
    this.nativeEchoes.dispose();
    this.timeDilation.dispose();
  }
}

export function createArcPresentation(kit: ElementKit): AbilityPresentation {
  return new ArcPresentation(kit);
}
