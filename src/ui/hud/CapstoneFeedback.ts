import {stationMove} from '../stations/gunnery';
import { isStationId, stationSource, isStationLinkId, STATION_LINKS, RETURN_PAD, RETURN_ROUND_MOVES } from '../../game/roguelike/stations';
import type {DepthGame, GameEffect} from '../../DepthGame';
import {boonMeta, DIVISIONS, resonant} from '../../game/roguelike/divisions';
import {MUTATION_CATALOG} from '../../game/roguelike/mutationCatalog';
import type {BuildState} from '../../game/roguelike/types';
import type {DepthRenderer} from '../../render/DepthRenderer';
import {getViewportHeight, getViewportWidth, projectActorBounds, projectWorld, requestCapstoneCue, type ClosingLesson, type ScreenPoint} from '../gameAdapter';
import '../styles/capstone-bursts.css';
import type {CardGlyph} from './cardGlyphs';
import type {ScreenBox} from './weaponInput';
import {invalidateHudLayout} from './layout';
import {setHudHidden} from './dom';
import {pictogramFor, pictogramSvg} from './linkGlyphs';

type Capstone = NonNullable<GameEffect['protocol']>;
type Note = NonNullable<GameEffect['protocolNote']>;
/** What the player just did, in their words: shown once per capstone per run. */
const CAPSTONE_CAUSES: Partial<Record<Capstone,string>> = {
    'bank-warrant':'Wall Bank struck your sight mark',
    'pilot-light':'A mark burned by Thermal lit the next target',
    switchyard:'Your shot arced beside a mark shocked by Power Grid',
    'ice-stitch':'Your shot through a mark chilled by Cryogenics sent ice back toward you',
    'return-stroke':'You dashed away from a shocked enemy: a bolt ran back down your path',
    'deck-vise':'You placed your Power between two enemies',
    'frost-pocket':'Your dash landed beside a chilled enemy',
    'flash-vent':'You vented a reload through a burning enemy',
    icebreaker:'Your dash shattered a frozen enemy',
    backdraft:'Your dash pulled the fire into a blast',
    'jumper-cable':'Your dash carried the charge',
    'body-check':'Your dash launched an enemy caught off balance',
    'flashover':"A frozen enemy died: the pack caught fire",
    'cold-circuit':"Chilling a shocked enemy set off a cold snap",
    'avalanche':"Your launch sent an ice wave down the line",
    'live-fuse':"Fire jumped between shocked enemies",
    'comet-trail':"A burning launch left a trail of fire",
    'short-circuit':"A body slam shocked the pile",
    'thermal-shock':'Burn met chill: steam blast',
    superconductor:'Shock on a chilled enemy leapt onward',
    'brittle-impact':'A chilled enemy shattered on impact',
    'plasma-arc':'Shock on a burning enemy burst into plasma',
    'meteor-slam':'A burning enemy erupted on impact',
    'ground-fault':'A wall slam sent out lightning',
    'demolition-protocol':'Your wall slam planted a charge',
    'zero-kelvin':'A frozen enemy died or shattered: a freeze wave went out',
    firestorm:'Sustained burning called a fire pillar',
    'storm-network':'Your shock chained through the pack',
};
/** A capstone with two outcomes names the one that happened: the simulation says which. */
const NOTED: Partial<Record<Capstone,Partial<Record<Note,readonly [tag: string, cause: string]>>>> = {
    icebreaker:{frozen:['Frozen','Your dash froze a chilled enemy'],shattered:['Shattered','Your dash shattered a frozen enemy'],resisted:['Staggered','Your dash staggered an enemy too heavy to freeze']},
    'body-check':{resisted:['Staggered','Your dash staggered an enemy too heavy to launch']},
};
/** Each capstone pairs a short combat tag with a silhouette drawn at every trigger. */
type MarkShape = 'return-bolt'|'vise-jaws'| 'ice-teeth'|'vent-strokes'|'steam'|'bolt'|'shards'|'orb'|'fan'|'echo'|'in'|'out'|'pillar'|'network'|'flare'|'crystal'|'wave'|'sparks'|'streak'|'cross'|'split'|'crescent'|'clamp'|'ram';
const CAPSTONE_MARKS: Partial<Record<Capstone,readonly [tag: string, shape: MarkShape]>> = {
    'bank-warrant':['Banked target','wave'],
    'pilot-light':['Lit next target','flare'],
    switchyard:['Branched','split'],
    'return-round':['Returned','return-bolt'],
    'ice-stitch':['Iced behind shot','return-bolt'],
    'return-stroke':['Return bolt','return-bolt'],
    'deck-vise':['Vise closed','vise-jaws'],
    'frost-pocket':['Cold landing','ice-teeth'],
    'flash-vent':['Vented','vent-strokes'],
    icebreaker:['Shattered','split'],
    backdraft:['Backdraft','crescent'],
    'jumper-cable':['Charge carried','clamp'],
    'body-check':['Launched','ram'],
    'flashover':['Flashover','flare'],
    'cold-circuit':['Cold snap','crystal'],
    'avalanche':['Avalanche','wave'],
    'live-fuse':['Fire spread','sparks'],
    'comet-trail':['Comet trail','streak'],
    'short-circuit':['Short circuit','cross'],
    'thermal-shock':['Steam blast','steam'],
    superconductor:['Arc leap','bolt'],
    'brittle-impact':['Shatter','shards'],
    'plasma-arc':['Plasma burst','orb'],
    'meteor-slam':['Eruption','fan'],
    'ground-fault':['Ground fault','echo'],
    'demolition-protocol':['Charge planted','in'],
    'zero-kelvin':['Freeze wave','out'],
    firestorm:['Fire pillar','pillar'],
    'storm-network':['Chain','network'],
};
/** The first-use lesson can also live on Sector Clear when there is no combat HUD. */
export function closingProtocolLesson(event: GameEffect, build: BuildState): ClosingLesson | undefined {
    const id = event.protocol;
    if (!id) return;
    const station = id==='return-pad'?RETURN_PAD:STATION_LINKS.find(link => link.id === id);
    const name = station?.name ?? MUTATION_CATALOG[id as keyof typeof MUTATION_CATALOG]?.name;
    if (!name) return;
    const noted = event.protocolNote && NOTED[id]?.[event.protocolNote];
    const outcome = event.outcome ?? noted?.[0] ?? CAPSTONE_MARKS[id]?.[0];
    const action = id === 'return-round' ? RETURN_ROUND_MOVES[build.handlingVariants?.['piercing-rounds'] ?? 'original']
        : id === 'thermal-shock' ? 'Combine burn and chill on the same enemy'
        : station ? stationMove(station.id, build) : noted?.[1] ?? CAPSTONE_CAUSES[id];
    return {id, text: [name, outcome, action].filter(Boolean).join(' · ')};
}

