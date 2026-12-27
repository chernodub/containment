import type { AudioEnvironment, UiCue } from '../contract';
import type { SfxClipSpec } from '../sfxCatalogTypes';

// Every control on the bridge belongs to the same instrument. The desk has porcelain
// keys, a brass shuttle and spring-loaded card sleeves. Its contacts close in pairs;
// only a decision that sticks gets the longer answering resonance.
const uiEnding = '. One close dry foley gesture, instant attack, soft treble. No beeps, music, voice or ambience';
const ambienceEnding = '. Quiet continuous stereo location recording, seamless loop. No voices, music, alarms, dramatic hits or white noise wash.';

type ClipExtra = { toneCeilingHz?: number };

function stinger(
  cue: UiCue, durationSeconds: number, dsp: SfxClipSpec['dsp'],
  targetPeak: number, rmsCap: number, prompt: string, { toneCeilingHz }: ClipExtra = {},
): SfxClipSpec {
  return {
    id: 'ui-' + cue, tier: 2, bus: 'ui', durationSeconds, dsp, targetPeak, rmsCap,
    promptInfluence: 0.75, prompt: prompt + uiEnding,
    ...(toneCeilingHz === undefined ? {} : { toneCeilingHz }),
  };
}

function ambience(environment: AudioEnvironment, durationSeconds: number, prompt: string): SfxClipSpec {
  return {
    id: 'ambience-' + environment, tier: 3, bus: 'ambience', durationSeconds,
    loop: true, dsp: 'ambience', targetPeak: 0.35, rmsCap: 0.08,
    promptInfluence: 0.75, prompt: prompt + ambienceEnding,
  };
}

function micro(
  cue: UiCue, maxDurationSec: number, targetPeak: number, rmsCap: number, prompt: string, { toneCeilingHz }: ClipExtra = {},
): SfxClipSpec {
  return {
    id: 'ui-' + cue, tier: 4, bus: 'ui', durationSeconds: 0.5, maxDurationSec,
    dsp: 'ui', targetPeak, rmsCap, promptInfluence: 0.8, prompt: prompt + uiEnding,
    ...(toneCeilingHz === undefined ? {} : { toneCeilingHz }),
  };
}

