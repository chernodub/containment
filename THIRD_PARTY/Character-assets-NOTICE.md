# Character and arsenal asset scope

Shipping character and weapon artwork is original repository-MIT work. No Unvanquished body, armour, creature or weapon mesh or texture remains in any shipping GLB under `public/assets/models/`, `public/assets/models/plain/` or `public/assets/brood-growth/`.

The Meridian campaign's first-person suit gloves and cryopod canopy are original procedural artwork in `src/ui/campaign/CryoCanopy.ts`. The marine's pickup and listening poses use the existing skeleton, animated by `src/render/motion/MarineMotion.ts`. The new artwork and motion code use the repository MIT license.

The retained Unvanquished skeletons, sockets and clips keep their Creative Commons attribution.

| Shipped file | Original artwork (MIT) | Rebuild source |
|---|---|---|
| `marine.glb` | Bathys salvage marine, neutral and four Division kits, baked textures | `tools/assets/k12-hero/bathys.py`, `marine.py`, `rebuild.sh` and `tools/assets/v5-pbr-kit/` |
| `brute.glb` | Bonecrusher Brute, Siegebreaker elite and Graveback Warden | `tools/assets/actor-remodel/tide/brute.py`, with the jaw and hand construction in `grave/brute.py` |
| `dretch.glb`, `marauder.glb` | Crawler and Spitter | `tools/assets/actor-remodel/tide/` (crawler.py, spitter.py) |
| `basilisk.glb`, `dragoon.glb` | Stalker and Brood carrier | `tools/assets/actor-remodel/tide/` (stalker.py, carrier.py) |
| `matron.glb` | Brood Matron | `tools/assets/actor-remodel/tide/matron.py` |
| `skate.glb`, `needle.glb`, `leech.glb`, `blister.glb` | Razor skate, Needle, Blood leech and Blister | Matching Python files in `tools/assets/actor-remodel/tide/`, using the Dretch armature |
| `reaper.glb`, `viper.glb`, `harrier.glb` | Reaper, Viper and Harrier | Same directory, using the Basilisk armature |
| `mortar.glb`, `quillback.glb`, `siren.glb` | Mortar snail, Quillback and Siren | Same directory, using the Marauder armature |
| `bastion.glb`, `ram.glb`, `mauler.glb` | Bastion, Gore ram and Mauler | Same directory, using the Tyrant armature |
| `weaver.glb`, `bell.glb`, `choir.glb` | Weaver, Toll bell and Choir | Same directory, using the Dragoon armature |
| `brood-pod.glb`, `brood-pod-ktx.glb` | Animated brood pod | `tools/assets/actor-remodel/grave/pod.py` |
| `tyrant.glb` | Reactor Vault Queen for legacy saves | `tools/assets/actor-remodel/grave/queen.py` |
| `pistol.glb`, `rifle.glb`, `shotgun.glb`, `plasma.glb`, `rocket.glb` | Bathys prop geometry and baked textures | `tools/assets/ka12-weapons/` |

The [Tide generator](../tools/assets/actor-remodel/tide/README.md) builds the mesh, skin weights and surface maps for both ranks of the 21 current families and the two guardians. It uses the modelling and baking tools in `grave/`, which also builds the pod and legacy Queen. The exporter and motion generator in `tools/assets/actor-remodel/molt/` adapt the enemy banks under their existing terms.

The Matron and the brood pod are original throughout, including rig and animation. No third-party data remains in them.

Unvanquished character skeletons, joint hierarchy/rest transforms, inverse bind data, attachment sockets and retained legacy animation clips remain in `marine.glb`, `dretch.glb`, `basilisk.glb`, `marauder.glb`, `dragoon.glb`, `brute.glb` and `tyrant.glb`, in both `public/assets/models/` and `public/assets/models/plain/`. The animation-only motion banks in `public/assets/models/motion/` hold Containment-authored clips on those retained skeletons and remain separately attributed in `public/assets/models/motion/CREDITS.md`. These data keep the Creative Commons terms and source contributors in `public/asset-credits.html`; MIT does not relicense them. Tyrant attribution covers the Brute, the Warden, Bastion, Gore ram, Mauler and the legacy Queen.

The sixteen additional GLBs in the table each retain the corresponding named armature and inverse binds. New pivots extend these hierarchies. They share the original family's animation data at runtime. Razor skate, Needle, Blood leech, Blister, Reaper, Harrier, Mauler, Bastion, Gore ram, Spitter, Mortar snail, Quillback, Siren, Weaver, Toll bell and Choir also embed Blender-authored attack curves for their adapted armatures. Fifteen of the sixteen new families also include their own locomotion curves. The Viper uses an articulated spine driven at runtime for both locomotion and attacks. These skeletal adaptations are distributed under CC BY-SA 4.0, as with the separate motion banks. The adapted rigs keep the source credits and Creative Commons terms in [the in-game credits](../public/asset-credits.html). All newly authored geometry, materials, generator code, motion code and studio compositions use the repository MIT license.

The offline actor, motion and weapon packers use glTF Transform and meshoptimizer under their MIT licenses; see `glTF-Transform-LICENSE.txt` and `meshoptimizer-LICENSE.txt`. Weapon and creature textures are encoded to KTX2 offline with Khronos KTX-Software `toktx`; see `T12-textures-NOTICE.md`. None of these tools ship. The runtime decoder bundled in Three.js uses meshoptimizer; existing Three and meshoptimizer notices are retained.
