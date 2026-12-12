import type {RigId} from '../../game/abilities/contract';

export const RIG_FANTASIES: Readonly<Record<RigId, string>> = {
  breacher: 'Become the breach',
  cryo: 'Still, shatter, survive',
  pyro: 'Leave nothing standing',
  arc: 'Command the current',
};

const equipment: Readonly<Record<RigId, string>> = {
  breacher: 'Gold shoulder guards, dark visor and twin shock housings',
  cryo: 'Ice-blue shoulder guards and twin coolant tanks with white fins',
  pyro: 'Orange shoulder guards, twin canisters and angled exhaust stacks',
  arc: 'Violet shoulder guards and paired coils with luminous rings',
};
const base = `${import.meta.env.BASE_URL}assets/ui/studio/`;

/** Portraits use the live marine model and the selected rig's paint. */
export function marinePortrait(rig: RigId, className = ''): string {
  return `<picture class="marine-portrait ${className}"><img src="${base}key-portrait-${rig}.png" width="640" height="640" alt="${rig} marine. ${equipment[rig]}." loading="lazy" decoding="async"></picture>`;
}

/** Large selected-rig portrait; each camera keeps the visor and Division colours in view. */
export function rigPortrait(rig: RigId): string {
  return `<figure class="rig-portrait" data-portrait="${rig}">${marinePortrait(rig,'rig-portrait-image')}<figcaption><span>SALVAGE SUIT / ${rig.toUpperCase()}</span><span>LINK ESTABLISHED</span></figcaption></figure>`;
}
