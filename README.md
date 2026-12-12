# Containment

Containment is a standalone desktop browser top-down 3D action roguelike with its own setting and storyline. Awaken aboard a hostile colony vessel and descend through twenty rooms across ten environments. Build your weapons and Combat Rig as the ship’s records reveal what happened.

The presentation combines a graphic, inked sci-fi aesthetic with V5 Cycles PBR character/creature models, localized sightline interior cutaways, Precision Deep-Space Telemetry UI, an adaptive original score and spatial Web Audio effects, and fixture-shaped lighting. The marine carries cyan-white armor accents, friendly sustained effects yield around actors and hostile warnings, rig selection presents original suit portraits, and the title and ending feature original illustrated key art. HUD health, ammo, and cooldown numerals retain an opaque local backing when surrounding panels fade.

This repository (`chernodub/containment`) integrates and ships from `main` (forked from [cdb-lumen/containment](https://github.com/cdb-lumen/containment)).

## Expedition combat

The top-right counter shows the current wave and how many enemies remain across the whole room. Some waves overlap, so watch the hatches as you finish a group. Clearing the room earns one reward choice. During counterattacks, every ten small crawlers earn one credit and each specialist earns one.

The first four rooms give you space to turn a flank. Circle the recovery trolley in Awakening Bay, cut between the pod rows in Passenger Vault, or slip behind the cabin screens in Residential Gallery. In Communal Atrium, the long path behind the water counter lets you break sight with enemies across the garden.

## Infinite

Choose **Infinite** on the title screen, select a Division liaison and open the Starting Cache. You start with Thruster Evade, a rifle and your choice of one of three Tacticals. Your liaison guarantees one of those offers.

The ship grows as you move. Each sector’s cover, equipment and passages come from its coordinates and the run seed. Walk back and you’ll find the same layout. The HUD shows your current area and coordinates relative to the starting sector. Retry a seed to try a different build, shuffle for a fresh map or play the shared daily seed that changes at midnight UTC.

**You control firing and powers by default.** Aim with the mouse and hold the left button to fire, or hold Space for assisted fire. Use Q and F for installed powers, Shift to dash and V for Overdrive. Auto-fire and auto-cast are separate options in setup and pause. Weapons have unlimited reserves and still need to reload.

- Kills give XP immediately. Collect a cyan shard to earn that XP again. The gold arrow leads to a timed supply drop that collects all loose shards and restocks a grenade.
- Levels follow the story expedition’s progression, including its Caches, handling choices, station recipes, Cross-links, Modules and service stops. Per-room perk limits refresh after each earned level. An Install bonus can grant another pick in the same Cache. Open Loadout from pause to review your build and pin a recipe.
- Filling the XP meter immediately earns a level. Extra XP carries over toward the next one.
- Each 45-second wave changes the attack pattern. The first elite arrives at 35 seconds. Killing an elite collects loose shards, pays 40 credits and restores up to 15 HP. Keep moving when the acid warning appears.
- After the last supply stop, the late progression repeats with fresh offers. You keep your build and stay in the fight.

Infinite is a single life. Defeat records your best survival time on this device. Leaving ends the run and preserves your expedition checkpoint.

## Combat Rig

Choose Breacher, Cryo, Pyro or Arc at the start of a run. Each supplies a dash, tactical, power and Overdrive ability. Dash charges recharge; tactical and power abilities have cooldowns. Damage and kills charge Overdrive. Augments modify abilities as your build develops.

Names and summaries below are verbatim from [the catalog](src/game/abilities/catalog.ts).

| Rig | Slot | Ability | Summary |
| --- | --- | --- | --- |
| Breacher | Dash | Ram | Dash through enemies, shoving them aside. |
| Breacher | Tactical | Seismic Slam | Shockwave that launches everything around you. |
| Breacher | Power | Bulwark | Deploy an energy barricade that stops enemies and spit. |
| Breacher | Overdrive | Railbreaker | Charge and fire a lance that pierces the whole room. |
| Cryo | Dash | Frost Trail | Dash and leave a strip of chilling frost. |
| Cryo | Tactical | Cryo Nova | Ring of cold. Chills hard; freezes the already chilled. |
| Cryo | Power | Glacier | Raise an ice wall at the cursor. It shatters when it ends. |
| Cryo | Overdrive | Whiteout | A blizzard follows you. Frozen enemies shatter. |
| Pyro | Dash | Afterburn | Dash and leave a line of fire. |
| Pyro | Tactical | Flashfire | A wide cone of flame. |
| Pyro | Power | Napalm Charge | Lob a canister. The pool keeps burning. |
| Pyro | Overdrive | Meltdown | Become the fire. |
| Arc | Dash | Static Step | Dash and shock the nearest enemies on arrival. |
| Arc | Tactical | Overload | Chain lightning that stuns. |
| Arc | Power | Tesla Pylon | Deploy a pylon that zaps and links to you. |
| Arc | Overdrive | Overclock | Time slows for everything except you. |

## Controls and settings

Keyboard and mouse are required. Gameplay keys use physical positions (`KeyboardEvent.code`), corresponding to these labels on a US keyboard:

| Input | Action |
| --- | --- |
| WASD / arrows | Move |
| Mouse / left button | Aim / fire |
| Hold Space | Aim-assisted fire |
| R / G / E | Reload / grenade / medkit |
| 1–5 | Pistol / rifle / shotgun / plasma / rocket |
| Shift / Q / F / V | Dash / tactical / power / Overdrive |
| Esc | Pause/resume or close the current menu |

Settings offer High (default) and Low graphics presets, with individual bloom, ambient occlusion, lens effects, distortion, atmosphere, dynamic lights and shadow controls. Choosing a preset resets picture options to that preset; individual preferences persist when storage is available.

| Setting | Behavior |
| --- | --- |
| Ink outlines (`inkOutlines`) | Off, Silhouettes or Full. Full adds authored actor-region lines and architecture creases. High defaults to Full; Low defaults to Silhouettes. |
| Stylized shading (`stylizedShading`) | Broad value bands and restrained surface detail; enabled in both presets. |
| Image sharpness (`resolutionScale`) | Manual internal render scale from 50% to 100%. |
| Adaptive resolution (`adaptiveResolution`) | High can gradually adjust internal resolution within 80–100% of the selected scale, with a 50% effective floor. Disable it for a fixed manual scale. Low disables adaptation. |

The bottom action bar, vitals and right HUD column publish their measured screen space to the combat camera. Framing favors the marine and nearby engaged threats within the usable viewport while retaining full-body HUD clearance. When threats intersect HUD panels, those panels fade and a separate danger marker remains visible. Foreground room architecture and interior equipment smoothly fade inside a localized sightline cone using screen-space dithering so obstructed actors remain legible. Damage from the same target, source and element consolidates into running totals. Comfort controls include camera movement, combat flashes, combat text with reduced feedback, and threat radar. Audio exposes master, music and effects volumes and mute.

Progress saves between rooms, including unresolved rewards, when browser storage is available. Continue restores the last saved checkpoint rather than an in-progress combat frame, and death clears it.

## Supported platform

Development, CI, and release acceptance target **desktop browsers with keyboard and mouse**. Phone controls, mobile compatibility, and touch test requirements were removed on 2026-10-31. Desktop resizing, keyboard accessibility, graphics recovery, and checkpoint feedback remain required.

## Development & Contributing

The [interface maintenance guide](.agents/skills/containment-ui/SKILL.md) covers typography, icon drawing, perk diagrams, rarity animation, game renders and desktop review.

Use Node.js `>=22.12.0` (CI runs Node 24) and npm. Production output is `dist/`; relative URLs support root hosting and `/containment/`. See [CONTRIBUTING.md](CONTRIBUTING.md) for branching, Conventional Commits, and engineering guardrails.

```sh
npm ci
npx playwright install chromium
npm run dev
npm run verify
```

Containment has no automated unit or assertion test suites (removed by owner decision on 2026-11-15); `npm run verify` runs `tsc --noEmit && vite build`. Verify gameplay, visuals, and performance against the production build:

- `npm run verify`: TypeScript type check + Vite production build.
- `npm run playtest:smoke`: 3-room desktop Chromium bot campaign (0 errors/defects).
- `npm run playtest -- --rig=<id> --seed=<n>`: full 20-room native-input bot campaign (`npm run playtest:sim` runs deterministic simulation-only balance sweeps).
- `npm run capture -- --label=review --scenarios=<list>`: staged production PNG gallery and burst sheets under `artifacts/nextgen/`.
- `npm run bench` / `npm run bench:rooms`: sequential realtime benchmark and room-preparation audit.
- `npm run studio`: renders studio portraits and creature cards from the production build.
- `?debug=1`: installs `window.__containmentDebug` for deterministic scenario staging.

See [scripts/nextgen/README.md](scripts/nextgen/README.md) and [docs/nextgen/README.md](docs/nextgen/README.md) for tooling details.

## Source, credits and licensing

Original game code, overhaul UI artwork/icons, procedural textures, synthesized audio fallback, authored VFX, V5 OpenVDB + Metal Cycles PBR character/creature/brood models (`tools/assets/v5-pbr-kit/`, `tools/assets/k12-hero/`, `tools/assets/actor-remodel/`), and KA12 weapons (`tools/assets/ka12-weapons/`) are licensed under the repository [MIT license](LICENSE), excluding retained third-party media.

- **Runtime dependencies**: [Three.js](THIRD_PARTY/Three-LICENSE.txt) (MIT) and [Rapier 3D SIMD and scalar compatibility builds](THIRD_PARTY/Rapier-LICENSE.txt) (Apache-2.0).
- **Fonts**: Barlow and Barlow Condensed are self-hosted under `public/fonts/`, licensed under [SIL OFL 1.1](THIRD_PARTY/Barlow-OFL.txt).
- **Models & skeletons**: No Unvanquished character, creature, or weapon meshes or textures remain in shipping GLBs. Retained Unvanquished skeletons, sockets, inverse bind data, and legacy animation clips keep their Creative Commons attribution; see [THIRD_PARTY/Character-assets-NOTICE.md](THIRD_PARTY/Character-assets-NOTICE.md) and [public/asset-credits.html](public/asset-credits.html). The Brood Matron and brood pod are original throughout. The Queen (`reactor-vault`) is retained for legacy saves only.
- The original score *Last Signal* combines synthesis and [VSCO 2 Community Edition](https://versilian-studios.com/vsco-community/) instruments (CC0). Effects and room ambiences use edited [ElevenLabs Sound Effects](https://elevenlabs.io/sound-effects) sources, including free-plan material for noncommercial use. The retained Joth tracks are CC0. See the [audio credits](public/audio-credits.html), [inventory](public/assets/audio/manifest.json) and [audio session](tools/audio/score/README.md).
- **VFX & environment kits**: The mipmapped 2048² VFX atlas (`public/assets/vfx/containment-v6/`) combines CC0 flipbooks/particles with original offline masks; see [public/assets/vfx/containment-v6/CREDITS.md](public/assets/vfx/containment-v6/CREDITS.md). Environment props/kits by Kenney and Quaternius keep their CC0 dedications under `public/assets/kits/` and [public/assets/environment/CREDITS.md](public/assets/environment/CREDITS.md). Development-only packers use [glTF Transform](THIRD_PARTY/glTF-Transform-LICENSE.txt), [meshoptimizer](THIRD_PARTY/meshoptimizer-LICENSE.txt), and KTX-Software (`THIRD_PARTY/KTX-Software-LICENSE.md`).
