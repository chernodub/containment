# Tooling and verification harnesses

Containment has no automated unit or assertion test suite; verification runs against the real production build (`dist/`) on desktop Chromium (keyboard + mouse) alongside deterministic simulation sweeps.

## Screenshot capture (`npm run capture`)

Captures staged production scenes (including the DOM HUD) at High graphics quality using full Chromium (`ANGLE Metal` on macOS, `GL` on Linux, SwiftShader only as final fallback) and saves PNGs, burst sprite sheets, `manifest.json`, and an embedded `index.html` contact sheet under `artifacts/nextgen/<label>/`.

```sh
npm run capture -- --label=review --scenarios=all
npm run capture -- --label=ui --scenarios=title,title-settings,starting-boon,reward,route,pause,dead,shop
npm run capture -- --label=berth --scenarios=headquarters,headquarters-armory,headquarters-perks,headquarters-restored,headquarters-archive
npm run capture -- --label=infinite --scenarios=infinite-setup,infinite-starting,infinite-manual,infinite-deck,infinite-freight,infinite-crossing,infinite-supply,infinite-hunt,infinite-draft,infinite-loadout,infinite-shop,infinite-surge,infinite-pause,infinite-results
npm run capture -- --label=combat --scenarios=combat-calm:armory,combat-heavy:armory --burst=6 --step-ms=150
npm run capture -- --label=perk-motion --scenarios=perk-arc,perk-arc-low,perk-cryo,perk-fire,perk-support,perk-support-reduced --burst=3 --step-ms=90
npm run capture -- --label=impact-review --scenarios=impact-fire,impact-ice,impact-ice-wall,impact-arc,impact-arc-infinite-low,impact-fire-reduced --burst=5 --step-ms=66 --sprite-width=480
npm run capture -- --label=meridian --scenarios=meridian-launch,meridian-sealed,meridian-thaw,meridian-rifle,meridian-vault-mara
npm run capture -- --label=compare --compare=before-label,after-label
```

Use `--scenarios=incident-facing:armory` for the live jammed rack. The I10 replay preserves a saved presentation from the retired carousel room and is excluded from `all`. To inspect it, build the original recording revision `95cfc6007ea4ecbedbff429e020de312fe80fec8` separately with `npm ci && npm exec -- vite build`. From the current checkout, point capture at that build and record its actual revision.

```sh
npm run capture -- --label=historical-armory --scenarios=i10-organic-armory-replay \
  --width=1920 --height=1080 --seed=1729 --dist=/absolute/path/to/old/dist \
  --dist-source-sha=95cfc6007ea4ecbedbff429e020de312fe80fec8
```

The `perk-*` scenes replay presentation events in a fixed camera for visual comparison. `perk-mine` and `perk-wake` use a native dash to create live sites. Use the campaign to verify actual triggers and damage.

The `impact-*` scenes stage a pack and prime the front enemy with one status. A single shotgun press drives the launch, collision and elemental reactions. The Low arc scene runs in Infinite.

Key flags:
- `--label=<name>`: output folder under `artifacts/nextgen/`.
- `--scenarios=<list>`: comma-separated scenario IDs from `scenarios.mjs` (supports `name:templateId`, e.g. `combat-calm:awakening-bay`, `ability:cryo-nova`).
- `headquarters` opens an empty Berth 13. The armory and perks views show Twin Feed equipped and two suit ranks. The restored and archive views load a previous-version profile with pinned exhibits. These captures illustrate the room. Play several runs in the same browser profile to check rewards and Continue.
- `--rooms=<list>`: override the 10 default rooms expanded by `all` or room scenarios.
- `--burst=<n>` / `--step-ms=<ms>` / `--sprite-width=<px>`: multi-frame simulation bursts and row-major sprite sheets.
- `--width=<px>` / `--height=<px>` / `--dpr=<n>`: desktop viewport (defaults `1920x1080`, DPR `1`).
- `--seed=<u32>` / `--build` / `--headed` / `--keep-going` / `--canvas-only`.
- `--compare=<labelA>,<labelB>`: builds a side-by-side `compare.html` from two existing capture manifests without launching Chromium.

