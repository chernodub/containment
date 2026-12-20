"""North shielding gallery. Three jacketed headers share two return lines."""

from math import ceil, floor, hypot

from kit.shapes import outline


# Stations follow the inspection race west to east. Offset each joint along
# its mitre so both pipes and the ribs below them turn together.
RIM = [(80, 181), (154, 135), (259, 111), (369, 86), (464, 54),
       (568, 42), (671, 55), (772, 94), (858, 148), (928, 216)]


def offset_line(distance):
    normals = []
    for (x, y), (u, v) in zip(RIM, RIM[1:]):
        length = hypot(u-x, v-y)
        normals.append(((v-y)/length, (u-x)/length))
    line = []
    for i, (x, y) in enumerate(RIM):
        a, b = normals[max(0, i-1)]
        c, d = normals[min(i, len(normals)-1)]
        scale = distance / (1 + a*c + b*d)
        line.append((x/32 + scale*(a+c), -y/32 + scale*(b+d)))
    return line


def trace(start, end, distance):
    line = offset_line(distance)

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
