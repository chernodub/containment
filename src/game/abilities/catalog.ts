/**
 * Combat Rig design data: the four rigs and their sixteen abilities.
 *
 * This is the lead's design (docs/nextgen/00-VISION.md §4) expressed as data. UI reads names, text, shapes and
 * headline stats from here. The ability runtime owns the detailed tuning constants; when it tunes a number that is
 * mirrored here (cooldown, cast time, duration, shape, stat lines) it must update this file in the same change so
 * UI text never lies.
 *
 * World units: the marine's radius is 16 and run speed is 220 units/s; a crawler's radius is 14.
 */
import type { AbilityDefinition, AbilityId, AbilitySlot, RigDefinition, RigId } from './contract';

const ability = (definition: AbilityDefinition): AbilityDefinition => Object.freeze(definition);
const seconds = (ms: number) => `${(ms / 1000).toFixed(ms % 1000 ? 1 : 0)} s`;

export const RIG_BURN_DAMAGE = 2;
export const DASH_CHARGES = 2;
export const DASH_RECHARGE_MS = 2_600;
export const DASH_DISTANCE = 150;
export const EVADE_DISTANCE = 130;
export const DASH_DURATION_MS = 140;
export const DASH_INVULNERABLE_MS = 220;
export const PYRO_DASH_INVULNERABLE_MS = 260;
export const PYRO_DASH_DISTANCE = 195;
export const PYRO_DASH_RECHARGE_MS = 2_600;
/** Seismic Slam shockwave radius; the runtime, the Afterquake echo and the bot's aim chooser all read this one number. */
export const SLAM_RADIUS = 190;
/** Railbreaker lance width (the hit test uses half of it plus the enemy radius). */
export const RAILBREAKER_WIDTH = 72;

const dash = (
  id: AbilityId,
  rig: RigId,
  element: AbilityDefinition['element'],
  name: string,
  summary: string,
  description: string,
  durationMs: number,
  extra: AbilityDefinition['stats'],
): AbilityDefinition =>
  ability({
    id, rig, slot: 'dash', element, name, summary, description,
    targeting: 'direction',
    shape: { kind: 'dash', distance: id==='afterburn'?PYRO_DASH_DISTANCE:id==='evade'?EVADE_DISTANCE:DASH_DISTANCE, width: id==='frost-trail'?54:44 },
    castMs: 0,
    cooldownMs: id==='afterburn'?PYRO_DASH_RECHARGE_MS:DASH_RECHARGE_MS,
    charges: id==='evade'?1:DASH_CHARGES,
    durationMs,
    range: 0,
    stats: [{ label: 'Charges', value: String(id==='evade'?1:DASH_CHARGES) }, { label: 'Recharge', value: seconds(id==='afterburn'?PYRO_DASH_RECHARGE_MS:DASH_RECHARGE_MS) }, ...extra],
  });

