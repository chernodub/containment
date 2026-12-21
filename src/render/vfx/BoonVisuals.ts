import { ARC_STEP_SECONDS, type ElementalImpact, type FlightVisitor } from '../../game/roguelike/elementalImpact';
import { EvolutionArt } from './EvolutionArt';
import * as T from 'three';
import type { DepthGame, GameEffect } from '../../DepthGame';
import type { BoonEffect, BoonSiteVisitor } from '../../game/roguelike/ElementalRuntime';
import { FRAGMENTATION_MIN_DOT, statValue } from '../../game/roguelike/boonStats';
import { BOON_META, type DivisionId } from '../../game/roguelike/divisions';
import { STATION_LINK_TUNING } from '../../game/roguelike/stations';
import type { MutationId } from '../../game/roguelike/types';
import { authoredVariation as noise } from '../abilities/GraphicLanguage';
import { UNIT } from '../abilities/types';
import { BoonBatch, Cut } from './BoonBatch';
import { gunFlightLift } from '../motion/Tumble';

const ice = new T.Color(0x58caff),
  frost = new T.Color(0xbbf6ff);
const fire = new T.Color(0xff841b),
  gold = new T.Color(0xffce65);
const arc = new T.Color(0x9472ff),
  bolt = new T.Color(0xbeeaff);
const suit = new T.Color(0x49ffce),
  rose = new T.Color(0xff658a);
const colors: Record<BoonEffect, T.Color> = {
  frost: ice,
  arc,
  burn: fire,
  impact: gold,
  leech: rose,
  shield: suit,
  overload: gold,
  poison: new T.Color(0x87e592),
  charge: arc,
  blast: gold,
  combustion: fire,
  shatter: frost,
  field: ice,
};
const divisions: Record<DivisionId, T.Color> = { breacher: gold, cryo: ice, pyro: fire, arc, logistics: suit };
const lifetime: Record<BoonEffect, number> = {
  frost: 0.39,
  arc: 0.34,
  burn: 0.46,
  impact: 0.26,
  leech: 0.56,
  shield: 0.52,
  overload: 0.54,
  poison: 0.63,
  charge: 0.48,
  blast: 0.5,
  combustion: 0.62,
  shatter: 0.62,
  field: 0.36,
};
const tau = Math.PI * 2;
const fragmentHalfAngle = Math.acos(FRAGMENTATION_MIN_DOT);
const returnLength = statValue('return-stroke', 'length', 1) / UNIT;
const ventLength = statValue('flash-vent', 'tailLength', 1) / UNIT;
// The two station links that throw fire down a lane, with the width the native hit test used.
const jetWidth: Partial<Record<string, number>> = {
  firebreak: STATION_LINK_TUNING.firebreak['jet width'] / UNIT,
  'kiln-door': STATION_LINK_TUNING['kiln-door']['jet width'] / UNIT,
};
const jetLife = 0.95;
const ease = (t: number) => 1 - (1 - t) ** 3;
const fraction = (t: number) => t - Math.floor(t);

// Larger values survive a saturated frame. Use distinct slots for transient
// artwork and persistent sites, which always follow the simulation.
const enum Priority {
  Utility,
  Contact,
  Area,
  Protocol,
  Link,
}

class Burst {
  kind: BoonEffect = 'impact';
  x = 0;
  z = 0;
  u = 0;
  v = 0;
  radius = 0;
  seed = 0;
  age = 0;
  life = 0;
  rank = 0;
  linked = false;
  impact = false;
  lit = false;
  protocol?: GameEffect['protocol'];
  primary = ice;
  secondary = ice;
  angle = 0;
  singular = false;
  /** Width of a paid flame lane from (x, z) to (u, v), or 0 for every other burst. */
  jet = 0;
}

/** Fixed event slots, independent of bullet tracers. Reserve the paths of confirmed
 * links before spending any of the remaining vertices on airborne fragments. */
export class BoonVisuals {
  readonly batch: BoonBatch;
  readonly evolution:EvolutionArt;
  private readonly sparks = Array.from({ length: 6 }, () => ({ a: new T.Vector3(), b: new T.Vector3(), age: 1, seed: 0 }));
  private nextSpark = 0;
  private arcFlashes = 0;
  private readonly slots = Array.from({ length: 48 }, () => new Burst());
  private count = 0;
  private time = 0;
  private serial = 0;
  private low = false;
  private calm = false;
  private frustum?: T.Frustum;
  private readonly bounds = new T.Sphere();
  constructor(scene: T.Scene, empty: T.Texture, private readonly arcFlash: (x: number, z: number) => void) {
    this.batch = new BoonBatch(scene, empty);
    this.evolution=new EvolutionArt(this.batch);
  }

  get hasMotion(): boolean {
    return this.evolution.active || this.count > 0 || !this.batch.empty || this.sparks.some(spark => spark.age < .16);
  }

