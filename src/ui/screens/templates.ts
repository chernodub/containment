import {skipSeen} from '../campaign/replay';
import {SPECIALIZATIONS} from '../../game/combat/specializations';
import {outfitRecap} from '../headquarters/workshop';
import {isWeaponCard, WEAPON_BOONS} from '../../game/roguelike/weaponCards';
import {isLegend} from '../../game/roguelike/legends';
import {ARSENAL,evolutions,FORMS,FUSIONS,REACTIONS} from '../../game/roguelike/evolutions';
import {launchName} from '../headquarters/progress';
import type {DepthRenderer} from '../../render/DepthRenderer';
import {pausedThreats} from './pausedThreats';
import {pauseAssists, pauseFrame, pauseMission, type PauseTab} from './pause';
import {getInfinite, isInfiniteGame} from '../gameAdapter';
import {pauseRoomRecords} from '../storyPresentation';
import { createBuild } from '../../game/roguelike/builds';
import {stationMove} from '../stations/gunnery';
import type {BuildState,RunState} from '../../game/roguelike/types';
import { RARE_GRAVITY_EDITION, isPayableStationCard, issuingEdition, isStationId, STATION_CATALOG_EDITION, STATION_LINKS, STATIONS, RETURN_ROUND_MOVES, stationForLink, stationLinks, linkPartner, stationSource, stationCard, type StationLinkId, type StationEdition, type FollowUpStage } from '../../game/roguelike/stations';
import { ownsCore, stationSignalText, stationStock, stationLinkChecklist } from '../../game/roguelike/divisions';
import {formatDamage} from '../../game/formatDamage';
import {HANDLING, type ModuleDecision, type HandlingId, type HandlingForm} from '../../game/roguelike/handlingVariants';
import {FIELD_CAPSTONES, LIAISON_THRESHOLD, liaisonProgress, fieldCardId, fieldRecordTotals, type FieldRecord, type recordRunEnd} from '../fieldRecord';
import {applyOffer, recipeInTime, DRAFT_TUNING, lockoutModuleAvailable, overclockPreview, divisionSignalCapstones, partnerStationLink, signalStock, suppliesPart, swapBreaks, type DraftOffer} from '../../game/roguelike/cacheDraft';
import {abilityDivision, abilityKey, boonMeta, withArticle, CORE_DIVISION_IDS, CROSSLINK_IDS, logisticsCardCount, LOGISTICS_LINK_THRESHOLD, RESONANT_CROSSLINK_MIN_DEPTH, divisionCount, DIVISIONS, DIVISION_IDS, isNeutralAbility, kitOf, MAX_LEVEL, ownedWeaponCore, RARITIES, rankOf, requirementsMet, RESONANCE_THRESHOLD, rewardSource, resonant, SINGULAR_IDS, SLOT_NAMES, SLOT_KEYS, abilityOfKey, type RewardSourceId} from '../../game/roguelike/divisions';
import type {CoreDivisionId} from '../../game/roguelike/divisions';
import {studioImage} from '../studioArt';
import {WEAPONS, WEAPON_JOBS} from '../../game/combat/catalog';
import type {WeaponId} from '../../game/combat/types';
import type {MutationId} from "../../game/roguelike/types";
import {GUARDIAN_PAYOUTS,GUARDIAN_ROUTES,GUARDIAN_ROUTE_DEPTH,GUARDIAN_SUPPLY_DEPTH,GUARDIAN_SUPPLIES} from "../../game/roguelike/economy";
import {AUGMENT_UPGRADE_RULES,TRANSFORMATIVE_AUGMENT_PAIRS,type AugmentId} from '../../game/abilities/augmentCatalog';
import {getShopProjection, shopChanges, type ShopService} from '../shopProjection';
import {type ServiceId,EARLY_LOCKER,SERVICE_IDS,SERVICE_CATALOG,serviceCost,serviceStock,availableAugmentUpgrades,fieldWorkshopDepth,fieldInfirmaryHealth,detourOffers} from '../../game/roguelike/economy';
import {escapeHtml,controlsScreen} from './initialTemplates';
export {escapeHtml,controlsScreen,titleScreen,systemScreen} from './initialTemplates';
export type {ContinueSummary} from './initialTemplates';
import type {DepthGame} from '../../DepthGame';
import {ABILITY_CATALOG, ABILITY_KEYS, ABILITY_SLOTS} from '../../game/abilities/catalog';
import {MUTATION_CATALOG, type MutationDefinition} from '../../game/roguelike/mutationCatalog';
import {buildAfterPick, expeditionDealerEdition, laterCacheRooms, expeditionRewardOffers, rerollExpedition, rerollCost} from '../../game/roguelike/expedition';
import {progressionFor} from '../../game/roguelike/progression';
import {generateRun, ROOM_KIND_LABELS, ROOM_REWARD_LABELS, runLength} from '../../game/roguelike/run';
import {ROOM_TEMPLATES} from '../../game/roguelike/roomTemplates';
import {contractFor, contractIndex, CONTRACT_ENDS} from '../../game/roguelike/contracts';
import {junctionConsequence, runHeader} from '../../game/roguelike/shipConditions';
import {roomBackdrop, routeVignette} from './routeVignettes';
import {ROOM_STORY_ROUTE, storyRoomFor} from '../../game/roguelike/storyRooms';
import {getClosingLessons, fittedCardName, hazardCost, hazardReward, getDamageCredit, getSuitCredit, getWeaponInventory, getAbilities, getRunStats, getRoomOpening, getRouteOpening, getShipCondition} from '../gameAdapter';
import {icon} from '../icons';
import {boonIcon} from '../boonPresentation';
import {augmentUpgradeOutcome, boonDescription, boonSummary, capstoneChecklist, capstoneShortfall, offeredHandling, handlingStatRows, rewardCardModel, LATE_TOOL_NOTE} from '../boonBenefits';
import {inspectionImage} from '../rewardArt';
import {cacheEmblem, cachePlates, CARD_ICONS, faceLine, rarityFx} from '../cardFace';
import {cardFaceLine, chooseFaceLine, formFaceLine} from '../faceLines';
import {formGlyph} from '../formGlyphs';
import {lessonChips, outcomeIcons} from '../lessonChips';
import {playerFacingText, formatDistance} from '../units';
import {unreadCards} from '../hud/unreadCards';
import {serviceArt} from './serviceArt';
import {abilityVignette, cardDiagram, supplyTransformation} from './abilityVignettes';
import {completionEnding, incomingDamageReport} from './damageReport';
import {CORE_QUESTIONS, nextCombo, recipeQuestion, repeatFit, repeatMark} from '../repeatCore';
import type {AbilityId} from '../../game/abilities/contract';
import {marinePortrait} from './rigPortraits';

/** Text coming from snapshots or saved state must never become HTML. */

const tag = (text: string) => `<span class="eyebrow">${text}</span>`;
const arrow = () => icon('arrow', 'screen-arrow');
const total = (game: DepthGame) => runLength(game.expedition.run.version);
const serial = (value: number) => String(value).padStart(2, '0');
const augmentSlots: Record<string, 'dash'|'tactical'|'power'|'overdrive'> = {'reserve-thruster':'dash','slide-loader':'dash','impact-thruster':'dash','tactical-salvage':'tactical','blitz-reset':'tactical','gravity-anchor':'power','drive-dynamo':'overdrive',afterquake:'tactical','reinforced-bulwark':'power','spreading-nova':'tactical','twin-glacier':'power','scorched-fan':'tactical','napalm-triplet':'power','forked-overload':'tactical','twin-pylon':'power','siege-plow':'power','fault-line':'tactical','ice-road':'power','meltdown-core':'overdrive','pilgrim-pylon':'power','live-wire':'tactical'};
/** Changed-value readout mirrors catalog augment rules without altering mechanics. */
function hazardPieceName(piece:Pick<DraftOffer,'ability'|'mutation'>|undefined){return piece?.ability?ABILITY_CATALOG[piece.ability].name:piece?.mutation?MUTATION_CATALOG[piece.mutation].name:undefined;}
function hazardCacheLabel(game:DepthGame){
  const cost=game.activeHazard;
  return cost?`${hazardCost(cost,true,game.hazardLockAbility)} · ${hazardCacheReward(game)}`:hazardCacheReward(game);
}
function hazardCacheReward(game:DepthGame){
  if(game.activeHazardReward==='jam')return 'pick two: your pick deals a fresh Cache';
  if(game.activeHazardReward==='lockout'&&lockoutModuleAvailable(game.expedition.build,game.rewardOffers))return 'your pick is followed by a free Module level';
  const payout=game.expedition.run.hazardPayout??0;
  if(game.activeHazardReward==='swift')return payout?`restored ${Math.round(payout*10)/10} health and armor`:'suit already full';
  if(game.activeHazardReward==='misfire')return `paid ${payout} credits`;
  const source=game.rewardSource;
  const piece=game.activeHazardReward==='brood'&&source?hazardPieceName(game.hazardPiece(source,undefined,true)):undefined;
  return piece?`holds ${piece}`:hazardReward('hits');
}
function augmentTarget(mutation: MutationDefinition, kit: ReturnType<typeof kitOf>): string {
  const passive=mutation.id==='shard-harvest'?{glyph:'cryo',label:'FROZEN KILLS'}:mutation.id==='ember-relay'?{glyph:'pyro',label:'FIRE ZONES'}:null;
  if(passive)return `<span class="augment-target">${icon(passive.glyph)}<span>MODIFIES <b>${passive.label}</b></span></span>`;
  const slot=augmentSlots[mutation.id];
  if(!slot) return '';
  const selected=kit[slot], ability=selected?ABILITY_CATALOG[selected]:null;
  return `<span class="augment-target">${icon(ability?.id??'loadout')}<span>MODIFIES <b>${ability?.name??slot.toUpperCase()}</b></span><kbd>${ABILITY_KEYS[slot]}</kbd></span>`;
}

function contractPayout(game: DepthGame) {
  const run=game.expedition.run;
  if(!run.contract||!CONTRACT_ENDS.some(depth=>depth===game.node.depth))return '';
  const contract=contractFor(run.seed);
  const reward=contractIndex(run.seed)===0&&!game.futureRerollAvailable?`${serviceCost('reroll',game.node.depth)} CR`:contract.reward;
  const detail=run.contract.lastPayout?reward:'Objective missed this act';
  return `<p class="panel-intro">${escapeHtml(contract.name)} · ${escapeHtml(detail)}</p>`;
}

const rarityPill = (tier: number) => `<span class="division-rarity" data-tier="${tier}" style="--rarity:${RARITIES[tier].color}">${RARITIES[tier].name}</span>`;
const levelPips = (level: number) => `<span class="build-level" aria-label="Level ${level}">${'●'.repeat(level)}${'○'.repeat(MAX_LEVEL-level)}</span>`;

const checklistRows = (rows: ReturnType<typeof capstoneChecklist>) => `<span class="capstone-checklist">${rows.map(row=>`<span data-met="${row.met}"><span aria-hidden="true">${row.met?'✓':'○'}</span><span class="sr-only">${row.met?'Met:':'Not met:'} </span>${escapeHtml(row.label)}</span>`).join('')}</span>`;

/** A swap's recipe line names a recipe the pick makes ready, or stops being ready, before partial progress. */
const recipeHeadline=(recipe:{name:string;flip?:'ready'|'broken'})=>recipe.flip==='ready'?`${recipe.name} ready`:recipe.flip==='broken'?`${recipe.name} no longer ready`:recipe.name;

