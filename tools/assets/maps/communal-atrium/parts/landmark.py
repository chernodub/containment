"""Hero Landmark for Map 4: Communal atrium (`communal-atrium`):
The Great Botanical Tree, Pried Octagonal Irrigation Basin, Brood-Tapped Brass Greywater
Header Ring, and Tilted 32-deg Sunset Armillary (`SOLID_TREE_BASIN`: X=18.875..23.625,
Y=-22.75..-18.25, centered at (CX=21.25, CY=-20.50), deck Z=0).

Every opaque vertex above Z = 0.005 m is verified against `assert_landmark_ray_safe`:
  - Stays inside `SOLID_TREE_BASIN`
  - Satisfies `Y_bl + 1.08 * Z_bl <= -18.18` (0% occlusion of combat immediately north of tree).

Four cohesive sculptural layers (0 non-manifold edges, 0 inverted faces):
1. Chamfered octagonal dark-curb plinth and intact North, West, East, and central South
   meridian keystone pier (`travertine` wall + overhanging bevelled coping, `Z = 0.08..0.53 m`),
   pried open along a wide front-facing South-West maintenance breach (`lx = -1.90..-0.38`) and
   a South-East inspection gap (`lx = +0.38..+1.46`) with a dislodged coping block and exposed
   brass dowel pins; wide dark earth & mossy root mound and 5 graceful arching fern rosettes.
2. Circular brushed-brass greywater header ring inside the recessed basin trench with bolted
   flange couplings, forged steel pipe clamps, brushed-brass spoked isolation handwheel valves,
   radial mist-riser nozzles, and bold segmented peristaltic dark-oxblood brood-resin manifold
   couplers feeding twin ribbed resin arteries cleanly into 4 chamfered-corner culvert collars.
3. Gnarled multi-stem olive/ficus heartwood tree: 7 sinuous fin-ridged buttress roots, braided
   3-stem twisted heartwood trunk, sweeping forked structural boughs, and 15 airy terraced
   emerald-olive bonsai/olive cloud-pad terraces cleanly cradled inside the armillary ring
   (`>= 16 cm` air gap, zero ring clipping) with clear sight windows to the trunk and manifold.
4. Precision 32-deg north-tilted sunset armillary cradling the tree: East & West gimbal trunnion
   pylons, low north brass anchor shoe, graceful curved south meridian arc brace on the central
   keystone pier, twin concentric brass horizon rings, and open-framed faceted golden-rose
   prismatic emitter vanes (`group="sunset-ring"`) with slim glass diffuser shields.
"""

import math
import sys
from pathlib import Path

import numpy as np

_PARTS = str(Path(__file__).resolve().parent)
if _PARTS not in sys.path:
    sys.path.insert(0, _PARTS)

from kit import shapes, surface  # noqa: E402
from kit.shapes import circle, outline, rect, round_bar  # noqa: E402
from shared import (  # noqa: E402
    CX,
    CY,
    assert_landmark_ray_safe,
    box,
    darken,
)

RING_CENTER_LOCAL = (0.0, -0.46, 1.56)
RING_TILT_DEG = -32.0  # tilts +Y (north) down to Z~0.58m and -Y (south) up to Z~2.58m
RING_R_OUT = 1.85
RING_R_IN = 1.68

HEADER_CENTER_LOCAL = (0.0, -0.14)
HEADER_RADIUS = 1.44
HEADER_Z = 0.285

# Basin octagonal wall coordinates (ray-safe full-height North wall at y_n_coping = +1.73:
# 1.73 + 1.08 * 0.53 = 2.3024 <= 2.32!).
WALL_RX_OUT = 2.16
WALL_YS_OUT = -2.06
WALL_YN_OUT = 1.69
WALL_CUT_S_OUT = 0.56
WALL_CUT_N_OUT = 0.46

WALL_RX_IN = 1.82
WALL_YS_IN = -1.72
WALL_YN_IN = 1.42
WALL_CUT_S_IN = 0.26
WALL_CUT_N_IN = 0.24


def build(kit):
    with kit.collect() as all_pieces:
        with kit.placed(at=(CX, CY, 0.0)):
            kit.pivot("sunset-ring", RING_CENTER_LOCAL)
            _irrigation_basin_and_groundcover(kit)
            _greywater_header_and_resin_taps(kit)
            _great_botanical_tree(kit)
            _sunset_armillary(kit)

    assert_landmark_ray_safe(all_pieces)


# ------------------------------------------------------------------ Geometry & Shading Helpers


def _oct(rx, ry, cut, cx=0.0, cy=0.0):
    """CCW 8-vertex chamfered octagon centered at (cx, cy)."""
    return [
        (cx - rx + cut, cy - ry),
        (cx + rx - cut, cy - ry),
        (cx + rx, cy - ry + cut),
        (cx + rx, cy + ry - cut),
        (cx + rx - cut, cy + ry),
        (cx - rx + cut, cy + ry),
        (cx - rx, cy + ry - cut),
        (cx - rx, cy - ry + cut),
    ]


def _asym_oct_pts(rx, ys, yn, cut_s, cut_n):
    """Return the 8 CCW vertices O0..O7 of an octagon with asymmetric South/North extents."""
    return [
        (-rx + cut_s, ys),   # 0: SW-south corner
        (rx - cut_s, ys),    # 1: SE-south corner
        (rx, ys + cut_s),    # 2: SE-east corner
        (rx, yn - cut_n),    # 3: NE-east corner
        (rx - cut_n, yn),    # 4: NE-north corner
        (-rx + cut_n, yn),   # 5: NW-north corner
        (-rx, yn - cut_n),   # 6: NW-west corner
        (-rx, ys + cut_s),   # 7: SW-west corner
    ]


def _sw_chamfer_pt(rx, ys, cut_s, x_target):
    """Point along the SW chamfer edge O7=(-rx, ys+cut_s) -> O0=(-rx+cut_s, ys) at x = x_target."""
    t = min(1.0, max(0.0, (x_target - (-rx)) / max(cut_s, 1e-6)))
    return (-rx + t * cut_s, ys + (1.0 - t) * cut_s)


def _clean_poly(pts, eps=0.015):
    clean = []
    for p in pts:
        if not clean or math.hypot(p[0] - clean[-1][0], p[1] - clean[-1][1]) > eps:
            clean.append(p)
    if len(clean) > 2 and math.hypot(clean[0][0] - clean[-1][0], clean[0][1] - clean[-1][1]) <= eps:
        clean.pop()
    return clean


def _horseshoe_wall_poly(
    rx_out, ys_out, yn_out, cut_s_out, cut_n_out,
    rx_in, ys_in, yn_in, cut_s_in, cut_n_in,
    se_start_x, sw_stop_x_out, sw_stop_x_in,
):
    """Closed CCW polygon for the intact basin wall/coping spanning SE -> East -> NE -> North ->
    NW -> West -> upper SW chamfer, leaving the front SW and SE breaches cleanly open."""
    o = _asym_oct_pts(rx_out, ys_out, yn_out, cut_s_out, cut_n_out)
    i = _asym_oct_pts(rx_in, ys_in, yn_in, cut_s_in, cut_n_in)

    outer = [
        (se_start_x, ys_out),
        o[1], o[2], o[3], o[4], o[5], o[6], o[7],
        _sw_chamfer_pt(rx_out, ys_out, cut_s_out, sw_stop_x_out),
    ]
    inner = [
        _sw_chamfer_pt(rx_in, ys_in, cut_s_in, sw_stop_x_in),
        i[7], i[6], i[5], i[4], i[3], i[2], i[1],
        (min(se_start_x, i[1][0] - 0.04), ys_in),
    ]
    return _clean_poly(outer + inner)


def _sw_breach_sill_poly(
    rx_out, ys_out, cut_s_out, rx_in, ys_in, cut_s_in,
    sw_start_x_out, sw_start_x_in, pier_west_x,
):
    """Closed CCW polygon for the low pried-open SW maintenance breach sill."""
    o0 = (-rx_out + cut_s_out, ys_out)
    i0 = (-rx_in + cut_s_in, ys_in)
    outer = [
        _sw_chamfer_pt(rx_out, ys_out, cut_s_out, sw_start_x_out),
        o0,
        (pier_west_x, ys_out),
    ]
    inner = [
        (pier_west_x, ys_in),
        i0,
        _sw_chamfer_pt(rx_in, ys_in, cut_s_in, sw_start_x_in),
    ]
    return _clean_poly(outer + inner)


def _parallel_frames(spine, up_hint=(0.0, 0.0, 1.0)):
    """Smooth twist-free orthonormal frames (ex, ey, tangent) along a 3D spine."""
    pts = np.asarray(spine, float)
    n = len(pts)
    tangents = []
    for i in range(n):
        if i == 0:
            t = pts[1] - pts[0]
        elif i == n - 1:
            t = pts[-1] - pts[-2]
        else:
            t = pts[i + 1] - pts[i - 1]
        tangents.append(t / max(float(np.linalg.norm(t)), 1e-9))

    up = np.asarray(up_hint, float)
    if abs(float(up @ tangents[0])) > 0.94:
        up = np.array([1.0, 0.0, 0.0]) if abs(tangents[0][0]) < 0.9 else np.array([0.0, 1.0, 0.0])
    ey = up - tangents[0] * float(up @ tangents[0])
    ey /= max(float(np.linalg.norm(ey)), 1e-9)
    ex = np.cross(ey, tangents[0])
    ex /= max(float(np.linalg.norm(ex)), 1e-9)

    frames = [(ex, ey, tangents[0])]
    for i in range(1, n):
        a, b = tangents[i - 1], tangents[i]
        axis = np.cross(a, b)
        s = float(np.linalg.norm(axis))
        c = float(np.clip(a @ b, -1.0, 1.0))
        if s > 1e-9:
            axis /= s
            ey = ey * c + np.cross(axis, ey) * s + axis * float(axis @ ey) * (1.0 - c)
        ey = ey - b * float(ey @ b)
        ey /= max(float(np.linalg.norm(ey)), 1e-9)
        ex = np.cross(ey, b)
        ex /= max(float(np.linalg.norm(ex)), 1e-9)
        frames.append((ex, ey, b))
    return frames


