"""Pressure shell and the service trunks below the cut line."""

from math import atan2, degrees, hypot, tan

from kit.shapes import circle, outline, rect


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
    _outboard(kit)


def _wall(kit, i, length, left, right):
    north = i < 7
    height = 2.45 if north else 1.15 if i == 7 else .64 if i == 13 else .40
    top = height - .14 - .018 * (i % 2)

    # Mitre the backing, overlapping only outboard of the inner corners.
    a = 6 / 32 if i in (0, 4) else 0
    b = 6 / 32 if i in (2, 14) else 0
    start = a or DEPTH * left + .055
    end = b or DEPTH * right + .055
    face = .51 if north or i == 7 else .14
    section = outline([(-(a or face * left + .03), face),
                       (length + (b or face * right + .03), face),
                       (length + end, DEPTH), (-start, DEPTH)], 0)
    kit.plate(section, top + 3.08, at=(0, 0, -3.08), finish='rubber')

    def block(x, y, bottom, w, d, ceiling, finish, edge=.025):
        kit.plate(rect(w, d, 0), ceiling - bottom, edge=edge,
                  at=(x, y, bottom), finish=finish)

    lo = max(0, -left * DEPTH) + .11
    hi = length - max(0, -right * DEPTH) - .11
    count = 5 if i == 7 else max(1, round((hi - lo) / 2.25))
    pitch = (hi - lo) / count
    ribs = [lo + j * pitch for j in range(count + 1)]
    if i == 7:
        offset = (378 - 214) / 32 - length / 2
        ribs[2] += offset
        ribs[3] += offset
    for j, (first, last) in enumerate(zip(ribs, ribs[1:])):
        x = (first + last) / 2
        w = last - first - .19
        if i == 7 and j == 2:
            _terminal(block, x)
            continue
        if i > 7:
            block(x, .206, -.24, w, .196, top - .045, 'hull', .047)
        else:
            block(x, .29, -.26, w, .54, .33, 'hull')
        block(x, .362, top - .085, w, .625, height - .036, 'slate', .04)
        if north:
            block(x, .29, 2.04, w, .54, 2.28, 'hull')
            for side in (-1, 1):
                block(x + side * (w / 2 - .105), .29, .29, .21, .53,
                      2.09, 'slate')
            if i == 5:
                _bleed(kit, block, x, w)
            elif (i, j) in ((0, 1), (1, 1)):
                _instrument(kit, block, x, w, {0: 81, 1: -23}[i])
            elif i in (2, 4) or (i, j) == (0, 0):
                _return_air(kit, block, x, w)
            else:
                _risers(kit, block, x, w)
        elif i == 7:
            block(x, .32, .3, w, .48, top, 'indigo')
            for dx in (-.38, .38):
                block(x + dx, .085, .27, .16, .15, top, 'iron', 0)

        # Return slots through the cut rail, alternating with solid covers.
        if (i + j) % 3 == 0 or i == 7:
            block(x, .36, height - .066, .68 * w, .45, height - .018, 'night', 0)
            for k in range(-2, 3):
                block(x + k * .125 * w, .36, height - .029, .054 * w, .42,
                      height + .014, 'iron', 0)
        elif not north:
            block(x - .19 * w, .37, height - .075, .38 * w, .39,
                  height - .012, 'violet', .015)
    for x in ribs:
        block(x, .345, -.32, .155, .68, height, 'hull', .035)
        block(x, .315, top - .12, .205, .46, height + .029, 'dark')


def _instrument(kit, block, x, w, reading):
    # A copper impulse line enters the movement behind the enamel dial.
    block(x, .43, .32, w - .38, .22, 2.06, 'jade', 0)
    block(x, .22, .31, .135, .23, 1.14, 'copper', 0)
    for z in (.39, .79):
        block(x, .24, z, .27, .34, z + .11, 'brass', .015)
    for side in (-1, 1):
        block(x + side * .34 * w, .26, .56, .11, .23, 1.83, 'cold', 0)
    with kit.placed(at=(x, .36, 1.32), turn=(90, 0, 0)):
        for r, base, depth, finish in (
            (.56, 0, .19, 'enamel'), (.49, .17, .082, 'brass'),
            (.445, .24, .034, 'night'), (.397, .26, .029, 'ivory'),
        ):
            kit.plate(circle(r, n=24), depth, at=(0, 0, base), edge=0, finish=finish)
        kit.plate(circle(.426, n=20), .03, at=(0, 0, .312),
                  finish='quartz', group='sights')
        for k in range(-5, 6):
            with kit.placed(turn=k * 24):
                kit.plate(rect(.031, .097 if k % 2 else .064, 0), .014,
                          at=(0, .33, .284), edge=0, finish='grip' if k < -3 else 'night')
        with kit.placed(turn=reading):
            kit.plate(rect(.047, .39, 0), .026, at=(0, .105, .282),
                      edge=0, finish='night')
        kit.plate(circle(.074, n=10), .035, at=(0, 0, .301), edge=0, finish='copper')
    block(x, .17, 1.91, 1.17, .34, 2.08, 'dark')
    block(x, .055, 1.935, .91, .12, 2.016, 'lamp', .012)


