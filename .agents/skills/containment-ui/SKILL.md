---
name: containment-ui
description: Maintain Containment's desktop game UI, original SVG marks, perk diagrams, animated rarity frames, in-engine interface artwork and keyboard interactions. Use when designing or reviewing the game's menus, HUD, reward screens, shop, pause or endings.
---

# Maintain the Containment interface

Work from the repository root. Read [AGENTS.md](../../../AGENTS.md) for the current desktop controls, capture hooks and simulation boundary. Start with a production capture of the state you are changing. Retain the same fixture, seed, viewport, graphics tier and saved-run state for the comparison.

## Art direction and type

The title puts the pressure door behind the menu and leaves the encounter to the right. Use the same light hierarchy elsewhere. Use Barlow Condensed Bold for the main decision and Barlow for explanations and values. Use tabular numerals for quantities. The fonts and license live in `public/fonts`. The wordmark and winged difficulty badges are original paths in `src/ui/icons/insignia.ts`.

Use `src/ui/styles/tokens.css` for the palette. Warm paper carries the heading, filled orange indicates the next action or selection, and an ivory outline shows keyboard focus independently. Division colour describes the ability. Rarity describes the offer. Keep those signals distinct even when Ordnance and Experimental appear together. In a row of cards, align the image edges, class line and names. Reserve equal header height for cards with and without a key binding.

## Draw symbols that read during play

- Draw a solid silhouette in the 32 × 32 viewBox in `src/ui/icons/marks.ts`. Use `currentColor` with even-odd cuts. Make neighbouring abilities differ by outline. Try the mark at 16 px in the build strip, on the action bar and at card size.
- Wire the ID through `src/ui/icons/index.ts`. An unknown ID falls back to the warning glyph. Check the actual alias, the installed icon, the incoming and outgoing swap pair and the loadout. Give the containing control its accessible name.
- Use `src/ui/formGlyphs.ts` for handling alternatives. Show the difference between the two trajectories even with the labels covered.

## Illustrate the mechanic

Read the ability or boon definition, its trigger and its result before drawing. In `src/ui/screens/abilityVignettes.ts`, reuse the overhead suit and crawler in the 200 × 84 coordinate system. Keep actor scale constant across a set. Use a faded starting pose and a dashed path for travel, solid arrows for displacement, a solid boundary for the affected area and the brightest burst for damage. Anchor numbered circles and digits to the same local origin.

For Flashfire, show both the shove and the detonation. For Thermal Shock, show the chilled, burning target and the resulting blast. For enhancements, use the same camera and actor positions in both halves of the shop comparison. Check `abilityVignette`, `cardDiagram`, `supplyTransformation` and the loadout together. Reserve the in-game still and exact numbers for Details. A small diagram should still explain the result without its caption.

Use the same offered form for copy and drawing. Review the base card, the two-form offer and the subsequent Fit screen. A cracked shield only belongs on the heavy-hit version of Shock Absorber. Read the equipped dash capacity before adding the Reserve Thruster pip. Show chill with small stack marks and reserve the ice shell for a freeze. Glacier crosses the direction of travel.

## Preserve the reward moment

The animated rarity progression is an intentional player preference. Keep it when simplifying surrounding UI.

| Offer | Material and motion |
| --- | --- |
| Standard | Matte, with a quiet edge |
| Enhanced | Teal edge and soft light, with a brighter pass on focus |
| Prototype | Cool foil, violet and cyan rim, drifting light and a moving reflection |
| Cross-link and Singular | Prototype treatment with Division colours. The partner contributes the opposing light on a Cross-link |
| Experimental | Gold frame, double glow, amber highlights, sweep and four glints |

Keep geometry in `styles/card-face.css`, materials in `styles/card-rarity.css`, decorative markup in `cardFace.ts`, and the deal, hover and pick choreography in `rewardJuice.ts` and `styles/reward-juice.css` under `src/ui`.

