import type { AlertCue } from '../alertCues';
import type { SfxClipSpec } from '../sfxCatalogTypes';
import type { AudioBus } from '../synthesis';

type EnemyPhase = 'warning' | 'attack' | 'death';
type Caste = 'crawler' | 'stalker' | 'spitter' | 'brute' | 'carrier' | 'warden' | 'matron' | 'boss';

const SUFFIX = ', immediate onset, clean close sound effect, dry, no music, no human voice';

function creature(caste: Caste, phase: EnemyPhase, durationSeconds: number, maxDurationSec: number,
  targetPeak: number, prompt: string): SfxClipSpec {
  const warning = phase === 'warning', death = phase === 'death';
  return {
    id: `enemy-${caste}-${phase}`, tier: death ? 2 : 1, bus: warning ? 'danger' : 'enemies',
    dsp: 'creature', prompt: prompt + SUFFIX, durationSeconds, maxDurationSec, promptInfluence: .78,
    targetPeak, rmsCap: warning ? .18 : death ? .14 : .155,
  };
}

const alert = (
  name: string, bus: AudioBus, dsp: SfxClipSpec['dsp'], durationSeconds: number, maxDurationSec: number,
  targetPeak: number, rmsCap: number, prompt: string,
): SfxClipSpec => ({
  id: `alert-${name}`, tier: 4, bus, dsp, prompt: prompt + SUFFIX,
  durationSeconds, promptInfluence: .65, targetPeak, rmsCap, maxDurationSec,
});

