import type {StandardEnemyId} from './types';

export type ElitePowerId = 'lance' | 'ring' | 'link' | 'charge';

/** World coordinates. Width is the full lane. Only a live link follows its endpoints. */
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
  power:ElitePowerSnapshot;
  broken?:true;
  damage?:number;
}>;

export const FAMILY_POWER = {brute:'charge',stalker:'ring',spitter:'lance',carrier:'link'} as const;

export function readyPower(id:ElitePowerId, origin:Point, delay=650):ElitePower {
  return {id,phase:'ready',x:origin.x,y:origin.y,durationMs:delay,remainingMs:delay};
}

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
  let lo=distance,hi=420;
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