/** Pool size, lifetime and the shortest gap between two marks of the same capstone, so a chain reads as one beat rather than a strobe. */
const BURSTS = 6, BURST_SECONDS = 1.1, BURST_GAP = .3;
/** A capstone's first mark of a run appears at full size and holds this long before the usual fade, so shape, tag and enemy are seen together. */
const FIRST_HOLD = .35, FULL_AT = .45;
/** How long the first-use icon plate stays at the top of the view. */
const CALLOUT_SECONDS = 1.7;
/** The first Return Pad, Return Round or Cold Crossing mark of a run holds a little longer, so its shape is learned. */
const FIRST_TEACH_HOLD = .6;
/** Keep a newly picked card's first tag visible through the impact. */
const CARD_HOLD = .9;
/** First-payoff marks have a pool of their own, so no run of capstone triggers can take one before it is drawn. */
const CARD_MARKS = 6, TAG_ROW = 34;
/** A card the player already knows is named again, smaller and briefly, where it paid or did its job: a pool of three, one new name
 *  at most every half second, so repeats read as a beat each rather than a stream. */
const ECHOES = 3, ECHO_SECONDS = 1, ECHO_GAP = .5;
/** A name already on screen stays drawn until its point is this far past the edge, so a sub-pixel camera drift cannot flicker it. */
const EDGE_SLACK = 12;
const BESIDE_GAP = 12;
type Box = ScreenBox & {id?: number};
const smooth = (from: number, to: number, value: number) => {const t = Math.min(1, Math.max(0, (value - from) / (to - from))); return t * t * (3 - 2 * t);};
/** Order is fixed on arrival. Keep the same side and row across camera motion while they fit. */
type Burst = {
    node: HTMLElement; tag: HTMLElement; half: number; life: number; hold: number; span: number;
    x: number; y: number; point: ScreenPoint; order: number; shift?: number; tagX: number; tagY: number;
    optional?: boolean; shown?: boolean; bodies?: readonly number[]; side?: number; firstFor?: Capstone;
};
type CardTag = Burst & {key: string; glyph: HTMLElement; label: HTMLElement; count: HTMLElement};
/** First payments stay queued through a pause or room change. A payment that moves off screen can follow the marine. */
type CardMark = CardTag & {name: string; room: string; drawn: boolean; moved: boolean; follow: boolean};
type CardRequest = {key: string; name: string; outcome?: string; count?: number; tint: string; x: number; y: number; room: string; order: number; shape: CardGlyph};
/** An echo can give back its turn if it disappears before painting. */
type Echo = CardTag & {painted?: boolean; admittedAt?: number; lastBefore?: number; namedBefore?: number};
function color(node: HTMLElement, id: Capstone) {
    if(id==='return-pad'){
        const {color}=stationSource('flight-deck');
        for(const name of ['--division-a','--division-b'])node.style.setProperty(name,color);
        return;
    }
    if(isStationLinkId(id)){
        const [a,b] = STATION_LINKS.find(link=>link.id===id)!.sources.map(source =>
            isStationId(source) ? stationSource(source) : DIVISIONS[source]);
        node.style.setProperty('--division-a', a.color);
        node.style.setProperty('--division-b', b.color);
        return;
    }
    const {division, partner} = boonMeta(id);
    node.style.setProperty('--division-a', DIVISIONS[division].color);
    node.style.setProperty('--division-b', DIVISIONS[partner ?? division].color);
}
function marker(name: string, markup: string) {
    const node = document.createElement('span');
    node.tabIndex = 0;
    node.setAttribute('aria-label', name);
    node.dataset.label = name;
    node.innerHTML = markup;
    return node;
}
/** Allow for the largest glyph and tabular digits without measuring DOM in combat. */
const tagHalf = (count?: number) => !count || count <= 1 ? 19 : count < 10 ? 32 : 38;
const badge = (count?: number) => count && count > 1 ? `×${Math.min(count, 99)}` : '';

