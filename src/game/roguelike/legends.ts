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
    'Every fourth kill forms a gravity well that drags up to six enemies inward, then implodes for 78 damage (115 if the fourth kill was a launch, wall-slam or close kill) and launches survivors outward.',
  ),
  'wrecking-ball': legend(
    'wrecking-ball',
    'breacher',
    'Wrecking Ball',
    'Dashing sends a pair of wrecking balls into orbit.',
    'For 3 s after a dash, two orbiting weights launch enemies on contact for 44 damage. Circle the pack to line up wall slams. Each weight hits once per enemy.',
  ),
  'frost-vault': legend(
    'frost-vault',
    'cryo',
    'Frost Vault',
    'Bank kills as ice shards. Reload to fire them all.',
    'Store up to eight kills. Completing a reload releases one seeking shard per kill, 0.1 s apart. Each deals 44 damage and chills. Two shards freeze a target.',
  ),
  'time-debt': legend(
    'time-debt',
    'cryo',
    'Time Debt',
    'Survive a fatal blow. Pay the debt in 3.2 s or die.',
    'Once per room or Infinite level, stay at 1 HP, ignore hits for 3.2 s and freeze enemies within 120 u for 1 s. Score 2 kills, kill an Elite/Guardian or clear the room to recover 30 HP.',
  ),
  'second-sun': legend(
    'second-sun',
    'pyro',
    'Second Sun',
    'Burning kills hatch a miniature sun you can detonate.',
    'Every other direct hit ignites its target. Burning kills summon a hunting sun (4 s, 16 damage every 0.4 s in 75 u). Shooting through or dashing past it triggers a 150-unit Solar Flare for 65 damage and refreshes it.',
  ),
  'red-giant': legend(
    'red-giant',
    'pyro',
    'Red Giant',
    'Low health or broken armor charges Overdrive and rains meteors.',
    'At 65 HP or less, or with zero armor, gain 8% Overdrive charge each second. Overdrive calls down six meteors (ten when at 75 HP/15 armor or less), dealing 85 damage in 125 u. Tactical (Q) calls two meteors (three when vulnerable, 4 s cooldown), or five when spending full Overdrive charge.',
  ),
  phoenix: legend(
    'phoenix',
    'pyro',
    'Phoenix',
    'Empty or reload to throw out a returning firebird.',
    'The last shot (or reloading at 40%+ mag, 2.8 s cooldown) sends a wide firebird (56 u) down your aim line. It burns and deals 78 damage going out, 96 returning, and erupts for 65 damage when it returns to you.',
  ),
  'mirror-self': legend(
    'mirror-self',
    'arc',
    'Mirror Self',
    'A double echoes your ability hits from a second angle.',
    'A double replays damaging ability hits after 0.5 s for 50% damage (75% if you moved 75 u or dashed since casting), capped at 140 per echo, and shocks. Up to eight echoes per second.',
  ),
  thunderhead: legend(
    'thunderhead',
    'arc',
    'Thunderhead',
    'Move and dash to prime a lightning strike on your next shot.',
    'Every 260 units travelled (dashes count double) primes your next weapon hit to call lightning on your aimed target and jump twice. Each bolt deals 42 damage and shocks for 0.28 s.',
  ),
  'ghost-gun': legend(
    'ghost-gun',
    'arc',
    'Ghost Gun',
    'Swap weapons to leave a marking sentry behind you.',
    'Switch weapons (3.2 s cooldown) to leave a ghost turret for 3.5 s. It fires every 0.45 s for 20 damage and shock, prioritizing your last-shot target and marking shocked targets for +20% weapon damage.',
  ),
};
export type LegendId = keyof typeof LEGENDS;
export const LEGEND_IDS = Object.keys(LEGENDS) as LegendId[];
export const isLegend = (id?: string): id is LegendId => !!id && Object.hasOwn(LEGENDS, id);