function recipeNext(id: StationLinkId, build: BuildState, depth: number, offered?: string, edition: StationEdition = STATION_CATALOG_EDITION) {
  const link=linkOf(id);
  const station=STATIONS[stationForLink(link)].name;
  const missing=stationLinkChecklist(id,build,depth,build.stationCards??[],edition).find(row=>!row.met);
  if(missing?.label==='Frost Trail dash')return 'Dash with Frost Trail from a Cryogenics Cache. Its trail chills the lane Cold Crossing freezes.';
  if(!missing&&offered!==undefined)return offered||'Ready. No offered Cache names this recipe.';
  if(!missing)return `Ready. A later ${station} Cache may offer ${link.name}.`;
  if(missing.label==='Survey Post')return 'Take Survey Post from a Fieldworks Cache.';
  if(missing.label==='Power equipped')return 'Equip a Power. Any Division Cache can offer one.';
  if(missing.label==='Incendiary shots or Afterburn dash')return 'Take Incendiary shots or the Afterburn dash from a Thermal Cache.';
  if(missing.label.startsWith('Sector '))return `Reach ${missing.label.toLowerCase()}.`;
  if(missing.label==='Return Pad')return 'Take Return Pad from a Flight Deck Cache.';
  if(missing.label==='Spotter Sight')return 'Take Spotter Sight from a Gunnery Cache.';
  if(missing.label==='Bank Shot fitted with Wall Bank')return build.mutations.includes('ricochet-rounds')
    ? 'Refit Bank Shot to Wall Bank. Look for a Module that refits Bank Shot.'
    : 'Take Bank Shot from an Ordnance Cache and fit Wall Bank.';
  const source=linkPartner(link)??link.sources[1];
  return `${missing.label}. Look for ${withArticle(rewardSource(source).name)}.`;
}
const pinRecipeButton=(id:StationLinkId,name:string,active:boolean)=>`<button class="quiet" data-recipe-pin="${id}" aria-pressed="${active}">${active?'Unpin':'Pin'} ${name}</button>`;
const pinnedMark=(logistics:boolean)=>`<span class="pinned-recipe-mark" data-logistics="${logistics}">Pinned recipe</span>`;
const repeatMarkHtml=(label:string,kind:'goal'|'step')=>`<span class="repeat-mark" data-repeat-mark="${kind}">${escapeHtml(label)}</span>`;
type NextStep = Readonly<{link:StationLinkId;stage:FollowUpStage}>;
const linkOf=(id:StationLinkId)=>STATION_LINKS.find(link=>link.id===id)!;
/** The links this run can still be dealt, and any it holds that can fire. */
const runLinks=(game:DepthGame)=>{
  const dealt=stationLinks(expeditionDealerEdition(game.expedition)), held=game.expedition.build.stationCards??[];
  return STATION_LINKS.filter(link=>dealt.some(item=>item.id===link.id)||held.includes(link.id)&&isPayableStationCard(link.id));
};
const linkName=(id:StationLinkId)=>stationCard(id)!.definition.name;
const toolOf=(id:StationLinkId)=>STATIONS[stationForLink(linkOf(id))].tool;
/** The other half a link still lacks, as the checklist names it. */
const missingPart=(id:StationLinkId,build:BuildState,edition:StationEdition)=>stationLinkChecklist(id,build,Infinity,[...(build.stationCards??[]),toolOf(id)],edition).find(row=>!row.met)?.label??'missing part';
const partPhrase=(part:string)=>part==='Bank Shot fitted with Wall Bank'?'Bank Shot, to fit with Wall Bank,':part==='Piercing Rounds'?part:`the ${part}`;
/** Where a recipe's tool comes from. Station signals are drawn by chance, so nothing here promises one. */
function stationChance(id:StationLinkId){
  const station=stationForLink(linkOf(id));
  return `${STATIONS[station].name} Caches, which appear by chance from sector ${STATIONS[station].minimumDepth+1}`;
}
type PartPreview = NonNullable<ReturnType<DepthGame['partPreview']>>;
/** The slot a replacement takes, as a player says it: "weapon", "dash", "Tactical". */
function replacedSlot(key:string){
  const ability=abilityOfKey(key), slot=ability?ABILITY_CATALOG[ability].slot:'weapon';
  return slot==='weapon'||slot==='dash'?slot:SLOT_NAMES[slot];
}
/** What taking the named part does to the kit, in one sentence. */
function tradeNotice({offer,build,depth}:PartPreview):string{
  const {swap}=rewardCardModel(build,offer,depth);
  if(swap)return `It replaces your ${swap.name} ${replacedSlot(offer.replaces!)} (${swap.keyCap}).`;
  const dash=offer.kind==='ability'&&offer.slot==='dash'&&isNeutralAbility(kitOf(build).dash);
  return dash?'It upgrades your starting dash. Your cards stay.':'It replaces nothing you hold.';
}
/** A named supplier that takes a slot in use, as one trade: what leaves, what arrives and why. Null when nothing leaves. */
function partTrade(build:BuildState,offer:DraftOffer,link:StationLinkId,depth:number,edition:StationEdition){
  const model=rewardCardModel(build,offer,depth);
  if(!model.swap)return null;
  const part=missingPart(link,build,edition), handling=offeredHandling(build,offer);
  const why=part==='Bank Shot fitted with Wall Bank'?`Wall Bank for ${linkName(link)}`:part==='Piercing Rounds'?`needed for ${linkName(link)}`:`${part.split(' ').pop()} for ${linkName(link)}`;
  return {out:model.swap.name,key:model.swap.keyCap,action:model.swap.action,in:model.name,incoming:handling?HANDLING[handling].choose:model.summary,
    sentence:`Trade ${model.swap.name} (${model.swap.keyCap}) for ${model.name}: ${why}.`};
}
type PartTrade = NonNullable<ReturnType<typeof partTrade>>;
/** Outgoing and incoming actions side by side. The card names both halves; the banner's sentence already has. */
const tradeSides=(trade:PartTrade,named:boolean,id='')=>`<span class="trade-sides"${id?` id="${id}"`:''}><span data-trade="out"><b>${escapeHtml(named?`Out: ${trade.out} (${trade.key})`:'You give up')}</b> ${escapeHtml(trade.action)}</span><span data-trade="in"><b>${escapeHtml(named?`In: ${trade.in}`:'You get')}</b> ${escapeHtml(trade.incoming)}</span></span>`;
/** A carried Core Repeat leads every Cache, signal screen and the loadout until a Cache that shows the Core is resolved. */
function repeatCorePanel(core:AbilityId,build:BuildState,spread:readonly DraftOffer[],signals:readonly RewardSourceId[],run:RunState):string{
  const starting=run.phase==='starting-boon';
  const ability=ABILITY_CATALOG[core],division=ability.rig as CoreDivisionId,short=DIVISIONS[division].short;
  const index=spread.findIndex(offer=>offer.key===abilityKey(core)),signal=signals.indexOf(division);
  const equipped=kitOf(build).tactical;
  // The dealer withholds a swap that would switch off a held card, so say that instead of promising a Cache.
  const blocked=equipped&&equipped!==core?swapBreaks(build,{...build,kit:{...kitOf(build),tactical:core}}):[];
  const where=index>=0?`Take ${escapeHtml(ability.name)} from this Cache. <kbd>${index+1}</kbd> Passing it up ends this Repeat.`
    :equipped===core?'Yours after this pick.'
    :escapeHtml(blocked.length?`Your build cannot swap it in: ${blocked.map(id=>stationCard(id)?.definition.name??MUTATION_CATALOG[id as MutationId].name).join(', ')} needs ${ABILITY_CATALOG[equipped!].name}.`
      :signal>=0?`The next ${short} Cache may offer it.`
      :signals.length?`A later ${short} Cache may offer it.`
      :spread.length?`Not in this ${starting?'Starting ':''}Cache. A later ${short} Cache may offer it.`
      :`A ${short} Cache may offer it.`)+(signal>=0&&!blocked.length?` <kbd>${signal+1}</kbd>`:'');
  return `<aside class="recipe-pursuit repeat-core" data-repeat-goal data-pin-offered="${index>=0}"><b>Your Repeat · ${escapeHtml(ability.name)}</b><p data-repeat-question>${escapeHtml(CORE_QUESTIONS[core]??'')}</p><p>${where}</p></aside>`;
}
/** The next thing a carried recipe Repeat needs from what is on screen: its link, its tool, then its missing part. */
function repeatNext(game:DepthGame,goal:StationLinkId,build:BuildState,depth:number,spread:readonly DraftOffer[],offered?:string):{next:string;index:number;sides?:string}{
  const tool=toolOf(goal),edition=expeditionDealerEdition(game.expedition);
  const take=(index:number,after:string)=>({index,next:`Take ${escapeHtml(rewardCardModel(build,spread[index],depth).name)} from this Cache. <kbd>${index+1}</kbd> ${after}`});
  const own=spread.findIndex(offer=>offer.station===goal);
  if(own>=0)return take(own,'Passing it up ends this Repeat.');
  const start=build.stationCards?.includes(tool)?-1:spread.findIndex(offer=>offer.station===tool);
  if(start>=0)return take(start,'');
  const part=spread.findIndex(offer=>suppliesPart(build,offer,goal,depth,edition));
  if(part>=0){
    const subject=offeredHandling(build,spread[part]),fit=repeatFit(game,subject);
    const fitted=fit&&subject?`Fit ${HANDLING[subject][fit].name}.`:'';
    const trade=partTrade(build,spread[part],goal,depth,edition);
    if(trade)return {index:part,next:`${escapeHtml(trade.sentence)} <kbd>${part+1}</kbd>${fitted?` ${escapeHtml(fitted)}`:''}`,sides:tradeSides(trade,false)};
    return take(part,escapeHtml(fitted||`It supplies ${partPhrase(missingPart(goal,build,edition)).replace(/,$/,'')}.`));
  }
  return {index:-1,next:escapeHtml(recipeNext(goal,build,depth,offered,edition))};
}
// Infinite loops the later sectors. A recipe never runs out of future Caches there.
const availableCaches=(game:DepthGame,depth:number)=>isInfiniteGame(game)?Infinity:1+laterCacheRooms(game.expedition.run,depth);
function lastCacheHint(game:DepthGame,id:StationLinkId){
  let deal=game.expedition;
  if(expeditionRewardOffers(deal).some(card=>card.station===id))return 'Ready in this Cache.';
  while(!deal.run.starterGroup&&deal.run.version!==1&&(deal.run.draftRoll??0)<2&&deal.resources.credits>=rerollCost(deal)&&expeditionRewardOffers(deal).length){
    deal=rerollExpedition(deal);
    if(expeditionRewardOffers(deal).some(card=>card.station===id))return 'Ready. A reroll of this final Cache can offer it.';
  }
  return 'Ready, but unavailable. No later Cache remains.';
}
function recipePursuit(game:DepthGame,build:BuildState,depth:number,offered?:(id:StationLinkId)=>string,spread:readonly DraftOffer[]=[],step?:NextStep,signals:readonly RewardSourceId[]=[]){
  if(game.expedition.run.version!==3)return '';
  if(game.repeatCore)return repeatCorePanel(game.repeatCore,build,spread,signals,game.expedition.run);
  const pin=game.expedition.run.recipePin;
  // A carried Repeat keeps the panel on its recipe, even when another recipe is closer or has a follow-up.
  const repeated=game.repeatRecipe;
  const caches=availableCaches(game,depth),edition=expeditionDealerEdition(game.expedition);
  // The pin explanation belongs where a reward is being chosen; the paused Loadout stays a map.
  const hint=(id:StationLinkId)=>caches===1&&spread.length?lastCacheHint(game,id):offered?.(id);
  const choosing=!!offered||spread.length>0;
  const inTime=(id:string)=>recipeInTime(build,id as StationLinkId,caches,edition);
  const padIndex=inTime('cold-crossing')?spread.findIndex(offer=>offer.station==='return-pad'):-1;
  const recipes=runLinks(game).filter(link=>link.id===repeated||!build.stationCards?.includes(link.id))
    .filter(link=>link.id===pin||link.id===repeated||inTime(link.id)||spread.some(offer=>offer.station===link.id))
    .map(link=>({link,missing:stationLinkChecklist(link.id,build,depth,build.stationCards??[],edition).filter(row=>!row.met).length}))
    .sort((a,b)=>a.link.id===pin?-1:b.link.id===pin?1:a.missing-b.missing)
    .filter(({link,missing})=>link.id===pin||link.id===step?.link||missing<=2||link.id==='cold-crossing'&&padIndex>=0);
  if(!recipes.length)return '';
  const choose=`<details><summary>Choose recipe</summary>${recipes.filter(({link})=>!build.stationCards?.includes(link.id)).map(({link:item})=>pinRecipeButton(item.id as StationLinkId,item.name,pin===item.id)).join('')}</details>`;
  if(repeated){
    const held=build.stationCards?.includes(repeated);
    const over=!held&&!inTime(repeated)&&!spread.some(offer=>offer.station===repeated);
    const {next,index,sides=''}:ReturnType<typeof repeatNext>=held?{next:'Yours after this pick.',index:-1}:over?{next:outOfTime(repeated),index:-1}:repeatNext(game,repeated,build,depth,spread,hint(repeated));
    const fit=game.repeatReturnFit??build.handlingVariants?.['piercing-rounds'];
    const note=choosing&&!held&&!over&&index<0&&!offered?.(repeated)?pinNote(game,repeated,build):'';
    return `<aside class="recipe-pursuit" data-repeat-goal data-pin-offered="${index>=0}"${step?.link===repeated?' data-next-step':''}><b>Your Repeat · ${linkName(repeated)}</b><p data-repeat-question>${escapeHtml(recipeQuestion(repeated,fit))}</p><p>${next}</p>${sides}${note}${held?'':choose}</aside>`;
  }
  // The follow-up the player is acting on leads, then a pin; otherwise prefer a recipe this very spread offers, so the panel never sends the player past it.
  const {link}=recipes.find(({link:item})=>item.id===step?.link)??(recipes[0].link.id===pin?recipes[0]:recipes.find(({link:item})=>spread.some(offer=>offer.station===item.id))??recipes.find(({link:item})=>item.id==='cold-crossing'&&padIndex>=0)??recipes[0]);
  const supplier=step?.stage==='part'&&step.link===link.id?spread.findIndex(offer=>suppliesPart(build,offer,link.id as StationLinkId,depth,edition)):-1;
  const index=supplier>=0?supplier:spread.findIndex(offer=>offer.station===link.id);
  // On the signal screen the missing part can be one click away: say which signal holds it.
  const promised=supplier<0&&step?.stage==='part'&&step.link===link.id?offered?.(link.id as StationLinkId):undefined;
  const trade=supplier>=0?partTrade(build,spread[supplier],link.id as StationLinkId,depth,edition):null;
  const over=index<0&&!inTime(link.id);
  const next=promised?escapeHtml(promised):trade?`${escapeHtml(trade.sentence)} <kbd>${supplier+1}</kbd>`
    :supplier>=0?`Take ${escapeHtml(rewardCardModel(build,spread[supplier],depth).name)} from this Cache. <kbd>${supplier+1}</kbd> It supplies ${escapeHtml(partPhrase(missingPart(link.id as StationLinkId,build,edition)).replace(/,$/,''))}.`
    :over?outOfTime(link.id as StationLinkId)
    :link.id==='cold-crossing'&&padIndex>=0?`Take Return Pad from this Cache. <kbd>${padIndex+1}</kbd>`:index>=0?`Take ${escapeHtml(link.name)} from this Cache. <kbd>${index+1}</kbd>`:escapeHtml(recipeNext(link.id as StationLinkId,build,depth,hint(link.id as StationLinkId),edition));
  // A pinned Cold Crossing opens its run on the question, including saves made before a Repeat was saved on its own.
  const asked=game.expedition.run.phase==='starting-boon'&&pin===link.id&&link.id==='cold-crossing'?`<p data-repeat-question>${recipeQuestion('cold-crossing')}</p>`:'';
  const note=choosing&&pin===link.id&&!over&&index<0&&supplier<0&&padIndex<0&&!offered?.(link.id as StationLinkId)?pinNote(game,link.id as StationLinkId,build):'';
  return `<aside class="recipe-pursuit" data-pin-offered="${index>=0}"${step?.link===link.id?' data-next-step':''}><b>${step?.link===link.id?'Your next step':pin===link.id?'Pinned recipe':'Recipe to pursue'} · ${link.name}</b>${asked}<p>${next}</p>${!promised&&trade?tradeSides(trade,false):''}${note}${choose}</aside>`;
}
const outOfTime=(id:StationLinkId)=>`Too few Caches left to finish ${linkName(id)} this run.`;
/** What a pin does and does not do, and where the pinned recipe's next piece can honestly come from. */
function pinNote(game:DepthGame,id:StationLinkId,build:BuildState):string{
  if(build.rig||availableCaches(game,game.node.depth)===1)return '';
  const {run}=game.expedition, link=linkOf(id);
  const tool=toolOf(id), toolName=stationCard(tool)!.definition.name;
  const stage=!build.stationCards?.includes(tool)?'tool':stationLinkChecklist(id,build,Infinity,build.stationCards??[],expeditionDealerEdition(game.expedition)).some(row=>!row.met)?'part':'link';
  const where=stage==='tool'?`${toolName} comes from ${stationChance(id)}.`
    :run.followUps?.[`${id}:${stage}`]===undefined?`A later Cache may name ${stage==='part'?'the missing part':link.name} once.`
      :`The named offer has passed; a Cache can still draw ${stage==='part'?'the part':link.name} by chance.`;
  return `<p class="pin-note" data-pin-note>Pinning can prioritise a future Cache. This deal stays fixed. ${escapeHtml(where)}</p>`;
}

const uncapitalised = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
type DebriefChoice = Readonly<{link:ReturnType<typeof stationLinks>[number];held?:boolean;fired:number;priority:number}>;
/** The Return Round fit to carry: the one that paid. A paid Original cannot be dealt again, so it names a form that can. */
function carriedFit(game: DepthGame, item: DebriefChoice): 'a'|'b'|undefined {
  if(item.link.id!=='return-round')return undefined;
  const {build}=game.expedition,paid=item.fired?game.returnRoundOutcomeForm:undefined;
  if(paid==='a'||paid==='b')return paid;
  const fitted=build.handlingVariants?.['piercing-rounds'];
  if(fitted==='a'||fitted==='b')return fitted;
  return paid==='original'||item.held||build.mutations.includes('piercing-rounds')?'a':game.repeatReturnFit;
}
/** The one question an ending asks about a link, from what actually happened to it. */
/** A saved outcome as part of a sentence: "Rebounded into mark" reads "rebounded into the mark". */
const said=(outcome: string)=>uncapitalised(outcome).replace(/into (mark|rear target)$/,'into the $1');
function linkQuestion(game: DepthGame, item: DebriefChoice): string {
  const id=item.link.id as StationLinkId,fit=carriedFit(game,item);
  if(!item.fired)return `${item.held?'You held it but it never fired.':'You never got it.'} ${recipeQuestion(id,fit)}`;
  const last=game.protocolOutcome(id);
  if(id==='cold-crossing'&&last){
    const caught=(last.match(/\d+/g)??[]).reduce((sum,count)=>sum+Number(count),0);
    return `Your pad ${uncapitalised(last.replace(' in lane','').replace(', ',' and '))}. ${caught<2?'Can you catch two?':'Can you do it again?'}`;
  }
  if(id==='return-round'&&game.returnRoundOutcomeForm==='original'&&last)
    return `Your Original shot ${said(last)}. Original is no longer dealt. ${recipeQuestion(id,fit)}`;
  return `${last?`Last time, ${said(last)}. `:''}${recipeQuestion(id,fit,true)}`;
}
/** `outcome` is what the link paid last time: its icons and counts sit beside the label, so the result that invites the next run is seen without opening Details. */
const nextButton=(value:string,label:string,repeat:boolean,asks=false,fit?:string,outcome?:string)=>`<button class="quiet cf-repeat" data-recipe-pin="${value}" data-recipe-next${repeat?' data-repeat':''}${fit?` data-return-fit="${fit}"`:''}${asks?' aria-describedby="repeat-ask"':''}${outcome?` title="${escapeHtml(`Last time: ${outcome}`)}"`:''} aria-pressed="false"><span class="cf-repeat-label">${escapeHtml(label)}</span>${outcome?outcomeIcons(outcome):''}</button>`;
/** A combo the run did not make, under its card's own glyph and Division colour. One press pins it and starts the next expedition. */
const tryButton=(id:StationLinkId)=>{
  const link=STATION_LINKS.find(item=>item.id===id)!, source=link.sources.find(item=>!isStationId(item));
  const color=source&&!isStationId(source)?DIVISIONS[source].color:stationSource(stationForLink(link)).color;
  return `<button class="quiet cf-repeat" data-try="${id}" style="--division:${color}">${icon(id)}<span class="cf-repeat-label">Try ${escapeHtml(linkName(id))}</span>${arrow()}</button>`;
};
/** The ending shows one next-goal button; the facts, the question and any other button wait in Details. */
function debriefAside({title,paid,fact,next,buttons,ask,unfinished=false}:{title:string;paid:boolean;fact:string;next:string;buttons:readonly string[];ask?:string;unfinished?:boolean}): {face:string;fold:string} {
  return {
    face:`<aside class="recipe-pursuit debrief-recipe" data-unfinished="${unfinished}"><div class="debrief-recipe-actions">${buttons[0]??''}</div></aside>`,
    fold:`<aside class="recipe-pursuit debrief-recipe-more"><div><b>${escapeHtml(title)}</b><p${paid?' data-paid-result':''}><strong>This expedition</strong> · ${escapeHtml(fact)}</p><p><strong>Next expedition</strong> · ${escapeHtml(next)}</p></div>${buttons.length>1?`<div class="debrief-recipe-actions">${buttons.slice(1).join('')}</div>`:''}${ask?`<p class="debrief-repeat-ask" id="repeat-ask" data-repeat-ask>${escapeHtml(ask)}</p>`:''}</aside>`,
  };
}
const chanceLine=(id:StationLinkId)=>`It comes from ${stationChance(id)}.`;
const coreNext=(core:AbilityId)=>`Repeat highlights ${ABILITY_CATALOG[core].name} when a Cache offers it.`;
/** With no link to repeat, the ending asks about whatever the player actually made work: the pad, else the active Core. */
function repeatEarned(game: DepthGame, other: StationLinkId, otherName: string): {face:string;fold:string}|'' {
  const {build}=game.expedition;
  const staggered=build.stationCards?.includes('return-pad')?game.protocolOutcome('return-pad'):undefined;
  if(staggered){
    const did=uncapitalised(staggered.replace(' on return',''));
    return debriefAside({title:'Return Pad',paid:true,fact:`Your pad ${did}.`,next:`Take Return Pad from a Flight Deck Cache. ${chanceLine('cold-crossing')}`,
      buttons:[nextButton('cold-crossing','Repeat Return Pad',true,true)],ask:'Can you chill them first, so the same step fires Cold Crossing?'});
  }
  const core=kitOf(build).tactical, question=core&&CORE_QUESTIONS[core];
  const dealt=core?game.stats.damageByCard?.[`ability:${core}`]??0:0;
  if(!core||!question||dealt<=0)return '';
  const name=ABILITY_CATALOG[core].name;
  return debriefAside({title:name,paid:true,fact:`Your Q dealt ${formatDamage(dealt)} damage.`,next:coreNext(core),
    buttons:[nextButton(`core:${core}`,`Repeat ${name}`,true,true),nextButton(other,`Pin ${otherName} instead`,false)],ask:question});
}