export const environmentAndUiClips = (): readonly SfxClipSpec[] => [
  // The sleeve passes the reader in 65 ms steps. Leave room for the first rarity signature.
  micro('card-deal', .105, .31, .06,
    'A single stiff punched card slides over brushed felt with a soft dry flap against the stop'),
  micro('card-pick', .165, .48, .105,
    'A gloved thumb pushes a ceramic key card through a tight sprung clip, short weighty snap'),
  micro('slot-click', .235, .51, .115,
    'A metal cartridge slides a finger width into its socket, one chunky padded latch bites tight'),
  micro('combo-snap', .25, .53, .115,
    'Two close sharp magnetic contacts click together and snap shut with a springy steel twang'),
  micro('slot-empty', .145, .43, .092,
    'A loose pin rattles once in an empty metal socket, a hollow little wooden tok'),
  stinger('rarity-enhanced', .5, 'ui', .47, .102,
    'A little bright brass pin springs up, a gentle tap and short rounded vibration'),
  stinger('rarity-prototype', .7, 'ui', .54, .118,
    'Pair of light taps on thin ceramic leaves a shimmering glassy overtone, warm and delicate'),
  stinger('rarity-experimental', 1.12, 'ui', .62, .134,
    'Two fast relay taps release a delicate shower of gold filaments, a rich floating metallic bloom swells and decays'),
  stinger('rarity-flourish', 1.42, 'ui', .65, .14,
    'Twin brushed metal shutters fly apart in quick succession, a wide soft rush revealing brilliant vibrating brass and glass harmonics'),
  stinger('capstone-reveal', .95, 'ui', .6, .13,
    'Heavy interlocking rings spin together, a rising friction whirr, then a short hollow bronze resonance'),
  stinger('slot-capstone', 1.08, 'ui', .67, .145,
    'Two short mechanical detents and one massive vault lock seating in a brass cradle, deep warm robust resonance'),
  stinger('signal-select', .72, 'ui', .56, .12,
    'Old telephone exchange, two quick switchboard taps connect a relay, the coil answers with a low rising magnetic hum'),
  stinger('overclock-acquired', .78, 'ui', .63, .14,
    'Small turbine spins up fast from a click, a smoothly climbing surge of power with a pneumatic stop'),
  stinger('room-enter', .76, 'ui', .62, .132,
    'Pressurised hatch closes immediately behind you with one dull seal thud then a short receding breath of air'),
  stinger('room-clear', 1.18, 'ui', .68, .148,
    'Two quick solid steel bolts unlatch, a brass pressure cylinder exhales with a soft round low resonance, relief'),
  stinger('boss-intro', 1.5, 'heavy-impact', .8, .19,
    'A huge emergency brake grabs, two blunt iron impacts pull a groaning steel cable taut, ominous deep descending vibration'),
  stinger('overdrive-ready', .82, 'ui', .73, .155,
    'Two power contacts close rapidly, capacitor surges upwards in pitch to a clean full-bodied electrical purr and locks in place'),
  stinger('draft-reveal', .52, 'ui', .51, .105,
    'A shallow tray of heavy cards slides out on ball bearings with a short cloth-lined swish and soft catch'),
  stinger('boon-acquired', .62, 'ui', .61, .134,
    'Two quick ratchet ticks seat a machined steel cylinder, confident warm spring vibration follows'),
  stinger('rig-equip', .7, 'ui', .68, .145,
    'Pulling a webbing strap tight across a thick armour vest, two hard buckles fasten with a deep chest thump'),
  stinger('death', 1.48, 'heavy-impact', .77, .17,
    'Suit power cuts out hard, one crushing contact thud, a servo slowing all the way down into sudden dead silence'),
  stinger('victory', 1.5, 'ui', .72, .155,
    'Two small relay taps unlock an enormous bay door, a broad release of pressure and a long radiant resonating hull tone'),
  stinger('checkpoint', .5, 'ui', .5, .105,
    'Tiny write head clacks twice then a data tape transport gently brakes to a stop inside a padded case'),
  {
    id: 'system-heartbeat', tier: 2, bus: 'ambience', durationSeconds: 1.3,
    loop: true, dsp: 'loop-effect', targetPeak: 0.34, rmsCap: 0.06, promptInfluence: 0.8,
    prompt: 'One soft low-passed heartbeat pair heard through a sealed suit, heavy first thud and softer second thud, leave the rest of the loop quiet with no breath or monitor tone, seamless steady background room tone, no music, no speech',
  },

  ambience('cryogenics', 11,
    'Inside an insulated cryogenic gallery. A distant refrigeration motor heard through double glass, delicate granular frost shifting under tension along the canopy, tiny brittle ice ticks far apart'),
  ambience('habitation', 10,
    'Empty pressurized passenger cabin with fabric walls. Low soft air returning through cloth vents, the warm creak of fitted wood as the hull flexes, intimate and very still'),
  ambience('security', 9,
    'Fortified steel checkpoint heard with a contact microphone. Heavy armored shutters held under hydraulic tension, thick low oil vibration and a faint intermittent shiver of the loose steel pins'),
  ambience('cargo', 13,
    'Listening from the floor of a cavernous freight hangar. Long distant flex of suspension cables straining under immense weight, soft chain links shifting high overhead, long hollow decay'),
  ambience('communications', 8,
    'Standing between two rows of old telephone exchange racks. Small bearing motors turning at slightly different speeds, a bed of very faint irregular electromechanical relay chatter deep inside sealed cabinets, no electronic beeps'),
  ambience('engineering', 10,
    'Heavy industrial drive behind a maintenance wall, twin offset cast iron flywheels slowly turning under load. A steady muted motor with a soft dry brushing of belts and bearings, no steam'),
  ambience('maintenance', 11,
    'A closed liquid cooling circuit in a narrow service tunnel. Thick fluid traveling through copper pipes, an uneven rolling of trapped bubbles and the soft two stroke motion of a distant water pump, no splashing'),
  ambience('infested', 13,
    'Enormous nest clinging to a steel tram. Slow uneven expansion of a porous wet membrane, taut sticky strands being stretched and released in a deep damp hollow. Organic, unsettling, almost asleep, no growling or animal calls'),
  ambience('containment', 9,
    'Inside a thick shield wall, two huge electrical transformers beating gently against one another, low magnetic vibration transmitted through the floor, layers of thin laminations resonating softly, no harsh buzz'),
  ambience('reactor', 12,
    'Standing on the vibrating deck above a massive ship reactor at constant load. Vast low rolling combustion behind three bulkheads, upper harmonics of a steadily spinning turbine drifting into a long metallic chamber, smooth and distant'),

  micro('hover', .065, .29, .057,
    'Single fingertip brushes a smooth porcelain key, a tiny muted pat on felt'),
  micro('select', .12, .43, .092,
    'Single white ceramic key pressed into a soft rubber stop, dry round soft clop'),
  micro('confirm', .31, .53, .116,
    'Two brisk little contacts tap then a brass armature seats with a satisfying low rounded clunk'),
  micro('back', .19, .41, .09,
    'A sprung lever flicks back and drops into a padded notch, soft low descending knock'),
  micro('denied', .235, .49, .105,
    'Blocked lock kicks twice against a stop, two short rough low knocks with a dry coil rasp',
    { toneCeilingHz: 1800 }),
  micro('tab', .15, .41, .09,
    'An index wheel shifts one position with a light papery scrape and a brass stop'),
  micro('toggle', .155, .44, .095,
    'One chunky bakelite rocker snaps over, a deep hollow plastic clack'),
  micro('slider', .06, .3, .058,
    'One tiny rubber-damped detent from a stepped brass dial, very soft dry tick'),
  micro('reroll', .41, .5, .108,
    'A rotary card sorter spools backwards in a quick run of soft rattling flaps then stops sharply'),
  micro('purchase', .44, .51, .115,
    'A mechanical ticket validator punches twice then a heavy rubber platen stamps the receipt'),
  micro('ability-ready', .155, .42, .084,
    'A single small relay arms with a clean bright ceramic click over a very short soft hum'),
  micro('low-health', .455, .5, .108,
    'A buckling air regulator inside a helmet, short dry gasping intake then two strained hollow valve knocks, no breathing'),
];

