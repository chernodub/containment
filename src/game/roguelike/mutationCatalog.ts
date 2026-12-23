import {WEAPON_BOONS} from './weaponCards';
import {LEGENDS} from './legends';
import {ELEMENTAL_BOONS} from './elementalCatalog';
import { AUGMENT_BOONS } from '../abilities/augmentCatalog';
import type { RigId } from '../abilities/contract';
import type { MutationId } from './types';

export type BoonFamily='Kinetic'|'Cryo'|'Reactor'|'Recovery';
export type MutationDefinition = Readonly<{
  id: MutationId;
  family:BoonFamily;
  name: string;
  description: string;
  whatChanges?: string;
  tradeoff: string;
  rarity: 'common' | 'rare';
  requires?: readonly MutationId[];
  requiresAny?: readonly MutationId[];
  risk?: boolean;
  /** Augments need a rig-aware draft; a specific rig also restricts eligibility. */
  abilityOnly?: boolean;
  rig?: RigId;
  /** Retired perks remain valid in checkpoints and fixtures, but never enter live drafts. */
  retired?: boolean;
}>;

/**
 * Division Protocol capstones. Cross-links need a Core and a second boon from each of two Divisions;
 * Singulars need five boons from one Division including two Cores (see divisions.ts). Numbers here
 * mirror boonStats.ts at Standard rarity.
 */
