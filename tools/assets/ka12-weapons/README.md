# Bathys arsenal

Original MIT geometry and procedural hard-surface generator for all five Containment player weapons (`pistol`, `rifle`, `shotgun`, `plasma`, `rocket`). The bake uses Blender 5.3 and the Node packer uses Khronos KTX-Software. Put `toktx` on PATH or set `TOKTX` to its executable path.

```sh
blender -b -t 3 -P tools/assets/ka12-weapons/weapons.py -- --round=5
node tools/assets/ka12-weapons/pack.mjs
```

Use `--forms` for rapid unbaked geometry/silhouette review renders without texture baking or GLB writes; `--only=rifle` limits generation to a single weapon. Keep `-t 3` bounded when running alongside sibling asset tasks.

The five silhouettes share ceramic casings, dark pressure seals and small status lamps. Study the broad painted shells and inset metal on [industrial rescue equipment](https://www.purplewave.com/auction/221011/item/KP9276/Hurst-Jaws_of_Life-Shop_Tools-Tools-Iowa) for material contrast. Compare each silhouette in the marine’s hands from the combat camera before detailing the isolated prop.

## Pipeline & Contracts

- **Bathys baking (`weapons.py`)**: Builds 1-segment beveled gameplay geometry alongside a matched 3-segment rounded-edge high-poly copy, baking 512×512 Cycles diffuse zones, ambient occlusion, geometric curvature edge wear, exploded part-isolated tangent-space bevel normals, and emissive maps (`plasma` coils/cells, `rocket` thermal rings and smart-optic lenses).
- **Socket & Attachment Precision**: Exports a main `<id>-ka12-arsenal` mesh plus exact float64 `muzzle` and `ejection` socket nodes aligned with the marine's right-hand `tag_weapon` frame and left-hand `SUPPORT_WRIST` contact targets in `src/render/weapons.ts`. The shotgun has an independently animated `fore-end` mesh on the shared atlas. Its action curve also drives the support wrist.
- **Shipping Compression (`pack.mjs`)**: Applies lossless `EXT_meshopt_compression` with 16-bit normal/UV quantization (preserving full-precision float32 `POSITION` and exact socket translations), writing KTX2 (`KHR_texture_basisu`: sRGB ETC1S colour/emission, linear UASTC+Zstd18 normal) shipping GLBs to `public/assets/models/<id>.glb` and matching meshopt+PNG fallback GLBs to `public/assets/models/plain/<id>.glb`.
- **Staging & Review Artifacts**: Staged uncompressed GLBs write to `artifacts/nextgen/ka12-final/weapons/models/`, and Cycles `three-quarter`, `side`, and `top` review renders plus baked map PNGs and `manifest.json` write to `artifacts/nextgen/ka12-final/weapons/round-5/`.
