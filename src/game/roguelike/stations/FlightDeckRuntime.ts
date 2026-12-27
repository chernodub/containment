import { RETURN_PAD, STATION_LINK_TUNING } from '../stations';
import type { Point } from '../types';
import type { StationHandler, StationEvent, StationHost, StationSite } from './events';
import type { MutationTarget } from '../MutationRuntime';

const pad = Object.fromEntries(RETURN_PAD.stats.map(({key,value})=>[key,value]));
const cold = STATION_LINK_TUNING['cold-crossing'];
const fire = STATION_LINK_TUNING.firebreak;
const rebound = STATION_LINK_TUNING.rebound;
const loop = STATION_LINK_TUNING['loop-current'];
const distance = (a:Point,b:Point) => Math.hypot(a.x-b.x,a.y-b.y);

type Pad = StationSite & {
  landing:Point; spent:boolean; entries:number; paidLaneUntil?:number; armedAt:number; firedAt?:number;
  rebounded?:Set<number>; shockedAt?:Point; shockedActor?:number; loopFired?:boolean;
};
export class FlightDeckRuntime implements StationHandler {
  private active?: Pad;
  private serial = 0;
  private fireReadyAt = 0;
  private reboundReadyAt = 0;
  private loopReadyAt = 0;

  site() { return this.active; }
  reset() { this.active = undefined; this.serial = 0; this.fireReadyAt = 0; this.reboundReadyAt = 0; this.loopReadyAt = 0; }
  /** Firebreak's trap: once the pad is armed, a burning body that reaches it sets it off. */
  advance(now: number, host: StationHost) {
    if (this.active && now >= this.active.until) this.active = undefined;
    const site = this.active;
    if (!site || !this.fireReady(site, now, host)) return;
    const seed = this.burningNear(site, host, fire['trap radius']);
    if (seed) this.firebreak(site, seed, now, host);
  }

  private fireReady(site:Pad, now:number, host:StationHost) {
    return site.firedAt===undefined && now>=site.armedAt && now>=this.fireReadyAt && host.owns('firebreak');
  }

  /** The nearest burning body the pad can see within `reach` of it. */
  private burningNear(site:Pad, host:StationHost, reach:number) {
    return host.targets()
      .filter(t=>t.id>0&&t.health>0&&!t.arrivalProtected&&distance(t,site.at)<=reach&&host.statuses(t.id).burning&&host.visible(site.at,t))
      .sort((a,b)=>distance(site.at,a)-distance(site.at,b)||a.id-b.id)[0];
  }

  /** Two flame jets from the pad, across the dash that laid it. The body that set it off takes the heaviest hit. */
  private firebreak(site:Pad, seed:MutationTarget, now:number, host:StationHost) {
    site.firedAt = now;
    this.fireReadyAt = now + fire.cooldown;
    const dx=site.landing.x-site.at.x, dy=site.landing.y-site.at.y, span=Math.hypot(dx,dy)||1;
    const across={x:-dy/span,y:dx/span};
    const others=host.targets().filter(t=>t.id>0&&t.id!==seed.id&&t.health>0&&!t.arrivalProtected&&host.visible(site.at,t));
    const hit:MutationTarget[]=[seed];
    // The body that set it off stands in one of the jets and takes one of its places.
    const seedSide=(seed.x-site.at.x)*across.x+(seed.y-site.at.y)*across.y>=0?1:-1;
    for(const side of [1,-1]){
      const jet=others.filter(t=>!hit.includes(t)).map(target=>{
        const x=target.x-site.at.x, y=target.y-site.at.y;
        return {target,along:(x*across.x+y*across.y)*side,off:Math.abs(x*across.y-y*across.x)};
      }).filter(entry=>entry.along>=0&&entry.along<=fire['jet length']&&entry.off<=fire['jet width']/2+entry.target.radius)
        .sort((a,b)=>a.along-b.along||a.target.id-b.target.id).slice(0,fire['targets per jet']-(side===seedSide?1:0));
      hit.push(...jet.map(entry=>entry.target));
    }
    const points=hit.map(t=>({x:t.x,y:t.y})), shotId=`firebreak:${site.serial}`;
    let damage=0;
    for(const [index,target] of hit.entries()){
      const result=host.strike('firebreak',target,index?fire.damage:fire['first foe damage']);
      damage+=result.damage;
      if(!result.died)host.ignite(target,fire['tick damage'],fire.burn,`${shotId}:${target.id}`);
    }
    host.effect('combustion',points[0],undefined,46,420);
    host.settled({link:'firebreak',outcome:`Caught ${hit.length<4?hit.length:'4+'} crosswise`,shotId,origin:{x:site.at.x,y:site.at.y},
      endpoint:{x:site.at.x+across.x*fire['jet length'],y:site.at.y+across.y*fire['jet length']},
      recipients:hit.map(t=>t.id),points,chilled:0,damage});
  }

