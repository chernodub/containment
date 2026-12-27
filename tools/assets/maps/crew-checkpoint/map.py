"""Portable armour, steel inspection equipment and the torn watch-post plenum."""

FINISHES = {
    "armour": ("paint", 0xC7D2D1, 0xF5F1DD),
    "pearl": ("paint", 0x859BA5, 0xC1CED4),
    "slate": ("paint", 0x42596B, 0x7B98A8),
    "deck": ("paint", 0x657988, 0x869BA5),
    "gunmetal": ("paint", 0x293949, 0x607382),
    "hull": ("paint", 0x192839, 0x354A59),
    "steel": ("metal", 0x909FA6, 0xD4DDD7),
    "dark": ("metal", 0x344351, 0x637581),
    "rubber": ("soft", 0x111921, 0x283039),
    "brass": ("metal", 0xD7A03E, 0xFFE9A2),
    "ochre": ("paint", 0xCC7A29, 0xF6B865),
    "red": ("paint", 0x8B3027, 0xCB6450),
    "canvas": ("soft", 0x665D43, 0xA59467),
    "resin": ("paint", 0x301420, 0x893546),
    "suture": ("paint", 0x753041, 0xBB6D65),
    "halogen": ("glow", 0xDCF5FF, 0xFBFFFE),
    "amber": ("glow", 0xFF9629, 0xFFB343),
    "signal": ("glow", 0xE42D17, 0xFF6550),
    "ember": ("glow", 0x501621, 0x672125),
}

PARTS = ["deck", "hull", "gate", "equipment", "shields", "reload", "plenum", "floodlight"]

# Static deck shadows (plan x, y, height, source radius, reach, strength).
AREA_LIGHTS = [
    (822, 364, 96, 11, 483, 0.73),  # Searchlight on the watch platform
    (312, 644, 74, 10, 377, 0.68),  # Portable flood beside the barrier
    (1236, 486, 154, 17, 435, 0.45),  # Inspection light through the far grille
]
