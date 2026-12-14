import type { StoryTemplateId } from '../../game/roguelike/storyRooms';

type Glazing = 'grille' | 'skylight' | 'fan' | 'port';

// The first pane is in ship-plan units. The angle measures the throw from
// +Z. Transmitted daylight and local lamp spill have separate colour keys.
function bank(x:number, z:number, angle:number, panes:number, pitch:number, glazing:Glazing, light:number, spill:number) {
  return {x, z, angle, panes, pitch, glazing, light, spill};
}
const windows: Record<StoryTemplateId, ReturnType<typeof bank>> = {
  'awakening-bay':            bank( 68, 308,  1.15, 3,  72, 'skylight', 0x40dbff, 0x35deff),
  'passenger-vault':          bank( 22, 353,  1.13, 4,  57, 'grille',   0x53ffcf, 0x53bdff),
  'residential-gallery':      bank(234, 123,  -.40, 4,  62, 'skylight', 0xffae51, 0xff983d),
  'communal-atrium':          bank(274, 149,  -.34, 5,  78, 'port',     0xffdc83, 0xffb03d),
  'crew-checkpoint':          bank(333, 152,  -.25, 3,  76, 'grille',   0x78cdff, 0x52d5ff),
  armory:                     bank( 23, 506,  1.92, 3,  58, 'fan',      0xffa64c, 0x7abaff),
  'freight-hold':             bank( 18, 409,  1.17, 4,  69, 'skylight', 0xff9425, 0xff983a),
  'breached-loading-bay':     bank( 53, 465,  1.10, 3,  81, 'fan',      0xff774a, 0x6ab6ff),
  'relay-racks':              bank(169, 252,  -.47, 3,  48, 'grille',   0x32ffbf, 0x45ffcd),
  'transmission-chamber':     bank(530, 665, -2.80, 2,  89, 'fan',      0x6abaff, 0x60baff),
  'diagnostic-gallery':       bank( 38, 393,  1.14, 4,  53, 'grille',   0x54f0ff, 0xff983d),
  'safety-interlock-station': bank( 32, 547,  1.94, 2,  83, 'fan',      0xffae4a, 0xff983d),
  'coolant-plant':            bank(187, 300,  -.54, 3,  69, 'port',     0x43fada, 0x43fada),
  'service-shaft-landing':    bank( 31, 394,  1.12, 3,  65, 'grille',   0xffaf52, 0x6cf8da),
  'infested-workshop':        bank( 52, 462,  1.03, 4,  58, 'skylight', 0xb5ee61, 0xff589e),
  'swarm-junction':           bank( 76, 630,  2.19, 3,  55, 'fan',      0xbfff77, 0xf755bb),
  'shielding-gate':           bank( 43, 440,  1.16, 3,  62, 'grille',   0xb487ff, 0xbc7fff),
  'containment-annulus':      bank(161, 694,  2.60, 3,  84, 'port',     0x76daff, 0xb58aff),
  'manual-control-chamber':   bank( 36, 473,  1.20, 3,  72, 'skylight', 0xff9641, 0x78e4ff),
  'overload-floor':           bank(563, 414, -1.02, 4,  61, 'fan',      0xff6419, 0xff6d22),
};

export function deckWindow(id: string): ReturnType<typeof bank> | undefined {
  return Object.hasOwn(windows, id) ? windows[id as StoryTemplateId] : undefined;
}

function fade(value: number) {
  const x = Math.max(0, Math.min(1, value));
  return x * x * (3 - 2 * x);
}

/** Project the aperture onto the existing light map. The minimum penumbra
 * covers two texels even for the widest hull, then spreads with distance. */
export function windowTransmission({x, z, angle, panes, pitch, glazing}: ReturnType<typeof bank>) {
  const sin = Math.sin(angle), cos = Math.cos(angle), half = (panes - 1) * .5;
  const fan = glazing === 'fan', port = glazing === 'port';
  return (u: number, v: number) => {
    const dx = u * 32 - x, dz = v * 32 - z;
    const t = (dx * sin + dz * cos) / 476;
    if (t <= 0 || t >= 1) return 0;
    const spread = fan ? .28 + 1.75 * t : 1 + .21 * t;
    const across = ((dx * cos - dz * sin) / pitch - half) / spread;
    if (Math.abs(across) > half + 1) return 0;
    const pane = Math.min(panes - 1, Math.max(0, Math.round(across + half)));
    const edge = Math.abs(across + half - pane);
    const blur = (16 + t * t * 26) / (pitch * spread);
    const width = glazing === 'grille' ? .22 : fan ? .30 : .39;
    const glass = fade(.5 + (width - edge) / blur);
    const scatter = Math.max(0, 1 - edge * edge);
    const jamb = glazing === 'skylight' ? .48 + .52 * fade((Math.abs(t - .34) - .008) / .04) : 1;
    const aperture = port ? fade((1 - (2 * t - 1) ** 2 - (across / (half + .56)) ** 2) * 4) : 1;
    const shoulder = fade(t * 6) * (1 - t) ** 2;
    return aperture * shoulder * (.27 * scatter + .73 * glass * jamb) * (pane % 2 ? .72 : 1);
  };
}
