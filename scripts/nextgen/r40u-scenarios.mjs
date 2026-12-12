/**
 * Round 40 card-face captures (diagnostic only, not a gate): authored face lines, fan and line form glyphs, a mixed Cold Crossing payment
 * at Sector Clear and on Repeat, the ending Details key, and the short desktop windows.
 */
const SIZES = {'1920': {width: 1920, height: 1080}, '1280': {width: 1280, height: 720}, '900': {width: 900, height: 500}, '480': {width: 480, height: 270}};
const MIX = {id: 'cold-crossing', cardName: 'Cold Crossing', text: 'Cold Crossing · Froze 1, staggered 1 in lane · Step back onto the pad to freeze pursuers chilled by Cryogenics along your dash. Resistant foes stagger.'};

const cache = size => ({
  id: `r40u-cache-${size}`, state: 'reward', viewport: SIZES[size], allowPanelScroll: size === '480', diagnosticOnly: true,
  required: ['.choice-card[data-mutation] .cf-line[data-face="authored"]'],
  setup: async () => {
    await window.__containmentDebug.stageDraft({source: 'arc', tier: 3});
    for (let i = 0; i < 900 && !document.querySelector('.choice-card[data-mutation]'); i++) await new Promise(requestAnimationFrame);
    await new Promise(resolve => setTimeout(resolve, 1300));
  },
});

const form = size => ({
  id: `r40u-ice-lance-form-${size}`, state: 'reward', viewport: SIZES[size], diagnosticOnly: true,
  required: ['.cf-handling .handling-option[data-handling="a"] .ho-icon svg.fg', '.cf-handling [data-handling-back]'],
  setup: async () => {
    const d = window.__containmentDebug;
    await d.stageDraft({source: 'cryo', depth: 6, cardClass: 'amplifier', kit: {dash: 'evade', tactical: 'cryo-nova'}, boons: ['cryogenic'], offerKey: 'ice-lance'});
    for (let i = 0; i < 900 && !document.querySelector('.choice-card[data-mutation="ice-lance"]'); i++) await new Promise(requestAnimationFrame);
    document.querySelector('.choice-card[data-mutation="ice-lance"]').click();
    for (let i = 0; i < 900 && !document.querySelector('.cf-handling'); i++) await new Promise(requestAnimationFrame);
    await new Promise(resolve => setTimeout(resolve, 900));
  },
});

const clear = size => ({
  id: `r40u-clear-cold-mixed-${size}`, state: 'reward', viewport: SIZES[size], diagnosticOnly: true, required: ['.room-record .cf-chip[data-mixed] .cf-part[data-outcome="freeze"]', '.room-record .cf-chip[data-mixed] .cf-part[data-outcome="stagger"]'],
  setupArgument: MIX,
  setup: async lesson => {
    const d = window.__containmentDebug;
    await d.stageDraft({source: 'flight-deck', forceStationLive: true, depth: 4, kit: {dash: 'evade', tactical: 'cryo-nova'}, stationCards: ['return-pad'], offerKey: 'cold-crossing'});
    for (let i = 0; i < 900 && !document.querySelector('.choice-card[data-mutation]'); i++) await new Promise(requestAnimationFrame);
    // The banner reads the lessons when the screen redraws; a credit change makes it redraw.
    d.game.setUnreadLessons([lesson]);
    d.game.combat.setCredits(d.game.combat.snapshot.credits + 1);
    d.refresh();
    await new Promise(resolve => setTimeout(resolve, 1100));
  },
});

const ending = (status, size) => ({
  id: `r40u-ending-${status}-i-open-${size}`, state: status, viewport: SIZES[size], diagnosticOnly: true, allowPanelScroll: true,
  required: ['.result-details[open] > summary > kbd', '[data-repeat] .cf-part[data-outcome="freeze"]'],
  nativeKeys: [['i', 0]], setupArgument: {status, lesson: MIX},
  setup: async ({status, lesson}) => {
    const d = window.__containmentDebug;
    await d.stageFlightDeck(true);
    d.game.lastProtocolOutcomes['cold-crossing'] = 5125; // Froze 1, staggered 1 in lane
    d.game.setUnreadLessons([lesson]);
    d.game.status = status;
    d.refresh();
    for (let i = 0; i < 900 && !document.querySelector('.result-details'); i++) await new Promise(requestAnimationFrame);
    await new Promise(resolve => setTimeout(resolve, 900));
  },
});

export const R40U_SCENARIOS = [
  ...['1920', '1280', '900', '480'].map(cache),
  ...['1920', '1280', '900', '480'].map(form),
  ...['1920', '1280'].map(clear),
  ...['dead', 'complete'].flatMap(status => ['1920', '1280'].map(size => ending(status, size))),
];
