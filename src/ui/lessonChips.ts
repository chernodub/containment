/**
 * The first-payment record as icons: a card glyph and a count. The sentence is the chip's accessible name and tooltip,
 * and stays in full in the Log and in the ending's Details.
 */
import {icon} from './icons';
import {CARD_ICONS} from './cardFace';
import {MUTATION_CATALOG} from '../game/roguelike/mutationCatalog';
import {boonIcon} from './boonPresentation';
import {abilityOfKey, boonMeta, DIVISIONS} from '../game/roguelike/divisions';
import {stationCard, stationForLink} from '../game/roguelike/stations';
import type {MutationId} from '../game/roguelike/types';
import type {ClosingLesson} from '../game/roguelike/checkpoints';

const escape = (text: string) => text.replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]!));
const STATION_GLYPH: Readonly<Record<string, string>> = {gunnery: 'loadout', 'flight-deck': 'dash', fieldworks: 'tesla-pylon'};

/** The first number in the outcome after the card's name: "Froze 1 in lane" is 1. */
export function lessonCount(lesson: ClosingLesson): number | undefined {
  const outcome = lesson.cardName && lesson.text.startsWith(lesson.cardName) ? lesson.text.slice(lesson.cardName.length) : lesson.text;
  const found = /\b(\d{1,3})\b/.exec(outcome);
  return found ? Number(found[1]) : undefined;
}

function glyphOf(id: string): {glyph: string; color?: string} {
  const base = id.replace(/^boon:/, '').split('#')[0];
  const ability = abilityOfKey(base);
  if (ability) return {glyph: ability};
  const boon = MUTATION_CATALOG[base as MutationId];
  if (boon) return {glyph: boonIcon(boon), color: DIVISIONS[boonMeta(base as MutationId).division]?.color};
  const card = stationCard(base as never);
  if (card) {
    const owner = card.kind === 'station-link' ? stationForLink(card.definition) : card.definition.source;
    return {glyph: STATION_GLYPH[owner] ?? 'loadout'};
  }
  return {glyph: 'loadout'};
}

/** What an outcome sentence counts, in the order it says it: "Froze 1, staggered 1 in lane" is one frozen and one staggered body. */
export type OutcomePart = Readonly<{kind: 'freeze' | 'stagger' | 'chill' | 'burn' | 'shock' | 'hit'; count: number}>;
const OUTCOME_WORDS: readonly (readonly [OutcomePart['kind'], RegExp])[] = [
  ['freeze', /\b(?:froze|frozen)\s+(\d{1,3})\b/gi], ['stagger', /\bstaggered\s+(\d{1,3})\b/gi], ['chill', /\biced\s+(\d{1,3})\b/gi],
  ['burn', /\bscorched\s+(\d{1,3})\b/gi], ['shock', /\bbranched to\s+(\d{1,3})\b/gi], ['hit', /\bhit\s+(\d{1,3})\s+behind\b/gi],
];
const PART_LABEL: Readonly<Record<OutcomePart['kind'], string>> = {freeze: 'Frozen', stagger: 'Staggered', chill: 'Chilled', burn: 'Scorched', shock: 'Shocked', hit: 'Hit'};

/** The counted bodies in one outcome sentence, so a mixed return reads as two icons and two counts. Old saves decode the same way: the sentence is all that is stored. */
export function outcomeParts(outcome: string): OutcomePart[] {
  return OUTCOME_WORDS.flatMap(([kind, pattern]) => [...outcome.matchAll(pattern)].map(found => ({kind, count: Number(found[1]), at: found.index ?? 0})))
    .sort((a, b) => a.at - b.at).map(({kind, count}) => ({kind, count}));
}

/** The outcome segment of "Card · outcome · move"; a bare sentence is its own outcome. */
function outcomeOf(lesson: ClosingLesson): string {
  const segments = lesson.text.split(' · ');
  return segments.length > 1 ? segments[1] : lesson.text;
}

const partIcon = (kind: OutcomePart['kind']) => kind === 'stagger' ? CARD_ICONS.stagger : icon(kind === 'hit' ? 'target' : kind);
const partMarkup = (part: OutcomePart) => `<span class="cf-part" data-outcome="${part.kind}" title="${PART_LABEL[part.kind]} ${part.count}">${partIcon(part.kind)}<b>×${part.count}</b></span>`;

/** The outcome as icons with counts, or '' when the sentence names none. Next to Repeat it is the result that invites the next run. */
export function outcomeIcons(outcome: string): string {
  const parts = outcomeParts(outcome);
  return parts.length ? `<span class="cf-parts" aria-hidden="true">${parts.map(partMarkup).join('')}</span>` : '';
}

/** One chip per card: its glyph, then each counted outcome as an icon with its count; "×N" after the glyph when the outcome has a count but no known kind. */
export function lessonChips(lessons: readonly ClosingLesson[]): string {
  return lessons.map(lesson => {
    const {glyph, color} = glyphOf(lesson.id), parts = outcomeParts(outcomeOf(lesson)), count = parts.length ? undefined : lessonCount(lesson);
    const label = lesson.text;
    return `<span class="cf-chip" data-lesson="${escape(lesson.id)}"${parts.length > 1 ? ' data-mixed' : ''}${color ? ` style="--division:${color}"` : ''} role="img" aria-label="${escape(label)}" title="${escape(label)}">${icon(glyph)}${parts.map(partMarkup).join('')}${count !== undefined ? `<b>×${count}</b>` : ''}</span>`;
  }).join('');
}
