/** Native attack dimensions shared with read-only presentation; no hit decision depends on visuals. */
export const ENEMY_ATTACK_SHAPES=Object.freeze({
 chargeSpeed:330,
 chargeDurationMs:650,
 spitterProjectileSpeed:260,
 spitterProjectileLife:3,
 spitterProjectileRadius:9,
});

/** A Gore ram launches from a planted stance. Other ranks retain the
 * Warden's stride, acceleration and opening-exchange timings. */
export function chargeSpeed(family: string) {
  return family === 'ram' ? 440 : ENEMY_ATTACK_SHAPES.chargeSpeed;
}

export function chargeReach(family: string) {
  return chargeSpeed(family) * ENEMY_ATTACK_SHAPES.chargeDurationMs / 1000;
}
