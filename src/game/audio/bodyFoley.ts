import { isBroodSpecies, type BroodSpecies } from '../enemies/species';
import type { BodyImpactCue } from './contract';
import type { MixEngine, MixVoice, VoiceOptions } from './MixEngine';

export type BodyLayer = 'impact-body' | 'impact-flesh' | 'impact-wall' | 'impact-armor' | 'chitin' | 'mass' | 'plate' | 'slap';
type Mix = readonly (readonly [layer: BodyLayer, level: number, rate: number, seconds?: number, lowpass?: number, delay?: number])[];

/** Level and pitch of each layer at a full-speed landing, before the shared force curve. */
const DECK: Readonly<Record<string, Mix>> = {
  crawler: [['impact-flesh', .42, 1.50, .10], ['chitin', .52, 1.08]],
  stalker: [['impact-body', .44, 1.22, .17], ['chitin', .24, .84]],
  spitter: [['impact-flesh', .52, .80, .22, 2600], ['impact-body', .34, .95, .28, 1800]],
  marine: [['impact-body', .44, .90, .30, 2400], ['impact-armor', .20, .62, .20, 3000]],
  carrier: [['impact-flesh', .62, .56, .24, 1500], ['impact-body', .48, .68, .40, 1100], ['mass', .34, 1.16]],
  brute: [['mass', 1.08, .94], ['impact-body', .92, .55, .40, 900], ['plate', .62, 1, undefined, 1400]],
};
// Time the second contact to the structure that follows the torso.
// Each landing fits the same three voices and uses prepared body buffers.
const BROOD_DECK: Readonly<Record<BroodSpecies, Mix>> = {
  skate: [['impact-body', .32, 1.52, .11, 2800], ['slap', .52, 1.31, undefined, undefined, .024]],
  needle: [['chitin', .51, 1.36], ['impact-body', .36, 1.42, .11, 3200, .016]],
  leech: [['impact-flesh', .53, 1.05, .16, 2000], ['slap', .43, .81, undefined, undefined, .031]],
  blister: [['impact-flesh', .44, 1.31, .12], ['chitin', .35, .89, undefined, undefined, .034]],
  reaper: [['impact-body', .54, .86, .23, 2050], ['impact-armor', .36, .86, .15, 3100, .047]],
  viper: [['impact-flesh', .42, .86, .19, 1700], ['slap', .4, .94], ['slap', .24, .71, undefined, undefined, .054]],
  harrier: [['impact-body', .39, 1.28, .14, 2400], ['chitin', .29, 1.22, undefined, 5200, .018]],
  mortar: [['impact-body', .52, .82, .26, 1600], ['plate', .32, 1.54, .26, 2200], ['mass', .24, 1.23]],
  quillback: [['impact-body', .42, .94, .17], ['chitin', .35, 1.08], ['chitin', .23, .79, undefined, undefined, .043]],
  siren: [['impact-flesh', .43, .95, .19, 2300], ['plate', .26, 1.91, .21, 1800, .013]],
  bastion: [['mass', 1.13, .86], ['impact-armor', .66, .52, .29, 1300], ['plate', .72, .89, undefined, 1200, .032]],
  ram: [['mass', .97, .98], ['impact-body', .85, .58, .38, 980], ['impact-armor', .5, .76, .2, 1750, .043]],
  mauler: [['mass', .98, .93], ['impact-body', .77, .57, .32, 1300], ['impact-body', .53, .49, .24, 1000, .077]],
  weaver: [['impact-body', .48, .85, .25, 1800], ['slap', .4, .72], ['chitin', .21, .71, undefined, 3600, .033]],
  bell: [['impact-flesh', .62, .66, .28, 1200], ['mass', .32, 1.21], ['slap', .47, .54, undefined, 1500, .054]],
  choir: [['impact-body', .49, .76, .28, 1350], ['impact-flesh', .5, .83, .19, 2100, .019], ['chitin', .23, .55, undefined, 2200, .063]],
};
const HEAVIEST: Mix = [['mass', 1.2, .80], ['impact-body', .95, .48, .42, 800], ['plate', .74, .84, undefined, 1200]];
const PITCH = [1, .962, 1.034, .985, 1.018];

type Thud = { voices: (MixVoice | null)[]; weight: number; until: number };

/** Few bodies, heard clearly. A heavy or near landing pushes lighter ones down
 * instead of adding to them, so a pile of kills keeps its shape. */
export class BodyFoley {
  private readonly thuds: Thud[] = Array.from({ length: 4 }, () => ({ voices: [null, null, null], weight: 0, until: 0 }));
  private lastCore = -Infinity;
  private lastWeight = 0;
  private lastLimb = -Infinity;
  private lastDuck = -Infinity;
  private step = 0;

  reset(): void {
    for (const thud of this.thuds) { thud.voices.fill(null); thud.weight = thud.until = 0; }
    this.lastCore = this.lastLimb = this.lastDuck = -Infinity;
  }

