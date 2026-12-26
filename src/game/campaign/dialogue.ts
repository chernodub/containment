import type { CampaignFrame } from './Meridian';
import { MEMORIAL, RECEIVING, tapes } from './recordings';
import { CHAPTERS, sceneFor, type Beat, type Line, type SceneStage } from './screenplay';
import type { StoryTemplateId } from '../roguelike/storyRooms';

type Take = Readonly<{
  id: string;
  speaker: string;
  text: string;
  room: StoryTemplateId | null;
  stage: SceneStage | 'archive';
}>;

// The script and transcript share the actual Line tuples. Index by identity
// so even two readings of PURSER's “Yes.” can carry different performances.
const takes: Take[] = [];
const lineIds = new Map<Line, string>();
const ahead = new Map<Beat | Line | StoryTemplateId, readonly string[]>();
const recordings = new Map<string, readonly string[]>();
const none: readonly string[] = [];

function indexScene(room: StoryTemplateId, stage: SceneStage, beats: readonly Beat[], matron = false) {
  const ids: string[] = [];
  for (const beat of beats) {
    beat.lines?.forEach((line, index) => {
      const id = `${matron && beat.id === 'warden-lock' ? 'matron-lock' : beat.id}-${index}`;
      const [speaker, text] = line;
      takes.push({id, speaker, text, room, stage});
      lineIds.set(line, id);
      ids.push(id);
    });
  }
  // Keep the next two takes ready through combat, held prompts and silent
  // physical beats. These windows are shared by every frame of the scene.
  if (stage !== 'before') ahead.set(room, ids.slice(0, 2));
  let cursor = 0;
  for (const beat of beats) {
    for (const line of beat.lines ?? []) {
      cursor++;
      ahead.set(line, ids.slice(cursor, cursor + 2));
    }
    ahead.set(beat, ids.slice(cursor, cursor + 2));
  }
}

for (const room of Object.keys(CHAPTERS) as StoryTemplateId[]) {
  for (const stage of ['before', 'after', 'authorization', 'finale'] as const) {
    const beats = sceneFor(room, stage);
    if (beats) indexScene(room, stage, beats);
  }
}
indexScene('armory', 'before', sceneFor('armory', 'before', 'matron')!, true);

// Embarkation tapes are the exact messages heard by the mercenary. New
// Earth's final transmission is split across the two closing shots.
for (const [depth, name, , text] of tapes) {
  const id = 'log-' + depth;
  const parts = depth === 20 ? MEMORIAL : [text];
  const shared = parts.map(part => takes.find(take => take.room && take.text === part && take.speaker.includes(name))?.id);
  if (shared.every(part => part !== undefined)) {
    recordings.set(id, shared);
  } else {
    const speaker = name === 'Receiving desk' ? RECEIVING : name;
    takes.push({id, speaker, text, room: null, stage: 'archive'});
    recordings.set(id, [id]);
  }
}

/** Source list for the offline recording session, including both Armory routes. */
export const DIALOGUE_TAKES: readonly Take[] = takes;
export const dialogueId = (line: Line | undefined) => line ? lineIds.get(line) ?? null : null;
export const recordingIds = (id: string) => recordings.get(id) ?? none;
export const upcomingDialogue = (scene: CampaignFrame | undefined) =>
  scene ? ahead.get(scene.line ?? scene.current ?? scene.room) ?? none : none;
