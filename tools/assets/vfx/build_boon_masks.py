#!/usr/bin/env python3
"""Deterministic generator for public/assets/vfx/boon-masks.png (512x512 RGBA).

MIT License — original procedural VFX mask atlas for Containment.
Pure Python stdlib (zero external dependencies); identical output across reruns.

Channels (all seamlessly tileable across [0, 1)^2):
  R: Voronoi crystal-fracture distance field (F2 - F1 edge ridge, bright cells -> crisp dark seams)
  G: Domain-warped directional flame / plasma caustic flow mask
  B: High-frequency ridged filament / arc-crackle curl noise
  A: Sharp inked-edge alpha erosion mask (FBM + micro-cell grain)
"""

from __future__ import annotations

import math
import os
import struct
import zlib
from pathlib import Path

SIZE = 512
OUT_PATH = Path(__file__).resolve().parents[3] / "public" / "assets" / "vfx" / "boon-masks.png"


def _hash2(ix: int, iy: int, seed: int) -> float:
    n = (ix * 374761393 + iy * 668265263 + seed * 1442695041) & 0xFFFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((n ^ (n >> 16)) & 0xFFFFFF) / float(0x1000000)


def _clamp_u8(v: float) -> int:
    if v <= 0.0:
        return 0
    if v >= 1.0:
        return 255
    return int(v * 255.0 + 0.5)


def _build_voronoi_grid(period: int, seed: int) -> list[tuple[float, float]]:
    pts: list[tuple[float, float]] = []
    for j in range(period):
        for i in range(period):
            jx = 0.09 + 0.82 * _hash2(i, j, seed)
            jy = 0.09 + 0.82 * _hash2(i, j, seed + 17)
            pts.append((jx, jy))
    return pts


def _make_value_grid(period: int, seed: int) -> list[float]:
    return [_hash2(i, j, seed) for j in range(period) for i in range(period)]


def _tile_noise_row(y_norm: float, grid: list[float], period: int) -> list[float]:
    vy = y_norm * period
    iy0 = int(math.floor(vy)) % period
    iy1 = (iy0 + 1) % period
    fy = vy - math.floor(vy)
    sy = fy * fy * (3.0 - 2.0 * fy)
    row0 = iy0 * period
    row1 = iy1 * period
    out = [0.0] * SIZE
    for x in range(SIZE):
        vx = (x / SIZE) * period
        ix0 = int(math.floor(vx)) % period
        ix1 = (ix0 + 1) % period
        fx = vx - math.floor(vx)
        sx = fx * fx * (3.0 - 2.0 * fx)
        a = grid[row0 + ix0]
        b = grid[row0 + ix1]
        c = grid[row1 + ix0]
        d = grid[row1 + ix1]
        ab = a + (b - a) * sx
        cd = c + (d - c) * sx
        out[x] = ab + (cd - ab) * sy
    return out


def _sample_tile_noise(u: float, v: float, grid: list[float], period: int) -> float:
    vx = (u % 1.0) * period
    vy = (v % 1.0) * period
    ix0 = int(math.floor(vx)) % period
    iy0 = int(math.floor(vy)) % period
    ix1 = (ix0 + 1) % period
    iy1 = (iy0 + 1) % period
    fx = vx - math.floor(vx)
    fy = vy - math.floor(vy)
    sx = fx * fx * (3.0 - 2.0 * fx)
    sy = fy * fy * (3.0 - 2.0 * fy)
    r0 = iy0 * period
    r1 = iy1 * period
    a = grid[r0 + ix0]
    b = grid[r0 + ix1]
    c = grid[r1 + ix0]
    d = grid[r1 + ix1]
    ab = a + (b - a) * sx
    cd = c + (d - c) * sx
    return ab + (cd - ab) * sy


def _write_png_rgba(path: Path, width: int, height: int, pixels: bytearray) -> None:
    def chunk(ctype: bytes, data: bytes) -> bytes:
        crc = zlib.crc32(ctype + data) & 0xFFFFFFFF
        return struct.pack(">I", len(data)) + ctype + data + struct.pack(">I", crc)

    stride = width * 4
    raw = bytearray((stride + 1) * height)
    for y in range(height):
        dst = y * (stride + 1)
        src = y * stride
        raw[dst] = 0  # Filter None for deterministic byte output
        raw[dst + 1 : dst + 1 + stride] = pixels[src : src + stride]

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    compressed = zlib.compress(bytes(raw), level=9)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", compressed) + chunk(b"IEND", b"")
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".png.tmp")
    tmp.write_bytes(png)
    os.replace(tmp, path)


