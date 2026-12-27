import { isRecall, type Launch, type StarterGroup } from './launch';
import { LEGEND_IDS, LEGENDS, isLegend } from './legends';
import { WEAPON_CARDS, isWeaponCard, weaponCacheAt } from './weaponCards';
import { ACTION_EDITION, RARE_GRAVITY_EDITION, REBALANCE_EDITION, WEAPON_CARD_EDITION, isPayableStationCard, issuingEdition, isStationId, isStationLinkId, stationsInEdition, STATION_CATALOG_EDITION, STATION_LINKS, STATIONS, stationCard, stationForLink, stationLinks, linkPartner, followUpKey, parseFollowUpKey, type StationEdition, type DealerEdition, type StationCardId, type StationId, type StationLinkId, type FollowUpStage, type FollowUpLedger } from './stations';
/**
 * Division Protocol draft engine: what a Cache, Logistics drop or Overclock Module offers.
 *
 * Pure and seeded. The same (seed, build, context) always yields the same three cards, so a reload
 * or a reroll replay can never change an offer. Design rules, in priority order:
 *  1. Fill the kit first — a Core for an empty slot leads the Cache while slots are empty.
 *  2. Surface the chase — an eligible Cross-link or Singular appears most of the time.
 *  3. Keep choices real — normally two Cores at most, always at most one replacement.
 *  4. Rarity is rolled per card and scales its numbers; bad luck raises the odds (pity).
 */
import type { AbilityId, RigId } from '../abilities/contract';
import { ABILITY_CATALOG, ABILITY_SLOTS, RIG_CATALOG } from '../abilities/catalog';
import { conflictingAugment, TRANSFORMATIVE_AUGMENT_IDS, TRANSFORMATIVE_AUGMENT_PAIRS, type AugmentId } from '../abilities/augmentCatalog';
import { MUTATION_CATALOG } from './mutationCatalog';
import { ABILITY_STATS, isScalableAbility } from '../abilities/abilityStats';
import { BOON_STATS, isScalableBoon, scaleStat } from './boonStats';
import {AMPLIFIER_IDS,HANDLING_IDS,isAmplifierId,isHandlingId,isSupportFormId,isHandlingForm,withHandling,withoutHandling,projectHandlingStats,type ModuleDecision,type ModuleHandling} from './handlingVariants';
import { addMutation, isValidBuildState } from './builds';
import {
  stationStock, stationToolReady, rotateStationLinks, readyStationLinks, stationLinkChecklist, BOON_META, CORE_DIVISION_IDS, DIVISIONS, LIVE_BOON_IDS, MAX_LEVEL, CROSSLINK_MIN_DEPTH, crosslinkMinDepth, RESONANCE_THRESHOLD, SLOT_NAMES,
  abilityInert, abilityKey, abilityOfKey, boonMeta, divisionCount, resonant, equippedAbilities, isNeutralAbility, isTransformativeAugment,
  canApply, HAZARD_MIN_DEPTH, coreCount, SINGULAR_IDS, SINGULAR_CORES, SINGULAR_THRESHOLD, kitOf, ownedWeaponCore, ownsCore, potencyOfRank, rankOf, requirementsMet, unmetRequirement, WEAPON_CORES, withRank,
  type BoonClass, type BoonSlot, type CoreDivisionId, type DivisionId, type RewardSourceId,
} from './divisions';
import type { BuildState, HazardKind, MutationId, RarityTier } from './types';

export type DraftOffer = Readonly<{
  /** Stable id for DOM hooks and claims: a MutationId, `ability:<id>` or `overclock:<key>`. */
  key: string;
  kind: 'boon' | 'ability' | 'overclock' | 'station';
  station?: StationCardId;
  class: BoonClass | 'overclock';
  division: DivisionId;
  /** Cross-links: the second Division. */
  partner?: DivisionId;
  slot: BoonSlot | 'passive';
  /** Rolled rarity. Capstones and unscalable boons are always 0. Overclock offers carry the boon's current tier. */
  tier: RarityTier;
  /** This spread was generated after the Support handling cutover. */
  supportForms?: true;
  plainModule?: true;
  /** This card was inserted as the last fallback of the late move hold. */
  handlingHold?: true;
  mutation?: MutationId;
  ability?: AbilityId;
  /** Key of the owned Core this offer swaps out. */
  replaces?: string;
  /** Overclock: the key being levelled and the level it reaches. */
  target?: string;
  level?: number;
}>;
type OfferBase = Omit<DraftOffer, 'tier'>;
type Candidate = { offer: OfferBase; weight: number };

export type RewardCatalog = 'current' | 'historical';

export type CacheContext = Readonly<{
  seed: number;
  /** Original draw seed, shared by every reroll of this Cache. */
  cacheSeed?: number;
  depth: number;
  /** Equipped at the saved room boundary, stable through rerolls and Continue. */
  weapon?: import('../combat/types').WeaponId;
  stationEdition?: StationEdition;
  recipePin?: import('./stations').StationLinkId;
  stationKey?: StationCardId;
  /** The signal promised the card that supplies this link's missing part. */
  part?: import('./stations').StationLinkId;
  source: RewardSourceId;
  /** Pity counter from RunState.luck. */
  luck?: number;
  /** Rarity follows the run's dealer even when the room has no station signal. */
  dealerEdition?: DealerEdition;
  /** Keys shown by earlier rolls of this draft; rerolls prefer unseen cards. */
  exclude?: readonly string[];
  catalog?: RewardCatalog;
  /** Guardian Cache after an elite room: the best card is at least Prototype and a capstone always shows when eligible. */
  elite?: boolean;
  /** A second Cache in one reward, which only older saves still hold. After a late Core swap it leads with an augment for the new Core. */
  bonus?: boolean;
  reward?: HazardKind;
  /** Replay the pre-hold spread only to recover an already selected card from an older checkpoint. */
  legacyLateSpread?: boolean;
  handlingLateSpread?: boolean;
  /** Phase-two revision of the handling late-spread rule. */
  moduleLateSpread?: boolean;
  supportForms?: boolean;
  broodCatalog?: RewardCatalog;
}>;

/** Tunable draft weights and odds. Change numbers here, then re-measure with `npm run playtest:sim`. */
export const DRAFT_TUNING = Object.freeze({
  /** Hazard signal: enemies in that room hit this much harder; its Cache's scalable cards arrive this many tiers higher. */
  hazard: Object.freeze({minDepth:HAZARD_MIN_DEPTH,incomingDamage:1.35,rechargeRate:.6,enemyHealth:1.3,enemySpeed:1.25,lockMs:30000,swiftHeal:30,weaponDamage:.55,misfireCredits:90,tierBonus:1}),
  emptyCore: 9, emptyWeaponCore: 6, neutralDashCore: 5, replaceCore: 1.1,
  amplifier: 4, advancedAmplifierBase: 2.2, advancedAmplifierPerDepth: 0.22,
  augment: 4.5, transformativeAugment: 6, support: 4, crosslink: 8, singular: 7,
  /** Chance that an eligible capstone leads a Division Cache, and the first depth it can appear at. Guardian Caches always show one. */
  crosslinkChance: 0.42, crosslinkMinDepth: CROSSLINK_MIN_DEPTH, singularChance: 0.3, singularMinDepth: 8,
  /** Chance for Gravity to join the pool before weapon and Division preferences apply (Edition 18+). */
  gravityPoolChance: 0.25,
  maxCoresPerCache: 2, overclockMinDepth: 4,
  /** From this depth a finished kit is offered augments for the buttons it has, so it can still learn a new one. */
  refitMinDepth: 10,
  /** From the refit depth, the chance that an ordinary Division Cache holds its last card for an augment of an equipped ability that has none. */
  lateAugmentChance: 0.6,
  /** From this depth (sector 14) every Cache prefers a card that changes play or a Module that levels one. */
  lateMoveMinDepth: 13,
  /** A Division signal promises at least this many cards from that Division. */
  signalMinCards: 2,
  /** One roll per scalable card (Edition 18+; Editions 14–17 use LEGACY_RARITY_14). */
  experimental: 0.015, experimentalPerDepth: 0.0004, experimentalPerLuck: 0.001,
  prototype: 0.05, prototypePerDepth: 0.0036, prototypePerLuck: 0.014,
  enhanced: 0.28, enhancedPerDepth: 0.024, enhancedPerLuck: 0.04,
  maxLuck: 8,
  signalDivision: 10, signalOwnedCore: 5, signalPerEmptyCore: 2, signalCapstone: 4, signalLogistics: 5, signalOverclock: 7,
  /**
   * The dealt Cache (station edition 10): the game picks the next Cache by weight. A Division with something to offer always
   * has `dealFloor`; each card the build holds from it adds `dealPerHeld` (at most `dealHeldCap` cards), so builds deepen
   * while new Divisions still turn up. `dealLiaison` and `dealSupplier` keep the Liaison's and Flashfire's promises.
   * `dealStation` is the one weight all stations share, as the old station slot did.
   */
  dealFloor: 7, dealPerHeld: 4, dealHeldCap: 5, dealLiaison: 14, dealSupplier: 30, dealStation: 22, dealLogistics: 3, dealOverclock: 4,
  /**
   * Station edition 11: a Division the build holds no card from and owns no Core of weighs `dealFresh` more, and while the
   * build holds fewer than `dealVarietyTarget` Divisions each such Division weighs `dealVariety` more still, from sector
   * `dealVarietyDepth + 1`. The Cores that fill the kit come first, and a full kit has no card to offer a Division it does
   * not hold until `refitMinDepth`, so the variety has to be dealt while a slot is open: the opening Caches meet new Divisions
   * and, once the build holds the target, the weights above deepen it as before. `dealShallow` re-deals a Division held by a
   * single card (usually the starting Core) from sector `dealShallowDepth + 1` to `dealShallowMaxDepth + 1`, and `dealFocus`
   * then concentrates the later Caches on the Division held most (`dealFocusDepth` and `dealFocusMin` set when). `dealSingular`
   * finishes a Singular: from sector `dealSingularDepth + 1` a Division holding at least `dealSingularMinHeld` cards, owning no
   * Singular and within `dealSingularGap` cards of the Singular's requirement weighs that much more, and `dealSingularBase` of it
   * also scales the shared slots so the stations, Logistics and Overclock keep the Caches they had.
   */
  dealFresh: 20, dealVariety: 100000, dealVarietyTarget: 2, dealVarietyDepth: 1, dealShallow: 80, dealShallowDepth: 2, dealShallowMaxDepth: 5, dealFocus: 180, dealFocusDepth: 4, dealFocusMin: 2, dealSecondResonance: 110,
  dealSingular: 160, dealSingularBase: 0.75, dealSingularDepth: 5, dealSingularMinHeld: 4, dealSingularGap: 1,
  /** Edition 11: the shared slots as a share of the Divisions' own weight (edition 10 used the flat dealStation, dealLogistics and dealOverclock). */
  dealStationShare: 0.33, dealLogisticsShare: 0.045, dealOverclockShare: 0.09, dealCoreFloor: 30,
  /**
   * Station edition 12: a build that already holds every part of a station link but its tool is dealt that tool sooner. Until the
   * run holds a link the station slot weighs `dealRecipe` times as much, and inside it the opening tool weighs `dealRecipeTool`.
   */
  dealRecipe: 3, dealRecipeTool: 6,
  overclockCore: 3, overclockOther: 2,
});

// ── Seeded helpers ───────────────────────────────────────────────────────────

const uint = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffffff;
function rng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let x = Math.imul(state ^ (state >>> 15), 1 | state);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
function mix(seed: number, salt: number): number {
  let hash = (seed ^ salt) >>> 0;
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b) >>> 0;
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35) >>> 0;
  return (hash ^ (hash >>> 16)) >>> 0;
}
function weighted<T extends { weight: number }>(items: readonly T[], random: () => number): T | undefined {
  let total = 0;
  for (const item of items) total += item.weight;
  if (!items.length || total <= 0) return items[0];
  let roll = random() * total, index = 0;
  for (; index < items.length - 1 && roll >= items[index].weight; index += 1) roll -= items[index].weight;
  return items[index];
}

// ── Candidates ───────────────────────────────────────────────────────────────

