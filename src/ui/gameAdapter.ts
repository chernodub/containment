import {MORTAR_RADIUS, QUILL_ANGLES, QUILL_RADIUS, QUILL_SPEED} from '../game/enemies/speciesTactics';
import {statValue} from '../game/roguelike/boonStats';
import {isWeaponCard, WEAPON_BOONS} from '../game/roguelike/weaponCards';
import {generateRun} from '../game/roguelike/run';
import {legacyRoomEnvironment} from '../game/roguelike/storyRooms';
import type {ClosingLesson} from '../game/roguelike/checkpoints';
export type {ClosingLesson} from '../game/roguelike/checkpoints';
import { STATIONS, stationForLink, stationCard } from '../game/roguelike/stations';
import {handlingOf as getCardHandling, handlingName, isHandlingId, projectHandlingStats} from '../game/roguelike/handlingVariants';
import {boonStat} from '../game/roguelike/boonStats';
import type {BuildState} from '../game/roguelike/types';
export {getCardHandling};
import {completeExpeditionRoom,expeditionRewardOffers,expeditionRewardSource,expeditionBroodPiece} from '../game/roguelike/expedition';
import {lockoutModuleAvailable} from '../game/roguelike/cacheDraft';
import type {HazardKind} from '../game/roguelike/types';
import {DRAFT_TUNING} from '../game/roguelike/cacheDraft';
import {abilityDivision, boonMeta, kitOf} from '../game/roguelike/divisions';
import {orderRoom} from '../game/roguelike/orderJunctions';
import {storyBeats} from '../game/waves/authoredEncounters';
import {dialogueId, upcomingDialogue} from '../game/campaign/dialogue';
import {hudObstructs} from './hud/layout';
import {createEncounterPlan} from '../game/waves/EncounterDirector';
import type {RunNode} from '../game/roguelike/types';
import type {AlertCue} from '../game/audio/alertCues';
import type {EnemySnapshot} from '../game/enemies/EnemySystem';
import {BOSS_BODIES} from '../game/enemies/bossDefinitions';
import {PLASMA_RETAINED_DAMAGE,ROCKET_ARM_DISTANCE} from '../game/combat/catalog';
import {deployableContact, planPowerPlacements} from '../game/abilities/AbilitySystem';
import type {DepthGame} from '../DepthGame';
export {startingInfiniteSector as previewInfiniteArena} from '../game/infinite/arena';
export {readInfiniteSeedBest as getInfiniteSeedBest} from '../game/infinite/InfiniteRun';
import type {InfiniteSnapshot, InfiniteAssists} from '../game/infinite/types';
import type {DepthRenderer} from '../render/DepthRenderer';
import {MUTATION_CATALOG} from '../game/roguelike/mutationCatalog';
import type {MutationId} from '../game/roguelike/types';
import type {AbilityId, AbilitiesSnapshot, AbilitySlot, RigId} from '../game/abilities/contract';
import {GRAPHICS_PRESETS, resolveGraphicsOptions, type GraphicsOptions} from '../render/graphicsOptions';
import type {DamageCardKey, RunStatsSnapshot} from '../game/abilities/RunStats';
import type {GraphicsTier} from '../render/FrameBudget';
import {chargeReach, ENEMY_ATTACK_SHAPES} from '../game/enemies/attackShapes';
import type {ElitePowerId} from '../game/enemies/elitePowers';
import {canTraverseExpedition} from '../game/world/expeditionGeometry';
import {hasClearExpeditionShot} from '../game/world/expeditionGeometry';
import {aimPointer} from '../aimPointer';
import {ABILITY_CATALOG} from '../game/abilities/catalog';
import type {PlacementPreviewState, PlacementPreviewPoint, PlacementAbility} from '../render/abilities/PlacementPreview';
import type {ScreenBox} from './hud/weaponInput';
const weaponNames = {pistol:'Pistol', rifle:'Rifle', shotgun:'Shotgun', plasma:'Plasma', rocket:'Launcher'};
export function fittedCardName(build: BuildState, id: MutationId): string {
  const name = MUTATION_CATALOG[id].name;
  if (isWeaponCard(id)) return name+' '+weaponNames[WEAPON_BOONS[id].weapon];
  if (!isHandlingId(id)) return name;
  const form = getCardHandling(build, id);
  return form ? `${name} · ${handlingName(id, form)}` : name;
}

const hazardPercent=(ratio:number)=>Math.round(ratio*100);
export function hazardCost(kind:import('../game/roguelike/types').HazardKind,personal=false,lock?:import('../game/abilities/contract').AbilityId|null){
 const {incomingDamage,rechargeRate,enemyHealth,enemySpeed,weaponDamage,lockMs}=DRAFT_TUNING.hazard;
 switch(kind){
  case 'hits':return `Enemies hit ${hazardPercent(incomingDamage-1)}% harder`;
  case 'jam':return `${personal?'Your abilities':'Abilities'} recharge ${hazardPercent(1-rechargeRate)}% slower`;
  case 'lockout':return lock?personal?`Your ${ABILITY_CATALOG[lock].name} (${ABILITY_CATALOG[lock].slot==='tactical'?'Q':'F'}) is locked for the first ${Math.round(lockMs/1000)} seconds`:`${ABILITY_CATALOG[lock].name} locked`:'Ability locked';
  case 'swift':return `Enemies move ${hazardPercent(enemySpeed-1)}% faster`;
  case 'misfire':return personal?`Your weapon deals ${hazardPercent(1-weaponDamage)}% less damage`:`weapon damage ${hazardPercent(1-weaponDamage)}% lower`;
  case 'brood':return `Enemies have ${hazardPercent(enemyHealth-1)}% more health`;
 }
}
export function hazardReward(kind:HazardKind,piece?:string,forecast=false){
 const {swiftHeal,misfireCredits}=DRAFT_TUNING.hazard;
 switch(kind){
  case 'hits':return 'Every card with a rarity arrives one tier higher';
  case 'jam':return 'Pick two cards from the Cache';
  case 'brood':return `The Cache holds a missing piece of your build${piece?` · ${piece}`:''}`;
  case 'lockout':return 'A free Module level after your pick'+(forecast?', or one rarity higher if nothing can level':'');
  case 'swift':return `The Cache restores ${swiftHeal} health, then armor`;
  case 'misfire':return `The Cache pays ${misfireCredits} credits`;
 }
}
const roomWagerLabels=new WeakMap<DepthGame['expedition'],string>();
function roomWagerReward(game:DepthGame){
 const expedition=game.expedition;
 const cached=roomWagerLabels.get(expedition);
 if(cached!==undefined)return cached;
 let reward=game.activeHazardReward!;
 if(reward==='brood'||reward==='lockout'){
  // Project the first Cache without paying or changing the live room.
  const projected=completeExpeditionRoom(expedition,expedition.resources);
  const source=expeditionRewardSource(projected);
  if(reward==='brood'&&(!source||!expeditionBroodPiece(projected,source,undefined,true)))reward='hits';
  if(reward==='lockout'&&!lockoutModuleAvailable(projected.build,expeditionRewardOffers(projected)))reward='hits';
 }
 const text=hazardReward(reward);
 roomWagerLabels.set(expedition,text);
 return text;
}
export const getAbilityRechargeRate=(game:DepthGame)=>game.activeHazard==='jam'?DRAFT_TUNING.hazard.rechargeRate:1;
export function getHazardCostLabel(game:DepthGame) {
 if (game.status!=='playing'||game.inScene||!game.activeHazard) return '';
 if (game.activeHazard==='jam') return `Ability recharge −${hazardPercent(1-DRAFT_TUNING.hazard.rechargeRate)}%`;
 if (game.activeHazard!=='lockout') return hazardCost(game.activeHazard);
 const ability=game.hazardLockAbility,left=game.hazardLockRemainingMs;
 return ability?`${ABILITY_CATALOG[ability].name} ${left>0?`locked · ${Math.ceil(left/1000)} s`:'unlocked'}`:'Ability locked';
}
export {roomWagerReward};
export {getShopProjection} from './shopProjection';

