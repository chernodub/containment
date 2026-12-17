"""Twin-span cryogenic pod chasm, stripped dark spare rack, bridges, kerbs, rails and climb breach.

Passenger vault is split by two deep octagonal cryo-pod chasms (`SOUTH_PIT` and `NORTH_PIT`)
spanned by the Central Bridge (`Y = -25.9375 .. -19.375`) and the North Crossing (`Y > -9.0625`).

Space: Blender metres, Z up, deck at Z = 0, +X east, +Y north. The game camera looks north
and down at 54 degrees, so the South Chasm north pod wall (Bay 4 taped pod, Bays 5 & 6
stripped dark spare rack), the open-web bridge trusses, and the `'stripped rack'` chasm-climb
breach on the Central Bridge north lip are authored for immediate first-frame and 480x270
readability.
"""

import math
import sys
from pathlib import Path

import numpy as np
from mathutils import Matrix

_PARTS = str(Path(__file__).resolve().parent)
if _PARTS not in sys.path:
    sys.path.insert(0, _PARTS)

from kit import shapes, surface  # noqa: E402
from kit.shapes import arc, outline, rect, round_bar  # noqa: E402
from shared import (  # noqa: E402
    ABYSS,
    BRIDGE_N,
    BRIDGE_S,
    CHASM_E,
    CHASM_W,
    COVER_CLAMP,
    COVER_CONSOLE,
    NORTH_CHASM_N,
    NORTH_CHASM_S,
    NORTH_PIT,
    RACK_BAYS,
    RACK_PITCH,
    SOUTH_CHASM_N,
    SOUTH_CHASM_S,
    SOUTH_PIT,
    STRIPPED_BAYS,
    TAPED_BAY,
    bar,
    bay_x,
    box,
    darken,
    mini_capsule,
    spark,
)

# Shaft & kerb dimensions
KERB = 0.42
KERB_TOP = 0.14
WALL_INSET = 0.32          # inner face of shaft wall, tucked 10 cm behind the 0.42 m kerb lip
WALL_THICK = 0.22
SOUTH_FLOOR = -17.6
NORTH_FLOOR = -20.4

# Rack & pod geometry (matches POD_SCALE = 0.86 in pods.py)
LEAN = 84                  # 6 deg backward lean
TIER_STEP = 2.82
RAIL = -0.18               # running face of guide rails in rack local Z
WALL_BACK = -0.45          # back of guide-rail T-stem
BANDS = (-0.0344, -0.6364)
NEAR_PODS = ("pod-closed-a", "pod-closed-b", "pod-closed-c")
FAR_POD = "pod-closed-far"
TAPED_POD = "pod-taped"

# Guard rails & `'stripped rack'` climb breach
LINE = 0.085               # rail centreline inset on kerb upstand
TOP, KNEE = 1.12, 0.62
BREACH = (16.72, 18.28)    # Central Bridge north lip breach (centred at X = 17.50)

LIE = shapes.Matrix(((1, 0, 0), (0, 0, 1), (0, -1, 0)))  # extrude (x, -z) jaw along rack +Y


# ------------------------------------------------------------------------------ polygon helpers

def _ccw_pit(pit):
    """Return 8-vertex pit polygon wound CCW in Blender XY, starting at the SW south corner.

    Edge order (CCW):
      0->1: south edge (+X)    1->2: SE chamfer    2->3: east edge (+Y)    3->4: NE chamfer
      4->5: north edge (-X)    5->6: NW chamfer    6->7: west edge (-Y)    7->0: SW chamfer
    In `kit.sweep(..., closed=True, up=(0, 0, 1))`, section +x points INWARD into the chasm.
    """
    pts = list(reversed(pit))  # shared.py pits are CW in Blender XY; reversing makes them CCW
    # Rotate list so index 0 is the SW south corner (min X among min Y vertices).
    min_y = min(p[1] for p in pts)
    start = min((i for i, p in enumerate(pts) if abs(p[1] - min_y) < 1e-4), key=lambda i: pts[i][0])
    return pts[start:] + pts[:start]


def _inset_poly(pit_ccw, d):
    return outline(pit_ccw, 0).inset(d).corners


def _west_cold(p):
    """1 near the icy west chasm wall, fading to 0 toward the east."""
    return np.clip(1.0 - (p[:, 0] - CHASM_W) / 10.5, 0.0, 1.0)


def _climb_highlight(p):
    """Subtle depth-fade relief along the `'stripped rack'` ladder climb."""
    dx = np.clip((1.15 - np.abs(p[:, 0] - 17.50)) / 0.55, 0.0, 1.0)
    dy = np.clip((0.95 - np.abs(p[:, 1] - (BRIDGE_N + 0.35))) / 0.45, 0.0, 1.0)
    dz = np.clip((p[:, 2] + 8.4) / 1.4, 0.0, 1.0)
    return dx * dy * dz


# ------------------------------------------------------------------------------ twin octagonal shafts

def shaft(kit, pit_ccw, floor_z, is_north):
    """Closed octagonal shaft wall, 45 deg corner box-piers, ring beams and deep cross-ties."""
    path = [(x, y, 0.0) for x, y in pit_ccw]

    # Outer closed octagonal shaft shell: inward 0.10..0.32, Z = floor_z .. -0.02 (tucked into kerb).
    wall_sec = [(WALL_INSET - WALL_THICK, floor_z - 0.15), (WALL_INSET, floor_z - 0.15),
                (WALL_INSET, -0.02), (WALL_INSET - WALL_THICK, -0.02)]
    kit.sweep(outline(wall_sec, 0), path, closed=True, finish="hull", cut=2.8, wear=0)

    # Solid dark abyss floor slab socketed 12 cm into the shaft wall.
    floor_poly = _inset_poly(pit_ccw, WALL_INSET - 0.12)
    kit.plate(outline(floor_poly.tolist(), 0), 0.30, edge=0, finish="dark", at=(0, 0, floor_z - 0.25), wear=0)

    # Heavy vertical structural box-piers centred on the 4 chamfered 45 deg corner faces
    # (4 per pit = 8 chamfered 45 deg corner piers across the twin chasms).
    inner = _inset_poly(pit_ccw, WALL_INSET)
    for idx in (1, 3, 5, 7):
        a = inner[idx]
        b = inner[(idx + 1) % 8]
        mid = 0.5 * (a + b)
        tangent = b - a
        tangent = tangent / np.linalg.norm(tangent)
        inward = np.array([-tangent[1], tangent[0]])
        angle = math.degrees(math.atan2(tangent[1], tangent[0]))
        with kit.placed(at=(mid[0], mid[1], 0.0), turn=angle):
            # Main slate box-pier (0.56 m wide along chamfer, socketed 14 cm into wall, proud 18 cm).
            bar(kit, box(0.56, 0.32), (0, 0.02, -0.10), (0, 0.02, floor_z + 0.05), "slate", (0, 1, 0), cut=2.4)
            # Petrol edge flanges flanking the pier for bold architectural shadow lines.
            for sx in (-0.29, 0.29):
                bar(kit, box(0.08, 0.20), (sx, 0.03, -0.12), (sx, 0.03, floor_z + 0.05), "petrol", (0, 1, 0), cut=3.0)
            # Heavy horizontal pier collar bands aligned with the ring beams.
            for z in (-4.5, -9.0, -13.5):
                bar(kit, box(0.66, 0.38), (0, 0.04, z - 0.20), (0, 0.04, z + 0.20), "petrol", (0, 1, 0))

    # Horizontal octagonal ring beams at Z = -4.5, -9.0, -13.5 m.
    for z in (-4.5, -9.0, -13.5):
        ring_sec = [
            (WALL_INSET - 0.08, z - 0.17), (WALL_INSET + 0.11, z - 0.17),
            (WALL_INSET + 0.11, z - 0.09), (WALL_INSET + 0.15, z - 0.06),
            (WALL_INSET + 0.15, z + 0.06), (WALL_INSET + 0.11, z + 0.09),
            (WALL_INSET + 0.11, z + 0.17), (WALL_INSET - 0.08, z + 0.17),
        ]
        kit.sweep(outline(ring_sec, 0), path, closed=True, finish="slate", cut=2.4, wear=0)

    # Deep chasm cross-tie girders at Z = -11.5 m and Z = -15.5 m (placed strictly in open gaps).
    girder_sec = shapes.i_beam(height=0.38, width=0.22, flange=0.045, web=0.04)
    wx, ex = CHASM_W + WALL_INSET - 0.08, CHASM_E - WALL_INSET + 0.08
    if is_north:
        # Pass cleanly through the gaps between the 5 side-wall bays (centres -11.32 .. -17.08 -> gaps -13.48, -16.36).
        for z in (-11.5, -15.5):
            for y in (-13.48, -16.36):
                bar(kit, girder_sec, (wx, y, z), (ex, y, z), "dark", cut=2.4)
                # Diagonal gusset haunches at both wall ends.
                for sx, x_wall in ((1, CHASM_W + WALL_INSET), (-1, CHASM_E - WALL_INSET)):
                    bar(kit, box(0.14, 0.18), (x_wall - sx * 0.06, y, z - 0.85),
                        (x_wall + sx * 0.95, y, z - 0.06), "slate")
            # N-S tie struts from Y = -16.36 back to the open south shaft wall (zero pods on south wall).
            sy = NORTH_CHASM_S + WALL_INSET - 0.08
            for x in (13.90, 17.50, 21.10):
                bar(kit, box(0.18, 0.28), (x, -16.36, z), (x, sy, z), "slate", cut=2.0)
    else:
        # South Chasm: south of the side-wall pods at Z = -11.5, full span at Z = -15.5 (side racks stop at t=3).
        sy = SOUTH_CHASM_S + WALL_INSET - 0.08
        bar(kit, girder_sec, (10.75, -29.82, -11.5), (24.25, -29.82, -11.5), "dark", cut=2.4)
        bar(kit, girder_sec, (wx, -29.30, -15.5), (ex, -29.30, -15.5), "dark", cut=2.4)
        for z, gy in ((-11.5, -29.82), (-15.5, -29.30)):
            for x in (13.90, 17.50, 21.10):
                bar(kit, box(0.16, 0.24), (x, gy, z), (x, sy, z), "slate")