All fonts must load from `public/fonts/`; CDN font requests, console/page errors, missing WebGL pixels, or primary HUD overlap/overflow fail the capture run.

The opt-in `meridian-*` excerpts in [meridian-scenarios.mjs](meridian-scenarios.mjs) pose specific moments on the actual maps. They stage the playhead, player start and camera. Combat framing diagnostics still apply on foot, including the walk to the case. A first-person view or close-up of a sleeper deliberately puts the marine outside the frame. Use a native run to check timing, clearance and transitions.

### Brood studies

```sh
npm run capture -- --label=brood --burst=1 --scenarios=c6-silhouettes:armory,brood-shoal-high:armory,brood-hunt-high:armory,brood-volley-high:armory,brood-siege-high:armory,brood-kiting-high:armory
npm run capture -- --label=specimens --scenarios=headquarters-specimens,headquarters-study,headquarters-elite,headquarters-guardian,pause-threats
```

The four group shots place both ranks on fixed marks. Together with `c6-silhouettes` they cover all 21 standard families. The kiting view stages a mixed pack. Replace `-high` with `-low` to see the same setups on Low. The archive views seed a local collection in the capture session. They use the actual headquarters controls and pause the turntable to show the pose. On attack takes, focus the frame slider and press Enter to inspect a release. The Viper has two marks. Use a native desktop campaign to inspect natural encounters, unlocks and damage.

For isolated ranks, chips, breaks, frozen limbs, swing poses and distance meshes see the [Tide sculpting guide](../../tools/assets/actor-remodel/tide/README.md).

## Native desktop playtest (`npm run playtest`)

Drives the production build through real Playwright mouse and keyboard inputs (`InputController`) from Title → Starting Cache → 20-room campaign. The bot chooses a card; the game itself deals the next draft's Cache when the card is claimed (there is no signal step). Leaving a supply or medical stop deals the next Cache the same way.

```sh
npm run playtest:smoke
npm run playtest -- --rig=cryo --seed=1729
npm run playtest -- --campaign --rig=arc --seed=1729 --label=meridian
npm run playtest -- --rig=arc --seed=2718 --rooms=6 --headed
npm run playtest -- --rig=breacher --seed=1729 --assisted --checkpoints
npm run playtest:sim -- --label=cohort --workers=2
npm run playtest:sim -- --label=random --rigs=mixed --policy=random --seed=1729
npm run playtest:sim -- --label=playstyle --rigs=mixed --policy=playstyle --seed=1729
npm run playtest:sim -- --label=weapons --rigs=mixed --policy=weapons --seed=1729
```

- `--rig=breacher|cryo|pyro|arc|mixed` selects a preferred Division, not an equipped preset. The sim and native batch also accept comma-separated `--rigs` and default to all four Divisions plus `mixed` (no preference). The individual native runner accepts either spelling for one preferred Division.
- `--policy=focused|random|playstyle|weapons` selects the shared draft policy. Focused prioritizes capstones and filling empty slots, then equipped augments and rarity. Random chooses cards from a separate run-seeded stream. Playstyle favors Division synergies. Weapons prioritizes weapon forms and Legends without pinning a recipe. Combat policy is unchanged.
- Both shoppers compare the live price and extra recovery after free supplies. The policy values a medkit for future use until it has two in reserve.
- `--exchange-marks=on|off` controls whether the bot reads exchange cues. Standard reads them by default. The older `absent` spelling now only turns off cue reading.
- `--grille-rule=default|off|on|release-only|staged-arc|staged-side` selects an explicit encounter variant for either runner. To reproduce the historical absent variant use `--exchange-marks=off --grille-rule=release-only`. Reports record cue reading, the effective rule and the override separately.
- `--seed=<u32>`, `--rooms=1..20`, `--label=<name>`.
- `--assisted`: 15% incoming damage for late-content reachability (kept separate from organic balance cohorts).
- `--checkpoints`: exercises reload + Continue rollback boundaries across screens.
- `--campaign` enables Meridian on the launch console. The desktop bot lets dialogue play, walks to each marked control, operates it with X, steers the dish with D and holds Y to turn the second key. Its report lists scenes and checkpoint status separately from combat time. The default expedition remains unchanged.
- `--resume-boundary=<room-clear.json>` inherits the original run’s story setting. A Meridian clear recorded before the reward returns to the start of that room’s quiet scene. A reward recorded at the manual controls still requires the player to turn the second key.
- `--legacy`: starts the supported v2 `reactor-vault` Queen graph via the guarded initializer.
- `--realtime`: observes normal `requestAnimationFrame` pacing (`playtest:smoke` and default `playtest` step fixed 60 Hz ticks with native held input).
- `npm run playtest:sim` (`scripts/nextgen/playtest/sim.mjs`): fast render-free deterministic simulation sweeps using the shared bot policy. Boon-system flags: `--hazard=never|healthy|always` (still accepted and ignored: wagers are retired and the game deals the Cache; receipts keep the `hazardTaken` and `hazardKind` fields for old reports), `--liaison=none|match`, `--preset` (start with the full kit), `--policy=random` (cards at random) and `--grant=<boon>@<sector>[,…]` (diagnostic: add a card the draft did not deal from that sector on, through the normal recipe check, to measure a card the bots rarely reach; the report lists what was `granted`). Each run and each room also reports `damageByCard` and `suitByCard`, the per-card damage and suit-restore credit the player is shown. A report also records the last stop's `fittingOffered`, the `finalFitting` it bought, every `servicePurchases` entry and, after a fitting, which other services it could no longer afford (`fittingUnaffordable`).

