import {isWeaponCard, WEAPON_BOONS} from '../game/roguelike/weaponCards';
/**
 * Reward ceremony: the Cache deals in, rarer cards announce themselves, a hovered card lifts and tilts, and a pick pulses,
 * drops the other cards and flies the card's glyph to the HUD slot it fills.
 *
 * Presentation only. Nothing here decides what is dealt or taken: the Cache is interactive from its first frame (animations
 * never gate a click or a key), and any key press or pointer press finishes every running animation at once. The simulation
 * never reads this module. Reduced motion keeps the sounds, a short fade and a static slot highlight; it never moves, tilts or flies.
 */
import type {DepthGame} from '../DepthGame';
import type {UiCue} from '../game/audio/contract';
import {applyOffer, type DraftOffer} from '../game/roguelike/cacheDraft';
import {boonMeta, CROSSLINK_IDS, DIVISIONS, SINGULAR_IDS, type DivisionId} from '../game/roguelike/divisions';
import {ARSENAL, evolutions, FUSIONS} from '../game/roguelike/evolutions';
import {capstoneChecklist} from './boonBenefits';
import {icon} from './icons';
import './styles/reward-juice.css';

export type Grade = 'standard' | 'enhanced' | 'prototype' | 'experimental' | 'capstone';
const GOLD = '#ffd27a';
/** Cards land one after another; the whole deal takes about 350 ms. */
export const DEAL_STAGGER_MS = 65;
export const DEAL_CARD_MS = 220;
/** Pick timeline (ms): the chosen card pulses, the glyph flies, the slot takes it. Everything ends before about 600 ms. */
export const PICK_FLY_AT = 110;
export const PICK_FLY_MS = 210;
export const PICK_END_MS = 590;
export const CAPSTONE_END_MS = 700;

const DIVISION_GLYPHS: Readonly<Record<string, string>> = {breacher: 'boon-Kinetic', cryo: 'boon-Cryo', pyro: 'pyro', arc: 'arc', logistics: 'boon-Recovery'};
const SLOT_TARGETS: Readonly<Record<string, readonly string[]>> = {
  weapon: ['.weapon-hud', '#current-weapon-icon', '.weapon-bank'],
  dash: ['[data-ability="dash"]'],
  tactical: ['[data-ability="tactical"]'],
  power: ['[data-ability="power"]'],
  overdrive: ['[data-ability="overdrive"]'],
  passive: ['#capstone-strip', '#work-strip', '#build-strip', '#status-hud'],
};
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const ease = (t: number) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

export const gradeOfCard = (card: HTMLElement): Grade => {
  const frame = card.dataset.frame;
  if (frame === 'crosslink' || frame === 'singular') return 'capstone';
  const tier = Number(card.dataset.faceTier ?? card.dataset.tier ?? 0);
  return tier >= 3 ? 'experimental' : tier === 2 ? 'prototype' : tier === 1 ? 'enhanced' : 'standard';
};

/** The reveal sound for a whole Cache: one voice, the best card's, or one combined flourish for two jackpots. */
export function revealCue(grades: readonly Grade[]): UiCue | null {
  const top = grades.filter(grade => grade === 'experimental' || grade === 'capstone').length;
  if (top >= 2) return 'rarity-flourish';
  if (grades.includes('experimental')) return 'rarity-experimental';
  if (grades.includes('capstone')) return 'capstone-reveal';
  if (grades.includes('prototype')) return 'rarity-prototype';
  if (grades.includes('enhanced')) return 'rarity-enhanced';
  return null;
}

