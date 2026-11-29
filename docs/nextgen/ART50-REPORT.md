# ART50 — "Lit ink": one visual language for actors and world

Lead: Claude Opus 5.5. Base: `main` 3482d926 (remodelled actors merged with the polished rooms). Branch `t3/cohesive-visual-art-direction`.

## What the player saw (assessment)

Assessed on the production build in headless Chromium (ANGLE Metal, 1920×1080), on High and Low, in ten story rooms
(calm and 12+ enemy busy fixtures), with a native lineup of every family and elite and the title, boon, reward and route screens.

1. **Two drawing languages.** The deck and architecture use GraphicSurface's banded light and heavy ink; the remodelled actors
   (marine, all Lacuna creatures, Matron, pod — every one ships `authoredActorFinish`) skipped that patch and rendered as
   smooth plain PBR. In busy rooms the Brutes read as glossy vinyl toys beside inked, flat-lit props.
2. **Room light owned actor identity.** Actor lighting carried the full hue of every room light. The Breacher marine was
   white and gold in Cryogenics and lavender in Communal Atrium and Overload Floor. The cause is the deck-level incident
   practical (`MachineEmitters`, intensity ≈113 at 0.5 m, lavender in the atrium, pale blue in Overload). The same Brutes
   were petrol in Relay Racks, near-black in Communal Atrium and lavender-blue in the orange reactor room.
3. **Heads, limbs and planes lost.** Actors receive no ambient. Out of a light pool the dark petrol shells, wine joints and
   black legs fell to one silhouette; inside a strong pool the Lambert gradient blew the shell toward pale grey. The Blender
   selection's petrol carapace, wine flexion and ivory hard points were readable in neither case.
4. **A half-grey world with no range.** Every room profile shares nearly identical value numbers. Mean calm-entry luma over ten rooms
   (sRGB, HUD included) sat in a narrow band: p10 ≈ 17, p50 ≈ 51, p90 ≈ 91, p99 ≈ 161. The title reaches 237.
   Rooms read as a translucent veil: little real darkness, few lit surfaces, colour spread evenly instead of living in light.
5. **Presentation.** The illustrated title cast is cel-shaded and outlined (the strongest statement of identity in the game)
   but its brown spined beast predates the petrol/wine brood. Boon cards use studio renders of the marine. HUD and menu
   chrome are consistent with each other.

Notes on code paths: the legacy BROOD/BRUTE flat-paint paths, the 0.25 creature value ceiling in `ActorSurface` and the
0.145 creature shoulder in the composite no longer affect any shipping creature (authored finishes write region 28, which
the composite exempts). They were left untouched; they still serve legacy saves and fallback assets.

## Visual target

- **One drawing language.** Every solid thing is an inked shape lit in broad bands from a light you can point to:
  shadow, half and lit values with short soft terminators. No smooth plastic gradients on actors, no unlit flat paint.
- **Identity holds in any room.** Lights set an actor's value; at most about a fifth of a light's hue reaches its albedo.
  Marine: white ceramic, graphite suit, rig accent, cyan visor. Brood: petrol shell, wine flexion, ivory hard points,
  amber photophores. Red-orange stays reserved for hostile intent.
- **Value hierarchy.** The marine's lit ceramic is the brightest matte surface in a frame. Creature shells sit darker with
  a lit back plane; their ivory and bone hard points take the full light. The deck between pools falls toward black.
- **Room character comes from light.** A room's colour lives in its pools, fixtures and lit walls; shadow goes neutral
  and deep. Depth comes from falloff, not haze.

## Implementation

