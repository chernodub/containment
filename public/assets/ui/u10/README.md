# The Lunge and Final Transmission

The cover uses five registered Blender renders of Containment models. The title menu occupies the shadowed pressure door. The static cover uses the same composition as the parallax layers. Keep the 2560 × 1440 plates aligned when changing the framing.

Run these commands from the repository root with Blender and the project dependencies installed.

```sh
npm run build
sh tools/assets/aaa-art/title-aaa/a2-lunge/rebuild.sh
node tools/assets/u10-keyart/deliver_u10.mjs --raw=artifacts/nextgen/aaa-art/title-aaa/a2-lunge/plates --title-only
```

The rebuild exports the current Breacher pose and high-detail marine, places the current creature models in the doorway and renders the five plates with the same lens. Review the small composition, the registered pair and the cast bounds in `artifacts/nextgen/aaa-art/title-aaa/a2-lunge/review`. Check the real title with Continue and the Infinite entry visible before delivery.

The ending and liaison portraits use the game renderer. Their cameras and lighting live in `scripts/nextgen/studio/books/key.mjs`. Build the game before capturing them. Keep the uncompressed ending master outside public assets.

```sh
npm run build
node scripts/nextgen/studio.mjs --only='^key-portrait-'
node scripts/nextgen/studio.mjs --only='^key-ending$' --out=artifacts/ui-ending
node tools/assets/u10-keyart/deliver_u10.mjs --ending=artifacts/ui-ending/key-ending.png --ending-only
```

Build again to include the new images in the distributed game. Original staging and artwork are under the repository MIT license. See `/asset-credits.html` for retained model, skeleton and motion credits.
