"""A bound warm return, interrupted by the solid crosswalk."""
from math import cos, sin, pi

import numpy as np
from kit import shapes


def build(kit):
    def point(x, y, z):
        return np.array((x / 32, -y / 32, z))

    def add(shape, finish, **placement):
        kit.add(shape, finish, group='sleeve', **placement)

    def turned(origin, axis, profile, finish):
        add(shapes.lathe(profile, sides=24), finish,
            turn=shapes.along(origin, origin + axis))

    west, south, down = (-1, 0, 0), (0, -1, 0), (0, 0, -1)

    def cuff(origin, axis, length=.26):
        scale = length / .26
        lip = [(0, 0), (.245, 0), (.29, .045), (.30, .14), (.27, .21), (.24, .26), (0, .26)]
        turned(origin, axis, [(r, z * scale) for r, z in lip], 'resin')
        # Short stitches crossing the rolled lip, buried at both tips.
        frame = np.array(shapes.along(origin, origin + axis))
        for i in range(10):
            angle = i * pi / 5
            stitch = [frame[:3, :3] @ (r * cos(angle + a), r * sin(angle + a), z * scale)
                      + origin for r, a, z in ((.245, -.10, .045), (.307, -.06, .075),
                                               (.316, .04, .135), (.248, .10, .20))]
            add(shapes._tube(stitch, [.023] * 4, 8), 'suture')

    def cinch(y, z):
        for offset in (-.28, 0, .28):
            origin = point(887, y, z) + (0, -offset, 0)
            turned(origin, south, [(0, -.076), (.245, -.076), (.306, -.046),
                                   (.32, 0), (.306, .046), (.245, .076), (0, .076)], 'ochre')

    def jacket(path):
        # Each station carries the outward direction of the continuous raised seam.
        spine, ridge, radii = [], [], []
        for p, normal, radius in path:
            spine.append(p)
            ridge.append(p + np.array(normal) * (radius - .026))
            radii.append(radius)
        add(shapes._tube(spine, radii, 20), 'graft')
        add(shapes._tube(ridge, [.074] * len(path), 12), 'suture')

    def seam(point_on_axis, tangent, count):
        # Paired edges of living tissue hooked over the pale seam.
        across = np.cross(tangent, (0, 0, 1))
        for i in range(count):
            center = point_on_axis + np.array(tangent)*(.146*i)
            lip = [center + across*dx + np.array(tangent)*lean + (0, 0, z)
                   for dx, lean, z in [(-.185, -.04, .096), (-.148, -.046, .194),
                                       (-.061, -.023, .26), (0, 0, .292),
                                       (.077, .035, .262), (.171, .038, .166), (.18, .04, .094)]]
            add(shapes._tube(lip, [.021,.038,.032,.025,.032,.037,.021], 8), 'skin')

    up = (0, 0, 1)
    cuff(point(934, 458, 1.09), west, length=6 / 32)
    feed = [(point(932, 458, 1.09), up, .212),
            (point(917, 458, 1.09), up, .247)]
    quarter = np.linspace(0, pi / 2, 9)
    for a in quarter:
        feed.append((point(903 - 16*sin(a), 474 - 16*cos(a), 1.09), up, .23))
    feed.extend((point(887, y, 1.09), up, r)
                for y, r in ((480, .246), (490, .224), (500, .245)))
    # Roll over into the drop, then turn back out into the wall socket.
    for a in quarter:
        feed.append((point(887, 504 + 16*sin(a), .59 + .5*cos(a)),
                     (0, -sin(a), cos(a)), .23))
    for a in quarter:
        feed.append((point(887, 534 - 14*cos(a), -.3825 - .4375*sin(a)),
                     (0, -cos(a), sin(a)), .23))
    feed.append((point(887, 538, -.82), up, .217))
    jacket(feed)
    cinch(489, 1.09)
    seam(point(925, 458, 1.09), west, 4)
    seam(point(887, 503, 1.09), south, 2)

    wall = point(887, 740, -.76)
    turned(wall, south, [(0, 0), (.385, 0), (.385, .145), (.32, .19), (0, .19)], 'iron')
    cuff(wall + (0, -.155, 0), south)
    tail = [(point(887, y, -.76), up, r)
            for y, r in ((748, .211), (754, .245), (766, .224), (776, .246))]
    for a in quarter:
        tail.append((point(887, 781 + 15*sin(a), -1.22875 + .46875*cos(a)),
                     (0, -sin(a), cos(a)), .23))
    tail.append((point(887, 796, -1.48), south, .21))
    jacket(tail)
    cinch(766, -.76)
    seam(point(887, 779, -.76), south, 2)

    socket = point(887, 796, -1.30)
    turned(socket, down, [(0, 0), (.28, 0), (.32, .08), (.32, .30),
                           (.29, .39), (.29, 1.20), (0, 1.20)], 'dark')
    turned(socket, down, [(0, .12), (.405, .12), (.405, .235),
                           (.365, .27), (0, .27)], 'brass')
