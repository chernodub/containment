import {EXPEDITION_BOONS, difficultyLabel} from '../../game/difficulty';
import {HeadquartersStore, HQ_KEY, equipped, launchName, restored} from '../headquarters/progress';
import {HeadquartersScreen, headquartersButton} from '../headquarters/screen';
import {blueprint} from '../headquarters/archives';
import {marinePortrait} from './rigPortraits';
import {descent, missionBadge} from '../icons/insignia';
import type {InfiniteAssists} from '../../game/infinite/types';
import {recipeGoalValue, repeatCoreOf, repeatFit} from '../repeatCore';
import { isStationLinkId, stationCard, type StationLinkId } from '../../game/roguelike/stations';
import {noteModuleFit} from '../hud/moduleFitNotice';
import {MUTATION_CATALOG} from '../../game/roguelike/mutationCatalog';
import {offeredHandling} from '../boonBenefits';
import {HANDLING, isModuleDecision, type ModuleDecision} from '../../game/roguelike/handlingVariants';
import {FIELD_RECORD_KEY, LIAISON_KEY, RECIPE_PREFERENCE_KEY, LIAISON_THRESHOLD, liaisonProgress, fieldCardId, loadFieldRecord, recordClaim, recordRunEnd, refreshFieldRecord, saveFieldRecord, type FieldRecord} from '../fieldRecord';
import '../styles/field-record.css';
import {emptySlotCues} from '../hud/emptySlotCues';
import type {DepthGame} from '../../DepthGame';
import type {DepthRenderer} from '../../render/DepthRenderer';
import type {InputController} from '../../InputController';
import type {AudioSystem} from '../../game/audio/AudioSystem';
import {loadAudioPreferences, saveAudioPreferences} from '../../game/audio/preferences';
import {loadCheckpoint} from '../../game/roguelike/checkpoints';
import {generateRun, runLength} from '../../game/roguelike/run';
import {ROOM_TEMPLATES} from '../../game/roguelike/roomTemplates';
import type {HitConfirmation} from '../hud/HitConfirmation';
import type {RigId} from '../../game/abilities/contract';
import {InfiniteSetup, bindAssists, infiniteResults, randomArenaSeed} from './infinite';
import {getHeadquartersReturn, setInfiniteAssists, isInfiniteGame, getInfinite, getInfiniteBest, survivalTime, clearClosingLessons,getRunStats, getUiPhase, hasAudioDirector, playUiCue, isStoryModeGame, getAwakeningPrologue, getSeenStoryBeats, wasStoryBeatCondensed, interactStory, skipStory} from '../gameAdapter';
import {STORY_MEMORY_KEY, STORY_MODE_PREF_KEY, condensedBeatsForRun, loadStoryMemory, loadStoryModeEnabled, recordHeardStoryLine, recordSeenStoryBeats, recordStoryAttempt, recordStoryVictory, saveStoryModeEnabled, setReplayFullStory, shouldPlayOpeningBreakout} from '../storyMemory';
import {selectDivisionDispatch, selectPurserTransmission, storyServiceStamp} from '../../game/roguelike/storyScript';
import {dispatchStrip, modeSelector, prologueScreen, replayOpening, serviceStationStrip, storyDestroyPanel, transmissionStrip, type ExpeditionMode} from './storyTemplates';
import {el} from '../shell';
import {icon} from '../icons';
import {controlsScreen,escapeHtml,titleScreen} from './initialTemplates';
import type {PauseTab} from './templates';
import * as secondary from './templates';
import '../styles/screens.css';
import '../styles/division-cache.css';
import {ABILITY_CATALOG,RIG_CATALOG} from '../../game/abilities/catalog';
import {boonMeta,CORE_DIVISION_IDS,DIVISIONS,type CoreDivisionId,type RewardSourceId} from '../../game/roguelike/divisions';
import {clearRoomRecord} from '../storyPresentation';
import {revealTitleLayers} from './title/keyArt';
import {installBoonInspection} from './boonInspection';
import {comboFor,createRewardJuice,type PickPlan} from '../rewardJuice';

export type ScreenSettings = {
  render(): string;
  bind(root: HTMLElement): void;
  reset?(): void;
  readonly quality: 'high'|'low';
};
export type ScreenContext = {
  game: DepthGame;
  renderer: DepthRenderer;
  input: InputController;
  audio: AudioSystem;
  confirmation: HitConfirmation;
  storage: Storage|null;
  pause: () => void;
  start: (resume?: boolean, retry?: boolean, liaison?:CoreDivisionId, recipe?:StationLinkId) => void;
  deployInfinite: (rig: RigId, seed: number, assists: InfiniteAssists) => void;
  presentRoom: () => void;
  graphicsLost: () => boolean;
  recovering: () => boolean;
  settings?: ScreenSettings;
};

