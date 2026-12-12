---
name: containment-actor-art
description: Rebuild or art-direct Containment enemy, boss, brood pod, marine, Division suit and held prop models, their skinning, animation and portraits. Use for Blender sculpts, GLB exports, game-distance readability, reference studies and troubleshooting bad actor renders in this repository.
---

# Containment actor art

Read the root AGENTS.md first. Run commands from the project root. Keep work in this checkout and local study renders under artifacts/. Follow [the approved Brute study and species map](../../../tools/assets/actor-remodel/grave/README.md).

## Design a form that survives the game camera

1. Save a baseline from the built game. Pick one real movement reference and one structural reference. Record their URLs and the specific design observation. Keep photos out of shipping textures and geometry.
2. Write down what the silhouette must communicate at 480×270. Block it from an empty scene in the rig's bind space. Carry over the attachment points, joint names, stance and timing. Build the torso, load-bearing limbs and characteristic negative spaces before adding seams or surface wear. Compare front, three-quarter, overhead and rear poses under identical lights.
3. For the brood, make the mouth or attack organ tell the player which way the creature is facing. Keep faces mostly eyeless. Avoid paired lights, faceplates and extra layered masks. Separate dark tissue from ivory cutting edges. Save bright emission for a specific action or organ. For a marine, check the visor, shoulder, hands and pack as one silhouette while aiming. Change the equipment outline between Divisions. Stage each held prop in the real animated hands.
4. Inspect the first finished form in idle, mid-stride and attack before repeating it across ranks. If it reads poorly, fix the large masses and pivots. Check that the elite or boss changes the outline even in a monochrome thumbnail.

## Rebuild only the affected family

- Follow [the creature exporter](../../../tools/assets/actor-remodel/molt/README.md) for a single family or the roster. Replace skin geometry and maps. Preserve the named sockets, semantic masks, inverse binds, animation phases and separate attribution. Check every LOD and deployed texture variant. A white silhouette warrants checking image bytes against GLB MIME types and required extensions.
- Follow [the suit recipe](../../../tools/assets/k12-hero/README.md) for the playable body and close-up source, or [the prop recipe](../../../tools/assets/ka12-weapons/README.md) for held artwork. Rebuild the selection source before regenerating portraits. Check articulation through stride, aim, action and recovery.
- Keep visual motion out of hit logic. Respect actor pooling, full reset, freeze, rank swaps and corpse persistence. Preserve automatic graphics recovery, warmup and shared buffer ownership. Keep existing credits and document new contributors in THIRD_PARTY/Character-assets-NOTICE.md and public/asset-credits.html.

## Inspect the result

Run npm run build. Render a filtered studio pass into an isolated folder before publishing. View the actual images, including combat under both graphics presets. Check tangencies at joints, sliding feet, clipped extremities, washed highlights and accidental eye shapes. Keep a reproducible studio shot description if the change needs a new angle.

```sh
mkdir -p artifacts/actor-review
node tools/assets/actor-remodel/studies.mjs brute-base brute-elite warden > artifacts/actor-review/study.json
node scripts/nextgen/studio.mjs artifacts/actor-review/study.json --out=artifacts/actor-review/views
node scripts/nextgen/studio.mjs --only='^(lesson-|weapon-|key-portrait-|route-threat-)' --out=artifacts/actor-review
npm run capture -- --label=actor-review --scenarios=c6-silhouettes:armory,c6-frozen-silhouettes:armory,g2-kiting-low:armory,play16-warden,play16-brood
```

Refresh affected studio art and its manifest together, rebuild and play the desktop game. Follow the root campaign and benchmark guidance. Keep the legacy Queen out of current-story galleries. Report the views and rooms actually reviewed and any unverified animations or tiers.
