import { ENEMY_ATTACK_SHAPES } from '../game/enemies/attackShapes';
import { activePowerMs, powerRecoveryMs, SPECIES_POWER } from '../game/enemies/elitePowers';
import { MELEE_ATTACKS, ELITE_MELEE_WINDUP_SCALE, ELITE_MELEE_RECOVERY_SCALE,
  MAULER_ENRAGED_WINDUP_MS, VIPER_RETRY_MS, VIPER_FOLLOWUP_MS } from '../game/enemies/meleeAttacks';
import { shoots, MORTAR_WINDUP_MS, QUILL_WINDUP_MS } from '../game/enemies/speciesTactics';
import type { SpecimenView } from './BroodStudy';

type Take = Pick<SpecimenView,'id'|'elite'|'pose'|'broken'>;

// This is a presentation clock for a single staged attack. Live actors
// always read the attack clocks in the simulation's snapshots.
function windup({id,pose,broken}:Take, meleeMs:number, elite:boolean){
  if(pose==='attack'){
    if(id==='matron')return 1;
    if(id==='warden')return .85;
    const power=SPECIES_POWER[id];
    if(power)return power.windupMs/1000;
    if(id==='mortar')return MORTAR_WINDUP_MS/1000;
    if(id==='quillback')return QUILL_WINDUP_MS/1000;
    if(id==='spitter')return .5;
  }
  const ms=id==='mauler'&&broken===3?MAULER_ENRAGED_WINDUP_MS:meleeMs;
  return ms*(elite?ELITE_MELEE_WINDUP_SCALE:1)/1000;
}

export type StudyTimeline = ReturnType<typeof studyTimeline>;

export function studyTimeline(view:Take){
  const {id}=view;
  // Both guardians spawn as elite, even though neither has a rank switch.
  const elite=view.elite||id==='warden'||id==='matron';
  const primary=view.pose==='attack';
  const family=id==='warden'?'brute':id==='matron'?'carrier':id;
  const profile=MELEE_ATTACKS[family];
  const first=windup(view,profile.windupMs,elite);
  const charge=primary&&(id==='ram'||id==='warden');
  const channel=primary&&(id==='weaver'||id==='choir'||id==='bell');
  const spit=primary&&(shoots(id)||id==='siren'||id==='matron');
  const power=primary?SPECIES_POWER[family]:undefined;
  const active=charge?ENEMY_ATTACK_SHAPES.chargeDurationMs/1000:
    power?activePowerMs(power.id)/1000:spit?.38:profile.strikeMs/1000;
  const recovery=power?powerRecoveryMs(power.id)/1000:profile.recoveryMs*(elite?ELITE_MELEE_RECOVERY_SCALE:1)/1000;
  // Show both warning windows with the earliest legal retry. A live
  // opponent still has to win its place in the melee a second time.
  const second=VIPER_FOLLOWUP_MS*(elite?ELITE_MELEE_WINDUP_SCALE:1)/1000;
  const retry=id==='viper'?first+active+recovery+VIPER_RETRY_MS/1000:Infinity;
  const follow=retry+second;
  const end=(id==='viper'?follow:first)+active+recovery+.85;

  // Space samples at about 30 Hz, with an exact stop at each release.
  // Lengths can differ by rank. Keep each release on its own frame.
  const strike=Math.round(first*30);
  const repeat=id==='viper'?Math.round(follow*30):0;
  const last=Math.round(end*30);
  const finalFrame=repeat||strike, finalTime=repeat?follow:first;
  function seconds(n:number){
    if(n===strike)return first;
    if(n<strike)return n*first/strike;
    if(repeat&&n===repeat)return follow;
    if(n<repeat)return first+(n-strike)*(follow-first)/(repeat-strike);
    return finalTime+(n-finalFrame)*(end-finalTime)/(last-finalFrame);
  }
  function frame(t:number){
    const sample=t<first?t*strike/first:
      repeat&&t<follow?strike+(t-first)*(repeat-strike)/(follow-first):
      finalFrame+(t-finalTime)*(last-finalFrame)/(end-finalTime);
    return Math.max(0,Math.min(last-1,Math.floor(sample+1e-7)));
  }
  return {primary,profile,first,charge,channel,spit,power,active,recovery,retry,second,end,
    last:last-1,strike,repeat,seconds,frame};
}