function debriefRecipe(game: DepthGame, shown: ReadonlySet<StationLinkId>): {face:string;fold:string}|null {
  const {run,build}=game.expedition;
  if(run.version!==3)return null;
  const choices=runLinks(game).map(link=>{
    const held=build.stationCards?.includes(link.id);
    const fired=game.combat.protocolTriggers[link.id]??0;
    const missing=stationLinkChecklist(link.id,build,game.node.depth,build.stationCards??[],expeditionDealerEdition(game.expedition)).filter(row=>!row.met);
    return {link,held,fired,missing,priority:link.id===run.recipePin&&!fired?0:held&&fired?1:held?2:shown.has(link.id)?3:4};
  }).sort((a,b)=>a.priority-b.priority||b.fired-a.fired||a.missing.length-b.missing.length);
  const choice=choices[0];
  if(!choice)return null;
  const {link,held,fired,missing}=choice;
  const repeat = (item: DebriefChoice, asks: boolean) => item.priority>=3
    ? nextButton(item.link.id,`Pin ${item.link.name} for next expedition`,false)
    : nextButton(item.link.id,`Repeat ${item.link.name}`,true,asks,carriedFit(game,item),game.protocolOutcome(item.link.id));
  // A preset retry has no kit for station signals; the choice waits for a new expedition.
  const wait = build.rig&&game.status==='dead' ? ' Choose New expedition to chase it: a preset retry cannot draw it.' : '';
  // A Core Repeat that no Cache ever answered is still the player's question.
  const core=game.repeatCore;
  if(core&&kitOf(build).tactical!==core){
    const name=ABILITY_CATALOG[core].name, paid=choices.find(item=>item.held&&item.fired);
    return debriefAside({title:name,paid:false,unfinished:true,fact:'No Cache offered it.',next:coreNext(core),
      buttons:[nextButton(`core:${core}`,`Repeat ${name}`,true,true),...(paid?[repeat(paid,false)]:[])],ask:CORE_QUESTIONS[core]});
  }
  // Nothing pinned is waiting and no link is held: lead with what this run did make work.
  if(choice.priority>=3&&!build.rig){
    const earned=repeatEarned(game,link.id,link.name);
    if(earned)return earned;
  }
  const used=choice.priority===0?choices.find(item=>item.priority===1):undefined;
  // After a combo that fired, the ending leads with a related one. A pin still waiting stays in front.
  const other=choice.priority===0?undefined:nextCombo(game.combat.protocolTriggers);
  const last = getClosingLessons(game).some(lesson=>lesson.id===link.id) ? undefined : game.protocolOutcome(link.id);
  const result = last ? ` · ${last} · ${lastStationMove(game,link.id,build)}` : '';
  const fresh=createBuild(game.status==='dead'?build.rig:undefined);
  const needsTool=!fresh.rig&&stationLinkChecklist(link.id,fresh,0).some(row=>!row.met&&row.label===stationCard(toolOf(link.id as StationLinkId))!.definition.name);
  const progress=held?(fired?`Used ${fired} time${fired===1?'':'s'}${result}.`:'Held, never used.')
    :shown.has(link.id)?'Offered, not taken.':missing.length?`Missing ${missing.map(row=>row.label.replace(/^Needs /,'')).join(', ')}.`:'Ready, not claimed.';
  return debriefAside({title:`${choice.priority===0?'Pinned recipe · ':''}${link.name}`,paid:!!last,unfinished:choice.priority===0,fact:progress,
    next:`${recipeNext(link.id as StationLinkId,fresh,0)}${needsTool?` ${chanceLine(link.id as StationLinkId)}`:''}${wait}`,
    buttons:[...(other?[tryButton(other)]:[]),repeat(choice,true),...(used?[repeat(used,false)]:[])],ask:choice.priority<3?linkQuestion(game,choice):undefined});
}

/** Cards an older version issued that can no longer fire. They stay on the build as earned history. */
const dormantCards = (build: DepthGame['expedition']['build']) =>
  (build.stationCards ?? []).filter(id => !isPayableStationCard(id)).map(id => stationCard(id)!.definition.name);
const times = (count: number) => `${count} time${count===1?'':'s'}`;

/** What the pad did: it sets up Cold Crossing even on a step where its own stagger has no one left to catch. */
function returnPadRole(game: DepthGame): string {
  const own=game.combat.protocolTriggers['return-pad']??0, crossed=game.combat.protocolTriggers['cold-crossing']??0;
  const last=game.protocolOutcome('return-pad');
  const stagger=own?`Its own stagger fired ${times(own)}${last?`, last: ${last}`:''}`:'';
  if(crossed)return `Set up Cold Crossing ${times(crossed)} · ${stagger||'Its own stagger did not fire'}`;
  return stagger||'Held but not used';
}

function lastStationMove(game: DepthGame, id: StationLinkId, build: BuildState): string {
  return id === 'return-round' && game.returnRoundOutcomeForm ? RETURN_ROUND_MOVES[game.returnRoundOutcomeForm]
    : stationMove(id,build).replace(/\.$/,'');
}

/** The icon for a card key: an equipped ability, a weapon Core or a boon. */
function keyIcon(key:string):string{
  const ability=abilityOfKey(key);
  if(ability)return icon(ability);
  const boon=MUTATION_CATALOG[key as MutationId];
  return icon(boon?boonIcon(boon):'loadout');
}
/** A badge is an icon with an accessible name; its words live in the card's Details. */
const faceBadge=(kind:string,iconName:keyof typeof CARD_ICONS,label:string,extra='')=>`<span class="cf-badge ${extra}" data-badge="${kind}" role="img" aria-label="${escapeHtml(label)}" title="${escapeHtml(label)}">${CARD_ICONS[iconName]}</span>`;
const keyChip=(keyCap:string)=>keyCap?`<span class="cf-key" aria-label="Key ${escapeHtml(keyCap)}">${escapeHtml(keyCap==='SHIFT'?'Shift':keyCap)}</span>`:'';

/** Show the next reaction threshold consistently in offers, loadout and recap. */
const reactionTarget = (count: number) => count < 3 ? 3 : 5;
function reactionProgress(id: CoreDivisionId, count: number, previous?: number) {
  const target = reactionTarget(count);
  const name = REACTIONS[id][0] + (target === 5 ? ' +' : '');
  const from = previous === undefined ? '' : `${previous} → `;
  return `${name} · ${count >= target ? 'Max' : `${from}${count}/${target}`}`;
}

function canEcho(build: BuildState): boolean {
  const kit=kitOf(build);
  return !!(kit.tactical || kit.power || (kit.overdrive && kit.overdrive!=='overclock') ||
    (kit.dash && kit.dash!=='evade' && kit.dash!=='frost-trail') || build.mutations.includes('impact-thruster'));
}

export function draftScreen(game: DepthGame, installed?: DraftOffer, fieldRecord?: FieldRecord, payout=''): string {
  const offers=game.rewardOffers, {build,run}=game.expedition, credits=game.combat.snapshot.credits;
  const starting=run.phase==='starting-boon', guardian=game.node.reward==='rare-upgrade', source=game.rewardSource;
  const division=source&&source!=='overclock'&&!isStationId(source)?DIVISIONS[source]:null;
  // A Division that can no longer fill its own Cache says so in Details: the spread is shared with other sources.
  const shared=!starting&&!guardian&&!!division&&source!=='logistics'&&offers.length>0&&offers.filter(offer=>offer.kind!=='overclock'&&(offer.division===source||offer.partner===source)).length<2;
  const sourceName=starting?'Starting Cache':guardian?'Guardian Cache':shared?'Shared Cache':source?rewardSource(source).name:'Division Cache';
  const cost=rerollCost(game.expedition), exhausted=(run.draftRoll??0)>=2, salvage=offers.length?game.salvageValue:0;
  // An older version could reserve or issue a card that never fires. Say so where something else can be chosen.
  const reserved=isStationId(source)&&run.signal?.stationKey&&!isPayableStationCard(run.signal.stationKey,issuingEdition(run.signal.stationEdition))?stationCard(run.signal.stationKey)?.definition.name:undefined;
  const held=dormantCards(build);
  const noReroll=!!run.starterGroup||run.version===1||exhausted||credits<cost;
  const owed=!held.length?'':game.rerollOwed?'Your free rerolls are full, so one more is added when you use one.'
    :!run.rerollTokens?'':!noReroll&&offers.length?'You have a free reroll to use here.':'This Cache cannot be rerolled, so your free reroll carries to another Cache.';
  const dormant=reserved?`${reserved} cannot fire in this version. This Cache offers another card in its place.`
    :owed?`${held.join(' and ')} cannot fire in this version. ${owed}`:'';
  const step=game.cacheStep??undefined;
  const partCard=step?.stage==='part'?offers.findIndex(offer=>offer.key===step.card):-1;
  const caches=availableCaches(game,game.node.depth),dealer=expeditionDealerEdition(game.expedition);
  // The card the pursuit panel names as the missing part: the follow-up's reservation, else a Repeat's supplier.
  const tradeFor=(offer:DraftOffer,index:number)=>{
    const link=index===partCard?step!.link:partCard<0&&game.repeatRecipe&&!offers.some(item=>item.station===game.repeatRecipe)&&suppliesPart(build,offer,game.repeatRecipe,game.node.depth,dealer)?game.repeatRecipe:undefined;
    return link?{link,trade:partTrade(build,offer,link,game.node.depth,dealer)}:undefined;
  };
  const modelOf=(offer: DraftOffer)=>rewardCardModel(build,offer,game.node.depth,starting?null:source,run.signal?.stationEdition,caches);
  // Use the actual post-pick build, including any Core fitted by a Berth 13 Recall.
  const needsEcho=!canEcho(build)&&(build.mutations.includes('mirror-self')||offers.some(o=>o.key==='mirror-self'));
  const before=evolutions(build);
  const projections=offers.map(offer=>{
    const projected=run.launch?buildAfterPick(game.expedition,offer.key):applyOffer(build,offer);
    const after=evolutions(projected);
    const id=offer.division;
    if(id==='logistics')return {projected,after};
    const was=before.counts[id], count=after.counts[id];
    if(count<=was||count===3||count>=5)return {projected,after};
    return {projected,after,progress:reactionProgress(id,count,was)};
  });
  // When every pick advances the same reaction, say it once and leave the diagrams clear.
  const common=projections[0]?.progress;
  const sharedGain=common&&projections.every(p=>p.progress===common)?common:'';
  const equipped=kitOf(build);
  const unlockKey=({kind,slot}:DraftOffer)=>kind==='ability'&&slot!=='passive'&&slot!=='weapon'&&!equipped[slot]?SLOT_KEYS[slot]:undefined;
  const openKeys=[...new Set(offers.flatMap(offer=>unlockKey(offer)??[]))];
  const card=(offer: DraftOffer,index: number)=>{
    const m=modelOf(offer);
    const passed=openKeys.filter(key=>key!==unlockKey(offer));
    const passedHint=passed.length?` ${passed.join(' and ')} would stay empty.`:'';
    const legendary=isLegend(offer.key);
    const {projected,after,progress}=projections[index];
    const moves:string[]=[], rules:string[]=[];
    let next='';
    if(isWeaponCard(offer.key)){
      const weapon=WEAPON_BOONS[offer.key].weapon;
      next='One per weapon';
      rules.push(`Fits your ${WEAPONS[weapon].label.toLowerCase()} for this run. Other evolutions for this weapon leave the deck.`);
    } else if (build.autoEvolutions) for(const id of ARSENAL){
      const form=after.weapons[id];
      if(form?.name===before.weapons[id]?.name)continue;
      moves.push(icon(id)+(form?.name??'Base'));
      rules.push(form?`${WEAPONS[id].label} → ${form.name} · ${form.rule}`:`${WEAPONS[id].label} returns to its base form.`);
    }
    const unlocks:string[]=[];
    for(const id of CORE_DIVISION_IDS){
      const n=after.counts[id], [name,first,deep]=REACTIONS[id];
      const was=before.counts[id];
      if(n===was)continue;
      if(n<was){
        if(was>=3&&n<3)rules.push(`${name} ends.`);
        else if(was>=5&&n<5)rules.push(`${name} loses its second effect.`);
        continue;
      }
      if(n===3||n===5){
        unlocks.push(name+(n===5?' +':''));
        rules.unshift(`${name} · ${n===3?first:deep}.`);
      }
      if(build.autoEvolutions && n===1){
        const paths=ARSENAL.filter(w=>id in FORMS[w]);
        if(starting)next=`At 2 · Evolve ${paths.map(w=>icon(w)).join('')}`;
        rules.push(`At 2 · Evolve ${paths.join(', ')}. The highest Division count wins per weapon.`);
      } else if(!build.autoEvolutions && ownsCore(projected,id) && !ownsCore(build,id)){
        const paths=ARSENAL.filter(w=>id in FORMS[w]&&!after.weapons[w]);
        if(paths.length){
          if(starting)next=`Weapon cards · ${paths.map(w=>icon(w)).join('')}`;
          rules.push(`Caches can now offer ${DIVISIONS[id].short} evolutions for ${paths.join(', ')}. Pick one form per weapon.`);
        }
      }
      if(n===2||n===4)rules.push(`At ${n+1} · ${name} · ${n===2?first:deep}.`);
    }
    if(after.fusion&&after.fusion!==before.fusion){
      const [name,rule]=FUSIONS[after.fusion];
      unlocks.push('Dash · '+name);
      rules.unshift(`${name} · ${rule}. Your two strongest Divisions combine on a dash.`);
    }
    if(before.fusion&&!after.fusion)rules.push(`${FUSIONS[before.fusion][0]} ends.`);
    if(progress)rules.push(progress);
    const station=offer.station&&stationCard(offer.station);
    const issuer=station?(station.kind==='station-link'?stationForLink(station.definition):station.definition.source):offer.division;
    const partner=station?.kind==='station-link'?station.definition.sources.find(id=>id!==issuer):offer.partner;
    const enablesEcho=needsEcho&&canEcho(projected);
    if(enablesEcho)rules.push('This attack enables Mirror Self.');
    const caption=(enablesEcho?'Enables Mirror Self':'')||unlocks.join(' + ')||(moves.length>4?'↗ '+moves.length+' weapon changes':moves.length?'↗ '+moves.join(' '):next)
      || (m.swap?`Replaces ${escapeHtml(m.swap.name)}`:!sharedGain&&progress);
    const preview=caption?`<span class="cf-evolution"${unlocks.length?' data-unlock':''} aria-hidden="true">${caption}</span>`:'';
    const extra=rules.map(rule=>`<span class="evolution-rule">${escapeHtml(rule)}</span>`).join('');
    const statRow=(row: typeof m.rows[number])=>`<span class="division-stat" data-scaled="${!!(row.gain||row.previous)}"><span>${escapeHtml(row.label)}</span><strong>${row.previous?`${escapeHtml(row.previous)} → `:''}${escapeHtml(row.value)}</strong>${row.gain?`<small>${escapeHtml(row.gain)}</small>`:''}</span>`;
    const claimedId=fieldCardId(offer), fresh=!!(fieldRecord?.runs&&claimedId&&!fieldRecord.taken.includes(claimedId));
    const capstone=offer.class==='crosslink'||offer.class==='singular';
    const named=tradeFor(offer,index), trade=named?.trade??undefined;
    const offerLabel=trade?`Trade for ${linkName(named!.link)}`:index===partCard?`For ${linkName(step!.link)}`:offer.station&&isStationId(source)?'Guaranteed':m.offSource?'Also on offer':'';
    const swap=m.swap;
    const repeated=repeatMark(game,offer);
    const handling=offeredHandling(build,offer), module=game.moduleHandling(offer.key);
    const amplifier=module&&MUTATION_CATALOG[module.amplifier].name, target=m.ability?.name??m.boon?.name??m.name;
    const moduleLine=!module?'':module.kind==='exchange'?`Level ${target}, or take ${amplifier} instead`:
      module.levelsAmplifier?(module.canKeep?`Keep or switch ${module.current?HANDLING[module.amplifier][module.current].name:'Original'}`:
        module.current?`Switch to ${HANDLING[module.amplifier][module.current==='a'?'b':'a'].name}`:'Switch from Original'):
      `Level ${target} · Keep or switch ${amplifier}`;
    const out=swap?`<b>Out: ${escapeHtml(swap.name)} (${escapeHtml(swap.keyCap)})</b> · ${escapeHtml(swap.action)}`:'';
    const carry=swap?.carried.length?`<span><b>Keeps working:</b> ${escapeHtml(swap.carried.join(', '))}</span>`:'';
    const changes=swap?.resonance.length?`<span>${escapeHtml(swap.resonance.join(' · '))}</span>`:'';
    const sentence=handling?HANDLING[handling].choose:m.summary, face=handling?chooseFaceLine(handling,sentence):cardFaceLine(m.faceKey,sentence);
    const pinned=!repeated&&!!run.recipePin&&offer.station===run.recipePin;
    const tier=legendary?3:capstone||m.fixed?0:offer.tier, frame=legendary?'legendary':capstone?offer.class:m.fixed?'fixed':'ordinary';
    const badges=[
      swap?`<span class="cf-badge cf-swap" data-badge="swap" role="img" aria-label="${escapeHtml(`Replaces your ${swap.name} (${swap.keyCap})`)}" title="${escapeHtml(`Replaces your ${swap.name} (${swap.keyCap})`)}"><span class="cf-glyph" data-side="out">${keyIcon(offer.replaces!)}</span>${CARD_ICONS.arrow}<span class="cf-glyph" data-side="in">${icon(m.icon)}</span></span>`:'',
      module?faceBadge('level','level',moduleLine):'',
      repeated?faceBadge('repeat',repeated.kind==='goal'?'repeat':'step',repeated.label,`repeat-mark${repeated.kind==='step'?'':' cf-hot'}`).replace('data-badge="repeat"',`data-repeat-mark="${repeated.kind}" data-badge="repeat"`):pinned?faceBadge('pin','pin','Pinned recipe','pinned-recipe-mark'):'',
      !repeated&&!pinned&&offerLabel&&(trade||index===partCard)?faceBadge('step','step',offerLabel):'',
      m.cost&&(m.boon?.risk||/Disables/.test(m.cost))?faceBadge('cost','warn',m.cost,'cf-warn'):'',
      fresh?faceBadge('new','fresh','New card'):'',
    ].join('');
    const subject=m.faceKey==='return-round:b'?m.faceKey:offer.station??m.boon?.id??'';
    const dash=kitOf(build).dash??'evade';
    const diagram=m.ability?abilityVignette(m.ability):cardDiagram(subject,m.name,{
      rig:m.boon?.rig??abilityDivision(dash)??undefined, twin:!!m.faceKey?.endsWith(':twin'),
      handling, dashCharges:ABILITY_CATALOG[dash].charges,
    });
    const stamp=icon(offer.station??m.icon);
    const detail=`<span class="boon-inspect-detail" role="tooltip" tabindex="-1">
      <span class="inspect-visual" aria-hidden="true">${handling?'':inspectionImage(m.boon,m.ability?.id)}${diagram||stamp}</span>
      <span class="inspect-copy"><span class="eyebrow">${m.division.short} / ${m.className}${capstone||m.fixed?'':` / ${RARITIES[offer.tier].name}`}</span>
      <span class="inspect-name">${stamp}${escapeHtml(m.name)}</span>`
      +`${offerLabel?`<span class="cf-note" data-note="offer">${escapeHtml(offerLabel)}</span>`:''}`
      +`${repeated?`<span class="cf-note" data-note="repeat">${escapeHtml(repeated.label)}</span>`:pinned?'<span class="cf-note" data-note="pin">Pinned recipe</span>':''}`
      +`${fresh?'<span class="cf-note" data-note="new">New in your field record</span>':''}`
      +`${handling?handlingDetails(handling,'a',{tier:offer.tier,level:1})+handlingDetails(handling,'b',{tier:offer.tier,level:1}):`<p>${escapeHtml(m.description)}</p>`}`
      +`${moduleLine?`<span class="division-module-choice">${escapeHtml(moduleLine)}</span>`:''}`
      +`${trade?tradeSides(trade,true):''}`
      +`${swap?`<span class="division-swap"><span>${out}</span>${swap.oldStats?`<span>${escapeHtml(swap.oldStats)}</span>`:''}${carry}${changes}${swap.recipes.map(recipe=>`<span><b>${escapeHtml(recipeHeadline(recipe))}</b> · ${escapeHtml(recipe.changes.join(' · '))}</span>`).join('')}</span>`:''}`
      +`${m.cost?`<span class="division-cost" id="cost-${index}">${escapeHtml(m.cost)}</span>`:''}`
      +`<span class="division-stats">${handling?'':m.inspectRows.map(statRow).join('')}</span>`
      +`<span class="division-hints">${passedHint?`<span>${passedHint}</span>`:''}${extra}${m.hints.map(hint=>`<span data-hint="${hint.kind}">${escapeHtml(hint.text)}</span>`).join('')}</span>`
      +m.checklists.map(list=>{
        const move='move' in list && typeof list.move==='string' && list.move!==m.description ? list.move : '';
        return `<span class="capstone-requirements"><b>${escapeHtml(list.name)} requirements${list.afterPick?' after this pick':''}</b>${move?`<span>${escapeHtml(move)}</span>`:''}${checklistRows(list.rows)}</span>`;
      }).join('')
      +'<small class="inspect-guide"><span>← / → Compare cards &nbsp; · &nbsp; I or Esc to close</span><span>Release to close &nbsp; · &nbsp; Press I to keep open</span></small></span></span>';
    const meta=`<span class="cf-meta"><span class="cf-class">${m.className}</span>${capstone||m.fixed?'':`<span class="cf-pips" aria-hidden="true">${Array.from({length:4},(_,i)=>`<i data-filled="${i<=offer.tier}"></i>`).join('')}</span><span class="division-rarity cf-rarity" data-tier="${offer.tier}">${RARITIES[offer.tier].name}</span>`}</span>`;
    return `<button class="choice-card" data-mutation="${offer.key}"${unlockKey(offer)?' data-unlocks="true"':''}${repeated?` data-repeat-card="${repeated.kind}"`:''} data-class="${offer.class}" data-division="${offer.division}" data-tier="${offer.tier}" data-face-tier="${tier}" data-frame="${frame}" data-slot="${offer.slot}" aria-describedby="benefit-${index}" style="--division:${m.division.color};--partner:${m.partner?.color??m.division.color};--rarity:${m.rarity.color};--deal:${index*60+offer.tier*10}ms">
      ${rarityFx(capstone?2:tier)}
      <span class="cf-top"><kbd>${index+1}</kbd><span class="cf-issuer">${cacheEmblem(issuer)}<span class="division-band">${m.division.short}</span>${m.partner&&partner?`<span class="cf-pair">×</span>${cacheEmblem(partner)}<span class="division-band">${m.partner.short}</span>`:''}</span>${keyChip(m.keyCap)}</span>
      <span class="cf-art"><span class="reward-art division-art" aria-hidden="true">${diagram||stamp}</span>${preview}<span class="cf-badges">${badges}</span></span>
      ${meta}
      <span class="cf-name">${stamp}<h3>${escapeHtml(m.name)}</h3></span>
      <span class="cf-line" data-face="${face.authored?'authored':'derived'}">${escapeHtml(needsEcho&&offer.key==='mirror-self'?'Needs a damaging ability':face.line)}</span>
      <span class="sr-only" id="benefit-${index}">${escapeHtml(sentence)}${passedHint} ${escapeHtml(rules.join(' '))}${swap?` Replaces your ${escapeHtml(swap.name)} (${escapeHtml(swap.keyCap)}).`:''}${m.cost?` ${escapeHtml(m.cost)}`:''}</span>
      ${detail}
    </button>`;
  };
  const sheet=[
    starting?`<p class="cf-note" data-note="starting">${build.autoEvolutions?'Match two perks to evolve weapons.':'Draft a weapon card to evolve one gun.'} Mix Divisions to transform your dash.</p>`:'',
    shared&&division?`<p class="cf-note">${division.short} has little left to issue. Other Divisions fill this Cache.</p>`:'',
    dormant?`<p class="cf-note dormant-card" role="status">${escapeHtml(dormant)}</p>`:'',
    run.bonusDraft?`<p class="cf-note install-bonus" role="status"><b>${installed?.replaces?'Refit bonus':installed?'Install bonus':'Bonus Cache'}</b> ${run.bonusDraftReason==='lockout'?'Your wager pays for this Module level. ':''}${installed?.ability?`${escapeHtml(ABILITY_CATALOG[installed.ability].name)} installed in ${SLOT_NAMES[ABILITY_CATALOG[installed.ability].slot]}. `:''}Pick again.</p>`:game.hazardActive?`<p class="cf-note hazard-cache" role="status"><b>Hazard Cache</b> · ${escapeHtml(hazardCacheLabel(game))}</p>`:'',
    contractPayout(game),
    recipePursuit(game,build,game.node.depth,undefined,offers,step),
  ].join('');
  const infinite=getInfinite(game);
  const sector=`Sector ${serial(game.node.depth+1)}`;
  const location=infinite?(starting?'Infinite':`Infinite · Level ${infinite.level}`):sector;
  const gear=[starting&&run.outfit?.weapon?SPECIALIZATIONS[run.outfit.weapon].name:'',
    run.launch?run.launch==='advance'&&!credits?'Advance spent':launchName(run.launch):''].filter(Boolean);
  const support=gear.length?` &nbsp; / &nbsp; Berth 13 · ${gear.join(' · ')}`:'';
  const context=run.bonusDraft?'Bonus pick':`${location}${support}${payout?' &nbsp; / &nbsp; '+payout:''}`;
  const issuer=starting||!source?'starting':source;
  const color=issuer==='starting'?'var(--paper)':rewardSource(issuer).color;
  const keys=openKeys.join(' / ');
  const prompt=keys?`<span>Unlock ${keys}</span><span class="cf-passed">${keys} still empty</span>`:'Choose one';
  const note=offers.length&&!run.bonusDraft?`<span class="cf-prompt">${prompt}</span>`:'';
  return `<section class="panel choice-panel draft-panel cf-cache sector-console screen-enter" data-draft-id="${run.seed}-${game.node.id}-${run.draftRoll??0}-${Number(!!run.bonusDraft)}" data-reward-step="cards" data-reward-source="${starting?'starting':source??'division'}">
    <div class="screen-heading" style="--issuer:${color}">
      ${studioImage(`route-${cachePlates[issuer]}`,'cf-plate')}
      <div class="cf-heading">${cacheEmblem(issuer)}<div><span class="eyebrow">${context}${note}</span><h2>${sourceName}</h2></div></div>
      ${creditBalance(credits)}
    </div>
    <div class="choice-grid">${offers.map(card).join('')}</div>
    <div class="cache-sheet" data-cache-sheet>${sheet}</div>
    ${!offers.length?`<div class="reward-footer"><div><h3>Cache empty</h3><p>Every upgrade from this source is installed. Salvage value: 60 CR</p></div><button id="claim" class="primary">Take salvage</button></div>`:`
    <div class="reward-footer cf-footer"><button id="cache-details" class="cf-btn" data-cache-details type="button" aria-label="Details" title="Details">${CARD_ICONS.details}<span data-details-label>Details</span><kbd>I</kbd></button>
      ${offers.length>1?`<span class="compare-cards"><button type="button" class="cf-btn" data-compare="-1" aria-label="Previous card">${CARD_ICONS.back}</button><span aria-live="polite" data-card-index></span><button type="button" class="cf-btn" data-compare="1" aria-label="Next card">${CARD_ICONS.arrow}</button></span>`:''}
      ${sharedGain?`<span class="cf-progress">Any pick <b>${sharedGain}</b></span>`:'<span class="cf-peek">Hold <kbd>Alt</kbd> to preview</span>'}
      <span class="cf-spacer"></span><button type="button" class="primary" data-take-reviewed hidden></button>${salvage?`<button id="salvage" class="cf-btn" data-salvage type="button" aria-label="Skip: take no card, gain ${salvage} credits" title="Skip: take no card, +${salvage} CR">${CARD_ICONS.skip}Skip <b>+${salvage} CR</b><kbd>X</kbd></button>`:''}<button id="reroll" class="cf-btn" type="button" ${run.starterGroup?'hidden':''} ${noReroll?'disabled':''} aria-label="${exhausted?'No rerolls left':`Reroll, ${cost} credits`}" title="${exhausted?'No rerolls left':`Reroll · ${cost} CR`}">${CARD_ICONS.reroll}Reroll ${exhausted?'':`<b>${cost} CR</b>`}<kbd>R</kbd></button></div>`}</section>`;
}

