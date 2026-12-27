import {RIG_CATALOG, RIG_IDS} from '../../game/abilities/catalog';
import type {RigId} from '../../game/abilities/contract';
import type {UiCue} from '../../game/audio/contract';
import {MANUAL_CONTROLS, type InfiniteAssists, type InfiniteSnapshot} from '../../game/infinite/types';
import {DIVISIONS} from '../../game/roguelike/divisions';
import type {RunStatsSnapshot} from '../../game/abilities/RunStats';
import {previewInfiniteArena, survivalTime} from '../gameAdapter';
import {icon} from '../icons';
import {incomingDamageLabel} from './incomingDamageLabel';
import {escapeHtml, infiniteMark} from './initialTemplates';
import {marinePortrait} from './rigPortraits';
import '../styles/infinite.css';

const arrow = () => icon('arrow','screen-arrow');
export const randomArenaSeed = () => 1 + crypto.getRandomValues(new Uint32Array(1))[0] % 2147483647;
const dailySeed = () => new Date().toISOString().slice(0, 10).replaceAll('-', '');

function assistSwitch(id: string, label: string, enabled: boolean) {
  return `<label><span class="settings-toggle"><input id="${id}" type="checkbox" ${enabled ? 'checked' : ''}><span class="settings-toggle__track" aria-hidden="true"></span></span>${label}</label>`;
}

export const assistToggles = (assists: InfiniteAssists) => `<div class="infinite-assists" role="group" aria-label="Optional assists">
    ${assistSwitch('infinite-auto-fire', 'Auto-fire', assists.autoFire)}
    ${assistSwitch('infinite-auto-cast', 'Auto-cast Q/F', assists.autoCast)}
  </div>`;

function controls(assists: InfiniteAssists) {
  return `<div class="infinite-instructions">
    <div class="infinite-controls">
      <span><kbd>WASD</kbd> Move</span><span><kbd>LMB</kbd> Fire</span>
      <span><kbd>Space</kbd> Aim assist</span><span><kbd>Shift</kbd> Dash</span>
      <span><kbd>Q</kbd><kbd>F</kbd> Powers</span><span><kbd>V</kbd> Overdrive</span>
    </div>
    ${assistToggles(assists)}
  </div>`;
}

export function bindAssists(root: HTMLElement, change: (value: InfiniteAssists) => void) {
  const fire = root.querySelector<HTMLInputElement>('#infinite-auto-fire');
  const cast = root.querySelector<HTMLInputElement>('#infinite-auto-cast');
  if (!fire || !cast) return;
  const update = () => change({autoFire:fire.checked, autoCast:cast.checked});
  fire.addEventListener('change', update);
  cast.addEventListener('change', update);
}

function rigCard(rig: RigId, index: number, selected: RigId): string {
  const {abilities: {tactical}, element} = RIG_CATALOG[rig];
  const division = DIVISIONS[rig];
  return `<button type="button" class="infinite-rig" id="infinite-rig-${rig}" data-infinite-rig="${rig}" data-element="${element}" aria-pressed="${rig === selected}">
    <span class="infinite-portrait">${marinePortrait(rig)}<kbd>${index + 1}</kbd>${icon('check','infinite-selected')}</span>
    <strong>${division.short}</strong><span>Resonance · ${escapeHtml(division.resonance)}</span>
    <span class="infinite-powers"><span>${icon(tactical)}${escapeHtml(division.status)}</span></span>
  </button>`;
}

/** Show the starting sector using its generated cover and spawn point. */
function arenaPreview(seed: number, best: number): string {
  const {boundary, voids, width, height, spawn, name, obstacles} = previewInfiniteArena(seed);
  const polygon = (points: readonly {x:number;y:number}[]) => 'M' + points.map(p => `${p.x},${p.y}`).join(' ') + 'Z';
  const outline = boundary ? polygon(boundary) : `M0 0H${width}V${height}H0Z`;
  return `<svg viewBox="-16 -16 ${width+32} ${height+32}" aria-hidden="true">
    <path d="${outline}${(voids ?? []).map(polygon).join('')}" fill="#17303d" fill-rule="evenodd" stroke="currentColor" stroke-width="12"/>
    ${obstacles.map(r => `<rect x="${r.x}" y="${r.y}" width="${r.width}" height="${r.height}" fill="#73929f"/>`).join('')}
    <circle cx="${spawn.x}" cy="${spawn.y}" r="22" fill="currentColor" />
  </svg><span><small>Starting area</small><strong>${escapeHtml(name)}</strong></span>
    <span class="infinite-seed-best" title="Best time on this seed with the selected assists">
      <small>Seed best</small><strong>${best ? survivalTime(best) : '––:––'}</strong>
    </span>`;
}

