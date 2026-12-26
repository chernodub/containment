import type { CueRecipe, SynthLayer } from './synthesis';

export type WeaponCueId = 'pistol' | 'rifle' | 'shotgun' | 'plasma' | 'rocket';
export type ImpactCueId = 'flesh' | 'armor' | 'blocked' | 'kill' | 'body' | 'wall'
  | 'small-explosion' | 'explosion' | 'large-explosion' | 'reload' | 'vent' | 'dry' | 'plasma-hit' | 'shell' | 'hurt' | 'grenade' | 'switch';
export type EnemyCuePhase = 'warning' | 'attack' | 'death';

const noise = (gain: number, cutoff: number, duration: number, extra: Partial<SynthLayer> = {}): SynthLayer =>
  ({ wave: 'noise', gain, cutoff, duration, ...extra });
const tone = (gain: number, frequency: number, endFrequency: number, duration: number, extra: Partial<SynthLayer> = {}): SynthLayer =>
  ({ wave: 'sine', gain, frequency, endFrequency, duration, ...extra });
const metal = (gain: number, frequency: number, duration: number, extra: Partial<SynthLayer> = {}): SynthLayer =>
  ({ wave: 'metal', gain, frequency, duration, ...extra });

/** Secondary layers sit behind the recorded round-robin attack. Wind-up,
 * ignition, arcing contacts and breaking glass have independent envelopes. */
function signature(id: string, duration: number, ...layers: SynthLayer[]): CueRecipe {
  return { id: 'evolution:' + id, family: 'weapon', bus: 'weapons', duration, rms: .087, peak: .44, priority: 49, layers };
}
const glass = (frequency: number, delay: number): SynthLayer =>
  ({wave: 'pluck', frequency, delay, duration: .14, gain: .43, decay: 2.8});
const spark = (from: number, to: number, delay: number, duration: number) =>
  tone(.72, from, to, duration, {fm: 1.65, modRate: 2.7, delay, am: .5, pulse: 52});

// Each onset is a single prewarmed voice. Only offensive windups duck the mix.
function eliteCue(id: string, duration: number, layers: SynthLayer[], danger = false): CueRecipe {
  return {id: 'elite:' + id, family: 'enemy', bus: danger ? 'danger' : 'enemies',
    priority: danger ? 81 : 65, interval: .25, rms: danger ? .105 : .085, duration, layers};
}
export const ELITE_CUES = {
  // A continuous pressure whistle narrows to a sharp, wet discharge.
  lance: {
    warning: eliteCue('lance:warning', .48, [
      noise(.6, 2900, .35, {attack: .025, decay: 2}),
      tone(.85, 480, 1670, .48, {attack: .06, decay: .65, fm: .38}),
      tone(.38, 240, 835, .46, {attack: .09, decay: .8, am: .55, pulse: 22}),
    ], true),
    active: eliteCue('lance:active', .19, [
      noise(1, 5200, .15, {attack: .002}), tone(.8, 1680, 170, .14, {fm: .85}),
      tone(.65, 290, 85, .16, {delay: .03, fm: 2.4}),
    ]),
  },
  // Two hollow knocks, then a single low, expanding pulse on release.
  ring: {
    warning: eliteCue('ring:warning', .5, [
      metal(.8, 330, .28, {endFrequency: 210, decay: 2}),
      metal(1, 440, .29, {endFrequency: 280, delay: .21, decay: 2}),
      tone(.6, 125, 210, .49, {attack: .03, decay: 1, am: .7, pulse: 5}),
    ], true),
    active: eliteCue('ring:active', .32, [
      tone(1, 205, 48, .32, {decay: 3}), metal(.45, 490, .21, {endFrequency: 150}),
      noise(.75, 1700, .28, {attack: .035, decay: 3}),
    ]),
  },
  // A soft intake swells into a pulsing throat sac, cut short by an interrupt.
  mend: {
    warning: eliteCue('mend:warning', .53, [
      noise(.37, 1680, .51, {attack: .12, decay: .83, am: .84, pulse: 8}),
      tone(.78, 123, 364, .49, {attack: .08, decay: .72, fm: .68}),
    ]),
    active: eliteCue('mend:active', .39, [
      tone(.94, 210, 681, .25, {attack: .024, decay: 2, fm: .8}),
      noise(.64, 2480, .28, {delay: .08, decay: 3}),
    ]),
    break: eliteCue('mend:break', .21, [
      noise(.84, 3370, .094, {attack: .003}),
      tone(.82, 306, 73, .196, {decay: 3, fm: .65}),
    ]),
  },
  // The two strands settle a fifth apart. A dry crack and falling twang cut them loose.
  link: {
    warning: eliteCue('link:warning', .27, [
      tone(.7, 196, 392, .27, {attack: .05, decay: .9}),
      tone(.5, 294, 588, .22, {delay: .05, attack: .04, decay: .9}),
    ]),
    active: eliteCue('link:active', .31, [
      glass(784, 0), glass(1176, .055),
      tone(.6, 392, 392, .31, {am: .4, pulse: 9, decay: 2}),
    ]),
    break: eliteCue('link:break', .23, [
      noise(1.3, 6800, .04, {attack: .001}), glass(1176, .008),
      tone(.95, 784, 98, .21, {delay: .012, fm: .8, decay: 2.8}),
      tone(.85, 185, 55, .13, {delay: .02}),
    ]),
  },
};

