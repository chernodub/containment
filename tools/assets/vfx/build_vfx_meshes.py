#!/usr/bin/env python3
"""Deterministic Blender 5.3.0 generator for Containment's 15-mesh 3D VFX kit.

Run headless:
    blender -b -P tools/assets/vfx/build_vfx_meshes.py

Outputs:
    public/assets/vfx/vfx-meshes.glb (Y-up glTF, zero embedded textures, < 120 KB)

Every mesh carries:
    - POSITION, NORMAL, TEXCOORD_0 (continuous flow UVs for Group A shells)
    - COLOR_0 (linear FLOAT_COLOR on CORNER domain, exact R/G/B/A mask contracts)

Blender Z-up maps to glTF Y-up via (x, y, z) -> (x, z, -y) on export_yup=True.
So vertical meshes grow along Blender +Z, and forward +Z meshes point along Blender -Y.
License: MIT (original Containment overhaul art).
"""

from __future__ import annotations

import math
import os
import random
import struct
import sys
from pathlib import Path
from typing import Callable, List, Sequence, Tuple

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

REPO_ROOT = Path(__file__).resolve().parents[3]
OUTPUT_GLB = REPO_ROOT / "public" / "assets" / "vfx" / "vfx-meshes.glb"

MAX_TRIS_PER_MESH = 220
MAX_TOTAL_TRIS = 2600
MAX_GLB_BYTES = 120 * 1024

Vec3 = Tuple[float, float, float]
Color4 = Tuple[float, float, float, float]


def clamp01(x: float) -> float:
    return 0.0 if x < 0.0 else (1.0 if x > 1.0 else x)


def smoothstep(e0: float, e1: float, x: float) -> float:
    if e0 == e1:
        return 0.0
    t = clamp01((x - e0) / (e1 - e0))
    return t * t * (3.0 - 2.0 * t)


def clear_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)


def set_color_attr(mesh: bpy.types.Mesh, loop_colors: Sequence[Color4]) -> None:
    for existing in list(mesh.color_attributes):
        mesh.color_attributes.remove(existing)
    attr = mesh.color_attributes.new(name="Color", type="FLOAT_COLOR", domain="CORNER")
    mesh.color_attributes.active_color = attr
    mesh.color_attributes.active_color_index = 0
    mesh.color_attributes.render_color_index = 0
    flat = []
    for c in loop_colors:
        flat.extend((clamp01(c[0]), clamp01(c[1]), clamp01(c[2]), clamp01(c[3])))
    attr.data.foreach_set("color", flat)


def build_grid_shell(
    name: str,
    nu: int,
    nv: int,
    eval_fn: Callable[[float, float], Tuple[Vec3, Color4]],
    wrap_u: bool = False,
) -> bpy.types.Object:
    """Build a smooth-shaded open/curved shell with seam-duplicated continuous UVs.

    Creates (nu + 1) x (nv + 1) vertices so circumferential U runs cleanly [0, 1]
    without any pinched wrap triangle. Faces are smooth-shaded and vertex colors
    are stored linearly on CORNER domain via FLOAT_COLOR.
    """
    verts: List[Vec3] = []
    vcols: List[Color4] = []
    vuvs: List[Tuple[float, float]] = []

    for iv in range(nv + 1):
        v = iv / nv
        for iu in range(nu + 1):
            u = iu / nu
            u_eval = 0.0 if (wrap_u and iu == nu) else u
            pos, col = eval_fn(u_eval, v)
            verts.append(pos)
            vcols.append(col)
            vuvs.append((u, v))

    faces: List[Tuple[int, int, int, int]] = []
    stride = nu + 1
    for iv in range(nv):
        for iu in range(nu):
            a = iv * stride + iu
            b = a + 1
            c = a + stride + 1
            d = a + stride
            faces.append((a, b, c, d))

    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    uv_layer = mesh.uv_layers.new(name="UVMap")
    mesh.uv_layers.active = uv_layer

    loop_uvs: List[float] = []
    loop_cols: List[Color4] = []
    for poly in mesh.polygons:
        poly.use_smooth = True
        for li in poly.loop_indices:
            vi = mesh.loops[li].vertex_index
            uv = vuvs[vi]
            loop_uvs.extend((uv[0], uv[1]))
            loop_cols.append(vcols[vi])
    uv_layer.data.foreach_set("uv", loop_uvs)
    set_color_attr(mesh, loop_cols)

    # Recalc outward normals cleanly via bmesh while keeping smooth shading & UVs.
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj


# ---------------------------------------------------------------------------
# Group A — Volumetric Erosion Shells (8 meshes, smooth shaded, open/curved)
#   R: core / leading-edge heat bias
#   G: erosion persistence (0 dissolves first, 1 last)
#   B: soft boundary alpha fade (0 at open edges, 1 interior)
#   A: normal displacement weight (0 anchored, 1 free billow)
# ---------------------------------------------------------------------------

def make_flame_funnel() -> bpy.types.Object:
    """12x6 open twisted 3-lobe fluted flame column, base y=0, tip y=1.0."""
    def eval_fn(u: float, v: float) -> Tuple[Vec3, Color4]:
        ang = u * math.tau + v * math.radians(110.0)
        base_r = 0.42 * (1.0 - v) + 0.12 * v
        # Subtle organic belly bulge around v=0.22 then sleek taper.
        bulge = 1.0 + 0.16 * math.sin(v * math.pi)
        flute = 1.0 + 0.18 * math.cos(u * math.tau * 3.0 + v * 2.2)
        r = base_r * bulge * flute
        sx = 0.065 * math.sin(v * math.pi * 1.35)
        sy = -0.045 * math.sin(v * math.pi)
        x = math.cos(ang) * r + sx
        y = math.sin(ang) * r + sy
        z = v
        r_col = 1.0 - (v ** 0.7)
        g_col = 1.0 - v * 0.85
        b_col = math.sin(math.pi * v) ** 0.55
        a_col = v ** 0.8
        return (x, y, z), (r_col, g_col, b_col, a_col)

    return build_grid_shell("vfx_flame_funnel", 12, 6, eval_fn, wrap_u=True)


