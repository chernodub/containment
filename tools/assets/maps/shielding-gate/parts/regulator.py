"""The first exposed piece of the field circuit. Both poles face the aperture."""

from kit.fittings import boss, footprint, pad, tube
from kit.shapes import arc, outline


def pole(k, finish, inner, outer, base, top):
    curve = arc(0, .04, outer, 144, 396, 21) + arc(0, .04, inner, 396, 144, 21)
    k.plate(outline(curve, .032), top-base, at=(0, 0, base),
            edge=.011, finish=finish)


def build(k):
    with footprint(k, 926, 242, 112, 62):
        pad(k, 'ash', 0, 0, -.063, 3.46, 1.886, .307, .22)
        pad(k, 'shell', 0, 0, .202, 3.418, 1.848, .301, .234)
        pad(k, 'edge', 0, 0, .463, 3.36, 1.785, .136, .214)
        pad(k, 'night', 0, 0, .553, 3.16, 1.608, .089, .241)
        # A continuous bus and a thin pilot pass underneath the two yokes.
        for i in (-1, 1):
            tube(k, 'brass', .081, [(i*1.013, .336, .597), (i*.853, .336, .798),
                                    (i*.371, .336, .798), (i*.153, .168, .671)], .085)
            with k.placed(at=(i*.845, 0, 0)):
                pole(k, 'satin', .352, .811, .603, .892)
                pole(k, 'violet', .413, .741, .851, 1.103)
                pole(k, 'alloy', .381, .79, 1.067, 1.191)
                pole(k, 'shell', .473, .696, 1.15, 1.238)
                pole(k, 'uv', .524, .631, 1.207, 1.253)
                boss(k, 'brass', 0, .046, .711, .264, .224, 16)
                boss(k, 'ash', 0, .046, .846, .201, .143, 14)
                boss(k, 'field', 0, .046, .913, .133, .05, 14)
                for angle in (165, 230, 310, 375):
                    with k.placed(at=(0, .04, 0), turn=angle):
                        pad(k, 'ceramic', .585, 0, 1.136, .457, .125, .157, .025)
        pad(k, 'steel', 0, .342, .601, .32, .959, .275, .082)
        pad(k, 'shell', 0, .492, .803, .276, .613, .16, .034)
        for y in (.341, .638):
            boss(k, 'brass', 0, y, .958, .085, .083, 6)
        # The return lead loops out of the pole gap. A thick ceramic clamp
        # keeps both braids down against the nearest face of the frame.
        for side in (-1, 1):
            tube(k, 'brass', .064, [(.846*side,.271,.784), (.872*side,.554,1.091),
                                     (.447*side,.603,1.251), (.238*side,.276,1.426),
                                     (.132*side,-.413,1.237), (.132*side,-.636,.899),
                                     (.424*side,-.694,.526)], .196)
            for x in (.645, 1.091):
                pad(k, 'shell', side*x, -.688, .576, .138, .313, .301, .025)
                boss(k, 'steel', side*x, -.772, .868, .056, .104, 6)
        pad(k, 'ash', 0, -.647, .584, .514, .294, .488, .054)
        pad(k, 'ceramic', 0, -.622, .967, .566, .356, .157, .046)
        pad(k, 'violet', 0, -.631, 1.075, .282, .362, .118, .031)
