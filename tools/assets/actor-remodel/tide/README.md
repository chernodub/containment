# Tide brood

The small read is the part that attacks. At 480 × 270 a swarm body can cover as few as sixteen pixels. Keep one broad mass light against the deck, leave daylight between the cutting limbs and show only a narrow path of lit tissue. Paired eyes would disappear when the body turns. The mouth, barb, guard or vent always points down the attack line.

## Rebuild a family

Run from the repository root with the locked npm dependencies, Blender 5.3 and Khronos KTX-Software 4.4.2. The exporter uses `blender` and `toktx` on PATH. Set `BLENDER` or `TOKTX` to point to a local executable. A family build always includes both ranks and their distance meshes. The Brute build includes the Graveback Warden.

```sh
# Stage a single family outside the shipped directory.
node tools/assets/actor-remodel/tide/build.mjs --only=mauler --out=artifacts/mauler
# Publish selected families into public/assets/models.
node tools/assets/actor-remodel/tide/build.mjs --only=mauler,brute
# Omit --only to publish all 21 families and the two guardians.
npm run build
node tools/assets/actor-remodel/studies.mjs --poses mauler-base mauler-elite warden > artifacts/mauler.json
node scripts/nextgen/studio.mjs artifacts/mauler.json --out=artifacts/mauler-poses
```

The exporter reads the six original GLBs from commit `b1355b381467138dc492e09a3f995a7b9c701830` with `git show`. An offline build can use `--source=DIR` with the original `dretch.glb`, `basilisk.glb`, `marauder.glb`, `dragoon.glb`, `brute.glb` and `matron.glb` from that commit. Using output from another Tide build as input would duplicate the new joints. The [earlier exporter](../molt/README.md) still owns the legacy Queen and brood pod.

After approving the models, refresh affected cards from a production build. Use `--out` for review. Without it, the studio writes into the shipping atlas directory and updates its manifest. Rebuild once more to refresh the asset cache.

```sh
npm run studio -- --creature-cards --out=artifacts/brood-cards
npm run studio -- --only='^(specimen-|route-threat-)'
node tools/assets/actor-remodel/tide/roster.mjs
npm run build
```

The second command updates the archive portraits and route cutouts. The third rebuilds [the roster](../../../../docs/readme/specimens.webp) from the approved portraits and self-hosted Barlow. Include any affected lesson, reward or workshop pictures in the selection when a pictured body changes. Inspect the creatures from the game camera in [the desktop capture scenarios](../../../../scripts/nextgen/README.md) as well as in the headquarters viewer.

## Anatomy and motion

Each family has its own Python sculpt. [The rig map](../../../../src/game/enemies/speciesRigs.json) identifies the bank a new skin can borrow. Preserve the source bone indices, inverse binds, clip lengths and rank names. The five original files also supply these banks to the new species at load time. Each new GLB carries its own armature, skin, textures, attachments and joint data. The Matron uses its original separate rig.

| Motion bank | Forms to distinguish from the deck camera |
| --- | --- |
| Crawler | The Crawler opens opposing cutters. The Skate banks its paired fins. A straight spear leads the Needle, an annular mouth leads the Leech, and the Blister's nine shutters uncover a hot core. |
| Stalker | The Stalker folds a pair of sickles, the Reaper swings one oversized claw, the Viper uncoils twice and the Harrier drives four wings through a turn. |
| Spitter | A fringed mouth, a spiral mortar, a fan of quills and a resonant horn separate the Spitter, Mortar, Quillback and Siren. |
| Brute | Knuckles under a low mantle, a broad shield, curled horns and paired clubs identify the Brute, Bastion, Ram and Mauler. The Warden drives a slotted ivory visor beneath a tall central keel and two rows of opening shields. |
| Carrier | The Carrier supports a brood sac. A spindle, hanging bell and clustered pipes identify the Weaver, Bell and Choir. |
| Matron | The mantle moves with the cast. The lanterns open around the brood chamber and close again on interruption. |

