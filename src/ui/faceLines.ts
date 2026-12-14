/**
 * The one line on a card face, authored per card. It keeps the input (what the player does) and the payoff (what happens),
 * in about ten plain words, with no numbers: numbers scale with rarity and live in Details.
 *
 * Keys: an ability id, a boon id, a station tool or link id, or `<id>:<variant>` where one card reads differently on a build
 * (`return-round:original|a|b`, `flashfire:unlit`, `ice-road:twin`, `twin-glacier:twin`). A card with no entry falls back to
 * `faceLine` (a cut of its first sentence) and its face carries `data-face="derived"` so the gap shows up in review and capture.
 * Retired boons are never dealt and keep the fallback.
 */
import type {HandlingForm, HandlingId} from '../game/roguelike/handlingVariants';
import {faceLine} from './cardFace';

/** Cores, Augments, Supports, Cross-links, Singulars, abilities and station cards. */
export const CARD_FACE: Readonly<Record<string, string>> = Object.freeze({
  // Weapon evolutions
  'weapon-rime': 'Pause between shots to freeze and scatter ice',
  'weapon-flare': 'Ignite enemies, then shoot them again to detonate',
  'weapon-sleet': 'Keep hitting one enemy to freeze and spray ice',
  'weapon-circuit': 'Shock enemies between your last two hits',
  'weapon-fuse': 'Every third shot plants a delayed firebomb',
  'weapon-driver': 'Every fourth shot pierces and launches a shockwave',
  'weapon-gravity': 'Pull a crowd together, then hurl it apart',
  'weapon-hail': 'Chill a wide group, then blast again to freeze',
  'weapon-fork': 'Catch several enemies in one spread to chain lightning',
  'weapon-halo': 'Every third hit pulses lightning around you',
  'weapon-prism': 'Hit an enemy to split ice down diagonal lanes',
  'weapon-daybreak': 'Armed blasts scatter delayed firebombs around the crater',
  'weapon-quake': 'Fire down a lane to send aftershocks through it',
  // Abilities
  evade: 'Dash clear of danger',
  ram: 'Shove enemies aside or crush them on Bulwark',
  'seismic-slam': 'Slam the ground to launch everything near you',
  bulwark: 'Erupt a barricade that launches, then blocks enemies',
  railbreaker: 'Charge a lance that pierces the whole room',
  'frost-trail': 'Dash and leave chilling frost behind',
  'cryo-nova': 'Freeze nearby enemies. Chilled ones stay frozen longer',
  glacier: 'Raise an ice wall. Press again to shatter it',
  whiteout: 'Carry a blizzard that shatters frozen enemies',
  afterburn: 'Dash and leave fire that slows pursuers',
  flashfire: 'Detonate burning enemies. Shove back the rest',
  'flashfire:unlit': 'Shove enemies back. Burning ones detonate',
  'napalm-charge': 'Lob a canister that leaves a burning pool',
  meltdown: 'Burn with a moving fire aura and take less damage',
  'static-step': 'Dash into range and chain-stun to set up Overload',
  overload: 'Chain lightning that stuns',
  'tesla-pylon': 'Deploy a pylon that zaps and links to you',
  overclock: 'Slow time for everything but you',
  // Cores
  breacher: 'Close hits throw enemies into walls to hurt and stagger',
  cryogenic: 'Hits chill enemies. Three hits freeze one',
  'arc-filament': 'Tag one enemy. Shoot another to arc between them',
  incendiary: 'Hits ignite enemies. Burning kills leave fire traps',
  // Amplifiers, original rule (a card taken before forms existed)
  'chain-reaction': 'Launched enemies pass their impact on to others',
  'volatile-remains': 'Kills explode and scatter nearby crowds',
  shattershot: 'Shatter ice with a third-stack hit, wall slam or dash',
  scavenger: 'Fire leaps between touching enemies and bursts on death',
  'seismic-impact': 'Wall slams send a shockwave through nearby enemies',
  'bull-rush': 'Dash to load a heavy slug for your next shot',
  'implosion-grenade': 'Grenades pull packs together and refund on multi-kills',
  'ricochet-rounds': 'Bounce shots off walls and crowd edges',
  crossfire: 'Swap guns on a target to stagger and punish it',
  fragmentation: 'Kills spray shrapnel along your shot line',
  'ice-lance': 'Hit a chilled enemy to pierce targets behind it',
  'glacial-wake': 'Dashes and chilled kills leave slowing frost',
  combustion: 'Detonate burning enemies with close hits, dashes or blasts',
  'ball-lightning': 'Lightning bolts leave orbs to shoot or dash through',
  aftershock: 'Dashes leave proximity mines behind you',
  // Supports, original rule
  'piercing-rounds': 'Line up targets so pierced rounds hit harder',
  'breach-harvest': 'Close and wall-slam kills rebuild your armor',
  'phase-drain': 'Dash through enemies to siphon armor and slow them',
  'adrenaline-surge': 'Hit recovering enemies to gain speed and armor',
  'shock-absorber': 'A heavy armor hit freezes and launches attackers',
  'reserve-thruster': 'Store an extra dash charge',
  'impact-thruster': 'End a dash to blast and launch nearby enemies',
  'blitz-reset': 'Casting a tactical refunds a dash and speeds you up',
  'gravity-anchor': 'Placing your Power pulls nearby enemies into it',
  // Augments
  'siege-plow': 'Bulwark advances and pushes a lane open',
  'fault-line': 'Slam leaves a lasting stagger fissure',
  'shard-harvest': 'Frozen kills fire shards at nearby enemies',
  'ice-road': 'Glacier becomes a walkable ice runway',
  'ice-road:twin': 'Glacier becomes two walkable ice runways',
  'ember-relay': 'Fire zones spread ignition past their edges',
  'meltdown-core': 'Meltdown ends in a short fuse and detonation',
  'pilgrim-pylon': 'Tesla Pylons follow behind you',
  'live-wire': 'Overload ties one target with a live tether',
  afterquake: 'Slam echoes with a second launching shockwave',
  'reinforced-bulwark': 'Bulwark blasts attackers and boosts shots fired through it',
  'spreading-nova': 'Cryo Nova pulls packs in and spreads on chilled crowds',
  'twin-glacier': 'Glacier raises two parallel ice walls',
  'twin-glacier:twin': 'Glacier lays two parallel ice runways',
  'scorched-fan': 'Flashfire leaves a burning pool',
  'napalm-triplet': 'Napalm Charge scatters three fire pools',
  'forked-overload': 'Overload chains deeper and pulls packs to its target',
  'twin-pylon': 'Deploy two linked Tesla Pylons',
  // Cross-links
  'thermal-shock': 'Put burn and chill on one enemy for a steam blast',
  flashover: 'Kill a frozen enemy to set the pack alight',
  'cold-circuit': 'Shock, then chill: the enemy freezes at once',
  avalanche: 'Launch a chilled enemy to send an ice wave along its path',
  'live-fuse': 'Ignite a shocked enemy. Fire jumps to other shocked ones',
  'comet-trail': 'Launch a burning enemy to leave a line of fire',
  icebreaker: 'Dash through chilled to freeze, or through frozen to shatter',
  backdraft: 'Dash through a burning enemy to spread its fire',
  'return-stroke': 'Dash away from a shocked enemy to send a bolt back',
  'deck-vise': 'Place a Power between two enemies to crush and stagger them',
  'frost-pocket': 'End a dash beside chilled enemies to freeze them',
  'flash-vent': 'Reload half-empty at a burning enemy to vent fire behind it',
  'jumper-cable': 'Dash through a shocked enemy to shock others where you land',
  'body-check': 'Dash through an enemy that just missed you to launch it',
  'short-circuit': 'Launch enemies into each other to shock the pile',
  superconductor: 'Shock a chilled enemy. It leaps and spreads the cold',
  'brittle-impact': 'Launch chilled enemies into walls to shatter them',
  'plasma-arc': 'Shock a burning enemy to release a plasma burst',
  'meteor-slam': 'Launch burning enemies into walls or bodies to erupt',
  'ground-fault': 'Wall slams send lightning through nearby enemies',
  // Singulars
  'demolition-protocol': 'Every wall slam plants a charge that launches the pack',
  'zero-kelvin': 'Killing or shattering a frozen enemy freezes everything near',
  firestorm: 'Keep enemies burning to call down fire pillars',
  'storm-network': 'Every shock jumps onward through the pack',
  // Station tools
  'spotter-sight': 'Swap guns, hit to mark, then hit again for big damage',
  'return-pad': 'Dash, then step back on the pad to blast pursuers',
  'survey-post': 'Place a Power: its post slams the first foe away',
  // Gunnery links
  'ice-stitch': 'Shoot a chilled mark to send ice back through enemies',
  'bank-warrant': 'Bank a shot into the mark to throw or stagger it',
  'pilot-light': 'Hit an unlit enemy near a burning mark to ignite the path between them',
  switchyard: 'Shoot a shocked mark from afar to arc to both sides',
  'return-round': 'Pierce the mark into a rear target for a return shot',
  'return-round:original': 'Pierce the mark into a rear target for a return shot',
  'return-round:a': 'Kill the mark, pierce a rear target, get a return shot',
  'return-round:b': 'Hit the mark, sidestep, hit it again for a return shot',
  // Flight Deck links
  rebound: 'Launch a foe over the pad to redirect it to your landing',
  'cold-crossing': 'Return to the pad to freeze pursuers you chilled',
  firebreak: 'Dash away from burning foes: your start point erupts',
  'loop-current': 'Burst an orb with Dash Relay, then return to replay the bolt',
  'rescue-line': 'Return to the pad to pull in foes Phase Drain slowed',
  backsight: 'On the pad, shoot a mark to push it to your landing',
  // Fieldworks links
  'pile-driver': 'Launch a foe into the post to stop it and scatter others',
  'cold-storage': 'Freeze a foe near the post. The next foe gets the freeze',
  'kiln-door': 'Kill a burning foe near your Power to fire jets through',
  'ground-wire': 'Shock two foes near one post to close a damaging wire',
  lockjaw: 'Pull foes into the core with Gravity Anchor to stagger them',
  crossbeam: 'Shoot past the post into a sight mark to strike flankers',
  towline: 'Dash to the post, return to the pad to pull foes in',
});