type NextRenderer = DepthRenderer & {
  graphicsOptions?: GraphicsOptions;
  setGraphicsOptions?: (options: Partial<GraphicsOptions>) => void;
  worldToScreen?: (x: number, y: number, height?: number) => {x: number; y: number};
  setHudInsets?: (insets: HudInsets) => void;
  actorScreenBounds?: (id: number, x: number, y: number, radius: number, out: ScreenBox) => boolean;
};

export function setHudCoachedTarget(renderer: DepthRenderer, id: number | null): void {
  renderer.hudCoachedTargetId = id;
}

export type HudInsets = Readonly<{top: number; right: number; bottom: number; left: number}>;
const hudInsets = new WeakMap<DepthRenderer, HudInsets>();

/** CSS-pixel edge occupancy, independent of DPR/render scale. Legacy renderers safely ignore it. */
export function setHudInsets(renderer: DepthRenderer, value: HudInsets): void {
  const hook = (renderer as NextRenderer).setHudInsets;
  if (typeof hook !== 'function') return;
  const top = Number.isFinite(value.top) ? Math.max(0, value.top) : 0;
  const right = Number.isFinite(value.right) ? Math.max(0, value.right) : 0;
  const bottom = Number.isFinite(value.bottom) ? Math.max(0, value.bottom) : 0;
  const left = Number.isFinite(value.left) ? Math.max(0, value.left) : 0;
  const previous = hudInsets.get(renderer);
  if (previous?.top === top && previous.right === right && previous.bottom === bottom && previous.left === left) return;
  const next = {top, right, bottom, left};
  hudInsets.set(renderer, next);
  hook.call(renderer, next);
}

/** The crest and a banked number share space with an animated health rail. */
export function actorHeaderTop(renderer:DepthRenderer,id:number,bounds:ScreenBox){
  return Math.min(bounds.top,renderer.actorBarTop(id)??Infinity);
}

/** Optional live body projection; legacy/missing models retain the caller's radius fallback. */
export function projectActorBounds(renderer: DepthRenderer, id: number, x: number, y: number, radius: number, out: ScreenBox): boolean {
  const hook = (renderer as NextRenderer).actorScreenBounds;
  return typeof hook === 'function' && hook.call(renderer, id, x, y, radius, out);
}

type HostileWarningVisitor = (x: number, y: number, radius: number, endX: number, endY: number) => void;
const warningTo = {x:0,y:0};
/** Read native pending attacks every frame: slow time, cancellation and death stay authoritative. */
export function visitHostileWarnings(game: DepthGame, visit: HostileWarningVisitor): void {
  for (const enemy of game.enemies.snapshot.enemies) {
    if (enemy.health <= 0) continue;
    if (enemy.pod && (enemy.podRemainingMs ?? 0) > 0) {
      visit(enemy.x, enemy.y, enemy.radius, enemy.x, enemy.y);
      continue;
    }
    if ((enemy.broodRemainingMs ?? 0) > 0) {
      visit(enemy.x, enemy.y, BOSS_BODIES.matron.hatchRingMax, enemy.x, enemy.y);
      continue;
    }
    if (enemy.windupMs <= 0 || !enemy.pendingAttack) continue;
    if (enemy.pendingAttack === 'spit') {
      if (enemy.type === 'quillback') {
        const axis = Math.atan2(enemy.lockY-enemy.y, enemy.lockX-enemy.x);
        const length = QUILL_SPEED * ENEMY_ATTACK_SHAPES.spitterProjectileLife;
        for (const offset of QUILL_ANGLES) {
          warningTo.x = enemy.x + length * Math.cos(axis + offset);
          warningTo.y = enemy.y + length * Math.sin(axis + offset);
          const {point} = game.clipHostileLane(enemy, warningTo, QUILL_RADIUS);
          visit(enemy.x, enemy.y, QUILL_RADIUS, point.x, point.y);
        }
      } else {
        const radius = enemy.type === 'mortar' ? MORTAR_RADIUS : ENEMY_ATTACK_SHAPES.spitterProjectileRadius;
        visit(enemy.lockX, enemy.lockY, radius, enemy.lockX, enemy.lockY);
      }
      continue;
    }
    const angle = Math.atan2(enemy.lockY, enemy.lockX), dx = Math.cos(angle), dy = Math.sin(angle);
    const maximum = enemy.chargeWarningLength ?? chargeReach(enemy.type);
    warningTo.x = enemy.x + dx*maximum;
    warningTo.y = enemy.y + dy*maximum;
    const {point} = game.clipHostileLane(enemy, warningTo, enemy.radius, true, enemy.id);
    visit(enemy.x, enemy.y, enemy.radius, point.x, point.y);
  }
  for (const p of game.pools) if (p.mortarOwner && p.warning > 0) visit(p.x, p.y, p.radius, p.x, p.y);
  const boss = game.boss.snapshot, warning = boss.pendingTelegraph;
  if (boss.active && warning && warning.delayRemainingMs > 0) visit(warning.targetX, warning.targetY, warning.radius, warning.targetX, warning.targetY);
}

export type UiFixture = Readonly<{
  phase?: string;
  abilities?: AbilitiesSnapshot | null;
  stats?: RunStatsSnapshot;
  preferences?: Readonly<{combatText?: boolean; combatTextDensity?: 'full' | 'reduced'; radar?: boolean; largeHudText?: boolean; hints?: boolean; masteryHints?: boolean}>;
}>;
const fixtures = new WeakMap<DepthGame, UiFixture>();
const graphics = new WeakMap<DepthRenderer, GraphicsOptions>();

/** The opt-in debug module is the only production caller that injects fixtures. */
export function setUiFixture(game: DepthGame, fixture: UiFixture | null): void {
  if (fixture) fixtures.set(game, fixture);
  else fixtures.delete(game);
}

/** Title always remains reachable, even when an abandoned run awaits a Cache pick. */
export function getUiPhase(game: DepthGame): string {
  return fixtures.get(game)?.phase ?? (game.status === 'menu' ? 'menu' : String(game.expedition.run.phase));
}

export const isInfiniteGame = (game: DepthGame) => game.status !== 'menu' && !!game.node.arena;
export const getCampaign = (game: DepthGame) => game.campaign;
/** Meridian settles at destruction. Its closing shots still run under playing or paused. */
export const isExpeditionWon = (game: DepthGame) => game.status === 'complete' || getCampaign(game)?.destroyed === true;
export const getInfinite = (game: DepthGame): InfiniteSnapshot | undefined => game.infinite;
export const getInfiniteBest = (game: DepthGame): number => game.infiniteBest;
export const startInfinite = (game: DepthGame, rig: RigId, seed: number, assists: InfiniteAssists) => game.startInfinite(rig, seed, assists);
export const setInfiniteAssists = (game: DepthGame, assists: InfiniteAssists) => game.setInfiniteAssists(assists);
export const autoCasting = (game: DepthGame) => !!game.infiniteAssists?.autoCast;
export function survivalTime(seconds: number): string {
  const total = Math.floor(seconds);
  return `${String(Math.floor(total / 60)).padStart(2,'0')}:${String(total % 60).padStart(2,'0')}`;
}

/** Read the authoritative runtime, with explicit debug-only snapshot injection. */
export function getAbilities(game: DepthGame): AbilitiesSnapshot | null {
  const fixture = fixtures.get(game);
  if (fixture && 'abilities' in fixture) return fixture.abilities ?? null;
  return game.abilities.snapshot;
}

/** Dispatch through the same public action surface as desktop input. */
export function chooseRig(game: DepthGame, id: RigId): boolean {
  return game.chooseRig(id);
}

/** Dispatch only public simulation actions. */
export function useAbility(game: DepthGame, slot: AbilitySlot): boolean {
  return game.useAbility(slot);
}

