"""Arrival reception furniture & bespoke set-piece props for Map 4: Communal atrium
(`communal-atrium`).

Story: "WELCOME TO NEW EARTH." The watch crew laid out an untouched arrival reception
party around the Great Tree for hundreds of sleeping colonists who never woke up.
The brood ignored the reception furniture completely.

ZERO readable words, letters, or numbers exist in this Blender geometry.

-------------------------------------------------------------------------------
WELCOME PODIUM DISPLAY FACE CONTRACT (for `src/render/maps/communalAtrium.ts`)
-------------------------------------------------------------------------------
The sloped Welcome Lectern inside `SOLID_PODIUM` has a brushed-`brass` outer bezel
(`0.96 m x 0.54 m`) framing a recessed flat `dark` display backing plate whose usable
inner aperture is `0.86 m x 0.44 m` (ideal for a `0.82 m x 0.41 m` or `0.84 m x 0.42 m`
2:1 `512x256` `WELCOME TO NEW EARTH` `DataTexture` quad).

Blender space (+X east, +Y north, +Z up):
  - Dark backing face center:  (11.1600, -15.6200, 0.9600)
  - Orientation:               yaw = -20 deg around Blender +Z, tilt = 32 deg toward viewer
                               (`turn=(32.0, 0.0, -20.0)` in `shapes.placement`)
  - Outward unit normal:       (-0.181242, -0.497957, +0.848048)
  - Brass outer bezel rim:     +0.012 m proud of dark face along outward normal

Three.js space (glTF `export_yup=True`: (x, y, z) = (X_bl, Z_bl, -Y_bl)):
  - Dark backing face center:  (11.1600,  0.9600, 15.6200)
  - Outward unit normal:       (-0.181242, +0.848048, +0.497957)
  - Quad center 20 mm (0.020 m) proud of dark face (8 mm clear of brass bezel lip):
      x = 11.1564, y = 0.9770, z = 15.6300
      (exact: (11.156375, 0.976961, 15.629959))
  - Standard Three.js PlaneGeometry rotation (facing local +Z, +X right, +Y up):
      Preferred 'YXZ' Euler:
        new THREE.Euler(-58 * Math.PI / 180, -20 * Math.PI / 180, 0, 'YXZ')
        // radians: (-1.012291, -0.349066, 0.0, 'YXZ')
      Equivalent default 'XYZ' Euler:
        new THREE.Euler(-1.039817, -0.182249, -0.299361, 'XYZ')
        // degrees: (-59.577 deg, -10.442 deg, -17.152 deg, 'XYZ')
-------------------------------------------------------------------------------

Six bespoke set-piece assemblies (every vertex strictly inside its collider rect,
inset >= 2 cm from outer collider edges, deck-touching bases socketed to Z = -0.015 m):
  1. `COVER_BANQUET`       — Set Arrival Reception Banquet Table + 4 tucked chairs (`cover[0]`)
  2. `COVER_SERVICE_CART`  — Wheeled Catering Trolley + Programme Table + Crew Trace (`cover[1]`)
  3. `COVER_PLANTER_BENCH` — Architectural Stone Botanical Planter & Promenade Bench (`cover[2]`)
  4. `SOLID_PODIUM`        — Story Mode Arrival Welcome Podium & Stanchions (`solids[1]`)
  5. `SOLID_SIDEBOARD`     — East Loggia Refreshment Sideboard & Twin Samovars (`solids[2]`)
  6. `SOLID_SETTEE`        — Curved 3-Bay Conservatory Viewing Settee (`solids[3]`)
"""

import math
import sys
from pathlib import Path

import numpy as np

_PARTS = str(Path(__file__).resolve().parent)
if _PARTS not in sys.path:
    sys.path.insert(0, _PARTS)

from kit import shapes, surface  # noqa: E402
from kit.shapes import arc, circle, outline, rect, round_bar  # noqa: E402
from shared import (  # noqa: E402
    COVER_BANQUET,
    COVER_PLANTER_BENCH,
    COVER_SERVICE_CART,
    SOLID_PODIUM,
    SOLID_SETTEE,
    SOLID_SIDEBOARD,
    folded_leaf,
)

# Exact Welcome Podium display contract constants (Blender space).
PODIUM_DISPLAY_CENTER_BL = (11.16, -15.62, 0.96)
PODIUM_DISPLAY_YAW_DEG = -20.0
PODIUM_DISPLAY_TILT_DEG = 32.0


def build(kit):
    """Build all six arrival reception furniture & prop assemblies."""
    start = len(kit.groups.get("static", ()))
    _build_banquet_table(kit)
    _build_service_cart_and_programme_table(kit)
    _build_planter_bench(kit)
    _build_welcome_podium(kit)
    _build_refreshment_sideboard(kit)
    _build_viewing_settee(kit)

    def sunset(c):
        # Warm light pools under the wall gardens and at the west reception lamps.
        low = surface._step(.12, .85, c.p[:,2])
        c.color *= 1 + np.outer(low,[.77,.34,.12])

    for item in kit.groups["static"][start:]:
        if item.finish in ("linen", "ceramic", "foliage", "walnut", "brass"):
            item.effects.append(sunset)


# ------------------------------------------------------------------ Bounds & Shading Helpers


def _assert_footprint(name, pieces, bounds_rect, margin=0.02, max_z=None):
    """Verify every above-deck vertex stays strictly inside `bounds_rect` inset by `margin`."""
    x0, x1, ys, yn = bounds_rect
    lo_x, hi_x = x0 + margin, x1 - margin
    lo_y, hi_y = ys + margin, yn - margin
    min_x = min_y = 1e9
    max_x = max_y = max_zv = -1e9

    for piece in pieces:
        verts = piece.world_verts()
        above = verts[verts[:, 2] > 0.002]
        if not len(above):
            continue
        px0, px1 = float(above[:, 0].min()), float(above[:, 0].max())
        py0, py1 = float(above[:, 1].min()), float(above[:, 1].max())
        pz1 = float(above[:, 2].max())
        min_x, max_x = min(min_x, px0), max(max_x, px1)
        min_y, max_y = min(min_y, py0), max(max_y, py1)
        max_zv = max(max_zv, pz1)
        if px0 < lo_x - 1e-4 or px1 > hi_x + 1e-4 or py0 < lo_y - 1e-4 or py1 > hi_y + 1e-4:
            raise ValueError(
                f"{name} piece ({piece.finish}) exceeds safe footprint "
                f"X=[{lo_x:.3f}, {hi_x:.3f}] Y=[{lo_y:.3f}, {hi_y:.3f}]: "
                f"got X=[{px0:.3f}, {px1:.3f}] Y=[{py0:.3f}, {py1:.3f}]"
            )
        if max_z is not None and pz1 > max_z + 1e-4:
            raise ValueError(
                f"{name} piece ({piece.finish}) exceeds max Z {max_z:.3f} m: got {pz1:.3f} m"
            )
    print(
        f"  {name}: X=[{min_x:.3f}, {max_x:.3f}] (in [{x0:.3f}, {x1:.3f}]), "
        f"Y=[{min_y:.3f}, {max_y:.3f}] (in [{ys:.3f}, {yn:.3f}]), max Z={max_zv:.3f} m"
    )


def _shade_linen(pieces, hem_z=0.16, top_z=0.78, grime_skirt=True):
    """Tone `linen` down to tactile warm ivory (~0xB8AE9B) with soft warm fold shadows
    and lower-pleat grime so tablecloths never outshine the Great Tree landmark."""
    warm_ivory = surface.linear(0xB8AE9B)
    fold_shadow = surface.linear(0x887E6E)
    deep_pleat = surface.linear(0x6B6254)

    def paint(c):
        # Pull bright linen base gently toward calm warm ivory (~0xB8AE9B).
        weave = 0.55 * surface.noise(c.p, 7.5, seed=31) + 0.45 * surface.noise(c.p, 15.0, seed=47)
        c.color = surface._mix(c.color, warm_ivory, np.full(len(c.p), 0.58))

        # Soft warm shadow in vertical/recessed folds and lower drapery.
        horiz = 1.0 - surface._step(0.45, 0.92, np.abs(c.n[:, 2]))
        h_frac = np.clip((c.p[:, 2] - hem_z) / max(top_z - hem_z, 0.05), 0.0, 1.0)
        drape_t = np.clip(horiz * (0.20 + 0.28 * (1.0 - h_frac) + 0.14 * (1.0 - weave)), 0.0, 0.58)
        c.color = surface._mix(c.color, fold_shadow, drape_t)

        # Deeper warm shadow on undersides & tucked hem crevices.
        under_t = np.clip(surface._step(0.10, 0.85, -c.n[:, 2]) * 0.65, 0.0, 0.68)
        c.color = surface._mix(c.color, deep_pleat, under_t)

    pieces = list(pieces) if isinstance(pieces, (list, tuple)) else [pieces]
    for p in pieces:
        p.effects.append(paint)
    if grime_skirt:
        surface.grime(pieces, from_floor=0.44, under=0.45, amount=0.36, floor=max(0.0, hem_z - 0.04))


def _shade_walnut(pieces):
    """Rich satin walnut wood grain with warm top sheen and dark underside crevices."""
    warm_grain = surface.linear(0x76533A)
    deep_wood = surface.linear(0x2F1E14)

    def paint(c):
        grain = surface.noise(c.p * np.array([2.2, 2.2, 0.8]), 5.2, seed=19)
        up = surface._step(0.20, 0.90, c.n[:, 2])
        c.color = surface._mix(c.color, warm_grain, np.clip(up * (0.18 + 0.24 * grain), 0.0, 0.40))
        shadow = np.clip(surface._step(0.15, 0.85, -c.n[:, 2]) * 0.55 + (1.0 - grain) * 0.14, 0.0, 0.60)
        c.color = surface._mix(c.color, deep_wood, shadow)

    for p in (pieces if isinstance(pieces, (list, tuple)) else [pieces]):
        p.effects.append(paint)


def _shade_stone(pieces, from_floor=0.34, amount=0.46):
    """Warm stone mottling + grounded floor grime without excessive mesh subdivision."""
    warm_top = surface.linear(0xB4AC9B)

    def paint(c):
        m = surface.noise(c.p, 3.8, seed=23)
        up = surface._step(0.30, 0.90, c.n[:, 2])
        c.color = surface._mix(c.color, warm_top, np.clip(up * (0.15 + 0.22 * m), 0.0, 0.34))
        ragged = 0.70 + 0.60 * surface.noise(c.p, 3.2, seed=11)
        low = np.clip(1.0 - c.p[:, 2] / max(from_floor, 1e-6), 0.0, 1.0) ** 1.3
        under = surface._step(0.20, 0.90, -c.n[:, 2])
        a = np.clip(np.maximum(low * ragged, 0.42 * under) * amount, 0.0, 0.82)
        c.color = surface._mix(c.color, surface.DIRT + c.color * 0.12, a)

    for p in (pieces if isinstance(pieces, (list, tuple)) else [pieces]):
        p.effects.append(paint)


def _shade_botanical(pieces, z_low=0.74, z_high=1.02):
    """Sunlit warm-olive botanical tips and deep cool teal-forest shaded undersides,
    matching the Great Tree landmark palette."""
    tip_olive = surface.linear(0x8AB466)
    base_teal = surface.linear(0x1E3A2A)

    def paint(c):
        up = surface._step(0.05, 0.85, c.n[:, 2])
        h = surface._step(z_low, z_high, c.p[:, 2])
        m = surface.noise(c.p, 6.0, seed=41)
        c.color = surface._mix(c.color, tip_olive, np.clip(up * h * (0.36 + 0.30 * m), 0.0, 0.56))
        c.color = surface._mix(c.color, base_teal, np.clip((1.0 - up * 0.55 - h * 0.45) * 0.58, 0.0, 0.60))

    for p in (pieces if isinstance(pieces, (list, tuple)) else [pieces]):
        p.effects.append(paint)


def _shade_brass(pieces):
    """Subtle warm brushed-brass underside depth so turned urns and rails pop."""
    dark_bronze = surface.linear(0x6B4E23)

    def paint(c):
        down = surface._step(0.05, 0.85, -c.n[:, 2])
        c.color = surface._mix(c.color, dark_bronze, np.clip(down * 0.46, 0.0, 0.48))

    for p in (pieces if isinstance(pieces, (list, tuple)) else [pieces]):
        p.effects.append(paint)


# ------------------------------------------------------------------ Shared Micro-Assemblies


def _dye(piece, rgb):
    """Keep the original weave and wear beneath the saturated colour."""
    pigment = surface.linear(rgb)

    def paint(c):
        c.color = surface._mix(c.color, pigment, 0.68 + 0.22 * np.maximum(c.n[:, 2], 0))

    piece.effects.append(paint)


def _posy(kit, at, size, phase):
    """Three cupped, five-lobed flowers with a contrasting folded throat."""
    for i, colour in enumerate((0xE75464, 0xFFAF42, 0xFFE2AB)):
        angle = math.radians(phase + 120 * i)
        x = at[0] + size * 0.75 * math.cos(angle)
        y = at[1] + size * 0.75 * math.sin(angle)
        t = angle + np.arange(10) * math.pi / 5
        lobes = np.arange(10) % 2
        rings = []
        for radius, height, scallop in ((0.24, 0, 0), (1, 0.85, 0.42), (0.32, 0.68, 0)):
            r = size * radius * (1 - scallop * lobes)
            z = at[2] + size * (height + 0.1 * i - scallop * lobes * 0.55)
            rings.append(np.column_stack((x + r * np.cos(t), y + r * np.sin(t), z)))
        bloom = kit.loft(rings, closed_ends=False, smooth=1, finish="linen", wear=0.02)
        _dye(bloom, colour)


def _coupe_glass_shape():
    """Turned champagne coupe glass (Z = 0..0.132 m, max r = 0.044 m): closed manifold solid."""
    profile = [
        (0.0, 0.0),
        (0.032, 0.0),
        (0.032, 0.008),
        (0.009, 0.016),
        (0.0085, 0.074),
        (0.042, 0.102),
        (0.044, 0.132),
        (0.037, 0.132),
        (0.033, 0.106),
        (0.0, 0.088),
    ]
    return shapes.lathe(profile, sides=7, r=0.0)