def mains(kit, pit_ccw, floor_z, is_north):
    """0.22 m vertical supply/return coolant mains in the west and east chamfer corners."""
    pipes = []
    inner = _inset_poly(pit_ccw, WALL_INSET)
    # Place mains on the NW/NE chamfers (indices 5, 3) and SW/SE chamfers (indices 7, 1).
    corners = (5, 3, 7, 1) if is_north else (7, 1, 5, 3)
    for idx in corners:
        a = inner[idx]
        b = inner[(idx + 1) % 8]
        # Offset slightly off the chamfer midpoint so the pipe sits cleanly beside the central box-pier.
        t_pos = 0.22 if idx in (5, 1) else 0.78
        base = a * (1.0 - t_pos) + b * t_pos
        tangent = b - a
        tangent = tangent / np.linalg.norm(tangent)
        inward = np.array([-tangent[1], tangent[0]])
        wall_in = base + inward * 0.28
        wall_back = base - inward * 0.08
        z_top = -0.68
        # Vertical 0.22 m diameter (r = 0.11 m) supply/return main turning 90 deg into the chamfer wall.
        path = [
            (wall_back[0], wall_back[1], z_top),
            (wall_in[0], wall_in[1], z_top),
            (wall_in[0], wall_in[1], floor_z + 0.05),
        ]
        pipes.append(kit.sweep(round_bar(0.11, n=12), path, 0.18, chamfer=0, finish="primer", cut=2.6, wear=0))

        # Bolted wall penetration plate & collar flange facing inward along `inward`.
        yaw = math.degrees(math.atan2(inward[1], inward[0]))
        m_wall = (Matrix.Translation((base[0], base[1], z_top))
                  @ Matrix.Rotation(math.radians(yaw), 4, "Z")
                  @ Matrix.Rotation(math.radians(90), 4, "Y"))
        with kit.placed(matrix=m_wall):
            kit.plate(rect(0.56, 0.56, 0.04), 0.045, finish="petrol", at=(0, 0, -0.02))
            kit.lathe([(0, 0), (0.175, 0), (0.175, 0.055), (0, 0.055)], sides=12, finish="primer", at=(0, 0, 0.02))
            kit.fasteners([(sx, sy, 0.025) for sx in (-0.20, 0.20) for sy in (-0.20, 0.20)],
                          (0, 0, 1), size=0.055, finish="steel")

        # Heavy expansion collars & wall support straps down the shaft.
        for zc in (-2.25, -6.4, -10.8):
            kit.lathe([(0, 0), (0.165, 0), (0.165, 0.11), (0, 0.11)], sides=12, finish="dark",
                      at=(wall_in[0], wall_in[1], zc))
        for zs in (-3.6, -7.6, -12.0):
            bar(kit, box(0.28, 0.11), (wall_back[0], wall_back[1], zs), (wall_in[0], wall_in[1], zs), "petrol")
    return pipes


# ------------------------------------------------------------------------------ spanning bridge trusses

def bridge_truss(kit, x0, x1, y_face, face_dir, haunches, pipe_specs):
    """Open-web steel Warren box-truss bridge girder (Z = -0.10 .. -0.82 m), haunches & underslung cryo-pipes.

    `face_dir` is -1 when facing south into a chasm, +1 when facing north into a chasm.
    """
    pipes = []
    y_mid = y_face - face_dir * 0.09
    z_top, z_bot = -0.155, -0.765

    # Top slate chord & bottom dark chord spanning the chasm into the chamfered piers.
    bar(kit, box(0.18, 0.11), (x0, y_mid, z_top), (x1, y_mid, z_top), "slate", cut=1.8)
    bar(kit, box(0.18, 0.11), (x0, y_mid, z_bot), (x1, y_mid, z_bot), "dark", cut=1.8)
    # Recessed inner web backing plate behind the chords so bridge thickness reads solid above.
    y_back = y_mid - face_dir * 0.095
    bar(kit, box(0.06, 0.20), (x0, y_back, -0.18), (x1, y_back, -0.18), "hull", cut=2.4)

    # Vertical posts & alternating diagonal Warren truss struts aligned to the 1.44 m bay grid.
    nodes = [x0 + 0.12] + [bay_x(i - 0.5) for i in range(RACK_BAYS + 1)] + [x1 - 0.12]
    # Keep strictly increasing nodes separated by at least 0.22 m.
    clean_nodes = [nodes[0]]
    for x in nodes[1:]:
        if x - clean_nodes[-1] > 0.22:
            clean_nodes.append(x)
    clean_nodes[-1] = x1 - 0.12

    for i, x in enumerate(clean_nodes):
        bar(kit, box(0.068, 0.068), (x, y_mid, z_bot - 0.02), (x, y_mid, z_top + 0.02), "steel", (0, 1, 0))
        # Thin bolted petrol gusset plates flush on the truss face at upper and lower chord nodes.
        y_gus = y_face - face_dir * 0.012
        for zn in (z_top - 0.04, z_bot + 0.04):
            bar(kit, box(0.26, 0.042), (x, y_gus, zn - 0.085), (x, y_gus, zn + 0.085), "petrol", (0, 1, 0))
            kit.fasteners(
                [(x + sx, y_face + face_dir * 0.010, zn + sz) for sx in (-0.08, 0.08) for sz in (-0.045, 0.045)],
                (0, face_dir, 0), size=0.038, kind="dome", finish="steel",
            )
        if i + 1 < len(clean_nodes):
            xa, xb = clean_nodes[i], clean_nodes[i + 1]
            # Alternate Warren diagonals so every bay forms a crisp open steel triangle.
            za, zb = (z_bot, z_top) if i % 2 == 0 else (z_top, z_bot)
            bar(kit, box(0.058, 0.062), (xa, y_mid, za), (xb, y_mid, zb), "steel")

    # 45 deg diagonal steel haunch knee-braces anchoring bridge ends into the chamfered piers.
    for a, b in haunches:
        bar(kit, box(0.16, 0.18), a, b, "steel", cut=1.2)
        # Bolted cast shoes at both ends of the haunch.
        for pt in (a, b):
            bar(kit, box(0.24, 0.24), (pt[0], pt[1], pt[2] - 0.14), (pt[0], pt[1], pt[2] + 0.14), "petrol", (0, 1, 0))

    # Twin underslung insulated cryo-pipes running across the chasm under the bridge girder.
    for py, pz, pr in pipe_specs:
        pipes.append(kit.sweep(round_bar(pr, n=10), [(x0 - 0.12, py, pz), (x1 + 0.12, py, pz)],
                               0, chamfer=0, finish="primer", cut=2.0, wear=0))
        for x in clean_nodes[1:-1:2]:
            # Petrol saddle hanger tying pipe up into bottom chord.
            bar(kit, box(0.055, 0.045), (x, py, pz), (x, y_mid, z_bot + 0.02), "petrol", (0, 1, 0))
            kit.lathe([(0, 0), (pr + 0.024, 0), (pr + 0.024, 0.055), (0, 0.055)], sides=10, finish="dark",
                      at=(x - 0.0275, py, pz), turn=(0, 90, 0))
    return pipes


