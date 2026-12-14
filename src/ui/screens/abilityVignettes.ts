import type {AugmentId} from '../../game/abilities/augmentCatalog';
import type {AbilityDefinition, AbilityId, RigId} from '../../game/abilities/contract';
import type {HandlingId} from '../../game/roguelike/handlingVariants';
import {formComparison} from '../formGlyphs';
import {escapeHtml} from './initialTemplates';

/* ------------------------------------------------------------------------- *
 * Deep-Space Tactical Blueprint vocabulary (viewBox 0 0 200 84).
 * Every glyph faces +x in local space; scenes rotate them toward the action.
 * Presentation attributes are fallbacks only: stylesheet classes win.
 * ------------------------------------------------------------------------- */

const ICE = '#cdefff';
const FLAME = '#ff8a3d';
const FLAME_CORE = '#ffd47e';
const TOXIN = '#a6e86c';
const HEALTH = '#8fe3a6';
const ARMOR = '#9ccbe6';

/** A plan view of the suit, facing right. Steel plate, ivory shoulder guards, dark pack and teal visor. */
const marine = (x = 38, y = 42, angle = 0, ghost = false) => `<g class="vignette-marine${ghost?' vignette-ghost':''}" transform="translate(${x} ${y}) rotate(${angle})" stroke="#07141c" stroke-width=".85">
  <path fill="#394959" stroke="#93adbe" d="M-10-5H0L8-2V5L-10 5Z"/><path stroke="#ffac59" d="M-8-3V3"/>
  <path fill="#f3f5e9" d="M-7-8-4-10H1L4-6 2-4H-6ZM-7 8-4 10H1L4 6 2 4H-6Z"/>
  <path fill="#ebf6f7" d="M2-6 8-5 10 0H7L5-2H2ZM2 6 8 5 9 2H5L2 3Z"/>
  <path fill="#bacad0" d="M3-1H15V2H3Z"/>
  <path fill="#354758" stroke="#d7effa" d="M-3-4H2L5-2V2L2 4H-3L-5 2V-2Z"/>
  <path fill="#7ff2fc" stroke="none" d="M1-3 4-2V2L1 3Z"/><path stroke="#ffa669" stroke-width="1.25" d="M-4-8H0"/>
</g>`;

/** Crawler pincers and swept hind legs keep their heading at a glance. */
const enemy = (x: number, y: number, face = 180) => `<g transform="translate(${x} ${y}) rotate(${face})" stroke="none" fill="#ff8568">
  <path d="M-6-2-9-5-10-2-10-7-4-5-1-2-3-7-7-9-1-9 2-4 5-7 10-6 7-5 5-1H-5Z"/>
  <path d="M-6 2-9 5-10 2-10 7-4 5-1 2-3 7-7 9-1 9 2 4 5 7 10 6 7 5 5 1H-5Z"/>
  <path fill="#ac4240" stroke="#32151c" stroke-width=".7" d="M-8 0-5-4 2-4 6-2 6 2 2 4-5 4Z"/>
  <path fill="#ffb38c" d="M-6 0-3-3H0L-2 0 0 3H-3ZM1-3 5-2 9-3 6 0 9 3 5 2 1 3 3 0Z"/>
</g>`;
const enemies = (...points: ([number, number] | [number, number, number])[]) => points.map(([x, y, face]) => enemy(x, y, face)).join('');
/** A defeated hostile: dimmed glyph with a strike mark. */
const fallen = (x: number, y: number) => `<g class="vignette-ghost">${enemy(x, y)}</g><path class="vignette-hostile" stroke="#ff6f57" stroke-width="1.4" d="M${x-5} ${y-5}l10 10m0-10-10 10"/>`;

/** Faceted ice casing drawn over a hostile. */
const frozen = (x: number, y: number, r = 8.5) => {
  const h = r * .58;
  return `<path class="vignette-freeze" stroke="${ICE}" stroke-width="1.2" fill="rgba(84,203,255,.45)" d="M${x} ${y-r}L${x+r*.86} ${y-h*.86}V${y+h*.86}L${x} ${y+r}L${x-r*.86} ${y+h*.86}V${y-h*.86}Z"/><path class="vignette-freeze" stroke="${ICE}" stroke-width=".6" opacity=".7" d="M${x} ${y-r}V${y-2}M${x+r*.86} ${y+h*.86}L${x+2} ${y+1}M${x-r*.86} ${y+h*.86}L${x-2} ${y+1}"/>`;
};
/** Small loose ice shard (fragment or chill marker). */
const shard = (x: number, y: number, s = 2.4) => `<path class="vignette-freeze" stroke="${ICE}" stroke-width=".8" fill="rgba(205,239,255,.5)" d="M${x} ${y-s*1.4}L${x+s*.7} ${y}L${x} ${y+s*1.4}L${x-s*.7} ${y}Z"/>`;
/** Chill stack pips under a target. */
const chillPips = (x: number, y: number, n: number, of = 3) => Array.from({length: of}, (_, i) => `<rect class="vignette-freeze" x="${x - of*2.6 + i*5.2}" y="${y}" width="3.8" height="2.4" rx=".6" stroke="${ICE}" stroke-width=".6" fill="${i < n ? ICE : 'none'}"/>`).join('');

/** Dual-tone flame tongue anchored at its base. */
const flame = (x: number, y: number, s = 1) => `<g class="vignette-flame" transform="translate(${x} ${y}) scale(${s})" stroke="none"><path fill="${FLAME}" d="M0 6.5C-4.6 5.6-6 1.6-3.6-3.2L-2.2-.6C-1.6-4.2.2-6.8 1.4-9.4 2.4-5.6 6.2-2.6 5.2 2.2 4.6 5 2.6 6.5 0 6.5Z"/><path class="vignette-flame-core" fill="${FLAME_CORE}" d="M.2 5.2C-1.8 4.8-2.4 2.6-1.2.2L-.2 1.6C.2-.6 1-2 1.6-3.4 2.6-1.4 3.6.6 3 2.8 2.6 4.4 1.6 5.2.2 5.2Z"/></g>`;
/** Toxin droplet. */
const toxin = (x: number, y: number) => `<path class="vignette-toxin" stroke="none" fill="${TOXIN}" d="M${x} ${y-4.4}C${x+1.4} ${y-2} ${x+3} ${y-.4} ${x+3} ${y+1.4}A3 3 0 0 1 ${x-3} ${y+1.4}C${x-3} ${y-.4} ${x-1.4} ${y-2} ${x} ${y-4.4}Z"/>`;

