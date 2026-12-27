import {icon} from '../icons';
import type {DepthGame} from '../../DepthGame';
import type {DepthRenderer} from '../../render/DepthRenderer';
import {getGraphicsOptions, getViewportWidth, getViewportHeight, projectWorld, projectActorBounds, actorHeaderTop} from '../gameAdapter';
import {hudObstructs, presentationObstructs} from './layout';
import {threatEdgePoint} from './ThreatIndicators';
import {setHudAttribute, setHudHidden, setHudText} from './dom';

import type {EncounterCues} from './EncounterCues';

const paleCrest = '#dbe8f1';
const violet = '#c3a9ed';
const amber = '#ffa657', seaGlass = '#7ce9d3';
// Sill cap, return down the end plate, then the sheltered deck.
const sill = [[0,-18,1.62], [0,-19,.05], [0,-64,.05], [-58,-64,.05]] as const;
const cinders = [[-.88,26],[-.38,41],[.19,29],[.71,35],[1.13,18]] as const;

/** A tapered brush stroke with a bright leading edge and a darker underside.
 * Endpoints stay on the projected surface even as the camera moves. */
function glint(ctx: CanvasRenderingContext2D, x: number, y: number, endX: number, endY: number,
    width: number, color: string, bow = 0) {
    const dx = endX - x, dy = endY - y;
    const length = Math.hypot(dx, dy);
    if (!(length > 1) || !Number.isFinite(length)) return;
    ctx.save();
    ctx.transform(dx / length, dy / length, -dy / length, dx / length, x, y);
    const alpha = ctx.globalAlpha;
    for (let layer = 0; layer < 3; layer++) {
        const w = width * (layer === 0 ? 1.65 : layer === 1 ? 1 : .39);
        const start = layer === 2 ? .31 * length : 0;
        ctx.fillStyle = layer === 0 ? '#13212d' : layer === 1 ? color : '#fffced';
        ctx.globalAlpha = alpha * (layer === 0 ? .55 : 1);
        ctx.beginPath();
        ctx.moveTo(start, 0);
        ctx.bezierCurveTo(.47 * length, bow - .14 * w, .88 * length, .6 * bow - w, length, 0);
        ctx.bezierCurveTo(.92 * length, .45 * bow + .84 * w, .56 * length, bow + .35 * w, start, 0);
        ctx.fill();
    }
    ctx.restore();
}

export class TargetMarkers {
    private readonly canvas = document.createElement('canvas');
    private readonly context = this.canvas.getContext('2d');
    private readonly point = {x: 0, y: 0, visible: false};
    private readonly marine = {x: 0, y: 0, visible: false};
    private readonly edge = {x: 0, y: 0};
    private readonly origin = {x: 0, y: 0, visible: false};
    private readonly reflection = {x: 0, y: 0, visible: false};
    private readonly motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    private readonly resistance = new Map<number,{started:number;active:boolean;angle:number}>();
    private room = -1;
    private readonly banked = document.createElement('div');
    private readonly broodIcons = {
        relay: document.createElement('div'),
        supply: document.createElement('div'),
    };
    private painted = false;
    private readonly body = {left: 0, top: 0, right: 0, bottom: 0};

    constructor(host: HTMLElement) {
        this.canvas.style.cssText = 'position:absolute;inset:0;pointer-events:none';
        this.canvas.hidden = true;
        host.prepend(this.canvas);
        this.banked.className='banked-wound-marker';
        this.banked.hidden=true;
        host.append(this.banked);
        for(const [destination,marker] of Object.entries(this.broodIcons)){
            marker.innerHTML=icon(destination==='relay'?'overdrive':'armor');
            marker.style.cssText='position:absolute;width:26px;height:26px;color:#ccf8eb;background:#0d201f;border:1px solid #689e91;pointer-events:none';
            marker.hidden=true;
            host.append(marker);
        }
    }

