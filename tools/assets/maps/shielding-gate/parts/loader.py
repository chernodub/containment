"""Battery counterbalance truck holding the shielding gate. MIT."""

from math import cos, sin, tau

from kit.shapes import rect, round_bar


def p(x, y, z):
    return x/32, y/32, z


def casting(k, color, x, y, z, length, width, height, radius, edge=.015):
    k.plate(rect(length/32, width/32, radius/32), height, at=p(x, y, z),
            edge=edge, finish=color, wear=.95)


def build(k):
    with k.placed(at=p(490, -656, 0), turn=36.86989765):
        running_gear(k)
        battery(k)
        cockpit(k)
        lift(k)
        service_details(k)


def running_gear(k):
    with k.prototype('gate-drive-wheel'):
        # The outboard sidewall rolls back into a dished pressed rim.
        k.lathe([(0, -.2), (.404, -.2), (.478, -.162), (.486, .153),
                 (.438, .209), (.35, .21875), (.293, .168), (0, .168)],
                sides=32, r=.009, finish='pad')
        # Crown each shoe at its centre so the bottom one touches Z=0.
        for i in range(20):
            with k.placed(turn=i*18):
                k.plate([(.46, -.059), (.524, -.046), (17/32, 0),
                         (.524, .046), (.46, .059)], .373, r=0, edge=.009,
                        at=(0, 0, -.1865), finish='rubber')
        k.lathe([(0, .16), (.307, .16), (.307, .215), (.275, .222),
                 (.231, .188), (.152, .188), (.134, .219), (0, .219)],
                sides=24, r=.006, finish='ochre')
        k.drum(.101, .053, at=(0, 0, .214), n=8, finish='iron')
        for i in range(6):
            a = tau*i/6
            k.drum(.024, .045, at=(.184*cos(a), .184*sin(a), .205),
                   n=6, finish='steel')

    casting(k, 'hull', -60, 0, .165, 111, 37, .395, 4)
    for x in (-94, -21):
        k.drum(.158, 1.52, turn=(90, 0, 0), at=p(x, 0, 17/32), finish='iron')
        for s in (-1, 1):
            k.instance('gate-drive-wheel', at=p(x, s*26, 17/32), turn=(-90*s, 0, 0))
            # Rolled guards, swept down around both shoulders of the tyre.
            arc = [(.604*cos(i*tau/24), .604*sin(i*tau/24)) for i in range(2, 11)]
            inner = [(.558*cos(i*tau/24), .558*sin(i*tau/24)) for i in range(10, 1, -1)]
            k.plate(arc + inner, .51, r=0, edge=.009, turn=(90, 0, 0),
                    at=p(x, 25*s+8, 17/32), finish='ochre', wear=1)
            casting(k, 'dark', x, s*16, .43, 26, 5, .69, 2)


def battery(k):
    # Deep wraparound tail with the battery hatch set inside its shoulder.
    casting(k, 'dark', -115, 0, .23, 10, 54, .34, 4, .04)
    casting(k, 'ochre', -114, 0, .52, 8, 49, .69, 3, .035)
    casting(k, 'ochre', -96, 0, .49, 40, 37, .73, 5, .04)
    casting(k, 'ochre', -97, 0, 1.09, 42, 60, .315, 10, .066)
    casting(k, 'hull', -98, 0, 1.38, 29, 46, .055, 6)
    casting(k, 'amber', -98, 0, 1.417, 27, 44, .071, 5, .024)
    casting(k, 'dark', -106, 0, 1.462, 4, 17, .05, 1.8)
    for s in (-1, 1):
        casting(k, 'oxide', -116, s*17, .74, 5, 10, .148, 2)
        casting(k, 'iron', -58, s*24, .225, 33, 17, .115, 3)
        for y in (22, 26, 30):
            casting(k, 'dark', -58, s*y, .316, 27, 2, .055, .6, .008)


def cockpit(k):
    casting(k, 'slate', -56, 0, .524, 52, 38, .082, 3)
    casting(k, 'dark', -65, 0, .58, 19, 24, .235, 4)
    casting(k, 'ivory', -65, 0, .78, 26, 34, .136, 6, .032)
    casting(k, 'pad', -64, 0, .884, 22, 26, .146, 5, .043)
    for s in (-1, 1):
        casting(k, 'rubber', -65, s*12, .89, 21, 6, .224, 2.8, .045)
    with k.placed(at=p(-74, 0, .871), turn=(0, -9, 0)):
        casting(k, 'ivory', 0, 0, 0, 6, 33, .801, 2.8, .043)
        casting(k, 'pad', 4, 0, .055, 7, 24, .696, 3, .06)
        for s in (-1, 1):
            casting(k, 'rubber', 5, s*12, .081, 10, 6, .642, 2.9, .052)

    casting(k, 'hull', -33, 3, .55, 13, 16, .55, 3)
    with k.placed(at=p(-34, 3, 1.015), turn=(0, -30, 0)):
        k.drum(.073, .428, at=(0, 0, .18), finish='iron')
        k.drum(.086, .094, at=(0, 0, .392), finish='amber')
        rim = [(.274*cos(i*tau/24), .274*sin(i*tau/24), .4) for i in range(24)]
        k.sweep(round_bar(.036, n=8), rim, closed=True, finish='rubber')
        for end in rim[::8]:
            k.sweep(round_bar(.023, n=6), [(0, 0, .39), end], finish='steel')
    casting(k, 'ochre', -36, -13, .57, 14, 10, .4, 3)
    for x, color in ((-39, 'oxide'), (-33, 'pad')):
        k.sweep(round_bar(.026, n=8), [p(x, -13, .93), p(x-4, -13, 1.32)],
                up=(0, 1, 0), finish='alloy')
        casting(k, color, x-4, -13, 1.28, 4, 5, .102, 1.9, .026)


