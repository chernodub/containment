"""Deck service ports. Local +Y points from the drive toward the room."""

from kit.shapes import circle, outline


def build(k):
    def clipped(a, b, c):
        return outline([(x / 32, y / 32) for x, y in (
            (-a+c, -b), (a-c, -b), (a, -b+c), (a, b-c),
            (a-c, b), (-a+c, b), (-a, b-c), (-a, -b+c),
        )], r=0)

    def seat(finish, x, y, top, shape, edge=.5, holes=()):
        k.plate(shape, (top+2)/32, holes=holes, edge=edge/32,
                finish=finish, at=(x/32, y/32, -2/32))

    def bar(finish, x, y, top, w, d, cut=1):
        seat(finish, x, y, top, clipped(w/2, d/2, cut))

    def hub(x, y, radius):
        seat('rubber', x, y, 2, circle(radius/32, n=16))
        seat('iron', x, y, 2.75, circle((radius-1.5)/32, n=16))
        seat('dark', x, y, 3.5, circle((radius-4)/32, n=6))

    def drum():
        # Wound barrel between two retaining cheeks and a reduction box.
        bar('dark', -6, -15, 2, 26, 9)
        for x in (-17, 5):
            bar('iron', x, -15, 3.5, 4, 12)
        for x in (-12, -8, -4, 0):
            bar('rubber', x, -15, 3, 3, 8, .6)
        hub(15, -14, 7)

    def feed():
        for side in (-1, 1):
            x = side*12
            bar('rubber', x, -14, 2, 21, 10, 2)
            bar('iron', x, -15, 3, 18, 5)
            for dx in (-6, 0, 6):
                bar('slate', x+dx, -11, 3.5, 3, 5, .6)

    def duct():
        # Opposed sliding leaves, with the longer leaf caught mid-travel.
        for side, reach in ((-1, 14), (1, 9)):
            bar('hull', side*(25-reach/2), 0, 2, reach, 24, 2)
            bar('iron', side*(27-reach), 0, 3, 3, 21, .6)
        bar('dark', 0, -16, 2, 31, 7)
        bar('slate', 0, -16, 3, 23, 4)

    def capstan():
        hub(0, -13, 8)
        for side in (-1, 1):
            bar('dark', side*16, -14, 2, 10, 11, 2)
            bar('iron', side*16, -14, 3, 5, 8)

    for x, y, angle, drive in (
        (144, 488, -90, drum), (1340, 164, 180, feed),
        (590, 930, 0, duct), (1280, 696, 90, capstan),
    ):
        with k.placed(at=(x/32, -y/32, 0), turn=angle):
            # Keep both lips below the native glow plane at 1.92 units.
            seat('night', 0, 0, .5, clipped(28, 18, 8))
            seat('rubber', 0, 0, 1, clipped(29, 19, 9),
                 holes=[clipped(22, 12, 5)])
            seat('dark', 0, 0, 1.5, clipped(31, 21, 10), .8,
                 holes=[clipped(25, 15, 7)])
            bar('pad', 0, 17, 2, 12, 6)
            bar('ember', 0, 17, 2.5, 7, 2, .5)
            drive()