def _place_coupe_glass(kit, at, liquid_fill=False):
    """Place a champagne coupe glass socketed 4 mm into its supporting surface."""
    x, y, z = at
    g = kit.add(_coupe_glass_shape(), finish="glass", at=(x, y, z - 0.004), wear=0.08)
    out = [g]
    if liquid_fill:
        # Warm dark-amber champagne/cordial liquid disc suspended cleanly inside the coupe bowl.
        liq = shapes.lathe(
            [
                (0.0, 0.090),
                (0.025, 0.098),
                (0.033, 0.114),
                (0.0, 0.114),
            ],
            sides=8,
            r=0.0,
        )
        lp = kit.add(liq, finish="walnut", at=(x, y, z - 0.004), wear=0.0)
        amber = surface.linear(0xFF9A22)
        lp.effects.append(lambda c, col=amber: setattr(c, "color", surface._mix(c.color, col, np.full(len(c.p), 0.72))))
        out.append(lp)
    return out


def _arching_frond(kit, length, width, arch_h, droop, finish="foliage"):
    """6-station curved arching botanical frond loft with crisp midrib V-profile."""
    stations = [
        (0.00, 0.00, width * 0.20, 0.010),
        (length * 0.18, arch_h * 0.56, width * 0.44, 0.014),
        (length * 0.40, arch_h * 0.92, width * 0.54, 0.016),
        (length * 0.64, arch_h * 0.98 - droop * 0.16, width * 0.46, 0.014),
        (length * 0.84, arch_h * 0.72 - droop * 0.56, width * 0.28, 0.010),
        (length * 1.00, arch_h * 0.28 - droop, width * 0.07, 0.006),
    ]
    rings = [
        np.array([
            (x, 0.0, z + th),
            (x, -hw, z + th * 0.40),
            (x, 0.0, z - th),
            (x, hw, z + th * 0.40),
        ])
        for x, z, hw, th in stations
    ]
    return kit.loft(rings, closed_ends=False, smooth=1, finish=finish, wear=0.10)


def _moss_cushion(kit, cx, cy, zb, rx, ry, h, yaw=0.0, seed=1):
    """Low organic lofted `moss` cushion."""
    ang = np.linspace(0.0, 2.0 * math.pi, 10, endpoint=False)
    cyaw, syaw = math.cos(math.radians(yaw)), math.sin(math.radians(yaw))
    rings = []
    for r_fac, z_off in ((0.94, -0.015), (1.0, h * 0.38), (0.72, h * 0.82), (0.28, h)):
        pts = []
        for a in ang:
            w = 1.0 + 0.12 * math.sin(3 * a + seed * 1.5) + 0.06 * math.cos(2 * a - seed)
            lx = rx * r_fac * w * math.cos(a)
            ly = ry * r_fac * w * math.sin(a)
            pts.append((cx + lx * cyaw - ly * syaw, cy + lx * syaw + ly * cyaw, zb + z_off))
        rings.append(np.array(pts))
    return kit.loft(rings, closed_ends=False, smooth=1, finish="moss", wear=0.08)


# ------------------------------------------------------------------ 1. COVER_BANQUET


def _pleated_tablecloth_ring(hx, hy, z, pleat_depth=0.0, corner_pinch=0.0, x_shift=0.0):
    """Closed CCW perimeter ring around a rectangular banquet table with box-pleat recesses
    along both long flanks and crisp tailored inverted corner pleats."""
    # Parametric walk around rectangle: South -> East -> North -> West.
    pts = []
    # South edge (y = -hy, x from -hx to +hx)
    s_xs = np.linspace(-hx + 0.06, hx - 0.06, 7)
    for idx, x in enumerate(s_xs):
        dip = pleat_depth * 0.7 if idx in (2, 4) else 0.0
        pts.append((x + x_shift, -hy + dip, z))
    # SE corner pleat notch
    pts.append((hx + x_shift - 0.015, -hy + 0.015, z))
    pts.append((hx + x_shift - corner_pinch, -hy + corner_pinch, z))
    pts.append((hx + x_shift - 0.015, -hy + 0.06, z))
    # East edge (x = +hx, y from -hy to +hy) with 3 crisp box-pleat indents
    e_ys = np.linspace(-hy + 0.14, hy - 0.14, 15)
    for idx, y in enumerate(e_ys):
        dip = pleat_depth if idx in (2, 3, 7, 11, 12) else 0.0
        pts.append((hx + x_shift - dip, y, z))
    # NE corner pleat notch
    pts.append((hx + x_shift - 0.015, hy - 0.06, z))
    pts.append((hx + x_shift - corner_pinch, hy - corner_pinch, z))
    pts.append((hx + x_shift - 0.015, hy - 0.015, z))
    # North edge (y = +hy, x from +hx to -hx)
    for idx, x in enumerate(s_xs[::-1]):
        dip = pleat_depth * 0.7 if idx in (2, 4) else 0.0
        pts.append((x + x_shift, hy - dip, z))
    # NW corner pleat notch
    pts.append((-hx + x_shift + 0.015, hy - 0.015, z))
    pts.append((-hx + x_shift + corner_pinch, hy - corner_pinch, z))
    pts.append((-hx + x_shift + 0.015, hy - 0.06, z))
    # West edge (x = -hx, y from +hy to -hy)
    for idx, y in enumerate(e_ys[::-1]):
        dip = pleat_depth if idx in (2, 3, 7, 11, 12) else 0.0
        pts.append((-hx + x_shift + dip, y, z))
    # SW corner pleat notch
    pts.append((-hx + x_shift + 0.015, -hy + 0.06, z))
    pts.append((-hx + x_shift + corner_pinch, -hy + corner_pinch, z))
    pts.append((-hx + x_shift + 0.015, -hy + 0.015, z))
    return np.array(pts)


def _tucked_reception_chair(kit, at, turn, walnut_bag, linen_bag, brass_bag):
    """Slim curved-back walnut & upholstered linen reception chair (footprint 0.42 x 0.42 m,
    backrest top Z = 0.86 m) facing local +Y."""
    with kit.placed(at=at, turn=turn):
        # 4 tapered walnut legs socketed -0.015 m into deck, with brass foot ferrules.
        leg_xy = [(-0.175, -0.175), (0.175, -0.175), (0.175, 0.165), (-0.175, 0.165)]
        for lx, ly in leg_xy:
            # Brass sabot ferrule at bottom.
            brass_bag.append(
                kit.lathe(
                    [(0.0, -0.015), (0.017, -0.015), (0.019, 0.065), (0.0, 0.065)],
                    sides=8,
                    r=0.0,
                    finish="brass",
                    at=(lx, ly, 0.0),
                    wear=0.35,
                )
            )
            # Tapered walnut leg shaft up to seat rail.
            walnut_bag.append(
                kit.lathe(
                    [(0.0, 0.055), (0.018, 0.055), (0.023, 0.435), (0.0, 0.435)],
                    sides=8,
                    r=0.0,
                    finish="walnut",
                    at=(lx, ly, 0.0),
                    wear=0.45,
                )
            )

        # Walnut seat frame (0.41 m x 0.39 m, Z = 0.41..0.455 m).
        walnut_bag.append(
            kit.plate(
                rect(0.41, 0.39, 0.035),
                0.045,
                edge=0.007,
                finish="walnut",
                at=(0.0, -0.005, 0.41),
                wear=0.45,
            )
        )
        # Upholstered crowned linen seat cushion (Z = 0.45..0.495 m).
        linen_bag.append(
            kit.casting(
                rect(0.37, 0.35, 0.032),
                0.048,
                draft=7,
                fillet=0.016,
                finish="linen",
                at=(0.0, -0.005, 0.448),
                wear=0.12,
            )
        )

        # Curved-back walnut stiles & arched hoop crest rail (Z = 0.43..0.86 m).
        hoop_path = [
            (-0.175, -0.175, 0.43),
            (-0.185, -0.200, 0.65),
            (-0.175, -0.215, 0.82),
            (-0.090, -0.222, 0.855),
            (0.000, -0.224, 0.860),
            (0.090, -0.222, 0.855),
            (0.175, -0.215, 0.82),
            (0.185, -0.200, 0.65),
            (0.175, -0.175, 0.43),
        ]
        walnut_bag.append(
            kit.sweep(
                rect(0.032, 0.036, 0.008),
                hoop_path,
                bend=0.045,
                finish="walnut",
                wear=0.50,
            )
        )
        # Curved brass lumbar cross-bar behind cushion.
        brass_bag.append(
            kit.sweep(
                round_bar(0.010, n=8),
                [(-0.175, -0.195, 0.56), (0.0, -0.212, 0.56), (0.175, -0.195, 0.56)],
                bend=0.08,
                finish="brass",
                wear=0.35,
            )
        )
        # Padded upholstered linen backrest medallion (Z = 0.58..0.81 m).
        back_pad = shapes.plate(rect(0.28, 0.22, 0.045), 0.038, edge=0.010)
        linen_bag.append(
            kit.add(
                back_pad,
                finish="linen",
                at=(0.0, -0.192, 0.695),
                turn=(95.0, 0.0, 0.0),
                wear=0.10,
            )
        )


def _hurricane_candle_lamp(kit, at, brass_bag):
    """Warm brass & glass reception hurricane candle-lamp (height 0.165 m, base at z)."""
    x, y, z = at
    with kit.placed(at=(x, y, z - 0.004)):
        # Turned brass candlestick plinth & gallery cup (Z = 0..0.056 m, clean non-overlapping wall).
        brass_bag.append(
            kit.lathe(
                [
                    (0.0, 0.0),
                    (0.062, 0.0),
                    (0.062, 0.014),
                    (0.044, 0.024),
                    (0.042, 0.036),
                    (0.058, 0.044),
                    (0.058, 0.056),
                    (0.048, 0.056),
                    (0.048, 0.046),
                    (0.0, 0.046),
                ],
                sides=8,
                r=0.0,
                finish="brass",
                wear=0.35,
            )
        )
        # Ivory pillar wax candle inside (Z = 0.042..0.118 m).
        kit.lathe(
            [
                (0.0, 0.042),
                (0.024, 0.042),
                (0.024, 0.114),
                (0.018, 0.118),
                (0.0, 0.116),
            ],
            sides=7,
            r=0.0,
            finish="ceramic",
            wear=0.05,
        )
        # Subtle glowing candle flame bead inside glass chimney (Z = 0.115..0.140 m).
        kit.lathe(
            [
                (0.0, 0.115),
                (0.009, 0.123),
                (0.007, 0.135),
                (0.0, 0.141),
            ],
            sides=8,
            r=0.0,
            finish="cove",
            wear=0.0,
        )
        # Turned glass hurricane chimney (Z = 0.048..0.162 m).
        kit.lathe(
            [
                (0.047, 0.048),
                (0.054, 0.048),
                (0.058, 0.095),
                (0.048, 0.162),
                (0.042, 0.162),
                (0.051, 0.095),
                (0.047, 0.054),
            ],
            sides=8,
            r=0.0,
            finish="glass",
            wear=0.05,
        )
        # Delicate brass upper collar lip ring (Z = 0.155..0.164 m).
        brass_bag.append(
            kit.lathe(
                [
                    (0.044, 0.155),
                    (0.051, 0.155),
                    (0.051, 0.164),
                    (0.044, 0.164),
                ],
                sides=8,
                r=0.0,
                finish="brass",
                wear=0.25,
            )
        )


def _banquet_floral_compote(kit, at, brass_bag, foliage_bag):
    """Low lush floral/fern garnish arrangement in a footed ceramic & brass compote bowl."""
    x, y, z = at
    with kit.placed(at=(x, y, z - 0.004)):
        # Footed ceramic compote dish with brass foot ring.
        brass_bag.append(
            kit.lathe(
                [(0.0, 0.0), (0.058, 0.0), (0.058, 0.012), (0.036, 0.022), (0.0, 0.022)],
                sides=8,
                r=0.0,
                finish="brass",
                wear=0.35,
            )
        )
        kit.lathe(
            [
                (0.0, 0.018),
                (0.038, 0.018),
                (0.098, 0.040),
                (0.106, 0.062),
                (0.094, 0.062),
                (0.082, 0.044),
                (0.0, 0.038),
            ],
            sides=10,
            r=0.0,
            finish="ceramic",
            wear=0.10,
        )
        foliage_bag.append(_moss_cushion(kit, 0.0, 0.0, 0.042, 0.085, 0.085, 0.038, seed=7))
        # 6 low arching fern/botanical garnish fronds radiating cleanly (max local Z ~0.135 m).
        for i in range(6):
            ang = i * 60.0 + 18.0
            outer = i % 2 == 0
            with kit.placed(at=(0.0, 0.0, 0.060), turn=ang):
                foliage_bag.append(
                    _arching_frond(
                        kit,
                        length=0.175 if outer else 0.135,
                        width=0.058 if outer else 0.048,
                        arch_h=0.072 if outer else 0.084,
                        droop=0.055 if outer else 0.025,
                        finish="foliage",
                    )
                )
        _posy(kit, (0, 0, 0.074), 0.079, 35)


