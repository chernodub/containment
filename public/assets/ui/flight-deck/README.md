# Flight Deck

The original Containment paintings and transparent title insignia were created with OpenAI image generation for the game. The pressure door takes its framing and marine from the original Blender cover, The Lunge. The other paintings use the pressure door as a visual reference. These assets and the procedural material samples use the repository MIT license.

- `pressure-door.jpg` is the starting view and the backdrop for Expedition.
- `infinite.jpg` and `berth-13.jpg` fade in when the corresponding mode has focus.
- `insignia.webp` is the transparent three-to-two title print. Keep its proportions and the clear left side of the paintings when replacing art.
- `grain.png` and `wear.png` are tileable, fixed noise and scratch samples. They stay stationary during play.

The controls, badges, meters and paper overlays are drawn in HTML, CSS and SVG. The menu and startup share artwork through `src/ui/screens/title/keyArt.ts`. Preserve the self-hosted typeface licenses in `public/fonts` and `THIRD_PARTY`.