const boonOffer = (id: MutationId): OfferBase => {
  const meta = BOON_META[id] ?? boonMeta(id);
  return { key: id, kind: 'boon', class: meta.class, division: meta.division, ...(meta.partner ? { partner: meta.partner } : {}), slot: meta.slot, mutation: id };
};
export const abilityOffer = (id: AbilityId): OfferBase => {
  const definition = ABILITY_CATALOG[id];
  return { key: abilityKey(id), kind: 'ability', class: 'core', division: definition.rig, slot: definition.slot, ability: id };
};

function boonWeight(id: MutationId, depth: number): number {
  const tuning = DRAFT_TUNING, meta = BOON_META[id]!;
  switch (meta.class) {
    case 'crosslink': return tuning.crosslink;
    case 'singular': return tuning.singular;
    case 'augment': return isTransformativeAugment(id) ? tuning.transformativeAugment : tuning.augment;
    case 'support': return tuning.support;
    default: return MUTATION_CATALOG[id].rarity === 'rare' ? tuning.advancedAmplifierBase + Math.max(0, Math.min(12, depth)) * tuning.advancedAmplifierPerDepth : tuning.amplifier;
  }
}
function available(build: BuildState, id: MutationId): boolean {
  if (build.mutations.includes(id)) return false;
  const rival = conflictingAugment(id);
  return !(rival && build.mutations.includes(rival)) && requirementsMet(id, build);
}

/** Check surviving boons against the completed replacement, without counting themselves. */
export function swapBreaks(build: BuildState, next: BuildState): readonly (MutationId | StationCardId)[] {
  const without = (state: BuildState, id: MutationId): BuildState => withoutHandling({ ...state, mutations: state.mutations.filter((held) => held !== id) }, id);
  const broken: (MutationId | StationCardId)[] = build.mutations.filter((id) => next.mutations.includes(id) && !unmetRequirement(id, without(build, id)) && !!unmetRequirement(id, without(next, id)));
  for(const link of STATION_LINKS) if(build.stationCards?.includes(link.id) &&
    stationLinkChecklist(link.id,next,Infinity).some(row=>!row.met))broken.push(link.id);
  return broken;
}

function installAbility(build: BuildState, ability: AbilityId): BuildState {
  const kit = kitOf(build), slot = ABILITY_CATALOG[ability].slot, held = kit[slot];
  const { rig: _legacyRig, ...rest } = build;
  const next = { ...rest, kit: Object.freeze({ ...kit, [slot]: ability }) };
  return held ? withRank(next, abilityKey(held), undefined) : next;
}

function replaceWeapon(build: BuildState, held: string, weapon: MutationId): BuildState {
  return withRank(withoutHandling({ ...build, mutations: [...build.mutations.filter((id) => id !== held), weapon] }, held), held, undefined);
}

const trulyEmpty = (build: BuildState, offer: OfferBase): boolean => offer.class === 'core' &&
  (offer.ability ? !kitOf(build)[ABILITY_CATALOG[offer.ability].slot] : !ownedWeaponCore(build));
const hasEmptySlot = (build: BuildState): boolean => !ownedWeaponCore(build) || ABILITY_SLOTS.some((slot) => !kitOf(build)[slot]);
const coreCountIn = (picked: readonly OfferBase[]): number => picked.filter((offer) => offer.class === 'core').length;

/** Cores this Division can still place: empty slots first, then swaps for Cores nothing depends on. */
function coreCandidates(build: BuildState, division: CoreDivisionId): Candidate[] {
  const tuning = DRAFT_TUNING, kit = kitOf(build), out: Candidate[] = [];
  const weapon = DIVISIONS[division].weaponCore!;
  if (available(build, weapon)) {
    const held = ownedWeaponCore(build);
    if (!held) out.push({ offer: boonOffer(weapon), weight: tuning.emptyWeaponCore });
    else if (!swapBreaks(build, replaceWeapon(build, held, weapon)).length) out.push({ offer: { ...boonOffer(weapon), replaces: held }, weight: tuning.replaceCore });
  }
  for (const slot of ABILITY_SLOTS) {
    const ability = RIG_CATALOG[division].abilities[slot], held = kit[slot];
    if (held === ability) continue;
    const next = installAbility(build, ability);
    // Legacy builds are allowed to carry combinations that cannot move into an explicit kit.
    if (!build.kit && !isValidBuildState(next)) continue;
    if (!held) out.push({ offer: abilityOffer(ability), weight: tuning.emptyCore });
    else if (isNeutralAbility(held)) out.push({ offer: abilityOffer(ability), weight: tuning.neutralDashCore });
    else if (!swapBreaks(build, next).length) out.push({ offer: { ...abilityOffer(ability), replaces: abilityKey(held) }, weight: tuning.replaceCore });
  }
  return out;
}
/** Amplifiers, augments and capstones of this Division the build qualifies for. */
function boonCandidates(build: BuildState, division: DivisionId, depth: number, catalog: RewardCatalog = 'current'): Candidate[] {
  return LIVE_BOON_IDS
    .filter((id) => {
      const meta = BOON_META[id]!;
      if (isLegend(id) || isWeaponCard(id) || (catalog === 'historical' && meta.logisticsFollowup) || meta.class === 'core' || (meta.division !== division && meta.partner !== division)) return false;
      if ((meta.class === 'crosslink' && depth < crosslinkMinDepth(meta)) || (meta.class === 'singular' && depth < DRAFT_TUNING.singularMinDepth)) return false;
      return available(build, id) && !STATION_LINKS.some(link=>build.stationCards?.includes(link.id) &&
        stationLinkChecklist(link.id,{...build,mutations:[...build.mutations,id]},Infinity).some(row=>!row.met));
    })
    .map((id) => ({ offer: boonOffer(id), weight: boonWeight(id, depth) }));
}
const isCapstone = (offer: Pick<OfferBase, 'class'>): boolean => offer.class === 'crosslink' || offer.class === 'singular';
/** True when rarity changes this card's numbers. The reward screen shows a rarity only on such cards. */
export const scalable = (offer: Pick<OfferBase, 'class' | 'ability' | 'mutation'>): boolean => !isCapstone(offer) && (offer.ability ? isScalableAbility(offer.ability) : !!offer.mutation && isScalableBoon(offer.mutation));

/** True when the next Overclock level changes at least one number the game reads: a stat already at its cap gains nothing. */
function levelGains(build: BuildState, key: string): boolean {
  const rank = rankOf(build, key);
  if (rank.level >= MAX_LEVEL) return false;
  const ability = abilityOfKey(key), stats = ability ? ABILITY_STATS[ability] : BOON_STATS[key as MutationId] ?? [];
  const now = potencyOfRank(rank), next = potencyOfRank({ tier: rank.tier, level: rank.level + 1 });
  return stats.some((entry) => scaleStat(entry, next) !== scaleStat(entry, now));
}
/** Owned boons and abilities an Overclock Module can still level, each with a real gain from the next level. */
export function levelableKeys(build: BuildState): readonly string[] {
  const keys: string[] = [];
  for (const ability of equippedAbilities(build)) if (!abilityInert(build, ability) && isScalableAbility(ability) && levelGains(build, abilityKey(ability))) keys.push(abilityKey(ability));
  for (const id of LIVE_BOON_IDS) {
    if (!build.mutations.includes(id)) continue;
    const meta = boonMeta(id);
    if (meta.class !== 'crosslink' && meta.class !== 'singular' && !MUTATION_CATALOG[id].retired && isScalableBoon(id) && levelGains(build, id)) keys.push(id);
  }
  return keys;
}

// ── Drafting ─────────────────────────────────────────────────────────────────

function drawer(random: () => number, exclude: readonly string[], picked: OfferBase[]) {
  /** Weighted pick without replacement; rerolls prefer cards not shown before. */
  return (candidates: readonly Candidate[]): boolean => {
    const open = candidates.filter((candidate) => !picked.some((offer) => offer.key === candidate.offer.key));
    const fresh = open.filter((candidate) => !exclude.includes(candidate.offer.key));
    const chosen = weighted(fresh.length ? fresh : open, random);
    if (chosen) picked.push(chosen.offer);
    return !!chosen;
  };
}

/** Logistics cards that change what a button does: Crash Landing, Blitz Reset and Gravity Anchor. */
const LATE_MOVES: readonly MutationId[] = ['impact-thruster', 'blitz-reset', 'gravity-anchor'];
/** The historical move classifier, before handling forms and Module decisions. */
export const changesPlay = (offer: OfferBase): boolean => offer.kind !== 'overclock' && (offer.class === 'core' || offer.class === 'augment' ||
  isCapstone(offer) || LATE_MOVES.includes(offer.mutation!));

export function isNewAmplifier(offer: Pick<DraftOffer, 'kind'|'mutation'>, build: BuildState) {
  const id = offer.kind === 'boon' ? offer.mutation : undefined;
  return id && isAmplifierId(id) && !build.mutations.includes(id) ? id : undefined;
}

export function isNewHandling(offer: Pick<DraftOffer, 'kind'|'mutation'|'supportForms'>, build: BuildState, supportForms = !!offer.supportForms) {
  const id = offer.kind === 'boon' ? offer.mutation : undefined;
  return id && isHandlingId(id) && (supportForms || isAmplifierId(id)) && !build.mutations.includes(id) ? id : undefined;
}

export function moduleHandlingFor(build: BuildState, offer: Pick<DraftOffer, 'kind'|'target'|'division'|'supportForms'|'plainModule'>, depth: number, supportForms = !!offer.supportForms): ModuleHandling | null {
  if (offer.kind !== 'overclock' || !offer.target || offer.plainModule) return null;
  const usable = supportForms ? isHandlingId : isAmplifierId;
  const owned = build.mutations.filter(usable).filter(id=>!STATION_LINKS.some(link=>build.stationCards?.includes(link.id)&&link.requiresAll.some(req=>req.kind==='form'&&req.id===id)));
  const target = usable(offer.target) && owned.includes(offer.target) ? offer.target : undefined;
  const held = target ?? owned.filter(id => BOON_META[id]?.division === offer.division).at(-1) ?? owned.at(-1);
  if (held) {
    const current = build.handlingVariants?.[held] ?? null;
    const levelsAmplifier = held === offer.target;
    const rank = rankOf(build, held);
    const next = projectHandlingStats(held, current ?? 'a', potencyOfRank({...rank, level: rank.level + 1}));
    const now = projectHandlingStats(held, current ?? 'a', potencyOfRank(rank));
    const canKeep = levelsAmplifier && current
      ? rank.level < MAX_LEVEL && now.some(({value}, i) => value !== next[i].value)
      : levelGains(build, offer.target);
    return { amplifier: held, kind: 'refit', current, levelsAmplifier, canKeep };
  }
  const legal = new Set((supportForms ? [...CORE_DIVISION_IDS, 'logistics'] as const : CORE_DIVISION_IDS).flatMap(division => boonCandidates(build, division, depth).map(({offer}) => offer.mutation)));
  const candidates = supportForms ? HANDLING_IDS : AMPLIFIER_IDS;
  const amplifier = candidates.find(id => BOON_META[id]?.division === offer.division && legal.has(id)) ??
    candidates.find(id => legal.has(id));
  return amplifier ? { amplifier, kind: 'exchange', current: null, levelsAmplifier: false } : null;
}

export function acceptsOfferDecision(build: BuildState, offer: DraftOffer, depth: number, decision?: ModuleDecision): boolean {
  if (isNewHandling(offer, build)) return isHandlingForm(decision);
  const module = moduleHandlingFor(build, offer, depth);
  if (!module) return decision === undefined;
  return isHandlingForm(decision) ? module.kind === 'exchange' || decision !== module.current || !!module.canKeep
    : module.kind === 'exchange' ? decision === 'level' : module.current === null && !!module.canKeep && decision === 'original';
}

/** Project a pending choice. Without a decision, preview a Module's ordinary level. */
export function applyOfferDecision(build: BuildState, offer: DraftOffer, depth: number, decision?: ModuleDecision): BuildState {
  const module = moduleHandlingFor(build, offer, depth);
  if (module?.kind === 'exchange' && isHandlingForm(decision))
    return withHandling(applyOffer(build, {...boonOffer(module.amplifier), tier: 0}), module.amplifier, decision);
  const picked = applyOffer(build, offer), amplifier = module?.amplifier ?? isNewHandling(offer, build);
  return amplifier && isHandlingForm(decision) ? withHandling(picked, amplifier, decision) : picked;
}

const levelsPlay = (offer: OfferBase): boolean => offer.kind === 'overclock' &&
  (!!offer.ability || changesPlay(boonOffer(offer.target as MutationId)));