function createBurst(layer: HTMLElement): Burst {
    const node = document.createElement('div'), tag = document.createElement('span');
    node.className = 'capstone-burst';
    node.dataset.worldFx = '';
    node.hidden = true;
    node.append(tag);
    layer.append(node);
    return {node, tag, half: 0, life: 0, hold: 0, span: BURST_SECONDS, x: 0, y: 0,
        point: {x: 0, y: 0, visible: false}, order: 0, tagX: 0, tagY: 0};
}
function createCardTag(layer: HTMLElement, shape: 'card' | 'card-echo'): CardTag {
    const burst = createBurst(layer);
    burst.node.dataset.shape = shape;
    const glyph = document.createElement('b'), label = document.createElement('small'), count = document.createElement('em');
    glyph.className = 'glyph mini';
    glyph.setAttribute('aria-hidden', 'true');
    label.className = 'label sr-only';
    count.className = 'count';
    burst.tag.append(glyph, label, count);
    return {...burst, key: '', glyph, label, count};
}
function setCardTag(mark: CardTag, card: Pick<CardRequest, 'shape' | 'name' | 'outcome' | 'count' | 'tint'>) {
    mark.glyph.dataset.glyph = card.shape;
    mark.label.textContent = card.outcome ? `${card.name} · ${card.outcome}` : card.name;
    mark.count.textContent = badge(card.count);
    mark.node.style.setProperty('--division-a', card.tint);
    mark.node.style.setProperty('--division-b', card.tint);
}
const pictogramOf = (id: Capstone) => pictogramFor(id, CAPSTONE_MARKS[id]?.[1]);
export class CapstoneFeedback {
    private strip = document.createElement('div');
    private callout = document.createElement('div');
    /** What a screen reader hears for a payment that the player only sees as an icon. */
    private status = document.createElement('div');
    private returnReadout = document.createElement('small');
    private returnReadoutLife = 0;
    private reading?: Capstone;
    private queue: [Capstone, Note?, string?, number?][] = [];
    private chips = new Map<Capstone, HTMLElement>();
    private pulses = new Map<Capstone, number>();
    private life = 0;
    private key = '';
    private combat: DepthGame['combat'];
    private burstLayer = document.createElement('div');
    private bursts: Burst[] = [];
    private marks: CardMark[] = [];
    private echoes: Echo[] = [];
    private lastEcho = -Infinity;
    private echoCandidates: {key: string; name: string; outcome?: string; count?: number; tint: string; x: number; y: number; shape: CardGlyph}[] = [];
    /** When each card was last named again, so simultaneous repeats take turns instead of the same card always winning. */
    private echoedAt = new Map<string, number>();
    private probe = {x: 0, y: 0, visible: false} as ScreenPoint;
    private readonly subjects: Box[] = [];
    private readonly boxPool: Box[] = [];
    private readonly control: ScreenBox = {left: 0, right: 0, top: 0, bottom: 0};
    private readonly shown: Burst[] = [];
    private readonly placed: Burst[] = [];
    /** First payoffs waiting for a free mark: none is dropped, whatever the pool is doing. */
    private requests: CardRequest[] = [];
    private sequence = 0;
    /** Told when a new card's mark is first on screen: until then the card still owes its mark. */
    onCardShown?: (key: string) => void;
    private lastBurst = new Map<Capstone, number>();
    private clock = 0;
    constructor(host: HTMLElement, panel: HTMLElement, private game: DepthGame, private renderer?: DepthRenderer) {
        this.burstLayer.id = 'capstone-bursts';
        for (let i = 0; i < BURSTS; i++) {
            const burst = createBurst(this.burstLayer);
            burst.tag.className = 'icon-tag';
            // The callout announces the capstone and the strip keeps its accessible name.
            burst.tag.setAttribute('aria-hidden', 'true');
            this.bursts.push(burst);
        }
        for (let i = 0; i < CARD_MARKS; i++) {
            this.marks.push({...createCardTag(this.burstLayer, 'card'), name: '', room: '', drawn: false, moved: false, follow: false});
        }
        for (let i = 0; i < ECHOES; i++) {
            this.echoes.push({...createCardTag(this.burstLayer, 'card-echo'), span: ECHO_SECONDS, optional: true});
        }
        host.append(this.burstLayer);
        this.combat = game.combat;
        this.strip.id = 'capstone-strip';
        this.strip.setAttribute('aria-label', 'Capstones and active Resonance');
        this.strip.hidden = true;
        this.returnReadout.className = 'return-round-receipt';
        this.returnReadout.hidden = true;
        panel.append(this.strip);
        this.callout.id = 'capstone-callout';
        this.callout.setAttribute('role','status');
        this.callout.hidden = true;
        host.append(this.callout);
        this.status.className = 'sr-only';
        this.status.setAttribute('role', 'status');
        this.status.setAttribute('aria-live', 'polite');
        host.append(this.status);
    }
    private announce(text: string) {
        if (this.status.textContent !== text) this.status.textContent = text;
    }
    private checkRun() {
        if (this.combat === this.game.combat) return;
        this.combat = this.game.combat;
        this.queue.length = 0;
        this.reading = undefined;
        this.pulses.clear();
        this.clearBursts();
        this.lastEcho = -Infinity;
        this.echoedAt.clear();
        for (const chip of this.chips.values()) chip.style.removeProperty('--pulse');
        const returnChip = this.chips.get('return-round');
        if (returnChip) {
            returnChip.dataset.label = 'Return Round';
            returnChip.setAttribute('aria-label', 'Return Round');
        }
        this.life = this.returnReadoutLife = 0;
        this.returnReadout.hidden = true;
        this.callout.hidden = true;
        invalidateHudLayout();
    }
    sync(playing: boolean, key: string, build: BuildState) {
        this.checkRun();
        if (this.key !== key) {
            this.key = key;
            this.chips.clear();
            this.strip.replaceChildren();
            for (const mutation of [...build.mutations,...(build.stationCards??[])]) {
                if (mutation!=='return-pad' && !isStationLinkId(mutation) && !Object.hasOwn(CAPSTONE_CAUSES, mutation)) continue;
                const id = mutation as Capstone, name = (id==='return-pad'?RETURN_PAD.name:isStationLinkId(id)?STATION_LINKS.find(link=>link.id===id)!.name:MUTATION_CATALOG[id].name);
                const receipt = id === 'return-round' ? this.game.returnRoundOutcome : undefined;
                const chip = marker(receipt ? `${name} · ${receipt}` : name, `<em class="pic">${pictogramSvg(pictogramOf(id))}</em>`);
                color(chip,id);
                this.chips.set(id,chip);
                this.strip.append(chip);
            }
            for (const division of Object.values(DIVISIONS)) {
                if (!resonant(build,division.id)) continue;
                const chip = marker(`${division.short} Resonance · 3/3`, '◆');
                chip.style.setProperty('--division-a', division.color);
                chip.style.setProperty('--division-b', division.color);
                this.strip.append(chip);
            }
            if (this.chips.has('return-round')) this.strip.append(this.returnReadout);
            invalidateHudLayout();
        }
        const stripChanged = setHudHidden(this.strip, !playing || !this.strip.childElementCount);
        const calloutChanged = setHudHidden(this.callout, !playing || !this.life);
        if (stripChanged || calloutChanged) invalidateHudLayout();
        if (!playing) this.clearBursts(false);
    }
    /** Capstone marks and repeat names end with play; a first-payoff mark waits through a pause or a room change, unless the run itself ends. */
    private clearBursts(marks = true) {
        this.lastBurst.clear();
        // A repeat ended by a pause before it ever painted gives its turn back, as one dropped by layout does.
        for (const echo of this.echoes) if (echo.life > 0) this.drop(echo);
        for (const burst of [...this.bursts, ...this.echoes]) {burst.life = 0; burst.hold = 0; burst.shown = false; burst.node.hidden = true;}
        this.echoCandidates.length = 0;
        for (const mark of this.marks) {if (marks) {mark.life = 0; mark.hold = 0;} mark.shown = false; mark.node.hidden = true;}
        if (marks) this.requests.length = 0;
    }
    private returnRoundMove() {
        return RETURN_ROUND_MOVES[this.game.expedition.build.handlingVariants?.['piercing-rounds'] ?? 'original'];
    }
    private burst(id: Capstone, x: number, y: number, first: boolean, count?: number) {
        if (!this.renderer || !Number.isFinite(x) || !Number.isFinite(y) || this.clock - (this.lastBurst.get(id) ?? -BURST_GAP) < BURST_GAP) return;
        this.lastBurst.set(id, this.clock);
        const burst = this.bursts.find(entry => entry.life <= 0) ?? this.bursts.reduce((oldest, entry) => entry.life < oldest.life ? entry : oldest);
        burst.life = first ? BURST_SECONDS * (1 - FULL_AT) : BURST_SECONDS; burst.hold = first ? FIRST_HOLD : 0; burst.x = x; burst.y = y;
        burst.order = ++this.sequence; burst.shift = undefined;
        burst.firstFor = first ? id : undefined;
        color(burst.node, id);
        const countLabel = badge(count);
        burst.tag.innerHTML = `<em class="pic">${pictogramSvg(pictogramOf(id))}</em>${countLabel ? `<em class="count">${countLabel}</em>` : ''}`;
        burst.node.toggleAttribute('data-first', first);
        if (first && (id === 'return-round' || id === 'return-pad' || id === 'cold-crossing' || id === 'firebreak' || id === 'kiln-door')) {
            burst.hold = FIRST_TEACH_HOLD;
        }
        burst.node.dataset.shape = CAPSTONE_MARKS[id]?.[1] ?? 'wave';
        burst.half = tagHalf(count);
        burst.bodies = id==='return-pad'||id==='cold-crossing' ? this.game.deckReceiptBodies : undefined;
        burst.side = undefined;
        burst.node.toggleAttribute('data-beside', !!burst.bodies);
    }
    /** Asks for a mark where a card picked this run first paid off, with its name. Presentation only: the request waits until a
     *  mark is free and the mark until it can be drawn, and a later payment of the same card moves a mark not yet seen. */
    card(key: string, name: string, tint: string, x: number, y: number, shape: CardGlyph = 'diamond', outcome?: string, count?: number) {
        this.checkRun();
        if (!this.renderer || !Number.isFinite(x) || !Number.isFinite(y)) return;
        const room = this.game.node.id;
        const waiting = this.requests.find(entry => entry.key === key) ?? this.marks.find(mark => mark.life > 0 && mark.key === key);
        if (waiting) {
            if (outcome) return; // Keep a concrete outcome anchored to the impact that earned it.
            if (!('drawn' in waiting) || !waiting.drawn) {waiting.x = x; waiting.y = y; waiting.room = room;}
            return;
        }
        this.requests.push({key, name, outcome, count, tint, x, y, room, order: ++this.sequence, shape});
    }
    /** Repeats use a smaller tag and a shorter hold. If there is no room, give the next candidate its turn. */
    echo(key: string, name: string, tint: string, x: number, y: number, shape: CardGlyph = 'diamond', outcome?: string, count?: number) {
        this.checkRun();
        if (!this.renderer || !Number.isFinite(x) || !Number.isFinite(y) || this.clock - this.lastEcho < ECHO_GAP) return;
        if (this.requests.some(entry => entry.key === key) || [...this.marks, ...this.echoes].some(entry => entry.life > 0 && entry.key === key)) return;
        if (!this.echoes.some(entry => entry.life <= 0) || !projectWorld(this.renderer, x, y, this.probe, .6, 0).visible) return;
        // Repeats arriving before the next frame compete; the latest point per card is kept.
        const waiting = this.echoCandidates.find(entry => entry.key === key);
        if (waiting) Object.assign(waiting, {x, y, outcome, count}); else this.echoCandidates.push({key, name, outcome, count, tint, x, y, shape});
    }
    private tickBursts(dt: number, key?: Readonly<ScreenBox>) {
        this.clock += dt;
        if (!this.renderer) {this.echoCandidates.length = 0; return;}
        const width = getViewportWidth(this.renderer), height = getViewportHeight(this.renderer), room = this.game.node.id;
        // Waiting first payoffs take free marks, oldest first; a mark is never taken from a name the player has not seen.
        for (const mark of this.marks) {
            if (!this.requests.length) break;
            if (mark.life > 0) continue;
            const next = this.requests.shift()!;
            mark.key = next.key; mark.name = next.name; mark.room = next.room; mark.x = next.x; mark.y = next.y;
            mark.life = BURST_SECONDS * (1 - FULL_AT); mark.hold = CARD_HOLD; mark.drawn = false; mark.moved = false; mark.shown = false;
            mark.follow = false;
            mark.order = next.order; mark.shift = undefined; mark.side = undefined;
            mark.half = tagHalf(next.count);
            setCardTag(mark, next);
            this.announce(`New: ${mark.label.textContent}`);
        }
        const shown = this.shown;
        shown.length = 0;
        for (const burst of this.bursts) {
            if (burst.life <= 0) continue;
            // A first use already on the HUD must not look like a second hit.
            // Queued first uses and real repeats still mark their own contacts.
            if (burst.firstFor && burst.firstFor === this.reading) {
                burst.life = 0;
                burst.node.hidden = true;
                continue;
            }
            if (burst.hold > 0) burst.hold -= dt; else burst.life -= dt;
            const point = burst.life > 0 ? projectWorld(this.renderer, burst.x, burst.y, burst.point, .6) : undefined;
            if (!point?.visible) {burst.node.hidden = true; continue;}
            shown.push(burst);
        }
        const player = this.game.player;
        // A name already drawn keeps showing until its point is well past the edge; a new one needs its point inside the view.
        const project = (entry: Burst, inset: number) => projectWorld(this.renderer!, entry.x, entry.y, entry.point, .6, inset);
        for (const mark of this.marks) {
            if (mark.life <= 0) continue;
            if (mark.room !== room) {
                // A mark read in full belongs to its room. One never drawn, or cut off during its hold, is named at the marine in the
                // next room instead, with the time it had left.
                if (mark.drawn && mark.hold <= 0) {mark.life = 0; mark.shown = false; mark.node.hidden = true; continue;}
                mark.room = room; mark.shift = undefined; mark.moved = true; mark.follow = true;
            }
            // A name moved to the marine rides with the marine until its hold is over, so the camera cannot leave it behind.
            if (mark.follow && (!mark.drawn || mark.hold > 0)) {mark.x = player.x; mark.y = player.y;}
            // Marks test the real edge of the view, not the inset other labels keep: an impact at the very edge is still marked there.
            let point = project(mark, mark.shown ? -EDGE_SLACK : 0);
            // A first payoff that landed off screen is named at the marine, so it is still seen, and so is one whose point leaves the
            // view during its hold, once: after that the mark keeps its expiry wherever the camera goes, so it cannot hold a mark.
            if (!point.visible && (!mark.drawn || (mark.hold > 0 && !mark.moved))) {
                mark.x = player.x; mark.y = player.y; mark.shift = undefined; mark.follow = true;
                if (mark.drawn) mark.moved = true;
                point = project(mark, 0);
            }
            // The hold starts on the first frame the name is on screen, so it is always read in full.
            if (!mark.drawn) {
                if (!point.visible) {mark.node.hidden = true; continue;}
                mark.drawn = true; this.onCardShown?.(mark.key);
            } else {
                if (mark.hold > 0) {
                    // An icon moment is not a read sentence: the lesson stays queued for the Sector Clear Log.
                    if (mark.shown) mark.hold -= dt;
                } else mark.life -= dt;
            }
            if (mark.life <= 0 || !point.visible) {mark.shown = false; mark.node.hidden = true; continue;}
            shown.push(mark);
        }
        for (const echo of this.echoes) {
            if (echo.life <= 0) continue;
            echo.life -= dt;
            const point = echo.life > 0 ? project(echo, echo.shown ? -EDGE_SLACK : 0) : undefined;
            // A repeat that leaves the view is over: it never comes back on a later frame.
            if (!point?.visible) {this.drop(echo); continue;}
            shown.push(echo);
        }
        if (!shown.length && !this.echoCandidates.length) return;
        // Project only during feedback. All payments, including pad receipts,
        // share these bounds. Copy the renderer's reusable marine projection.
        this.subjects.length = 0;
        Object.assign(this.reserve(), this.renderer.playerScreenBounds(player.radius * 1.35));
        for (const enemy of this.game.enemies.snapshot.enemies) {
            if (enemy.health <= 0 || !projectWorld(this.renderer, enemy.x, enemy.y, this.probe, .6, -128).visible) continue;
            const box = this.reserve(enemy.id);
            if (!projectActorBounds(this.renderer, enemy.id, enemy.x, enemy.y, enemy.radius, box)) {
                this.fallbackBody(box, enemy.x, enemy.y, enemy.radius);
            }
            // Health and armor rails, power badges and priority marks retain
            // their pixel size as the camera pulls back. Keep the wide banked
            // amount clear too, even on a small body.
            const cx = (box.left + box.right) / 2;
            const badge = enemy.arrivalBanked ? 63 : 40;
            box.left = Math.min(box.left - 7, cx - (enemy.elitePower ? 63 : badge));
            box.right = Math.max(box.right + 7, cx + badge);
            box.top -= enemy.arrivalBanked ? 43 : 34;
            box.bottom += 6;
        }
        // Keep the contact clear even if the body died or has already moved away.
        for (const {point} of shown) {
            const box = this.reserve();
            box.left = point.x - 34; box.right = point.x + 34;
            box.top = point.y - 34; box.bottom = point.y + 34;
        }
        if (key) this.subjects.push(Object.assign(this.control, key));
        shown.sort((a, b) => Number(!!a.optional) - Number(!!b.optional) || a.order - b.order);
        const placed = this.placed;
        placed.length = 0;
        for (const entry of shown) if (!this.place(entry, placed, width, height)) this.drop(entry);
        this.admitEcho(placed, width, height);
    }
    private reserve(id?: number): Box {
        const box: Box = this.boxPool[this.subjects.length] ??= {left: 0, right: 0, top: 0, bottom: 0};
        box.id = id;
        this.subjects.push(box);
        return box;
    }
    private fallbackBody(box: Box, x: number, y: number, radius: number) {
        const renderer = this.renderer!;
        const x1 = projectWorld(renderer, x - radius * 1.5, y, this.probe, .6, 0).x;
        const x2 = projectWorld(renderer, x + radius * 1.5, y, this.probe, .6, 0).x;
        const y1 = projectWorld(renderer, x, y - radius, this.probe, 1.6, 0).y;
        const y2 = projectWorld(renderer, x, y + radius, this.probe, 0, 0).y;
        box.left = Math.min(x1, x2); box.right = Math.max(x1, x2);
        box.top = Math.min(y1, y2); box.bottom = Math.max(y1, y2);
    }

