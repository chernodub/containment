#!/usr/bin/env python3
"""Deterministic generator for public/assets/vfx/cel-vfx-atlas.png (2048x1024 RGBA).

MIT License — original stylized cel-graphic VFX flipbook atlas for Containment.
Runs under Blender's bundled Python (uses NumPy + stdlib zlib/struct PNG writer; zero pip deps):
    blender -b --factory-startup --python tools/assets/vfx/build_cel_flipbooks.py

Layout:
    2048 x 1024 RGBA, 16 cols x 8 rows = 128 cells.
    Each cell is 128 x 128 (124 x 124 usable interior + 2px color-bleed gutter).
    Evaluated at 3x supersampling (372 x 372 per frame) via analytical vector SDFs
    and downsampled with box filtering for razor-sharp, hand-drawn comic edges.

RGBA Channel Packing (every cell):
    R: Hot inner core band (hard cel mask)
    G: Midtone vivid elemental body band
    B: Shadow band (0.0..0.45) & bold outer ink outline + crease lines (0.55..1.0)
    A: Crisp anti-aliased graphic silhouette alpha with negative-space cutouts

8 Sequences (16 frames each):
    Row 0: FireBurst       — Sweeping S-curved flame tongues with teardrop cutouts
    Row 1: SmokeBillow     — Multi-lobed cel-inked billowing dust/soot clouds -> inked rings
    Row 2: SlashSmear      — Sweeping tapered curved smear arc + toothed tail & speed notches
    Row 3: ElectricVortex  — Swirling comic plasma sickle arcs with negative-space gaps
    Row 4: FrostShatter    — Faceted diamond crystal splinters & geometric frost arcs
    Row 5: CrackDecal      — Branching radial floor cracks / scorch crater fissures
    Row 6: ElectricCrack   — Jagged high-voltage lightning bolt bursts & star forks
    Row 7: ImpactFlash     — High-contrast comic starburst -> broken speed-lines & shock ring
"""

from __future__ import annotations

import hashlib
import json
import math
import struct
import time
import zlib
from pathlib import Path

import numpy as np

COLS = 16
ROWS = 8
CELL = 128
GUTTER = 2
INNER = CELL - 2 * GUTTER  # 124
SS = 3  # 3x supersampling (372 x 372 per frame)
S = INNER * SS

ATLAS_W = COLS * CELL  # 2048
ATLAS_H = ROWS * CELL  # 1024

REPO_ROOT = Path(__file__).resolve().parents[3]
OUT_PNG = REPO_ROOT / "public" / "assets" / "vfx" / "cel-vfx-atlas.png"
OUT_JSON = REPO_ROOT / "public" / "assets" / "vfx" / "cel-vfx-atlas.json"

STRIP_META = [
    {"row": 0, "name": "FireBurst", "frames": 16, "fps": 24, "loop": False},
    {"row": 1, "name": "SmokeBillow", "frames": 16, "fps": 20, "loop": False},
    {"row": 2, "name": "SlashSmear", "frames": 16, "fps": 24, "loop": False},
    {"row": 3, "name": "ElectricVortex", "frames": 16, "fps": 24, "loop": False},
    {"row": 4, "name": "FrostShatter", "frames": 16, "fps": 22, "loop": False},
    {"row": 5, "name": "CrackDecal", "frames": 16, "fps": 24, "loop": False},
    {"row": 6, "name": "ElectricCrack", "frames": 16, "fps": 24, "loop": False},
    {"row": 7, "name": "ImpactFlash", "frames": 16, "fps": 24, "loop": False},
]

# Precomputed normalized coordinate grid [-1, 1]^2 at 3x supersampling
_lin = (np.arange(S, dtype=np.float32) + 0.5) / S * 2.0 - 1.0
GX, GY = np.meshgrid(_lin, _lin)
GR = np.sqrt(GX * GX + GY * GY)
GA = np.arctan2(GY, GX)