def generate() -> bytearray:
    # Voronoi cell seeds (8x8 macro plates + 16x16 micro fractures)
    vor_p = 8
    vor_pts = _build_voronoi_grid(vor_p, 101)

    # Precomputed tileable noise grids for fast multi-octave evaluation
    g4 = _make_value_grid(4, 211)
    g8 = _make_value_grid(8, 307)
    g16 = _make_value_grid(16, 401)
    g32 = _make_value_grid(32, 503)
    g64 = _make_value_grid(64, 607)

    # Warp grids for caustic flame & curl filaments
    w8a = _make_value_grid(8, 709)
    w8b = _make_value_grid(8, 811)
    w16a = _make_value_grid(16, 907)
    w16b = _make_value_grid(16, 997)

    # Tileable micro-Voronoi seeds for electric arc filaments
    arc_p = 12
    arc_pts = _build_voronoi_grid(arc_p, 1213)

    pixels = bytearray(SIZE * SIZE * 4)
    inv_s = 1.0 / SIZE
    sqrt = math.sqrt
    floor = math.floor

    for y in range(SIZE):
        v = y * inv_s
        # Pre-sample row arrays for unwarped noise terms used in A
        n4_row = _tile_noise_row(v, g4, 4)
        n8_row = _tile_noise_row(v, g8, 8)
        n16_row = _tile_noise_row(v, g16, 16)
        n32_row = _tile_noise_row(v, g32, 32)
        n64_row = _tile_noise_row(v, g64, 64)
        wa_row = _tile_noise_row(v, w8a, 8)
        wb_row = _tile_noise_row(v, w8b, 8)
        w16a_row = _tile_noise_row(v, w16a, 16)
        w16b_row = _tile_noise_row(v, w16b, 16)

        vy = v * vor_p
        viy = int(floor(vy))
        ay = v * arc_p
        aiy = int(floor(ay))
        row_off = y * SIZE * 4

        for x in range(SIZE):
            u = x * inv_s

            # ── R: Tileable Voronoi crystal fracture distance field (F2 - F1) ──
            vx = u * vor_p
            vix = int(floor(vx))
            f1 = 100.0
            f2 = 100.0
            for dj in (-1, 0, 1):
                cj = (viy + dj) % vor_p
                base = cj * vor_p
                py_cell = viy + dj
                for di in (-1, 0, 1):
                    ci = (vix + di) % vor_p
                    sx, sy = vor_pts[base + ci]
                    dx = vix + di + sx - vx
                    dy = py_cell + sy - vy
                    d2 = dx * dx + dy * dy
                    if d2 < f1:
                        f2 = f1
                        f1 = d2
                    elif d2 < f2:
                        f2 = d2
            edge_dist = sqrt(f2) - sqrt(f1)
            # Crisp beveled ridge matching BoonFracture.ts compatibility while sharper at 512^2
            r_val = min(1.0, edge_dist * 1.45)

            # ── G: Domain-warped flame / plasma caustic flow mask ──
            wu = u + (wa_row[x] - 0.5) * 0.16 + (w16a_row[x] - 0.5) * 0.055
            wv = v + (wb_row[x] - 0.5) * 0.16 + (w16b_row[x] - 0.5) * 0.055
            # Directional upward stretch + caustic ridge interference
            c1 = 1.0 - abs(2.0 * _sample_tile_noise(wu, wv * 1.0, g8, 8) - 1.0)
            c2 = 1.0 - abs(2.0 * _sample_tile_noise(wu * 2.0 + 0.31, wv * 1.0 - 0.17, g16, 16) - 1.0)
            c3 = _sample_tile_noise(wu * 1.0 - 0.13, wv * 2.0 + 0.41, g16, 16)
            flame = 0.46 * (c1 * c1) + 0.36 * (c2 * c2) + 0.18 * c3
            # Boost bright tongues cleanly so cel-stepped Plume/Corona stay bold
            g_val = max(0.0, min(1.0, flame * 1.28 - 0.08))

            # ── B: High-frequency electric filament / arc-crackle curl noise ──
            au = (u + (w16b_row[x] - 0.5) * 0.045) * arc_p
            av = (v + (w16a_row[x] - 0.5) * 0.045) * arc_p
            aix = int(floor(au))
            aiy_w = int(floor(av))
            af1 = 100.0
            af2 = 100.0
            for dj in (-1, 0, 1):
                cj = (aiy_w + dj) % arc_p
                base = cj * arc_p
                py_cell = aiy_w + dj
                for di in (-1, 0, 1):
                    ci = (aix + di) % arc_p
                    sx, sy = arc_pts[base + ci]
                    dx = aix + di + sx - au
                    dy = py_cell + sy - av
                    d2 = dx * dx + dy * dy
                    if d2 < af1:
                        af2 = af1
                        af1 = d2
                    elif d2 < af2:
                        af2 = d2
            # Sharp inverted cell ridges become crisp crackling filaments
            arc_ridge = 1.0 - min(1.0, (sqrt(af2) - sqrt(af1)) * 5.2)
            micro_crackle = 1.0 - abs(2.0 * n32_row[x] - 1.0)
            b_val = max(0.0, min(1.0, arc_ridge * arc_ridge * 0.78 + (micro_crackle ** 3) * 0.34))

            # ── A: Sharp inked-edge alpha erosion noise (Hades II dissolve) ──
            fbm = (
                n4_row[x] * 0.38
                + n8_row[x] * 0.27
                + n16_row[x] * 0.18
                + n32_row[x] * 0.11
                + n64_row[x] * 0.06
            )
            # Blend slight Voronoi plate bias so crystals & slashes tear along faceted chunks
            erode = fbm * 0.74 + r_val * 0.26
            a_val = max(0.0, min(1.0, (erode - 0.10) / 0.80))

            idx = row_off + x * 4
            pixels[idx] = _clamp_u8(r_val)
            pixels[idx + 1] = _clamp_u8(g_val)
            pixels[idx + 2] = _clamp_u8(b_val)
            pixels[idx + 3] = _clamp_u8(a_val)

    return pixels


def main() -> None:
    pixels = generate()
    _write_png_rgba(OUT_PATH, SIZE, SIZE, pixels)
    print(f"Generated {OUT_PATH} ({SIZE}x{SIZE} RGBA, {OUT_PATH.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
