"""Tactical waist-high cover and perimeter machinery solids for Passenger vault.

Every cover and solid rectangle in `src/game/maps/passengerVault.ts` blocks shots or feet
in simulation, so each model fills its exact `(x0, x1, y_south, y_north)` footprint in
`shared.py` within +/-4 cm, sockets 1.5 cm into the deck (Z = -0.015 m), and leaves zero
coplanar faces.

Cover pieces stay waist-high (Z = 0.88 .. 1.08 m main body) with visibly lighter top trim
(`enamel`, `console`, `ceramic`) than the `glacier` deck so cover reads immediately on Low
quality without dynamic lamps. No readable text or digits appear on any mesh.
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
from kit.shapes import MAIN, Face, along, arc, box_tube, outline, rect, round_bar, slot  # noqa: E402
from shared import (  # noqa: E402
    COVER_CART,
    COVER_CLAMP,
    COVER_CONSOLE,
    SOLID_CRADLE,
    SOLID_PUMP,
    SOLID_STANCHION,
    SOLID_TELEMETRY,
    bar,
    box,
)

DECK_SOCKET = -0.015


# ------------------------------------------------------------------------------ small helpers

def _block(kit, x0, x1, y0, y1, z0, z1, finish, wear=0.35, edge=0.014, r=0.016, **more):
    """Axis-aligned chamfered plate filling [x0..x1] x [y0..y1] x [z0..z1] (sharp on sub-14 cm trim)."""
    w, d, h = x1 - x0, y1 - y0, z1 - z0
    cx, cy = 0.5 * (x0 + x1), 0.5 * (y0 + y1)
    big = min(w, d, h) >= 0.14
    r_use = min(r, 0.35 * min(w, d)) if (r and big) else 0.0
    e_use = min(edge, 0.30 * h, 0.25 * min(w, d)) if (edge and big) else 0.0
    return kit.plate(rect(w, d, r_use), h, edge=e_use, finish=finish, at=(cx, cy, z0), wear=wear, **more)


def _cylinder(kit, r, z0, z1, finish, at=(0, 0, 0), turn=0, sides=14, bevel=0.008, wear=0.35, **more):
    """Closed solid cylinder around local Z from z0 to z1 (sharp below 1.2 cm per pixel-scale guide)."""
    b = min(bevel, 0.25 * r, 0.25 * abs(z1 - z0)) if (r >= 0.16 and bevel >= 0.010) else 0.0
    s = sides if r >= 0.16 else min(sides, 10)
    return kit.lathe([(0, z0), (r, z0), (r, z1), (0, z1)], sides=s, r=b,
                     finish=finish, at=at, turn=turn, wear=wear, **more)


def _caster(kit, x, y, wheel_r=0.088, wheel_w=0.068, yaw=0.0):
    """Heavy industrial caster fork + locked rubber wheel socketed 1.5 cm into deck."""
    cz = DECK_SOCKET + wheel_r  # wheel bottom lands cleanly at Z = -0.015 m
    with kit.placed(at=(x, y, 0), turn=yaw):
        # Top swivel mounting plate & kingpin collar
        kit.plate(rect(0.16, 0.16, 0.02), 0.032, edge=0, finish="dark", at=(0, 0, cz + wheel_r + 0.018), wear=0.5)
        _cylinder(kit, 0.052, cz + wheel_r - 0.01, cz + wheel_r + 0.025, "dark", sides=8, bevel=0)
        # Side fork cheeks bracketing the wheel
        for s in (-1, 1):
            bar(kit, box(0.026, 0.088), (0, s * (wheel_w * 0.5 + 0.018), cz - 0.01),
                (0, s * (wheel_w * 0.5 + 0.018), cz + wheel_r + 0.024), "dark", up=(1, 0, 0), wear=0.4)
        # Rubber wheel tire + steel hub & axle bolt
        kit.lathe([
            (0, -wheel_w / 2), (wheel_r, -wheel_w / 2),
            (wheel_r, wheel_w / 2), (0, wheel_w / 2),
        ], sides=8, r=0, finish="rubber", at=(0, 0, cz), turn=(90, 0, 0), wear=0)
        kit.lathe([
            (0, -(wheel_w / 2 + 0.032)), (0.036, -(wheel_w / 2 + 0.032)),
            (0.036, wheel_w / 2 + 0.032), (0, wheel_w / 2 + 0.032),
        ], sides=8, r=0, finish="steel", at=(0, 0, cz), turn=(90, 0, 0), wear=0.4)
        # Foot brake lock pedal protruding slightly on the outer flank
        kit.plate(rect(0.095, 0.048, 0.01), 0.022, edge=0, finish="steel",
                  at=(0.072, 0.0, cz + 0.042), turn=(0, 16, 0), wear=0.4)


def _gauge(kit, at, turn, r=0.068):
    """Round pressure dial (no digits): steel bezel, bright white dial face, dark indicator needle."""
    with kit.placed(at=at, turn=turn):
        kit.lathe([
            (0, -0.018), (r, -0.018), (r, 0.028), (r * 0.80, 0.038),
            (r * 0.76, 0.020), (0, 0.020),
        ], sides=10, r=0, finish="steel", wear=0.4)
        kit.lathe([(0, 0.006), (r * 0.74, 0.006), (r * 0.74, 0.024), (0, 0.024)],
                  sides=10, r=0, finish="tape", wear=0)
        kit.sweep(rect(0.014, 0.008, 0), [(-r * 0.16, -r * 0.24, 0.028), (r * 0.42, r * 0.34, 0.028)],
                  chamfer=0, finish="rubber", wear=0)


def _handwheel(kit, at, turn, r=0.145, finish="steel"):
    """Spoked valve handwheel around local Z."""
    with kit.placed(at=at, turn=turn):
        # Stem & hub boss
        _cylinder(kit, 0.032, -0.09, 0.032, "dark", sides=8, bevel=0)
        _cylinder(kit, 0.044, -0.01, 0.042, finish, sides=8, bevel=0)
        # Outer rim torus ring
        t = 0.020
        kit.lathe([
            (r - t, -t * 0.85), (r, -t * 0.85), (r, t * 0.85), (r - t, t * 0.85),
        ], sides=12, r=0, finish=finish, wear=0.5)
        # 4 radial spokes
        for k in range(4):
            ang = math.radians(k * 90 + 45)
            dx, dy = math.cos(ang), math.sin(ang)
            kit.sweep(round_bar(0.013, n=6),
                      [(0.02 * dx, 0.02 * dy, 0.0), ((r - 0.008) * dx, (r - 0.008) * dy, 0.0)],
                      chamfer=0, finish=finish, wear=0.4)


def _resin_smudge(kit, pts, widths, heights, up=(0, 0, 1)):
    """Small closed organic brood-resin grip pad using parallel-transport frames."""
    p = np.asarray(pts, float)
    w = np.asarray(widths, float)
    h = np.asarray(heights, float)
    d = np.gradient(p, axis=0)
    route = [(q, shapes._unit(t), None) for q, t in zip(p, d)]
    frames = shapes._frames(route, up)
    b = shapes._Builder()
    prof = [(0.0, -0.48), (1.0, -0.28), (0.76, 0.48), (0.0, 1.0), (-0.76, 0.48), (-1.0, -0.28)]
    rings = [
        [q + x * (px * wi) + y * (pz * hi) for px, pz in prof]
        for (q, _, _), (x, y), wi, hi in zip(route, frames, w, h)
    ]
    b.stack(rings, [MAIN] * (len(rings) - 1), [(MAIN, 1)] * len(prof))
    piece = kit.add(b.shape(), finish="resin", wear=0)
    surface.tint(piece, 0x220B12, lambda q: 0.28 + 0.50 * surface.noise(q, 5.0, 9))
    return piece


# ------------------------------------------------------------------------------ 1. COVER_CART

def cover_cart(kit):
    """Doctor's cryo service trolley & mobile diagnostics station (3.375 m x 1.75 m).

    Carries the human half of Passenger vault's story: a doctor checked the sleepers,
    mounted a frosted LN2 Dewar sub-cooler on the west bay, reviewed biostasis vitals on
    the angled cyan monitor, and left a half-used spool of white medical cloth tape with
    a torn strip on the bright work deck before evacuating.
    """
    x0, x1, ys, yn = COVER_CART
    cx, cy = 0.5 * (x0 + x1), 0.5 * (ys + yn)
    hw, hd = 0.5 * (x1 - x0), 0.5 * (yn - ys)  # 1.6875, 0.875

    with kit.placed(at=(cx, cy, 0)):
        # 1. Six heavy locked casters socketed cleanly to Z = -0.015 m
        for ix, kx in enumerate((-1.42, 0.0, 1.42)):
            for iy, ky in enumerate((-0.65, 0.65)):
                _caster(kit, kx, ky, wheel_r=0.088, wheel_w=0.070, yaw=(12 if (ix + iy) % 2 else -8))

        # 2. Full-footprint rubber perimeter bumper skirt & lower steel/slate chassis pan
        kit.plate(rect(2 * hw - 0.03, 2 * hd - 0.03, 0.14), 0.12, edge=0.022,
                  finish="rubber", at=(0, 0, 0.165), wear=0)
        kit.plate(rect(2 * hw - 0.16, 2 * hd - 0.16, 0.08), 0.095, edge=0.016,
                  finish="slate", at=(0, 0, 0.21), wear=0.45)

        # 3. Tubular steel corner & mid-span frame posts + west/east push-handles
        post_xs = (-1.50, -0.08, 1.50)
        for px in post_xs:
            for py in (-0.72, 0.72):
                kit.sweep(round_bar(0.028, n=8), [(px, py, 0.22), (px, py, 0.90)],
                          chamfer=0, finish="steel", wear=0.4)
        # East & west tubular push-handles (within +/-1.66 m, staying inside the 1.6875 m half-width)
        for side in (-1, 1):
            hx = side * 1.65
            kit.sweep(
                round_bar(0.024, n=8),
                [
                    (side * 1.49, -0.68, 0.87),
                    (hx, -0.68, 0.96),
                    (hx, 0.68, 0.96),
                    (side * 1.49, 0.68, 0.87),
                ],
                0.08, chamfer=0, finish="steel", wear=0.5,
            )

        # 4. East half: medical instrument drawer cabinet (Z = 0.26 .. 0.86 m)
        with kit.collect() as east_body:
            _block(kit, -0.08, 1.54, -0.74, 0.74, 0.26, 0.86, "petrol", wear=0.45, edge=0.020, r=0.04)
            # Light enamel upper collar skirt around the cabinet so the body silhouette pops
            _block(kit, -0.10, 1.56, -0.76, 0.76, 0.76, 0.86, "enamel", wear=0.35, edge=0.014, r=0.04)
            # Three stacked south-facing drawer fronts (visible to the 54 deg camera!) with steel pulls
            for dz0, dz1 in ((0.31, 0.45), (0.48, 0.62), (0.65, 0.75)):
                for dx0, dx1 in ((0.02, 0.74), (0.80, 1.46)):
                    _block(kit, dx0, dx1, -0.785, -0.72, dz0, dz1, "enamel", wear=0.4, edge=0.010, r=0.012)
                    mx, mz = 0.5 * (dx0 + dx1), 0.5 * (dz0 + dz1)
                    kit.sweep(round_bar(0.012, n=6),
                              [(mx - 0.15, -0.76, mz), (mx - 0.15, -0.815, mz),
                               (mx + 0.15, -0.815, mz), (mx + 0.15, -0.76, mz)],
                              0.02, chamfer=0, finish="steel", wear=0.4)
        surface.grime(east_body, from_floor=0.45, under=0.35, amount=0.45)

        # 5. West half: docked portable LN2 sub-cooler skid & Dewar flask (Z = 0.26 .. 1.08 m)
        with kit.collect() as cold_skid:
            _block(kit, -1.56, -0.10, -0.75, 0.75, 0.26, 0.62, "slate", wear=0.5, edge=0.022, r=0.05)
            # South ventilation louver panel on the sub-cooler skid
            _block(kit, -1.42, -0.26, -0.78, -0.72, 0.34, 0.56, "dark", wear=0.3, edge=0.008, r=0.01)
            for lv in range(4):
                lz = 0.37 + lv * 0.046
                _block(kit, -1.38, -0.30, -0.795, -0.74, lz, lz + 0.020, "primer", wear=0.3, edge=0.004, r=0.004)
            # Bright enamel upper guard deck over the west skid (Z = 0.80 .. 0.91 m) so full cover reads light!
            kit.plate(rect(1.48, 1.60, 0.06), 0.105, holes=[(-0.08, 0.08, 0.375)],
                      edge=0.018, finish="enamel", at=(-0.84, 0.0, 0.805), wear=0.35)
            # Heavy corner riser columns tying the west enamel guard deck down to the skid
            for sx in (-1.48, -0.18):
                for sy in (-0.68, 0.68):
                    _block(kit, sx - 0.06, sx + 0.06, sy - 0.06, sy + 0.06, 0.58, 0.82, "primer", wear=0.3, edge=0.008, r=0.01)

        # Vertical frosted LN2 Dewar flask at (-0.92, 0.08)
        dx, dy = -0.92, 0.08
        with kit.collect() as dewar:
            dewar_prof = [
                (0.0, 0.28), (0.345, 0.28), (0.355, 0.34), (0.355, 0.88),
            ] + arc(0.185, 0.88, 0.170, 0, 74, 5) + [
                (0.145, 1.03), (0.145, 1.08), (0.175, 1.08), (0.175, 1.11), (0.0, 1.11),
            ]
            kit.lathe(dewar_prof, sides=16, r=0, finish="ceramic", at=(dx, dy, 0), wear=0.25)
            # Petrol protective waist bumper band & top retaining collar around Dewar
            kit.lathe([(0.345, 0.54), (0.382, 0.54), (0.382, 0.72), (0.345, 0.72)],
                      sides=16, r=0, finish="petrol", at=(dx, dy, 0), wear=0.5)
            kit.lathe([(0.365, 0.88), (0.415, 0.88), (0.415, 0.94), (0.365, 0.94)],
                      sides=16, r=0, finish="petrol", at=(dx, dy, 0), wear=0.45)
            # Steel pressure manifold tee, relief valve, and south-facing pressure gauge
            _cylinder(kit, 0.042, 1.09, 1.18, "steel", at=(dx, dy, 0), sides=10, bevel=0.004)
            kit.sweep(round_bar(0.026, n=8),
                      [(dx - 0.22, dy, 1.14), (dx + 0.20, dy, 1.14)],
                      chamfer=0, finish="steel", wear=0.4)
            kit.sweep(round_bar(0.024, n=8),
                      [(dx - 0.18, dy, 1.14), (dx - 0.18, dy - 0.22, 1.14), (dx - 0.18, dy - 0.22, 0.92)],
                      0.05, chamfer=0, finish="steel", wear=0.4)
            _gauge(kit, (dx + 0.12, dy - 0.04, 1.14), (72, 0, -14), r=0.068)
            _handwheel(kit, (dx - 0.22, dy, 1.14), (0, -90, 0), r=0.075, finish="steel")

        # Coiled cryogenic transfer hose resting cleanly on the south-west deck (non-overlapping 1.35 turns)
        hose_pts = []
        coil_steps = 20
        for k in range(coil_steps + 1):
            t = k / coil_steps
            a = 0.85 * math.pi + 2.0 * math.pi * 1.30 * t
            rad = 0.215 - 0.088 * t
            hose_pts.append((dx - 0.02 + rad * math.cos(a), -0.50 + rad * 0.78 * math.sin(a), 0.938 + 0.014 * t))
        hose_curve = shapes._catmull(np.array(hose_pts, float), 2)
        kit.add(shapes._tube(hose_curve, [0.020] * len(hose_curve), 6), finish="hose", wear=0)
        # Tangential transfer line dropping from the Dewar manifold smoothly into the outer-west coil rim
        coil_start = hose_pts[0]
        kit.sweep(round_bar(0.020, n=6),
                  [(dx - 0.18, dy - 0.22, 0.94), (dx - 0.24, -0.34, 0.938), coil_start],
                  0.04, chamfer=0, finish="hose", wear=0)
        _cylinder(kit, 0.032, 0.0, 0.105, "steel", at=(dx + 0.14, -0.54, 0.94), turn=(0, 82, -24), sides=8, bevel=0.004)

        surface.frost(dewar + cold_skid, points=[(dx, dy, 1.06), (dx - 0.18, dy - 0.22, 0.96)],
                      radius=0.82, up_bias=0.55, amount=0.72)

        # 6. Bright ceramic/enamel main work deck over the east & center (Z = 0.84 .. 0.96 m)
        _block(kit, -0.16, 1.63, -0.82, 0.82, 0.84, 0.96, "ceramic", wear=0.25, edge=0.018, r=0.05)
        # Raised enamel lip rails framing north, west, and east worktop edges (Z = 0.94 .. 1.02 m)
        _block(kit, -0.16, 1.63, 0.74, 0.82, 0.94, 1.025, "enamel", wear=0.35, edge=0.010, r=0.012)
        _block(kit, 1.55, 1.63, -0.80, 0.80, 0.94, 1.025, "enamel", wear=0.35, edge=0.010, r=0.012)
        _block(kit, -0.16, -0.09, -0.80, 0.80, 0.94, 1.015, "enamel", wear=0.35, edge=0.010, r=0.012)
        # Low south retaining lip so tabletop items remain clearly visible from the 54 deg camera
        _block(kit, -0.14, 1.61, -0.82, -0.76, 0.94, 0.985, "enamel", wear=0.35, edge=0.008, r=0.010)

        # 7. East-half hero storytelling details
        # 7a. Angled biostasis diagnostic monitor on north-east deck (Z = 0.96 .. 1.20 m, tilted up toward 54 deg camera!)
        mx, my = 0.88, 0.34
        _cylinder(kit, 0.088, 0.945, 0.985, "dark", at=(mx, my, 0), sides=12, bevel=0.006)
        _cylinder(kit, 0.042, 0.97, 1.045, "steel", at=(mx, my, 0), sides=10, bevel=0.004)
        with kit.placed(at=(mx, my, 1.070), turn=(-38, 0, -14)):
            # Warm-ivory console bezel housing angled up & south-southwest toward the game camera
            kit.plate(rect(0.70, 0.18, 0.03), 0.28, edge=0.020, finish="console", at=(0, 0, -0.105), wear=0.3)
            # Recessed dark screen surround on the south (-Y) face
            kit.plate(rect(0.58, 0.22, 0.02), 0.035, edge=0.006, finish="dark",
                      at=(0, -0.078, 0.035), turn=(90, 0, 0), wear=0.2)
            # Calm cyan biostasis vitals screen (pure geometric bars, no text/digits)
            kit.plate(rect(0.52, 0.18, 0.012), 0.018, edge=0.003, finish="screen",
                      at=(0, -0.098, 0.035), turn=(90, 0, 0), wear=0)
            # Dark horizontal divider mullions inset cleanly inside the cyan screen
            for zbar in (-0.016, 0.042):
                kit.plate(rect(0.46, 0.016, 0), 0.010, edge=0, finish="dark",
                          at=(0, -0.108, 0.035 + zbar), turn=(90, 0, 0), wear=0)
            # Small status pip on lower-right bezel
            kit.plate(rect(0.052, 0.020, 0.006), 0.016, edge=0.002, finish="life",
                      at=(0.21, -0.096, -0.078), turn=(90, 0, 0), wear=0)

        # 7b. Folded soft cloth medical roll pouch (center-north of east worktop)
        with kit.placed(at=(0.24, 0.24, 0.952), turn=-12):
            kit.plate(rect(0.46, 0.34, 0.045), 0.058, edge=0.018, finish="cloth", wear=0)
            kit.plate(rect(0.42, 0.28, 0.035), 0.036, edge=0.014, finish="cloth", at=(0.01, -0.01, 0.048), turn=2, wear=0)
            # Dark retaining strap across the cloth roll + protruding stainless steel probe tips
            kit.plate(rect(0.068, 0.36, 0.008), 0.096, edge=0.008, finish="dark", at=(-0.02, 0, 0.004), wear=0.2)
            for tx in (-0.12, 0.10):
                _cylinder(kit, 0.015, -0.14, 0.04, "steel", at=(tx, -0.16, 0.038), turn=(90, 0, 6), sides=8, bevel=0.003)

        # 7c. Stainless steel medical instrument tray & sample ampoules (south-east worktop)
        with kit.placed(at=(1.14, -0.36, 0.952), turn=7):
            kit.plate(rect(0.50, 0.34, 0.05), 0.042, edge=0.008,
                      recesses=[(rect(0.42, 0.26, 0.035), 0.026, 0.012)],
                      finish="steel", wear=0.4)
            # Two cryo-check ampoules resting neatly inside the tray
            for ay in (-0.05, 0.05):
                _cylinder(kit, 0.024, -0.11, 0.09, "ice", at=(0.02, ay, 0.038), turn=(0, 90, 8), sides=10, bevel=0.004)
                _cylinder(kit, 0.027, 0.08, 0.13, "life", at=(0.02, ay, 0.038), turn=(0, 90, 8), sides=10, bevel=0.003)

        # 7d. SIGNATURE STORY PROP: Half-used spool of white medical cloth tape + torn strip!
        # Rests on a dark rubber workbench mat so the bright white tape spool pops with huge contrast.
        tx, ty = 0.36, -0.38
        kit.plate(rect(0.56, 0.42, 0.03), 0.024, edge=0.006, finish="rubber",
                  at=(tx + 0.04, ty - 0.02, 0.952), turn=-4, wear=0)
        # Hollow white tape roll standing upright on the mat (Z = 0.970 .. 1.095 m)
        kit.lathe([
            (0.054, 0.970), (0.115, 0.970), (0.115, 1.095), (0.054, 1.095),
        ], sides=18, r=0.006, finish="tape", at=(tx - 0.02, ty + 0.04, 0), wear=0)
        # Inner cardboard core ring peeking cleanly inside the tape spool
        kit.lathe([
            (0.046, 0.970), (0.056, 0.970), (0.056, 1.098), (0.046, 1.098),
        ], sides=16, r=0.002, finish="console", at=(tx - 0.02, ty + 0.04, 0), wear=0)
        # Unrolled torn strip of white tape trailing forward across the dark mat and curling over the south lip!
        with kit.placed(at=(tx + 0.08, ty + 0.02, 0), turn=14):
            tape_path = [
                (0.0, 0.00, 1.022),
                (0.0, -0.14, 0.986),
                (0.0, -0.43, 0.988),
                (0.0, -0.49, 0.950),
                (0.0, -0.49, 0.855),
            ]
            kit.sweep(outline(box(0.014, 0.092), 0), tape_path, 0.026, chamfer=0, up=(1, 0, 0), finish="tape", wear=0)


# ------------------------------------------------------------------------------ 2. COVER_CONSOLE

def cover_console(kit):
    """Story-mode life-support console overlooking North Chasm (1.9375 m x 3.625 m).

    - Anchored on the East Overlook edge (`X = 25.3125 .. 27.25`, `Y = -15.0 .. -11.375`),
      cantilevering cleanly over `chasm.py`'s `0.14 m` ceramic kerb (`X = 25.08 .. 25.35`)
      while leaving the walkable deck east of `X = 27.25` 100% clear.
    - Warm-ivory `console` & `enamel` sloped desk housing with 3 calm cyan `screen` panels,
      physical rotary cryo-loop valves, and recessed dark keypads.
    - Visible gooseneck warm work-lamp on SE brow (`group="console-lamp"`, pivot at
      `(26.95, -14.55, 1.48)`).
    - Tall slender AI camera eye mast on NW corner (`X ~ 25.55, Y ~ -11.65`, `Z = 1.04 .. 2.68 m`)
      aimed down toward the room center with a crisp glowing `amber` lens.
    """
    x0, x1, ys, yn = COVER_CONSOLE  # (25.3125, 27.25, -15.0, -11.375)
    cy = 0.5 * (ys + yn)            # -13.1875
    length = yn - ys                # 3.625

    # 1. Anchored petrol/slate base plinth socketed to Z = -0.015 m (toe-kick recessed on +X operator side)
    with kit.collect() as plinth:
        # Lower toe-kick base (recessed east side at X = 26.98 so operator boots fit cleanly)
        _block(kit, x0 + 0.02, x1 - 0.25, ys + 0.05, yn - 0.05, DECK_SOCKET, 0.16, "dark", wear=0.5, edge=0.014, r=0.04)
        # Main heavy petrol pedestal core (Z = 0.14 .. 0.87 m, staying inside X <= 27.20)
        _block(kit, x0 + 0.01, x1 - 0.05, ys + 0.04, yn - 0.04, 0.14, 0.87, "petrol", wear=0.45, edge=0.024, r=0.06)
        # Vertical slate structural armor ribs on south & north cheeks and east knee-panel
        for sy in (ys + 0.16, cy - 0.82, cy + 0.82, yn - 0.16):
            _block(kit, x0 + 0.04, x1 - 0.03, sy - 0.075, sy + 0.075, 0.15, 0.86, "slate", wear=0.4, edge=0.012, r=0.014)
        # Recessed dark access louvers along the east knee face (X = 27.16 .. 27.22)
        for by in (cy - 1.05, cy, cy + 1.05):
            _block(kit, x1 - 0.08, x1 - 0.02, by - 0.36, by + 0.36, 0.24, 0.72, "dark", wear=0.25, edge=0.008, r=0.015)

        # Cantilevered chasm-overlook housing gripping the 0.14 m ceramic kerb (X = 25.05 .. 25.36)
        # Guard rail terminals sit at Y = -15.06 and -11.31, so Y = ys+0.10 .. yn-0.10 clears them cleanly!
        cant_prof = [
            (25.35, 0.13), (25.12, 0.13), (25.05, 0.24),
            (25.04, 0.86), (25.08, 0.96), (25.38, 0.96), (25.38, 0.13),
        ]
        kit.sweep(outline(cant_prof, 0.02),
                  [(0, yn - 0.10, 0), (0, ys + 0.10, 0)],
                  chamfer=0.02, finish="slate", wear=0.45)
        # Three heavy dark underside haunch brackets transferring the cantilever load onto the kerb
        for ky in (ys + 0.42, cy, yn - 0.42):
            haunch = [(25.36, 0.13), (25.04, 0.13), (25.04, 0.42), (25.36, 0.72)]
            kit.sweep(outline(haunch, 0.01), [(0, ky + 0.07, 0), (0, ky - 0.07, 0)],
                      chamfer=0.008, finish="dark", wear=0.4)
    surface.grime(plinth, from_floor=0.45, under=0.35, amount=0.48)

    # 2. Curved warm-ivory `console` & `enamel` upper desk housing (Z = 0.84 .. 1.08 m, sloped east toward operator)
    # Cross-section in (X, Z) extruded along Y from yn - 0.03 down to ys + 0.03.
    # Strictly stays inside X = 25.06 .. 27.23 (leaving X > 27.25 100% clear!).
    desk_prof = [
        (25.06, 0.86), (27.22, 0.84), (27.23, 0.93),
        (27.14, 0.96), (26.42, 0.98), (26.22, 1.08),
        (25.26, 1.08), (25.06, 1.02),
    ]
    kit.sweep(outline(desk_prof, 0.028), [(0, yn - 0.03, 0), (0, ys + 0.03, 0)],
              chamfer=0.022, finish="console", wear=0.35)

    # Thick enamel end-cheek bolsters capping the south and north ends of the console desk
    cheek_prof = [
        (25.08, 0.82), (27.21, 0.82), (27.22, 0.95),
        (26.40, 1.00), (26.20, 1.11), (25.24, 1.11), (25.08, 1.03),
    ]
    for cy_end in (ys + 0.10, yn - 0.10):
        kit.sweep(outline(cheek_prof, 0.025), [(0, cy_end + 0.08, 0), (0, cy_end - 0.08, 0)],
                  chamfer=0.018, finish="enamel", wear=0.4)

    # Rounded enamel wrist-rest rail along the east operator edge (X = 27.16 .. 27.23, Z = 0.91 .. 0.97)
    kit.sweep(round_bar(0.032, n=10), [(27.19, ys + 0.14, 0.935), (27.19, yn - 0.14, 0.935)],
              chamfer=0, finish="enamel", wear=0.5)

    # 3. Three calm cyan `screen` biostasis display panels (tilted east & slightly up toward the operator & camera)
    # Center-west upper deck sloped hood (X = 25.44 .. 26.26), zero text/digits!
    bay_ys = (cy - 1.02, cy, cy + 1.02)
    for idx, by in enumerate(bay_ys):
        with kit.placed(at=(25.86, by, 1.115), turn=(0, 26, 0)):
            # Dark recessed display hood bezel
            kit.plate(rect(0.58, 0.84, 0.028), 0.085, edge=0.014, finish="dark", at=(0, 0, -0.045), wear=0.3)
            # Glowing calm cyan screen panel
            kit.plate(rect(0.48, 0.72, 0.018), 0.022, edge=0.004, finish="screen", at=(0, 0, 0.026), wear=0)
            # Crisp dark status grid bars inset cleanly inside the cyan screen bezel (no overhanging ends!)
            for gx in (-0.11, 0.06):
                kit.plate(rect(0.020, 0.66, 0), 0.010, edge=0, finish="dark", at=(gx, 0, 0.042), wear=0)
            for gy in (-0.18, 0.0, 0.18):
                kit.plate(rect(0.42, 0.020, 0), 0.010, edge=0, finish="dark", at=(0, gy, 0.042), wear=0)
            # Tiny cyan life-status indicator pip at bottom-east corner of each bezel
            kit.plate(rect(0.042, 0.068, 0.008), 0.020, edge=0.003, finish="life", at=(0.24, -0.34, 0.028), wear=0)

    # 4. East-sloped operator control wells: recessed dark keypads, slider tracks & 3 steel cryo-loop valves
    for by in bay_ys:
        with kit.placed(at=(26.74, by, 0.965), turn=(0, 7, 0)):
            # Recessed dark control tray
            kit.plate(rect(0.56, 0.82, 0.024), 0.032, edge=0.008, finish="dark", at=(0, 0, -0.014), wear=0.25)
            # Tactile keypad blocks (no text)
            for kx in (-0.12, 0.06):
                for ky in (-0.22, -0.06, 0.10):
                    kit.plate(rect(0.12, 0.11, 0), 0.024, edge=0, finish="enamel", at=(kx, ky, 0.010), wear=0.35)
            # Physical steel rotary cryo-loop control valve on north edge of each control bay
            _handwheel(kit, (0.04, 0.28, 0.068), (0, 0, 0), r=0.088, finish="steel")

    # 5. MANDATORY VISIBLE WARM WORK-LAMP (`group="console-lamp"`, pivot at `(26.95, -14.55, 1.48)`)
    lamp_at = (26.95, -14.55, 1.48)
    # Gooseneck articulated stem rising cleanly from SE console brow beside the south keypad tray
    _cylinder(kit, 0.078, 0.90, 0.98, "dark", at=(26.86, -14.78, 0), sides=12, bevel=0.008)
    _cylinder(kit, 0.044, 0.96, 1.06, "steel", at=(26.86, -14.78, 0), sides=10, bevel=0.005)
    stem_pts = [
        (26.86, -14.78, 1.00),
        (26.85, -14.78, 1.44),
        (26.88, -14.66, 1.62),
        (26.93, -14.58, 1.56),
    ]
    kit.sweep(round_bar(0.024, n=8), stem_pts, 0.08, chamfer=0, finish="steel", wear=0.4)
    # Articulated knuckle joint at top of gooseneck
    _cylinder(kit, 0.042, -0.045, 0.045, "dark", at=(26.91, -14.59, 1.57), turn=(90, 0, 28), sides=10, bevel=0.005)

    # Flared dark/petrol task-lamp hood angled east-down toward the operator deck (27.5, -14.2, 0.0)
    aim_dir = np.array([27.50 - lamp_at[0], -14.20 - lamp_at[1], 0.0 - lamp_at[2]])
    # Construct orthonormal basis where local -Z points along `aim_dir` (so hood opens toward operator floor)
    z_up = -shapes._unit(aim_dir)
    x_side = shapes._unit(np.cross(np.array([0.0, 0.0, 1.0]), z_up))
    y_fwd = np.cross(z_up, x_side)
    hood_mat = Matrix((
        (x_side[0], y_fwd[0], z_up[0], lamp_at[0]),
        (x_side[1], y_fwd[1], z_up[1], lamp_at[1]),
        (x_side[2], y_fwd[2], z_up[2], lamp_at[2]),
        (0.0, 0.0, 0.0, 1.0),
    ))
    with kit.placed(hood_mat):
        # Static flared shade housing above the lens (local Z = 0.0 .. +0.16)
        kit.lathe([
            (0.118, -0.022), (0.142, -0.022), (0.142, 0.015),
            (0.092, 0.115), (0.055, 0.145), (0.0, 0.145),
            (0.0, 0.085), (0.070, 0.085), (0.118, 0.010),
        ], sides=14, r=0, finish="dark", wear=0.4)
        # Petrol upper cooling collar on the lamp shade
        kit.lathe([
            (0.050, 0.11), (0.098, 0.11), (0.072, 0.165), (0.0, 0.165), (0.0, 0.11),
        ], sides=12, r=0, finish="petrol", wear=0.35)

    # Glowing warm-amber `beam` lens mesh assigned to `group="console-lamp"` with exact world pivot!
    kit.pivot("console-lamp", lamp_at)
    with kit.placed(hood_mat):
        # Closed, outward-facing warm glowing diffuser dome seated cleanly in the hood mouth
        lens_prof = [(0.0, -0.036)] + arc(0.0, 0.012, 0.116, -65, -4, 4) + [(0.114, 0.024), (0.0, 0.024)]
        kit.lathe(lens_prof, sides=14, r=0, finish="beam", group="console-lamp", wear=0)

    # 6. THE AI'S CAMERA EYE (`amber`): tall slender NW instrument mast (X ~ 25.55, Y ~ -11.65, Z = 1.04 .. 2.68 m)
    mx, my = 25.55, -11.65
    # Heavy bolted base collar socketed into the console NW corner
    _cylinder(kit, 0.115, 1.02, 1.14, "dark", at=(mx, my, 0), sides=14, bevel=0.010)
    _cylinder(kit, 0.072, 1.12, 1.24, "petrol", at=(mx, my, 0), sides=12, bevel=0.006)
    # Tapered slender slate/steel mast column (Z = 1.16 .. 2.44 m) + parallel data cable conduit
    kit.lathe([
        (0.0, 1.16), (0.062, 1.16), (0.044, 2.40), (0.056, 2.44), (0.0, 2.44),
    ], sides=12, r=0.005, finish="slate", at=(mx, my, 0), wear=0.45)
    kit.sweep(round_bar(0.016, n=6), [(mx + 0.052, my + 0.03, 1.12), (mx + 0.046, my + 0.02, 2.38)],
              chamfer=0, finish="hose", wear=0)
    for cz in (1.48, 1.88, 2.24):
        _cylinder(kit, 0.068, cz - 0.018, cz + 0.018, "steel", at=(mx, my, 0), sides=12, bevel=0.004)

    # Articulated steel U-yoke gimbal at Z = 2.42 .. 2.68 m
    with kit.placed(at=(mx, my, 2.44), turn=-128):  # yaw toward room center/south (17.5, -24.0)
        kit.plate(rect(0.24, 0.09, 0.02), 0.036, edge=0.006, finish="steel", at=(0, 0, -0.01), wear=0.4)
        for s in (-1, 1):
            bar(kit, box(0.032, 0.068), (s * 0.118, 0, 0.01), (s * 0.118, 0, 0.18), "steel", up=(1, 0, 0), wear=0.4)
        # Gimballed dark optical sensor housing pitched 24 deg downward toward the room center!
        with kit.placed(at=(0, 0, 0.13), turn=(-24, 0, 0)):
            # Rounded cylindrical/chamfered dark camera body along local +Y (aiming toward +Y after -128 Z turn)
            cam_body = [
                (0.0, -0.17), (0.105, -0.17), (0.118, -0.13),
                (0.118, 0.14), (0.105, 0.18), (0.0, 0.18),
            ]
            kit.lathe(cam_body, sides=12, r=0, finish="dark", turn=(-90, 0, 0), wear=0.4)
            # Petrol sensor jacket sleeve & top brow visor hood over the lens
            kit.lathe([(0.116, -0.08), (0.130, -0.08), (0.130, 0.08), (0.116, 0.08)],
                      sides=12, r=0, finish="petrol", turn=(-90, 0, 0), wear=0.45)
            kit.plate(rect(0.24, 0.14, 0.03), 0.024, edge=0, finish="dark",
                      at=(0, 0.15, 0.118), turn=(-8, 0, 0), wear=0.4)
            # Bare steel lens aperture ring
            kit.lathe([(0.082, 0.16), (0.112, 0.16), (0.112, 0.215), (0.082, 0.215)],
                      sides=12, r=0, finish="steel", turn=(-90, 0, 0), wear=0.5)
            # Crisp glowing AMBER (`0xFFAE45`) optical camera eye lens!
            eye_prof = [(0.0, 0.17)] + [(0.084, 0.17), (0.084, 0.205)] + arc(0.0, 0.175, 0.082, 22, 90, 4)
            kit.lathe(eye_prof, sides=12, r=0, finish="amber", turn=(-90, 0, 0), wear=0)


# ------------------------------------------------------------------------------ 3. COVER_CLAMP

def cover_clamp(kit):
    """Neat unbolted spare clamp-bar assembly resting on North Chasm kerb (4.0 m x 1.875 m).

    Reinforces 'undone in the right order': heavy retaining cross-beam and 4 wide-open
    bare-steel C-clamp jaws laid out in exact mechanical sequence on rubber/slate dunnage
    trestles, with two orderly parallel rows of removed hex bolts, locking pins and collars
    in a bright east parts tray — zero chaos, only one dried brood-resin claw smudge on the
    west lifting lug.
    """
    x0, x1, ys, yn = COVER_CLAMP  # (15.5, 19.5, -9.0625, -7.1875)
    cx, cy = 0.5 * (x0 + x1), 0.5 * (ys + yn)  # (17.50, -8.125)

    # 1. Heavy rubber dunnage mats + three stout slate trestle cradles spanning the full footprint
    with kit.collect() as dunnage:
        for tx in (16.02, 17.36, 18.68):
            # Thick rubber dunnage pad socketed into deck at Z = -0.015 .. 0.07 m
            _block(kit, tx - 0.24, tx + 0.24, ys + 0.06, yn - 0.04, DECK_SOCKET, 0.072, "rubber", wear=0, edge=0.012, r=0.025)
            # Stout slate trestle saddle frame (Z = 0.06 .. 0.56 m)
            _block(kit, tx - 0.18, tx + 0.18, ys + 0.12, yn - 0.08, 0.06, 0.56, "slate", wear=0.5, edge=0.018, r=0.02)
            # Rubber cushion top strip where the retaining beam rests
            _block(kit, tx - 0.16, tx + 0.16, ys + 0.18, yn - 0.14, 0.54, 0.59, "rubber", wear=0, edge=0.008, r=0.01)
        # Longitudinal dark tie-beams linking the trestles cleanly across the 4.0 m span
        for ty in (ys + 0.42, yn - 0.26):
            _block(kit, x0 + 0.10, x1 - 0.10, ty - 0.09, ty + 0.09, 0.16, 0.32, "dark", wear=0.4, edge=0.012, r=0.012)
        # North dunnage alignment rail framing the north collision edge (Y = -7.36 .. -7.21)
        _block(kit, x0 + 0.04, x1 - 0.04, yn - 0.18, yn - 0.03, DECK_SOCKET, 0.56, "slate", wear=0.45, edge=0.014, r=0.02)
        _block(kit, x0 + 0.04, x1 - 0.04, yn - 0.19, yn - 0.02, 0.54, 0.62, "enamel", wear=0.35, edge=0.012, r=0.018)

        # Protective petrol/enamel kerb-side safety coaming along the south chasm lip (Y = -9.04 .. -8.80)
        # Blocks fire solidly across the full 4.0 m cover box and caps over the 0.14 m chasm kerb!
        coam_prof = [
            (ys - 0.06, 0.13), (ys + 0.02, 0.13), (ys + 0.02, DECK_SOCKET),
            (ys + 0.24, DECK_SOCKET), (ys + 0.24, 0.88), (ys + 0.02, 0.88),
            (ys - 0.06, 0.78),
        ]
        kit.sweep(outline(coam_prof, 0.016), [(x0 + 0.04, 0, 0), (x1 - 0.04, 0, 0)],
                  chamfer=0.016, finish="petrol", wear=0.5)
        # Bright enamel chamfered cap rail atop the south coaming (Z = 0.86 .. 0.94 m) for Low-quality contrast
        _block(kit, x0 + 0.03, x1 - 0.03, ys - 0.05, ys + 0.26, 0.86, 0.94, "enamel", wear=0.4, edge=0.014, r=0.02)
    surface.grime(dunnage, from_floor=0.42, under=0.35, amount=0.45)

    # 2. Unbolted structural rack retaining cross-beam (Z = 0.57 .. 0.97 m), stopping cleanly west of the parts tray!
    bx0, bx1 = x0 + 0.12, 18.64      # 15.62 .. 18.64 (clears the east parts tray at 18.72 .. 19.47!)
    by_mid = -8.28
    # Lower petrol web & structural flange (Z = 0.57 .. 0.87 m)
    _block(kit, bx0, bx1, by_mid - 0.24, by_mid + 0.24, 0.57, 0.67, "petrol", wear=0.45, edge=0.012, r=0.02)
    _block(kit, bx0 + 0.04, bx1 - 0.04, by_mid - 0.15, by_mid + 0.15, 0.65, 0.87, "petrol", wear=0.45, edge=0.010, r=0.015)
    # Bright enamel upper cap flange (Z = 0.85 .. 0.97 m) — unmistakable waist-high cover bar!
    _block(kit, bx0, bx1, by_mid - 0.25, by_mid + 0.25, 0.85, 0.97, "enamel", wear=0.45, edge=0.016, r=0.022)
    # Recessed dark bolt-slot sockets along the beam top where fasteners were neatly unscrewed
    for sx in np.linspace(bx0 + 0.26, bx1 - 0.26, 8):
        _cylinder(kit, 0.034, 0.952, 0.978, "dark", at=(sx, by_mid - 0.15, 0), sides=8, bevel=0.003)
        _cylinder(kit, 0.034, 0.952, 0.978, "dark", at=(sx, by_mid + 0.15, 0), sides=8, bevel=0.003)
    # Bare steel lifting eye-lugs at the west and east ends of the cross-beam
    for lx in (bx0 + 0.14, bx1 - 0.14):
        kit.plate(rect(0.18, 0.16, 0.04), 0.048, holes=[(0, 0.02, 0.038)], edge=0.006,
                  finish="steel", at=(lx, by_mid, 0.95), turn=(90, 0, 0), wear=0.5)

    # 3. Four large wide-open bare-steel C-clamp jaw assemblies laid out in exact mechanical sequence
    # Drawn in (Y, Z) and swept along X with tall open C-jaws clearly visible above the beam at 54 deg!
    c_jaw_yz = [
        (-0.22, 0.00), (0.24, 0.00), (0.34, 0.10), (0.34, 0.26),
        (0.22, 0.29), (0.18, 0.16), (-0.06, 0.14), (-0.10, 0.30),
        (0.10, 0.38), (0.20, 0.34), (0.24, 0.45), (0.00, 0.50),
        (-0.20, 0.40), (-0.26, 0.20),
    ]
    clamp_xs = (15.98, 16.74, 17.50, 18.26)
    for clx in clamp_xs:
        with kit.placed(at=(clx, by_mid + 0.40, 0.58)):
            # Machined steel clamp body (0.19 m wide along X)
            kit.sweep(outline(c_jaw_yz, 0.016), [(-0.095, 0, 0), (0.095, 0, 0)],
                      chamfer=0.012, finish="steel", wear=0.55)
            # Heavy dark pivot pin boss & collar piercing the clamp heel
            _cylinder(kit, 0.042, -0.12, 0.12, "dark", at=(0, -0.14, 0.20), turn=(0, 90, 0), sides=10, bevel=0.005)
            # Petrol clamp saddle yoke connecting back to the main cross-beam
            _block(kit, -0.12, 0.12, -0.34, -0.18, 0.06, 0.40, "petrol", wear=0.45, edge=0.010, r=0.012)

    # 4. Neat ceramic/enamel parts tray on the east end holding two orderly rows of removed fasteners!
    # Seated on an elevated enamel service stand (Z = 0.56 .. 0.88 m) so it sits cleanly at waist height!
    _block(kit, 18.74, x1 - 0.05, ys + 0.26, yn - 0.16, 0.54, 0.86, "slate", wear=0.4, edge=0.014, r=0.02)
    tx0, tx1, ty0, ty1 = 18.72, x1 - 0.03, ys + 0.24, yn - 0.14
    tcx, tcy = 0.5 * (tx0 + tx1), 0.5 * (ty0 + ty1)
    kit.plate(rect(tx1 - tx0, ty1 - ty0, 0.04), 0.075, edge=0.010,
              recesses=[(rect(tx1 - tx0 - 0.10, ty1 - ty0 - 0.10, 0.025), 0.042, 0.012)],
              finish="ceramic", at=(tcx, tcy, 0.855), wear=0.25)
    # Two orderly parallel rows of removed steel hex bolts, locking pins, and collars (zero chaos!)
    tray_floor_z = 0.888
    # Row 1 (west column): 6 hex bolts standing neatly in line
    for k in range(6):
        by_b = ty0 + 0.18 + k * 0.21
        _cylinder(kit, 0.022, tray_floor_z - 0.005, tray_floor_z + 0.055, "steel", at=(tcx - 0.16, by_b, 0), sides=6, bevel=0.003)
        _cylinder(kit, 0.036, tray_floor_z + 0.040, tray_floor_z + 0.076, "steel", at=(tcx - 0.16, by_b, 0), sides=6, bevel=0.004)
    # Row 2 (east column): 6 locking pins & retaining collars aligned beside the bolts
    for k in range(6):
        by_p = ty0 + 0.18 + k * 0.21
        if k < 3:
            # Horizontal locking pin resting neatly on the tray
            _cylinder(kit, 0.020, -0.075, 0.075, "steel", at=(tcx + 0.14, by_p, tray_floor_z + 0.022), turn=(0, 90, 0), sides=8, bevel=0.003)
            _cylinder(kit, 0.032, 0.055, 0.088, "dark", at=(tcx + 0.14, by_p, tray_floor_z + 0.022), turn=(0, 90, 0), sides=8, bevel=0.003)
        else:
            # Flat machined locking collar ring
            kit.lathe([(0.022, tray_floor_z), (0.052, tray_floor_z), (0.052, tray_floor_z + 0.036), (0.022, tray_floor_z + 0.036)],
                      sides=12, r=0.004, finish="steel", at=(tcx + 0.14, by_p, 0), wear=0.4)

    # 5. Subtle brood clue: ONE small dried oxblood resin claw-grip smudge on the west lifting lug!
    _resin_smudge(
        kit,
        [
            (bx0 + 0.06, by_mid - 0.14, 0.96),
            (bx0 + 0.12, by_mid - 0.05, 1.005),
            (bx0 + 0.17, by_mid + 0.04, 1.015),
            (bx0 + 0.23, by_mid + 0.14, 0.97),
        ],
        [0.018, 0.052, 0.048, 0.016],
        [0.014, 0.032, 0.028, 0.012],
        up=(0, 0, 1),
    )


# ------------------------------------------------------------------------------ 4. SOLID_PUMP

def solid_pump(kit):
    """West Manifold Bay cryogenic nitrogen sub-cooler skid (1.625 m x 3.875 m).

    Twin vertical petrol/ceramic pressure vessels on a bolted slate skid frame, bridged
    by heavily frosted primer overhead manifold elbows, steel flange rings, and relief valves.
    """
    x0, x1, ys, yn = SOLID_PUMP  # (0.625, 2.25, -22.625, -18.75)
    cx, cy = 0.5 * (x0 + x1), 0.5 * (ys + yn)

    # 1. Bolted slate & dark skid frame filling the exact collision footprint
    with kit.collect() as skid:
        _block(kit, x0 + 0.02, x1 - 0.03, ys + 0.03, yn - 0.03, DECK_SOCKET, 0.14, "dark", wear=0.5, edge=0.016, r=0.04)
        _block(kit, x0 + 0.05, x1 - 0.06, ys + 0.06, yn - 0.06, 0.12, 0.24, "slate", wear=0.5, edge=0.018, r=0.04)
        # Anchor bolt heads along the east & north/south skid rails
        kit.fasteners(
            [(x1 - 0.14, y, 0.242) for y in np.linspace(ys + 0.22, yn - 0.22, 6)],
            size=0.068, finish="steel",
        )
    surface.grime(skid, from_floor=0.35, under=0.35, amount=0.5)

    # 2. Twin vertical cryogenic nitrogen sub-cooler pressure vessels (Z = 0.20 .. 1.68 m)
    vx = x0 + 0.72  # 1.345 m (centered cleanly in west-center of skid, leaving east edge for header pipes)
    tank_ys = (ys + 0.98, yn - 0.98)  # -21.645, -19.730
    with kit.collect() as cold_gear:
        for ty in tank_ys:
            # Cylindrical support skirt + bolted base flange
            _cylinder(kit, 0.48, 0.22, 0.36, "slate", at=(vx, ty, 0), sides=16, bevel=0)
            _cylinder(kit, 0.54, 0.22, 0.28, "dark", at=(vx, ty, 0), sides=16, bevel=0)
            # Petrol cylindrical pressure vessel shell (Z = 0.34 .. 1.24 m)
            _cylinder(kit, 0.53, 0.34, 1.24, "petrol", at=(vx, ty, 0), sides=16, bevel=0.016)
            # Twin bare-steel girth flange rings around the pressure shell
            for fz in (0.56, 1.04):
                kit.lathe([(0.51, fz - 0.045), (0.58, fz - 0.045), (0.58, fz + 0.045), (0.51, fz + 0.045)],
                          sides=16, r=0, finish="steel", at=(vx, ty, 0), wear=0.5)
            # Pale ceramic insulated upper dome (Z = 1.22 .. 1.66 m) + steel top nozzle flange
            dome_prof = [(0.0, 1.22), (0.525, 1.22), (0.525, 1.28)] + arc(0.0, 1.18, 0.525, 11, 74, 6) + [
                (0.14, 1.66), (0.14, 1.70), (0.0, 1.70),
            ]
            kit.lathe(dome_prof, sides=16, r=0, finish="ceramic", at=(vx, ty, 0), wear=0.25)
            _cylinder(kit, 0.185, 1.66, 1.73, "steel", at=(vx, ty, 0), sides=14, bevel=0.008)
            # Side pressure-relief standpipe & dial gauge on the east flank
            _gauge(kit, (vx + 0.56, ty, 1.16), (90, 0, 90), r=0.072)

        # 3. Heavily frosted primer overhead manifold elbows bridging both vessels & east collector header
        hx = x1 - 0.26  # 1.99 m (inside X = 2.25)
        # Main overhead bridge connecting both vessel top necks
        kit.sweep(round_bar(0.095, n=10),
                  [(vx, tank_ys[0], 1.68), (vx, tank_ys[0], 1.88),
                   (vx, tank_ys[1], 1.88), (vx, tank_ys[1], 1.68)],
                  0.18, chamfer=0, finish="primer", wear=0.3)
        # Twin upper elbows branching east from the overhead bridge down into the east collector header
        for ty in tank_ys:
            kit.sweep(round_bar(0.082, n=10),
                      [(vx, ty, 1.88), (hx, ty, 1.88), (hx, ty, 0.56)],
                      0.16, chamfer=0, finish="primer", wear=0.3)
            # Steel flange couplings on vertical drop legs
            for fz in (1.42, 0.88):
                _cylinder(kit, 0.125, fz - 0.032, fz + 0.032, "steel", at=(hx, ty, 0), sides=12, bevel=0.006)
            # Spoked isolation handwheel facing east into the West Nave
            _handwheel(kit, (hx + 0.12, ty, 1.14), (0, 90, 0), r=0.135, finish="steel")

        # Horizontal east cryogenic header pipe & twin deck plunge stubs
        kit.sweep(round_bar(0.098, n=10),
                  [(hx, ys + 0.28, 0.56), (hx, yn - 0.28, 0.56)],
                  chamfer=0, finish="primer", wear=0.3)
        for dy in (cy - 0.58, cy + 0.58):
            kit.sweep(round_bar(0.090, n=10), [(hx, dy, 0.56), (hx, dy, DECK_SOCKET)],
                      chamfer=0, finish="primer", wear=0.3)
            _cylinder(kit, 0.145, 0.21, 0.30, "steel", at=(hx, dy, 0), sides=12, bevel=0.006)
        # Center steel relief flange cluster on the overhead bridge
        _cylinder(kit, 0.145, -0.045, 0.045, "steel", at=(vx, cy, 1.88), turn=(90, 0, 0), sides=12, bevel=0.006)
        _cylinder(kit, 0.055, 1.88, 2.08, "steel", at=(vx, cy, 0), sides=10, bevel=0.005)

    # Heavy cryogenic frost across overhead manifold, flanges & upper vessel domes (amount=0.78)
    surface.frost(
        cold_gear,
        mask=lambda p: np.clip((p[:, 2] - 0.72) / 0.85, 0.0, 1.0) * (0.65 + 0.35 * surface.noise(p, 2.8, 17)),
        up_bias=0.55,
        amount=0.78,
    )


# ------------------------------------------------------------------------------ 5. SOLID_TELEMETRY

def solid_telemetry(kit):
    """East Overlook backup battery & telemetry relay cabinet bank (1.625 m x 4.25 m).

    Stays at Z = 0 .. 1.52 m so it never blocks the outer East sleeper vault gallery
    visible over the cutaway east wall!
    """
    x0, x1, ys, yn = SOLID_TELEMETRY  # (32.75, 34.375, -15.625, -11.375)
    cy = 0.5 * (ys + yn)              # -13.50

    # 1. Continuous heavy dark floor plinth socketed to Z = -0.015 m
    _block(kit, x0 + 0.06, x1 - 0.03, ys + 0.04, yn - 0.04, DECK_SOCKET, 0.16, "dark", wear=0.5, edge=0.014, r=0.03)

    # 2. Bank of three slate/petrol biostasis backup battery & telemetry relay cabinets
    cab_ys = (cy - 1.38, cy, cy + 1.38)
    cab_w = 1.30
    with kit.collect() as cabs:
        for idx, by in enumerate(cab_ys):
            # Main slate cabinet chassis (Z = 0.14 .. 1.40 m)
            _block(kit, x0 + 0.08, x1 - 0.04, by - cab_w / 2, by + cab_w / 2,
                   0.14, 1.40, "slate", wear=0.45, edge=0.020, r=0.03)
            # Petrol recessed west-facing service door panel (looking into East Overlook)
            _block(kit, x0 + 0.03, x0 + 0.14, by - cab_w / 2 + 0.08, by + cab_w / 2 - 0.08,
                   0.22, 1.24, "petrol", wear=0.4, edge=0.012, r=0.02)
            # Louvered dark cooling grille panel on lower half of west door
            _block(kit, x0 + 0.015, x0 + 0.08, by - 0.44, by + 0.44, 0.28, 0.72, "dark", wear=0.25, edge=0.008, r=0.012)
            for lv in range(5):
                lz = 0.32 + lv * 0.082
                _block(kit, x0 + 0.005, x0 + 0.06, by - 0.40, by + 0.40, lz, lz + 0.028, "primer", wear=0.3, edge=0.004, r=0.004)
            # Steel cabinet door latch & vertical handle bar
            _block(kit, x0 + 0.005, x0 + 0.055, by + 0.46, by + 0.52, 0.78, 1.06, "steel", wear=0.45, edge=0.006, r=0.006)
            # Calm thin cyan `screen` heartbeat LED strip near the upper brow (Z = 1.24 .. 1.30 m)
            _block(kit, x0 + 0.02, x0 + 0.10, by - 0.42, by + 0.42, 1.24, 1.31, "dark", wear=0.2, edge=0.004, r=0.006)
            _block(kit, x0 + 0.01, x0 + 0.05, by - 0.34, by + 0.34, 1.26, 1.29, "screen", wear=0, edge=0.002, r=0.004)
            # Sloped/chamfered enamel upper cowl (Z = 1.38 .. 1.51 m — strictly <= 1.52 m!)
            cowl_prof = [
                (x0 + 0.05, 1.38), (x1 - 0.04, 1.38), (x1 - 0.04, 1.51),
                (x0 + 0.22, 1.51), (x0 + 0.05, 1.45),
            ]
            kit.sweep(outline(cowl_prof, 0.016),
                      [(0, by + cab_w / 2 - 0.02, 0), (0, by - cab_w / 2 + 0.02, 0)],
                      chamfer=0.014, finish="enamel", wear=0.35)
            # Dark top ventilation vent inset in the enamel cowl
            _block(kit, x0 + 0.42, x1 - 0.24, by - 0.36, by + 0.36, 1.495, 1.518, "dark", wear=0.2, edge=0.005, r=0.012)
    surface.grime(cabs, from_floor=0.45, under=0.35, amount=0.45)

    # 3. Armored hose floor conduits curving out of the west plinth into cast deck glands (inside X >= 32.76)
    for gy in (ys + 0.56, cy - 0.68, cy + 0.68, yn - 0.56):
        _cylinder(kit, 0.068, DECK_SOCKET, 0.065, "dark", at=(x0 + 0.075, gy, 0), sides=10, bevel=0.006)
        kit.sweep(round_bar(0.034, n=8),
                  [(x0 + 0.18, gy, 0.22), (x0 + 0.075, gy, 0.18), (x0 + 0.075, gy, 0.03)],
                  0.04, chamfer=0, finish="hose", wear=0)


# ------------------------------------------------------------------------------ 6. SOLID_STANCHION

def solid_stanchion(kit):
    """North-West wall airlock pressure-equalisation valve chest & emergency cryo purge manifold.

    Footprint: `(9.875, 12.0, -3.4375, -2.5)` (2.125 m x 0.9375 m against Y = -2.5 wall).
    CRITICAL: stays strictly below `Z = 0.86 m` across its entire width so it NEVER blocks
    the West Observation Window panes above `SILL = 0.85 m`!
    """
    x0, x1, ys, yn = SOLID_STANCHION  # (9.875, 12.0, -3.4375, -2.5)
    cx = 0.5 * (x0 + x1)              # 10.9375

    # 1. Heavy dark floor-and-wall mounting plinth socketed to Z = -0.015 m
    _block(kit, x0 + 0.03, x1 - 0.03, ys + 0.04, yn + 0.02, DECK_SOCKET, 0.14, "dark", wear=0.5, edge=0.014, r=0.03)

    # 2. Twin-bay petrol/primer pressure-equalisation valve chest (Z = 0.12 .. 0.72 m)
    with kit.collect() as chest:
        _block(kit, x0 + 0.04, x1 - 0.04, ys + 0.06, yn + 0.02, 0.12, 0.71, "petrol", wear=0.45, edge=0.020, r=0.035)
        # Structural primer side end-cheeks & central mullion divider rib
        for rx in (x0 + 0.12, cx, x1 - 0.12):
            _block(kit, rx - 0.08, rx + 0.08, ys + 0.04, yn + 0.02, 0.12, 0.75, "primer", wear=0.4, edge=0.012, r=0.014)
        # Sloped enamel top inspection deck cap (Z = 0.69 .. 0.805 m — strictly < 0.85 m window sill!)
        cap_prof = [
            (ys + 0.04, 0.69), (yn + 0.02, 0.69), (yn + 0.02, 0.805),
            (ys + 0.24, 0.805), (ys + 0.04, 0.755),
        ]
        kit.sweep(outline(cap_prof, 0.014), [(x0 + 0.04, 0, 0), (x1 - 0.04, 0, 0)],
                  chamfer=0.014, finish="enamel", wear=0.35)
    surface.grime(chest, from_floor=0.38, under=0.35, amount=0.45)

    # 3. Recessed south valve bay with three cryo purge pipe risers, steel flanges & two spoked handwheels
    # West bay: twin frosted purge risers + flanged isolation manifold
    with kit.collect() as purge_pipes:
        for px in (x0 + 0.34, x0 + 0.68):
            kit.sweep(round_bar(0.064, n=10), [(px, ys + 0.14, DECK_SOCKET), (px, ys + 0.14, 0.65), (px, ys + 0.34, 0.65)],
                      0.07, chamfer=0, finish="primer", wear=0.35)
            for fz in (0.24, 0.54):
                _cylinder(kit, 0.098, fz - 0.026, fz + 0.026, "steel", at=(px, ys + 0.14, 0), sides=10, bevel=0.005)
        # Horizontal bridging pipe in east bay
        kit.sweep(round_bar(0.058, n=10),
                  [(cx + 0.20, ys + 0.14, 0.44), (x1 - 0.26, ys + 0.14, 0.44)],
                  chamfer=0, finish="primer", wear=0.35)
        _cylinder(kit, 0.088, -0.024, 0.024, "steel", at=(cx + 0.54, ys + 0.14, 0.44), turn=(0, 90, 0), sides=10, bevel=0.005)
    surface.frost(purge_pipes, points=[(x0 + 0.34, ys + 0.14, 0.58)], radius=0.65, up_bias=0.5, amount=0.58)

    # Two prominent spoked bare-steel handwheels facing south (-Y, visible to the game camera!)
    _handwheel(kit, (x0 + 0.51, ys + 0.04, 0.44), (90, 0, 0), r=0.145, finish="steel")
    _handwheel(kit, (cx + 0.54, ys + 0.04, 0.44), (90, 0, 0), r=0.145, finish="steel")

    # Three angled dial pressure gauges mounted flush on the sloped top brow (peaking at Z = 0.84 m < 0.85 m!)
    for gx in (cx - 0.56, cx, cx + 0.56):
        _gauge(kit, (gx, ys + 0.36, 0.795), (16, 0, 0), r=0.058)


# ------------------------------------------------------------------------------ 7. SOLID_CRADLE

def solid_cradle(kit):
    """South-East wall empty wheeled pod-transfer cradle frame & umbilical reel (4.0 m x 1.75 m).

    Shaped to cradle a curved 0.86-scale sleeper capsule east-west on twin curved U-saddles
    with rubber rollers (currently empty), plus a coiled hose umbilical reel at the east end.
    """
    x0, x1, ys, yn = SOLID_CRADLE  # (25.5, 29.5, -41.25, -39.5)
    cx, cy = 0.5 * (x0 + x1), 0.5 * (ys + yn)  # (27.50, -40.375)

    # 1. Four heavy industrial bogie casters + corner screw-jacks socketed to Z = -0.015 m
    for kx in (x0 + 0.28, x1 - 0.28):
        for ky in (ys + 0.24, yn - 0.24):
            _caster(kit, kx, ky, wheel_r=0.094, wheel_w=0.076, yaw=0.0)
    # Corner screw leveling pads framing the exact footprint
    for jx in (x0 + 0.12, x1 - 0.12):
        for jy in (ys + 0.14, yn - 0.14):
            _cylinder(kit, 0.072, DECK_SOCKET, 0.045, "dark", at=(jx, jy, 0), sides=10, bevel=0.005)
            _cylinder(kit, 0.034, 0.035, 0.24, "steel", at=(jx, jy, 0), sides=8, bevel=0.004)

    # 2. Wheeled slate/enamel transfer chassis frame (fills exact 4.0 x 1.75 m rect within +/-3 cm)
    with kit.collect() as chassis:
        # Outer steel/slate perimeter box-beam frame (Z = 0.17 .. 0.30 m)
        frame_ring = [
            (x0 + 0.12, ys + 0.12, 0.235),
            (x1 - 0.12, ys + 0.12, 0.235),
            (x1 - 0.12, yn - 0.12, 0.235),
            (x0 + 0.12, yn - 0.12, 0.235),
        ]
        kit.sweep(box_tube(0.14, 0.13, 0.015), frame_ring, 0.12, closed=True, finish="slate", wear=0.5)
        # Bright enamel side bumper rails along north & south flanks so the frame reads crisply
        for by in (ys + 0.07, yn - 0.07):
            _block(kit, x0 + 0.04, x1 - 0.04, by - 0.045, by + 0.045, 0.24, 0.33, "enamel", wear=0.4, edge=0.010, r=0.014)
        # Cross-deck tie beams & lower stainless drip pan under the empty pod bay
        for bx in (x0 + 0.78, x0 + 2.28, x1 - 0.92):
            _block(kit, bx - 0.10, bx + 0.10, ys + 0.14, yn - 0.14, 0.18, 0.29, "slate", wear=0.4, edge=0.010, r=0.01)
        _block(kit, x0 + 0.32, x1 - 1.02, ys + 0.32, yn - 0.32, 0.17, 0.23, "primer", wear=0.35, edge=0.008, r=0.02)
        # West push/tow handle loop staying inside X >= 25.54
        kit.sweep(round_bar(0.028, n=8),
                  [(x0 + 0.14, ys + 0.28, 0.28), (x0 + 0.05, ys + 0.28, 0.84),
                   (x0 + 0.05, yn - 0.28, 0.84), (x0 + 0.14, yn - 0.28, 0.28)],
                  0.09, chamfer=0, finish="steel", wear=0.5)

    # 3. Two curved U-shaped pod-cradle saddles (at X = 26.28 and X = 27.78, sized for 0.86-scale capsule!)
    # Capsule width ~ 1.17 m (half-width ~ 0.585 m), so U-trough inner half-width ~ 0.60 m, horns at +/-0.74 m!
    saddle_right = [
        (0.64, 0.24), (0.74, 0.38), (0.76, 0.88), (0.62, 0.88),
    ] + arc(0.28, 0.66, 0.32, 0, -90, 5)
    # Build symmetric full U profile in (Y_local, Z) with zero duplicate centreline vertices
    saddle_prof = saddle_right + [(-y, z) for y, z in saddle_right[::-1]]
    saddle_xs = (x0 + 0.78, x0 + 2.28)
    for sx in saddle_xs:
        with kit.placed(at=(sx, cy, 0)):
            kit.sweep(outline(saddle_prof, 0.018), [(-0.14, 0, 0), (0.14, 0, 0)],
                      chamfer=0.016, finish="enamel", wear=0.4)
            # Petrol structural gusset webs stiffening each saddle to the chassis
            for side in (-1, 1):
                _block(kit, -0.18, 0.18, side * 0.60 - 0.08, side * 0.60 + 0.08, 0.24, 0.42, "petrol", wear=0.4, edge=0.008, r=0.01)
            # Three thick ribbed rubber saddle rollers cradled inside the U-trough (axis along X)
            for ry, rz in ((-0.44, 0.49), (0.0, 0.39), (0.44, 0.49)):
                kit.lathe([
                    (0, -0.175), (0.068, -0.175), (0.068, 0.175), (0, 0.175),
                ], sides=10, r=0, finish="rubber", at=(0, ry, rz), turn=(0, 90, 0), wear=0)
                _cylinder(kit, 0.024, -0.21, 0.21, "steel", at=(0, ry, rz), turn=(0, 90, 0), sides=8, bevel=0.003)
            # Open bare-steel retaining latch jaws flipped back on both saddle horns (empty cradle!)
            for side in (-1, 1):
                _cylinder(kit, 0.028, -0.17, 0.17, "steel", at=(0, side * 0.69, 0.87), turn=(0, 90, 0), sides=8, bevel=0.003)
                kit.plate(rect(0.11, 0.22, 0.02), 0.055, edge=0.008, finish="steel",
                          at=(0, side * 0.74, 0.88), turn=(side * 52, 0, 0), wear=0.45)

    # 4. Coiled `hose` umbilical reel at the east end (`X = 28.62 .. 29.42`, `Z = 0.26 .. 0.92 m`)
    rx = x1 - 0.48  # 29.02
    with kit.placed(at=(rx, cy, 0)):
        # Twin petrol/slate A-frame reel stanchions along north/south ends of the drum
        stanchion_prof = [(-0.34, 0.26), (0.34, 0.26), (0.14, 0.82), (-0.14, 0.82)]
        for sy in (-0.58, 0.58):
            kit.sweep(outline(stanchion_prof, 0.02), [(0, sy + 0.045, 0), (0, sy - 0.045, 0)],
                      chamfer=0.010, finish="petrol", wear=0.45)
        # Flanged steel reel drum centered at Z = 0.60 m (axis along Y, radius = 0.29 m -> top at 0.89 m!)
        kit.lathe([
            (0, -0.50), (0.30, -0.50), (0.30, -0.45), (0.17, -0.45),
            (0.17, 0.45), (0.30, 0.45), (0.30, 0.50), (0, 0.50),
        ], sides=18, r=0.006, finish="steel", at=(0, 0, 0.60), turn=(90, 0, 0), wear=0.45)
        # Central dark axle & hand crank on the south end of the reel
        _cylinder(kit, 0.042, -0.68, 0.64, "dark", at=(0, 0, 0.60), turn=(90, 0, 0), sides=10, bevel=0.004)
        kit.sweep(round_bar(0.018, n=6), [(0, -0.66, 0.60), (0.14, -0.66, 0.72), (0.14, -0.76, 0.72)],
                  0.025, chamfer=0, finish="steel", wear=0.4)
        # Thick helical coils of `hose` umbilical tubing wound tightly around the drum!
        coil_pts = []
        turns, per_turn = 6, 8
        for k in range(turns * per_turn + 1):
            t = k / (turns * per_turn)
            ang = 2 * math.pi * (k / per_turn)
            rad = 0.228 + 0.010 * math.sin(ang * 2)
            coil_pts.append((rad * math.cos(ang), -0.40 + 0.80 * t, 0.60 + rad * math.sin(ang)))
        # Tail end hanging down to a capped ceramic coupling tucked into a side holster
        coil_pts += [(0.26, 0.44, 0.48), (0.28, 0.48, 0.34)]
        kit.add(shapes._tube(np.array(coil_pts, float), [0.036] * len(coil_pts), 6), finish="hose", wear=0)
        _cylinder(kit, 0.048, -0.05, 0.06, "ceramic", at=(0.28, 0.48, 0.31), sides=10, bevel=0.005)
    surface.grime(chassis, from_floor=0.42, under=0.35, amount=0.45)


# ------------------------------------------------------------------------------ assembly

def build(kit):
    cover_cart(kit)
    cover_console(kit)
    cover_clamp(kit)
    solid_pump(kit)
    solid_telemetry(kit)
    solid_stanchion(kit)
    solid_cradle(kit)