export class InfiniteSetup {
  constructor(private readonly bestForSeed: (seed: number, assists: InfiniteAssists) => number) {}

  open = false;
  private rig: RigId = 'breacher';
  private seed = '';
  private assists = MANUAL_CONTROLS;

  show(run?: InfiniteSnapshot) {
    this.open = true;
    this.assists = run?.assists ?? MANUAL_CONTROLS;
    if (run) this.rig = run.rig;
    this.seed = String(run?.seed ?? randomArenaSeed());
  }

  render(best: string): string {
    return `<form id="infinite-setup" class="panel infinite-panel screen-enter" aria-labelledby="infinite-title">
      <header class="infinite-header">
        <div><h2 id="infinite-title">${infiniteMark} Infinite</h2>
          <p>Choose a liaison to find more of that Division’s Caches until Resonance. Your three starting perks are random.</p>
        </div>
        <div class="infinite-record"><small>Overall best</small><b>${best}</b></div>
      </header>
      <div class="infinite-rigs" role="group" aria-label="Choose a Division liaison">${RIG_IDS.map((id,i)=>rigCard(id,i,this.rig)).join('')}</div>
      ${controls(this.assists)}
      <div class="infinite-seed-row">
        <div id="infinite-map" aria-live="polite"></div>
        <label for="infinite-seed">Map seed</label>
        <input id="infinite-seed" name="seed" type="text" autocomplete="off" spellcheck="false" required aria-describedby="infinite-error" value="${escapeHtml(this.seed)}">
        <button id="infinite-shuffle" type="button" class="secondary">Shuffle</button>
        <button id="infinite-daily" type="button" class="secondary" title="The same seed for everyone today. Changes at midnight UTC.">Daily seed</button>
      </div>
      <p id="infinite-error" role="status" hidden></p>
      <footer class="infinite-actions">
        <button type="button" id="infinite-back" class="quiet">Back</button>
        <span>One life. The map grows as you move. Your story checkpoint stays safe.</span>
        <button id="infinite-begin" type="submit" class="primary">Open Starting Cache <kbd>Enter</kbd></button>
      </footer>
    </form>`;
  }

  bind(root: HTMLElement, play: (cue: UiCue) => void, deploy: (rig: RigId, seed: number, assists: InfiniteAssists) => void) {
    const form = root.querySelector<HTMLFormElement>('#infinite-setup')!;
    const seed = form.querySelector<HTMLInputElement>('#infinite-seed')!;
    const begin = form.querySelector<HTMLButtonElement>('#infinite-begin')!;
    const error = form.querySelector<HTMLElement>('#infinite-error')!;
    const preview = form.querySelector<HTMLElement>('#infinite-map')!;
    const daily = form.querySelector<HTMLButtonElement>('#infinite-daily')!;
    const rigs = [...form.querySelectorAll<HTMLButtonElement>('[data-infinite-rig]')];
    const selectRig = (rig: RigId) => {
      this.rig = rig;
      for (const button of rigs) button.setAttribute('aria-pressed',String(button.dataset.infiniteRig === rig));
    };
    rigs.forEach((button,index) => button.addEventListener('click', () => {
      const changed = this.rig !== RIG_IDS[index];
      selectRig(RIG_IDS[index]);
      button.focus({preventScroll:true});
      if (changed) play('rig-equip');
    }));
    selectRig(this.rig);
    const updateSeed = () => {
      this.seed = seed.value.trim();
      const valid = /^\d{1,10}$/.test(this.seed) && Number(this.seed) > 0 && Number(this.seed) <= 2147483647;
      seed.setAttribute('aria-invalid', String(!valid));
      error.hidden = valid;
      error.textContent = valid ? '' : 'Enter a whole number from 1 to 2147483647.';
      begin.disabled = !valid;
      daily.setAttribute('aria-pressed',String(this.seed === dailySeed()));
      const value = Number(this.seed);
      preview.innerHTML = valid ? arenaPreview(value, this.bestForSeed(value, this.assists)) : '';
    };
    bindAssists(root, value => {this.assists = value; updateSeed(); play('toggle');});
    seed.addEventListener('input', updateSeed);
    seed.addEventListener('focus', () => seed.select());
    form.querySelector('#infinite-shuffle')!.addEventListener('click', () => {seed.value = String(randomArenaSeed());updateSeed();play('reroll');});
    daily.addEventListener('click', () => {seed.value = dailySeed();updateSeed();play('signal-select');});
    updateSeed();
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (seed.value.trim() !== this.seed) updateSeed();
      if (!begin.disabled) deploy(this.rig, Number(this.seed), this.assists);
    });
  }
}