/** Straight vector with a solid head; tail at (x, y), pointing along `angle`. */
const arrow = (x: number, y: number, angle = 0, length = 18) => `<g class="vignette-arrow" transform="translate(${x} ${y}) rotate(${angle})"><path d="M0 0H${length-4}"/><path fill="currentColor" stroke="none" d="M${length-5.6}-3.4 ${length} 0 ${length-5.6} 3.4Z"/></g>`;
/** Hostile vector (incoming fire, enemy threat). */
const hostileArrow = (x: number, y: number, angle = 180, length = 18) => `<g class="vignette-hostile" stroke="#ff6f57" transform="translate(${x} ${y}) rotate(${angle})"><path stroke-dasharray="3 2.4" d="M0 0H${length-4}"/><path fill="#ff6f57" stroke="none" d="M${length-5}-3 ${length} 0 ${length-5} 3Z"/></g>`;
/** Muzzle tracer with a hot head. */
const tracer = (x1: number, y1: number, x2: number, y2: number, width = 1.6) => `<path class="vignette-tracer" stroke-width="${width}" d="M${x1} ${y1}L${x2} ${y2}"/><circle fill="currentColor" stroke="none" cx="${x2}" cy="${y2}" r="${width*.9}"/>`;
/** Impact flash: an eight-point spark. */
const impact = (x: number, y: number, r = 6) => `<path class="vignette-impact" stroke-width="1.2" d="M${x-r} ${y}h${r*.55}m${r*.9} 0h${r*.55}M${x} ${y-r}v${r*.55}m0 ${r*.9}v${r*.55}M${x-r*.7} ${y-r*.7}l${r*.36} ${r*.36}m${r*.68} ${r*.68}l${r*.36} ${r*.36}M${x+r*.7} ${y-r*.7}l-${r*.36} ${r*.36}m-${r*.68} ${r*.68}l-${r*.36} ${r*.36}"/>`;
/** Radial burst ring. */
const burst = (x: number, y: number, r: number) => `<circle class="shape-fill" stroke-width=".8" stroke-opacity=".5" cx="${x}" cy="${y}" r="${r}"/><circle cx="${x}" cy="${y}" r="${r}" stroke-dasharray="2.4 2.6"/>${impact(x, y, r*.45)}`;
/** Jagged arc discharge between two points. */
const bolt = (x1: number, y1: number, x2: number, y2: number, jitter = 3.2) => {
  const dx = x2-x1, dy = y2-y1, len = Math.hypot(dx, dy) || 1, nx = -dy/len, ny = dx/len;
  const p = (t: number, o: number) => `${(x1+dx*t+nx*o).toFixed(1)} ${(y1+dy*t+ny*o).toFixed(1)}`;
  return `<path class="vignette-arc" stroke-width="1.9" d="M${x1} ${y1}L${p(.28, jitter)}L${p(.45, -jitter*.8)}L${p(.7, jitter*.9)}L${x2} ${y2}"/>`;
};
/** Tesla pylon: diamond capacitor on a tripod. */
const pylonAt = (x: number, y: number) => `<g class="vignette-pylon" transform="translate(${x} ${y})"><path fill="currentColor" fill-opacity=".35" stroke="none" d="M0-11 6.6-2 0 7-6.6-2Z"/><path d="M0-11 6.6-2 0 7-6.6-2ZM-6.6-2H6.6M0 7V14M-6 16 0 13 6 16"/><circle cx="0" cy="-2" r="1.6" fill="currentColor" stroke="none"/></g>`;
/** Faceted ice-wall block, left edge at x, centred on y. */
const iceWall = (x: number, y: number, w = 48) => `<path class="shape-fill" stroke-width=".8" stroke-opacity=".5" d="M${x} ${y+5}L${x+6} ${y-6}L${x+w*.3} ${y-2}L${x+w*.45} ${y-8}L${x+w*.68} ${y-3}L${x+w*.82} ${y-7}L${x+w} ${y+1}V${y+7}H${x}Z"/><path stroke-width="1.1" d="M${x} ${y+5}L${x+6} ${y-6}L${x+w*.3} ${y-2}L${x+w*.45} ${y-8}L${x+w*.68} ${y-3}L${x+w*.82} ${y-7}L${x+w} ${y+1}V${y+7}H${x}ZM${x+6} ${y-6}L${x+w*.22} ${y+7}M${x+w*.45} ${y-8}L${x+w*.5} ${y+7}M${x+w*.82} ${y-7}L${x+w*.76} ${y+7}"/>`;
/** Hard cover line: a plated barricade segment. */
const wall = (x1: number, y1: number, x2: number, y2: number, ghost = false) => `<path class="vignette-wall${ghost ? ' vignette-ghost' : ''}" d="M${x1} ${y1}L${x2} ${y2}"/>`;
/** Small medical cross (health). */
const medCross = (x: number, y: number, s = 1) => `<path class="vignette-health" fill="${HEALTH}" stroke="#06121a" stroke-width=".6" transform="translate(${x} ${y}) scale(${s})" d="M-1.8-5.4H1.8V-1.8H5.4V1.8H1.8V5.4H-1.8V1.8H-5.4V-1.8H-1.8Z"/>`;
/** Armour plate (shield chevron). */
const armorPlate = (x: number, y: number, s = 1) => `<g class="vignette-armor" transform="translate(${x} ${y}) scale(${s})"><path fill="rgba(156,203,230,.22)" stroke="${ARMOR}" stroke-width="1.1" d="M0-7 6-4.6V.6C6 4 3.4 6.2 0 7.4-3.4 6.2-6 4-6 .6V-4.6Z"/><path fill="none" stroke="${ARMOR}" stroke-width=".8" d="M-3-1.4 0 1.4 3-1.4"/></g>`;
/** Magazine with stacked rounds; `spent` rounds draw hollow. */
const magazine = (x: number, y: number, rounds = 4, spent = 0, hot = -1) => `<g class="vignette-magazine" transform="translate(${x} ${y})"><path d="M-5-12H5V12H-5Z"/>${Array.from({length: rounds}, (_, i) => `<rect x="-3.2" y="${-10 + i*5.4}" width="6.4" height="3.6" rx="1" stroke-width=".7" fill="${i === hot ? FLAME_CORE : i < spent ? 'none' : 'currentColor'}" stroke="${i === hot ? FLAME : 'currentColor'}"/>`).join('')}</g>`;
/** Circular reload/cycle arrow. */
const cycle = (x: number, y: number, r = 7) => `<g class="vignette-cycle" transform="translate(${x} ${y})"><path d="M${r} 0A${r} ${r} 0 1 1 ${r*.5} ${-r*.87}"/><path fill="currentColor" stroke="none" d="M${r*.5-3.4} ${-r*.87-3}L${r*.5+2} ${-r*.87}L${r*.5-2} ${-r*.87+3.6}Z"/></g>`;
/** Hit counter: n cells, the `mark`-th one emphasised. */
const counter = (x: number, y: number, n: number, mark = n) => Array.from({length: n}, (_, i) => `<rect x="${x + i*8}" y="${y}" width="6" height="6" rx="1.4" stroke-width=".9" ${i+1 === mark ? 'fill="currentColor"' : i+1 < mark ? 'fill="color-mix(in srgb, currentColor 30%, transparent)"' : ''}/>`).join('');
/** Cooldown dial with a lit sector. */
const dial = (x: number, y: number, r: number, fraction: number) => {
  const a = -Math.PI/2 + fraction*Math.PI*2;
  const ex = (x + Math.cos(a)*r).toFixed(1), ey = (y + Math.sin(a)*r).toFixed(1);
  return `<circle cx="${x}" cy="${y}" r="${r}"/><path class="shape-fill" stroke-width=".8" stroke-opacity=".5" d="M${x} ${y}V${y-r}A${r} ${r} 0 ${fraction > .5 ? 1 : 0} 1 ${ex} ${ey}Z"/><path d="M${x} ${y}V${y-r+2}"/>`;
};
/** Small grenade. */
const grenadeAt = (x: number, y: number) => `<g transform="translate(${x} ${y})"><circle class="shape-fill" stroke-width=".8" stroke-opacity=".5" r="5"/><circle r="5"/><path d="M-2-5V-7.4H2.6V-4.6M2.6-7.4 5.4-6M-5 0H5"/></g>`;
/** Weapon silhouette (side profile) for swap and crossfire stories. */
const rifle = (x: number, y: number) => `<path class="vignette-weapon" stroke-width="1.2" transform="translate(${x} ${y})" d="M-10-2H8V1H-2L-4 5H-7L-6 1H-10ZM8-1H13"/>`;
const shotgun = (x: number, y: number) => `<path class="vignette-weapon" stroke-width="1.2" transform="translate(${x} ${y})" d="M-11-2.4H9V.6H-1L-4 5H-7L-6 .6H-11ZM9-2.4H14M9 .6H14"/>`;
/** Health bar over a hostile. */
const healthBar = (x: number, y: number, fraction: number) => `<rect x="${x-8}" y="${y}" width="16" height="3" rx="1" stroke-width=".7"/><rect x="${x-8}" y="${y}" width="${(16*fraction).toFixed(1)}" height="3" rx="1" fill="#ff6f57" stroke="none"/>`;
const label = (x: number, y: number, text: string, anchor = 'middle') => `<text class="vignette-label" x="${x}" y="${y}" text-anchor="${anchor}" font-size="8.5" font-weight="600" fill="currentColor" stroke="none">${escapeHtml(text)}</text>`;
/** Numbered chain marker. */
const chainNo = (x: number, y: number, n: number) => `<g transform="translate(${x} ${y})"><circle class="vignette-badge-bg" r="5.8" fill="#0a1a24" stroke-width=".8"/><text class="vignette-badge" x="0" y="3.15" text-anchor="middle" fill="currentColor" stroke="none">${n}</text></g>`;

type Vignette = {label: string; drawing: string};

function renderVignette(scene: Vignette, data = ''): string {
  // Callers may pass an extra class; fold it into the root class list instead of duplicating the attribute.
  const extra = /class="([^"]*)"/.exec(data);
  const attributes = extra ? data.replace(extra[0], '').trim() : data;
  const classes = `ability-shape ability-vignette${extra ? ` ${extra[1]}` : ''}`;
  return `<svg class="${classes}" ${attributes} viewBox="0 0 200 84" role="img" aria-label="${escapeHtml(scene.label)}"><g fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">${scene.drawing}</g></svg>`;
}

/* ------------------------------------------------------------------------- *
 * Ability scenes
 * ------------------------------------------------------------------------- */

/** Casts, trajectories and terminal impacts share one plan projection.
 * A dashed track is operator movement. A solid vector moves a target. */
const travel = (x:number,y:number,end:number) => `<path stroke-dasharray="4 3" stroke-width="1.5" d="M${x} ${y}H${end}"/><path fill="currentColor" stroke="none" d="M${end-5} ${y-4}l8 4-8 4z"/>`;
const radius = (x:number,y:number,r:number) => `<circle class="shape-fill" cx="${x}" cy="${y}" r="${r}" stroke-width="1.1"/><circle cx="${x}" cy="${y}" r="${r-3}" stroke-opacity=".4" stroke-width=".6"/>`;
const shock = (x:number,y:number,r:number) => `<g class="vignette-shock" transform="translate(${x} ${y}) scale(${r/15})" stroke="none">
  <path fill="currentColor" d="M0-15 3-6 12-10 6-2 16 1 6 4 10 13 1 7-5 15-6 5-15 6-8-1-14-10-4-6Z"/>
  <path fill="#fff5c3" d="M-6-7 0-3 5-8 4-1 10 2 3 3 1 9-2 4-9 2-4-1Z"/></g>`;
const chilled = (x:number,y:number,face=180,stacks=1) => enemy(x,y,face) + chillPips(x,y+10,stacks);
const iced = (x:number,y:number,face=180) => enemy(x,y,face) + frozen(x,y,11);
const burning = (x:number,y:number) => enemy(x,y) + flame(x,y-11,.85);
const novaScene = radius(100,42,34) + `<g opacity=".85" stroke-width="1.25">${Array.from({length:6},(_,i)=>
  `<path transform="rotate(${i*60} 100 42)" d="M100 27V12m-4 5 4-5 4 5"/>`).join('')}</g>`
  + marine(100,42,-55) + iced(73,24,32) + iced(130,35,166) + iced(88,68,-60)
  + shard(121,13,2) + shard(57,30,2) + shard(139,53,2) + shard(150,33,1.3) + shard(68,62,1.4);
const slamScene = radius(88,42,24) + `<path stroke-width="1" d="M75 41 61 39 58 34 48 32M90 28 93 23 90 19 94 13M98 54 105 59 104 63 111 68"/>`
  + marine(88,42,-15) + enemies([63,23,36],[66,60,-38],[124,41]) + arrow(54,18,207,16) + arrow(57,65,154,16)
  + arrow(135,41,0,20) + wall(166,12,166,72) + shock(161,41,11);
const flashScene = `<path class="shape-fill" d="M45 42 133 8Q156 42 133 76Z"/><path stroke-width="1" opacity=".7" d="M72 32Q79 42 72 52M89 26Q102 42 89 58M95 24Q109 42 95 60"/>`
  + marine(30) + enemies([113,22,157],[113,62,203]) + arrow(123,19,-16,30) + arrow(123,65,16,30)
  + burning(80,42) + shock(134,42,14) + flame(139,32,.8);
const slamCore = (cx: number) => `<circle class="shape-fill" stroke-width=".8" stroke-opacity=".5" cx="${cx}" cy="42" r="24"/><circle cx="${cx}" cy="42" r="24" stroke-width="1.1"/><path stroke-width="1" d="M${cx+7} 42h7l3-3M${cx-7} 42h-6l-3 3M${cx} 35v-6l-3-3M${cx} 49v6l3 3"/>`;
const bulwarkWall = (x: number, ghost = false) => `${wall(x, 14, x, 70, ghost)}<path class="vignette-plating${ghost ? ' vignette-ghost' : ''}" stroke-width=".8" d="M${x-5} 22h10M${x-5} 36h10M${x-5} 48h10M${x-5} 62h10"/>`;
const pool = (cx: number, cy: number, rx: number, ry: number) => `<ellipse class="shape-fill" stroke-width=".8" stroke-opacity=".5" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/><ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" stroke-dasharray="3 2.6" stroke-width="1"/>`;
const chain4 = `${bolt(36,48,62,30)}${bolt(70,30,96,52)}${bolt(108,52,134,28)}${bolt(146,28,168,50)}`;
const overloadTargets = enemies([66,28],[102,54],[140,26],[172,52]);
const overloadNumbers = `${chainNo(66,15,1)}${chainNo(102,70,2)}${chainNo(140,13,3)}${chainNo(172,69,4)}`;

