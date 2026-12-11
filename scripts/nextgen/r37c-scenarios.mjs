/**
 * Round 37 card-face captures (diagnostic only, not a gate).
 * The galleries stage real Caches, keep each card's real markup, and lay the cards side by side so rarity and card type can be compared.
 * Nothing here changes what a Cache deals.
 */
const FIXTURES = {
  tier1: [{source: 'cryo', tier: [1, 2]}, '.choice-card[data-tier="1"][data-class="amplifier"], .choice-card[data-tier="1"]'],
  tier2: [{source: 'cryo', tier: [1, 2]}, '.choice-card[data-tier="2"]'],
  tier3: [{source: 'arc', tier: 3}, '.choice-card[data-tier="3"]'],
  amplifier: [{source: 'cryo', depth: 6, cardClass: 'amplifier', kit: {dash: 'evade', tactical: 'cryo-nova'}}, '.choice-card[data-class="amplifier"]'],
  core: [{source: 'cryo'}, '.choice-card[data-class="core"]'],
  augment: [{source: 'arc', depth: 13, kit: {dash: 'evade', tactical: 'overload', power: 'tesla-pylon', overdrive: 'meltdown'}, boons: ['forked-overload', 'twin-pylon', 'meltdown-core'], cardClass: 'augment'}, '.choice-card[data-class="augment"]'],
  support: [{source: 'logistics'}, '.choice-card[data-class="support"]'],
  crosslink: [{source: 'cryo', depth: 5, kit: {dash: 'evade', tactical: 'cryo-nova', power: 'napalm-charge'}, boons: ['shattershot', 'combustion'], cardClass: 'crosslink'}, '.choice-card[data-class="crosslink"]'],
  singular: [{source: 'cryo', depth: 15, kit: {dash: 'frost-trail', tactical: 'cryo-nova'}, boons: ['cryogenic', 'shattershot', 'ice-lance'], cardClass: 'singular'}, '.choice-card[data-class="singular"]'],
  tool: [{source: 'gunnery', depth: 4, kit: {dash: 'evade', tactical: 'cryo-nova'}}, '.choice-card[data-mutation="spotter-sight"]'],
};

/** Compose a gallery in the Cache panel from real cards. `rows` is a list of keys of FIXTURES; `same` re-tiers one card four times. */
const gallery = (id, {keys, same, title, columns, viewport = {width: 1920, height: 1080}}) => ({
  id, state: 'reward', viewport, allowPanelScroll: true, required: ['.choice-card[data-face-tier]'],
  setupArgument: {keys, same, title, columns, FIXTURES},
  setup: async ({keys, same, title, columns, FIXTURES}) => {
    const grab = async (fixture, selector) => {
      const d = window.__containmentDebug;
      await d.stageDraft(fixture);
      for (let i = 0; i < 900 && !document.querySelector(selector); i++) await new Promise(requestAnimationFrame);
      const el = document.querySelector(selector);
      if (!el) throw Error('Gallery card not found: ' + selector);
      return el.outerHTML;
    };
    const parse = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
    const names = ['Standard', 'Enhanced', 'Prototype', 'Experimental'];
    const cards = [];
    if (same) {
      const real = {};
      for (const key of ['tier2', 'tier3']) real[key] = parse(await grab(...FIXTURES[key]));
      const base = parse(await grab(...FIXTURES[same]));
      for (let tier = 0; tier < 4; tier++) {
        const card = base.cloneNode(true);
        card.dataset.tier = String(tier); card.dataset.faceTier = String(tier);
        card.dataset.frame = 'ordinary';
        card.querySelector('.cf-fx')?.remove();
        const fx = real[tier === 2 ? 'tier2' : 'tier3']?.querySelector('.cf-fx');
        if (tier >= 2 && fx) card.insertBefore(fx.cloneNode(true), card.firstChild);
        const meta = card.querySelector('.cf-meta');
        if (meta) {
          const pips = meta.querySelector('.cf-pips');
          if (pips) pips.innerHTML = [0, 1, 2, 3].map(i => `<i data-filled="${i <= tier}"></i>`).join('');
          const label = meta.querySelector('.cf-rarity');
          if (label) { label.textContent = names[tier]; label.dataset.tier = String(tier); }
        }
        card.style.setProperty('--deal', (tier * 60) + 'ms');
        cards.push(card.outerHTML);
      }
    } else {
      for (const key of keys) cards.push(await grab(...FIXTURES[key]));
    }
    // Land on a real Cache panel and swap its cards for the gallery.
    await window.__containmentDebug.stageDraft({source: 'cryo'});
    for (let i = 0; i < 900 && !document.querySelector('.choice-grid'); i++) await new Promise(requestAnimationFrame);
    const grid = document.querySelector('.choice-grid');
    grid.innerHTML = cards.join('');
    grid.style.gridTemplateColumns = `repeat(${columns ?? cards.length}, minmax(0, 1fr))`;
    document.querySelector('.draft-panel h2').textContent = title;
    for (const el of document.querySelectorAll('.draft-panel .reward-footer, .draft-panel .cache-sheet, #overlay .room-record')) el.remove();
    for (const card of document.querySelectorAll('.choice-card')) card.removeAttribute('aria-describedby');
    await new Promise(resolve => setTimeout(resolve, 900));
  },
});

