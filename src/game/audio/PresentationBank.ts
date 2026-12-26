/** The ship's local presentation track. Timing for gameplay always comes
 * from the compiled screenplay. These tracks can fail independently of it. */
type Span = [start: number, length: number];
type TrackIndex = {
  tracks: Record<string, Span>;
  reels: Record<string, Record<string, Span>>;
  envelopes: Record<string, number[]>;
};

type Data = { bytes: ArrayBuffer; index: TrackIndex; start: number };

export class PresentationBank {
  private loaded?: Data;
  private loading?: Promise<Data>;
  private disposed = false;
  private retryAfter = 0;
  private fetchController?: AbortController;

  constructor(private readonly playback: () => BaseAudioContext | null) {}

  get ready() { return !!this.loaded; }

  private async open() {
    if (this.disposed || performance.now() < this.retryAfter) throw new Error('Presentation unavailable');
    if (this.loaded) return this.loaded;
    if (this.loading) return this.loading;
    const transfer = this.fetchData().catch(error => {
      this.loading = undefined;
      this.retryAfter = performance.now() + 3000;
      throw error;
    });
    // Let startup fall back to procedural cues on a slow link. A retry can
    // join the same download instead of losing all progress every 45 seconds.
    if (this.retryAfter) return this.loading = transfer;
    let timer: ReturnType<typeof setTimeout>;
    const startup = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        if (!this.disposed) this.loading = transfer;
        reject(new Error('Presentation still downloading'));
      }, 45000);
    });
    return this.loading = Promise.race([transfer, startup]).finally(() => clearTimeout(timer));
  }

  private async fetchData(): Promise<Data> {
    const controller = this.fetchController = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 180000);
    let bytes: ArrayBuffer;
    try {
      // The service worker may have stored an incomplete HTTP 200 before
      // we saw its index. Refill that entry after a failed transfer.
      const response = await fetch(import.meta.env.BASE_URL + 'assets/audio/meridian.bin', {
        signal: controller.signal, cache: this.retryAfter ? 'reload' : 'default',
      });
      if (!response.ok) throw new Error('Presentation unavailable');
      bytes = await response.arrayBuffer();
    } finally {
      clearTimeout(timeout);
      this.fetchController = undefined;
    }
    const length = new DataView(bytes).getUint32(0, true);
    const index: TrackIndex = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 4, length)));
    const start = 4 + length;
    // A truncated response can still contain the index and all action reels.
    // Reject it before caching so voices and music can also recover.
    if (this.disposed || !index.tracks || !index.reels || !index.envelopes ||
      Object.values(index.tracks).some(([offset, size]) =>
        !Number.isSafeInteger(offset) || !Number.isSafeInteger(size) ||
        offset < 0 || size < 1 || start + offset + size > bytes.byteLength))
      throw new Error('Invalid presentation');
    return this.loaded = {bytes, index, start};
  }

  private async read(name: string) {
    const {index, bytes, start} = await this.open();
    const span = index.tracks[name];
    if (!span) throw new Error('Missing track');
    // decodeAudioData takes ownership of its input.
    return bytes.slice(start + span[0], start + span[0] + span[1]);
  }

  private decoder(context: BaseAudioContext) {
    return context.state === 'closed' ? this.playback() ?? context : context;
  }

  async decode(name: string, context: BaseAudioContext): Promise<AudioBuffer> {
    const bytes = await this.read(name);
    // On devices without offline decoding the output can change during
    // either the transfer or the decode. Retry only on a replacement device.
    const first = this.decoder(context);
    try {
      return await first.decodeAudioData(bytes);
    } catch (error) {
      const current = this.decoder(first);
      if (current === first) throw error;
      return current.decodeAudioData(await this.read(name));
    }
  }

  envelope(id: string): readonly number[] | undefined {
    return this.loaded?.index.envelopes[id];
  }

  async prepareEffects(context: BaseAudioContext, target: Map<string, AudioBuffer>, progress: (fraction: number) => void) {
    const {index} = await this.open();
    const reels = Object.entries(index.reels).filter(([, spans]) => Object.keys(spans).some(id => !target.has(id)));
    let next = 0, finished = 0;
    // Small interleaved reels keep the number of short-lived decoders and
    // peak temporary allocations independent of the number of contacts.
    const decode = async () => {
      while (next < reels.length && !this.disposed) {
        const [name, spans] = reels[next++];
        let pcm: AudioBuffer;
        try {
          pcm = await this.decode(name, context);
        } catch {
          // A damaged reel cannot suppress the following rooms or buttons.
          progress(++finished / reels.length);
          continue;
        }
        if (this.disposed) return;
        // The slate lives 40 ms into the guard, never inside a playable
        // region. Different platform MP3 decoders retain different priming.
        const first = pcm.getChannelData(0), rate = pcm.sampleRate;
        let peak = 0;
        for (let i = 1; i < rate * .12; i++) if (Math.abs(first[i]) > Math.abs(first[peak])) peak = i;
        const priming = peak - Math.round(.04 * rate);
        for (const [id, [at, duration]] of Object.entries(spans)) {
          const start = Math.round(at * rate) + priming;
          const size = Math.round(duration * rate);
          if (start < 0 || size < 1 || start + size > pcm.length) continue;
          const clip = this.decoder(context).createBuffer(pcm.numberOfChannels, size, rate);
          for (let c = 0; c < pcm.numberOfChannels; c++) {
            clip.getChannelData(c).set(pcm.getChannelData(c).subarray(start, start + size));
          }
          target.set(id, clip);
        }
        progress(++finished / reels.length);
      }
    };
    await Promise.all([decode(), decode()]);
    return reels.every(([, spans]) => Object.keys(spans).every(id => target.has(id)));
  }

  destroy() {
    this.disposed = true;
    this.fetchController?.abort();
    this.loaded = this.loading = undefined;
  }
}
