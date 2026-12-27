import { SURVEY_POST, STATION_LINK_TUNING } from '../stations';
import type { MutationTarget } from '../MutationRuntime';
import type { Point } from '../types';
import type { StationHandler, StationEvent, StationHost, StationSite } from './events';

const post = Object.fromEntries(SURVEY_POST.stats.map(({key,value})=>[key,value]));
const kiln = STATION_LINK_TUNING['kiln-door'];
const pile = STATION_LINK_TUNING['pile-driver'];
const coldStore = STATION_LINK_TUNING['cold-storage'];
const wire = STATION_LINK_TUNING['ground-wire'];
const distance = (a:Point,b:Point) => Math.hypot(a.x-b.x,a.y-b.y);

type Post = StationSite & {
  staggered:boolean; chargesLeft:number; nextChargeAt:number; jets:number; firedAt?:number;
  shoved?:{at:number; actor:number; angle:number; from:Point};
  coldCharge?:{actor:number};
  shockedPair?:number[];
};

/** The Survey Post: one post at the latest Power placement. Fires 2 charges (1.5 s apart), and hosts Kiln Door, Pile Driver, Cold Storage and Ground Wire. */
export class FieldworksRuntime implements StationHandler {
  private serial = 0;
  private active?: Post;
  private jetReadyAt = 0;
  private pileReadyAt = 0;
  private coldReadyAt = 0;
  private wireReadyAt = 0;
  /** A burning death inside the post's reach, vented on the next step so no strike runs inside another body's damage. */
  private vent?: {actor:number; at:Point; post:Post};

  reset(): void { this.active = undefined; this.vent = undefined; this.serial = 0; this.jetReadyAt = 0; this.pileReadyAt = 0; this.coldReadyAt = 0; this.wireReadyAt = 0; }

  site(): Post | undefined { return this.active; }

