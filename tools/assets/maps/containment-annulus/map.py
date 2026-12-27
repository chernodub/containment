"""Containment annulus. An intact power train and its inspection race."""

FINISHES = {
    # The clean side of the shielding gate, including both return lines.
    'deck': ('paint', 0x637277, 0x93a7aa),
    'grip': ('soft', 0x303d43, 0x53646a),
    'slate': ('paint', 0x3f5159, 0x71868f),
    'hull': ('paint', 0x233640, 0x51636a),
    'ivory': ('paint', 0xe7dcbf, 0xffffeb),
    'lens': ('paint', 0x11212c, 0x385560),
    'cold': ('paint', 0x699eae, 0xc3e7e5),
    'ochre': ('paint', 0xcc8335, 0xf6c580),
    'steel': ('metal', 0xb9c4c4, 0xf0f6ea),
    'iron': ('metal', 0x67787c, 0xb1c4c7),
    'brass': ('metal', 0xdaa567, 0xffde9d),
    'dark': ('metal', 0x344044, 0x6a7e83),
    'rubber': ('soft', 0x151f23, 0x343e45),
    'pad': ('soft', 0x0b141a, 0x1e292d),
    'night': ('soft', 0x040a10, 0x0a141a),
    'tape': ('soft', 0xfffced, 0xffffff),
    'ice': ('glow', 0xb9e8ef),
    'alloy': ('metal', 0xf5fbff, 0xffffff),
    'violet': ('paint', 0x746592, 0xafa1cf),
    'ceramic': ('paint', 0x968bb7, 0xe7dfff),
    'uv': ('glow', 0xb9a6ff),
    'ash': ('paint', 0x192735, 0x3e5361),
    'edge': ('paint', 0x9997b4, 0xd1d2ee),
    'field': ('glow', 0xe6dbff),
    'shell': ('paint', 0x414460, 0x8889a8),
    'apron': ('paint', 0x536069, 0x8b9b9f),
    'porcelain': ('paint', 0xc3cdd5, 0xf0f6ff),
    'race': ('paint', 0x4c576e, 0x8491a8),
    'tile': ('paint', 0xa2abc1, 0xbfc6dc),
    'seat': ('paint', 0x67748a, 0xa2abc1),
    'lamp': ('glow', 0xf8f2ff),
    'alive': ('glow', 0x50cad1),
    'indigo': ('paint', 0x2d2750, 0x695e95),
    'conductor': ('paint', 0xe4b773, 0xffebc3),
    'enamel': ('paint', 0xeeeafc, 0xffffff),
    'beam': ('glow', 0x6844ff),
    'plasma': ('glow', 0x9676ff),
    # Annulus covers only. Overload uses the original finishes above.
    'satin': ('paint', 0xc5d5da, 0xf6ffff),
    'liner': ('paint', 0x405e6c, 0x80b1b8),
    'quartz': ('glass', 0x456685, 0xe9f9ff),
    'lilac': ('paint', 0xb5acd4, 0xe7dfff),
    'return': ('glow', 0x37ced1),
    'intake': ('glow', 0x9463ff),
}

PARTS = ['core', 'shield', 'gallery', 'reader', 'lock', 'deck', 'inductor']

# Static deck shadows (plan x, y, height, source radius, reach, strength).
AREA_LIGHTS = [
    (572, 451, 159, 26, 791, 0.82),  # Return from the upper shield
    (228, 319, 105, 13, 382, 0.55),  # Berth repeater
]