def build_bridges(kit):
    """Build all three spanning bridge trusses: Central Bridge south/north lips and North Crossing."""
    pipes = []
    # 1. Central Bridge South Lip (Y = BRIDGE_S = -25.9375, facing south into SOUTH_PIT — first-frame hero!)
    ys = BRIDGE_S - WALL_INSET - 0.08  # -26.3375 (proud of -26.2575 wall, right under -26.3575 kerb lip)
    pipes += bridge_truss(
        kit, 10.72, 24.28, ys, -1,
        haunches=[
            ((10.22, -26.92, -2.35), (10.98, ys + 0.08, -0.76)),
            ((24.78, -26.92, -2.35), (24.02, ys + 0.08, -0.76)),
        ],
        pipe_specs=[(ys + 0.02, -0.89, 0.064), (ys + 0.02, -1.07, 0.060)],
    )

    # 2. Central Bridge North Lip (Y = BRIDGE_N = -19.375, facing north into NORTH_PIT — unobstructed!)
    yn = BRIDGE_N + WALL_INSET + 0.08  # -18.975
    pipes += bridge_truss(
        kit, 10.82, 24.18, yn, +1,
        haunches=[
            ((10.38, -18.42, -2.40), (12.42, yn - 0.08, -0.76)),
            ((24.62, -18.42, -2.40), (22.58, yn - 0.08, -0.76)),
        ],
        pipe_specs=[(yn - 0.04, -0.98, 0.095), (yn + 0.18, -0.98, 0.095)],
    )

    # 3. North Crossing South Lip (Y = NORTH_CHASM_N = -9.0625, facing south into NORTH_PIT)
    ync = NORTH_CHASM_N - WALL_INSET - 0.08  # -9.4625
    pipes += bridge_truss(
        kit, 10.72, 24.28, ync, -1,
        haunches=[
            ((10.22, -10.05, -2.35), (10.98, ync + 0.08, -0.76)),
            ((24.78, -10.05, -2.35), (24.02, ync + 0.08, -0.76)),
        ],
        pipe_specs=[(ync + 0.02, -0.89, 0.064), (ync + 0.02, -1.07, 0.060)],
    )
    return pipes


# ------------------------------------------------------------------------------ C-clamp jaws & racks

def _jaw_outline(open_=False, side=1):
    """C-clamp jaw in rack (x, z) cross-section.

    Closed: curves from the rail block out around the pod's flank at x = 0.22..0.28, z = +0.16.
    Open (`open_=True`): swung open 65 deg outward into the open chasm (+z) without crossing
    x = 0 into the neighbouring bay, framing empty stripped berths in gleaming bare steel.
    """
    pts = [
        (0.05, -0.04), (0.14, -0.07), (0.24, -0.02), (0.30, 0.08),
        (0.28, 0.18), (0.21, 0.20), (0.21, 0.10), (0.14, 0.03), (0.06, 0.05),
    ]
    if open_:
        a = math.radians(65)
        cx, cz = 0.09, 0.02
        ca, sa = math.cos(a), math.sin(a)
        pts = [(cx + (x - cx) * ca - (z - cz) * sa, cz + (x - cx) * sa + (z - cz) * ca) for x, z in pts]
    return [(side * x, z) for x, z in pts]


def _stripped_berth_detail(kit, lx, ty, rng):
    """Unbolted stripped berth interior: deep dark shadow channel, skeletal mounting plates with
    empty bolt bosses, and two severed umbilical hoses capped with bulbous oxblood brood-resin plugs.
    """
    resin_pieces = []

    # 1. Matte dark rubber shadow backing behind the empty berth so it reads unmistakably DEEP & HOLLOW.
    back = bar(kit, box(1.22, 0.05), (lx, ty - 1.24, -0.44), (lx, ty + 1.18, -0.44), "rubber", (0, 0, 1), wear=0)
    surface.tint(back, 0x0B1014, lambda p: np.ones(len(p)))

    # 2. Pale primer / slate skeletal mounting plates with 4 empty bolt-hole bosses each
    # (clear visual proof that pod sub-frames were cleanly unbolted in order).
    for py in (0.36, -0.64):
        plate_y = ty + py
        # Horizontal structural carrier crossbar tying between the two flanking guide rails.
        bar(kit, box(1.38, 0.055), (lx - 0.69, plate_y, -0.35), (lx + 0.69, plate_y, -0.35), "dark", (0, 0, 1))
        # Compact pale primer mounting plate with 4 drilled bolt holes.
        holes = [(-0.34, -0.078, 0.032), (0.34, -0.078, 0.032), (-0.34, 0.078, 0.032), (0.34, 0.078, 0.032)]
        kit.plate(rect(0.92, 0.28, 0.02), 0.030, holes=holes, finish="primer",
                  at=(lx, plate_y, -0.33))
        # Empty raised steel bolt-boss collars around the unbolted holes (hollow ring profile).
        boss_prof = [(0.030, 0.0), (0.060, 0.0), (0.060, 0.032), (0.038, 0.042), (0.030, 0.042)]
        for hx, hy, _ in holes:
            kit.lathe(boss_prof, sides=10, finish="steel", at=(lx + hx, plate_y + hy, -0.305))

    # 3. Two disconnected umbilical hoses curving up from the tier manifold pipe and sealed
    # with neat bulbous dark oxblood brood-resin caps.
    man_y, man_z = ty - 1.56, 0.28
    for sx, reach, drift in ((-0.26, 0.72, -0.06), (0.24, 0.92, 0.08)):
        jitter_y = rng.uniform(-0.07, 0.07)
        jitter_z = rng.uniform(-0.03, 0.04)
        p0 = np.array([lx + sx, man_y, man_z])
        p1 = np.array([lx + sx + drift * 0.4, ty - 1.32, 0.36])
        p2 = np.array([lx + sx + drift, ty - 1.56 + reach + jitter_y, 0.22 + jitter_z])
        pts = shapes.curve([p0, p1, p2], per=3)[0]
        kit.add(shapes._tube(pts, [0.036] * len(pts), 8), finish="hose", wear=0)

        # Steel crimped coupling sleeve + bulbous oxblood brood-resin cap sealing the severed end.
        tip_dir = shapes._unit(pts[-1] - pts[-2])
        m_cap = shapes.along(pts[-1] - tip_dir * 0.03, pts[-1] + tip_dir * 0.05)
        with kit.placed(matrix=m_cap):
            kit.lathe([(0, 0), (0.048, 0), (0.048, 0.055), (0, 0.055)], sides=8, finish="steel")
            # Bulbous teardrop resin plug sealing the mouth cleanly.
            cap_prof = [
                (0, 0.04), (0.052, 0.04), (0.068, 0.085), (0.074, 0.135),
                (0.058, 0.185), (0.028, 0.215), (0, 0.225),
            ]
            resin_pieces.append(kit.lathe(cap_prof, sides=10, finish="resin", wear=0))
    return resin_pieces


