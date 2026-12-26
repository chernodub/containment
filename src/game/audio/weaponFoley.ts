import type { GameEffect } from '../../DepthGame';
import type { CombatSnapshot } from '../combat/CombatSystem';
import { BLAST_SUFFIXES, WEAPON_CLIPS } from './catalogs/combatSfx';
import { impactRecipe, TACTICAL_CUES, WEAPON_BODY_CUES, weaponRecipe, type WeaponCueId } from './combatCues';
import type { MixEngine, MixVoice } from './MixEngine';
import type { CueRecipe } from './synthesis';
import { uiRecipe } from './uiCues';

// Three independent takes, with the pitch and intensity evolving on different
// cycles. Consecutive shots never share the same recording, including at wrap.
const TAKES = [0, 1, 2, 1, 0, 2, 0, 1, 0, 2, 1, 2] as const;
const PITCH = [1, .982, 1.012, .993, 1.022, .989, 1.005];
const PUMP_GAIN = [.68, .60, .72, .64];
const PUMP_SPEED = [.99, 1.046, .962, 1.018, 1.034];
// The drop to the deck and the surface it hits vary independently of the
// report. A short automatic burst gets a single audible landing.
const RIFLE_BRASS = [
  { delay: .495, rate: 1.08, level: 1 }, { delay: .448, rate: .88, level: .90 },
  { delay: .568, rate: .96, level: .86 }, { delay: .502, rate: 1.02, level: 1 },
  { delay: .417, rate: .92, level: .82 },
] as const;
const POWER = [1, .96, .988, .95, .976];
const BODY_LEVEL: Readonly<Record<WeaponCueId, number>> = {
  pistol: .49, rifle: .53, shotgun: .59, plasma: .46, rocket: .57,
};
const SWITCH_RATE: Readonly<Record<WeaponCueId, number>> = {
  pistol: 1.18, rifle: 1, shotgun: .9, plasma: 1.08, rocket: .78,
};

type Marker = readonly [phase: number, clipId: string, level: number, rate: number, pan: number];
// Same fractions as the hand contacts in tools/assets/m10-motion/marine_actions.py.
// A faster reload moves the gestures closer, without pitching up the entire gun.
const HAND_CONTACTS: Readonly<Record<WeaponCueId, readonly Marker[]>> = {
  pistol: [
    [7 / 51, 'reload-mag-out', .55, 1.19, -.1],
    [32 / 51, 'reload-mag-in', .62, 1.16, -.06],
    [39 / 51, 'reload-pistol-slide', .74, 1, .09],
  ],
  rifle: [
    [16 / 96, 'reload-mag-out', .59, 1, -.14],
    [52 / 96, 'reload-mag-in', .69, 1, -.06],
    [64 / 96, 'reload-bolt-rack', .73, 1, .11],
  ],
  shotgun: [
    [26 / 126, 'reload-shell-feed', .58, .97, -.14],
    [48 / 126, 'reload-shell-feed', .55, 1.06, -.1],
    [70 / 126, 'reload-shell-feed', .57, 1, -.12],
    [92 / 126, 'reload-shell-feed', .59, 1.09, -.07],
    [104 / 126, 'weapon-shotgun-pump', .74, 1.14, .06],
  ],
  plasma: [
    [17 / 102, 'weapon-vent', .66, 1, -.14],
    [55 / 102, 'reload-plasma-cell', .71, 1, -.04],
    [68 / 102, 'reload-pistol-slide', .43, .76, .12],
  ],
  rocket: [
    [16 / 126, 'weapon-switch', .47, .77, -.18],
    [40 / 126, 'reload-mag-out', .48, .72, .19],
    [74 / 126, 'reload-rocket-tube', .68, 1, .1],
    [82 / 126, 'reload-rocket-lock', .78, 1, -.05],
  ],
};

const progress = (s: CombatSnapshot) => s.reloading && s.reloadDurationMs > 0
  ? 1 - s.reloadRemainingMs / s.reloadDurationMs : 0;

/** The native weapon state owns the timing. A shot never implies a hit. */
export class WeaponFoley {
  private readonly sequence = new Map<WeaponCueId, number>();
  private readonly gestures: MixVoice[] = [];
  private readonly spent: MixVoice[] = [];
  private rocketMotor: MixVoice | null = null;
  private lastRifle = -Infinity;
  private lastBrass = -Infinity;
  private rifleDrops = 0;

  constructor(
    private readonly samples: ReadonlyMap<string, AudioBuffer>,
    private readonly synth: (recipe: CueRecipe, variant?: number) => AudioBuffer,
  ) {}