  /** Cosmetic muzzle and contact snaps cannot displace a paid arc. */
  spark(a: T.Vector3, b: T.Vector3) {
    const spark = this.sparks[this.nextSpark++ % this.sparks.length];
    spark.a.copy(a);
    spark.b.copy(b);
    spark.age = 0;
    spark.seed = this.nextSpark * 2.4;
  }
  private reserve(rank: number) {
    if (this.count < this.slots.length) return this.slots[this.count++];
    let index = -1,
      score = rank;
    for (let i = 0; i < this.count; i++) {
      const b = this.slots[i],
        value = b.rank - b.age / b.life;
      if (value < score) {
        index = i;
        score = value;
      }
    }
    return index < 0 ? undefined : this.slots[index];
  }
  /** One flame lane. Firebreak throws two, one each way across the dash. */
  private throwJet(from: { x: number; y: number }, u: number, v: number, width: number) {
    const b = this.reserve(Priority.Protocol);
    if (!b) return;
    b.kind = 'burn';
    b.rank = Priority.Protocol;
    b.impact = b.linked = b.singular = false;
    b.protocol = undefined;
    b.age = b.radius = 0;
    b.x = from.x / UNIT;
    b.z = from.y / UNIT;
    b.u = u / UNIT;
    b.v = v / UNIT;
    b.jet = width;
    b.seed = noise(++this.serial, b.x + b.z) * tau;
    b.primary = b.secondary = fire;
    b.life = jetLife;
  }
  private impactPaths(e: GameEffect, { element, hits, angle, burstOwner }: ElementalImpact) {
    const kind = element === 'ice' ? 'frost' : element === 'arc' ? 'arc' : 'burn';
    let x = e.x / UNIT, z = e.y / UNIT;
    // The paths come from accepted simulation hits. Only the leading light is delayed.
    for (let i = 0; i < hits.length; i++) {
      const b = this.reserve(Priority.Link);
      if (!b) break;
      b.lit = false;
      b.impact = b.linked = true;
      b.rank = Priority.Link;
      b.kind = kind;
      b.jet = b.radius = 0;
      b.x = x;
      b.z = z;
      b.u = hits[i].x / UNIT;
      b.v = hits[i].y / UNIT;
      b.primary = colors[kind];
      b.seed = noise(++this.serial, x + z) * tau;
      b.age = kind === 'arc' ? -i * ARC_STEP_SECONDS : 0;
      b.life = kind === 'arc' ? .35 : .46;
      if (kind === 'arc') { x = b.u; z = b.v; }
    }
    if (burstOwner) return;
    const b = this.reserve(Priority.Area);
    if (!b) return;
    b.impact = true;
    b.linked = false;
    b.rank = Priority.Area;
    b.kind = kind;
    b.jet = b.radius = b.age = 0;
    b.x = e.x / UNIT;
    b.z = e.y / UNIT;
    b.primary = colors[kind];
    b.seed = noise(++this.serial, x + z) * tau;
    b.angle = angle;
    b.life = .53;
  }

  event(e: GameEffect) {
    if (e.elementalImpact) { this.impactPaths(e, e.elementalImpact); return true; }
    if(e.signature){this.evolution.event(e);return true;}
    const receipt = e.stationReceipt,
      width = receipt && jetWidth[receipt.link];
    if (receipt && width) {
      const { origin, endpoint } = receipt;
      this.throwJet(origin, endpoint.x, endpoint.y, width);
      if (receipt.link === 'firebreak') this.throwJet(origin, 2 * origin.x - endpoint.x, 2 * origin.y - endpoint.y, width);
      return true;
    }
    const meta = e.type === 'protocol-trigger' && e.protocol ? BOON_META[e.protocol as MutationId] : undefined;
    const paid =
      e.type === 'card-paid' && e.card?.startsWith('boon:') ? BOON_META[e.card.slice(5) as MutationId] : undefined;
    // A notification alone is never a bullet impact. Core and amplifier hits
    // have native boon receipts; utility cards get a small rising glint.
    const utility = paid?.class === 'support' || paid?.class === 'augment';
    // Field receipts are ambiguous (ice or a mine). The live site snapshot
    // supplies the exact kind, extents and remaining arming time.
    if ((e.type !== 'boon' && !meta && !utility) || e.boon === 'field') return false;
    const kind = e.boon ?? 'impact',
      linked = e.targetX !== undefined && e.targetY !== undefined;
    const area = e.radius !== undefined || kind === 'shatter' || kind === 'combustion';
    const rank = linked
      ? Priority.Link
      : meta
        ? Priority.Protocol
        : area
          ? Priority.Area
          : utility
            ? Priority.Utility
            : Priority.Contact;
    const x = e.x / UNIT,
      z = e.y / UNIT;
    // The same pellet can shatter a frozen target and trigger Zero Kelvin.
    // Show the larger fracture once, leaving the Singular crown independent.
    if (rank <= Priority.Contact || kind === 'shatter') {
      for (let i = 0; i < this.count; i++) {
        const old = this.slots[i];
        if (old.kind === kind && old.rank === rank && old.age < 0.075 && Math.abs(old.x - x) + Math.abs(old.z - z) < 0.28) {
          if (kind === 'shatter') old.radius = Math.max(old.radius, (e.radius ?? 0) / UNIT);
          return false;
        }
      }
    }
    const b = this.reserve(rank);
    if (!b) return false;
    b.kind = kind;
    b.rank = rank;
    b.x = x;
    b.z = z;
    b.age = 0;
    b.impact = false;
    b.lit = false;
    b.linked = linked;
    b.radius = (e.radius ?? 0) / UNIT;
    b.u = (e.targetX ?? e.x) / UNIT;
    b.v = (e.targetY ?? e.y) / UNIT;
    b.seed = noise(++this.serial, x + z) * tau;
    b.angle = e.angle ?? b.seed;
    b.protocol = e.protocol;
    b.jet = 0;
    b.singular = meta?.class === 'singular';
    b.primary = meta ? divisions[meta.division] : paid ? divisions[paid.division] : colors[kind];
    b.secondary = meta?.partner ? divisions[meta.partner] : b.primary;
    b.life = meta
      ? b.singular
        ? 0.72
        : 0.49
      : utility
        ? 0.38
        : linked
          ? kind === 'impact'
            ? 0.19
            : 0.32
          : lifetime[kind];
    if (kind === 'shield' && e.durationMs) b.life = e.durationMs / 1000;
    return true;
  }
  private visible(x: number, z: number, r: number) {
    if (!this.frustum) return true;
    this.bounds.center.set(x, 0.7, z);
    this.bounds.radius = r + 1.3;
    return this.frustum.intersectsSphere(this.bounds);
  }
  update(
    dt: number,
    game: DepthGame | undefined,
    frustum: T.Frustum | undefined,
    low: boolean,
    calm: boolean,
    flash: number,
  ) {
    this.low = low;
    this.calm = calm;
    this.frustum = frustum;
    this.time += dt * (calm ? 0.22 : 1);
    this.batch.begin(low, flash * (calm ? 0.55 : 1));
    let links = 0;
    this.arcFlashes = 0;
    for (let i = this.count - 1; i >= 0; i--) {
      const b = this.slots[i];
      b.age += dt;
      if (b.age >= b.life) {
        this.slots[i] = this.slots[--this.count];
        this.slots[this.count] = b;
      } else if (b.linked) links++;
    }
    // Reserve room for persistent sites before bursts spend the shared batch.
    game?.forEachBoonSite(this.site);
    this.evolution.update(game,dt,this.time,low,calm);
    for (let i = 0; i < this.count; i++) {
      const b = this.slots[i];
      if (!b.linked) continue;
      links--;
      if (b.age < 0) continue;
      this.link(b, this.batch.remaining - links);
    }
    game?.forEachElementalFlight(this.flight);
    for (let rank = Priority.Protocol; rank >= Priority.Utility && !this.batch.full; rank--) {
      for (let i = this.count - 1; i >= 0 && !this.batch.full; i--) {
        const b = this.slots[i];
        if (b.rank !== rank) continue;
        if (b.jet) {
          this.jet(b);
          continue;
        }
        if (!this.visible(b.x, b.z, b.radius)) continue;
        if (b.impact) this.breakup(b);
        else if (rank === Priority.Protocol) this.protocol(b);
        else if (rank === Priority.Utility) this.restore(b, true);
        else this.burst(b);
      }
    }
    for (const spark of this.sparks) {
      if (spark.age >= 0.16) continue;
      spark.age += dt;
      const { a, b, seed } = spark,
        t = spark.age / 0.16;
      if (t < 1) this.lightning(a.x, a.z, b.x, b.z, seed, t, 1 - t, false, a.y, b.y, true);
    }
    this.batch.end();
  }

