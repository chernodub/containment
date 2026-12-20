"""Pressure shell and the service trunks below the cut line."""

from math import atan2, degrees, hypot, tan

from kit.shapes import outline, rect


RIM = [(26, 266), (198, 90), (384, 90), (432, 42),
       (650, 42), (716, 108), (812, 108), (918, 214),
       (918, 522), (812, 628), (640, 628), (590, 678),
       (220, 678), (94, 552), (94, 486), (26, 486)]
DEPTH = 23 / 32


def build(kit):
    # Local X follows the clockwise plan. Positive Y points outboard.
    angles = [atan2(y - v, u - x) for (x, y), (u, v) in
              zip(RIM, RIM[1:] + RIM[:1])]
    for i, (x, y) in enumerate(RIM):
        if i in (3, 15):
            continue
        u, v = RIM[i + 1]
        length = hypot(u - x, v - y) / 32
        left = tan((angles[i - 1] - angles[i]) / 2)
        right = tan((angles[i] - angles[i + 1]) / 2)
        with kit.placed(at=(x / 32, -y / 32, 0), turn=degrees(angles[i])):
            _wall(kit, i, length, left, right)

    # Deep backing catches views between the trunks at oblique camera angles.
    kit.plate(rect(58, 46), .32, at=(15, -11, -3.32),
              finish='pad', group='exterior')
    for x, y, angle, span, z in (
        (-8, -22.5, 0, 46, -.64), (30, 3, -90, 25, -.87),
        (-1, -24, 90, 30, -1.12), (1, -14, 90, 20, -.69),
        (4, -26, 90, 11, -.94), (-3, .8, 0, 38, -1.42),
    ):
        with kit.placed(at=(x, y, 0), turn=angle):
            _trunk(kit, span, z)


def _wall(kit, i, length, left, right):
    north = i < 7
    height = 2.45 if north else 1.15 if i == 7 else .64 if i == 13 else .40
    top = height - .14 - .018 * (i % 2)

    # Mitre the backing, overlapping only outboard of the inner corners.
    a = 6 / 32 if i in (0, 4) else 0
    b = 6 / 32 if i in (2, 14) else 0
    start = a or DEPTH * left + .055
    end = b or DEPTH * right + .055
    section = outline([(-(a or .14 * left + .03), .14),
                       (length + (b or .14 * right + .03), .14),
                       (length + end, DEPTH), (-start, DEPTH)], 0)
    kit.plate(section, top + 3.08, at=(0, 0, -3.08), finish='rubber')

    def block(x, y, bottom, w, d, ceiling, finish, edge=.025):
        kit.plate(rect(w, d, 0), ceiling - bottom, edge=edge,
                  at=(x, y, bottom), finish=finish)

    lo = max(0, -left * DEPTH) + .11
    hi = length - max(0, -right * DEPTH) - .11
    count = max(1, round((hi - lo) / 2.25))
    pitch = (hi - lo) / count
    for j in range(count):
        x = lo + (j + .5) * pitch
        w = pitch - .19
        block(x, .206, -.24, w, .196, top - .045, 'hull', .047)
        block(x, .362, top - .085, w, .625, height - .036, 'slate', .04)
        if (i + j) % 3 == 0:
            block(x - .19 * w, .37, height - .075, .38 * w, .39,
                  height - .012, 'violet', .015)
        if north:
            # Leave every third bay open between shoulders for the supply pair.
            if (i + j) % 3 == 1:
                for side in (-1, 1):
                    block(x + side * .36 * w, .113, .38, .19 * w, .22,
                          2.03, 'slate')
                for dx in (-.105, .105):
                    kit.pipe([(x + dx, .10, .27), (x + dx, .10, 2.16)],
                             radius=.075, ends=('swage', 'swage'), n=10,
                             finish='iron', detail='dark')
            else:
                with kit.placed(at=(x, .205, 1.18), turn=(90, 0, 0)):
                    kit.plate(rect(w - .12, 1.54, 0), .20, edge=.045,
                              recesses=[(rect(w * .63, .87, 0), .085, .055)],
                              finish='slate')
            for z in (.12, 2.06):
                block(x, .143, z, w + .025, .24, z + .22, 'hull')
            if (i, j) in ((0, 1), (1, 2), (6, 0)):
                block(x, .031, 2.115, .68, .06, 2.215, 'lamp', .012)
    for j in range(count + 1):
        x = lo + pitch * j
        block(x, .345, -.32, .155, .68, height, 'hull', .035)
        block(x, .315, top - .12, .205, .46, height + .029, 'dark')


def _trunk(kit, span, z):
    def beam(x, y, base, w, d, high, finish, edge=0):
        kit.plate(rect(w, d, 0), high - base, edge=edge,
                  at=(x, y, base), finish=finish, group='exterior')

    count = round(span / 3.6)
    pitch = span / count
    for j in range(count + 1):
        x = j * pitch
        beam(x, 1.37, -3.12, .42, 3.6, z - .19, 'rubber')
        beam(x, 1.37, z - .34, .64, 3.42, z - .11, 'dark', .055)
    for y, r, finish in ((.53, .48, 'dark'), (1.72, .43, 'rubber'),
                         (2.59, .27, 'dark')):
        kit.pipe([(0, y, z), (span, y, z)], radius=r, n=10,
                 ends=(None, None), finish=finish, group='exterior')
        for j in range(count):
            beam((j + .5) * pitch, y, z - .31, .48, 2 * r + .09,
                 z + r + .065, 'hull', .085)
