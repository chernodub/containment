import type {HudEffect} from './effects';

type Cue = {x: number; y: number; life: number; kind: HudEffect['encounterCue']; beat: number};

/** The encounter banners a player sees as one pictogram (and a number), keeping the sentence for the announcer and the Log.
 *  `picture` is a pictogram name (linkGlyphs.ts) or `icon:<name>` for a HUD icon. Banners with no entry here (an authored room's own
 *  objective) stay plain text. */
const CUES: readonly [RegExp, string, ((match: RegExpMatchArray) => string)?][] = [
    [/^(?:PINCER BROKEN|ESCORT BROKEN|Escort is breaking)/, 'sealed'],
    [/^Leader down/, 'leader'],
    [/^Crossfire opening/, 'cross'],
    [/^Flank arriving/, 'flank'],
    [/^(\d+) .* cut off$/, 'sealed', m => `\u00d7${m[1]}`],
    [/^(?:Ingress sealed|Reserve cut|Grille sealed)/, 'sealed'],
    [/^Escort (?:at|held at) the hatch|^Spitter escort incoming/, 'flank'],
    [/^Exit open/, 'out'],
    [/^Regroup \u00b7 next wave in (\d+)s/, 'wave', m => m[1]],
    [/^Reinforcements stopped \u00b7 (\d+)/, 'sealed', m => `\u00d7${m[1]}`],
    [/^Reserve breach \u00b7 (\d+)s/, 'flank', m => m[1]],
    [/^Flank massing \u00b7 (\d+)s/, 'flank', m => m[1]],
    [/^Flank gate open/, 'flank'],
    [/^Hold either floor control/, 'in'],
    [/^(?:Hold|Reach) the exit relay: (\d+)s/, 'in', m => m[1]],
    [/^Relay charged/, 'icon:check'],
    [/^BROOD INTERRUPTED(?: \u2014 (\d+) arrivals)?/, 'sealed', m => m[1] ? `\u00d7${m[1]}` : ''],
    [/^(?:Warden stunned|Matron is brooding|Destroy the brood pods|Rack shutter)/, 'icon:target'],
    [/^Sweep around the reactor/, 'flank'],
    [/^(?:Bonus drill|Practice strike)/, 'icon:evade'],
];
export function cuePictogram(sentence: string): {picture: string; mark: string} | undefined {
    for (const [pattern, picture, mark] of CUES) {
        const match = sentence.match(pattern);
        if (match) return {picture, mark: mark?.(match) ?? ''};
    }
    return undefined;
}

export class EncounterCues {
    readonly locations: Cue[] = Array.from({length: 3}, () => ({x: 0, y: 0, life: 0, kind: undefined, beat: -1}));
    private reserveCut = '';
    private reserveLife = 0;
    get reserveResult() { return this.reserveLife > 0 ? this.reserveCut : ''; }
    private canceled = 0;
    private beat = -1;

    effect(event: HudEffect, beat: number) {
        if (event.reserveCut) {
            const {count, family} = event.reserveCut;
            this.reserveCut = `${count} ${family[0].toUpperCase()}${family.slice(1)}${count === 1 ? '' : 's'} cut off`;
            this.reserveLife = 3;
        }
        const kind = event.encounterCue;
        if (!kind) return;
        const x = event.cueX ?? event.x, y = event.cueY ?? event.y;
        if (kind === 'priority' || kind === 'escort-broken' || kind === 'pincer-broken') {
            this.set(this.locations[2], x, y, kind === 'priority' ? 0 : 2, kind, beat);
            return;
        }
        let slot: Cue | undefined;
        for (let i = 0; i < 2; i++) {
            const cue = this.locations[i];
            if (cue.beat === beat && Math.hypot(cue.x - x, cue.y - y) < 100) return;
            if (cue.beat !== beat && !slot) slot = cue;
        }
        if (slot) this.set(slot, x, y, 1, kind, beat);
    }

    private set(cue: Cue, x: number, y: number, life: number, kind: Cue['kind'], beat: number) {
        cue.x = x;
        cue.y = y;
        cue.kind = kind;
        cue.life = life;
        cue.beat = beat;
    }

    update(beat: number, canceled: number): string {
        if (beat !== this.beat) {
            this.beat = beat;
            this.canceled = 0;
        }
        const leader = this.locations[2];
        if (canceled > this.canceled && leader.beat === beat && leader.kind === 'priority') leader.life = 1;
        this.canceled = canceled;
        if (leader.life > 0 && leader.kind === 'pincer-broken') return 'PINCER BROKEN — flank sealed';
        if (leader.life > 0) return leader.kind === 'escort-broken' ? 'ESCORT BROKEN' : 'Leader down · reinforcements stopped';
        for (const cue of this.locations) {
            if (cue.life <= 0) continue;
            if (cue.kind === 'crossfire') return 'Crossfire opening · break a firing lane';
            if (cue.kind === 'flank') return 'Flank arriving · watch the side breach';
        }
        return '';
    }

    tick(dt: number) {
        this.reserveLife = Math.max(0, this.reserveLife - dt);
        for (const cue of this.locations) cue.life = Math.max(0, cue.life - dt);
    }

    clear() {
        this.reserveLife = 0;
        this.beat = -1;
        this.canceled = 0;
        for (const cue of this.locations) this.set(cue, 0, 0, 0, undefined, -1);
    }
}
