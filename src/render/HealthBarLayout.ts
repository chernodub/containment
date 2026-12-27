import { Matrix4, type Camera, type Object3D } from 'three';
import { CreatureContour } from './OriginalCreatureAnatomy';
import type { HealthBarEntry } from './EnemyHealthBars';

type Rail = { id?: number; frame: number; x: number };
export type ScreenBounds = { left: number; top: number; right: number; bottom: number };

/** Let the bar follow its owner's shoulders around a nearby face. All
 * geometry stays in CSS pixels and only the side offset carries over. */
export class HealthBarLayout {
  readonly bodies: CreatureContour[];
  private readonly vp = new Matrix4();
  private readonly spans: Float32Array;
  private history = new WeakMap<Object3D, Rail>();
  private frame = 0;
  private step = 0;
  private width = 0;
  private player?: ScreenBounds;
  private length = 0;

  constructor(capacity: number) {
    this.bodies = Array.from({length: capacity}, () => new CreatureContour());
    this.spans = new Float32Array((capacity * 2 + 1) * 3);
  }

  clear() { this.history = new WeakMap(); }

  begin(entries: HealthBarEntry[], camera: Camera, width: number, height: number, dt: number, player?: ScreenBounds) {
    this.vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frame++;
    this.width = width;
    this.step = dt;
    this.player = player;
    this.length = 0;
    for (let i=0; i<entries.length && i<this.bodies.length; i++) {
      const root = entries[i].actor;
      if (root) {
        this.bodies[i].project(root, this.vp, width, height);
        this.length = i+1;
      } else {
        this.bodies[i].top = Infinity;
      }
    }
  }

  offset(e: HealthBarEntry, body: CreatureContour, cx: number, rects: Float32Array, at: number) {
    if (!e.actor || !Number.isFinite(body.top)) return 0;
    const left=rects[at], top=rects[at+1], right=rects[at+2], bottom=rects[at+3];
    // Keep crowned targets aligned with their crest. Never move beyond the
    // body, or introduce clipping at the edge of the viewport.
    const limit = e.marked ? 12 : 60;
    const badge = (e.power || e.protected) && !e.marked ? 11 : 0;
    // At least one edge should still point to the upper 14px of this
    // silhouette. A trailing leg alone is a poor anchor for a health bar.
    const crownLeft = body.minSum - body.top - 14;
    const crownRight = body.maxDiff + body.top + 14;
    const lo = Math.min(0, Math.max(-limit, body.left-cx+4, crownLeft-right, 3-left));
    const hi = Math.max(0, Math.min(limit+badge, body.right-cx-4+badge, crownRight-left, this.width-3-right));
    const spans=this.spans;
    let n=0;
    for (let i=0; i<this.length; i++) {
      const b=this.bodies[i];
      if (b===body || b.top>bottom+4 || b.bottom<top-4 || b.left>right+hi+5 || b.right<left+lo-5) continue;
      // Intersect a horizontal strip with the four diagonal silhouette planes.
      spans[n++]=Math.max(b.left, b.minSum-bottom, b.minDiff+top)-5;
      spans[n++]=Math.min(b.right, b.maxSum-top, b.maxDiff+bottom)+5;
      spans[n++]=Math.min(1,(Math.min(b.bottom-top,bottom-b.top)+4)/10);
    }
    const p=this.player;
    if (p && p.top<bottom && p.bottom>top && p.left<right+hi && p.right>left+lo) {
      spans[n++]=p.left; spans[n++]=p.right; spans[n++]=3;
    }
    for (let i=0; i<at; i+=4) {
      if (rects[i+1]>bottom+2 || rects[i+3]<top-2 || rects[i]>right+hi+3 || rects[i+2]<left+lo-3) continue;
      spans[n++]=rects[i]-3; spans[n++]=rects[i+2]+3; spans[n++]=4;
    }

    let rail=this.history.get(e.actor);
    if (!rail) {
      rail={frame:-1,x:0};
      this.history.set(e.actor,rail);
    }
    const follow=rail.id===e.id && rail.frame===this.frame-1;
    const last=follow ? rail.x : 0;
    // Minimise covered width, with a small preference for the previous side.
    // Fixed samples bound work even when a whole hatch opens in one spot.
    let target=0, best=Infinity;
    if (n) for (let i=0; i<=16 && best>0; i++) {
      const x=i<=8 ? lo*i/8 : hi*(i-8)/8;
      const midpoint=(left+right)*.5+x;
      let cost=Math.abs(x)*.23+Math.abs(x-last)*.21;
      for (let j=0; j<n && cost<best; j+=3) {
        const overlap=Math.min(right+x,spans[j+1])-Math.max(left+x,spans[j]);
        if (overlap<=0) continue;
        // A toe is preferable to the centre of a face, even when neither
        // side can get completely clear.
        const distance=Math.abs(midpoint-(spans[j]+spans[j+1])*.5);
        cost+=overlap*spans[j+2]*(1+Math.max(0,.6-.012*distance));
      }
      if (cost<best) { target=x; best=cost; }
    }
    // Ease back more slowly than we move out of an approaching creature's way.
    const travel=(target===0 ? 145 : 266)*this.step;
    const change=(target-last)*(1-Math.exp(-18*this.step));
    rail.x=follow ? last+Math.max(-travel,Math.min(travel,change)) : target;
    rail.id=e.id;
    rail.frame=this.frame;
    return rail.x;
  }
}
