import type { ImpactCueId, WeaponCueId } from '../combatCues';
import type { ElementalCue } from '../elementalCues';
import type { SfxClipSpec } from '../sfxCatalogTypes';

type ClipOptions = Omit<SfxClipSpec, 'id' | 'tier' | 'prompt'>;

const clip = (id: string, options: ClipOptions, prompt: string): SfxClipSpec =>
  ({ id, tier: 1, prompt: `${prompt}, isolated game sound effect, no music, no speech`, ...options });

/** Each entry is a separate performance. Keep the shape of the report while
 * letting the action, pressure and room response differ from shot to shot. */
export const BLAST_SUFFIXES = ['', '-b', '-c'] as const;
export const WEAPON_CLIPS: Readonly<Record<WeaponCueId, string>> = {
  pistol: 'weapon-pistol-blast',
  rifle: 'weapon-rifle-blast',
  shotgun: 'weapon-shotgun-blast',
  plasma: 'weapon-plasma-discharge',
  rocket: 'weapon-rocket-launch',
};

function reports(weapon: WeaponCueId, durationSeconds: number, maxDurationSec: number, dsp: SfxClipSpec['dsp'],
  targetPeak: number, rmsCap: number, prompt: string, colors: readonly [string, string, string]): SfxClipSpec[] {
  return BLAST_SUFFIXES.map((suffix, index) => clip(WEAPON_CLIPS[weapon] + suffix, {
    bus: 'weapons', dsp, targetPeak, rmsCap, durationSeconds, maxDurationSec, promptInfluence: .79,
  }, prompt + '. ' + colors[index] + '. One immediate discharge only, clean natural decay, dry close perspective'));
}

function hardware(id: string, durationSeconds: number, maxDurationSec: number, targetPeak: number, prompt: string): SfxClipSpec {
  return clip(id, { bus: 'weapons', dsp: 'mechanical', durationSeconds, maxDurationSec,
    promptInfluence: .8, targetPeak, rmsCap: targetPeak * .25 }, prompt + '. Isolated tactile close foley, dry, no gunshot');
}