  private readonly flight: FlightVisitor = (element, at, angle, age, duration, speed) => {
    const x = at.x / UNIT, z = at.y / UNIT;
    if (this.batch.full || !this.visible(x, z, 2)) return;
    const q = this.batch, dx = Math.cos(angle), dz = Math.sin(angle), t = age / duration;
    const y = .68 + gunFlightLift(t, speed, this.calm);
    const length = Math.min(this.calm ? .55 : 2.4, speed * Math.min(age, 82) / 32000);
    const hue = element === 'ice' ? ice : element === 'fire' ? fire : arc;
    q.card(Cut.Glow, x, y, z, 1.14, 1.14, hue, .86);
    const count = this.low || this.calm ? 4 : 8;
    for (let i = 0; i < count; i++) {
      const k = i / count, w = (i % 2 ? 1 : -1) * (.44 - k * .19);
      const u = x - dx * length * k - dz * w, v = z - dz * length * k + dx * w;
      const h = y + .24 * Math.sin(i * 3.8 + this.time * 8);
      if (element === 'fire') q.card(Cut.Tongue, u, h, v, .34, .57, fire, 1 - k * .66, dx * .8, this.time * 14 + i);
      else if (element === 'ice') q.card(Cut.Splinter, u, h, v, .13, .32, ice, 1 - k * .56, i * 2.4);
      else q.line(u, h, v, u + dx * .48 + dz * w, y, v + dz * .48 - dx * w, .127, arc, 1 - k * .62);
    }
  };

  private breakup(b: Burst) {
    const { x, z, age, life, primary, seed, angle, kind } = b;
    const q = this.batch, t = age / life, fade = 1 - t * t, cold = kind === 'frost';
    q.card(Cut.Glow, x, .88, z, 2.1, 2.1, primary, Math.max(0, 1 - t * 2.6));
    if (cold) q.deck(Cut.Rime, x, z, 1.38 * ease(t), ice, .76 * fade, -1 - seed);
    const count = this.low ? 7 : 14;
    for (let i = 0; i < count && !q.full; i++) {
      const k = noise(seed, i), a = angle + (cold ? 2.7 * ((i + k) / count - .5) : i * 2.4);
      const dx = Math.cos(a), dz = Math.sin(a);
      const r = (.52 + k * 1.55) * ease(t) * (this.calm ? .48 : 1);
      const u = x + dx * r, v = z + dz * r;
      const h = .68 + (this.calm ? .3 : 1) * t * (2.1 + k * 3 - 4.1 * t);
      if (cold) q.card(Cut.Splinter, u, Math.max(.09, h), v, .08 + k * .08, .27 + k * .31, ice, fade, seed + i * 2.4 + (this.calm ? 0 : t * 4));
      else if (kind === 'burn') {
        if (i % 2) q.card(Cut.Tongue, u, .58 + t, v, .22 + k * .21, .4 + k * .48, fire, fade, -dx * .54, seed + i + t * 7);
        else q.line(u, .7 + t, v, u + dx * .28, 1 + t * 1.6, v + dz * .28, .072, gold, fade, 1);
      } else q.line(u - dx * .38, .77, v - dz * .38, u, Math.max(.18, h), v, .084, arc, fade, 1);
    }
  }