def _banquet_place_setting(kit, x, y, z, side_sign, linen_bag, brass_bag):
    """Untouched reception place setting: brass charger, ceramic dinner plate, folded linen
    pyramid napkin, glass coupe glass, and steel cutlery. `side_sign`: -1 West, +1 East."""
    # Facing direction toward table center (+X for West guests, -X for East guests).
    yaw = -90.0 if side_sign < 0 else 90.0
    with kit.placed(at=(x, y, z - 0.003), turn=yaw):
        # Jewel-coloured folded cloth beneath each ivory setting.
        _dye(kit.plate(rect(0.42, 0.33, 0.025), 0.014, edge=0.0,
                       finish="linen", at=(0, 0, -0.010)), 0x14736D)
        # Brass charger plate (r = 0.132 m).
        brass_bag.append(
            kit.lathe(
                [
                    (0.0, 0.0),
                    (0.118, 0.0),
                    (0.132, 0.014),
                    (0.122, 0.016),
                    (0.098, 0.009),
                    (0.0, 0.009),
                ],
                sides=10,
                r=0.0,
                finish="brass",
                wear=0.25,
            )
        )
        # Ceramic dinner plate (r = 0.105 m).
        kit.lathe(
            [
                (0.0, 0.007),
                (0.084, 0.007),
                (0.105, 0.024),
                (0.096, 0.026),
                (0.074, 0.014),
                (0.0, 0.014),
            ],
            sides=10,
            r=0.0,
            finish="ceramic",
            wear=0.08,
        )
        # Folded linen pyramid/mitre napkin standing cleanly on plate (Z = 0.012..0.096 m).
        napkin_rings = [
            np.array([(-0.044, -0.030, 0.012), (0.044, -0.030, 0.012), (0.038, 0.030, 0.012), (-0.038, 0.030, 0.012)]),
            np.array([(-0.034, -0.022, 0.048), (0.034, -0.022, 0.048), (0.028, 0.022, 0.048), (-0.028, 0.022, 0.048)]),
            np.array([(-0.012, -0.009, 0.094), (0.012, -0.009, 0.094), (0.010, 0.009, 0.094), (-0.010, 0.009, 0.094)]),
        ]
        linen_bag.append(kit.loft(napkin_rings, closed_ends=False, smooth=1, finish="linen", wear=0.05))

        # Champagne coupe glass at upper-right of setting (clear of charger & knife).
        _place_coupe_glass(kit, (0.145, 0.135, 0.003))

        # Crisp steel cutlery bars flanking the charger (fork left, knife right).
        kit.plate(rect(0.022, 0.165, 0.005), 0.010, edge=0.002, finish="steel", at=(-0.158, 0.0, 0.0), wear=0.25)
        kit.plate(rect(0.020, 0.175, 0.005), 0.010, edge=0.002, finish="steel", at=(0.158, 0.005, 0.0), wear=0.25)


def _build_banquet_table(kit):
    """1. COVER_BANQUET: Set Arrival Reception Banquet Table + 4 tucked chairs (`cover[0]`)."""
    x0, x1, ys, yn = COVER_BANQUET
    cx, cy = (x0 + x1) / 2.0, (ys + yn) / 2.0
    table_x = 0.09  # slight east shift leaves west/promenade alcove for tucked chairs

    walnut_bag, linen_bag, brass_bag, foliage_bag = [], [], [], []
    with kit.collect() as all_pieces:
        with kit.placed(at=(cx, cy, 0.0)):
            # --- Sculpted walnut reception trestle bases visible below Z = 0.16 m cloth hem ---
            for ty in (-0.82, 0.82):
                # Moulded sled foot (0.86 m x 0.13 m, socketed -0.015 m into deck).
                walnut_bag.append(
                    kit.casting(
                        rect(0.84, 0.13, 0.024),
                        0.105,
                        draft=5,
                        fillet=0.018,
                        finish="walnut",
                        at=(table_x, ty, -0.015),
                        wear=0.55,
                    )
                )
                # Brass foot end-caps peeking clearly from beneath the linen hem.
                for sx in (-0.41, 0.41):
                    brass_bag.append(
                        kit.plate(
                            rect(0.06, 0.14, 0.014),
                            0.055,
                            edge=0.006,
                            finish="brass",
                            at=(table_x + sx, ty, -0.015),
                            wear=0.40,
                        )
                    )
                # Twin fluted walnut trestle columns rising inside the cloth skirt.
                for sx in (-0.24, 0.24):
                    walnut_bag.append(
                        kit.lathe(
                            [(0.0, 0.08), (0.062, 0.08), (0.048, 0.16), (0.044, 0.28), (0.0, 0.28)],
                            sides=7,
                            r=0.003,
                            finish="walnut",
                            at=(table_x + sx, ty, 0.0),
                            wear=0.45,
                        )
                    )
            # Lower horizontal walnut stretcher & brass center collar visible beneath skirt.
            walnut_bag.append(
                kit.sweep(
                    rect(0.085, 0.065, 0.010),
                    [(table_x, -0.82, 0.125), (table_x, 0.82, 0.125)],
                    finish="walnut",
                    wear=0.45,
                )
            )
            brass_bag.append(
                kit.plate(
                    rect(0.11, 0.16, 0.014),
                    0.082,
                    edge=0.008,
                    finish="brass",
                    at=(table_x, 0.0, 0.085),
                    wear=0.35,
                )
            )

            # --- Tailored box-pleated linen tablecloth (top Z = 0.78 m, hem Z = 0.16 m) ---
            hx, hy = 0.54, 1.24
            cloth_rings = [
                _pleated_tablecloth_ring(hx + 0.018, hy + 0.018, 0.160, pleat_depth=0.032, corner_pinch=0.070, x_shift=table_x),
                _pleated_tablecloth_ring(hx + 0.012, hy + 0.012, 0.340, pleat_depth=0.026, corner_pinch=0.056, x_shift=table_x),
                _pleated_tablecloth_ring(hx + 0.006, hy + 0.006, 0.560, pleat_depth=0.018, corner_pinch=0.042, x_shift=table_x),
                _pleated_tablecloth_ring(hx, hy, 0.742, pleat_depth=0.008, corner_pinch=0.024, x_shift=table_x),
                _pleated_tablecloth_ring(hx - 0.018, hy - 0.018, 0.774, pleat_depth=0.0, corner_pinch=0.018, x_shift=table_x),
                _pleated_tablecloth_ring(hx - 0.038, hy - 0.038, 0.780, pleat_depth=0.0, corner_pinch=0.018, x_shift=table_x),
            ]
            tablecloth = kit.loft(cloth_rings, closed_ends=False, smooth=1, finish="linen", wear=0.06)
            linen_bag.append(tablecloth)

            # Woven brass hem trim band hugging every box-pleat & corner pleat (Z = 0.178..0.210 m).
            hem_rings = [
                _pleated_tablecloth_ring(hx + 0.023, hy + 0.023, 0.176, pleat_depth=0.031, corner_pinch=0.068, x_shift=table_x),
                _pleated_tablecloth_ring(hx + 0.024, hy + 0.024, 0.193, pleat_depth=0.031, corner_pinch=0.067, x_shift=table_x),
                _pleated_tablecloth_ring(hx + 0.022, hy + 0.022, 0.210, pleat_depth=0.030, corner_pinch=0.065, x_shift=table_x),
            ]
            brass_bag.append(kit.loft(hem_rings, closed_ends=False, smooth=1, finish="brass", wear=0.30))

            # --- Full-length central walnut & brass botanical table runner tray (Z = 0.775..0.83 m) ---
            walnut_bag.append(
                kit.plate(
                    rect(0.28, 2.02, 0.028),
                    0.036,
                    edge=0.006,
                    finish="walnut",
                    at=(table_x, 0.0, 0.775),
                    wear=0.40,
                )
            )
            # Brass runner gallery border rim (Z = 0.798..0.828 m).
            brass_bag.append(
                kit.plate(
                    rect(0.30, 2.04, 0.032),
                    0.030,
                    holes=[rect(0.24, 1.98, 0.018)],
                    edge=0.005,
                    finish="brass",
                    at=(table_x, 0.0, 0.798),
                    wear=0.30,
                )
            )
            # Recessed dark moss garnish runner bed inside tray.
            foliage_bag.append(
                kit.plate(
                    rect(0.21, 1.92, 0.018),
                    0.016,
                    edge=0.004,
                    finish="moss",
                    at=(table_x, 0.0, 0.804),
                    wear=0.05,
                )
            )

            # 3 low lush floral/fern garnish arrangements + 2 warm hurricane candle-lamps.
            for fy in (-0.78, 0.0, 0.78):
                _banquet_floral_compote(kit, (table_x, fy, 0.816), brass_bag, foliage_bag)
            for cy_lamp in (-0.39, 0.39):
                _hurricane_candle_lamp(kit, (table_x, cy_lamp, 0.816), brass_bag)

            # --- 6 untouched symmetrical place settings (3 West, 3 East) ---
            for py in (-0.78, 0.0, 0.78):
                _banquet_place_setting(kit, table_x - 0.34, py, 0.785, -1, linen_bag, brass_bag)
                _banquet_place_setting(kit, table_x + 0.34, py, 0.785, +1, linen_bag, brass_bag)

            # --- 4 slim curved-back walnut & linen chairs tucked 100% INSIDE COVER_BANQUET ---
            # 2 West/promenade chairs facing East (+X, turn=-90), tucked under west overhang.
            for chair_y in (-0.54, 0.54):
                _tucked_reception_chair(kit, (-0.555, chair_y, 0.0), -90.0, walnut_bag, linen_bag, brass_bag)
            # 1 South-end head chair facing North (+Y, turn=0).
            _tucked_reception_chair(kit, (table_x, -1.340, 0.0), 0.0, walnut_bag, linen_bag, brass_bag)
            # 1 North-end head chair facing South (-Y, turn=180).
            _tucked_reception_chair(kit, (table_x, 1.340, 0.0), 180.0, walnut_bag, linen_bag, brass_bag)

    _shade_walnut(walnut_bag)
    _shade_linen(linen_bag, hem_z=0.16, top_z=0.78, grime_skirt=True)
    _shade_brass(brass_bag)
    _shade_botanical(foliage_bag, z_low=0.80, z_high=0.96)
    _assert_footprint("COVER_BANQUET", all_pieces, COVER_BANQUET, margin=0.025, max_z=0.985)


# ------------------------------------------------------------------ 2. COVER_SERVICE_CART


def _swivel_caster(kit, at, yaw, brass_bag):
    """Swivel steel caster fork with rubber tire (socketed -0.015 m into deck, top Z = 0.21 m)."""
    with kit.placed(at=at, turn=yaw):
        # Rubber tire rotated onto X axle (center at Z = 0.060 m, radius 0.075 m -> bottom -0.015 m).
        tire = shapes.lathe(
            [
                (0.0, -0.022),
                (0.066, -0.022),
                (0.075, -0.014),
                (0.075, 0.014),
                (0.066, 0.022),
                (0.0, 0.022),
            ],
            sides=10,
            r=0.0,
        )
        kit.add(tire, finish="rubber", at=(0.0, -0.018, 0.060), turn=(0.0, 90.0, 0.0), wear=0.35)
        # Steel hub & axle cap.
        hub = shapes.lathe([(0.0, -0.032), (0.028, -0.032), (0.028, 0.032), (0.0, 0.032)], sides=7, r=0.002)
        kit.add(hub, finish="steel", at=(0.0, -0.018, 0.060), turn=(0.0, 90.0, 0.0), wear=0.50)
        # Steel U-fork legs embracing tire & rising to swivel plate.
        for sx in (-0.034, 0.034):
            kit.sweep(
                rect(0.012, 0.030, 0.003),
                [(sx, -0.018, 0.060), (sx, 0.0, 0.148)],
                finish="steel",
                wear=0.50,
            )
        kit.plate(rect(0.088, 0.066, 0.012), 0.022, edge=0.004, finish="steel", at=(0.0, -0.006, 0.140), wear=0.45)
        # Brass swivel bearing collar meeting trolley leg.
        brass_bag.append(
            kit.lathe(
                [(0.0, 0.158), (0.036, 0.158), (0.036, 0.180), (0.028, 0.212), (0.0, 0.212)],
                sides=7,
                r=0.0,
                finish="brass",
                wear=0.40,
            )
        )


def _beverage_carafe(kit, at, full, brass_bag):
    """Glass & brass reception beverage carafe with inner dark-amber liquid core.
    `full=True` fills to shoulder; `full=False` is half-poured with stopper resting beside it."""
    x, y, z = at
    with kit.placed(at=(x, y, z - 0.004)):
        # Turned glass decanter body (Z = 0..0.168 m, max r = 0.066 m).
        kit.lathe(
            [
                (0.0, 0.0),
                (0.056, 0.0),
                (0.066, 0.038),
                (0.058, 0.096),
                (0.028, 0.132),
                (0.032, 0.164),
                (0.026, 0.166),
                (0.022, 0.132),
                (0.048, 0.092),
                (0.054, 0.036),
                (0.0, 0.012),
            ],
            sides=10,
            r=0.0,
            finish="glass",
            wear=0.05,
        )
        # Inner dark-amber liquid core (inset cleanly >= 9 mm inside glass wall).
        if full:
            liq_profile = [(0.0, 0.016), (0.045, 0.022), (0.050, 0.052), (0.043, 0.098), (0.032, 0.114), (0.0, 0.114)]
        else:
            liq_profile = [(0.0, 0.016), (0.045, 0.022), (0.049, 0.054), (0.0, 0.054)]
        lp = kit.lathe(liq_profile, sides=8, r=0.0, finish="walnut", wear=0.0)
        amber = surface.linear(0xE47119)
        lp.effects.append(lambda c, col=amber: setattr(c, "color", surface._mix(c.color, col, np.full(len(c.p), 0.78))))

        # Brushed brass neck collar + slender pouring handle.
        brass_bag.append(
            kit.lathe(
                [(0.027, 0.124), (0.035, 0.124), (0.036, 0.146), (0.028, 0.146)],
                sides=8,
                r=0.0,
                finish="brass",
                wear=0.30,
            )
        )
        brass_bag.append(
            kit.sweep(
                round_bar(0.006, n=6),
                [(-0.031, 0.0, 0.138), (-0.072, 0.0, 0.124), (-0.078, 0.0, 0.072), (-0.058, 0.0, 0.042)],
                bend=0.022,
                finish="brass",
                wear=0.35,
            )
        )

        # Brass stopper: seated in full carafe, or set down beside half-poured carafe!
        stopper = shapes.lathe(
            [(0.0, 0.0), (0.018, 0.0), (0.024, 0.014), (0.012, 0.020), (0.016, 0.032), (0.0, 0.036)],
            sides=7,
            r=0.0,
        )
        if full:
            brass_bag.append(kit.add(stopper, finish="brass", at=(0.0, 0.0, 0.156), wear=0.30))
        else:
            brass_bag.append(kit.add(stopper, finish="brass", at=(-0.095, -0.055, 0.016), turn=(78.0, 0.0, 32.0), wear=0.35))


