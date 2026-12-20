"""Landing coaming. Local X runs clockwise, positive Y is always outboard."""
from math import atan2, degrees, tan

from kit.shapes import outline, plate, rect


# Split the perimeter at the niche, two-metre duct mouths and pressure entry.
RIM = [(780, 16), (840, 16), (886, 62), (950, 62), (1014, 62),
       (1164, 62), (1276, 174), (1276, 324), (1288, 336), (1288, 388),
       (1288, 508), (1288, 780), (1288, 844), (1288, 912), (1156, 1044),
       (370, 1044), (306, 1044), (244, 1044), (20, 820), (20, 308),
       (92, 236), (92, 228), (92, 164), (92, 96), (172, 16), (510, 16)]
DUCTS = {(950, 62), (1288, 780), (370, 1044), (92, 228)}


def build(k):
    points = [complex(x, -y) / 32 for x, y in RIM]
    edges = [b - a for a, b in zip(points, points[1:])]
    angles = [atan2(d.imag, d.real) for d in edges]
    joints = [0] + [tan((a - b) / 2) for a, b in zip(angles, angles[1:])] + [0]
    for i, d in enumerate(edges):
        p = points[i] + d / 2
        with k.placed(at=(p.real, p.imag, 0), turn=degrees(angles[i])):
            if RIM[i] in DUCTS:
                _duct(k, 1.94 if d.real > 0 else .36 if d.real < 0 else .68)
            elif RIM[i] == (1288, 388):
                _entry(k)
            else:
                h = 2.64 if d.real > 0 and not d.imag else .64
                if d.real > 0 and d.imag and abs(d) > 2:
                    h = 1.48
                if d.real < 0:
                    h = .32
                _wall(k, abs(d), joints[i], joints[i + 1], h, RIM[i])


def _block(k, finish, x, y, width, depth, base, top, radius=0):
    k.add(plate(rect(width, depth, radius), top - base), finish,
          at=(x, y, base), wear=.34)


def _wall(k, length, left, right, h, start):
    # Mitre each course independently so the short doglegs stay closed.
    def course(finish, near, far, base, top):
        def ends(y):
            # Stop the west bevel before it reaches the brake duct jamb.
            # Continue both sides along the west wall's outward normal.
            if start == (20, 308) and y > .42:
                return -length / 2 - left * y, length / 2 + right * .42 - (y - .42)
            if start == (92, 236):
                return -length / 2 - left * min(y, .42), length / 2
            return -length / 2 - left * y, length / 2 + right * y

        a, b = ends(near)
        c, d = ends(far)
        loop = [(a, near), (b, near), (d, far), (c, far)]
        if near < .42 < far:
            if start == (20, 308):
                loop.insert(2, (ends(.42)[1], .42))
            elif start == (92, 236):
                loop.append((ends(.42)[0], .42))
        loop = outline(loop, r=0)
        k.add(plate(loop, top - base, edge=.012), finish, at=(0, 0, base), wear=.24)

    course('hull', 0, .76, -.50, .17)
    course('dark', .56, .96, -.46, h - .13)
    course('hull', .16, .69, .11, h - .07)
    course('slate', .04, .82, h - .12, h)
    if length < 1.5:
        return

    # Leave room for the inside mitres at both ends of a run.
    bays = max(1, round(length / 3.4))
    pitch = (length - .9) / bays
    for i in range(bays):
        x = (i - (bays - 1) / 2) * pitch
        if h > 2:
            _block(k, 'slate', x, .155, pitch - .21, .19, .13, 1.85, .045)
            _block(k, 'deep', x, .19, pitch - .25, .23, 1.94, 2.27)
        if pitch > 1.5:
            _block(k, 'iron', x, .51, pitch - .48, .19, h - .05, h + .035)
    for i in range(1, bays):
        x = (i - bays / 2) * pitch
        _block(k, 'dark', x, .44, .27, .85, .08, h + .09, .04)
        _block(k, 'iron', x, .38, .15, .76, h + .04, h + .14)


def _duct(k, h):
    # Open throat with a sunken grate. Cut the hood back on the low walls
    # so the aperture remains visible from the south.
    _block(k, 'night', 0, .63, 2, 1.26, -.5, -.11)
    _block(k, 'pad', 0, 1.12, 1.96, .31, -.19, h - .07)
    for i in range(-3, 4):
        _block(k, 'dark', i * .2, .56, .08, .93, -.16, -.045)
    for side in (-1, 1):
        _block(k, 'hull', side * .885, .61, .27, 1.18, -.23, h, .045)
        _block(k, 'steel', side * .88, .29, .14, .39, h - .06, h + .04)
    _block(k, 'sea', 0, .12, 1.61, .16, -.18, .025)
    _block(k, 'slate', 0, .99, 2.06, .55, h - .13, h + .065, .06)
    _block(k, 'rubber', 0, .83, 1.25, .32, h, h + .11)
    _block(k, 'ice', 0, .78, .96, .16, h + .07, h + .15)


def _entry(k):
    # Fixed leaves echo the outfall lock. Keep the low shoe at the deck
    # edge and carry the taller guides on the rear of the pressure case.
    _block(k, 'pad', 0, .69, 3.82, .64, -.5, 1.34)
    for side in (-1, 1):
        _block(k, 'deep', side * .94, .41, 1.85, .39, -.36, 1.39, .05)
        _block(k, 'sea', side * .95, .29, 1.64, .25, .13, 1.43, .06)
        _block(k, 'ivory', side * .17, .24, .21, .25, .06, 1.48)
        _block(k, 'iron', side * .96, .15, 1.36, .24, -.22, .29)
        for offset in (19, 46):
            _block(k, 'slate', side * offset / 32, .26, .125, .32, .24, 1.47)
        _block(k, 'dark', side * 1.88, .51, .33, .97, -.42, 1.59, .055)
        _block(k, 'steel', side * 1.88, .51, .22, .77, 1.53, 1.65)
        _block(k, 'ice', side * 1.88, .28, .14, .24, 1.61, 1.70)
