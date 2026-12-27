import { BROOD_SPECIES, type BroodSpecies } from '../enemies/species';
import { SPECIES_POWER, type ElitePowerId } from '../enemies/elitePowers';
import { MELEE_ATTACKS } from '../enemies/meleeAttacks';
import { ELITE_CUES } from './combatCues';
import { resolveEnemySfx } from './catalogs/creatureAndAlertSfx';
import type { CueRecipe, SynthLayer } from './synthesis';

const rasp = (cutoff: number, duration: number, extra: Partial<SynthLayer> = {}): SynthLayer =>
  ({wave: 'noise', gain: .7, cutoff, duration, bandpassQ: 1.1, ...extra});
const cavity = (frequency: number, endFrequency: number, duration: number, extra: Partial<SynthLayer> = {}): SynthLayer =>
  ({wave: 'sine', gain: .54, frequency, endFrequency, duration, fm: 1.4, ...extra});
const click = (frequency: number, delay: number, gain = .53): SynthLayer =>
  ({wave: 'metal', frequency, delay, duration: .092, gain, decay: 5});

// Only an actual release can start an impact. The last part of each
// warning is a breath or creak which can die away safely on interruption.
type Call = CueRecipe & { species: BroodSpecies };
function call(id: BroodSpecies, duration: number, layers: SynthLayer[], release = false): Call {
  return {
    id: 'brood:' + id + (release ? ':strike' : ':load'), species: id, family: 'enemy', duration, layers,
    bus: release ? 'enemies' : 'danger', rms: release ? .105 : .128, peak: .54,
  };
}

const winding: Record<BroodSpecies, Call> = {
  skate: call('skate', .36, [
    rasp(1250, .185, {attack: .055, decay: 1.2}),
    rasp(2480, .22, {delay: .127, attack: .04, decay: 1.2}),
    cavity(554, 167, .25, {gain: .25, delay: .04}),
  ]),
  needle: call('needle', .485, [
    click(2210, 0), click(1560, .054),
    rasp(3370, .398, {delay: .067, attack: .14, decay: .9, pulse: 42, am: .84}),
    cavity(750, 1230, .31, {gain: .23, fm: .3, delay: .048, decay: 1.2}),
  ]),
  leech: call('leech', .33, [
    cavity(112, 409, .23, {fm: 4.7, modRate: .18, decay: .92, attack: .03}),
    cavity(334, 81, .137, {delay: .19, fm: 3}),
    rasp(1270, .287, {pulse: 17, am: .96}),
  ]),
  blister: call('blister', .625, [
    cavity(113, 548, .59, {pulse: 12, am: .65, attack: .06, decay: .86, fm: 3.2, modRate: .26}),
    rasp(1550, .58, {attack: .165, decay: .74}),
    ...[.01, .183, .306, .389, .454, .497].map((t, i) => click(912 + 130*i, t, .45)),
  ]),
  reaper: call('reaper', .59, [
    {wave: 'metal', frequency: 221, endFrequency: 683, gain: .42, duration: .524, attack: .18, decay: .74},
    rasp(1270, .56, {pulse: 26, am: .76, attack: .101, decay: 1.3}), click(615, 0),
  ]),
  viper: call('viper', .465, [
    rasp(3740, .25, {gain: .41, pulse: 39, am: .97}),
    rasp(2160, .42, {attack: .097, decay: 1, pulse: 57, am: .78}),
    cavity(865, 313, .256, {gain: .2, fm: 4.6, decay: 2}),
  ]),
  harrier: call('harrier', .51, [
    rasp(1840, .443, {attack: .04, decay: .89, am: 1, pulse: 11}),
    cavity(134, 73, .49, {fm: 4.5, attack: .034, decay: .8, pulse: 11, am: .91}),
    rasp(730, .31, {delay: .16, pulse: 22, am: .92}),
  ]),
  mortar: call('mortar', .68, [
    cavity(305, 61, .621, {fm: 2.24, modRate: .48, attack: .02, decay: .91, drive: 1.63}),
    cavity(98, 424, .33, {delay: .282, fm: 3.6, am: .74, pulse: 19, decay: 1}),
    rasp(550, .65, {attack: .33, decay: .69}),
  ]),
  quillback: call('quillback', .78, [
    ...[0, .076, .284, .36].map((delay, i) => click(i % 2 ? 1103 : 791, delay, .86)),
    rasp(2520, .73, {attack: .23, decay: .92, am: .61, pulse: 34}),
    cavity(250, 531, .652, {delay: .08, gain: .24, fm: 3.4, attack: .38, decay: .64}),
  ]),
  siren: call('siren', .51, [
    cavity(193, 471, .474, {attack: .062, decay: .97, fm: .82, pulse: 8, am: .66}),
    rasp(906, .31, {delay: .16, gain: .5}),
  ]),
  bastion: call('bastion', .68, [
    click(284, .008), click(407, .072), click(215, .128),
    rasp(718, .56, {attack: .149, delay: .101, pulse: 26, am: .67, decay: .8}),
    cavity(119, 62, .51, {attack: .158, decay: 1.1, drive: 1.6}),
  ]),
  ram: call('ram', .76, [
    cavity(133, 64, .21, {drive: 1.67}), cavity(119, 52, .22, {delay: .188, drive: 1.7}),
    rasp(980, .59, {delay: .127, attack: .156, pulse: 12, am: .91, decay: .83}),
    cavity(57, 138, .59, {delay: .13, attack: .23, decay: .6, fm: 4, modRate: .71}),
  ]),
  mauler: call('mauler', .73, [
    click(440, 0, .72), click(293, .258, .91),
    cavity(220, 67, .235, {fm: 2.3, drive: 1.47}),
    cavity(210, 56, .34, {delay: .26, fm: 2.9, drive: 1.5}),
    rasp(1390, .37, {delay: .327, attack: .11, decay: .71}),
  ]),
  weaver: call('weaver', .565, [
    {wave: 'pluck', frequency: 266, gain: .7, duration: .436, decay: 2.4},
    {wave: 'pluck', frequency: 501, gain: .52, duration: .28, delay: .18, decay: 2.4},
    rasp(2960, .46, {pulse: 18, am: .71, decay: 1.6}),
  ]),
  bell: call('bell', .675, [
    {wave: 'metal', frequency: 163, endFrequency: 121, duration: .54, gain: .51, decay: 2.7},
    cavity(176, 58, .476, {fm: .65, pulse: 5.3, am: .83}),
    rasp(550, .55, {attack: .16, decay: .87}),
  ]),
  choir: call('choir', .615, [
    cavity(285, 179, .54, {fm: 1.14, attack: .109, decay: .93, pulse: 7, am: .43}),
    cavity(292, 168, .473, {fm: 1.31, delay: .051, attack: .094, decay: .93}),
    rasp(1310, .44, {attack: .041, decay: 1.54}),
  ]),
};