  private readonly site: BoonSiteVisitor = (kind, px, py, radius, ms, arming) => {
    const x = px / UNIT,
      z = py / UNIT,
      r = radius / UNIT;
    if (!this.visible(x, z, r)) return;
    const q = this.batch,
      seed = x * 3.1 + z * 2.7,
      phase = this.time * 3 + seed;
    const fade = Math.min(1, ms / 230);
    if (kind === 'ice' || kind === 'cinder') {
      const cold = kind === 'ice';
      q.deck(cold ? Cut.Rime : Cut.Cinder, x, z, r, cold ? ice : fire, cold ? fade : fade * 0.79, Math.abs(seed));
      const count = this.low ? 4 : 9;
      for (let i = 0; i < count; i++) {
        const run = i % 4;
        const a = cold ? seed + i * 2.4 : Math.abs(seed) + run * Math.PI / 2 + (noise(seed, i) - .5) * .68,
          s = r * (cold ? 0.23 + 0.6 * noise(seed, i) : .13 + .57 * noise(seed, run + 9) + .08 * Math.sin(i)),
          u = x + Math.cos(a) * s,
          v = z + Math.sin(a) * s;
        const pulse = 0.5 + 0.5 * Math.sin(phase + i * 3.6);
        if (cold) {
          q.card(
            Cut.Splinter,
            u,
            0.12,
            v,
            0.055,
            0.12 + pulse * 0.09,
            frost,
            fade * (0.37 + 0.45 * pulse),
            Math.sin(a) * 0.94,
          );
        } else {
          const h = (.17 + .29 * noise(seed, i + 4) + .15 * pulse) * Math.min(1, r);
          q.card(Cut.Tongue, u, h * .88, v, h * .56, h, fire, .86 * fade, .19 * Math.cos(a), phase * 1.6 + i);
          if (!this.low) {
            const t = fraction(phase * 0.27 + i * 0.42);
            q.card(Cut.Pearl, u + 0.16 * Math.sin(phase + i), 0.32 + 0.9 * t, v, 0.034, 0.057, gold, (1 - t) * fade);
          }
        }
      }
    } else if (kind === 'mine') {
      const active = arming <= 0;
      q.deck(Cut.Coil, x, z, r, active ? arc : gold, (active ? 0.87 : 0.42) * fade, 0);
      q.deck(Cut.Coil, x, z, 0.49, active ? bolt : gold, fade, Math.PI);
      q.card(Cut.Plate, x, 0.16, z, 0.3, 0.2, active ? arc : gold, fade);
      q.card(Cut.Glow, x, 0.24, z, 0.48, 0.32, active ? bolt : gold, fade * (0.7 + 0.26 * Math.cos(phase)));
    } else if (kind === 'orb') {
      const h = 0.82 + 0.08 * Math.sin(phase);
      q.deck(Cut.Glow, x, z, 1.3, arc, 0.6 * fade);
      q.card(Cut.Glow, x, h, z, 0.91, 0.91, arc, fade);
      q.card(Cut.Pearl, x, h, z, 0.32, 0.32, bolt, fade);
      for (let i = 0; i < 2; i++) q.card(Cut.Coil, x, h, z, 0.53, 0.27, arc, fade, phase * 0.44 + i * 1.75, phase);
    } else {
      q.card(Cut.Plate, x, 0.29, z, 0.23, 0.23, gold, 0.92, Math.PI / 4);
      q.card(
        Cut.Coil,
        x,
        0.29,
        z,
        0.33 + Math.min(ms, 900) * 0.0004,
        0.33 + Math.min(ms, 900) * 0.0004,
        gold,
        0.96,
        0,
        phase,
      );
    }
  };

  private link(b: Burst, budget: number) {
    const { x, z, u, v, kind, seed } = b,
      dx = u - x,
      dz = v - z,
      len = Math.hypot(dx, dz);
    if (len < 0.01 || !this.visible((x + u) * 0.5, (z + v) * 0.5, len * 0.5)) return;
    const t = b.age / b.life,
      fade = 1 - t * t,
      q = this.batch;
    // At saturation leave at least one unbroken segment per remaining link.
    // A fully branched bolt uses up to 13 segments, 12 joints, 8 fork segments and a tip.
    // Low keeps a single fork and a soft glow at its junction.
    const needed = kind === 'arc' ? (this.low ? 11 : 34) + (b.impact ? 2 : 0)
      : b.impact ? (this.low ? 7 : kind === 'burn' ? 21 : 16)
      : kind === 'frost' ? (this.low ? 7 : 15) : 3;
    if (budget < needed) {
      if (kind === 'arc') q.line(x, .82, z, u, .82, v, .16, arc, fade, .44 * Math.sin(seed), Cut.Discharge);
      else q.line(x, 0.82, z, u, 0.82, v, 0.09, b.primary, fade);
      return;
    }
    if (kind === 'arc') {
      // Each visible hop owns its ignition, including delayed chains.
      if (!b.lit) {
        b.lit = true;
        if (!this.low && this.arcFlashes++ < 2) this.arcFlash((x + u) * .5, (z + v) * .5);
      }
      this.lightning(x, z, u, v, seed, t, fade, false, .86, .86, false, b.impact);
      if (b.impact) {
        q.card(Cut.Glow, u, 1, v, 1.34, 1.34, arc, fade);
        q.card(Cut.Pearl, u, 1, v, .21, .21, bolt, fade);
      }
    } else if (b.impact) {
      // Split the shell into long, tumbling facets. Fire climbs in a rolling
      // crest with a hot leading edge, leaving embers behind each connection.
      const cold = kind === 'frost', n = Math.min(this.low ? 5 : 10, Math.ceil(len * 2.4) + 1);
      const front = this.calm ? 1 : ease(Math.min(1, t * 2.6));
      const endX = x + dx * front, endZ = z + dz * front;
      q.line(x, .92, z, endX, .88, endZ, cold ? .18 : .23, b.primary, fade * .88, 1);
      q.card(Cut.Glow, endX, .9, endZ, 1, 1, b.primary, fade);
      for (let i = 0; i < n; i++) {
        const f = (i + .5) / n, k = noise(seed, i);
        const side = (k - .5) * (.12 + (this.calm ? .24 : t * .96)) / len;
        const px = x + dx * f * front - dz * side, pz = z + dz * f * front + dx * side;
        const h = .84 + (cold ? t * (k * 2 - t * 2) : t * .64 + .14 * Math.sin(i * 2.1));
        if (cold) q.card(Cut.Splinter, px, h, pz, .06 + k * .06, .17 + k * .26, i % 2 ? ice : frost, fade,
          Math.atan2(-dx, -dz) + (k - .5) * (this.calm ? .6 : 1 + t * 6));
        else {
          const tilt = Math.max(-1, Math.min(1, -dx / len + (k - .5) * 1.4));
          q.card(Cut.Tongue, px, h, pz, .16 + k * .2, .24 + k * .47, fire, .86 * fade, tilt, seed + i + t * 9);
          if (!this.low && i % 2) q.line(px, h + .14, pz, px - tilt * .16, h + .27 + k * .26, pz, .052, gold, fade);
        }
        if (!this.low && i % 3 === 0) q.card(Cut.Pearl, px, h + .42, pz, .045, .088, cold ? frost : gold, fade);
      }
    } else {
      const cold = kind === 'frost',
        c = cold ? ice : gold;
      q.line(x, 0.82, z, u, 0.82, v, cold ? 0.115 : 0.064, c, fade);
      const front = ease(t),
        tail = front * 0.78;
      q.line(
        x + dx * tail,
        0.82,
        z + dz * tail,
        x + dx * front,
        0.82,
        z + dz * front,
        cold ? 0.22 : 0.12,
        cold ? frost : gold,
        fade,
        1,
      );
      if (cold) {
        const n = Math.min(this.low ? 4 : 12, Math.ceil(len * 2));
        for (let i = 0; i < n; i++) {
          const k = (i + 0.5) / n,
            w = ((i % 2 ? 1 : -1) * (0.055 + t * 0.36)) / len;
          q.card(
            Cut.Splinter,
            x + dx * k - dz * w,
            0.82 + 0.14 * Math.sin(i),
            z + dz * k + dx * w,
            0.047,
            0.17,
            ice,
            fade,
            i * 2.4 + seed,
          );
        }
      }
    }
    q.card(Cut.Glow, u, 0.86, v, 0.7, 0.7, b.primary, fade);
  }

