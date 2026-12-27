"""The last manual interlock. Green cast housings carried forward from the safety station."""
FINISHES = {
    'quartz': ('glass', 0x567F96, 0xD4EFEF),
    'mica': ('paint', 0xD6DBD1, 0xFAF8D8),
    'patina': ('paint', 0x437C73, 0xAED5B8),
    'boot': ('soft', 0x223337, 0x67726D),
    'lino': ('soft', 0x34494E, 0x657876),
    'tin': ('paint', 0x869DAB, 0xCDDEE0),
    'ash': ('paint', 0x333F51, 0x687A88),
    'porcelain': ('paint', 0xB4ACD1, 0xE2DDF3),
    'deck': ('paint', 0x586673, 0x87969F),
    'apron': ('paint', 0x485763, 0x748591),
    'slate': ('paint', 0x40505D, 0x8396A1),
    'hull': ('paint', 0x233440, 0x52646A),
    'cold': ('paint', 0x7394A0, 0xACCAD1),
    'ivory': ('paint', 0xDDD3BA, 0xFFF9E6),
    'enamel': ('paint', 0x337F70, 0x85AF96),
    'jade': ('paint', 0x183F39, 0x64987E),
    'ochre': ('paint', 0xDB8929, 0xFFD577),
    'steel': ('metal', 0xB9C4C4, 0xF0F6EA),
    'iron': ('metal', 0x67787C, 0xB1C4C7),
    'brass': ('metal', 0xDAA567, 0xFFDE9D),
    'copper': ('metal', 0xAC6036, 0xFFC582),
    'dark': ('metal', 0x344044, 0x6A7E83),
    'rubber': ('soft', 0x151F23, 0x343E45),
    'pad': ('soft', 0x0B141A, 0x1E292D),
    'night': ('soft', 0x04070A, 0x0C141C),
    'hide': ('soft', 0x23505A, 0x688D8F),
    'seam': ('soft', 0x406B71, 0x749799),
    'tape': ('soft', 0xFFFCED, 0xFFFFFF),
    'lamp': ('glow', 0xFFE1A8),
    'violet': ('paint', 0x746592, 0xAFA1CF),
    'ceramic': ('paint', 0x968BB7, 0xE7DFFF),
    'uv': ('glow', 0xB9A6FF),
    'white': ('glow', 0xF8F2FF),
    'indigo': ('paint', 0x2D2750, 0x695E95),
    'conductor': ('paint', 0xE4B773, 0xFFEBC3),
    'heater': ('glow', 0xFF7836),
    'grip': ('paint', 0xDD5511, 0xF39638),
}
PARTS = ['interlock', 'chair', 'isolator', 'hull', 'locks', 'deck', 'recorder']

# Static deck shadows (plan x, y, height, source radius, reach, strength).
AREA_LIGHTS = [
    (369, 397, 101, 12, 470, 0.8),  # Reading lamp over the desk
    (729, 350, 104, 14, 398, 0.55),  # Instrument light behind the isolator
]
