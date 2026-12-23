# Containment VFX Assets

The VFX reboot uses a unified, texture-free graphic-kinetic shader engine (`src/render/vfx/core/`) paired with one original Blender solid-mesh kit:

- `vfx-meshes.glb`: original MIT 3D solid geometries rebuilt via `tools/assets/vfx/build_vfx_meshes.py`.
- Analytical SDF stamps, animated UV-travel ribbons, ballistic particles, and 2-step cel-shaded 3D solids live directly in `src/render/vfx/core/`.

No raster VFX flipbooks or particle atlases ship with the game.
