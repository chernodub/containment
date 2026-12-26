import * as T from 'three';
import type { EnemyAttackPhase } from './EnemyMotion';
import type { TargetElement } from './OverdriveReactions';
import type { DeathCue } from '../DeathRagdolls';
import { AuthoredMotionPlayer, DEATHS, DIRECTIONS, directionIndex } from './AuthoredMotion';
const HEAVY_HITS = DIRECTIONS.map(side => `m10-hit-heavy-${side}`);
const stepBanks = new WeakMap<readonly T.AnimationClip[], readonly T.AnimationClip[]>();
const stanceBone = /^(?:leg|foot|coxa|tibia|ik[._]?(?:leg|foot)|origin$|root$)/i;
const STEP = '-step';
const ELEMENT_HOLD_SECONDS = .62;

/** A hit has two owners that never share a bone above the stance. HitSprings
 * moves the torso chain, head, arms (including brute shoulders/fists) and sacs.
 * What remains of a heavy clip is its catch step: the legs, and only the
 * ancestors that carry them.
 */
export function broodStepBank(clips: readonly T.AnimationClip[], rig: T.Object3D, _knuckles = false): readonly T.AnimationClip[] {
    const cached = stepBanks.get(clips);
    if (cached) return cached;
    const stance = new Set<string>();
    rig.traverse(node => {
        if (!(node instanceof T.Bone) || !stanceBone.test(node.name)) return;
        for (let ancestor: T.Object3D | null = node; ancestor && ancestor !== rig; ancestor = ancestor.parent)
            stance.add(ancestor.name);
    });
    const bank = [...clips];
    for (const clip of clips) {
        if (!/^m10-hit-(?:heavy-)?(?:front|right|back|left)$/.test(clip.name)) continue;
        const tracks = clip.tracks.filter(track => stance.has(T.PropertyBinding.parseTrackName(track.name).nodeName));
        if (!tracks.length) continue;
        const step = new T.AnimationClip(clip.name + STEP, clip.duration, tracks);
        Object.assign(step, { userData: (clip as T.AnimationClip & {userData?: object}).userData });
        bank.push(step);
    }
    stepBanks.set(clips, bank);
    return bank;
}

/** Fade the catch step locally. A stepped facade weight would inertialize the
 * entire output, briefly putting the untouched running legs behind their phase.
 */
export class BroodHitLayer {
    private readonly layer;
    private readonly options = { weight: 1 };

    constructor(player: AuthoredMotionPlayer, clips: readonly T.AnimationClip[]) {
        this.layer = player.graph.addLayer('brood-hit', {
            mode: 'additive', reference: null, fadeIn: .033, fadeOut: .05,
            blendMode: 'crossfade', blend: .10,
        });
        for (const clip of clips)
            if (clip.name.endsWith(STEP)) this.layer.prepare(clip.name + '-reaction');
    }

    play(name: string, progress: number, weight: number): void {
        this.options.weight = weight;
        this.layer.play(name + STEP + '-reaction', progress, this.options);
    }

    clear(): void { this.layer.clear(); }
}

// The simulator can hold a warning at its end while another enemy commits.
// Reserve the final source frame for the first observed native strike.
export function preImpactSeconds(impact: number): number {
    return Math.max(0, impact - 1 / 60);
}

