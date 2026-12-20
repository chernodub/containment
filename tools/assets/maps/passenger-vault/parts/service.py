"""Recessed machinery on the two spans and the service landings.

The floor generator sinks the same rectangles into its continuous skin before
these castings go in. Positive Z is limited to the polished lips at 21 mm.
"""

import sys
from pathlib import Path

import numpy as np

_PARTS = str(Path(__file__).resolve().parent)
if _PARTS not in sys.path:
    sys.path.insert(0, _PARTS)

from kit import surface
from kit.shapes import outline, rect
from shared import BRIDGE_N, BRIDGE_S, NORTH_CHASM_N, bar, box, box_xy

CENTRE = (BRIDGE_N + BRIDGE_S) / 2
NORTH = NORTH_CHASM_N + 3.25
RAIL_OFFSET, RAIL_LENGTH = .83, 15.24
AXLE, FLANGE = .57, .109
STOP_OFFSET, STOP_WIDTH = .34, .093
# Park against the east buffer with 16 mm between the flange and snubber.
TOW_X = 17.50 + RAIL_LENGTH/2 - STOP_OFFSET - STOP_WIDTH/2 - FLANGE - .016 - AXLE

# Fitting, centre, length, breadth, turn. Ends of the trolley run are beside
# the bearings. Leave a gap round the broken ladder on the north lip.
FITTINGS = [
    ("lid", 18.06, -39.56, 4.93, 1.94, 0),        # inlet lift under the arriving load
    ("lid", 22.09, -32.41, 2.71, 1.39, 0),        # remove to clean the sump
    ("lid", 30.97, -18.86, 3.46, 1.64, 90),       # east battery service
    ("lid", 8.29, -15.75, 2.67, 1.41, 90),
    ("lid", 13.99, NORTH + 1.96, 3.60, 1.39, 0),
    ("pipes", 32.39, -19.53, 6.46, .74, 90),
    ("pipes", 3.34, -15.03, 5.86, .83, 90),
    ("pump", 4.08, -20.83, 3.65, 1.62, 90),
    ("rail", 17.50, CENTRE - RAIL_OFFSET, RAIL_LENGTH, .40, 0),
    ("rail", 17.50, CENTRE + RAIL_OFFSET, RAIL_LENGTH, .40, 0),
    ("web", 17.50, CENTRE - 2.61, 13.36, 1.01, 0),
    ("web", 13.41, CENTRE + 2.63, 5.18, .98, 0),
    ("web", 21.59, CENTRE + 2.63, 5.18, .98, 0),
    ("web", 12.96, NORTH - 2.61, 4.28, .90, 0),
    ("web", 22.04, NORTH - 2.61, 4.28, .90, 0),
]
# Only the well edges need rollers. The north side sits on the airlock sill.
for y in (CENTRE - 2.56, CENTRE + 2.56, NORTH - 2.56):
    for x in (9.71, 25.29):
        FITTINGS.append(("bearing", x, y, 1.88, 1.04, 0))


def rebates():
    """Outside of each folded return. The narrow land keeps the joint watertight."""
    for _, x, y, length, width, angle in FITTINGS:
        w, d = (width, length) if angle else (length, width)
        yield np.array(box_xy(x - w/2, x + w/2, y - d/2, y + d/2))


def surround(kit, w, d, lip=.01):
    section = [(-.06, -.06), (-.06, -.19), (.055, -.19), (.055, -.025),
               (.029, lip), (-.04, lip), (-.06, -.008)]
    kit.sweep(outline(section, 0), [(x, y, 0) for x, y in box(w, d)],
              closed=True, finish="primer", wear=0)


def shaft(kit, x, y, z, length, r, finish, across=False, sides=10):
    axis = (90, 0, 0) if across else (0, 90, 0)
    h = length / 2
    kit.lathe([(0, -h), (r, -h), (r, h), (0, h)], sides, r=0,
              at=(x, y, z), turn=axis, finish=finish, wear=0)


