import type {AbilityEvent} from '../../game/abilities/contract';
import type {DepthRenderer} from '../../render/DepthRenderer';
import {getViewportHeight, getViewportWidth, projectActorBounds, projectWorld, type getMasteryPreview} from '../gameAdapter';
import {hudObstructs, presentationObstructs} from './layout';
import type {ScreenBox} from './weaponInput';
import {icon} from '../icons';
import {setHudAttribute, setHudHidden} from './dom';
import '../styles/mastery.css';

/** A mastery prompt is a key cap and the ability's icon; the sentence is announced, not drawn. */
const prompt = {
    glacier: {color:'cryo', key:'F', icon:'glacier', text:'F: Shatter Glacier'},
    flashfire: {color:'pyro', key:'Q', icon:'flashfire', text:'Detonate'},
    ram: {color:'kinetic', key:'SHIFT', icon:'ram', text:'Shift: Ram into Bulwark'},
} as const;
type MasteryAbility = keyof typeof prompt;
type Point = {x: number; y: number};
type Body = Point & {id: number; radius: number};
type Preview = ReturnType<typeof getMasteryPreview>;

// Tiny local brush strokes, all planted at (0,0). Only their orientation
// follows the source. A long jump never stretches them across the room.
function wisp(edge: string, light: string, sparks: string) {
    return `<svg viewBox="-32 -16 48 32" width="48" height="32" fill="currentColor" aria-hidden="true">
        <g class="mastery-wake"><path d="${edge}"/><path class="mastery-heat" d="${light}"/></g>
        <path class="mastery-spatter" d="${sparks}"/>
    </svg>`;
}
const wisps = {
    pyro: wisp(
        'M-25 6Q-19 1-13 3Q-7 6-4 0Q-10 4-17-1Q-22-5-26-3Q-20-8-10-4C-5-3-3-7-8-10C6-6 5 1-1 4Q-4 6-10 5Q-19 3-25 6',
        'M-16-3C-7 0-3-5-3-5Q3 1-8 3Q-3 1-5-1Q-10 1-16-3',
        'M-17 8Q-12 5-10 8L-11 9ZM-26-7L-21-9L-22-7ZM-14-10Q-9-10-10-7Z'),
    kinetic: wisp(
        'M-29 5L-9-1L-14-3L-2-4Q5-3 1 1L-10 5L-8 2ZM-17 8L4 3L-6 7Z',
        'M-21 4L-4-2Q0-3-1 0L-5 1Z',
        'M-22-4L-12-7L-14-5ZM-16 9L-8 8L-12 10ZM-6-10L-1-8L-4-8Z'),
    arc: wisp(
        'M-31-5Q-19-3-15 1L-10-5L-7-2Q-4 2 3-2Q-1 4-7 2L-10-1L-14 5Q-23-3-31-5M-16 8Q-11 2-6 5Q-3 7 3 3Q-2 9-7 7Q-12 5-16 8',
        'M-22-1L-15 2L-10-4Q-4 3 1 0Q-4 4-10-2L-14 4Z',
        'M-22 4L-19 6L-23 6ZM-15-9L-10-8L-12-7ZM-4-7Q-3-10 1-8Z'),
};

export class MasteryHints {
    private readonly layer = document.createElement('div');
    private readonly callout = document.createElement('span');
    private readonly marks: {node: HTMLElement; paint: string}[] = [];
    private readonly source = {x: 0, y: 0, visible: false};
    private readonly body: ScreenBox = {left: 0, top: 0, right: 0, bottom: 0};
    private readonly keyBounds: ScreenBox = {left: 0, top: 0, right: 0, bottom: 0};
    private calloutSide = 1;
    private readonly seen = new Set<string>();
    private readonly point = {x: 0, y: 0, visible: false};
    private shown: MasteryAbility | null = null;
    private remaining = 0;
    private room = -1;
    private shownInRoom = new Set<MasteryAbility>();
    private enabled = true;

    constructor(host: HTMLElement, private readonly storage: Pick<Storage, 'getItem' | 'setItem'> | null) {
        this.layer.className = 'mastery-layer';
        this.callout.className = 'mastery-callout';
        this.callout.setAttribute('role', 'status');
        this.layer.append(this.callout);
        host.append(this.layer);
        try {
            for (const ability of Object.keys(prompt)) if (storage?.getItem(`containment.mastery.${ability}`)==='learned') this.seen.add(ability);
        } catch {}
    }

    get visible() { return !this.callout.hidden; }

    suppress(hidden: boolean) { this.layer.style.visibility = hidden ? 'hidden' : ''; }

