// Declarative forced-combo matrix presets across all 8 evaluation suites (94 presets total).
// Every preset is validated via isValidBuildState inside sim-core.ts before combat starts.

const EVADE_KIT = { dash: 'evade' };

const DIVISION_KITS = {
  breacher: { dash: 'ram', tactical: 'seismic-slam', power: 'bulwark', overdrive: 'railbreaker' },
  cryo: { dash: 'frost-trail', tactical: 'cryo-nova', power: 'glacier', overdrive: 'whiteout' },
  pyro: { dash: 'afterburn', tactical: 'flashfire', power: 'napalm-charge', overdrive: 'meltdown' },
  arc: { dash: 'static-step', tactical: 'overload', power: 'tesla-pylon', overdrive: 'overclock' },
};

const DIVISION_CORES = {
  breacher: 'breacher',
  cryo: 'cryogenic',
  pyro: 'incendiary',
  arc: 'arc-filament',
};

const makeHandlingPairs = () => {
  const specs = [
    ['chain-reaction', 'breacher', EVADE_KIT],
    ['seismic-impact', 'breacher', EVADE_KIT],
    ['bull-rush', 'breacher', EVADE_KIT],
    ['ricochet-rounds', 'breacher', EVADE_KIT],
    ['implosion-grenade', 'breacher', EVADE_KIT],
    ['shattershot', 'cryogenic', EVADE_KIT],
    ['ice-lance', 'cryogenic', EVADE_KIT],
    ['glacial-wake', 'cryogenic', EVADE_KIT],
    ['scavenger', 'incendiary', EVADE_KIT],
    ['combustion', 'incendiary', EVADE_KIT],
    ['volatile-remains', 'incendiary', EVADE_KIT],
    ['fragmentation', 'incendiary', EVADE_KIT],
    ['ball-lightning', 'arc-filament', EVADE_KIT],
    ['aftershock', 'arc-filament', EVADE_KIT],
    ['crossfire', 'arc-filament', EVADE_KIT],
    // Support forms (5 pairs)
    ['breach-harvest', null, EVADE_KIT],
    ['phase-drain', null, EVADE_KIT],
    ['adrenaline-surge', null, EVADE_KIT],
    ['shock-absorber', null, EVADE_KIT],
    ['piercing-rounds', null, EVADE_KIT],
  ];
  const out = [];
  for (const [card, core, kit] of specs) {
    for (const form of ['a', 'b']) {
      out.push({
        id: `handling-${card}-${form}`,
        suite: 'handling',
        targetCard: card,
        pairId: card,
        form,
        rig: 'mixed',
        kit,
        mutations: core ? [core, card] : [card],
        handlingVariants: { [card]: form },
      });
    }
  }
  return out;
};