type Combo = {a: {glyph: string; color: string}; b: {glyph: string; color: string}; name: string};
/** A new dash, a completed recipe or a weapon evolution earns one snap flourish. */
export function comboFor(game: DepthGame, offer: DraftOffer | undefined): Combo | null {
  if (!offer || offer.class === 'crosslink' || offer.class === 'singular') return null;
  try {
    const {build} = game.expedition, depth = game.node.depth;
    const after = applyOffer(build, offer);
    const previous=evolutions(build), kit=evolutions(after);
    const side = (division: DivisionId) => ({glyph: icon(DIVISION_GLYPHS[division] ?? 'loadout'), color: DIVISIONS[division].color});
    if (isWeaponCard(offer.key)) {
      const card = WEAPON_BOONS[offer.key];
      return {a:side(card.rig), b:{glyph:icon(card.weapon),color:GOLD},name:card.name};
    }
    if (kit.fusion && kit.fusion!==previous.fusion) {
      const [a,b]=kit.fusion.split('-') as DivisionId[];
      return {a:side(a),b:side(b),name:FUSIONS[kit.fusion][0]};
    }
    for (const id of [...CROSSLINK_IDS, ...SINGULAR_IDS]) {
      if (build.mutations.includes(id)) continue;
      const need = (rows: ReturnType<typeof capstoneChecklist>) => rows.filter(row => !row.label.startsWith('Reach sector'));
      const before = need(capstoneChecklist(id, build, depth)), now = need(capstoneChecklist(id, after, depth));
      if (!now.every(row => row.met) || before.every(row => row.met)) continue;
      const meta = boonMeta(id), partner = meta.partner as DivisionId | undefined;
      return {a: side(meta.division as DivisionId), b: partner ? side(partner) : {glyph: icon('loadout'), color: DIVISIONS[meta.division as DivisionId].color}, name: id};
    }
    for (const id of ARSENAL) {
      const next = kit.weapons[id];
      if(next && previous.weapons[id]?.name !== next.name)
        return {a:side(next.division), b:{glyph:icon(id),color:GOLD},name:next.name};
    }
  } catch { /* A card the projection cannot read simply earns no flourish. */ }
  return null;
}

export type PickInfo = {
  slot: string;
  kind: DraftOffer['kind'];
  grade: Grade;
  color: string;
  partnerColor: string;
  glyph: string;
  combo: Combo | null;
};

export type RewardJuiceOptions = {
  play(cue: UiCue): void;
  reduced?(): boolean;
};

export type PickPlan = {
  info: PickInfo;
  stage: HTMLElement;
  chosen: HTMLElement;
  others: HTMLElement[];
  origin: {x: number; y: number; w: number; h: number};
};

export interface RewardJuice {
  /** Call right after a Cache is drawn into the overlay. */
  deal(root: HTMLElement): void;
  /** Call before the pick is committed. Returns null when there is nothing to animate. */
  prepare(root: HTMLElement, key: string, offer: DraftOffer | undefined, combo: Combo | null): PickPlan | null;
  /** Call after the pick succeeded (start) or was refused (abort). */
  start(plan: PickPlan): void;
  abort(plan: PickPlan): void;
  /** Runs an overlay rewrite without losing the running ceremony's layer. */
  keep(root: HTMLElement, rewrite: () => void): void;
  /** Finish everything instantly. */
  skip(): void;
  dispose(): void;
}

