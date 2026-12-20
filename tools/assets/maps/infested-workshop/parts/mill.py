"""Twin beds under one equal-arm tracing linkage. Dimensions in metres."""

from copy import deepcopy
from kit import surface
from kit.shapes import box_tube, circle, outline, plate, rect, _tube


def fork(k, copy=False, blank=False):
    """The same left-hand keyway, shoulders and pin bore fit the tram lock."""
    # The follower runs along the left shoulder, clear of the bearing and keyway.
    profile = outline([(-1.11, .88), (-.93, 1.06), (.93, 1.06),
                       (1.11, .88), (1.11, -.96), (.98, -1.09), (.49, -1.09),
                       (.42, -.99), (.42, .105), (.31, .23), (-.31, .23),
                       (-.42, .105), (-.42, -.99), (-.52, -1.09), (-1.11, -1.09),
                       (-1.11, -.48), (-.77, -.48), (-.77, .05), (-1.11, .05)], .058)
    bore = (0, .66, .18)
    k.plate(profile, .22, holes=[bore], finish='resin' if copy else 'satin',
            edge=.050, wear=.95, cut=.23)
    k.lathe([(.18, .18), (.38, .18), (.38, .27), (.315, .34), (.18, .34)],
            sides=20, r=.014, at=(0, .66, 0), finish='wax' if copy else 'steel')
    k.plate(circle(.31, n=20), .046, holes=[(0, 0, .18)], edge=.009,
            at=(0, .66, .316), finish='wet' if copy else 'alloy')
    if not copy:
        for x in (-.77, .77):
            k.plate(rect(.57, .102, .017), .048, at=(x, -.794, .194), finish='steel')
    if blank:
        # A scalloped skirt of untrimmed stock clings to the outboard prong.
        k.plate([(.90, -1.02), (1.03, -1.19), (1.24, -1.15), (1.30, -.94),
                 (1.24, -.77), (1.32, -.54), (1.22, -.36), (1.28, -.05),
                 (1.18, .21), (.93, .26)], .15, r=.07, edge=.03, finish='wax')
        k.add(_tube([(1.08, .27, .14), (1.13, .06, .16), (1.12, -.16, .15),
                     (1.17, -.41, .15), (1.09, -.61, .15), (1.15, -.88, .14),
                     (1.03, -1.004, .14)], [.072, .105, .078, .132, .09, .12, .06], 10),
              finish='resin')
        k.add(_tube([(1.13,.19,.207), (1.18,-.03,.22), (1.15,-.17,.211),
                     (1.22,-.408,.257), (1.17,-.55,.208), (1.12,-.68,.209),
                     (1.19,-.87,.238), (1.086,-.979,.18)],
                    [.015,.048,.045,.052,.034,.052,.05,.024], 9), finish='wet')
        for x, y, length in [(.94, -.83, .33), (-.60, -.31, .32), (.57, -.195, .39)]:
            k.add(_tube([(x-.043, y-length/2, .218), (x, y, .224),
                         (x+.014, y+length/2, .217)], [.009,.039,.012], 8), finish='wet')


def release(k):
    # The engineer's last tab is split lengthwise at the free end.
    k.plate(rect(.34, 1.02, .06), .126, at=(3.066, -.52, .87), finish='slate')
    k.plate(circle(.138, n=12), .094, at=(3.067, -.235, .945), finish='steel')
    k.plate(circle(.099, n=10), .082, at=(3.067, -.235, 1.01), finish='oxide')
    # Two unequal flaps open a small split in the diagonal tear.
    strip = plate([(-.35, -.010), (-.084, -.010), (-.084, .006),
                   (-.340, .006), (-.296, .039), (-.2996, .0438),
                   (-.3436, .0108), (-.35, .005)], .050, edge=.0007)
    for v in strip.verts:
        if v[1] > .03:
            v[:2] += (v[2] - .05) * .16 * .8, (v[2] - .05) * .16 * .6
    k.add(strip, at=(3.017, -.30, .996), turn=(90, 0, 90), finish='tape')
    torn = deepcopy(strip)
    for v in torn.verts:
        if v[1] > .03:
            v[:2] += -.016, .012
    k.add(torn, at=(3.067, -.30, .996), turn=(90, 0, 90), finish='tape')


def bed(k):
    # 210 x 162 in plan. Set the column well back from the north edge.
    with k.collect() as foundation:
        k.plate(rect(6.54, 5.045, .18), .195, at=(0, 1.25, -.07), finish='rubber')
        k.casting(rect(6.47, 4.93, .18), .30, draft=8, at=(0, 1.25, .085), finish='deep')
        k.casting(rect(6.35, 3.9, .18), .49, draft=5, at=(0, .803, .31), finish='sea')
        k.plate(rect(6.42, 3.08, .105), .145, at=(0, .329, .735), finish='iron')
        for x in (-1.55, 1.47):
            k.casting(rect(2.92, 2.64, .13), .13, at=(x, .115, .83), finish='pad')
            for side in (-1, 1):
                k.plate(rect(.28, .54, .045), .25, at=(x+side*1.221, .588, .926), finish='iron')
                k.plate(rect(.184, .48, .04), .092, at=(x+side*1.255, .594, 1.119), finish='brass')
            k.plate(rect(1.95, .15, .025), .205, at=(x, 1.106, .914), finish='dark')
            k.plate(rect(2.09, .061, .016), .133, at=(x, -1.16, .495), finish='deep')
    surface.grime(foundation, .59, amount=.83)
    for x, copy in ((-1.55, False), (1.47, True)):
        with k.placed(at=(x, 0, .94)):
            fork(k, copy, copy)
    release(k)


