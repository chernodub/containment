"""Canonical layout coordinates, camera ray-safety guard, and shared geometry helpers
for Map 4: Communal atrium (`communal-atrium`).

Game coordinates (gx, gy) at 32 units/metre map to Blender (gx / 32, -gy / 32, z):
+X is east, +Y is north, +Z is up, and the walkable deck is Z = 0.
"""

import math
import numpy as np

from kit import shapes, surface
from kit.shapes import outline

U = 32.0
WIDTH_M = 1360.0 / U    # 42.50 m
HEIGHT_M = 1280.0 / U   # 40.00 m


def bl(gx, gy):
    """Game (x, y) -> Blender (X, Y)."""
    return (gx / U, -gy / U)


def bl_rect(gx, gy, gw, gh):
    """Game [x, y, width, height] -> (x0, x1, y_south, y_north) in Blender metres."""
    x0, x1 = gx / U, (gx + gw) / U
    yn, ys = -gy / U, -(gy + gh) / U
    return (x0, x1, ys, yn)


# Center of the 16-sided circular drum and Great Tree basin: Game (680, 656) -> Blender (21.25, -20.50).
CENTER_GAME = (680.0, 656.0)
CX, CY = bl(*CENTER_GAME)          # CX = 21.25, CY = -20.50
DRUM_R = 556.0 / U                 # 17.375 m inner drum radius

# Clockwise game boundary -> Blender (X, Y) vertices of inner wall faces.
BOUNDARY_GAME = [
    (135, 548), (218, 347), (218, 256), (332, 256), (371, 194),
    (572, 111), (572, 48), (788, 48), (788, 111),
    (989, 194), (1142, 347), (1225, 488), (1268, 488), (1268, 824), (1225, 824),
    (1142, 965), (1142, 1056), (1028, 1056), (989, 1118),
    (788, 1201), (572, 1201),
    (371, 1118), (218, 965), (135, 764),
    (52, 764), (52, 548),
]
BOUNDARY = [bl(x, y) for x, y in BOUNDARY_GAME]

# Four curved quadrant opened irrigation canal pits (NW, NE, SE, SW).
PITS_GAME = [
    [(386, 550), (386, 446), (464, 384), (574, 384), (574, 444), (534, 458), (468, 524), (452, 550)],
    [(786, 384), (904, 384), (940, 464), (974, 550), (908, 550), (892, 524), (826, 458), (786, 444)],
    [(974, 762), (940, 848), (906, 928), (786, 928), (786, 868), (826, 854), (892, 788), (908, 762)],
    [(574, 928), (464, 928), (386, 866), (386, 762), (452, 762), (468, 788), (534, 854), (574, 868)],
]
PITS = [[bl(x, y) for x, y in pit] for pit in PITS_GAME]

# Waist-high cover rectangles (x0, x1, y_south, y_north) in Blender metres:
COVER_BANQUET = bl_rect(332, 762, 54, 104)      # 0: SW Reception Banquet Table (10.375..12.0625, -27.0625..-23.8125)
COVER_SERVICE_CART = bl_rect(786, 330, 118, 54) # 1: NE Wheeled Catering Service Cart & Programme Table (24.5625..28.25, -12.00..-10.3125)
COVER_PLANTER_BENCH = bl_rect(786, 928, 120, 54)# 2: SE Curved Stone Botanical Planter Bench (24.5625..28.3125, -30.6875..-29.00)

# Solids 0..3 (x0, x1, y_south, y_north) in Blender metres:
SOLID_TREE_BASIN = bl_rect(604, 584, 152, 144)  # 0: Great Tree & Cracked Irrigation Basin (18.875..23.625, -22.75..-18.25)
SOLID_PODIUM = bl_rect(334, 446, 52, 104)       # 1: Story Mode Arrival Welcome Podium (10.4375..12.0625, -17.1875..-13.9375)
SOLID_SIDEBOARD = bl_rect(1216, 488, 52, 84)    # 2: East Loggia Refreshment Sideboard (38.00..39.625, -17.875..-15.25)
SOLID_SETTEE = bl_rect(584, 1152, 192, 49)      # 3: South Promenade Curved Viewing Settee (18.25..24.25, -37.53125..-36.00)

SPAWN = bl(408, 656)                            # (12.750, -20.50)
EXIT_DOOR = (680.0 / U, -48.0 / U)              # (21.25, -1.50) inner north wall of security airlock recess
WEST_PORTAL = (52.0 / U, -656.0 / U)            # (1.625, -20.50) inner west wall of arrival vestibule

# Four clockwise hatches in Blender (X, Y) coordinates (game points + wall segments):
HATCHES = {
    "greywater_main": bl(276, 284),             # 0 (NW): (8.625, -8.875) below wall Y = -8.00, faces south
    "misting_return": bl(1044, 296),            # 1 (NE): (32.625, -9.25) inside NE chord (30.906,-6.0625)->(35.6875,-10.84375)
    "root_drain_sump": bl(1084, 1028),          # 2 (SE): (33.875, -32.125) above wall Y = -33.00, faces north
    "pantry_shutter": bl(316, 1016),            # 3 (SW): (9.875, -31.75) inside SW chord (11.59375,-34.9375)->(6.8125,-30.15625)
}

