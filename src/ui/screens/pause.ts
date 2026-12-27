import {ENEMIES} from '../../game/enemies/catalog';
import type {DepthGame} from '../../DepthGame';
import {ROOM_TEMPLATES} from '../../game/roguelike/roomTemplates';
import {runLength} from '../../game/roguelike/run';
import {conciseStoryStatus} from '../../game/roguelike/storyRooms';
import type {InfiniteSnapshot} from '../../game/infinite/types';
import type {TemplateId} from '../../game/roguelike/types';
import {DIVISIONS} from '../../game/roguelike/divisions';
import {RIG_CATALOG} from '../../game/abilities/catalog';
import {getCampaign, getAbilities, getInfinite, getInfiniteBest, getRunStats, survivalTime} from '../gameAdapter';
import {isFullscreenActive, isFullscreenSupported} from '../fullscreen';
import {icon} from '../icons';
import {meridianObjective, pauseRoomRecords} from '../storyPresentation';
import {studioImage} from '../studioArt';
import {assistToggles} from './infinite';
import {escapeHtml, infiniteMark} from './initialTemplates';
import {marinePortrait} from './rigPortraits';
import {roomBackdrop} from './routeVignettes';
import '../styles/pause.css';

export type PauseTab = 'resume'|'loadout'|'weapons'|'threats'|'settings'|'controls';
const TABS: ReadonlyArray<readonly [PauseTab, string, string]> = [
  ['resume','Mission','target'], ['loadout','Loadout','loadout'], ['weapons','Weapons','rifle'],
  ['threats','Threats','elite'], ['settings','Settings','settings'], ['controls','Controls','keyboard'],
];
const ENDING_TABS = TABS.filter(([tab]) => tab !== 'loadout' && tab !== 'weapons' && tab !== 'threats');

/** Each Infinite deck reuses the nearest authored establishing shot. */
const DECK_ART: Partial<Record<TemplateId, string>> = {
  'freight-crossing': 'freight-hold', 'pump-ring': 'coolant-plant', 'cold-aisle': 'passenger-vault',
  'security-lock': 'crew-checkpoint', 'power-conduits': 'capacitor',
  'quarantine-cross': 'containment-annulus', 'hive-approach': 'infested-workshop',
};

const serial = (value: number) => String(value).padStart(2, '0');
const percent = (value: number) => `${(100 * Math.max(0, Math.min(1, value))).toFixed(1)}%`;
const meter = (value: number, tone: string) => `<span class="meter pause-meter" data-tone="${tone}" aria-hidden="true"><i style="width:${percent(value)}"></i></span>`;

function suitState(game: DepthGame): string {
  const infinite = getInfinite(game);
  const {health, armor, maxArmor, grenades, medkits, credits} = game.combat.snapshot;
  const boons = game.expedition.build.mutations.length;
  const stock: (readonly [string, string, string | number])[] = [
    ['medkit', medkits === 1 ? 'Medkit' : 'Medkits', medkits], ['grenade', grenades === 1 ? 'Grenade' : 'Grenades', grenades], ['credits', 'Credits', credits],
  ];
  const plating = `${Math.ceil(armor)}<small>/${maxArmor}</small>`;
  if (infinite) stock.unshift(['armor', 'Armor', plating]);
  else stock.push(['loadout', boons === 1 ? 'Boon' : 'Boons', boons]);
  return `<div class="pause-health" data-low="${health <= 25}"><span>${icon('health')}Health</span><b>${Math.ceil(health)}</b>${meter(health / 100, 'health')}</div>
    ${infinite ? '' : `<div class="pause-health"><span>${icon('armor')}Armor</span><b>${plating}</b>${meter(maxArmor ? armor / maxArmor : 0, 'armor')}</div>`}
    <dl class="pause-stock">${stock.map(([mark, label, value]) => `<div><dt>${label}</dt><dd>${icon(mark)}${value}</dd></div>`).join('')}
    </dl>`;
}

function threat(run: InfiniteSnapshot): string {
  const {eliteAlive, eliteType, eliteHealth, nextEliteMs, leakWarning, pressure, wave} = run;
  const status = eliteAlive ? `· ${Math.ceil(eliteHealth * 100)}% HP` : nextEliteMs <= 0 ? 'inbound' : `in ${Math.ceil(nextEliteMs / 1000)}s`;
  return `<section class="pause-card pause-threat" data-urgent="${eliteAlive || leakWarning || nextEliteMs < 5000}">
    ${studioImage(`route-threat-${eliteType}`, 'pause-threat-art', 1120, 476)}
    <header><h3>Wave ${wave}</h3><span>${leakWarning ? 'Acid leak · Move' : escapeHtml(pressure)}</span></header>
    <strong>Elite ${ENEMIES[eliteType].label} ${status}</strong>${eliteAlive ? meter(eliteHealth, 'elite') : ''}
    <p>Defeat it for 40&nbsp;CR, up to 15&nbsp;HP and all loose shards.</p>
  </section>`;
}