def _stripped_rail_resin(kit):
    """Neat trail of hardened brood resin climbing Bay 5's west guide rail (lx = +0.72, X = 18.22).

    Hugs the +X (Bay 5) flank (lx >= +0.76, world X >= 18.26) so it stops a hand's width (~0.14 m)
    short of Bay 4 (`pod-taped` right edge X = 18.085) and Bay 7 (X = 21.235).
    """
    pieces = []
    rail_x = bay_x(STRIPPED_BAYS[0] - 0.5) - 17.50  # +0.72
    waypoints = [
        (rail_x + 0.06, -2 * TIER_STEP - 1.25, -0.15),
        (rail_x + 0.09, -2 * TIER_STEP - 0.20, -0.10),
        (rail_x + 0.07, -1 * TIER_STEP - 1.35, -0.09),
        (rail_x + 0.10, -1 * TIER_STEP + 0.10, -0.11),
        (rail_x + 0.08, -1.35, -0.08),
        (rail_x + 0.10, -0.35, -0.09),
        (rail_x + 0.08, 0.45, -0.13),
        (rail_x + 0.06, 0.96, -0.17),
    ]
    pts = shapes.curve(waypoints, per=4)[0]
    radii = [0.046 + 0.018 * math.sin(i * 1.4) + 0.010 * math.cos(i * 3.1) for i in range(len(pts))]
    radii[0], radii[-2], radii[-1] = 0.016, 0.026, 0.012
    pieces.append(kit.add(shapes._tube(pts, radii, 8), finish="resin", wear=0))

    # Secondary suture bead hugging the Bay 5 ledge edges (stops cleanly at lx = +0.76, 17.5 cm from Bay 4).
    for t in (0, 1):
        ly = -t * TIER_STEP - 1.33
        spur = shapes.curve([
            (rail_x + 0.07, ly + 0.10, -0.09),
            (rail_x + 0.20, ly + 0.03, 0.16),
            (rail_x + 0.44, ly - 0.01, 0.23),
        ], per=3)[0]
        sr = np.interp(np.linspace(0, 1, len(spur)), [0, 0.3, 0.7, 1.0], [0.036, 0.050, 0.034, 0.012])
        pieces.append(kit.add(shapes._tube(spur, sr, 7), finish="resin", wear=0))

    # Neat suture gusset blobs gripping the Bay 5 upper clamp brackets.
    for t in (0, 1):
        for band in BANDS:
            by = -t * TIER_STEP + band
            blob = shapes.curve([
                (rail_x + 0.06, by - 0.14, -0.12),
                (rail_x + 0.10, by, -0.02),
                (rail_x + 0.06, by + 0.14, -0.11),
            ], per=2)[0]
            pieces.append(kit.add(shapes._tube(blob, [0.018, 0.048, 0.058, 0.044, 0.016], 7), finish="resin", wear=0))
    return pieces


def north_rack(kit, origin, tiers, deep_tiers, rng, stripped=False, taped_bay=None):
    """9-bay 84 deg-leaning cryo pod rack wall with continuous rails, ledges, clamps, manifolds & deep sub-tiers."""
    pipes, resin_pieces, sparks = [], [], []
    empty = {(t, b) for t in range(tiers) for b in STRIPPED_BAYS} if stripped else set()
    half = RACK_BAYS * RACK_PITCH / 2 + 0.06
    total_tiers = tiers + deep_tiers
    end_y = -(total_tiers - 1) * TIER_STEP - 1.45

    with kit.placed(at=origin, turn=(LEAN, 0, 0)):
        # 1. Continuous vertical T-track guide rails across ALL 9 bays (terminating cleanly under bridge truss).
        tee = [
            (-0.062, RAIL - 0.03), (-0.020, RAIL - 0.03), (-0.020, WALL_BACK), (0.020, WALL_BACK),
            (0.020, RAIL - 0.03), (0.062, RAIL - 0.03), (0.062, RAIL), (-0.062, RAIL),
        ]
        for i in range(RACK_BAYS + 1):
            lx = bay_x(i - 0.5) - 17.50
            bar(kit, tee, (lx, 1.18, 0), (lx, end_y, 0), "dark", cut=1.8)

        # 2. Continuous horizontal folded tier shelf ledges across all 9 bays.
        # Bright enamel upper shelf lip + petrol underside structural apron so empty bays read as shelves!
        ledge_petrol = [
            (0.01, -0.34), (0.01, 0.20), (-0.02, 0.25), (-0.17, 0.25),
            (-0.17, 0.19), (-0.05, 0.19), (-0.05, -0.34),
        ]
        ledge_top = [(0.06, -0.34), (0.06, 0.23), (0.02, 0.26), (0.00, 0.26), (0.00, -0.34)]
        for t in range(tiers):
            y = -t * TIER_STEP - 1.35
            bar(kit, ledge_petrol, (-half, y, 0), (half, y, 0), "petrol", cut=1.1)
            bar(kit, ledge_top, (-half, y, 0), (half, y, 0), "enamel", cut=1.1)

        # 3. Clamp housings and jaws (closed petrol on occupied pods, wide-open bare steel on stripped berths).
        clamp_tiers = min(tiers, 3)
        for t in range(clamp_tiers):
            for band in BANDS:
                y = -t * TIER_STEP + band
                for i in range(RACK_BAYS + 1):
                    lx = bay_x(i - 0.5) - 17.50
                    bar(kit, box(0.14, 0.22), (lx, y, RAIL - 0.02), (lx, y, RAIL + 0.13), "petrol", (0, 1, 0))
                    for side, bay in ((-1, i - 1), (1, i)):
                        if 0 <= bay < RACK_BAYS:
                            is_open = (t, bay) in empty
                            jaw_h = 0.145 if is_open else 0.115
                            shape = [(px, -pz) for px, pz in _jaw_outline(is_open, side)]
                            kit.sweep(
                                outline(shape, 0), [(0, 0, 0), (0, 0, jaw_h)], chamfer=0, up=(0, 1, 0),
                                finish="steel" if is_open else "petrol", wear=0.9 if is_open else 0,
                                at=(lx, y - jaw_h / 2, 0), turn=LIE,
                            )

        # 4. Stripped dark spare rack interior detail (Tiers 0..2, Bays 5 & 6) + Bay 5 rail resin trail.
        if stripped:
            for t in range(min(tiers, 3)):
                ty = -t * TIER_STEP
                for bay in STRIPPED_BAYS:
                    resin_pieces += _stripped_berth_detail(kit, bay_x(bay) - 17.50, ty, rng)
            resin_pieces += _stripped_rail_resin(kit)

        # 5. Tier coolant manifolds & occupied pod umbilical hoses.
        for t in range(tiers):
            my, mz = -t * TIER_STEP - 1.56, 0.28
            pipes.append(kit.sweep(round_bar(0.068, n=8), [(-half - 0.18, my, mz), (half + 0.18, my, mz)],
                                   0, chamfer=0, finish="primer", cut=1.8, wear=0))
            if t < 2:
                foot = -t * TIER_STEP
                for bay in range(RACK_BAYS):
                    if (t, bay) not in empty:
                        lx = bay_x(bay) - 17.50
                        way = [(lx + 0.24, my, mz), (lx + 0.22, foot - 1.36, 0.34), (lx + 0.16, foot - 1.12, 0.14)]
                        kit.add(shapes._tube(shapes.curve(way, per=2)[0], [0.032] * 5, 6), finish="hose", wear=0)

        # 6. Standoff anchor struts tying the leaning rails back into the vertical shaft wall.
        wall_y = (BRIDGE_S if origin[1] < -20 else NORTH_CHASM_N) - WALL_INSET + 0.10
        m = np.array(kit.matrix)
        for t in range(1, tiers):
            ly = -t * TIER_STEP - 1.35
            for i in (0, 3, 6, 9):
                lx = bay_x(i - 0.5) - 17.50
                p_rail = (m @ [lx, ly, WALL_BACK + 0.04, 1.0])[:3]
                if wall_y > p_rail[1] + 0.08:
                    # Place in world space by computing local delta back to the shaft wall.
                    pass

        # 7. Instanced sleeper pods (Tiers 0..tiers-1).
        for t in range(tiers):
            ty = -t * TIER_STEP
            for bay in range(RACK_BAYS):
                if (t, bay) in empty:
                    continue
                lx = bay_x(bay) - 17.50
                if t == 0 and bay == taped_bay:
                    proto = TAPED_POD
                elif t < 2:
                    proto = rng.choice(NEAR_PODS)
                else:
                    proto = FAR_POD
                kit.instance(proto, at=(lx, ty, 0))

        # 8. Deep sub-tiers (joined mini_capsule + life spark pyramids) extending into the abyss.
        caps, spks = [], []
        for t in range(tiers, total_tiers):
            ty = -t * TIER_STEP
            for bay in range(RACK_BAYS):
                lx = bay_x(bay) - 17.50
                caps.append(mini_capsule(2.35, 1.10, 0.36).moved((lx, ty, -0.05)))
                spks.append(spark(lx, ty + 0.40, 0.30, r=0.052))
        if caps:
            kit.add(shapes.join(caps), finish="ceramic", wear=0)
            sparks.append(kit.add(shapes.join(spks), finish="life", wear=0))

    # Add world-space horizontal standoff ties behind the leaning north rack into the vertical shaft wall.
    wall_y = (BRIDGE_S if origin[1] < -20 else NORTH_CHASM_N) - WALL_INSET + 0.08
    m_rack = np.array(shapes.placement(origin, (LEAN, 0, 0)))
    for t in range(1, tiers):
        ly = -t * TIER_STEP - 1.35
        for i in (0, 2, 4, 5, 7, 9):
            lx = bay_x(i - 0.5) - 17.50
            p = (m_rack @ [lx, ly, WALL_BACK + 0.03, 1.0])[:3]
            if wall_y > p[1] + 0.08:
                bar(kit, box(0.09, 0.10), (p[0], p[1], p[2]), (p[0], wall_y, p[2]), "dark")

    return pipes, resin_pieces, sparks