function handlingDetails(id: HandlingId, key: HandlingForm, rank: ReturnType<typeof rankOf>, before?: {form: HandlingForm; rank: ReturnType<typeof rankOf>}): string {
  const form=HANDLING[id][key];
  return `<strong>${escapeHtml(form.name)}</strong><span class="handling-line">${escapeHtml(form.line)}</span><span class="handling-numbers">${handlingStatRows(id,key,rank,before).map(row=>
    `<span><span>${escapeHtml(row.label)}</span><b>${row.previous?`${escapeHtml(row.previous)} → `:''}${escapeHtml(row.value)}</b></span>`
  ).join('')}</span>`;
}

export function handlingPanel(game: DepthGame, offer: DraftOffer, selected?: ModuleDecision, suggested?: ModuleDecision): string {
  const build=game.expedition.build, module=game.moduleHandling(offer.key);
  const id=module?.amplifier??offeredHandling(build,offer);
  if(!id) return '';
  const division=DIVISIONS[boonMeta(id).division], name=MUTATION_CATALOG[id].name;
  const model=rewardCardModel(build,offer,game.node.depth);
  const target=model.ability?.name??model.boon?.name??model.name;
  const exchange=module?.kind==='exchange';
  const heldRank=rankOf(build,id);
  const fittedRank=exchange?{tier:0 as const,level:1}:module?{...heldRank,level:heldRank.level+Number(module.levelsAmplifier)}:rankOf(applyOffer(build,offer),id);
  const before=module?.current?{form:module.current,rank:heldRank}:undefined;
  const title=!module?`Fit ${name}`:exchange?`Level ${target} or take ${name}`:`Level ${target}`;
  const heading=!module?`Level ${rankOf(applyOffer(build,offer),id).level}`:
    exchange?`Level ${target} to ${offer.level}, or fit ${name} at Standard · Level 1`:
    `${target} reaches Level ${offer.level} · Choose handling for ${name}`;
  const exchangeEffects=(()=>{
    if(!exchange)return '';
    const meta=boonMeta(id);
    const fit:DraftOffer={key:id,kind:'boon',class:meta.class,division:meta.division,slot:meta.slot,tier:0,mutation:id};
    const projected=applyOffer(build,fit), count=divisionCount(projected,meta.division);
    const recipes=[...CROSSLINK_IDS,...SINGULAR_IDS].filter(recipe=>!build.mutations.includes(recipe)).flatMap(recipe=>{
      const before=capstoneChecklist(recipe,build,game.node.depth), after=capstoneChecklist(recipe,projected,game.node.depth);
      const improved=after.filter((row,index)=>row.met&&!before[index]?.met);
      return improved.length?[`${MUTATION_CATALOG[recipe].name} · ${after.every(row=>row.met)?'Ready':improved.map(row=>row.label).join(', ')}`]:[];
    });
    const resonance=resonant(projected,meta.division)
      ?`Resonance online · ${division.resonance}`:`Resonance ${count}/${RESONANCE_THRESHOLD} · ${division.short}`;
    return [resonance,...(recipes.length?recipes:['No recipe changes'])].map(line=>`<span class="handling-line">${escapeHtml(line)}</span>`).join('');
  })();
  const moduleNumbers=`<strong>Level ${escapeHtml(target)}</strong><span class="handling-line">${escapeHtml(model.summary)}</span>${exchange?'<span class="handling-line">Resonance and recipes unchanged.</span>':''}<span class="handling-numbers">${model.inspectRows.map(row=>`<span><span>${escapeHtml(row.label)}</span><b>${row.previous?`${escapeHtml(row.previous)} → `:''}${escapeHtml(row.value)}</b></span>`).join('')}</span>`;
  const options: {key:ModuleDecision; name:string; line:string; detail:string; face?:string}[]= [];
  if(exchange) options.push({key:'level',name:`Level ${target}`,line:model.summary,detail:moduleNumbers});
  const order=module?.current==='b'?(['b','a'] as const):(['a','b'] as const);
  for(const key of order){
    if(module?.kind==='refit'&&module.current===key&&!module.canKeep) continue;
    const form=HANDLING[id][key];
    const label=exchange?`${name} · ${form.name}`:module?.current?`${module.current===key?'Keep':'Switch to'} ${form.name}`:form.name;
    const stationHint=id==='ricochet-rounds'&&key==='a'?' Wall Bank opens Bank Warrant with Spotter Sight.':'';
    options.push({key,name:label,line:(module?.kind==='refit'&&!module.current?`Change from Original · ${form.line}`:form.line)+stationHint,face:formFaceLine(id as HandlingId,key,form.line).line,
      detail:handlingDetails(id,key,fittedRank,before)+(stationHint?`<span class="handling-line">${stationHint.trim()}</span>`:'')+exchangeEffects+(module?.kind==='refit'&&!module.levelsAmplifier?moduleNumbers:'')});
  }
  if(module?.kind==='refit'&&!module.current&&module.canKeep) options.push({key:'original',name:'Keep Original',line:`Level ${target} without changing ${name}'s handling.`,detail:moduleNumbers});
  const glyph=(key:ModuleDecision)=>key==='level'?CARD_ICONS.level:key==='original'?CARD_ICONS.back:formGlyph(id as HandlingId,key)??icon(model.icon);
  const mark=(key:ModuleDecision)=>selected===key?`<small class="ho-tag" aria-label="Selected">${icon('check')}</small>`:key===suggested?`<small class="ho-tag" data-repeat-fit aria-label="Your Repeat">${CARD_ICONS.repeat}</small>`:'';
  return `<section class="handling-fit cf-handling" data-handling-subject-class="${boonMeta(id).class}" data-options="${options.length}" aria-labelledby="handling-title" style="--division:${division.color};--rarity:${RARITIES[offer.tier].color}">
    <header><h2 id="handling-title">${escapeHtml(title)}</h2></header>
    <div class="handling-options">${options.map(({key,name,line,face},index)=>`<button type="button" class="handling-option" data-handling="${key}" aria-pressed="${selected===key}"><span class="ho-icon" aria-hidden="true">${glyph(key)}</span><span class="ho-text"><strong>${escapeHtml(name)}</strong><span data-face="${face?'authored':'derived'}">${escapeHtml(face??faceLine(line,8))}</span></span><kbd>${index+1}</kbd>${mark(key)}</button>`).join('')}</div>
    <div class="handling-controls"><button type="button" class="cf-btn" data-handling-back aria-label="Back" title="Back">${CARD_ICONS.back}Back<kbd>Esc</kbd></button><button type="button" class="cf-btn" data-handling-info aria-label="Details" title="Details">${CARD_ICONS.details}Details<kbd>I</kbd></button></div>
    ${options.map(({key,detail})=>`<section class="handling-inspect" data-handling-detail="${key}" tabindex="0" aria-live="polite" hidden><span class="eyebrow">${escapeHtml(`${division.short} · ${heading}`)}</span>${detail}</section>`).join('')}
  </section>`;
}

const guardianPortrait = (id:string) => `<span class="guardian-portrait">${studioImage(`lesson-${id}`)}</span>`;

function creditBalance(credits:number, announce = true) {
  return `<span class="credit-balance" ${announce?'role="status"':''} aria-label="${credits} credits">${icon('credits')}<b>${credits}</b> CR</span>`;
}

/** Keep current supplies in the same order wherever the player spends them. */
function inventoryStrip(game:DepthGame) {
  const {health,armor,medkits,grenades,credits}=game.combat.snapshot;
  const item=(name:string,value:number,label:string)=>
    `<span class="resource-badge" data-resource="${name}" title="${label}">${icon(name)}<b>${Math.ceil(value)}</b><span class="sr-only"> ${label}</span></span>`;
  return `<div class="requisition-resources" role="status" aria-label="Current supplies">
    ${item('health',health,'Health')}${item('armor',armor,'Armor')}${item('medkit',medkits,'Medkits')}${item('grenade',grenades,'Grenades')}
    ${creditBalance(credits, false)}
  </div>`;
}