  private lightning(
    x: number,
    z: number,
    u: number,
    v: number,
    seed: number,
    t: number,
    fade: number,
    radial: boolean,
    source = 0.86,
    end = 0.86,
    small = false,
    charged = false,
  ) {
    const dx = u - x,
      dz = v - z,
      len = Math.hypot(dx, dz),
      q = this.batch;
    if (len < 0.001) return;
    const n = small ? 5 : radial ? (this.low ? 4 : 7) : Math.min(this.low ? 7 : 13, Math.ceil(len * 2) + 3);
    const amp = Math.min(.46, len * .14) * (this.calm ? .6 : 1);
    const pulse = this.calm ? .86 : .88 + .12 * Math.cos(16 * t + seed);
    const width = small ? .076 : radial ? .164 : charged ? .24 : .189;
    const brightness = fade * pulse;
    let a = x,
      h = source,
      c = z;
    for (let i = 1; i <= n; i++) {
      const jitter = noise(seed, i) * 2 - 1;
      const k = i === n ? 1 : (i + .23 * jitter) / n;
      const arch = 4 * k * (1 - k);
      const shift = amp * arch * (jitter + .31 * Math.sin(seed + i * 9 + t * (this.calm ? 0 : 13)));
      const b = x + dx * k - (dz * shift) / len,
        d = z + dz * k + (dx * shift) / len;
      const y = source + (end - source) * k + arch * amp * .52 + shift * .38 - (radial ? .68 * k : 0);
      // The leading pulse moves along the confirmed link without shifting its endpoints.
      const leader = this.calm ? 0 : Math.max(0, 1 - Math.abs(k - t * 3.8) * 3.2);
      const radius = width * (1 - (radial ? .66 : .24) * k) * (1 + leader * .19);
      q.line(a, h, c, b, y, d, radius, arc, brightness * (.9 + leader * .32), -.34 * jitter, Cut.Discharge);
      if (!small && !this.low && i < n && i % 2 === 1) {
        q.card(Cut.Glow, b, y, d, radius * 2.2, radius * 2.2, arc, brightness * (.52 + leader * .32));
      }
      if (!small && !radial && i < n && (this.low ? i === Math.floor(n * .5) : i % 3 === 2)) {
        if (this.low) q.card(Cut.Glow, b, y, d, 1.15, 1.15, arc, brightness * .7);
        const f = (jitter > 0 ? 1 : -1) * (.66 + .52 * Math.abs(jitter)) * amp / len;
        const ex = b - dz * f + dx * .047, ez = d + dx * f + dz * .047;
        q.line(b, y, d, ex, y + .12, ez, .079, arc, brightness * .72, jitter * .58, Cut.Discharge);
        q.line(ex, y + .12, ez, ex - dz * f * .42 + dx * .093, y + .04, ez + dx * f * .42 + dz * .093,
          .046, bolt, brightness * .46, -jitter * .52, Cut.Discharge);
      }
      a = b;
      h = y;
      c = d;
    }
  }

