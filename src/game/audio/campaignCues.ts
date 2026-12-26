import type { CampaignCue, CampaignMix } from './contract';
import type { CueRecipe, SynthLayer } from './synthesis';

/** Level multipliers on the running score and the current room, never on user settings. */
export const CAMPAIGN_MIX: Record<CampaignMix, {score: number; room: number}> = {
  normal: {score: 1, room: 1},
  pod: {score: 0, room: .22},
  quiet: {score: .28, room: .72},
  isolated: {score: 0, room: .46},
  finale: {score: 0, room: .2},
  silence: {score: 0, room: 0},
};

type Name = CampaignCue | 'purser';
function cue(id: Name, duration: number, layers: SynthLayer[], options: Partial<CueRecipe> = {}): CueRecipe {
  return {
    id: 'meridian:' + id, family: 'impact', bus: 'impacts', priority: 79,
    duration, rms: .078, peak: .52, fastTransient: true, layers, ...options,
  };
}
const air = (delay: number, duration: number, cutoff: number, gain: number, attack = .003, decay = 4): SynthLayer =>
  ({wave: 'noise', delay, duration, cutoff, gain, attack, decay});
const ring = (delay: number, duration: number, frequency: number, gain: number, decay = 6): SynthLayer =>
  ({wave: 'metal', delay, duration, frequency, gain, cutoff: 3600, attack: .0012, fm: .13, decay});
const pressure = (delay: number, duration: number, frequency: number, endFrequency: number, gain: number): SynthLayer =>
  ({wave: 'sine', frequency, endFrequency, delay, duration, gain, attack: .007, decay: 5, drive: 1.4});
const resonance = (delay: number, duration: number, cutoff: number, gain: number, q: number): SynthLayer =>
  ({...air(delay, duration, cutoff, gain, .0008), bandpassQ: q});
const latch = (delay: number, gain = 1): SynthLayer[] => [
  resonance(delay, .042, 2070, .87 * gain, 1.8),
  resonance(delay + .004, .145, 322, 1.84 * gain, 2.4),
  {...ring(delay + .001, .098, 687, .119 * gain), fm: 1.8, modRate: 2.17},
  resonance(delay + .021, .04, 3462, .41 * gain, 1.36),
  {...ring(delay + .019, .145, 136, .175 * gain), fm: .74, modRate: 3.64},
];
const keyRing = (delay: number, gain: number): SynthLayer[] => [
  resonance(delay, .085, 1800, .73 * gain, 1.72),
  ring(delay + .002, .31, 1786, .148 * gain, 4.1), ring(delay + .013, .21, 2432, .083 * gain),
  ring(delay + .002, .117, 2660, .07 * gain), ring(delay + .006, .236, 3314, .078 * gain),
  resonance(delay + .026, .095, 3379, .53 * gain, 2.7),
];
const pulse = (delay: number, gain = 1): SynthLayer[] => [
  // A contact mike on an occupied berth. The valve closes twice under the foam.
  pressure(delay, .22, 107, 46, .74 * gain),
  air(delay, .17, 212, .36 * gain, .009),
  pressure(delay + .19, .145, 95, 51, .42 * gain),
  air(delay + .19, .13, 323, .36 * gain, .006),
];

/** The close pickup click and rising, breath-soft carrier belong to PURSER alone.
 * The shaft breaks off that same carrier and exposes the hiss underneath. */
const link: SynthLayer[] = [
  resonance(0, .108, 1010, .61, 2.1),
  ring(.002, .064, 345, .17),
  {wave: 'sine', delay: .024, duration: .174, frequency: 427, endFrequency: 521,
    gain: .31, attack: .02, decay: 3.9, fm: .15, modRate: 1.85},
];
export const PURSER_CUE = cue('purser', .205, link, {bus: 'ui', rms: .027, peak: .115, interval: 1.05});

/** Nonverbal cues share the game's seeded PCM bank and spatial mixer. A single
 * source owns each whole gesture so pausing or skipping never leaves a timer. */
