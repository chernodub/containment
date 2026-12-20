import { RENDER_BUDGET } from '../FrameBudget';

const HD_PIXELS = 1920 * 1080;

/** Presentation timing only. Fixed steps, menus and recovery supply no samples. */
export class AdaptiveResolution {
  private currentScale = 1;
  private canvasScale = 1;
  private active = false;
  private readonly samples = new Float32Array(60);
  private cursor = 0;
  private count = 0;
  private total = 0;
  private misses = 0;
  private cleanSeconds = 0;
  private holdSeconds = 0;
  private fast = false;
  private initial = true;
  private hdScale = 1;

  minimumScale: number = RENDER_BUDGET.adaptiveMinScale;

  get scale(): number { return this.currentScale; }
  get outputScale(): number { return this.canvasScale; }
  get enabled(): boolean { return this.active; }
  get snapshot() {
    return { enabled: this.active, scale: this.currentScale, outputScale: this.outputScale,
      highRefresh: this.fast, missesLast60: this.misses, source: 'frame' as const };
  }

  setEnabled(enabled: boolean): void {
    if (enabled === this.active) return;
    this.active = enabled;
    this.reset();
  }

  setPixels(pixels: number): void {
    const hdScale = Math.min(1, Math.sqrt(HD_PIXELS / Math.max(1, pixels)));
    if (hdScale === this.hdScale) return;
    this.hdScale = hdScale;
    this.reset();
  }

  reset(): void {
    this.currentScale = this.canvasScale = 1;
    this.initial = true;
    this.clearHistory();
    this.holdSeconds = 0;
  }

  clearHistory(): void {
    this.cursor = this.count = this.total = this.misses = this.cleanSeconds = 0;
  }

  private settleAfterResize(): void {
    // Queued frames still reflect the previous size, even on the first
    // transition from the native canvas to the combat resolution.
    this.clearHistory();
    this.holdSeconds = .35;
  }

  /** Size the opening backdrop for the first 120 Hz frame without counting
   * menu intervals as combat samples. Keep the output canvas native. */
  prepareFastDisplay(): boolean {
    if (!this.active || !this.initial) return false;
    this.initial = false;
    const start = 1.2 * this.hdScale;
    if (this.currentScale <= start) return false;
    this.currentScale = start;
    this.settleAfterResize();
    return true;
  }

  update(frameMs: number, fast: boolean, canGrow: boolean): boolean {
    if (!this.active || !Number.isFinite(frameMs) || frameMs <= 0) return false;
    if (fast !== this.fast) {
      this.fast = fast;
      this.clearHistory();
    }
    // Resumes and direct starts may have no opening draft.
    if (fast && this.prepareFastDisplay()) return true;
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
    this.cleanSeconds = mean < interval * (fast ? 1.025 : 1.05) ? this.cleanSeconds + elapsed : 0;
    // Keep the 75% floor at 1080p and below. Dense displays may trade
    // excess device pixels for cadence before reducing scene detail.
    const floor = this.minimumScale * this.hdScale;
    const recoveryStep = .05 * this.hdScale;
    const dense = fast && this.currentScale > 1.1 * this.hdScale;
    // At least five missed refreshes in twelve samples can justify an
    // early move. Wait for the full window for smaller corrections.
    const early = dense && this.count >= 12 && this.misses >= 5 && mean > interval * 1.35;
    const overloaded = this.count >= 24 && mean > interval * (fast ? 1.065 : 1.12);
    if ((early || overloaded) && this.currentScale > floor) {
      const step = mean > interval * 1.45 ? .15 : .075;
      let next = this.currentScale - step;
      // On a dense, fast display each intermediate size reallocates the
      // entire post chain. Use the measured rate to shed excess pixels
      // in one move. A linear scale change leaves room for fixed costs
      // and the larger FXAA output. Keep small steps near HD and below.
      if (dense) {
        const estimate = this.currentScale * interval / mean;
        const aligned = Math.round(estimate / recoveryStep) * recoveryStep;
        const target = 1.1 * this.hdScale;
        next = Math.min(next, mean > interval * 1.75 ? target : Math.max(target, aligned));
      }
      this.currentScale = Math.max(floor, next);
    } else if (fast && overloaded && this.count === this.samples.length &&
        this.currentScale <= floor && this.canvasScale > this.hdScale) {
      // Changing the browser drawing buffer under load can block for several
      // refreshes. The filtered upscale can present sub-HD scenes directly.
      // Only shrink the canvas if a full window at the scene floor is still slow.
      this.canvasScale = this.hdScale;
    } else if (canGrow && this.cleanSeconds >= 6 && this.currentScale < RENDER_BUDGET.adaptiveMaxScale) {
      this.currentScale = Math.min(RENDER_BUDGET.adaptiveMaxScale, this.currentScale + recoveryStep);
    } else return false;
    // At high refresh, regrow with headroom only when the scene no longer fits.
    if (!fast || this.currentScale > this.canvasScale) {
      this.canvasScale = Math.min(1, this.currentScale / this.minimumScale);
    }
    this.settleAfterResize();
    return true;
  }
}