  private restore(b: Burst, small = false) {
    const { x, z, primary: c, kind } = b,
      q = this.batch,
      t = b.age / b.life;
    const fade = 1 - t * t;
    if (kind === 'shield') {
      // The centre of the suit is protected by the readability mask. Lock a
      // pair of segmented pauldrons just outside it, with a glint up each edge.
      const rise = this.calm ? 0.8 : ease(t);
      for (let side = -1; side <= 1; side += 2) {
        const u = x + side * (1.66 - 0.28 * rise);
        const h = 0.65 + 0.63 * rise;
        q.card(Cut.Glow, u, h, z, 0.53, 0.95, c, fade * 0.55);
        for (let i = -1; i <= 1; i++) {
          const wing = Math.abs(i);
          q.card(
            Cut.Plate,
            u - side * wing * 0.14,
            h + i * 0.41,
            z,
            wing ? 0.14 : 0.21,
            wing ? 0.19 : 0.27,
            c,
            fade * (1 - 0.24 * wing),
            side * i * 0.49,
          );
        }
        const edge = u + side * 0.2;
        q.line(edge, h - 0.32, z, edge, h + 0.26, z, 0.064, bolt, fade, 1);
      }
      return;
    }
    const inward = kind === 'leech',
      radius = small ? 1.16 : inward ? 1.12 - 0.85 * ease(t) : 1.13 + 0.31 * t;
    const n = small ? 3 : this.low ? 5 : 8;
    for (let i = 0; i < n; i++) {
      const angle = (i * tau) / n + b.seed + t * (this.calm ? 0 : 0.62);
      const u = x + Math.cos(angle) * radius,
        v = z + Math.sin(angle) * radius;
      const y = 0.19 + ease(t) * (small ? 0.7 : 1.04) + 0.14 * Math.sin(angle * 3);
      q.card(
        small || inward ? Cut.Pearl : Cut.Plate,
        u,
        y,
        v,
        small ? 0.057 : 0.124,
        small ? 0.09 : 0.21,
        c,
        fade * 0.89,
        Math.sin(angle) * 0.26,
      );
      if (!this.low) q.line(u, y - 0.38, v, u, y, v, 0.048, c, fade * 0.66, 1);
    }
  }

  /** Fire thrown down a lane: the deck scorches, then tongues stand up behind the running front. */
  private jet(b: Burst) {
    const { x, z, u, v, seed, jet: width } = b,
      dx = u - x,
      dz = v - z,
      len = Math.hypot(dx, dz);
    if (len < 0.01 || !this.visible((x + u) * 0.5, (z + v) * 0.5, len * 0.5 + width)) return;
    const q = this.batch,
      calm = this.calm,
      ux = dx / len,
      uz = dz / len,
      fade = Math.min(1, (b.life - b.age) / 0.45);
    // The front crosses the lane in about a sixth of a second. Calm motion shows the whole lane at once.
    const front = calm ? 1.2 : 1.2 * ease(Math.min(1, b.age / 0.2));
    const lit = (k: number) => Math.min(1, Math.max(0, (front - k) * 7));
    // Scorched deck the width of the hit, narrow at the throat. A negative phase leaves the plates without a rim.
    const plates = Math.max(3, Math.round((len / width) * (this.low ? 1.6 : 2.6)));
    for (let i = 0; i < plates; i++) {
      const k = (i + 0.5) / plates,
        r = width * (0.3 + 0.24 * Math.min(1, k * 2.4));
      q.deck(Cut.Cinder, x + dx * k, z + dz * k, r, fire, 0.82 * fade * lit(k), -1 - seed - i * 1.7);
      if (!this.low) q.deck(Cut.Glow, x + dx * k, z + dz * k, r * 1.25, fire, 0.34 * fade * lit(k));
    }
    // A hot spine shows the direction during the throw, then goes.
    const spine = Math.max(0, 1 - b.age / 0.32);
    if (spine > 0 && !calm) {
      const tip = Math.min(1, front),
        tail = tip * 0.25;
      q.line(x + dx * tail, 0.3, z + dz * tail, x + dx * tip, 0.42, z + dz * tip, 0.34, gold, spine, 1);
    }
    const n = this.low ? 9 : 24;
    for (let i = 0; i < n; i++) {
      const j = noise(seed, i),
        k = (i + 0.4 + 0.5 * j) / n,
        on = lit(k);
      if (on <= 0) continue;
      // Golden-ratio steps fill the width evenly without a ruled row.
      const side = (fraction(i * 0.618 + seed) - 0.5) * width * 0.8 * Math.min(1, 0.35 + k * 1.8);
      const px = x + dx * k - uz * side,
        pz = z + dz * k + ux * side;
      const beat = calm ? 1 : 0.88 + 0.16 * Math.sin(b.age * 21 + i * 2.1);
      const flare = calm ? 1 : 1 + 0.5 * Math.max(0, 1 - Math.abs(front - k) * 5);
      const h = (0.52 + 0.46 * noise(seed + 7, i)) * beat * flare * on * (0.4 + 0.6 * fade);
      q.card(Cut.Tongue, px, h * 0.82, pz, h * 0.56, h, i % 4 ? fire : gold, fade, -ux * 0.42, seed + i * 1.3 + (calm ? 0 : b.age * 9));
      if (!this.low && i % 2 === 0) {
        const rise = fraction(j + b.age * (calm ? 0.2 : 1.5));
        q.card(Cut.Pearl, px + 0.12 * Math.sin(i + b.age * 5), 0.4 + 1.5 * rise, pz, 0.045, 0.075, gold, (1 - rise) * fade * on);
      }
    }
  }