/** Fills `picked` from this Division. Returns the key of a refit's promised augment, which must stay the first card. */
function stationOfferBase(key: StationCardId): OfferBase {
  const card = stationCard(key);
  const partner = card?.kind === 'station-link' ? card.definition.sources[1] : 'logistics';
  return { key, kind: 'station', station: key, class: card?.kind === 'station-link' ? 'crosslink' : 'support',
    division: isStationId(partner) ? 'logistics' : partner, slot: 'passive' };
}

export function stationOffer(key: StationCardId): DraftOffer {
  return {...stationOfferBase(key),tier:0};
}

/** The partner dealer has at most one station-link candidate in its capstone slot. */
export function partnerStationLink(build: BuildState, context: Pick<CacheContext, 'source'|'depth'|'stationEdition'|'elite'|'bonus'|'reward'|'catalog'|'recipePin'>) {
  const {source, depth, stationEdition, elite, bonus, reward, catalog, recipePin} = context;
  if (!stationEdition || elite || bonus || reward || isStationId(source) || source === 'overclock') return;
  const link = rotateStationLinks(readyStationLinks(build, depth, stationEdition).filter(link => link.sources[1] === source), depth, stationEdition, recipePin);
  if (source === 'logistics' && (stationEdition === 1 ||
      (stationEdition < 6 || link?.id !== recipePin && depth % 2 !== 0) &&
      boonCandidates(build, source, depth, catalog).some(({offer}) => isCapstone(offer)))) return;
  return link;
}

/** Cards competing for the destination Division's capstone slot, before the seeded roll. */
export function divisionSignalCapstones(build: BuildState, source: DivisionId, depth: number, elite: boolean, pinnedPartner = false) {
  const pool = boonCandidates(build, source, depth, 'current').map(({offer})=>offer);
  const singulars = pool.filter(offer=>offer.class==='singular').flatMap(offer=>offer.mutation?[offer.mutation]:[]);
  const links = pinnedPartner || (elite && singulars.length) ? [] : pool.filter(offer=>offer.class==='crosslink').flatMap(offer=>offer.mutation?[offer.mutation]:[]);
  return {singulars,links};
}

function draftDivision(build: BuildState, division: CoreDivisionId, context: CacheContext, random: () => number, picked: OfferBase[]): string | undefined {
  const tuning = DRAFT_TUNING, take = drawer(random, context.exclude ?? [], picked);
  const pool = [...coreCandidates(build, division), ...boonCandidates(build, division, context.depth, context.catalog)];
  let lead: string | undefined;
  // Refit: the bonus Cache of a late Core swap leads with an augment for an equipped ability that has none, this Division's first.
  // It is reserved before anything else, so an empty slot cannot take its place.
  if (context.bonus && context.depth >= tuning.refitMinDepth) {
    const unfitted = unfittedAugments(build, context.depth), own = unfitted.filter(({ offer }) => offer.division === division);
    if (take(own.length ? own : unfitted)) lead = picked.at(-1)!.key;
  }
  // A Tactical whose headline needs a status the build cannot apply yet (Flashfire without burn) is shown a card that supplies it.
  const need = !context.bonus && statusSupplier(build) === division ? STARTER_NEEDS[kitOf(build).tactical!] : undefined;
  if (need) take(pool.filter(({ offer }) => !isCapstone(offer) && keepsTools(build, offer) &&
    canApply(applyOffer(build, { ...offer, tier: 0 }), need.status)));
  const emptyCores = pool.filter(({ offer }) => trulyEmpty(build, offer));
  if (emptyCores.length) take(emptyCores);
  // A capstone only ever arrives through this roll, so its odds stay readable: Singular first, then Cross-link.
  const singulars = pool.filter((candidate) => candidate.offer.class === 'singular'), crosslinks = pool.filter((candidate) => candidate.offer.class === 'crosslink');
  const singularRoll = random() < tuning.singularChance, crosslinkRoll = random() < tuning.crosslinkChance;
  const stationLink = crosslinkRoll ? partnerStationLink(build, context) : undefined;
  if (singulars.length && (context.elite || singularRoll)) take(singulars);
  else if (stationLink && (!crosslinks.length || (context.stationEdition ?? 0) >= 6 && stationLink.id === context.recipePin || random() < .5)) picked.push(stationOfferBase(stationLink.id));
  else if (crosslinks.length && (context.elite || crosslinkRoll)) take(crosslinks);
  const allowed = ({ offer }: Candidate): boolean => !isCapstone(offer) &&
    (offer.class !== 'core' || coreCountIn(picked) < tuning.maxCoresPerCache) &&
    (!offer.replaces || !picked.some((card) => card.replaces));
  if (context.elite && !picked.some(scalable)) {
    const premium = (candidates: Candidate[]) => take(candidates.filter((candidate) => allowed(candidate) && scalable(candidate.offer)));
    if (!premium(pool)) premium([
      ...CORE_DIVISION_IDS.flatMap((id) => [...coreCandidates(build, id), ...boonCandidates(build, id, context.depth, context.catalog)]),
      ...boonCandidates(build, 'logistics', context.depth, context.catalog),
    ]);
  }
  // A settled late kit still gets to change a button it owns: after this Division's first two cards, the last one is held
  // for an augment of an equipped ability that has none (this Division's first). Guardian and bonus Caches keep their own rules.
  // From sector 14 the hold is certain, and when no augment is left it falls back to the Logistics cards that change a button
  // (a dash that lands with a blast, a Tactical that refunds a dash, a Power that pulls the pack in), so the late run keeps teaching moves.
  const late = !context.bonus && !context.elite && context.depth >= tuning.refitMinDepth, rolled = late && random() < tuning.lateAugmentChance;
  const certain = late && context.depth >= tuning.lateMoveMinDepth;
  if (rolled || certain) {
    while (picked.length < 2 && take(pool.filter(allowed))) { /* the two cards the signal promised */ }
    // The promise is the best group that still has a card. A lesser card already drawn does not keep it.
    const held = lateHold(build, context.depth, certain), own = held.filter(({ offer }) => offer.division === division);
    if (picked.length < 3 && !picked.some((offer) => held.some((candidate) => candidate.offer.key === offer.key))) take(own.length ? own : held);
  }
  while (picked.length < 3 && take(pool.filter(allowed))) { /* weighted fill under the variety rules */ }
  while (picked.length < 3 && take(emptyCores)) { /* small pool: relax only for real empty slots */ }
  return lead;
}
/** Augments for equipped abilities that carry no augment yet. A weapon infusion alone never qualifies one. */
function unfittedAugments(build: BuildState, depth: number): Candidate[] {
  const fitted = new Set(build.mutations.flatMap((id) => BOON_META[id]?.class === 'augment' ? BOON_META[id]!.needs ?? [] : []));
  const equipped = new Set(equippedAbilities(build).map(abilityKey));
  return CORE_DIVISION_IDS.flatMap((division) => boonCandidates(build, division, depth))
    .filter(({ offer }) => offer.class === 'augment' && !!BOON_META[offer.mutation!]?.needs?.some((key) => equipped.has(key) && !fitted.has(key)));
}
/**
 * The late promise, best group first: a first augment for an equipped ability, then (when `deep`, from sector 14) a second
 * augment for one, which changes the button the player already likes, then a Logistics move.
 */
function lateHold(build: BuildState, depth: number, deep: boolean): Candidate[] {
  const unfitted = unfittedAugments(build, depth).filter(({ offer }) => keepsTools(build, offer));
  if (unfitted.length || !deep) return unfitted;
  const equipped = new Set(equippedAbilities(build).map(abilityKey));
  const second = CORE_DIVISION_IDS.flatMap((id) => boonCandidates(build, id, depth)).filter(({ offer }) =>
    offer.class === 'augment' && keepsTools(build, offer) && !!BOON_META[offer.mutation!]?.needs?.some((key) => equipped.has(key)));
  return second.length ? second : boonCandidates(build, 'logistics', depth).filter(({ offer }) => LATE_MOVES.includes(offer.mutation!));
}
/** Transformative augments the kit can take now, in slot order. `tieSeed` rotates the choices within a slot. */
export function legalTransformativeAugments(build: BuildState, tieSeed?: number): AugmentId[] {
  const kit = kitOf(build);
  const legal = TRANSFORMATIVE_AUGMENT_IDS.filter((id) =>
    !TRANSFORMATIVE_AUGMENT_PAIRS[BOON_META[id]!.division as RigId].some((other) => build.mutations.includes(other)) &&
    requirementsMet(id, build) && (!build.stationCards?.length || isValidBuildState({...build, mutations: [...build.mutations, id]})));
  return (['tactical', 'power', 'dash', 'overdrive'] as const).flatMap((slot) => {
    const choices = legal.filter((id) => kit[slot] && BOON_META[id]?.needs?.includes(abilityKey(kit[slot]!)));
    if (tieSeed === undefined || choices.length < 2) return choices;
    const start = tieSeed % choices.length;
    return [...choices.slice(start), ...choices.slice(0, start)];
  });
}
/** The one boon the last supply stop sells this build: a transformative augment first, else what a late Cache would hold for it. */
export function finalFittingChoice(build: BuildState, seed: number, depth: number): MutationId | undefined {
  const tie = (seed ^ Math.imul(depth, 0x9e3779b9)) >>> 0, fallback = lateHold(build, depth, true);
  return legalTransformativeAugments(build, tie)[0] ?? fallback[tie % Math.max(1, fallback.length)]?.offer.mutation;
}
/** True when the build's newest boon is the fitting that stop sells the build without it, still at Standard level one. */
export function fittedLast(build: BuildState, seed: number, depth: number): boolean {
  const fitted = build.mutations.at(-1);
  if (!fitted || (build.ranks && Object.hasOwn(build.ranks, fitted))) return false;
  const { augmentUpgrades, ...rest } = build, upgrades = augmentUpgrades?.filter((id) => id !== fitted);
  return finalFittingChoice(withoutHandling({ ...rest, mutations: build.mutations.slice(0, -1), ...(upgrades?.length ? { augmentUpgrades: upgrades } : {}) }, fitted), seed, depth) === fitted;
}
export function broodPiece(build: BuildState, division: CoreDivisionId, depth: number, catalog: RewardCatalog = 'current') {
  return boonCandidates(build, division, depth, catalog).find(({offer}) => isCapstone(offer))?.offer
    ?? unfittedAugments(build, depth).sort((a,b) => Number(b.offer.division===division)-Number(a.offer.division===division))[0]?.offer
    ?? coreCandidates(build, division).find(({offer}) => offer.ability ? !kitOf(build)[ABILITY_CATALOG[offer.ability].slot] : !ownedWeaponCore(build))?.offer;
}
function draftLogistics(build: BuildState, context: CacheContext, random: () => number, picked: OfferBase[]): void {
  const take = drawer(random, context.exclude ?? [], picked), pool = boonCandidates(build, 'logistics', context.depth, context.catalog);
  // Keep the original Logistics RNG stream until a recipe enters the pool. A Logistics Cache always shows one eligible
  // recipe: it is the only way a Logistics signal can pay a new maneuver, and a roll left it at 8 offers in 30 bot runs.
  const links = pool.filter(({offer}) => isCapstone(offer));
  const link = partnerStationLink(build, context);
  if (link) picked.push(stationOfferBase(link.id));
  else if (links.length) take(links);
  const support = pool.filter(({offer}) => !isCapstone(offer));
  while (picked.length < 3 && take(support)) { /* fill */ }
}
/** Deals the card a signal promised as a link's missing part. A reroll prefers another one and never drops the promise. */
function reservePart(build: BuildState, context: Pick<CacheContext, 'seed' | 'depth' | 'exclude'>, link: StationLinkId, picked: OfferBase[], edition: StationEdition): string | undefined {
  const pool = partCandidates(build, link, context.depth, edition), random = rng(mix(context.seed, 0x3c6ef372));
  if (!drawer(random, context.exclude ?? [], picked)(pool) && !drawer(random, [], picked)(pool)) return undefined;
  return picked.at(-1)!.key;
}

/** A held station tool must stay usable: Ice Road, for one, stops Glacier from being placed, and Survey Post needs a placed Power. */
const keepsTools = (build: BuildState, offer: OfferBase): boolean => !offer.mutation || !(build.stationCards ?? []).some((id) => {
  const card = stationCard(id);
  return card?.kind === 'station-tool' && !stationToolReady(card.definition.source, { ...build, mutations: [...build.mutations, offer.mutation!] });
});

