import type { CoreDivisionId, DivisionId } from './divisions';

export const STATION_IDS = ['gunnery', 'flight-deck', 'fieldworks'] as const;
export type StationId = typeof STATION_IDS[number];
export const isStationId = (id: unknown): id is StationId => STATION_IDS.some(station => station === id);
export type LinkSourceId = DivisionId | StationId;
export type StationToolId = 'spotter-sight' | 'return-pad' | 'survey-post';
export type GunneryLinkId = 'ice-stitch' | 'bank-warrant' | 'pilot-light' | 'switchyard' | 'return-round';

export type StationLinkId = GunneryLinkId | 'rebound' | 'cold-crossing' | 'firebreak' | 'loop-current' | 'rescue-line' |
  'backsight' | 'pile-driver' | 'cold-storage' | 'kiln-door' | 'ground-wire' | 'lockjaw' | 'crossbeam' | 'towline';

export type LinkRequirement =
  | { kind: 'tool'; id: StationToolId }
  | { kind: 'producer'; division: CoreDivisionId; status: 'chill' | 'freeze' | 'burn' | 'shock' | 'launch' }
  | { kind: 'form'; id: 'ricochet-rounds' | 'ball-lightning'; form: 'a' | 'b' }
  | { kind: 'card'; id: 'piercing-rounds' | 'phase-drain' | 'gravity-anchor' }
  | { kind: 'slot'; slot: 'power' };

type FixedBoonStat = Readonly<{
  key: string;
  label: string;
  value: number;
  unit: 'ms' | 'units' | 'dmg' | 'count' | 'units/s' | 'deg';
}>;

type StationToolDefinition = Readonly<{
  id: StationToolId;
  source: StationId;
  name: string;
  action: string;
  stats: readonly FixedBoonStat[];
}>;

type StationLinkDefinition = Readonly<{
  id: StationLinkId;
  name: string;
  sources: readonly [LinkSourceId, LinkSourceId];
  minDepth: number;
  requiresAll: readonly LinkRequirement[];
  action: string;
  stats: readonly FixedBoonStat[];
  outcome: 'iced-behind-shot' | 'banked-target' | 'lit-next-target' | 'branched' | 'returned' | 'rebounded' | 'froze-lane' | 'caught-crosswise' | 'replayed-bolt' | 'reeled-in' |
    'pushed-to-landing' | 'stopped-launch' | 'froze-arrival' | 'vented-through' | 'closed-wire' | 'caught-at-post' | 'struck-flanker' | 'pulled-to-post';
}>;

export const GUNNERY = { id: 'gunnery', name: 'Gunnery', color: '#b8c5cc', minimumDepth: 2 } as const;

export const SPOTTER_SIGHT = {
  id: 'spotter-sight',
  source: GUNNERY.id,
  name: 'Spotter Sight',
  action: 'Switch guns, then land a direct hit to mark one surviving enemy. A second direct hit deals bonus damage once and staggers a susceptible mark.',
  stats: [
    { key: 'mark', label: 'mark lifetime', value: 3500, unit: 'ms' },
    { key: 'stagger', label: 'stagger', value: 400, unit: 'ms' },
    { key: 'damage', label: 'damage', value: 90, unit: 'dmg' },
    { key: 'cooldown', label: 'damage cooldown', value: 2000, unit: 'ms' },
  ],
} as const satisfies StationToolDefinition;

export const ICE_STITCH = {
  id: 'ice-stitch',
  name: 'Ice Stitch',
  sources: [GUNNERY.id, 'cryo'],
  minDepth: 4,
  requiresAll: [
    { kind: 'tool', id: SPOTTER_SIGHT.id },
    { kind: 'producer', division: 'cryo', status: 'chill' },
  ],
  action: 'Shoot a chilled sight mark to send ice back toward your gun through other enemies in the lane.',
  stats: [
    { key: 'length', label: 'lane length', value: 300, unit: 'units' },
    { key: 'width', label: 'lane width', value: 88, unit: 'units' },
    { key: 'damage', label: 'damage per target', value: 165, unit: 'dmg' },
    { key: 'chill', label: 'chill stacks per target', value: 1, unit: 'count' },
    { key: 'targets', label: 'target cap', value: 3, unit: 'count' },
    { key: 'cooldown', label: 'cooldown', value: 1600, unit: 'ms' },
  ],
  outcome: 'iced-behind-shot',
} as const satisfies StationLinkDefinition;

const stat = (key: string, label: string, value: number, unit: FixedBoonStat['unit']): FixedBoonStat =>
  ({ key, label, value, unit });
