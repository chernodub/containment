"""The armourer stopped the rotary magazine between two stations."""

FINISHES = {
    "armour": ("paint", 0xC7D2D1, 0xF5F1DD),
    "pearl": ("paint", 0x859BA5, 0xC1CED4),
    "slate": ("paint", 0x42596B, 0x7B98A8),
    "deck": ("paint", 0x657988, 0x869BA5),
    "oiled": ("paint", 0x807263, 0xC5BFAA),
    "scuffed": ("paint", 0x677780, 0xB4B6A9),
    "recess": ("paint", 0x151D26, 0x3D4143),
    "well": ("soft", 0x08121E, 0x253444),
    "burnish": ("paint", 0xB99571, 0xD4CCB4),
    "alloy": ("paint", 0x677C89, 0xB1CED9),
    "russet": ("paint", 0x8B4628, 0xDA9860),
    "felt": ("soft", 0x453A34, 0xA4896B),
    "gunmetal": ("paint", 0x293949, 0x607382),
    "hull": ("paint", 0x192839, 0x354A59),
    "steel": ("metal", 0x909FA6, 0xD4DDD7),
    "dark": ("metal", 0x344351, 0x637581),
    "blued": ("metal", 0x0B1119, 0x182634),
    "rubber": ("soft", 0x111921, 0x283039),
    "brass": ("metal", 0xD7A03E, 0xFFE9A2),
    "ochre": ("paint", 0xCC7A29, 0xF6B865),
    "canvas": ("soft", 0x665D43, 0xA59467),
    "hide": ("soft", 0xB59666, 0xF9D89D),
    "halogen": ("glow", 0xDCF5FF, 0xFBFFFE),
    "amber": ("glow", 0xFF9629, 0xFFB343),
    "signal": ("glow", 0xE42D17, 0xFF6550),
    "ember": ("glow", 0x501621, 0x672125),
    "pad": ("soft", 0x080D13, 0x161D24),
    "warm": ("glow", 0xFFD49D, 0xFFF4DC),
    "enamel": ("paint", 0xE2DFCB, 0xFFFAE2),
    "shoe": ("paint", 0xF19429, 0xFFD784),
}

PARTS = ["indexer", "lock", "bench", "exit", "deck", "hull", "linker"]

# Static deck shadows (plan x, y, height, source radius, reach, strength).
AREA_LIGHTS = [
    (145, 432, 123, 24, 601, 0.7),  # Open vault
    (898, 381, 69, 11, 316, 0.7),  # Work light at the ammunition feed
]