/** Optional renderer preview: presentation only, never a placement or hit decision. */
export function showInvalidAbilityPlacement(renderer: DepthRenderer, abilityId: string | null, x?: number, y?: number): void {
  const hook = (renderer as DepthRenderer & {setInvalidAbilityPlacement?: (id: string | null, x?: number, y?: number) => void}).setInvalidAbilityPlacement;
  if (typeof hook !== 'function') return;
  if (abilityId !== null && (!Number.isFinite(x) || !Number.isFinite(y))) return;
  hook.call(renderer, abilityId, x, y);
}

/** Optional ability presentation surface; scene fallback keeps older renderer orchestration compatible. */
export function setPlacementPreview(renderer: DepthRenderer, value: PlacementPreviewState | null): void {
  if (value && (!Number.isFinite(value.x)||!Number.isFinite(value.y)||!Number.isFinite(value.angle)||!placementAbilities.has(value.ability))) return;
  const direct = renderer as unknown as {setPlacementPreview?: (value: PlacementPreviewState | null) => void};
  if (typeof direct.setPlacementPreview === 'function') {direct.setPlacementPreview(value); return;}
  const scene = renderer.scene?.userData;
  if (typeof scene?.setPlacementPreview === 'function') {scene.setPlacementPreview(value); return;}
  // Legacy optional preview hooks still receive denied placements and clearing.
  if (!value || !value.valid) showInvalidAbilityPlacement(renderer,value?.ability ?? null,value?.x,value?.y);
}

export type UiPlacementPreview = PlacementPreviewState & {points: PlacementPreviewPoint[]; pointCount: number};
const placementAbilities=new Set<string>(['glacier','napalm-charge','tesla-pylon','bulwark']);
/** Allocate the bounded UI scratch once; snapshots and gameplay are never mutated. */
export function createPlacementPreview(): UiPlacementPreview {
  return {ability:'glacier',x:0,y:0,angle:0,valid:false,points:Array.from({length:3},()=>({x:0,y:0,valid:false,radius:0,length:undefined})),pointCount:1};
}

/** Read the same native range clamp, wall orientation and augment offsets as the power slot. */
export function readPlacementPreview(game: DepthGame, aim: {x:number;y:number} | null, out: UiPlacementPreview): boolean {
  const snapshot=getAbilities(game),slot=snapshot?.slots?.power;
  if (game.status!=='playing'||game.inScene||!slot||slot.id===game.hazardLock||!placementAbilities.has(slot.id)) return false;
  // Native road spans run along the aim axis.
  const road=slot.id==='glacier'&&game.combat.hasMutation('ice-road');
  out.viseAngle=undefined;
  if (aim&&(!Number.isFinite(aim.x)||!Number.isFinite(aim.y))) return false;
  const d=ABILITY_CATALOG[slot.id],p=game.player,angle=p.angle;
  if (!Number.isFinite(p.x)||!Number.isFinite(p.y)||!Number.isFinite(angle)) return false;
  const planned=planPowerPlacements(
    slot.id,
    p,
    angle,
    aim,
    {
      iceRoad:game.combat.hasMutation('ice-road'),
      twinGlacier:game.combat.hasMutation('twin-glacier'),
      twinPylon:game.combat.hasMutation('twin-pylon'),
      napalmTriplet:game.combat.hasMutation('napalm-triplet'),
    },
    (from,to,radius)=>canTraverseExpedition(game.geometry,from,to,radius),
  );
  out.ability=slot.id as PlacementAbility;out.angle=road?angle-Math.PI/2:angle;
  if(planned.length>0) {
    out.x=planned[0].x;out.y=planned[0].y;
    out.pointCount=Math.min(out.points.length,planned.length);
    for(let i=0;i<out.pointCount;i++) {
      const src=planned[i],point=out.points[i];
      point.x=src.x;point.y=src.y;point.valid=true;
      point.radius=slot.id==='tesla-pylon'?(src.bodyRadius??18):(src.radius??(d.shape.kind==='circle'?d.shape.radius:0));
      point.length=src.start&&src.end?Math.hypot(src.end.x-src.start.x,src.end.y-src.start.y):src.length;
      point.width=road?statValue('ice-road','width',1):undefined;
    }
    const recalling=slot.id==='glacier'&&snapshot?.deployables.some(d=>d.kind==='ice-wall');
    out.viseAngle=slot.ready&&!recalling?game.deckVisePreview(planned[0])?.angle:undefined;

    out.valid=true;out.reason=undefined;
    return true;
  }
  out.x=p.x;out.y=p.y;out.pointCount=1;
  out.points[0].x=p.x;out.points[0].y=p.y;out.points[0].valid=false;
  out.points[0].width=undefined;
  out.points[0].length=d.shape.kind==='wall'?d.shape.length:undefined;
  out.points[0].radius=slot.id==='tesla-pylon'?18:d.shape.kind==='circle'?d.shape.radius:0;
  out.valid=false;out.reason='Need clear ground';
  return true;
}

/** Reuse native torso picking so preview and the next physical F press share an aim. */
export function placementPointer(renderer: DepthRenderer, game: DepthGame, x:number, y:number): {x:number;y:number}|null {
  if(typeof renderer.pointer!=='function') return null;
  const point=aimPointer(renderer,game,x,y);
  return point&&Number.isFinite(point.x)&&Number.isFinite(point.y)?point:null;
}

export function getHeadquartersReturn(game:DepthGame) {
  const {run}=game.expedition, infinite=getInfinite(game);
  const won=isExpeditionWon(game);
  const completed=infinite?[]:generateRun(run.seed,run.version,run.roomOrder).nodes.filter(node=>run.completedNodeIds.includes(node.id)||won&&node.id===run.currentNodeId);
  const stats=getRunStats(game);
  const guardians=infinite?[]:[...(stats.guardians??[])];
  // A passive kill alone is not participation. Run stats survive checkpoint restores.
  const fought=stats.kills.total>0&&(stats.damageDealt.weapon>0||stats.shotsFired>0||Object.values(stats.abilityUses).some(n=>n>0));
  return {kills:stats.kills.byFamily,fought,guardians,clears:completed.length,story:!infinite&&run.version===3,
    won,level:infinite?.level};
}

/** Nested, immutable simulation statistics drive the debrief. */
export function getRunStats(game: DepthGame): RunStatsSnapshot {
  return fixtures.get(game)?.stats ?? game.stats;
}

/** Presentation fixture overrides stay separate from persisted player preferences. */
export function getUiPreferences<T extends Readonly<{combatText?: boolean; combatTextDensity?: 'full' | 'reduced'; radar?: boolean; largeHudText?: boolean; hints?: boolean; masteryHints?: boolean}>>(game: DepthGame, defaults: T): Readonly<{combatText?: boolean; combatTextDensity?: 'full' | 'reduced'; radar?: boolean; largeHudText?: boolean; hints?: boolean; masteryHints?: boolean}> {
  return fixtures.get(game)?.preferences ?? defaults;
}

/** The live renderer owns effective options; facades retain the same validated contract. */
export function getGraphicsOptions(renderer: DepthRenderer): GraphicsOptions {
  return (renderer as NextRenderer).graphicsOptions ?? graphics.get(renderer) ?? GRAPHICS_PRESETS[renderer.qualityTier];
}

/** Persisted options reach the renderer through its public presentation surface. */
export function setGraphicsOptions(renderer: DepthRenderer, patch: Partial<GraphicsOptions>): void {
  const options = resolveGraphicsOptions(getGraphicsOptions(renderer), patch);
  graphics.set(renderer, options);
  (renderer as NextRenderer).setGraphicsOptions?.(options);
}

/** A tier always starts with its preset, then individual overrides may be applied. */
export function setGraphicsTier(renderer: DepthRenderer, tier: GraphicsTier): void {
  renderer.setQuality(tier);
  graphics.set(renderer, GRAPHICS_PRESETS[tier]);
  // The live setQuality already applies its preset, including GPU target resizing.
  if ((renderer as NextRenderer).graphicsOptions !== GRAPHICS_PRESETS[tier]) (renderer as NextRenderer).setGraphicsOptions?.(GRAPHICS_PRESETS[tier]);
}

export type ScreenPoint = {x: number; y: number; visible: boolean};
const footprintCorners = [[-1, 1], [1, 1], [1, -1], [-1, -1]] as const;