def make_flame_lick() -> bpy.types.Object:
    """7x8 curved C-profile ribbon flame tongue sweeping +Y/+Z (Blender -Y/+Z)."""
    def eval_fn(u: float, v: float) -> Tuple[Vec3, Color4]:
        # Taper width gracefully from root to curled whip tip.
        width = 0.36 * (1.0 - v * 0.78) * (0.55 + 0.45 * math.sin(math.pi * clamp01(v * 0.85 + 0.12)))
        s = (u - 0.5) * 2.0  # -1..1 across arch
        x = s * width
        arch = (1.0 - s * s) * 0.14 * (1.0 - v * 0.55)
        # Hook forward along glTF +Z (Blender -Y) with an S-whip curl near tip.
        fwd = 0.56 * (v ** 1.18) + 0.10 * math.sin(v * math.pi * 1.4)
        up = 0.86 * v - 0.16 * (v ** 2.6)
        y = -(fwd + arch)
        z = up + arch * 0.25
        r_col = (1.0 - v) * (1.0 - abs(2.0 * u - 1.0))
        g_col = 1.0 - v * 0.9
        b_col = (math.sin(math.pi * u) ** 0.6) * (math.sin(math.pi * v) ** 0.5)
        a_col = v
        return (x, y, z), (r_col, g_col, b_col, a_col)

    return build_grid_shell("vfx_flame_lick", 7, 8, eval_fn, wrap_u=False)


def make_blast_dome() -> bpy.types.Object:
    """16x6 fluted hollow hemisphere, base y=0, crown y=0.78, pole trimmed at r=0.06."""
    def eval_fn(u: float, v: float) -> Tuple[Vec3, Color4]:
        ang = u * math.tau
        # Trim near pole to r=0.06 to avoid degenerate UV/normal pinch.
        theta = v * (math.pi * 0.475)
        cos_t = math.cos(theta)
        sin_t = math.sin(theta)
        rib = 1.0 + 0.06 * math.cos(ang * 8.0) * math.sin(v * math.pi)
        flare = 0.08 * ((1.0 - v) ** 3)
        r = max(0.06, cos_t * 1.0 * rib + flare)
        x = math.cos(ang) * r
        y = math.sin(ang) * r
        z = sin_t * 0.78
        r_col = 1.0 - v * 0.6
        g_col = 0.35 + 0.65 * (1.0 - v)
        b_col = smoothstep(0.0, 0.22, v) * smoothstep(1.0, 0.88, v)
        a_col = math.sin(math.pi * v)
        return (x, y, z), (r_col, g_col, b_col, a_col)

    return build_grid_shell("vfx_blast_dome", 16, 6, eval_fn, wrap_u=True)


def make_shock_torus() -> bpy.types.Object:
    """16x6 aerodynamic teardrop concave-top shock collar, outer r=1.0, inner r=0.58, h=0.22."""
    def eval_fn(u: float, v: float) -> Tuple[Vec3, Color4]:
        ang = u * math.tau
        # Profile: V=0 leading outer rim (r=1.0, thick brow), V=1 trailing inner skirt (r=0.58).
        r = 1.0 * (1.0 - v) + 0.58 * v
        # Concave upper wake profile rising sharply at leading brow then sweeping thin.
        if v < 0.35:
            t = v / 0.35
            z = 0.02 + 0.20 * math.sin(t * math.pi * 0.5)
            r += 0.03 * math.sin(t * math.pi)
        else:
            t = (v - 0.35) / 0.65
            z = 0.22 * ((1.0 - t) ** 1.6) + 0.015 * math.sin(t * math.pi)
        # Subtle aerodynamic ripple around circumference.
        r += 0.018 * math.cos(ang * 8.0) * (1.0 - v * 0.5)
        x = math.cos(ang) * r
        y = math.sin(ang) * r
        r_col = (1.0 - v) ** 1.6
        g_col = 1.0 - v * 0.85
        b_col = smoothstep(0.0, 0.12, v) * (1.0 - smoothstep(0.7, 1.0, v))
        a_col = v * 0.7
        return (x, y, z), (r_col, g_col, b_col, a_col)

    return build_grid_shell("vfx_shock_torus", 16, 6, eval_fn, wrap_u=True)


def make_shock_wedge() -> bpy.types.Object:
    """12x7 curved C-arc shock prow hull flaring forward along glTF +Z (Blender -Y)."""
    arc_half = math.radians(57.5)  # 115 deg horizontal arc

    def eval_fn(u: float, v: float) -> Tuple[Vec3, Color4]:
        # U across horizontal arc, V=0 leading crest -> V=1 open trailing wake.
        s = (u - 0.5) * 2.0  # -1..1
        az = s * arc_half
        # Bow wave sweeps forward (Blender -Y -> glTF +Z).
        # Leading crest sits near z_gltf = 1.0, swept back sharply on sides and trailing wake.
        crest_fwd = 1.0 - 0.36 * (s * s)
        fwd = crest_fwd * (1.0 - 0.96 * v)
        radius = 0.56 + 0.44 * (1.0 - 0.38 * v) + 0.08 * (1.0 - s * s)
        # Bold vertical C-profile: arched double-bevel brow + 2 subtle lateral Mach slip-ribs.
        arch_z = 0.56 * math.sin(v * math.pi * 0.88) * (0.48 + 0.52 * math.cos(s * math.pi * 0.42))
        lip_fold = -0.14 * ((1.0 - v) ** 2.2)
        slip_rib = 0.042 * math.exp(-((abs(s) - 0.56) * 8.0) ** 2) * (1.0 - v * 0.45)
        x = math.sin(az) * radius * (0.86 + 0.24 * (1.0 - v))
        y = -(fwd + lip_fold)
        z = arch_z - 0.22 + slip_rib + 0.04 * (s * s - 0.5) * v
        r_col = ((1.0 - v) ** 1.5) * (math.sin(math.pi * u) ** 0.5)
        g_col = 1.0 - v * 0.9
        b_col = (math.sin(math.pi * u) ** 0.7) * smoothstep(0.0, 0.1, v) * (1.0 - smoothstep(0.65, 1.0, v))
        a_col = v
        return (x, y, z), (r_col, g_col, b_col, a_col)

    return build_grid_shell("vfx_shock_wedge", 12, 7, eval_fn, wrap_u=False)


