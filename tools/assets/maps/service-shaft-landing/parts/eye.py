"""One cable still captive. The crew pulled the camera clear of its lit socket."""

from kit.shapes import rect, plate


def p(x, y, z):
    return x/32, -y/32, z


def socket(k):
    # The casting is bolted to the narrow strip between the moving flange
    # and the landing shutter. Cant its head over the foot, toward the viewer.
    with k.placed(at=p(979, 511, 0)):
        k.plate(rect(.76, .52, .06), .16, at=(0, 0, .28), finish='dark')
        k.plate(rect(.41, .32, .04), 1.14, at=(0, .03, .41), finish='deep')
        k.plate(rect(.31, .12, .02), .96, at=(0, -.11, .46), finish='jacket')
        k.plate(rect(.62, .41, .04), .28, at=(0, 0, 1.27), finish='iron')
        for side in (-1, 1):
            k.drum(.073, .11, at=(side*.28, -.12, .455), finish='steel', n=6)
    with k.placed(at=p(979, 512, 1.54), turn=(19, 0, 0)):
        k.plate(rect(.86, .64, .09), .141, at=(0, 0, -.12), finish='rubber')
        k.plate(rect(.84, .64, .072), .07, at=(0, 0, -.005), finish='ivory')
        # Keyed recess, torn on the operator's side. The two remaining
        # spring fingers straddle an empty mortise, not a second lens.
        k.plate(rect(.57,.48,.045),.125,at=(0,0,.033),finish='dark')
        k.plate(rect(.50,.40,.03),.05,at=(0,0,.134),finish='night')
        for side in (-1,1):
            k.plate(rect(.085,.42,.015),.121,at=(side*.225,0,.099),finish='brass')
            k.plate(rect(.046,.27,.01),.070,at=(side*.173,0,.132),
                    finish='warm', group='socket')
        k.plate(rect(.47,.077,.02),.108,at=(0,.191,.1),finish='steel')
        for x in (-.105,0,.105):
            k.plate(rect(.052,.15,0),.063,at=(x,-.14,.152),
                    turn=(29,0,14 if x<0 else -6),finish='copper')
        for x,y,a in ((-.335, .22, -9), (.335, .22, 23), (-.335, -.22, 72)):
            k.drum(.066, .062, at=(x,y,.078), n=8, finish='iron')
            k.plate(rect(.106, .024, 0), .026, at=(x,y,.092), turn=a, finish='night')
        # Empty fourth hole and the two bright gouges left by the slipping bit.
        k.drum(.062, .046, at=(.335,-.22,.058), n=12, finish='pad')
        for dx in (0, .043):
            k.plate([(.282+dx,-.222), (.13+dx,-.28), (.301+dx,-.259)],
                    .035, at=(0, 0, .047), finish='steel', edge=.004)


def camera(k):
    # The amber glass is dark. A raised lip protects it even with the
    # instrument on its back. The off-axis silver catch is only a reflection.
    with k.placed(at=p(1033, 513, .30), turn=-8):
        k.plate(rect(.79, .69, .102), .17, finish='deep')
        k.plate(rect(.82, .71, .105), .34, at=(0, 0, .115), finish='cold')
        k.plate(rect(.78, .68, .096), .12, at=(0, 0, .405), finish='ivory')
        with k.placed(at=(0, 0, .492), turn=(12, 0, 0)):
            for finish,z,radius,depth in [
                ('rubber', .048, .322, .18), ('steel', .148, .293, .087),
                ('night', .204, .276, .086), ('amber', .257, .228, .065),
                ('oxide', .285, .161, .048), ('night', .311, .12, .052),
            ]:
                k.drum(radius, depth, at=(0,0,z), n=24, finish=finish)
            k.lathe([(.175,.274),(.214,.274),(.214,.301),(.175,.301)],
                    arc=66, turn=64, sides=7, r=0, finish='brass')


def cover(k):
    # The side door is hanging off the post by just one hinge. The strip
    # of tape has rolled back where a gloved hand got purchase on the lid.
    k.drum(.066,.36,n=10,at=p(973,515.8,1.31),turn=(0,90,0),finish='steel')
    with k.placed(at=p(975,515.8,1.32), turn=(73, -21, 0)):
        k.plate(rect(.61,.55,.045),.085,at=(0,-.253,-.025),finish='sea')
        k.plate(rect(.47,.37,.025),.067,at=(0,-.262,.025),finish='deep')
        strip = plate([(-.35, -.01), (0, -.01), (0, .009), (-.333,.009),
                       (-.273,.071), (-.285,.084), (-.35,.016)], .139, edge=.002)
        k.add(strip, at=(.11, -.23, .096), turn=(90, 0, 0), finish='tape')


def build(k):
    socket(k)
    camera(k)
    cover(k)
    # A ferrule feeds out through the mounting post. The dropped plug lies
    # short of its mate on the dry, fixed bearing bed, south of the casting.
    k.drum(.109, .222, at=p(986, 516, 1.32), turn=(0,90,0), n=12, finish='brass')
    k.pipe([p(988,516,1.32), p(992,520,1.21), p(995,521,.76),
            p(994,521,.425), p(998,524,.39)], .078, bend=.14, n=10,
           ends=(None,None), finish='rubber')
    for x,r,l,mat in [(998,.10,.138,'oxide'),(1001,.124,.156,'brass'),
                      (1004,.074,.10,'steel'),(1021,.114,.145,'iron')]:
        k.drum(r, l, at=p(x,521 if mat=='iron' else 524,.411), turn=(0,90,0), n=12, finish=mat)
    for y in (522.8,525.2):
        k.drum(.022,.115,at=p(1007,y,.411),turn=(0,90,0),n=6,finish='copper')