/** The collapsed Amplifier or Support card: both forms in one line. */
export const CHOOSE_FACE: Readonly<Record<HandlingId, string>> = Object.freeze({
  'chain-reaction': 'Launched enemies hit others: down a row or sideways',
  'seismic-impact': 'Wall slams send a wave along the wall or back out',
  'bull-rush': 'A dash loads a heavy shot, fired ahead or behind',
  'ricochet-rounds': 'Bounce shots off walls or the edge of a pack',
  'implosion-grenade': 'Grenades pull enemies into the blast, by pack or lane',
  shattershot: 'Shatter chilled enemies with focus fire, or a dash or slam',
  'ice-lance': 'Fan ice into a crowd or pierce a line',
  'glacial-wake': 'Leave frost behind you or where you land',
  scavenger: 'Spread fire by keeping a carrier alive or killing it',
  combustion: 'Set off burning enemies by dashing through or shooting from range',
  'volatile-remains': 'Kills explode: kill the lead early or dash past the body',
  fragmentation: 'Kills spray fragments down a line or to both sides',
  'ball-lightning': 'Bolts leave orbs: burst them with a shot or a dash',
  aftershock: 'Dashes leave a mine: at your start or where you land',
  crossfire: 'Swap guns to stagger: on one target or across two',
  'breach-harvest': 'Repair armor by dashing in or killing at range',
  'phase-drain': 'Drain armor: dash through two foes, or one then shoot',
  'adrenaline-surge': 'Gain armor and speed: answer a miss or shoot a windup',
  'shock-absorber': 'Reload early to freeze a pack with a pulse or your next shot',
  'piercing-rounds': 'Kill to pierce or strafe for a harder second hit',
});