  /** Rebound: launched foe crosses the pad -> redirect toward landing and strike foes in the lane. */
  private handleRebound(site:Pad, actorId:number, now:number, host:StationHost) {
    if (now < this.reboundReadyAt) return;
    const seed = host.targets().find(t => t.id === actorId && t.health > 0 && !t.arrivalProtected);
    if (!seed) return;
    (site.rebounded ??= new Set()).add(actorId);
    this.reboundReadyAt = now + rebound.cooldown;
    const dx = site.landing.x - seed.x, dy = site.landing.y - seed.y, span = Math.hypot(dx, dy) || 1;
    const ux = dx / span, uy = dy / span;
    const redirected = host.controlLaunch(actorId, { x: ux * rebound.speed, y: uy * rebound.speed });
    const laneTargets = host.targets().filter(t => {
      if (t.id <= 0 || t.id === seed.id || t.health <= 0 || t.arrivalProtected || !host.visible(seed, t)) return false;
      const x = t.x - seed.x, y = t.y - seed.y, along = x * ux + y * uy;
      return along >= 0 && along <= rebound.length && Math.abs(x * uy - y * ux) <= rebound.width / 2 + t.radius;
    }).sort((a, b) => distance(seed, a) - distance(seed, b) || a.id - b.id).slice(0, rebound['other targets']);
    const hit = [seed, ...laneTargets];
    const points = hit.map(t => ({ x: t.x, y: t.y })), shotId = `rebound:${site.serial}:${actorId}`;
    let damage = 0;
    for (const target of hit) damage += host.strike('rebound', target, rebound.damage).damage;
    host.effect('impact', seed, { x: seed.x + ux * rebound.length, y: seed.y + uy * rebound.length }, rebound.width / 2, 320);
    host.settled({ link: 'rebound', outcome: redirected ? `Rebounded 1, hit ${hit.length}` : `Hit ${hit.length}`, shotId, origin: { x: seed.x, y: seed.y },
      endpoint: { x: seed.x + ux * rebound.length, y: seed.y + uy * rebound.length }, recipients: hit.map(t => t.id), points, chilled: 0, damage });
  }

  /** Loop Current: stepping back onto the pad after shocking a foe replays a 320×80 bolt. */
  private handleLoopCurrent(site:Pad, now:number, host:StationHost) {
    if (site.loopFired || !host.owns('loop-current') || site.shockedActor === undefined || now < this.loopReadyAt) return;
    site.loopFired = true;
    this.loopReadyAt = now + loop.cooldown;
    const anchor = site.shockedAt ?? site.landing;
    const dx = anchor.x - site.at.x, dy = anchor.y - site.at.y, span = Math.hypot(dx, dy) || 1;
    const ux = dx / span, uy = dy / span;
    const hit = host.targets().filter(t => {
      if (t.id <= 0 || t.health <= 0 || t.arrivalProtected || !host.visible(site.at, t)) return false;
      const x = t.x - site.at.x, y = t.y - site.at.y, along = x * ux + y * uy;
      return along >= 0 && along <= loop.length && Math.abs(x * uy - y * ux) <= loop.width / 2 + t.radius;
    }).sort((a, b) => distance(site.at, a) - distance(site.at, b) || a.id - b.id).slice(0, loop.targets);
    if (!hit.length) return;
    const points = hit.map(t => ({ x: t.x, y: t.y })), shotId = `loop-current:${site.serial}`;
    let damage = 0;
    for (const target of hit) {
      const result = host.strike('loop-current', target, loop.damage);
      damage += result.damage;
      if (!result.died) host.shock?.(target, loop.shock, `${shotId}:${target.id}`);
    }
    const end = { x: site.at.x + ux * loop.length, y: site.at.y + uy * loop.length };
    host.effect('arc', site.at, end, loop.width / 2, 320);
    host.settled({ link: 'loop-current', outcome: `Replayed bolt through ${Math.min(4, hit.length)}`, shotId,
      origin: { x: site.at.x, y: site.at.y }, endpoint: end, recipients: hit.map(t => t.id), points, chilled: 0, damage });
  }

  /** `entryMs` asks where each body will stand when the foot arrives. Payment always reads present positions. */
  private candidates(site:Pad, host:StationHost, lane:boolean, horizon=0, entryMs=0) {
    const dx=site.landing.x-site.at.x, dy=site.landing.y-site.at.y;
    const length=Math.hypot(dx,dy), ux=dx/length, uy=dy/length;
    return host.targets().filter(t=>{
      if(t.id<=0||t.immovable||t.health<=0||t.arrivalProtected)return false;
      const at=entryMs?host.position(t,entryMs):t;
      if(!host.visible(site.at,at))return false;
      if(!lane)return distance(at,site.at)<=pad.reach;
      const x=at.x-site.at.x,y=at.y-site.at.y, along=x*ux+y*uy;
      return along>=0&&along<=Math.min(length,cold.length)&&Math.abs(x*uy-y*ux)<=cold.width/2&&
        host.cryoWitness(t.id,horizon)&&(t.resistant||t.immovable ? host.canDeckStagger(t,cold.stagger) : !host.statuses(t.id).frozen);
    }).sort((a,b)=>distance(site.at,a)-distance(site.at,b)||a.id-b.id);
  }

