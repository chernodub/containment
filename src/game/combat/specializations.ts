import type { WeaponId } from './types';

const precisionBonus = 35;
const railPower = 2.5;
const heatBonus = 70;
const rocketSpeed = 50;
const rocketBonus = 30;

export const SPECIALIZATIONS = {
  pistol: {
    name: 'Deadeye', cost: 2,
    description: `Pause 0.65 s between shots. Precision rounds pierce once and deal ${precisionBonus}% more damage.`,
  },
  rifle: {
    name: 'Fifth Rail', cost: 2,
    description: `Every fifth round fires straight down the sights for ${railPower}× damage.`,
  },
  shotgun: {
    name: 'Twin Feed', cost: 3,
    description: 'Fire in pairs. The wait between the first and second blast is cut in half.',
  },
  plasma: {
    name: 'Redline', cost: 5,
    description: `Bolts fired above half heat deal ${heatBonus}% more damage.`,
  },
  rocket: {
    name: 'Fast Fuse', cost: 6,
    description: `Rockets fly ${rocketSpeed}% faster and deal ${rocketBonus}% more blast damage.`,
  },
} as const satisfies Record<WeaponId, {name:string; cost:number; description:string}>;

// Shared immutable profiles keep the preview and discharge on the same round.
// Sequence, precision and heat all reset at the existing encounter boundary.
const stock = {damage:1, speed:1, interval:1, pierce:false, pinpoint:false};
const deadeye = {...stock, damage:1+precisionBonus/100, pierce:true};
const rail = {...stock, damage:railPower, pinpoint:true};
const twin = {...stock, interval:.5};
const redline = {...stock, damage:1+heatBonus/100};
const fuse = {...stock, speed:1+rocketSpeed/100, damage:1+rocketBonus/100};

export function specializedRound(active:WeaponId|undefined, sequence:number, precision:boolean, heatFraction:number):Readonly<typeof stock> {
  switch (active) {
    case 'pistol': return precision ? deadeye : stock;
    case 'rifle': return sequence % 5 === 4 ? rail : stock;
    case 'shotgun': return sequence % 2 === 0 ? twin : stock;
    case 'plasma': return heatFraction > .5 ? redline : stock;
    case 'rocket': return fuse;
    default: return stock;
  }
}