def lift(k):
    casting(k, 'dark', -7, 0, .25, 13, 37, .29, 2)
    casting(k, 'iron', -16, 0, .47, 8, 36, .665, 2)
    casting(k, 'ochre', -15, 0, 1.071, 10, 59, .105, 2)
    casting(k, 'ochre', -9, 0, 2.085, 13, 60, .155, 3, .032)
    casting(k, 'iron', -1, 0, 1.263, 6, 58, .36, 1)
    for s in (-1, 1):
        casting(k, 'hull', -10, 25*s, 1.077, 10, 9, 1.063, 1.5)
        casting(k, 'steel', -5, 25*s, 1.09, 4, 5, 1.052, .8)
        casting(k, 'dark', -3, 25*s, 1.137, 8, 9, .591, 1.4)
        y = 13*s
        for z, h, radius, color in ((.7, .582, .117, 'iron'), (.956, .105, .135, 'brass'),
                                    (1.194, .453, .066, 'alloy')):
            k.drum(radius, h, at=p(-7, y, z), n=16, finish=color)
        casting(k, 'ochre', -6, y, 1.34, 9, 7, .184, 2)
        k.drum(.061, .31, at=p(-7, y, 1.438), turn=(90, 0, 0), n=12, finish='steel')
        k.sweep(round_bar(.036, n=8),
                [p(-9, y, .88), p(-15, y, .88), p(-19, y, .74), p(-22, y, .5)],
                bend=.074, up=(0, 1, 0), finish='rubber')

        y = 20*s
        casting(k, 'ochre', 1, y, 1.22, 8, 14, .481, 1.5, .028)
        casting(k, 'steel', 5, y, 1.015, 6, 9.2, .571, 1, .024)
        # Keep the entire pad footprint on the level land before the nose bevel.
        casting(k, 'alloy', 34.5, y, 1.00, 65, 10, .19, 1.4, .022)
        casting(k, 'iron', 9, y, 1.153, 4, 9.6, .057, 1)
        casting(k, 'steel', 48.5, y, 1.162, 4, 9.7, .042, .8)
        k.drum(.067, .515, at=p(2, y, 1.53), turn=(90, 0, 0), n=10, finish='brass')


