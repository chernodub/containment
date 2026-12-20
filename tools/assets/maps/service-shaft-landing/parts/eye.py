"""The last witness, torn from the drive pier."""

from kit.shapes import circle, plate, rect


def build(k):
    # The post sits behind the socket so the bore stays open from above.
    with k.placed(at=(1042/32, -505/32, 0)):
        k.plate(rect(.22, .25, .04), .105, at=(.06, .105, .285), finish='iron')
        k.plate(rect(.18, .16, .03), .99, at=(.035, .135, .36), finish='deep')
        k.plate(rect(.36, .44, .045), .13, at=(0, 0, 1.31), finish='dark')
        k.plate(circle(.132, n=16), .19, holes=[(0, 0, .096)], edge=.005,
                at=(0, -.052, 1.41), finish='brass')
        k.drum(.108, .092, n=16, at=(0, -.052, 1.47), finish='night')
        k.drum(.062, .08, n=6, at=(-.104, .134, 1.45), finish='steel')
        k.drum(.048, .05, n=10, at=(.104, .134, 1.446), finish='rubber')
        k.drum(.029, .082, n=7, at=(.104, .134, 1.463),
               turn=(0, 18, 0), finish='steel')

    # Rest on the lower rear edge of the cap. The lens axis points up and south.
    with k.placed(at=(1028.6/32, -512/32, .725), turn=(-76, 0, -4)):
        k.plate(rect(.58, .69, .063), .46, at=(0, .036, -.23), finish='cold')
        k.plate(rect(.62, .21, .075), .51, at=(0, .28, -.255), finish='deep')
        for finish, y, radius, length in [
            ('rubber', -.286, .221, .224), ('night', -.405, .187, .116),
            ('amber', -.473, .142, .093), ('night', -.538, .063, .113),
        ]:
            k.drum(radius, length, n=20, at=(0, y, 0), turn=(90, 0, 0), finish=finish)

    # The side service flap has been levered out to starboard. The
    # fluorescent white release strip retains the plant's curled port end.
    with k.placed(at=(1037/32, -514/32, .91), turn=(0, -18, 0)):
        k.drum(.043, .35, n=10, turn=(90, 0, 0), finish='iron')
        k.plate(rect(.34, .30, .024), .044, at=(.155, 0, -.024), finish='deep')
        strip = plate([(-.35, -.010), (-.084, -.010), (-.084, .006),
                       (-.340, .006), (-.296, .039), (-.2996, .0438),
                       (-.3436, .0108), (-.35, .005)], .100, edge=.0007)
        for v in strip.verts:
            if v[1] > .03:
                v[:2] += (v[2] - .05) * .16 * .8, (v[2] - .05) * .16 * .6
        k.add(strip, at=(.398, .045, .023), turn=(90, 0, 0), finish='tape')

    # The extracted steel pin lies beside the housing on its rubber boot.
    with k.placed(at=(1041/32, -523/32, .405)):
        k.drum(.106, .12, n=16, at=(-.088, 0, 0), turn=(0, 90, 0), finish='rubber')
        k.drum(.093, .25, n=16, at=(.053, 0, 0), turn=(0, 90, 0), finish='steel')
        k.pipe([(-.58, .19, .23), (-.58, -.041, .154), (-.43, -.10, .03),
                (-.23, .0, .0), (-.116, 0, 0)], .034, bend=.071,
               ends=(None, None), n=10, finish='rubber')
