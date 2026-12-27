"""Awakening bay: one pod hangs open over the well, the others sleep on below."""

# name: (material, color, worn edge color)
FINISHES = {
    "ceramic": ("paint", 0xC4CACC, 0x59636A),   # pale enamel on frames and pod shells
    "enamel": ("paint", 0x97A4AB, 0xC2CCD1),    # frames to be found in the dark, a step lighter than the deck
    "petrol": ("paint", 0x385465, 0x8996A0),    # machine housings
    "primer": ("paint", 0x59646A, 0x98A2A8),    # plain structure nobody polishes
    "steel": ("metal", 0x8B9298, 0xBFC6CA),
    "dark": ("metal", 0x3A4146, 0x7F888D),
    "silicone": ("soft", 0x36848B, 0x6CB2B1),   # oxygen mask
    "rubber": ("soft", 0x181B1E, 0x2C3135),
    "hose": ("soft", 0x262C31, 0x3B4349),
    "pad": ("soft", 0x857D72, 0x9A9286),        # upholstery
    "webbing": ("soft", 0x2D3236, 0x4A5156),    # straps
    "cloth": ("soft", 0xB7AE9E, 0xC9C1B3),
    "tape": ("soft", 0xEAE6DA, 0xEAE6DA),
    "frost": ("paint", 0xD3E5EE, 0xE6F2F7),
    "cream": ("paint", 0xD3C5AE, 0x8F8371),     # the recovery hall is painted warmer than the thaw side
    "wall": ("paint", 0x8A7C69, 0x6E6353),      # the same paint, kept calm behind the lamps
    "linen": ("soft", 0xD9CFBD, 0xE6DED0),
    "leather": ("soft", 0x84573B, 0xA9764F),    # chairs people are meant to sit in
    "cork": ("soft", 0x7E634B, 0x97795D),       # floor for bare feet
    "hull": ("paint", 0x1B2329, 0x36424A),      # everything past the walls
    "resin": ("paint", 0x351A22, 0x5A343C),     # what the creatures build with, hardened
    "rim": ("glow", 0xC9EEFF, 0xC9EEFF),        # light inside an open pod
    "dawn": ("glow", 0xF0B070, 0xF0B070),       # the big lamp that teaches eyes to see again
    "brood": ("glow", 0x4A0D16, 0x4A0D16),      # deep inside a hatch, barely there
    "life": ("glow", 0x62D2FF, 0x62D2FF),       # a sleeper is alive
    "amber": ("glow", 0xFFAE45, 0xFFAE45),      # the AI is watching
    "warm": ("glow", 0xFFA94E, 0xFFA94E),
    "beam": ("glow", 0xFFC77E, 0xFFC77E),       # the doctor's lamp, the brightest thing at the exit
    "ice": ("glass", 0xBFE2F0, 0xBFE2F0),
}

PARTS = ["floor", "pod", "gantry", "well", "hall", "medical", "walls", "hatches", "cradles", "west", "door", "litter"]

# Static deck shadows (plan x, y, height, source radius, reach, strength).
AREA_LIGHTS = [
    (1171, 256, 400, 35, 815, 0.77),  # Morning lamp over the litter
    (531, 531, 134, 30, 287, 0.57),  # Open pod
    (1136, 944, 288, 36, 448, 0.58),  # Walking rails
]