const PROTOCOL_BOONS = {
  'flashover': Object.freeze({ id: 'flashover', family: 'Cryo', name: 'Flashover', rarity: 'rare', description: "Killing a frozen enemy ignites up to five other enemies within 150 units (8 damage per tick for 2.5 s) and deals 68 damage to each. Cooldown: 0.6 seconds.", whatChanges: "Kill a frozen enemy to set the pack alight.", tradeoff: '' }),
  'cold-circuit': Object.freeze({ id: 'cold-circuit', family: 'Cryo', name: 'Cold Circuit', rarity: 'rare', description: "Chilling a shocked enemy freezes it for 1.5 seconds and deals 46 damage. Resistant enemies take 68 damage and stagger for 0.6 seconds. Cooldown: 2.5 seconds per enemy.", whatChanges: "Shock first, then chill: the enemy locks up at once.", tradeoff: '' }),
  'avalanche': Object.freeze({ id: 'avalanche', family: 'Cryo', name: 'Avalanche', rarity: 'rare', description: "Launching a chilled enemy sends a wave 300 units along its path, 108 units wide. Up to five other enemies take 52 damage and gain two chill stacks. Cooldown: 0.85 seconds.", whatChanges: "Launch a chilled enemy to send an ice wave down the line.", tradeoff: '' }),
  'live-fuse': Object.freeze({ id: 'live-fuse', family: 'Reactor', name: 'Live Fuse', rarity: 'rare', description: "Igniting a shocked enemy or shocking/hitting a burning enemy chains up to four foes within 240 units: 72 damage to shocked foes, or 52 damage, burn and 0.3 s shock to unshocked foes. Cooldown: 0.6 seconds.", whatChanges: "Combine fire and shock to chain plasma across the pack.", tradeoff: '' }),
  'comet-trail': Object.freeze({ id: 'comet-trail', family: 'Reactor', name: 'Comet Trail', rarity: 'rare', description: "Launching a burning enemy triggers up to three immediate 105-unit bursts (48 damage + burn) and drops 110-unit fire pools at 80-unit intervals (up to nine shared pools). Cooldown: 0.7 seconds.", whatChanges: "Launch a burning enemy to detonate a blazing trail.", tradeoff: '' }),
  'icebreaker': Object.freeze({ id: 'icebreaker', family: 'Reactor', name: 'Icebreaker', rarity: 'rare', description: 'Freeze a chilled enemy for 1.2 seconds or shatter a frozen enemy for 85 damage. The freeze and the shatter each have their own 1.5 second cooldown per enemy, so a second dash can shatter what the first one froze.', whatChanges: 'Dash through a chilled enemy to freeze it, or through a frozen one to shatter it.', tradeoff: '' }),
  'backdraft': Object.freeze({ id: 'backdraft', family: 'Reactor', name: 'Backdraft', rarity: 'rare', description: 'Deal 56 damage to a burning enemy, then ignite up to 4 other enemies within 135 units for 42 damage each and knock them back. Cooldown per enemy: 1.5 seconds.', whatChanges: 'Dash through a burning enemy to blow its fire over the pack.', tradeoff: '' }),
  'return-stroke': Object.freeze({ id:'return-stroke', family:'Reactor', name:'Return Stroke', rarity:'rare', whatChanges:'Dash away from a shocked enemy to send a bolt back down your path.', description:'Start a dash within 130 units of a shocked enemy. Dash at least 60 units without touching it and finish at least 40 units farther from where it stood. When you land, a bolt runs 460 units from your landing back through where that enemy stood (the nearest one, if several qualify). The nearest 4 enemies in its 64-unit-wide lane take 74 damage and are shocked for 0.65 seconds. Heavy enemies take 0.35 seconds of shock. The bolt can fire every 2 seconds and can hit the same enemy every 2.5 seconds.', tradeoff:'' }),
  'deck-vise': Object.freeze({ id:'deck-vise', family:'Kinetic', name:'Deck Vise', rarity:'rare', whatChanges:'Set a Power between two enemies to crush and slam them together.', description:'When you place a Power, it strikes the closest pair of enemies on opposite sides of its centre (at least 90 degrees apart, among the 12 nearest within 195 units). They take 85 damage each and are slammed inward together. Survivors stagger for 0.9 seconds, or 0.35 seconds if they resist control. A placement hits at most one pair. The vise can close every 3 seconds and can hit the same enemy every 4 seconds.', tradeoff:'' }),
  'frost-pocket': Object.freeze({ id:'frost-pocket', family:'Cryo', name:'Frost Pocket', rarity:'rare', whatChanges:'End a dash beside chilled enemies to freeze the ones you missed on the way.', description:'Travel at least 24 units in a dash. When you land, up to 3 chilled enemies within 135 units take 52 damage each. Survivors freeze for 1.4 seconds. Enemies already frozen or touched by this dash are skipped. Heavy enemies stagger for 0.35 seconds. The burst can fire every 1.5 seconds and can hit the same enemy every 3 seconds.', tradeoff:'' }),
  'flash-vent': Object.freeze({ id:'flash-vent', family:'Reactor', name:'Flash Vent', rarity:'rare', whatChanges:'Reload below 75% magazine toward a burning enemy to blast fire behind it.', description:'Aim at a burning enemy within 240 units (72-unit lane) and press Reload with at least one round left and 75% magazine or less. The enemy takes 68 damage. Fire travels another 180 units (96-unit lane) and hits up to 4 enemies behind it for 54 each. Survivors behind it burn for 2 seconds, for 6 damage every quarter second before burn bonuses. The vent can fire every 2.2 seconds and can hit the same enemy every 3 seconds.', tradeoff:'' }),
  'jumper-cable': Object.freeze({ id: 'jumper-cable', family: 'Reactor', name: 'Jumper Cable', rarity: 'rare', description: 'At dash end, strike up to 4 enemies within 195 units for 56 damage and shock them for 0.8 seconds. Cooldown per enemy: 1.5 seconds.', whatChanges: 'Dash through a shocked enemy to carry its charge to where you land.', tradeoff: '' }),
  'body-check': Object.freeze({ id: 'body-check', family: 'Reactor', name: 'Body Check', rarity: 'rare', description: 'Deal 54 damage to a windup, recovering, staggered or stunned enemy and launch it along the dash at 560 units per second. Stagger enemies that cannot launch. Cooldown per enemy: 1.5 seconds.', whatChanges: 'Dash through an attacking, staggered or recovering enemy to launch it.', tradeoff: '' }),
  'short-circuit': Object.freeze({ id: 'short-circuit', family: 'Reactor', name: 'Short Circuit', rarity: 'rare', description: "A body slam deals 46 damage to up to five enemies within 145 units and shocks them for 0.8 seconds. Cooldown: 0.7 seconds.", whatChanges: "Launch enemies into each other to shock the pile.", tradeoff: '' }),
  superconductor: Object.freeze({ id: 'superconductor', family: 'Cryo', name: 'Superconductor', rarity: 'rare', description: 'Shocking a chilled enemy arcs the charge to up to three enemies within 200 units for 34 damage and chills them (+2 stacks if the source is frozen).', whatChanges: 'Shock leaps between chilled enemies and spreads the cold.', tradeoff: '' }),
  'brittle-impact': Object.freeze({ id: 'brittle-impact', family: 'Cryo', name: 'Brittle Impact', rarity: 'rare', description: 'Chilled enemies that slam into a wall or another body shatter for 48 damage in a 105-unit burst and freeze enemies caught in it for 0.85 seconds.', whatChanges: 'Launch chilled enemies into walls to shatter them.', tradeoff: 'Shattering consumes the enemy’s chill.' }),
  'plasma-arc': Object.freeze({ id: 'plasma-arc', family: 'Reactor', name: 'Plasma Arc', rarity: 'rare', description: 'Shocking a burning enemy releases a plasma burst: 52 damage to up to five enemies within 125 units, igniting them.', whatChanges: 'Shock turns burning enemies into plasma bursts.', tradeoff: '' }),
  'meteor-slam': Object.freeze({ id: 'meteor-slam', family: 'Reactor', name: 'Meteor Slam', rarity: 'rare', description: 'Burning enemies that slam into walls or bodies erupt for 62 damage within 125 units, igniting all hit neighbors and leaving a cinder pool.', whatChanges: 'Launch burning enemies to make them erupt on impact.', tradeoff: '' }),
  'ground-fault': Object.freeze({ id: 'ground-fault', family: 'Reactor', name: 'Ground Fault', rarity: 'rare', description: 'Wall slams discharge through the hull: a 72-damage bolt strikes up to four enemies within 250 units and shocks them for 0.65 seconds.', whatChanges: 'Wall slams send lightning through nearby enemies.', tradeoff: '' }),
  'demolition-protocol': Object.freeze({ id: 'demolition-protocol', family: 'Kinetic', name: 'Demolition Protocol', rarity: 'rare', description: 'Every wall slam plants a concussion charge at the impact point. It detonates after 0.38 seconds for 95 damage within 160 units and launches enemies across the room.', whatChanges: 'Wall slams leave charges that launch the pack again.', tradeoff: '' }),
  'zero-kelvin': Object.freeze({ id: 'zero-kelvin', family: 'Cryo', name: 'Zero Kelvin', rarity: 'rare', description: 'Shattering or killing a frozen enemy flash-freezes every enemy within 185 units for 1.15 seconds and deals 36 frost damage (70 damage and 0.6 s stagger vs resistant enemies).', whatChanges: 'Frozen kills and shatters freeze and damage everything nearby.', tradeoff: '' }),
  firestorm: Object.freeze({ id: 'firestorm', family: 'Reactor', name: 'Firestorm', rarity: 'rare', description: 'Every eighth burn tick (burning kills and detonations count as two) calls a fire pillar onto that enemy: 56 damage within 120 units, igniting neighbors and leaving a cinder pool.', whatChanges: 'Burning kills and detonations accelerate fire pillars.', tradeoff: '' }),
  'storm-network': Object.freeze({ id: 'storm-network', family: 'Reactor', name: 'Storm Network', rarity: 'rare', description: 'Every shock you apply jumps to the nearest unshocked enemy within 210 units for 26 damage and the same shock, up to two jumps. If no unshocked target is in range, overcharges the primary for 32 damage.', whatChanges: 'Every shock chains onward — or overcharges solo targets.', tradeoff: '' }),
} as const satisfies Record<import('./types').ProtocolBoonId, MutationDefinition>;

