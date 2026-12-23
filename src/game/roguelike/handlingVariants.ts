/**
 * Handling variants: every live Amplifier is taken in one of two forms, A or B, and each form asks the player to use a button they
 * already have differently (aim, range, timing, position or target). This module is the shared contract: stable ids, player-facing
 * names and card lines, and the numbers each form's rule uses. Simulation, draft, saves, cards, HUD and bot all read it.
 *
 * A build stores the chosen form per owned Amplifier in `BuildState.handlingVariants`. A missing map or a missing entry for an owned
 * Amplifier means the card was taken before forms existed: it keeps its original rule exactly ("legacy"). Never fill in a form on load.
 * Design: docs/nextgen/02-DIVISION-PROTOCOL.md, "Handling variants".
 */
import type {BuildState} from './types';

export const AMPLIFIER_IDS = [
  'chain-reaction', 'seismic-impact', 'bull-rush', 'ricochet-rounds', 'implosion-grenade',
  'shattershot', 'ice-lance', 'glacial-wake',
  'scavenger', 'combustion', 'volatile-remains', 'fragmentation',
  'ball-lightning', 'aftershock', 'crossfire',
] as const;
export type AmplifierId = typeof AMPLIFIER_IDS[number];
/** Logistics Support cards with two forms (phase three; design /tmp/claude-501/boon/r26/design/support-forms.md). They stay
 *  class 'support', slot 'passive', Logistics; only the rule that pays changes. 'adrenaline-surge' is shown as Counterstrike. */
export const SUPPORT_FORM_IDS = ['breach-harvest', 'phase-drain', 'adrenaline-surge', 'shock-absorber', 'piercing-rounds'] as const;
export type SupportFormId = typeof SUPPORT_FORM_IDS[number];
/** Every card that is taken in a form: the fifteen Amplifiers, then the five Support cards. */
export const HANDLING_IDS = [...AMPLIFIER_IDS, ...SUPPORT_FORM_IDS] as const;
export type HandlingId = AmplifierId | SupportFormId;
export type HandlingForm = 'a' | 'b';
export type HandlingVariants = Readonly<Partial<Record<HandlingId, HandlingForm>>>;

/** One form: its short name, its one-line card text, and the numbers its rule uses (world units, ms, degrees, damage at Standard). */
export type HandlingFormSpec = Readonly<{name: string; line: string; n: Readonly<Record<string, number>>}>;
/** `choose` is the collapsed card face line naming both actions. */
export type HandlingSpec = Readonly<{choose: string; a: HandlingFormSpec; b: HandlingFormSpec}>;

const spec = (choose: string, a: HandlingFormSpec, b: HandlingFormSpec): HandlingSpec => Object.freeze({choose, a: Object.freeze(a), b: Object.freeze(b)});

/** Damage numbers scale with the parent card's potency exactly where the parent's own damage stat scales; geometry, caps, arming
 *  windows, impulses and cooldowns are fixed. */