const cooldown = stat('cooldown', 'cooldown', 2500, 'ms');
const sight = { kind: 'tool', id: SPOTTER_SIGHT.id } as const;

export const BANK_WARRANT = {
  id: 'bank-warrant', name: 'Bank Warrant', sources: [GUNNERY.id, 'breacher'], minDepth: 4,
  requiresAll: [sight, { kind: 'form', id: 'ricochet-rounds', form: 'a' }],
  action: 'Ricochet Wall Bank into the sight mark to throw it sideways along the wall or stagger it.',
  stats: [stat('range', 'neighbor search range', 240, 'units'), stat('speed', 'throw speed', 620, 'units/s'),
    stat('stagger', 'stagger if too heavy', 650, 'ms'), stat('damage', 'damage', 195, 'dmg'), stat('cooldown', 'cooldown', 1500, 'ms')],
  outcome: 'banked-target',
} as const satisfies StationLinkDefinition;

export const PILOT_LIGHT = {
  id: 'pilot-light', name: 'Pilot Light', sources: [GUNNERY.id, 'pyro'], minDepth: 4,
  requiresAll: [sight, { kind: 'producer', division: 'pyro', status: 'burn' }],
  action: 'Shoot a foe near a burning sight mark to ignite or refresh it and scorch enemies between them.',
  stats: [stat('range', 'reach', 240, 'units'), stat('width', 'lane width', 72, 'units'),
    stat('damage', 'damage per lane target', 130, 'dmg'), stat('targets', 'lane target cap', 2, 'count'),
    stat('burn', 'burn duration', 2500, 'ms'), stat('tick', 'burn interval', 250, 'ms'),
    stat('tickDamage', 'damage per burn tick', 8, 'dmg'), stat('cooldown', 'cooldown', 1800, 'ms')],
  outcome: 'lit-next-target',
} as const satisfies StationLinkDefinition;

export const SWITCHYARD = {
  id: 'switchyard', name: 'Switchyard', sources: [GUNNERY.id, 'arc'], minDepth: 5,
  requiresAll: [sight, { kind: 'producer', division: 'arc', status: 'shock' }],
  action: 'Shoot a shocked sight mark from a distance to arc into one enemy on each side of the shot.',
  stats: [stat('distance', 'minimum firing distance', 110, 'units'), stat('range', 'branch reach', 170, 'units'),
    stat('damage', 'damage per target', 130, 'dmg'), stat('shock', 'shock duration', 450, 'ms'),
    stat('targets', 'target cap', 2, 'count'), cooldown],
  outcome: 'branched',
} as const satisfies StationLinkDefinition;

export const RETURN_ROUND_GUNS = 'Pistol, rifle or plasma';
export const RETURN_ROUND_MOVES = {
  original: 'Pierce the mark into a rear target',
  a: 'Kill the mark and pierce into a rear target',
  b: 'Hit the mark, sidestep, hit it again',
} as const;
export const RETURN_ROUND_PATH = 'Returns up to 6.25 m through other enemies, else rebounds into the last live contact, else leaves a trace.';
export const RETURN_ROUND_DETAILS = 'It hits other enemies in the return lane first, even if both outbound contacts died. If the lane is empty, it rebounds into the last surviving contact (mark or rear target). With neither, it leaves a brief trace with no payment.';

export const RETURN_ROUND = {
  id: 'return-round', name: 'Return Round', sources: [GUNNERY.id, 'logistics'], minDepth: 5,
  requiresAll: [sight, { kind: 'card', id: 'piercing-rounds' }],
  action: `${RETURN_ROUND_GUNS}: ${RETURN_ROUND_MOVES.original}. ${RETURN_ROUND_PATH}`,
  stats: [stat('length', 'lane length', 200, 'units'), stat('width', 'lane width', 56, 'units'),
    stat('damage', 'damage per target', 120, 'dmg'), stat('stagger', 'stagger duration', 450, 'ms'),
    cooldown],
  outcome: 'returned',
} as const satisfies StationLinkDefinition;

const GUNNERY_LINKS = [ICE_STITCH, BANK_WARRANT, PILOT_LIGHT, SWITCHYARD, RETURN_ROUND] as const;
const tool = (id: StationToolId): LinkRequirement => ({kind: 'tool', id});
const producer = (division: CoreDivisionId, status: Extract<LinkRequirement,{kind:'producer'}>['status']): LinkRequirement =>
  ({kind: 'producer', division, status});