export const combatClips = (): readonly SfxClipSpec[] => [
  ...reports('pistol', 1, .37, 'ballistic', .85, .19,
    'Single large service pistol shot, a round punch in the chest with a distinct bright steel slide snapping shut right behind the crack', [
      'Short full bark and crisp spring return',
      'A little more metal in the slide snap, solid rounded bark',
      'Compact hard muzzle pop with an oily double click as the slide comes home',
    ]),
  ...reports('rifle', 1, .24, 'ballistic', .81, .17,
    'Single high velocity rifle shot in semi-automatic mode. Very tight tearing crack, dry percussive mid-bass kick, fast ratcheting bolt in its wake', [
      'Quick cloth-damped clatter after the snap',
      'Bright splintering snap and an especially short hollow stock knock',
      'Hard zipped crack with a small gritty receiver chatter',
    ]),
  ...reports('shotgun', 1.4, .72, 'ballistic', .93, .235,
    'One enormous short-barrel shotgun blast. Wide grainy opening rip, concussive low boom and a rolling rush of spent powder, no pumping action', [
      'Loose sheet steel rattles briefly in the pressure wave',
      'A ragged edge of buckshot tearing through the air',
      'A deep hollow chest kick with a fading paper crackle',
    ]),
  ...reports('plasma', 1.1, .43, 'energy', .84, .19,
    'One powerful magnetic plasma cannon shot, an instant capacitor snap folds down into a deep resonant vowel-like electric whomp with a hot ion hiss', [
      'A vibrating copper coil bends down in pitch',
      'Soft sputter of liquid electricity around the falling pulse',
      'Dense blue arc tearing downwards and cutting off abruptly',
    ]),
  ...reports('rocket', 1.5, 1.02, 'heavy-impact', .91, .22,
    'One shoulder fired rocket launches away, immediate hollow tube knock then a jet motor roars to life and races away. Launch only, no impact or explosion', [
      'Broad rush of exhaust peeling away with a coarse rumble',
      'Bass kick from the tube, gritty propellant flutter',
      'Short compressed pressure pop into a turbulent falling roar',
    ]),

  hardware('weapon-shotgun-pump', .75, .32, .68,
    'One pump action shotgun stroke, clattering forend pulled back then jammed forward firmly, two close spaced chunky stops'),
  hardware('reload-mag-out', .6, .25, .6,
    'Gloved thumb presses a steel catch, loaded box magazine slides free along two fine rails with a soft scrape'),
  hardware('reload-mag-in', .6, .26, .68,
    'One box magazine driven into a carbine. Leather palm slap over a dense mechanical seating click'),
  hardware('reload-bolt-rack', .7, .32, .72,
    'A heavy rifle bolt is released once, short chain of steel rattles and a very decisive spring-loaded slam'),
  hardware('reload-pistol-slide', .55, .19, .62,
    'Single pistol slide release. A small steel detent clicks and the spring flings the slide forward with a short oily slap'),
  hardware('reload-shell-feed', .6, .29, .64,
    'One plastic shotgun shell thumbed through a loading gate, quick hollow scrape then brass rim pops past a stiff spring'),
  hardware('reload-plasma-cell', .75, .37, .62,
    'Ceramic power cartridge plugs into a sealed induction socket with a solid double magnetic snap and a short rising electric hum'),
  hardware('reload-rocket-tube', 1, .66, .7,
    'Heavy finned rocket sliding down a hollow steel tube, a deep scraping rattle catches with a padded clonk'),
  hardware('reload-rocket-lock', .75, .42, .72,
    'Thick steel breech collar turns and bolts home in two massive ratchet steps. Taut glove creak'),
  hardware('weapon-vent', 1.15, .84, .66,
    'Pressurized radiator latch kicks open, steam exhales with a breath of turbulent hot air and dwindles away naturally'),
  hardware('weapon-dry', .5, .14, .54,
    'Single empty metal trigger click, small hollow spring twang, close and restrained'),
  hardware('weapon-switch', .65, .29, .55,
    'Heavy weapon swings up against a padded shoulder, sling fabric whips and a steel safety selector locks with one click'),
  hardware('weapon-grenade', .7, .38, .67,
    'Steel ring tension releases, grenade spoon flies off with a thin chirrup over a sharp flight suit sleeve swish'),

  clip('weapon-shotgun-shell', { bus: 'impacts', durationSeconds: .7, promptInfluence: .78, dsp: 'mechanical', targetPeak: .5, rmsCap: .12, maxDurationSec: .45 },
    'A single empty plastic shotgun hull lands on its brass base on a steel deck, bounces twice with hollow knocks, then rattles to rest'),
  clip('weapon-brass-casing', { bus: 'impacts', durationSeconds: .55, promptInfluence: .76, dsp: 'mechanical', targetPeak: .4, rmsCap: .09, maxDurationSec: .24 },
    'One little brass cartridge casing striking steel, two short diminishing taps with a faint tinny spin at the end, intimate'),
  ...['l', 'r'].flatMap(side => [
    clip('step-plate-' + side, { bus: 'impacts', durationSeconds: .55, promptInfluence: .74, dsp: 'mechanical', targetPeak: .46, rmsCap: .1, maxDurationSec: .27 },
      'One rubber soled heavy boot stamping onto a solid steel floor, a deep muffled heel and the creak of the boot rolling forward'),
    clip('step-grate-' + side, { bus: 'impacts', durationSeconds: .55, promptInfluence: .74, dsp: 'mechanical', targetPeak: .44, rmsCap: .095, maxDurationSec: .28 },
      'Single heavy boot landing on loose metal grating, dry tread contact with a brief springy metallic rattle underfoot'),
  ]),

  // Positive contacts open up in pitch and length from stopped rounds to kills.
  clip('impact-flesh', { bus: 'impacts', durationSeconds: .55, promptInfluence: .75, dsp: 'heavy-impact', targetPeak: .62, rmsCap: .15, maxDurationSec: .19 },
    'A single close wet punch through a thick rind. Quick fibrous puncture over a compact fleshy thwack, very dry space'),
  clip('impact-armor', { bus: 'impacts', durationSeconds: .55, promptInfluence: .8, dsp: 'mechanical', targetPeak: .61, rmsCap: .145, maxDurationSec: .22 },
    'One small slug hitting layered ceramic armor. Sharp hard clack with a short spray of gritty chips ticking away'),
  clip('impact-blocked', { bus: 'impacts', durationSeconds: .5, promptInfluence: .78, dsp: 'heavy-impact', targetPeak: .51, rmsCap: .13, maxDurationSec: .165 },
    'Blunt projectile striking a thick lead slab once, low muffled flat knock with an instant dead stop and no ring'),
  clip('impact-kill', { bus: 'impacts', durationSeconds: .65, promptInfluence: .79, dsp: 'heavy-impact', targetPeak: .72, rmsCap: .175, maxDurationSec: .35 },
    'A brittle carapace splits with a decisive ripping crunch then gives way to a short visceral wet burst. One sharp attack'),
  clip('impact-plasma-hit', { bus: 'impacts', durationSeconds: .55, promptInfluence: .74, dsp: 'energy', targetPeak: .62, rmsCap: .145, maxDurationSec: .25 },
    'One molten glob striking armor. Sudden sticky smack and the bright quenching sizzle of hot metal plunged into water'),
  clip('impact-body', { bus: 'impacts', durationSeconds: .7, promptInfluence: .78, dsp: 'heavy-impact', targetPeak: .66, rmsCap: .165, maxDurationSec: .39 },
    'A heavy limp sandbag wrapped in rough leather drops onto a resonant steel floor. Dense low thud followed closely by two loose flaps'),
  clip('impact-wall', { bus: 'impacts', durationSeconds: .85, promptInfluence: .74, dsp: 'heavy-impact', targetPeak: .73, rmsCap: .18, maxDurationSec: .61 },
    'A huge weight slams into the side of a metal shipping container, panel buckles with a hollow oilcan boom and bolts rattle'),
  clip('impact-hurt', { bus: 'impacts', durationSeconds: .7, promptInfluence: .77, dsp: 'heavy-impact', targetPeak: .79, rmsCap: .19, maxDurationSec: .44 },
    'Inside a sealed diving helmet as something hits it hard. Sharp visor scrape, close violent blunt impact and a short muffled ear pressure dip'),
  clip('impact-acid', { bus: 'impacts', durationSeconds: .72, promptInfluence: .8, dsp: 'heavy-impact', targetPeak: .62, rmsCap: .145, maxDurationSec: .5 },
    'A fistful of corrosive sludge slaps onto a hot steel deck and instantly foams with a fizz of tiny escaping bubbles'),

  // An indoor grenade throws bright debris. A rocket pushes air. The largest
  // explosions should sound as if the structure of the ship itself has failed.
  clip('explosion-small', { bus: 'impacts', durationSeconds: 1, promptInfluence: .73, dsp: 'heavy-impact', targetPeak: .83, rmsCap: .19, maxDurationSec: .76 },
    'Single grenade going off at close range. Sharp cracking pressure front with a scattering of little fragments ricocheting around a metal hold'),
  clip('explosion-medium', { bus: 'impacts', durationSeconds: 1.4, promptInfluence: .75, dsp: 'heavy-impact', targetPeak: .88, rmsCap: .2, maxDurationSec: 1.15 },
    'One huge rocket impact indoors, a deep concussive wallop blooms into a rolling blast wave, then a short rain of debris on metal decking'),
  clip('explosion-large', { bus: 'impacts', durationSeconds: 1.7, promptInfluence: .72, dsp: 'heavy-impact', targetPeak: .92, rmsCap: .21, maxDurationSec: 1.5 },
    'Catastrophic pressure vessel rupture. A tremendous single bass impact, steel tearing apart, long low groan of collapsing girders'),

  clip('elemental-freeze', { bus: 'impacts', durationSeconds: .65, promptInfluence: .78, dsp: 'energy', targetPeak: .64, rmsCap: .155, maxDurationSec: .42 },
    'A wet surface flash freezes, a rapid climbing zipper of small ice cracks ends in a thick frozen snap'),
  clip('elemental-shatter', { bus: 'impacts', durationSeconds: .75, promptInfluence: .8, dsp: 'energy', targetPeak: .71, rmsCap: .17, maxDurationSec: .56 },
    'A solid ice sculpture bursts apart. Brilliant brittle break in two pitches followed by the clatter of heavy shards across a hard surface'),
  clip('elemental-reactor', { bus: 'impacts', durationSeconds: .85, promptInfluence: .76, dsp: 'energy', targetPeak: .7, rmsCap: .165, maxDurationSec: .58 },
    'Overloaded industrial motor stalls with a sharp magnetic kick and a deep buzzing winding that bends down to silence'),
];

