import type { RigId } from '../abilities/contract';

function legend<Id extends string>(id: Id, rig: RigId, name: string, whatChanges: string, description: string) {
  const family = rig === 'breacher' ? 'Kinetic' : rig === 'cryo' ? 'Cryo' : 'Reactor';
  return Object.freeze({ id, rig, name, whatChanges, description, family, tradeoff: '', rarity: 'rare' as const });
}

export const LEGENDS = {
  'black-hole': legend(
    'black-hole',
    'breacher',
    'Black Hole',
    'Every fourth kill pulls a crowd into a collapsing star.',
    'Every fourth kill forms a gravity well. It drags up to six enemies inward, then implodes for 48 damage after 0.8 s.',
  ),
  'wrecking-ball': legend(
    'wrecking-ball',
    'breacher',
    'Wrecking Ball',
    'Dashing sends a pair of wrecking balls into orbit.',
    'For 3 s after a dash, two orbiting weights launch enemies on contact for 32 damage. Circle the pack to line up wall slams. Each weight hits once per enemy.',
  ),
  'frost-vault': legend(
    'frost-vault',
    'cryo',
    'Frost Vault',
    'Bank kills as ice shards. Reload to fire them all.',
    'Store up to six kills. Completing a reload releases one seeking shard per kill, 0.1 s apart. Each deals 24 damage and chills. Two shards freeze a target.',
  ),
  'time-debt': legend(
    'time-debt',
    'cryo',
    'Time Debt',
    'Survive a fatal blow. Kill within 4 s or die.',
    'Once per room or Infinite level, stay at 1 HP and ignore hits for 4 s. Kill an enemy or clear the room to recover 25 HP. Healing alone cannot pay the debt.',
  ),
  'second-sun': legend(
    'second-sun',
    'pyro',
    'Second Sun',
    'Burning kills hatch a miniature sun that hunts the swarm.',
    'Every other direct hit ignites its target. Burning kills summon a sun that pursues enemies for 3 s, burning and dealing 10 damage every 0.35 s. Burning kills refresh it.',
  ),
  'red-giant': legend(
    'red-giant',
    'pyro',
    'Red Giant',
    'Low health charges Overdrive. Casting it rains meteors.',
    'At 50 HP or less, gain 5% Overdrive charge each second. Overdrive calls down four meteors, or eight at low health. Each burns and deals 42 damage.',
  ),
  phoenix: legend(
    'phoenix',
    'pyro',
    'Phoenix',
    'Empty the magazine to throw out a returning firebird.',
    'The last shot sends a firebird down your aim line. It burns and deals 32 damage on the way out and back. Move to steer the return.',
  ),
  'mirror-self': legend(
    'mirror-self',
    'arc',
    'Mirror Self',
    'A double echoes your ability hits a half-second later.',
    'A double replays damaging ability hits at their original positions after 0.5 s. Each echo seeks a nearby enemy for 60% damage and shocks it. Up to eight echoes per second.',
  ),
  thunderhead: legend(
    'thunderhead',
    'arc',
    'Thunderhead',
    'Keep moving to call lightning down on distant enemies.',
    'Every 350 units travelled, lightning strikes the farthest visible enemy within 540 units and jumps twice. Each bolt deals 24 damage and shocks.',
  ),
  'ghost-gun': legend(
    'ghost-gun',
    'arc',
    'Ghost Gun',
    'Swap weapons to leave a sentry firing behind you.',
    'Switch weapons to leave a ghost turret for 3 s. It hits the nearest visible enemy within 360 units every 0.5 s for 18 damage and shock. One turret at a time.',
  ),
};
export type LegendId = keyof typeof LEGENDS;
export const LEGEND_IDS = Object.keys(LEGENDS) as LegendId[];
export const isLegend = (id?: string): id is LegendId => !!id && Object.hasOwn(LEGENDS, id);