- Draw thicker frames outwards. Keep persistent foil and motes under the drawing, attenuate them near the centre, and fade moving light before the description. Preserve the Division ink on a gold card. Make hover intensify the existing halo and keep the Repeat ring.
- Watch a complete idle cycle and a fast pick during the deal. Check mouse tilt, keyboard focus and the static reduced-motion appearance. The pick must remain immediate.
- Opening Details makes the inspected card static so its content can fill the row. Suppress every card's decorative layers there. Compare offers with the arrow controls, scroll a long description, and close with I or Esc. Holding Alt for a quick look must never spend a pick.

## Stage and maintain artwork

Use the game's models and renderer for new interface plates. Set composition, camera, light and pose in the matching book under `scripts/nextgen/studio/books`. Check recognisability at the final crop. Keep hands, faces and silhouettes clear of text and keycaps. Review the dark values under the actual overlay.

For a new study, build the game, stage the shot into an isolated folder and inspect it before updating the runtime assets. For example, run the following for Twin Glacier.

```sh
npm run build
node scripts/nextgen/studio.mjs --only='^reward-twin-glacier$' --out=artifacts/ui-study
```

Publish the approved shot and its matching manifest entry in `public/assets/ui/studio`. Preserve the other entries, filenames, byte counts and third-party credits. Check the mapping through `src/ui/rewardArt.ts` or `src/ui/studioArt.ts` and rebuild. The five registered title layers are a separate Blender staging of game models. Follow the [cover and ending rebuild notes](../../../public/assets/ui/u10/README.md) to keep parallax registration, static fallbacks and the transmission intact.

Refresh the cover and ending after a model change. For Details, choose an illustration by ability or boon ID. If there is no accurate plate, let the mechanic diagram fill the space. Inspect the Field Infirmary at sector 12 with Pilgrim Pylon and Ember Relay. Both units must stand on the rendered floor. Show the upgrade's measured stat change for an owned augment. Reserve the installation comparison for the free choice.

## Interaction and visual review

Keep the native action and checkpoint rules authoritative. Use `gameAdapter.ts` for presentation data. Review Continue with and without a save, disabled stock at zero credits, a resource already filled by free supplies, and a pending free augment. Keep prices and reasons visible. Verify keyboard travel and focus return without a mouse. Check the combat dock under threat fade, a low-health warning and marine clearance. Critical figures retain their local opaque backing.

Start a Cache comparison with Tab on one card and the pointer on another. Open Details with I, compare, then press Esc and Space. Confirm the last reviewed card was taken. Repeat with Alt held, the footer control and a resized window. Keep draft identity separate from `data-deal`, which owns animation state. Check diagram size at 800 and 801 pixels high.

At 1280 × 720, keep the shop exit or mandatory choice prompt visible while stock scrolls. Buy an upgrade with the keyboard and check the next focus target. Review the Infirmary at full health and when short on credits. Check both HUD text sizes, including an empty slot, a hazard and a cooldown. Keep dock type changes local so projected world positions stay accurate.

Use the project's existing tools. Select relevant scenes from [the capture guide](../../../scripts/nextgen/README.md). Run recovery last in its batch because its confirmation screen deliberately persists.

```sh
npm run build
npm run capture -- --label=cards --width=1440 --height=810 --scenarios=cache-starting,cache-division,cache-experimental,cache-crosslink,cache-singular,u4-boon-inspect,gunnery-cache-links
npm run capture -- --label=expedition --width=1280 --height=720 --scenarios=title,difficulty-liaison,shop,shop-augments,hud-mixed-kit,pause,results,complete-fixture,f2-recovery
npm run playtest -- --rig=arc --seed=1729
npm run bench
```

Also review a 1920 × 1080 desktop and a resized window. Inspect the captured PNGs at native size for focus, clipped content and alignment, then at 480 × 270 for silhouette and tier hierarchy. The thumbnail is a review aid. Use the native campaign to check play and the real-time benchmark for timings. Keep matched before and after examples for the player, with a motion sample for animated rewards.