def make_slash_crescent() -> bpy.types.Object:
    """12x6 pitched 3D crescent blade-wave, 210 deg swept, r=1.0, tilted 28 deg upward."""
    sweep = math.radians(210.0)
    tilt = math.radians(28.0)
    cos_t = math.cos(tilt)
    sin_t = math.sin(tilt)

    def eval_fn(u: float, v: float) -> Tuple[Vec3, Color4]:
        # U=0 tail horn -> U=1 leading tip; V=0 outer razor edge -> V=1 inner fade skirt.
        ang = -sweep * 0.55 + u * sweep
        taper = math.sin(math.pi * clamp01(u)) ** 0.72
        band = (0.08 + 0.44 * taper) * (0.45 + 0.55 * u)
        r = 1.0 - v * band
        # Concave recessed trough behind thick outer cutting bevel.
        cup = -0.11 * math.sin(v * math.pi) * taper
        bx = math.cos(ang) * r
        by = math.sin(ang) * r
        bz = cup + (1.0 - v) * 0.09 * taper
        # Tilt crescent 28 deg upward around X axis so it reads 3D from the 54 deg camera.
        y = by * cos_t - bz * sin_t
        z = by * sin_t + bz * cos_t
        x = bx
        r_col = (u ** 0.7) * ((1.0 - v) ** 1.4)
        g_col = u * 0.65 + (1.0 - v) * 0.35
        b_col = (math.sin(math.pi * u) ** 0.65) * (1.0 - (v ** 1.3))
        a_col = v * 0.6
        return (x, y, z), (r_col, g_col, b_col, a_col)

    return build_grid_shell("vfx_slash_crescent", 12, 6, eval_fn, wrap_u=False)


def make_vortex_funnel() -> bpy.types.Object:
    """16x6 parabolic helical 3-flute funnel, eye r=0.22 at y=0, mouth r=1.0 at y=1.0."""
    def eval_fn(u: float, v: float) -> Tuple[Vec3, Color4]:
        ang = u * math.tau + v * math.pi  # 180 deg twist base->tip
        flute_wave = math.cos(u * math.tau * 3.0 + v * math.pi)
        flute = 0.5 + 0.5 * flute_wave
        # Parabolic flare from tight deck eye to wide upper mouth.
        base_r = 0.22 + 0.78 * (v ** 1.35)
        r = base_r * (1.0 + 0.19 * flute_wave * (0.4 + 0.6 * math.sin(math.pi * v)))
        x = math.cos(ang) * r
        y = math.sin(ang) * r
        z = v
        r_col = (1.0 - v) * 0.7 + flute * 0.3
        g_col = 0.25 + 0.75 * (1.0 - v * 0.7)
        b_col = smoothstep(0.0, 0.18, v) * (1.0 - smoothstep(0.75, 1.0, v))
        a_col = v
        return (x, y, z), (r_col, g_col, b_col, a_col)

    return build_grid_shell("vfx_vortex_funnel", 16, 6, eval_fn, wrap_u=True)


def make_shield_baffle() -> bpy.types.Object:
    """10x6 curved hex-arch tactical shield baffle with beveled top/bottom emitter lips."""
    arc_half = math.radians(50.0)  # 100 deg cylindrical curve

    def eval_fn(u: float, v: float) -> Tuple[Vec3, Color4]:
        az = (u - 0.5) * 2.0 * arc_half
        # Emitter lips flare outward at top & bottom rails (v near 0 or 1).
        is_bot = 1.0 - smoothstep(0.0, 0.16, v)
        is_top = smoothstep(0.84, 1.0, v)
        rail = max(is_bot, is_top)
        # Subtle recessed hex-arch panel contour in interior.
        hex_bump = -0.045 * (1.0 - rail) * (0.5 + 0.5 * math.cos(u * math.tau * 3.0))
        r = 0.95 + 0.065 * rail + hex_bump
        # Taper side height slightly for arched silhouette.
        arch_cap = 0.92 + 0.08 * math.sin(u * math.pi)
        x = math.sin(az) * r
        y = -math.cos(az) * r  # faces forward glTF +Z
        z = v * arch_cap
        r_col = max(rail, 0.35)
        g_col = 0.5 + 0.5 * rail
        b_col = smoothstep(0.0, 0.12, u) * smoothstep(1.0, 0.88, u) * smoothstep(0.0, 0.08, v)
        a_col = 0.25 * (1.0 - rail)
        return (x, y, z), (r_col, g_col, b_col, a_col)

    return build_grid_shell("vfx_shield_baffle", 10, 6, eval_fn, wrap_u=False)


# ---------------------------------------------------------------------------
# Group B — Lit Sculpted 3D Solids (7 meshes, closed watertight beveled solids)
#   R: emissive core / fracture vein mask
#   G: bevel edge curvature (1.0 chamfered ridges, 0.0 flat facets)
#   B: baked AO & deck-contact darkening (0.14 at base/crevices, 1.0 exposed)
#   A: subsurface translucency thickness (1.0 thin crystal tips, 0.0 dense iron)
# ---------------------------------------------------------------------------