  private protocol(b: Burst) {
    const q = this.batch,
      { x, z, primary, secondary, singular } = b,
      t = b.age / b.life;
    const dx = Math.cos(b.angle),
      dz = Math.sin(b.angle),
      fade = 1 - t * t;
    if (
      b.protocol === 'icebreaker' ||
      b.protocol === 'backdraft' ||
      b.protocol === 'body-check' ||
      b.protocol === 'jumper-cable'
    ) {
      // These contacts happen inside the marine's priority mask. Split the
      // wake across the travel axis, leaving the collision itself clear.
      const progress = this.calm ? 0.44 : ease(t);
      const punch = b.protocol === 'body-check';
      const count = this.low ? 2 : 3;
      for (let side = -1; side <= 1; side += 2) {
        for (let i = 0; i < count; i++) {
          const k = i / (count - 1);
          const lateral = side * (1.16 + 0.44 * k + progress * (punch ? 0.25 : 0.95));
          const forward = 0.54 - 1.21 * k + progress * (punch ? 1.75 : -0.5);
          const u = x + dx * forward - dz * lateral,
            v = z + dz * forward + dx * lateral;
          const h = 0.83 + 0.43 * Math.sin(t * Math.PI) - k * 0.28;
          const length = (punch ? 1.36 : 0.81) * (1 - 0.54 * k);
          const ax = u - dx * length + dz * side * 0.35,
            az = v - dz * length - dx * side * 0.35;
          if (primary === arc) {
            this.lightning(ax, az, u, v, b.seed + i, t, fade, false, 0.44, h, true);
            q.card(Cut.Pearl, u, h, v, 0.095, 0.095, bolt, fade);
          } else {
            q.line(ax, 0.44, az, u, h, v, punch ? 0.15 : 0.088, i === 1 ? secondary : primary, fade, 1);
            const cut = punch ? Cut.Plate : primary === ice ? Cut.Splinter : Cut.Tongue;
            q.card(
              cut,
              u,
              h,
              v,
              primary === fire ? 0.28 : 0.115,
              punch ? 0.18 : 0.49 - 0.22 * k,
              primary,
              fade,
              -dx * 0.98 + side * dz * 0.73,
              b.seed + i + t * 5,
            );
          }
        }
      }
      return;
    }
    if (b.protocol === 'return-stroke') {
      this.lightning(x, z, x + dx * returnLength, z + dz * returnLength, b.seed, t, fade, false);
      const p = returnLength * ease(t);
      q.line(x + dx * p * 0.65, 0.86, z + dz * p * 0.65, x + dx * p, 0.86, z + dz * p, 0.19, bolt, fade, 1);
      return;
    }
    if (b.protocol === 'deck-vise') {
      // Opposed, inward-moving wedges, aligned with the two settled victims.
      for (let i = 0; i < 6; i++) {
        const side = i % 2 ? 1 : -1,
          offset = (Math.floor(i / 2) - 1) * 0.34;
        const r = side * (0.46 + (this.calm ? 0.72 : 1.75) * (1 - ease(t)));
        const u = x + dx * r - dz * offset,
          v = z + dz * r + dx * offset;
        q.line(u + dx * side * 0.84, 0.51, v + dz * side * 0.84, u, 0.51, v, 0.14, gold, fade, 1);
        q.card(Cut.Plate, u, 0.51, v, 0.17, 0.24, i < 2 ? suit : gold, fade);
      }
      return;
    }
    if (b.protocol === 'flash-vent') {
      const n = this.low ? 5 : 10;
      for (let i = 0; i < n; i++) {
        const s = (i + 1) / n,
          dist = ventLength * s,
          heat = fade * ease(Math.min(1, (t * 5) / s));
        q.card(
          Cut.Tongue,
          x + dx * dist,
          0.47,
          z + dz * dist,
          0.29,
          0.69 - 0.27 * s,
          fire,
          heat,
          -dx * 0.89,
          b.seed + i + t * 6,
        );
      }
      return;
    }
    if (b.protocol === 'firestorm') {
      const rise = (this.calm ? 1.06 : 1.74) * ease(Math.min(1, t * 4)) * (1 - 0.65 * t);
      for (let i = -1; i <= 1; i++)
        q.card(
          Cut.Tongue,
          x + i * 0.38,
          rise,
          z,
          0.55,
          rise * (i ? 0.84 : 1.38),
          i ? fire : gold,
          fade,
          -i * 0.25,
          b.seed + i * 2 + t * 9,
        );
      return;
    }
    if (b.protocol === 'storm-network') {
      // A travelling current wraps the source. Real links still own the endpoints.
      const n = this.low ? 10 : 18,
        r = 1.36 * (0.7 + 0.3 * ease(t));
      for (let i = 0; i < n; i++) {
        const a = b.angle + (i * tau) / n,
          tangent = a + tau / n,
          h = 0.76 + 0.54 * Math.sin(a * 3 + t * (this.calm ? 0 : 5));
        const y = 0.76 + 0.54 * Math.sin(tangent * 3 + t * (this.calm ? 0 : 5));
        q.line(
          x + r * Math.cos(a),
          h,
          z + r * Math.sin(a),
          x + r * Math.cos(tangent),
          y,
          z + r * Math.sin(tangent),
          0.078,
          arc,
          fade,
        );
        if (i % 3 === 0) q.card(Cut.Pearl, x + r * Math.cos(a), h, z + r * Math.sin(a), 0.108, 0.108, bolt, fade);
      }
      return;
    }
    const n = singular ? (this.low ? 6 : 10) : this.low ? 4 : 6;
    const reach = (singular ? 1.95 : 1.28) * (this.calm ? 0.72 : 1);
    // Cross-links braid the two Division colours. Singulars throw a crown of
    // longer, upright blades, leaving the enemy silhouette open in the middle.
    for (let i = 0; i < n; i++) {
      const k = i % 2 ? -1 : 1,
        c = k < 0 ? primary : secondary;
      const a = b.angle + (tau * i) / n + k * ease(t) * (this.calm ? 0.09 : 0.52);
      const closing = b.protocol === 'demolition-protocol' || b.protocol === 'cold-circuit';
      const dx = Math.cos(a),
        dz = Math.sin(a),
        s = reach * (0.32 + 0.68 * (closing ? 1 - ease(t) : ease(t)));
      const u = x + dx * s,
        v = z + dz * s,
        h = 0.16 + Math.sin(Math.PI * t) * (singular ? 1.2 : 0.68);
      q.line(u - 0.32 * dx + 0.21 * k * dz, h * 0.52, v - 0.32 * dz - 0.21 * k * dx, u, h, v, 0.11, c, 1 - t);
      q.card(
        c === ice ? Cut.Splinter : c === fire ? Cut.Tongue : Cut.Plate,
        u,
        h,
        v,
        0.089,
        singular ? 0.36 : 0.2,
        c,
        1 - t * t,
        -dx * 0.8,
        b.seed + t * 5,
      );
    }
  }

