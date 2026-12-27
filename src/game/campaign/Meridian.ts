import type { StoryTemplateId } from '../roguelike/storyRooms';
import { dialogueId } from './dialogue';
import type { PassengerMessage } from './recordings';
import { DISH, sceneFor, type Beat, type Line, type SceneStage, type Site } from './screenplay';
import voiceDurations from './voiceDurations.json';

/** A room boundary, never a serialised script or a client-supplied command. */
export type CampaignCheckpoint = 'wake' | 'meridian' | 'after' | 'armed';
export type CampaignFrame = Readonly<Pick<Meridian,
  'room' | 'stage' | 'seconds' | 'time' | 'beat' | 'line' | 'action' | 'current' | 'revision' | 'message' |
  'quiet' | 'progress' | 'bearing' | 'authorized' | 'opening' | 'unarmed' | 'destroyed' | 'lineIndex' | 'lineAge' | 'inReach' | 'distance' | 'transcript'>>;
const TURN_SECONDS = 2.4;
const takeSeconds: Readonly<Record<string, number>> = voiceDurations;

/** Give each line its full reading time and a breath after the performance.
 * The offline cue sheet keeps the same timing when muted or disconnected. */
function captionSeconds(line: Line) {
  const words = line[1].split(/\s+/).length;
  const spoken = takeSeconds[dialogueId(line) ?? ''] ?? 0;
  return Math.max(2.9, .88 + words * .35, spoken + .32);
}

/**
 * The same fixed ticks that move the marine advance the script. Only quiet stages
 * own the clock. Reading, pausing and replaying them never ages a combat cooldown.
 */
export class Meridian {
  private sequence: readonly Beat[] = [];
  private index = 0;
  lineAge = 0;
  private skipExchange = false;
  private holding = false;
  private turn = 0;
  private dial = 0;
  private released = false;
  bearing = 0;
  stage: SceneStage | 'combat' = 'combat';
  seconds = 0;
  time = 0;
  revision = 0;
  lineIndex = 0;
  room: StoryTemplateId = 'awakening-bay';
  armoryGuard?: 'warden' | 'matron';
  private committed: boolean;

  constructor(saved?: CampaignCheckpoint, public message?: PassengerMessage) {
    this.committed = saved === 'armed';
  }
  get authorized() { return this.committed; }

  get quiet() { return this.stage !== 'combat'; }
  get current(): Beat | undefined { return this.sequence[this.index]; }
  get beat() { return this.current?.id ?? 'combat'; }
  get line() { return this.current?.lines?.[this.lineIndex]; }
  get action() { return this.current?.action; }
  get progress() { return this.turn / TURN_SECONDS; }
  get opening() { return this.stage === 'before' && this.room === 'awakening-bay'; }
  get unarmed() { return this.opening && !['armed', 'bay-watch', 'bay-breach'].includes(this.beat); }
  get destroyed() {
    return this.stage === 'finale' && (this.beat === 'detonate' || this.beat === 'names' || this.beat === 'orchard');
  }
  get checkpoint(): CampaignCheckpoint {
    if (this.authorized) return 'armed';
    if (this.opening) return 'wake';
    return this.stage === 'after' ? 'after' : 'meridian';
  }
  private get linesSeen() {
    return this.sequence.slice(0, this.index).flatMap(beat => beat.lines ?? [])
      .concat(this.current?.lines?.slice(0, this.lineIndex + 1) ?? []);
  }

  /** Reconstruct the text up to this point from the same boundary as Continue.
   * Never put future dialogue in the save or reveal the outcome of an action. */
  transcript(room: StoryTemplateId, cleared: boolean): Line[] {
    const current = this.room === room;
    const lines: Line[] = [];
    for (const stage of ['before', 'after', 'authorization', 'finale'] as const) {
      if (current && this.stage === stage) return lines.concat(this.linesSeen);
      if (current && stage === 'after' && !cleared && this.stage !== 'finale') break;
      if (current && stage === 'authorization' && !this.authorized && this.stage !== 'finale') break;
      if (current && stage === 'finale' && !cleared) break;
      for (const beat of sceneFor(room, stage, this.armoryGuard) ?? []) if (beat.lines) lines.push(...beat.lines);
    }
    return lines;
  }

