import {broodRig} from '../enemies/species';
import {ranged} from '../enemies/speciesTactics';
import type { RigId } from '../abilities/contract';
import type { AbilitySystem } from '../abilities/AbilitySystem';
import type { CombatSystem } from '../combat/CombatSystem';
import { WEAPONS } from '../combat/catalog';
import type { EnemyDeathEvent, EnemySnapshot } from '../enemies/EnemySystem';
import type { PickupSystem } from '../pickups/PickupSystem';
import type { StorageLike } from '../roguelike/checkpoints';
import type { Point } from '../roguelike/types';
import type { ExpeditionGeometry } from '../world/expeditionGeometry';
import { hasClearExpeditionShot } from '../world/expeditionGeometry';
import { openingRoll } from '../waves/authoredEncounters';
import { InfiniteWorld } from './arena';
import { InfiniteDirector } from './director';
import { MANUAL_CONTROLS, type InfiniteAssists, type InfiniteSnapshot } from './types';

const BEST_KEY = 'containment.infinite.best.v1';
export function readInfiniteBest(storage: StorageLike | null) {
  try {
    const ms = Number(storage?.getItem(BEST_KEY));
    if (Number.isSafeInteger(ms) && ms > 0) return ms / 1000;
  } catch { /* Private browsing can deny even reads. */ }
  return 0;
}

const HISTORY_KEY = 'containment.infinite.history.v1';
type RecordEntry = { seed: number; mask: number; ms: number };
const assistMask = ({ autoFire, autoCast }: InfiniteAssists) => Number(autoFire) + 2 * Number(autoCast);

function readHistory(storage: StorageLike | null): RecordEntry[] {
  const raw = storage?.getItem(HISTORY_KEY);
  if (!raw || raw.length > 8192) return [];
  let data: unknown;
  try { data = JSON.parse(raw); } catch { return []; }
  if (!Array.isArray(data)) return [];
  return data.slice(0, 64).filter(entry => entry && Number.isInteger(entry.seed)
    && entry.seed > 0 && entry.seed <= 0x7fffffff && Number.isInteger(entry.mask)
    && entry.mask >= 0 && entry.mask <= 3 && Number.isSafeInteger(entry.ms) && entry.ms > 0);
}

export function readInfiniteSeedBest(storage: StorageLike | null, seed: number, assists: InfiniteAssists) {
  const mask = assistMask(assists);
  try {
    return (readHistory(storage).find(entry => entry.seed === seed && entry.mask === mask)?.ms ?? 0) / 1000;
  } catch { return 0; }
}

/** All clocks below advance only while playing. The deck, threats and drafts use independent rolls. */
export class InfiniteRun {
  readonly world: InfiniteWorld;
  readonly director: InfiniteDirector;
  private sectors = 1;
  private level = 1;
  xp = 0;
  private elites = 0;
  private autoCooldown = 0;
  private laneLeaks = 0;
  private leakTimer = 14_000;
  private warning?: { points: Point[]; radius: number };
  private newBest = false;
  private bestSaved = true;
  private cacheWave = 0;
  private cache?: {id:number; x:number; y:number; remainingMs:number};
  private receipt?: {xp:number; remainingMs:number};

  private seedBest = 0;
  private usedAssists = MANUAL_CONTROLS;
  private controls = MANUAL_CONTROLS;
  get assists() { return this.controls; }
  setAssists(options: InfiniteAssists) {
    this.usedAssists = Object.freeze({
      autoFire: this.usedAssists.autoFire || options.autoFire === true,
      autoCast: this.usedAssists.autoCast || options.autoCast === true,
    });
    this.controls = Object.freeze({autoFire:options.autoFire === true, autoCast:options.autoCast === true});
  }

  constructor(readonly seed: number, readonly rig: RigId, assists = MANUAL_CONTROLS) {
    this.world = new InfiniteWorld(seed);
    this.director = new InfiniteDirector(seed, this.world.geometry);
    this.setAssists(assists);
  }

  travel(player: Point) {
    if (!this.world.update(player)) return false;
    this.sectors++;
    this.director.setGeometry(this.world.geometry);
    return true;
  }

