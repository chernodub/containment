"""Split race. The original conductor is burning through its violet insulation."""
from importlib import import_module

FINISHES = {
    **import_module('containment-annulus.map').FINISHES,
    'uv': ('glow', 0xffefd9),
    'plasma': ('glow', 0xffead9),
    'beam': ('glow', 0xffe6cd),
    'lamp': ('glow', 0xffefb5),
    'hot': ('glow', 0xffebd0),
    'copper': ('metal', 0xc46b40, 0xffc48a),
    'blued': ('metal', 0x56496a, 0xbd99a1),
    'oxide': ('paint', 0x8e4737, 0xe4a56a),
    'linen': ('soft', 0xaf9673, 0xe1cfac),
    'umber': ('soft', 0x48322f, 0x95745f),
    'smoke': ('paint', 0x313344, 0x696e84),
    'grate': ('metal', 0x485261, 0xbdc1c3),
    'warm': ('paint', 0xd49961, 0xffebb5),
    'pilot': ('glow', 0xb39aff),
    'window': ('glass', 0x223147),
    'graphite': ('soft', 0x242439, 0x434259),
}

PARTS = ['deck', 'reactor', 'leaves', 'hull', 'well', 'bus', 'service', 'magazines', 'busbar']

# Static deck shadows (plan x, y, height, source radius, reach, strength).
AREA_LIGHTS = [
    (1028, 325, 171, 24, 696, 0.49),  # Cold gantry above the last bank
    (630, 527, 118, 22, 737, 0.86),  # Heat rising out of the open bore
]
