import type {GameEffect} from '../../DepthGame';

export const PRESENTATION_LIMITS = Object.freeze({windowMs: 250, receipts: 20, statusEffects: 2});
type Receipt = {effect: GameEffect; emitted: boolean};

const CRIT_PRIORITY: Readonly<Record<NonNullable<GameEffect['critKind']>, number>> = Object.freeze({
  finisher: 9,
  'fifth-rail': 8,
  precision: 7,
  'weak-plate': 6,
  brittle: 5,
  redline: 4,
  'bull-rush': 3,
  ambush: 2,
  exposed: 1,
});

const hasPriorityFlag = (effect: GameEffect): boolean =>
  Boolean(effect.lethal || effect.plateBroken || effect.exposedHit || effect.critKind);

/** Bounded presentation-only receipts; authoritative damage and run statistics stay upstream. */
export class PresentationBudget {
  private elapsed = 0;
  private statusEffects = 0;
  private receipts = new Map<string, Receipt>();

  constructor(private output: (effect: GameEffect) => void) {}

  /** Forget the previous room without replaying its delayed feedback. */
  reset(): void {
    this.elapsed = this.statusEffects = 0;
    this.receipts.clear();
  }

  /** Advance using normal simulation time; paused time must not be supplied. */
  update(ms: number): void {
    if (!Number.isFinite(ms) || ms <= 0) return;
    const next = this.elapsed + ms % PRESENTATION_LIMITS.windowMs;
    if (ms >= PRESENTATION_LIMITS.windowMs || next >= PRESENTATION_LIMITS.windowMs) {
      this.flush();
      this.receipts.clear();
      this.statusEffects = 0;
    }
    this.elapsed = next % PRESENTATION_LIMITS.windowMs;
  }

  /** Flush selected keys once; an early flush does not replenish this window's budget. */
  flush(): void {
    for (const receipt of this.receipts.values()) {
      if (receipt.emitted) continue;
      receipt.emitted = true;
      this.output(receipt.effect);
    }
  }

  /** Preserve native/lifecycle feedback promptly and coalesce selected repeated damage receipts. */
  push(effect: GameEffect): void {
    if ((effect.type === 'hit' || effect.type === 'acid')
      && (effect.source === 'ability' || effect.source === 'status' || effect.source === 'boon')
      && Number.isSafeInteger(effect.targetId) && Number.isFinite(effect.damage) && effect.damage! > 0) {
      const key = `${effect.targetId}:${effect.source}`, old = this.receipts.get(key);
      if (old) {
        if (!old.emitted) {
          old.effect.damage = (old.effect.damage ?? 0) + effect.damage!;
          if (old.effect.absorbedByArmor !== undefined || effect.absorbedByArmor !== undefined) {
            old.effect.absorbedByArmor = (old.effect.absorbedByArmor ?? 0) + (effect.absorbedByArmor ?? 0);
          }
          if (old.effect.healthDamage !== undefined || effect.healthDamage !== undefined) {
            old.effect.healthDamage = (old.effect.healthDamage ?? 0) + (effect.healthDamage ?? 0);
          }
          if (effect.overkill !== undefined) {
            old.effect.overkill = Math.max(old.effect.overkill ?? 0, effect.overkill);
          }
          old.effect.lethal = old.effect.lethal || effect.lethal;
          if (effect.plateBroken) old.effect.plateBroken = true;
          if (effect.exposedHit) old.effect.exposedHit = true;
          if (effect.critKind && (!old.effect.critKind || CRIT_PRIORITY[effect.critKind] >= CRIT_PRIORITY[old.effect.critKind])) {
            old.effect.critKind = effect.critKind;
            old.effect.critMultiplier = effect.critMultiplier;
          }
          old.effect.x = effect.x; old.effect.y = effect.y;
          if (effect.hitNormal) old.effect.hitNormal = effect.hitNormal;
        } else if (hasPriorityFlag(effect)) {
          // Never drop lethal, plate-break, exposed or crit signals even after a window receipt already flushed.
          this.output(effect);
          return;
        }
      } else if (this.receipts.size < PRESENTATION_LIMITS.receipts) {
        this.receipts.set(key, {effect: {...effect}, emitted: false});
      } else if (hasPriorityFlag(effect)) {
        this.output(effect);
        return;
      }
      if (effect.lethal) this.flush();
      return;
    }
    if (effect.type === 'boon' && (effect.boon === 'frost' || effect.boon === 'burn' || effect.boon === 'poison') && (effect.meta?.tier ?? 0) < 2) {
      if (this.statusEffects >= PRESENTATION_LIMITS.statusEffects) return;
      this.statusEffects++;
    }
    if (effect.type === 'corpse' || effect.type === 'hurt'
      || (effect.type === 'ability' && effect.ability?.phase !== 'tick' && effect.ability?.phase !== 'link')) this.flush();
    this.output(effect);
  }
}