def _build_service_cart_and_programme_table(kit):
    """2. COVER_SERVICE_CART: Wheeled Catering Trolley (west half) + Arrival Programme Table
    with abandoned checklist clipboard crew trace (east half) (`cover[1]`)."""
    walnut_bag, linen_bag, brass_bag = [], [], []
    with kit.collect() as all_pieces:
        # ---------------------------------------------------------------
        # WEST HALF: 3-Tier Wheeled Hotel Catering Trolley (X = 24.62..26.38)
        # ---------------------------------------------------------------
        cart_cx, cart_cy = 25.54, -11.16
        with kit.placed(at=(cart_cx, cart_cy, 0.0)):
            # 4 swivel steel caster forks with rubber wheels.
            caster_specs = [
                (-0.62, -0.40, 14.0),
                (0.62, -0.40, -10.0),
                (0.62, 0.40, 18.0),
                (-0.62, 0.40, -6.0),
            ]
            for lx, ly, cyaw in caster_specs:
                _swivel_caster(kit, (lx, ly, 0.0), cyaw, brass_bag)

            # 4 tubular brass corner uprights (Z = 0.20..0.90 m) with turned ball finials.
            for lx, ly, _ in caster_specs:
                brass_bag.append(
                    kit.sweep(
                        round_bar(0.020, n=10),
                        [(lx, ly, 0.195), (lx, ly, 0.895)],
                        finish="brass",
                        wear=0.38,
                    )
                )
                brass_bag.append(
                    kit.lathe(
                        [(0.0, 0.89), (0.026, 0.905), (0.026, 0.922), (0.014, 0.936), (0.0, 0.938)],
                        sides=7,
                        r=0.0,
                        finish="brass",
                        at=(lx, ly, 0.0),
                        wear=0.30,
                    )
                )

            # 3 walnut service tiers (1.42 m x 0.96 m, Z = 0.21, 0.51, 0.78 m -> top at 0.822 m).
            tier_zs = (0.21, 0.51, 0.78)
            for idx, tz in enumerate(tier_zs):
                # Brass perimeter trim molding under each shelf.
                brass_bag.append(
                    kit.plate(
                        rect(1.44, 0.98, 0.048),
                        0.024,
                        edge=0.005,
                        finish="brass",
                        at=(0.0, 0.0, tz),
                        wear=0.35,
                    )
                )
                # Walnut shelf slab (top tier gets a recessed service tray well).
                recesses = [(rect(1.30, 0.84, 0.032), 0.012, 0.008)] if idx == 2 else ()
                walnut_bag.append(
                    kit.plate(
                        rect(1.40, 0.94, 0.044),
                        0.036,
                        edge=0.006,
                        recesses=recesses,
                        finish="walnut",
                        at=(0.0, 0.0, tz + 0.008),
                        wear=0.42,
                    )
                )

            # Gallery guard rails around top shelf (Z = 0.885 m) and middle shelf (Z = 0.595 m).
            for gz, z_post0 in ((0.885, 0.815), (0.595, 0.545)):
                rail_pts = [
                    (-0.62, -0.40, gz),
                    (0.62, -0.40, gz),
                    (0.62, 0.40, gz),
                    (-0.62, 0.40, gz),
                    (-0.62, -0.40, gz),
                ]
                brass_bag.append(
                    kit.sweep(round_bar(0.011, n=8), rail_pts, bend=0.035, closed=True, finish="brass", wear=0.35)
                )
                # Intermediate gallery stanchions along long North & South sides.
                for sx in (-0.21, 0.21):
                    for sy in (-0.40, 0.40):
                        brass_bag.append(
                            kit.sweep(
                                round_bar(0.009, n=8),
                                [(sx, sy, z_post0), (sx, sy, gz)],
                                finish="brass",
                                wear=0.30,
                            )
                        )

            # Curved brass push-handle on the West end (X_local = -0.62..-0.86, Z <= 0.935 m).
            push_path = [
                (-0.62, -0.36, 0.805),
                (-0.83, -0.36, 0.885),
                (-0.85, -0.32, 0.922),
                (-0.85, 0.32, 0.922),
                (-0.83, 0.36, 0.885),
                (-0.62, 0.36, 0.805),
            ]
            brass_bag.append(
                kit.sweep(round_bar(0.015, n=10), push_path, bend=0.04, finish="brass", wear=0.45)
            )
            # Turned walnut center grip sleeve on push handle.
            walnut_bag.append(
                kit.sweep(
                    round_bar(0.022, n=10),
                    [(-0.85, -0.22, 0.922), (-0.85, 0.22, 0.922)],
                    finish="walnut",
                    wear=0.60,
                )
            )

            # --- Bottom shelf (Z = 0.254 m): 2 slatted walnut glass-rack crates + folded linen bundle ---
            for kx in (-0.36, 0.16):
                walnut_bag.append(
                    kit.plate(
                        rect(0.44, 0.62, 0.024),
                        0.165,
                        recesses=[(rect(0.36, 0.54, 0.016), 0.125, 0.008)],
                        edge=0.006,
                        finish="walnut",
                        at=(kx, 0.0, 0.250),
                        wear=0.50,
                    )
                )
                brass_bag.append(
                    kit.plate(
                        rect(0.455, 0.635, 0.026),
                        0.022,
                        holes=[rect(0.38, 0.56, 0.018)],
                        edge=0.004,
                        finish="brass",
                        at=(kx, 0.0, 0.385),
                        wear=0.35,
                    )
                )
            # Spare folded linen cloth bundle on bottom right.
            for bi in range(3):
                linen_bag.append(
                    kit.casting(
                        rect(0.26, 0.54, 0.028),
                        0.044,
                        draft=6,
                        fillet=0.014,
                        finish="linen",
                        at=(0.51, 0.0, 0.250 + bi * 0.039),
                        wear=0.08,
                    )
                )

            # --- Middle shelf (Z = 0.554 m): stacked spare ceramic plates & folded linen napkins ---
            plate_shape = shapes.lathe(
                [(0.0, 0.0), (0.086, 0.0), (0.106, 0.019), (0.096, 0.021), (0.076, 0.010), (0.0, 0.010)],
                sides=8,
                r=0.0,
            )
            for sx, sy in ((-0.44, -0.14), (-0.44, 0.16), (-0.18, 0.02)):
                for k in range(5):
                    kit.add(plate_shape, finish="ceramic", at=(sx, sy, 0.550 + k * 0.021), wear=0.06)

            # 2 tidy stacks of folded linen napkins on middle shelf.
            for nx, ny in ((0.16, -0.15), (0.16, 0.15)):
                for k in range(4):
                    linen_bag.append(
                        kit.plate(
                            rect(0.22, 0.22, 0.018),
                            0.024,
                            edge=0.006,
                            finish="linen",
                            at=(nx, ny, 0.550 + k * 0.022),
                            turn=(k * 3.0 - 4.0),
                            wear=0.05,
                        )
                    )
            # Brushed steel rectangular service platter standing neatly on right of middle shelf.
            kit.plate(
                rect(0.28, 0.52, 0.024),
                0.022,
                recesses=[(rect(0.22, 0.46, 0.016), 0.010, 0.006)],
                edge=0.004,
                finish="steel",
                at=(0.46, 0.0, 0.550),
                wear=0.35,
            )

            # --- Top service tray (well floor Z = 0.812 m): ice bucket, rows of coupes, 2 carafes ---
            tray_z = 0.812
            # Brushed steel & brass champagne ice bucket (NW quadrant, Z = 0.808..0.972 m).
            kit.lathe(
                [
                    (0.0, 0.0),
                    (0.086, 0.0),
                    (0.112, 0.158),
                    (0.102, 0.162),
                    (0.080, 0.024),
                    (0.0, 0.020),
                ],
                sides=12,
                r=0.0,
                finish="steel",
                at=(-0.44, 0.16, tray_z - 0.004),
                wear=0.30,
            )
            for bz, br in ((0.035, 0.095), (0.132, 0.111)):
                brass_bag.append(
                    kit.lathe(
                        [(br - 0.006, bz), (br + 0.005, bz), (br + 0.005, bz + 0.014), (br - 0.006, bz + 0.014)],
                        sides=12,
                        r=0.0,
                        finish="brass",
                        at=(-0.44, 0.16, tray_z - 0.004),
                        wear=0.30,
                    )
                )
            # Side ring handles on ice bucket.
            for sy in (-0.110, 0.110):
                brass_bag.append(
                    kit.lathe(
                        [(0.012, -0.006), (0.022, -0.006), (0.022, 0.006), (0.012, 0.006)],
                        sides=7,
                        r=0.0,
                        finish="brass",
                        at=(-0.44, 0.16 + sy, tray_z + 0.112),
                        turn=(90.0, 0.0, 0.0),
                        wear=0.30,
                    )
                )
            # Frosted ice bed + chilled champagne bottle neck poking cleanly out of bucket (max Z <= 0.995 m).
            kit.lathe(
                [(0.0, 0.095), (0.088, 0.095), (0.094, 0.140), (0.056, 0.156), (0.0, 0.158)],
                sides=8,
                r=0.004,
                finish="glass",
                at=(-0.44, 0.16, tray_z - 0.004),
                wear=0.0,
            )
            bottle = shapes.lathe(
                [(0.0, 0.0), (0.036, 0.0), (0.036, 0.075), (0.017, 0.120), (0.016, 0.165), (0.020, 0.174), (0.0, 0.174)],
                sides=8,
                r=0.0,
            )
            kit.add(bottle, finish="moss", at=(-0.44, 0.16, tray_z + 0.018), turn=(14.0, -16.0, 0.0), wear=0.08)
            brass_bag.append(
                kit.lathe(
                    [(0.0, 0.128), (0.018, 0.128), (0.018, 0.176), (0.0, 0.176)],
                    sides=8,
                    r=0.0,
                    finish="brass",
                    at=(-0.44, 0.16, tray_z + 0.018),
                    turn=(14.0, -16.0, 0.0),
                    wear=0.25,
                )
            )

            # 2 neat rows x 4 untouched glass coupe glasses on the north-east half of the top deck.
            for row_i, gy in enumerate((0.06, 0.24)):
                for col_i in range(4):
                    gx = -0.10 + col_i * 0.165
                    _place_coupe_glass(kit, (gx, gy, tray_z))

            # Two glass-and-brass beverage carafes along south front: one full, one half-poured + half-filled coupe!
            _beverage_carafe(kit, (-0.34, -0.19, tray_z), full=True, brass_bag=brass_bag)
            _beverage_carafe(kit, (-0.02, -0.20, tray_z), full=False, brass_bag=brass_bag)
            # A single skewed service cloth under the interrupted pour.
            _dye(kit.plate(rect(0.35, 0.235, 0.012), 0.014, edge=0.0, finish="linen",
                           at=(0.24, -0.20, tray_z - 0.005), turn=-12), 0xE7B159)
            _place_coupe_glass(kit, (0.20, -0.21, tray_z + 0.014), liquid_fill=True)
            # Small circular brass tray coaster under the half-filled coupe.
            brass_bag.append(
                kit.lathe(
                    [(0.0, 0.0), (0.082, 0.0), (0.082, 0.008), (0.0, 0.008)],
                    sides=10,
                    r=0.0,
                    finish="brass",
                    at=(0.20, -0.21, tray_z + 0.006),
                    wear=0.25,
                )
            )

        # ---------------------------------------------------------------
        # EAST HALF: Matching Arrival Programme Credenza Table (X = 26.44..28.18)
        # ---------------------------------------------------------------
        tbl_cx, tbl_cy = 27.32, -11.16
        with kit.placed(at=(tbl_cx, tbl_cy, 0.0)):
            # 4 tapered walnut legs (Z = -0.015..0.75 m) with brass sabots.
            for lx in (-0.72, 0.72):
                for ly in (-0.44, 0.44):
                    brass_bag.append(
                        kit.plate(
                            rect(0.064, 0.064, 0.010),
                            0.080,
                            edge=0.005,
                            finish="brass",
                            at=(lx, ly, -0.015),
                            wear=0.38,
                        )
                    )
                    walnut_bag.append(
                        kit.plate(
                            rect(0.058, 0.058, 0.009),
                            0.695,
                            edge=0.005,
                            finish="walnut",
                            at=(lx, ly, 0.060),
                            wear=0.45,
                        )
                    )

            # Lower walnut shelf (Z = 0.16..0.20 m).
            walnut_bag.append(
                kit.plate(
                    rect(1.48, 0.90, 0.024),
                    0.042,
                    edge=0.006,
                    finish="walnut",
                    at=(0.0, 0.0, 0.16),
                    wear=0.45,
                )
            )

            # Recessed apron carcass (Z = 0.61..0.75 m) with 2 south-facing drawers & brass bar pulls.
            walnut_bag.append(
                kit.plate(
                    rect(1.48, 0.92, 0.020),
                    0.140,
                    edge=0.006,
                    finish="walnut",
                    at=(0.0, 0.0, 0.61),
                    wear=0.42,
                )
            )
            for dx in (-0.34, 0.34):
                walnut_bag.append(
                    kit.plate(
                        rect(0.60, 0.028, 0.006),
                        0.105,
                        edge=0.004,
                        finish="walnut",
                        at=(dx, -0.465, 0.625),
                        wear=0.45,
                    )
                )
                brass_bag.append(
                    kit.sweep(
                        round_bar(0.008, n=5),
                        [(dx - 0.10, -0.472, 0.678), (dx - 0.10, -0.502, 0.678), (dx + 0.10, -0.502, 0.678), (dx + 0.10, -0.472, 0.678)],
                        bend=0.012,
                        finish="brass",
                        wear=0.45,
                    )
                )

            # Chamfered walnut tabletop (1.64 m x 1.06 m, Z = 0.742..0.780 m).
            walnut_bag.append(
                kit.plate(
                    rect(1.64, 1.06, 0.032),
                    0.040,
                    edge=0.007,
                    finish="walnut",
                    at=(0.0, 0.0, 0.740),
                    wear=0.45,
                )
            )

            # Draped linen table runner spanning crosswise (width 0.56 m) with south & north overhang.
            linen_bag.append(
                kit.plate(
                    rect(0.56, 1.09, 0.016),
                    0.014,
                    edge=0.004,
                    finish="linen",
                    at=(0.24, 0.0, 0.774),
                    wear=0.05,
                )
            )
            for sy in (-0.542, 0.542):
                # Overhanging runner flap on south & north sides (Z = 0.44..0.78 m) + brass hem bar.
                linen_bag.append(
                    kit.plate(
                        rect(0.56, 0.022, 0.006),
                        0.340,
                        edge=0.005,
                        finish="linen",
                        at=(0.24, sy, 0.442),
                        wear=0.05,
                    )
                )
                brass_bag.append(
                    kit.plate(
                        rect(0.57, 0.028, 0.006),
                        0.020,
                        edge=0.003,
                        finish="brass",
                        at=(0.24, sy, 0.460),
                        wear=0.30,
                    )
                )

            # --- 3 neat tied stacks of linen arrival programme booklets + machined brass paper-bar ---
            stack_xs = (0.04, 0.30, 0.56)
            for si, sx in enumerate(stack_xs):
                sy = 0.04 + (0.03 if si == 1 else -0.02)
                # 4 slightly staggered booklet layers per stack (total height ~0.076 m).
                for layer in range(4):
                    linen_bag.append(
                        kit.plate(
                            rect(0.21, 0.28, 0.008),
                            0.020,
                            edge=0.003,
                            finish="linen",
                            at=(sx, sy, 0.784 + layer * 0.019),
                            turn=((layer - 1.5) * 1.4),
                            wear=0.04,
                        )
                    )
                # Crisp brass ribbon tie wrapping the stack waist.
                brass_bag.append(
                    kit.plate(
                        rect(0.222, 0.032, 0.004),
                        0.082,
                        edge=0.003,
                        finish="brass",
                        at=(sx, sy, 0.783),
                        wear=0.30,
                    )
                )
            # Machined brass paper-bar weighting down the middle & east programme stacks (clear of ribbons).
            brass_bag.append(
                kit.plate(
                    rect(0.46, 0.046, 0.008),
                    0.026,
                    edge=0.005,
                    finish="brass",
                    at=(0.42, 0.06, 0.865),
                    turn=-5.0,
                    wear=0.45,
                )
            )
            brass_bag.append(
                kit.lathe(
                    [(0.0, 0.0), (0.014, 0.0), (0.014, 0.014), (0.020, 0.022), (0.014, 0.032), (0.0, 0.034)],
                    sides=7,
                    r=0.0,
                    finish="brass",
                    at=(0.42, 0.06, 0.888),
                    wear=0.40,
                )
            )

            # --- THE SINGLE CREW TRACE: Abandoned Catering Checklist Clipboard (left mid-setup) ---
            with kit.placed(at=(-0.44, -0.16, 0.780), turn=-22.0):
                # Walnut clipboard board (0.26 m x 0.36 m x 0.014 m, zero text!).
                walnut_bag.append(
                    kit.plate(
                        rect(0.26, 0.36, 0.014),
                        0.015,
                        edge=0.003,
                        finish="walnut",
                        at=(0.0, 0.0, -0.002),
                        wear=0.55,
                    )
                )
                # Crisp linen checklist sheet (0.215 m x 0.305 m, slightly skewed -2 deg).
                linen_bag.append(
                    kit.plate(
                        rect(0.215, 0.305, 0.004),
                        0.008,
                        edge=0.002,
                        finish="linen",
                        at=(0.0, -0.012, 0.010),
                        turn=-2.0,
                        wear=0.02,
                    )
                )
                # Machined brass spring clip at top of clipboard.
                brass_bag.append(
                    kit.plate(
                        rect(0.115, 0.042, 0.006),
                        0.016,
                        edge=0.003,
                        finish="brass",
                        at=(0.0, 0.145, 0.012),
                        wear=0.45,
                    )
                )
                brass_bag.append(
                    kit.sweep(
                        round_bar(0.008, n=5),
                        [(-0.044, 0.130, 0.028), (0.044, 0.130, 0.028)],
                        finish="brass",
                        wear=0.40,
                    )
                )
                # Slender dark & brass pen resting diagonally across the checklist sheet!
                pen_body = shapes.lathe(
                    [
                        (0.0, -0.095),
                        (0.004, -0.088),
                        (0.0085, -0.055),
                        (0.009, 0.068),
                        (0.007, 0.090),
                        (0.0, 0.094),
                    ],
                    sides=8,
                    r=0.001,
                )
                kit.add(pen_body, finish="dark", at=(0.028, -0.048, 0.025), turn=(0.0, 90.0, 38.0), wear=0.35)
                pen_tip = shapes.lathe(
                    [(0.0, -0.104), (0.006, -0.075), (0.0095, -0.052), (0.0095, -0.036), (0.0, -0.036)],
                    sides=8,
                    r=0.001,
                )
                brass_bag.append(
                    kit.add(pen_tip, finish="brass", at=(0.028, -0.048, 0.025), turn=(0.0, 90.0, 38.0), wear=0.30)
                )

            # Neatly folded linen waiter's service towel on NW corner of programme table.
            linen_bag.append(
                kit.casting(
                    rect(0.28, 0.19, 0.022),
                    0.032,
                    draft=6,
                    fillet=0.012,
                    finish="linen",
                    at=(-0.48, 0.25, 0.778),
                    turn=11.0,
                    wear=0.05,
                )
            )

    _shade_walnut(walnut_bag)
    _shade_linen(linen_bag, hem_z=0.25, top_z=0.86, grime_skirt=True)
    _shade_brass(brass_bag)
    _assert_footprint("COVER_SERVICE_CART", all_pieces, COVER_SERVICE_CART, margin=0.025, max_z=1.02)