def side_rack(kit, side, y_centre, bays, pitch, tiers, deep_tiers, rng):
    """West (`side=-1`, faces east) or East (`side=+1`, faces west) chasm pod rack wall.

    Vertical wall-mounted steel rails hold vertically stacked 84 deg-tilted pod cradles so the
    side racks never encroach on the 9-bay north wall or 45 deg chamfer corners at any depth.
    """
    pipes, sparks = [], []
    # Origin X sits 0.50 m inside the vertical shaft wall (10.0075 / 24.9925).
    x_origin = (CHASM_W + WALL_INSET + 0.50) if side < 0 else (CHASM_E - WALL_INSET - 0.50)
    x_wall = (CHASM_W + WALL_INSET) if side < 0 else (CHASM_E - WALL_INSET)
    yaw = 90 if side < 0 else -90  # det = +1 rotations facing inward (+X or -X)
    total_tiers = tiers + deep_tiers
    z0 = -2.05
    z_bot = z0 - (total_tiers - 1) * TIER_STEP - 1.45

    # Vertical guide rails anchored directly to the vertical side shaft wall.
    x_rail = x_wall - side * 0.14
    for i in range(bays + 1):
        by = y_centre + (i - bays / 2) * pitch
        bar(kit, box(0.18, 0.10), (x_rail, by, z0 + 1.25), (x_rail, by, z_bot), "dark", (0, 1, 0), cut=2.2)

    caps, spks = [], []
    half_y = bays * pitch / 2 + 0.06
    for t in range(tiers):
        zt = z0 - t * TIER_STEP
        with kit.placed(at=(x_origin, y_centre, zt), turn=(LEAN, 0, yaw)):
            # Folded tier ledge & coolant manifold pipe.
            ledge = [(0.05, -0.34), (0.05, 0.20), (-0.02, 0.24), (-0.16, 0.24), (-0.16, 0.18), (-0.04, 0.18), (-0.04, -0.34)]
            bar(kit, ledge, (-half_y, -1.35, 0), (half_y, -1.35, 0), "petrol", cut=1.2)
            pipes.append(kit.sweep(round_bar(0.062, n=8), [(-half_y - 0.12, -1.56, 0.26), (half_y + 0.12, -1.56, 0.26)],
                                   0, chamfer=0, finish="primer", cut=2.0, wear=0))
            # Closed petrol clamp jaws on upper two tiers.
            if t < 2:
                for band in BANDS:
                    for i in range(bays + 1):
                        lx = (i - bays / 2) * pitch
                        bar(kit, box(0.13, 0.20), (lx, band, RAIL - 0.02), (lx, band, RAIL + 0.12), "petrol", (0, 1, 0))
                        for js, b_idx in ((-1, i - 1), (1, i)):
                            if 0 <= b_idx < bays:
                                shape = [(px, -pz) for px, pz in _jaw_outline(False, js)]
                                kit.sweep(outline(shape, 0), [(0, 0, 0), (0, 0, 0.11)], chamfer=0, up=(0, 1, 0),
                                          finish="petrol", wear=0, at=(lx, band - 0.055, 0), turn=LIE)
            # Pod instances (t=0 near pod, t>=1 lean far pod).
            for b_idx in range(bays):
                lx = (b_idx - (bays - 1) / 2) * pitch
                proto = rng.choice(NEAR_PODS) if t == 0 else FAR_POD
                kit.instance(proto, at=(lx, 0, 0))

    # Deep sub-tiers on side walls (North Chasm side walls have 2 deep sub-tiers).
    for t in range(tiers, total_tiers):
        zt = z0 - t * TIER_STEP
        m_tier = shapes.placement((x_origin, y_centre, zt), (LEAN, 0, yaw))
        for b_idx in range(bays):
            lx = (b_idx - (bays - 1) / 2) * pitch
            caps.append(mini_capsule(2.35, 1.10, 0.36).moved((lx, 0, -0.05)).moved(turn=m_tier))
            spks.append(spark(lx, 0.40, 0.30, r=0.052).moved(turn=m_tier))
    if caps:
        kit.add(shapes.join(caps), finish="ceramic", wear=0)
        sparks.append(kit.add(shapes.join(spks), finish="life", wear=0))
    return pipes, sparks


# ------------------------------------------------------------------------------ kerbs & guard rails

def kerb(kit, pit_ccw):
    """Folded ceramic kerb round an 8-vertex chasm opening: rail upstand, gutter, rounded nosing.

    Zero gap when `floor.py` tucks 0.05 m under the outer vertical face (x = 0, Z = -0.05..0.14),
    and inner skirt drops to Z = -0.14 overlapping the shaft wall at x = 0.32 without coplanar faces.
    """
    nose = arc(0.355, 0.075, 0.065, 90, 0, 3)
    section = [
        (0.0, -0.05), (0.0, 0.115), (0.025, KERB_TOP), (0.145, KERB_TOP),
        (0.170, 0.075), (0.265, 0.075), (0.295, KERB_TOP),
    ] + nose + [(KERB, -0.14), (0.30, -0.14), (0.30, -0.05)]
    path = [(x, y, 0.0) for x, y in pit_ccw]
    edge = kit.sweep(outline(section, 0), path, closed=True, finish="ceramic", cut=1.2)

    # Darkened drip gutter + cold west-biased frost creeping over the rounded kerb nosing.
    pts = np.asarray(pit_ccw, float)
    e = np.roll(pts, -1, 0) - pts
    el = np.linalg.norm(e, axis=1)
    nrm = np.stack([-e[:, 1] / el, e[:, 0] / el], 1)  # inward unit normal per edge

    def inward_dist(p):
        xy = p[:, :2]
        d = np.full(len(p), 1e9)
        for p0, n in zip(pts, nrm):
            d = np.minimum(d, (xy - p0) @ n)
        return d

    surface.tint(
        edge, 0x20282B,
        lambda p: ((p[:, 2] < 0.105) & (inward_dist(p) > 0.15) & (inward_dist(p) < 0.29))
        * (0.50 + 0.35 * surface.noise(p, 1.3, 5)),
    )
    surface.frost(
        edge,
        mask=lambda p: np.clip(np.clip((inward_dist(p) - 0.21) * 4.2, 0, 1) * (0.24 + 0.42 * _west_cold(p)), 0, 1),
        up_bias=0.25, amount=0.75,
    )
    return edge