Use separate labels for each draft policy when comparing builds. For each offered card, the boon summary
includes picks and the number of picked runs with diagnostic data (`trackedRuns`). `triggeredRuns`
and `triggerEvents` count recorded `boon:<key>` effects. A multi-target hit can record several effects.
Some passive cards and ability casts have no such event. Zero recorded events alone cannot prove a perk failed.

Draft receipts log depth, source, offered keys/classes/Divisions/tiers, chosen key and the dealt
Cache (`dealt`, with `signalOptions` holding that one source and `chosenSignal` the same value). Reports include `policy`, `preferredDivision`, `kitFullDepth`, and `finalBuild`
with the final kit, owned boons and ranks, Resonance, Cross-links and Singulars. Balance and
campaign summaries group by policy and preferred Division and include win rate, median depth and
clear time, capstone shares, average picked rarity, Overclock picks per run and per-card offer,
pick and win counts. Rates for cards are per offer and per pick, respectively.

Outputs are written under `artifacts/nextgen/playtest/<label>/` (`report.json`, `index.html`, `trace.ndjson`, screenshots).

## Gameplay video (`scripts/nextgen/video.mjs`)

Records realtime 1280×720 gameplay clips of chosen rooms from a production build for before/after comparisons. It jumps to each room through `?debug=1` `gotoRoom`, keeps the marine invulnerable, drives a simple fight-band bot (auto-aim, fire, ability use, weapon switching when empty) and overlays live alive/kill counts. It trims the loading pre-roll with Playwright's bundled ffmpeg. This is diagnostic tooling, not a gate.

```sh
node scripts/nextgen/video.mjs --dist-dir=dist --label=after --rooms=freight-hold,coolant-plant,swarm-junction --seconds=60 --rig=arc --seed=1729
```

Output: `artifacts/nextgen/video/<label>/<room>.webm`, `<room>.json` (alive/kill samples) and `summary.json`. Run recordings serially with no competing browser or simulation load.

## Body lab (`scripts/nextgen/bodylab.mjs`)

Shows and measures ragdolls, launches, landings and hit reactions on a production build. It is a diagnostic viewer, not a test or gate.

```sh
npm run build
node scripts/nextgen/bodylab.mjs --dist-dir=dist --label=before --cases=core   # or all 21 species, or viper-rocket,hits-bastion
node scripts/nextgen/bodylab.mjs --dist-dir=dist --label=before --bench        # nothing else running
```

Options: `--tier=high|low`, `--frames=8..48` (cells per strip), `--seed`, `--bench-seconds`, `--bench-repeats`. Cases are `<family>-rifle|shotgun|rocket|wall`, `hits-<family>`, `live-launch-<family>`, `pile` and `marine-death`.