def lid(kit, w, d):
    # The underframe is visible through two wide recessed lifting pockets.
    for sign in (-1, 1):
        bar(kit, box(.13, .145), (sign*w*.34, -d/2, -.134), (sign*w*.34, d/2, -.134), "dark")
    holes = [rect(.50, .19, .023, sign * w * .27, .33 - d/2) for sign in (-1, 1)]
    cover = kit.plate(rect(w - .20, d - .20, .04), .106, holes=holes, edge=.027,
                      at=(0, 0, -.111), finish="glacier", group="vault-plating", wear=.86, cut=.48)
    # Pitting darkens the edge where water seeps down past the lifting rail.
    surface.tint(cover, 0x324855, lambda p: .29 * surface.noise(p, 1.7, 48))
    for sign in (-1, 1):
        x = sign * w * .27
        shaft(kit, x, .33 - d/2, -.04, .55, .036, "steel")
        shaft(kit, x, d/2 - .076, -.059, .50, .072, "slate")
        for dx in (-.18, .18):
            shaft(kit, x + dx, d/2 - .076, -.059, .108, .080, "steel")
            kit.plate(rect(.111, .24, 0), .094, edge=.011, finish="steel",
                      at=(x + dx, d/2 - .21, -.078))
    if w > 4:
        # The landing hoist folds in two. Its centre spline carries the cradle.
        bar(kit, box(.068, .081), (0, -d/2 + .08, -.039), (0, d/2 - .08, -.039), "dark")
        for x in (-1.84, 1.84):
            kit.plate(rect(.44, .68, .055), .092, edge=.023, finish="primer", at=(x, 0, -.083))
            shaft(kit, x, 0, -.074, .30, .095, "steel")


def web(kit, w, d, kind):
    """The flange supports triangular grates above pipes on a lower stringer."""
    pump = kind == "pump"
    lines = [(-.21, .078, "steel"), (.11, .047, "brass")] if pump else [(-.12, .062, "petrol")]
    if kind == "pipes":
        lines.append((.11, .048, "brass"))
    for dy, r, finish in lines:
        shaft(kit, 0, dy, -.154, w + .03, r, finish)
        for x in np.linspace(.37 - w/2, w/2 - .37, max(2, round(w/1.82))):
            shaft(kit, x, dy, -.154, .135, r + .02, "steel")
    # Keep a visible fall to the sump beneath the pump's removable steel strainer.
    if pump:
        for dy in (-.56, .48):
            shaft(kit, 0, dy, -.177, w, .102, "slate")
        for x in (-.89, .89):
            kit.lathe([(0, -.23), (.158, -.23), (.158, -.063), (0, -.063)],
                      10, r=0, finish="brass", at=(x, .36, 0))
            kit.lathe([(0, -.077), (.109, -.077), (.109, -.046), (0, -.046)],
                      8, r=0, finish="dark", at=(x, .36, 0))
    n = round(w / (.21 if pump else .68))
    pitch = (w - .12) / n
    for i in range(n):
        x = (i - n/2) * pitch - .023
        dx = .025 if pump else pitch / 2
        y = (d/2 - .026) * (-1)**i
        z = -.033 if pump or i % 2 else -.041
        bar(kit, box(.073 if pump else .093, .074), (x + pitch/2 - dx, y, z),
            (x + pitch/2 + dx, -y, z), "steel" if pump else "slate")
    if pump:
        bar(kit, box(.105, .07), (-w/2, .14, -.016), (w/2, .14, -.016), "steel")
    else:
        for i in range(2, n, 3):
            x = (i - n/2) * pitch
            bar(kit, box(.142, .16), (x, -d/2, -.061), (x, d/2, -.061), "primer")


