import type { StoryTemplateId } from '../roguelike/storyRooms';
import { CAMPAIGN_MIX } from './campaignCues';
import { ENVIRONMENT_SFX_MAP } from './catalogs/environmentAndUiSfx';
import type { AudioCombatState, AudioEnvironment, CampaignMix } from './contract';
import { ENVIRONMENT_PROFILES, ROOM_ACOUSTICS, type RoomAcoustics } from './environmentCues';
import { hold, type MixEngine, type MixVoice } from './MixEngine';

const MACHINERY: Record<AudioEnvironment, AudioEnvironment> = {
  cryogenics: 'maintenance', habitation: 'communications', security: 'engineering',
  cargo: 'security', communications: 'containment', engineering: 'maintenance',
  maintenance: 'cryogenics', infested: 'cargo', containment: 'reactor', reactor: 'engineering',
};

/** Use the live playhead rather than latching events. Skips and Continue
 * therefore put each machine in the same state as walking up to it. */
function activity(room: string, beat?: string) {
  if (!beat) return 1;
  switch (room) {
    case 'passenger-vault':
      return beat === 'vault-online' ? .74 : beat === 'vault-mara' || beat === 'vault-promise' ? .37 : beat === 'vault-exit' ? .86 : 0;
    case 'safety-interlock-station':
      return beat === 'combat' || beat === 'audit-pull' || beat === 'audit-print' ? 1 : 0;
    case 'residential-gallery':
      return beat === 'home-light' || beat === 'home-address' ? 1.4 : .18;
    case 'relay-racks':
      return beat === 'relay-mirror' ? 1.6 : .24;
    case 'transmission-chamber':
      return beat === 'uplink-track' ? 1.65 : .26;
    case 'coolant-plant':
      return beat === 'brake-flow' || beat === 'brake-cold' ? 1.6 : .18;
    case 'service-shaft-landing':
      return beat === 'shaft-eye' || beat === 'combat' ? 1.15 : 0;
    case 'infested-workshop':
      return beat === 'mill-stop' || beat === 'mill-clamp' ? 0 : 1.4;
    case 'manual-control-chamber':
      return beat === 'key-commit' || beat === 'key-live' ? 1.5 : beat === 'combat' ? 1 : 0;
    default: return 1;
  }
}

/** A diffuse stereo bed and a quieter machine anchored in world space run at
 * different speeds. Both live on the shared, bounded ambience bus. */
export class ShipAcoustics {
  private mixer?: MixEngine;
  private room = '';
  private profile?: RoomAcoustics;
  private frame?: AudioCombatState;
  private mix: CampaignMix = 'normal';
  private air?: MixVoice;
  private emitter?: MixVoice;
  private airOffset = 0;
  private emitterOffset = 0;
  private airLevel = .5;
  private nextUpdate = 0;
  private lastPan = Infinity;
  private airCutoff = 0;
  private emitterCutoff = 0;

  constructor(private readonly samples: ReadonlyMap<string, AudioBuffer>) {}

  update(state: AudioCombatState) {
    if (state.paused || state.preparing) return;
    if (this.frame?.campaignBeat !== state.campaignBeat) this.nextUpdate = 0;
    this.frame = state;
    this.listen();
  }
  setMix(mix: CampaignMix) {
    this.mix = mix;
    this.nextUpdate = 0;
    this.listen();
  }
  start(mixer: MixEngine, environment: AudioEnvironment, fallback: () => AudioBuffer) {
    if (this.air || this.mix === 'silence') return;
    const room = this.frame?.roomId ?? environment;
    if (room !== this.room) this.airOffset = this.emitterOffset = 0;
    this.room = room;
    this.mixer = mixer;
    const shape = ENVIRONMENT_PROFILES[environment];
    const profile = this.profile = Object.hasOwn(ROOM_ACOUSTICS, room) ? ROOM_ACOUSTICS[room as StoryTemplateId] : {
      reverbSeconds: shape.reverbSeconds, damping: shape.damping, material: MACHINERY[environment],
      x: 512, y: 384, rate: .94,
    };
    mixer.setReverb(profile.reverbSeconds, profile.damping);
    const bed = this.samples.get(ENVIRONMENT_SFX_MAP[environment]);
    this.airLevel = bed ? .5 : .9;
    this.air = mixer.play(bed ?? fallback(), {
      bus: 'ambience', priority: 95, level: 0, loop: true, offset: this.airOffset, lowpass: 4600,
    }) ?? undefined;
    const local = this.samples.get(ENVIRONMENT_SFX_MAP[profile.material]);
    if (this.air && local) {
      this.emitter = mixer.play(local, {
        bus: 'ambience', priority: 25, level: 0, loop: true, offset: this.emitterOffset,
        rate: profile.rate, lowpass: 2000, panTo: 0,
      }) ?? undefined;
    }
    this.lastPan = Infinity;
    this.airCutoff = this.emitterCutoff = 0;
    this.nextUpdate = 0;
    this.listen();
  }

