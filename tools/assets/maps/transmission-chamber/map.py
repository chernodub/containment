"""A silent watch, with one intact line to the antenna outside."""

FINISHES = {
    'deck': ('paint', 0x52626C, 0x84949E),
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
    'night': ('soft', 0x01030A, 0x01030A),
    'bus': ('paint', 0x299D95, 0x78D9BC),
    'live': ('glow', 0x73F4DA),
    'halogen': ('glow', 0xBCE7FF),
    'sodium': ('glow', 0xFFAD46),
    'scale': ('glow', 0x889399),
    'lock': ('glow', 0x12D060),
    'pointer': ('glow', 0xFF6933),
    'crystal': ('glass', 0x6E98A1, 0xB6CFD6),
    'ember': ('glow', 0x6B1E26),
}

PARTS = ['antenna', 'deck', 'hull', 'locks', 'receiver', 'aperture', 'machinery',
         'service', 'returns', 'recess', 'watch', 'conduits', 'matcher']

# Static deck shadows (plan x, y, height, source radius, reach, strength).
AREA_LIGHTS = [
    (510, 299, 149, 25, 917, 0.84),  # Daylight from the array window
    (1127, 500, 86, 17, 355, 0.55),  # Niche at the other end of the sight line
]