  private burst(b: Burst) {
    const q = this.batch,
      { x, z, kind, seed, primary: c, radius: r } = b,
      t = b.age / b.life;
    const fade = 1 - t * t,
      travel = this.calm ? 0.58 : 1;
    if (kind === 'shield' || kind === 'leech' || (kind === 'overload' && !r)) {
      if (kind === 'shield' && r) q.deck(Cut.Coil, x, z, r, c, fade, 0);
      this.restore(b);
      return;
    }
    if (kind === 'charge') {
      const h = 0.7 + 0.38 * ease(t);
      q.card(Cut.Coil, x, h, z, 0.48, 0.48, c, fade, 0, t * (this.calm ? 0 : 3));
      q.card(Cut.Glow, x, h, z, 0.72, 0.72, c, fade);
      return;
    }
    const cold = kind === 'frost' || kind === 'shatter',
      hot = kind === 'burn' || kind === 'combustion';
    const big = kind === 'shatter' || kind === 'blast' || kind === 'overload' || (r > 0 && kind !== 'burn');
    const reach = r || (big ? 1.95 : 1.04);
    const h = big ? 0.51 : 0.83;
    const hotBeat = Math.max(0, 1 - t * 3);
    const light = big ? 1.68 : 0.78;
    q.card(Cut.Glow, x, h, z, light, light, c, 0.85 * hotBeat);
    if (kind === 'arc' && r) {
      const n = this.low ? 5 : 8;
      for (let i = 0; i < n; i++) {
        const variation = noise(seed, i);
        const a = seed + (i * tau + variation * 1.55) / n,
          s = r * (.58 + .42 * variation);
        this.lightning(x, z, x + Math.cos(a) * s, z + Math.sin(a) * s, seed + i, t, fade, true);
      }
      q.card(Cut.Pearl, x, 0.86, z, 0.31 * fade, 0.31 * fade, bolt, fade);
      return;
    }
    if (big && kind !== 'poison') {
      const front = reach * (0.32 + 0.68 * ease(Math.min(1, t * 1.72)));
      if (cold) q.deck(Cut.Rime, x, z, front, ice, 0.83 * fade, -1 - seed);
      else if (kind !== 'impact') q.deck(Cut.Shock, x, z, front, c, Math.max(0, 1 - t * 1.6), seed);
      if (!this.low && kind !== 'impact') q.deck(Cut.Glow, x, z, reach, c, 0.23 * fade);
    }
    const count = big ? (this.low ? 9 : 19) : this.low ? 4 : 7;
    for (let i = 0; i < count && !q.full; i++) {
      const k = noise(seed, i),
        j = noise(seed + 19, i),
        a =
          kind === 'impact' && r > 0
            ? b.angle + ((2 * (i + j)) / count - 1) * fragmentHalfAngle
            : i * 2.39996 + seed + 0.55 * k;
      const dx = Math.cos(a),
        dz = Math.sin(a);
      const life = Math.min(1, t * (1 + 0.58 * j)),
        alpha = 1 - life * life;
      if (alpha <= 0) continue;
      const s = (0.42 + 0.58 * k) * reach * ease(life) * travel;
      const u = x + dx * s,
        v = z + dz * s;
      const y = Math.max(0.08, h + travel * (life * (1.9 + 3 * j) - life * life * 4.8));
      if (cold) {
        const length = (big ? 0.18 : 0.12) + k * (big ? 0.34 : 0.17);
        q.card(
          Cut.Splinter,
          u,
          y,
          v,
          length * (0.22 + 0.21 * j),
          length * (1 - life * 0.45),
          i % 3 ? ice : frost,
          alpha,
          -dx * 1.52 + life * travel * (j - 0.5) * 5,
        );
        if (big && i % 3 === 0) q.line(u - dx * 0.43, y - 0.04, v - dz * 0.43, u, y, v, 0.052, frost, alpha * 0.65, 1);
      } else if (hot && i % 2 === 0) {
        const size = (0.32 + 0.44 * j) * (big ? 1.23 : 0.68) * (0.45 + 0.65 * Math.sin(life * Math.PI));
        q.card(
          Cut.Tongue,
          x + dx * s * 0.56,
          h * 0.45 + size + life * travel * 0.62,
          z + dz * s * 0.56,
          size * 0.58,
          size,
          fire,
          alpha,
          -dx * 0.47,
          seed + i + life * travel * 6,
        );
      } else if (kind === 'poison') {
        const size = 0.06 + j * 0.15;
        q.card(Cut.Pearl, u, y, v, size, size, c, alpha);
        q.card(Cut.Glow, u, y, v, size * 3, size * 3, c, alpha * 0.54);
      } else {
        const length = Math.min(s, (0.31 + k * 0.83) * (1 - life) * travel);
        const hue = kind === 'arc' ? bolt : gold;
        q.line(u - dx * length, y - (0.46 - life) * length, v - dz * length, u, y, v, 0.05 + j * 0.051, hue, alpha, 1);
        if (i % 3 === 0) q.card(Cut.Glow, u, y, v, 0.14, 0.14, hue, alpha);
        if (!this.low && big && i % 2 === 0)
          q.card(Cut.Splinter, u, y + 0.085, v, 0.036, 0.087, hue, alpha, seed + i + t * 4);
      }
    }
  }
  clear() {
    for (const spark of this.sparks) spark.age = 1;
    this.nextSpark = 0;
    this.count = 0;
    this.serial = 0;
    this.time = 0;
    this.evolution.clear();
    this.batch.clear();
  }
  dispose() {
    this.batch.dispose();
  }
}
