import * as T from 'three';
import type { PlayOptions } from './AnimGraph';
import type { MarineMotion } from './MarineMotion';
import type { DeathCue } from '../DeathRagdolls';
import { AuthoredMotionPlayer, DEATHS, DIRECTIONS, directionIndex } from './AuthoredMotion';
const RUNS = Array.from({ length: 8 }, (_, i) => `m10-run-${i * 45}`);
const STARTS = Array.from({ length: 8 }, (_, i) => `m10-start-${i * 45}`);
const STOPS = Array.from({ length: 8 }, (_, i) => `m10-stop-${i * 45}`);
const REVERSALS = Array.from({ length: 8 }, (_, i) => `m10-reversal-${i * 45}`);
const MARINE_HITS = ['', 'light-', 'heavy-', 'rifle-'].flatMap(kind => DIRECTIONS.map(side => `m10-hit-${kind}${side}`));
const MARINE_DEATHS = ['m10-death', 'm10-death-right', 'm10-death-back', 'm10-death-left'];
const CASTS: Record<string, string> = Object.fromEntries([
    'ram', 'seismic-slam', 'bulwark', 'railbreaker',
    'frost-trail', 'cryo-nova', 'glacier', 'whiteout',
    'afterburn', 'flashfire', 'napalm-charge', 'meltdown',
    'static-step', 'overload', 'tesla-pylon', 'overclock',
].map(id => [id, `m10-cast-${id}`]));
const FIRES: Record<string, string> = {
    pistol: 'm10-fire-pistol', rifle: 'm10-fire-rifle', shotgun: 'm10-fire-shotgun',
    plasma: 'm10-fire-plasma', rocket: 'm10-fire-rocket',
};
// Peak and recovery times in seconds, then pitch in radians. Match the
// wrist arc to the loaded shoulder in each authored action.
const FIRE_ARC: Record<string, readonly [number, number, number]> = {
    pistol: [.050, .136, .105], rifle: [.018, .060, .022], shotgun: [.033, .188, .155],
    plasma: [.065, .18, .028], rocket: [.050, .30, .12],
};
const STEP = Math.PI / 4;
const clamp = T.MathUtils.clamp;
const smooth = T.MathUtils.smoothstep;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const cycle = (a: number) => T.MathUtils.euclideanModulo(a, 1);
interface Extras {
    m10StrideMetres?: number;
    m10Cycle?: number;
    m10EntryPhase?: number;
    m10ExitPhase?: number;
    m10AimWeight?: number[];
    m10SupportIk?: number[];
    m10Cant?: number[];
    m10ForeEnd?: number[];
    m10ImpactSeconds?: number;
    m10Events?: Record<string, number>;
    m10RagdollHandoff?: number;
}
function curve(keys: number[] | undefined, seconds: number, fallback: number): number {
    if (!keys?.length) return fallback;
    const t = clamp(seconds * 30, 0, keys.length - 1), i = Math.floor(t);
    return T.MathUtils.lerp(keys[i], keys[Math.min(i + 1, keys.length - 1)], t - i);
}