export const MATRIX_PRESETS = [
  // 1. Control baseline (1 preset)
  {
    id: 'neutral-control',
    suite: 'control',
    targetCard: null,
    rig: 'mixed',
    kit: EVADE_KIT,
    mutations: [],
  },

  // 2. Mono-Division full kits + Core + Singular (4 presets)
  {
    id: 'mono-breacher',
    suite: 'mono',
    targetCard: 'demolition-protocol',
    rig: 'breacher',
    kit: DIVISION_KITS.breacher,
    mutations: ['breacher', 'demolition-protocol'],
  },
  {
    id: 'mono-cryo',
    suite: 'mono',
    targetCard: 'zero-kelvin',
    rig: 'cryo',
    kit: DIVISION_KITS.cryo,
    mutations: ['cryogenic', 'zero-kelvin'],
  },
  {
    id: 'mono-pyro',
    suite: 'mono',
    targetCard: 'firestorm',
    rig: 'pyro',
    kit: DIVISION_KITS.pyro,
    mutations: ['incendiary', 'firestorm'],
  },
  {
    id: 'mono-arc',
    suite: 'mono',
    targetCard: 'storm-network',
    rig: 'arc',
    kit: DIVISION_KITS.arc,
    mutations: ['arc-filament', 'storm-network'],
  },

  // 3. Dash Fusions (6 presets — 2 boons from each Division for exact 2-vs-2 fusion)
  {
    id: 'fusion-arc-cryo',
    suite: 'fusions',
    targetCard: 'fusion:arc-cryo',
    rig: 'mixed',
    kit: { dash: 'static-step', tactical: 'cryo-nova', power: 'glacier' },
    mutations: ['arc-filament', 'superconductor'],
  },
  {
    id: 'fusion-arc-pyro',
    suite: 'fusions',
    targetCard: 'fusion:arc-pyro',
    rig: 'mixed',
    kit: { dash: 'static-step', tactical: 'flashfire', power: 'napalm-charge' },
    mutations: ['arc-filament', 'plasma-arc'],
  },
  {
    id: 'fusion-arc-breacher',
    suite: 'fusions',
    targetCard: 'fusion:arc-breacher',
    rig: 'mixed',
    kit: { dash: 'ram', tactical: 'overload', power: 'bulwark' },
    mutations: ['arc-filament', 'ground-fault'],
  },
  {
    id: 'fusion-breacher-cryo',
    suite: 'fusions',
    targetCard: 'fusion:breacher-cryo',
    rig: 'mixed',
    kit: { dash: 'ram', tactical: 'cryo-nova', power: 'glacier' },
    mutations: ['breacher', 'brittle-impact'],
  },
  {
    id: 'fusion-breacher-pyro',
    suite: 'fusions',
    targetCard: 'fusion:breacher-pyro',
    rig: 'mixed',
    kit: { dash: 'ram', tactical: 'flashfire', power: 'napalm-charge' },
    mutations: ['breacher', 'meteor-slam'],
  },
  {
    id: 'fusion-cryo-pyro',
    suite: 'fusions',
    targetCard: 'fusion:cryo-pyro',
    rig: 'mixed',
    kit: { dash: 'frost-trail', tactical: 'flashfire', power: 'napalm-charge' },
    mutations: ['cryogenic', 'thermal-shock'],
  },

  // 4. Handling A vs B Pairs (40 presets = 20 pairs)
  ...makeHandlingPairs(),

  // 5. Legends (10 presets)
  { id: 'legend-black-hole', suite: 'legends', targetCard: 'black-hole', rig: 'breacher', kit: DIVISION_KITS.breacher, mutations: ['breacher', 'black-hole'] },
  { id: 'legend-wrecking-ball', suite: 'legends', targetCard: 'wrecking-ball', rig: 'breacher', kit: DIVISION_KITS.breacher, mutations: ['breacher', 'wrecking-ball'] },
  { id: 'legend-frost-vault', suite: 'legends', targetCard: 'frost-vault', rig: 'cryo', kit: DIVISION_KITS.cryo, mutations: ['cryogenic', 'frost-vault'] },
  { id: 'legend-time-debt', suite: 'legends', targetCard: 'time-debt', rig: 'cryo', kit: DIVISION_KITS.cryo, mutations: ['cryogenic', 'time-debt'] },
  { id: 'legend-second-sun', suite: 'legends', targetCard: 'second-sun', rig: 'pyro', kit: DIVISION_KITS.pyro, mutations: ['incendiary', 'second-sun'] },
  { id: 'legend-red-giant', suite: 'legends', targetCard: 'red-giant', rig: 'pyro', kit: DIVISION_KITS.pyro, mutations: ['incendiary', 'red-giant'] },
  { id: 'legend-phoenix', suite: 'legends', targetCard: 'phoenix', rig: 'pyro', kit: DIVISION_KITS.pyro, mutations: ['incendiary', 'phoenix'] },
  { id: 'legend-mirror-self', suite: 'legends', targetCard: 'mirror-self', rig: 'arc', kit: DIVISION_KITS.arc, mutations: ['arc-filament', 'mirror-self'] },
  { id: 'legend-thunderhead', suite: 'legends', targetCard: 'thunderhead', rig: 'arc', kit: DIVISION_KITS.arc, mutations: ['arc-filament', 'thunderhead'] },
  { id: 'legend-ghost-gun', suite: 'legends', targetCard: 'ghost-gun', rig: 'arc', kit: DIVISION_KITS.arc, mutations: ['arc-filament', 'ghost-gun'] },

  // 6. Live Edition-18 Station Links (13 presets)
  { id: 'station-ice-stitch', suite: 'stations', targetCard: 'ice-stitch', rig: 'cryo', kit: DIVISION_KITS.cryo, mutations: ['cryogenic'], stationCards: ['spotter-sight', 'ice-stitch'] },
  { id: 'station-bank-warrant', suite: 'stations', targetCard: 'bank-warrant', rig: 'breacher', kit: EVADE_KIT, mutations: ['breacher', 'ricochet-rounds'], handlingVariants: { 'ricochet-rounds': 'a' }, stationCards: ['spotter-sight', 'bank-warrant'] },
  { id: 'station-pilot-light', suite: 'stations', targetCard: 'pilot-light', rig: 'pyro', kit: DIVISION_KITS.pyro, mutations: ['incendiary'], stationCards: ['spotter-sight', 'pilot-light'] },
  { id: 'station-switchyard', suite: 'stations', targetCard: 'switchyard', rig: 'arc', kit: DIVISION_KITS.arc, mutations: ['arc-filament'], stationCards: ['spotter-sight', 'switchyard'] },
  { id: 'station-return-round', suite: 'stations', targetCard: 'return-round', rig: 'breacher', kit: EVADE_KIT, mutations: ['piercing-rounds'], stationCards: ['spotter-sight', 'return-round'] },
  { id: 'station-cold-crossing', suite: 'stations', targetCard: 'cold-crossing', rig: 'cryo', kit: DIVISION_KITS.cryo, mutations: ['cryogenic'], stationCards: ['return-pad', 'cold-crossing'] },
  { id: 'station-firebreak', suite: 'stations', targetCard: 'firebreak', rig: 'pyro', kit: DIVISION_KITS.pyro, mutations: ['incendiary'], stationCards: ['return-pad', 'firebreak'] },
  { id: 'station-kiln-door', suite: 'stations', targetCard: 'kiln-door', rig: 'pyro', kit: DIVISION_KITS.pyro, mutations: ['incendiary'], stationCards: ['survey-post', 'kiln-door'] },
  { id: 'station-rebound', suite: 'stations', targetCard: 'rebound', rig: 'breacher', kit: DIVISION_KITS.breacher, mutations: ['breacher'], stationCards: ['return-pad', 'rebound'] },
  { id: 'station-loop-current', suite: 'stations', targetCard: 'loop-current', rig: 'arc', kit: DIVISION_KITS.arc, mutations: ['arc-filament'], stationCards: ['return-pad', 'loop-current'] },
  { id: 'station-pile-driver', suite: 'stations', targetCard: 'pile-driver', rig: 'breacher', kit: DIVISION_KITS.breacher, mutations: ['breacher'], stationCards: ['survey-post', 'pile-driver'] },
  { id: 'station-cold-storage', suite: 'stations', targetCard: 'cold-storage', rig: 'cryo', kit: DIVISION_KITS.cryo, mutations: ['cryogenic'], stationCards: ['survey-post', 'cold-storage'] },
  { id: 'station-ground-wire', suite: 'stations', targetCard: 'ground-wire', rig: 'arc', kit: DIVISION_KITS.arc, mutations: ['arc-filament'], stationCards: ['survey-post', 'ground-wire'] },

  // 7. Weapon Evolution Cards (13 presets)
  { id: 'weapon-rime', suite: 'weapons', targetCard: 'weapon-rime', rig: 'cryo', kit: EVADE_KIT, mutations: ['cryogenic', 'weapon-rime'] },
  { id: 'weapon-flare', suite: 'weapons', targetCard: 'weapon-flare', rig: 'pyro', kit: EVADE_KIT, mutations: ['incendiary', 'weapon-flare'] },
  { id: 'weapon-sleet', suite: 'weapons', targetCard: 'weapon-sleet', rig: 'cryo', kit: EVADE_KIT, mutations: ['cryogenic', 'weapon-sleet'] },
  { id: 'weapon-circuit', suite: 'weapons', targetCard: 'weapon-circuit', rig: 'arc', kit: EVADE_KIT, mutations: ['arc-filament', 'weapon-circuit'] },
  { id: 'weapon-fuse', suite: 'weapons', targetCard: 'weapon-fuse', rig: 'pyro', kit: EVADE_KIT, mutations: ['incendiary', 'weapon-fuse'] },
  { id: 'weapon-driver', suite: 'weapons', targetCard: 'weapon-driver', rig: 'breacher', kit: EVADE_KIT, mutations: ['breacher', 'weapon-driver'] },
  { id: 'weapon-gravity', suite: 'weapons', targetCard: 'weapon-gravity', rig: 'breacher', kit: EVADE_KIT, mutations: ['breacher', 'weapon-gravity'] },
  { id: 'weapon-hail', suite: 'weapons', targetCard: 'weapon-hail', rig: 'cryo', kit: EVADE_KIT, mutations: ['cryogenic', 'weapon-hail'] },
  { id: 'weapon-fork', suite: 'weapons', targetCard: 'weapon-fork', rig: 'arc', kit: EVADE_KIT, mutations: ['arc-filament', 'weapon-fork'] },
  { id: 'weapon-halo', suite: 'weapons', targetCard: 'weapon-halo', rig: 'arc', kit: EVADE_KIT, mutations: ['arc-filament', 'weapon-halo'] },
  { id: 'weapon-prism', suite: 'weapons', targetCard: 'weapon-prism', rig: 'cryo', kit: EVADE_KIT, mutations: ['cryogenic', 'weapon-prism'] },
  { id: 'weapon-daybreak', suite: 'weapons', targetCard: 'weapon-daybreak', rig: 'pyro', kit: EVADE_KIT, mutations: ['incendiary', 'weapon-daybreak'] },
  { id: 'weapon-quake', suite: 'weapons', targetCard: 'weapon-quake', rig: 'breacher', kit: EVADE_KIT, mutations: ['breacher', 'weapon-quake'] },

  // 8. Division×Division Cross-links (12 presets)
  { id: 'xlink-thermal-shock', suite: 'crosslinks', targetCard: 'thermal-shock', rig: 'cryo', kit: { dash: 'afterburn', tactical: 'cryo-nova' }, mutations: ['cryogenic', 'thermal-shock'] },
  { id: 'xlink-flashover', suite: 'crosslinks', targetCard: 'flashover', rig: 'cryo', kit: { dash: 'afterburn', tactical: 'cryo-nova' }, mutations: ['cryogenic', 'flashover'] },
  { id: 'xlink-cold-circuit', suite: 'crosslinks', targetCard: 'cold-circuit', rig: 'cryo', kit: { dash: 'static-step', tactical: 'cryo-nova' }, mutations: ['cryogenic', 'cold-circuit'] },
  { id: 'xlink-superconductor', suite: 'crosslinks', targetCard: 'superconductor', rig: 'cryo', kit: { dash: 'static-step', tactical: 'cryo-nova' }, mutations: ['cryogenic', 'superconductor'] },
  { id: 'xlink-avalanche', suite: 'crosslinks', targetCard: 'avalanche', rig: 'cryo', kit: { dash: 'ram', tactical: 'cryo-nova' }, mutations: ['cryogenic', 'avalanche'] },
  { id: 'xlink-brittle-impact', suite: 'crosslinks', targetCard: 'brittle-impact', rig: 'cryo', kit: { dash: 'ram', tactical: 'cryo-nova' }, mutations: ['cryogenic', 'brittle-impact'] },
  { id: 'xlink-live-fuse', suite: 'crosslinks', targetCard: 'live-fuse', rig: 'pyro', kit: { dash: 'static-step', tactical: 'flashfire' }, mutations: ['incendiary', 'live-fuse'] },
  { id: 'xlink-plasma-arc', suite: 'crosslinks', targetCard: 'plasma-arc', rig: 'pyro', kit: { dash: 'static-step', tactical: 'flashfire' }, mutations: ['incendiary', 'plasma-arc'] },
  { id: 'xlink-comet-trail', suite: 'crosslinks', targetCard: 'comet-trail', rig: 'pyro', kit: { dash: 'ram', tactical: 'flashfire' }, mutations: ['incendiary', 'comet-trail'] },
  { id: 'xlink-meteor-slam', suite: 'crosslinks', targetCard: 'meteor-slam', rig: 'pyro', kit: { dash: 'ram', tactical: 'flashfire' }, mutations: ['incendiary', 'meteor-slam'] },
  { id: 'xlink-short-circuit', suite: 'crosslinks', targetCard: 'short-circuit', rig: 'arc', kit: { dash: 'ram', tactical: 'overload' }, mutations: ['arc-filament', 'short-circuit'] },
  { id: 'xlink-ground-fault', suite: 'crosslinks', targetCard: 'ground-fault', rig: 'arc', kit: { dash: 'ram', tactical: 'overload' }, mutations: ['arc-filament', 'ground-fault'] },
];

export const SUITE_NAMES = ['control', 'mono', 'fusions', 'handling', 'legends', 'stations', 'weapons', 'crosslinks'];

export function selectMatrixPresets({ suites, presetIds }) {
  let pool = MATRIX_PRESETS;
  if (presetIds?.length) {
    const wanted = new Set(presetIds);
    pool = pool.filter(p => wanted.has(p.id));
  } else if (suites?.length && !suites.includes('all')) {
    const wanted = new Set(suites);
    if (!wanted.has('control')) wanted.add('control'); // Always include neutral-control for divergence baseline.
    pool = pool.filter(p => wanted.has(p.suite));
  }
  return pool;
}