/** Owns blocking screens and native actions; simulation remains behind public methods. */
export function createScreens(context: ScreenContext) {
  const {game, renderer, input, audio, confirmation, storage, pause, start} = context;
  let stationSession:ReadonlySet<string>|undefined, stationOfferState:'unknown'|'unseen'='unknown';
  const shownStationLinks=new Set<StationLinkId>();
  let fieldRecord=loadFieldRecord(storage), fieldChange:ReturnType<typeof recordRunEnd>|undefined, fieldSeeded=false;
  const headquarters=new HeadquartersScreen(new HeadquartersStore(storage,fieldRecord));
  let recordedSession:ReadonlySet<string>|undefined;
  const launch=()=>equipped(headquarters.store.data,fieldRecord);
  const makeId=()=>crypto.randomUUID?.()??Date.now().toString(36);
  // Another tab may have finished expeditions since this one last read the record: start every write from what is stored.
  const refreshField=()=>{if(!fieldSeeded&&!headquarters.fieldUnsaved)fieldRecord=refreshFieldRecord(storage,fieldRecord);};
  const saveField=()=>{headquarters.fieldUnsaved=!saveFieldRecord(storage,fieldRecord);};
  const fieldSeed=()=>{const {version,seed}=game.expedition.run;return `${version}:${seed}`;};
  const fieldRunId=()=>fieldRecord.active?.seed===fieldSeed()?fieldRecord.active.id:fieldSeed();
  const claimFieldCard=(id:string|undefined)=>{
    if(isInfiniteGame(game))return;
    refreshField();
    const updated=recordClaim(fieldRecord,id,fieldRunId());
    if(updated!==fieldRecord){fieldRecord=updated;saveField();}
  };
  const disposeBoonInspection = installBoonInspection(el('overlay'));
  const setup = new InfiniteSetup();
  let difficultyOpen = false;
  let pendingDifficulty = '';
  const modes = ['story','standard','veteran'] as const;
  let selectedDifficulty: typeof modes[number] = 'standard';
  let hasStoredDifficulty = false;
  try { const saved = storage?.getItem('containment.difficulty.v1'); if (modes.includes(saved as typeof modes[number])) { selectedDifficulty = saved as typeof modes[number]; hasStoredDifficulty = true; } } catch {}
  let storyMemory = loadStoryMemory(storage);
  let selectedMode: ExpeditionMode = loadStoryModeEnabled(storage) ? 'story' : 'expedition';
  if (selectedMode === 'story' && !hasStoredDifficulty) selectedDifficulty = 'story';
  const unlockedLiaison=(value:string|null|undefined)=>{
    if(!fieldRecord.runs)return undefined;
    const id=CORE_DIVISION_IDS.find(id=>id===value);
    return id&&liaisonProgress(fieldRecord)[id].unlocked?id:undefined;
  };
  let selectedLiaison='none';
  try {selectedLiaison=unlockedLiaison(storage?.getItem(LIAISON_KEY))??'none';}catch{}
  const activeLiaison=()=>unlockedLiaison(selectedLiaison);
  const liaisonCards=()=>{
    if(!fieldRecord.runs)return '';
    const progress=liaisonProgress(fieldRecord), selected=activeLiaison()??'none';
    const info=selected==='none'?`No preferred Division. Take ${LIAISON_THRESHOLD} cards from a Division to unlock its liaison.`:
      `Start with a guaranteed ${ABILITY_CATALOG[RIG_CATALOG[selected].abilities.tactical].name} offer. More ${DIVISIONS[selected].short} Caches appear until Resonance activates.`;
    return `<section class="mission-liaisons" aria-labelledby="liaison-title"><h3 id="liaison-title">Division Liaison</h3>
      <div class="liaison-cards"><button id="liaison-none" data-liaison="none" aria-pressed="${selected==='none'}">${icon('reload')}<b>None</b><span>Open draw</span></button>${CORE_DIVISION_IDS.map(id=>{
        const division=DIVISIONS[id], {count,unlocked}=progress[id], tactical=RIG_CATALOG[id].abilities.tactical;
        return `<button id="liaison-${id}" data-liaison="${id}" aria-pressed="${selected===id}" ${unlocked?'':'aria-disabled="true"'} style="--division:${division.color}">
          ${marinePortrait(id)}<b>${division.short}</b>
          <span>${unlocked?icon(tactical)+ABILITY_CATALOG[tactical].name:`${icon('lock')}<span class="sr-only">Locked. Cards taken </span>${count} / ${LIAISON_THRESHOLD}`}</span></button>`;
      }).join('')}</div><p role="status">${info}</p></section>`;
  };
  const difficultySummary = (mode: typeof modes[number]) => {
    if (mode === 'story') return 'Gentler attacks and more healing. Boons stack at full damage.';
    const pressure = mode === 'veteran' ? 'Faster enemies and less armor.' : 'Balanced combat and recovery.';
    const percent = Math.round(EXPEDITION_BOONS[mode].overlapDamage * 100);
    return `${pressure} Extra hits from overlapping boons deal ${percent}% damage.`;
  };
  const difficultyCards = () => {
    storyMemory = loadStoryMemory(storage);
    const seenOpening = storyMemory.seenBeats.includes('awakening-breakout');
    const replay = selectedMode === 'story' && seenOpening ? replayOpening(storyMemory.replayFullStory) : '';
    const beginLabel = selectedMode === 'story' ? 'Begin story' : 'Begin expedition';
    return `<section class="panel difficulty-panel" aria-labelledby="difficulty-title"><span class="eyebrow">New expedition</span><h2 id="difficulty-title">Mission profile</h2>${modeSelector(selectedMode, seenOpening, descent)}<div class="difficulty-cards">${modes.map((mode,index)=>`<button id="difficulty-${mode}" data-difficulty="${mode}" aria-pressed="${selectedDifficulty===mode}">${missionBadge(index)}<b>${difficultyLabel(mode)}</b><span>${difficultySummary(mode)}</span></button>`).join('')}</div>${liaisonCards()}${restored(headquarters.store.data)?`<button class="hq-profile" id="headquarters">${icon('ship')}<b>Headquarters</b> ${launchName(launch())}<span>Change ${icon('arrow')}</span></button>`:''}<div class="difficulty-actions"><button id="difficulty-back" class="quiet"><kbd>Esc</kbd> Back</button>${replay}<button id="difficulty-begin" class="primary">${beginLabel} ${icon('arrow','screen-arrow')}</button></div></section>`;
  };
  let commsMemoKey = '';
  let commsMemoHtml = '';
  let wasPrologue = false;
  function resolveStoryRewardComms(forShop: boolean): string {
    const {run} = game.expedition;
    if (!isStoryModeGame(game) || run.bonusDraft) return '';
    const condensed = wasStoryBeatCondensed(game);
    const key = `${run.seed}:${game.node.id}:${run.phase}:${condensed}:${forShop ? 'shop' : game.rewardSource ?? 'none'}`;
    if (key === commsMemoKey) return commsMemoHtml;
    commsMemoKey = key;
    storyMemory = loadStoryMemory(storage);
    const heard = new Set(storyMemory.heardLines);
    const lowHealth = game.combat.snapshot.health <= 45;
    const room = game.node.templateId;
    const directPurserRoom = room === 'breached-loading-bay' || room === 'transmission-chamber' || room === 'coolant-plant';
    if (forShop) {
      if (directPurserRoom || condensed) {
        const line = selectPurserTransmission({room: room as import('../../game/roguelike/storyRooms').StoryTemplateId, timing: 'clear', seed: run.seed, liaison: run.liaison, guardianRoute: run.guardianRoute, lowHealth, heardIds: heard});
        if (line && (room === 'breached-loading-bay' || !heard.has(line.id) || condensed)) {
          storyMemory = recordHeardStoryLine(storage, storyMemory, line.id);
          return (commsMemoHtml = transmissionStrip(line));
        }
      }
      const rewardKind = game.node.reward === 'healing' ? 'healing' : 'supplies';
      return (commsMemoHtml = serviceStationStrip(storyServiceStamp(game.node.depth, rewardKind), rewardKind));
    }
    const starting = run.phase === 'starting-boon';
    if (starting) {
      const purser01 = selectPurserTransmission({room: 'awakening-bay', timing: 'entry', seed: run.seed, liaison: run.liaison, guardianRoute: run.guardianRoute, lowHealth: false, heardIds: storyMemory.replayFullStory ? new Set() : heard});
      if (purser01 && (storyMemory.replayFullStory || !heard.has(purser01.id))) {
        storyMemory = recordHeardStoryLine(storage, storyMemory, purser01.id);
        return (commsMemoHtml = transmissionStrip(purser01));
      }
    } else if (directPurserRoom || condensed) {
      const purserClear = selectPurserTransmission({room: room as import('../../game/roguelike/storyRooms').StoryTemplateId, timing: 'clear', seed: run.seed, liaison: run.liaison, guardianRoute: run.guardianRoute, lowHealth, heardIds: heard});
      if (purserClear && (room !== 'coolant-plant' || Boolean(run.guardianRoute))) {
        storyMemory = recordHeardStoryLine(storage, storyMemory, purserClear.id);
        return (commsMemoHtml = transmissionStrip(purserClear));
      }
    }
    const hasSynergyOffer = game.rewardOffers.some(offer => offer.class === 'crosslink' || offer.class === 'singular' || Boolean(offer.station));
    const guardianCache = game.node.reward === 'rare-upgrade' || (game.node.depth === 12 && Boolean(run.guardianRoute));
    const view = selectDivisionDispatch({source: game.rewardSource, starting, depth: game.node.depth, cleared: run.completedNodeIds.includes(game.node.id), seed: run.seed, lowHealth, hasSynergyOffer, guardianCache, liaison: run.liaison, heardIds: heard});
    if (view) {
      if (!view.silent) storyMemory = recordHeardStoryLine(storage, storyMemory, view.id);
      return (commsMemoHtml = dispatchStrip(view));
    }
    return (commsMemoHtml = '');
  }
  function advancePrologue(): void {
    const current = getAwakeningPrologue(game);
    if (!current || context.graphicsLost() || recoveryPending) return;
    const cue = current.cue;
    const wasLast = current.index >= 3;
    if (!interactStory(game)) return;
    playUiCue(audio, cue);
    if (wasLast) {
      storyMemory = recordSeenStoryBeats(storage, loadStoryMemory(storage), getSeenStoryBeats(game));
      syncScreen(true);
      if (!context.graphicsLost() && !recoveryPending) revealDraft();
    } else {
      syncScreen(true);
    }
  }
  function skipPrologue(): void {
    if (!getAwakeningPrologue(game) || context.graphicsLost() || recoveryPending) return;
    skipStory(game);
    playUiCue(audio, 'back');
    storyMemory = recordSeenStoryBeats(storage, loadStoryMemory(storage), getSeenStoryBeats(game));
    syncScreen(true);
    if (!context.graphicsLost() && !recoveryPending) revealDraft();
  }
  let settingsOpen = false;
  let creditsOpen = false;
  let controlsOpen = false;
  let recoveryPending = false;
  let recoveryFocus = '';
  let recoveryStatus = '';
  let selectedRoute = '';
  let routeNode = '';
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let screenKey = '';
  let previousStatus = '';
  let dismissedRecord = '';
  let pendingHandling: {key:string; selected?:ModuleDecision; run:DepthGame['expedition']['run']} | undefined;
  let pauseTab: PauseTab = 'resume';
  let legacyQuality: 'high'|'low' = 'high';
  let audioPreferences = loadAudioPreferences(storage);

  // Retain the original audio controls until the persisted settings view is supplied.
  function legacySettings(): string {
    return `<div class="settings"><label>Graphics<select id="quality"><option value="high" ${legacyQuality==='high'?'selected':''}>High</option><option value="low" ${legacyQuality==='low'?'selected':''}>Low</option></select></label><div class="sound-settings"><div class="sound-heading"><label for="master-volume">Master volume</label><output id="volume-value" for="master-volume">${Math.round(audioPreferences.master*100)}%</output></div><div class="sound-controls"><input id="master-volume" type="range" min="0" max="100" step="1" value="${Math.round(audioPreferences.master*100)}" aria-valuetext="${Math.round(audioPreferences.master*100)} percent${audioPreferences.muted?', muted':''}"><button id="sound" class="text-button" aria-label="Mute sound" aria-pressed="${audioPreferences.muted}">${audioPreferences.muted?'Unmute':'Mute'}</button></div></div>${controlsScreen()}<a href="${import.meta.env.BASE_URL}audio-credits.html" target="_blank" rel="noopener">Credits ↗</a></div>`;
  }

  function listen(id: string, callback: () => void): void {
    el('overlay').querySelector<HTMLElement>(`[id="${id}"]`)?.addEventListener('click', () => {
      if ((context.graphicsLost() || recoveryPending) && !['recover','graphics-continue'].includes(id)) return;
      callback();
    });
  }

  function closeDrawer(): void {
    const focus=settingsOpen?'settings':controlsOpen?'controls':'menu-credits';
    settingsOpen=false;controlsOpen=false;creditsOpen=false;
    playUiCue(audio,'back');syncScreen(true);el('overlay').querySelector<HTMLElement>(`[id="${focus}"]`)?.focus();
  }

  function continueGraphics(): void {
    if (context.graphicsLost() || context.recovering()) return;
    recoveryPending=false;syncScreen(true);
    // Combat always returns to pause; only the player's Resume releases it.
    const restored=recoveryFocus?el('overlay').querySelector<HTMLElement>(`[id="${recoveryFocus}"]`):null;
    if(restored)restored.focus();else {const panel=el('overlay').firstElementChild as HTMLElement|null;if(panel){panel.tabIndex=-1;panel.focus();}}
  }

  function updateSound(): void {
    audio.setMasterVolume(audioPreferences.muted?0:audioPreferences.master);
    saveAudioPreferences(storage,audioPreferences);
    const percent=Math.round(audioPreferences.master*100);
    el('volume-value').textContent=`${percent}%`;
    el('master-volume').setAttribute('aria-valuetext',`${percent} percent${audioPreferences.muted?', muted':''}`);
    el('sound').textContent=audioPreferences.muted?'Unmute':'Mute';
    el('sound').setAttribute('aria-pressed',String(audioPreferences.muted));
  }

  function setPauseTab(tab: PauseTab, focusTab = false): void {
    if (tab !== 'settings') pendingDifficulty='';
    pauseTab = tab;
    playUiCue(audio,'tab');
    syncScreen(true);
    if (focusTab) el(`tab-${tab}`).focus();
  }

  function positionBuildTooltip(card: HTMLElement): void {
    const tooltip=card.querySelector<HTMLElement>('.boon-tooltip');
    const panel=card.closest('.panel')?.getBoundingClientRect();
    if (!tooltip || !panel) return;
    const box=card.getBoundingClientRect(), width=tooltip.offsetWidth;
    const left=box.left+box.width/2-width/2;
    const shift=Math.max(panel.left+8-left,Math.min(0,panel.right-8-left-width));
    card.style.setProperty('--tooltip-shift',`${shift}px`);
  }

  const juice=createRewardJuice({play:cue=>playUiCue(audio,cue)});
  const emptySlotCue=()=>playUiCue(audio,'slot-empty');
  emptySlotCues.set(game,emptySlotCue);
  let recipeReceipt: {revision:number;name:string;logistics:boolean}|undefined;
  let installedBonus: {node:string;offer:DepthGame['rewardOffers'][number]}|undefined;
  let revealTimer: number|undefined;
  function revealDraft(): void {
    window.clearTimeout(revealTimer);
    if(!game.rewardOffers.length) return;
    // The ceremony deals the cards in, plays their sounds and lights the rarer ones; it never gates a click or a key.
    juice.deal(el('overlay'));
  }

  function commitReward(key?: string, form?: ModuleDecision): void {
    if(context.graphicsLost()||recoveryPending||game.status!=='reward') return;
    const picked=game.rewardOffers.find(offer=>offer.key===key),wasBonus=game.expedition.run.bonusDraft;
    // Capture the cards before the pick rewrites the overlay: the ceremony animates copies, so the next screen is never delayed.
    const plan:PickPlan|null=key!==undefined&&picked?juice.prepare(el('overlay'),key,picked,comboFor(game,picked)):null;
    if(key!==undefined) {
      const module=game.moduleHandling(key);
      const pin=game.expedition.run.recipePin;
      const completing=pin&&picked?.station===pin&&!game.expedition.build.stationCards?.includes(pin);
      const logistics=game.rewardSource==='logistics';
      if(!game.chooseOffer(key,form)) {if(plan)juice.abort(plan);return;}
      if(completing&&game.expedition.build.stationCards?.includes(pin)) {
        const name=stationCard(pin)?.definition.name;
        if(name) recipeReceipt={revision:game.roomRevision,name,logistics};
      }
      if(module&&(form==='a'||form==='b')&&form!==module.current){
        const {amplifier}=module, name=MUTATION_CATALOG[amplifier].name, fit=HANDLING[amplifier][form].name;
        noteModuleFit(game,amplifier,module.kind==='exchange'?`${name} fitted · ${fit}`:`${name} switched to ${fit}`);
      }
      if(module?.kind==='exchange'&&(form==='a'||form==='b'))claimFieldCard(module.amplifier);
      else if(picked)claimFieldCard(fieldCardId(picked));
    } else if(!game.claimResources(null)) {if(plan)juice.abort(plan);return;}
    pendingHandling=undefined;
    if(plan)juice.start(plan);
    else if(key!==undefined) playUiCue(audio,picked?.kind==='overclock'?'overclock-acquired':'boon-acquired');
    if(picked&&!wasBonus&&game.expedition.run.bonusDraft){
      // The simulation already holds the bonus Cache, so the screen shows it now and its keys work from this frame.
      // The picked card's glyph keeps flying over it; the outgoing cards leave no text behind.
      installedBonus=game.expedition.run.bonusDraftReason?undefined:{node:game.node.id,offer:picked};
      window.clearTimeout(revealTimer);
      syncScreen(true);
      if(!context.graphicsLost()&&!recoveryPending)revealDraft();
      return;
    }
    syncScreen();
  }

  function showHandling(root: HTMLElement): void {
    if(!pendingHandling) return;
    const {key,selected}=pendingHandling;
    const offer=game.rewardOffers.find(card=>card.key===key);
    const panel=root.querySelector<HTMLElement>('[data-reward-step]');
    if(!offer||!panel) return;
    panel.dataset.rewardStep='handling';
    for(const child of panel.children) if(child instanceof HTMLElement&&!child.matches('.save-note')) child.inert=true;
    const subject=game.moduleHandling(key)?.amplifier??offeredHandling(game.expedition.build,offer);
    panel.insertAdjacentHTML('beforeend',secondary.handlingPanel(game,offer,selected,repeatFit(game,subject)));
    for(const [index,button] of [...panel.querySelectorAll<HTMLButtonElement>('button[data-handling]')].entries()){
      const form=button.dataset.handling;
      if(!isModuleDecision(form))continue;
      const detail=panel.querySelector<HTMLElement>(`[data-handling-detail="${form}"]`);
      if(detail){detail.id=`handling-detail-${index}`;button.setAttribute('aria-controls',detail.id);}
      button.setAttribute('aria-expanded','false');
      button.addEventListener('click',()=>{if(button.isConnected&&pendingHandling) openReward(key,form);});
    }
    panel.querySelector('[data-handling-back]')?.addEventListener('click',()=>{
      if(!pendingHandling||context.graphicsLost()||recoveryPending) return;
      pendingHandling=undefined;
      game.holdRewardChoice(null);
      syncScreen(true);
      root.querySelector<HTMLElement>(`[data-mutation="${key}"]`)?.focus({preventScroll:true});
    });
    (panel.querySelector<HTMLElement>(`[data-handling="${selected??''}"]`)??panel.querySelector<HTMLElement>('button[data-handling]'))?.focus();
  }

  function openReward(key?: string, form?: ModuleDecision): void {
    if(context.graphicsLost()||recoveryPending||game.status!=='reward') return;
    const offer=game.rewardOffers.find(card=>card.key===key);
    if(offer&&(offeredHandling(game.expedition.build,offer)||game.moduleHandling(offer.key))&&!form){
      if(pendingHandling)return;
      game.holdRewardChoice(offer.key);
      pendingHandling={key:offer.key,run:game.expedition.run};
      syncScreen(true);
      return;
    }
    // Taking the card (or salvaging) is the whole decision: the game deals the next Cache.
    commitReward(key,form);
  }

  function bindRecipePins(root: HTMLElement) {
    const nextPins=[...root.querySelectorAll<HTMLButtonElement>('[data-recipe-next]')]
      .map(button=>{const text=button.querySelector<HTMLElement>('.cf-repeat-label')??button;return {button,text,label:button.dataset.recipeLabel??(button.dataset.recipeLabel=text.textContent??'')};});
    const preferenceValue=(button: HTMLButtonElement)=>{
      const {recipePin,returnFit,repeat}=button.dataset;
      return recipePin&&isStationLinkId(recipePin)?recipeGoalValue(recipePin,repeat!==undefined,returnFit):recipePin;
    };
    const syncNextPins=()=>{
      let selected:string|null|undefined;
      try{selected=storage?.getItem(RECIPE_PREFERENCE_KEY);}catch{}
      for(const {button,text,label} of nextPins){
        const active=selected===preferenceValue(button);
        text.textContent=!active?label:button.hasAttribute('data-repeat')?'Cancel Repeat':'Unpin for next expedition';
        button.setAttribute('aria-pressed',String(active));
      }
    };
    syncNextPins();
    // Trying a combo is one press: start with it pinned, at the difficulty just played, as Quick start does.
    root.querySelectorAll<HTMLButtonElement>('[data-try]').forEach(button=>{
      const id=button.dataset.try;
      if(button.dataset.recipeBound||!id||!isStationLinkId(id))return;
      button.dataset.recipeBound='true';
      button.addEventListener('click',()=>{playUiCue(audio,'confirm');start(false,false,activeLiaison(),id);});
    });
    root.querySelectorAll<HTMLButtonElement>('[data-recipe-pin]').forEach(button=>{
      if(button.dataset.recipeBound)return;
      button.dataset.recipeBound='true';
      button.addEventListener('click',()=>{
        const id=button.dataset.recipePin;
        const next=button.hasAttribute('data-recipe-next');
        if(!id||!isStationLinkId(id)&&!(next&&repeatCoreOf(id)))return;
        if(next){
          try {
            if(!storage)throw new Error('Preferences unavailable');
            const value=preferenceValue(button)??id;
            if(storage.getItem(RECIPE_PREFERENCE_KEY)===value)storage.removeItem(RECIPE_PREFERENCE_KEY);
            else storage.setItem(RECIPE_PREFERENCE_KEY,value);
            syncNextPins();
          } catch {
            (button.querySelector('.cf-repeat-label')??button).textContent='Could not save your recipe pin';
          }
          return;
        }
        const inLoadoutCatalog=!!button.closest('.loadout-recipes');
        if(!isStationLinkId(id)||!game.pinRecipe(id))return;
        syncScreen(true);
        const catalog=inLoadoutCatalog?root.querySelector<HTMLDetailsElement>('.loadout-recipes'):null;
        if(catalog)catalog.open=true;
        const replacement=(catalog??root).querySelector<HTMLButtonElement>(`[data-recipe-pin="${id}"]`);
        for(let disclosure=replacement?.closest('details');disclosure;disclosure=disclosure.parentElement?.closest('details'))disclosure.open=true;
        replacement?.focus({preventScroll:!catalog});
      });
    });
  }

  function bindInfinite(root: HTMLElement): void {
    const run = getInfinite(game);
    const show = () => {
      setup.show(run);
      playUiCue(audio,'tab');
      syncScreen(true);
      root.querySelector<HTMLButtonElement>('[data-infinite-rig][aria-pressed=true]')?.focus();
    };
    listen('infinite', show);
    listen('infinite-change', show);
    listen('infinite-back', () => {
      setup.open = false;
      playUiCue(audio,'back');
      syncScreen(true);
      el(run ? 'infinite-change' : 'infinite')?.focus();
    });
    if (root.querySelector('#infinite-setup')) setup.bind(root, () => playUiCue(audio,'select'), context.deployInfinite);
    if (!run) return;
    if (game.status === 'paused') bindAssists(root, value => {
      if (setInfiniteAssists(game, value)) playUiCue(audio, 'select');
    });
    listen('infinite-new', () => context.deployInfinite(run.rig, randomArenaSeed(), run.assists));
    listen('infinite-retry', () => context.deployInfinite(run.rig, run.seed, run.assists));
  }

  function bindActions(root: HTMLElement): void {
    bindInfinite(root);
    bindRecipePins(root);
    listen('destroy-ship',()=>{
      if(game.authorizeDestruction()) { input.reset(); playUiCue(audio,'confirm'); syncScreen(); }
    });
    listen('recover',()=>location.reload());
    listen('headquarters',()=>{
      headquarters.store.refresh();
      headquarters.show();
      playUiCue(audio,'tab');
      syncScreen(true);
      root.querySelector<HTMLElement>('[data-terminal][aria-pressed=true]')?.focus();
    });
    const closeHeadquarters=()=>{
      headquarters.open=false;
      playUiCue(audio,'back');
      syncScreen(true);
      el('headquarters')?.focus();
    };
    listen('hq-back',closeHeadquarters);
    listen('hq-play',()=>{
      if(difficultyOpen)return closeHeadquarters();
      headquarters.open=false;
      if(isInfiniteGame(game))game.menu();
      difficultyOpen=true;
      playUiCue(audio,'confirm');
      syncScreen(true);
      el('difficulty-'+selectedDifficulty)?.focus();
    });
    if(headquarters.open)headquarters.bind(root,fieldRecord,(focus,repair)=>{
      playUiCue(audio,repair?'purchase':'select');
      const aside=root.querySelector('.hq-aside');
      syncScreen(true);
      const next=root.querySelector('.hq-aside');
      if(aside&&next&&!focus.startsWith('hq-prev')&&!focus.startsWith('hq-next')&&next.querySelector('#'+focus))next.scrollTop=aside.scrollTop;
      el(focus)?.focus({preventScroll:true});
      el(focus)?.scrollIntoView({block:'nearest'});
      if(repair&&!motion.matches)root.querySelector('[data-terminal][aria-pressed=true]')?.parentElement?.animate(
        [{filter:'brightness(1.7)'},{filter:'brightness(1)'}],{duration:680,easing:'ease-out'});
    });
    listen('start',()=>{
      playUiCue(audio,'select');
      const offered=game.status==='dead'||game.status==='complete'?secondary.debriefLiaison(game,fieldRecord,fieldChange):undefined, recruited=offered&&unlockedLiaison(offered)?offered:undefined;
      if(recruited){selectedLiaison=recruited;try{storage?.setItem(LIAISON_KEY,recruited);}catch{}}
      difficultyOpen=true;syncScreen(true);el(recruited?`liaison-${recruited}`:`difficulty-${selectedDifficulty}`)?.focus();
    });
    listen('difficulty-back',()=>{playUiCue(audio,'back');difficultyOpen=false;syncScreen(true);el('start')?.focus();});
    listen('difficulty-begin',()=>{game.setDifficulty(selectedDifficulty);difficultyOpen=false;playUiCue(audio,'confirm');start(false,false,activeLiaison());});
    listen('story-replay-opening',()=>{playUiCue(audio,'toggle');storyMemory=setReplayFullStory(storage,loadStoryMemory(storage),!storyMemory.replayFullStory);syncScreen(true);});
    listen('story-step',advancePrologue);
    listen('story-skip-opening',skipPrologue);
    root.querySelectorAll<HTMLButtonElement>('[data-expedition-mode]').forEach(button=>button.addEventListener('click',()=>{
      const next=button.dataset.expeditionMode as ExpeditionMode;
      if(next!==selectedMode){
        playUiCue(audio,'toggle');
        selectedMode=next;
        saveStoryModeEnabled(storage,selectedMode==='story');
        if(!hasStoredDifficulty)selectedDifficulty=selectedMode==='story'?'story':'standard';
        syncScreen(true);
      }
    }));
    root.querySelectorAll<HTMLButtonElement>('[data-liaison]').forEach(button=>button.addEventListener('click',()=>{
      if(button.getAttribute('aria-disabled')==='true')return;
      if(button.getAttribute('aria-pressed')!=='true')playUiCue(audio,'toggle');
      selectedLiaison=button.dataset.liaison!;
      try{storage?.setItem(LIAISON_KEY,selectedLiaison);}catch{}
      syncScreen(true);
    }));
    root.querySelectorAll<HTMLButtonElement>('[data-difficulty]').forEach(button=>button.addEventListener('click',()=>{
      if(selectedDifficulty!==button.dataset.difficulty)playUiCue(audio,'toggle');
      selectedDifficulty=button.dataset.difficulty as typeof modes[number];
      hasStoredDifficulty=true;
      try{storage?.setItem('containment.difficulty.v1',selectedDifficulty);}catch{}
      syncScreen(true);
    }));
    root.querySelectorAll<HTMLButtonElement>('[data-easier]').forEach(button=>button.addEventListener('click',()=>{pendingDifficulty=button.dataset.easier!;syncScreen(true);el('difficulty-confirm')?.focus();}));
    listen('difficulty-cancel',()=>{
      const previous=pendingDifficulty;
      pendingDifficulty=''; syncScreen(true);
      root.querySelector<HTMLElement>(`[data-easier="${previous}"]`)?.focus();
    });
    listen('difficulty-confirm',()=>{game.setDifficulty(pendingDifficulty as typeof modes[number]);pendingDifficulty='';syncScreen(true);el('tab-settings')?.focus();});
    listen('continue',()=>{playUiCue(audio,'confirm');start(true);});
    listen('settings',()=>{settingsOpen=!settingsOpen; creditsOpen=false; controlsOpen=false; playUiCue(audio,'tab'); syncScreen(true);if(settingsOpen)el('close-drawer')?.focus();});
    listen('menu-credits',()=>{creditsOpen=!creditsOpen; settingsOpen=false; controlsOpen=false; playUiCue(audio,'tab'); syncScreen(true);if(creditsOpen)el('close-credits')?.focus();});
    listen('controls',()=>{controlsOpen=!controlsOpen;settingsOpen=false;creditsOpen=false;playUiCue(audio,'tab');syncScreen(true);if(controlsOpen)el('close-drawer')?.focus();});
    listen('close-drawer',closeDrawer);
    listen('graphics-continue',continueGraphics);
    listen('close-credits',()=>{creditsOpen=false; playUiCue(audio,'back'); syncScreen(true); el('overlay').querySelector<HTMLElement>('button#menu-credits')?.focus();});
    listen('resume',pause);
    listen('skip-clear-record',()=>{clearClosingLessons(game);dismissedRecord=`${game.expedition.run.seed}:${game.roomRevision}`;syncScreen(true);(root.querySelector<HTMLElement>(':is([data-mutation],#claim,[data-route],.destroy-alternative):not(:disabled)')??root.querySelector<HTMLElement>('button:not(#destroy-ship):not(:disabled)'))?.focus();});
    listen('menu',()=>{
      game.menu(); pendingDifficulty=''; difficultyOpen=false; settingsOpen=false; creditsOpen=false; controlsOpen=false; pauseTab='resume';
      if(hasAudioDirector(audio as object)) {audio.setEnvironment(null);audio.resumeAll();}
      playUiCue(audio,'back');
      if(!hasAudioDirector(audio as object)) audio.pauseAll(); syncScreen(true);
    });
    listen('reroll',()=>{const index=[...root.querySelectorAll('[data-mutation]')].indexOf(document.activeElement!);
      if(!pendingHandling&&game.reroll()) {
        playUiCue(audio,'reroll');syncScreen(true);revealDraft();
        const card=root.querySelectorAll<HTMLButtonElement>('[data-mutation]')[index];
        (card&&!card.disabled?card:root.querySelector<HTMLButtonElement>('[data-mutation]:not(:disabled)'))?.focus({preventScroll:true});
      }});
    listen('retry-rig',()=>{playUiCue(audio,'confirm');start(false,true,activeLiaison());});
    listen('claim',()=>openReward());
    // Passing on a Cache takes the same path as an empty one.
    listen('salvage',()=>{if(game.salvageValue>0)openReward();});
    root.querySelectorAll<HTMLButtonElement>('[data-mutation]').forEach(button=>button.addEventListener('click',()=>openReward(button.dataset.mutation)));
    listen('accept-contract',()=>{if(game.acceptContract()){syncScreen(true);el('overlay').querySelector<HTMLElement>('[data-route]')?.focus();}});
    root.querySelectorAll<HTMLButtonElement>('[data-purchase]').forEach(button=>button.addEventListener('click',()=>{
      const service=button.dataset.purchase as import('../../game/roguelike/economy').ServiceId;
      const purchased=game.purchaseService(service,button.dataset.augment);
      const installed=purchased&&(service==='rig-return'||service==='final-fitting');
      if(installed)claimFieldCard(button.dataset.augment);
      playUiCue(audio,purchased?'purchase':'denied');
      syncScreen();
      if(installed)root.querySelector<HTMLElement>('#claim')?.focus({preventScroll:true});
    }));
    root.querySelectorAll<HTMLButtonElement>('[data-route]').forEach(button=>button.addEventListener('click',()=>{
      if(button.getAttribute('aria-disabled')==='true')return;
      game.route(button.dataset.route!,button.dataset.detour as import('../../game/roguelike/economy').DetourChoice|undefined,button.dataset.augment); playUiCue(audio,'confirm'); syncScreen();
    }));
    root.querySelectorAll<HTMLButtonElement>('[data-inspect-route]').forEach(button=>button.addEventListener('click',()=>{
      selectedRoute=button.dataset.inspectRoute!;playUiCue(audio,'select');syncScreen(true);
    }));
    const weaponButtons = root.querySelectorAll<HTMLButtonElement>('.pause-weapon-picker [data-weapon]');
    for (const button of weaponButtons) {
      const inspect = () => {
        for (const option of weaponButtons) {
          option.setAttribute('aria-pressed', String(option === button));
          const detail = el(option.getAttribute('aria-controls')!);
          if (detail) detail.hidden = option !== button;
        }
      };
      button.addEventListener('focus', inspect);
      button.addEventListener('click', inspect);
    }
    root.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach(button=>button.addEventListener('click',()=>setPauseTab(button.dataset.tab as PauseTab,true)));
    root.querySelectorAll<HTMLElement>('.owned-boon').forEach(card=>{
      card.addEventListener('focus',()=>positionBuildTooltip(card));
      card.addEventListener('pointerenter',()=>positionBuildTooltip(card));
    });
    if (context.settings) context.settings.bind(root);
    else {
      el('quality')?.addEventListener('change',event=>{
        legacyQuality=(event.target as HTMLSelectElement).value==='low'?'low':'high';
        renderer.setQuality(legacyQuality);
      });
      el('master-volume')?.addEventListener('input',event=>{
        audioPreferences={...audioPreferences,master:(event.target as HTMLInputElement).valueAsNumber/100}; updateSound();
      });
      listen('sound',()=>{
        audioPreferences={...audioPreferences,muted:!audioPreferences.muted}; updateSound();
        if(!audioPreferences.muted) void audio.unlock();
      });
    }
  }

  function syncScreen(force = false): void {
    context.presentRoom();
    el('room-loading').hidden=game.status!=='playing'||!renderer.roomLoading;
    const phase=getUiPhase(game);
    if(phase==='rig-select'&&!context.graphicsLost()&&!recoveryPending&&game.chooseRig('breacher')) {syncScreen(true);return;}
    const status=game.status;
    const run=game.expedition.run;
    const infinite=getInfinite(game);
    if((status==='dead'||status==='complete')&&recordedSession!==game.sessionCards){
      // A terminal snapshot is redrawn for focus, recovery and storage events.
      // Settle once per actual play session, including retries of one arena seed.
      recordedSession=game.sessionCards;
      refreshField();
      const id=infinite?'arena:'+makeId():fieldRunId();
      const discovered=!infinite&&fieldRecord.pending?.run===id?fieldRecord.pending.ids.filter(blueprint).length:0;
      headquarters.receipt=fieldRecord.lastRun===id?undefined:headquarters.store.finish({
        ...getHeadquartersReturn(game),id,newTech:discovered,firstExpedition:!infinite&&!fieldRecord.runs,
      });
      if(!infinite&&headquarters.receipt){
        fieldChange=recordRunEnd(fieldRecord,{id,won:status==='complete',sector:game.node.depth+1,owned:game.expedition.build.mutations,triggers:game.combat.protocolTriggers});
        fieldRecord=fieldChange.record;
        saveField();
      }
      if(isStoryModeGame(game)){
        storyMemory=recordSeenStoryBeats(storage,loadStoryMemory(storage),getSeenStoryBeats(game));
        if(status==='complete')storyMemory=recordStoryVictory(storage,storyMemory);
      }
    }else if(status!=='menu'&&status!=='dead'&&status!=='complete'){
      fieldChange=undefined;
      headquarters.open=false;
    }
    if(status!=='paused') pendingDifficulty='';
    if(pendingHandling&&(status!=='reward'||pendingHandling.run!==run))pendingHandling=undefined;
    if(status==='reward'&&!pendingHandling&&!context.graphicsLost()){
      // Only a pick that still has its form to choose is held across Continue.
      const held=game.pendingRewardChoice,offer=held===null?undefined:game.rewardOffers.find(card=>card.key===held);
      if(offer&&!game.pendingRewardDecision&&(offeredHandling(game.expedition.build,offer)||game.moduleHandling(offer.key)))pendingHandling={key:offer.key,run};
    }
    if (context.graphicsLost() && !recoveryPending) {
      recoveryPending=true;recoveryStatus=status;
      recoveryFocus=(document.activeElement as HTMLElement|null)?.id??'';
      input.reset();
    }
    // Restoration never dismisses this gate or changes the current choice.
    const graphicsBlocked=context.graphicsLost()||recoveryPending;
    const blocked=status!=='playing'||graphicsBlocked;
    if(routeNode!==game.node.id) {routeNode=game.node.id;selectedRoute=game.node.next[0]??'';}
    const saved=status==='menu'&&game.canContinue?loadCheckpoint(storage):null;
    const savedNode=saved?generateRun(saved.run.seed,saved.run.version,saved.run.roomOrder).nodes.find(node=>node.id===saved.run.currentNodeId):null;
    const continuation=saved&&savedNode?{
      location:saved.run.phase==='starting-boon'?'Starting cache':ROOM_TEMPLATES[savedNode.templateId].name,
      sector:savedNode.depth+1,
      total:runLength(saved.run.version),
    }:null;
    const prologue = status==='reward'&&!graphicsBlocked?getAwakeningPrologue(game):null;
    const storyConsent = status==='route'&&game.node.templateId==='manual-control-chamber'&&isStoryModeGame(game);
    // Snapshot values appear in the key only on their relevant screen, never at combat frequency.
    const key=JSON.stringify([status,phase,headquarters.open,game.node.id,setup.open,infinite?.level,infinite?.elites,difficultyOpen,pendingDifficulty,selectedDifficulty,selectedMode,storyMemory.replayFullStory,isStoryModeGame(game),prologue?.id??null,game.difficulty,settingsOpen,creditsOpen,controlsOpen,pauseTab,selectedRoute,continuation,
      game.checkpointStatus,game.checkpointWarning,game.checkpointNote,context.graphicsLost(),recoveryPending,graphicsBlocked?context.recovering():false,
      blocked?game.storyStatus:null,status==='menu'?game.canContinue:null,
      blocked?game.combat.snapshot.credits:0,status==='reward'?game.combat.snapshot:null,blocked?run.draftRoll:0,run.handlingDraftFromRoll,run.supportDraftFromRoll,run.moduleDraftFromRoll,run.bonusDraft,blocked?run.recipePin:null,
      blocked?game.expedition.build.mutations:[],status==='reward'?game.expedition.build.handlingVariants:null,status==='paused'?game.expedition.build:null,
      status==='complete'||status==='dead'?getRunStats(game):null]);
    if(!force&&key===screenKey) return;
    screenKey=key;
    if(status!==previousStatus||blocked) confirmation.clear();
    const isMenu=status==='menu';
    document.body.dataset.state=status;
    document.body.toggleAttribute('data-story',isStoryModeGame(game));
    document.body.toggleAttribute('data-infinite',!!infinite);
    document.body.toggleAttribute('data-auto-cast',!!infinite?.assists.autoCast);
    el('hud').hidden=isMenu;
    el('signature').hidden=!isMenu;
    el('shade').classList.toggle('visible',blocked&&!prologue);
    el('overlay').className=!graphicsBlocked&&headquarters.open?'hq-overlay':isMenu&&!graphicsBlocked&&!difficultyOpen&&!setup.open?'menu-overlay':'modal-overlay';
    const root=el('overlay');
    if(status==='reward'&&run.bonusDraft&&!graphicsBlocked)root.dataset.rewardBonus='true';
    else{delete root.dataset.rewardBonus;if(!run.bonusDraft)installedBonus=undefined;}
    for (const id of ['hud','world','signature']) {
      const background=el(id);
      if (!background) continue;
      background.inert=blocked;
      if(blocked) background.setAttribute('aria-hidden','true');else background.removeAttribute('aria-hidden');
    }
    root.setAttribute('role',blocked?'dialog':'presentation');
    if(blocked) root.setAttribute('aria-modal','true');else root.removeAttribute('aria-modal');
    root.setAttribute('aria-label',graphicsBlocked?'Graphics recovery':headquarters.open?'Berth 13 headquarters':setup.open?'Infinite Division selection':infinite?`Infinite ${status}`:difficultyOpen?'Mission profile':prologue?'Cryopod awakening':storyConsent?'Destroy the ship?':isMenu?'Main menu':`${status} expedition screen`);
    if(blocked&&storyConsent) root.setAttribute('aria-describedby','consent-facts');else root.removeAttribute('aria-describedby');
    if(!blocked) {
      if(infinite) recipeReceipt=undefined;
      wasPrologue=false;
      juice.keep(root,()=>{root.innerHTML='';});if(!hasAudioDirector(audio as object)) audio.resumeAll();previousStatus=status;return;
    }
    input.reset();
    if(!isMenu&&!hasAudioDirector(audio as object)) audio.pauseAll();
    const existingPrologue=prologue?root.querySelector<HTMLElement>('.story-prologue'):null;
    if(prologue&&existingPrologue) {
      existingPrologue.dataset.step=prologue.id;
      const steps=existingPrologue.querySelector<HTMLElement>('.prologue-steps');
      if(steps){
        steps.setAttribute('aria-label',`Step ${prologue.index+1} of 4`);
        steps.querySelectorAll('i').forEach((bar,i)=>bar.setAttribute('data-on',String(i<=prologue.index)));
      }
      const telemetry=existingPrologue.querySelector<HTMLElement>('#prologue-telemetry');
      if(telemetry)telemetry.textContent=prologue.telemetry;
      const detail=existingPrologue.querySelector<HTMLElement>('.prologue-detail');
      if(detail)detail.textContent=prologue.detail;
      const stepBtn=existingPrologue.querySelector<HTMLButtonElement>('#story-step');
      if(stepBtn)stepBtn.innerHTML=`<kbd>E</kbd> ${escapeHtml(prologue.actionLabel)}`;
      if(!existingPrologue.contains(document.activeElement))stepBtn?.focus({preventScroll:true});
      wasPrologue=true;
      previousStatus=status;
      return;
    }
    const settings = () => context.settings?.render()??legacySettings();
    if (stationSession!==game.sessionCards) {
      stationSession=game.sessionCards;
      shownStationLinks.clear();
      stationOfferState=game.expedition.run.phase==='starting-boon'?'unseen':'unknown';
    }
    if (!graphicsBlocked&&status==='reward') for(const offer of game.rewardOffers)
      if(offer.station&&isStationLinkId(offer.station))shownStationLinks.add(offer.station);
    let html: string;
    if(graphicsBlocked) {
      const restoring=context.graphicsLost()||context.recovering();
      const message = infinite
        ? restoring ? 'Infinite is on hold. Reloading will end this run.' : 'Your run is on hold. Continue when you are ready.'
        : restoring ? 'Your expedition is on hold. Wait for graphics to return, or reload your last checkpoint.' : 'Your expedition is still on hold. Continue when you are ready.';
      html=`<section class="panel recovery-panel" aria-labelledby="recovery-title"><h2 id="recovery-title">${restoring?'Restoring graphics…':'Graphics Restored'}</h2><p role="status">${message}</p><button id="graphics-continue" class="primary" ${restoring?'disabled':''}>${recoveryStatus==='paused'||recoveryStatus==='playing'?'Return to pause':'Continue'}</button><button id="recover" class="secondary">Reload game</button></section>`;
    }
    else if(headquarters.open) html=headquarters.render(fieldRecord,game.canContinue,difficultyOpen,game.checkpointWarning);
    else if(setup.open) html=setup.render(getInfiniteBest(game) ? survivalTime(getInfiniteBest(game)) : '––:––');
    else if(infinite&&status==='dead') html=infiniteResults(infinite,survivalTime(game.elapsed),survivalTime(getInfiniteBest(game)),getRunStats(game),secondary.buildIcons(game,true),headquarters.debrief());
    else if(difficultyOpen) html=difficultyCards();
    else if(isMenu) html=titleScreen(game,settingsOpen?settings():'',settingsOpen,creditsOpen,controlsOpen,continuation,fieldRecord,headquartersButton(headquarters.store.data));
    else if(status==='paused') html=secondary.pauseScreen(game,pauseTab,pauseTab==='settings'?settings():'',context.graphicsLost());
    else if(prologue) html=prologueScreen(prologue);
    else if(status==='reward') {
      const hasDraft=game.rewardOffers.length||game.node.reward==='upgrade'||game.node.reward==='rare-upgrade';
      html=hasDraft?secondary.draftScreen(game,installedBonus?.node===game.node.id?installedBonus.offer:undefined,infinite?undefined:fieldRecord,resolveStoryRewardComms(false)):secondary.shopScreen(game,resolveStoryRewardComms(true));
    }
    else if(status==='route') html=game.node.templateId==='manual-control-chamber'?(storyConsent?storyDestroyPanel(game.checkpointStatus==='saved'):secondary.destroyScreen()):secondary.routeScreen(game,selectedRoute);
    else html=secondary.resultsScreen(game,fieldRecord,fieldChange,stationOfferState,shownStationLinks,headquarters.debrief());
    if (!infinite && status === 'paused' && pauseTab === 'settings' && !graphicsBlocked) {
      const index=modes.indexOf(game.difficulty);
      const controls=`<aside class="pause-difficulty"><b>Difficulty: ${difficultyLabel(game.difficulty)}</b>${pendingDifficulty?`<p>Change to ${difficultyLabel(pendingDifficulty as typeof modes[number])}? You cannot raise difficulty during this expedition.</p><button id="difficulty-confirm" class="secondary">Confirm easier mode</button><button id="difficulty-cancel" class="secondary">Cancel</button>`:modes.slice(0,index).map(mode=>`<button class="secondary" data-easier="${mode}">Change to ${difficultyLabel(mode)}</button>`).join('')}</aside>`;
      html=html.replace('<footer class="pause-footer">',controls+'<footer class="pause-footer">');
    }
    if (!headquarters.open && !infinite && !prologue && !storyConsent && dismissedRecord !== `${run.seed}:${game.roomRevision}` && !graphicsBlocked) {
      const record = clearRoomRecord(game);
      if (record) html = html.replace(/(<section[^>]*>)/, '$1' + record);
    }
    if(!headquarters.open&&!graphicsBlocked&&!prologue&&recipeReceipt?.revision===game.roomRevision&&(status==='route'||status==='reward'||status==='complete')) {
      html=html.replace(/(<section[^>]*>)/,`$1<p class="division-comms recipe-complete-receipt" data-logistics="${recipeReceipt.logistics}" role="status"><b>Recipe complete</b> · ${escapeHtml(recipeReceipt.name)} taken.</p>`);
    }
    if(!headquarters.open&&!infinite&&!setup.open&&!prologue&&game.checkpointWarning&&status!=='paused') html=html.replace(/<\/(main|section)>$/,`<p class="save-note" role="status">${escapeHtml(game.checkpointWarning)}</p></$1>`);
    const active=document.activeElement as HTMLElement|null;
    const focusId=root.contains(active)?active?.id:'';
    const stock = root.querySelector<HTMLElement>('.requisition-stock');
    const focusedCard = active?.closest<HTMLElement>('[data-mutation]');
    const deal = focusedCard?.closest<HTMLElement>('[data-draft-id]')?.dataset.draftId;
    // The pause tab has space for all three groups. Keep the title drawer compact.
    const advancedOpen=root.querySelector<HTMLDetailsElement>('.settings-advanced')?.open ?? (status==='paused'&&pauseTab==='settings');
    const fieldOpen=!!root.querySelector<HTMLDetailsElement>('.title-field-record')?.open;
    const resultExpanded=status===previousStatus&&!!root.querySelector<HTMLDetailsElement>('.result-details')?.open;
    juice.keep(root,()=>{root.innerHTML=html;});
    revealTitleLayers(root);
    if(advancedOpen) root.querySelector('.settings-advanced')?.setAttribute('open','');
    if(fieldOpen) root.querySelector('.title-field-record')?.setAttribute('open','');
    if(resultExpanded) root.querySelector<HTMLDetailsElement>('.result-details')?.setAttribute('open','');
    bindActions(root);
    const nextStock = root.querySelector<HTMLElement>('.requisition-stock');
    if (stock && nextStock) nextStock.scrollTop = stock.scrollTop;
    const focusReplacement=focusId?root.querySelector<HTMLElement>(`[id="${focusId}"]`)
      : deal && focusedCard ? root.querySelector<HTMLElement>(`[data-draft-id="${CSS.escape(deal)}"] [data-mutation="${CSS.escape(focusedCard.dataset.mutation!)}"]`) : null;
    if(graphicsBlocked && !context.graphicsLost() && !context.recovering()) el('graphics-continue')?.focus();
    else if(!graphicsBlocked&&prologue) root.querySelector<HTMLElement>('#story-step')?.focus({preventScroll:true});
    else if(!graphicsBlocked&&pendingHandling) showHandling(root);
    else if(!infinite&&status==='dead'&&status!==previousStatus&&!graphicsBlocked) (root.querySelector<HTMLElement>('#start.primary')??root.querySelector<HTMLElement>('#retry-rig'))?.focus({preventScroll:true});
    else if(!graphicsBlocked&&status==='route'&&game.node.templateId==='manual-control-chamber'&&status!==previousStatus) root.querySelector<HTMLElement>('#menu')?.focus({preventScroll:true});
    else if (stock && nextStock && (active===stock || focusId?.startsWith('purchase-'))) {
      const items = [...nextStock.querySelectorAll<HTMLButtonElement>('[data-purchase]')];
      const index = Math.max(0,items.findIndex(item => item === focusReplacement));
      const replacement = active===stock ? nextStock : items.slice(index).find(item=>!item.disabled)
        ?? items.slice(0,index).reverse().find(item=>!item.disabled) ?? root.querySelector<HTMLElement>('#claim:enabled') ?? nextStock;
      replacement.focus({preventScroll:true});
      replacement.scrollIntoView({block:'nearest'});
    }
    else if(focusReplacement) focusReplacement.focus({preventScroll:true});
    else if(status!==previousStatus||graphicsBlocked||run.bonusDraft) {
      // A held fire key must never activate a newly arrived choice or restart.
      // Keyboard users can deliberately Tab to a native action or use its number key.
      if(['reward','route','dead','complete'].includes(status)) {
        const panel=root.firstElementChild as HTMLElement|null;
        if(panel) {panel.tabIndex=-1;panel.focus({preventScroll:true});}
      } else {
        // Reopening pause keeps its last tab. Follow the tablist's roving
        // tabindex so keyboard focus and the selected panel agree.
        root.querySelector<HTMLElement>('button:not(:disabled):not([tabindex="-1"]), a[href], [tabindex="0"]')?.focus({preventScroll:true});
      }
    }
    if(!graphicsBlocked&&(status!==previousStatus||wasPrologue)&&!prologue&&status==='reward'&&game.rewardOffers.length) revealDraft();
    wasPrologue=!!prologue;
    previousStatus=status;
  }

  function onKeyDown(event: KeyboardEvent): void {
    if(event.defaultPrevented||event.altKey||event.ctrlKey||event.metaKey) return;
    const target=event.target as HTMLElement|null;
    const root=el('overlay');
    if(!root.children.length || (game.status==='playing' && !recoveryPending)) return;
    const status=document.body.dataset.state;
    if(event.key==='Tab') {
      const focusable=[...root.querySelectorAll<HTMLElement>('button:not(:disabled):not([tabindex="-1"]), a[href], input:not(:disabled), select:not(:disabled), summary, [tabindex="0"]')].filter(node=>!node.closest('[inert]')&&node.getClientRects().length>0);
      const first=focusable[0],last=focusable.at(-1);
      if(event.shiftKey&&(document.activeElement===first||!root.contains(document.activeElement))) {event.preventDefault();last?.focus();}
      else if(!event.shiftKey&&(document.activeElement===last||!root.contains(document.activeElement))) {event.preventDefault();first?.focus();}
      return;
    }
    // Repeated Tab must remain contained; only action shortcuts reject repeats.
    if(event.repeat) {
      if(getAwakeningPrologue(game)||(status==='dead'||status==='reward'||status==='route')&&(event.key==='Enter'||event.key===' ')||status==='reward'&&(/^[1-4rx]$/i.test(event.key)||/^Digit[1-4]$/.test(event.code)||event.code==='KeyR'||event.code==='KeyX')) event.preventDefault();
      return;
    }
    if(context.graphicsLost()||recoveryPending) {
      if(event.key==='Escape') {
        event.preventDefault();
        root.querySelector<HTMLElement>('#graphics-continue:enabled')?.focus();
      }
      return;
    }
    if(status==='reward'&&getAwakeningPrologue(game)) {
      if(event.key==='Escape') {event.preventDefault();skipPrologue();}
      else if(event.code==='KeyE'||event.key.toLowerCase()==='e') {event.preventDefault();advancePrologue();}
      else if((event.key==='Enter'||event.key===' ')&&!target?.closest('#story-skip-opening')) {
        if(!target?.closest('#story-step')){event.preventDefault();advancePrologue();}
      }
      return;
    }
    if(headquarters.open) {
      if(event.key==='Escape'){event.preventDefault();el('hq-back')?.click();}
      else if(target?.matches('[data-terminal]')&&event.key.startsWith('Arrow')){
        event.preventDefault();
        const buttons=[...root.querySelectorAll<HTMLButtonElement>('[data-terminal]')];
        const i=buttons.indexOf(target as HTMLButtonElement);
        const delta=event.key==='ArrowRight'?2:event.key==='ArrowLeft'?-2:i%2?-1:1;
        buttons[(i+delta+buttons.length)%buttons.length]?.click();
      }
      return;
    }
    if(status==='reward'&&pendingHandling) {
      const buttons=[...root.querySelectorAll<HTMLButtonElement>('[data-handling], [data-handling-back]')];
      const details=[...root.querySelectorAll<HTMLElement>('[data-handling-detail]')];
      const open=details.find(detail=>!detail.hidden);
      const detailIndex=details.findIndex(detail=>detail.contains(target));
      const close=()=>{
        if(detailIndex>=0)buttons[detailIndex]?.focus({preventScroll:true});
        for(const detail of details)detail.hidden=true;
        for(const button of buttons)if(button.dataset.handling)button.setAttribute('aria-expanded','false');
      };
      const index=detailIndex>=0?detailIndex:buttons.indexOf(target as HTMLButtonElement);
      const digit=/^Digit[1-4]$/.test(event.code)?event.code.slice(-1):event.key;
      if(event.key==='Escape'){event.preventDefault();if(open)close();else buttons.at(-1)?.click();}
      else if(event.code==='KeyI'||event.key.toLowerCase()==='i'){
        event.preventDefault();
        const detail=details[index];
        close();
        if(detail&&detail!==open){detail.hidden=false;buttons[index].setAttribute('aria-expanded','true');detail.scrollIntoView({block:'nearest'});}
      }else if(['ArrowLeft','ArrowUp','ArrowRight','ArrowDown'].includes(event.key)&&!target?.closest('.handling-inspect')){
        event.preventDefault();
        const step=event.key==='ArrowLeft'||event.key==='ArrowUp'?-1:1;
        buttons[(index+step+buttons.length)%buttons.length]?.focus();
      }else if(/^[1-3]$/.test(digit)){event.preventDefault();buttons.filter(button=>button.dataset.handling)[Number(digit)-1]?.click();}
      return;
    }
    if(event.key==='Escape') {
      if(setup.open) {event.preventDefault();el('infinite-back')?.click();}
      else if(difficultyOpen) {event.preventDefault();difficultyOpen=false;syncScreen(true);el('start')?.focus();}
      else if(status==='menu'&&(settingsOpen||creditsOpen||controlsOpen)) {event.preventDefault();closeDrawer();}
      else if(status==='paused'&&pendingDifficulty) {event.preventDefault();el('difficulty-cancel')?.click();}
      else if(status==='paused') {event.preventDefault();pause();}
      // Mandatory draft/route decisions stay pending. Escape returns focus to
      // the screen heading instead of committing or destroying run progress.
      else if(status!=='menu') {event.preventDefault();const panel=root.firstElementChild as HTMLElement|null;if(panel){panel.tabIndex=-1;panel.focus();}}
      return;
    }
    if(target?.matches('input, select, textarea, [contenteditable="true"]')) return;
    // Match gameplay's physical letter/digit bindings across keyboard layouts.
    const shortcut=event.code ? /^Digit[1-9]$/.test(event.code) ? event.code.slice(-1) : event.code==='KeyR' ? 'r' : event.code==='KeyX' ? 'x' : '' : event.key.toLowerCase();
    if(setup.open) {
      const cards = [...root.querySelectorAll<HTMLButtonElement>('[data-infinite-rig]')];
      const index = cards.indexOf(target as HTMLButtonElement);
      const step = ['ArrowLeft','ArrowUp'].includes(event.key) ? -1 : ['ArrowRight','ArrowDown'].includes(event.key) ? 1 : 0;
      if (event.key === 'Enter' && target?.matches('[data-infinite-rig][aria-pressed=true]')) {
        event.preventDefault();
        el('infinite-begin')?.click();
      } else if (/^[1-4]$/.test(shortcut)) {
        event.preventDefault();
        const card = cards[Number(shortcut)-1];
        card?.focus();
        card?.click();
      } else if (step && index >= 0) {
        event.preventDefault();
        const next = (index+step+cards.length)%cards.length;
        cards[next].focus();
        cards[next].click();
      }
      return;
    }
    if(difficultyOpen && target?.matches('[data-expedition-mode],[data-difficulty],[data-liaison]') && ['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) {
      event.preventDefault();
      const selector=target.matches('[data-expedition-mode]')?'[data-expedition-mode]':target.matches('[data-difficulty]')?'[data-difficulty]':'[data-liaison]';
      const items=[...root.querySelectorAll<HTMLElement>(selector)];
      const offset=event.key==='ArrowRight'?1:-1;
      const index=event.key==='Home'?0:event.key==='End'?items.length-1:(items.indexOf(target)+offset+items.length)%items.length;
      items[index]?.focus();
      return;
    }
    if(target?.getAttribute('role')==='tab'&&['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) {
      event.preventDefault();
      const tabs: PauseTab[]=Array.from(root.querySelectorAll<HTMLButtonElement>('[data-pause-tab]'), button => button.dataset.pauseTab as PauseTab);
      const index=event.key==='Home'?0:event.key==='End'?tabs.length-1:(tabs.indexOf(pauseTab)+(event.key==='ArrowRight'?1:tabs.length-1))%tabs.length;
      setPauseTab(tabs[index],true); return;
    }
    if (status === 'paused' && pauseTab === 'weapons') {
      const buttons = [...root.querySelectorAll<HTMLButtonElement>('.pause-weapon-picker [data-weapon]')];
      const index = buttons.findIndex(button => button.getAttribute('aria-pressed') === 'true');
      const direction = ['ArrowLeft','ArrowUp'].includes(event.key) ? -1 : ['ArrowRight','ArrowDown'].includes(event.key) ? 1 : 0;
      const next = /^[1-5]$/.test(shortcut) ? buttons[Number(shortcut) - 1]
        : direction ? buttons[(index + direction + buttons.length) % buttons.length] : undefined;
      if (next) { event.preventDefault(); next.focus(); return; }
    }
    // On an ending, I opens and closes Details like everywhere else. The summary keeps its native Enter, Space and focus.
    if((status==='dead'||status==='complete')&&(event.code==='KeyI'||event.key.toLowerCase()==='i')) {
      const details=root.querySelector<HTMLDetailsElement>('.result-details');
      if(details) {
        event.preventDefault();
        const summary=details.querySelector<HTMLElement>(':scope > summary');
        const wasOpen=details.open;
        details.open=!wasOpen;
        if(wasOpen&&details.contains(document.activeElement)&&document.activeElement!==summary) summary?.focus({preventScroll:true});
      }
      return;
    }
    const salvage=root.querySelector<HTMLButtonElement>('.draft-panel #claim');
    if(status==='reward'&&salvage&&(shortcut==='1'||event.key==='Enter'&&!target?.closest('button, a, summary'))) {
      event.preventDefault();salvage.click();return;
    }
    if(status==='reward'&&/^[1-3]$/.test(shortcut)) {
      const choice=root.querySelectorAll<HTMLButtonElement>('[data-mutation]')[Number(shortcut)-1];
      if(choice) {event.preventDefault();choice.click();}
    } else if(status==='reward'&&shortcut==='r') {
      const reroll=root.querySelector<HTMLButtonElement>('#reroll:not(:disabled)');
      if(reroll) {event.preventDefault();reroll.click();}
    } else if(status==='reward'&&shortcut==='x') {
      const pass=root.querySelector<HTMLButtonElement>('#salvage');
      if(pass) {event.preventDefault();pass.click();}
    } else if(status==='route'&&root.querySelector('[data-route]')) {
      if(/^[1-9]$/.test(shortcut)) {
        const prepared=root.querySelectorAll<HTMLButtonElement>('[data-route]')[Number(shortcut)-1];
        if(prepared?.dataset.detour){event.preventDefault();prepared.click();return;}
        const id=game.node.next[Number(shortcut)-1];
        if(id) {event.preventDefault();game.route(id);playUiCue(audio,'confirm');syncScreen();}
      } else if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)) {
        event.preventDefault();
        const preparations=[...root.querySelectorAll<HTMLButtonElement>('[data-route][data-detour]')];
        if(preparations.length){
          const current=preparations.indexOf(document.activeElement as HTMLButtonElement);
          const step=event.key==='ArrowLeft'||event.key==='ArrowUp'?-1:1;
          const index=current<0?(step===1?0:preparations.length-1):(current+step+preparations.length)%preparations.length;
          preparations[index].focus();
          return;
        }
        const index=game.node.next.indexOf(selectedRoute),delta=event.key==='ArrowLeft'||event.key==='ArrowUp'?-1:1;
        selectedRoute=game.node.next[(index+delta+game.node.next.length)%game.node.next.length];
        playUiCue(audio,'select');syncScreen(true);
        root.querySelector<HTMLButtonElement>(`.route-option[data-route="${selectedRoute}"],.deck-node[data-inspect-route="${selectedRoute}"]`)?.focus();
      } else if(event.key==='Enter'&&target?.closest('[data-inspect-route]')) {
        event.preventDefault();root.querySelector<HTMLButtonElement>('[data-route]')?.click();
      }

    }
  }
  const onPointerMove=(event:PointerEvent)=>{
    if(document.body.dataset.state!=='menu'||motion.matches||settingsOpen||creditsOpen||controlsOpen) return;
    const title=el('overlay').querySelector<HTMLElement>('.title-screen');
    title?.style.setProperty('--parallax-x',`${(event.clientX/innerWidth-.5)*10}px`);
    title?.style.setProperty('--parallax-y',`${(event.clientY/innerHeight-.5)*7}px`);
  };
  const onResize=()=>{const active=document.activeElement;if(active instanceof HTMLElement&&active.matches('.owned-boon')) positionBuildTooltip(active);};
  let mouseSequenceStep: string | undefined;
  const onAction=(event:MouseEvent)=>{
    // The overlay survives step replacement, so it can consume a native multi-click
    // even if the second click lands on a completely different button.
    if(event.detail>0){
      const step=el('overlay').querySelector<HTMLElement>('[data-reward-step]')?.dataset.rewardStep;
      if(event.detail>1&&step!==mouseSequenceStep&&(step||mouseSequenceStep)){
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
      if(event.detail===1)mouseSequenceStep=step;
    }
    if((context.graphicsLost()||recoveryPending)&&!(event.target as HTMLElement).closest('#recover,#graphics-continue')) {event.preventDefault();event.stopImmediatePropagation();}
  };
  el('overlay').addEventListener('click',onAction,true);
  // A second-recipe detail floats over the cards: when it would run past the visible panel, it opens the other way.
  const onToggle=(event:Event)=>{
    const details=event.target;
    if(!(details instanceof HTMLDetailsElement)||!details.open||!details.matches('.capstone-also'))return;
    const body=details.lastElementChild,panel=(details.closest('#pause-tabpanel')??details.closest('.panel'))?.getBoundingClientRect();
    if(!(body instanceof HTMLElement)||!panel)return;
    const top=Math.max(0,panel.top),bottom=Math.min(window.innerHeight,panel.bottom),up=details.dataset.open==='up',rect=body.getBoundingClientRect();
    if(!up&&rect.bottom>bottom)details.dataset.open='up';
    else if(up&&rect.top<top)delete details.dataset.open;
  };
  el('overlay').addEventListener('toggle',onToggle,true);
  const onStorage=(event:StorageEvent)=>{
    // A record deleted in another tab is gone here too; only the expedition this tab is playing stays.
    if(!fieldSeeded&&(event.key===null||event.key===FIELD_RECORD_KEY&&event.newValue===null)){const {active}=fieldRecord;fieldRecord={...loadFieldRecord(null),...(active?{active}:{})};fieldChange=undefined;}
    else if(event.key===FIELD_RECORD_KEY)refreshField();
    if(event.key===null||event.key===LIAISON_KEY||event.key===FIELD_RECORD_KEY){try{selectedLiaison=unlockedLiaison(storage?.getItem(LIAISON_KEY))??'none';}catch{}}
    if(event.key===null||event.key===HQ_KEY)headquarters.store.refresh(fieldRecord);
    if(event.key===null||event.key===STORY_MODE_PREF_KEY||event.key===STORY_MEMORY_KEY){
      storyMemory=loadStoryMemory(storage);
      selectedMode=loadStoryModeEnabled(storage)?'story':'expedition';
    }
    // An open debrief reads the record for its goal and its restart button: redraw it too, so the label and what it opens stay the same.
    if(game.status==='menu'||game.status==='dead'||game.status==='complete')syncScreen(true);
  };
  window.addEventListener('storage',onStorage);
  window.addEventListener('resize',onResize);
  // Handle modal shortcuts before gameplay sees Escape and toggles pause.
  document.addEventListener('keydown',onKeyDown,true);
  document.addEventListener('pointermove',onPointerMove);
  return {
    syncScreen,
    get launch(){return launch();},
      storyContinue() {
        storyMemory = loadStoryMemory(storage);
        return { condensedStoryBeats: condensedBeatsForRun(storyMemory) };
      },
      storyStart(retry = false) {
      storyMemory = loadStoryMemory(storage);
      const enabled = retry ? isStoryModeGame(game) : selectedMode === 'story';
      if (!enabled) return {};
      storyMemory = recordStoryAttempt(storage, storyMemory);
      return {
        storyMode: true as const,
        playOpening: shouldPlayOpeningBreakout(storyMemory),
        condensedStoryBeats: condensedBeatsForRun(storyMemory),
      };
    },
    beginFieldRun() {
      const seed=fieldSeed(), id=`${seed}:${makeId()}`;
      refreshField();
      fieldRecord={...fieldRecord,active:{seed,id}};
      delete fieldRecord.pending;
      fieldChange=undefined;
      saveField();
    },
    seedFieldRecord(record:FieldRecord) {fieldSeeded=true;fieldRecord=loadFieldRecord({getItem:()=>JSON.stringify(record)});fieldChange=undefined;syncScreen(true);},
    continueFailed() {
      const notice=el('application-notice');
      if(notice) {notice.hidden=false;notice.className='ui-toast';notice.textContent='Checkpoint unavailable. It may have changed in another tab. Start a new expedition.';}
      syncScreen(true);el('start')?.focus();
    },
    get graphicsBlocked() {return context.graphicsLost()||recoveryPending;},
    resetSettings() {headquarters.open=false;setup.open=false;const notice=el('application-notice');if(notice)notice.hidden=true;settingsOpen=false;creditsOpen=false;controlsOpen=false;pauseTab='resume';context.settings?.reset?.();},
    get quality() {return context.settings?.quality??legacyQuality;},
    dispose() {window.clearTimeout(revealTimer);juice.dispose();if(emptySlotCues.get(game)===emptySlotCue) emptySlotCues.delete(game);disposeBoonInspection();window.removeEventListener('storage',onStorage);el('overlay').removeEventListener('toggle',onToggle,true);el('overlay').removeEventListener('click',onAction,true);window.removeEventListener('resize',onResize);document.removeEventListener('keydown',onKeyDown,true);document.removeEventListener('pointermove',onPointerMove);},
  };
}