/**
 * Station edition 13: beside the station card, one Division card that changes what a button does now: an ability for an empty
 * slot or in place of a held one, or an augment or Amplifier the build qualifies for. The deepest Division that is not the
 * offered link's partner goes first, so the player chooses between two ways to fight. `topUp` then adds the shared support.
 */
function takeActionCard(build: BuildState, context: CacheContext, random: () => number, picked: OfferBase[], station: StationCardId): void {
  const card = stationCard(station), partner = card?.kind === 'station-link' ? linkPartner(card.definition) : undefined;
  const pools = CORE_DIVISION_IDS.map((division) => ({ division, rank: divisionCount(build, division), tie: random() }))
    .sort((a, b) => Number(a.division === partner) - Number(b.division === partner) || b.rank - a.rank || a.tie - b.tie)
    .map(({ division }) => [
      ...coreCandidates(build, division).filter(({ offer }) => !!offer.ability || !offer.replaces),
      ...boonCandidates(build, division, context.depth, context.catalog).filter(({ offer }) => (offer.class === 'augment' || offer.class === 'amplifier') && keepsTools(build, offer)),
    ]);
  // A reroll takes an unseen card from a lesser Division before it repeats one.
  const take = drawer(random, [], picked), seen = context.exclude ?? [];
  for (const pool of [...pools.map((pool) => pool.filter(({ offer }) => !seen.includes(offer.key))), ...pools]) if (take(pool)) return;
}

/** Exhaust the legal fallback pools in order before returning a short spread. */
function topUp(build: BuildState, context: CacheContext, random: () => number, picked: OfferBase[]): void {
  const take = drawer(random, context.exclude ?? [], picked);
  const fill = (pool: Candidate[]) => { while (picked.length < 3 && take(pool)) { /* fill */ } };
  const cores = CORE_DIVISION_IDS.flatMap((division) => coreCandidates(build, division));
  const rest = CORE_DIVISION_IDS.flatMap((division) => boonCandidates(build, division, context.depth, context.catalog));
  fill(boonCandidates(build, 'logistics', context.depth, context.catalog).filter(({offer}) => !isCapstone(offer)));
  fill(cores.filter(({ offer }) => trulyEmpty(build, offer)));
  fill(rest.filter(({ offer }) => !isCapstone(offer)));
  if (picked.length < 3 && coreCountIn(picked) < (hasEmptySlot(build) ? 3 : DRAFT_TUNING.maxCoresPerCache)) {
    if (!picked.some((offer) => offer.replaces)) take(cores.filter(({ offer }) => !!offer.replaces));
    // A neutral-dash upgrade is neither a true empty slot nor a swap of a Division Core.
    while (picked.length < 3 && coreCountIn(picked) < (hasEmptySlot(build) ? 3 : DRAFT_TUNING.maxCoresPerCache) &&
      take(cores.filter(({ offer }) => !offer.replaces && !trulyEmpty(build, offer)))) { /* fill */ }
  }
  fill(overclockCandidates(build));
  if (isStationId(context.source)) return;
  if (context.source !== 'logistics' || !picked.some(offer => offer.partner === 'logistics'))
    fill(rest.filter(({ offer }) => isCapstone(offer) && offer.partner !== 'logistics'));
}
function overclockCandidates(build: BuildState): Candidate[] {
  const tuning = DRAFT_TUNING;
  return levelableKeys(build).map((key) => {
    const ability = abilityOfKey(key), base = ability ? abilityOffer(ability) : boonOffer(key as MutationId);
    return { offer: { ...base, key: `overclock:${key}`, kind: 'overclock', class: 'overclock', target: key, level: rankOf(build, key).level + 1 }, weight: base.class === 'core' ? tuning.overclockCore : tuning.overclockOther };
  });
}
/**
 * The Module a signal can name before the player commits to it: the lowest-level Core that still gains, rotating with depth so
 * it is not always the same button. It depends only on the build and the depth, so the signal step and the Cache agree.
 */
export function overclockPreview(build: BuildState, depth: number): DraftOffer | undefined {
  const pool = overclockCandidates(build).map(({ offer }) => offer);
  const cores = pool.filter((offer) => !!abilityOfKey(offer.target!) || BOON_META[offer.target as MutationId]?.class === 'core'), from = cores.length ? cores : pool;
  if (!from.length) return undefined;
  const lowest = Math.min(...from.map((offer) => offer.level ?? 1)), tied = from.filter((offer) => (offer.level ?? 1) === lowest);
  const lead = tied[Math.max(0, depth) % tied.length];
  return { ...lead, tier: rankOf(build, lead.target!).tier };
}
/** Leads with the Module its signal named; a reroll is free to move on. Returns that card's key so it stays first. */
function draftOverclock(build: BuildState, context: CacheContext, random: () => number, picked: OfferBase[]): string | undefined {
  const take = drawer(random, context.exclude ?? [], picked), pool = overclockCandidates(build);
  const named = overclockPreview(build, context.depth), lead = named && !(context.exclude ?? []).includes(named.key) ? pool.find(({ offer }) => offer.key === named.key) : undefined;
  if (lead) picked.push(lead.offer);
  while (picked.length < 3 && take(pool)) { /* fill */ }
  const qualifies = (offer: OfferBase) => context.moduleLateSpread
    ? !!moduleHandlingFor(build, offer, context.depth, context.supportForms ?? false)
    : levelsPlay(offer);
  if (!context.legacyLateSpread && context.depth >= DRAFT_TUNING.lateMoveMinDepth && !picked.some(qualifies)) {
    const held: OfferBase[] = [];
    if (drawer(random, context.exclude ?? [], held)(pool.filter(({ offer }) => qualifies(offer)))) {
      const spare = picked.length - 1 - Number(!!lead && picked.at(-1)?.key === lead.offer.key);
      if (spare >= 0) picked[spare] = held[0];
      else if (picked.length < 3) picked.push(held[0]);
    }
  }
  return lead?.offer.key;
}

// Earlier checkpoints regenerate their spread from the seed, including both draws in editions 12 and 13.
const LEGACY_RARITY = Object.freeze({
  experimental: 0.01, experimentalPerDepth: 0.003, experimentalPerLuck: 0.004,
  prototype: 0.07, prototypePerDepth: 0.007, prototypePerLuck: 0.035,
  enhanced: 0.24, enhancedPerDepth: 0.012, enhancedPerLuck: 0.02,
});

const LEGACY_RARITY_14 = Object.freeze({
  experimental: 0.005, experimentalPerDepth: 0.0002, experimentalPerLuck: 0.0005,
  prototype: 0.025, prototypePerDepth: 0.0018, prototypePerLuck: 0.007,
  enhanced: 0.24, enhancedPerDepth: 0.012, enhancedPerLuck: 0.02,
});
const LEGACY_GRAVITY_CHANCE = 0.01;
const LEGACY_VARIETY_TARGET = 3;
const LEGACY_VARIETY_DEPTH = 0;
const LEGACY_OVERCLOCK_SHARE = 0.06;

function cardTier(random: () => number, offer: OfferBase, context: CacheContext): RarityTier {
  const edition = context.dealerEdition ?? context.stationEdition ?? STATION_CATALOG_EDITION;
  const depth = context.depth + (context.elite ? 3 : 0), luck = context.luck ?? 0;
  const abilityCore = offer.kind === 'ability' && offer.class === 'core';
  if (edition >= 14) {
    const tier = rollTier(random, depth, luck, edition >= REBALANCE_EDITION ? DRAFT_TUNING : LEGACY_RARITY_14);
    // Keep filling or swapping a slot worthwhile without promoting ordinary Enhanced rolls to Prototype.
    return tier === 0 && (offer.replaces || abilityCore) ? 1 : tier;
  }
  const first = rollTier(random, depth, luck, LEGACY_RARITY);
  const rolled = edition >= 12 ? Math.max(first, rollTier(random, depth, luck, LEGACY_RARITY)) : first;
  return Math.min(3, rolled + Number(!!offer.replaces || edition >= 12 && abilityCore)) as RarityTier;
}
function rollTier(random: () => number, depth: number, luck: number, tuning: typeof DRAFT_TUNING | typeof LEGACY_RARITY | typeof LEGACY_RARITY_14): RarityTier {
  const d = Math.max(0, Math.min(18, depth)), l = Math.max(0, Math.min(DRAFT_TUNING.maxLuck, luck));
  const experimental = tuning.experimental + d * tuning.experimentalPerDepth + l * tuning.experimentalPerLuck;
  const prototype = experimental + tuning.prototype + d * tuning.prototypePerDepth + l * tuning.prototypePerLuck;
  const enhanced = prototype + tuning.enhanced + d * tuning.enhancedPerDepth + l * tuning.enhancedPerLuck;
  const roll = random();
  return roll < experimental ? 3 : roll < prototype ? 2 : roll < enhanced ? 1 : 0;
}

const CLASS_ORDER: readonly DraftOffer['class'][] = ['core', 'augment', 'amplifier', 'support', 'overclock', 'crosslink', 'singular'];

/** A pick can replace or disable the last eligible Module target. Don't promise a Module in that spread. */
export function lockoutModuleAvailable(build:BuildState,offers:readonly DraftOffer[]):boolean {
  return levelableKeys(build).length>0&&offers.every(offer=>levelableKeys(applyOffer(build,offer)).length>0);
}

/** Repair a passive-only late spread without taking away anything the Cache already promised. */
function holdLateMove(build: BuildState, context: CacheContext, offers: DraftOffer[], lead: string | undefined): void {
  if (context.depth < DRAFT_TUNING.lateMoveMinDepth || context.source === 'overclock' || offers.some(offer => changesPlay(offer) || context.handlingLateSpread && isNewHandling(offer, build, context.supportForms ?? false) || context.moduleLateSpread && moduleHandlingFor(build, offer, context.depth, context.supportForms ?? false))) return;

  const { source, depth } = context;
  const fromSignal = (offer: OfferBase) => offer.kind !== 'overclock' && (offer.division === source || offer.partner === source);
  const own = offers.filter(fromSignal).length, stock = Math.min(own, DRAFT_TUNING.signalMinCards);
  const premium = context.elite ? offers.reduce<DraftOffer | undefined>((best, offer) =>
    offer.tier >= 2 && scalable(offer) && (!best || offer.tier > best.tier) ? offer : best, undefined) : undefined;
  const suppliesBurn = (offer: DraftOffer) => canApply(applyOffer(build, offer), 'burn');
  const burn = !context.bonus && statusSupplier(build) === source ? offers.find(suppliesBurn) : undefined;
  const lockout = context.reward === 'lockout' && !context.bonus && lockoutModuleAvailable(build, offers);
  const random = rng(mix(context.seed, 0x7da520f9));

  const held = lateHold(build, depth, true);
  const wider = [
    ...CORE_DIVISION_IDS.flatMap(id => [...coreCandidates(build, id), ...boonCandidates(build, id, depth, context.catalog)]),
    ...boonCandidates(build, 'logistics', depth, context.catalog),
  ];
  const unique = (pool: Candidate[]) => [...new Map(pool.map(candidate => [candidate.offer.key, candidate])).values()];
  const groups = [held, unique(wider.filter(({offer}) => changesPlay(offer)))];
  if (context.handlingLateSpread) groups.push(unique(wider.filter(({offer}) => isNewAmplifier(offer, build))));
  if (context.supportForms) groups.push(unique(wider.filter(({offer}) => offer.mutation && isSupportFormId(offer.mutation) && isNewHandling(offer, build, true))));
  for (const group of groups) {
    for (let at = Math.min(offers.length, 2); at >= 0; at -= 1) {
      const replaced = offers[at];
      if (replaced && (replaced.key === lead || replaced === premium || replaced === burn || isCapstone(replaced))) continue;
      const candidates = group.filter(({ offer }) =>
        !replaced || !fromSignal(replaced) || own > stock || fromSignal(offer));
      const picked: OfferBase[] = [];
      const take = drawer(random, context.exclude ?? [], picked);
      while (take(candidates)) {
        const card = picked.at(-1)!;
        if (!keepsTools(build, card)) continue;
        const tier = scalable(card) ? cardTier(random, card, context) : card.replaces ? 1 : 0;
        const next = { ...card, tier };
        if (lockout && !levelableKeys(applyOffer(build, next)).length) continue;
        offers[at] = isNewHandling(next, build, context.supportForms ?? false) ? {...next, handlingHold:true} : next;
        return;
      }
    }
  }
}

