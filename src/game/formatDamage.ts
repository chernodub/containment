// Initialize locale data during loading so the first hit doesn't pay for it.
const damageNumbers = new Intl.NumberFormat('en-US');

/** Preserve positive fractional hits in player-facing combat text. */
export function formatDamage(amount: number): string {
  return amount > 0 && amount < 1 ? '<1' : damageNumbers.format(Math.round(amount));
}