# ------------------------------------------------------------------ 3. COVER_PLANTER_BENCH


def _build_planter_bench(kit):
    """3. COVER_PLANTER_BENCH: Architectural Stone Botanical Planter & Cantilevered
    Promenade Bench (`cover[2]`, max Z <= 1.02 m)."""
    x0, x1, ys, yn = COVER_PLANTER_BENCH
    cx, cy = (x0 + x1) / 2.0, (ys + yn) / 2.0

    stone_bag, walnut_bag, linen_bag, brass_bag, foliage_bag = [], [], [], [], []
    with kit.collect() as all_pieces:
        with kit.placed(at=(cx, cy, 0.0)):
            # --- Stepped dark curb base plinth (north/canal planter half, local y = -0.06..+0.80) ---
            planter_cy = 0.37  # spans y = -0.06..+0.80 (depth 0.86 m)
            stone_bag.append(
                kit.plate(
                    rect(3.64, 0.86, 0.075),
                    0.155,
                    edge=0.012,
                    finish="curb",
                    at=(0.0, planter_cy, -0.015),
                    wear=0.60,
                )
            )
            # Three low curb anchor feet extending south under the bench console brackets.
            for bx in (-1.30, 0.0, 1.30):
                stone_bag.append(
                    kit.plate(
                        rect(0.24, 0.56, 0.028),
                        0.135,
                        edge=0.010,
                        finish="curb",
                        at=(bx, -0.26, -0.015),
                        wear=0.55,
                    )
                )

            # --- Chamfered travertine raised botanical planter trough (Z = 0.13..0.82 m) ---
            # Main solid base + hollow walled trough (`plate(..., holes=[...])`).
            stone_bag.append(
                kit.plate(
                    rect(3.52, 0.78, 0.064),
                    0.630,
                    holes=[rect(3.22, 0.50, 0.036)],
                    edge=0.012,
                    finish="travertine",
                    at=(0.0, planter_cy, 0.13),
                    wear=0.55,
                )
            )
            # Solid interior trough floor beneath soil (Z = 0.13..0.54 m).
            kit.plate(
                rect(3.26, 0.54, 0.036),
                0.42,
                edge=0.008,
                finish="curb",
                at=(0.0, planter_cy, 0.13),
                wear=0.20,
            )
            # Projecting bevelled travertine coping rim (Z = 0.745..0.820 m).
            stone_bag.append(
                kit.plate(
                    rect(3.62, 0.84, 0.070),
                    0.075,
                    holes=[rect(3.20, 0.48, 0.034)],
                    edge=0.012,
                    finish="travertine",
                    at=(0.0, planter_cy, 0.745),
                    wear=0.60,
                )
            )

            # Brass architectural corner strapping bands & south facade divider ribs.
            for bz in (0.24, 0.62):
                brass_bag.append(
                    kit.plate(
                        rect(3.56, 0.82, 0.068),
                        0.034,
                        holes=[rect(3.38, 0.64, 0.048)],
                        edge=0.005,
                        finish="brass",
                        at=(0.0, planter_cy, bz),
                        wear=0.40,
                    )
                )
            for px in (-1.30, 0.0, 1.30):
                brass_bag.append(
                    kit.plate(
                        rect(0.065, 0.036, 0.008),
                        0.56,
                        edge=0.005,
                        finish="brass",
                        at=(px, planter_cy - 0.395, 0.18),
                        wear=0.40,
                    )
                )

            # --- Contoured rich dark soil bed (Z = 0.52..0.745 m) ---
            soil_rings = [
                np.column_stack([shapes._resample(rect(3.22, 0.50, 0.032), 20), np.full(20, 0.53)]) + [0.0, planter_cy, 0.0],
                np.column_stack([shapes._resample(rect(3.20, 0.48, 0.032), 20), np.full(20, 0.725)]) + [0.0, planter_cy, 0.0],
                np.column_stack([shapes._resample(rect(2.96, 0.34, 0.028), 20), np.full(20, 0.748)]) + [0.0, planter_cy, 0.0],
            ]
            soil = kit.loft(soil_rings, closed_ends=False, smooth=1, finish="soil", wear=0.10)
            damp_soil = surface.linear(0x16110D)
            soil.effects.append(
                lambda c, ds=damp_soil: setattr(
                    c, "color", surface._mix(c.color, ds, np.clip(surface.noise(c.p, 4.0, seed=9) * 0.45, 0.0, 0.45))
                )
            )

            # --- 3 lush multi-frond arching conservatory fern & broad-leaf clusters (max Z <= 1.02 m) ---
            cluster_xs = (-1.12, 0.0, 1.12)
            for ci, fx in enumerate(cluster_xs):
                foliage_bag.append(_moss_cushion(kit, fx, planter_cy, 0.725, 0.46, 0.22, 0.082, yaw=(ci - 1) * 8.0, seed=11 + ci * 7))
                with kit.placed(at=(fx, planter_cy, 0.768)):
                    # 12 radiating 6-station arching fronds per cluster (outer broad fern fronds + inner crown).
                    for fi in range(12):
                        ang = fi * 30.0 + ci * 17.0
                        rad_y = abs(math.sin(math.radians(ang)))
                        rad_x = abs(math.cos(math.radians(ang)))
                        max_len = 0.45 if (rad_x > 0.65 and not (ci != 1 and (fx * math.cos(math.radians(ang)) > 0))) else 0.36
                        if rad_y > 0.55:
                            max_len = 0.34
                        tier = fi % 3
                        if tier == 0:
                            flen, fwid, farch, fdroop = max_len * 1.02, 0.125, 0.160, 0.115
                        elif tier == 1:
                            flen, fwid, farch, fdroop = max_len * 0.86, 0.108, 0.205, 0.075
                        else:
                            flen, fwid, farch, fdroop = max_len * 0.68, 0.095, 0.230, 0.035
                        with kit.placed(at=(0.0, 0.0, 0.0), turn=ang):
                            foliage_bag.append(_arching_frond(kit, flen, fwid * 1.48, farch, fdroop, finish="foliage"))

            # Mounded blooms bridge the gaps between the fern crowns.
            for j, fx in enumerate((-1.34, -0.64, -0.18, 0.53, 1.21)):
                fy = planter_cy + (0.09 if j % 2 else -0.08)
                foliage_bag.append(_moss_cushion(kit, fx, fy, 0.73, 0.30, 0.21, 0.156, seed=j))
                _posy(kit, (fx, fy, 0.859), 0.145 if j % 2 else 0.13, j * 71)

            # New growth spilling over the front edge of the planter.
            rng = kit.random("orange blossom")
            for x in np.linspace(-1.51, 1.51, 13):
                for _ in range(5):
                    tip = (x+rng.uniform(-.24,.24),rng.uniform(-.35,.24),rng.uniform(.61,.85))
                    folded_leaf(kit,(x,.34,.816),tip,rng.uniform(.065,.11),.127,
                                rng.choice((0x73B831,0xCABA38,0x239750,0x16865B)))
            # --- Integrated cantilevered walnut-slat & tailored linen-cushion promenade bench ---
            # South/promenade half: world Y = -30.65..-29.92 => local y = -0.805..-0.075
            # 3 sculpted cast brass cantilevered support brackets (x = -1.30, 0.0, +1.30).
            for bx in (-1.30, 0.0, 1.30):
                b_profile = [
                    (-0.04, 0.12),
                    (-0.04, 0.42),
                    (-0.68, 0.42),
                    (-0.68, 0.36),
                    (-0.34, 0.28),
                    (-0.16, 0.12),
                ]
                brass_bag.append(
                    kit.add(
                        shapes._extrude_x(b_profile, 0.068),
                        finish="brass",
                        at=(bx, 0.0, 0.0),
                        wear=0.45,
                    )
                )

            # Walnut perimeter bench frame + 6 crisp cantilevered walnut slats (seat Z = 0.46 m).
            bench_cy = -0.425  # spans local y = -0.755..-0.095 (depth 0.66 m)
            walnut_bag.append(
                kit.plate(
                    rect(3.52, 0.66, 0.032),
                    0.036,
                    holes=[rect(3.32, 0.48, 0.018)],
                    edge=0.006,
                    finish="walnut",
                    at=(0.0, bench_cy, 0.405),
                    wear=0.50,
                )
            )
            for si in range(6):
                sy = -0.715 + si * 0.116
                walnut_bag.append(
                    kit.plate(
                        rect(3.46, 0.094, 0.012),
                        0.030,
                        edge=0.005,
                        finish="walnut",
                        at=(0.0, sy, 0.430),
                        wear=0.52,
                    )
                )

            # 2 tailored linen promenade seat cushions resting on slats (Z = 0.455..0.520 m).
            for c_cx in (-0.84, 0.84):
                linen_bag.append(
                    kit.casting(
                        rect(1.48, 0.56, 0.042),
                        0.066,
                        draft=6,
                        fillet=0.022,
                        finish="linen",
                        at=(c_cx, bench_cy, 0.455),
                        wear=0.10,
                    )
                )

                # Gathered lumbar roll against the trough.
                roll = kit.casting(rect(1.38, 0.245, 0.085), 0.205, draft=8, fillet=0.045,
                                   finish="linen", at=(c_cx, -0.235, 0.505))
                _dye(roll, 0xD78636)
                brass_bag.append(kit.plate(rect(1.52, 0.59, 0.04), 0.036, edge=0.0,
                                           at=(c_cx, bench_cy, 0.432), finish="brass"))

            # 3 cast brass armrest brackets with curved walnut arm caps (x = -1.67, 0.0, +1.67).
            for ax in (-1.67, 0.0, 1.67):
                arm_path = [
                    (ax, -0.71, 0.435),
                    (ax, -0.71, 0.61),
                    (ax, -0.14, 0.61),
                    (ax, -0.14, 0.435),
                ]
                brass_bag.append(
                    kit.sweep(rect(0.036, 0.026, 0.006), arm_path, bend=0.045, finish="brass", wear=0.45)
                )
                walnut_bag.append(
                    kit.plate(
                        rect(0.068, 0.56, 0.018),
                        0.028,
                        edge=0.006,
                        finish="walnut",
                        at=(ax, -0.425, 0.616),
                        wear=0.55,
                    )
                )

    _shade_stone(stone_bag, from_floor=0.38, amount=0.48)
    _shade_walnut(walnut_bag)
    _shade_linen(linen_bag, hem_z=0.42, top_z=0.53, grime_skirt=False)
    for seat in linen_bag:
        _dye(seat, 0x179683)
    _shade_brass(brass_bag)
    _shade_botanical(foliage_bag, z_low=0.73, z_high=1.01)
    _assert_footprint("COVER_PLANTER_BENCH", all_pieces, COVER_PLANTER_BENCH, margin=0.025, max_z=1.02)