export function shopScreen(game: DepthGame, payout=''): string {
  const infinite=getInfinite(game);
  const {run,build}=game.expedition;
  const {depth}=game.node;
  const projection=getShopProjection(game);
  const {credits,claimed}=projection;
  const pair=game.returningRigAugments;
  const kit=kitOf(build);
  const upgrades=availableAugmentUpgrades(build);
  const fitting=game.finalFitting;
  const route=!infinite&&depth===GUARDIAN_SUPPLY_DEPTH?run.guardianRoute:undefined;
  const supply=route?GUARDIAN_SUPPLIES[route]:undefined;
  // A service purchase appends its augment to the saved mutation list.
  const chosen=claimed&&run.service?.purchases.includes('rig-return')
    ? [...build.mutations].reverse().find((id):id is AugmentId=>Object.values(TRANSFORMATIVE_AUGMENT_PAIRS).some(pair=>pair.some(augment=>augment===id)))
    : undefined;

  const supplies=(id?:ShopService)=>{
    const rows=shopChanges(projection,id);
    const amount=(value:number)=>Number(value.toFixed(2));
    const preview=rows.map(({label,before,after})=>amount(before)===amount(after)
      ?`${label} → ${amount(after)}`:`${label} ${amount(before)} → ${amount(after)}`).join(' · ');
    const rounds=rows.filter(row=>['rifle','shotgun','plasma','rocket'].includes(row.id)).reduce((sum,row)=>sum+row.gain,0);
    const gain=(key:string)=>rows.find(row=>row.id===key)?.gain??0;
    const repair=(value:number,label:string)=>value&&(amount(value)?`+${amount(value)} ${label}`:`Top off ${label}`);
    const grenades=gain('grenades');
    const benefit=[repair(gain('health'),'HP'),repair(gain('armor'),'armor'),
      rounds&&`+${rounds} ${rounds===1?'round':'rounds'}`, grenades&&`+${grenades} ${grenades===1?'grenade':'grenades'}`,
      gain('medkits')&&'+1 medkit'].filter(Boolean).join(' · ');
    return {benefit,preview};
  };
  const {benefit:included,preview:freePreview}=supplies();
  const freeArt=game.node.reward==='supplies'?'ammo':shopChanges(projection).some(row=>row.id==='health')?'heal':'armor';
  const tokens=run.rerollTokens??0;
  const full:Partial<Record<ServiceId,string>>={
    heal:'Health full', armor:'Armor full', ammo:'Reserves full',
    medkit:'Medkits full', grenade:'Grenades full', 'route-ammo':route==='brood'?'Full after resupply':'Reserve full',
  };
  const stockButton=(id:ServiceId, name:string, benefit:string, preview:string, augment?:MutationDefinition['id'])=>{
    const cost=serviceCost(id,depth);
    const enabled=id==='heal'||id==='armor'||id==='ammo'?projection.available[id]:game.canPurchaseService(id,augment);
    let status='';
    // A cap or a missing prerequisite still matters when the player has zero credits.
    if(!enabled){
      if(id==='final-fitting'&&fitting?.installed)status='Installed';
      else if(!serviceStock(run,id))status='Sold out';
      else if(id==='upgrade'&&!augment)status='No eligible augment';
      else if(id==='reroll'&&run.version===1)status='Unavailable';
      else if(id==='reroll'&&tokens>=3)status='Rerolls full';
      else if(id==='revive'&&run.finaleRevive)status='Revive ready';
      else if(!benefit)status=full[id]??'Unavailable';
      else if(credits>=cost)status='Unavailable';
    }
    const short=!enabled&&!status&&credits<cost;
    const reason=status||(short?`${cost-credits} CR short`:'');
    const art=augment?`<span class="service-illustration service-stamp">${icon(boonIcon(MUTATION_CATALOG[augment]))}</span>`:serviceArt(id);
    return `<button id="purchase-${id==='upgrade'&&augment?augment:id}" class="requisition-item" data-purchase="${id}" ${augment?`data-augment="${augment}"`:''}
      ${enabled?`data-preview="${escapeHtml(preview)}" data-balance="${credits} → ${credits-cost} CR"`:'disabled'}>
      ${art}
      <span class="stock-description">
        <strong class="requisition-name">${escapeHtml(name)}</strong>
        ${benefit&&(!status||augment)?`<span class="requisition-gain">${benefit}</span>`:''}
        ${reason?`<span class="requisition-status" data-short="${short}">${reason}</span>`:''}
      </span>
      <span class="requisition-price">${cost} <small>CR</small></span>
    </button>`;
  };

  const offerRevive=!infinite&&depth===18&&run.version===3;
  const pairPrice=serviceCost('revive',depth)+serviceCost('final-fitting',depth);
  const canBuyPair=offerRevive&&fitting&&!fitting.installed&&credits>=pairPrice&&
    game.canPurchaseService('revive')&&game.canPurchaseService('final-fitting',fitting.id);
  const consumables=SERVICE_IDS.map(id=>{
    if(id==='reroll'&&!game.futureRerollAvailable)return '';
    if(id==='reroll')return stockButton(id,SERVICE_CATALOG[id].name,'+1 reroll',`Rerolls ${tokens} → ${tokens+1}`);
    if(id==='revive')return offerRevive?stockButton(id,SERVICE_CATALOG[id].name,'Revive with 45 HP','Finale revives 0 → 1'):'';
    if(id==='upgrade'||id==='route-ammo'||id==='rig-return'||id==='final-fitting'||(infinite&&id==='ammo'))return '';
    const {benefit,preview}=supplies(id);
    return stockButton(id,SERVICE_CATALOG[id].name,benefit,preview);
  }).join('');
  const upgradeCards=upgrades.length?upgrades.map(id=>{
    const change=augmentUpgradeOutcome(build,id);
    const rule=AUGMENT_UPGRADE_RULES[id]??SERVICE_CATALOG.upgrade.description;
    const benefit=`${escapeHtml(rule)} <b class="upgrade-change">${escapeHtml(change)}</b>`;
    return stockButton('upgrade',`Upgrade ${MUTATION_CATALOG[id].name}`,benefit,change||rule,id);
  }).join(''):stockButton('upgrade',SERVICE_CATALOG.upgrade.name,'','');
  const fittingCard=fitting?(()=>{
    const {id}=fitting;
    const own=boonMeta(id).slot;
    const slot=(['tactical','power','dash','overdrive'] as const).find(slot=>kit[slot]&&boonMeta(id).needs?.includes(abilityKey(kit[slot]!)))??(own!=='passive'&&own!=='weapon'&&kit[own]?own:undefined);
    const benefit=`${slot?`<kbd>${SLOT_KEYS[slot]}</kbd> · `:''}${escapeHtml(boonSummary(id,build))}`;
    return stockButton('final-fitting',`Final fitting · ${MUTATION_CATALOG[id].name}`,benefit,`Install ${MUTATION_CATALOG[id].name}`,id);
  })():'';
  const {freeRockets,paidRockets}=projection;
  const routeAmmo=route==='brood'?{
    benefit:paidRockets>freeRockets?`+${paidRockets-freeRockets} rocket next room`:'',
    preview:`Next room · Rockets ${freeRockets} → ${paidRockets}`,
  }:supplies('route-ammo');
  const routeSupply=route&&supply?`<section class="route-supply">
    <div class="route-supply-heading">${guardianPortrait(route==='brood'?'matron':'warden')}
      <div><strong>Coolant Plant · ${GUARDIAN_ROUTES[route].fight}</strong><p>${supply.guidance}</p></div>
    </div>
    ${stockButton('route-ammo',supply.name,routeAmmo.benefit,routeAmmo.preview)}
  </section>`:'';

  const twinGlacier=build.mutations.includes('twin-glacier');
  const pairOption=(id:AugmentId)=>`<button id="purchase-${id}" class="supply-doctrine-option" data-purchase="rig-return" data-augment="${id}"
    data-preview="Install ${escapeHtml(MUTATION_CATALOG[id].name)}" ${game.canPurchaseService('rig-return',id)?'':'disabled'}>
    <strong>${icon(boonIcon(MUTATION_CATALOG[id]))}${escapeHtml(MUTATION_CATALOG[id].name)}</strong>
    <span class="augment-benefit">${escapeHtml(boonSummary(id,build))}</span>
    <span class="supply-comparison">${supplyTransformation(id,'before',twinGlacier)}${arrow()}${supplyTransformation(id,'after',twinGlacier)}</span>
  </button>`;
  const pairRow=pair.length?`<section class="supply-doctrine" style="--supply-options:${pair.length}" aria-labelledby="augment-prompt">
    <h3 id="augment-prompt"><b>Required</b> Choose one free augment</h3>
    ${pair.map(pairOption).join('')}
  </section>`:'';
  const receipt=chosen?`${escapeHtml(MUTATION_CATALOG[chosen].name)} installed ${augmentTarget(MUTATION_CATALOG[chosen],kit)}`:
    claimed?'Supplies collected':freePreview||'Supplies already full';
  return `<section class="panel requisition-panel sector-console screen-enter" data-reward-step="cards" data-reward-source="${game.node.reward}" aria-labelledby="requisition-title">
    <header class="requisition-header">
      <div>${tag(infinite?`LEVEL ${infinite.level}`:`SECTOR ${serial(depth+1)} / ${total(game)}${payout?' · '+payout:''}`)}<h2 id="requisition-title">Supply station</h2>${contractPayout(game)}</div>
      <div class="supply-included">${serviceArt(freeArt)}<div><b>Free supplies</b><strong>${claimed?'Collected':included||'Already full'}</strong></div></div>
      ${inventoryStrip(game)}
    </header>
    <div class="requisition-stock" tabindex="0" role="region" aria-label="Available stock">
      ${pairRow}
      <section class="service-shop requisition-groups" data-unified="${offerRevive||!!infinite}" aria-labelledby="shop-optional">
        <h3 id="shop-optional">${canBuyPair ? `Last stop · Revive and final fitting together for ${pairPrice} CR` : offerRevive ? 'Last stop · Buy any you can afford' : 'Optional purchases'}</h3>
        <div class="requisition-grid">${consumables}</div>
        <div class="requisition-upgrades">${fittingCard}${upgradeCards}</div>
        ${routeSupply}
      </section>
    </div>
    <footer class="requisition-footer">
      <div class="station-receipt" role="status">
        <span class="station-default"><b>${pair.length?'Included':included?'On departure':'Ready'}</b> ${receipt}</span>
        <span class="station-preview" hidden><b></b> <span></span> <strong></strong></span>
      </div>
      <button id="claim" class="${pairRow?'secondary':'primary'}" ${pairRow?'disabled':''}>
        ${pairRow?`${icon('lock')} Choose an augment to leave`:`${included?'Collect and leave':'Leave station'} ${arrow()}`}
      </button>
    </footer>
  </section>`;
}

/** Compact sectional map: environment decks descend, actual graph edges remain intact. */
export function deckMap(game: DepthGame, selected = game.node.next[0]): string {
  const run = game.expedition.run, graph = generateRun(run.seed,run.version,run.roomOrder), count=total(game);
  const positions = new Map<string,{x:number;y:number}>();
  const layers = Array.from({length:count},(_,depth)=>graph.nodes.filter(node=>node.depth===depth));
  layers.forEach((layer,depth)=>layer.forEach((node,index)=>positions.set(node.id,count===20?{x:365+(depth%2)*112,y:30+Math.floor(depth/2)*36}:{x:420+(index-(layer.length-1)/2)*88,y:24+depth*31})));
  const height=count===20?394:count*31+16;
  const bands=count===20?layers.filter((_,i)=>i%2===0).map((layer,i)=>({name:storyRoomFor(layer[0].templateId)?.environment??`DECK ${i+1}`,y:30+i*36})):Array.from({length:3},(_,i)=>({name:['OUTER DECKS','INNER SYSTEMS','REACTOR CORE'][i],y:24+i*4*31}));
  return `<div class="deck-map" role="group" aria-label="Full ship descent map. ${count} sectors. Arrows inspect available destinations."><svg class="deck-connections" viewBox="0 0 720 ${height}" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><defs><linearGradient id="deck-hull" x2="1" y2="1"><stop stop-color="#24434e" stop-opacity=".5"/><stop offset="1" stop-color="#08141c"/></linearGradient></defs><path class="deck-hull" d="M420 4 584 30 617 ${height-65} 535 ${height-9} 305 ${height-9} 224 ${height-65} 257 30Z" fill="url(#deck-hull)"/>${bands.map(band=>`<g class="deck-band"><path d="M250 ${band.y+17}H590"/><text x="205" y="${band.y+4}" text-anchor="end">${escapeHtml(band.name.toUpperCase())}</text><path d="M220 ${band.y}H238"/></g>`).join('')}${graph.nodes.flatMap(node=>node.next.map(id=>{const a=positions.get(node.id)!,b=positions.get(id)!;return `<path data-edge="${node.id}/${id}" d="M${a.x} ${a.y}C${a.x} ${(a.y+b.y)/2} ${b.x} ${(a.y+b.y)/2} ${b.x} ${b.y}" class="map-edge ${run.completedNodeIds.includes(node.id)&&(run.completedNodeIds.includes(id)||id===game.node.id)?'traversed':''} ${node.id===game.node.id?'reachable':''}"/>`;})).join('')}</svg><div class="deck-node-layer" style="aspect-ratio:720/${height}">${graph.nodes.map(node=>{
    const point=positions.get(node.id)!;
    const state=node.id===game.node.id?'current':run.completedNodeIds.includes(node.id)?'visited':game.node.next.includes(node.id)?'available':'locked';
    const name=ROOM_TEMPLATES[node.templateId].name, label=`Sector ${node.depth+1}: ${name}. ${state}. ${playerFacingText(ROOM_REWARD_LABELS[node.reward])}`;
    const contents=`${icon(state==='visited'?'check':node.kind)}<b>${state==='available'?game.node.next.indexOf(node.id)+1:serial(node.depth+1)}</b>`;
    return state==='available'?`<button id="inspect-route-${game.node.next.indexOf(node.id)}" class="deck-node available ${node.id===selected?'selected':''}" data-map-state="${state}" data-node-id="${node.id}" data-inspect-route="${node.id}" aria-pressed="${node.id===selected}" aria-label="${escapeHtml(label)}" title="${escapeHtml(label)}" style="left:${point.x/7.2}%;top:${point.y/height*100}%">${contents}</button>`:`<div class="deck-node ${state}" data-map-state="${state}" data-node-id="${node.id}" title="${escapeHtml(label)}" aria-label="${escapeHtml(label)}" style="left:${point.x/7.2}%;top:${point.y/height*100}%">${contents}</div>`;
  }).join('')}</div><div class="map-descent-label">WAKE DECK <span>↓ DESCENT</span> REACTOR</div></div>`;
}

/** Only linear expeditions use the sector lamps. Branched saves have a navigable map. */
function sectorProgress(depth: number, count: number) {
  const lamps = Array.from({length:count}, (_, index) =>
    `<i class="${index < depth ? 'cleared' : index === depth ? 'next' : ''}"></i>`).join('');
  return `<span class="route-progress" aria-hidden="true">${lamps}</span>`;
}

function guardianPayouts() {
  return `<ol class="route-payouts" aria-label="Rewards on either route">
    <li><b>Both routes · Now</b><strong>+${EARLY_LOCKER.salvageCredits} CR</strong></li>
    <li><b>Clear ${serial(GUARDIAN_SUPPLY_DEPTH+1)}</b> Breached Loading Bay <strong>+${GUARDIAN_PAYOUTS.credits} CR</strong></li>
    <li><b>Clear ${serial(GUARDIAN_ROUTE_DEPTH+1)}</b> Coolant Plant <strong>+${GUARDIAN_PAYOUTS.health} HP · +${GUARDIAN_PAYOUTS.armor} armor</strong></li>
  </ol>`;
}

