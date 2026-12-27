# Map models

Each rebuilt map has one generator folder here, one model in `public/assets/maps/<id>.glb`.

```sh
blender -b -P tools/assets/maps/kit/preview.py -- awakening-bay pod   # look at one part
blender -b -P tools/assets/maps/kit/build.py -- awakening-bay         # build the model
node tools/assets/maps/kit/pack.mjs awakening-bay                     # compress it for the game
```

## Space

Blender metres, Z up. One metre is 32 game units. A point `(x, y)` in a map's layout file
is Blender `(x / 32, -y / 32, height)`: north on the map is +Y in Blender, and the deck is
height 0. In the game that point is `(x / 32, height, y / 32)`.

The camera never moves around. It looks north and down at about 54 degrees, from the south,
with a narrow 28 degree lens. One metre is about 69 pixels wide at 1920×1080. So:

- Tops and south faces are what people see. Spend detail there. North faces and undersides
  are never seen: leave them simple, or leave the faces out if nothing reflects them.
- A detail smaller than 2 cm is invisible. A step, groove or gap needs 3 cm or more to read.
- The game draws a thin dark ink line where depth or direction changes sharply. A hundred
  tiny steps become a hundred black lines. Use a few clear forms, with calm surfaces between.

## What a part is

`<map>/parts/<name>.py` holds `build(kit)`. It adds meshes to the kit and returns nothing.
It is deterministic: use `kit.random(name)`, never the clock or global `random`.

Every mesh is closed, faces outward, and is socketed at least 1 cm into what carries it.
Two visible faces never share a plane: keep them 1 cm apart or more.

[fittings.py](kit/fittings.py) provides a local frame for cover. Give `footprint` the same top-left corner, width and depth as the solid in the map plan, in game units. Model in metres about its centre. Pad heights measure from the bottom. Boss heights measure to the axle centre.

## Surface

The model is plain glTF: a few standard materials and one color per corner (`COLOR_0`, linear).
The meshes need no UVs or material textures. The builder also packs one small, greyscale
occlusion image in the scene extras. It travels and loads with the model.

| Material | Roughness | Metalness | For |
|---|---|---|---|
| `paint` | 0.62 | 0.10 | painted steel, ceramic, plastic shells |
| `metal` | 0.38 | 0.80 | bare steel, rails, rods, worn edges of painted parts |
| `soft` | 0.88 | 0.00 | rubber, hose, cloth, foam, grime, dark recesses |
| `glow` | 0.40 | 0.00 | lamps and life lights. Gives off its own color |
| `glass` | 0.12 | 0.00 | see-through covers |

Each material is one draw call per object, so use only these. Wear, dirt and frost are color:
bright chamfers where hands and loads rub, darker and browner toward the floor, pale blue-white
where cold air settles. Large flat faces hold no gradient, so cut them where one is needed.

## Names

Objects are joined by group before export. The group `static` never moves.
Any other name, such as `door-leaf`, is a separate object the game
can move, with its origin at the pivot.

## Text

No names, numbers or words in models. The game adds text on its own small surfaces.

## The game side of a map

| What | Where |
|---|---|
| Layout: walls, pits, solids, hatches, exit | `src/game/maps/<map>.ts`, listed in `src/game/maps/index.ts` |
| Scene: model, light, lamps, moving things | `src/render/maps/<map>.ts`, listed in `src/render/maps/index.ts` |
| Plain blocks to judge a layout before modelling | `greybox.ts` |
| Light for the whole map, and a ceiling that keeps it out of where it should be dark | `light.ts` |
| Two-leaf door, glow in the hatches, cold air | `door.ts`, `hatches.ts`, `vapour.ts` |

A map may use four lamps. Low quality keeps the first two, so put the ones that carry the
story first. A lamp draws a soft pool on the floor when its `distance` is at most 1.6 times
its height. Farther than that, the pool gets a hard edge.

When cover sinks into the dark and no lamp is left, add a `wash` to the map's light: a soft
patch from above that costs almost nothing and looks the same on Low. At most two. It lights the
deck and models, not characters. Paint the top edges of cover lighter than the deck as well, so
its outline survives without light.

## Deck light

[occlusion.py](kit/occlusion.py) samples the static triangles at four plan units per texel
using a fixed hemisphere of 32 directions. The probe starts 48 mm above the deck. Near
surfaces count more than distant ones and the ray ends at 2.4 m. Moving groups, glass
and glow faces leave the field open. Keep doors and moving lifts in their pivot groups
so the open position has no baked shadow from the closed one.

