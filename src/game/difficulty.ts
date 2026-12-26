import type {StandardEnemyId} from './enemies/types';
import {ranged} from './enemies/speciesTactics';

/** Run tuning only; player ability contracts never depend on difficulty.
 * Raised for swarm density (see waves/swarmTuning.ts: SWARM_MELEE_TOKEN_BONUS/SWARM_WINDUP_BONUS).
 * windups/lateWindups bound small-family melee admissions, not warning duration. */
export type DifficultyId = 'story'|'standard'|'veteran';
export const DIFFICULTIES = Object.freeze({
 story:Object.freeze({meleeTokens:2,rangedTokens:1,damage:.7,rest:1.05,windups:3,waves:1.25,elites:.7,pickups:.95,overdrive:1.15,lateWaves:1.9,lateElites:1,lateOverdrive:1,lateRest:.85,lateWindups:3,lateStagger:1,lateMovement:1}),
 standard:Object.freeze({meleeTokens:3,rangedTokens:2,damage:1,rest:.72,windups:4,waves:1.5,elites:1,pickups:.42,overdrive:1,lateWaves:2,lateElites:1,lateOverdrive:1,lateRest:.54,lateWindups:5,lateStagger:1,lateMovement:1,finalActArrivalSpacing:.52,finalActConcurrentBonus:3}),
 veteran:Object.freeze({meleeTokens:5,rangedTokens:3,damage:1.15,rest:.68,windups:4,waves:1.5,elites:1,pickups:.35,overdrive:1,lateWaves:2.2,lateElites:1,lateOverdrive:1,lateRest:.5,lateWindups:6,lateStagger:1,lateMovement:1.06}),
});
export function difficultyId(value:unknown):DifficultyId{return value==='story'||value==='veteran'?value:'standard';}

const CONTACT_LIMITS = Object.freeze({
 crawler:12, stalker:26, spitter:12, carrier:22, brute:42,
 skate:10, needle:15, leech:10, blister:20,
 reaper:23, viper:15, harrier:18, mortar:16, quillback:12, siren:18,
 bastion:34, ram:32, mauler:38, weaver:17, bell:21, choir:15,
} satisfies Record<StandardEnemyId, number>);

/** Final per-contact ceilings include elite, depth and difficulty scaling. */
export function incomingDamageLimit(mode:DifficultyId,family:string,depth=0):number {
 const base=Object.hasOwn(CONTACT_LIMITS,family)?CONTACT_LIMITS[family as StandardEnemyId]:45;
 const depthScale=mode==='story'?1:1+Math.max(0,depth-3)/16*(mode==='veteran'?.14:.45);
 const cap=mode==='story'?45:mode==='veteran'?48:54;
 return Math.min(cap,base*(ranged(family)?1:1.1)*(mode==='story'?.7:mode==='veteran'?1.3:1)*depthScale);
}

/** Each target takes the strongest triggered boon at full damage per window.
 * Stacking several blasts on the same pack has diminishing returns. */
export const BOON_WINDOW_MS = 450;
export const EXPEDITION_BOONS = Object.freeze({
 story: Object.freeze({overlapDamage:1, passiveCharge:1}),
 standard: Object.freeze({overlapDamage:.58, passiveCharge:.46}),
 veteran: Object.freeze({overlapDamage:.55, passiveCharge:.44}),
});

/** One pick per reward leaves the biggest gap in the opening kit. Veteran
 * sheds that protection over several rooms, through the first interlock. */
export function onePickRelief(depth:number, infinite:boolean, mode:DifficultyId, _issued=false):number {
 if(infinite)return .88;
 if(depth<1)return 1;
 if(mode==='story')return depth<=8?.76:.82;
 if(mode==='veteran'){
  if(depth<=3)return .78;
  if(depth<=8)return .80+(depth-4)*.01;
  return .85;
 }
 if(depth<=3)return .84;
 if(depth<=8)return .88+(depth-4)*.02;
 return 1;
}

/** Depth is zero-based. Stagger the surge after Transmission Chamber so
 * damage, melee pressure and wave size do not all jump at once. */
export function latePressureProgress(depth: number, mode: DifficultyId, authored: boolean): number {
 if (depth < 10) return 0;
 if (!authored) return 1;
 if (mode === 'veteran') return Math.min(1, (depth - 7) / 5);
 return Math.min(1, (depth - 9) / (mode === 'story' ? 3 : 5));
}
