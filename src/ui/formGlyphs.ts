/**
 * Pictograms for the two forms of every Amplifier and Support card, drawn for the form choice. Each one shows the input
 * (you, the foes, the line you move or shoot along) and what it does, so A and B differ by shape and not by name.
 * Effects take the Division colour. The marine and crawlers keep their Cache colours. Presentation only.
 */
import type {HandlingForm, HandlingId} from '../game/roguelike/handlingVariants';

const W = 2.4;
/** Simplified crawler for the small form tiles. */
const foe = (x: number, y: number, r = 3.4) => `<g transform="translate(${x} ${y}) scale(${r/4})">
  <path fill="#ff8568" stroke="#351f23" stroke-width=".6" d="M-5-4-2-4 0-2 2-4 5-4 3-2 5 0 3 2 5 4 2 4 0 2-2 4-5 4-3 2-5 0-3-2Z"/>
  <path d="M-2 0H1" stroke="#632e34" stroke-width="1.5"/></g>`;
/** A finished foe: a cross. */
const gone = (x: number, y: number, r = 3) => `<path d="M${x - r} ${y - r}l${2 * r} ${2 * r}M${x + r} ${y - r}l${-2 * r} ${2 * r}"/>`;
const you = (x: number, y: number, deg = 0) => `<g transform="translate(${x} ${y}) rotate(${deg})" fill="#fff5df" stroke="#0a1620" stroke-width=".7">
  <path d="M-4-4H1L3-2V2L1 4H-4Z M3-1H6V1H3Z"/><circle r="2.6"/><path d="M1-1V1" stroke="#19a5c3" stroke-width="1.4"/></g>`;
const head = (x: number, y: number, deg: number, s = 4.6) => `<path d="M${-s} ${-s * .8}L0 0L${-s} ${s * .8}Z" fill="currentColor" stroke-width=".7" transform="translate(${x} ${y}) rotate(${deg})"/>`;
/** A line with an arrowhead at its far end. `dash` makes it a shot or a ghost. */
const arrow = (x1: number, y1: number, x2: number, y2: number, dash = '') => {
  const deg = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
  return `<path d="M${x1} ${y1}L${x2} ${y2}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>${head(x2, y2, deg)}`;
};
const path = (d: string, dash = '') => `<path d="${d}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
/** A wall: a heavy bar. */
const wall = (x1: number, y1: number, x2: number, y2: number) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke-width="5" stroke-opacity=".55"/>`;
/** A burst of short spokes. */
const burst = (x: number, y: number, r1 = 4.5, r2 = 8, n = 8, from = 0) => Array.from({length: n}, (_, i) => {
  const a = (from + i * 360 / n) * Math.PI / 180;
  return `<path d="M${(x + Math.cos(a) * r1).toFixed(1)} ${(y + Math.sin(a) * r1).toFixed(1)}L${(x + Math.cos(a) * r2).toFixed(1)} ${(y + Math.sin(a) * r2).toFixed(1)}"/>`;
}).join('');
/** A flame. */
const flame = (x: number, y: number, s = 1) => `<path d="M${x} ${y - 7 * s}c1 3 5 5 5 9.5a5 5 0 0 1-10 0c0-2 1-3.5 2.5-4.6l.8 2.4c1-2 1.7-4.4 1.7-7.3z" fill="currentColor" fill-opacity=".26"/>`;
/** An ice crystal: a diamond with a crack. */
const crystal = (x: number, y: number, s = 1) => `<path d="M${x} ${y - 7 * s}l${5 * s} ${7 * s}l${-5 * s} ${7 * s}l${-5 * s} ${-7 * s}zM${x - 1.5 * s} ${y - 3.5 * s}l${3 * s} ${3 * s}l${-2 * s} ${4 * s}" fill="currentColor" fill-opacity=".2"/>`;
/** An armor plate. */
const plate = (x: number, y: number) => `<path d="M${x} ${y - 6}l6 2.2v4.6c0 3.6-2.6 6-6 7.4c-3.4-1.4-6-3.8-6-7.4v-4.6z" fill="currentColor" fill-opacity=".26"/>`;
/** An orb with a spark. */
const orb = (x: number, y: number) => `<circle cx="${x}" cy="${y}" r="4.2" fill="currentColor" fill-opacity=".3"/>${burst(x, y, 6, 8.4, 6, 20)}`;
/** A mine: a disc with a bar. */
const mine = (x: number, y: number) => `<circle cx="${x}" cy="${y}" r="4.4" fill="currentColor" fill-opacity=".3"/><path d="M${x - 2} ${y}h4"/>`;
/** Two posts of an entrance. */
const gate = (x: number, y1: number, y2: number) => `<path d="M${x} ${y1 - 3}v6M${x} ${y2 - 3}v6" stroke-width="4"/>`;
/** Shockwave rings opening toward `deg`. */
const wave = (x: number, y: number, deg: number, radii: readonly number[]) => radii.map(r => `<path d="M${(r * .5).toFixed(1)} ${(-r * .87).toFixed(1)}A${r} ${r} 0 0 1 ${(r * .5).toFixed(1)} ${(r * .87).toFixed(1)}" transform="translate(${x} ${y}) rotate(${deg})"/>`).join('');

