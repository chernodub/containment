import { conflictingAugment, TRANSFORMATIVE_AUGMENT_IDS } from '../abilities/augmentCatalog';
import { isScalableBoon, BOON_STATS, statLines } from '../roguelike/boonStats';
import { addMutation } from '../roguelike/builds';
import { DIVISIONS, LIVE_BOON_IDS, MAX_LEVEL, WEAPON_CORES, boonMeta, potencyOfRank, requirementsMet, withRank } from '../roguelike/divisions';
import { MUTATION_CATALOG } from '../roguelike/mutationCatalog';
import type { BuildState, MutationId, RarityTier } from '../roguelike/types';
import { openingRoll } from '../waves/authoredEncounters';
import { Battery, FUSIONS, MOUNTS, mountOffer } from './arsenal';
import type { InfiniteOffer } from './types';

const families = { breacher: 'kinetic', pyro: 'pyro', cryo: 'cryo', arc: 'arc', logistics: 'recovery' };
const artAliases: Partial<Record<MutationId, string>> = {
  'gravity-anchor':'universal', 'impact-thruster':'reserve-thruster', 'blitz-reset':'tactical-salvage',
  'shock-absorber':'cryo', 'volatile-remains':'demolition', 'shattershot':'executioner', 'scavenger':'wildfire', 'ball-lightning':'cycling',
  'storm-network':'twin-pylon', 'arc-filament':'cycling', 'zero-kelvin':'shard-harvest', 'firestorm':'meltdown-core', aftershock:'demolition',
};
// Room-limited restores and swap lessons have poor value on a single, endless deck.
const campaignOnly = new Set<MutationId>(['phase-drain', 'breach-harvest', 'adrenaline-surge', 'crossfire', 'flash-vent']);
type Choice = InfiniteOffer & { mutation?: MutationId };
type Pool = { offer: Choice; weight: number; group: 'weapon' | 'pair' | 'infusion' | 'augment' | 'link' | 'support' | 'evolution' | 'transform' };

function nativeOffer(id: MutationId, elite: boolean, previous?: Choice): Choice {
  const def = MUTATION_CATALOG[id], meta = boonMeta(id);
  const special = meta.class === 'singular' || meta.class === 'crosslink';
  const tier: RarityTier = special ? 3 : !isScalableBoon(id) ? 0 : elite ? 2 : previous?.tier ?? (def.rarity === 'rare' ? 1 : 0);
  const rank = (previous?.rank ?? 0) + 1;
  const potency = potencyOfRank({ tier, level: rank });
  const stat = statLines(BOON_STATS[id], potency).find(s => s.scaled);
  const old = previous && stat && statLines(BOON_STATS[id], potencyOfRank({ tier: previous.tier, level: previous.rank })).find(s => s.key === stat.key);
  const units = stat?.unit === 'pct' ? '%' : stat?.unit === 'ms' ? 's' : stat?.unit === 'units' ? ' units' : '';
  const format = (n: number) => stat?.unit === 'ms' ? Math.round(n) / 1000 : Math.round(n * 100) / 100;
  const detail = stat ? ` ${stat.label[0].toUpperCase() + stat.label.slice(1)} ${old ? format(old.value) + ' → ' : ''}${format(stat.value)}${units}.` : '';
  return { key: id, mutation: id, name: def.name, category: special ? meta.class === 'singular' ? 'Capstone' : 'Cross-link' : DIVISIONS[meta.division].short,
    rank, tier, art: artAliases[id] ?? (def.abilityOnly ? id : families[meta.division]),
    description: (def.whatChanges || def.description) + detail + (def.tradeoff && def.abilityOnly ? ' ' + def.tradeoff : '') };
}

export class InfiniteDraft {
  readonly battery = new Battery();
  private picks = new Map<string, Choice>();
  private previous: readonly string[] = [];
  private rolls = 0;
  private canRedraw = false;
  get canReroll() { return this.canRedraw; }
  private draw: readonly Choice[] = [];
  get offers(): readonly InfiniteOffer[] { return this.draw; }
  private loadout: readonly InfiniteOffer[] = [];
  get owned() { return this.loadout; }
  rank(key: string) { return this.picks.get(key)?.rank ?? 0; }