type UiSfxRoute = { clipId: string; level: number; priority: number; interval: number };

// Levels trim the mastered gesture before the UI bus. Scrubbing and travel are quieter and rate limited.
function route(cue: UiCue, level: number, priority = 75, interval = 0.07): UiSfxRoute {
  return { clipId: 'ui-' + cue, level, priority, interval };
}

export const UI_SFX_MAP: Readonly<Record<UiCue, UiSfxRoute>> = {
  hover: route('hover', 0.31, 55, 0.145),
  select: route('select', 0.65),
  confirm: route('confirm', 0.72),
  back: route('back', 0.57),
  denied: route('denied', 0.62, 85, 0.25),
  tab: route('tab', 0.55),
  toggle: route('toggle', 0.62),
  slider: route('slider', 0.34, 60, 0.08),
  'rarity-enhanced': route('rarity-enhanced', 0.6, 90, 0.25),
  'rarity-prototype': route('rarity-prototype', 0.74, 90, 0.25),
  'rarity-experimental': route('rarity-experimental', 0.9, 95, 0.35),
  'rarity-flourish': route('rarity-flourish', 0.95, 95, 0.45),
  'card-deal': route('card-deal', 0.46, 70, 0.04),
  'card-pick': route('card-pick', 0.7, 85, 0.1),
  'slot-click': route('slot-click', 0.8, 90, 0.15),
  'slot-capstone': route('slot-capstone', 1.0, 95, 0.45),
  'combo-snap': route('combo-snap', 0.72, 85, 0.2),
  'capstone-reveal': route('capstone-reveal', 0.8, 95, 0.35),
  'signal-select': route('signal-select', 0.72, 90, 0.25),
  'overclock-acquired': route('overclock-acquired', 0.8, 90, 0.25),
  'slot-empty': route('slot-empty', 0.34, 75, 0.15),
  'draft-reveal': route('draft-reveal', 0.58, 80, 0.45),
  'boon-acquired': route('boon-acquired', 0.82, 95, 0.45),
  'rig-equip': route('rig-equip', 0.86, 95, 0.45),
  reroll: route('reroll', 0.78, 75, 0.2),
  purchase: route('purchase', 0.72, 75, 0.2),
  'room-enter': route('room-enter', 0.70, 95, 0.45),
  'room-clear': route('room-clear', 0.82, 95, 0.45),
  'boss-intro': route('boss-intro', 0.95, 100, 1.2),
  'overdrive-ready': route('overdrive-ready', 0.85, 100, 0.45),
  'ability-ready': route('ability-ready', 0.61, 85, 0.24),
  'low-health': route('low-health', 0.8, 100, 2.5),
  death: route('death', 0.84, 100, 1.5),
  victory: route('victory', 0.90, 100, 1.5),
  checkpoint: route('checkpoint', 0.47, 70, 0.6),
};

export const ENVIRONMENT_SFX_MAP: Readonly<Record<AudioEnvironment, string>> = {
  cryogenics: 'ambience-cryogenics',
  habitation: 'ambience-habitation',
  security: 'ambience-security',
  cargo: 'ambience-cargo',
  communications: 'ambience-communications',
  engineering: 'ambience-engineering',
  maintenance: 'ambience-maintenance',
  infested: 'ambience-infested',
  containment: 'ambience-containment',
  reactor: 'ambience-reactor',
};
