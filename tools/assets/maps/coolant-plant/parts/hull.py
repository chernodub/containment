"""Seawater jacket and cutaway galleries. Local X follows the wall, Y points out."""
from math import atan2, degrees, tan

from kit.shapes import lathe, outline, plate, rect


# Split the east run at the pressure frame. The west lift closes the open chain.
RIM = [(24, 466), (80, 466), (80, 246), (218, 108), (486, 108),
       (570, 24), (1008, 24), (1108, 124), (1212, 124), (1328, 240),
       (1328, 497), (1328, 647), (1328, 810), (1214, 924), (1154, 924),
       (1010, 1104), (664, 1104), (556, 960), (330, 960), (330, 914),
       (182, 914), (80, 812), (80, 714), (24, 714)]
STRIPS = {(218, 108): 'ice', (570, 24): 'live', (1108, 124): 'ice'}


def build(kit):
    points = [complex(x, -y) / 32 for x, y in RIM]
    edges = [b - a for a, b in zip(points, points[1:])]
    angles = [atan2(d.imag, d.real) for d in edges]
    # Intersect successive offset lines at each depth, including reflex corners.
    mitres = [0] + [tan((a - b) / 2) for a, b in zip(angles, angles[1:])] + [0]
    for i, d in enumerate(edges):
        if RIM[i] == (1328, 497):
            continue
        p = points[i]
        with kit.placed(at=(p.real, p.imag, 0), turn=degrees(angles[i])):
            _bay(kit, RIM[i], abs(d), -mitres[i], mitres[i + 1],
                 d.real > 0, d.real == 0, i in (0, len(edges) - 1))