const power = {kind: 'slot', slot: 'power'} as const;
const pad = tool('return-pad'), post = tool('survey-post');
const u = (key: string, value: number) => stat(key, key, value, 'units');
const ms = (key: string, value: number) => stat(key, key, value, 'ms');
const n = (key: string, value: number) => stat(key, key, value, 'count');
const dmg = (key: string, value: number) => stat(key, key, value, 'dmg');
const speed = (value: number) => stat('speed', 'speed', value, 'units/s');
const angle = (key: string, value: number) => stat(key, key, value, 'deg');

export const RETURN_PAD: StationToolDefinition = {
  id: 'return-pad', source: 'flight-deck', name: 'Return Pad',
  action: 'Finish a dash to leave a pad at departure. Step back onto it to damage and stagger nearby visible pursuers (including resistant foes) and gain +35% speed for 1 s.',
  stats: [u('dash distance',60),u('pad radius',46),ms('lifetime',4000),u('reach',115),n('targets',3),ms('stagger',450),dmg('damage',85)],
};
export const SURVEY_POST: StationToolDefinition = {
  id: 'survey-post', source: 'fieldworks', name: 'Survey Post',
  action: 'Place a Power to set a post at the first placement point. It fires up to 2 times (1.5 s apart), damaging, staggering (350 ms on resistant foes) and shoving nearby foes away.',
  stats: [ms('lifetime',10000),u('reach',85),ms('stagger',450),stat('shove','shove speed',440,'units/s'),dmg('damage',95)],
};
const link = (
  id: StationLinkId, name: string, sources: StationLinkDefinition['sources'], minDepth: number,
  requiresAll: StationLinkDefinition['requiresAll'], action: string,
  stats: StationLinkDefinition['stats'], outcome: StationLinkDefinition['outcome'],
): StationLinkDefinition => ({id, name, sources, minDepth, requiresAll, action,
  stats:id==='cold-crossing'||stats.some(entry=>entry.key==='cooldown')?stats:[...stats,cooldown], outcome});