// ── Follow-ups: the named next step for a station recipe the player has started (edition 8) ──

export type FollowUp = Readonly<{ link: StationLinkId; stage: FollowUpStage; source: RewardSourceId; pinned: boolean }>;
export type Pursuit = Readonly<{
  /** Ordinary Cache rooms after the one this signal is for. */
  laterRooms: number;
  followUps?: FollowUpLedger;
  claims?: Readonly<Partial<Record<StationCardId, number>>>;
}>;

/** Checklist rows still unmet if the station tool were held and the sector reached: the part a Cache must supply. */
const missingParts = (build: BuildState, link: StationLinkId, edition: StationEdition) => {
  const tool = linkTool(link);
  return stationLinkChecklist(link, build, Infinity, [...(build.stationCards ?? []), tool], edition).filter(row => !row.met);
};

/**
 * Cards from the link's partner that supply its missing part on their own. Cards that replace nothing come first, so a
 * swap is only promised when there is no other way.
 */
function partCandidates(build: BuildState, link: StationLinkId, depth: number, edition: StationEdition): Candidate[] {
  const definition = stationLinks(edition).find(item => item.id === link), partner = definition && linkPartner(definition);
  if (!definition || !partner || !missingParts(build, link, edition).length) return [];
  const pool = [
    ...(partner === 'logistics' ? [] : coreCandidates(build, partner)),
    ...boonCandidates(build, partner, depth).filter(({ offer }) => !isCapstone(offer)),
  ].filter(({ offer }) => {
    // A follow-up preview fits each part before the final spread can replace unusable cards.
    if (!keepsTools(build, offer)) return false;
    let next = applyOffer(build, { ...offer, tier: 0 });
    // A recipe that names a fit is supplied by the card that can take it.
    for (const requirement of definition.requiresAll)
      if (requirement.kind === 'form' && offer.mutation === requirement.id) next = withHandling(next, requirement.id, requirement.form);
    return !missingParts(next, link, edition).length;
  });
  const free = pool.filter(({ offer }) => !offer.replaces);
  return free.length ? free : pool;
}

/**
 * The card the Cache behind a named-part signal reserves on its first roll, so the signal can say what taking it trades
 * away before the player commits. Same pool and same seed as the dealer.
 */
export function reservedPart(build: BuildState, context: Pick<CacheContext, 'seed' | 'depth'>, link: StationLinkId, edition: StationEdition): DraftOffer | undefined {
  const picked: OfferBase[] = [];
  reservePart(build, context, link, picked, edition);
  return picked[0] && { ...picked[0], tier: 0 };
}

const linkTool = (link: StationLinkId) => STATIONS[stationForLink(STATION_LINKS.find(item => item.id === link)!)].tool;

/** A named part is open only while its tool is held, the part is still missing and some card can supply it. */
export const partOpen = (build: BuildState, link: StationLinkId, depth: number, edition: StationEdition): boolean =>
  !!build.stationCards?.includes(linkTool(link)) && partCandidates(build, link, depth, edition).length > 0;

/**
 * Whether `caches` ordinary Cache rooms (counting the one in front of the player) are enough to finish this link:
 * one for the tool if it is not held, one for each missing part, one for the link itself.
 */
export function recipeInTime(build: BuildState, link: StationLinkId, caches: number, edition: StationEdition): boolean {
  if (build.stationCards?.includes(link)) return true;
  return caches >= 1 + Number(!build.stationCards?.includes(linkTool(link))) + missingParts(build, link, edition).length;
}

/** True when taking this card would leave the link with no missing part. */
export function suppliesPart(build: BuildState, offer: DraftOffer, link: StationLinkId, depth: number, edition: StationEdition): boolean {
  return partCandidates(build, link, depth, edition).some(candidate => candidate.offer.key === offer.key);
}

/**
 * Follow-ups due at this signal, most deliberate first: the pinned recipe, then each station tool held without a link,
 * newest first. Each stage is offered once per run, taken or not.
 */
function dueFollowUps(build: BuildState, depth: number, edition: StationEdition, pursuit: Pursuit, pin?: StationLinkId): FollowUp[] {
  const owned = build.stationCards ?? [], links = stationLinks(edition), ready = readyStationLinks(build, depth, edition);
  const shown = Object.keys(pursuit.followUps ?? {}).flatMap(key => parseFollowUpKey(key, edition) ?? []);
  const due: FollowUp[] = [];
  const consider = (id: StationLinkId, pinned: boolean): boolean => {
    const link = links.find(item => item.id === id);
    if (!link || owned.includes(id)) return false;
    const station = stationForLink(link), partner = linkPartner(link);
    let stage: FollowUpStage, source: RewardSourceId;
    if (!owned.includes(STATIONS[station].tool)) {
      // The tool only helps while there is room left to finish the pair after it.
      if (!pinned || stationStock(station, build, depth, edition, pin) !== STATIONS[station].tool ||
          pursuit.laterRooms < 1 + missingParts(build, id, edition).length) return false;
      stage = 'tool'; source = station;
    } else if (ready.some(item => item.id === id)) {
      if (stationStock(station, build, depth, edition, pin) !== id) return false;
      stage = 'link'; source = station;
    } else {
      if (!partner || pursuit.laterRooms < 1 || !partCandidates(build, id, depth, edition).length) return false;
      stage = 'part'; source = partner;
    }
    // A pin asks about one recipe. A held tool asks once about its whole station.
    if (shown.some(item => item.stage === stage && (pinned ? item.link.id === id : stationForLink(item.link) === station))) return false;
    due.push({ link: id, stage, source, pinned });
    return true;
  };
  if (pin) consider(pin, true);
  const claimed = (tool: StationCardId) => pursuit.claims?.[tool] ?? Infinity;
  const stations = stationsInEdition(edition).filter(station => owned.includes(STATIONS[station].tool) &&
    !links.some(link => stationForLink(link) === station && owned.includes(link.id)))
    .sort((a, b) => claimed(STATIONS[b].tool) - claimed(STATIONS[a].tool));
  for (const station of stations) {
    const stock = stationStock(station, build, depth, edition, pin);
    const recipes = links.filter(link => stationForLink(link) === station)
      .map(link => ({ link, invested: linkPartner(link) ? divisionCount(build, linkPartner(link)!) : 0 }))
      .sort((a, b) => b.invested - a.invested);
    if (stock && ready.some(link => link.id === stock)) {
      // From edition 12 a station can hold two recipes. A build deeper in the other one's Division is offered its missing part
      // first, once, so the link that happens to be ready never hides the link the build is built for.
      const held = recipes.find(({ link }) => link.id === stock)?.invested ?? 0;
      if (edition >= 12 && station !== 'gunnery' && recipes.some(({ link, invested }) =>
        invested > held && !ready.some(item => item.id === link.id) && consider(link.id, false))) continue;
      consider(stock as StationLinkId, false);
    } else recipes.some(({ link }) => consider(link.id, false));
  }
  return due;
}

/** Whether a tool taken from this signal still leaves enough Cache rooms to finish one of its links. */
function toolHasTime(build: BuildState, source: StationId, edition: StationEdition, laterRooms: number): boolean {
  return stationLinks(edition).some(link => stationForLink(link) === source && recipeInTime(build, link.id, 1 + laterRooms, edition));
}

const LEGEND_CARDS = LEGEND_IDS.map(id => LEGENDS[id]);

// Evolutions and legends share one ordinary pick. Protect the first Core,
// promised stock and parts, handling choices, capstones and Guardian premium.
function dealFeaturedCard(build: BuildState, context: CacheContext, offers: DraftOffer[], lead?: string) {
  const edition = context.dealerEdition ?? context.stationEdition ?? 0;
  if (edition < 15 || context.bonus || context.reward || context.source === 'overclock') return;
  const weaponSlot = edition >= WEAPON_CARD_EDITION && !context.elite && weaponCacheAt(context.depth);
  if (!weaponSlot && !context.elite && context.depth % 2 !== 0) return;
  const premium = context.elite ? offers.reduce<DraftOffer | undefined>((best, card) =>
    card.tier >= 2 && scalable(card) && (!best || card.tier > best.tier) ? card : best, undefined) : undefined;
  const core = offers.find(o=>o.class==='core'&&!o.replaces);
  const supplier = statusSupplier(build)===context.source ? offers.find(o=>canApply(applyOffer(build,o),'burn')) : undefined;
  const fromSignal = (o: DraftOffer) => o.division===context.source || o.partner===context.source;
  const stock = offers.filter(fromSignal).length;
  const spare = offers.map((card,index)=>({card,index})).reverse().filter(({card})=>
    card!==core && card!==premium && card!==supplier && card.key!==lead &&
    !card.station && !card.handlingHold && !isCapstone(card));
  const slot = spare.find(({card})=>!fromSignal(card)) ?? spare[0];
  if (!slot && offers.length>=3) return;
  const keepSignal = offers.length>=3 && slot && fromSignal(slot.card) && stock<=DRAFT_TUNING.signalMinCards;
  const candidates = weaponSlot ? WEAPON_CARDS : LEGEND_CARDS;
  // Roll once per Cache, independently of the featured pick. Holding the shotgun or
  // exhausting the other cards on rerolls must never force Gravity into the pool.
  const gravityChance = edition >= REBALANCE_EDITION ? DRAFT_TUNING.gravityPoolChance : LEGACY_GRAVITY_CHANCE;
  const allowGravity = !weaponSlot || edition < RARE_GRAVITY_EDITION ||
    rng(mix(context.cacheSeed ?? context.seed, 0x67726176))() < gravityChance;
  const pool = candidates.filter(card => (allowGravity || card.id !== 'weapon-gravity') &&
    (!keepSignal || card.rig === context.source) && available(build, card.id) && keepsTools(build, boonOffer(card.id)));
  if (!pool.length) return;
  const fresh = pool.filter(card => !context.exclude?.includes(card.id));
  const options = fresh.length ? fresh : pool;
  const held = options.filter(card => 'weapon' in card && card.weapon === context.weapon);
  const affinity = context.depth === 0 ? equippedAbilities(build).map(id => ABILITY_CATALOG[id].rig) : [context.source];
  const home = options.filter(card => affinity.includes(card.rig));
  const random = rng(mix(context.seed, 0x1e6e));
  const choices = held.length ? held : home.length && (context.depth === 0 || random() < .55) ? home : options;
  const offer = { ...boonOffer(choices[Math.floor(random() * choices.length)].id), tier: 0 as const };
  if (offers.length < 3) offers.push(offer);
  else if (slot) offers[slot.index] = offer;
}

function offerMidpointChoice(build: BuildState, context: CacheContext, offers: DraftOffer[], lead?: string) {
  if ((context.dealerEdition ?? context.stationEdition ?? 0) < ACTION_EDITION ||
      (context.depth !== 8 && context.depth !== 9) || context.bonus || context.elite || context.reward ||
      context.part || context.exclude?.length || context.source === 'overclock') return;
  // Leave the signal, held recipes, featured weapons and rare choices intact.
  // A level is an alternative to new gear, never a compulsory three-Module hand.
  const supplier = statusSupplier(build) === context.source ? offers.find(o => canApply(applyOffer(build, o), 'burn')) : undefined;
  const fromSignal = (o: DraftOffer) => o.division === context.source || o.partner === context.source;
  const stock = offers.filter(fromSignal).length;
  const spare = offers.map((card, index) => ({card, index})).reverse().find(({card, index}) =>
    (!isStationId(context.source) || index === 2) && card !== supplier && card.key !== lead && !card.station && !card.handlingHold && !isCapstone(card) &&
    !trulyEmpty(build, card) && !isWeaponCard(card.key) && !isLegend(card.key) &&
    (!fromSignal(card) || stock > DRAFT_TUNING.signalMinCards));
  if (!spare) return;
  if (context.depth === 9) {
    if (offers.some(o => o.kind === 'overclock')) return;
    const module = overclockPreview(build, context.depth);
    if (module) offers[spare.index] = module;
    return;
  }
  if (offers.some(o => o.ability && trulyEmpty(build, o))) return;
  const cores = CORE_DIVISION_IDS.flatMap(id => coreCandidates(build, id))
    .filter(({offer}) => offer.ability && trulyEmpty(build, offer));
  if (cores.length) offers[spare.index] = {...cores[context.seed % cores.length].offer, tier: 0};
}