def _hash(n: int) -> float:
    x = (n * 374761393 + 668265263) & 0xFFFFFFFF
    x = ((x ^ (x >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((x ^ (x >> 16)) & 0xFFFFFF) / float(0x1000000)


def _smoothstep(edge0: float, edge1: float, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - edge0) / (edge1 - edge0 + 1e-6), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def _ss_poly_ribbon(
    px: np.ndarray,
    py: np.ndarray,
    pts: list[tuple[float, float]],
    widths: list[float],
    dist_out: np.ndarray,
    t_out: np.ndarray,
) -> None:
    """Update min signed distance (d - width(t)) along a tapered polyline ribbon."""
    n = len(pts) - 1
    for i in range(n):
        ax, ay = pts[i]
        bx, by = pts[i + 1]
        vx, vy = bx - ax, by - ay
        l2 = vx * vx + vy * vy
        if l2 < 1e-8:
            continue
        inv_l2 = 1.0 / l2
        h = np.clip(((px - ax) * vx + (py - ay) * vy) * inv_l2, 0.0, 1.0)
        dx = px - (ax + vx * h)
        dy = py - (ay + vy * h)
        d = np.sqrt(dx * dx + dy * dy)
        w = widths[i] + (widths[i + 1] - widths[i]) * h
        sd = d - w
        mask = sd < dist_out
        dist_out[mask] = sd[mask]
        t_out[mask] = ((i + h) / n)[mask]


def _polyline_sdf_t(
    pts: list[tuple[float, float]],
    widths: list[float],
    px: np.ndarray = GX,
    py: np.ndarray = GY,
) -> tuple[np.ndarray, np.ndarray]:
    dist = np.full(px.shape, 9.0, dtype=np.float32)
    t_arr = np.zeros(px.shape, dtype=np.float32)
    _ss_poly_ribbon(px, py, pts, widths, dist, t_arr)
    return dist, t_arr


def _poly_sdf(verts: list[tuple[float, float]], px: np.ndarray = GX, py: np.ndarray = GY) -> np.ndarray:
    """Exact 2D polygon signed distance (negative inside)."""
    n = len(verts)
    vx = np.array([v[0] for v in verts], dtype=np.float32)
    vy = np.array([v[1] for v in verts], dtype=np.float32)
    d2 = np.full(px.shape, 99.0, dtype=np.float32)
    inside = np.zeros(px.shape, dtype=np.bool_)
    j = n - 1
    for i in range(n):
        ex = vx[j] - vx[i]
        ey = vy[j] - vy[i]
        wx = px - vx[i]
        wy = py - vy[i]
        denom = ex * ex + ey * ey + 1e-10
        h = np.clip((wx * ex + wy * ey) / denom, 0.0, 1.0)
        bx = wx - ex * h
        by = wy - ey * h
        d2 = np.minimum(d2, bx * bx + by * by)

        c1 = py >= vy[i]
        c2 = py < vy[j]
        c3 = (ex * wy) > (ey * wx)
        # Standard even-odd crossing
        cond = ((vy[i] > py) != (vy[j] > py)) & (
            px < (vx[j] - vx[i]) * (py - vy[i]) / (vy[j] - vy[i] + 1e-10) + vx[i]
        )
        inside ^= cond
        j = i
    d = np.sqrt(d2)
    return np.where(inside, -d, d)


def _bezier_points(
    p0: tuple[float, float],
    p1: tuple[float, float],
    p2: tuple[float, float],
    p3: tuple[float, float],
    steps: int = 16,
) -> list[tuple[float, float]]:
    pts = []
    for i in range(steps + 1):
        t = i / steps
        mt = 1.0 - t
        x = mt**3 * p0[0] + 3 * mt**2 * t * p1[0] + 3 * mt * t**2 * p2[0] + t**3 * p3[0]
        y = mt**3 * p0[1] + 3 * mt**2 * t * p1[1] + 3 * mt * t**2 * p2[1] + t**3 * p3[1]
        pts.append((x, y))
    return pts


def _rot(x: float, y: float, a: float) -> tuple[float, float]:
    c, s = math.cos(a), math.sin(a)
    return (x * c - y * s, x * s + y * c)


def _pack_cel(
    body_sd: np.ndarray,
    ink_w: float,
    mid_mask: np.ndarray,
    core_mask: np.ndarray,
    extra_ink: np.ndarray | None = None,
    shadow_band: np.ndarray | None = None,
) -> np.ndarray:
    """Pack analytical SDF masks into exact RGBA cel channels (float32 [0,1]).

    R: hot core
    G: midtone cel body
    B: 0.28 shadow band, 0.88 bold ink outline / crease
    A: silhouette alpha (zero outside ink rim)
    """
    aa = 2.0 / S
    # Silhouette includes the bold outer ink stroke
    alpha = 1.0 - _smoothstep(-aa, aa, body_sd)
    # Interior fill starts ink_w inside the outer contour
    inner_fill = 1.0 - _smoothstep(-ink_w - aa, -ink_w + aa, body_sd)
    ink_edge = np.clip(alpha - inner_fill, 0.0, 1.0)

    core = np.clip(core_mask * inner_fill, 0.0, 1.0)
    mid = np.clip(mid_mask * inner_fill * (1.0 - core * 0.0), 0.0, 1.0)
    shadow = np.zeros_like(alpha) if shadow_band is None else np.clip(shadow_band * inner_fill, 0.0, 1.0)

    b_chan = shadow * 0.36
    b_chan = np.maximum(b_chan, ink_edge * 0.92)
    if extra_ink is not None:
        b_chan = np.maximum(b_chan, np.clip(extra_ink, 0.0, 1.0) * inner_fill * 0.92)

    out = np.zeros((S, S, 4), dtype=np.float32)
    out[..., 0] = core * alpha
    out[..., 1] = mid * alpha
    out[..., 2] = np.clip(b_chan, 0.0, 1.0) * alpha
    out[..., 3] = alpha
    return out


def _downsample_with_gutter(ss_rgba: np.ndarray) -> np.ndarray:
    """Box-filter 3x supersampled cell to 124x124 + 2px RGB bleed gutter -> 128x128 uint8."""
    # Straight alpha downsample so premultiplied dark edges never bleed into RGB
    rgb = ss_rgba[..., :3]
    a = ss_rgba[..., 3:4]
    rgb_sum = rgb.reshape(INNER, SS, INNER, SS, 3).sum(axis=(1, 3))
    a_sum = a.reshape(INNER, SS, INNER, SS, 1).sum(axis=(1, 3))
    avg_a = a_sum / (SS * SS)
    avg_rgb = np.where(a_sum > 1e-4, rgb_sum / np.maximum(a_sum, 1e-4), 0.0)

    cell = np.zeros((CELL, CELL, 4), dtype=np.float32)
    cell[GUTTER:GUTTER + INNER, GUTTER:GUTTER + INNER, :3] = np.clip(avg_rgb, 0.0, 1.0)
    cell[GUTTER:GUTTER + INNER, GUTTER:GUTTER + INNER, 3:4] = np.clip(avg_a, 0.0, 1.0)

    # Bleed edge colors 2px into gutter while keeping alpha 0
    for g in range(GUTTER):
        cell[g, :, :3] = cell[GUTTER, :, :3]
        cell[CELL - 1 - g, :, :3] = cell[GUTTER + INNER - 1, :, :3]
    for g in range(GUTTER):
        cell[:, g, :3] = cell[:, GUTTER, :3]
        cell[:, CELL - 1 - g, :3] = cell[:, GUTTER + INNER - 1, :3]

    return np.clip(cell * 255.0 + 0.5, 0, 255).astype(np.uint8)


# ─────────────────────────────────────────────────────────────────────────────
# ROW 0: FireBurst — Sweeping S-curved Hades II flame tongues + negative space
# ─────────────────────────────────────────────────────────────────────────────
def render_fire_burst(f: int) -> np.ndarray:
    t = f / 15.0
    # Fast explosive expand, lingering licking curl-off
    grow = 1.0 - (1.0 - min(1.0, t * 2.1)) ** 3
    shrink = max(0.0, (t - 0.35) / 0.65)
    body_sd = np.full((S, S), 9.0, dtype=np.float32)
    core_sd = np.full((S, S), 9.0, dtype=np.float32)
    mid_sd = np.full((S, S), 9.0, dtype=np.float32)
    cut_sd = np.full((S, S), 9.0, dtype=np.float32)

    # Central fiery star burst (punches clean hollow opening near end)
    core_r = (0.36 * grow) * (1.0 - shrink * 0.88)
    lobe_ang = 5.0 * GA + t * 2.1 + 0.4
    central_wobble = 0.08 * np.sin(lobe_ang) + 0.04 * np.cos(7.0 * GA - t * 2.8)
    if t < 0.68:
        body_sd = np.minimum(body_sd, GR - (core_r + central_wobble))
        mid_sd = np.minimum(mid_sd, GR - (core_r * 0.88 + central_wobble * 0.72))
        core_sd = np.minimum(core_sd, GR - (core_r * 0.58 + central_wobble * 0.40))
    if t > 0.30:
        hole_r = 0.12 + (t - 0.30) * 0.72
        hole_wob = 0.06 * np.sin(5.0 * GA + 0.9 + t * 1.8)
        cut_sd = np.minimum(cut_sd, GR - (hole_r + hole_wob))

    # 5 wildly asymmetric sweeping hooked sickle flame tongues (target-pyro.png: 2 wide low sweeps + 1 high hook!)
    tongue_specs = [
        (math.pi * 0.50, 0.98, 0.225, 1.0, 0.72),   # towering central hook
        (math.pi * 0.08, 0.96, 0.205, -1.0, 0.64),  # wide right low sweep
        (math.pi * 0.92, 0.94, 0.205, 1.0, 0.66),   # wide left low sweep
        (math.pi * 0.28, 0.74, 0.155, 1.0, 0.52),   # upper-right lick
        (math.pi * 0.72, 0.76, 0.160, -1.0, 0.55),  # upper-left lick
    ]
    for i, (ang, h_reach, h_thick, curl_dir, c_amt) in enumerate(tongue_specs):
        reach = h_reach * (0.38 + 0.70 * grow) * (1.0 - 0.12 * shrink)
        r0 = 0.02 + 0.26 * shrink
        r1 = r0 + (reach - r0) * 0.38
        r2 = r0 + (reach - r0) * 0.76
        c1 = curl_dir * (0.28 + 0.22 * t)
        c2 = curl_dir * (c_amt + 0.28 * t)
        tip_ang = ang + c2 + curl_dir * 0.24
        p0 = _rot(r0, 0.0, ang)
        p1 = _rot(r1, 0.08 * curl_dir, ang + c1 * 0.42)
        p2 = _rot(r2, 0.11 * curl_dir, ang + c1)
        p3 = _rot(reach * 0.96, 0.0, tip_ang)
        pts = _bezier_points(p0, p1, p2, p3, 14)

        thick = h_thick * (1.0 - 0.62 * shrink)
        widths = []
        for s_i in range(len(pts)):
            u = s_i / (len(pts) - 1)
            w = thick * (math.sin(u * math.pi * 0.84 + 0.16) ** 0.66) * (1.0 - 0.84 * (u ** 1.4))
            widths.append(max(0.008, w))
        d, tt = _polyline_sdf_t(pts, widths)
        body_sd = np.minimum(body_sd, d)
        mid_sd = np.minimum(mid_sd, d + 0.026 * (1.0 - 0.32 * tt))
        core_sd = np.minimum(core_sd, d + 0.062 + 0.018 * tt)

        # Bold deck-colored teardrop negative-space cutout through each side curl & main hook!
        if 0.10 < t < 0.86 and i in (0, 1, 2):
            cp = pts[4]
            cp2 = pts[9]
            c_pts = [cp, ((cp[0] + cp2[0]) * 0.5, (cp[1] + cp2[1]) * 0.5), cp2]
            scale_c = 0.46 + 0.54 * min(1.0, t * 1.8)
            cw = [thick * 0.30 * scale_c, thick * 0.39 * scale_c, thick * 0.10]
            cd, _ = _polyline_sdf_t(c_pts, cw)
            cut_sd = np.minimum(cut_sd, cd)

    # Detached licking ember streaks on mid/late frames
    if t > 0.18:
        for i in range(10):
            ang = i * (2 * math.pi / 10) + 0.45 + t * 0.22
            rr = 0.38 + (0.52 + 0.09 * _hash(i + 50)) * t
            sr = max(0.010, (0.042 - 0.020 * _hash(i + 9)) * (1.0 - (t - 0.18) / 0.88))
            px, py = _rot(rr, 0.0, ang)
            tx, ty = _rot(rr - sr * 3.4, 0.0, ang - 0.12)
            d, _ = _polyline_sdf_t([(tx, ty), (px, py)], [0.005, sr])
            body_sd = np.minimum(body_sd, d)
            core_sd = np.minimum(core_sd, d + sr * 0.28)

    final_sd = np.maximum(body_sd, -cut_sd)
    ink_w = 0.030 + 0.008 * (1.0 - t)
    mid_mask = (mid_sd < 0.0).astype(np.float32)
    core_mask = ((core_sd < 0.0) & (final_sd < -ink_w * 0.72)).astype(np.float32)
    shadow = ((mid_sd >= 0.0) & (final_sd < -ink_w)).astype(np.float32)
    return _pack_cel(final_sd, ink_w, mid_mask, core_mask, shadow_band=shadow)


# ─────────────────────────────────────────────────────────────────────────────
# ROW 1: SmokeBillow — Multi-lobed cel-inked billowing clouds -> inked rings
# ─────────────────────────────────────────────────────────────────────────────
def render_smoke_billow(f: int) -> np.ndarray:
    t = f / 15.0
    expand = 1.0 - (1.0 - t) ** 2.3
    puff_scale = 0.38 + 0.56 * expand
    dissolve = max(0.0, (t - 0.42) / 0.58)

    body_sd = np.full((S, S), 9.0, dtype=np.float32)
    light_sd = np.full((S, S), 9.0, dtype=np.float32)
    crease_ink = np.zeros((S, S), dtype=np.float32)

    # Asymmetric billowing dust bank (solid chunky lobes splitting apart late — NO donut O-ring!)
    lobes = [
        (0.02, 0.04, 0.42, 0.08),
        (-0.34, -0.06, 0.31, 0.24),
        (0.36, -0.10, 0.33, 0.28),
        (-0.18, -0.32, 0.26, 0.36),
        (0.22, -0.28, 0.28, 0.32),
        (-0.30, 0.22, 0.24, 0.40),
        (0.28, 0.24, 0.26, 0.38),
        (-0.48, 0.08, 0.18, 0.44),
        (0.49, 0.05, 0.19, 0.42),
    ]
    for idx, (lx, ly, lr, drift) in enumerate(lobes):
        ang = math.atan2(ly, lx) + 0.16 * math.sin(idx * 2.1 + t * 1.8)
        cx = lx * puff_scale * 1.18 + math.cos(ang) * drift * t * 0.65
        cy = ly * puff_scale * 1.06 + math.sin(ang) * drift * t * 0.48 - 0.08 * t
        r = lr * (0.62 + 0.56 * expand) * (1.0 - 0.52 * dissolve)
        if r < 0.04:
            continue
        d = np.sqrt((GX - cx) ** 2 + (GY - cy) ** 2) - r
        body_sd = np.minimum(body_sd, d)

        # Sunlit upper-left crescent lobe shifted sharply for crisp 2-tone comic cloud cel shading
        dl = np.sqrt((GX - (cx - r * 0.28)) ** 2 + (GY - (cy - r * 0.30)) ** 2) - r * 0.84
        light_sd = np.minimum(light_sd, dl)

        # Bold internal comic curl crease inside overlapping dust billows
        if idx in (0, 1, 2, 3, 4) and t < 0.88:
            ring_d = np.abs(d + r * 0.24)
            arc_ang = np.arctan2(GY - cy, GX - cx)
            arc_mask = _smoothstep(0.18, 0.58, np.sin(arc_ang + idx * 1.5 - 0.7))
            crease = (1.0 - _smoothstep(0.0, 0.022, ring_d)) * arc_mask
            crease_ink = np.maximum(crease_ink, crease)

    # Only pinch off small scalloped negative gaps on late fade (never a big donut hole!)
    cut_sd = np.full((S, S), 9.0, dtype=np.float32)
    if t > 0.66:
        ht = (t - 0.66) / 0.34
        for ci, (hx, hy, hr) in enumerate([(0.05, 0.06, 0.22), (-0.22, -0.02, 0.14), (0.24, 0.02, 0.15)]):
            cut_sd = np.minimum(cut_sd, np.sqrt((GX - hx) ** 2 + (GY - hy) ** 2) - (0.04 + hr * ht))

    final_sd = np.maximum(body_sd, -cut_sd)
    ink_w = 0.030 + 0.006 * (1.0 - t)
    mid_mask = (light_sd < 0.03).astype(np.float32)
    core_mask = (light_sd < -0.14 * (1.0 - 0.45 * t)).astype(np.float32)
    shadow = (light_sd >= 0.03).astype(np.float32)
    return _pack_cel(final_sd, ink_w, mid_mask, core_mask, extra_ink=crease_ink, shadow_band=shadow)


# ─────────────────────────────────────────────────────────────────────────────
# ROW 2: SlashSmear — Razor 220° sweeping curved tapered smear + toothed trail
# ─────────────────────────────────────────────────────────────────────────────
def render_slash_smear(f: int) -> np.ndarray:
    t = f / 15.0
    # Arc head whips across quickly, tail chases & snaps out into speed-line slivers
    a_start = -2.3 + 2.8 * (t ** 1.35)
    a_end = -0.35 + 2.75 * (1.0 - (1.0 - min(1.0, t * 1.45)) ** 2.4)
    if a_end - a_start < 0.25:
        a_end = a_start + 0.25
    r_mid = 0.66 + 0.11 * t
    max_w = 0.27 * (1.0 - 0.65 * (t ** 1.45))

    n_seg = 26
    pts = []
    widths = []
    inner_pts = []
    inner_w = []
    for i in range(n_seg + 1):
        u = i / n_seg
        a = a_start + (a_end - a_start) * u
        rr = r_mid + 0.07 * math.sin(u * math.pi)
        pts.append((math.cos(a) * rr, math.sin(a) * rr * 0.90))
        tooth = 1.0 - 0.30 * abs(math.sin(u * 17.0 + t * 9.0)) * (1.0 - u)
        w = max_w * (u ** 0.62) * ((1.0 - u) ** 0.32) * 1.95 * tooth
        widths.append(max(0.007, w))
        inner_pts.append((math.cos(a) * (rr + w * 0.30), math.sin(a) * (rr + w * 0.30) * 0.90))
        inner_w.append(max(0.004, w * 0.50))

    body_sd, tt = _polyline_sdf_t(pts, widths)
    core_sd, _ = _polyline_sdf_t(inner_pts, inner_w)

    # Trailing speed-line notch streaks curving outside the main smear
    cut_sd = np.full((S, S), 9.0, dtype=np.float32)
    for k in range(2):
        na0 = a_start + (a_end - a_start) * (0.14 + k * 0.22)
        na1 = na0 + (a_end - a_start) * 0.28
        nr = r_mid - 0.055 + k * 0.095
        npts = [(math.cos(na0 + (na1 - na0) * s / 6) * nr, math.sin(na0 + (na1 - na0) * s / 6) * nr * 0.92) for s in range(7)]
        nw = [0.006, 0.022, 0.026, 0.024, 0.018, 0.010, 0.004]
        nd, _ = _polyline_sdf_t(npts, nw)
        cut_sd = np.minimum(cut_sd, nd)

    # Extra detached razor outer echo stroke (matches target-cryo & target-ordnance sweeps!)
    echo_a0 = a_start + (a_end - a_start) * 0.15
    echo_a1 = a_end - 0.12
    if echo_a1 > echo_a0:
        er = r_mid + max_w + 0.10
        epts = [(math.cos(echo_a0 + (echo_a1 - echo_a0) * s / 12) * er, math.sin(echo_a0 + (echo_a1 - echo_a0) * s / 12) * er * 0.92) for s in range(13)]
        ew = [max(0.005, 0.026 * math.sin(math.pi * s / 12) * (1.0 - 0.45 * t)) for s in range(13)]
        ed, _ = _polyline_sdf_t(epts, ew)
        body_sd = np.minimum(body_sd, ed)
        core_sd = np.minimum(core_sd, ed + 0.008)

    final_sd = np.maximum(body_sd, -cut_sd)
    ink_w = 0.019
    mid_mask = (tt > 0.10).astype(np.float32)
    core_mask = (core_sd < 0.0).astype(np.float32)
    shadow = (tt <= 0.10).astype(np.float32)
    return _pack_cel(final_sd, ink_w, mid_mask, core_mask, shadow_band=shadow)


# ─────────────────────────────────────────────────────────────────────────────
# ROW 3: ElectricVortex — Swirling comic plasma sickle arcs (target-arc.png)
# ─────────────────────────────────────────────────────────────────────────────
def render_electric_vortex(f: int) -> np.ndarray:
    t = f / 15.0
    spin = t * math.pi * 2.1
    grow = 0.45 + 0.55 * (1.0 - (1.0 - min(1.0, t * 2.2)) ** 2)
    fade = max(0.0, (t - 0.55) / 0.45)

    body_sd = np.full((S, S), 9.0, dtype=np.float32)
    core_sd = np.full((S, S), 9.0, dtype=np.float32)

    n_arcs = 6
    for i in range(n_arcs):
        base_a = i * (2 * math.pi / n_arcs) + spin + 0.3 * math.sin(i * 1.7)
        arc_len = (1.15 + 0.45 * _hash(i * 13 + 5)) * (1.0 - 0.35 * fade)
        r_in = (0.18 + 0.16 * (i % 3)) * grow + 0.15 * fade
        r_out = r_in + (0.44 + 0.14 * _hash(i + 20)) * grow
        pts = []
        widths = []
        steps = 12
        for s_i in range(steps + 1):
            u = s_i / steps
            a = base_a + u * arc_len
            rr = r_in + (r_out - r_in) * (u ** 0.85)
            # Subtle comic electric kink
            if 0 < s_i < steps and s_i % 3 == 0:
                rr += (0.032 if (s_i + i + f) % 2 == 0 else -0.028)
            pts.append((math.cos(a) * rr, math.sin(a) * rr))
            w = (0.125 - 0.018 * (i % 2)) * (math.sin(u * math.pi) ** 0.68) * (1.0 - 0.55 * fade)
            widths.append(max(0.007, w))
        d, tt = _polyline_sdf_t(pts, widths)
        body_sd = np.minimum(body_sd, d)
        core_sd = np.minimum(core_sd, d + widths[steps // 2] * 0.52)

    # Outer broken thin plasma speed crescent rings
    for j in range(4):
        ja = j * math.pi * 0.5 - spin * 0.65 + 0.4
        jr = (0.76 + 0.12 * (j % 2)) * grow
        jpts = [(math.cos(ja + 0.85 * s / 7) * jr, math.sin(ja + 0.85 * s / 7) * jr) for s in range(8)]
        jw = [max(0.005, 0.036 * math.sin(math.pi * s / 7) * (1.0 - fade * 0.68)) for s in range(8)]
        jd, _ = _polyline_sdf_t(jpts, jw)
        body_sd = np.minimum(body_sd, jd)
        core_sd = np.minimum(core_sd, jd + 0.011)

    ink_w = 0.018
    mid_mask = (body_sd < -ink_w * 0.8).astype(np.float32)
    core_mask = (core_sd < 0.0).astype(np.float32)
    shadow = ((body_sd < -ink_w) & (core_sd > 0.032)).astype(np.float32)
    return _pack_cel(body_sd, ink_w, mid_mask, core_mask, shadow_band=shadow)


# ─────────────────────────────────────────────────────────────────────────────
# ROW 4: FrostShatter — Faceted diamond crystal splinters & shatter arcs
# ─────────────────────────────────────────────────────────────────────────────
def render_frost_shatter(f: int) -> np.ndarray:
    t = f / 15.0
    burst = 1.0 - (1.0 - min(1.0, t * 2.4)) ** 3
    drift = max(0.0, t - 0.18) / 0.82
    fade = max(0.0, (t - 0.50) / 0.50)

    body_sd = np.full((S, S), 9.0, dtype=np.float32)
    core_sd = np.full((S, S), 9.0, dtype=np.float32)
    shadow_mask = np.zeros((S, S), dtype=np.float32)
    crease_ink = np.zeros((S, S), dtype=np.float32)

    # 8 radial diamond crystal spikes (2 tall hero spears + 6 flanking blades, target-cryo.png!)
    n_shards = 8
    for i in range(n_shards):
        ang = i * (2 * math.pi / n_shards) - math.pi * 0.5 + 0.14 * math.sin(i * 3.1)
        is_hero = i in (0, 4)
        base_r = (0.02 if is_hero else 0.08) + drift * (0.40 + 0.16 * _hash(i * 7 + 1))
        length = (0.74 if is_hero else 0.44 + 0.14 * _hash(i * 5 + 2)) * (0.38 + 0.68 * burst) * (1.0 - 0.50 * fade)
        half_w = (0.17 if is_hero else 0.115) * (1.0 - 0.44 * fade)
        if length < 0.05:
            continue

        # Build asymmetric diamond polygon in local shard coords -> rotate
        p_back = _rot(base_r, 0.0, ang)
        p_left = _rot(base_r + length * 0.38, half_w, ang)
        p_tip = _rot(base_r + length, 0.0, ang)
        p_right = _rot(base_r + length * 0.42, -half_w * 0.92, ang)
        sd = _poly_sdf([p_back, p_left, p_tip, p_right])
        inside = sd < 0.0
        body_sd = np.minimum(body_sd, sd)

        # Hard facet ridge line dividing lit half (core) from shadow half (deep)
        ridge_d, _ = _polyline_sdf_t([p_back, p_tip], [0.008, 0.004])
        crease_ink = np.maximum(crease_ink, (1.0 - _smoothstep(0.0, 0.012, ridge_d)) * inside)
        # Signed distance to center axis in shard local frame for crisp 2-plane facet split
        ca, sa = math.cos(-ang), math.sin(-ang)
        ly = GX * sa + GY * ca
        lit_half = (ly > 0.0) & inside
        dark_half = (ly <= 0.0) & inside
        core_sd = np.where(lit_half & (sd < -0.025), np.minimum(core_sd, -0.02), core_sd)
        shadow_mask = np.where(dark_half, 1.0, shadow_mask)

    # Secondary flying cut diamond chips
    for j in range(10):
        ang = j * (2 * math.pi / 10) + 0.31
        rr = 0.28 + (0.64 + 0.10 * _hash(j + 41)) * burst
        sz = max(0.015, (0.068 - 0.02 * _hash(j + 77)) * (1.0 - 0.72 * fade))
        if rr > 0.96:
            continue
        cx, cy = math.cos(ang) * rr, math.sin(ang) * rr
        a2 = ang + 0.4 + t * 1.4
        pts = [
            (cx + math.cos(a2) * sz * 1.35, cy + math.sin(a2) * sz * 1.35),
            (cx + math.cos(a2 + 1.6) * sz * 0.7, cy + math.sin(a2 + 1.6) * sz * 0.7),
            (cx + math.cos(a2 + 3.14) * sz * 1.1, cy + math.sin(a2 + 3.14) * sz * 1.1),
            (cx + math.cos(a2 + 4.7) * sz * 0.65, cy + math.sin(a2 + 4.7) * sz * 0.65),
        ]
        sd = _poly_sdf(pts)
        body_sd = np.minimum(body_sd, sd)
        core_sd = np.minimum(core_sd, sd + sz * 0.38)

    # Broken geometric outer frost sweep arcs
    if 0.06 < t < 0.88:
        for k in range(3):
            ka = k * (2 * math.pi / 3) + 0.45 + t * 0.35
            kr = 0.44 + 0.44 * burst
            kpts = [(math.cos(ka + 0.9 * s / 6) * kr, math.sin(ka + 0.9 * s / 6) * kr) for s in range(7)]
            kw = [max(0.004, 0.022 * math.sin(math.pi * s / 6) * (1.0 - fade)) for s in range(7)]
            kd, _ = _polyline_sdf_t(kpts, kw)
            body_sd = np.minimum(body_sd, kd)
            core_sd = np.minimum(core_sd, kd + 0.005)

    ink_w = 0.019
    mid_mask = (body_sd < -ink_w * 0.8).astype(np.float32)
    core_mask = (core_sd < 0.0).astype(np.float32)
    return _pack_cel(body_sd, ink_w, mid_mask, core_mask, extra_ink=crease_ink, shadow_band=shadow_mask)


# ─────────────────────────────────────────────────────────────────────────────
# ROW 5: CrackDecal — Bold branching radial floor cracks & crater fissures
# ─────────────────────────────────────────────────────────────────────────────
def render_crack_decal(f: int) -> np.ndarray:
    t = f / 15.0
    # Propagate rapidly (frames 0..4), hold crisp crater (4..11), taper off (11..15)
    grow = min(1.0, (t / 0.30) ** 0.72) if t < 0.30 else 1.0
    fade_w = 1.0 if t < 0.68 else max(0.18, 1.0 - (t - 0.68) / 0.34)
    core_fade = max(0.0, 1.0 - t * 1.45)

    body_sd = np.full((S, S), 9.0, dtype=np.float32)
    core_sd = np.full((S, S), 9.0, dtype=np.float32)

    # Jagged asymmetric fractured crater core (NO round coin!)
    pit_r = (0.11 + 0.08 * grow) * (0.86 + 0.14 * fade_w)
    pit_verts = [
        (math.cos(i * math.pi / 5) * (pit_r * (1.45 if i % 2 == 0 else 0.55) + 0.04 * (_hash(i * 13 + 7) - 0.5)),
         math.sin(i * math.pi / 5) * (pit_r * (1.45 if i % 2 == 0 else 0.55) + 0.04 * (_hash(i * 13 + 7) - 0.5)))
        for i in range(10)
    ]
    pit_sd = _poly_sdf(pit_verts)
    body_sd = np.minimum(body_sd, pit_sd)
    if core_fade > 0.05:
        core_sd = np.minimum(core_sd, pit_sd + 0.038 + 0.04 * (1.0 - core_fade))

    # 10 primary jagged radial fissures + heavy branching forks (target-ordnance.png / target-pyro.png!)
    n_rays = 10
    for i in range(n_rays):
        base_a = i * (2 * math.pi / n_rays) + 0.28 * (_hash(i * 11 + 3) - 0.5)
        max_len = (0.74 + 0.24 * _hash(i * 17 + 9)) * grow
        steps = 6
        pts = [(0.0, 0.0)]
        widths = [0.092 * fade_w]
        cur_a = base_a
        for s_i in range(1, steps + 1):
            u = s_i / steps
            rr = max_len * u
            cur_a += 0.24 * (_hash(i * 31 + s_i * 7) - 0.5)
            pts.append((math.cos(cur_a) * rr, math.sin(cur_a) * rr))
            widths.append(max(0.006, 0.078 * ((1.0 - u) ** 1.05) * fade_w))
        d, tt = _polyline_sdf_t(pts, widths)
        body_sd = np.minimum(body_sd, d)
        if core_fade > 0.05:
            cw = [w * 0.48 * core_fade for w in widths]
            cd, _ = _polyline_sdf_t(pts, cw)
            core_sd = np.minimum(core_sd, cd)

        # Secondary branching fork off step 2 or 3
        if grow > 0.30:
            fp_idx = 2 if i % 2 == 0 else 3
            fx0, fy0 = pts[fp_idx]
            f_dir = 1.0 if i % 2 == 0 else -1.0
            fa1 = base_a + f_dir * 0.62
            fa2 = fa1 + f_dir * 0.28
            fl = 0.26 + 0.16 * _hash(i * 23 + 5)
            fpts = [
                (fx0, fy0),
                (fx0 + math.cos(fa1) * fl * 0.55 * grow, fy0 + math.sin(fa1) * fl * 0.55 * grow),
                (fx0 + math.cos(fa2) * fl * grow, fy0 + math.sin(fa2) * fl * grow),
            ]
            fw = [0.040 * fade_w, 0.024 * fade_w, 0.006 * fade_w]
            fd, _ = _polyline_sdf_t(fpts, fw)
            body_sd = np.minimum(body_sd, fd)

    # Outer concentric crater fracture dashes
    if grow > 0.55:
        for k in range(5):
            ka = k * (2 * math.pi / 5) + 0.35
            kr = 0.38 + 0.06 * _hash(k + 88)
            kpts = [(math.cos(ka + 0.42 * s / 3) * kr, math.sin(ka + 0.42 * s / 3) * kr) for s in range(4)]
            kw = [0.008 * fade_w, 0.024 * fade_w, 0.022 * fade_w, 0.007 * fade_w]
            kd, _ = _polyline_sdf_t(kpts, kw)
            body_sd = np.minimum(body_sd, kd)

    ink_w = 0.018
    inner_lip = (body_sd < -ink_w * 0.85).astype(np.float32)
    core_mask = (core_sd < 0.0).astype(np.float32) * (core_fade > 0.05)
    # Shadow fills the crack channel so cracks read bold & black even on bright grey deck!
    shadow = np.ones((S, S), dtype=np.float32) * 0.85
    mid_mask = inner_lip * (0.28 + 0.72 * core_fade)
    return _pack_cel(body_sd, ink_w, mid_mask, core_mask, shadow_band=shadow)


# ─────────────────────────────────────────────────────────────────────────────
# ROW 6: ElectricCrack — Jagged comic lightning bolt bursts (target-arc.png)
# ─────────────────────────────────────────────────────────────────────────────
def render_electric_crack(f: int) -> np.ndarray:
    t = f / 15.0
    # Stepped comic lightning redraws aggressively every frame with deterministic seed
    seed = f * 101 + 17
    fade = 1.0 if t < 0.62 else max(0.0, (1.0 - t) / 0.38)
    thick_scale = 0.55 + 0.55 * fade

    body_sd = np.full((S, S), 9.0, dtype=np.float32)
    core_sd = np.full((S, S), 9.0, dtype=np.float32)

    # Blinding jagged center star nucleus
    star_r = (0.18 + 0.08 * math.sin(f * 1.9)) * thick_scale
    star_verts = []
    for i in range(12):
        a = i * (2 * math.pi / 12) + f * 0.42
        rr = star_r * (1.45 if i % 2 == 0 else 0.62)
        star_verts.append((math.cos(a) * rr, math.sin(a) * rr))
    ssd = _poly_sdf(star_verts)
    body_sd = np.minimum(body_sd, ssd)
    core_sd = np.minimum(core_sd, ssd + 0.032)

    # 6 primary jagged lightning trunks radiating outward with sharp bends + forks
    n_bolts = 6
    for i in range(n_bolts):
        ang = i * (2 * math.pi / n_bolts) + (_hash(seed + i * 13) - 0.5) * 0.65
        reach = (0.68 + 0.24 * _hash(seed + i * 29)) * (0.72 + 0.28 * min(1.0, t * 2.5))
        segs = 5
        pts = [(0.0, 0.0)]
        widths = [0.078 * thick_scale]
        for s_i in range(1, segs + 1):
            u = s_i / segs
            jitter = (0.18 if s_i % 2 == 0 else -0.18) * (0.6 + 0.8 * _hash(seed + i * 41 + s_i * 7))
            a = ang + jitter * (1.0 - 0.35 * u)
            rr = reach * u
            pts.append((math.cos(a) * rr, math.sin(a) * rr))
            widths.append(max(0.010, 0.072 * (1.0 - 0.72 * u) * thick_scale))
        d, _ = _polyline_sdf_t(pts, widths)
        body_sd = np.minimum(body_sd, d)
        cw = [max(0.005, w * 0.56) for w in widths]
        cd, _ = _polyline_sdf_t(pts, cw)
        core_sd = np.minimum(core_sd, cd)

        # Secondary zig-zag fork from bend 2
        fx, fy = pts[2]
        fa = ang + (0.68 if i % 2 == 0 else -0.68)
        fpts = [
            (fx, fy),
            (fx + math.cos(fa) * 0.16, fy + math.sin(fa) * 0.16),
            (fx + math.cos(fa - 0.35) * 0.30, fy + math.sin(fa - 0.35) * 0.30),
        ]
        fw = [0.048 * thick_scale, 0.034 * thick_scale, 0.012 * thick_scale]
        fd, _ = _polyline_sdf_t(fpts, fw)
        body_sd = np.minimum(body_sd, fd)
        fcd, _ = _polyline_sdf_t(fpts, [w * 0.54 for w in fw])
        core_sd = np.minimum(core_sd, fcd)

    # Short flying needle sparks between trunks
    for k in range(8):
        ka = k * (2 * math.pi / 8) + _hash(seed + k * 53) * 0.7
        kr = 0.44 + 0.38 * _hash(seed + k * 19)
        kl = 0.08 + 0.09 * _hash(seed + k * 7)
        spts = [(math.cos(ka) * kr, math.sin(ka) * kr), (math.cos(ka) * (kr + kl), math.sin(ka) * (kr + kl))]
        sd, _ = _polyline_sdf_t(spts, [0.022 * thick_scale, 0.005])
        body_sd = np.minimum(body_sd, sd)
        core_sd = np.minimum(core_sd, sd + 0.006)

    ink_w = 0.026
    mid_mask = (body_sd < -ink_w * 0.72).astype(np.float32)
    core_mask = (core_sd < 0.0).astype(np.float32)
    shadow = ((body_sd < -ink_w) & (core_sd > 0.020)).astype(np.float32)
    return _pack_cel(body_sd, ink_w, mid_mask, core_mask, shadow_band=shadow)


# ─────────────────────────────────────────────────────────────────────────────
# ROW 7: ImpactFlash — Graphic comic starburst -> speed-lines & shock ring
# ─────────────────────────────────────────────────────────────────────────────
def render_impact_flash(f: int) -> np.ndarray:
    t = f / 15.0
    body_sd = np.full((S, S), 9.0, dtype=np.float32)
    core_sd = np.full((S, S), 9.0, dtype=np.float32)

    if t < 0.28:
        # Frames 0..4: High-contrast asymmetric 14-spike comic starburst filling frame!
        phase = t / 0.28
        n_spikes = 14
        verts = []
        for i in range(n_spikes * 2):
            a = i * (math.pi / n_spikes) + 0.14 * phase
            if i % 2 == 0:
                rr = (0.72 + 0.26 * _hash((i // 2) * 19 + 5)) * (0.86 + 0.14 * phase)
            else:
                rr = (0.18 + 0.10 * _hash((i // 2) * 11 + 2)) * (1.0 - 0.18 * phase)
            verts.append((math.cos(a) * rr, math.sin(a) * rr))
        sd = _poly_sdf(verts)
        body_sd = np.minimum(body_sd, sd)
        core_sd = np.minimum(core_sd, sd + 0.055)

    # Expanding asymmetric broken graphic shock arcs (target-ordnance.png feel)
    if t > 0.06:
        rt = (t - 0.06) / 0.94
        ring_r = 0.22 + 0.70 * (1.0 - (1.0 - rt) ** 2.1)
        ring_w = max(0.012, 0.105 * (1.0 - rt * 0.80))
        n_arcs = 4 if rt < 0.4 else 5
        for i in range(n_arcs):
            span = (0.85 + 0.55 * _hash(i * 17 + 3)) * (1.0 - 0.45 * rt)
            a0 = i * (2 * math.pi / n_arcs) + 0.24 * _hash(i * 9 + 1) + 0.18
            a1 = a0 + span
            r_loc = ring_r * (0.90 + 0.16 * _hash(i * 23 + 5))
            apts = [(math.cos(a0 + (a1 - a0) * s / 8) * r_loc, math.sin(a0 + (a1 - a0) * s / 8) * r_loc) for s in range(9)]
            aw = [max(0.006, ring_w * math.sin(math.pi * s / 8) ** 0.52) for s in range(9)]
            ad, _ = _polyline_sdf_t(apts, aw)
            body_sd = np.minimum(body_sd, ad)
            core_sd = np.minimum(core_sd, ad + ring_w * 0.30)

    # 12 crisp radiating comic speed-line needles flying outward
    if t > 0.12:
        st = (t - 0.12) / 0.88
        for i in range(12):
            a = i * (2 * math.pi / 12) + 0.19 * _hash(i * 7 + 13)
            r0 = 0.22 + 0.52 * st
            r1 = min(0.95, r0 + (0.28 + 0.14 * _hash(i + 61)) * (1.0 - 0.62 * st))
            if r1 <= r0 + 0.03:
                continue
            sw = max(0.006, 0.038 * (1.0 - 0.72 * st))
            lpts = [(math.cos(a) * r0, math.sin(a) * r0), (math.cos(a) * r1, math.sin(a) * r1)]
            ld, _ = _polyline_sdf_t(lpts, [0.004, sw])
            body_sd = np.minimum(body_sd, ld)
            core_sd = np.minimum(core_sd, ld + sw * 0.35)

    ink_w = 0.020
    mid_mask = (body_sd < -ink_w * 0.72).astype(np.float32)
    core_mask = (core_sd < 0.0).astype(np.float32)
    shadow = ((body_sd < -ink_w) & (core_sd > 0.03)).astype(np.float32)
    return _pack_cel(body_sd, ink_w, mid_mask, core_mask, shadow_band=shadow)


def _write_png_rgba(path: Path, data: np.ndarray) -> bytes:
    """Fast stdlib zlib PNG writer (RGBA uint8)."""
    h, w, _ = data.shape
    raw = np.concatenate([np.zeros((h, 1), dtype=np.uint8), data.reshape(h, w * 4)], axis=1).tobytes()

    def chunk(tag: bytes, payload: bytes) -> bytes:
        crc = zlib.crc32(tag + payload) & 0xFFFFFFFF
        return struct.pack(">I", len(payload)) + tag + payload + struct.pack(">I", crc)

    ihdr = struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0)
    idat = zlib.compress(raw, level=9)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", idat) + chunk(b"IEND", b"")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(png)
    return png


def main() -> None:
    t0 = time.perf_counter()
    atlas = np.zeros((ATLAS_H, ATLAS_W, 4), dtype=np.uint8)
    generators = [
        render_fire_burst,
        render_smoke_billow,
        render_slash_smear,
        render_electric_vortex,
        render_frost_shatter,
        render_crack_decal,
        render_electric_crack,
        render_impact_flash,
    ]
    for row, gen in enumerate(generators):
        rt = time.perf_counter()
        for col in range(COLS):
            ss_img = gen(col)
            cell = _downsample_with_gutter(ss_img)
            y0, x0 = row * CELL, col * CELL
            atlas[y0:y0 + CELL, x0:x0 + CELL] = cell
        print(f"  Row {row} {STRIP_META[row]['name']:<16} ({COLS}f) in {time.perf_counter() - rt:.2f}s")

    png = _write_png_rgba(OUT_PNG, atlas)
    sha256 = hashlib.sha256(png).hexdigest()
    manifest = {
        "name": "containment-cel-vfx-atlas",
        "version": 1,
        "license": "MIT",
        "width": ATLAS_W,
        "height": ATLAS_H,
        "cols": COLS,
        "rows": ROWS,
        "cellSize": CELL,
        "gutter": GUTTER,
        "channels": {
            "r": "hot-core-band",
            "g": "midtone-cel-body",
            "b": "shadow-band-and-ink-outline",
            "a": "silhouette-alpha",
        },
        "strips": STRIP_META,
        "bytes": len(png),
        "sha256": sha256,
    }
    OUT_JSON.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {OUT_PNG} ({len(png) / 1024:.1f} KB, sha256={sha256[:12]}...) in {time.perf_counter() - t0:.2f}s")


if __name__ == "__main__":
    main()