export const HANDLING: Readonly<Record<HandlingId, HandlingSpec>> = Object.freeze({
  'chain-reaction': spec('Drive a row forward or kick the hit sideways.',
    {name: 'Straight Through', line: 'Launch the front enemy down a row to drive the next one hard forward.', n: {damageCap: 36, damagePerSpeed: .095, transfer: .72, speedCap: 520}},
    {name: 'Side Kick', line: 'Launch one enemy into another to kick it toward a side foe or nearby wall.', n: {damageCap: 34, damagePerSpeed: .085, transfer: .72, speedCap: 520, sideRange: 165, sideMin: 45, sideMax: 120}}),
  'seismic-impact': spec('Sweep along the wall or send a wave back into the room.',
    {name: 'Wall Sweep', line: 'Slam an enemy beside a wall to strike and slide other foes along it.', n: {damage: 68, length: 195, halfWidth: 78, targets: 4, push: 340}},
    {name: 'Return Wave', line: 'Slam an enemy into the far wall to hurl a wide wave back into the room.', n: {damage: 56, length: 225, halfAngle: 52, targets: 4, push: 300}}),
  'bull-rush': spec('Fire ahead as you land, or turn and fire back.',
    {name: 'Lead Shot', line: 'Dash toward a target and fire ahead for a boosted shot or short rifle burst.', n: {travel: 24, window: 1500, halfAngle: 65, bonus: .5, flat: 22, burstMs: 600, burstRounds: 4, launch: 250, launchMs: 900}},
    {name: 'Parting Shot', line: 'Dash away, turn and fire back for a piercing boosted shot or short burst.', n: {travel: 24, window: 1600, halfAngle: 65, bonus: .55, flat: 26, pierce: 1, burstMs: 600, burstRounds: 4, launch: 250, launchMs: 900}}),
  'ricochet-rounds': spec('Bank shots off walls or bounce them off pack edges.',
    {name: 'Wall Bank', line: 'Shoot a wall beside an enemy to bank a heavy shoving round carrying weapon status.', n: {damage: 58, range: 250, cooldown: 450, push: 320}},
    {name: 'Edge Bounce', line: 'Shoot the outside enemy in a pack to bounce a round laterally inward.', n: {damage: 40, range: 185, minAngle: 45, maxAngle: 105, cooldown: 650}}),
  'implosion-grenade': spec('Pull a pack together or drag a file into the blast.',
    {name: 'Center Pull', line: 'Throw into a pack to pull enemies together and stagger them before a bigger blast.', n: {radius: 150, pullRadius: 260, pullCap: 150, bonus: 35, stagger: 400}},
    {name: 'Lane Pull', line: 'Throw past the front enemy to slam the file inward into a bigger blast.', n: {radius: 150, laneLength: 325, laneHalfWidth: 96, pullCap: 225, bonus: 42, launch: 280}}),
  'shattershot': spec('Break ice by focused fire or by a dash or slam.',
    {name: 'Focus Break', line: 'Keep shooting one chilled enemy to execute it and splash nearby foes.', n: {streak: 2, streakGap: 1800, direct: 105, area: 56, radius: 105, targets: 4, cooldown: 800}},
    {name: 'Body Break', line: 'Dash through or slam a chilled enemy to burst the pack around it.', n: {direct: 46, area: 48, radius: 105, targets: 4, cooldown: 850}}),
  'ice-lance': spec('Fan ice into a crowd or pierce a tight line.',
    {name: 'Broad Fan', line: 'Shoot a chilled enemy to fan ice through up to four nearby neighbors.', n: {reach: 170, halfAngle: 48, damage: 38, targets: 4, chill: 2500, stacks: 1, cooldown: 600}},
    {name: 'Long Needle', line: 'Shoot through a chilled enemy to pierce a line with heavy double-chill shards.', n: {length: 340, halfWidth: 34, damage: 68, targets: 4, chill: 2500, stacks: 2, cooldown: 600}}),
  'glacial-wake': spec('Leave active frost behind you or where you land.',
    {name: 'Rear Guard', line: 'Leave a frost patch behind you that slows, chills and frostbites pursuers.', n: {radius: 105, duration: 3200, slow: .45, damage: 12, interval: 600, cap: 4}},
    {name: 'Forward Camp', line: 'Land on a frost patch that rings chilled foes, chills and boosts your speed.', n: {radius: 110, duration: 3000, slow: .45, damage: 12, ring: 34, speedBonus: .15, interval: 600, cap: 4, travel: 24}}),
  'scavenger': spec('Turn a burning foe into a furnace, or finish it to burst.',
    {name: 'Living Furnace', line: 'A burning foe flares internally and spreads fire to two neighbors every 2nd tick.', n: {range: 155, targets: 2, tick: 6, duration: 2000, flare: 10}},
    {name: 'Torch Pass', line: 'Finish a burning enemy to burst embers and light three neighbors.', n: {range: 165, targets: 3, tick: 6, duration: 2000, burst: 12}}),
  'combustion': spec('Burst burning enemies up close or set them off from afar.',
    {name: 'Contact Burn', line: 'Dash through a burning enemy to blast, shove and re-ignite the pack around you.', n: {damage: 72, radius: 130, targets: 4, push: 280, cooldown: 800}},
    {name: 'Distant Spark', line: 'Back far away from a burning enemy and shoot it to detonate it.', n: {damage: 52, radius: 115, targets: 4, push: 150, cooldown: 1100, minRange: 220}}),
  'volatile-remains': spec('Time a short fuse or dash past a body to ignite the room.',
    {name: 'Short Fuse', line: 'Kills detonate after 0.5 s, launching and igniting survivors.', n: {delay: 500, damage: 58, radius: 118, targets: 6, launch: 270, charges: 3}},
    {name: 'Dash Fuse', line: 'Kill near a group, then dash past its body to launch and ignite survivors.', n: {life: 2500, trigger: 95, damage: 98, radius: 165, targets: 6, launch: 270, charges: 3}}),
  'fragmentation': spec('Spray fragments down a line or out to both sides. Burning kills ignite.',
    {name: 'Through Spray', line: 'Finish the front enemy to spray shrapnel down the line behind it.', n: {reach: 205, halfAngle: 32, damage: 44, push: 240, targets: 4}},
    {name: 'Side Spray', line: 'Finish the middle enemy to throw shrapnel wide to both sides.', n: {reach: 175, halfAngle: 45, damage: 46, push: 260, targets: 4}}),
  'ball-lightning': spec('Burst shock orbs with a shot or with a dash.',
    {name: 'Shot Relay', line: 'Shoot through an orb to burst, shock and chain lightning to a nearby foe.', n: {burst: 56, radius: 135, targets: 4, push: 160, shotRange: 51, shock: 300}},
    {name: 'Dash Relay', line: 'Cross an orb during a dash to burst, shove and shock nearby foes.', n: {burst: 108, radius: 185, targets: 5, push: 260, dashRange: 105, shock: 450}}),
  'aftershock': spec('Mine where you leave or where you land. Blasts shock.',
    {name: 'Bait Mine', line: 'Dash away and lead pursuers over your start for a shocking blast.', n: {arm: 250, live: 4000, trigger: 75, damage: 60, placementGap: 1800, radius: 114, targets: 5, launch: 280, shock: 450, cap: 3}},
    {name: 'Gate Mine', line: 'Dash across an entrance to plant a wider shocking mine where you land.', n: {arm: 400, live: 4000, trigger: 75, damage: 54, placementGap: 2200, radius: 116, targets: 5, launch: 280, shock: 450, cap: 3, travel: 24}}),
  'crossfire': spec('Swap guns on one target or across two. Strikes shock.',
    {name: 'Double Tap', line: 'Hit, swap and hit the same target to shock, stagger and crack 20 armor.', n: {window: 2500, damage: 58, stagger: 500, shock: 350, strip: 20, cooldown: 1000}},
    {name: 'Split Pair', line: 'Hit one foe, swap and hit another to shock both targets.', n: {window: 2500, damage: 74, stagger: 500, shock: 350, arc: 20, cooldown: 1000, range: 215}}),

  // Logistics Support forms (phase three). Starting numbers from the approved design; `cap` is the per-room recovery budget.
  'breach-harvest': spec('Dash in or salvage distant kills.',
    {name: 'Breach Entry', line: 'Dash in and finish a nearby foe to repair your suit.', n: {window: 3850, travel: 30, closer: 20, reach: 195, armor: 10, health: 6, cap: 24}},
    {name: 'Field Salvage', line: 'Kill at range to leave salvage sites (up to 2) that repair your suit.', n: {range: 95, life: 6500, radius: 82, armor: 12, health: 7, cap: 24}}),
  'phase-drain': spec('Cross two foes or shoot back at one.',
    {name: 'Double Draw', line: 'Dash through two or more foes to drain 4 armor per foe and slow them.', n: {armor: 4, slow: .4, duration: 2000, cap: 28}},
    {name: 'Return Tap', line: 'Dash through a foe, then shoot it to siphon armor, deal bonus damage and slow it.', n: {window: 2200, armor: 5, damage: 22, slow: .4, duration: 2000, cap: 25}}),
  'adrenaline-surge': spec('Answer the miss or shoot during the windup.',
    {name: 'Riposte', line: 'Dodge a swing, then shoot the attacker for armor, speed and +35% shot damage.', n: {window: 1450, range: 300, armor: 9, bonus: .3, shotBonus: .35, duration: 1800, cooldown: 2600, cap: 30}},
    {name: 'Quickstep', line: 'Strafe and shoot as a foe winds up for armor, speed and bonus counter damage.', n: {range: 270, sample: 420, strafe: 12, armor: 6, damage: 20, bonus: .4, duration: 1800, cooldown: 2800, cap: 30}}),
  'shock-absorber': spec('Vent on reload or carry the pulse in a shot.',
    {name: 'Front Vent', line: 'Reload early to vent a cone that freezes, launches and trims the reload by 25%.', n: {length: 175, halfAngle: 55, freeze: 650, freezeCap: 1200, chill: 2500, launch: 320, reloadTrim: .25, targets: 4, cooldown: 4200}},
    {name: 'Shock Carrier', line: 'Reload early, then shoot into a pack to blast, freeze and scatter it.', n: {window: 3000, radius: 130, damage: 24, freeze: 800, freezeCap: 1400, chill: 2500, launch: 260, targets: 4, cooldown: 5000}}),
  'piercing-rounds': spec('Finish the front foe of a file or strafe around one foe.',
    {name: 'Carry Through', line: 'Kill the front foe with a pistol, rifle or plasma shot. The same round hits one foe behind it harder.', n: {bonus: 1, targets: 1, fileReach: 420}},
    {name: 'Cross Bore', line: 'Hit one foe, strafe sideways and hit it again for heavy armor-shredding damage.', n: {window: 2600, sidestep: 33, damage: 34, armorBonus: .5, cooldown: 850}}),
});

