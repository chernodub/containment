# Character and arsenal asset scope

Shipping character and weapon artwork is original repository-MIT work. No Unvanquished body, armour, creature or weapon mesh or texture remains in any shipping GLB under `public/assets/models/`, `public/assets/models/plain/` or `public/assets/brood-growth/`.

The Meridian campaign's first-person suit gloves and cryopod canopy are original procedural artwork in `src/ui/campaign/CryoCanopy.ts`. The marine's pickup and listening poses use the existing skeleton, animated by `src/render/motion/MarineMotion.ts`. The new artwork and motion code use the repository MIT license.

The retained Unvanquished skeletons, sockets and clips keep their Creative Commons attribution.

| Shipped file | Original artwork (MIT) | Rebuild source |
|---|---|---|
| `marine.glb` | Bathys salvage marine, neutral and four Division kits, baked textures | `tools/assets/k12-hero/bathys.py`, `marine.py`, `rebuild.sh` and `tools/assets/v5-pbr-kit/` |
| `brute.glb` | Bonecrusher Brute, Siegebreaker elite and Graveback Warden | `tools/assets/actor-remodel/grave/brute.py` |
| `dretch.glb`, `marauder.glb` | Crawler and Spitter base and elite forms | `tools/assets/actor-remodel/grave/` (crawler.py, spitter.py) |
| `basilisk.glb`, `dragoon.glb` | Stalker and Carrier base and elite forms | `tools/assets/actor-remodel/grave/` (stalker.py, carrier.py) |
| `matron.glb` | Brood Matron | `tools/assets/actor-remodel/grave/matron.py` |
| `brood-pod.glb`, `brood-pod-ktx.glb` | Animated brood pod | `tools/assets/actor-remodel/grave/pod.py` |
| `tyrant.glb` | Reactor Vault Queen for legacy saves | `tools/assets/actor-remodel/grave/queen.py` |
| `pistol.glb`, `rifle.glb`, `shotgun.glb`, `plasma.glb`, `rocket.glb` | Bathys prop geometry and baked textures | `tools/assets/ka12-weapons/` |

The creature meshes, skin weights and surface maps are generated in Blender by `tools/assets/actor-remodel/grave/`. The exporter and motion generator in `tools/assets/actor-remodel/molt/` adapt the enemy banks under their existing terms.

The Matron and the brood pod are original throughout, including rig and animation. No third-party data remains in them.

Unvanquished character skeletons, joint hierarchy/rest transforms, inverse bind data, attachment sockets and retained legacy animation clips remain in `marine.glb`, `dretch.glb`, `basilisk.glb`, `marauder.glb`, `dragoon.glb`, `brute.glb` and `tyrant.glb`, in both `public/assets/models/` and `public/assets/models/plain/`. The animation-only motion banks in `public/assets/models/motion/` hold Containment-authored clips on those retained skeletons and remain separately attributed in `public/assets/models/motion/CREDITS.md`. These data keep the Creative Commons terms and source contributors in `public/asset-credits.html`; MIT does not relicense them. Tyrant attribution covers the Brute, the Warden and the legacy Queen.

The offline actor, motion and weapon packers use glTF Transform and meshoptimizer under their MIT licenses; see `glTF-Transform-LICENSE.txt` and `meshoptimizer-LICENSE.txt`. Weapon textures are encoded to KTX2 offline with Khronos KTX-Software `toktx`; see `T12-textures-NOTICE.md`. None of these tools ship. The runtime decoder bundled in Three.js uses meshoptimizer; existing Three and meshoptimizer notices are retained.
