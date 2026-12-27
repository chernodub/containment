<h1 align="center">
  <a href="https://containment-nine.vercel.app/">
    <img src="docs/readme/containment.webp" width="100%" alt="Containment / Depth — Restore the uplink. Warn New Earth.">
  </a>
</h1>

<p align="center">
  <strong><a href="https://containment-nine.vercel.app/">Play in your browser</a></strong> ·
  <a href="https://containment-nine.vercel.app/containment.mp4">Watch the 20-second trailer</a> ·
  <a href="#meet-the-swarm">Meet the swarm</a> ·
  <a href="#controls">Controls</a> ·
  <a href="#run-locally">Run locally</a>
</p>

**The ship’s AI promises you’ll survive.** The passengers are still in cryosleep. The sign in the atrium still says WELCOME TO NEW EARTH. Something the size of a forklift just peeled the door open.

**Containment** is a top-down 3D action roguelike for desktop browsers. Wake up on an infested colony ship, fight your way to the uplink, build a combat suit one questionable decision at a time, and find out exactly what the AI means by *purge*.

> **Yes, we slopped it hard.** AI had its hands all over this game. There’s a [Python script just for the helmet](tools/assets/k12-hero/helmet.py), [another that puts the growl in the Warden](tools/audio/meridian/creatures.py), and a [bot that plays the campaign](scripts/nextgen/playtest/runner.mjs). We even outsourced this confession.

<a href="https://containment-nine.vercel.app/containment.mp4">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/readme/poster.webp">
    <img src="docs/readme/trailer.webp" width="100%" alt="Watch the gameplay trailer. Lightning arcs through the relay racks, a shockwave scatters a swarm, and the marine dashes through fire.">
  </picture>
</a>

*Recorded in-game with staged encounters. The soundtrack comes from [Two Knocks](public/audio-credits.html), the new score for Containment.*

## You cleared the Armory. Pick one.

You’ve got **Cryo Nova** on <kbd>Q</kbd> and **Napalm Charge** on <kbd>F</kbd>. The next room is full of cargo, tight corners and things that run faster than you. The Guardian Cache opens.

![Three Guardian Cache offers. Whiteout adds a blizzard, Vortex Nova pulls enemies in, and Thermal Shock turns fire and ice into a steam blast.](docs/readme/guardian-cache.webp)

Open a card below to see how it plays. In the game, you only get one.

<details>
<summary><strong>1 · Whiteout</strong> — Take the weather with you.</summary>

Fill your Overdrive by dealing damage and scoring kills. Hit <kbd>V</kbd> and walk a blizzard through the crowd. Kill a frozen enemy inside the storm and the pieces hit its neighbors.

![The marine crosses the freight hold inside a moving blizzard as frozen creatures shatter.](docs/readme/whiteout.webp)

</details>

<details>
<summary><strong>2 · Vortex Nova</strong> — Get surrounded on purpose.</summary>

Your <kbd>Q</kbd> now pulls the pack in. Up to five chilled enemies in range can widen the freeze ring. Give the stragglers a second to catch up.

![A ring expands from the marine in the loading bay and pulls pursuers together as they freeze.](docs/readme/vortex-nova.webp)

</details>

<details>
<summary><strong>3 · Thermal Shock</strong> — Invent the pressure cooker.</summary>

Drop napalm with <kbd>F</kbd>. Wait for the front row to catch fire, then hit <kbd>Q</kbd>. This Cross-link spends burn and chill on the same enemy to set off a steam blast that launches its friends.

![A crowd enters the burning pool. Cryo Nova hits and a steam blast scatters the pack.](docs/readme/thermal-shock.webp)

</details>

## Two ways aboard

**Expedition** takes you through 20 rooms across 10 environments. Your first run starts with a rifle and Thruster Evade. Standard and Veteran pilots get 35 armor and one medkit. Relaxed starts with 50 armor and two medkits. The Starting Cache offers three perks. On your first Expedition, at least one gives you an action on **Q**, **F** or **V**. Click one or press **1**, **2** or **3** to take it. Draft the rest as you go. Mix abilities from different Divisions to unlock Cross-links like Thermal Shock. Three boons from one Division activate its Resonance bonus. Open **Pause → Loadout** to pin a station recipe.

