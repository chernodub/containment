import { RENDER_BUDGET } from '../FrameBudget';

/** Presentation timing only. Fixed steps, menus and recovery supply no samples. */
export class AdaptiveResolution {
  private currentScale = 1;
  private active = false;
  private readonly samples = new Float32Array(60);
  private cursor = 0;
  private count = 0;
  private total = 0;
  private misses = 0;
  private cleanSeconds = 0;
  private holdSeconds = 0;
  private fast = false;

  minimumScale: number = RENDER_BUDGET.adaptiveMinScale;

  get scale(): number { return this.currentScale; }
  get enabled(): boolean { return this.active; }
  get snapshot() {
    return { enabled: this.active, scale: this.currentScale, outputScale: 1,
      highRefresh: this.fast, missesLast60: this.misses, source: 'frame' as const };
  }

  setEnabled(enabled: boolean): void {
    if (enabled === this.active) return;
    this.active = enabled;
    this.reset();
  }

  reset(): void {
    this.currentScale = RENDER_BUDGET.adaptiveMaxScale;
    this.clearHistory();
  }

  clearHistory(): void {
    this.cursor = this.count = this.total = this.misses = this.cleanSeconds = 0;
    // The first few frames after room preparation, a refresh change or a
    // target resize include queued work from before the transition.
    this.holdSeconds = .35;
  }

  update(frameMs: number, fast: boolean, canGrow: boolean): boolean {
    if (!this.active || !Number.isFinite(frameMs) || frameMs <= 0) return false;
    if (fast !== this.fast) {
      this.fast = fast;
      this.clearHistory();
    }
    const elapsed = Math.min(frameMs / 1000, .05);
    if (this.holdSeconds > 0) {
      this.holdSeconds -= elapsed;
      return false;
    }

    // Average several refreshes so a 144 Hz display's natural pattern of
    // short and long intervals at the 120 Hz cap doesn't count as overload.
    // Bound a hitch to two intervals. A single stall cannot cause a resize.
    const interval = 1000 / (fast ? 120 : 60);
    const miss = interval * 1.5;
    if (this.count === this.samples.length) {
      this.total -= this.samples[this.cursor];
      this.misses -= Number(this.samples[this.cursor] > miss);
    } else this.count++;
    this.samples[this.cursor] = Math.min(frameMs, interval * 2);
    this.total += this.samples[this.cursor];
    this.misses += Number(this.samples[this.cursor] > miss);
    this.cursor = (this.cursor + 1) % this.samples.length;

    const mean = this.total / this.count;
    this.cleanSeconds = mean < interval * 1.05 ? this.cleanSeconds + elapsed : 0;

    // Start at full detail on every display. Only repeated missed frames
    // justify a large correction. Allow ordinary refresh jitter to settle.
    const early = fast && this.count >= 12 && this.misses >= 5 && mean > interval * 1.35;
    const overloaded = this.count === this.samples.length && mean > interval * 1.12;
    if ((early || overloaded) && this.currentScale > this.minimumScale) {
      // Take the larger step immediately on a run of missed refreshes.
      const step = mean > interval * 1.35 ? .15 : .075;
      this.currentScale = Math.max(this.minimumScale, this.currentScale - step);
    } else if (canGrow && this.cleanSeconds >= 3 && this.currentScale < RENDER_BUDGET.adaptiveMaxScale) {
      this.currentScale = Math.min(RENDER_BUDGET.adaptiveMaxScale, this.currentScale + .05);
    } else return false;

    this.clearHistory();
    return true;
  }
}
