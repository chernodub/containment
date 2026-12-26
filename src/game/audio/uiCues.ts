import type { UiCue } from './contract';
import type { CueRecipe, SynthLayer } from './synthesis';

/** Complete contract inventory, also used to build the audition controls. */
export const UI_CUES = [
  'hover', 'select', 'confirm', 'back', 'denied', 'tab', 'toggle', 'slider',
  'rarity-enhanced', 'rarity-prototype', 'rarity-experimental', 'capstone-reveal', 'signal-select', 'overclock-acquired', 'slot-empty',
  'draft-reveal', 'boon-acquired', 'rig-equip', 'reroll', 'purchase',
  'card-deal', 'rarity-flourish', 'card-pick', 'slot-click', 'slot-capstone', 'combo-snap',
  'room-enter', 'room-clear', 'boss-intro', 'overdrive-ready', 'ability-ready',
  'low-health', 'death', 'victory', 'checkpoint',
] as const satisfies readonly UiCue[];

// A shared interval language (open fifths, suspended seconds) keeps rewards and
// navigation coherent without turning the ship's interface into a melody box.
// The fallback matches the sampled set's padded low-mid palette: every authored pitch drops an
// octave and filters stop near 2.4 kHz, so a cold-start click never reads as a shrill beep.
const DARKEN = .5;
const tick = (frequency: number, delay = 0, gain = .5, duration = .10): SynthLayer => ({
  wave: 'metal', frequency: frequency * DARKEN, delay, gain, duration, attack: .004,
  decay: 5, cutoff: 2400, fm: .08,
});
const air = (duration: number, gain = .12, cutoff = 2600, delay = 0): SynthLayer => ({
  wave: 'noise', gain, cutoff: Math.min(cutoff, 1600), duration, delay, attack: .004, decay: 6,
});
const tone = (frequency: number, delay: number, duration: number, gain = .4): SynthLayer => ({
  wave: 'sine', frequency: frequency * DARKEN, gain, delay, duration, attack: .012, decay: 3,
  fm: .12, modRate: 2.01, cutoff: 2400,
});
const cue = (name: UiCue, duration: number, layers: readonly SynthLayer[], options: Partial<CueRecipe> = {}): CueRecipe => ({
  id: `ui:${name}`, family: 'ui', bus: 'ui', priority: 75,
  interval: .07, duration, layers, ...options,
});
const stinger = (name: UiCue, duration: number, layers: readonly SynthLayer[], options: Partial<CueRecipe> = {}): CueRecipe =>
  cue(name, duration, layers, { family: 'stinger', priority: 95, interval: .45, ...options });

// The same muted key and socket materials used for the recorded reward moments.
const thump = (frequency: number, endFrequency: number, delay: number, duration: number, gain: number): SynthLayer => ({
  wave: 'sine', frequency, endFrequency, delay, gain, duration, attack: .004, decay: 6, cutoff: 900,
});
const bell = (frequency: number, delay: number, duration: number, gain: number): SynthLayer => ({
  wave: 'sine', frequency, gain, delay, duration, attack: .012, decay: 3.4, fm: .1, modRate: 2.01, cutoff: 1800,
});
const click = (frequency: number, delay: number, duration: number, gain: number): SynthLayer => ({
  wave: 'metal', frequency, gain, delay, duration, attack: .002, decay: 7, cutoff: 1700, fm: .06,
});
const murmur = (duration: number, gain: number, cutoff: number, delay = 0): SynthLayer => ({
  wave: 'noise', gain, cutoff, duration, delay, attack: .006, decay: 7,
});

// Preserve the two contacts and the slower response of the case on cold starts.
const relay = (pitch: number, tail: number): SynthLayer[] => [
  click(413, 0, .063, .5), click(330, .058, .055, .38), murmur(.08, .13, 900),
  thump(pitch * 1.1, pitch * .8, .114, .1, .32), bell(pitch, .114, tail, .48),
  bell(pitch * 2.006, .118, tail * .83, .19),
];