export const SIGNATURE_CUES = {
  Rime: signature('rime', .26, tone(.55, 720, 1420, .18), glass(2400, .05), glass(3030, .094)),
  Sleet: signature('sleet', .145, metal(.5, 1020, .083), glass(1520, .015), noise(.18, 6600, .052)),
  Hail: signature('hail', .31, noise(.51, 3460, .17), glass(620, .016), glass(1060, .06), glass(1970, .105)),
  Prism: signature('prism', .26, tone(.52, 460, 1030, .12), glass(1320, .05), glass(910, .085)),
  Gravity: signature('gravity', .43, tone(.64, 226, 42, .26), noise(.56, 1220, .32, {attack: .12, decay: 1.6}),
    tone(.68, 51, 310, .24, {delay: .12, attack: .1, decay: 1.1}), metal(.3, 184, .08, {delay: .35})),
  Quake: signature('quake', .42, tone(.85, 145, 39, .3), metal(.33, 224, .11), tone(.57, 118, 47, .2, {delay: .14})),
  Driver: signature('driver', .145, tone(.62, 260, 74, .11), metal(.58, 473, .08, {delay: .045})),
  Circuit: signature('circuit', .136, spark(184, 760, 0, .1), spark(730, 317, .056, .078)),
  Fork: signature('fork', .25, spark(224, 1200, 0, .14), spark(570, 162, .064, .14), noise(.3, 4100, .08)),
  Halo: signature('halo', .28, spark(630, 248, 0, .16), tone(.46, 819, 810, .21, {delay: .047, am: .5, pulse: 25})),
  Daybreak: signature('daybreak', .46, noise(.77, 1210, .39, {attack: .025, decay: 2}), tone(.61, 336, 46, .28),
    metal(.26, 810, .23, {delay: .12})),
  Flare: signature('flare', .21, tone(.61, 430, 115, .16), noise(.51, 2700, .18, {delay: .026, am: .38, pulse: 38})),
  Fuse: signature('fuse', .144, noise(.6, 1960, .14), tone(.5, 376, 116, .092), metal(.26, 730, .05, {delay: .061})),
} satisfies Record<import('../roguelike/evolutions').Form,CueRecipe>;

/** Dry attack over the spatial contact sample. Short enough to separate successive rifle hits. */
export const HIT_ACCENTS = {
  fire: {id:'contact:fire',family:'impact',bus:'impacts',duration:.43,priority:66,interval:.15,rms:.1,peak:.49,
    layers:[tone(.95,154,42,.28),noise(.86,1150,.38,{attack:.032,decay:1.75}),
      noise(.48,3800,.25,{delay:.055,pulse:46,am:.91}),noise(.38,5100,.085,{delay:.25})]},
  ice: {id:'contact:ice',family:'impact',bus:'impacts',duration:.38,priority:65,interval:.13,rms:.092,peak:.46,
    layers:[noise(.9,6700,.054),metal(.53,1150,.13),tone(.72,420,74,.12),glass(2440,.043),
      glass(1610,.072),glass(3220,.122),glass(2090,.195)]},
  arc: {id:'contact:arc',family:'impact',bus:'impacts',duration:.19,priority:64,interval:.11,rms:.09,peak:.45,
    layers:[noise(.72,6700,.031),spark(1170,135,.004,.102),spark(166,770,.044,.094),tone(.5,180,69,.15)]},
  rupture: {id:'contact:rupture',family:'impact',bus:'impacts',duration:.24,priority:66,interval:.09,rms:.1,peak:.5,
    layers:[noise(.9,5200,.023,{attack:.001}),tone(.94,206,43,.19,{fm:.29}),metal(.27,1760,.088,{delay:.009}),
      noise(1.05,1250,.19,{delay:.012,am:.87,pulse:41,decay:2.6}),
      tone(.42,478,116,.065,{delay:.041,fm:1.55}),noise(.53,3200,.12,{delay:.045,am:.9,pulse:67,decay:2}),
      tone(.22,370,850,.039,{delay:.083,fm:1.1}),noise(.38,1900,.078,{delay:.123})]},
  carom: {id:'contact:carom',family:'impact',bus:'impacts',duration:.155,priority:55,interval:.063,rms:.078,peak:.4,
    layers:[tone(.95,164,50,.14),noise(.86,2150,.052),metal(.22,816,.08,{delay:.02})]},
  strike: {id:'contact:strike',family:'impact',bus:'impacts',duration:.085,rms:.078,peak:.39,priority:56,
    layers:[noise(.8,4600,.026,{decay:5}),tone(.67,380,86,.079,{fm:.45}),metal(.23,1280,.046,{delay:.006})]},
  fracture: {id:'contact:fracture',family:'impact',bus:'impacts',duration:.21,rms:.092,peak:.48,priority:64,
    layers:[noise(.8,5400,.055),tone(.75,270,62,.14),metal(.62,1210,.17,{delay:.016}),
      metal(.4,2130,.12,{delay:.045}),noise(.34,3000,.08,{delay:.054})]},
  through: {id:'contact:through',family:'impact',bus:'impacts',duration:.145,rms:.079,peak:.39,priority:62,
    layers:[noise(.42,3700,.038),tone(.67,790,525,.068,{fm:.75}),tone(.6,1260,1040,.1,{delay:.033,fm:.38})]},
} as const satisfies Record<string,CueRecipe>;

const crisp = { sampleRate: 44_100, fastTransient: true } as const;

