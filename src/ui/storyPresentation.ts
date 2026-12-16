import {getChamberBeat, getClosingLessons, getDamageCredit, getSuitCredit, isStoryModeGame} from './gameAdapter';
import type {DepthGame} from '../DepthGame';
import type {StoryRoom} from '../game/roguelike/storyRooms';
import {storySectorFor} from '../game/roguelike/storyScript';
import {generateRun} from '../game/roguelike/run';
import {ROOM_STORY_ROUTE} from '../game/roguelike/storyRooms';
import {lessonChips} from './lessonChips';
import {CARD_ICONS} from './cardFace';
import {icon} from './icons';

/** A single actionable line; authored objectives remain verbatim in the record. */
export function combatObjective(id: string | undefined, fallback: string): string {
  const actions: Record<string, string> = {
    'awakening-bay': 'Restore communications.', 'passenger-vault': 'Clear the occupied pod rows.',
    'residential-gallery': 'Fight through the doorways.', 'communal-atrium': 'Clear a path to security.',
    'crew-checkpoint': 'Break the fortified checkpoint.', 'armory': 'Defeat the armory elite.',
    'freight-hold': 'Clear the colony supplies.', 'breached-loading-bay': 'Fight around the sealed breach.',
    'relay-racks': 'Clear aisles. Restore the relay.', 'transmission-chamber': 'Defend the warning uplink.',
    'diagnostic-gallery': 'Clear threats · details after clear.',
    'safety-interlock-station': 'Clear threats · details after clear.',
    'coolant-plant': 'Descend through the coolant pumps.', 'service-shaft-landing': 'Reach the lower decks.',
    'infested-workshop': 'Clear the converted workshop.', 'swarm-junction': 'Break the reactor guard swarm.',
    'shielding-gate': 'Clear the last defensive line.', 'containment-annulus': 'Reach the manual controls.',
    'manual-control-chamber': 'Clear threats. Choose at controls.', 'overload-floor': 'Defend the overload sequence.',
  };
  return actions[id ?? ''] ?? fallback;
}

/** Only irreversible-state and passenger warnings earn persistent combat space. */
export function combatStoryWarning(room: StoryRoom | undefined): string {
  if (!room) return '';
  const warning = room.objective.match(/Overload is NOT armed\.|PASSENGERS ALIVE\..*|No escape\..*/)?.[0] ?? '';
  return room.templateId === 'containment-annulus' ? `PASSENGERS ALIVE. ${warning}` : warning;
}

const escape = (text: string) => text.replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]!));
const recordText = (room: StoryRoom, storyMode = false, revealDetails = true) => {
  const sector = storyMode ? storySectorFor(room.templateId) : undefined;
  const objective = sector?.objective ?? room.objective;
  if (!revealDetails) return `<p class="record-objective">${escape(objective)}</p>`;
  const story = sector?.vignette ?? room.story;
  const trace = sector?.crewTrace ? `<p class="record-story"><b>${escape(sector.crewTrace)}</b></p>` : '';
  return `<p class="record-objective">${escape(objective)}</p>${story ? `<p class="record-story">${escape(story)}</p>` : ''}${trace}`;
};

/** Native clear boundaries show one line: the room, the first payments as icons with counts, a Log and a dismiss. The words live in the Log. */
export function clearRoomRecord(game: DepthGame): string {
  const room = game.storyRoom;
  const storyMode = isStoryModeGame(game);
  const sector = storyMode && room ? storySectorFor(room.templateId) : undefined;
  const lessons = getClosingLessons(game);
  const payment = lessons.length ? `<div class="record-first-payment" role="status">${lessonChips(lessons)}</div>` : '';
  const dismiss = `<button id="skip-clear-record" class="quiet cf-icon-btn" aria-label="Dismiss room record" title="Dismiss">${CARD_ICONS.close}</button>`;
  if (!room) return payment ? `<aside class="room-record"><span class="record-title"><b>Sector Clear</b></span>${payment}</aside>` : '';
  if (!['reward', 'route'].includes(game.status) || !game.expedition.run.completedNodeIds.includes(game.node.id)) return '';
  // Weapons are one entry against many cards and would lead most rooms: the third place is kept for a card the player picked,
  // and a card that paid in armor instead of damage is named after it.
  const rows = getDamageCredit(game, 'room'), top = rows.filter(row => row.share >= .05).slice(0, 3);
  const picked = rows.find(row => row.key.startsWith('boon:') && row.share >= .01);
  const promoted = picked && !rows.slice(0, 3).includes(picked) ? picked : undefined;
  if (picked && !top.includes(picked)) top.splice(Math.min(2, top.length), 1, picked);
  const restored = getSuitCredit(game, 'room')[0];
  const parts = [...top.map(row => `${row === promoted ? 'Your card: ' : ''}${escape(row.name)} ${Math.round(row.share * 100)}%`), ...(restored ? [`${escape(restored.name)} restored ${restored.amount} ${restored.kind}`] : [])];
  const credit = parts.length ? `<p class="record-credit"><span class="room-credit">${top.length ? 'Top damage: ' : ''}${parts.join(' · ')}</span></p>` : '';
  const said = lessons.length ? `<p class="record-payments">${lessons.map(lesson => escape(lesson.text)).join(' · ')}</p>` : '';
  const storyLine = sector?.vignette ?? room.story;
  const traceLine = sector?.crewTrace ? `<p class="record-story"><b>${escape(sector.crewTrace)}</b></p>` : '';
  const postStamp = sector?.interaction?.timing === 'post-clear' ? `<span class="record-story-stamp">${escape(sector.interaction.stamp)}</span>` : '';
  return `<aside class="room-record" aria-label="Room clear record"><span class="record-title"><b>${icon('check')}${payment?'Sector clear':'Cleared'}</b> ${escape(room.name)}${postStamp}</span>${payment}<details class="record-context"><summary aria-label="Room log">${CARD_ICONS.log} Room log</summary><div class="record-log">${said}${credit}${storyLine ? `<p class="record-story">${escape(storyLine)}</p>` : ''}${traceLine}<p class="record-objective">${escape(sector?.objective ?? room.objective)}</p><p class="record-status">${escape(game.storyStatus)}</p></div></details>${dismiss}</aside>`;
}

/** Skipping a beat never removes it from the pause archive, including on Continue. */
export function pauseRoomRecords(game: DepthGame): string {
  if (!game.storyRoom) return '';
  const storyMode = isStoryModeGame(game);
  const visited = new Set(generateRun(game.expedition.run.seed, game.expedition.run.version, game.expedition.run.roomOrder).nodes.filter(node => node.id === game.node.id || game.expedition.run.completedNodeIds.includes(node.id)).map(node => node.templateId));
  const records = ROOM_STORY_ROUTE.filter(room => visited.has(room.templateId));
  const current = records.find(room => room.templateId === game.node.templateId);
  const earlier = records.filter(room => room !== current);
  const beat = storyMode ? getChamberBeat(game) : null;
  const currentCleared = !storyMode || (game.expedition.run.completedNodeIds.includes(game.node.id) && !(beat?.spec.timing === 'post-clear' && beat.phase === 'prompt'));
  const entry = (room: StoryRoom) => `<details><summary>${room===current?'Current room':escape(room.name)}</summary>${recordText(room, storyMode, room!==current || currentCleared)}</details>`;
  return `<section class="room-record-archive" aria-label="Room records"><h3>Room records</h3>${current ? entry(current) : ''}${earlier.length ? `<details class="earlier-records"><summary>Earlier records · ${earlier.length}</summary>${earlier.map(room => entry(room)).join('')}</details>` : ''}</section>`;
}