/** Each hostile phase samples its own baked action at the simulation's progress. */
export class AuthoredEnemyMotion {
    private previous: number | undefined;
    private age = 0;
    private runSeconds = 0;
    stridePhase?: number;
    private hitAge = 10;
    private hitDirection = 0;
    private facing = 0;
    private heavy = false;
    private repeated = false;
    private rifle = false;
    private rifleContactAge = Infinity;
    private layered = false;
    private attackAge = 10;
    private presentedStrike = false;
    private spitReleaseAge = 10;
    private element: TargetElement | undefined;
    private elementAge = 10;
    reactToElement(element: TargetElement): void {
        if (this.feedback <= 0 || this.element === element && this.elementAge < .60) return;
        this.element = element;
        this.elementAge = 0; this.elementFrames = 0;
    }
    private elementFrames = 0;
    get elementalHold(): boolean { return this.element !== undefined && this.elementAge < ELEMENT_HOLD_SECONDS; }
    /** Shading follows the same pose clock, including pauses and retriggers. */
    get contactElement() { return this.elementalHold ? this.element : undefined; }
    get contactPhase() { return Math.min(1, this.elementAge / ELEMENT_HOLD_SECONDS); }
    get flashedOut(): boolean { return this.elementalHold && (this.elementFrames > 2 || this.elementAge >= 2/60); }
    get exposedIce(): boolean { return this.elementalHold && this.element === 'ice' && this.elementAge >= .09; }
    advanceContact(dt: number): void {
        if (!this.elementalHold || dt <= 0) return;
        this.elementFrames++;
        this.elementAge += dt;
    }
    private contactPose(seconds: number, terminal: boolean): number {
        // Keep the graphic silhouette for .31s after the joint break.
        const key = this.element === 'fire' ? .71 : this.element === 'arc' ? .18 : this.element === 'ice' ? .49 : .47;
        const arrival = this.element === 'fire' ? .15 : .105;
        if (seconds < arrival) return key * T.MathUtils.smoothstep(seconds, 0, arrival);
        return T.MathUtils.lerp(key, terminal ? .99 : 1, T.MathUtils.smoothstep(seconds, .415, ELEMENT_HOLD_SECONDS));
    }
    private phase: EnemyAttackPhase = 'approach';
    private progress = 0;
    private feedback = 1;
    private visible = true;
    private waiting = false;

    warden = false;
    private meleeBank: 'base' | 'arrival' | 'elite' = 'base';

