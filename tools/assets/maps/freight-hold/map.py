"""Town kits and survey gear, unpacked in a different order than intended."""

FINISHES = {
    'grow': ('glow', 0xA7F6B2),
    'sprout': ('paint', 0xC0DA65, 0xEFFAA0),
    'leaf': ('paint', 0x309057, 0xABDC89),
    'blue': ('paint', 0x265E8B, 0x94BCCD),
    'wood': ('paint', 0xB07643, 0xEAC491),
    'canvas': ('soft', 0xAD9264, 0xD9C197),
    'copper': ('metal', 0xD27B43, 0xFFC789),
    'patina': ('paint', 0x715D4E, 0xC29565),
    'mill': ('paint', 0x505D64, 0xB7BAB0),
    'dock': ('paint', 0x503B60, 0x85688F),
    'garnet': ('glow', 0xDE4031),
    'deck': ('paint', 0x687683, 0xA1ADB0),
    'slate': ('paint', 0x42596B, 0x8CA3B1),
    'hull': ('paint', 0x203144, 0x536D81),
    'cold': ('paint', 0x81989D, 0xC4D5CF),
    'pearl': ('paint', 0xDCE2D7, 0xFFF9E9),
    'bone': ('paint', 0xC3AC85, 0xF5DDB2),
    'reed': ('paint', 0x689786, 0xBDD2A0),
    'marine': ('paint', 0x24767C, 0x72BBC1),
    'enamel': ('paint', 0x197882, 0x78B6B4),
    'liner': ('paint', 0x588184, 0x99BCB9),
    'tread': ('soft', 0x50687A, 0x799498),
    'saffron': ('paint', 0xDF9F32, 0xFFE388),
    'red': ('paint', 0xAD4234, 0xF38856),
    'glassblue': ('metal', 0x366280, 0x87B2C7),
    'steel': ('metal', 0xAABAC3, 0xEEF4EE),
    'iron': ('metal', 0x566879, 0x93A5AB),
    'brass': ('metal', 0xDA9552, 0xFFDE92),
    'dark': ('metal', 0x2A3843, 0x50687C),
    'rubber': ('soft', 0x192331, 0x354052),
    'pad': ('soft', 0x090E16, 0x171F25),
    'sling': ('soft', 0xE2B352, 0xF8DB89),
    'resin': ('paint', 0x442937, 0x815052),
    'wax': ('paint', 0x9C6047, 0xD4876B),
    'halogen': ('glow', 0xC5ECFF),
    'sodium': ('glow', 0xFFAB49),
    'ember': ('glow', 0x661A14),
    'signal': ('glow', 0xE13219),
}
PARTS = ['lift', 'containers', 'town', 'exit', 'deck', 'hull', 'bays', 'tug']

# Static deck shadows (plan x, y, height, source radius, reach, strength).
AREA_LIGHTS = [
    (532, 88, 213, 22, 988, 0.82),  # Sodium rooflight over the crane street
    (897, 712, 125, 16, 343, 0.61),  # Truck work light
]
