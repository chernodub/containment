"""Short works motor, stranded with its concertina door open. MIT."""

from kit.shapes import rect, round_bar


def build(k):
    with k.placed(at=(296/32, -380/32, 0), turn=18.43494882):
        running_gear(k)
        cab(k)
        saloon(k)
        crown(k)
        vestibule(k)


def running_gear(k):
    with k.prototype('works-wheel'):
        # Local Z points outboard. The flange runs inside the rail.
        k.lathe([(0, -.145), (.35, -.145), (.35, -.108), (.32, -.086),
                 (.32, .075), (.28, .09), (.245, .09), (.22, .045),
                 (.13, .045), (.115, .12), (0, .12)], sides=24, r=.006, finish='iron')
        k.drum(.185, .046, at=(0, 0, .062), n=16, finish='dark')
        k.drum(.125, .104, at=(0, 0, .108), n=16, finish='steel')
        k.drum(.076, .063, at=(0, 0, .165), n=8, finish='brass')
    k.plate(rect(6.26, 1.41, .15), .22, at=(3.47, 0, -.265), finish='dark')
    k.plate([(.51, -1.06), (1.082, -1.06), (1.082, -.964),
             (2.218, -.964), (2.218, -1.06), (6.65, -1.06),
             (6.65, 1.06), (.51, 1.06)], .145, at=(0, 0, -.12), finish='hull')
    k.plate(rect(1.24, .32), .09, at=(1.65, -.977, -.113), finish='steel')
    for x in (.78, 2.02, 4.93, 6.04):
        k.drum(.105, 1.76, at=(x, 0, -.36), turn=(90, 0, 0), n=12, finish='iron')
        for s in (-1, 1):
            k.instance('works-wheel', at=(x, s*.82, -.363), turn=(-90*s, 0, 0))
            k.plate(rect(.36, .19, .04), .31, at=(x, s*.604, -.425), finish='steel')
    for s in (-1, 1):
        k.plate(rect(2.07, .36, .06), .32, at=(3.48, s*.78, -.397), finish='deep')
    k.plate(rect(.42, 1.99, .1), .19, at=(.21, 0, -.195), finish='rubber', wear=1)
    k.plate(rect(.33, 1.86, .12), .17, at=(.249, 0, -.17), finish='steel')


def cab(k):
    # Wrap the brow, gasket and lower apron around the same cheek breaks.
    def shell(x, w, back, z, h, color, radius):
        path = [(x, -.42), (x+.13, -.81), (x+.42, -w), (back, -w),
                (back, w), (x+.42, w), (x+.13, .81), (x, .42)]
        k.plate(path, h, r=radius, edge=.024, at=(0, 0, z), finish=color, wear=.9)

    shell(.115, 1.085, 1.068, -.074, .516, 'sea', .13)
    shell(.096, 1.105, 1.078, .391, .085, 'ochre', .09)
    shell(.139, 1.073, 1.058, .451, .369, 'ivory', .115)
    shell(.123, 1.09, 1.071, .752, .095, 'satin', .086)
    shell(.326, 1.004, 1.047, .811, .944, 'night', .14)
    shell(.12, 1.099, 1.081, 1.636, .214, 'ivory', .135)
    shell(.188, 1.008, 1.049, 1.804, .104, 'sea', .11)
    # Swept panes lean back under the peak. Narrow central division.
    for s in (-1, 1):
        def pane(z, dx, inset):
            return [(x+dx, s*y, z) for x, y in (
                (.17, .044+inset), (.179, .38), (.225, .59), (.329, .8),
                (.55, 1.001-inset), (.79, 1.077-inset), (.86, .89),
                (.59, .66), (.44, .044+inset))]
        k.loft([pane(.834, 0, .032), pane(.915, .002, 0),
                pane(1.54, .063, 0), pane(1.677, .084, .027)],
               smooth=2, chamfer=.008, finish='lens')
        with k.placed(at=(.201, s*.657, .581), turn=(0, -59, -s*22)):
            k.drum(.227, .168, n=24, finish='deep')
            k.lathe([(.148, .048), (.198, .048), (.198, .118),
                     (.175, .144), (.148, .135)], sides=24, finish='satin')
            k.drum(.158, .045, at=(0, 0, .078), n=24, finish='dark')
            k.drum(.112, .042, at=(0, 0, .09), n=20, finish='night')
    k.plate(rect(.234, .121, .028), .887, at=(.22, 0, .796),
            turn=(0, 5, 0), finish='satin')
    for z in (.12, .207, .294):
        k.plate(rect(.088, .61, .032), .049, at=(.118, 0, z), finish='deep')