export const creatureAndAlertClips = (): readonly SfxClipSpec[] => [
  // The intake is the tell. The strike needs its own shape, and the final
  // exhale must leave the sound of the actual body landing to BodyFoley.
  creature('crawler', 'warning', .55, .29, .72,
    'Insect predator, two very fast dry mandible clicks climbing into a short woody ratchet, like a crab claw opening'),
  creature('crawler', 'attack', .5, .2, .62,
    'Insect mandibles bite shut with a tight snapping clack and a scrape of brittle shell'),
  creature('crawler', 'death', .55, .31, .62,
    'A beetle shell gives way with a small sharp crack, the last little leg rattles fading quickly'),

  creature('stalker', 'warning', .7, .435, .76,
    'Alien ambush predator inhaling through clenched fangs. A raspy sucked breath tightens and climbs into a wildcat snarl'),
  creature('stalker', 'attack', .6, .33, .71,
    'Sickle claws slash past the microphone, a whip of air with a single clipped feline snarl'),
  creature('stalker', 'death', .85, .68, .69,
    'Exhausted predatory cat, a coarse snarl sinks into a rasping final breath, intimate and airy'),

  creature('spitter', 'warning', .7, .49, .76,
    'A large reptile inflates a wet throat sac. A fast rising liquid gurgle presses against a taut squeaking membrane'),
  creature('spitter', 'attack', .65, .38, .68,
    'Thick spit propelled from a pressurized valve with a single wet pop and a narrow jet rushing past'),
  creature('spitter', 'death', .75, .59, .66,
    'A swollen wet sac rips. Air leaks with a falling gurgle through a few large viscous bubbles'),

  creature('brute', 'warning', 1.05, .75, .82,
    'Giant armored predator, grinding tooth scrape immediately into a rising guttural bull bellow. The chest vibrates in rough pulses'),
  creature('brute', 'attack', .8, .51, .77,
    'A massive horned beast swings, a short forceful grunt and the broad rush of an armored limb displacing air'),
  creature('brute', 'death', 1.15, .95, .75,
    'One mighty guttural bellow cracks halfway through and descends into a thick rattling animal exhale'),

  creature('carrier', 'warning', .85, .64, .75,
    'Brood carrier beast, two hollow throbs of a huge leathery sac stretching, many tiny scuttling noises stirring inside'),
  creature('carrier', 'attack', .75, .44, .7,
    'A swollen leathery flank snaps forward with a hollow flap and a quick flurry of insect wings'),
  creature('carrier', 'death', .95, .76, .68,
    'Large leathery egg case tears wide with a wet zipper crack, a little swarm of insect wings flutters out'),

  creature('warden', 'warning', 1.1, .84, .83,
    'Colossal armored guardian, two enormous shell plates knock together, then a roaring metallic throat rasp like a ship horn drawing breath'),
  creature('warden', 'attack', 1, .67, .79,
    'Armored giant throws its weight forward. Abrupt foghorn-like bark, venting breath and the scrape of interlocking armor'),
  creature('warden', 'death', 1.55, 1.3, .78,
    'Huge armored leviathan lets out one terminal horn-like bellow that collapses into choking pulses and rattling hollow armor plates'),

  creature('matron', 'warning', 1.1, .82, .81,
    'Insect hive mother draws breath, three uneven trills of cicada wings swelling over a deep trembling throat sac'),
  creature('matron', 'attack', .9, .56, .76,
    'Insect hive mother, a chattering shriek cuts into one wet whip of a heavy membrane, frantic wing flutter'),
  creature('matron', 'death', 1.5, 1.3, .76,
    'An enormous cicada swarm winds down in pitch and speed, a hollow animal moan ruptures into a few stranded wingbeats'),

  creature('boss', 'warning', 1.1, .85, .8,
    'Colossal insect monarch draws a deep breath, many jaws grinding over one abyssal throaty rumble'),
  creature('boss', 'attack', 1, .7, .77,
    'Many huge insect jaws slam together with a single deep roaring exhale'),
  creature('boss', 'death', 1.4, 1.15, .75,
    'The last call of a monstrous insect, a vast hollow roar splinters into rattling chitin and silence'),

  // Supplies are distinguished by the material the gloved hand would feel.
  alert('pickup', 'ui', 'mechanical', .55, .25, .48, .115,
    'Compact ammo box pulled against magnetic webbing, polite double clack and just a hint of rattling cartridges'),
  alert('medical', 'ui', 'ui', .65, .4, .52, .12,
    'Small medical auto injector clicks in, a quick soft puff of pressure and a warm rising electronic chirp'),
  alert('plate', 'ui', 'mechanical', .6, .33, .53, .125,
    'Heavy ceramic plate slots into a padded vest, soft scrape and two snug ceramic knocks'),
  alert('credit', 'ui', 'ui', .5, .19, .45, .11,
    'A tiny metal token falls through a counting machine, a short bright double tick with a damped bronze ring'),
  alert('shard', 'ui', 'ui', .5, .14, .39, .09,
    'A single rounded glass bead dropped into a felt cup, clean quiet resonant plip with a slight upward bend'),
  alert('armor-break', 'confirm', 'mechanical', .55, .27, .7, .165,
    'Thick ceramic armor splinters in two with a sharp close brittle crack and brief gritty crumble'),
  alert('critical', 'danger', 'ui', .67, .5, .64, .16,
    'A sealed helmet medical warning. Two uneven short low rasping buzzer pulses in quick succession, urgent yet restrained'),
  alert('flank', 'enemies', 'ui', .5, .28, .53, .13,
    'Two directional sonar taps from a small helmet speaker, hollow and muted, the second answering slightly higher'),
  alert('ambush', 'ui', 'ui', .6, .38, .59, .145,
    'Fast stuttering contact alarm on a vintage aircraft panel, three compact relay taps with a warm rising edge'),
  alert('resolved', 'ui', 'ui', .55, .32, .48, .12,
    'A spring relay relaxing, a pair of dry descending ticks with a soft resonant tail'),
  alert('exposed', 'ui', 'mechanical', .5, .27, .53, .13,
    'A steel latch slips out of its socket with a crisp two-part mechanical snap'),
  alert('elite', 'enemies', 'creature', .72, .52, .7, .16,
    'Three closely spaced throaty alien barks with rough vibrating overtones, an animal challenging its rival'),
  alert('charge', 'danger', 'heavy-impact', .8, .56, .74, .17,
    'Huge armored creature breaks into a sprint, two thunderous stomps with accelerating rush of air and grinding claw scrape'),
  alert('hazard-steam', 'danger', 'heavy-impact', .75, .57, .64, .15,
    'Industrial relief valve jumps open. A chesty bark and a quick loud rush of hot turbulent steam'),
  alert('hazard-arc', 'danger', 'energy', .6, .43, .64, .16,
    'Power cable shorts to a steel rail, an abrupt tearing arc spits out three irregular buzzing sparks'),
  alert('hazard-coolant', 'ui', 'energy', .65, .48, .52, .125,
    'A brittle pipe splits and releases a thin spray of freezing gas, a short crackling breath with icy ticks'),
  alert('hazard-hatch', 'enemies', 'mechanical', .8, .62, .68, .16,
    'A seized maintenance hatch is pried open from behind, bolts pop free with a scrape of heavy steel and a hollow clang'),
];

type EnemySfx = {
  clipId: string; baseRate: number; level: number; priority: number; interval: number; bus: 'danger' | 'enemies';
};