/** Fill four pooled floor intersections from the public camera, with no DOM measurement. */
export function getCameraFootprint(renderer: DepthRenderer, out: {x: number; y: number}[]): boolean {
  if (out.length < 4) return false;
  const camera = renderer.camera;
  const inverse = camera?.projectionMatrixInverse?.elements;
  const world = camera?.matrixWorld?.elements;
  if (!inverse || !world) {
    // Test/legacy render facades may expose only the existing public floor ray helper.
    if (typeof renderer.pointer !== 'function') return false;
    const width = renderer.canvas.clientWidth, height = renderer.canvas.clientHeight;
    for (let i = 0; i < 4; i++) {
      const corner = footprintCorners[i];
      const point = renderer.pointer((corner[0] + 1) * width / 2, (1 - corner[1]) * height / 2);
      if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return false;
      out[i].x = point.x; out[i].y = point.y;
    }
    return true;
  }
  for (let i = 0; i < 4; i++) {
    const [x, y] = footprintCorners[i];
    let nearX = 0, nearY = 0, nearZ = 0, farX = 0, farY = 0, farZ = 0;
    for (let plane = 0; plane < 2; plane++) {
      const z = plane ? 1 : -1;
      const w = inverse[3] * x + inverse[7] * y + inverse[11] * z + inverse[15];
      const vx = (inverse[0] * x + inverse[4] * y + inverse[8] * z + inverse[12]) / w;
      const vy = (inverse[1] * x + inverse[5] * y + inverse[9] * z + inverse[13]) / w;
      const vz = (inverse[2] * x + inverse[6] * y + inverse[10] * z + inverse[14]) / w;
      const wx = world[0] * vx + world[4] * vy + world[8] * vz + world[12];
      const wy = world[1] * vx + world[5] * vy + world[9] * vz + world[13];
      const wz = world[2] * vx + world[6] * vy + world[10] * vz + world[14];
      if (plane) {farX = wx; farY = wy; farZ = wz;}
      else {nearX = wx; nearY = wy; nearZ = wz;}
    }
    const t = -nearY / (farY - nearY);
    if (!Number.isFinite(t) || t < 0 || t > 1) return false;
    const floorX = (nearX + (farX - nearX) * t) * 32;
    const floorY = (nearZ + (farZ - nearZ) * t) * 32;
    if (!Number.isFinite(floorX) || !Number.isFinite(floorY)) return false;
    out[i].x = floorX; out[i].y = floorY;
  }
  return true;
}

/** Read prepared CSS dimensions; legacy facades retain their live canvas contract. */
export function getViewportWidth(renderer: DepthRenderer): number {return renderer.viewportWidth ?? renderer.canvas.clientWidth;}
export function getViewportHeight(renderer: DepthRenderer): number {return renderer.viewportHeight ?? renderer.canvas.clientHeight;}

/** Project using the public camera matrices; accepts an output object for pooled UI. `visible` keeps `inset` pixels clear of every edge. */
export function projectWorld(renderer: DepthRenderer, x: number, y: number, out: ScreenPoint, height = .8, inset = 32): ScreenPoint {
  const next = renderer as NextRenderer;
  const width = getViewportWidth(renderer), viewportHeight = getViewportHeight(renderer);
  const v = renderer.camera?.matrixWorldInverse?.elements;
  const p = renderer.camera?.projectionMatrix?.elements;
  let inFrustum = true;
  if ((!v || !p) && typeof next.worldToScreen === 'function') {
    const point = next.worldToScreen(x, y, height);
    out.x = point.x; out.y = point.y;
  } else {
    // Existing renderer uses 32 simulation units per world unit, Y-up.
    if (!v || !p) {out.x = out.y = NaN; out.visible = false; return out;}
    const wx = x / 32, wz = y / 32;
    const vx = v[0] * wx + v[4] * height + v[8] * wz + v[12];
    const vy = v[1] * wx + v[5] * height + v[9] * wz + v[13];
    const vz = v[2] * wx + v[6] * height + v[10] * wz + v[14];
    const vw = v[3] * wx + v[7] * height + v[11] * wz + v[15];
    const cw = p[3] * vx + p[7] * vy + p[11] * vz + p[15] * vw;
    const cz = p[2] * vx + p[6] * vy + p[10] * vz + p[14] * vw;
    inFrustum = cw > 0 && cz >= -cw && cz <= cw;
    // Behind the eye, signed division mirrors the bearing. Keep the direction
    // for edge indicators while depth prevents combat labels appearing there.
    const divisor = Math.max(Math.abs(cw), 1e-6);
    const nx = (p[0] * vx + p[4] * vy + p[8] * vz + p[12] * vw) / divisor;
    const ny = (p[1] * vx + p[5] * vy + p[9] * vz + p[13] * vw) / divisor;
    out.x = (nx + 1) * width / 2;
    out.y = (1 - ny) * viewportHeight / 2;
  }
  out.visible = inFrustum && Number.isFinite(out.x) && Number.isFinite(out.y) && out.x > inset && out.y > inset && out.x < width - inset && out.y < viewportHeight - inset;
  return out;
}

// Optional G1/S2 implementations remain structurally detected at the boundary.
import type {GameEffect} from '../DepthGame';
import type {GameAudioDirector, UiCue} from '../game/audio/contract';

type LegacyAudio = {
  playUI(): void;
  playConfirmedHit(armor: boolean): void;
  playPistol(): void; playRifle(): void; playShotgun(): void; playPlasma(): void; playRocket(): void;
  playBodyImpact(): void; playExplosion(): void; playPickup(): void;
  playElemental(kind: 'freeze' | 'shatter' | 'reactor'): void;
  setMusicIntensity(value: number): void;
};

const DIRECTOR_METHODS = ['handleEffect', 'playUi', 'setEnvironment', 'setCombatState'] as const;
const WEAPON_AUDIO_METHODS = {pistol: 'playPistol', rifle: 'playRifle', shotgun: 'playShotgun', plasma: 'playPlasma', rocket: 'playRocket'} as const;

/** A complete director owns all simulation sound; a partial landing keeps today's fallback. */
export function hasAudioDirector(audio: object): audio is GameAudioDirector {
  const candidate = audio as Partial<GameAudioDirector>;
  return DIRECTOR_METHODS.every(key => typeof candidate[key] === 'function');
}

const plateBrokenAudioIds = new WeakMap<object, Set<number>>();
function getPlateBrokenIds(audio: object): Set<number> {
  let set = plateBrokenAudioIds.get(audio);
  if (!set) {
    set = new Set<number>();
    plateBrokenAudioIds.set(audio, set);
  }
  return set;
}

/** Never double-play the director and the legacy synthesis path. */
export function forwardAudioEffect(audio: LegacyAudio, effect: GameEffect, listener: {x: number; y: number}): void {
  if (hasAudioDirector(audio)) {
    // Track immediate frame-0 armor-break contacts so syncAudioDirector does not double-fire alert-armor-break.
    if (effect.type === 'hit' && effect.plateBroken && effect.targetId !== undefined) {
      getPlateBrokenIds(audio).add(effect.targetId);
    }
    // Ordinary strikes omit the rank that special powers and deaths carry.
    // Use the room's existing snapshot, falling back only for a new arrival.
    // Keep the visual warning's weight independent of the audio treatment.
    if ((effect.type === 'enemy-warning' || effect.type === 'enemy-attack') && effect.id !== undefined && effect.id >= 0) {
      const state = audioLifecycles.get(audio);
      if (state && state.revision === state.game.roomRevision) {
        const source = state.room?.enemies.get(effect.id) ?? state.game.enemies.getSnapshot(effect.id);
        if (source?.elite || source?.champion) {
          effect = {...effect, elite: effect.elite || source.elite, guardian: source.champion ?? effect.guardian};
        }
      }
    }
    audio.handleEffect(effect, listener);
    return;
  }
  if (effect.contact) audio.playConfirmedHit(effect.contact !== 'damage');
  if (effect.type === 'shot') {
    audio[WEAPON_AUDIO_METHODS[effect.weapon ?? 'pistol']]();
  } else if (effect.type === 'corpse' || effect.type === 'wall-slam') audio.playBodyImpact();
  else if (effect.type === 'explosion') audio.playExplosion();
  else if (effect.type === 'pickup') audio.playPickup();
  else if (effect.type === 'boon' && effect.boon === 'shatter') audio.playElemental('shatter');
  else if (effect.type === 'boon' && effect.boon === 'overload') audio.playElemental('reactor');
}