  reset(mixer: MixEngine | null): void {
    this.stopHandling(mixer);
    this.sequence.clear();
    this.lastRifle = this.lastBrass = -Infinity;
    this.rifleDrops = 0;
  }

  stopHandling(mixer: MixEngine | null): void {
    this.stopGestures(mixer);
    this.rocketMotor = null;
    for (const voice of this.spent) mixer?.stop(voice, .012);
    this.spent.length = 0;
  }

  unarmedRocket(mixer: MixEngine, pan: number, distance: number): void {
    // Let the launch thump finish, but cut the moving exhaust at contact.
    // The failed lock gets the same double knock as other denied actions.
    if (this.rocketMotor) mixer.stop(this.rocketMotor, .023);
    this.rocketMotor = null;
    const contact = { group: 'weapon:dud', priority: 72, fastAttack: true, pan, distance };
    mixer.play(this.samples.get('impact-armor') ?? this.synth(impactRecipe('blocked')), {
      ...contact, bus: 'impacts', rate: .8, level: 1.19,
    });
    const lock = mixer.play(this.samples.get('ui-denied') ?? this.synth(uiRecipe('denied')), {
      ...contact, bus: 'confirm', rate: .92, level: 1.47, delay: .097,
    });
    this.trackDrop(lock);
  }

  private trackDrop(voice: MixVoice | null): void {
    if (!voice) return;
    this.spent.push(voice);
    if (this.spent.length > 3) this.spent.shift();
  }

  private stopGestures(mixer: MixEngine | null): void {
    for (const voice of this.gestures) mixer?.stop(voice, .012);
    this.gestures.length = 0;
  }

  sync(mixer: MixEngine, previous: CombatSnapshot, current: CombatSnapshot): void {
    const id = current.weaponId;
    if (previous.weaponId !== id) {
      this.stopGestures(mixer);
      mixer.play(this.samples.get('weapon-switch') ?? this.synth(impactRecipe('switch')), {
        bus: 'weapons', group: 'weapon:switch', level: .64, rate: SWITCH_RATE[id], priority: 56, pan: -.14, panTo: .04,
      });
      return;
    }
    // Holding fire can finish a reload and start a new pump in one step.
    // The following snapshot must leave that pump intact.
    if (!current.reloading) return;
    if (!previous.reloading) this.stopGestures(mixer);
    const markers = HAND_CONTACTS[id], from = progress(previous), to = progress(current);
    // A refund can jump over several contacts. Only the latest is still on
    // screen. Switching back or resuming never replays earlier hand movements.
    for (let i = markers.length - 1; i >= 0; i--) {
      const [phase, clipId, level, rate, pan] = markers[i];
      if (phase > to) continue;
      if (phase <= from) break;
      const buffer = this.samples.get(clipId) ?? this.synth(impactRecipe(clipId === 'weapon-vent' ? 'vent' : 'reload'));
      const voice = mixer.play(buffer, { bus: 'weapons', group: 'weapon:reload', priority: 65,
        level, rate, pan, fastAttack: true, stealOldest: true });
      if (voice) this.gestures.push(voice);
      break;
    }
  }