def finalize_solid_mesh(
    name: str,
    bm: bmesh.types.BMesh,
    color_fn: Callable[[Vector, Vector, float, bool], Color4],
    uv_scale: float = 1.0,
    bevel_width: float = 0.0,
    split_angle_deg: float = 48.0,
    tag_bevel_layer: bool = True,
    seat_base: bool = True,
) -> bpy.types.Object:
    """Apply optional 1-segment chamfer bevel, recalc outward normals, crisp edges, UV & COLOR_0."""
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    bevel_face_set = set()
    if bevel_width > 0.0:
        sharp_edges = [
            e for e in bm.edges
            if len(e.link_faces) == 2 and e.calc_face_angle(0.0) > math.radians(32.0)
        ]
        if sharp_edges:
            res = bmesh.ops.bevel(
                bm,
                geom=sharp_edges,
                offset=bevel_width,
                segments=1,
                profile=0.5,
                affect="EDGES",
                clamp_overlap=True,
            )
            if tag_bevel_layer:
                for f in res.get("faces", []):
                    bevel_face_set.add(f)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if seat_base:
        bm.verts.ensure_lookup_table()
        min_z_after = min(v.co.z for v in bm.verts)
        if abs(min_z_after) > 1e-5:
            for v in bm.verts:
                v.co.z -= min_z_after
    bm.normal_update()

    # Record per-face bevel flag & emissive tag before transferring to mesh.
    mat_layer = bm.faces.layers.int.get("vfx_tag")
    mesh = bpy.data.meshes.new(name)

    # Mark beveled faces with bit 0x100 in a copy of face tags for color_fn.
    face_is_bevel = [f in bevel_face_set for f in bm.faces]
    face_tags = [f[mat_layer] if mat_layer else 0 for f in bm.faces]

    bm.to_mesh(mesh)
    bm.free()

    # Cylindrical + planar box-blend UVs (deterministic, continuous per-face).
    uv_layer = mesh.uv_layers.new(name="UVMap")
    mesh.uv_layers.active = uv_layer

    loop_uvs: List[float] = []
    loop_cols: List[Color4] = []

    for fi, poly in enumerate(mesh.polygons):
        poly.use_smooth = False  # Crisp faceted bevel reflections catch key & rim light!
        n = poly.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        is_bev = face_is_bevel[fi] if fi < len(face_is_bevel) else False
        ftag = face_tags[fi] if fi < len(face_tags) else 0
        for li in poly.loop_indices:
            v = mesh.vertices[mesh.loops[li].vertex_index]
            co = v.co
            if az >= ax and az >= ay:
                u, w = co.x * uv_scale + 0.5, co.y * uv_scale + 0.5
            elif ax >= ay:
                u, w = co.y * uv_scale + 0.5, co.z * uv_scale
            else:
                u, w = co.x * uv_scale + 0.5, co.z * uv_scale
            loop_uvs.extend((u, w))
            c = color_fn(co, n, float(ftag), is_bev)
            loop_cols.append(c)

    uv_layer.data.foreach_set("uv", loop_uvs)
    set_color_attr(mesh, loop_cols)
    mesh.update()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj


def add_hex_spire(
    bm: bmesh.types.BMesh,
    tag_layer,
    base_center: Vector,
    height: float,
    radius: float,
    tilt_euler: Tuple[float, float, float],
    seed: int,
    waist_frac: float = 0.56,
    tag: int = 0,
) -> None:
    """Append a watertight asymmetric hexagonal crystal spire into bm."""
    rng = random.Random(seed)
    rot = Euler(tilt_euler, "XYZ").to_matrix()
    sides = 6
    base_verts = []
    waist_verts = []
    for i in range(sides):
        a = (i / sides) * math.tau
        rb = radius * rng.uniform(0.84, 1.18)
        rw = radius * rng.uniform(0.76, 1.06) * 0.86
        wz = height * (waist_frac + rng.uniform(-0.07, 0.08))
        bp = base_center + rot @ Vector((math.cos(a) * rb, math.sin(a) * rb, -0.02))
        wp = base_center + rot @ Vector((math.cos(a + 0.08) * rw, math.sin(a + 0.08) * rw, wz))
        base_verts.append(bm.verts.new(bp))
        waist_verts.append(bm.verts.new(wp))

    tip_local = Vector((rng.uniform(-0.04, 0.04) * radius * 2.0, rng.uniform(-0.04, 0.04) * radius * 2.0, height))
    tip = bm.verts.new(base_center + rot @ tip_local)

    for i in range(sides):
        ni = (i + 1) % sides
        f1 = bm.faces.new((base_verts[i], base_verts[ni], waist_verts[ni], waist_verts[i]))
        f2 = bm.faces.new((waist_verts[i], waist_verts[ni], tip))
        f1[tag_layer] = tag
        f2[tag_layer] = tag + 1  # crown tag

    cap = bm.faces.new(list(reversed(base_verts)))
    cap[tag_layer] = tag


def make_crystal_obelisk() -> bpy.types.Object:
    """Asymmetric beveled hexagonal spire + smaller canted side-twin spur (~136 tris)."""
    bm = bmesh.new()
    tag_layer = bm.faces.layers.int.new("vfx_tag")

    add_hex_spire(bm, tag_layer, Vector((0.0, 0.0, 0.0)), height=1.0, radius=0.29, tilt_euler=(0.04, -0.05, 0.2), seed=101, waist_frac=0.58, tag=0)
    add_hex_spire(bm, tag_layer, Vector((0.16, -0.06, 0.0)), height=0.52, radius=0.145, tilt_euler=(0.24, 0.36, 0.9), seed=102, waist_frac=0.52, tag=10)

    # Shift min Z cleanly to 0.
    bm.verts.ensure_lookup_table()
    min_z = min(v.co.z for v in bm.verts)
    for v in bm.verts:
        v.co.z -= min_z
    max_z = max(v.co.z for v in bm.verts)
    if max_z > 0:
        s = 1.0 / max_z
        for v in bm.verts:
            v.co.x *= s
            v.co.y *= s
            v.co.z *= s

    def color_fn(co: Vector, n: Vector, tag: float, is_bev: bool) -> Color4:
        r_rad = math.hypot(co.x, co.y)
        r_col = max(0.0, 1.0 - r_rad / 0.36) * 0.72 + co.z * 0.32
        g_col = 1.0 if is_bev else (0.35 if co.z > 0.62 else 0.05)
        b_col = smoothstep(0.0, 0.35, co.z) * 0.82 + 0.18
        a_col = smoothstep(0.22, 1.0, co.z)
        return (r_col, g_col, b_col, a_col)

    return finalize_solid_mesh("vfx_crystal_obelisk", bm, color_fn, uv_scale=1.1, bevel_width=0.024)


