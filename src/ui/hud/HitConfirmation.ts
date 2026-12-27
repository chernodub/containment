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
type ConfirmMeta = GameEffect & Readonly<{
    precision?: boolean;
    critical?: boolean;
    critKind?: string;
}>;
type ImpactKind = 'hit' | 'armor' | 'break' | 'crit' | 'kill' | 'pierce' | 'blocked';

const finite = (value: number | undefined): number => typeof value === 'number' && Number.isFinite(value) ? value : 0;
const svgNamespace = 'http://www.w3.org/2000/svg';
// Crisp per-weapon outward kick in CSS pixels on the cardinal notches & spread ring.
const WEAPON_RETICLE_KICK: Readonly<Record<string, number>> = {
    rifle: 4.5,
    pistol: 6.5,
    plasma: 7.5,
    shotgun: 14,
    rocket: 15,
};
// Weapon-heft scale punch added on top of base IMPACT_SNAP.
const WEAPON_SNAP_BONUS: Readonly<Record<string, number>> = {
    shotgun: 0.12,
    rocket: 0.12,
    plasma: 0.08,
};
// Distinct silhouettes survive colour loss and reduced motion. Center stays clear.
const shapes: Record<ImpactKind, string> = {
    // Crisp 4-tick diagonal X
    hit: 'M4.5 7L7 4.5L14 14ZM35.5 7L33 4.5L26 14ZM4.5 33L7 35.5L14 26ZM35.5 33L33 35.5L26 26Z',
    // Squared cyan brackets
    armor: 'M2 12V3H11L9 6H5V10ZM38 12V3H29L31 6H35V10ZM2 28V37H11L9 34H5V30ZM38 28V37H29L31 34H35V30Z',
    // Shattered double cyan-white brackets
    break: 'M-1 10V0H9L4.5 4.5ZM41 10V0H31L35.5 4.5ZM-1 30V40H9L4.5 35.5ZM41 30V40H31L35.5 35.5ZM6.5 9L9 6.5L14.5 14.5ZM33.5 9L31 6.5L25.5 14.5ZM6.5 31L9 33.5L14.5 25.5ZM33.5 31L31 33.5L25.5 25.5Z',
    // Golden double-chevron X for precision / exposed / crit
    crit: 'M1 5L5 1L14.5 14.5ZM39 5L35 1L25.5 14.5ZM1 35L5 39L14.5 25.5ZM39 35L35 39L25.5 25.5ZM6.5 1.5L9.5 4.5L13 10.5L10 13.5ZM33.5 1.5L30.5 4.5L27 10.5L30 13.5ZM6.5 38.5L9.5 35.5L13 29.5L10 26.5ZM33.5 38.5L30.5 35.5L27 29.5L30 26.5Z',
    // Bold double-X kill confirmation
    kill: 'M0 4.5L4.5 0L15 15ZM40 4.5L35.5 0L25 15ZM0 35.5L4.5 40L15 25ZM40 35.5L35.5 40L25 25ZM9 3L11.5 5.5L16.5 12L14 14.5ZM31 3L28.5 5.5L23.5 12L26 14.5ZM9 37L11.5 34.5L16.5 28L14 25.5ZM31 37L28.5 34.5L23.5 28L26 25.5Z',
    // Mint-cyan chevron wings
    pierce: 'M-4 12L3 20L-4 28L0 20ZM2 12L9 20L2 28L6 20ZM44 12L37 20L44 28L40 20ZM38 12L31 20L38 28L34 20Z',
    // Diagonal block bar
    blocked: 'M5 32L32 5L35 8L8 35Z',
};
const IMPACT_DURATION: Record<ImpactKind, number> = {
    hit: 0.14,
    armor: 0.125,
    break: 0.2,
    crit: 0.165,
    kill: 0.22,
    pierce: 0.145,
    blocked: 0.11,
};
const IMPACT_SNAP: Record<ImpactKind, number> = {
    hit: 1.24,
    armor: 1.22,
    break: 1.48,
    crit: 1.4,
    kill: 1.54,
    pierce: 1.32,
    blocked: 1.14,
};
const IMPACT_RANK: Record<ImpactKind, number> = {
    blocked: 0,
    hit: 1,
    armor: 1,
    pierce: 2,
    crit: 3,
    break: 4,
    kill: 5,
};
const cardinalNotches: ReadonlyArray<readonly [string, string]> = [
    ['n', 'M20 6.5V11'],
    ['s', 'M20 29V33.5'],
    ['w', 'M6.5 20H11'],
    ['e', 'M29 20H33.5'],
];

