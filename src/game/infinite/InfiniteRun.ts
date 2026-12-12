import type { RigId } from '../abilities/contract';
import type { AbilitySystem } from '../abilities/AbilitySystem';
import type { CombatSystem } from '../combat/CombatSystem';
import { WEAPONS } from '../combat/catalog';
import type { EnemyDeathEvent, EnemySnapshot } from '../enemies/EnemySystem';
import type { PickupSystem } from '../pickups/PickupSystem';
import type { StorageLike } from '../roguelike/checkpoints';
import type { BuildState, Point } from '../roguelike/types';
import type { ExpeditionGeometry } from '../world/expeditionGeometry';
import { hasClearExpeditionShot } from '../world/expeditionGeometry';
import { openingRoll } from '../waves/authoredEncounters';
import { createInfiniteArena } from './arena';
import { InfiniteDirector } from './director';
import { InfiniteDraft } from './draft';
import { MANUAL_CONTROLS, type InfiniteAssists, type InfiniteSnapshot } from './types';

const BEST_KEY = 'containment.infinite.best.v1';
export function readInfiniteBest(storage: StorageLike | null) {
  try {
    const ms = Number(storage?.getItem(BEST_KEY));
    if (Number.isSafeInteger(ms) && ms > 0) return ms / 1000;
  } catch { /* Private browsing can deny even reads. */ }
  return 0;
}

/** All clocks below advance only while playing. The deck, threats and drafts use independent rolls. */
export class InfiniteRun {
  readonly node;
  readonly draft = new InfiniteDraft();
  director!: InfiniteDirector;
  private level = 1;
  xp = 0;
  private elites = 0;
  private eliteRewards = 0;
  private rerolls = 1;
  private reason?: 'elite' | 'level';
  private autoCooldown = 0;
  private choiceDelay = 0;
  private leakTimer = 14_000;
  private warning?: { points: Point[]; radius: number };
  private newBest = false;
  private bestSaved = true;
  private cacheWave = 0;
  private cache?: {id:number; x:number; y:number; remainingMs:number};
  private receipt?: {xp:number; remainingMs:number};

  private controls = MANUAL_CONTROLS;
  get assists() { return this.controls; }
  setAssists(options: InfiniteAssists) {
    this.controls = Object.freeze({autoFire:options.autoFire === true, autoCast:options.autoCast === true});
  }

  constructor(readonly seed: number, readonly rig: RigId, assists = MANUAL_CONTROLS) {
    this.node = createInfiniteArena(seed);
    this.setAssists(assists);
  }

  enter(geometry: ExpeditionGeometry) {
    this.director = new InfiniteDirector(this.seed, geometry);
  }

  finish(seconds: number, best: number, storage: StorageLike | null) {
    const ms = Math.round(seconds * 1000);
    if (ms <= best * 1000) return best;
    this.newBest = true;
    try {
      storage?.setItem(BEST_KEY, String(ms));
      this.bestSaved = readInfiniteBest(storage) === ms / 1000;
    } catch { this.bestSaved = false; }
    return ms / 1000;
  }

  private get nextXp() {
    return Math.min(420, 14 + (this.level - 1) * 12);
  }
  get magnetRange() { return 190 + this.draft.rank('magnet') * 85; }
  get speed() { return 1 + this.draft.rank('magnet') * .06; }
  get recharge() { return 1 + this.draft.rank('relay') * .16; }

  snapshot(enemies: readonly EnemySnapshot[]): InfiniteSnapshot {
    const director = this.director.snapshot;
    const elite = enemies.find(e => e.elite);
    return {
      seed: this.seed, rig: this.rig, arena: this.node.arena.name, assists: this.controls,
      level: this.level, xp: this.xp, nextXp: this.nextXp, elites: this.elites,
      wave: director.wave, recharge: this.recharge, pressure: director.phase, leakWarning: !!this.warning, nextEliteMs: director.nextEliteMs,
      eliteAlive: !!elite, eliteType: elite?.type ?? director.eliteType,
      eliteHealth: elite ? (elite.health + elite.armor) / (elite.maxHealth + elite.maxArmor) : 0,
      rerolls: this.rerolls, canReroll: this.canReroll,
      cache: this.cache && {...this.cache}, sweptXp: this.receipt?.xp,
      draft: this.reason, owned: this.draft.owned, offers: this.draft.offers,
      newBest: this.newBest, bestSaved: this.bestSaved,
    };
  }