const release: Partial<Record<BroodSpecies, Call>> = {
  blister: call('blister', .375, [
    cavity(310, 64, .208, {fm: 2.1, drive: 1.4}), rasp(2470, .258, {gain: .92}),
    rasp(860, .31, {delay: .033, pulse: 29, am: .57}),
  ], true),
  mortar: call('mortar', .42, [
    cavity(244, 46, .39, {drive: 1.62, fm: 1.07}),
    rasp(1420, .127), cavity(610, 206, .275, {delay: .089, gain: .23, fm: 2.16}),
  ], true),
  quillback: call('quillback', .26, [
    ...[0, .011, .036, .054].map((delay, i) => rasp(1900 + i*324, .156, {delay, gain: .87})),
    click(986, .018), click(1371, .049),
  ], true),
};

// The same head can strike up close. Clamp the valves, fold the spines or
// brace the horn instead of cueing a shell launch, a volley or a long charge.
function clench(id: BroodSpecies, layers: SynthLayer[]): Call {
  return {...call(id, MELEE_ATTACKS[id].windupMs/1000, layers), id: 'brood:' + id + ':clench'};
}
const close: Partial<Record<BroodSpecies, Call>> = {
  mortar: clench('mortar', [
    click(472, .01), click(192, .115, .81),
    cavity(176, 89, .412, {delay: .115, attack: .13, fm: 1.75, decay: .93}),
    rasp(1580, .303, {delay: .193, pulse: 8, am: .72}),
  ]),
  quillback: clench('quillback', [
    rasp(2870, .304, {pulse: 44, am: .86, highpass: true, decay: 1.1}),
    cavity(491, 231, .304, {delay: .078, fm: 2.7, modRate: .65, decay: .93}),
  ]),
  ram: clench('ram', [
    click(257, .014, .82), rasp(529, .455, {attack: .09, drive: 1.49, decay: 1.3}),
    cavity(107, 47, .552, {delay: .073, attack: .194, drive: 1.6, fm: 1.8, decay: .76}),
  ]),
};