    /** Stack payments beside a shared impact, keeping a previous row as
     * long as it remains clear. Try the opposite side before drifting far. */
    private place(entry: Burst, placed: Burst[], width: number, height: number): boolean {
        if (entry.bodies) {this.placeBeside(entry, placed, width, height); return this.draw(entry, placed);}
        const point = entry.point, half = entry.half;
        let left = point.x - 38, right = point.x + 38;
        for (const box of this.subjects) {
            if (point.x < box.left || point.x > box.right || point.y < box.top || point.y > box.bottom) continue;
            left = Math.min(left, box.left - BESIDE_GAP);
            right = Math.max(right, box.right + BESIDE_GAP);
        }
        const marine = this.subjects[0];
        const preferred = entry.side ?? (point.x < (marine.left + marine.right) * .5 ? -1 : 1);
        const top = Math.max(8, height * .13), bottom = height * .86 - TAG_ROW;
        const base = Math.max(top, Math.min(point.y + 10, bottom));
        const fits = (x: number, y: number, slack = 0) => {
            if (x < half + 6 || x > width - half - 6 || y < top || y > bottom) return false;
            if (placed.some(other => Math.abs(x - other.tagX) < half + other.half + 6 - slack &&
                Math.abs(y - other.tagY) < TAG_ROW - slack)) return false;
            return !this.subjects.some(box => x + half > box.left && x - half < box.right &&
                y + TAG_ROW > box.top && y < box.bottom);
        };
        const position = (side: number, shift: number, slack = 0) => {
            const x = side < 0 ? left - half : right + half, y = base + shift;
            if (!fits(x, y, slack)) return false;
            entry.tagX = x; entry.tagY = y; entry.side = side; entry.shift = shift;
            return this.draw(entry, placed);
        };
        if (entry.shift !== undefined && position(preferred, entry.shift, 1)) return true;
        const rows = Math.ceil((bottom - top) / TAG_ROW);
        for (let i = 0; i <= rows; i += 3) {
            for (const side of [preferred, -preferred]) {
                for (let row = i; row < i + 3; row++) {
                    if (position(side, row * TAG_ROW) || (row && position(side, -row * TAG_ROW))) return true;
                }
            }
        }
        if (entry.optional) return false;
        // A crowded group can block both columns. First payoffs must still
        // get a row, so use the same free-space search as a pad receipt.
        this.placeBeside(entry, placed, width, height);
        return this.draw(entry, placed);
    }

