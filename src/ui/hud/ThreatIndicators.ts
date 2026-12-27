import {QUILL_ANGLES, ranged, shoots} from '../../game/enemies/speciesTactics';
import {supportPower} from '../../game/enemies/elitePowers';
import type {DepthGame} from '../../DepthGame';
import './tacticalMarkers.css';
import {setHudAttribute, setHudHidden, setHudProperty, setHudText} from './dom';
import type {EncounterCues} from './EncounterCues';
import { hudLayoutRevision, hudObstructs, presentationObstructs } from './layout';
import type { DepthRenderer } from '../../render/DepthRenderer';
import type { EnemySnapshot } from '../../game/enemies/EnemySystem';
import { projectWorld, projectActorBounds, getViewportWidth, getViewportHeight, type ScreenPoint } from '../gameAdapter';
import type { HudEffect } from './effects';
import { formatDistance } from '../units';
export const THREAT_CAPACITY = 8;
export type ThreatKind = 'standard' | 'ranged' | 'elite' | 'champion' | 'boss';
export type ThreatBullet = Readonly<{
    x: number;
    y: number;
    kind: string;
    sourceX?: number;
    sourceY?: number;
    request: Readonly<{
        angle: number;
        speed: number;
    }>;
}>;
export type ThreatBoss = Readonly<{
    active: boolean;
    health: number;
    x: number;
    y: number;
    pendingTelegraph?: unknown;
}>;
type Point = {
    x: number;
    y: number;
};
type Marker = {
    node: HTMLDivElement;
    glyph: SVGPathElement;
    core: SVGPathElement;
    glint: SVGPathElement;
    count: HTMLSpanElement;
    x: number;
    y: number;
    radius: number;
    active: boolean;
};
type Candidate = {
    ids: number[];
    id: number;
    kind: ThreatKind;
    score: number;
    distance: number;
    angle: number;
    edgeAngle: number;
    count: number;
    attacking: boolean;
    inFlight: boolean;
    shotAngle: number;
    shotBlocked?:boolean;
    shotTargetX?:number;
    shotTargetY?:number;
    shotCharge: number;
    shotFamily?: EnemySnapshot['type'];
    tactical: '' | 'arrival' | 'sealed' | 'cleanup';
    approaching: boolean;
    point: ScreenPoint;
};
type Direction = {
    node: HTMLDivElement;
    life: number;
};
type Attack = {
    id: number;
    x: number;
    y: number;
    angle: number;
    life: number;
    ranged: boolean;
};
const NS = 'http://www.w3.org/2000/svg';
// Crisp telemetry marks: hex pip, gapped reticle diamond, ranked diamonds, fanged crown.
const shapePaths: Record<ThreatKind, string> = {
    standard: 'M16 11.4l4 2.3v4.6L16 20.6l-4-2.3v-4.6z',
    ranged: 'M8.5 16L16 8.5 23.5 16 16 23.5zM11.8 16h2.6M17.6 16h2.6M16 11.8v2.6M16 17.6v2.6',
    elite: 'M16 6.5l9.5 9.5-9.5 9.5L6.5 16zM11.5 18.5l4.5-4 4.5 4',
    champion: 'M16 5l11 11-11 11L5 16zM11 16.5l5-4.5 5 4.5M11 21l5-4.5 5 4.5',
    boss: 'M6 9l5.5 5.5L16 5l4.5 9.5L26 9l-3 16H9zM12 20l4 2.6 4-2.6',
};
/** Notched stealth arrowhead shared by the dark backing and the lit chevron. */
const CHEVRON_PATH = 'M5 4l22 12L5 28l7-12z';
/** Inner core notch near the tip keeps the bearing legible behind the type mark. */
const CHEVRON_CORE_PATH = 'M18.5 13.4L23.6 16l-5.1 2.6 1.3-2.6z';
const rank: Record<ThreatKind, number> = { standard: 0, ranged: 1, elite: 2, champion: 3, boss: 4 };
// Fixed sectors prevent a changing representative from chaining unrelated bearings.
const bearingSector = (angle: number) => (Math.round(angle / (Math.PI / 8)) + 16) % 16;
const clamp = (n: number) => Math.max(0, Math.min(1, n));

