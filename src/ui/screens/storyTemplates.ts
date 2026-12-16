import type {ActiveChamberBeat} from '../../DepthGame';
import type {AwakeningStepSpec, DivisionDispatchView, ServiceStationStamp, StoryFailureStamp, StoryTransmission} from '../../game/roguelike/storyScript';
import {cradleWindow, keyBarrel, storyMark, storyPortrait, wakeReceipt, type StoryMark, type StoryPortrait} from '../icons/storyMarks';

const esc = (value: unknown) => String(value).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]!));
export const PASSENGERS = '4,111';

// ── Mission Profile ──────────────────────────────────────────────────────────
export type ExpeditionMode = 'expedition' | 'story';
/** `expeditionMark` is `descent` from icons/insignia.ts, the mark the title already uses for an expedition. */
export function modeSelector(selected: ExpeditionMode, seenOpening: boolean, expeditionMark: string): string {
  const option = (mode: ExpeditionMode, art: string, name: string, text: string, tag = '') =>
    `<button id="mode-${mode}" data-expedition-mode="${mode}" aria-pressed="${selected === mode}"><span class="mode-art">${art}</span><span class="mode-copy"><b>${name}${tag}</b><span>${text}</span></span></button>`;
  return `<div class="mode-cards" role="group" aria-label="Mode">${
    option('expedition', expeditionMark, 'Expedition', 'Straight to the fight.')}${
    option('story', storyPortrait('purser'), 'Story Mode', seenOpening ? 'The ship promised that everyone lives.' : 'Wake in Pod 4112. The ship says everyone can live.')}</div>`;
}
/** Sits in .difficulty-actions, between Back and Begin, so it never adds a row. */
export const replayOpening = (on: boolean): string =>
  `<button id="story-replay-opening" class="quiet" aria-pressed="${on}"><i aria-hidden="true"></i>Replay full story</button>`;

// ── Dialogue plate ───────────────────────────────────────────────────────────
export type PlateSpeaker = 'purser' | 'pod' | 'hardware';
export type StoryPlate = Readonly<{
  speaker: PlateSpeaker; name: string; channel: string; mark?: StoryMark;
  /** Speech pages come from paginate(). A record is at most four printed lines on one page. */
  pages: readonly string[]; record?: readonly string[]; page: number;
  /** The printed line that carries the fact. Defaults to the last one. */
  proof?: number;
  /** Opened with E at an object. Otherwise E stays on the medkit and only Enter works. */
  physical: boolean;
  /** Prompt phase: the verb E performs, e.g. "Take Reactor Key 2". Replaces Continue. */
  action?: string;
}>;

