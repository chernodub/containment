"""One mechanically coupled pair. X/Y positions below are plan coordinates."""
from kit import surface
from kit.shapes import arc, circle, outline, plate, rect

U = 32


def pad(k, mat, x, y, w, d, z, top, radius=.04, **options):
    k.plate(rect(w/U, d/U, radius), top-z, finish=mat, at=(x/U, -y/U, z), **options)


def cylinder(k, engaged):
    # Both barrels have the same bayonet cut. Turn the occupied barrel through
    # ninety degrees, until its radial dog hits the fixed east stop.
    k.plate(circle(.504, n=32), .114, at=(0, 0, .786), finish='rubber')
    k.lathe([(.298, .865), (.478, .865), (.478, .938), (.429, 1.01),
             (.33, 1.01), (.298, .977)], sides=32, finish='ivory')
    k.lathe([(.31, .895), (.345, .895), (.345, 1.023), (.309, 1.023)],
            sides=32, r=.007, finish='brass')
    # A recessed dark floor, with a round bore and a square bit cut through the face.
    k.plate(circle(.313), .048, at=(0, 0, .88), finish='night')
    keyway = arc(0, .053, .165, -58, 238, 20) + [(-.09, -.24), (.09, -.24)]
    k.plate(circle(.303, n=32), .149, holes=[keyway], edge=.012, turn=90 if engaged else 0,
            at=(0, 0, .902), finish='conductor' if engaged else 'ivory')
    # Recessed quadrant between the two stationary anvils.
    k.lathe([(.367, .985), (.43, .985), (.43, 1.028), (.367, 1.028)],
            sides=12, arc=110, turn=-100, r=.006, finish='dark')
    for angle in (-107, 17):
        with k.placed(turn=angle):
            k.plate(rect(.19, .104, .022), .168, at=(.41, 0, .952), finish='iron')
            k.plate(rect(.148, .06, .012), .04, at=(.416, 0, 1.105), finish='brass')
    # The same traveller bears against one end of the quadrant on each lock.
    # Its inner edge clears the bit slot when the barrel is empty.
    with k.placed(turn=0 if engaged else -90):
        k.plate(rect(.226, .20, .018), .149, at=(.369, 0, 1.001), finish='ochre')
    if not engaged:
        bore = outline(keyway, 0)
        k.plate(bore.inset(-.011), .132, holes=[bore.inset(.019)], edge=.004,
                at=(0, 0, .897), finish='night', group='keyway')
        k.plate(bore.inset(-.014), .068, at=(0, 0, .873), finish='night', group='keyway')
        return
    k.lathe([(0, .89), (.135, .89), (.135, 1.086), (.182, 1.086),
             (.182, 1.174), (.11, 1.174), (.11, 1.482), (0, 1.482)], sides=16, finish='brass')
    # Orange T grip with a short thumb lever. Its worn spot is bare brass, never emissive.
    k.plate(rect(.246, .53, .057), .192, at=(0, -.111, 1.321), finish='grip', edge=.031)
    k.plate(rect(1.13, .247, .079), .219, at=(0, .024, 1.355), finish='grip', edge=.04)
    for side in (-1, 1):
        k.plate(rect(.083, .26, .032), .227, at=(side*.492, .024, 1.364), finish='brass')
    k.plate([(-.394, -.013), (-.235, -.03), (-.132, .011), (-.167, .067),
             (-.36, .088), (-.419, .052)], .032, edge=.007, at=(0, 0, 1.556), finish='brass')


def last_strip(k):
    # Gallery stock. The operator doubled back the free end with a crooked tear.
    strip = plate([(-.35, -.013), (.056, -.013), (.056, .006),
                   (-.340, .006), (-.296, .039), (-.2996, .0438),
                   (-.3436, .0108), (-.35, .005)], .100, edge=.0007)
    for v in strip.verts:
        if v[1] > .03:
            v[:2] += (v[2] - .05) * .16 * .8, (v[2] - .05) * .16 * .6
    pad(k, 'jade', 418, 370, 9.5, 18, .786, .859)
    tape = k.add(strip, at=(416.6/U, -366/U, .86), turn=(90, 0, 87), finish='tape')
    surface.tint(tape, 0xD5B579, lambda p: p[:,2] > .884, .64)


def hood(k):
    # Folding safety frame. Rear castings carry the hinge pins, with a stay at each end.
    for side in (-1, 1):
        x = 358 + 81*side
        pad(k, 'iron', x, 346, 12, 14, .54, .878)
        k.hinge(.308, .052, .084, at=(x/U, -345/U, .866), finish='brass', detail='steel')
        k.pipe([(x/U, -345/U, .88), (x/U, -350/U, 1.19)], .062,
               ends=(None, None), n=10, finish='iron')
        k.pipe([((x+side*4)/U, -365/U, .805), (x/U, -350/U, 1.175)], .043,
               ends=('swage', 'swage'), n=10, finish='steel', detail='brass')
        pad(k, 'dark', x+side*4, 364, 5, 9, .769, .872)
        pad(k, 'brass', x, 375, 7, 7, .764, .887)
        pad(k, 'rubber', x, 376, 4, 3, .865, .908, .018)
    pad(k, 'jade', 358, 349, 164, 4.5, 1.113, 1.218, .035)
    for x,w in ((293,31),(361,41),(420,39)):
        pad(k, 'dark', x, 348, w, 2.8, 1.198, 1.247, .023)
    # A shielded central work light leaves dark space above both barrels.
    pad(k, 'hull', 363, 351, 27, 8, 1.09, 1.296, .081)
    pad(k, 'ivory', 363, 352, 24, 6, 1.254, 1.316, .055)
    pad(k, 'lamp', 363, 355, 21, 2.5, 1.122, 1.25, .02)