const scenes: Readonly<Record<AbilityId, Vignette>> = {
  evade: {label: 'Dash clear of danger', drawing:
    `<path class="shape-fill" stroke-width=".8" stroke-opacity=".5" d="M38 35H118L124 42 118 49H38Z"/><path stroke-width=".9" stroke-dasharray="6 4" d="M44 38H108M50 46H112"/>${marine(34,42,0,true)}${marine(130)}${arrow(146,42,0,18)}`},
  ram: {label: 'Dash through the swarm; shove enemies sideways', drawing:
    `<path class="shape-fill" stroke-width=".8" stroke-opacity=".5" d="M38 35H118L124 42 118 49H38Z"/><path stroke-width=".9" stroke-dasharray="6 4" d="M44 38H108M50 46H112"/>${marine(34,42,0,true)}${enemies([84,25,-90],[94,59,90])}${arrow(84,19,-90,11)}${arrow(94,65,90,11)}${marine(130)}${arrow(146,42,0,18)}`},
  'seismic-slam': {label: 'Launch nearby enemies outward into walls', drawing: slamScene},
  bulwark: {label: 'Block the swarm and hostile shots; fire through the barricade', drawing:
    `${marine(40)}${bulwarkWall(92)}${enemies([142,24],[150,58])}${hostileArrow(132,24,180,34)}${hostileArrow(140,58,180,42)}${impact(98,24,4)}${impact(98,58,4)}${arrow(56,42,0,76)}`},
  railbreaker: {label: 'Pierce the line; hurl targets sideways into walls', drawing:
    `${wall(70,10,154,10)}${wall(108,74,180,74)}<path stroke-width="5" stroke-opacity=".3" d="M46 42H176"/><path stroke-width="1.8" d="M46 42H172"/>${arrow(168,42,0,14)}${marine(32)}${enemies([88,40],[124,44],[158,42])}${arrow(88,33,-90,15)}${arrow(124,51,90,15)}${arrow(158,35,-90,17)}`},
  'frost-trail': {label: 'Dash away; leave a frost lane that chills pursuers', drawing:
    `<path class="shape-fill" stroke-width=".8" stroke-opacity=".5" d="M36 33H132V51H36Z"/><path stroke-width=".8" stroke-dasharray="3 5" d="M42 42H126"/>${shard(50,37)}${shard(78,47)}${shard(112,37)}${marine(34,42,0,true)}${chilled(64,36,0)}${chilled(98,50,0)}${marine(140)}${arrow(154,42,0,18)}`},
  'cryo-nova': {label: 'Freeze nearby enemies for longer if chilled', drawing: novaScene},
  glacier: {label: 'Place an ice wall; its fragments chill enemies when it breaks', drawing:
    `${marine(39)}<path stroke-width="1" d="M56 42H86M81 38 86 42 81 46"/><g transform="translate(99 14) rotate(90)">${iceWall(0,0,56)}</g>
    <path stroke-width=".9" d="M111 37 143 24M112 44 156 50M111 49 130 63"/>${shard(129,30)}${shard(141,48)}${shard(127,61)}${chilled(154,21,160)}${chilled(167,52,194)}`},
  'whiteout': {label: 'Carry a moving blizzard and shatter frozen enemies', drawing: radius(105,42,34) + marine(42,42,0,true) + travel(60,42,85) + marine(105) + iced(88,23,30) + shock(132,53,11) + shard(144,44) + shard(145,60) + shard(129,68)},
  afterburn: {label: 'Dash forward; ignite enemies in the burning exhaust lane', drawing:
    `<path class="shape-fill" stroke-width=".8" stroke-opacity=".5" d="M36 34H132V50H36Z"/>${flame(50,43,.8)}${flame(74,43,.9)}${flame(100,43)}${marine(34,42,0,true)}${enemies([62,27],[102,59])}${flame(62,17,.7)}${flame(102,49,.7)}${marine(140)}${arrow(154,42,0,18)}`},
  'flashfire': {label: 'Shove enemies in a cone and detonate burning targets', drawing: flashScene},
  'napalm-charge': {label: 'Lob a canister; deny ground with a lasting fire pool', drawing:
    `${marine(34,56,-30)}<path stroke-width="1.1" stroke-dasharray="3 3" d="M48 49Q82-4 118 36"/><path fill="currentColor" stroke="none" d="M112 31 120 38 110 39Z"/><rect x="77" y="17" width="7" height="5" rx="1.4" transform="rotate(-20 80 19)"/>${pool(136,52,34,18)}${enemies([120,50],[154,58])}${flame(130,48,.85)}${flame(148,52,.85)}${flame(138,60,.7)}`},
  meltdown: {label: 'Carry a fire aura; ignite shots and burst enemies on kills', drawing:
    `<circle class="shape-fill" stroke-width=".8" stroke-opacity=".5" cx="88" cy="42" r="26"/><circle cx="88" cy="42" r="26" stroke-dasharray="3 3"/>${flame(70,28,.75)}${flame(70,60,.75)}${flame(108,62,.75)}${marine(88)}${enemies([110,28])}${flame(110,18,.65)}${tracer(104,43,146,43)}${enemies([158,43])}${burst(158,43,11)}`},
  'static-step': {label: 'Dash, then discharge into nearby enemies on arrival', drawing:
    `<path stroke-width=".9" stroke-dasharray="4 4" d="M36 42H104"/>${marine(30,42,0,true)}<circle cx="114" cy="42" r="11" stroke-dasharray="2 3" stroke-width=".9"/>${marine(114)}${enemies([150,22],[160,44],[146,64])}${bolt(122,36,144,24)}${bolt(124,42,152,44)}${bolt(122,48,140,62)}`},
  overload: {label: 'Chain hops between enemies, briefly stunning each target', drawing:
    `${marine(28,48,-30)}${overloadTargets}${chain4}${overloadNumbers}`},
  'tesla-pylon': {label: 'Deploy a pylon; arcs strike nearby enemies and a live link guards your lane', drawing:
    `${marine(36,56,-14)}<path stroke-width=".9" stroke-dasharray="2 3" d="M50 52 120 38"/>${bolt(54,51,118,39,2.4)}${enemies([84,46,-100])}${impact(84,46,7)}${pylonAt(128,38)}${enemies([162,20],[166,58])}${bolt(134,34,156,22)}${bolt(134,42,158,56)}`},
  overclock: {label: 'Time dilation slows enemies and projectiles; your fire stays fast', drawing:
    `${marine(44)}${tracer(60,38,88,38,1.4)}${tracer(60,46,92,46,1.4)}<circle cx="110" cy="42" r="20"/><path stroke-width=".9" d="M110 24v3M110 57v3M92 42h3M125 42h3"/><path stroke-width="1.6" d="M110 29V42L119 48"/>${enemies([158,26],[164,60])}<g class="vignette-ghost">${enemies([168,26],[174,60])}</g>${hostileArrow(150,30,200,12)}<path stroke-width=".8" stroke-dasharray="1 3" d="M176 26h8M182 60h8"/>`},
};

/** Authored tactical stories share one instrument well, marine silhouette and enemy scale. */
export function abilityVignette(ability: AbilityDefinition): string {
  return renderVignette(scenes[ability.id], `data-ability="${ability.id}" data-shape="${ability.shape.kind}"`);
}

/* ------------------------------------------------------------------------- *
 * Transformative augments
 * ------------------------------------------------------------------------- */

type Transformation = {target: string; lost?: string; before: Vignette; after: Vignette};

const frozenKill = `${marine(30)}${tracer(46,43,78,42,1.4)}${fallen(88,42)}${frozen(88,42,9)}`;
const shardTargets = enemies([132,20],[156,42],[132,64]);
const fireZone = `<circle class="shape-fill" stroke-width=".8" stroke-opacity=".5" cx="64" cy="42" r="25"/><circle cx="64" cy="42" r="25" stroke-dasharray="3 3"/>${enemies([66,44])}${flame(66,34,.75)}${flame(50,52,.6)}${flame(78,58,.6)}${enemies([126,24],[140,58])}`;
const pylonPair = `${pylonAt(90,38)}${enemies([128,22])}${bolt(96,33,120,24)}`;
const pylonLink = `${bolt(96,42,138,50,2.4)}${marine(150,52,180)}`;
const iceAttack = `${marine(46)}${enemies([156,34],[156,50])}`;

