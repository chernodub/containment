import {studioImage} from '../studioArt';
import {AUGMENT_UPGRADE_RULES} from '../../game/abilities/augmentCatalog';
import type {TemplateId} from '../../game/roguelike/types';
import '../styles/route-vignettes.css';

const roomCrops = new Set<string>([
  'awakening-bay',
  'passenger-vault',
  'residential-gallery',
  'communal-atrium',
  'crew-checkpoint',
  'armory',
  'freight-hold',
  'breached-loading-bay',
  'relay-racks',
  'transmission-chamber',
  'diagnostic-gallery',
  'safety-interlock-station',
  'coolant-plant',
  'service-shaft-landing',
  'infested-workshop',
  'swarm-junction',
  'shielding-gate',
  'containment-annulus',
  'manual-control-chamber',
  'overload-floor',
]);

export function roomBackdrop(template: TemplateId): string {
  return roomCrops.has(template) ? studioImage(`route-${template}`, 'room-backdrop', 1120, 476) : '';
}

export function routeVignette(template: TemplateId, key?: string, threat?: string): string {
  // These shots already contain their own floor, shadows and light.
  if (key && Object.hasOwn(AUGMENT_UPGRADE_RULES,key)) return studioImage(`reward-${key}`, 'route-illustration route-upgrade');
  const subject = threat ? `threat-${threat}` : key ?? template;
  if (subject === 'brood' || subject === 'plate-breaker') {
    return studioImage(`route-${subject}`, 'route-illustration', 1120, 476);
  }
  const crop = roomCrops.has(template) ? template : undefined;
  const room = crop ? studioImage(`route-${crop}`, 'route-room-crop', 1120, 476) : '';
  const creature = threat
    || ['protected-passage', 'legacy-queen'].includes(subject);
  return creature
    ? room + studioImage(`route-${subject}`, 'route-illustration route-creature', 1120, 476)
    : studioImage(`route-${subject}`, 'route-illustration', 1120, 476);
}