  finish(seconds: number, best: number, storage: StorageLike | null) {
    const ms = Math.round(seconds * 1000);
    // The legacy overall time has no provenance. Only classify completed runs.
    const mask = assistMask(this.usedAssists);
    const matches = (entry: RecordEntry) => entry.seed === this.seed && entry.mask === mask;
    this.seedBest = seconds;
    try {
      const history = readHistory(storage);
      const previous = history.find(matches)?.ms ?? 0;
      const record = { seed: this.seed, mask, ms: Math.max(previous, ms) };
      this.seedBest = record.ms / 1000;
      const recent = [record, ...history.filter(entry => !matches(entry))].slice(0, 64);
      storage?.setItem(HISTORY_KEY, JSON.stringify(recent));
      this.bestSaved = readHistory(storage).find(matches)?.ms === record.ms;
    } catch { this.bestSaved = false; }
    if (ms <= Math.round(best * 1000)) return best;
    this.newBest = true;
    try {
      storage?.setItem(BEST_KEY, String(ms));
      this.bestSaved = readInfiniteBest(storage) === ms / 1000 && this.bestSaved;
    } catch { this.bestSaved = false; }
    return ms / 1000;
  }

  private get nextXp() {
    return Math.min(480, 100 + (this.level - 1) * 55);
  }

  snapshot(enemies: readonly EnemySnapshot[]): InfiniteSnapshot {
    const director = this.director.snapshot;
    const { col, row, template } = this.world.current;
    const elite = enemies.find(e => e.elite);
    return {
      seed: this.seed, rig: this.rig, arena: template.name, assists: this.controls,
      col: col - 1, row: row - 1, sectors: this.sectors,
      level: this.level, xp: this.xp, nextXp: this.nextXp, elites: this.elites,
      wave: director.wave, pressure: director.phase, leakWarning: !!this.warning, nextEliteMs: director.nextEliteMs,
      eliteAlive: !!elite, eliteType: elite?.type ?? director.eliteType,
      eliteHealth: elite ? (elite.health + elite.armor) / (elite.maxHealth + elite.maxArmor) : 0,
      cache: this.cache && {...this.cache}, sweptXp: this.receipt?.xp,
      usedAssists: this.usedAssists, seedBest: this.seedBest,
      newBest: this.newBest, bestSaved: this.bestSaved,
    };
  }

  /** One optional detour before each hunt. */
  supplies(ms: number, player: Point, pickups: PickupSystem) {
    if (this.receipt && (this.receipt.remainingMs -= ms) <= 0) this.receipt = undefined;
    if (this.cache && (this.cache.remainingMs -= ms) <= 0) this.cache = undefined;
    const {wave, nextEliteMs} = this.director.snapshot;
    if (this.cacheWave === wave || nextEliteMs > 25_000 || nextEliteMs < 20_000) return;
    this.cacheWave = wave;
    const candidates = this.world.geometry.breaches.filter(p => {
      const distance = Math.hypot(p.x - player.x, p.y - player.y);
      return distance > 500 && distance < 900;
    });
    if (!candidates.length) return;
    const lane = this.director.laneHeading;
    const detours = lane === undefined ? [] : candidates.filter(p => {
      const dx = p.x - player.x, dy = p.y - player.y;
      return dx * Math.cos(lane) + dy * Math.sin(lane) > 300
        && Math.abs(dx * Math.sin(lane) - dy * Math.cos(lane)) > 150;
    });
    const sites = detours.length ? detours : candidates;
    const point = sites[openingRoll(this.seed, wave, 0x535550) % sites.length];
    const drop = pickups.spawn('grenade', 1, point.x, point.y, { lifetimeMs: 18_000, anchored: true });
    if (drop.spawned) this.cache = {id:drop.pickup.id, x:point.x, y:point.y, remainingMs:drop.pickup.lifetimeMs};
  }

  openCache(id: number, pickups: PickupSystem) {
    if (id !== this.cache?.id) return false;
    this.sweep(pickups);
    this.cache = undefined;
    return true;
  }