# ------------------------------------------------------------------ 4. SOLID_PODIUM


def _stanchion_post(kit, at, brass_bag):
    """Turned brass ceremonial arrival stanchion post (Z = 0.08..0.89 m)."""
    with kit.placed(at=at):
        brass_bag.append(
            kit.lathe(
                [
                    (0.0, 0.0),
                    (0.135, 0.0),
                    (0.135, 0.026),
                    (0.102, 0.052),
                    (0.046, 0.072),
                    (0.032, 0.110),
                    (0.026, 0.690),
                    (0.040, 0.715),
                    (0.040, 0.742),
                    (0.024, 0.752),
                    (0.042, 0.782),
                    (0.036, 0.806),
                    (0.0, 0.816),
                ],
                sides=10,
                r=0.0,
                finish="brass",
                wear=0.38,
            )
        )


def _floral_urn_pedestal(kit, at, stone_bag, brass_bag, foliage_bag):
    """Compact fluted travertine floral urn pedestal with turned brass urn & fern tuft (Z = 0.08..0.90 m)."""
    with kit.placed(at=at):
        # Stepped travertine pedestal (0.36 m x 0.36 m, Z = 0..0.52 m).
        stone_bag.append(
            kit.plate(rect(0.36, 0.36, 0.032), 0.075, edge=0.008, finish="curb", at=(0.0, 0.0, 0.0), wear=0.50)
        )
        stone_bag.append(
            kit.plate(rect(0.28, 0.28, 0.026), 0.385, edge=0.008, finish="travertine", at=(0.0, 0.0, 0.070), wear=0.48)
        )
        # Decorative brass waist band around pedestal.
        brass_bag.append(
            kit.plate(rect(0.305, 0.305, 0.028), 0.026, edge=0.004, finish="brass", at=(0.0, 0.0, 0.390), wear=0.35)
        )
        stone_bag.append(
            kit.plate(rect(0.34, 0.34, 0.030), 0.055, edge=0.008, finish="travertine", at=(0.0, 0.0, 0.450), wear=0.52)
        )
        # Turned brass & travertine ceremonial urn bowl (Z = 0.50..0.72 m).
        brass_bag.append(
            kit.lathe(
                [
                    (0.0, 0.500),
                    (0.095, 0.500),
                    (0.095, 0.522),
                    (0.056, 0.556),
                    (0.132, 0.628),
                    (0.145, 0.695),
                    (0.128, 0.712),
                    (0.112, 0.695),
                    (0.098, 0.618),
                    (0.0, 0.600),
                ],
                sides=10,
                r=0.0,
                finish="brass",
                wear=0.35,
            )
        )
        foliage_bag.append(_moss_cushion(kit, 0.0, 0.0, 0.650, 0.112, 0.112, 0.055, seed=29))
        _posy(kit, (0, 0, 0.697), 0.121, 15)
        for i in range(6):
            ang = i * 60.0 + 12.0
            with kit.placed(at=(0.0, 0.0, 0.680), turn=ang):
                foliage_bag.append(
                    _arching_frond(
                        kit,
                        length=0.20,
                        width=0.118,
                        arch_h=0.110,
                        droop=0.065,
                        finish="foliage",
                    )
                )


def _build_welcome_podium(kit):
    """4. SOLID_PODIUM: Story Mode Arrival Welcome Podium, sloped display lectern (ZERO text!)
    & flanking ceremonial stanchions (`solids[1]`)."""
    x0, x1, ys, yn = SOLID_PODIUM
    cx, cy = (x0 + x1) / 2.0, (ys + yn) / 2.0

    stone_bag, walnut_bag, brass_bag, foliage_bag = [], [], [], []
    with kit.collect() as all_pieces:
        # --- Low chamfered curb + travertine VIP reception dais (Z = -0.015..0.09 m) ---
        with kit.placed(at=(cx, cy, 0.0)):
            stone_bag.append(
                kit.plate(
                    rect(1.54, 3.16, 0.13),
                    0.060,
                    edge=0.010,
                    finish="curb",
                    at=(0.0, 0.0, -0.015),
                    wear=0.58,
                )
            )
            stone_bag.append(
                kit.plate(
                    rect(1.44, 3.04, 0.11),
                    0.050,
                    edge=0.009,
                    finish="travertine",
                    at=(0.0, 0.0, 0.040),
                    wear=0.52,
                )
            )
            # Perimeter brass inlay border frame on dais top (Z = 0.086..0.094 m).
            brass_bag.append(
                kit.plate(
                    rect(1.36, 2.94, 0.095),
                    0.012,
                    holes=[rect(1.28, 2.86, 0.080)],
                    edge=0.003,
                    finish="brass",
                    at=(0.0, 0.0, 0.082),
                    wear=0.35,
                )
            )

        # --- Dignified Fluted Walnut, Travertine & Brass Welcome Lectern at (11.20, -15.56) ---
        with kit.placed(at=(11.20, -15.56, 0.0), turn=PODIUM_DISPLAY_YAW_DEG):
            # Stepped travertine & brass lectern base plinth (Z = 0.08..0.21 m).
            stone_bag.append(
                kit.plate(rect(0.84, 0.56, 0.048), 0.085, edge=0.010, finish="travertine", at=(0.0, 0.0, 0.080), wear=0.50)
            )
            brass_bag.append(
                kit.plate(rect(0.76, 0.48, 0.038), 0.048, edge=0.006, finish="brass", at=(0.0, 0.0, 0.160), wear=0.35)
            )

            # Fluted walnut architectural pedestal column (Z = 0.20..0.69 m, cleanly below sloped bezel).
            walnut_bag.append(
                kit.plate(rect(0.66, 0.40, 0.032), 0.495, edge=0.008, finish="walnut", at=(0.0, 0.0, 0.200), wear=0.45)
            )
            # Crisp vertical walnut flutes across South-West front face & North-East rear.
            for fx in np.linspace(-0.24, 0.24, 6):
                walnut_bag.append(
                    kit.plate(rect(0.042, 0.034, 0.008), 0.42, edge=0.005, finish="walnut", at=(fx, -0.205, 0.24), wear=0.50)
                )
                walnut_bag.append(
                    kit.plate(rect(0.042, 0.030, 0.008), 0.42, edge=0.005, finish="walnut", at=(fx, 0.205, 0.24), wear=0.40)
                )
            # Travertine architectural cheek pilasters flanking East & West sides of lectern.
            for sx in (-0.34, 0.34):
                stone_bag.append(
                    kit.plate(rect(0.068, 0.36, 0.018), 0.47, edge=0.008, finish="travertine", at=(sx, 0.0, 0.205), wear=0.50)
                )
            # Upper brass neck collar & sculpted walnut cradle (Z = 0.68..0.77 m, zero poke-through!).
            brass_bag.append(
                kit.plate(rect(0.74, 0.46, 0.036), 0.038, edge=0.006, finish="brass", at=(0.0, 0.0, 0.682), wear=0.38)
            )
            walnut_bag.append(
                kit.casting(rect(0.68, 0.40, 0.032), 0.065, draft=8, fillet=0.012, finish="walnut", at=(0.0, 0.0, 0.715), wear=0.42)
            )

        # --- Sloped Brass Outer Frame (0.96 m x 0.54 m) + Recessed Dark Display Backing Plate ---
        # EXACT documented center (11.16, -15.62, 0.96), yaw -20 deg, tilt 32 deg toward viewer.
        with kit.placed(at=PODIUM_DISPLAY_CENTER_BL, turn=(PODIUM_DISPLAY_TILT_DEG, 0.0, PODIUM_DISPLAY_YAW_DEG)):
            # Solid walnut mounting cradle tying the tilted display shroud seamlessly into the capital below.
            walnut_bag.append(
                kit.plate(rect(0.62, 0.32, 0.024), 0.165, edge=0.008, finish="walnut", at=(0.0, 0.04, -0.220), wear=0.42)
            )
            # Solid walnut rear housing shroud behind the recessed dark display plate.
            walnut_bag.append(
                kit.plate(rect(0.92, 0.50, 0.026), 0.056, edge=0.008, finish="walnut", at=(0.0, 0.0, -0.076), wear=0.42)
            )
            # Recessed dark display backing plate: flat upper face sits EXACTLY at local z = 0.0!
            kit.plate(
                rect(0.90, 0.48, 0.018),
                0.032,
                edge=0.004,
                finish="dark",
                at=(0.0, 0.0, -0.032),
                wear=0.12,
            )
            # Crisp sloped brass outer bezel frame (0.96 m x 0.54 m, aperture 0.86 m x 0.44 m).
            # Front bezel rim sits at z = +0.012 m (leaving 8 mm clear margin under 20 mm proud quad!).
            brass_bag.append(
                kit.plate(
                    rect(0.96, 0.54, 0.026),
                    0.048,
                    holes=[rect(0.86, 0.44, 0.014)],
                    edge=0.007,
                    finish="brass",
                    at=(0.0, 0.0, -0.036),
                    wear=0.35,
                )
            )
            # Decorative lower brass lectern catch-lip bar along bottom edge (y = -0.255).
            brass_bag.append(
                kit.plate(
                    rect(0.82, 0.028, 0.006),
                    0.020,
                    edge=0.004,
                    finish="brass",
                    at=(0.0, -0.255, 0.008),
                    wear=0.40,
                )
            )
            # 4 machined brass corner studs on outer bezel corners.
            brass_bag.append(
                kit.fasteners(
                    [(-0.455, -0.245, 0.011), (0.455, -0.245, 0.011), (0.455, 0.245, 0.011), (-0.455, 0.245, 0.011)],
                    size=0.026,
                    kind="dome",
                    finish="brass",
                    wear=0.30,
                )
            )

        # --- Flanking North & South Ceremonial Stanchions, Draped Rails & Floral Urns ---
        # South bay (Y = -16.64 stanchions, Y = -16.92 floral urn) and North bay (Y = -14.48, Y = -14.20).
        for sy_post, sy_urn in ((-16.60, -16.90), (-14.52, -14.22)):
            _stanchion_post(kit, (10.78, sy_post, 0.082), brass_bag)
            _stanchion_post(kit, (11.72, sy_post, 0.082), brass_bag)
            # Smooth 11-point parabolic draped velvet/walnut ceremonial arrival rope sagging
            # between the stanchions, anchored by clean brass clasp collars at each post.
            rope_xs = np.linspace(10.80, 11.70, 11)
            rope_pts = [
                (float(rx), sy_post, float(0.81 - 0.145 * (1.0 - ((rx - 11.25) / 0.45) ** 2)))
                for rx in rope_xs
            ]
            walnut_bag.append(
                kit.sweep(round_bar(0.020, n=8), rope_pts, bend=0.02, finish="walnut", wear=0.20)
            )
            for rx_end, sign in ((10.805, 1.0), (11.695, -1.0)):
                brass_bag.append(
                    kit.sweep(
                        round_bar(0.025, n=8),
                        [(rx_end, sy_post, 0.81), (rx_end + sign * 0.055, sy_post, 0.778)],
                        finish="brass",
                        wear=0.35,
                    )
                )
            _floral_urn_pedestal(kit, (11.25, sy_urn, 0.082), stone_bag, brass_bag, foliage_bag)

    _shade_stone(stone_bag, from_floor=0.35, amount=0.42)
    _shade_walnut(walnut_bag)
    _shade_brass(brass_bag)
    _shade_botanical(foliage_bag, z_low=0.72, z_high=0.92)
    _assert_footprint("SOLID_PODIUM", all_pieces, SOLID_PODIUM, margin=0.025, max_z=1.12)


# ------------------------------------------------------------------ 5. SOLID_SIDEBOARD


