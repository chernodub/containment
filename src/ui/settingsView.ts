import {GRAPHICS_OPTION_LABELS} from '../render/graphicsOptions';
import type {AudioPreferences} from '../game/audio/preferences';
import {isFullscreenActive, isFullscreenSupported} from './fullscreen';
import {icon} from './icons';
import type {UiPreferences} from './settings';
import {graphicsChoices} from './settings';
import './styles/settings.css';

const escape = (text: string): string => text.replace(/[&<>"']/g, character => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[character]!));
const percent = (value: number) => `${Math.round(value * 100)}%`;
/** Short console labels; the hint survives only as a native hover title. */
const playerOptions: Record<string, {label:string;hint:string}> = {
  bloom:{label:'Bloom',hint:'Soft glow around bright lights and energy.'},
  ambientOcclusion:{label:'Contact shadows',hint:'Darkens where objects meet the floor.'},
  lensEffects:{label:'Film grain',hint:'Edge shading, film grain and color fringe.'},
  distortion:{label:'Heat ripples',hint:'Bends the view around heat and explosions.'},
  atmosphere:{label:'Mist',hint:'Environmental particles and light shafts.'},
  dynamicLights:{label:'Combat lights',hint:'Weapons and abilities light nearby surfaces.'},
  shadows:{label:'World shadows',hint:'Lower quality draws simpler shadows.'},
  resolutionScale:{label:'Resolution scale',hint:'Lower values improve speed at reduced detail.'},
  screenShake:{label:'Camera shake',hint:'Shake, recoil and brief camera zooms.'},
  flashIntensity:{label:'Flash intensity',hint:'Brightness of damage and explosion flashes.'},
  stylizedShading:{label:'Stylized shading',hint:'Broad value bands and restrained surface detail.'},
  inkOutlines:{label:'Ink outlines',hint:'Contours help separate actors and ship surfaces.'},
  adaptiveResolution:{label:'Adaptive resolution',hint:'Adjusts image resolution to keep combat responsive.'},
};
type OptionCopy = Readonly<{label?: string; hint?: string}>;
/** Additive renderer metadata is optional; every new key still has readable copy. */
export function graphicsOptionCopy(key: string, metadata?: OptionCopy): {label: string; hint: string} {
  const copy = playerOptions[key] ?? metadata ?? (GRAPHICS_OPTION_LABELS as unknown as Record<string, OptionCopy>)[key];
  const words = key.replace(/[_-]+/g, ' ').replace(/([a-z\d])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2');
  return {
    label: typeof copy?.label === 'string' && copy.label.trim() ? copy.label : words.replace(/^./, character => character.toUpperCase()),
    hint: typeof copy?.hint === 'string' && copy.hint.trim() ? copy.hint : 'Adjust this rendering effect.',
  };
}

const idFor = (key: string) => `setting-${key.replace('.', '-')}`;
function slider(key: string, label: string, value: number, {minimum = 0, id = idFor(key), hint = ''} = {}): string {
  return `<input id="${id}" data-setting="${key}" type="range" style="--level:${100*(Math.round(value*100)-minimum)/(100-minimum)}%" min="${minimum}" max="100" step="1" value="${Math.round(value * 100)}" aria-label="${escape(label)}"${hint ? ` title="${escape(hint)}"` : ''}><output ${key === 'master' ? 'id="volume-value" ' : ''}for="${id}">${percent(value)}</output>`;
}
function choice(key: string, label: string, value: string, choices: readonly (readonly [string, string])[], hint = ''): string {
  const id = idFor(key);
  return `<div class="settings-row"><label for="${id}"${hint ? ` title="${escape(hint)}"` : ''}>${escape(label)}</label><select id="${id}" data-setting="${key}">${choices.map(([option, text]) => `<option value="${escape(option)}"${option === value ? ' selected' : ''}>${escape(text)}</option>`).join('')}</select></div>`;
}
function pill(key: string, label: string, value: boolean, hint = ''): string {
  const id = idFor(key);
  return `<label class="settings-switch" for="${id}"${hint ? ` title="${escape(hint)}"` : ''}><span>${escape(label)}</span><span class="settings-toggle"><input id="${id}" data-setting="${key}" type="checkbox" aria-label="${escape(label)}"${value ? ' checked' : ''}><span class="settings-toggle__track" aria-hidden="true"></span></span></label>`;
}
function graphicsControl(key: string, value: unknown): string {
  const {label, hint} = graphicsOptionCopy(key);
  if (typeof value === 'boolean') return pill(`graphics.${key}`, label, value, hint);
  if (typeof value === 'number') return `<div class="settings-row"><label for="${idFor(`graphics.${key}`)}" title="${escape(hint)}">${escape(label)}</label><div class="settings-range">${slider(`graphics.${key}`, label, value, {minimum: key === 'resolutionScale' ? 50 : 0, hint})}</div></div>`;
  const options = [...new Set([...graphicsChoices(key), ...(typeof value === 'string' ? [value] : [])])];
  return choice(`graphics.${key}`, label, String(value), options.map(option => [option, key === 'inkOutlines' && option === 'silhouette' ? 'Silhouettes' : option.replace(/[_-]/g, ' ').replace(/^./, character => character.toUpperCase())] as const), hint);
}

const displayOptions = ['resolutionScale','shadows','inkOutlines','adaptiveResolution','stylizedShading','ambientOcclusion'];
const effectOptions = ['flashIntensity','bloom','dynamicLights','atmosphere','distortion','lensEffects'];

/** Use the same stored levels and native controls on the debrief and in Settings. */
export function playbackLevels(state: UiPreferences, sound: AudioPreferences): string {
  return `<div class="settings-field"><label for="master-volume">Master volume</label><div class="settings-range">${slider('master', 'Master volume', sound.master, {id: 'master-volume'})}<button id="sound" type="button" class="secondary settings-mute" aria-label="Mute sound" aria-pressed="${sound.muted}" title="Toggle all sound">Mute</button></div></div>
      <div class="settings-field"><label for="voice-volume">Dialogue</label><div class="settings-range">${slider('voice', 'Dialogue volume', state.voice, {id: 'voice-volume', hint: 'Story and recordings. Captions stay on.'})}<button id="mute-voice" type="button" class="secondary settings-mute" aria-label="Mute dialogue" aria-pressed="${state.voiceMuted}" title="Toggle dialogue and recordings. Captions stay on.">Mute</button></div></div>`;
}

/** Build each group in keyboard order. New renderer controls default to Display. */
export function renderSettings({state, sound, reducedMotion}: {state: UiPreferences; sound: AudioPreferences; reducedMotion: boolean}): string {
  const graphics = new Map<string, unknown>(Object.entries(state.graphics));
  const controls = (keys: string[]) => keys.filter(key=>graphics.has(key)).map(key=>graphicsControl(key,graphics.get(key))).join('');
  const extra = [...graphics.keys()].filter(key=>!displayOptions.includes(key)&&!effectOptions.includes(key)&&key!=='screenShake');
  const combat = [
    controls(['screenShake']),
    choice('combatTextDensity', 'Damage numbers', state.combatTextDensity === 'reduced' ? 'reduced' : 'full', [['full', 'Full'], ['reduced', 'Reduced']], 'Reduced shows totals and kills while hiding small hits and status labels.'),
    pill('combatText', 'Combat text', state.combatText, 'Damage numbers and status callouts.'),
    pill('largeHudText', 'Large HUD text', state.largeHudText === true, 'Enlarge keys, action labels, charges and cooldowns.'),
    pill('radar', 'Threat radar', state.radar, 'Show a compact room map.'),
    pill('hints', 'Control hints', state.hints !== false, 'Show controls on first use.'),
    pill('masteryHints', 'Mastery hints', state.masteryHints !== false, 'Show each rig’s combat prompt again.'),
  ].join('');
  const group=(label:string,rows:string)=>`<fieldset class="settings-group"><legend>${label}</legend>${rows}</fieldset>`;
  const fullscreenActive = isFullscreenActive();
  const fullscreenSupported = isFullscreenSupported();
  const fullscreenAction = fullscreenActive ? 'Exit fullscreen' : 'Enter fullscreen';
  const fullscreenLabel = fullscreenActive ? 'Exit fullscreen' : 'Fullscreen';
  const fullscreenHint = fullscreenSupported ? `${fullscreenAction} (F11 or Alt+Enter)` : 'Fullscreen is unavailable in this browser';
  return `<div class="system-settings" data-ui-settings>
    <div class="settings-primary-grid">
      <div class="settings-field"><label for="quality">Graphics quality</label><select id="quality" data-setting="tier" title="High adds visual detail. Low favors speed. Resets advanced graphics."><option value="high"${state.tier === 'high' ? ' selected' : ''}>High</option><option value="low"${state.tier === 'low' ? ' selected' : ''}>Low</option></select></div>
      <div class="settings-field"><label for="fullscreen">Display</label><button id="fullscreen" type="button" class="secondary settings-fullscreen" data-fullscreen-toggle aria-pressed="${fullscreenActive}" aria-label="${fullscreenAction}" title="${fullscreenHint}"${fullscreenSupported ? '' : ' disabled'}>${icon(fullscreenActive ? 'exit-fullscreen' : 'fullscreen')}<span data-fullscreen-label>${fullscreenLabel}</span></button></div>
      ${playbackLevels(state, sound)}
      <div class="settings-field"><label for="${idFor('music')}">Music</label><div class="settings-range">${slider('music', 'Music', state.music)}</div></div>
      <div class="settings-field"><label for="${idFor('effects')}">Sound effects</label><div class="settings-range">${slider('effects', 'Sound effects', state.effects)}</div></div>
    </div>
    <details class="settings-advanced"><summary>Advanced graphics &amp; HUD</summary><div class="settings-advanced-body">
      ${group('Display',controls([...displayOptions,...extra]) + pill('ivoryKeys', 'Ivory menu keys', state.ivoryKeys === true, 'Use light keycaps on the main menu.'))}
      ${group('Visual effects',controls(effectOptions))}
      ${group('Combat',combat)}
      <div class="settings-advanced-footer"><p class="settings-motion-note" data-reduced-motion${reducedMotion ? '' : ' hidden'}>Reduced motion active · shake and flashes off.</p><a class="settings-credits" href="${import.meta.env.BASE_URL}audio-credits.html" target="_blank" rel="noopener">Audio credits <span aria-hidden="true">↗</span></a></div>
    </div></details>
  </div>`;
}