/** 44.1 kHz dry tactical hit-confirm cues. Routed to the isolated dry `confirm` bus. */
export const HIT_CONFIRM_CUES = {
  tick: {
    id: 'confirm:tick', family: 'impact', bus: 'confirm', duration: .028, priority: 72, interval: .018,
    rms: .125, peak: .64, drive: 1.3, ...crisp,
    layers: [
      // 0 ms: crisp ceramic/wood transient.
      noise(1.0, 2950, .007, { attack: .0002, decay: 9.0, bandpassQ: 3.2 }),
      // +3.5 ms: tight low-mid detent knock.
      tone(.88, 780, 340, .018, { delay: .0035, attack: .0002, decay: 6.8, drive: 1.3 }),
    ],
  },
  precision: {
    id: 'confirm:precision', family: 'impact', bus: 'confirm', duration: .086, priority: 78, interval: .04,
    rms: .108, peak: .58, ...crisp,
    layers: [
      // Micro snap + damped FM bell-metal titanium crack (zero sine beep).
      noise(.88, 4600, .010, { attack: .0002, decay: 8.5, bandpassQ: 3.1 }),
      tone(.52, 320, 130, .026, { attack: .0002, decay: 7.5, drive: 1.3 }),
      metal(.76, 1680, .075, { endFrequency: 1490, delay: .0008, attack: .0003, decay: 6.8, fm: 1.15, modRate: 1.63 }),
      metal(.46, 2510, .062, { endFrequency: 2340, delay: .0025, attack: .0003, decay: 7.5, fm: .85, modRate: 2.17 }),
    ],
  },
  exposed: {
    id: 'confirm:exposed', family: 'impact', bus: 'confirm', duration: .082, priority: 75, interval: .045,
    rms: .102, peak: .56, ...crisp,
    layers: [
      // Slightly warmer damped FM metal crack + woody knock.
      noise(.78, 3400, .011, { attack: .0002, decay: 8.0, bandpassQ: 2.7 }),
      tone(.56, 280, 115, .028, { attack: .0002, decay: 6.8, drive: 1.3 }),
      metal(.74, 1190, .072, { endFrequency: 1040, delay: .001, attack: .0003, decay: 6.2, fm: 1.25, modRate: 1.57 }),
      metal(.42, 1840, .058, { endFrequency: 1680, delay: .003, attack: .0003, decay: 7.2, fm: .78, modRate: 2.09 }),
    ],
  },
  armorBreak: {
    id: 'confirm:armor-break', family: 'impact', bus: 'confirm', duration: .135, priority: 82, interval: .065,
    rms: .115, peak: .62, ...crisp,
    layers: [
      noise(1.0, 4800, .026, { attack: .0002, decay: 6.0, bandpassQ: 2.4 }),
      noise(.78, 2600, .042, { delay: .011, attack: .0003, decay: 5.5, bandpassQ: 2.2 }),
      metal(.58, 2180, .095, { endFrequency: 1620, delay: .006, attack: .0004, decay: 6.0 }),
      tone(.82, 210, 62, .105, { attack: .0006, decay: 4.5, drive: 1.6 }),
    ],
  },
  killConfirm: {
    id: 'confirm:kill', family: 'impact', bus: 'confirm', duration: .155, priority: 88, interval: .045,
    rms: .128, peak: .68, ...crisp,
    layers: [
      // Beat 1 (0 ms): saturated punch + heavy sub-drop latch.
      noise(1.0, 3900, .018, { attack: .0002, decay: 7.5, bandpassQ: 2.5 }),
      tone(1.0, 140, 42, .118, { attack: .0004, decay: 4.2, drive: 2.1 }),
      // Beat 2 (+24 ms): 2.2 kHz ceramic bolt clack + warm muted lowpassed harmonic fifth (440/660 Hz).
      noise(.72, 2200, .018, { delay: .024, attack: .0002, decay: 8.0, bandpassQ: 3.6 }),
      metal(.34, 2180, .032, { endFrequency: 1780, delay: .024, attack: .0003, decay: 8.5, cutoff: 2600 }),
      tone(.44, 440, 440, .125, { delay: .024, attack: .0014, decay: 4.8, cutoff: 2600 }),
      tone(.30, 660, 660, .110, { delay: .026, attack: .0016, decay: 5.2, cutoff: 2600 }),
    ],
  },
} as const satisfies Record<string, CueRecipe>;

/** 44.1 kHz material body layers paired with enemy mass pitch scaling. */
export const MATERIAL_IMPACT_CUES = {
  chitin: {
    id: 'mat:chitin', family: 'impact', bus: 'impacts', duration: .048, priority: 52, interval: .028,
    rms: .095, peak: .52, ...crisp,
    layers: [
      noise(.95, 4700, .015, { attack: .0002, decay: 7.5, bandpassQ: 2.2 }),
      noise(.62, 4000, .018, { delay: .012, attack: .0003, decay: 7.0, bandpassQ: 2.6 }),
      tone(.55, 1420, 680, .032, { attack: .0003, fm: .7, decay: 6.5 }),
    ],
  },
  flesh: {
    id: 'mat:flesh', family: 'impact', bus: 'impacts', duration: .072, priority: 52, interval: .028,
    rms: .115, peak: .58, ...crisp,
    layers: [
      // Meaty 480->180 Hz thud + clean lower body + 3 micro-staggered wet bursts (0, 9, 19 ms).
      tone(.95, 480, 180, .062, { attack: .0004, decay: 5.0, drive: 1.5 }),
      tone(.62, 165, 72, .058, { attack: .0005, decay: 4.8 }),
      noise(.72, 2300, .016, { delay: 0, attack: .0002, decay: 7.2, bandpassQ: 1.4 }),
      noise(.56, 1900, .018, { delay: .009, attack: .0003, decay: 7.0, bandpassQ: 1.6 }),
      noise(.44, 2750, .020, { delay: .019, attack: .0003, decay: 6.8, bandpassQ: 1.8 }),
    ],
  },
  armor: {
    id: 'mat:armor', family: 'impact', bus: 'impacts', duration: .068, priority: 54, interval: .028,
    rms: .098, peak: .54, ...crisp,
    layers: [
      metal(.72, 2200, .062, { attack: .0003, decay: 6.2 }),
      tone(.52, 3600, 3420, .054, { attack: .0003, decay: 6.8 }),
      noise(.65, 4500, .014, { attack: .0002, decay: 8.0, bandpassQ: 2.4 }),
    ],
  },
  plasmaArmor: {
    id: 'mat:plasma-armor', family: 'impact', bus: 'impacts', duration: .074, priority: 55, interval: .028,
    rms: .098, peak: .54, ...crisp,
    layers: [
      noise(.72, 3800, .052, { attack: .0003, decay: 5.2, bandpassQ: 1.8, am: .55, pulse: 68 }),
      tone(.85, 320, 88, .066, { attack: .0004, fm: 1.3, modRate: 1.9, decay: 4.8, drive: 1.6 }),
    ],
  },
} as const satisfies Record<string, CueRecipe>;