/** The mouth closes on the actual windup clock. Each lick of heat narrows
 * along the true bearing. The last tip stops at the projected cover hit. */
function paintShot(marker: Marker, end: number, charge: number, blocked: boolean, family?: EnemySnapshot['type']) {
    const span = Math.max(0, end - 16);
    const along = (t: number) => Math.round((16 + span * t) * 10) / 10;
    const jaw = 14 - 7 * charge;
    const pinch = 6 + 8 * charge;
    let ink = `M-7 ${16-jaw} Q13 4 16 16 Q10 12 4 11 L9 10Z
        M-2 ${17+jaw} Q6 23 14 15 Q13 25 6 25 L8 23Z
        M-4 16 Q${pinch} ${13-3*charge} 16 16 Q9 ${19+4*charge} -4 16Z`;
    let light = 'M3 16Q11 13 16 16Q9 18 3 16Z';
    // Keep these launch cues at the edge. The world pass owns the four
    // clipped rays and the landing pool. A centre streak would lie across
    // the Quillback's safe gap or across an empty patch under the shell.
    if (family === 'quillback') {
        const length = 17 + 10 * charge;
        for (const angle of QUILL_ANGLES) {
            const tip = 16 + Math.tan(angle) * length * 1.33;
            const y = 16 + (tip - 16) * .48;
            ink += `M11 16 Q21 ${y-3.4} ${16+length} ${tip} Q21 ${y+3.4} 11 16Z`;
            light += `M16 ${y-.7} L${13+length} ${tip} L19 ${y+1}Z`;
        }
    } else if (family === 'mortar') {
        // The small bead swells into the mouth before launch.
        const tip = 25 + charge * 9;
        ink += `M4 16 C18 10 16 -1 ${tip} 9 Q${tip+7} 17 ${tip-2} 21 C20 26 19 17 4 16Z`;
        light += `M15 14 Q${tip-8} 3 ${tip} 11 Q${tip-6} 9 15 14Z M${tip-3} 12q5 1 1 6Z`;
    } else if (span > 96) {
        // Separate tapered cuts fan away from the mouth, then draw
        // together as pressure builds. Leave air between the strokes.
        const push = .062 * charge;
        ink += `M12 14 Q${along(.07)} 7 ${along(.26+push)} 16 Q${along(.16)} 14 ${along(.09)} 16 L${along(.12)} 14 Q${along(.05)} 15 13 20Z
            M${along(.07)} 18 Q${along(.13)} 23 ${along(.23+push)} 19 Q${along(.14)} 26 ${along(.07)} 18Z
            M${along(.35)} 15 Q${along(.49)} 18 ${along(.64+push)} 15 Q${along(.56)} 22 ${along(.5)} 19 L${along(.54)} 21 Q${along(.45)} 22 ${along(.35)} 15Z
            M${along(.47)} 14 Q${along(.54+push)} 10 ${along(.65+push)} 13 Q${along(.56)} 12 ${along(.47)} 14Z
            M${along(.82-push)} 16 Q${along(.89)} 10.5 ${end} 16 Q${along(.92)} 16 ${along(.86)} 17Z`;
        const head = charge * .14;
        light += `M12 15 Q${along(.04+head)} 10 ${along(.17+head)} 15 Q${along(.07+head)} 13 12 16Z
            M${along(.36+head)} 16 Q${along(.43+head)} 17 ${along(.58+head)} 17 Q${along(.48+head)} 20 ${along(.36+head)} 16Z
            M${along(.79+push)} 15 Q${along(.88+push)} 12 ${end} 16Z`;
    } else if (span > 0) {
        ink += `M13 14 Q${along(.3)} 10.5 ${end} 16 Q${along(.16)} 15 13 19Z`;
        light += `M10 15 Q${along(.28)} 12 ${along(.71)} 15Z`;
    }
    if (blocked) {
        // Short, backwards splinters make an obstructed shot distinct.
        ink += `M${end} 16q-9 -2 -13 -10l8 3 -2 -6q7 4 7 13Z
            M${end} 16q-4 11 -16 8l8 -3 -4 -1Z
            M${end-5} 25l-4 7 1 -6Z M${end-17} 9l-7 -4 5 1Z`;
        light += `M${end} 16l-5 -7 1 5 -6 -3 7 6 -5 5Z`;
    }
    // The projected warning for an offscreen shooter is its own SVG. Keep
    // the lock visible through the gaps, ending at the same cover clip.
    setHudAttribute(marker.core, 'd', span > 96 ? `M16 15.1H${end}v1.8H16Z` : '');
    setHudAttribute(marker.glyph, 'd', ink);
    setHudAttribute(marker.glint, 'd', light);
}

