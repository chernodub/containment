let renderDiagnostics: (()=>unknown) | undefined;
/** Presentation diagnostics are folded into the existing public performance snapshot. */
export function setRenderDiagnostics(provider?:()=>unknown):void { renderDiagnostics=provider; }

/** When the GPU falls behind, the browser can accept several stale views
 * before stalling presentation. Track just the last three combat draws. */
export class CombatFrameQueue {
  private readonly fences: (WebGLSync | null)[] = [null, null, null];
  private next = 0;
  private average = 0;
  private active = false;

  constructor(private readonly gl: WebGL2RenderingContext) {}

  busy(): boolean {
    const oldest = this.fences[this.next];
    // A zero timeout only polls. A missing or failed fence lets the frame through.
    return !!oldest && this.gl.clientWaitSync(oldest, 0, 0) === this.gl.TIMEOUT_EXPIRED;
  }

  submitted(frameMs?: number): void {
    if (frameMs === undefined || !Number.isFinite(frameMs)) {
      if (this.average) this.reset();
      return;
    }
    // Avoid sync objects on a healthy high-refresh path. Require a sustained
    // slowdown and a missed 60 Hz refresh before tracking GPU completion.
    this.average += (Math.min(frameMs, 25) - this.average) * .1;
    if (!this.active) {
      if (this.average < 14 || frameMs < 20) return;
      this.active = true;
    } else if (this.average < 11) {
      this.reset();
      return;
    }
    const gl = this.gl;
    const old = this.fences[this.next];
    if (old) gl.deleteSync(old);
    this.fences[this.next] = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    this.next = (this.next + 1) % this.fences.length;
  }

  reset(): void {
    if (this.active) {
      if (!this.gl.isContextLost()) {
        for (const fence of this.fences) if (fence) this.gl.deleteSync(fence);
      }
      this.fences.fill(null);
    }
    this.active = false;
    this.next = this.average = 0;
  }
}

/** Follow display callbacks up to 120 Hz in combat. Other screens keep their
 * existing ceiling. Carry fractional time on faster displays without issuing
 * catch-up draws after a stall or throwing away simulation time. */
export class FramePacer {
  private previous: number | null = null;
  private next = 0;
  private period = 0;
  private lastCallback = 0;
  private refreshLead = 0;
  private fastUntil = 0;
  private deferred = false;
  private shortCallbacks = 0;
  private fastDisplayUntil = 0;

  // Include unpaced callbacks on light screens. A saturated GPU may miss
  // every other refresh from the very first frame of a dense room.
  get fastDisplay(): boolean { return this.lastCallback < this.fastDisplayUntil; }

  get highRefresh(): boolean { return this.previous !== null && this.previous < this.fastUntil; }

  reset(): void {
    this.previous = null;
    this.next = this.fastUntil = this.refreshLead = 0;
    this.shortCallbacks = 0;
  }

  sample(now: number, combat: boolean, queue: CombatFrameQueue): number | null {
    const period = 1000 / (combat ? 120 : 60);
    const gap = now - this.lastCallback;
    this.shortCallbacks = gap > 0 && gap < 9.8 ? this.shortCallbacks + 1 : 0;
    if (this.shortCallbacks >= 3) this.fastDisplayUntil = now + 8000;
    if (this.previous === null || this.period !== period) {
      queue.reset();
      this.deferred = false;
      this.next = now;
      this.period = period;
      this.fastUntil = this.refreshLead = 0;
    } else if (combat) {
      // Measure the display callbacks, including those deferred by the GPU.
      // Mixed 8/17 ms intervals still need interpolation. Require more than
      // one extra half-tick of progress over 60 Hz to reject a lone catch-up
      // callback, and discount old samples so ordinary jitter can't build up.
      const interval = now - this.lastCallback;
      this.refreshLead = Math.max(0, this.refreshLead * .9 + 1000 / 60 - interval);
      if (this.refreshLead >= 12.5 || (now < this.fastUntil && interval < 15)) {
        this.fastUntil = now + 1500;
        this.refreshLead = 0;
      }
    }
    this.lastCallback = now;
    // Carry up to 2 ms of early presentation across jittery refresh boundaries.
    if (now < this.next - 2) return null;
    const elapsed = this.previous === null ? period : Math.max(0, now - this.previous);
    // Defer only on a fast callback. Never hold a regular 60 Hz tick or
    // advance the clock while waiting for an earlier submission.
    this.deferred = combat && elapsed < (this.deferred ? 20 : 13) && queue.busy();
    if (this.deferred) return null;
    this.previous = now;
    this.next = (now - this.next >= period ? now : this.next) + period;
    return elapsed / 1000;
  }
}
export type GraphicsTier='high'|'low';

/** Local, on-demand diagnostics. No per-frame logging, network calls, or HUD allocation. */
export class FrameDiagnostics {
 private frame=new Float32Array(120);private update=new Float32Array(120);private render=new Float32Array(120);private cursor=0;private count=0;private stalls=0;
 record(frameMs:number,updateMs:number,renderMs:number){const i=this.cursor++%120;this.frame[i]=frameMs;this.update[i]=updateMs;this.render[i]=renderMs;this.count=Math.min(120,this.count+1);if(frameMs>50)this.stalls++;}
 get snapshot(){const stats=(a:Float32Array)=>{const values=Array.from(a.subarray(0,this.count)).sort((a,b)=>a-b);return{average:values.reduce((n,x)=>n+x,0)/(values.length||1),p95:values[Math.max(0,Math.ceil(values.length*.95)-1)]??0};};return{renderPipeline:renderDiagnostics?.(),samples:this.count,stallsOver50ms:this.stalls,frameMs:stats(this.frame),updateMs:stats(this.update),renderSubmissionMs:stats(this.render)};}
}

/** Deterministic resource guards and measured desktop timing acceptance targets. */
export const RENDER_BUDGET = Object.freeze({
 highFrameP50Ms: 16.7,
 highFrameP95Ms: 20,
 lowFrameP50Ms: 16.7,
 // Adaptive operating point, not the external frame acceptance limit. Keep
 // The controller starts shedding load 0.5ms below this operating point.
 gpuTargetMs: 16.5,
 drawCalls: 330,
 programs: 400,
 materialFamilies: 160,
 compilePasses: 12,
 preparationMs: 3000,
 adaptiveMinScale: .75,
 adaptiveMaxScale: 1,
});