# Exact 54-deg / 28-deg-FOV top-of-screen camera visibility bound for the Great Tree landmark:
# In Three.js: z_three - 1.08 * y_three >= 18.18  <==>  In Blender: Y_bl + 1.08 * Z_bl <= -18.18
LANDMARK_RAY_LIMIT_BL = -18.18

ABYSS = np.array([0.002, 0.004, 0.008])


def assert_landmark_ray_safe(pieces, limit=LANDMARK_RAY_LIMIT_BL):
    """Verify every vertex of the given landmark pieces satisfies Y_bl + 1.08 * Z_bl <= -18.18,
    guaranteeing 0% occlusion of crawlers or the marine fighting immediately north of the tree."""
    worst_val = -1e9
    worst_pt = None
    x0, x1, ys, yn = SOLID_TREE_BASIN
    for piece in (pieces if isinstance(pieces, (list, tuple)) else [pieces]):
        mat_kind = piece.kit.finishes[piece.finish][0]
        if mat_kind == "glass":
            continue
        verts = piece.world_verts()
        above_deck = verts[verts[:, 2] > 0.005]
        if not len(above_deck):
            continue
        # Also ensure footprint stays within SOLID_TREE_BASIN (+2 cm tolerance at base plinth).
        if (above_deck[:, 0].min() < x0 - 0.02 or above_deck[:, 0].max() > x1 + 0.02
                or above_deck[:, 1].min() < ys - 0.02 or above_deck[:, 1].max() > yn + 0.02):
            bad_xy = above_deck[0]
            raise ValueError(
                f"Landmark piece ({piece.finish}) extends outside SOLID_TREE_BASIN {(x0, x1, ys, yn)}: "
                f"bounds X=[{above_deck[:,0].min():.3f}, {above_deck[:,0].max():.3f}], "
                f"Y=[{above_deck[:,1].min():.3f}, {above_deck[:,1].max():.3f}] (sample {bad_xy.round(3).tolist()})"
            )
        vals = above_deck[:, 1] + 1.08 * np.maximum(0.0, above_deck[:, 2])
        idx = int(np.argmax(vals))
        if float(vals[idx]) > worst_val:
            worst_val = float(vals[idx])
            worst_pt = above_deck[idx].round(3).tolist()
        if float(vals[idx]) > limit + 1e-4:
            raise ValueError(
                f"Landmark piece ({piece.finish}) violates 54-deg north-of-tree visibility ray bound! "
                f"Vertex {above_deck[idx].round(3).tolist()} has Y + 1.08*Z = {vals[idx]:.4f} > {limit}"
            )
    print(f"  landmark visibility verified: max(Y + 1.08*Z) = {worst_val:.4f} <= {limit} at {worst_pt}")


def is_tall_edge(index, boundary_game=BOUNDARY_GAME):
    """True on the northern 180-deg rotunda arc & north airlock jambs (3.60 m tall), False on cutaway edges."""
    n = len(boundary_game)
    faces = lambda i: boundary_game[(i + 1) % n][0] - boundary_game[i % n][0]
    return faces(index) > 1 or (faces(index) == 0 and faces(index + n - 1) > 1 and faces(index + 1) > 1)


def box(w, h):
    return [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]


def box_xy(x0, x1, y0, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def bar(kit, section, a, b, finish, up=(0, 0, 1), cut=None, wear=0, **more):
    """Straight extruded closed member with sharp edges."""
    return kit.sweep(outline(section, 0), [a, b], chamfer=0, up=up, finish=finish, cut=cut, wear=wear, **more)


def on_wall(kit, a, b):
    """Local frame along a clockwise wall segment: +X from a->b, +Y outward, +Z up."""
    return kit.placed(at=(*a, 0), turn=math.degrees(math.atan2(b[1] - a[1], b[0] - a[0])))


def darken(pieces, where, to=ABYSS):
    """Fade vertex colors toward `to` where `where(world_points) -> 0..1`."""
    for piece in (pieces if isinstance(pieces, (list, tuple)) else [pieces]):
        piece.effects.append(
            lambda c, fn=where, target=to: setattr(
                c, "color", surface._mix(c.color, target + c.color * 0.015, np.clip(fn(c.p), 0, 1))
            )
        )


def folded_leaf(kit, base, tip, half_width, arch, color, thickness=0.024):
    """Closed lanceolate blade, chalky along the fold, dark at the stem."""
    base, tip = np.asarray(base), np.asarray(tip)
    axis = tip - base
    wing = np.array([-axis[1], axis[0], 0])
    wing *= half_width / np.linalg.norm(wing)
    mid = base + axis * .47 + [0, 0, arch]
    pts = [base, mid-wing, tip, mid+wing, mid+[0, 0, thickness], mid-[0, 0, thickness]]
    faces = [shapes.Face([[a, b, pole]], smooth=pole) for i in range(4)
             for a, b, pole in ((i, (i+1)%4, 4), ((i+1)%4, i, 5))]
    leaf = kit.add(shapes.Shape(np.array(pts), faces), finish="foliage", wear=0)
    root = leaf.world_verts()[0]
    tint = surface.linear(color)

    def shade(c):
        reach = np.clip(np.linalg.norm(c.p-root, axis=1)/np.linalg.norm(axis), 0, 1)
        c.color = tint * ((.34+.85*reach)*(.82+.32*c.n[:, 2]-.16*c.n[:, 0]))[:, None]

    leaf.effects.append(shade)
    return leaf