const transformations: Partial<Record<AugmentId, Transformation>> = {
  'siege-plow': {
    target: 'Bulwark',
    lost: 'Stationary cover.',
    before: scenes.bulwark,
    after: {
      label: 'Bulwark moves forward from its original position and launches enemies in its path',
      drawing: `${marine(40)}${bulwarkWall(88,true)}${arrow(96,42,0,22)}${bulwarkWall(124)}${enemies([136,24],[140,58])}${arrow(146,24,0,18)}${arrow(150,58,0,18)}<path stroke-width=".8" stroke-dasharray="2 3" d="M92 14h30M92 70h30"/>`,
    },
  },
  'fault-line': {
    target: 'Seismic Slam',
    before: scenes['seismic-slam'],
    after: {
      label: 'Slam still launches nearby enemies; a fissure along aim repeatedly staggers enemies in the lane',
      drawing: `<path class="shape-fill" stroke-width=".8" stroke-opacity=".5" d="M68 34H176V50H68Z"/><path stroke-width="1.4" d="M70 42l12 2 8-5 12 6 10-4 12 3 12-4 14 3 10-2 10 1"/>${slamCore(62)}${marine(62,42,0)}${enemies([46,22,30],[54,64,-30])}${arrow(40,18,215,11)}${arrow(48,68,145,10)}${enemies([124,42],[156,44])}<path stroke-width="1" d="M118 33l3-4 3 3 3-4M150 35l3-4 3 3 3-4"/>${wall(182,14,182,70)}`,
    },
  },
  'shard-harvest': {
    target: 'Frozen kills',
    before: {label: 'A frozen enemy dies; the nearby enemies are untouched', drawing: frozenKill + shardTargets},
    after: {
      label: 'The frozen kill fires shards that damage and chill the three nearest visible enemies',
      drawing: `${frozenKill}${shardTargets}<path stroke-width="1" d="M97 38 122 24M98 42H144M97 46 122 60"/>${shard(112,30)}${shard(124,42)}${shard(112,54)}${chillPips(132,28,1)}${chillPips(156,50,1)}${chillPips(132,72,1)}`,
    },
  },
  'ice-road': {
    target: 'Glacier',
    lost: 'Projectile-blocking walls and manual shatter.',
    before: {
      label: 'The incoming volley stops at the wall, which the marine can shatter manually',
      drawing: `${iceAttack}${hostileArrow(146,34,180,40)}${hostileArrow(146,50,180,40)}<path class="shape-fill" stroke-width=".8" stroke-opacity=".5" d="M96 20l7 7-5 8 7 8-6 9 5 10H92V20Z"/><path stroke-width="1.1" d="M96 20l7 7-5 8 7 8-6 9 5 10H92V20Z"/>${impact(110,34,4)}${impact(110,50,4)}`,
    },
    after: {
      label: 'The marine moves faster along a traversable ice road that chills enemies standing on it',
      drawing: `<path class="shape-fill" stroke-width=".8" stroke-opacity=".5" d="M32 28H172V56H32Z"/><path stroke-width=".9" d="M32 28H172M32 56H172"/><path stroke-width=".8" stroke-dasharray="6 6" d="M38 42H168"/>${shard(120,32,2)}${shard(140,52,2)}${iceAttack}${hostileArrow(146,34,180,74)}${hostileArrow(146,50,180,74)}<path stroke-width="1.4" d="M66 37l5 5-5 5M74 37l5 5-5 5M82 37l5 5-5 5"/>`,
    },
  },
  'ember-relay': {
    target: 'Fire zones',
    before: {label: 'The fire zone ignites an enemy inside its edge', drawing: fireZone},
    after: {
      label: 'An enemy inside the fire zone relays a spark to the nearest visible non-burning enemy outside',
      drawing: `${fireZone}${bolt(72,40,118,26,2.6)}${flame(126,14,.7)}<circle cx="126" cy="24" r="9" stroke-dasharray="2 2.4" stroke-width=".9"/>`,
    },
  },
  'meltdown-core': {
    target: 'Meltdown',
    lost: 'The full 8-second aura and its sustained bonuses.',
    before: scenes.meltdown,
    after: {
      label: 'A short fuse follows the marine, then a larger burst damages and ignites nearby enemies',
      drawing: `<circle class="shape-fill" stroke-width=".8" stroke-opacity=".5" cx="92" cy="42" r="36"/><circle cx="92" cy="42" r="36" stroke-width="1.2"/><circle cx="92" cy="42" r="15" stroke-dasharray="3 3"/><path stroke-width="1.1" d="M92 2v6M92 76v6M52 42h6M126 42h6M64 14l4 4M120 14l-4 4M64 70l4-4M120 70l-4-4"/>${marine(92)}${enemies([118,26],[64,58,0])}${flame(118,16,.7)}${flame(64,48,.7)}${enemies([160,42])}${label(92,66,'2 s fuse')}`,
    },
  },
  'pilgrim-pylon': {
    target: 'Tesla Pylon',
    lost: 'A pylon that stays where you placed it.',
    before: {
      label: 'The pylon stays at its placement, arcs to a nearby enemy and links to the marine',
      drawing: `${pylonPair}${pylonLink}`,
    },
    after: {
      label: 'The pylon follows behind the marine while retaining its arc and live link',
      drawing: `<g class="vignette-ghost">${pylonAt(48,38)}</g>${arrow(58,40,0,20)}${pylonPair}${pylonLink}${arrow(162,52,0,18)}`,
    },
  },
  'live-wire': {
    target: 'Overload',
    lost: 'Chain jumps between targets, including the extra jumps from Forked Overload.',
    before: scenes.overload,
    after: {
      label: 'One enemy anchors a tether to the marine; enemies crossing the line take repeated damage and shock',
      drawing: `<path class="shape-fill" stroke-width=".8" stroke-opacity=".5" d="M40 44 172 48V56L40 52Z"/>${marine(28,48)}${bolt(42,48,164,52,2.2)}${enemies([66,30],[102,50],[140,26],[172,52])}<circle cx="172" cy="52" r="10" stroke-dasharray="2 3"/>${impact(102,50,8)}<path stroke-width="1" d="M98 38l3-4 3 3 3-4"/>`,
    },
  },
};

export function supplyTransformation(id: AugmentId, phase: 'before' | 'after', twin = false): string {
  const change = id === 'ice-road' && twin ? TWIN_ICE_ROAD : transformations[id];
  if (!change) return '';
  return `<span class="supply-transformation"><small>${phase === 'before' ? change.target : 'After'}</small>${renderVignette(change[phase])}</span>`;
}
/** Ice Road on a build that already holds Twin Glacier: two walls become two runways side by side. */
const TWIN_ICE_ROAD = {
  target: 'Twin Glacier',
  before: {
    label: 'The incoming volley stops at two parallel walls, which the marine can shatter manually',
    drawing: `${iceAttack}${hostileArrow(146,34,180,40)}${hostileArrow(146,50,180,40)}${[92,108].map(x=>`<path class="shape-fill" stroke-width=".8" stroke-opacity=".5" d="M${x+4} 20l7 7-5 8 7 8-6 9 5 10H${x}V20Z"/><path stroke-width="1.1" d="M${x+4} 20l7 7-5 8 7 8-6 9 5 10H${x}V20Z"/>`).join('')}${impact(126,34,4)}${impact(126,50,4)}`,
  },
  after: {
    label: 'The marine moves faster along two traversable ice roads, side by side, that chill enemies standing on them',
    drawing: `<path class="shape-fill" stroke-width=".8" stroke-opacity=".5" d="M32 18H172V36H32ZM32 48H172V66H32Z"/><path stroke-width=".9" d="M32 18H172M32 36H172M32 48H172M32 66H172"/><path stroke-width=".8" stroke-dasharray="6 6" d="M38 27H168M38 57H168"/>${shard(120,24,2)}${shard(140,60,2)}${iceAttack}${hostileArrow(146,34,180,74)}${hostileArrow(146,50,180,74)}<path stroke-width="1.4" d="M66 22l5 5-5 5M74 22l5 5-5 5M82 22l5 5-5 5"/>`,
  },
};

/* ------------------------------------------------------------------------- *
 * Boon schematics: one upgraded diagram per draft card
 * ------------------------------------------------------------------------- */

type Schematic = {drawing: string};

/** Rig-coloured dash wake for the rig-agnostic dash augments. */
function dashWake(rig: RigId, x1: number, x2: number, y: number): string {
  const lane = `<path class="shape-fill" stroke-width=".8" stroke-opacity=".5" d="M${x1} ${y-7}H${x2}V${y+7}H${x1}Z"/>`;
  switch (rig) {
    case 'cryo': return `${lane}${shard(x1+14,y-2)}${shard(x1+(x2-x1)/2,y+2)}${shard(x2-12,y-2)}`;
    case 'pyro': return `${lane}${flame(x1+14,y+1,.6)}${flame(x1+(x2-x1)/2,y+1,.7)}${flame(x2-12,y+1,.6)}`;
    case 'arc': return `<path stroke-width=".9" stroke-dasharray="4 4" d="M${x1} ${y}H${x2}"/>${bolt(x1+8,y-4,x2-6,y-4,2)}`;
    default: return `${lane}<path stroke-width=".9" stroke-dasharray="6 4" d="M${x1+6} ${y-3}H${x2-6}M${x1+10} ${y+3}H${x2-2}"/>`;
  }
}

