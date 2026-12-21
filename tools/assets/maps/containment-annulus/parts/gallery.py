"""North shielding gallery. Three jacketed headers share two return lines."""

from math import ceil, floor, hypot

from kit.shapes import outline


# Stations follow the inspection race west to east. Offset each joint along
# its mitre so both pipes and the ribs below them turn together.
RIM = [(80, 181), (154, 135), (259, 111), (369, 86), (464, 54),
       (568, 42), (671, 55), (772, 94), (858, 148), (928, 216)]


def offset_line(distance, rim=RIM):
    normals = []
    for (x, y), (u, v) in zip(rim, rim[1:]):
        length = hypot(u-x, v-y)
        normals.append(((v-y)/length, (u-x)/length))
    line = []
    for i, (x, y) in enumerate(rim):
        a, b = normals[max(0, i-1)]
        c, d = normals[min(i, len(normals)-1)]
        scale = distance / (1 + a*c + b*d)
        line.append((x/32 + scale*(a+c), -y/32 + scale*(b+d)))
    return line


def trace(start, end, distance, rim=RIM):
    line = offset_line(distance, rim)

    def point(t):
        i = min(floor(t), len(line)-2)
        return tuple(a + (t-i)*(b-a) for a, b in zip(line[i], line[i+1]))

    return [point(start), *line[floor(start)+1:ceil(end)], point(end)]