/** Three cards (fewer only when the whole game has nothing left to offer). */
export function draftCache(build: BuildState, context: CacheContext): readonly DraftOffer[] {
  if (!isValidBuildState(build) || !uint(context.seed)) throw new Error('Invalid cache draft');
  const random = rng(context.seed);
  const picked: OfferBase[] = [];
  let lead: string | undefined;
  if (isStationId(context.source)) {
    const key = context.stationEdition && stationStock(context.source, build, context.depth, context.stationEdition, context.recipePin);
    if (!key || context.stationKey !== key || context.elite || context.bonus || context.reward) return [];
    picked.push(stationOfferBase(key));
    lead = key;
    if (context.stationEdition! >= 13) takeActionCard(build, context, random, picked, key);
  } else if (context.source === 'overclock') lead = draftOverclock(build, context, random, picked);
  else {
    // The promised part takes the first place; the Cache fills its other two as usual.
    const reserved = context.part && !context.bonus ? reservePart(build, context, context.part, picked, context.stationEdition ?? STATION_CATALOG_EDITION) : undefined;
    if (context.source === 'logistics') draftLogistics(build, context, random, picked);
    else lead = draftDivision(build, context.source, context, random, picked);
    lead = reserved ?? lead;
  }
  if (picked.length < 3 && !(context.bonus && context.source === 'overclock')) topUp(build, context, random, picked);
  const missing = context.reward==='brood' && !context.bonus && context.source!=='logistics' && context.source!=='overclock' && !isStationId(context.source)
    ? broodPiece(build, context.source, context.depth, context.broodCatalog??context.catalog) : undefined;
  if (missing) {
    const index = picked.findIndex(card => card.key===missing.key);
    if (index >= 0) picked.splice(index, 1);
    else if (picked.length >= 3) {
      // A capstone takes the place of the one already drawn, so the Cache still shows one. Otherwise the last card that does not change a button goes, so a late Cache keeps the card it holds.
      const capstone = isCapstone(missing) ? picked.findIndex(card => isCapstone(card)) : -1;
      const spare = picked.map((card, at) => card.class === 'augment' || LATE_MOVES.includes(card.mutation!) ? -1 : at).filter(at => at >= 0).pop();
      picked.splice(capstone >= 0 ? capstone : spare ?? picked.length - 1, 1);
    }
    picked.unshift(missing);
    lead = missing.key;
  }
  // An older edition could reserve a card with no way to pay. Its Cache deals one the player can use in that place:
  // the station's current stock when the build has some, else another shared card. The other two cards do not change.
  if (isStationId(context.source) && lead && !isPayableStationCard(lead, issuingEdition(context.stationEdition))) {
    picked.splice(picked.findIndex(card => card.key === lead), 1);
    const stock = stationStock(context.source, build, context.depth, issuingEdition(context.stationEdition), context.recipePin);
    if (stock) picked.push(stationOfferBase(stock));
    else topUp(build, { ...context, exclude: [...context.exclude ?? [], ...picked.map(card => card.key)] }, rng(context.seed ^ 0x5eed), picked);
    lead = stock;
  }
  // The same older editions could roll a station Cross-link beside a Division's own cards.
  const unpaid = isStationId(context.source) ? -1 : picked.findIndex(card => !!stationCard(card.key) && !isPayableStationCard(card.key, issuingEdition(context.stationEdition)));
  if (unpaid >= 0) {
    const [dropped] = picked.splice(unpaid, 1);
    topUp(build, { ...context, exclude: [...context.exclude ?? [], dropped.key, ...picked.map(card => card.key)] }, rng(context.seed ^ 0x5eed), picked);
    if (lead === dropped.key) lead = undefined;
  }
  // A card that would disarm a held tool cannot be claimed, so another takes its place.
  for (let blocked = picked.findIndex(card => !keepsTools(build, card)), tries = 0; blocked >= 0 && tries < 4; blocked = picked.findIndex(card => !keepsTools(build, card)), tries++) {
    const [dropped] = picked.splice(blocked, 1);
    const unusable = LIVE_BOON_IDS.filter(id => !build.mutations.includes(id) && !keepsTools(build, boonOffer(id)));
    topUp(build, { ...context, exclude: [...context.exclude ?? [], ...unusable, ...picked.map(card => card.key)] }, rng(context.seed ^ 0x7001), picked);
    if (lead === dropped.key) lead = undefined;
  }
  const offers = picked.map((offer): DraftOffer => {
    if (offer.kind === 'overclock') return { ...offer, tier: rankOf(build, offer.target!).tier };
    if (!scalable(offer)) return { ...offer, tier: 0 };
    return { ...offer, tier: cardTier(random, offer, context) };
  });
  if (context.elite && !offers.some((offer) => offer.tier >= 2)) {
    const index = offers.findIndex((offer) => scalable(offer));
    if (index >= 0) offers[index] = { ...offers[index], tier: 2 };
  }
  if (!context.legacyLateSpread) holdLateMove(build, context, offers, lead);
  dealFeaturedCard(build, context, offers, lead);
  offerMidpointChoice(build, context, offers, lead);
  offers.sort((a, b) => Number(b.key === lead) - Number(a.key === lead) || CLASS_ORDER.indexOf(a.class) - CLASS_ORDER.indexOf(b.class));
  return Object.freeze(!context.bonus&&(context.reward==='hits'||context.reward==='brood'&&!missing||context.reward==='lockout'&&!lockoutModuleAvailable(build,offers))?offers.map(offer=>offer.kind!=='overclock'&&scalable(offer)?{...offer,tier:Math.min(3,offer.tier+DRAFT_TUNING.hazard.tierBonus) as RarityTier}:offer):offers);
}

/** The Division whose Starting Cache card is this Tactical, if it is one a run can open with. */
export const openingDivision = (core: unknown): CoreDivisionId | undefined =>
  CORE_DIVISION_IDS.find((division) => RIG_CATALOG[division].abilities.tactical === core);

/** All standalone, standard first picks. Reserve the recalled slot before
 * presenting a choice, since the two cards are installed atomically. */
export function draftStartingCache(seed: number, build: BuildState, group: StarterGroup = 'random', launch?: Launch,
  liaison?: CoreDivisionId, openingCore?: AbilityId, edition: StationEdition = STATION_CATALOG_EDITION): readonly DraftOffer[] {
  if (!isValidBuildState(build) || !uint(seed)) throw new Error('Invalid starting draft');
  const reserved = isRecall(launch) ? ABILITY_CATALOG[launch].slot : undefined;
  const pool = [
    ...CORE_DIVISION_IDS.flatMap(id => coreCandidates(build, id)),
    ...boonCandidates(build, 'logistics', 0),
  ].map(({offer}) => offer).filter(card => !card.ability || card.slot !== reserved);
  if (group === 'random' || group === 'intro') {
    // Equal odds for each eligible perk. Draw without replacement using only the run seed.
    const random = rng(seed), picks: DraftOffer[] = [];
    while (picks.length < 3 && pool.length) {
      const [card] = pool.splice(Math.floor(random() * pool.length), 1);
      picks.push({...card, tier: 0});
    }
    // Keep the original three draws whenever one already teaches a new control.
    const action = (card: OfferBase) => card.ability && card.slot !== 'dash';
    if (group === 'intro' && edition >= ACTION_EDITION && !picks.some(action)) {
      const choices = pool.filter(action);
      if (choices.length) picks[2] = {...choices[Math.floor(random() * choices.length)], tier: 0};
    }
    return Object.freeze(picks);
  }

  // Reproduce the exact group saved before random starts, including an unfinished form choice.
  const category = (card: OfferBase) => card.class === 'core' ? card.slot
    : MUTATION_CATALOG[card.mutation!].family === 'Recovery' ? 'recovery' : 'utility';
  const picks: OfferBase[] = [];
  if (group === 'suggested') {
    // Preserve both promises, even when they point to the same Tactical.
    for (const id of new Set([liaison, openingDivision(openingCore)])) {
      if (id) picks.push(abilityOffer(RIG_CATALOG[id].abilities.tactical));
    }
    const random = rng(seed);
    while (picks.length < 3) {
      // Lead with a usable ability, then vary both category and Division.
      const choices = pool.filter(card => (picks.length || card.ability) && !picks.some(pick =>
        category(pick) === category(card) || pick.division === card.division));
      if (!choices.length) break;
      picks.push(choices[Math.floor(random() * choices.length)]);
    }
  } else {
    picks.push(...pool.filter(card => category(card) === group));
  }
  return Object.freeze(picks.map((card): DraftOffer => ({...card, tier: 0})));
}

/** Preset kits and checkpoints from before free starting selection. */
export function legacyStartingCache(seed: number, build: BuildState, exclude: readonly string[] = [], liaison?: CoreDivisionId, openingCore?: AbilityId): readonly DraftOffer[] {
  if (!isValidBuildState(build) || !uint(seed)) throw new Error('Invalid starting draft');
  // Legacy preset starts already have a Tactical and always used the original single roll.
  if (kitOf(build).tactical) return draftCache(build, { seed, depth: 0, dealerEdition: 11, source: defaultSignal(seed, 0, build, false, liaison), exclude });
  const random = rng(seed), order = [...CORE_DIVISION_IDS];
  for (let index = order.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [order[index], order[swap]] = [order[swap], order[index]];
  }
  const key = (division: CoreDivisionId) => abilityKey(RIG_CATALOG[division].abilities.tactical);
  const fresh = order.filter((division) => !exclude.includes(key(division)));
  const ranked = [...fresh, ...order.filter((division) => !fresh.includes(division))];
  const asked = exclude.length ? undefined : openingDivision(openingCore);
  const held = [...new Set([liaison, asked].filter((id): id is CoreDivisionId => !!id))];
  return Object.freeze([...held, ...ranked.filter(id => !held.includes(id))].slice(0, 3)
    .map((division): DraftOffer => ({ ...abilityOffer(RIG_CATALOG[division].abilities.tactical), tier: 0 })));
}

// ── Signals: choosing the next room's reward ─────────────────────────────────

export function sourceAvailable(build: BuildState, depth: number, source: RewardSourceId, elite: boolean, catalog: RewardCatalog = 'current', edition: StationEdition = STATION_CATALOG_EDITION): boolean {
  if (isStationId(source)) return !elite && catalog === 'current' && !!stationStock(source, build, depth, edition);
  if (source === 'logistics') return !elite && depth >= 1 && boonCandidates(build, source, depth, catalog).length >= 2;
  if (source === 'overclock') return !elite && depth >= DRAFT_TUNING.overclockMinDepth && levelableKeys(build).length >= 3;
  return coreCandidates(build, source).length > 0 || boonCandidates(build, source, depth, catalog).length > 0;
}

/** How many of its own cards one Cache of this Division can show under the variety rules. A capstone counts only where it is guaranteed. */
export const signalStock = (build: BuildState, division: CoreDivisionId, depth: number, elite = false, catalog?: RewardCatalog): number => divisionCards(build, division, depth, elite, catalog);
function divisionCards(build: BuildState, division: CoreDivisionId, depth: number, elite: boolean, catalog: RewardCatalog = 'current'): number {
  const cores = coreCandidates(build, division), boons = boonCandidates(build, division, depth, catalog);
  const empty = cores.filter(({ offer }) => trulyEmpty(build, offer)).length, swaps = cores.filter(({ offer }) => !!offer.replaces).length;
  const coreCards = Math.min(Math.max(DRAFT_TUNING.maxCoresPerCache, empty), cores.length - swaps + Math.min(1, swaps));
  const capstones = boons.filter(({ offer }) => isCapstone(offer)).length;
  return Math.min(3, coreCards + boons.length - capstones + (elite && capstones ? 1 : 0));
}
/** Tacticals whose headline needs a status the ability cannot apply itself, and the Division that supplies it. */
const STARTER_NEEDS: Readonly<Partial<Record<AbilityId, Readonly<{ status: 'burn'; division: CoreDivisionId }>>>> = Object.freeze({ flashfire: { status: 'burn', division: 'pyro' } });
function statusSupplier(build: BuildState): CoreDivisionId | undefined {
  const tactical = kitOf(build).tactical, need = tactical && STARTER_NEEDS[tactical];
  return need && !canApply(build, need.status) ? need.division : undefined;
}