export const FLIGHT_DECK_LINKS = [
  link('rebound','Rebound',['flight-deck','breacher'],4,[pad,producer('breacher','launch')],
    'Launch a foe across the pad to redirect it toward your landing (460 u/s) and hit up to 3 foes in its 230×96 lane for 105 damage.',
    [speed(460),dmg('damage',105),n('other targets',3),u('length',230),u('width',96),angle('minimum turn',30),ms('cooldown',1800)],'rebounded'),
  link('cold-crossing','Cold Crossing',['flight-deck','cryo'],4,[pad,producer('cryo','chill')],
    'Step back onto the pad to freeze up to 3 pursuers chilled by Cryogenics along your dash for 105 frostbite damage. Resistant foes stagger.',
    [n('targets',3),u('width',115),u('length',300),ms('freeze',2200),ms('stagger',450),dmg('damage',105)],'froze-lane'),
  link('firebreak','Firebreak',['flight-deck','pyro'],5,[pad,producer('pyro','burn')],
    'Dash away from burning enemies. When one crosses your pad, or you step back onto it with one close, flame jets fire across your dash line.',
    [u('trap radius',56),u('foe reach',200),ms('arm delay',300),u('jet length',240),u('jet width',160),n('targets per jet',4),dmg('damage',60),dmg('first foe damage',100),ms('burn',1500),dmg('tick damage',4),ms('tick interval',250),ms('cooldown',4000)],'caught-crosswise'),
  link('loop-current','Loop Current',['flight-deck','arc'],5,[pad,producer('arc','shock')],
    'Shock an enemy during or after your dash, then step back onto the pad to fire a 320×72 bolt for 78 damage and 0.6 s shock.',
    [u('length',320),u('width',72),dmg('damage',78),ms('shock',600),n('targets',4)],'replayed-bolt'),
  link('rescue-line','Rescue Line',['flight-deck','logistics'],5,[pad,{kind:'card',id:'phase-drain'}],
    'Step back onto the pad to pull in foes slowed by Phase Drain during or after the dash.',
    [n('targets',3),u('reach',180),speed(250),ms('pull',250),u('arrival radius',40),ms('arrival stagger',500),ms('resistant stagger',350)],'reeled-in'),
  link('backsight','Backsight',['gunnery','flight-deck'],5,[sight,pad],
    'Step onto the pad, then shoot a sight mark from nearby to push it toward your dash landing.',
    [ms('shot window',1000),u('reach',48),speed(340),dmg('damage',32),ms('stagger',550)],'pushed-to-landing'),
] as const;
export const FIELDWORKS_LINKS = [
  link('pile-driver','Pile Driver',['fieldworks','breacher'],4,[post,power,producer('breacher','launch')],
    'Launch a foe into the post core (88 u) to stop it and blast up to 4 foes within 175 u for 125 damage and 380 launch.',
    [u('core radius',88),dmg('damage',125),u('blast radius',175),n('other targets',4),speed(380),ms('cooldown',1800)],'stopped-launch'),
  link('cold-storage','Cold Storage',['fieldworks','cryo'],5,[post,power,producer('cryo','freeze')],
    'Freeze a foe within 130 u of the post to charge it. The next unfrozen foe within 110 u triggers a 120 u blast for 85 damage and 1.6 s freeze.',
    [u('charge radius',130),u('trigger radius',110),u('blast radius',120),dmg('damage',85),ms('freeze',1600),ms('stagger',450)],'froze-arrival'),
  link('kiln-door','Kiln Door',['fieldworks','pyro'],4,[post,power,producer('pyro','burn')],
    'Kill a burning enemy near your Survey Post. A flame jet runs from the post through the body into the foes behind.',
    [u('trigger radius',260),u('jet length',300),u('jet width',140),n('targets',5),n('jets per post',4),dmg('damage',64),ms('burn',1500),dmg('tick damage',4),ms('tick interval',250),ms('cooldown',300)],'vented-through'),
  link('ground-wire','Ground Wire',['fieldworks','arc'],5,[post,power,producer('arc','shock')],
    'Shock two different foes within 165 u of the same post to snap a 300×72 wire between them (80 endpoints / 95 lane + 0.6 s shock).',
    [u('trigger radius',165),u('length',300),u('width',72),dmg('endpoint damage',80),dmg('lane damage',95),n('other targets',2),ms('shock',600)],'closed-wire'),
  link('lockjaw','Lockjaw',['fieldworks','logistics'],6,[post,power,{kind:'card',id:'gravity-anchor'}],
    'Pull foes into the core with the same placement’s Gravity Anchor to arrest and stagger them.',
    [u('core radius',50),n('targets',2),dmg('damage',30),ms('stagger',800)],'caught-at-post'),
  link('crossbeam','Crossbeam',['gunnery','fieldworks'],5,[sight,post,power],
    'Shoot past the post into a sight mark. The post strikes the nearest flanking foe.',
    [u('shot clearance',32),u('reach',150),angle('minimum angle',45),dmg('damage',38),ms('stagger',550)],'struck-flanker'),
  link('towline','Towline',['flight-deck','fieldworks'],5,[pad,post,power],
    'Dash toward the post, then step back onto the same pad to pull foes in the strip toward the post.',
    [u('landing radius',65),u('minimum pad distance',80),u('length',260),u('width',80),n('targets',3),speed(300),ms('pull',250),ms('stagger',400)],'pulled-to-post'),
] as const;
export const STATION_LINKS = [...GUNNERY_LINKS, ...FLIGHT_DECK_LINKS, ...FIELDWORKS_LINKS] as const;
const STATION_TOOLS = [SPOTTER_SIGHT, RETURN_PAD, SURVEY_POST] as const;
export const STATIONS = {
  gunnery: { ...GUNNERY, tool: SPOTTER_SIGHT.id, live: true },
  'flight-deck': { id: 'flight-deck', name: 'Flight Deck', color: '#b5ada4', minimumDepth: 2, tool: 'return-pad', live: true },
  fieldworks: { id: 'fieldworks', name: 'Fieldworks', color: '#9eafa5', minimumDepth: 2, tool: 'survey-post', live: true },
} as const satisfies Record<StationId, {
  id: StationId; name: string; color: string; minimumDepth: number; tool: StationToolId; live: boolean;
}>;

