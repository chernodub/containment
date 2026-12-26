import type * as T from 'three';
import type { DepthGame } from '../../DepthGame';
import { DECK_Y_ARC, hash1 } from '../vfx/core/VfxMotion';
import { COAL, JADE, LiveBrush, RIME, STORM } from './LiveBrush';
import { crackle, flame } from './StationEnergy';
import { rime } from './StationWisps';

type GunneryMarkView = NonNullable<DepthGame['gunneryView']>;
type Cue = GunneryMarkView['cues'][number];
export type MarkAnchor = Readonly<{
  x:number; y:number; height:number; radius:number;
  spotter?:(strength:number, angle:number)=>void;
}>;
type Anchor = (id:number)=>MarkAnchor|undefined;
type CueState = {age:number;absent:number;readiness:Cue['readiness']};

const SLOTS = 5;
/** Dim setup hints fade after SHOW. A ready shot stays visible while it can pay. */
const SHOW = 1.8, FADE = .4, REARM = .6;

/** The live Spotter Sight is a rolling reflection on the actual skin. Air
 * currents gather into it from below, leaving the attack pose unobstructed. */
export class StationMarkers {
  private readonly ice = rime(true);
  private readonly brush: LiveBrush;
  get warmupMeshes() { return [this.brush.mesh, this.ice.mesh]; }
  private readonly cues = new Map<string,CueState>();
  private markId?:number;
  private light?:MarkAnchor['spotter'];
  private lockAge = 0;
  private lastNow?:number;

  constructor(scene:T.Scene) {
    this.brush = new LiveBrush(scene, 1152, 28);
    this.ice.mesh.visible = false;
    scene.add(this.ice.mesh);
  }

  update(view:GunneryMarkView|undefined, anchor:Anchor, unit:number, camera:T.Camera, calm=false) {
    const target = view && view.remainingMs > 0 ? anchor(view.id) : undefined;
    this.brush.begin(camera);
    this.ice.mesh.visible = false;
    if (this.light !== target?.spotter) {
      this.light?.(0,0);
      this.light = target?.spotter;
    }
    if (!view || !target) {
      this.markId = this.lastNow = undefined;
      this.cues.clear();
      this.brush.finish();
      return;
    }
    const dt = Math.min(.1, Math.max(0, (view.now - (this.lastNow ?? view.now)) / 1000));
    this.lastNow = view.now;
    if (view.id !== this.markId) { this.markId = view.id; this.lockAge = 0; this.cues.clear(); }
    this.lockAge += dt;
    const time = calm ? .68 : view.now * .001;
    const ready = view.cues.some(c => c.readiness === 'fire-now');
    const ending = Math.max(0, 1 - view.remainingMs / 900);
    const strength = (view.spent ? .28 : ready ? 1 : .79) * (1 - ending * (.39 + .17 * Math.cos(time * 7)));
    const flare = calm ? 0 : (1 - Math.min(1, this.lockAge / .31)) ** 2;
    this.light?.(strength, 1.9 + 1.16 * Math.sin(time * 3.8));
    this.drawCharge(target, unit, time, strength, flare, view.resistant);
    this.drawCues(view, anchor, target, unit, dt, time);
    this.brush.finish();
  }

  private drawCharge(body:MarkAnchor, unit:number, time:number, alpha:number, flare:number, resistant:boolean) {
    const x = body.x / unit, z = body.y / unit, r = Math.max(.39, body.radius / unit);
    const h = Math.max(.48, body.height), width = Math.min(.081, r * .076);
    // Heavy shells keep charge low at the feet. Ordinary marks shed it
    // upwards in longer curling shreds, each arriving at a different time.
    for (let i = 0; i < 9; i++) {
      const q = (hash1(i * 5 + 13) + time * (.62 + .32 * hash1(i + 51))) % 1;
      const a = i * 2.4 + .25 * Math.sin(i + time * 2.8);
      const n = Math.sin(q * Math.PI);
      const rise = (resistant ? .52 : .91) * h;
      for (let j = 0; j <= 9; j++) {
        const t = j / 9;
        const yaw = a + t * (.45 + .28 * n) + .29 * q;
        const span = r * (1.45 + .43 * flare - .21 * q - .31 * t + .1 * Math.sin(i + t * 5 + time * 5));
        const y = .055 + rise * (q * .48 + t * (.28 + .24 * hash1(i + 79)));
        this.brush.knot(x + span * Math.cos(yaw), y, z + span * Math.sin(yaw),
          width * Math.sin(Math.PI * t) * (1.35 - t), Math.min(1, 4 * t));
      }
      this.brush.paint(JADE, alpha * n * .94);
      const d = r * (1.52 - q * .39 + flare * .48);
      this.brush.spark(JADE, alpha * n, x + d * Math.cos(a), .09 + q * rise, z + d * Math.sin(a),
        -.067 * Math.sin(a), .076 + .13 * n, .064 * Math.cos(a), .031 + width * .26);
    }
  }