def _organic_loft(
    kit,
    spine,
    radii,
    n=8,
    flutes=4,
    flute_amp=0.14,
    twist=0.85,
    phase=0.0,
    rib_amp=0.0,
    scale_x=1.0,
    scale_y=1.0,
    smooth=1,
    taper_tip=False,
    finish="bark",
    wear=0.78,
):
    """Watertight fluted/ribbed organic loft along a 3D spine using `kit.loft(..., closed_ends=False)`."""
    pts = [np.asarray(p, float) for p in spine]
    rads = [float(r) for r in radii]
    if taper_tip and len(pts) >= 2:
        t_end = pts[-1] - pts[-2]
        t_end /= max(float(np.linalg.norm(t_end)), 1e-9)
        pts.append(pts[-1] + t_end * max(0.014, rads[-1] * 0.50))
        rads.append(max(0.010, rads[-1] * 0.35))

    frames = _parallel_frames(pts)
    chord = pts[-1] - pts[0]
    if float(frames[0][2] @ chord) < 0.05:
        pts = pts[::-1]
        rads = rads[::-1]
        frames = _parallel_frames(pts)

    angles = np.linspace(0.0, 2.0 * math.pi, n, endpoint=False)
    rings = []
    m = len(pts)
    for idx, (pt, rad, (ex, ey, _)) in enumerate(zip(pts, rads, frames)):
        u = idx / max(m - 1, 1)
        tw = phase + twist * u
        rib_scale = 1.0 + (rib_amp * (1.0 if idx % 2 == 1 else -0.45) if rib_amp else 0.0)
        ring = []
        for th in angles:
            lobe = 1.0
            if flute_amp > 0.0:
                lobe += flute_amp * math.sin(flutes * th + tw)
                lobe += 0.42 * flute_amp * math.cos(max(2, flutes - 2) * th - 0.65 * tw)
            rr = max(0.008, rad * lobe * rib_scale)
            ring.append(pt + ex * (rr * scale_x * math.cos(th)) + ey * (rr * scale_y * math.sin(th)))
        rings.append(np.array(ring))

    return kit.loft(rings, closed_ends=False, smooth=smooth, finish=finish, wear=wear)


def _grime_fast(pieces, from_floor=0.35, under=0.42, amount=0.52, floor=0.0):
    """Cheap floor-up & underside grime painted directly into existing corners (zero mesh subdivision bloat)."""
    def paint(c):
        ragged = 0.68 + 0.64 * surface.noise(c.p, 3.0, 11)
        low = np.clip(1.0 - (c.p[:, 2] - floor) / max(from_floor, 1e-6), 0.0, 1.0) ** 1.3 if from_floor else 0.0
        a = np.clip(np.maximum(low * ragged, under * surface._step(0.2, 0.9, -c.n[:, 2])) * amount, 0.0, 0.88)
        c.color = surface._mix(c.color, surface.DIRT + c.color * 0.12, a)

    for piece in (pieces if isinstance(pieces, (list, tuple)) else [pieces]):
        piece.effects.append(paint)


def _shade_canopy(pieces):
    """Lush living botanical emerald-olive foliage shading (ZERO khaki-yellow wash!):
    deep pine-teal undersides (`0x18342B`), rich emerald-jade midtones (`0x39663A`), sunlit fresh
    olive-green upper leaves (`0x5E8C4E`, max mix 0.48), and a delicate warm golden-chartreuse
    sunset rim kiss (`0x8CB05C`, max mix 0.24) on the highest south-facing crests."""
    under_teal = surface.linear(0x10241D)
    emerald_mid = surface.linear(0x244A27)
    sun_olive = surface.linear(0x3D6A3B)
    sunset_kiss = surface.linear(0x6B9046)

    def paint(c):
        nz = c.n[:, 2]
        ny = c.n[:, 1]
        z = c.p[:, 2]
        mottle = 0.55 * surface.noise(c.p, 4.2, seed=17) + 0.45 * surface.noise(c.p, 8.8, seed=29)

        # Rich emerald-jade body midtones across sides and lower tiers so foliage reads lush & living.
        mid_mask = (1.0 - surface._step(0.45, 0.90, nz) * 0.6) * (0.45 + 0.45 * (1.0 - mottle))
        c.color = surface._mix(c.color, emerald_mid, np.clip(mid_mask * 0.52, 0.0, 0.52))

        # Sunlit fresh olive-green upper leaves (strictly capped at 0.48).
        up_mask = surface._step(0.20, 0.86, nz) * surface._step(1.38, 2.38, z)
        south_bias = surface._step(-0.35, 0.65, -ny) * 0.30 + 0.70
        olive_t = np.clip(up_mask * south_bias * (0.36 + 0.42 * mottle), 0.0, 0.48)
        c.color = surface._mix(c.color, sun_olive, olive_t)

        # Delicate warm golden-chartreuse sunset rim kiss on highest south-facing crests (capped at 0.24).
        rim_t = np.clip(
            surface._step(0.28, 0.88, nz)
            * surface._step(0.05, 0.80, -ny)
            * surface._step(1.98, 2.66, z)
            * (0.18 + 0.16 * mottle),
            0.0,
            0.24,
        )
        c.color = surface._mix(c.color, sunset_kiss, rim_t)

        # Deep pine-teal shaded undersides & lower leaf-pad bellies.
        under_t = np.clip(surface._step(-0.06, 0.65, -nz) * (0.66 + 0.24 * (1.0 - mottle)), 0.0, 0.76)
        c.color = surface._mix(c.color, under_teal, under_t)

    for piece in pieces:
        piece.effects.append(paint)


def _shade_bark(pieces):
    """Deepen root hollows & undersides while highlighting warm sun-struck southern bark ridges."""
    warm_ridge = surface.linear(0x8E6C4E)
    deep_crevice = surface.linear(0x251A13)

    def paint(c):
        grain = surface.noise(c.p * np.array([1.9, 1.9, 0.55]), 4.4, seed=7)
        south_up = surface._step(-0.1, 0.8, -c.n[:, 1] * 0.7 + c.n[:, 2] * 0.5)
        c.color = surface._mix(c.color, warm_ridge, np.clip(south_up * (0.24 + 0.30 * grain), 0.0, 0.45))
        shadow = np.clip(surface._step(0.1, 0.85, -c.n[:, 2]) * 0.55 + (1.0 - grain) * 0.25, 0.0, 0.64)
        c.color = surface._mix(c.color, deep_crevice, shadow)

    for piece in pieces:
        piece.effects.append(paint)


def _shade_resin(pieces):
    """Glossy surgical dark-oxblood brood-resin peristaltic ridge highlights & deep recessed sutures."""
    crest = surface.linear(0x802338)
    mid_oxblood = surface.linear(0x420E1C)
    trough = surface.linear(0x120308)

    def paint(c):
        mottle = surface.noise(c.p, 6.5, seed=31)
        c.color = surface._mix(c.color, mid_oxblood, np.clip(0.42 + 0.22 * mottle, 0.0, 0.62))
        up = surface._step(0.18, 0.90, c.n[:, 2] * 0.72 - c.n[:, 1] * 0.42)
        c.color = surface._mix(c.color, crest, np.clip(up * (0.44 + 0.16 * mottle), 0.0, 0.56))
        down = surface._step(0.06, 0.80, -c.n[:, 2])
        c.color = surface._mix(c.color, trough, np.clip(down * 0.68, 0.0, 0.68))

    for piece in pieces:
        piece.effects.append(paint)


# ------------------------------------------------------------------ 1. Basin, Breach & Groundcover


