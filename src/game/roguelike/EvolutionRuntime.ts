import type { CombatSystem, ProjectileRequest } from '../combat/CombatSystem';
import type { MutationTarget as Target } from './MutationRuntime';
import type { Point } from './types';
import type { LegendId } from './legends';
import { FORM_EFFECT } from './boonStats';
import { CARD_BY_FORM, type WeaponCardId } from './weaponCards';
import { evolutions } from './evolutions';
import type { BoonVisualMeta } from './boonMeta';

export type Signature =
  | 'well'
  | 'collapse'
  | 'orbit'
  | 'icicle'
  | 'wave'
  | 'sun'
  | 'twister'
  | 'meteor'
  | 'phoenix'
  | 'echo'
  | 'fracture'
  | 'wire'
  | 'pulse'
  | 'turret'
  | 'thunder'
  | 'rail'
  | 'drive'
  | 'fuse'
  | 'fire'
  | 'crack'
  | 'halo'
  | 'debt'
  | 'paid'
  | 'vault'
  | 'steam'
  | 'circuit-anchor';
export type SignatureSink = (
  kind: Signature,
  at: Point,
  radius: number,
  durationMs: number,
  end?: Point,
  meta?: BoonVisualMeta,
) => void;
type Status = 'freeze' | 'burn' | 'shock' | 'chill';
type DamageCard = LegendId | WeaponCardId;
type Host = {
  combat: CombatSystem;
  player: () => Point;
  targets: () => readonly Target[];
  visible: (a: Point, b: Point) => boolean;
  strike: (t: Target, amount: number, card?: DamageCard, diagKey?: string) => void;
  launch: (t: Target, x: number, y: number, corpse: boolean) => void;
  status: (t: Target, status: Status, amount: number, producer?: WeaponCardId) => void;
  breakIce: (t: Target) => void;
  chilled: (id: number) => boolean;
  frozen: (id: number) => boolean;
  burning: (id: number) => boolean;
  fx: SignatureSink;
};
type Hunter = { x: number; y: number; until: number; next: number; sun: boolean };
type Timer = { at: number; run: () => void };
type Mark = { id: number; until: number };
export type Volley = { contact?: Target; hits?: Set<number> };
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const copy = (p: Point) => ({ x: p.x, y: p.y });
const offset = (p: Point, a: number, d: number) => ({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d });
const angle = (from: Point, to: Point) => Math.atan2(to.y - from.y, to.x - from.x);

/** Room-local actions. All contacts resolve against live bodies and cover,
 * even when a timer was set by a body that has since died. */
