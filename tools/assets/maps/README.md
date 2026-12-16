# Map models

Each rebuilt map has one generator folder here, one model in `public/assets/maps/<id>.glb`.


```sh
blender -b -P tools/assets/maps/kit/preview.py -- awakening-bay pod   # look at one part
blender -b -P tools/assets/maps/kit/build.py -- awakening-bay         # build the model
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

## Surface

The model is plain glTF: a few standard materials and one color per corner (`COLOR_0`, linear).
No textures and no custom attributes. The game loads it as it is and lights it like
everything else.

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
