import type {AbilityEvent} from '../../game/abilities/contract';
import type {DepthRenderer} from '../../render/DepthRenderer';
import {projectWorld, type getMasteryPreview} from '../gameAdapter';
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
type MarkColor = typeof prompt[MasteryAbility]['color'] | 'arc' | 'bonus';
type Point = {x: number; y: number};

export class MasteryHints {
    private readonly layer = document.createElement('div');
    private readonly callout = document.createElement('span');
    private readonly marks: {node: HTMLElement; text: string; glyph?: string}[] = [];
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

    tick(renderer: DepthRenderer, preview: ReturnType<typeof getMasteryPreview> | null, enabled: boolean, dt: number) {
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
        const showMark = (rig: MarkColor, point: Point, text: string, height: number, from?: Point, glyph?: string) => {
            const start = from && {...anchor(from,.1)};
            const end = anchor(point,height);
            if (!end.visible || start && !start.visible) return;
            let mark = this.marks[count++];
            if (!mark) {
                mark = {node: document.createElement('span'), text: ''};
                this.layer.append(mark.node);
                this.marks.push(mark);
            }
            const {node} = mark;
            setHudAttribute(node, 'class', start ? 'mastery-link' : 'mastery-mark');
            setHudAttribute(node, 'data-rig', rig);
            if (mark.glyph !== glyph || mark.text !== text) {
                mark.glyph = glyph;
                mark.text = text;
                if (glyph) node.innerHTML = `${icon(glyph)}<b>${text}</b>`;
                else node.textContent = text;
            }
            setHudHidden(node, false);
            node.style.left = `${start?.x ?? end.x}px`;
            node.style.top = `${start?.y ?? end.y}px`;
            node.style.width = start ? `${Math.hypot(end.x-start.x,end.y-start.y)}px` : '';
            node.style.transform = start ? `rotate(${Math.atan2(end.y-start.y,end.x-start.x)}rad)` : '';
        };
        if (preview.drill) showMark('bonus',preview.drill,'+20',1.8,undefined,'credits');
        if (preview.augmentDrill) showMark('bonus',preview.augmentDrill,'+15',1.8,undefined,'credits');
        for (const target of preview.ignite) showMark('pyro',target,'◇',1.1);
        if (preview.crush) {
            showMark('kinetic',preview.crush,'',.1,preview.player);
            showMark('kinetic',preview.crush,'◇',.35);
        }
        if (preview.dashOrigin) showMark('arc',preview.dashOrigin,'',.1,preview.player);
        if (preview.link) {
            showMark('arc',preview.link,'',.45,preview.linkFrom);
            showMark('arc',preview.link,'◆',.45);
        }
        // Only retire unused marks. Active links keep their nodes while moving.
        for (let i = count; i < this.marks.length; i++) setHudHidden(this.marks[i].node, true);
        if (!enabled) {
            this.remaining = 0;
            setHudHidden(this.callout, true);
            return;
        }
        const opportunities: [MasteryAbility, Point | undefined][] = [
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
            this.callout.style.left=`${this.point.x+16}px`;
            this.callout.style.top=`${this.point.y}px`;
            setHudHidden(this.callout, false);
            return;
        }
        setHudHidden(this.callout, true);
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