  /** One Ice Stitch lane per mark; a line cue belongs to the enemy that would pay, whatever the lane order. */
  private static key(cue:Cue) {
    return cue.either ? cue.link + ':side:' + cue.side : cue.link === 'ice-stitch' ? cue.link :
      cue.link + ':' + (cue.link === 'pilot-light' ? cue.firingTarget : cue.recipients[0]);
  }

  private drawCues(view:GunneryMarkView, anchor:Anchor, target:MarkAnchor, unit:number, dt:number, time:number) {
    // Mark-first priority: the cool return strip wins over branches at the mark.
    // A branch then owns its endpoints so an orange firing prompt can't cover it.
    const cues:Cue[] = [];
    for (const cue of [...view.cues].sort((a,b) => Number(b.readiness === 'fire-now') - Number(a.readiness === 'fire-now'))) {
      if (cues.some(other => other.link !== cue.link &&
        (other.firingTarget === cue.firingTarget ||
          other.recipients.includes(cue.firingTarget) && cue.recipients.includes(other.firingTarget)))) continue;
      cues.push(cue);
    }
    const present = new Map(cues.map(cue => [StationMarkers.key(cue), cue.readiness]));
    for (const [key, readiness] of present) if (!this.cues.has(key)) this.cues.set(key, {age:0, absent:0, readiness});
    for (const [key, state] of this.cues) {
      const readiness = present.get(key);
      if (readiness) {
        if (state.readiness !== readiness) state.age = 0;
        state.readiness = readiness;
        state.absent = 0;
        state.age += dt;
      } else if ((state.absent += dt) >= REARM) this.cues.delete(key);
    }
    let slot = 0;
    for (const cue of cues) {
      const state = this.cues.get(StationMarkers.key(cue));
      if (!state || slot >= SLOTS) continue;
      const alpha = cue.readiness === 'fire-now' ? 1 : Math.max(0, Math.min(1, (SHOW + FADE - state.age) / FADE));
      if (alpha <= 0) continue;
      slot++;
      const ready = cue.readiness === 'fire-now';
      const strength = alpha * (ready ? .91 + .09 * Math.sin(time * 6.5) : .42);
      const x = cue.from.x / unit, z = cue.from.y / unit;
      const receiver = cue.either || cue.width ? undefined :
        anchor(cue.link === 'pilot-light' ? cue.firingTarget : cue.recipients[0]);
      const dx = (receiver?.x ?? cue.to.x) / unit - x, dz = (receiver?.y ?? cue.to.y) / unit - z;
      const len = Math.hypot(dx,dz);
      if (len < .001) continue;
      if (cue.either) this.strays(x,z,dx,dz,len,time,strength);
      else if (cue.width > 0) this.frost(x,z,dx,dz,len,cue.width / unit,time,strength);
      else if (cue.link === 'pilot-light') this.embers(x,z,dx,dz,len,time,strength);
      else {
        const radius = target.radius / unit;
        const bend = Math.min(len * .51, .28 + radius * .9);
        // Follow the shoulder around the outside of the shell. On contact
        // the stream breaks into a small rising spray instead of a target icon.
        const nx = -dz / len, nz = dx / len;
        const h = Math.max(.24, (receiver?.height ?? .75) * .68);
        crackle(this.brush, target.x / unit + nx * radius * .69, target.height * .64,
          target.y / unit + nz * radius * .69, x + dx, h, z + dz, bend * .62, .29, .064,
          time, cue.recipients[0], strength);
        for (let i = 0; i < 10; i++) {
          const t = (time * 1.65 + hash1(i + 63)) % 1;
          const a = i * 2.4 + t * .46;
          const vx = Math.cos(a) * .62, vz = Math.sin(a) * .62;
          this.brush.spark(STORM, strength * Math.sin(t * Math.PI),
            x + dx + vx * t, h + .42 * t, z + dz + vz * t, vx * .24, .085, vz * .24, .046);
        }
      }
    }
  }