    update(game: DepthGame, renderer: DepthRenderer, cues: EncounterCues['locations'], hintTargetId: number | null, showDamage=true) {
        const ctx = this.context;
        if (!ctx || game.status !== 'playing') {
            setHudHidden(this.canvas, true);
            setHudHidden(this.banked, true);
            for (const marker of Object.values(this.broodIcons)) setHudHidden(marker, true);
            return;
        }
        const width = getViewportWidth(renderer), height = getViewportHeight(renderer);
        const enemies = game.enemies.snapshot.enemies;
        if (this.canvas.width !== width) this.canvas.width = width;
        if (this.canvas.height !== height) this.canvas.height = height;
        if (this.painted) ctx.clearRect(0, 0, width, height);
        this.painted = false;
        const calm = this.motion.matches;
        const bearing = game.sealedEntryBearing;
        if (bearing) {
            const from = projectWorld(renderer, bearing.from.x, bearing.from.y, this.origin, .15);
            const to = projectWorld(renderer, bearing.to.x, bearing.to.y, this.point, .15);
            const dx = to.x - from.x, dy = to.y - from.y;
            const reach = Math.min(68, Math.hypot(dx, dy));
            if (from.visible && reach > 5 && Number.isFinite(dx) && Number.isFinite(dy)) {
                this.painted = true;
                // The bright nose points to the sealed hatch even when it is offscreen.
                // Keep the tail short so the crown at the fallen leader stays legible.
                const life = Math.min(1, (bearing.until - game.elapsed) / 2);
                const travel = calm ? 1 : 1 - Math.max(0, 3 * life - 2) ** 3;
                const nose = reach * (.54 + .46 * travel);
                const curl = calm ? 0 : 2 * Math.sin(5.1 * game.elapsed);
                ctx.save();
                ctx.translate(from.x, from.y);
                ctx.rotate(Math.atan2(dy, dx));
                ctx.globalAlpha = Math.min(1, life * 6);
                glint(ctx, nose * .16, 1, nose, 0, 7.5, seaGlass, -2);
                glint(ctx, nose * .35, -8 - curl, nose * .85, -4, 3.2, paleCrest, -3);
                glint(ctx, nose * .08, 8, nose * .58, 4 + curl, 2.4, '#73bde5', 1);
                ctx.restore();
            }
        }
        const preview = game.relayCoverPreview;
        if (preview) this.relay(ctx, renderer, game, preview, calm);
        for (const cue of cues) {
            if (cue.life <= 0) continue;
            const point = projectWorld(renderer, cue.x, cue.y, this.point, .12);
            const {x, y} = point;
            if (!point.visible || hudObstructs(x - 28, y - 20, x + 28, y + 20)) continue;
            this.painted = true;
            ctx.save();
            if (cue.kind === 'priority') {
                ctx.globalAlpha = cue.life * .8;
                ctx.strokeStyle = '#81c8b7';
                ctx.lineWidth = 2;
                this.crest(ctx, x, y);
            } else {
                // A fresh breach kicks up hot grit. When the flank closes the
                // cooler light falls back into the seam instead of rising.
                const closed = cue.kind === 'pincer-broken' || cue.kind === 'escort-broken';
                const life = Math.min(1, cue.life / (closed ? 2 : 1));
                const tint = closed ? seaGlass : amber;
                const t = calm ? .51 : closed ? life : 1 - life * life;
                ctx.globalAlpha = Math.min(.95, life * 1.8);
                ctx.translate(x, y);
                glint(ctx, -15 - 12 * t, 3, 5, 0, 5.4, tint, 2);
                glint(ctx, 22 + 5 * t, -3, -3, 0, 3.7, tint, -1.2);
                glint(ctx, -2, -3 * t, -12 * t, -4 - 15 * t, 3.1, tint, -2.4);
                glint(ctx, 3 + 4 * t, -5 * t, 7 + 11 * t, -3 - 10 * t, 2.4, paleCrest, -.8);
            }
            ctx.restore();
        }
        if (this.room !== game.roomRevision) {this.room=game.roomRevision;this.resistance.clear();}
        let tokens: CSSStyleDeclaration | undefined;
        let showBanked = false, showRelay = false, showSupply = false;
        for (const enemy of enemies) {
            if(showDamage&&enemy.arrivalBanked&&projectActorBounds(renderer,enemy.id,enemy.x,enemy.y,enemy.radius,this.body)){
                const x=(this.body.left+this.body.right)/2;
                const y=actorHeaderTop(renderer,enemy.id,this.body)-(enemy.priority||enemy.controlResistant?38:24);
                if(x>=65&&x<=width-65&&y>=32&&y<height&&!hudObstructs(x-60,y-12,x+60,y+12)){
                    const amount = String(Math.round(enemy.arrivalBanked));
                    setHudText(this.banked, amount);
                    setHudAttribute(this.banked, 'aria-label', `${amount} banked`);
                    this.banked.style.transform=`translate(${x}px,${y}px) translate(-50%,-50%)`;
                    showBanked = true;
                }
            }
            if (enemy.podStage) {
                const point = projectWorld(renderer, enemy.x, enemy.y, this.point, .08);
                if(enemy.broodDestination&&Number.isFinite(point.x)&&Number.isFinite(point.y)){
                    let x=point.x,y=point.y+23;
                    if(!point.visible){
                        const p=projectWorld(renderer,game.player.x,game.player.y,this.marine,.08);
                        const bearing=Math.atan2(point.y-p.y,point.x-p.x);
                        ({x,y}=threatEdgePoint(p.x,p.y,bearing,width,height,this.edge));
                    }
                    if(!hudObstructs(x-13,y-13,x+13,y+13)){
                        const marker=this.broodIcons[enemy.broodDestination];
                        marker.style.transform=`translate(${x-13}px,${y-13}px)`;
                        if (enemy.broodDestination === 'relay') showRelay = true;
                        else showSupply = true;
                    }
                }
                if (point.visible) {
                    tokens ??= getComputedStyle(this.canvas);
                    this.painted = true;
                    const tint = tokens.getPropertyValue('--danger').trim() || tokens.getPropertyValue('--text').trim();
                    // Shell tension bleeds down both sides as the hatch nears.
                    // The two seams stop at the feet, clear of the opening pod.
                    const life = enemy.podStage === 'sealed' ? 1 :
                        Math.max(.05, Math.min(1, ((enemy.podProgress ?? 0) - .2) / .45));
                    const pulse = calm ? .5 : .5 + .5 * Math.sin(game.elapsed * 5.2 + enemy.id * 3);
                    const width = projectActorBounds(renderer, enemy.id, enemy.x, enemy.y, enemy.radius, this.body)
                        ? Math.max(12, Math.min(46, (this.body.right - this.body.left) * .59)) : 25;
                    ctx.save();
                    ctx.translate(point.x, point.y);
                    for (const sign of [-1, 1]) {
                        const reach = width * (.27 + life);
                        const spark = width * (.79 + .09 * pulse);
                        glint(ctx, sign * width * .38, width * .56, sign * spark, width * .56 - reach,
                            3.8 + pulse, tint, sign * (.32 + .44 * life) * width);
                        glint(ctx, sign * width * .68, width * .58, sign * (spark + width * .47),
                            width * .43 - reach * .57, 2.4, tint, sign * width * .23);
                    }
                    ctx.restore();
                }
            }
            if (enemy.id === hintTargetId && !enemy.priority && enemy.health > 0 && enemy.alpha >= .2) {
                const {x, y, visible} = projectWorld(renderer, enemy.x, enemy.y, this.point, 1.6);
                if (visible && !hudObstructs(x - 8, y - 8, x + 8, y + 8) &&
                    !presentationObstructs(x - 8, y - 8, x + 8, y + 8)) {
                    this.painted = true;
                    ctx.strokeStyle = '#08151d';
                    ctx.fillStyle = '#d8f4ff';
                    ctx.lineWidth = 3;
                    ctx.beginPath();
                    ctx.moveTo(x - 6, y - 5);
                    ctx.lineTo(x + 6, y - 5);
                    ctx.lineTo(x, y + 2);
                    ctx.closePath();
                    ctx.stroke();
                    ctx.fill();
                }
            }
            if (enemy.health <= 0 || enemy.alpha < .2 || (!enemy.priority && !enemy.controlResistant)) continue;
            const body = this.body;
            if (!projectActorBounds(renderer, enemy.id, enemy.x, enemy.y, enemy.radius, body)) continue;
            const x = (body.left + body.right) / 2, y = actorHeaderTop(renderer,enemy.id,body) - 12;
            let resisted = false;
            if(enemy.controlResistant){
                const active = game.boonStatuses(enemy.id).controlResisted;
                const state = this.resistance.get(enemy.id) ?? {started:-Infinity,active:false,angle:0};
                if(active&&!state.active&&game.elapsed-state.started>=1.1) {
                    state.started=game.elapsed;
                    const p = projectWorld(renderer, game.player.x, game.player.y, this.marine, 1);
                    state.angle = Math.atan2(p.y - (body.top + body.bottom) * .5, p.x - x);
                }
                state.active=active;
                this.resistance.set(enemy.id,state);
                const age = game.elapsed-state.started;
                resisted = age<.42;
                if (resisted && !hudObstructs(body.left,body.top,body.right,body.bottom)) {
                    this.painted=true;
                    this.deflect(ctx, renderer, state.angle, age / .42, calm);
                }
            }
            if (x < 20 || x > width - 20 || y < 34 || y > height - 20 ||
                hudObstructs(x - 28, y - 24, x + 28, y + 12) ||
                presentationObstructs(x - 28, y - 24, x + 28, y + 12)) continue;
            this.painted = true;
            ctx.lineJoin = 'round';
            if (enemy.priority) {
                ctx.strokeStyle = paleCrest;
                ctx.lineWidth = 2.8;
                this.crest(ctx,x,y);
            }
            if (enemy.controlResistant) {
                const iconX = x + (enemy.priority ? 23 : 0);
                ctx.strokeStyle = resisted ? '#f2dfff' : violet;
                ctx.lineWidth = 2.4;
                ctx.beginPath();
                ctx.moveTo(iconX - 6, y - 6);
                ctx.lineTo(iconX + 6, y - 6);
                ctx.lineTo(iconX + 5, y + 2);
                ctx.lineTo(iconX, y + 7);
                ctx.lineTo(iconX - 5, y + 2);
                ctx.closePath();
                this.outline(ctx);
            }
        }
        // An empty canvas still occupies a full viewport in the compositor.
        // Draw before revealing it. The DOM markers have their own lifetimes.
        setHudHidden(this.canvas, !this.painted);
        setHudHidden(this.banked, !showBanked);
        setHudHidden(this.broodIcons.relay, !showRelay);
        setHudHidden(this.broodIcons.supply, !showSupply);
    }