/** Snapshot-driven choreography, resolved once after all layer requests. */
export class AuthoredMarineMotion {
    private readonly graph;
    private readonly grip;
    private readonly upper;
    private readonly fire;
    private readonly hitLayer;
    private readonly run: PlayOptions = { loop: true, mode: 'crossfade', blend: .1, rate: 0 };
    private readonly oneShot: PlayOptions = { blend: .1 };
    private previous: number | undefined;
    private gait = 0;
    private hitAge = 10;
    private hitStrength = 0;
    private hitDirection = 0;
    private fireAge = 10;
    barrelKick = 0;
    private heavyHit = false;
    private impactEntry = false;
    private recoil = 0;
    private switchAge = 10;
    private weapon = '';
    displayWeapon = '';
    aimWeight = 1;
    aimCant = 0;
    foreEnd = 0;
    private readonly hitOptions: PlayOptions = { weight: 0, mode: 'snap' };
    private readonly fireOptions: PlayOptions = { mode: 'snap' };
    private readonly impactOptions: PlayOptions = { mode: 'snap' };
    private readonly idleOptions: PlayOptions = { loop: true, mode: 'inertial', blend: .16 };
    private transitionAge = 10;
    private transition = '';
    private lane = 0;
    private wasMoving = false;
    private travelHeading = 0;
    private idleSeconds = 0;
    private lowerYaw = 0;
    private idleAim: number | undefined;
    private turnFrom = 0;
    private turnAngle = 0;
    private aim = 0;
    private feedback = 1;
    private castName = '';
    private castSeconds = 0;
    private castDone = false;
    constructor(readonly player: AuthoredMotionPlayer, private readonly motion: MarineMotion) {
        this.graph = player.graph;
        const upper = this.graph.mask('spine');
        const hit = upper;
        this.grip = this.graph.layer('grip')!;
        this.upper = this.graph.addLayer('marine-action', { mask: upper, fadeIn: .10, fadeOut: .13 });
        this.fire = this.graph.addLayer('marine-fire', { mode: 'additive', mask: upper, fadeIn: .025, fastAttack: true, fadeOut: .1 });
        this.hitLayer = this.graph.addLayer('marine-hit', { mode: 'additive', mask: hit, fadeIn: .030, fastAttack: true, fadeOut: .12 });
        for (const name of ['m10-reload', 'm10-switch', ...Object.keys(FIRES).map(id => 'm10-reload-' + id), 'm10-reload-mag', 'm10-reload-shells', 'm10-reload-tube']) this.upper.prepare(name);
        for (const name of Object.values(FIRES)) this.fire.prepare(name);
        for (const name of MARINE_HITS) this.hitLayer.prepare(name);
    }
    setOptions(strength: number, reduced: boolean): void {
        this.feedback = clamp(strength, 0, 1) * (reduced ? .3 : 1);
    }
    hit(strength: number, direction: number, heavy?: boolean): void {
        const heavyReceipt = heavy ?? strength >= .85;
        if (strength > 0 && (this.hitAge >= .12 || (heavyReceipt && !this.heavyHit))) {
            this.heavyHit = heavyReceipt;
            this.hitStrength = clamp(strength, 0, 1) * (this.heavyHit ? 1 : Math.min(1, this.hitAge / .2));
            this.hitAge = 0;
            this.hitDirection = direction;
        }
    }
    private extras(name: string): Extras | undefined { return this.graph.extras<Extras>(name); }
    private choose(...names: string[]): string { return names.find(name => this.graph.has(name)) ?? ''; }
    update(time: number, aim: number, recoil: number, reload: number, vx: number, vy: number, weapon: string): boolean {
        if (!this.player.available) return false;
        const previous = this.previous;
        const initial = previous === undefined || time < previous;
        const dt = initial ? 0 : clamp(time - previous, 0, .05);
        this.previous = time;
        this.aim = aim;
        this.hitAge += dt;
        this.fireAge += dt;
        this.switchAge += dt;
        if (!this.weapon || time === 0) this.displayWeapon = weapon;
        else if (this.weapon !== weapon) {
            this.switchAge = 0;
            this.fireAge = 10;
        }
        this.weapon = weapon;
        const fired = recoil > this.recoil + .08;
        if (fired) this.fireAge = 0;
        // A live action needs its own prop even when it interrupts a draw.
        if (fired || reload > 0) this.switchAge = 10;
        this.recoil = recoil;
        const switchDuration = this.graph.duration('m10-switch');
        const swap = this.extras('m10-switch')?.m10Events?.swap ?? switchDuration * .46;
        if (this.switchAge >= swap || !switchDuration) this.displayWeapon = weapon;
        this.barrelKick = 0;
        const cast = CASTS[this.motion.actionName] ?? '';
        if (cast !== this.castName && (cast || this.castDone)) {
            this.castName = cast;
            // If native anticipation is shorter, start later in the animation
            // rather than speeding up the whole cast or compressing its release.
            const anticipation = this.motion.actionAnticipationSeconds;
            const meta = this.extras(cast);
            const marker = meta?.m10ImpactSeconds ?? meta?.m10Events?.impact;
            this.impactEntry = !!cast && anticipation <= 0 && marker !== undefined;
            this.castSeconds = anticipation > 0
                ? Math.max(0, this.player.impact(cast) * this.graph.duration(cast) - anticipation)
                : marker ?? 0;
            this.castDone = false;
        }
        const castDuration = this.graph.duration(this.castName);
        if (castDuration && !this.castDone) {
            const marker = this.player.impact(this.castName) * castDuration;
            const anticipating = !!cast && this.motion.actionHeldCast && this.motion.actionNormalized <= .42;
            this.castSeconds = this.impactEntry ? this.castSeconds : anticipating ? Math.min(marker, this.castSeconds + dt) : Math.min(castDuration, this.castSeconds + dt);
            this.castDone = this.castSeconds >= castDuration;
        }
        const casting = castDuration > 0 && !this.castDone;
        if (casting) this.graph.base.play(this.castName, this.castSeconds / castDuration, this.impactEntry ? this.impactOptions : this.oneShot);
        else this.travel(dt, aim, vx, vy);

        this.impactEntry = false;

        let layer = '', seconds = 0, phase = 0;
        if (casting) {
            layer = this.castName;
            seconds = this.castSeconds;
        } else {
            const fire = FIRES[weapon] ?? '';
            if (reload > 0) {
                const family = weapon === 'shotgun' ? 'shells' : weapon === 'rocket' ? 'tube' : 'mag';
                layer = this.choose('m10-reload-' + weapon, 'm10-reload-' + family, 'm10-reload');
                phase = reload;
                seconds = phase * this.graph.duration(layer);
            } else if (this.switchAge < switchDuration) {
                layer = 'm10-switch';
                phase = this.switchAge / switchDuration;
                seconds = this.switchAge;
            } else if (this.fireAge < this.graph.duration(fire)) {
                layer = fire;
                seconds = this.fireAge;
                this.fireOptions.weight = weapon === 'rifle' ? .55 * this.feedback : 1;
                this.fire.play(layer, seconds / this.graph.duration(layer), this.fireOptions);
                // Wrist aim sets the visual muzzle rise. The clip owns recoil on
                // the chest and arms, with no second procedural kick there.
                const [peak, end, pitch] = FIRE_ARC[weapon];
                const rise = smooth(seconds, 0, peak) * (1 - smooth(seconds, peak, end));
                const settle = smooth(seconds, end * .75, end) * (1 - smooth(seconds, end, end * 1.4));
                this.barrelKick = this.feedback * pitch * (rise - .09 * settle);
            }
            if (phase > 0) this.upper.play(layer, phase);
            else if (!casting) this.grip.play('m10-ready-' + this.displayWeapon + '-grip', 0);
        }
        const side = DIRECTIONS[directionIndex(this.hitDirection, aim)];
        const hitName = this.choose(
            this.heavyHit ? `m10-hit-heavy-${side}` : weapon === 'rifle' && this.hitStrength >= .4 ? `m10-hit-rifle-${side}` : `m10-hit-light-${side}`,
            `m10-hit-light-${side}`, `m10-hit-${side}`, 'm10-hit-front');
        const hitDuration = this.graph.duration(hitName);
        if (this.hitAge < hitDuration) {
            this.hitOptions.weight = this.hitStrength * this.feedback;
            this.hitLayer.play(hitName, this.hitAge / hitDuration, this.hitOptions);
        }
        const meta = this.extras(layer);
        const fireFrame = 60 * this.fireAge;
        const pump = weapon === 'shotgun' && !casting && phase === 0
            ? -.09 * smooth(fireFrame, 16, 24) * (1 - smooth(fireFrame, 25, 32)) : 0;
        this.foreEnd = curve(meta?.m10ForeEnd, seconds, pump);
        const hitMeta = this.hitAge < hitDuration ? this.extras(hitName) : undefined;
        const hitWeight = this.hitStrength * this.feedback * smooth(this.hitAge, 0, .030);
        const hitAim = curve(hitMeta?.m10AimWeight, this.hitAge, 1);
        const hitGrip = curve(hitMeta?.m10SupportIk, this.hitAge, 1);
        const constraint = curve(meta?.m10AimWeight, seconds, casting || phase > 0 ? 0 : 1) * T.MathUtils.lerp(1, hitAim, hitWeight);
        let grip = curve(meta?.m10SupportIk, seconds, casting || phase > 0 ? 0 : 1) * T.MathUtils.lerp(1, hitGrip, hitWeight);
        const magIn = phase > 0 && reload > 0 && (weapon === 'rifle' || weapon === 'plasma')
            ? meta?.m10Events?.magIn : undefined;
        const seat = magIn === undefined ? 0 : 1 - smooth(Math.abs(seconds - magIn), .025, .09);
        // The graph snaps on entry, including when a room opens mid-reload.
        // Start its hand constraints on that same frame of the clip.
        this.motion.magSeatWeight = initial ? seat : T.MathUtils.damp(this.motion.magSeatWeight, seat, 30, dt);
        grip = Math.max(grip, .6 * seat);
        const blend = initial ? 1 : 1 - Math.exp(-24 * dt);
        this.aimCant = T.MathUtils.lerp(this.aimCant, curve(meta?.m10Cant, seconds, 0) + hitWeight * curve(hitMeta?.m10Cant, this.hitAge, 0), blend);
        this.aimWeight = T.MathUtils.lerp(this.aimWeight, clamp(constraint, 0, 1), blend);
        this.motion.supportWeight = T.MathUtils.lerp(this.motion.supportWeight, clamp(grip, 0, 1), blend);
        this.motion.authoredCasting = casting;
        this.motion.gaitYaw = casting ? 0 : this.lowerYaw;
        this.motion.footLock = !casting && (this.transition !== '' || !this.wasMoving);
        this.motion.authoredStance = this.graph.has('m10-idle-' + this.motion.rig);
        this.graph.resolve(dt);
        return true;
    }

