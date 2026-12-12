import {ABILITY_CATALOG, RIG_CATALOG, RIG_IDS} from '../../game/abilities/catalog';
import type {RigId} from '../../game/abilities/contract';
import {MANUAL_CONTROLS, type InfiniteAssists, type InfiniteOffer, type InfiniteSnapshot} from '../../game/infinite/types';
import {RARITIES} from '../../game/roguelike/divisions';
import type {RunStatsSnapshot} from '../../game/abilities/RunStats';
import {getInfiniteMounts, previewInfiniteArena} from '../gameAdapter';
import {icon} from '../icons';
import {incomingDamageLabel} from './incomingDamageLabel';
import {playerFacingText, formatDistance} from '../units';
import {studioImage} from '../studioArt';
import {escapeHtml, infiniteMark} from './initialTemplates';
import {marinePortrait} from './rigPortraits';
import '../styles/infinite.css';

const arrow = () => icon('arrow','screen-arrow');
const rigStyles: Record<RigId, string> = {
  breacher: 'Smash packs against cover.',
  cryo: 'Freeze pursuers and shatter them.',
  pyro: 'Set the deck behind you ablaze.',
  arc: 'Chain lightning through the horde.',
};

export const randomArenaSeed = () => 1 + crypto.getRandomValues(new Uint32Array(1))[0] % 2147483647;
const totalBoons = (run: InfiniteSnapshot) => `${run.owned.length} ${run.owned.length === 1 ? 'boon' : 'boons'}`;
const dailySeed = () => new Date().toISOString().slice(0, 10).replaceAll('-', '');

function controls(assists: InfiniteAssists) {
  return `<div class="infinite-instructions">
    <div class="infinite-controls">
      <span><kbd>WASD</kbd> Move</span><span><kbd>LMB</kbd> Fire</span>
      <span><kbd>Space</kbd> Aim assist</span><span><kbd>Shift</kbd> Dash</span>
      <span><kbd>Q</kbd><kbd>F</kbd> Powers</span><span><kbd>V</kbd> Overdrive</span>
    </div>
    <div class="infinite-assists" role="group" aria-label="Optional assists">
      <label><input id="infinite-auto-fire" type="checkbox" ${assists.autoFire ? 'checked' : ''}> Auto-fire</label>
      <label><input id="infinite-auto-cast" type="checkbox" ${assists.autoCast ? 'checked' : ''}> Auto-cast Q/F</label>
    </div>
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
  const {name, abilities, element} = RIG_CATALOG[rig];
  return `<button type="button" class="infinite-rig" id="infinite-rig-${rig}" data-infinite-rig="${rig}" data-element="${element}" aria-pressed="${rig === selected}">
    <span class="infinite-portrait">${marinePortrait(rig)}<kbd>${index + 1}</kbd>${icon('check','infinite-selected')}</span>
    <strong>${name}</strong><span>${rigStyles[rig]}</span>
    <span class="infinite-powers">${(['tactical','power'] as const).map(slot => {
      const id = abilities[slot];
      return `<span>${icon(id)}${ABILITY_CATALOG[id].name}</span>`;
    }).join('')}</span>
  </button>`;
}

/** The map preview uses the same authored hull and procedural collision rectangles as play. */
function arenaPreview(seed: number): string {
  const {boundary, voids, width, height, spawn, name, obstacles} = previewInfiniteArena(seed);
  const polygon = (points: readonly {x:number;y:number}[]) => 'M' + points.map(p => `${p.x},${p.y}`).join(' ') + 'Z';
  const outline = boundary ? polygon(boundary) : `M0 0H${width}V${height}H0Z`;
  return `<svg viewBox="-16 -16 ${width+32} ${height+32}" aria-hidden="true">
    <path d="${outline}${(voids ?? []).map(polygon).join('')}" fill="#17303d" fill-rule="evenodd" stroke="currentColor" stroke-width="12"/>
    ${obstacles.map(r => `<rect x="${r.x}" y="${r.y}" width="${r.width}" height="${r.height}" fill="#73929f"/>`).join('')}
    <circle cx="${spawn.x}" cy="${spawn.y}" r="22" fill="currentColor" />
  </svg><strong>${escapeHtml(name)}</strong>`;
}

export class InfiniteSetup {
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
          <p>Dodge acid. Earn XP from kills, double it by collecting cyan shards and hunt elites for bonus boons.</p>
        </div>
        <div class="infinite-record"><small>Best time</small><b>${best}</b></div>
      </header>
      <div class="infinite-rigs" role="group" aria-label="Choose a rig">${RIG_IDS.map((id,i)=>rigCard(id,i,this.rig)).join('')}</div>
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
        <span>One life. Your expedition checkpoint stays safe.</span>
        <button id="infinite-begin" type="submit" class="primary"><span></span><kbd>Enter</kbd></button>
      </footer>
    </form>`;
  }

  bind(root: HTMLElement, select: () => void, deploy: (rig: RigId, seed: number, assists: InfiniteAssists) => void) {
    bindAssists(root, value => {this.assists = value; select();});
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
      begin.querySelector('span')!.textContent = 'Deploy ' + RIG_CATALOG[rig].name;
    };
    rigs.forEach((button,index) => button.addEventListener('click', () => {selectRig(RIG_IDS[index]);button.focus({preventScroll:true});select();}));
    selectRig(this.rig);
    const updateSeed = () => {
      this.seed = seed.value.trim();
      const valid = /^\d{1,10}$/.test(this.seed) && Number(this.seed) > 0 && Number(this.seed) <= 2147483647;
      seed.setAttribute('aria-invalid', String(!valid));
      error.hidden = valid;
      error.textContent = valid ? '' : 'Enter a whole number from 1 to 2147483647.';
      begin.disabled = !valid;
      daily.setAttribute('aria-pressed',String(this.seed === dailySeed()));
      preview.innerHTML = valid ? arenaPreview(Number(this.seed)) : '';
    };
    seed.addEventListener('input', updateSeed);
    seed.addEventListener('focus', () => seed.select());
    form.querySelector('#infinite-shuffle')!.addEventListener('click', () => {seed.value = String(randomArenaSeed());updateSeed();select();});
    daily.addEventListener('click', () => {seed.value = dailySeed();updateSeed();select();});
    updateSeed();
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (seed.value.trim() !== this.seed) updateSeed();
      if (!begin.disabled) deploy(this.rig, Number(this.seed), this.assists);
    });
  }
}

