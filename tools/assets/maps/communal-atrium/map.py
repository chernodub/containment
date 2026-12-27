"""Communal atrium: an untouched New Earth arrival party sits beneath a repeating
artificial sunset while brood resin conduits drink quietly from the great tree's
cracked irrigation manifold."""

# name: (material, base color, worn edge color)
FINISHES = {
    "terrazzo": ("paint", 0x6E787C, 0x939D9F),     # calm circular stone promenade courses
    "travertine": ("paint", 0x9C9484, 0xBFB7A5),   # warm limestone spoke sills, basin kerb & planters
    "curb": ("paint", 0x4B575E, 0x7A8890),         # dark architectural stone plinths, pilasters & canal liners
    "wall": ("paint", 0x7D888E, 0xAAB5BA),         # circular conservatory bulkhead panelling & airlock leaves
    "canal_tile": ("paint", 0x223238, 0x3D525B),   # submerged dark teal-slate canal drainage tiles
    "water": ("paint", 0x13262E, 0x2C4B57),        # glistening dark greywater inside opened canals
    "hull": ("paint", 0x172128, 0x32414C),         # curved exterior conservatory ribs & ship pressure hull
    "brass": ("metal", 0xBF9752, 0xE8C784),        # sunset armillary ring, greywater pipes, valves & trolley rails
    "steel": ("metal", 0x8B949A, 0xC6CFD4),        # sliding airlock tracks, sills, clamps & fasteners
    "dark": ("metal", 0x263037, 0x5E6A73),         # cast-iron pried canal grates, louver housings & deep throats
    "bark": ("paint", 0x563E2E, 0x84654D),         # gnarled multi-stem olive/ficus heartwood trunk & roots
    "soil": ("soft", 0x221B16, 0x382E26),          # rich dark root-basin earth & planter soil
    "moss": ("soft", 0x244226, 0x3E643C),          # mossy root-collar groundcover & shaded lower fern beds
    "foliage": ("paint", 0x284F2C, 0x497546),      # terraced botanical canopy crowns & conservatory ferns
    "walnut": ("paint", 0x5C3F2C, 0x8A654B),       # welcome podium, catering trolley, tucked chairs & settee
    "linen": ("soft", 0xC6BCA9, 0xDFD6C4),         # pleated reception tablecloths, napkins, programmes & cushions
    "ceramic": ("paint", 0xD6CFC2, 0xEFE9DD),      # untouched reception plates, porcelain cups & platters
    "rubber": ("soft", 0x171B1F, 0x2D3339),        # airlock pressure gaskets, caster tires & pipe seals
    "resin": ("paint", 0x3D1622, 0x6E2E3E),        # surgical dark-oxblood brood-resin manifold couplers & arteries
    "sunset": ("glow", 0xFF6514, 0xFFB046),        # faceted golden-rose solar emitter vanes on armillary ring
    "fresnel": ("glow", 0xFFAA3A, 0xFFD680),       # brighter cores in the nine raised prisms
    "cove": ("glow", 0xFF7836, 0xFFBC67),          # recessed warm-dusk horizon coves on northern rotunda walls
    "amber": ("glow", 0xFFAE45, 0xFFAE45),         # the AI's Eye camera lens
    "door_status": ("glow", 0xFFB866, 0xFFB866),   # working north security airlock brow status lens
    "exit_beam": ("glow", 0xFFD08E, 0xFFD08E),     # twin hooded north exit threshold lamps
    "ember": ("glow", 0x4E0E18, 0x4E0E18),         # deep dim ember inside breached enemy hatches
    "glass": ("glass", 0xC8DCE2, 0xE6F4F8),        # coupe glasses, half-poured carafe & solar diffuser shields
}

PARTS = ["floor_and_canals", "walls_and_doors", "landmark", "reception_props", "filter"]

# Static deck shadows (plan x, y, height, source radius, reach, strength).
AREA_LIGHTS = [
    (1129, 266, 233, 24, 1108, 0.89),  # Last sun through the high garden panes
    (371, 659, 147, 24, 286, 0.42),  # Reading lamp by the west canal
]
