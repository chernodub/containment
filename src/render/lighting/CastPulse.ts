import { ABILITY_CATALOG } from '../../game/abilities/catalog';
import { Color, Vector4 } from 'three';
import type { AbilityEvent } from '../../game/abilities/contract';

export const CAST_PULSE_SLOTS = 4;

const fieldSlots: Vector4[] = Array.from({ length: CAST_PULSE_SLOTS }, () => new Vector4());
const colorSlots: Color[] = Array.from({ length: CAST_PULSE_SLOTS }, () => new Color());
const slotDurations = new Float32Array(CAST_PULSE_SLOTS);
const slotSerial = new Uint32Array(CAST_PULSE_SLOTS);
let nextSerial = 1;

/** Uniform array of 4 active world-space elemental bounce pulses: (x, z, radius, strength). */
export const castFields = { value: fieldSlots };
/** Uniform array of 4 RGB bounce colors matching `castFields`. */
export const castColors = { value: colorSlots };
/** Backwards-compatible alias for slot 0. */
export const castField = { value: fieldSlots[0] };
/** Backwards-compatible alias for slot 0 color. */
export const castColor = { value: colorSlots[0] };

const colors = { pyro: 0xffa824, cryo: 0x3ee8ff, arc: 0x9c62ff, breacher: 0xffbe4a };
const ranges = {
  'cryo-nova': 210, whiteout: 300, meltdown: 130, 'seismic-slam': 230,
  flashfire: 300, overload: 240, railbreaker: 280,
};

/** Emit a world-space analytical bounce pulse in render metres (shared by abilities & boons). */
export function emitCastPulse(
  x: number,
  z: number,
  radius: number,
  colorHex: number,
  strength: number,
  duration = 0.28,
  low = false,
): void {
  if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(radius) || radius <= 0 || strength <= 0) return;
  const maxSlots = low ? 2 : CAST_PULSE_SLOTS;
  let chosen = 0;
  let weakest = Infinity;
  let oldest = 0xffffffff;
  for (let i = 0; i < maxSlots; i++) {
    const w = fieldSlots[i].w;
    if (w <= 0.001) { chosen = i; break; }
    if (w < weakest - 0.01 || (Math.abs(w - weakest) <= 0.01 && slotSerial[i] < oldest)) {
      weakest = w;
      oldest = slotSerial[i];
      chosen = i;
    }
  }
  fieldSlots[chosen].set(x, z, Math.min(20, radius), Math.min(1.35, strength));
  colorSlots[chosen].setHex(colorHex);
  slotDurations[chosen] = Math.max(0.08, duration);
  slotSerial[chosen] = nextSerial++;
}

export function startCastPulse(event: AbilityEvent, x: number, y: number, strength: number): void {
  if (!(event.ability in ranges)) return;
  const core = event.ability === 'meltdown' && event.phase === 'burst' && (event.radius ?? 0) > 130;
  if (event.phase !== 'impact' && !core) return;
  const radius = event.radius ?? ranges[event.ability as keyof typeof ranges];
  emitCastPulse(x / 32, y / 32, (radius / 32) * 1.35, colors[ABILITY_CATALOG[event.ability].rig], strength, 0.28, false);
}

export function advanceCastPulse(dt: number): void {
  const step = Number.isFinite(dt) ? Math.max(0, dt) : 0;
  for (let i = 0; i < CAST_PULSE_SLOTS; i++) {
    if (fieldSlots[i].w <= 0) continue;
    const dur = slotDurations[i] > 0 ? slotDurations[i] : 0.24;
    fieldSlots[i].w = Math.max(0, fieldSlots[i].w - step / dur);
  }
}

export function clearCastPulses(): void {
  for (let i = 0; i < CAST_PULSE_SLOTS; i++) {
    fieldSlots[i].set(0, 0, 0, 0);
    slotDurations[i] = 0;
  }
}