/** 44.1 kHz caliber-weighted sub-punch transients: clean sub fundamental + warm driven harmonics. */
export const SUB_PUNCH_CUES = {
  pistol: {
    id: 'sub:pistol', family: 'impact', bus: 'impacts', duration: .058, priority: 50, interval: .028,
    rms: .120, peak: .60, ...crisp,
    layers: [
      tone(.78, 190, 72, .056, { attack: .0003, decay: 5.0 }),
      tone(.54, 380, 144, .036, { attack: .0003, decay: 6.5, drive: 1.5 }),
      noise(.34, 1750, .014, { attack: .0002, decay: 8.5, bandpassQ: 1.7 }),
    ],
  },
  rifle: {
    id: 'sub:rifle', family: 'impact', bus: 'impacts', duration: .072, priority: 52, interval: .025,
    rms: .135, peak: .64, ...crisp,
    layers: [
      tone(.86, 165, 56, .070, { attack: .0003, decay: 4.6 }),
      tone(.58, 330, 112, .048, { attack: .0003, decay: 5.8, drive: 1.7 }),
      noise(.38, 2100, .015, { attack: .0002, decay: 8.2, bandpassQ: 1.8 }),
    ],
  },
  shotgun: {
    id: 'sub:shotgun', family: 'impact', bus: 'impacts', duration: .150, priority: 58, interval: .045,
    rms: .170, peak: .72, ...crisp,
    layers: [
      tone(.94, 112, 32, .148, { attack: .0004, decay: 3.8 }),
      tone(.62, 224, 64, .095, { attack: .0004, decay: 4.8, drive: 2.1 }),
      noise(.46, 980, .044, { attack: .0003, decay: 5.6 }),
    ],
  },
  plasma: {
    id: 'sub:plasma', family: 'impact', bus: 'impacts', duration: .108, priority: 54, interval: .035,
    rms: .140, peak: .64, ...crisp,
    layers: [
      tone(.86, 148, 46, .105, { attack: .0004, decay: 4.1 }),
      tone(.56, 296, 92, .082, { attack: .0004, fm: .85, modRate: 1.7, decay: 4.6, drive: 1.8 }),
      noise(.30, 2800, .024, { attack: .0003, decay: 6.5, bandpassQ: 1.8 }),
    ],
  },
  rocket: {
    id: 'sub:rocket', family: 'impact', bus: 'impacts', duration: .190, priority: 64, interval: .055,
    rms: .185, peak: .76, ...crisp,
    layers: [
      tone(.98, 95, 26, .188, { attack: .0005, decay: 3.4 }),
      tone(.64, 190, 52, .125, { attack: .0005, decay: 4.2, drive: 2.3 }),
      noise(.54, 780, .076, { attack: .0004, decay: 4.4 }),
    ],
  },
} as const satisfies Record<WeaponCueId, CueRecipe>;

/** 44.1 kHz chest sub-thump & bolt snap layered right under every player weapon discharge. */
export const WEAPON_BODY_CUES = {
  pistol: {
    id: 'weapon:body:pistol', family: 'weapon', bus: 'weapons', duration: .062, priority: 64, interval: .045,
    rms: .145, peak: .68, ...crisp,
    layers: [
      // Tight 115->52 Hz punch (55 ms) + crisp slide snap (18 ms).
      tone(.92, 115, 52, .055, { attack: .0003, decay: 4.8 }),
      tone(.44, 230, 104, .038, { attack: .0003, decay: 6.0, drive: 1.6 }),
      noise(.62, 4200, .018, { delay: .006, attack: .0002, decay: 7.5, bandpassQ: 2.4 }),
      metal(.34, 2450, .018, { endFrequency: 1850, delay: .008, attack: .0002, decay: 8.5 }),
    ],
  },
  rifle: {
    id: 'weapon:body:rifle', family: 'weapon', bus: 'weapons', duration: .056, priority: 64, interval: .040,
    rms: .155, peak: .70, ...crisp,
    layers: [
      // The moving bolt in the recordings hits at different times. A small,
      // fixed striker transient puts the front of every round on the trigger.
      noise(.53, 2750, .009, { attack: .0002, decay: 6.1, bandpassQ: 1.4 }),
      tone(.39, 610, 190, .014, { attack: .0002, decay: 5.2, drive: 1.6 }),
      tone(.96, 135, 58, .048, { attack: .0003, decay: 5.0 }),
      tone(.52, 270, 116, .034, { attack: .0003, decay: 6.2, drive: 1.8 }),
      metal(.35, 2120, .016, { endFrequency: 1560, delay: .016, attack: .0002, decay: 8.0 }),
      noise(.34, 3600, .012, { delay: .016, attack: .0002, decay: 9.0, bandpassQ: 2.8 }),
    ],
  },
  shotgun: {
    id: 'weapon:body:shotgun', family: 'weapon', bus: 'weapons', duration: .148, priority: 68, interval: .08,
    rms: .180, peak: .76, ...crisp,
    layers: [
      // Massive 92->32 Hz boom (140 ms) + early powder crack.
      tone(1.0, 92, 32, .140, { attack: .0004, decay: 3.9 }),
      tone(.60, 184, 64, .092, { attack: .0004, decay: 4.8, drive: 2.1 }),
      noise(.88, 3400, .028, { attack: .0002, decay: 6.5 }),
      noise(.46, 1200, .062, { delay: .012, attack: .0003, decay: 5.0 }),
    ],
  },
  plasma: {
    id: 'weapon:body:plasma', family: 'weapon', bus: 'weapons', duration: .096, priority: 66, interval: .045,
    rms: .150, peak: .70, ...crisp,
    layers: [
      // Magnetic 120->45 Hz thump + brief high-harmonic capacitor arc.
      tone(.94, 120, 45, .090, { attack: .0004, decay: 4.2 }),
      tone(.52, 240, 90, .062, { attack: .0004, decay: 5.2, drive: 1.7 }),
      tone(.42, 2900, 980, .028, { delay: .002, attack: .0002, decay: 7.2, fm: 2.2, modRate: 1.73 }),
      noise(.38, 6200, .018, { delay: .002, attack: .0002, decay: 8.0, bandpassQ: 2.6 }),
    ],
  },
  rocket: {
    id: 'weapon:body:rocket', family: 'weapon', bus: 'weapons', duration: .186, priority: 70, interval: .10,
    rms: .190, peak: .78, ...crisp,
    layers: [
      // Heavy 75->26 Hz tube slam (180 ms).
      tone(1.0, 75, 26, .180, { attack: .0005, decay: 3.4 }),
      tone(.62, 150, 52, .118, { attack: .0005, decay: 4.4, drive: 2.2 }),
      noise(.56, 950, .064, { attack: .0004, decay: 4.8 }),
    ],
  },
} as const satisfies Record<WeaponCueId, CueRecipe>;