function infiniteMission(game: DepthGame, run: InfiniteSnapshot): string {
  const {level, xp, nextXp, cache} = run;
  const art = DECK_ART[game.node.templateId], best = getInfiniteBest(game);
  const tallies: (readonly [string, string | number])[] = [['Kills', game.kills], ['Elites', run.elites], [run.sectors === 1 ? 'Area' : 'Areas', run.sectors], ['Seed', run.seed]];
  return `<section class="pause-hero" data-element="${RIG_CATALOG[run.rig].element}">
      ${art ? studioImage(`route-${art}`, 'room-backdrop', 1120, 476) : ''}${marinePortrait(run.rig, 'pause-marine')}
      <div class="pause-hero-copy">
        <span class="eyebrow">${DIVISIONS[run.rig].short} · ${escapeHtml(run.arena)} <span class="pause-sector">[${run.col}, ${run.row}]</span></span>
        <div class="pause-survival"><b>${survivalTime(game.elapsed)}</b><span>Survival time<small>${!best ? 'No best time yet' : game.elapsed > best ? `Previous best ${survivalTime(best)}` : `Best ${survivalTime(best)}`}</small></span></div>
        <dl class="pause-tallies">${tallies.map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>
      </div>
    </section>
    <div class="pause-cards">
      <section class="pause-card"><header><h3>Level ${level}</h3><span>${xp} / ${nextXp} XP</span></header>
        ${meter(xp / nextXp, 'xp')}
        <strong>${xp >= nextXp ? 'Level ready' : `${nextXp - xp} XP to level ${level + 1}`}</strong>
        <p>Kill enemies and collect cyan shards. Levels bring Caches and supply stops.</p></section>
      ${threat(run)}
      <section class="pause-card pause-suit" aria-label="Suit">${suitState(game)}
        <p>${cache ? `XP sweep · ${Math.ceil(cache.remainingMs / 1000)}s left. Follow the gold arrow for loose shards and a grenade.` : 'The gold arrow marks an XP sweep. Grab it to collect loose shards and restock a grenade.'}</p></section>
    </div>
    ${pauseAssists(run)}`;
}

/** Firing stays manual until the player turns an assist on. */
export const pauseAssists = (run: InfiniteSnapshot) => `<div class="pause-assists">
    <span><kbd>LMB</kbd> Hold to fire</span><span><kbd>Space</kbd> Hold for aim-assisted fire</span>${assistToggles(run.assists)}
  </div>`;

function storyMission(game: DepthGame): string {
  const {name} = ROOM_TEMPLATES[game.node.templateId];
  const depth = game.node.depth + 1;
  const sectors = runLength(game.expedition.run.version);
  const scene = getCampaign(game);
  if (scene?.destroyed) return `<section class="pause-card">
      <header><h3>Meridian destroyed</h3></header>
      <strong>New Earth received the warning.</strong>
      <p>All 4,111 passengers and the mercenary died aboard Meridian.</p>
    </section>
    ${pauseRoomRecords(game)}`;
  const objective = scene ? scene.action?.verb ?? (scene.stage === 'finale' ? 'Overload locked' : meridianObjective[scene.room])
    : game.storyRoom?.objective ?? '';
  const rig = getAbilities(game)?.rig ?? 'breacher';
  return `<section class="pause-hero" data-element="${RIG_CATALOG[rig].element}">
      ${roomBackdrop(game.node.templateId)}${scene?.unarmed ? '' : marinePortrait(rig, 'pause-marine')}
      <div class="pause-hero-copy">
        <span class="eyebrow">Sector ${serial(depth)} / ${sectors}
          <i class="pause-route" aria-hidden="true" style="--sectors:${sectors};--through:${100 * depth / sectors}%"></i>
        </span>
        <h3>${name}</h3>
        <p class="pause-objective">${escapeHtml(objective)}</p>
        <p>${escapeHtml(game.storyRoom ? conciseStoryStatus(game.storyStatus) : '')}</p>
      </div>
    </section>
    ${scene ? pauseRoomRecords(game) : ''}
    <section class="pause-card pause-suit" aria-label="Suit">${suitState(game)}</section>
    ${scene ? '' : pauseRoomRecords(game)}`;
}