const audioGestures = new WeakSet<object>();
type UiAudio = Pick<LegacyAudio, 'playUI'> & {unlock?: () => Promise<boolean>};

/** Unlock on the first real interface gesture, then keep subsequent cues synchronous. */
export function playUiCue(audio: UiAudio, cue: UiCue): void {
  if (hasAudioDirector(audio)) {
    if (cue !== 'hover' && audio.unlock && !audioGestures.has(audio)) {
      audioGestures.add(audio);
      void audio.unlock().then(ok => {
        if (ok) audio.playUi(cue);
        else audioGestures.delete(audio);
      });
    } else audio.playUi(cue);
  } else if (!['hover', 'room-enter', 'low-health', 'ability-ready'].includes(cue)) audio.playUI?.();
}

/** The director owns runtime/lifecycle accents even when visual beats are disabled. */
export function playPresentationCue(audio: UiAudio, cue: UiCue): void {
  if (hasAudioDirector(audio) && ['room-enter', 'room-clear', 'death', 'victory', 'boss-intro', 'overdrive-ready'].includes(cue)) return;
  playUiCue(audio, cue);
}

type AudioRoomEdges = {
  condition?: string; beat?: number; ventWarning?: boolean; ventLive?: boolean;
  conduit?: boolean; slick?: boolean; sealed?: boolean; canceled?: number;
  enemies: Map<number, EnemySnapshot>;
};

type AudioLifecycle = {
  room?: AudioRoomEdges;
  spareEnemies?: Map<number, EnemySnapshot>;
  game: DepthGame; revision: number; inRoom: boolean; status: string; checkpoint: string; boss: boolean;
};
const audioLifecycles = new WeakMap<object, AudioLifecycle>();
const capstoneCues = new WeakSet<DepthGame>();
export const requestCapstoneCue = (game: DepthGame) => {capstoneCues.add(game);};
type AudioLifecycleOptions = Readonly<{paused?: boolean; loading?: boolean}>;

/** Keep the transport alive across room loads and supply the current cinematic listener. */
export function syncAudioDirector(audio: LegacyAudio, game: DepthGame, options: AudioLifecycleOptions = {}): void {
  // Keep the music and menu tails alive through room preparation. Defer
  // encounter, reward and checkpoint edges until the room is ready.
  const suspended = options.paused ?? (game.status === 'paused');
  const paused = suspended || !!options.loading;
  const scene=getCampaign(game);
  // Give the glass and the first caption a short establishing beat. Use the
  // scene clock so a slow first paint can't leave PURSER talking over the
  // launch menu. Skipping straight to the strike cancels this entrance.
  const wakeLead = scene?.beat === 'sealed' ? .22 : 0;
  const waking = !!scene && scene.seconds < wakeLead;
  const silentEnding=!!scene && isExpeditionWon(game);
  const playing = game.status === 'playing' && !options.loading && !silentEnding;
  if (playing && !paused && capstoneCues.delete(game)) playPresentationCue(audio, 'capstone-reveal');
  const boss = game.boss.snapshot;
  const intensity = playing ? Math.min(1, game.enemies.activeCount / 12 + (boss.active ? .3 : 0)) : 0;
  if (!hasAudioDirector(audio)) { audio.setMusicIntensity(intensity); return; }
  let lifecycle = audioLifecycles.get(audio);
  if (!lifecycle || lifecycle.game !== game) {
    lifecycle = {game, revision: -1, inRoom: false, status: '', checkpoint: '', boss: false};
    audioLifecycles.set(audio, lifecycle);
  }
  const transport = audio as GameAudioDirector & {
    pauseMusic?: () => void; resumeMusic?: () => void;
    playAlert?: (cue: AlertCue, pan?: number, distance?: number) => void;
    syncWarnings?: (enemies: ReadonlyMap<number, EnemySnapshot>) => void;
    setBossPhase?: (phase: typeof boss.phase) => void;
  };
  // Preserve an already announced boss through user pause; defer its first edge until audible.
  const bossPresent = paused
    ? lifecycle.revision === game.roomRevision && lifecycle.boss && (playing || game.status === 'paused') && boss.active
    : playing && boss.active;
  const abilities = game.abilities.snapshot;
  const maximum = game.combat.mutationResources().maxHealth;
  const scoreScene = playing ? 'combat' : game.status === 'menu' ? 'menu' : game.status === 'dead' ? 'dead' : 'intermission';
  const survival = getInfinite(game);
  const sector = game.infiniteTiles?.[4];
  audio.setCombatState({scoreScene, intensity, boss: bossPresent, overdrive: playing && abilities.overdrive.active,
    preparing: options.loading, roomId: sector?.template.id ?? game.node.templateId,
    roomListener: scene?.current?.shot ?? game.player, sectorOrigin: sector,
    campaignBeat: scene && game.status === 'complete' ? 'aftermath' : scene?.beat,
    infiniteWave: survival?.wave, infinitePressure: survival?.pressure,
    activeAbilities: playing && !paused && !scene?.quiet ? abilities : undefined,
    walker: playing && !paused && !abilities.dashing ? game.player : undefined,
    danger: playing ? Math.max(0, Math.min(1, 1 - game.combat.snapshot.health / Math.max(1, maximum))) : 0,
    hostileTimeScale: playing ? abilities.hostileTimeScale : 1, paused: suspended});
  if (!options.loading && audio.syncCampaign) {
    const active=scene?.quiet && (game.status==='playing' || game.status==='paused');
    if (active) {
      const beat=scene.current;
      const mix=scene.stage==='finale' ? scene.destroyed?'silence':'finale'
        : scene.opening&&['sealed','cracked','opening'].includes(scene.beat)?'pod'
        : game.node.depth>=14 || (game.node.depth===13&&scene.beat!=='shaft-eye')?'isolated':'quiet';
      const source=beat?.action?.site ?? beat?.shot;
      audio.syncCampaign(!waking && scene.lineIndex===0?beat?.cue??null:null, scene.revision, mix,
        source?(source.x-game.player.x)/460:0, scene.line?.[0]==='PURSER');
    } else audio.syncCampaign(null,0,silentEnding?'silence':'normal');
  }
  // The receiving desk speaks after the combat and environment buses go
  // quiet. Loading holds the line at its stored age and can warm the next one.
  if (audio.syncDialogue) {
    const story = game.status === 'playing' || game.status === 'paused' ? scene : undefined;
    audio.syncDialogue(dialogueId(story?.line), Math.max(0, (story?.lineAge ?? 0) - wakeLead),
      paused || waking, upcomingDialogue(story));
  }
  // Terminal stingers clear their own loops and must precede any whole-engine stop.
  if (lifecycle.status !== game.status && !paused) {
    if (game.status === 'dead') audio.playUi('death');
    else if (game.status === 'complete' && !scene) audio.playUi('victory');
    else if (game.status === 'reward' && lifecycle.status === 'playing' && !isInfiniteGame(game) && !(scene && game.expedition.run.phase==='starting-boon')) audio.playUi('room-clear');
  }
  const inRoom = (playing || game.status === 'paused' || game.status === 'reward' && isInfiniteGame(game)) && !options.loading && !silentEnding;
  if (lifecycle.revision !== game.roomRevision || lifecycle.inRoom && !inRoom) {
    // An explicit exit invalidates entity loops even for adjacent rooms of the same environment.
    audio.setEnvironment(null);
    plateBrokenAudioIds.get(audio)?.clear();
    lifecycle.inRoom = false;
    lifecycle.room = undefined;
    lifecycle.revision = game.roomRevision;
  }
  if (inRoom && !lifecycle.inRoom) {
    audio.setEnvironment(game.storyRoom?.environment ?? legacyRoomEnvironment(game.node.templateId) ?? null);
    lifecycle.inRoom = true;
    if (playing && !paused && !scene?.quiet) audio.playUi('room-enter');
  }
  if (!suspended && game.status !== 'dead') transport.resumeMusic?.();
  else transport.pauseMusic?.();
  if (playing && !paused && boss.active) transport.setBossPhase?.(boss.phase);
  if (playing && !scene?.quiet && !paused && transport.playAlert) {
    const previous = lifecycle.room;
    const condition = game.conditionState;
    const encounter = game.encounter;
    // Alternate the lookup tables so a frame needs no per-enemy tuple array.
    const enemies = lifecycle.spareEnemies ?? new Map<number, EnemySnapshot>();
    lifecycle.spareEnemies = previous?.enemies;
    enemies.clear();
    const next: AudioRoomEdges = {
      condition: condition?.condition.id, beat: survival?.wave ?? encounter.beat,
      ventWarning: survival?.leakWarning ?? condition?.ventWarning, ventLive: condition?.ventLive,
      conduit: condition?.conduitLive, slick: condition?.slick(game.player),
      sealed: condition?.sealedHold && condition.countdown > 0,
      canceled: encounter.canceledReinforcements,
      enemies,
    };
    if (condition && next.condition !== previous?.condition) transport.playAlert(condition.condition.id);
    if (!previous || next.beat !== previous.beat) transport.playAlert('encounter');
    if (next.ventWarning && !previous?.ventWarning) transport.playAlert('pressure');
    if (next.ventLive && !previous?.ventLive) transport.playAlert('steam');
    if (next.conduit && !previous?.conduit) transport.playAlert('arc');
    if (next.slick && !previous?.slick) transport.playAlert('slip');
    if (previous?.sealed && !next.sealed) transport.playAlert('release');
    if ((next.canceled ?? 0) > (previous?.canceled ?? 0)) transport.playAlert('resolved');
    const plateBrokenIds = plateBrokenAudioIds.get(audio);
    let freeze = false;
    for (const enemy of game.enemies.snapshot.enemies) {
      enemies.set(enemy.id, enemy);
      const before = previous?.enemies.get(enemy.id);
      const announced = !before && (enemy.champion || enemy.elite);
      const alive = enemy.health > 0;
      // Check status only at a standstill edge. A whole frozen pack makes
      // a single impact and pods or ordinary stuns cannot trigger it.
      if (!freeze && alive && !enemy.pod && !enemy.speed && before?.speed && game.boonStatuses(enemy.id).frozen) freeze = true;
      const armorEdge = alive && before && before.armor > 0 && enemy.armor <= 0;
      const hadPlateBreak = plateBrokenIds?.size ? plateBrokenIds.delete(enemy.id) : false;
      const armor = armorEdge && !hadPlateBreak;
      const charge = alive && enemy.chargeMs > 0 && !before?.chargeMs;
      const exposed = alive && enemy.wallStunAngle !== undefined && before?.wallStunAngle === undefined;
      const pod = alive && enemy.podStage === 'opening' && before?.podStage !== 'opening';
      const hatch = alive && before?.pod && !enemy.pod;
      if (!(announced || armor || charge || exposed || pod || hatch)) continue;
      const dx = enemy.x - game.player.x, dy = enemy.y - game.player.y;
      const pan = dx / 500, distance = Math.hypot(dx, dy);
      if (announced) transport.playAlert(enemy.champion ?? 'elite', pan, distance);
      if (armor) transport.playAlert('armor', pan, distance);
      if (charge) transport.playAlert('charge', pan, distance);
      if (exposed) transport.playAlert('exposed', pan, distance);
      if (pod) transport.playAlert('pod', pan, distance);
      if (hatch) transport.playAlert('hatch', pan, distance);
    }
    if (freeze) audio.playElemental('freeze');
    transport.syncWarnings?.(enemies);
    lifecycle.room = next;
  }
  lifecycle.boss = bossPresent;
  const checkpoint = `${game.roomRevision}:${game.expedition.run.phase}:${game.checkpointStatus}`;
  if (checkpoint !== lifecycle.checkpoint && !paused && game.status !== 'menu' && !isInfiniteGame(game) && !silentEnding) {
    if (game.checkpointStatus === 'saved' && !scene?.quiet) audio.playUi('checkpoint');
    else if (game.checkpointWarning) audio.playUi('denied');
  }
  // A checkpoint/terminal transition that happens during loading remains pending until audible.
  if (!paused || game.status === 'menu') lifecycle.checkpoint = checkpoint;
  if (!paused || game.status === 'paused') lifecycle.status = game.status;
}

