"""Outbound line severed at the relay. The other circuit is still live."""

FINISHES = {
    'deck': ('paint', 0x445663, 0x72838D),
    'slate': ('paint', 0x354858, 0x758FA3),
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
    'ember': ('glow', 0x6B1E26),
}

PARTS = ['deck', 'skin', 'plenum', 'locks', 'banks', 'trunk', 'splice', 'signals', 'shutter', 'patch_bay']

# Static deck shadows (plan x, y, height, source radius, reach, strength).
AREA_LIGHTS = [
    (973, 85, 131, 32, 635, 0.64),  # Live bank over the cable trench
    (753, 420, 72, 17, 357, 0.69),  # Light on the cut splice
    (424, 728, 94, 15, 523, 0.75),  # Status lamps along the return
]
