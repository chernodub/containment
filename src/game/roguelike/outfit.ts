import {WEAPONS} from '../combat/catalog';
import type {WeaponId} from '../combat/types';
import type {RunResources} from './types';

/** A run carries the equipped gear, never the wallet or research history. */
export const PERKS = {
  weld: {name:'Field weld', costs:[2, 5, 9], values:[0, 6, 12, 18]},
  trauma: {name:'Trauma case', costs:[3, 8], values:[0, 1, 2]},
  press: {name:'Grenade press', costs:[2, 4, 7], values:[0, 3, 2, 1]},
  pulse: {name:'Second pulse', costs:[6, 10], values:[0, 35, 60]},
} as const;
export type Perk = keyof typeof PERKS;
export const PERK_IDS = Object.keys(PERKS) as Perk[];
export type Ranks = Readonly<Record<Perk, number>>;
export const NO_RANKS: Ranks = Object.freeze({weld:0, trauma:0, press:0, pulse:0});
export type Outfit = Readonly<{ranks:Ranks; weapon:WeaponId|null}>;
export const STOCK: Outfit = Object.freeze({ranks:NO_RANKS, weapon:null});
// A player can lower difficulty after the launch checkpoint has been written.
export type IssuedOutfit = Outfit & Readonly<{storyStart:boolean; pulseSpent?:true}>;

export const isWeapon = (id:unknown):id is WeaponId => typeof id==='string' && Object.hasOwn(WEAPONS,id);
export function validRanks(value:unknown):value is Ranks {
  if(!value || typeof value!=='object' || Array.isArray(value) || Object.keys(value).length!==PERK_IDS.length)return false;
  return PERK_IDS.every(id=>{
    const rank=(value as Ranks)[id];
    return Number.isInteger(rank)&&rank>=0&&rank<=PERKS[id].costs.length;
  });
}
export function validOutfit(value:unknown, opening:boolean):value is IssuedOutfit {
  if(!value || typeof value!=='object' || Array.isArray(value))return false;
  const kit=value as IssuedOutfit;
  if(!validRanks(kit.ranks) || !(kit.weapon===null||isWeapon(kit.weapon)) || typeof kit.storyStart!=='boolean')return false;
  const spent=Object.hasOwn(kit,'pulseSpent');
  return Object.keys(kit).length===(spent?4:3) && (!spent || kit.pulseSpent===true&&kit.ranks.pulse>0&&!opening);
}
export function outfitResources(base:RunResources, kit:IssuedOutfit):RunResources {
  return {...base, weapon:kit.weapon??'rifle', armor:kit.storyStart?base.armor:35,
    medkits:(kit.storyStart?base.medkits:1)+PERKS.trauma.values[kit.ranks.trauma]};
}
