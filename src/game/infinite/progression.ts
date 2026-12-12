import { chooseExpeditionRoute, type Expedition } from '../roguelike/expedition';
import { progressionFor } from '../roguelike/progression';
import { createRun, freezeRunState, generateRun } from '../roguelike/run';
import { STATIONS } from '../roguelike/stations';
import type { RunNode } from '../roguelike/types';
import { openingRoll } from '../waves/authoredEncounters';

/** The story route determines what the next level pays. Never enter a story room
 * or authorize the finale. Repeat the late stretch with a fresh deal each lap. */
export function advanceInfiniteProgression(expedition: Expedition, node: RunNode): Expedition {
  if (node.next[0] !== generateRun(expedition.run.seed).bossId) return chooseExpeditionRoute(expedition, node.next[0]);

  const { run, build, resources } = expedition;
  const seed = openingRoll(run.seed, 0x494e46, 1);
  const graph = generateRun(seed);
  const restart = graph.nodes.filter(n => n.reward === 'healing').at(-1)!;
  const previous = graph.nodes.slice(0, restart.depth);
  // A new route has no pending offers or service receipts. Preserve the order in
  // which tools were acquired so the story dealer can still offer their links.
  const tools = Object.values(STATIONS).filter(s => build.stationCards?.includes(s.tool))
    .sort((a,b) => run.stationClaims![a.tool]! - run.stationClaims![b.tool]!);
  const ordinary = previous.filter(n => n.reward === 'upgrade' && !progressionFor(n).guardian);
  const claims = Object.fromEntries(tools.map((station, i) => [station.tool, ordinary.filter(n => n.depth >= station.minimumDepth)[i].depth]));
  return Object.freeze({ build, resources, run: freezeRunState({
    ...createRun(seed), currentNodeId: restart.id, completedNodeIds: previous.map(n => n.id),
    ...(run.dealerEdition ? {dealerEdition: run.dealerEdition} : {}),
    liaison: run.liaison, luck: run.luck, rerollTokens: run.rerollTokens, swapped: run.swapped,
    ...(run.recipePin ? {recipePin: run.recipePin} : {}),
    ...(tools.length ? {stationClaims: claims} : {}),
  }) });
}