const augmentSchematics: Partial<Record<AugmentId, (rig: RigId, charges: number) => Schematic>> = {
  afterquake: () => ({drawing:
    `${slamCore(92)}<circle cx="92" cy="42" r="32" stroke-dasharray="3 3" stroke-width="1.3"/><circle cx="92" cy="42" r="37" stroke-dasharray="1.4 4" stroke-width=".9"/>${label(134,76,'+0.45 s','start')}${marine(92,42,-90)}${enemies([66,27,30],[120,30,150],[74,60,-30],[124,58,150])}${arrow(130,30,-20,12)}${arrow(134,58,20,12)}${wall(170,14,170,70)}`}),
  'reinforced-bulwark': () => ({drawing:
    `${marine(36)}${bulwarkWall(88)}${tracer(50,42,144,42,2.4)}<circle cx="88" cy="42" r="20" stroke-dasharray="3 3" stroke-width="1"/><path class="vignette-impact" stroke-width="1.2" d="M88 22v6M88 56v6"/>${enemies([154,42],[118,22],[118,62])}${arrow(164,42,0,16)}${impact(112,26,6)}${impact(112,58,6)}`}),
  'spreading-nova': () => ({drawing:
    `<circle class="shape-fill" stroke-width=".8" stroke-opacity=".5" cx="100" cy="42" r="36"/><circle cx="100" cy="42" r="36" stroke-width="1.2"/><circle cx="100" cy="42" r="24" stroke-dasharray="3 3" stroke-width=".9"/>${arrow(146,42,180,14)}${arrow(54,42,0,14)}${arrow(100,10,90,10)}${arrow(100,74,-90,10)}${marine(100,42,-90)}${enemies([84,30,-30],[116,52,150])}${frozen(84,30)}${frozen(116,52)}`}),
  'twin-glacier': () => ({drawing:
    `${marine(34,42)}<path stroke-width=".9" stroke-dasharray="3 3" d="M50 42H120"/><circle cx="107" cy="42" r="2.2" fill="currentColor" stroke="none"/><path class="shape-fill" stroke-width=".8" stroke-opacity=".5" d="M86 16l6 6-4 9 6 10-5 10 5 11v6h-8V16ZM120 16l6 6-4 9 6 10-5 10 5 11v6h-8V16Z"/><path stroke-width="1.1" d="M86 16l6 6-4 9 6 10-5 10 5 11v6h-8V16ZM86 28l6-6M86 45l8-4M86 60l8-8M120 16l6 6-4 9 6 10-5 10 5 11v6h-8V16ZM120 28l6-6M120 45l8-4M120 60l8-8"/>${enemies([164,28],[170,56])}${hostileArrow(156,28,180,24)}${hostileArrow(162,56,180,30)}${impact(130,28,4)}${impact(130,56,4)}${label(107,77,'±1.25 m')}`}),
  'scorched-fan': () => ({drawing:
    `${marine(30)}<path class="shape-fill" stroke-width=".8" stroke-opacity=".5" d="M44 42 116 16Q132 42 116 68Z"/><path stroke-width="1" d="M44 42 116 16Q132 42 116 68Z"/>${enemies([84,34])}${flame(84,24,.7)}${pool(150,42,30,18)}${enemies([146,40],[164,50])}${flame(140,48,.8)}${flame(156,38,.8)}${flame(164,58,.65)}<path stroke-width=".8" stroke-dasharray="2 3" d="M44 42H120"/>`}),
  'napalm-triplet': () => ({drawing:
    `${marine(30,42)}<path stroke-width="1" stroke-dasharray="3 3" d="M44 38Q80 4 112 18M44 42Q86 26 128 42M44 46Q80 80 112 66"/>${pool(128,20,22,11)}${pool(144,42,22,11)}${pool(128,64,22,11)}${flame(124,20,.6)}${flame(144,42,.6)}${flame(128,64,.6)}${enemies([140,20],[158,42],[142,64])}`}),
  'forked-overload': () => ({drawing:
    `${marine(22,46,-20)}${enemies([68,42],[110,20],[118,64],[154,28],[158,56])}${bolt(30,44,62,42,2.2)}${bolt(74,38,104,22,2)}${bolt(74,46,112,62,2)}${bolt(116,22,148,28,2)}${bolt(124,62,152,56,2)}${arrow(104,24,155,16)}${arrow(112,60,-155,16)}<circle cx="68" cy="42" r="11" stroke-dasharray="2.4 2.4"/>${chainNo(68,18,1)}${chainNo(158,70,8)}`}),
  'twin-pylon': () => ({drawing:
    `${marine(34,56,-14)}${pylonAt(118,28)}${pylonAt(118,58)}<path stroke-width=".9" stroke-dasharray="2 3" d="M118 40V48"/>${bolt(48,52,110,30,2.2)}${bolt(48,56,110,58,2.2)}${enemies([156,20],[162,44],[154,68])}${bolt(124,24,148,20)}${bolt(124,30,154,42)}${bolt(124,56,146,66)}`}),
  'reserve-thruster': (rig,charges) => ({drawing:
    `${dashWake(rig,40,118,36)}${marine(34,36,0,true)}${marine(126,36)}${arrow(140,36,0,18)}
    <g transform="translate(${92-11*charges} 60)">
      ${Array.from({length:charges},(_,i)=>`<rect x="${22*i}" width="16" height="10" rx="2" fill="currentColor"/>`).join('')}
      <g transform="translate(${22*charges} 0)"><rect width="16" height="10" rx="2" stroke-dasharray="2.4 1.8" fill="currentColor" fill-opacity=".25"/><path stroke-width="1.5" d="M8 2v6M5 5h6"/></g>
    </g>`}),
  'tactical-salvage': () => ({drawing:
    `${marine(32)}${tracer(48,43,84,42,1.4)}${fallen(94,42)}${enemies([122,26])}${fallen(122,26)}<path stroke-width="1" stroke-dasharray="3 3" d="M102 46Q130 64 144 52M128 30Q144 32 148 38"/>${dial(160,46,16,.72)}${arrow(148,66,-30,10)}${label(160,74,'TACTICAL')}`}),
  'drive-dynamo': () => ({drawing:
    `${marine(32,34)}${tracer(48,35,84,30,1.4)}${tracer(48,35,86,44,1.4)}${enemies([94,28],[96,46])}${impact(94,28,5)}${impact(96,46,5)}<path stroke-width="1" stroke-dasharray="3 3" d="M104 36Q126 36 130 50"/><rect x="24" y="58" width="152" height="12" rx="3"/><rect x="26" y="60" width="78" height="8" rx="2" fill="currentColor" stroke="none"/><rect x="104" y="60" width="38" height="8" rx="2" fill="color-mix(in srgb, currentColor 40%, transparent)" stroke-dasharray="2 2" stroke-width=".8"/>${label(24,79,'OVERDRIVE','start')}`}),
  'slide-loader': rig => ({drawing:
    `${dashWake(rig,42,112,40)}${marine(36,40,0,true)}${marine(120,40)}${arrow(134,40,0,14)}${magazine(166,44,4)}${cycle(166,44,17)}${label(78,66,'instant reload')}`}),
  'impact-thruster': rig => ({drawing:
    `${dashWake(rig,30,96,42)}${marine(26,42,0,true)}${burst(110,42,26)}${marine(110)}${enemies([144,24],[150,58])}${arrow(150,24,-20,16)}${arrow(156,58,20,16)}`}),
  'blitz-reset': rig => ({drawing:
    `${slamCore(42)}${marine(42)}${label(42,74,'Q / TACTICAL')}${arrow(70,42,0,22)}${dashWake(rig,94,148,42)}${marine(154)}${arrow(168,42,0,18)}${label(144,74,'+40% SPD')}`}),
  'gravity-anchor': () => ({drawing:
    `${marine(32)}<circle cx="116" cy="42" r="28" stroke-dasharray="3 3" class="shape-fill" stroke-width="1"/>${pylonAt(116,42)}${enemies([164,20],[168,62],[74,20],[74,64])}${arrow(158,24,155,18)}${arrow(162,58,-155,18)}${arrow(80,24,35,16)}${arrow(80,60,-35,16)}`}),
};