  play(impact: BodyImpactCue, pan: number, distance: number, mixer: MixEngine, buffer: (layer: BodyLayer) => AudioBuffer, grating = false): void {
    const now = mixer.context.currentTime, near = 1 / (1 + distance / 420);
    const pitch = PITCH[this.step++ % PITCH.length];
    const force = Math.min(1.15, .42 + .58 * impact.force);
    const heft = Math.min(1.2, impact.heft);
    if (!impact.core) {
      // Sparse ticks. They sit behind the torso and vanish inside a pile.
      if (now - this.lastLimb < .085 || this.load(now) > .9 || impact.force * near < .22) return;
      this.lastLimb = now;
      const shell = heft < .35;
      mixer.play(buffer(shell ? 'chitin' : 'slap'), { bus: 'impacts', group: 'body:limb', priority: 20, pan, distance,
        level: (.24 + .16 * heft) * force, rate: pitch * (shell ? .92 : 1.12 - .38 * heft) });
      return;
    }
    const weight = (.22 + .78 * heft) * force * near * (impact.landing ? 1 : .5);
    // Two torsos inside one attack read as one. Keep the heavier.
    if (now - this.lastCore < .035 && weight < this.lastWeight * 1.25) return;
    let slot: Thud | undefined, loudest = 0;
    for (const thud of this.thuds) {
      if (thud.until <= now) thud.weight = 0;
      loudest = Math.max(loudest, thud.weight);
      if (!slot || thud.weight < slot.weight) slot = thud;
    }
    if (!slot || slot.weight >= weight) return;
    if (slot.weight) for (const voice of slot.voices) if (voice) mixer.stop(voice, .03);
    for (const thud of this.thuds) if (thud !== slot && thud.weight && thud.weight < weight * .8) {
      thud.weight *= .5;
      for (const voice of thud.voices) if (voice) mixer.soften(voice, .5);
    }
    const masked = 1 / (1 + Math.max(0, this.load(now) - slot.weight) * .9) * (weight < loudest * .6 ? .6 : 1);
    const level = force * masked * (impact.landing ? 1 : .48);
    const wall = impact.kind === 'wall', body = impact.kind === 'body';
    const mix = isBroodSpecies(impact.family) ? BROOD_DECK[impact.family] : heft > 1.05 ? HEAVIEST
      : DECK[impact.family] ?? (heft > .84 ? DECK.brute : heft > .54 ? DECK.carrier : DECK.stalker);
    const priority = 42 + 20 * Math.min(1, heft);
    let voice = 0;
    slot.voices.fill(null);
    const add = (layer: BodyLayer, gain: number, rate: number, seconds?: number, lowpass?: number, delay?: number) => {
      const options: VoiceOptions = { bus: 'impacts', group: 'body:' + layer, priority, pan, distance,
        level: gain * level, rate: rate * pitch, duration: seconds, lowpass, delay };
      slot.voices[voice++] = mixer.play(buffer(layer), options);
    };
    if (wall) {
      // Bulkhead first, body second: the panel answers, the deck boom stays out.
      add('impact-wall', .30 + .34 * heft, 1.34 - .52 * heft, .24 + .26 * heft, 3800 - 2100 * heft);
      add(mix[0][0] === 'mass' ? 'impact-body' : mix[0][0], mix[0][1] * .55, mix[0][0] === 'mass' ? .58 : mix[0][2], .2, 1500);
    } else if (body) {
      // Meat on meat. No shell, no plate and no ring from the floor.
      add('impact-flesh', .38 + .30 * heft, 1.10 - .50 * heft, .22, 1300 - 550 * heft);
      if (heft > .54) add('mass', .30 * heft, 1.12);
    } else {
      // A fast arrival opens the top a little; a slow one is felt more than heard.
      const open = (grating ? .93 : .75) + .35 * Math.min(1, impact.force);
      const skid = impact.landing && impact.slide > 2.8 && force * near > .35;
      for (const [layer, gain, rate, seconds, lowpass, delay] of mix) {
        if (skid && layer === 'plate') continue;
        add(layer, gain, rate, seconds, lowpass && lowpass * open, delay);
      }
      // Tangential speed comes from the same deck contact as the visual
      // skid. Leave the torso transient alone and stay inside three voices.
      if (skid && voice < slot.voices.length) {
        const slide = Math.min(1, impact.slide / 8);
        add('impact-armor', .15 + .18 * slide, (grating ? .86 : .68) - .13 * heft,
          .11 + .105 * slide, grating ? 4700 : 2700, .046);
      }
    }
    slot.weight = weight;
    slot.until = now + .16 + .34 * heft;
    this.lastCore = now; this.lastWeight = weight;
    // Give the low end room in the score. Light bodies never touch the mix.
    if (heft > .6 && impact.landing && weight > .4 && now - this.lastDuck > .3) {
      this.lastDuck = now;
      mixer.duck(1 - .34 * Math.min(1, weight), .12);
    }
  }

  private load(now: number): number {
    let total = 0;
    for (const thud of this.thuds) if (thud.until > now) total += thud.weight * Math.min(1, (thud.until - now) / .2);
    return total;
  }
}