  cue(now:number, player:Point, speed:number, host:StationHost) {
    const site=this.active;
    if(!site||site.spent||now>=site.until||!host.owns('cold-crossing'))return;
    const gap=distance(player,site.at)-pad['pad radius'];
    if(gap<=0)return;
    const entry=gap/speed*1000, horizon=entry+50;
    // Bright promises the next footstep, so it counts only bodies still chilled and still in the lane then.
    const bright=horizon+now<site.until&&gap<=speed*.15&&
      host.visible(player,site.at)&&this.candidates(site,host,true,horizon,entry).length>0;
    return bright||this.candidates(site,host,true).length?{bright}:undefined;
  }

  accept(event:StationEvent,host:StationHost) {
    if(event.kind==='dash-land'&&distance(event.from,event.to)>=pad['dash distance']){
      this.active={serial:++this.serial,at:{...event.from},landing:{...event.to},until:event.now+pad.lifetime,spent:false,entries:0,
        armedAt:Math.max(event.now+fire['arm delay'],this.fireReadyAt)};
      return;
    }
    const site=this.active;
    if(!site||event.now>=site.until)return;
    if(event.kind==='status'&&event.status==='shock'&&host.owns('loop-current')){
      const target=host.targets().find(t=>t.id===event.actor&&t.health>0);
      if(target){site.shockedActor=target.id;site.shockedAt={x:target.x,y:target.y};}
      return;
    }
    if(event.kind==='launch-path'&&host.owns('rebound')&&!site.rebounded?.has(event.actor)){
      if(distance(event.to,site.at)<=pad['pad radius']+36)this.handleRebound(site,event.actor,event.now,host);
      return;
    }
    if(event.kind!=='foot-path'||
      distance(event.from,site.at)<=pad['pad radius']||distance(event.to,site.at)>pad['pad radius'])return;
    // Firebreak first: the pad's own hit on this step could kill the burning foe that sets it off. The jets keep
    // their own count, so the pad's stagger is not spent by them.
    if(this.fireReady(site,event.now,host)){
      const seed=this.burningNear(site,host,fire['foe reach']);
      if(seed)this.firebreak(site,seed,event.now,host);
    }
    this.handleLoopCurrent(site,event.now,host);
    this.stepBack(site,event,host);
  }

  private stepBack(site:Pad,event:Readonly<{now:number}>,host:StationHost) {
    if(site.spent)return;
    site.entries++;
    const pay=(id:'return-pad'|'cold-crossing',targets:{id:number;x:number;y:number}[],outcome:string,frozen=0)=>{
      if(targets.length)host.deckPaid(id,targets[0],outcome,targets.map(t=>t.id),frozen,targets.map(t=>({x:t.x,y:t.y})));
    };
    let frozen=0, staggered=0;
    const affected=new Set<number>();
    const lane=host.owns('cold-crossing')?this.candidates(site,host,true):[];
    const crossed:{id:number;x:number;y:number}[]=[];
    let frozenPoint:typeof crossed[number]|undefined;
    for(const t of lane){
      if(t.resistant||t.immovable){
        if(!host.deckStagger(t,cold.stagger))continue;
        staggered++;
      }else{
        if(!host.deckFreeze(t,cold.freeze))continue;
        frozen++;frozenPoint??=t;
      }
      affected.add(t.id);crossed.push(t);
      if(crossed.length>=cold.targets)break;
    }
    if(frozenPoint&&crossed[0]!==frozenPoint){
      const index=crossed.indexOf(frozenPoint);
      [crossed[0],crossed[index]]=[crossed[index],crossed[0]];
    }
    if(crossed.length)site.paidLaneUntil=event.now+450;
    // Light bodies freeze and resistant ones stagger: a mixed lane names both counts.
    pay('cold-crossing',crossed,!staggered?`Froze ${frozen} in lane`:!frozen?`Staggered ${staggered} in lane`:`Froze ${frozen}, staggered ${staggered} in lane`,frozen);
    for(const t of crossed)host.strike('cold-crossing',t as MutationTarget,cold.damage);
    const pursuit=this.candidates(site,host,false).filter(t=>!affected.has(t.id));
    const stopped:{id:number;x:number;y:number}[]=[];
    for(const t of pursuit){
      if(t.resistant||t.immovable?host.deckStagger(t,pad.stagger):host.stagger(t,pad.stagger))stopped.push(t);
      if(stopped.length>=pad.targets)break;
    }
    pay('return-pad',stopped,`Staggered ${stopped.length} on return`);
    for(const t of stopped)host.strike('return-pad',t as MutationTarget,pad.damage);
    site.spent=!!(crossed.length||stopped.length);
  }
}