**Want to meet the passengers?** Switch on **Meridian story** when you choose a difficulty. Break out of pod 4112, get the cooling pumps running and aim the ship’s dish at New Earth. Follow PURSER’s light and listen for two knocks. All 20 rooms have voiced scenes with subtitles. Press **J** to pause and replay a line. At the uplink, you can attach a passenger’s message before you transmit. After a defeat, turn on **Skip seen dialogue** to skip lines you’ve already heard. You still control every interaction. The story is off by default and works on every difficulty.

Your suit shows your two strongest Divisions on the helmet and shoulders. The leading Division supplies the backpack. Its lights brighten as Overdrive charges. Three cards from one Division paint the gauntlet on its side, and five paint the knee. Logistics adds ivory cuffs.

**Infinite** gives you one life and a ship that keeps growing. Choose one of three random starting perks. Your liaison makes its Division’s later Caches more likely until Resonance activates. Replay a seed with a new build, or race a friend on the **Daily seed**, shared worldwide until midnight UTC. The map preview shows your best time with the selected assists.

> **Try to beat two minutes on seed `1729`.** Kills pay XP immediately. Grab the cyan shards to get paid twice. At 35 seconds the first elite arrives. Kill it to sweep up every loose shard, collect 40 credits and recover up to 15 HP.

## Between runs · Berth 13

**Clear two sectors on your first expedition and you can afford Twin Feed.** Even if you die in the third, you bring home its plans and three parts. Open **Headquarters** on the debrief, spend those parts, and the next run opens with a shotgun that fires its second shot twice as fast. Or spend the same three parts on an extra medkit for every future expedition.

- **Armory** lets you equip one permanent weapon specialization. Fifth Rail and Deadeye are available immediately. Clear sectors 2, 4 and 6 to recover plans for Twin Feed, Redline and Fast Fuse. All five base guns remain available in combat, and you can still draft weapon evolutions.
- **Suit perks** stack. Field Weld repairs armor after a clear, Trauma Case adds medkits at launch, Grenade Press replenishes grenades and Second Pulse brings you back from one lethal hit per run. Buy higher ranks to strengthen each perk.
- **Service bays** supply one extra benefit. Restore the Foundry for 25 armor, Relay for 75 credits or Nursery for a medkit. Upgrade a bay to recall a discovered Dash, Overdrive or Power Core at a cost of 35 starting armor. Select the monitors to inspect scans, pin blueprints and hear the passengers’ recordings with transcripts.

Your first return starts at two parts. On later runs, fight and score a kill, clear a sector or win to earn one part. A new scan, blueprint or distance record adds one part to a qualifying repeat run. Discoveries stay in your archive even if you earn no parts. Every two sectors cleared add one part. Victory adds two more. Infinite earns parts every three levels gained, up to five extra, and keeps its own starting conditions. Parts stop accruing when you can afford every remaining upgrade.

Headquarters and checkpoints save separately in this browser. **Continue** keeps the weapon specialization, suit ranks and support that you took on that run. **Quick start** uses your latest equipment.

## Meet the swarm

**Pause → Threats** shows enemies in view, with a portrait and advice for each attack. Active warnings come first. You can also review enemies defeated earlier in the run.

Defeat any of the **21 enemy families** in Expedition or Infinite to recover its scan. The Warden and Matron each have a separate trophy. Kill a guardian in Expedition and you keep its trophy even if you fall in the same room.

In **Headquarters → Service bays → Specimens**, choose **Inspect in 3D** to compare standard and elite forms.

- Drag or use the arrow keys to turn, scroll or press + and − to zoom, and press Home to reset the view.
- Press Space while the model or attack slider has focus to pause or play. Select **1×** to slow an attack to **0.4×**.
- Drag the slider or use its arrow keys to step through the attack. Select a gold mark or press Enter on the slider to freeze the release. On the Viper, Enter alternates between its two bites. Switch ranks at a mark to compare the same pose.
- Select **Melee** on a ranged attacker, caster, Gore ram or guardian to see its close attack. Use **−** and **+** beside **Plates** to strip and restore armor one layer at a time.

![The 21 enemy families grouped by swarm, hunters, ranged, support and heavy, with the Warden and Matron below.](docs/readme/specimens.webp)

<details>
<summary><strong>Field notes</strong> · Waves, supplies and saves</summary>

