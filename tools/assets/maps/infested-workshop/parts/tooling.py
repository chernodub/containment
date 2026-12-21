"""Salvage left on the mill's outboard tool shelves."""

from kit.shapes import circle, rect


def block(k, finish, x, y, w, d, z, top):
    k.plate(rect(w, d, 0), top-z, finish=finish, at=(x, y, z), wear=.65)


def tray(k, length, depth):
    # The casting spans the cap clamps. The rubber liner sits between two lips.
    block(k, 'deep', 0, depth/2, length, depth-.06, -.09, .16)
    block(k, 'rubber', 0, depth/2, length-.12, depth-.14, .13, .205)
    for y in (.09, depth-.09):
        block(k, 'sea', 0, y, length+.04, .115, .12, .29)
    for side in (-1, 1):
        block(k, 'iron', side*(length/2-.085), depth/2, .14, depth-.13, .11, .33)


def clevis(k, finish, broken=False):
    # The narrow slot is a sheared ear, with a bright fracture across the stump.
    tip = .04 if broken else .43
    shape = [(-.32,-.36),(-.23,-.45),(.23,-.45),(.32,-.36),
             (.32,tip),(.14,tip),(.14,-.07),(-.14,-.07),
             (-.14,.43),(-.32,.43)]
    k.plate(shape, .148, holes=[circle(.082, y=-.255, n=8)],
            r=0, edge=.014, at=(0,0,.27), finish=finish, wear=.84)
    for x in (-.23, .23):
        y = tip if x > 0 else .43
        block(k, 'alloy' if y < .1 else 'steel', x, y-.048, .154, .11, .39, .445)


def rack(k):
    tray(k, 4.65, 1.41)
    for i, finish in enumerate(('ochre', None, 'jacket', 'oxide', None)):
        with k.placed(at=((i-2)*.845,.70,0)):
            # Full silhouettes remain in the foam even where the jaws are missing.
            block(k, 'grip', 0,0,.786,1.06,.18,.29)
            k.plate([(-.35,-.48),(.35,-.48),(.35,.46),(.11,.46),
                     (.11,-.04),(-.11,-.04),(-.11,.46),(-.35,.46)],
                    .05, r=0, edge=.006, at=(0,0,.257), finish='night')
            k.drum(.057,.12,n=8,at=(0,-.255,.345),finish='brass')
            if finish:
                clevis(k, finish, i == 2)


def spindle(k, length, broken):
    # Two bearing saddles, one still carrying a long keyed arbor.
    for x in (-.74,.74):
        block(k,'slate',x,.535,.37,.69,.18,.42)
        block(k,'iron',x,.535,.24,.55,.39,.55)
    with k.placed(at=(0,.535,.65), turn=(0,90,0)):
        k.drum(.166,length,n=10,at=(0,0,1.10-length/2),finish='steel')
        for z, radius, width, finish in (
                (.73,.31,.32,'ochre'),(.52,.265,.14,'brass'),
                (.19,.21,.53,'dark'),(.93,.235,.12,'iron')):
            k.drum(radius,width,n=12,at=(0,0,z),finish=finish)
        if broken:
            k.drum(.15,.43,n=10,at=(0,0,-.76),finish='iron')
            k.drum(.205,.14,n=10,at=(0,0,-.64),finish='steel')
        else:
            k.drum(.28,.35,n=12,at=(0,0,-.74),finish='sea')
            k.drum(.225,.14,n=10,at=(0,0,-1.02),finish='brass')


def build(k):
    # Local +Y always points out of the walkable polygon.
    with k.placed(at=(78/32,-725/32,.69), turn=90):
        rack(k)
    with k.placed(at=(578/32,-70/32,2.34)):
        tray(k, 3.03, 1.07)
        spindle(k, 2.37, False)
    with k.placed(at=(695/32,-70/32,2.34)):
        # Empty collet bores, with just two sizes still on the shelf.
        tray(k, 3.32, 1.08)
        for i, radius in enumerate((.31,.27,.235,.19,.16)):
            x = (-1.09,-.41,.19,.73,1.18)[i]
            k.drum(radius,.12,n=10,at=(x,.54,.24),finish='iron')
            k.drum(radius*.79,.09,n=10,at=(x,.54,.28),finish='night')
            if i in (0, 3):
                k.plate(circle(radius*.82,n=10), .31,
                        holes=[circle(radius*.46,n=8)], at=(x,.54,.29),
                        finish='brass', edge=.014)
    with k.placed(at=(1234/32,-690/32,.36), turn=180):
        tray(k, 2.67, 1.07)
        spindle(k, 1.29, True)