    /** A glancing impact catches one edge of the armour. The contact follows
     * the body but the sparks keep the bearing from the start of the hit. */
    private deflect(ctx: CanvasRenderingContext2D, renderer: DepthRenderer, angle: number, age: number, calm: boolean) {
        const {left, top, right, bottom} = this.body;
        const x = (left + right) * .5, y = (top + bottom) * .5;
        const rx = Math.max(12, (right - left) * .36), ry = Math.max(10, (bottom - top) * .14);
        const cx = x + Math.cos(angle + .69) * rx, cy = y + Math.sin(angle + .69) * ry;
        const t = calm ? .39 : 1 - .78 * (1 - age) ** 2;
        const fade = 1 - age ** 3;
        const light = calm ? 0 : getGraphicsOptions(renderer).flashIntensity;
        // The glancing slash contracts first. The fragments continue outward.
        const span = Math.min(58, rx * 1.12) * (1 - .55 * t * t);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(angle + .46);
        if (light > 0) {
            const glow = ctx.createRadialGradient(0,0,0,0,0,span);
            glow.addColorStop(0, '#f5ecff');
            glow.addColorStop(.31, '#bf96f6c4');
            glow.addColorStop(1, '#853ded00');
            ctx.globalAlpha = (1 - age) ** 3 * light;
            ctx.fillStyle = glow;
            ctx.fillRect(-span,-span,span * 2,span * 2);
        }
        ctx.globalAlpha = fade * (.8 + .2 * light) * (calm ? 1 : 1 - age * age);
        glint(ctx, -span * .82, -span * 1.3, 0, span * .24, 11, '#b281f9', -span * .47);
        glint(ctx, -span * .35, span * .98, 3, -span * .12, 6, '#a6d9fc', span * .22);
        glint(ctx, -span * .51, -5, 16, 5, 6, paleCrest, 2);
        ctx.restore();
        ctx.save();
        ctx.globalAlpha = fade * (.7 + .3 * light);
        const tail = calm ? .08 : Math.max(0, t - .49 * (1 - age));
        for (const [spread, speed] of cinders) {
            const a = angle + spread * 1.54;
            const vx = speed * Math.cos(a) * 3.2, vy = speed * Math.sin(a) * 2.85 - 26;
            glint(ctx, cx + vx * tail, cy + vy * tail + 48 * tail * tail,
                cx + vx * t, cy + vy * t + 48 * t * t, 4.9, spread < 0 ? violet : '#a9deff', -spread * 5);
        }
        // Keep the short readout clear of the shield pip and the actor's face.
        const labelY = top + Math.min(21, (bottom - top) * .11);
        const clear = labelY > 13 && x > 45 && x < getViewportWidth(renderer) - 45 &&
            !hudObstructs(x-45,labelY-12,x+45,labelY+12) && !presentationObstructs(x-45,labelY-12,x+45,labelY+12) &&
            !renderer.healthBarObstructs(x-45,labelY-12,x+45,labelY+12);
        ctx.globalAlpha = fade;
        ctx.font = '700 16px Barlow, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#211730';
        ctx.fillStyle = '#f2e7ff';
        ctx.strokeText('RESISTED', x, clear ? labelY : y);
        ctx.fillText('RESISTED', x, clear ? labelY : y);
        ctx.restore();
    }

