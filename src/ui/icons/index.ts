import {abilityMarks, augmentMarks, boonMarks} from './marks';

/** 32 px Containment glyphs. All layers inherit the colour of the control. */
/** Layer 1: silhouette backplate. */
const F = (d: string) => `<path fill="currentColor" fill-opacity="0.22" stroke="none" d="${d}"/>`;
/** Layer 2: structural contour. */
const S = (d: string) => `<path d="${d}"/>`;
/** Layer 3: solid focal accent. */
const A = (d: string) => `<path fill="currentColor" stroke="none" d="${d}"/>`;
const disc = (cx: number, cy: number, r: number) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="currentColor" fill-opacity="0.22" stroke="none"/>`;
const ring = (cx: number, cy: number, r: number, dash = '') => `<circle cx="${cx}" cy="${cy}" r="${r}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
const dot = (cx: number, cy: number, r: number) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="currentColor" stroke="none"/>`;
const ellipse = (cx: number, cy: number, rx: number, ry: number, rotate = 0) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"${rotate ? ` transform="rotate(${rotate} ${cx} ${cy})"` : ''}/>`;
const spin = (markup: string, degrees: number) => `<g transform="rotate(${degrees} 16 16)">${markup}</g>`;

const HEX = 'M16 2l12 7v14l-12 7-12-7V9z';
const TREFOIL_BLADE = 'M10.5 6.5A11 11 0 0 1 21.5 6.5L18 12.5A4 4 0 0 0 14 12.5z';
const BURN_FLAME = 'M16 3c1 6 9 9 9 16a9 9 0 0 1-18 0c0-4 2-7 5-9l1.5 5C14 12 16 8 16 3z';
const SHIELD = 'M16 3l11 4.5V16c0 6-5 11-11 13.5C10 27 5 22 5 16V7.5z';

