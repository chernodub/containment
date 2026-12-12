import type {GameEffect} from '../../DepthGame';

type Marker = {
    hidden: boolean | string;
    style: {
        left: string;
        top: string;
        opacity: string;
        width?: string;
        height?: string;
        setProperty?: (name: string, value: string) => void;
    };
    dataset: {contact?: string; kill?: string; reloading?: string; impact?: string};
    appendChild?: (node: Node) => Node;
};
export type ReticleSnapshot = Readonly<{
    spread?: number;
    spreadRadians?: number;
    bloomRadians?: number;
    reload?: number;
    reloadProgress?: number;
    reloading?: boolean;
    playing?: boolean;
    kill?: boolean;
}>;
const finite = (value: number | undefined): number => typeof value === 'number' && Number.isFinite(value) ? value : 0;
const svgNamespace = 'http://www.w3.org/2000/svg';
// Keep the centre clear. Distinct outlines survive both colour loss and reduced motion.
const shapes = {
    hit: 'M3 6L6 3L13 13ZM37 6L34 3L27 13ZM3 34L6 37L13 27ZM37 34L34 37L27 27Z',
    armor: 'M2 12V3H11L9 6H5V10ZM38 12V3H29L31 6H35V10ZM2 28V37H11L9 34H5V30ZM38 28V37H29L31 34H35V30Z',
    break: 'M0 10V1H9L5 5ZM40 10V1H31L35 5ZM0 30V39H9L5 35ZM40 30V39H31L35 35ZM6 9L9 6L14 14ZM34 9L31 6L26 14ZM6 31L9 34L14 26ZM34 31L31 34L26 26Z',
    pierce: 'M-4 12L3 20L-4 28L0 20ZM2 12L9 20L2 28L6 20ZM44 12L37 20L44 28L40 20ZM38 12L31 20L38 28L34 20Z',
    blocked: 'M5 32L32 5L35 8L8 35Z',
};

/** A precise pointer core with independent spread, reload and transient contact layers. */
export class HitConfirmation {
    private life = 0;
    private age = 0;
    private priority = 0;
    private blades: SVGPathElement[] = [];
    private spreadSize = -1;
    private setHidden(value:boolean):void {if(this.marker.hidden!==value)this.marker.hidden=value;}
    private contactOpacity = '';
    private setContactOpacity(value:string):void {if(this.contactOpacity!==value){this.contactOpacity=value;this.marker.style.setProperty?.('--contact-opacity',value);}}
    private active = false;
    private reticle = false;
    private playing = true;
    private ring: SVGCircleElement | null = null;

    constructor(private marker: Marker) {
        if (!marker.appendChild) return;
        const svg = (className: string): SVGSVGElement => {
            const node = document.createElementNS(svgNamespace, 'svg');
            node.setAttribute('viewBox', '0 0 40 40');
            node.setAttribute('class', className);
            node.setAttribute('aria-hidden', 'true');
            marker.appendChild!(node);
            return node;
        };
        // A closed aim silhouette remains a stable screen-space anchor. The
        // outer continuous ring conveys weapon spread without cutting its edge.
        const core = svg('reticle-core');
        // Four CAD cardinal notches cross the ring. Both keylines paint first so
        // the dark notch keyline never cuts the lit ring.
        const notch = (className: string): SVGPathElement => {
            const path = document.createElementNS(svgNamespace, 'path');
            path.setAttribute('d', 'M20 6.5V11M20 29V33.5M6.5 20H11M29 20H33.5');
            path.setAttribute('class', className);
            path.setAttribute('vector-effect', 'non-scaling-stroke');
            return path;
        };
        core.append(notch('reticle-outline reticle-notch-outline'));
        for (const layer of ['reticle-outline', 'reticle-arc']) {
            const ring = document.createElementNS(svgNamespace, 'circle');
            for (const [key, value] of Object.entries({cx: '20', cy: '20', r: '11', class: layer})) ring.setAttribute(key, value);
            ring.setAttribute('vector-effect', 'non-scaling-stroke');
            core.append(ring);
        }
        core.append(notch('reticle-notch'));
        const spread = svg('reticle-spread');
        for (const layer of ['reticle-outline', 'reticle-spread-ring']) {
            const ring = document.createElementNS(svgNamespace, 'circle');
            for (const [key, value] of Object.entries({cx: '20', cy: '20', r: '17', class: layer})) ring.setAttribute(key, value);
            ring.setAttribute('vector-effect', 'non-scaling-stroke');
            spread.append(ring);
        }
        const reload = svg('reticle-reload');
        for (const layer of ['reticle-reload-track', 'reticle-reload-progress']) {
            const ring = document.createElementNS(svgNamespace, 'circle');
            for (const [key, value] of Object.entries({cx: '20', cy: '20', r: '17', pathLength: '100', class: layer})) ring.setAttribute(key, value);
            ring.setAttribute('vector-effect', 'non-scaling-stroke');
            reload.append(ring);
            if (layer === 'reticle-reload-progress') this.ring = ring;
        }
        const dot = document.createElement('i');
        dot.className = 'reticle-dot';
        dot.setAttribute('aria-hidden', 'true');
        marker.appendChild(dot);
        const contact = svg('reticle-contact');
        for (const layer of ['reticle-outline', 'reticle-contact-ticks']) {
            const ticks = document.createElementNS(svgNamespace, 'path');
            this.blades.push(ticks);
            ticks.setAttribute('class', layer);
            ticks.setAttribute('vector-effect', 'non-scaling-stroke');
            contact.append(ticks);
        }
    }