/**
 * Two reward sources the player chooses between for the draft at `depth` (the door choice).
 * Divisions the build has invested in are likelier, but every Division with something to offer can appear.
 * Guardian (elite) rooms only offer Division Caches.
 */
export function signalOptions(seed: number, depth: number, build: BuildState, elite = false, liaison?: CoreDivisionId, catalog: RewardCatalog = 'current', stationEdition?: StationEdition, recipePin?: import('./stations').StationLinkId, pursuit?: Pursuit): readonly RewardSourceId[] {
  return signalOffer(seed, depth, build, elite, liaison, catalog, stationEdition, recipePin, pursuit).options;
}

export type SignalOffer = Readonly<{ options: readonly RewardSourceId[]; followUp?: FollowUp }>;

/** The two signals, and the follow-up one of them carries. */
export function signalOffer(seed: number, depth: number, build: BuildState, elite = false, liaison?: CoreDivisionId, catalog: RewardCatalog = 'current', stationEdition?: StationEdition, recipePin?: import('./stations').StationLinkId, pursuit: Pursuit = { laterRooms: Infinity }): SignalOffer {
  if (!isValidBuildState(build) || !uint(seed)) throw new Error('Invalid signal request');
  const tuning = DRAFT_TUNING, random = rng(mix(seed, 0x51ed270b ^ Math.imul(depth + 1, 0x9e3779b9)));
  type Entry = { id: RewardSourceId; weight: number; capstone?: boolean; thin?: boolean };
  const all: Entry[] = [];
  for (const division of CORE_DIVISION_IDS) {
    const cores = coreCandidates(build, division), boons = boonCandidates(build, division, depth, catalog);
    if (!cores.length && !boons.length) continue;
    const empty = cores.filter(({ offer }) => trulyEmpty(build, offer)).length;
    const capstone = boons.some(({ offer }) => isCapstone(offer));
    // A signal is a promise: a Division that cannot put two of its own cards in one Cache steps aside, unless a Guardian capstone is the point.
    const thin = divisionCards(build, division, depth, elite, catalog) < tuning.signalMinCards && !(elite && capstone);
    all.push({ id: division, capstone, thin, weight: tuning.signalDivision + (ownsCore(build, division) ? tuning.signalOwnedCore : 0) + Math.min(2, empty) * tuning.signalPerEmptyCore + (capstone ? tuning.signalCapstone : 0) });
  }
  if (sourceAvailable(build, depth, 'logistics', elite, catalog)) all.push({ id: 'logistics', weight: tuning.signalLogistics });
  if (sourceAvailable(build, depth, 'overclock', elite, catalog)) all.push({ id: 'overclock', weight: tuning.signalOverclock });
  const isDivision = (id: RewardSourceId) => id !== 'logistics' && id !== 'overclock';
  const solid = all.filter((entry) => !entry.thin);
  const entries = solid.length >= 2 && solid.some((entry) => isDivision(entry.id)) ? solid : all;
  // A kit whose Tactical needs a status nothing in the build applies is always shown the Division that supplies it,
  // even when that Division is down to one card: that card may be the missing status.
  const supplier = all.find((entry) => entry.id === statusSupplier(build));
  const liaisonEntry = liaison && !resonant(build, liaison) ? entries.find(entry => entry.id === liaison) : undefined;
  const first = supplier ?? liaisonEntry ?? weighted(entries, random);
  // Nothing left to choose between: the caller commits without a signal and `defaultSignal` picks the fallback Cache.
  if (!first) return { options: Object.freeze([]) };
  const others = entries.filter((entry) => entry !== first), paired = others.filter((entry) => isDivision(first.id) || isDivision(entry.id));
  // One of the two is a Division whenever a Division is left; Logistics against a Module is still a real choice when none is.
  const rest = paired.length ? paired : others;
  const guaranteed = elite && !first.capstone ? rest.filter((entry) => entry.capstone) : [];
  // A Guardian's capstone signal outranks the liaison: the liaison takes the second place only when it does not push a capstone out.
  const eligible = stationEdition && catalog === 'current' && !elite && isDivision(first.id)
    ? stationsInEdition(stationEdition).flatMap(source => {
      const stationKey = stationStock(source, build, depth, stationEdition, recipePin);
      if (!stationKey || draftCache(build, { seed, depth, source, stationEdition, stationKey, recipePin }).length !== 3) return [];
      const card = stationCard(stationKey);
      const late = stationEdition >= 8 && card?.kind === 'station-tool' && !toolHasTime(build, source, stationEdition, pursuit.laterRooms);
      // Edition 8 withheld a tool whose link could no longer arrive. Both tools work on their own, so edition 9 offers them.
      if (late && stationEdition === 8) return [];
      const opensLink = card?.kind === 'station-tool' && readyStationLinks(
        {...build,stationCards:[...(build.stationCards??[]),stationKey]}, depth, stationEdition,
      ).some(link=>link.sources.includes(source));
      return [{source,late,weight:card?.kind === 'station-link'||opensLink?2:1}];
    })
    : [];
  // A late tool has the slot only when no station holds anything else, so it never costs a card that can still finish a recipe.
  const timely = eligible.filter(station => !station.late), stocked = timely.length ? timely : eligible;
  const pool = guaranteed.length ? guaranteed : rest;
  const second = liaisonEntry && liaisonEntry !== first && pool.includes(liaisonEntry) ? liaisonEntry : weighted(pool, random);
  const total = pool.reduce((sum, entry) => sum + entry.weight, 0);
  // One flexible slot, with one Division's weight for the entire station category.
  const ticket = stocked.length && (!liaisonEntry || second !== liaisonEntry || liaisonEntry === first)
    ? rng(mix(seed, 0x55ca89d7 ^ Math.imul(depth + 1, 0x9e3779b9)))() * (total + tuning.signalDivision)
    : Infinity;
  let admitted: RewardSourceId | undefined;
  if (ticket < tuning.signalDivision) {
    let pick = ticket / tuning.signalDivision * stocked.reduce((sum, station)=>sum+station.weight,0);
    for (const station of stocked) {
      pick -= station.weight;
      if (pick < 0) { admitted = station.source; break; }
    }
  }
  // A late tool also yields to a recipe step that is due.
  const holding = !!admitted && !stocked.find(station => station.source === admitted)?.late;
  const options: readonly RewardSourceId[] = Object.freeze(admitted ? [first.id, admitted] : second ? [first.id, second.id] : [first.id]);
  if (!stationEdition || stationEdition < 8 || catalog !== 'current' || elite) return { options };
  // A signal already on offer just gets the step's name. Otherwise a held tool's step takes the second place and
  // leaves the first signal as the alternative; it waits rather than push out the Liaison's promise, the other
  // station or the last Division on offer. A pin alone never changes which signals appear.
  const promised = !!liaisonEntry && liaisonEntry !== first && second === liaisonEntry;
  for (const followUp of dueFollowUps(build, depth, stationEdition, pursuit, recipePin)) {
    const { source } = followUp;
    if (options.includes(source)) return { options, followUp };
    if (followUp.stage === 'tool' || promised || holding) continue;
    if (isStationId(source)) {
      const stationKey = stationStock(source, build, depth, stationEdition, recipePin);
      if (!isDivision(first.id) || draftCache(build, { seed, depth, source, stationEdition, stationKey, recipePin }).length !== 3) continue;
    } else {
      const entry = all.find(entry => entry.id === source);
      if (!entry || !isDivision(first.id) && !isDivision(source)) continue;
    }
    return { options: Object.freeze([first.id, source]), followUp };
  }
  return { options };
}
/**
 * The Cache the game deals for the draft at `depth` (station edition 10). One seeded weighted pick over every source the old
 * signal step could offer, so a build deepens the Divisions it holds while any Division with cards still turns up. Thin
 * Divisions step aside as before, a Guardian deals a Division with a capstone when one has it, and the Liaison's and
 * Flashfire's promises are weights, not guarantees. A due named step (the follow-up) is dealt at the first Cache that can
 * carry it, and a pin alone never changes which Cache is dealt. The offer holds one source, or none when the game has
 * nothing left to deal and `defaultSignal` falls back.
 */