    private meleeTake(phase: 'windup' | 'strike' | 'recovery'): string {
        if (this.meleeBank !== 'base') return `m10-${this.meleeBank}-${phase}`;
        return this.rankTake(`m10-${phase}`);
    }
    private rankTake(name: string): string {
        if (!this.warden) return name;
        const ranked = 'm10-warden-' + name.slice(4);
        return this.player.has(ranked) ? ranked : name;
    }
    private get recoveryClip(): string {
        const clip = this.meleeTake('recovery');
        return this.player.has(clip) ? clip : 'm10-exposed';
    }
    private waitingClip = 'm10-waiting';
    private staggerAge = 1;
    stagger(): void {
        if (this.player.has('m10-stagger')) this.staggerAge = 0;
    }
    private waitOffset = 0;
    private feintProgress: number | undefined;
    seedWaiting(id: number): void {
        // Brute waiting clips dip 0.39-0.67 m below the deck; keep brutes on m10-idle.
        this.waitingClip = this.family === 'brute' ? 'm10-idle'
            : id % 2 && this.player.has('m10-waiting-low') ? 'm10-waiting-low' : 'm10-waiting';
        this.waitOffset = (Math.imul(id, 0x9e3779b1) >>> 0) / 0x100000000;
    }
    private paceSide = 0;
    private planted = false;
    setWaitingState(waiting: boolean, feintProgress?: number, _ordinary = true, paceSide = 0, planted = false): void {
        this.paceSide = paceSide;
        this.planted = planted;
        
        this.waiting = waiting;
        this.feintProgress = feintProgress;
    }
    constructor(readonly player: AuthoredMotionPlayer, private readonly hits: BroodHitLayer, private readonly family = '', private readonly handoff: (name: string) => number | undefined = () => undefined) { }
    setVisible(visible: boolean, _quietLocomotion = false): void {
        if (visible && !this.visible) {
            this.player.snapNext();
        }
        this.visible = visible;
    }
    setOptions(strength: number, reduced: boolean): void {
        this.feedback = T.MathUtils.clamp(strength, 0, 1) * (reduced ? .3 : 1);
        if (this.feedback === 0)
            this.hitAge = 10;
    }
    state(phase: EnemyAttackPhase, progress: number, elite = false, range?: number): void {
        if (phase === 'approach') this.meleeBank = 'base';
        else if ((this.phase === 'approach' || phase === 'windup' && this.phase !== phase) && this.family === 'brute' && !this.warden) {
            const bank = range === 110 ? 'arrival' : elite ? 'elite' : 'base';
            // Select the whole bank at once. Mixing phases from different
            // variants would break the contacts at both authored seams.
            this.meleeBank = bank !== 'base' && this.player.has(`m10-${bank}-windup`)
                && this.player.has(`m10-${bank}-strike`) && this.player.has(`m10-${bank}-recovery`) ? bank : 'base';
        }
        if (phase !== 'approach') this.attackAge = 10;
        if (phase !== 'strike') this.presentedStrike = false;
        // A queued warning can reuse the native remaining timer for the
        // melee gap. Do not rewind the coil when that timer is extended.
        this.progress = phase === 'windup' && this.phase === phase ? Math.max(this.progress, progress) : progress;
        this.phase = phase;
    }
    hit(strength: number, direction: number, heavy: boolean, weapon?: string): void {
        if (strength > 0 && this.feedback > 0) {
            // Several pellets delivered in one snapshot belong to one impact.
            if (weapon === 'rifle') {
                const followUp = this.rifleContactAge < .20;
                this.rifleContactAge = 0;
                if (this.rifle && this.hitAge === 0) return;
                this.repeated = followUp;
            } else if (this.hitAge > 0) this.repeated = this.hitAge < .20;
            this.hitAge = 0;
            this.hitDirection = direction;
            this.rifle = weapon === 'rifle';
            this.heavy = this.rifle ? heavy : heavy || this.repeated;
            // A heavy knockback interrupts vent emergence so a launched survivor
            // does not replay its spawn pounce or emerge underground after landing.
            if (this.heavy) this.age = Math.max(this.age, this.player.duration('m10-spawn'));
        }
    }
    attack(): void {
        if (this.phase === 'approach' && this.spitReleaseAge >= this.player.duration('m10-spit-release')) this.attackAge = 0;
    }
    /** A ranged spit leaves the muzzle: play the dedicated peristaltic release. */
    spitRelease(): void {
        this.spitReleaseAge = 0;
        this.attackAge = 10;
    }
    update(time: number, moving: number, aim: number, winding: boolean, anticipation: number, frozen: boolean, burning: boolean, shocked: boolean, speed: number, runSpeed = speed, rangedSpit = false, special = '', specialPhase = 0): boolean {
        if (!this.player.available)
            return false;
        const dt = this.previous === undefined ? 0 : T.MathUtils.clamp(time - this.previous, 0, .05);
        this.previous = time;
        this.facing = aim;
        this.stridePhase = undefined;
        if (frozen) return true;
        this.age += dt;
        // Accumulate distance at the current speed. Multiplying the entire
        // room clock by a new speed jumps the feet to a different stance.
        if (moving > .3) {
            this.runSeconds += dt * runSpeed;
            // The emergence ends in a planted stance. Once pursuit begins,
            // never resume that stance when the actor brakes or takes a hit.
            this.age = Math.max(this.age, this.player.duration('m10-spawn'));
        }
        this.hitAge += dt;
        this.staggerAge += dt;
        this.rifleContactAge += dt;
        this.attackAge += dt;
        this.spitReleaseAge += dt;
        // Only pose evaluation is suspended. Native phase inputs and all local
        // ages keep advancing, so returning actors never replay missed actions.
        if (!this.visible) return true;
        // A fresh native warning/strike must remain visible after thaw even
        // when an older hit reaction was held by the frozen visual clock.
        if (this.phase !== 'strike' && !special && this.player.has('m10-stagger') && this.staggerAge < this.player.duration('m10-stagger') && this.feedback > 0) {
            this.clearReaction();
            return this.player.sample('m10-stagger',this.staggerAge/this.player.duration('m10-stagger'),dt,.016,this.feedback);
        }
        // Only a heavy blow moves the feet, and only when they are standing.
        // The springs carry every other hit over the untouched gait.
        const hit = HEAVY_HITS[directionIndex(this.hitDirection, aim)];
        const durationHit = this.heavy ? this.player.duration(hit) : 0;
        const reacting = this.hitAge < durationHit;
        const elementClip = !this.elementalHold ? '' : this.element === 'arc' ? 'm10-overdrive-arc'
            : this.element === 'fire' ? 'm10-overdrive-fire' : this.element === 'kinetic' ? 'm10-overdrive-kinetic' : '';
        if (this.element === 'ice' && this.elementAge < .09 && this.phase === 'approach' && !winding && !special) return true;
        this.player.beginBatch();
        this.player.clearUpper();
        let sampled: boolean;
        let committed = false;
        if (this.phase !== 'strike' && special && this.player.has(special)) {
            sampled = this.player.sample(special, specialPhase, dt, .075);
        } else if (this.phase !== 'approach' || winding) {
            const windup = this.phase === 'windup' || this.phase === 'approach';
            const spit = rangedSpit && this.phase === 'approach' && this.player.has('m10-spit-windup');
            const base = spit ? 'm10-spit-windup' : windup ? this.meleeTake('windup') : this.phase === 'strike' ? this.meleeTake('strike') : this.recoveryClip;
            const strike = this.meleeTake('strike');
            const strikeDuration = this.player.duration(strike);
            const impact = this.player.graph.clip(strike)?.userData?.m10ImpactSeconds;
            if (strikeDuration > 0 && typeof impact === 'number' && impact >= 0 && impact <= strikeDuration && this.phase === 'windup') {
                const windupDuration = this.player.duration(base);
                const elapsed = this.progress * (windupDuration + preImpactSeconds(impact));
                if (elapsed < windupDuration || !windupDuration) {
                    sampled = this.player.sample(base, windupDuration ? elapsed / windupDuration : this.progress, dt, .075);
                } else {
                    // Authored windup end equals strike start. Inertializing
                    // this seam delays the acceleration we just moved here.
                    if (this.player.isCurrent(base)) this.player.snapNext();
                    sampled = this.player.sample(strike, (elapsed - windupDuration) / strikeDuration, dt);
                }
            } else if (strikeDuration > 0 && typeof impact === 'number' && impact >= 0 && impact <= strikeDuration && this.phase === 'strike') {
                const first = !this.presentedStrike;
                this.presentedStrike = true;
                if (first) {
                    committed = true;
                    this.hits.clear();
                    this.player.snapNext();
                }
                sampled = this.player.sample(strike, T.MathUtils.lerp(impact / strikeDuration, 1, first ? 0 : this.progress), dt);
            } else {
                // Both clips were cut from one continuous take. Extrapolating
                // the last sweep velocity into recovery drives planted feet
                // through the deck. Preserve the authored turn at the seam.
                if (this.phase === 'recovery' && this.player.isCurrent(strike)
                    && this.player.graph.clip(base)?.userData?.broodSequence) this.player.snapNext();
                sampled = this.player.sample(base, this.phase === 'approach' ? anticipation : this.progress, dt, .075);
            }
        } else if (this.exposedIce) {
            sampled = this.player.sample('m10-death-frost', this.contactPose(this.elementAge,true), dt, .075, this.feedback);
        } else {
            sampled = this.sampleApproach(time,dt,moving,shocked,burning);
        }
        if (sampled && !committed && elementClip) this.player.overlay(elementClip, this.contactPose(this.elementAge,false), this.feedback * .60);
        else if (sampled && !committed && reacting) {
            const charging = this.player.isCurrent('m10-ram-charge');
            // Blend heavy catch-steps over locomotion during moderate speeds or fresh impacts.
            const allowCatchStep = !charging && (moving < .78 || this.hitAge < .18);
            if (!allowCatchStep) this.hits.clear();
            else {
                const running = moving > .3 || this.player.isCurrent(this.rankTake('m10-run'));
                const weight = running ? (this.hitAge < .18 ? .70 : .55) : .75;
                this.hits.play(hit, this.hitAge / durationHit, this.feedback * weight);
            }
        }
        this.player.endBatch();
        this.layered = sampled && !!elementClip;
        return sampled;
    }
    private sampleApproach(time:number,dt:number,moving:number,shocked:boolean,burning:boolean):boolean {
        const spitDuration = this.player.duration('m10-spit-release');
        // The muzzle needs its release beat, but the rest of the planted
        // follow-through must yield when a Spitter starts repositioning.
        if (moving > .3 && this.spitReleaseAge >= .10 && this.spitReleaseAge < spitDuration) this.spitReleaseAge = 10;
        if (this.spitReleaseAge < spitDuration) {
            // The release begins on the last key of the windup. Let the
            // recoil load the planted wrists without extrapolating the
            // closing stride through the floor.
            if (this.player.isCurrent('m10-spit-windup') &&
                this.player.graph.clip('m10-spit-release')?.userData?.broodSequence) this.player.snapNext();
            return this.player.sample('m10-spit-release', this.spitReleaseAge / spitDuration, dt, .02);
        }
        if (this.attackAge < .16)
            return this.player.sample(this.rankTake('m10-strike'), this.attackAge / .16, dt, .02);
        if (this.attackAge < .55)
            return this.player.sample(this.recoveryClip, (this.attackAge - .16) / .39, dt);
        const spawnDuration = this.player.duration('m10-spawn');
        if (this.age < spawnDuration)
            return this.player.sample('m10-spawn', this.age / spawnDuration, dt);
        if(moving <= .3 && this.feintProgress !== undefined && !shocked && !burning && this.player.has('m10-feint'))
            return this.player.sample('m10-feint',this.feintProgress,dt,.025,this.feedback);
        if (this.paceSide && !shocked && !burning) {
            const pace = this.paceSide > 0 ? 'm10-pace-right' : 'm10-pace-left';
            return this.player.sample(pace,this.planted && moving <= .3 ? .25 : (this.age / this.player.duration(pace)) % 1,dt,.045);
        }
        // Burning and shock have full-body stationary takes. Their surface
        // effects and impact layers stay active over a moving gait.
        if (moving > .3) {
            const run = this.rankTake('m10-run');
            this.stridePhase = (this.runSeconds / this.player.duration(run) + this.waitOffset) % 1;
            return this.player.sample(run, this.stridePhase, dt, .08);
        }
        const status = this.feedback > 0 && (shocked || burning);
        const waiting = this.waiting && this.player.has('m10-waiting');
        const idle = waiting ? this.waitingClip : 'm10-idle';
        const name = this.rankTake(status ? (shocked ? 'm10-shocked' : 'm10-burning') : idle);
        const cycle = name === this.waitingClip ? this.age / this.player.duration(name) + this.waitOffset : time / this.player.duration(name);
        return this.player.sample(name, cycle % 1, dt, .08, status ? this.feedback : 1);
    }
    private clearReaction(): void {
        if (this.layered) {
            this.player.clearUpper();
            this.layered = false;
        }
    }
    terminalCue(cue: DeathCue): DeathCue {
        if (this.elementalHold) {
            if (this.element === 'ice') cue = 'frost';
            else if (this.element === 'arc') cue = 'arc';
            else if (this.element === 'fire') cue = 'burn';
        }
        return cue;
    }
    death(cue: DeathCue, progress: number): number {
        this.hits.clear();
        this.clearReaction();
        this.setVisible(true);
        cue = this.terminalCue(cue);
        if (this.elementalHold) {
            const seconds=progress*.64;
            if (this.element !== 'ice' || seconds >= .08) {
                const take=this.element === 'kinetic' ? 'm10-death-kinetic' : DEATHS[cue];
                this.player.sample(take,this.contactPose(seconds,true),1/60,.027);
            }
            return .64;
        }
        if (cue === 'frost' && progress < .26) return .24;
        const name = this.rankTake(DEATHS[cue]);
        if (!this.player.has(name))
            return 0;
        const handoff = this.handoff(name);
        if (handoff !== undefined) {
            this.player.sample(name, progress * handoff / this.player.duration(name), 1 / 60, .06);
            return handoff;
        }
        const carryHit = cue === 'none' && this.hitAge < .20;
        // A single fatal shotgun contact has no preceding living impact frame.
        // Give its shoulder the first beat. Rapid follow-up shots inherit the skid.
        const contactEnd = this.repeated ? .12 : .21;
        if (carryHit && progress < contactEnd) {
            if (!this.repeated && this.heavy) {
                const hit = HEAVY_HITS[directionIndex(this.hitDirection, this.facing)];
                this.player.sample(hit, .09 + .25 * progress / contactEnd, 1 / 60, .028, this.feedback);
            }
            return .40;
        }
        const phase = carryHit ? (progress - contactEnd) / (1 - contactEnd) : progress;
        this.player.sample(name, phase, 1 / 60, carryHit ? .075 : .025);
        return cue === 'frost' ? .24 : cue === 'burn' ? .65 : cue === 'arc' ? .48 : cue === 'acid' ? .72 : .40;
    }
    reset(): void {
        this.player.reset();
        this.previous = undefined;
        this.staggerAge = 1;
        this.setWaitingState(false);
        this.age = 0;
        this.runSeconds = 0;
        this.element = undefined; this.elementAge = 10;
        this.rifleContactAge = Infinity;
        this.hitAge = this.attackAge = this.spitReleaseAge = 10;
        this.presentedStrike = false;
        this.meleeBank = 'base';
        this.visible = true;
        this.rifle = this.repeated = this.heavy = this.layered = false;
        this.phase = 'approach';
        this.warden = false;
        this.progress = 0;
    }
}