type ImpactSfxRoute = Readonly<{ clipId: string; level?: number; rate?: number; priority?: number; interval?: number }>;

/** Every native contact cue to its recorded clip; priority and interval follow the synth recipes. */
export const IMPACT_SFX_MAP: Readonly<Record<ImpactCueId, ImpactSfxRoute>> = Object.freeze({
  flesh: { clipId: 'impact-flesh', level: .74, priority: 45, interval: .055 },
  armor: { clipId: 'impact-armor', level: .76, priority: 45, interval: .055 },
  blocked: { clipId: 'impact-blocked', level: .58, priority: 45, interval: .055 },
  kill: { clipId: 'impact-kill', level: .92, priority: 66, interval: .075 },
  body: { clipId: 'impact-body', priority: 43, interval: .1 },
  wall: { clipId: 'impact-wall', priority: 68, interval: .085 },
  'small-explosion': { clipId: 'explosion-small', priority: 68, interval: .08 },
  explosion: { clipId: 'explosion-medium', priority: 80, interval: .09 },
  'large-explosion': { clipId: 'explosion-large', priority: 90, interval: .15 },
  reload: { clipId: 'reload-mag-in', priority: 52, interval: .08 },
  vent: { clipId: 'weapon-vent', priority: 60, interval: .055 },
  dry: { clipId: 'weapon-dry', priority: 54, interval: .055 },
  'plasma-hit': { clipId: 'impact-plasma-hit', level: .78, priority: 57, interval: .055 },
  shell: { clipId: 'weapon-brass-casing', priority: 18, interval: .09 },
  hurt: { clipId: 'impact-hurt', priority: 86, interval: .16 },
  grenade: { clipId: 'weapon-grenade', priority: 59, interval: .12 },
  switch: { clipId: 'weapon-switch', priority: 52, interval: .07 },
});

export const ELEMENTAL_SFX_MAP: Readonly<Record<ElementalCue, string>> = Object.freeze({
  freeze: 'elemental-freeze',
  shatter: 'elemental-shatter',
  reactor: 'elemental-reactor',
});
