import { MAX_ACTIVE_ENEMIES } from '../constants';
import { broodRig } from '../enemies/species';
import { swarms } from '../enemies/speciesTactics';
import { enemyBodyRadius } from '../enemies/catalog';
import type { EnemyPlayerState, EnemySpawnOptions, EnemySystem } from '../enemies/EnemySystem';
import type { StandardEnemyId } from '../enemies/types';
import type { Point } from '../roguelike/types';
import { openingRoll } from '../waves/authoredEncounters';
import { canOccupyExpedition, hasClearExpeditionShot, type ExpeditionGeometry } from '../world/expeditionGeometry';

const WAVE_MS = 45_000;
const ELITE_MS = 35_000;
const ELITE_WARNING_MS = 850;
const REGROUP_MS = 41_500;
const SLOT_LIMIT = Math.min(60, MAX_ACTIVE_ENEMIES);
const TAU = Math.PI * 2;
const FORMATIONS = ['Ring breach', 'Pincer', 'Broadside', 'Crossfire', 'Brood rush'] as const;
const LIGHT = ['skate', 'needle', 'leech', 'blister'] as const;
const HUNTERS = {
  stalker: ['stalker', 'reaper', 'harrier', 'viper'],
  spitter: ['spitter', 'quillback', 'mortar', 'siren'],
  carrier: ['carrier', 'weaver', 'bell', 'choir'],
  brute: ['brute', 'ram', 'mauler', 'bastion'],
} as const satisfies Record<string, readonly StandardEnemyId[]>;
type Group = keyof typeof HUNTERS;
type Hunter = typeof HUNTERS[Group][number];
type Phase = typeof FORMATIONS[number] | 'Elite hunt' | 'Regroup';
type Pending = Point & { type: StandardEnemyId; elite: boolean };
type Arrival = Pending & { delay: number; options: EnemySpawnOptions };
const NONE: readonly Arrival[] = [];

// Relative to the native body, including a Brute's additional half bar of armor.
const HUNTER_HEALTH: Record<Hunter, number> = {
  stalker: 2.8, reaper: 2.35, harrier: 3.7, viper: 3.1,
  spitter: 3.2, quillback: 2.95, mortar: 2.35, siren: 3,
  carrier: 1.65, weaver: 1.95, bell: 1.75, choir: 2.2,
  brute: .95, ram: 1.24, mauler: 1.2, bastion: .86,
};
const SUPPORT_LIMIT: Record<Group, number> = { stalker: 5, spitter: 3, carrier: 2, brute: 3 };
const slots = (type: StandardEnemyId) => type === 'carrier' ? 4 : 1;
const distanceSquared = (a: Point, b: Point) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

/** Separate decks for formations and elite families keep the hunt schedule stable
 * across different builds, kill speeds and movement paths on the same seed. */