const recipes: Readonly<Record<UiCue, CueRecipe>> = {
  hover: cue('hover', .065, [tick(1760, 0, .35, .055), air(.04, .12)], { rms: .025, interval: .09 }),
  select: cue('select', .12, [tick(880), tick(1320, .018, .18, .08), air(.06)], { rms: .040 }),
  confirm: cue('confirm', .31, relay(147, .19), { rms: .045 }),
  back: cue('back', .18, [tick(990, 0, .25, .08), tone(660, .045, .12, .35), air(.05, .08, 1700)], { rms: .035 }),
  denied: cue('denied', .235, [thump(143, 102, 0, .1, .5), thump(151, 110, .086, .14, .42), click(365, .086, .073, .22), air(.05, .28, 900)], { rms: .042, interval: .25 }),
  tab: cue('tab', .11, [tick(1100, 0, .4, .085), tick(1650, .025, .2, .07), air(.035, .1, 3400)], { rms: .032 }),
  toggle: cue('toggle', .16, [tick(550, 0, .4, .08), tick(1100, .04, .22, .1), air(.045, .12, 1800)], { rms: .038 }),
  slider: cue('slider', .05, [tick(1320, 0, .3, .045), air(.03, .12, 3800)], { rms: .022, interval: .045 }),
  'rarity-enhanced': stinger('rarity-enhanced', 0.23, [tone(560, 0, 0.21, 0.4), tone(740, 0.065, 0.165, 0.4)]),
  'rarity-prototype': stinger('rarity-prototype', 0.31, [tone(588, 0, 0.21, 0.4), tone(784, 0.065, 0.21, 0.4), tone(988, 0.13, 0.18, 0.4)]),
  // The jackpot: a low swell that settles into a warm open chord (A3 E4 A4 E5 under a soft shimmer). 110 Hz to 660 Hz, 0.8 s.
  'rarity-experimental': stinger('rarity-experimental', .80, [
    thump(98, 147, 0, .34, .5), bell(220, .04, .72, .42), bell(330, .10, .66, .36), bell(440, .17, .58, .30), bell(660, .25, .46, .16),
    murmur(.55, .10, 1500, .06),
  ], { rms: .095, interval: .35 }),
  // Two jackpot cards in one Cache: the same chord with a fifth and an octave above it and a longer bloom. 110 Hz to 880 Hz, 1.0 s.
  'rarity-flourish': stinger('rarity-flourish', 1.0, [
    thump(98, 147, 0, .4, .55), bell(220, .03, .9, .42), bell(330, .08, .84, .36), bell(440, .14, .76, .32), bell(660, .21, .62, .2), bell(880, .30, .5, .1),
    murmur(.7, .12, 1600, .05),
  ], { rms: .105, interval: .45 }),
  // A card sliding onto the table: a felt thump and a breath of paper. 110 Hz to 700 Hz, 0.11 s.
  'card-deal': cue('card-deal', .11, [thump(170, 112, 0, .09, .5), murmur(.07, .2, 700)], { rms: .032, interval: .04 }),
  // The chosen card pressed down. 120 Hz to 600 Hz, 0.16 s.
  'card-pick': cue('card-pick', .16, [thump(200, 120, 0, .13, .55), bell(294, .01, .12, .22), murmur(.05, .12, 600)], { rms: .045, interval: .1 }),
  // A module seating into its slot: a dull latch click and a short low note. 130 Hz to 1.7 kHz, 0.22 s.
  'slot-click': cue('slot-click', .22, [click(330, 0, .07, .5), thump(150, 104, 0, .14, .45), bell(392, .05, .15, .2)], { rms: .055, interval: .15, priority: 90 }),
  // A Cross-link or Singular locking in: a deep chord (D3 A3 D4) under a heavy seat. 60 Hz to 600 Hz, 0.62 s.
  'slot-capstone': stinger('slot-capstone', .62, [
    thump(92, 58, 0, .3, .6), click(260, .01, .08, .4), bell(147, .02, .56, .4), bell(220, .04, .5, .34), bell(294, .07, .44, .28),
    murmur(.2, .14, 900, .01),
  ], { rms: .092, interval: .45 }),
  // Two Division glyphs snapping together. 170 Hz to 1.7 kHz, 0.26 s.
  'combo-snap': cue('combo-snap', .26, [click(262, 0, .05, .3), click(330, .07, .05, .3), thump(180, 130, .13, .11, .5), bell(392, .13, .12, .24), click(520, .135, .04, .18)], { rms: .05, interval: .2, priority: 85 }),
  'capstone-reveal': stinger('capstone-reveal', 0.39, [tone(440, 0, 0.21, 0.4), tone(660, 0.075, 0.21, 0.4), tone(880, 0.13, 0.21, 0.4)]),
  'signal-select': stinger('signal-select', .72, relay(220, .55), {rms: .06}),
  'overclock-acquired': stinger('overclock-acquired', 0.32, [tone(494, 0, 0.21, 0.4), tone(660, 0.055, 0.21, 0.4), tone(988, 0.11, 0.21, 0.4)]),
  'slot-empty': cue('slot-empty', 0.09, [tick(374, 0, .22, .075)]),
  'draft-reveal': stinger('draft-reveal', .75, [
    air(.4, .25, 3400), tone(220, .04, .6, .45), tone(330, .12, .56, .35),
    tick(880, .22, .16, .45), tick(1320, .32, .12, .38),
  ], { rms: .085 }),
  'boon-acquired': stinger('boon-acquired', .62, [...relay(294, .5), click(480, .14, .1, .25)], { rms: .075 }),
  'rig-equip': stinger('rig-equip', .60, [
    { wave: 'noise', gain: .3, cutoff: 700, duration: .18, attack: .005, decay: 6 },
    tick(165, .02, .35, .22), tick(330, .08, .28, .3), tone(660, .16, .4, .32),
  ], { rms: .080 }),
  reroll: cue('reroll', .34, [tick(440, 0, .3, .13), tick(660, .055, .3, .13), tick(550, .11, .27, .13), tick(880, .19, .25, .14), air(.15, .12)], { rms: .045, interval: .2 }),
  purchase: cue('purchase', .42, [tick(660, 0, .35, .15), tick(1320, .075, .25, .18), tone(990, .14, .25, .35), air(.06, .1, 3400)], { rms: .050, interval: .2 }),
  'room-enter': stinger('room-enter', .85, [
    tone(110, 0, .8, .45), tone(165, .10, .65, .28), tick(660, .14, .2, .45),
    { wave: 'noise', gain: .3, cutoff: 1400, duration: .45, attack: .15, decay: 2 },
  ], { rms: .075 }),
  'room-clear': stinger('room-clear', 1.18, [
    ...relay(147, 1.05), bell(220, .285, .86, .28), air(.2, .15, 1600),
  ]),
  'boss-intro': stinger('boss-intro', 1.65, [
    { wave: 'sine', gain: .6, frequency: 66, endFrequency: 42, duration: 1.5, attack: .02, decay: 2, fm: .5 },
    { wave: 'metal', gain: .25, frequency: 98, endFrequency: 87, duration: 1.6, attack: .15, decay: 1, fm: 1.2, cutoff: 1800 },
    { wave: 'noise', gain: .3, cutoff: 1300, duration: 1.2, attack: .08, decay: 3 },
    tone(185, .25, 1.15, .2),
  ], { rms: .11, priority: 100, interval: 1.2 }),
  'overdrive-ready': stinger('overdrive-ready', .90, [
    { wave: 'sine', gain: .35, frequency: 330, endFrequency: 660, duration: .4, attack: .03, decay: 1, fm: .3 },
    tone(660, .32, .52, .36), tone(990, .38, .46, .3), tick(1320, .42, .17, .42), air(.3, .16, 4200),
  ], { rms: .095, priority: 100 }),
  'ability-ready': cue('ability-ready', .09, [tick(1100, 0, .3, .07), tone(1650, .012, .065, .12), air(.035, .08)], { rms: .022, interval: .18 }),
  'low-health': cue('low-health', .42, [tone(110, 0, .16, .5), tone(98, .21, .16, .35), air(.09, .15, 380)], { rms: .032, interval: 2.5 }),
  death: stinger('death', 1.50, [
    { wave: 'sine', gain: .45, frequency: 220, endFrequency: 55, duration: 1.4, attack: .025, decay: 2, fm: .35 },
    { wave: 'metal', gain: .22, frequency: 146.8, endFrequency: 73.4, duration: 1.2, attack: .01, decay: 3, cutoff: 1400 },
    { wave: 'noise', gain: .4, cutoff: 780, duration: .7, attack: .004, decay: 4 },
    tone(55, .3, 1.1, .3),
  ], { rms: .085, interval: 1.5, priority: 100 }),
  victory: stinger('victory', 1.75, [
    tone(220, 0, 1.6, .35), tone(330, .15, 1.4, .35), tone(440, .3, 1.3, .30),
    tone(550, .5, 1.1, .18), tick(880, .52, .12, .8), air(.4, .12, 3200),
  ], { rms: .1, interval: 1.5, priority: 100 }),
  checkpoint: cue('checkpoint', .48, [tick(550, 0, .25, .15), tone(825, .07, .3, .35), tick(1100, .18, .18, .25), air(.06, .12)], { rms: .04, interval: .6 }),
};

export const UI_RECIPES: readonly CueRecipe[] = UI_CUES.map(name => recipes[name]);

/** Quiet, rate-limited navigation and concise presentation beats. */
export function uiRecipe(cue: UiCue): CueRecipe { return recipes[cue]; }
