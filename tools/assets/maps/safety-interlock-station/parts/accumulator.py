"""East wall. Belt-coupled eccentric pumps charging a common pressure chest."""
from math import atan2, cos, degrees, hypot, sin, tau

from kit.shapes import lathe, rect, round_bar, sweep


def build(k):
    with k.placed(at=(1256/32, -422/32, 0), turn=-90):
        mechanism(k)


def mechanism(k):
    def plate(mat, x, y, w, d, lo, hi, r=0, angle=0):
        k.plate(rect(w, d, r), hi-lo, finish=mat, at=(x, y, lo), turn=angle)

    def disc(mat, x, y, z, radius, length, n=20, axial=False):
        k.drum(radius, length, n=n, finish=mat, at=(x, y, z),
               turn=(0, 90, 0) if axial else 0)

    def line(mat, points, radius, bend=.18):
        k.add(sweep(round_bar(radius, n=8), points, bend=bend), finish=mat)

    plate('jade', 0, 1.51, 9.38, 2.98, 1.91, 2.24, .33)
    plate('pad', 0, 1.53, 8.99, 2.64, 2.19, 2.31, .38)
    # The belts sit below both crossheads. Their outer edges follow the
    # rubber tyres around the two sheaves.
    for y in (.58, 2.56):
        for z in (2.59, 2.79):
            plate('rubber', 0, y, 6.32, .12, z-.085, z+.085)
        plate('iron', 0, y, 6.3, .075, 2.85, 2.89)

    plate('hull', 0, 1.57, 2.18, 1.62, 2.26, 3.14, .16)
    disc('enamel', 0, 1.57, 3.26, .64, 1.82, 28, True)
    for s, takeoff in ((-1, -115/32), (1, 105/32)):
        x = s*3.16
        disc('dark', x, 1.57, 2.45, 1.09, .35, 32)
        for z in (2.59, 2.79):
            disc('rubber', x, 1.57, z, 1.05, .17, 32)
        disc('iron', x, 1.57, 2.89, 1.075, .09, 32)
        disc('night', x, 1.57, 2.95, .96, .08, 32)
        k.add(lathe([(.79, 2.97), (1, 2.97), (1, 3.09), (.79, 3.09)], 32),
              finish='enamel', at=(x, 1.57, 0))
        for i in range(6):
            a = tau*i/6 + .24
            plate('jade', x+.55*cos(a), 1.57+.55*sin(a), .69, .17,
                  2.96, 3.065, angle=degrees(a))
        disc('brass', x, 1.57, 3.07, .35, .19)
        disc('iron', x, 1.57, 3.17, .24, .10, 8)

        # Both wheels have the same phase. One ram draws oil while the
        # other compresses it. A weighted heel balances each crankpin.
        px, py = x+.22, 1.99
        disc('dark', x-.16, 1.26, 3.155, .392, .15)
        plate('ochre', x+.05, 1.67, 1.07, .37, 3.14, 3.265, .13, 62)
        qx = px-s*1.52
        disc('steel', (qx+s*.96)/2, 1.57, 3.33, .137, abs(qx)-.90, 16, True)
        for pos, mat, radius, length in (
                (.73, 'iron', .675, .135), (.905, 'jade', .57, .24),
                (1.043, 'brass', .34, .15), (1.14, 'dark', .24, .09)):
            disc(mat, s*pos, 1.57, 3.33, radius, length, 20, True)
        # A low sump catches seepage under each sliding gland. The
        # polished guide rails sit proud of the oil-darkened well.
        plate('iron', s*1.52, 1.57, 1.06, 1.14, 2.27, 2.76, .12)
        plate('ink', s*1.52, 1.57, .96, .98, 2.74, 2.78, .1)
        plate('night', s*1.47, 1.53, .81, .78, 2.77, 2.796, .22)
        for y in (1.18, 1.96):
            plate('jade', s*1.51, y, 1.04, .18, 2.75, 3.08, .045)
            plate('steel', s*1.51, y, .97, .089, 3.06, 3.11, .03)
        plate('dark', qx, 1.57, .29, .94, 3.09, 3.26, .05)
        angle = degrees(atan2(py-1.57, px-qx))
        with k.placed(at=((px+qx)/2, 1.78, 0), turn=angle):
            plate('steel', 0, 0, hypot(px-qx, .42), .235, 3.27, 3.42, .06)
            plate('iron', 0, 0, 1.04, .094, 3.405, 3.44, .04)
        for u, v in ((px, py), (qx, 1.57)):
            disc('iron', u, v, 3.333, .238, .236, 16)
            disc('brass', u, v, 3.45, .156, .083, 14)
            disc('dark', u, v, 3.5, .091, .065, 6)

        # Scavenge gallery along the inboard edge, dropping into the
        # wall just behind the sill. The bottom elbow ends on the seam.
        line('copper', [(s*.54, 1.21, 3.47), (s*.54, .23, 3.47),
                        (takeoff, .23, 3.47), (takeoff, .23, -.22),
                        (takeoff, 0, -.22)], .092, .15)
        for u in (s*1.08, takeoff-s*.39):
            plate('jade', u, .24, .22, .39, 2.21, 3.46, .05)
            disc('brass', u, .23, 3.47, .144, .17, 10, True)
        disc('iron', takeoff, .23, 2.42, .18, .32, 12)
        disc('brass', takeoff, .23, 2.63, .139, .144, 8)
        # Feed from the back of the chest to the main bearings.
        line('copper', [(s*.38, 1.93, 3.42), (s*.38, 2.86, 3.42),
                        (x, 2.86, 3.42), (x, 2.86, 2.43),
                        (x, 2.35, 2.43)], .084)
        # A cast spine behind the flywheels bears the return manifold.
        plate('jade', s*1.847, 2.855, 3.42, .293, 2.18, 3.289, .086)
        for u in (s*.87, s*2.7):
            plate('iron', u, 2.85, .194, .36, 3.214, 3.431, .032)
            disc('brass', u, 2.86, 3.42, .144, .173, 12, True)
        disc('iron', x, 2.86, 2.62, .168, .373, 12)
        disc('brass', x, 2.86, 3.29, .156, .166, 12)
        for y in (.976,2.14):
            disc('brass', s*.38 if y > 2 else s*.54, y, 3.42 if y > 2 else 3.47,
                 .155, .217, 8)
    plate('iron', 0, 2.863, .97, .356, 3.223, 3.373, .057)

    # Dry dial with a recessed ivory face and red overpressure sector.
    for mat, z, r, h in (('dark', 3.88, .53, .32), ('brass', 4.04, .49, .105),
                         ('ink', 4.09, .433, .048), ('paper', 4.112, .397, .036)):
        disc(mat, 0, 1.57, z, r, h, 32)
    for i in range(13):
        a = tau*(.875-i/16)
        plate('oxblood' if i >= 10 else 'ink', .32*cos(a), 1.57+.32*sin(a),
              .115 if i % 3 == 0 else .069, .034, 4.12, 4.145, angle=degrees(a))
    plate('oxblood', -.054, 1.67, .43, .052, 4.15, 4.18, angle=118)
    disc('dark', 0, 1.57, 4.163, .074, .089, 12)
