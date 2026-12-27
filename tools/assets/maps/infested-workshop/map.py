"""One task light still burning on the watch's copy mill."""

FINISHES = {
    'deck': ('paint', 0x657277, 0x8e9da0),
    'grip': ('soft', 0x303d43, 0x53646a),
    'slate': ('paint', 0x3f5159, 0x71868f),
    'hull': ('paint', 0x233640, 0x51636a),
    'jacket': ('paint', 0x61797c, 0xacc5c3),
    'ivory': ('paint', 0xe7dcbf, 0xffffeb),
    'sea': ('paint', 0x21736f, 0x79c4ad),
    'deep': ('paint', 0x134946, 0x568378),
    'cold': ('paint', 0x699eae, 0xc3e7e5),
    'oxide': ('paint', 0x933928, 0xdf7145),
    'ochre': ('paint', 0xcc8335, 0xf6c580),
    'steel': ('metal', 0xb9c4c4, 0xf0f6ea),
    'iron': ('metal', 0x67787c, 0xb1c4c7),
    'brass': ('metal', 0xdaa567, 0xffde9d),
    'dark': ('metal', 0x344044, 0x6a7e83),
    'rubber': ('soft', 0x151f23, 0x343e45),
    'pad': ('soft', 0x0b141a, 0x1e292d),
    'night': ('soft', 0x040a10, 0x0a141a),
    'tape': ('soft', 0xfffced, 0xffffff),
    'hot': ('paint', 0xc06433, 0xffaa64),
    'amber': ('paint', 0xcb7735, 0xffd383),
    'horn': ('paint', 0xf0af5e, 0xffea9f),
    'marrow': ('paint', 0xa94445, 0xf98554),
    'film': ('glass', 0x7796a1),
    'honey': ('glow', 0xffb354),
    'ice': ('glow', 0xb9e8ef),
    'warm': ('glow', 0xffd998),
    'rope': ('paint', 0xc59b62, 0xffdc95),
    'alloy': ('metal', 0xf5fbff, 0xffffff),
    'satin': ('paint', 0xc5d5da, 0xf6ffff),
    'resin': ('paint', 0xc4d965, 0xfaffac),
    'wax': ('paint', 0x8c9842, 0xd5d980),
    'wet': ('paint', 0xf6ffad, 0xffffdb),
    'rind': ('paint', 0x593051, 0xb36982),
    'skin': ('paint', 0x9b506d, 0xe39c97),
    'vein': ('paint', 0x9dba66, 0xe1e192),
    'glaze': ('glow', 0xefffff),
    'sap': ('glow', 0xa6c656),
}

PARTS = ['deck', 'lift', 'mill', 'benches', 'hull', 'tram', 'tooling', 'extractor', 'workholding', 'finishing',
         'cooling_rack']

# Static deck shadows (plan x, y, height, source radius, reach, strength).
AREA_LIGHTS = [
    (401, 173, 164, 18, 747, 0.75),  # Louvers above the casting table
    (983, 427, 107, 20, 768, 0.67),  # Coolant spill from the stock bed
]
