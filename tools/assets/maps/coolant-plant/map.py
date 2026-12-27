"""Last warm return. Ivory pump, seawater enamel and a single torn copper run."""

FINISHES = {
    'deck': ('paint', 0x596567, 0x97aaa7),
    'grip': ('soft', 0x323d40, 0x59676b),
    'slate': ('paint', 0x3e5055, 0x85969a),
    'hull': ('paint', 0x22343a, 0x55666a),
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
    'warm': ('glow', 0xffd096),
    'amber': ('glow', 0xff982a),
    'skin': ('paint', 0x9d5260, 0xd27970),
    'resin': ('paint', 0xae6861, 0xe9aa80),
    'suture': ('soft', 0xf2c288, 0xffe6bc),
    'graft': ('soft', 0x412235, 0x78445a),
}

PARTS = ['deck', 'hull', 'drive', 'branch', 'sleeve', 'service', 'basins', 'locks', 'return_valve']

# Static deck shadows (plan x, y, height, source radius, reach, strength).
AREA_LIGHTS = [
    (1133, 407, 197, 27, 812, 0.75),  # Slatted covers above the dry crossing
    (476, 452, 113, 24, 496, 0.69),  # West column over the intake
]
