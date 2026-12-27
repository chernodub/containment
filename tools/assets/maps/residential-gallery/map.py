"""Residential gallery: passengers' luggage queues before a sealed arrival gate while
warm cabin lamps spill through walls the brood cut open from within."""

# name: (material, base color, worn edge color)
FINISHES = {
    "ochre": ("soft", 0xC68A38, 0xE2B870),
    "lagoon": ("soft", 0x236971, 0x68979A),
    "madder": ("soft", 0xA04437, 0xCE7352),
    "indigo": ("soft", 0x282E55, 0x565679),
    "wool": ("soft", 0xD5C39F, 0xE5D7BF),
    "jade": ("paint", 0x286C68, 0x85A595),
    "oxhide": ("paint", 0x743933, 0xA66346),
    "pilot": ("glow", 0x245060, 0x245060),
    "slate": ("paint", 0x6A7883, 0x9AA8B2),       # cool brushed public street deck plating
    "curb": ("paint", 0x4C5964, 0x82919B),        # darker street kerbs, plinths and structural trim
    "bulkhead": ("paint", 0x8A959E, 0xB8C2C8),    # public corridor walls and arrival blast leaves
    "ivory": ("paint", 0xC8C0B0, 0x8C8375),       # warm habitation cabin wall panelling and doors
    "parquet": ("paint", 0x7E624A, 0xA6866A),     # warm wood-cork cabin flooring
    "wood": ("paint", 0x6A4C36, 0x9B7659),        # cabin desks, bunks, manifest podium and wedged chair
    "trunk": ("paint", 0x8B6746, 0xBD9772),       # chestnut colony steamer trunks and valises
    "cream_case": ("paint", 0xD5C9B5, 0xF0E7D7),  # bright sand/cream colony cases so cover outlines pop
    "child_case": ("paint", 0xA15B48, 0xCC8A76),  # muted terracotta child's small travel suitcase
    "steel": ("metal", 0x8E979D, 0xC8D0D5),       # door tracks, ramps, dogging bars, casters and wall studs
    "brass": ("metal", 0xBA9452, 0xE5C383),       # bellhop luggage cart rails, trunk clasps, latches and wheel
    "dark": ("metal", 0x2A333B, 0x6A757E),        # deep channels, track housings, lamp cowls and girders
    "hull": ("paint", 0x19222A, 0x35434E),        # exterior ship ribs, gangway spine and lower deck structure
    "rubber": ("soft", 0x171B1F, 0x2D3339),       # door gaskets, caster tires and luggage straps
    "insulation": ("soft", 0x8C8476, 0xA69E90),   # exposed honeycomb thermal core inside cut cabin walls
    "linen": ("soft", 0xCCC3AD, 0xE0D8C5),        # mattresses, pillows and folded clothes in the open trunk
    "blanket": ("soft", 0x4B6772, 0x6C8994),      # woven cabin runners, bunk blankets and open canvas sea-bag
    "resin": ("paint", 0x3C1721, 0x68303D),       # neat dark oxblood brood-resin sutures sealing wall cuts
    "flood": ("glow", 0xFFF0D4, 0xFFF0D4),        # arrival bulkhead boarding floodlight lenses
    "sealed": ("glow", 0xD83822, 0xD83822),       # sealed arrival bulkhead red lock strip
    "tungsten": ("glow", 0xFFB866, 0xFFB866),     # warm cabin desk, berth and bedside lamps
    "amber": ("glow", 0xFFAE45, 0xFFAE45),        # the AI's camera eye lens
    "door_status": ("glow", 0xFFB866, 0xFFB866),  # working east exit lintel status lens
    "exit_beam": ("glow", 0xFFD08E, 0xFFD08E),    # working east exit hooded threshold lamps
    "ember": ("glow", 0x4E0E18, 0x4E0E18),        # deep ember inside breached enemy hatches
    "glass": ("glass", 0xB8D0DC, 0xB8D0DC),       # thick recessed boarding vision slits on the arrival gate
}

PARTS = ["floor", "walls", "landmark", "cabins", "street_and_door", "porter_lift"]

# Static deck shadows (plan x, y, height, source radius, reach, strength).
AREA_LIGHTS = [
    (397, 669, 147, 19, 615, 0.77),  # Low lamp over the closed suite
    (1011, 166, 141, 16, 413, 0.69),  # Open vestibule
    (1382, 538, 141, 22, 436, 0.65),  # Cabin at the bend
]