    private relay(ctx: CanvasRenderingContext2D, renderer: DepthRenderer, game: DepthGame,
        preview: NonNullable<DepthGame['relayCoverPreview']>, calm: boolean) {
        const stop = projectWorld(renderer, preview.x, preview.y, this.point, 1.62);
        if (!stop.visible) return;
        // The native hostile rounds fly at .95m. Put the wake directly
        // behind each live projectile, never ahead of it or through cover.
        const start = projectWorld(renderer, preview.from.x, preview.from.y, this.origin, .95);
        const wall = projectWorld(renderer, preview.x, preview.y, this.reflection, .95);
        const dx = wall.x - start.x, dy = wall.y - start.y;
        const reach = Math.hypot(dx, dy);
        if (!Number.isFinite(reach) || reach < 1) return;
        this.painted = true;
        const phase = calm ? 0 : game.elapsed * 3.1;
        const impact = Math.max(0, (preview.impactUntil ?? 0) - game.elapsed);
        const flash = getGraphicsOptions(renderer).flashIntensity;
        const ux = dx / reach, uy = dy / reach;
        ctx.save();
        ctx.translate(start.x, start.y);
        ctx.rotate(Math.atan2(dy, dx));
        // Two short, fading catches of light preserve the firing bearing
        // between shots. Keep the centre of the lane free for the marine.
        ctx.globalAlpha = .68;
        const span = Math.min(53, reach * .24);
        glint(ctx, 0, 0, span, 0, 4.1, '#ff926b', -1.5);
        glint(ctx, reach - span, 0, reach, 0, 4.7, '#ff926b', 1.3);
        if (!calm) for (const round of game.bullets) {
            if (!round.preview || (round.previewAt ?? 0) > game.elapsed) continue;
            const p = projectWorld(renderer, round.x, round.y, this.reflection, .95);
            const head = Math.min(reach, (p.x - start.x) * ux + (p.y - start.y) * uy);
            const tail = Math.max(0, head - 50);
            ctx.globalAlpha = .56 + .33 * flash;
            glint(ctx, tail, 0, head, 0, 4.6, '#ff8461', 1);
        }
        ctx.restore();

        // Reflections split at the corners. The light turns from hot brass
        // on the struck face to cool mint along the protected floor.
        ctx.save();
        let x = stop.x, y = stop.y;
        for (let i = 0; i < sill.length; i++) {
            const [ox, oz, height] = sill[i];
            const edge = projectWorld(renderer, preview.x + ox, preview.y + oz, this.reflection, height);
            const shine = calm ? .65 : .5 + .5 * Math.cos(phase - 1.12 * i);
            const at = .14 + .18 * (1 - shine);
            ctx.globalAlpha = .69 + .23 * shine;
            glint(ctx, x + (edge.x - x) * at, y + (edge.y - y) * at,
                edge.x, edge.y, 4.4 + 1.7 * shine, i < 2 ? amber : seaGlass);
            x = edge.x;
            y = edge.y;
        }
        ctx.globalAlpha = .76 + .2 * Math.min(1, impact) * flash;
        glint(ctx, stop.x - ux * 21, stop.y - uy * 21, stop.x, stop.y, 5.6, amber, 1.4);
        const age = 1.3 - impact;
        if (!calm && flash > 0 && age >= 0 && age < .28) {
            const t = age / .28;
            ctx.globalAlpha = (1 - t * t) * flash;
            for (const [offset, speed] of cinders) {
                const a = Math.atan2(-dy, -dx) + offset;
                const vx = speed * Math.cos(a), vy = speed * Math.sin(a) - 7;
                const tail = Math.max(0, t - .27);
                glint(ctx, stop.x + vx * tail, stop.y + vy * tail + 14 * tail * tail,
                    stop.x + vx * t, stop.y + vy * t + 14 * t * t, 2.6, amber);
            }
        }
        ctx.restore();
    }

    private crest(ctx:CanvasRenderingContext2D,x:number,y:number){
        ctx.beginPath();
        ctx.moveTo(x-13,y-7);
        ctx.lineTo(x-10,y+4);
        ctx.lineTo(x+10,y+4);
        ctx.lineTo(x+13,y-7);
        ctx.lineTo(x+5,y-2);
        ctx.lineTo(x,y-10);
        ctx.lineTo(x-5,y-2);
        ctx.closePath();
        this.outline(ctx);
    }

    private outline(ctx:CanvasRenderingContext2D){
        ctx.save();
        ctx.fillStyle=ctx.strokeStyle='#09141de0';
        ctx.lineWidth+=3;
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        ctx.stroke();
    }

    dispose() { this.banked.remove(); this.canvas.remove(); for(const marker of Object.values(this.broodIcons))marker.remove(); }
}
