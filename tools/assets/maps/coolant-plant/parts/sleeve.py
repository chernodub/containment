"""A bound warm return, interrupted by the solid crosswalk."""
from math import cos, sin, pi

import numpy as np
from kit import shapes, surface


def build(kit):
    def point(x, y, z):
        return np.array((x / 32, -y / 32, z))

    def add(shape, finish, **placement):
        return kit.add(shape, finish, group='sleeve', **placement)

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

    def braid(points, radii, finish='resin'):
        add(shapes._tube([point(*p) for p in points], radii, 8), finish)

    def wrap():
        # The living inlet hugs the upstream side of the tagged valve. Two
        # tendons split at the union and twist round the still-hot copper tee.
        for shift in (-4, 3):
            loop = [(point(937+shift+2.8*a,458,1.09)
                     + (0,.258*cos(a),.265*sin(a))) for a in np.linspace(-.8, 4.8, 15)]
            # Both free ends bite below the pipe skin.
            for end in (loop[0],loop[-1]):
                end[1:] = point(0,458,1.09)[1:]*.48 + end[1:]*.52
            add(shapes._tube(loop, [.043+.045*sin(i*pi/14) for i in range(15)], 8), 'skin')
        braid([(927,460,1.21),(934,463,1.30),(942,464,1.26),(946,465,1.19),
               (951,464,1.11),(954,460,1.05),(952,456,.99)], [.04,.082,.107,.095,.073,.06,.03])
        braid([(928,456,1.19),(935,456,1.37),(939,455,1.38),(945,455,1.28),
               (949,457,1.20)], [.06,.08,.063,.051,.035], 'suture')

    def jacket(path):
        # Each station carries the outward direction of the continuous raised seam.
        spine, ridge, radii = [], [], []
        for p, normal, radius in path:
            spine.append(p)
            ridge.append(p + np.array(normal) * (radius - .026))
            radii.append(radius)
        body = add(shapes._tube(spine, radii, 16), 'graft')
        surface.tint(body, 0x9B5867, lambda v: surface.noise(v, 3.5, 6), .78)
        add(shapes._tube(ridge, [.059] * len(path), 8), 'suture')
        # Oblique ribs grow over the outside of each bend. The paired tips
        # sink back into the muscle on either side of the raised median seam.
        stations = np.r_[0, np.cumsum(np.linalg.norm(np.diff(spine, axis=0), axis=1))]
        for i, t in enumerate(np.arange(.20, stations[-1]-.12, .198)):
            j = np.searchsorted(stations, t)
            if spine[j][2] < -1.32:
                continue
            along = (t-stations[j-1]) / (stations[j]-stations[j-1])
            mid = spine[j-1]*(1-along)+spine[j]*along
            axis = spine[j]-spine[j-1]
            axis /= np.linalg.norm(axis)
            side = np.cross(axis, ridge[j]-spine[j])
            side /= np.linalg.norm(side)
            out = np.cross(side, axis)
            r = radii[j-1]*(1-along)+radii[j]*along
            for sign in (-1, 1):
                rib = [mid+(r+dr)*(out*cos(a)+side*sign*sin(a)) + axis*(lean+.023*sin(3*i+a))
                       for a,dr,lean in [(2.4,-.067,-.09),(1.83,-.008,-.064),
                                         (1.22,.002,-.033),(.71,.015,0),(.29,.012,.054),(.15,-.052,.08)]]
                add(shapes._tube(rib,[.028,.051,.064,.071,.047,.03],6),
                    'resin' if i%5 == 1 else 'skin')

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
    wrap()

    # The upper run vanishes into a gland fixed to the north side of the walk.
    turned(point(887,538,-.82), (0,1,0), [(0,0),(.39,0),(.39,.16),(.32,.23),(0,.23)], 'iron')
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

    socket = point(887, 796, -1.30)
    turned(socket, down, [(0, 0), (.28, 0), (.32, .08), (.32, .30),
                           (.29, .39), (.29, 1.20), (0, 1.20)], 'dark')
    turned(socket, down, [(0, .12), (.405, .12), (.405, .235),
                           (.365, .27), (0, .27)], 'brass')

    # Lugs on the submerged draw-off take the pull of the stretched sheath.
    # A seized steel flange lies below the living grip, not over the fibres.
    turned(socket, down, [(.27,.20),(.49,.20),(.53,.24),(.53,.33),(.27,.33)], 'iron')
    for i in range(8):
        a = i*pi/4
        radial = np.array((cos(a),sin(a),0))
        lug = socket + radial*.44
        add(shapes.lathe([(0,-.246),(.066,-.246),(.066,-.132),(0,-.132)], sides=6,r=0),
            'brass', at=lug)
        if i in (1,2,3):
            continue
        strand = [point(887,y,z) + radial*radius for y,z,radius in
                  [(786,-.88,.117),(791,-.91,.197),(796,-1.13,.245),
                   (796,-1.36,.327),(796,-1.44,.418),(796,-1.51,.463)]]
        add(shapes._tube(strand, [.065,.062,.047,.057,.068,.035], 8),
            'resin' if i%2 else 'suture')