def _irrigation_basin_and_groundcover(kit):
    """Chamfered octagonal stone irrigation basin with intact North, West, East, and central South
    meridian keystone pier, wide front-facing SW maintenance breach & SE inspection gap, dislodged
    coping block with exposed brass dowel pins, wide rich soil & moss bed, and arching fern rosettes."""
    # 1a. Dark architectural `curb` plinth base spanning SOLID_TREE_BASIN (`Z = -0.02..0.11`).
    trench_floor = kit.plate(
        outline(_oct(2.26, 2.12, 0.64), 0),
        0.08,
        edge=0,
        finish="curb",
        at=(0, 0, -0.02),
        wear=0.35,
    )
    plinth = kit.plate(
        outline(_oct(2.32, 2.18, 0.68), 0),
        0.09,
        holes=[outline(_asym_oct_pts(WALL_RX_IN - 0.02, WALL_YS_IN + 0.02, WALL_YN_IN - 0.02, 0.26, 0.24), 0)],
        edge=0.014,
        finish="curb",
        at=(0, 0, 0.02),
        wear=0.75,
    )
    # Stepped low architectural North drainage curb terrace bridging `ly = 1.69..2.02` (`Z = 0.08..0.24`,
    # ray = 2.02 + 1.08*0.24 = 2.279 <= 2.32) so the north plinth reads as a tailored promenade step.
    north_step = kit.plate(
        outline([(-1.74, 1.64), (1.74, 1.64), (1.44, 2.02), (-1.44, 2.02)], 0),
        0.16,
        edge=0.012,
        finish="travertine",
        at=(0, 0, 0.08),
        wear=0.75,
    )
    _grime_fast([trench_floor, plinth, north_step], from_floor=0.18, under=0.35, amount=0.52)

    # 1b. Main intact `travertine` horseshoe basin wall (`Z = 0.08..0.46 m`):
    #     SE corner (`lx >= +1.46`) -> East -> NE -> North -> NW -> West -> upper SW chamfer (`lx <= -1.90`).
    wall_poly = _horseshoe_wall_poly(
        WALL_RX_OUT, WALL_YS_OUT, WALL_YN_OUT, WALL_CUT_S_OUT, WALL_CUT_N_OUT,
        WALL_RX_IN, WALL_YS_IN, WALL_YN_IN, WALL_CUT_S_IN, WALL_CUT_N_IN,
        se_start_x=1.46, sw_stop_x_out=-1.90, sw_stop_x_in=-1.74,
    )
    wall = kit.plate(
        outline(wall_poly, 0),
        0.38,
        edge=0.014,
        finish="travertine",
        at=(0, 0, 0.08),
        wear=0.76,
    )

    # Overhanging bevelled `travertine` leaning coping ledge (`Z = 0.44..0.53 m`, North ly <= 1.73 -> ray <= -18.20).
    coping_poly = _horseshoe_wall_poly(
        2.23, -2.10, 1.73, 0.58, 0.48,
        1.78, -1.68, 1.38, 0.25, 0.23,
        se_start_x=1.44, sw_stop_x_out=-1.92, sw_stop_x_in=-1.73,
    )
    coping = kit.plate(
        outline(coping_poly, 0),
        0.09,
        edge=0.018,
        finish="travertine",
        at=(0, 0, 0.44),
        wear=0.82,
    )

    # 1c. Crisp central South Meridian Keystone Pier (`lx = -0.34..+0.34`, supporting `_south_meridian_brace`).
    pier_wall = kit.plate(
        outline([(-0.34, WALL_YS_OUT), (0.34, WALL_YS_OUT), (0.34, WALL_YS_IN), (-0.34, WALL_YS_IN)], 0),
        0.38,
        edge=0.014,
        finish="travertine",
        at=(0, 0, 0.08),
        wear=0.78,
    )
    pier_coping = kit.plate(
        outline([(-0.37, -2.10), (0.37, -2.10), (0.37, -1.68), (-0.37, -1.68)], 0),
        0.09,
        edge=0.018,
        finish="travertine",
        at=(0, 0, 0.44),
        wear=0.84,
    )

    # 1d. Low pried-open South-West maintenance breach sill (`lx = -1.90..-0.34`, `Z = 0.08..0.18 m`)
    #     and South-East inspection gap sill (`lx = +0.34..+1.46`, `Z = 0.08..0.19 m`).
    sw_sill_poly = _sw_breach_sill_poly(
        WALL_RX_OUT, WALL_YS_OUT, WALL_CUT_S_OUT,
        WALL_RX_IN, WALL_YS_IN, WALL_CUT_S_IN,
        sw_start_x_out=-1.90, sw_start_x_in=-1.74, pier_west_x=-0.34,
    )
    sw_sill = kit.plate(
        outline(sw_sill_poly, 0),
        0.10,
        edge=0.012,
        finish="travertine",
        at=(0, 0, 0.08),
        wear=0.85,
    )
    se_sill = kit.plate(
        outline([(0.34, WALL_YS_OUT), (1.46, WALL_YS_OUT), (1.46, WALL_YS_IN), (0.34, WALL_YS_IN)], 0),
        0.11,
        edge=0.012,
        finish="travertine",
        at=(0, 0, 0.08),
        wear=0.85,
    )

    # Stepped chipped masonry shoulder ledges on the broken cheeks of the SW & SE breaches.
    chipped_ledges = [
        kit.plate(
            outline([(-0.56, -2.04), (-0.34, -2.04), (-0.34, -1.74), (-0.50, -1.76)], 0),
            0.09,
            edge=0.010,
            finish="travertine",
            at=(0, 0, 0.16),
            wear=0.88,
        ),
        kit.plate(
            outline([(0.34, -2.04), (0.52, -2.04), (0.48, -1.75), (0.34, -1.74)], 0),
            0.08,
            edge=0.010,
            finish="travertine",
            at=(0, 0, 0.17),
            wear=0.88,
        ),
        kit.plate(
            outline([(1.30, -2.04), (1.46, -2.04), (1.46, -1.74), (1.34, -1.75)], 0),
            0.09,
            edge=0.010,
            finish="travertine",
            at=(0, 0, 0.17),
            wear=0.88,
        ),
    ]

    # Exposed gleaming `brass` coping dowel pins protruding from the pried masonry cheeks!
    for px, side_dir in ((-0.36, -1.0), (0.36, 1.0), (1.44, -1.0)):
        for dy in (-1.96, -1.80):
            kit.drum(
                0.016,
                0.095,
                flange=0,
                n=8,
                finish="brass",
                at=(px + side_dir * 0.032, dy, 0.455),
                turn=(0, 90, 0),
                wear=0.92,
            )

    # Dark inner stone trench curb liner framing the recessed mechanical pipe channel.
    kit.plate(
        outline(_asym_oct_pts(WALL_RX_IN + 0.03, WALL_YS_IN - 0.03, WALL_YN_IN + 0.03, 0.27, 0.25), 0),
        0.08,
        holes=[outline(_asym_oct_pts(WALL_RX_IN - 0.08, WALL_YS_IN + 0.08, WALL_YN_IN - 0.08, 0.25, 0.23), 0)],
        edge=0,
        finish="curb",
        at=(0, 0, 0.05),
        wear=0.55,
    )

    # 1e. Fluted architectural facade trim on intact South keystone pier, SE corner, and E/W flanks.
    with kit.collect() as facade_trim:
        # Central South keystone pier fluted backing & twin vertical pilasters.
        kit.plate(rect(0.62, 0.045, 0), 0.26, edge=0, finish="curb", at=(0.0, -2.075, 0.145), wear=0.55)
        for fx in (-0.21, 0.0, 0.21):
            kit.plate(rect(0.11, 0.055, 0), 0.28, edge=0.008, finish="travertine", at=(fx, -2.095, 0.135), wear=0.80)
        # Decorative brass tie-plates flanking the central keystone pier coping seams.
        for sx in (-1, 1):
            kit.plate(rect(0.065, 0.40, 0), 0.020, edge=0.004, finish="brass", at=(sx * 0.28, -1.89, 0.518), wear=0.90)

        # Intact SE corner pilaster & fluted chamfer facade (facing south-east).
        kit.plate(rect(0.22, 0.10, 0), 0.35, edge=0.010, finish="travertine", at=(1.54, -2.00, 0.10), turn=22.5, wear=0.82)
        with kit.placed(at=(1.88, -1.78, 0.0), turn=45.0):
            kit.plate(rect(0.66, 0.042, 0), 0.26, edge=0, finish="curb", at=(0.0, -0.01, 0.145), wear=0.55)
            for dfx in (-0.21, 0.0, 0.21):
                kit.plate(rect(0.12, 0.052, 0), 0.28, edge=0.008, finish="travertine", at=(dfx, -0.032, 0.135), wear=0.78)
        kit.plate(rect(0.14, 0.40, 0), 0.022, edge=0.005, finish="brass", at=(1.54, -1.84, 0.518), turn=22.5, wear=0.88)

        # Subtle dark curb channel reveal along East & West lower wall faces.
        for sx in (-1, 1):
            kit.plate(rect(0.042, 1.95, 0), 0.24, edge=0, finish="curb", at=(sx * 2.175, -0.18, 0.15), wear=0.55)
            for fy in (-1.05, -0.60, -0.15, 0.30, 0.75):
                kit.plate(
                    rect(0.052, 0.15, 0),
                    0.26,
                    edge=0.008,
                    finish="travertine",
                    at=(sx * 2.192, fy, 0.14),
                    wear=0.78,
                )

    # 1f. Dislodged heavy `travertine` coping block (with exposed `brass` dowel pins!) resting
    #     shifted & tilted on the SW breach apron/ledge (strictly inside SOLID_TREE_BASIN:
    #     X in [-2.35, 2.35], Y in [-2.23, 2.23]) so a stranger instantly reads the pried coping!
    dislodged_parts = []
    with kit.placed(at=(-1.36, -1.82, 0.165), turn=(6.0, -7.0, 26.0)):
        slab = kit.plate(
            outline([(-0.42, -0.17), (0.44, -0.16), (0.40, 0.17), (-0.38, 0.18)], 0),
            0.105,
            edge=0.015,
            finish="travertine",
            at=(0.0, 0.0, 0.0),
            wear=0.88,
        )
        dislodged_parts.append(slab)
        # Exposed brushed-brass dowel pins sticking out of the slab's broken eastern end!
        for dy in (-0.075, 0.075):
            kit.drum(
                0.017,
                0.115,
                flange=0,
                n=8,
                finish="brass",
                at=(0.45, dy, 0.050),
                turn=(0, 90, 0),
                wear=0.92,
            )
        # Brass coping tie-strap still bolted across the tilted slab face.
        kit.plate(rect(0.095, 0.32, 0), 0.018, edge=0.004, finish="brass", at=(-0.18, 0.0, 0.096), wear=0.90)

    # Second smaller wedged `travertine` coping shard leaning against the SE inspection gap ledge.
    se_shard = kit.plate(
        outline([(-0.24, -0.13), (0.26, -0.11), (0.22, 0.12), (-0.20, 0.13)], 0),
        0.090,
        edge=0.012,
        finish="travertine",
        at=(0.94, -1.90, 0.145),
        turn=(-6.0, 9.0, -14.0),
        wear=0.88,
    )
    dislodged_parts.append(se_shard)

    _grime_fast(
        [wall, coping, pier_wall, pier_coping, sw_sill, se_sill]
        + chipped_ledges + facade_trim + dislodged_parts,
        from_floor=0.36,
        under=0.45,
        amount=0.52,
    )

    _soil_bed_and_root_mound(kit)
    _moss_cushions(kit)
    _fern_rosettes(kit)


def _soil_bed_and_root_mound(kit):
    """Wide sculpted dark earth bed (`rx ~ 1.64, ry ~ 1.46` on N/W/E, scalloped inward to `ry ~ 1.12`
    along the pried South/SW/SE header trench and pinched neatly around the 4 diagonal corner
    culvert collars) rising to the central root mound at (0.0, -0.46, 0.58)."""
    def _mound_ring(cx, cy, rx, ry_n, ry_s, z, n=20, amp=0.045, corner_pinch=0.11, phase=0.0):
        ang = np.linspace(0.0, 2.0 * math.pi, n, endpoint=False)
        pts = []
        for a in ang:
            ca, sa = math.cos(a), math.sin(a)
            w = 1.0 + amp * math.sin(3 * a + phase) + 0.50 * amp * math.cos(5 * a - phase)
            # Smoothly pinch inward at the 4 diagonal corners (45, 135, -135, -45 deg) to keep culvert collars crisp.
            diag = (math.sin(2.0 * a)) ** 2
            pinch = 1.0 - corner_pinch * diag
            # Scallop inward across the pried South/SW/SE trench (sa < -0.10) to expose header & resin grafts!
            south_t = max(0.0, min(1.0, (-sa - 0.08) / 0.65))
            ry_eff = ry_n * (1.0 - south_t) + ry_s * south_t
            rx_eff = rx * (1.0 - 0.14 * south_t)
            pts.append((cx + rx_eff * w * pinch * ca, cy + ry_eff * w * pinch * sa, z))
        return np.array(pts)

    bed_rings = [
        _mound_ring(0.0, -0.18, 1.66, 1.48, 1.14, 0.04, n=20, amp=0.030, corner_pinch=0.14, phase=0.2),
        _mound_ring(0.0, -0.20, 1.58, 1.40, 1.06, 0.16, n=20, amp=0.040, corner_pinch=0.13, phase=0.5),
        _mound_ring(0.0, -0.26, 1.36, 1.20, 0.94, 0.27, n=20, amp=0.055, corner_pinch=0.09, phase=0.9),
        _mound_ring(0.0, -0.35, 1.02, 0.92, 0.78, 0.38, n=20, amp=0.065, corner_pinch=0.04, phase=1.3),
        _mound_ring(0.0, -0.44, 0.62, 0.56, 0.52, 0.50, n=20, amp=0.055, corner_pinch=0.00, phase=1.8),
        _mound_ring(0.0, -0.46, 0.28, 0.25, 0.25, 0.58, n=20, amp=0.040, corner_pinch=0.00, phase=2.1),
    ]
    soil = kit.loft(bed_rings, closed_ends=False, smooth=1, finish="soil", wear=0.15)

    warm_soil = surface.linear(0x3B2B20)
    damp_soil = surface.linear(0x130F0C)

    def paint_soil(c):
        h = surface._step(0.12, 0.54, c.p[:, 2])
        n = surface.noise(c.p, 3.4, seed=5)
        c.color = surface._mix(c.color, warm_soil, np.clip(h * (0.34 + 0.42 * n), 0.0, 0.60))
        c.color = surface._mix(c.color, damp_soil, np.clip((1.0 - h) * 0.58, 0.0, 0.58))

    soil.effects.append(paint_soil)