def saloon(k):
    for s, start in ((-1, 2.235), (1, .984)):
        length = 4.59-start
        x = start+length/2
        for z, h, width, finish in ((-.064, .53, .16, 'sea'), (.419, .08, .196, 'ochre'),
                                     (.476, .343, .14, 'ivory'), (.778, .947, .108, 'night'),
                                     (1.652, .195, .17, 'ivory')):
            k.plate(rect(length, width), h, at=(x, s*1.003, z), finish=finish)
        for cx in ([2.825, 3.91] if s < 0 else [1.74, 2.825, 3.91]):
            with k.placed(at=(cx, s*1.027, 1.231), turn=(-90*s, 0, 0)):
                k.plate(rect(1.063, .994, .072), .061,
                        holes=[rect(.907, .733, .132)], finish='satin')
                k.plate(rect(.949, .78, .141), .042, finish='lens')
        # Stripped rear bays with the original rubbing rail still in place.
        for cx in (4.54, 5.57):
            k.plate(rect(.143, .127, .024), 1.91, at=(cx, s*1.015, -.07), finish='steel')
        k.plate(rect(2.26, .152), .255, at=(5.565, s*1.012, -.092), finish='deep')
        k.plate(rect(2.23, .106, .036), .112, at=(5.575, s*1.10, .324), finish='sea')
    k.plate(rect(.139, 2.13, .045), .86, at=(6.65, 0, -.092), finish='sea')


def crown(k):
    # Extrude transverse arch sections, leaving a notch above the step.
    section = [(-1.095, 1.773), (1.095, 1.773), (1.095, 1.822),
               (.988, 1.906), (.746, 1.956), (.38, 1.99), (-.38, 1.99),
               (-.746, 1.956), (-.988, 1.906), (-1.095, 1.822)]
    for x, length, profile in ((.524, .569, section), (2.208, 4.512, section),
                               (1.069, 1.163, [(-.242, 1.797), (1.076, 1.797),
                                               (1.076, 1.843), (.97, 1.921),
                                               (.74, 1.968), (.36, 1.978), (-.242, 1.978)])):
        k.plate(profile, length, turn=(90, 0, 90), at=(x, 0, 0), finish='ivory', wear=.85)
    for y in (-.699, .699):
        k.sweep(round_bar(.035, n=10), [(2.4, y, 1.92), (2.4, y, 2.125),
                                        (4.08, y, 2.125), (4.08, y, 1.92)],
                bend=.111, up=(0, 1, 0), finish='alloy')
        for x in (2.4, 4.08):
            k.plate(rect(.194, .145, .034), .099, at=(x, y, 1.909), finish='deep')
    # A recessed access hatch and two working lugs between the rails.
    k.plate(rect(1.38, .93, .105), .092, at=(3.24, 0, 1.93), finish='deep')
    k.plate(rect(1.28, .834, .092), .072, at=(3.24, 0, 1.982), finish='satin')
    for y in (-.22,.22):
        k.plate(rect(.184,.097,.022), .064, at=(2.65,y,2.016), finish='iron')
    k.plate(rect(.13,.25,.034), .056, at=(3.73,0,2.024), finish='slate')
    # Shoulder intake tucked below the crown line.
    k.plate(rect(1.25, .284, .056), .123, at=(3.295, .916, 1.855), finish='deep')
    for i in range(8):
        k.plate(rect(.066, .236), .049, at=(2.799+i*.142, .916, 1.941), finish='steel')


def vestibule(k):
    for x in (1.035, 2.265):
        k.plate(rect(.13, .213, .024), 1.884, at=(x, -.995, -.048), finish='deep')
    for i in range(4):
        with k.placed(at=(2.256+i*.079, -.77, .012+.013*i), turn=(-1)**i*11):
            k.plate(rect(.061, .564, .017), 1.81, finish='sea' if i%2 else 'deep')
            k.plate(rect(.073, .514), .71, at=(0, 0, .84), finish='night')
    k.plate(rect(1.12, .174, .022), .092, at=(1.65, -1.064, -.067), finish='ochre')
    k.plate(rect(1.234, .22, .028), .111, at=(1.65, -.325, 1.727), finish='brass')
    k.plate(rect(.89, .091, .022), .073, at=(1.65, -.449, 1.739), finish='warm')
    k.plate(rect(.094, .063, .018), .41, at=(1.65, -.385, 1.402), finish='ochre')
    k.sweep(round_bar(.035, n=10), [(1.65, -.4, 1.474), (1.89, -.54, 1.135),
                                    (1.41, -.54, 1.135)], closed=True, bend=.089,
            up=(0, 1, 0), finish='satin')
