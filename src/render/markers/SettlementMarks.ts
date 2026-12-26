import type * as T from 'three';
import type { GameEffect } from '../../DepthGame';
import { DECK_Y_ARC, hash1 } from '../vfx/core/VfxMotion';
import { BRASS, COAL, JADE, LiveBrush, RIME, STORM, type Ink } from './LiveBrush';
import { crackle, flame } from './StationEnergy';
import type { MarkAnchor } from './StationMarkers';

type Paid = Pick<GameEffect, 'x' | 'y' | 'stationReceipt' | 'flightDeckPayment' | 'postPayment'>;
type SettlementFamily = NonNullable<Paid['stationReceipt']>['link']
  | NonNullable<Paid['flightDeckPayment']>['card'] | NonNullable<Paid['postPayment']>['card'];

const SLOTS = 14, LIFE = 1.05, FADE = .3;
const ease = (v: number) => 1 - (1 - Math.min(1, Math.max(0, v))) ** 3;
type Slot = {
  family?: SettlementFamily;
  start?: number;
  body: number;
  order: number;
  placed: boolean;
  x: number;
  y: number;
  height: number;
  radius: number;
  headingX: number;
  headingY: number;
};

/** A short cast-specific accent on each recipient named by the simulation.
 * The main hit and the wound remain visible through the centre. */
export class SettlementMarks {
  private readonly brush: LiveBrush;
  get warmupMeshes() { return [this.brush.mesh]; }
  private readonly slots: Slot[] = [];
  private order = 0;
  private disposed = false;

  constructor(scene: T.Scene) {
    this.brush = new LiveBrush(scene, 2560, 33);
    for (let i = 0; i < SLOTS; i++) {
      this.slots.push({ body: 0, order: 0, placed: false, x: 0, y: 0, height: 1, radius: 14, headingX: 1, headingY: 0 });
    }
  }

  paid(effect: Paid) {
    const { stationReceipt, flightDeckPayment, postPayment } = effect;
    const family = stationReceipt?.link ?? flightDeckPayment?.card ?? postPayment?.card;
    const recipients = stationReceipt?.recipients ?? flightDeckPayment?.recipients ?? postPayment?.recipients;
    if (!family || !recipients) return;
    const points = stationReceipt?.points ?? flightDeckPayment?.points;
    for (let i = 0; i < recipients.length; i++) {
      const body = recipients[i];
      const slot = this.slots.find(s => s.family === family && s.body === body) ?? this.slots.find(s => !s.family)
        ?? this.slots.reduce((a, b) => a.order < b.order ? a : b);
      const point = points?.[i];
      slot.body = body;
      slot.family = family;
      slot.start = undefined;
      slot.order = ++this.order;
      slot.placed = !!point || i === 0;
      slot.x = point?.x ?? effect.x;
      slot.y = point?.y ?? effect.y;
      // A shove travels outward from the post. For directional rounds
      // the simulation already reports the fired (or banked) vector.
      slot.headingX = stationReceipt ? stationReceipt.endpoint.x - stationReceipt.origin.x : slot.x - effect.x;
      slot.headingY = stationReceipt ? stationReceipt.endpoint.y - stationReceipt.origin.y : slot.y - effect.y;
      slot.height = 1;
      slot.radius = 14;
    }
  }

  update(now: number | undefined, anchor: (id: number) => MarkAnchor | undefined,
    unit: number, camera: T.Camera, calm = false) {
    this.brush.begin(camera);
    for (const slot of this.slots) {
      if (!slot.family) continue;
      const first = slot.start === undefined;
      const age = now === undefined ? LIFE : now - (slot.start ??= now);
      if (age < 0 || age >= LIFE) {
        slot.family = undefined;
        continue;
      }
      // A lethal recipient retains the contact point. Never substitute the
      // next nearest body when a target dies during the animation.
      const live = anchor(slot.body);
      if (live) {
        if (first && slot.family === 'survey-post') {
          slot.headingX = live.x - slot.x;
          slot.headingY = live.y - slot.y;
        }
        slot.x = live.x;
        slot.y = live.y;
        slot.height = live.height;
        slot.radius = live.radius;
        slot.placed = true;
      }
      if (slot.placed) this.draw(slot, slot.family, age, unit, calm);
    }
    this.brush.finish();
  }