def _moss_cushions(kit):
    """11 lush overlapping pillowy `moss` cushions blanketing the root buttresses and soil shoulders,
    leaving the pried South/SW/SE pipe trench cleanly framed."""
    specs = [
        # (cx, cy, zb, rx, ry, h, yaw, seed)
        (-0.56, -0.94, 0.25, 0.48, 0.34, 0.16, 18.0, 1),
        (0.56, -0.92, 0.25, 0.48, 0.34, 0.15, -20.0, 2),
        (0.02, -1.04, 0.22, 0.46, 0.30, 0.14, 4.0, 3),
        (-0.96, -0.44, 0.23, 0.52, 0.44, 0.16, 68.0, 4),
        (0.98, -0.38, 0.23, 0.52, 0.42, 0.15, -64.0, 5),
        (-1.26, 0.08, 0.18, 0.46, 0.42, 0.14, 34.0, 6),
        (1.24, 0.12, 0.18, 0.46, 0.40, 0.14, -36.0, 7),
        (-0.62, 0.54, 0.19, 0.56, 0.44, 0.15, 16.0, 8),
        (0.64, 0.52, 0.19, 0.56, 0.44, 0.15, -18.0, 9),
        (-0.04, 0.72, 0.18, 0.62, 0.42, 0.14, 6.0, 10),
        (0.22, -0.66, 0.40, 0.46, 0.34, 0.16, -12.0, 11),
    ]
    moss_pieces = []
    for cx, cy, zb, rx, ry, h, yaw, sd in specs:
        ang = np.linspace(0.0, 2.0 * math.pi, 10, endpoint=False)
        cyaw, syaw = math.cos(math.radians(yaw)), math.sin(math.radians(yaw))
        rings = []
        for r_fac, z_off in ((0.96, -0.02), (1.0, h * 0.42), (0.70, h * 0.86), (0.28, h)):
            pts = []
            for a in ang:
                w = 1.0 + 0.14 * math.sin(3 * a + sd * 1.7) + 0.07 * math.cos(2 * a - sd)
                lx = rx * r_fac * w * math.cos(a)
                ly = ry * r_fac * w * math.sin(a)
                pts.append((cx + lx * cyaw - ly * syaw, cy + lx * syaw + ly * cyaw, zb + z_off))
            rings.append(np.array(pts))
        moss_pieces.append(kit.loft(rings, closed_ends=False, smooth=1, finish="moss", wear=0.1))

    bright_moss = surface.linear(0x5A884B)
    deep_moss = surface.linear(0x18301F)

    def paint_moss(c):
        up = surface._step(0.22, 0.90, c.n[:, 2])
        m = surface.noise(c.p, 5.2, seed=13)
        c.color = surface._mix(c.color, bright_moss, np.clip(up * (0.28 + 0.38 * m), 0.0, 0.52))
        c.color = surface._mix(c.color, deep_moss, np.clip((1.0 - up) * 0.56, 0.0, 0.56))

    for p in moss_pieces:
        p.effects.append(paint_moss)


def _fern_frond(kit, length, width, arch_h, droop, curl=0.0, roll_deg=0.0, finish="foliage"):
    """Graceful 6-station arching conservatory fern frond with parabolic drooping spine,
    slight lateral curl, and scalloped pinnae width profile (`0.18 -> 0.45 -> 0.56 -> 0.48 -> 0.28 -> 0.05`)."""
    t_vals = (0.00, 0.20, 0.42, 0.64, 0.84, 1.00)
    w_facs = (0.18, 0.45, 0.56, 0.48, 0.28, 0.05)
    th_vals = (0.011, 0.015, 0.016, 0.013, 0.009, 0.005)
    roll = math.radians(roll_deg)

    rings = []
    for t, wf, th in zip(t_vals, w_facs, th_vals):
        x = length * t
        # Smooth upward spring near base, graceful crest around t=0.45, parabolic droop to tip.
        z = arch_h * math.sin(math.pi * (t ** 0.76)) - droop * (t ** 2.05)
        y_c = curl * length * (t ** 1.75)
        hw = width * wf
        # Slight V-blade cupping + progressive gentle lateral roll toward tip.
        ang = roll * t
        cr, sr = math.cos(ang), math.sin(ang)
        v_lift = hw * 0.14
        pts = [
            (x, y_c, z + th),
            (x, y_c - hw * cr, z + v_lift - hw * sr),
            (x, y_c, z - th),
            (x, y_c + hw * cr, z + v_lift + hw * sr),
        ]
        rings.append(np.array(pts))
    return kit.loft(rings, closed_ends=False, smooth=1, finish=finish, wear=0.10)


def _fern_rosettes(kit):
    """Lush multi-frond arching conservatory fern rosettes (7-9 fronds each) nestled into the
    intact W, NW, N, NE, and E soil pockets, plus 2 compact tufts tucked high on the south root
    shoulders — keeping the pried SW/SE pipe breach & resin manifold 100% unobstructed!"""
    clusters = [
        # (cx, cy, cz, scale, frond_count, seed)
        (-1.14, -0.34, 0.26, 1.06, 9, 11),  # West intact soil pocket
        (-0.82, 0.44, 0.24, 1.00, 8, 23),   # NW intact soil pocket
        (0.02, 0.58, 0.22, 0.96, 8, 37),    # North intact soil pocket (low & ray-safe)
        (0.84, 0.42, 0.24, 1.00, 8, 49),    # NE intact soil pocket
        (1.12, -0.26, 0.26, 1.04, 9, 61),   # East intact soil pocket
        (-0.56, -0.82, 0.31, 0.72, 6, 73),  # Compact SW root-shoulder tuft (strictly behind header)
        (0.58, -0.80, 0.31, 0.72, 6, 85),   # Compact SE root-shoulder tuft (strictly behind header)
    ]
    frond_pieces = []
    for cx, cy, cz, sc, count, sd in clusters:
        with kit.placed(at=(cx, cy, cz)):
            for i in range(count):
                outer = (i % 2 == 0)
                jitter = ((sd * 19 + i * 17) % 15) - 7.0
                ang = (360.0 * i / count) + jitter
                flen = (0.48 if outer else 0.34) * sc
                fwid = (0.145 if outer else 0.115) * sc
                farch = (0.21 if outer else 0.26) * sc
                fdroop = (0.17 if outer else 0.08) * sc
                curl = (0.11 if (i + sd) % 2 == 0 else -0.11) * (1.0 if outer else 0.6)
                roll = 14.0 if (i % 3 == 0) else (-12.0 if i % 3 == 1 else 4.0)
                pitch = 4.0 if outer else -10.0
                with kit.placed(at=(0, 0, 0.012), turn=(0.0, pitch, ang)):
                    frond_pieces.append(
                        _fern_frond(kit, flen, fwid, farch, fdroop, curl=curl, roll_deg=roll, finish="foliage")
                    )

    fern_tip = surface.linear(0x63944E)
    fern_mid = surface.linear(0x366136)
    fern_base = surface.linear(0x183424)

    def paint_ferns(c):
        up = surface._step(0.0, 0.85, c.n[:, 2])
        h = surface._step(0.24, 0.54, c.p[:, 2])
        c.color = surface._mix(c.color, fern_mid, np.full(len(c.p), 0.32))
        c.color = surface._mix(c.color, fern_tip, np.clip(up * h * 0.48, 0.0, 0.48))
        c.color = surface._mix(c.color, fern_base, np.clip((1.0 - up * 0.6 - h * 0.4) * 0.58, 0.0, 0.58))

    for p in frond_pieces:
        p.effects.append(paint_ferns)


# ------------------------------------------------------------------ 2. Greywater Header & Resin Taps


def _greywater_header_and_resin_taps(kit):
    """Circular shipboard brass greywater header ring, bolted flanges, forged steel clamps on curb
    blocks, brushed-brass spoked isolation handwheel valves (NO red paint), 4 mist-riser nozzles,
    and bold segmented dark-oxblood brood-resin manifold couplers with twin ribbed arteries diving
    cleanly into 4 prominent chamfered-corner sub-deck culvert collars."""
    hx, hy = HEADER_CENTER_LOCAL
    R = HEADER_RADIUS
    hz = HEADER_Z
    pipe_r = 0.056

    # 2a. Main circular `brass` greywater irrigation header ring.
    n_seg = 28
    ring_pts = [
        (hx + R * math.cos(2.0 * math.pi * i / n_seg), hy + R * math.sin(2.0 * math.pi * i / n_seg), hz)
        for i in range(n_seg)
    ]
    header = kit.sweep(
        round_bar(pipe_r, n=8),
        ring_pts,
        closed=True,
        chamfer=0,
        finish="brass",
        wear=0.88,
    )
    _grime_fast(header, from_floor=0.20, under=0.45, amount=0.28)

    # 2b. Compact bolted `brass`/`steel` pipe flange couplings around the header ring (clear of resin sleeves).
    for deg in (0, 82, 180, -90, -162, -18):
        rad = math.radians(deg)
        px, py = hx + R * math.cos(rad), hy + R * math.sin(rad)
        tx, ty = -math.sin(rad), math.cos(rad)
        m = shapes.along((px, py, hz), (px + tx, py + ty, hz))
        kit.lathe(
            [(0.0, -0.024), (0.092, -0.024), (0.092, 0.024), (0.0, 0.024)],
            sides=10,
            r=0,
            finish="brass",
            turn=m,
            wear=0.88,
        )
        kit.plate(
            circle(0.022, n=6),
            0.036,
            edge=0,
            finish="steel",
            at=(px, py, hz + 0.076),
            wear=0.86,
        )

    # 2c. 6 `steel` pipe clamps anchored into cast `curb` support blocks under the header ring.
    block_top = hz - pipe_r - 0.024
    for deg in (16, 114, 166, -160, -88, -22):
        rad = math.radians(deg)
        px, py = hx + R * math.cos(rad), hy + R * math.sin(rad)
        tang_deg = deg + 90.0
        kit.plate(
            rect(0.15, 0.22, 0),
            block_top - 0.03,
            edge=0.008,
            finish="curb",
            at=(px, py, 0.03),
            turn=tang_deg,
            wear=0.72,
        )
        with kit.placed(at=(px, py, hz), turn=tang_deg):
            kit.plate(
                rect(0.058, 0.152, 0),
                0.138,
                edge=0.005,
                finish="steel",
                at=(0.0, 0.0, -0.080),
                wear=0.86,
            )

    # 2d. Two authentic conservatory brushed-`brass` spoked isolation handwheel valves with `steel`
    #     hub nuts: one prominently exposed in the SE front breach trench (`-70 deg`), and one on
    #     the NW flank (`156 deg`).
    for deg in (-70.0, 156.0):
        rad = math.radians(deg)
        vx, vy = hx + R * math.cos(rad), hy + R * math.sin(rad)
        _isolation_valve(kit, (vx, vy, hz), yaw=deg + 90.0)

    # 2e. Four radial `brass` mist-riser nozzles aimed inward toward the root crown.
    for deg in (10.0, 174.0, -124.0, -28.0):
        rad = math.radians(deg)
        nx, ny = hx + R * math.cos(rad), hy + R * math.sin(rad)
        ix, iy = -math.cos(rad), -math.sin(rad)
        kit.lathe(
            [(0.0, 0.0), (0.068, 0.0), (0.064, 0.048), (0.026, 0.074), (0.0, 0.074)],
            sides=8,
            r=0,
            finish="brass",
            at=(nx, ny, hz + 0.01),
            wear=0.88,
        )
        kit.sweep(
            round_bar(0.020, n=6),
            [(nx, ny, hz + 0.06), (nx, ny, hz + 0.16), (nx + ix * 0.11, ny + iy * 0.11, hz + 0.215)],
            bend=0.04,
            chamfer=0,
            finish="brass",
            wear=0.88,
        )
        m_noz = shapes.along(
            (nx + ix * 0.09, ny + iy * 0.09, hz + 0.205),
            (nx + ix * 0.23, ny + iy * 0.23, hz + 0.275),
        )
        kit.lathe(
            [(0.0, 0.0), (0.026, 0.0), (0.040, 0.046), (0.0, 0.044)],
            sides=8,
            r=0,
            finish="brass",
            turn=m_noz,
            wear=0.90,
        )

    # 2f. Bold segmented peristaltic dark-oxblood brood-resin manifold couplers & twin ribbed
    #     arteries diving cleanly into 4 prominent chamfered-corner sub-deck culvert collars.
    _brood_resin_taps(kit, hx, hy, R, hz)