/** 44.1 kHz tactical weapon cues: low-mag follower tick climb & empty-mag steel ping. */
export const TACTICAL_CUES = {
  lowMagTick: {
    id: 'weapon:low-mag-tick', family: 'weapon', bus: 'weapons', duration: .028, priority: 67, interval: .035,
    rms: .082, peak: .48, ...crisp,
    layers: [
      noise(.88, 4100, .008, { attack: .0002, decay: 9.0, bandpassQ: 3.5 }),
      metal(.72, 2860, .022, { endFrequency: 2180, delay: .001, attack: .0002, decay: 8.5 }),
    ],
  },
  emptyMagPing: {
    id: 'weapon:empty-mag-ping', family: 'weapon', bus: 'weapons', duration: .190, priority: 74, interval: .08,
    rms: .088, peak: .52, ...crisp,
    layers: [
      // Latch snap + unmistakable damped steel ping (M1-Garand-inspired inharmonic overtones).
      noise(.78, 3800, .010, { attack: .0002, decay: 8.5, bandpassQ: 3.2 }),
      metal(.85, 2480, .178, { endFrequency: 2450, delay: .001, attack: .0002, decay: 4.2 }),
      tone(.46, 3670, 3650, .148, { delay: .001, attack: .0002, decay: 4.8 }),
      tone(.28, 5120, 5090, .112, { delay: .0015, attack: .0002, decay: 5.5 }),
    ],
  },
} as const satisfies Record<string, CueRecipe>;

/** Crisp metallic ricochet/tink for bullets hitting walls (replaces bulkhead body-slam). */
export const BULLET_WALL_CUE: CueRecipe = {
  id: 'impact:bullet-wall', family: 'impact', bus: 'impacts', duration: .064, priority: 26, interval: .04,
  rms: .088, peak: .50, ...crisp,
  layers: [
    noise(.85, 3800, .016, { attack: .0002, decay: 7.5, bandpassQ: 2.8 }),
    metal(.68, 4200, .052, { endFrequency: 2100, delay: .002, attack: .0003, decay: 7.0 }),
    noise(.42, 2800, .022, { delay: .014, attack: .0003, decay: 6.5, bandpassQ: 3.0 }),
  ],
};

/** Recipes that receive 3 pre-warmed round-robin variants inside prepareBank(). */
export const HIT_PREWARM_RECIPES: readonly CueRecipe[] = Object.freeze([
  ...Object.values(HIT_CONFIRM_CUES),
  ...Object.values(MATERIAL_IMPACT_CUES),
  ...Object.values(SUB_PUNCH_CUES),
  ...Object.values(WEAPON_BODY_CUES),
  ...Object.values(TACTICAL_CUES),
  HIT_ACCENTS.rupture,
  HIT_ACCENTS.strike,
  HIT_ACCENTS.fracture,
  HIT_ACCENTS.through,
  BULLET_WALL_CUE,
]);

/** Body layers under the recorded thud: shell, deck mass, ringing plate and a limb. */
export const BODY_CUES = {
  chitin: {id:'body:chitin',family:'impact',bus:'impacts',duration:.07,priority:30,rms:.07,peak:.40,
    layers:[noise(.8,6400,.011,{decay:6,attack:.001}),tone(.5,1650,820,.03,{fm:1.2,decay:6,attack:.001}),
      noise(.5,5200,.010,{delay:.026,decay:6,attack:.001}),tone(.3,2100,1300,.022,{delay:.026,fm:.9,attack:.001})]},
  mass: {id:'body:mass',family:'impact',bus:'impacts',duration:.5,priority:58,rms:.15,peak:.56,
    layers:[tone(1,88,36,.46,{decay:4.2,attack:.003}),tone(.4,150,62,.13,{decay:5}),noise(.5,320,.16,{decay:5})]},
  plate: {id:'body:plate',family:'impact',bus:'impacts',duration:.72,priority:40,rms:.05,peak:.30,
    layers:[metal(.7,112,.68,{delay:.012,attack:.012,decay:4.2}),metal(.35,187,.5,{delay:.02,attack:.015,decay:5}),
      noise(.2,700,.3,{delay:.03,decay:5})]},
  slap: {id:'body:slap',family:'impact',bus:'impacts',duration:.06,priority:20,rms:.06,peak:.34,
    layers:[noise(.8,1900,.032,{decay:5,attack:.001}),tone(.5,240,120,.05,{decay:5})]},
} as const satisfies Record<string,CueRecipe>;