Output in `artifacts/nextgen/bodylab/<label>/`: `<case>.png` (close lab camera, deck ruler in metres, yellow torso path), `<case>.game.png` (the same moments from the game camera), `<case>.json` (per-frame trace), `summary.json` and `bench.json`.

- Weapons, projectiles, damage and hit-stop are native. The lab stages positions, remaining health, the weapon and a plain kit, holds wall, pile and living targets in place, fixes their facing, and removes room waves, brood children and pickups. `marine-death` calls the native `hurt` with a brute as its source. The lab camera pans when the path is longer than the frame and lifts the room fill light.
- Everything is read from rendered bone matrices, so authored clips, tumbles and physics compare directly. Time zero is the kill, or the first hit for living targets. The clock, `Math.random` and the ragdoll step budget are fixed, so budget drops only show in `--bench`. Each case runs twice; `repeatDriftM` is the largest difference between the two.
- `apex` is clearance under the lowest skin point (sampled, at most ~5000 vertices per mesh). `air` counts a body that is clear of the deck or visibly thrown. `contact` is the fastest mean-bone fall in the four frames before the first landing. `rebound` is a rise of the whole body of at least 4 cm after landing. `hover` is time spent still but more than 6 cm above the deck. `air artic` is the RMS change of limb angles relative to the torso in flight: a rigid statue scores 0. `pop` is a one-frame torso jump that neither neighbouring frame explains.
- `hits-*` angles are differences from an identical run without the shots. `recover` is the first return to that pose; `–` means it did not return before the next blow, or the peak was under 1°.

## Benchmarks (`npm run bench` & `npm run bench:rooms`)

`scripts/nextgen/bench.mjs` scans rooms for peak High-tier draw calls and runs sequential realtime 20s combat trials (25 replenished enemies, native abilities) recording frame/CPU quantiles, draw/triangle counts, adaptive scale, and shader compilation checks:

```sh
npm run bench
npm run bench -- --label=dense-display --rooms=passenger-vault --rigs=arc --tiers=high --dpr=2
npm run bench -- --label=bench-check --rooms=relay-racks,swarm-junction --rigs=arc --tiers=high,low --repeat=3
npm run bench -- --label=perk-storm --rooms=relay-racks --rigs=arc --tiers=high,low --boons=arc-filament,ball-lightning,aftershock,storm-network
npm run bench:rooms
```

`--dpr` sets the device pixel ratio of the 1920×1080 desktop viewport. It defaults to 1. Use 2 to measure rendering at up to 3840×2160 with the same camera and HUD layout. The report records this as `deviceScaleFactor`.

`--boons` grants the listed IDs through the existing combat fixture before sampling. The report records the requested build. Keep the same IDs and rig across comparison runs.

Run benchmarks serially with no competing browser instances. Do not cite staged capture timings or fixed-step bot CPU submission timings as hardware FPS.

## Studio renders (`npm run studio`)

Renders transparent asset portraits, rig cards, and creature/pod cards from the production build using `scripts/nextgen/studio-plan.mjs`:

```sh
npm run studio
npm run studio -- --creature-cards
npm run studio -- --only='^portrait-'
```

## Audio audition & license audit

- **Audio audition**: run `npm run dev` and open `/scripts/nextgen/audio-audition.html` to rehearse scenes, handling, alerts, spatial cues and transitions through the game’s mixer. Choose a room and mode, start the scene and use the on-screen controls. The rehearsal uses the packaged tracks. See the [session notes](../../tools/audio/meridian/README.md).
- **License audit**: `node scripts/nextgen/i10-license-audit.mjs` checks shipped kit/atlas provenance records, source exclusions, and dependency notices without launching a browser.

## Debug hook (`?debug=1`)

Appending `?debug=1` installs `window.__containmentDebug` (`scripts/nextgen/debug.ts`) for deterministic scenario staging (`startRun`, `gotoRoom`, `grantBoons`, `spawn`, `setInput`, `step`, `invulnerable`, `canStand`, `clearShot`, `fillOverdrive`, `uiFixture`, `abilityFixture`, `refresh`). Normal production gameplay never imports the debug module.