def _isolation_valve(kit, at, yaw=0.0):
    """Authentic conservatory cast-brass isolation valve bonnet + brushed-brass spoked handwheel
    with machined steel stem and hex hub nut (zero industrial red paint)."""
    with kit.placed(at=at, turn=yaw):
        # Cast brass valve body & tapered packing bonnet.
        kit.lathe(
            [
                (0.0, -0.058), (0.070, -0.058), (0.072, 0.060),
                (0.050, 0.108), (0.032, 0.158), (0.0, 0.158),
            ],
            sides=8,
            r=0,
            finish="brass",
            wear=0.88,
        )
        # Machined steel packing gland nut & rising threaded stem.
        kit.plate(circle(0.034, n=6), 0.036, edge=0, finish="steel", at=(0, 0, 0.138), wear=0.88)
        kit.drum(0.015, 0.078, flange=0, n=6, finish="steel", at=(0, 0, 0.188), wear=0.88)

        # Brushed-brass spoked handwheel + steel locking hex hub nut.
        with kit.placed(at=(0.0, 0.0, 0.212)):
            r_maj, r_min = 0.148, 0.020
            rim_prof = [
                (r_maj + r_min * math.cos(a), r_min * math.sin(a))
                for a in np.linspace(0.0, 2.0 * math.pi, 8, endpoint=False)
            ]
            kit.lathe(rim_prof, sides=14, r=0, finish="brass", wear=0.92)
            for i in range(4):
                ang = math.radians(i * 90 + 45)
                ca, sa = math.cos(ang), math.sin(ang)
                kit.sweep(
                    round_bar(0.012, n=6),
                    [(0.024 * ca, 0.024 * sa, 0.0), (0.142 * ca, 0.142 * sa, 0.0)],
                    chamfer=0,
                    finish="brass",
                    wear=0.90,
                )
            # Brass collar boss + machined steel hex hub nut on top.
            kit.lathe(
                [(0.0, -0.022), (0.034, -0.022), (0.032, 0.022), (0.0, 0.024)],
                sides=8,
                r=0,
                finish="brass",
                wear=0.90,
            )
            kit.plate(circle(0.024, n=6), 0.022, edge=0, finish="steel", at=(0.0, 0.0, 0.016), wear=0.90)


def _brood_resin_taps(kit, hx, hy, R, hz):
    """Bold segmented peristaltic dark-oxblood brood-resin manifold couplers (`radius 0.10-0.13 m`
    with 4 surgical suture ribs) at SW, S-SW, SE, NW, and NE brass header junctions, feeding twin
    ribbed dark-oxblood resin arteries (`radius 0.055-0.072 m`) cleanly into 4 prominent
    chamfered-corner `curb`/`dark` sub-deck canal culvert collars."""
    resin_pieces = []

    def _graft_sleeve(center_deg, arc_span=22.0, r_peak=0.126):
        """9-station segmented peristaltic manifold sleeve (4 pronounced surgical suture ribs)."""
        degs = np.linspace(center_deg - arc_span * 0.5, center_deg + arc_span * 0.5, 9)
        spine = [
            (hx + R * math.cos(math.radians(d)), hy + R * math.sin(math.radians(d)), hz)
            for d in degs
        ]
        r_mid = r_peak * 0.92
        r_pinch = r_peak * 0.72
        radii = [0.072, r_mid, r_pinch, r_peak, r_pinch * 1.03, r_peak, r_pinch, r_mid, 0.072]
        resin_pieces.append(
            _organic_loft(
                kit, spine, radii,
                n=10, flutes=5, flute_amp=0.055, twist=0.45,
                rib_amp=0.0, smooth=1, taper_tip=False,
                finish="resin", wear=0.76,
            )
        )

    def _ribbed_artery(p0, p1, p2, p3, r_base=0.064, phase=0.0):
        """7-station smooth quadratic-interpolated peristaltic ribbed dark-oxblood resin artery."""
        ctrl = [np.asarray(p, float) for p in (p0, p1, p2, p3)]
        spine = []
        radii = []
        for k in range(7):
            u = k / 6.0
            # Cubic Bezier interpolation for smooth organic curvature into culvert throat.
            om = 1.0 - u
            pt = (
                (om ** 3) * ctrl[0]
                + 3.0 * (om ** 2) * u * ctrl[1]
                + 3.0 * om * (u ** 2) * ctrl[2]
                + (u ** 3) * ctrl[3]
            )
            spine.append(pt)
            taper = 1.06 - 0.16 * u
            rib = 1.12 if (k % 2 == 1) else 0.90
            radii.append(r_base * taper * rib)
        resin_pieces.append(
            _organic_loft(
                kit, spine, radii,
                n=8, flutes=4, flute_amp=0.045, twist=0.55, phase=phase,
                rib_amp=0.0, smooth=1, taper_tip=False,
                finish="resin", wear=0.76,
            )
        )

    def _culvert_collar(sx, sy):
        """Prominent chamfered-corner cast `curb`/`dark` sub-deck canal culvert collar + dark throat."""
        # Cast `curb` octagonal masonry seating plinth around the canal drain throat.
        base_curb = kit.plate(
            circle(0.215, n=8),
            0.095,
            edge=0.010,
            finish="curb",
            at=(sx, sy, 0.04),
            wear=0.72,
        )
        # Heavy `dark` cast-iron flanged culvert collar.
        collar = kit.lathe(
            [
                (0.118, 0.04), (0.188, 0.04), (0.188, 0.150),
                (0.164, 0.184), (0.122, 0.184), (0.112, 0.132), (0.112, 0.04),
            ],
            sides=10,
            r=0,
            finish="dark",
            at=(sx, sy, 0.0),
            wear=0.72,
        )
        # Machined `steel` bolted clamping bezel ring.
        kit.lathe(
            [(0.128, 0.148), (0.194, 0.148), (0.194, 0.174), (0.128, 0.174)],
            sides=10,
            r=0,
            finish="steel",
            at=(sx, sy, 0.0),
            wear=0.86,
        )
        # Pitch-black abyssal throat plug beneath the diving resin arteries.
        plug = kit.plate(circle(0.120, n=10), 0.036, edge=0, finish="dark", at=(sx, sy, 0.05), wear=0)
        darken(plug, lambda p: np.ones(len(p)) * 0.97)
        _grime_fast([base_curb, collar], from_floor=0.16, under=0.35, amount=0.45)

    # Four prominent chamfered-corner sub-deck culvert collars:
    # SW & SE at exact `(±1.56, -1.44)` right inside the pried front breach corners!
    # NW & NE nestled cleanly inside the intact northern trench corners `(±1.54, +1.18)`.
    culverts = {
        "SW": (-1.56, -1.44),
        "SE": (1.56, -1.44),
        "NW": (-1.54, 1.18),
        "NE": (1.54, 1.18),
    }
    for cx_c, cy_c in culverts.values():
        _culvert_collar(cx_c, cy_c)

    # 1. SW primary breach sleeve (`-142 deg`) -> twin bold ribbed arteries diving into SW culvert.
    # 2. SE inspection-gap sleeve (`-46 deg`) -> twin bold ribbed arteries diving into SE culvert.
    # 3. NW flank sleeve (`138 deg`) -> twin ribbed arteries diving into NW culvert.
    # 4. NE flank sleeve (`42 deg`) -> twin ribbed arteries diving into NE culvert.
    corner_taps = [
        (-142.0, culverts["SW"], -1.0, 0.126, 0.068, 0.058, 22.0),
        (-46.0, culverts["SE"], 1.0, 0.124, 0.066, 0.056, 22.0),
        (138.0, culverts["NW"], 1.0, 0.114, 0.060, 0.055, 20.0),
        (42.0, culverts["NE"], -1.0, 0.114, 0.060, 0.055, 20.0),
    ]
    for idx, (deg, (sx, sy), lat_sign, bulge, r_a, r_b, span) in enumerate(corner_taps):
        _graft_sleeve(deg, arc_span=span, r_peak=bulge)
        rad = math.radians(deg)
        gx, gy = hx + R * math.cos(rad), hy + R * math.sin(rad)
        tx, ty = -math.sin(rad), math.cos(rad)

        for pair_idx, (t_off, r_art, arch_z) in enumerate(((-0.088, r_a, 0.37), (0.088, r_b, 0.32))):
            p0 = (gx + tx * t_off, gy + ty * t_off, hz + 0.015)
            p1 = (0.64 * p0[0] + 0.36 * sx + tx * t_off * 0.90, 0.64 * p0[1] + 0.36 * sy + ty * t_off * 0.90, arch_z)
            p2 = (sx + tx * t_off * 0.45 * lat_sign, sy + ty * t_off * 0.45 * lat_sign, 0.25 - 0.02 * pair_idx)
            p3 = (sx + tx * t_off * 0.32, sy + ty * t_off * 0.32, 0.065)
            _ribbed_artery(p0, p1, p2, p3, r_base=r_art, phase=idx * 1.3 + pair_idx * 2.1)

    # 5. Hero S-SW front breach peristaltic manifold coupler (`-106 deg`), dead-center in the wide
    #    pried-open SW stone breach facing the 54-deg camera! Feeds twin unmistakable dark-oxblood
    #    ribbed arteries sweeping west along the exposed SW breach trench into the SW culvert!
    _graft_sleeve(-106.0, arc_span=24.0, r_peak=0.130)
    rad_ssw = math.radians(-106.0)
    gx_s, gy_s = hx + R * math.cos(rad_ssw), hy + R * math.sin(rad_ssw)
    sx_sw, sy_sw = culverts["SW"]
    # Outer heroic sweeping artery hugging the front lip of the SW breach trench.
    _ribbed_artery(
        (gx_s - 0.06, gy_s - 0.04, hz + 0.02),
        (-0.88, -1.58, 0.30),
        (-1.32, -1.56, 0.25),
        (sx_sw + 0.03, sy_sw - 0.03, 0.065),
        r_base=0.070,
        phase=0.6,
    )
    # Companion inner peristaltic artery paralleling it slightly higher into the SW culvert.
    _ribbed_artery(
        (gx_s - 0.14, gy_s + 0.02, hz + 0.01),
        (-0.96, -1.48, 0.30),
        (-1.36, -1.48, 0.24),
        (sx_sw + 0.04, sy_sw + 0.03, 0.065),
        r_base=0.058,
        phase=2.4,
    )

    _shade_resin(resin_pieces)