def _ceremonial_samovar(kit, at, brass_bag, walnut_bag):
    """Polished brass ceremonial beverage samovar/urn with spigot, side handles & domed finial
    (total height 0.455 m above counter -> Z = 1.335 m <= 1.34 m)."""
    with kit.placed(at=at):
        # Stepped walnut & brass pedestal base + forward steel drip tray facing West (-X).
        walnut_bag.append(
            kit.plate(rect(0.30, 0.30, 0.028), 0.042, edge=0.006, finish="walnut", at=(0.0, 0.0, -0.004), wear=0.45)
        )
        kit.plate(
            rect(0.14, 0.18, 0.018),
            0.020,
            recesses=[(rect(0.10, 0.14, 0.012), 0.008, 0.004)],
            edge=0.003,
            finish="steel",
            at=(-0.21, 0.0, -0.004),
            wear=0.35,
        )
        # Turned brass samovar body, flared amphora belly, domed lid & acorn finial (Z = 0.034..0.452 m).
        brass_bag.append(
            kit.lathe(
                [
                    (0.0, 0.034),
                    (0.108, 0.034),
                    (0.108, 0.050),
                    (0.056, 0.088),
                    (0.068, 0.118),
                    (0.132, 0.182),
                    (0.144, 0.246),
                    (0.118, 0.298),
                    (0.084, 0.322),
                    (0.102, 0.336),
                    (0.094, 0.354),
                    (0.064, 0.388),
                    (0.030, 0.402),
                    (0.032, 0.422),
                    (0.022, 0.440),
                    (0.0, 0.452),
                ],
                sides=12,
                r=0.0,
                finish="brass",
                wear=0.32,
            )
        )
        # Enamel belly framed by exposed brass shoulders and a broad bell foot.
        _dye(brass_bag[-1], 0x16877B)
        for profile in (
            [(0, 0.018), (0.17, 0.018), (0.17, 0.056), (0.075, 0.094), (0, 0.094)],
            [(0, 0.318), (0.127, 0.331), (0.121, 0.361), (0.044, 0.403), (0, 0.403)],
        ):
            brass_bag.append(kit.lathe(profile, sides=12, r=0, finish="brass"))
        # Projecting West (-X) brass spigot tap + downturned nozzle + walnut/brass T-lever.
        brass_bag.append(
            kit.sweep(
                round_bar(0.013, n=8),
                [(-0.088, 0.0, 0.132), (-0.198, 0.0, 0.132), (-0.212, 0.0, 0.106)],
                bend=0.018,
                finish="brass",
                wear=0.40,
            )
        )
        brass_bag.append(
            kit.sweep(
                round_bar(0.008, n=6),
                [(-0.175, 0.0, 0.132), (-0.175, 0.0, 0.184)],
                finish="brass",
                wear=0.35,
            )
        )
        walnut_bag.append(
            kit.sweep(
                round_bar(0.011, n=8),
                [(-0.175, -0.044, 0.184), (-0.175, 0.044, 0.184)],
                finish="walnut",
                wear=0.45,
            )
        )
        # Twin curved brass loop handles on North & South shoulders with walnut insulated grips.
        for sy in (-1.0, 1.0):
            h_path = [
                (0.0, sy * 0.118, 0.285),
                (0.0, sy * 0.188, 0.272),
                (0.0, sy * 0.196, 0.215),
                (0.0, sy * 0.172, 0.168),
                (0.0, sy * 0.122, 0.166),
            ]
            brass_bag.append(
                kit.sweep(round_bar(0.010, n=8), h_path, bend=0.025, finish="brass", wear=0.38)
            )
            walnut_bag.append(
                kit.sweep(
                    round_bar(0.016, n=8),
                    [(0.0, sy * 0.194, 0.248), (0.0, sy * 0.190, 0.194)],
                    finish="walnut",
                    wear=0.45,
                )
            )


def _demitasse_cup_and_saucer(kit, at, yaw=0.0):
    """Porcelain demitasse cup with delicate handle resting on a ceramic saucer."""
    with kit.placed(at=at, turn=yaw):
        # Saucer (r = 0.062 m).
        kit.lathe(
            [(0.0, -0.003), (0.046, -0.003), (0.062, 0.013), (0.055, 0.015), (0.040, 0.006), (0.0, 0.006)],
            sides=7,
            r=0.0,
            finish="ceramic",
            wear=0.05,
        )
        # Tapered demitasse cup (r = 0.036 m, top Z = 0.072 m).
        kit.lathe(
            [
                (0.0, 0.004),
                (0.024, 0.004),
                (0.036, 0.068),
                (0.030, 0.070),
                (0.020, 0.016),
                (0.0, 0.014),
            ],
            sides=7,
            r=0.0,
            finish="ceramic",
            wear=0.05,
        )
        # C-handle.
        kit.sweep(
            round_bar(0.0055, n=6),
            [(0.028, 0.0, 0.054), (0.049, 0.0, 0.048), (0.047, 0.0, 0.028), (0.024, 0.0, 0.022)],
            bend=0.012,
            finish="ceramic",
            wear=0.05,
        )


def _build_refreshment_sideboard(kit):
    """5. SOLID_SIDEBOARD: East Loggia Refreshment Sideboard, twin brass samovars,
    2-tier pastry stand & demitasse cups (`solids[2]`)."""
    x0, x1, ys, yn = SOLID_SIDEBOARD
    cx, cy = (x0 + x1) / 2.0, (ys + yn) / 2.0

    stone_bag, walnut_bag, linen_bag, brass_bag = [], [], [], []
    with kit.collect() as all_pieces:
        with kit.placed(at=(cx, cy, 0.0)):
            # --- Recessed dark curb toe-kick plinth (Z = -0.015..0.105 m) ---
            stone_bag.append(
                kit.plate(
                    rect(1.36, 2.40, 0.028),
                    0.120,
                    edge=0.008,
                    finish="curb",
                    at=(0.05, 0.0, -0.015),
                    wear=0.55,
                )
            )

            # --- Main architectural walnut credenza carcass (Z = 0.095..0.830 m) ---
            walnut_bag.append(
                kit.plate(
                    rect(1.42, 2.46, 0.026),
                    0.735,
                    edge=0.008,
                    finish="walnut",
                    at=(0.03, 0.0, 0.095),
                    wear=0.45,
                )
            )
            # Corner brass pilaster accent strips along West front corners.
            for py in (-1.21, 1.21):
                brass_bag.append(
                    kit.plate(
                        rect(0.046, 0.046, 0.008),
                        0.725,
                        edge=0.005,
                        finish="brass",
                        at=(-0.675, py, 0.100),
                        wear=0.38,
                    )
                )

            # 4 recessed panelled cabinet doors along West front face (x = -0.68) with brass pulls.
            for dy in (-0.88, -0.30, 0.30, 0.88):
                # Raised door frame (0.52 m wide x 0.56 m tall).
                walnut_bag.append(
                    kit.plate(
                        rect(0.030, 0.52, 0.008),
                        0.555,
                        edge=0.005,
                        finish="walnut",
                        at=(-0.685, dy, 0.135),
                        wear=0.45,
                    )
                )
                # Recessed inner panel molding accent (brass trim bead around door panel).
                brass_bag.append(
                    kit.plate(
                        rect(0.014, 0.40, 0.004),
                        0.435,
                        edge=0.003,
                        finish="brass",
                        at=(-0.700, dy, 0.195),
                        wear=0.30,
                    )
                )
                walnut_bag.append(
                    kit.plate(
                        rect(0.014, 0.35, 0.004),
                        0.385,
                        edge=0.003,
                        finish="walnut",
                        at=(-0.704, dy, 0.220),
                        wear=0.35,
                    )
                )
                # Elongated vertical brass pull handle near door meeting edge.
                pull_y = dy + (0.19 if dy in (-0.88, 0.30) else -0.19)
                brass_bag.append(
                    kit.sweep(
                        round_bar(0.009, n=8),
                        [(-0.702, pull_y, 0.44), (-0.734, pull_y, 0.44), (-0.734, pull_y, 0.62), (-0.702, pull_y, 0.62)],
                        bend=0.014,
                        finish="brass",
                        wear=0.45,
                    )
                )

            # 2 upper frieze drawers on West front (Z = 0.71..0.81 m) with horizontal brass pulls.
            for dy in (-0.58, 0.58):
                walnut_bag.append(
                    kit.plate(
                        rect(0.030, 1.08, 0.008),
                        0.095,
                        edge=0.004,
                        finish="walnut",
                        at=(-0.685, dy, 0.712),
                        wear=0.45,
                    )
                )
                brass_bag.append(
                    kit.sweep(
                        round_bar(0.008, n=5),
                        [(-0.702, dy - 0.12, 0.76), (-0.732, dy - 0.12, 0.76), (-0.732, dy + 0.12, 0.76), (-0.702, dy + 0.12, 0.76)],
                        bend=0.012,
                        finish="brass",
                        wear=0.45,
                    )
                )

            # Decorative framed walnut & brass panel on the South end (seen directly by 54-deg camera!).
            walnut_bag.append(
                kit.plate(rect(1.18, 0.028, 0.010), 0.64, edge=0.005, finish="walnut", at=(0.03, -1.235, 0.145), wear=0.45)
            )
            brass_bag.append(
                kit.plate(rect(1.02, 0.014, 0.006), 0.50, edge=0.003, finish="brass", at=(0.03, -1.250, 0.215), wear=0.32)
            )
            walnut_bag.append(
                kit.plate(rect(0.95, 0.014, 0.005), 0.43, edge=0.003, finish="walnut", at=(0.03, -1.254, 0.250), wear=0.38)
            )

            # --- Polished travertine slab countertop (Z = 0.825..0.880 m) + low East backsplash (Z <= 0.98 m) ---
            stone_bag.append(
                kit.plate(
                    rect(1.50, 2.52, 0.032),
                    0.056,
                    edge=0.009,
                    finish="travertine",
                    at=(0.02, 0.0, 0.824),
                    wear=0.48,
                )
            )
            # East-wall low travertine backsplash (Z = 0.875..0.972 m) with brass cap strip (Z <= 0.985 m).
            stone_bag.append(
                kit.plate(
                    rect(0.10, 2.50, 0.014),
                    0.098,
                    edge=0.007,
                    finish="travertine",
                    at=(0.71, 0.0, 0.874),
                    wear=0.45,
                )
            )
            brass_bag.append(
                kit.plate(
                    rect(0.112, 2.51, 0.016),
                    0.018,
                    edge=0.004,
                    finish="brass",
                    at=(0.71, 0.0, 0.966),
                    wear=0.35,
                )
            )

            # --- Tailored linen runner overhang centered neatly under the pastry stand & middle cups ---
            linen_bag.append(
                kit.plate(
                    rect(1.36, 1.18, 0.020),
                    0.014,
                    edge=0.004,
                    finish="linen",
                    at=(-0.06, 0.0, 0.874),
                    wear=0.05,
                )
            )
            # Overhang drop down the West front lip (Z = 0.68..0.88 m) with brass hem bar.
            linen_bag.append(
                kit.plate(
                    rect(0.022, 1.18, 0.008),
                    0.205,
                    edge=0.005,
                    finish="linen",
                    at=(-0.742, 0.0, 0.680),
                    wear=0.05,
                )
            )
            brass_bag.append(
                kit.plate(
                    rect(0.028, 1.19, 0.006),
                    0.018,
                    edge=0.003,
                    finish="brass",
                    at=(-0.742, 0.0, 0.695),
                    wear=0.30,
                )
            )

            # --- Twin polished brass ceremonial beverage samovars (Z <= 1.336 m) ---
            for sy in (-0.82, 0.82):
                _ceremonial_samovar(kit, (0.20, sy, 0.884), brass_bag, walnut_bag)

            # --- 2-tier brass & ceramic pastry/canapé stand at center (x = 0.14, y = 0.0) ---
            with kit.placed(at=(0.14, 0.0, 0.884)):
                brass_bag.append(
                    kit.lathe(
                        [
                            (0.0, -0.004),
                            (0.088, -0.004),
                            (0.088, 0.014),
                            (0.026, 0.044),
                            (0.016, 0.355),
                            (0.028, 0.370),
                            (0.0, 0.378),
                        ],
                        sides=8,
                        r=0.0,
                        finish="brass",
                        wear=0.35,
                    )
                )
                # Top carry ring finial (Z = 0.37..0.415 m -> world Z ~1.30 m).
                brass_bag.append(
                    kit.lathe(
                        [(0.016, -0.006), (0.028, -0.006), (0.028, 0.006), (0.016, 0.006)],
                        sides=8,
                        r=0.0,
                        finish="brass",
                        at=(0.0, 0.0, 0.396),
                        turn=(90.0, 0.0, 0.0),
                        wear=0.30,
                    )
                )
                # Lower ceramic platter (r = 0.20 m) & upper ceramic platter (r = 0.145 m).
                for tz, tr, count in ((0.088, 0.200, 6), (0.238, 0.145, 5)):
                    kit.lathe(
                        [(0.0, tz), (tr - 0.022, tz), (tr, tz + 0.020), (tr - 0.012, tz + 0.022), (0.0, tz + 0.010)],
                        sides=12,
                        r=0.0,
                        finish="ceramic",
                        wear=0.06,
                    )
                    # Neat circle of rounded warm pastry tartlets/petit-fours (>= 3 cm readable forms).
                    ring_r = tr * 0.58
                    for pi in range(count):
                        pa = 2.0 * math.pi * pi / count + tz
                        px, py = ring_r * math.cos(pa), ring_r * math.sin(pa)
                        walnut_bag.append(
                            kit.lathe(
                                [(0.0, 0.0), (0.026, 0.0), (0.028, 0.022), (0.020, 0.032), (0.0, 0.034)],
                                sides=7,
                                r=0.0,
                                finish="walnut" if pi % 2 == 0 else "linen",
                                at=(px, py, tz + 0.008),
                                wear=0.05,
                            )
                        )

            # --- Neat rows of ceramic demitasse cups on saucers along West counter front ---
            cup_coords = [
                (-0.46, -1.04, 15.0),
                (-0.26, -1.04, -10.0),
                (-0.46, -0.52, 8.0),
                (-0.46, -0.26, -12.0),
                (-0.46, 0.26, 20.0),
                (-0.46, 0.52, -5.0),
                (-0.46, 1.04, 12.0),
                (-0.26, 1.04, -18.0),
            ]
            for ux, uy, uyaw in cup_coords:
                _demitasse_cup_and_saucer(kit, (ux, uy, 0.886), yaw=uyaw)

            # Small brass sugar bowl & creamer flanking the pastry stand.
            for fy, r_bowl in ((-0.34, 0.054), (0.34, 0.048)):
                brass_bag.append(
                    kit.lathe(
                        [
                            (0.0, 0.0),
                            (r_bowl * 0.72, 0.0),
                            (r_bowl, 0.038),
                            (r_bowl * 0.82, 0.072),
                            (r_bowl * 0.45, 0.092),
                            (0.0, 0.098),
                        ],
                        sides=8,
                        r=0.0,
                        finish="brass",
                        at=(-0.18, fy, 0.884),
                        wear=0.30,
                    )
                )

    _shade_stone(stone_bag, from_floor=0.32, amount=0.42)
    _shade_walnut(walnut_bag)
    _shade_linen(linen_bag, hem_z=0.66, top_z=0.90, grime_skirt=True)
    _shade_brass(brass_bag)
    _assert_footprint("SOLID_SIDEBOARD", all_pieces, SOLID_SIDEBOARD, margin=0.025, max_z=1.345)


