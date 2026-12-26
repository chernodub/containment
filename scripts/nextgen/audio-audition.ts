import { ABILITY_CATALOG } from '../../src/game/abilities/catalog';
import type { AbilityEventPhase, AbilityId } from '../../src/game/abilities/contract';
import { ALERTS, type AlertCue } from '../../src/game/audio/alertCues';
import { AudioSystem } from '../../src/game/audio/AudioSystem';
import { AUDIO_BUSES } from '../../src/game/audio/MixEngine';
import type { UiCue } from '../../src/game/audio/contract';
import { DEFAULT_MASTER_VOLUME } from '../../src/game/audio/preferences';
import { UI_CUES } from '../../src/game/audio/uiCues';
import { dialogueId, recordingIds, upcomingDialogue } from '../../src/game/campaign/dialogue';
import { Meridian } from '../../src/game/campaign/Meridian';
import { tapes } from '../../src/game/campaign/recordings';
import { AI, DISH, sceneFor, type SceneStage } from '../../src/game/campaign/screenplay';
import { WEAPONS } from '../../src/game/combat/catalog';
import { CombatSystem } from '../../src/game/combat/CombatSystem';
import type { WeaponId } from '../../src/game/combat/types';
import type { StandardEnemyId } from '../../src/game/enemies/types';
import { ROOM_STORY_ROUTE } from '../../src/game/roguelike/storyRooms';

if (!import.meta.env.DEV) throw new Error('Audio rehearsal is a Vite development entry only.');

// Exercise only the game director. No separate sample player, storage or game instance.
const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const input = (id: string) => el<HTMLInputElement>(id);
const select = (id: string) => el<HTMLSelectElement>(id);
const button = (id: string) => el<HTMLButtonElement>(id);
const click = (id: string, action: () => void) => button(id).addEventListener('click', action);
const text = (id: string, value: string) => { if (el(id).textContent !== value) el(id).textContent = value; };
const phases: AbilityEventPhase[] = ['cast', 'impact', 'tick', 'end', 'burst', 'link', 'dash-start', 'dash-end', 'denied', 'ready', 'overdrive-ready'];
const volume = { master: DEFAULT_MASTER_VOLUME, music: .38, effects: .8, voice: 1 };
const audio = new AudioSystem(volume);
const script = new Meridian();
const combat = new CombatSystem();
combat.enableUnlimitedReserves();

for (const [id, values] of Object.entries({
  ability: Object.keys(ABILITY_CATALOG), phase: phases, ui: UI_CUES, alert: Object.keys(ALERTS),
})) for (const value of values) select(id).add(new Option(value, value));
for (const weapon of Object.values(WEAPONS)) select('weapon').add(new Option(weapon.label, weapon.id));
select('weapon').value = combat.snapshot.weaponId;
ROOM_STORY_ROUTE.forEach((room, i) => select('room').add(new Option(`${i + 1} · ${room.name}`, room.templateId)));
for (const [depth, name, job] of tapes) select('tape').add(new Option(`${name} · ${job}`, 'log-' + depth));

function options() {
  const selected = select('mode').value, story = selected === 'meridian';
  const room = ROOM_STORY_ROUTE[select('room').selectedIndex];
  el('room-options').hidden = !story && !['expedition', 'infinite', 'intermission'].includes(selected);
  el('script-options').hidden = !story;
  el('guard-options').hidden = !story || room.templateId !== 'armory';
  el('wave-options').hidden = selected !== 'infinite';
  select('stage').replaceChildren();
  for (const stage of ['before', 'combat', 'after', 'authorization', 'finale'] as const) {
    if (stage === 'combat' || sceneFor(room.templateId, stage)?.length) select('stage').add(new Option(stage, stage));
  }
}
for (const id of ['mode', 'room']) select(id).addEventListener('change', options);
options();

function level(parent: string, name: string, value: number, change: (value: number) => void) {
  const label = document.createElement('label'), slider = document.createElement('input'), output = document.createElement('output');
  label.textContent = name[0].toUpperCase() + name.slice(1);
  slider.type = 'range'; slider.value = String(Math.round(value * 100)); slider.id = parent + '-' + name;
  output.htmlFor.add(slider.id);
  output.textContent = slider.value + '%';
  slider.oninput = () => { output.textContent = slider.value + '%'; change(slider.valueAsNumber / 100); };
  label.append(slider, output); el(parent).append(label);
}
function volumes() {
  audio.setVolumes({...volume, master: input('mute').checked ? 0 : volume.master, voice: input('mute-voice').checked ? 0 : volume.voice});
}
for (const key of ['master', 'music', 'effects', 'voice'] as const) {
  level('volumes', key, volume[key], value => { volume[key] = value; volumes(); });
}
for (const bus of AUDIO_BUSES) level('buses', bus, 1, value => audio.setBusVolume(bus, value));
input('mute').onchange = input('mute-voice').onchange = volumes;
input('large').onchange = () => el('captions').classList.toggle('large', input('large').checked);