  /** A disputed flank emits loose static in the forecast direction. No
   * endpoint is assigned to either contender until the simulation resolves it. */
  private strays(x:number, z:number, dx:number, dz:number, len:number, time:number, alpha:number) {
    const nx = -dz / len, nz = dx / len;
    for (let i = 0; i < 3; i++) {
      const wind = Math.sin(i * 2.36 + time * 4.2);
      const drift = (.2 * wind + .14 * (i - 1)) * len;
      const reach = .5 + .124 * Math.cos(i * 5 + time * 2.7);
      const start = .12 + i * .048;
      crackle(this.brush, x + dx * start + nx * drift * .31, .29, z + dz * start + nz * drift * .31,
        x + dx * reach + nx * drift, .12, z + dz * reach + nz * drift,
        -.22 * wind, .11, .034, time, i * 8 + 4, alpha * (.54 + .23 * wind));
    }
    for (let i = 0; i < 22; i++) {
      const t = (time * (.7 + hash1(i + 44)) + hash1(i + 28)) % 1;
      const a = (hash1(i * 5 + 2) - .5) * 1.46;
      const q = .32 + t * (.46 + .15 * hash1(i + 29));
      const drift = a * q * len + .12 * Math.sin(time * 5 + i);
      const y = .095 + Math.sin(t * Math.PI) * (.17 + .32 * hash1(i));
      this.brush.spark(STORM, alpha * Math.sin(Math.PI * t),
        x + dx * q + nx * drift, y, z + dz * q + nz * drift,
        (dx / len + a * nx) * .29, .075 * Math.cos(t * Math.PI), (dz / len + a * nz) * .29, .026 + .033 * hash1(i * 38));
    }
  }

  /** Ice Stitch grows from the mark back along the actual shot. The
   * layer of rime stays attached to the deck as needles stream above. */
  private frost(x:number, z:number, dx:number, dz:number, len:number, width:number, time:number, alpha:number) {
    const mesh = this.ice.mesh;
    mesh.visible = true;
    mesh.position.set(x, DECK_Y_ARC, z);
    mesh.rotation.y = -Math.atan2(dz, dx);
    mesh.scale.set(len, .91, width);
    this.ice.move(time, alpha * .89);
    for (let i = 0; i < 21; i++) {
      const t = (time * .94 + hash1(i + 11)) % 1;
      const side = width * .85 * (hash1(i * 3 + 62) - .5);
      const q = .09 + .88 * t, v = .13 + .24 * hash1(i * 11);
      this.brush.spark(RIME, alpha * Math.sin(t * Math.PI),
        x + dx * q - dz / len * side, DECK_Y_ARC + .18 * Math.sin(t * Math.PI), z + dz * q + dx / len * side,
        v * dx / len, .044, v * dz / len, .04 + .041 * hash1(i + 36));
    }
  }

  private embers(x:number, z:number, dx:number, dz:number, len:number, time:number, alpha:number) {
    const nx = -dz / len, nz = dx / len;
    for (let i = 0; i < 22; i++) {
      const t = (hash1(29 + i) + (.44 + .48 * hash1(i)) * time) % 1;
      const rise = Math.sin(t * Math.PI), q = .08 + .95 * t;
      const drift = (.33 * Math.sin(i + 5.2 * t) + .18 * Math.sin(12 * t + i * 7)) * rise;
      this.brush.spark(COAL, alpha * rise, x + dx * q + nx * drift,
        .24 + (.28 + hash1(82 + i) * .71) * rise, z + dz * q + nz * drift,
        .21 * dx / len, .09 * Math.cos(t * 3.14), .21 * dz / len, .024 + hash1(i * 3) * .036);
    }
    for (let i = 0; i < 5; i++) {
      const a = i * 2.4 + time * .95, phase = time * 8.4 + i * 3.14;
      flame(this.brush, x + dx + .39 * Math.sin(a), .085, z + dz + .39 * Math.cos(a),
        nx * .21, nz * .21, .71 + .31 * Math.cos(phase), .14, phase, alpha);
    }
  }

  dispose() {
    this.light?.(0,0);
    this.light = undefined;
    this.ice.mesh.removeFromParent();
    this.ice.dispose();
    this.brush.dispose();
  }
}