  fire(mixer: MixEngine, id: WeaponCueId, pan: number, distance: number, shot?: GameEffect, previous?: CombatSnapshot | null): void {
    const now = mixer.context.currentTime;
    const n = this.sequence.get(id) ?? 0;
    this.sequence.set(id, n + 1);
    const take = TAKES[n % TAKES.length], drift = PITCH[n % PITCH.length];
    const baseId = WEAPON_CLIPS[id];
    const report = this.samples.get(baseId + BLAST_SUFFIXES[take]) ?? this.samples.get(baseId) ?? this.synth(weaponRecipe(id), take);
    const heat = id === 'plasma' ? Math.min(1, Math.max(0, shot?.heatFraction ?? 0)) : 0;
    const pitch = id === 'plasma' ? .92 + .21 * heat
      : shot?.spec === 'fast-fuse' ? 1.14 : shot?.spec === 'fifth-rail' ? 1.045 : shot?.spec === 'deadeye' ? .94 : 1;
    const rate = drift * pitch;
    const sustained = id === 'rifle' && now - this.lastRifle < .195;
    if (id === 'rifle') this.lastRifle = now;
    const level = POWER[n % POWER.length] * (sustained ? .66 : id === 'shotgun' ? .96 : .9);
    const direction = Math.cos(shot?.angle ?? Math.PI / 2);
    const discharge = mixer.play(report, { bus: 'weapons', group: baseId, priority: 78, fastAttack: true, stealOldest: true,
      pan, panTo: id === 'rocket' ? pan + direction * .55 : undefined, distance, rate, level });
    if (id === 'rocket') this.rocketMotor = discharge;
    const body = WEAPON_BODY_CUES[id];
    mixer.play(this.synth(body, n % 3), {
      bus: 'weapons', group: body.id, priority: 64, fastAttack: true, stealOldest: true, pan, distance,
      rate: drift * (shot?.bullRush ? .9 : 1), level: BODY_LEVEL[id] * (shot?.bullRush ? 1.2 : sustained ? .87 : 1),
    });

    // A fitted round is audible before it reaches any target. Its accent never
    // uses the dry confirmation bus, which belongs to actual contacts.
    if (shot?.spec === 'fifth-rail' || shot?.spec === 'deadeye' || shot?.spec === 'redline') {
      const rail = shot.spec === 'fifth-rail', hot = shot.spec === 'redline';
      const detail = this.samples.get(rail ? 'ability-railbreaker-impact' : hot ? 'weapon-vent' : 'reload-pistol-slide');
      if (detail) mixer.play(detail, { bus: 'weapons', group: 'weapon:fitting', priority: 57,
        pan: pan + .12, distance, rate: rail ? 1.28 : 1.1, delay: rail ? .006 : .042,
        offset: hot ? .12 : 0, duration: rail ? .17 : .14, level: rail ? .33 : .29 });
    }
    const previousGun = previous?.weaponId === id ? previous : null;
    const mag = shot?.magazine ?? previousGun?.magazine;
    const capacity = shot?.magazineCapacity ?? previousGun?.magazineCapacity;
    // Overclock and refunded rounds can leave the counter unchanged.
    const spent = !previousGun || shot?.magazine === undefined || shot.magazine < previousGun.magazine || previousGun.reloading;
    if (spent && capacity && capacity > 1 && mag !== undefined && mag <= .3 * capacity) {
      const empty = mag === 0;
      const climb = 1 - mag / (.3 * capacity);
      const tick = empty ? TACTICAL_CUES.emptyMagPing : TACTICAL_CUES.lowMagTick;
      mixer.play(this.synth(tick, n % 3), {
        bus: 'weapons', group: tick.id, priority: empty ? 74 : 62, fastAttack: true,
        pan: pan * .5, distance: distance * .3, delay: empty ? .054 : .031,
        rate: empty ? 1 : .9 + .55 * climb, level: empty ? .61 : .37 + .18 * climb,
      });
    }
    if (id === 'shotgun') {
      this.stopGestures(mixer);
      const twin = shot?.spec === 'twin-feed';
      const pump = this.samples.get('weapon-shotgun-pump') ?? this.synth(impactRecipe('reload'));
      const voice = mixer.play(pump, { bus: 'weapons', group: 'weapon:pump', level: PUMP_GAIN[n % PUMP_GAIN.length],
        priority: 58, pan: pan - .09, distance, rate: PUMP_SPEED[n % PUMP_SPEED.length] * (twin ? 1.28 : 1), delay: .27 });
      if (voice) this.gestures.push(voice);
    }

    // The hull is ejected on the back stroke, roughly 290 ms after ignition.
    // Once out, spent brass can land even if the marine changes weapons.
    const hull = id === 'shotgun';
    if (!hull) {
      if ((id !== 'pistol' && id !== 'rifle') || now - this.lastBrass < (id === 'rifle' ? .30 : .165)) return;
      this.lastBrass = now;
    }
    const drop = id === 'rifle' ? RIFLE_BRASS[this.rifleDrops++ % RIFLE_BRASS.length] : undefined;
    const casing = this.samples.get(hull ? 'weapon-shotgun-shell' : 'weapon-brass-casing') ?? this.synth(impactRecipe('shell'));
    const side = -Math.sin(shot?.angle ?? -Math.PI / 2);
    const landed = mixer.play(casing, { bus: 'impacts', priority: 18, group: 'weapon:casing', distance,
      pan: pan + side * (.24 + .06 * take), panTo: pan + side * .47,
      rate: drop?.rate ?? PITCH[(n + 4) % PITCH.length], delay: drop?.delay ?? ((hull ? .82 : .48) + take * .035),
      level: drop ? drop.level * (sustained ? .12 : .21) : hull ? .37 : .31 });
    this.trackDrop(landed);
  }
}