const weaponSchematics: Readonly<Record<string, Schematic>> = {
  /* Kinetic */
  breacher: {drawing:
    `${marine(30)}${shotgun(30,32)}${tracer(46,40,84,36)}${tracer(46,43,86,43)}${tracer(46,46,84,50)}${enemies([96,43])}${arrow(106,43,0,40)}${wall(160,14,160,70)}${enemies([152,43])}${impact(158,43,10)}`},
  'heavy-pellets': {drawing:
    `${marine(34)}${shotgun(34,30)}<path stroke-width=".8" stroke-dasharray="2 3" d="M50 40 112 28M50 43H116M50 46 112 58"/><g fill="currentColor" stroke="none"><circle cx="88" cy="33" r="3.2"/><circle cx="96" cy="43" r="3.2"/><circle cx="88" cy="53" r="3.2"/><circle cx="76" cy="38" r="2.6"/><circle cx="76" cy="48" r="2.6"/></g>${enemies([128,43])}${impact(128,43,11)}${arrow(140,43,0,22)}`},
  'chain-reaction': {drawing:
    `${marine(26)}${tracer(42,43,62,43)}${enemies([72,43])}${arrow(80,43,0,24)}${enemies([112,32])}${impact(110,40,5)}${arrow(120,32,-10,18)}${enemies([150,28])}${impact(148,32,4)}${arrow(158,28,30,12)}${enemies([176,44])}`},
  'volatile-remains': {drawing:
    `${marine(28)}${tracer(44,43,84,43)}${burst(100,43,26)}${fallen(100,43)}${enemies([82,24,-45],[122,24,-135],[132,48,180],[112,68,135])}${arrow(138,48,0,16)}${arrow(126,20,-30,14)}`},
  'piercing-rounds': {drawing:
    `${marine(28)}${rifle(28,32)}<path stroke-width="1.8" d="M44 43H164"/>${arrow(160,43,0,16)}${enemies([92,43],[132,43])}${impact(92,43,6)}${impact(132,43,12)}${label(132,64,'2nd +35%')}`},
  'pressure-point': {drawing:
    `${marine(28)}${tracer(44,43,116,43)}${enemies([128,43])}${impact(128,43,12)}${counter(60,62,5,5)}${label(80,58,'hit 1 → 5')}`},
  'seismic-impact': {drawing:
    `${marine(26)}${tracer(42,43,64,43)}${enemies([74,43])}${arrow(82,43,0,36)}${wall(130,10,130,74)}<circle cx="124" cy="43" r="18" stroke-dasharray="3 3"/><circle cx="124" cy="43" r="30" stroke-dasharray="1.6 4" stroke-width=".9"/>${impact(124,43,8)}${enemies([150,26],[156,58],[106,24,-60],[106,64,60])}`},
  'ricochet-rounds': {drawing:
    `${marine(28)}${tracer(44,46,104,16)}${wall(80,12,140,12)}<path stroke-width="1.3" stroke-dasharray="3 2.4" d="M104 16 148 48"/><path fill="currentColor" stroke="none" d="M142 48 150 50 147 42Z"/>${enemies([158,52])}${impact(158,52,7)}${impact(104,16,5)}`},
  'concussion-rounds': {drawing:
    `${marine(28)}${tracer(44,43,78,43)}${enemies([88,43])}<path stroke-width="1" d="M96 34q8 9 0 18M102 30q12 13 0 26"/>${arrow(108,43,0,30)}<g class="vignette-ghost">${enemies([148,43])}</g>`},
  executioner: {drawing:
    `${marine(28)}${tracer(44,43,104,43,2.2)}${enemies([116,43])}${healthBar(116,30,.26)}${impact(116,43,12)}<path class="vignette-ghost" stroke-width=".8" d="M108 26V29M131.2 26V29"/>${label(116,66,'below 30%')}`},
  'first-impact': {drawing:
    `${marine(28)}${tracer(44,43,94,43)}${enemies([104,43])}${impact(104,43,10)}${chainNo(104,26,1)}<g class="vignette-ghost">${enemies([150,28],[156,58])}</g>${label(150,72,'once per enemy')}`},
  crossfire: {drawing:
    `${marine(30)}${rifle(30,26)}${shotgun(30,60)}<path stroke-width="1" d="M18 32Q10 43 18 54"/><path fill="currentColor" stroke="none" d="M15 51 19 57 21 50Z"/>${tracer(46,40,110,40,1.2)}<path stroke-width="2.2" stroke-dasharray="1 3" d="M46 46H110"/>${enemies([122,43])}${impact(122,43,12)}`},
  fragmentation: {drawing:
    `${marine(26)}${tracer(42,43,78,43)}${fallen(88,43)}${impact(88,43,8)}<path stroke-width="1.2" d="M94 40 144 20M96 43H156M94 46 144 66"/>${shard(116,31)}${shard(126,43)}${shard(116,55)}${enemies([148,18],[164,43],[148,68])}${arrow(168,43,0,12)}`},
  'bull-rush': {drawing:
    `<path class="shape-fill" stroke-width=".8" stroke-opacity=".5" d="M24 36H76V50H24Z"/>${marine(26,43,0,true)}${marine(82,43)}${tracer(98,43,134,43,2.6)}${enemies([146,43])}${impact(146,43,10)}${arrow(156,43,0,20)}`},
  'implosion-grenade': {drawing:
    `${marine(26)}${grenadeAt(110,42)}<circle cx="110" cy="42" r="28" stroke-dasharray="3 3"/>${enemies([78,24],[144,24],[144,60],[78,60])}${arrow(84,28,35,14)}${arrow(138,28,145,14)}${arrow(138,56,-145,14)}${arrow(84,56,-35,14)}`},

  /* Cryo */
  cryogenic: {drawing:
    `${marine(30)}${tracer(46,43,96,43)}${enemies([108,43])}${frozen(108,43,11)}${chillPips(108,58,3)}${label(108,74,'0.5 s freeze')}`},
  shattershot: {drawing:
    `${marine(30)}${tracer(46,43,92,43)}${enemies([104,43])}${chillPips(104,30,3)}${burst(104,43,22)}${shard(88,30)}${shard(122,28)}${shard(124,58)}${shard(86,58)}${enemies([132,52,200],[78,26,-30])}`},
  permafrost: {drawing:
    `${marine(30)}${tracer(46,43,88,43)}${enemies([100,43])}${frozen(100,43)}${chillPips(100,56,3)}${dial(150,43,18,.875)}${label(150,74,'2 s → 3.5 s')}`},
  'cold-snap': {drawing:
    `${marine(40)}${magazine(40,64,4,0)}${cycle(40,42,15)}<path stroke-width="1" stroke-dasharray="3 3" d="M56 38 112 22M58 43H130M56 48 112 64"/>${enemies([122,22],[140,43],[122,64])}${frozen(122,22)}${frozen(140,43)}${frozen(122,64)}<g class="vignette-ghost">${enemies([176,30])}</g>`},
  'frost-armor': {drawing:
    `${marine(40)}${tracer(56,43,104,43)}${fallen(118,43)}${frozen(118,43,9)}<path stroke-width="1" stroke-dasharray="3 3" d="M116 30Q84 10 56 28"/><path fill="currentColor" stroke="none" d="M57 22 52 30 60 31Z"/>${armorPlate(40,22,1.2)}`},
  'absolute-zero': {drawing:
    `${marine(30)}${tracer(46,43,100,43)}${enemies([118,43])}${frozen(118,43,13)}${chillPips(118,62,3)}${shard(100,26)}${shard(138,26)}${shard(140,58)}`},
  'ice-lance': {drawing:
    `${marine(28)}${tracer(44,43,82,43)}${enemies([92,43])}${frozen(92,43)}<path stroke="${ICE}" stroke-width="2.4" d="M100 43H164"/><path fill="${ICE}" stroke="${ICE}" stroke-width=".6" d="M162 39 172 43 162 47Z"/>${enemies([128,43],[154,43])}${impact(128,43,5)}${impact(154,43,5)}`},
  frostbite: {drawing:
    `${marine(30)}${enemies([110,43])}${frozen(110,43,10)}${chillPips(110,58,3)}<g class="vignette-hostile" stroke="#ff6f57" stroke-width="1"><path d="M122 30v-6M130 36v-6M138 30v-6"/></g><path stroke-width=".9" stroke-dasharray="2 3" d="M46 43H96"/>`},
  'thermal-shock': {drawing:
    `${marine(28)}${tracer(44,43,84,43)}${burst(104,43,24)}${enemies([104,43])}${frozen(104,43)}${flame(104,26,.7)}${enemies([140,28,200],[138,60,160])}${arrow(146,24,-20,14)}${arrow(144,62,20,14)}`},
  'glacial-wake': {drawing:
    `${marine(28)}<path stroke-width=".9" stroke-dasharray="4 3" d="M42 43H70"/><ellipse class="shape-fill" stroke-width=".8" stroke-opacity=".5" cx="108" cy="46" rx="32" ry="16"/><ellipse cx="108" cy="46" rx="32" ry="16" stroke-dasharray="2.4 3"/>${shard(94,46,2)}${shard(122,50,2)}${enemies([114,42],[132,54])}${frozen(114,42,7.5)}${frozen(132,54,7.5)}`},
  'cryo-conductor': {drawing:
    `${marine(26)}${tracer(42,43,70,43)}${enemies([80,43])}${bolt(88,40,124,26)}${enemies([132,26])}${frozen(132,26)}${bolt(138,30,162,54)}${enemies([170,56])}${chillPips(170,68,1)}`},

  /* Reactor */
  scavenger: {drawing:
    `${marine(26)}${enemies([88,43])}${flame(88,31,.8)}${bolt(96,43,124,43,1.5)}${enemies([132,43])}${flame(132,31,.7)}<path stroke-width="1" stroke-dasharray="3 2.4" d="M138 38 164 22M138 48 164 64"/>${enemies([170,22],[170,64])}${flame(170,12,.5)}`},
  'blood-price': {drawing:
    `${marine(40)}${tracer(56,36,138,30,2.6)}${enemies([150,30])}${impact(150,30,10)}${enemies([150,60])}${hostileArrow(140,60,190,84)}${impact(54,47,5)}${label(118,78,'+20% incoming')}`},
  'hot-reload': {drawing:
    `${marine(30)}${cycle(30,43,14)}${magazine(70,43,4,0,0)}<path stroke="${FLAME}" stroke-width="3" d="M84 43H140"/><circle cx="140" cy="43" r="3" fill="${FLAME_CORE}" stroke="none"/>${enemies([156,43])}${impact(156,43,12)}`},
  'last-shell': {drawing:
    `${marine(30)}${shotgun(30,30)}${magazine(70,43,4,3,3)}<path stroke="${FLAME}" stroke-width="3" d="M84 43H140"/>${enemies([156,43])}${impact(156,43,12)}`},
  'magnetic-feed': {drawing:
    `${marine(30)}${rifle(70,28)}${shotgun(70,58)}<path stroke-width="1.1" d="M88 32Q98 43 88 54"/><path fill="currentColor" stroke="none" d="M85 51 89 57 91 50Z"/><path stroke="${FLAME}" stroke-width="3" d="M100 43H146"/>${enemies([160,43])}${impact(160,43,12)}`},
  'field-medic': {drawing:
    `${marine(40)}${medCross(80,43,1.6)}${arrow(92,43,0,20)}<rect x="118" y="24" width="12" height="38" rx="2"/><rect x="119.5" y="34" width="9" height="26.5" rx="1.2" fill="${HEALTH}" stroke="none"/><rect x="119.5" y="26" width="9" height="8" rx="1.2" fill="${HEALTH}" fill-opacity=".45" stroke="none"/>${arrow(134,30,0,14)}${armorPlate(162,30,1.4)}${label(160,62,'overflow')}`},
  'arc-filament': {drawing:
    `${marine(24,48)}${tracer(40,46,74,28)}${enemies([82,24],[164,54])}<circle cx="164" cy="54" r="10" stroke-dasharray="2 2.4"/>${bolt(88,26,158,52,2.6)}${enemies([122,38])}${impact(122,38,7)}${impact(164,54,6)}`},
  'conductive-shell': {drawing:
    `${marine(26)}${tracer(42,43,84,43)}${enemies([94,43])}${bolt(102,40,140,20)}${bolt(102,46,140,64)}${enemies([150,20],[150,64])}${impact(150,20,6)}${impact(150,64,6)}`},
  incendiary: {drawing:
    `${marine(30)}${tracer(46,43,84,43)}${fallen(98,43)}${pool(122,48,28,14)}${flame(114,44,.9)}${flame(130,48,.8)}${enemies([138,44])}`},
  'rapid-cycle': {drawing:
    `${marine(30)}${tracer(46,36,140,36,1.2)}${tracer(46,43,128,43,1.2)}${tracer(46,50,116,50,1.2)}<path stroke-width=".8" stroke-dasharray="1 3" d="M50 30H90M50 56H86"/>${enemies([154,43])}${cycle(170,22,8)}`},
  'leech-rounds': {drawing:
    `${marine(40)}${tracer(56,43,112,43)}${fallen(124,43)}<path stroke-width="1" stroke-dasharray="3 3" d="M120 32Q86 10 56 28"/>${medCross(48,22,1.1)}${counter(96,62,4,4)}`},
  'emergency-plating': {drawing:
    `${marine(70)}<circle cx="70" cy="42" r="18" stroke="${ARMOR}" stroke-width="1.6"/><circle cx="70" cy="42" r="23" stroke="${ARMOR}" stroke-dasharray="2 3" stroke-width=".9"/>${armorPlate(96,22,1.1)}${enemies([140,42])}${hostileArrow(128,42,180,28)}${impact(90,42,5)}<rect x="40" y="70" width="60" height="5" rx="1.4" stroke-width=".8"/><rect x="40" y="70" width="16" height="5" rx="1.4" fill="#ff6f57" stroke="none"/>${label(104,75,'< 30 HP','start')}`},
  'caustic-rounds': {drawing:
    `${marine(30)}${tracer(46,43,104,43)}${enemies([118,43])}${toxin(110,30)}${toxin(124,28)}${toxin(118,58)}<path stroke="${TOXIN}" stroke-width=".9" stroke-dasharray="2 3" d="M106 43a12 12 0 1 0 24 0a12 12 0 1 0-24 0"/>${label(118,76,'3 s')}`},
  'toxic-bloom': {drawing:
    `${marine(26)}<circle cx="100" cy="43" r="26" fill="rgba(166,232,108,.14)" stroke="${TOXIN}" stroke-dasharray="3 3"/>${fallen(100,43)}${toxin(88,30)}${toxin(112,30)}${toxin(100,62)}${enemies([132,26],[136,58],[70,62,0])}${toxin(140,18)}${toxin(144,50)}${toxin(62,54)}`},
  combustion: {drawing:
    `${marine(28)}${tracer(44,43,88,43)}${burst(110,43,22)}${enemies([110,43])}${flame(110,31,.8)}${enemies([146,26,200],[148,60,160])}${arrow(152,24,-20,12)}${arrow(154,62,20,12)}`},
  'ball-lightning': {drawing:
    `${marine(24)}${tracer(40,43,102,43)}<circle class="shape-fill" stroke-width=".8" stroke-opacity=".5" cx="112" cy="43" r="10"/><circle cx="112" cy="43" r="10"/>${bolt(108,39,116,47,1.4)}<circle cx="112" cy="43" r="22" stroke-dasharray="2.4 3" stroke-width=".9"/>${enemies([148,22],[152,58],[82,22])}`},
  aftershock: {drawing:
    `${marine(34,42,0,true)}<path stroke-width=".9" stroke-dasharray="4 3" d="M48 42H106"/>${marine(118)}${burst(46,42,22)}<circle cx="46" cy="42" r="4" fill="currentColor" stroke="none"/>${enemies([70,22],[68,62])}${arrow(76,18,-25,12)}${arrow(74,66,25,12)}`},
  'reactor-cascade': {drawing:
    `${marine(26)}<path stroke="${FLAME}" stroke-width="3" d="M42 43H90"/>${fallen(102,43)}${burst(102,43,30)}${enemies([126,22,200],[134,56,160],[80,64,30])}${bolt(102,43,126,22,2)}${bolt(102,43,134,56,2)}`},

  /* Recovery */
  'breach-harvest': {drawing:
    `${marine(34)}${tracer(50,43,82,43)}${fallen(94,43)}${wall(118,16,118,70)}${impact(112,43,8)}<path stroke-width="1" stroke-dasharray="3 3" d="M92 30Q66 12 42 26"/>${armorPlate(34,20,1.2)}${label(144,46,'≤ 4.5 m / slam','start')}`},
  'phase-drain': {drawing:
    `<path class="shape-fill" stroke-width=".8" stroke-opacity=".5" d="M36 35H122V51H36Z"/>${marine(34,43,0,true)}${enemies([76,43],[102,43])}${marine(136)}${armorPlate(136,20,1.2)}<path stroke-width="1" stroke-dasharray="3 3" d="M78 30Q106 14 130 22"/>`},
  'adrenaline-surge': {drawing:
    `${marine(36)}${tracer(52,43,100,43)}${enemies([114,43])}${impact(114,43,10)}<path stroke-width="1" d="M108 26l4-4 4 3 4-4"/>${armorPlate(36,20,1.1)}${arrow(18,54,180,14)}${label(114,68,'recovery hit')}`},
  'siphon-shells': {drawing:
    `${marine(40)}${tracer(56,43,114,43)}${enemies([128,43])}${flame(124,30,.6)}${frozen(128,43)}<path stroke-width="1" stroke-dasharray="3 3" d="M126 58Q90 76 56 56"/><path fill="currentColor" stroke="none" d="M61 52 54 54 59 60Z"/>${armorPlate(40,22,1.1)}`},
  'combat-medic': {drawing:
    `${marine(56)}${cycle(56,42,15)}${magazine(98,42,4)}${arrow(110,42,0,20)}${medCross(144,42,1.6)}${label(144,66,'≤ 12 / room')}`},
  'reactive-barrier': {drawing:
    `${burst(96,42,28)}${marine(96)}${enemies([140,42],[86,14,90],[70,66,-45])}${hostileArrow(132,30,200,18)}${impact(108,38,4)}${arrow(126,42,0,8)}`},
  'salvage-engine': {drawing:
    `${marine(30)}${grenadeAt(30,62)}<path stroke-width="1" stroke-dasharray="2 3" d="M44 38Q76 10 104 34"/>${burst(112,40,16)}${fallen(112,40)}${counter(80,64,6,6)}<path stroke-width="1" stroke-dasharray="3 3" d="M140 64Q160 40 150 22"/>${grenadeAt(152,16)}`},
  'blood-capacitor': {drawing:
    `${marine(30)}${medCross(30,18,1)}<path stroke="${FLAME}" stroke-width="3" d="M46 43H130"/><circle cx="130" cy="43" r="3" fill="${FLAME_CORE}" stroke="none"/>${enemies([146,43])}${impact(146,43,12)}${arrow(38,18,0,14)}<circle cx="64" cy="18" r="5" fill="${FLAME_CORE}" stroke="${FLAME}"/>`},
  'shock-absorber': {drawing:
    `${marine(60)}${armorPlate(60,22,1.1)}<path stroke="#ff6f57" stroke-width="1.2" d="M56 18l3 3-2 3 3 3"/>${burst(60,44,22)}${enemies([110,24],[118,50],[94,68],[146,36])}${frozen(110,24)}${frozen(118,50)}${arrow(122,20,-15,12)}${arrow(128,50,15,12)}`},
};

