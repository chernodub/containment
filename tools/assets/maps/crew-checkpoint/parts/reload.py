"""A dropped inspection flood and the reload it caught in its beam."""

from kit.shapes import along, rect, round_bar


def build(kit):
    def pad(x, y, z, w, d, h, finish, bevel=.009, turn=0):
        kit.plate(rect(w, d), h, edge=bevel, at=(x, y, z), turn=turn,
                  finish=finish, wear=.55)

    def rod(a, b, radius, finish):
        kit.sweep(round_bar(radius, n=10), [a, b], finish=finish)

    with kit.placed(at=(788/32, -533/32, 0)):
        for x, y in ((.075, .49), (.043, .02), (.094, -.52)):
            foot = (x, y, .031)
            rod(foot, (.54, 0, .145), .033, 'slate')
            rod(foot, (x+.055, y*.87, .044), .046, 'rubber')
            rod((x+.05, y*.89, .042), (x+.09, y*.79, .054), .041, 'ochre')
        rod((.46, 0, .14), (.79, 0, .195), .062, 'gunmetal')
        rod((.71, 0, .181), (1.04, 0, .26), .038, 'steel')
        rod((.72, 0, .183), (.80, 0, .202), .075, 'ochre')
        kit.drum(.103, .19, at=(.52, 0, .14), finish='ochre')
        kit.drum(.056, .05, at=(.52, 0, .245), finish='dark', n=6)

        kit.sweep(round_bar(.032), [(1.26, -.305, .26), (1, -.305, .26),
                                    (1, .305, .26), (1.26, .305, .26)],
                  bend=.07, finish='ochre')
        rod((1.24, -.36, .26), (1.24, .36, .26), .058, 'dark')
        for side in (-1, 1):
            rod((1.24, side*.33, .26), (1.24, side*.38, .26), .036, 'steel')

        # Local Z is the optical axis. The wide lip rests on its lower edge.
        with kit.placed(matrix=along((1.24, 0, .245), (2.24, 0, .135))):
            pad(0, 0, -.155, .52, .35, .22, 'gunmetal', .04)
            for x in (-.15, -.05, .05, .15):
                pad(x, 0, -.184, .045, .38, .16, 'dark')
            pad(0, 0, .018, .57, .41, .105, 'ochre', .023)
            kit.plate(rect(.63, .49, .055), .072, holes=[rect(.51, .36, .035)],
                      edge=.009, at=(0, 0, .056), finish='hull', wear=.8)
            kit.plate(rect(.58, .465, .045), .122, edge=.013, at=(0, 0, .087),
                      finish='halogen', group='fallen-lens')

    with kit.placed(at=(863/32, -528/32, 0), turn=14):
        # Skeleton stock, butt pad and receiver.
        kit.plate([(-.69, -.17), (-.58, -.17), (-.32, .012), (-.21, .012),
                   (-.21, .104), (-.69, .104)], .115,
                  holes=[[(-.62, -.08), (-.41, .045), (-.62, .045)]],
                  edge=.012, at=(0, 0, .002), finish='slate', wear=.7)
        pad(-.69, -.035, -.012, .075, .32, .143, 'rubber')
        pad(-.06, .018, -.012, .49, .222, .166, 'hull', .024)
        pad(-.064, .058, .123, .415, .113, .056, 'pearl')
        pad(.02, .055, .16, .158, .049, .039, 'dark')
        pad(-.233, -.183, .012, .105, .28, .106, 'rubber', turn=-23)
        kit.sweep(round_bar(.016), [(-.195, -.065, .065), (-.155, -.182, .065),
                                    (-.034, -.182, .065), (.002, -.065, .065)],
                  bend=.028, finish='steel')
        pad(-.103, -.108, .036, .032, .086, .058, 'dark', turn=-17)
        pad(.078, -.11, .006, .185, .115, .139, 'gunmetal')
        with kit.placed(at=(.078, -.145, 0), turn=11):
            pad(0, -.15, -.012, .134, .34, .104, 'slate')
            for x in (-.032, .032):
                pad(x, -.171, .075, .022, .19, .035, 'dark', .004)
            pad(0, -.313, -.006, .155, .057, .137, 'ochre')
        rod((.12, .04, .072), (.735, .04, .072), .039, 'steel')
        rod((.63, .04, .072), (.785, .04, .072), .062, 'hull')
        pad(.324, .038, -.012, .34, .163, .15, 'gunmetal', .021)
        for x in (.234, .301, .368, .435):
            pad(x, .054, .121, .033, .084, .037, 'rubber')
        pad(.46, .04, .001, .045, .215, .118, 'dark')
        pad(-.046, .146, .027, .18, .076, .096, 'steel')
        rod((-.185, .203, .08), (.103, .203, .08), .052, 'rubber')
        rod((.025, .203, .08), (.118, .203, .08), .076, 'dark')

    with kit.placed(at=(898/32, -535/32, 0), turn=-9):
        kit.plate(rect(.46, .318, .025), .245, edge=.009,
                  recesses=[(rect(.395, .255), .184, .008)],
                  at=(0, 0, -.014), finish='canvas', wear=.8)
        for i in range(7):
            x = -.16 + i*.053
            rod((x, -.111, .179), (x, .06, .179), .024, 'brass')
            rod((x, .045, .179), (x, .105, .179), .015, 'steel')
            pad(x, 0, .032, .046, .21, .134, 'dark')
        rod((-.19, .155, .215), (.19, .155, .215), .033, 'steel')
        pad(0, .27, .116, .45, .32, .042, 'canvas', turn=(-39, 0, 0))
        pad(0, -.165, .093, .093, .052, .128, 'steel')
        pad(-.063, -.335, -.013, .319, .22, .152, 'canvas', .036)
        pad(-.063, -.30, .11, .33, .145, .058, 'canvas')
        pad(-.063, -.346, .125, .071, .194, .061, 'rubber')

    for x, y, angle in ((837, 530, 32), (838, 541, -46), (843, 521, 73),
                        (846, 543, 12), (851, 520, -24), (878, 538, 51)):
        with kit.placed(at=(x/32, -y/32, .012), turn=angle):
            rod((-.055, 0, 0), (.054, 0, 0), .023, 'brass')
            rod((-.065, 0, 0), (-.041, 0, 0), .029, 'brass')