/** Whole sentences packed to about two lines; only an overlong sentence breaks, at its last clause mark. */
export function paginate(text: string, max = 118): readonly string[] {
  const parts = (text.match(/[^.?!]+[.?!]+["”’]?\s*|[^.?!]+$/g) ?? [text]).flatMap(sentence => {
    const t = sentence.trim();
    if (t.length <= max) return [t];
    const at = Math.max(t.lastIndexOf(' — ', max), t.lastIndexOf(', ', max), t.lastIndexOf('; ', max));
    return at > 30 ? [t.slice(0, at + 2).trim(), t.slice(at + 2).trim()] : [t];
  });
  return parts.reduce<string[]>((pages, part) => {
    const last = pages[pages.length - 1];
    if (last !== undefined && last.length + part.length + 1 <= max) pages[pages.length - 1] = `${last} ${part}`;
    else pages.push(part);
    return pages;
  }, []);
}

const BEAT_MARKS: Readonly<Record<string, StoryMark>> = {'vault-life-tally': 'vault', 'okoro-key-2': 'key', 'relay-optical-bridge': 'patch',
  'pull-all-well': 'beacon', 'hull-cutaway-mimic': 'mimic', 'wake-interlock-strip': 'recorder', 'manual-shaft-collar': 'crank'};
/** Every plate one chamber beat needs, in order. The UI owns the index; only the last one calls interactStory().
 *  `reply` is PURSER's line for this room. Sector 11 has none, and that silence is the beat. */
export function beatPlates(beat: ActiveChamberBeat, reply?: StoryTransmission): readonly StoryPlate[] {
  const {spec, phase} = beat, mark = BEAT_MARKS[spec.id] ?? 'recorder';
  const object = {speaker: 'hardware', mark, channel: spec.objectTag, page: 0, physical: true} as const;
  // Sector 14: the crank ends the link, so PURSER's last words have to come before it.
  const lastWords = spec.id === 'manual-shaft-collar';
  if (phase === 'prompt') return [...(reply && lastWords ? transmissionPlates(reply, true) : []), {...object, name: spec.title, pages: [spec.promptDetail], action: spec.actionLabel}];
  const detailPages = spec.resultDetail ? paginate(spec.resultDetail).map((_, i, all) => ({...object, name: spec.resultHeadline, pages: all, page: i})) : [];
  const found: StoryPlate[] = spec.printout
    ? [{...object, name: spec.resultHeadline, pages: [''], record: spec.printout, proof: 1}, ...detailPages]
    : detailPages;
  return reply && !lastWords ? [...found, ...transmissionPlates(reply, true)] : found;
}
export function transmissionPlates(line: StoryTransmission, physical: boolean): readonly StoryPlate[] {
  return paginate(line.line).map((_, page, pages) => ({speaker: 'purser', name: line.speaker, channel: line.badge, pages, page, physical}));
}
export function plateBody(plate: StoryPlate, last = plate.page >= plate.pages.length - 1): string {
  const art = plate.speaker === 'hardware' ? storyMark(plate.mark ?? 'recorder') : storyPortrait(plate.speaker as StoryPortrait);
  const key = (cap: string) => `<kbd>${cap}</kbd>`;
  return `<span class="plate-portrait">${art}</span><span class="plate-copy"><span class="plate-channel">${esc(plate.channel)}</span><b class="plate-name">${esc(plate.name)}</b>${
    plate.record ? `<span class="plate-record">${plate.record.map((row, i) => `<span data-proof="${i === (plate.proof ?? plate.record!.length - 1)}">${esc(row)}</span>`).join('')}</span>` : `<span id="story-line" class="plate-line">${esc(plate.pages[plate.page])}</span>`}</span>
    <span class="plate-actions">${plate.action ? `<button id="story-act" class="plate-act">${key('E')} ${esc(plate.action)}</button><button id="skip-story">Skip ${key('↵')}</button></span>` : `${plate.pages.length > 1 ? `<span class="plate-pages" role="img" aria-label="Page ${plate.page + 1} of ${plate.pages.length}">${plate.pages.map((_, i) => `<i data-on="${i <= plate.page}"></i>`).join('')}</span>` : ''}${
    plate.physical && !last ? `<button id="story-next" class="plate-next">${key('E')} Next</button>` : ''}<button id="skip-story" aria-label="${last ? 'Continue' : 'Skip dialogue'}">${last ? `Continue ${plate.physical ? key('E') : ''}${key('↵')}` : `Skip ${key('↵')}`}</button></span>`}`;
}
export const stampBody = (text: string): string => `${storyMark('recorded')}<span id="story-line">${esc(text)}</span>`;

// ── World prompt ─────────────────────────────────────────────────────────────
export const worldPrompt = (mark: StoryMark, verb: string, hold: boolean): string =>
  `<span class="prompt-key"${hold ? ' data-hold' : ''}><kbd>E</kbd></span>${storyMark(mark)}<b>${hold ? 'Hold · ' : ''}${esc(verb)}</b><span class="prompt-skip"><kbd>↵</kbd> Skip</span>`;
export const groundedLamp = (): string => `<span class="grounded-lamp">${storyMark('lamp')}</span>`;

// ── HUD status ───────────────────────────────────────────────────────────────
export type StoryTruth = Readonly<{id: 'promise' | 'warned' | 'lethal' | 'knew' | 'offline' | 'unarmed' | 'armed'; text: string; mark: 'purser' | 'severed' | StoryMark}>;
/** `cleared` is run.completedNodeIds.length: every change lands after a clear, never on entry. */
export function storyTruth(cleared: number): StoryTruth {
  if (cleared >= 19) return {id: 'armed', text: 'Overload armed · No escape', mark: 'mimic'};
  if (cleared >= 16) return {id: 'unarmed', text: 'Overload not armed', mark: 'mimic'};
  if (cleared >= 14) return {id: 'offline', text: 'PURSER offline', mark: 'severed'};
  if (cleared >= 12) return {id: 'knew', text: 'PURSER knew before waking you', mark: 'purser'};
  if (cleared >= 11) return {id: 'lethal', text: 'Purge kills everyone', mark: 'mimic'};
  if (cleared >= 10) return {id: 'warned', text: 'New Earth warned', mark: 'beacon'};
  return {id: 'promise', text: 'PURSER: purge saves everyone', mark: 'purser'};
}
export const truthBody = (truth: StoryTruth): string =>
  `${truth.mark === 'purser' || truth.mark === 'severed' ? storyPortrait(truth.mark) : storyMark(truth.mark)}<span>${esc(truth.text)}</span>`;

// ── Cache & service comms strips ─────────────────────────────────────────────
const OFFICER_MARKS: Readonly<Record<string, StoryMark>> = {cryo: 'lindqvist', breacher: 'okoro', logistics: 'hale', arc: 'relay', pyro: 'reyes'};
const badge = (mark: StoryMark, text: string, state = '') => `<span class="comms-badge" data-state="${state}">${storyMark(mark)}${esc(text)}</span>`;
const strip = (channel: string, color: string, art: string, name: string, title: string, badges: string, line: string) =>
  `<aside class="cache-comms" data-channel="${channel}" style="--division:${color}" aria-label="${esc(`${name}. ${line}`)}"><span class="comms-art">${art}</span><span class="comms-copy"><span class="comms-head"><b>${esc(name)}</b>${title ? `<span>${esc(title)}</span>` : ''}${badges}</span><span class="comms-line">${esc(line)}</span></span></aside>`;
/** One speaker per Cache. PURSER takes the slot where a room's line has no beat to ride on (Sectors 1, 8 and 10). */
export const transmissionStrip = (line: StoryTransmission): string =>
  strip('purser', '#ffb454', storyPortrait('purser'), line.speaker, '', badge('beacon', line.badge, 'live'), line.line);
export function dispatchStrip(view: DivisionDispatchView): string {
  if (view.fiveSignatures) return `<aside class="cache-comms" data-channel="signed" style="--division:${view.color}" aria-label="For whoever gets this far. Okoro, Lindqvist, Reyes, Hale."><span class="comms-copy"><span class="comms-line">For whoever gets this far</span><span class="comms-signed">${(['okoro', 'lindqvist', 'reyes', 'hale'] as const).map(id => `<span>${storyMark(id)}${id[0].toUpperCase()}${id.slice(1)}</span>`).join('')}</span></span></aside>`;
  const art = storyMark(OFFICER_MARKS[view.division] ?? 'recorded');
  // "LAST POST: CHECKPOINT · 23:11" replaces the job title once the player has passed the room where they fell.
  const post = view.division === 'arc' ? undefined : view.lastPost?.replace(/^LAST POST:/i, 'Last post:');
  const tag = view.division === 'arc' ? badge('relay', view.telemetryOnly ? 'Local grid active' : 'Automatic', 'live')
    : post ? badge('post', post, 'post') : view.silent ? badge('carrier', 'No carrier') : badge('recorded', 'Recorded dispatch');
  return strip(view.telemetryOnly ? 'bus' : view.silent ? 'silent' : 'recorded', view.color, art, view.speaker, post ? '' : view.role, tag, view.silent ? 'Stamped issue only' : view.line);
}
export function serviceStationStrip(stamp: ServiceStationStamp, reward: 'healing' | 'supplies'): string {
  const silent = stamp.badge.includes('NO CARRIER') || stamp.badge.includes('SILENT') || stamp.badge.includes('NO VOICE');
  const mark: StoryMark = stamp.officer.includes('REYES') ? 'reyes' : reward === 'healing' ? 'lindqvist' : 'hale';
  const color = stamp.officer.includes('REYES') ? '#ff7a2e' : reward === 'healing' ? '#8ce6c3' : '#ffd063';
  const [name = stamp.officer, post = ''] = stamp.officer.split(' · ');
  const tag = stamp.badge.includes('NO CARRIER') ? badge('carrier', stamp.badge)
    : post.startsWith('LAST POST:') ? badge('post', post.replace(/^LAST POST:/i, 'Last post:'), 'post')
    : badge('recorded', stamp.badge);
  return strip(silent ? 'silent' : 'recorded', color, storyMark(mark), name, post.startsWith('LAST POST:') ? '' : post, tag, stamp.note);
}

// ── Cryopod opening ──────────────────────────────────────────────────────────
/** Four presses. The picture always shows the obstacle the next press removes. */
export function prologueScreen(step: AwakeningStepSpec): string {
  return `<section class="story-prologue" data-step="${step.id}" aria-labelledby="prologue-telemetry">${cradleWindow()}
    <div class="prologue-plate"><span class="prologue-steps" role="img" aria-label="Step ${step.index + 1} of 4">${[0, 1, 2, 3].map(i => `<i data-on="${i <= step.index}"></i>`).join('')}</span>
    <div class="prologue-copy" aria-live="polite" aria-atomic="true"><p id="prologue-telemetry" class="prologue-telemetry">${esc(step.telemetry)}</p><p class="prologue-detail">${esc(step.detail)}</p></div>
    <div class="prologue-actions"><button id="story-step" class="primary"><kbd>E</kbd> ${esc(step.actionLabel)}</button><button id="story-skip-opening" class="quiet"><kbd>Esc</kbd> Skip opening</button></div></div></section>`;
}

// ── Sector 19 ────────────────────────────────────────────────────────────────
export function storyDestroyPanel(saved: boolean): string {
  const object = (id: string, art: string, title: string, text: string) => `<li data-object="${id}">${art}<span><b>${title}</b><span>${text}</span></span></li>`;
  return `<section class="panel result-panel destroy-panel story-consent screen-enter" data-reward-step="destroy" aria-labelledby="consent-title" aria-describedby="consent-facts">
    <span class="eyebrow">Manual reactor control / Overload not armed</span><h2 id="consent-title">Destroy the ship?</h2>
    <p class="consent-count"><b>${PASSENGERS}</b><span>Passengers alive</span></p>
    <ul class="consent-objects">${object('key-1', keyBarrel(true), 'Key 1 turned', '23:08 · E. Reyes')}${object('key-2', keyBarrel(false), 'Key 2 ready', 'Okoro’s key, in your hand')}${object('receipt', wakeReceipt(), 'Wake receipt', '1,306 queries · Survivors 0')}</ul>
    <p id="consent-facts" class="consent-facts">New Earth has your warning. PURSER knew no one would survive when it woke you and promised they would. <strong>Overload destroys every deck. It kills them and you.</strong></p>
    <div class="consent-actions"><button id="menu" class="secondary destroy-alternative">Not yet · return to title${saved ? '<small>Your run is saved here</small>' : ''}</button><button id="destroy-ship" class="primary">Destroy ship</button></div></section>`;
}

// ── Debrief ──────────────────────────────────────────────────────────────────
/** Pass storyFailureStamp(depth, cleared): dying during the Sector 10 uplink still reads "not warned". */
export function deathStamp(stamp: StoryFailureStamp): string {
  return `<p class="record-stamp"><b>${esc(stamp.header)}</b>${stamp.outcome.split(' / ').map(part => `<span>${esc(part)}</span>`).join('')}</p>`;
}
export function storyEndingEpilogue(): string {
  const vessel = (name: string, status: string, state: 'lost' | 'unverified') =>
    `<li data-vessel-state="${state}"><b>${esc(name)}</b><span>${esc(status)}</span></li>`;
  return `<aside class="story-epilogue" aria-label="Landfall Station approach board"><div class="epilogue-head"><span class="epilogue-zero"><span>Passengers alive</span><b>0</b></span><span class="epilogue-station">Landfall Station · Inbound corridor</span></div><ul class="epilogue-board">${vessel('MCV-08 Meridian', 'Destroyed · Warning verified', 'lost')}${vessel('MV Accord', 'Unverified', 'unverified')}${vessel('MV Solstice', 'Unverified', 'unverified')}</ul></aside>`;
}
