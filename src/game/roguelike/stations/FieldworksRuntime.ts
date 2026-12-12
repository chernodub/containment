import { SURVEY_POST, STATION_LINK_TUNING } from '../stations';
import type { MutationTarget } from '../MutationRuntime';
import type { Point } from '../types';
import type { StationHandler, StationEvent, StationHost, StationSite } from './events';

const post = Object.fromEntries(SURVEY_POST.stats.map(({key,value})=>[key,value]));
const kiln = STATION_LINK_TUNING['kiln-door'];
const distance = (a:Point,b:Point) => Math.hypot(a.x-b.x,a.y-b.y);

type Post = StationSite & {staggered:boolean; jets:number; firedAt?:number; shoved?:{at:number; actor:number; angle:number; from:Point}};

/** The Survey Post: one post at the latest Power placement. It staggers and shoves the first foe that comes close, and Kiln Door vents through it. */
export class FieldworksRuntime implements StationHandler {
  private serial = 0;
  private active?: Post;
  private jetReadyAt = 0;
  /** A burning death inside the post's reach, vented on the next step so no strike runs inside another body's damage. */
  private vent?: {actor:number; at:Point; post:Post};

  reset(): void { this.active = undefined; this.vent = undefined; this.serial = 0; this.jetReadyAt = 0; }

  site(): Post | undefined { return this.active; }

  accept(event: StationEvent, host: StationHost): void {
    if (event.kind === 'power-placed') {
      // A new placement moves the post; jets the old one had not fired are lost.
      this.active = {serial:++this.serial,at:{x:event.at.x,y:event.at.y},until:event.now+post.lifetime,staggered:false,jets:0};
      this.vent = undefined;
      return;
    }
    const site = this.active;
    if (event.kind !== 'kill' || !event.burning || !site || this.vent || event.now >= site.until || !host.owns('kiln-door') ||
      site.jets >= kiln['jets per post'] || event.now < this.jetReadyAt ||
      distance(event.at, site.at) > kiln['trigger radius'] || !host.visible(site.at, event.at)) return;
    this.vent = {actor:event.actor, at:{x:event.at.x,y:event.at.y}, post:site};
  }

  advance(now: number, host: StationHost): void {
    const vent = this.vent;
    this.vent = undefined;
    if (vent) this.kilnDoor(vent, now, host);
    const site = this.active;
    if (!site) return;
    if (now >= site.until) { this.active = undefined; return; }
    if (site.staggered) return;
    const near = host.targets().filter(t=>t.id>0&&t.health>0&&!t.arrivalProtected&&!host.launched(t.id)&&distance(t,site.at)<=post.reach&&host.visible(site.at,t))
      .sort((a,b)=>distance(site.at,a)-distance(site.at,b)||a.id-b.id);
    for (const target of near) {
      if (!host.stagger(target, post.stagger)) continue;
      site.staggered = true;
      // Always away from the marine, so a shove never brings a foe closer.
      const player = host.player(), angle = Math.atan2(target.y-player.y, target.x-player.x), from = {x:target.x,y:target.y};
      if (!host.strike('survey-post', target, post.damage).died && host.launch(target, {x:Math.cos(angle)*post.shove, y:Math.sin(angle)*post.shove}))
        site.shoved = {at:now, actor:target.id, angle, from};
      host.postPaid(target, target.id);
      return;
    }
  }

  /** A jet from the post through the death and on. Nothing fires, and no jet is spent, when nobody stands in its way. */
  private kilnDoor(vent: {actor:number; at:Point; post:Post}, now: number, host: StationHost): void {
    const from = vent.post.at;
    let dx = vent.at.x-from.x, dy = vent.at.y-from.y, span = Math.hypot(dx, dy);
    if (span < 1) return;
    dx /= span; dy /= span;
    const hit:MutationTarget[] = host.targets()
      .filter(t=>t.id>0&&t.id!==vent.actor&&t.health>0&&!t.arrivalProtected)
      .map(target=>{const x=target.x-from.x,y=target.y-from.y;return {target,along:x*dx+y*dy,off:Math.abs(x*dy-y*dx)};})
      .filter(entry=>entry.along>=0&&entry.along<=kiln['jet length']&&entry.off<=kiln['jet width']/2+entry.target.radius&&host.visible(from,entry.target))
      .sort((a,b)=>a.along-b.along||a.target.id-b.target.id).slice(0,kiln.targets).map(entry=>entry.target);
    if (!hit.length) return;
    vent.post.jets++;
    vent.post.firedAt = now;
    this.jetReadyAt = now + kiln.cooldown;
    const points = hit.map(t=>({x:t.x,y:t.y})), shotId = `kiln-door:${vent.post.serial}:${vent.post.jets}`;
    let damage = 0;
    for (const target of hit) {
      const result = host.strike('kiln-door', target, kiln.damage);
      damage += result.damage;
      if (!result.died) host.ignite(target, kiln['tick damage'], kiln.burn, `${shotId}:${target.id}`);
    }
    host.effect('combustion', vent.at, undefined, 40, 360);
    host.settled({link:'kiln-door',outcome:`Vented through ${hit.length<4?hit.length:'4+'}`,shotId,origin:{x:from.x,y:from.y},
      endpoint:{x:from.x+dx*kiln['jet length'],y:from.y+dy*kiln['jet length']},recipients:hit.map(t=>t.id),points,chilled:0,damage});
  }
}
