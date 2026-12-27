"""Interlocks. Oiled green enamel against a worn brown magnesium deck."""
FINISHES = {
    'sightglass': ('glass', 0xC2D3BF),
    'cord': ('soft', 0x746A54, 0xB49D72),
    'file': ('paint', 0x3B655C, 0x9EAE88),
    'kraft': ('soft', 0xAE8755, 0xD5B57F),
    'vellum': ('soft', 0xC8AB74, 0xF5D79C),
    'ribbon': ('soft', 0x882F25, 0xAD5035),
    'deck': ('paint', 0x7B7064, 0xB7A58B),
    'tread': ('soft', 0x534D48, 0x8A7B69),
    'slate': ('paint', 0x454947, 0x979688),
    'hull': ('paint', 0x252A2C, 0x666B67),
    'cold': ('paint', 0x8B9FA8, 0xC9D8D6),
    'porcelain': ('paint', 0xDDD3BA, 0xFFF9E6),
    'enamel': ('paint', 0x23685F, 0x85AF96),
    'jade': ('paint', 0x183F39, 0x64987E),
    'oxblood': ('paint', 0x84382B, 0xC37448),
    'ochre': ('paint', 0xDB8929, 0xFFD577),
    'steel': ('metal', 0xABB1AD, 0xF5F5E3),
    'iron': ('metal', 0x626664, 0xA6B2AA),
    'brass': ('metal', 0xCF9658, 0xFFE6A5),
    'copper': ('metal', 0xAC6036, 0xFFC582),
    'dark': ('metal', 0x34373A, 0x69757C),
    'rubber': ('soft', 0x191B20, 0x393F44),
    'pad': ('soft', 0x0C1015, 0x22252C),
    'night': ('soft', 0x04070A, 0x0C141C),
    'paper': ('soft', 0xFFEACA, 0xFFF7E4),
    'stock': ('soft', 0xD6B581, 0xFFDEAA),
    'ink': ('soft', 0x37221B, 0x5C3926),
    'tape': ('soft', 0xFFFCED, 0xFFFFFF),
    'live': ('glow', 0x79F0CA),
    'halogen': ('glow', 0xBCE7FF),
    'lamp': ('glow', 0xFFE1A8),
    'sodium': ('glow', 0xFFAB3B),
    'sleeper': ('glow', 0x50CAD1),
}
PARTS = ['hull', 'locks', 'shelter', 'reader', 'instruments', 'bolts', 'archive', 'accumulator', 'repairs', 'escapement']

# Static deck shadows (plan x, y, height, source radius, reach, strength).
AREA_LIGHTS = [
    (803, 636, 96, 16, 425, 0.78),  # Lamp over the record
    (196, 401, 111, 12, 538, 0.74),  # Side light over the latch
]
