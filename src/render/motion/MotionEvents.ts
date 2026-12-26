import { ranged } from '../../game/enemies/speciesTactics';
import type {GameEffect} from '../../DepthGame';
import type {AbilitiesSnapshot, AbilitySlot} from '../../game/abilities/contract';
import type {ActorModel} from '../models';
import type {MarineMotion} from './MarineMotion';
import {WEAPON_IMPULSE} from '../physics/bodyTypes';
import type {Blow} from './HitSprings';

/** Body-only ability punctuation consumes the same accepted native event as VFX. */
export class MarineActionMotion {
  private id = '';
  private age = 0;
  private duration = .24;
  private previous: number | undefined;
  private windupSlot?: AbilitySlot;
  private phaseStart = 0;

  constructor(private motion: MarineMotion) {}

  event(effect: GameEffect) {
    const event = effect.ability;
    if (!event || !['cast', 'impact', 'dash-start'].includes(event.phase)) return;
    const continuation = this.windupSlot === event.slot && this.id === event.ability && event.phase === 'impact';
    this.windupSlot = event.phase === 'cast' ? event.slot : undefined;
    this.phaseStart = continuation ? .42 : 0;
    this.id = event.ability;
    this.age = 0;
    this.duration = event.phase === 'cast' ? Math.max(.12, (event.durationMs ?? 160) / 1000) : .24;
    if (!continuation) this.motion.actionAnticipationSeconds = this.windupSlot ? this.duration : 0;
  }

  update(time: number, slots?: AbilitiesSnapshot['slots']): 'cancelled' | void {
    const dt = this.previous === undefined ? 0 : Math.max(0, Math.min(.05, time - this.previous));
    this.previous = time;
    if (!this.id) return;
    this.age += dt;
    if (this.windupSlot) {
      // Practice cleanup and kit changes can cancel a cast without an impact.
      // Only a matching live windup may hold the pose. Standalone previews
      // have no gameplay snapshot, so their hold ends with the event duration.
      const slot = slots?.[this.windupSlot];
      const pending = slots === undefined ? this.age < this.duration
        : slot?.id === this.id && slot.castRemainingMs > 0;
      if (!pending) {
        this.reset();
        return 'cancelled';
      }
    }
    const progress = Math.min(1, this.age / this.duration);
    this.motion.setAction(this.id, this.windupSlot ? progress * .42 : this.phaseStart + (1 - this.phaseStart) * progress,
      !!this.windupSlot || this.phaseStart > 0);
    if (!this.windupSlot && this.age >= this.duration) { this.id = ''; this.motion.setAction('', 0); }
  }

  reset() {
    this.id = '';
    this.age = this.phaseStart = this.motion.actionAnticipationSeconds = 0;
    this.previous = this.windupSlot = undefined;
    this.motion.setAction('', 0);
  }
}

/** Reused for every contact. Actors read it inside `hit` and keep nothing. */
const blow: Blow = {dx: 0, dz: 0, x: NaN, z: NaN, momentum: 0, automatic: false, heavy: false};

/** Fallback incoming momentum when an attacker's mass is not available. */
const INCOMING: Readonly<Record<string, number>> = {
  'enemy-contact': 250, 'enemy-charge': 1350, 'boss-attack': 1250, 'enemy-projectile': 110,
  'self-blast': 480, 'acid-pool': 35,
};

/** Scale incoming melee/charge momentum by the striking creature's mass so a 35 kg
 * crawler nip stays a light flinch while a 420 kg brute club drives the marine back. */
function incomingMomentum(effect: GameEffect, attackerKg?: number) {
  const source = effect.incomingSource ?? '';
  if (source === 'enemy-contact' || source === 'enemy-charge' || source === 'boss-attack') {
    const kg = attackerKg !== undefined && Number.isFinite(attackerKg) && attackerKg > 0 ? attackerKg
      : effect.damage !== undefined && Number.isFinite(effect.damage)
        ? (effect.damage >= 35 ? 420 : effect.damage >= 22 ? 190 : effect.damage >= 14 ? 70 : 35)
        : (source === 'enemy-contact' ? 70 : 420);
    const base = 140 * Math.pow(Math.max(20, kg) / 35, .85);
    if (source === 'enemy-charge') return Math.min(1600, base * 1.3);
    if (source === 'boss-attack') return Math.min(1600, base * 1.2);
    return Math.min(1300, base);
  }
  return INCOMING[source] ?? 150;
}

/** Momentum of one receipt. Weapons carry their own; blasts, shoves and
 * claws are read from what they did to the body. */
function momentum(effect: GameEffect, attackerKg?: number) {
  if (effect.type === 'hurt') return incomingMomentum(effect, attackerKg);
  if (!effect.weapon) return Math.min(900, Math.max((effect.damage ?? 24) * 7, (effect.impulse ?? 0) * .6));
  const carried = WEAPON_IMPULSE[effect.weapon] * (effect.weapon === 'shotgun' ? effect.pellets ?? 1 : 1);
  // A round that already spent itself in another body arrives with less.
  const entry = effect.pierced === 'plasma' ? .6 : 1;
  return carried * entry * (effect.plateBroken ? 2.4 : effect.precision || effect.exposedHit ? 1.35 : 1);
}