let mode = '', paused = false, firing = false;
let depth = 0, ended: SceneStage | undefined;
const listener = () => ({x: input('listener').valueAsNumber, y: 440});
const target = () => ({x: listener().x + input('offset').valueAsNumber, y: 440});
const live = () => !!mode && !paused;
const fighting = () => mode === 'expedition' || mode === 'infinite' || mode === 'meridian' && !script.quiet && (!ended || ended === 'before');

function controls() {
  button('pause').disabled = !live();
  button('resume').disabled = !paused || !mode;
  button('stop').disabled = !mode;
  el<HTMLFieldSetElement>('combat').disabled = !live() || !fighting();
  el<HTMLFieldSetElement>('feedback').disabled = !live();
  el('archive').hidden = mode !== 'headquarters';
  button('listen').disabled = !live();
  el('story').hidden = !script.quiet || !mode;
  el('captions').hidden = el('archive').hidden && el('story').hidden;
  button('act').disabled = button('next').disabled = button('skip').disabled = !live();
}
function captions() {
  text('speaker', script.line?.[0] ?? '');
  text('line', script.line?.[1] ?? '');
  button('review').disabled = !script.line;
  button('next').disabled = button('skip').disabled = !script.line || paused;
  const action = script.action;
  el('act').hidden = !action; el('hold').hidden = !action?.turnKey;
  if (action) text('act', action.verb + (action.turnKey ? ' · Hold Y' : ' · X'));
}
function sustain(on: boolean) {
  firing = on; button('burst').setAttribute('aria-pressed', String(on));
  text('burst', on ? 'Cease fire' : 'Start sustained fire');
}

// The screenplay owns line timing, held actions and silence, even with sound off.
function sync() {
  const room = ROOM_STORY_ROUTE[depth], beat = script.current, battle = fighting();
  const after = ended === 'finale', front = mode === 'headquarters' || mode === 'menu';
  audio.setCombatState({
    scoreScene: front ? 'menu' : mode === 'dead' ? 'dead' : battle || script.quiet ? 'combat' : 'intermission',
    roomId: room.templateId, roomListener: beat?.shot ?? listener(),
    campaignBeat: mode === 'meridian' ? after ? 'aftermath' : script.beat : undefined,
    infiniteWave: mode === 'infinite' ? Math.max(1, Math.floor(input('wave').valueAsNumber || 1)) : undefined,
    infinitePressure: mode === 'infinite' ? select('pressure').value : undefined,
    intensity: battle ? input('intensity').valueAsNumber : 0, danger: battle ? input('danger').valueAsNumber : 0,
    boss: battle && input('boss').checked, overdrive: battle && input('overdrive').checked,
    hostileTimeScale: battle && input('slow').checked ? .3 : 1, paused,
  });
  const mix = after || script.destroyed ? 'silence' : !beat ? 'normal' : script.stage === 'finale' ? 'finale'
    : script.opening && ['sealed', 'cracked', 'opening'].includes(script.beat) ? 'pod'
    : depth >= 14 || depth === 13 && script.beat !== 'shaft-eye' ? 'isolated' : 'quiet';
  const source = beat?.action?.site ?? beat?.shot;
  audio.syncCampaign(script.lineIndex === 0 ? beat?.cue ?? null : null, script.revision, mix,
    source ? (source.x - listener().x) / 460 : 0, script.line?.[0] === AI);
  audio.syncDialogue(dialogueId(script.line), script.lineAge, paused, upcomingDialogue(mode === 'meridian' && !ended ? script : undefined));
}