export const pauseMission = (game: DepthGame) => {
  const run = getInfinite(game);
  return run ? infiniteMission(game, run) : storyMission(game);
};

function expeditionHeader(game: DepthGame, active: PauseTab): string {
  if (getCampaign(game)?.destroyed) return 'Meridian <span>Expedition complete</span>';
  if (active !== 'resume') return `Sector ${serial(game.node.depth + 1)} / ${runLength(game.expedition.run.version)} <span>${ROOM_TEMPLATES[game.node.templateId].name}</span>`;
  // The Mission panel already shows this room. Use the header for the whole run.
  const stats = getRunStats(game);
  const elapsed = Object.values(stats.roomTimeMs).reduce((sum, ms) => sum + ms, 0);
  return `${game.campaign?'Meridian':'Expedition'} · ${game.difficulty==='story'?'Relaxed':game.difficulty} <span>${stats.kills.total} ${stats.kills.total === 1 ? 'kill' : 'kills'}</span><span>${survivalTime(elapsed / 1000)} combat</span>`;
}

/** One frame for every tab, so Resume and the exit keep their place. */
export function pauseFrame(game: DepthGame, active: PauseTab, panel: string, graphicsLost: boolean): string {
  const run = getInfinite(game);
  const ending = getCampaign(game)?.destroyed;
  const tabs = ending ? ENDING_TABS : TABS;
  const location = run ? `${infiniteMark} Infinite <span>Wave ${run.wave} · ${survivalTime(game.elapsed)}</span>`
    : expeditionHeader(game, active);
  const note = run ? 'Leaving ends this run. Your expedition checkpoint stays safe.'
    : ending ? game.checkpointWarning || 'Returning to the title skips the rest of the ending.'
    : game.checkpointWarning || (game.checkpointNote.startsWith('Checkpoint saved') ? 'Checkpoint saved · leaving resumes last room boundary' : 'No checkpoint yet · clear this room to save');
  const fullscreenActive = isFullscreenActive();
  const fullscreenSupported = isFullscreenSupported();
  const fullscreenAction = fullscreenActive ? 'Exit fullscreen' : 'Enter fullscreen';
  const fullscreenHint = fullscreenSupported ? `${fullscreenAction} (F11 or Alt+Enter)` : 'Fullscreen is unavailable in this browser';
  return `<section class="panel pause-panel screen-enter">
    <div class="screen-heading"><h2>${graphicsLost ? 'Restoring graphics…' : 'Paused'}</h2><div class="pause-heading-meta"><span class="pause-location">${location}</span><button id="pause-fullscreen" type="button" class="icon-button pause-fullscreen" data-fullscreen-toggle aria-pressed="${fullscreenActive}" aria-label="${fullscreenAction}" title="${fullscreenHint}"${fullscreenSupported ? '' : ' disabled'}>${icon(fullscreenActive ? 'exit-fullscreen' : 'fullscreen')}</button></div></div>
    <div class="pause-nav"><div class="pause-tabs" role="tablist" aria-label="Pause menu" style="--tab-count:${tabs.length}">${tabs.map(([tab, label, mark]) =>
      `<button id="tab-${tab}" role="tab" data-tab="${tab}" data-pause-tab="${tab}" aria-selected="${active === tab}" aria-controls="pause-tabpanel" tabindex="${active === tab ? '0' : '-1'}">${icon(mark)}${label}</button>`).join('')}</div>
      <span class="pause-nav-hint" aria-hidden="true"><kbd>←</kbd><kbd>→</kbd> Switch tabs</span></div>
    <div id="pause-tabpanel" role="tabpanel" aria-labelledby="tab-${active}" tabindex="0">${panel}</div>
    <footer class="pause-footer"><button id="resume" class="primary" ${graphicsLost ? 'disabled' : ''}>Resume <kbd>Esc</kbd></button>${graphicsLost ? '<button id="recover" class="secondary">Reload game</button>' : ''}
      <button id="menu" class="${run ? 'danger-button' : 'secondary'}" aria-describedby="pause-note">${run ? `End run ${icon('close')}` : `Return to title ${icon('arrow', 'screen-arrow')}`}</button>
      <p id="pause-note" class="save-note" role="status" title="${escapeHtml(run || ending ? note : game.checkpointNote)}">${escapeHtml(note)}</p></footer>
  </section>`;
}