| Surface | Change | Files |
|---|---|---|
| Authored actors (marine, five families and elites, Warden, Matron, pod) | "Lit ink" response in the shared authored finish. Each light breaks into three plateaus (shadow, half 0.56, lit 1.0) with narrow soft transitions. Diffuse light takes the albedo's hue with 22% of the light's colour; specular keeps 30% of its colour. Creatures: shell and tissue take a darker lit plateau (0.40) and shadow plateau (0.4× the marine's 0.20), while bright hard points (ivory, bone) keep the full response. Creature albedo chroma ×1.25 survives the filmic shoulder. Creature direct specular ×0.3 and reflections ×0.15 remove the vinyl sheen. A neutral overhead fill gives backs, heads and limb tops a plane outside light pools (marine 0.5, creatures 0.45, sides 0.12, albedo floor 0.05 in the surface's own hue). A thin cool edge on the key side of the silhouette (upper left on screen) keeps a facing direction in deep shadow. | `src/render/vfx/AuthoredActorFinish.ts`, `src/render/vfx/ActorSurface.ts` |
| World (deck, architecture, backdrop) | Value curve in the final composite on both tiers: below a display-linear pivot of 0.085 shade falls with exponent 1.26; above it lit surfaces open by ×1.28; chroma rises from 0.82 in shadow to 1.22 in light. Actors, hostile red-orange and hot emitters are excluded; title presentation is excluded. | `src/render/post/shaders.ts`, `src/render/post/PostPipeline.ts` |
| Fixture API | `__containmentDebug.artDirection` exposes the shared uniforms (`actorLitInk`, `actorLitInkHostile`, `actorLitInkFill`, `actorLitInkSurface`, `actorLitInkEdge`, `worldGrade`, `worldGradeChroma`); strength 0 reproduces the previous frame for same-pose comparisons. | `scripts/nextgen/debug.ts` |

Everything is uniform-driven: no new passes, render targets, textures, lights or draws; one extra program variant key on
authored actor materials (`:lit-ink-1`), compiled during the existing preparation warmup.

Tried and dropped: a shared transform of the LIGHT13 room profiles (deck lit ×1.12, unlit ×0.62, edge ×0.42, saturation
×1.35) changed no measurable pixel in the story rooms. Their decks take value from the room-specific deck systems, so
the change was reverted in favour of the composite curve.

## Evidence

Same seed, room, frame and fixture before and after (`npm run capture`, labels `art-before`/`art-after` and
`art-before-low`/`art-after-low`, 1920×1080, Apple M1 Pro / ANGLE Metal). The base build is 3482d926 served from a preserved dist.
Small gallery in `evidence/art50/`:

- [Busy combat at 480×270, six rooms](evidence/art50/heavy-480.webp)
- [Native-pixel crowds: Relay Racks, Overload Floor, Armory](evidence/art50/native-crowd.webp)
- [Native-pixel marine: Overload Floor and Communal Atrium](evidence/art50/native-marine.webp)
- [Calm room entries, High](evidence/art50/calm.webp)
- [Low tier, calm and busy](evidence/art50/low.webp)
- [Guardians: Warden in Armory, Matron in Swarm Junction (same-frame toggle on the final build, Arc rig)](evidence/art50/guardians.webp)

What changed on screen:

- **The marine keeps its identity.** The Breacher reads as white ceramic, graphite and gold in Cryogenics, Communal Atrium and
  Overload Floor on both tiers (before: lavender and near-black in the two warm rooms).
- **One brood palette across the route.** The same Brutes are petrol with wine joints, ivory hands and amber eyes in Relay
  Racks, Infested Workshop, Overload Floor and Armory (before: teal, dark green, lavender-blue, pale mint). The Warden
  turns from smooth navy to the same plated petrol as its Brute family, with its charge telegraph unchanged; the Matron
  keeps her shell and membrane bands. Lit plates break into broad facets instead of a vinyl gradient. Low now matches High: before, the busy Low Relay Racks showed black
  silhouettes where High showed teal.
- **Depth from light.** Shade between pools falls toward black and lit surfaces open. Mean calm-entry luma over the ten rooms (sRGB,
  HUD included) moved from p10/p50/p90/p99 ≈ 17/51/91/161 to ≈ 13/46/94/176. Lit areas carry more of the room's colour; the
  Overload corners go dark around the amber centre; the Relay Racks rack faces gain teal.

