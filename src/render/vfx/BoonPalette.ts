import type { DivisionId } from '../../game/roguelike/divisions';

export interface DivisionRamp {
  /** Saturated division midtone (sRGB hex for 2D/3D base). */
  readonly primary: number;
  /** Secondary accent / outer silhouette tint. */
  readonly rim: number;
  /** High-contrast near-white core tint. */
  readonly core: number;
  /** Pooled dynamic point-light color. */
  readonly light: number;
  /** HDR bloom peak multiplier applied on High (clamped to <=1.25 on Low). */
  readonly hdrGain: number;
}

/**
 * Canonical 5-Division HDR VFX palette (Returnal / Hades II hybrid).
 * Strictly avoids hostile red-orange (#ff5a36) and hostile acid-green (#9dff5a).
 */
export const BOON_PALETTE: Readonly<Record<DivisionId, DivisionRamp>> = Object.freeze({
  // Glacial cyan / white-diamond / prism-blue
  cryo: { primary: 0x7ef2ff, rim: 0x2f9eff, core: 0xf4fbff, light: 0x6ce8ff, hdrGain: 2.8 },
  // Solar gold-amber / molten-white / deep ember-ochre (NEVER enemy crimson-red)
  pyro: { primary: 0xffb833, rim: 0xc85a10, core: 0xfff5d4, light: 0xffb440, hdrGain: 3.0 },
  // Electric violet / ion-white filament / plasma-cyan corona
  arc: { primary: 0xb480ff, rim: 0x4ee6ff, core: 0xf0f8ff, light: 0x9b6eff, hdrGain: 3.2 },
  // Tungsten gold / concussive white-amber / shock-distortion steel
  breacher: { primary: 0xf5be54, rim: 0x8da6bf, core: 0xfff2d6, light: 0xf5c469, hdrGain: 2.6 },
  // Tactical emerald-teal / holographic mint-white
  logistics: { primary: 0x49ffce, rim: 0x22a88d, core: 0xe6fff8, light: 0x52ffd0, hdrGain: 2.5 },
});

/** Rose-vitality accent reserved strictly for suit-heal / Phase Drain / Recovery pulses. */
export const VITALITY_ROSE = 0xff658a;