// Editions 1 and 2 have identical station membership, but different Gunnery link pools.
// Editions 3 and 4 reserve either independent launch order; 5 has both stations.
// Edition 8 deals edition 7's cards and adds one named follow-up for a recipe the player has started.
// Edition 9 deals the same cards and offers a station tool however late it is, because both tools work on their own;
// only the recipe promise stops when too few Caches are left.
// Edition 10 deals the same cards as 9. The game, not the player, deals the next Cache (see `dealSignal`), and no hazard
// wager rides on it; a signal recorded under an earlier edition keeps the rules it was issued under.
// Edition 11 deals the same cards as 10 and changes only how the game weighs the next Cache: a Division the build holds
// nothing from is dealt sooner, so runs meet more Divisions (see `dealSignal`). A run keeps the edition of its last Cache.
// Edition 12 opens Fieldworks and two Thermal links, Firebreak and Kiln Door. It weighs the next Cache as 11 does.
// Edition 13 is edition 12 with one dealing change: a station Cache holds a Division card beside the station card.
// Edition 14 changes rarity only. Continue must reproduce the rolls of the saved dealer.
// Edition 15 reserves a flex slot for a legendary. Keep earlier spreads reproducible.
// Edition 16 trades automatic weapon upgrades for individual Cache cards.
export const WEAPON_CARD_EDITION = 16;
// Edition 17 makes the Gravity shotgun a rare find. Older runs replay their original offers.
export const RARE_GRAVITY_EDITION = 17;
// Edition 18 overhauls draft pacing, rarity odds, Gravity odds and activates 5 more station links.
export const REBALANCE_EDITION = 18;
export const ACTION_EDITION = 19;
const DEALER_EDITIONS = [10, 11, 12, 13, 14, 15, WEAPON_CARD_EDITION, RARE_GRAVITY_EDITION, REBALANCE_EDITION, ACTION_EDITION] as const;
export type DealerEdition = typeof DEALER_EDITIONS[number];
export const isDealerEdition = (value: unknown): value is DealerEdition => DEALER_EDITIONS.some(edition => value === edition);
export type StationEdition = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | DealerEdition;
export const isStationEdition = (value: unknown): value is StationEdition =>
  value === 1 || value === 2 || value === 3 || value === 4 || value === 5 || value === 6 || value === 7 || value === 8 || value === 9 || isDealerEdition(value);
const EDITION_STATIONS = {
  1: ['gunnery'], 2: ['gunnery'], 3: ['gunnery', 'flight-deck'],
  4: ['gunnery', 'fieldworks'], 5: STATION_IDS, 6: ['gunnery'], 7: ['gunnery','flight-deck'], 8: ['gunnery','flight-deck'],
  9: ['gunnery','flight-deck'], 10: ['gunnery','flight-deck'], 11: ['gunnery','flight-deck'], 12: STATION_IDS, 13: STATION_IDS, 14: STATION_IDS, 15: STATION_IDS, 16: STATION_IDS, 17: STATION_IDS, 18: STATION_IDS, 19: STATION_IDS,
} as const satisfies Record<StationEdition, readonly StationId[]>;
export const stationsInEdition = (edition: StationEdition): readonly StationId[] => EDITION_STATIONS[edition];
export const stationSource = (id: StationId) => ({ short: STATIONS[id].name, color: STATIONS[id].color });
export const stationForLink = (link: StationLinkDefinition): StationId => {
  // For a station pair, the newer station owns the card.
  const source = isStationId(link.sources[1]) ? link.sources[1] : link.sources[0];
  if (!isStationId(source)) throw new Error('Station link has no issuing station');
  return source;
};
/** From edition 12 a Cache issues only the station links that have a runtime: every Gunnery link and these three. Edition 18 adds five more. */
const EDITION_12_PAIRS: readonly StationLinkId[] = ['cold-crossing', 'firebreak', 'kiln-door'];
const EDITION_18_PAIRS: readonly StationLinkId[] = [...EDITION_12_PAIRS, 'rebound', 'loop-current', 'pile-driver', 'cold-storage', 'ground-wire'];
export function stationLinks(edition: StationEdition): readonly StationLinkDefinition[] {
  if (edition === 1) return [ICE_STITCH];
  if (edition >= REBALANCE_EDITION) return STATION_LINKS.filter(link => GUNNERY_LINKS.some(gunnery => gunnery.id === link.id) || EDITION_18_PAIRS.includes(link.id));
  if (edition >= 12) return STATION_LINKS.filter(link => GUNNERY_LINKS.some(gunnery => gunnery.id === link.id) || EDITION_12_PAIRS.includes(link.id));
  const stations = stationsInEdition(edition);
  return STATION_LINKS.filter(link => {
    if (edition >= 7 && stationForLink(link) === 'flight-deck' && link.id !== 'cold-crossing') return false;
    return link.sources.every(source => !isStationId(source) || stations.includes(source));
  });
}

export function stationCard(id: string):
  | { kind: 'station-tool'; definition: StationToolDefinition }
  | { kind: 'station-link'; definition: StationLinkDefinition }
  | undefined {
  const stationTool = STATION_TOOLS.find(tool => tool.id === id);
  if (stationTool) return { kind: 'station-tool', definition: stationTool };
  const definition = STATION_LINKS.find(link => link.id === id);
  return definition && { kind: 'station-link', definition };
}

