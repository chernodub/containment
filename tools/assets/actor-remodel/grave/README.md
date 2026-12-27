# Graveback sculpting guide

> The [Tide guide](../tide/README.md) covers the current brood. This guide describes the earlier studies, shared sculpt and baking tools, and retained pod and legacy Queen.

The approved Brute began with two visual studies. The low weight through the front limbs comes from [gorilla postures](https://nationalzoo.si.edu/animals/news/gorilla-youngster-moke-leaving-national-zoo-heres-why-it-matters). The staggering of the dorsal mantle comes from [pangolin scales](https://animals.sandiegozoo.org/animals/tree-pangolin). Find a comparable structural cue for each species. No photographs are packed into the game.

| Sculpt | Reference | What must read from above |
| --- | --- | --- |
| `brute.py` | Gorilla and pangolin | Ivory knuckles on both sides, a one-sided hammer or a vaulted mantle. All share the hooked tusks. |
| `crawler.py` | [Tiger beetle](https://insectenvironment.com/f/tiger-beetles-the-deadliest-insect-sprinters) | Low abdomen and open scissors at the leading edge |
| `stalker.py` | [Orchid mantis](https://lovelyinsects.myshopify.com/products/hymenopus-coronatus-orchideenmantide) | High folded forelimbs with long serrated edges |
| `spitter.py` | [Frilled lizard](https://kids.nationalgeographic.com/wacky-weekend/article/aussie-animals) | Pleated fan around a recessed acid throat |
| `carrier.py` | [Giant isopod](https://www.southernfriedscience.com/now-more-than-ever-america-needs-an-ambassador-for-the-deep-sea/) | Heavy arch with the brood chamber visible between ribs |
| `matron.py` | [Horseshoe crab](https://www.skullsunlimited.com/products/real-horseshoe-crab-molt) | Broad mantle, radial feet and veined abdomen |
| `pod.py` | [Barnacles](https://oregonmarinereserves.com/2018/01/16/barnacles/) | Five lips that part at birth |
| `queen.py` | The Brute family stance | Low crown and a luminous exposed thorax. Legacy saves only. |

## Brute evolution

At 480×270 the body outline should tell the player which attack to watch. These are art names for the existing ranks. The in-game names, collision shapes and attack clocks stay the same.

- **Bonecrusher** (base) carries two rows of pale knuckles under exposed muscle. The gap under the chest should stay open as the right fist lifts and the left braces.
- **Siegebreaker** (elite) grows one dark hammer on the right, with a pale striking face. Keep the bevel on the claw joint and the overlapping guards on the forearm so the blow follows the existing strike.
- **Graveback** (Warden) has an arched double row of shields, an extended brow and a single luminous seam on the ram. Keep the leading vertex of the furnace mask on the upper lip for the charge spill.

Rebuild the three current models together with `node tools/assets/actor-remodel/tide/build.mjs --only=brute`. Use `brute-base brute-elite warden` in the studio study below.

## Shape before detail

1. Inspect the existing inverse bind matrices and contact poses. In Blender start empty. Work in bind coordinates with +X forward and +Z up. The exporter handles family scales and axis conversions. Place shoulders, wrists, jaw hinges and load-bearing feet first.
2. Build large flexible forms with the fusion utilities in `anatomy.py`. Sweep closed sections for cutting edges, scutes and horns. Vary thickness and leave air between opposing forms. Use overlapping shell rows to describe a bend. Keep teeth and rigid growths attached to their parent joints. Blend weights through flexible joints.
3. Keep the brow blind. Check the mouth direction without emission. Use the brightest value for the native attack or brood organ. Keep semantic values constant over a triangle. Region units describe the surface and tens carry the separate emission mask.
4. `sculpt.py` selects the family and rank. `bake.py` unwraps and paints each surface, casts ambient occlusion rays, and derives the reduced mesh from the weighted sculpt. `pack.mjs` combines independent rank tiles on one material. Check the final GLB at both detail levels and inspect the back as well as the front.
5. [Rebuild the family](../molt/README.md). Judge the silhouette against a real deck during movement before committing to finer detail. Match framing and light for each comparison. Check the handoff from idle into attack, the moment of contact and the return to idle.

Original geometry, weights and authored maps use the repository MIT license. Retained rig and animation attribution lives in [the character notice](../../../../THIRD_PARTY/Character-assets-NOTICE.md).

## Repeat the studio review

From the repository root, render named studies from the production build. Omit the names to include the full current roster. Pass `queen` separately to inspect the legacy form. Use a fresh output directory for each comparison. The script writes a scene description to stdout and leaves the shipping manifest untouched.

```sh
mkdir -p artifacts/actor-review
node tools/assets/actor-remodel/studies.mjs stalker-base stalker-elite warden cryo rifle > artifacts/actor-review/study.json
node scripts/nextgen/studio.mjs artifacts/actor-review/study.json --out=artifacts/actor-review/views
```
