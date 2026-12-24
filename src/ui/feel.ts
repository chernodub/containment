import type {GameEffect} from '../DepthGame';

export const PRESENTATION_STEP_MS = 1000 / 60;
export type FeelContext = Readonly<{dashing: boolean; critical: boolean; remaining: number}>;

/** Wall time changes pacing only. Every simulation callback receives the same fixed step. */
export class GameFeel {
  private stopMs = 0;
  private slowMs = 0;
  private remainder = 0;
  private enabled = true;
  private slowArmed = false;
  private hadThreats = false;
  private rifleCooldownMs = 0;

  setEnabled(value: boolean): void { if (this.enabled !== value) this.reset(); this.enabled = value; }
  // Hold on the impact pose during hit-stop, even if a partial tick was pending.
  get interpolation(): number { return this.stopMs > 0 ? 1 : Math.min(1, this.remainder / PRESENTATION_STEP_MS); }
  get renderScale(): number {
    if (!this.enabled) return 1;
    if (this.stopMs > 0) return 0.08;
    return this.slowMs > 0 ? .3 : 1;
  }
  get snapshot() { return {hitStopMs: this.stopMs, slowMotionMs: this.slowMs, remainderMs: this.remainder}; }
  reset(): void { this.stopMs = this.slowMs = this.remainder = 0; this.slowArmed = false; this.hadThreats = false; this.rifleCooldownMs = 0; }

  /** Bounded impact pause. A dash or critical-health escape cancels any pending freeze. */
  effect(event: GameEffect, context: FeelContext): void {
    if (!this.enabled || context.dashing || context.critical) return;
    if (event.type === 'hit' && event.weapon && event.damage) {
      if (event.weapon === 'rifle') {
        if ((event.plateBroken || event.precision || event.critKind || event.lethal) && this.rifleCooldownMs <= 0) {
          this.stopMs = Math.max(this.stopMs, 18);
          this.rifleCooldownMs = 120;
        }
      } else if (event.weapon === 'shotgun' || event.weapon === 'rocket') {
        // A volley pauses once at its strongest contact.
        if (event.lethal || event.plateBroken) this.stopMs = Math.max(this.stopMs, 34);
        else if (event.weapon === 'shotgun' && (event.pellets ?? 0) >= 4) this.stopMs = Math.max(this.stopMs, 22);
      } else if (event.plateBroken || event.lethal || event.precision || event.critKind) {
        this.stopMs = Math.max(this.stopMs, event.plateBroken ? 34 : event.precision ? 32 : 17);
      }
    }
    const heavy = event.type === 'ability' && ['impact', 'burst'].includes(event.ability?.phase ?? '')
      || event.type === 'wall-slam' || event.type === 'corpse' && event.elite
      || !!event.lethal && (event.weapon === 'rocket' || event.source === 'ability');
    if (heavy) this.stopMs = Math.min(90, Math.max(this.stopMs, event.elite ? 65 : 40));
    this.observeThreats(context);
  }

  /** Read the authoritative threat count, including queued waves and the boss. */
  private observeThreats(context: FeelContext): void {
    if (context.remaining > 0) this.hadThreats = true;
    if (this.enabled && !context.dashing && !context.critical && this.hadThreats && context.remaining === 0 && !this.slowArmed) {
      this.slowMs = 420; this.slowArmed = true;
    }
  }

  /** Accumulate scaled wall time, preserving step order and input-to-step replay identity. */
  advance(wallMs: number, context: FeelContext, step: (ms: number) => void): number {
    if (!Number.isFinite(wallMs) || wallMs <= 0) return 0;
    this.observeThreats(context);
    let available = Math.min(50, wallMs);
    if (this.rifleCooldownMs > 0) this.rifleCooldownMs = Math.max(0, this.rifleCooldownMs - available);
    if (context.dashing || context.critical) this.stopMs = 0;
    if (this.enabled && this.stopMs > 0) {
      const held = Math.min(available, this.stopMs);
      this.stopMs -= held; available -= held;
      // A previous multi-step frame may have deferred whole steps. Keep that
      // backlog untouched until the stop has actually expired.
      if (this.stopMs > 0) return 0;
    }
    let scaled = available;
    if (this.enabled && this.slowMs > 0) {
      const slow = Math.min(available, this.slowMs);
      this.slowMs -= slow; scaled -= slow * .7;
    }
    this.remainder += scaled;
    let steps = 0;
    while (this.remainder + 1e-7 >= PRESENTATION_STEP_MS) {
      this.remainder = Math.max(0, this.remainder - PRESENTATION_STEP_MS);
      step(PRESENTATION_STEP_MS); steps++;
      // An impact emitted during this step must stop the next step in this very frame.
      if (this.enabled && this.stopMs > 0) break;
    }
    return steps;
  }
}