  enter(room: StoryTemplateId, stage: SceneStage | 'combat') {
    this.room = room;
    this.time = 0;
    this.sequence = stage === 'combat' ? [] : sceneFor(room, stage, this.armoryGuard) ?? [];
    this.stage = this.sequence.length ? stage : 'combat';
    this.skipExchange = false;
    this.seek(0);
    return this.quiet;
  }
  private seek(index: number) {
    this.index = index;
    this.seconds = this.lineAge = this.lineIndex = 0;
    this.bearing = this.dial = 0;
    this.released = false;
    this.cancelTurn();
    this.revision++;
  }
  private nextLine() {
    this.lineAge = 0;
    this.lineIndex++;
    this.revision++;
  }
  distance(p: Site) {
    const target = this.action?.site;
    return target ? Math.hypot(p.x - target.x, p.y - target.y) : 0;
  }
  inReach(p: Site) {
    return !!this.action && this.distance(p) <= (this.action.radius ?? 72);
  }
  /** Skip affects dialogue only. It cannot pick up, operate, cross, or authorize. */
  advance(all: boolean) {
    if (!this.line) return;
    if (all) this.skipExchange = true;
    else this.nextLine();
  }
  use(p: Site) {
    const step = this.current;
    if (!step?.action || step.action.turnKey || step.action.aimDish || step.action.cross || !this.inReach(p)
        || this.seconds < (step.minimum ?? 0)) return false;
    this.skipExchange = false;
    this.seek(this.index + 1);
    return true;
  }
  beginTurn(p: Site) {
    if (this.stage !== 'authorization' || !this.action?.turnKey || !this.inReach(p) || this.line) return;
    this.holding = true;
  }
  cancelTurn() { this.holding = false; this.turn = 0; }

  aimDish(angle: number) {
    if (this.action?.aimDish && Number.isFinite(angle)) this.dial = Math.min(DISH.limit, Math.max(0, angle));
  }

  /** The drive follows the handwheel even when the pointer jumps. PURSER
   * catches the carrier for you. There is no timing challenge or missed lock. */
  private track(seconds: number, axis: number) {
    if (!axis) this.released = true; // ignore movement carried over from the walk
    if (axis && this.released) this.aimDish(this.bearing + axis * 15 * seconds);
    const travel = seconds * 20;
    this.bearing += Math.max(-travel, Math.min(travel, this.dial - this.bearing));
    return this.bearing >= DISH.bearing - 1;
  }

  /** Return the completed stage once, for the host to settle its native boundary. */
  tick(seconds: number, p: Site, axis = 0): SceneStage | undefined {
    if (!this.quiet) return;
    this.time += seconds;
    this.seconds += seconds;
    this.lineAge += seconds;
    while (this.current) {
      const step = this.current;
      if (this.line && this.skipExchange) {
        this.lineIndex = step.lines!.length;
        this.revision++;
      }
      if (this.line) {
        // Let the player study the object, or look away to find a key. The
        // prompt can be dismissed early and never times out mid-interaction.
        if (step.action && !step.action.cross && !step.action.turnKey && this.lineIndex === step.lines!.length - 1) return;
        if (this.lineAge < captionSeconds(this.line)) return;
        this.nextLine();
        if (this.line) return;
      }
      if (this.seconds < (step.minimum ?? 0)) return;
      if (step.action) {
        this.skipExchange = false;
        if (step.action.aimDish) {
          if (!this.track(seconds, axis)) return;
        } else if (step.action.turnKey && this.holding) {
          if (!this.inReach(p)) { this.cancelTurn(); return; }
          this.turn = Math.min(TURN_SECONDS, this.turn + seconds);
          if (this.turn < TURN_SECONDS) return;
          this.committed = true;
        } else if (!step.action.cross || !this.inReach(p)) return;
      } else if (!this.skipExchange && this.seconds < (step.duration ?? 0)) return;
      this.seek(this.index + 1);
      if (!this.skipExchange) break;
    }
    if (!this.current) {
      const ended = this.stage;
      this.enter(this.room, 'combat');
      if (ended !== 'combat') return ended;
    }
  }
}