export const CAMPAIGN_CUES: Record<CampaignCue, CueRecipe> = {
  wake: cue('wake', 1.96, [
    ...pulse(.05),
    {...air(.08, 1.8, 330, .55, .4, 2.5), bandpassQ: 1.2},
    {...pressure(.1, 1.3, 83, 51, .22), attack: .25, decay: 2, am: .5, pulse: 4.3},
    {...ring(.61, .78, 123, .081, 2), endFrequency: 91, fm: 1.63, attack: .09, am: .68, pulse: 12},
    ...pulse(1.02, .76), ...latch(1.43, .23),
  ], {bus: 'ui', rms: .055, peak: .35}),
  crack: cue('crack', .82, [
    pressure(0, .29, 146, 44, .9), air(0, .075, 1150, .98, .0006),
    {...ring(.006, .27, 316, .23), fm: 1.17}, ring(.021, .21, 1894, .13),
    resonance(.011, .21, 500, 1.4, 2.2), resonance(.03, .17, 1500, .52, .9),
    ring(.045, .34, 3094, .066), ring(.077, .38, 2130, .057), ring(.124, .41, 2769, .044),
    ...latch(.08, .68), ...latch(.18, .52),
    // Stress propagates in short, jagged bursts after the fist comes away.
    ...[.029, .042, .077, .081, .134, .139, .149, .219, .226, .31, .49].flatMap((t, i) => [
      air(t, .039, 3900, .64 - .041 * i, .0005),
      {...ring(t, .12 - .008 * i, 1742 + (i * 919) % 2060, .094 - .008 * i), fm: 1.21},
    ]),
  ], {bus: 'ui', peak: .68, rms: .114}),
  release: cue('release', 1.65, [
    pressure(0, .35, 177, 42, .94), air(0, .096, 3550, 1, .0006),
    {...air(.075, .98, 2700, .78, .063, 4), bandpassQ: .71},
    air(.14, 1.36, 674, .76, .23, 3.1),
    {...ring(.2, .88, 176, .21), endFrequency: 83, attack: .14, decay: 2.5, am: .52, pulse: 17},
    ...[.284, .397, .53, .62, .655, .816, .921, 1.26].flatMap((t, i) => [
      ring(t, .19, 1400 + (i * 1817) % 2730, .068 - .006 * i),
      resonance(t, .08, 2300, .39 - .036 * i, 1.57),
    ]),
    // The hoist bottoms out as the view opens to the deck.
    pressure(1.1, .44, 107, 40, .49), air(1.1, .27, 725, .52), ...latch(1.16, .35),
  ], {rms: .109, peak: .68}),
  weapon: cue('weapon', 1.14, [
    // Fabric, hand on the receiver, then the bolt as the stock seats.
    air(.12, .42, 640, .21, .08),
    ...latch(.54, .82), {...air(.59, .26, 1080, .62, .05), am: .63, pulse: 32},
    ring(.635, .09, 1878, .08), ...latch(.722), resonance(.725, .27, 363, 1.21, 2.5), ...latch(.835, .37),
  ], {rms: .095}),
  breach: cue('breach', 1.04, [
    // Pressure bows the duct inward. Two hard knocks, then something
    // lighter scuttles along the grille behind the buckled section.
    {...air(.042, .61, 930, .95, .042, 5), bandpassQ: .83, drive: 1.85},
    {...air(.085, .54, 276, .91, .017, 3.9), am: .44, pulse: 22},
    pressure(.088, .58, 147, 36, 1.18),
    {...ring(.094, .42, 138, .36), fm: 1.52, endFrequency: 108},
    resonance(.108, .22, 474, 1.35, 3), resonance(.21, .22, 316, 1.73, 2.76),
    ...[.324, .394, .437, .59, .626, .691].flatMap((t, i) => [
      resonance(t, .056, 3020 - i * 114, .58 - .061 * i, 1.6),
      {...ring(t + .006, .146, 791 + i % 3 * 182, .113 - i * .013), fm: 1.14},
    ]),
    {...air(.44, .6, 482, .32, .072, 3), bandpassQ: 1.53},
  ], {rms: .086, peak: .56, drive: 1.14}),
  pump: cue('pump', 3.56, [
    ...latch(.005, .77),
    {...ring(.061, 3.32, 38, .28, .94), endFrequency: 97, attack: .72, am: .42, pulse: 8},
    {...air(.14, 3.3, 328, .62, .73, 1.52), am: .41, pulse: 6.7},
    {...air(.81, 2.55, 1340, .29, .41, 2), bandpassQ: 3.6},
    // Each bank's solenoid answers the last one across the well.
    ...[.32, .91, 1.42, 1.86, 2.24, 2.59, 2.91, 3.19].flatMap((t, i) => [
      ...latch(t, .33 - i * .014), ring(t + .015, .27, 392 + (i % 3) * 47, .091),
    ]),
  ], {rms: .068, peak: .45}),
  pulse: cue('pulse', 2.64, [
    ...pulse(0), ...pulse(1, .83), ...pulse(2.04, .56),
    {...air(0, 2.49, 346, .22, .45, 2), bandpassQ: 1.3},
  ], {bus: 'ui', rms: .057, peak: .4}),
  door: cue('door', 1.18, [
    ...latch(0), ...latch(.105, .68), air(.07, .82, 928, .48, .084, 2.6),
    {...ring(.1, .74, 103, .23, 1.6), endFrequency: 67, attack: .1, am: .68, pulse: 19},
    air(.756, .28, 510, .63), pressure(.756, .41, 125, 43, .58),
  ]),
  key: cue('key', .62, [
    // Split ring and the two different pieces of metal swinging on it.
    air(0, .22, 830, .57, .025), ...latch(.042, .62),
    ...keyRing(.096, .86), ...keyRing(.164, .6), ...keyRing(.29, .42),
  ], {rms: .056, peak: .36}),
  scan: cue('scan', .94, [
    ...latch(.005, .28), {...air(.057, .75, 833, .29, .16, 2), bandpassQ: 1.9, am: .9, pulse: 23},
    {...ring(.094, .57, 191, .052, 1.6), attack: .074, endFrequency: 335},
    ...latch(.677, .42), ...latch(.741, .26),
  ], {rms: .05, peak: .36}),
  relay: cue('relay', 1.28, [
    ...latch(.002), ...latch(.126), ...latch(.17, .53),
    {...air(.1, .38, 2640, .58, .003), am: .76, pulse: 52},
    {...ring(.19, 1.03, 63, .28, 2), attack: .15, endFrequency: 94},
    ...[.39, .475, .542, .725].flatMap(t => latch(t, .21)),
  ]),
  send: cue('send', 1.74, [
    ...latch(.004), {...ring(.086, 1.55, 75, .18, 1.8), endFrequency: 164, attack: .32, fm: 1.24},
    {...air(.18, 1.3, 1128, .6, .09, 1.6), bandpassQ: 1.5, pulse: 28, am: .83},
    ...[.42, .59, .961, 1.13, 1.3].map(t => ring(t, .134, 845, .13, 3)),
  ], {rms: .069}),
  ack: cue('ack', 1.54, [
    {...air(0, 1.46, 1183, .46, .032, 2), bandpassQ: 1.1, am: .69, pulse: 38},
    // Answering telemetry has the same packet spacing but a distant, softened edge.
    ...[.081, .251, .62, .79, .96].map(t => ring(t, .11, 681, .085, 2)),
    ...latch(1.061, .5), pressure(1.09, .43, 126, 67, .22),
  ], {rms: .056, peak: .38}),
  simulation: cue('simulation', 5, [
    ...latch(.006, .91),
    {...ring(.12, 4.84, 106, .14, .8), endFrequency: 38, attack: .34, am: .36, pulse: 7},
    ...[.36, 1.21, 2.02, 2.79, 3.52, 4.24].flatMap((t, i) => [
      ...latch(t, .43), resonance(t + .021, .43, 211 - i * 19, 1.18, 3.1),
      {...air(t, .52, 829, .4), bandpassQ: 1.2},
    ]),
  ], {rms: .059, peak: .38}),
  print: cue('print', 2.04, [
    ...latch(0, .6),
    {...ring(.03, 1.72, 81, .066, .68), am: .52, pulse: 3.1, attack: .04},
    ...[.083, .41, .743, 1.062, 1.393].flatMap((t, i) => [
      {...ring(t, .24, 261, .176, 1.1), am: 1, pulse: 47, endFrequency: i % 2 ? 214 : 338, fm: 1.45},
      {...air(t, .26, 1473, .29, .012, 1.3), am: .95, pulse: 47, bandpassQ: 1.36},
      ...latch(t + .217, .21),
    ]),
    ...latch(1.77, .67), air(1.77, .25, 1337, .61),
  ], {rms: .063, peak: .43}),
  disconnect: cue('disconnect', 1.5, [
    ...link, {...link[2], delay: .32, frequency: 517, endFrequency: 280, duration: .117, decay: 2, am: 1, pulse: 37},
    {...air(.28, .91, 1438, .32, .21), bandpassQ: 1.17, am: .88, pulse: 26},
    ...latch(.714, .48), pressure(.72, .67, 117, 33, .25),
  ], {bus: 'ui', rms: .053, peak: .35}),
  crank: cue('crank', 2.26, [
    ...[0, .16, .284, .387, .477, .566, .661, .786].flatMap((t,i) => latch(t, .60 - .045 * i)),
    {...ring(.03, 1.77, 165, .21, 1.04), endFrequency: 86, attack: .19, fm: .86, am: .63, pulse: 14.8},
    {...air(.276, 1.57, 903, .48, .27, 1.6), bandpassQ: 1.6, am: .82, pulse: 16.9},
    {...air(.64, 1.1, 352, .6, .39, 1.33), bandpassQ: 2},
    ...latch(1.34, .33), ...latch(1.554, .5), pressure(1.782, .31, 99, 46, .52), ...latch(1.79),
    resonance(1.82, .38, 417, 1.17, 2.4), {...ring(1.817, .43, 122, .16), fm: 1.37},
    {...air(1.88, .37, 1127, .33, .031), bandpassQ: 1.22},
  ]),
  mill: cue('mill', 2.78, [
    ...latch(.08, .73), pressure(.191, .27, 181, 53, .62), ...latch(.223, .68),
    // The cutters retract into their sleeves as the drive loses power.
    {...air(.342, .71, 1553, .46, .06, 1.45), bandpassQ: 1.31},
    {...ring(.36, .65, 332, .102, 1.26), endFrequency: 417, fm: .41, am: .51, pulse: 48},
    ...latch(1.027, .43),
    {...ring(0, 2.46, 219, .28, 1.96), endFrequency: 37, fm: 1.13, modRate: 2.73},
    {...air(0, 2.48, 427, .51, .004, 1.68), bandpassQ: 1.72},
    // Six spokes passing the guard. Match the wheel's constant angular
    // deceleration from 6.42 radians per second to rest in 2.54 seconds.
    ...Array.from({length: 8}, (_, i) => {
      const angle = .41 + i * Math.PI / 3;
      const t = 2.54 * (1 - Math.sqrt(1 - 2 * angle / (6.42 * 2.54)));
      const speed = 1 - t / 2.54;
      return [
        resonance(t, .112 / speed, 657 + 642 * speed, .56 * speed, 1.87),
        {...ring(t, .15, 456, .098 * speed), fm: 1.94},
      ];
    }).flat(),
    ...latch(2.485, .29), resonance(2.528, .22, 314, .51, 2.72),
  ]),
  authorize: cue('authorize', 1.9, [
    // The same key, now under load. A distant contactor closes after the key seats.
    ...keyRing(0, .87), ...latch(.023, .84),
    ...latch(.21, .53), ...latch(.32), pressure(.33, .54, 142, 49, .63),
    air(.98, .58, 462, .64), pressure(.994, .85, 99, 34, .68),
    {...ring(1.02, .79, 76, .28), fm: .42},
  ], {rms: .085, peak: .58}),
  core: cue('core', 7, [
    // From the vault contact mike to the steel beneath the player's feet.
    ...pulse(.08, .68), ...pulse(1.08, .51), ...pulse(2.12, .36),
    {...ring(0, 7, 42, .45, .22), endFrequency: 112, attack: 6.99, am: .41, pulse: 2.1, drive: 1.65},
    {...pressure(.5, 6.5, 73, 47, .48), decay: 0, attack: 6.49, am: .26, pulse: 4.3},
    {...air(1.4, 5.6, 480, .8, 5.59, .1), am: .49, pulse: 6.1},
    {...air(4.3, 2.7, 1759, .74, 2.68, 0), bandpassQ: 1.18},
  ], {rms: .105, peak: .55, bus: 'ui'}),
  detonate: cue('detonate', .74, [
    pressure(.014, .71, 126, 30, 1), air(.006, .56, 1429, 1.36, .014, 5.4),
    {...ring(.012, .32, 91, .64), fm: 1.21, endFrequency: 45},
    {...air(.005, .44, 364, 1.5, .018), drive: 1.82},
  ], {rms: .157, peak: .77, drive: 1.6, priority: 100, bus: 'ui'}),
};