/** Potency-dependent fields in both forms, matching the runtime. Everything else stays fixed. */
const HANDLING_SCALED: Readonly<Record<HandlingId, readonly string[]>> = {
  'chain-reaction': ['damageCap', 'damagePerSpeed'],
  'seismic-impact': ['damage'],
  'bull-rush': ['bonus', 'flat'],
  'ricochet-rounds': ['damage'],
  'implosion-grenade': ['bonus'],
  'shattershot': ['direct', 'area'],
  'ice-lance': ['damage', 'chill'],
  'glacial-wake': ['duration', 'slow', 'damage', 'ring'],
  'scavenger': ['tick', 'duration', 'flare', 'burst'],
  'combustion': ['damage'],
  'volatile-remains': ['damage'],
  'fragmentation': ['damage'],
  'ball-lightning': ['burst'],
  'aftershock': ['damage'],
  'crossfire': ['damage', 'stagger', 'arc'],
  'breach-harvest': ['armor', 'health', 'cap'],
  'phase-drain': ['armor', 'damage'],
  'adrenaline-surge': ['armor', 'cap', 'damage'],
  'shock-absorber': ['freeze', 'damage'],
  'piercing-rounds': ['bonus', 'damage'],
};

export function projectHandlingStats(id: HandlingId, form: HandlingForm, potency: number) {
  const n = HANDLING[id][form].n;
  return Object.entries(n).map(([key, base]) => {
    const scaled = HANDLING_SCALED[id].includes(key);
    const value = scaled ? base * potency : base;
    if (id === 'glacial-wake' && key === 'slow') return {key, value: Math.min(.79, value)};
    if (id === 'breach-harvest' && key === 'cap') return {key, value: Math.min(42, Math.round(value))};
    if (id === 'adrenaline-surge' && key === 'cap') return {key, value: Math.min(48, Math.round(value))};
    if (key === 'freeze' && n.freezeCap !== undefined) return {key, value: Math.min(n.freezeCap, value)};
    return {key, value};
  });
}