def _tube(kit, path, radius, bend=0.14, torn=False, finish="steel", closed=False):
    return kit.sweep(
        round_bar(radius, radius * 0.32 if torn else 0, n=8), path, bend,
        closed=closed, chamfer=0, hollow=0.1, finish=finish, wear=0,
    )


def _stanchion(kit, x, y, yaw=0.0):
    """Standard guard-rail post on a bolted dark foot plate."""
    with kit.placed(at=(x, y, KERB_TOP), turn=yaw):
        bar(kit, box(0.22, 0.11), (0, 0, -0.01), (0, 0, 0.022), "dark", (0, 1, 0))
        bar(kit, box(0.048, 0.032), (0, 0, 0.0), (0, 0, TOP - KERB_TOP - 0.01), "steel", (0, 1, 0))


def _terminal_post(kit, x, y):
    """Neat vertical terminal return post base collar where a rail ends cleanly beside cover."""
    kit.lathe([(0, 0), (0.068, 0), (0.068, 0.038), (0, 0.038)], sides=10, finish="dark",
              at=(x, y, KERB_TOP - 0.012))


def _stanchion_row(kit, a, b, step=1.85, skip_ends=(False, False)):
    """Place evenly spaced stanchions along segment a -> b."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    d = b - a
    length = float(np.linalg.norm(d))
    if length < 0.35:
        return
    yaw = math.degrees(math.atan2(d[1], d[0]))
    spans = max(1, int(round(length / step)))
    for i in range(spans + 1):
        if (i == 0 and skip_ends[0]) or (i == spans and skip_ends[1]):
            continue
        p = a + d * (i / spans)
        _stanchion(kit, p[0], p[1], yaw)


def guard_rails(kit, south_ccw, north_ccw):
    """Tubular steel guard rails around both octagonal pits, with clean cover gaps & torn breach."""
    toe_sec = box(0.016, 0.095)

    # ---- SOUTH_PIT: uninterrupted closed 8-sided octagonal guard rail ----
    sr = _inset_poly(south_ccw, LINE)
    for z, r in ((TOP, 0.028), (KNEE, 0.018)):
        _tube(kit, [(x, y, z) for x, y in sr], r, bend=0.14, closed=True)
    kit.sweep(outline(toe_sec, 0), [(x, y, 0.205) for x, y in sr], closed=True, finish="primer", cut=2.0, wear=0)
    for i in range(8):
        a, b = sr[i], sr[(i + 1) % 8]
        d = b - a
        l = float(np.linalg.norm(d))
        if l > 2.0:
            u = d / l
            _stanchion_row(kit, a + u * 0.36, b - u * 0.36, step=1.85)
        else:
            mid = 0.5 * (a + b)
            _stanchion(kit, mid[0], mid[1], math.degrees(math.atan2(d[1], d[0])))

    # ---- NORTH_PIT: interrupted cleanly at COVER_CONSOLE & COVER_CLAMP, violently torn at BREACH ----
    nr = _inset_poly(north_ccw, LINE)
    # Vertex map on nr (CCW from SW south):
    # 0: SW south  1: SE south  2: SE east  3: NE east  4: NE north  5: NW north  6: NW west  7: SW west
    ys_rail = nr[0][1]   # -19.29 (Central Bridge north lip)
    xe_rail = nr[2][0]   # 25.2275 (East edge)
    yn_rail = nr[4][1]   # -9.1475 (North edge)

    con_s, con_n = COVER_CONSOLE[2] - 0.06, COVER_CONSOLE[3] + 0.06  # (-15.06, -11.31)
    clm_w, clm_e = COVER_CLAMP[0] - 0.06, COVER_CLAMP[1] + 0.06      # (15.44, 19.56)
    br_w, br_e = BREACH                                              # (16.72, 18.28)

    # Three continuous runs with neat vertical terminal returns at equipment cover edges:
    runs = [
        # Run A: East breach -> SE south -> SE chamfer -> East edge up to COVER_CONSOLE south
        ([(br_e + 0.14, ys_rail), nr[1], nr[2], (xe_rail, con_s)], False, True),
        # Run B: COVER_CONSOLE north -> NE east -> NE chamfer -> North edge to COVER_CLAMP east
        ([(xe_rail, con_n), nr[3], nr[4], (clm_e, yn_rail)], True, True),
        # Run C: COVER_CLAMP west -> NW north -> NW chamfer -> West edge -> SW chamfer -> West breach
        ([(clm_w, yn_rail), nr[5], nr[6], nr[7], nr[0], (br_w - 0.14, ys_rail)], True, False),
    ]

    for pts2d, ret_start, ret_end in runs:
        for z, r, is_top in ((TOP, 0.028, True), (KNEE, 0.018, False)):
            p3 = [(x, y, z) for x, y in pts2d]
            if is_top and ret_start:
                p3 = [(pts2d[0][0], pts2d[0][1], KERB_TOP - 0.02)] + p3
            if is_top and ret_end:
                p3 = p3 + [(pts2d[-1][0], pts2d[-1][1], KERB_TOP - 0.02)]
            _tube(kit, p3, r, bend=0.14)
        if ret_start:
            _terminal_post(kit, pts2d[0][0], pts2d[0][1])
        if ret_end:
            _terminal_post(kit, pts2d[-1][0], pts2d[-1][1])
        # Toe kickboard & stanchions along every straight leg of this run.
        for j in range(len(pts2d) - 1):
            a, b = np.asarray(pts2d[j], float), np.asarray(pts2d[j + 1], float)
            bar(kit, toe_sec, (a[0], a[1], 0.205), (b[0], b[1], 0.205), "primer", cut=2.0)
            l = float(np.linalg.norm(b - a))
            u = (b - a) / max(l, 1e-6)
            if l > 1.9:
                pad_a = 0.08 if (j == 0 and ret_start) else 0.34
                pad_b = 0.08 if (j == len(pts2d) - 2 and ret_end) else 0.34
                _stanchion_row(kit, a + u * pad_a, b - u * pad_b, step=1.85,
                               skip_ends=(j == 0 and ret_start, j == len(pts2d) - 2 and ret_end))
            elif l > 0.75:
                mid = 0.5 * (a + b)
                _stanchion(kit, mid[0], mid[1], math.degrees(math.atan2(u[1], u[0])))

    # ---- Violently bent rails & snapped centre stanchion at `'stripped rack'` breach ----
    # Heavy torn ceramic/steel rails bent inward (south, -Y) and downward (-Z) over the bridge lip.
    _tube(kit, [
        (br_w - 0.78, ys_rail, TOP),
        (br_w - 0.16, ys_rail, TOP - 0.02),
        (br_w + 0.06, ys_rail - 0.34, TOP - 0.18),
        (br_w + 0.14, ys_rail - 0.66, TOP - 0.62),
    ], 0.035, bend=0.38, torn=True, finish="ceramic")
    _tube(kit, [
        (br_w - 0.50, ys_rail, KNEE),
        (br_w - 0.12, ys_rail, KNEE - 0.02),
        (br_w + 0.08, ys_rail - 0.38, KNEE - 0.28),
    ], 0.022, bend=0.28, torn=True, finish="steel")

    _tube(kit, [
        (br_e + 0.78, ys_rail, TOP),
        (br_e + 0.16, ys_rail, TOP - 0.01),
        (br_e - 0.08, ys_rail - 0.38, TOP - 0.22),
        (br_e - 0.20, ys_rail - 0.72, TOP - 0.68),
    ], 0.035, bend=0.38, torn=True, finish="ceramic")
    _tube(kit, [
        (br_e + 0.50, ys_rail, KNEE),
        (br_e + 0.12, ys_rail, KNEE - 0.01),
        (br_e - 0.10, ys_rail - 0.42, KNEE - 0.32),
    ], 0.022, bend=0.28, torn=True, finish="steel")

    # Snapped centre stanchion stub at X = 17.50, bent sharply south and sheared off below knee height.
    cx = 17.50
    bar(kit, box(0.24, 0.12), (cx, ys_rail, KERB_TOP - 0.01), (cx, ys_rail, KERB_TOP + 0.026), "dark", (0, 1, 0))
    kit.sweep(
        outline(box(0.062, 0.044), 0),
        [(cx, ys_rail, KERB_TOP), (cx, ys_rail - 0.06, KERB_TOP + 0.16), (cx + 0.03, ys_rail - 0.32, KERB_TOP + 0.30)],
        0.10, chamfer=0, up=(1, 0, 0), finish="ceramic", wear=0,
    )


# ------------------------------------------------------------------------------ `'stripped rack'` climb breach

def _resin_ribbon(kit, pts, widths, heights, up=(0, 1, 0)):
    """Low-profile organic ribbed resin tongue with tapered ends and buried underside (zero coplanar plates).

    Uses parallel-transport frames (`shapes._frames`) so tangent turns over the kerb lip never
    flip or pinch a ring. Cross-section is wound CCW around +t (outward-facing).
    """
    p = np.asarray(pts, float)
    w = np.asarray(widths, float)
    h = np.asarray(heights, float)
    d = np.gradient(p, axis=0)
    route = [(q, shapes._unit(t), None) for q, t in zip(p, d)]
    frames = shapes._frames(route, up)
    b = shapes._Builder()
    # 6-point flattened organic arch wound CCW around +t in right-handed (x, y, t) frame:
    # in shapes._frames, x = cross(y, t) so (x, y, t) is right-handed; y points outward/upward.
    prof = [(0.0, -0.55), (1.0, -0.35), (0.78, 0.45), (0.0, 1.0), (-0.78, 0.45), (-1.0, -0.35)]
    rings = [
        [q + x * (px * wi) + y * (pz * hi) for px, pz in prof]
        for (q, _, _), (x, y), wi, hi in zip(route, frames, w, h)
    ]
    tags = [(shapes.MAIN, 1)] * len(prof)
    b.stack(rings, [shapes.MAIN] * (len(rings) - 1), tags)
    return kit.add(b.shape(), finish="resin", wear=0)


def stripped_rack_climb(kit):
    """Service ladder bolted up the Central Bridge north truss face + layered dark brood-resin climb."""
    cx = 17.50
    y_ladder = BRIDGE_N + KERB + 0.11        # -18.845: proud of north bridge truss & shaft wall
    y_anchor = BRIDGE_N + WALL_INSET - 0.05  # -19.105: socketed cleanly into shaft wall / truss
    z_bot, z_top = -7.50, 0.08

    # 1. Heavy vertical steel service ladder (side stringers + round rungs every 0.34 m).
    stringer_xs = (cx - 0.31, cx + 0.31)
    for idx, sx in enumerate(stringer_xs):
        bar(kit, box(0.044, 0.084), (sx, y_ladder, z_bot), (sx, y_ladder, z_top), "steel", (0, 1, 0), cut=1.8)
        # Steel grab-rail side hoops rising 26 cm above the kerb lip (slightly twisted by the breach!)
        # so the ladder rising out of the chasm is immediately unmistakable from the game camera!
        lean_x = -0.04 if idx == 0 else 0.06
        kit.sweep(
            round_bar(0.024, n=8),
            [
                (sx, y_ladder, z_top - 0.06),
                (sx + lean_x * 0.4, y_ladder - 0.02, KERB_TOP + 0.24),
                (sx + lean_x, BRIDGE_N + 0.32, KERB_TOP + 0.22),
                (sx + lean_x, BRIDGE_N + 0.30, KERB_TOP - 0.04),
            ],
            0.075, chamfer=0, finish="steel", wear=0,
        )
        # Standoff wall / truss mounting brackets every 1.35 m.
        for zb in (-0.32, -1.65, -3.00, -4.35, -5.70, -7.05):
            bar(kit, box(0.045, 0.065), (sx, y_anchor, zb), (sx, y_ladder + 0.01, zb), "dark")

    # Round steel rungs every 0.34 m from Z = -7.30 up to Z = -0.16 m (plus top kerb-lip rung at Z = +0.06).
    z = -7.30
    while z <= -0.15:
        kit.sweep(round_bar(0.019, n=8), [(stringer_xs[0] - 0.01, y_ladder, z), (stringer_xs[1] + 0.01, y_ladder, z)],
                  0, chamfer=0, finish="steel", wear=0)
        z += 0.34
    kit.sweep(round_bar(0.020, n=8), [(stringer_xs[0] - 0.01, y_ladder, 0.05), (stringer_xs[1] + 0.01, y_ladder, 0.05)],
              0, chamfer=0, finish="steel", wear=0)

    # 2. Layered, ribbed dark brood resin footholds and suture gussets gripping the ladder
    # and curling cleanly over the 0.14 m kerb onto the bridge deck edge (stopping at Y = -19.55,
    # feathered to sharp organic points with embedded undersides -> zero coplanar floor plates!).
    resin_pieces = []

    # Vertical resin seams gripping both ladder stringers below the kerb (Z = -5.2 .. +0.02).
    for sx, zb in ((cx - 0.32, -5.10), (cx + 0.32, -4.40)):
        pts = shapes.curve([
            (sx, y_ladder - 0.02, zb),
            (sx + (0.04 if sx < cx else -0.04), y_ladder + 0.01, zb * 0.55),
            (sx, y_ladder + 0.01, -1.25),
            (sx, y_ladder - 0.01, -0.05),
        ], per=4)[0]
        r_v = np.interp(np.linspace(0, 1, len(pts)), [0, 0.25, 0.75, 1.0], [0.014, 0.052, 0.064, 0.048])
        r_v = r_v * (1.0 + 0.20 * np.sin(np.arange(len(pts)) * 2.1))
        resin_pieces.append(kit.add(shapes._tube(pts, r_v, 8), finish="resin", wear=0))

    # Ribbed foothold cushions & suture gussets gripping the upper ladder rungs.
    for zr in (-3.56, -2.88, -2.20, -1.52, -0.84, -0.18):
        pad_pts = shapes.curve([
            (cx - 0.36, y_ladder - 0.02, zr - 0.03),
            (cx - 0.14, y_ladder + 0.02, zr + 0.02),
            (cx + 0.14, y_ladder + 0.01, zr - 0.01),
            (cx + 0.36, y_ladder - 0.02, zr + 0.02),
        ], per=2)[0]
        r_pad = np.interp(np.linspace(0, 1, len(pad_pts)), [0, 0.2, 0.5, 0.8, 1.0], [0.020, 0.062, 0.050, 0.064, 0.020])
        resin_pieces.append(kit.add(shapes._tube(pad_pts, r_pad, 8), finish="resin", wear=0))

    # Low-profile, organically tapered ribbed suture ribbons curling over the kerb onto Y = -19.55.
    over_kerb = [
        # West suture ribbon (curls around west ladder hoop, tapers cleanly at Y = -19.54).
        ([
            (cx - 0.33, y_ladder - 0.02, -0.45),
            (cx - 0.35, BRIDGE_N + 0.44, 0.08),
            (cx - 0.37, BRIDGE_N + 0.32, 0.160),
            (cx - 0.38, BRIDGE_N + 0.14, 0.155),
            (cx - 0.34, BRIDGE_N + 0.01, 0.145),
            (cx - 0.30, BRIDGE_N - 0.06, 0.042),
            (cx - 0.27, BRIDGE_N - 0.165, 0.004),  # Y = -19.54
        ], [0.024, 0.095, 0.130, 0.138, 0.115, 0.075, 0.014],
           [0.018, 0.048, 0.056, 0.060, 0.048, 0.032, 0.010]),
        # Centre-west suture gusset (fills gutter beside snapped stanchion, tapers to Y = -19.55).
        ([
            (cx - 0.12, y_ladder - 0.03, -0.38),
            (cx - 0.11, BRIDGE_N + 0.42, 0.09),
            (cx - 0.13, BRIDGE_N + 0.26, 0.152),
            (cx - 0.14, BRIDGE_N + 0.06, 0.155),
            (cx - 0.10, BRIDGE_N - 0.05, 0.044),
            (cx - 0.08, BRIDGE_N - 0.175, 0.004),  # Y = -19.55 exactly
        ], [0.024, 0.105, 0.145, 0.130, 0.085, 0.014],
           [0.018, 0.048, 0.062, 0.056, 0.034, 0.010]),
        # East suture ribbon (curls around east ladder hoop, tapers cleanly at Y = -19.53).
        ([
            (cx + 0.32, y_ladder - 0.02, -0.45),
            (cx + 0.34, BRIDGE_N + 0.44, 0.08),
            (cx + 0.35, BRIDGE_N + 0.30, 0.160),
            (cx + 0.32, BRIDGE_N + 0.12, 0.154),
            (cx + 0.26, BRIDGE_N + 0.01, 0.146),
            (cx + 0.22, BRIDGE_N - 0.06, 0.044),
            (cx + 0.19, BRIDGE_N - 0.155, 0.004),  # Y = -19.53
        ], [0.024, 0.095, 0.132, 0.140, 0.115, 0.075, 0.014],
           [0.018, 0.048, 0.056, 0.060, 0.048, 0.032, 0.010]),
        # Lateral west gutter flange toward torn west rail (stops on kerb at Y = -19.44).
        ([
            (cx - 0.44, BRIDGE_N + 0.36, 0.135),
            (cx - 0.56, BRIDGE_N + 0.22, 0.135),
            (cx - 0.65, BRIDGE_N + 0.06, 0.145),
            (cx - 0.70, BRIDGE_N - 0.06, 0.015),
        ], [0.065, 0.105, 0.082, 0.014],
           [0.032, 0.048, 0.038, 0.010]),
        # Lateral east gutter flange toward torn east rail (stops on kerb at Y = -19.44).
        ([
            (cx + 0.40, BRIDGE_N + 0.35, 0.135),
            (cx + 0.52, BRIDGE_N + 0.22, 0.135),
            (cx + 0.61, BRIDGE_N + 0.05, 0.145),
            (cx + 0.66, BRIDGE_N - 0.06, 0.015),
        ], [0.065, 0.105, 0.082, 0.014],
           [0.032, 0.048, 0.038, 0.010]),
    ]
    for idx, (way, w_ctrl, h_ctrl) in enumerate(over_kerb):
        pts = shapes.curve(way, per=4)[0]
        tu = np.linspace(0, 1, len(pts))
        tc = np.linspace(0, 1, len(w_ctrl))
        ws = np.interp(tu, tc, w_ctrl) * (1.0 + 0.09 * np.sin(np.arange(len(pts)) * 1.4))
        hs = np.interp(tu, tc, h_ctrl) * (1.0 + 0.12 * np.cos(np.arange(len(pts)) * 1.7))
        init_up = (0, 1, 0) if idx < 3 else (0, 0, 1)
        resin_pieces.append(_resin_ribbon(kit, pts, ws, hs, up=init_up))

    # Dark bare-steel claw-scrape gouges scored into the pale ceramic kerb flanking the resin climb.
    for gx, dx in ((cx - 0.54, -0.04), (cx - 0.46, -0.02), (cx + 0.48, 0.03), (cx + 0.56, 0.05)):
        sc_pts = shapes.curve([
            (gx, BRIDGE_N + 0.41, 0.09),
            (gx + dx * 0.5, BRIDGE_N + 0.32, 0.142),
            (gx + dx, BRIDGE_N + 0.08, 0.142),
        ], per=2)[0]
        kit.add(shapes._tube(sc_pts, [0.008, 0.016, 0.018, 0.015, 0.007], 6), finish="dark", wear=0)

    return resin_pieces


# ------------------------------------------------------------------------------ assembly

def build(kit):
    south_ccw = _ccw_pit(SOUTH_PIT)
    north_ccw = _ccw_pit(NORTH_PIT)

    rng_south = kit.random("south-pods")
    rng_north = kit.random("north-pods")
    rng_side = kit.random("side-pods")

    pipes, resin_pieces, deep_sparks = [], [], []

    with kit.collect() as below:
        # 1. Twin octagonal chasm shafts, 8 chamfered 45 deg corner box-piers, ring beams & deep cross-ties.
        shaft(kit, south_ccw, SOUTH_FLOOR, is_north=False)
        shaft(kit, north_ccw, NORTH_FLOOR, is_north=True)

        # 2. Vertical 0.22 m supply/return coolant mains in west & east corners.
        pipes += mains(kit, south_ccw, SOUTH_FLOOR, is_north=False)
        pipes += mains(kit, north_ccw, NORTH_FLOOR, is_north=True)

        # 3. Spanning open-web steel bridge trusses, haunch knee-braces & underslung cryo-pipes.
        pipes += build_bridges(kit)

        # 4. South Chasm North Pod Wall (First-Frame Hero: 9 bays x 4 instanced + 2 deep, stripped Bays 5 & 6, taped Bay 4).
        p, r, s = north_rack(
            kit, origin=(17.50, -26.76, -2.05), tiers=4, deep_tiers=2,
            rng=rng_south, stripped=True, taped_bay=TAPED_BAY,
        )
        pipes += p
        resin_pieces += r
        deep_sparks += s

        # 5. South Chasm West & East Side Walls (2 bays x 4 instanced tiers each, Y = -27.64 .. -29.04).
        for side in (-1, 1):
            p, s = side_rack(kit, side, y_centre=-28.34, bays=2, pitch=1.40, tiers=4, deep_tiers=0, rng=rng_side)
            pipes += p
            deep_sparks += s

        # 6. North Main Chasm North Pod Wall (9 bays x 5 instanced tiers + 2 deep sub-tiers, all occupied & lit).
        p, r, s = north_rack(
            kit, origin=(17.50, -9.88, -2.05), tiers=5, deep_tiers=2,
            rng=rng_north, stripped=False, taped_bay=None,
        )
        pipes += p
        resin_pieces += r
        deep_sparks += s

        # 7. North Main Chasm West & East Side Walls (5 bays x 4 instanced tiers + 2 deep sub-tiers each, Y = -11.32 .. -17.08).
        for side in (-1, 1):
            p, s = side_rack(kit, side, y_centre=-14.20, bays=5, pitch=RACK_PITCH, tiers=4, deep_tiers=2, rng=rng_side)
            pipes += p
            deep_sparks += s

        # 8. `'stripped rack'` chasm-climb ladder & brood-resin breach geometry.
        resin_pieces += stripped_rack_climb(kit)

    # 9. Folded kerbs & tubular guard rails around both octagonal pits.
    kerb(kit, south_ccw)
    kerb(kit, north_ccw)
    guard_rails(kit, south_ccw, north_ccw)

    # ---- Surface finishing: frost, mottled oxblood resin & smooth depth darkening into ABYSS ----
    surface.frost(below, mask=lambda p: (0.08 + 0.42 * _west_cold(p)) * np.clip((p[:, 2] + 6.5) / 5.5, 0, 1),
                  up_bias=0.65, amount=0.55)
    surface.frost(pipes, mask=lambda p: (0.28 + 0.58 * _west_cold(p)) * np.clip((p[:, 2] + 7.5) / 6.5, 0, 1),
                  up_bias=0.45, amount=0.72)
    surface.tint(resin_pieces, 0x220B12, lambda p: 0.25 + 0.55 * surface.noise(p, 3.6, 7))

    # Sink static chasm geometry smoothly into ABYSS (Z = -0.8 down to -15.5 m),
    # keeping a subtle highlight along the `'stripped rack'` climb and keeping deep life sparks glowing softly.
    deep_spark_set = set(deep_sparks)
    to_darken = [piece for piece in below if piece not in deep_spark_set]
    darken(
        to_darken,
        lambda p: np.interp(p[:, 2], [-15.5, -10.5, -5.5, -2.2, -0.8], [0.985, 0.85, 0.56, 0.22, 0.0])
        * (1.0 - 0.55 * _climb_highlight(p)),
        to=ABYSS,
    )
    darken(
        deep_sparks,
        lambda p: np.interp(p[:, 2], [-20.0, -15.5, -12.0], [0.62, 0.42, 0.22]),
        to=ABYSS,
    )