export function routeScreen(game: DepthGame, selected = game.node.next[0]): string {
  const run=game.expedition.run;
  const graph=generateRun(run.seed,run.version,run.roomOrder);
  const destinations=game.node.next.map(id=>graph.nodes.find(node=>node.id===id)!);
  const booked = run.guardianRoute && game.node.depth < GUARDIAN_ROUTE_DEPTH
    ? run.guardianRoute === 'brood' ? 'Matron' : 'Warden' : undefined;
  const guardian = booked ? `<span class="route-booked-guardian">${guardianPortrait(booked.toLowerCase())}<span>${booked} · Sector ${GUARDIAN_ROUTE_DEPTH+1}</span></span>` : '';
  const offers=detourOffers(run,game.difficulty);
  const contract=game.contractOffer;
  const next=destinations[0];
  const nextName=escapeHtml(ROOM_TEMPLATES[next.templateId].name);
  if (!offers.length && destinations.length===1 && !getShipCondition(game,next.depth)) {
    return `<section class="panel route-transit sector-console screen-enter">${tag(`SECTOR ${serial(next.depth+1)} / ${total(game)}`)}<h2>${nextName}</h2><p>${escapeHtml(getRoomOpening(game,next.depth,false)??'')}</p>${guardian}<button class="primary" data-route="${next.id}">Continue ${arrow()}</button></section>`;
  }
  // Older saves can offer several routes to the same named room, each with
  // a different reward. Keep their real graph alongside the numbered actions.
  const branching = run.version < 3 && !offers.length && destinations.length > 1;
  const workshop=run.version===3&&game.node.depth===fieldWorkshopDepth;
  const inventory = game.combat.getRunResources();
  const depth = game.node.depth;
  const firstJunction = Boolean(run.runStructure && next.depth === 3);
  const gain = (before:number, added:number, cap:number, unit:string, full:string) => {
    const total = Math.ceil(Math.min(cap,before + added));
    const delta = total - Math.ceil(before);
    return delta > 0 ? `+${delta} ${unit} · ${total} total` : full;
  };

  const options=offers.length
    ? offers.flatMap<{destination:typeof next;detour?:(typeof offers)[number]['id'];title:string;risk?:string;reward?:string;vignette?:string;augment?:ReturnType<typeof availableAugmentUpgrades>[number];disabled:boolean;cost?:number}>(offer=>{
      const augments=offer.id==='salvage'&&workshop?availableAugmentUpgrades(game.expedition.build):[];
      const overdrive=kitOf(game.expedition.build).overdrive;
      const capacitor=game.node.depth===17&&offer.id==='salvage'&&overdrive
        ? ABILITY_CATALOG[overdrive].name : undefined;
      const base={destination:next,detour:offer.id,title:capacitor?`${capacitor} capacitor`:offer.name,risk:offer.risk,cost:offer.id==='salvage'?(workshop?180:game.node.depth===6?70:undefined):undefined,reward:capacitor?`Fully charge ${capacitor} on clear`:offer.reward,vignette:offer.id==='salvage'?({2:'cache',6:'armor',10:'upgrade',14:'cache',17:overdrive==='meltdown'?'meltdown-capacitor':'capacitor'} as Record<number,string>)[game.node.depth]??'cache':workshop?'medicine':game.node.depth===17?'protected-passage':undefined};
      if(augments.length)return augments.map(augment=>({...base,augment,vignette:augment,title:MUTATION_CATALOG[augment].name,
        reward:augmentUpgradeOutcome(game.expedition.build,augment),disabled:game.combat.snapshot.credits<180}));
      return [{...base,augment:undefined,disabled:offer.id==='salvage'&&(workshop||game.node.depth===6&&game.combat.snapshot.credits<70)}];
    })
    : destinations.map(destination=>({destination, title:ROOM_TEMPLATES[destination.templateId].name,
      detour:undefined, risk:undefined, reward:undefined,vignette:undefined,augment:undefined,disabled:false,cost:undefined}));
  return `<section class="panel route-briefing sector-console screen-enter" aria-labelledby="route-title">
    ${tag(`SECTOR ${serial(next.depth+1)} / ${total(game)}${run.version===3?sectorProgress(next.depth,total(game)):''}`)}
    <header class="route-heading"><h2 id="route-title">${workshop?'Field infirmary':offers.length?nextName:'Select next sector'}</h2>
      <div id="route-resources">${inventoryStrip(game)}</div></header>
    <div class="route-context">${workshop?`<span>Next hold · Safety Interlock</span>`:''}${guardian}
      ${run.contract?`<span>${escapeHtml(contractFor(run.seed).name)} · ${run.contract.earned}/3 payouts</span>`:''}
    </div>
    ${firstJunction?guardianPayouts():''}
    ${contract?`<aside><strong>Optional contract · ${escapeHtml(contract.name)}</strong><p>${escapeHtml(contract.objective)} Each sector pays ${escapeHtml(contract.reward.toLowerCase())}.${contractIndex(run.seed)===0?` The last pays ${serviceCost('reroll',CONTRACT_ENDS[2])} CR instead.`:''}</p><button id="accept-contract" class="secondary">Accept contract</button></aside>`:''}
    ${branching?`<div class="branch-console">${deckMap(game,selected)}`:''}
    <div class="route-briefing-grid">
      ${options.map(({destination,detour,title,risk,reward:deal,vignette,augment,disabled,cost},index)=>{
        const condition=getShipCondition(game,destination.depth,detour==='salvage');
        const variant=getRoomOpening(game,destination.depth,detour==='salvage');
        const consequence=run.runStructure?junctionConsequence(destination.depth,detour==='salvage'):undefined;
        const direct = detour === 'direct';
        const salvage = detour === 'salvage';
        const legacyArt = destination.kind==='medical' ? 'medicine'
          : destination.kind==='armory' ? 'cache' : destination.kind==='boss' ? 'legacy-queen' : undefined;
        const routeArt = firstJunction && detour ? (salvage ? 'brood' : 'plate-breaker')
          : direct && game.node.depth===2 ? 'locker' : legacyArt ?? vignette;
        const showOpening = !routeArt || routeArt==='protected-passage';
        const opening = getRouteOpening(game, destination, salvage);
        const threat = showOpening && (run.runStructure || game.difficulty==='story' || run.version!==3)
          ? opening?.[0] : undefined;
        const changes:string[] = [];
        const repair = (amount:number) => gain(inventory.health,amount,100,'HP','Health full');
        const grenades = (count:number) => gain(inventory.grenades,count,6,count===1||inventory.grenades===5?'grenade':'grenades','Grenades full');
        if (firstJunction && deal) changes.push(deal);
        else if (depth===2 && direct) changes.push(repair(EARLY_LOCKER.health), grenades(EARLY_LOCKER.grenades));
        else if (depth===2 && salvage) changes.push(`+${EARLY_LOCKER.salvageCredits} CR · ${inventory.credits+EARLY_LOCKER.salvageCredits} total`);
        else if (depth===6 && salvage) changes.push(gain(inventory.armor,25,game.combat.snapshot.maxArmor,'armor','Armor full'),grenades(2));
        else if (workshop && direct && inventory.health < 100) changes.push(repair(fieldInfirmaryHealth));
        else if (augment && deal) changes.push(deal);
        else if (salvage && depth===14) changes.push('Extra Carrier escort · +160 CR on clear');
        else if (salvage && depth===17) changes.push('Extra relay defence · '+(deal?.endsWith('on clear') ? deal : 'Full Overdrive on clear'));
        else if (direct) changes.push(workshop?'Keep all your credits':'Keep your supplies');
        const balance = inventory.credits - (cost ?? 0);
        const blocked = workshop && salvage && !augment ? 'Requires an eligible augment' : `Need ${-balance} CR`;
        const depleted = inventory.health <= 60 && inventory.armor <= 10;
        const lineup = !workshop && !disabled && !branching && opening?.map(id=>id[0].toUpperCase()+id.slice(1)).join(' · ');
        const subtitle = variant ?? (cost ? 'Alternate approach' : risk) ?? ROOM_KIND_LABELS[destination.kind];
        const terms = condition ? `<small class="route-benefit">+ ${escapeHtml(condition.upside)}</small><small class="route-risk">− ${escapeHtml(condition.downside)}</small>` : '';
        const label = workshop ? (direct?'Medical bay':augment?'Augment upgrade':'Workshop') : undefined;
        return `<div class="route-choice${branching?' route-destination':''}"><button id="route-option-${index}" class="route-option" data-route="${destination.id}" aria-describedby="route-resources" ${disabled?'aria-disabled="true"':''} ${augment?`data-augment="${augment}"`:''} ${detour?`data-detour="${detour}"`:`data-inspected="${destination.id===selected}"`}>
          <span class="route-option-visual">${routeVignette(destination.templateId,routeArt,threat)}<kbd aria-hidden="true">${index+1}</kbd></span>
          <span class="route-option-copy">
            ${branching?`<span class="route-kind">${escapeHtml(playerFacingText(ROOM_REWARD_LABELS[destination.reward]))}</span>`:''}
            ${label?`<span class="route-kind">${icon(augment?boonIcon(MUTATION_CATALOG[augment]):direct?'health':'upgrade')}${label}<b>${cost?`${cost} CR`:'Free'}</b></span>`:''}
            <span class="route-title-row"><strong class="route-option-title">${escapeHtml(workshop && direct?(inventory.health>=100?'Direct passage':'Field repair'):title)}</strong>${cost&&!workshop?`<span class="route-option-price">${cost} CR</span>`:''}</span>
            ${disabled?`<span class="route-option-terms" data-route-term="risk">${blocked}</span>`:''}
            ${changes.map(change=>`<span class="route-option-terms" data-route-term="reward">${escapeHtml(change)}</span>`).join('')}
            ${workshop?`<span class="route-effect">${escapeHtml(augment?AUGMENT_UPGRADE_RULES[augment]??'':direct?(inventory.health>=100?'Health full · No repair needed':'Keep all your credits.'):'Upgrade an installed augment.')}</span>`:''}
          </span>
          <span class="route-approach">
            <span class="route-option-subtitle"><b>${branching?'Next stop':'Next fight'}</b> ${escapeHtml(subtitle)}</span>
            ${lineup?`<small class="${depleted?'route-risk':''}">${depleted?'Low suit · ':''}Opening wave · ${escapeHtml(lineup)}</small>`:''}
            ${terms}
            ${firstJunction&&risk?`<small class="route-later"><b>Sector ${GUARDIAN_ROUTE_DEPTH+1}</b> ${escapeHtml(risk)}</small>`:''}
            ${consequence&&!firstJunction?`<small>Later · ${escapeHtml(consequence)}</small>`:''}
          </span>
        </button></div>`;
      }).join('')}
    </div>
    ${branching?'</div>':''}
  </section>`;
}

/** One counted fact per capstone (singular, plural), worded for what its trigger counter really counts. */
const CAPSTONE_FACTS={
  icebreaker:['icy dash contact','icy dash contacts'],backdraft:['backdraft','backdrafts'],
  'return-stroke':['return bolt','return bolts'],'deck-vise':['vise closure','vise closures'],
  'frost-pocket':['cold landing','cold landings'],'flash-vent':['reload vent','reload vents'],
  'jumper-cable':['charge discharged','charges discharged'],'body-check':['body check','body checks'],
  'flashover':['flashover lit','flashovers lit'],
  'cold-circuit':['cold snap','cold snaps'],
  'avalanche':['avalanche sent','avalanches sent'],
  'live-fuse':['fire spread','fire spreads'],
  'comet-trail':['comet trail laid','comet trails laid'],
  'short-circuit':['collision burst','collision bursts'],
  'thermal-shock':['thermal shock set off','thermal shocks set off'],superconductor:['shock chained through chill','shocks chained through chill'],
  'brittle-impact':['chilled impact shattered','chilled impacts shattered'],'plasma-arc':['plasma burst ignited','plasma bursts ignited'],
  'meteor-slam':['burning slam erupted','burning slams erupted'],'ground-fault':['wall slam arced','wall slams arced'],
  'demolition-protocol':['charge planted','charges planted'],'zero-kelvin':['freeze wave released','freeze waves released'],
  firestorm:['fire pillar called','fire pillars called'],'storm-network':['shock chain','shock chains'],
} as const;

/** Snapshot readouts are for inspection only. Choosing a weapon here never swaps it. */
function pauseAmmo(magazine: number, reserve: number, unlimited: boolean) {
  const endless = unlimited || reserve === -1;
  return `<span class="suit-ammo"><b>${magazine}</b> loaded <b>${endless ? '<span aria-hidden="true">∞</span><span class="sr-only">Unlimited</span>' : reserve}</b> reserve</span>`;
}

function pauseEquipment(game: DepthGame, credit: (key:string)=>string) {
  const build = game.expedition.build, kit = kitOf(build), core = ownedWeaponCore(build);
  const {weapon, ammo, health, armor} = getWeaponInventory(game);
  const rig = getAbilities(game)?.rig;
  const form = evolutions(build).weapons[weapon];
  const rank = (key: string) => {
    const {tier, level} = rankOf(build, key);
    return `<small>${rarityPill(tier)} ${levelPips(level)}</small>`;
  };
  const abilities = ABILITY_SLOTS.map(slot => {
    const id = kit[slot], ability = id && ABILITY_CATALOG[id];
    const division = id && abilityDivision(id);
    const art = ability ? inspectionImage(undefined, ability.id) || abilityVignette(ability) : '';
    return `<article class="suit-ability" style="--division:${division ? DIVISIONS[division].color : 'var(--muted)'}">
      <div class="suit-study" aria-hidden="true">${art}</div>
      <div><header><kbd>${SLOT_KEYS[slot]}</kbd> ${SLOT_NAMES[slot]}</header>
        <strong>${ability?.name ?? 'Empty'}</strong>
        <span>${division ? DIVISIONS[division].short : id ? 'Built-in' : 'Find a Core'}${id ? credit(abilityKey(id)) : ''}</span>
        ${division && id ? rank(abilityKey(id)) : ''}
      </div>
    </article>`;
  }).join('');
  return `<div class="suit-equipment">
    <section class="suit-scan" aria-label="Suit status" style="--division:${rig ? DIVISIONS[rig].color : 'var(--muted)'}">
      ${marinePortrait(rig ?? 'breacher')}
      <strong>${rig ? DIVISIONS[rig].short : 'Salvage'} suit</strong>
      <div><span data-low="${health <= 25}">${icon('health')} HP <b>${Math.ceil(health)}</b></span><span>${icon('armor')} Armor <b>${Math.ceil(armor)}</b></span></div>
    </section>
    <div class="suit-abilities">${abilities}</div>
    <section class="suit-weapon" style="--division:${core ? DIVISIONS[boonMeta(core).division].color : 'var(--muted)'}">
      ${studioImage('weapon-'+weapon)}
      <header><kbd>LMB</kbd> ${form ? form.name + ' · Fitted' : 'Equipped'}</header>
      <strong>${WEAPONS[weapon].label}</strong>
      <div>${core ? MUTATION_CATALOG[core].name + credit('boon:'+core) + rank(core) : 'Standard rounds'}</div>
      ${pauseAmmo(ammo[weapon].magazine, ammo[weapon].reserve, !!getInfinite(game))}
    </section>
  </div>`;
}

function pauseDivision(id: keyof typeof DIVISIONS, count: number, owned: string) {
  const d = DIVISIONS[id], online = count >= RESONANCE_THRESHOLD;
  const steps = id === 'logistics' ? RESONANCE_THRESHOLD : reactionTarget(count);
  const progress = Array.from({length:steps}, (_, index) => `<i data-earned="${index < count}"></i>`).join('');
  const reaction = id === 'logistics' ? '' : `<details><summary>${reactionProgress(id,count)}</summary>
    <p>${count < 3 ? 'At 3 · ' : ''}${REACTIONS[id][1]}. ${count < 5 ? 'At 5 · ' : ''}${REACTIONS[id][2]}.</p></details>`;
  return `<section style="--division:${d.color}" data-online="${online}">
    <header><h3>${d.short}</h3><span>Resonance ${online ? 'online' : count+'/'+RESONANCE_THRESHOLD}</span></header>
    <div class="suit-progress" aria-hidden="true">${progress}</div>
    <p>${online ? '' : 'At '+RESONANCE_THRESHOLD+' · '}${escapeHtml(d.resonance)}</p>
    ${reaction}<ul>${owned}</ul>
  </section>`;
}