- Expedition waves can overlap. The counter tracks the whole room, so watch the hatches while you finish off a group. In Awakening Bay, circle the recovery trolley to split the pack.
- Quillbacks fire four needles with a gap down the middle. Move out of the Mortar’s circle and stay out until the acid clears. Fire on the Weaver to cut its ally’s shield, or interrupt the Choir before it can mend a wound.
- When several boons hit the same enemy within 450 ms, the strongest hit counts in full. The others deal 58% damage on Standard and 55% on Veteran. Relaxed keeps every hit at full strength.
- Boon and status damage and kills earn 46% of the usual Overdrive charge on Standard and 44% on Veteran. Direct hits with weapons and active abilities still earn full charge.
- Every five small swarm kills restore armor. The smaller Crawlers, Skates, Needles, Leeches and Blisters all count. Relaxed restores 3 armor per five. Standard and Veteran start at 3 per five, with a 6-armor room limit for issued suits. From room 5 the rate is 1 per five, up to 12 armor per room. On Veteran the limit drops to 8 from room 11.
- At a supply stop, each repair shows how much it adds after the free recovery. At the last stop, **Field Discipline** pays 180 CR because there are no Caches left to reroll.
- Infinite changes attack patterns every 45 seconds. The first 16 elite hunts feature 16 different families. Follow the gold arrow to a timed supply drop for a grenade and a shard sweep. Reserves are unlimited. You still have to reload.
- Each Infinite level earns a draft or service stop. Extra XP carries over. After the last stop, the late rewards repeat and you keep your build.
- Expedition checkpoints include pending rewards when browser storage is available. **Continue** restores the last checkpoint, including any pending handling choice. Death clears that run’s checkpoint. If a newer run takes over in another tab, the older tab warns you and leaves the newer checkpoint alone. Leaving Infinite ends that run and keeps your Expedition checkpoint safe. This device keeps your overall best and the best time for each of the last 64 seed and assist combinations. Any assist enabled during a run counts, even if you switch it off. Older times count only toward the overall best.

</details>

## Controls

Use a keyboard and mouse. The keys below follow physical US keyboard positions.

On the title screen, use the arrow keys to browse destinations and press Enter to select one. The green display shows your checkpoint when Continue is lit. Click the audio dial to mute, drag it or scroll to adjust the volume, or focus it and press + or −. For light keycaps, turn on **Ivory menu keys** under **Settings → Advanced graphics & HUD → Display**.

| Action | Input |
| --- | --- |
| Move | <kbd>WASD</kbd> or arrow keys |
| Aim and fire | Mouse and left click, or hold <kbd>Space</kbd> for assisted fire |
| Dash · Tactical · Power · Overdrive | <kbd>Shift</kbd> · <kbd>Q</kbd> · <kbd>F</kbd> · <kbd>V</kbd> |
| Reload · Grenade · Medkit | <kbd>R</kbd> · <kbd>G</kbd> · <kbd>E</kbd> |
| Pistol · Rifle · Shotgun · Plasma · Rocket | <kbd>1</kbd> through <kbd>5</kbd> in order |
| Inspect a focused card · Pause or back | <kbd>I</kbd> · <kbd>Esc</kbd> |
| Meridian · Interact | <kbd>X</kbd> or click the prompt |
| Meridian · Next line · Skip dialogue · Review dialogue | <kbd>Enter</kbd> · <kbd>C</kbd> · <kbd>J</kbd> |

Track moving enemies with the rifle. Each round makes them flinch, and an ordinary killing shot drops them in place. For a stronger push, land three quick pistol or plasma hits on the same enemy, catch it with the center of a shotgun blast, or fire a rocket. Launch upgrades and elemental kills can still send bodies into a pack or a wall.

Aim a burning creature into a tight group to spread fire. Drive a frozen one through the front rank to send shards down the firing lane, or bounce the shards off a wall for a wider fan. Finish a shocked enemy while the charge lasts and its body can arc through three nearby targets. Each link needs a clear path.

Infinite starts with manual controls. Toggle **Auto-fire** and **Auto-cast Q/F** independently in setup or pause.

<details>
<summary><strong>Suit manual</strong> · All 16 Division abilities and comfort settings</summary>

Each column is a slot. Mix across rows as you draft. Logistics adds support perks without taking a slot.

| Division | Shift | Q | F | V |
| --- | --- | --- | --- | --- |
| Ordnance | Ram | Seismic Slam | Bulwark | Railbreaker |
| Cryogenics | Frost Trail | Cryo Nova | Glacier | Whiteout |
| Thermal | Afterburn | Flashfire | Napalm Charge | Meltdown |
| Power Grid | Static Step | Overload | Tesla Pylon | Time Dilation |

[Ability descriptions and timing](src/game/abilities/catalog.ts) · [Division and Cross-link guide](docs/nextgen/02-DIVISION-PROTOCOL.md)