- Sculpt in bind space with +X forward and +Z up. Use `kit.py` for curved sections, hooks, ribs and pivots. A branch that two ranks share must keep the same pivot, axis and motion parameters.
- Check both ranks in profile and from the deck camera. A larger copy reads as the same animal at a different distance. The Spitter's pleated fan, Siren's sound chambers, Quillback's lateral shafts and Weaver's bowed spindles open clear negative space. The Brute's shoulder crest must come away at breach while the hammer arm survives. Bastion's fluted side plates wrap past the elbows and each must fall with the matching half of the fan. Check the Leech's tail, Blister's three enlarged bladders, Mauler's paired flukes, Bell's scallops, Choir's spreading pipes and Ram's horn tips at full extension.
- `parts.py` assigns a damage region to a whole connected shell before unwrapping. Check the chipped, breached and exposed poses when changing plates. Preserve the seams in the full and reduced meshes.
- `sculpt.py` and `../grave/bake.py` bake the weighted surfaces, then reduce them to the family budget and a distance mesh at 39% of that budget. `finish.py` owns surface wear and anatomy colours. One material uses one UV set for base colour, tangent normals, occlusion/roughness/metallic and emission.
- `sockets.mjs` positions the attack and support outlets on moving bones. Set `socket_torso` on a visible plate near the centre of the dorsal surface. Check both ranks, especially any crest that covers the regular marker. The `socket_torso_core` point stays on the skin still visible after the back plate comes off. Overload, Static Step, Live Wire, pylon strikes and support links read these sockets from the posed actor. The simulation owns the target IDs and the damage corridor.
- `ground.mjs` records local landmarks for floor contact. Keep each landmark on the underside of the actual cutting edge or sole. Each tip can travel through several links to its pivot. The three ranged newcomers roll the short toe joints together at the shin when blending from rest. The renderer returns the bone to its original pose before the next animation sample.
- The simulation supplies phases, timing and damage footprints. Hinge motion, ground contact, trails, skin loss and the inspection camera affect presentation only.
- `motion.py` bakes the Reaper’s scythe and the Harrier’s dive. `swarm.py` solves the steps and attacks of the Skate, Needle, Leech and Blister on the final skin. Plant the narrow tip of each tarsus during the run, including the two rolling nails on a Leech pad. The Leech fills its ten back sacs in pairs from mouth to tail. Inspect the necks and the elite spines at maximum extension. The study plays a full feeding cycle. On deck, only health taken past the marine’s armour can restore wounds and fill the crop.
- `heavy.py` fits the hand, wrist and elbow on the final skin and builds the Mauler and Bastion attacks. `gore.py` adds the Ram’s short horn thrust, hoof scrape, four-beat gallop, brake and wall rebound. All three have separate melee takes for the larger elite bodies. The rebound follows the actual stun duration.
- `pursuit.py` times the Harrier’s push-off to the downstroke and gives the Reaper more time under its cutting arm. `hexapod_motion.py` lays out each of the six contact intervals under the different loads. The four-legged Bell leaves the middle pair empty. Its trailing feet catch the double drop of the mantle.
- The Bastion walks in four beats under a level shield. The Mauler alternates raised fists. The Ram trots on diagonal pairs between charges. `plant_hocks` in `heavy.py` measures the relative motion of the nail taking the weight each frame. It feeds that motion back to the leg solver during stance and returns the correction while the heel swings free. The correction is baked into the clip.
- Walking speed follows the fitted armature and the root scale, including small hatchlings. New cycles store `m10StrideUnits` in the bind frame. Shared M10 clips use the original metres per unit from `enemy_light.py` and `enemy_heavy.py`.
- `viper.py` measures along the centre of the animal and gives each vertebra a lag and a local angle. `BroodHinges` advances the bend by distance travelled. The tail stays planted while the sternum winds to one side and the atlas turns the head back towards the target. A committed bite changes the side of the next coil. A cancelled warning leaves it alone. The tongue retracts behind the fangs before the last quarter of the warning, when the neck extends.
- `artillery.py` braces the Spitter's hands outside its fan, anchors the Mortar’s whorl, lowers the Quillback into its firing stance and opens the Siren’s forelimbs around the horn. Each has a separate launch and recoil. `channel.py` drives the Weaver’s spindles, the Choir’s pipes and the Bell’s mantle. The three equal sections of `m10-channel` follow the warning, active and recovery clocks. An interrupted warning blends back to rest.
- `catch.py` opens the Weaver’s folded forelimbs, swings the Bell’s tendrils and closes the Choir’s beak at short range. `snap.py` drives the four artillery bites. Each uses the same warning and contact clocks as the melee specialists. Inspect them under **Melee** beside the ranged or channelled take. The Spitter keeps the original stock actions in `marauder.glb`. Its two new shooting clips and three melee clips override the corresponding entries in the shared M10 bank.
- `motion.mjs` samples the shared combat idle at half a second and provides a temporary stand action to Blender. This keeps the supporting feet in the same stance when a cast or attack starts. The heavy gloves use their own pivots. The exporter bakes the melee phases separately and retains the impact marker on the strike. It maps tracks by joint name, excluding hinges with live secondary motion. Keep the final windup and first strike poses coincident. The actor plays the start of the strike during the last part of the warning and presents its contact key when the simulation resolves the hit.
- `streams.mjs` applies meshopt filters only to positions and normals. The 18-bit position mantissas share an exponent per axis across the mesh to keep split UV seams coincident. The 12-bit octahedral normals decode to signed normalized shorts. Leave the rig, inverse binds, damage regions and animation keys untouched.
- The main GLBs use mipmapped KTX2 for colour, emission and packed material data. The matching `plain/` GLBs use WebP for machines without GPU block compression. Both come from the same raw bake, share the same 4:4:4 tangent normals and keep identical mesh, weight and joint data. Always publish both files.
- `BroodTimeline.ts` places a frame at each native release. A backward seek replays that actor's procedural joints, foot plants and recoil from rest. Check both marks of the Viper and compare the two ranks before changing a clip's timing.
- `StudyRelief.ts` adds pores, ridges and striations in the 3D archive. The tile follows bind space through the pose. Keep its temporary materials and texture out of combat and release them when inspection closes.
- A combat borrow lifts the diffuse colour once under deck lights. Preserve the original material swatch on release. The resting ink line leaves room for colour inside the thin appendages and widens again during a committed attack.

