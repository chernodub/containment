import { dialogueId } from '../../game/campaign/dialogue';
import type { CampaignFrame } from '../../game/campaign/Meridian';

const key = 'meridian.replay.v1';
const seen = new Set<string>();
export let skipSeen = false;
try {
  const saved = JSON.parse(localStorage.getItem(key) ?? 'null');
  skipSeen = saved?.skip === true;
  if (Array.isArray(saved?.lines)) for (const id of saved.lines) if (typeof id === 'string') seen.add(id);
} catch { /* Optional preference. */ }

function save() {
  try { localStorage.setItem(key, JSON.stringify({skip: skipSeen, lines: [...seen]})); }
  catch { /* Keep this session's choices. */ }
}

export function toggleReplay() {
  skipSeen = !skipSeen;
  save();
}

/** Only skip previously displayed takes. Never skip a whole exchange across
 * a branch, a hold, a silent beat or the final instruction at a control. */
export function replayLine(frame: CampaignFrame) {
  const id = dialogueId(frame.line);
  if (!id) return false;
  if (seen.has(id)) return skipSeen && frame.lineAge < .5 &&
    (!frame.action || frame.lineIndex < (frame.current?.lines?.length ?? 0) - 1);
  if (frame.lineAge >= .5) {
    seen.add(id);
    save();
  }
  return false;
}