def make_crystal_cluster() -> bpy.types.Object:
    """3 beveled hex spires emerging from a fractured beveled ice plinth (<= 220 tris)."""
    bm = bmesh.new()
    tag_layer = bm.faces.layers.int.new("vfx_tag")

    # Fractured hexagonal plinth base (z=0..0.14).
    rng = random.Random(201)
    p_bot = []
    p_top = []
    for i in range(6):
        a = (i / 6.0) * math.tau + 0.25
        rb = 0.56 * rng.uniform(0.86, 1.12)
        rt = 0.44 * rng.uniform(0.85, 1.12)
        p_bot.append(bm.verts.new(Vector((math.cos(a) * rb, math.sin(a) * rb, 0.0))))
        p_top.append(bm.verts.new(Vector((math.cos(a) * rt, math.sin(a) * rt, rng.uniform(0.11, 0.17)))))
    for i in range(6):
        ni = (i + 1) % 6
        f = bm.faces.new((p_bot[i], p_bot[ni], p_top[ni], p_top[i]))
        f[tag_layer] = 20
    fb = bm.faces.new(list(reversed(p_bot)))
    fb[tag_layer] = 20
    ft = bm.faces.new(p_top)
    ft[tag_layer] = 21

    # 3 spires (hero 1.0m + canted +32 deg 0.64m + canted -40 deg 0.50m).
    add_hex_spire(bm, tag_layer, Vector((0.0, 0.0, 0.06)), height=0.94, radius=0.22, tilt_euler=(-0.06, 0.05, 0.15), seed=202, waist_frac=0.58, tag=0)
    add_hex_spire(bm, tag_layer, Vector((0.18, -0.09, 0.04)), height=0.62, radius=0.15, tilt_euler=(math.radians(20), math.radians(32), 0.7), seed=203, waist_frac=0.52, tag=2)
    add_hex_spire(bm, tag_layer, Vector((-0.19, 0.10, 0.04)), height=0.49, radius=0.135, tilt_euler=(math.radians(-18), math.radians(-40), -0.6), seed=204, waist_frac=0.54, tag=4)

    bm.verts.ensure_lookup_table()
    min_z = min(v.co.z for v in bm.verts)
    for v in bm.verts:
        v.co.z -= min_z

    def color_fn(co: Vector, n: Vector, tag: float, is_bev: bool) -> Color4:
        is_plinth = tag >= 19.5
        r_rad = math.hypot(co.x, co.y)
        inner_seam = smoothstep(0.42, 0.06, r_rad) * (0.45 if is_plinth else 0.72)
        tip_glow = smoothstep(0.55, 1.0, co.z) * 0.65
        r_col = clamp01(inner_seam + tip_glow)
        g_col = 1.0 if is_bev else (0.28 if co.z > 0.5 else 0.06)
        b_col = clamp01(0.14 + 0.86 * smoothstep(0.0, 0.75, co.z))
        a_col = clamp01(0.28 if is_plinth else (0.38 + 0.62 * co.z))
        return (r_col, g_col, b_col, a_col)

    # Selective light bevel on hero crown edges keeps total tris <= 216.
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    sharp = [
        e for e in bm.edges
        if len(e.link_faces) == 2 and e.calc_face_angle(0.0) > math.radians(46.0)
    ]
    # Keep only ~28 crispest edges so bevel stays crisp and under 220 tris.
    bevel_faces = set()
    if sharp:
        sharp.sort(key=lambda e: -e.calc_face_angle(0.0))
        res = bmesh.ops.bevel(
            bm,
            geom=sharp[:26],
            offset=0.018,
            segments=1,
            profile=0.5,
            affect="EDGES",
            clamp_overlap=True,
        )
        for f in res.get("faces", []):
            bevel_faces.add(f)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.verts.ensure_lookup_table()
    min_z_after = min(v.co.z for v in bm.verts)
    if abs(min_z_after) > 1e-5:
        for v in bm.verts:
            v.co.z -= min_z_after
    bm.normal_update()
    face_bev = [f in bevel_faces for f in bm.faces]
    face_tag = [f[tag_layer] for f in bm.faces]
    mesh = bpy.data.meshes.new("vfx_crystal_cluster")
    bm.to_mesh(mesh)
    bm.free()

    uv_layer = mesh.uv_layers.new(name="UVMap")
    mesh.uv_layers.active = uv_layer
    loop_uvs: List[float] = []
    loop_cols: List[Color4] = []
    for fi, poly in enumerate(mesh.polygons):
        poly.use_smooth = False
        n = poly.normal
        is_bev = face_bev[fi] if fi < len(face_bev) else False
        ftag = face_tag[fi] if fi < len(face_tag) else 0
        for li in poly.loop_indices:
            co = mesh.vertices[mesh.loops[li].vertex_index].co
            loop_uvs.extend((co.x * 1.1 + 0.5, co.z * 1.0))
            loop_cols.append(color_fn(co, n, float(ftag), is_bev))
    uv_layer.data.foreach_set("uv", loop_uvs)
    set_color_attr(mesh, loop_cols)
    mesh.update()
    obj = bpy.data.objects.new("vfx_crystal_cluster", mesh)
    bpy.context.collection.objects.link(obj)
    return obj


def make_ice_shard() -> bpy.types.Object:
    """Sculpted 8-facet beveled diamond-prism dagger centered at origin, length 0.92, width 0.24."""
    bm = bmesh.new()
    tag_layer = bm.faces.layers.int.new("vfx_tag")

    # Sculpted 8-facet beveled diamond-prism dagger centered at origin, length 0.92, width 0.24.
    ring_specs = [
        (0.12, 0.01, 0.04),
        (0.01, 0.088, 0.01),
        (-0.12, -0.005, -0.02),
        (-0.01, -0.088, 0.01),
    ]
    ring = [bm.verts.new(Vector(p)) for p in ring_specs]
    top = bm.verts.new(Vector((0.02, -0.01, 0.46)))
    bot = bm.verts.new(Vector((-0.02, 0.01, -0.46)))

    for i in range(4):
        ni = (i + 1) % 4
        f1 = bm.faces.new((ring[i], ring[ni], top))
        f2 = bm.faces.new((ring[ni], ring[i], bot))
        f1[tag_layer] = 1
        f2[tag_layer] = 0

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.verts.ensure_lookup_table()
    # Center Z cleanly at 0 and normalize length to 0.92.
    min_z = min(v.co.z for v in bm.verts)
    max_z = max(v.co.z for v in bm.verts)
    mid_z = 0.5 * (min_z + max_z)
    for v in bm.verts:
        v.co.z -= mid_z

    def color_fn(co: Vector, n: Vector, tag: float, is_bev: bool) -> Color4:
        yn = clamp01((co.z + 0.46) / 0.92)
        return (0.55, 1.0 if is_bev else 0.14, 0.65 + 0.35 * yn, 0.88)

    return finalize_solid_mesh("vfx_ice_shard", bm, color_fn, uv_scale=1.6, bevel_width=0.014, seat_base=False)


