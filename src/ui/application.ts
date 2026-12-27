import type {InfiniteAssists} from '../game/infinite/types';
import {RECIPE_PREFERENCE_KEY} from './fieldRecord';
import {parseNextGoal} from './repeatCore';
import type {PerformanceSample} from '../../scripts/nextgen/debug';
import { app, el } from './shell';
import { CampaignHud } from './campaign/CampaignHud';
import { createHud } from './hud/Hud';
import { createScreens } from './screens/ScreenManager';
import {prepareInterface, type showStartup} from './loading/Startup';
import { systemScreen } from './screens/initialTemplates';
import { createSettings } from './settings';
import {startInfinite, getUiPreferences, getAbilities, forwardAudioEffect, playUiCue, playPresentationCue, syncAudioDirector, cameraEffect, setHudInsets} from './gameAdapter';
import type {RigId} from '../game/abilities/contract';
import {GameFeel} from './feel';
import {configureIntegratedRenderer, presentationCameraBeat} from './integrationPresentation';
import {PresentationBeats} from './hud/beats/PresentationBeats';
import { loadAudioPreferences } from '../game/audio/preferences';
import { FramePacer, FrameDiagnostics } from '../render/FrameBudget';
import {NativeFrameSamples} from './performance';
import { HitConfirmation } from './hud/HitConfirmation';
import { captureWeaponPointer } from '../WeaponHud';
import { getHudInsets, invalidateHudLayout } from './hud/layout';
import { installFullscreen } from './fullscreen';
import { positionHudPanels } from '../HudLayout';
import { DepthGame, type GameEffect, type GameInput } from '../DepthGame';
import { preloadAssets } from '../render/assets';
import type { DepthRenderer } from '../render/DepthRenderer';
import { InputController } from '../InputController';
import { AudioSystem } from '../game/audio/AudioSystem';
import { WebGLRenderer } from 'three';
import type { WeaponId } from '../game/combat/types';
import { projectWorld } from './gameAdapter';
/** Passive diagnostics keep the normal RAF pipeline only with both explicit query opt-ins. */
export function debugLiveObservation(search: string): boolean {
    const query = new URLSearchParams(search);
    return query.get('debug') === '1' && query.get('playtest-live') === '1';
}
/** A diagnostic seed makes the same opening deal reproducible across launches. */
export function debugRunSeed(search: string): number | undefined {
    const query = new URLSearchParams(search), raw = query.get('seed');
    if (query.get('debug') !== '1' || raw === null || !/^\d+$/.test(raw)) return undefined;
    const seed = Number(raw);
    return Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff ? seed : undefined;
}
// The first hit otherwise compiles projectile, damage and kill handling on
// the same frame as the first ragdoll. Use the ready-to-fire preset so the
// throwaway game needs no draft, input controller, storage or audio.
function prepareFirstContact(renderer: DepthRenderer): void {
    const impacts: GameEffect[] = [];
    const practice = new DepthGame(event => {
        if (event.type === 'hit' || event.type === 'corpse') impacts.push(event);
    });
    practice.newRun(1729, {version: 2, rig: 'arc'});
    const {x, y} = practice.player;
    practice.enemies.spawn('crawler', x + 62, y);
    const shot = {x: 0, y: 0, angle: 0, fire: true, autoAim: false};
    // Cover the weapon draw and one close-range blast, bounded even if it misses.
    for (let i = 0; i < 4 && !practice.kills; i++) practice.update(50, shot);
    renderer.prepareContactEffects(practice.geometry, impacts);
}

