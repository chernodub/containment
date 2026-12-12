import { RETURN_PAD, STATION_LINK_TUNING } from '../stations';
import type { Point } from '../types';
import type { StationHandler, StationEvent, StationHost, StationSite } from './events';
import type { MutationTarget } from '../MutationRuntime';

const pad = Object.fromEntries(RETURN_PAD.stats.map(({key,value})=>[key,value]));
const cold = STATION_LINK_TUNING['cold-crossing'];
const fire = STATION_LINK_TUNING.firebreak;
const distance = (a:Point,b:Point) => Math.hypot(a.x-b.x,a.y-b.y);

type Pad = StationSite & {landing:Point; spent:boolean; entries:number; paidLaneUntil?:number; armedAt:number; firedAt?:number};
export class FlightDeckRuntime implements StationHandler {
  private active?: Pad;
  private serial = 0;
  private fireReadyAt = 0;

  site() { return this.active; }
  reset() { this.active = undefined; this.serial = 0; this.fireReadyAt = 0; }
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

  /** `entryMs` asks where each body will stand when the foot arrives. Payment always reads present positions. */
  private candidates(site:Pad, host:StationHost, lane:boolean, horizon=0, entryMs=0) {
    const dx=site.landing.x-site.at.x, dy=site.landing.y-site.at.y;
    const length=Math.hypot(dx,dy), ux=dx/length, uy=dy/length;
    return host.targets().filter(t=>{
      if(t.id<=0||t.immovable||t.health<=0||t.arrivalProtected)return false;
      const at=entryMs?host.position(t,entryMs):t;
      if(!host.visible(site.at,at))return false;
      if(!lane)return !t.resistant&&!t.immovable&&distance(at,site.at)<=pad.reach;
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
    if(event.kind!=='foot-path'||!site||event.now>=site.until||
      distance(event.from,site.at)<=pad['pad radius']||distance(event.to,site.at)>pad['pad radius'])return;
    // Firebreak first: the pad's own hit on this step could kill the burning foe that sets it off. The jets keep
    // their own count, so the pad's stagger is not spent by them.
    if(this.fireReady(site,event.now,host)){
      const seed=this.burningNear(site,host,fire['foe reach']);
      if(seed)this.firebreak(site,seed,event.now,host);
    }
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
    const pursuit=this.candidates(site,host,false).filter(t=>!affected.has(t.id));
    const stopped:{id:number;x:number;y:number}[]=[];
    for(const t of pursuit){
      if(host.stagger(t,pad.stagger))stopped.push(t);
      if(stopped.length>=pad.targets)break;
    }
    pay('return-pad',stopped,`Staggered ${stopped.length} on return`);
    for(const t of stopped)host.strike('return-pad',t as MutationTarget,pad.damage);
    site.spent=!!(crossed.length||stopped.length);
  }
}
