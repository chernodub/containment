import type { SfxClipSpec } from '../sfxCatalogTypes';
import type { AbilityEventPhase, AbilityId } from '../../abilities/contract';
import { ABILITY_CATALOG } from '../../abilities/catalog';

type Dsp = SfxClipSpec['dsp'];
type WorldPhase = Exclude<AbilityEventPhase, 'denied' | 'ready' | 'overdrive-ready'>;

const impactId = (id: AbilityId) => 'ability-' + id + '-impact';
const castId = (id: AbilityId) => 'ability-' + id + '-cast';
export const resolveAbilityLoopSfx = (id: AbilityId) => 'ability-' + id + '-loop';
const isolated = ', isolated cinematic sci-fi effect, clear detailed texture, no music or voices';

function impact(id: AbilityId, durationSeconds: number, dsp: Dsp, targetPeak: number, rmsCap: number, foley: string): SfxClipSpec {
  return { id: impactId(id), tier: 1, bus: 'abilities', durationSeconds, dsp, targetPeak, rmsCap, promptInfluence: .90, prompt: foley + isolated };
}

function loop(id: AbilityId, durationSeconds: number, targetPeak: number, rmsCap: number, foley: string): SfxClipSpec {
  return {
    id: resolveAbilityLoopSfx(id), tier: 2, bus: 'abilities', durationSeconds, loop: true, dsp: 'loop-effect',
    targetPeak, rmsCap, promptInfluence: .88,
    prompt: foley + ', no attack or fade, seamless steady loopable texture' + isolated,
  };
}

function accent(
  id: string, durationSeconds: number, dsp: Dsp, targetPeak: number, rmsCap: number, foley: string,
  maxDurationSec?: number, toneCeilingHz?: number,
): SfxClipSpec {
  return {
    id, tier: 2, bus: 'abilities', durationSeconds, dsp, targetPeak, rmsCap, promptInfluence: .86,
    prompt: foley + isolated, ...(maxDurationSec === undefined ? {} : { maxDurationSec }),
    ...(toneCeilingHz === undefined ? {} : { toneCeilingHz }),
  };
}