export const BROOD_CUES = [...Object.values(winding), ...Object.values(release), ...Object.values(close)];

// Keep each established power cue intact at the end of the windup. Fill
// the lead-in with the movement of this animal's own breathing apparatus.
// A single buffer follows the hostile clock right through an interruption.
const preparation: Partial<Record<BroodSpecies,SynthLayer[]>> = {
  siren: [
    cavity(148, 489, .464, {fm: 1.38, modRate: .72, am: .66, pulse: 12, decay: .63}),
    rasp(1230, .56, {gain: .46, attack: .189, decay: 1.3}),
  ],
  bell: [
    cavity(226, 81, .573, {fm: .75, am: .84, pulse: 5.3, decay: .88}),
    rasp(456, .61, {attack: .05, pulse: 6, am: .71, decay: 1.28}),
  ],
  weaver: [
    {wave: 'pluck', frequency: 354, duration: .215, gain: .48, decay: 2.4},
    rasp(3220, .25, {gain: .93, attack: .05, pulse: 27, am: .76, decay: .72}),
    click(863, .143, .24),
  ],
  choir: [
    cavity(273, 182, .285, {fm: 1.16, pulse: 7, am: .38, attack: .017, decay: 1.1}),
    cavity(283, 163, .32, {fm: 1.12, delay: .024, attack: .043, decay: 1.6}),
    cavity(147, 318, .397, {gain: .23, fm: 1.84, delay: .213, attack: .182, decay: .7}),
  ],
};
const casts: Partial<Record<BroodSpecies,CueRecipe>> = {};
for (const id of BROOD_SPECIES) {
  const opening = preparation[id], power = SPECIES_POWER[id];
  if (!opening || !power || power.id === 'charge') continue;
  const cue = ELITE_CUES[power.id].warning, duration = power.windupMs / 1000;
  const lead = Math.max(0, duration - cue.duration);
  casts[id] = {...cue, id: 'brood:' + id + ':cast', duration, layers: [
    ...opening,
    ...cue.layers.map(layer => ({...layer, delay: lead + (layer.delay ?? 0)})),
  ]};
}
export const BROOD_CASTS = Object.values(casts);
export function broodCast(id: BroodSpecies, power: ElitePowerId) {
  return SPECIES_POWER[id]?.id === power ? casts[id] : undefined;
}

// Follow the bite transient with two wet contractions. This belongs to
// actual transfer, so a missed or fully armoured hit only plays the teeth.
export const LEECH_FEED: CueRecipe = {
  id:'brood:leech:feed', family:'enemy', bus:'enemies', duration:.335, rms:.096, peak:.48,
  layers:[
    rasp(1380, .224, {delay:.041, attack:.025, pulse:29, am:.91, decay:2.1, gain:.49}),
    cavity(215, 511, .081, {delay:.052, fm:2.06, attack:.011, decay:2.2}),
    cavity(350, 103, .096, {delay:.118, fm:2.67, attack:.012, decay:1.75}),
    cavity(169, 71, .15, {delay:.18, drive:1.4, fm:1.18, decay:2.15}),
  ],
};

export function broodCall(id: BroodSpecies, phase: 'warning' | 'attack', melee: boolean) {
  if (melee && close[id]) return phase === 'warning' ? close[id] : undefined;
  return phase === 'warning' ? winding[id] : release[id];
}

/** Mix the existing body recording into the species' own prewarmed buffer
 * once. The sample bank stays untouched. A missed download leaves the
 * complete procedural warning, and either path costs one mixer voice. */
export function blendBroodVoice(call: Call, target: AudioBuffer, samples: ReadonlyMap<string, AudioBuffer>) {
  const route = resolveEnemySfx(call.species, call.bus === 'danger' ? 'warning' : 'attack');
  const body = samples.get(route.clipId);
  if (!body) return;
  const left = body.getChannelData(0);
  const right = body.numberOfChannels > 1 ? body.getChannelData(1) : left;
  const out = target.getChannelData(0);
  const step = body.sampleRate * route.baseRate / target.sampleRate;
  const count = Math.min(out.length, Math.floor((left.length - 1) / step));
  const tail = Math.max(1, target.sampleRate * .042);
  for (let i = 0; i < count; i++) {
    const at = i * step, j = Math.floor(at), f = at - j;
    const a = left[j] + right[j], b = left[j + 1] + right[j + 1];
    const fade = Math.min(1, (count - 1 - i) / tail);
    out[i] = out[i] * .86 + (a + f * (b - a)) * .275 * fade;
  }
}