# ------------------------------------------------------------------ 3. Great Botanical Tree


def _great_botanical_tree(kit):
    """Gnarled multi-stem olive/ficus heartwood tree: 7 sinuous fin-ridged buttress roots,
    braided 3-stem twisted trunk, visible forked structural boughs, and 15 airy horizontal
    emerald-olive bonsai/olive cloud-pad terraces cleanly cradled inside the 32-deg armillary
    ring (`>= 16 cm` air gap, zero ring clipping) with clear sight windows to trunk & manifold."""
    bark_pieces = []

    # 3a. 7 muscular sinuous fin-ridged buttress roots (`scale_y=1.35`) + 2 twisted surface toes.
    root_specs = [
        # South front sinuous hero buttress (curves gently toward central pier, staying clear of SW/SE breach taps)
        (
            [(0.04, -0.50, 0.84), (-0.06, -0.80, 0.60), (-0.12, -1.12, 0.38), (-0.04, -1.38, 0.24), (0.00, -1.50, 0.07)],
            [0.21, 0.165, 0.125, 0.088, 0.052], 0.3,
        ),
        # South-west sinuous gripping buttress hugging the mossy mound shoulder just inside the SW resin manifold
        (
            [(-0.14, -0.48, 0.82), (-0.42, -0.74, 0.58), (-0.76, -0.90, 0.40), (-1.04, -1.04, 0.28), (-1.18, -1.16, 0.08)],
            [0.20, 0.155, 0.118, 0.082, 0.048], 1.1,
        ),
        # South-east sinuous buttress curving over SE mound shoulder
        (
            [(0.18, -0.50, 0.82), (0.48, -0.74, 0.58), (0.82, -0.92, 0.40), (1.06, -1.06, 0.26), (1.20, -1.18, 0.08)],
            [0.19, 0.150, 0.115, 0.080, 0.048], 2.0,
        ),
        # West gripping buttress arching boldly over the west brass irrigation header
        (
            [(-0.18, -0.42, 0.80), (-0.54, -0.34, 0.54), (-0.98, -0.42, 0.38), (-1.38, -0.34, 0.35), (-1.54, -0.28, 0.10)],
            [0.18, 0.140, 0.105, 0.076, 0.046], 2.9,
        ),
        # East gripping buttress arching cleanly over the east brass irrigation header
        (
            [(0.18, -0.42, 0.80), (0.56, -0.44, 0.54), (1.00, -0.28, 0.38), (1.38, -0.24, 0.35), (1.52, -0.20, 0.10)],
            [0.18, 0.140, 0.105, 0.076, 0.046], 3.8,
        ),
        # North-west sinuous flank root
        (
            [(-0.10, -0.32, 0.78), (-0.40, -0.02, 0.52), (-0.64, 0.28, 0.34), (-0.92, 0.52, 0.20), (-1.08, 0.68, 0.07)],
            [0.17, 0.130, 0.096, 0.070, 0.044], 4.6,
        ),
        # North-east sinuous flank root
        (
            [(0.12, -0.32, 0.78), (0.36, 0.02, 0.52), (0.68, 0.24, 0.34), (0.92, 0.50, 0.20), (1.06, 0.64, 0.07)],
            [0.17, 0.130, 0.096, 0.070, 0.044], 5.4,
        ),
        # Secondary front-east twisted toe
        (
            [(0.14, -0.78, 0.52), (0.32, -1.04, 0.34), (0.44, -1.24, 0.20), (0.50, -1.34, 0.08)],
            [0.10, 0.078, 0.056, 0.034], 0.9,
        ),
        # North center root knuckle hugging the northern soil slope
        (
            [(0.00, -0.26, 0.74), (-0.06, 0.08, 0.48), (0.04, 0.40, 0.32), (0.02, 0.70, 0.18), (0.04, 0.84, 0.06)],
            [0.15, 0.115, 0.086, 0.060, 0.038], 3.1,
        ),
    ]
    for spine, radii, ph in root_specs:
        bark_pieces.append(
            _organic_loft(
                kit, spine, radii,
                n=8, flutes=4, flute_amp=0.16, twist=0.95, phase=ph,
                scale_x=0.84, scale_y=1.34, smooth=1, taper_tip=False,
                finish="bark", wear=0.82,
            )
        )

    # 3b. Braided, gnarled 3-stem olive/ficus heartwood trunk (`Z = 0.36..1.74 m`).
    trunk_stems = [
        # West-South bold spiraling heartwood stem
        (
            [
                (-0.18, -0.46, 0.36),
                (-0.28, -0.56, 0.74),
                (-0.14, -0.66, 1.12),
                (-0.22, -0.64, 1.44),
                (-0.26, -0.66, 1.70),
            ],
            [0.26, 0.22, 0.20, 0.18, 0.15],
            0.4, 1.6,
        ),
        # East-South front braided stem
        (
            [
                (0.20, -0.56, 0.36),
                (0.28, -0.64, 0.72),
                (0.16, -0.54, 1.10),
                (0.26, -0.60, 1.42),
                (0.22, -0.62, 1.70),
            ],
            [0.24, 0.205, 0.185, 0.168, 0.142],
            2.1, -1.5,
        ),
        # North-Center rear heartwood stem
        (
            [
                (0.00, -0.28, 0.36),
                (-0.06, -0.36, 0.74),
                (0.06, -0.46, 1.12),
                (-0.02, -0.54, 1.46),
                (-0.02, -0.62, 1.74),
            ],
            [0.22, 0.195, 0.178, 0.162, 0.138],
            4.2, 1.3,
        ),
    ]
    for spine, radii, ph, tw in trunk_stems:
        bark_pieces.append(
            _organic_loft(
                kit, spine, radii,
                n=10, flutes=5, flute_amp=0.17, twist=tw, phase=ph,
                smooth=1, taper_tip=False, finish="bark", wear=0.84,
            )
        )

    # 3c. Visible sweeping forked structural `bark` boughs reaching cleanly into EVERY bonsai cloud pad
    #     across all 3 tiers, framing open negative-space sight windows into the braided trunk!
    bough_specs = [
        # Tier 1: North & lower flank boughs
        # 1a. N-West low shelf bough -> (-0.48, +0.16, 1.44)
        (
            [(-0.06, -0.48, 1.42), (-0.28, -0.18, 1.46), (-0.48, 0.16, 1.44)],
            [0.105, 0.076, 0.048], 0.4,
        ),
        # 1b. N-East low shelf bough -> (+0.48, +0.14, 1.46)
        (
            [(0.06, -0.46, 1.42), (0.28, -0.18, 1.48), (0.48, 0.14, 1.46)],
            [0.105, 0.076, 0.048], 1.1,
        ),
        # 1c. NW mid-low shelf fork -> (-0.94, -0.22, 1.58)
        (
            [(-0.24, -0.60, 1.46), (-0.60, -0.42, 1.56), (-0.94, -0.22, 1.58)],
            [0.115, 0.082, 0.050], 1.8,
        ),
        # 1d. NE mid-low shelf fork -> (+0.94, -0.20, 1.60)
        (
            [(0.22, -0.58, 1.46), (0.60, -0.40, 1.58), (0.94, -0.20, 1.60)],
            [0.115, 0.082, 0.050], 2.5,
        ),
        # Tier 2: Sweeping outer wing & mid-step boughs
        # 2a. West outer wing bough -> (-1.04, -0.68, 1.86)
        (
            [(-0.24, -0.64, 1.54), (-0.58, -0.72, 1.72), (-0.86, -0.70, 1.82), (-1.04, -0.68, 1.86)],
            [0.132, 0.102, 0.074, 0.048], 3.1,
        ),
        # 2b. West inner step fork -> (-0.64, -0.46, 1.96)
        (
            [(-0.52, -0.66, 1.70), (-0.60, -0.56, 1.86), (-0.64, -0.46, 1.96)],
            [0.078, 0.058, 0.040], 3.7,
        ),
        # 2c. East outer wing bough -> (+1.04, -0.64, 1.88)
        (
            [(0.22, -0.60, 1.54), (0.58, -0.68, 1.74), (0.86, -0.66, 1.84), (1.04, -0.64, 1.88)],
            [0.132, 0.102, 0.074, 0.048], 4.2,
        ),
        # 2d. East inner step fork -> (+0.66, -0.44, 1.98)
        (
            [(0.52, -0.62, 1.72), (0.60, -0.52, 1.88), (0.66, -0.44, 1.98)],
            [0.078, 0.058, 0.040], 4.8,
        ),
        # 2e. North-Center rear depth bough -> (0.02, -0.22, 1.84)
        (
            [(-0.02, -0.54, 1.56), (0.00, -0.38, 1.72), (0.02, -0.22, 1.84)],
            [0.105, 0.076, 0.048], 5.3,
        ),
        # Tier 3: Dramatic open-V upper crown boughs (leaving a wide front sight window to the trunk!)
        # 3a. SW front-left upper bough -> (-0.82, -1.04, 2.16)
        (
            [(-0.22, -0.66, 1.64), (-0.46, -0.82, 1.88), (-0.68, -0.96, 2.06), (-0.82, -1.04, 2.16)],
            [0.122, 0.094, 0.068, 0.044], 0.9,
        ),
        # 3b. SE front-right upper bough -> (+0.84, -1.02, 2.18)
        (
            [(0.20, -0.62, 1.64), (0.46, -0.80, 1.90), (0.68, -0.94, 2.08), (0.84, -1.02, 2.18)],
            [0.122, 0.094, 0.068, 0.044], 1.7,
        ),
        # 3c. Upper-West shoulder fork -> (-0.46, -0.84, 2.34)
        (
            [(-0.34, -0.74, 1.84), (-0.42, -0.80, 2.12), (-0.46, -0.84, 2.34)],
            [0.088, 0.066, 0.042], 2.8,
        ),
        # 3d. Upper-East shoulder fork -> (+0.48, -0.82, 2.36)
        (
            [(0.34, -0.72, 1.86), (0.42, -0.78, 2.14), (0.48, -0.82, 2.36)],
            [0.088, 0.066, 0.042], 3.9,
        ),
        # 3e. Grand Apex central crown bough -> (-0.02, -1.06, 2.50)
        (
            [(-0.02, -0.62, 1.68), (0.04, -0.78, 1.98), (-0.04, -0.94, 2.28), (-0.02, -1.06, 2.50)],
            [0.126, 0.096, 0.070, 0.046], 5.1,
        ),
    ]
    for spine, radii, ph in bough_specs:
        bark_pieces.append(
            _organic_loft(
                kit, spine, radii,
                n=8, flutes=4, flute_amp=0.14, twist=0.90, phase=ph,
                smooth=1, taper_tip=True, finish="bark", wear=0.82,
            )
        )

    _shade_bark(bark_pieces)

    # 3d. 15 airy terraced bonsai/olive cloud pads (`finish="foliage"`):
    #     - Flat horizontal/slightly-tilted botanical cloud pads (`h_top = 0.11..0.145 m`, `h_bot = 0.055..0.075 m`)
    #     - 5-6 soft botanical leaf-spray lobes on 16 perimeter vertices
    #     - Strictly inside the tilted armillary ring with >= 16 cm air gap (`|lx| + rx <= 1.48 m` everywhere!)
    #     - Clear negative-space sight windows between front-left, front-right, and upper apex pads!
    cloud_pad_specs = [
        # (center_xyz, rx, ry, h_top, h_bot, tilt_x, tilt_y, yaw, seed)
        # Tier 1: Lower northern & flank shelves (`Z = 1.46..1.64`)
        ((-0.48, 0.16, 1.46), 0.36, 0.26, 0.115, 0.058, 5.0, 3.0, 14.0, 1),
        ((0.48, 0.14, 1.48), 0.36, 0.26, 0.115, 0.058, 5.0, -3.0, -16.0, 2),
        ((-0.94, -0.22, 1.60), 0.36, 0.27, 0.120, 0.060, 5.0, 4.0, 24.0, 3),
        ((0.94, -0.20, 1.62), 0.36, 0.27, 0.120, 0.060, 5.0, -4.0, -22.0, 4),
        # Tier 2: Mid spreading bonsai wing pads & rear depth shelf (`Z = 1.86..2.02`)
        ((-1.04, -0.68, 1.88), 0.36, 0.27, 0.128, 0.064, 6.0, 4.0, 18.0, 5),
        ((1.04, -0.64, 1.90), 0.36, 0.27, 0.128, 0.064, 6.0, -4.0, -18.0, 6),
        ((-0.64, -0.46, 1.98), 0.34, 0.25, 0.120, 0.060, 4.0, 3.0, -12.0, 7),
        ((0.66, -0.44, 2.00), 0.34, 0.25, 0.120, 0.060, 4.0, -3.0, 12.0, 8),
        ((0.02, -0.22, 1.86), 0.38, 0.26, 0.122, 0.060, 5.0, 0.0, 8.0, 9),
        # Tier 3: Upper airy bonsai crown pads with wide central front sight window (`Z = 2.18..2.62`)
        ((-0.82, -1.04, 2.18), 0.38, 0.28, 0.132, 0.066, 7.0, 4.0, -14.0, 10),
        ((0.84, -1.02, 2.20), 0.38, 0.28, 0.132, 0.066, 7.0, -4.0, 14.0, 11),
        ((-0.46, -0.84, 2.36), 0.34, 0.25, 0.128, 0.062, 6.0, 3.0, 20.0, 12),
        ((0.48, -0.82, 2.38), 0.34, 0.25, 0.128, 0.062, 6.0, -3.0, -20.0, 13),
        # Grand Apex layered double bonsai terrace (peaking cleanly at Z ~ 2.71 m, ray <= -18.30!)
        ((-0.02, -1.06, 2.52), 0.44, 0.30, 0.142, 0.068, 7.0, 0.0, 6.0, 14),
        ((0.18, -0.94, 2.61), 0.30, 0.24, 0.115, 0.056, 5.0, -3.0, 38.0, 15),
    ]
    canopy_pieces = []
    for ctr, rx, ry, ht, hb, tx, ty, yaw, sd in cloud_pad_specs:
        canopy_pieces.append(_foliage_cloud_pad(kit, ctr, rx, ry, ht, hb, tx, ty, yaw, sd))

    _assert_canopy_ring_clearance(canopy_pieces, min_gap=0.14)
    _shade_canopy(canopy_pieces)