def make_slag_chunk() -> bpy.types.Object:
    """Jagged beveled gunmetal/basalt fractured deck plate 0.78x0.34x0.64 with glowing underside seam."""
    bm = bmesh.new()
    tag_layer = bm.faces.layers.int.new("vfx_tag")
    rng = random.Random(404)

    # Create a fractured octagonal slab with stepped shear plane.
    sides = 8
    bot_v = []
    mid_v = []
    top_v = []
    for i in range(sides):
        a = (i / sides) * math.tau
        rad_x = 0.39 * rng.uniform(0.76, 1.12)
        rad_y = 0.32 * rng.uniform(0.74, 1.14)
        bx = math.cos(a) * rad_x
        by = math.sin(a) * rad_y
        step = 0.06 if bx > 0.02 else -0.02
        bot_v.append(bm.verts.new(Vector((bx * 0.88, by * 0.88, -0.17 + rng.uniform(-0.025, 0.02)))))
        mid_v.append(bm.verts.new(Vector((bx * 1.04, by * 1.04, 0.02 + step * 0.5 + rng.uniform(-0.02, 0.02)))))
        top_v.append(bm.verts.new(Vector((bx * 0.90, by * 0.90, 0.15 + step + rng.uniform(-0.025, 0.025)))))

    for i in range(sides):
        ni = (i + 1) % sides
        fb = bm.faces.new((bot_v[i], bot_v[ni], mid_v[ni], mid_v[i]))
        ft = bm.faces.new((mid_v[i], mid_v[ni], top_v[ni], top_v[i]))
        fb[tag_layer] = 2  # lower fractured shear rim
        ft[tag_layer] = 0
    f_bot = bm.faces.new(list(reversed(bot_v)))
    f_bot[tag_layer] = 3  # glowing cracked underside
    f_top = bm.faces.new(top_v)
    f_top[tag_layer] = 1

    def color_fn(co: Vector, n: Vector, tag: float, is_bev: bool) -> Color4:
        # Glowing hot amber fracture seams strictly on underside / lower shear edges.
        if tag >= 2.5:
            em = 0.95
        elif tag >= 1.5 and co.z < -0.02:
            em = 0.65 * smoothstep(0.02, -0.16, co.z)
        else:
            em = 0.0
        g_col = 1.0 if is_bev else 0.06
        b_col = clamp01(0.18 + 0.82 * smoothstep(-0.18, 0.18, co.z))
        return (em, g_col, b_col, 0.05)

    return finalize_solid_mesh("vfx_slag_chunk", bm, color_fn, uv_scale=1.5, bevel_width=0.022, seat_base=False)


def make_molten_core() -> bpy.types.Object:
    """Beveled dodecahedral obsidian crust plates with deep inset glowing magma channels (r=0.55)."""
    bm = bmesh.new()
    tag_layer = bm.faces.layers.int.new("vfx_tag")

    # Build exact regular dodecahedron (12 pentagonal crust plates!).
    phi = (1.0 + math.sqrt(5.0)) * 0.5
    inv_phi = 1.0 / phi
    raw_verts = [
        (-1, -1, -1), (-1, -1, 1), (-1, 1, -1), (-1, 1, 1),
        (1, -1, -1), (1, -1, 1), (1, 1, -1), (1, 1, 1),
        (0, -inv_phi, -phi), (0, -inv_phi, phi), (0, inv_phi, -phi), (0, inv_phi, phi),
        (-inv_phi, -phi, 0), (-inv_phi, phi, 0), (inv_phi, -phi, 0), (inv_phi, phi, 0),
        (-phi, 0, -inv_phi), (phi, 0, -inv_phi), (-phi, 0, inv_phi), (phi, 0, inv_phi),
    ]
    # Normalize to r=0.50 inner magma sphere.
    verts = [bm.verts.new(Vector(p).normalized() * 0.49) for p in raw_verts]
    pent_faces = [
        (0, 8, 10, 2, 16),
        (0, 16, 18, 1, 12),
        (0, 12, 14, 4, 8),
        (1, 18, 3, 11, 9),
        (1, 9, 5, 14, 12),
        (2, 10, 6, 15, 13),
        (2, 13, 3, 18, 16),
        (3, 13, 15, 7, 11),
        (4, 14, 5, 19, 17),
        (4, 17, 6, 10, 8),
        (5, 9, 11, 7, 19),
        (6, 17, 19, 7, 15),
    ]
    for pf in pent_faces:
        f = bm.faces.new([verts[i] for i in pf])
        f[tag_layer] = 0

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()

    # Inset each pentagonal face to form deep recessed magma channels,
    # then extrude each plate outward along its normal with chamfered lip!
    orig_faces = list(bm.faces)
    res_inset = bmesh.ops.inset_individual(
        bm,
        faces=orig_faces,
        thickness=0.052,
        depth=0.0,
        use_even_offset=True,
    )
    magma_faces = set(res_inset["faces"])
    for f in magma_faces:
        f[tag_layer] = 2  # recessed glowing magma channel

    for f in orig_faces:
        n = f.normal.copy()
        for v in f.verts:
            v.co += n * 0.072  # raise crust plate to r≈0.55 above glowing seam!
        f[tag_layer] = 1  # dark obsidian crust plate

    # Re-scale cleanly to outer radius 0.55.
    bm.verts.ensure_lookup_table()
    max_r = max(v.co.length for v in bm.verts)
    if max_r > 0:
        s = 0.55 / max_r
        for v in bm.verts:
            v.co *= s

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()

    face_tags = [f[tag_layer] for f in bm.faces]
    mesh = bpy.data.meshes.new("vfx_molten_core")
    bm.to_mesh(mesh)
    bm.free()

    uv_layer = mesh.uv_layers.new(name="UVMap")
    mesh.uv_layers.active = uv_layer
    loop_uvs: List[float] = []
    loop_cols: List[Color4] = []

    for fi, poly in enumerate(mesh.polygons):
        poly.use_smooth = False
        tag = face_tags[fi] if fi < len(face_tags) else 0
        is_magma = tag == 2
        for li in poly.loop_indices:
            co = mesh.vertices[mesh.loops[li].vertex_index].co
            rad = co.length
            # Spherical UVs for magma scrolling.
            u = 0.5 + math.atan2(co.y, co.x) / math.tau
            w = 0.5 + math.asin(max(-1.0, min(1.0, co.z / max(1e-5, rad)))) / math.pi
            loop_uvs.extend((u, w))
            if is_magma:
                # Inner seam verts (lower radius) glow hottest (R=1.0), bevel lip cools toward crust.
                seam_t = smoothstep(0.545, 0.495, rad)
                loop_cols.append((
                    0.35 + 0.65 * seam_t,      # R: hot fracture vein
                    1.0 - 0.65 * seam_t,       # G: bevel ridge right on lip!
                    0.32 + 0.55 * (1.0 - seam_t),  # B: recessed AO inside channel
                    0.95 * seam_t + 0.12,      # A: high subsurface thickness in lava
                ))
            else:
                loop_cols.append((0.0, 0.78, 0.88, 0.08))  # dark beveled obsidian plate

    uv_layer.data.foreach_set("uv", loop_uvs)
    set_color_attr(mesh, loop_cols)
    mesh.update()
    obj = bpy.data.objects.new("vfx_molten_core", mesh)
    bpy.context.collection.objects.link(obj)
    return obj