    private travel(dt: number, aim: number, vx: number, vy: number): void {
        const speed = Math.hypot(vx, vy), moving = speed > 3 && speed < 700;
        const heading = Math.atan2(vy, vx);
        const relative = wrap(heading - aim);
        // Moving transitions cover a known distance. Stationary pivots and
        // stops are timed, and a cast suspends this clock along with the legs.
        this.transitionAge += moving ? dt * speed / 220 : dt;
        const lane = cycle(relative / (Math.PI * 2)) * 8;
        const i = Math.floor(lane) & 7, next = (i + 1) & 7, w = smooth(lane % 1, 0, 1);
        if (moving) {
            const previousLane = this.lane;
            if (!this.wasMoving || Math.abs(wrap(relative - this.lane * STEP)) > STEP / 2 + T.MathUtils.degToRad(8))
                this.lane = Math.round(lane) & 7;
            const clipYaw = i * STEP + Math.atan2(w * Math.sin(STEP), 1 - w + w * Math.cos(STEP));
            this.lowerYaw = T.MathUtils.damp(this.lowerYaw, clamp(wrap(clipYaw - relative), -.39, .39), 22, dt);
            this.idleAim = undefined;
            this.turnAngle = 0;
            // Only a real change in travel can trigger the brake step. A
            // mouse sweep while holding the same key changes aim lanes too.
            const reverse = this.wasMoving && Math.cos(heading - this.travelHeading) < -.8
                && ((this.lane - previousLane) & 7) === 4;
            this.travelHeading = heading;
            if (!this.wasMoving || reverse) {
                const right = cycle(this.gait + .25) >= .5;
                this.transition = reverse
                    ? this.choose(REVERSALS[this.lane] + (right ? '-R' : ''), REVERSALS[this.lane])
                    : this.choose(STARTS[this.lane]);
                this.transitionAge = 0;
                this.gait = this.extras(this.transition)?.m10EntryPhase ?? this.gait;
            } else if (this.transition && previousLane !== this.lane) {
                // A new strafe can interrupt the push-off before it finishes.
                this.transition = '';
            }
        } else {
            this.idleAim ??= aim - this.lowerYaw;
            if (this.wasMoving) {
                const stem = STOPS[this.lane], side = cycle(this.gait + .25) < .5 ? 'L' : 'R';
                const rig = this.motion.rig ?? '';
                this.transition = this.choose(stem + '-' + side + '-' + rig, stem + '-' + side);
                this.transitionAge = 0;
            }
            if (!this.transition && Math.abs(wrap(aim - this.idleAim)) > Math.PI / 3) {
                const twist = wrap(aim - this.idleAim), degrees = Math.abs(twist) > Math.PI * .75 ? 180 : 90;
                this.transition = this.choose('m10-turn-' + (twist > 0 ? 'R' : 'L') + degrees);
                this.transitionAge = 0;
                this.turnFrom = this.idleAim;
                this.turnAngle = this.transition ? Math.sign(twist) * T.MathUtils.degToRad(degrees) : twist;
                if (!this.transition) this.idleAim += this.turnAngle;
            }
        }
        this.wasMoving = moving;
        const duration = this.graph.duration(this.transition);
        if (this.transitionAge < duration) {
            const p = this.transitionAge / duration;
            if (moving) {
                const entry = this.extras(this.transition)?.m10EntryPhase ?? 0;
                this.gait = cycle(entry + this.transitionAge / Math.max(.1, this.graph.duration(RUNS[this.lane])));
            }
            if (!moving && this.turnAngle) this.idleAim = this.turnFrom + this.turnAngle * smooth(p, 0, 1);
            if (!moving && this.idleAim !== undefined) this.lowerYaw = wrap(aim - this.idleAim);
            this.graph.base.play(this.transition, p, this.oneShot);
            return;
        }
        let cycleDelta = dt;
        if (this.transition) {
            // The exit pose already covers the fraction of this frame spent
            // finishing the step. Only advance the loop by the time left.
            cycleDelta = Math.min(dt, (this.transitionAge - duration) * (moving ? 220 / speed : 1));
            if (moving) this.gait = this.extras(this.transition)?.m10ExitPhase ?? this.gait;
            else if (this.turnAngle) this.idleAim = this.turnFrom + this.turnAngle;
            this.turnAngle = 0;
            this.transition = '';
            this.idleSeconds = 0;
        }
        if (moving && this.graph.has(RUNS[i])) {
            const a = this.extras(RUNS[i]), b = this.extras(RUNS[next]);
            const duration = T.MathUtils.lerp((a?.m10Cycle ?? 60 * this.graph.duration(RUNS[i])) / 60,
                (b?.m10Cycle ?? a?.m10Cycle ?? 60 * this.graph.duration(RUNS[i])) / 60, w);
            const stride = T.MathUtils.lerp(a?.m10StrideMetres ?? duration * 220 / 32, b?.m10StrideMetres ?? a?.m10StrideMetres ?? duration * 220 / 32, w);
            const scale = clamp(speed / 32 * duration / Math.max(.1, stride), .8, 1.25);
            this.run.rate = scale / Math.max(.1, duration);
            this.gait = cycle(this.gait + cycleDelta * this.run.rate);
            this.graph.base.blend2(RUNS[i], this.graph.has(RUNS[next]) ? RUNS[next] : null, w, this.gait, this.run);
        } else {
            this.lowerYaw = wrap(aim - (this.idleAim ?? aim));
            const idle = this.choose('m10-idle-' + this.motion.rig, 'm10-idle');
            // Stops and turns land at the first key of the idle take.
            this.idleSeconds += cycleDelta;
            this.graph.base.play(idle, cycle(this.idleSeconds / Math.max(.1, this.graph.duration(idle))), this.idleOptions);
        }
    }