/** A precise pointer core with 60Hz critically-damped spread/reload and unmistakable hitmarkers. */
export class HitConfirmation {
    private life = 0;
    private duration = 0.14;
    private age = 0;
    private priority = 0;
    private impact: ImpactKind = 'hit';
    private impactPeak = IMPACT_SNAP.hit;
    private blades: SVGPathElement[] = [];
    private targetSpread = 40;
    private currentSpread = 40;
    private writtenSpread = '';
    private targetReload = 0;
    private currentReload = 0;
    private writtenReload = '';
    private notchKick = 0;
    private writtenNotchKick = '';
    private setHidden(value:boolean):void {if(this.marker.hidden!==value)this.marker.hidden=value;}
    private contactOpacity = '';
    private setContactOpacity(value:string):void {if(this.contactOpacity!==value){this.contactOpacity=value;this.marker.style.setProperty?.('--contact-opacity',value);}}
    private active = false;
    private hasPointer = false;
    private contactNode?: SVGSVGElement;
    private contactX = 0;
    private contactY = 0;
    get showingContact() { return this.life > 0; }

    // Keep an impact on the contact it confirms as aim moves to a new target.
    private positionContact() {
        if (!this.contactNode || !this.showingContact) return;
        const offset = `${this.contactX - this.pointerX}px ${this.contactY - this.pointerY}px`;
        if (this.contactNode.style.translate !== offset) this.contactNode.style.translate = offset;
    }

