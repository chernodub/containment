import {formatDamage} from '../../game/formatDamage';
import type { DepthRenderer } from '../../render/DepthRenderer';
import { projectActorBounds, projectWorld, getViewportWidth, getViewportHeight, type ScreenPoint } from '../gameAdapter';
import type { HudEffect } from './effects';
import type {ThreatIndicators} from './ThreatIndicators';
import {hudObstructs, presentationObstructs} from './layout';
import {icon} from '../icons';
import {damageToken} from '../damageTokens';
import {setHudAttribute, setHudHidden, setHudText} from './dom';
export const COMBAT_TEXT_CAPACITY = 20;
export const COMBAT_TEXT_MERGE_SECONDS = .28;
const DAMAGE_LIFE_SECONDS = .68;
const HIGHLIGHT_LIFE_SECONDS = .84;
const KILL_LIFE_SECONDS = .78;
const FADE_OUT_SECONDS = .22;
const MAX_ANCHOR_OFFSET_PX = 78;
const CHAIN_SECONDS = .1;
const CHAIN_RADIUS = 160;
const WEAPON_POP_PEAK: Readonly<Record<string, number>> = {
    rifle: 1.28,
    pistol: 1.34,
    plasma: 1.38,
    shotgun: 1.48,
    rocket: 1.48,
};
type CombatEffect = HudEffect & Readonly<{exposedHit?: boolean; critKind?: string; weapon?: string}>;
type BodyBounds = {left:number;right:number;top:number;bottom:number};
type ActorBounds = BodyBounds & {id:number};
type Contact = Pick<CombatEffect, 'x' | 'y' | 'targetId' | 'id'>;
type HealthAnchor = Readonly<{id:number; x:number; y:number; radius:number; health:number}>;
type Float = {
    node: HTMLDivElement;
    glyph: HTMLSpanElement;
    label: HTMLSpanElement;
    glyphs: SVGSVGElement[];
    life: number;
    maxLife: number;
    age: number;
    popAge: number;
    popPeak: number;
    x: number;
    y: number;
    scatterX: number;
    target: number | undefined;
    clusterSize: number;
    chainFamily?: string;
    contacts?: readonly Contact[];
    amount: number;
    displayed: number;
    fromAmount: number;
    countAge: number;
    quiet: number;
    priority: number;
    kind: string;
    status: string;
    source: string;
    lethal: boolean;
    critical: boolean;
    armorHit: boolean;
    armorBreak: boolean;
    width: number;
    height: number;
    point: ScreenPoint;
    floor: ScreenPoint;
    placedX: number;
    placedY: number;
    placed: boolean;
    clusterShift?: {x:number; y:number};
    baseWidth: number;
    baseHeight: number;
    rankSize: number;
    scale: number;
    ticks: number;
    shell?: string;
};
const sourceLanes: Record<string, number> = {weapon: 0, ability: 1, status: 2, boon: 3};
const statusLabels: Record<string, string> = { ice: 'CHILLED', freeze: 'FROZEN', frost: 'CHILLED', shatter: 'SHATTER', fire: 'BURNING', burn: 'BURNING', poison: 'ACID', acid: 'ACID', shock: 'SHOCK', arc: 'SHOCK', overload: 'OVERLOAD' };
const statusGlyphs: Record<string, string> = {ice:'chill',frost:'chill',freeze:'freeze',shatter:'freeze',fire:'burn',burn:'burn',poison:'acid',acid:'acid',shock:'shock',arc:'shock',overload:'shock'};
const statusPriority: Record<string, number> = {freeze:6,shatter:6,shock:5,arc:5,overload:5,poison:4,acid:4,fire:3,burn:3,ice:2,frost:2};
/** Deterministic up-right / up-left stagger (±14..22px) clear of impact sparks (no Math.random()). */
function scatterFor(seed: number): number {
    const s = Math.sin(seed * 12.9898 + 4.1414) * 43758.5453;
    const f = s - Math.floor(s);
    const side = Math.floor(Math.abs(seed)) % 2 === 0 ? 1 : -1;
    return side * (14 + f * 8);
}
/** A bounded DOM pool for crisp rolling damage numbers and one aggregate per eligible cast. */
export class CombatText {
    private readonly pool: Float[] = [];
    private readonly pendingAbilityHits: CombatEffect[] = [];
    private readonly clusterPoint: ScreenPoint = {x:0,y:0,visible:false};
    private readonly statusBody: BodyBounds = {left:0,right:0,top:0,bottom:0};
    private readonly periodicHits = new Map<number,{effect:CombatEffect;count:number;remaining:number}>();
    private readonly castHits = new Map<string, CombatEffect[]>();
    private readonly eligibleCasts = new Set<string>();
    // Half-integers keep synthetic anchors distinct from native enemy and nest IDs.
    private clusterId = -.5;
    private spawnSeq = 0;
    private enabled = true;
    private disposed = false;
    private reduced = false;
    private motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    private reducedMotion = this.motion.matches;
    private onMotion = () => { this.reducedMotion = this.motion.matches; };
    constructor(private host: HTMLElement, private renderer: DepthRenderer,
        private locateTarget: (id:number) => {x:number;y:number;elite?:boolean;armor?:number} | null,
        private playerPosition: () => {x:number;y:number},
        private healthAnchors: () => readonly HealthAnchor[]) {
        this.motion.addEventListener('change', this.onMotion);
        const fragment = document.createDocumentFragment();
        for (let i = 0; i < COMBAT_TEXT_CAPACITY; i++) {
            const node = document.createElement('div');
            node.className = 'combat-float';
            node.hidden = true;
            const glyph = document.createElement('span'), label = document.createElement('span');
            glyph.className = 'status-chip-icon'; glyph.hidden = true;
            glyph.innerHTML = ['chill','freeze','burn','acid','shock'].map(name => icon(name)).join('');
            const glyphs = Array.from(glyph.querySelectorAll('svg'));
            for (const glyph of glyphs) glyph.setAttribute('hidden','');
            node.append(glyph, label);
            fragment.append(node);
            this.pool.push({ node,glyph,label,glyphs,life: 0, maxLife: DAMAGE_LIFE_SECONDS, age: 0, popAge: 0, popPeak: 1.25, x: 0, y: 0, scatterX: 0, target: undefined, clusterSize: 0, amount: 0, displayed: 0, fromAmount: 0, countAge: 0, quiet: 0, priority: 0, kind: 'damage', status: '', source: '', lethal: false, critical: false, armorHit: false, armorBreak: false, width: 64, height: 28, baseWidth:64,baseHeight:28,rankSize:21,scale:1,ticks:0,placedX:0,placedY:0,placed:false,point: { x: 0, y: 0, visible: false },floor:{x:0,y:0,visible:false} });
        }
        host.append(fragment);
    }
    setEnabled(enabled: boolean): void { if (this.enabled && !enabled)
        this.clear(); this.enabled = enabled; }
    /** Reduced feedback retains damage totals and kills, with no status chips. */
    setReduced(reduced: boolean): void { if (this.reduced !== reduced) this.clear(); this.reduced = reduced; }
    get needsAggregateClearance() {
        return [...this.castHits.values()].some(hits => hits.length > 1) || this.pool.some(entry => entry.clusterSize > 1 && entry.life > 0);
    }
    effect(e: CombatEffect): void {
        if (!this.enabled || this.disposed)
            return;
        if (e.type === 'hit' && e.source === 'status' && this.queuePeriodic(e)) return;
        if (e.type === 'hit' && e.source === 'ability') {
            this.pendingAbilityHits.push(e);
            return;
        }
        const event = e.ability;
        if (event) {
            const key = event.ability;
            if (event.phase === 'cast' && (event.slot === 'power' || event.slot === 'overdrive')) {
                this.eligibleCasts.add(key);
            }
            if (event.targetIds?.length) {
                const matched = this.castHits.get(key) ?? [];
                let remaining = 0;
                for (const hit of this.pendingAbilityHits) {
                    if (!event.targetIds.includes(hit.targetId ?? hit.id ?? Infinity)) {
                        this.pendingAbilityHits[remaining++] = hit;
                        continue;
                    }
                    if (this.eligibleCasts.has(key)) matched.push(hit);
                    else if (event.phase !== 'tick' || !this.queuePeriodic({...hit,source:'status'})) this.hitPips(hit);
                }
                this.pendingAbilityHits.length = remaining;
                if (matched.length) this.castHits.set(key, matched);
            }
            if (event.phase === 'end') this.eligibleCasts.delete(key);
        }
        this.showEffect(e);
    }
    private hitPips(effect: CombatEffect): void {
        const target = effect.targetId ?? effect.id;
        if (target !== undefined && effect.damage && effect.damage > 0) this.renderer.noteHitPips(target);
    }
    private queuePeriodic(effect: CombatEffect): boolean {
        const target = effect.targetId ?? effect.id;
        if (target === undefined || !effect.damage || !Number.isFinite(effect.damage) || effect.damage <= 0) return false;
        const pending = this.periodicHits.get(target);
        const count = (pending?.count ?? 0) + 1;
        if (effect.lethal) {
            this.periodicHits.delete(target);
            if (count === 1) this.showEffect(effect);
            else this.renderer.noteHitPips(target,count);
        } else {
            this.periodicHits.set(target,{effect,count,remaining:pending?.remaining ?? .5});
        }
        return true;
    }
    private showAggregate(hits: readonly CombatEffect[]): boolean {
        const damaging = hits.filter(hit => hit.damage && hit.damage > 0);
        if (!damaging.length) return false;
        if (damaging.length === 1) { this.showEffect(damaging[0]); return false; }
        const x = damaging.reduce((sum, hit) => sum + hit.x, 0)/damaging.length;
        const y = damaging.reduce((sum, hit) => sum + hit.y, 0)/damaging.length;
        const player = this.playerPosition();
        const angle = Math.atan2(y-player.y,x-player.x);
        const dx = Math.cos(angle), dy = Math.sin(angle);
        let reach = Math.max(...damaging.map(hit => (hit.x-x)*dx+(hit.y-y)*dy)) + 45;
        for (let step = 0; step < 4 && !projectWorld(this.renderer,x+dx*reach,y+dy*reach,this.clusterPoint,1.2).visible; step++) reach *= .5;
        const total = damaging.reduce((sum, hit) => sum + hit.damage!, 0);
        const group = this.add(x+dx*reach,y+dy*reach,this.clusterId--,total,'damage',
            damaging[0].damageElement ?? damaging[0].element ?? '',damaging.some(hit=>hit.lethal),
            false,'ability',false,damaging.length);
        if (group) group.contacts = damaging;
        return true;
    }
    private showEffect(e: CombatEffect, periodic = e.source === 'status'): void {
        const target = e.targetId ?? e.id;
        const element = e.source === 'weapon' ? 'weapon' : e.damageElement ?? e.element ?? (e.elements?.length === 1 ? e.elements[0] : undefined) ?? (typeof e.source === 'string' && statusLabels[e.source] ? e.source : e.type === 'acid' && !e.source ? 'acid' : '');
        const victim = target === undefined ? null : this.locateTarget(target);
        // Only throttle routine weapon hits when the user opted into reduced text density.
        const throttled = this.reduced && e.source === 'weapon' && !e.lethal && !e.critical && !e.elite && !victim?.elite &&
            !e.pellets && !e.precision && !e.exposedHit && !e.critKind && !e.pierced && !e.plateBroken &&
            !(e.contact === 'armor' && victim?.armor === 0);
        const isCrit = !!(e.critical || e.precision || e.exposedHit || e.critKind);
        const isArmorBreak = !!e.plateBroken;
        const isArmorHit = !isArmorBreak && e.contact === 'armor';
        if (!throttled && (e.type === 'hit' || e.type === 'acid' || e.contact) && typeof e.damage === 'number' && e.damage > 0 && Number.isFinite(e.damage)) {
            const chainFamily = e.source === 'boon' && !e.elite && !victim?.elite && !isCrit && !isArmorBreak && !isArmorHit
                ? e.family : undefined;
            this.add(e.x, e.y, target, e.damage, 'damage', element, !!e.lethal, isCrit, typeof e.source === 'string' && Object.hasOwn(sourceLanes, e.source) ? e.source : '', periodic, 0, e.pellets ? e.shotId : undefined, isArmorHit, isArmorBreak, e.weapon, chainFamily);
        }
        if (throttled) this.hitPips(e);
        // Never invent damage totals for old events. Element labels acknowledge real status events.
        if (e.type === 'hit' && e.elements)
            for (const element of e.elements) {
                const label = statusLabels[element];
                if (label)
                    this.add(e.x, e.y, target, 0, 'status', element, false);
            }
        if (e.type === 'boon' && e.boon && statusLabels[e.boon])
            this.add(e.x, e.y, target, 0, 'status', e.boon, false);
    }
    private add(
        x: number, y: number, target: number | undefined, amount: number, kind: string,
        status: string, lethal: boolean, critical = false, source = '', periodic = false,
        clusterSize = 0, shell?: string, armorHit = false, armorBreak = false, weapon = '', chainFamily?: string,
    ): Float | undefined {
        if (!Number.isFinite(x) || !Number.isFinite(y)) return;
        if (this.reduced && kind === 'status') return;
        const sameTarget = (p: Float) => target !== undefined
            ? p.target === target || (p.chainFamily && p.contacts?.some(hit => hit.targetId === target))
            : Math.hypot(p.x-x,p.y-y)<(kind === 'status'?72:25);
        // A target receives one terminal mark. Late duplicate status/area receipts
        // must not recreate a cloud around an actor already confirmed killed.
        const killed = this.pool.find(p => p.life > 0 && p.lethal && sameTarget(p));
        if (killed) return;
        const currentStatus = kind === 'status' ? this.pool.find(p => p.life > 0 && p.kind === 'status' && sameTarget(p)) : undefined;
        if (currentStatus && (statusPriority[currentStatus.status] ?? 0) > (statusPriority[status] ?? 0)) return;
        let entry = currentStatus ?? this.pool.find(p => p.life > 0 && p.kind === kind && sameTarget(p) && (p.source === 'status') === periodic);
        const merge = !periodic && kind === 'damage' && !!entry && entry.quiet <= COMBAT_TEXT_MERGE_SECONDS;
        let total = merge ? entry!.amount + amount : amount;
        const mergedCritical = critical || (merge && entry!.critical);
        const mergedBreak = armorBreak || (merge && entry!.armorBreak);
        const mergedArmor = !mergedBreak && (armorHit || (merge && entry!.armorHit && !critical));
        const priority = lethal ? 5 : mergedBreak ? 4 : !periodic && (mergedCritical || total >= 30) ? 3 : !periodic && kind === 'damage' ? 2 : periodic ? 1 : 0;
        // A single arc can strike twice before killing. Keep all its damage
        // together, but never absorb an earlier weapon hit, crit or armor cue.
        const canChain = chainFamily && target !== undefined && (!merge ||
            entry!.chainFamily === chainFamily && entry!.status === status && entry!.quiet <= CHAIN_SECONDS);
        // Keep pairs local. Count each victim only when its lethal hit arrives.
        let chain: Contact[] | undefined;
        if (lethal && canChain) {
            chain = [{x, y, targetId:target}];
            const nearby = this.pool.filter(p => p.lethal && p.life > 0 && p.age <= CHAIN_SECONDS &&
                p.chainFamily === chainFamily && p.status === status && Math.hypot(p.x-x, p.y-y) <= CHAIN_RADIUS);
            const group = nearby.find(p => p.clusterSize > 1);
            if (group || nearby.length >= 2) {
                if (entry) {entry.life=0; entry.node.hidden=true;}
                entry = group ?? nearby[0];
                for (const other of nearby) {
                    if (other !== entry && other.clusterSize > 1) continue;
                    const contacts = other.contacts!;
                    x += other.x * contacts.length;
                    y += other.y * contacts.length;
                    total += other.amount;
                    chain.push(...contacts);
                    if (other !== entry) {other.life=0; other.node.hidden=true;}
                }
                clusterSize = chain.length;
                x /= clusterSize;
                y /= clusterSize;
            }
        }
        if (!entry) entry = this.pool.find(p => p.life <= 0);
        if (!entry) {
            // Kills outrank breaks/crits, which outrank routine hits and ticks.
            // Within a tier retire the oldest receipt, never a newer higher tier.
            let lowest = this.pool[0];
            for (const p of this.pool) if (p.priority < lowest.priority || p.priority === lowest.priority && (p.amount < lowest.amount || p.amount === lowest.amount && p.quiet > lowest.quiet)) lowest = p;
            if (lowest.priority > priority || lowest.priority === priority && lowest.amount > total) return;
            entry = lowest;
        }
        if (lethal) for (const p of this.pool) if (p !== entry && p.life > 0 && sameTarget(p)) {p.life=0;p.node.hidden=true;}
        const chainAge = chain && clusterSize > 1 ? entry.age : 0;
        if (chain && clusterSize > 1) target = entry.clusterSize > 1 ? entry.target : this.clusterId--;
        entry.chainFamily = canChain ? chainFamily : undefined;
        entry.contacts = chain;
        const wasFresh = !merge || clusterSize > 1;
        entry.shell = shell;
        entry.fromAmount = merge ? entry.displayed : amount;
        entry.amount = total;
        entry.displayed = this.reducedMotion || lethal ? total : entry.fromAmount;
        entry.countAge = 0;
        entry.quiet = 0;
        entry.priority = priority;
        entry.lethal = lethal;
        entry.critical = mergedCritical;
        entry.armorBreak = mergedBreak;
        entry.armorHit = mergedArmor;
        // Pick the higher-impact element tint when merging hits.
        const color = status && status !== 'weapon' ? status : (merge && entry.status && entry.status !== 'weapon' ? entry.status : status || (merge ? entry.status : ''));
        entry.x = x;
        entry.y = y;
        if (wasFresh) entry.scatterX = clusterSize > 1 ? 0 : scatterFor(++this.spawnSeq + (target ?? 0) * 3.17);
        entry.target = target;
        entry.clusterSize = clusterSize;
        if (!chainAge) entry.clusterShift = undefined;
        entry.age = wasFresh || chain ? chainAge : entry.age * 0.35;
        entry.popAge = chainAge;
        const weaponPop = weapon ? WEAPON_POP_PEAK[weapon] : undefined;
        entry.popPeak = clusterSize > 1 ? 1.16 : lethal || mergedCritical || mergedBreak ? 1.58 : weaponPop ?? (merge ? 1.38 : 1.28);
        const life = clusterSize > 1
            ? .68
            : kind === 'damage'
                ? (lethal ? KILL_LIFE_SECONDS : mergedCritical || mergedBreak ? HIGHLIGHT_LIFE_SECONDS : DAMAGE_LIFE_SECONDS)
                : .76;
        entry.life = life;
        entry.maxLife = life;
        entry.ticks = periodic ? (merge ? entry.ticks : 0) + 1 : 0;
        entry.kind = kind;
        entry.status = color;
        entry.source = source;
        setHudAttribute(entry.node, 'data-aggregate', String(clusterSize > 1));
        setHudAttribute(entry.node, 'data-ticks', String(entry.ticks));
        setHudAttribute(entry.node, 'data-source', source);
        setHudAttribute(entry.node, 'data-target', target === undefined ? '' : String(target));
        setHudAttribute(entry.node, 'data-total', String(entry.amount));
        setHudAttribute(entry.node, 'data-settled', String(entry.lethal));
        setHudAttribute(entry.node, 'data-priority', String(priority));
        setHudAttribute(entry.node, 'data-kind', kind);
        setHudAttribute(entry.node, 'data-element', color);
        setHudAttribute(entry.node, 'data-damage-token', damageToken(color));
        setHudAttribute(entry.node, 'data-critical', String(entry.critical));
        setHudAttribute(entry.node, 'data-break', String(entry.armorBreak));
        setHudAttribute(entry.node, 'data-armor', String(entry.armorHit));
        setHudAttribute(entry.node, 'data-lethal', String(entry.lethal));
        entry.node.hidden = false;
        const label = kind === 'damage' ? this.damageLabel(entry, entry.amount) : statusLabels[status];
        setHudText(entry.label, kind === 'damage' && entry.displayed !== entry.amount ? this.damageLabel(entry, entry.displayed) : label);
        if (kind === 'status') {entry.node.title = label; entry.node.setAttribute('aria-label', label);}
        else {entry.node.removeAttribute('title'); entry.node.removeAttribute('aria-label');}
        entry.glyph.hidden = kind !== 'status';
        if (kind === 'status') for (const glyph of entry.glyphs) glyph.toggleAttribute('hidden', glyph.dataset.icon !== statusGlyphs[status]);
        // Match CSS font hierarchy (no inline fontSize overrides fighting combat-text.css).
        const rankSize = clusterSize > 1 ? 20 : kind === 'status' ? 12 : entry.lethal ? 32 : entry.armorBreak ? 28 : entry.critical ? 30 : entry.armorHit ? 20 : 21;
        entry.rankSize = rankSize;
        const charWidth = clusterSize > 1 ? .46 : .64;
        entry.baseWidth = kind === 'status' ? 26 : Math.max(26, Math.ceil(label.length * rankSize * charWidth) + 6);
        entry.baseHeight = kind === 'status' ? 26 : rankSize + 4;
        entry.width = entry.baseWidth;
        entry.height = entry.baseHeight;
        return entry;
    }
    private damageLabel(entry: Float, amount: number): string {
        const hits = entry.clusterSize;
        if (hits > 1 && entry.chainFamily) return `${formatDamage(amount)} (${hits} kills)`;
        const value = hits > 1 ? `${formatDamage(amount)} (${hits} hits)` : formatDamage(amount);
        return entry.lethal ? `${value} ×` : value;
    }
    tick(dt: number, player: BodyBounds, threats: readonly ActorBounds[], bodies: readonly ActorBounds[],
        bearings: ThreatIndicators, key?: Readonly<BodyBounds>): void {
        for (const [ability,hits] of this.castHits) {
            if (this.showAggregate(hits)) this.eligibleCasts.delete(ability);
        }
        this.castHits.clear();
        for (const hit of this.pendingAbilityHits) this.hitPips(hit);
        this.pendingAbilityHits.length = 0;
        for (const [id,pending] of this.periodicHits) {
            pending.remaining -= dt;
            if (pending.remaining > 0) continue;
            this.periodicHits.delete(id);
            if (pending.count === 1) this.showEffect(pending.effect);
            else this.renderer.noteHitPips(id,pending.count);
        }
        if (!this.pool.some(p => p.life > 0)) return;
        const w = getViewportWidth(this.renderer), h = getViewportHeight(this.renderer);
        let anchors: readonly HealthAnchor[] | undefined;
        for (const p of this.pool) p.placed = false;
        for (const p of [...this.pool].sort((a,b) => b.priority-a.priority || b.amount-a.amount)) {
            if (p.life <= 0)
                continue;
            p.life = Math.max(0, p.life - dt);
            p.age += dt;
            p.quiet += dt;
            p.countAge += dt;
            p.popAge += dt;
            if (p.kind === 'damage') {
                const progress = this.reducedMotion || p.lethal ? 1 : Math.min(1, p.countAge / .11);
                const displayed = p.fromAmount + (p.amount - p.fromAmount) * (1 - (1-progress) ** 3);
                if (displayed !== p.displayed) {
                    p.displayed = displayed;
                    setHudText(p.label, this.damageLabel(p, displayed));
                }
                setHudAttribute(p.node, 'data-settled', String(p.lethal || p.quiet >= COMBAT_TEXT_MERGE_SECONDS));
            }
            if (!p.life) {
                setHudHidden(p.node, true);
                continue;
            }
            let anchor: Contact = p;
            const point = projectWorld(this.renderer, anchor.x, anchor.y, p.point, 1.2);
            // A group can straddle the screen edge as the camera moves. Keep a
            // visible contact as the fallback without changing the world center.
            if (!point.visible && p.clusterSize > 1 && p.contacts) {
                for (const contact of p.contacts) {
                    if (!projectWorld(this.renderer, contact.x, contact.y, point, 1.2).visible) continue;
                    anchor = contact;
                    break;
                }
            }
            if (!point.visible || !Number.isFinite(point.x) || !Number.isFinite(point.y)) {
                setHudHidden(p.node, true);
                continue;
            }
            if (this.reduced && !p.lethal && p.source === 'status' && p.amount < 30) {setHudHidden(p.node, true);continue;}
            // Scale pop curve driven purely via transform: scale(), never inline fontSize.
            projectWorld(this.renderer, anchor.x, anchor.y, p.floor, 0);
            const projectedHeight = Math.abs(point.y - p.floor.y);
            const actorScale = projectedHeight > 1 ? Math.max(.92, Math.min(1.18, projectedHeight / 46)) : 1;
            let popScale = 1;
            if (!this.reducedMotion) {
                const popT = Math.min(1, p.popAge / .11);
                if (popT < .35) {
                    const u = popT / .35;
                    popScale = .72 + (p.popPeak - .72) * (1 - (1 - u) * (1 - u));
                } else {
                    const u = (popT - .35) / .65;
                    popScale = p.popPeak + (1 - p.popPeak) * (1 - (1 - u) * (1 - u));
                }
            }
            p.scale = actorScale;
            p.width = Math.ceil(p.baseWidth * actorScale);
            p.height = Math.ceil(p.baseHeight * actorScale);
            const rise = this.reducedMotion ? 0 : 26 * (1 - Math.exp(-p.age * 7.2));
            const fadeOutProgress = p.life < FADE_OUT_SECONDS ? 1 - p.life / FADE_OUT_SECONDS : 0;
            const tailLift = this.reducedMotion ? 0 : 3.5 * fadeOutProgress;
            const arcX = this.reducedMotion ? 0 : p.scatterX * (0.4 + 0.6 * (1 - Math.exp(-p.age * 8)));
            let x = Math.max(8, Math.min(w - p.width - 8, point.x - p.width / 2 + arcX));
            let y = Math.max(8, Math.min(h - p.height - 8, point.y - p.height - 4 - rise - tailLift - (p.kind === 'status' ? 28 : 0)));
            const attacker = threats.find(threat => threat.id === p.target);
            if (attacker) {
                if (p.ticks || p.source === 'status') {setHudHidden(p.node, true);continue;}
                // Anchor tight directly over the attacking actor instead of throwing numbers far aside.
                const centerX = (attacker.left + attacker.right) / 2;
                x = Math.max(8, Math.min(w - p.width - 8, centerX - p.width / 2 + arcX * 0.75));
                y = Math.max(8, Math.min(h - p.height - 8, attacker.top - p.height - 4 - rise * 0.65 - tailLift));
            }
            let statusBottom = Infinity;
            if (p.kind === 'status') {
                // Some boon receipts carry only the contact point. Protect
                // every bar at that point without assigning a target ID.
                anchors ??= this.healthAnchors();
                for (const body of anchors) {
                    if (body.health <= 0 || (p.target !== undefined ? body.id !== p.target :
                        Math.abs(body.x-p.x) > body.radius || Math.abs(body.y-p.y) > body.radius)) continue;
                    // A zero-radius projection gives the model's centreline.
                    // The rail sits .24 m higher (one fifth of the 1.2 m
                    // projection above). Leave room for pips, shake and pop.
                    if (!projectActorBounds(this.renderer, body.id, body.x, body.y, 0, this.statusBody)) continue;
                    statusBottom = Math.min(statusBottom, this.statusBody.top - projectedHeight * .2 - 25);
                }
                y = Math.max(8, Math.min(y, statusBottom - p.height - rise * .32));
            }
            const anchorX = x, anchorY = y;
            const clampX = (px: number) => Math.max(8, Math.min(w - p.width - 8, px));
            const clampY = (py: number) => Math.max(8, Math.min(h - p.height - 8, py));
            const overlapsPlayer = (px: number, py: number) =>
                px < player.right + 6 && px + p.width > player.left - 6 && py < player.bottom + 6 && py + p.height > player.top - 6;
            const withinAnchor = (px: number, py: number) =>
                p.clusterSize > 1 || Math.hypot(px - anchorX, py - anchorY) <= MAX_ANCHOR_OFFSET_PX;
            const clearHudAndWarnings = (px: number, py: number, checkRails = true) => {
                if (key && px < key.right && px + p.width > key.left && py < key.bottom && py + p.height > key.top) return false;
                if (hudObstructs(px, py, px + p.width, py + p.height) || presentationObstructs(px, py, px + p.width, py + p.height)) return false;
                if (bearings.obstructs(px, py, px + p.width, py + p.height)) return false;
                if (this.renderer.warningObstructs(px - 8, py - 8, px + p.width + 8, py + p.height + 8)) return false;
                if (checkRails && this.renderer.healthBarObstructs(px - 5, py - 4, px + p.width + 5, py + p.height + 4)) return false;
                return true;
            };
            const clearFloats = (px: number, py: number) => {
                for (const other of this.pool) {
                    if (!other.placed) continue;
                    if (px < other.placedX + other.width + 3 && px + p.width + 3 > other.placedX && py < other.placedY + other.height + 3 && py + p.height + 3 > other.placedY) return false;
                }
                return true;
            };
            const clearWorld = (px: number, py: number, holdingGroup = false) => {
                if (py + p.height > statusBottom) return false;
                if (!clearHudAndWarnings(px, py) || !clearFloats(px, py)) return false;
                if (!attacker && (p.clusterSize > 1 ? bodies : threats).some(body => {
                    // The initial placement clears the whole projected box.
                    // Keep the side when only a moving silhouette's fringe
                    // touches it. Attack poses always get full clearance.
                    const pad = holdingGroup && !threats.includes(body) ? -(body.right - body.left) * .1 : 6;
                    return px < body.right + pad && px + p.width > body.left - pad &&
                        py < body.bottom + pad && py + p.height > body.top - pad;
                })) return false;
                return true;
            };
            const sideDir = p.scatterX >= 0 ? 1 : -1;
            const fallbackCandidates: Array<[number, number]> = [];
            let placed = false;
            if (p.clusterShift) {
                const cx = clampX(anchorX + p.clusterShift.x), cy = clampY(anchorY + p.clusterShift.y);
                fallbackCandidates.push([cx, cy]);
                if (!overlapsPlayer(cx, cy) && clearWorld(cx, cy, true)) {x = cx; y = cy; placed = true;}
            }
            if (overlapsPlayer(anchorX, anchorY) && p.clusterSize <= 1) {
                // Radial / up-right nudge away from marine center, capped <= MAX_ANCHOR_OFFSET_PX from victim anchor.
                const playerCx = (player.left + player.right) * 0.5;
                const playerCy = (player.top + player.bottom) * 0.5;
                let vx = anchorX + p.width * 0.5 - playerCx;
                let vy = anchorY + p.height * 0.5 - playerCy;
                const len = Math.hypot(vx, vy);
                if (len < 1) { vx = 0.8; vy = -0.6; } else { vx /= len; vy /= len; }
                const pxPerp = -vy, pyPerp = vx;
                const candidates: Array<[number, number]> = [];
                for (const dist of [18, 28, 38, 50, 62, 74]) {
                    candidates.push([anchorX + vx * dist, anchorY + vy * dist]);
                    candidates.push([anchorX + vx * dist + pxPerp * 14, anchorY + vy * dist + pyPerp * 14]);
                    candidates.push([anchorX + vx * dist - pxPerp * 14, anchorY + vy * dist - pyPerp * 14]);
                }
                // Up-right / side escape right near the victim when a crawler dies directly in front.
                candidates.push([anchorX + sideDir * 22, anchorY - 12]);
                candidates.push([vx >= 0 ? player.right + 8 : player.left - p.width - 8, anchorY - 6]);
                candidates.push([anchorX + 34, anchorY - 24]);
                candidates.push([anchorX - 34, anchorY - 24]);
                for (const [cxRaw, cyRaw] of candidates) {
                    const cx = clampX(cxRaw), cy = clampY(cyRaw);
                    if (!withinAnchor(cx, cy)) continue;
                    fallbackCandidates.push([cx, cy]);
                    if (overlapsPlayer(cx, cy) || !clearWorld(cx, cy)) continue;
                    x = cx; y = cy; placed = true; break;
                }
                // Fallback stays tightly anchored within MAX_ANCHOR_OFFSET_PX instead of throwing the number 120px north.
                if (!placed) {
                    const fx = clampX(anchorX + vx * 24);
                    const fy = clampY(anchorY + vy * 20 - 8);
                    if (withinAnchor(fx, fy)) {
                        fallbackCandidates.push([fx, fy]);
                        if (clearWorld(fx, fy)) { x = fx; y = fy; placed = true; }
                    }
                }
            } else if (!placed) {
                // Deterministic upward-arc fan-out capped within MAX_ANCHOR_OFFSET_PX of victim anchor.
                const offsets: ReadonlyArray<readonly [number, number]> = attacker
                    ? [[0, 0], [sideDir * 18, -6], [-sideDir * 18, -6], [0, -Math.min(28, p.height + 3)], [sideDir * 28, -22], [sideDir * 44, -34], [-sideDir * 44, -34]]
                    : [
                        [0, 0],
                        [sideDir * 16, -6],
                        [-sideDir * 16, -6],
                        [sideDir * 24, -18],
                        [-sideDir * 24, -18],
                        [0, -Math.min(30, p.height + 4)],
                        [sideDir * 30, 6],
                        [-sideDir * 30, 6],
                        [sideDir * 18, -32],
                        [sideDir * 42, -28],
                        [-sideDir * 42, -28],
                        [0, -54],
                        [sideDir * 56, -42],
                        [-sideDir * 56, -42],
                    ];
                for (const [dx, dy] of offsets) {
                    const cx = p.clusterSize > 1 ? clampX(anchorX + dx * 1.4) : clampX(anchorX + dx);
                    const cy = clampY(anchorY + dy);
                    if (!withinAnchor(cx, cy)) continue;
                    fallbackCandidates.push([cx, cy]);
                    if (overlapsPlayer(cx, cy) || !clearWorld(cx, cy)) continue;
                    x = cx; y = cy; placed = true; break;
                }
                if (!placed && p.clusterSize > 1) {
                    // Above a crowd at the top of the screen there may be no
                    // room to rise. Place the total outside the struck group.
                    let left = anchorX - p.width - 8, right = anchorX + p.width + 8;
                    for (const body of bodies) {
                        if (!p.contacts?.some(hit => (hit.targetId ?? hit.id) === body.id)) continue;
                        left = Math.min(left, body.left - p.width - 19);
                        right = Math.max(right, body.right + 19);
                    }
                    const lanes = anchorX - left < right - anchorX ? [anchorX, left, right] : [anchorX, right, left];
                    for (let attempt = 0; attempt < 9; attempt++) {
                        const row = [0, -1, 1][Math.floor(attempt / 3)];
                        const cx = clampX(lanes[attempt % 3]);
                        const cy = clampY(anchorY + row * (p.height + 4));
                        fallbackCandidates.push([cx, cy]);
                        if (overlapsPlayer(cx, cy) || !clearWorld(cx, cy)) continue;
                        x = cx; y = cy; placed = true; break;
                    }
                }
            }
            // High-priority crits, breaks, and kills must never vanish just because enemy threats crowd the space.
            if (!placed && p.priority >= 3) {
                if (!fallbackCandidates.length) fallbackCandidates.push([clampX(anchorX), clampY(anchorY)]);
                const pick = (checkRails: boolean): [number, number] | undefined => {
                    let best: [number, number] | undefined;
                    let bestCost = Infinity;
                    for (const pair of fallbackCandidates) {
                        const [cx, cy] = pair;
                        if (!clearHudAndWarnings(cx, cy, checkRails)) continue;
                        const cost = (overlapsPlayer(cx, cy) ? 2 : 0) + (clearFloats(cx, cy) ? 0 : 1);
                        if (!cost) return pair;
                        if (cost < bestCost) {bestCost = cost; best = pair;}
                    }
                    return best;
                };
                const forced = pick(true) ?? pick(false);
                if (forced) {
                    x = forced[0]; y = forced[1]; placed = true;
                }
            }
            setHudHidden(p.node, !placed);
            if (!placed) continue;
            p.placed = true; p.placedX = x; p.placedY = y;
            const totalScale = (actorScale * popScale).toFixed(3);
            // The cluster box reserves extra room for longer totals. Center the
            // actual condensed glyphs inside it, even during the initial pop.
            const cluster = p.clusterSize > 1;
            if (cluster) {
                const shift = p.clusterShift ??= {x: 0, y: 0};
                shift.x = x - anchorX;
                shift.y = y - anchorY;
            }
            const originX = cluster ? x + p.width * .5 : x;
            p.node.style.transform = `translate3d(${Math.round(originX)}px,${Math.round(y)}px,0) scale(${totalScale})${cluster ? ' translateX(-50%)' : ''}`;
            const fadeT = Math.min(1, p.life / FADE_OUT_SECONDS);
            p.node.style.opacity = (fadeT * fadeT * (3 - 2 * fadeT)).toFixed(3);
        }
    }
    clear(): void { this.castHits.clear(); this.eligibleCasts.clear(); this.periodicHits.clear(); this.pendingAbilityHits.length = 0; for (const p of this.pool) {
        p.life = 0;
        p.node.hidden = true;
    } }
    dispose(): void { this.disposed = true; this.motion.removeEventListener('change', this.onMotion); this.clear(); for (const p of this.pool)
        p.node.remove(); this.pool.length = 0; }
}
