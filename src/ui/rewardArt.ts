import type {AbilityId} from '../game/abilities/contract';
import type {MutationDefinition} from '../game/roguelike/mutationCatalog';
import {studioImage} from './studioArt';

// Only use a plate when it depicts this specific action. An unrelated
// division portrait can teach the wrong trigger, especially in a mixed kit.
const studies = new Set([
  'afterquake','drive-dynamo','ember-relay','fault-line','forked-overload','ice-road',
  'live-wire','meltdown-core','napalm-triplet','pilgrim-pylon','reinforced-bulwark',
  'reserve-thruster','scorched-fan','shard-harvest','siege-plow','slide-loader',
  'spreading-nova','tactical-salvage','twin-glacier','twin-pylon',
  'cold-circuit','firestorm','superconductor','thermal-shock',
]);
const namedPlates: Readonly<Record<string,string>> = {
  'arc-filament':'arc', 'shattershot':'executioner', 'cryogenic':'cryo',
  'combustion':'wildfire', 'scavenger':'recovery',
};

export function inspectionImage(boon?: MutationDefinition, ability?: AbilityId): string {
  const subject = ability && ability!=='evade' ? ability
    : boon && (studies.has(boon.id) ? boon.id : namedPlates[boon.id]);
  return subject ? studioImage(`reward-${subject}`) : '';
}