function start() {
  audio.stopReview(); audio.syncDialogue(null, 0, true, []); audio.setEnvironment(null);
  audio.resumeAll();
  audio.syncCampaign(null, 0, 'normal');
  sustain(false);
  paused = false; ended = undefined;
  mode = select('mode').value; depth = select('room').selectedIndex;
  const room = ROOM_STORY_ROUTE[depth];
  script.armoryGuard = select('guard').value as 'matron' | 'warden';
  script.enter(room.templateId, mode === 'meridian' ? select('stage').value as SceneStage | 'combat' : 'combat');
  audio.setHeadquarters(mode === 'headquarters');
  sync();
  if (script.quiet || fighting()) audio.setEnvironment(room.environment);
  if (mode === 'dead') { audio.playUi('death'); audio.pauseMusic(); }
  else audio.resumeMusic();
  if (mode === 'intermission') audio.playUi('room-clear');
  if (fighting()) audio.playUi('room-enter');
  text('scene-name', select('mode').selectedOptions[0].text + (el('room-options').hidden ? '' : ' · ' + room.name));
  text('status', 'Scene running. Escape pauses or resumes playback.');
  controls(); captions();
  if (script.quiet) el('captions').focus({preventScroll: true});
}
click('unlock', async () => {
  if (audio.needsGesture) {
    button('unlock').disabled = true;
    text('status', 'Preparing local audio…');
    audio.pauseAll();
    const unlocked = await audio.unlock();
    button('unlock').disabled = false;
    if (!unlocked) { text('status', 'Audio unavailable. Choose Start scene to retry.'); return; }
    if (document.hidden) { text('status', 'Ready. Choose Start scene to play.'); return; }
  }
  start();
});
function pause() {
  if (!live()) return;
  sustain(false); script.cancelTurn(); paused = true; audio.pauseAll();
  el<HTMLProgressElement>('hold').value = 0;
  controls(); text('status', 'Paused.');
}
async function resume() {
  if (!paused || !mode) return;
  if (audio.needsGesture && !await audio.unlock()) { text('status', 'Audio unavailable. Choose Resume to retry.'); return; }
  if (!paused || !mode || document.hidden) return;
  audio.stopReview(); paused = false; sync();
  if (mode === 'dead') audio.pauseMusic();
  controls(); if (script.quiet) captions(); text('status', 'Scene resumed.');
}
click('pause', pause); click('resume', resume);
click('stop', () => {
  pause(); audio.stopReview(); audio.syncDialogue(null, 0, true, []); audio.setEnvironment(null);
  mode = ''; controls(); text('scene-name', ''); text('status', 'Stopped.'); text('readout', 'Mixer idle');
});
document.addEventListener('visibilitychange', () => { if (document.hidden) { audio.stopReview(); pause(); } });
window.addEventListener('pagehide', () => audio.destroy());

function review(ids: readonly string[]) {
  audio.stopReview();
  if (audio.voiceMuted) { text('status', 'Voices muted. The transcript remains available.'); return; }
  text('status', 'Playing recording.');
  audio.reviewDialogue(ids, (ok = true) => text('status', ok ? paused ? 'Paused.' : 'Recording ended.' : 'Recording unavailable.'));
}
click('review', () => {
  const id = dialogueId(script.line);
  if (id) { pause(); review([id]); }
});
click('listen', () => {
  const [, name, job, line] = tapes[select('tape').selectedIndex];
  text('speaker', name + ' · ' + job); text('line', line);
  review(recordingIds(select('tape').value));
});
click('end-review', () => audio.stopReview());

function tickScene(dt: number, cross = false) {
  const action = script.action;
  const result = script.tick(dt, action?.cross && !cross ? {x: -10000, y: -10000} : action?.site ?? listener());
  if (!result) return;
  ended = result;
  sync();
  if (result !== 'before') audio.setEnvironment(null);
  if (result === 'after') audio.playUi('room-clear');
  controls(); text('status', result === 'before' ? 'Combat active.' : 'Scene finished.');
}
function operate() {
  const action = script.action;
  if (!live() || !action || action.turnKey) return;
  if (action.cross) tickScene(0, true);
  else if (action.aimDish) script.aimDish(DISH.bearing);
  else script.use(action.site ?? listener());
}
click('next', () => script.advance(false)); click('skip', () => script.advance(true)); click('act', operate);
button('act').onpointerdown = event => {
  if (event.button !== 0 || !script.action?.turnKey) return;
  button('act').setPointerCapture(event.pointerId);
  script.beginTurn(listener());
};
button('act').onlostpointercapture = () => script.cancelTurn();
window.addEventListener('blur', () => script.cancelTurn());
window.addEventListener('keydown', event => {
  if (event.repeat || event.metaKey || event.ctrlKey || event.altKey || !mode) return;
  if (event.target instanceof HTMLSelectElement || event.target instanceof HTMLInputElement) return;
  if (event.code === 'Escape') { if (paused) resume(); else pause(); return; }
  if (paused || !script.quiet) return;
  const keyButton = event.target === button('act') && (event.code === 'Enter' || event.code === 'Space');
  if (script.action?.turnKey && (event.code === 'KeyY' || keyButton)) {
    event.preventDefault(); script.beginTurn(listener());
  } else if (event.code === 'KeyX') operate();
  else if (event.code === 'KeyC') script.advance(true);
  else if (event.code === 'Enter' && !(event.target instanceof HTMLButtonElement)) script.advance(false);
});
window.addEventListener('keyup', event => {
  if (['KeyY', 'Enter', 'Space'].includes(event.code)) script.cancelTurn();
});