/** Equipped slots and owned ranks use the actual kit, including mixed Divisions. */
export function buildIcons(game: DepthGame, recap = false): string {
  const build=game.expedition.build, kit=kitOf(build), weapon=ownedWeaponCore(build);
  const shares=new Map(recap?[]:getDamageCredit(game,'run').map(row=>[row.key as string,Math.round(row.share*100)]));
  const restores=new Map(recap?[]:getSuitCredit(game,'run').map(row=>[row.key as string,row]));
  const credit=(key:string)=>{
    const share=shares.get(key), suit=share===undefined?restores.get(key):undefined;
    if(suit)return ` <span class="loadout-credit" title="${suit.amount} ${suit.kind} restored this run"><span aria-hidden="true">+${suit.amount}</span><span class="sr-only">${suit.amount} ${suit.kind} restored this run</span></span>`;
    return share===undefined?'':` <span class="loadout-credit" title="${share}% of this run's damage"><span aria-hidden="true">${share}%</span><span class="sr-only">${share}% of this run's damage</span></span>`;
  };
  const tile=(slot:keyof typeof SLOT_KEYS,name='',key='',art='',division?:keyof typeof DIVISIONS)=>{
    const rank=rankOf(build,key), d=division?DIVISIONS[division]:undefined;
    return `<article class="build-socket" data-empty="${!name}" style="--division:${d?.color??'#a6b8c5'}"><header><kbd>${SLOT_KEYS[slot]}</kbd> ${SLOT_NAMES[slot]}</header><div class="build-socket-art" aria-hidden="true">${art||icon('loadout')}</div><strong>${escapeHtml(name||(slot==='weapon'?'Standard rounds':'Empty'))}</strong>${name?`<small>${d?.short??'Built-in'}${credit(slot==='weapon'?`boon:${key}`:key)}</small>${d?`<div>${rarityPill(rank.tier)} ${levelPips(rank.level)}</div>`:''}`:''}</article>`;
  };
  const slots=recap ? [tile('weapon',weapon?MUTATION_CATALOG[weapon].name:'',weapon,weapon?icon(boonIcon(MUTATION_CATALOG[weapon])):'',weapon?boonMeta(weapon).division:undefined),...ABILITY_SLOTS.map(slot=>{
    const id=kit[slot], ability=id?ABILITY_CATALOG[id]:undefined;
    return id&&ability?tile(slot,ability.name,abilityKey(id),abilityVignette(ability)||icon(id),abilityDivision(id)):tile(slot);
  })].join('') : pauseEquipment(game, credit);
  const capstoneIds=[...CROSSLINK_IDS,...SINGULAR_IDS];
  const capstoneFact=(id:MutationId)=>{
    // What the capstone actually did this run, from the simulation's own trigger counters.
    const fired=game.combat.protocolTriggers[id as keyof typeof CAPSTONE_FACTS]??0;
    return fired?`${fired} ${CAPSTONE_FACTS[id as keyof typeof CAPSTONE_FACTS][fired===1?0:1]}`:recap?'Never fired this run':'Not fired yet';
  };
  // Every recipe is ranked by how far this build is from it, so the map answers "what is next" before "what exists":
  // the nearest ones are cards, the rest one line each that opens to its detail. A dash maneuver is a recipe like any other.
  const pairLine=(id:MutationId)=>{const meta=boonMeta(id);return `${DIVISIONS[meta.division].short}${meta.partner?` × ${DIVISIONS[meta.partner].short}`:' · Singular'}`;};
  // Eligibility is not a draw: a supply or medical stop deals no cards, so a ready recipe names the Cache that can hold it.
  // A Guardian Cache of the Singular's own Division always shows it (in whatever position the deal gives it); another Division's does not.
  const capital=(text:string)=>text[0].toUpperCase()+text.slice(1);
  const cacheFor=(id:MutationId)=>{const meta=boonMeta(id), name=DIVISIONS[meta.division].short;return meta.partner?`${withArticle(name)} or ${DIVISIONS[meta.partner].short} Cache can draw it`:`${withArticle(name)} Cache can draw it. ${capital(withArticle(name))} Guardian Cache always shows it, ahead of any Cross-link`;};
  const effectOf=(id:MutationId)=>`<span class="capstone-effect">${escapeHtml(playerFacingText(MUTATION_CATALOG[id].whatChanges??MUTATION_CATALOG[id].description))}</span>`;
  const needLabel=(need:string)=>need.startsWith('sector')?`Reach ${need}`:need[0].toUpperCase()+need.slice(1);
  const stationCards=build.stationCards??[];
  const stationRecipes=runLinks(game).map((link,index)=>{
    const rows=stationLinkChecklist(link.id,build,game.node.depth,build.stationCards??[],expeditionDealerEdition(game.expedition));
    const needs=rows.filter(row=>!row.met).map(row=>row.label);
    const picks=needs.filter(label=>!label.startsWith('Sector ')).length;
    const owned=!!build.stationCards?.includes(link.id), fired=game.combat.protocolTriggers[link.id]??0;
    const away=owned?fired?`Fired ${fired}`:'Not fired yet':picks?`${picks} pick${picks===1?'':'s'} away`:needs.length?`From sector ${link.minDepth+1}`:'Ready';
    const issuing=stationForLink(link), owner=stationSource(issuing);
    const other=link.sources.find(id=>id!==issuing)!;
    const partner=isStationId(other)?stationSource(other):DIVISIONS[other];
    const pair=`${owner.short} × ${partner.short}`;
    const detail=`<span class="capstone-effect">${escapeHtml(stationMove(link.id,build))}</span>${checklistRows([...rows])}${owned?'':`<span>${escapeHtml(recipeNext(link.id,build,game.node.depth,availableCaches(game,game.node.depth)===1?lastCacheHint(game,link.id):undefined,expeditionDealerEdition(game.expedition)))}</span>${pinRecipeButton(link.id,link.name,game.expedition.run.recipePin===link.id)}` }`;
    return {id:link.id,link,owner,partner,pair,detail,owned,needs,away,order:capstoneIds.length+index,fired,picks,blocked:false};
  });
  const recipes=[...capstoneIds.map((id,order)=>{
    const owned=build.mutations.includes(id), gap=capstoneShortfall(id,build,game.node.depth), needs=[...gap.needs,...gap.other,...(gap.blocked?[gap.blocked]:[])].map(needLabel);
    const fired=game.combat.protocolTriggers[id as keyof typeof CAPSTONE_FACTS]??0;
    const away=gap.blocked?'blocked':gap.picks?`${gap.approximate?'about ':''}${gap.picks} pick${gap.picks===1?'':'s'} away`:gap.other[0]?.startsWith('sector')?`from ${gap.other[0]}`:needs.length?'locked':'ready';
    // Picks weigh most: a sector arrives by playing on.
    return {id,owned,needs,away,order,fired,picks:gap.picks,blocked:!!gap.blocked};
  }),...stationRecipes];
  // A recipe no Cache can bring nearer is not "next", however few pieces it lacks.
  const nearest=recipes.filter(recipe=>!recipe.owned).sort((a,b)=>Number(a.blocked)-Number(b.blocked)||a.picks-b.picks||a.needs.length-b.needs.length||a.order-b.order);
  const mine=recipes.filter(recipe=>recipe.owned).sort((a,b)=>b.fired-a.fired||a.order-b.order);
  type Recipe=typeof recipes[number];
  const recipeCard=(recipe:Recipe)=>{
    if('link' in recipe)return `<article class="build-node" data-capstone="${recipe.id}" data-state="${recipe.owned?'owned':recipe.needs.length?'locked':'available'}" style="--division:${recipe.owner.color};--partner:${recipe.partner.color}"><b>${icon(recipe.id)}${recipe.link.name}</b><span>${recipe.pair} · ${recipe.away}</span>${recipe.detail}</article>`;
    const {id,owned,needs}=recipe, meta=boonMeta(id), d=DIVISIONS[meta.division], partner=meta.partner?DIVISIONS[meta.partner]:d;
    // Three rows at most, so every card in the row keeps the same height budget.
    const rows=needs.slice(0,3), extra=needs.slice(3);
    const checklist=(labels:string[])=>checklistRows(labels.map(label=>({label,met:false})));
    const unmet=extra.length?`${checklist(rows.slice(0,2))}<div class="capstone-more-row"><div class="capstone-third" title="${escapeHtml(rows[2])}">${checklist(rows.slice(2))}</div><details class="capstone-also capstone-more" data-open="up"><summary>and ${extra.length} more</summary><div>${checklist(needs.slice(2))}</div></details></div>`:checklist(rows);
    const cache=cacheFor(id);
    const body=owned?`<span class="capstone-fact">${capstoneFact(id)}</span>${effectOf(id)}`
      :effectOf(id)+(rows.length?unmet:checklistRows([{label:cache[0].toUpperCase()+cache.slice(1),met:true}]));
    return `<article class="build-node" data-capstone="${id}" data-state="${owned?'owned':needs.length?'locked':'available'}" style="--division:${d.color};--partner:${partner.color}"><b>${icon(id)}${escapeHtml(MUTATION_CATALOG[id].name)}</b><span>${pairLine(id)}${owned||needs.length?'':' · Ready'}</span>${body}</article>`;
  };
  const recipeLine=(recipe:Recipe)=>{
    if('link' in recipe)return `<details class="capstone-also" data-capstone="${recipe.id}" data-open="up" data-met="${!recipe.needs.length}" style="--division:${recipe.owner.color}"><summary><span aria-hidden="true">${recipe.needs.length?'○':'✓'}</span><b>${recipe.link.name}</b><span class="recipe-away"> · ${recipe.away}</span></summary><div><span>${recipe.pair}</span>${recipe.detail}</div></details>`;
    const {id,owned,needs}=recipe, meta=boonMeta(id), d=DIVISIONS[meta.division], met=owned||!needs.length;
    const tail=owned?capstoneFact(id).toLowerCase():recipe.away;
    const detail=`<span>${pairLine(id)}</span>${effectOf(id)}${owned?'':needs.length?`${checklistRows(needs.map(label=>({label,met:false})))}<span>Then ${cacheFor(id)}.</span>`:`<span>Ready: ${cacheFor(id)}.</span>`}`;
    return `<details class="capstone-also" data-capstone="${id}" data-open="up" data-met="${met}" style="--division:${d.color}"><summary><span aria-hidden="true">${met?'✓':'○'}</span><span class="sr-only">${owned?'Owned:':met?'Ready:':'Not yet:'} </span><b>${escapeHtml(MUTATION_CATALOG[id].name)}</b><span class="recipe-away"> · ${escapeHtml(tail)}</span></summary><div>${detail}</div></details>`;
  };
  // Two owned capstones keep a card; the other cards go to what the build can reach next.
  const cards=recap?mine:[...mine.slice(0,2),...nearest].slice(0,5), listed=recap?[]:[...mine,...nearest].filter(recipe=>!cards.includes(recipe));
  const nodes=cards.map(recipeCard).join('');
  const capstones=nodes?`<section class="build-capstones"><h3>Cross-links and Singulars${recap?'':' <small>nearest first</small>'}</h3><div>${nodes}</div>${listed.length?`<details class="recipe-catalog"><summary>All other recipes (${listed.length})</summary><div class="build-recipes">${listed.map(recipeLine).join('')}</div></details>`:''}</section>`:'';
  const current=evolutions(build);
  const combo=current.fusion?FUSIONS[current.fusion]:undefined;
  const summary=combo?`<p class="loadout-station-links"><b>${combo[0]}</b> · ${combo[1]}.</p>`:'';
  const columns=DIVISION_IDS.filter(id=>id==='logistics'||divisionCount(build,id)>0||build.mutations.some(boon=>boonMeta(boon).division===id)).map(id=>{
    const d=DIVISIONS[id], count=divisionCount(build,id), online=count>=RESONANCE_THRESHOLD;
    const owned=build.mutations.filter(boon=>boon!==weapon&&!capstoneIds.some(capstone=>capstone===boon)&&boonMeta(boon).division===id).map(boon=>{
      const m=MUTATION_CATALOG[boon], rank=rankOf(build,boon);
      return `<li title="${escapeHtml(fittedCardName(build,boon)+' · '+boonDescription(boon,build))}">${icon(boonIcon(m))}<span>${escapeHtml(fittedCardName(build,boon))}</span><small>${isLegend(boon)?'Legendary':isWeaponCard(boon)?'Weapon':rarityPill(rank.tier)+' '+levelPips(rank.level)}${credit(`boon:${boon}`)}</small></li>`;
    });
    if(!recap)return pauseDivision(id,count,owned.join(''));
    return `<section style="--division:${d.color}"><h3>${d.short}</h3><b>${online?'Resonance online':`Resonance ${count}/${RESONANCE_THRESHOLD}`}</b>${online?`<p>${escapeHtml(d.resonance)}</p>`:''}${id==='logistics'?'':`<p><b>${reactionProgress(id,count)}</b> — ${count<3?'At 3 · ':''}${REACTIONS[id][1]}. ${count<5?'At 5 · ':''}${REACTIONS[id][2]}.</p>`}<ul>${owned.join('')}</ul></section>`;
  }).join('');
  const station=Object.values(STATIONS).map(({tool,name,color})=>{
    const card=stationCard(tool);
    return stationCards.includes(tool)&&card?.kind==='station-tool'
      ? `<section class="build-capstones loadout-station" style="--division:${color}"><h3>${icon('loadout')} ${name}</h3><p><b>${card.definition.name}</b> · ${isPayableStationCard(tool)?card.definition.action:'Cannot fire in this version.'}</p></section>`:'';
  }).join('');
  if (recap) return `<div class="division-loadout"><div class="build-sockets">${slots}</div>${capstones}${summary}<div class="build-divisions">${columns}</div>${station}</div>`;
  const fusion = combo ? `<div class="suit-fusion"><span>${current.leaders.map(id => `<b style="color:${DIVISIONS[id].color}">${DIVISIONS[id].short}</b>`).join(' × ')}</span>
      <strong>Dash fusion · ${combo[0]}</strong> ${combo[1]}.</div>` : '';
  const ownedLinks=stationRecipes.filter(recipe=>recipe.owned).map(recipe=>recipe.link.name);
  const pinned=stationRecipes.find(recipe=>recipe.id===game.expedition.run.recipePin);
  const preview=pinned??nearest[0];
  const previewName=preview&&('link' in preview?preview.link.name:MUTATION_CATALOG[preview.id].name);
  let previewState=preview?.away;
  if(preview&&'link' in preview&&!preview.owned){
    const missing=preview.needs[0];
    if(!missing)previewState=pinned?'Ready':'Ready, pin it';
    else if(!missing.startsWith('Sector '))previewState=`Needs ${missing.replace(/^Needs /i,'')}`;
  }
  const mapSummary=previewName&&previewState?`${pinned?'Pinned · ':''}${previewName} · ${previewState}`:'Explore Cross-links and Singulars';
  const silent=dormantCards(build);
  const heldLinks=(ownedLinks.length?`<p class="loadout-station-links"><b>Station links</b> · ${ownedLinks.map(escapeHtml).join(' · ')}</p>`:'')+
    (silent.length?`<p class="loadout-station-links"><b>Cannot fire in this version</b> · ${silent.map(escapeHtml).join(' · ')}</p>`:'');
  return `<div class="division-loadout">
    ${slots}${fusion}${build.mutations.includes('mirror-self')&&!canEcho(build)?'<p>Mirror Self · Needs a damaging ability</p>':''}<div class="build-divisions">${columns}</div>
    ${outfitRecap(game.expedition.run.outfit)}${station}${heldLinks}
    ${recipePursuit(game,build,game.node.depth)}
    ${capstones ? `<details class="loadout-recipes"><summary>Recipe map · ${escapeHtml(mapSummary)}</summary>${capstones}</details>` : ''}
  </div>`;
}

function pauseWeapons(game: DepthGame): string {
  const {weapon, ammo, behavior} = getWeaponInventory(game);
  const build = game.combat.build, kit = evolutions(build), infinite = !!getInfinite(game);
  const guidance = build.autoEvolutions ? 'Match two perks in one Division. Highest count wins. Ties favour the first listed.' :
    'Take a weapon card from a Cache. One form per weapon for the run.';
  const branches = (id: WeaponId) => Object.entries(FORMS[id]).map(([owner, [name, rule]]) => {
    const active = kit.weapons[id]?.name === name;
    const division = owner as CoreDivisionId;
    const eligible = name === 'Gravity' && expeditionDealerEdition(game.expedition) >= RARE_GRAVITY_EDITION ? 'Eligible · Very rare' : 'Eligible';
    const state = build.autoEvolutions ? (active ? 'Fitted · ' : '') + kit.counts[division] :
      active ? 'Fitted' : kit.weapons[id] ? 'Locked' : ownsCore(build, division) ? eligible : 'Needs Core';
    return `<li style="--division:${DIVISIONS[division].color}" data-fitted="${active}">
      <header><b>${name}</b> ${DIVISIONS[division].short}<span>${state}</span></header>
      ${rule}</li>`;
  }).join('');
  const ids = Object.keys(WEAPON_JOBS) as WeaponId[];
  return `<section class="pause-weapons">
    <div class="pause-weapon-picker" role="group" aria-label="Inspect weapons">${ids.map((id, index) =>
      `<button type="button" id="inspect-weapon-${id}" data-weapon="${id}" aria-controls="pause-weapon-${id}" aria-pressed="${id === weapon}">
        ${studioImage('weapon-'+id)}<span><kbd>${index + 1}</kbd> ${id === weapon ? 'Equipped' : kit.weapons[id]?.name ?? 'Base'}<strong>${WEAPONS[id].label}</strong></span>
      </button>`
    ).join('')}</div>
    ${ids.map(id => `<article class="pause-weapon-detail" id="pause-weapon-${id}" ${id === weapon ? '' : 'hidden'}>
      <section class="suit-armament">
        <header>${WEAPON_JOBS[id]}${id === weapon ? '<span>Equipped</span>' : ''}</header>
        <h3>${WEAPONS[id].label}</h3>
        <div>${studioImage('weapon-'+id, 'pause-weapon-art')}</div>
        ${pauseAmmo(ammo[id].magazine, ammo[id].reserve, infinite)}
        <p>${behavior[id]}</p>
        ${game.expedition.run.outfit?.weapon === id ? `<p><b>${SPECIALIZATIONS[id].name} · Equipped</b> ${SPECIALIZATIONS[id].description}</p>` : ''}
      </section>
      <section class="suit-forms"><h4>Weapon evolutions</h4><p>${guidance}</p><ul>${branches(id)}</ul></section>
    </article>`).join('')}
  </section>`;
}

export function buildRecap(game: DepthGame): string {
  return `<div class="build-recap">${buildIcons(game,true)}</div>`;
}

export type {PauseTab} from './pause';
export {bindThreatPages} from './pausedThreats';
export function pauseScreen(game: DepthGame, renderer: DepthRenderer, active: PauseTab, settings: string, graphicsLost: boolean): string {
  const infinite = getInfinite(game);
  const panel = active==='resume'?pauseMission(game):active==='loadout'?buildIcons(game):active==='weapons'?pauseWeapons(game):active==='threats'?pausedThreats(game,renderer):active==='settings'?settings:(infinite?pauseAssists(infinite):game.campaign?'<p class="story-controls">Meridian &nbsp; <kbd>X</kbd> Interact · <kbd>Enter</kbd> Next line · <kbd>C</kbd> Skip dialogue · <kbd>J</kbd> Review</p>':'')+controlsScreen(!!game.campaign);
  return pauseFrame(game,active,panel,graphicsLost);
}

/** Destruction is only ever dispatched from the visible, explicit consent button. */
export function destroyScreen(): string {
  return `<section class="panel result-panel destroy-panel sector-console screen-enter">${icon('warning','destroy-emblem')}${tag('MANUAL CONTROL / OVERLOAD NOT ARMED')}<h2>Destroy the Ship?</h2><p class="panel-intro">New Earth received the warning. The patrol arrives three days too late. With the helm severed, Meridian will land the boarders in town. Overload kills you and all 4,111 sleeping passengers.</p>${ROOM_STORY_ROUTE.slice(10,12).map(room=>`<details class="incident"><summary>${escapeHtml(room.name)}</summary>${escapeHtml(room.story??'')}</details>`).join('')}<div class="destroy-divider"></div><button id="destroy-ship" class="primary">Destroy ship</button><button id="menu" class="secondary destroy-alternative">Not yet · return to title</button></section>`;
}

function resultsRunRecord(game: DepthGame) {
  const run=game.expedition.run, header=runHeader(run);
  if(!header)return '';
  const decisions=Object.entries(run.junctions??{}).map(([key,choice])=>{
    const depth=Number(key);
    const names:Readonly<Record<number,string>>={3:'Early salvage',7:'Field requisition',11:'Field workshop'};
    if(depth===3&&run.guardianRoute){
      const route=GUARDIAN_ROUTES[run.guardianRoute];
      return `<li>${route.name} · Coolant Plant · ${route.fight}</li>`;
    }
    const name=choice==='salvage'?names[depth]:depth===fieldWorkshopDepth+1?'Field infirmary':depth===3?'Emergency supply locker':depth===18?'Protected passage':'Stay on mission';
    return `<li>Sector ${depth+1} · ${escapeHtml(name)} · ${escapeHtml(getRoomOpening(game,depth,choice==='salvage')??'')}</li>`;
  });
  const contract=run.contract;
  return `<section class="run-record" aria-label="Expedition record"><h3>${escapeHtml(header)}</h3>
    ${decisions.length?`<ul>${decisions.join('')}</ul>`:''}
    ${contract?`<p>${escapeHtml(contractFor(run.seed).name)} · ${contract.earned}/3 payouts earned</p>`:''}
  </section>`;
}

