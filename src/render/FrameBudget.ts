let renderDiagnostics: (()=>unknown) | undefined;
/** Presentation diagnostics are folded into the existing public performance snapshot. */
export function setRenderDiagnostics(provider?:()=>unknown):void { renderDiagnostics=provider; }
/** Follow display callbacks up to 120 Hz in combat. Other screens keep their
 * existing ceiling. Carry fractional time on faster displays without issuing
 * catch-up draws after a stall or throwing away simulation time. */
export class FramePacer {
  private previous: number | null = null;
  private next = 0;
  private period = 0;
  private fastUntil = 0;
  private fastSamples = 0;

  get highRefresh(): boolean { return this.previous !== null && this.previous < this.fastUntil; }

  reset(): void {
    this.previous = null;
    this.next = this.fastUntil = this.fastSamples = 0;
  }

  sample(now: number, combat = true): number | null {
    const period = 1000 / (combat ? 120 : 60);
    if (this.previous === null || this.period !== period) {
      this.next = now;
      this.period = period;
      this.fastUntil = this.fastSamples = 0;
    }
    // Carry up to 2 ms of early presentation across jittery refresh boundaries.
    if (now < this.next - 2) return null;
    const elapsed = this.previous === null ? period : Math.max(0, now - this.previous);
    // A single short interval after a late callback is common even at 60 Hz.
    // Wait for a sustained cadence and bridge intermittent missed refreshes.
    this.fastSamples = combat && this.previous !== null && elapsed < 15 ? this.fastSamples + 1 : 0;
    if (this.fastSamples >= 2) this.fastUntil = now + 250;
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
