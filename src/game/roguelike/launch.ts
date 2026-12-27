import {ABILITY_CATALOG} from '../abilities/catalog';
import type {AbilityId} from '../abilities/contract';
import {isDraftableAbility} from './divisions';
import type {RunResources} from './types';

/** Only the chosen issue crosses the simulation boundary. A recalled Core
 * reserves its slot before the opening draw. */
export type Supply = 'plating' | 'advance' | 'medicine';
export type Launch = Supply | AbilityId;
export const ARMOR_TRADE = 35;
export const SUPPLIES = {plating:25, advance:75, medicine:1} as const;
export const isRecall = (id:unknown):id is AbilityId =>
  isDraftableAbility(id) && ABILITY_CATALOG[id].slot !== 'tactical';
export const isLaunch = (id:unknown):id is Launch =>
  typeof id==='string' && (Object.hasOwn(SUPPLIES,id) || isRecall(id));

// Record the first expedition's teaching deal until the player takes a card.
// The groups after 'intro' reproduce older open Caches on Continue.
const STARTER_GROUPS = ['random', 'intro', 'suggested', 'weapon', 'dash', 'tactical', 'power', 'overdrive', 'recovery', 'utility'] as const;
export type StarterGroup = typeof STARTER_GROUPS[number];
export const starterGroups = (launch?: Launch) => isRecall(launch)
  ? STARTER_GROUPS.filter(group => group !== ABILITY_CATALOG[launch].slot)
  : STARTER_GROUPS;

/** Paid once by the factory, never by restoreExpedition or a Cache roll. */
export function launchResources(resources:RunResources, launch:Launch):RunResources {
  switch(launch) {
    case 'plating': return {...resources,armor:resources.armor+SUPPLIES.plating};
    case 'advance': return {...resources,credits:resources.credits+SUPPLIES.advance};
    case 'medicine': return {...resources,medkits:resources.medkits+SUPPLIES.medicine};
    default: return {...resources,armor:Math.max(0,resources.armor-ARMOR_TRADE)};
  }
}