function infiniteRecap(run: InfiniteSnapshot, time: string, kills: number): string {
  const {autoFire, autoCast} = run.usedAssists;
  const assists = [autoFire && 'Auto-fire', autoCast && 'Auto-cast'].filter(Boolean).join(' + ') || 'Manual';
  return `<div class="infinite-recap" data-element="${RIG_CATALOG[run.rig].element}">
    ${marinePortrait(run.rig)}
    <div><span class="eyebrow">${DIVISIONS[run.rig].short} · ${escapeHtml(run.arena)}</span><b>${time}</b><span>Seed <strong>${run.seed}</strong> · ${run.sectors} ${run.sectors===1?'area':'areas'} entered</span>
      <span>${assists} · Seed best <strong>${survivalTime(run.seedBest)}</strong></span></div>
    <dl>${[['Wave', run.wave], ['Level', run.level], ['Kills', kills], ['Elites', run.elites]].map(([label, count]) => `<div><dt>${label}</dt><dd>${count}</dd></div>`).join('')}</dl>
  </div>`;
}

export function infiniteResults(run: InfiniteSnapshot, time: string, best: string, stats: RunStatsSnapshot, build: string, headquarters = ''): string {
  const fatal = stats.lastDamage;
  const advice = fatal?.power === 'ring' ? 'Cross either edge of the ring before the pulse.'
    : fatal?.power === 'lance' ? 'Step out of the beam lane before it fires.'
    : fatal?.source === 'acid-pool' ? 'Move off the warning ring before the acid lands.'
    : fatal?.source === 'enemy-projectile' && fatal.enemyFamily === 'quillback' ? 'Take cover before the quill volley.'
     : fatal?.source === 'enemy-projectile' && fatal.enemyFamily === 'spitter' ? 'Move across the shot or take cover.' : '';
  return `<section class="panel infinite-panel infinite-results screen-enter" aria-labelledby="infinite-title">
    <header class="infinite-header">
      <div><span class="eyebrow">${infiniteMark} Infinite</span>
      <h2 id="infinite-title">${run.newBest ? 'New best time' : 'Marine down'}</h2></div>
      <div class="infinite-record"><small>Overall best</small><b>${best}</b></div>
    </header>
    ${infiniteRecap(run,time,stats.kills.total)}
    ${fatal ? `<p class="infinite-fatal">Fatal hit · <strong>${escapeHtml(incomingDamageLabel(fatal))}</strong>${advice ? ' · ' + advice : ''}</p>` : ''}
    ${!run.bestSaved ? '<p class="save-note" role="status">Could not save all records on this device.</p>' : ''}
    ${headquarters}
    <details class="result-details"><summary>View build <kbd>I</kbd></summary><div class="build-recap">${build}</div></details>
    <footer class="infinite-actions">
      <button id="infinite-new" class="primary">New seed ${arrow()}</button>
      <button id="infinite-retry" class="secondary">Retry seed</button>
      <button id="infinite-change" class="secondary">Change Division</button>
      <button id="menu" class="quiet">Return to title</button>
    </footer>
  </section>`;
}