/** One plan for the next run: a capstone the player has never held comes first, then the one this build came nearest to, with what it still needed. */
function goalPlan(game:DepthGame, record:FieldRecord, prefer?:CoreDivisionId) {
  const {build}=game.expedition, list=(items:string[])=>items.length>1?`${items.slice(0,-1).join(', ')} and ${items.at(-1)}`:items[0];
  const candidates=FIELD_CAPSTONES.filter(id=>!build.mutations.includes(id)).map((id,order)=>{
    const shortfall=capstoneShortfall(id,build,game.node.depth);
    return {id,order,...shortfall,total:shortfall.picks+shortfall.other.length,found:Object.hasOwn(record.capstones,id)||record.taken.includes(id)};
  }).sort((a,b)=>Number(a.found)-Number(b.found)||a.total-b.total||a.order-b.order);
  // A short run has nothing within reach: it still gets one step, the first requirement of the nearest capstone.
  // A liaison recruited by this run steers the plan to a capstone it serves, when one is within reach.
  const near=candidates.filter(item=>item.total<=3), goal=near.find(item=>prefer!==undefined&&(item.source===prefer||boonMeta(item.id).partner===prefer))??near[0]??candidates[0];
  if(!goal)return undefined;
  const boon=MUTATION_CATALOG[goal.id], division=DIVISIONS[goal.source], partner=DIVISIONS[boonMeta(goal.id).partner??goal.source];
  // Every requirement met and still not owned: it was never drawn. A Guardian Cache shows one eligible capstone of its own Division, its Singular before a Cross-link.
  const plan=!near.length?`First step toward ${boon.name}: ${[...goal.needs,...goal.other][0]}`:goal.total?`${boon.name} needed ${list([...goal.needs,...goal.other])}`:partner===division?`${boon.name} was ready: ${withArticle(division.short)} Cache can draw it, and ${withArticle(division.short)} Guardian Cache always shows it`:`${boon.name} was ready: ${withArticle(division.short)} or ${partner.short} Cache can draw it. A Guardian Cache of either Division always shows one ready capstone, its Singular before a Cross-link`;
  // Prefer a missing Division, then a partner. A legacy preset restarts without a liaison.
  const progress=liaisonProgress(record), unlocked=(ids:readonly CoreDivisionId[])=>[...ids].sort((a,b)=>Number(b===prefer)-Number(a===prefer)).find(id=>progress[id].unlocked);
  const pair=[...new Set([goal.source,boonMeta(goal.id).partner??goal.source])].filter((id):id is CoreDivisionId=>CORE_DIVISION_IDS.some(core=>core===id));
  const liaison=game.expedition.build.rig?undefined:unlocked(goal.short)??unlocked(pair);
  const guidance=(goal.short.length?` Take ${DIVISIONS[goal.short[0]].short} cards early.`:'')
    +(liaison?` After your starting pick, your liaison makes ${DIVISIONS[liaison].short} Caches more likely until Resonance.`:'');
  return {liaison,html:`<div class="next-goal" style="--division-a:${division.color};--division-b:${partner.color}"><small>Next expedition${goal.found?'':' · undiscovered'}</small><b>${escapeHtml(plan)}</b><span>${escapeHtml(playerFacingText(boon.whatChanges??boon.description)+guidance+(boonMeta(goal.id).partner==='logistics'&&logisticsCardCount(game.expedition.build)<LOGISTICS_LINK_THRESHOLD?' Take a Logistics card when one is offered.':''))}</span></div>`};
}
const nextGoal=(game:DepthGame, record:FieldRecord, prefer?:CoreDivisionId)=>goalPlan(game,record,prefer)?.html??'';
function hasUnfinishedPin(game:DepthGame):boolean {
  const {run,build}=game.expedition;
  return !!run.recipePin&&!build.stationCards?.includes(run.recipePin);
}
/** The liaison the debrief's goal names, when the restart should switch to it. The button label and the Mission Profile it opens both read this, so they cannot differ. */
export function debriefLiaison(game:DepthGame, record?:FieldRecord, change?:ReturnType<typeof recordRunEnd>):CoreDivisionId|undefined {
  if(!record||hasUnfinishedPin(game)||game.expedition.build.rig||game.status!=='dead'&&game.status!=='complete')return undefined;
  const liaison=goalPlan(game,record,change?.newLiaisons[0])?.liaison;
  return liaison&&liaison!==game.expedition.run.liaison?liaison:undefined;
}
function fieldRecordRecap(game:DepthGame, record:FieldRecord, change?:ReturnType<typeof recordRunEnd>, withGoal=true):string {
  const discoveries=change?[...change.newCapstones.map(id=>MUTATION_CATALOG[id].name),...change.newAbilities.map(id=>ABILITY_CATALOG[id as keyof typeof ABILITY_CATALOG].name),...change.newBoons.map(id=>stationCard(id)?.definition.name??MUTATION_CATALOG[id as keyof typeof MUTATION_CATALOG].name)]:[];
  const progress=liaisonProgress(record), closest=CORE_DIVISION_IDS.filter(id=>!progress[id].unlocked).sort((a,b)=>progress[b].count-progress[a].count)[0];
  const lines=[
    ...(change?.newLiaisons.length?change.newLiaisons.map(id=>`New liaison · ${DIVISIONS[id].name}. Choose it to find more ${DIVISIONS[id].short} Caches after your starting pick.`):closest?[`${DIVISIONS[closest].name} liaison: ${progress[closest].count} / ${LIAISON_THRESHOLD} cards taken`]:[]),
    ...(change?.bestSector?[`New best · Sector ${record.bestSector}`]:[]),
    ...(change?.capstoneRecords.map(id=>{const count=record.capstones[id]!.best;return `${MUTATION_CATALOG[id].name} · ${count} ${CAPSTONE_FACTS[id][count===1?0:1]} · new record`;})??[]),
    ...discoveries.map(name=>`New · ${name} discovered`),
  ];
  return `<section class="field-record" aria-label="Field record">${withGoal?nextGoal(game,record,change?.newLiaisons[0]):''}<div class="field-record-head"><b>Field record</b><span>${fieldRecordTotals(record)}</span></div>${lines.length?`<ul>${lines.slice(0,4).map(line=>`<li>${escapeHtml(line)}</li>`).join('')}</ul>`:''}${lines.length>4?`<details class="field-record-more"><summary>${lines.length-4} more</summary><ul>${lines.slice(4).map(line=>`<li>${escapeHtml(line)}</li>`).join('')}</ul></details>`:''}</section>`;
}

function defeatLoadout(game: DepthGame, credit: ReturnType<typeof getDamageCredit>, damage: number) {
  const build = game.expedition.build, kit = kitOf(build);
  const {weapon} = getWeaponInventory(game);
  const item = (slot: keyof typeof SLOT_NAMES, glyph: string, name: string, color = 'var(--paper)') =>
    `<div><dt>${SLOT_NAMES[slot]}</dt><dd style="--division:${color}">${icon(glyph)}${escapeHtml(name)}</dd></div>`;
  const abilities = ABILITY_SLOTS.map(slot => {
    const id = kit[slot];
    if (!id) return '';
    const division = abilityDivision(id);
    const level = rankOf(build, abilityKey(id)).level;
    const name = ABILITY_CATALOG[id].name + (level > 1 ? ` · Lv ${level}` : '');
    return item(slot, id, name, division && DIVISIONS[division].color);
  }).join('');
  const boons = build.mutations.length;
  // Old checkpoints can lack attribution for part of the run. Never promote a
  // partial tally, an anonymous fallback bucket or a tie to a single winner.
  const [first, second] = credit;
  const attributed = credit.reduce((sum, row) => sum + row.amount, 0);
  const top = first && damage > 0 && Math.abs(attributed - damage) < .01
    && first.amount > (second?.amount ?? 0) && (first.key === 'weapon' || first.key.includes(':'));
  const tally = top
    ? `<span class="defeat-label">Top damage · ${escapeHtml(formatDamage(first.amount))}</span><strong>${escapeHtml(first.name)}</strong><b>${Math.round(first.share * 100)}%</b>`
    : `<span class="defeat-label">Damage dealt</span><b>${escapeHtml(formatDamage(damage))}</b>`;
  return `<section class="defeat-build" aria-label="Final build">
    <h3 class="defeat-label">Final build${boons ? ` · ${boons} ${boons === 1 ? 'boon' : 'boons'}` : ''}</h3>
    <dl>${item('weapon', weapon, WEAPONS[weapon].label)}${abilities}</dl>
    <div class="defeat-credit">${tally}</div>
  </section>`;
}

export function resultsScreen(game: DepthGame, fieldRecord?:FieldRecord, fieldChange?:ReturnType<typeof recordRunEnd>, stationOfferState:'unknown'|'unseen'|'shown'='unknown', shownStationLinks:ReadonlySet<StationLinkId>=new Set(), headquarters='', playback=''): string {
  const stationCards=game.expedition.build.stationCards??[];
  const stationLines=runLinks(game).map(link=>{
    const missing=stationLinkChecklist(link.id,game.expedition.build,game.node.depth,game.expedition.build.stationCards??[],expeditionDealerEdition(game.expedition)).filter(row=>!row.met);
    const held=stationCards.includes(link.id), fired=game.combat.protocolTriggers[link.id]??0;
    const issuing=stationForLink(link), stationName=STATIONS[issuing].name;
    const other=link.sources.find(source=>source!==issuing)!;
    const partner=isStationId(other)?STATIONS[other].name:DIVISIONS[other].short;
    const state=shownStationLinks.has(link.id)?'shown':stationOfferState;
    const last = getClosingLessons(game).some(lesson=>lesson.id===link.id) ? undefined : game.protocolOutcome(link.id);
    const move = lastStationMove(game,link.id,game.expedition.build);
    const line=held?fired?`Fired ${fired} time${fired===1?'':'s'}${last?` · ${last} · ${move}`:''}`:`Held but never used. ${stationMove(link.id,game.expedition.build)}`:missing.length?`Missing part: ${missing.map(row=>row.label).join(', ')}`:state==='shown'?'Offered this session but not taken.':state==='unseen'?`Ready but not offered. A ${stationName} Cache naming ${link.name} guarantees it.${isStationId(other)?' A named '+partner+' Cache can also guarantee it.':' A '+partner+' Cache can draw it.'}`:`Ready for a ${stationName} or ${partner} Cache.`;
    return {held,html:`<p data-station-debrief="${link.id}"><b>${link.name}</b> · ${escapeHtml(line)}</p>`};
  });
  const stationDebrief=stationLines.map(line=>line.html).join('');
  const dormantDebrief=dormantCards(game.expedition.build).map(name=>`<p data-station-debrief="dormant"><b>${escapeHtml(name)}</b> · Earned in an earlier version. It cannot fire in this one.</p>`).join('');
  const padDebrief=dormantDebrief+(stationCards.includes('return-pad')?`<p data-station-debrief="return-pad"><b>Return Pad</b> · ${escapeHtml(returnPadRole(game))} · Dash away, then walk back onto the pad.</p>`:'')+
    (stationCards.includes('survey-post')?`<p data-station-debrief="survey-post"><b>Survey Post</b> · Place a Power to set a post. It hits the first foe that comes close and shoves it away from you.</p>`:'');
  const complete=game.status==='complete', stats=getRunStats(game);
  const format = (value: number) => escapeHtml(formatDamage(value));
  const elapsedSeconds=Math.floor(Object.values(stats.roomTimeMs).reduce((sum,ms)=>sum+ms,0)/1000);
  const time=`${Math.floor(elapsedSeconds/60)}:${String(elapsedSeconds%60).padStart(2,'0')}`;
  const uses=ABILITY_SLOTS.reduce((sum,slot)=>sum+stats.abilityUses[slot],0);
  const damage=Object.values(stats.damageDealt).reduce((sum,value)=>sum+value,0);
  const runCredit=getDamageCredit(game,'run'), credit=runCredit.slice(0,8), leader=credit[0];
  const suit=getSuitCredit(game,'run').slice(0,3);
  // A new card whose first payoff came as the run ended is named here, since the fight never showed it.
  const closingLessons=getClosingLessons(game);
  const closingLine=closingLessons.length?`<div class="record-first-payment" role="status">${lessonChips(closingLessons)}</div>`:'';
  const unread=unreadCards(game).filter(name=>!closingLessons.some(lesson=>lesson.cardName===name)), unreadLine=unread.length?`<p class="damage-credit-suit damage-credit-unread">First worked as the run ended: ${unread.map(name=>escapeHtml(name)).join(' · ')}</p>`:'';
  const suitLine=suit.length?`<p class="damage-credit-suit">Restored by your cards: ${suit.map(row=>`${escapeHtml(row.name)} ${format(row.amount)} ${row.kind}`).join(' · ')}</p>`:'';
  const outfit=game.expedition.run.outfit;
  const receipts=[
    stats.weldArmor!==undefined?`Field weld · ${format(stats.weldArmor)} armor restored`:'',
    stats.grenadesPressed!==undefined||stats.grenadesCapped!==undefined?`Grenade press · ${stats.grenadesPressed??0} delivered, ${stats.grenadesCapped??0} capped`:'',
    outfit?.ranks.pulse?`Second pulse · ${stats.rescueSector?'used in S'+stats.rescueSector:outfit.pulseSpent?'used':'unused'}`:'',
  ].filter(Boolean);
  const outfitLine=receipts.length?`<p class="damage-credit-suit">${receipts.join(' · ')}</p>`:'';
  const triggers:Record<string,readonly string[]>={
    'reaction:ice-age':REACTIONS.cryo,'reaction:fire-whirl':REACTIONS.pyro,
    'reaction:hive-mind':REACTIONS.arc,'reaction:stampede':REACTIONS.breacher,
    ...Object.fromEntries(Object.entries(FUSIONS).map(([key,value])=>['fusion:'+key,value])),
  };
  const breakdown=credit.filter(row=>row.key==='weapon'||row.key==='boon').slice(0,2).map(row=>{
    const entries=Object.entries(stats.pooledHits??{}).filter(([key])=>key.includes(':')===(row.key==='boon')).sort((a,b)=>b[1]-a[1]);
    if(!entries.length)return '';
    const rest=row.amount-entries.reduce((sum,[,n])=>sum+n,0);
    const lines=entries.map(([key,n])=>{
      const [name,rule]=triggers[key]??(key==='grenade'?['Grenade','Blast']: [WEAPONS[key as keyof typeof WEAPONS].label,'Weapon hits']);
      return `<p><b>${escapeHtml(name)} · ${format(n)}</b> · ${escapeHtml(rule)}</p>`;
    });
    if(rest>=0.5)lines.push(`<p>Unattributed · ${format(rest)}</p>`);
    return `<details class="damage-credit-suit"><summary>${escapeHtml(row.name)} · Sources</summary>${lines.join('')}</details>`;
  }).join('');
  const creditList=outfitLine||leader||suit.length||unread.length?`<section class="damage-credit"><h3>What did the work</h3>${leader?'<p class="damage-credit-suit">Weapons include grenades. Effects triggered by shots count toward the card or status that dealt the damage.</p>':''}${leader?`<ol>${credit.map(row=>`<li><span>${escapeHtml(row.name)}</span><span class="damage-credit-track" aria-hidden="true"><i style="width:${100*row.amount/leader.amount}%;background:${row.tint??(row.division?DIVISIONS[row.division].color:'var(--muted)')}"></i></span><span>${format(row.amount)} · ${Math.round(row.share*100)}%</span></li>`).join('')}</ol>`:''}${breakdown}${suitLine}${outfitLine}${unreadLine}</section>`:'';

  const cell=(id:string,value:string,label:string,detail='')=>`<div data-stat="${id}"><b>${value}</b><span>${label}</span>${detail?`<small class="stat-detail">${detail}</small>`:''}</div>`;
  // Mission Profile is the default next step. A quick start redrafts the kit unless the run used a preset.
  const legacyRig=!!game.expedition.build.rig;
  const recruited=legacyRig?undefined:debriefLiaison(game,fieldRecord,fieldChange);
  const earlyLoss=!complete&&game.difficulty==='standard'&&game.node.depth<6&&fieldRecord&&fieldRecord.runs>=2&&fieldRecord.bestSector<=6;
  const profile=earlyLoss?'Choose difficulty':recruited?`New expedition · ${DIVISIONS[recruited].short} liaison`:'New expedition';
  const replay=game.campaign && !complete ? `<button id="skip-seen" class="quiet" aria-pressed="${skipSeen}">Skip seen dialogue · ${skipSeen?'On':'Off'}</button>` : '';
  const shortcut=complete?'':`<button id="retry-rig" class="secondary">${legacyRig?'Retry preset':'Quick start'}</button>`;
  const aside=debriefRecipe(game,shownStationLinks);
  const actions=`<div class="result-actions"><button id="start" class="primary">${profile} ${arrow()}</button>${shortcut}${replay}<button id="menu" class="quiet">Return to title</button>${complete?'':aside?.face??''}</div>`;
  const goalFirst=!complete&&fieldRecord&&!game.expedition.run.recipePin?`<div class="field-record field-record-goal">${nextGoal(game,fieldRecord,fieldChange?.newLiaisons[0])}</div>`:'';
  const report = complete ? undefined : incomingDamageReport(game, stats);
  const dialogue=game.campaign?pauseRoomRecords(game, playback):'';
  const folded=`${report?.details??''}${dialogue}${aside?.fold??''}${goalFirst}${fieldRecord?fieldRecordRecap(game,fieldRecord,fieldChange,complete):''}${resultsRunRecord(game)}${padDebrief}${stationDebrief}`;
  const milestone = !game.storyRoom || game.node.depth < 10 ? '' :
    game.campaign?.authorized || game.node.templateId === 'overload-floor'
      ? 'Both keys turned. The relays fell before overload locked.'
      : 'New Earth received the warning. Meridian is still on course.';
  const heading = report ? `<div class="defeat-summary">
    <header class="defeat-scene">
      ${roomBackdrop(game.node.templateId)}${marinePortrait(getAbilities(game)?.rig??'breacher','defeat-marine')}
      <div class="defeat-location">
        <span class="defeat-label">Sector ${serial(game.node.depth+1)} / ${escapeHtml(ROOM_TEMPLATES[game.node.templateId].name)}</span>
        <h2>Expedition Lost</h2>${milestone ? `<span class="defeat-label">${milestone}</span>` : ''}
      </div>
      <dl class="defeat-stats">
        <div><dt>Sectors cleared</dt><dd>${game.expedition.run.completedNodeIds.length}</dd></div>
        <div><dt>Eliminations</dt><dd>${format(stats.kills.total)}</dd></div>
        <div><dt>Combat time</dt><dd>${time}</dd></div>
      </dl>
      ${report.summary}
    </header>
    ${defeatLoadout(game, runCredit, damage)}
  </div>` : completionEnding(game);
  return `<section class="panel result-panel debrief-panel cf-ending screen-enter" data-outcome="${complete?'complete':'dead'}">${heading}${closingLine}${headquarters}${actions}${complete?aside?.face??'':''}<details class="result-details"><summary aria-keyshortcuts="I">${CARD_ICONS.more}<span class="damage-credit-summary">Details</span><kbd>I</kbd></summary>${folded}${creditList}${buildRecap(game)}<div class="result-stats hero-stats">${cell('rooms',`${game.expedition.run.completedNodeIds.length}<small>/${total(game)}</small>`,'SECTORS CLEARED')}${cell('kills',format(stats.kills.total),'HOSTILES ELIMINATED')}${cell('time',time,'COMBAT TIME')}${cell('damage',format(damage),'DAMAGE DEALT')}</div><div class="debrief-telemetry"><section class="damage-summary"><div class="telemetry-heading">${tag('DAMAGE COMPOSITION')}<span>${format(damage)} TOTAL</span></div><div class="damage-source-bar" role="img" aria-label="${Object.entries(stats.damageDealt).map(([source,value])=>`${source} ${format(value)}`).join(', ')}">${Object.entries(stats.damageDealt).filter(([,value])=>value>0).map(([source,value])=>`<i data-damage-source="${source}" style="flex:${value/damage};min-width:3%"></i>`).join('')}</div><div class="damage-source-legend">${Object.entries(stats.damageDealt).map(([source,value])=>cell(source,format(value),source.toUpperCase())).join('')}</div></section><details class="combat-ledger"><summary>Combat and economy details</summary><div class="secondary-stat-groups"><section><h3>Combat</h3><div class="result-secondary">${cell('accuracy',stats.shotsFired?`${Math.round(stats.shotsHit/stats.shotsFired*100)}%`:'—','ACCURACY')}${cell('shots',format(stats.shotsFired),'SHOTS FIRED',`${format(stats.shotsHit)} confirmed hits`)}${cell('taken',format(stats.damageTaken),'DAMAGE TAKEN',stats.selfBlastDamage?`${format(stats.selfBlastDamage)} from your own blast`:'')}${cell('multi-kill',format(stats.highestMultiKill),'BEST MULTI-KILL')}</div></section><section><h3>Abilities &amp; economy</h3><div class="result-secondary">${cell('uses',format(uses),'ABILITY USES',ABILITY_SLOTS.map(slot=>`${ABILITY_KEYS[slot]} ${stats.abilityUses[slot]}`).join(' · '))}${cell('overdrives',format(stats.overdrivesUsed),'OVERDRIVES')}${cell('credits',format(stats.creditsEarned),'CREDITS EARNED')}${cell('boons',String(game.expedition.build.mutations.length),'BOONS')}</div></section></div></details></div></details></section>`;
}

/** Recovery templates keep system messaging consistent when the bootstrap needs them. */
