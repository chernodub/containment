import type { RigId } from '../abilities/contract';
import type { WeaponId } from '../combat/types';

/** Firing rules shared by cards, the HUD and Weapons. Order breaks ties on older saves. */
export const FORMS = {
  pistol: {
    cryo: ['Rime', 'Wait 0.65 s between shots to freeze a target and scatter 20-damage ice shards (+8 vs chilled).'],
    pyro: ['Flare', 'Ignite on impact. Hit burning enemies to set off a 22-damage fiery blast.'],
  },
  rifle: {
    cryo: ['Sleet', 'Every 3 hits on one enemy in 1 s deal 18 damage and spray 26-damage ice. Freeze lasts 0.6 s, once per enemy every 1.2 s.'],
    arc: ['Circuit', 'Hit different enemies within 1.6 s, up to 340 units apart with a clear line. 0.35 s cooldown. The beam shocks up to five enemies for 20 damage.'],
    pyro: ['Fuse', 'Every third shot plants a 0.55 s bomb (24 dmg); abilities or swapped shots detonate it early for 36.'],
    breacher: ['Driver', 'Every fourth round pierces and throws a 42-damage shockwave through the pack ahead.'],
  },
  shotgun: {
    breacher: ['Gravity', 'Pull enemies together on impact. Hurl them apart 0.38 s later for 34 damage (1.2 s well cooldown).'],
    cryo: ['Hail', 'A wide fan pierces, chills and hits chilled foes (+14, +24 vs frozen). Next chilled blast freezes them.'],
    arc: ['Fork', 'Catch multiple targets in one spread to throw 34-damage lightning between them.'],
  },
  plasma: {
    arc: ['Halo', 'Every third hit pulses two wide shock fields (145 u, 22 dmg) around you.'],
    cryo: ['Prism', 'Punch through a target to scatter piercing ice down two diagonal lanes.'],
  },
  rocket: {
    pyro: ['Daybreak', 'Armed blasts scatter three delayed firebombs (120 u, 72 dmg) around the crater. +2 rockets per room and +1 every 15 s.'],
    breacher: ['Quake', 'Armed blasts send three aftershocks (115 u, 72 dmg) forward. +2 rockets per room and +1 every 15 s.'],
  },
} as const;
type FormName<M> = M extends Record<string, readonly [infer N extends string, string]> ? N : never;
export type Form = FormName<(typeof FORMS)[WeaponId]>;
export type Evolution = { division: RigId; name: Form; rule: string };
export const ARSENAL = Object.keys(FORMS) as WeaponId[];

export type WeaponCardId = `weapon-${Lowercase<Form>}`;
export type WeaponCard = Readonly<{
  id: WeaponCardId;
  weapon: WeaponId;
  rig: RigId;
  name: Form;
  description: string;
  family: 'Cryo' | 'Kinetic' | 'Reactor';
  tradeoff: '';
  rarity: 'rare';
}>;

/** One permanent, fixed-strength choice per weapon. */
export const WEAPON_CARDS = Object.freeze(ARSENAL.flatMap(weapon =>
  Object.entries(FORMS[weapon]).map(([owner, [name, description]]): WeaponCard => Object.freeze({
    id: `weapon-${name.toLowerCase()}` as WeaponCardId,
    weapon, name, description, rig: owner as RigId,
    family: owner === 'cryo' ? 'Cryo' : owner === 'breacher' ? 'Kinetic' : 'Reactor',
    tradeoff: '', rarity: 'rare',
  })),
));
export const WEAPON_BOONS = Object.freeze(
  Object.fromEntries(WEAPON_CARDS.map(card => [card.id, card])) as Record<WeaponCardId, WeaponCard>,
);
/** Attribute delayed impacts to the form fired, even after a weapon swap. */
export const CARD_BY_FORM = Object.freeze(
  Object.fromEntries(WEAPON_CARDS.map(card => [card.name, card.id])) as Record<Form, WeaponCardId>,
);
export const isWeaponCard = (id?: string): id is WeaponCardId => !!id && Object.hasOwn(WEAPON_BOONS, id);

/** Zero-based sector depths. Only ordinary upgrade Caches can use this slot. */
export const weaponCacheAt = (depth: number) => depth === 1 || (depth > 0 && depth % 4 === 0);

export function fittedWeaponCard(mutations: readonly string[], weapon: WeaponId) {
  return mutations.find((id): id is WeaponCardId => isWeaponCard(id) && WEAPON_BOONS[id].weapon === weapon);
}
