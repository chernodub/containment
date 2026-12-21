/**
 * Presentation helpers for the minimal card face: one short effect line, a small icon vocabulary and the rarity decoration.
 * Presentation only. Nothing here decides what a Cache deals or what a pick costs.
 */

const STOP = new Set(['a', 'an', 'the', 'of', 'to', 'and', 'or', 'with', 'for', 'in', 'on', 'at', 'that', 'its', 'your', 'by', 'as', 'then', 'so', 'when', 'while']);
const BREAKS = /(?:[,;:]\s+|\s+(?:then|and|with|so|while|when|for)\s+)/g;
const words = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

/**
 * The single effect line on a card face: the first sentence, cut at a clause break so it stays near eight words.
 * The full sentence is always in the card's Details.
 */
export function faceLine(text: string, max = 9): string {
  const first = text.replace(/\s+/g, ' ').trim().split(/(?<=[.!?])\s+/)[0]?.replace(/[.!?]+$/, '') ?? '';
  if (words(first) <= max) return first;
  let best = '';
  for (const match of first.matchAll(BREAKS)) {
    const head = first.slice(0, match.index).trim();
    if (words(head) >= 3 && words(head) <= max && head.length >= best.length) best = head;
  }
  if (best) return best;
  const cut = first.split(/\s+/).slice(0, max);
  while (cut.length > 3 && STOP.has(cut[cut.length - 1].toLowerCase())) cut.pop();
  return cut.join(' ').replace(/[,;:]$/, '');
}

const svg = (body: string, extra = '') => `<svg class="cf-i${extra ? ` ${extra}` : ''}" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;

/** Small stroke icons for badges and footer buttons. Every one inherits `currentColor`. */
export const CARD_ICONS = {
  arrow: svg('<path d="M4 12h15M13 6l6 6-6 6"/>'),
  repeat: svg('<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>'),
  step: svg('<path d="M5 22V3"/><path d="M5 4h12l-3 4.5L17 13H5"/>'),
  bonus: svg('<rect x="3" y="8" width="13" height="13" rx="2"/><path d="M19 2v7M15.5 5.5h7"/>'),
  warn: svg('<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>'),
  fresh: svg('<path d="M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z"/>'),
  details: svg('<circle cx="12" cy="12" r="10"/><path d="M12 11v6M12 7.2v.4"/>'),
  reroll: svg('<path d="M3 12a9 9 0 0 1 15.4-6.4L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15.4 6.4L3 16"/><path d="M3 21v-5h5"/>'),
  skip: svg('<path d="M5 4l10 8-10 8z"/><path d="M19 5v14"/>'),
  back: svg('<path d="M20 12H5M11 6l-6 6 6 6"/>'),
  level: svg('<path d="M12 20V5M5 12l7-7 7 7"/>'),
  pin: svg('<path d="M12 17v5M8 3h8l-1.5 7 3.5 3.5H6L9.5 10z"/>'),
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  log: svg('<path d="M5 4h14v16H5z"/><path d="M9 9h6M9 13h6M9 17h3"/>'),
  stagger: svg('<circle cx="12" cy="12" r="3.6"/><path d="M3 9c1.4 1.2 1.4 4.8 0 6M21 9c-1.4 1.2-1.4 4.8 0 6M6.6 6.5c1 1.6 1 9.4 0 11M17.4 6.5c-1 1.6-1 9.4 0 11"/>'),
  more: svg('<path d="M6 9l6 6 6-6"/>'),
} as const;
export type CardIcon = keyof typeof CARD_ICONS;

/** A footer or header icon button label: the icon, an optional value, and the key hint. */
export const keyHint = (key: string) => `<kbd>${key}</kbd>`;

/** Animated frame. The foil and floating dust are drawn behind the diagram in card-rarity.css. */
export function rarityFx(tier: number): string {
  if (tier < 1) return '';
  const sheen = tier >= 2 ? '<i class="cf-sheen"></i>' : '';
  const gold = tier === 3 ? '<i class="cf-sweep"></i>' + ['a','b','c','d'].map(at => `<i class="cf-spark" data-at="${at}"></i>`).join('') : '';
  return `<span class="cf-fx" aria-hidden="true"><i class="cf-ring"></i>${sheen}${gold}</span>`;
}

/** Issuing departments use the same stencil on the console and on each card.
 * Keep these solid at card size, separate from the ability glyph and rarity rim. */
type CacheIssuer = import('../game/roguelike/divisions').RewardSourceId | 'starting';
const cacheStencils: Record<CacheIssuer, string> = {
  starting: 'M16 3 26 8 16 13 6 8ZM6 11l9 5v13l-9-5zm20 0-9 5v13l9-5zM0 10l4 2v4l-3-2zm32 0-4 2v4l3-2zM1 17l3 2v3l-2-1zm30 0-3 2v3l2-1z',
  breacher: 'M16 1l5 8v12H11V9zM11 24h10v4H11zM0 8l8 4v5l-6-3zm32 0-8 4v5l6-3zM3 18l5 2v5l-3-2zm26 0-5 2v5l3-2z',
  cryo: 'M16 0l5 5-5 6-5-6zM16 32l5-5-5-6-5 6zM2 8l7-2 2 8-8-1zm28 0-7-2-2 8 8-1zM2 24l7 2 2-8-8 1zm28 0-7 2-2-8 8 1zM16 11l4 5-4 5-4-5z',
  pyro: 'M14 0c1 10-10 12-10 21 0 5 4 9 10 10-6-6 2-10 2-16 7 6 6 12 3 16 7-2 10-7 9-13l-3-9-3 6C22 8 19 3 14 0Z',
  arc: 'M19 0 8 18h7l-2 14 12-20h-8zM11 3 7 10v12l-5-4v-8zM21 29l4-7V10l5 4v8z',
  logistics: 'M16 1 30 8 16 15 2 8zm-9 13 9 5 9-5 5 3-14 7-14-7zm0 8 9 5 9-5 5 3-14 7-14-7z',
  overclock: 'M16 1 29 11v6L16 8 3 17v-6zm0 11 13 10v6l-13-9-13 9v-6z',
  gunnery: 'M14 1h4v10h-4zm0 20h4v10h-4zM1 14h10v4H1zm20 0h10v4H21zM4 12a13 13 0 0 1 8-8v4l-4 4zm24 0a13 13 0 0 0-8-8v4l4 4zM4 20a13 13 0 0 0 8 8v-4l-4-4zm24 0a13 13 0 0 1-8 8v-4l4-4z',
  'flight-deck': 'M16 1 30 26 16 19 2 26zM8 28l8-5 8 5-8 3z',
  fieldworks: 'M2 29V11l14-9 14 9v18H19V18h-6v11zm4-16v11h3V13h14v11h3V13L16 7z',
};

export function cacheEmblem(id: CacheIssuer): string {
  return `<svg class="cf-emblem" viewBox="0 0 32 32" width="32" height="32" aria-hidden="true" focusable="false"><path fill="currentColor" fill-rule="evenodd" d="${cacheStencils[id]}"/></svg>`;
}

export const cachePlates: Record<CacheIssuer, string> = {
  starting: 'awakening-bay', breacher: 'armory', cryo: 'coolant-plant',
  pyro: 'meltdown-capacitor', arc: 'relay-racks', logistics: 'freight-hold',
  overclock: 'capacitor', gunnery: 'locker', 'flight-deck': 'transmission-chamber', fieldworks: 'manual-control-chamber',
};