/**
 * Whether a card has a native settlement in this catalog (the current one unless named). Editions 3 to 5 could reserve or
 * award cards that never fire. Those stay readable in old saves as earned history, but no Cache of their edition issues
 * them again.
 */
export function isPayableStationCard(id: string, edition: StationEdition = STATION_CATALOG_EDITION): boolean {
  const card = stationCard(id);
  if (card?.kind === 'station-tool') return STATIONS[card.definition.source].live && stationsInEdition(edition).includes(card.definition.source);
  return stationLinks(edition).some(link => link.id === id);
}
/** The catalog a signal's Cache issues from: a signal recorded before edition 12 keeps edition 11's, so it never gains a card. */
export const issuingEdition = (signal?: StationEdition): StationEdition =>
  signal === undefined || signal >= 12 ? STATION_CATALOG_EDITION : LAST_UNSTAMPED_EDITION;
/** Cards that could not fire in editions 3 to 5 and do now. A save may still list one among its retired cards. */
export const isRevivedStationCard = (id: string): boolean => id === SURVEY_POST.id || id === 'firebreak' || id === 'kiln-door';

/**
 * A follow-up is the one named chance a signal gives toward a recipe the player has started: its `tool` (pinned
 * recipes only), the Cache that supplies its missing `part`, or the `link` itself. A run records each as it is
 * shown, taken or not, under `<link>:<stage>` with the sector it was offered for.
 */
export const FOLLOW_UP_STAGES = ['tool', 'part', 'link'] as const;
export type FollowUpStage = typeof FOLLOW_UP_STAGES[number];
export type FollowUpLedger = Readonly<Record<string, number>>;
export const followUpKey = (link: StationLinkId, stage: FollowUpStage): string => `${link}:${stage}`;
export function parseFollowUpKey(key: string, edition: StationEdition = STATION_CATALOG_EDITION) {
  const [id, stage, extra] = key.split(':');
  const link = stationLinks(edition).find(link => link.id === id);
  const known = FOLLOW_UP_STAGES.find(known => known === stage);
  return link && known && extra === undefined ? { link, stage: known } : undefined;
}
/** The side of a link that is not a station: the Cache that supplies its other half. */
export const linkPartner = (link: StationLinkDefinition): DivisionId | undefined =>
  link.sources.find((source): source is DivisionId => !isStationId(source));

export function iceStitchOutcome(chilled: number, recipients = chilled): string {
  return chilled ? `Iced ${chilled} behind shot` : `Hit ${recipients} behind shot`;
}

export type StationCardId = StationToolId | StationLinkId;
export const STATION_CATALOG_EDITION: StationEdition = STATIONS['flight-deck'].live
  ? STATIONS.fieldworks.live ? ACTION_EDITION : 11
  : STATIONS.fieldworks.live ? 4 : 6;
/** The newest edition a run can hold without a `dealerEdition` stamp: every run created since edition 12 carries one. */
export const LAST_UNSTAMPED_EDITION = 11;
export const STATION_CARD_IDS = Object.freeze([...STATION_TOOLS.map(tool => tool.id), ...STATION_LINKS.map(link => link.id)]);
export const STATION_EDITION_1_IDS = Object.freeze([SPOTTER_SIGHT.id, ICE_STITCH.id] as const);

export function isStationCardId(id: unknown): id is StationCardId {
  return typeof id === 'string' && stationCard(id) !== undefined;
}

export const CRYOGENICS_CHILL_PRODUCERS = [
  'weapon-rime', 'weapon-sleet', 'weapon-hail', 'weapon-prism',
  'cryogenic', 'cryo-nova', 'glacier', 'whiteout', 'frost-trail', 'ice-road', 'ice-lance', 'shard-harvest', 'glacial-wake',
] as const;
export type CryoChillProducer = typeof CRYOGENICS_CHILL_PRODUCERS[number];
export function isCryoChillProducer(id: unknown): id is CryoChillProducer {
  return CRYOGENICS_CHILL_PRODUCERS.some(producer => id === producer);
}

export function isStationLinkId(id: string): id is StationLinkId {
  return STATION_LINKS.some(link => link.id === id);
}

export const STATION_LINK_TUNING = Object.fromEntries(STATION_LINKS.map(link =>
  [link.id, Object.fromEntries(link.stats.map(stat => [stat.key, stat.value]))]));