export const abilityClips = (): readonly SfxClipSpec[] => [
  // Breacher. Pistons, a bent girder and the weight of the deck beneath it.
  impact('ram', .7, 'heavy-impact', .84, .19,
    'A pile of hydraulic rods hits full extension in a single chesty slam, air punches out and the joints knock back'),
  impact('seismic-slam', 1.25, 'heavy-impact', .89, .22,
    'One immense downward pile driver strike. A deep circular shock rolls through flexing steel floor plates, a scatter of bolts skitters away'),
  impact('bulwark', .9, 'mechanical', .81, .185,
    'Three heavy ballistic shield plates telescope open in quick succession, a punchy steel latch locks them rigid'),
  impact('railbreaker', 1.65, 'ballistic', .92, .23,
    'One enormous magnetic rail cannon firing. An instantaneous sonic crack spears into the distance as the barrel kicks back with a deep resonant thunderclap'),

  // Cryo. Flexing lake ice and a rapid front of finer crystals.
  impact('frost-trail', .7, 'energy', .78, .175,
    'A fast skating blade on a frozen lake, a bright sliding cut and fine crystalline cracking moving away in a line'),
  impact('cryo-nova', 1.25, 'energy', .84, .19,
    'A sheet of lake ice cracks in every direction at once. A resonant elastic twang beneath a shower of tiny ice splinters'),
  impact('glacier', 1.25, 'energy', .85, .205,
    'Huge pillars of polar ice grind upward in three heavy steps. Deep grinding groan under a rain of hard ice crystals'),
  impact('whiteout', 1.35, 'heavy-impact', .83, .195,
    'A blast of polar wind swallows the room. One deep hollow ice boom, a broad rush of snow then a soft muffled vacuum'),

  // Pyro. Pressurized ignition with different amounts of air and liquid fuel.
  impact('afterburn', .75, 'heavy-impact', .81, .185,
    'Two short rocket thrusters kick in almost together. Compact low ignition punch with a bright strafing flame tail'),
  impact('flashfire', .95, 'heavy-impact', .85, .2,
    'A broad fan of airborne fuel ignites in one ripping flash, a resonant fireball rolls outwards then cuts off'),
  impact('napalm-charge', 1.1, 'heavy-impact', .84, .195,
    'A heavy canister lands with a hollow metallic impact, splits and spills a roaring sheet of bubbling fire across hard ground'),
  impact('meltdown', 1.4, 'heavy-impact', .9, .215,
    'A gigantic furnace backdraft erupts through a steel door. Deep percussive blast swells to a fiery roar, with a clatter of burning cinders'),

  // Arc. Mechanical copper contactors and tightly pitched current.
  impact('static-step', .65, 'energy', .78, .17,
    'One tight explosive snap from a spark gap with a deep electromagnetic kick and a fluttering blue spark tail'),
  impact('overload', 1, 'energy', .87, .195,
    'A lightning bolt leaps from one copper cable to the next. Instant crack of electricity, brief ripping thunder and three diminishing stray arcs'),
  impact('tesla-pylon', 1, 'energy', .81, .18,
    'A heavy transformer drops into its magnetic base, landing with a chunky steel clank and a rising whirr of charged copper coils'),
  impact('overclock', 1.35, 'mechanical', .84, .19,
    'Time slowing down. A taut clock spring snaps, the escapement clicks stretch apart and a warm motor whine dives in pitch'),

  loop('bulwark', 2.8, .38, .073,
    'Quiet steel shield under load, the sustained soft vibration of taut bracing rods and a low hydraulic motor'),
  loop('frost-trail', 2.8, .34, .06,
    'Cold gas crawling over frosted steel, quiet drifting air laced with tiny irregular crystal ticks'),
  loop('glacier', 3.2, .38, .07,
    'Deep blue glacial ice slowly groaning under pressure, slightly shifting pitch and tiny granular cracks in the distance'),
  loop('whiteout', 3.5, .47, .085,
    'Low enveloping winter wind heard from behind a thick snow bank, the texture of dry snow grains streaming past'),
  loop('afterburn', 2.8, .39, .07,
    'Narrow trail of gas flame burning across a hard surface, soft steady flutter like a distant blowtorch'),
  loop('napalm-charge', 3, .42, .075,
    'Thick liquid fuel burning in a shallow pool, muted boiling oil under a lively soft crackling flame'),
  loop('meltdown', 3.3, .46, .085,
    'Large furnace at full draw, velvety deep combustion rolling continuously with small dry embers sputtering in the draft'),
  loop('tesla-pylon', 3.2, .39, .073,
    'Quiet consistent hum of a live high voltage coil with fine irregular electrical ticks running along the windings'),
  loop('overclock', 3, .37, .067,
    'A clock escapement moving in slow motion. Muffled regular ticks suspended over a dark steady spinning turbine hum'),

  accent(castId('evade'), .6, 'mechanical', .64, .145,
    'Compact maneuvering thruster gives one quick burst of compressed air, fabric and harness rushing past the ear', .23),
  accent(castId('railbreaker'), .72, 'energy', .75, .17,
    'Superconducting magnets clamp together with a solid knock, power rises rapidly in a tight electrical sweep, no discharge', .26),
  accent(castId('seismic-slam'), .55, 'heavy-impact', .72, .165,
    'Piston pulls a taut spring back sharply, short inward rushing air and a compressed metal groan, no impact', .22),
  accent(castId('napalm-charge'), .55, 'mechanical', .7, .16,
    'One grenade canister pops out of a compressed gas launcher with a hollow tubular thump', .19),
  accent(castId('overclock'), .6, 'mechanical', .68, .15,
    'A brass clockwork key twists briskly through three ratchet teeth and stops', .24, 4100),

  accent('ability-cast-kinetic', .5, 'mechanical', .65, .15,
    'A hydraulic ram unlocks with a single piston clack and draws air through its seal', .22),
  accent('ability-cast-cryo', .5, 'energy', .64, .145,
    'An evacuated cryogenic valve opens with a crystalline click and a quick updraft of frosty mist', .2),
  accent('ability-cast-pyro', .5, 'mechanical', .65, .145,
    'Gas pilot lighter, quick flint scratch and one short puff of ignition', .22),
  accent('ability-cast-arc', .5, 'energy', .64, .15,
    'A copper knife switch slams shut, sharp snap with an instant electrical chirr', .18),
  accent('ability-pulse-kinetic', .5, 'heavy-impact', .62, .14,
    'Short hydraulic hammer rebound felt through a vibrating steel deck, one muted knock', .19),
  accent('ability-pulse-cryo', .5, 'energy', .61, .13,
    'Single small ice crystal splits with a clear pitched tick and a little breath of powder', .17),
  accent('ability-pulse-pyro', .5, 'heavy-impact', .62, .135,
    'One large bubble of burning fuel pops with a small sputtering breath of flame', .17),
  accent('ability-pulse-arc', .5, 'energy', .62, .14,
    'A short bright arc jumps a copper spark gap and dies in a single buzzing pop', .15),
  accent('ability-tail-kinetic', .65, 'heavy-impact', .7, .16,
    'A heavy steel brace folds away with two diminishing hollow clunks and a short spring recoil', .46),
  accent('ability-tail-cryo', .65, 'energy', .68, .16,
    'A thin wall of brittle ice collapses in a cascade of tiny crystal chimes over a low crack', .46),
  accent('ability-tail-pyro', .62, 'heavy-impact', .65, .15,
    'A gas burner snaps shut with a heavy valve click and a dying puff of warm air', .42),
  accent('ability-tail-arc', .65, 'energy', .68, .155,
    'Electric motor switches off, the coil glides down in pitch with a final tiny spark', .46),
];