const ENEMY_VOICES: ReadonlyMap<string, Readonly<{ caste: Caste; rate: number }>> = new Map([
  ['crawler', { caste: 'crawler', rate: 1 }],
  ['stalker', { caste: 'stalker', rate: 1 }],
  ['spitter', { caste: 'spitter', rate: 1 }],
  ['brute', { caste: 'brute', rate: 1 }],
  ['carrier', { caste: 'carrier', rate: 1 }],
  ['skate', { caste: 'stalker', rate: 1.24 }],
  ['needle', { caste: 'crawler', rate: 1.28 }],
  ['leech', { caste: 'crawler', rate: .81 }],
  ['blister', { caste: 'spitter', rate: 1.27 }],
  ['reaper', { caste: 'stalker', rate: .79 }],
  ['harrier', { caste: 'stalker', rate: 1.16 }],
  ['viper', { caste: 'spitter', rate: 1.14 }],
  ['siren', { caste: 'carrier', rate: 1.28 }],
  ['mortar', { caste: 'spitter', rate: .74 }],
  ['quillback', { caste: 'spitter', rate: .91 }],
  ['bastion', { caste: 'brute', rate: .73 }],
  ['ram', { caste: 'brute', rate: 1.18 }],
  ['mauler', { caste: 'brute', rate: .86 }],
  ['weaver', { caste: 'carrier', rate: 1.15 }],
  ['bell', { caste: 'carrier', rate: .73 }],
  ['choir', { caste: 'carrier', rate: .9 }],
  ['champion', { caste: 'boss', rate: .88 }],
  ['warden', { caste: 'warden', rate: 1 }],
  ['matron', { caste: 'matron', rate: 1 }],
  ['queen', { caste: 'boss', rate: .84 }],
  ['queen-phase-2', { caste: 'boss', rate: .94 }],
  ['queen-phase-3', { caste: 'boss', rate: 1.04 }],
]);

/** Native enemy family, champion identity or Queen phase; unknown families use the crawler voice. */
export function resolveEnemySfx(family: string, phase: EnemyPhase, elite = false): EnemySfx {
  const { caste, rate } = ENEMY_VOICES.get(family) ?? { caste: 'crawler' as const, rate: 1 };
  const isWarning = phase === 'warning', isDeath = phase === 'death', boss = caste === 'boss' || caste === 'warden' || caste === 'matron';
  const priority = isDeath ? (boss ? 76 : 36)
    : isWarning ? (boss ? 94 : caste === 'crawler' ? 74 : 86)
    : boss || caste === 'brute' ? 72 : caste === 'crawler' ? 38 : 54;
  const interval = isWarning ? .095 : caste === 'crawler' ? .17 : .14;
  const level = isWarning ? (caste === 'crawler' ? .74 : .89)
    : boss || caste === 'brute' ? .78
    : caste === 'crawler' ? .52 : .69;
  return {
    clipId: `enemy-${caste}-${phase}`,
    baseRate: elite && !boss ? rate * .9 : rate,
    level: isDeath ? level * .74 : level,
    priority, interval,
    bus: isWarning ? 'danger' : 'enemies',
  };
}

type AlertSfx = Readonly<{
  clipId: string; rate: number; level: number; bus: AudioBus; priority: number; interval: number;
}>;

const route = (clipId: string, rate: number, level: number, bus: AudioBus): AlertSfx =>
  ({ clipId, rate, level, bus, priority: bus === 'ui' ? 42 : 88, interval: .24 });

/** Every native alert cue; related cues share a clip and separate by playback rate. */
export const ALERT_SFX_MAP: Readonly<Record<AlertCue, AlertSfx>> = Object.freeze({
  elite: route('alert-elite', 1, .95, 'enemies'),
  warden: { ...route('enemy-warden-attack', .83, .74, 'enemies'), priority: 72 },
  matron: { ...route('enemy-matron-attack', .81, .74, 'enemies'), priority: 72 },
  charge: route('alert-charge', 1, .8, 'danger'),
  exposed: route('alert-exposed', 1, .74, 'ui'),
  pod: route('alert-hazard-hatch', 1.04, .72, 'danger'),
  hatch: route('alert-hazard-hatch', .96, .78, 'enemies'),
  critical: route('alert-critical', 1, .78, 'danger'),
  armor: { ...route('alert-armor-break', 1, .84, 'confirm'), priority: 78 },
  ambush: route('alert-ambush', 1, .72, 'ui'),
  dark: route('alert-hazard-arc', .76, .62, 'ui'),
  coolant: route('alert-hazard-coolant', 1, .74, 'ui'),
  vent: route('alert-hazard-steam', .82, .62, 'ui'),
  conduit: route('alert-hazard-arc', .85, .64, 'ui'),
  brood: route('enemy-carrier-warning', .90, .58, 'ui'),
  sealed: route('alert-hazard-hatch', .78, .70, 'ui'),
  slip: route('alert-hazard-coolant', 1.04, .62, 'ui'),
  pressure: route('alert-hazard-steam', 1.04, .74, 'danger'),
  steam: route('alert-hazard-steam', .95, .74, 'danger'),
  arc: route('alert-hazard-arc', .96, .76, 'danger'),
  release: route('alert-resolved', .82, .68, 'ui'),
  encounter: route('alert-flank', .88, .52, 'ui'),
  flank: route('alert-flank', 1, .74, 'enemies'),
  crossfire: route('alert-flank', .90, .74, 'enemies'),
  resolved: route('alert-resolved', 1, .72, 'ui'),
  pickup: route('alert-pickup', 1, .70, 'ui'),
});
