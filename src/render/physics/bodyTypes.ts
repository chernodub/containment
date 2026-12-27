import {BROOD_SPECIES, SPECIES_RIG} from '../../game/enemies/species';
import {STANDARD_ENEMY_IDS} from '../../game/enemies/catalog';
import {enemyMassProfile} from '../../game/enemies/massProfiles';

/** Shared vocabulary for heavy bodies. Presentation only: nothing here may
 * reach combat, navigation, saves or any other simulation state. */

/** One gravity for everything that falls. The native launch arc already implies
 * a pull well above Earth's at this camera distance, so 9.81 reads as floating. */
export const BODY_GRAVITY = 26;

export type BodyClass = Readonly<{
  /** Whole-body mass. An impulse J changes speed by J / kg. */
  kg: number;
  /** Share of a core impact returned by the deck. Heavy bodies thud. */
  restitution: number;
  /** Seconds of muscle tone left after a grounded kill. */
  tone: number;
}>;

const RIG_CLASS: Readonly<Record<string, BodyClass>> = {
  crawler: {kg: 35, restitution: .05, tone: .16},
  stalker: {kg: 70, restitution: .04, tone: .22},
  spitter: {kg: 95, restitution: .03, tone: .26},
  marine: {kg: 115, restitution: .03, tone: .30},
  carrier: {kg: 190, restitution: 0, tone: .34},
  brute: {kg: 420, restitution: 0, tone: .48},
  matron: {kg: 800, restitution: 0, tone: .6},
  warden: {kg: 900, restitution: 0, tone: .6},
  queen: {kg: 2000, restitution: 0, tone: .6},
};

export const BODY_CLASS: Readonly<Record<string, BodyClass>> = {
  ...RIG_CLASS,
  ...Object.fromEntries(BROOD_SPECIES.map(id => [
    id, {...RIG_CLASS[SPECIES_RIG[id]], kg: enemyMassProfile(id).kg},
  ])),
};

function rankedBodies(elite: boolean): Readonly<Record<string, BodyClass>> {
  return Object.fromEntries(STANDARD_ENEMY_IDS.map(family => {
    const base=BODY_CLASS[family],kg=enemyMassProfile(family,{elite,fodder:!elite}).kg;
    return [family, kg===base.kg ? base : {...base,kg}];
  }));
}
const ELITE = rankedBodies(true), FODDER = rankedBodies(false);

export function bodyClass(family: string, elite=false, fodder=false): BodyClass {
  const ranks = fodder ? FODDER : elite ? ELITE : BODY_CLASS;
  return ranks[family] ?? BODY_CLASS[family] ?? BODY_CLASS.crawler;
}

/** Momentum delivered to the struck part, in kg m/s. Shotgun is per pellet. */
export const WEAPON_IMPULSE = {
  rifle: 62, pistol: 105, plasma: 155, shotgun: 95, rocket: 900, grenade: 720,
} as const;

export type BodyContactKind = 'deck' | 'wall' | 'body';

/** One solved collision worth hearing or seeing. The emitter reuses this
 * object, so a listener copies whatever it keeps past the call. */
export interface BodyContact {
  id: number;
  family: string;
  kind: BodyContactKind;
  part: 'core' | 'limb';
  kg: number;
  x: number; y: number; z: number;
  /** Surface normal, pointing back at the body. */
  nx: number; ny: number; nz: number;
  /** Closing speed along the normal in m/s, measured before the solve. */
  speed: number;
  /** Tangential speed at contact in m/s, for scrapes and smears. */
  slide: number;
  /** First core contact of this death. Emitted exactly once per body. */
  first: boolean;
}
export type BodyContactListener = (contact: Readonly<BodyContact>) => void;