export const R37C_SCENARIOS = [
  gallery('r37c-rarities-same', {same: 'amplifier', title: 'Same card, four rarities', columns: 4}),
  gallery('r37c-types-a', {keys: ['core', 'amplifier', 'augment', 'support'], title: 'Core, Amplifier, Augment, Support', columns: 4}),
  gallery('r37c-types-b', {keys: ['crosslink', 'singular', 'tool', 'tier3'], title: 'Cross-link, Singular, Station tool, Experimental Core', columns: 4}),
  gallery('r37c-rarities-same-720', {same: 'amplifier', title: 'Same card, four rarities', columns: 4, viewport: {width: 1280, height: 720}}),
  gallery('r37c-types-a-720', {keys: ['core', 'amplifier', 'augment', 'support'], title: 'Core, Amplifier, Augment, Support', columns: 4, viewport: {width: 1280, height: 720}}),
  gallery('r37c-types-b-720', {keys: ['crosslink', 'singular', 'tool', 'tier3'], title: 'Cross-link, Singular, Station tool, Experimental Core', columns: 4, viewport: {width: 1280, height: 720}}),
];

/**
 * Endings keep their record behind one Details disclosure. Scenarios that audit what a debrief says need it open, so each of
 * these re-runs the original setup and then opens every disclosure. The originals still capture the closed (default) view.
 */
export const r37cOpenVariants = scenarios => ['dead', 'results', 'complete-fixture', 'r34d-flight-deck-repeat', 'ice-stitch-debrief-earned', 'r32m-paid-return-clear', 'pinned-recipe-complete', 'r35r-pad-ending-dead', 'pinned-recipe-complete-720', 'pinned-recipe-dead-720']
  .map(id => scenarios.find(scenario => scenario.id === id))
  .filter(Boolean)
  .map(original => ({
    ...original,
    id: original.id + '-open',
    allowPanelScroll: true,
    // The disclosure now reads "Details" in every ending, so a per-recipe summary label is no longer a thing to require.
    required: original.required?.filter(selector => !selector.includes('.result-details > summary')),
    setupArgument: {source: original.setup.toString(), inner: original.setupArgument ?? original.room},
    setup: async ({source, inner}) => {
      await (0, eval)('(' + source + ')')(inner);
      for (let i = 0; i < 120 && !document.querySelector('.result-details'); i++) await new Promise(requestAnimationFrame);
      for (const details of document.querySelectorAll('.result-details')) details.open = true;
      await new Promise(resolve => setTimeout(resolve, 400));
    },
  }));
