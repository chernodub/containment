# VFX Asset Generators

The clean-slate GKIP VFX Engine (`src/render/vfx/core/`) is texture-free and uses procedural 3-band cel/SDF shaders. The only shipped binary asset is the original MIT 3D solid-mesh kit:

- `build_vfx_meshes.py`: headless Blender script rebuilding `public/assets/vfx/vfx-meshes.glb`.

```sh
blender -b -P tools/assets/vfx/build_vfx_meshes.py
```

Legacy flipbook/atlas generators (`build_atlas.py`, `unpack.py`, `build_boon_masks.py`, `build_cel_flipbooks.py`, `requirements.txt`) have been removed.