def service_details(k):
    # Swivel inspection lamp on the near mast, aimed back down the step.
    casting(k, 'dark', -16, -24, 1.91, 6, 8, .14, 1)
    k.drum(.064, .33, at=p(-19, -24, 1.98), turn=(90, 0, 0), n=8, finish='brass')
    with k.placed(at=p(-20, -24, 1.98), turn=(0, -125, 0)):
        for radius, h, z, color in ((.133, .18, 0, 'hull'), (.15, .06, .096, 'steel'),
                                    (.122, .036, .122, 'warm')):
            k.drum(radius, h, at=(0, 0, z), n=12, finish=color)

    # Ribbed vinyl and pale saddle stitches along the bolsters.
    for x in (-68, -63, -58):
        casting(k, 'grip', x, 0, 1.006, 4.7, 19, .052, 1.8, .016)
    for s in (-1, 1):
        for x in (-71, -67, -63, -59):
            k.sweep(round_bar(.009, n=5), [p(x, s*11, 1.11), p(x+2.6, s*11, 1.11)],
                    finish='brass')
    # Loose belt folded over one bolster, tongue still lying on the cushion.
    with k.placed(at=p(-65, -12, 0), turn=-19):
        k.sweep(rect(.108, .026, .006),
                [p(0, -4, .85), p(0, -4, 1.09), p(0, -2, 1.14),
                 p(0, 2, 1.14), p(0, 5, 1.075), p(0, 10, 1.075)],
                up=(0, -1, 0), bend=.038, finish='oxide')
        casting(k, 'steel', 0, 10, 1.058, 5, 4, .045, .6, .006)
        casting(k, 'pad', 0, 10.6, 1.095, 2.8, 1, .016, .3, .003)
    casting(k, 'pad', -66, 15, .89, 5, 3, .25, 1)
    casting(k, 'oxide', -66, 15, 1.12, 4, 2, .045, .6, .008)

    k.sweep(round_bar(.035, n=8), [p(-40, -17, .85), p(-40, -22, .9),
            p(-40, -22, 1.28), p(-36, -22, 1.4), p(-32, -22, 1.4),
            p(-32, -17, 1.27), p(-32, -16, .94)], bend=.065, finish='steel')
    k.drum(.048, .22, at=p(-40, -22, 1.08), n=8, finish='rubber')
    with k.placed(at=p(-45, 10, .665), turn=(0, -27, 0)):
        casting(k, 'iron', 0, 0, -.11, 5, 4, .13, 1)
        casting(k, 'steel', 0, 0, 0, 7, 6, .049, 1, .009)
        for x in (-2, 0, 2):
            casting(k, 'rubber', x, 0, .04, 1.3, 5, .033, .4, .005)

    # Replacement hatch dog bridges a torn corner of the battery lid.
    with k.placed(at=p(-87, -16, 1.48), turn=32):
        casting(k, 'deep', 0, 0, -.046, 7, 20, .09, 1)
        casting(k, 'sea', 0, 0, .025, 5, 16, .064, 1)
        for y in (-6, 6):
            k.drum(.051, .041, at=p(0, y, .093), n=6, finish='steel')
        k.drum(.056, .28, at=p(0, -2, .085), turn=(0, 90, 0), n=8, finish='iron')

    for s in (-1, 1):
        # Slack return loops from the lift manifold to the moving crosshead.
        y = 16*s
        k.sweep(round_bar(.039, n=7), [p(-15, y, 1.14), p(-15, y, 1.61),
                p(-13, y, 1.84), p(-8, y, 1.93), p(-3, y, 1.84),
                p(-2, y, 1.58)], up=(0, 1, 0), bend=.105, finish='rubber')
        for x, z in ((-15, 1.23), (-2, 1.66)):
            k.drum(.069, .14, at=p(x, y, z), n=6, finish='brass')
            k.drum(.052, .085, at=p(x, y, z+.092), n=8, finish='steel')
        # Gouged heel and bright exposed tooth on the outside of each tine.
        for x, length, color, z in ((13, 17, 'iron', 1.06), (14, 10, 'alloy', 1.093)):
            k.plate([(0, 0), (length/32, .034), (.21, .061), (.13, .048), (0, .078)],
                    .029, at=p(x, (25.35 if color == "iron" else 25.58)*s, z), turn=(90*s, 0, 0), r=0, edge=0, finish=color)

    # Scalloped paint loss running in from the two most exposed edges.
    for x, y, z, length in ((-108, 16, 1.488, 5), (-96, 20, 1.488, 5),
                            (-14, -17, 2.24, 7), (-14, 5, 2.24, 4)):
        k.plate([(0, 0), (.064, .038), (.037, .059), (.099, length/55),
                 (.044, length/48), (.058, length/40), (0, length/32)],
                .023, at=p(x, y, z-.016), r=0, edge=0, finish='iron')

    # The second work head turns inboard from the mast, over the belt.
    # Its broad hood keeps the near edge of the operator's seat in light.
    casting(k,'dark',-18,20,1.795,8,8,.254,1.3)
    k.drum(.055,.514,at=p(-15,20,1.91),turn=(0,90,0),n=10,finish='steel')
    with k.placed(at=p(-22,19,1.94),turn=(0,-65,0)):
        casting(k,'iron',0,0,-.071,10,14,.177,2)
        casting(k,'rubber',0,0,.052,9,12,.104,1)
        casting(k,'warm',0,0,.128,6.6,10,.052,1)
    for side in (-1,1):
        # Oil rubbed out of the forks leaves two long, unequal witness marks.
        for offset,from_x,to_x in ((-2.7,21,49),(1.6,30,46)):
            y=side*20+offset
            k.plate([p(x,y+v,0)[:2] for x,v in
                     ((from_x,0),(to_x,-.69),(to_x,.92),(from_x+6,.68))],
                    .046,r=0,edge=.002,at=(0,0,1.156),finish='iron')

    # A pair of ear defenders dropped on the battery lid, pads turned in.
    with k.placed(at=p(-96,4,1.488),turn=22):
        band=[(-.153,.016,.047),(-.176,.176,.045),(-.094,.265,.042),
              (.056,.278,.043),(.163,.221,.044),(.188,.029,.047)]
        k.sweep(rect(.048,.069,.008),band,up=(0,0,1),bend=.076,finish='pad')
        for s in (-1,1):
            with k.placed(at=(s*.132,-.023,0),turn=s*13):
                k.plate(rect(.135,.233,.061),.152,at=(0,0,-.011),edge=.035,finish='rubber')
                k.plate(rect(.112,.196,.05),.13,at=(s*.052,0,.043),edge=.031,finish='oxide')
                k.drum(.04,.067,n=9,at=(s*.067,0,.166),finish='iron')
