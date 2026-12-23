import { boonMeta, potency, rankOf, resonant } from './divisions';
import { handlingOf, isHandlingId, type HandlingForm } from './handlingVariants';
import type { BuildState, MutationId, RarityTier } from './types';

/** Presentation-only metadata attached to deterministic simulation GameEffects.
 * Never influences damage, collisions, RNG, or checkpoint serialization. */
export interface BoonVisualMeta {
  /** Exact active perk/boon/augment/capstone/station/legend ID (e.g. 'shattershot', 'thermal-shock'). */
  readonly id?: string;
  /** Owned rarity tier of the triggering boon (0 Standard .. 3 Experimental). */
  readonly rarity?: RarityTier;
  /** Owned rank/level (1..4+) or reaction tier (3 | 5). */
  readonly level?: number;
  /** Normalized potency multiplier from divisions.ts potency() (default 1.0). */
  readonly potency?: number;
  /** Handling form 'a' | 'b' for Amplifiers & Supports with handling variants. */
  readonly form?: HandlingForm;
  /** Current stack / chain / bounce / combo count. */
  readonly stacks?: number;
  /** True when the triggering boon belongs to a 3+ Division Resonance build. */
  readonly resonant?: boolean;
  /** Visual priority tier: 0 = status tick, 1 = minor proc, 2 = amp/evolution, 3 = cross-link/legend, 4 = singular/revive. */
  readonly tier?: 0 | 1 | 2 | 3 | 4;
}

const DEFAULT_TIER: Record<string, 0 | 1 | 2 | 3 | 4> = {
  support: 1,
  augment: 2,
  core: 1,
  amplifier: 2,
  weapon: 2,
  evolution: 2,
  crosslink: 3,
  legend: 3,
  singular: 4,
};

export type SignatureVisualTier = 2 | 3 | 4;
export const SIGNATURE_META: Readonly<Record<string, { readonly id: string; readonly tier: SignatureVisualTier }>> = Object.freeze({
  well: { id: 'black-hole', tier: 3 },
  collapse: { id: 'black-hole', tier: 4 },
  orbit: { id: 'wrecking-ball', tier: 3 },
  icicle: { id: 'weapon-rime', tier: 2 },
  wave: { id: 'weapon-rime', tier: 2 },
  sun: { id: 'second-sun', tier: 4 },
  twister: { id: 'fire-whirl', tier: 3 },
  meteor: { id: 'red-giant', tier: 3 },
  phoenix: { id: 'phoenix', tier: 4 },
  echo: { id: 'mirror-self', tier: 3 },
  fracture: { id: 'avalanche', tier: 3 },
  wire: { id: 'hive-mind', tier: 3 },
  pulse: { id: 'weapon-circuit', tier: 2 },
  turret: { id: 'ghost-gun', tier: 3 },
  thunder: { id: 'thunderhead', tier: 3 },
  rail: { id: 'railgun', tier: 3 },
  drive: { id: 'weapon-driver', tier: 2 },
  fuse: { id: 'weapon-fuse', tier: 2 },
  fire: { id: 'weapon-flare', tier: 2 },
  crack: { id: 'weapon-quake', tier: 2 },
  halo: { id: 'weapon-halo', tier: 2 },
  debt: { id: 'time-debt', tier: 4 },
  paid: { id: 'time-debt', tier: 4 },
  vault: { id: 'frost-vault', tier: 3 },
  steam: { id: 'cryo-pyro', tier: 3 },
});

/** Pure, deterministic helper reading owned rank/handling/potency/resonance from BuildState. */
export function buildBoonMeta(
  build: BuildState,
  id: string,
  overrides?: Partial<BoonVisualMeta>,
): BoonVisualMeta {
  const rank = rankOf(build, id);
  const mutId = id as MutationId;
  const info = Object.hasOwn(build, 'mutations') ? (() => {
    try {
      return boonMeta(mutId);
    } catch {
      return undefined;
    }
  })() : undefined;
  const isResonant = info ? resonant(build, info.division) : false;
  const form = isHandlingId(id) ? handlingOf(build, id) : undefined;
  const baseTier = info ? (DEFAULT_TIER[info.class] ?? 1) : 1;
  return {
    id,
    rarity: overrides?.rarity ?? rank.tier,
    level: overrides?.level ?? rank.level,
    potency: overrides?.potency ?? potency(build, id),
    ...(overrides?.form ?? form ? { form: overrides?.form ?? form } : {}),
    ...(overrides?.stacks !== undefined ? { stacks: overrides.stacks } : {}),
    resonant: overrides?.resonant ?? isResonant,
    tier: overrides?.tier ?? baseTier,
  };
}