export const ABILITY_CATALOG: Readonly<Record<AbilityId, AbilityDefinition>> = Object.freeze({
  // ── BUILT-IN ────────────────────────────────────────────────────────────────
  evade: Object.freeze({...dash('evade', 'breacher', 'kinetic', 'Thruster Evade',
    'Dash clear of danger.',
    'Dash in your movement direction. You cannot be hit while dashing. Carries no Division payload until a Division dash replaces it.',
    0, [{ label: 'Distance', value: String(EVADE_DISTANCE) }, { label: 'Invulnerability', value: '0.22 s' }]), neutral: true as const}),

  // ── BREACHER ────────────────────────────────────────────────────────────────
  ram: dash('ram', 'breacher', 'kinetic', 'Ram',
    'Shove enemies aside or pin them against walls.',
    'Dash in your movement direction. You cannot be hit while dashing. Enemies you pass through take 28 damage, are shoved sideways and staggered for 0.4 seconds; a shove into a wall within 90 units crushes for 58 damage (72 against Bulwark).',
    0, [{ label: 'Damage', value: '28' }, { label: 'Wall pin / Bulwark', value: '58 / 72 damage' }]),
  'seismic-slam': ability({
    id: 'seismic-slam', rig: 'breacher', slot: 'tactical', element: 'kinetic', name: 'Seismic Slam',
    summary: 'Shockwave that launches everything around you.',
    description: 'Drive the rig into the deck. After a short wind-up a shockwave deals 90 damage and launches enemies outward. Enemies launched into a wall take up to 30 slam damage and are staggered for 0.3 seconds.',
    targeting: 'self', shape: { kind: 'circle', radius: SLAM_RADIUS },
    castMs: 220, cooldownMs: 7_000, charges: 1, durationMs: 0, range: 0,
    stats: [{ label: 'Damage', value: '90' }, { label: 'Radius', value: String(SLAM_RADIUS) }, { label: 'Cooldown', value: seconds(7_000) }],
  }),
  bulwark: ability({
    id: 'bulwark', rig: 'breacher', slot: 'power', element: 'kinetic', name: 'Bulwark',
    summary: 'Launch enemies as the barricade erupts, then block enemies and spit.',
    description: 'Erupt a wide barricade in front of you, damaging enemies it catches and throwing them forward. Enemies thrown into walls take a wall slam. The barricade blocks enemies and their projectiles, but your shots pass through it. Ram enemies sideways into it to crush them.',
    targeting: 'direction', shape: { kind: 'wall', length: 220, thickness: 18 },
    castMs: 0, cooldownMs: 13_000, charges: 1, durationMs: 6_000, range: 70,
    stats: [{ label: 'Duration', value: seconds(6_000) }, { label: 'Width', value: '220' }, { label: 'Eruption', value: '90 damage' }, { label: 'Cooldown', value: seconds(13_000) }],
  }),
  railbreaker: ability({
    id: 'railbreaker', rig: 'breacher', slot: 'overdrive', element: 'kinetic', name: 'Railbreaker',
    summary: 'Charge and fire a lance that pierces the whole room.',
    description: 'Brace for a moment, then fire a lance along your aim. Everything on the line takes 420 damage and is hurled sideways into the nearest wall. One activation per ordinary story room; charge carries between rooms.',
    targeting: 'direction', shape: { kind: 'line', length: 900, width: RAILBREAKER_WIDTH },
    castMs: 250, cooldownMs: 0, charges: 1, durationMs: 0, range: 0,
    stats: [{ label: 'Damage', value: '420' }, { label: 'Pierce', value: 'All' }],
  }),

  // ── CRYO ────────────────────────────────────────────────────────────────────
  'frost-trail': dash('frost-trail', 'cryo', 'cryo', 'Frost Trail',
    'Dash and leave a strip of chilling frost.',
    'Dash in your movement direction. You cannot be hit while dashing. The 54-unit-wide path freezes over for 2.5 seconds and applies two chill stacks per pulse to enemies that cross it.',
    2_500, [{ label: 'Frost', value: seconds(2_500) }]),
  'cryo-nova': ability({
    id: 'cryo-nova', rig: 'cryo', slot: 'tactical', element: 'cryo', name: 'Cryo Nova',
    summary: 'Flash-freeze nearby enemies and keep chilled targets frozen longer.',
    description: 'After a brief 0.1-second wind-up, vent coolant in a ring around you: 45 damage, heavy chill and a 0.6-second flash freeze. Enemies that were already chilled instead take 100 damage and freeze for 1.9 seconds.',
    targeting: 'self', shape: { kind: 'circle', radius: 210 },
    castMs: 100, cooldownMs: 8_000, charges: 1, durationMs: 0, range: 0,
    stats: [{ label: 'Damage', value: '45 / 100 chilled' }, { label: 'Freeze', value: seconds(1_900) }, { label: 'Cooldown', value: seconds(8_000) }],
  }),
  glacier: ability({
    id: 'glacier', rig: 'cryo', slot: 'power', element: 'cryo', name: 'Glacier',
    summary: 'Raise an ice wall and press F again to shatter it early.',
    description: 'Raise a wall of ice at the cursor for 5 seconds. It blocks enemies and enemy projectiles. Press F again to shatter all active walls for 100 damage each. Walls that expire or break shatter for 45 damage. Both bursts chill nearby enemies and deal 60 bonus damage to enemies that were already chilled.',
    targeting: 'point', shape: { kind: 'wall', length: 200, thickness: 26 },
    castMs: 150, cooldownMs: 14_000, charges: 1, durationMs: 5_000, range: 420,
    stats: [{ label: 'Duration', value: seconds(5_000) }, { label: 'Manual shatter', value: '100' }, { label: 'Passive shatter', value: '45' }, { label: 'Cooldown', value: seconds(14_000) }],
  }),
  whiteout: ability({
    id: 'whiteout', rig: 'cryo', slot: 'overdrive', element: 'cryo', name: 'Whiteout',
    summary: 'Carry a blizzard with you that shatters frozen enemies.',
    description: 'For 8 seconds a 250-unit blizzard rages around you: constant chill and damage, a 1-second freeze pulse every 2 seconds, and enemies killed while frozen shatter for 85 area damage. One activation per ordinary story room; charge carries between rooms.',
    targeting: 'self', shape: { kind: 'circle', radius: 250 },
    castMs: 0, cooldownMs: 0, charges: 1, durationMs: 8_000, range: 0,
    stats: [{ label: 'Duration', value: seconds(8_000) }, { label: 'Radius', value: '250' }],
  }),

  // ── PYRO ────────────────────────────────────────────────────────────────────
  afterburn: dash('afterburn', 'pyro', 'pyro', 'Afterburn',
    'Dash and leave fire that slows and sears pursuers.',
    'Dash 195 units in your movement direction with 0.26 seconds of invulnerability. Your exhaust leaves a line of fire for 2.5 seconds that deals 4 damage every 0.25 seconds, ignites enemies and slows them by 45% for 0.65 seconds on contact. Native rig burn deals 2 damage every 0.25 seconds for 1.5 seconds; refreshing preserves its tick cadence.',
    2_500, [{ label: 'Fire', value: seconds(2_500) }, { label: 'Slow', value: '45%' }]),
  flashfire: ability({
    id: 'flashfire', rig: 'pyro', slot: 'tactical', element: 'pyro', name: 'Flashfire',
    summary: 'Detonate burning enemies or launch back fresh threats.',
    description: 'Sweep a cone along your aim. Consume existing burns for 95 damage, a 0.6-second stagger, and splash a 1.5-second burn onto one unlit enemy within 75 units. Unburnt enemies take 30 damage and are launched back.',
    targeting: 'direction', shape: { kind: 'cone', range: 300, arcRadians: 1.22 },
    castMs: 0, cooldownMs: 5_000, charges: 1, durationMs: 0, range: 0,
    stats: [{ label: 'Detonation', value: '95 damage' }, { label: 'Shove', value: '30 damage' }, { label: 'Range', value: '300' }, { label: 'Cooldown', value: seconds(5_000) }],
  }),
  'napalm-charge': ability({
    id: 'napalm-charge', rig: 'pyro', slot: 'power', element: 'pyro', name: 'Napalm Charge',
    summary: 'Lob a canister that blasts, slows and leaves a burning pool.',
    description: 'Lob a canister to the cursor. It bursts for 40 impact damage and slows enemies by 35% for 1.2 seconds, leaving a burning pool for 5 seconds that deals 8 damage every 0.25 seconds and ignites everything standing in it. Native rig burn deals 2 damage every 0.25 seconds for 1.5 seconds; refreshing preserves its tick cadence.',
    targeting: 'point', shape: { kind: 'circle', radius: 120 },
    castMs: 150, cooldownMs: 12_000, charges: 1, durationMs: 5_000, range: 480,
    stats: [{ label: 'Impact', value: '40 damage' }, { label: 'Duration', value: seconds(5_000) }, { label: 'Radius', value: '120' }, { label: 'Cooldown', value: seconds(12_000) }],
  }),
  meltdown: ability({
    id: 'meltdown', rig: 'pyro', slot: 'overdrive', element: 'pyro', name: 'Meltdown',
    summary: 'Stay in the fight with a wide fire aura and damage resistance.',
    description: 'For 8 seconds a 165-unit aura deals 8 damage every 0.25 seconds and burns everything near you, every shot ignites, kills burst for 48 damage within 110 units (igniting neighbors), you move 40% faster, and incoming damage is reduced by 30%. Native rig burn deals 2 damage every 0.25 seconds for 1.5 seconds; refreshing preserves its tick cadence. One activation per ordinary story room; charge carries between rooms.',
    targeting: 'self', shape: { kind: 'circle', radius: 165 },
    castMs: 0, cooldownMs: 0, charges: 1, durationMs: 8_000, range: 0,
    stats: [{ label: 'Duration', value: seconds(8_000) }, { label: 'Speed', value: '+40%' }, { label: 'Damage taken', value: '−30%' }],
  }),

  // ── ARC ─────────────────────────────────────────────────────────────────────
  'static-step': dash('static-step', 'arc', 'arc', 'Static Step',
    'Dash into range to set up Overload with a damaging chain stun.',
    'Dash in your movement direction. You cannot be hit while dashing. On arrival, a discharge jumps to the nearest enemy within 160 units, then up to two more nearby enemies. Each hit deals 18 damage and stuns for 0.75 seconds.',
    0, [{ label: 'Damage', value: '18' }, { label: 'Stun', value: '0.75 s' }, { label: 'Targets', value: '3' }]),
  overload: ability({
    id: 'overload', rig: 'arc', slot: 'tactical', element: 'arc', name: 'Overload',
    summary: 'Chain lightning that stuns or rebounds on a solo target.',
    description: 'Lightning jumps from the enemy nearest your aim through up to six targets: 60 damage, falling 15% per jump. If no jump target exists, it echoes back onto the primary target after 0.15 seconds for 45% bonus damage. Shocked enemies are stunned briefly.',
    targeting: 'direction', shape: { kind: 'chain', range: 520, hopRange: 200, maxTargets: 6 },
    castMs: 0, cooldownMs: 7_000, charges: 1, durationMs: 0, range: 0,
    stats: [{ label: 'Damage', value: '60' }, { label: 'Targets', value: '6' }, { label: 'Cooldown', value: seconds(7_000) }],
  }),
  'tesla-pylon': ability({
    id: 'tesla-pylon', rig: 'arc', slot: 'power', element: 'arc', name: 'Tesla Pylon',
    summary: 'Deploy a pylon that zaps and clothes-lines enemies with you.',
    description: 'Deploy a sturdy pylon (160 HP) at the cursor for 9 seconds. It arcs to nearby enemies for 22 damage, and while you stay close a live link runs between you and the pylon that deals 32 damage and shocks enemies crossing it.',
    targeting: 'point', shape: { kind: 'circle', radius: 220 },
    castMs: 100, cooldownMs: 14_000, charges: 1, durationMs: 9_000, range: 440,
    stats: [{ label: 'Duration', value: seconds(9_000) }, { label: 'Zap / Link', value: '22 / 32' }, { label: 'Cooldown', value: seconds(14_000) }],
  }),
  overclock: ability({
    // Display name only: the id stays `overclock` for saves. "Overclock" in the draft means the Module that levels a boon.
    id: 'overclock', rig: 'arc', slot: 'overdrive', element: 'arc', name: 'Time Dilation',
    summary: 'Time slows for everything except you; every fourth shot or switch shocks.',
    description: 'For 5.5 seconds (capped at 8.5 seconds) enemies and their projectiles move at 30% speed while you move normally. Your magazine is refilled, you fire 35% faster, shots cost no ammunition (rockets still do), and every 4th shot or target switch fires a 20-damage Arc shock bolt. One activation per ordinary story room; charge carries between rooms.',
    targeting: 'self', shape: { kind: 'circle', radius: 0 },
    castMs: 0, cooldownMs: 0, charges: 1, durationMs: 5_500, range: 0,
    stats: [{ label: 'Duration', value: seconds(5_500) }, { label: 'Enemy speed', value: '30%' }],
  }),
});

