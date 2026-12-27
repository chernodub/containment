# Brood export and motion

> For the **current 21 families, Warden and Matron**, use the [Tide exporter](../tide/README.md). The commands here recreate the earlier animation sources and the retained pod and legacy Queen. Running the old exporter against the whole roster overwrites current skins.

Run from the root with npm dependencies installed and Blender 5.3 on PATH. Set BLENDER to select a different executable. See the [sculpt guide](../grave/README.md) for visual references, anatomy and skinning.

```sh
node tools/assets/actor-remodel/molt/build.mjs --only=brute --out=artifacts/creature-study/assets
node tools/assets/actor-remodel/molt/build.mjs
npm run build
node scripts/nextgen/studio.mjs --creature-cards
npm run build
```

The first command stages one family. The second publishes the entire brood. For a single deployment use the first command without the output override. Supported names are dretch, basilisk, marauder, dragoon, brute, matron, brood-pod and tyrant. The Warden shares brute. The legacy Queen uses tyrant.

- `build.mjs` reads templates at the pinned Git revision in its source. That revision must be available to git show. For offline use, pass `--source=DIR` with the original GLBs and motion banks together in a flat directory. Never use already processed banks as input.
- Keep the rig hierarchy, inverse bind matrices, sockets, material slots, LOD names and clip times. Every skinned primitive receives fresh vertices, indices, normals, UVs, region data and weights from the sculpt. Replace texture payloads and declare the actual image encoding. The two delivery paths share the same meshopt GLB for these actors. Matron has a single path. Pod exports include both filenames and matching manifests.
- `motion.mjs` converts anatomical axes through the inverse binds, samples existing rotations and composes secondary motion at 60 Hz. Preserve native phase times, strike markers, root travel and foot contacts. The legacy Queen and Warden use the Brute bank. Matron and pod have original rigs.
- The studio enemy subject accepts `poseFrames` to sample consecutive ticks after `settleFrames` of idle. Default poses still advance 18 ticks. Use a separate `--out` folder for studies. The creature card pass above publishes the non-explicit images and updates the manifest. Review the legacy Queen separately.
- For isolated damage studies, add `"injury": {"healthFraction": 0.28, "armorFraction": 0}` to an enemy subject. Both fractions represent the amount remaining. Omit `armorFraction` for intact armor. Sample the walk cycle to review the loaded step and compare against a windup with the same injury.

Original art and generators use the repository MIT license. Retained armatures and their adapted animations keep the terms in [the motion credits](../../../../public/assets/models/motion/CREDITS.md).