    private pointerX = 0;
    private pointerY = 0;
    private reticle = false;
    private playing = true;
    private ring: SVGCircleElement | null = null;
    private killDotLife = 0;
    private writtenKillFlash = '';
    private ringPulseLife = 0;
    private ringPulseDuration = 0.24;
    private writtenRingPulse = '';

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
        const makeNotch = (d: string, className: string): SVGPathElement => {
            const path = document.createElementNS(svgNamespace, 'path');
            path.setAttribute('d', d);
            path.setAttribute('class', className);
            path.setAttribute('vector-effect', 'non-scaling-stroke');
            return path;
        };
        const arms: SVGGElement[] = [];
        // Paint all outline keylines first so dark notch borders never cut the lit ring.
        for (const [dir, d] of cardinalNotches) {
            const outlineGroup = document.createElementNS(svgNamespace, 'g');
            outlineGroup.setAttribute('class', `reticle-arm reticle-arm-${dir}`);
            outlineGroup.append(makeNotch(d, 'reticle-outline reticle-notch-outline'));
            core.append(outlineGroup);
            const litGroup = document.createElementNS(svgNamespace, 'g');
            litGroup.setAttribute('class', `reticle-arm reticle-arm-${dir}`);
            litGroup.append(makeNotch(d, 'reticle-notch'));
            arms.push(litGroup);
        }
        for (const layer of ['reticle-outline', 'reticle-arc']) {
            const ring = document.createElementNS(svgNamespace, 'circle');
            for (const [key, value] of Object.entries({cx: '20', cy: '20', r: '11', class: layer})) ring.setAttribute(key, value);
            ring.setAttribute('vector-effect', 'non-scaling-stroke');
            core.append(ring);
        }
        for (const arm of arms) core.append(arm);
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
        const contact = this.contactNode = svg('reticle-contact');
        for (const layer of ['reticle-outline', 'reticle-contact-ticks']) {
            const ticks = document.createElementNS(svgNamespace, 'path');
            this.blades.push(ticks);
            ticks.setAttribute('class', layer);
            ticks.setAttribute('vector-effect', 'non-scaling-stroke');
            contact.append(ticks);
        }
    }

    private ensureActive(): void {
        if (this.active || !this.playing || !this.hasPointer) return;
        this.point(this.pointerX, this.pointerY);
    }

    clearPoint(): void {
        this.hasPointer = this.active = false;
        this.setHidden(true);
    }

    point(x: number, y: number): void {
        if (!Number.isFinite(x) || !Number.isFinite(y)) return;
        this.active = true;
        this.hasPointer = true;
        this.pointerX = x;
        this.pointerY = y;
        this.positionContact();
        const left=`${x}px`,top=`${y}px`;
        if (this.marker.style.left !== left) this.marker.style.left = left;
        if (this.marker.style.top !== top) this.marker.style.top = top;
        if (this.reticle && this.playing) {
            this.setHidden(false);
            if (this.marker.style.opacity !== '1') this.marker.style.opacity = '1';
        }
    }

    /** Crisp outward recoil kick on the 4 cardinal notches & spread ring; center dot stays rock-steady. */
    shot(weaponId?: string): void {
        if (!this.playing || !this.hasPointer) return;
        this.ensureActive();
        const kick = (weaponId ? WEAPON_RETICLE_KICK[weaponId] : undefined) ?? 4.5;
        this.notchKick = Math.min(18, Math.max(this.notchKick + kick * 0.35, kick));
        this.applyReticleGeometry();
    }

    confirm(contact: 'damage' | 'armor' | 'blocked' | 'wall', kill = false, hit?: ConfirmMeta, weapon?: string, at?: {x:number;y:number}): void {
        if (!this.playing || contact === 'wall' || !this.hasPointer) return;
        this.ensureActive();
        const isCrit = !!(hit?.precision || hit?.exposedHit || hit?.critKind || hit?.critical);
        const shape: ImpactKind = kill
            ? 'kill'
            : hit?.plateBroken
                ? 'break'
                : isCrit
                    ? 'crit'
                    : hit?.pierced
                        ? 'pierce'
                        : contact === 'damage'
                            ? 'hit'
                            : contact;
        const rank = IMPACT_RANK[shape];
        // Simultaneous splash and pellet hits must not erase a kill, break or crit.
        if (this.life > 0 && this.age < 0.08 && rank < this.priority && !hit?.pierced) return;
        const weaponId = weapon ?? hit?.weapon;
        const bonus = (weaponId ? WEAPON_SNAP_BONUS[weaponId] : undefined) ?? 0;
        this.priority = rank;
        this.impact = shape;
        this.impactPeak = IMPACT_SNAP[shape] + bonus;
        this.age = 0;
        this.duration = IMPACT_DURATION[shape];
        this.life = this.duration;
        this.contactX = at?.x ?? this.pointerX;
        this.contactY = at?.y ?? this.pointerY;
        this.positionContact();
        if (kill) this.killDotLife = 0.14;
        if (shape === 'kill' || shape === 'break') {
            this.ringPulseDuration = shape === 'kill' ? 0.24 : 0.2;
            this.ringPulseLife = this.ringPulseDuration;
            this.writtenRingPulse = '1';
            this.marker.style.setProperty?.('--ring-pulse', '1');
        }
        if (this.marker.dataset.impact !== shape) {
            this.marker.dataset.impact = shape;
            for (const blade of this.blades) blade.setAttribute('d', shapes[shape]);
        }
        this.marker.dataset.contact = contact;
        this.marker.dataset.kill = String(kill);
        this.setHidden(false);
        if (this.marker.style.opacity !== (this.reticle ? '1' : '0.65')) this.marker.style.opacity = this.reticle ? '1' : '0.65';
        this.setContactOpacity('1');
        this.marker.style.setProperty?.('--contact-scale', this.impactPeak.toFixed(3));
        if (kill) {
            this.writtenKillFlash = '1';
            this.marker.style.setProperty?.('--kill-flash', '1');
        }
    }

    /** Spread and reload targets are read from the weapon; 60Hz interpolation runs in advance(). */
    snapshot(state: ReticleSnapshot): void {
        this.reticle = true;
        this.playing = state.playing !== false;
        if (this.playing) this.ensureActive();
        const cone = Math.max(0, finite(state.spreadRadians ?? state.spread) + finite(state.bloomRadians));
        this.targetSpread = Math.max(40, Math.min(72, 40 + cone * 80));
        if (this.marker.style.width !== '40px') this.marker.style.width = '40px';
        if (this.marker.style.height !== '40px') this.marker.style.height = '40px';
        const reload = Math.max(0, Math.min(1, finite(state.reloadProgress ?? state.reload)));
        this.targetReload = reload;
        const reloading = String(state.reloading ?? reload > 0);
        if (this.marker.dataset.reloading !== reloading) this.marker.dataset.reloading = reloading;
        if (reload === 0 || Math.abs(reload - this.currentReload) > 0.45) {
            this.currentReload = reload;
            this.writeReload(reload);
        }
        if (state.kill) this.confirm('damage', true);
        this.applyReticleGeometry();
        this.setHidden(!this.hasPointer || !this.active || !this.playing);
    }

    private writeReload(value: number): void {
        if (!this.ring) return;
        const offset = (100 * (1 - value)).toFixed(2);
        if (this.writtenReload !== offset) {
            this.writtenReload = offset;
            this.ring.style.strokeDashoffset = offset;
        }
    }

    private applyReticleGeometry(): void {
        const spread = (this.currentSpread + this.notchKick * 1.65).toFixed(1);
        const spreadVal = `${spread}px`;
        if (this.writtenSpread !== spreadVal) {
            this.writtenSpread = spreadVal;
            this.marker.style.setProperty?.('--spread-size', spreadVal);
        }
        const kickVal = `${this.notchKick.toFixed(2)}px`;
        if (this.writtenNotchKick !== kickVal) {
            this.writtenNotchKick = kickVal;
            this.marker.style.setProperty?.('--notch-kick', kickVal);
        }
    }

    /** 60Hz critically-damped spread, bloom, notch recoil and reload interpolation. */
    advance(dt: number): void {
        const step = Math.min(0.05, Math.max(0, finite(dt)));
        if (step <= 0) return;
        const alpha = 1 - Math.exp(-26 * step);
        this.currentSpread += (this.targetSpread - this.currentSpread) * alpha;
        if (Math.abs(this.targetSpread - this.currentSpread) < 0.05) this.currentSpread = this.targetSpread;
        const reloadAlpha = 1 - Math.exp(-28 * step);
        this.currentReload += (this.targetReload - this.currentReload) * reloadAlpha;
        if (Math.abs(this.targetReload - this.currentReload) < 0.002) this.currentReload = this.targetReload;
        this.notchKick *= Math.exp(-15 * step);
        if (this.notchKick < 0.04) this.notchKick = 0;
        this.applyReticleGeometry();
        this.writeReload(this.currentReload);
        if (this.killDotLife > 0) {
            this.killDotLife = Math.max(0, this.killDotLife - step);
            const flash = (this.killDotLife / 0.14).toFixed(3);
            if (this.writtenKillFlash !== flash) {
                this.writtenKillFlash = flash;
                this.marker.style.setProperty?.('--kill-flash', flash);
            }
        } else if (this.writtenKillFlash !== '0') {
            this.writtenKillFlash = '0';
            this.marker.style.setProperty?.('--kill-flash', '0');
        }
        if (this.ringPulseLife > 0) {
            this.ringPulseLife = Math.max(0, this.ringPulseLife - step);
            const pulse = (this.ringPulseLife / this.ringPulseDuration).toFixed(3);
            if (this.writtenRingPulse !== pulse) {
                this.writtenRingPulse = pulse;
                this.marker.style.setProperty?.('--ring-pulse', pulse);
            }
        } else if (this.writtenRingPulse !== '0') {
            this.writtenRingPulse = '0';
            this.marker.style.setProperty?.('--ring-pulse', '0');
        }
    }

    update(dt: number, playing: boolean): void {
        this.playing = playing;
        const step = Math.max(0, finite(dt));
        if (playing) {
            this.ensureActive();
            this.advance(step);
        }
        this.life = playing ? Math.max(0, this.life - step) : 0;
        if (this.life > 0) {
            this.age += step;
            const holdWindow = this.impact === 'hit' ? 0.055 : 0;
            const snapWindow = Math.min(0.095, this.duration * 0.52);
            const t = this.age <= holdWindow ? 0 : Math.min(1, (this.age - holdWindow) / Math.max(0.01, snapWindow));
            const easeOut = (1 - t) * (1 - t);
            const scale = 1 + (this.impactPeak - 1) * easeOut;
            this.marker.style.setProperty?.('--contact-scale', scale.toFixed(3));
        }
        const fadeWindow = Math.min(0.09, this.duration * 0.45);
        const fade = fadeWindow > 0 ? Math.min(1, this.life / fadeWindow) : 0;
        const show = this.hasPointer && this.active && playing && (this.reticle || this.life > 0);
        this.setHidden(!show);
        const opacity = !show ? '0' : this.reticle ? '1' : String(.65 * fade);
        if (this.marker.style.opacity !== opacity) this.marker.style.opacity = opacity;
        this.setContactOpacity(fade.toFixed(3));
        if (!this.life) {
            this.priority = 0;
            if (this.marker.dataset.kill !== 'false') this.marker.dataset.kill = 'false';
        }
    }

    clear(): void {
        this.life = 0;
        this.age = 0;
        this.priority = 0;
        this.killDotLife = 0;
        this.ringPulseLife = 0;
        this.impactPeak = IMPACT_SNAP.hit;
        this.notchKick = 0;
        this.targetSpread = this.currentSpread = 40;
        this.targetReload = this.currentReload = 0;
        this.active = false;
        this.setHidden(true);
        if (this.marker.style.opacity !== '0') this.marker.style.opacity = '0';
        this.marker.dataset.contact = '';
        this.marker.dataset.kill = 'false';
        this.marker.dataset.reloading = 'false';
        this.marker.dataset.impact = '';
        this.setContactOpacity('0');
        this.writtenKillFlash = '0';
        this.marker.style.setProperty?.('--kill-flash', '0');
        this.writtenRingPulse = '0';
        this.marker.style.setProperty?.('--ring-pulse', '0');
        this.applyReticleGeometry();
        this.writeReload(0);
    }
}