def _assert_canopy_ring_clearance(canopy_pieces, min_gap=0.14):
    """Verify zero brass-ring-to-foliage clipping with at least `min_gap` air clearance from `R_in`."""
    rcx, rcy, rcz = RING_CENTER_LOCAL
    tilt_rad = math.radians(RING_TILT_DEG)
    ct, st = math.cos(tilt_rad), math.sin(tilt_rad)
    max_r = 0.0
    max_abs_x = 0.0
    for piece in canopy_pieces:
        # Local coords relative to landmark center (CX, CY, 0)
        v = piece.world_verts()
        lx = v[:, 0] - CX
        ly = v[:, 1] - CY
        lz = v[:, 2]
        max_abs_x = max(max_abs_x, float(np.max(np.abs(lx))))
        dy = ly - rcy
        dz = lz - rcz
        u = lx - rcx
        vp = dy * ct + dz * st
        r = np.sqrt(u * u + vp * vp)
        max_r = max(max_r, float(np.max(r)))
    inner_clear_limit = RING_R_IN - 0.022 - min_gap  # 1.68 - 0.022 - 0.14 = 1.518 m
    if max_r > inner_clear_limit:
        raise ValueError(
            f"Canopy cloud pad violates armillary ring clearance: max r_ring={max_r:.3f}m > {inner_clear_limit:.3f}m "
            f"(max |lx|={max_abs_x:.3f}m)"
        )
    print(
        f"  canopy armillary clearance verified: max_r={max_r:.3f}m <= {inner_clear_limit:.3f}m "
        f"(gap={(RING_R_IN - 0.022 - max_r) * 100:.1f} cm, max |lx|={max_abs_x:.3f}m)"
    )


def _foliage_cloud_pad(kit, center, rx, ry, h_top, h_bot, tilt_x, tilt_y, yaw, seed):
    """Crisp, airy, flatter horizontal bonsai/olive botanical cloud-pad terrace:
    5-6 soft botanical leaf-spray lobes on 16 perimeter vertices, shaded flat-concave underside,
    ruffled horizontal eave skirt, and gently layered crown dome (zero fat merged potatoes!)."""
    n = 16
    angles = np.linspace(0.0, 2.0 * math.pi, n, endpoint=False)
    p1 = seed * 1.37
    p2 = seed * 2.19
    p3 = seed * 0.83
    n_main = 5.0 if (seed % 2 == 0) else 6.0

    # 5 horizontal-biased terrace rings: flat-concave underside -> crisp ruffled eave -> layered dome -> crown cap.
    tiers = [
        (0.30, -h_bot * 0.55, 0.03, 0.000),
        (0.86, -h_bot * 0.92, 0.07, 0.012),
        (1.00, 0.00, 0.095, 0.018),
        (0.74, h_top * 0.64, 0.080, 0.014),
        (0.18, h_top * 1.00, 0.040, 0.004),
    ]
    rings = []
    for r_fac, z_off, amp, wz in tiers:
        pts = []
        for th in angles:
            # 5-6 soft botanical leaf-spray lobes + gentle asymmetry (max lobe <= 1.11 so clearance stays exact).
            lobe = (
                1.0
                + amp * 0.62 * math.sin(n_main * th + p1)
                + amp * 0.34 * math.cos(3.0 * th - p2)
                + amp * 0.18 * math.sin(2.0 * th + p3)
            )
            dz = wz * math.sin(n_main * th + p1) + 0.45 * wz * math.cos(3.0 * th + p2)
            pts.append((rx * r_fac * lobe * math.cos(th), ry * r_fac * lobe * math.sin(th), z_off + dz))
        rings.append(np.array(pts))

    with kit.placed(at=center, turn=(tilt_x, tilt_y, yaw)):
        return kit.loft(rings, closed_ends=False, smooth=1, finish="foliage", wear=0.10)


# ------------------------------------------------------------------ 4. Tilted 32-deg Sunset Armillary


