"""A standard freight coupling with an extra, living seal."""

FINISHES = {
    'deck': ('paint', 0x586978, 0x8B9FAB),
    'slate': ('paint', 0x40566A, 0x849AAC),
    'hull': ('paint', 0x1D3044, 0x4F697E),
    'cold': ('paint', 0x8097A1, 0xC9D8D6),
    'pearl': ('paint', 0xD4DDD8, 0xFFF9E9),
    'bone': ('paint', 0xC3AC85, 0xF5DDB2),
    'marine': ('paint', 0x24767C, 0x72BBC1),
    'enamel': ('paint', 0x197882, 0x78B6B4),
    'liner': ('paint', 0x51858D, 0x99BCB9),
    'under': ('paint', 0x112032, 0x26374A),
    'rib': ('paint', 0x233349, 0x42506A),
    'leather': ('soft', 0xAD7245, 0xE4BB80),
    'hose': ('soft', 0x994C2D, 0xD38549),
    'sky': ('paint', 0x61A5B6, 0xB1DEDB),
    'rime': ('paint', 0xA7CAE0, 0xF0FFFB),
    'seal': ('paint', 0xA77245, 0xFFE6A5),
    'tread': ('soft', 0x465968, 0x758890),
    'saffron': ('paint', 0xE2A541, 0xFFE388),
    'red': ('paint', 0x96362A, 0xF38856),
    'glassblue': ('metal', 0x365979, 0x87B2C7),
    'steel': ('metal', 0xAABAC3, 0xEEF4EE),
    'iron': ('metal', 0x566879, 0x93A5AB),
    'brass': ('metal', 0xDA9552, 0xFFDE92),
    'dark': ('metal', 0x2A3843, 0x50687C),
    'rubber': ('soft', 0x18202B, 0x384353),
    'pad': ('soft', 0x080D16, 0x141E29),
    'night': ('soft', 0x01030A, 0x01030A),
    'pane': ('glass', 0x2C5473),
    'glint': ('glass', 0x71AEC8),
    'void': ('glow', 0x000000, 0x000000),
    'star': ('glow', 0xD6EEFF),
    'halogen': ('glow', 0xBCE7FF),
    'sodium': ('glow', 0xFFAD46),
    'ember': ('glow', 0x641A1C),
    'signal': ('glow', 0xF63821),
    'resin': ('paint', 0x331638, 0x765084),
    'skin': ('paint', 0x66356F, 0xAA719C),
    'wet': ('metal', 0xBF97BF, 0xEEDBE8),
    'pulse': ('glow', 0xBB6FB6),
}
PARTS = ['visitor', 'throat', 'ports', 'sutures', 'deck', 'quay', 'machines', 'locks', 'hatches', 'watch', 'mooring']

# Static deck shadows (plan x, y, height, source radius, reach, strength).
AREA_LIGHTS = [
    (989, 305, 196, 27, 742, 0.82),  # Daylight above the graft
    (323, 393, 105, 19, 382, 0.67),  # Port docking lamp
    (1320, 312, 117, 15, 445, 0.69),  # Starboard landing light
]