/** One form's line on the form choice and on its Details tab. */
export const FORM_FACE: Readonly<Record<`${HandlingId}:${HandlingForm}`, string>> = Object.freeze({
  'chain-reaction:a': 'Launch the front enemy to drive the row forward',
  'chain-reaction:b': 'Launch an enemy into another to kick one sideways',
  'seismic-impact:a': 'Slam beside a wall to hit foes along it',
  'seismic-impact:b': 'Slam into the far wall to send a wave back',
  'bull-rush:a': 'Dash at a target and fire ahead as you land',
  'bull-rush:b': 'Dash away, turn and shoot back at pursuers',
  'ricochet-rounds:a': 'Shoot a wall beside an enemy to bounce a round in',
  'ricochet-rounds:b': 'Shoot a pack\'s outer enemy to bounce a round inward',
  'implosion-grenade:a': 'Throw at a pack\'s middle to pull it together',
  'implosion-grenade:b': 'Throw past the front enemy to drag the file in',
  'shattershot:a': 'Keep shooting one chilled enemy until its ice bursts',
  'shattershot:b': 'Dash through or slam a chilled enemy to burst it',
  'ice-lance:a': 'Shoot a chilled edge enemy to fan ice through neighbors',
  'ice-lance:b': 'Shoot a chilled enemy in line to pierce foes behind it',
  'glacial-wake:a': 'Dash away from pursuers to leave frost in their path',
  'glacial-wake:b': 'Dash across an entrance to chill where you land',
  'scavenger:a': 'Light a tough enemy and leave it alive among others',
  'scavenger:b': 'Kill a burning enemy inside a pack to pass the flame',
  'combustion:a': 'Dash through a burning enemy to burst the pack',
  'combustion:b': 'Back away and shoot a burning enemy to set it off',
  'volatile-remains:a': 'Kill the lead enemy just before its followers arrive',
  'volatile-remains:b': 'Kill one near a group, then dash past its body',
  'fragmentation:a': 'Kill the front enemy to spray fragments down the line',
  'fragmentation:b': 'Kill the middle enemy to throw fragments both ways',
  'ball-lightning:a': 'Place an orb between enemies, then shoot through it',
  'ball-lightning:b': 'Place an orb by your dash route and cross it',
  'aftershock:a': 'Dash away from a pursuer to lead it over your mine',
  'aftershock:b': 'Dash across an entrance to mine where you land',
  'crossfire:a': 'Hit a tough enemy, swap guns, hit it again',
  'crossfire:b': 'Hit one enemy, swap guns, shoot its neighbor',
  'breach-harvest:a': 'Dash in and finish a nearby foe to repair armor',
  'breach-harvest:b': 'Kill from range, then reach the body to repair armor',
  'phase-drain:a': 'Dash through two foes at once to drain armor and slow them',
  'phase-drain:b': 'Dash through a foe, then shoot it to drain armor',
  'adrenaline-surge:a': 'Dodge a swing, then shoot the attacker for armor and speed',
  'adrenaline-surge:b': 'Strafe and shoot during a windup for armor and speed',
  'shock-absorber:a': 'Aim at a pack and reload early to freeze and push it',
  'shock-absorber:b': 'Reload early, then shoot a pack to freeze and scatter it',
  'piercing-rounds:a': 'Kill the front foe to hit one behind it harder',
  'piercing-rounds:b': 'Hit a foe, strafe sideways, hit it again for more damage',
});

export type FaceLine = Readonly<{line: string; authored: boolean}>;

/** The face line for a card: its authored entry, else the cut of `text`. `authored` is false for a fallback, so review can see the gap. */
export function cardFaceLine(key: string | undefined, text: string, max = 9): FaceLine {
  const line = !key ? undefined : Object.hasOwn(CARD_FACE, key) ? CARD_FACE[key] : Object.hasOwn(FORM_FACE, key) ? FORM_FACE[key as keyof typeof FORM_FACE] : undefined;
  return line ? {line, authored: true} : {line: faceLine(text, max), authored: false};
}

/** The collapsed Amplifier or Support card line. */
export const chooseFaceLine = (id: HandlingId, text: string): FaceLine =>
  Object.hasOwn(CHOOSE_FACE, id) ? {line: CHOOSE_FACE[id], authored: true} : {line: faceLine(text), authored: false};

/** One form's line on the form choice. */
export const formFaceLine = (id: HandlingId, form: HandlingForm, text: string): FaceLine => {
  const key = `${id}:${form}` as const;
  return Object.hasOwn(FORM_FACE, key) ? {line: FORM_FACE[key], authored: true} : {line: faceLine(text, 8), authored: false};
};