  private draw(slot: Slot, family: SettlementFamily, age: number, unit: number, calm: boolean) {
    const x = slot.x / unit, z = slot.y / unit, radius = Math.max(.39, slot.radius / unit);
    const height = Math.max(.42, slot.height);
    const tail = Math.min(1, (LIFE - age) / FADE);
    const t = calm ? .36 : age / LIFE;
    const alpha = tail * tail * (3 - 2 * tail) * (.93 - .52 * t);
    const seed = slot.body * 3.17 + slot.order;
    const dir = slot.headingX || slot.headingY ? Math.atan2(slot.headingY, slot.headingX) : seed;
    let ink: Ink, speed = 1, spread = 1, lift = .63;
    switch (family) {
      case 'switchyard': case 'loop-current': case 'ground-wire': {
        ink = STORM;
        const low = family === 'ground-wire';
        const flow = family === 'loop-current' ? 4.7 : 1.64;
        const shove = .9 + .55 * (1 - ease(t / .23));
        for (let i = 0; i < 3; i++) {
          const a = i * 2.4 + seed + flow * t;
          const reach = radius * shove;
          const rise = height * (low ? .18 : .86) * (1 - .5 * t);
          crackle(this.brush, x + Math.sin(a) * reach * .79, .09, z + Math.cos(a) * reach * .79,
            x + Math.sin(a + 1.5) * reach, .09 + rise, z + Math.cos(a + 1.5) * reach,
            (low ? .48 : .22) * radius, .19, .053, t, i * 1.3 + seed, alpha);
        }
        speed = low ? 1.32 : .85;
        lift = low ? .28 : .81;
        break;
      }
      case 'ice-stitch': case 'cold-crossing': case 'cold-storage': {
        ink = RIME;
        const stitch = family === 'ice-stitch', high = family === 'cold-storage';
        const snap = ease(t / .22), split = ease((t - .33) / .64);
        // Fractures start at the foot and cleave along the returning shot.
        // On the landing pad they flare out from the contact instead.
        for (let i = 0; i < 11; i++) {
          const h = hash1(seed + i), q = hash1(seed - i * 17);
          const a = stitch ? dir + (h - .5) * 2.2 : seed + i * 2.4 + h * .62;
          const dx = Math.cos(a), dz = Math.sin(a);
          const root = radius * (.39 + q * .62 + .19 * split);
          const span = (.21 + h * .51) * (.37 + snap - .69 * split);
          const y = DECK_Y_ARC, rise = span * (high ? 1.54 : .31 + .54 * q);
          const px = x + root * dx, pz = z + root * dz;
          const width = (.065 + .11 * q) * (1 - split * .41);
          this.brush.knot(px, y, pz, 0)
            .knot(px + dx * span * .24, y + rise * .29, pz + dz * span * .24, width)
            .knot(px + dx * span * .51 - dz * .06, y + rise * .54, pz + dz * span * .51 + dx * .06, width * .59)
            .knot(px + dx * span, y + rise, pz + dz * span, 0)
            .paint(ink, alpha);
        }
        speed = stitch ? 1.58 : .74;
        spread = stitch ? .29 : 1;
        break;
      }
      case 'pilot-light': case 'firebreak': case 'kiln-door': {
        ink = COAL;
        const kiln = family === 'kiln-door', pilot = family === 'pilot-light';
        const up = ease(t / .24) * (1 - .61 * t);
        for (let i = 0; i < 6; i++) {
          const a = seed + i * 2.4 + t * (kiln ? .55 : 1.15);
          const phase = a + t * (kiln ? 7 : 10.1);
          const heat = (.72 + .26 * Math.cos(phase)) * (kiln ? 1.32 : pilot ? 1 : .71);
          const r = radius * (.75 + hash1(seed + i) * .5);
          flame(this.brush, x + r * Math.cos(a), .09 + t * .23, z + r * Math.sin(a),
            .33 * Math.cos(dir), .33 * Math.sin(dir), heat * (.38 + up), .14 + heat * .067, phase, alpha);
        }
        speed = pilot ? .55 : .74;
        lift = kiln ? 1.54 : 1.03;
        break;
      }
      case 'bank-warrant': case 'rebound': case 'pile-driver': case 'survey-post':
      case 'return-round': case 'return-pad': {
        const returning = family === 'return-round' || family === 'return-pad';
        const vertical = family === 'return-pad' || family === 'pile-driver';
        ink = returning ? JADE : BRASS;
        speed = vertical ? .91 : family === 'bank-warrant' ? 1.82 : 1.29;
        spread = vertical ? 1 : .33;
        lift = vertical ? 1.04 : .47;
        const surge = ease(t / .4), drag = 1 - ease((t - .23) / .69);
        // Tapered slips peel off the far side of the impact. Rebound
        // bends across the flight vector while vertical slams kick up grit.
        for (let i = 0; i < 6; i++) {
          const yaw = dir + (hash1(i + seed) - .5) * (vertical ? 6.28 : 1.22);
          const dx = Math.cos(yaw), dz = Math.sin(yaw);
          const flank = (hash1(i + seed * 5) - .5) * radius * 1.32;
          const length = (.27 + .48 * hash1(seed + i * 8)) * (.51 + surge) * speed;
          const start = radius * .48 + length * .27 * surge;
          for (let j = 0; j <= 9; j++) {
            const u = j / 9;
            const travel = start + length * u * drag;
            const bow = flank * (.59 + (returning || family === 'rebound' ? .61 : .39) * Math.sin(u * Math.PI)
              + .094 * Math.sin(seed + i + t * 9 + 6 * u));
            const y = .095 + (vertical ? .1 : .27 * height) + lift * (vertical ? u * u : .18 * Math.sin(u * Math.PI));
            this.brush.knot(x + dx * travel - dz * bow, y, z + dz * travel + dx * bow,
              .078 * Math.sin(u * Math.PI) * (1.51 - u) * drag, .7 + u * .3);
          }
          this.brush.paint(ink, alpha * drag);
        }
        break;
      }
    }

    // Fragments peel away just after contact. Each has one ballistic flight
    // and fades before the landing. No recycled specks at the end of the hit.
    for (let i = 0; i < 16; i++) {
      const q = hash1(i + seed * 6), a = dir + (hash1(i - seed) - .5) * spread * Math.PI * 2;
      const life = (t - q * .12) / (.52 + hash1(seed + 11 * i) * .39);
      if (life <= 0 || life >= 1) continue;
      const reach = speed * (.53 + hash1(i + seed * 11) * .88);
      const dx = Math.cos(a), dz = Math.sin(a);
      const d = radius * .68 + life * reach;
      const peak = lift * (.39 + q * .77);
      const y = .076 + peak * 4 * life * (1 - life);
      this.brush.spark(ink, alpha * (1 - life * life), x + dx * d, y, z + dz * d,
        .15 * reach * dx, .28 * peak * (1 - 2 * life), .15 * reach * dz, .031 + q * .052);
    }
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.brush.dispose();
  }
}