For a fixed work light or a high window, the optional `AREA_LIGHTS` in
`map.py` casts a soft shadow from the same geometry. For example, the
morning lamp over the litter is `(1171, 256, 400, 35, 815, .77)`. The first
two values are its position on the plan. Then come height above the deck,
radius of the luminous face and horizontal reach, all in plan units. The last
value is the fraction of light it supplies at its centre. Place the disc
below its housing so it can see the floor. Each probe samples 32 points on
the disc. The four probes in a square use different parts of a 128-point
pattern. A filter blends their results into the same greyscale image as the
contact shadows.

In the scene's `deckLight`, set a base shade, then place the light pools and panes
in **plan units**. Pool sizes are radii. Angles are in radians. A beam runs from the
first point to the second. RGB values are linear gains with `0x707070` neutral.
[deckLight.ts](../../../src/render/maps/deckLight.ts) folds the occlusion into that
field before readiness. Only the upward surfaces near deck level receive it. The field
belongs to the prepared room and remains the same on High and Low.

The same texture keeps floor warnings off the outside of the hull and out
of shafts. After drawing the light, the map sets alpha to half outside the
boundary and inside every pit. Half alpha retains the colour of the light on
overhanging metal. On deck the alpha stays at one. Only the ground warnings
sample it. A projectile or raised link can cross the gap. This mask has no
role in collision or damage.

Set `deckLight.beyond` to the colour of the compartment on the other side of a
sliding door. The light spreads onto the threshold as the leaves separate.
Keep the `door-left` and `door-right` pivots symmetric about the opening, in
room space. Their actual travel sets the opening, even when a crank controls
the door. The objective coordinates can sit well inside the room.

## Checking the packed room

Walk from the entrance to the far side of the landmark, turn and come back. A
single still can hide a hole in the hull, an unsupported load or a blocked shot.

- **Keep the ship closed.** In the [Transmission chamber](transmission-chamber/parts/aperture.py)
  the dish sits outside a sloped pane. Follow the sill, jambs and header around
  the glass from both ends of the room. A little of the dish disappears behind
  the frame at a steep angle. A gap that shows stars beside the frame is a leak.
- **Check what carries a body.** A pit in the [plan](../../../src/game/maps/contract.ts)
  stops the marine and lets shots cross. [DeathRagdolls](../../../src/render/DeathRagdolls.ts)
  uses the packed room's static triangles. In [Swarm junction](swarm-junction/parts/deck.py)
  continuous walls meet a lower deck. Follow a fall until the body settles.
  A second blast can push it under the opposite bank if the walls end too soon.
  Keep glow and trim that should carry no weight out of those collisions with
  `userData.ragdollCollision = false` on the relevant meshes.
- **Check a sealed window from both sides.** The ragdoll pass skips meshes whose
  materials are all hidden or transparent below half opacity. In the
  [Diagnostic gallery](../../../src/render/maps/diagnosticGallery.ts) the steel
  sill borrows the closed pane's geometry in sill coordinates. A body can hit
  the glass without an extra visible pane.
- **Look between the bars.** A body can span several treads while its final
  support ray passes between them. The [relay grates](relay-racks/parts/deck.py)
  have clear inserts seated in the rails. Pack those inserts in a single
  `guards` group, then call [`glazedDeck`](../../../src/render/maps/model.ts)
  with the opaque deck mesh, opacity and roughness. The deck borrows the
  actual inserts for collisions. Leave open wells clear. Where stone and
  metal meet, check the packed joints too. Separate quantization can open
  a hairline gap even when the Blender vertices coincide.
- **Watch the exit through a clear and a revisit.** Intermission freezes the map
  clock. Pass `exitOpen` and `snapExit` to the [door](../../../src/render/maps/door.ts)
  so the leaves match the lamp even on a cached entry. Report moving shadow
  casters from `update`. Use [`cleared`](../../../src/render/maps/contract.ts)
  for story changes that should wait for completion. An escort can open the
  door while the fight is still running.

## Replacing an old room

The old rooms are dressed by about thirty tables that list every room. A rebuilt map uses
none of them. `python3 tools/assets/maps/prune_old_room.py <room-id>` takes the room out of
those tables and lists what is left to remove by hand. Then capture a tour of the other
rooms before and after: they must look the same.
