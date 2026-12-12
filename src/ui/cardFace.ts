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
  liaison: svg('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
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

/**
 * Rarity decoration layers. Enhanced is pure card CSS; Prototype adds a sheen and drifting motes; Experimental adds a foil ring,
 * a light sweep and sparkle. The layers are decoration only and every animation has a still-frame equivalent for reduced motion.
 */
export function rarityFx(tier: number): string {
  if (tier < 2) return '';
  const motes = '<i class="cf-motes" aria-hidden="true"></i>';
  if (tier === 2) return `<span class="cf-fx" aria-hidden="true"><i class="cf-ring"></i><i class="cf-holo"></i><i class="cf-sheen"></i>${motes}</span>`;
  return `<span class="cf-fx" aria-hidden="true"><i class="cf-ring"></i><i class="cf-sheen"></i><i class="cf-sweep"></i>${motes}<i class="cf-spark" data-at="a"></i><i class="cf-spark" data-at="b"></i><i class="cf-spark" data-at="c"></i><i class="cf-spark" data-at="d"></i></span>`;
}