def add_hex_prism(
    bm: bmesh.types.BMesh,
    tag_layer,
    z0: float,
    z1: float,
    r0: float,
    r1: float,
    sides: int = 6,
    angle_offset: float = 0.0,
    tag_side: int = 0,
    tag_bot: int = 0,
    tag_top: int = 0,
) -> None:
    bot = []
    top = []
    for i in range(sides):
        a = angle_offset + (i / sides) * math.tau
        bot.append(bm.verts.new(Vector((math.cos(a) * r0, math.sin(a) * r0, z0))))
        top.append(bm.verts.new(Vector((math.cos(a) * r1, math.sin(a) * r1, z1))))
    for i in range(sides):
        ni = (i + 1) % sides
        f = bm.faces.new((bot[i], bot[ni], top[ni], top[i]))
        f[tag_layer] = tag_side
    fb = bm.faces.new(list(reversed(bot)))
    fb[tag_layer] = tag_bot
    ft = bm.faces.new(top)
    ft[tag_layer] = tag_top


def make_arc_insulator() -> bpy.types.Object:
    """3 tiered chamfered hex ceramic-steel collars stacked around glowing plasma core rod (y=0..1.0, r=0.38)."""
    bm = bmesh.new()
    tag_layer = bm.faces.layers.int.new("vfx_tag")

    # Central glowing plasma core rod (tag 5).
    add_hex_prism(bm, tag_layer, 0.04, 0.96, 0.13, 0.11, sides=6, angle_offset=0.26, tag_side=5, tag_bot=5, tag_top=5)
    # Base steel pedestal.
    add_hex_prism(bm, tag_layer, 0.0, 0.13, 0.34, 0.28, sides=6, angle_offset=0.0, tag_side=0, tag_bot=0, tag_top=0)
    # 3 tiered insulator collars (underside tag 3 = plasma bounce glow, outer/top tag 0 = dark ceramic steel).
    collars = [
        (0.22, 0.34, 0.38, 0.32),
        (0.46, 0.58, 0.34, 0.28),
        (0.70, 0.82, 0.30, 0.24),
    ]
    for z0, z1, r0, r1 in collars:
        add_hex_prism(bm, tag_layer, z0, z1, r0, r1, sides=6, angle_offset=0.0, tag_side=0, tag_bot=3, tag_top=0)
    # Top finial cap.
    add_hex_prism(bm, tag_layer, 0.88, 1.0, 0.20, 0.09, sides=6, angle_offset=0.0, tag_side=0, tag_bot=3, tag_top=0)

    def color_fn(co: Vector, n: Vector, tag: float, is_bev: bool) -> Color4:
        is_core = tag >= 4.5
        is_under = 2.5 <= tag < 4.5
        # Crisp ridge highlight along insulator collar rims so hardware pops under key light.
        is_rim = (not is_core) and (not is_under) and abs(n.z) > 0.35
        r_col = 1.0 if is_core else (0.72 if is_under else 0.0)
        g_col = 1.0 if (is_bev or is_rim) else (0.35 if is_core else 0.18)
        b_col = 0.95 if is_core else clamp01(0.18 + 0.82 * co.z)
        a_col = 0.85 if is_core else 0.08
        return (r_col, g_col, b_col, a_col)

    return finalize_solid_mesh("vfx_arc_insulator", bm, color_fn, uv_scale=1.2, bevel_width=0.0)


def make_holo_beacon() -> bpy.types.Object:
    """Industrial Logistics projector: tripod plinth, slotted mast, alignment fins, floating beveled diamond lens."""
    bm = bmesh.new()
    tag_layer = bm.faces.layers.int.new("vfx_tag")

    # Hex tripod plinth (z=0..0.18).
    add_hex_prism(bm, tag_layer, 0.0, 0.18, 0.34, 0.24, sides=6, angle_offset=0.0, tag_side=0, tag_bot=0, tag_top=0)
    # Armored tapered mast (z=0.18..0.82).
    add_hex_prism(bm, tag_layer, 0.18, 0.82, 0.16, 0.11, sides=6, angle_offset=0.52, tag_side=1, tag_bot=0, tag_top=0)
    # Glowing emitter ring collar below floating lens (z=0.78..0.88).
    add_hex_prism(bm, tag_layer, 0.78, 0.88, 0.15, 0.19, sides=6, angle_offset=0.52, tag_side=5, tag_bot=0, tag_top=5)

    # 3 outer alignment fins spaced 120 deg around mast.
    for i in range(3):
        a = (i / 3.0) * math.tau
        ca, sa = math.cos(a), math.sin(a)
        px, py = -sa * 0.032, ca * 0.032
        pts_in_b = Vector((ca * 0.14, sa * 0.14, 0.14))
        pts_out_b = Vector((ca * 0.34, sa * 0.34, 0.04))
        pts_out_t = Vector((ca * 0.26, sa * 0.26, 0.72))
        pts_in_t = Vector((ca * 0.12, sa * 0.12, 0.84))
        off = Vector((px, py, 0.0))
        l0, l1, l2, l3 = [bm.verts.new(p + off) for p in (pts_in_b, pts_out_b, pts_out_t, pts_in_t)]
        r0, r1, r2, r3 = [bm.verts.new(p - off) for p in (pts_in_b, pts_out_b, pts_out_t, pts_in_t)]
        for f in (
            bm.faces.new((l0, l1, l2, l3)),
            bm.faces.new((r3, r2, r1, r0)),
            bm.faces.new((l1, r1, r2, l2)),
            bm.faces.new((l2, r2, r3, l3)),
            bm.faces.new((l0, r0, r1, l1)),
            bm.faces.new((l3, r3, r0, l0)),
        ):
            f[tag_layer] = 2

    # Hovering beveled diamond holographic lens (z=0.96..1.35).
    lens_ring = [
        bm.verts.new(Vector((math.cos(i * math.tau / 6.0) * 0.18, math.sin(i * math.tau / 6.0) * 0.18, 1.15)))
        for i in range(6)
    ]
    lens_top = bm.verts.new(Vector((0.0, 0.0, 1.35)))
    lens_bot = bm.verts.new(Vector((0.0, 0.0, 0.96)))
    for i in range(6):
        ni = (i + 1) % 6
        ft = bm.faces.new((lens_ring[i], lens_ring[ni], lens_top))
        fb = bm.faces.new((lens_ring[ni], lens_ring[i], lens_bot))
        ft[tag_layer] = 6
        fb[tag_layer] = 6

    def color_fn(co: Vector, n: Vector, tag: float, is_bev: bool) -> Color4:
        if tag >= 5.5:
            # Hovering holo diamond lens.
            return (0.88, 1.0 if is_bev else 0.35, 0.95, 0.92)
        if tag >= 4.5:
            # Glowing emitter collar.
            return (1.0, 0.45, 0.85, 0.65)
        if tag >= 0.5 and tag < 1.5 and 0.32 < co.z < 0.72:
            # Vertical mint emitter slit along mast ribs.
            ang = math.atan2(co.y, co.x)
            slit = 1.0 if abs(math.sin(ang * 3.0)) > 0.78 else 0.0
            return (slit, 0.6 if is_bev else 0.12, clamp01(0.20 + 0.65 * co.z), 0.15)
        # Tactical slate plinth & alignment fins.
        return (0.0, 0.75 if tag >= 1.5 else 0.25, clamp01(0.18 + 0.72 * (co.z / 1.35)), 0.06)

    return finalize_solid_mesh("vfx_holo_beacon", bm, color_fn, uv_scale=1.2, bevel_width=0.0)