/** Draft diagrams omit numeric badges. The inspection pane owns the live rank
 * and totals. Link colours belong to the result, regardless of issuing Cache. */
const partner = (body:string) => `<g style="color:var(--partner)">${body}</g>`;
const lane = (start=34,end=137) => marine(start,42,0,true) + travel(start+17,42,end-12) + marine(end);
const mark = (x:number,y:number) => `<g transform="translate(${x} ${y})"><path d="M-12-5v-6h6M6-11h6v6M12 5v6H6M-6 11h-6V5"/></g>`;
const padAt = (x:number) => radius(x,42,15) + `<path d="M${x-6} 43l6-4 6 4m-12 5 6-4 6 4"/>`;
const arcTo = (x:number,y:number,a:number,b:number) => partner(bolt(x,y,a,b));
const gunLine = marine(31) + tracer(47,43,91,43);
const thrown = enemy(66,42) + arrow(78,42,0,47) + wall(153,12,153,72);
const frozenBurst = radius(100,42,31) + shock(100,42,14) + shard(88,26) + shard(116,56) + shard(115,24);
const furnace = (x:number) => shock(x,42,16) + flame(x,31,.9);
const post = (x:number) => pylonAt(x,42) + pool(x,58,14,4);
const returnPath = '<path stroke-width="1.25" stroke-dasharray="4 3" d="M151 53Q111 86 55 54"/><path fill="currentColor" stroke="none" d="M49 50 55 60 59 53Z"/>';
const pulseLine = () => '<path stroke="#ff876e" d="M44 42H50L54 33L59 52L63 42H69"/>';
const crossScenes: Readonly<Record<string,string>> = {
  'weapon-rime': gunLine+dial(62,23,9,.85)+iced(101,42)+shard(123,29)+shard(129,43)+shard(123,57)+enemies([149,18],[161,42],[149,66]),
  'weapon-flare': marine(26)+tracer(42,43,73,43)+burning(79,43)+arrow(94,43)+radius(145,42,29)+shock(145,42,20)+burning(145,42),
  'weapon-sleet': marine(26)+[35,43,51].map(y=>tracer(44,y,88,y)).join('')+iced(98,43)+[14,42,70].map(y=>tracer(110,43,151,y)+shard(152,y)).join(''),
  'weapon-circuit': marine(27)+tracer(43,42,81,18)+tracer(43,42,159,65)+bolt(81,18,159,65)+shock(120,42,18)+enemies([81,18],[120,42],[159,65])+chainNo(63,12,1)+chainNo(177,70,2),
  'weapon-fuse': gunLine+counter(64,27,3)+grenadeAt(99,43)+dial(99,22,8,.55)+arrow(112,43)+furnace(153)+burning(153,54),
  'weapon-driver': gunLine+counter(64,27,4)+enemy(99,42)+tracer(105,42,172,42,3)+shock(133,42,23)+enemy(148,29)+arrow(158,24,-22),
  'weapon-gravity': radius(50,42,26)+enemies([19,20],[81,64])+arrow(27,24,35)+arrow(72,59,-145)+impact(50,42)+arrow(89,42)+burst(145,42,17)+arrow(137,35,-140)+arrow(153,49,40)+enemies([114,16],[176,68]),
  'weapon-hail': marine(24)+[16,42,68].map(y=>tracer(42,42,89,y)+chilled(96,y)+arrow(112,y)+iced(151,y)).join(''),
  'weapon-fork': marine(25)+[14,42,70].map(y=>tracer(42,42,y===42?151:117,y)).join('')+bolt(120,14,153,42)+bolt(153,42,120,70)+enemies([120,14],[153,42],[120,70]),
  'weapon-halo': radius(82,42,35)+shock(82,42,26)+marine(82)+bolt(68,42,37,42)+bolt(95,32,122,16)+tracer(99,42,155,42)+enemies([37,42],[122,16],[160,42])+counter(139,57,3),
  'weapon-prism': gunLine+enemy(100,42)+[15,69].map(y=>tracer(100,42,169,y,3)+shard(169,y)+enemy(143,y===15?25:59)).join(''),
  'weapon-daybreak': marine(24)+tracer(43,42,101,42,3)+burst(113,42,16)+[[88,17],[88,67],[154,42]].map(([x,y])=>radius(x,y,13)+flame(x,y+3)).join(''),
  'weapon-quake': marine(20)+tracer(36,42,59,42,3)+impact(63,42)+[86,122,158].map((x,i)=>shock(x,42,13+i*3)+enemy(x,42)+chainNo(x,15,i+1)).join(''),

  'mirror-self': marine(36,26)+marine(64,58,0,true)+dial(97,48,13,.5)+bolt(51,26,152,26)+bolt(79,58,152,58)+enemy(158,26)+burst(158,58,16),
  'black-hole': fallen(26,42)+arrow(45,42)+enemies([83,16],[161,20],[162,66],[85,65])+arrow(94,23,32)+arrow(149,26,150)+arrow(150,60,-150)+arrow(95,59,-32)+'<circle cx="122" cy="42" r="13" fill="#03060a"/><ellipse cx="122" cy="42" rx="32" ry="6" transform="rotate(-16 122 42)"/>',
  'wrecking-ball': marine(24,42,0,true)+travel(39,42,76)+marine(96)+cycle(96,42,30)+'<circle cx="66" cy="42" r="8" fill="currentColor"/><circle cx="126" cy="42" r="8" fill="currentColor"/>'+arrow(137,42)+enemy(171,42),
  'frost-vault': fallen(22,42)+arrow(36,42)+cycle(79,42,18)+shard(79,42,7)+[18,42,66].map(y=>shard(116,y,4)+arrow(126,y)+iced(164,y,180)).join(''),
  'time-debt': marine(29)+pulseLine()+dial(95,42,25,.75)+arrow(125,42)+fallen(161,42)+armorPlate(175,19,.78),
  'second-sun': fallen(29,42)+flame(29,27)+arrow(48,42)+burst(97,42,22)+flame(97,41,1.9)+arrow(125,42)+burning(172,42),
  'red-giant': marine(30)+pulseLine()+[92,129,166].map((x,i)=>flame(x,15+i*5,1.1)+arrow(x,25+i*5,90,14)+burst(x,54+i*5,14)).join(''),
  phoenix: marine(30)+magazine(29,67,4,0)+flame(96,23,1.55)+enemies([130,24],[85,56])+'<path d="M47 36Q178 -8 176 38T48 48" stroke-dasharray="4 3"/>'+arrow(68,53,-166),
  thunderhead: marine(24,60,0,true)+travel(39,60,70)+marine(84,60)+bolt(162,4,162,28)+bolt(158,28,119,30)+bolt(158,28,147,61)+enemies([162,28],[119,30],[147,61]),
  'ghost-gun': marine(33,24,0,true)+cycle(33,24,20)+marine(84,62)+bolt(48,24,140,24)+enemies([155,24],[166,62])+tracer(99,62,151,62,1.4),
  'thermal-shock': chilled(45,42) + flame(45,25) + arrow(64,42,0,24) +
    partner(radius(127,42,29) + shock(127,42,20)) + enemies([145,19],[152,59]) + arrow(158,16,-12,16) + arrow(163,63,18,14),
  flashover: gunLine + fallen(100,42) + frozen(100,42,11) + partner(impact(100,42,21)) + burning(132,27) + burning(146,57) + burning(77,65),
  'cold-circuit': marine(29) + arcTo(44,42,81,42) + enemy(88,42) + shard(88,24,4) + arrow(102,42,0,24) + iced(145,42) + shard(161,30),
  avalanche: chilled(48,42) + arrow(65,42,0,46) + '<path d="M116 16Q148 42 116 68M125 16Q157 42 125 68"/>' + chilled(153,23,180,2) + chilled(164,57,180,2),
  'live-fuse': burning(54,42) + arcTo(62,42,106,28) + arcTo(62,42,139,62) + burning(113,28) + burning(146,62),
  'comet-trail': pool(52,42,18,10) + pool(95,42,18,10) + pool(138,42,18,10) + flame(52,36) + flame(95,36) + burning(138,42) + arrow(149,42,0,26),
  icebreaker: lane(24,159) + chilled(67,42) + iced(117,42) + shock(117,42,11) + shard(136,31) + shard(103,56),
  backdraft: lane() + burning(81,42) + radius(81,42,25) + burning(106,25) + burning(102,65),
  'return-stroke': lane(71,153) + enemy(42,42) + bolt(151,54,49,54) + impact(42,42,16),
  'deck-vise': radius(100,42,21) + shock(100,42,12) + enemies([42,42,0],[158,42]) + arrow(56,42,0,29) + arrow(144,42,180,29) + shock(100,23,9),
  'frost-pocket': radius(130,42,32) + lane(40,130) + iced(115,17,60) + iced(148,64,-120),
  'flash-vent': magazine(29,42,4,2) + cycle(29,42,18) + burning(78,42) + arrow(88,42,0,65) + flame(117,35) + burning(155,42),
  'jumper-cable': lane(28,114) + enemy(68,42) + bolt(58,29,79,29) + bolt(120,35,149,21) + bolt(120,50,154,62) + enemies([156,20],[161,63]),
  'body-check': lane(30,100) + enemy(132,42) + arrow(144,42,0,32) + impact(124,42,16),
  'short-circuit': enemy(39,42) + arrow(51,42,0,35) + enemy(99,42) + shock(114,42,10) + enemy(129,42) + arcTo(120,36,151,20) + arcTo(120,48,151,65) + enemies([160,18],[160,67]),
  superconductor: marine(26) + bolt(41,42,72,42) + chilled(81,42) + arcTo(92,42,140,21) + arcTo(92,42,140,63) + chilled(149,21) + chilled(149,63),
  'brittle-impact': thrown + chillPips(66,52,1) + shock(142,42,13) + shard(133,22,4) + shard(126,64,3) + shard(113,55),
  'plasma-arc': marine(31) + arcTo(46,42,98,42) + radius(120,42,32) + furnace(120) + enemies([140,20],[144,62],[98,63]),
  'meteor-slam': thrown + flame(66,27) + radius(136,42,29) + furnace(139) + enemies([118,21],[114,64]),
  'ground-fault': thrown + shock(140,42,13) + arcTo(140,35,83,16) + arcTo(140,50,83,68) + enemies([74,16,0],[74,68,0]),
  'demolition-protocol': thrown + radius(137,42,19) + shock(140,42,13) + enemies([113,26],[113,58]) + arrow(104,21,210,23) + arrow(104,63,150,23),
  'zero-kelvin': frozenBurst + iced(65,31,20) + iced(129,23,143) + iced(125,65,215) + iced(75,63,-40),
  firestorm: burning(45,48) + arrow(59,47,0,24) + pool(129,60,35,11) + flame(129,36,2.8) + enemy(129,57) + impact(129,59,11),
  'storm-network': bolt(45,42,88,18) + bolt(45,42,88,66) + bolt(88,18,129,42) + bolt(88,66,129,42) + bolt(129,42,168,22) + enemies([45,42,0],[88,18],[88,66],[129,42],[168,22]),
  'spotter-sight': gunLine + cycle(31,42,21) + enemy(103,42) + mark(103,42) + arrow(122,42,0,18) + enemy(155,42) + impact(155,42,16),
  'return-pad': padAt(44) + travel(64,42,133) + marine(151) + returnPath + enemies([29,19,45],[77,22,140]) + impact(44,42,22),
  'survey-post': marine(32) + radius(103,42,29) + post(103) + shock(124,42,9) + enemy(138,42) + arrow(150,42,0,24) + enemy(186,42),
  'ice-stitch': marine(29) + iced(155,42) + mark(155,42) + arrow(141,42,180,87) + enemies([96,42],[124,42]) + shard(75,32) + shard(111,54),
  'bank-warrant': marine(28,58,-26) + wall(61,14,167,14) + '<path d="M41 51 84 17 130 40"/>' + enemy(130,40) + mark(130,40) + arrow(144,40,0,31),
  'pilot-light': gunLine + enemy(98,42) + flame(122,42) + burning(152,42) + mark(152,42),
  switchyard: gunLine + mark(119,42) + enemy(119,42) + arcTo(119,42,145,16) + arcTo(119,42,145,68) + enemies([151,15],[151,69]),
  'return-round': gunLine + tracer(92,43,154,43) + mark(103,42) + enemies([103,42],[154,42]) + arrow(147,60,180,96),
  'return-round:b': marine(42,25) + marine(42,62,0,true) + tracer(58,25,142,42) + tracer(58,62,142,42) + mark(145,42) + enemy(145,42) + arrow(129,36,190,61),
  rebound: enemy(48,20,45) + arrow(55,26,31,22) + padAt(87) + arrow(106,42,0,34) + marine(159),
  'cold-crossing': padAt(44) + returnPath + marine(151) + iced(80,34) + iced(117,34),
  firebreak: burning(37,44) + padAt(84) + travel(104,42,145) + marine(164) + partner(shock(84,42,12) + flame(84,18) + flame(84,68)),
  'loop-current': padAt(44) + returnPath + marine(151) + arcTo(59,42,145,42) + shock(100,42,13),
  'rescue-line': padAt(96) + enemy(52,42,0) + enemy(149,42) + arrow(64,42,0,15) + arrow(137,42,180,20) + armorPlate(96,17),
  backsight: padAt(43) + marine(43) + tracer(59,42,100,42) + mark(106,42) + enemy(106,42) + arrow(124,42,0,40),
  'pile-driver': enemy(44,42,0) + arrow(57,42,0,40) + post(115) + shock(104,42,10) + enemies([134,28],[134,58]) + arrow(145,24,-30,23) + arrow(145,62,25,23),
  'cold-storage': iced(57,42) + arrow(74,42,0,14) + post(100) + shard(100,17) + arrow(112,42,0,16) + iced(145,42),
  'kiln-door': post(44) + fallen(88,42) + flame(88,28) + partner(arrow(98,42,0,73)) + flame(113,42) + burning(143,42),
  'ground-wire': post(100) + arcTo(47,34,152,34) + enemies([43,34,0],[157,34]) + shock(119,34,9),
  lockjaw: post(100) + enemies([46,42,0],[154,42]) + arrow(59,42,0,26) + arrow(141,42,180,26) + impact(100,42,26),
  crossbeam: marine(27) + tracer(42,43,157,43) + post(91) + enemy(157,43) + mark(157,43) + tracer(94,35,119,16) + shock(125,17,10),
  towline: padAt(39) + post(157) + enemies([74,26,0],[82,61,0]) + arrow(87,28,10,49) + arrow(95,59,-10,42),
};