    point(x: number, y: number): void {
        if (!Number.isFinite(x) || !Number.isFinite(y)) return;
        this.active = true;
        const left=`${x}px`,top=`${y}px`;
        if (this.marker.style.left !== left) this.marker.style.left = left;
        if (this.marker.style.top !== top) this.marker.style.top = top;
        if (this.reticle && this.playing) {
            this.setHidden(false);
            if (this.marker.style.opacity !== '1') this.marker.style.opacity = '1';
        }
    }
    confirm(contact: 'damage' | 'armor' | 'blocked', kill = false, hit?: GameEffect): void {
        if (!this.active || !this.playing) return;
        const shape = hit?.pierced ? 'pierce' : hit?.plateBroken ? 'break' : contact === 'damage' ? 'hit' : contact;
        const rank = kill ? 4 : hit?.plateBroken ? 3 : hit?.pierced ? 2 : contact === 'blocked' ? 0 : 1;
        // Simultaneous splash and pellet hits must not erase a kill or a break.
        if (this.life > 0 && this.age < .065 && rank < this.priority && !hit?.pierced) return;
        this.priority = rank;
        this.age = 0;
        this.life = kill ? .20 : rank > 1 ? .17 : .115;
        if (this.marker.dataset.impact !== shape) {
            this.marker.dataset.impact = shape;
            for (const blade of this.blades) blade.setAttribute('d', shapes[shape]);
        }
        this.marker.dataset.contact = contact;
        this.marker.dataset.kill = String(kill);
        this.setHidden(false);
        if (this.marker.style.opacity !== (this.reticle ? '1' : '0.65')) this.marker.style.opacity = this.reticle ? '1' : '0.65';
        this.setContactOpacity('1');
    }
    /** Spread and reload are read from the weapon; this component never predicts a shot. */
    snapshot(state: ReticleSnapshot): void {
        this.reticle = true;
        this.playing = state.playing !== false;
        const cone = Math.max(0, finite(state.spreadRadians ?? state.spread) + finite(state.bloomRadians));
        const size = Math.round(Math.max(40, Math.min(72, 40 + cone * 80)));
        if(this.spreadSize!==size){this.spreadSize=size;this.marker.style.setProperty?.('--spread-size', `${size}px`);}
        if (this.marker.style.width !== '40px') this.marker.style.width = '40px';
        if (this.marker.style.height !== '40px') this.marker.style.height = '40px';
        const reload = Math.max(0, Math.min(1, finite(state.reloadProgress ?? state.reload)));
        const reloading=String(state.reloading ?? reload > 0);if(this.marker.dataset.reloading!==reloading)this.marker.dataset.reloading=reloading;
        if (this.ring) {const offset=String(100*(1-reload));if(this.ring.style.strokeDashoffset!==offset)this.ring.style.strokeDashoffset=offset;}
        if (state.kill) this.confirm('damage', true);
        this.setHidden(!this.active || !this.playing);
    }
    update(dt: number, playing: boolean): void {
        this.playing = playing;
        const step = Math.max(0, finite(dt));
        this.life = playing ? Math.max(0, this.life - step) : 0;
        if (this.life > 0 && this.age < .075) {
            this.age += step;
            const snap = 1 - Math.min(1, this.age / .075);
            this.marker.style.setProperty?.('--contact-scale', (1 + snap*snap*.42).toFixed(3));
        }
        const fade = Math.min(1, this.life / .075);
        this.setHidden(this.reticle ? !this.active || !playing : this.life === 0);
        const opacity=this.reticle && this.active && playing ? '1' : String(.65 * fade);
        if (this.marker.style.opacity !== opacity) this.marker.style.opacity = opacity;
        this.setContactOpacity(String(fade));
        if (!this.life&&this.marker.dataset.kill!=='false') this.marker.dataset.kill = 'false';
    }
    clear(): void {
        this.life = 0;
        this.active = false;
        this.setHidden(true);
        if (this.marker.style.opacity !== '0') this.marker.style.opacity = '0';
        this.marker.dataset.contact = '';
        this.marker.dataset.kill = 'false';
        this.marker.dataset.reloading = 'false';
        this.setContactOpacity('0');
        if (this.ring) this.ring.style.strokeDashoffset = '100';
    }
}