def bearing(kit):
    # Two opposed cheeks hold the axle ends below the expansion comb.
    for side in (-1, 1):
        bar(kit, box(.157, .20), (-.94, side*.364, -.104), (.94, side*.364, -.104), "petrol")
        shaft(kit, side*.211, 0, -.133, .78, .131, "steel", True)
        for y in (-.245, .245):
            shaft(kit, side*.211, y, -.133, .073, .147, "brass", True)
    for x in (-.66, .66):
        kit.plate(rect(.40, .82, .05), .183, edge=.038, finish="slate", at=(x, 0, -.172))
        for y in (-.24, .24):
            kit.lathe([(0, 0), (.063, 0), (.063, .041), (0, .041)], 6, r=0,
                      finish="dark", at=(x, y, -.021))


def tow_rail(kit, length, side):
    """Continuous recessed rail. The inboard flange clears the crown and both lips."""
    half = length / 2
    # The rail bed rises from the bottom of the tray to the wheel tread at -186 mm.
    bar(kit, box(.174, .042), (-half, 0, -.240), (half, 0, -.240), "dark")
    bar(kit, box(.124, .055), (-half, 0, -.2135), (half, 0, -.2135), "steel")
    for end in (-1, 1):
        # A bolted end casting with a rubber snubber faces the wheel at each end.
        kit.plate(rect(.26, .32, .03), .267, edge=.024, finish="petrol",
                  at=(end * (half - .177), 0, -.252))
        kit.plate(rect(STOP_WIDTH, .25, 0), .214, edge=0, finish="rubber",
                  at=(end * (half - STOP_OFFSET), 0, -.21))
        for dy in (-.082, .082):
            kit.lathe([(0, 0), (.044, 0), (.044, .049), (0, .049)],
                      6, r=0, finish="brass", at=(end * (half - .17), dy, -.028))
    # Four wheels sit on the two crowns. Short stub axles leave the deck
    # between the channels intact all the way across the bridge.
    for dx in (-AXLE, AXLE):
        x = TOW_X - 17.50 + dx
        shaft(kit, x, 0, -.098, .144, .088, "steel", True, sides=12)
        shaft(kit, x, -side*.080, -.098, .030, FLANGE, "brass", True, sides=12)
        shaft(kit, x, -side*.008, -.098, .25, .038, "dark", True)
        kit.plate(rect(.255, .038, 0), .163, edge=0, finish="petrol",
                  at=(x, -side*.119, -.15))


def trolley(kit):
    """The thin tow plate slides over the deck on the four inboard axle blocks."""
    with kit.placed(at=(TOW_X, CENTRE, 0)):
        # The underside passes above the guide lips. Recessed eyes leave the
        # walking surface clear when the detachable tow yoke is put away.
        eyes = [rect(.285, .43, .04, dx, 0) for dx in (-.345, .345)]
        # Short ears sit on the axle blocks. Cut back the web between them
        # to expose both tracks and the deck running beneath the carriage.
        edge = [(-.72, .62), (-.64, .725), (-.45, .725), (-.30, .40),
                (.30, .40), (.45, .725), (.64, .725), (.72, .62)]
        plate = edge + [(x, -y) for x, y in reversed(edge)]
        kit.plate(outline(plate[::-1], 0), .015, holes=eyes, edge=.004, finish="petrol",
                  at=(0, 0, .006))
        for x in (-.345, .345):
            kit.plate(rect(.32, .46, .04), .006, edge=0, finish="rubber", at=(x, 0, .005))
            kit.plate(rect(.098, .48, 0), .012, edge=0, finish="brass", at=(x, 0, .004))


def build(kit):
    for kind, x, y, w, d, angle in FITTINGS:
        with kit.placed(at=(x, y, 0), turn=angle):
            surround(kit, w, d, -.006 if kind == "rail" else .01)
            if kind == "lid":
                lid(kit, w, d)
            elif kind == "bearing":
                bearing(kit)
            elif kind == "rail":
                tow_rail(kit, w, 1 if y > CENTRE else -1)
            else:
                web(kit, w, d, kind)

    trolley(kit)
