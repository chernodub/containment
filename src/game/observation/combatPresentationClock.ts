import type {GameEffect} from '../../DepthGame';

/** Camera/pose clock requests only; these never scale the authoritative game clock. */
export function combatPresentationHoldSeconds(effect:GameEffect):number {
 if(effect.type==='ability')return effect.ability?.slot==='overdrive'&&effect.ability.phase==='impact' ? .04 : 0;
 if(effect.type==='hurt')return (effect.damage??0)>=36 ? .042 : 0;
 if(effect.type==='corpse')return effect.elite ? .038 : 0;
 if(effect.type==='hit'){
  if(effect.plateBroken)return .03;
  if(effect.lethal){
   if(effect.weapon==='rocket')return .038;
   if(effect.weapon==='shotgun'&&(effect.pellets??0)>=3||effect.elite||effect.guardian)return .034;
   if(effect.critKind==='finisher'||effect.critKind==='fifth-rail'||effect.precision)return .032;
   if(effect.weapon==='rifle'||effect.critKind)return .022;
  }
  if(effect.weapon==='shotgun'&&(effect.pellets??0)>=4)return .022;
  if(effect.critKind==='finisher'||effect.critKind==='fifth-rail'||effect.precision||effect.critKind==='weak-plate'||effect.critKind==='brittle'||effect.critKind==='bull-rush')return .024;
  if(effect.weapon==='rifle'&&effect.critKind)return .018;
 }
 return 0;
}