type CameraFeel = {addTrauma?(amount: number): void; kick?(angle: number, amount: number): void; punch?(amount: number, ms?: number): void};

/** Optional camera hooks; absent methods remain safe on the current renderer. */
export function cameraEffect(renderer: DepthRenderer, event: GameEffect, strength: number): void {
  if (strength <= 0) return;
  const next = renderer as unknown as {cameraRig?: CameraFeel; rig?: CameraFeel; handlesCameraEffects?: boolean};
  if (next.handlesCameraEffects) return;
  const rig = next.cameraRig ?? next.rig;
  if (!rig) return;
  if (event.type === 'shot') {
    const angle = event.angle ?? 0;
    const recoil = event.weapon === 'rocket' ? .18 : event.weapon === 'shotgun' ? .1 : .035;
    rig.kick?.(angle + Math.PI, recoil * strength);
  } else if (event.type === 'explosion') {
    rig.addTrauma?.(.32 * strength); rig.punch?.(.08 * strength, 180);
  } else if (event.type === 'hurt') rig.addTrauma?.(.2 * strength);
  else if (event.type === 'wall-slam' || event.type === 'ability' && (event.ability?.phase === 'impact' || event.ability?.phase === 'burst')) {
    rig.addTrauma?.(.14 * strength); rig.punch?.(.035 * strength, 120);
  }
}


/** Resolve receipts only when their element is authoritative or uniquely possible.
 * Legacy status receipts aggregate by target/source. Current target status alone
 * cannot disambiguate a final poison tick whose status expired this frame, so
 * builds with multiple damage-over-time producers stay neutral without metadata.
 */
export function getCombatDamageElement(game: DepthGame, event: import('./hud/effects').HudEffect): string | undefined {
  if (event.source === 'weapon') return 'weapon';
  if (event.damageElement) return event.damageElement;
  if (event.element) return event.element;
  if (event.ability?.element) return event.ability.element;
  if (event.elements?.length === 1) return event.elements[0];
  if (event.source !== 'status') return undefined;
  const mutations = game.expedition.build.mutations;
  const burning = Object.values(kitOf(game.expedition.build)).some(id => ABILITY_CATALOG[id].element === 'pyro') || mutations.includes('incendiary');
  const poisoned = mutations.includes('caustic-rounds');
  const frostbite = mutations.includes('frostbite');
  if (Number(burning) + Number(poisoned) + Number(frostbite) !== 1) return undefined;
  return burning ? 'burn' : poisoned ? 'poison' : 'frost';
}

export function getDepletedArrival(game:DepthGame){return game.depletedArrival;}
export function getRoomDamage(game: DepthGame) {return {sources:game.roomDamage,total:game.roomDamageTotal};}
export function getAwakeningDrill(game: DepthGame) {return game.awakeningDrill;}

