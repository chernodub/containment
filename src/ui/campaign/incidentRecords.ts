import { storyRoomFor } from '../../game/roguelike/storyRooms';
import { escapeHtml } from '../screens/initialTemplates';

/** Both the Expedition panel and the in-world key show the original receipts. */
export const rescueSummary = 'New Earth received the warning. The patrol arrives three days too late. Without steering, Meridian will land the boarders in town.';
export const incidentRecords = (['diagnostic-gallery', 'safety-interlock-station'] as const).map(id => {
  const {name, story} = storyRoomFor(id)!;
  return `<details class="incident" name="incident-record"><summary>${escapeHtml(name)}</summary>${escapeHtml(story)}</details>`;
}).join('');