const weapons: Record<WeaponCueId, CueRecipe> = {
  pistol: {
    id: 'weapon:pistol', family: 'weapon', bus: 'weapons', duration: .28, priority: 64, interval: .055,
    layers: [
      noise(.8, 5400, .045, { decay: 8 }),
      tone(.78, 205, 69, .18, { decay: 5, fm: .4 }),
      metal(.34, 1450, .075, { delay: .012, decay: 7 }),
      noise(.24, 900, .22, { delay: .045, decay: 6 }),
    ],
  },
  rifle: {
    id: 'weapon:rifle', family: 'weapon', bus: 'weapons', duration: .19, priority: 63, interval: .045,
    layers: [
      noise(.82, 7200, .032, { decay: 6 }),
      tone(.62, 255, 102, .12, { decay: 6 }),
      metal(.48, 1950, .06, { delay: .019, decay: 9 }),
      tone(.18, 420, 210, .15, { delay: .025, fm: 1.4, modRate: 2.1 }),
    ],
  },
  shotgun: {
    id: 'weapon:shotgun', family: 'weapon', bus: 'weapons', duration: .52, priority: 70, interval: .09,
    layers: [
      noise(.95, 3500, .14, { decay: 5 }),
      tone(1.1, 145, 38, .38, { decay: 4, fm: .35 }),
      noise(.42, 720, .45, { delay: .045, decay: 5 }),
      metal(.28, 630, .12, { delay: .18, decay: 4 }),
      metal(.17, 1540, .08, { delay: .31, decay: 7 }),
    ],
  },
  plasma: {
    id: 'weapon:plasma', family: 'weapon', bus: 'weapons', duration: .43, priority: 67, interval: .055,
    layers: [
      tone(.75, 1250, 230, .27, { fm: 2.6, modRate: 1.51, decay: 5 }),
      noise(.42, 5900, .055, { decay: 5 }),
      tone(.45, 93, 50, .31, { decay: 3 }),
      metal(.25, 2250, .35, { delay: .03, decay: 5, am: .45, pulse: 31 }),
    ],
  },
  rocket: {
    id: 'weapon:rocket', family: 'weapon', bus: 'weapons', duration: .75, priority: 73, interval: .12,
    layers: [
      tone(.85, 167, 48, .22, { decay: 5 }),
      metal(.38, 460, .08, { decay: 6 }),
      noise(.92, 1800, .67, { delay: .05, attack: .022, decay: 2.9, am: .38, pulse: 37 }),
      tone(.22, 850, 210, .58, { delay: .12, fm: .8, decay: 3.8 }),
    ],
  },
};

const impact = (id: ImpactCueId, duration: number, layers: readonly SynthLayer[], extra: Partial<CueRecipe> = {}): CueRecipe => ({
  id: `impact:${id}`, family: 'impact', bus: 'impacts', duration, layers, priority: 45, interval: .055, ...extra,
});
const impacts: Record<ImpactCueId, CueRecipe> = {
  flesh: impact('flesh', .16, [noise(.9, 1450, .075, { decay: 5 }), tone(.6, 190, 72, .13), noise(.18, 5200, .04, { delay: .018 })]),
  armor: impact('armor', .19, [metal(.85, 1870, .18, { decay: 6 }), noise(.5, 6200, .025), tone(.3, 340, 170, .11)], { rms: .065, peak: .37 }),
  blocked: impact('blocked', .105, [metal(.72, 570, .085, { decay: 9 }), noise(.45, 2900, .022), tone(.25, 118, 88, .09)], { rms: .05, peak: .28 }),
  kill: impact('kill', .25, [noise(.75, 2100, .08), tone(.55, 240, 66, .2, { fm: .8 }), metal(.3, 2850, .15, { delay: .018, decay: 8 })], { priority: 66, interval: .075 }),
  body: impact('body', .32, [tone(.9, 122, 37, .27), noise(.8, 650, .19, { decay: 5 }), noise(.25, 3200, .065, { delay: .015 })], { priority: 43, interval: .1 }),
  wall: impact('wall', .46, [tone(1, 170, 42, .32, { fm: .4 }), metal(.65, 390, .35, { delay: .015 }), noise(.8, 3600, .10), noise(.24, 1100, .35, { delay: .09 })], { priority: 68, interval: .085 }),
  'small-explosion': impact('small-explosion', .48, [noise(.8, 3700, .12), tone(.9, 168, 40, .35), noise(.45, 650, .4, { delay: .04 })], { priority: 68, interval: .08 }),
  explosion: impact('explosion', .95, [noise(.95, 4400, .16), tone(1.1, 130, 27, .66, { decay: 4 }), noise(.7, 580, .88, { delay: .03, decay: 4.7 }), metal(.15, 710, .46, { delay: .18, decay: 5 })], { rms: .14, peak: .70, priority: 80, interval: .09 }),
  'large-explosion': impact('large-explosion', 1.4, [noise(1, 5600, .19), tone(1.2, 107, 22, 1, { decay: 4 }), noise(.85, 460, 1.3, { delay: .03, decay: 4.1 }), metal(.25, 295, .67, { delay: .2, decay: 4 }), noise(.24, 1900, .4, { delay: .55, decay: 4 })], { rms: .16, peak: .72, priority: 90, interval: .15 }),
  vent: impact('vent', .52, [noise(.75, 4200, .48, {decay: 4}), tone(.35, 860, 130, .35)], {priority: 60}),
  dry: impact('dry', .07, [metal(.8, 990, .055, {decay: 9})], {priority: 54}),
  'plasma-hit': impact('plasma-hit', .24, [tone(.6, 1300, 220, .20, {fm: 2}), noise(.48, 5700, .17)], {priority: 57}),
  reload: impact('reload', .22, [metal(.7, 870, .06, { decay: 7 }), noise(.6, 3800, .08, { delay: .025 }), metal(.45, 1500, .10, { delay: .11, decay: 6 })], { rms: .055, peak: .32, priority: 52, interval: .08 }),
  shell: impact('shell', .17, [{ wave: 'pluck', gain: .8, frequency: 2860, duration: .09 }, metal(.38, 3900, .07, { delay: .065, decay: 6 }), noise(.16, 6100, .025)], { rms: .026, peak: .18, priority: 18, interval: .09 }),
  hurt: impact('hurt', .34, [tone(.9, 160, 52, .30, { fm: 1.2, decay: 5 }), noise(.65, 1100, .16), metal(.22, 510, .2, { delay: .035 })], { priority: 86, interval: .16 }),
  grenade: impact('grenade', .29, [metal(.65, 630, .08), noise(.7, 2400, .19, { delay: .05, attack: .02, decay: 3 }), tone(.25, 360, 120, .2, { delay: .035 })], { rms: .065, peak: .36, priority: 59, interval: .12 }),
  switch: impact('switch', .18, [noise(.7, 1900, .06), metal(.6, 960, .09, { delay: .055, decay: 7 }), tone(.22, 205, 130, .11)], { rms: .048, peak: .28, priority: 52, interval: .07 }),
};

