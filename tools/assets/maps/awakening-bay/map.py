"""Awakening bay: one pod hangs open over the well, the others sleep on below."""

# name: (material, color, worn edge color)
FINISHES = {
    "ceramic": ("paint", 0xC4CACC, 0x59636A),   # pale enamel on frames and pod shells
    "petrol": ("paint", 0x2C4654, 0x8996A0),    # machine housings
    "primer": ("paint", 0x59646A, 0x98A2A8),    # plain structure nobody polishes
    "steel": ("metal", 0x8B9298, 0xBFC6CA),
    "dark": ("metal", 0x3A4146, 0x7F888D),
    "rubber": ("soft", 0x181B1E, 0x2C3135),
    "hose": ("soft", 0x262C31, 0x3B4349),
    "pad": ("soft", 0x857D72, 0x9A9286),        # upholstery
    "webbing": ("soft", 0x2D3236, 0x4A5156),    # straps
    "cloth": ("soft", 0xB7AE9E, 0xC9C1B3),
    "tape": ("soft", 0xEAE6DA, 0xEAE6DA),
    "frost": ("paint", 0xD3E5EE, 0xE6F2F7),
    "resin": ("metal", 0x2A1418, 0x4A2A2C),     # what the creatures build with, hardened and glossy
    "rim": ("glow", 0xC9EEFF, 0xC9EEFF),        # light inside an open pod
    "life": ("glow", 0x8FE3FF, 0x8FE3FF),       # a sleeper is alive
    "amber": ("glow", 0xFFAE45, 0xFFAE45),      # the AI is watching
    "warm": ("glow", 0xFFC27A, 0xFFC27A),
    "ice": ("glass", 0xBFE2F0, 0xBFE2F0),
}

PARTS = ["pod", "gantry", "well"]
