import type {DepthGame} from '../../DepthGame';
import type {DepthRenderer} from '../../render/DepthRenderer';
import {projectWorld} from '../gameAdapter';
import {hudObstructs} from './layout';
import {icon} from '../icons';
import {pictogramSvg} from './linkGlyphs';
import {setHudHidden} from './dom';

export class SiegeLabel {
    private readonly node = document.createElement('div');
    private leftDuringTeaching = false;
    private readonly point = {x: 0, y: 0, visible: false};

    constructor(host: HTMLElement) {
        this.node.hidden = true;
        this.node.className = 'siege-label';
        host.append(this.node);
    }

    update(renderer: DepthRenderer, siege: DepthGame['siege'], player: DepthGame['player'], marine: {left: number; right: number; top: number; bottom: number}, grace?: DepthGame['storyHoldGrace'], cover?: DepthGame['relayCoverPreview']) {
        const inside = siege && Math.hypot(player.x - siege.x, player.y - siege.y) <= siege.radius;
        const teaching = siege && siege.remainingMs > 0 && grace?.id === 'siege' && grace.teaching;
        if (!teaching) this.leftDuringTeaching = false;
        const cue = teaching && !(inside && this.leftDuringTeaching);
        if (teaching && !inside) this.leftDuringTeaching = true;
        if (!cover && (!siege || siege.choosing)) {
            setHudHidden(this.node, true);
            return;
        }
        const anchor = cover ?? siege!;
        const {x, y: anchorY, visible} = projectWorld(renderer, anchor.x, anchor.y, this.point, .48);
        // A pictogram and the seconds left; the sentence is the announced label.
        const seconds = Math.ceil((siege?.remainingMs ?? 0) / 1000);
        const label = cover ? 'Cover' : cue ? 'Step off · charge holds' : siege!.remainingMs <= 0 ? 'Relay charged' : `${inside ? 'Charging' : 'Outside hold area'} · ${seconds}s`;
        const picture = cover ? pictogramSvg('cover') : cue ? pictogramSvg('out') : siege!.remainingMs <= 0 ? icon('check') : inside ? pictogramSvg('in') : icon('warning');
        const count = !cover && !cue && siege!.remainingMs > 0 ? String(seconds) : '';
        const shown = `${picture}|${count}|${label}`;
        if (shown !== this.node.dataset.drawn) {
            this.node.dataset.drawn = shown;
            const art = document.createElement('span'), number = document.createElement('b'), words = document.createElement('span');
            art.className = 'siege-picture'; art.innerHTML = picture;
            number.textContent = count;
            words.className = 'sr-only'; words.textContent = label;
            this.node.replaceChildren(art, number, words);
        }
        if (!visible) {
            setHudHidden(this.node, true);
            return;
        }
        const mode = cover ? 'cover' : cue ? 'cue' : 'status';
        if (this.node.dataset.mode !== mode) this.node.dataset.mode = mode;
        if (cue) setHudHidden(this.node, false);
        const halfWidth = cue ? this.node.offsetWidth / 2 : 100;
        const halfHeight = cue ? this.node.offsetHeight / 2 : 16;
        const overlapsMarine = x + halfWidth > marine.left && x - halfWidth < marine.right &&
            anchorY + halfHeight > marine.top && anchorY - halfHeight < marine.bottom;
        const y = overlapsMarine ? marine.bottom + halfHeight + 6 : anchorY;
        setHudHidden(this.node, hudObstructs(x - halfWidth, y - halfHeight, x + halfWidth, y + halfHeight));
        this.node.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`;
    }

    dispose() { this.node.remove(); }
}
