import type {StandardEnemyId} from './types';

export type ElitePowerId = 'lance' | 'ring' | 'link' | 'charge' | 'mend';

export const activePowerMs = (id: ElitePowerId) => id==='link' ? 2300 : id==='mend' ? 520 : 160;
export const powerRecoveryMs = (id: ElitePowerId) => id==='charge' ? 950 : 750;
export const supportPower = (id: ElitePowerId) => id === 'link' || id === 'mend';

/** World coordinates. Width is the full lane. A live support strand follows both endpoints. */
export type ElitePowerSnapshot = Readonly<{
  id: ElitePowerId;
  phase: 'ready' | 'warning' | 'active' | 'recovery';
  remainingMs: number;
  durationMs: number;
  x: number;
  y: number;
  endX?: number;
  endY?: number;
  width?: number;
  innerRadius?: number;
  outerRadius?: number;
  targetId?: number;
}>;

type Point = {x:number;y:number};
type Clear = (from:Point,to:Point)=>boolean;
export type ElitePower = {-readonly [K in keyof ElitePowerSnapshot]:ElitePowerSnapshot[K]};
export type ElitePowerEvent = Readonly<{
  type:'elite-power';
  enemyId:number;
  enemyType:StandardEnemyId;
  elite:boolean;
  power:ElitePowerSnapshot;
  broken?:true;
  damage?:number;
}>;

export const FAMILY_POWER = {brute:'charge',stalker:'ring',spitter:'lance',carrier:'link'} as const;

/** Innate attacks use the same commitment clock as empowered ranks. */
export const SPECIES_POWER: Readonly<Partial<Record<StandardEnemyId, {
  id: ElitePowerId; windupMs: number; cooldownMs: number
}>>> = {
  weaver: {id:'link', windupMs:480, cooldownMs:3650},
  choir: {id:'mend', windupMs:610, cooldownMs:3740},
  ram: {id:'charge', windupMs:760, cooldownMs:3480},
  siren: {id:'lance', windupMs:860, cooldownMs:2240},
  bell: {id:'ring', windupMs:1000, cooldownMs:3260},
};

export function readyPower(id:ElitePowerId, origin:Point, delay=650):ElitePower {
  return {id,phase:'ready',x:origin.x,y:origin.y,durationMs:delay,remainingMs:delay};
}

const bellRing = Object.freeze({innerRadius:72, outerRadius:182});
const stalkerRing = Object.freeze({innerRadius:94, outerRadius:158});
export const ringBand = (family:string) => family==='bell' ? bellRing : stalkerRing;
export const lanceWidth = (family:string) => family==='siren' ? 34 : 44;
export const LANCE_RANGE = 420;

/** The marine's center crosses the painted edge. No hidden body-radius expansion. */
export function pulseContains(power:ElitePowerSnapshot, point:Point):boolean {
  const x=point.x-power.x,y=point.y-power.y;
  if(power.id==='ring'){
    const radius=Math.hypot(x,y);
    return radius>=power.innerRadius!&&radius<=power.outerRadius!;
  }
  const dx=power.endX!-power.x,dy=power.endY!-power.y;
  const length=Math.hypot(dx,dy),along=x*dx+y*dy;
  return length>0&&along>=0&&along<=length*length&&Math.abs(x*dy-y*dx)<=length*power.width!/2;
}

/** Lock once against solid cover. A newly placed wall can also stop the release. */
export function lanceEnd(origin:Point, player:Point, clear:Clear):Point {
  const distance=Math.hypot(player.x-origin.x,player.y-origin.y);
  const dx=(player.x-origin.x)/distance,dy=(player.y-origin.y)/distance;
  const point=(range:number)=>({x:origin.x+dx*range,y:origin.y+dy*range});
  let lo=distance,hi=LANCE_RANGE;
  if(clear(origin,point(hi)))return point(hi);
  while(hi-lo>.25){
    const mid=(lo+hi)/2;
    if(clear(origin,point(mid)))lo=mid;
    else hi=mid;
  }
  return point(lo);
}

/** Try both radial escapes for a ring, or either sidestep for a swept lane.
 * The short fallback rays let a marine turn away from a nearby wall. */
export function hasEscape(power:ElitePowerSnapshot,player:Point,clear:(to:Point)=>boolean):boolean {
  const angle=Math.atan2(player.y-power.y,player.x-power.x)+(power.id==='ring'?0:Math.PI/2);
  for(const offset of [0,Math.PI/6,-Math.PI/6,Math.PI/3,-Math.PI/3]){
    for(const step of [68,-68,44,-44]){
      const to={x:player.x+Math.cos(angle+offset)*step,y:player.y+Math.sin(angle+offset)*step};
      if(power.id==='charge'?Math.abs(Math.cos(offset)*step)<power.width!/2+4:pulseContains(power,to))continue;
      if(clear(to))return true;
    }
  }
  return false;
}
