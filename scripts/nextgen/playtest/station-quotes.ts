import type {DepthGame} from '../../../src/DepthGame';
import {CombatSystem} from '../../../src/game/combat/CombatSystem';
import {serviceCost, serviceRepairAmounts} from '../../../src/game/roguelike/economy';

// Older --game-ref snapshots apply their own free allocation to a combat copy
// inside canPurchaseService. Replay that step without changing the live player.
function legacyAllocation(game: DepthGame) {
  const preview = new CombatSystem();
  preview.setModifiers(game.combat.modifiers);
  preview.setBuild(game.expedition.build);
  if (!preview.restoreRunResources(game.combat.getRunResources())) return;
  const allocate = Reflect.get(game, 'serviceAllocation');
  if (typeof allocate !== 'function') return;
  allocate.call(game, preview);
  return preview;
}

/** Value only what a purchase adds after the included station recovery. */
export function stationQuotes(game: DepthGame & {previewServiceAllocation?(): CombatSystem | undefined}) {
  if (game.status !== 'reward' || !['healing', 'supplies'].includes(game.node.reward)) return;
  const preview = game.previewServiceAllocation ? game.previewServiceAllocation() : legacyAllocation(game);
  if (!preview) return;
  const {depth} = game.node;
  const free = preview.getRunResources();
  const amount = serviceRepairAmounts(game.difficulty);
  preview.restoreHealth(amount.heal);
  const heal = preview.snapshot.health - free.health;
  preview.restoreRunResources(free);
  const armor = preview.restoreArmor(amount.armor);
  return {
    health: free.health, medkits: free.medkits,
    heal: {gain: heal, cost: serviceCost('heal', depth)},
    armor: {gain: armor, cost: serviceCost('armor', depth)},
    medkitCost: serviceCost('medkit', depth),
  };
}
