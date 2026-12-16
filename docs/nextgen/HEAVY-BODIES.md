# Heavy bodies

Owner's complaint: ragdolls look fake and units have no weight. This document is the shared
contract for the fix. Constants and event types live in `src/render/physics/bodyTypes.ts`.

## What was wrong

1. Most kills played an authored clip to its last frame and only then reached Rapier, with
   damping 3.2 / 4 and no lift. Physics had nothing left to do.
2. A launched corpse spun as one frozen pose. After landing, every `sync-corpse` teleported the
   ragdoll and zeroed its horizontal speed.
3. Every bone weighed the same, every joint hinged on world X, the shot pushed all bones equally.
4. The launch arc implies about 48 m/s² of gravity, the ragdoll fell at 9.81, and upward speed was
   clamped to 1.2 m/s, so nothing could bounce.
5. Corpses ignored one another and later explosions.
6. Living targets tipped as one rigid block, or played the same masked clip, whatever they weighed.
7. Each death rescanned the whole skin, and every limb paid 28 solver iterations plus CCD.

## The feeling

A body is a heavy bag of parts with one dense core. The struck part moves first, the core follows
late, the limbs follow last. The core lands once, loudly. Limbs and head slap down after it.
Then it is still.

- **Crawler, 35 kg**: swatted. Legs fling, it cartwheels, rebounds once, skids.
- **Stalker, 70 kg**: whipped. The spine folds around the hit and the head trails.
- **Spitter, 95 kg**: a wet sack. The belly leads and everything else is dragged by it.
- **Carrier, 190 kg**: the brood sacs keep moving after the body stops.
- **Brute, 420 kg**: a wall giving way. It loses its legs first, hangs for a beat, then the chest
  comes down. Rifle rounds shudder the plate, never the stance. No rebound.
- **Marine, 115 kg**: armour and a person inside it. Knees, hip, shoulder.

Weight is contrast. If everything flies, nothing is heavy. Do not solve "heavy" with more shake.

## Targets, read from `scripts/nextgen/bodylab.mjs`

| Readout | Target |
| --- | --- |
| Lethal hit to first visible buckle | 2 frames or fewer |
| Grounded kill, core reaches deck | crawler .20-.35 s, stalker/spitter .30-.50 s, carrier .45-.65 s, brute .60-.85 s in two beats |
| Airborne articulation (RMS) | at least .35 rad for launched light bodies |
| Core rebound | crawler 6-14% of apex, stalker/spitter up to 8%, carrier/brute none visible |
| Rest after first core contact | light under 1.2 s, heavy under .9 s; no creep or jitter |
| Single-frame torso jump beyond velocity | under .05 m, including each handoff |
| Penetration below deck | under .03 m at rest |

## Performance ceiling

Measured with `bodylab --bench` on the same machine against the baseline, both tiers:
`update` p95 and p99, `add` p95 and max, whole-frame CPU p95 and heap growth must all be at or below
baseline. Better physics is paid for by cached body plans, fewer iterations, CCD only where a core
moves fast, and no per-frame allocation. No new draw calls per corpse, no new shader programs in combat.

## Boundaries

- The simulation is untouched: damage, launch speed, travel, timing, balance, saves and RNG. Visuals
  read `GameEffect`, `game.flight(id)` and `sync-corpse`; they never write back.
- While a launch is live the simulated body owns horizontal travel. The visible core stays within
  .6 m of it and hands over without a pop.
- Rifle hits stay grounded with no camera kick and no impact pause (owner decision, #93).
- Reduced motion keeps the collapse and drops the flinging, shake and secondary bounce.
- Every invariant under "Actor and corpse persistence" in AGENTS.md still holds.
- No automated tests and no CI gates.

## Ownership

| Stream | Owns | In `DepthRenderer.ts` |
| --- | --- | --- |
| A. Ragdoll core | `DeathRagdolls.ts`, `physics/*`, `damage/LooseParts.ts` | `startDeaths`, `updateCorpses`, corpse and marine-death calls |
| B. Living reactions | `motion/EnemyMotion.ts`, `AuthoredEnemyMotion.ts`, `MotionEvents.ts`, `Tumble.ts`, new `motion/HitSprings.ts`, marine `hit` | the per-enemy sync loop and `tumble` |
| C. Impact feedback | new `vfx/BodyImpacts.ts`, `AttackEffects.ts` landing and wall-slam, `game/audio/*`, `ui/feel.ts` | `effect()` dispatch, camera kicks, `onContact` wiring |

`models.ts` is shared: keep edits to the lines your stream needs. Streams never edit each other's files.