const boonText = (offer: InfiniteOffer) => escapeHtml(playerFacingText(offer.description)
  .replace(/(\d+)-unit radius/g, (_, units) => formatDistance(Number(units)) + ' radius'));

function boonCard(offer: InfiniteOffer, index: number, mounts: ReturnType<typeof getInfiniteMounts>): string {
  const rarity = RARITIES[offer.tier];
  const matched = mounts.find(m => m.partner === offer.key && m.weapon.rank < 4);
  const label = offer.instant ? 'Use now' : offer.category === 'Evolution' ? 'Evolve weapon'
    : offer.rank > 1 ? `Upgrade to rank ${offer.rank}` : 'Take boon';
  return `<button class="infinite-offer" data-infinite-offer="${index}" data-mutation="${escapeHtml(offer.key)}" style="--rare:${rarity.color};--delay:${index * 45}ms">
    <span class="infinite-art">${studioImage('reward-' + offer.art)}
      <kbd>${index+1}</kbd><span>${rarity.name}</span>
    </span>
    <span class="infinite-offer-body">
      <span class="infinite-category">${matched ? 'Pairs with ' + escapeHtml(matched.weapon.name) : escapeHtml(offer.category)}</span>
      <strong>${escapeHtml(offer.name)}</strong>
      <span>${boonText(offer)}</span>
    </span>
    <span class="infinite-pick">${label} ${arrow()}</span>
  </button>`;
}

export function infiniteDraft(run: InfiniteSnapshot, time: string, health: number): string {
  const elite = run.draft === 'elite';
  const mounts = getInfiniteMounts(run);
  const heal = Math.max(0, Math.min(15,100 - Math.ceil(health)));
  return `<section class="panel infinite-panel infinite-draft" data-elite="${elite}" data-reward-step="infinite-${run.level}-${run.elites}-${run.draft}" aria-labelledby="infinite-title">
    <header class="infinite-header">
      <div><span class="eyebrow">${elite ? 'Elite down' : 'Level up'} · Level ${run.level}</span>
      <h2 id="infinite-title">${elite ? 'Claim an elite boon' : 'Choose a boon'}</h2></div>
      <div class="infinite-draft-status"><b>${time}</b> · ${Math.ceil(health)} HP${elite && heal ? `<strong>+${heal} HP on pick</strong>` : ''}</div>
    </header>
    <div class="infinite-offers">${run.offers.map((offer,i) => boonCard(offer,i,mounts)).join('')}</div>
    <div class="infinite-evolution">
      <strong>Linked weapons ${mounts.length}/2</strong>
      ${mounts.length ? mounts.map(({weapon, installed, name}) => `<span><b>${escapeHtml(weapon.name)} ${weapon.rank}</b> · ${weapon.rank === 4 ? 'Evolved' : !installed ? 'Needs ' + escapeHtml(name) : weapon.rank < 3 ? 'Reach rank 3' : 'Ready for elite draft'}</span>`).join('')
        : '<span>Linked weapons fire with your gun. Match a rank 3 weapon with its infusion to evolve it in an elite draft.</span>'}
    </div>
    <div class="infinite-draft-footer">
      <span>${icon('pause')} Swarm paused</span>
      ${elite ? `<span>Rerolls ${run.rerolls}/2 · Cross-links ${run.owned.filter(o => o.category === 'Cross-link').length}/2</span>`
        : `<button id="infinite-reroll" class="secondary" ${run.canReroll ? '' : 'disabled'} title="Replace all three cards. Kill elites for more rerolls."><kbd>R</kbd> Reroll · ${run.rerolls}</button>`}
      <span>Click a card or press <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd></span>
    </div>
    ${run.owned.length ? `<details class="result-details"><summary><kbd>I</kbd> View build · ${totalBoons(run)}</summary>${infiniteLoadout(run)}</details>` : ''}
  </section>`;
}