def build(k):
    # A continuous plinth with a shallow rear step leaves feet visible from the south.
    pad(k, 'rubber', 358, 354, 184, 52, -.024, .128, .15)
    pad(k, 'hull', 358, 355, 182, 49, .101, .31, .14)
    pad(k, 'jade', 358, 358, 180, 42, .278, .614, .134)
    pad(k, 'dark', 358, 360, 183, 39, .595, .719, .12)
    pad(k, 'enamel', 358, 362, 182, 36, .686, .821, .116, edge=.036)
    for x in (282, 434):
        pad(k, 'iron', x, 357, 16, 44, .123, .671, .076)
        pad(k, 'brass', 438 if x == 434 else x, 378.5, 7, 3, .303, .531, .018)
    pad(k, 'hull', 358, 334, 115, 10, .285, .42, .1)
    for x in (324, 402):
        pad(k, 'jade', x, 362, 43, 34, .78, .844, .134)
        with k.placed(at=(x/U, -362/U, 0)):
            cylinder(k, x == 324)
    contacts(k)
    cheeks(k)
    last_strip(k)
    hood(k)


def contacts(k):
    # The plungers drive opposite faces of a floating block. West has made,
    # east is six units short. The dark gap shows through the safety glass.
    pad(k, 'rubber', 363, 365, 46, 22, .748, .862, .086)
    pad(k, 'night', 363, 365, 42, 16, .816, .873)
    for y in (356, 374):
        pad(k, 'patina', 363, y, 44, 3.2, .831, 1.058, .027)
        pad(k, 'steel', 363, y, 37, 1.3, 1.029, 1.074, .01)
        pad(k, 'brass', 363, y, 8, 3.4, .977, 1.083, .022)
    pad(k, 'iron', 363, 365, 7, 17, .831, .994, .043)
    pad(k, 'brass', 363, 365, 8, 9, .931, 1.028, .028)
    k.drum(.071, .095, n=8, at=(363/U, -365/U, .993), finish='dark')
    for s in (-1, 1):
        def sleeve(a, b, r, metal):
            k.drum(r, (b-a)/U, n=10, at=((363+s*(a+b)/2)/U, -365/U, .941),
                   turn=(0, 90, 0), finish=metal)
        sleeve(3 if s < 0 else 10, 25, .079, 'copper')
        sleeve(4 if s < 0 else 10, 6 if s < 0 else 12, .097, 'conductor')
        pad(k, 'iron', 363+s*17, 365, 4, 17, .845, .964, .016)
        sleeve(14, 19, .113, 'steel')
        sleeve(15.4, 17.5, .127, 'jade')
        sleeve(19, 22, .123, 'brass')
        for y in (359, 371):
            pad(k, 'steel', 363+s*17, y, 3.5, 3, .92, 1.099, .016)
    cover = k.plate(rect(1.19, .54, .03), .035, at=(363/U, -365/U, 1.09),
                    finish='quartz', group='sights', edge=.008)
    surface.subdivide(cover, .085, above=1.11)
    surface.tint(cover, 0xE4FFFF, lambda p: abs(p[:, 0] + .42*p[:, 1] - 6.24) < .045, .78)


def cheeks(k):
    # Return springs behind each hood stay. The cast eye at the end of
    # each piston seats in the two saddles over the copper service trunk.
    for s, x in ((-1, 291), (1, 431.5)):
        pad(k, 'jade', x, 361, 13, 30, .75, .855, .083)
        pad(k, 'pad', x, 361, 11, 27, .786, .871, .08)
        for y, length, radius, metal in ((360, 24, .074, 'steel'), (364, 12, .112, 'copper'),
                                         (359, 2, .126, 'brass'), (369, 2, .126, 'brass')):
            k.drum(radius, length/U, at=(x/U, -y/U, .917), turn=(90, 0, 0),
                   n=10, finish=metal)
        for y in (351, 372):
            pad(k, 'patina', x, y, 12, 5, .788, 1.012, .038)
            k.drum(.066, .078, n=8, at=(x/U, -y/U, 1.001), finish='steel')
        pad(k, 'iron', x-7*s, 344, 18, 8, .519, .861)
        pad(k, 'enamel', x-7*s, 344, 13, 6, .82, .924)
        # Cheeks wrap around to either side of the footwell.
        pad(k, 'dark', x-18*s, 377.4, 36, 3.6, .199, .594)
        for j in range(6):
            pad(k, 'patina', x-(5+5*j)*s, 378.4, 2.8, 2.8, .215, .591, .012)
        for dx in (0, 35):
            pad(k, 'copper', x-s*dx, 378, 3, 4, .122, .697, .021)

    # A shielded loom emerges behind the green casting and drops into
    # the dogleg beneath the port jamb.
    pad(k, 'dark', 429, 339, 35, 18, .157, .51)
    for x, name in ((428, 'copper'), (438, 'violet')):
        k.pipe([(x/U, -348/U, .651), (x/U, -337/U, .651), (x/U, -332/U, .479),
                (x/U, -332/U, .013)], .092, n=10, ends=(None, None), finish=name)
    pad(k, 'iron', 433, 336, 22, 4, .427, .763, .027)
    pad(k, 'brass', 433, 336, 12, 3, .728, .788, .025)