export const isAmplifierId = (id: string): id is AmplifierId => (AMPLIFIER_IDS as readonly string[]).includes(id);
export const isSupportFormId = (id: string): id is SupportFormId => (SUPPORT_FORM_IDS as readonly string[]).includes(id);
/** Any card taken in a form (Amplifier or Support). Use this, not isAmplifierId, wherever a claim, Fit step, Module refit,
 *  save or draft count asks "does this card need a form?"; keep isAmplifierId where the rule is Amplifier-only. */
export const isHandlingId = (id: string): id is HandlingId => (HANDLING_IDS as readonly string[]).includes(id);
export const isHandlingForm = (value: unknown): value is HandlingForm => value === 'a' || value === 'b';

/** The form a build runs for this card: 'a', 'b', or undefined for an owned card taken before forms existed (original rule). */
export function handlingOf(build: BuildState, id: HandlingId): HandlingForm | undefined {
  return build.handlingVariants?.[id];
}
/** A form's number, or the fallback when the build runs the original rule. */
export function handlingNumber(build: BuildState, id: HandlingId, key: string): number | undefined {
  const form = handlingOf(build, id);
  return form ? HANDLING[id][form].n[key] : undefined;
}
/** Player-facing name for a held card, with its form when it has one ("Ice Lance · Long Needle" is built by the caller). */
export const handlingName = (id: HandlingId, form: HandlingForm): string => HANDLING[id][form].name;