  deal(seed: number, build: BuildState, elite: boolean, redraw = false) {
    let pool: Pool[] = [];
    const occupied = MOUNTS.filter(key => this.rank(key));
    const needed = occupied.map(key => FUSIONS[key]);
    const links = build.mutations.filter(id => boonMeta(id).class === 'crosslink').length;
    for (const key of MOUNTS) {
      const rank = this.rank(key) + 1;
      if (rank === 1 && occupied.length >= 2 || rank > 4) continue;
      if (rank === 4 && (!elite || !build.mutations.includes(FUSIONS[key]))) continue;
      const offer = mountOffer(key, rank, MUTATION_CATALOG[FUSIONS[key]].name);
      pool.push({ offer, weight: rank > 1 ? 5 : 2, group: rank === 4 ? 'evolution' : 'weapon' });
    }
    for (const id of LIVE_BOON_IDS) {
      const def = MUTATION_CATALOG[id], conflict = conflictingAugment(id);
      const previous = this.picks.get(id);
      if (previous && (!isScalableBoon(id) || previous.rank >= MAX_LEVEL)) continue;
      if (campaignOnly.has(id) || def.rig && def.rig !== build.rig ||
          conflict && build.mutations.includes(conflict) || !requirementsMet(id, build)) continue;
      const meta = boonMeta(id);
      const link = meta.class === 'singular' || meta.class === 'crosslink';
      const transform = TRANSFORMATIVE_AUGMENT_IDS.some(key => key === id);
      if (!elite && (link || transform)) continue;
      if (meta.class === 'crosslink' && links >= 2 || link && previous) continue;
      const infusion = WEAPON_CORES.includes(id);
      // The starting rig and two mounts define the elemental pool for this run.
      if (infusion && meta.division !== build.rig && !needed.includes(id)) continue;
      const weight = previous ? 1.5 : needed.includes(id) ? 10 : link ? 6 : infusion || def.rig ? 2.5 : 1;
      const group = link ? 'link' : transform ? 'transform' : !infusion ? 'augment'
        : !previous && needed.includes(id) ? 'pair' : 'infusion';
      pool.push({ offer: nativeOffer(id, elite, previous), weight, group });
    }
    const support = (key: string, name: string, art: string, limit: number, text: (rank: number) => string) => {
      const rank = this.rank(key) + 1;
      if (rank <= limit) pool.push({ group: 'support', weight: 2, offer: { key, name, category: 'Support',
        rank, tier: elite ? 2 : 0, art, description: text(rank) } });
    };
    support('magnet','Tractor Field','universal',3,n => `Pull in XP shards from ${190 + n * 85} units away. Increase movement speed by ${n * 6}% total.`);
    support('relay','Fast Relay','drive-dynamo',5,n => `Dash, tactical and power recharge ${n * 16}% faster in total.`);
    support('loader','Drum Feed','slide-loader',4,n => `Reload ${n * 15}% sooner. Gain ${n * 25}% more magazine capacity in total.`);
    support('plating','Reclaimer','recovery',4,n => `Every 15th kill restores ${n} armor. Gain 20 armor now.`);
    support('bore','High Calibre','kinetic',12,n => `All gun damage increases by ${n * 15}% in total.`);
    // Late runs retain three useful choices even after exhausting the permanent pool.
    if (pool.length < 3) {
      const supply = (key: string, name: string, art: string, description: string) =>
        pool.push({ group: 'support', weight: 2, offer: { key, name, category: 'Supply',
          rank: 1, tier: 0, art, description, instant: true } });
      supply('repair', 'Trauma Kit', 'recovery', 'Repair 35 health and restore 35 armor.');
      supply('cache', 'Ordnance Drop', 'demolition', 'Refill grenades and restore 50 armor.');
      supply('drive', 'Power Cell', 'cycling', 'Charge Overdrive and restore 20 health.');
    }

    this.canRedraw = !elite && pool.length >= 6;
    if (redraw) pool = pool.filter(c => !this.previous.includes(c.offer.key));
    const choices: Choice[] = [];
    const roll = ++this.rolls;
    const take = (...groups: Pool['group'][]) => {
      const eligible = pool.filter(c => !groups.length || groups.includes(c.group));
      if (!eligible.length) return;
      const distinct = eligible.filter(c => choices.every(t => t.art !== c.offer.art));
      const candidates = distinct.length ? distinct : eligible;
      const weights = candidates.map(c => c.weight * (this.previous.includes(c.offer.key) ? .18 : 1));
      let point = openingRoll(seed, roll, 0x69746d + choices.length) / 4294967296 * weights.reduce((sum, w) => sum + w, 0);
      const selected = candidates.find((_, i) => (point -= weights[i]) <= 0) ?? candidates[0];
      choices.push(selected.offer);
      pool.splice(pool.indexOf(selected), 1);
    };
    if (elite) {
      take('evolution');
      take('transform');
      take('link');
      if (choices.length < 3) take('pair');
      if (choices.length < 2) take('augment', 'infusion');
    } else {
      take('weapon');
      take('pair', 'infusion', 'augment');
    }
    if (choices.length < 3) take(elite ? 'augment' : 'support');
    while (choices.length < 3 && pool.length) take();
    this.previous = choices.map(c => c.key);
    this.draw = choices;
  }

  claim(index: number, build: BuildState): BuildState {
    const card = this.draw[index];
    if (card.mutation) {
      const id = card.mutation;
      if (card.rank === 1) build = addMutation(build, id);
      if (isScalableBoon(id)) build = withRank(build, id, { tier: card.tier, level: card.rank });
    }
    for (const key of MOUNTS) if (key === card.key) this.battery.ranks[key] = card.rank;
    if (!card.instant) {
      this.picks.set(card.key, card);
      this.loadout = [...this.picks.values()];
    }
    this.draw = [];
    return build;
  }
}
