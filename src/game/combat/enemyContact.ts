import {BOSS_BODIES,guardianVisualRadius} from '../enemies/bossDefinitions';
import {enemyBodyRadius} from '../enemies/catalog';
import type {EnemyId} from '../enemies/types';
import {FODDER_VISUAL_SCALE} from '../waves/swarmTuning';
/** Authored rig span, shared with rendering. Feet/navigation remain unchanged. */
export const ENEMY_SPAN:Readonly<Record<EnemyId,number>>={crawler:1.75,stalker:1.98,spitter:2.08,carrier:2.68,brute:3.1,
 skate:1.9, needle:1.8, leech:1.64, blister:1.75, reaper:2.22, viper:1.92, harrier:2.05,
 mortar:2.29, quillback:2.14, siren:2.08, bastion:2.98, ram:2.94, mauler:2.98,
 weaver:2.46, bell:2.49, choir:2.32, queen:6.5};
export type EnemyShotRadiusOptions={pod?:boolean;fodder?:boolean};
/** Visual silhouette radius used for splash, surface contacts and ability ranges. */
export function enemyVisualRadius(kind:EnemyId,elite=false,bodyRadius=kind==='queen'?92:enemyBodyRadius(kind,elite),champion?:'warden'|'matron',options?:EnemyShotRadiusOptions){
 if(options?.pod)return bodyRadius;
 if(champion)return guardianVisualRadius(champion,bodyRadius);
 if(options?.fodder)return bodyRadius*FODDER_VISUAL_SCALE;
 return bodyRadius;
}
export function enemyShotRadius(kind:EnemyId,elite=false,bodyRadius=kind==='queen'?92:enemyBodyRadius(kind,elite),champion?:'warden'|'matron',options?:EnemyShotRadiusOptions){
 if(options?.pod)return bodyRadius;
 if(champion==='warden')return 48;
 if(champion==='matron')return BOSS_BODIES.matron.radius;
 const torso=ENEMY_SPAN[kind]*32*.35*(elite?1.12:1);
 if(options?.fodder)return Math.max(bodyRadius*FODDER_VISUAL_SCALE,torso*FODDER_VISUAL_SCALE);
 return Math.max(bodyRadius,torso);
}
type Point={x:number;y:number};
/** Earliest entry in a swept circle. Relative endpoints also support moving targets. */
export function sweptCircle(from:Point,to:Point,center:Point,radius:number):number|null{
 const x=from.x-center.x,y=from.y-center.y,dx=to.x-from.x,dy=to.y-from.y;
 const c=x*x+y*y-radius*radius;if(c<=0)return 0;
 const a=dx*dx+dy*dy;if(a===0)return null;
 const b=x*dx+y*dy,d=b*b-a*c;if(d<0)return null;
 const t=(-b-Math.sqrt(d))/a;return t>=0&&t<=1?t:null;
}