`window.__containmentDebug.inspectMapStability()` is a read-only anti-flicker audit of the current room. It walks the visible `renderer.world` graph (hidden subtrees are skipped; `InstancedMesh` instances are expanded) and returns `{roomId, kitState, visibleKitFallbacks, unhookedDoubleSidedOpaque, coplanarDifferentMaterialPairs, skippedComplexMeshes, pairLimitReached}`:

- `visibleKitFallbacks`: visible objects tagged `userData.kitFallback` or named like a legacy fallback group; once `kitState` is `ready` this should be empty.
- `unhookedDoubleSidedOpaque`: opaque `DoubleSide` materials with neither `userData.renderLocalSurface` nor an `onBeforeRender` override.
- `coplanarDifferentMaterialPairs`: same-facing world-AABB faces of primitive opaque meshes (at most 512 vertices; merged kit batches are counted in `skippedComplexMeshes`) that lie within 3.5 mm with overlapping footprints, different materials and equal effective `polygonOffsetFactor` and `polygonOffsetUnits`. Floor undersides at `y <= 0.05` are ignored and the list stops at 200 pairs. Rotated meshes use their world AABB, so treat hits as leads to look at in a capture. Inspect the actual surfaces in motion on both graphics tiers even when the list is empty.

`window.__containmentDebug.inspectActorVisibility({fast?})` is a read-only actor and corpse persistence audit of the active playing room. It returns `{roomId, unaccountedEnemyIds, missingLiveActors, onscreenCulledLiveActors, zeroBoneMatrixActors, subDeckActors, safeguards}` (`fast: true` checks root/anchor elevations in O(1) per actor during playtest ticks; full mode inspects visible mesh bounds and weighted GPU `boneMatrices` slots).

It never mutates geometry, materials or transforms and is a diagnostic, not a gate.

## Division Protocol capture fixtures

Under `?debug=1`, `startRun(seed)` shows the Starting Cache by default. Full legacy preset
fixtures can opt into `startRun(seed, {rigSelect:true, rig:id})`,
or use `gotoRoom(room, {rig:id})`. `grantOffer(key)` commits a currently offered card.
`setKit(kit, ranks?)` validates and equips a fixture kit. `stageDraft({source, depth, kit, boons,
ranks, tier})` selects a real seeded reward matching the requested source and optional rarity.
It also accepts `offerKey`, `cardClass`, `requiresSignal` (the game must deal a next Cache after the card) for focused capture staging.

Cache scenarios are `cache-starting`, `cache-division`, `cache-experimental`, `cache-crosslink`,
`cache-singular`, `cache-logistics` and `cache-overclock`. Combat and pause
scenarios are `hud-empty-slots`, `hud-mixed-kit`, and `loadout-mixed`.


Every reward is one pick. A second pick from an older save's wager appears as its own draft receipt with `bonus: true`. Draft summaries
include `bonusPicksPerRun` and `medianKitFullDepth` (zero-based room depth, among runs that
filled the kit). In headless simulations, `--preset` starts with the preferred Division’s
full ability kit for a comparison baseline. The mixed arm still drafts its kit. Each report records its actual `startingMode` (`preset` or `draft`), which is part of comparison and grouping identity. A summary covering both modes records `mixed`. Empty Cache receipts retain the game's reward source and carry `salvaged: true`.

### Division Protocol captures

Select `shop-augments` for the depth-7 supply stop with three free augments, `shop-final-fitting`
for the last supply stop with a transformative augment on offer, and `shop-final-fitting-settled`
for the same stop when every such augment is already fitted. Combat close-ups are
`capstone-thermal-shock`, `capstone-superconductor`, `capstone-brittle-impact`, `capstone-plasma-arc`,
`capstone-meteor-slam`, `capstone-ground-fault`, `capstone-demolition-protocol`, `capstone-zero-kelvin`,
`capstone-firestorm`, and `capstone-storm-network`. They claim an eligible native draft offer and
record the before/after simulation trigger counters in each manifest shot's `staging` field.
Add `--burst=3 --step-ms=50` to capture a three-frame sequence after the trigger.
