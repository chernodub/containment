"""Relay compartment pressure skin. Local +Y points outboard on every run."""

from math import atan2, degrees, hypot, tan

from kit.shapes import rect


# Clockwise plan vertices with the finished height of the outgoing wall.
HULL = [
    (32, 342, 1.10), (96, 278, 1.15), (96, 78, 3.86),
    (268, 78, 1.15), (268, 18, 3.76), (482, 18, 1.15),
    (482, 78, 3.86), (780, 78, 3.64), (818, 40, 4.00),
    (1152, 40, 3.22), (1240, 128, 1.15), (1240, 442, 1.08),
    (1316, 442, 1.15), (1316, 682, .56), (1144, 682, .95),
    (1144, 860, .58), (984, 1020, .54), (602, 1020, .58),
    (602, 972, .54), (124, 972, .58), (32, 880, 1.15),
]
# Include the door frames in the gaps. Distances measured from the run start.
GAPS = {(268, 18): (28, 186), (1316, 442): (41, 199)}


def build(kit):
    def block(material, a, b, front, back, base, top):
        kit.plate(rect(b-a, back-front, 0), top-base, edge=min(.024, (top-base)*.22),
                  at=((a+b)/2, (front+back)/2, base), finish=material)

    def intake(c, h):
        # Deep plenum with a recessed stack of horizontal vanes.
        block('hull', c-.79, c+.79, .09, 1.14, .28, h+.17)
        block('pad', c-.65, c+.65, .065, .18, .64, h-.24)
        for j in range(8):
            z = .79 + j*(h-1.30)/7
            block('iron', c-.66, c+.66, .018, .15, z, z+.105)
        for x in (c-.74, c+.74):
            block('slate', x-.09, x+.09, 0, .34, .18, h+.10)
        block('dark', c-.84, c+.84, .02, 1.18, h+.06, h+.24)

    def run(length, left, right, h, towers):
        # Mitre the web and crown to the adjacent run, including inside bends.
        def strip(material, front, back, base, top):
            kit.plate([(-left*front, front), (length+right*front, front),
                       (length+right*back, back), (-left*back, back)],
                      top-base, r=0, edge=.014, at=(0, 0, base), finish=material)

        strip('hull', 0, .67, -.48, .075)
        strip('pad', .23, .69, .03, h-.06)
        strip('dark', .035, .76, h-.13, h)

        # Keep square-ended fittings inside the mitres on re-entrant bends.
        a = max(0, -.77*left)
        b = length-max(0, -.77*right)
        tall = h > 2
        bays = max(1, round((b-a)/2.75))
        pitch = (b-a)/bays
        for i in range(bays):
            c = a+(i+.5)*pitch
            block('slate', c-pitch/2+.025, c+pitch/2-.025, .14, .31, .035, h-.10)
            if i in towers:
                intake(c, h)
            elif tall:
                block('hull', c-pitch/2+.09, c+pitch/2-.09, .09, .21, .07, .72)
        if tall:
            # Twin insulated feeds seated in the channel under the crown.
            start = a
            for index in (*towers, None):
                center = a+(index+.5)*pitch if index is not None else None
                stop = center-.73 if center is not None else b
                block('rubber', start, stop, .075, .26, h-.81, h-.19)
                for z, finish in ((h-.63, 'dark'), (h-.36, 'iron')):
                    kit.pipe([(start, .098, z), (stop, .098, z)], .085,
                             n=10, ends=(None, None), finish=finish)
                if center is not None:
                    start = center+.73
        for i in range(bays+1):
            width = min(.32 if i in (0, bays) else .19, pitch*.29)
            x = min(b-width/2, max(a+width/2, a+i*pitch))
            block('hull', x-width/2, x+width/2, 0, .44, -.12, h-.035)
            block('dark', x-width/2, x+width/2, .01, .73, h-.16, h+.018)

    edges = [(u-x, y-v) for (x, y, _), (u, v, _) in zip(HULL, HULL[1:]+HULL[:1])]
    mitres = [tan(atan2(d*a-c*b, c*a+d*b)/2)
              for (c, d), (a, b) in zip(edges[-1:]+edges[:-1], edges)]
    for i, (x, y, h) in enumerate(HULL):
        dx, dy = edges[i]
        length = hypot(dx, dy)/32
        left, right = mitres[i], mitres[(i+1) % len(HULL)]
        with kit.placed(at=(x/32, -y/32, 0), turn=degrees(atan2(dy, dx))):
            if (x, y) in GAPS:
                start, end = GAPS[x, y]
                run(start/32, left, 0, h, ())
                with kit.placed(at=(end/32, 0, 0)):
                    run(length-end/32, 0, right, h, ())
            else:
                towers = {(96, 78): (0,), (482, 78): (1,), (818, 40): (3,)}
                run(length, left, right, h, towers.get((x, y), ()))