In **Settings**, adjust camera shake, flash intensity, combat text, threat radar and audio levels. Music, effects and dialogue have separate controls. Muting dialogue keeps all subtitles and prompts on screen. Try **Low** for lighter graphics. **High** enables adaptive resolution by default. Both presets let you adjust render scale from 50% to 100%, change ink outlines and tune individual effects. Choosing a preset resets its picture options.

</details>

## Run locally

Use Node.js 22.12 or newer and npm. From the repository root, run the following and open the local URL Vite prints.

```sh
npm ci
npm run dev
```

`npm run verify` runs the TypeScript check and builds the game into `dist/`. Host the build at the site root or under `/containment/`.

<details>
<summary><strong>Inside the ship</strong> · Source tour, desktop captures and playtesting</summary>

- [DepthGame](src/DepthGame.ts) runs the seeded simulation. [Three.js rendering](src/render/DepthRenderer.ts), the [UI](src/ui/gameAdapter.ts) and [Web Audio](src/game/audio/) consume snapshots and events. A hit is already decided before you see a spark.
- [The Cache dealer](src/game/roguelike/cacheDraft.ts) decides which cards you see. [The Infinite director](src/game/infinite/director.ts) decides what comes through the door.
- [Fighting through the ship](docs/nextgen/05-SWARM-MAPS.md) shows the cover, entrances and landmarks in all 20 story rooms.
- [The Blender workshop](tools/assets/) holds the art generators. The [cover notes](public/assets/ui/u10/README.md) show how the marine and the creature got stuck in that doorway.

After building, install Playwright Chromium for the desktop tools.

```sh
npx playwright install chromium
npm run playtest:smoke
npm run playtest -- --rig=arc --seed=1729
npm run capture -- --label=review --scenarios=title,cache-crosslink,infinite-surge
npm run bench
```

The smoke run plays three rooms. The full campaign bot prefers Power Grid with `--rig=arc`. The [tooling guide](scripts/nextgen/README.md) covers simulation sweeps, room benchmarks, studio renders and the opt-in `?debug=1` fixtures used for the trailer.

[Contributing](CONTRIBUTING.md) · [Engineering](docs/nextgen/01-ENGINEERING.md) · [Interface guide](.agents/skills/containment-ui/SKILL.md)

</details>

## Credits and licensing

[@chernodub](https://github.com/chernodub) created the original *Containment* and its standalone continuation, *Containment / Depth*.

The original code, overhaul artwork, models and procedural audio use the [MIT license](LICENSE). **Third-party media and the AI-assisted soundtrack have separate terms.** The licensed performances, score and recorded effects in the game and trailer are excluded from the MIT grant. See the [audio notice](THIRD_PARTY/Audio-NOTICE.md).

<details>
<summary><strong>Credits and third-party notices</strong></summary>

- [Three.js](THIRD_PARTY/Three-LICENSE.txt) uses MIT. Both [Rapier 3D](THIRD_PARTY/Rapier-LICENSE.txt) builds use Apache 2.0. Self-hosted Barlow and Barlow Condensed use [SIL OFL 1.1](THIRD_PARTY/Barlow-OFL.txt).
- The original marine, creatures and equipment retain some Unvanquished skeletons, sockets, inverse bind data and legacy animation clips under their Creative Commons terms. See the [character notice](THIRD_PARTY/Character-assets-NOTICE.md) and [model and animation credits](public/asset-credits.html). The Brood Matron and brood pod are original throughout.
- *Two Knocks* combines an original score, directed voices and recorded effects with procedural sound. The retained Joth tracks are CC0. See the [audio credits](public/audio-credits.html) and [inventory](public/assets/audio/manifest.json).
- The [VFX credits](public/assets/vfx/CREDITS.md) cover the original meshes and shaders and identify the retired flipbooks. Kenney and Quaternius [room kits](public/assets/kits/) and Poly Haven [environment textures](public/assets/environment/CREDITS.md) keep their CC0 dedications.
- Development tools include [glTF Transform](THIRD_PARTY/glTF-Transform-LICENSE.txt), [meshoptimizer](THIRD_PARTY/meshoptimizer-LICENSE.txt) and [KTX-Software](THIRD_PARTY/KTX-Software-LICENSE.md). See [all third-party notices](THIRD_PARTY/).

</details>

<p align="center"><strong><a href="https://containment-nine.vercel.app/">The welcome sign is still on. Get aboard →</a></strong></p>