/**
 * Validates a stored map against the owned mutations. Returns the frozen map (or undefined when absent), or null when corrupt:
 * not a plain record, an unknown or non-owned id, or a value other than 'a' or 'b'.
 */
export function parseHandlingVariants(value: unknown, owned: readonly string[]): HandlingVariants | undefined | null {
  if (value === undefined) return undefined;
  if (typeof value !== 'object' || value === null || Array.isArray(value) || Object.getPrototypeOf(value) !== Object.prototype) return null;
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length > HANDLING_IDS.length) return null;
  for (const [id, form] of entries) if (!isHandlingId(id) || !owned.includes(id) || !isHandlingForm(form)) return null;
  return Object.freeze(Object.fromEntries(entries)) as HandlingVariants;
}
/** A build with one more chosen form (used when a handling card is claimed). */
export function withHandling(build: BuildState, id: HandlingId, form: HandlingForm): BuildState {
  return {...build, handlingVariants: Object.freeze({...(build.handlingVariants ?? {}), [id]: form})};
}
/** A build without the form for a card that left it (removal or rollback). */
export function withoutHandling(build: BuildState, id: string): BuildState {
  if (!build.handlingVariants || !isHandlingId(id) || !(id in build.handlingVariants)) return build;
  const {[id]: _gone, ...rest} = build.handlingVariants;
  return {...build, handlingVariants: Object.keys(rest).length ? Object.freeze(rest) : undefined};
}

/**
 * A Module (overclock offer) can also set a handling card’s form:
 * - 'refit': the Module levels its target as before and lets the player keep or switch the form of this held card
 *   (or keep a legacy card on its original rule). When the target is the subject itself, `levelsAmplifier` is true.
 * - 'exchange': the build holds no eligible subject yet; the player may spend the whole Module on this new Standard level-1
 *   card in a chosen form instead of taking the level.
 */
export type ModuleHandling = Readonly<{
  amplifier: HandlingId;
  kind: 'refit' | 'exchange';
  /** The held form, or null when the held card runs its original rule. Always null for 'exchange'. */
  current: HandlingForm | null;
  levelsAmplifier: boolean;
  canKeep?: boolean;
}>;
/** The decision passed with a claim or hold: a form ('a' / 'b'), 'original' (refit only: keep a legacy card as it is), or
 *  'level' (exchange only: take the level, not the card). A newly dealt handling card accepts only 'a' / 'b'. */
export type ModuleDecision = HandlingForm | 'original' | 'level';
export const isModuleDecision = (value: unknown): value is ModuleDecision =>
  value === 'a' || value === 'b' || value === 'original' || value === 'level';