// Some performances cover only one part of the action. The receiver opens
// behind the ram, the rail's near crack leads the thunder, and the napalm
// ignites after the can hits. One complementary layer at most per payoff.
type Detail = readonly [clip: string, level: number, rate: number, delay: number];
export const ABILITY_IMPACT_DETAILS: Partial<Record<AbilityId, Detail>> = {
  ram: ['reload-bolt-rack', .46, .74, .015],
  'seismic-slam': ['impact-body', .58, .69, .009],
  railbreaker: ['weapon-rifle-blast', .69, .79, 0],
  'cryo-nova': ['ability-whiteout-impact', .41, 1.28, .009],
  glacier: ['elemental-shatter', .46, .82, .092],
  whiteout: ['ability-cryo-nova-impact', .43, .73, .034],
  'napalm-charge': ['ability-flashfire-impact', .54, .87, .084],
  'static-step': ['ability-overload-impact', .44, 1.28, .005],
  overload: ['ability-tesla-pylon-impact', .43, .86, .022],
};

export function resolveAbilitySfx(ability: AbilityId, phase: WorldPhase, clips: ReadonlyMap<string, AudioBuffer>): {
  clipId: string; rate: number; level: number; priority: number; interval: number;
} {
  if (ability === 'evade') return { clipId: castId('evade'), rate: 1, level: .64, priority: 64, interval: .08 };
  const { element, slot } = ABILITY_CATALOG[ability];
  const overdrive = slot === 'overdrive';
  switch (phase) {
    // The dash resolves at arrival and has no separate impact event.
    case 'dash-end':
    case 'impact':
      return { clipId: impactId(ability), rate: 1, level: slot === 'dash' ? .56 : overdrive ? .92 : .78, priority: overdrive ? 90 : 72, interval: .035 };
    case 'dash-start':
    case 'cast': {
      const signature = castId(ability);
      const hasSignature = phase === 'cast' && clips.has(signature);
      return {
        clipId: hasSignature ? signature : 'ability-cast-' + element,
        rate: hasSignature ? 1 : phase === 'dash-start' ? 1.05 : 1,
        level: hasSignature ? .65 : .48, priority: overdrive ? 76 : 58, interval: .035,
      };
    }
    case 'link':
    case 'tick':
      return {
        clipId: 'ability-pulse-' + element, rate: phase === 'link' ? 1.04 : 1,
        level: phase === 'link' ? .27 : .19, priority: 48, interval: phase === 'link' ? .095 : .26,
      };
    case 'burst':
    case 'end':
      return {
        clipId: 'ability-tail-' + element, rate: 1,
        level: phase === 'burst' ? .72 : .55, priority: phase === 'burst' ? 68 : 60, interval: .035,
      };
  }
}