def tracer(k):
    # Each saddle bears on a dovetailed carriage. The two tie rods constrain
    # the spindles to equal displacements about the fixed rear trunnions.
    for y in (1.82, 2.44):
        k.plate(rect(4.84, .26, .04), .145, at=(-.04, y, .765), finish='dark')
        k.plate(rect(4.76, .13, .021), .104, at=(-.04, y, .88), finish='steel')
    for x in (-1.55, 1.47):
        k.plate(rect(1.37, 1.18, .07), .154, at=(x, 2.1, .952), finish='iron')
        k.casting(rect(1.08, 1.13, .13), .774, draft=5, at=(x, 2.07, 1.076), finish='deep')
        k.plate(rect(.87, .87, .12), .25, at=(x, 2.07, 1.79), finish='iron')
        k.drum(.22, .635, at=(x, 2.07, 2.09), finish='steel', n=14)
        k.sweep(box_tube(.40, .245, .058), [(x, 2.07, 2.10), (x-.75, .70, 2.10)],
                finish='ochre')
        for u, v in [(x, 2.07), (x-.75, .70)]:
            k.drum(.256, .19, at=(u, v, 2.32), finish='brass', n=16)
            k.drum(.144, .08, at=(u, v, 2.424), finish='dark', n=8)
        head = x-.75
        k.lathe([(0, 1.14), (.054, 1.14), (.065, 1.39), (.153, 1.54),
                 (.153, 1.84), (.24, 1.88), (.24, 2.175), (0, 2.175)],
                at=(head, .70, 0), finish='steel', sides=14)
        k.drum(.23, .30, at=(head, .70, 1.83), finish='ivory' if x < 0 else 'rind', n=14)
    for y, z, offset in [(.70, 2.253, -.75), (2.07, 2.197, 0)]:
        k.sweep(box_tube(.23, .15, .036), [(-1.55+offset, y, z), (1.47+offset, y, z)],
                finish='ivory' if offset else 'sea')

    # The independent lamp clears the tops of the rear pivot caps by 196 mm.
    # Three sutures bind the stretched sleeve to the diffuser.
    k.pipe([(-2.87, 2.49, .6), (-2.87, 2.49, 2.8),
            (-.48, 2.49, 2.8), (-.48, 1.68, 2.8)], .088, bend=.18, n=10, ends=(None, None), finish='iron')
    k.plate(rect(1.46, .41, .084), .28, at=(-.48, 1.68, 2.66), finish='deep')
    k.plate(rect(1.29, .237, .065), .157, at=(-.48, 1.476, 2.692), finish='warm')
    k.add(_tube([(-.84,1.73,2.911),(-.49,1.72,2.95),(-.15,1.62,2.931),
                 (-.10,1.4,2.85),(-.15,1.4,2.69)], [.027,.068,.084,.067,.039], 9), finish='rind')
    for x in (-.71, -.30, -.19):
        k.add(_tube([(x, 1.84, 2.88), (x-.055, 1.66, 2.946), (x-.07, 1.40, 2.91),
                     (x+.019, 1.358, 2.76), (x+.119, 1.46, 2.675)], [.065,.049,.043,.036,.059], 8),
              finish='skin')


def feed(k):
    k.casting(rect(1.14, 1.29, .22), .45, at=(2.577, 2.833, .32), finish='dark')
    k.loft([(circle(r, x=x, y=y), z) for x,y,z,r in
            [(2.57,2.87,.67,.50),(2.6,2.87,1.02,.575),(2.55,2.73,1.59,.51),
             (2.40,2.42,1.87,.31),(2.19,2.26,1.98,.17)]], n=20, finish='rind')
    for a in (-1, 0, 1):
        k.add(_tube([(2.58+a*.25,3.04,.63), (2.55+a*.39,2.72,1.2),
                     (2.54+a*.34,2.54,1.58), (2.35+a*.166,2.27,1.855),
                     (2.18+a*.124,2.12,2.02)], [.14,.27,.25,.147,.08], 12), finish='skin')
    # A bonded umbilical winds round the end of the tie rod and into the chuck.
    path = [(2.25,2.49,1.78),(2.12,2.22,2.07),(2.24,1.92,2.25),
            (2.31,1.53,2.31),(2.12,1.24,2.25),(1.85,1.09,2.08),
            (1.54,.958,2.032),(1.19,.814,1.915),(.84,.70,1.78)]
    k.add(_tube(path, [.21,.206,.188,.18,.186,.19,.153,.127,.106], 14), finish='rind')
    k.add(_tube([(x,y-.068,z+.117) for x,y,z in path], [.078]*len(path), 10), finish='vein')
    for i, (x,y,z) in enumerate(path[2:8:2]):
        k.drum(.094-i*.009, .093, n=10, at=(x, y-.112, z+.148), finish='sap', group=f'sap-{i}')
    k.add(_tube([(.764,.578,1.77), (.83,.57,1.55), (.79,.579,1.37), (.74,.55,1.145)],
                [.068,.077,.047,.09], 10), finish='resin')


def build(k):
    with k.placed(at=(597/32, -341/32, 0)):
        bed(k)
        tracer(k)
        feed(k)
