import {modeKey, instrument, volumeDial} from './title/console';
import {fieldRecordItems, type FieldRecord} from '../fieldRecord';
import type {DepthGame} from '../../DepthGame';
import {isFullscreenActive, isFullscreenSupported} from '../fullscreen';
import {icon} from '../icons';
import {insignia, titleKeyArt} from './title/keyArt';
import {version} from '../../../package.json';

/** Shared title and recovery markup. */
export const escapeHtml = (value: unknown): string => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]!));
const tag=(text:string)=>`<span class="eyebrow">${text}</span>`;
const serial=(value:number)=>String(value).padStart(2,'0');

export const infiniteMark = `<svg class="infinite-mark" viewBox="0 0 46 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" aria-hidden="true">
  <path d="M19.2 16.4C15 21.3 13 21 11 21a9 9 0 1 1 0-18c9 0 15 18 24 18a9 9 0 1 0 0-18c-2 0-4-.3-8.2 4.6" />
</svg>`;

export type ContinueSummary = Readonly<{location: string; sector: number; total: number; campaign?: boolean}>;

const drawerHeading=(title:string,close='close-drawer')=>`<div class="drawer-heading"><h2>${title}</h2><button id="${close}" class="quiet">Close <kbd>Esc</kbd></button></div>`;

/** Every action is a native control. The readout is a mirror of the focused key. */
export function titleScreen(game: DepthGame, settings: string, settingsOpen: boolean, creditsOpen: boolean, controlsOpen = false, continuation?: ContinueSummary | null, fieldRecord?: FieldRecord, headquarters={status:'Headquarters', repair:false, progress:0}): string {
  const drawer = settingsOpen || creditsOpen || controlsOpen;
  const base = import.meta.env.BASE_URL;
  const fullscreenActive = isFullscreenActive();
  const fullscreenSupported = isFullscreenSupported();
  const fullscreenAction = fullscreenActive ? 'Exit fullscreen' : 'Enter fullscreen';
  const fullscreenHint = fullscreenSupported ? `${fullscreenAction} (F11 or Alt+Enter)` : 'Fullscreen is unavailable in this browser';
  const position=continuation?`${continuation.campaign?'Story':'Sector'} ${serial(continuation.sector)} / ${continuation.total}`:'Expedition';
  const progress=continuation?Math.round(20*continuation.sector/continuation.total):0;
  return `<main class="title-screen ${drawer?'drawer-open':''}">
    <div class="fd-console"${drawer?' inert':''} data-count="${game.canContinue?4:3}">
      ${titleKeyArt()}<div class="shutter"></div>
      <header><h1>${insignia}</h1><p>Restore the uplink. Warn New Earth.</p></header>
      <section class="deck" aria-label="Control console">
        <div class="rack">
          <i class="bolt tl"></i><i class="bolt tr"></i><i class="bolt bl"></i><i class="bolt br"></i>
          ${instrument}
          <nav class="modes" aria-label="Game modes">
            ${game.canContinue ? modeKey('continue','Continue',position,escapeHtml(continuation?.location??'Last checkpoint'),progress) : ''}
            ${modeKey('start',game.canContinue?'New expedition':'Start expedition','Expedition','Difficulty + story')}
            ${modeKey('infinite','Infinite','Infinite','Endless survival',20)}
            ${modeKey('headquarters','Headquarters',headquarters.status,headquarters.repair?'Upgrade ready':'Berth 13',headquarters.progress,headquarters.repair)}
          </nav>
          <nav class="utility" aria-label="Other options">
            <button id="settings" aria-expanded="${settingsOpen}"><span>Settings</span></button>
            <button id="controls" aria-expanded="${controlsOpen}"><span>Controls</span></button>
            <button id="menu-credits" aria-expanded="${creditsOpen}"><span>Credits</span></button>
            ${fieldRecord?.runs?`<details class="title-field-record">
              <summary><span>Field record</span></summary>
              <div class="deck-record"><h2>Field record</h2><dl>
                <div><dt>Best sector</dt><dd>${serial(fieldRecord.bestSector)}</dd></div>
                ${fieldRecordItems(fieldRecord).map(item=>`<div><dt>${item.compact??item.label}</dt><dd>${item.value}</dd></div>`).join('')}
                <div><dt>Victories</dt><dd>${fieldRecord.wins}</dd></div>
              </dl></div></details>`:''}
          </nav>
          ${volumeDial}
        </div>
      </section>
      ${drawer?'':`<button id="title-fullscreen" type="button" data-fullscreen-toggle aria-pressed="${fullscreenActive}" aria-label="${fullscreenAction}" title="${fullscreenHint}"${fullscreenSupported?'':' disabled'}>${icon(fullscreenActive?'exit-fullscreen':'fullscreen')}</button>`}
    </div>
    ${settingsOpen?`<aside class="title-drawer configuration-drawer" aria-label="Settings">${drawerHeading('Settings')}${settings}</aside>`:''}
    ${controlsOpen?`<aside class="title-drawer controls-drawer" aria-label="Controls">${drawerHeading('Controls')}${controlsScreen()}</aside>`:''}
    ${creditsOpen?`<aside class="title-drawer credits-drawer" aria-label="Credits">
      ${drawerHeading('Credits','close-credits')}
      <p><b>Containment / Depth</b> · v${version} · MIT license.</p>
      <p>Flight deck paintings and insignia created with OpenAI image generation using original game art as reference.</p>
      <p>Barlow, IBM Plex Mono and Kalam · SIL OFL 1.1.</p>
      <div class="credits-links">
        <a href="${base}fonts/OFL.txt" target="_blank" rel="noopener">Barlow <span aria-hidden="true">↗</span></a>
        <a href="${base}fonts/IBMPlexMono-OFL.txt" target="_blank" rel="noopener">IBM Plex Mono ↗</a>
        <a href="${base}fonts/Kalam-OFL.txt" target="_blank" rel="noopener">Kalam ↗</a>
        <a href="${base}asset-credits.html" target="_blank" rel="noopener">Model &amp; animation <span aria-hidden="true">↗</span></a>
        <a href="${base}audio-credits.html" target="_blank" rel="noopener">Audio <span aria-hidden="true">↗</span></a>
      </div>
    </aside>`:''}
  </main>`;
}

