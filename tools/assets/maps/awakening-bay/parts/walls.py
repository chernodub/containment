"""The bay's walls, the long window in the north wall, and what lies outside.

How it works: the walls that face the camera stand at full height. Behind the cold one lies the
passenger vault, seen through five framed panes. The other walls are cut off at waist height, so
you look down into their layers: inner panel, insulation between the frames, outer skin.

Two spaces are used. World: X east, Y north, Z up, deck at 0. Wall profiles are drawn as
(out, up): how far behind the inner face of the wall a point lies, and its height.
"""

import math

import numpy as np

from kit import shapes, surface
from kit.shapes import MAIN, Face, arc, circle, outline, rect, round_bar

NORTH = -2.81                    # inner face of the cold north wall
WEST_END, EAST_END = 7.50, 26.88  # where that wall begins and ends
THICK = 0.40
TALL = 3.60

SILL, HEAD = 0.85, 3.25          # the long window
PANES, MULLION = 5, 0.36
WINDOW = (8.30, 26.10)
PANE = (WINDOW[1] - WINDOW[0] - (PANES - 1) * MULLION) / PANES
MIDDLES = [WINDOW[0] + PANE / 2 + i * (PANE + MULLION) for i in range(PANES)]
CORNER = 0.40

BLACK = np.array([0.0012, 0.0028, 0.0058])


def darken(pieces, where, to=BLACK):
    """Let colors drown where `where(points) -> 0..1` says so."""
    for piece in pieces:
        piece.effects.append(lambda c: setattr(c, "color", surface._mix(c.color, to + c.color * 0.01, np.clip(where(c.p), 0, 1))))


def bar(kit, section, path, finish, cut=None, wear=0, **more):
    """A plain profile with sharp edges pushed along a path: cheap, for long things."""
    return kit.sweep(outline(section, 0), path, chamfer=0, finish=finish, cut=cut, wear=wear, **more)