/** Bearing-preserving intersection with one consistent inset desktop edge. */
export function threatEdgePoint(ox: number, oy: number, angle: number, width: number, height: number, out: Point): Point {
    const inset = 42, dx = Math.cos(angle), dy = Math.sin(angle);
    const x = Math.max(inset, Math.min(width - inset, ox));
    const y = Math.max(inset, Math.min(height - inset, oy));
    const tx = Math.abs(dx) < 1e-8 ? Infinity : ((dx > 0 ? width - inset : inset) - x) / dx;
    const ty = Math.abs(dy) < 1e-8 ? Infinity : ((dy > 0 ? height - inset : inset) - y) / dy;
    const distance = Math.max(0, Math.min(tx, ty));
    out.x = x + dx * distance;
    out.y = y + dy * distance;
    return out;
}
/** A hostile projectile threatens the marine only while its real trajectory approaches. */
export function projectileThreatens(bullet: ThreatBullet, player: Point): boolean {
    if (bullet.kind !== 'hazard' || bullet.request.speed <= 0)
        return false;
    const vx = Math.cos(bullet.request.angle) * bullet.request.speed, vy = Math.sin(bullet.request.angle) * bullet.request.speed;
    const dx = player.x - bullet.x, dy = player.y - bullet.y;
    const time = (dx * vx + dy * vy) / (vx * vx + vy * vy);
    return time >= 0 && time <= 2.5 && Math.hypot(dx - vx * time, dy - vy * time) < 70;
}
/** Spatial chevrons preserve bearing, aggregate nearby threats and never grow the DOM. */
export class ThreatIndicators {
    private readonly markers: Marker[] = [];
    private readonly candidates: Candidate[] = [];
    private readonly directions: Direction[] = [];
    private readonly attacks: Attack[] = [];
    private readonly point: ScreenPoint = { x: 0, y: 0, visible: false };
    private readonly source: ScreenPoint = { x: 0, y: 0, visible: false };
    private readonly aim: ScreenPoint = {x: 0, y: 0, visible: false};
    private readonly dock = document.getElementById('action-bar');
    private dockRevision = -1;
    private dockBounds?: DOMRect;
    private readonly edge: Point = { x: 0, y: 0 };
    private readonly bodyBounds = {left:0,top:0,right:0,bottom:0};
    private recentAttack = -1;
    private originX = 0;
    private originY = 0;
    private width = 0;
    private height = 0;
    constructor(host: HTMLElement, directions: HTMLElement, private renderer: DepthRenderer) {
        for (let i = 0; i < THREAT_CAPACITY; i++) {
            const node = document.createElement('div');
            node.className = 'threat-marker';
            node.hidden = true;
            const chevron = document.createElementNS(NS, 'svg');
            chevron.setAttribute('viewBox', '0 0 32 32');
            chevron.setAttribute('class', 'threat-chevron');
            const arrow = document.createElementNS(NS, 'path');
            arrow.setAttribute('d', CHEVRON_PATH);
            const backing = document.createElementNS(NS, 'path');
            backing.setAttribute('d', CHEVRON_PATH);
            backing.setAttribute('class','threat-chevron-backing');
            const core = document.createElementNS(NS, 'path');
            core.setAttribute('d', CHEVRON_CORE_PATH);
            core.setAttribute('class', 'threat-chevron-core');
            // Inline so the notch survives every chevron palette without a sibling stylesheet.
            core.setAttribute('style', 'fill:var(--void);stroke:none;opacity:.62');
            chevron.append(backing);
            chevron.append(arrow);
            chevron.append(core);
            const type = document.createElementNS(NS, 'svg');
            type.setAttribute('viewBox', '0 0 32 32');
            type.setAttribute('class', 'threat-type');
            const glyph = document.createElementNS(NS, 'path');
            const shotCore = document.createElementNS(NS, 'path');
            shotCore.setAttribute('class', 'shot-core');
            const glint = document.createElementNS(NS, 'path');
            glint.setAttribute('class', 'shot-glint');
            type.append(shotCore, glyph, glint);
            const count = document.createElement('span');
            count.className = 'threat-count';
            count.hidden = true;
            node.append(chevron, type, count);
            host.append(node);
            this.markers.push({ node, glyph, core: shotCore, glint, count, x: 0, y: 0, radius: 18, active: false });
            this.candidates.push({ ids: [], id: 0, kind: 'standard', score: -Infinity, distance: 0, angle: 0, edgeAngle: 0, count: 0, attacking: false, inFlight: false, shotAngle: 0, shotCharge: -1, tactical: '', approaching: false, point: { x: 0, y: 0, visible: false } });
        }
        for (let i = 0; i < 4; i++) {
            const node = document.createElement('div');
            node.className = 'damage-direction';
            node.hidden = true;
            directions.append(node);
            this.directions.push({ node, life: 0 });
        }
        for (let i = 0; i < 16; i++)
            this.attacks.push({ id: 0, x: 0, y: 0, angle: 0, life: 0, ranged: false });
    }
    effect(e: HudEffect, player: Point): void {
        if (e.type === 'enemy-attack' && !e.elitePower) {
            let index = this.attacks.findIndex(a => a.life > 0 && a.id === e.id);
            if (index < 0)
                index = this.attacks.findIndex(a => a.life <= 0);
            if (index < 0) {
                index = 0;
                for (let i = 1; i < this.attacks.length; i++)
                    if (this.attacks[i].life < this.attacks[index].life)
                        index = i;
            }
            const attack = this.attacks[index];
            attack.id = e.id ?? 0;
            attack.x = e.x;
            attack.y = e.y;
            attack.angle = e.angle ?? Math.atan2(player.y - e.y, player.x - e.x);
            attack.ranged = (e.family === 'spitter' || e.family === 'quillback') && !e.meleeShape;
            attack.life = attack.ranged ? 3 : .3;
            this.recentAttack = index;
        }
        if (e.type !== 'hurt')
            return;
        // Attack telegraphs remain useful for threat markers, but cannot identify
        // the source of a later pool/contact hit. Only this event owns its bearing.
        const origin = Number.isFinite(e.sourceX) && Number.isFinite(e.sourceY) ? {x:e.sourceX!,y:e.sourceY!} : undefined;
        if (!origin)
            return;
        projectWorld(this.renderer, origin.x, origin.y, this.source);
        projectWorld(this.renderer, player.x, player.y, this.point);
        let slot = this.directions.find(d => d.life <= 0);
        if (!slot)
            slot = this.directions.reduce((a, b) => a.life < b.life ? a : b);
        slot.life = .65;
        slot.node.hidden = false;
        slot.node.style.setProperty('--impact-life', '1');
        slot.node.style.left = `${this.point.x}px`;
        slot.node.style.top = `${this.point.y}px`;
        slot.node.style.setProperty('--angle', `${Math.atan2(this.source.y - this.point.y, this.source.x - this.point.x) + Math.PI / 2}rad`);
    }
    private inFlight(enemy: EnemySnapshot, player: Point, bullets?: readonly ThreatBullet[]): boolean {
        if (!shoots(enemy.type))
            return false;
        if (!bullets) {
            for (const attack of this.attacks)
                if (attack.life > 0 && attack.ranged && attack.id === enemy.id)
                    return true;
            return false;
        }
        for (const bullet of bullets) {
            if (!projectileThreatens(bullet, player))
                continue;
            let originX = enemy.x, originY = enemy.y;
            for (const attack of this.attacks)
                if (attack.life > 0 && attack.id === enemy.id) {
                    originX = attack.x;
                    originY = attack.y;
                    break;
                }
            const dx = bullet.x - originX, dy = bullet.y - originY, c = Math.cos(bullet.request.angle), s = Math.sin(bullet.request.angle);
            if (dx * c + dy * s >= -25 && dx * c + dy * s < 1400 && Math.abs(dx * s - dy * c) < 65)
                return true;
        }
        return false;
    }
    private consider(id: number, kind: ThreatKind, x: number, y: number, distance: number, attacking: boolean, inFlight: boolean, radius = 16, approaching = true, shotCharge = -1, aimX = x, aimY = y, tactical: Candidate['tactical'] = '', clipLane?: DepthGame['clipHostileLane'], shotFamily?: EnemySnapshot['type']): void {
        if (!tactical && kind !== 'boss' && !attacking && distance > 1000)
            return;
        projectWorld(this.renderer, x, y, this.point);
        if (!Number.isFinite(this.point.x) || !Number.isFinite(this.point.y))
            return;
        if(this.point.visible&&(shotCharge<0||this.renderer.visible(x,y))){
            const b=this.bodyBounds;
            // A center crossing the frame is not a visible body. Keep the native
            // danger bearing until the complete actor also clears screen/HUD.
            if(id < -1 ? !hudObstructs(this.point.x - 5,this.point.y - 5,this.point.x + 5,this.point.y + 5) : !projectActorBounds(this.renderer,id,x,y,radius,b)||b.left>32&&b.top>32&&b.right<this.width-32&&b.bottom<this.height-32&&!hudObstructs(b.left,b.top,b.right,b.bottom)&&!presentationObstructs(b.left,b.top,b.right,b.bottom))return;
        }
        const angle = Math.atan2(this.point.y - this.originY, this.point.x - this.originX);
        threatEdgePoint(this.originX, this.originY, angle, this.width, this.height, this.edge);
        const score = (shotCharge >= 0 ? 2000000 : attacking ? 1000000 : (tactical === 'arrival'||tactical==='sealed') ? 10000 : 0) - distance + rank[kind] * 5;
        let candidate: Candidate | undefined;
        for (const existing of this.candidates)
            if (tactical!=='sealed' && existing.tactical!=='sealed' && shotCharge<0 && existing.shotCharge<0 && existing.count > 0 && bearingSector(existing.angle) === bearingSector(angle)) {
                candidate = existing;
                break;
            }
        if (candidate) {
            candidate.count++;
            candidate.ids.push(id);
            candidate.attacking ||= attacking;
            candidate.inFlight ||= inFlight;
            candidate.approaching ||= approaching;
            if (rank[kind] > rank[candidate.kind])
                candidate.kind = kind;
            if (score <= candidate.score)
                return;
        }
        else {
            candidate = this.candidates[0];
            for (const slot of this.candidates)
                if (slot.score < candidate.score)
                    candidate = slot;
            if (score <= candidate.score)
                return;
            candidate.count = 1;
            candidate.ids.length = 0;
            candidate.ids.push(id);
            candidate.kind = kind;
            candidate.attacking = attacking;
            candidate.inFlight = inFlight;
            candidate.approaching = approaching;
        }
        candidate.tactical = tactical;
        candidate.shotCharge = shotCharge;
        candidate.shotBlocked = false;
        candidate.shotFamily = shotFamily;
        if (shotCharge >= 0) {
            const lane = clipLane?.({x, y}, {x: aimX, y: aimY});
            candidate.shotBlocked = lane?.blocked;
            projectWorld(this.renderer, lane?.point.x ?? aimX, lane?.point.y ?? aimY, this.aim, .8);
            candidate.shotTargetX=this.aim.x;candidate.shotTargetY=this.aim.y;
            candidate.shotAngle = Math.atan2(this.aim.y - this.point.y, this.aim.x - this.point.x);
        }
        candidate.id = id;
        candidate.score = score;
        candidate.distance = distance;
        candidate.angle = angle;
        candidate.point.x = this.edge.x;
        candidate.point.y = this.edge.y;
        candidate.edgeAngle = Math.atan2(this.edge.y - this.height / 2, this.edge.x - this.width / 2);
    }
    update(enemies: readonly EnemySnapshot[], player: Point, bounds: {
        left: number;
        top: number;
        right: number;
        bottom: number;
    }, bullets?: readonly ThreatBullet[], boss?: ThreatBoss, cues?: EncounterCues['locations'], cleanup = false, clipLane?: DepthGame['clipHostileLane']): void {
        this.width = getViewportWidth(this.renderer);
        this.height = getViewportHeight(this.renderer);
        this.originX = (bounds.left + bounds.right) / 2;
        this.originY = (bounds.top + bounds.bottom) / 2;
        for (const c of this.candidates) {
            c.count = 0;
            c.score = -Infinity;
        }
        for (const enemy of enemies) {
            if (enemy.health <= 0 || enemy.alpha < .2)
                continue;
            const power = enemy.elitePower;
            const casting = power && !supportPower(power.id) && (power.phase === 'warning' || power.phase === 'active');
            const lance = power?.id === 'lance' && power.phase === 'warning' ? power : undefined;
            const flight = !bullets && this.inFlight(enemy, player), attacking = casting || enemy.windupMs > 0 || enemy.chargeMs > 0 || enemy.meleePhase === 'windup' || enemy.meleePhase === 'strike' || !!enemy.pendingAttack || flight;
            const kind: ThreatKind = enemy.champion ? 'champion' : enemy.elite ? 'elite' : ranged(enemy.type) ? 'ranged' : 'standard';
            const winding = shoots(enemy.type) && enemy.pendingAttack === 'spit' && enemy.windupMs > 0;
            this.consider(enemy.id, kind, enemy.x, enemy.y, Math.hypot(enemy.x - player.x, enemy.y - player.y), attacking, flight, enemy.radius, (player.x - enemy.x) * enemy.velocityX + (player.y - enemy.y) * enemy.velocityY > 0,
                lance ? clamp(1 - lance.remainingMs / lance.durationMs) : winding ? clamp(1 - enemy.windupMs / enemy.windupDurationMs) : -1,
                lance?.endX ?? enemy.lockX, lance?.endY ?? enemy.lockY, cleanup && !attacking ? 'cleanup' : '', winding && enemy.type === 'spitter' ? clipLane : undefined, winding ? enemy.type : undefined);
        }
        let releaseShown=false;
        const windingShot=enemies.some(enemy=>enemy.pendingAttack==='spit'&&enemy.windupMs>0);
        if (bullets) for (let i = 0; i < bullets.length; i++) {
            const bullet = bullets[i];
            if (!projectileThreatens(bullet, player) || bullet.sourceX === undefined || bullet.sourceY === undefined) continue;
            projectWorld(this.renderer, bullet.sourceX, bullet.sourceY, this.source);
            if (this.source.visible && !hudObstructs(this.source.x - 8, this.source.y - 8, this.source.x + 8, this.source.y + 8)) continue;
            const released=!windingShot&&!releaseShown&&Math.hypot(bullet.x-bullet.sourceX,bullet.y-bullet.sourceY)<55;
            if(released)releaseShown=true;
            this.consider(-2 - i, 'ranged', bullet.x, bullet.y, Math.hypot(bullet.x - player.x, bullet.y - player.y),
                true, true, 0, true, released?1:-1, bullet.x + Math.cos(bullet.request.angle) * 100, bullet.y + Math.sin(bullet.request.angle) * 100);
        }
        if (cues) for (let i = 0; i < cues.length; i++) {
            const cue = cues[i];
            if (cue.life > 0) this.consider(-10000 - i, 'standard', cue.x, cue.y,
                Math.hypot(cue.x - player.x, cue.y - player.y), false, false, 0, false, -1, cue.x, cue.y, cue.kind==='priority'?'sealed':'arrival');
        }
        if (boss?.active && boss.health > 0)
            this.consider(-1, 'boss', boss.x, boss.y, Math.hypot(boss.x - player.x, boss.y - player.y), !!boss.pendingTelegraph, false, 92);
        for (const marker of this.markers) marker.active = false;
        if (this.dockRevision !== hudLayoutRevision()) {
            this.dockBounds = this.dock?.getBoundingClientRect();
            this.dockRevision = hudLayoutRevision();
        }
        const tray = this.dockBounds;
        // Place high-priority groups first, so lower-priority groups yield their edge space.
        for (let order = 0; order < THREAT_CAPACITY; order++) {
            let index = -1;
            for (let i = 0; i < THREAT_CAPACITY; i++)
                if (this.candidates[i].count > 0 && (index < 0 || this.candidates[i].score > this.candidates[index].score))
                    index = i;
            if (index < 0)
                break;
            const candidate = this.candidates[index], marker = this.markers[order];
            candidate.count = -candidate.count;
            const near = clamp(1 - candidate.distance / 1000), scale = 1 + near * .18, radius = 25 * scale;
            let x = candidate.point.x, y = candidate.point.y, found = false;
            for (let attempt = 0; attempt < 41; attempt++) {
                const offset = attempt === 0 ? 0 : Math.ceil(attempt / 2) * .055 * (attempt % 2 ? 1 : -1), theta = candidate.edgeAngle + offset;
                // A health bar at the lip of the frame can cover the bearing.
                // Keep the first safe slot if none nearby clears the bar.
                if (found && Math.abs(offset) > Math.PI / 16) break;
                threatEdgePoint(this.width / 2, this.height / 2, theta, this.width, this.height, this.edge);
                const px = this.edge.x;
                // The charged-shot glyph rotates and extends beyond the marker disc.
                // Reserve the whole bottom band, including status beside the tray.
                const shotCeiling = (tray?.top ?? this.height) - radius * 2 - 16;
                const py = candidate.shotCharge >= 0 ? Math.min(this.edge.y, shotCeiling)
                    : candidate.attacking && tray && px + radius >= tray.left && px - radius <= tray.right
                    && this.edge.y + radius >= tray.top ? Math.min(this.edge.y, tray.top - radius - 8) : this.edge.y;
                if (px - radius < 8 || py - radius < 8 || px + radius > this.width - 8 || py + radius > this.height - 8)
                    continue;
                if (px + radius > bounds.left - 12 && px - radius < bounds.right + 12 && py + radius > bounds.top - 12 && py - radius < bounds.bottom + 12)
                    continue;
                if (hudObstructs(px - radius, py - radius, px + radius, py + radius) || presentationObstructs(px - radius, py - radius, px + radius, py + radius))
                    continue;
                let occupied = false;
                for (let i = 0; i < order; i++) {
                    const other = this.markers[i];
                    if (other.active && Math.hypot(other.x - px, other.y - py) < other.radius + radius + 8) {
                        occupied = true;
                        break;
                    }
                }
                if (occupied)
                    continue;
                if (this.renderer.healthBarObstructs(px-radius, py-radius, px+radius, py+radius)) {
                    if (!found) {x = px; y = py; found = true;}
                    continue;
                }
                x = px;
                y = py;
                found = true;
                break;
            }
            if(!found&&candidate.shotCharge>=0&&!candidate.inFlight){
                // A committed warning gets the visible lip of the dock even
                // when other HUD regions consumed the perimeter slots.
                x=Math.max(radius+8,Math.min(this.width-radius-8,candidate.point.x));
                y=Math.max(radius+8,Math.min((tray?.top??this.height)-2*radius-16,candidate.point.y));
                found=true;
            }
            if (!found) continue;
            marker.x = x;
            marker.y = y;
            marker.radius = radius;
            marker.active = true;
            marker.node.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) scale(${candidate.attacking ? scale : scale*.78})`;
            setHudProperty(marker.node.style, '--threat-opacity', String(candidate.attacking ? .88 + near * .12 : .5));
            setHudAttribute(marker.node, 'data-kind', candidate.kind);
            setHudAttribute(marker.node, 'data-elite', String(rank[candidate.kind] >= 2));
            setHudAttribute(marker.node, 'data-attacking', String(candidate.attacking));
            setHudAttribute(marker.node, 'data-approaching', String(candidate.approaching));
            setHudAttribute(marker.node, 'data-in-flight', String(candidate.inFlight));
            setHudAttribute(marker.node, 'data-enemy-id', String(candidate.id));
            setHudAttribute(marker.node, 'data-enemy-ids', candidate.ids.join(','));
            marker.node.dataset.bearing = String(candidate.angle);
            marker.node.dataset.distance = String(candidate.distance);
            marker.node.dataset.near = String(near);
            const shot = candidate.shotCharge >= 0;
            setHudAttribute(marker.node, 'data-ranged-shot', String(shot));
            setHudAttribute(marker.node, 'data-tactical', candidate.tactical);
            const laneX=(candidate.shotTargetX??x)-x,laneY=(candidate.shotTargetY??y)-y;
            const lastStroke=shot&&!candidate.inFlight;
            const bearing = lastStroke ? Math.atan2(laneY, laneX) : shot ? candidate.shotAngle : candidate.angle;
            marker.node.style.setProperty('--bearing', `${bearing}rad`);
            if (shot) {
                const end = lastStroke ? 16 + Math.hypot(laneX, laneY) * 32 / (30 * scale) : 64;
                paintShot(marker, end, candidate.shotCharge, !!candidate.shotBlocked, candidate.shotFamily);
            } else {
                setHudAttribute(marker.glyph, 'd', candidate.tactical === 'sealed' ? 'M3 9l3 11h20l3-11-8 5-5-8-5 8z' : candidate.tactical === 'arrival' ? 'M6 24V8h20v16M11 24v-5h10v5' : candidate.tactical === 'cleanup' ? 'M6 11V6h5m10 0h5v5m0 10v5h-5m-10 0H6v-5M16 13v6' : shapePaths[candidate.kind]);
            }
            setHudProperty(marker.node.style, '--shot-strength', String(shot ? .7 + candidate.shotCharge * .3 - (candidate.inFlight ? 0 : Math.sin(candidate.shotCharge * Math.PI * 2) ** 2 * .14) : 1));
            const count = -candidate.count;
            setHudHidden(marker.count, count <= 1);
            setHudText(marker.count, count > 1 ? String(count) : '');
            setHudAttribute(marker.node, 'data-count', String(count));
            marker.node.setAttribute('aria-label', candidate.tactical==='sealed'?'Sealed entry':`${count > 1 ? `${count} threats, ` : ''}${candidate.kind}, ${formatDistance(candidate.distance)}${shot ? candidate.inFlight ? ', incoming projectile' : candidate.shotFamily === 'quillback' ? ', four quills charging' : candidate.shotFamily === 'mortar' ? ', acid shell charging' : candidate.shotBlocked ? ', shot blocked by cover' : ', shot charging' : candidate.attacking ? ', attacking' : ''}`);
        }
        for (const marker of this.markers) {
            if (marker.node.hidden === marker.active) marker.node.hidden = !marker.active;
        }
    }
    obstructs(left: number, top: number, right: number, bottom: number): boolean {
        for (const marker of this.markers) {
            if (!marker.active) continue;
            const {x, y, radius} = marker;
            if (left < x + radius && right > x - radius && top < y + radius && bottom > y - radius) return true;
        }
        return false;
    }
    tick(dt: number): void {
        for (const attack of this.attacks)
            attack.life = Math.max(0, attack.life - dt);
        for (const d of this.directions) {
            if (!d.life)
                continue;
            d.life = Math.max(0, d.life - dt);
            d.node.hidden = !d.life;
            d.node.style.setProperty('--impact-life', String(d.life / .65));
        }
    }
    clear(): void {
        for (const m of this.markers) {
            m.node.hidden = true;
            m.active = false;
        }
        for (const d of this.directions) {
            d.node.hidden = true;
            d.life = 0;
        }
        for (const a of this.attacks)
            a.life = 0;
        this.recentAttack = -1;
    }
    dispose(): void {
        this.clear();
        for (const m of this.markers)
            m.node.remove();
        for (const d of this.directions)
            d.node.remove();
        this.markers.length = 0;
        this.directions.length = 0;
        this.candidates.length = 0;
        this.attacks.length = 0;
    }
}