    /** Reserve the visible key for this frame's receipts. A suppressed or
     * screen-reader-only prompt leaves all of the space available. */
    tick(renderer: DepthRenderer, preview: Preview | null, enabled: boolean, dt: number): Readonly<ScreenBox> | undefined {
        this.enabled = enabled;
        this.remaining -= dt;
        if (!preview) {
            for (const mark of this.marks) setHudHidden(mark.node, true);
            setHudHidden(this.callout, true);
            this.remaining = 0;
            return;
        }
        if (preview.roomRevision !== this.room) {
            this.room=preview.roomRevision;
            this.shownInRoom.clear();
            this.remaining=0;
        }
        let count = 0;
        const anchor = (point: Point, height: number) => projectWorld(renderer, point.x, point.y, this.point, height);
        const take = (rig: keyof typeof wisps | 'bonus', paint: string) => {
            let mark = this.marks[count++];
            if (!mark) {
                mark = {node: document.createElement('span'), paint: ''};
                mark.node.style.setProperty('--mastery-phase', `${-(count * .337 % 1)}s`);
                this.layer.append(mark.node);
                this.marks.push(mark);
            }
            const {node} = mark;
            if (mark.paint !== paint) {
                mark.paint = paint;
                const bonus = rig === 'bonus';
                node.className = bonus ? 'mastery-mark' : 'mastery-link';
                node.setAttribute('data-rig', rig);
                node.setAttribute('aria-hidden', String(!bonus));
                node.innerHTML = bonus ? `${icon('credits')}<b>${paint}</b>` : wisps[rig];
                node.style.transform = '';
            }
            setHudHidden(node, false);
            return node;
        };
        const credit = (target: Point, amount: '+15' | '+20') => {
            const p = anchor(target, 1.8);
            if (!p.visible) return;
            const node = take('bonus', amount);
            node.style.left = `${p.x}px`;
            node.style.top = `${p.y}px`;
        };
        const glimpse = (rig: keyof typeof wisps, target: Point | Body, height: number, from: Point) => {
            const end = anchor(target, height);
            if (!end.visible) return;
            const start = projectWorld(renderer, from.x, from.y, this.source, .1);
            const dx = end.x - start.x, dy = end.y - start.y;
            let x = end.x, y = end.y;
            const box = this.body;
            if ('id' in target && 'radius' in target && projectActorBounds(renderer, target.id, target.x, target.y, target.radius, box)) {
                // Fire lifts from the shoulder. Incoming sparks follow the near
                // edge smoothly even as a vertical approach crosses the centre.
                const side = rig === 'pyro' ? -1 : -Math.max(-1, Math.min(1, dx / Math.max(1, Math.abs(dy) * .68)));
                x = (box.left + box.right + side * (box.right - box.left)) / 2;
                const depth = rig === 'pyro' ? .48 : .65 + (dy < 0 ? .31 : -.23) * (1 - Math.abs(side));
                y = box.top + (box.bottom - box.top) * depth;
            }
            if (hudObstructs(x-14,y-14,x+14,y+14) || renderer.warningObstructs(x-14,y-14,x+14,y+14)) return;
            const node = take(rig, rig);
            node.style.left = `${x}px`;
            node.style.top = `${y}px`;
            const bearing = !start.visible || rig === 'pyro' ? Math.PI * .5 : Math.atan2(dy, dx);
            node.style.transform = `rotate(${bearing}rad)`;
        };
        if (preview.drill) credit(preview.drill, '+20');
        if (preview.augmentDrill) credit(preview.augmentDrill, '+15');
        for (const target of preview.ignite) glimpse('pyro', target, 1.1, preview.player);
        if (preview.crush) glimpse('kinetic', preview.crush, .35, preview.player);
        if (preview.dashOrigin) glimpse('arc', preview.dashOrigin, .1, preview.player);
        if (preview.link) glimpse('arc', preview.link, .45, preview.linkFrom);
        // Keep live bursts on the same nodes as their targets move.
        for (let i = count; i < this.marks.length; i++) setHudHidden(this.marks[i].node, true);
        if (!enabled) {
            this.remaining = 0;
            setHudHidden(this.callout, true);
            return;
        }
        const opportunities: [MasteryAbility, Body | undefined][] = [
            ['glacier',preview.shatter], ['flashfire',preview.ignite[0]], ['ram',preview.crush],
        ];
        for (const [ability, point] of opportunities) {
            if (!point || !anchor(point,1.3).visible) continue;
            if (this.seen.has(ability)) continue;
            if (!this.shownInRoom.has(ability)) {
                this.shownInRoom.add(ability);
                this.shown=ability;
                this.remaining=2.5;
            }
            if (this.shown!==ability || this.remaining<=0) continue;
            setHudAttribute(this.callout, 'data-rig', prompt[ability].color);
            const spoken=ability==='flashfire' ? `Q: Detonate ${preview.ignite.length}` : prompt[ability].text;
            if (this.callout.dataset.spoken!==spoken) {
                this.callout.dataset.spoken=spoken;
                const cap=document.createElement('kbd'), count=document.createElement('b'), words=document.createElement('span');
                cap.textContent=prompt[ability].key;
                words.className='sr-only'; words.textContent=spoken;
                count.textContent=ability==='flashfire' && preview.ignite.length>1 ? `\u00d7${preview.ignite.length}` : '';
                const glyph=document.createElement('span'); glyph.className='mastery-icon'; glyph.innerHTML=icon(prompt[ability].icon);
                this.callout.replaceChildren(cap,glyph,count,words);
            }
            const placed = this.placeCallout(renderer, point, preview, ability);
            setHudHidden(this.callout, false);
            return placed && this.layer.style.visibility !== 'hidden' ? this.keyBounds : undefined;
        }
        setHudHidden(this.callout, true);
        return undefined;
    }

