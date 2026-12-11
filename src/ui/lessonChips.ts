/**
 * The first-payment record as icons: a card glyph and a count. The sentence is the chip's accessible name and tooltip,
 * and stays in full in the Log and in the ending's Details.
 */
import {icon} from './icons';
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

/** One chip per card: glyph, "×N" when the outcome names a count. */
export function lessonChips(lessons: readonly ClosingLesson[]): string {
  return lessons.map(lesson => {
    const {glyph, color} = glyphOf(lesson.id), count = lessonCount(lesson);
    const label = lesson.text;
    return `<span class="cf-chip" data-lesson="${escape(lesson.id)}"${color ? ` style="--division:${color}"` : ''} role="img" aria-label="${escape(label)}" title="${escape(label)}">${icon(glyph)}${count !== undefined ? `<b>×${count}</b>` : ''}</span>`;
  }).join('');
}