type VocalProfile = Readonly<{
  fundamental: number; formant: number; rasp: number; pulse: number;
  duration: number; warning: number; wet: number;
}>;
const vocals: Readonly<Record<string, VocalProfile>> = {
  // Small throat/chitin clicks; heavy subharmonic growl; wet pressure sack;
  // breathy high predator; fluttering, gurgling brood cavity.
  crawler: { fundamental: 390, formant: 2400, rasp: 2.8, pulse: 32, duration: .27, warning: .32, wet: .1 },
  brute: { fundamental: 57, formant: 310, rasp: 1.8, pulse: 17, duration: .65, warning: .85, wet: .15 },
  spitter: { fundamental: 185, formant: 970, rasp: 3.1, pulse: 13, duration: .43, warning: .5, wet: .7 },
  stalker: { fundamental: 680, formant: 3700, rasp: 1.4, pulse: 45, duration: .35, warning: .4, wet: .05 },
  carrier: { fundamental: 98, formant: 660, rasp: 4.8, pulse: 8, duration: .59, warning: .55, wet: .85 },
  champion: { fundamental: 45, formant: 470, rasp: 2.9, pulse: 12, duration: .9, warning: .85, wet: .25 },
  warden: { fundamental: 49, formant: 390, rasp: 2.1, pulse: 19, duration: .83, warning: .85, wet: .1 },
  matron: { fundamental: 78, formant: 815, rasp: 5.4, pulse: 6, duration: .95, warning: .85, wet: .95 },
  queen: { fundamental: 39, formant: 1180, rasp: 4.1, pulse: 11, duration: 1.1, warning: .8, wet: .5 },
  'queen-phase-2': { fundamental: 47, formant: 1540, rasp: 4.8, pulse: 16, duration: 1.15, warning: .8, wet: .55 },
  'queen-phase-3': { fundamental: 62, formant: 2100, rasp: 5.6, pulse: 23, duration: 1.2, warning: .8, wet: .65 },
};

function vocalRecipe(family: string, profile: VocalProfile, phase: EnemyCuePhase, elite = false): CueRecipe {
  const warning = phase === 'warning', death = phase === 'death';
  const duration = warning ? profile.warning : profile.duration * (death ? 1.25 : 1);
  const pitch = profile.fundamental * (elite ? .78 : 1);
  const rising = warning ? 1.55 : death ? .40 : .65;
  const layers: SynthLayer[] = [
    tone(.75, pitch, pitch * rising, duration, {
      fm: profile.rasp, modRate: .49, decay: warning ? .7 : 4,
      attack: warning ? .025 : .006, am: .5, pulse: profile.pulse,
    }),
    tone(.44, profile.formant, profile.formant * (warning ? 1.3 : .6), duration * .83, {
      fm: 2.5, modRate: .193, cutoff: profile.formant * 1.4,
      delay: duration * .06, decay: warning ? 1.3 : 4.5, am: .7, pulse: profile.pulse * .51,
    }),
    noise(.38 + profile.wet * .2, profile.formant * (family === 'stalker' ? 1.7 : .7), duration * .75, {
      delay: duration * .04, attack: .018, decay: 3.5, am: .8, pulse: profile.pulse * .87,
    }),
    metal(.16, profile.formant * 1.7, Math.min(.12, duration * .4), { delay: duration * .09, decay: 6 }),
  ];
  if (family === 'spitter' && phase === 'attack') {
    // Air displaced by the launched bolus; wet throat onset stays underneath.
    layers.push(noise(.8, 3500, .31, { delay: .06, attack: .025, decay: 4.2 }));
  }
  if (profile.wet > .6) layers.push(tone(.32, 420, 120, duration * .65, {
    delay: duration * .12, fm: 6, modRate: .26, am: .9, pulse: 17, decay: 3,
  }));
  if (death) layers.push(noise(.35, 1000, duration * .35, { delay: duration * .5, decay: 5 }));
  const boss = family === 'champion' || family === 'warden' || family === 'matron' || family.startsWith('queen');
  return {
    id: `enemy:${family}${elite ? '-elite' : ''}:${phase}`, family: 'enemy', bus: warning ? 'danger' : 'enemies',
    duration, layers, priority: warning ? 77 : boss ? 76 : death ? 36 : 54,
    interval: warning ? .12 : death ? .12 : .16,
    rms: boss ? .10 : warning ? .075 : .085, peak: boss ? .55 : .48,
  };
}