def box(x0, x1, y0, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def slab(kit, points, low, high, finish, at=(0, 0), cut=None):
    """A flat sheet with sharp edges, drawn as (X, Y), from height `low` to `high`."""
    return kit.sweep(outline(points, 0), [(*at, low), (*at, high)], chamfer=0, up=(0, 1, 0), finish=finish, cut=cut, wear=0)


# ------------------------------------------------------------------ the vault beyond the window

# Terraces that go down and away: (distance behind the wall, height, size of a pod).
# Every pod leans back on its terrace, so its face is turned to whoever stands at the window.
TERRACES = [(3.5 + 1.06 * i - 0.02 * i * i, -2.6 - 0.40 * i, 1 - 0.04 * i) for i in range(6)]
LEANS = 46


def capsule(length, width, height):
    """A sleeping pod in sixteen triangles, lying on Z = 0: narrow feet to the south, a round head."""
    w, l = width / 2, length / 2
    v = [(x, y, 0) for x, y in ((-0.5 * w, -l), (0.5 * w, -l), (w, 0.35 * l), (0.62 * w, 0.85 * l), (0, l), (-0.62 * w, 0.85 * l), (-w, 0.35 * l))]
    v += [(0, -0.7 * l, 0.7 * height), (0, 0.4 * l, height)]
    f = [list(range(7))[::-1], [0, 1, 7], [1, 2, 8, 7], [2, 3, 8], [3, 4, 8], [4, 5, 8], [5, 6, 8], [6, 0, 7, 8]]
    return shapes.Shape(v, [Face([l], MAIN, 0 if i == 0 else 1) for i, l in enumerate(f)])


def spark(x, y, z, r):
    """A light too small to show its form: a low four-sided point."""
    v = [(x - r, y, z), (x, y - r, z), (x + r, y, z), (x, y + r, z), (x, y, z + 0.7 * r)]
    return shapes.Shape(v, [Face([l], MAIN, 1) for l in ([3, 2, 1, 0], [0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4])])


def vault(kit):
    """Rows of sleepers on terraces, falling away into the dark."""
    rng = kit.random("vault")
    # In the three nearest rows the cheeks and brow of a pod project off
    # the shell. A dark face port and lower rib echo the full-size jacket.
    with kit.prototype("vault-port"):
        # Small enough to read as a single bevel at the far glazing.
        port = [(-.09, -.12), (.09, -.12), (.126, -.054), (.106, .074),
                (.052, .13), (-.052, .13), (-.106, .074), (-.126, -.054)]
        for scale, z, depth, finish in ((1, .074, .089, "enamel"), (.72, .138, .046, "petrol")):
            kit.plate(outline(np.array(port) * scale, 0), depth, edge=0, finish=finish, at=(0, .09, z))
        kit.plate(rect(.238, .057, 0), .11, edge=0, finish="primer", at=(0, -.171, .011))
    with kit.collect() as made:
        for i, (d, z, size) in enumerate(TERRACES):
            pitch = 0.51 * size
            # The last panes are seen at a slant, so deeper rows have to be longer.
            x0, x1 = WINDOW[0] - 0.9 - 0.6 * d, WINDOW[1] + 0.9 + 0.16 * d
            pods, lights = [], []
            for k in range(int((x1 - x0) / pitch)):
                if k % 8 == 7:      # a stair between every seven pods
                    continue
                x = x0 + (k + 0.5) * pitch
                pods.append(capsule(0.62 * size, 0.37 * size, 0.15 * size).moved((x, 0, 0)))
                # Even the farthest berth is alive. Vary diffusion by pane and
                # by the distance to the lamp behind each frosted cover.
                lights.append(spark(x, -.076, .136 if i < 3 else .124 * size, rng.uniform(.043, .057)))
                if i < 3:
                    kit.instance("vault-port", at=(x, NORTH + THICK + d, z), turn=(LEANS, 0, 0))
            with kit.placed(at=(0, NORTH + THICK + d, z), turn=(LEANS, 0, 0)):
                kit.add(shapes.join(pods), finish="ceramic", wear=0)
                kit.add(shapes.join(lights), finish="life", wear=0)
                bar(kit, box(-0.33, 0.30, -0.12, 0.01), [(x0, 0, 0), (x1, 0, 0)], "petrol")
    away = lambda p, a, b: np.interp(p[:, 1] - NORTH, [4.0, 9.8], [a, b])
    darken([p for p in made if p.finish == "ceramic"], lambda p: away(p, .38, .945))
    darken([p for p in made if p.finish == "petrol"], lambda p: away(p, 0.80, 0.98))
    darken([p for p in made if p.finish == "life"], lambda p: away(p, .04, .42))


# ------------------------------------------------------------------ the long window

def opening(x, grow=0.0):
    """Outline of one pane, or a line `grow` metres outside of it. X east, Y up."""
    w, z0, z1 = PANE / 2 + grow, SILL - grow, HEAD + grow
    return outline([(x - w, z0), (x + w, z0), (x + w, z1), (x - w, z1)], CORNER + grow, steps=4)


def window(kit):
    """One cast frame with five panes. A clamp ring presses each pane onto a rubber seal."""
    # It stops just short of the corner, where the hall's cream panel covers its end.
    body = shapes.plate([(WEST_END, SILL - 0.1), (EAST_END - 0.06, SILL - 0.1), (EAST_END - 0.06, TALL), (WEST_END, TALL)], THICK,
                        holes=[opening(x) for x in MIDDLES], edge=0.03)
    for f in body.faces:
        f.kind = MAIN    # no scuffed edges: nobody reaches up here
    frame = kit.add(body, finish="primer", wear=0, at=(0, NORTH + THICK, 0), turn=(90, 0, 0))
    for x in MIDDLES:
        def ring(off, y):
            return [(q[0], y, q[1]) for q in opening(x, off).pts]
        kit.sweep(outline([(-0.05, -0.03), (0.05, -0.03), (0.035, 0.035), (-0.035, 0.035)], 0), ring(0.085, NORTH), closed=True, up=(0, -1, 0),
                  finish="petrol", wear=0)
        kit.sweep(outline([(-0.035, -0.03), (0.035, -0.03), (0.0, 0.03)], 0), ring(0.0, NORTH + 0.20), closed=True, up=(0, -1, 0),
                  finish="rubber", wear=0, chamfer=0)
        # A retaining bead stands forward of the seal. Paired dogs pull
        # the glass tight into its shoulder, clear of the frost at the sill.
        kit.sweep(outline([(-.036, -.04), (.036, -.04), (.039, .035), (-.018, .06)], 0),
                  ring(.039, NORTH - .031), closed=True, up=(0, -1, 0), finish="enamel", chamfer=0)
        for side in (-1, 1):
            kit.plate(rect(.287, .15, .034), .12, at=(x + side * .99, NORTH + .015, HEAD),
                      turn=(90, 0, 0), finish="primer")
        ice(kit, x)
    defroster(kit, (MIDDLES[1] + MIDDLES[2]) / 2)
    surface.tint(frame, 0xC6DCE8, lambda p: 0.75 * np.clip(1.1 - (p[:, 2] - SILL) / 0.5, 0, 1) * (p[:, 1] > NORTH + 0.035) * (p[:, 2] > SILL - 0.02))


def defroster(kit, x):
    """Pressure reduction and heat exchange on a mullion, connected to the
    sill heater. The cylindrical water trap can be removed from below."""
    with kit.placed(at=(x, NORTH, 0)):
        kit.plate(rect(.79, 2.44, .16), .216, at=(0, .018, 2.07), turn=(90, 0, 0), finish="petrol")
        kit.plate(rect(.64, 2.24, .12), .064, at=(0, -.171, 2.07), turn=(90, 0, 0), finish="rubber")
        for side in (-1, 1):
            kit.sweep(round_bar(.046, n=7), [(side * .102, -.261, 2.62), (side * .13, -.27, 3.13),
                      (side * .12, -.16, 3.65), (side * .12, .47, 3.67), (side * .11, .47, 3.49)],
                      .165, chamfer=0, finish="steel")
            kit.sweep(round_bar(.044, n=7), [(side * .16, -.26, 1.53), (side * .225, -.252, .80),
                      (side * 1.49, -.171, .77), (side * 1.58, -.05, .73)],
                      .12, chamfer=0, finish="primer")
        kit.plate(rect(.52, .69, .08), .25, at=(0, -.204, 2.41), turn=(90, 0, 0), finish="enamel")
        for r, d, finish in ((.202, .095, "dark"), (.155, .117, "cream")):
            kit.drum(r, d, at=(0, -.454, 2.49), turn=(90, 0, 0), finish=finish, n=14)
        kit.sweep(round_bar(.019, n=6), [(-.079, -.515, 2.56), (.043, -.515, 2.44)], finish="rubber")
        kit.lathe([(0, 1.18), (.103, 1.20), (.161, 1.28), (.161, 2.03), (.12, 2.14), (0, 2.14)],
                  12, finish="ceramic", at=(0, -.298, 0))
        for z in (1.38, 1.88):
            kit.drum(.185, .091, at=(0, -.298, z), finish="steel", n=12)
        # Work light under the gauge housing washes the inspection walk.
        kit.plate(rect(.47, .092, .021), .071, at=(0, -.41, 2.166), turn=(100, 0, 0), finish="life")


# Upper edge of the frost from the left corner inward, as (distance from the corner, height).
FROST = [(0.0, 0.92), (0.07, 0.74), (0.17, 0.60), (0.24, 0.45), (0.38, 0.35), (0.48, 0.25), (0.68, 0.19), (0.90, 0.10), (1.25, 0.06)]


def ice(kit, x):
    """Frost on the pane itself, climbing out of the lower corners. It is all you see of the glass.

    It leans back a little so that the light from above reaches it.
    """
    rng = kit.random(f"ice {x:.1f}")
    w = PANE / 2 + 0.02
    tall = {side: rng.uniform(0.75, 1.15) for side in (-1, 1)}
    up = [(x + side * (w - d), h * tall[side] + 0.02) for side in (-1, 1) for d, h in (FROST if side < 0 else FROST[::-1])]
    sheet = kit.sweep(outline([(x + w, -0.03), *up[::-1], (x - w, -0.03)], 0), [(0, 0, 0), (0, 0, 0.012)], chamfer=0, up=(0, 1, 0), finish="frost", wear=0,
                      at=(0, NORTH + 0.10, SILL), turn=(68, 0, 0))
    # Condensation trails merge with the crust, longest near the cold return.
    for sign in (-1, 1):
        for j in range(3):
            u = sign * (w - .152 - .115 * j)
            h = rng.uniform(.46, 1.01) * tall[sign]
            way = [(x + u, NORTH + .088 + v * .405, SILL + v) for v in (.04, h * .54, h)]
            kit.add(shapes._tube(way, [.051, .027, .011], 5), "enamel", wear=0)
    rim = lambda p: np.clip((PANE / 2 - np.min(np.abs(p[:, None, 0] - np.array(MIDDLES)), axis=1)) / 0.9, 0, 1)
    darken([sheet], lambda p: 0.15 + 0.55 * rim(p) + 0.75 * np.clip((p[:, 2] - SILL) / 0.8, 0, 1), np.array([0.015, 0.045, 0.08]))


# ------------------------------------------------------------------ walls at full height

STAND = shapes.Matrix(((0, 0, 1), (1, 0, 0), (0, 1, 0)))  # an (out, up) drawing, pushed along the wall
SLANT = [(1.56, -8.75), (WEST_END, NORTH)]             # the slanted wall
SEAM = 0.05


def on_wall(kit, a, b):
    """Work along a wall: X from a to b, Y out of the room, Z up."""
    return kit.placed(at=(*a, 0), turn=math.degrees(math.atan2(b[1] - a[1], b[0] - a[0])))


def silhouette(kit, points, at, width, finish, edge=0.02, **more):
    """A cut-out drawn as (out, up), `width` thick, its middle at `at` along the wall."""
    if not edge:
        return bar(kit, points, [(at - width / 2, 0, 0), (at + width / 2, 0, 0)], finish)
    return kit.plate(outline(points, 0), width, edge=edge, finish=finish, at=(at - width / 2, 0, 0), turn=STAND, **more)


def rolled(foot, top, face=0.0, sheet=0.05, roll=0.16, over=0.1):
    """A wall panel seen from the end: upright, then rolled back over the top of the wall."""
    front = arc(face + roll, top - roll, roll, 180, 90, 4)
    back = arc(face + roll, top - roll, roll - sheet, 90, 180, 2)
    return outline([(face, foot)] + front + [(face + roll + over, top), (face + roll + over, top - sheet)] + back + [(face + sheet, foot)], 0)


def flat(foot, top, face=0.0, sheet=0.05):
    return outline([(face, foot), (face + sheet, foot), (face + sheet, top), (face + 0.02, top), (face, top - 0.02)], 0)


def rib(kit, at, top=TALL + 0.04, deep=0.11, width=0.2):
    """A frame of the ship: a foot on the deck, a rounded upright, a bend over the wall's top."""
    points = [(0.08, 0.0), (-0.20, 0.0), (-0.20, 0.07), (-0.15, 0.14), (-deep, 0.34)]
    points += arc(-deep + 0.26, top - 0.26, 0.26, 180, 90, 4) + [(0.42, top), (0.42, top - 0.2), (0.08, top - 0.34)]
    silhouette(kit, points, at, width, "petrol", 0.03, wear=0)


def cold_wall(kit):
    """The parapet under the window. A short frame stands below each mullion and each pane's middle."""
    stops = [WEST_END + 0.1]
    for i, x in enumerate(MIDDLES):
        stops += [x] + ([x + (PANE + MULLION) / 2] if i < PANES - 1 else [])
    stops.append(EAST_END - 0.17)
    with kit.placed(at=(0, NORTH, 0)):
        for a, b in zip(stops, stops[1:]):
            kit.sweep(flat(0.17, 0.70, 0.02), [(a + 0.11, 0, 0), (b - 0.11, 0, 0)], finish="primer", chamfer=0, wear=0)
        for i, x in enumerate(stops):
            points = [(0.08, 0.0), (-0.20, 0.0), (-0.20, 0.07), (-0.14, 0.14), (-0.10, 0.30), (-0.10, 0.60), (-0.04, 0.735), (0.08, 0.735)]
            silhouette(kit, points, x, 0.2, "petrol", 0)
        bar(kit, box(0.06, 0.38, 0.0, 0.74), [(WEST_END, 0, 0), (EAST_END - 0.07, 0, 0)], "dark")
        bar(kit, box(-0.03, 0.08, 0.0, 0.13), [(WEST_END, 0, 0), (EAST_END - 0.07, 0, 0)], "dark")
        # The deep sill people lean on, under all five panes.
        nose = [(0.06, 0.70)] + arc(-0.09, 0.745, 0.045, 270, 90, 4) + [(0.06, 0.79)]
        kit.sweep(outline(nose, 0), [(WEST_END + 0.1, 0, 0), (EAST_END - 0.1, 0, 0)], finish="ceramic", chamfer=0, cut=2, wear=0)
        # A frame over every mullion carries the roof across the glass.
        for m, n in zip(MIDDLES, MIDDLES[1:]):
            x = (m + n) / 2
            points = [(0.05, SILL - 0.04), (-0.05, SILL - 0.04), (-0.09, SILL + 0.12)] + arc(0.16, TALL - 0.21, 0.25, 180, 90, 4) + [(0.42, TALL + 0.04), (0.42, TALL - 0.1), (0.05, TALL - 0.1)]
            silhouette(kit, points, x, 0.17, "petrol", 0.03, wear=0)


def slanted_wall(kit):
    """Plain panels between frames, with the air trunk laid into the frames."""
    a, b = SLANT
    length = math.dist(a, b)
    n = 5
    stops = [0.1 + (length - 0.2) * i / n for i in range(n + 1)]
    with on_wall(kit, a, b):
        for s, e in zip(stops, stops[1:]):
            run = [(s + 0.11, 0, 0), (e - 0.11, 0, 0)]
            kit.sweep(flat(0.17, 1.22, 0.02), run, finish="petrol", chamfer=0)
            kit.sweep(rolled(1.28, TALL, 0.10), run, finish="primer", chamfer=0)
        for s in stops:
            rib(kit, s)
        bar(kit, box(0.06, 0.20, 0.0, 1.30), [(0, 0, 0), (length, 0, 0)], "dark")
        bar(kit, box(0.14, 0.40, 0.0, TALL - 0.06), [(0, 0, 0), (length, 0, 0)], "dark")
        bar(kit, box(-0.03, 0.08, 0.0, 0.13), [(0, 0, 0), (length, 0, 0)], "dark")
        trunk(kit, length)
        # A pipe pair and a cable tray along the top. Both come out of the wall and go back into it.
        for z, r in ((3.02, 0.06), (3.20, 0.045)):
            kit.sweep(round_bar(r, n=8), [(0.5, 0.3, z), (0.5, -0.19, z), (length - 0.45, -0.19, z), (length - 0.45, 0.3, z)], 0.14,
                      chamfer=0, finish="primer", wear=0)
        tray = [(-0.36, 3.36), (-0.36, 3.50), (-0.31, 3.50), (-0.31, 3.42), (-0.07, 3.42), (-0.07, 3.50), (-0.02, 3.50), (-0.02, 3.36)]
        bar(kit, tray, [(0.1, 0, 0), (length - 0.1, 0, 0)], "dark")
        kit.sweep(outline([(-0.29, 3.40), (-0.28, 3.46), (-0.23, 3.485), (-0.15, 3.485), (-0.10, 3.46), (-0.09, 3.40)], 0), [(0.12, 0, 0), (length - 0.12, 0, 0)],
                  chamfer=0, finish="hose", wear=0)


TRUNK, TRUNK_Z, TRUNK_R = -0.42, 2.20, 0.55  # the air trunk: its middle in front of the wall, height, radius
DIVE = 4.10                                  # how far along the wall it turns down into the deck


def trunk(kit, length):
    """The air trunk. It leaves the wall in the north and dives into the deck.

    Something went through the elbow. It is swollen there, and three seams have split open.
    """
    r = TRUNK_R
    far = length - 1.05
    kit.sweep(round_bar(r, n=20), [(DIVE + 1.0, TRUNK, TRUNK_Z), (far, TRUNK, TRUNK_Z), (far, 1.30, TRUNK_Z)], 0.74, chamfer=0, finish="ceramic", wear=0)

    # The elbow as a net of points: rows along it, columns round it.
    bend, rows = 0.72, []
    for t in np.linspace(0, 1, 5)[:-1]:
        rows.append(((DIVE + 1.02 - t * (1.02 - bend), TRUNK_Z), 0.0))
    for a in np.linspace(0, 90, 11):
        q = math.radians(a)
        rows.append(((DIVE + bend - bend * math.sin(q), TRUNK_Z - bend + bend * math.cos(q)), q))
    for t in np.linspace(0, 1, 6)[1:]:
        rows.append(((DIVE, (TRUNK_Z - bend) * (1 - t) - 0.02 * t), math.pi / 2))
    s = np.array([0] + list(np.cumsum([math.dist(p[0], q[0]) for p, q in zip(rows, rows[1:])])))
    middle = s[9]
    # Angle 0 is the outer curve of the bend, positive toward the room.
    splits = [(22, 0.03, 0.62, 0.13), (64, 0.20, 0.50, 0.10), (-20, -0.22, 0.42, 0.09)]   # angle, where, half length, half width
    columns = sorted([g for g in range(-180, 180, 20) if all(abs(g - c) > 17 for c, *_ in splits)] + [c + k for c, *_ in splits for k in (-14, -5, 0, 5, 14)])
    verts, dark = [], []
    for (x, z), q, d in ((*row, d) for row, d in zip(rows, s)):
        out, side = np.array([-math.sin(q), 0, math.cos(q)]), np.array([0, -1.0, 0])
        swell = 0.17 * math.exp(-((d - middle) / 0.50) ** 2)
        for g in columns:
            off, lift = 0.0, 0.0
            for c, at, half, wide in splits:
                u = 1 - ((d - middle - at) / half) ** 2
                if u <= 0:
                    continue
                k = g - c
                if k == 0:
                    lift = -0.14 * u
                elif abs(k) == 5:
                    off, lift = math.copysign(wide * u / (r * math.pi / 180) - 5, k) * min(1, 3 * u), 0.095 * u
                elif abs(k) == 14:
                    lift = 0.015 * u
            w = math.radians(g + off)
            verts.append(np.array([x, TRUNK, z]) + (out * math.cos(w) + side * math.sin(w)) * (r + swell * (0.75 + 0.25 * math.cos(w)) + lift))
    n, faces = len(columns), []
    centres = {columns.index(c) for c, *_ in splits}
    for i in range(len(rows) - 1):
        for j in range(n):
            a, b, c, e = i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j
            inside = j in centres or (j + 1) % n in centres
            for t in ([a, c, b], [a, e, c]):
                faces.append(Face([t], MAIN, 2 if inside else 1))
    faces += [Face([list(range(n))]), Face([[len(verts) - n + j for j in range(n)][::-1]])]
    elbow = shapes.Shape(verts, faces)
    t = elbow.triangles()
    p0, p1, p2 = (t["verts"][t["tris"][:, i]] for i in range(3))
    if np.einsum("ij,ij->i", p0, np.cross(p1, p2)).sum() < 0:
        elbow = shapes.Shape(verts, [Face([l[::-1] for l in f.loops], f.kind, f.smooth) for f in faces])
    skin = kit.add(elbow, finish="ceramic", wear=0)
    deep = [np.array(kit.matrix @ shapes.Vector(verts[i * n + j])) for j in centres for i in range(len(rows))
            if any(columns[j] == c and abs(s[i] - middle - at) < half for c, at, half, _ in splits)]
    darken([skin], lambda p: 0.98 * (np.min(np.linalg.norm(p[:, None] - np.array(deep)[None], axis=2), axis=1) < 0.004), np.array([0.004, 0.002, 0.003]))

    def flange(at, turn, radius=r + 0.09):
        kit.lathe([(0, -0.055), (radius, -0.055), (radius, 0.055), (0, 0.055)], sides=20, finish="primer", at=at, turn=turn, wear=0, r=0)
    flange((DIVE + 1.02, TRUNK, TRUNK_Z), (0, 90, 0))
    flange((far - 0.74, TRUNK, TRUNK_Z), (0, 90, 0))
    flange((DIVE, TRUNK, 0.03), 0, r + 0.13)
    for x in (DIVE + 1.55, far - 1.15):   # straps that hang the trunk from the wall
        kit.lathe([(r - 0.03, -0.06), (r + 0.035, -0.06), (r + 0.035, 0.06), (r - 0.03, 0.06)], sides=20, r=0, finish="petrol", at=(x, TRUNK, TRUNK_Z), turn=(0, 90, 0), wear=0)
        bar(kit, box(-0.06, 0.06, -0.05, 0.05), [(x, TRUNK, TRUNK_Z + r - 0.02), (x, TRUNK, 3.30), (x, 0.2, 3.30)], "petrol", up=(1, 0, 0))


HALL = [(EAST_END, NORTH), (EAST_END, -1.25), (29.06, -1.25), (29.06, -0.31), (34.69, -0.31), (34.69, -1.25), (40.0, -1.25)]
DOOR = (30.40, 33.35)
DOOR_TOP = 3.0


def hall_wall(kit):
    """Cream panels with round corners and a leather rail where trolleys and shoulders touch."""
    y, bay = -1.25, -0.31
    e, d = EAST_END, 0.03
    runs = [
        [(e, NORTH + 0.0), (e, y), (27.94, y)],
        [(27.94 + SEAM, y), (29.06, y), (29.06, bay), (DOOR[0] - 0.02, bay)],
        [(DOOR[1] + 0.02, bay), (34.69, bay), (34.69, y), (35.6, y)],
        [(35.6 + SEAM, y), (37.4 - SEAM / 2, y)],
        [(37.4 + SEAM / 2, y), (39.2, y)],
        [(39.2 + SEAM, y), (40.02, y)],
    ]
    for run in runs:
        path = [(*p, 0) for p in run]
        more = dict(finish="wall", chamfer=0, wear=0)
        kit.sweep(flat(0.16, 0.80), path, 0.20, **more)
        kit.sweep(rolled(1.00, TALL, over=0.02), path, 0.20, **more)
    whole = [(*p, 0) for p in HALL]
    west, east = whole[:4] + [(DOOR[0] - 0.02, bay, 0)], [(DOOR[1] + 0.02, bay, 0)] + whole[4:]
    for path in (west, east):
        pad = [(0.06, 0.80), (-0.02, 0.80)] + arc(-0.01, 0.90, 0.07, 235, 125, 4) + [(-0.02, 1.0), (0.06, 1.0)]
        kit.sweep(outline(pad, 0), path, 0.20, finish="leather", chamfer=0, wear=0)
        bar(kit, box(0.045, 0.10, 0.0, 3.35), path, "dark", bend=0.20)
        bar(kit, box(-0.02, 0.06, 0.0, 0.15), path, "leather", bend=0.20)
    # Over the door.
    kit.sweep(rolled(DOOR_TOP + 0.04, TALL), [(DOOR[0] + 0.03, bay, 0), (DOOR[1] - 0.03, bay, 0)], finish="wall", chamfer=0, wear=0)
    bar(kit, box(0.045, 0.12, DOOR_TOP + 0.10, 3.4), [(DOOR[0] - 0.1, bay, 0), (DOOR[1] + 0.1, bay, 0)], "dark")
    bar(kit, box(0.13, 0.42, 3.15, TALL - 0.05), [(e - 0.02, NORTH, 0)] + whole[1:], "dark")


# ------------------------------------------------------------------ walls cut off at the waist

CUT = 1.0
LOW = [(40.0, -1.25), (40.0, -11.88), (41.56, -11.88), (41.56, -20.0), (40.0, -20.0), (40.0, -35.31), (26.88, -35.31), (26.88, -33.13),
       (8.44, -33.13), (1.56, -26.25), (1.56, -19.06), (0.31, -19.06), (0.31, -11.25), (1.56, -11.25), (1.56, -8.75)]
FRAME = 1.75
CUT_OPEN = (-25.01, -23.11)           # the hall's east wall is torn here; `hatches.py` fills the gap


def stations(a, b):
    """Where the frames stand along one straight wall."""
    length = math.dist(a, b)
    n = max(1, round(length / FRAME))
    return [length * (i + 0.5) / n for i in range(n)]


def low_walls(kit):
    """Inner panel, quilted insulation between the frames, a gap for the cold, outer skin."""
    north = [(*p, 0) for p in LOW[:5]] + [(40.0, CUT_OPEN[1], 0)]
    hall = [(40.0, CUT_OPEN[0], 0)] + [(*p, 0) for p in LOW[5:8]]
    cold = [(*p, 0) for p in LOW[7:]]  # the hall's side is cream, the thaw side petrol
    inner = [(0.0, 0.0), (0.06, 0.0), (0.06, CUT), (0.0, CUT)]
    with kit.collect() as made:
        for p in (north, hall):
            bar(kit, inner, p, "wall")
        bar(kit, inner, cold, "primer")
        for p in (north, hall + cold[1:]):
            bar(kit, [(0.05, 0.0), (0.27, 0.0), (0.27, 0.84), (0.22, 0.91), (0.12, 0.91), (0.05, 0.86)], p, "pad")
            bar(kit, box(0.25, 0.36, 0.0, 0.70), p, "hull")
            bar(kit, box(0.34, 0.41, -1.15, CUT), p, "dark")
        for a, b in zip(LOW, LOW[1:]):
            with on_wall(kit, a, b):
                for at in stations(a, b):
                    if a == LOW[4] and CUT_OPEN[0] < a[1] - at < CUT_OPEN[1]:
                        continue
                    bar(kit, box(0.04, 0.35, 0.5, 0.97), [(at - 0.07, 0, 0), (at + 0.07, 0, 0)], "dark")
                    if a[0] < 10 and b[0] < 10:   # only the west wall shows its inner side on the cold half
                        silhouette(kit, [(0.02, 0), (-0.05, 0), (-0.05, 0.95), (0.02, 0.97)], at, 0.18,
                                   "petrol", 0)
        for p in (north, hall, cold):
            bar(kit, box(-0.025, 0.02, 0.0, 0.13), p, "leather" if p is not cold else "dark")
        for p in (north, hall[:2]):  # the hand rail runs on
            bar(kit, [(0.02, 0.74), (-0.05, 0.76), (-0.05, 0.88), (0.02, 0.90)], p, "leather")
    # The cut is dark: the eye should stop at the wall's edge, not read its filling.
    darken([p for p in made if p.finish in ("pad", "wall", "primer")], lambda p: 0.8 * (p[:, 2] > 0.80))


# ------------------------------------------------------------------ outside

SHORE = [(47.6, -35.31)] + LOW[6:-1] + [(1.56, -7.4)]   # the south and west side of the ship's hull
ROOF_Z = -1.0
ROOF_EDGE = 42.40                    # the hull's side starts here in the east


def offset(path, out):
    """The same line moved `out` away from the room."""
    p = np.array(path, float)
    d = np.diff(p, axis=0)
    d /= np.linalg.norm(d, axis=1)[:, None]
    n = np.column_stack([-d[:, 1], d[:, 0]])
    moved = [p[0] + n[0] * out] + [p[i + 1] + (n[i] + n[i + 1]) * out / (1 + n[i] @ n[i + 1]) for i in range(len(n) - 1)] + [p[-1] + n[-1] * out]
    return [tuple(q) for q in moved]


def from_room(p):
    """Distance of each point from the room's outline, seen from above."""
    room = np.array([LOW[-1], (WEST_END, NORTH)] + HALL[:-1] + LOW[:-1])
    flat_ = p[:, :2]
    return np.where(shapes._inside(room, flat_), 0, shapes._gap(room, flat_))


def hull_side(kit, shore):
    """The ship's side below a deck: plating that goes down in steps, frames, two pipes and a cable tray."""
    # Steps, not a slope: a slope facing west would catch the game's rim light and turn white.
    skin = [(0.36, -0.95), (1.15, -0.95), (1.15, -1.95), (1.65, -1.95), (1.65, -3.2), (2.2, -3.2), (2.2, -3.35), (1.5, -3.35), (1.5, -2.1), (1.0, -2.1), (1.0, -1.1), (0.36, -1.1)]
    sheet = shapes.sweep(outline(skin, 0), [(*p, 0) for p in shore], chamfer=0)
    for f in sheet.faces:
        f.smooth = 0    # plates meet at hard corners
    kit.add(sheet, finish="hull", cut=3, wear=0)
    rise = [(0.38, 0.55), (0.66, 0.30), (1.25, -0.45), (2.1, -2.3), (2.1, -3.25), (1.6, -3.25), (1.1, -2.0), (0.38, -1.0)]
    for a, b in zip(shore, shore[1:]):
        if math.dist(a, b) < 2.4:
            continue
        with on_wall(kit, a, b):
            for at in stations(a, b):
                west = b[1] > a[1] + 1    # flat tops there, for the same reason as the plating
                silhouette(kit, [(0.38, 0.10), (1.30, 0.10), (1.30, -0.30), (1.05, -1.0), (0.38, -1.0)] if west else rise, at, 0.15, "primer", 0)
    for out, z, r, finish in ((0.80, 0.25, 0.12, "primer"), (1.14, -0.20, 0.09, "petrol")):
        kit.sweep(round_bar(r, n=8), [(*p, z) for p in offset(shore, out)], 0.3, chamfer=0, finish=finish, wear=0)
    bar(kit, box(1.45, 1.75, -0.78, -0.66), [(*p, 0) for p in shore], "dark")


def east_side(kit):
    """The same plating, frames and pipes beyond the neighbouring roof, going down more gently.

    The camera looks almost straight down here, so steep frames would only show their edges.
    """
    north, south = 2.9, -35.6
    with kit.collect() as made, kit.placed(at=(ROOF_EDGE, 0, ROOF_Z), turn=-90):    # X runs south, Y away from the room
        run = [(-north, 0, 0), (-south, 0, 0)]
        # One calm slope. Where it gets steeper the game's rim light turns it pale.
        bar(kit, [(0.0, -0.40), (1.5, -0.52), (3.0, -0.75), (4.4, -1.05), (6.6, -1.6), (6.6, -1.8), (4.4, -1.25), (3.0, -0.95), (1.5, -0.72), (0.0, -0.60)], run, "hull", cut=3)
        n = round((north - south) / FRAME)
        for i in range(n):
            silhouette(kit, [(-0.02, 0.02), (0.30, 0.02), (1.5, -0.12), (3.0, -0.35), (4.4, -0.70), (6.5, -1.30), (6.5, -1.70), (4.4, -1.15), (3.0, -0.85), (1.5, -0.62), (-0.02, -0.5)],
                       -north + (i + 0.5) * (north - south) / n, 0.15, "primer", 0)
        for out, z, r, finish in ((0.62, 0.07, 0.12, "primer"), (1.10, 0.0, 0.09, "petrol")):
            kit.sweep(round_bar(r, n=8), [(-north, out, z), (-south, out, z)], chamfer=0, finish=finish, wear=0)
        bar(kit, box(1.80, 2.12, -0.30, -0.16), run, "dark")
    # More light reaches the north end, so it is painted darker.
    darken(made, lambda p: 1 - (1 - np.interp(p[:, 0] - ROOF_EDGE, [0.0, 1.2, 2.8, 6.2], [0.45, 0.62, 0.84, 0.985])) * np.interp(p[:, 1], [-9, -3], [1, 0.4]))


def outside(kit):
    east_side(kit)
    with kit.collect() as made:
        hull_side(kit, SHORE)           # south and west

        # East: the roof of the next compartment, one metre down.
        slab(kit, [(40.1, 2.9), (ROOF_EDGE, 2.9), (ROOF_EDGE, -35.3), (40.1, -35.3)], ROOF_Z - 0.22, ROOF_Z - 0.07, "hull")
        long = 35.4 / 12
        for i in range(13):
            y, x, w = 3.1 - (i + 0.5) * long, 41.35, 2.1
            if -20.2 < y < -11.7:       # beside the recess with the chairs only a strip is left
                x, w = 42.18, 0.44
            slab(kit, rect(w, long - 0.07, 0), ROOF_Z - 0.08, ROOF_Z + 0.01, "primer", (x, y))
        x = 42.22
        kit.sweep(round_bar(0.03, n=6), [(x, -3.4, ROOF_Z), (x, -3.4, ROOF_Z + 0.75), (x, -34.6, ROOF_Z + 0.75), (x, -34.6, ROOF_Z)], 0.2, chamfer=0, finish="steel", wear=0)
        for i in range(1, 11):
            y = -3.4 - i * 31.2 / 11
            bar(kit, box(-0.025, 0.025, -0.025, 0.025), [(x, y, ROOF_Z), (x, y, ROOF_Z + 0.74)], "steel", up=(0, 1, 0))
        kit.lathe([(0, 0), (0.62, 0), (0.62, 0.12), (0.50, 0.20), (0.46, 0.15), (0, 0.19)], sides=18, finish="petrol", at=(41.45, -26.0, ROOF_Z), wear=0.3)
        kit.sweep(round_bar(0.035, n=6), [(41.23, -26.0, ROOF_Z + 0.12), (41.23, -26.0, ROOF_Z + 0.30), (41.67, -26.0, ROOF_Z + 0.30), (41.67, -26.0, ROOF_Z + 0.12)], 0.06, chamfer=0, finish="steel", wear=0)

        # North: the roof behind the tall walls. Frames run on over it.
        tall = [(1.56, -8.75), (WEST_END, NORTH), (EAST_END, NORTH), (EAST_END, -1.25), (29.06, -1.25), (29.06, -0.31), (34.69, -0.31), (34.69, -1.25), (40.4, -1.25)]
        back = offset(tall, 0.30)
        edge = [(40.4, 3.2), (4.5, 3.2), (-3.0, -4.3)]
        slab(kit, back + edge, TALL - 0.24, TALL - 0.12, "hull", cut=2)
        for a, b in ((tall[0], tall[1]), (tall[1], tall[2]), (tall[3], (29.06, -1.25)), (tall[5], tall[6]), (tall[7], tall[8])):
            with on_wall(kit, a, b):
                for at in stations(a, b):
                    bar(kit, box(-0.07, 0.07, 0, 0.16), [(at, 0.36, TALL - 0.16), (at, 3.4, TALL - 0.16)], "primer")
        bar(kit, box(-0.10, 0.10, 0, 0.24), [(6.4, NORTH + 1.5, TALL - 0.16), (26.9, NORTH + 1.5, TALL - 0.16)], "petrol")
    # All of it sinks to black within three metres.
    darken(made, lambda p: np.interp(from_room(p), [0.3, 1.2, 3.0], [0.30, 0.62, 0.985]))


def build(kit):
    vault(kit)
    window(kit)
    cold_wall(kit)
    slanted_wall(kit)
    hall_wall(kit)
    low_walls(kit)
    outside(kit)