const rig = (definition: RigDefinition): RigDefinition => Object.freeze(definition);

export const RIG_CATALOG: Readonly<Record<RigId, RigDefinition>> = Object.freeze({
  breacher: rig({
    id: 'breacher', element: 'kinetic', name: 'Breacher', tagline: 'Walls are weapons',
    description: 'Close-range demolition. Shove, launch and pin the swarm against the ship itself.',
    boonPath: 'Kinetic demolition',
    abilities: { dash: 'ram', tactical: 'seismic-slam', power: 'bulwark', overdrive: 'railbreaker' },
  }),
  cryo: rig({
    id: 'cryo', element: 'cryo', name: 'Cryo', tagline: 'Control, then execute',
    description: 'Slow the room to a crawl, freeze what matters, and shatter it.',
    boonPath: 'Cryo executioner',
    abilities: { dash: 'frost-trail', tactical: 'cryo-nova', power: 'glacier', overdrive: 'whiteout' },
  }),
  pyro: rig({
    id: 'pyro', element: 'pyro', name: 'Pyro', tagline: 'Own the ground',
    description: 'Paint the deck in fire and keep moving. What chases you burns.',
    boonPath: 'Wildfire',
    abilities: { dash: 'afterburn', tactical: 'flashfire', power: 'napalm-charge', overdrive: 'meltdown' },
  }),
  arc: rig({
    id: 'arc', element: 'arc', name: 'Arc', tagline: 'Tempo and chains',
    description: 'Lightning that jumps, gadgets that hold a lane, and a clock that runs for you alone.',
    boonPath: 'Voltaic relays',
    abilities: { dash: 'static-step', tactical: 'overload', power: 'tesla-pylon', overdrive: 'overclock' },
  }),
});

export const RIG_IDS = Object.freeze(Object.keys(RIG_CATALOG) as RigId[]);
export const ABILITY_SLOTS = Object.freeze(['dash', 'tactical', 'power', 'overdrive'] as const satisfies readonly AbilitySlot[]);
/** Default desktop key label per slot, for HUD keycaps. */
/** The dash every marine starts with; Division dashes replace it. */
export const NEUTRAL_DASH: AbilityId = 'evade';
export const ABILITY_KEYS: Readonly<Record<AbilitySlot, string>> = Object.freeze({ dash: 'SHIFT', tactical: 'Q', power: 'F', overdrive: 'V' });