def _return_air(kit, block, x, w):
    block(x, .49, .31, w - .39, .1, 2.05, 'night', 0)
    for k in range(6):
        with kit.placed(at=(x, .219, .52 + k * .264), turn=(25, 0, 0)):
            kit.plate(rect(w - .36, .423, 0), .062, edge=0,
                      finish='iron' if k < 5 else 'cold')
    block(x, .06, .3, .083, .115, 2.08, 'hull', 0)


def _risers(kit, block, x, w):
    for side, finish in ((-1, 'copper'), (1, 'cold')):
        cx = x + side * w * .146
        kit.pipe([(cx, .239, .26), (cx, .239, 2.12)], radius=.152,
                 ends=(None, None), n=12, finish=finish)
        for z in (.41, 1.69):
            block(cx, .28, z, .38, .49, z + .19, 'dark', .022)
            block(cx, .047, z + .034, .27, .056, z + .15, 'steel', 0)
    block(x, .26, .95, w - .37, .44, 1.09, 'slate', .018)


def _terminal(block, x):
    # Local X runs south. The twin insulated feeds turn over the cutaway
    # and end in the outboard distribution box above the service trunk.
    block(x, .59, .18, 1.39, .96, .91, 'indigo')
    block(x, 1.12, -.46, 1.52, .64, 1.03, 'hull')
    for side in (-1, 1):
        cx = x + side * .267
        block(cx, .116, -.06, .28, .227, 1.075, 'violet')
        block(cx, .602, .875, .281, 1.18, 1.104, 'ceramic')
        for y in (.31, .932):
            block(cx, y, .843, .361, .146, 1.145, 'brass', .014)
        block(x + side * .524, .12, .23, .107, .22, .821, 'uv', .012)
    block(x, 1.26, .96, 1.34, .29, 1.16, 'iron')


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


def _bleed(kit, block, x, w):
    # Small dial and tall bleed column share the impulse pipe.
    block(x, .34, .29, w-.38, .32, 2.12, 'jade')
    block(x+.42, .143, .46, .42, .207, 1.96, 'iron')
    block(x+.42, .093, .52, .31, .144, 1.89, 'night')
    block(x+.42, .07, .56, .12, .106, 1.69, 'cold')
    block(x+.42, .062, .56, .12, .119, 1.17, 'porcelain')
    block(x+.42, .048, 1.14, .21, .11, 1.24, 'conductor')
    for j in range(6):
        block(x+.3, .037, .59+j*.223, .109, .063, .627+j*.223, 'steel', 0)
    with kit.placed(at=(x-.253,.27,1.421),turn=(90,0,0)):
        for r,z,h,metal in ((.405,0,.194,'hull'),(.352,.15,.07,'steel'),
                            (.302,.191,.047,'mica')):
            kit.plate(circle(r,n=20),h,at=(0,0,z),finish=metal)
        for t in range(-90,91,45):
            with kit.placed(turn=t):
                kit.plate(rect(.031,.076,0),.024,at=(0,.243,.224),finish='dark',edge=0)
        with kit.placed(turn=69):
            kit.plate(rect(.041,.311,.01),.038,at=(0,.08,.216),finish='copper')
        kit.drum(.049,.04,n=8,at=(0,0,.248),finish='night')
    kit.pipe([(x-.253,.15,1.17),(x-.253,.15,.792),(x-.093,.15,.632),
              (x+.42,.15,.632)],radius=.094,n=10,ends=(None,None),finish='copper')
    block(x-.24, .12, .776, .32, .189, .929, 'brass')
    block(x-.31, .148, 1.935, .766, .287, 2.074, 'dark')
    block(x-.31, .069, 1.96, .65, .141, 2.026, 'white', .01)


def _outboard(kit):
    # The lilac pair leaves the terminal above deck, branches at different
    # heights and tees into two of the longitudinal service mains.
    with kit.placed(at=(0,-378/32,0)):
        for side, x, radius in ((1,30.53,.48),(-1,31.72,.43)):
            v = .267*side
            kit.pipe([(29.73,v,.697),(x-.14,v,.697),(x,v,.552),(x,v,-.71)],
                     radius=.132,n=10,ends=(None,None),finish='violet',group='exterior')
            for z,h,r,name in ((-.35,.45,.246,'indigo'),(-.1,.12,.258,'steel'),
                               (.27,.14,.186,'brass')):
                kit.drum(r,h,n=12,at=(x,v,z),finish=name,group='exterior')
            kit.drum(.157,.221,n=10,turn=(0,90,0),at=(29.99,v,.697),
                     finish='porcelain',group='exterior')
            for y in (v-1.11,v+.97,v+4.32,v-5.58):
                kit.drum(radius+.052,.44,n=12,turn=(90,0,0),at=(x,y,-.87),
                         finish='iron',group='exterior')
                kit.drum(radius+.079,.156,n=12,turn=(90,0,0),at=(x,y,-.87),
                         finish='copper',group='exterior')
        for v in (-2.03,2.03):
            kit.plate(rect(3.43,.487,.054),.497,at=(31.31,v,-.697),
                      finish='slate',group='exterior')
            kit.plate(rect(2.97,.378,.043),.173,at=(31.31,v,-.247),
                      finish='indigo',group='exterior')
            for x in (30.53,31.72,32.59):
                kit.drum(.132,.156,n=8,at=(x,v,-.052),finish='steel',group='exterior')
