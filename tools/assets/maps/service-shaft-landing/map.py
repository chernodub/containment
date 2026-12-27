"""A lit hoist above a dry boarding span. The watch took the camera off its stand."""

FINISHES = {
    'deck': ('paint', 0x647075, 0x94a2a3),
    'burnish': ('metal', 0x82755e, 0xe6d7ac),
    'abyss': ('soft', 0x010509, 0x06111a),
    'grip': ('soft', 0x303d43, 0x53646a),
    'slate': ('paint', 0x40525c, 0x788e95),
    'hull': ('paint', 0x233640, 0x51636a),
    'jacket': ('paint', 0x61797c, 0xacc5c3),
    'ivory': ('paint', 0xe7dcbf, 0xffffeb),
    'sea': ('paint', 0x21736f, 0x79c4ad),
    'deep': ('paint', 0x134946, 0x568378),
    'cold': ('paint', 0x699eae, 0xc3e7e5),
    'oxide': ('paint', 0x933928, 0xdf7145),
    'ochre': ('paint', 0xd98927, 0xffd173),
    'hot': ('paint', 0xc06433, 0xffaa64),
    'steel': ('metal', 0xb9c4c4, 0xf0f6ea),
    'iron': ('metal', 0x67787c, 0xb1c4c7),
    'brass': ('metal', 0xdaa567, 0xffde9d),
    'copper': ('metal', 0xcc713d, 0xffc583),
    'dark': ('metal', 0x344044, 0x6a7e83),
    'rubber': ('soft', 0x151f23, 0x343e45),
    'pad': ('soft', 0x0b141a, 0x1e292d),
    'night': ('soft', 0x040a10, 0x0a141a),
    'tape': ('soft', 0xfffced, 0xffffff),
    'live': ('glow', 0x94ffd2),
    'ice': ('glow', 0xb9e8ef),
    'warm': ('glow', 0xffcd86),
    'amber': ('paint', 0x9e481b, 0xffad48),
    'rope': ('paint', 0xc59b62, 0xffdc95),
    'guide': ('paint', 0x426577, 0x8db0b9),
    'signal': ('glow', 0x5494a5),
    'well': ('soft', 0x111f2a, 0x283641),
    'depth': ('soft', 0x060e18, 0x12212a),
    'laminate': ('glass', 0x465f69),
}

PARTS = ['deck', 'span', 'well', 'hull', 'gallery', 'brake', 'hoist', 'car', 'eye', 'governor', 'outlets']

# Static deck shadows (plan x, y, height, source radius, reach, strength).
AREA_LIGHTS = [
    (1053, 387, 144, 26, 679, 0.75),  # Lift cage light
    (153, 416, 91, 16, 457, 0.72),  # Side light at the brake
]