  private sweep(pickups: PickupSystem) {
    const xp = pickups.sweepShards();
    this.xp += xp;
    this.receipt = {xp, remainingMs: 2200};
  }

  kill(e: EnemyDeathEvent, kills: number, pickups: PickupSystem, combat: CombatSystem) {
    const group = broodRig(e.enemyType);
    const value = e.fodder ? 1 : group === 'brute' || group === 'carrier' ? 4 : 2;
    this.xp += value;
    pickups.dropShard(e, value);
    if (!e.elite) return kills % 3 === 0 ? 1 : 0;
    this.elites++;
    combat.restoreHealth(15);
    this.sweep(pickups);
    return 40;
  }

  /** Snapshot the impact point before the warning. Movement during the warning always works. */
  leak(ms: number, player: Point & {vx:number;vy:number}, elapsed: number, geometry: ExpeditionGeometry) {
    this.leakTimer -= ms;
    if (this.leakTimer > 0) return;
    if (!this.warning) {
      this.leakTimer = 1350;
      const points: Point[] = [{ x: player.x, y: player.y }];
      // Alternate forecast and trailing leaks on sustained runs until late pressure.
      // Both positions lock in now, leaving time to cut back or dash sideways.
      const speed = Math.hypot(player.vx, player.vy);
      if (speed > 120 && (elapsed >= 300 || (this.director.laneHeading !== undefined && this.laneLeaks++ % 2 === 0))) {
        const distance = Math.min(325, speed * 1.15);
        const ahead = { x: player.x + player.vx / speed * distance, y: player.y + player.vy / speed * distance };
        if (hasClearExpeditionShot(geometry, player, ahead)) points.push(ahead);
      }
      this.warning = { points, radius: Math.min(132, 84 + 6 * Math.floor(elapsed / 45)) };
      return { ...this.warning, warningMs: this.leakTimer };
    }
    const impact = this.warning;
    this.warning = undefined;
    this.leakTimer = Math.max(3600, 9000 - elapsed * 16);
    return { ...impact, warningMs: 0 };
  }

  /** Resolve one reward at a time. Surplus XP carries through the choice. */
  tryLevelUp() {
    const cost = this.nextXp;
    if (this.xp < cost) return false;
    this.xp -= cost;
    this.level++;
    return true;
  }

  /** Select the closest unobstructed threat. Lead lateral motion only on an unobstructed lane. */
  aim(ms: number, player: Point, enemies: readonly EnemySnapshot[], geometry: ExpeditionGeometry, combat: CombatSystem) {
    this.autoCooldown -= ms;
    const weapon = WEAPONS[combat.snapshot.weaponId];
    let best = 455, target: EnemySnapshot | undefined;
    for (const e of enemies) {
      if (e.arrivalProtected || e.health <= 0) continue;
      const d = Math.hypot(e.x - player.x, e.y - player.y);
      if (d >= best || d > 320 && !ranged(e.type) && !e.elite || !hasClearExpeditionShot(geometry, player, e)) continue;
      best = d;
      target = e;
    }
    if (!target) return;
    const lead = Math.min(.38, best / weapon.projectileSpeed);
    const point = { x: target.x + target.velocityX * lead, y: target.y + target.velocityY * lead };
    const aim = hasClearExpeditionShot(geometry, player, point) ? point : target;
    return { point: target, angle: Math.atan2(aim.y - player.y, aim.x - player.x), distance: best,
      safe: weapon.id !== 'rocket' || best > weapon.splashRadius + 40 };
  }

  autoCast(distance: number, abilities: AbilitySystem, cast: (slot: 'tactical' | 'power') => boolean) {
    if (this.autoCooldown > 0) return;
    this.autoCooldown = 120;
    const slots = abilities.snapshot.slots;
    if (!slots) return;
    const tactical = slots.tactical?.division;
    const power = slots.power?.division;
    if (tactical && distance <= { breacher: 185, cryo: 200, pyro: 285, arc: 490 }[tactical] && slots.tactical?.ready && cast('tactical') ||
        power && distance <= { breacher: 185, cryo: 385, pyro: 450, arc: 420 }[power] && slots.power?.ready && cast('power')) this.autoCooldown = 600;
  }
}
