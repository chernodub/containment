import * as T from 'three';

export type VfxPaletteId =
  | 'pyro'
  | 'cryo'
  | 'arc'
  | 'breacher'
  | 'logistics'
  | 'vitality'
  | 'hostileAcid'
  | 'hostileStrike'
  | 'ballistic'
  | 'plasma'
  | 'smoke';

export interface VfxPaletteEntry {
  readonly id: VfxPaletteId;
  /** Band 0: crisp division deep ink contour (sRGB hex). */
  readonly inkHex: number;
  /** Shadow step for cel shading / outer lobe (sRGB hex). */
  readonly shadowHex: number;
  /** Band 1: saturated jewel midtone (sRGB hex). */
  readonly midHex: number;
  /** Band 2: blazing kinetic core (sRGB hex). */
  readonly coreHex: number;
  /** Secondary contrast accent (e.g. Arc cyan fork, Breacher steel) (sRGB hex). */
  readonly accentHex: number;
  /** Dynamic LightPool / CastPulse color (sRGB hex). */
  readonly lightHex: number;
  /** Band 1 linear gain on High (calm chromatic range: 0.95–1.25). */
  readonly midHdrHigh: number;
  /** Band 2 linear gain on High (restrained highlight range: 1.05–2.20). */
  readonly coreHdrHigh: number;
  /** Band 1 linear gain on Low (within 0.95–1.05). */
  readonly midHdrLow: number;
  /** Band 2 linear gain on Low (within 1.08–1.15). */
  readonly coreHdrLow: number;
  /** Pre-converted linear RGB tuples (no per-frame allocation). */
  readonly ink: readonly [number, number, number];
  readonly shadow: readonly [number, number, number];
  readonly mid: readonly [number, number, number];
  readonly core: readonly [number, number, number];
  readonly accent: readonly [number, number, number];
}

const tmpColor = new T.Color();
function toLinearTuple(hex: number): readonly [number, number, number] {
  tmpColor.setHex(hex, T.SRGBColorSpace);
  return [tmpColor.r, tmpColor.g, tmpColor.b];
}

function definePalette(
  id: VfxPaletteId,
  inkHex: number,
  shadowHex: number,
  midHex: number,
  coreHex: number,
  accentHex: number,
  lightHex: number,
  midHdrHigh: number,
  coreHdrHigh: number,
  midHdrLow = 1.05,
  coreHdrLow = 1.22,
): VfxPaletteEntry {
  return {
    id,
    inkHex,
    shadowHex,
    midHex,
    coreHex,
    accentHex,
    lightHex,
    midHdrHigh,
    coreHdrHigh,
    midHdrLow,
    coreHdrLow,
    ink: toLinearTuple(inkHex),
    shadow: toLinearTuple(shadowHex),
    mid: toLinearTuple(midHex),
    core: toLinearTuple(coreHex),
    accent: toLinearTuple(accentHex),
  };
}

/**
 * Canonical 3-band graphic cel palettes for Containment's VFX Reboot.
 * Player Pyro uses solar gold-amber (#ffb21e) — NEVER hostile red (#ff5a36).
 * Hostile Acid (#9dff5a) and Hostile Strike (#ff5a36) are strictly reserved for threats.
 */
export const VFX_PALETTE: Readonly<Record<VfxPaletteId, VfxPaletteEntry>> = Object.freeze({
  pyro:          definePalette('pyro',          0x261006, 0xb83404, 0xff941a, 0xfff2bf, 0xff5e14, 0xff941a, 1.18, 2.05, 1.02, 1.14),
  cryo:          definePalette('cryo',          0x061a3b, 0x0c54d4, 0x3cc8ff, 0xf2fcff, 0x1e96ff, 0x3cc8ff, 1.15, 1.95, 1.00, 1.12),
  arc:           definePalette('arc',           0x190938, 0x4b17b8, 0xa86bff, 0xf2fbff, 0x3ae8ff, 0xa86bff, 1.22, 2.15, 1.05, 1.15),
  breacher:      definePalette('breacher',      0x16181e, 0x54687d, 0xf5b841, 0xfff2d4, 0x8da6bf, 0xf5b841, 1.12, 1.85, 1.00, 1.12),
  logistics:     definePalette('logistics',     0x07231d, 0x148f75, 0x38f5c2, 0xe6fff8, 0x1dc79e, 0x38f5c2, 1.10, 1.75, 0.98, 1.10),
  vitality:      definePalette('vitality',      0x2b0816, 0xb81e4b, 0xff658a, 0xffe8ef, 0xff8fab, 0xff658a, 1.12, 1.80, 1.00, 1.12),
  hostileAcid:   definePalette('hostileAcid',   0x0b1906, 0x3b7010, 0x9dff5a, 0xefffbe, 0x62b820, 0x9dff5a, 1.10, 1.65, 0.98, 1.10),
  hostileStrike: definePalette('hostileStrike', 0x1e0604, 0xa61b08, 0xff5a36, 0xffe0c4, 0xd93818, 0xff5a36, 1.18, 1.95, 1.02, 1.14),
  ballistic:     definePalette('ballistic',     0x1a1714, 0x7d5828, 0xffd88a, 0xfffbf0, 0xd8a34e, 0xffd88a, 1.15, 2.10, 1.02, 1.14),
  plasma:        definePalette('plasma',        0x051d1a, 0x067d70, 0x18ffdd, 0xe8fffb, 0x00d9b8, 0x18ffdd, 1.20, 2.15, 1.04, 1.15),
  smoke:         definePalette('smoke',         0x111318, 0x2a2f3a, 0x565e6d, 0x9aa4b2, 0x3c4352, 0x565e6d, 0.95, 1.05, 0.95, 1.08),
});

export function writeScaledRgb(
  target: Float32Array,
  offset: number,
  rgb: readonly [number, number, number],
  gain: number,
): void {
  target[offset] = rgb[0] * gain;
  target[offset + 1] = rgb[1] * gain;
  target[offset + 2] = rgb[2] * gain;
}

export function midGain(palette: VfxPaletteEntry, low: boolean): number {
  return low ? palette.midHdrLow : palette.midHdrHigh;
}

export function coreGain(palette: VfxPaletteEntry, low: boolean): number {
  return low ? palette.coreHdrLow : palette.coreHdrHigh;
}