/** Dry swarm pulses, breathy predator, low heavy and two wet cavity signatures.
 * Separate event onsets own warning/strike; no delayed synthetic hit is guessed. */
function meleeRecipe(family: string, phase: EnemyCuePhase, elite: boolean): CueRecipe | null {
  if (phase === 'death') return null;
  const warning=phase==='warning', pitch=elite?.94:1;
  const durations: Record<string,number>={crawler:.32,stalker:.46,brute:.70,spitter:.40,carrier:.66};
  if (!(family in durations)) return null;
  const duration=warning?durations[family]*(elite?.95:1):family==='brute'?.48:family==='carrier'?.32:.18;
  let layers: SynthLayer[];
  if(family==='crawler') layers=warning?[
    noise(.55,2600,duration,{highpass:true,am:.94,pulse:31,decay:.1,attack:.015}),
    metal(.26,1150*pitch,.07),metal(.32,1650*pitch,.07,{delay:.10}),metal(.40,2250*pitch,.08,{delay:.21}),
  ]:[noise(.85,4200,.045,{decay:7}),metal(.5,1800*pitch,.075),tone(.28,360,140,.10)];
  else if(family==='stalker') layers=warning?[
    noise(.65,1800,duration,{highpass:true,attack:duration*.65,decay:0}),
    tone(.28,900*pitch,2400*pitch,duration,{fm:1.3,attack:duration*.65,decay:0}),
  ]:[noise(1,6200,.035,{decay:8}),tone(.65,2400*pitch,130,.12,{fm:2.1,decay:7})];
  else if(family==='brute') layers=warning?[
    tone(.8,48*pitch,92*pitch,duration,{fm:2.3,attack:duration*.7,decay:0,am:.4,pulse:19}),
    noise(.55,540,duration,{attack:duration*.8,decay:0}),
  ]:[tone(1.1,82*pitch,29,.46,{decay:5}),noise(.55,720,.18),metal(.25,180,.12)];
  else if(family==='spitter') layers=warning?[
    tone(.65,240*pitch,430,duration,{fm:5,modRate:.26,am:.8,pulse:23,attack:.06,decay:.2}),noise(.35,1500,duration,{am:.8,pulse:23}),
  ]:[tone(.8,610*pitch,110,.16,{fm:7,modRate:.23}),noise(.65,2200,.12,{am:.7,pulse:32})];
  else layers=warning?[
    tone(.8,82*pitch,150,duration,{fm:4.8,modRate:.31,am:.85,pulse:8,attack:.12,decay:.2}),noise(.45,680,duration,{am:.9,pulse:8}),
  ]:[tone(.9,150*pitch,48,.31,{fm:5,am:.8,pulse:11}),noise(.6,980,.20)];
  if (warning) {
    const onsetHz: Record<string, number> = { crawler: 1550, stalker: 3400, brute: 460, spitter: 620, carrier: 295 };
    const hz = onsetHz[family] * pitch;
    layers = layers.map(layer => ({ ...layer, gain: layer.gain * .52 }));
    layers.push(tone(1.05, hz, hz * (family === 'stalker' ? 1.16 : 1.07), .24,
      { attack: .006, decay: 1.35, am: .30, pulse: family === 'brute' ? 18 : 29 }));
  }
  return {id:`enemy:${family}${elite?'-elite':''}:${phase}`,family:'enemy',bus:warning?'danger':'enemies',duration,layers,
    priority:family==='brute'?84:family==='crawler'?65:78,interval:family==='crawler'?.10:.12,
    rms:warning?.18:family==='crawler'?.055:family==='brute'?.105:.08,peak:warning?.70:family==='brute'?.55:.42};
}

const enemyRecipes = new Map<string, CueRecipe>();
for (const [family, profile] of Object.entries(vocals)) {
  for (const phase of ['warning', 'attack', 'death'] as const) {
    const recipe = meleeRecipe(family, phase, false) ?? vocalRecipe(family, profile, phase); enemyRecipes.set(recipe.id, recipe);
    if (['crawler', 'brute', 'spitter', 'stalker', 'carrier'].includes(family)) {
      const elite = meleeRecipe(family, phase, true) ?? vocalRecipe(family, profile, phase, true); enemyRecipes.set(elite.id, elite);
    }
  }
}

/** Complete original combat inventory; local licensed samples are layered by the director. */
export const COMBAT_RECIPES: readonly CueRecipe[] = Object.freeze(Array.from(new Set([
  ...Object.values(weapons), ...Object.values(impacts), ...Object.values(HIT_ACCENTS), ...Object.values(BODY_CUES),
  ...HIT_PREWARM_RECIPES, ...enemyRecipes.values(),
  ...Object.values(ELITE_CUES).flatMap(power => Object.values(power)),
])));

/** Weapon signature independent of the recorded round-robin layer. */
export function weaponRecipe(id: WeaponCueId): CueRecipe { return weapons[id]; }

/** Confirmed contacts and physical Foley; no gameplay inference happens here. */
export function impactRecipe(kind: ImpactCueId): CueRecipe { return impacts[kind]; }

/** Native enemy family, champion identity or Queen phase; unknown spawn tells use crawler. */
export function enemyRecipe(family: string, phase: EnemyCuePhase, elite = false): CueRecipe {
  return enemyRecipes.get(`enemy:${family}${elite ? '-elite' : ''}:${phase}`)
    ?? enemyRecipes.get(`enemy:${family}:${phase}`)
    ?? enemyRecipes.get(`enemy:crawler:${phase}`)!;
}