def _sunset_armillary(kit):
    """Precision shipboard 32-deg north-tilted solar-horizon armillary cradling the tree:
    - East & West cast curb/brass gimbal trunnion pylons with graduated collars & steel pins
    - Low north brass anchor shoe & graceful curved south meridian arc brace
    - Twin concentric brushed-brass horizon rings + 12 radial spacers
    - Continuous inner `sunset` emitter ring + 9 open-framed faceted golden-rose solar emitter vanes
      (`group="sunset-ring"`) clearly shining toward both the foliage crown and the south camera!"""
    cx, cy, cz = RING_CENTER_LOCAL
    R_out = RING_R_OUT
    R_in = RING_R_IN

    # 4a. East & West Gimbal Trunnion Pylons (`lx = ±1.98, ly = -0.46, Z = 0.44..1.68 m`).
    for side in (-1, 1):
        _trunnion_pylon(kit, side, x_pylon=side * 1.98, y_pylon=cy, z_axis=cz, x_ring=side * R_out)

    # 4b. Low North `brass` Anchor Shoe cradling the dipping northmost arc (`ly ≈ +1.11, Z ≈ 0.58 m`).
    tilt_rad = math.radians(RING_TILT_DEG)
    north_y = cy + R_out * math.cos(tilt_rad)
    north_z = cz + R_out * math.sin(tilt_rad)
    _north_anchor_shoe(kit, north_y, north_z)

    # 4c. Graceful curved South `brass` Meridian Arc Brace anchored on the central keystone pier (`Y = -22.44`).
    south_y = cy - R_out * math.cos(tilt_rad)
    south_z = cz - R_out * math.sin(tilt_rad)
    _south_meridian_brace(kit, south_y, south_z)

    # 4d. Tilted Armillary Ring Assembly (`at=RING_CENTER_LOCAL, turn=(RING_TILT_DEG, 0, 0)`).
    with kit.placed(at=RING_CENTER_LOCAL, turn=(RING_TILT_DEG, 0, 0)):
        n_ring = 32
        ang_out = np.linspace(0.0, 2.0 * math.pi, n_ring, endpoint=False)

        # Outer brushed-`brass` chamfered structural ring (`R = 1.85 m`, sharp 6-pt bevelled profile `r=0`).
        out_sec = outline(
            [
                (-0.042, -0.046), (0.024, -0.056), (0.036, -0.034),
                (0.036, 0.034), (0.024, 0.056), (-0.042, 0.046),
            ],
            0,
        )
        out_path = [(R_out * math.cos(a), R_out * math.sin(a), 0.0) for a in ang_out]
        kit.sweep(out_sec, out_path, closed=True, up=(0, 0, 1), chamfer=0, finish="brass", wear=0.90)

        # Inner secondary brushed-`brass` horizon ring (`R = 1.68 m`).
        in_sec = outline([(-0.022, -0.028), (0.022, -0.028), (0.022, 0.028), (-0.022, 0.028)], 0)
        in_path = [(R_in * math.cos(a), R_in * math.sin(a), 0.0) for a in np.linspace(0.0, 2.0 * math.pi, 28, endpoint=False)]
        kit.sweep(in_sec, in_path, closed=True, up=(0, 0, 1), chamfer=0, finish="brass", wear=0.88)

        # 12 radial brushed-`brass` spacer struts joining inner & outer rings.
        for i in range(12):
            a = math.radians(i * 30.0)
            ca, sa = math.cos(a), math.sin(a)
            kit.sweep(
                outline(box(0.032, 0.042), 0),
                [(R_in * ca, R_in * sa, 0.0), (R_out * ca, R_out * sa, 0.0)],
                chamfer=0,
                finish="brass",
                wear=0.88,
            )

        # 8 machined calibration index cleats along the outer brass meridian rim (zero text).
        for deg in (15, 45, 75, 105, 135, 165, -165, -15):
            a = math.radians(deg)
            kit.plate(
                rect(0.042, 0.032, 0),
                0.084,
                edge=0,
                finish="brass",
                at=((R_out + 0.040) * math.cos(a), (R_out + 0.040) * math.sin(a), -0.042),
                turn=deg,
                wear=0.92,
            )

        # Continuous inner golden-rose `sunset` glow emitter ring proud on the upper/inner rim.
        R_glow = R_out - 0.046
        glow_sec = outline([(-0.016, -0.026), (0.024, -0.016), (0.024, 0.026), (-0.016, 0.034)], 0)
        glow_path = [(R_glow * math.cos(a), R_glow * math.sin(a), 0.008) for a in ang_out]
        kit.sweep(
            glow_sec,
            glow_path,
            closed=True,
            up=(0, 0, 1),
            chamfer=0,
            finish="sunset",
            group="sunset-ring",
            wear=0,
        )

        # 9 open-framed angled Fresnel solar emitter vanes arrayed across the elevated 112-deg southern crest.
        R_vane = 0.5 * (R_in + R_out)
        for deg in np.linspace(-146.0, -34.0, 9):
            _solar_emitter_vane(kit, float(deg), R_vane)


def _solar_emitter_vane(kit, deg, R_vane):
    """Open-framed faceted golden-rose solar emitter vane (`group="sunset-ring"`) mounted between
    the twin brass rings so its luminous prism catches both the tree crown and the 54-deg south camera."""
    rad = math.radians(deg)
    vx, vy = R_vane * math.cos(rad), R_vane * math.sin(rad)
    with kit.placed(at=(vx, vy, 0.0), turn=deg - 90.0):
        for sx in (-0.118, 0.118):
            kit.plate(
                rect(0.024, 0.195, 0),
                0.088,
                edge=0,
                finish="brass",
                at=(sx, 0.0, -0.022),
                wear=0.90,
            )

        with kit.placed(at=(0.0, 0.0, 0.048), turn=(20.0, 0.0, 0.0)):
            kit.plate(
                rect(0.255, 0.048, 0),
                0.020,
                edge=0,
                finish="brass",
                at=(0.0, 0.0, -0.046),
                wear=0.92,
            )
            kit.plate(
                rect(0.248, 0.030, 0),
                0.012,
                edge=0,
                finish="brass",
                at=(0.0, 0.018, 0.046),
                wear=0.92,
            )

            prism_yz = [
                (0.032, -0.026), (-0.034, -0.026), (-0.042, 0.008),
                (-0.014, 0.046), (0.024, 0.040), (0.038, 0.006),
            ]
            kit.sweep(
                outline(prism_yz, 0),
                [(-0.106, 0.0, 0.0), (0.106, 0.0, 0.0)],
                chamfer=0,
                finish="sunset",
                group="sunset-ring",
                wear=0,
            )

            kit.plate(
                rect(0.220, 0.012, 0),
                0.070,
                edge=0,
                finish="glass",
                at=(0.0, -0.062, -0.030),
                wear=0,
            )


def _trunnion_pylon(kit, side, x_pylon, y_pylon, z_axis, x_ring):
    """East/West gimbal trunnion pylon standing on the basin coping (`Z = 0.44..1.70 m`) with
    machined brass yoke, graduated degree-index collar, and steel trunnion axle pin."""
    with kit.placed(at=(x_pylon, y_pylon, 0.0)):
        shoe = kit.plate(
            rect(0.30, 0.44, 0),
            0.16,
            edge=0.012,
            finish="curb",
            at=(0.0, 0.0, 0.44),
            wear=0.78,
        )
        ped = kit.plate(
            rect(0.24, 0.34, 0),
            0.36,
            edge=0.012,
            finish="travertine",
            at=(0.0, 0.0, 0.56),
            wear=0.78,
        )
        _grime_fast([shoe, ped], from_floor=0.68, under=0.35, amount=0.35)
        kit.plate(rect(0.26, 0.36, 0), 0.045, edge=0.008, finish="brass", at=(0.0, 0.0, 0.90), wear=0.88)

        for sy in (-1, 1):
            kit.sweep(
                outline(box(0.095, 0.062), 0),
                [(0.0, sy * 0.125, 0.93), (0.0, sy * 0.065, 1.44), (0.0, sy * 0.045, z_axis)],
                bend=0.04,
                chamfer=0,
                finish="brass",
                wear=0.90,
            )
        kit.plate(rect(0.064, 0.14, 0), 0.48, edge=0, finish="dark", at=(0.0, 0.0, 0.96), wear=0.55)

        with kit.placed(at=(0.0, 0.0, z_axis), turn=(0, 90 * side, 0)):
            kit.lathe(
                [
                    (0.0, -0.10), (0.092, -0.10), (0.092, 0.075),
                    (0.120, 0.088), (0.120, 0.118), (0.078, 0.128), (0.0, 0.128),
                ],
                sides=12,
                r=0,
                finish="brass",
                wear=0.92,
            )
            kit.lathe(
                [(0.078, 0.112), (0.108, 0.112), (0.108, 0.130), (0.078, 0.130)],
                sides=12,
                r=0,
                finish="dark",
                wear=0.45,
            )
            pin_in = abs(x_pylon - x_ring) + 0.04
            kit.lathe(
                [
                    (0.0, -pin_in), (0.040, -pin_in), (0.040, 0.150),
                    (0.026, 0.160), (0.0, 0.160),
                ],
                sides=10,
                r=0,
                finish="steel",
                wear=0.88,
            )


def _north_anchor_shoe(kit, north_y, north_z):
    """Low north `brass` cradle shoe anchored in the northern trench supporting the dipping north arc."""
    with kit.placed(at=(0.0, north_y, 0.0)):
        base = kit.plate(rect(0.30, 0.22, 0), 0.25, edge=0.012, finish="curb", at=(0.0, 0.0, 0.05), wear=0.72)
        _grime_fast(base, from_floor=0.20, under=0.3, amount=0.48)
        kit.plate(rect(0.24, 0.18, 0), 0.055, edge=0.008, finish="brass", at=(0.0, 0.0, 0.28), wear=0.88)
        for sx in (-0.075, 0.075):
            kit.sweep(
                outline(box(0.048, 0.072), 0),
                [(sx, 0.01, 0.31), (sx, 0.00, north_z + 0.02)],
                chamfer=0,
                finish="brass",
                wear=0.90,
            )
        kit.drum(0.024, 0.24, flange=0.008, flange_width=0.018, n=8, finish="steel", at=(0.0, 0.0, north_z), turn=(0, 90, 0), wear=0.85)


def _south_meridian_brace(kit, south_y, south_z):
    """Graceful curved cast-brass astrolabe meridian support arc rising from the central South
    keystone pier coping ledge (`Y = -22.44`) to cradle the high elevated southern armillary crest."""
    foot_y = -1.90  # sits centered on the South keystone pier coping (-2.10..-1.68)
    kit.plate(rect(0.28, 0.22, 0), 0.08, edge=0.008, finish="curb", at=(0.0, foot_y, 0.48), wear=0.75)
    kit.plate(rect(0.20, 0.16, 0), 0.07, edge=0.008, finish="brass", at=(0.0, foot_y, 0.54), wear=0.88)

    arc_path = [
        (0.0, foot_y, 0.58),
        (0.0, foot_y - 0.14, 1.06),
        (0.0, south_y - 0.14, 1.62),
        (0.0, south_y - 0.08, 2.12),
        (0.0, south_y, south_z - 0.03),
    ]
    rib_sec = outline([(-0.028, -0.046), (0.028, -0.046), (0.028, 0.046), (-0.028, 0.046)], 0)
    kit.sweep(rib_sec, arc_path, bend=0.22, up=(0, -1, 0), chamfer=0, finish="brass", wear=0.90)

    kit.plate(rect(0.082, 0.118, 0), 0.068, edge=0, finish="steel", at=(0.0, south_y - 0.135, 1.56), wear=0.88)

    kit.plate(
        rect(0.18, 0.13, 0),
        0.055,
        edge=0.006,
        finish="brass",
        at=(0.0, south_y, south_z - 0.065),
        turn=(RING_TILT_DEG, 0, 0),
        wear=0.90,
    )
