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

/** The marine's receipt names its source but not the attacker's mass. */
const INCOMING: Readonly<Record<string, number>> = {
  'enemy-contact': 200, 'enemy-charge': 700, 'boss-attack': 700, 'enemy-projectile': 110,
  'self-blast': 480, 'acid-pool': 35,
};

/** Momentum of one receipt. Weapons carry their own; blasts, shoves and
 * claws are read from what they did to the body. */
function momentum(effect: GameEffect) {
  if (effect.type === 'hurt') return INCOMING[effect.incomingSource ?? ''] ?? 150;
  if (!effect.weapon) return Math.min(900, Math.max((effect.damage ?? 24) * 7, (effect.impulse ?? 0) * .6));
  const carried = WEAPON_IMPULSE[effect.weapon] * (effect.weapon === 'shotgun' ? effect.pellets ?? 1 : 1);
  // A round that already spent itself in another body arrives with less.
  const entry = effect.pierced === 'plasma' ? .6 : 1;
  return carried * entry * (effect.plateBroken ? 2.4 : effect.precision || effect.exposedHit ? 1.35 : 1);
}

/** Direction is taken from the existing damage receipt; never from visual overlap. */
export function actorImpact(model: ActorModel | undefined, effect: GameEffect, x?: number, z?: number) {
  if (!model) return;
  const direction = effect.sourceX !== undefined && effect.sourceY !== undefined
    ? Math.atan2(effect.y - effect.sourceY, effect.x - effect.sourceX)
    : effect.angle ?? Math.PI / 2 - (model.root?.rotation.y ?? Math.PI / 2);
  model.damage?.impact(effect, direction, x, z);
  const decisive = effect.plateBroken || effect.precision || effect.exposedHit || effect.pierced === 'carry';
  const rifle = effect.weapon === 'rifle';
  const base = effect.weapon === 'pistol' ? .55 : rifle ? .34
    : effect.weapon === 'shotgun' ? Math.min(.95,.44+.1*(effect.pellets??1)) : effect.weapon === 'plasma' ? .65
    : effect.weapon === 'rocket' ? 1 : Math.min(1, (effect.damage ?? 24) / 42);
  const strength = decisive || effect.lethal ? Math.max(rifle ? .52 : .86, base) : effect.pierced==='plasma' ? base*.65 : base;
  if(effect.weapon && !effect.lethal && (effect.damage??0)>0)
    model.weaponImpact?.(direction,strength,effect.contact==='armor'||effect.weapon==='plasma');
  const heavy = (!rifle && (!!decisive || !!effect.lethal)) || effect.weapon==='rocket' ||
    (effect.pellets??0)>=3 || (!effect.weapon && (effect.damage??0)>=36) || (effect.impulse??0)>200;
  // The attacker feels its own contact. The actor loop reads this once.
  if (effect.type === 'hurt' && (effect.incomingSource === 'enemy-contact' || effect.incomingSource === 'enemy-charge'))
    model.root.userData.struckBy = effect;
  blow.dx = Math.cos(direction); blow.dz = Math.sin(direction);
  blow.x = x ?? NaN; blow.z = z ?? NaN;
  blow.momentum = momentum(effect);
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
  meleePhase?:string;meleeAngle?:number;
  lockX: number; lockY: number; pendingAttack: 'spit' | 'charge' | null; chargeMs: number;
}, player: {x: number; y: number}) {
  if(enemy.meleePhase&&enemy.meleePhase!=='approach')return enemy.meleeAngle??0;
  if (enemy.pendingAttack === 'charge' || enemy.chargeMs > 0) return Math.atan2(enemy.lockY, enemy.lockX);
  if (enemy.pendingAttack === 'spit') return Math.atan2(enemy.lockY - enemy.y, enemy.lockX - enemy.x);
  return Math.atan2((enemy.type === 'spitter' ? player.y : enemy.targetY) - enemy.y,
    (enemy.type === 'spitter' ? player.x : enemy.targetX) - enemy.x);
}