export function controlsScreen(campaign=false): string {
  // Quarter-unit spans reproduce the physical left-hand stagger; unlabeled keys are dimmed context.
  const rows: ReadonlyArray<ReadonlyArray<readonly [string, string, number]>> = [
    [['ESC','Pause',6],['1','Weapon',4],['2','Weapon',4],['3','Weapon',4],['4','Weapon',4],['5','Weapon',4]],
    [['TAB','',6],['Q','Tactical',4],['W','Move',4],['E','Medkit',4],['R','Reload',4],['T','',4]],
    [['CAPS','',7],['A','Move',4],['S','Move',4],['D','Move',4],['F','Power',4],['G','Grenade',4]],
    [['SHIFT','Dash',9],['Z','',4],['X',campaign?'Use':'',4],['C',campaign?'Skip':'',4],['V','Overdrive',4]],
    [['CTRL','',5],['ALT','',5],['SPACE','Aim-assisted fire',18]],
  ];
  const slug=(key:string)=>key==='SHIFT'?'shift':key==='SPACE'?'space':key==='ESC'?'escape':key.toLowerCase();
  const stamps: Record<string,string> = {'1':'pistol','2':'rifle','3':'shotgun','4':'plasma','5':'rocket',E:'medkit',G:'grenade',SHIFT:'dash',R:'reload',V:'overdrive'};
  const directions: Record<string,string> = {W:'↑',A:'←',S:'↓',D:'→'};
  const drawn=rows.map((row,index)=>row.map(([key,label,span])=>label
    ?`<div class="drawn-key key-${slug(key)}" style="--key-span:${span};--key-row:${index+1}"><kbd>${key}</kbd>${stamps[key]?icon(stamps[key]):''}${label==='Weapon'?'':`<span>${directions[key]??label}</span>`}</div>`
    :`<div class="drawn-key key-ghost" aria-hidden="true" style="--key-span:${span};--key-row:${index+1}"><kbd>${key}</kbd></div>`).join('')).join('');
  const mouse=`<svg viewBox="0 0 120 160" role="img" aria-label="Mouse. Move to aim, left button to fire.">
    <path class="mouse-aim" d="M16 26Q60 -2 104 26"/><path class="mouse-aim-head" d="m10 20 6 6-8 2M110 20l-6 6 8 2"/>
    <path class="mouse-body" d="M60 34C38 34 28 52 28 76v40c0 22 14 38 32 38s32-16 32-38V76c0-24-10-42-32-42Z"/>
    <path class="mouse-left" d="M58 36C40 37 30 53 30 76v4c9 3 18 4 28 4Z"/>
    <path class="mouse-split" d="M60 36v48M29 80q31 8 62 0"/>
    <rect class="mouse-wheel" x="55" y="50" width="10" height="22" rx="5"/><path class="mouse-wheel-ridge" d="M57 57h6M57 61h6M57 65h6"/>
  </svg>`;
  return `<div class="controls-reference"><section class="keyboard-diagram">${tag('WASD · MOVE &nbsp; / &nbsp; 1–5 · WEAPONS')}<div class="keyboard-drawing" role="img" aria-label="Keyboard controls. Escape pauses, 1 to 5 select weapons, Q tactical, W A S D move, E medkit, R reload, F power, G grenade, Shift dash, V overdrive, Space aim-assisted fire, F11 or Alt plus Enter toggles fullscreen.">${drawn}</div></section><section class="mouse-reference">${tag('AIM & FIRE')}<div class="mouse-diagram">${mouse}<div><b>Move mouse <span>Aim</span></b><b>Left button <span>Fire weapon</span></b></div></div></section><div class="controls-bar"><kbd>Tab</kbd> Navigate · <kbd>Enter / Space</kbd> Confirm · <kbd>F11</kbd> / <kbd>Alt+Enter</kbd> Fullscreen</div></div>`;
}

export function systemScreen(title: string, message: string, action?: {id: string; label: string}): string {
  return `<section class="panel system-panel" role="status">${icon('warning')}<h2>${escapeHtml(title)}</h2><p>${escapeHtml(message)}</p>${action?`<button class="primary" id="${escapeHtml(action.id)}">${escapeHtml(action.label)}</button>`:''}</section>`;
}
