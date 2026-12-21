"""Reactor pressure lock and the near sector of the cooling ring. MIT."""
from math import cos, sin

from kit.shapes import outline, rect


def build(k):
    # Plan units in x/y, metres in elevation.
    def block(x, y, w, d, low, high, finish, radius=0, group='static'):
        a, b = w / 64, d / 64
        rim = outline([(-a, -b), (a, -b), (a, b), (-a, b)],
                      r=radius / 32, steps=2)
        k.plate(rim, high - low, at=(x / 32, -y / 32, low),
                finish=finish, group=group)

    block(850, -61, 245, 194, -.49, -.09, 'hull')
    block(850, -75, 241, 161, -.14, -.064, 'apron')
    block(850, -72, 107, 166, -.09, 0, 'deck')

    # The blade passes through y 17..28 with a recessed runner beneath it.
    block(850, 21, 112, 22, -.16, -.057, 'slate')
    # Flush sill, with two take-up shoes under the closed leaves. Its outer
    # corners register with the receivers and remain below the live boots.
    sill=[(-71,29),(-71,51),(-51,71),(51,71),(71,51),(71,29)]
    k.plate([(x/32,-y/32) for x,y in sill],.08,r=.084,
            at=(850/32,0,-.074),finish='race')
    block(850,42,110,21,-.055,.012,'iron',2)
    block(850,42,107,12,-.037,.018,'slate',1)
    block(850,59,101,8,-.037,.014,'seat',2)

    # Concentric service track set into the floor beyond the straight rails.
    def sector(inner, outer, top, finish):
        angles = [i * .035 for i in range(-13, 14)]
        rim = [(r * sin(t) / 32, -r * cos(t) / 32)
               for r, arc in ((outer, angles), (inner, reversed(angles)))
               for t in arc]
        k.plate(rim, top + .06, at=(850 / 32, 240 / 32, -.06), finish=finish)

    sector(105, 146, .013, 'shell')
    sector(109, 142, .026, 'edge')
    sector(115, 136, .039, 'slate')

    for sign, leaf in ((-1, 'door-left'), (1, 'door-right')):
        def side(offset, *args):
            block(850 + sign * offset, *args)

        side(49, -46, 8, 116, -.07, .012, 'iron')
        side(48, -46, 3, 115, -.03, .024, 'steel')

        # Staggered meeting lips interlock without a shared face.
        side(30, 22, 58, 5, -.035, 2.4, 'dark', 0, leaf)
        side(1.42, 22 + sign * 1.22, 3.16, 2.16, -.02, 2.38, 'steel', 0, leaf)
        side(30, 24.7, 53, 2, .08, 2.33, 'iron', 0, leaf)
        side(29, 25.8, 43, 1.5, .25, 2.19, 'shell', 0, leaf)
        # A pressed face with clipped corners inside the perimeter gasket.
        with k.placed(at=((850+sign*29)/32,-27.03/32,1.22),turn=(90,0,0)):
            k.plate(rect(1.235,1.8,.196),.068,at=(0,0,-.068),
                    finish='porcelain',group=leaf)
        for z in (.38,1.82):
            side(13,26.8,12,1.8,z,z+.23,'dark',0,leaf)
            side(12,27.5,9,.78,z+.047,z+.181,'steel',0,leaf)
        side(6, 26, 3, 2.4, .035, 2.37, 'steel', 0, leaf)
        side(31, 19.3, 50, 2, .14, 2.29, 'slate', 0, leaf)

        # Wiper blades run with the door, inside the existing handle depth.
        side(4.34,26.26,1.92,2.88,.046,2.354,'rubber',0,leaf)
        side(49,26.55,2.6,1.64,.286,2.158,'steel',0,leaf)
        for z in (.164,2.221):
            side(30,25.9,42,1.56,z,z+.073,'rubber',0,leaf)
        # Recessed pull and the two ends of its polished grip.
        for z in (.87,1.476):
            side(36,27.23,5.1,1.21,z,z+.07,'iron',0,leaf)

        # Empty pocket from y17 to 28, extending to offset 119.
        side(89.5, 22, 67, 19, -.32, -.07, 'dark')
        side(89, 13, 66, 8, -.19, 2.51, 'iron')
        side(89, 30, 66, 4, -.16, 2.49, 'ivory')
        side(121, 22, 4, 17, -.22, 2.54, 'slate')
        side(89.5, 21, 67, 21, 2.44, 2.58, 'shell', 3)
        side(90, 20, 54, 18, 2.53, 2.68, 'ivory', 6)
        for x in (63, 115):
            side(x, 8, 12, 16, -.31, 2.55, 'hull', 2)
            side(x, 7, 14, 17, -.25, .29, 'steel', 2)
            side(x, 14, 13, 24, 2.47, 2.72, 'iron', 3)
            side(x, 17, 9, 21, 2.66, 2.77, 'steel', 3)

        # Top inspection slot over the pressure pack. A hard liner backs
        # the soft throat on each side of the uninterrupted y17..28 slot.
        side(89,20,36,13,2.62,2.716,'iron',3)
        side(89,20,32,10,2.69,2.739,'pad',3)
        side(89,19,26,4,2.72,2.759,'steel',1)
        side(57.5,29.7,3,3.2,.03,2.424,'rubber')
        side(57.6,32,3.1,2.3,.04,2.435,'steel')
        side(57.4,15,2.8,3.72,.02,2.426,'dark')

        # The fixed clamps sit outside the swept width of the moving lip.
        side(89, 32, 54, 2.4, .13, 2.22, 'shell', 1)
        side(91, 33, 44, 2, .28, 2.106, 'violet', 1)
        side(93, 34, 32, 2, .37, 1.994, 'ceramic', 1)
        side(62, 33, 7, 4, .08, 2.48, 'iron', 1)
        # Deep sockets, articulated compression dogs and two fixed luminaires.
        # The diffuser faces south, behind the return on either side.
        side(65,35,14,5,.24,2.38,'lens',2)
        side(65,37,8,2.6,.48,2.15,'uv',1)
        side(65,38,5,1.8,.57,2.06,'lamp')
        for u in (59,71):
            side(u,36,3,7,.35,2.29,'steel',1)
        for z in (.29,2.08):
            side(65,36,15,9,z,z+.154,'iron',1)
        side(93,35,13,5,.48,1.91,'dark',2)
        side(93,37,8,5,.57,1.81,'steel',1)
        for z in (.52,1.55):
            side(93,37,22,9,z,z+.246,'shell',2)
            side(93,40,15,6,z+.047,z+.194,'iron',2)
        side(64,35,17,10,-.14,.21,'iron',3)
        side(64,36,12,9,.16,.28,'steel',2)
        side(41,42,9,13,-.04,.021,'steel',1)
        for z in (.15, 2.16):
            side(92, 33, 52, 4, z, z+.12, 'steel')
        side(36, 26.5, 12, 1.8, .71, 1.71, 'shell', .8, leaf)
        side(36, 26.95, 7, 1.6, .82, 1.59, 'steel', .8, leaf)
        side(36, 27.42, 4, .83, .91, 1.49, 'dark', 0, leaf)

        # Purge take-off wraps the outer edge of the dog, with a removable
        # filter bowl between the two ferrules. Both ends enter the jacket.
        def port(u,y,z):
            return ((850+sign*u)/32,-y/32,z)
        k.pipe([port(103,32,2.02),port(103,38,2.02),port(113,38,2.02),
                port(113,38,.39),port(113,31,.39)],radius=.061,bend=.122,
               ends=(None,None),n=8,finish='cold')
        for z in (.63,1.42):
            side(113,35,10,9,z,z+.136,'iron',2)
            k.drum(.134,.112,n=10,at=port(113,38,z+.066),finish='steel')
        k.drum(.105,.74,n=10,at=port(113,38,1.097),finish='slate')
        k.drum(.113,.39,n=10,at=port(113,38,1.176),finish='porcelain')
        # The ram pivots sit in the broad gap between compression dogs.
        for r,y,d,f in ((.257,40,.143,'iron'),(.197,42,.104,'pad'),
                        (.146,44,.075,'steel')):
            k.drum(r,d,n=12,at=port(93,y,1.155),turn=(90,0,0),finish=f)

        # Shield spine and return manifold, cradled by the outboard saddles.
        side(81, -74, 16, 166, -.27, 1.51, 'hull', 3)
        side(80, -74, 13, 162, 1.42, 1.62, 'iron', 2)
        x = (850 + sign * 101) / 32
        k.pipe([(x, -12/32, 1.24), (x, 151/32, 1.24)],
               radius=.24, n=16, ends=(None, None), finish='cold')
        for y in (2, -74, -148):
            side(101, y, 29, 13, -.21, 1.58, 'slate', 3)
            side(101, y, 24, 9, 1.53, 1.68, 'porcelain', 2)

        for y, h in ((-25, 2.25), (-74, 2.03), (-123, 1.74)):
            side(70, y, 23, 47, -.2, .37, 'dark', 3)
            side(69, y, 17, 43, .26, h, 'violet', 3)
            side(64, y, 10, 39, .32, h + .09, 'ceramic', 2)
            side(60, y, 6, 35, .27, h - .08, 'violet', 2)
            for end in (-1, 1):
                side(70, y + end * 20, 25, 6, .18, h + .15, 'iron')
                side(69, y + end * 19, 24, 7, h + .11, h + .22, 'steel')
            side(60, y, 7, 28, .34, .55, 'steel')

    block(787, 23, 13, 15, 2.65, 2.83, 'dark', 2)
    block(787, 24, 10, 11, 2.79, 2.89, 'rubber', 2)
    block(787, 24, 8, 8, 2.85, 2.94, 'ice', 2, 'door-lamp')

    # Low lens inside a raised porcelain bezel on the east jaw.
    block(913, 23, 13, 16, 2.65, 2.84, 'ivory', 3)
    block(913, 23, 9, 13, 2.8, 2.86, 'lens', 2)
    block(913, 23, 6, 10, 2.82, 2.89, 'field', 2)
    for x in (908, 918):
        block(x, 23, 2, 11, 2.8, 2.94, 'porcelain')
