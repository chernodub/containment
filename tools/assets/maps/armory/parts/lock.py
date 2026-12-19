"""The inside throw has torn the dog out of the sliding armour."""

from kit.shapes import box_tube, rect


def _point(x, y, z):
    return x/32, -y/32, z


def build(kit):
    # Plan bounds in layout units, elevations in metres.
    def block(mat, left, right, north, south, bottom, top, radius=1, edge=.018):
        kit.plate(rect((right-left)/32, (south-north)/32, radius/32),
                  top-bottom, at=_point((left+right)/2, (north+south)/2, bottom),
                  finish=mat, edge=edge, wear=.68)

    # The long spine disappears behind a split guide casting.
    block('hull', 130, 149, 145, 353, -.08, 2.64, 3, .06)
    block('gunmetal', 130, 174, 236, 273, -.06, 2.81, 3, .05)
    block('rubber', 133, 166, 269, 280, -.04, 2.75, 2)
    block('slate', 135, 161, 248, 360, .025, 2.69, 3, .055)
    block('dark', 138, 155, 244, 357, 2.63, 2.73, 2)
    block('steel', 142, 147, 240, 351, 2.68, 2.765)
    block('gunmetal', 130, 174, 267, 364, -.05, .24, 2, .04)

    # Broad clipped nose, with the strike plate sunk between its cheeks.
    outline = [(131, 346), (131, 361), (138, 370), (165, 370),
               (173, 361), (173, 346), (163, 339), (140, 339)]
    kit.plate([(x/32, -y/32) for x, y in outline], 2.89, at=(0, 0, -.04),
              r=.065, edge=.085, finish='pearl', wear=.64)
    block('gunmetal', 136, 168, 365, 372, .10, 2.56, 2, .04)
    block('slate', 138, 166, 369, 373, .77, 2.47, 1.5, .035)
    block('dark', 135, 169, 366, 374, .12, .72, 2, .035)

    # Low receiver with two open throats and a common backstop.
    block('hull', 130, 174, 596, 646, -.06, .16, 2)
    block('slate', 130, 174, 615, 646, .12, .64, 3, .045)
    block('dark', 134, 170, 619, 639, .60, .69, 2)
    for left, right in ((130, 139), (149, 155), (165, 174)):
        block('pearl', left, right, 596, 620, .11, .68, 1.5, .032)
    for x in (144, 160):
        block('steel', x-4, x+4, 371, 380, .23, .58, 1.2, .035)
        block('rubber', x-5.5, x+5.5, 597, 617, .13, .19)
        block('pad', x-5.3, x+5.3, 613, 617, .15, .60)
        block('dark', x-2, x+2, 362, 600, -.06, .015, .6, .006)

    # Exposed ram and torn clevis. The rod ends short of the rotated dog.
    block('hull', 158, 168, 270, 345, .17, 1.79, 2, .04)
    block('dark', 156, 169, 271, 296, 1.68, 2.20, 2, .04)
    block('steel', 159, 166, 294, 310, 1.87, 2.07)
    block('brass', 157, 168, 293, 298, 1.79, 2.15)
    for x in (159, 165):
        block('steel', x-1.6, x+1.6, 315, 324, 1.74, 2.04, .6)
    kit.sweep(box_tube(.13, .11), [_point(162, 321, 1.94),
              _point(162, 314, 2.12), _point(162, 311, 2.24)],
              bend=.035, finish='ochre')
    kit.drum(.30, .32, n=12, at=_point(166, 324, 1.59),
             turn=(0, 90, 0), finish='dark')
    # The manual bar has been pulled over the inboard edge of the nose.
    kit.sweep(box_tube(.155, .172), [_point(169, 324, 1.59),
              _point(170, 335, 2.24), _point(168, 339, 2.976),
              _point(143, 354, 2.976)], bend=.08, finish='shoe')
    kit.drum(.115, .14, n=8, at=_point(171, 324, 1.59),
             turn=(0, 90, 0), finish='steel')
    kit.drum(.113, .4, n=10, at=_point(145, 353, 2.976),
             turn=(0, 90, 211), finish='rubber')
    block('dark', 157, 168, 343, 357, 2.785, 2.942, 1.6)
    # Under the clevis, a shielded lamp shines onto the release and the deck.
    block('gunmetal', 164, 174, 298, 316, 1.28, 1.56, 1.4)
    block('halogen', 171, 174, 300, 314, 1.22, 1.335, .7, .009)
    block('dark', 163, 173, 275, 295, 2.18, 2.566, 2)
    block('halogen', 165, 173.5, 292, 296, 2.315, 2.442, .5, .012)
    block('slate', 162, 174, 274, 295, 2.493, 2.632, 1.6)
    block('steel', 165, 174, 303, 311, 1.49, 1.635, .7)

    # A flattened canvas gauntlet just outside the guide shoe.
    with kit.placed(at=_point(193, 344, 0), turn=-31):
        kit.plate(rect(.165, .16, .04), .057, at=(0, 0, -.012),
                  edge=.014, finish='hide', wear=1)
        kit.plate(rect(.18, .09, .022), .077, at=(0, -.10, -.01),
                  edge=.016, finish='dark')
        for i, length in enumerate((.105, .13, .12, .087)):
            kit.plate(rect(.034, length, .014), .042,
                      at=((i-1.5)*.039, .048+length/2, -.009),
                      edge=.009, finish='hide')
        kit.plate(rect(.063, .13, .023), .05, at=(-.092, .022, -.01),
                  turn=38, edge=.011, finish='hide')
