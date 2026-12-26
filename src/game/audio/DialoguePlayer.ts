import type { PresentationBank } from './PresentationBank';
import type { MixEngine, MixVoice } from './MixEngine';

type Line = {
  id: string;
  age: number;
  offset: number;
  finished?: boolean;
  failed?: boolean;
  paused?: boolean;
  loading?: Promise<AudioBuffer>;
};
type Review = {
  ids: readonly string[];
  index: number;
  line: Line;
  ended: (played?: boolean) => void;
};

/** One speech channel for the scene, paused transcript and Headquarters.
 * Playback follows the caption. Nothing here can advance or block a beat. */
export class DialoguePlayer {
  private readonly cache = new Map<string, Promise<AudioBuffer>>();
  private mixer?: MixEngine;
  private live?: Line;
  private review?: Review;
  private playing?: {voice: MixVoice; line: Line};
  private upcoming?: readonly string[];
  private decoder?: BaseAudioContext;
  private disposed = false;

  constructor(private readonly bank: PresentationBank) {}

  private decode(id: string): Promise<AudioBuffer> {
    let clip = this.cache.get(id);
    if (clip) this.cache.delete(id);
    else {
      const decoder = this.decoder!;
      clip = this.bank.read('voice/' + id).then(buffer => decoder.decodeAudioData(buffer));
      clip.catch(() => { if (this.cache.get(id) === clip) this.cache.delete(id); });
    }
    this.cache.set(id, clip);
    if (this.cache.size > 10) this.cache.delete(this.cache.keys().next().value!);
    return clip;
  }

  async preload(context: BaseAudioContext) {
    this.decoder = context;
    await Promise.allSettled(['sealed-0', 'cracked-0', 'thaw-0'].map(id => this.decode(id)));
  }

  recover() {
    const line = this.live;
    if (line?.failed) {
      line.failed = line.finished = false;
      line.loading = undefined;
      this.run();
    }
  }

  connect(mixer?: MixEngine) {
    if (this.mixer === mixer || this.disposed) return;
    this.hold();
    if (!mixer) this.stopReview();
    this.mixer = mixer;
    if (mixer && this.decoder?.state === 'closed') {
      this.decoder = mixer.context;
      this.recover();
    }
    this.run();
  }

  sync(id: string | null, age: number, paused: boolean, upcoming: readonly string[]) {
    if (this.disposed) return;
    if (this.decoder && this.upcoming !== upcoming) {
      this.upcoming = upcoming;
      for (const key of upcoming) void this.decode(key).catch(() => {});
    }
    // A held action can outlive a whole performance. Only a different line
    // or a deliberate rewind should re-arm it.
    if (id !== (this.live?.id ?? null) || (this.live && age + .04 < this.live.age)) {
      if (this.playing?.line === this.live) this.hold();
      this.live = id ? {id, age, offset: age} : undefined;
    }
    const line = this.live;
    if (!line) return;
    line.age = age;
    line.paused = paused;
    if (paused) {
      if (this.playing?.line === line) this.hold();
      return;
    }
    this.stopReview();
    this.run();
  }

  private run() {
    const line = this.review?.line ?? this.live;
    if (!this.mixer || !this.decoder || !line || line.finished || line.paused || line.loading || this.playing) return;
    const pending = line.loading = this.decode(line.id);
    pending.then(buffer => {
      if (pending !== line.loading) return;
      line.loading = undefined;
      const mixer = this.mixer;
      if (!mixer || this.playing || line !== (this.review?.line ?? this.live) || line.paused || this.disposed) return;
      // Preserve the actual paused cursor. If muted, late to decode or
      // returning from an interrupted device, catch up to the visible text.
      const offset = line.age - line.offset > .18 ? line.age : line.offset;
      if (offset >= buffer.duration - .035) return this.finish(line, true);
      const voice = mixer.play(buffer, {bus: 'voice', priority: 110, group: 'speech', offset});
      if (!voice) return this.finish(line, false);
      line.offset = offset;
      this.playing = {line, voice};
      mixer.focusSpeech(true);
      voice.source.addEventListener('ended', () => {
        if (this.playing?.voice !== voice) return;
        this.playing = undefined;
        mixer.focusSpeech(false);
        this.finish(line, true);
      }, {once: true});
    }).catch(() => {
      if (line.loading === pending) this.finish(line, false);
    });
  }

  pause() {
    if (this.live) this.live.paused = true;
    this.stopReview();
    this.hold();
  }

  private hold() {
    const current = this.playing;
    if (!current || !this.mixer) return;
    this.playing = undefined;
    const {line, voice} = current;
    line.offset += Math.max(0, this.mixer.context.currentTime - voice.start);
    this.mixer.stop(voice, .008);
    this.mixer.focusSpeech(false);
  }

  private finish(line: Line, played: boolean) {
    line.finished = true;
    line.failed = !played;
    const review = this.review;
    if (review?.line !== line) return;
    const id = review.ids[++review.index];
    if (played && id) {
      review.line = {id, age: 0, offset: 0};
      this.run();
    } else this.stopReview(played);
  }

  listen(ids: readonly string[], ended: Review['ended']) {
    this.stopReview();
    if (!this.mixer || !this.decoder || !ids.length || (this.live && !this.live.paused)) return ended(false);
    this.review = {ids, index: 0, line: {id: ids[0], age: 0, offset: 0}, ended};
    this.run();
  }

  stopReview(played = true) {
    const review = this.review;
    if (!review) return;
    this.review = undefined;
    if (this.playing?.line === review.line) this.hold();
    review.ended(played);
  }

  get available() {
    return !!this.mixer && this.bank.ready && !this.live?.failed;
  }

  get cursor() {
    const active = this.playing;
    if (!active || !this.mixer) return null;
    return {
      id: active.line.id, review: !!this.review, index: this.review?.index ?? 0,
      time: active.line.offset + Math.max(0, this.mixer.context.currentTime - active.voice.start),
      duration: active.voice.source.buffer!.duration,
    };
  }

  destroy() {
    this.connect();
    this.disposed = true;
    this.live = this.decoder = undefined;
    this.cache.clear();
  }
}
