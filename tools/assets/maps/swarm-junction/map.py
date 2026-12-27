"""A stranded works motor drawn backwards into two living chambers."""

FINISHES = {
    'deck': ('paint', 0x637277, 0x93a7aa),
    'grip': ('soft', 0x303d43, 0x53646a),
    'slate': ('paint', 0x3f5159, 0x71868f),
    'hull': ('paint', 0x233640, 0x51636a),
    'jacket': ('paint', 0x61797c, 0xacc5c3),
    'ivory': ('paint', 0xe7dcbf, 0xffffeb),
    'sea': ('paint', 0x21736f, 0x79c4ad),
    'deep': ('paint', 0x134946, 0x568378),
    'lens': ('paint', 0x11212c, 0x385560),
    'cold': ('paint', 0x699eae, 0xc3e7e5),
    'oxide': ('paint', 0x933928, 0xdf7145),
    'ochre': ('paint', 0xcc8335, 0xf6c580),
    'amber': ('paint', 0xeaa644, 0xffdf84),
    'steel': ('metal', 0xb9c4c4, 0xf0f6ea),
    'iron': ('metal', 0x67787c, 0xb1c4c7),
    'brass': ('metal', 0xdaa567, 0xffde9d),
    'dark': ('metal', 0x344044, 0x6a7e83),
    'rubber': ('soft', 0x151f23, 0x343e45),
    'pad': ('soft', 0x0b141a, 0x1e292d),
    'night': ('soft', 0x040a10, 0x0a141a),
    'tape': ('soft', 0xfffced, 0xffffff),
    'ice': ('glow', 0xb9e8ef),
    'warm': ('glow', 0xffd998),
    'alloy': ('metal', 0xf5fbff, 0xffffff),
    'satin': ('paint', 0xc5d5da, 0xf6ffff),
    'heart': ('paint', 0x40263f, 0x8e4a6b),
    'rind': ('paint', 0x683957, 0xc38093),
    'skin': ('paint', 0xa1516b, 0xdf948c),
    'bone': ('paint', 0xd59e85, 0xffddaa),
    'wax': ('paint', 0x8c9842, 0xd5d980),
    'violet': ('paint', 0x746592, 0xafa1cf),
    'ceramic': ('paint', 0xb5acd4, 0xe7dfff),
    'uv': ('glow', 0xb9a6ff),
    'ash': ('paint', 0x192735, 0x3e5361),
    'muscle': ('paint', 0x54314e, 0xa47481),
    'resin': ('paint', 0xd68342, 0xffce81),
    'cast': ('paint', 0xf3cb8b, 0xffefd0),
    'berry': ('paint', 0x632341, 0xc8595a),
    'grout': ('paint', 0x415259, 0x708084),
    'teal': ('paint', 0x447472, 0x95b2a1),
    'cork': ('paint', 0x968974, 0xbfb799),
    'pith': ('paint', 0xa94445, 0xf08262),
    'sap': ('glow', 0xc9e467),
}

PARTS = ['deck', 'apron', 'track', 'car', 'tissue', 'anchors', 'drop', 'shielding', 'hull', 'boarding']

# Static deck shadows (plan x, y, height, source radius, reach, strength).
AREA_LIGHTS = [
    (326, 375, 117, 17, 660, 0.76),  # Windows over the boarding edge
    (1008, 476, 89, 13, 456, 0.71),  # Split in the service wall
]