export function createRewardJuice({play, reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches}: RewardJuiceOptions): RewardJuice {
  let layer: HTMLElement | null = null;
  let overlay: HTMLElement | null = null;
  let dealTimers: number[] = [];
  let dealPanel: HTMLElement | null = null;
  let tiltOff: (() => void) | null = null;
  let flight: {finish: (instant: boolean) => void} | null = null;
  let listening = false;

  const onInput = () => skip();
  const listen = () => {
    if (listening) return;
    listening = true;
    window.addEventListener('keydown', onInput, true);
    window.addEventListener('pointerdown', onInput, true);
    window.addEventListener('blur', onInput);
  };
  const unlisten = () => {
    if (!listening || dealPanel || flight) return;
    listening = false;
    window.removeEventListener('keydown', onInput, true);
    window.removeEventListener('pointerdown', onInput, true);
    window.removeEventListener('blur', onInput);
  };

  const ensureLayer = (root: HTMLElement, mode: 'deal' | 'pick' = 'deal') => {
    overlay = root;
    if (!layer) {
      layer = document.createElement('div');
      layer.className = 'rj-layer';
      layer.setAttribute('aria-hidden', 'true');
    }
    if (layer.parentNode !== root) root.append(layer);
    if (root.dataset.rj !== 'pick') root.dataset.rj = mode;
    return layer;
  };
  const dropLayer = () => {
    layer?.remove();
    layer = null;
    if (overlay) delete overlay.dataset.rj;
    overlay = null;
  };
  const tidyLayer = () => {
    if (layer && !layer.childElementCount && !flight) dropLayer();
  };

  /* ---------- Deal ---------- */
  function endDeal(): void {
    for (const timer of dealTimers) window.clearTimeout(timer);
    dealTimers = [];
    if (dealPanel) dealPanel.dataset.deal = 'done';
    dealPanel = null;
    unlisten();
  }

  function decorate(cards: HTMLElement[], grades: Grade[], lastTop: number): void {
    cards.forEach((card, i) => {
      const grade = grades[i];
      card.style.setProperty('--cf-i', String(i));
      card.dataset.grade = grade;
      const at = (lastTop >= 0 && (grade === 'experimental' || grade === 'capstone') ? lastTop : i) * DEAL_STAGGER_MS + DEAL_CARD_MS - 30;
      card.style.setProperty('--rv-at', `${at}ms`);
      if (card.querySelector('.cf-rv')) return;
      if (grade === 'standard') return;
      const parts = ['<i class="rv-edge"></i>'];
      if (grade !== 'enhanced') parts.push('<i class="rv-sweep"></i>', '<i class="rv-foil"></i>');
      if (grade === 'experimental' || grade === 'capstone') parts.push('<i class="rv-ring"></i>');
      // The burst sits directly on the card (not in the reveal layer) so it paints behind the card's own content.
      card.insertAdjacentHTML('beforeend', `${grade === 'experimental' || grade === 'capstone' ? '<i class="rv-burst" aria-hidden="true"></i>' : ''}<span class="cf-rv" aria-hidden="true">${parts.join('')}</span>`);
    });
  }

  function bindTilt(grid: HTMLElement): () => void {
    let hot: HTMLElement | null = null, pending = 0, last: PointerEvent | null = null;
    const clear = () => {
      if (!hot) return;
      for (const name of ['--tx', '--ty', '--px', '--py']) hot.style.removeProperty(name);
      hot = null;
    };
    const apply = () => {
      pending = 0;
      const event = last;
      if (!event) return;
      let card = (event.target as Element | null)?.closest<HTMLElement>('.choice-card') ?? null;
      if (!card && hot) {
        // The tilt moves the card's edge a pixel or two: keep it hot a little past the border so the edge never flickers.
        const box = hot.getBoundingClientRect();
        if (event.clientX >= box.left - 8 && event.clientX <= box.right + 8 && event.clientY >= box.top - 8 && event.clientY <= box.bottom + 8) card = hot;
      }
      if (card !== hot) {clear(); hot = card;}
      if (!card) return;
      if (card.dataset.preview === 'true' || card.dataset.inspect === 'true') {clear(); return;}
      const box = card.getBoundingClientRect();
      const nx = clamp((event.clientX - (box.left + box.width / 2)) / (box.width / 2), -1, 1);
      const ny = clamp((event.clientY - (box.top + box.height / 2)) / (box.height / 2), -1, 1);
      card.style.setProperty('--tx', `${(-ny * 4.5).toFixed(2)}deg`);
      card.style.setProperty('--ty', `${(nx * 5.5).toFixed(2)}deg`);
      card.style.setProperty('--px', nx.toFixed(3));
      card.style.setProperty('--py', ny.toFixed(3));
    };
    const move = (event: PointerEvent) => {last = event; if (!pending) pending = requestAnimationFrame(apply);};
    const leave = () => {last = null; clear();};
    grid.addEventListener('pointermove', move, {passive: true});
    grid.addEventListener('pointerleave', leave);
    return () => {
      grid.removeEventListener('pointermove', move);
      grid.removeEventListener('pointerleave', leave);
      if (pending) cancelAnimationFrame(pending);
      clear();
    };
  }

  function deal(root: HTMLElement): void {
    endDeal();
    tiltOff?.();
    tiltOff = null;
    const panel = root.querySelector<HTMLElement>('.draft-panel.cf-cache[data-reward-step="cards"]');
    const grid = panel?.querySelector<HTMLElement>('.choice-grid');
    const cards = grid ? [...grid.querySelectorAll<HTMLElement>('.choice-card[data-mutation]')] : [];
    if (!panel || !grid || !cards.length) return;
    const motion = !reduced();
    const grades = cards.map(gradeOfCard);
    const top = grades.filter(grade => grade === 'experimental' || grade === 'capstone').length;
    const lastTop = top >= 2 ? Math.max(grades.lastIndexOf('experimental'), grades.lastIndexOf('capstone')) : -1;
    decorate(cards, grades, lastTop);
    panel.dataset.deal = 'on';
    dealPanel = panel;
    if (top >= 2) panel.dataset.flourish = 'double';
    else delete panel.dataset.flourish;
    listen();
    if (motion) tiltOff = bindTilt(grid);
    // Sound: one soft card sound per card as it lands (one in total under reduced motion), then the reveal voice for the best card.
    const landings = motion ? cards.map((_, i) => i * DEAL_STAGGER_MS) : [0];
    for (const delay of landings) dealTimers.push(window.setTimeout(() => play('card-deal'), delay));
    const cue = revealCue(grades);
    // Double jackpots reveal together, on the second card's visual sweep.
    const best = top >= 2 ? lastTop
      : grades.reduce((index, grade, i) => rank(grade) > rank(grades[index]) ? i : index, 0);
    const revealAt = motion ? best * DEAL_STAGGER_MS + DEAL_CARD_MS - 30 : 60;
    dealTimers.push(window.setTimeout(() => play(cue ?? 'draft-reveal'), revealAt));
    // The screen-edge glow: the jackpot moment. Gold for Experimental; a capstone glows in its Division colours.
    if (motion && (grades.includes('experimental') || grades.includes('capstone'))) {
      const glow = document.createElement('div');
      const gold = grades.includes('experimental');
      const card = cards[Math.max(0, grades.findIndex(grade => grade === (gold ? 'experimental' : 'capstone')))];
      glow.className = 'rj-edge';
      glow.dataset.tone = gold ? 'gold' : 'division';
      glow.dataset.strength = top >= 2 ? '2' : '1';
      glow.style.setProperty('--rj-c', gold ? GOLD : card.style.getPropertyValue('--division') || '#e8fbff');
      glow.style.setProperty('--rj-at', `${revealAt}ms`);
      ensureLayer(root).append(glow);
      dealTimers.push(window.setTimeout(() => {glow.remove(); tidyLayer();}, revealAt + 1300));
    }
    dealTimers.push(window.setTimeout(endDeal, Math.max(...landings) + DEAL_CARD_MS + 700));
  }

  /* ---------- Pick ---------- */
  const slotElement = (slot: string): HTMLElement | null => {
    for (const selector of SLOT_TARGETS[slot] ?? SLOT_TARGETS.passive) {
      const node = document.querySelector<HTMLElement>(selector);
      if (node) {
        const box = node.getBoundingClientRect();
        if (box.width > 0 && box.height > 0) return node;
      }
    }
    return null;
  };

  /** A departing ghost keeps its frame, art and glyphs and loses every word: it never competes with the screen that replaces it. */
  const hollow = (ghost: HTMLElement): void => {
    ghost.querySelectorAll('.cf-top, .cf-meta, .cf-name, .cf-line, .cf-note, kbd, header, .handling-controls, .handling-inspect, .ho-text, .ho-tag, .screen-heading, .cache-sheet, .reward-footer, .credit-balance').forEach(node => node.remove());
    const walker = document.createTreeWalker(ghost, NodeFilter.SHOW_TEXT), words: Text[] = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) words.push(node as Text);
    for (const node of words) node.remove();
  };

  const ghostOf = (card: HTMLElement, box: DOMRect, transform: string): HTMLElement => {
    const ghost = document.createElement('div');
    ghost.className = `${card.className} rj-ghost`;
    for (const attribute of card.attributes) if (attribute.name.startsWith('data-') && attribute.name !== 'data-mutation' && attribute.name !== 'data-inspect') ghost.setAttribute(attribute.name, attribute.value);
    ghost.setAttribute('style', card.getAttribute('style') ?? '');
    ghost.innerHTML = card.innerHTML;
    ghost.querySelectorAll('.boon-inspect-detail, .sr-only').forEach(node => node.remove());
    ghost.querySelectorAll('[id]').forEach(node => node.removeAttribute('id'));
    hollow(ghost);
    ghost.setAttribute('aria-hidden', 'true');
    ghost.style.cssText += `;position:fixed;left:${box.left}px;top:${box.top}px;width:${box.width}px;height:${box.height}px;margin:0;pointer-events:none;transform:${transform === 'none' ? 'none' : transform}`;
    return ghost;
  };

  function prepare(root: HTMLElement, key: string, offer: DraftOffer | undefined, combo: Combo | null): PickPlan | null {
    skip();
    const panel = root.querySelector<HTMLElement>('.draft-panel.cf-cache');
    const cards = panel ? [...panel.querySelectorAll<HTMLElement>('.choice-card[data-mutation]')] : [];
    const chosen = cards.find(card => card.dataset.mutation === key);
    if (!panel || !chosen || !offer) return null;
    const handling = !chosen.offsetWidth;
    const rest = cards.filter(card => card !== chosen);
    const grade = gradeOfCard(chosen);
    const style = (name: string, fallback: string) => chosen.style.getPropertyValue(name).trim() || fallback;
    const division = style('--division', '#e8fbff');
    const info: PickInfo = {
      slot: offer.slot, kind: offer.kind, grade, glyph: '', combo,
      color: grade === 'experimental' ? GOLD : division,
      partnerColor: grade === 'capstone' ? style('--partner', division) : grade === 'experimental' ? '#fff2c4' : division,
    };
    const art = chosen.querySelector<HTMLElement>('.cf-art');
    const crosslink = art?.querySelector<HTMLElement>('.crosslink-art');
    const abilityArt = art?.querySelector('.ability-vignette');
    const pair = crosslink ? [...crosslink.querySelectorAll('svg')].slice(0, 2).map(node => node.outerHTML).join('') : '';
    const mark = abilityArt && offer.ability ? icon(offer.ability) : pair || art?.querySelector('svg')?.outerHTML || icon('loadout');
    info.glyph = mark;
    const stage = document.createElement('div');
    stage.className = 'rj-stage draft-panel cf-cache';
    stage.dataset.rewardStep = 'cards';
    stage.setAttribute('aria-hidden', 'true');
    stage.inert = true;
    if (handling) {
      // A pick that still had its fitted form to choose: the handling panel stands in for the cards. It pulses and drops away,
      // and the glyph leaves from the option the player took.
      const fit = panel.querySelector<HTMLElement>('.handling-fit');
      const rect = panel.getBoundingClientRect();
      if (!fit || !rect.width) return null;
      const option = document.activeElement instanceof HTMLElement && fit.contains(document.activeElement) ? document.activeElement : fit.querySelector<HTMLElement>('[data-handling]');
      const at = (option ?? fit).getBoundingClientRect();
      const ghost = panel.cloneNode(true) as HTMLElement;
      ghost.className = `${panel.className} rj-ghost`;
      ghost.querySelectorAll('[id]').forEach(node => node.removeAttribute('id'));
      ghost.querySelectorAll('[inert]').forEach(node => node.removeAttribute('inert'));
      ghost.removeAttribute('inert');
      hollow(ghost);
      ghost.setAttribute('aria-hidden', 'true');
      ghost.style.cssText += `;position:fixed;left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px;margin:0;pointer-events:none`;
      stage.append(ghost);
      ensureLayer(root, 'pick').append(stage);
      return {info, stage, chosen: ghost, others: [], origin: {x: at.left + at.width / 2, y: at.top + at.height / 2, w: rect.width, h: rect.height}};
    }
    // Measure at rest: the hover lift is a transform, and the ghost wears it again below.
    const measured = [...cards].map(card => {
      const transform = getComputedStyle(card).transform;
      const keep = [card.style.transform, card.style.transition];
      card.style.transition = 'none';
      card.style.transform = 'none';
      const box = card.getBoundingClientRect();
      card.style.transform = keep[0];
      card.style.transition = keep[1];
      return {card, box, transform};
    });
    const ghosts = new Map<HTMLElement, HTMLElement>();
    for (const {card, box, transform} of measured) {
      const ghost = ghostOf(card, box, transform);
      ghosts.set(card, ghost);
      stage.append(ghost);
    }
    ensureLayer(root, 'pick').append(stage);
    const box = measured.find(item => item.card === chosen)!.box;
    return {info, stage, chosen: ghosts.get(chosen)!, others: rest.map(card => ghosts.get(card)!), origin: {x: box.left + box.width / 2, y: box.top + box.height * .38, w: box.width, h: box.height}};
  }

  function abort(plan: PickPlan): void {
    plan.stage.remove();
    tidyLayer();
  }

  const colorVars = (node: HTMLElement, info: PickInfo) => {
    node.style.setProperty('--rj-c', info.color);
    node.style.setProperty('--rj-c2', info.partnerColor);
  };

  function land(info: PickInfo, target: HTMLElement | null, box: DOMRect | null, motion: boolean): void {
    const capstone = info.grade === 'capstone';
    // One lock per installation, including the static and interrupted flights.
    play(capstone ? 'slot-capstone' : info.kind === 'overclock' ? 'overclock-acquired'
      : info.kind === 'ability' ? 'rig-equip' : info.slot === 'passive' ? 'boon-acquired' : 'slot-click');
    if (target) {
      colorVars(target, info);
      target.dataset.rjLanded = capstone ? 'capstone' : 'on';
      const clear = window.setTimeout(() => {delete target.dataset.rjLanded; target.style.removeProperty('--rj-c'); target.style.removeProperty('--rj-c2');}, capstone ? 1500 : 1100);
      guardTimers.push(clear);
    }
    if (!layer || !box) return;
    const x = box.left + box.width / 2, y = box.top + box.height / 2, size = Math.max(box.width, box.height);
    // The slot echo: a crisp copy of the slot's outline in the card's colour (the real HUD sits behind the shade), then shock rings.
    const echo = document.createElement('i');
    echo.className = 'rj-echo';
    colorVars(echo, info);
    echo.style.cssText += `;left:${box.left}px;top:${box.top}px;width:${box.width}px;height:${box.height}px;border-radius:${target ? getComputedStyle(target).borderRadius : '12px'}`;
    echo.innerHTML = info.glyph;
    layer.append(echo);
    if (!motion) {
      // Reduced motion: the echo is a static outline that fades; no rings, no sparks.
      echo.dataset.still = '';
      guardTimers.push(window.setTimeout(() => {echo.remove(); tidyLayer();}, 700));
      return;
    }
    const rings = capstone ? 3 : 1;
    for (let i = 0; i < rings; i++) {
      const ring = document.createElement('i');
      ring.className = 'rj-ring';
      colorVars(ring, info);
      ring.style.cssText += `;left:${x}px;top:${y}px;width:${box.width}px;height:${box.height}px;border-radius:${target ? getComputedStyle(target).borderRadius : '14px'};animation-delay:${i * 70}ms`;
      layer.append(ring);
    }
    if (capstone) {
      for (let i = 0; i < 12; i++) {
        const spark = document.createElement('i');
        spark.className = 'rj-spark';
        const angle = i / 12 * Math.PI * 2 + .2, reach = size * (.9 + (i % 3) * .25);
        spark.style.cssText += `;left:${x}px;top:${y}px;--dx:${Math.cos(angle) * reach}px;--dy:${Math.sin(angle) * reach}px;--rj-c:${i % 2 ? info.partnerColor : info.color}`;
        layer.append(spark);
      }
    }
  }
  const guardTimers: number[] = [];

  function start(plan: PickPlan): void {
    const {info, stage, chosen, others, origin} = plan;
    const motion = !reduced();
    const capstone = info.grade === 'capstone';
    const target = slotElement(info.slot);
    const targetBox = () => (target?.isConnected ? target.getBoundingClientRect() : null);
    play(!motion && info.combo ? 'combo-snap' : 'card-pick');
    if (!motion) {
      // Still: the ghosts never show, the slot takes a static highlight, a short fade carries the combo glyphs.
      stage.remove();
      if (info.combo) showCombo(info, origin, false);
      const root = overlay;
      guardTimers.push(window.setTimeout(() => {
        if (root?.isConnected) ensureLayer(root, 'pick');
        land(info, target, target?.isConnected ? target.getBoundingClientRect() : null, false);
        tidyLayer();
      }, 120));
      return;
    }
    listen();
    colorVars(stage, info);
    chosen.classList.add('rj-chosen');
    chosen.dataset.rjGrade = info.grade;
    // The screen that follows is already drawn under the ghosts: their frames thin out quickly so the glyph's flight reads alone.
    stage.animate([{opacity: 1, offset: 0}, {opacity: 1, offset: .3}, {opacity: 0, offset: 1}], {duration: 300, fill: 'forwards', easing: 'ease-out'});
    others.forEach((ghost, i) => {
      ghost.classList.add('rj-fall');
      ghost.style.setProperty('--rj-spin', `${(i % 2 ? 1 : -1) * (3 + i * 2)}deg`);
      ghost.style.setProperty('--rj-late', `${i * 25}ms`);
    });
    if (info.combo) showCombo(info, origin, true);
    // The glyph chip leaves the card once it has pulsed.
    const chip = document.createElement('div');
    chip.className = 'rj-fly';
    chip.dataset.grade = info.grade;
    colorVars(chip, info);
    chip.innerHTML = info.glyph;
    const base = capstone ? 86 : 64;
    chip.style.cssText += `;width:${base}px;height:${base}px;left:${-base / 2}px;top:${-base / 2}px`;
    layer!.append(chip);
    const total = capstone ? CAPSTONE_END_MS : PICK_END_MS;
    const arrive = PICK_FLY_AT + PICK_FLY_MS;
    // The flight is a Web Animation along a precomputed arc, so it keeps moving on the compositor even if the main thread
    // stalls while the next room prepares. Only the landing effects wait on timers.
    const from = {x: origin.x, y: origin.y};
    const box = targetBox() ?? new DOMRect(innerWidth / 2 - 40, innerHeight - 90, 80, 60);
    const to = {x: box.left + box.width / 2, y: box.top + box.height / 2};
    const lift = Math.min(190, Math.hypot(to.x - from.x, to.y - from.y) * .38);
    const mx = (from.x + to.x) / 2 + (to.x > from.x ? -1 : 1) * lift * .35, my = Math.min(from.y, to.y) - lift;
    const length = arrive + 70;
    const startScale = capstone ? 1.35 : 1.15;
    const point = (e: number) => ({
      x: (1 - e) * (1 - e) * from.x + 2 * (1 - e) * e * mx + e * e * to.x,
      y: (1 - e) * (1 - e) * from.y + 2 * (1 - e) * e * my + e * e * to.y,
    });
    const frame = (e: number, offset: number, opacity: number, scale = startScale * (1 - e) + .62 * e): Keyframe => {
      const {x, y} = point(e);
      return {offset, opacity, transform: `translate3d(${x}px,${y}px,0) scale(${scale}) rotate(${(1 - e) * -8}deg)`};
    };
    const keys: Keyframe[] = [{offset: 0, opacity: 0, transform: `translate3d(${from.x}px,${from.y}px,0) scale(.6)`}, frame(0, PICK_FLY_AT / length - .001, 0, startScale)];
    for (let i = 0; i <= 10; i++) keys.push(frame(ease(i / 10), (PICK_FLY_AT + PICK_FLY_MS * i / 10) / length, 1));
    keys.push({...frame(1, 1, 0, .5), offset: 1});
    const animations: Animation[] = [chip.animate(keys, {duration: length, fill: 'both', easing: 'linear'})];
    // A short trail of dots, each faded by its own animation.
    for (let i = 1; i <= 7; i++) {
      const e = ease(i / 8), {x, y} = point(e), at = PICK_FLY_AT + PICK_FLY_MS * i / 8;
      const dot = document.createElement('i');
      dot.className = 'rj-dot';
      colorVars(dot, info);
      dot.style.cssText += `;left:${x}px;top:${y}px;opacity:0`;
      layer!.append(dot);
      animations.push(dot.animate([{opacity: 0, transform: 'scale(1)', offset: 0}, {opacity: .85, transform: 'scale(1)', offset: .06}, {opacity: 0, transform: 'scale(.2)', offset: 1}], {duration: 260, delay: at, fill: 'both', easing: 'ease-out'}));
    }
    let landed = false;
    const finish = (instant: boolean) => {
      if (!flight) return;
      flight = null;
      for (const timer of flightTimers.splice(0)) window.clearTimeout(timer);
      for (const animation of animations) animation.cancel();
      if (!landed) {landed = true; land(info, target, instant ? null : targetBox(), !instant);}
      stage.remove();
      chip.remove();
      layer?.querySelectorAll('.rj-echo, .rj-ring, .rj-spark, .rj-dot, .rj-combo').forEach(node => node.remove());
      dropLayerSoon();
      unlisten();
    };
    const flightTimers: number[] = [];
    flightTimers.push(window.setTimeout(() => {
      if (!flight || landed) return;
      landed = true;
      chip.remove();
      land(info, target, targetBox() ?? box, true);
    }, arrive));
    flightTimers.push(window.setTimeout(() => finish(false), total));
    flight = {finish};
  }

  /** Two Division glyphs slide together and snap: a Cross-link or Singular just became reachable. No sentence. */
  function showCombo(info: PickInfo, origin: {x: number; y: number; w: number; h: number}, motion: boolean): void {
    const combo = info.combo;
    if (!combo || !layer) return;
    const wrap = document.createElement('div');
    wrap.className = 'rj-combo';
    wrap.dataset.motion = motion ? 'on' : 'off';
    wrap.style.cssText += `;left:${origin.x}px;top:${origin.y}px`;
    wrap.innerHTML = `<span class="rj-half" data-side="a" style="--rj-c:${combo.a.color}">${combo.a.glyph}</span><span class="rj-half" data-side="b" style="--rj-c:${combo.b.color}">${combo.b.glyph}</span><i class="rj-snap"></i>`;
    layer.append(wrap);
    if (motion) guardTimers.push(window.setTimeout(() => {if (wrap.isConnected) play('combo-snap');}, 150));
    guardTimers.push(window.setTimeout(() => {wrap.remove(); tidyLayer();}, motion ? 560 : 720));
  }

  const dropLayerSoon = () => {
    if (layer && !layer.querySelector('.rj-edge')) dropLayer();
  };

  function leaveDeal(): void {
    if (dealPanel) endDeal();
    layer?.querySelectorAll('.rj-edge').forEach(node => node.remove());
    tidyLayer();
  }

  function keep(root: HTMLElement, rewrite: () => void): void {
    // The chosen card can fly across a screen change. Reattaching the old
    // Cache's glow would restart its animation over the next scene.
    leaveDeal();
    const held = layer && layer.parentNode === root ? layer : null;
    held?.remove();
    rewrite();
    if (held) root.append(held);
  }

  function skip(): void {
    leaveDeal();
    if (flight) flight.finish(true);
    unlisten();
  }

  function dispose(): void {
    skip();
    for (const timer of guardTimers.splice(0)) window.clearTimeout(timer);
    dropLayer();
  }

  return {deal, prepare, start, abort, keep, skip, dispose};
}

const RANKS: Readonly<Record<Grade, number>> = {standard: 0, enhanced: 1, prototype: 2, experimental: 3, capstone: 4};
function rank(grade: Grade): number { return RANKS[grade]; }
