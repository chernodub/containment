/** Run tuning only; player ability contracts never depend on difficulty.
 * Raised for swarm density (see waves/swarmTuning.ts: SWARM_MELEE_TOKEN_BONUS/SWARM_WINDUP_BONUS).
 * windups/lateWindups bound small-family melee admissions, not warning duration. */
export type DifficultyId = 'story'|'standard'|'veteran';
export const DIFFICULTIES = Object.freeze({
 story:Object.freeze({meleeTokens:2,rangedTokens:1,damage:.7,rest:1.05,windups:3,waves:1.25,elites:.7,pickups:.95,overdrive:1.15,lateWaves:1.9,lateElites:1,lateOverdrive:1,lateRest:.85,lateWindups:3,lateStagger:1,lateMovement:1}),
 standard:Object.freeze({meleeTokens:3,rangedTokens:2,damage:1,rest:.72,windups:4,waves:1.5,elites:1,pickups:.42,overdrive:1,lateWaves:2,lateElites:1,lateOverdrive:1,lateRest:.54,lateWindups:5,lateStagger:1,lateMovement:1,finalActArrivalSpacing:.52,finalActConcurrentBonus:3}),
 veteran:Object.freeze({meleeTokens:5,rangedTokens:3,damage:1.3,rest:.68,windups:4,waves:1.5,elites:1,pickups:.3,overdrive:1,lateWaves:2.5,lateElites:1,lateOverdrive:1,lateRest:.5,lateWindups:7,lateStagger:1,lateMovement:1.1}),
});
export function difficultyId(value:unknown):DifficultyId{return value==='story'||value==='veteran'?value:'standard';}
export function difficultyLabel(mode:DifficultyId):'Guided'|'Standard'|'Veteran'{return mode==='story'?'Guided':mode==='veteran'?'Veteran':'Standard';}

/** Final per-contact ceilings include elite, depth and difficulty scaling. */
export function incomingDamageLimit(mode:DifficultyId,family:string):number {
 const base:Record<string,number>={crawler:12,stalker:26,spitter:12,carrier:22,brute:42};
 return Math.min(45,(base[family]??45)*(family==='spitter'?1:1.1)*(mode==='story'?.7:mode==='veteran'?1.3:1));
}

/** Each target takes the strongest triggered boon at full damage per window.
 * Stacking several blasts on the same pack has diminishing returns. */
export const BOON_WINDOW_MS = 1000;
export const EXPEDITION_BOONS = Object.freeze({
 story: Object.freeze({overlapDamage:1, passiveCharge:1}),
 standard: Object.freeze({overlapDamage:.6, passiveCharge:.5}),
 veteran: Object.freeze({overlapDamage:.3, passiveCharge:.25}),
});

/** One pick per reward leaves the biggest gap in the opening kit. Veteran
 * sheds that protection over several rooms, through the first interlock. */
export function onePickRelief(depth:number, infinite:boolean, mode:DifficultyId):number {
 if(infinite)return .88;
 if(depth<1)return 1;
 if(mode==='veteran'&&depth>=4){
  if(depth<=8)return .88;
  return .9 + .1*latePressureProgress(depth,mode,true);
 }
 if(depth<=8)return .76;
 return mode==='standard'?.9:.82;
}

/** Depth is zero-based. Stagger the surge after Transmission Chamber so
 * damage, melee pressure and wave size do not all jump at once. */
export function latePressureProgress(depth: number, mode: DifficultyId, authored: boolean): number {
 if (depth < 10) return 0;
 if (!authored) return 1;
 if (mode === 'veteran') return Math.min(1, (depth - 7) / 5);
 return Math.min(1, (depth - 9) / (mode === 'story' ? 3 : 5));
}
