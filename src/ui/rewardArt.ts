import type {RigId} from '../game/abilities/contract';

import {studioImage} from './studioArt';
import {AUGMENT_IDS} from '../game/abilities/augmentCatalog';
import {MUTATION_CATALOG, type MutationDefinition} from '../game/roguelike/mutationCatalog';
import {pathFor} from '../game/roguelike/boonPaths';
import {boonElement} from './boonPresentation';

export type RewardArtFamily = ReturnType<typeof boonElement> | 'universal';
export const REWARD_ART_MANIFEST = Object.fromEntries(Object.values(MUTATION_CATALOG).map(boon => {
  const family: RewardArtFamily = boon.abilityOnly && !boon.rig ? 'universal' : boonElement(boon);
  const path = pathFor(boon.id);
  const pathArt = {breacher:'demolition', cryo:'executioner', pyro:'wildfire', arc:'cycling'};
  const studies = [boon.id, ...(!boon.abilityOnly && path ? [pathArt[path.rig]] : []), family];
  return [boon.id, {family, studies}];
}));

const AUGMENT_ART_ALIAS: Readonly<Record<string, string>> = {
  'impact-thruster': 'reserve-thruster',
  'blitz-reset': 'tactical-salvage',
  'gravity-anchor': 'universal',
};

const rewardStudy = (boon: MutationDefinition) => AUGMENT_IDS.some(id => id===boon.id) ? (AUGMENT_ART_ALIAS[boon.id] ?? boon.id) : REWARD_ART_MANIFEST[boon.id].studies[1];

const rigStudy: Record<RigId, string> = {breacher:'kinetic', pyro:'pyro', cryo:'cryo', arc:'arc'};
const installedStudies = new Set('acid afterquake arc cryo cycling demolition drive-dynamo ember-relay executioner fault-line forked-overload ice-road kinetic live-wire meltdown-core napalm-triplet pilgrim-pylon pyro recovery reinforced-bulwark reserve-thruster scorched-fan shard-harvest siege-plow slide-loader spreading-nova tactical-salvage twin-glacier twin-pylon universal wildfire'.split(' '));

/** Use a studio plate in Details. The faces themselves share one diagram scale. */
export function inspectionImage(boon?: MutationDefinition, rig?: RigId): string {
  const subject = boon ? rewardStudy(boon) : rig && rigStudy[rig];
  return subject && installedStudies.has(subject) ? studioImage(`reward-${subject}`) : '';
}