/** Initialize assets, game, input and graphics recovery. */
export async function bootstrap(startup: ReturnType<typeof showStartup>) {
    const fail = (title: string, message: string) => {
        app.innerHTML = `<div class="system-layer">${systemScreen(title, message, {id: 'system-retry', label: 'Try again'})}</div>`;
        el('system-retry').addEventListener('click', () => location.reload());
    };
    // Keep Pause at its normal anchor. A close-up of a hand or helmet
    // should never drive the hidden combat panels across the screen.
    const offscreen = {left:-200, top:-200, right:-200, bottom:-200};
    function positionHud() {
        positionHudPanels(game.inScene ? offscreen : renderer.playerScreenBounds(game.player.radius), innerWidth, innerHeight);
        setHudInsets(renderer, getHudInsets());
    }
    let storage: Storage | null = null;
    try {
        storage = localStorage;
    }
    catch { }
    const audioPreferences = loadAudioPreferences(storage);
    const audio = new AudioSystem({ master: audioPreferences.muted ? 0 : audioPreferences.master, music: .38, effects: .8 });
    let assetRenderer: InstanceType<typeof WebGLRenderer>;
    // Let the browser and OS choose the adapter on multi-GPU desktops.
    try {assetRenderer=new WebGLRenderer({canvas:el('world') as HTMLCanvasElement,antialias:false,alpha:false,stencil:true});}
    catch {fail('3D graphics unavailable', 'Open this game in a browser with WebGL 2 enabled.');throw new Error('WebGL renderer unavailable');}
    const audioWait = startup.audioWait(audioPreferences.muted || !audioPreferences.master);
    let renderer: DepthRenderer;
    try {
        const [{DepthRenderer}, pickupTemplates] = await Promise.all([
            import('../render/DepthRenderer'),
            preloadAssets(fraction => startup.assets('models', fraction), assetRenderer),
            prepareInterface(fraction => startup.assets('art', fraction)),
            audio.preload(fraction => startup.assets('audio', fraction), audioWait.skip).finally(audioWait.close),
        ]);
        startup.report(30, 'Preparing graphics', 'Building the ship and its lighting…');
        renderer = new DepthRenderer(el('world') as HTMLCanvasElement, assetRenderer, pickupTemplates);
        configureIntegratedRenderer(renderer);
    } catch (error) {
        audioWait.close();
        audio.destroy();
        assetRenderer.dispose();
        fail('Loading interrupted', 'The game could not finish loading. Check your connection and try again.');
        throw error;
    }
    const marker = document.createElement('div');
    marker.id = 'hit-confirmation';
    marker.hidden = true;
    marker.setAttribute('aria-hidden', 'true');
    app.append(marker);
    const confirmation = new HitConfirmation(marker);
    let pointer: {x:number;y:number}|undefined;
    let trackingAssist = false;
    const projected = {x:0,y:0,visible:false};
    function trackAim() {
        const target = input.assistedTarget;
        if (target) {
            trackingAssist = true;
            projectWorld(renderer,target.x,target.y,projected);
            confirmation.point(Math.max(24,Math.min(innerWidth-24,projected.x)),Math.max(24,Math.min(innerHeight-24,projected.y)));
        } else if (trackingAssist) {
            if (!pointer && game.status === 'playing' && (confirmation.showingContact || game.combat.isReloading)) return;
            trackingAssist = false;
            if (pointer) confirmation.point(pointer.x,pointer.y);
            else confirmation.clearPoint();
        }
    }
    for (const event of ['pointermove', 'pointerdown'] as const)
        renderer.canvas.addEventListener(event, e => {
            if (e.pointerType !== 'mouse') return;
            pointer={x:e.clientX,y:e.clientY};
            if (!trackingAssist) confirmation.point(e.clientX, e.clientY);
        });
    let uiEffect: (event: GameEffect) => void = () => { };
    const settings = createSettings({renderer, audio, storage});
    settings.apply();
    const feel = new GameFeel();
    let beats: PresentationBeats | null = null;
    let presentationEnabled = new URLSearchParams(location.search).get('debug') !== '1' || debugLiveObservation(location.search);
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const timingContext = {dashing: false, critical: false, remaining: 0};
    const feelContext = () => {
        timingContext.dashing = getAbilities(game)?.dashing ?? false;
        timingContext.critical = game.combat.snapshot.health <= 25;
        timingContext.remaining = game.encounterRemaining;
        return timingContext;
    };
    const effect = (e: GameEffect) => {
        uiEffect(e);
        if (e.type === 'sync-corpse') {
            renderer.syncCorpse(e.id!, e.x, e.y);
            return;
        }
        renderer.effect(e);
        forwardAudioEffect(audio, e, game.player);
        if (presentationEnabled) {
            const before = feel.snapshot;
            feel.setEnabled(!motion.matches);
            feel.effect(e, feelContext());
            presentationCameraBeat(renderer, before, feel.snapshot, settings.effectiveGraphicsOptions.screenShake, motion.matches);
            cameraEffect(renderer, e, motion.matches ? 0 : settings.effectiveGraphicsOptions.screenShake);
            beats?.effect(e);
        }
        if (e.type === 'shot') {
            confirmation.shot(e.weapon);
        }
        if (e.contact && e.contact !== 'wall' && (e.weapon || e.source !== 'status' && (e.source || e.targetId !== undefined) || e.lethal || e.plateBroken)) {
            const impact = e.weapon && e.type === 'hit' ? projectWorld(renderer, e.x, e.y, projected) : undefined;
            confirmation.confirm(e.contact, !!e.lethal, e, e.weapon, impact?.visible ? impact : undefined);
        }
        if (e.type === 'hurt') {
            const flash = el('hurt-flash');
            flash.getAnimations().forEach(animation => animation.cancel());
            if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
                flash.animate([{opacity: .35 * settings.effectiveGraphicsOptions.flashIntensity}, {opacity: 0}], {duration: 220});
        }
    };
    renderer.onBodyImpact = impact => audio.bodyImpact(impact, game.player);
    const query = new URLSearchParams(location.search);
    const grilleRule = query.get('debug') === '1' ? query.get('recovery-grilles') : null;
    const game = new DepthGame(effect, storage, grilleRule === 'release-only' || grilleRule === 'staged-arc' || grilleRule === 'staged-side'
        ? grilleRule : grilleRule === null ? undefined : grilleRule === '1');
    beats = new PresentationBeats(game, app, cue => playPresentationCue(audio, cue));
    beats.setEnabled(presentationEnabled);
    const pause = () => {
        if (game.status === 'playing') {
            game.pause(); input.reset(); audio.pauseAll();
            if (!document.hidden && document.hasFocus()) playUiCue(audio, 'back');
        } else if (game.status === 'paused' && !document.hidden && !graphicsLost && !screens.graphicsBlocked) {
            game.resume(); audio.resumeAll();
            playUiCue(audio, 'confirm');
        }
        syncScreen();
    };
    try {
        await renderer.prepareExpedition(game.node, startup.report);
        prepareFirstContact(renderer);
        startup.report(100, 'Ready', 'Opening the main menu…');
        await new Promise(requestAnimationFrame);
    }
    catch (error) {
        audio.destroy();
        renderer.dispose();
        fail('Loading interrupted', 'The ship could not be prepared. Check your connection and try again. Your checkpoint is safe.');
        throw error;
    }
    const input = new InputController(game, renderer, (toggle) => { if (game.status === 'playing' || toggle && game.status === 'paused')
        pause(); }, () => !graphicsLost && !screens.graphicsBlocked && !roomRecovering && lastRoom === game.roomRevision && !renderer.roomLoading,
        () => hud.refreshReadout());
    let roomRecovering = true;
    let graphicsLost = false;
    let lastStatus = '', lastRoom = -1;
    const start = (resume = false, retry = false, liaison?:import('../game/roguelike/divisions').CoreDivisionId, recipe?:import('../game/roguelike/stations').StationLinkId, campaign=false) => {
        if(graphicsLost||screens.graphicsBlocked)return;
        void audio.unlock(); audio.resumeAll(); input.reset(); screens.resetSettings();
        let goal: ReturnType<typeof parseNextGoal>;
        // A preset retry starts without the kit station signals need, so a queued goal waits for a new expedition.
        if (recipe) goal={recipe};
        else if (!resume && !(retry && game.expedition.build.rig)) try {
            goal=parseNextGoal(storage?.getItem(RECIPE_PREFERENCE_KEY));
        }catch{}
        const recipePin=goal?.recipe;
        if (resume) {
            if (!game.continueRun()) {playUiCue(audio,'denied');screens.continueFailed();syncHud();return;}
            screens.resumeFieldRun();
            playUiCue(audio,'confirm');
        } else {
            const seed=debugRunSeed(location.search)??crypto.getRandomValues(new Uint32Array(1))[0];
            const options={campaign,liaison,recipePin,launch:screens.launch,outfit:screens.outfit,firstExpedition:screens.firstExpedition};
            if(retry){
                if(!game.retryLoadout(seed,options))return;
            }else game.newRun(seed,options);
            const pinned=!!recipePin&&game.expedition.run.recipePin===recipePin;
            game.setRepeatReturnFit(pinned?goal?.fit:undefined);
            game.setRepeatCore(goal?.core);
            game.setRepeatRecipe(pinned&&goal?.repeat?recipePin:undefined);
            if(goal?.core||pinned)try{storage?.removeItem(RECIPE_PREFERENCE_KEY);}catch{}
            screens.beginFieldRun();
            if (game.status === 'reward' && game.storyRoom) audio.prepareOpening(game.storyRoom.environment);
        }
        feel.reset(); beats?.reset();
        syncScreen(true);
        syncHud();
    };
    captureWeaponPointer(el('pause') as HTMLButtonElement);
    captureWeaponPointer(el('skip-story') as HTMLButtonElement);
    el('pause').addEventListener('click', pause);
    document.querySelectorAll<HTMLButtonElement>('#weapon-picker [data-weapon]').forEach(b => {
        captureWeaponPointer(b);
        b.addEventListener('click', () => {
            if (!roomRecovering && lastRoom === game.roomRevision && !renderer.roomLoading && !graphicsLost) {
                game.switchWeapon(b.dataset.weapon as WeaponId);
                hud.refreshReadout();
            }
            b.blur();
        });
    });
    el('skip-story').addEventListener('click', () => { game.skipStory(); hud(); });
    // END HUD INPUT
    const hud = createHud(game, renderer, positionHud, () => getUiPreferences(game, settings.preferences), storage) as ReturnType<typeof createHud> & {
        effect?: (event: GameEffect) => void;
        tick?: (dt: number) => void;
        dispose?: () => void;
    };
    const story = new CampaignHud(game, renderer, el('hud'), () => screens.reviewDialogue(),
        () => !graphicsLost && !screens.graphicsBlocked && !roomRecovering && lastRoom === game.roomRevision && !renderer.roomLoading,
        () => audio.voicesAvailable);
    uiEffect = e => hud.effect?.(e);
    const reticle = {spreadRadians: 0, bloomRadians: 0, reloadProgress: 0, reloading: false, playing: false};
    let benchmarkListener:((sample:PerformanceSample)=>void)|undefined;
    const benchmarkSample:PerformanceSample={frame:0,updateStart:0,update:0,render:0,hud:0,audio:0};
    function syncReticle(): void {
        const combat = game.combat.snapshot;
        trackAim();
        reticle.spreadRadians = game.combat.nextShotGeometry.spreadRadians;
        reticle.reloadProgress = combat.reloading ? 1 - combat.reloadRemainingMs / Math.max(1, combat.reloadDurationMs) : 0;
        reticle.reloading = combat.reloading;
        reticle.playing = game.status === 'playing' && !game.inScene && !graphicsLost && !roomRecovering && !renderer.roomLoading;
        confirmation.snapshot(reticle);
    }
    function syncHud(): void {
        syncAudio();
        hud();
        syncReticle();
    }
    const deployInfinite = (rig: RigId, seed: number, assists: InfiniteAssists) => {
        if (graphicsLost || screens.graphicsBlocked) return;
        if (!startInfinite(game, rig, seed, assists)) {playUiCue(audio, 'denied'); return;}
        void audio.unlock();
        audio.resumeAll();
        playUiCue(audio, 'confirm');
        input.reset();
        screens.resetSettings();
        feel.reset();
        beats?.reset();
        syncScreen(true);
        syncHud();
    };
    const pacer = new FramePacer(), diagnostics = new FrameDiagnostics(), nativeFrameSamples = new NativeFrameSamples();
    function selectRoom() {
        if (lastRoom === game.roomRevision) return false;
        feel.reset();
        renderer.loadRoom(game.node);
        lastRoom = game.roomRevision;
        return true;
    }
    // A native route or restart already has a complete world. Present its
    // initial camera pose before releasing the screen and accepting aim input.
    function presentRoom() {
        if (graphicsLost || renderer.roomLoading || !selectRoom()) return;
        renderer.motion.reset();
        if (game.status !== 'menu') renderer.render(game, 0);
        if (game.status === 'playing') positionHud();
        roomRecovering = false;
        pacer.reset();
    }
    const syncViewportLayout = () => {
        renderer.resize();
        invalidateHudLayout();
        if (game.status === 'playing' && !graphicsLost && !renderer.roomLoading && !roomRecovering) positionHud();
    };
    installFullscreen({
        onChange: syncViewportLayout,
        onToggle: ok => {
            void audio.unlock();
            playUiCue(audio, ok ? 'toggle' : 'denied');
        },
    });
    const screens = createScreens({ game, renderer, input, audio, confirmation, storage, pause, start, deployInfinite, presentRoom, settings, graphicsLost: () => graphicsLost, recovering: () => roomRecovering || lastRoom !== game.roomRevision || renderer.roomLoading });
    function syncAudio(): void {
        const audioStarted=benchmarkListener?performance.now():0;
        const loading = roomRecovering || lastRoom !== game.roomRevision || renderer.roomLoading;
        syncAudioDirector(audio, game, {paused: game.status === 'paused' || graphicsLost || document.hidden, loading});
        // Reload/switch/death transitions have no separate UI sound path.
        audio.syncCombat(game.combat.snapshot);
        if(benchmarkListener)benchmarkSample.audio+=performance.now()-audioStarted;
    }
    function syncScreen(force = false) { syncAudio(); if (graphicsLost || screens.graphicsBlocked || !beats?.blocking) screens.syncScreen(force); }
    renderer.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); graphicsLost = true; game.pause(); input.reset(); audio.pauseAll(); syncScreen(true); });
    renderer.canvas.addEventListener('webglcontextrestored', () => { graphicsLost = false; settings.apply(); syncScreen(true); });
    window.addEventListener('resize', syncViewportLayout);
    let hudTime = 0, hudLastMs = 0, hudTotalMs = 0, hudSamples = 0;
    let presentationFrozen = false;
    const advancePresentation = (dt: number) => {
        beats?.tick(dt);
        beats?.position(renderer.playerScreenBounds(game.player.radius));
        hud.tick?.(dt);
        story.present(motion.matches, settings.effectiveGraphicsOptions.flashIntensity);
        const playing = game.status === 'playing' && !graphicsLost && !renderer.roomLoading && !roomRecovering;
        if (playing) syncReticle();
        confirmation.update(dt, playing);
    };
    let heldRevision = -1;
    let heldBuild: typeof game.expedition.build | undefined;
    let intermissionTime = 0;
    // A disconnected device can close the context even after a successful
    // unlock. Re-acquire synchronously on the next real desktop gesture.
    const recoverAudio = () => {
        if (audio.needsGesture && !document.hidden) void audio.unlock();
    };
    window.addEventListener('pointerdown', recoverAudio, true);
    window.addEventListener('keydown', recoverAudio, true);
    document.addEventListener('visibilitychange', () => {heldRevision = -1; pacer.reset(); syncAudio();});
    Object.defineProperty(window, '__containmentPerformance', { get: () => ({
        ...diagnostics.snapshot, quality: renderer.qualityTier,
        drawCalls: renderer.renderer.info.render.calls,
        triangles: renderer.renderer.info.render.triangles,
        geometries: renderer.renderer.info.memory.geometries,
        textures: renderer.renderer.info.memory.textures, graphicsLost,
        debugFixedStep: (window as Window & {__containmentDebug?: {stepPerformance?: unknown}}).__containmentDebug?.stepPerformance,
        nativeUpdateRenderMs: nativeFrameSamples.snapshot,
        hudMs: {last: hudLastMs, average: hudSamples ? hudTotalMs / hudSamples : 0, samples: hudSamples},
    }) });
    let controlsForStep: GameInput | undefined;
    const stepSimulation = (ms: number) => {
        // Resolve pointer picking and aim assist once per batch of ticks. Display-only
        // frames never consume input. Key/mouse events still arrive independently.
        controlsForStep ??= input.read();
        trackAim();
        if (pacer.highRefresh && game.status === 'playing') renderer.motion.remember(game);
        game.update(ms, controlsForStep);
    };
    function frame(now: number) {
        requestAnimationFrame(frame);
        if (document.hidden)
            return;
        const combat = game.status === 'playing' && !roomRecovering && !renderer.roomLoading && !graphicsLost;
        const elapsed = pacer.sample(now, combat, renderer.frameQueue);
        if (elapsed === null)
            return;
        // The title art and its drawers are event/CSS driven. Keep sampling the
        // pacer so a click starts with a normal timestep, even after a long idle.
        if (game.status === 'menu' && lastStatus === 'menu' && lastRoom === game.roomRevision
            && !roomRecovering && !renderer.roomLoading && !screens.graphicsBlocked && !graphicsLost) {
            renderer.presentSpecimen(screens.specimen, elapsed, motion.matches);
            return;
        }
        const dt = Math.min(.05, elapsed), started = performance.now();
        benchmarkSample.audio=0;benchmarkSample.hud=0;
        if(lastStatus!==game.status&&(game.status==='menu'||game.status==='dead'||game.status==='complete')){
            audio.endCombatPreparation();
        }
        // Changes outside the screen actions still settle before the next input sample.
        if (selectRoom()) roomRecovering = true;
        const blocked = graphicsLost || renderer.roomLoading;
        const graphicsHeld = screens.graphicsBlocked;
        const recovering = roomRecovering;
        const audioStarted=benchmarkListener?performance.now():0;
        syncAudioDirector(audio, game, {paused: game.status === 'paused' || graphicsLost, loading: blocked || recovering});
        audio.syncCombat(game.combat.snapshot);
        if(benchmarkListener)benchmarkSample.audio+=performance.now()-audioStarted;
        // A hold skips simulation. InputController still receives physical releases,
        // pointer motion and blur, and its next read uses the settled room camera.
        const wasDestroyed = game.campaign?.destroyed;
        if (!blocked && !recovering && !graphicsHeld) {
            controlsForStep = undefined;
            if (presentationFrozen) game.update(dt * 1000, input.read());
            else {
                feel.setEnabled(presentationEnabled && !motion.matches);
                feel.advance(dt * 1000, feelContext(), stepSimulation);
            }
        }
        if (!presentationFrozen && pacer.highRefresh && !blocked && !recovering && !graphicsHeld && game.status === 'playing')
            renderer.motion.present(game, feel.interpolation);
        else renderer.motion.reset();
        // The blast retires the checkpoint before the last shots finish. Settle
        // the run on that same frame, even if the player leaves during the ending.
        if (screens.graphicsBlocked || (!wasDestroyed && game.campaign?.destroyed)) syncScreen();
        beats?.sync();
        const updated = performance.now();
        if (!blocked) {
            // Offline title plates need no world draw; recovery still settles normally.
            if (game.status !== 'menu') {
                if (game.status === 'playing' && (recovering || lastStatus !== 'playing')) {
                    syncScreen();
                    syncHud();
                }
                // Keep UI, input, audio and recovery live independently of the 3D backdrop.
                // Let death poses, return marks and effects finish behind the draft.
                const betweenRooms = game.status === 'reward' || game.status === 'route';
                const delta = recovering ? 0 : dt * feel.renderScale;
                intermissionTime = betweenRooms && lastStatus === game.status && !recovering
                    ? intermissionTime + delta : 0;
                const still = game.status === 'paused' || (betweenRooms && intermissionTime >= 2
                    && !game.bullets.length && !game.enemies.activeCount && renderer.intermissionSettled);
                if (!still || recovering || graphicsHeld || lastStatus !== game.status ||
                    heldRevision !== renderer.presentationRevision || heldBuild !== game.expedition.build) {
                    renderer.render(game, delta, false,
                        !recovering && !graphicsHeld && game.status === 'playing' ? elapsed * 1000 : undefined, pacer.fastDisplay);
                    heldRevision = still && !recovering && !graphicsHeld && lastStatus === game.status
                        ? renderer.presentationRevision : -1;
                    heldBuild = game.expedition.build;
                }
                if (game.status === 'playing')
                    positionHud();
            }
            roomRecovering = false;
            if (recovering)
                pacer.reset();
        }
        else
            roomRecovering = true;
        // Project pooled UI from the camera's current rendered pose, including follow-camera moves.
        advancePresentation(blocked || recovering || presentationFrozen ? 0 : dt);
        const loading = el('room-loading'), hideLoading = !blocked || game.status !== 'playing';
        if (loading.hidden !== hideLoading) loading.hidden = hideLoading;
        if (renderer.canvas.getAttribute('aria-busy') !== String(blocked))
            renderer.canvas.setAttribute('aria-busy', String(blocked));
        // The archive can also be opened from a debrief.
        renderer.presentSpecimen(blocked || graphicsHeld ? undefined : screens.specimen, dt, motion.matches);
        const rendered = performance.now();
        const statusChanged = lastStatus !== game.status && !beats?.blocking;
        if (statusChanged) {
            lastStatus = game.status;
            syncScreen();
        }
        hudTime += dt;
        // Establish the initial build and clear any outgoing combat HUD once
        // before the title goes idle, preserving first-pick feedback.
        if (hudTime > .08 || (statusChanged && game.status === 'menu')) {
            hudTime = 0;
            const hudStarted = performance.now();
            syncHud();
            hudLastMs = performance.now() - hudStarted;
            benchmarkSample.hud=hudLastMs;
            hudTotalMs += hudLastMs;
            hudSamples++;
        }
        diagnostics.record(elapsed * 1000, updated - started, rendered - updated);
        nativeFrameSamples.record(rendered - started);
        if(benchmarkListener){benchmarkSample.frame=elapsed*1000;benchmarkSample.updateStart=started;benchmarkSample.update=updated-started;benchmarkSample.render=rendered-updated;benchmarkListener(benchmarkSample);}
    }
    lastRoom = game.roomRevision;
    syncScreen(true);
    requestAnimationFrame(frame);
    // Explicit opt-in only: fixed-step visual review of the real production game.
    if (new URLSearchParams(location.search).get('debug') === '1') {
        const { installDebug } = await import('../../scripts/nextgen/debug');
        const liveObservation = debugLiveObservation(location.search);
        presentationFrozen = !liveObservation;
        installDebug(game, renderer, () => { beats?.sync(); syncScreen(); syncHud(); }, () => { lastRoom = game.roomRevision; roomRecovering = true; }, event => uiEffect(event as GameEffect), advancePresentation, {
            setEnabled(enabled) {presentationEnabled = enabled; feel.setEnabled(enabled && !matchMedia('(prefers-reduced-motion: reduce)').matches); beats?.setEnabled(enabled);},
            reset() {feel.reset(); beats?.reset();},
            effect(event) {if (event.type === 'beat') beats?.show(event.kind as import('./hud/beats/PresentationBeats').BeatKind); else {feel.effect(event as GameEffect, feelContext()); beats?.effect(event as GameEffect); uiEffect(event as GameEffect);}},
            step(ms, controls, update) {feel.advance(ms, feelContext(), dt => update(dt, controls)); beats?.sync();},
        }, () => input.read(), () => !graphicsLost && !screens.graphicsBlocked && !roomRecovering && lastRoom === game.roomRevision && !renderer.roomLoading, liveObservation, listener=>{benchmarkListener=listener;}, screens.seedFieldRecord, () => audio.inspectAudio());
    }
}