/** Visible draft diagrams never bake in a Standard-rank number. */
// The offer and the subsequent Fit screen must describe the same trigger.
const choiceScenes: Partial<Record<HandlingId,string>> = {
  'shock-absorber': magazine(31,42,4,2) + cycle(31,42,18) + arrow(56,42,0,18) + marine(88) +
    '<path class="shape-fill" d="M104 42 156 10Q176 42 156 74Z"/><path d="M126 29Q134 42 126 55"/>' +
    iced(141,28,150) + iced(147,56,200) + shard(162,36),
  'breach-harvest': marine(19,42,0,true) + travel(35,42,58) + marine(69) + fallen(92,42) + armorPlate(70,18,.78) +
    '<path opacity=".3" d="M108 12V72"/>' + marine(121,42) + tracer(137,42,170,42,1.3) + fallen(181,42) +
    '<path stroke-dasharray="4 3" d="M122 56Q150 81 179 56"/><path d="M171 57 179 56 177 64"/>' + armorPlate(179,18,.78),
  'volatile-remains': fallen(24,42) + arrow(38,42,-30,29) + dial(85,22,13,.65) +
    arrow(38,42,30,29) + marine(70,62,0,true) + travel(85,62,101) + marine(112,62) +
    arrow(108,22,23,30) + arrow(127,57,-38,15) + burst(158,42,25) + shock(158,42,14) + enemies([173,17],[180,62]),
};

export function cardDiagram(id:string, name:string, options:{rig?:RigId; twin:boolean; handling?:HandlingId; dashCharges:number}):string {
  const {rig,twin,handling,dashCharges}=options;
  if (handling) return renderVignette({label:name,drawing:choiceScenes[handling] ?? formComparison(handling)},
    `class="card-diagram" data-schematic="${handling}" data-form-choice`);
  const change = transformations[id as AugmentId];
  const augment = augmentSchematics[id as AugmentId];
  const drawing = crossScenes[id] ?? change?.after.drawing ?? augment?.(rig ?? 'breacher',dashCharges).drawing ?? weaponSchematics[id]?.drawing;
  if (!drawing) return '';
  const art = twin ? TWIN_ICE_ROAD.after.drawing : drawing;
  return renderVignette({label:name,drawing:art}, `class="card-diagram" data-schematic="${escapeHtml(id)}"`);
}