    private placeCallout(renderer: DepthRenderer, target: Body, preview: Preview, ability: MasteryAbility) {
        const box = this.body;
        // A wall has its own ID space. Never project an enemy with a matching ID.
        const wall = preview.shatter;
        if (wall && target === wall) {
            box.left = box.top = Infinity;
            box.right = box.bottom = -Infinity;
            const tx = -Math.sin(wall.angle) * wall.length * .5, ty = Math.cos(wall.angle) * wall.length * .5;
            for (let i = 0; i < 4; i++) {
                const end = i < 2 ? -1 : 1;
                const p = projectWorld(renderer, wall.x + tx * end, wall.y + ty * end, this.source, i % 2 ? 2.4 : 0);
                box.left = Math.min(box.left, p.x);
                box.right = Math.max(box.right, p.x);
                box.top = Math.min(box.top, p.y);
                box.bottom = Math.max(box.bottom, p.y);
            }
        } else if (!projectActorBounds(renderer, target.id, target.x, target.y, target.radius, box)) {
            const {x, y} = this.point;
            box.left = x - 40;
            box.right = x + 40;
            box.top = y - 36;
            box.bottom = y + 36;
        }
        const mx = (box.left + box.right) / 2, my = (box.top + box.bottom) / 2;
        const marine = renderer.playerScreenBounds(preview.player.radius);
        const across = mx - (marine.left + marine.right) / 2;
        if (Math.abs(across) > 24) this.calloutSide = Math.sign(across);
        // Reserve the complete cap including SHIFT or the multi-target count,
        // without forcing layout reads as the camera and actors move.
        const half = ability === 'ram' || (ability === 'flashfire' && preview.ignite.length > 1) ? 58 : 38;
        const offset = Math.max(40, (box.right - box.left) / 2) + half + 16;
        const place = (x: number, y: number) => {
            const l = x - half, r = x + half, t = y - 18, b = y + 18;
            if (l < 12 || r > getViewportWidth(renderer) - 12 || t < 12 || b > getViewportHeight(renderer) - 12) return false;
            if (l < marine.right + 10 && r > marine.left - 10 && t < marine.bottom + 10 && b > marine.top - 10) return false;
            if (hudObstructs(l,t,r,b) || presentationObstructs(l,t,r,b) ||
                renderer.warningObstructs(l,t,r,b) || renderer.healthBarObstructs(l,t,r,b)) return false;
            this.callout.style.left = `${x}px`;
            this.callout.style.top = `${y}px`;
            this.keyBounds.left = l - 6; this.keyBounds.right = r + 6;
            this.keyBounds.top = t - 6; this.keyBounds.bottom = b + 6;
            return true;
        };
        // Leave headroom for the target's health, armour and status strip.
        const lead = mx + this.calloutSide * offset, opposite = mx - this.calloutSide * offset;
        if (place(lead, my) || place(opposite, my) || place(mx, box.bottom + 38) || place(mx, box.top - 64) ||
            place(lead, my - 44) || place(lead, my + 44) || place(opposite, my - 44) || place(opposite, my + 44)) return true;
        // Keep the live announcement available when the field is too crowded.
        this.callout.style.left = '-1000px';
        return false;
    }

    effect(event: AbilityEvent) {
        if (!this.enabled || !event.targetIds?.length) return;
        const ability: MasteryAbility | undefined =
            event.phase === 'burst' && event.ability === 'glacier' && event.deliberate ? 'glacier' :
            event.phase === 'burst' && event.ability === 'flashfire' ? 'flashfire' :
            event.phase === 'burst' && event.ability === 'ram' ? 'ram' : undefined;
        if (!ability) return;
        this.seen.add(ability);
        try {this.storage?.setItem(`containment.mastery.${ability}`, 'learned');} catch {}
    }

    dispose() {this.layer.remove();}
}