export function infiniteLoadout(run: InfiniteSnapshot): string {
  const {abilities, name, element} = RIG_CATALOG[run.rig];
  return `<section class="infinite-loadout" data-element="${element}">
    <h3>${name} · ${totalBoons(run)}</h3>
    <div class="infinite-kit">${Object.values(abilities).map(id => `<span>${icon(id)}${ABILITY_CATALOG[id].name}</span>`).join('')}</div>
    <div class="infinite-owned">${run.owned.map(offer => `<article>
      ${studioImage('reward-' + offer.art)}
      <div><strong>${escapeHtml(offer.name)} · Rank ${offer.rank}</strong>
      <span style="color:${RARITIES[offer.tier].color}">${RARITIES[offer.tier].name}</span>
      <p>${boonText(offer)}</p></div></article>`).join('')}</div>
  </section>`;
}

export function infiniteRecap(run: InfiniteSnapshot, time: string, kills: number): string {
  return `<div class="infinite-recap" data-element="${RIG_CATALOG[run.rig].element}">
    ${marinePortrait(run.rig)}
    <div><span class="eyebrow">${RIG_CATALOG[run.rig].name} · ${escapeHtml(run.arena)}</span><b>${time}</b><span>Seed <strong>${run.seed}</strong></span></div>
    <dl>${[['Wave', run.wave], ['Level', run.level], ['Kills', kills], ['Elites', run.elites]].map(([label, count]) => `<div><dt>${label}</dt><dd>${count}</dd></div>`).join('')}</dl>
  </div>`;
}

export const infiniteHowTo = (run: InfiniteSnapshot) => `<div class="infinite-how-to">
  <p>Aim with the mouse and hold fire, or hold Space for assisted fire. Dodge acid leaks and collect cyan shards to double kill XP.</p>
  <p>Follow the gold arrow to sweep up every loose shard and restock a grenade. Elites grant a bonus pick, a reroll and up to 15 HP.</p>
  <p>Two linked weapons can fire with your gun. Pair a rank 3 weapon with its infusion to evolve it in an elite draft. You can fit two cross-links.</p>
  ${controls(run.assists)}</div>`;

export function infiniteResults(run: InfiniteSnapshot, time: string, best: string, stats: RunStatsSnapshot): string {
  const fatal = stats.lastDamage;
  const acid = fatal?.source === 'acid-pool' || fatal?.source === 'enemy-projectile' && fatal.enemyFamily === 'spitter';
  return `<section class="panel infinite-panel infinite-results screen-enter" aria-labelledby="infinite-title">
    <header class="infinite-header">
      <div><span class="eyebrow">${infiniteMark} Infinite</span>
      <h2 id="infinite-title">${run.newBest ? 'New best time' : 'Marine down'}</h2></div>
      <div class="infinite-record"><small>Best time</small><b>${best}</b></div>
    </header>
    ${infiniteRecap(run,time,stats.kills.total)}
    ${fatal ? `<p class="infinite-fatal">Fatal hit · <strong>${escapeHtml(incomingDamageLabel(fatal))}</strong>${acid ? ' · Move off the warning ring before the acid lands.' : ''}</p>` : ''}
    ${run.newBest && !run.bestSaved ? '<p class="save-note" role="status">Could not save your best time on this device.</p>' : ''}
    <details class="result-details"><summary>View build · ${totalBoons(run)}</summary>${infiniteLoadout(run)}</details>
    <footer class="infinite-actions">
      <button id="infinite-new" class="primary">New seed ${arrow()}</button>
      <button id="infinite-retry" class="secondary">Retry seed</button>
      <button id="infinite-change" class="secondary">Change rig</button>
      <button id="menu" class="quiet">Return to title</button>
    </footer>
  </section>`;
}