const glyphs = {
  // Small HUD and keycap silhouettes. Broad cutouts survive on dark backgrounds.
  pistol: A('M4 8H23V6H26V9H29V16H15L12 20H10L8 27H1L5 15H3V10Z M9 11V13H19V11Z'),
  rifle: A('M1 10 8 12H12V9H15V6H23V9H20V11H26V13H31V16H24V18H20L22 24 17 26 15 18H12L10 24H6L8 17 1 20Z'),
  shotgun: A('M1 20 9 11H28V9H31V15H12L4 26H1ZM14 17H29V20H24V22H14Z'),
  plasma: A('M1 10H8L12 5H23L29 11V19L23 24H13L10 20 7 27H2L5 18H1ZM19 9 13 15 19 21 25 15Z') + dot(19,15,2),
  rocket: A('M1 7 7 10H10V22H7L1 25ZM12 10H23L31 16 23 22H12ZM15 13V19H18V13Z'),
  grenade: A('M12 3H22L28 10 25 12 20 7H12ZM11 9H20L25 14V23L20 29H10L5 23V14ZM8 17V20H22V17Z'),
  medkit: S('M4 9H28V27H4ZM11 9V5H21V9') + A('M14 12H18V16H22V20H18V24H14V20H10V16H14Z'),
  credits: S(HEX) + A('M16 7 23 11 20 13 16 11 12 13V19L16 21 20 19 23 21 16 25 9 21V11Z'),
  'credits-info': ring(16,16,12) + dot(16,10,1.9) + A('M14.5 14H17.5V24H14.5Z'),
  health: A('M12 3H20V12H29V20H20V29H12V20H3V12H12Z'),
  armor: S(SHIELD) + A('M16 7 23 10V16Q23 21 16 25Z'),
  ...abilityMarks,
  'survey-post': A('M16 2 20 8V23L16 26 12 23V8Z') + S('M8 9Q1 14 8 19M24 9Q31 14 24 19M6 28H26'),

  ...augmentMarks,
  ...boonMarks,
  cryo: F(HEX)
    + S(`${HEX}M16 7v5M16 20v5M8.2 11.5l4.3 2.5M19.5 18l4.3 2.5M8.2 20.5l4.3-2.5M19.5 14l4.3-2.5`)
    + A('M16 12.4l3.1 1.8v3.6L16 19.6l-3.1-1.8v-3.6z'),
  pyro: F(HEX)
    + S(HEX)
    + A('M16.5 7c0 4.5 5.5 5.5 5 11-.5 6-11 6-11 0 0-3 2.5-5.5 2.5-5.5l1 3.5z'),
  arc: F(HEX)
    + S(HEX)
    + A('M18 6.5l-8 11h6l-2.5 8 8.5-12h-6z'),

  // Boon families.
  'family-kinetic': F('M4 5h9v8H4zM19 19h9v8h-9z')
    + S('M4 5h9v8H4zM19 19h9v8h-9zM13 9h9M19 6l3 3-3 3M19 23h-9M13 20l-3 3 3 3')
    + A('M16 12.5l1.1 2.4 2.4 1.1-2.4 1.1-1.1 2.4-1.1-2.4-2.4-1.1 2.4-1.1z'),
  'family-cryo': F('M16 8l7 4v8l-7 4-7-4v-8z')
    + S('M16 3v26M5 9.5l22 13M5 22.5l22-13M12 5l4 4 4-4M12 27l4-4 4 4M5 14l5-2-1-5M27 18l-5 2 1 5M5 18l5 2-1 5M27 14l-5-2 1-5')
    + dot(16, 16, 2.2),
  'family-pyro': disc(16, 17, 12)
    + ring(16, 17, 12) + S('M16.5 6c1 5 7 7 7 12.5a7.5 7.5 0 0 1-15 0c0-3.5 2-6 4.5-8l1 4c1-3 2.5-5 2.5-8.5z')
    + A('M16 15c-1 3.5-3.5 4.5-2.8 7.5.8 2.6 5.6 2.6 5.6 0 0-2.6-2.8-4-2.8-7.5z') + dot(25, 6, 1.2),
  'family-reactor': F(TREFOIL_BLADE) + spin(F(TREFOIL_BLADE), 120) + spin(F(TREFOIL_BLADE), 240)
    + S(TREFOIL_BLADE) + spin(S(TREFOIL_BLADE), 120) + spin(S(TREFOIL_BLADE), 240) + ring(16, 16, 13.5, '3 2.4')
    + dot(16, 16, 2.4),
  'family-recovery': disc(16, 16, 12)
    + ring(16, 16, 12) + S('M5 17h5l2-5 3.5 9 3-6.5 1.5 2.5H27')
    + A('M20.4 6h2.2v2.4H25v2.2h-2.4V13h-2.2v-2.4H18V8.4h2.4z'),

  // Rarities: escalating diamond tiers.
  'rarity-common': F('M16 8l8 8-8 8-8-8z')
    + S('M16 8l8 8-8 8-8-8z')
    + dot(16, 16, 1.8),
  'rarity-uncommon': F('M16 5l11 11-11 11L5 16z')
    + S('M16 5l11 11-11 11L5 16z')
    + A('M16 11.5l4.5 4.5-4.5 4.5-4.5-4.5z'),
  'rarity-rare': F('M16 3l12 13-12 13L4 16z')
    + S('M16 3l12 13-12 13L4 16zM16 8.5l6.5 7.5-6.5 7.5L9.5 16zM2 11v10M30 11v10')
    + A('M16 12l3.5 4-3.5 4-3.5-4z'),
  'rarity-legendary': F('M16 2l5 9 9 5-9 5-5 9-5-9-9-5 9-5z')
    + S('M16 2l5 9 9 5-9 5-5 9-5-9-9-5 9-5zM5 4l3 3M27 4l-3 3M5 28l3-3M27 28l-3-3')
    + A('M16 10.5l5.5 5.5-5.5 5.5-5.5-5.5z'),

  // Statuses.
  burn: F(BURN_FLAME)
    + S(`${BURN_FLAME}M27 5v4M29 8h-4`)
    + A('M16 15c-1 4-4 5-3 9 1 3 6 3 6 0 0-3-3-5-3-9z'),
  chill: F('M10 5a3 3 0 0 1 6 0v13a5.5 5.5 0 1 1-6 0z')
    + S('M10 5a3 3 0 0 1 6 0v13a5.5 5.5 0 1 1-6 0zM24 4v10M19.7 6.5l8.6 5M19.7 11.5l8.6-5M18 10h1.5')
    + dot(13, 22.5, 3) + A('M12 11h2v10h-2z'),
  freeze: F('M16 3l12 6.5v13L16 29 4 22.5v-13z')
    + S('M16 3l12 6.5v13L16 29 4 22.5v-13zM4 9.5L16 16l12-6.5M16 16v13M9 18l1 3M22 23l2-2')
    + A('M16 3l12 6.5L16 16 4 9.5z'),
  shock: F('M18 2L6 18h9l-2 12 13-18h-9z')
    + S('M18 2L6 18h9l-2 12 13-18h-9zM5 8l3 1.5M27 24l-3-1.5M25 4l-1.5 3M7 28l1.5-3')
    + A('M17 7.5L10.5 16H17l-1 7 6-8.5h-6.5z'),
  acid: F('M16 3C13 9 6 15 6 20a10 10 0 0 0 20 0c0-5-7-11-10-17z')
    + S('M16 3C13 9 6 15 6 20a10 10 0 0 0 20 0c0-5-7-11-10-17zM10 19c0 3 2 5 4 6')
    + dot(19, 20, 2.2) + dot(15, 15, 1.3) + dot(20.5, 25, 1.1),

  // Rooms and encounter marks.
  combat: F('M4 4l3 1 11 11-2 2L5 7zM28 4l-3 1-11 11 2 2L27 7z')
    + S('M4 4l3 1 11 11-2 2L5 7zM28 4l-3 1-11 11 2 2L27 7zM14 20l6-6M18 20l-6-6M19 19l6 6M13 19l-6 6')
    + dot(26, 26, 1.7) + dot(6, 26, 1.7),
  elite: F('M16 2l13 14-13 14L3 16z')
    + S('M16 2l13 14-13 14L3 16zM12 23h8')
    + A('M9 12l4 7h6l4-7-7 4z'),
  medical: F('M7 4h18v24H7z')
    + S('M7 4h18v24H7zM12 2h8v5h-8z')
    + A('M13.5 11h5v4h4v5h-4v4h-5v-4h-4v-5h4z'),
  armory: F('M3 5h26v24H3z')
    + S('M3 5h26v24H3zM3 10h26M8 14v10M12 14v10M8 2v5M24 2v5')
    + A('M19 14h6v3h-6zM19 21h6v3h-6z'),
  boss: F('M6 6l5 5 5-8 5 8 5-5 3 12-8 11H11L3 18z')
    + S('M6 6l5 5 5-8 5 8 5-5 3 12-8 11H11L3 18zM12 25v-3M20 25v-3M16 24v4')
    + A('M9 15l5 3-4.5 1.5zM23 15l-5 3 4.5 1.5z'),

  // Interface chrome.
  pause: A('M7 5H13V27H7ZM19 5H25V27H19Z'),
  fullscreen: F('M10 10h12v12H10z')
    + S('M4 12V4h8M20 4h8v8M28 20v8h-8M12 28H4v-8'),
  'exit-fullscreen': F('M11 11h10v10H11z')
    + S('M11 4v7H4M21 4v7h7M21 28v-7h7M11 28v-7H4'),
  settings: S('M3 8H8M15 8H29M3 16H17M24 16H29M3 24H8M15 24H29') + ring(11.5,8,3.2) + ring(20.5,16,3.2) + ring(11.5,24,3.2),
  sound: F('M4 12h6l7-7v22l-7-7H4z')
    + S('M4 12h6l7-7v22l-7-7H4zM22 10c4 3 4 9 0 12M26 6c7 6 7 14 0 20')
    + A('M5.5 13.5h3.5v5H5.5z'),
  mute: F('M4 12h6l7-7v22l-7-7H4z')
    + S('M4 12h6l7-7v22l-7-7H4zM22 12l8 8M30 12l-8 8')
    + A('M5.5 13.5h3.5v5H5.5z'),
  keyboard: F('M3 7h26v19H3z')
    + S('M3 7h26v19H3zM9 21.5h14')
    + A('M6.5 11h3v2.6h-3zM12.5 11h3v2.6h-3zM18.5 11h3v2.6h-3zM24 11h2.5v2.6H24zM6.5 15.5h3v2.6h-3zM12.5 15.5h3v2.6h-3zM18.5 15.5h3v2.6h-3zM24 15.5h2.5v2.6H24z'),
  arrow: A('M2 14.5H23L15 6.5 17 4.5 29 16 17 27.5 15 25.5 23 17.5H2Z'),
  'arrow-left': A('M30 14.5H9L17 6.5 15 4.5 3 16 15 27.5 17 25.5 9 17.5H30Z'),
  'arrow-up': A('M14.5 30V9L6.5 17 4.5 15 16 3 27.5 15 25.5 17 17.5 9V30Z'),
  check: disc(16, 16, 13)
    + S('M7 16.5l6 6L25.5 9')
    + dot(13, 22.5, 1.6),
  lock: F('M6 14h20v15H6z')
    + S('M6 14h20v15H6zM10 14V8a6 6 0 0 1 12 0v6')
    + A('M16 17.5a2.2 2.2 0 0 1 1.1 4.1V25h-2.2v-3.4a2.2 2.2 0 0 1 1.1-4.1z'),
  warning: F('M16 3l14 25H2z')
    + S('M16 3l14 25H2z')
    + A('M14.7 11h2.6l-.5 9h-1.6zM16 21.6a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3z'),
  close: disc(16, 16, 13)
    + S('M9 9l14 14M23 9L9 23')
    + dot(16, 16, 1.6),
  reload: F('M25 10A11 11 0 0 0 6.5 9L3.5 12.5l7.5-1zM7 22a11 11 0 0 0 18.5 1l3 -3.5-7.5 1z')
    + S('M25 10A11 11 0 0 0 6.5 9M7 22a11 11 0 0 0 18.5 1')
    + A('M3 6l1 8 7-3zM29 26l-1-8-7 3z') + dot(16, 16, 1.8),
  overdrive: F('M9 4h14l7 12-7 12H9L2 16z')
    + S('M9 4h14l7 12-7 12H9L2 16z')
    + A('M18 7l-8 11h6l-2 7 8-12h-6z'),
  target: disc(16, 16, 9)
    + ring(16, 16, 9) + ring(16, 16, 4) + S('M16 2v6M16 24v6M2 16h6M24 16h6')
    + dot(16, 16, 1.8),
  ship: F('M16 2l8 9v15l-8 4-8-4V11z')
    + S('M16 2l8 9v15l-8 4-8-4V11zM8 15l-5 5v6h5M24 15l5 5v6h-5M13 25h6')
    + A('M14 9l2-2.4L18 9v6h-4zM4.5 22h2.4v3H4.5zM25.1 22h2.4v3h-2.4z'),
  save: F('M5 3h19l4 4v22H4V3z')
    + S('M5 3h19l4 4v22H4V3zM10 3v9h12V3M9 29V18h14v11M12 22h8M12 25.5h8')
    + A('M17 5h2.6v5H17z'),
  loadout: F('M11 3h10l3 6 5 4-4 15H7L3 13l5-4z')
    + S('M11 3h10l3 6 5 4-4 15H7L3 13l5-4zM11 3v7h10V3M16 10v18M8 16h16')
    + A('M9 19h5v5.5H9zM18 19h5v5.5h-5z'),
  controls: F('M11 3h10v8H11zM2 20h8v9H2zM12 20h8v9h-8zM22 20h8v9h-8z')
    + S('M11 3h10v8H11zM2 20h8v9H2zM12 20h8v9h-8zM22 20h8v9h-8zM16 11v9M6 20v-5h20v5')
    + A('M16 4.8l2.4 3.6h-4.8zM16 26.6l2.4-3.6h-4.8zM4 24.5l3.4-2.4v4.8zM28 24.5l-3.4-2.4v4.8z'),
} as const;

