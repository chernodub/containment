"""Diagnostic gallery. A live test circuit for every passenger deck."""

FINISHES = {
    'deck': ('paint', 0x51616B, 0x82949B),
    'slate': ('paint', 0x374D61, 0x8097A9),
    'hull': ('paint', 0x192A3A, 0x47627A),
    'cold': ('paint', 0x8B9FA8, 0xC9D8D6),
    'pearl': ('paint', 0xD4DDD8, 0xFFF9E9),
    'enamel': ('paint', 0x247977, 0x78B6B4),
    'tread': ('soft', 0x394857, 0x617787),
    'steel': ('metal', 0xAABAC3, 0xEEF4EE),
    'iron': ('metal', 0x566879, 0x93A5AB),
    'brass': ('metal', 0xDA9552, 0xFFDE92),
    'dark': ('metal', 0x2A3843, 0x50687C),
    'rubber': ('soft', 0x15202C, 0x384353),
    'pad': ('soft', 0x080D16, 0x141E29),
    'night': ('soft', 0x030711, 0x0C1726),
    'bus': ('paint', 0x299D95, 0x78D9BC),
    'ochre': ('paint', 0xF5A128, 0xFFDD78),
    'shell': ('paint', 0xE2E3D7, 0xFFFAE3),
    'tape': ('soft', 0xFFFCED, 0xFFFFFF),
    'live': ('glow', 0x73F4DA),
    'halogen': ('glow', 0xBCE7FF),
    'sodium': ('glow', 0xFFAD46),
    'ember': ('glow', 0x6B1E26),
    'sleeper': ('glow', 0x50CAD1),
    'lamp': ('glow', 0xF5FDF8),
    'line': ('glow', 0xF89214),
    'cell-bed': ('paint', 0x254751, 0x345D60),
    'cell-seat': ('paint', 0x395864, 0x527779),
    'glass': ('glass', 0xB3E3F0),
    'reflection': ('glass', 0x467077),
    'glint': ('glass', 0xD5F9FF),
}

PARTS = ['ship', 'bench', 'instruments', 'locks', 'cell', 'gallery', 'radiograph']

# Static deck shadows (plan x, y, height, source radius, reach, strength).
AREA_LIGHTS = [
    (293, 414, 79, 31, 660, 0.67),  # Cutaway on the west wall
    (635, 426, 151, 29, 643, 0.54),  # Fan of light from the instrument bench
]
