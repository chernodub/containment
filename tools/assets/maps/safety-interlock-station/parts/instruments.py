"""Cross-check on the heel, occupied-deck receiver and independent AI witness."""
from kit.shapes import arc, rect


def shoe(k, mat, x, y, w, d, z, top, radius=.033, **kwargs):
    k.plate(rect(w, d, radius), top-z, finish=mat, at=(x, y, z), **kwargs)


def readings(k):
    # The upper instrument follows the open leaf, the lower one reads
    # pressure directly from the line. Identical scales, opposed needles.
    with k.placed(at=(524/32, -584/32, 1.125)):
        shoe(k, 'dark', 0, 0, 1.57, 2.48, -.07, .16, .155)
        shoe(k, 'jade', 0, 0, 1.474, 2.39, .115, .234, .14)
        k.pipe([(-1.16, .58, .028), (-1.16, .58, .28), (-.62, .58, .28)],
               .068, bend=.14, ends=(None,None), finish='iron')
        k.pipe([(0, -1.60, .01), (0, -1.60, .248), (0, -1.02, .248)],
               .071, bend=.144, ends=(None,None), finish='copper')
        for side in (-1, 1):
            with k.placed(at=(0, side*.57, .196)):
                shoe(k, 'brass' if side < 0 else 'steel', 0, 0, 1.33, 1.042, -.04, .119, .24)
                shoe(k, 'pad', 0, 0, 1.235, .955, .079, .145, .206)
                for start,end,color in [(24,64,'sodium'),(67,113,'slate'),(116,156,'live')]:
                    k.plate(arc(0,-.245,.603,start,end,9)+arc(0,-.245,.453,end,start,9), .033,
                            at=(0,0,.131), finish=color, r=0, edge=.004)
                for tick in range(-60,61,15):
                    with k.placed(at=(0,-.245,.125), turn=tick):
                        shoe(k, 'iron', 0, .51, .024, .158 if tick%30==0 else .094,
                             .01, .05, .004)
                with k.placed(at=(0,-.245,.133), turn=side*48):
                    shoe(k, 'porcelain', 0, .261, .076, .663, -.01, .068, .02)
                    k.drum(.114, .128, n=16, at=(0,0,.032), finish='steel')
                shoe(k, 'live' if side > 0 else 'sodium', .39*side, -.289, .261, .106, .127, .173)


def decks(k):
    # An ochre harness branches at each gallery deck. Eighteen occupied
    # sample berths, with a matching dark strap and a steady head light.
    with k.placed(at=(930/32, -647/32, .38)):
        shoe(k, 'hull', .075, 0, 1.991, 2.264, -.068, .526, .17)
        shoe(k, 'jade', .059, 0, 1.975, 2.193, .481, .641, .177)
        shoe(k, 'pad', -.058, 0, 1.577, 1.927, .606, .70, .092)
        k.pipe([(.931, -.996, .264), (.931, -.996, .731), (.931, 1.145, .731),
                (.931, 1.56, .551), (.931, 1.56, .276)],
               .054, ends=(None,None), bend=.144, finish='ochre')
        shoe(k, 'iron', .934, 1.53, .25, .328, -.06, .495)
        for y in (-.609, 0, .609):
            shoe(k, 'iron', .02, y, 1.754, .518, .653, .764, .044)
            shoe(k, 'night', -.046, y, 1.507, .479, .724, .781)
            k.drum(.098, .218, n=12, at=(.863,y,.737), turn=(0,90,0), finish='brass')
            for i in range(6):
                x = -.66 + i*.244
                shoe(k, 'porcelain', x, y, .178, .407, .742, .832, .083)
                shoe(k, 'pad', x, y+.084, .136, .167, .8, .86, .062)
                shoe(k, 'sleeper', x, y+.089, .089, .109, .835, .878, .044)
                shoe(k, 'hull', x, y-.048, .192, .077, .755, .857, .022)
        # Bushings on both ends of the connection to the recorder motor.
        for x in (-1.25, -.88):
            k.drum(.151, .176, n=12, at=(x,.353,.27), turn=(0,90,0), finish='brass')
        k.drum(.105, .517, n=12, at=(-1.068,.353,.27), turn=(0,90,0), finish='dark')


def witness(k):
    pivot = (720/32, -284/32, 1.844)
    k.pivot('eye', pivot)
    with k.placed(at=pivot):
        shoe(k, 'iron', 0, .229, .42, .829, -.756, -.565, .074)
        shoe(k, 'jade', 0, .454, .523, .329, -.706, -.385, .084)
        k.drum(.073, .24, n=16, at=(0,.171,-.488), turn=(90,0,0), finish='rubber')
        k.drum(.126, .225, n=16, at=(0,0,-.505), finish='dark')
        k.drum(.129, .301, n=16, at=(0,0,-.285), finish='brass', group='eye')
        with k.placed(turn=(29,0,14)):
            shoe(k, 'cold', 0, .036, .58, .636, -.23, .23, .06, group='eye')
            shoe(k, 'jade', 0, .276, .602, .198, -.258, .258, .071, group='eye')
            for mat, y, rad, length in [
                ('rubber', -.286, .221, .224), ('night', -.405, .187, .116),
                ('sodium', -.473, .142, .093), ('pad', -.538, .063, .113),
            ]:
                k.drum(rad, length, n=20, at=(0,y,0), turn=(90,0,0), finish=mat, group='eye')


def build(kit):
    readings(kit)
    decks(kit)
    witness(kit)