type IconName = keyof typeof glyphs;

/** Canonical names accepted by the shared SVG helper. Prefix aliases also work. */
export const ICON_NAMES: readonly IconName[] = Object.freeze(Object.keys(glyphs) as IconName[]);

const aliases: Readonly<Record<string, IconName>> = {
  evade: 'dash',
  kinetic: 'family-kinetic',
  reactor: 'family-reactor',
  recovery: 'family-recovery',
  wildfire: 'family-pyro',
  'family-arc': 'family-reactor',
  'family-breacher': 'family-kinetic',
  'room-shop': 'armory',
  'room-rest': 'medical',
  'room-exit': 'ship',
  'rarity-epic': 'rarity-legendary',
  'rarity-risk': 'warning',
  'rarity-risky': 'warning',
  'volume': 'sound',
  'credit': 'credits',
  info: 'credits-info',
  about: 'credits-info',
  'menu-credits': 'credits-info',
};

function escapeAttribute(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    };
    return entities[character];
  });
}

/** Render a decorative, color-inheriting SVG. Its containing control owns its label. */
export function icon(name: string, className = ''): string {
  let normalized = name.trim().toLowerCase().replace(/\s+/g, '-');
  normalized = normalized.replace(/^boon-/, 'family-');
  const plainName = normalized.replace(/^(weapon|ability|rig|status|room)-/, '');
  const candidate = aliases[normalized] ?? aliases[plainName] ?? normalized;
  const resolved = Object.hasOwn(glyphs, candidate)
    ? candidate as IconName
    : Object.hasOwn(glyphs, plainName) ? plainName as IconName : 'warning';
  const classes = escapeAttribute(`icon ui-icon${className ? ` ${className}` : ''}`);

  return `<svg class="${classes}" data-icon="${resolved}" viewBox="0 0 32 32" width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${glyphs[resolved]}</svg>`;
}