    /** Clear all the bodies a pad affected and the marine, even if they
     * are far apart. Keep the chosen side until it becomes obstructed. */
    private placeBeside(entry: Burst, placed: Burst[], width: number, height: number) {
        let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
        if (entry.bodies) for (const box of this.subjects) {
            if (box.id === undefined || !entry.bodies.includes(box.id)) continue;
            left = Math.min(left, box.left); right = Math.max(right, box.right);
            top = Math.min(top, box.top); bottom = Math.max(bottom, box.bottom);
        }
        if (left === Infinity) {
            left = entry.point.x - 34; right = entry.point.x + 34;
            top = entry.point.y - 34; bottom = entry.point.y + 34;
        }
        const marine = this.subjects[0];
        const near = {left, right, top, bottom};
        const all = {left: Math.min(left, marine.left), right: Math.max(right, marine.right),
            top: Math.min(top, marine.top), bottom: Math.max(bottom, marine.bottom)};
        const block = TAG_ROW, wide = entry.half;
        const middle = (box: Box) => (box.left + box.right) / 2, level = (all.top + all.bottom) / 2 - block / 2;
        const spots = [
            [middle(near), near.top - BESIDE_GAP - block], [middle(near), near.bottom + BESIDE_GAP],
            [middle(all), all.top - BESIDE_GAP - block], [middle(all), all.bottom + BESIDE_GAP],
            [all.right + BESIDE_GAP + wide, level], [all.left - BESIDE_GAP - wide, level],
        ].map(([x, y]) => ({x: Math.max(wide + 6, Math.min(width - wide - 6, x)), y}));
        const names = placed.map(other => ({left: other.tagX - other.half, right: other.tagX + other.half,
            top: other.tagY, bottom: other.tagY + TAG_ROW}));
        const covered = ({x, y}: {x: number; y: number}) => {
            const overlap = (box: Box) => Math.max(0, Math.min(x + wide, box.right) - Math.max(x - wide, box.left))
                * Math.max(0, Math.min(y + block, box.bottom) - Math.max(y, box.top));
            // The callout owns the top of the view and the action bar the bottom.
            const outside = Math.max(0, height * .13 - y) + Math.max(0, y + block - height * .86);
            let area = outside * wide * 2;
            for (const box of this.subjects) {
                const covered = overlap(box);
                // In a packed swarm the least-covered fallback may graze a
                // body. Never spend the key's space to gain that room.
                if (box === this.control && covered) return Infinity;
                area += covered;
            }
            for (const box of names) area += overlap(box);
            return area;
        };
        const kept = entry.bodies && entry.side !== undefined && !covered(spots[entry.side]) ? entry.side : undefined;
        let side = kept ?? spots.findIndex(spot => !covered(spot));
        if (side < 0) side = spots.reduce((best, spot, i) => covered(spot) < covered(spots[best]) ? i : best, 0);
        if (entry.bodies) entry.side = side;
        entry.tagX = spots[side].x;
        entry.tagY = spots[side].y;
    }
    private draw(entry: Burst, placed: Burst[]): boolean {
        const point = entry.point;
        const t = 1 - entry.life / entry.span;
        placed.push(entry);
        entry.node.style.transform = `translate3d(${point.x.toFixed(1)}px,${point.y.toFixed(1)}px,0)`;
        entry.node.style.setProperty('--tag-y', `${(entry.tagY - point.y).toFixed(0)}px`);
        entry.node.style.setProperty('--tag-x', `${(entry.tagX - point.x).toFixed(0)}px`);
        const alpha = smooth(0, .1, t) * (1 - smooth(.6, 1, t));
        entry.node.style.setProperty('--fade', alpha.toFixed(3));
        if (entry.optional && alpha > 0) (entry as Echo).painted = true;
        entry.shown = true;
        entry.node.hidden = false;
        return true;
    }
    /** Retires an entry this frame. A repeat that never painted at a visible opacity gives back the shared turn and its card's turn,
     *  so a clear repeat waiting behind it is not held off for a turn nobody saw. */
    private drop(entry: Burst) {
        entry.life = 0; entry.shown = false; entry.node.hidden = true;
        const echo = entry as Echo;
        if (!entry.optional || echo.painted || echo.admittedAt === undefined) return;
        if (this.lastEcho === echo.admittedAt) this.lastEcho = echo.lastBefore ?? -Infinity;
        if (this.echoedAt.get(echo.key) === echo.admittedAt) {
            if (echo.namedBefore === undefined) this.echoedAt.delete(echo.key); else this.echoedAt.set(echo.key, echo.namedBefore);
        }
        echo.admittedAt = undefined;
    }
    /** Of the repeats that arrived since the last frame, the card named longest ago (or never) whose shape and name can be placed clear
     *  of everything already laid out this frame is shown, and only then does it take the shared turn and its card's turn; the rest
     *  are dropped. */
    private admitEcho(placed: Burst[], width: number, height: number) {
        const candidates = this.echoCandidates.splice(0);
        const echo = this.echoes.find(entry => entry.life <= 0);
        if (!candidates.length || !echo || this.clock - this.lastEcho < ECHO_GAP || !this.renderer) return;
        const named = (key: string) => this.echoedAt.get(key) ?? -Infinity;
        for (const next of candidates.sort((a, b) => named(a.key) - named(b.key))) {
            echo.x = next.x; echo.y = next.y; echo.side = undefined;
            echo.half = tagHalf(next.count);
            echo.span = next.outcome ? 1.2 : ECHO_SECONDS;
            echo.life = echo.span; echo.hold = 0; echo.shown = false; echo.shift = undefined;
            if (!projectWorld(this.renderer, echo.x, echo.y, echo.point, .6, 0).visible || !this.place(echo, placed, width, height)) {echo.life = 0; continue;}
            echo.painted = false; echo.admittedAt = this.clock; echo.lastBefore = this.lastEcho; echo.namedBefore = this.echoedAt.get(next.key);
            this.lastEcho = this.clock;
            this.echoedAt.set(next.key, this.clock);
            echo.key = next.key; echo.order = ++this.sequence;
            setCardTag(echo, next);
            return;
        }
    }
    /** Names of first payoffs the player has not had the chance to read in full: still waiting for a mark, never drawn, or cut off
     *  during their hold (by the end of the run, for instance). The debrief lists them. */
    unread(): string[] {
        return [...new Set([...this.requests.map(entry => entry.name), ...this.marks.filter(mark => mark.life > 0 && (!mark.drawn || mark.hold > 0)).map(mark => mark.name)])];
    }
    trigger(id: Capstone, first: boolean, x = NaN, y = NaN, note?: Note, _angle?: number, outcome?: string, count?: number) {
        this.checkRun();
        this.burst(id, x, y, first, count);
        if (id === 'return-round' && outcome) {
            // Only the number that came back: the strip is an icon row, and the chip's label keeps the sentence.
            const amount = outcome.match(/\d+/)?.[0] ?? '';
            this.returnReadout.textContent = amount;
            this.returnReadoutLife = amount ? 1.2 : 0;
            if (this.returnReadout.hidden !== !amount) invalidateHudLayout();
            this.returnReadout.hidden = !amount;
            const chip = this.chips.get(id);
            if (chip) {
                chip.dataset.label = `Return Round · ${outcome}`;
                chip.setAttribute('aria-label', chip.dataset.label);
            }
        }
        if (first) {
            const move = id === 'return-round' ? this.returnRoundMove()
                : id === 'return-pad' ? 'You walked back onto your dash start'
                : id === 'cold-crossing' ? 'You walked back onto the pad with chilled pursuers in your dash lane'
                : id === 'firebreak' ? 'A burning foe reached your pad'
                : id === 'kiln-door' ? 'A burning foe died near your post'
                : undefined;
            const cause = move ? `${move}. ${outcome ? `${outcome}${id === 'return-round' ? '' : '.'}` : ''}`.trim() : undefined;
            this.queue.push([id, note, cause, count]);
        }
        else if (!this.pulses.has(id)) this.pulses.set(id,0);
    }
    retireHandedOff(ids: ReadonlySet<string>) {
        this.queue = this.queue.filter(([id]) => !ids.has(id));
        if(this.reading&&ids.has(this.reading)){
            this.reading=undefined;
            this.life=0;
            this.callout.hidden=true;
        }
        this.requests = this.requests.filter(entry => !ids.has(entry.key));
        for (const mark of this.marks) {
            if (!ids.has(mark.key)) continue;
            mark.life = 0;
            mark.node.hidden = true;
        }
        if (ids.has('return-round')) {
            this.returnReadoutLife = 0;
            this.returnReadout.hidden = true;
        }
        invalidateHudLayout();
    }
    tick(dt: number, key?: Readonly<ScreenBox>) {
        this.checkRun();
        this.tickCallout(dt);
        this.tickBursts(dt, key);
        if (this.returnReadoutLife > 0) {
            this.returnReadoutLife = Math.max(0, this.returnReadoutLife - dt);
            if (!this.returnReadoutLife) {
                this.returnReadout.hidden = true;
                invalidateHudLayout();
            }
        }
        for (const [id, time] of this.pulses) {
            const next = Math.min(.4,time + dt);
            this.chips.get(id)?.style.setProperty('--pulse', String(Math.sin(Math.PI * next / .4)**2));
            if (next === .4) this.pulses.delete(id);
            else this.pulses.set(id,next);
        }
    }
    private tickCallout(dt: number) {
        this.life = Math.max(0,this.life-dt);
        if (this.life) return;
        this.reading=undefined;
        const [id, note, receipt, count] = this.queue.shift() ?? [];
        if (id) {
            this.life = CALLOUT_SECONDS;
            this.reading = id;
            color(this.callout,id);
            // An icon plate: the card's pictogram in its Division colours, and a count for more than one body. The sentence is
            // announced and lives in the Log and Details.
            const kind = id==='return-pad'?'Station tool':(isStationLinkId(id) || boonMeta(id).partner) ? 'Cross-link' : 'Singular';
            const name = (id==='return-pad'?RETURN_PAD.name:isStationLinkId(id)?STATION_LINKS.find(link=>link.id===id)!.name:MUTATION_CATALOG[id].name);
            const cause = receipt ?? (note && NOTED[id]?.[note]?.[1]) ?? CAPSTONE_CAUSES[id] ?? STATION_LINKS.find(link=>link.id===id)?.action ?? '';
            const plate = document.createElement('span'), words = document.createElement('span');
            plate.className = 'cap-icon';
            plate.innerHTML = pictogramSvg(pictogramOf(id));
            words.className = 'sr-only';
            words.textContent = `${kind}. ${name}. ${cause}`;
            this.callout.replaceChildren(plate, words);
            if (count && count > 1) {
                const badge = document.createElement('em');
                badge.className = 'cap-count';
                badge.textContent = `\u00d7${Math.min(count, 99)}`;
                this.callout.append(badge);
            }
            this.callout.hidden = false;
            requestCapstoneCue(this.game);
            invalidateHudLayout();
        } else if (!this.callout.hidden) {
            this.callout.hidden = true;
            invalidateHudLayout();
        }
    }
    dispose() {this.strip.remove();this.callout.remove();this.status.remove();this.burstLayer.remove();invalidateHudLayout();}
}
