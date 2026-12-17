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
    "bark": ("paint", 0x5D4534, 0x8B6C54),         # gnarled multi-stem olive/ficus heartwood trunk & roots
    "soil": ("soft", 0x241D18, 0x3A3028),          # rich dark root-basin earth & planter soil
    "moss": ("soft", 0x375438, 0x557A52),          # mossy root-collar groundcover & shaded lower fern beds
    "foliage": ("paint", 0x4A7248, 0x7BA36D),      # terraced botanical canopy crowns & conservatory ferns
    "walnut": ("paint", 0x5C3F2C, 0x8A654B),       # welcome podium, catering trolley, tucked chairs & settee
    "linen": ("soft", 0xC6BCA9, 0xDFD6C4),         # pleated reception tablecloths, napkins, programmes & cushions
    "ceramic": ("paint", 0xD6CFC2, 0xEFE9DD),      # untouched reception plates, porcelain cups & platters
    "rubber": ("soft", 0x171B1F, 0x2D3339),        # airlock pressure gaskets, caster tires & pipe seals
    "resin": ("paint", 0x3D1622, 0x6E2E3E),        # surgical dark-oxblood brood-resin manifold couplers & arteries
    "sunset": ("glow", 0xFFA854, 0xFFD494),        # faceted golden-rose solar emitter vanes on armillary ring
    "cove": ("glow", 0xFFB668, 0xFFD8A0),          # recessed warm-dusk horizon coves on northern rotunda walls
    "amber": ("glow", 0xFFAE45, 0xFFAE45),         # the AI's Eye camera lens
    "door_status": ("glow", 0xFFB866, 0xFFB866),   # working north security airlock brow status lens
    "exit_beam": ("glow", 0xFFD08E, 0xFFD08E),     # twin hooded north exit threshold lamps
    "ember": ("glow", 0x4E0E18, 0x4E0E18),         # deep dim ember inside breached enemy hatches
    "glass": ("glass", 0xC8DCE2, 0xE6F4F8),        # coupe glasses, half-poured carafe & solar diffuser shields
}

PARTS = ["floor_and_canals", "walls_and_doors", "landmark", "reception_props"]
