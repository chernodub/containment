"""Broadside test station, local to the service stand."""

from kit.shapes import _extrude_x, circle, rect


def build(kit):
    with kit.placed(at=(287/32, -370/32, 0)):
        panel(kit)


def panel(kit):
    kit.add(_extrude_x([(-1.33, .82), (-.47, .82), (-.47, 1.26),
                        (-1.33, 1.045)], 1.90), finish='enamel', at=(2.81, 0, 0))

    # The sloping panel is the datum for both sockets and their pull tabs.
    with kit.placed(at=(0, -.97, 1.174), turn=(14, 0, 0)):
        kit.plate(rect(1.82, .79, .045), .065, at=(2.81, .065, -.065), finish='hull')
        for x in (2.28, 2.71):
            kit.plate(circle(.131, n=12), .055, at=(x, 0, -.02), finish='rubber')
            kit.plate(circle(.111, n=12), .072, edge=.005, holes=[(0, 0, .067)],
                      at=(x, 0, .015), finish='steel')
            kit.plate(circle(.079, n=12), .038, at=(x, 0, .019), finish='night')

            # One closed side profile, with a 55 mm return above the adhered strip.
            kit.add(_extrude_x([(-.35, -.014), (-.084, -.014), (-.084, .019),
                                (-.326, .019), (-.295, .058), (-.311, .071),
                                (-.35, .022)], .100), at=(x, 0, 0), finish='tape')

        for x in (3.09, 3.32):
            kit.plate(rect(.17, .225, .025), .05, at=(x, -.145, -.02), finish='iron')
            kit.plate(rect(.115, .145, .018), .087, at=(x, -.15, .005), finish='cold')

        # Socket bezel and a three-slot insulating insert.
        kit.plate(circle(.127, n=10), .085, at=(3.53, .124, -.02),
                  edge=.004, holes=[(0, 0, .092)], finish='steel')
        kit.plate(circle(.105, n=12), .056, at=(3.53, .124, -.015),
                  edge=.003, holes=[rect(.023, .054, x=x, y=.017) for x in (-.04, .04)]
                  + [(0, -.044, .017)], finish='rubber')
        kit.plate(rect(.32, .132, .025), .08, at=(3.14, .134, -.02),
                  edge=.005, holes=[rect(.24, .068, .013)], finish='dark')
        kit.plate(rect(.27, .09), .046, at=(3.14, .134, -.015), finish='live')

    kit.pipe([(2.28, -.918, 1.224), (2.28, -.82, 1.30),
              (2.71, -.82, 1.30), (2.71, -.918, 1.224)],
             .034, bend=.065, ends=(None, None), n=8, finish='ochre')
    kit.plate(circle(.104, n=10), .16, at=(2.51, -.82, 1.18), finish='brass')

    # South-facing test lid and transverse hinge barrel.
    kit.plate(rect(.70, .56, .044), .112, at=(3.35, -.484, 1.50),
              turn=(90, 0, 0), finish='enamel')
    kit.plate(rect(.60, .385, .032), .048, at=(3.35, -.573, 1.535),
              turn=(90, 0, 0), finish='hull')
    kit.plate(circle(.062, n=10), .62, at=(3.04, -.587, 1.278),
              turn=(0, 90, 0), finish='steel')