An independent GPT-6.2 Astra (high) review of the first final candidate confirmed the identity gain and reported three
regressions: lifted creature side planes merging forms in Armory and Relay Racks, glossy shoulder glints, and heads with no
facing in Communal Atrium's dark row. The shipped values answer those (darker creature shadow plateau and fill sides,
specular ×0.3/×0.15, key-side edge). The final busy frames above are from that build.

## Verification

- `npm run build` (tsc + Vite) passes.
- Captures: High 52 PNGs and Low 22 PNGs per build, zero page/console errors. `combat-heavy:service-shaft-landing` fails its
  "12 visible enemies" fixture guard with 10 enemies, identically before and after; it is a fixture packing limit, not
  a rendering change.
- Benchmark, matched: `npm run bench -- --rooms=relay-racks,infested-workshop --rigs=arc --repeat=3`, High and Low.
  The baseline ran twice (before and after the candidate) to control for host conditions.

| Build | Tier | Frame p50 | Frame p99 | >20 ms | CPU p50 | Draws | Combat compiles |
|---|---|---|---|---|---|---|---|
| 3482d926 (two runs) | High | 16.7 ms | 18.1–18.3 ms | 0.27–0.54% | 8.0–8.6 ms | 163–205 | 0 |
| this branch | High | 16.7 ms | 18.2–18.5 ms | 0.45–0.76% | 8.1–8.8 ms | 163–204 | 0 |
| 3482d926 (two runs) | Low | 16.7 ms | 18.0–18.3 ms | 0.00–0.35% | 7.3–7.9 ms | 149–191 | 0 |
| this branch | Low | 16.7 ms | 18.1–18.3 ms | 0.08–0.26% | 7.5–8.0 ms | 151–192 | 0 |

  Frames are capped at the display's 60 Hz on this machine, so this shows no measurable regression at the cap, not GPU
  headroom. An earlier "after" run measured 25 ms frames because a stray playtest runner shared the machine. It was
  discarded and rerun on a quiet host.
- Native playtest, `npm run playtest -- --rig=arc --seed=1729` (bot on real keyboard/mouse input): this branch cleared
  16 rooms and died in Shielding Gate; 0 errors, 0 defects. The same command on the base build cleared 12 rooms and died
  in Coolant Plant; 0 errors, 0 defects. Simulation is render-free, so the difference is run-to-run divergence of
  single-seed bot campaigns (as GP-POLISH also observed), not a balance effect.
- The measured build was 74313e12b. The final cleanup removed an unused metalness knob; a same-frame Relay Racks crowd
  render is byte-identical between the two builds.

## Limitations and next steps

- **Title art still teaches the old brood.** The illustrated title cast's foreground beast is brown with cream spines; the
  game now shows petrol and wine. It is a painted asset (`.title-key-art`); repainting it is the next presentation task.
- **Unlit creatures stay dark.** In Communal Atrium's unlit upper row the Brutes are near-black with only a faint top plane
  and key-side edge. That is consistent with "dark masses", but the room could use a source over that row.
- **The marine is small in a dense crowd.** Its identity is fixed, but at 480×270 its silhouette competes with large
  Brute backs (Overload Floor, Armory). A stronger marine signature (visor/helmet light shape) is a separate, testable step.
- **Combat markers share red.** The red marker at the marine's feet in busy fights matches the telegraph red. It was left
  unchanged and should be reviewed with the HUD/telegraph owners.
- **Ink outlines off on Low skips the composite.** That option renders forward without post, so the world value curve
  does not apply there (the actor response still does). Presets keep the composite on both tiers.
- **Deck value tables are unchanged.** The world curve is a composite-level grade. Per-room light sources (ROOM40's open
  items) remain the way to give specific rooms more authored light.
