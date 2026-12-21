"""Aft listening post and the pressure lock's outboard actuator bed."""

from math import cos, sin, tau


def build(k):
    def plate(x, y, w, d, lo, hi, finish, cut=0, group='static'):
        a, b = w/2, d/2
        shape = [(-a, -b), (a, -b), (a, b), (-a, b)]
        if cut:
            shape = [(-a+cut, -b), (a-cut, -b), (a, -b+cut), (a, b-cut),
                     (a-cut, b), (-a+cut, b), (-a, b-cut), (-a, -b+cut)]
        k.plate(shape, hi-lo, at=(x, y, lo), finish=finish, r=0, edge=0, group=group)

    def line(points, radius, finish, n=7):
        k.pipe(points, radius=radius, bend=0, ends=(None, None), n=n, finish=finish)

    with k.placed(at=(563.5/32, -972/32, 0)):
        # Cable well behind the cut wall. Two return bends enter the rack
        # through its lower skirt and disappear beneath the outer coaming.
        plate(0, -1.86, 4.86, 2.45, -1.36, -.82, 'pad', .18)
        plate(0, -2.91, 4.82, .33, -1.04, -.11, 'hull', .09)
        plate(0, -2.9, 4.64, .19, -.19, -.06, 'iron')
        for side in (-1, 1):
            x = side*2.22
            plate(x, -1.75, .39, 2.34, -1.12, .29, 'hull', .08)
            plate(x, -1.91, .27, 1.68, .21, .37, 'slate', .06)
            for i, finish in enumerate(('iron', 'brass')):
                u = side*(1.61-.36*i)
                line([(u, -1.36, .18), (u, -2.08, .18), (u, -2.39, -.13),
                      (u, -2.39, -.43), (u, -2.84, -.43)], .116-.025*i, finish, 9)
            plate(side*1.43, -2.06, .76, .13, -.86, .32, 'dark', .04)

        plate(0, -.99, 4.73, 1.78, -.96, .68, 'hull', .15)
        plate(0, -.93, 4.86, 1.79, .58, .78, 'cold', .13)
        plate(0, -.94, 4.68, 1.66, .72, .82, 'slate', .11)
        plate(0, -1.57, 4.54, .69, .38, .91, 'dark', .1)
        for side in (-1, 1):
            plate(side*2.25, -1.02, .22, 1.52, .75, .99, 'enamel', .08)

        # Inclined instrument buckets with recessed phosphor behind four lips.
        for i, x in enumerate((-1.56, -.51, .54, 1.59)):
            with k.placed(at=(x, -1.35, .97), turn=(19, 0, 0)):
                plate(0, 0, 1.01, .84, -.35, .09, 'deck', .085)
                plate(0, 0, .92, .74, .05, .14, 'rubber', .07)
                plate(-.07, 0, .67, .5, .12, .16, 'night', .055)
                for s in (-1, 1):
                    plate(-.07, s*.278, .73, .09, .11, .215, 'iron')
                    plate(-.418 if s < 0 else .278, 0, .07, .49, .1, .2, 'dark')
                for j in range(3):
                    plate(.37, .16-j*.16, .092, .087, .12, .185,
                          'sodium' if j == i else 'steel')
                for j, h in enumerate(((1, 2, 4, 2, 1), (2, 1, 2, 5, 3),
                                       (1, 1, 1, 1, 1), (1, 3, 5, 4, 2))[i]):
                    plate(-.29+.11*j, -.13+.031*h, .066, .062*h, .14, .18,
                          'bus' if i == 2 else 'live', group='reply')

        # Rotary gain and two rows of mechanical channel selectors.
        for x in (.64, 1.63):
            plate(x, -.48, .92, .61, .79, .856, 'pad', .055)
            for j in range(3):
                for row in range(2):
                    plate(x-.04+j*.16, -.59+row*.22, .128, .163, .83, .924,
                          ('cold', 'enamel', 'brass')[j] if row else 'deck')
            k.lathe([(0, 0), (.153, 0), (.153, .08), (.12, .13), (0, .13)],
                    at=(x-.262, -.48, .84), sides=10, r=0, finish='steel')
            plate(x-.262, -.44, .037, .13, .95, .991, 'rubber')

        # Empty hook and task light at the end of the writing pad.
        plate(-1, -.486, 2.19, .78, .79, .854, 'pad', .085)
        plate(-1.95, -.49, .23, .72, .82, 1.14, 'brass', .05)
        plate(-1.92, -.49, .29, .69, 1.08, 1.22, 'dark', .06)
        plate(-1.84, -.49, .18, .56, 1.12, 1.24, 'sodium', .035)
        for y in (-.26, -.69):
            plate(-1.64, y, .21, .13, .83, .99, 'cold', .04)
        with k.placed(at=(-1.07, -.47, .84), turn=-21):
            line([(-.27, 0, .103), (-.16, 0, .184), (.16, 0, .184),
                  (.27, 0, .103)], .061, 'pearl', 10)
            for s in (-1, 1):
                k.lathe([(0, 0), (.104, 0), (.116, .035), (.098, .116),
                         (.075, .153), (0, .153)], sides=12, r=0,
                        at=(s*.27, 0, 0), finish='pearl')
        coil = [(-.82, -.56, .93), (-.71, -.69, .898), (-.46, -.696, .88), (-.275, -.57, .884)]
        for j in range(49):
            angle = tau*j/8
            coil.append((-.157-.043*cos(angle)-.09*sin(j*tau/48), -.55+j*.008, .906+.043*sin(angle)))
        line(coil+[(.03, -.16, .917), (.03, -.16, .797)], .019, 'brass', 6)
        plate(.03, -.16, .125, .12, .8, .89, 'rubber')

    with k.placed(at=(360/32, -1036/32, 0)):
        plate(0, -2.77, 7.12, .77, -.85, .45, 'hull', .16)
        plate(0, -2.66, 6.72, .55, .4, .58, 'pad', .09)
        for s in (-1, 1):
            plate(s*2.91, -.59, .81, .7, .34, .44, 'dark', .08)
            for j in range(3):
                plate(s*2.91, -.39-j*.19, .65, .079, .41, .5, 'steel')
            plate(s*2.91, -1.83, .72, .54, 1.09, 1.19, 'slate', .085)
            plate(s*2.91, -2.44, .86, .9, .43, .95, 'iron', .12)
            plate(s*2.91, -2.45, .64, .61, .9, 1.02, 'enamel', .09)
            plate(s*1.37, -2.33, 2.29, .44, .69, .81, 'rubber', .07)
            line([(s*.27, -2.33, .88), (s*2.63, -2.33, .88)], .104, 'steel', 10)
            line([(s*1.44, -2.33, .88), (s*2.59, -2.33, .88)], .161, 'slate', 10)
            for x in (.38, 1.49, 2.43):
                plate(s*x, -2.33, .15, .41, .72, 1.065, 'brass', .04)
            plate(s*1.42, -1.55, 1.18, .36, 1.08, 1.155, 'slate', .065)
            plate(s*1.42, -1.55, .91, .122, 1.13, 1.185, 'iron')
            plate(s*2.91, -.96, .72, .17, .3, .61, 'rubber')
            plate(s*2.91, -.96, .56, .09, .58, .65, 'sodium')
        plate(0, -2.24, .58, .72, .65, 1.11, 'dark', .09)
        plate(0, -2.03, .31, .75, 1.03, 1.19, 'steel', .06)

    # Cutaway round the lock. The leg of the bench lands on a closed
    # pressure box and two service manifolds straddle the lock cylinder.
    with k.placed(at=(360/32,-1036/32,0)):
        for s in (-1,1):
            plate(3.91*s,-1.34,.83,3.23,-2.61,.12,'hull',.14)
            plate(3.9*s,-1.4,.74,2.64,.045,.18,'slate',.073)
            for i in range(5):
                plate(3.91*s,-.55-.42*i,.52,.24,.14,.245,'dark',.035)
            plate(3.7*s,-2.84,1.07,.42,.04,.32,'iron',.05)
            plate(3.7*s,-2.85,.85,.23,.26,.379,'deck',.04)
            plate(5.47*s,.25,3,1.56,-2.65,-.39,'hull',.22)
            for y,finish in [(.6,'iron'),(.05,'brass')]:
                line([(4.06*s,y,-.21),(6.51*s,y,-.21),
                      (7.21*s,y-.7,-.21),(7.21*s,y-.7,-2.57)],.148,finish,9)
            plate(7.21*s,-.62,.77,1.68,-2.62,-1.34,'hull',.12)
            for y in (-.1,-.65):
                k.lathe([(0,0),(.227,0),(.227,.29),(0,.29)],sides=10,r=0,
                        at=(7.21*s,y,-1.445),finish='iron')
            for j in range(3):
                plate((4.75+.97*j)*s,.341,.228,1.26,-.46,.01,'slate')
            plate(5.34*s,-.71,2.57,.52,-1.32,-.215,'dark',.08)
        plate(6.31,-.953,5.17,.64,-2.63,-.36,'slate',.07)
        plate(8.7,-.22,.42,2.57,-2.61,.045,'iron',.07)
        plate(8.72,-.06,.31,1.61,-.09,.113,'dark',.05)
        for i in (-1,1):
            plate(6.31+i*1.52,-.96,1.61,.36,-.47,-.28,'dark',.033)
            plate(6.31+i*1.52,-.96,1.27,.101,-.33,-.239,'halogen',group='reply')