# ---------------------------------------------------------------------------
# Build, verify, and export
# ---------------------------------------------------------------------------

def tri_count(obj: bpy.types.Object) -> int:
    return sum(max(0, len(p.vertices) - 2) for p in obj.data.polygons)


def inspect_glb(path: Path) -> None:
    """Quick binary GLB header + JSON sanity check."""
    import json
    raw = path.read_bytes()
    magic, version, length = struct.unpack_from("<III", raw, 0)
    assert magic == 0x46546C67 and version == 2, f"Invalid GLB header: {magic:#x} v{version}"
    chunk_len, chunk_type = struct.unpack_from("<II", raw, 12)
    assert chunk_type == 0x4E4F534A, "First GLB chunk is not JSON"
    gltf = json.loads(raw[20 : 20 + chunk_len].decode("utf-8"))
    images = gltf.get("images", [])
    materials = gltf.get("materials", [])
    meshes = gltf.get("meshes", [])
    print(f"[GLB] size={len(raw)} bytes ({len(raw)/1024:.1f} KB), meshes={len(meshes)}, materials={len(materials)}, images={len(images)}")
    assert len(images) == 0, f"Expected 0 embedded images, got {len(images)}"
    assert len(raw) < MAX_GLB_BYTES, f"GLB exceeds {MAX_GLB_BYTES} bytes: {len(raw)}"
    for m in meshes:
        prim = m["primitives"][0]
        attrs = sorted(prim["attributes"].keys())
        assert "POSITION" in attrs and "NORMAL" in attrs and "TEXCOORD_0" in attrs and "COLOR_0" in attrs, (
            f"Mesh {m['name']} missing required attributes: {attrs}"
        )


def main() -> None:
    clear_scene()

    builders = [
        # Group A: 8 Volumetric Erosion Shells
        ("A", make_flame_funnel),
        ("A", make_flame_lick),
        ("A", make_blast_dome),
        ("A", make_shock_torus),
        ("A", make_shock_wedge),
        ("A", make_slash_crescent),
        ("A", make_vortex_funnel),
        ("A", make_shield_baffle),
        # Group B: 7 Lit Sculpted 3D Solids
        ("B", make_crystal_obelisk),
        ("B", make_crystal_cluster),
        ("B", make_ice_shard),
        ("B", make_slag_chunk),
        ("B", make_molten_core),
        ("B", make_arc_insulator),
        ("B", make_holo_beacon),
    ]

    total_a = 0
    total_b = 0
    print("=== Containment 3D VFX Mesh Kit Build ===")
    for group, fn in builders:
        obj = fn()
        # Apply rotation/scale cleanly at origin.
        bpy.ops.object.select_all(action="DESELECT")
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        tris = tri_count(obj)
        if group == "A":
            total_a += tris
        else:
            total_b += tris
        xs = [v.co.x for v in obj.data.vertices]
        ys = [v.co.y for v in obj.data.vertices]
        zs = [v.co.z for v in obj.data.vertices]
        # Convert Blender (x,y,z) bounds to glTF Y-up (x,z,-y).
        print(
            f"  [{group}] {obj.name:<22s} tris={tris:3d}  "
            f"gltfX=[{min(xs):+.2f},{max(xs):+.2f}] "
            f"gltfY=[{min(zs):+.2f},{max(zs):+.2f}] "
            f"gltfZ=[{-max(ys):+.2f},{-min(ys):+.2f}]"
        )
        assert tris <= MAX_TRIS_PER_MESH, f"{obj.name} exceeds {MAX_TRIS_PER_MESH} tris: {tris}"

    total = total_a + total_b
    print(f"--- Totals: Group A={total_a} tris, Group B={total_b} tris, ALL={total} tris ---")
    assert total <= MAX_TOTAL_TRIS, f"Total tris {total} exceeds budget {MAX_TOTAL_TRIS}"

    # Optional gentle vertex welding + crisp export without redundant bloat.
    # Re-center molten core to exact 0.55 radius.
    # Export plain GLB with zero embedded textures.
    OUTPUT_GLB.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(OUTPUT_GLB),
        export_format="GLB",
        export_yup=True,
        export_normals=True,
        export_texcoords=True,
        export_attributes=True,
        export_materials="NONE",
        export_apply=True,
    )
    inspect_glb(OUTPUT_GLB)
    print(f"Wrote {OUTPUT_GLB}")


if __name__ == "__main__":
    main()