/** Read-only opportunities sampled from the current combat state. */
export function getMasteryPreview(game: DepthGame) {
  const abilities = getAbilities(game);
  const slots = abilities?.slots;
  const player = game.player;
  const targets = game.enemies.snapshot.enemies;
  const nearby = (point: {x:number;y:number}, range: number) => targets.filter(enemy =>
    Math.hypot(enemy.x-point.x,enemy.y-point.y)<=range && hasClearExpeditionShot(game.geometry,point,enemy));
  const walls = abilities?.deployables.filter(entity => entity.kind==='ice-wall') ?? [];
  const shatter = slots?.power?.id === 'glacier' ? walls.find(wall => targets.some(enemy =>
    deployableContact(wall,enemy,enemy,enemy.radius+16)!==null)) : undefined;
  const ignite = slots?.tactical?.id==='flashfire' && slots.tactical.ready ? nearby(player,300).filter(enemy =>
    Math.cos(Math.atan2(enemy.y-player.y,enemy.x-player.x)-player.angle)>=Math.cos(.61) && game.boonStatuses(enemy.id).burning) : [];
  const dash = slots?.dash && ABILITY_CATALOG[slots.dash.id].shape;
  const angle = player.moving ? Math.atan2(player.vy,player.vx) : player.angle;
  const dx=Math.cos(angle),dy=Math.sin(angle),distance=dash?.kind==='dash'?dash.distance:0;
  const endpoint = {x:player.x+dx*distance,y:player.y+dy*distance};
  const crush = slots?.dash?.id==='ram' && slots.dash.ready ? nearby(player,distance+22).find(enemy => {
    const x=enemy.x-player.x,y=enemy.y-player.y,along=x*dx+y*dy,side=-x*dy+y*dx;
    if(along<0||along>distance||Math.abs(side)>22||!canTraverseExpedition(game.geometry,player,enemy,4))return false;
    const direction=Math.sign(side)||1;
    const shove={x:enemy.x-dy*90*direction,y:enemy.y+dx*90*direction};
    return abilities?.deployables.some(wall=>wall.kind==='barrier'&&wall.health>0&&
      deployableContact(wall,enemy,shove,enemy.radius)!==null);
  }) : undefined;
  const arcOrigin = slots?.dash?.id==='static-step' && slots.dash.ready && canTraverseExpedition(game.geometry,player,endpoint,player.radius) ? endpoint : null;
  const first = (point:{x:number;y:number},range:number,aim:{x:number;y:number}) => nearby(point,range)
    .sort((a,b)=>Math.hypot(a.x-aim.x,a.y-aim.y)-Math.hypot(b.x-aim.x,b.y-aim.y)||a.id-b.id)[0];
  const overload=slots?.tactical?.id==='overload' && slots.tactical.ready ? first(player,520,
    game.currentAimPoint??{x:player.x+Math.cos(player.angle)*520,y:player.y+Math.sin(player.angle)*520}) : undefined;
  const step = arcOrigin && first(arcOrigin,160,arcOrigin);
  const next = overload && !game.expedition.build.mutations.includes('live-wire')
    ? nearby(overload,200).filter(target=>target.id!==overload.id)
      .sort((a,b)=>Math.hypot(a.x-overload.x,a.y-overload.y)-Math.hypot(b.x-overload.x,b.y-overload.y)||a.id-b.id)[0]
    : undefined;
  const drill = getAwakeningDrill(game);
  return {augmentDrill:game.augmentDrillTarget,roomRevision:game.roomRevision,linkFrom:next&&overload?overload:step&&arcOrigin?arcOrigin:player,dashOrigin:!next&&step?arcOrigin:null,walls,shatter,ignite,crush,player:{x:player.x,y:player.y,radius:player.radius},drill:drill&&!drill.confirmation?targets.find(enemy=>enemy.id===drill.id):undefined,link:next??step??overload??null};
}


export function getRoomOpening(game: DepthGame, depth?: number, salvage?: boolean) {
  if (depth !== undefined) {
    const {run}=game.expedition;
    if(run.version===3&&(depth===15||depth===18)){
      const destination=generateRun(run.seed,run.version,run.roomOrder).nodes.find(node=>node.depth===depth);
      if(destination){
        const plan=routePlan(game,destination,!!salvage);
        const guardian=plan.schedule.find(spawn=>spawn.guardian)?.guardian;
        if(guardian)return guardian==='matron'?'Interrupt the Matron':'Bait the Warden';
        return plan.beats?.[0]?.label;
      }
    }
    const ordered = orderRoom(game.expedition.run.roomOrder, depth);
    if (ordered.opening !== undefined) return storyBeats(ordered.depth, game.difficulty === 'story')[ordered.opening].label;
  }
  return game.openingName(depth, salvage);
}

/** Keep the opening lineup independent of the artwork used for a route deal. */
export function getRouteOpening(game: DepthGame, destination: RunNode, salvage: boolean) {
  if(destination.kind!=='combat'&&destination.kind!=='elite')return undefined;
  const {schedule,beats}=routePlan(game,destination,salvage);
  const beat=beats?.[0];
  const dispatch=beat?schedule.slice(beat.start,beat.end):schedule.filter(spawn=>spawn.wave===schedule[0]?.wave);
  const opening=dispatch.filter(spawn=>!spawn.reinforcement&&spawn.guardianReserveAtMs===undefined);
  const enemies=[...new Set(opening.map(spawn=>spawn.guardian??spawn.enemyId))];
  return enemies.length?enemies:undefined;
}

function routePlan(game:DepthGame,destination:RunNode,salvage:boolean){
  const {run}=game.expedition;
  return createEncounterPlan({
    seed:run.seed,node:destination,difficulty:game.difficulty,runStructure:run.runStructure,roomOrder:run.roomOrder,
    guardianRoute:run.guardianRoute,junctions:salvage?{...run.junctions,[destination.depth]:'salvage'}:run.junctions,
    salvage,breachIds:['preview'],
  });
}

export function getShipCondition(game: DepthGame, depth?: number, salvage?: boolean) {
  return depth === undefined ? game.condition : game.conditionFor(depth, salvage);
}

/** Read the board once when opening Threats. Ignore unreleased hatchlings,
 * concealed opponents and off-camera reserves. Never ask for the next wave. */
export function getVisibleThreats(game: DepthGame, renderer: DepthRenderer) {
  const point = {x: 0, y: 0, visible: false};
  const inView = (actor: {x: number; y: number}) =>
    projectWorld(renderer, actor.x, actor.y, point, .6, 0).visible;
  const enemies = game.enemies.snapshot.enemies.filter(enemy =>
    !enemy.pod && enemy.health > 0 && enemy.camouflageState !== 'camouflaged' && enemy.alpha >= .2 && inView(enemy));
  const boss = game.boss.snapshot;
  return {enemies, queen: boss.active && !boss.defeated && inView(boss)};
}

/** Teach only a live tell, with an incoming strike ahead of a supporting link. */
export function getElitePowerHint(game: DepthGame, seen: ReadonlySet<ElitePowerId>): ElitePowerId | undefined {
  let link: ElitePowerId | undefined;
  for (const enemy of game.enemies.snapshot.enemies) {
    const power = enemy.elitePower;
    if (!power || enemy.health <= 0 || (power.phase !== 'warning' && power.phase !== 'active') || seen.has(power.id)) continue;
    if (power.id !== 'link' && power.id !== 'mend') return power.id;
    link = power.id;
  }
  return link;
}

/** Situational offers use live targets and the native rocket arming distance. */
export function getWeaponSituation(game: DepthGame, platedId?: number) {
  const combat = game.combat.snapshot;
  if (!combat.magazine && combat.weaponId !== 'pistol')
    return {weapon: 'pistol' as const, text: '1 · Pistol while empty'};
  if(game.expedition.run.version===3)return;
  const enemies = game.enemies.snapshot.enemies.filter(enemy => enemy.health > 0);
  const plate = enemies.find(enemy => enemy.id === platedId && enemy.armor > 0);
  if (plate && combat.weaponId === 'rifle')
    return {weapon: 'plasma' as const, target: plate, text: '4 · Plasma breaks plate'};
  const armed = enemies.filter(enemy => Math.hypot(enemy.x - game.player.x, enemy.y - game.player.y) >= ROCKET_ARM_DISTANCE
    && (enemy.pod || enemy.role === 'flanker') && hasClearExpeditionShot(game.geometry, game.player, enemy));
  const pair = armed.find(enemy => armed.some(other => other !== enemy
    && (enemy.pod ? other.pod : other.role === 'flanker') && Math.hypot(other.x - enemy.x, other.y - enemy.y) < 112));
  if (pair && combat.weaponId !== 'rocket')
    return {weapon: 'rocket' as const, target: pair, text: '5 · Rocket for the pair'};
}