    death(cue: DeathCue, progress: number): number {
        const directional = MARINE_DEATHS[directionIndex(this.hitDirection, this.aim)];
        const name = this.choose(DEATHS[cue], directional, 'm10-death');
        if (!name) return 0;
        const duration = this.graph.duration(name);
        const handoff = clamp(this.extras(name)?.m10RagdollHandoff ?? duration, .1, duration);
        this.graph.base.play(name, progress * handoff / duration, this.oneShot);
        this.graph.resolve(1 / 60);
        return handoff;
    }
    /** A cancelled windup has no impact or follow-through. Let the graph
     * blend from the displayed pose back into locomotion on this frame. */
    cancelCast(): void {
        this.castName = '';
        this.castSeconds = 0;
        this.castDone = this.impactEntry = false;
    }

    reset(): void {
        this.player.reset();
        this.graph.restoreRest();
        this.previous = this.idleAim = undefined;
        this.gait = this.lowerYaw = this.recoil = this.turnAngle = 0;
        this.idleSeconds = this.travelHeading = this.lane = this.foreEnd = 0;
        this.hitAge = this.fireAge = this.switchAge = this.transitionAge = 10;
        this.cancelCast();
        this.weapon = this.displayWeapon = this.transition = '';
        this.wasMoving = false;
        this.aimWeight = 1;
        this.aimCant = this.barrelKick = 0;
        this.heavyHit = false;
    }
}