type Key = `${HandlingId}:${HandlingForm}`;

const GLYPHS: Readonly<Record<Key, string>> = {
  // Straight Through: a launched foe drives the whole row forward. Side Kick: one launch kicks a third foe off the line.
  'chain-reaction:a': foe(9, 22) + foe(22, 22) + foe(35, 22) + arrow(4, 36, 42, 36) + path('M15 22h1.5M28 22h1.5'),
  'chain-reaction:b': foe(8, 36) + arrow(13, 34, 21, 29) + foe(26, 26) + arrow(30, 22, 38, 14) + foe(41, 10),
  // Wall Sweep: foes along the wall take the sweep. Return Wave: the far wall sends rings back.
  'seismic-impact:a': wall(5, 41, 43, 41) + foe(9, 33) + arrow(15, 34, 41, 34) + foe(27, 27) + foe(37, 27),
  'seismic-impact:b': wall(41, 5, 41, 43) + you(7, 24) + arrow(13, 24, 31, 24) + wave(38, 24, 180, [7, 13, 19]),
  // Lead Shot: dash forward, shoot forward. Parting Shot: dash away, turn, shoot back.
  'bull-rush:a': you(7, 28) + arrow(13, 28, 25, 28) + arrow(28, 22, 43, 22, '2 4.5') + foe(41, 32),
  'bull-rush:b': foe(7, 30) + you(32, 14, 0) + arrow(14, 14, 28, 14) + path('M40 16c5 2 5 11 0 13H22') + head(21, 29, 180) + arrow(24, 40, 10, 40, '2 4.5'),
  // Wall Bank: a shot off the wall into a foe. Edge Bounce: a shot into the pack's outer foe bounces in.
  'ricochet-rounds:a': wall(5, 8, 43, 8) + path('M6 40L20 11') + arrow(20, 11, 36, 33, '') + foe(38, 36),
  'ricochet-rounds:b': arrow(3, 8, 17, 13) + foe(22, 16, 3.6) + path('M26 18c9 1 11 7 8 12') + head(34, 30, 110) + foe(36, 36, 3) + foe(26, 38, 3) + foe(40, 22, 3),
  // Center Pull: the pack converges on a point. Lane Pull: the file is dragged along its lane.
  'implosion-grenade:a': foe(9, 9) + foe(39, 9) + foe(9, 39) + foe(39, 39) + arrow(14, 14, 20, 20) + arrow(34, 14, 28, 20) + arrow(14, 34, 20, 28) + arrow(34, 34, 28, 28) + burst(24, 24, 3, 6, 4, 45),
  'implosion-grenade:b': foe(24, 6) + foe(24, 17) + arrow(24, 22, 24, 31) + path('M30 6v11M18 6v11') + burst(24, 38, 3.4, 7.4, 8),
  // Focus Break: shots stack on one chilled foe. Body Break: you pass through it.
  'shattershot:a': crystal(33, 24, 1.3) + path('M4 20h8M4 28h8M12 24h8', '') + arrow(4, 24, 18, 24),
  'shattershot:b': crystal(24, 24, 1.3) + you(6, 38, -35) + arrow(12, 34, 40, 10, '') + burst(24, 24, 11, 14, 6, 15),
  // Broad Fan: rays spread from the edge foe through its neighbors. Long Needle: one line through the file.
  'ice-lance:a': foe(8, 24) + path('M14 24L42 10M14 24L44 24M14 24L42 38') + foe(32, 17, 2.6) + foe(35, 24, 2.6) + foe(32, 31, 2.6),
  'ice-lance:b': foe(8, 24) + arrow(4, 24, 44, 24) + foe(20, 24, 3) + foe(31, 24, 3) + foe(41, 24, 3) + path('M4 17l8 0M4 31l8 0'),
  // Rear Guard: frost left behind, between you and the pursuer. Forward Camp: frost beyond the gate where you land.
  'glacial-wake:a': foe(7, 24) + crystal(21, 24, 1) + you(38, 24) + arrow(26, 24, 44, 24),
  'glacial-wake:b': gate(14, 8, 40) + arrow(5, 24, 21, 24) + crystal(34, 24, 1.1) + you(26, 24),
  // Slow Burn: a tough burning carrier stays alive beside fresh foes. Torch Pass: its kill passes the flame on.
  'scavenger:a': flame(14, 12, 1) + foe(14, 29, 7) + foe(36, 15, 2.8) + foe(38, 33, 2.8) + path('M23 29h9', '2 3'),
  'scavenger:b': gone(11, 24, 4) + flame(11, 12, .9) + arrow(17, 24, 28, 16) + arrow(17, 26, 28, 34) + flame(34, 13, .9) + flame(34, 38, .9),
  // Contact Burn: dash through the burning foe. Distant Spark: back away and shoot it.
  'combustion:a': flame(24, 27, 1.2) + arrow(3, 24, 45, 24) + burst(24, 24, 10, 14, 8, 22),
  'combustion:b': you(7, 38, 0) + arrow(13, 38, 4, 38) + arrow(10, 30, 30, 22, '2 4.5') + flame(36, 22, 1.2) + foe(36, 26, 5),
  // Short Fuse: the lead foe dies before its followers arrive. Dash Fuse: you pass its body.
  'volatile-remains:a': gone(34, 24, 4) + burst(34, 24, 7, 10, 8) + foe(8, 24, 3) + foe(16, 18, 3) + foe(16, 30, 3) + path('M21 24h5', '2 3'),
  'volatile-remains:b': gone(22, 30, 4) + burst(22, 30, 6.5, 9.5, 8) + you(6, 12) + arrow(12, 12, 40, 12) + path('M22 14v8', '2 3'),
  // Through Spray: fragments continue behind the victim. Side Spray: fragments leave to both sides.
  'fragmentation:a': foe(8, 24) + gone(18, 24, 3) + path('M24 24L44 24M24 24L44 17M24 24L44 31'),
  'fragmentation:b': foe(8, 24) + gone(24, 24, 3) + path('M24 24L36 6M24 24L36 42M24 24L44 14M24 24L44 34') + arrow(4, 24, 16, 24),
  // Shot Relay: the orb between foes is shot. Dash Relay: it is crossed on the dash.
  'ball-lightning:a': foe(8, 24) + foe(40, 24) + orb(24, 24) + arrow(2, 38, 44, 38, '2 4.5'),
  'ball-lightning:b': orb(24, 14) + you(6, 36) + arrow(12, 36, 42, 36) + path('M24 24v9', '2 3'),
  // Bait Mine: a pursuer crosses the mine you left. Gate Mine: the mine waits where you land.
  'aftershock:a': mine(10, 24) + you(26, 24) + arrow(32, 24, 44, 24) + foe(8, 38, 3) + arrow(12, 36, 17, 29),
  'aftershock:b': gate(12, 10, 38) + arrow(4, 24, 24, 24) + mine(35, 24) + burst(35, 24, 7, 10, 6, 30),
  // Double Tap: two guns hit the same foe. Split Pair: the second gun hits its neighbor.
  'crossfire:a': foe(36, 24, 5) + arrow(6, 14, 28, 21) + arrow(6, 34, 28, 27) + path('M4 24h6'),
  'crossfire:b': foe(34, 14, 3.6) + foe(34, 34, 3.6) + arrow(4, 24, 26, 15) + arrow(4, 24, 26, 33, '2 4.5'),
  // Breach Entry: dash in, finish the foe, armor comes back. Field Salvage: kill from range, then walk to the body.
  'breach-harvest:a': you(6, 24) + arrow(12, 24, 26, 24) + gone(32, 24, 4) + plate(40, 36),
  'breach-harvest:b': you(6, 38) + arrow(10, 36, 40, 14, '2 4.5') + gone(41, 11, 3) + path('M12 38h24') + plate(40, 38),
  // Double Draw: one dash through two foes. Return Tap: through one, then shoot it.
  'phase-drain:a': you(5, 24) + arrow(10, 24, 44, 24) + foe(20, 24) + foe(33, 24) + plate(26, 12),
  'phase-drain:b': you(5, 16) + arrow(10, 16, 28, 16) + foe(20, 16) + arrow(32, 18, 24, 34, '2 4.5') + plate(34, 38),
  // Riposte: step out of a swing, then shoot the attacker. Quickstep: strafe and shoot during the windup.
  'adrenaline-surge:a': foe(34, 24, 4) + path('M28 11c-9 1-14 7-14 13') + arrow(14, 24, 14, 40) + arrow(8, 40, 28, 28, '2 4.5'),
  'adrenaline-surge:b': foe(36, 14, 4) + burst(36, 14, 6.5, 9, 6, 15) + you(10, 24, -90) + arrow(10, 28, 10, 44) + arrow(16, 24, 28, 17, '2 4.5'),
  // Front Vent: a vent opens toward the pack. Shock Carrier: the shot carries the pulse into it.
  'shock-absorber:a': you(7, 24) + path('M14 24h4M20 14c6 2 6 18 0 20M26 8c10 3 10 29 0 32') + foe(40, 17, 2.8) + foe(40, 31, 2.8),
  'shock-absorber:b': you(6, 24) + arrow(12, 24, 28, 24, '2 4.5') + burst(33, 24, 4, 8, 8) + foe(41, 12, 2.8) + foe(41, 36, 2.8),
  // Carry Through: finish the front foe of a marked line, the round carries on. Cross Bore: hit, strafe, hit again.
  'piercing-rounds:a': foe(14, 24) + foe(26, 24) + foe(38, 24) + arrow(2, 24, 44, 24) + path('M14 14v-4M26 14v-4M38 14v-4', ''),
  'piercing-rounds:b': foe(34, 14, 4) + arrow(4, 14, 28, 14) + arrow(10, 22, 10, 36) + arrow(14, 38, 30, 20, '2 4.5'),
};

export function formComparison(id: HandlingId): string {
  const side = (form:'a'|'b', x:number) => `<g transform="translate(${x} 3) scale(1.625)" stroke-width="${W}">${GLYPHS[`${id}:${form}`]}</g>`;
  return side('a',12) + '<path opacity=".28" d="M100 12V72"/>' + side('b',110);
}

/** The pictogram for one form, or undefined for a card with no drawing (a Module level or Keep Original). */
export function formGlyph(id: HandlingId, form: string): string | undefined {
  const glyph = GLYPHS[`${id}:${form}` as Key];
  return glyph ? `<svg class="fg" viewBox="0 0 48 48" width="48" height="48" fill="none" stroke="currentColor" stroke-width="${W}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${glyph}</svg>` : undefined;
}