const elementalCosts: Partial<Record<keyof typeof ELEMENTAL_BOONS, string>> = {
  'thermal-shock':'Consumes both burn and chill.',
  combustion:'Detonating an enemy consumes its burn.',
};
const elementalCardText = Object.fromEntries(
  Object.values(ELEMENTAL_BOONS).map(boon=>[boon.id,Object.freeze({...boon,tradeoff:elementalCosts[boon.id]??''})]),
) as Record<keyof typeof ELEMENTAL_BOONS, MutationDefinition>;

export const MUTATION_CATALOG: Readonly<Record<MutationId, MutationDefinition>> = Object.freeze({
  breacher: Object.freeze({ id: 'breacher', family:'Kinetic', name: 'Wall Slam', description: 'Shotgun blasts and close-range hits within 175 units hurl bodies. Wall slams strip 30 armor, deal up to 48 extra damage (+30% vs armored/resistant) and stagger.', whatChanges: 'Shotgun and close-range hits hurl enemies into walls and strip armor.', tradeoff: '', rarity: 'common' }),
  'heavy-pellets': Object.freeze({ id: 'heavy-pellets', family:'Kinetic', name: 'Heavy Pellets', description: 'Shotgun projectile damage +35%; with Breacher, launch impulse also increases by 50%.', tradeoff: '', rarity: 'common', retired: true }),
  'chain-reaction': Object.freeze({ id: 'chain-reaction', family:'Kinetic', name: 'Chain Reaction', description: 'Launched bodies hit another enemy for up to 24 damage and pass on 55% of their impact force.', whatChanges: 'Launched enemies pass their impact on to others.', tradeoff: '', rarity: 'rare', requires: Object.freeze(['breacher'] as const) }),
  'volatile-remains': Object.freeze({ id: 'volatile-remains', family:'Reactor', name: 'Volatile Remains', description: 'Kills explode for 24 damage within 85 units, igniting and launching up to six nearby enemies.', whatChanges: 'Kills detonate, ignite and scatter nearby crowds.', tradeoff: '', rarity: 'rare' }),
  cryogenic: Object.freeze({ id: 'cryogenic', family:'Cryo', name: 'Cryogenic', description: 'Hits stack chill (heavy/precision hits add 2–3 stacks), slowing up to 45% for 2.5 s. Three stacks freeze normal foes for 1 s; direct hits on frozen foes deal +20% damage.', whatChanges: 'Stack chill to freeze, then execute frozen foes for +20% damage.', tradeoff: '', rarity: 'common' }),
  shattershot: Object.freeze({ id: 'shattershot', family:'Cryo', name: 'Shattershot', description: 'A hit at three chill stacks, a wall slam on a chilled enemy, or a dash through a chilled or frozen enemy shatters the ice for 46 direct and 36 area damage.', whatChanges: 'Hit an enemy at three chill stacks, wall-slam a chilled one, or dash through a chilled or frozen one to shatter it.', tradeoff: 'Shattering consumes the enemy’s chill.', rarity: 'rare', requiresAny: Object.freeze(['cryogenic','cold-snap'] as const) }),
  scavenger: Object.freeze({ id: 'scavenger', family:'Reactor', name: 'Kindling', description: 'Every second burn tick can spread fire to a foe within 70 units. Burning kills ignite up to three foes within 110 units. Spread burns deal 4 damage per tick for 1.5 seconds.', whatChanges: 'Fire leaps between touching enemies and bursts on death.', tradeoff: '', rarity: 'common', requires: ['incendiary'] as const }),
  'blood-price': Object.freeze({ id: 'blood-price', family:'Recovery', name: 'Blood Price', description: 'Projectile damage +35% with every weapon, including Precision Finish and Armour Break.', tradeoff: 'Take more incoming damage.', rarity: 'rare', risk: true, retired: true }),
  'hot-reload': Object.freeze({ id: 'hot-reload', family:'Reactor', name: 'Hot Reload', description: 'Reloading primes your next shot for 50% extra damage, strengthening Precision Finish and Close Quarters.', tradeoff: '', rarity: 'common', retired: true }),
  'last-shell': Object.freeze({ id: 'last-shell', family:'Reactor', name: 'Last Shell', description: 'The last shotgun shell deals +60% projectile damage.', tradeoff: '', rarity: 'common', retired: true }),
  'magnetic-feed': Object.freeze({ id: 'magnetic-feed', family:'Reactor', name: 'Cycle Capacitor', description: 'Fire an ordinary shot, then switch weapons to prime the next shot for +50% damage.', tradeoff: '', rarity: 'common', retired: true }),
  'field-medic': Object.freeze({ id: 'field-medic', family:'Recovery', name: 'Field Medic', description: 'Healing adds up to 25% extra health and converts unused bonus into armor.', tradeoff: '', rarity: 'common', retired: true }),
  'piercing-rounds': Object.freeze({id:'piercing-rounds',name:'Piercing Rounds',family:'Kinetic',description:"Pistol, rifle and plasma shots pass through the first foe and hit one behind it for 35% extra damage.",whatChanges:"Line up targets so pierced rounds strike harder.",tradeoff:"",rarity:'common'}),
  'pressure-point': Object.freeze({id:'pressure-point',name:'Pressure Point',family:'Kinetic',description:"Every fifth hit deals 24 extra damage.",tradeoff:"",rarity:'common',retired:true}),
  'seismic-impact': Object.freeze({id:'seismic-impact',name:'Seismic Impact',family:'Kinetic',description:"Wall slams send a 28-damage shockwave through nearby enemies.",whatChanges: 'Wall slams send a shockwave through nearby enemies.', tradeoff:"",rarity:'rare',requires:Object.freeze(['breacher'] as const)}),
  'permafrost': Object.freeze({id:'permafrost',name:'Permafrost',family:'Cryo',description:"Chill lasts 3.5 seconds, giving you more time to set up a shatter.",tradeoff:"",rarity:'common',requiresAny:Object.freeze(['cryogenic','cold-snap'] as const),retired:true}),
  'cold-snap': Object.freeze({id:'cold-snap',name:'Cold Snap',family:'Cryo',description:"Completing a reload chills the three closest visible enemies.",tradeoff:"",rarity:'common',retired:true}),
  'frost-armor': Object.freeze({id:'frost-armor',name:'Frost Armor',family:'Cryo',description:"Killing a chilled enemy restores 3 armor.",tradeoff:"",rarity:'rare',requiresAny:Object.freeze(['cryogenic','cold-snap'] as const),retired:true}),
  'arc-filament': Object.freeze({id:'arc-filament',name:'Lightning Rod',family:'Reactor',description:"Tag an enemy for 3.5 s. Shooting another deals 10 dmg and arcs 22 dmg + 0.18 s shock along the line. Alone, 4 hits after strafing 60 u discharge 24 dmg + shock onto the marked foe.",whatChanges:"Tag and swap targets — or strafe and discharge solo bosses.",tradeoff:"",rarity:'common'}),
  'conductive-shell': Object.freeze({id:'conductive-shell',name:'Conductive Shell',family:'Reactor',description:"Arcs hit two targets and deal 40% more damage.",tradeoff:"",rarity:'rare',requires:Object.freeze(['arc-filament'] as const),retired:true}),
  'incendiary': Object.freeze({id:'incendiary',name:'Incendiary',family:'Reactor',description:"Ignites for 4 dmg/0.25 s (2 s). Hitting a burning foe splashes 5 dmg + burn to an unlit neighbor. Burning kills leave 90-u cinder pools (2.8 s, 4 dmg/0.35 s) that flare for 16 dmg when burning foes die inside them.",whatChanges:"Fan burning foes to splash embers and flare cinder pools.",tradeoff:"",rarity:'common'}),
  'rapid-cycle': Object.freeze({id:'rapid-cycle',name:'Rapid Cycle',family:'Reactor',description:"Fire and reload 15% faster to deepen Sustained Tracking.",tradeoff:"",rarity:'common',retired:true}),
  'leech-rounds': Object.freeze({id:'leech-rounds',name:'Leech Rounds',family:'Recovery',description:"Every fourth direct kill restores 4 health.",tradeoff:"",rarity:'common',retired:true}),
  'emergency-plating': Object.freeze({id:'emergency-plating',name:'Emergency Plating',family:'Recovery',description:"Surviving a hit below 30 health grants 20 armor.",tradeoff:"",rarity:'rare',retired:true}),
  'bull-rush': Object.freeze({id:'bull-rush',name:'Bull Rush',family:'Kinetic',description:"Dashing empowers your next weapon shot within 2.5 seconds for 40% extra damage and launches hit enemies backward.",whatChanges:"Dashing loads a high-impact Breach Slug for your next shot.",tradeoff:"",rarity:'common'}),
  'implosion-grenade': Object.freeze({id:'implosion-grenade',name:'Gravity Grenade',family:'Kinetic',description:"Grenades gain 25% blast radius and pull enemies within 180 units into the blast center. Killing two enemies with one grenade refunds a grenade (up to 4/room).",whatChanges:"Grenades pull packs together and refund on multi-kills.",tradeoff:"",rarity:'rare'}),
  'breach-harvest': Object.freeze({id:'breach-harvest',name:'Breach Harvest',family:'Recovery',description:"Killing an enemy within 144 units or with a wall slam restores 4 armor, or 3 health while armor is full, up to 24 per room.",whatChanges:"Close-quarters and wall-slam kills rebuild your armor.",tradeoff:"",rarity:'common'}),
  'phase-drain': Object.freeze({id:'phase-drain',name:'Phase Drain',family:'Recovery',description:"Dashing through enemies restores 5 armor per enemy hit and slows them by 40% for 2 seconds, up to 25 armor per room.",whatChanges:"Dash through enemies to siphon armor and slow them.",tradeoff:"",rarity:'common'}),
  'adrenaline-surge': Object.freeze({id:'adrenaline-surge',name:'Counterstrike',family:'Recovery',description:"Hitting a recovering or stunned enemy within 160 units grants 6 armor and 35% extra movement speed for 2.5 seconds (capped per room).",whatChanges:"Punishing enemy recovery windows surges your speed and armor.",tradeoff:"",rarity:'rare'}),
  ...elementalCardText,
  ...AUGMENT_BOONS,
  ...PROTOCOL_BOONS,
  ...LEGENDS,
  ...WEAPON_BOONS,
});

export const MUTATION_IDS = Object.freeze(Object.keys(MUTATION_CATALOG) as MutationId[]);
