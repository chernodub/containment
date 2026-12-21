import type {ServiceId} from '../../game/roguelike/economy';
import '../styles/requisition.css';

// The transparent game props sit on the same measuring grid at both stock sizes.
const props = {
  heal:'health', armor:'armor', ammo:'ammo', medkit:'medkit', grenade:'grenade',
  reroll:'reroll', revive:'resuscitator', upgrade:'upgrade', 'route-ammo':'ammo',
  'rig-return':'upgrade', 'final-fitting':'upgrade',
} satisfies Record<ServiceId,string>;

export function serviceArt(service: ServiceId): string {
  return `<img class="service-illustration" src="${import.meta.env.BASE_URL}assets/ui/props14/${props[service]}.png" alt="">`;
}
