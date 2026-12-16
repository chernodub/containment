import {queueClosingLesson, takeHandedOffLessonIds} from '../gameAdapter';
import {GUNNERY, SPOTTER_SIGHT} from '../../game/roguelike/stations';
import {takeModuleFits} from './moduleFitNotice';
import {isHandlingId} from '../../game/roguelike/handlingVariants';
import {getInfinite, autoCasting, isInfiniteGame, survivalTime, fittedCardName} from '../gameAdapter';
import {emptySlotCues} from './emptySlotCues';
import {conditionChip} from '../conditionChip';
import {WEAPON_JOBS} from '../../game/combat/catalog';
import {debtSeconds, evolutions, getWeaponSituation} from '../gameAdapter';
import type {WeaponId} from '../../game/combat/types';
import {captureWeaponPointer} from './weaponInput';
import {MasteryHints} from './MasteryHints';
import {setHudAttribute, setHudHidden, setHudProperty} from './dom';
import {getAwakeningDrill, getMasteryPreview, getRoomOpening, getShipCondition, getHazardCostLabel, roomWagerReward, getAbilityRechargeRate} from '../gameAdapter';
import {EncounterCues, cuePictogram} from './EncounterCues';
import {pictogramSvg} from './linkGlyphs';
import {TargetMarkers} from './TargetMarkers';
import {SiegeLabel} from './SiegeLabel';
import {getCombatDamageElement} from '../gameAdapter';
import { hudLayoutRevision, invalidateHudLayout, getHudInsets, beginHudOcclusion, markHudOcclusion, markHudWarningOcclusion, finishHudOcclusion, clearHudOcclusion } from './layout';
import type { DepthGame } from '../../DepthGame';
import type { DepthRenderer } from '../../render/DepthRenderer';
import {abilityKey, boonMeta, DIVISIONS, equippedAbilities, rankOf} from '../../game/roguelike/divisions';
import { MUTATION_CATALOG } from '../../game/roguelike/mutationCatalog';
import { conciseStoryStatus } from '../../game/roguelike/storyRooms';
import {combatObjective, combatStoryWarning} from '../storyPresentation';
export {combatObjective} from '../storyPresentation';
import { ACT_NAMES, runLength } from '../../game/roguelike/run';
import { ROOM_TEMPLATES } from '../../game/roguelike/roomTemplates';
import { ABILITY_CATALOG } from '../../game/abilities/catalog';
import type { AbilitySlotSnapshot, AbilitiesSnapshot } from '../../game/abilities/contract';
import {ownedBoonChip, resonanceReadout} from '../boonChips';
import { boonIcon } from '../boonPresentation';
import { playerFacingText, WORLD_UNITS_PER_METRE } from '../units';
import { getAbilities, setPlacementPreview, createPlacementPreview, readPlacementPreview, placementPointer, setHudCoachedTarget, setHudInsets, projectWorld, projectActorBounds, isStoryModeGame, getChamberBeat, getOverloadQuiet, getStoryStamp, getStorySector, getSeenStoryBeats, interactStory, skipStory } from '../gameAdapter';
import type { UiCue } from '../../game/audio/contract';
import { selectPurserTransmission, type StoryTransmission } from '../../game/roguelike/storyScript';
import { beatPlates, groundedLamp, PASSENGERS, plateBody, stampBody, storyTruth, truthBody, worldPrompt } from '../screens/storyTemplates';
import { loadStoryMemory, recordHeardStoryLine, recordSeenStoryBeats } from '../storyMemory';
import { icon } from '../icons';
import { el } from '../shell';
import { CombatText } from './CombatText';
import { ThreatIndicators } from './ThreatIndicators';
import { HudToasts } from './Toasts';
import { Radar } from './Radar';
import {CapstoneFeedback} from './CapstoneFeedback';
import {WorkStrip} from './WorkStrip';
import {cardGlyph} from './cardGlyphs';
import {forgetUnreadCards, provideUnreadCards} from './unreadCards';
import type { HudEffect } from './effects';
import { ContextualOnboarding } from '../onboarding';
import { AbilityHints } from './AbilityHints';
export type HudPreferences = Readonly<{
    combatText?: boolean;
    combatTextDensity?: 'full' | 'reduced';
    radar?: boolean;
    largeHudText?: boolean;
    hints?: boolean;
    masteryHints?: boolean;
}>;
export type HudController = (() => void) & {
    refreshReadout: () => void;
    effect: (effect: HudEffect) => void;
    tick: (dt: number) => void;
    advanceStory: (fromKeyE?: boolean) => boolean;
    skipStoryBeat: () => boolean;
    dispose: () => void;
};
const clamp = (n: number) => Math.max(0, Math.min(1, Number.isFinite(n) ? n : 0));
const seconds = (ms: number) => ms >= 10000 ? `${Math.ceil(ms / 1000)}s` : `${(Math.ceil(ms / 100) / 10).toFixed(1)}s`;
/** Cached DOM snapshots; events and frame ticks feed bounded presentation pools. */
export function createHud(game: DepthGame, renderer: DepthRenderer, positionHud: () => void, preferences: () => HudPreferences = () => ({ combatText: true, radar: false }), storage: Pick<Storage,'getItem'|'setItem'> | null = null, storyHooks?: { onCue?: (cue: UiCue) => void; onScreenChange?: () => void }): HudController {
    const ids = ['infinite-sector', 'infinite-coordinates', 'infinite-cache', 'infinite-direction', 'infinite-cache-name', 'infinite-range', 'infinite-hunter', 'infinite-health', 'infinite-hud', 'infinite-clock', 'infinite-time', 'infinite-kills', 'infinite-level', 'infinite-xp', 'infinite-meter', 'infinite-fill', 'infinite-wave', 'infinite-elite', 'hud', 'suit-vitals', 'story-hud', 'story-status', 'room-objective', 'story-presentation', 'story-prompt', 'story-live', 'health', 'armor', 'hp-bar', 'hp-lag', 'armor-bar', 'armor-lag', 'weapon-name', 'current-weapon-icon', 'magazine', 'reserve', 'reload-label', 'reload-bar', 'depth-label', 'room-name', 'room-condition', 'room-hazard', 'hazard-cost', 'hazard-return', 'boss-hud', 'boss-phase', 'boss-bar', 'build-strip', 'credits', 'medkit-count', 'grenade-count', 'encounter-count', 'vital-state', 'ability-bar'] as const;
    let layoutDirty = true;
    const nodes = Object.fromEntries(ids.map(id => [id, el(id)])) as Record<typeof ids[number], HTMLElement>;
    // Font/content/CSS changes can resize a panel without resizing the canvas.
    // Observe those edges once; ordinary projection frames keep the cached fast path.
    let coachingLayout: {dock: DOMRect; width: number; height: number; revision: number} | undefined;
    const panelResize = typeof ResizeObserver === 'function' ? new ResizeObserver(() => {
        layoutDirty = true;
        coachingLayout = undefined;
    }) : null;
    panelResize?.observe(nodes['room-objective']);
    panelResize?.observe(nodes['story-presentation']);
    for (const panel of document.querySelectorAll('#action-bar,.vitals,#status-hud,#radar-hud,#boss-hud')) panelResize?.observe(panel);
    let plateKey = '', platePage = 0;
    let replyMemoKey = '', replyMemo: StoryTransmission | undefined;
    let renderedPresentationKey = '', announcedKey = '', renderedTruthKey = '', previousTruthId = '', renderedPromptMode: '' | 'prompt' | 'grounded' = '';
    let paintedPromptKey = '', paintedPromptAt = 0;
    let syncedSeenKey = '';
    const syncSeenStory = () => {
        if (!storage || !isStoryModeGame(game)) return;
        const seen = getSeenStoryBeats(game);
        const key = seen.join(',');
        if (key === syncedSeenKey) return;
        syncedSeenKey = key;
        if (seen.length) recordSeenStoryBeats(storage, loadStoryMemory(storage), seen);
    };
    const resolveBeatReply = (beat: NonNullable<ReturnType<typeof getChamberBeat>>) => {
        if (beat.spec.timing !== 'post-clear') return undefined;
        const memoKey = `${game.expedition.run.seed}:${game.node.id}:${beat.spec.id}`;
        if (memoKey !== replyMemoKey) {
            replyMemoKey = memoKey;
            const memory = loadStoryMemory(storage);
            replyMemo = selectPurserTransmission({
                room: beat.spec.room,
                timing: 'clear',
                seed: game.expedition.run.seed,
                liaison: game.expedition.run.liaison,
                guardianRoute: game.expedition.run.guardianRoute,
                lowHealth: game.combat.snapshot.health <= 45,
                heardIds: new Set(memory.heardLines),
            });
        }
        return replyMemo;
    };
    const currentPlates = (beat: NonNullable<ReturnType<typeof getChamberBeat>>) => {
        const nextKey = `${game.roomRevision}:${beat.spec.id}:${beat.phase}`;
        if (nextKey !== plateKey) { plateKey = nextKey; platePage = 0; }
        return beatPlates(beat, resolveBeatReply(beat));
    };
    const stopStoryPointer = (event: PointerEvent) => {
        if ((event.target as HTMLElement | null)?.closest('button')) event.stopPropagation();
    };
    const onStoryClick = (event: MouseEvent) => {
        const button = (event.target as HTMLElement | null)?.closest<HTMLButtonElement>('button');
        if (!button) return;
        event.stopPropagation();
        if (button.id === 'story-act' || button.id === 'story-next') hud.advanceStory(false);
        else if (button.id === 'skip-story') {
            if (!hud.skipStoryBeat()) { skipStory(game); hud(); }
        }
        renderer.canvas.focus?.({ preventScroll: true });
    };
    nodes['story-presentation'].addEventListener('pointerdown', stopStoryPointer);
    nodes['story-presentation'].addEventListener('click', onStoryClick);
    const text = (id: typeof ids[number], value: string) => {
        if (nodes[id].textContent !== value) {
            if (nodes[id].textContent?.length !== value.length)
                layoutDirty = true;
            nodes[id].textContent = value;
        }
    };
    /** The objective line: plain text, or (for event banners) a pictogram with an optional key cap and count and the sentence announced. */
    const showObjective = (sentence: string, iconic?: {picture: string; mark: string; key?: string}) => {
        const node = nodes['room-objective'];
        const shown = iconic ? `${iconic.picture}|${iconic.key ?? ''}|${iconic.mark}|${sentence}` : sentence;
        if (node.dataset.drawn === shown) return;
        node.dataset.drawn = shown;
        coachingLayout = undefined;
        layoutDirty = true;
        if (!iconic) {node.removeAttribute('data-iconic'); node.textContent = sentence; return;}
        node.dataset.iconic = '';
        const words = document.createElement('span'), picture = document.createElement('span');
        words.className = 'sr-only'; words.textContent = sentence;
        picture.className = 'objective-picture'; picture.innerHTML = iconic.picture;
        const parts: Node[] = [];
        if (iconic.key) {const cap = document.createElement('kbd'); cap.textContent = iconic.key; parts.push(cap);}
        parts.push(picture);
        if (iconic.mark) {const mark = document.createElement('b'); mark.textContent = iconic.mark; parts.push(mark);}
        node.replaceChildren(...parts, words);
    };
    const hidden = (id: typeof ids[number], value: boolean) => {
        if (setHudHidden(nodes[id], value)) layoutDirty = true;
    };
    const width = (id: typeof ids[number], value: number) => {
        const next = `${Math.round(clamp(value) * 1000) / 10}%`;
        if (nodes[id].style.width !== next)
            nodes[id].style.width = next;
    };
    const weaponPanel = document.querySelector<HTMLElement>('.weapon-hud')!;
    const weapons = Array.from(document.querySelectorAll<HTMLButtonElement>('#weapon-picker [data-weapon]'));
    const phases = Array.from(document.querySelectorAll<HTMLElement>('[data-boss-phase]'));
    const slots = (['dash', 'tactical', 'power', 'overdrive'] as const).map(slot => {
        const node = document.querySelector<HTMLElement>(`[data-ability="${slot}"]`)!;
        return { slot, node, icon: node.querySelector<HTMLElement>('.ability-icon')!, title: node.querySelector<HTMLElement>('.ability-title')!, value: node.querySelector<HTMLElement>('.ability-value')!, charges: node.querySelector<HTMLElement>('.ability-charges'), progress: node.querySelector<SVGCircleElement>('.dial-progress'), meter: node.querySelector<HTMLElement>('.overdrive-meter i'), pips: Array.from(node.querySelectorAll<HTMLElement>('.dash-pips i')), ability: undefined as AbilitySlotSnapshot['id'] | null | undefined, motion: undefined as Animation | undefined, installPending: false, denied: 0, denial: 'No charge', flash: 0 };
    });
    const weaponBank = document.querySelector<HTMLElement>('.weapon-bank')!;
    const dockSegments = [weaponBank, ...slots.map(slot => slot.node)];
    for (const segment of dockSegments) panelResize?.observe(segment);
    let dockRevision = -1;
    let dockRects: DOMRect[] = [];
    const statusPanel = el('status-hud');
    const capstones = new CapstoneFeedback(nodes.hud, statusPanel, game, renderer);
    /** Bodies a link paid, keyed by link id, from the receipt that precedes its mark; read once by that mark. */
    const receiptCounts = new Map<string, number>();
    /** "Hit 3 enemies" style outcomes show as a count on the mark; anything else shows the pictogram alone. */
    const bodiesIn = (outcome?: string) => {const n = Number(outcome?.match(/\b(\d+)\s+(?:enem(?:y|ies)|bod(?:y|ies)|targets?|more)\b/i)?.[1]); return n > 1 ? n : undefined;};
    // A card that pays by restoring the suit has no hit to mark, so its first payoff is marked at the marine.
    const workStrip = new WorkStrip(statusPanel, game);
    let spotterReading: {revision: number; key: string; seconds: number; visible: () => boolean} | undefined;
    let spotterFirst: {revision: number; key: string; outcome: string} | undefined;
    capstones.onCardShown = key => workStrip.markShown(key);
    provideUnreadCards(game, () => game.status === 'dead' || game.status === 'complete' ? capstones.unread() : []);
    const denial = document.createElement('aside');
    denial.id = 'ability-denial'; denial.className = 'reticle-denial'; denial.hidden = true;
    denial.setAttribute('role','status'); denial.setAttribute('aria-live','polite');
    (document.getElementById('app') ?? nodes.hud).append(denial);
    let buildReveal = 0, denialLife = 0;
    let pointerX = innerWidth * .64, pointerY = innerHeight * .48, pointerActive=false, pointerKnown=false, aimPointerX=0, aimPointerY=0, powerAim=false, deniedPlacementLife=0;
    const placement=createPlacementPreview(),deniedPlacement=createPlacementPreview(),deniedAim={x:0,y:0};
    let fighting = false;
    const refreshInspection = () => {
        const expanded = false;
        const narrative = false;
        const reveal = buildReveal > 0;
        if (statusPanel.dataset.buildReveal !== String(reveal)) {statusPanel.dataset.buildReveal=String(reveal);layoutDirty=true;}
        if (weaponBank.dataset.expanded !== String(expanded)) {weaponBank.dataset.expanded=String(expanded);layoutDirty=true;}
        if (statusPanel.dataset.expanded !== String(narrative)) {statusPanel.dataset.expanded=String(narrative);layoutDirty=true;}
    };
    const onKey = (event: KeyboardEvent) => {
        const target=event.target as HTMLElement | null;
        if (event.type === 'keyup' && event.code === 'KeyF') powerAim = false;
        if (game.status!=='playing' || target?.matches('input,textarea,select,[contenteditable=true]')) return;
        if(event.code==='KeyF'&&event.type==='keydown')powerAim=true;
    };
    const onBlur = () => {pointerActive=false;pointerKnown=false;powerAim=false;denialLife=0;deniedPlacementLife=0;denial.hidden=true;setPlacementPreview(renderer,null);refreshInspection();};
    const onPointer = (event: PointerEvent) => {
        if(event.pointerType!=='mouse')return;pointerX=event.clientX;pointerY=event.clientY;
        pointerActive=event.target===renderer.canvas;
        if(pointerActive){pointerKnown=true;aimPointerX=pointerX;aimPointerY=pointerY;}
    };
    document.addEventListener('keydown',onKey);document.addEventListener('keyup',onKey);
    document.addEventListener('pointermove',onPointer,{passive:true});window.addEventListener('blur',onBlur);window.addEventListener('resize',onBlur);
    const showDenial = (reason:string) => {
        // A denied press is a small barred mark at the cursor; the reason is announced (the slot and footprint already show it).
        denialLife=.9;
        if(denial.dataset.reason!==reason){
            denial.dataset.reason=reason;
            const words=document.createElement('span');
            words.className='sr-only';words.textContent=reason;
            denial.innerHTML=icon('lock');
            denial.append(words);
        }
        denial.style.left=`${Math.max(85,Math.min(innerWidth-85,pointerX))}px`;
        denial.style.top=`${Math.max(10,Math.min(innerHeight-80,pointerY))}px`;
    };
    const combatText = new CombatText(el('combat-text'), renderer, id => game.enemies.getSnapshot(id), () => game.player);
    const encounterCues = new EncounterCues();
    const targetMarkers = new TargetMarkers(el('threat-indicators'));
    const siegeLabel = new SiegeLabel(el('threat-indicators'));
    const threats = new ThreatIndicators(el('threat-indicators'), el('damage-directions'), renderer);
    const toasts = new HudToasts(el('hud-toasts'));
    const radar = new Radar(el('radar-hud'), el('radar-map') as unknown as SVGSVGElement, renderer);
    const skipDrill = document.createElement('button');
    captureWeaponPointer(skipDrill);
    skipDrill.style.pointerEvents = 'auto';
    skipDrill.className = 'quiet';
    skipDrill.textContent = 'Skip bonus drill';
    skipDrill.hidden = true;
    skipDrill.onclick = () => game.skipAwakeningDrill();
    nodes['story-hud'].append(skipDrill);
    const masteryHints = new MasteryHints(nodes.hud, storage);
    const onboarding = new ContextualOnboarding(el('action-bar'), storage);
    const abilityHints = new AbilityHints(slots);
    const encounterTrack = document.createElement('div');
    encounterTrack.className = 'encounter-progress'; encounterTrack.hidden = true;
    encounterTrack.setAttribute('role','progressbar'); encounterTrack.setAttribute('aria-label','Room enemies defeated');
    encounterTrack.setAttribute('aria-valuemin', '0');
    const encounterFill = document.createElement('i'); encounterTrack.append(encounterFill); el('run-stock').after(encounterTrack);
    const overdriveEntry = slots.find(entry => entry.slot === 'overdrive')!;
    const activeDial = document.createElementNS('http://www.w3.org/2000/svg','svg');
    activeDial.setAttribute('viewBox','0 0 48 48'); activeDial.setAttribute('class','overdrive-duration'); activeDial.setAttribute('aria-hidden','true');
    activeDial.innerHTML = '<circle cx="24" cy="24" r="21"/>';
    overdriveEntry.node.querySelector('.overdrive-body')!.append(activeDial);
    const activeRing = activeDial.firstElementChild as SVGCircleElement;
    const dashActiveDial = activeDial.cloneNode(true) as SVGSVGElement;
    dashActiveDial.setAttribute('class','dash-duration');
    slots.find(entry => entry.slot === 'dash')!.node.append(dashActiveDial);
    const dashActiveRing = dashActiveDial.firstElementChild as SVGCircleElement;
    let health = 100, armor = 50, maxArmor = 50, hpGhost = 100, armorGhost = 50, hpDelay = 0, armorDelay = 0;
    const shownLessonAnchors = new Set<string>();
    let lessonAnchorKey = '', lessonAnchorUntil = 0;
    let suggestionUntil = 0;
    let plateHit: {id: number; until: number} | undefined;
    let shownSituation: string | undefined;
    let suggestionClock = -1;
    const situationCount = new Map<WeaponId, number>();
    for (const weapon of ['pistol', 'plasma', 'rocket'] as const) {
        try {
            const count = Number(storage?.getItem(`containment.weapon-lesson.${weapon}`));
            if (Number.isInteger(count) && count >= 0 && count <= 3) situationCount.set(weapon, count);
        } catch {}
    }
    let lastBuild = '__unbound__', buildSeen = false, lastCheckpoint = '', revision = game.roomRevision, disposed = false, wasPlaying = false;
    let roomPeak = 0, streak = 0, streakWindow = 0, streakCooldown = 0, killCursor = 0;
    const recentKills = new Int32Array(16).fill(-1);
    const owned = new Set<string>();
    const bounds = { left: 0, right: 0, top: 0, bottom: 0 };
    const onboardingObstacles: Array<{left:number;right:number;top:number;bottom:number}> = [];
    let shutterImpact: {x: number; y: number; until: number; revision: number} | undefined;
    const actorBounds = { left: 0, right: 0, top: 0, bottom: 0 };
    const projected = {x: 0, y: 0, visible: false};
    const projectedRadius = {x: 0, y: 0, visible: false};
    const warnings = Array.from({length:32}, () => ({x:0,y:0,targetX:0,targetY:0,radius:0,life:0}));
    const obscureWorld = (x: number, y: number, radius = 0, height = .8) => {
        projectWorld(renderer, x, y, projected, height);
        if (!Number.isFinite(projected.x) || !Number.isFinite(projected.y)) return;
        let size = 24;
        if (radius > 0) {
            projectWorld(renderer, x + radius, y, projectedRadius, height);
            size = Math.max(size, Math.hypot(projectedRadius.x - projected.x, projectedRadius.y - projected.y));
            projectWorld(renderer, x, y + radius, projectedRadius, height);
            size = Math.max(size, Math.hypot(projectedRadius.x - projected.x, projectedRadius.y - projected.y));
        }
        onboardingObstacles.push({left:projected.x-size,top:projected.y-size,right:projected.x+size,bottom:projected.y+size});
        markHudOcclusion(projected.x - size, projected.y - size, projected.x + size, projected.y + size);
    };
    const obscureWarning = (x: number, y: number, radius: number, endX: number, endY: number) => {
        obscureWorld(x, y, radius, .05);
        if (x !== endX || y !== endY) for (let step = 1; step <= 8; step++) obscureWorld(x + (endX - x) * step / 8, y + (endY - y) * step / 8, radius, .05);
    };
    const obscureActor = (id: number, x: number, y: number, radius: number) => {
        if (projectActorBounds(renderer, id, x, y, radius, actorBounds)) {
            onboardingObstacles.push({...actorBounds});
            markHudOcclusion(actorBounds.left, actorBounds.top, actorBounds.right, actorBounds.bottom);
        }
        else obscureWorld(x, y, radius);
    };
    const warningOverlaps = (left: number, top: number, right: number, bottom: number) =>
        renderer.warningObstructs(left, top, right, bottom);
    const updateDockYield = (playing: boolean) => {
        let nearest = Infinity;
        let yielding = 0;
        if (!playing) {
            for (const segment of dockSegments) {
                segment.removeAttribute('data-dock-yield');
                segment.removeAttribute('data-marine-clearance');
            }
            dockRevision = -1;
            return;
        }
        // The layout pass tracks panel motion, fonts and viewport changes.
        // Don't flush layout again after the occlusion styles on every HUD tick.
        if (!panelResize || dockRevision !== hudLayoutRevision()) {
            dockRects = dockSegments.map(segment => segment.getBoundingClientRect());
            dockRevision = hudLayoutRevision();
        }
        const rectangles = dockRects;
        if (fighting) for (const enemy of game.enemies.snapshot.enemies) {
            if (enemy.health <= 0 || enemy.alpha < .2 || !(enemy.pendingAttack || enemy.windupMs > 0 ||
                enemy.chargeMs > 0 || enemy.meleePhase === 'windup' || enemy.meleePhase === 'strike')) continue;
            const distance = Math.hypot(enemy.x - game.player.x, enemy.y - game.player.y);
            if (distance >= nearest || !projectActorBounds(renderer, enemy.id, enemy.x, enemy.y, enemy.radius, actorBounds)) continue;
            // Include the visible upper body and the forward portion of a committed melee pose.
            const {left, right, top} = actorBounds;
            let bottom = top + (actorBounds.bottom - top) * .7;
            let limb: typeof projected | undefined;
            if (enemy.meleePhase === 'windup' || enemy.meleePhase === 'strike') {
                const reach = Math.min(enemy.radius * 1.5, enemy.meleeShape.range);
                limb = projectWorld(renderer, enemy.x + Math.cos(enemy.meleeAngle) * reach,
                    enemy.y + Math.sin(enemy.meleeAngle) * reach, projected, .55);
                bottom = Math.max(bottom, limb.y + 8);
            }
            let segments = 0;
            for (const [index, rect] of rectangles.entries()) {
                if (rect.width && rect.height && rect.left < (limb ? Math.max(right, limb.x + 8) : right) &&
                    rect.right > (limb ? Math.min(left, limb.x - 8) : left) && rect.top < bottom && rect.bottom > top)
                    segments |= 1 << index;
            }
            if (segments) {nearest = distance; yielding = segments;}
        }
        dockSegments.forEach((segment, index) => {
            const rect = rectangles[index];
            const marineOverlaps = rect.width > 0 && rect.height > 0 &&
                rect.left < bounds.right && rect.right > bounds.left &&
                rect.top < bounds.bottom && rect.bottom > bounds.top;
            segment.toggleAttribute('data-dock-yield', marineOverlaps || Boolean(yielding & (1 << index)));
            segment.toggleAttribute('data-marine-clearance', marineOverlaps);
        });
    };
    const protectPanels = () => {
        onboardingObstacles.length = 0;
        beginHudOcclusion();
        markHudOcclusion(bounds.left, bounds.top, bounds.right, bounds.bottom);
        for (const enemy of game.enemies.snapshot.enemies) if (enemy.health > 0 && enemy.alpha >= .2) obscureActor(enemy.id, enemy.x, enemy.y, enemy.radius);
        const boss = game.boss.snapshot;
        if (boss.active) obscureActor(-1, boss.x, boss.y, 92);
        for (const warning of warnings) if (warning.life > 0) {
            obscureWarning(warning.x, warning.y, warning.radius, warning.targetX, warning.targetY);
        }
        for (const pool of game.pools) if (pool.life > 0) obscureWorld(pool.x, pool.y, pool.radius, .05);
        for (const bullet of game.bullets) if (bullet.kind === 'hazard') obscureWorld(bullet.x, bullet.y, bullet.request.radius, .15);
        markHudWarningOcclusion(warningOverlaps);
        finishHudOcclusion();
    };
    const protect = () => Object.assign(bounds, renderer.playerScreenBounds(game.player.radius));
    let lessonActive = false;
    let abilityRechargeRate = 1;
    let mastery: ReturnType<typeof getMasteryPreview> | null = null;
    const updateAbility = (entry: typeof slots[number], s: AbilitySlotSnapshot | null, snapshot: AbilitiesSnapshot) => {
        const id = s?.id ?? null;
        if (entry.ability !== id) {
            const installing = id && entry.ability !== undefined;
            layoutDirty = true;
            entry.denied = entry.flash = 0;
            entry.motion?.cancel();
            entry.icon.innerHTML = id ? icon(id) : '';
            entry.title.textContent = id ? ABILITY_CATALOG[id].name : 'Empty';
            const short = entry.node.querySelector('.ability-short');
            if (short) short.textContent = id === 'napalm-charge' ? 'Napalm' : id ? ABILITY_CATALOG[id].name.split(' ').at(-1)! : '';
            entry.node.style.setProperty('--ability-color', s?.division ? DIVISIONS[s.division].color : '#9aa6b2');
            if (id) entry.node.dataset.element = ABILITY_CATALOG[id].element;
            else delete entry.node.dataset.element;
            entry.ability = id;
            abilityHints.update(entry.slot, id);
            entry.installPending = !!installing;
        }
        if (entry.installPending && game.status === 'playing' && !document.getElementById('hud')?.hidden) {
            entry.installPending = false;
            if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
                entry.motion = entry.node.animate([
                    {boxShadow:'0 0 0 transparent', offset:0},
                    {boxShadow:'0 0 16px var(--ability-color)', offset:.32},
                    {boxShadow:'0 0 0 transparent', offset:1},
                ], {duration:600, easing:'ease-in-out'});
        }
        if (!s) {
            if (entry.node.dataset.state !== 'empty') {
                entry.node.dataset.state = 'empty';
                for (const attr of ['data-reason','data-state-label','data-charges','data-cooldown','data-flash','data-mastery'])
                    entry.node.removeAttribute(attr);
                entry.node.setAttribute('aria-label', `${entry.slot}: Empty`);
                entry.value.textContent = 'Empty';
                if (entry.charges) entry.charges.textContent = '';
                for (const pip of entry.pips) pip.hidden = true;
            }
            return;
        }
        const definition = ABILITY_CATALOG[s.id];
        const overdrive = entry.slot === 'overdrive';
        const locked = s.id === game.hazardLock;
        let state = locked ? 'cooling' : entry.denied > 0 ? 'denied' : s.castRemainingMs > 0 ? 'casting' : s.activeRemainingMs > 0 ? 'active' : (overdrive ? snapshot.overdrive.ready : s.ready) ? 'ready' : 'cooling';
        const previous = entry.node.dataset.state;
        if (previous && previous !== state && state === 'ready')
            entry.flash = entry.slot === 'overdrive' ? 0 : .22;
        if (entry.node.dataset.state !== state)
            entry.node.dataset.state = state;
        setHudAttribute(entry.node,'data-flash',String(entry.flash>0));
        const mastering = (s.id==='glacier'&&!!mastery?.walls.length)||(s.id==='flashfire'&&s.ready&&!!mastery?.ignite.length);
        const title = definition.name;
        if(entry.title.textContent!==title)entry.title.textContent=title;
        setHudAttribute(entry.node,'data-mastery',String(mastering));
        let value = 'READY';
        if (locked)
            value = 'LOCKED';
        else if (state === 'denied')
            value = entry.denial;
        else if (s.castRemainingMs > 0)
            value = `Casting ${seconds(s.castRemainingMs)}`;
        else if (s.activeRemainingMs > 0)
            value = seconds(s.activeRemainingMs);
        else if (overdrive)
            value = snapshot.overdrive.roomLimited && snapshot.overdrive.charge >= 1 ? (isInfiniteGame(game) ? 'NEXT LEVEL' : 'NEXT ROOM') : snapshot.overdrive.ready ? 'READY' : `${Math.floor(clamp(snapshot.overdrive.charge) * 100)}%`;
        else if (!s.ready)
            value = s.cooldownRemainingMs > 0 ? seconds(s.cooldownRemainingMs / abilityRechargeRate) : s.charges <= 0 ? 'No charge' : snapshot.dashing || snapshot.slots && (Object.values(snapshot.slots).some(slot => (slot?.castRemainingMs ?? 0) > 0)) ? 'Casting' : entry.slot === 'power' ? 'BLOCKED' : 'Unavailable';
        const reason = locked ? 'Locked by hazard' : state === 'cooling' && s.cooldownRemainingMs > 0 ? 'Recharging' : '';
        setHudAttribute(entry.node,'data-reason',reason);
        if(reason)setHudAttribute(entry.node,'data-state-label',reason);
        else if(entry.node.hasAttribute('data-state-label'))entry.node.removeAttribute('data-state-label');
        if (entry.value.textContent !== value)
            entry.value.textContent = value;
        const charges=String(s.charges),chargeText=s.maxCharges>1?charges:'';
        setHudAttribute(entry.node,'data-charges',charges);
        setHudAttribute(entry.node,'data-cooldown',String(Math.ceil(s.cooldownRemainingMs)));
        setHudAttribute(entry.node,'aria-label',`${title}, ${reason ? `${reason} ` : ''}${value}${s.maxCharges > 1 ? `, ${charges} of ${s.maxCharges} charges` : ''}`);
        if(entry.charges&&entry.charges.textContent!==chargeText)entry.charges.textContent=chargeText;
        if (entry.progress) {
            const progress = s.castRemainingMs > 0 ? 1 - s.castRemainingMs / Math.max(1, definition.castMs) : s.activeRemainingMs > 0 ? s.activeRemainingMs / Math.max(1, s.activeMs) : s.ready ? 1 : 1 - s.cooldownRemainingMs / Math.max(1, s.cooldownMs);
            entry.progress.style.strokeDashoffset = String(132 * (1 - clamp(progress)));
            setHudProperty(entry.node.style,'--cooldown-remaining',String(1-clamp(progress)));
        }
        if (entry.meter)
            entry.meter.style.width = `${clamp(snapshot.overdrive.charge) * 100}%`;
        if (overdrive) {
            activeDial.style.display = s.activeRemainingMs > 0 ? '' : 'none';
            activeRing.style.strokeDashoffset = String(132 * (1 - clamp(s.activeRemainingMs / Math.max(1, s.activeMs))));
        }
        if (entry.slot === 'dash') {
            dashActiveDial.style.display = s.activeRemainingMs > 0 ? '' : 'none';
            dashActiveRing.style.strokeDashoffset = String(132 * (1 - clamp(s.activeRemainingMs / Math.max(1, s.activeMs))));
        }
        for (let i = 0; i < entry.pips.length; i++) {
            const pip=entry.pips[i],hidden=i>=s.maxCharges;
            if(pip.hidden!==hidden)pip.hidden=hidden;
            setHudAttribute(pip,'data-empty',String(i>=s.charges));
            // The snapshot exposes the next independent recharge; subsequent pips remain empty.
            const recharge = i < s.charges ? 1 : i === s.charges ? 1 - s.cooldownRemainingMs / Math.max(1, s.cooldownMs) : 0;
            setHudProperty(pip.style,'--pip-charge',`${clamp(recharge)*100}%`);
        }
    };
    // The full HUD runs on a slower cadence. Refresh critical values on the
    // frame they change, even if a slow frame spans an entire HUD interval.
    let lastReadout: typeof game.combat.snapshot | undefined;
    let armedBuild: typeof game.combat.build | undefined;
    // Explain the first equipped form in place, before the next fight. Repeated
    // switches and checkpoint notices keep their ordinary priority.
    const explained = new Set<string>();
    const syncReadout = (s: typeof game.combat.snapshot) => {
        const previous = lastReadout;
        lastReadout = s;
        if (!previous || s.health !== health || s.armor !== armor || s.maxArmor !== maxArmor ||
            s.medkits !== previous.medkits || s.grenades !== previous.grenades) {
            if (s.health < health)
                hpDelay = .35;
            else if (s.health > health)
                hpGhost = s.health;
            if (s.armor < armor)
                armorDelay = .35;
            else if (s.armor > armor)
                armorGhost = s.armor;
            health = s.health;
            armor = s.armor;
            maxArmor = s.maxArmor;
            text('health', String(Math.ceil(s.health)));
            text('armor', String(Math.ceil(s.armor)));
            width('hp-bar', s.health / 100);
            width('armor-bar', s.armor / Math.max(1, s.maxArmor));
            const low = s.health <= 25;
            const medkitAvailable=String(low&&s.medkits>0);
            if(nodes.hud.dataset.medkitAvailable!==medkitAvailable){
                nodes.hud.dataset.medkitAvailable=medkitAvailable;
                el('desktop-stock').setAttribute('aria-label', medkitAvailable==='true' ? 'Low health. E: use a medkit.' : 'Medical and grenade supplies');
            }
            nodes.hud.classList.toggle('low-health', low);

            text('medkit-count', String(s.medkits));
            text('grenade-count', String(s.grenades));
        }
        const debt = debtSeconds(game);
        nodes.hud.classList.toggle('time-debt', debt > 0);
        text('vital-state', debt ? `KILL · ${debt}s` : s.health <= 25 ? 'CRITICAL' : s.health <= 50 ? 'DAMAGED' : 'NOMINAL');
        if (previous?.weaponId !== s.weaponId || armedBuild !== game.combat.build) {
            armedBuild = game.combat.build;
            const forms = evolutions(armedBuild).weapons;
            const active = forms[s.weaponId];
            text('weapon-name', active ? `${active.name} · ${s.weaponId}` : s.weaponId);
            nodes['weapon-name'].style.color = active ? DIVISIONS[active.division].color : '';
            nodes['current-weapon-icon'].innerHTML = icon(s.weaponId);
            for (const button of weapons) {
                const id = button.dataset.weapon as WeaponId, form = forms[id];
                const selected = id === s.weaponId;
                button.title = form ? `${form.name} · ${id}. ${form.rule}` : WEAPON_JOBS[id];
                button.setAttribute('aria-label', `Equip ${id}. ${button.title}`);
                button.style.borderTopColor = form ? DIVISIONS[form.division].color : '';
                button.classList.toggle('selected', selected);
                button.setAttribute('aria-pressed', String(selected));
            }
        }
        if (previous && s.weaponId === previous.weaponId && s.magazine === previous.magazine &&
            s.magazineCapacity === previous.magazineCapacity && s.reserve === previous.reserve &&
            s.heatFraction === previous.heatFraction && s.reloading === previous.reloading &&
            s.reloadRemainingMs === previous.reloadRemainingMs && s.reloadDurationMs === previous.reloadDurationMs &&
            (s.swapRemainingMs > 0) === (previous.swapRemainingMs > 0)) return;
        text('magazine', String(s.magazine).padStart(2, '0'));
        const ammo = s.magazine === 0 ? 'empty' : s.magazine / Math.max(1, s.magazineCapacity) <= .25 ? 'low' : 'normal';
        if (weaponPanel.dataset.ammo !== ammo) weaponPanel.dataset.ammo = ammo;
        if (weaponPanel.dataset.reloading !== String(s.reloading)) weaponPanel.dataset.reloading = String(s.reloading);
        const progress = s.reloading ? 1 - s.reloadRemainingMs / Math.max(1, s.reloadDurationMs) : 0;
        setHudProperty(weaponPanel.style, '--reload-progress', `${clamp(progress) * 100}%`);
        text('reserve', `/ ${Number.isFinite(s.reserve) ? s.reserve : '∞'}${s.weaponId==='plasma'?` · HEAT ${Math.round(s.heatFraction * 100)}%`:''}`);
        text('reload-label', s.swapRemainingMs > 0 ? 'DRAWING' : s.reloading
            ? (s.weaponId === 'plasma' ? 'VENTING' : 'RELOADING') : !s.magazine ? 'EMPTY' : '');
        width('reload-bar', progress);
    };
    let emptyHintAt = -Infinity;
    const hud = (() => {
        if (disposed)
            return;
        const s = game.combat.snapshot, playing = game.status === 'playing';
        const infinite = getInfinite(game);
        abilityRechargeRate = getAbilityRechargeRate(game);
        hidden('infinite-clock', !infinite);
        hidden('infinite-hud', !infinite);
        if (infinite) {
            const {level, xp, nextXp, wave, pressure, nextEliteMs, eliteType, eliteAlive} = infinite;
            text('infinite-time', survivalTime(game.elapsed));
            text('infinite-kills', `${game.kills} ${game.kills === 1 ? 'kill' : 'kills'}`);
            text('infinite-sector', infinite.arena);
            text('infinite-coordinates', `[${infinite.col}, ${infinite.row}]`);
            text('infinite-level', `Level ${level}`);
            text('infinite-xp', `${xp} / ${nextXp} XP`);
            width('infinite-fill', xp / nextXp);
            setHudAttribute(nodes['infinite-meter'], 'aria-valuemax', String(nextXp));
            setHudAttribute(nodes['infinite-meter'], 'aria-valuenow', String(Math.min(xp,nextXp)));
            const acid = infinite.leakWarning;
            text('infinite-wave', acid ? 'Acid leak · Move' : `Wave ${wave} · ${pressure}`);
            setHudAttribute(nodes['infinite-wave'], 'data-urgent', String(acid));
            text('infinite-elite', eliteAlive ? `Elite ${eliteType}` : nextEliteMs <= 0 ? 'Elite inbound' : `Elite in ${Math.ceil(nextEliteMs/1000)}s`);
            setHudAttribute(nodes['infinite-elite'], 'data-urgent', String(eliteAlive || nextEliteMs < 5000));
            const {cache, sweptXp} = infinite;
            hidden('infinite-cache', !cache && sweptXp === undefined);
            if (cache) {
                const dx = cache.x - game.player.x, dy = cache.y - game.player.y;
                setHudProperty(nodes['infinite-direction'].style, 'transform', `rotate(${Math.atan2(dy, dx).toFixed(2)}rad)`);
                hidden('infinite-direction', false);
                text('infinite-cache-name', 'XP sweep');
                text('infinite-range', `${Math.ceil(Math.hypot(dx,dy)/WORLD_UNITS_PER_METRE)} m · ${Math.ceil(cache.remainingMs/1000)}s`);
            } else if (sweptXp !== undefined) {
                hidden('infinite-direction', true);
                text('infinite-cache-name', 'Shards collected');
                text('infinite-range', `+${sweptXp} XP`);
            }
            hidden('infinite-hunter', !eliteAlive);
            if (eliteAlive) {
                width('infinite-health', infinite.eliteHealth);
                setHudAttribute(nodes['infinite-hunter'], 'aria-valuenow', String(Math.ceil(infinite.eliteHealth * 100)));
            }
        }
        setHudAttribute(statusPanel, 'aria-label', infinite ? 'Infinite survival' : 'Room objective. Full room records are available in Pause.');
        hidden('suit-vitals', game.status === 'complete');
        if (revision !== game.roomRevision) {
            revision = game.roomRevision;
            encounterCues.clear();
            receiptCounts.clear();
            for (const warning of warnings) warning.life = 0;
            buildReveal=0;denialLife=0;deniedPlacementLife=0;denial.hidden=true;setPlacementPreview(renderer,null);
            combatText.clear();
            threats.clear();
            toasts.clear();
            roomPeak = 0; streak = 0; streakWindow = 0; streakCooldown = 0; recentKills.fill(-1);
            for (const entry of slots) {
                entry.denied = 0;
                entry.flash = 0;
            }
        }
        const storyMode = !infinite && isStoryModeGame(game);
        const storyClaim = storyMode && game.storyHoldCombatActions;
        if (nodes.hud.hasAttribute('data-story') !== storyMode) {
            nodes.hud.toggleAttribute('data-story', storyMode);
            layoutDirty = true;
        }
        if (nodes.hud.hasAttribute('data-story-claim') !== storyClaim) {
            nodes.hud.toggleAttribute('data-story-claim', storyClaim);
        }
        syncSeenStory();
        hidden('story-hud', !!infinite || !game.storyRoom || !playing);
        const encounter = game.encounter, encounterRemaining = game.encounterRemaining;
        fighting = playing && (game.enemies.activeCount > 0 || game.boss.snapshot.active);
        const chamberBeat = storyMode && playing ? getChamberBeat(game) : null;
        const overloadQuiet = storyMode && playing ? getOverloadQuiet(game) : null;
        const storyStamp = storyMode && playing && !chamberBeat ? getStoryStamp(game) : null;
        if (storyMode) {
            const pendingPostClear = chamberBeat?.spec.timing === 'post-clear' && chamberBeat.phase === 'prompt' ? 1 : 0;
            const clearedCount = Math.max(game.node.depth, game.expedition.run.completedNodeIds.length - pendingPostClear);
            const truth = storyTruth(clearedCount);
            const passengers = game.status === 'complete' ? '0' : PASSENGERS;
            const nextTruthKey = `${passengers}:${truth.id}`;
            if (renderedTruthKey !== nextTruthKey) {
                const changed = previousTruthId !== '' && previousTruthId !== truth.id;
                previousTruthId = truth.id;
                renderedTruthKey = nextTruthKey;
                nodes['story-status'].innerHTML = `<span class="story-count-label">Passengers alive</span><b id="story-passengers" data-hud-critical>${passengers}</b><span id="story-truth" data-truth="${truth.id}"${changed ? ' data-changed' : ''}>${truthBody(truth)}</span>`;
                layoutDirty = true;
            }
            hidden('story-status', !playing);
        } else {
            renderedTruthKey = '';
            previousTruthId = '';
            // Story text remains authored verbatim; the optional line alone is skippable.
            const storyStatus = conciseStoryStatus(game.storyStatus);
            text('story-status', storyStatus);
            hidden('story-status', playing);
        }
        const cue = playing && !infinite ? encounterCues.update(encounter.beat ?? -1, encounter.canceledReinforcements ?? 0) : '';
        const drill = getAwakeningDrill(game);
        const lesson = !!drill || game.augmentDrillActive || game.coverLessonActive && !game.siege;
        lessonActive = playing && lesson;
        const storyObjective = storyMode ? getStorySector(game)?.objective : undefined;
        const objective = infinite ? '' : encounterCues.reserveResult || game.encounterObjective || cue || getRoomOpening(game)
            || storyObjective
            || combatObjective(game.storyRoom?.templateId, game.storyRoom?.objective ?? '');
        const critical = storyMode ? '' : combatStoryWarning(game.storyRoom);
        let criticalNode = document.getElementById('objective-critical');
        if (!criticalNode) {criticalNode = document.createElement('p');criticalNode.id='objective-critical';criticalNode.setAttribute('data-hud-critical','');nodes['story-hud'].append(criticalNode);}
        if (criticalNode.textContent !== critical) criticalNode.textContent = critical;
        if (criticalNode.hidden !== !critical) criticalNode.hidden = !critical;
        if (chamberBeat) {
            const list = currentPlates(chamberBeat);
            const index = Math.min(platePage, list.length - 1);
            const plate = list[index];
            const reply = resolveBeatReply(chamberBeat);
            const nextKey = `plate:${game.roomRevision}:${chamberBeat.spec.id}:${chamberBeat.phase}:${index}`;
            setHudAttribute(nodes['story-presentation'], 'data-variant', 'plate');
            setHudAttribute(nodes['story-presentation'], 'data-speaker', plate.speaker);
            if (renderedPresentationKey !== nextKey) {
                renderedPresentationKey = nextKey;
                if (storage && reply && plate.speaker === 'purser') {
                    recordHeardStoryLine(storage, loadStoryMemory(storage), reply.id);
                }
                if (chamberBeat.spec.timing === 'post-clear' && chamberBeat.phase === 'prompt' && index === 0) {
                    const guardKey = `beat:${game.roomRevision}:${chamberBeat.spec.id}`;
                    if (paintedPromptKey !== guardKey) {
                        paintedPromptKey = guardKey;
                        paintedPromptAt = performance.now();
                    }
                }
                nodes['story-presentation'].innerHTML = plateBody(plate, index >= list.length - 1);
                layoutDirty = true;
            }
            if (announcedKey !== nextKey) {
                announcedKey = nextKey;
                const spoken = plate.record ? `${plate.name}. ${plate.record.join(' ')}` : `${plate.name}. ${plate.pages[plate.page]}`;
                nodes['story-live'].textContent = spoken;
            }
            hidden('story-presentation', false);
        } else if (storyStamp) {
            const nextKey = `stamp:${storyStamp.text}`;
            setHudAttribute(nodes['story-presentation'], 'data-variant', 'stamp');
            setHudAttribute(nodes['story-presentation'], 'data-speaker', 'hardware');
            if (renderedPresentationKey !== nextKey) {
                renderedPresentationKey = nextKey;
                nodes['story-presentation'].innerHTML = stampBody(storyStamp.text);
                layoutDirty = true;
            }
            if (announcedKey !== nextKey) {
                announcedKey = nextKey;
                nodes['story-live'].textContent = storyStamp.text;
            }
            hidden('story-presentation', false);
        } else {
            renderedPresentationKey = '';
            hidden('story-presentation', true);
        }
        const showLampPrompt = Boolean(overloadQuiet && !overloadQuiet.lampSetDown);
        const showGroundedLamp = Boolean(overloadQuiet?.lampSetDown && overloadQuiet.lampPoint);
        if (showLampPrompt) {
            if (renderedPromptMode !== 'prompt') {
                renderedPromptMode = 'prompt';
                const guardKey = `lamp:${game.roomRevision}`;
                if (paintedPromptKey !== guardKey) {
                    paintedPromptKey = guardKey;
                    paintedPromptAt = performance.now();
                }
                nodes['story-prompt'].removeAttribute('data-grounded');
                nodes['story-prompt'].innerHTML = worldPrompt('lamp', 'Set down work lamp', false);
                const lampAnnounceKey = `lamp-prompt:${game.roomRevision}`;
                if (announcedKey !== lampAnnounceKey) {
                    announcedKey = lampAnnounceKey;
                    nodes['story-live'].textContent = 'Press E to set down work lamp. Enter to skip.';
                }
            }
            projectWorld(renderer, game.player.x, game.player.y, projected, 1.85);
            const px = Number.isFinite(projected.x) ? Math.max(160, Math.min(innerWidth - 160, projected.x)) : innerWidth * 0.5;
            const py = Number.isFinite(projected.y) ? Math.max(72, Math.min(innerHeight - 160, projected.y - 28)) : innerHeight * 0.44;
            nodes['story-prompt'].style.left = `${px}px`;
            nodes['story-prompt'].style.top = `${py}px`;
            hidden('story-prompt', false);
        } else if (showGroundedLamp && overloadQuiet?.lampPoint) {
            if (renderedPromptMode !== 'grounded') {
                renderedPromptMode = 'grounded';
                setHudAttribute(nodes['story-prompt'], 'data-grounded', 'true');
                nodes['story-prompt'].innerHTML = groundedLamp();
            }
            projectWorld(renderer, overloadQuiet.lampPoint.x, overloadQuiet.lampPoint.y, projected, 0.12);
            const visible = Number.isFinite(projected.x) && Number.isFinite(projected.y);
            if (visible) {
                nodes['story-prompt'].style.left = `${projected.x}px`;
                nodes['story-prompt'].style.top = `${projected.y}px`;
            }
            hidden('story-prompt', !visible);
        } else {
            renderedPromptMode = '';
            nodes['story-prompt'].removeAttribute('data-grounded');
            hidden('story-prompt', true);
        }
        syncReadout(s);
        if (game.elapsed < suggestionClock) {
            shownSituation = undefined;
            plateHit = undefined;
        }
        suggestionClock = game.elapsed;
        const situation = playing && !infinite && preferences().masteryHints !== false
            ? getWeaponSituation(game, plateHit && plateHit.until > game.elapsed ? plateHit.id : undefined) : undefined;
        const suggestionKey = situation && `${situation.weapon}:${situation.target?.id ?? ''}`;
        if (!suggestionKey) shownSituation = undefined;
        const suggest = situation && (suggestionKey === shownSituation
            ? suggestionUntil > game.elapsed : (situationCount.get(situation.weapon) ?? 0) < 3);
        text('depth-label', `${(game.storyRoom?.environment ?? ACT_NAMES[Math.min(2, Math.floor(game.node.depth / 4))]).toUpperCase()} · ${String(game.node.depth + 1).padStart(2, '0')} / ${runLength(game.expedition.run.version)}`);
        text('room-name', infinite?.arena ?? ROOM_TEMPLATES[game.node.templateId].name);
        const hazard=getHazardCostLabel(game);
        hidden('room-hazard',!hazard);
        if(hazard) {
            text('hazard-cost',hazard);
            text('hazard-return',roomWagerReward(game));
        }
        const condition=infinite?undefined:getShipCondition(game),state=game.conditionState;
        const conditionPhase=state?.ventLive?'Vent ':condition?.id==='conduit'?(state?.conduitLive?'Live ':'Live in '):'';
        const chip=condition?conditionChip(condition,state?.countdown,conditionPhase):'';
        if(nodes['room-condition'].dataset.chip!==chip){
            nodes['room-condition'].dataset.chip=chip;
            nodes['room-condition'].innerHTML=chip;
        }
        setHudHidden(nodes['room-condition'], !condition);
        const q = game.boss.snapshot;
        hidden('boss-hud', !q.active);
        const phase = q.vulnerable ? 'exposed' : q.phase === 'nest-spawn' ? 'nests' : 'armored';
        text('boss-phase', `${phase.toUpperCase()} · ${Math.ceil(q.phaseRemainingMs / 1000)}s`);
        width('boss-bar', q.health / Math.max(1, q.maxHealth));
        nodes['boss-hud'].classList.toggle('exposed', q.vulnerable);
        for (const node of phases)
            setHudAttribute(node, 'data-active', String(node.dataset.bossPhase === phase));
        const build = game.expedition.build;
        const boons = [...build.mutations, ...equippedAbilities(build).map(abilityKey)];
        const buildKey = boons.map(key => {const {tier,level} = rankOf(build,key); return `${key}:${tier}:${level}:${isHandlingId(key)?build.handlingVariants?.[key]??'':''}`;}).join('|');
        capstones.sync(playing, buildKey+'|'+(build.stationCards??[]).join('|'), build);
        const moduleFits = takeModuleFits(game);
        if (moduleFits) for (const [id, message] of moduleFits) {
            toasts.show(message, boonIcon(MUTATION_CATALOG[id]), 'reward', `boon:${id}`, DIVISIONS[boonMeta(id).division].color, '');
            owned.add(id);
        }
        if (buildKey !== lastBuild) {
            if (buildSeen && boons.length) buildReveal = 2;
            lastBuild = buildKey;
            layoutDirty = true;
            nodes['build-strip'].innerHTML = resonanceReadout(build) + boons.map(key => ownedBoonChip(build,key)).join('');
            // A new expedition drops the previous build. Forget removed ownership so
            // the same boon can announce its successful acquisition on a later run.
            for (const id of owned) if (!build.mutations.some(mutation => mutation === id)) owned.delete(id);
            for (const id of build.mutations) {
                if (buildSeen && !owned.has(id))
                    toasts.show(`${fittedCardName(build,id)} acquired`, boonIcon(MUTATION_CATALOG[id]), 'reward', `boon:${id}`, DIVISIONS[boonMeta(id).division].color, '');
                owned.add(id);
            }
        }
        buildSeen = true;
        text('credits', `${s.credits} CR`);
        const hideEncounter = !playing || game.node.kind === 'boss' || Boolean(chamberBeat || overloadQuiet);
        const wave = encounter.beat !== undefined && encounter.beatCount
            ? `Wave ${encounter.beat + 1}/${encounter.beatCount} · ` : '';
        text('encounter-count', !hideEncounter ? `${wave}${encounterRemaining} remaining` : '');
        if (!chamberBeat && !overloadQuiet) roomPeak = Math.max(roomPeak, encounterRemaining);
        setHudHidden(encounterTrack, hideEncounter || roomPeak === 0);
        const defeated = Math.max(0, roomPeak - encounterRemaining);
        encounterFill.style.width = `${roomPeak ? defeated / roomPeak * 100 : 0}%`;
        setHudAttribute(encounterTrack, 'aria-valuemax', String(roomPeak));
        setHudAttribute(encounterTrack, 'aria-valuenow', String(defeated));
        setHudAttribute(encounterTrack, 'aria-valuetext', `${encounterRemaining} enemies remaining`);
        const abilities = getAbilities(game);
        hidden('ability-bar', !abilities?.slots);
        if (!abilities?.slots) for (const entry of slots) {entry.ability = undefined; entry.installPending = false; entry.motion?.cancel();}
        mastery = playing && !infinite ? getMasteryPreview(game) : null;
        if (abilities?.slots)
            for (const entry of slots)
                updateAbility(entry, abilities.slots[entry.slot], abilities);
        setHudHidden(skipDrill, !playing || !(drill && !drill.confirmation || game.augmentDrillTarget));
        const lessonTarget = drill ? game.enemies.getSnapshot(drill.id)
            : game.augmentDrillTarget ?? (game.coverLessonActive
                ? game.enemies.snapshot.enemies.find(enemy => enemy.health > 0 && enemy.type === 'spitter') : undefined);
        const interrupted = game.broodInterruption;
        const matron = interrupted && game.enemies.getSnapshot(interrupted.id);
        const weaponLesson=!infinite&&preferences().hints!==false?game.weaponLessonPrompt:undefined;
        const lessonDanger=game.enemies.snapshot.enemies.some(enemy=>enemy.meleePhase==='windup'||enemy.windupMs>0
            ||enemy.chargeMs>0||enemy.pod);
        const shutterCallout = shutterImpact?.revision === game.roomRevision && game.elapsed < shutterImpact.until
            ? shutterImpact : undefined;
        const prompts = [game.storyHoldPrompt && 'story-hold',encounterCues.reserveResult && 'objective', shutterCallout && 'shutter', lesson && 'lesson', matron && 'brood', (encounter.pincer || game.siege || game.escortExitOpen || cue === 'ESCORT BROKEN') && 'objective', denialLife > 0 && 'denial',
            weaponLesson && !lessonDanger && 'weapon-lesson', suggest && 'weapon', 'mastery', 'onboarding', 'objective'];
        let prompt = '';
        for (const candidate of prompts) {
            if (!candidate || !playing || infinite && candidate !== 'denial') continue;
            if (candidate === 'mastery' && !masteryHints.visible) continue;
            if (candidate === 'onboarding') {
                onboarding.update(game, abilities, !abilityHints.visible, preferences().hints !== false);
                if (!onboarding.visible) continue;
            }
            prompt = candidate;
            break;
        }
        if (prompt !== 'onboarding') onboarding.update(game, abilities, false, !infinite && preferences().hints !== false);
        masteryHints.suppress(prompt !== 'mastery');
        setHudHidden(denial, prompt !== 'denial');
        if (prompt === 'weapon' && situation && shownSituation !== suggestionKey) {
            shownSituation = suggestionKey;
            suggestionUntil = game.elapsed + 2.2;
            const count = (situationCount.get(situation.weapon) ?? 0) + 1;
            situationCount.set(situation.weapon, count);
            try { storage?.setItem(`containment.weapon-lesson.${situation.weapon}`, String(count)); } catch {}
        }
        const encounterTarget = game.enemies.snapshot.enemies.find(enemy => enemy.health > 0
            && (enemy.champion === 'warden' && !!enemy.stunRemainingMs
                || enemy.champion === 'matron' && !!enemy.broodRemainingMs || enemy.pod));
        const target = prompt === 'lesson' ? lessonTarget : prompt === 'brood' ? matron
            : prompt === 'weapon-lesson' ? weaponLesson?.target : prompt === 'weapon' ? situation?.target : prompt === 'objective' && !game.siege && !encounter.pincer ? encounterTarget : undefined;
        const point = prompt === 'shutter' ? shutterCallout : target;
        const anchor = point && projectWorld(renderer, point.x, point.y, projected, prompt === 'brood' ? 2.65 : 1.4);
        let anchored = anchor && (projected.visible || prompt === 'brood'
            && projected.x > 0 && projected.x < innerWidth && projected.y > 0 && projected.y < innerHeight + 60);
        if (prompt === 'lesson' || prompt === 'weapon-lesson') {
            const key = prompt === 'lesson'
                ? `${game.roomRevision}:${drill ? 'dodge' : game.coverLessonActive ? 'cover' : 'augment'}`
                : `${game.roomRevision}:${weaponLesson?.text}`;
            if (anchored && !shownLessonAnchors.has(key)) {
                shownLessonAnchors.add(key);
                lessonAnchorKey = key;
                lessonAnchorUntil = game.elapsed + 2.2;
            }
            anchored = anchored && key === lessonAnchorKey && game.elapsed < lessonAnchorUntil;
        } else {
            lessonAnchorKey = '';
        }
        const objectiveNode = nodes['room-objective'];
        const aboveBody = !['lesson', 'weapon-lesson', 'weapon'].includes(prompt) && target
            && projectActorBounds(renderer, target.id, target.x, target.y, target.radius, actorBounds)
            ? actorBounds.top - 36 : undefined;
        if (aboveBody !== undefined && aboveBody < 64) anchored = false;
        const coaching = prompt === 'lesson' || prompt === 'weapon-lesson' || prompt === 'weapon';
        const plate = weaponLesson?.target;
        objectiveNode.classList.toggle('plate-key-pulse', prompt==='weapon-lesson' && !!plate && plate.armor>0 && plate.armor<plate.maxArmor*.9);
        const objectiveText = prompt === 'story-hold' ? 'Step off — the charge holds' : prompt === 'shutter' ? 'Shutter broken · lane open' : prompt === 'weapon-lesson' ? weaponLesson?.text ?? '' : prompt === 'weapon' ? situation?.text ?? '' : prompt==='lesson' && game.coverLessonActive && !game.siege ? 'Break the Spitter’s line of sight' : ['lesson','brood','objective'].includes(prompt) ? objective : '';
        // Event banners (a cue, a cut reserve, a coaching line) are drawn as a pictogram, a key cap and a count; the sentence is announced.
        const weaponKey = objectiveText.match(/^(\d) · /)?.[1];
        const iconic = prompt === 'story-hold' ? {picture: pictogramSvg('out'), mark: ''}
            : prompt === 'shutter' ? {picture: pictogramSvg('ram'), mark: ''}
            : prompt === 'weapon' && situation ? {picture: icon(situation.weapon), mark: '', key: weaponKey}
            : prompt === 'weapon-lesson' ? {picture: icon(weaponKey === '5' ? 'rocket' : 'plasma'), mark: '', key: weaponKey}
            : prompt === 'lesson' && game.coverLessonActive && !game.siege ? {picture: pictogramSvg('cover'), mark: ''}
            : prompt === 'objective' || prompt === 'brood' ? (() => {const cue = cuePictogram(objectiveText); return cue && {picture: cue.picture.startsWith('icon:') ? icon(cue.picture.slice(5)) : pictogramSvg(cue.picture), mark: cue.mark};})() : undefined;
        showObjective(objectiveText, iconic);
        objectiveNode.classList.toggle('anchored-objective', !!anchored || coaching);
        objectiveNode.classList.toggle('coaching-objective', coaching);
        if (coaching) {
            // The actors move every tick, but measuring the same caption and bar
            // after HUD writes would synchronously lay out the document again.
            const revision = hudLayoutRevision();
            if (!panelResize || !coachingLayout || coachingLayout.revision !== revision) {
                coachingLayout = {dock: el('action-bar').getBoundingClientRect(),
                    width: objectiveNode.offsetWidth, height: objectiveNode.offsetHeight, revision};
            }
            const {dock, width, height} = coachingLayout;
            const dockTop = dock.top;
            const marine = renderer.playerScreenBounds(game.player.radius);
            let side = '';
            let left = (innerWidth - width) / 2;
            let top = dockTop - height - 12;
            const hasTargetBounds = target && projectActorBounds(renderer, target.id, target.x, target.y, target.radius, actorBounds);
            const clears = (x: number, y: number, body: typeof bounds) =>
                x + width + 8 <= body.left || x >= body.right + 8 || y + height + 8 <= body.top || y >= body.bottom + 8;
            if (anchored && hasTargetBounds) {
                const right = actorBounds.left + actorBounds.right >= marine.left + marine.right;
                const x = right ? actorBounds.right + 24 : actorBounds.left - width - 24;
                const y = (actorBounds.top + actorBounds.bottom - height) / 2;
                if (clears(x, y, marine) && x >= 16 && x + width <= innerWidth - 16 && y >= 24 && y + height <= dockTop - 12) {
                    side = right ? 'right' : 'left';
                    left = x;
                    top = y;
                }
            }
            if (!side) {
                const clearSlot = [left, dock.left, dock.right - width].find(x => x >= 16 && x + width <= innerWidth - 16
                    && clears(x, top, marine) && (!hasTargetBounds || clears(x, top, actorBounds)));
                if (clearSlot !== undefined) left = clearSlot;
                objectiveNode.classList.toggle('coaching-obstructed', clearSlot === undefined);
            } else objectiveNode.classList.remove('coaching-obstructed');
            if (objectiveNode.dataset.leader !== side) objectiveNode.dataset.leader = side;
            objectiveNode.style.left = `${left}px`;
            objectiveNode.style.top = `${top}px`;
        } else {
            coachingLayout = undefined;
            objectiveNode.classList.remove('coaching-obstructed');
        }
        if (!coaching && anchored) {
            objectiveNode.style.left = `${Math.max(155, Math.min(innerWidth - 155, projected.x))}px`;
            objectiveNode.style.top = `${Math.max(32, Math.min(innerHeight - getHudInsets().bottom - 12, aboveBody ?? projected.y - (prompt === 'shutter' ? 85 : 20)))}px`;
        }
        const pref = preferences();
        if (game.status === 'menu' || game.expedition.run.phase === 'starting-boon') explained.clear();
        if (playing && pref.hints !== false && armedBuild) {
            const form = evolutions(armedBuild).weapons[s.weaponId];
            if (form && !explained.has(form.name)) {
                explained.add(form.name);
                toasts.show(`${form.name} · ${form.rule}`, s.weaponId, 'reward', 'form', DIVISIONS[form.division].color);
            }
        }
        const hudText=pref.largeHudText?'large':'standard';
        if(nodes.hud.dataset.hudText!==hudText) {
            nodes.hud.dataset.hudText=hudText;
            layoutDirty=true;
        }
        combatText.setEnabled(pref.combatText !== false);
        combatText.setReduced(pref.combatTextDensity === 'reduced');
        radar.update(game, pref.radar === true && playing);
        const checkpoint = `${game.checkpointStatus}:${game.roomRevision}`;
        if (checkpoint !== lastCheckpoint) {
            if (lastCheckpoint && playing && !infinite) {
                if (game.checkpointWarning)
                    toasts.show(game.checkpointWarning, 'warning', 'warning', 'checkpoint');
                else if (game.checkpointStatus === 'saved')
                    toasts.show('Checkpoint saved', 'check', 'info', 'checkpoint', '', '');
            }
            lastCheckpoint = checkpoint;
        }
        refreshInspection();
        if (layoutDirty) {
            invalidateHudLayout();
            layoutDirty = false;
        }
        if (playing) {
            protect();
            positionHud();
            setHudInsets(renderer, getHudInsets());
            protectPanels();
            updateDockYield(true);
            const flank = encounter.pincer;
            const flankLocations = flank?.state === 'staging'
                ? game.geometry.breaches.filter(breach=>flank.flankers.some(enemy=>enemy.breachId===breach.id))
                    .map(breach=>({x:breach.x,y:breach.y,life:1,kind:'flank' as const,beat:encounter.beat??-1}))
                : [];
            const closed=game.markedClosedEntry;
            const sealedLocation=closed?[{...closed,life:1,kind:'priority' as const,beat:encounter.beat??-1}]:[];
            threats.update(game.enemies.snapshot.enemies, game.player, bounds, game.bullets, q, [...encounterCues.locations,...flankLocations,...sealedLocation], encounterRemaining - encounter.remaining + (encounter.beatRemaining ?? encounter.remaining) <= 3, game.clipHostileLane);
        }
        siegeLabel.update(renderer, playing ? game.siege : null, game.player, bounds, playing ? game.storyHoldGrace : undefined);
        setHudCoachedTarget(renderer, playing ? onboarding.markedEnemyId ?? (prompt === 'weapon' ? situation?.target?.id ?? null : null) : null);
        targetMarkers.update(game, renderer, game.markedClosedEntry?[...encounterCues.locations,{...game.markedClosedEntry,life:1,kind:'priority',beat:encounter.beat??-1}]:encounterCues.locations, onboarding.markedEnemyId, preferences().combatText!==false);
        if (!playing && wasPlaying) {
            updateDockYield(false);
            for (const warning of warnings) warning.life = 0;
            const preserve = game.status === 'paused' || game.status === 'reward' || game.status === 'route';
            clearHudOcclusion(preserve);
            if (!preserve) setHudInsets(renderer, getHudInsets());
            combatText.clear();
            threats.clear();
        }
        wasPlaying = playing;
    }) as HudController;
    // Native input can change equipment between two animation frames.
    hud.refreshReadout = () => { if (!disposed) syncReadout(game.combat.snapshot); };
    hud.effect = (event: HudEffect) => {
        if (disposed || game.status !== 'playing')
            return;
        if (event.type === 'protocol-trigger' && event.protocol) {
            const count = receiptCounts.get(event.protocol);
            receiptCounts.delete(event.protocol);
            capstones.trigger(event.protocol, !!event.firstProtocolTrigger, event.x, event.y, event.protocolNote, event.angle, event.outcome, count);
            return;
        }
        // The first payoff of a card picked this run is named where it lands (at the marine for a restore), as well as on the strip.
        // A card the player already knows is named again, briefly, where it paid or did its job, unless combat text is off or reduced.
        if (event.type === 'card-paid') {
            // A link's receipt names who was paid; the mark that follows it shows how many, as a count, never as a sentence.
            const paid = event.stationReceipt?.recipients ?? event.flightDeckPayment?.recipients;
            if (paid && event.card) receiptCounts.set(event.card.replace(/^boon:/, ''), paid.length);
            if (!event.card || event.stationReceipt) return;
            if (event.card === 'boon:spotter-sight' && event.outcome) {
                const card = event.outcome === 'Staggered mark' ? workStrip.fresh(event.card) : undefined;
                if (card) {
                    queueClosingLesson(game, {id: card.fit, cardName: card.name, text: `${card.name} · ${event.outcome}`});
                    spotterFirst = {revision: game.roomRevision, key: card.fit, outcome: event.outcome};
                } else if (preferences().combatText !== false) {
                    toasts.show(`${SPOTTER_SIGHT.name} · ${event.outcome}`, 'loadout', 'combat', event.card, GUNNERY.color, '');
                }
                return;
            }
            const card = workStrip.fresh(event.card);
            if (card) {
                // The strip's line is now an icon and a number, so the sentence always waits in the Sector Clear Log.
                queueClosingLesson(game, {id: card.fit, cardName: card.name, text: `${card.name} · ${event.outcome ?? 'First payment'}`});
                capstones.card(card.fit, card.name, card.color, event.x, event.y, cardGlyph(event.card), event.outcome, bodiesIn(event.outcome));
                return;
            }
            const pref = preferences(), known = pref.combatText !== false && pref.combatTextDensity !== 'reduced' ? workStrip.familiar(event.card) : undefined;
            if (known) capstones.echo(known.fit, known.name, known.color, event.x, event.y, cardGlyph(event.card), event.outcome, bodiesIn(event.outcome));
            return;
        }
        if (event.shutterBroken) {
            shutterImpact = {x: event.x, y: event.y, until: game.elapsed + 2.4, revision: game.roomRevision};
        }
        combatText.setEnabled(preferences().combatText !== false);
        combatText.setReduced(preferences().combatTextDensity === 'reduced');
        // Identified attacks are read from native snapshots, so death/cancel and
        // Overclock cannot leave a stale timer. Unidentified spawn warnings retain their receipt.
        if (event.type === 'enemy-warning' && event.id === undefined) {
            let warning = warnings.find(entry => entry.life <= 0);
            if (!warning) warning = warnings.reduce((a,b) => a.life < b.life ? a : b);
            const area = event as HudEffect & {radius?: number; targetX?: number; targetY?: number};
            warning.x = event.x; warning.y = event.y;
            warning.targetX = area.targetX ?? event.x; warning.targetY = area.targetY ?? event.y;
            warning.radius = area.radius ?? 32; warning.life = Math.max(.05, (event.durationMs ?? 650) / 1000);
        }
        if (event.type === 'hit' && event.contact === 'armor' && event.targetId !== undefined
            && 'weapon' in event && event.weapon === 'rifle') {
            plateHit = {id: event.targetId, until: game.elapsed + 3};
        }
        combatText.effect({...event, damageElement: getCombatDamageElement(game, event)});
        threats.effect(event, game.player);
        encounterCues.effect(event, game.encounter.beat ?? -1);
        onboarding.effect(event);
        if(event.selfBlast)toasts.show(`Your own blast · ${Math.round(event.selfBlast.radius-event.selfBlast.distance)} inside radius`, 'warning', 'warning', 'self-blast', '', '');
        if (event.rocketUnarmed) showDenial('Inside arming distance');
        if (event.lethal && (event.type === 'hit' || event.type === 'acid' || event.contact)) {
            const id = event.targetId ?? event.id;
            if (id !== undefined && !recentKills.includes(id)) {
                recentKills[killCursor++ % recentKills.length] = id;
                streak = streakWindow > 0 ? streak + 1 : 1; streakWindow = 1;
                if (streak >= 3 && streakCooldown <= 0) {
                    toasts.show(`Swarm broken · ${streak} down`, 'combat', 'combat', 'multikill', '', `\u00d7${streak}`); streakCooldown = 2;
                }
            }
        }
        if (event.type === 'pickup' && !isInfiniteGame(game))
            toasts.show('Supplies collected', 'credits', 'reward', 'pickup', '', '');
        if (event.type === 'ability' && event.ability) {
            masteryHints.effect(event.ability);
            const entry = slots.find(s => s.slot === event.ability!.slot);
            if (!entry)
                return;
            if (event.ability.denial === 'empty') {
                if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
                    entry.motion?.cancel();
                    entry.motion = entry.node.animate([{transform:'translateY(0)'},{transform:'translateY(2px)'},{transform:'translateY(0)'}], {duration:220,easing:'ease-in-out'});
                }
                const now = performance.now();
                if (now - emptyHintAt >= 8000) {
                    emptyHintAt = now;
                    emptySlotCues.get(game)?.();
                    if (preferences().hints !== false) toasts.show('No ability installed. Draft one from a Cache.', 'loadout', 'warning', 'empty-slot', '', '');
                }
                return;
            }
            if (getAbilities(game)?.slots?.[entry.slot]?.id !== event.ability.ability) return;
            if (event.ability.phase === 'denied') {
                entry.denied = .32;
                entry.flash = 0;
                entry.node.dataset.flash = 'false';
                entry.node.dataset.state = 'denied';
                const reason = event.ability.denial as string | undefined;
                entry.denial = reason==='blocked' ? entry.slot==='overdrive'&&getAbilities(game)?.overdrive.roomLimited ? (isInfiniteGame(game) ? 'Next level' : 'Next room') : entry.slot==='power' ? 'Need clear ground' : 'Unavailable' : ({cooldown:'Recharging',casting:'Casting','no-charge':'No charge','no-rig':'No ability installed','no-target':'No target'} as Record<string,string>)[reason??'no-charge'] ?? 'No target';
                let cursorReason=entry.denial;
                let attempted=pointerKnown?placementPointer(renderer,game,aimPointerX,aimPointerY):null;
                if(Number.isFinite(event.ability.targetX)&&Number.isFinite(event.ability.targetY)) {deniedAim.x=event.ability.targetX!;deniedAim.y=event.ability.targetY!;attempted=deniedAim;}
                if(reason==='blocked'&&entry.slot==='power'&&readPlacementPreview(game,attempted,deniedPlacement)) {
                    deniedPlacement.valid=false;
                    deniedPlacement.intent='denied';
                    for(let i=0;i<deniedPlacement.pointCount;i++)deniedPlacement.points[i].valid=false;
                    cursorReason=deniedPlacement.reason??'Need clear ground';
                    deniedPlacement.reason=cursorReason;deniedPlacementLife=.95;
                    setPlacementPreview(renderer,deniedPlacement);
                }
                entry.denial = 'Unavailable';
                showDenial(cursorReason);
                entry.value.textContent = entry.denial;
            }
            if (event.ability.phase === 'ready' || event.ability.phase === 'overdrive-ready') {
                entry.flash = entry.slot === 'overdrive' ? 0 : .22;
                entry.node.dataset.flash = 'true';
            }
            if (event.ability.phase === 'overdrive-ready')
                toasts.show('Overdrive ready', event.ability.ability, 'reward', 'overdrive', '', '');
            else if (entry.slot === 'overdrive' && (event.ability.phase === 'cast' || event.ability.phase === 'impact'))
                toasts.dismiss('overdrive');
            const abilities = getAbilities(game);
            if (abilities?.slots) updateAbility(entry, abilities.slots[entry.slot], abilities);
        }
    };
    hud.tick = (dt: number) => {
        if (disposed)
            return;
        const elapsed = Number.isFinite(dt) ? Math.max(0, Math.min(dt, .1)) : 0;
        const handedOff = takeHandedOffLessonIds(game);
        if (handedOff) {
            capstones.retireHandedOff(handedOff);
            for (const id of handedOff) workStrip.acknowledgeReceipt(id);
        }
        if (spotterFirst) {
            const {key, revision, outcome} = spotterFirst;
            spotterFirst = undefined;
            if (!handedOff?.has(key) && game.status === 'playing' && game.roomRevision === revision && preferences().combatText !== false) {
                const visible=toasts.show(`${SPOTTER_SIGHT.name} · ${outcome}`, 'loadout', 'combat', key, GUNNERY.color, '');
                spotterReading={key,revision,visible,seconds:0};
                workStrip.markShown(key);
            }
        }
        if(spotterReading){
            const entry=spotterReading;
            if(handedOff?.has(entry.key))toasts.dismiss(entry.key);
            if(handedOff?.has(entry.key)||entry.revision!==game.roomRevision||!entry.visible()) spotterReading=undefined;
            else if(game.status==='playing'&&(entry.seconds+=elapsed)>=.9){
                // The icon was seen, not the sentence: the lesson stays queued for the Sector Clear Log.
                spotterReading=undefined;
            }
        }
        if (game.status === 'playing') {encounterCues.tick(elapsed);capstones.tick(elapsed);}
        workStrip.tick(elapsed);
        for (const warning of warnings) warning.life = Math.max(0, warning.life - elapsed);
        buildReveal=Math.max(0,buildReveal-elapsed);
        denialLife=Math.max(0,denialLife-elapsed);deniedPlacementLife=Math.max(0,deniedPlacementLife-elapsed);
        if(!denialLife&&!denial.hidden){denial.hidden=true;setPlacementPreview(renderer,null);}
        refreshInspection();
        streakWindow = Math.max(0, streakWindow - elapsed); streakCooldown = Math.max(0, streakCooldown - elapsed);
        for (const entry of slots) {
            entry.denied = Math.max(0, entry.denied - elapsed);
            entry.flash = Math.max(0, entry.flash - elapsed);
            if (!entry.flash && entry.node.dataset.flash === 'true')
                entry.node.dataset.flash = 'false';
        }
        if (game.status !== 'playing') {
            denial.hidden=true;denialLife=0;deniedPlacementLife=0;powerAim=false;setPlacementPreview(renderer,null);
            combatText.clear();
            threats.clear();
            abilityHints.tick(bounds, false);
            return;
        }
        if(lessonActive && !powerAim) setPlacementPreview(renderer,null);
        else if(deniedPlacementLife>0) setPlacementPreview(renderer,deniedPlacement);
        else {
            const snapshot=getAbilities(game),power=snapshot?.slots?.power;
            const casting=snapshot?.slots&&(Object.values(snapshot.slots).some(slot => (slot?.castRemainingMs ?? 0) > 0));
            const aiming=(powerAim||pointerActive&&!autoCasting(game))&&power&&power.charges>0&&!casting&&!snapshot?.dashing;
            placement.intent=powerAim?'aiming':'idle';
            setPlacementPreview(renderer,aiming&&readPlacementPreview(game,pointerKnown?placementPointer(renderer,game,aimPointerX,aimPointerY):null,placement)?placement:null);
        }
        hud.refreshReadout();
        hpDelay = Math.max(0, hpDelay - elapsed);
        armorDelay = Math.max(0, armorDelay - elapsed);
        if (!hpDelay)
            hpGhost = Math.max(health, hpGhost - elapsed * 45);
        if (!armorDelay)
            armorGhost = Math.max(armor, armorGhost - elapsed * 55);
        width('hp-lag', hpGhost / 100);
        width('armor-lag', armorGhost / Math.max(1, maxArmor));
        protect();
        masteryHints.tick(renderer, game.status==='playing' ? mastery : null, !lessonActive && preferences().masteryHints !== false, elapsed);
        const marked = onboarding.markedEnemyId;
        const markedEnemy = marked === null ? undefined : game.enemies.getSnapshot(marked);
        const anchor = markedEnemy && projectWorld(renderer, markedEnemy.x, markedEnemy.y, projected, 1.5);
        onboarding.tick(elapsed, bounds, onboardingObstacles, anchor?.visible ? anchor : undefined);
        abilityHints.tick(bounds, true);
        const committedBodies = [], allBodies = [];
        const protectAggregate = combatText.needsAggregateClearance;
        for (const enemy of game.enemies.snapshot.enemies) {
            const committed = enemy.pendingAttack || enemy.windupMs > 0 || enemy.chargeMs > 0 ||
                enemy.meleePhase === 'windup' || enemy.meleePhase === 'strike';
            if (enemy.health <= 0 || !committed && !protectAggregate) continue;
            const body = {id: enemy.id, left: 0, right: 0, top: 0, bottom: 0};
            if (!projectActorBounds(renderer, enemy.id, enemy.x, enemy.y, enemy.radius, body)) continue;
            if (committed) committedBodies.push(body);
            if (protectAggregate) allBodies.push(body);
        }
        combatText.tick(elapsed, bounds, committedBodies, allBodies);
        threats.tick(elapsed);
        toasts.tick(elapsed);
    };
    hud.advanceStory = (fromKeyE = false) => {
        if (disposed || !isStoryModeGame(game) || game.status !== 'playing') return false;
        const beforeStatus = game.status;
        const beat = getChamberBeat(game);
        if (beat) {
            if (fromKeyE && beat.spec.timing === 'post-clear' && beat.phase === 'prompt' && platePage === 0) {
                const expectedKey = `beat:${game.roomRevision}:${beat.spec.id}`;
                if (paintedPromptKey !== expectedKey || performance.now() - paintedPromptAt < 300) return true;
            }
            const list = currentPlates(beat);
            if (platePage < list.length - 1) {
                platePage++;
                storyHooks?.onCue?.('select');
                hud();
                return true;
            }
            const cue = beat.phase === 'prompt' ? beat.spec.cue : 'confirm';
            const acted = interactStory(game);
            if (acted) {
                storyHooks?.onCue?.(cue);
                syncSeenStory();
                hud();
                if (game.status !== beforeStatus) storyHooks?.onScreenChange?.();
            }
            return acted;
        }
        const quiet = getOverloadQuiet(game);
        if (quiet && !quiet.lampSetDown) {
            if (fromKeyE) {
                const expectedKey = `lamp:${game.roomRevision}`;
                if (paintedPromptKey !== expectedKey || performance.now() - paintedPromptAt < 300) return true;
            }
            const acted = interactStory(game);
            if (acted) {
                storyHooks?.onCue?.('slot-click');
                hud();
            }
            return acted;
        }
        return false;
    };
    hud.skipStoryBeat = () => {
        if (disposed || !isStoryModeGame(game) || game.status !== 'playing') return false;
        const beforeStatus = game.status;
        const beat = getChamberBeat(game);
        if (beat) {
            const list = currentPlates(beat);
            if (beat.phase === 'resolved' && platePage >= list.length - 1) return hud.advanceStory(false);
            skipStory(game);
            storyHooks?.onCue?.('back');
            syncSeenStory();
            hud();
            if (game.status !== beforeStatus) storyHooks?.onScreenChange?.();
            return true;
        }
        if (getOverloadQuiet(game)) {
            skipStory(game);
            storyHooks?.onCue?.('confirm');
            syncSeenStory();
            hud();
            if (game.status !== beforeStatus) storyHooks?.onScreenChange?.();
            return true;
        }
        return false;
    };
    hud.dispose = () => {
        if (disposed)
            return;
        disposed = true;
        nodes['story-presentation'].removeEventListener('pointerdown', stopStoryPointer);
        nodes['story-presentation'].removeEventListener('click', onStoryClick);
        forgetUnreadCards(game);
        document.removeEventListener('keydown',onKey);document.removeEventListener('keyup',onKey);document.removeEventListener('pointermove',onPointer);window.removeEventListener('blur',onBlur);window.removeEventListener('resize',onBlur);
        denial.remove();setPlacementPreview(renderer,null);
        combatText.dispose();
        threats.dispose();
        siegeLabel.dispose();
        targetMarkers.dispose();
        toasts.dispose();
        capstones.dispose();
        workStrip.dispose();
        radar.dispose();
        panelResize?.disconnect();
        clearHudOcclusion(); setHudInsets(renderer, getHudInsets());
        masteryHints.dispose(); skipDrill.remove(); onboarding.dispose(); abilityHints.dispose(); encounterTrack.remove(); activeDial.remove(); dashActiveDial.remove();
    };
    return hud;
}
