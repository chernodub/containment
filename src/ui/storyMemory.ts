/**
 * Versioned UI preferences and Hades-style run-to-run narrative memory for Opt-in Story Mode.
 *
 * Kept strictly separate from `RunCheckpoint` (`containment-depth:run:v1`) so run saves remain
 * deterministic, bounded, and 100% backward-compatible.
 */
import type { StorageLike } from '../game/roguelike/checkpoints';

export const STORY_MODE_PREF_KEY = 'containment.storyMode.v1';
export const STORY_MEMORY_KEY = 'containment.story.v1';

const MAX_TRACKED_BEATS = 64;
const MAX_TRACKED_LINES = 256;

export type StoryMemoryRecord = Readonly<{
  version: 1;
  attempts: number;
  victories: number;
  replayFullStory: boolean;
  seenBeats: readonly string[];
  heardLines: readonly string[];
}>;

export const DEFAULT_STORY_MEMORY: StoryMemoryRecord = Object.freeze({
  version: 1,
  attempts: 0,
  victories: 0,
  replayFullStory: false,
  seenBeats: Object.freeze([]),
  heardLines: Object.freeze([]),
});

function sanitizeStringList(value: unknown, limit: number): readonly string[] {
  if (!Array.isArray(value)) return Object.freeze([]);
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (typeof item !== 'string' || !item.length || item.length > 96 || seen.has(item)) continue;
    seen.add(item);
    out.push(item);
    if (out.length >= limit) break;
  }
  return Object.freeze(out);
}

export function loadStoryModeEnabled(storage: Pick<StorageLike, 'getItem'> | null | undefined): boolean {
  try {
    return storage?.getItem(STORY_MODE_PREF_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveStoryModeEnabled(
  storage: Pick<StorageLike, 'setItem'> | null | undefined,
  enabled: boolean,
): boolean {
  try {
    if (!storage) return false;
    storage.setItem(STORY_MODE_PREF_KEY, enabled ? '1' : '0');
    return true;
  } catch {
    return false;
  }
}

export function loadStoryMemory(storage: Pick<StorageLike, 'getItem'> | null | undefined): StoryMemoryRecord {
  try {
    const raw = storage?.getItem(STORY_MEMORY_KEY);
    if (!raw || raw.length > 32_768) return DEFAULT_STORY_MEMORY;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return DEFAULT_STORY_MEMORY;
    const rec = parsed as Record<string, unknown>;
    if (rec.version !== 1) return DEFAULT_STORY_MEMORY;
    const attempts = typeof rec.attempts === 'number' && Number.isInteger(rec.attempts) && rec.attempts >= 0
      ? Math.min(rec.attempts, 999_999)
      : 0;
    const victories = typeof rec.victories === 'number' && Number.isInteger(rec.victories) && rec.victories >= 0
      ? Math.min(rec.victories, 999_999)
      : 0;
    return Object.freeze({
      version: 1,
      attempts,
      victories,
      replayFullStory: rec.replayFullStory === true,
      seenBeats: sanitizeStringList(rec.seenBeats, MAX_TRACKED_BEATS),
      heardLines: sanitizeStringList(rec.heardLines, MAX_TRACKED_LINES),
    });
  } catch {
    return DEFAULT_STORY_MEMORY;
  }
}

export function saveStoryMemory(
  storage: Pick<StorageLike, 'setItem'> | null | undefined,
  record: StoryMemoryRecord,
): boolean {
  try {
    if (!storage) return false;
    storage.setItem(STORY_MEMORY_KEY, JSON.stringify(record));
    return true;
  } catch {
    return false;
  }
}

export function setReplayFullStory(
  storage: Pick<StorageLike, 'setItem'> | null | undefined,
  record: StoryMemoryRecord,
  replayFullStory: boolean,
): StoryMemoryRecord {
  if (record.replayFullStory === replayFullStory) return record;
  const next: StoryMemoryRecord = Object.freeze({ ...record, replayFullStory });
  saveStoryMemory(storage, next);
  return next;
}

export function recordStoryAttempt(
  storage: Pick<StorageLike, 'setItem'> | null | undefined,
  record: StoryMemoryRecord,
): StoryMemoryRecord {
  const next: StoryMemoryRecord = Object.freeze({
    ...record,
    attempts: Math.min(999_999, record.attempts + 1),
  });
  saveStoryMemory(storage, next);
  return next;
}

export function recordStoryVictory(
  storage: Pick<StorageLike, 'setItem'> | null | undefined,
  record: StoryMemoryRecord,
): StoryMemoryRecord {
  const next: StoryMemoryRecord = Object.freeze({
    ...record,
    victories: Math.min(999_999, record.victories + 1),
  });
  saveStoryMemory(storage, next);
  return next;
}

export function recordSeenStoryBeats(
  storage: Pick<StorageLike, 'setItem'> | null | undefined,
  record: StoryMemoryRecord,
  beatIds: readonly string[],
): StoryMemoryRecord {
  const missing = beatIds.filter((id) => id && !record.seenBeats.includes(id));
  if (!missing.length) return record;
  const next: StoryMemoryRecord = Object.freeze({
    ...record,
    seenBeats: sanitizeStringList([...record.seenBeats, ...missing], MAX_TRACKED_BEATS),
  });
  saveStoryMemory(storage, next);
  return next;
}

export function recordHeardStoryLine(
  storage: Pick<StorageLike, 'setItem'> | null | undefined,
  record: StoryMemoryRecord,
  lineId: string,
): StoryMemoryRecord {
  if (!lineId || record.heardLines.includes(lineId)) return record;
  const trimmed = record.heardLines.length >= MAX_TRACKED_LINES
    ? record.heardLines.slice(record.heardLines.length - MAX_TRACKED_LINES + 1)
    : record.heardLines;
  const next: StoryMemoryRecord = Object.freeze({
    ...record,
    heardLines: Object.freeze([...trimmed, lineId]),
  });
  saveStoryMemory(storage, next);
  return next;
}

export function shouldPlayOpeningBreakout(record: StoryMemoryRecord): boolean {
  return record.replayFullStory || !record.seenBeats.includes('awakening-breakout');
}

export function condensedBeatsForRun(record: StoryMemoryRecord): ReadonlySet<string> {
  return record.replayFullStory ? new Set<string>() : new Set<string>(record.seenBeats);
}