  private listen() {
    const mixer = this.mixer, profile = this.profile, frame = this.frame;
    if (!mixer || !profile || !this.air || mixer.context.currentTime < this.nextUpdate) return;
    const now = mixer.context.currentTime;
    this.nextUpdate = now + .05;
    const beat = frame?.campaignBeat;
    const intimate = beat === 'sim-zero' || beat === 'audit-wait' || beat === 'audit-quiet' ||
      beat === 'key-decide' || beat === 'key-turn' || beat === 'table-empty';
    const scale = beat === 'matron-still' ? 0 : CAMPAIGN_MIX[this.mix].room *
      (intimate ? .32 : 1) * (1 - .38 * (frame?.intensity ?? 0));
    const pod = this.mix === 'pod';
    // Let the motor recede with the carrier. Bring it back when the
    // mercenary physically engages the lift, after his last unanswered call.
    const disconnected = beat === 'shaft-loss' || beat === 'shaft-dark' || beat === 'shaft-crank';
    // At the bedside the glass is close. Back in the suit, its periodic
    // cracks should sit behind the score and leave the treble for warnings.
    const glass = this.mix === 'normal' && (this.room === 'awakening-bay' || this.room === 'passenger-vault');
    this.level(this.air, this.airLevel * scale * (disconnected || glass ? .65 : 1), now);
    const bedside = beat === 'vault-online' || beat === 'vault-mara' || beat === 'vault-promise';
    const cutoff = pod ? 370 : intimate ? 950 : bedside || disconnected ? 1370 : glass ? 1750 : 4600;
    if (cutoff !== this.airCutoff) {
      this.air.lowpass?.frequency.setTargetAtTime(cutoff, now, .17);
      this.airCutoff = cutoff;
    }
    if (!this.emitter) return;

    // Infinite uses absolute coordinates. Keep the emitter local to the
    // current sector as the rolling nine-tile window crosses a seam.
    const listener = frame?.roomListener ?? frame?.walker;
    const dx = profile.x + (frame?.sectorOrigin?.x ?? 0) - (listener?.x ?? profile.x);
    const dy = profile.y + (frame?.sectorOrigin?.y ?? 0) - (listener?.y ?? profile.y);
    const near = 1 / (1 + (dx * dx + dy * dy) / (320 * 320));
    const pan = this.emitter.panner?.pan, position = .72 * Math.tanh(dx / 310);
    if (pan && Math.abs(position - this.lastPan) > .005) {
      hold(pan, now);
      pan.setTargetAtTime(position, now, .12);
      this.lastPan = position;
    }
    const source = pod || intimate || this.mix === 'finale' ? 0 : activity(this.room, beat);
    this.level(this.emitter, scale * source * (.09 + .32 * near), now);
    const detail = 810 + 3800 * near;
    if (Math.abs(detail - this.emitterCutoff) > 15) {
      this.emitter.lowpass?.frequency.setTargetAtTime(detail, now, .14);
      this.emitterCutoff = detail;
    }
  }
  private level(voice: MixVoice, target: number, now: number) {
    if (Math.abs(voice.level - target) < .002 && (target !== 0 || !voice.level)) return;
    voice.level = target;
    const param = voice.gain.gain;
    hold(param, now);
    if (target === 0) param.linearRampToValueAtTime(0, now + .16);
    else param.setTargetAtTime(target, now, .19);
  }
  stop(fade = .018) {
    if (!this.mixer) return;
    const now = this.mixer.context.currentTime;
    if (this.air) {
      this.airOffset = (this.airOffset + (now - this.air.start)) % this.air.source.buffer!.duration;
      this.mixer.stop(this.air, fade);
    }
    if (this.emitter) {
      this.emitterOffset = (this.emitterOffset + (now - this.emitter.start) * this.emitter.rate) % this.emitter.source.buffer!.duration;
      this.mixer.stop(this.emitter, fade);
    }
    this.air = this.emitter = undefined;
    this.mixer = undefined;
  }
}