function deal<T>(deck: readonly T[], seed: number, index: number): T[] {
  const cards = [...deck];
  for (let i = cards.length - 1; i > 0; i--) {
    const j = openingRoll(seed, index, i) % (i + 1);
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

/** One hunter per role in every four waves. Deal each species once before
 * repeating the deck, independent of the number of successful support spawns. */
function hunterDeck(seed: number, cycle: number) {
  const decks = Object.values(HUNTERS).map((group, i) => deal<Hunter>(group, seed ^ (i + 1), cycle));
  const result: Hunter[] = [];
  for (let i=0; i<decks[0].length; i++) {
    result.push(...deal(decks.map(group => group[i]), seed, cycle + i));
  }
  return result;
}

/**
 * Waves overlap. Only the arrival rate pauses for regroup, so every survivor
 * stays in the fight. DepthGame owns the warnings, native ingress checks,
 * hostile time dilation, attacks and carrier children.
 */
export class InfiniteDirector {
  private elapsed = 0;
  private wave = 1;
  private phase: Phase;
  private formations: Phase[];
  private hunters: Hunter[];
  private nextElite = ELITE_MS;
  private announced = false;
  private nextPack = 0;
  private nextSupport = 12_000;
  private pack = 0;
  private axis = 0;
  private reorient = false;

  // EnemySystem samples these values on spawn. Existing bodies keep their pace.
  readonly balance = {
    health: 1, damage: .85, speed: 1, eliteHealth: 1, eliteDamage: 1.2,
    specials: true, chargeWindupMs: 950, chargeInitialCooldownMs: 1200,
  };

  constructor(private readonly seed: number, private geometry: ExpeditionGeometry) {
    this.formations = deal(FORMATIONS, seed, 0);
    this.phase = this.formations[0];
    this.hunters = hunterDeck(seed ^ 0x57415244, 0);
  }

  /** Preserve the wave, telegraphs and available spawn budget across seams. */
  setGeometry(geometry: ExpeditionGeometry) {
    this.geometry = geometry;
    this.reorient = true;
  }

  get snapshot() {
    return {
      wave: this.wave, phase: this.phase, nextEliteMs: Math.max(0, this.nextElite - this.elapsed),
      eliteType: this.hunters[0],
    };
  }

  update(ms: number, player: EnemyPlayerState, enemies: EnemySystem, pending: readonly Pending[]): readonly Arrival[] {
    if (ms <= 0) return NONE;
    this.elapsed += ms;
    this.trackRoute(ms, player);
    const wave = 1 + Math.floor(this.elapsed / WAVE_MS);
    const within = this.elapsed % WAVE_MS;
    if (wave !== this.wave) {
      this.wave = wave;
      this.formations = deal(FORMATIONS, this.seed, wave - 1);
    }
    const phase: Phase = within >= REGROUP_MS ? 'Regroup'
      : within >= ELITE_MS - ELITE_WARNING_MS ? 'Elite hunt' : this.formations[Math.floor(within / 12_000)];
    if (phase !== this.phase || this.pack === 0) {
      this.phase = phase;
      this.nextPack = this.elapsed;
      this.reorient = true;
    }

    // Keep the advertised target through the native warning, including any
    // time dilation or ingress retries. Never announce the next one early.
    if (this.announced && !pending.some(p => p.elite)) {
      this.announced = false;
      this.nextElite += WAVE_MS;
      const previous = this.hunters.shift();
      if (!this.hunters.length) {
        this.hunters = hunterDeck(this.seed ^ 0x57415244, wave);
        if (this.hunters[0] === previous) [this.hunters[0], this.hunters[1]] = [this.hunters[1], this.hunters[0]];
      }
    }
    if (phase === 'Regroup' || this.elapsed < this.nextPack) return NONE;
    if (this.reorient) {
      this.axis = this.heading(player);
      this.reorient = false;
    }
    const hunt = !this.announced && this.elapsed >= this.nextElite - ELITE_WARNING_MS;

    const minutes = this.elapsed / 60_000;
    this.balance.speed = 1 + Math.min(1, minutes * .05 + Math.max(0, minutes - 5) * .06);
    const arrivals: Arrival[] = [];
    let occupied = enemies.activeCount + enemies.reservedCount;
    for (const request of pending) occupied += slots(request.type);
    const room = Math.min(SLOT_LIMIT - 4, 20 + Math.floor(minutes * 7)) - occupied;
    const opening = this.pack === 0;
    // The opening build has only its story starter. Grow pack pressure before
    // durability, giving the first few rewards time to shape a viable build.
    const size = opening ? 6 : Math.min(10, 4 + Math.floor(minutes));
    const rate = Math.min(12, 2.2 + .7 * minutes) * (phase === 'Elite hunt' ? .6 : within >= 24_000 ? 1.35 : 1);
    this.nextPack = this.elapsed + (opening ? 1650 : size * 1000 / rate);
    this.pack++;

    // At saturation, discard a missed pack instead of banking a lethal backlog.
    // The four reserved slots always fit the next hunter and its possible brood.
    if (room <= 0 && !hunt) return arrivals;
    const live = enemies.snapshot.enemies;
    const growth = 1 + .1 * minutes + .018 * minutes ** 2;
    if (hunt) {
      const type = this.hunters[0];
      if (occupied + slots(type) > SLOT_LIMIT) return arrivals;
      const point = this.ingress(player, this.axis, 450, enemyBodyRadius(type, true), live, pending, false);
      if (!point) return arrivals;
      arrivals.push({
        ...point, type, elite: true, delay: ELITE_WARNING_MS,
        options: { healthScale: HUNTER_HEALTH[type] * growth, controlResistant: true,
          openingVolley: type === 'spitter' ? 'lead-marine' : undefined },
      });
      this.announced = true;
    }

    // Mix a single light silhouette into each pack. Stagger its first
    // appearance so the opening circle still teaches the basic bite.
    const unlocked = Math.min(LIGHT.length, 1 + Math.floor(this.elapsed / 9500));
    const accent = LIGHT[openingRoll(this.seed, this.pack, 0x46494e) % unlocked];
    let remaining = room;
    for (let i = 0; i < size && remaining > 0; i++) {
      const roll = openingRoll(this.seed, this.pack, 0x42524500 + i);
      let type: StandardEnemyId = 'crawler';
      if (i === 0 && phase !== 'Elite hunt' && this.elapsed >= this.nextSupport) {
        const family = this.support(roll);
        const group = broodRig(family) as Group;
        const count = live.filter(e => broodRig(e.type) === group).length +
          pending.filter(e => broodRig(e.type) === group).length;
        if (count < SUPPORT_LIMIT[group] && slots(family) <= remaining) type = family;
        this.nextSupport = this.elapsed + Math.max(1500, 5600 - minutes * 800);
      }
      if (!opening && i % 2 && (accent !== 'blister' || i === 1)) type = accent;
      const angle = opening ? this.axis + TAU * i / size : this.direction(i, size, player);
      const distance = opening ? 300 + roll % 120 : 425 + roll % 195;
      const point = this.ingress(player, angle, distance, enemyBodyRadius(type), live, pending, opening, arrivals);
      if (!point) continue;
      const fodder = swarms(type) && (opening || (roll >>> 16) % 100 >= Math.min(66, 6 + minutes * 9));
      arrivals.push({
        ...point, type, elite: false, delay: (fodder ? 330 : 550) + i * 55,
        options: {
          fodder, healthScale: fodder ? .82 + minutes * .065 : .78 * growth,
          // Melee uses authored strike damage independently of contact damage.
          lessonDamageScale: fodder ? Math.min(1, .48 + minutes * .08) : Math.min(1.45, .85 + Math.max(0, minutes - 4) * .075),
        },
      });
      remaining -= slots(type);
    }
    return arrivals;
  }

  private support(roll: number): Hunter {
    const group = this.phase === 'Crossfire' ? 'spitter' : this.phase === 'Brood rush' ? 'carrier'
      : this.phase === 'Pincer' ? 'stalker' : this.phase === 'Broadside' ? 'brute'
      : (['stalker','spitter','brute','carrier'] as const)[roll % 4];
    const variants = HUNTERS[group];
    return variants[(roll >>> 8) % variants.length];
  }

  private bearing = 0;
  private straightMs = 0;
  get laneHeading() { return this.straightMs >= 4000 ? this.bearing : undefined; }

  private trackRoute(ms: number, player: EnemyPlayerState) {
    const x = player.vx ?? 0, y = player.vy ?? 0;
    const angle = Math.atan2(y, x);
    if (Math.hypot(x, y) < 120) this.straightMs = 0;
    else if (!this.straightMs || Math.cos(angle - this.bearing) < .94) {
      this.bearing = angle;
      this.straightMs = ms;
    } else this.straightMs += ms;
  }

  private heading(player: EnemyPlayerState) {
    // Aim into the marine's route. A stationary marine gets a seeded approach.
    const vx = player.vx ?? 0, vy = player.vy ?? 0;
    const roll = openingRoll(this.seed, this.pack, 0x444952) / 0x100000000;
    return Math.hypot(vx, vy) > 40 ? Math.atan2(vy, vx) + roll - .5 : roll * TAU;
  }

  private direction(index: number, count: number, player: EnemyPlayerState) {
    // Peel one pair off every third formation, alternating the exposed flank.
    const lane = this.laneHeading;
    if (lane !== undefined && this.pack % 3 === 0 && index < 2 && this.phase !== 'Elite hunt') {
      return lane + (this.pack % 2 ? 1 : -1) * (.42 + index * .24);
    }
    const offset = (index - (count - 1) / 2) * .16;
    switch (this.phase) {
      case 'Pincer': return this.axis + (index + this.pack) % 2 * Math.PI + offset;
      case 'Broadside': return this.axis + offset + .65 * Math.sin(this.pack * .55);
      case 'Crossfire': return this.axis + (this.pack % 2 * Math.PI) + (index ? Math.PI / 2 : 0) + offset;
      case 'Brood rush': return this.heading(player) + offset;
      case 'Elite hunt': return this.axis + (index % 2 ? 1 : -1) * .8 + offset;
      default: return this.axis + TAU * index / count + this.pack * .72;
    }
  }

  private ingress(player: Point, angle: number, distance: number, radius: number, live: readonly Point[],
    pending: readonly Point[], opening: boolean, arrivals: readonly Point[] = []): Point | undefined {
    const clear = (p: Point) => {
      const close = (q: Point) => distanceSquared(p, q) < (radius + 32) ** 2;
      return canOccupyExpedition(this.geometry, p, radius) && !live.some(close)
        && !pending.some(close) && !arrivals.some(close);
    };
    const target = { x: player.x + Math.cos(angle) * distance, y: player.y + Math.sin(angle) * distance };
    let hatch: Point | undefined;
    let best = Infinity;
    for (const p of this.geometry.breaches) {
      const d = distanceSquared(target, p);
      const range = distanceSquared(player, p);
      if (d >= best || range < 400 ** 2 || range > 650 ** 2 || !clear(p)) continue;
      hatch = { x: p.x, y: p.y };
      best = d;
    }
    if (!opening && best < 170 ** 2) return hatch;
    // Sweep alternating sides of the intended formation around cover. Keep
    // the opening visible, and never force a spawn into a wall or onto a body.
    for (let i = 0; i < 16; i++) {
      const a = angle + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * Math.PI / 8;
      const p = i ? { x: player.x + Math.cos(a) * distance, y: player.y + Math.sin(a) * distance } : target;
      if (clear(p) && (!opening || hasClearExpeditionShot(this.geometry, player, p))) return p;
    }
    return hatch;
  }
}