## Anatomical studies

- [Bat ray, Monterey Bay Aquarium](https://www.montereybayaquarium.org/animals-the-ocean/animals-a-to-z/bat-ray). A fin can brace on its tip as the back rises. The Skate's two wing pivots delay the tips behind the lifting spars. Two short pairs of legs stay under the mantle.
- [Vampire squid, MBARI](https://www.mbari.org/animal/vampire-squid/). A single membrane joining several arms can change the outline from cone to bell. Use the same load path for the Toll bell, with a much darker pleated underside.
- [Mantis shrimp, Smithsonian](https://www.smithsonianmag.com/science-nature/why-mantis-shrimps-not-sharks-might-be-most-amazing-predators-in-the-sea-180969772/). Distinguish the bony club of a smasher from a spearer's barbs. Keep the Mauler's striking ends much wider than its elbows. Put the Needle's spurs behind the point.
- [Praying mantis, Smithsonian](https://www.smithsonianmag.com/videos/aerial-acrobatics-of-the-praying-mantis/). The abdomen and forelimbs counterbalance during a leap. Separate those shapes during the Harrier's approach.

These are motion and structure references only. All geometry, surface paint and joint additions are original MIT work. The retained armatures, shared animation banks and embedded adaptations keep their [existing attribution](../../../../THIRD_PARTY/Character-assets-NOTICE.md).