/** Direction is taken from the existing damage receipt; never from visual overlap. */
export function actorImpact(model: ActorModel | undefined, effect: GameEffect, x?: number, z?: number, attackerKg?: number) {
  if (!model) return;
  const direction = effect.sourceX !== undefined && effect.sourceY !== undefined
    ? Math.atan2(effect.y - effect.sourceY, effect.x - effect.sourceX)
    : effect.angle ?? Math.PI / 2 - (model.root?.rotation.y ?? Math.PI / 2);
  model.damage?.impact(effect, direction, x, z);
  const braced = effect.shellGuard && !effect.plateBroken;
  if (braced) model.deflect?.();
  const decisive = effect.plateBroken || effect.precision || effect.exposedHit || effect.pierced === 'carry';
  const rifle = effect.weapon === 'rifle';
  const carried = momentum(effect, attackerKg);
  const base = effect.weapon === 'pistol' ? .62 : rifle ? .52
    : effect.weapon === 'shotgun' ? Math.min(.95,.44+.1*(effect.pellets??1)) : effect.weapon === 'plasma' ? .75
    : effect.weapon === 'rocket' ? 1
    : effect.type === 'hurt' ? Math.min(1, Math.max(.24, carried / 950))
    : Math.min(1, (effect.damage ?? 24) / 42);
  const strength = braced ? .36 : decisive || effect.lethal ? Math.max(rifle ? .68 : .86, base) : effect.pierced==='plasma' ? base*.65 : base;
  const heavy = !!decisive || !!effect.lethal || effect.weapon==='rocket' ||
    (effect.pellets??0)>=3 || (!effect.weapon && (effect.damage??0)>=36) || (effect.impulse??0)>200 ||
    (effect.type === 'hurt' && (carried >= 480 || effect.incomingSource === 'enemy-charge' || effect.incomingSource === 'boss-attack'));
  if (effect.type !== 'hurt' && (effect.damage ?? 0) > 0) {
    model.root.userData.motionHitDirection = direction;
    const isCrit = !!(effect.precision || effect.exposedHit);
    const isArmor = effect.contact === 'armor' || !!effect.plateBroken || effect.weapon === 'plasma';
    const isHeavyFlash = !!(heavy || effect.lethal || isCrit || effect.plateBroken || (effect.pellets ?? 0) >= 3 || effect.weapon === 'rocket');
    const flashTone: 'flesh' | 'armor' | 'crit' = effect.plateBroken ? 'armor' : isCrit ? 'crit' : isArmor ? 'armor' : 'flesh';
    const flashDuration = isHeavyFlash ? .135 : .095;
    if (effect.weapon || effect.plateBroken || isCrit || effect.lethal || (effect.damage ?? 0) >= 18 || effect.type === 'explosion' || effect.type === 'ability') {
      model.weaponImpact?.(direction, strength, isArmor, flashTone, flashDuration);
    }
  }
  // The attacker feels its own contact. The actor loop reads this once.
  if (effect.type === 'hurt' && (effect.incomingSource === 'enemy-contact' || effect.incomingSource === 'enemy-charge'))
    model.root.userData.struckBy = effect;
  blow.dx = Math.cos(direction); blow.dz = Math.sin(direction);
  blow.x = x ?? NaN; blow.z = z ?? NaN;
  blow.momentum = braced ? carried * .18 : carried;
  blow.automatic = rifle;
  blow.heavy = heavy || !!effect.plateBroken || blow.momentum >= 480;
  model.hit?.(strength, direction, heavy, effect.weapon, blow);
}

export function statusDeathCue(status: {frozen?:boolean;burning?:boolean;shocked?:boolean;poisoned?:boolean} | undefined): 'none' | 'frost' | 'burn' | 'arc' | 'acid' {
  return status?.frozen ? 'frost' : status?.burning ? 'burn' : status?.shocked ? 'arc' : status?.poisoned ? 'acid' : 'none';
}

/** Read the last living status: the native dead-target query has already cleared it. */
export function actorDeathCue(model: ActorModel): 'none' | 'frost' | 'burn' | 'arc' | 'acid' {
  const cue = statusDeathCue(model.root.userData.visualStatus);
  return model.terminalCue?.(cue) ?? cue;
}

/** Locked warnings keep the body's facing on the same native attack vector. */
export function enemyMotionAim(enemy: {
  type: string; x: number; y: number; targetX: number; targetY: number;
  meleePhase?:string;meleeAngle?:number;guardAngle?:number;
  elitePower?:{phase:string;endX?:number;endY?:number};
  lockX: number; lockY: number; pendingAttack: 'spit' | 'charge' | null; chargeMs: number;
}, player: {x: number; y: number}) {
  if(enemy.guardAngle!==undefined)return enemy.guardAngle;
  const power=enemy.elitePower;
  if(power&&(power.phase==='active'||power.phase==='warning')&&power.endX!==undefined&&power.endY!==undefined)
    return Math.atan2(power.endY-enemy.y,power.endX-enemy.x);
  if(enemy.meleePhase&&enemy.meleePhase!=='approach')return enemy.meleeAngle??0;
  if (enemy.pendingAttack === 'charge' || enemy.chargeMs > 0) return Math.atan2(enemy.lockY, enemy.lockX);
  if (enemy.pendingAttack === 'spit') return Math.atan2(enemy.lockY - enemy.y, enemy.lockX - enemy.x);
  return Math.atan2((ranged(enemy.type) ? player.y : enemy.targetY) - enemy.y,
    (ranged(enemy.type) ? player.x : enemy.targetX) - enemy.x);
}