function shoot() {
  const shot = combat.fire(0)[0];
  if (shot) audio.handleEffect({type: 'shot', weapon: shot.weaponId, heatFraction: shot.heatFraction, ...listener()}, listener());
}
select('weapon').onchange = () => combat.switchWeapon(select('weapon').value as WeaponId);
click('weapon-play', shoot); click('burst', () => sustain(!firing)); click('reload', () => combat.startReload());
click('explosion', () => audio.handleEffect({type: 'explosion', radius: 240, ...target()}, listener()));
for (const [id, type] of [['warning', 'enemy-warning'], ['attack', 'enemy-attack'], ['hit', 'hit'], ['kill', 'corpse']] as const) {
  click(id, () => {
    const enemy = select('enemy').value;
    const guardian = enemy === 'warden' || enemy === 'matron' ? enemy : undefined;
    const family = guardian === 'warden' ? 'brute' : guardian === 'matron' ? 'carrier' : enemy as StandardEnemyId;
    audio.handleEffect({type, id: 1, family, guardian, durationMs: 650, weapon: combat.snapshot.weaponId,
      contact: 'damage', damage: 22, ...target()}, listener());
  });
}
click('ability-play', () => {
  const ability = select('ability').value as AbilityId, definition = ABILITY_CATALOG[ability];
  const phase = select('phase').value as AbilityEventPhase;
  audio.handleEffect({type: 'ability', ...listener(), ability: {
    ability, phase, rig: definition.rig, slot: definition.slot, element: definition.element, entityId: 1,
    durationMs: phase === 'cast' ? definition.castMs : definition.durationMs, targetX: target().x, targetY: target().y,
  }}, listener());
});
click('ui-play', () => audio.playUi(select('ui').value as UiCue));
click('alert-play', () => audio.playAlert(select('alert').value as AlertCue, input('offset').valueAsNumber / 550));
for (const cue of ['freeze', 'shatter', 'reactor'] as const) click(cue, () => audio.playElemental(cue));

let previous = performance.now(), updateAt = 0, revision = -1;
function frame(now: number) {
  const dt = Math.min(.1, Math.max(0, now - previous) / 1000);
  previous = now;
  if (live()) {
    if (script.quiet) tickScene(dt);
    if (script.revision !== revision) { revision = script.revision; captions(); }
    if (script.action?.turnKey) el<HTMLProgressElement>('hold').value = script.progress;
    sync();
    if (fighting()) {
      combat.update(dt * 1000, firing);
      if (firing) shoot();
      combat.reloadIfEmpty();
      const state = combat.snapshot;
      audio.syncCombat(state);
      text('ammo', state.reloading ? 'Reloading' : `${state.magazine} / ${state.magazineCapacity}`);
    }
  }
  if (mode && now >= updateAt) {
    updateAt = now + 150;
    const score = audio.scoreDiagnostics, voice = audio.dialogueCursor;
    const movement = score.active ?? (score.suspended ? 'held' : score.requested ? 'loading' : 'silence');
    text('readout', [
      `Score ${movement} ${score.position.toFixed(1)}s`, `${(score.bytes / 1048576).toFixed(1)} MiB`,
      score.pending.length && 'Loading ' + score.pending.join(', '), score.failed.length && 'Missing ' + score.failed.join(', '),
      script.quiet && script.beat, voice && `Speech ${voice.time.toFixed(1)} / ${voice.duration.toFixed(1)}s`,
      `${audio.diagnostics.voices} active sources`,
    ].filter(Boolean).join(' · '));
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