# ------------------------------------------------------------------ 6. SOLID_SETTEE


def _curved_sector(r_in, r_out, a0_deg, a1_deg, arc_cy, steps=12):
    """CCW closed 2D outline for a circular arc sector centered at `(0, arc_cy)` facing north
    (angles measured around -90 deg, i.e., south arc of a circle whose center is north at +arc_cy)."""
    # Map angle `deg` around 0 deg = south (-Y from center `(0, arc_cy)`):
    # theta = -90 + deg => x = R * sin(deg), y = arc_cy - R * cos(deg).
    angs = np.linspace(math.radians(a0_deg), math.radians(a1_deg), steps + 1)
    outer = [(r_out * math.sin(a), arc_cy - r_out * math.cos(a)) for a in angs]
    inner = [(r_in * math.sin(a), arc_cy - r_in * math.cos(a)) for a in angs[::-1]]
    return outer + inner


def _build_viewing_settee(kit):
    """6. SOLID_SETTEE: Graceful 3-bay gently curved conservatory viewing settee facing
    north (+Y) toward the Great Tree (`solids[3]`, max Z <= 0.86 m <= 0.88 m)."""
    x0, x1, ys, yn = SOLID_SETTEE
    cx, cy = (x0 + x1) / 2.0, (ys + yn) / 2.0

    # Circular arc centered north of the settee at local (0, ARC_CY), matching the circular drum.
    ARC_CY = 15.80
    R_BACK = 16.50    # local y at x=0 is 15.80 - 16.50 = -0.70 (safe inside -0.735!)
    R_FRONT = 15.48   # local y at x=0 is +0.32; at ±10.1 deg (x=±2.88) y = +0.56 (safe inside +0.735!)

    stone_bag, walnut_bag, linen_bag, brass_bag = [], [], [], []
    with kit.collect() as all_pieces:
        with kit.placed(at=(cx, cy, 0.0)):
            # --- Curved dark curb architectural plinth (Z = -0.015..0.145 m) ---
            stone_bag.append(
                kit.plate(
                    outline(_curved_sector(R_FRONT + 0.06, R_BACK - 0.02, -10.0, 10.0, ARC_CY, steps=18), 0.028),
                    0.160,
                    edge=0.010,
                    finish="curb",
                    at=(0.0, 0.0, -0.015),
                    wear=0.55,
                )
            )

            # --- Curved walnut banquette base deck carcass (Z = 0.135..0.385 m) ---
            walnut_bag.append(
                kit.plate(
                    outline(_curved_sector(R_FRONT, R_BACK, -10.1, 10.1, ARC_CY, steps=18), 0.032),
                    0.250,
                    edge=0.009,
                    finish="walnut",
                    at=(0.0, 0.0, 0.135),
                    wear=0.45,
                )
            )
            # Continuous recessed brass reveal trim band along front & rear base apron.
            brass_bag.append(
                kit.plate(
                    outline(_curved_sector(R_FRONT - 0.012, R_BACK + 0.012, -10.15, 10.15, ARC_CY, steps=18), 0.034),
                    0.028,
                    holes=[outline(_curved_sector(R_FRONT + 0.08, R_BACK - 0.08, -9.6, 9.6, ARC_CY, steps=14), 0.020)],
                    edge=0.004,
                    finish="brass",
                    at=(0.0, 0.0, 0.165),
                    wear=0.35,
                )
            )

            # --- Sculpted curved walnut backrest shell (Z = 0.36..0.845 m, raked slightly south) ---
            # Lofted in 3 elevation rings from Z = 0.36 to Z = 0.84 m so the backrest gently rakes back!
            back_rings = []
            for bz, r0, r1 in ((0.36, R_BACK - 0.24, R_BACK - 0.01), (0.62, R_BACK - 0.21, R_BACK + 0.00), (0.835, R_BACK - 0.17, R_BACK + 0.01)):
                sec = outline(_curved_sector(r0, r1, -8.35, 8.35, ARC_CY, steps=16), 0.020)
                back_rings.append(np.column_stack([shapes._resample(sec, 40), np.full(40, bz)]))
            walnut_bag.append(kit.loft(back_rings, closed_ends=False, smooth=1, finish="walnut", wear=0.45))

            # Rounded walnut & brass backrest crest rail cap (Z = 0.828..0.862 m, strictly <= 0.88 m!).
            walnut_bag.append(
                kit.plate(
                    outline(_curved_sector(R_BACK - 0.185, R_BACK + 0.018, -8.40, 8.40, ARC_CY, steps=16), 0.020),
                    0.032,
                    edge=0.008,
                    finish="walnut",
                    at=(0.0, 0.0, 0.828),
                    wear=0.52,
                )
            )
            brass_bag.append(
                kit.plate(
                    outline(_curved_sector(R_BACK - 0.155, R_BACK - 0.015, -8.25, 8.25, ARC_CY, steps=16), 0.014),
                    0.012,
                    edge=0.003,
                    finish="brass",
                    at=(0.0, 0.0, 0.854),
                    wear=0.35,
                )
            )

            # Vertical fluted walnut architectural ribs along South back face (seen directly by camera!).
            for deg in np.linspace(-7.6, 7.6, 7):
                rad = math.radians(deg)
                rx = (R_BACK + 0.008) * math.sin(rad)
                ry = ARC_CY - (R_BACK + 0.008) * math.cos(rad)
                walnut_bag.append(
                    kit.plate(
                        rect(0.105, 0.028, 0.007),
                        0.62,
                        edge=0.005,
                        finish="walnut",
                        at=(rx, ry, 0.195),
                        turn=deg,
                        wear=0.48,
                    )
                )

            # --- 3 Seating Bays with 6 tailored linen seat & tufted backrest cushions ---
            # 3 bays: West (-8.15..-2.90), Center (-2.60..+2.60), East (+2.90..+8.15),
            # each split cleanly into 2 tailored seats -> 6 seat cushions + 6 tufted back cushions!
            seat_spans = [
                (-8.05, -5.58),
                (-5.42, -2.95),
                (-2.52, -0.08),
                (0.08, 2.52),
                (2.95, 5.42),
                (5.58, 8.05),
            ]
            for a0, a1 in seat_spans:
                # Plump curved linen seat cushion (Z = 0.375..0.485 m).
                linen_bag.append(
                    kit.casting(
                        outline(_curved_sector(R_FRONT + 0.025, R_BACK - 0.22, a0, a1, ARC_CY, steps=5), 0.034),
                        0.112,
                        draft=5,
                        fillet=0.026,
                        finish="linen",
                        at=(0.0, 0.0, 0.374),
                        wear=0.08,
                    )
                )
                # Tufted raked linen backrest cushion (Z = 0.47..0.81 m): twin soft pillowy vertical lobes
                # with a crisp tufted central channel so it catches rich 54-deg sunlight!
                amid = (a0 + a1) / 2.0
                for sub_a0, sub_a1 in ((a0 + 0.06, amid - 0.04), (amid + 0.04, a1 - 0.06)):
                    cush_rings = []
                    for cz, r0, r1 in (
                        (0.470, R_BACK - 0.38, R_BACK - 0.22),
                        (0.640, R_BACK - 0.36, R_BACK - 0.19),
                        (0.795, R_BACK - 0.30, R_BACK - 0.17),
                        (0.818, R_BACK - 0.26, R_BACK - 0.18),
                    ):
                        sec = outline(_curved_sector(r0, r1, sub_a0, sub_a1, ARC_CY, steps=3), 0.022)
                        cush_rings.append(np.column_stack([shapes._resample(sec, 16), np.full(16, cz)]))
                    linen_bag.append(kit.loft(cush_rings, closed_ends=False, smooth=1, finish="linen", wear=0.08))

                # Subtle recessed brass tuft button on center of each backrest cushion face.
                rad_m = math.radians(amid)
                bx = (R_BACK - 0.355) * math.sin(rad_m)
                by = ARC_CY - (R_BACK - 0.355) * math.cos(rad_m)
                brass_bag.append(
                    kit.lathe(
                        [(0.0, 0.0), (0.016, 0.004), (0.014, 0.016), (0.0, 0.018)],
                        sides=8,
                        r=0.0,
                        finish="brass",
                        at=(bx, by, 0.655),
                        turn=(-82.0, 0.0, amid),
                        wear=0.30,
                    )
                )

            # Lean a pair of apricot velvet pillows into each outer arm.
            for side in (-1, 1):
                for radius, deg, width, colour in (
                    (15.98, 6.95, 0.46, 0xC84B50),
                    (15.84, 5.57, 0.35, 0xF1BA61),
                ):
                    angle = math.radians(side * deg)
                    pillow = kit.casting(
                        rect(width, 0.34, 0.095), 0.138, draft=7, fillet=0.052,
                        at=(radius * math.sin(angle), ARC_CY - radius * math.cos(angle), 0.548),
                        turn=(34, side * 9, side * 23), finish="linen", wear=0.06,
                    )
                    _dye(pillow, colour)

            # --- 4 Cast brass & walnut armrest dividers at bay boundaries ---
            for deg in (-8.25, -2.75, 2.75, 8.25):
                rad = math.radians(deg)
                # Place armrest in radial local frame oriented along the arc tangent/normal.
                r_mid = (R_FRONT + R_BACK) / 2.0
                ax = r_mid * math.sin(rad)
                ay = ARC_CY - r_mid * math.cos(rad)
                with kit.placed(at=(ax, ay, 0.0), turn=deg):
                    arm_path = [
                        (0.0, 0.44, 0.37),
                        (0.0, 0.44, 0.61),
                        (0.0, -0.34, 0.61),
                        (0.0, -0.34, 0.37),
                    ]
                    brass_bag.append(
                        kit.sweep(rect(0.036, 0.028, 0.006), arm_path, bend=0.048, finish="brass", wear=0.45)
                    )
                    walnut_bag.append(
                        kit.plate(
                            rect(0.072, 0.72, 0.018),
                            0.028,
                            edge=0.006,
                            finish="walnut",
                            at=(0.0, 0.05, 0.615),
                            wear=0.55,
                        )
                    )

            # --- Integrated low end-table travertine ledges at West & East ends + 2 untouched coupes ---
            for side_sign, a0, a1 in ((-1.0, -10.10, -8.35), (1.0, 8.35, 10.10)):
                # Raised walnut end-table plinth (Z = 0.37..0.49 m).
                walnut_bag.append(
                    kit.plate(
                        outline(_curved_sector(R_FRONT + 0.04, R_BACK - 0.04, a0, a1, ARC_CY, steps=4), 0.024),
                        0.125,
                        edge=0.007,
                        finish="walnut",
                        at=(0.0, 0.0, 0.370),
                        wear=0.45,
                    )
                )
                # Chamfered travertine end-table ledge slab (Z = 0.49..0.54 m).
                stone_bag.append(
                    kit.plate(
                        outline(_curved_sector(R_FRONT + 0.01, R_BACK - 0.01, a0 - 0.05, a1 + 0.05, ARC_CY, steps=4), 0.028),
                        0.052,
                        edge=0.008,
                        finish="travertine",
                        at=(0.0, 0.0, 0.488),
                        wear=0.48,
                    )
                )
                # Paired low floral bowls nested behind the untouched glasses.
                with kit.placed(at=(16.26 * math.sin(math.radians((a0+a1)/2)),
                                    ARC_CY - 16.26 * math.cos(math.radians((a0+a1)/2)), 0.535)):
                    brass_bag.append(kit.lathe([(0, 0), (0.13, 0), (0.184, 0.108), (0, 0.108)],
                                               sides=10, r=0, finish="brass"))
                    _moss_cushion(kit, 0, 0, 0.092, 0.18, 0.18, 0.08)
                    _posy(kit, (0, 0, 0.143), 0.117, side_sign * 42)
                # Brass coaster & untouched glass champagne coupe glass on each end-table ledge!
                deg_g = (a0 + a1) / 2.0
                rad_g = math.radians(deg_g)
                r_g = (R_FRONT + R_BACK) / 2.0 - 0.06
                gx = r_g * math.sin(rad_g)
                gy = ARC_CY - r_g * math.cos(rad_g)
                brass_bag.append(
                    kit.lathe(
                        [(0.0, 0.0), (0.056, 0.0), (0.056, 0.009), (0.0, 0.009)],
                        sides=10,
                        r=0.0,
                        finish="brass",
                        at=(gx, gy, 0.538),
                        wear=0.25,
                    )
                )
                _place_coupe_glass(kit, (gx, gy, 0.545))

    _shade_stone(stone_bag, from_floor=0.30, amount=0.42)
    _shade_walnut(walnut_bag)
    _shade_linen(linen_bag, hem_z=0.36, top_z=0.82, grime_skirt=False)
    _shade_brass(brass_bag)
    for i, cushion in enumerate(linen_bag):
        _dye(cushion, 0xE29A47 if i % 3 else 0x198B7A)
    _assert_footprint("SOLID_SETTEE", all_pieces, SOLID_SETTEE, margin=0.025, max_z=0.88)