def _bay(kit, start, length, left, right, north, flank, jamb):
    def limits(y):
        return (left * min(1.65, y) if start == (80, 466) else left * y,
                length + right * (min(1.65, y) if start == (80, 812) else y))

    def band(finish, near, far, bottom, top, group='outboard', edge=.014):
        a, b = limits(near)
        c, d = limits(far)
        loop = outline([(a, near), (b, near), (d, far), (c, far)], r=0)
        kit.add(plate(loop, top - bottom, edge=edge), finish, at=(0, 0, bottom),
                group=group, wear=.28 if group == 'static' else .04)

    def block(finish, x, y, w, depth, bottom, top, group='static'):
        kit.add(plate(rect(w, depth, 0), top - bottom), finish,
                at=(x, y, bottom), group=group, wear=.32 if group == 'static' else .07)

    height = 3 if north and not jamb else .68 if flank or jamb else .38
    if north and not jamb:
        band('hull', 0, .66, -.56, .38, 'static')
        band('hull', .225, .66, .32, height - .12, 'static')
        band('slate', .036, .36, 2.71, 2.93, 'static')
    else:
        band('hull', 0, .66, -.56, height - .12, 'static')
    band('slate', .018, .71, height - .18, height if north else height - .018, 'static')
    band('dark', .55, .81, -3.64, height - .24)
    band('rubber', .39, .65, -3.7, -.41)

    # The lift shoulders narrow to a point where the west gallery takes over.
    # Extend its side of the mitre straight past the tip to close the two wedges.
    if jamb:
        band('pad', .72, 1.69, -3.76, -.39)
        band('dark', .67, 1.47, -.46, -.19)
        return

    if start in ((80, 466), (80, 812)):
        upper = start == (80, 466)
        x = 0 if upper else length
        sign = 1 if upper else -1
        loop = outline([(x, 1.65), (x + sign * 1.69, 1.65),
                        (x + sign * 1.69, 5.2), (x, 5.2)], r=0)
        kit.add(plate(loop, 3.32), 'pad', at=(0, 0, -3.81), group='outboard')

    if north:
        band('deep', .62, 1.19, -.74, 2.64)
        band('dark', 1.12, 1.55, -1.42, 2.12)
        # Recess the jacket into the wall by building its face outward from
        # a setback core. The dark ports expose the core through the casting.
        count = max(1, round(length / 3.6))
        pitch = (length - .42) / count
        for j in range(count):
            x = .21 + (j + .5) * pitch
            w = pitch - .15
            # Pulled jacket cartridges expose the ribbed cooler and its header.
            if (start, j) in {((570, 24), 1), ((218, 108), 0), ((1212, 124), 0)}:
                block('pad', x, .19, w, .19, .41, 1.99)
                for k in range(7):
                    block('iron', x + (k-3)*w*.11, .112, .11, .14, .61, 1.72)
                for z in (.48, 1.66):
                    block('sea', x, .15, w-.12, .26, z, z+.22)
                for side in (-1, 1):
                    block('brass', x+side*w*.43, .106, .14, .19, .55, 1.81)
                continue
            ports = [rect(w * .64, .25, .085, y=z) for z in (-.24, .24)]
            kit.add(plate(rect(w, 1.42, .16), .24, holes=ports, edge=.027),
                    'deep', at=(x, .31, 1.19), turn=(90, 0, 0), wear=.45)
            block('jacket', x, .19, w - .18, .32, 1.82, 2.04)
            block('slate', x, .21, w - .08, .36, .14, .56)
        if start in STRIPS:
            x = length / 2
            block('dark', x, .20, 2.28, .32, 2.08, 2.48)
            block('jacket', x, .22, 2.46, .40, 2.42, 2.56)
            block(STRIPS[start], x, .046, 1.91, .092, 2.19, 2.31)
    else:
        a, b = limits(.48)
        if b - a > 2:
            # Break the long coping at paired lifting dogs and their sockets.
            spans = 3 if b-a > 7 else 2 if b-a > 4 else 1
            step = (b-a-.58) / spans
            for j in range(spans):
                x = a+.29+(j+.5)*step
                block('dark', x, .34, step-.26, .21, height-.08, height+.01)
                block('iron', x, .34, step-.45, .092, height-.04, height+.035)
                if j:
                    x -= step/2
                    block('hull', x, .36, .34, .64, height-.12, height+.09)
                    block('jacket', x, .35, .19, .48, height+.05, height+.14)

    band('night', .68, 5.22, -3.91, -3.52)
    band('pad', 4.84, 5.17, -3.65, -.51)
    band('rubber', 4.78, 5.21, -.61, -.38)
    # A full-depth diaphragm on each end receives the shaft journals. Keep
    # the end faces inside the bay even where it meets the pressure lock.
    for side in (0, 1):
        inset = .24 if side == 0 else -.24
        a, b = (limits(y)[side] for y in (.74, 4.94))
        web = outline([(a, .74), (a + inset, .74), (b + inset, 4.94), (b, 4.94)], r=0)
        kit.add(plate(web, 2.93), 'rubber', at=(0, 0, -3.62), group='outboard')

    if north:
        band('hull', 1.44, 4.91, -1.6, -.92)
        return

    if start == (1010, 1104):
        # Basket in the inboard return. The lid lifts under a hinged crossbar.
        x = 8.33
        def basket(finish, profile):
            kit.add(lathe(profile, sides=20, r=0), finish, at=(x, 1.59, 0),
                    group='outboard', wear=.38)

        block('pad', x, 1.59, 1.42, 1.32, -3.64, -1.35, 'outboard')
        basket('sea', [(0,-1.62), (.68,-1.62), (.86,-1.33), (.86,-.24),
                       (.98,-.19), (.98,-.06), (0,-.06)])
        basket('rubber', [(0,-.09), (.91,-.09), (.91,.025), (0,.025)])
        basket('jacket', [(0,0), (.88,0), (.88,.095), (.72,.19), (0,.19)])
        basket('deep', [(0,.15), (.64,.15), (.64,.23), (0,.23)])
        for dx in (-.87, .87):
            block('iron', x+dx, 1.59, .24, .38, -.31, .37, 'outboard')
        block('brass', x, 1.59, 1.86, .18, .24, .39, 'outboard')
        basket('dark', [(0,.17), (.22,.17), (.22,.44), (0,.44)])
        block('ivory', x, 1.59, .12, .75, .41, .51, 'outboard')
        # A lamp hood just inside the coping sheds light on the wet footplate.
        block('dark', x+.50, .26, 1.66, .64, .19, .49, 'outboard')
        block('live', x+.50, .045, 1.31, .155, .434, .526, 'outboard')
        block('slate', x+.50, .31, 1.50, .33, .452, .533, 'outboard')
        for side in (-1, 1):
            block('brass', x+.50+side*.69, .31, .072, .47, .44, .565, 'outboard')
        for dx in (-1.24, 1.24):
            block('slate', x+dx, 1.11, .31, 1.16, -1.29, -.36, 'outboard')
            block('iron', x+dx, .57, .41, .28, -.44, .42, 'outboard')

    if start in ((1328, 647), (80, 466)):
        # Service bypass on the accessible side of the west door and east
        # pressure frame. Offset goose-neck and two flanged compression seats.
        x = 2.45
        for sign in (-1, 1):
            at = x + sign * .85
            for z,rad,finish in [(-.93,.246,'slate'),(-.65,.18,'brass')]:
                kit.add(lathe([(0,0),(rad,0),(rad,.32),(0,.32)],sides=10,r=0),
                        finish, at=(at,1.48,z), group='outboard')
        kit.pipe([(x-.85,1.48,-.48),(x-.85,1.48,-.03),(x+.85,1.48,-.03),
                  (x+.85,1.48,-.48)], .123, bend=.24, n=10, ends=(None,None),
                 finish='jacket',group='outboard')
        block('deep', x,1.48,.57,.53,-.94,.18,'outboard')
        block('iron', x,1.48,.44,.47,.12,.24,'outboard')
        block('pad', x,1.48,.27,.39,.19,.276,'outboard')
        block('brass', x,1.48,.136,.312,.24,.31,'outboard')

    # Stagger the barrel centres down the cut. Solid bearing stools bridge
    # from the bottom pan to the necks, including on sharply skewed returns.
    for y, z, radius, finish in [(1.48, -1.03, .41, 'deep'),
                                 (2.91, -1.49, .56, 'hull'),
                                 (4.17, -1.87, .32, 'dark')]:
        a, b = limits(y)
        lo = a + abs(left) * (radius + .13) + .13
        hi = b - abs(right) * (radius + .13) - .13
        if hi - lo < 1.42:
            continue

        def shaft(material, profile):
            kit.add(lathe(profile, sides=10, r=0), material, group='outboard',
                    at=(0, y, z), turn=(0, 90, 0), wear=.09)

        r = radius
        shaft(finish, [(0, lo), (.68*r, lo), (.68*r, lo+.36), (r, lo+.52),
                       (r, hi-.52), (.68*r, hi-.36), (.68*r, hi), (0, hi)])
        if start == (1010, 1104) and y == 1.48:
            # Heavy take-off unions seat either side of the backwash basket.
            for x in (7.12,9.54):
                shaft('iron', [(0,x-.146),(.49,x-.146),(.53,x-.116),
                               (.53,x+.116),(.49,x+.146),(0,x+.146)])
                shaft('brass', [(0,x-.04),(.544,x-.04),(.544,x+.04),(0,x+.04)])
        for x in (lo + .18, hi - .18):
            block('pad', x, y, .31, 1.75*r, -3.61, z+.04, 'outboard')
            shaft('dark', [(0, x-.12), (r, x-.12), (r+.06, x-.07),
                           (r+.06, x+.07), (r, x+.12), (0, x+.12)])
        if hi - lo > 4:
            for x in (lo + .68, hi - .68):
                shaft('rubber', [(0, x-.08), (r+.045, x-.08),
                                 (r+.045, x+.08), (0, x+.08)])