export function dealSignal(seed: number, depth: number, build: BuildState, elite = false, liaison?: CoreDivisionId, catalog: RewardCatalog = 'current', stationEdition?: StationEdition, recipePin?: import('./stations').StationLinkId, pursuit: Pursuit = { laterRooms: Infinity }, dealEdition: StationEdition = STATION_CATALOG_EDITION): SignalOffer {
  if (!isValidBuildState(build) || !uint(seed)) throw new Error('Invalid signal request');
  const tuning = DRAFT_TUNING, fresh = dealEdition >= 11 ? tuning.dealFresh : 0, random = rng(mix(seed, 0x6a1d0c35 ^ Math.imul(depth + 1, 0x9e3779b9)));
  const unmet = (division: CoreDivisionId) => !divisionCount(build, division) && !ownsCore(build, division);
  const varietyTarget = dealEdition >= REBALANCE_EDITION ? tuning.dealVarietyTarget : LEGACY_VARIETY_TARGET;
  const varietyDepth = dealEdition >= REBALANCE_EDITION ? tuning.dealVarietyDepth : LEGACY_VARIETY_DEPTH;
  const variety = dealEdition >= 11 && depth >= varietyDepth && CORE_DIVISION_IDS.filter(division => !unmet(division)).length < varietyTarget ? tuning.dealVariety : 0;
  type Entry = { id: RewardSourceId; weight: number; base?: number; capstone?: boolean; thin?: boolean };
  const all: Entry[] = [], supplier = statusSupplier(build);
  const counts = CORE_DIVISION_IDS.map(division => divisionCount(build, division));
  const mostHeld = Math.max(0, ...counts);
  const secondMost = counts.filter(c => c < mostHeld).sort((a, b) => b - a)[0] ?? 0;
  for (const division of CORE_DIVISION_IDS) {
    const cores = coreCandidates(build, division), boons = boonCandidates(build, division, depth, catalog);
    if (!cores.length && !boons.length) continue;
    const empty = cores.filter(({ offer }) => trulyEmpty(build, offer)).length;
    const capstone = boons.some(({ offer }) => isCapstone(offer));
    // A Division the build is still missing is met while a slot is open: its Core fills one without a swap, so it may be dealt
    // on that single Core (the Cache fills out with the shared cards). Once the kit is full it has nothing to offer but a swap.
    const meets = unmet(division) && cores.some(({ offer }) => !offer.replaces);
    const minCards = variety && meets ? 1 : tuning.signalMinCards;
    const thin = divisionCards(build, division, depth, elite, catalog) < minCards && !(elite && capstone);
    const held = Math.min(tuning.dealHeldCap, divisionCount(build, division));
    const base = tuning.dealFloor + held * tuning.dealPerHeld + (ownsCore(build, division) ? tuning.signalOwnedCore : 0) +
      Math.min(2, empty) * tuning.signalPerEmptyCore + (capstone ? tuning.signalCapstone : 0) +
      (liaison === division && !resonant(build, division) ? tuning.dealLiaison : 0) + (supplier === division ? tuning.dealSupplier : 0);
    // A Division held by a single card (usually the starting Core) is dealt again until sector `dealShallowMaxDepth + 1`.
    const shallow = dealEdition >= 11 && depth >= tuning.dealShallowDepth && depth <= tuning.dealShallowMaxDepth && !unmet(division) && divisionCount(build, division) <= 1 ? tuning.dealShallow : 0;
    // From sector `dealFocusDepth + 1` the Division the build holds most cards from (at least `dealFocusMin`) is dealt more, so a
    // build keeps deepening one Division after the opening has met the others. The shared slots scale with it (see `coreBase`).
    const focus = dealEdition >= 11 && depth >= tuning.dealFocusDepth && mostHeld >= tuning.dealFocusMin && divisionCount(build, division) === mostHeld ? tuning.dealFocus : 0;
    // Edition 18: help the 2nd-most-held Division reach 3 cards so 2-Division builds unlock Resonant Cross-links by Sector 8.
    const secondResonance = dealEdition >= REBALANCE_EDITION && depth >= 4 && divisionCount(build, division) === 2 && (divisionCount(build, division) === secondMost || (mostHeld === 2 && divisionCount(build, division) === mostHeld)) ? tuning.dealSecondResonance : 0;
    // A Division one card short of a Singular it does not own yet is dealt more, so the Singular the build is building toward lands.
    const singularGap = Math.max(SINGULAR_CORES - coreCount(build, division), SINGULAR_THRESHOLD - divisionCount(build, division), 0);
    const unowned = !SINGULAR_IDS.some(id => BOON_META[id]!.division === division && build.mutations.includes(id));
    const singular = dealEdition >= 11 && unowned && depth >= tuning.dealSingularDepth && singularGap <= tuning.dealSingularGap &&
      divisionCount(build, division) >= tuning.dealSingularMinHeld ? tuning.dealSingular : 0;
    all.push({ id: division, capstone, thin, base: base + focus + singular * tuning.dealSingularBase, weight: base + (meets ? fresh + variety : 0) + shallow + focus + secondResonance + singular });
  }
  if (sourceAvailable(build, depth, 'logistics', elite, catalog)) all.push({ id: 'logistics', weight: tuning.dealLogistics });
  if (sourceAvailable(build, depth, 'overclock', elite, catalog)) all.push({ id: 'overclock', weight: tuning.dealOverclock });
  const isDivision = (id: RewardSourceId) => id !== 'logistics' && id !== 'overclock';
  const solid = all.filter((entry) => !entry.thin);
  let pool = solid.length >= 2 && solid.some((entry) => isDivision(entry.id)) ? solid : all;
  // A kit whose Tactical needs a status nothing applies may deal the Division that supplies it, even down to one card.
  const needed = all.find((entry) => entry.id === supplier);
  if (needed && !pool.includes(needed)) pool = [...pool, needed];
  if (elite) {
    // A Guardian pays a capstone whenever any Division has one eligible.
    const capped = pool.filter((entry) => entry.capstone);
    if (capped.length) pool = capped;
  }
  if (!pool.length) return { options: Object.freeze([]) };
  // One flexible slot for every station together, weighted like one Division.
  const stations = stationEdition && catalog === 'current' && !elite
    ? stationsInEdition(stationEdition).flatMap(source => {
      const stationKey = stationStock(source, build, depth, stationEdition, recipePin);
      if (!stationKey || draftCache(build, { seed, depth, source, stationEdition, stationKey, recipePin }).length !== 3) return [];
      const card = stationCard(stationKey);
      const late = card?.kind === 'station-tool' && !toolHasTime(build, source, stationEdition, pursuit.laterRooms);
      const opensLink = card?.kind === 'station-tool' && readyStationLinks(
        { ...build, stationCards: [...(build.stationCards ?? []), stationKey] }, depth, stationEdition,
      ).some(link => link.sources.includes(source));
      // Edition 12 has three stations. Gunnery counts twice so that opening Fieldworks does not starve it.
      const share = dealEdition >= 12 && source === 'gunnery' ? 2 : 1;
      const opens = opensLink && !late;
      return [{ source, late, opens, weight: (dealEdition >= 12 && opens ? tuning.dealRecipeTool : card?.kind === 'station-link' || opensLink ? 2 : 1) * share }];
    })
    : [];
  // A late tool is dealt only when no station holds anything else, so it never costs a card that can still finish a recipe.
  // From edition 12 it is not dealt at all: with no Cache left for the link it would be half a recipe.
  const timely = stations.filter(station => !station.late), stocked = timely.length || dealEdition >= 12 ? timely : stations;
  const closing = dealEdition >= 12 && stocked.some(station => station.opens) && !build.stationCards?.some(isStationLinkId);
  // From edition 11 the shared slots weigh a share of the Divisions' own weights (without the variety bonus), so deepening a
  // build or meeting a new Division never starves the stations, Logistics or Overclock of the Caches they had.
  const coreBase = Math.max(tuning.dealCoreFloor, pool.reduce((sum, entry) => sum + (entry.base ?? 0), 0));
  if (dealEdition >= 11) for (const entry of pool) {
    if (entry.id === 'logistics') entry.weight = coreBase * tuning.dealLogisticsShare;
    if (entry.id === 'overclock') entry.weight = coreBase * (dealEdition >= REBALANCE_EDITION ? tuning.dealOverclockShare : LEGACY_OVERCLOCK_SHARE);
  }
  const total = pool.reduce((sum, entry) => sum + entry.weight, 0),
    stationWeight = stocked.length ? (dealEdition >= 11 ? coreBase * tuning.dealStationShare * (closing ? tuning.dealRecipe : 1) : tuning.dealStation) : 0;
  let ticket = random() * (total + stationWeight);
  let dealt: RewardSourceId | undefined;
  if (ticket < stationWeight) {
    let pick = ticket / stationWeight * stocked.reduce((sum, station) => sum + station.weight, 0);
    for (const station of stocked) { pick -= station.weight; if (pick < 0) { dealt = station.source; break; } }
  } else {
    ticket -= stationWeight;
    for (const entry of pool) { ticket -= entry.weight; if (ticket < 0) { dealt = entry.id; break; } }
  }
  dealt ??= pool.at(-1)!.id;
  const options: readonly RewardSourceId[] = Object.freeze([dealt]);
  if (!stationEdition || catalog !== 'current' || elite) return { options };
  // A due named step is dealt at the first Cache that can carry it; a Cache already dealt for it just gets the step's name.
  for (const followUp of dueFollowUps(build, depth, stationEdition, pursuit, recipePin)) {
    const { source } = followUp;
    if (dealt === source) return { options, followUp };
    if (followUp.stage === 'tool') continue;
    if (isStationId(source)) {
      const stationKey = stationStock(source, build, depth, stationEdition, recipePin);
      if (!stationKey || draftCache(build, { seed, depth, source, stationEdition, stationKey, recipePin }).length !== 3) continue;
    } else if (!all.some(entry => entry.id === source)) continue;
    return { options: Object.freeze([source]), followUp };
  }
  return { options };
}
/** Source used when the player made no choice (old saves, fixtures, rooms reached without a signal step). */
export const defaultSignal = (seed: number, depth: number, build: BuildState, elite = false, liaison?: CoreDivisionId, catalog?: RewardCatalog): RewardSourceId => signalOptions(seed, depth, build, elite, liaison, catalog)[0] ?? 'breacher';

// ── Applying an offer ────────────────────────────────────────────────────────

/** Returns the build after taking this offer. Throws when the offer cannot legally apply. */
export function applyOffer(build: BuildState, offer: DraftOffer): BuildState {
  if (!isValidBuildState(build)) throw new Error('Invalid build');
  if (offer.kind === 'station') {
    const key = offer.station;
    if (!key || offer.key !== key || offer.tier !== 0 || build.stationCards?.includes(key)) throw new Error('Invalid station pick');
    const next = { ...build, stationCards: Object.freeze([...(build.stationCards ?? []), key]) };
    if (!isValidBuildState(next)) throw new Error('Station prerequisites not met');
    return next;
  }
  if (offer.kind === 'overclock') {
    const target = offer.target ?? '', rank = rankOf(build, target);
    if (!levelableKeys(build).includes(target)) throw new Error('Boon cannot be overclocked');
    return withRank(build, target, { tier: rank.tier, level: rank.level + 1 });
  }
  let next: BuildState;
  if (offer.kind === 'ability') {
    const ability = offer.ability!, definition = ABILITY_CATALOG[ability], held = kitOf(build)[definition.slot];
    const replaces = held && !isNeutralAbility(held) ? abilityKey(held) : undefined;
    if (held === ability || offer.replaces !== replaces) throw new Error('Invalid ability replacement');
    next = installAbility(build, ability);
  } else {
    const mutation = offer.mutation!, weapon = WEAPON_CORES.includes(mutation), held = ownedWeaponCore(build);
    if (offer.replaces !== (weapon ? held : undefined) || build.mutations.includes(mutation)) throw new Error('Invalid boon replacement');
    next = weapon && held ? replaceWeapon(build, held, mutation) : addMutation(build, mutation);
  }
  if (offer.replaces && swapBreaks(build, next).length) throw new Error('Core replacement breaks a boon requirement');
  next = withRank(next, offer.key, { tier: offer.tier, level: 1 });
  if (!isValidBuildState(next)) throw new Error('Invalid resulting build');
  return next;
}

/** Pity: a draft with no Prototype-or-better card raises the odds for the next one. */
export function nextLuck(luck: number, offers: readonly DraftOffer[]): number {
  return offers.some((offer) => offer.tier >= 2) ? 0 : Math.min(DRAFT_TUNING.maxLuck, luck + 1);
}

// ── Signposting ──────────────────────────────────────────────────────────────

export type OfferHint = Readonly<{ kind: 'replaces' | 'opens' | 'resonance' | 'level'; text: string }>;
const keyName = (key: string): string => { const ability = abilityOfKey(key); return ability ? ABILITY_CATALOG[ability].name : MUTATION_CATALOG[key as MutationId]?.name ?? key; };
/** Short card lines that make the build's future visible: what this pick replaces and what it opens. */
export function offerHints(build: BuildState, offer: DraftOffer, depth?: number): readonly OfferHint[] {
  const hints: OfferHint[] = [];
  if (offer.kind === 'station') return hints;
  if (offer.kind === 'overclock') return [{ kind: 'level', text: `Level ${offer.level! - 1} → ${offer.level}` }];
  if (offer.replaces) hints.push({ kind: 'replaces', text: `Replaces ${keyName(offer.replaces)}` });
  else if (offer.kind === 'ability' && isNeutralAbility(kitOf(build)[offer.slot as 'dash'])) hints.push({ kind: 'replaces', text: `Upgrades ${keyName(abilityKey(kitOf(build)[offer.slot as 'dash']!))}` });
  let after: BuildState;
  try { after = applyOffer(build, offer); } catch { return hints; }
  const opened = LIVE_BOON_IDS.filter((id) => !isLegend(id) && !isWeaponCard(id) && BOON_META[id]!.class !== 'core' && !available(build, id) && available(after, id));
  const label = (id: MutationId) => {
    const kind = BOON_META[id]!.class, name = MUTATION_CATALOG[id].name;
    const minDepth = kind === 'crosslink' ? crosslinkMinDepth(boonMeta(id)) : kind === 'singular' ? DRAFT_TUNING.singularMinDepth : 0;
    const title = kind === 'crosslink' ? `Cross-link: ${name}` : kind === 'singular' ? `Singular: ${name}` : name;
    return minDepth && depth !== undefined && depth < minDepth ? `${title} from sector ${minDepth + 1}` : title;
  };
  const hintPriority = (id: MutationId) => boonMeta(id).logisticsFollowup ? 2 : Number(isCapstoneClass(id));
  const ranked = [...opened].sort((a, b) => hintPriority(b) - hintPriority(a));
  if (ranked.length) hints.push({ kind: 'opens', text: `Opens ${ranked.slice(0, 2).map(label).join(', ')}${ranked.length > 2 ? ` and ${ranked.length - 2} more` : ''}` });
  if (offer.division !== 'logistics' || offer.class === 'support') {
    for (const division of [offer.division, ...(offer.partner ? [offer.partner] : [])]) {
      const before = divisionCount(build, division), now = divisionCount(after, division);
      // A dash maneuver is a Logistics card too: it can complete Logistics Resonance, but its progress line would crowd the card.
      if (offer.partner === 'logistics' && division === 'logistics' && now !== RESONANCE_THRESHOLD) continue;
      // Progress is only worth a line once the reward can be named beside it: the first boon of a Division says nothing yet.
      // The card's band already names a single Division; only a two-Division card needs the name to tell its lines apart.
      const name = offer.partner ? `${DIVISIONS[division].short} ` : '';
      if (now > before && now === RESONANCE_THRESHOLD) hints.push({ kind: 'resonance', text: `Turns on ${name}Resonance: ${DIVISIONS[division].resonance}` });
      else if (now > before && now === RESONANCE_THRESHOLD - 1) hints.push({ kind: 'resonance', text: `${name}Resonance ${now}/${RESONANCE_THRESHOLD} · at ${RESONANCE_THRESHOLD}: ${DIVISIONS[division].resonance}` });
    }
  }
  return hints;
}
const isCapstoneClass = (id: MutationId): boolean => { const kind = BOON_META[id]!.class; return kind === 'crosslink' || kind === 'singular'; };

/** Display name of the slot a card fills, e.g. "Tactical" or "Passive". */
export const offerSlotName = (offer: DraftOffer): string => offer.slot === 'passive' ? 'Passive' : SLOT_NAMES[offer.slot];