def build(k):
    def slab(points, bottom, top, finish, bevel):
        k.plate(outline(points), top-bottom, at=(0, 0, bottom),
                finish=finish, edge=bevel, group='exterior')

    def band(start, end, front, back, bottom, top, finish, bevel=.035):
        slab(trace(start, end, front) + trace(start, end, back)[::-1],
             bottom, top, finish, bevel)

    # Close the view down between the headers and the remote retaining wall.
    lip = offset_line(.56)
    outer = offset_line(6.6)
    slab(lip + [outer[-1], (outer[-1][0], 275/32),
                (outer[0][0], 275/32), outer[0]], -4.8, -2.35, 'night', .015)
    band(0, 9, .68, 5.85, -2.46, -1.08, 'pad')
    band(.02, 8.98, 4.65, 6.43, -2.51, -.51, 'rubber')
    for i in range(9):
        band(i+.016, i+.984, 4.84, 6.28, -.66, .18, 'ash', .085)

    # Continuous spine under the lines. A saddle bridges each exposed span.
    band(.25, 8.75, 1.24, 4.02, -1.2, .54, 'ash', .09)
    for t in (3, 6.5):
        band(t-.16, t+.16, 1.09, 4.17, -.52, 1.39, 'dark', .075)
        band(t-.12, t+.12, 1.34, 3.92, 1.31, 1.53, 'rubber')

    for center, half in ((1, .61), (5, .76), (8, .61)):
        left, right = center-half, center+half
        band(left-.11, right+.11, .96, 4.31, -1.22, 1.21, 'dark', .1)
        band(left, right, 1.08, 4.19, 1.09, 2.26, 'violet', .14)
        band(left+.08, right-.08, 1.47, 3.8, 2.15, 2.45, 'shell', .075)
        for y in (1.29, 3.45):
            band(left+.04, right-.04, y, y+.53, 2.12, 2.59, 'ceramic', .09)
        for t in (left+.21, right-.21):
            band(t-.055, t+.055, 1.015, 4.255, 1.16, 2.68, 'iron', .05)

    # Swaged ends disappear into the violet end faces above their plinths.
    for start, end in ((1.56, 4.29), (5.71, 7.44)):
        for y in (2.08, 3.18):
            path = [(x, v, 1.81) for x, v in trace(start, end, y)]
            k.pipe(path, radius=.37, bend=1.15, ends=('swage', 'swage'),
                   n=16, finish='steel', detail='iron', group='exterior')

    # The exposed header saddles carry a removable keeper over both tubes.
    # A recessed inspection lamp lights the inner lip of each keeper.
    for t in (3, 6.5):
        for d in (1.35, 3.75):
            band(t-.103, t+.103, d, d+.19, 1.24, 2.32, 'iron')
        band(t-.105, t+.105, 1.28, 4, 2.15, 2.36, 'satin')
        band(t-.068, t+.068, 1.64, 3.68, 2.29, 2.42, 'liner')
        band(t-.084, t+.084, 1.18, 1.44, 1.59, 2.24, 'shell')
        band(t-.054, t+.054, 1.14, 1.25, 1.69, 2.13, 'ice', .012)

    # The service chase stops short of the pressure lock and breaks at
    # the arrival bridge. Include the next facet to mitre each terminal.
    west = [(421,741), (321,725), (220,723), (145,703), (85,651),
            (48,576), (32,488), (32,350), (40,260), *RIM[:3]]
    east = [*RIM[-3:], (980,285), (1018,326), (1040,362)]
    south = [(1040,502), (1010,554), (956,613), (888,658), (796,704),
             (696,742), (626,758), (526,758), (421,741)]

    def chase(rim, start, end, shoes, height):
        def panel(a, b, near, far, lo, hi, finish, bevel=.03):
            points = trace(a, b, near, rim) + trace(a, b, far, rim)[::-1]
            k.plate(outline(points, 0), hi-lo, at=(0, 0, lo),
                    finish=finish, edge=bevel, group='exterior')

        panel(start, end, .87, 3.69, -2.13, -1.05, 'liner', .06)
        panel(start, end, 3.27, 3.85, -1.25, height-.23, 'shell', .065)
        # Both tubes sink into the end blocks. Their steel cuffs are
        # deliberately visible on the open side of the ceramic bridges.
        for d, finish in ((1.38, 'steel'), (2.18, 'cold')):
            path = [(x, y, height) for x, y in trace(start+.06, end-.06, d, rim)]
            k.pipe(path, radius=.265, bend=.63, ends=(None, None),
                   n=12, finish=finish, group='exterior')
        for t in (start+.11, end-.11):
            panel(t-.11, t+.11, .96, 3.33, -1.16, height+.39, 'iron', .055)
            panel(t-.075, t+.075, 1.12, 2.85, height+.31, height+.47, 'violet')

        for t, half, rise in shoes:
            a, b = t-half, t+half
            z = height+rise
            panel(a-.07, b+.07, .94, 3.44, -1.19, height+.33, 'dark', .07)
            panel(a, b, .97, 3.32, height+.24, z, 'violet', .095)
            panel(a+.024, b-.024, 1.05, 2.89, z-.12, z+.19, 'ceramic', .09)
            panel(a+.065, b-.065, 1.49, 2.55, z+.12, z+.24, 'shell')
            panel(a+.095, b-.095, 1.57, 2.47, z+.18, z+.28, 'satin')
            for u in (a+.051, b-.051):
                panel(u-.037, u+.037, .934, 3.37, height+.21, z+.25, 'iron')
            if rise > .63:
                panel(a+.11, b-.11, .91, 1.24, z-.26, z+.07, 'lens')
                panel(a+.14, b-.14, .893, 1.11, z-.15, z+.09, 'uv', .014)

    chase(west, .81, 4.41, [(1.59,.29,.45), (3.52,.38,.55)], -.87)
    chase(west, 4.43, 9.38, [(5.43,.30,.71), (6.4,.24,.56),
                             (8.52,.35,1.04)], -.17)
    chase(east, 1.66, 3.91, [(2.57,.32,.94)], .22)
    chase(south, .83, 7.17, [(1.58,.29,.51), (3.55,.33,.57),
                             (5.46,.32,.49)], -.87)

    # Three separate passenger circuits emerge behind the wall into a
    # common cold manifold. Keep their terminations visible from above.
    def block(x, y, w, depth, lo, hi, finish, bevel=.025):
        slab([(x-w/2, y-depth/2), (x+w/2, y-depth/2),
              (x+w/2, y+depth/2), (x-w/2, y+depth/2)], lo, hi, finish, bevel)

    block(-.92, -331/32, 2.08, 2.19, -1.16, .21, 'violet', .09)
    block(-1.51, -331/32, .76, 2.09, .12, .68, 'ceramic', .07)
    block(-1.49, -331/32, .42, 1.86, .59, .75, 'iron')
    for station in (313, 331, 349):
        y = -station/32
        block(-.065, y, .49, .48, .09, .63, 'liner')
        block(-.075, y, .29, .33, .54, .69, 'satin')
        block(-.06, y, .12, .24, .65, .71, 'alive', .012)
        k.pipe([(-.24, y, .46), (-1.22, y, .46)], radius=.126,
               ends=('swage', 'swage'), n=10, finish='steel',
               detail='brass', group='exterior')