export class EvolutionRuntime {
  private now = 0;
  private timers: Timer[] = [];
  private locks = new Map<string, number>();
  private hunters: Hunter[] = [];
  private nodes: Mark[] = [];
  private last?: Target;
  private linkUntil = 0;
  private lastStep?: { x: number; y: number };
  private readonly steering: Target[] = [];
  private readonly orbit = { x: 0, y: 0 };
  private readonly flight = { x: 0, y: 0 };
  private travel = 0;
  private kills = 0;
  private shards = 0;
  private impacts = 0;
  private haloHits = 0;
  private streak?: { id: number; hits: number; until: number };
  private primedFuses = new Set<{ target: Target; until: number; card?: WeaponCardId }>();
  private echoTimes: number[] = [];
  private double?: Point & { until: number; angle: number };
  get reflection() {
    return this.double && this.now < this.double.until ? this.double : undefined;
  }
  private sentry?: Point & { until: number; next: number; aimAngle: number; lastFiredAt: number };
  get thunderheadCharge(): number {
    return this.has('thunderhead') ? (this.thunderPrimed ? 1 : Math.min(1, this.travel / 260)) : 0;
  }
  private sentryMark?: { id: number; until: number };
  private lastShotTarget?: number;
  private dashCount = 0;
  private thunderPrimed = false;
  private weights?: { until: number; hit: Set<number>[] };
  private bird?: { x: number; y: number; direction: number; until: number; hit: Set<number>; returning: boolean };
  constructor(private h: Host) {}
  reset() {
    this.now = this.travel = this.linkUntil = this.kills = this.shards = this.impacts = this.haloHits = this.dashCount = 0;
    this.timers.length = this.hunters.length = this.nodes.length = this.echoTimes.length = 0;
    this.steering.length = 0;
    this.locks.clear();
    this.primedFuses.clear();
    this.thunderPrimed = false;
    this.last = this.lastStep = this.streak = this.double = this.sentry = this.sentryMark = this.lastShotTarget = this.weights = this.bird = undefined;
  }
  ghostMarked(id: number): boolean {
    return !!this.sentryMark && this.sentryMark.id === id && this.sentryMark.until > this.now;
  }
  steam(at: Point, radius: number, durationMs: number) {
    this.h.fx('steam', at, radius, durationMs);
  }
  pruneInfiniteHistory() {
    for (const [k, until] of this.locks) if (until <= this.now) this.locks.delete(k);
  }
  fireWhirlFlareAt(at: Point) {
    const whirl = this.hunters.find(h => !h.sun && distance(h, at) <= 120);
    if (!whirl || !this.ready('whirl-flare', 800)) return;
    this.blast(whirl, 120, 34, 'fire', 'burn', undefined, 0, 'reaction:fire-whirl', { id: 'fire-whirl', tier: 3 });
  }
  checkHunterSegment(from: Point, to: Point, dash = false) {
    if (!this.hunters.length) return;
    const dx = to.x - from.x, dy = to.y - from.y, lenSq = dx * dx + dy * dy;
    const distToSeg = (p: Point) => {
      if (!lenSq) return distance(p, from);
      const u = Math.max(0, Math.min(1, ((p.x - from.x) * dx + (p.y - from.y) * dy) / lenSq));
      return Math.hypot(p.x - (from.x + dx * u), p.y - (from.y + dy * u));
    };
    for (const h of this.hunters) {
      if (h.until <= this.now) continue;
      if (h.sun && distToSeg(h) <= 75) {
        if (this.ready('sun-flare', 600)) {
          h.until = this.now + 4000;
          this.blast(h, 150, 65, 'fire', 'burn', 'second-sun', 0, undefined, { id: 'second-sun', tier: 4 });
        }
      } else if (!h.sun && dash && distToSeg(h) <= 92) {
        if (this.ready('whirl-flare', 800)) {
          this.blast(h, 120, 34, 'fire', 'burn', undefined, 0, 'reaction:fire-whirl', { id: 'fire-whirl', tier: 3 });
        }
      }
    }
  }
  private get kit() {
    return evolutions(this.h.combat.build);
  }
  get breacherCount() {
    return this.kit.counts.breacher;
  }
  private has(id: LegendId) {
    return this.h.combat.hasMutation(id);
  }
  private ready(key: string, ms: number) {
    if ((this.locks.get(key) ?? 0) > this.now) return false;
    this.locks.set(key, this.now + ms);
    return true;
  }
  private later(ms: number, run: () => void) {
    if (this.timers.length < 64) this.timers.push({ at: this.now + ms, run });
  }
  private near(
    p: Point,
    r: number,
    limit: number,
    accept?: (t: Target) => boolean,
    found: Target[] = [],
    exclude?: Set<number>,
  ) {
    // Fields only steer towards one or two bodies. Reject distant candidates
    // before ray checks and keep the small ordered prefix the action needs.
    found.length = 0;
    if (!limit) return found;
    for (const t of this.h.targets()) {
      if (t.health <= 0 || t.arrivalProtected || exclude?.has(t.id)) continue;
      const d = (t.x - p.x) ** 2 + (t.y - p.y) ** 2;
      if (d > (r + t.radius) ** 2 || (accept && !accept(t))) continue;
      let index = found.length;
      while (index > 0) {
        const prev = found[index - 1],
          prevD = (prev.x - p.x) ** 2 + (prev.y - p.y) ** 2;
        if (prevD < d || (prevD === d && prev.id < t.id)) break;
        index--;
      }
      if (index === limit || !this.h.visible(p, t)) continue;
      for (let j = Math.min(found.length, limit - 1); j > index; j--) found[j] = found[j - 1];
      found[index] = t;
    }
    return found;
  }
  private push(t: Target, a: number, speed: number, corpse = false) {
    this.h.launch(t, Math.cos(a) * speed, Math.sin(a) * speed, corpse);
  }
  private blast(
    p: Point,
    r: number,
    amount: number,
    kind: Signature,
    status?: Status,
    card?: DamageCard,
    shove = 0,
    diagKey?: string,
    meta?: BoonVisualMeta,
    producer?: WeaponCardId,
  ) {
    this.h.fx(kind, p, r, 440, undefined, meta);
    for (const t of this.near(p, r, 6)) {
      if (shove) this.push(t, angle(p, t), shove);
      if (status) this.h.status(t, status, status === 'shock' ? 180 : 1, producer);
      this.h.strike(t, amount, card, diagKey);
    }
  }
  private chain(p: Point, first: Target, count: number, source: 'thunderhead' | 'arc-cryo' | 'arc-pyro') {
    const ice = source === 'arc-cryo',
      card = source === 'thunderhead' ? source : undefined,
      diagKey = source === 'thunderhead' ? undefined : `fusion:${source}`;
    const hit = new Set<number>();
    let t: Target | undefined = first;
    while (t && hit.size < count) {
      hit.add(t.id);
      const isSeed = hit.size === 1;
      if (p !== t) this.h.fx(ice ? 'icicle' : 'pulse', p, 0, 290, t, ice ? { id: 'arc-cryo', tier: 3 } : source === 'arc-pyro' ? { id: 'arc-pyro', tier: 3 } : { id: 'thunderhead', tier: 3, stacks: Math.max(0, hit.size - 1) });
      if (source === 'arc-pyro') {
        this.h.status(t, 'burn', 1);
        this.h.fx('fuse', t, 34, 260, undefined, { id: 'arc-pyro', tier: 3 });
      }
      if (ice) {
        if (isSeed) this.h.status(t, 'freeze', 550);
        else {
          this.h.status(t, 'shock', 200);
          this.h.status(t, 'chill', 1);
        }
      } else {
        this.h.status(t, 'shock', source === 'thunderhead' ? 280 : 200);
      }
      this.h.strike(t, card ? 42 : 18, card, diagKey);
      p = t;
      t = this.near(p, 160, 1, v => !hit.has(v.id))[0];
    }
  }
  private gravity(p: Point, black: boolean, card?: WeaponCardId, boosted = false) {
    if (!black && !this.ready('gravity-well', 1200)) return;
    const r = black ? 172 : 135,
      wait = black ? 800 : 380;
    const wellMeta: BoonVisualMeta = { id: black ? 'black-hole' : (card ?? 'weapon-gravity'), tier: black ? 3 : 2 };
    const collapseMeta: BoonVisualMeta = { id: black ? 'black-hole' : (card ?? 'weapon-gravity'), tier: black ? 4 : 2 };
    this.h.fx('well', p, r, wait, undefined, wellMeta);
    const pull = () => {
      for (const t of this.near(p, r, 6)) {
        const d = distance(p, t);
        if (d > 15) this.push(t, angle(t, p), Math.min(800, (d - 10) * 5));
      }
    };
    pull();
    if (black) this.later(400, pull);
    this.later(wait, () =>
      this.blast(p, r, black ? (boosted ? 115 : 78) : FORM_EFFECT.Gravity.base, 'collapse', undefined, black ? 'black-hole' : card, black ? 520 : 780, undefined, collapseMeta),
    );
  }
  private line(
    p: Point,
    a: number,
    reach: number,
    width: number,
    damage: number,
    kind: 'icicle' | 'rail' | 'drive',
    exclude?: number,
    card?: WeaponCardId,
    diagKey?: string,
    meta?: BoonVisualMeta,
    producer?: WeaponCardId,
  ) {
    let d = reach;
    if (!this.h.visible(p, offset(p, a, d))) {
      let lo = 0;
      for (let i = 0; i < 8; i++) {
        const mid = (lo + d) / 2;
        if (this.h.visible(p, offset(p, a, mid))) lo = mid;
        else d = mid;
      }
      d = lo;
    }
    this.h.fx(kind, p, width, 310, offset(p, a, d), meta);
    const dx = Math.cos(a),
      dy = Math.sin(a);
    for (const t of this.near(p, d, 5, v => {
      const x = v.x - p.x,
        y = v.y - p.y;
      return v.id !== exclude && x * dx + y * dy >= 0 && Math.abs(x * dy - y * dx) <= width + v.radius;
    })) {
      if (kind === 'icicle') this.h.status(t, 'chill', 2, producer);
      else {
        if (kind === 'rail') this.h.status(t, 'shock', 240);
        this.push(t, a, 520);
      }
      this.h.strike(t, damage, card, diagKey);
    }
  }
  detonateFuse(target: Target, early = true) {
    for (const primed of this.primedFuses) {
      if (primed.target.id !== target.id || primed.until <= this.now) continue;
      this.primedFuses.delete(primed);
      this.blast(target, early ? 105 : 80, early ? 36 : FORM_EFFECT.Fuse.base, 'fire', 'burn', primed.card, 0, undefined, { id: 'weapon-fuse', tier: 2 }, CARD_BY_FORM.Fuse);
      return true;
    }
    return false;
  }
  directHit(t: Target, swapped = false) {
    if (t.arrivalProtected) return;
    this.lastShotTarget = t.id;
    if (swapped) this.detonateFuse(t, true);
    if (this.has('second-sun') && ++this.impacts % 2 === 0) this.h.status(t, 'burn', 1);
    if (this.thunderPrimed && this.has('thunderhead') && this.ready('hunt', 180)) {
      this.thunderPrimed = false;
      this.travel = 0;
      this.h.fx('thunder', t, 54, 440, undefined, { id: 'thunderhead', tier: 3 });
      this.chain(t, t, 3, 'thunderhead');
    }
    if (this.nodes.length) this.conduct(t);
  }
  impact(t: Target, shot: ProjectileRequest, volley: Volley) {
    if (t.arrivalProtected) return;
    if (!shot.form && !this.thunderPrimed && !this.nodes.length && !this.has('second-sun')) return;
    const hits = (volley.hits ??= new Set<number>());
    if (hits.has(t.id)) return;
    hits.add(t.id);
    const first = hits.size === 1;
    const prior = volley.contact;
    volley.contact = t;
    this.directHit(t);
    if (!shot.form) return;
    const producer = CARD_BY_FORM[shot.form];
    const card = this.h.combat.build.autoEvolutions ? undefined : producer;
    const effect = FORM_EFFECT[shot.form].base;
    switch (shot.form) {
      case 'Rime':
        if (shot.precision) {
          this.h.status(t, 'freeze', 1050, producer);
          this.h.fx('wave', t, 50, 280, undefined, { id: 'weapon-rime', tier: 2 });
          for (const v of this.near(t, 145, 3, v => v.id !== t.id)) {
            this.h.fx('icicle', t, 0, 245, v, { id: 'weapon-rime', tier: 2 });
            const bonus = this.h.chilled(v.id) ? 8 : 0;
            this.h.status(v, 'chill', 2, producer);
            this.h.strike(v, effect + bonus, card);
          }
        }
        break;
      case 'Flare':
        if (this.h.burning(t.id) && this.ready(`flare:${t.id}`, 350)) this.blast(t, 92, effect, 'fire', 'burn', card, 0, undefined, { id: 'weapon-flare', tier: 2 }, producer);
        else if (!this.h.burning(t.id)) {
          this.h.status(t, 'burn', 1, producer);
          this.h.fx('fuse', t, 38, 280, undefined, { id: 'weapon-flare', tier: 2 });
        }
        break;
      case 'Circuit':
      case 'Fork': {
        const rifle = shot.form === 'Circuit';
        const prev = rifle ? (this.linkUntil > this.now ? this.last : undefined) : prior;
        if (rifle) {
          this.last = t;
          this.linkUntil = this.now + 1600;
        }
        const anchor = prev && (this.h.targets().find(v => v.id === prev.id) ?? prev);
        if (!anchor || anchor.id === t.id || distance(anchor, t) > 340 || !this.h.visible(anchor, t)) break;
        if (rifle && !this.ready('circuit', 350)) break;
        this.h.fx('pulse', anchor, 0, 325, t, { id: rifle ? 'weapon-circuit' : 'weapon-fork', tier: 2 });
        const a = angle(anchor, t),
          dx = Math.cos(a),
          dy = Math.sin(a),
          reach = distance(anchor, t);
        for (const v of this.near(anchor, reach, 5, v => {
          const x = v.x - anchor.x,
            y = v.y - anchor.y;
          return x * dx + y * dy >= 0 && x * dx + y * dy <= reach + 0.01 && Math.abs(x * dy - y * dx) <= v.radius + 12;
        })) {
          this.h.status(v, 'shock', 130, producer);
          this.h.strike(v, effect, card);
        }
        break;
      }
      case 'Sleet':
        if (!first) break;
        if (!this.streak || this.streak.id !== t.id || this.streak.until < this.now)
          this.streak = { id: t.id, hits: 0, until: this.now + 1000 };
        if (++this.streak.hits === 3) {
          this.streak = undefined;
          if (this.ready(`sleet-freeze:${t.id}`, 1200)) this.h.status(t, 'freeze', 600, producer);
          this.h.strike(t, 18, card);
          for (const side of [-1, 0, 1]) this.line(t, shot.angle + side * 0.48, 190, 16, effect, 'icicle', t.id, card, undefined, { id: 'weapon-sleet', tier: 2 }, producer);
        }
        break;
      case 'Fuse':
        if (first && shot.charged) {
          const fuse = { target: t, until: this.now + 550, card };
          this.primedFuses.add(fuse);
          this.h.fx('fuse', t, 80, 550, undefined, { id: 'weapon-fuse', tier: 2 });
        }
        break;
      case 'Driver':
        if (shot.charged) {
          this.push(t, shot.angle, 680);
          if (first) this.line(t, shot.angle, 215, 26, effect, 'drive', t.id, card, undefined, { id: card ?? 'weapon-driver', tier: 2 });
        }
        break;
      case 'Gravity':
        if (first) this.gravity(t, false, card);
        break;
      case 'Hail':
        if (this.h.chilled(t.id)) {
          const alreadyFrozen = this.h.frozen(t.id);
          if (!alreadyFrozen && this.ready(`hail-freeze:${t.id}`, 1800)) this.h.status(t, 'freeze', effect, producer);
          this.h.strike(t, alreadyFrozen ? 24 : 14, card);
        } else this.h.status(t, 'chill', 2, producer);
        this.h.fx('icicle', offset(t, shot.angle, -52), 0, 235, t, { id: 'weapon-hail', tier: 2 });
        break;
      case 'Prism':
        if (first) for (const side of [-1, 1]) this.line(t, shot.angle + side * 0.52, 210, 13, effect, 'icicle', t.id, card, undefined, { id: 'weapon-prism', stacks: side === -1 ? 1 : 2, tier: 2 }, producer);
        break;
      case 'Halo':
        if (++this.haloHits % 3 === 0)
          for (let i = 0; i < 2; i++) this.later(250 * i, () => this.blast(this.h.player(), 145, effect, 'halo', 'shock', card, 0, undefined, { id: 'weapon-halo', tier: 2, stacks: i + 1 }, producer));
        break;
    }
  }
  rocket(point: Point, shot: ProjectileRequest) {
    const p = copy(point),
      fire = shot.form === 'Daybreak';
    if (shot.form !== 'Daybreak' && shot.form !== 'Quake') return;
    const producer = CARD_BY_FORM[shot.form];
    const card = this.h.combat.build.autoEvolutions ? undefined : producer;
    const damage = FORM_EFFECT[shot.form].base;
    const radius = fire ? 120 : 115;
    for (let i = 0; i < 3; i++) {
      let target = offset(p, shot.angle + (fire ? (i * 2 * Math.PI) / 3 : 0), fire ? 70 : 55 * (i + 1));
      if (!this.h.visible(p, target)) {
        target = fire ? p : offset(p, shot.angle, 27.5 * (i + 1));
        if (!fire && !this.h.visible(p, target)) target = p;
      }
      if (fire) this.h.fx('meteor', target, radius, 180 + i * 110, undefined, { id: 'weapon-daybreak', tier: 2, stacks: i });
      this.later((fire ? 180 : 90) + i * (fire ? 110 : 95), () =>
        this.blast(
          target,
          radius,
          damage,
          fire ? 'fire' : 'crack',
          fire ? 'burn' : undefined,
          card,
          fire ? 0 : 450,
          undefined,
          fire ? { id: 'weapon-daybreak', tier: 2, stacks: i } : { id: 'weapon-quake', tier: 2, stacks: i + 1 },
          producer,
        ),
      );
    }
  }
  dash(point: Point, start: Point) {
    const stepDist = distance(point, start);
    if (stepDist < 20) return;
    this.dashCount++;
    if (this.has('thunderhead') && !this.thunderPrimed) {
      // Dashes count 2x: update() already added stepDist via player position delta, add one more stepDist here.
      this.travel = Math.min(260, this.travel + stepDist);
      if (this.travel >= 260) this.thunderPrimed = true;
    }
    const p = copy(point),
      from = copy(start),
      a = angle(start, p);
    if (this.has('wrecking-ball')) this.weights = { until: this.now + 3000, hit: [new Set(), new Set()] };
    const pair = this.kit.fusion;
    if (!pair || !this.ready('fusion', 1450)) return;
    switch (pair) {
      case 'arc-cryo':
      case 'arc-pyro': {
        const ice = pair === 'arc-cryo',
          [seed] = this.near(p, 175, 1);
        if (!seed) return;
        if (!ice) this.blast(seed, 96, 16, 'fire', 'burn', undefined, 0, 'fusion:arc-pyro', { id: 'arc-pyro', tier: 3 });
        this.chain(p, seed, 4, pair);
        break;
      }
      case 'arc-breacher': {
        const aimTarget = this.near(p, 360, 1)[0];
        this.line(p, aimTarget ? angle(p, aimTarget) : a, 360, 44, 56, 'rail', undefined, undefined, 'fusion:arc-breacher', { id: 'arc-breacher', tier: 3 });
        break;
      }
      case 'breacher-cryo':
        this.h.fx('wave', p, 130, 300, undefined, { id: 'breacher-cryo', tier: 3 });
        for (const t of this.near(p, 130, 4)) {
          this.h.status(t, 'freeze', 600);
          this.push(t, a, 620);
          this.h.fx('drive', t, 0, 250, offset(t, a, 70), { id: 'breacher-cryo', tier: 3 });
          this.h.strike(t, 24, undefined, 'fusion:breacher-cryo');
        }
        break;
      case 'breacher-pyro':
        this.h.fx('well', from, 150, 480, p, { id: 'breacher-pyro', tier: 3 });
        for (const t of this.near(from, 150, 5)) this.push(t, angle(t, from), Math.min(720, distance(t, from) * 4.5));
        this.later(480, () => this.blast(from, 120, 46, 'fire', 'burn', undefined, 0, 'fusion:breacher-pyro', { id: 'breacher-pyro', tier: 3 }));
        break;
      case 'cryo-pyro':
        this.h.fx('wave', p, 165, 240, undefined, { id: 'cryo-pyro', level: 1, tier: 3 });
        for (const t of this.near(p, 165, 6)) {
          this.h.status(t, 'chill', 2);
          this.h.strike(t, 22, undefined, 'fusion:cryo-pyro');
        }
        this.later(240, () => this.blast(p, 165, 52, 'steam', 'burn', undefined, 0, 'fusion:cryo-pyro', { id: 'cryo-pyro', level: 2, tier: 3 }));
        break;
    }
  }
  shatter(p: Point) {
    const cryo = this.kit.counts.cryo;
    if (cryo < 3 || !this.ready('wave', 2400)) return;
    const r = cryo >= 5 ? 192 : 140,
      level = cryo >= 5 ? 5 : 3,
      tier: 3 | 4 = cryo >= 5 ? 4 : 3,
      hit = new Set<number>();
    this.h.fx('wave', p, r, 480, undefined, { id: 'ice-age', level, tier });
    for (let i = 1; i <= 6; i++)
      this.later(i * 80, () => {
        for (const t of this.near(p, (r * i) / 6, 6 - hit.size, t => !hit.has(t.id))) {
          hit.add(t.id);
          this.h.status(t, 'freeze', 750);
          this.h.strike(t, 15, undefined, 'reaction:ice-age');
        }
      });
    if (cryo >= 5)
      this.later(720, () => {
        this.h.fx('fracture', p, r, 480, undefined, { id: 'ice-age', level: 5, tier: 4 });
        for (const t of this.near(p, r, 6)) {
          this.h.strike(t, 30, undefined, 'reaction:ice-age');
          this.h.breakIce(t);
        }
      });
  }
  ignite(t: Target) {
    const level = this.kit.counts.pyro;
    if (level < 3 || (this.locks.get('whirl') ?? 0) > this.now) return;
    const [other] = this.near(t, 200, 1, v => v.id !== t.id && this.h.burning(v.id));
    if (!other || !this.ready('whirl', 4200)) return;
    this.hunters.push({ ...copy(t), until: this.now + 3200, next: this.now, sun: false });
    if (level >= 5) {
      this.hunters.push({ ...copy(other), until: this.now + 3200, next: this.now, sun: false });
    }
  }
  shock(t: Target) {
    if (this.kit.counts.arc < 3 || !this.ready('nodes', 500)) return;
    this.wire(this.near(t, 215, 4));
  }
  private wire(targets: Target[]) {
    for (const v of targets) {
      const held = this.nodes.find(n => n.id === v.id);
      if (held) held.until = this.now + 3500;
      else this.nodes.push({ id: v.id, until: this.now + 3500 });
    }
    if (this.nodes.length > 6) this.nodes.splice(0, this.nodes.length - 6);
  }
  private conduct(t: Target) {
    if (!this.nodes.some(n => n.id === t.id) || !this.ready('conduct', 650)) return;
    const members = this.nodes.map(n => n.id);
    const relays = this.near(t, 360, 5, v => v.id !== t.id && members.includes(v.id));
    const hiveLevel = this.kit.counts.arc >= 5 ? 5 : 3;
    const hiveTier: 3 | 4 = hiveLevel >= 5 ? 4 : 3;
    for (const v of relays) {
      this.h.fx('pulse', t, 0, 280, v, { id: 'hive-mind', level: hiveLevel, tier: hiveTier });
      this.h.strike(v, 14, undefined, 'reaction:hive-mind');
    }
    if (this.kit.counts.arc >= 5) {
      for (const relay of relays) {
        const [fresh] = this.near(relay, 215, 1, v => !members.includes(v.id));
        if (!fresh) continue;
        this.wire([fresh]);
        this.h.fx('pulse', relay, 0, 320, fresh, { id: 'hive-mind-recruit', level: 5, tier: 4 });
        this.h.strike(fresh, 14, undefined, 'reaction:hive-mind');
        break;
      }
    }
  }
  kill(t: Target, direct: boolean, kineticKill = false) {
    const boosted = kineticKill || distance(this.h.player(), t) < 160;
    if (this.has('black-hole') && ++this.kills % 4 === 0) this.later(1, () => this.gravity(t, true, undefined, boosted));
    if (this.has('frost-vault')) this.shards = Math.min(8, this.shards + 1);
    if (this.h.chilled(t.id)) this.shatter(t);
    if (this.h.burning(t.id)) this.fireWhirlFlareAt(t);
    if (this.has('second-sun') && this.h.burning(t.id)) {
      const sun = this.hunters.find(h => h.sun);
      if (sun) sun.until = this.now + 4000;
      else this.hunters.push({ ...copy(t), until: this.now + 4000, next: this.now, sun: true });
    }
    if (direct && this.kit.counts.breacher >= 3) {
      const a = angle(this.h.player(), t);
      const stampLvl = this.kit.counts.breacher >= 5 ? 5 : 3;
      this.push(t, a, 930, true);
      this.h.fx('drive', offset(t, a, -64), 0, 280, t, { id: 'stampede', level: stampLvl, tier: stampLvl >= 5 ? 4 : 3 });
    }
  }
  body(t: Target, a: number, speed: number, corpse: boolean) {
    const level = this.kit.counts.breacher;
    if (!corpse || speed < 140 || level < 3) return;
    const stampLvl = level >= 5 ? 5 : 3;
    this.h.fx('drive', offset(t, a, -78), 0, 265, t, { id: 'stampede', level: stampLvl, tier: stampLvl >= 5 ? 4 : 3 });
    if (level >= 5) {
      if (t.resistant || t.immovable) this.h.status(t, 'shock', 400); // stagger fallback handled below
      else this.push(t, a, Math.min(speed, 640));
    }
    this.h.strike(t, Math.min(36, speed * 0.06), undefined, 'reaction:stampede');
    return level >= 5;
  }
  reload() {
    const salvo = this.shards;
    for (let i = 0; i < salvo; i++)
      this.later(1 + i * 100, () => {
        const p = this.h.player(),
          [t] = this.near(p, 450, 1);
        if (!t) return;
        this.h.fx('icicle', p, 0, 250, t, { id: 'frost-vault', stacks: salvo, tier: 3 });
        if (this.h.chilled(t.id)) this.h.status(t, 'freeze', 900);
        else this.h.status(t, 'chill', 2);
        this.h.strike(t, 44, 'frost-vault');
      });
    this.shards = 0;
  }
  swap() {
    if (this.has('ghost-gun') && this.ready('ghost-deploy', 3200)) {
      this.sentry = { ...copy(this.h.player()), until: this.now + 3500, next: this.now + 200, aimAngle: 0, lastFiredAt: -1000 };
    }
  }
  empty(direction: number, early = false) {
    if (!this.has('phoenix')) return;
    if (early && !this.ready('phoenix-early', 2800)) return;
    this.bird = { ...copy(this.h.player()), direction, until: this.now + 2000, hit: new Set(), returning: false };
  }
  mirror(at: Point, damage: number) {
    if (!this.has('mirror-self') || damage <= 0) return;
    this.echoTimes = this.echoTimes.filter(t => t > this.now);
    if (this.echoTimes.length >= 8) return;
    this.echoTimes.push(this.now + 1000);
    const p = copy(at),
      player = this.h.player(),
      castPos = copy(player),
      castDashes = this.dashCount;
    if (!this.double || this.double.until <= this.now) {
      const a = angle(player, p);
      const site =
        [1, -1]
          .map(side => offset(player, a + side * 1.82, 58))
          .find(v => this.h.visible(player, v) && this.h.visible(v, p)) ?? player;
      this.double = { ...copy(site), until: this.now + 720, angle: angle(site, p) };
      this.h.fx('echo', site, 28, 720, undefined, { id: 'mirror-self', tier: 3 });
    }
    const origin = this.h.visible(this.double, p) ? this.double : copy(player);
    this.later(500, () => {
      const [v] = this.near(p, 145, 1, t => this.h.visible(origin, t));
      if (!v) return;
      const triangulated = distance(this.h.player(), castPos) >= 75 || this.dashCount > castDashes;
      const echoDmg = Math.min(140, damage * (triangulated ? 0.75 : 0.5));
      this.h.fx('pulse', origin, 0, 280, v, { id: 'mirror-self', tier: 3, stacks: triangulated ? 1 : 0 });
      this.h.status(v, 'shock', 160);
      this.h.strike(v, echoDmg, 'mirror-self');
    });
  }
  meteorBarrage(count: number, spend?: () => boolean) {
    for (let i = 0; i < count; i++)
      this.later(i * 250, () => {
        const pack = this.near(this.h.player(), 500, 6);
        if (!pack.length) return;
        // The meter stays full until a warning has a target. Room reset drops pending timers.
        if (spend && !spend()) return;
        spend = undefined;
        const p = copy(pack[i % pack.length]);
        this.h.fx('meteor', p, 125, 240, undefined, { id: 'red-giant', tier: 3, stacks: count });
        this.later(240, () => this.blast(p, 125, 85, 'fire', 'burn', 'red-giant', 0, undefined, { id: 'red-giant', tier: 3, stacks: count }));
      });
  }
  redGiantTactical() {
    if (!this.has('red-giant') || !this.ready('red-giant-tac', 4000)) return;
    const count = this.h.combat.snapshot.health <= 75 || this.h.combat.snapshot.armor <= 15 ? 3 : 2;
    this.meteorBarrage(count);
  }
  overdrive() {
    if (!this.has('red-giant')) return;
    const count = this.h.combat.snapshot.health <= 75 || this.h.combat.snapshot.armor <= 15 ? 10 : 6;
    this.meteorBarrage(count);
  }
  private weight(p: Point, i: number) {
    const a = this.now * 0.006 + i * Math.PI;
    this.orbit.x = p.x + Math.cos(a) * 86;
    this.orbit.y = p.y + Math.sin(a) * 86;
    return this.orbit;
  }
  private fly(ms: number, p: Point) {
    const b = this.bird!;
    const step = ms * 0.72;
    const dest = this.flight;
    dest.x = b.x + Math.cos(b.direction) * step;
    dest.y = b.y + Math.sin(b.direction) * step;
    if (!b.returning && (b.until - this.now <= 1300 || !this.h.visible(b, dest))) {
      b.returning = true;
      b.hit.clear();
    }
    const a = b.returning ? angle(b, p) : b.direction;
    if (b.returning) {
      const travel = Math.min(step, distance(b, p));
      dest.x = b.x + Math.cos(a) * travel;
      dest.y = b.y + Math.sin(a) * travel;
    }
    if (this.now >= b.until || (!b.returning && !this.h.visible(b, dest))) {
      this.bird = undefined;
      return;
    }
    b.x = dest.x;
    b.y = dest.y;
    b.direction = a;
    for (const t of this.near(b, 56, 4, undefined, this.steering, b.hit)) {
      b.hit.add(t.id);
      this.h.status(t, 'burn', 1);
      this.h.strike(t, b.returning ? 96 : 78, 'phoenix');
    }
    if (b.returning && distance(b, p) < 5) {
      this.bird = undefined;
      this.blast(p, 95, 65, 'fire', 'burn', 'phoenix', 0, undefined, { id: 'phoenix', tier: 4 });
    }
  }
  update(ms: number) {
    this.now += ms;
    // The general timer queue is capped. Every planted charge owns its expiry.
    for (const fuse of this.primedFuses) {
      if (fuse.until > this.now) break;
      this.primedFuses.delete(fuse);
      this.blast(fuse.target, 80, FORM_EFFECT.Fuse.base, 'fire', 'burn', fuse.card, 0, undefined, { id: 'weapon-fuse', tier: 2 }, CARD_BY_FORM.Fuse);
    }
    // A timer can schedule another action, never recursively resolve it this tick.
    if (this.timers.some(t => t.at <= this.now)) {
      const due = this.timers.filter(t => t.at <= this.now);
      this.timers = this.timers.filter(t => t.at > this.now);
      for (const timer of due) timer.run();
    }
    const p = this.h.player();
    if (this.has('thunderhead') && !this.thunderPrimed) {
      if (this.lastStep) this.travel = Math.min(260, this.travel + Math.min(distance(this.lastStep, p), ms * 2));
      if (!this.lastStep) this.lastStep = copy(p);
      else {
        this.lastStep.x = p.x;
        this.lastStep.y = p.y;
      }
      if (this.travel >= 260) this.thunderPrimed = true;
    } else if (this.has('thunderhead')) {
      if (!this.lastStep) this.lastStep = copy(p);
      else { this.lastStep.x = p.x; this.lastStep.y = p.y; }
    }
    if (this.bird) this.fly(ms, p);
    if (this.weights) {
      if (this.now >= this.weights.until) this.weights = undefined;
      else
        this.weights.hit.forEach((hits, i) => {
          const w = this.weight(p, i);
          if (!this.h.visible(p, w)) return;
          for (const v of this.near(w, 22, 3, undefined, this.steering, hits)) {
            hits.add(v.id);
            this.push(v, angle(p, v), 620);
            this.h.fx('drive', w, 0, 285, v, { id: 'wrecking-ball', tier: 3 });
            this.h.strike(v, 44, 'wrecking-ball');
          }
        });
    }
    if (this.sentry) {
      const s = this.sentry;
      if (s.until <= this.now) this.sentry = undefined;
      else if (s.next <= this.now) {
        s.next += 450;
        const preferred = this.lastShotTarget !== undefined ? this.near(s, 360, 1, t => t.id === this.lastShotTarget)[0] : undefined;
        const v = preferred ?? this.near(s, 360, 1)[0];
        if (v) {
          s.aimAngle = angle(s, v);
          s.lastFiredAt = this.now;
          this.h.fx('pulse', s, 0, 230, v, { id: 'ghost-gun', tier: 3 });
          this.h.status(v, 'shock', 200);
          this.sentryMark = { id: v.id, until: this.now + 1500 };
          this.h.strike(v, 20, 'ghost-gun');
        }
      }
    }
    for (let i = this.hunters.length - 1; i >= 0; i--) {
      const h = this.hunters[i];
      if (h.until <= this.now) {
        this.hunters.splice(i, 1);
        continue;
      }
      // Twin funnels favour separate prey while both are within reach.
      const pack = this.near(h, 420, 2, undefined, this.steering);
      const prey = !h.sun && i > 0 && !this.hunters[i - 1].sun && pack[1] ? pack[1] : pack[0];
      if (prey) {
        const d = distance(h, prey);
        if (d > 1) {
          const step = Math.min(1, (ms * (h.sun ? 0.24 : 0.23)) / d);
          h.x += (prey.x - h.x) * step;
          h.y += (prey.y - h.y) * step;
        }
      }
      if (h.next > this.now) continue;
      h.next += 400;
      for (const v of this.near(h, h.sun ? 75 : 82, 4)) {
        this.h.status(v, 'burn', 1);
        this.h.strike(v, h.sun ? 16 : 11, h.sun ? 'second-sun' : undefined, h.sun ? undefined : 'reaction:fire-whirl');
      }
    }
    if (this.nodes.length) {
      const live = this.h.targets();
      for (let i = this.nodes.length - 1; i >= 0; i--) {
        const node = this.nodes[i];
        if (node.until <= this.now || !live.some(t => t.id === node.id && t.health > 0)) this.nodes.splice(i, 1);
      }
    }
  }
  /** Persistent art samples live positions. No damage depends on rendering. */
  visit(draw: SignatureSink) {
    const player = this.h.player();
    const twisters = this.hunters.filter(h => !h.sun);
    const whirlLevel = this.kit.counts.pyro >= 5 ? 5 : 3;
    const whirlTier: 3 | 4 = whirlLevel >= 5 ? 4 : 3;
    for (const h of this.hunters) {
      if (h.sun) draw('sun', h, 75, h.until - this.now, undefined, { id: 'second-sun', tier: 3 });
      else {
        const partner = twisters.length >= 2 && h === twisters[1] ? twisters[0] : undefined;
        draw('twister', h, 82, h.until - this.now, partner, { id: 'fire-whirl', level: whirlLevel, tier: whirlTier });
      }
    }
    if (this.weights)
      for (let i = 0; i < 2; i++) {
        const w = this.weight(player, i);
        if (this.h.visible(player, w)) draw('orbit', player, 22, this.weights.until - this.now, w);
      }
    if (this.sentry) {
      const aimEnd = offset(this.sentry, this.sentry.aimAngle, 48);
      const firing = this.now - this.sentry.lastFiredAt < 180 ? 1 : 0;
      draw('turret', this.sentry, 28, this.sentry.until - this.now, aimEnd, { id: 'ghost-gun', tier: 3, stacks: firing });
    }
    if (this.last && this.linkUntil > this.now) {
      const liveAnchor = this.h.targets().find(t => t.id === this.last!.id && t.health > 0);
      const anchor = liveAnchor ?? this.last;
      if ((this.locks.get('circuit') ?? 0) <= this.now) {
        const next = this.h.targets().find(t => t.id !== anchor.id && t.health > 0 && distance(anchor, t) <= 340 && this.h.visible(anchor, t));
        if (next) draw('circuit-anchor', next, 14, this.linkUntil - this.now, undefined, { id: 'weapon-circuit', tier: 1 });
      }
      if (liveAnchor) draw('circuit-anchor', liveAnchor, 24, this.linkUntil - this.now, undefined, { id: 'weapon-circuit', tier: 2 });
    }
    if (this.bird)
      draw('phoenix', this.bird, 56, this.bird.until - this.now, offset(this.bird, this.bird.direction, -45), { id: 'phoenix', tier: 3, stacks: this.bird.returning ? 1 : 0 });
    if (this.shards > 0)
      draw('vault', player, this.shards, 1000, undefined, { id: 'frost-vault', stacks: this.shards, tier: 3 });
    if (!this.nodes.length) return;
    const live = this.h.targets();
    const arcLevel = this.kit.counts.arc >= 5 ? 5 : 3;
    const arcTier: 3 | 4 = arcLevel >= 5 ? 4 : 3;
    const webMeta: BoonVisualMeta = { id: 'hive-mind', level: arcLevel, tier: arcTier };
    const wired: { v: Target; left: number }[] = [];
    for (const node of this.nodes) {
      const v = live.find(t => t.id === node.id && t.health > 0);
      if (v) wired.push({ v, left: node.until - this.now });
    }
    if (!wired.length) return;
    // Closed geometric neural web (Panel 03): perimeter polygon + up to 2 cross-diagonals, strictly capped <= 8 edges.
    let edges = 0;
    const n = wired.length;
    for (let i = 0; i < n; i++) {
      const curr = wired[i];
      const next = n >= 2 ? wired[(i + 1) % n] : undefined;
      const showEdge = !!next && (n > 2 || i === 0) && edges < 8 && distance(curr.v, next.v) <= 360 && this.h.visible(curr.v, next.v);
      if (showEdge) edges++;
      draw('wire', curr.v, 18, curr.left, showEdge ? next!.v : undefined, webMeta);
    }
    // Add hub/cross-diagonal struts for 4..6 node webs (matches Panel 03 closed quadrilateral + X diagonals).
    if (n >= 4) {
      const pairs: [number, number][] = n === 4 ? [[0, 2], [1, 3]] : n === 5 ? [[0, 2], [1, 4]] : [[0, 3], [1, 4]];
      for (const [ia, ib] of pairs) {
        if (edges >= 8) break;
        const a = wired[ia], b = wired[ib];
        if (distance(a.v, b.v) <= 360 && this.h.visible(a.v, b.v)) {
          edges++;
          draw('wire', a.v, 18, Math.min(a.left, b.left), b.v, { ...webMeta, stacks: 1 });
        }
      }
    }
  }
}