  accept(event: StationEvent, host: StationHost): void {
    if (event.kind === 'power-placed') {
      // A new placement moves the post; jets the old one had not fired are lost.
      this.active = {serial:++this.serial,at:{x:event.at.x,y:event.at.y},until:event.now+post.lifetime,staggered:false,chargesLeft:2,nextChargeAt:0,jets:0};
      this.vent = undefined;
      return;
    }
    const site = this.active;
    if (!site || event.now >= site.until) return;
    if (event.kind === 'launch-path' && host.owns('pile-driver') && event.now >= this.pileReadyAt) {
      if (distance(event.to, site.at) <= pile['core radius']) this.pileDriver(site, event.actor, event.now, host);
      return;
    }
    if (event.kind === 'status' && event.status === 'freeze' && host.owns('cold-storage') && !site.coldCharge) {
      const target = host.targets().find(t => t.id === event.actor && t.health > 0);
      if (target && distance(target, site.at) <= coldStore['charge radius'] && host.visible(site.at, target)) {
        site.coldCharge = { actor: target.id };
      }
      return;
    }
    if (event.kind === 'status' && event.status === 'shock' && host.owns('ground-wire') && event.now >= this.wireReadyAt) {
      const target = host.targets().find(t => t.id === event.actor && t.health > 0);
      if (target && distance(target, site.at) <= wire['trigger radius'] && host.visible(site.at, target)) {
        const pair = (site.shockedPair ??= []);
        if (!pair.includes(target.id)) pair.push(target.id);
        if (pair.length >= 2) {
          const [aId, bId] = pair.slice(-2);
          site.shockedPair = [];
          this.groundWire(site, aId, bId, event.now, host);
        }
      }
      return;
    }
    if (event.kind !== 'kill' || !event.burning || this.vent || !host.owns('kiln-door') ||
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
    if (site.coldCharge && host.owns('cold-storage') && now >= this.coldReadyAt) {
      const arrival = host.targets().find(t => t.id > 0 && t.id !== site.coldCharge!.actor && t.health > 0 &&
        !t.arrivalProtected && !host.statuses(t.id).frozen && distance(t, site.at) <= coldStore['trigger radius'] && host.visible(site.at, t));
      if (arrival) {
        site.coldCharge = undefined;
        this.coldStorage(site, arrival, now, host);
      }
    }
    if (site.chargesLeft <= 0 || now < site.nextChargeAt) return;
    const near = host.targets().filter(t=>t.id>0&&t.health>0&&!t.arrivalProtected&&!host.launched(t.id)&&distance(t,site.at)<=post.reach&&host.visible(site.at,t))
      .sort((a,b)=>distance(site.at,a)-distance(site.at,b)||a.id-b.id);
    for (const target of near) {
      const resistant = !!(target.resistant || target.immovable);
      if (!(resistant ? host.deckStagger(target, 350) : host.stagger(target, post.stagger))) continue;
      site.chargesLeft--;
      site.staggered = site.chargesLeft <= 0;
      site.nextChargeAt = now + 1500;
      // Always away from the marine, so a shove never brings a foe closer.
      const player = host.player(), angle = Math.atan2(target.y-player.y, target.x-player.x), from = {x:target.x,y:target.y};
      if (!host.strike('survey-post', target, post.damage).died && !resistant && host.launch(target, {x:Math.cos(angle)*post.shove, y:Math.sin(angle)*post.shove}))
        site.shoved = {at:now, actor:target.id, angle, from};
      host.postPaid(target, target.id);
      return;
    }
  }

  private pileDriver(site:Post, actorId:number, now:number, host:StationHost): void {
    const seed = host.targets().find(t => t.id === actorId && t.health > 0 && !t.arrivalProtected);
    if (!seed) return;
    const stopped = host.controlLaunch(actorId);
    this.pileReadyAt = now + pile.cooldown;
    site.firedAt = now;
    const others = host.targets().filter(t => t.id > 0 && t.id !== seed.id && t.health > 0 && !t.arrivalProtected &&
      distance(t, site.at) <= pile['blast radius'] && host.visible(site.at, t))
      .sort((a, b) => distance(site.at, a) - distance(site.at, b) || a.id - b.id).slice(0, pile['other targets']);
    const hit = [seed, ...others];
    const points = hit.map(t => ({ x: t.x, y: t.y })), shotId = `pile-driver:${site.serial}:${actorId}`;
    let damage = 0;
    for (const target of hit) {
      const res = host.strike('pile-driver', target, pile.damage);
      damage += res.damage;
      if (!res.died && target.id !== seed.id && !target.resistant && !target.immovable) {
        const dx = target.x - site.at.x, dy = target.y - site.at.y, d = Math.hypot(dx, dy) || 1;
        host.launch(target, { x: dx / d * pile.speed, y: dy / d * pile.speed });
      }
    }
    host.effect('impact', site.at, undefined, pile['blast radius'], 340);
    host.settled({ link: 'pile-driver', outcome: `${stopped ? 'Stopped launch, hit' : 'Hit'} ${Math.min(4, hit.length)}`, shotId,
      origin: { x: site.at.x, y: site.at.y }, endpoint: { x: seed.x, y: seed.y }, recipients: hit.map(t => t.id), points, chilled: 0, damage });
  }

  private coldStorage(site:Post, arrival:MutationTarget, now:number, host:StationHost): void {
    this.coldReadyAt = now + coldStore.cooldown;
    site.firedAt = now;
    const blastR = coldStore['blast radius'];
    const hit = host.targets().filter(t => t.id > 0 && t.health > 0 && !t.arrivalProtected &&
      distance(t, site.at) <= blastR && host.visible(site.at, t))
      .sort((a, b) => distance(site.at, a) - distance(site.at, b) || a.id - b.id).slice(0, 5);
    if (!hit.includes(arrival)) hit.unshift(arrival);
    const points = hit.map(t => ({ x: t.x, y: t.y })), shotId = `cold-storage:${site.serial}:${arrival.id}`;
    let damage = 0, chilled = 0;
    for (const target of hit) {
      const res = host.strike('cold-storage', target, coldStore.damage);
      damage += res.damage;
      if (!res.died) {
        if (target.resistant || target.immovable) host.deckStagger(target, coldStore.stagger);
        else if (host.deckFreeze(target, coldStore.freeze)) chilled++;
      }
    }
    host.effect('shatter', site.at, undefined, blastR, 380);
    host.settled({ link: 'cold-storage', outcome: chilled ? 'Froze arrival' : 'Staggered arrival', shotId,
      origin: { x: site.at.x, y: site.at.y }, endpoint: { x: arrival.x, y: arrival.y }, recipients: hit.map(t => t.id), points, chilled, damage });
  }

  private groundWire(site:Post, aId:number, bId:number, now:number, host:StationHost): void {
    const a = host.targets().find(t => t.id === aId && t.health > 0 && !t.arrivalProtected);
    const b = host.targets().find(t => t.id === bId && t.health > 0 && !t.arrivalProtected);
    if (!a || !b || distance(a, b) > wire.length || !host.visible(a, b)) return;
    this.wireReadyAt = now + wire.cooldown;
    site.firedAt = now;
    const dx = b.x - a.x, dy = b.y - a.y, span = Math.hypot(dx, dy) || 1;
    const ux = dx / span, uy = dy / span;
    const lane = host.targets().filter(t => {
      if (t.id <= 0 || t.id === a.id || t.id === b.id || t.health <= 0 || t.arrivalProtected || !host.visible(a, t)) return false;
      const x = t.x - a.x, y = t.y - a.y, along = x * ux + y * uy;
      return along >= 0 && along <= span && Math.abs(x * uy - y * ux) <= wire.width / 2 + t.radius;
    }).sort((x, y) => distance(a, x) - distance(a, y) || x.id - y.id).slice(0, wire['other targets']);
    const hit = [a, b, ...lane];
    const points = hit.map(t => ({ x: t.x, y: t.y })), shotId = `ground-wire:${site.serial}:${a.id}:${b.id}`;
    let damage = 0;
    for (const target of hit) {
      const isEndpoint = target.id === a.id || target.id === b.id;
      const res = host.strike('ground-wire', target, isEndpoint ? wire['endpoint damage'] : wire['lane damage']);
      damage += res.damage;
      if (!res.died) host.shock?.(target, wire.shock, `${shotId}:${target.id}`);
    }
    host.effect('arc', a, b, wire.width / 2, 340);
    host.settled({ link: 'ground-wire', outcome: `Closed wire on ${Math.min(4, Math.max(2, hit.length))}`, shotId,
      origin: { x: a.x, y: a.y }, endpoint: { x: b.x, y: b.y }, recipients: hit.map(t => t.id), points, chilled: 0, damage });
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