  /** One optional detour before each hunt. Hatches sit on the arena's clear outer lane. */
  supplies(ms: number, player: Point, pickups: PickupSystem) {
    if (this.receipt && (this.receipt.remainingMs -= ms) <= 0) this.receipt = undefined;
    if (this.cache && (this.cache.remainingMs -= ms) <= 0) this.cache = undefined;
    const {wave, nextEliteMs} = this.director.snapshot;
    if (this.cacheWave === wave || nextEliteMs > 25_000 || nextEliteMs < 20_000) return;
    this.cacheWave = wave;
    const candidates = this.node.arena.breaches.filter(p => Math.hypot(p.x - player.x, p.y - player.y) > 500);
    if (!candidates.length) return;
    const point = candidates[openingRoll(this.seed, wave, 0x535550) % candidates.length];
    const drop = pickups.spawn('grenade', 1, point.x, point.y, { lifetimeMs: 18_000, anchored: true });
    if (drop.spawned) this.cache = {id:drop.pickup.id, x:point.x, y:point.y, remainingMs:drop.pickup.lifetimeMs};
  }

  openCache(id: number, pickups: PickupSystem) {
    if (id !== this.cache?.id) return false;
    const xp = pickups.sweepShards();
    this.xp += xp;
    this.receipt = {xp, remainingMs: 2200};
    this.cache = undefined;
    return true;
  }

  kill(e: EnemyDeathEvent, kills: number, pickups: PickupSystem, combat: CombatSystem) {
    if (e.elite) {
      this.elites++;
      this.eliteRewards++;
      this.rerolls = Math.min(2, this.rerolls + 1);
    }
    const value = e.fodder ? 1 : e.enemyType === 'brute' || e.enemyType === 'carrier' ? 4 : 2;
    this.xp += value;
    pickups.dropShard(e, value);
    if (kills % 15 === 0 && this.draft.rank('plating')) combat.restoreArmor(this.draft.rank('plating'));
  }

  /** Snapshot the impact point before the warning. Movement during the warning always works. */
  leak(ms: number, player: Point & {vx:number;vy:number}, elapsed: number, geometry: ExpeditionGeometry) {
    this.leakTimer -= ms;
    if (this.leakTimer > 0) return;
    if (!this.warning) {
      this.leakTimer = 1350;
      const points: Point[] = [{ x: player.x, y: player.y }];
      // After five minutes a second warning cuts across the current route.
      // Both positions lock in now, leaving time to cut back or dash sideways.
      const speed = Math.hypot(player.vx, player.vy);
      if (elapsed >= 300 && speed > 120) {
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

  private get canReroll() {
    return this.reason === 'level' && this.rerolls > 0 && this.draft.canReroll;
  }
  reroll(build: BuildState) {
    if (!this.canReroll) return false;
    this.draft.deal(this.seed, build, false, true);
    this.rerolls--;
    return true;
  }

  /** Settle every hit in a step before opening one draft. Bank any overflow until play resumes. */
  ready(ms: number, build: BuildState) {
    this.choiceDelay -= ms;
    if (this.choiceDelay > 0 || this.reason || (!this.eliteRewards && this.xp < this.nextXp)) return false;
    if (this.eliteRewards) {
      this.reason = 'elite';
      this.eliteRewards--;
    } else {
      this.reason = 'level';
      this.xp -= this.nextXp;
      this.level++;
    }
    this.draft.deal(this.seed, build, this.reason === 'elite');
    return true;
  }

  choose(index: number, combat: CombatSystem, abilities: AbilitySystem) {
    const card = this.draft.offers[index];
    if (!this.reason || !Number.isInteger(index) || !card) return false;
    const updated = this.draft.claim(index, combat.build);
    if (updated !== combat.build) combat.setBuild(updated);
    if (this.reason === 'elite') combat.restoreHealth(15);
    switch (card.key) {
      case 'bore': combat.setModifiers({ damageMultiplier: 1 + card.rank * .15 }); break;
      case 'loader': combat.setModifiers({ magazineMultiplier: 1 + card.rank * .25, reloadMultiplier: 1 - card.rank * .15 }); break;
      case 'plating': combat.restoreArmor(20); break;
      case 'repair': combat.restoreHealth(35); combat.restoreArmor(35); break;
      case 'cache': combat.addGrenades(10); combat.restoreArmor(50); break;
      case 'drive': abilities.addCharge(12000); combat.restoreHealth(20); break;
    }
    this.choiceDelay = 1500;
    this.reason = undefined;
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
      if (d >= best || d > 320 && e.type !== 'spitter' && !e.elite || !hasClearExpeditionShot(geometry, player, e)) continue;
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
    const tactical = { breacher: 185, cryo: 200, pyro: 285, arc: 490 }[this.rig];
    const power = { breacher: 185, cryo: 385, pyro: 450, arc: 420 }[this.rig];
    if (distance <= tactical && slots.tactical?.ready && cast('tactical') ||
        distance <= power && slots.power?.ready && cast('power')) this.autoCooldown = 600;
  }
}