export {evolutions} from '../game/roguelike/evolutions';
export const debtKills = (game:DepthGame)=>game.timeDebtKills;
export const debtSeconds = (game:DepthGame)=>Math.ceil(game.timeDebtMs/100)/10;
export function getWeaponInventory(game: DepthGame) {
  const build = game.combat.build;
  const card = 'piercing-rounds';
  const form = getCardHandling(build, card);
  let rounds = 'Stops on the first enemy.';
  let pistol = game.combat.specialization==='pistol'?'Ordinary rounds stop on the first enemy.':rounds;
  let plasma = `Armour stops the bolt. Otherwise, it hits one more enemy at ${PLASMA_RETAINED_DAMAGE * 100}% power.`;
  if (form === 'a') {
    const stats = projectHandlingStats(card, form, game.combat.potency(card));
    const bonus = stats.find(row => row.key === 'bonus')!.value;
    rounds = `Kill the first enemy to hit one behind it at ${Math.round(100 * (1 + bonus))}% power.`;
    pistol = rounds;
    plasma = `Unarmoured hits carry ${PLASMA_RETAINED_DAMAGE * 100}% power. ${rounds}`;
  } else if (form === 'b') {
    const drill = ' Strafe between hits on the same enemy for extra damage.';
    rounds += drill;
    pistol += drill;
    plasma += drill;
  } else if (build.mutations.includes(card)) {
    rounds = `Pierces once. The second enemy takes ${Math.round(boonStat(build, card, 'bonus'))}% extra damage.`;
    pistol = rounds;
    plasma = 'Strips armour. ' + rounds;
  }
  const behavior = {
    pistol: 'Pause between shots for extra damage. ' + pistol,
    rifle: 'Fire in bursts for accuracy. ' + rounds,
    shotgun: 'Each pellet stops on contact. Get close to land more pellets.',
    plasma,
    rocket: 'Detonates on contact after arming. Keep clear of the blast.',
  };
  return {...game.combat.getRunResources(), behavior};
}

/** The floor overlay and the native observer share the exact visibility rules. */
export function drawnExchange(game: DepthGame, renderer: DepthRenderer) {
  const exchange = game.manualExchange;
  if (!exchange) return;
  const project = (point: {x:number;y:number}) =>
    projectWorld(renderer, point.x, point.y, {x:0,y:0,visible:false}, .08);
  const bait = project(exchange.bait), landing = project(exchange.landing), target = project(exchange.target);
  const marked = (point: ScreenPoint) => point.visible &&
    !hudObstructs(point.x-24, point.y-25, point.x+24, point.y+12);
  const lane = landing.visible && target.visible;
  return {
    bait: marked(bait) ? {...exchange.bait, screen:bait} : undefined,
    landing: marked(landing) ? {...exchange.landing, screen:landing} : undefined,
    lane: lane ? {from:{...exchange.landing, screen:landing}, to:{...exchange.target, screen:target}} : undefined,
  };
}

export function getRepairDecision(game:DepthGame){return game.repairDecision;}

const creditLabels = {weapon:'Weapons', ability:'Other abilities', boon:'Other cards', status:'Other statuses', 'status:burn':'Burn', 'status:cinder':'Cinder pools'} as const;

/** Borrow the existing immutable statistics snapshot without transforming its room tallies. */
export function getRoomCardTallies(game: DepthGame): Pick<RunStatsSnapshot, 'roomDamageByCard' | 'roomSuitByCard'> {
  return game.stats;
}

/** What each of these cards gives back, in the words the player reads on the suit readout. */
export const suitKinds: Readonly<Partial<Record<MutationId, string>>> = {'phase-drain': 'armor', 'adrenaline-surge': 'armor', 'breach-harvest': 'health and armor', 'time-debt': 'health'};
/** Health and armor the player's cards gave back: the credit of a pick that deals no damage. */
export function getSuitCredit(game: DepthGame, scope: 'room' | 'run') {
  const stats = getRunStats(game);
  return (Object.entries(scope === 'room' ? stats.roomSuitByCard ?? {} : stats.suitByCard ?? {}) as [`boon:${MutationId}`, number][])
    .filter(([, amount]) => amount >= 1).sort(([a, x], [b, y]) => y - x || (a < b ? -1 : a > b ? 1 : 0)).map(([key, amount]) => {
      const id = key.slice(5) as MutationId;
      return {key, amount: Math.round(amount), name: fittedCardName(game.expedition.build,id), division: boonMeta(id).division, kind: suitKinds[id] ?? 'health and armor'};
    });
}

export function getDamageCredit(game: DepthGame, scope: 'room' | 'run') {
  const stats = getRunStats(game);
  const rows = Object.entries(scope === 'room' ? stats.roomDamageByCard ?? {} : stats.damageByCard ?? {})
    .filter(([, amount]) => amount > 0) as [DamageCardKey, number][];
  const total = (scope === 'room' ? rows.map(([, amount]) => amount) : Object.values(stats.damageDealt)).reduce((sum, amount) => sum + amount, 0);
  return rows.sort(([a, x], [b, y]) => y - x || (a < b ? -1 : a > b ? 1 : 0)).map(([key, amount]) => {
    const share = total ? amount / total : 0;
    if (key.startsWith('ability:')) {
      const id = key.slice(8) as AbilityId;
      return {key, amount, share, name: ABILITY_CATALOG[id].name, division: abilityDivision(id)};
    }
    if (key.startsWith('boon:')) {
      const cardId = key.slice(5), station = stationCard(cardId);
      if (station) return {key, amount, share, name: station.definition.name, division: undefined, tint: STATIONS[station.kind==='station-tool'?station.definition.source:stationForLink(station.definition)].color};
      const id = cardId as MutationId;
      return {key, amount, share, name: fittedCardName(game.expedition.build,id), division: boonMeta(id).division};
    }
    return {key, amount, share, name: creditLabels[key as keyof typeof creditLabels],
      division: key === 'status:burn' || key === 'status:cinder' ? 'pyro' as const : undefined};
  });
}

// A closing receipt belongs to the boundary, not the combat HUD.
const pendingLessons = new WeakMap<DepthGame, {revision: number; lessons: Map<string, ClosingLesson>}>();
const handedOffIds = new WeakMap<DepthGame, ReadonlySet<string>>();

export function queueClosingLesson(game: DepthGame, lesson: ClosingLesson): void {
    if (isInfiniteGame(game)) return;
    let pending = pendingLessons.get(game);
    if (!pending || pending.revision !== game.roomRevision) {
        pending = {revision: game.roomRevision, lessons: new Map()};
        pendingLessons.set(game, pending);
    }
    if (!pending.lessons.has(lesson.id)) pending.lessons.set(lesson.id, lesson);
}

export function acknowledgeCombatLesson(game: DepthGame, id: string): void {
    pendingLessons.get(game)?.lessons.delete(id);
}

export function settleClosingLessons(game: DepthGame): boolean {
    const pending = pendingLessons.get(game);
    pendingLessons.delete(game);
    if (!pending?.lessons.size || pending.revision !== game.roomRevision) return false;
    game.setUnreadLessons([...pending.lessons.values()]);
    handedOffIds.set(game, new Set(pending.lessons.keys()));
    return true;
}

export function clearClosingLessons(game: DepthGame, reset = false): void {
    pendingLessons.delete(game);
    if (reset) handedOffIds.delete(game);
    else if (game.unreadLessons.length) game.setUnreadLessons([]);
}

export function getClosingLessons(game: DepthGame): readonly ClosingLesson[] {
    return ['reward', 'complete', 'dead'].includes(game.status) ? game.unreadLessons : [];
}

export function takeHandedOffLessonIds(game: DepthGame): ReadonlySet<string> | undefined {
    const ids = handedOffIds.get(game);
    handedOffIds.delete(game);
    return ids;
}
